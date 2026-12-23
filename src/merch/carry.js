// What carrying one piece of each product costs at the maker's, to every country the shop delivers to, kept for the
// products feed (shop.js, "feedOf"): Google asks for the delivery cost of a product in each country it shows it in,
// and here that cost differs from product to product and may differ from country to country. One call to the maker
// answers for one product and one country, and the maker refuses calls that come too fast, so the range is read in
// steps: from the admin (Merch → Setări), where the page goes on by itself until every product is read, and by itself
// (worker.js, "scheduled"), two products at each of the site's rounds, so that no cost stays older than about a week.
// Kept apart from the products, like the stock: merch_carry, one row for each catalogue product, with the maker's
// price for one piece, without VAT, in euro cents: "net" to Romania (-1 while unknown), "rest" the other countries
// as JSON ({ "DE": 429, … }).
import { prepare } from '../admin/db.js';
import { now } from '../admin/util.js';
import { printful } from './printful.js';
import { RANGE } from './range.js';
import { catalogOne, keep, kept } from './store.js';
import { COUNTRIES } from './words.js';

const CODES = COUNTRIES.map(([code]) => code), WEEK = 7 * 86400000;
// products read in one step of the admin's round, and the seconds its page waits before the next step
export const CARRY_STEP = 4, CARRY_WAIT = 60;
const ids = () => [...new Set(RANGE.map((i) => i.pf))];
const parsed = (text) => { try { const got = JSON.parse(text || '{}'); return got && typeof got === 'object' ? got : {}; } catch { return {}; } };

// { <catalogue product>: { RO: euro cents without VAT, DE: …, … } }; empty while nothing was read
const netsOf = (r) => ({ ...parsed(r.rest), ...(r.net >= 0 ? { RO: r.net } : {}) });
export async function carryNow(env) {
  try {
    const rows = (await env.DB.prepare(`SELECT pf, net, rest FROM merch_carry`).all()).results || [];
    return Object.fromEntries(rows.map((r) => [r.pf, netsOf(r)]));
  } catch { return {}; }
}
// One product's costs, for its page: { RO: euro cents without VAT, DE: …, … }; empty while nothing was read
export async function carryOf(env, pf) {
  try { const r = await env.DB.prepare(`SELECT net, rest FROM merch_carry WHERE pf = ?`).bind(pf).first(); return r ? netsOf(r) : {}; } catch { return {}; }
}
// What is kept, for the admin: { products, countries, oldest } ("countries" is the fewest any read product has)
export async function carryKept(env) {
  const all = Object.values(await carryNow(env)).map((nets) => Object.keys(nets).length).filter((n) => n > 0);
  let oldest = '';
  try { oldest = (await env.DB.prepare(`SELECT MIN(at) AS at FROM merch_carry WHERE net >= 0 OR rest <> '{}'`).first('at')) || ''; } catch { /* nothing read yet */ }
  return { products: all.length, countries: all.length ? Math.min(...all) : 0, oldest };
}

// One piece of a product to every country, the cheapest way: { nets: { RO: 429, … }, busy }, "busy" when the maker
// said the calls come too fast (what was asked until then is dropped: the product is read again later)
async function carryOne(env, variant, wait) {
  const nets = {};
  for (let n = 0; n < CODES.length; n += 6) {
    const got = await Promise.all(CODES.slice(n, n + 6).map((code) => printful(env, '/shipping/rates', { method: 'POST', body: { recipient: { country_code: code }, items: [{ variant_id: variant, quantity: 1 }], currency: 'EUR' }, wait })));
    if (got.some((g) => g.status === 429)) return { nets: {}, busy: true };
    got.forEach((g, i) => {
      const rates = (g.ok && Array.isArray(g.result) ? g.result : []).filter((r) => (!r.currency || r.currency === 'EUR') && Number(r.rate) >= 0).map((r) => Number(r.rate));
      if (rates.length) nets[CODES[n + i]] = Math.round(Math.min(...rates) * 100);
    });
  }
  return { nets, busy: false };
}
// Reads the first "most" of the given catalogue products: { checked, failed, left, busy }, "left" being those not
// reached. A country that gave no answer keeps the cost it had; a product with no answer at all counts as failed and
// goes to the back of the queue with what it had.
async function carrySome(env, list, most, wait = 25000) {
  await prepare(env);
  let checked = 0, failed = 0, n = 0;
  for (; n < list.length && checked + failed < most; n += 1) {
    const id = list[n], variant = (await catalogOne(env, id))?.variants?.[0]?.id;
    if (!variant) continue;                             // never read from the catalogue: the shop does not sell it yet
    const { nets, busy } = await carryOne(env, variant, wait);
    if (busy) return { checked, failed, left: list.slice(n), busy: true };
    const had = await env.DB.prepare(`SELECT net, rest FROM merch_carry WHERE pf = ?`).bind(id).first(), { RO, ...others } = nets;
    await env.DB.prepare(`INSERT INTO merch_carry (pf, at, net, rest) VALUES (?, ?, ?, ?) ON CONFLICT(pf) DO UPDATE SET at = excluded.at, net = excluded.net, rest = excluded.rest`)
      .bind(id, now(), RO ?? had?.net ?? -1, JSON.stringify({ ...parsed(had?.rest), ...others })).run();
    if (Object.keys(nets).length) checked += 1; else failed += 1;
  }
  return { checked, failed, left: list.slice(n), busy: false };
}

// The admin's round over the whole range: begun here with its first step, carried on by "carryOn" each time the
// settings page comes back. The state, kept as "transport": { on, todo, total, checked, failed, at } ("at" is when
// the last round ended).
export async function carryStart(env) {
  const todo = ids();
  await keep(env, 'transport', { at: (await kept(env, 'transport', null))?.at || '', on: true, todo, total: todo.length, checked: 0, failed: 0 });
  return carryOn(env);
}
export async function carryOn(env, wait) {
  const state = await kept(env, 'transport', null);
  if (!state?.on) return state;
  const done = await carrySome(env, Array.isArray(state.todo) ? state.todo : [], CARRY_STEP, wait);
  const next = { ...state, todo: done.left, checked: (state.checked || 0) + done.checked, failed: (state.failed || 0) + done.failed };
  if (!done.left.length) { next.on = false; next.at = now(); }
  await keep(env, 'transport', next);
  return next;
}
// By itself, at each of the site's rounds: a round the admin began goes one step on; otherwise the two products whose
// cost is the oldest are read again once it is a week old (or was never read), so the range turns in about a week.
export async function carryDue(env) {
  if ((await kept(env, 'transport', null))?.on) return carryOn(env);
  await prepare(env);
  const rows = (await env.DB.prepare(`SELECT pf, at FROM merch_carry`).all()).results || [], at = Object.fromEntries(rows.map((r) => [r.pf, r.at]));
  const stale = ids().filter((id) => !at[id] || Date.now() - Date.parse(at[id]) >= WEEK).sort((a, b) => String(at[a] || '').localeCompare(String(at[b] || '')));
  return stale.length ? carrySome(env, stale, 2) : null;
}
