// The shop's stock: which variants the maker's European houses are out of now. The shop hides those and shows them
// again when their stock returns, by itself: the maker tells the site when a product's stock changes (notice.js), the
// site asks for the whole range a few times a day (worker.js, "scheduled"), and asks once more for the products of a
// cart at the moment of paying (cart.js). The stock is kept apart from the products (merch_stock: one row for each
// catalogue product), so that a check never rewrites a product while its pictures are being made.
import { prepare } from '../admin/db.js';
import { now } from '../admin/util.js';
import { stockOf } from './printful.js';
import { RANGE } from './range.js';
import { catalogOne, keep } from './store.js';

// { <catalogue product>: Set of its variants without stock now }; empty while the stock was never checked
export async function outNow(env) {
  try {
    const rows = (await env.DB.prepare(`SELECT pf, out FROM merch_stock`).all()).results || [];
    return Object.fromEntries(rows.map((r) => [r.pf, new Set(JSON.parse(r.out))]));
  } catch { return {}; }
}
export const keepStock = (env, pf, out) => env.DB.prepare(`INSERT INTO merch_stock (pf, at, out) VALUES (?, ?, ?) ON CONFLICT(pf) DO UPDATE SET at = excluded.at, out = excluded.out`).bind(Number(pf), now(), JSON.stringify([...out])).run();

// A product as visitors get it: without the variants that are out of stock; null when none is left
export function inStock(product, out) {
  const gone = out[product.pf];
  if (!gone?.size) return product;
  const variants = product.variants.filter((v) => !gone.has(v.v));
  return variants.length ? { ...product, variants } : null;
}

// Asks for the stock of some catalogue products of the range and keeps the answers: { checked, failed }. A product
// whose answer does not come keeps the stock it had. "wait" is how long an answer is waited for, in milliseconds.
export async function stockStep(env, ids, wait = 25000) {
  await prepare(env);
  const wanted = [...new Set(ids.map(Number))].filter((id) => RANGE.some((i) => i.pf === id));
  let checked = 0, failed = 0;
  for (let n = 0; n < wanted.length; n += 5) {
    await Promise.all(wanted.slice(n, n + 5).map(async (id) => {
      const copy = await catalogOne(env, id);
      if (!copy) return;                              // never read from the catalogue: the shop does not sell it yet
      const got = await stockOf(env, id, wait);
      if (!got.ok) { failed += 1; return; }
      // of the variants the shop knows, those Europe is out of now (or the maker no longer lists)
      await keepStock(env, id, (copy.variants || []).map((v) => v.id).filter((v) => !got.in.has(v)));
      checked += 1;
    }));
  }
  return { checked, failed };
}
// The whole range, as the site asks by itself a few times a day and the importer may ask from the admin
export async function stockAll(env) {
  const done = await stockStep(env, RANGE.map((i) => i.pf));
  await keep(env, 'stoc', { at: now(), ...done });
  return done;
}
