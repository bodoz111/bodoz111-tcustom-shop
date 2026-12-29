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
import { familyOf, isDark } from './looks.js';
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
export const thingOf = (title) => String(title).split('|')[0].trim().replace(/\s*\((?:cm|in)\)\s*$/i, '');
const namesOf = (title, design) => { const thing = thingOf(title), name = `${designOf(design)[2]} · ${String(title).split('|')[0].trim()}`; return { ro: name, en: name, thing: { ro: thing, en: thing }, designName: designOf(design)[2] }; };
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

// Sizes in the order people read them: the partner hands them over by the alphabet ("2XL, 3XL, L, M, S, XL").
// Clothes' sizes by their scale, children's by age, everything else by its figures ("11 oz" before "15 oz").
const SCALE = { XXS: 0, '2XS': 0, XS: 1, S: 2, M: 3, L: 4, XL: 5, XXL: 6, '2XL': 6, XXXL: 7, '3XL': 7, '4XL': 8, '5XL': 9, '6XL': 10 };
const figures = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
const sizeKind = (size) => { const t = String(size || '').toUpperCase().trim(), age = /^(\d+)(?:-(\d+))?([YM])$/.exec(t); return t in SCALE ? [0, SCALE[t]] : age ? [1, Number(age[1]) * (age[3] === 'Y' ? 12 : 1)] : [2, 0]; };
export const bySize = (a, b) => { const [ka, ra] = sizeKind(a), [kb, rb] = sizeKind(b); return ka - kb || ra - rb || figures.compare(String(a || ''), String(b || '')); };

// The light facts of a partner's product, for cards: by colour, what it costs at the least and at the most and the
// sizes it comes in. Kept beside the wares, made from the product as last read the first time they are asked for.
export const factsFrom = (product) => {
  const by = {};
  for (const v of product?.variants || []) {
    const f = by[v.c || ''] || (by[v.c || ''] = { cc: v.cc || '', low: v.p, high: v.p, sizes: [] });
    f.low = Math.min(f.low, v.p); f.high = Math.max(f.high, v.p);
    if (v.s && !f.sizes.includes(v.s)) f.sizes.push(v.s);
  }
  for (const f of Object.values(by)) f.sizes.sort(bySize);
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
// The colour a list is narrowed by is a family of colours (looks.js), said as people say it: a dark grey is a grey.
export const FAMILIES = ['white', 'black', 'navy', 'grey', 'cream', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple', 'pink'];
export const famOf = (cc, name) => { const f = familyOf(cc, name); return f === 'dgrey' ? 'grey' : FAMILIES.includes(f) ? f : ''; };
// A light product, of a look's row: one colour (the first, or the first of the family asked for) with the least and
// the most that colour costs, and every colour the look has as a "shade" for the card's dots: { c, cc, pic }.
function lightOf(row, facts, rate, fam = '') {
  const data = row.data ? JSON.parse(row.data) : {}, shades = (data.colours || []).map((c) => ({ c: c.c || '', cc: c.cc || facts?.[c.c || '']?.cc || '', pic: picsOf(data, c.c)[0] || '' })).filter((x) => x.pic);
  const first = (fam && shades.find((x) => x.c && famOf(x.cc, x.c) === fam)) || shades[0], f = first ? facts?.[first.c] : null;
  if (!first || !f) return null;
  const sizes = f.sizes.length ? [...f.sizes].sort(bySize) : [''];
  const variants = sizes.map((s, n) => ({ v: 0, c: first.c, cc: first.cc || f.cc, s, ...priceOf(n && n === sizes.length - 1 ? f.high : f.low, rate) }));
  return { key: keyOf(row.pf, row.design), pos: row.rank, pf: row.pf, design: row.design, col: designOf(row.design)[1], section: row.section, ...namesOf(row.title, row.design), variants, shades, images: { [first.c]: picsOf(data, first.c) } };
}

const FROM = `FROM looks l JOIN wares w ON w.pf = l.pf JOIN bases b ON b.pf = l.pf WHERE l.state = 'ready' AND w.sold = 1 AND b.gone = 0`;
// Everything on sale, in a few words each, for lists and their filters: [{ pf, design, col, rank, section, low, title,
// fams, sizes }] in the shop's own order. Read whole at most once a minute: a list then takes its page from it and
// counts its filters without asking the database again.
const indexed = new WeakMap();
export function soldIndex(env, fresh = false) {
  const last = indexed.get(env.DB);
  if (!fresh && last && Date.now() - last.at < 60000) return last.index;
  // callers that ask while it is being read share the one reading
  const index = readIndex(env).catch((error) => { indexed.delete(env.DB); throw error; });
  indexed.set(env.DB, { at: Date.now(), index });
  return index;
}
async function readIndex(env) {
  const [wares, looks, facts] = await Promise.all([
    env.DB.prepare(`SELECT w.pf, w.section, b.title, b.low FROM wares w JOIN bases b ON b.pf = w.pf WHERE w.sold = 1 AND b.gone = 0`).all(),
    env.DB.prepare(`SELECT pf, design, rank, json_extract(data, '$.colours') AS colours FROM looks WHERE state = 'ready'`).all(),
    env.DB.prepare(`SELECT pf, data FROM ware_facts`).all()]);
  const byPf = new Map(wares.results.map((w) => [w.pf, w])), sizes = new Map(), rows = [];
  const sizesIn = (by) => { const all = new Set(); for (const c of Object.values(by || {})) for (const s of c.sizes || []) all.add(s); return [...all]; };
  for (const f of facts.results) { try { sizes.set(f.pf, sizesIn(JSON.parse(f.data))); } catch { /* a row that cannot be read has no sizes */ } }
  // a thing whose light facts were not made yet gets them now (a few dozen at most in one go; the timed job makes the rest)
  const lack = wares.results.map((w) => w.pf).filter((pf) => !sizes.has(pf));
  if (lack.length) for (const [pf, by] of await factsOf(env, lack)) sizes.set(pf, sizesIn(by));
  for (const l of looks.results) {
    const w = byPf.get(l.pf);
    if (!w || !isDesign(l.design)) continue;
    let fams = [];
    try { fams = [...new Set(JSON.parse(l.colours || '[]').filter((c) => c.c).map((c) => famOf(c.cc, c.c)).filter(Boolean))]; } catch { /* no colours */ }
    rows.push({ pf: l.pf, design: l.design, col: designOf(l.design)[1], rank: l.rank, section: w.section, low: w.low || 0, title: plain(String(w.title).split('|')[0]), fams, sizes: sizes.get(l.pf) || [] });
  }
  rows.sort((a, b) => a.rank - b.rank || a.pf - b.pf);
  return { rows };
}
// the light products of some of the index's rows, in the rows' order
async function lightsOf(env, rows, fam = '') {
  if (!rows.length) return [];
  const [{ results }, facts, rate] = await Promise.all([
    env.DB.prepare(`SELECT l.pf, l.design, l.rank, l.data, w.section, b.title ${FROM} AND (${rows.map(() => '(l.pf = ? AND l.design = ?)').join(' OR ')})`).bind(...rows.flatMap((r) => [r.pf, r.design])).all(),
    factsOf(env, rows.map((r) => r.pf)), rateNow(env)]);
  const got = new Map(results.map((r) => [keyOf(r.pf, r.design), r]));
  return rows.map((r) => got.get(keyOf(r.pf, r.design))).filter(Boolean).map((r) => lightOf(r, facts.get(r.pf), rate, fam)).filter(Boolean);
}
// The sizes a list of clothes can be narrowed by: only where what is listed is worn and its sizes are few
const sizedDept = (dep) => WORN.has(dep);
// One page of a list: { list: [light product], total, page, pages, facets }.
// "section" is a department or a collection (kept so for the old addresses), "col" a collection beside a department,
// "design" one design, "colour" a family of colours, "size" a size, "q" words looked for in the names, "order" ''
// (the shop's own), 'pret-mic' or 'pret-mare'. "facets" counts what each filter would leave, with the other filters
// kept: { deps, cols, designs, colours, sizes }, each a Map of key → how many.
export async function soldList(env, { section = '', col = '', design = '', colour = '', size = '', q = '', order = '', page = 1, per = PER_PAGE } = {}) {
  const { rows } = await soldIndex(env);
  const dep = SECTIONS.some(([k]) => k === section) ? section : '', group = col || (dep ? '' : section), own = designsIn(group), one = design ? (isDesign(design) ? design : '-') : '';
  const words = q ? plain(q) : '', named = q ? DESIGNS.filter((d) => plain(d[2]).includes(words)).map((d) => d[0]) : [];
  const fam = FAMILIES.includes(colour) ? colour : colour ? '-' : '';
  const tests = { dep: (r) => !dep || r.section === dep, col: (r) => !own.length || own.includes(r.design), design: (r) => !one || r.design === one, colour: (r) => !fam || r.fams.includes(fam),
    size: (r) => !size || r.sizes.includes(size), q: (r) => !q || r.title.includes(words) || named.includes(r.design) };
  const pass = (r, ...skip) => Object.entries(tests).every(([k, test]) => skip.includes(k) || test(r));
  const count = (keys, ...skip) => { const m = new Map(); for (const r of rows) if (pass(r, ...skip)) for (const k of [].concat(keys(r))) m.set(k, (m.get(k) || 0) + 1); return m; };
  const found = rows.filter((r) => pass(r));
  if (order === 'pret-mic') found.sort((a, b) => a.low - b.low || a.rank - b.rank); else if (order === 'pret-mare') found.sort((a, b) => b.low - a.low || a.rank - b.rank);
  const total = found.length, pages = Math.max(1, Math.ceil(total / per)), at = Math.min(pages, Math.max(1, Math.floor(Number(page)) || 1));
  const facets = { deps: count((r) => r.section, 'dep'), cols: count((r) => r.col, 'col', 'design'), designs: count((r) => r.design, 'design', 'col'), colours: count((r) => r.fams, 'colour'), sizes: sizedDept(dep) ? count((r) => r.sizes, 'size') : new Map() };
  return { list: await lightsOf(env, found.slice((at - 1) * per, at * per), fam), total, page: at, pages, per, facets };
}

// What the shop has, for its menus and its first page: the departments with products, how many products each
// department, collection and design has. Made from the index, so counted at most once a minute.
export async function soldStats(env, fresh = false) {
  const { rows } = await soldIndex(env, fresh), deps = {}, cols = {}, designs = {};
  for (const r of rows) { deps[r.section] = (deps[r.section] || 0) + 1; cols[r.col] = (cols[r.col] || 0) + 1; designs[r.design] = (designs[r.design] || 0) + 1; }
  return { sections: SECTIONS.map(([k]) => k).filter((k) => deps[k]), deps, cols, designs, total: rows.length };
}
// For the first page: the first product of every department (its picture stands for the department); three things for
// the top of the page, of three kinds and three designs; and a few products to start with, no thing twice, each with
// another of the school's designs. { depts: [{ section, n, p }], hero: [p], picks: [p] }
const HERO = [['tricouri', 'varsity'], ['hanorace', 'motto'], ['cani', 't-bear']];
export async function soldShowcase(env, picks = 8) {
  const { rows } = await soldIndex(env), firstOf = new Map(), things = [];
  for (const r of rows) { if (!firstOf.has(r.section)) firstOf.set(r.section, r); if (!things.includes(r.pf)) things.push(r.pf); }
  const look = (pf, design) => rows.find((r) => r.pf === pf && r.design === design) || rows.find((r) => r.pf === pf);
  const school = DESIGNS.filter((d) => d[1] === 'ibsb').map((d) => d[0]), top = things.slice(0, picks).map((pf, n) => look(pf, school[n % school.length]));
  const hero = [];
  for (const [section, design] of HERO) { const first = firstOf.get(section) || [...firstOf.values()].find((r) => !hero.some((h) => h.pf === r.pf)); if (first && !hero.some((h) => h.pf === first.pf)) hero.push(look(first.pf, design)); }
  const key = (r) => keyOf(r.pf, r.design), want = [...new Map([...firstOf.values(), ...top, ...hero].map((r) => [key(r), r])).values()], lights = new Map((await lightsOf(env, want)).map((p) => [p.key, p]));
  const stats = await soldStats(env), of = (list) => list.map((r) => lights.get(key(r))).filter(Boolean);
  return { depts: stats.sections.map((section) => ({ section, n: stats.deps[section], p: lights.get(key(firstOf.get(section))) })).filter((x) => x.p), hero: of(hero), picks: of(top) };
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
  const variants = (product?.variants || []).filter((v) => order.has(v.c || '')).map((v) => ({ v: v.id, c: v.c || '', cc: v.cc || '', s: v.s, ...priceOf(v.p, rate) })).sort((a, b) => order.get(a.c) - order.get(b.c) || bySize(a.s, b.s));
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
