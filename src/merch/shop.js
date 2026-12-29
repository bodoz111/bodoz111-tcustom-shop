// The shop's public pages, made here in the Worker from the products kept in the database, inside the site's own
// frame (dist/shell/<lang>.txt, written by build.mjs). English under /shop, which is also what "/" shows, and Romanian
// under /ro/magazin: the language is the visitor's choice alone, never the country's or the browser's.
// Until the shop is opened, only someone let in through the door (src/gate.js) or signed in to the admin sees it.
// The pages themselves are written in page-home.js, page-list.js and page-product.js, from the parts in parts.js.
import { letIn } from '../gate.js';
import { WITHDRAW, withdrawPage } from './withdraw.js';
import { clean, esc, sameSite } from '../admin/util.js';
import { cartApi, payApi } from './cart.js';
import { outline, printPng } from './draw.js';
import { P, check, fileAsked, textPlaces, tokenOf } from './personal.js';
import { pictureBytes, pictureKind } from './make.js';
import { stripeNotice } from './orders.js';
import { supplierNotice } from './notice.js';
import { carryNow, carryOf } from './carry.js';
import { SECTIONS, areaOf, itemByKey } from './range.js';
import { parseKey, rateNow, soldByKeys, soldList, soldOne, soldShowcase, soldStats } from './sold.js';
import { inStock, outNow } from './stock.js';
import { catalogOne, deliversTo, kept } from './store.js';
import { stripeMode } from './stripe.js';
import { AT_HOME, HOUSES, LANGS, MORE, PATH, SLUG, W, colourName, colourSlug, langOf, langOfPath, langSwitch, sizeName } from './words.js';
import { DOMAIN, abs, clip, from, ldScripts, name, pathsOf, sectionName, sending, sentTo, spaced, trustOf } from './parts.js';
import { homePage } from './page-home.js';
import { listAddress, listMoved, listPage, listState } from './page-list.js';
import { WORN, logoSaid, productPage } from './page-product.js';

// The shop's products, in the range's order: { key, pos, section, ro, en, logo, variants: [{ v, c, cc, s, price }], images: { <colour>: [address] } }
// Visitors get them without the variants that are out of stock now; a product with none left is not shown.
export async function products(env) {
  const [rows, out] = await Promise.all([env.DB.prepare(`SELECT data FROM merch_products WHERE visible = 1`).all(), outNow(env)]);
  // a product the range no longer has is not sold, even before the products are made again from the range; nor is one
  // the range holds back until its pictures are looked at; one that takes a single print offers no print to add
  return rows.results.map((r) => JSON.parse(r.data)).filter((p) => { const entry = itemByKey(p.key); return entry && !entry.hold; }).map((p) => (itemByKey(p.key).single && (p.adds || p.plus) ? (({ adds, plus, ...rest }) => rest)(p) : p)).map((p) => readdressed(p, itemByKey(p.key).again)).sort((a, b) => a.pos - b.pos).map((p) => inStock(p, out)).filter(Boolean);
}
// The products as a language's shop prices them: the Romanian shop in lei, once every variant has its price in lei;
// the English one, for the rest of the Union, in euro. Each variant gets its "amount" and the currency it is in.
export function priced(list, lang, home = false) {
  const lei = (lang === 'ro' || home) && list.length > 0 && list.every((p) => p.variants.every((v) => v.lei > 0) && (p.adds || []).every((a) => a.lei > 0));
  return list.map((p) => ({ ...p, variants: p.variants.map((v) => ({ ...v, amount: lei ? v.lei : v.price, cur: lei ? 'RON' : 'EUR' })), ...(p.adds ? { adds: p.adds.map((a) => ({ ...a, amount: lei ? a.lei : a.price })) } : {}) }));
}
// A product whose pictures Google could not take under their addresses (the range's "again") shows the same pictures
// under new ones: the address is all that Google, and the caches on the way, know a picture by.
const readdressed = (p, again) => (again && p.images ? { ...p, images: Object.fromEntries(Object.entries(p.images).map(([c, list]) => [c, list.map((src) => `${src}${src.includes('?') ? '&' : '?'}r=${again}`)])) } : p);

// the languages the shop speaks now
const spoken = () => LANGS;
// is this visitor outside Romania? Nothing in this shop changes with the visitor's country.
const awayOf = () => false;

// The shop's own sitemap: its front page, the categories that have products and every product, in every language the
// shop speaks, each product with its pictures. Made from what is on sale now, so nothing sold out or taken off is
// listed. A visitor whose language the shop does not speak is sent to the English page (x-default).
function sitemapOf(list, days, langs = LANGS) {
  const entry = (of, { at = '', pics = [] } = {}) => { const to = Object.fromEntries(langs.map((l) => [l, of(PATH[l])])), links = `${langs.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${DOMAIN}${to[l]}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${DOMAIN}${to.en}"/>`;
    return langs.map((l) => `<url><loc>${DOMAIN}${to[l]}</loc>${at ? `<lastmod>${at}</lastmod>` : ''}${links}${pics.map((src) => `<image:image><image:loc>${esc(abs(src))}</image:loc></image:image>`).join('')}</url>`).join('\n'); };
  const sections = SECTIONS.map(([key]) => key).filter((key) => list.some((p) => p.section === key));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${[entry((x) => x.home), entry((x) => x.all),
    ...sections.map((key) => entry((x) => x.section(key))),
    ...list.map((p) => entry((x) => x.product(p.key), { at: days[p.key] || '', pics: Object.values(p.images || {}).map((of) => of[0]).filter(Boolean).slice(0, 4) }))].join('\n')}\n</urlset>\n`;
}
// "carry" is { <catalogue product>: { <country>: euro cents without VAT } } (carry.js), "rate" the lei of one euro.
function feedOf(list, lang, carry, rate, home) {
  const t = W[lang], path = PATH[lang], money = (cents, cur) => `${(cents / 100).toFixed(2)} ${cur}`, tag = (name, value) => (value ? `<g:${name}>${esc(value)}</g:${name}>` : '');
  const items = list.flatMap((p) => {
    // a later language's feed carries nothing in English: a product not yet described in it is told by its logo and the shop's own words
    const told = clip([logoSaid(p, lang), ...(p.about?.[lang] || (MORE[lang] ? [t.lead] : [])).map(spaced)].join(' '), 4500);
    // what is worn or carried says for whom it is; a mug does not
    const worn = WORN.has(p.section) || p.key === 'sosete', nets = carry[p.pf] || {};
    const to = sentTo(lang, home, nets);
    return p.variants.map((v) => {
      const pics = [...(p.images?.[v.c] || []), ...(p.images?.[''] || [])].filter((x, n, all) => all.indexOf(x) === n);
      if (!pics.length) return '';
      const size = v.s && !/^one size$/i.test(v.s) ? sizeName(v.s, lang) : '', colour = v.c ? colourName(v.c, lang) : '';
      // the customer pays the maker's price with VAT, in the shop's currency; the feed says it rounded up to a whole unit
      const ship = (code) => sending(nets[code], v.cur, rate);
      const ships = v.cur === 'EUR' || rate > 0 ? to.map((code) => `\n<g:shipping><g:country>${code}</g:country><g:service>Standard</g:service><g:price>${money(ship(code), v.cur)}</g:price></g:shipping>`).join('') : '';
      return `<item>${tag('id', `${p.key}-${v.v}`)}${p.variants.length > 1 ? tag('item_group_id', p.key) : ''}${tag('title', [name(p, lang), colour, size].filter(Boolean).join(', '))}${tag('description', told)}
${tag('link', `${DOMAIN}${path.product(p.key)}?${v.c ? `c=${colourSlug(v.c)}&` : ''}v=${v.v}`)}${tag('image_link', abs(pics[0]))}${pics.slice(1, 6).map((src) => tag('additional_image_link', abs(src))).join('')}
${tag('availability', 'in_stock')}${tag('price', money(v.amount, v.cur))}${tag('brand', 'Tcustom')}${tag('condition', 'new')}${tag('identifier_exists', 'no')}${tag('color', colour)}${tag('size', size)}${worn ? `${tag('gender', 'unisex')}${tag('age_group', itemByKey(p.key)?.age || (p.section === 'copii' ? 'kids' : 'adult'))}` : ''}${tag('product_type', sectionName(p.section, lang))}${ships}</item>`;
    });
  }).filter(Boolean);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">\n<channel>\n<title>${esc(t.title)}</title>\n<link>${DOMAIN}${path.home}</link>\n<description>${esc(t.lead)}</description>\n${items.join('\n')}\n</channel>\n</rss>\n`;
}

const cartPage = (lang) => ({ title: `${W[lang].cart} | Tcustom`, desc: W[lang].desc, at: '', paths: pathsOf((x) => x.cart), robots: false, main: `<section class="wrap shop-cart">
<h1 class="display">${W[lang].cart}</h1>
<div data-cart data-api="/api/merch/cos" data-pay-api="/api/merch/plata" data-lang="${lang}" aria-live="polite"><noscript><p class="shop-lead">${W[lang].noJs}</p></noscript></div>
</section>` });
const thanksPage = (lang) => ({ title: `${W[lang].thanks} | Tcustom`, desc: W[lang].desc, at: '', paths: pathsOf((x) => x.thanks), robots: false, main: `<section class="wrap shop-cart" data-paid>
<h1 class="display">${W[lang].thanks}</h1>
<p class="shop-lead">${W[lang].thanksP}</p>
<p><a class="btn" href="${PATH[lang].home}">${W[lang].seeAll}</a></p>
</section>` });

// A page of the shop inside the site's frame
// "bare": a page that stands apart from the shop's shelves (the withdrawal function), shown the same open or closed
async function framed(request, env, lang, out, { open, status = 200, bare = false, home = false }) {
  const shell = await (await env.ASSETS.fetch(new Request(new URL(`/shell/${lang}${bare && !open ? '-plain' : ''}.txt`, request.url)))).text();
  const t = W[lang], notes = bare ? [] : [open ? '' : t.closed, stripeMode(env) === 'test' && !open ? t.test : ''].filter(Boolean);
  // while the shop delivers in Romania alone, the sentences about the whole Union give way
  const said = (text) => (home ? (AT_HOME[lang] || []).reduce((all, [union, alone]) => all.replaceAll(union, alone), String(text)) : String(text));
  // the page in its other languages: the ones it has an address in, of those the shop speaks now. Search engines are
  // told each of them, and that a visitor of any other language gets the English page; the header offers them.
  const langs = spoken(home).filter((l) => out.paths[l]);
  const alt = `<link rel="canonical" href="${DOMAIN}${out.paths[lang]}">\n${langs.map((l) => `<link rel="alternate" hreflang="${l}" href="${DOMAIN}${out.paths[l]}">`).join('\n')}\n<link rel="alternate" hreflang="x-default" href="${DOMAIN}${out.paths.en}">`;
  const fill = { TITLE: esc(out.title), DESC: esc(said(out.desc)), ALT: alt, LANGS: langSwitch(lang, out.paths, langs, false), LANGS_IN: langSwitch(lang, out.paths, langs, true), Q: esc(out.q || ''), ...Object.fromEntries(LANGS.map((l) => [`PATH_${l.toUpperCase()}`, out.paths[l] || out.paths.en])), HEAD: open && out.robots !== false ? ldScripts(out.ld) : '<meta name="robots" content="noindex, nofollow">\n',
    MAIN: `${notes.length ? `<p class="shop-note">${notes.join(' ')}</p>` : ''}${said(out.main)}${bare ? '' : `\n<section class="trust-band"><div class="wrap">${said(trustOf(lang, 'trust wide'))}</div></section>`}` };
  // a link to a product shows the product's own picture where it is shared
  const dressed = out.og ? shell.replace(/(<meta property="og:image" content=")[^"]*"/, (all, start) => `${start}${esc(abs(out.og))}"`).replace('<meta property="og:type" content="website">', `<meta property="og:type" content="${out.kind === 'product' ? 'product' : 'website'}">`) : shell;
  const here = out.at ? [out.at, ...(HOUSES.includes(out.at) ? ['case'] : [])] : [];
  const marked = here.reduce((html, key) => html.replaceAll(` data-nav="${key}"`, ` data-nav="${key}" aria-current="${key === out.at ? 'page' : 'true'}"`), dressed);
  return new Response(marked.replace(/%%([A-Z_]+)%%/g, (all, key) => fill[key] ?? ''), { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': open && !bare ? 'private, max-age=60' : 'no-store' } });
}

// POST /api/merch/text: what a name and a number look like on the back, before buying. { ok, n, d, fn, fd, token, w, h, path }
// with the outline to show, or { ok: false, why, error } with what to change.
async function textApi(request) {
  const answer = (body) => new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  let data = null;
  try { const raw = sameSite(request) ? await request.text() : ''; data = raw && raw.length < 800 ? JSON.parse(raw) : null; } catch { data = null; }
  if (!data || typeof data !== 'object') return new Response('{"ok":false}', { status: 400, headers: { 'content-type': 'application/json' } });
  const w = P[langOf(data.lang)], got = check(data);
  if (!got.ok) return answer({ ok: false, why: got.why, error: got.why === 'sign' ? w.sign(got.sign, got.font) : got.why === 'foul' ? w.foul : got.why === 'bad' ? w.bad : '' });
  // the outline of the text in each place asked, by the size of the place's print area as the page has it
  const paths = {};
  for (const id of got.text.at) { const size = /^(\d{2,4})x(\d{2,4})$/.exec(String(data.a?.[id] || '')); if (size && size[1] >= 50 && size[2] >= 50) paths[id] = outline(got.text, [Number(size[1]), Number(size[2])]); }
  return answer({ ok: true, ...got.text, token: tokenOf(got.text), paths });
}

// The shop: its pages and the cart's two calls. Returns null for an address that is not the shop's.
export async function shop(request, env, ctx) {
  const url = new URL(request.url), path = url.pathname.replace(/\/+$/, '') || '/';
  const api = path.startsWith('/api/merch/'), lang = langOfPath(path) || 'en';
  if (!api && !langOfPath(path)) return null;
  // Stripe's notice of a payment comes whether the shop is open or not
  if (path === '/api/merch/stripe') return request.method === 'POST' ? stripeNotice(request, env) : new Response('', { status: 405 });
  // so do the maker's notices: a product's stock changed, a parcel left (the last part of the address is a key only the maker has)
  const told = /^\/api\/merch\/atelier\/([a-f0-9]{16,64})$/.exec(path);
  if (told) return request.method === 'POST' ? supplierNotice(request, env, told[1]) : new Response('', { status: 405 });
  // A product's picture never changes under its address (a new making gives new addresses). After its first reading it
  // is answered from Cloudflare's cache at the visitor's end of the network, before the shop's settings or the picture's
  // bytes are read again. A page of the shop shows dozens of pictures: this is what makes it quick, and it keeps the
  // day's readings of the database and of the file store for the pages themselves.
  // A buyer's name and number as a print file: the maker asks for it when the order reaches it, whether the shop is
  // open or not. The address is signed, so only texts the shop itself sold are ever drawn.
  const drawn = request.method === 'GET' || request.method === 'HEAD' ? /^\/shop\/print\/([a-f0-9]{32})\/([A-Za-z0-9_-]{8,1500})\.png$/.exec(path) : null;
  if (drawn) {
    const asked = await fileAsked(env, drawn[1], drawn[2]);
    return asked ? new Response(await printPng(asked.text, asked.area, asked.ink), { headers: { 'content-type': 'image/png', 'cache-control': 'public, max-age=31536000, immutable', 'x-robots-tag': 'noindex' } }) : new Response('', { status: 404 });
  }
  const edge = request.method === 'GET' && path.startsWith('/shop/picture/') && typeof caches !== 'undefined' ? caches.default : null;
  if (edge) { const hit = await edge.match(request).catch(() => null); if (hit) return hit; }
  const cached = (response) => { if (edge) ctx?.waitUntil?.(edge.put(request, response.clone()).catch(() => {})); return response; };
  const open = Boolean(await kept(env, 'deschis', false));
  // the withdrawal function answers whether the shop is open or not: a buyer must always find it
  if (path === WITHDRAW[lang]) return request.method === 'GET' || request.method === 'POST' ? framed(request, env, lang, await withdrawPage(request, env, lang), { open, bare: true }) : new Response('', { status: 405 });
  // a product's picture, as copied from Printful's mock-ups. It is shown whether the shop is open or not: the e-mail of
  // an order and Stripe's payment page call it from outside
  // and a product's first picture under an address that stays the same when the pictures are made again: the site's
  // articles and the posts show it (?c=<colour> for another colour, ?n=2 for the second picture)
  const first = request.method === 'GET' || request.method === 'HEAD' ? /^\/shop\/picture\/([a-z0-9-]+)\.jpg$/.exec(path) : null;
  if (first) {
    let src = '';
    try {
      const images = JSON.parse((await env.DB.prepare(`SELECT data FROM merch_products WHERE key = ?`).bind(first[1]).first('data')) || '{}').images || {}, params = new URL(request.url).searchParams;
      const mine = Object.entries(images).find(([c]) => colourSlug(c) === params.get('c'))?.[1] || Object.values(images)[0] || [];
      src = mine[Math.max(1, Number(params.get('n')) || 1) - 1] || mine[0] || '';
    } catch { /* a product that cannot be read has no picture */ }
    const at = /^\/shop\/picture\/([^/]+)\/([^/]+)$/.exec(src.split('?')[0]), bytes = at ? await pictureBytes(env, at[1], at[2]) : null;
    return bytes ? cached(new Response(bytes, { headers: { 'content-type': pictureKind(bytes), 'cache-control': 'public, max-age=3600' } })) : env.ASSETS.fetch(request);
  }
  const pic = request.method === 'GET' || request.method === 'HEAD' ? /^\/shop\/picture\/([^/]+)\/([^/]+)$/.exec(path) : null;
  if (pic) {
    const bytes = await pictureBytes(env, pic[1], pic[2]);
    if (!bytes) return env.ASSETS.fetch(request);
    // kept at the network's edge only while the shop is open: before that the pictures are still being made and looked at
    const answer = new Response(bytes, { headers: { 'content-type': pictureKind(bytes), 'cache-control': open ? 'public, max-age=31536000, immutable' : 'public, max-age=3600' } });
    return open ? cached(answer) : answer;
  }
  // where the shop delivers: Romania alone until the importer opens the whole Union (Merch → Setări)
  const home = (await deliversTo(env)) !== 'ue';
  // the shop's sitemap exists while the shop is open, for everyone; closed, there is nothing to list
  if (path === '/shop/sitemap.xml') {
    if (!open || (request.method !== 'GET' && request.method !== 'HEAD')) return env.ASSETS.fetch(request);
    const days = Object.fromEntries((await env.DB.prepare(`SELECT key, at FROM merch_products WHERE visible = 1`).all()).results.map((r) => [r.key, String(r.at || '').slice(0, 10)]));
    return new Response(sitemapOf(await products(env), days, spoken(home)), { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': 'public, max-age=3600' } });
  }
  if (!open && !(await letIn(request, env))) return api ? new Response('{"ok":false}', { status: 404, headers: { 'content-type': 'application/json' } }) : env.ASSETS.fetch(request);
  if (api) {
    if (request.method !== 'POST') return new Response('{"ok":false}', { status: 405, headers: { 'content-type': 'application/json' } });
    // the products the basket names, put together for this request (sold.js)
    let keys = [];
    try { keys = (JSON.parse(await request.clone().text()).items || []).map((i) => String(i?.k || '')); } catch { /* a body that cannot be read names no product */ }
    const list = await soldByKeys(env, keys, { rate: await rateNow(env), out: await outNow(env) });
    if (path === '/api/merch/cos') return cartApi(request, env, list, home);
    if (path === '/api/merch/plata') return payApi(request, env, list, home);
    if (path === '/api/merch/text') return textApi(request);
    return new Response('{"ok":false}', { status: 404, headers: { 'content-type': 'application/json' } });
  }
  if (request.method !== 'GET' && request.method !== 'HEAD') return new Response('', { status: 405 });
  // the four later shops are for the rest of the Union: while the shop delivers in Romania alone they are not there
  if (!spoken(home).includes(lang)) return env.ASSETS.fetch(request);
  const list = priced(await products(env), lang, home), rest = path.slice(PATH[lang].home.length).replace(/^\//, ''), state = { open, home }, away = awayOf(request);
  // A list: what its address asks for (page-list.js); an address that is not the tidy one of that (the filters' form
  // sends such) is answered with the tidy one
  const listed = async (section) => {
    const asked = listState(section, url.searchParams);
    if (listMoved(lang, path, url.searchParams, asked)) return Response.redirect(new URL(listAddress(lang, asked, { page: asked.page }), url).href, 302);
    const found = await soldList(env, { section: asked.dep, col: asked.col, design: asked.design, colour: asked.colour, size: asked.size, q: asked.q, order: asked.order, page: asked.page });
    return framed(request, env, lang, listPage(lang, { ...found, list: priced(found.list, lang, home), all: await soldStats(env) }, { ...asked, page: found.page }), state);
  };
  // the products feed for Google Merchant Center, in the language of the shop asked
  if (rest === 'feed.xml') return new Response(feedOf(list, lang, await carryNow(env), (await kept(env, 'curs', null))?.rate || 0, home), { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': open ? 'public, max-age=3600' : 'no-store' } });
  // the names and prices of a few products, for the band the site's first page gives the shop (site.js asks for them)
  if (rest === 'preturi.json') {
    const keys = clean(url.searchParams.get('k'), 300).split(',').slice(0, 8), told = Object.fromEntries(list.filter((p) => keys.includes(p.key)).map((p) => [p.key, { name: name(p, lang), price: from(p.variants, lang) }]));
    return new Response(JSON.stringify(told), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': open ? 'public, max-age=300' : 'no-store' } });
  }
  if (!rest) {
    // the first page: the shop's first products, and the first of each department (one list, so one currency)
    const [show, stats] = await Promise.all([soldShowcase(env), soldStats(env)]), all = priced([...show.picks, ...show.hero, ...show.depts.map((d) => d.p)], lang, home), n = show.picks.length, h = show.hero.length;
    return framed(request, env, lang, homePage(lang, { picks: all.slice(0, n), hero: all.slice(n, n + h), depts: show.depts.map((d, k) => ({ ...d, p: all[n + h + k] })) }, stats, null), state);
  }
  if (path === PATH[lang].all) return listed('');
  if (path === PATH[lang].cart) return framed(request, env, lang, cartPage(lang), state);
  if (path === PATH[lang].thanks) return framed(request, env, lang, thanksPage(lang), state);
  const section = Object.keys(SLUG[lang]).find((k) => SLUG[lang][k] === rest);
  if (section) return listed(section);
  // a product: one of the partner's things with one design on it (sold.js), whole, with the other designs it is sold with
  const made = rest.startsWith('p/') && parseKey(rest.slice(2)) ? await soldOne(env, rest.slice(2), { rate: await rateNow(env), out: await outNow(env), choices: true }) : null;
  if (made) {
    const mine = priced([made], lang, home)[0], near = priced((await soldList(env, { design: made.design, per: 12 })).list, lang, home);
    return framed(request, env, lang, productPage(lang, near, mine, url.searchParams, { nets: await carryOf(env, mine.pf), rate: await rateNow(env), home, away, text: null }), state);
  }
  // ... one not sold just now (not made yet, or all of it out of stock): the visitor is taken to the other products
  if (rest.startsWith('p/') && parseKey(rest.slice(2))) return Response.redirect(new URL(PATH[lang].all, url).href, 302);
  const product = rest.startsWith('p/') ? list.find((p) => p.key === rest.slice(2)) : null;
  if (product) {
    // a name and a number are offered once the importer has switched them on (Merch → Setări); before
    // that, only the address that ends in ?text=1 shows them, for his trial order
    const places = textPlaces(product), offered = places.length && ((await kept(env, 'text', false)) || url.searchParams.get('text') === '1'), print = offered ? (await catalogOne(env, product.pf))?.print : null;
    const areas = Object.fromEntries(places.map((x) => [x.id, print ? areaOf(print, product.variants[0].v, x.type) : null]).filter(([, area]) => area));
    return framed(request, env, lang, productPage(lang, list, product, url.searchParams, { nets: await carryOf(env, product.pf), rate: (await kept(env, 'curs', null))?.rate || 0, home, away, text: offered ? { areas } : null }), state);
  }
  // a product of the range that is not sold just now (all of it out of stock): the visitor is taken to the other products
  if (rest.startsWith('p/') && itemByKey(rest.slice(2))) return Response.redirect(new URL(PATH[lang].all, url).href, 302);
  return env.ASSETS.fetch(request);
}
