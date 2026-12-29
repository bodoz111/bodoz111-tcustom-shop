// The door of the site while it is closed. Until the owner opens the shop (Admin → Magazin → Setări), nothing is shown
// without a user and a password: the owner makes them in the admin (Admin → Acces), one for each person let in.
// The password never reaches the site: the browser turns it into a key (src/door.js: PBKDF2 with SHA-256, 600 000
// rounds, salted with the site and the user) and here only a salted SHA-256 of that key is kept.
// What stays reachable without signing in is listed in OUTSIDE: the addresses other services call by themselves.
import { signedIn } from './admin/auth.js';
import { later, now, sha256, token } from './admin/util.js';
import { CREAM, NAVY, SLATE, logo } from './brand.js';

const SESSION_DAYS = 30;
const FAILS_PER_IP = 5;     // wrong passwords from one network address in a quarter of an hour
const FAILS_PER_HOUR = 40;  // and from everywhere in an hour
const USER = /^[a-z0-9._@-]{3,40}$/;
const KEY = /^[0-9a-f]{64}$/;

// Stripe's payment notices and the maker's notices; the print files and the product pictures the maker, Stripe's
// payment page and e-mail programs ask for; the door's own script.
const OUTSIDE = [/^\/api\/merch\/stripe$/, /^\/api\/merch\/atelier\/[a-f0-9]{16,64}$/, /^\/assets\/merch\/[\w.-]+\.png$/, /^\/shop\/print\/[a-f0-9]{32}\/[A-Za-z0-9_-]{8,1500}\.png$/,
  /^\/shop\/picture\/[\w./-]+\.jpg$/, /^\/door\.js$/,
  // the logo an e-mail shows: a mail program asks for it with no session
  /^\/assets\/img\/mail-[\w-]+\.png$/];
export const outside = (path) => OUTSIDE.some((re) => re.test(path));

const cookieName = (url) => (url.protocol === 'https:' ? '__Host-tcustom-door' : 'tcustom-door');
const readCookie = (request, name) => (request.headers.get('cookie') || '').split(/;\s*/).map((c) => c.split('=')).find(([k]) => k === name)?.[1] || '';

// The user who came in through the door with this browser, or ''
export async function doorUser(request, env) {
  const secret = readCookie(request, cookieName(new URL(request.url)));
  if (!/^[\w-]{20,}$/.test(secret)) return '';
  const user = await env.DB.prepare(`SELECT s.user AS user FROM gate_sessions s JOIN gate_users u ON u.user = s.user WHERE s.hash = ? AND s.expires_at > ? AND u.active = 1`).bind(await sha256(secret), now()).first('user');
  return user || '';
}
// Whoever may see the closed site: a person let in through the door, or the owner signed in to the admin
export const letIn = async (request, env) => Boolean(await doorUser(request, env)) || signedIn(request, env);

// compares two texts in the same time whatever they hold
function same(a, b) {
  let differ = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) differ |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return differ === 0;
}

// ---- the owner's side (Admin → Acces)
export const doorUsers = async (env) => (await env.DB.prepare(`SELECT user, note, created_at, last_at, active FROM gate_users ORDER BY created_at`).all()).results;
// Adds a person, or gives an existing one a new password. Returns 'ok', 'user' or 'key'.
export async function doorAdd(env, user, key, note = '') {
  user = String(user ?? '').trim().toLowerCase(); key = String(key ?? '');
  if (!USER.test(user)) return 'user';
  if (!KEY.test(key)) return 'key';
  const salt = token(16);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO gate_users (user, salt, verifier, note, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(user) DO UPDATE SET salt = excluded.salt, verifier = excluded.verifier, note = excluded.note, active = 1`)
      .bind(user, salt, await sha256(`${salt}:${key}`), String(note ?? '').replace(/\s+/g, ' ').trim().slice(0, 120), now()),
    // a new password signs that person out everywhere
    env.DB.prepare(`DELETE FROM gate_sessions WHERE user = ?`).bind(user),
  ]);
  return 'ok';
}
// Stops a person from coming in (their sessions end at once), lets them in again, or removes them for good
export const doorSwitch = (env, user, active) => env.DB.batch([env.DB.prepare(`UPDATE gate_users SET active = ? WHERE user = ?`).bind(active ? 1 : 0, user), env.DB.prepare(`DELETE FROM gate_sessions WHERE user = ? AND ? = 0`).bind(user, active ? 1 : 0)]);
export const doorRemove = (env, user) => env.DB.batch([env.DB.prepare(`DELETE FROM gate_users WHERE user = ?`).bind(user), env.DB.prepare(`DELETE FROM gate_sessions WHERE user = ?`).bind(user)]);

// ---- the visitor's side
// Returns { state: 'ok', cookie }, { state: 'wrong' } or { state: 'wait' } (too many wrong passwords lately)
export async function doorSignIn(request, env, user, key) {
  const db = env.DB, ip = request.headers.get('cf-connecting-ip') || '';
  await db.batch([db.prepare(`DELETE FROM gate_tries WHERE at < ?`).bind(later(-2880)), db.prepare(`DELETE FROM gate_sessions WHERE expires_at < ?`).bind(now())]);
  const mine = await db.prepare(`SELECT COUNT(*) AS n FROM gate_tries WHERE ok = 0 AND ip = ? AND at > ?`).bind(ip, later(-15)).first('n');
  const all = await db.prepare(`SELECT COUNT(*) AS n FROM gate_tries WHERE ok = 0 AND at > ?`).bind(later(-60)).first('n');
  if (mine >= FAILS_PER_IP || all >= FAILS_PER_HOUR) return { state: 'wait' };
  user = String(user ?? '').trim().toLowerCase(); key = String(key ?? '');
  const kept = USER.test(user) ? await db.prepare(`SELECT salt, verifier FROM gate_users WHERE user = ? AND active = 1`).bind(user).first() : null;
  // the same work with or without such a user, so the time an answer takes says nothing
  const verifier = await sha256(`${kept ? kept.salt : 'no-such-user'}:${KEY.test(key) ? key : ''}`);
  const ok = Boolean(kept) && KEY.test(key) && same(verifier, kept.verifier);
  await db.prepare(`INSERT INTO gate_tries (at, ip, ok) VALUES (?, ?, ?)`).bind(now(), ip, ok ? 1 : 0).run();
  if (!ok) return { state: 'wrong' };
  const session = token(32), url = new URL(request.url);
  await db.batch([db.prepare(`INSERT INTO gate_sessions (hash, user, created_at, expires_at) VALUES (?, ?, ?, ?)`).bind(await sha256(session), user, now(), later(SESSION_DAYS * 1440)),
    db.prepare(`UPDATE gate_users SET last_at = ? WHERE user = ?`).bind(now(), user)]);
  return { state: 'ok', cookie: `${cookieName(url)}=${session}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${url.protocol === 'https:' ? '; Secure' : ''}` };
}
export async function doorOut(request, env) {
  const url = new URL(request.url), secret = readCookie(request, cookieName(url));
  if (secret) await env.DB.prepare(`DELETE FROM gate_sessions WHERE hash = ?`).bind(await sha256(secret)).run();
  return `${cookieName(url)}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${url.protocol === 'https:' ? '; Secure' : ''}`;
}

const HEADERS = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow', 'referrer-policy': 'same-origin', 'x-frame-options': 'DENY', 'x-content-type-options': 'nosniff' };
const json = (status, body, extra = {}) => new Response(JSON.stringify(body), { status, headers: { ...HEADERS, 'content-type': 'application/json; charset=utf-8', ...extra } });
// POST /api/door { user, key } signs in; POST /api/door/out signs out
export async function doorApi(request, env, path) {
  if (request.method !== 'POST') return json(405, { ok: false });
  const from = request.headers.get('origin');
  if (from) { try { if (new URL(from).host !== new URL(request.url).host) return json(403, { ok: false }); } catch { return json(403, { ok: false }); } }
  if (path === '/api/door/out') return json(200, { ok: true }, { 'set-cookie': await doorOut(request, env) });
  let sent = {};
  try { const raw = await request.text(); if (raw.length < 2000) sent = JSON.parse(raw) || {}; } catch { /* nothing usable was sent */ }
  const tried = await doorSignIn(request, env, sent.user, sent.key);
  return tried.state === 'ok' ? json(200, { ok: true }, { 'set-cookie': tried.cookie }) : json(tried.state === 'wait' ? 429 : 403, { ok: false, error: tried.state });
}

const WORDS = {
  en: { title: 'Tcustom · not open yet', h: 'Not open yet.', lead: 'This shop is still being prepared. If you were given a user and a password, sign in here.', user: 'User', pass: 'Password', show: 'Show the password', go: 'Sign in',
    other: 'Română', busy: 'Checking…', wrong: 'The user or the password is not right.', wait: 'Too many wrong tries. Please try again in a quarter of an hour.', fail: 'That did not work. Please try again.', need: 'Write the user and the password.', old: 'This browser cannot sign in here. Please use a newer one.' },
  ro: { title: 'Tcustom · încă nu e deschis', h: 'Încă nu e deschis.', lead: 'Magazinul e în pregătire. Dacă ai primit un utilizator și o parolă, intră de aici.', user: 'Utilizator', pass: 'Parolă', show: 'Arată parola', go: 'Intră',
    other: 'English', busy: 'Se verifică…', wrong: 'Utilizatorul sau parola nu sunt bune.', wait: 'Prea multe încercări greșite. Încearcă din nou peste un sfert de oră.', fail: 'Nu a mers. Încearcă din nou.', need: 'Scrie utilizatorul și parola.', old: 'Browserul acesta nu poate intra aici. Folosește unul mai nou.' },
};
const esc = (text) => String(text).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// The page a visitor without a pass gets, at whatever address he asked for. English unless he chose Romanian.
export function doorPage(request) {
  const url = new URL(request.url), lang = url.searchParams.get('lang') === 'ro' || /^\/ro(\/|$)/.test(url.pathname) ? 'ro' : 'en', t = WORDS[lang];
  const said = JSON.stringify({ busy: t.busy, wrong: t.wrong, wait: t.wait, fail: t.fail, need: t.need, old: t.old });
  const body = `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<meta name="theme-color" content="${NAVY}">
<title>${esc(t.title)}</title>
<style>
*{box-sizing:border-box}html,body{margin:0}
body{min-height:100vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:26px;padding:28px 20px;background:${NAVY};color:#fff;font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;-webkit-font-smoothing:antialiased}
main{width:100%;max-width:400px;background:#fff;color:${NAVY};border-radius:18px;padding:30px 26px 22px}
h1{margin:0 0 8px;font-size:30px;line-height:1.1;font-weight:800;letter-spacing:-.02em}
p{margin:0 0 18px;color:${SLATE}}
label{display:block;font-size:15px;font-weight:600;margin:14px 0 6px}
input[type=text],input[type=password]{width:100%;min-height:50px;padding:0 14px;font:inherit;color:inherit;background:#fff;border:1.5px solid #B9B6AC;border-radius:10px}
input[type=text]:hover,input[type=password]:hover{border-color:${NAVY}}
input:focus-visible,button:focus-visible{outline:3px solid ${NAVY};outline-offset:2px}
a:focus-visible{outline:3px solid #F0B928;outline-offset:2px}
.show{display:flex;align-items:center;gap:9px;margin:12px 0 0;font-size:15px;font-weight:400;color:${SLATE}}
.show input{width:18px;height:18px;accent-color:${NAVY}}
button{width:100%;min-height:52px;margin-top:20px;font:700 16px/1.2 system-ui,-apple-system,"Segoe UI",Roboto,Arial,sans-serif;color:${NAVY};background:#F0B928;border:0;border-radius:12px;cursor:pointer}
button:hover{background:#F7CB52}
button[disabled]{opacity:.6;cursor:default}
[data-status]{min-height:24px;margin:14px 0 0;font-size:15px;font-weight:600;color:${NAVY}}
.other{color:#fff;font-size:15px;min-height:44px;display:inline-flex;align-items:center;padding:0 10px}
</style>
</head>
<body>
${logo(CREAM, NAVY, 1.3)}
<main>
<h1>${esc(t.h)}</h1>
<p>${esc(t.lead)}</p>
<form data-door data-said="${esc(said)}" autocomplete="on">
<label for="user">${esc(t.user)}</label><input id="user" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required>
<label for="pass">${esc(t.pass)}</label><input id="pass" name="password" type="password" autocomplete="current-password" required>
<label class="show"><input type="checkbox" data-show> ${esc(t.show)}</label>
<button type="submit">${esc(t.go)}</button>
<p data-status role="status"></p>
</form>
</main>
<a class="other" href="${lang === 'ro' ? url.pathname.replace(/^\/ro(?=\/|$)/, '') || '/' : `${url.pathname}?lang=ro`}" lang="${lang === 'ro' ? 'en' : 'ro'}">${esc(t.other)}</a>
<script src="/door.js" defer></script>
</body>
</html>
`;
  return new Response(body, { status: 401, headers: { ...HEADERS, 'content-type': 'text/html; charset=utf-8',
    'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" } });
}
