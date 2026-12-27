// Makes the shop's products from the range, and their pictures with Printful's own mock-up maker.
// A product needs nothing created at Printful: an order names Printful's catalogue variant and the print files.
// The pictures are Printful's mock-ups of exactly those files on exactly that product, copied into the site's
// file store (Printful's own addresses for them last only a short while).
import { bnrRate } from '../admin/smartbill.js';
import { clean, now } from '../admin/util.js';
import { printful } from './printful.js';
import { RANGE, addFiles, addsOf, choose, filesFor, fitted, itemByKey, retail, retailAdd, retailAddLei, retailLei, timesOf } from './range.js';
import { catalogKept, catalogOne, keep, kept, keepAbout } from './store.js';
import { LATER } from './describe.js';
import { colourSlug } from './words.js';

const PICTURES = 6;            // pictures kept for one colour of a product
const GUIDED = new Set(['tricouri', 'hanorace', 'jachete', 'pantaloni', 'sepci', 'copii']);   // the departments with a size guide
const PER_ADD = 2;             // pictures kept for one print a buyer may add, for one colour
// Printful makes only its first kind of mock-up unless it is asked for others by name. What it calls its kinds
// ("Flat", "Men's", "Lifestyle", "Halloween") is weighed here: somebody wearing or holding the product first, then
// the product in a setting, then the product alone; the kinds made for a holiday are left out.
const PEOPLE = /\b(men'?s?|women'?s?|unisex|models?|person|people|kids?|youth|boys?|girls?|toddlers?|bab(y|ies)|couple'?s?|on[- ]body)\b/i;
const SEASON = /halloween|christmas|xmas|holiday|valentine|easter|mother|father|thanksgiving|patrick|4th|july|new year|school|pride|black friday|cyber|winter|autumn|fall\b/i;
const PLAIN = /\b(flat|default|hanger|folded|ghost|product|front|back|left|right|close|zoom|detail|template|transparent|studio|basic|mockup)\b/i;
// (pictures of a label, of the pattern or of a size chart are never asked for and never kept)
const NEVER = /label|template|spec|size (chart|guide)/i;
const weight = (kind) => (SEASON.test(kind) || NEVER.test(kind) ? 0 : PEOPLE.test(kind) ? 4 : /lifestyle/i.test(kind) ? 3 : PLAIN.test(kind) ? 1 : 2);
// the importer's rule for pictures with people (14 December 2026): men and boys first, women and girls after them
const MALE = /\b(men'?s?|man|boy'?s?|male)\b/i, FEMALE = /\b(women'?s?|woman|girl'?s?|female)\b/i;
const lively = (x) => weight(`${x.option_group || ''}`) >= 3 || PEOPLE.test(`${x.title || ''} ${x.option || ''}`);
// the side of the product a view shows, by its name: a view named for the front shows the front whatever else it says
const sideOf = (view) => (/front/i.test(view) ? 'front' : /back/i.test(view) ? 'back' : /left/i.test(view) ? 'left' : /right/i.test(view) ? 'right' : '');
// (a print on the left of the chest is on the front)
const sideOfPlace = (place) => (/chest|center|front/.test(place) ? 'front' : /back/.test(place) ? 'back' : /left/.test(place) ? 'left' : /right/.test(place) ? 'right' : 'front');
// only clothes are shown by the sides that carry a print; a cap or a mug is worth seeing from every side
const CLOTHES = new Set(['tricouri', 'hanorace', 'jachete', 'copii']);
// What is asked of Printful for a product whose prints sit on "places": its plain kind first, then up to three of
// the kinds with people or a setting; and the views of the sides that carry a print. Nothing when the site does not
// know the product's kinds: Printful then makes its first one, as before.
// "more" is how many kinds are asked for besides the plain one.
export function asking(print, places, strict = true, more = 3) {
  const kinds = print?.kinds || [], views = print?.views || [];
  if (!kinds.length) return {};
  // the plain kind: Printful's "Default" or "Flat" (it lists its kinds by the alphabet, not by which comes first)
  const plain = kinds.find((k) => /^default$/i.test(k)) || kinds.find((k) => /^flat$/i.test(k)) || kinds.find((k) => weight(k) === 1) || kinds[0];
  // the best of the others, one of each sort before a second of any ("Men's" before "Men's 2")
  const rest = kinds.filter((k) => k !== plain).map((k, n) => [k, weight(k), n, k.replace(/\s*\d+$/, '')]).filter(([, w]) => w >= 2).sort((a, b) => b[1] - a[1] || a[2] - b[2]);
  const best = [...rest.filter((x, n) => rest.findIndex((y) => y[3] === x[3]) === n), ...rest.filter((x, n) => rest.findIndex((y) => y[3] === x[3]) !== n)].slice(0, more).map(([k]) => k);
  const sides = new Set(places.map(sideOfPlace)), seen = views.filter((v) => !NEVER.test(v) && !/details/i.test(v) && (!strict || sides.has(sideOf(v) || 'front'))).slice(0, 6);
  return { option_groups: [plain, ...best], ...(seen.length ? { options: seen } : {}) };
}
// The pictures kept of what Printful made, best first: the product's own picture of its first print, the ones with
// people (one of each kind before a second of any), the ones in a setting, then the rest. A view of a side that
// carries no print is left out: a T-shirt printed on the chest is not shown from the back.
// With "ownFirst" the product's own picture, which always shows the print, leads whatever else there is: for a product
// whose pictures with people do not say by their name which side they show (the vest's first one showed its back).
export function pick(mockups, places, most, strict = true, ownFirst = false) {
  // (the mock-ups of the prints asked for; all of them, should Printful name a print otherwise than it was asked)
  const sides = new Set(places.map(sideOfPlace)), own = mockups.filter((m) => places.includes(m.placement) || !m.placement), mine = own.length ? own : mockups, all = [];
  for (const m of mine) {
    // Printful's first picture of a print is often one of the named ones under it: it is then known by that one's
    // kind and view, and a view of a side that carries no print is left out like any other (the vest's first picture
    // was its back, where the logo is not)
    const twin = (m.extra || []).find((x) => x.url && x.url === m.mockup_url), twinSide = twin ? sideOf(`${twin.option || twin.title || ''}`) : '';
    if (!(strict && twinSide && !sides.has(twinSide))) all.push({ url: m.mockup_url, w: 1, main: true, kind: `${twin?.option_group || ''}`, view: 0, named: Boolean(twin) });
    for (const x of m.extra || []) {
      const view = `${x.option || x.title || ''}`, side = sideOf(view), kind = `${x.option_group || ''}`;
      if ((strict && side && !sides.has(side)) || SEASON.test(kind) || NEVER.test(kind) || NEVER.test(view)) continue;
      // a view from the front before one from a side, the back last
      all.push({ url: x.url, w: lively(x) ? Math.max(3, weight(kind)) : weight(kind), main: false, kind, view: /^front( \d+)?$/i.test(view.trim()) ? 0 : /front/i.test(view) ? 1 : /back/i.test(view) ? 3 : 2 });
    }
  }
  const good = all.filter((x, n) => /^https:\/\//.test(x.url || '') && all.findIndex((y) => y.url === x.url) === n), main = good.find((x) => x.main);
  // the product's own picture: Printful's first one when it is known by name, or when nothing surer exists; a first
  // picture with no name gives way to the plain kind's picture named "Front", which cannot be the back
  const front = good.find((x) => !x.main && x.view === 0 && weight(x.kind) === 1), first = main && (main.named || !front) ? main : front || main;
  // The order: men and boys, then other people (a couple, a child), then the product's own picture (which Printful
  // often makes with somebody in it, and says nothing of whom), then women and girls, then a setting, then the rest.
  // With no man or boy among them, the product's own picture is the first, as before.
  const band = (x) => (x === first ? (ownFirst ? -1 : 2) : x.w >= 3 ? (MALE.test(x.kind) ? 0 : FEMALE.test(x.kind) ? 3 : 1) : x.w === 2 ? 4 : x.main ? 5 : 6);
  // within a band, one of each kind before a second of any, the front view first
  const turn = new Map();
  for (const x of [...good].sort((a, b) => a.view - b.view)) { const k = `${band(x)} ${x.kind}`; x.nth = turn.get(k) || 0; turn.set(k, x.nth + 1); }
  return [...good].sort((a, b) => band(a) - band(b) || a.nth - b.nth || a.view - b.view || b.w - a.w).slice(0, most).map((x) => x.url);
}
// A catalogue product's description as a product of the shop carries it: { about: { <language>: [paragraph] },
// specs: { <language>: [point] } }, for Romanian, English and the later languages written so far
// (a sentence that names the maker is left out: customers never read that name)
const unnamed = (list) => (list || []).filter((x) => !/printful/i.test(String(x)));
export function aboutParts(about) {
  const langs = ['ro', 'en', ...LATER.filter((l) => about?.[l])];
  return { about: Object.fromEntries(langs.map((l) => [l, unnamed(about?.[l]?.text)])), specs: Object.fromEntries(langs.map((l) => [l, unnamed(about?.[l]?.specs)])) };
}
// What the shop keeps of a range entry: its variants with their prices, by the importer's choices. Null when the
// entry is out of the range, has no print files yet, or Printful does not make it in Europe.
export function productOf(entry, catalog, chosen, rate = 0) {
  const mine = chosen[entry.key] || {}, c = catalog[entry.pf]?.product;
  if (mine.off || !entry.art || !c) return null;
  const variants = choose(entry, c).variants.filter((v) => filesFor(entry, v, '')).map((v) => ({ v: v.id, c: entry.colours.length ? v.c : '', cc: entry.colours.length ? v.cc : '', s: v.s, cost: v.cost, price: retail(v.cost, timesOf(entry, chosen)), ...(rate ? { lei: retailLei(v.cost, timesOf(entry, chosen), rate) } : {}) }));
  if (!variants.length) return null;
  // the prints a buyer may add, each at Printful's price for it by the same rule
  const adds = addsOf(entry, c, variants).map((a) => ({ ...a, price: retailAdd(a.cost, timesOf(entry, chosen)), ...(rate ? { lei: retailAddLei(a.cost, timesOf(entry, chosen), rate) } : {}) }));
  // the size guide, where the product is worn: Printful's measures for the sizes sold, in their order
  const sizes = [...new Set(variants.map((v) => v.s))], cut = (rows) => (rows || []).map(([label, by]) => [label, Object.fromEntries(sizes.filter((s) => by[s]).map((s) => [s, by[s]]))]).filter(([, by]) => Object.keys(by).length);
  // (for what is not worn, the same tables are the product's dimensions)
  const guide = c.guide ? { body: GUIDED.has(entry.section) ? cut(c.guide.body) : [], item: cut(c.guide.item) } : null;
  // what the page says about the product itself, in Romanian, in English and in the later languages that have it
  const about = c.about ? aboutParts(c.about) : {};
  return { key: entry.key, pos: RANGE.indexOf(entry), section: entry.section, ro: entry.ro, en: entry.en, logo: entry.logo, pf: entry.pf, ...(entry.pick ? { pick: entry.pick } : {}), ...(entry.find ? { find: entry.find } : {}), variants, ...(adds.length ? { adds } : {}),
    ...(guide && (guide.body.length || guide.item.length) ? { guide } : {}), ...about, images: {} };
}
// Writes the products the range gives, keeping the pictures a product already has; takes out the ones no longer in.
// Returns how many products the shop has, and the pictures still to make as [key, colour].
export async function makeProducts(env) {
  const [catalog, chosen, rows] = await Promise.all([catalogKept(env), kept(env, 'gama', {}), env.DB.prepare(`SELECT key, data FROM merch_products`).all()]);
  const before = Object.fromEntries(rows.results.map((r) => [r.key, JSON.parse(r.data)])), todo = [], writes = [];
  // the prices in lei follow the BNR rate of the day the products are made; if BNR does not answer, the rate kept last
  const fresh = await bnrRate(), curs = fresh || (await kept(env, 'curs', null));
  if (fresh) await keep(env, 'curs', fresh);
  let count = 0;
  for (const entry of RANGE) {
    const product = productOf(entry, catalog, chosen, curs?.rate || 0);
    if (!product) { if (before[entry.key]) writes.push(env.DB.prepare(`DELETE FROM merch_products WHERE key = ?`).bind(entry.key)); continue; }
    count += 1;
    const colours = [...new Set(product.variants.map((v) => v.c))];
    // the pictures a product has are kept; those of a product not sold by colour, whatever colour they were kept under
    // ... unless its print files changed since: the pictures would show a print that is no longer the one sold
    product.art = JSON.stringify(entry.art);
    const stale = Boolean(before[entry.key]?.art) && before[entry.key].art !== product.art;
    const old = stale ? {} : before[entry.key]?.images || {}, had = (c) => (old[c]?.length ? old[c] : entry.colours.length ? [] : Object.values(old).flat());
    product.images = Object.fromEntries(colours.filter((c) => had(c).length).map((c) => [c, had(c)]));
    // which picture leads each colour was decided for these very pictures (lead.js): the decision stays with them
    if (!stale && before[entry.key]?.ground) product.ground = before[entry.key].ground;
    // the pictures of the prints a buyer may add: kept for the prints still offered, asked for where a colour has none
    const offered = (product.adds || []).map((a) => a.t), plus = stale ? {} : before[entry.key]?.plus || {};
    if (offered.length) product.plus = Object.fromEntries(colours.filter((c) => plus[c] && offered.every((t) => plus[c][t])).map((c) => [c, Object.fromEntries(offered.map((t) => [t, plus[c][t]]))]));
    // one set of pictures for a colour; where the print differs by size (a square sticker, a long one), one set for each print
    const bySize = entry.art.some(([, file]) => typeof file !== 'string');
    for (const c of colours) {
      if (offered.length && !product.plus[c]) todo.push([entry.key, c, '', false, true]);
      if (product.images[c]) continue;
      if (!bySize) { todo.push([entry.key, c]); continue; }
      const seen = new Set();
      for (const v of product.variants.filter((x) => x.c === c)) { const sign = filesFor(entry, v, '').map((f) => f.url).join(' '); if (!seen.has(sign)) todo.push([entry.key, c, v.s, seen.size > 0]); seen.add(sign); }
    }
    writes.push(env.DB.prepare(`INSERT INTO merch_products (key, at, visible, data) VALUES (?, ?, 1, ?) ON CONFLICT(key) DO UPDATE SET at = excluded.at, data = excluded.data`).bind(entry.key, now(), JSON.stringify(product)));
  }
  // a product the range no longer has (stickers, from 16 December 2026) leaves the shop
  for (const key of Object.keys(before)) if (!itemByKey(key)) writes.push(env.DB.prepare(`DELETE FROM merch_products WHERE key = ?`).bind(key));
  if (writes.length) await env.DB.batch(writes);
  return { count, todo };
}

// One step of making pictures: asks Printful for the mock-ups of the next colour, or looks whether the ones asked
// for are ready and copies them. "origin" is where Printful fetches the print files from.
// State kept under "poze": { on, todo: [[key, colour]], task: { key, colour, id, since } | null, done, error, wait }
// Cloudflare's free plan keeps a thousand new files a day (counted until 00:00 UTC, 02:00 in Romania); a full round of
// pictures is about four hundred. When Cloudflare refuses a file the making stops; the pictures already made stay.
const FULL = 'Cloudflare nu mai primește fișiere azi: planul gratuit salvează cel mult 1.000 pe zi. Pozele făcute până acum rămân. Mâine, după ora 02:00, apasă „Fă din nou produsele din gamă” și se fac cele care lipsesc.';
// A catalogue product that takes one print only: marked so, its shop products lose the prints a buyer could add (and
// their pictures), and the pictures of such prints still waiting to be made for them are dropped from the list.
async function onePlace(env, pf, todo) {
  const kept = await catalogOne(env, pf);
  if (kept) await keepAbout(env, { ...kept, single: true });
  const rows = (await env.DB.prepare(`SELECT key, data FROM merch_products`).all()).results.map((r) => JSON.parse(r.data)).filter((p) => p.pf === pf), keys = new Set(rows.map((p) => p.key));
  const writes = rows.filter((p) => p.adds || p.plus).map(({ adds, plus, ...rest }) => env.DB.prepare(`UPDATE merch_products SET data = ? WHERE key = ?`).bind(JSON.stringify(rest), rest.key));
  if (writes.length) await env.DB.batch(writes);
  return todo.filter(([key, , , , added]) => !(added && keys.has(key)));
}
export async function picturesStep(env, origin) {
  const state = await kept(env, 'poze', null);
  if (!state?.on) return state;
  const save = (next) => keep(env, 'poze', next).then(() => next);
  if (state.task) {
    const task = state.task, got = await printful(env, `/mockup-generator/task?task_key=${encodeURIComponent(task.id)}`);
    if (!got.ok) return save({ ...state, on: false, error: `${task.key}: ${got.error}` });
    if (got.result?.status === 'pending') return save({ ...state, wait: 4 });
    if (got.result?.status !== 'completed') return save({ ...state, task: null, level: 2, todo: state.todo.slice(1), skipped: [...(state.skipped || []), `${task.key} (${clean(got.result?.error || got.result?.status, 120)})`], wait: 1 });
    const mockups = got.result.mockups || [], entry = itemByKey(task.key), places = (entry?.art || []).map(([place]) => place);
    const row = await env.DB.prepare(`SELECT data FROM merch_products WHERE key = ?`).bind(task.key).first('data'), product = row ? JSON.parse(row) : null;
    const slug = `${colourSlug(task.colour) || 'produs'}-${task.size ? `${colourSlug(task.size) || 'm'}-` : ''}`, stamp = Date.now().toString(36);
    // copies the pictures at these addresses into the site under these names; null when Cloudflare takes no more files today
    const copy = async (urls, name) => {
      const done = [];
      for (const [n, url] of urls.entries()) {
        const picture = await fetch(url, { signal: AbortSignal.timeout(20000) }).catch(() => null);
        if (!picture?.ok) continue;
        try { await env.FILES.put(`merch/${task.key}/${name(n)}`, await picture.arrayBuffer()); } catch (error) { console.log('a picture could not be kept', String(error?.message || error)); return null; }
        done.push(`/shop/picture/${task.key}/${name(n)}?v=${stamp}`);
      }
      return done;
    };
    if (task.adds) {
      // the prints a buyer may add: for each, the product's own picture of it and one with somebody wearing it
      const plus = {};
      for (const a of product?.adds || []) {
        // (here the product's own picture leads: it shows the print plainest)
        const mine = mockups.filter((m) => m.placement === a.t), own = mine[0]?.mockup_url;
        const made = await copy([own, ...pick(mine, [a.t], PER_ADD + 1).filter((u) => u !== own)].filter(Boolean).slice(0, PER_ADD), (n) => `${slug}plus-${a.t.replace(/_/g, '-')}-${n + 1}.jpg`);
        if (!made) return save({ ...state, on: false, task: null, error: FULL });
        plus[a.t] = made;
      }
      if (product) { product.plus = { ...product.plus, [task.colour]: plus }; await env.DB.prepare(`UPDATE merch_products SET data = ? WHERE key = ?`).bind(JSON.stringify(product), task.key).run(); }
    } else {
      const urls = pick(mockups, places, PICTURES, CLOTHES.has(entry?.section), entry?.lead === 'own');
      // one picture alone, where kinds and views were asked for by name: asked again with less said (first without
      // the views, then Printful's own way), since some products answer a narrow question with a single mock-up
      if (urls.length < 2 && task.ask > 0) return save({ ...state, task: null, level: task.ask - 1, wait: 2 });
      const made = await copy(urls, (n) => `${slug}${n + 1}.jpg`);
      if (!made) return save({ ...state, on: false, task: null, error: FULL });
      // what Printful made is noted, kind and view, for the importer to see what there is to choose from
      const views = [...new Set(mockups.flatMap((m) => m.extra || []).map((x) => clean([x.option_group, x.option || x.title].filter(Boolean).join(' / '), 60)).filter(Boolean))].slice(0, 30);
      if (product && made.length) { product.images = { ...product.images, [task.colour]: task.more ? [...(product.images?.[task.colour] || []), ...made] : made }; product.views = views; await env.DB.prepare(`UPDATE merch_products SET data = ? WHERE key = ?`).bind(JSON.stringify(product), task.key).run(); }
    }
    const todo = state.todo.slice(1);
    return save({ ...state, task: null, level: 2, todo, done: (state.done || 0) + 1, on: todo.length > 0, wait: 1, error: '' });
  }
  const [key, colour, size = '', more = false, adds = false] = state.todo[0] || [];
  const entry = itemByKey(key), row = entry ? await env.DB.prepare(`SELECT data FROM merch_products WHERE key = ?`).bind(key).first('data') : null;
  const product = row ? JSON.parse(row) : null, mine = product?.variants.filter((v) => v.c === colour) || [];
  // a middle size stands for the colour
  const variant = size ? mine.find((v) => v.s === size) : mine.find((v) => v.s === 'M') || mine[Math.floor(mine.length / 2)], own = variant ? filesFor(entry, variant, origin) : null;
  const print = entry ? (await catalogOne(env, entry.pf))?.print : null, added = own && adds ? addFiles(entry, variant, (product.adds || []).map((a) => a.t), print, origin) : [];
  const files = own && added ? [...fitted(own, print, variant.v), ...added] : null;
  if (!files || (adds && !added.length)) { const todo = state.todo.slice(1); return save({ ...state, level: 2, todo, on: todo.length > 0, wait: 0 }); }
  // the kinds and views asked for: those of the product's own prints, or of the prints a buyer may add
  // how much is said: 2 the kinds and the views, 1 the kinds alone, 0 nothing (Printful's first mock-up)
  const level = state.level ?? 2, full = asking(print, (adds ? added : own).map((f) => f.type), adds || CLOTHES.has(entry.section));
  const ask = level === 2 || !full.option_groups ? (level === 0 ? {} : full) : level === 1 ? { option_groups: full.option_groups } : {}, body = { variant_ids: [variant.v], format: 'jpg', width: 1000, files: files.map((f) => ({ placement: f.type, image_url: f.url, position: f.position })) };
  let asked = await printful(env, `/mockup-generator/create-task/${entry.pf}`, { method: 'POST', body: { ...body, ...ask } });
  // a kind or a view Printful does not take for this product: asked again its plain way
  if (!asked.ok && ask.option_groups && asked.status !== 429 && /option/i.test(asked.error || '')) asked = await printful(env, `/mockup-generator/create-task/${entry.pf}`, { method: 'POST', body });
  // Printful lets only a few mock-ups be asked for in a minute: when it says so, the step waits and asks again
  if (!asked.ok && (asked.status === 429 || /too many|rate limit/i.test(asked.error))) return save({ ...state, wait: Math.min(90, Math.max(20, Number(/(\d+)\s*sec/i.exec(asked.error)?.[1]) || 60)) });
  // Printful prints this product in one place only: no print can be added to it. That is kept with the catalogue's
  // product, the shop's products made of it stop offering prints at once, and the making goes on with the rest.
  if (!asked.ok && adds && /maximum number of placements/i.test(asked.error || '')) {
    const todo = await onePlace(env, entry.pf, state.todo.slice(1));
    return save({ ...state, level: 2, todo, on: todo.length > 0, wait: 2 });
  }
  if (!asked.ok) {
    // the same refusal three times in a row is not about one product: the making stops and says why
    const skipped = [...(state.skipped || []), `${key}${colour ? `, ${colour}` : ''}${adds ? ', imprimeuri de adăugat' : ''} (${asked.error})`], same = skipped.slice(-3).filter((x) => x.endsWith(`(${asked.error})`)).length === 3;
    return save({ ...state, level: 2, todo: state.todo.slice(1), skipped, on: !same && state.todo.length > 1, error: same ? asked.error : '', wait: 2 });
  }
  return save({ ...state, task: { key, colour, size, more, adds, ask: ask.option_groups ? (ask.options ? 2 : 1) : 0, id: clean(asked.result?.task_key, 80), since: now() }, wait: 6 });
}
// A picture keeps its name in the file store when its product's pictures are made again (only its address changes, by
// its "?v="), so the store's own cache near the visitor is kept short: with a day's cache a location could answer a
// new address with the old picture, and the shop's long cache at the network's edge would then keep that for a year.
export const pictureBytes = (env, key, name) => (/^[a-z0-9-]+$/.test(key) && /^[a-z0-9-]+\.jpg$/.test(name) && env.FILES ? env.FILES.get(`merch/${key}/${name}`, { type: 'arrayBuffer', cacheTtl: 60 }) : null);
// what kind of picture these bytes are, by how they begin: Printful's mock-ups are kept as they come, under a ".jpg"
// name, and the answer should say what they really are
export function pictureKind(bytes) {
  const b = new Uint8Array(bytes.slice(0, 12)), is = (at, ...sign) => sign.every((x, n) => b[at + n] === x);
  if (is(0, 0x89, 0x50, 0x4e, 0x47)) return 'image/png';
  if (is(0, 0x52, 0x49, 0x46, 0x46) && is(8, 0x57, 0x45, 0x42, 0x50)) return 'image/webp';
  if (is(0, 0x47, 0x49, 0x46, 0x38)) return 'image/gif';
  return 'image/jpeg';
}
