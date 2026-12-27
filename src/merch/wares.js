// What the shop sells of the partner's catalogue (catalog.js): every product made in Europe that takes a design in a
// print area, put in one of the shop's departments, with the places of its prints by the partner's names.
// A row of "wares" for each product made in Europe says so; the buyer's designs are shown on them by looks.js.
import { now } from '../admin/util.js';
import { designKeys } from './designs.js';
import { catalogProduct, printFiles, sizeGuide } from './printful.js';
import { keepStock } from './stock.js';
import { keepCatalog } from './store.js';

// the departments of the shop: key, name in Romanian, in English
export const DEPTS = [['tricouri', 'Tricouri și topuri', 'T-shirts and tops'], ['hanorace', 'Hanorace și bluze', 'Hoodies and sweatshirts'], ['copii', 'Copii și bebeluși', 'Kids and babies'],
  ['sepci', 'Șepci și pălării', 'Caps and hats'], ['genti', 'Genți', 'Bags'], ['cani', 'Căni și sticle', 'Mugs and bottles'], ['tech', 'Telefon și birou', 'Phone and desk'],
  ['papetarie', 'Papetărie și stickere', 'Stationery and stickers'], ['casa', 'Pentru casă', 'Home'], ['postere', 'Postere și tablouri', 'Posters and wall art'], ['accesorii', 'Accesorii', 'Accessories']];
// clothes: a large print sits high on the chest, and only the sides that carry a print are shown
export const WORN = new Set(['tricouri', 'hanorace', 'copii']);
// where a buyer may add prints to the first one (the back, the sleeves)
export const EXTRAS = new Set(['tricouri', 'hanorace', 'copii', 'genti']);
// the products the shop is filled with first: a T-shirt, a hoodie, a sweatshirt, the children's T-shirt and hoodie,
// a tote bag, a mug, a bottle, a phone case, a notebook, stickers, a poster
export const MAIN = [71, 146, 145, 732, 689, 367, 19, 382, 181, 474, 358, 268];
// Left out until the owner says otherwise: glasses for wine and beer (school merchandise), business cards (not
// merchandise), shorts (their only print is low on a leg).
const LEFT_OUT = new Set([632, 653, 724, 1630]);

// The department of a product, by the partner's category (as a path of names) and the product's own name
export function sectionOf(path, title) {
  const p = String(path).toLowerCase(), t = String(title).toLowerCase();
  if (/^kids|baby/.test(p) || /\b(kids?|youth|toddler|baby|infant)\b/.test(t)) return 'copii';
  if (/hats/.test(p)) return 'sepci';
  if (/bags/.test(p)) return 'genti';
  if (/phone cases|earphone|laptop|mouse pads/.test(p)) return 'tech';
  if (/drinkware|mugs|tumblers|water bottles/.test(p)) return 'cani';
  if (/stationery/.test(p)) return 'papetarie';
  if (/wall art/.test(p)) return 'postere';
  if (/home & living/.test(p)) return 'casa';
  if (/hoodie|sweatshirt|hooded|jacket|vest\b/.test(t) || /hoodies|sweatshirts|jackets/.test(p)) return 'hanorace';
  if (/shirts|tank|crop|polo/.test(p) || /t-shirt|\btee\b|tank|polo|jersey|crop top/.test(t)) return 'tricouri';
  return 'accesorii';
}

// The places of a product's prints, by the partner's names for them: { front, back, sl, sr, tech }, or null when the
// product takes no print (embroidery alone, or only a label). One technique for the whole product: where the partner
// prints straight on the cloth (front, back, sleeve_left) that one, else its transfer print (the names ending in
// "dtf"); a thing with one print area has it under "default". "tech" is the technique to ask the print areas for,
// empty for the product's own.
export function placesOf(files, techniques = []) {
  const has = new Set((files || []).map((f) => f[0])), one = (...names) => names.find((n) => has.has(n)) || '', dtg = techniques.includes('DTG');
  const made = (front, back, sl, sr, tech) => ({ front, back, sl, sr, tech });
  if (has.has('front')) return made('front', one('back'), one('sleeve_left'), one('sleeve_right'), dtg ? 'DTG' : '');
  const transfer = one('front_dtf', 'chest_left_dtf', 'front_dtf_hat', 'front_dtf_tote', 'front_dtf_backpack');
  if (transfer) return made(transfer, one('back_dtf', 'back_dtf_tote'), one('short_sleeve_left_dtf', 'long_sleeve_left_dtf'), one('short_sleeve_right_dtf', 'long_sleeve_right_dtf'), 'DTFILM');
  return has.has('default') ? made('default', '', '', '', '') : null;
}
// A thing that closes with a zip down its front: a print in the middle of its chest is cut by the zip, so its design
// goes large on the back, the front stays plain, and its first picture shows the back (the owner, 27 December 2026).
export const isZip = (title = '') => /\bzip\b/i.test(title);
// the place of the one print a look has: the front, or the back where the front is split
export const mainPlace = (ware) => (isZip(ware.title) && ware.places?.back ? 'back' : 'front');
// a thing that is round, whose print area goes all the way round it: what is drunk from (not a coaster), a bowl
export const isWrap = (section, title = '') => (section === 'cani' && !/coaster/i.test(title)) || /\bbowl\b/i.test(title);
// how a design is fitted in a place of a product of this department (designs.js): on clothes a large print on the
// chest and the back, a small one elsewhere; on a round thing the part seen from the front; in the middle on the rest
export const fitKind = (section, places, place, title = '') => (place === 'front' || place === 'back' ? (WORN.has(section) ? (/chest_left|hat/.test(places[place]) ? 'small' : 'chest') : /hat/.test(places[place]) ? 'small' : isWrap(section, title) ? 'wrap' : 'flat') : 'small');

// A look's turn in the making of pictures: every design on the first products, design by design; then one design
// on every other product (so each is seen once, early); then the rest, product by product.
export const lookRank = (wareRank, design) => { const d = Math.max(0, designKeys.indexOf(design)); return wareRank < 100 ? d * 100 + wareRank : d === 0 ? 10000 + wareRank : 100000 + wareRank * 100 + d; };

// Gives each product made in Europe its row: department, places, whether it is sold, its turn. Sold are the ones
// printed in a print area (catalog.js: kind "print") that have a place for a print and are not left out. A product
// that is in already keeps what it has. Sold ones get a look to make for every design. Returns how many rows were added.
export async function settle(env) {
  // What is cut and sewn from cloth printed all over waits for art of its own, whatever print areas it has: it is
  // not sold, and what was waiting to be made of it is dropped.
  await env.DB.batch([env.DB.prepare(`UPDATE wares SET sold = 0 WHERE sold = 1 AND pf IN (SELECT pf FROM bases WHERE kind <> 'print')`),
    env.DB.prepare(`DELETE FROM looks WHERE state = 'todo' AND pf IN (SELECT pf FROM wares WHERE sold = 0)`)]);
  const { results: rows } = await env.DB.prepare(`SELECT b.pf, b.title, b.category, b.kind, b.techniques, b.low, b.data FROM bases b LEFT JOIN wares w ON w.pf = b.pf WHERE b.gone = 0 AND b.europe > 0 AND w.pf IS NULL ORDER BY b.low, b.pf`).all();
  if (!rows.length) return 0;
  const { results: cats } = await env.DB.prepare(`SELECT id, parent, title FROM base_categories`).all(), byId = new Map(cats.map((c) => [c.id, c]));
  const pathOf = (id) => { const out = []; for (let c = byId.get(id), k = 0; c && k < 6; c = byId.get(c.parent), k++) out.unshift(c.title); return out.join(' › '); };
  // a poster sold by the inch is left out where the same poster is sold by the centimetre
  const { results: names } = await env.DB.prepare(`SELECT title FROM bases WHERE gone = 0 AND europe > 0`).all(), titles = new Set(names.map((n) => n.title));
  const twin = (title) => /\(in\)\s*$/.test(title) && titles.has(title.replace(/\(in\)\s*$/, '(cm)'));
  const order = Object.fromEntries(DEPTS.map(([key], n) => [key, n])), writes = [];
  const wares = rows.map((r) => {
    const data = r.data ? JSON.parse(r.data) : {}, places = placesOf(data.files, String(r.techniques || '').split(',')), section = places ? sectionOf(pathOf(r.category), r.title) : '';
    return { pf: r.pf, section, places, sold: places && r.kind === 'print' && !LEFT_OUT.has(r.pf) && !twin(r.title) ? 1 : 0, low: r.low || 0 };
  });
  // the first products in their own order, the others by department and price
  const rest = wares.filter((w) => !MAIN.includes(w.pf)).sort((a, b) => (order[a.section] ?? 99) - (order[b.section] ?? 99) || a.low - b.low || a.pf - b.pf);
  const rankOf = (w) => (MAIN.includes(w.pf) ? MAIN.indexOf(w.pf) : 100 + rest.indexOf(w));
  for (const w of wares) {
    const rank = rankOf(w);
    writes.push(env.DB.prepare(`INSERT INTO wares (pf, section, places, sold, rank) VALUES (?, ?, ?, ?, ?) ON CONFLICT(pf) DO NOTHING`).bind(w.pf, w.section, w.places ? JSON.stringify(w.places) : null, w.sold, rank));
    if (w.sold) for (const d of designKeys) writes.push(env.DB.prepare(`INSERT INTO looks (pf, design, rank) VALUES (?, ?, ?) ON CONFLICT(pf, design) DO NOTHING`).bind(w.pf, d, lookRank(rank, d)));
  }
  for (let i = 0; i < writes.length; i += 50) await env.DB.batch(writes.slice(i, i + 50));
  return wares.length;
}

// Reads one product whole from the partner, as the shop needs it to sell it: its variants made in Europe, the print
// areas of the technique its prints use, its size guide. Kept with the catalogue's products (store.js).
// { ok, product, error }
export async function wareRead(env, ware) {
  const got = await catalogProduct(env, ware.pf);
  if (!got.ok) return { ok: false, product: null, error: got.error };
  const places = typeof ware.places === 'string' ? JSON.parse(ware.places) : ware.places;
  const print = await printFiles(env, ware.pf, got.product.variants.map((v) => v.id), places?.tech || '');
  const guide = await sizeGuide(env, ware.pf).catch(() => null);
  const product = { ...got.product, print: print.print, printError: print.error, ...(guide ? { guide } : {}) };
  await keepCatalog(env, product);
  await keepStock(env, ware.pf, got.product.out || []);
  await env.DB.prepare(`UPDATE wares SET read_at = ?, error = ? WHERE pf = ?`).bind(now(), print.ok ? null : print.error, ware.pf).run();
  return { ok: print.ok, product, error: print.error };
}
