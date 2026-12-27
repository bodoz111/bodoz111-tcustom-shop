// The shop's products out of the partner's catalogue, and the pictures of each with each design on it.
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/worker.js';
import { prepare } from '../src/admin/db.js';
import { artFile, coloursOrder, fitIn } from '../src/merch/designs.js';
import { burstAfter, burstWait, coloursFor, familyOf, frontPictures, isDark, looksSeen, looksTick } from '../src/merch/looks.js';
import { keep, kept } from '../src/merch/store.js';
import { fitKind, isWrap, isZip, lookRank, mainPlace, placesOf, sectionOf, settle } from '../src/merch/wares.js';
import { fakeD1 } from './d1.mjs';
import { fakeKV } from './kv.mjs';

const F = (...types) => types.map((t) => [t, t, t === 'front' || t === 'default' ? 0 : 525]);
const TEE = F('front', 'front_dtf', 'back', 'back_dtf', 'sleeve_left', 'sleeve_right', 'short_sleeve_left_dtf', 'label_inside', 'embroidery_chest_left', 'mockup');

test('a product goes to its department by the partner’s category and its own name', () => {
  const at = (path, title) => sectionOf(path, title);
  assert.deepEqual([at('Men’s clothing › All shirts › T-shirts', 'Unisex Staple T-Shirt | Bella + Canvas 3001'), at('Men’s clothing › All men’s clothing', 'Unisex Premium Full Zip Hoodie | Lane Seven'), at('Women’s clothing', 'Women’s Pique Polo Shirt | Gildan 64800L'),
    at('Kids’ & youth clothing › Hoodies & sweatshirts', 'Youth Heavy Blend Hoodie | Gildan 18500B'), at('Men’s clothing › All shirts', 'Baby Staple Tee | Bella + Canvas 3001B'), at('Hats › All hats › Dad hats / baseball caps', 'Classic Dad Hat'),
    at('Accessories › Bags › Tote bags', 'Eco Tote Bag'), at('Home & living › Drinkware & coasters › Mugs', 'Stainless Steel Water Bottle'), at('Accessories › Tech accessories › Phone cases', 'Clear Case for iPhone®'),
    at('Home & living › Stationery › Stickers', 'Kiss-Cut Stickers'), at('Home & living › Wall art › Posters', 'Enhanced Matte Paper Poster (cm)'), at('Home & living › Home decor › Blankets', 'Throw Blanket'), at('Accessories › Footwear › Socks', 'Black Foot Sublimated Socks')],
  ['tricouri', 'hanorace', 'tricouri', 'copii', 'copii', 'sepci', 'genti', 'cani', 'tech', 'papetarie', 'postere', 'casa', 'accesorii']);
});

test('the places of a product’s prints are one technique’s, by the partner’s names; no print area, no product', () => {
  assert.deepEqual(placesOf(TEE, ['DTG', 'EMBROIDERY', 'DTFILM']), { front: 'front', back: 'back', sl: 'sleeve_left', sr: 'sleeve_right', tech: 'DTG' });
  assert.deepEqual(placesOf(F('front_dtf', 'back_dtf', 'short_sleeve_left_dtf', 'short_sleeve_right_dtf', 'label_inside_dtf'), ['EMBROIDERY', 'DTFILM']), { front: 'front_dtf', back: 'back_dtf', sl: 'short_sleeve_left_dtf', sr: 'short_sleeve_right_dtf', tech: 'DTFILM' });
  assert.deepEqual(placesOf(F('embroidery_front', 'embroidery_back', 'front_dtf_hat', 'mockup'), ['EMBROIDERY', 'DTFILM']), { front: 'front_dtf_hat', back: '', sl: '', sr: '', tech: 'DTFILM' });
  assert.deepEqual(placesOf(F('chest_left_dtf', 'mockup'), ['EMBROIDERY', 'DTFILM']).front, 'chest_left_dtf');
  assert.deepEqual(placesOf(F('default', 'mockup'), ['SUBLIMATION']), { front: 'default', back: '', sl: '', sr: '', tech: '' });
  assert.deepEqual(placesOf(F('front', 'back', 'mockup'), ['DIGITAL']), { front: 'front', back: 'back', sl: '', sr: '', tech: '' });
  // embroidery alone, a label alone
  assert.equal(placesOf(F('embroidery_apparel_front', 'embroidery_apparel_back'), ['EMBROIDERY', 'DTFILM']), null);
  assert.equal(placesOf(F('label_outside_dtf', 'mockup'), ['EMBROIDERY', 'DTFILM']), null);
  // a large print on the chest of clothes, a small one on a cap, a sleeve and the left of the chest, the middle elsewhere
  assert.deepEqual([fitKind('tricouri', { front: 'front' }, 'front'), fitKind('tricouri', { front: 'chest_left_dtf' }, 'front'), fitKind('sepci', { front: 'front_dtf_hat' }, 'front'), fitKind('tricouri', { sl: 'sleeve_left' }, 'sl'), fitKind('papetarie', { front: 'default' }, 'front'), fitKind('genti', { back: 'back' }, 'back')],
    ['chest', 'small', 'small', 'small', 'flat', 'flat']);
  // a round thing takes the design on the part of its area seen from the front; a coaster is flat
  assert.deepEqual([fitKind('cani', { front: 'default' }, 'front', 'Stainless Steel Water Bottle'), fitKind('cani', { front: 'default' }, 'front', 'Cork-Back Coaster'), fitKind('casa', { front: 'default' }, 'front', 'Pet Bowl'), isWrap('casa', 'Throw Blanket')], ['wrap', 'flat', 'wrap', false]);
});

test('a colour is known by its code: its family, and whether the product is a dark one', () => {
  assert.deepEqual(['#ffffff', '#212642', '#0b0b0b', '#9b969c', '#f3ecd6', '#efece0', '#2a2a2e', '#b22234', '#1f4aa8', '#a4c8e1'].map((c) => familyOf(c)), ['white', 'navy', 'black', 'grey', 'cream', 'cream', 'dgrey', 'red', 'blue', 'blue']);
  assert.deepEqual(['#ffffff', '#212642', '#9b969c', '#b22234', '#a4c8e1', '#f3ecd6'].map((c) => isDark(c)), [false, true, false, true, false, false]);
  assert.deepEqual([familyOf('', 'Navy'), isDark('', 'Navy'), familyOf('', ''), isDark('', '')], ['navy', true, 'one', false]);
});

const V = (id, c, cc, s) => ({ id, c, cc, s, p: 1095 });
const COLOURS = [['White', '#ffffff'], ['Black', '#0b0b0b'], ['Navy', '#212642'], ['Sage', '#a8b5a2'], ['Athletic Heather', '#cececc'], ['Dark Grey Heather', '#3f4043'], ['Red', '#b22234'], ['Natural', '#f3ecd6']];
const TEES = COLOURS.flatMap(([c, cc], n) => ['S', 'M', 'L'].map((s, k) => V(4000 + n * 10 + k, c, cc, s)));

test('a design is shown in the colour it goes best on and in two more, each of another family', () => {
  const names = (design, variants = TEES) => coloursFor(design, variants).map((c) => `${c.c}${c.dark ? ' (dark)' : ''}`);
  assert.deepEqual(names('varsity'), ['Navy (dark)', 'White', 'Athletic Heather']);
  assert.deepEqual(names('stamps'), ['White', 'Natural', 'Navy (dark)']);
  assert.deepEqual(names('lost'), ['Navy (dark)', 'Black (dark)', 'Athletic Heather']);
  assert.deepEqual(names('m-wing'), ['White', 'Navy (dark)', 'Athletic Heather']);
  // the variant that stands for a colour is its size M
  assert.deepEqual(coloursFor('varsity', TEES).map((c) => c.v), [4021, 4001, 4041]);
  // a greyish green is a green, not the grey of the three; among greys the one called so comes first
  assert.deepEqual([familyOf('#a8b5a2', 'Sage'), familyOf('#cececc', 'Athletic Heather')], ['green', 'grey']);
  assert.deepEqual(coloursFor('varsity', [V(1, 'Silver', '#a9a9ad', 'M'), V(2, 'Athletic Heather', '#cececc', 'M'), V(3, 'Navy', '#212642', 'M')]).map((c) => c.c), ['Navy', 'Athletic Heather', 'Silver']);
  // fewer colours than three, colours of no usual family, and a product not sold by colour
  assert.deepEqual(names('varsity', TEES.filter((v) => ['Red', 'Black'].includes(v.c))), ['Black (dark)', 'Red (dark)']);
  assert.deepEqual(coloursFor('varsity', [V(1, '', '', '11 oz'), V(2, '', '', '15 oz'), V(3, '', '', '20 oz')]), [{ c: '', cc: '', v: 2, dark: false }]);
  assert.equal(coloursOrder('varsity')[0], 'navy'); assert.equal(coloursOrder('t-bear')[0], 'white');
});

test('a design is placed in a print area by the kind of print', () => {
  // the Varsity master (3258 x 3137) on a chest of 1800 x 2400 dots: four fifths of the width, from near the top
  assert.deepEqual(fitIn('chest', [1800, 2400], [3258, 3137]), { area_width: 1800, area_height: 2400, width: 1440, height: 1387, top: 120, left: 180 });
  // a tall design is held by the height; a small area takes it nearly whole, in the middle; so does a flat thing
  assert.deepEqual(fitIn('chest', [1800, 1200], [3003, 3793]), { area_width: 1800, area_height: 1200, width: 760, height: 960, top: 60, left: 520 });
  assert.deepEqual(fitIn('small', [600, 525], [3258, 3137]), { area_width: 600, area_height: 525, width: 502, height: 483, top: 21, left: 49 });
  assert.deepEqual(fitIn('flat', [2700, 1050], [3752, 2135]), { area_width: 2700, area_height: 1050, width: 1476, height: 840, top: 105, left: 612 });
  // round a bottle whose area is 2557 x 1582 dots the design keeps to the front: a little over a third of the way round
  assert.deepEqual(fitIn('wrap', [2557, 1582], [3258, 3137]), { area_width: 2557, area_height: 1582, width: 921, height: 886, top: 348, left: 818 });
  assert.deepEqual([artFile('varsity', true), artFile('varsity', false), artFile('lost', true), artFile('lost', false)], ['varsity-d-1.png', 'varsity-l-1.png', 'lost-1.png', 'lost-1.png']);
});

// ---- the partner, for a test
// (the real job sends two requests, rests a minute, and looks for a mock-up twenty seconds after asking at the soonest)
const QUICK = { reset: 0, fresh: 0 };
const REGION = { availability_regions: { EU: 'Europe' }, availability_status: [{ region: 'EU', status: 'in_stock' }] };
const DETAIL = {
  71: { product: { id: 71, title: 'Unisex Staple T-Shirt | Bella + Canvas 3001', brand: 'Bella + Canvas', model: '3001', currency: 'EUR', description: 'A tee.', techniques: [{ key: 'DTG', is_default: true }, { key: 'EMBROIDERY' }], files: TEE.map(([type, title, cents]) => ({ type, title, additional_price: String(cents / 100) })), options: [] },
    variants: TEES.map((v) => ({ id: v.id, color: v.c, color_code: v.cc, size: v.s, price: '10.95', image: '', ...REGION })) },
  19: { product: { id: 19, title: 'White Glossy Mug', brand: '', model: '', currency: 'EUR', description: 'A mug.', techniques: [{ key: 'SUBLIMATION', is_default: true }], files: [{ type: 'default', title: 'Print file', additional_price: '0' }], options: [] },
    variants: [{ id: 1320, color: 'White', color_code: '#ffffff', size: '11 oz', price: '5.75', image: '', ...REGION }, { id: 4830, color: 'White', color_code: '#ffffff', size: '15 oz', price: '7.50', image: '', ...REGION }] },
};
const ZIPS = [['Navy', '#212642'], ['White', '#ffffff'], ['Heather Grey', '#cececc']].flatMap(([c, cc], n) => ['S', 'M', 'L'].map((s, k) => V(9000 + n * 10 + k, c, cc, s)));
DETAIL[692] = { product: { id: 692, title: 'Unisex Heavy Blend Zip Hoodie | Gildan 18600', brand: 'Gildan', model: '18600', currency: 'EUR', description: 'A zip hoodie.', techniques: [{ key: 'DTG', is_default: true }], files: [{ type: 'front', title: 'Front print', additional_price: '0' }, { type: 'back', title: 'Back print', additional_price: '5.25' }], options: [] },
  variants: ZIPS.map((v) => ({ id: v.id, color: v.c, color_code: v.cc, size: v.s, price: '22.95', image: '', ...REGION })) };
const PRINT = {
  692: { product_id: 692, available_placements: { front: 'Front print', back: 'Back print' }, printfiles: [{ printfile_id: 7, width: 1800, height: 2400, dpi: 150, fill_mode: 'fit' }, { printfile_id: 8, width: 1500, height: 1800, dpi: 150, fill_mode: 'fit' }],
    variant_printfiles: ZIPS.map((v) => ({ variant_id: v.id, placements: { front: 8, back: 7 } })), option_groups: ['Flat'], options: ['Front', 'Back'] },
  71: { product_id: 71, available_placements: { front: 'Front print', back: 'Back print', sleeve_left: 'Left sleeve', sleeve_right: 'Right sleeve' }, printfiles: [{ printfile_id: 1, width: 1800, height: 2400, dpi: 150, fill_mode: 'fit' }, { printfile_id: 2, width: 600, height: 525, dpi: 150, fill_mode: 'fit' }],
    variant_printfiles: TEES.map((v) => ({ variant_id: v.id, placements: { front: 1, back: 1, sleeve_left: 2, sleeve_right: 2 } })), option_groups: ['Flat', 'Men’s', 'Women’s'], options: ['Front', 'Back', 'Left', 'Right'] },
  19: { product_id: 19, available_placements: { default: 'Print file' }, printfiles: [{ printfile_id: 5, width: 2700, height: 1050, dpi: 300, fill_mode: 'fit' }], variant_printfiles: [{ variant_id: 1320, placements: { default: 5 } }, { variant_id: 4830, placements: { default: 5 } }], option_groups: ['Default'], options: ['Front view', 'Handle on left'] },
};
function partner(over = {}) {
  const seen = { asked: [], tasks: new Map(), calls: [] }, json = (result, status = 200) => new Response(JSON.stringify(status < 400 ? { code: status, result } : { code: status, result: result, error: { message: result } }), { status });
  globalThis.fetch = async (url, init = {}) => {
    const u = new URL(url), path = u.pathname; seen.calls.push(`${init.method || 'GET'} ${path}${u.search}`);
    if (u.host === 'pics.example') return new Response(new Uint8Array([0xff, 0xd8, 0xff, ...new TextEncoder().encode(path)]), { status: 200 });
    if (over[path]) { const got = over[path](u, init); if (got) return got; }
    let m = /^\/products\/(\d+)$/.exec(path); if (m && DETAIL[m[1]]) return json(DETAIL[m[1]]);
    m = /^\/products\/(\d+)\/sizes$/.exec(path); if (m) return json('No size guide', 404);
    m = /^\/mockup-generator\/printfiles\/(\d+)$/.exec(path); if (m && PRINT[m[1]]) return json(PRINT[m[1]]);
    m = /^\/mockup-generator\/create-task\/(\d+)$/.exec(path);
    if (m) { const body = JSON.parse(init.body), key = `gt-${seen.asked.length + 1}`; seen.asked.push({ pf: Number(m[1]), ...body }); seen.tasks.set(key, body); return json({ task_key: key, status: 'pending' }); }
    if (path === '/mockup-generator/task') {
      const key = u.searchParams.get('task_key'), body = seen.tasks.get(key);
      // one picture of each place for each variant, its plain kind first and then one with somebody in it
      const two = (body.option_groups || []).length > 1, plain = (body.option_groups || [])[0] || 'Default';
      const mockups = body.variant_ids.flatMap((v) => body.files.map((f) => ({ placement: f.placement, variant_ids: [v], mockup_url: `https://pics.example/${key}/${v}/${f.placement}${two ? '-worn' : ''}.jpg`,
        extra: [...(two ? [{ title: 'Front', option: 'Front', option_group: 'Men’s', url: `https://pics.example/${key}/${v}/${f.placement}-worn.jpg` }] : []), { title: 'Front', option: 'Front', option_group: plain, url: `https://pics.example/${key}/${v}/${f.placement}.jpg` },
          { title: 'Back', option: 'Back', option_group: plain, url: `https://pics.example/${key}/${v}/${f.placement}-from-behind.jpg` }] })));
      return json({ task_key: key, status: 'completed', mockups });
    }
    return json('Not found', 404);
  };
  return seen;
}
async function newEnv() {
  const env = { DB: fakeD1(), FILES: fakeKV(), PRINTFUL_TOKEN: 'test-token', ADMIN_EMAIL: 'owner@example.test', ASSETS: { fetch: async () => new Response('', { status: 404 }) } };
  await prepare(env);
  const at = new Date().toISOString(), cats = [[6, 0, 'Men’s clothing'], [24, 6, 'All shirts'], [60, 0, 'Home & living'], [61, 60, 'Drinkware & coasters'], [62, 61, 'Mugs'], [48, 0, 'Accessories'], [49, 48, 'Bags'], [55, 60, 'Wall art'], [56, 55, 'Posters']];
  for (const [id, parent, title] of cats) await env.DB.prepare(`INSERT INTO base_categories (id, parent, title) VALUES (?, ?, ?)`).bind(id, parent, title).run();
  const bases = [[71, 'Unisex Staple T-Shirt | Bella + Canvas 3001', 24, 'DTG,EMBROIDERY', 1095, TEE], [19, 'White Glossy Mug', 62, 'SUBLIMATION', 575, F('default', 'mockup')], [1553, 'Cotton Color Tote Bag | Westford Mill W101', 49, 'EMBROIDERY,DTFILM', 950, F('embroidery_apparel_front')],
    [632, 'Wine Tumbler', 62, 'UV', 1625, F('default')], [1, 'Enhanced Matte Paper Poster (in)', 56, 'DIGITAL', 525, F('default')], [268, 'Enhanced Matte Paper Poster (cm)', 56, 'DIGITAL', 775, F('default')],
    [257, 'All-Over Print Men’s Crew Neck T-Shirt', 24, 'CUT-SEW', 1895, F('front', 'back', 'sleeve_left', 'sleeve_right')]];
  for (const [pf, title, category, techniques, low, files] of bases) await env.DB.prepare(`INSERT INTO bases (pf, title, category, kind, techniques, europe, low, listed_at, read_at, data) VALUES (?, ?, ?, ?, ?, 3, ?, ?, ?, ?)`).bind(pf, title, category, techniques === 'CUT-SEW' ? 'cut' : 'print', techniques, low, at, at, JSON.stringify({ files })).run();
  return env;
}
const look = async (env, pf, design) => { const row = await env.DB.prepare(`SELECT state, tries, error, data FROM looks WHERE pf = ? AND design = ?`).bind(pf, design).first(); return row ? { ...row, data: row.data ? JSON.parse(row.data) : null } : null; };

test('the shop takes what is made in Europe and has a print area; glasses for wine, posters by the inch and what is cut from printed cloth stay out', async () => {
  const env = await newEnv();
  assert.equal(await settle(env), 7);
  const { results } = await env.DB.prepare(`SELECT pf, section, sold, rank, places FROM wares ORDER BY pf`).all(), by = Object.fromEntries(results.map((r) => [r.pf, r]));
  assert.deepEqual(Object.fromEntries(results.map((r) => [r.pf, r.sold])), { 1: 0, 19: 1, 71: 1, 257: 0, 268: 1, 632: 0, 1553: 0 });
  assert.deepEqual([by[71].section, by[19].section, by[268].section, by[1553].places], ['tricouri', 'cani', 'postere', null]);
  // a look to make for every design on every product sold; the first products come first, design by design
  assert.equal(Number(await env.DB.prepare(`SELECT COUNT(*) AS n FROM looks`).first('n')), 3 * 19);
  assert.deepEqual((await env.DB.prepare(`SELECT pf, design FROM looks ORDER BY rank LIMIT 4`).all()).results.map((r) => `${r.pf} ${r.design}`), ['71 varsity', '19 varsity', '268 varsity', '71 stamps']);
  assert.deepEqual([lookRank(0, 'varsity'), lookRank(6, 'stamps'), lookRank(140, 'varsity'), lookRank(140, 'stamps')], [0, 106, 10140, 114001]);
  // nothing is added twice
  assert.equal(await settle(env), 0);
  // a product once taken in by mistake leaves, with what was waiting to be made of it; what was made stays
  await env.DB.prepare(`UPDATE wares SET sold = 1 WHERE pf = 257`).run();
  await env.DB.batch(['varsity', 'stamps'].map((d, n) => env.DB.prepare(`INSERT INTO looks (pf, design, state, rank) VALUES (257, ?, ?, 5)`).bind(d, n ? 'ready' : 'todo')));
  await settle(env);
  assert.equal(Number(await env.DB.prepare(`SELECT sold FROM wares WHERE pf = 257`).first('sold')), 0);
  assert.deepEqual((await env.DB.prepare(`SELECT design, state FROM looks WHERE pf = 257`).all()).results, [{ design: 'stamps', state: 'ready' }]);
});

test('the pictures of a look are asked of the partner for its front alone, in every colour, and kept by colour', async () => {
  const env = await newEnv(), seen = partner();
  await keep(env, 'looks', { on: true, origin: 'https://tcustom.shop' });
  await looksTick(env, QUICK);
  // the T-shirt with Varsity: navy takes the art for dark products, white and grey the one for light products
  assert.equal(seen.asked.length, 2);
  const [dark, pale] = seen.asked;
  assert.deepEqual([dark.pf, dark.variant_ids, dark.format, dark.width], [71, [4021], 'jpg', 1000]);
  // nothing but the front: a mock-up shows every print it is given, and the product sold has the one
  assert.deepEqual(dark.files.map((f) => [f.placement, f.image_url]), [['front', 'https://tcustom.shop/assets/merch/varsity-d-1.png']]);
  assert.deepEqual(dark.files[0].position, { area_width: 1800, area_height: 2400, width: 1440, height: 1387, top: 120, left: 180 });
  // a first product is asked for in its plain kind and one more, seen from the side that carries the print
  assert.deepEqual([dark.option_groups, dark.options], [['Flat', 'Men’s'], ['Front']]);
  assert.deepEqual([pale.variant_ids, pale.files[0].image_url], [[4001, 4041], 'https://tcustom.shop/assets/merch/varsity-l-1.png']);
  assert.equal((await look(env, 71, 'varsity')).state, 'asked');
  // the product was read whole from the partner once, with the print areas of its own technique
  assert.deepEqual(seen.calls.filter((c) => /printfiles|sizes|GET \/products/.test(c)), ['GET /products/71', 'GET /mockup-generator/printfiles/71?technique=DTG', 'GET /products/71/sizes?unit=cm']);
  // the next minute the pictures are there: copied into the site, by colour and place
  await looksTick(env, QUICK);
  const made = await look(env, 71, 'varsity');
  assert.equal(made.state, 'ready');
  assert.deepEqual(made.data.colours.map((c) => c.c), ['Navy', 'White', 'Athletic Heather']);
  assert.deepEqual(Object.keys(made.data.pics).sort(), ['athletic-heather', 'navy', 'white']);
  assert.deepEqual(Object.fromEntries(Object.entries(made.data.pics.navy).map(([place, urls]) => [place, urls.map((u) => u.split('?')[0])])),
    { f: ['/shop/picture/b71/varsity-navy-f1.jpg', '/shop/picture/b71/varsity-navy-f2.jpg'] });
  // the first picture is the product alone (though the partner's own first one is the one with people), the second the one with somebody in it
  const bytes = (name) => env.FILES.get(`merch/b71/${name}`, { type: 'arrayBuffer' }).then((b) => new TextDecoder().decode(new Uint8Array(b).slice(3)));
  assert.deepEqual([await bytes('varsity-navy-f1.jpg'), await bytes('varsity-navy-f2.jpg')], ['/gt-1/4021/front.jpg', '/gt-1/4021/front-worn.jpg']);
  assert.equal(made.data.m, 2);
  // the site serves them, through the closed door too (the partner's and Stripe's pages ask for them with no session)
  const served = await worker.fetch(new Request('https://tcustom.shop/shop/picture/b71/varsity-navy-f1.jpg'), env, {});
  assert.deepEqual([served.status, served.headers.get('content-type')], [200, 'image/jpeg']);
  // that minute also asked for the next looks: the mug (one request, one place, the plain kind alone), then, the
  // poster not being readable from the partner here, the T-shirt's next design
  assert.deepEqual(seen.asked.slice(2).map((a) => [a.pf, a.variant_ids, a.files.map((f) => f.placement), a.option_groups]), [[19, [1320], ['default'], ['Default']], [71, [4001, 4071], ['front'], ['Flat', 'Men’s']]]);
  assert.deepEqual(seen.asked[2].files[0].position, { area_width: 2700, area_height: 1050, width: 872, height: 840, top: 105, left: 914 });
  const poster = await look(env, 268, 'varsity');
  assert.deepEqual([poster.state, poster.tries], ['todo', 1]); assert.match(poster.error, /nu a putut fi citit/);
  const state = await looksSeen(env);
  assert.deepEqual([state.counts.ready, state.counts.asked, state.made[0].design, state.failed[0].pf], [2, 1, 'varsity', 268]);
});

test('asked too often, the making waits; a mock-up that fails is tried again later and then given up', async () => {
  const env = await newEnv();
  let busy = true;
  const seen = partner({ '/mockup-generator/create-task/71': () => (busy ? new Response(JSON.stringify({ code: 429, result: 'Too many requests', error: { message: 'You\'ve recently sent too many requests. Please try again after 47 seconds.' } }), { status: 429 }) : null),
    '/mockup-generator/task': (u) => (u.searchParams.get('task_key') === 'gt-1' ? new Response(JSON.stringify({ code: 200, result: { task_key: 'gt-1', status: 'failed', error: 'Image could not be downloaded' } }), { status: 200 }) : null) });
  await keep(env, 'looks', { on: true, origin: 'https://tcustom.shop' });
  const before = Date.now();
  await looksTick(env, QUICK);
  const paused = await kept(env, 'looks', null);
  assert.equal(seen.asked.length, 0); assert.equal((await look(env, 71, 'varsity')).state, 'todo');
  assert.ok(paused.pause >= before + 48500 && paused.pause <= Date.now() + 48500, 'the pause the partner asked for, and a little');
  // the diary says what happened
  assert.match(paused.log.map((l) => l[1]).join(' | '), /cer 71 varsity \(1 culori\): 429 You've recently sent too many requests/);
  // while it waits, nothing is asked
  await looksTick(env, QUICK); assert.equal(seen.calls.filter((c) => /create-task/.test(c)).length, 1);
  busy = false; await keep(env, 'looks', { ...paused, pause: 0 });
  await looksTick(env, QUICK);
  await looksTick(env, QUICK);
  // the first request failed at the partner: the look waits for a later turn, with what went wrong
  const failed = await look(env, 71, 'varsity');
  assert.deepEqual([failed.state, failed.tries, failed.error], ['todo', 1, 'Image could not be downloaded']);
  // ... and the making went on with the next looks meanwhile
  assert.ok(seen.asked.some((a) => a.pf === 19));
  // after three such turns it is given up, and the owner can send it back in the queue
  await env.DB.prepare(`UPDATE looks SET tries = 2, at = NULL, data = ? WHERE pf = 71 AND design = 'varsity'`).bind(JSON.stringify({ m: 2, colours: [{ c: 'Navy', cc: '#212642', v: 4021, dark: true }], parts: [{ dark: true, vs: [4021], areas: [['front', [1800, 2400]]], task: 'gt-1', since: new Date(Date.now() - 60000).toISOString(), done: false }], pics: {} })).run();
  await env.DB.prepare(`UPDATE looks SET state = 'asked' WHERE pf = 71 AND design = 'varsity'`).run();
  await looksTick(env, QUICK);
  assert.deepEqual([(await look(env, 71, 'varsity')).state, (await look(env, 71, 'varsity')).tries], ['failed', 3]);
});

test('of what the partner made, the product alone comes first; a look made the old way is made again', async () => {
  const P = (url, kind, view) => ({ title: view, option: view, option_group: kind, url: `https://pics.example/${url}` });
  // a T-shirt: the partner's own first picture is the couple wearing it
  const tee = [{ placement: 'front', variant_ids: [1], mockup_url: 'https://pics.example/couple.jpg', extra: [P('couple.jpg', 'Couple’s', 'Front'), P('flat-back.jpg', 'Flat', 'Back'), P('flat.jpg', 'Flat', 'Front'), P('flat-left.jpg', 'Flat', 'Left')] }];
  assert.deepEqual(frontPictures(tee, 'Flat', true), ['https://pics.example/flat.jpg', 'https://pics.example/couple.jpg']);
  // a mug, asked for in its plain kind alone: the front, then another view
  const mug = [{ placement: 'default', variant_ids: [1], mockup_url: 'https://pics.example/handle-left.jpg', extra: [P('handle-left.jpg', 'Default', 'Handle on left'), P('front.jpg', 'Default', 'Front view')] }];
  assert.deepEqual(frontPictures(mug, 'Default', false), ['https://pics.example/front.jpg', 'https://pics.example/handle-left.jpg']);
  // clothes asked for in the plain kind alone keep the one picture: never a view of another side
  assert.deepEqual(frontPictures([{ placement: 'front', mockup_url: 'https://pics.example/flat.jpg', extra: [P('flat.jpg', 'Flat', 'Front'), P('flat-back.jpg', 'Flat', 'Back')] }], 'Flat', true), ['https://pics.example/flat.jpg']);
  // the partner said nothing of kinds and views: its own picture stands
  assert.deepEqual(frontPictures([{ placement: 'front', mockup_url: 'https://pics.example/own.jpg' }], '', true), ['https://pics.example/own.jpg']);
  const env = await newEnv(); partner();
  await settle(env);
  await env.DB.prepare(`UPDATE looks SET state = 'ready', at = ?, data = ? WHERE pf = 71 AND design = 'varsity'`).bind(new Date().toISOString(), JSON.stringify({ colours: [], parts: [{ areas: [['front', [1800, 2400]], ['back', [1800, 2400]]], done: true }], pics: {} })).run();
  await keep(env, 'looks', { on: true, origin: 'https://tcustom.shop' });
  await looksTick(env, QUICK);
  assert.equal((await look(env, 71, 'varsity')).state, 'asked');
});

test('the admin switches the making on and off and shows what was made', async () => {
  const env = await newEnv(), site = 'https://tcustom.shop'; partner();
  const session = 'b'.repeat(48), hash = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(session))).toString('hex');
  await env.DB.prepare(`INSERT INTO sessions (hash, created_at, expires_at) VALUES (?, ?, ?)`).bind(hash, new Date().toISOString(), new Date(Date.now() + 864e5).toISOString()).run();
  const cookie = `__Host-tcustom-admin=${session}`, get = (path) => worker.fetch(new Request(site + path, { headers: { cookie } }), env, {});
  const post = (fa) => worker.fetch(new Request(`${site}/admin/merch/poze`, { method: 'POST', headers: { cookie, origin: site, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ fa }) }), env, {});
  assert.notEqual((await worker.fetch(new Request(`${site}/admin/merch/poze`), env, {})).status, 200);
  const first = await (await get('/admin/merch/poze')).text();
  assert.match(first, /Oprită/); assert.match(first, /0 din 57/); assert.match(first, /Tricouri și topuri: 1 · Căni și sticle: 1 · Postere și tablouri: 1/);
  assert.deepEqual([(await post('porneste')).headers.get('location'), (await kept(env, 'looks', null)).origin], ['/admin/merch/poze?spus=pornit', site]);
  // the timed job, each minute
  const waits = [];
  for (let n = 0; n < 2; n++) { await keep(env, 'looks', { ...(await kept(env, 'looks', null)), busy: 0 }); await worker.scheduled({ cron: '* * * * *' }, env, { waitUntil: (p) => waits.push(p) }); await Promise.all(waits); }
  assert.equal((await kept(env, 'looks', null)).on, true);
  // (the real job waits half a minute between its two requests and twelve seconds before looking for a mock-up: here the first minute asks, a later one collects)
  await env.DB.prepare(`UPDATE looks SET data = REPLACE(data, '"since":"20', '"since":"19') WHERE state = 'asked'`).run();
  await looksTick(env, QUICK);
  const page = await (await get('/admin/merch/poze')).text();
  assert.match(page, /Pornită/); assert.match(page, /Unisex Staple T-Shirt · Varsity/); assert.match(page, /\/shop\/picture\/b71\/varsity-navy-f1\.jpg/);
  const one = await (await get('/admin/merch/poze?p=71')).text();
  assert.match(one, /Navy · față/); assert.match(one, /varsity-white-f2\.jpg/);
  assert.equal((await post('opreste')).headers.get('location'), '/admin/merch/poze?spus=oprit');
  assert.equal((await kept(env, 'looks', null)).on, false);
});

test('two requests, then a minute’s rest, as the partner counts; the same refusal three times in a row rests the making', async () => {
  // as it went on 27 December: a request at 16:30:40 and one at 16:31:13 were taken; the one at 16:31:44 was refused
  // with "try again after 29 seconds", a minute after the second
  const at = (clock) => Date.parse(`2026-12-27T${clock}Z`);
  let burst = burstAfter(null, at('16:30:40'));
  assert.equal(burstWait(burst, at('16:30:41')), 0);
  burst = burstAfter(burst, at('16:31:13'));
  assert.deepEqual([burst.n, burstWait(burst, at('16:31:44')), burstWait(burst, at('16:32:14')), burstWait(burst, at('16:32:15'))], [2, 30500, 500, 0]);
  // after the rest it counts from one again
  assert.deepEqual(burstAfter(burst, at('16:32:15')), { n: 1, last: at('16:32:15') });
  assert.equal(burstWait(null, 5), 0);
  const env = await newEnv();
  const seen = partner({ '/mockup-generator/create-task/71': () => new Response(JSON.stringify({ code: 400, result: 'Bad', error: { message: 'Daily limit of generated files reached.' } }), { status: 400 }),
    '/mockup-generator/create-task/19': () => new Response(JSON.stringify({ code: 400, result: 'Bad', error: { message: 'Daily limit of generated files reached.' } }), { status: 400 }) });
  await keep(env, 'looks', { on: true, origin: 'https://tcustom.shop' });
  const before = Date.now();
  await looksTick(env, QUICK);
  const state = await kept(env, 'looks', null);
  assert.equal(seen.calls.filter((c) => /create-task/.test(c)).length, 3);
  assert.ok(state.pause >= before + 29 * 60000, 'the making rests for half an hour'); assert.match(state.error, /Daily limit of generated files reached/);
  // the looks keep their turn: the third refusal was not counted against its look (the poster's own trouble, that
  // the partner here does not know it, is another matter)
  const { results } = await env.DB.prepare(`SELECT pf, design, state, tries FROM looks WHERE error IS NOT NULL ORDER BY rank`).all();
  assert.deepEqual(results.map((r) => [r.pf, r.design, r.state, r.tries]), [[71, 'varsity', 'todo', 1], [19, 'varsity', 'todo', 1], [268, 'varsity', 'todo', 1], [71, 'stamps', 'todo', 0]]);
});

test('a product that refuses kinds and views is asked again its plain way, and from then on only so', async () => {
  const env = await newEnv();
  const refuse = (u, init) => (JSON.parse(init.body).option_groups ? new Response(JSON.stringify({ code: 400, result: 'Bad', error: { message: 'No variants to generate. Option filters may exclude all variants or variants are not available.' } }), { status: 400 }) : null);
  const seen = partner({ '/mockup-generator/create-task/19': refuse });
  await env.DB.prepare(`UPDATE wares SET sold = 0 WHERE pf <> 19`).run().catch(() => null);
  await settle(env); await env.DB.prepare(`UPDATE wares SET sold = 0 WHERE pf <> 19`).run();
  await keep(env, 'looks', { on: true, origin: 'https://tcustom.shop' });
  await looksTick(env, QUICK);
  const calls = () => seen.calls.filter((c) => /create-task/.test(c)).length;
  // the mug's first look took two requests (refused, then taken); its second look one
  assert.equal(Number(await env.DB.prepare(`SELECT single FROM wares WHERE pf = 19`).first('single')), 1);
  assert.deepEqual([calls(), seen.asked.length, seen.asked.map((a) => a.option_groups)], [3, 2, [undefined, undefined]]);
  // every request sent is counted against what the partner takes before its rest
  assert.equal((await kept(env, 'looks', null)).burst.n >= 1, true);
  // a round thing's look says it was made with the fit for round things; one made without it is made again
  assert.equal((await look(env, 19, 'varsity')).data.w, 1);
  await env.DB.prepare(`UPDATE looks SET state = 'ready', data = '{"m":2,"colours":[],"parts":[],"pics":{}}' WHERE pf = 19 AND design = 'motto'`).run();
  await looksTick(env, QUICK);
  const again = await look(env, 19, 'motto');
  assert.deepEqual([again.state, again.data.w, Object.keys(again.data.pics)], ['ready', 1, ['white']]);
});

test('a product with a zip takes the design large on its back: the zip would cut a print on the chest', async () => {
  assert.deepEqual([isZip('Unisex Heavy Blend Zip Hoodie | Gildan 18600'), isZip('Unisex Premium Full Zip Hoodie | Lane Seven LS14003'), isZip('Unisex Heavy Blend Hoodie | Gildan 18500'), isZip('Zipper Pouch')], [true, true, false, false]);
  assert.deepEqual([mainPlace({ title: 'Zip Hoodie', places: { front: 'front', back: 'back' } }), mainPlace({ title: 'Zip Hoodie', places: { front: 'front', back: '' } }), mainPlace({ title: 'Hoodie', places: { front: 'front', back: 'back' } })], ['back', 'front', 'front']);
  const env = await newEnv(), seen = partner(), at = new Date().toISOString();
  await env.DB.prepare(`INSERT INTO bases (pf, title, category, kind, techniques, europe, low, listed_at, read_at, data) VALUES (692, 'Unisex Heavy Blend Zip Hoodie | Gildan 18600', 24, 'print', 'DTG,EMBROIDERY', 9, 2295, ?, ?, ?)`).bind(at, at, JSON.stringify({ files: F('front', 'back', 'sleeve_left', 'sleeve_right') })).run();
  await settle(env); await env.DB.prepare(`UPDATE wares SET sold = 0 WHERE pf <> 692`).run();
  // a look of it made the old way, on the front, is made again
  await env.DB.prepare(`UPDATE looks SET state = 'ready', data = '{"m":2,"colours":[],"parts":[],"pics":{}}' WHERE pf = 692 AND design = 'varsity'`).run();
  await keep(env, 'looks', { on: true, origin: 'https://tcustom.shop' });
  await looksTick(env, QUICK);
  const [dark] = seen.asked;
  // the back alone, large and from near the top, in the back's own print area; seen from behind
  assert.deepEqual([dark.pf, dark.variant_ids, dark.files.map((f) => f.placement), dark.options], [692, [9001], ['back'], ['Back']]);
  assert.deepEqual(dark.files[0].position, { area_width: 1800, area_height: 2400, width: 1440, height: 1387, top: 120, left: 180 });
  await looksTick(env, QUICK);
  const made = await look(env, 692, 'varsity');
  assert.deepEqual([made.state, made.data.z, Object.keys(made.data.pics.navy)], ['ready', 1, ['b']]);
  // the picture kept is the product alone seen from behind
  const bytes = await env.FILES.get('merch/b692/varsity-navy-b1.jpg', { type: 'arrayBuffer' }).then((b) => new TextDecoder().decode(new Uint8Array(b).slice(3)));
  assert.equal(bytes, '/gt-1/9001/back-from-behind.jpg');
  // of the partner's pictures of a back, the one from behind comes first
  const P = (url, kind, view) => ({ title: view, option: view, option_group: kind, url: `https://pics.example/${url}` });
  assert.deepEqual(frontPictures([{ placement: 'back', mockup_url: 'https://pics.example/worn-back.jpg', extra: [P('worn-back.jpg', 'Men’s', 'Back'), P('flat-front.jpg', 'Flat', 'Front'), P('flat-back.jpg', 'Flat', 'Back')] }], 'Flat', true, 'back'), ['https://pics.example/flat-back.jpg', 'https://pics.example/worn-back.jpg']);
});
