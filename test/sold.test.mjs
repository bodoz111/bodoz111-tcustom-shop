// The shop's products as visitors get them: every ready look is a product, listed a page at a time and put together
// whole for its own page, the basket and the order.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { prepare } from '../src/admin/db.js';
import { bySize, designsIn, factsFrom, keyOf, lookFiles, lookPictures, parseKey, soldByKeys, soldIndex, soldList, soldOne, soldShowcase, soldStats, thingOf } from '../src/merch/sold.js';
import { listAddress, listMoved, listState } from '../src/merch/page-list.js';
import { keep, keepCatalog } from '../src/merch/store.js';
import { keepStock } from '../src/merch/stock.js';
import { settle } from '../src/merch/wares.js';
import { fakeD1 } from './d1.mjs';
import { fakeKV } from './kv.mjs';

const F = (...types) => types.map((t) => [t, t, t === 'front' || t === 'default' ? 0 : 525]);
const V = (id, c, cc, s, p) => ({ id, c, cc, s, p, img: '' });
const TEES = [['Navy', '#212642'], ['White', '#ffffff'], ['Athletic Heather', '#cececc'], ['Red', '#b22234']].flatMap(([c, cc], n) => ['S', 'M', 'L', '2XL'].map((s, k) => V(4000 + n * 10 + k, c, cc, s, s === '2XL' ? 1250 : 1046)));
const AREAS = (variants, by) => ({ names: {}, files: { 1: [1800, 2400, 150, 'fit'], 2: [2700, 1050, 300, 'fit'] }, groups: [{ ids: variants.map((v) => v.id), p: by }], kinds: [], views: [] });
const GUIDE = { body: [['Chest', { S: '86-91', M: '96-101', L: '106-111', '2XL': '127-132' }]], item: [['Length', { S: '71', M: '74', L: '76', '2XL': '81' }]] };
const PICS = (pf, design, colours, letter = 'f') => Object.fromEntries(colours.map((c) => [c.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'one', { [letter]: [`/shop/picture/b${pf}/${design}-${c.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'one'}-${letter}1.jpg?v=1`] }]));
const ready = (env, pf, design, colours, letter) => env.DB.prepare(`UPDATE looks SET state = 'ready', at = ?, data = ? WHERE pf = ? AND design = ?`).bind(new Date().toISOString(), JSON.stringify({ m: 2, colours: colours.map(([c, cc, v, dark]) => ({ c, cc, v, dark })), parts: [], pics: PICS(pf, design, colours.map(([c]) => c), letter) }), pf, design).run();

async function newEnv() {
  const shell = async (request) => (/\/shell\//.test(new URL(request.url).pathname) ? new Response('<main>%%MAIN%%</main>') : new Response('', { status: 404 }));
  const env = { DB: fakeD1(), FILES: fakeKV(), PRINTFUL_TOKEN: 'test-token', ADMIN_EMAIL: 'owner@example.test', ASSETS: { fetch: shell } };
  await prepare(env);
  const at = new Date().toISOString(), cats = [[6, 0, 'Men’s clothing'], [24, 6, 'All shirts'], [28, 6, 'All hoodies & sweatshirts'], [60, 0, 'Home & living'], [61, 60, 'Drinkware & coasters'], [62, 61, 'Mugs']];
  for (const [id, parent, title] of cats) await env.DB.prepare(`INSERT INTO base_categories (id, parent, title) VALUES (?, ?, ?)`).bind(id, parent, title).run();
  const bases = [[71, 'Unisex Staple T-Shirt | Bella + Canvas 3001', 24, 'DTG,EMBROIDERY', 1046, F('front', 'back', 'sleeve_left', 'sleeve_right')], [19, 'White Glossy Mug', 62, 'SUBLIMATION', 575, F('default')], [692, 'Unisex Heavy Blend Zip Hoodie | Gildan 18600', 28, 'DTG', 2295, F('front', 'back')]];
  for (const [pf, title, category, techniques, low, files] of bases) await env.DB.prepare(`INSERT INTO bases (pf, title, category, kind, techniques, europe, low, listed_at, read_at, data) VALUES (?, ?, ?, 'print', ?, 3, ?, ?, ?, ?)`).bind(pf, title, category, techniques, low, at, at, JSON.stringify({ files })).run();
  await settle(env);
  const zips = [V(9001, 'Navy', '#212642', 'M', 2295), V(9002, 'Navy', '#212642', 'L', 2295), V(9011, 'White', '#ffffff', 'M', 2295)], mugs = [V(1320, '', '', '11 oz', 575), V(4830, '', '', '15 oz', 750)];
  await keepCatalog(env, { id: 71, title: 'Unisex Staple T-Shirt | Bella + Canvas 3001', currency: 'EUR', desc: 'This t-shirt is everything you’ve dreamed of and more. It feels soft and lightweight.\n• 100% combed and ring-spun cotton\n• Fabric weight: 142 g/m²\nQuality checked by Printful before it ships.', variants: TEES, out: [], print: AREAS(TEES, { front: 1, back: 1 }), guide: GUIDE });
  await keepCatalog(env, { id: 19, title: 'White Glossy Mug', currency: 'EUR', desc: '', variants: mugs, out: [], print: AREAS(mugs, { default: 2 }) });
  await keepCatalog(env, { id: 692, title: 'Unisex Heavy Blend Zip Hoodie | Gildan 18600', currency: 'EUR', desc: '', variants: zips, out: [], print: AREAS(zips, { front: 1, back: 1 }) });
  await env.DB.prepare(`UPDATE wares SET read_at = ?`).bind(at).run();
  const tee = [['Navy', '#212642', 4001, true], ['White', '#ffffff', 4011, false], ['Athletic Heather', '#cececc', 4021, false]];
  await ready(env, 71, 'varsity', tee); await ready(env, 71, 'stamps', [tee[1], tee[0]]); await ready(env, 71, 't-bear', [tee[1]]);
  await ready(env, 19, 'varsity', [['', '', 1320, false]]); await ready(env, 19, 'm-wing', [['', '', 1320, false]]);
  await ready(env, 692, 'varsity', [['Navy', '#212642', 9001, true], ['White', '#ffffff', 9011, false]], 'b');
  await keep(env, 'curs', { rate: 5, date: new Date().toISOString().slice(0, 10) });
  return env;
}

test('a product is one of the partner’s products with one design on it; its key says both', () => {
  assert.deepEqual([parseKey('71-varsity'), parseKey('692-t-bear'), parseKey('71-nothing'), parseKey('hanorac'), parseKey('71'), keyOf(71, 'varsity')], [{ pf: 71, design: 'varsity' }, { pf: 692, design: 't-bear' }, null, null, null, '71-varsity']);
  assert.deepEqual([designsIn('ibsb').length, designsIn('case').length, designsIn('muntenia'), designsIn('tricouri')], [7, 12, ['m-here', 'm-wing', 'm-settings', 'm-excuse'], []]);
  assert.deepEqual(factsFrom({ variants: TEES }).Navy, { cc: '#212642', low: 1046, high: 1250, sizes: ['S', 'M', 'L', '2XL'] });
});

test('a list is asked a page at a time: the whole shop, a department, a collection, a design, a search, by price', async () => {
  const env = await newEnv(), keys = async (opts) => (await soldList(env, opts)).list.map((p) => p.key);
  // the shop's own order: things and designs take turns together (the school's designs woven with the houses'), so the
  // first products show the shop's breadth: the first thing in the first design, then it in the next and the next thing in the first…
  assert.deepEqual(await keys({}), ['71-varsity', '71-t-bear', '19-varsity', '71-stamps', '692-varsity', '19-m-wing']);
  assert.deepEqual(await keys({ section: 'tricouri' }), ['71-varsity', '71-t-bear', '71-stamps']);
  assert.deepEqual(await keys({ section: 'ibsb' }), ['71-varsity', '19-varsity', '71-stamps', '692-varsity']);
  assert.deepEqual(await keys({ section: 'case' }), ['71-t-bear', '19-m-wing']);
  assert.deepEqual(await keys({ section: 'muntenia' }), ['19-m-wing']);
  assert.deepEqual(await keys({ design: 'varsity', section: 'hanorace' }), ['692-varsity']);
  assert.deepEqual([await keys({ q: 'mug' }), await keys({ q: 'wing' }), await keys({ q: 'nothing like it' }), await keys({ design: 'not-a-design' })], [['19-varsity', '19-m-wing'], ['19-m-wing'], [], []]);
  assert.deepEqual(await keys({ order: 'pret-mare' }), ['692-varsity', '71-varsity', '71-t-bear', '71-stamps', '19-varsity', '19-m-wing']);
  // a search is met word by word, each word the beginning of a word of the thing, its department, the design or its
  // collection, in either language; a colour's name narrows by colour and the card shows it
  assert.deepEqual([await keys({ q: 'varsity mug' }), await keys({ q: 'tshirt' }), await keys({ q: 'T-shirt' }), await keys({ q: 'hoodie' }), await keys({ q: 'transilvania' }), await keys({ q: 'tricou' }), await keys({ q: 'cană' }), await keys({ q: 'a' })],
    [['19-varsity'], ['71-varsity', '71-t-bear', '71-stamps'], ['71-varsity', '71-t-bear', '71-stamps'], ['692-varsity'], ['71-t-bear'], ['71-varsity', '71-t-bear', '71-stamps'], ['19-varsity', '19-m-wing'], []]);
  assert.deepEqual((await soldList(env, { q: 'navy tshirt' })).list.map((p) => [p.key, p.variants[0].c]), [['71-varsity', 'Navy'], ['71-stamps', 'Navy']]);
  const second = await soldList(env, { per: 4, page: 2 });
  assert.deepEqual([second.list.map((p) => p.key), second.total, second.page, second.pages], [['692-varsity', '19-m-wing'], 6, 2, 2]);
  assert.equal((await soldList(env, { per: 4, page: 99 })).page, 2);
  // a card's product: the look's first colour, what that colour costs at the least and the most, its picture
  const [tee] = (await soldList(env, {})).list;
  assert.deepEqual([tee.en, tee.ro, tee.section, tee.col, tee.design, Object.keys(tee.images)], ['Varsity ’00 · Unisex Staple T-Shirt', 'Varsity ’00 · Unisex Staple T-Shirt', 'tricouri', 'ibsb', 'varsity', ['Navy']]);
  assert.deepEqual(tee.images.Navy, ['/shop/picture/b71/varsity-navy-f1.jpg?v=1']);
  // 10.46 euro at the partner, twice that, VAT on it, up to the price ending in ,90; in lei at the kept rate, ending in 9
  assert.deepEqual([tee.variants.map((v) => v.s), tee.variants[0].price, tee.variants.at(-1).price, tee.variants[0].lei, tee.variants.at(-1).lei], [['S', 'M', 'L', '2XL'], 2590, 3090, 12900, 15900]);
  // a product with its print on the back shows its back
  assert.deepEqual((await soldList(env, { section: 'hanorace' })).list[0].images.Navy, ['/shop/picture/b692/varsity-navy-b1.jpg?v=1']);
  const stats = await soldStats(env, true);
  assert.deepEqual([stats.sections, stats.cols, stats.deps, stats.designs.varsity, stats.total], [['tricouri', 'hanorace', 'cani'], { ibsb: 4, transilvania: 1, muntenia: 1 }, { tricouri: 3, hanorace: 1, cani: 2 }, 3, 6]);
  // a card also carries the thing's own name, its design's, and a shade for each colour the look has
  assert.deepEqual([tee.thing.en, tee.designName, tee.shades.map((x) => x.c), tee.shades[1].pic], ['Unisex Staple T-Shirt', 'Varsity ’00', ['Navy', 'White', 'Athletic Heather'], '/shop/picture/b71/varsity-white-f1.jpg?v=1']);
  assert.equal(thingOf('Enhanced Matte Paper Poster (cm) | Brand'), 'Enhanced Matte Paper Poster');
});

test('a list is narrowed by department, collection, design, colour and size, and counts what each choice would leave', async () => {
  const env = await newEnv(), keys = async (asked) => (await soldList(env, asked)).list.map((p) => p.key);
  // a department beside a collection; a colour (a family: the look must come in it); the card then shows that colour
  assert.deepEqual(await keys({ section: 'tricouri', col: 'transilvania' }), ['71-t-bear']);
  assert.deepEqual(await keys({ section: 'tricouri', col: 'case' }), ['71-t-bear']);
  const white = await soldList(env, { section: 'tricouri', colour: 'white' });
  assert.deepEqual(white.list.map((p) => [p.key, p.variants[0].c]), [['71-varsity', 'White'], ['71-t-bear', 'White'], ['71-stamps', 'White']]);
  assert.deepEqual(await keys({ colour: 'pink' }), []);
  assert.deepEqual(await keys({ colour: 'nonsense' }), []);
  // a size: only where clothes are listed does the list count sizes
  assert.deepEqual(await keys({ section: 'tricouri', size: '2XL' }), ['71-varsity', '71-t-bear', '71-stamps']);
  assert.deepEqual(await keys({ section: 'tricouri', size: '5XL' }), []);
  const all = await soldList(env, {}), tees = await soldList(env, { section: 'tricouri' });
  assert.deepEqual([Object.fromEntries(all.facets.deps), Object.fromEntries(all.facets.cols), all.facets.designs.get('varsity'), all.facets.sizes.size, all.per], [{ tricouri: 3, hanorace: 1, cani: 2 }, { ibsb: 4, transilvania: 1, muntenia: 1 }, 3, 0, 24]);
  assert.deepEqual([[...tees.facets.sizes.keys()].sort(bySize), tees.facets.colours.get('navy'), tees.facets.deps.get('cani')], [['S', 'M', 'L', '2XL'], 2, 2]);
  // each count keeps the other filters: with a design chosen, the departments count that design alone
  assert.deepEqual([...(await soldList(env, { design: 'm-wing' })).facets.deps], [['cani', 1]]);
  // the first page's showcase: the first product of each department, and the first few products, no thing twice
  const show = await soldShowcase(env, 3);
  assert.deepEqual([show.depts.map((d) => [d.section, d.n, d.p.key]), show.picks.map((p) => p.key), show.hero.map((p) => p.key)], [[['tricouri', 3, '71-varsity'], ['hanorace', 1, '692-varsity'], ['cani', 2, '19-varsity']], ['71-varsity', '19-varsity', '692-varsity'], ['71-varsity', '692-varsity', '19-varsity']]);
  // the index is kept for a minute; asked afresh it sees what changed
  await env.DB.prepare(`UPDATE wares SET sold = 0 WHERE pf = 19`).run();
  assert.equal((await soldIndex(env)).rows.length, 6);
  assert.equal((await soldIndex(env, true)).rows.length, 4);
});

test('sizes stand in the order people read them, whatever order the partner gives', () => {
  assert.deepEqual(['2XL', '3XL', '4XL', '5XL', 'L', 'M', 'S', 'XL', 'XS'].sort(bySize), ['XS', 'S', 'M', 'L', 'XL', '2XL', '3XL', '4XL', '5XL']);
  assert.deepEqual(['12-14Y', '3-4Y', '9-11Y', '5-6Y', '18-24M', '6-12M'].sort(bySize), ['6-12M', '18-24M', '3-4Y', '5-6Y', '9-11Y', '12-14Y']);
  assert.deepEqual(['20 oz', '11 oz', '15 oz'].sort(bySize), ['11 oz', '15 oz', '20 oz']);
  assert.deepEqual(['iPhone 15 Pro', 'iPhone 13', 'iPhone 15', 'iPhone 14'].sort(bySize), ['iPhone 13', 'iPhone 14', 'iPhone 15', 'iPhone 15 Pro']);
  assert.deepEqual(Object.values(factsFrom({ variants: [{ c: 'Navy', cc: '#212642', s: '2XL', p: 1250 }, { c: 'Navy', cc: '#212642', s: 'L', p: 1046 }, { c: 'Navy', cc: '#212642', s: 'S', p: 1046 }] }))[0].sizes, ['S', 'L', '2XL']);
});

test('a list has one tidy address: its own page in the path, the rest in the query; the filters’ form is sent on to it', () => {
  const state = (section, query) => listState(section, new URLSearchParams(query));
  assert.deepEqual(state('hanorace', 'design=stamps&culoare=navy&pagina=3'), { lead: 'dep', dep: 'hanorace', col: 'ibsb', design: 'stamps', colour: 'navy', size: '', q: '', order: '', page: 3 });
  assert.deepEqual(state('', 'dep=tricouri&design=c:transilvania&ordine=pret-mic&culoare=mov'), { lead: 'dep', dep: 'tricouri', col: 'transilvania', design: '', colour: '', size: '', q: '', order: 'pret-mic', page: 1 });
  assert.equal(listAddress('en', state('', 'dep=tricouri&design=c:transilvania&ordine=pret-mic')), '/shop/t-shirts?col=transilvania&ordine=pret-mic');
  assert.equal(listAddress('ro', state('', 'design=t-bear')), '/ro/magazin/transilvania?design=t-bear');
  assert.equal(listAddress('en', state('ibsb', ''), { design: 'varsity' }), '/shop/ibsb?design=varsity');
  assert.equal(listAddress('en', state('hanorace', 'design=stamps&pagina=3'), { colour: 'white' }), '/shop/hoodies?design=stamps&culoare=white');
  assert.equal(listAddress('en', state('hanorace', 'design=stamps'), { page: 2 }), '/shop/hoodies?design=stamps&pagina=2');
  assert.equal(listAddress('en', state('', 'q=mug')), '/shop/all?q=mug');
  // a collection's page narrowed to a department stays the collection's page: its form says where it came from
  assert.deepEqual([state('transilvania', 'dep=hanorace').lead, listAddress('en', state('transilvania', 'dep=hanorace'))], ['col', '/shop/transilvania?dep=hanorace']);
  assert.equal(listAddress('en', state('', 'via=col&dep=hanorace&design=c:transilvania')), '/shop/transilvania?dep=hanorace');
  assert.equal(listAddress('en', state('', 'via=col&dep=hanorace&design=m-wing')), '/shop/muntenia?dep=hanorace&design=m-wing');
  assert.equal(listAddress('en', state('transilvania', 'dep=hanorace'), { dep: '' }), '/shop/transilvania');
  const moved = (path, section, query) => listMoved('en', path, new URLSearchParams(query), state(section, query));
  assert.deepEqual([moved('/shop/all', '', 'dep=tricouri'), moved('/shop/all', '', 'design=varsity'), moved('/shop/all', '', 'design=c:ibsb'), moved('/shop/all', '', 'dep=&design=&culoare=navy'), moved('/shop/ibsb', 'ibsb', 'design=varsity'), moved('/shop/hoodies', 'hanorace', 'col=ibsb'), moved('/shop/all', '', 'q=mug&pagina=2'), moved('/shop/transilvania', 'transilvania', 'dep=hanorace')],
    [true, true, true, true, false, false, false, false]);
});

test('a product is put together whole for its page: the look’s colours in all their sizes, the guide, the words, its other designs', async () => {
  const env = await newEnv(), p = await soldOne(env, '71-varsity', { rate: 5, choices: true });
  assert.deepEqual([p.key, p.pf, p.section, p.col, [...new Set(p.variants.map((v) => v.c))], p.variants.length], ['71-varsity', 71, 'tricouri', 'ibsb', ['Navy', 'White', 'Athletic Heather'], 12]);
  assert.deepEqual(p.variants[0], { v: 4000, c: 'Navy', cc: '#212642', s: 'S', cost: 1046, price: 2590, lei: 12900 });
  assert.deepEqual([Object.keys(p.images), p.guide.body[0][0], Object.keys(p.guide.item[0][1])], [['Navy', 'White', 'Athletic Heather'], 'Chest', ['S', 'M', 'L', '2XL']]);
  assert.deepEqual(p.choices, [{ key: '71-varsity', name: 'Varsity ’00', col: 'ibsb', on: true }, { key: '71-stamps', name: 'Border Stamps', col: 'ibsb', on: false }, { key: '71-t-bear', name: 'Bear Minimum', col: 'transilvania', on: false }]);
  // what the page says: the design and where it is printed, who drew it; the partner's own words in English, never its name
  assert.deepEqual(p.about.ro, ['„Varsity ’00”, din Colecția IBSB, tipărit pe față.', 'Desenat de un elev IBSB. Tipărit la comandă, în Europa, de partenerul nostru de producție.']);
  assert.deepEqual([p.about.en.length, p.about.en[2], p.specs.en], [3, 'This t-shirt is everything you’ve dreamed of and more. It feels soft and lightweight.', ['100% combed and ring-spun cotton', 'Fabric weight: 142 g/m²']]);
  assert.doesNotMatch(JSON.stringify(p), /printful|cost":\s*0/i);
  const hood = await soldOne(env, '692-t-bear'), zip = await soldOne(env, '692-varsity');
  assert.equal(hood, null);
  assert.deepEqual([zip.about.en[0], zip.images.Navy], ['“Varsity ’00”, from the IBSB Collection, printed on the back.', ['/shop/picture/b692/varsity-navy-b1.jpg?v=1']]);
  assert.equal((await soldOne(env, '71-t-bear')).about.ro[0], '„Bear Minimum”, din colecția casei Transilvania, tipărit pe față.');
  // a house's design says its house wherever its name stands alone: three houses have a "Settings" of their own
  const bear = await soldOne(env, '71-t-bear');
  assert.deepEqual([bear.en, bear.designName, bear.house, p.house], ['Bear Minimum (Transilvania) · Unisex Staple T-Shirt', 'Bear Minimum', 'Transilvania', '']);
  // what is out of stock at the partner is not offered; a product with nothing left is not sold
  await keepStock(env, 71, [4000, 4001]);
  const out = { 71: new Set([4000, 4001]) };
  assert.deepEqual((await soldOne(env, '71-varsity', { out })).variants.filter((v) => v.c === 'Navy').map((v) => v.s), ['L', '2XL']);
  assert.equal(await soldOne(env, '19-varsity', { out: { 19: new Set([1320, 4830]) } }), null);
  // a product that is no longer sold, a look not made
  await env.DB.prepare(`UPDATE wares SET sold = 0 WHERE pf = 19`).run();
  assert.deepEqual([await soldOne(env, '19-varsity'), (await soldByKeys(env, ['71-varsity', '19-varsity', 'hanorac', '71-varsity'])).map((x) => x.key)], [null, ['71-varsity']]);
});

test('an order’s print file is the design’s master for that colour, placed in the variant’s own print area', async () => {
  const env = await newEnv();
  assert.deepEqual(await lookFiles(env, { pf: 71, design: 'varsity' }, 4001, 'https://tcustom.shop'), [{ type: 'front', url: 'https://tcustom.shop/assets/merch/varsity-d-1.png', position: { area_width: 1800, area_height: 2400, width: 1440, height: 1387, top: 120, left: 180 } }]);
  assert.equal((await lookFiles(env, { pf: 71, design: 'varsity' }, 4011, 'https://tcustom.shop'))[0].url, 'https://tcustom.shop/assets/merch/varsity-l-1.png');
  // a thing with a zip: on its back; a round thing: on the part of its area seen from the front
  assert.deepEqual((await lookFiles(env, { pf: 692, design: 'varsity' }, 9011, 'https://tcustom.shop')).map((f) => [f.type, f.url.split('/').pop()]), [['back', 'varsity-l-1.png']]);
  assert.deepEqual((await lookFiles(env, { pf: 19, design: 'varsity' }, 1320, 'https://tcustom.shop'))[0].position, { area_width: 2700, area_height: 1050, width: 872, height: 840, top: 105, left: 914 });
  assert.equal(await lookFiles(env, { pf: 71, design: 'varsity' }, 999, 'https://tcustom.shop'), null);
  assert.deepEqual(await lookPictures(env, { pf: 71, design: 'stamps' }), { White: ['/shop/picture/b71/stamps-white-f1.jpg?v=1'], Navy: ['/shop/picture/b71/stamps-navy-f1.jpg?v=1'] });
});

test('the shop’s pages show the products: lists with their pages, a product with its designs, the basket', async () => {
  const env = await newEnv(), site = 'https://tcustom.shop';
  const session = 'c'.repeat(48), hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(session))).toString('hex');
  await env.DB.prepare(`INSERT INTO sessions (hash, created_at, expires_at) VALUES (?, ?, ?)`).bind(hash, new Date().toISOString(), new Date(Date.now() + 864e5).toISOString()).run();
  const cookie = `__Host-tcustom-admin=${session}`, get = (path) => worker.fetch(new Request(site + path, { headers: { cookie } }), env, {}), text = async (path) => (await get(path)).text();
  // nobody without the door's leave sees a product
  assert.doesNotMatch(await (await worker.fetch(new Request(`${site}/shop/all`), env, {})).text(), /Varsity/);
  const all = await text('/shop/all');
  // a card: the picture's link to the product in its first colour, the design and the thing, the price, the colours' dots
  assert.match(all, /href="\/shop\/p\/71-varsity\?c=navy"/); assert.match(all, /<span class="card-design">.*?<b>Varsity ’00<\/b><\/span><\/span><span class="card-thing">Unisex Staple T-Shirt<\/span>/); assert.match(all, /from 129 lei/); assert.match(all, /6 products/);
  assert.match(all, /class="dot" href="\/shop\/p\/71-varsity\?c=white" title="White"/);
  // the filters: the departments that have products, every design with how many it has
  assert.match(all, /name="dep" value="tricouri">/); assert.match(all, /name="dep" value="cani">/); assert.doesNotMatch(all, /name="dep" value="sepci"/);
  assert.match(all, /name="design" value="t-bear">.*?<span>Bear Minimum<\/span><small>1<\/small>/);
  const tees = await text('/shop/t-shirts?design=stamps');
  assert.match(tees, /71-stamps/); assert.doesNotMatch(tees, /p\/71-varsity/); assert.match(tees, /1 product</); assert.match(tees, /name="design" value="stamps" checked>/); assert.match(tees, /aria-label="Remove the filter: Border Stamps"/);
  const houses = await text('/ro/magazin/case');
  assert.match(houses, /\/ro\/magazin\/p\/71-t-bear/); assert.match(houses, /2 produse/); assert.match(houses, /name="design" value="c:case" checked>/); assert.match(houses, /href="\/ro\/magazin\/transilvania"/);
  // a house's design says its house on the card: three houses have a "Settings" of their own
  assert.match(houses, /<b>Bear Minimum<\/b> <i>Transilvania<\/i>/);
  // a collection's page narrowed to a department keeps the collection's head; the department is a filter to take off
  assert.equal((await get('/shop/all?via=col&dep=tricouri&design=c%3Atransilvania')).headers.get('location'), `${site}/shop/transilvania?dep=tricouri`);
  const narrowed = await text('/shop/transilvania?dep=tricouri');
  assert.match(narrowed, /house-transilvania\.png/); assert.match(narrowed, /aria-label="Remove the filter: T-shirts"/); assert.match(narrowed, /name="via" value="col"/);
  // where a list shows one design, the thing leads the card
  assert.match(tees, /<article class="card by-thing">/); assert.doesNotMatch(all, /by-thing/);
  // the form's own address, and an old one, are sent on to the list's tidy address
  const sent = await get('/shop/all?dep=tricouri&design=c%3Atransilvania&culoare=white');
  assert.deepEqual([sent.status, sent.headers.get('location')], [302, `${site}/shop/t-shirts?col=transilvania&culoare=white`]);
  assert.equal((await get('/shop/all?design=varsity')).headers.get('location'), `${site}/shop/ibsb?design=varsity`);
  // a colour asked for shows on the card: its picture and its link
  assert.match(await text('/shop/t-shirts?culoare=white'), /class="shot" href="\/shop\/p\/71-varsity\?c=white"[^>]*><img class="ph" src="\/shop\/picture\/b71\/varsity-white-f1\.jpg/);
  // a page of the first page's size holds everything here; a search that finds nothing says so
  const nothing = await text('/shop/all?q=zzz');
  assert.match(nothing, /Nothing in the shop matches “zzz”/); assert.match(nothing, /href="\/shop\/t-shirts">T-shirts<\/a>/); assert.doesNotMatch(nothing, /data-facets/);
  const home = await text('/shop');
  assert.match(home, /71-varsity/); assert.match(home, /house-transilvania\.png/);
  const page = await text('/shop/p/71-varsity');
  // the thing's name leads, with its design said beside it; the picture carries the design's label; the collection is a link
  assert.match(page, /<h1 class="display">Unisex Staple T-Shirt <span class="pp-with">with the Varsity ’00 design<\/span><\/h1>/); assert.match(page, /data-key="71-varsity"/);
  // adding to the basket is said in place; the phone's bar carries a small picture of the product
  assert.match(page, /data-added hidden role="status"/); assert.match(page, /data-bar-pic/);
  assert.match(page, /<img data-main class="ph main" src="\/shop\/picture\/b71\/varsity-navy-f1\.jpg\?v=1"[^>]*><span class="tag">.*?<span>Varsity ’00<\/span><\/span>/); assert.match(page, /<a class="pp-col" href="\/shop\/ibsb">/);
  // the design chooser: a tab for each collection that has a design for this thing, the page's own collection open;
  // each design a thumbnail that leads to the same thing with it; the page's own design is marked
  assert.match(page, /id="dz-ibsb"[^>]* checked>/); assert.match(page, /id="dz-transilvania"[^>]*><label class="dz-tab" for="dz-transilvania">/); assert.doesNotMatch(page, /id="dz-muntenia"/);
  assert.match(page, /<a class="pick" href="\/shop\/p\/71-stamps"><span class="art art-ibsb"><img src="\/assets\/img\/d-stamps\.webp"[^>]*><\/span><span>Border Stamps<\/span><\/a>/);
  assert.match(page, /<a class="pick on" href="\/shop\/p\/71-varsity" aria-current="true">/);
  // a collection that is not open asks for its thumbnails at once (a picture that waits to be seen would never load there)
  assert.match(page, /<div class="dz-panel" id="dzp-transilvania"><a class="pick" href="\/shop\/p\/71-t-bear"><span class="art art-transilvania"><img data-art src="\/assets\/img\/d-t-bear-s\.webp" alt="" width="112" height="112"><\/span>/);
  // the sizes in their order, each with its variant; the colours as links; what the page says of the thing
  assert.deepEqual([...page.matchAll(/name="v" value="(\d+)"[^>]*data-s="([^"]+)"/g)].map((m) => [m[1], m[2]]), [['4000', 'S'], ['4001', 'M'], ['4002', 'L'], ['4003', '2XL']]);
  assert.match(page, /<a class="chip" href="\/shop\/p\/71-varsity\?c=white" title="White">/); assert.match(page, /varsity-navy-f1\.jpg/);
  assert.match(page, /Printed to order in Europe by our production partner/); assert.match(page, /100% combed and ring-spun cotton/);
  assert.match(page, /<h2 class="display">More with this design<\/h2><a class="u" href="\/shop\/ibsb\?design=varsity">See everything with Varsity ’00<\/a>/); assert.match(page, /href="\/shop\/p\/19-varsity"/);
  assert.doesNotMatch(page, /printful|"cost"|cost=/i);
  // in Romanian, in the colour asked for: its sizes, its picture, and the other designs keep the colour
  const ro = await text('/ro/magazin/p/71-varsity?c=white');
  assert.match(ro, /Desenat de un elev IBSB/); assert.match(ro, /value="4011"/); assert.doesNotMatch(ro, /ring-spun/);
  assert.match(ro, /<span class="pp-with">cu designul Varsity ’00<\/span>/); assert.match(ro, /varsity-white-f1\.jpg/); assert.match(ro, /<a class="pick" href="\/ro\/magazin\/p\/71-stamps\?c=white">/);
  // a thing with one design has no chooser; one sold in a single size says the size and asks for none
  const mug = await text('/shop/p/19-m-wing');
  assert.match(mug, /id="dz-muntenia"/); assert.match(mug, /name="v" value="1320"/);
  const zip = await text('/shop/p/692-varsity');
  assert.doesNotMatch(zip, /class="dz/); assert.match(zip, /varsity-navy-b1\.jpg/);
  // a product not made (yet) sends the visitor to the list; an address of the old range is not found
  const none = await get('/shop/p/692-t-bear');
  assert.deepEqual([none.status, none.headers.get('location')], [302, `${site}/shop/all`]);
  // the basket takes the product by its key and variant, and prices it as the page did
  globalThis.fetch = async () => new Response(JSON.stringify({ code: 200, result: [{ id: 'STANDARD', name: 'Standard', rate: '4.59', minDeliveryDays: 3, maxDeliveryDays: 5 }] }), { status: 200 });
  const basket = await worker.fetch(new Request(`${site}/api/merch/cos`, { method: 'POST', headers: { cookie, origin: site, 'content-type': 'application/json', 'sec-fetch-site': 'same-origin' }, body: JSON.stringify({ lang: 'en', country: 'RO', items: [{ k: '71-varsity', v: 4001, q: 2 }, { k: '19-varsity', v: 1320, q: 1 }, { k: 'hanorac', v: 1, q: 1 }] }) }), env, {});
  const told = await basket.json();
  assert.deepEqual([told.ok, told.count, told.items], [true, 3, [{ k: '71-varsity', v: 4001, q: 2 }, { k: '19-varsity', v: 1320, q: 1 }]]);
  assert.match(told.html, /Varsity ’00 · Unisex Staple T-Shirt/); assert.match(told.html, /258 lei|258&nbsp;lei|258\u00a0lei/);
});
