// The partner's whole catalogue: listed, read a few products at a time, and shown in the admin.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { prepare } from '../src/admin/db.js';
import { catalogRows, catalogSeen, kindOf, listCatalog, readCatalog } from '../src/merch/catalog.js';
import { fakeD1 } from './d1.mjs';
import { fakeKV } from './kv.mjs';

const VARIANT = (id, regions, more = {}) => ({ id, color: 'White', color_code: '#ffffff', size: 'M', price: '10.95', image: '', availability_regions: Object.fromEntries(regions.map((r) => [r, r])), availability_status: regions.map((r) => ({ region: r, status: 'in_stock' })), ...more });
const PRODUCTS = [
  { id: 71, main_category_id: 24, type: 'T-SHIRT', type_name: 'T-Shirt', title: 'Unisex Staple T-Shirt', brand: 'Bella + Canvas', model: '3001', image: 'https://files.example/71.jpg', is_discontinued: false, techniques: [{ key: 'DTG' }, { key: 'EMBROIDERY' }] },
  { id: 206, main_category_id: 42, type: 'EMBROIDERY', type_name: 'Hat', title: 'Classic Dad Hat', brand: 'Yupoong', model: '6245CM', image: '', is_discontinued: false, techniques: [{ key: 'EMBROIDERY' }] },
  { id: 189, main_category_id: 31, type: 'CUT-SEW', type_name: 'Leggings', title: 'All-Over Print Leggings', brand: '', model: '', image: '', is_discontinued: false, techniques: [{ key: 'CUT-SEW' }] },
  { id: 900, main_category_id: 24, type: 'T-SHIRT', type_name: 'T-Shirt', title: 'A T-shirt made only in America', brand: '', model: '', image: '', is_discontinued: false, techniques: [{ key: 'DTG' }] },
  { id: 901, main_category_id: 24, type: 'T-SHIRT', type_name: 'T-Shirt', title: 'A T-shirt no longer made', brand: '', model: '', image: '', is_discontinued: true, techniques: [{ key: 'DTG' }] },
];
const DETAIL = {
  71: { product: { ...PRODUCTS[0], currency: 'EUR', description: 'A tee.', files: [{ type: 'front', title: 'Front print', additional_price: '0' }, { type: 'back', title: 'Back print', additional_price: '5.25' }], options: [] }, variants: [VARIANT(4011, ['EU', 'US']), VARIANT(4012, ['EU_LV'], { color: 'Navy', price: '12.50' }), VARIANT(4013, ['US'])] },
  206: { product: { ...PRODUCTS[1], currency: 'EUR', files: [{ type: 'embroidery_front', title: 'Front', additional_price: '0' }], options: [] }, variants: [VARIANT(7853, ['EU'], { size: 'One size', price: '13.75' })] },
  189: { product: { ...PRODUCTS[2], currency: 'EUR', files: [], options: [] }, variants: [VARIANT(8000, ['EU'], { price: '21.00' })] },
  900: { product: { ...PRODUCTS[3], currency: 'EUR', files: [], options: [] }, variants: [VARIANT(9000, ['US'])] },
};
// the partner, for a test: what it answers at each address, and the addresses asked for
function partner(over = {}) {
  const asked = [];
  globalThis.fetch = async (url) => {
    const path = new URL(url).pathname; asked.push(path + new URL(url).search);
    if (over[path]) return over[path](new URL(url));
    const json = (result) => new Response(JSON.stringify({ code: 200, result }), { status: 200, headers: { 'content-type': 'application/json' } });
    if (path === '/products') return json(PRODUCTS);
    if (path === '/categories') return json({ categories: [{ id: 24, parent_id: 6, title: 'T-shirts' }, { id: 6, parent_id: 0, title: 'Men’s clothing' }, { id: 42, parent_id: 0, title: 'Hats' }, { id: 31, parent_id: 0, title: 'Leggings' }] });
    const m = /^\/products\/(\d+)$/.exec(path);
    return m && DETAIL[m[1]] ? json(DETAIL[m[1]]) : new Response(JSON.stringify({ code: 404, result: 'Not found', error: { message: 'Not found' } }), { status: 404 });
  };
  return asked;
}
const newEnv = async (more = {}) => { const env = { DB: fakeD1(), FILES: fakeKV(), PRINTFUL_TOKEN: 'test-token', ADMIN_EMAIL: 'owner@example.test', ASSETS: { fetch: async () => new Response('', { status: 404 }) }, ...more }; await prepare(env); return env; };

test('how a product takes a design is told by its techniques', () => {
  assert.deepEqual([kindOf(['DTG', 'EMBROIDERY']), kindOf(['EMBROIDERY']), kindOf(['CUT-SEW']), kindOf(['SUBLIMATION']), kindOf(['DTFILM']), kindOf([]), kindOf(['ENGRAVING']), kindOf(['KNITTING'])], ['print', 'sewn', 'cut', 'print', 'print', 'other', 'other', 'cut']);
});

test('the catalogue is listed in one call, then read a few products at a time; only what is made in Europe counts', async () => {
  const env = await newEnv(), asked = partner();
  assert.deepEqual(await listCatalog(env), { ok: true, n: 5, error: '' });
  assert.deepEqual(asked, ['/products', '/categories']);
  // two products in the first reading, the rest in the second; a product no longer made is not read at all
  assert.deepEqual(await readCatalog(env, 6000, 2), { left: 2 });
  assert.deepEqual(await readCatalog(env, 6000, 12), { left: 0 });
  assert.deepEqual(asked.slice(2).sort(), ['/products/189', '/products/206', '/products/71', '/products/900']);
  const seen = await catalogSeen(env);
  assert.deepEqual([seen.total.n, seen.total.read, seen.total.europe, seen.total.print, seen.total.sewn, seen.total.cut].map(Number), [4, 4, 3, 1, 1, 1]);
  assert.equal(seen.state.on, false);
  const tee = (await catalogRows(env, 24)).find((r) => r.pf === 71), data = JSON.parse(tee.data);
  // of the T-shirt's three variants two are made in Europe; the cheaper one costs 10.95; a back print costs 5.25 more
  assert.deepEqual([tee.kind, tee.europe, tee.low, data.all, data.colours, data.files], ['print', 2, 1095, 3, ['White', 'Navy'], [['front', 'Front print', 0], ['back', 'Back print', 525]]]);
  assert.deepEqual((await catalogRows(env, 24)).map((r) => r.pf), [71]);
  // counted by the partner's category and kind, and by its type for what takes a print
  assert.deepEqual(seen.groups.map((g) => [g.category, g.kind, Number(g.n)]).sort(), [[24, 'print', 1], [31, 'cut', 1], [42, 'sewn', 1]]);
  assert.deepEqual(seen.types.map((t) => [t.type, Number(t.n)]), [['T-Shirt', 1]]);
});

test('a product the partner fails on is tried three times, after the others, then marked; too many calls stop the reading until the next one', async () => {
  const env = await newEnv(); let busy = true;
  const asked = partner({ '/products/189': () => new Response(JSON.stringify({ code: 500, result: 'Oops', error: { message: 'Oops' } }), { status: 500 }), '/products/206': () => (busy ? new Response(JSON.stringify({ code: 429, result: 'Too many', error: { message: 'Too many requests' } }), { status: 429 }) : new Response(JSON.stringify({ code: 200, result: DETAIL[206] }), { status: 200 })) });
  await listCatalog(env);
  // 71 is read, 189 fails once and waits its turn again, 206 says "too many": the reading stops there
  assert.deepEqual(await readCatalog(env, 6000, 12), { left: 3 });
  busy = false;
  assert.deepEqual(await readCatalog(env, 6000, 12), { left: 0 });
  const seen = await catalogSeen(env);
  assert.deepEqual([seen.total.read, seen.total.failed, seen.total.europe].map(Number), [4, 1, 2]);
  // the failing product was asked for three times, and only after the ones not yet tried
  assert.deepEqual(asked.filter((p) => p.startsWith('/products/')).slice(-4), ['/products/206', '/products/900', '/products/189', '/products/189']);
  assert.equal(asked.filter((p) => p === '/products/189').length, 3);
  // a product the partner does not know is not asked for again; a new listing has everything read again
  const gone = await newEnv(); const again = partner({ '/products/900': () => new Response(JSON.stringify({ code: 404, result: 'Not found', error: { message: 'Not found' } }), { status: 404 }) });
  await listCatalog(gone); assert.deepEqual(await readCatalog(gone, 6000, 12), { left: 0 });
  assert.equal(again.filter((p) => p === '/products/900').length, 1);
  await listCatalog(gone); assert.deepEqual(await readCatalog(gone, 6000, 2), { left: 2 });
  // while it is read again, what was known about a product is still there
  assert.equal(Number((await catalogSeen(gone)).total.europe), 3);
});

test('a list that comes in pages is read whole; a list that does not come whole changes nothing', async () => {
  const env = await newEnv(); let fail = false;
  const page = (url) => { const at = Number(url.searchParams.get('offset')) || 0; return fail && at ? new Response(JSON.stringify({ code: 500, result: 'Oops', error: { message: 'Oops' } }), { status: 500 }) : new Response(JSON.stringify({ code: 200, result: PRODUCTS.slice(at, at + 2), paging: { total: PRODUCTS.length, offset: at, limit: 2 } }), { status: 200 }); };
  const asked = partner({ '/products': page });
  assert.deepEqual(await listCatalog(env), { ok: true, n: 5, error: '' });
  assert.deepEqual(asked.filter((p) => p.startsWith('/products')), ['/products', '/products?offset=2', '/products?offset=4']);
  fail = true;
  const again = await listCatalog(env);
  assert.deepEqual([again.ok, again.n], [false, 0]);
  // nothing was marked as no longer made
  assert.equal(Number(await env.DB.prepare(`SELECT COUNT(*) AS n FROM bases WHERE gone = 0`).first('n')), 4);
});

test('the admin page reads the catalogue for its owner and shows what is made in Europe, by the partner’s categories', async () => {
  const env = await newEnv(), site = 'https://tcustom.shop'; partner();
  const session = 'a'.repeat(48), hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(session))).toString('hex');
  await env.DB.prepare(`INSERT INTO sessions (hash, created_at, expires_at) VALUES (?, ?, ?)`).bind(hash, new Date().toISOString(), new Date(Date.now() + 864e5).toISOString()).run();
  const cookie = `__Host-tcustom-admin=${session}`, get = (path) => worker.fetch(new Request(site + path, { headers: { cookie } }), env, {});
  // nobody else reaches it
  assert.notEqual((await worker.fetch(new Request(`${site}/admin/merch/catalog`), env, {})).status, 200);
  assert.match(await (await get('/admin/merch/catalog')).text(), /Catalogul nu a fost citit încă/);
  const posted = await worker.fetch(new Request(`${site}/admin/merch/catalog`, { method: 'POST', headers: { cookie, origin: site, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ fa: 'citeste' }) }), env, {});
  assert.deepEqual([posted.status, posted.headers.get('location')], [303, '/admin/merch/catalog?continua=da']);
  // the page reads on by itself and, when nothing is left, says so
  const next = await get('/admin/merch/catalog?continua=da');
  assert.deepEqual([next.status, next.headers.get('location')], [303, '/admin/merch/catalog?spus=citit']);
  const page = await (await get('/admin/merch/catalog?spus=citit')).text();
  assert.match(page, /Am citit catalogul furnizorului/); assert.match(page, /4 din 4 produse citite/);
  // the first page counts by category and carries no product; a category shows its own
  assert.match(page, /Men’s clothing › T-shirts/); assert.match(page, /1 cu zonă de tipar/); assert.doesNotMatch(page, /Unisex Staple T-Shirt/);
  const one = await (await get('/admin/merch/catalog?c=24')).text();
  assert.match(one, /Unisex Staple T-Shirt/); assert.match(one, /de la 10,95/); assert.match(one, /locuri de tipar: front, back/);
  assert.doesNotMatch(one, /made only in America/); assert.doesNotMatch(one, /Classic Dad Hat/);
});

test('a reading left unfinished is carried on by the timed job', async () => {
  const env = await newEnv(); partner();
  await listCatalog(env);
  assert.deepEqual(await readCatalog(env, 6000, 1), { left: 3 });
  const waits = [];
  await worker.scheduled({}, env, { waitUntil: (p) => waits.push(p) });
  await Promise.all(waits);
  const seen = await catalogSeen(env);
  assert.deepEqual([Number(seen.total.read), seen.state.on], [4, false]);
});
