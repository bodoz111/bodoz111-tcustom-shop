// The site on this computer, for looking at it before it is pushed: the Worker itself, with a database and a file
// store kept in memory and the static files read from dist/ (and from src/ for the scripts, until build.mjs copies them).
// Run: node tools/preview.mjs [port]. Nothing here is used by the deployed site.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import worker from '../src/worker.js';
import { prepare } from '../src/admin/db.js';
import { doorAdd } from '../src/gate.js';
import { fakeD1 } from '../test/d1.mjs';
import { fakeKV } from '../test/kv.mjs';

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url))), PORT = Number(process.argv[2]) || 8788;
const TYPES = { '.html': 'text/html; charset=utf-8', '.txt': 'text/plain; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff': 'font/woff', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.xml': 'application/xml' };
// a static file: from dist/ when it was built, else the scripts straight from src/
function file(pathname) {
  const clean = path.normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, '');
  for (const at of [path.join(ROOT, 'dist', clean), path.join(ROOT, 'dist', clean, 'index.html'), path.join(ROOT, 'src', clean.replace(/^[/\\]assets[/\\]/, '')), path.join(ROOT, 'src', clean)]) {
    if (fs.existsSync(at) && fs.statSync(at).isFile()) return new Response(fs.readFileSync(at), { headers: { 'content-type': TYPES[path.extname(at)] || 'application/octet-stream' } });
  }
  // as Cloudflare does with "not_found_handling": "404-page"
  const gone = path.join(ROOT, 'dist', '404.html');
  return new Response(fs.existsSync(gone) ? fs.readFileSync(gone) : 'Not found', { status: 404, headers: { 'content-type': fs.existsSync(gone) ? TYPES['.html'] : TYPES['.txt'] } });
}
const env = { DB: fakeD1(), FILES: fakeKV(), ADMIN_EMAIL: 'owner@example.test', ASSETS: { fetch: async (request) => file(new URL(request.url).pathname) } };
await prepare(env);
// an owner already signed in, and one person let in through the door, so that both sides can be looked at
const session = crypto.randomBytes(24).toString('base64url');
await env.DB.prepare(`INSERT INTO sessions (hash, created_at, expires_at) VALUES (?, ?, ?)`).bind(crypto.createHash('sha256').update(session).digest('hex'), new Date().toISOString(), new Date(Date.now() + 864e5).toISOString()).run();
const keyOf = (user, password) => crypto.pbkdf2Sync(password.normalize('NFKC'), `tcustom-door/v1/${user}`, 600000, 32, 'sha256').toString('hex');
await doorAdd(env, 'guest', keyOf('guest', 'preview-pass'), 'cont de probă');
// sample products for looking at the pages: a module outside the repository, named in PREVIEW_SEED, that fills the
// database and the file store through its seed(env)
if (process.env.PREVIEW_SEED) await (await import(path.resolve(process.env.PREVIEW_SEED))).seed(env);

http.createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const body = Buffer.concat(chunks), headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string') headers.set(k, v);
  try {
    const answer = await worker.fetch(new Request(`http://localhost:${PORT}${req.url}`, { method: req.method, headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : body, redirect: 'manual' }), env, { waitUntil: (p) => p.catch?.(() => {}) });
    const out = {};
    answer.headers.forEach((v, k) => { if (k !== 'set-cookie') out[k] = v; });
    const cookies = answer.headers.getSetCookie?.() || [];
    if (cookies.length) out['set-cookie'] = cookies;
    res.writeHead(answer.status, out); res.end(Buffer.from(await answer.arrayBuffer()));
  } catch (error) { res.writeHead(500, { 'content-type': 'text/plain' }); res.end(String(error?.stack || error)); }
}).listen(PORT, () => console.log(`preview on http://localhost:${PORT}  admin cookie: tcustom-admin=${session}  door: guest / preview-pass`));
