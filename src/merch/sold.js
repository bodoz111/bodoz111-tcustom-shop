// What the shop sells: every look that is ready (looks.js) is a product — one of the partner's products with one
// design on it, in the colours its pictures were made in. Nothing is kept twice: a product is put together when it
// is asked for, from the look (its design, colours and pictures), the ware (its department and print places) and the
// partner's product as last read (its variants, prices and size guide). A product's key is "<partner's product>-<design>".
//
// There are thousands of them, so a page never holds them all: a list asks the database for its own page of looks
// and carries light products (what a card shows); the whole product is made for its own page and for the basket.
import { now } from '../admin/util.js';
import { bnrRate } from '../admin/smartbill.js';
import { artFile, artSize, fitIn, isDesign } from './designs.js';
import { isDark } from './looks.js';
import { DESIGNS, SECTIONS, TIMES, areaOf, retail, retailLei } from './range.js';
import { inStock } from './stock.js';
import { catalogOne, keep, kept } from './store.js';
import { WORN, fitKind, mainPlace } from './wares.js';
import { COLLECTIONS, HOUSES, colourSlug } from './words.js';

export const PER_PAGE = 24;
const plain = (text) => String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
export const keyOf = (pf, design) => `${Number(pf)}-${design}`;
// { pf, design } of a product's key, or null when it is not one of these products
export function parseKey(key) {
  const m = /^(\d{1,7})-([a-z0-9-]{2,24})$/.exec(String(key || ''));
  return m && isDesign(m[2]) ? { pf: Number(m[1]), design: m[2] } : null;
}
const designOf = (key) => DESIGNS.find((d) => d[0] === key) || [key, '', key];
// the designs of a collection ("case" is the three houses together); none when the key is not a collection's
export const designsIn = (col) => (COLLECTIONS.some(([k]) => k === col) ? DESIGNS.filter((d) => d[1] === col || (col === 'case' && HOUSES.includes(d[1]))).map((d) => d[0]) : []);
// A product's name: the design, then the partner's name for the thing. (The names of the things are the partner's
// English ones in both languages until they are written in Romanian.)
const namesOf = (title, design) => { const name = `${designOf(design)[2]} · ${String(title).split('|')[0].trim()}`; return { ro: name, en: name }; };
// a look's pictures of one colour: of the side that carries its print
const picsOf = (data, colour) => { const p = data?.pics?.[colourSlug(colour || '') || 'one']; return p?.f || p?.b || []; };

// The euro rate the prices in lei are made at: the National Bank's, kept, and renewed once a week by the timed job
export async function rateNow(env) {
  const curs = await kept(env, 'curs', null);
  if (curs?.rate > 0) return curs.rate;
  const fresh = await bnrRate();
  if (fresh) await keep(env, 'curs', fresh);
  return fresh?.rate || 0;
}
export async function renewRate(env, days = 7) {
  const curs = await kept(env, 'curs', null);
  if (curs?.date && Date.now() - Date.parse(curs.date) < days * 864e5) return;
  const fresh = await bnrRate();
  if (fresh) await keep(env, 'curs', fresh);
}

// The light facts of a partner's product, for cards: by colour, what it costs at the least and at the most and the
// sizes it comes in. Kept beside the wares, made from the product as last read the first time they are asked for.
export const factsFrom = (product) => {
  const by = {};
  for (const v of product?.variants || []) {
    const f = by[v.c || ''] || (by[v.c || ''] = { cc: v.cc || '', low: v.p, high: v.p, sizes: [] });
    f.low = Math.min(f.low, v.p); f.high = Math.max(f.high, v.p);
    if (v.s && !f.sizes.includes(v.s)) f.sizes.push(v.s);
  }
  return by;
};
async function factsOf(env, pfs) {
  const want = [...new Set(pfs.map(Number))].slice(0, 90), have = new Map();
  if (!want.length) return have;
  const { results } = await env.DB.prepare(`SELECT pf, data FROM ware_facts WHERE pf IN (${want.map(() => '?').join(',')})`).bind(...want).all();
  for (const r of results) have.set(r.pf, JSON.parse(r.data));
  const writes = [];
  for (const pf of want.filter((x) => !have.has(x))) {
    const product = await catalogOne(env, pf);
    if (!product?.variants?.length) continue;
    have.set(pf, factsFrom(product));
    writes.push(env.DB.prepare(`INSERT INTO ware_facts (pf, at, data) VALUES (?, ?, ?) ON CONFLICT(pf) DO UPDATE SET at = excluded.at, data = excluded.data`).bind(pf, now(), JSON.stringify(have.get(pf))));
  }
  if (writes.length) await env.DB.batch(writes);
  return have;
}
// makes the facts of the wares that have none yet, a few at a time (the timed job, so that a visitor seldom waits)
export async function warmFacts(env, most = 20) {
  const { results } = await env.DB.prepare(`SELECT w.pf FROM wares w LEFT JOIN ware_facts f ON f.pf = w.pf WHERE w.sold = 1 AND w.read_at IS NOT NULL AND f.pf IS NULL LIMIT ?`).bind(most).all();
  if (results.length) await factsOf(env, results.map((r) => r.pf));
  return results.length;
}

const priceOf = (cost, rate) => ({ cost, price: retail(cost, TIMES), ...(rate ? { lei: retailLei(cost, TIMES, rate) } : {}) });
// A light product, of a look's row: its first colour alone, with the least and the most that colour costs
function lightOf(row, facts, rate) {
  const data = row.data ? JSON.parse(row.data) : {}, first = (data.colours || []).find((c) => picsOf(data, c.c).length), f = first ? facts?.[first.c || ''] : null;
  if (!first || !f) return null;
  const sizes = f.sizes.length ? f.sizes : [''];
  const variants = sizes.map((s, n) => ({ v: 0, c: first.c || '', cc: first.cc || f.cc, s, ...priceOf(n && n === sizes.length - 1 ? f.high : f.low, rate) }));
  return { key: keyOf(row.pf, row.design), pos: row.rank, pf: row.pf, design: row.design, col: designOf(row.design)[1], section: row.section, ...namesOf(row.title, row.design), variants, images: { [first.c || '']: picsOf(data, first.c) } };
}

const FROM = `FROM looks l JOIN wares w ON w.pf = l.pf JOIN bases b ON b.pf = l.pf WHERE l.state = 'ready' AND w.sold = 1 AND b.gone = 0`;
// One page of a list: { list: [light product], total, page, pages }. "section" is a department or a collection;
// "design" one design; "q" words looked for in the names; "order" '' (the shop's own), 'pret-mic' or 'pret-mare'.
export async function soldList(env, { section = '', design = '', q = '', order = '', page = 1, per = PER_PAGE } = {}) {
  const where = [], args = [], marks = (list) => list.map(() => '?').join(',');
  const col = designsIn(section);
  if (col.length) { where.push(`l.design IN (${marks(col)})`); args.push(...col); } else if (section) { where.push(`w.section = ?`); args.push(section); }
  if (design) { where.push(`l.design = ?`); args.push(isDesign(design) ? design : ''); }
  if (q) {
    const named = DESIGNS.filter((d) => plain(d[2]).includes(plain(q))).map((d) => d[0]);
    where.push(`(b.title LIKE ?${named.length ? ` OR l.design IN (${marks(named)})` : ''})`); args.push(`%${String(q).replace(/[%_]/g, ' ')}%`, ...named);
  }
  const cond = where.length ? ` AND ${where.join(' AND ')}` : '';
  const total = Number(await env.DB.prepare(`SELECT COUNT(*) AS n ${FROM}${cond}`).bind(...args).first('n')) || 0, pages = Math.max(1, Math.ceil(total / per)), at = Math.min(pages, Math.max(1, Math.floor(Number(page)) || 1));
  const sort = order === 'pret-mic' ? 'b.low ASC, l.rank' : order === 'pret-mare' ? 'b.low DESC, l.rank' : 'l.rank';
  const { results } = total ? await env.DB.prepare(`SELECT l.pf, l.design, l.rank, l.data, w.section, b.title ${FROM}${cond} ORDER BY ${sort} LIMIT ? OFFSET ?`).bind(...args, per, (at - 1) * per).all() : { results: [] };
  const [facts, rate] = await Promise.all([factsOf(env, results.map((r) => r.pf)), rateNow(env)]);
  return { list: results.map((r) => lightOf(r, facts.get(r.pf), rate)).filter(Boolean), total, page: at, pages };
}

// What the shop has, for its menus: the departments with products, and how many products each collection has.
// Counted at most once a minute.
const counted = new WeakMap();
export async function soldStats(env, fresh = false) {
  const last = counted.get(env.DB);
  if (!fresh && last && Date.now() - last.at < 60000) return last.stats;
  const { results } = await env.DB.prepare(`SELECT w.section, l.design, COUNT(*) AS n ${FROM} GROUP BY w.section, l.design`).all();
  const have = new Set(results.map((r) => r.section)), cols = {};
  for (const r of results) { const c = designOf(r.design)[1]; cols[c] = (cols[c] || 0) + Number(r.n); }
  const stats = { sections: SECTIONS.map(([k]) => k).filter((k) => have.has(k)), cols, total: results.reduce((sum, r) => sum + Number(r.n), 0) };
  counted.set(env.DB, { at: Date.now(), stats });
  return stats;
}

// what a product's page says of it: its design and where it is printed, who drew it and who makes it; in English
// also the partner's own words about the thing (its sentences that name the partner left out)
const COL_SAID = { en: (col) => (col === 'ibsb' ? 'the IBSB Collection' : `the ${COLLECTIONS.find(([k]) => k === col)?.[2] || col} house collection`), ro: (col) => (col === 'ibsb' ? 'Colecția IBSB' : `colecția casei ${COLLECTIONS.find(([k]) => k === col)?.[1] || col}`) };
function aboutOf(design, back, desc) {
  const name = designOf(design)[2], col = designOf(design)[1];
  const lines = String(desc || '').split(/\n+/).map((x) => x.trim()).filter((x) => x && !/printful/i.test(x));
  const specs = lines.filter((x) => /^[•\-*]/.test(x)).map((x) => x.replace(/^[•\-*]\s*/, '')).filter((x) => x.length > 2).slice(0, 12), told = lines.filter((x) => !/^[•\-*]/.test(x) && x.length > 40 && !/^size guide|^important|^disclaimer/i.test(x)).slice(0, 2);
  return { about: { en: [`“${name}”, from ${COL_SAID.en(col)}, printed on the ${back ? 'back' : 'front'}.`, 'Designed by an IBSB student. Printed to order in Europe by our production partner.', ...told],
    ro: [`„${name}”, din ${COL_SAID.ro(col)}, tipărit pe ${back ? 'spate' : 'față'}.`, 'Desenat de un elev IBSB. Tipărit la comandă, în Europa, de partenerul nostru de producție.'] }, ...(specs.length ? { specs: { en: specs } } : {}) };
}

const lookRow = (env, at) => env.DB.prepare(`SELECT l.pf, l.design, l.rank, l.data, w.section, w.places, b.title ${FROM} AND l.pf = ? AND l.design = ?`).bind(at.pf, at.design).first();
// One product whole, as its page and the basket need it, or null when it is not sold (now): its variants are those
// of the look's colours, all their sizes, without the ones out of stock ("out": stock.js). "rate" prices it in lei too.
export async function soldOne(env, key, { rate = 0, out = {}, choices = false } = {}) {
  const at = parseKey(key), row = at ? await lookRow(env, at) : null;
  if (!row) return null;
  const product = await catalogOne(env, row.pf), data = row.data ? JSON.parse(row.data) : {};
  const colours = (data.colours || []).filter((c) => picsOf(data, c.c).length), order = new Map(colours.map((c, n) => [c.c || '', n]));
  const variants = (product?.variants || []).filter((v) => order.has(v.c || '')).map((v) => ({ v: v.id, c: v.c || '', cc: v.cc || '', s: v.s, ...priceOf(v.p, rate) })).sort((a, b) => order.get(a.c) - order.get(b.c));
  if (!variants.length) return null;
  const places = row.places ? JSON.parse(row.places) : {}, back = mainPlace({ title: row.title, places }) === 'back';
  // the size guide: the partner's measures for the sizes sold; of the body only where the thing is worn
  const sizes = [...new Set(variants.map((v) => v.s))], cut = (rows) => (rows || []).map(([label, by]) => [label, Object.fromEntries(sizes.filter((s) => by[s]).map((s) => [s, by[s]]))]).filter(([, by]) => Object.keys(by).length);
  const guide = product.guide ? { body: WORN.has(row.section) ? cut(product.guide.body) : [], item: cut(product.guide.item) } : null;
  // the other designs this thing is sold with: its page offers them
  const others = choices ? (await env.DB.prepare(`SELECT design FROM looks WHERE pf = ? AND state = 'ready'`).bind(row.pf).all()).results.map((r) => r.design) : [];
  return inStock({ key: keyOf(row.pf, row.design), pos: row.rank, pf: row.pf, design: row.design, col: designOf(row.design)[1], section: row.section, ...namesOf(row.title, row.design), variants,
    ...(guide && (guide.body.length || guide.item.length) ? { guide } : {}), ...aboutOf(row.design, back, product.desc), images: Object.fromEntries(colours.map((c) => [c.c || '', picsOf(data, c.c)])),
    ...(choices ? { choices: DESIGNS.filter((d) => others.includes(d[0])).map((d) => ({ key: keyOf(row.pf, d[0]), name: d[2], col: d[1], on: d[0] === row.design })) } : {}) }, out);
}
// the products a basket names, whole; the ones not sold are left out
export async function soldByKeys(env, keys, opts = {}) {
  const want = [...new Set((keys || []).map(String))].filter((k) => parseKey(k)).slice(0, 30);
  return (await Promise.all(want.map((k) => soldOne(env, k, opts)))).filter(Boolean);
}

// The print file of a product for the partner, for the variant ordered: the design's master for a product of that
// colour, placed in that variant's own print area by the same rule its pictures were made with. Null when it cannot be made.
export async function lookFiles(env, at, variantId, origin) {
  const row = await env.DB.prepare(`SELECT w.section, w.places, b.title FROM wares w JOIN bases b ON b.pf = w.pf WHERE w.pf = ?`).bind(at.pf).first(), product = row ? await catalogOne(env, at.pf) : null;
  const places = row?.places ? JSON.parse(row.places) : null, v = (product?.variants || []).find((x) => x.id === Number(variantId));
  if (!places || !v || !artSize(at.design)) return null;
  const ware = { section: row.section, title: row.title, places }, place = mainPlace(ware), area = areaOf(product.print, v.id, places[place]);
  return area ? [{ type: places[place], url: `${origin}/assets/merch/${artFile(at.design, isDark(v.cc, v.c))}`, position: fitIn(fitKind(ware.section, places, place, ware.title), area, artSize(at.design)) }] : null;
}
// a product's pictures by colour, for the e-mail of an order: { <colour>: [address] }
export async function lookPictures(env, at) {
  const row = await env.DB.prepare(`SELECT data FROM looks WHERE pf = ? AND design = ? AND state = 'ready'`).bind(at.pf, at.design).first('data'), data = row ? JSON.parse(row) : {};
  return Object.fromEntries((data.colours || []).map((c) => [c.c || '', picsOf(data, c.c)]));
}
