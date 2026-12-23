// The door of the closed site, the owner's admin around it, and what passes without a pass.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { outside } from '../src/gate.js';
import { fakeD1 } from './d1.mjs';
import { fakeKV } from './kv.mjs';

const SITE = 'https://tcustom.shop';
const newEnv = (more = {}) => ({ ...more, RESEND_API_KEY: 'test-key', ADMIN_EMAIL: 'owner@example.test', FORM_TO: 'owner@example.test', FORM_FROM: 'Tcustom <site@example.test>', DB: fakeD1(), FILES: fakeKV(),
  ASSETS: { fetch: async (request) => new Response(`static ${new URL(request.url).pathname}`, { status: 404 }) } });
async function call(env, path, init = {}) {
  const later = [];
  const request = new Request(SITE + path, { redirect: 'manual', ...init, headers: { 'cf-connecting-ip': '203.0.113.7', ...(init.method === 'POST' ? { origin: SITE } : {}), ...init.headers } });
  const answer = await worker.fetch(request, env, { waitUntil: (p) => later.push(p) });
  await Promise.all(later);
  return answer;
}
const form = (fields) => ({ method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams(fields).toString() });
const sent = (fields) => ({ method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(fields) });
// replaces the real network call to Resend for the length of one test
function resend(t) {
  const mails = [], real = globalThis.fetch;
  globalThis.fetch = async (url, init) => { mails.push(JSON.parse(init.body)); return new Response('{"id":"x"}', { status: 200 }); };
  t.after(() => { globalThis.fetch = real; });
  return mails;
}
// signs in the way the owner does: asks for the link, reads it from the e-mail, presses the button
async function signIn(t, env, mails = resend(t)) {
  assert.equal((await call(env, '/admin/login', { method: 'POST' })).status, 200);
  const secret = /\/admin\/intra\?t=([\w-]+)/.exec(mails.at(-1).text)[1];
  const done = await call(env, '/admin/intra', form({ t: secret }));
  assert.equal(done.status, 303);
  return { cookie: done.headers.get('set-cookie').split(';')[0], mails };
}
const KEY = 'ab'.repeat(32), OTHER = 'cd'.repeat(32);

test('while the shop is closed every address shows the door, in English unless Romanian is chosen, and search engines are kept out', async () => {
  const env = newEnv();
  for (const path of ['/', '/shop', '/shop/p/motto-t-shirt', '/terms', '/assets/site.css', '/api/merch/cos']) {
    const page = await call(env, path), text = await page.text();
    assert.equal(page.status, 401, path);
    assert.match(text, /<html lang="en">/); assert.match(text, /Not open yet\./); assert.match(text, /If you were given a user and a password/);
    assert.match(page.headers.get('x-robots-tag'), /noindex/); assert.equal(page.headers.get('cache-control'), 'no-store');
    assert.doesNotMatch(text, /static/);
  }
  for (const path of ['/ro', '/ro/magazin/cos', '/shop?lang=ro']) {
    const text = await (await call(env, path)).text();
    assert.match(text, /<html lang="ro">/); assert.match(text, /Încă nu e deschis\./); assert.match(text, /Dacă ai primit un utilizator și o parolă/);
  }
  const robots = await call(env, '/robots.txt');
  assert.equal(robots.status, 200); assert.equal(await robots.text(), 'User-agent: *\nDisallow: /\n');
  // the door's page names no maker, shows no product and loads only its own script
  const door = await (await call(env, '/')).text();
  assert.doesNotMatch(door, /printful/i); assert.match(door, /<script src="\/door\.js" defer><\/script>/);
});

test('what other services call by themselves passes the closed door, and nothing else does', async () => {
  const env = newEnv();
  for (const path of ['/assets/merch/f-1800x2400-motto-light.png', '/door.js']) assert.equal(await (await call(env, path)).text(), `static ${path}`, path);
  // Stripe's notice reaches the shop (and is refused there, unsigned); so does the maker's
  const stripe = await call(env, '/api/merch/stripe', { method: 'POST', body: '{}' });
  assert.notEqual(stripe.status, 401); assert.doesNotMatch(await stripe.text(), /Not open yet/);
  assert.equal(outside(`/api/merch/atelier/${'a1'.repeat(16)}`), true);
  assert.equal(outside(`/shop/print/${'0f'.repeat(16)}/QUJDREVGR0g.png`), true);
  assert.equal(outside('/shop/picture/motto-t-shirt/white-1.jpg'), true);
  // the logo of the shop's e-mails, which a mail program asks for with no session; no other picture of the site
  assert.equal(outside('/assets/img/mail-tcustom.png'), true);
  assert.equal(outside('/assets/img/ibsb-crest.png'), false);
  for (const path of ['/shop', '/api/merch/plata', '/api/merch/atelier/short', '/assets/merch/../site.css', '/assets/shop.css', '/shop/print/x/y.png', '/admin', '/api/v']) assert.equal(outside(path), false, path);
});

test('the owner lets a person in from the admin; that person signs in at the door and is put out when stopped', async (t) => {
  const env = newEnv(), { cookie } = await signIn(t, env);
  // only the owner can add people, and a user or a key that is not well made is refused
  assert.equal((await call(env, '/admin/acces', sent({ user: 'school.head', cheie: KEY }))).status, 303);
  assert.equal((await call(env, '/admin/acces', { ...sent({ user: 'x', cheie: KEY }), headers: { 'content-type': 'application/json', cookie } })).status, 422);
  assert.equal((await call(env, '/admin/acces', { ...sent({ user: 'school.head', cheie: 'parola-in-clar' }), headers: { 'content-type': 'application/json', cookie } })).status, 422);
  const added = await call(env, '/admin/acces', { ...sent({ user: 'School.Head', cheie: KEY, nota: 'Directorul școlii' }), headers: { 'content-type': 'application/json', cookie } });
  assert.deepEqual(await added.json(), { ok: true });
  const list = await (await call(env, '/admin/acces', { headers: { cookie } })).text();
  assert.match(list, /school\.head/); assert.match(list, /Directorul școlii/); assert.match(list, /nu a intrat încă/); assert.match(list, /Magazinul este <b>închis<\/b>/);
  // the password itself is nowhere: the database holds a salted hash of the key
  const row = await env.DB.prepare('SELECT * FROM gate_users').first();
  assert.equal(row.user, 'school.head'); assert.notEqual(row.verifier, KEY); assert.match(row.verifier, /^[0-9a-f]{64}$/);

  // at the door: a wrong key and an unknown user get the same answer; the right key gets a pass
  assert.deepEqual(await (await call(env, '/api/door', sent({ user: 'school.head', key: OTHER }))).json(), { ok: false, error: 'wrong' });
  assert.deepEqual(await (await call(env, '/api/door', sent({ user: 'nobody', key: KEY }))).json(), { ok: false, error: 'wrong' });
  const inside = await call(env, '/api/door', sent({ user: ' School.Head ', key: KEY }));
  assert.equal(inside.status, 200);
  const pass = inside.headers.get('set-cookie');
  assert.match(pass, /^__Host-tcustom-door=[\w-]{40,}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=2592000; Secure$/);
  const door = pass.split(';')[0];
  // with the pass the site answers (here: a static file that is not there), still unlisted
  const seen = await call(env, '/terms', { headers: { cookie: door } });
  assert.equal(await seen.text(), 'static /terms'); assert.match(seen.headers.get('x-robots-tag'), /noindex/);
  assert.notEqual((await call(env, '/shop', { headers: { cookie: door } })).status, 401);
  // a pass for the door is not a way into the admin
  assert.equal((await call(env, '/admin/acces', { headers: { cookie: door } })).status, 401);
  assert.match(await (await call(env, '/admin/acces', { headers: { cookie } })).text(), /a intrat ultima dată pe/);

  // stopped by the owner, the person is put out at once and cannot come back; started again, he can
  assert.equal((await call(env, '/admin/acces/opreste', { ...form({ user: 'school.head' }), headers: { 'content-type': 'application/x-www-form-urlencoded', cookie } })).status, 303);
  assert.equal((await call(env, '/terms', { headers: { cookie: door } })).status, 401);
  assert.deepEqual(await (await call(env, '/api/door', sent({ user: 'school.head', key: KEY }))).json(), { ok: false, error: 'wrong' });
  await call(env, '/admin/acces/porneste', { ...form({ user: 'school.head' }), headers: { 'content-type': 'application/x-www-form-urlencoded', cookie } });
  assert.equal((await call(env, '/api/door', sent({ user: 'school.head', key: KEY }))).status, 200);
  // a new password signs the person out everywhere; the old one no longer works
  await call(env, '/admin/acces', { ...sent({ user: 'school.head', cheie: OTHER }), headers: { 'content-type': 'application/json', cookie } });
  assert.equal((await call(env, '/api/door', sent({ user: 'school.head', key: KEY }))).status, 403);
  assert.equal((await call(env, '/api/door', sent({ user: 'school.head', key: OTHER }))).status, 200);
  // removed for good
  await call(env, '/admin/acces/scoate', { ...form({ user: 'school.head' }), headers: { 'content-type': 'application/x-www-form-urlencoded', cookie } });
  assert.equal(await env.DB.prepare('SELECT COUNT(*) AS n FROM gate_users').first('n'), 0);
  // the owner himself sees the closed site while signed in to the admin
  assert.equal(await (await call(env, '/terms', { headers: { cookie } })).text(), 'static /terms');
});

test('wrong passwords at the door are rationed, and a call from another site is refused', async (t) => {
  const env = newEnv(), { cookie } = await signIn(t, env);
  await call(env, '/admin/acces', { ...sent({ user: 'teacher', cheie: KEY }), headers: { 'content-type': 'application/json', cookie } });
  for (let n = 0; n < 5; n++) assert.equal((await call(env, '/api/door', sent({ user: 'teacher', key: OTHER }))).status, 403);
  const sixth = await call(env, '/api/door', sent({ user: 'teacher', key: KEY }));
  assert.equal(sixth.status, 429); assert.deepEqual(await sixth.json(), { ok: false, error: 'wait' });
  // another network address is not held back by them
  assert.equal((await call(env, '/api/door', { ...sent({ user: 'teacher', key: KEY }), headers: { 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.9' } })).status, 200);
  assert.equal((await call(env, '/api/door', { ...sent({ user: 'teacher', key: KEY }), headers: { 'content-type': 'application/json', origin: 'https://example.org', 'cf-connecting-ip': '198.51.100.9' } })).status, 403);
  assert.equal((await call(env, '/api/door')).status, 405);
});

test('once the owner opens the shop the door is gone and search engines may read it', async () => {
  const env = newEnv();
  assert.equal((await call(env, '/terms')).status, 401);
  await env.DB.prepare(`INSERT INTO meta (key, value) VALUES ('merch-deschis', 'true')`).run();
  const open = await call(env, '/terms');
  assert.equal(await open.text(), 'static /terms'); assert.equal(open.headers.get('x-robots-tag'), null);
  assert.equal(await (await call(env, '/robots.txt')).text(), 'static /robots.txt');
  assert.equal(await (await call(env, '/api/door', sent({ user: 'a', key: KEY }))).text(), 'static /api/door');
});

test('the admin shows only the way in without a session, and opens on the shop with one', async (t) => {
  const env = newEnv();
  const way = await call(env, '/admin'), text = await way.text();
  assert.equal(way.status, 200); assert.match(text, /Admin Tcustom/); assert.match(text, /Trimite-mi linkul de intrare/);
  assert.equal((await call(env, '/admin/merch')).status, 401);
  const { cookie, mails } = await signIn(t, env);
  assert.equal(mails[0].to[0], 'owner@example.test'); assert.match(mails[0].subject, /adminul Tcustom/);
  const first = await call(env, '/admin', { headers: { cookie } });
  assert.equal(first.status, 303); assert.equal(first.headers.get('location'), '/admin/merch');
  for (const path of ['/admin/merch', '/admin/acces', '/admin/cont', '/admin/statistici', '/admin/mai-mult']) {
    const page = await call(env, path, { headers: { cookie } }), body = await page.text();
    assert.equal(page.status, 200, path); assert.match(body, /aria-label="Tcustom"/); assert.match(body, /<nav class="menu" aria-label="Admin">/);
  }
  assert.equal((await call(env, '/admin/oferte', { headers: { cookie } })).status, 404);
  const out = await call(env, '/admin/iesire', { method: 'POST', headers: { cookie } });
  assert.equal(out.status, 303);
  assert.equal((await call(env, '/admin/merch', { headers: { cookie } })).status, 401);
});

test('the first entry: a key the owner keeps in Cloudflare opens the admin until a password is set, and never after', async () => {
  const env = newEnv({ ADMIN_SETUP_KEY: 'o-cheie-lunga-de-pornire-2026' }), site = 'https://tcustom.shop';
  const post = (cheie, ip = '5.5.5.5') => worker.fetch(new Request(`${site}/admin/pornire`, { method: 'POST', headers: { origin: site, 'content-type': 'application/x-www-form-urlencoded', 'cf-connecting-ip': ip }, body: new URLSearchParams({ cheie }) }), env, {});
  // the sign-in page offers it, and never shows the key
  const page = await (await worker.fetch(new Request(`${site}/admin`), env, {})).text();
  assert.match(page, /Prima intrare, cu cheia de pornire/); assert.ok(!page.includes('o-cheie-lunga-de-pornire-2026'));
  // a wrong key opens nothing; the right one opens a session and leads to the page where the password is chosen
  assert.equal((await post('alta-cheie')).status, 403);
  const right = await post('o-cheie-lunga-de-pornire-2026');
  assert.equal(right.status, 303); assert.equal(right.headers.get('location'), '/admin/cont'); assert.match(right.headers.get('set-cookie') || '', /tcustom-admin=/);
  const cookie = right.headers.get('set-cookie').split(';')[0];
  assert.equal((await worker.fetch(new Request(`${site}/admin/cont`, { headers: { cookie } }), env, {})).status, 200);
  // five wrong keys from one address: the sixth try waits, even with the right key
  for (let n = 0; n < 5; n++) await post('gresit', '9.9.9.9');
  assert.equal((await post('o-cheie-lunga-de-pornire-2026', '9.9.9.9')).status, 429);
  // once a user and a password exist, the key is not offered and opens nothing
  await env.DB.prepare(`INSERT INTO meta (key, value) VALUES ('cont', ?)`).bind(JSON.stringify({ user: 'owner', salt: 's', verifier: 'v', set_at: '2026-12-24T00:00:00.000Z' })).run();
  assert.equal((await post('o-cheie-lunga-de-pornire-2026', '7.7.7.7')).status, 403);
  assert.doesNotMatch(await (await worker.fetch(new Request(`${site}/admin`), env, {})).text(), /cheia de pornire/);
  // a short key, or none, is never a way in
  const none = newEnv({ ADMIN_SETUP_KEY: 'scurt' });
  assert.doesNotMatch(await (await worker.fetch(new Request(`${site}/admin`), none, {})).text(), /cheia de pornire/);
  assert.equal((await worker.fetch(new Request(`${site}/admin/pornire`, { method: 'POST', headers: { origin: site, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ cheie: 'scurt' }) }), none, {})).status, 403);
});
