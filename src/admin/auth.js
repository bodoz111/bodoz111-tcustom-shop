// Signing in to the admin. Two ways:
// - a one-time link e-mailed to the owner's own address (ADMIN_EMAIL, else FORM_TO), never to an address typed
//   into the page. Whoever can read that mailbox can sign in. It always works, and is the way back in when the
//   password is forgotten;
// - a user and a password the owner chooses in the admin. The browser turns the password into a key
//   (src/intrare.js: PBKDF2, 600 000 rounds) and sends only the key; here only a salted SHA-256 of that key is kept.
//   The slow part is done by the browser, so the Worker spends no processor time on it.
import { mailAdmin } from './mail.js';
import { later, now, sha256, token } from './util.js';

const LINK_MINUTES = 15;
const SESSION_DAYS = 30;
const PER_HOUR = 12;        // sign-in links in an hour, from everywhere
const PER_HOUR_PER_IP = 4;  // and from one network address
const FAILS_PER_IP = 5;     // wrong passwords from one network address in a quarter of an hour
const FAILS_PER_HOUR = 30;  // and from everywhere in an hour; past that only the e-mailed link signs in
const USER = /^[a-z0-9._@-]{3,40}$/;
const KEY = /^[0-9a-f]{64}$/;

// On https the cookie takes the __Host- prefix, which browsers accept only as Secure, for this host alone and for every path.
const cookieName = (url) => (url.protocol === 'https:' ? '__Host-tcustom-admin' : 'tcustom-admin');
const readCookie = (request, name) => (request.headers.get('cookie') || '').split(/;\s*/).map((c) => c.split('=')).find(([k]) => k === name)?.[1] || '';

export async function signedIn(request, env) {
  const secret = readCookie(request, cookieName(new URL(request.url)));
  if (!/^[\w-]{20,}$/.test(secret)) return false;
  return Boolean(await env.DB.prepare(`SELECT 1 AS ok FROM sessions WHERE hash = ? AND expires_at > ?`).bind(await sha256(secret), now()).first('ok'));
}

// Returns 'sent', 'busy' (too many links lately) or 'failed' (the e-mail could not be sent).
export async function sendLink(request, env) {
  const db = env.DB, ip = request.headers.get('cf-connecting-ip') || '', hourAgo = later(-60);
  await db.batch([db.prepare(`DELETE FROM logins WHERE expires_at < ?`).bind(later(-1440)), db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).bind(now())]);
  const all = await db.prepare(`SELECT COUNT(*) AS n FROM logins WHERE created_at > ?`).bind(hourAgo).first('n');
  const mine = await db.prepare(`SELECT COUNT(*) AS n FROM logins WHERE created_at > ? AND ip = ?`).bind(hourAgo, ip).first('n');
  if (all >= PER_HOUR || mine >= PER_HOUR_PER_IP) return 'busy';
  const secret = token(32);
  await db.prepare(`INSERT INTO logins (hash, created_at, expires_at, ip) VALUES (?, ?, ?, ?)`).bind(await sha256(secret), now(), later(LINK_MINUTES), ip).run();
  const link = `${new URL(request.url).origin}/admin/intra?t=${secret}`;
  const ok = await mailAdmin(env, 'Link de intrare în adminul Tcustom',
    `Linkul de intrare în adminul Tcustom, valabil ${LINK_MINUTES} minute și o singură dată:\n\n${link}\n\nDacă nu l-ai cerut tu, nu e nimic de făcut: fără acest e-mail nu poate intra nimeni.`);
  return ok ? 'sent' : 'failed';
}

// Trades an unused, unexpired link for a session. Returns the Set-Cookie value, or null.
export async function openSession(secret, request, env) {
  if (!/^[\w-]{40,}$/.test(secret || '')) return null;
  const used = await env.DB.prepare(`UPDATE logins SET used_at = ? WHERE hash = ? AND used_at IS NULL AND expires_at > ?`).bind(now(), await sha256(secret), now()).run();
  if (!used.meta?.changes) return null;
  return newSession(request, env);
}

// Starts a session for this browser and returns the Set-Cookie value.
async function newSession(request, env) {
  const session = token(32), url = new URL(request.url);
  await env.DB.prepare(`INSERT INTO sessions (hash, created_at, expires_at) VALUES (?, ?, ?)`).bind(await sha256(session), now(), later(SESSION_DAYS * 1440)).run();
  return `${cookieName(url)}=${session}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}${url.protocol === 'https:' ? '; Secure' : ''}`;
}

// ---- user and password

// { user, salt, verifier, set_at }, or null while the owner has not chosen a password
export async function account(env) {
  const raw = await env.DB.prepare(`SELECT value FROM meta WHERE key = 'cont'`).first('value');
  return raw ? JSON.parse(raw) : null;
}

// compares two texts in the same time whatever they hold
function same(a, b) {
  let differ = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) differ |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return differ === 0;
}

// Sets or changes the user and the password (as the key the browser made of it). Every other device is signed out.
// Returns 'ok', 'user' or 'key'.
export async function setAccount(request, env, user, key) {
  user = String(user ?? '').trim().toLowerCase(); key = String(key ?? '');
  if (!USER.test(user)) return 'user';
  if (!KEY.test(key)) return 'key';
  const salt = token(16), at = now();
  const mine = await sha256(readCookie(request, cookieName(new URL(request.url))));
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO meta (key, value) VALUES ('cont', ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value`).bind(JSON.stringify({ user, salt, verifier: await sha256(`${salt}:${key}`), set_at: at })),
    env.DB.prepare(`DELETE FROM sessions WHERE hash <> ?`).bind(mine),
    env.DB.prepare(`DELETE FROM tries`),
    env.DB.prepare(`INSERT INTO events (offer_id, at, what) VALUES (NULL, ?, 'utilizatorul și parola adminului au fost schimbate')`).bind(at),
  ]);
  return 'ok';
}

// Back to the e-mailed link alone.
export async function dropPassword(env) {
  await env.DB.batch([env.DB.prepare(`DELETE FROM meta WHERE key = 'cont'`), env.DB.prepare(`DELETE FROM tries`),
    env.DB.prepare(`INSERT INTO events (offer_id, at, what) VALUES (NULL, ?, 'parola adminului a fost scoasă')`).bind(now())]);
}

// Returns { state: 'ok', cookie }, { state: 'wrong' } or { state: 'wait' } (too many wrong passwords lately).
// "flood" is true on the one wrong attempt that reaches the hourly limit, so the owner can be told once.
export async function passwordSignIn(request, env, user, key) {
  const db = env.DB, ip = request.headers.get('cf-connecting-ip') || '';
  await db.prepare(`DELETE FROM tries WHERE at < ?`).bind(later(-2880)).run();
  const mine = await db.prepare(`SELECT COUNT(*) AS n FROM tries WHERE ok = 0 AND ip = ? AND at > ?`).bind(ip, later(-15)).first('n');
  const all = await db.prepare(`SELECT COUNT(*) AS n FROM tries WHERE ok = 0 AND at > ?`).bind(later(-60)).first('n');
  if (mine >= FAILS_PER_IP || all >= FAILS_PER_HOUR) return { state: 'wait' };
  const kept = await account(env);
  user = String(user ?? '').trim().toLowerCase(); key = String(key ?? '');
  // the same work with or without an account, so the time an answer takes says nothing
  const verifier = await sha256(`${kept ? kept.salt : 'no-account'}:${KEY.test(key) ? key : ''}`);
  const ok = same(user, kept ? kept.user : '') && same(verifier, kept ? kept.verifier : '') && Boolean(kept) && KEY.test(key);
  await db.prepare(`INSERT INTO tries (at, ip, ok) VALUES (?, ?, ?)`).bind(now(), ip, ok ? 1 : 0).run();
  if (!ok) return { state: 'wrong', flood: all + 1 === FAILS_PER_HOUR };
  return { state: 'ok', cookie: await newSession(request, env) };
}

// The first entry, before the site can send any e-mail: the owner makes up a key, keeps it in Cloudflare as the secret
// ADMIN_SETUP_KEY and writes it once on the sign-in page. It opens a session only while no user and password are set:
// once the owner has chosen them (Cont), the key opens nothing and can be deleted from Cloudflare. Wrong keys are
// rationed like wrong passwords. Returns { state: 'ok', cookie }, { state: 'wrong' }, { state: 'wait' } or { state: 'off' }.
export const setupOffered = async (env) => String(env.ADMIN_SETUP_KEY || '').length >= 20 && !(await account(env));
export async function setupSignIn(request, env, typed) {
  if (!(await setupOffered(env))) return { state: 'off' };
  const db = env.DB, ip = request.headers.get('cf-connecting-ip') || '';
  const mine = await db.prepare(`SELECT COUNT(*) AS n FROM tries WHERE ok = 0 AND ip = ? AND at > ?`).bind(ip, later(-15)).first('n');
  const all = await db.prepare(`SELECT COUNT(*) AS n FROM tries WHERE ok = 0 AND at > ?`).bind(later(-60)).first('n');
  if (mine >= FAILS_PER_IP || all >= FAILS_PER_HOUR) return { state: 'wait' };
  const ok = same(await sha256(`setup:${String(typed ?? '')}`), await sha256(`setup:${env.ADMIN_SETUP_KEY}`));
  await db.prepare(`INSERT INTO tries (at, ip, ok) VALUES (?, ?, ?)`).bind(now(), ip, ok ? 1 : 0).run();
  return ok ? { state: 'ok', cookie: await newSession(request, env) } : { state: 'wrong' };
}

// Ends the session of this browser. Returns the Set-Cookie value that removes the cookie.
export async function closeSession(request, env) {
  const url = new URL(request.url), secret = readCookie(request, cookieName(url));
  if (secret) await env.DB.prepare(`DELETE FROM sessions WHERE hash = ?`).bind(await sha256(secret)).run();
  return `${cookieName(url)}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${url.protocol === 'https:' ? '; Secure' : ''}`;
}
