// The Tcustom site: the shop, the owner's admin, and the door that keeps both shut to the public until the owner
// opens the shop. Every address comes here first (wrangler.jsonc, "run_worker_first"), so that nothing, not even a
// picture, is shown through a closed door.
import { admin, adminError } from './admin/routes.js';
import { prepare } from './admin/db.js';
import { count } from './admin/stats.js';
import { doorApi, doorPage, letIn, outside } from './gate.js';
import { shop } from './merch/shop.js';
import { carryDue } from './merch/carry.js';
import { readCatalog } from './merch/catalog.js';
import { looksTick } from './merch/looks.js';
import { renewRate, warmFacts } from './merch/sold.js';
import { stockAll } from './merch/stock.js';
import { kept } from './merch/store.js';
import { langOfPath } from './merch/words.js';

const plain = (status, text) => new Response(text, { status, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
// a closed site tells search engines to keep away, whatever it answers
function unlisted(response) {
  const out = new Response(response.body, response);
  out.headers.set('x-robots-tag', 'noindex, nofollow');
  return out;
}

// the first page of the site is the shop's first page, in each language
const FIRST = { '/': '/shop', '/ro': '/ro/magazin', '/ro/': '/ro/magazin' };
async function site(request, env, ctx) {
  const asked = new URL(request.url);
  if (FIRST[asked.pathname]) { asked.pathname = FIRST[asked.pathname]; request = new Request(asked, request); }
  const { pathname } = asked;
  // the site's own count of visits: a page tells that it was opened (src/vizite.js); nothing about the visitor is kept
  if (pathname === '/api/v') return count(request, env).catch((error) => { console.log('the count threw', String(error?.message || error)); return new Response(null, { status: 204 }); });
  // the shop: its pages in both languages, and the basket's calls
  if (langOfPath(pathname.replace(/\/+$/, '') || '/') || pathname.startsWith('/api/merch/')) {
    try { return (await shop(request, env, ctx)) || env.ASSETS.fetch(request); } catch (error) {
      console.log('the shop threw', pathname, String(error?.stack || error));
      return plain(500, 'The shop could not show this page. Please try again in a moment. / Nu am putut afișa pagina. Încearcă din nou peste puțin timp.');
    }
  }
  return env.ASSETS.fetch(request);
}

export default {
  async fetch(request, env, ctx) {
    const { pathname } = new URL(request.url);
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
      try { return await admin(request, env, ctx); } catch (error) {
        console.log('the admin threw', pathname, String(error?.stack || error));
        return adminError(request, env, pathname, error);
      }
    }
    if (!env.DB) return plain(503, 'Tcustom is not set up yet. / Tcustom nu este pornit încă.');
    await prepare(env);
    const open = Boolean(await kept(env, 'deschis', false));
    if (open) return site(request, env, ctx);
    // closed: search engines are told to stay out, and only what other services call by themselves passes the door
    if (pathname === '/robots.txt') return plain(200, 'User-agent: *\nDisallow: /\n');
    if (pathname === '/api/door' || pathname === '/api/door/out') return doorApi(request, env, pathname);
    if (!outside(pathname) && !(await letIn(request, env))) return doorPage(request);
    return unlisted(await site(request, env, ctx));
  },
  // Every six hours (wrangler.jsonc, "triggers") the site asks the maker for the stock of the whole range, so that a
  // notice that did not arrive never leaves a size on sale without stock for long (and, once a week, for what
  // carrying each product costs)
  async scheduled(controller, env, ctx) {
    if (!env.DB || !env.PRINTFUL_TOKEN) return;
    // every minute: the pictures of the products with the designs on them, a few at a time (src/merch/looks.js)
    // ... and what the shop's cards say of each product, made ahead so that a visitor does not wait for it
    if (controller?.cron === '* * * * *') { ctx.waitUntil(prepare(env).then(() => looksTick(env)).then(() => warmFacts(env)).catch((error) => console.log('the looks could not be made', String(error?.message || error)))); return; }
    ctx.waitUntil(stockAll(env).catch((error) => console.log('the stock could not be checked', String(error?.message || error)))
      .then(() => carryDue(env)).catch((error) => console.log('the cost of carrying could not be read', String(error?.message || error)))
      // the euro rate the prices in lei are made at is renewed once a week
      .then(() => renewRate(env)).catch((error) => console.log('the euro rate could not be renewed', String(error?.message || error)))
      // a reading of the partner's catalogue left unfinished (its page was closed) is carried on
      .then(async () => ((await kept(env, 'catalog', null))?.on ? readCatalog(env, 60000, 100) : null)).catch((error) => console.log('the catalogue could not be read on', String(error?.message || error))));
  },
};
