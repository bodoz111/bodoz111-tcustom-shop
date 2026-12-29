// The shop's products as visitors get them: every ready look is a product, listed a page at a time and put together
// whole for its own page, the basket and the order.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { prepare } from '../src/admin/db.js';
import { designsIn, factsFrom, keyOf, lookFiles, lookPictures, parseKey, soldByKeys, soldList, soldOne, soldStats } from '../src/merch/sold.js';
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
  // the shop's own order: the first products with the first design, then with the next; the other products after them
  assert.deepEqual(await keys({}), ['71-varsity', '19-varsity', '71-stamps', '71-t-bear', '19-m-wing', '692-varsity']);
  assert.deepEqual(await keys({ section: 'tricouri' }), ['71-varsity', '71-stamps', '71-t-bear']);
  assert.deepEqual(await keys({ section: 'ibsb' }), ['71-varsity', '19-varsity', '71-stamps', '692-varsity']);
  assert.deepEqual(await keys({ section: 'case' }), ['71-t-bear', '19-m-wing']);
  assert.deepEqual(await keys({ section: 'muntenia' }), ['19-m-wing']);
  assert.deepEqual(await keys({ design: 'varsity', section: 'hanorace' }), ['692-varsity']);
  assert.deepEqual([await keys({ q: 'mug' }), await keys({ q: 'wing' }), await keys({ q: 'nothing like it' }), await keys({ design: 'not-a-design' })], [['19-varsity', '19-m-wing'], ['19-m-wing'], [], []]);
  assert.deepEqual(await keys({ order: 'pret-mare' }), ['692-varsity', '71-varsity', '71-stamps', '71-t-bear', '19-varsity', '19-m-wing']);
  const second = await soldList(env, { per: 4, page: 2 });
  assert.deepEqual([second.list.map((p) => p.key), second.total, second.page, second.pages], [['19-m-wing', '692-varsity'], 6, 2, 2]);
  assert.equal((await soldList(env, { per: 4, page: 99 })).page, 2);
  // a card's product: the look's first colour, what that colour costs at the least and the most, its picture
  const [tee] = (await soldList(env, {})).list;
  assert.deepEqual([tee.en, tee.ro, tee.section, tee.col, tee.design, Object.keys(tee.images)], ['Varsity ’00 · Unisex Staple T-Shirt', 'Varsity ’00 · Unisex Staple T-Shirt', 'tricouri', 'ibsb', 'varsity', ['Navy']]);
  assert.deepEqual(tee.images.Navy, ['/shop/picture/b71/varsity-navy-f1.jpg?v=1']);
  // 10.46 euro at the partner, twice that, VAT on it, up to the price ending in ,90; in lei at the kept rate, ending in 9
  assert.deepEqual([tee.variants.map((v) => v.s), tee.variants[0].price, tee.variants.at(-1).price, tee.variants[0].lei, tee.variants.at(-1).lei], [['S', 'M', 'L', '2XL'], 2590, 3090, 12900, 15900]);
  // a product with its print on the back shows its back
  assert.deepEqual((await soldList(env, { section: 'hanorace' })).list[0].images.Navy, ['/shop/picture/b692/varsity-navy-b1.jpg?v=1']);
  assert.deepEqual(await soldStats(env, true), { sections: ['tricouri', 'hanorace', 'cani'], cols: { ibsb: 4, transilvania: 1, muntenia: 1 }, total: 6 });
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
  assert.match(all, /href="\/shop\/p\/71-varsity"/); assert.match(all, /Varsity ’00 · Unisex Staple T-Shirt/); assert.match(all, /from 129 lei/); assert.match(all, /6 products/);
  assert.match(all, /href="\/shop\/t-shirts"/); assert.match(all, /href="\/shop\/mugs"/); assert.doesNotMatch(all, /href="\/shop\/caps"/);
  assert.match(all, /<option value="t-bear">Bear Minimum<\/option>/);
  const tees = await text('/shop/t-shirts?design=stamps');
  assert.match(tees, /71-stamps/); assert.doesNotMatch(tees, /71-varsity"/); assert.match(tees, /1 product</);
  const houses = await text('/ro/magazin/case');
  assert.match(houses, /\/ro\/magazin\/p\/71-t-bear/); assert.match(houses, /2 produse/); assert.doesNotMatch(houses, /<option value="varsity">/);
  // a page of the first page's size holds everything here; a search that finds nothing says so
  assert.match(await text('/shop/all?q=zzz'), /No product matches/);
  const home = await text('/shop');
  assert.match(home, /71-varsity/); assert.match(home, /house-transilvania\.png/);
  const page = await text('/shop/p/71-varsity');
  assert.match(page, /<h1 class="display">Varsity ’00 · Unisex Staple T-Shirt<\/h1>/); assert.match(page, /data-key="71-varsity"/);
  assert.match(page, /href="\/shop\/p\/71-stamps">Border Stamps<\/a>/); assert.match(page, /value="4001"/); assert.match(page, /varsity-navy-f1\.jpg/);
  assert.match(page, /Printed to order in Europe by our production partner/); assert.match(page, /100% combed and ring-spun cotton/);
  assert.doesNotMatch(page, /printful|"cost"/i);
  const ro = await text('/ro/magazin/p/71-varsity?c=white');
  assert.match(ro, /Desenat de un elev IBSB/); assert.match(ro, /value="4011"/); assert.doesNotMatch(ro, /ring-spun/);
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
