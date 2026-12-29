// The shop's public pages, made here in the Worker from the products kept in the database, inside the site's own
// frame (dist/shell/<lang>.txt, written by build.mjs). English under /shop, which is also what "/" shows, and Romanian
// under /ro/magazin: the language is the visitor's choice alone, never the country's or the browser's.
// Until the shop is opened, only someone let in through the door (src/gate.js) or signed in to the admin sees it.
import { signedIn } from '../admin/auth.js';
import { letIn } from '../gate.js';
import { icon, ten } from '../brand.js';
import { WITHDRAW, withdrawPage } from './withdraw.js';
import { clean, esc, sameSite } from '../admin/util.js';
import { cartApi, payApi } from './cart.js';
import { FONT_KEYS, fontName, outline, printPng, sampleOf } from './draw.js';
import { NAME_MAX, NUMBER_MAX, P, check, fileAsked, ownLogoElsewhere, textPlaces, tokenOf } from './personal.js';
import { pictureBytes, pictureKind } from './make.js';
import { stripeNotice } from './orders.js';
import { supplierNotice } from './notice.js';
import { carryNow, carryOf } from './carry.js';
import { DESIGNS, SECTIONS, VAT, areaOf, darkOn, itemByKey, setOf } from './range.js';
import { designsIn, parseKey, rateNow, soldByKeys, soldList, soldOne, soldStats } from './sold.js';
import { inStock, outNow } from './stock.js';
import { catalogOne, deliversTo, kept } from './store.js';
import { stripeMode } from './stripe.js';
import { AT_HOME, COLLECTIONS, COUNTRIES, HOUSES, LANGS, MORE, PAGES, PATH, SLUG, W, colourName, colourSlug, langOf, langOfPath, langSwitch, logoIn, measureIn, price, productName, returnsAt, sizeName, word } from './words.js';

const sectionName = (key, lang) => { const s = SECTIONS.find(([k]) => k === key) || COLLECTIONS.find(([k]) => k === key); return s ? (lang === 'ro' ? s[1] : MORE[lang]?.sections[key] || s[2]) : key; };
// the collection a product belongs to by its design (the range says it), and whether it stands under a department,
// a collection or "the houses", which are the three house collections together
const colOf = (p) => itemByKey(p.key)?.col || p.col || '';
const CRESTS = { ibsb: 'ibsb-crest.png', transilvania: 'house-transilvania.png', muntenia: 'house-muntenia.png', dobrogea: 'house-dobrogea.png' };
const plain = (text) => String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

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
const name = productName;
// a product's description and details in a language; a later language shows the English ones until its own are written
const aboutOf = (p, lang) => p.about?.[lang] || (lang === 'ro' ? null : p.about?.en) || [];
const specsOf = (p, lang) => p.specs?.[lang] || (lang === 'ro' ? null : p.specs?.en) || [];
// the sentence a product's page says about its logo
const logoSaid = (p, lang) => (p.logo ? W[lang].aboutP(logoIn(p.logo, lang)) : '');
// a print the buyer may add, and what a product is chosen by ("Shape" for the patch), by name
const addName = (a, lang) => (lang === 'ro' || !a.en ? a.ro : word(a.en, lang));
const pickName = (p, lang) => (p.pick ? (lang === 'ro' ? p.pick[0] : word(p.pick[1], lang)) : '');
// one page's address in every language: { ro: …, en: …, it: … }
const pathsOf = (of) => Object.fromEntries(LANGS.map((l) => [l, of(PATH[l])]));
// the languages the shop speaks now: all six while it delivers to the whole Union, Romanian and English at home alone
const spoken = () => LANGS;
const colours = (p) => [...new Set(p.variants.map((v) => v.c))];
// a description's spaces that do not break are kept only between a figure and its unit ("41 cm"): anywhere else they
// would hold a whole line together, past the edge of its column
const spaced = (text) => String(text).replace(/[\u00a0\u202f\u2009]/g, (space, at, all) => (/\d/.test(all[at - 1] || '') ? '\u00a0' : ' '));
// A product whose pictures Google could not take under their addresses (the range's "again") shows the same pictures
// under new ones: the address is all that Google, and the caches on the way, know a picture by.
const readdressed = (p, again) => (again && p.images ? { ...p, images: Object.fromEntries(Object.entries(p.images).map(([c, list]) => [c, list.map((src) => `${src}${src.includes('?') ? '&' : '?'}r=${again}`)])) } : p);
const picture = (p, colour) => (p.images?.[colour] || p.images?.[''] || Object.values(p.images || {})[0] || [])[0] || '';
// children's sizes are ages ("3-4Y" to "12-14Y"): their span is said as one, "3–14 years"
const ages = (sizes) => { const m = sizes.map((x) => /^(\d+)(?:-(\d+))?([YM])$/.exec(String(x))); return m.length > 1 && m.every(Boolean) && m.every((x) => x[3] === m[0][3]) ? `${m[0][1]}-${m.at(-1)[2] || m.at(-1)[1]}${m[0][3]}` : ''; };
const sizeSpan = (list, lang) => { const raw = [...new Set(list.map((v) => v.s).filter(Boolean))]; if (ages(raw)) return sizeName(ages(raw), lang); const sizes = raw.map((x) => sizeName(x, lang)); return sizes.length > 1 ? `${sizes[0]}–${sizes.at(-1)}` : sizes[0] && !/^one size$/i.test(sizes[0]) ? sizes[0] : ''; };
const lowest = (list) => Math.min(...list.map((v) => v.amount));
const from = (list, lang) => `${new Set(list.map((v) => v.amount)).size > 1 ? `${W[lang].from} ` : ''}${price(lowest(list), lang, list[0].cur)}`;
// One tile for each colour of each product, as the listing shows them
// Products the range ties into one ("set") are listed once, by the first of them the list has; its page offers the others.
const choicesOf = (key) => setOf(key);
const leads = (list, away) => list.filter((p) => { const set = choicesOf(p.key, away); return !set.length || set.map((i) => list.find((x) => x.key === i.key)).find(Boolean) === p; });
// is this visitor outside Romania? Cloudflare tells the country the request came from
const awayOf = () => false;   // nothing in this shop changes with the visitor's country
function tiles(list, lang, away) {
  return leads(list, away).flatMap((p) => colours(p).map((c) => { const mine = p.variants.filter((v) => v.c === c); return { p, c, mine, low: lowest(mine), sub: [c ? colourName(c, lang) : '', p.pick ? '' : sizeSpan(mine, lang)].filter(Boolean).join(', ') }; }));
}
const img = (src, alt, cls = 'ph') => (src ? `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}" loading="lazy" width="800" height="800">` : `<span class="${cls} none" aria-hidden="true"></span>`);
// what a card says on its picture: an embroidered logo, a product for children
const marksOf = (p, lang) => [/brodat/i.test(p.logo || '') ? W[lang].embroidered : ''].filter(Boolean).map((x) => `<em class="mark">${esc(x)}</em>`).join('');
const tile = (t, lang) => `<a class="tile" href="${PATH[lang].product(t.p.key)}${t.c && colours(t.p).length > 1 ? `?c=${colourSlug(t.c)}` : ''}"><span class="shot">${img(picture(t.p, t.c), '')}${marksOf(t.p, lang)}</span><span class="cat">${esc(sectionName(t.p.section, lang))}${HOUSES.includes(colOf(t.p)) ? ` · ${esc(sectionName(colOf(t.p), lang))}` : ''}</span><strong>${esc(name(t.p, lang))}</strong><span class="row"><b>${from(t.mine, lang)}</b>${t.sub ? `<span class="sub">${esc(t.sub)}</span>` : ''}</span></a>`;
// the four things a buyer wants to know before paying, each with its pictogram
const TRUST_ICONS = ['<path d="M2 7h11v9H2zM13 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>', '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>', '<path d="M9 7L4 12l5 5"/><path d="M4 12h11a5 5 0 0 1 0 10h-2" transform="translate(0 -3)"/>', '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18"/>'];
const trustOf = (lang, cls) => `<ul class="${cls}" aria-label="${W[lang].trustH}">${W[lang].trust.map(([h, p], n) => `<li><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRUST_ICONS[n]}</svg><span><b>${h}</b> <span class="rest">${p}</span></span></li>`).join('')}</ul>`;
// ---- what the shop tells search engines
const DOMAIN = 'https://tcustom.shop';
const abs = (to) => (/^https?:/.test(to) ? to : `${DOMAIN}${to}`);
// a text cut at a word, for a description of a line or two
const clip = (text, max) => { const all = String(text).replace(/\s+/g, ' ').trim(); if (all.length <= max) return all; const cut = all.slice(0, max - 1), at = cut.lastIndexOf(' '); return `${cut.slice(0, at > max * 0.6 ? at : cut.length).replace(/[\s,;:.]+$/, '')}…`; };
// the trail of a page in schema.org's words; the last step, the page itself, has no address
const trailLd = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([label, to], n) => ({ '@type': 'ListItem', position: n + 1, name: label, ...(to ? { item: abs(to) } : {}) })) });
const ldScripts = (things) => (things || []).map((x) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...x }).replace(/</g, '\\u003c')}</script>\n`).join('');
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
// The shop's products as Google Merchant Center reads them, for the free listings of the Shopping tab: one entry for
// each variant on sale (a colour and a size), in the language and the currency of the shop that serves it, each with
// its own address (the product's page with that variant chosen, so the price Google finds there is the entry's) and
// with what carrying one piece costs: Google asks for the delivery cost of a product in each country it shows it in.
// The Romanian feed is the one for Romania and tells the cost to Romania; the English one, once the shop delivers to
// the whole Union ("home" false), is the one for the other countries, in euro, and tells the cost to each of them;
// so do the feeds of the four later languages, each for the countries that read its language.
// The countries a language's pages and feed speak for: Romania on the Romanian ones and while the shop delivers at home
// alone, the rest of the Union on the English ones; only those the maker gave a cost for ("nets", euro cents without VAT).
const sentTo = (lang, home, nets) => COUNTRIES.map(([code]) => code).filter((code) => (lang === 'ro' || home ? code === 'RO' : code !== 'RO') && nets[code] >= 0);
// what sending one piece costs the customer, in cents of the shop's currency: the maker's price with VAT, rounded up to a whole unit
const sending = (net, cur, rate) => Math.ceil((net * (1 + VAT / 100) * (cur === 'RON' ? rate : 1)) / 100) * 100;
// How long an order takes, in working days: made in 2 to 5, on the road 5 to 20 (the maker's own terms; the same as in Merchant Center)
const DAYS = { made: [2, 5], road: [5, 20] }, RETURN_DAYS = 14;
// For search engines, next to the price: what delivery of one piece costs in each country and how long it takes
// (schema.org's OfferShippingDetails, one for each cost, in the offer's own currency), and the withdrawal the shop's
// terms give: 14 days, sent back by post at the customer's cost. "sent" is { nets, rate, home }.
function sendingLd(lang, cur, sent) {
  const { nets = {}, rate = 0, home = true } = sent || {}, days = ([min, max]) => ({ '@type': 'QuantitativeValue', minValue: min, maxValue: max, unitCode: 'DAY' });
  const byCost = new Map();
  if (cur === 'EUR' || rate > 0) for (const code of sentTo(lang, home, nets)) { const cents = sending(nets[code], cur, rate); byCost.set(cents, [...(byCost.get(cents) || []), code]); }
  const ships = [...byCost].map(([cents, codes]) => ({ '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: cents / 100, currency: cur },
    shippingDestination: codes.map((code) => ({ '@type': 'DefinedRegion', addressCountry: code })), deliveryTime: { '@type': 'ShippingDeliveryTime', handlingTime: days(DAYS.made), transitTime: days(DAYS.road) } }));
  return { ...(ships.length ? { shippingDetails: ships } : {}),
    hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', applicableCountry: home ? ['RO'] : COUNTRIES.map(([code]) => code), returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: RETURN_DAYS,
      returnMethod: 'https://schema.org/ReturnByMail', returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility', merchantReturnLink: `${DOMAIN}${returnsAt(lang)}` } };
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
const crumbs = (lang, items) => `<nav class="trail" aria-label="${W[lang].where}">${items.map(([label, to]) => (to ? `<a href="${to}">${esc(label)}</a>` : `<span aria-current="page">${esc(label)}</span>`)).join('<span aria-hidden="true">/</span>')}</nav>`;

// the departments under the header, on every page of the shop
function sectionsNav(lang, list, at = '', q = '') {
  const t = W[lang], have = new Set(list.map((p) => p.section));
  const link = (key, to, label) => `<a href="${to}"${key === at ? ' aria-current="page"' : ''}>${esc(label)}</a>`;
  return `<nav class="shop-nav" aria-label="${t.sectionsNav}"><div class="wrap">
<div class="shop-links">${link('toate', PATH[lang].all, t.all)}${SECTIONS.filter(([k]) => have.has(k)).map(([k]) => link(k, PATH[lang].section(k), sectionName(k, lang))).join('')}</div>
<form class="shop-search" id="cauta" action="${PATH[lang].all}" role="search"><label><span class="sr">${t.search}</span><input type="search" name="q" value="${esc(q)}" placeholder="${t.searchHint}" maxlength="60"></label></form>
</div></nav>`;
}

// the first page, in the brand's "Campus" direction: one product and the promise, whose collection this is, what is
// new, the collections, where the 10% goes, who drew it
// "causes": { list: [{ name, sum }], total, cur } once the shop has causes (src/merch/causes.js), or null
// "stats": what the whole shop has (sold.js), where "list" is only the few products the page shows
function homePage(lang, list, away, causes = null, stats = null) {
  const t = W[lang], path = PATH[lang], all = tiles(list, lang, away), have = SECTIONS.filter(([k]) => list.some((p) => p.section === k));
  // the page shows the shop's breadth: one product from each department before a second from any
  const bySection = have.map(([k]) => all.filter((x) => x.p.section === k && picture(x.p, x.c)).filter((x, n, arr) => arr.findIndex((y) => y.p.key === x.p.key) === n));
  const varied = Array.from({ length: Math.max(0, ...bySection.map((l) => l.length)) }, (_, n) => bySection.map((l) => l[n]).filter(Boolean)).flat();
  // the range's first product leads the page; the four under it are others
  const hero = all.find((x) => picture(x.p, x.c)), picks = varied.filter((x) => x.p.key !== hero?.p.key).slice(0, 4), cols = COLLECTIONS.filter(([k]) => k !== 'case' && (stats ? stats.cols[k] > 0 : list.some((p) => colOf(p) === k)));
  return { title: t.title, desc: t.desc, at: '', nav: false, paths: pathsOf((x) => x.home), main: `<section class="hero">
<div class="wrap hero-in">
<div class="hero-text">
<p class="eyebrow">${t.eyebrow}</p>
<h1 class="display">${t.h1}</h1>
<p class="shop-lead">${t.lead}</p>
<div class="acts"><a class="btn big" href="${list.some((p) => colOf(p) === 'ibsb') ? path.section('ibsb') : path.all}">${t.heroGo}</a><a class="u" href="#causes">${t.heroHow}</a></div>
</div>
<div class="hero-pic">
${hero ? `<a class="shot" href="${path.product(hero.p.key)}">${img(picture(hero.p, hero.c), name(hero.p, lang)).replace('loading="lazy" ', '')}</a>
<span class="ptag">${esc(name(hero.p, lang))} · ${from(hero.p.variants, lang)}</span>` : `<span class="shot"><span class="ph none"></span></span>`}
<span class="seal">${ten()}<span>${t.sealFor}</span></span>
</div>
</div>
</section>
<section class="cobrand">
<div class="wrap">
<div class="who"><img src="/assets/img/ibsb-crest.png" alt="${t.crestAlt}" width="194" height="200"><div><strong>${t.coName}</strong><span>${t.coSchool}</span></div></div>
<p>${t.coP}</p>
</div>
</section>
${list.length ? `<section class="wrap shop-block">
<div class="shop-head"><h2 class="display">${t.picks}</h2><a class="u" href="${path.all}">${t.whole}</a></div>
<div class="grid4">
${picks.map((x) => tile(x, lang)).join('\n')}
</div>
</section>${cols.length > 1 ? `
<section class="wrap shop-block">
<h2 class="display">${t.sections}</h2>
<div class="grid-cats">
${cols.map(([k]) => `<a class="tile sec" href="${path.section(k)}"><span class="shot crest"><img class="ph" src="/assets/img/${CRESTS[k]}" alt="" loading="lazy" width="200" height="200"></span><strong>${esc(sectionName(k, lang))}</strong><span class="cat">${t.count(stats ? stats.cols[k] : list.filter((p) => colOf(p) === k).length)}</span></a>`).join('\n')}
</div>
</section>` : ''}` : `<section class="wrap shop-block"><p class="shop-lead">${t.soon}</p></section>`}
<section class="give" id="causes">
<div class="wrap give-in${causes?.list.length ? '' : ' one'}">
<div class="give-text"><p class="eyebrow">${t.giveEyebrow}</p><h2 class="display">${t.giveH}</h2><p>${t.giveP}</p>${causes?.list.length ? `<a class="u" href="${PAGES[lang].causes}">${t.giveSee}</a>` : ''}</div>
${causes?.list.length ? `<div><ul class="give-list">${causes.list.map((c) => `<li><span>${icon('heart')}${esc(c.name)}</span><b>${price(c.sum, lang, causes.cur)}</b></li>`).join('')}</ul><p class="give-total">${t.giveTotal(price(causes.total, lang, causes.cur))}</p></div>` : ''}
</div>
</section>
<section class="wrap made">
<div class="made-pics"><span><img src="/assets/img/art-motto.png" alt="${t.madeAlt[0]}" loading="lazy" width="615" height="640"></span><span><img src="/assets/img/art-stamps.png" alt="${t.madeAlt[1]}" loading="lazy" width="511" height="640"></span></div>
<div class="made-text"><p class="eyebrow">${icon('pencil', 18)}${t.madeEyebrow}</p><h2 class="display">${t.madeH}</h2><p>${t.madeP}</p></div>
</section>` };
}

// A list: the whole shop, a department, a collection, or what a search found, one page of it at a time.
// "found": { list (light products, priced), total, page, pages } (sold.js)
function listPage(lang, found, section, params) {
  const t = W[lang], path = PATH[lang], q = clean(params.get('q'), 60), design = clean(params.get('design'), 24), order = clean(params.get('ordine'), 10);
  const title = section ? sectionName(section, lang) : q ? t.found(q) : t.allProducts, here = section ? path.section(section) : path.all, shown = tiles(found.list, lang, false);
  const select = (field, label, options, chosen) => `<label>${label}<select name="${field}">${options.map(([value, text]) => `<option value="${esc(value)}"${value === chosen ? ' selected' : ''}>${esc(text)}</option>`).join('')}</select></label>`;
  // a department is named for search engines the way people look for it; a search or a filtered list is not theirs to keep
  const sought = section ? t.seo[section] || title : title;
  // a collection's page carries its crest: the school's, or a house's
  const crest = CRESTS[section] ? `<img src="/assets/img/${CRESTS[section]}" alt="${section === 'ibsb' ? t.crestAlt : esc(t.houseAlt(title))}" width="200" height="200">` : '';
  // the designs a list can be narrowed to: a collection's own, else all of them
  const own = designsIn(section), offered = DESIGNS.filter((d) => !own.length || own.includes(d[0]));
  // (by collection where the list has more than one: three houses have a design of the same name)
  const groups = COLLECTIONS.filter(([k]) => k !== 'case').map(([k]) => [sectionName(k, lang), offered.filter((d) => d[1] === k)]).filter(([, of]) => of.length), option = (d) => `<option value="${d[0]}"${d[0] === design ? ' selected' : ''}>${esc(d[2])}</option>`;
  const at = (n) => { const u = new URLSearchParams(); if (q) u.set('q', q); if (design) u.set('design', design); if (order) u.set('ordine', order); if (n > 1) u.set('pagina', String(n)); const said = u.toString(); return `${here}${said ? `?${said}` : ''}`; };
  const pager = found.pages > 1 ? `<nav class="pager" aria-label="${t.pagesNav}">${found.page > 1 ? `<a class="btn ghost small" rel="prev" href="${esc(at(found.page - 1))}">${t.prev}</a>` : ''}<span>${t.pageOf(found.page, found.pages)}</span>${found.page < found.pages ? `<a class="btn ghost small" rel="next" href="${esc(at(found.page + 1))}">${t.next}</a>` : ''}</nav>` : '';
  return { title: `${sought} | ${t.tail}`, desc: section ? t.seoDesc(sought) : t.desc, at: section || 'toate', q, robots: !(q || design || order || found.page > 1), ld: [trailLd([[t.shop, path.home], [title, '']])],
    paths: pathsOf((x) => (section ? x.section(section) : x.all)), main: `<section class="wrap shop-list">
${crumbs(lang, [[t.shop, path.home], [title, '']])}
<div class="list-head">${crest}<h1 class="display">${esc(title)}</h1></div>
<form class="filters" action="${here}" data-auto>
${q ? `<input type="hidden" name="q" value="${esc(q)}">` : ''}
${offered.length > 1 ? `<label>${t.logoPick}<select name="design"><option value="">${t.allDesigns}</option>${groups.length > 1 ? groups.map(([label, of]) => `<optgroup label="${esc(label)}">${of.map(option).join('')}</optgroup>`).join('') : offered.map(option).join('')}</select></label>` : ''}
${select('ordine', t.order, t.orders, order)}
<button class="btn ghost small">${t.apply}</button>
<p class="n">${t.count(found.total)}</p>
</form>
${shown.length ? `<div class="grid4">
${shown.map((x) => tile(x, lang)).join('\n')}
</div>
${pager}` : `<p class="shop-lead">${q || design ? t.none : t.soon}</p>${q || design ? `<p><a class="u" href="${here}">${t.noneAll}</a></p>` : ''}`}
</section>` };
}

// A product's size guide: a table of the body's measures and one of the product's, a row for each size sold
const WORN = new Set(['tricouri', 'hanorace', 'jachete', 'pantaloni', 'sepci', 'copii']);
function guideOf(p, lang) {
  const t = W[lang], worn = WORN.has(p.section), sizes = [...new Set(p.variants.map((v) => v.s))], said = (label) => measureIn(label, lang);
  const table = (title, rows) => (rows?.length ? `<h3>${title}</h3><div class="scroll"><table class="sizes-t"><thead><tr><th>${t.size}</th>${rows.map(([label]) => `<th>${esc(said(label))}</th>`).join('')}</tr></thead><tbody>
${sizes.filter((s) => rows.some(([, by]) => by[s])).map((s) => `<tr><th>${esc(sizeName(s, lang))}</th>${rows.map(([, by]) => `<td>${esc(by[s] || '')}</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div>` : '');
  return p.guide ? `${worn && p.guide.body?.length ? `<p>${t.guideHow}</p>` : ''}${table(t.guideBody, p.guide.body)}${table(worn ? t.guideItem : t.dimsItem, p.guide.item)}` : '';
}
function productPage(lang, list, p, params, sent) {
  // ?v=<variant> opens the page with that colour and size chosen and its price shown: the address the products feed gives for each variant
  const picked = p.variants.find((v) => String(v.v) === params.get('v')) || null;
  const t = W[lang], path = PATH[lang], all = colours(p), chosen = picked ? picked.c : all.find((c) => colourSlug(c) === params.get('c')) ?? all[0], mine = p.variants.filter((v) => v.c === chosen);
  const pics = [...(p.images?.[chosen] || []), ...(p.images?.[''] || []), ...all.filter((c) => c !== chosen).map((c) => (p.images?.[c] || [])[0]).filter(Boolean)].filter((x, n, arr) => arr.indexOf(x) === n).slice(0, 6);
  // the pictures of the prints a buyer may add: shown once the print is ticked
  const adds = p.adds || [], plus = adds.flatMap((a) => (p.plus?.[chosen]?.[a.t] || []).map((src) => [a, src]));
  const one = mine.length === 1, sized = mine.some((v) => v.s && !/^one size$/i.test(v.s));
  // the buyer's own name and number on the back, where the product takes them and the importer has switched them on
  const w = P[lang], dark = itemByKey(p.key) ? darkOn(itemByKey(p.key), { c: chosen }) : false, places = sent.text ? textPlaces(p).filter((x) => x.amount > 0 && sent.text.areas[x.id]).map((x) => ({ ...x, area: sent.text.areas[x.id] })) : [];
  const own = places.length ? { places, dark, cc: mine[0].cc || (dark ? '#111111' : '#FFFFFF') } : null;
  // the same product with another logo, where the range offers the choice and the shop has both
  const choices = choicesOf(p.key, sent.away).map((i) => list.find((x) => x.key === i.key)).filter(Boolean);
  const others = tiles(list.filter((x) => x.key !== p.key && x.section !== p.section), lang, sent.away).filter((x, n, arr) => arr.findIndex((y) => y.p.key === x.p.key) === n).filter((x, n, arr) => arr.findIndex((y) => y.p.section === x.p.section) === n).slice(0, 4);
  // for search engines: the product with its price, as schema.org's Product with one Offer (what Google's merchant listings ask for), and its trail
  const told = [logoSaid(p, lang), ...aboutOf(p, lang).map(spaced)].join(' '), first = aboutOf(p, lang)[0];
  const ld = [{ '@type': 'Product', name: name(p, lang), description: clip(told, 600), image: pics.map(abs), sku: p.key, brand: { '@type': 'Brand', name: 'Tcustom' }, category: sectionName(p.section, lang), ...(all.length === 1 && all[0] ? { color: colourName(all[0], lang) } : {}),
    offers: { '@type': 'Offer', url: abs(picked ? `${path.product(p.key)}?${picked.c ? `c=${colourSlug(picked.c)}&` : ''}v=${picked.v}` : path.product(p.key)), price: (picked ? picked.amount : lowest(p.variants)) / 100, priceCurrency: p.variants[0].cur, availability: 'https://schema.org/InStock', itemCondition: 'https://schema.org/NewCondition', seller: { '@type': 'Organization', name: 'Tcustom', url: `${DOMAIN}/` }, ...sendingLd(lang, p.variants[0].cur, sent) } },
  trailLd([[t.shop, path.home], [sectionName(p.section, lang), path.section(p.section)], [name(p, lang), '']])];
  return { title: `${name(p, lang)} | ${t.tail}`, desc: clip(first ? `${name(p, lang)}: ${spaced(first)}` : `${name(p, lang)}. ${t.lead}`, 158), at: p.section, og: pics[0], kind: 'product', ld, paths: pathsOf((x) => x.product(p.key)), main: `<section class="wrap shop-product">
${crumbs(lang, [[t.shop, path.home], [sectionName(p.section, lang), path.section(p.section)], [name(p, lang), '']])}
<div class="pp">
<div class="pp-pics">
<span class="shot">${img(pics[0], `${name(p, lang)}${chosen ? `, ${colourName(chosen, lang)}` : ''}`, 'ph main').replace('loading="lazy" ', '').replace('<img ', '<img data-main ')}</span>
${pics.length > 1 || plus.length ? `<div class="thumbs" role="group" aria-label="${t.photos}">${pics.map((src, n) => `<button type="button" aria-label="${t.photo(n + 1)}" aria-pressed="${n === 0}" data-full="${esc(src)}"><img class="ph" src="${esc(src)}" alt="" loading="lazy" width="200" height="200"></button>`).join('')}${plus.map(([a, src]) => `<button type="button" hidden data-add="${esc(a.t)}" aria-label="${esc(addName(a, lang))}" aria-pressed="false" data-full="${esc(src)}"><img class="ph" src="${esc(src)}" alt="" loading="lazy" width="200" height="200"></button>`).join('')}</div>` : ''}
</div>
<form class="pp-buy" data-buy data-key="${esc(p.key)}" data-cart-at="${path.cart}" data-from="${t.from}" data-lang="${lang}" data-cur="${mine[0].cur}">
<div class="pp-head">
<p class="eyebrow">${esc(sectionName(p.section, lang))}${colOf(p) ? ` · ${esc(sectionName(colOf(p), lang))}` : ''}</p>
<h1 class="display">${esc(name(p, lang))}</h1>
<p class="ptag" data-price>${picked ? price(picked.amount, lang, picked.cur) : from(mine, lang)}</p>
<p class="s">${t.vat}</p>
</div>
<p class="gives">${icon('heart')}<span>${t.gives(`<span data-tenth>${price(Math.round((picked ? picked.amount : lowest(mine)) / 10), lang, mine[0].cur)}</span>`)}</span></p>
${all.length > 1 ? `<div class="opt" role="group" aria-label="${t.colour}">
<p><strong>${t.colour}</strong><span>${esc(colourName(chosen, lang))}</span></p>
<div class="chips colours">${all.map((c) => `<a class="chip${c === chosen ? ' on' : ''}" href="${path.product(p.key)}?c=${colourSlug(c)}"${c === chosen ? ' aria-current="true"' : ''} title="${esc(colourName(c, lang))}"><span class="dot" aria-hidden="true" style="background:${esc(p.variants.find((v) => v.c === c)?.cc || '#000')}"></span><span class="sr">${esc(colourName(c, lang))}</span></a>`).join('')}</div>
</div>` : ''}
${(p.choices || []).length > 1 ? `<div class="opt" role="group" aria-label="${t.logoPick}">
<p><strong>${t.logoPick}</strong><span>${esc(p.choices.find((x) => x.on)?.name || '')}</span></p>
${COLLECTIONS.filter(([k]) => k !== 'case' && p.choices.some((x) => x.col === k)).map(([k]) => `<p class="s by">${esc(sectionName(k, lang))}</p>
<div class="chips designs">${p.choices.filter((x) => x.col === k).map((x) => `<a class="chip${x.on ? ' on' : ''}" href="${path.product(x.key)}"${x.on ? ' aria-current="true"' : ''}>${esc(x.name)}</a>`).join('')}</div>`).join('\n')}
</div>` : ''}
${choices.length > 1 ? `<div class="opt" role="group" aria-label="${t.logoPick}">
<p><strong>${t.logoPick}</strong><span>${esc(itemByKey(p.key).mark)}</span></p>
<div class="chips">${choices.map((x) => `<a class="chip${x.key === p.key ? ' on' : ''}" href="${path.product(x.key)}"${x.key === p.key ? ' aria-current="true"' : ''}>${esc(itemByKey(x.key).mark)}</a>`).join('')}</div>
</div>` : ''}
${one || !sized ? `<input type="hidden" name="v" value="${mine[0].v}" data-cents="${mine[0].amount}">` : `<fieldset class="opt">
<legend><strong>${esc(pickName(p, lang) || t.size)}</strong><span data-size></span>${p.guide && WORN.has(p.section) ? `<a class="u guide-link" href="#marimi" data-guide>${t.guide}</a>` : ''}</legend>
<div class="chips sizes">${mine.map((v) => `<label class="chip"><input type="radio" name="v" value="${v.v}" data-cents="${v.amount}" data-s="${esc(sizeName(v.s, lang))}" required${picked?.v === v.v ? ' checked' : ''}><span>${esc(sizeName(v.s, lang))}</span></label>`).join('')}</div>
</fieldset>`}
${adds.length ? `<fieldset class="opt adds">
<legend><strong>${t.addsH}</strong></legend>
${adds.map((a) => `<label class="add"><input type="checkbox" name="o" value="${esc(a.t)}" data-cents="${a.amount}"><span>${esc(addName(a, lang))}</span><b>+${price(a.amount, lang, mine[0].cur)}</b></label>`).join('\n')}
<p class="s">${t.addsP}</p>
</fieldset>` : ''}
${own ? `<fieldset class="opt text" data-text data-api="/api/merch/text" data-own="${ownLogoElsewhere(p.key) ? 1 : 0}">
<legend><strong>${esc(w.h)}</strong></legend>
<p class="text-h" aria-hidden="true"><strong>${esc(w.h)}</strong></p>
<p class="s">${esc(w.lead)}</p>
<div class="text-row">
<label>${esc(w.name)}<input type="text" name="tn" maxlength="${NAME_MAX}" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done"><small>${esc(w.nameHint)}</small></label>
<label>${esc(w.number)}<input type="text" name="td" inputmode="numeric" maxlength="${NUMBER_MAX}" autocomplete="off" enterkeyhint="done"><small>${esc(w.numberHint)}</small></label>
</div>
${[['tfn', w.fontName, (k) => fontName(k).toUpperCase()], ['tfd', w.fontNumber, () => '27']].map(([field, label, said]) => `<div class="fonts" role="radiogroup" aria-label="${esc(label)}"><p>${esc(label)}</p><div class="chips">${FONT_KEYS.map((k, n) => `<label class="chip font"><input type="radio" name="${field}" value="${k}" aria-label="${esc(fontName(k))}"${n === 0 ? ' checked' : ''}>${sampleOf(k, said(k))}</label>`).join('')}</div></div>`).join('\n')}
<div class="places" role="group" aria-label="${esc(w.where)}"><p>${esc(w.where)}</p>
${own.places.map((x, n) => `<label class="add"><input type="checkbox" name="tat" value="${x.id}" data-type="${x.type}" data-cents="${x.amount}" data-area="${x.area[0]}x${x.area[1]}"${n === 0 ? ' checked' : ''}><span>${esc(w.place[x.id])}${w.placeNote[x.id] ? `, ${esc(w.placeNote[x.id])}` : ''}</span><b>+${price(x.amount, lang, mine[0].cur)}</b></label>`).join('\n')}
</div>
<div class="text-show${own.dark ? ' dark' : ''}" data-show hidden style="--cloth:${esc(own.cc)}"><p><strong>${esc(w.show)}.</strong> ${esc(w.showNote)}</p><div class="shows">${own.places.map((x) => `<figure data-shown="${x.id}" hidden><svg viewBox="0 0 ${x.area[0]} ${x.area[1]}" role="img" aria-label="${esc(w.place[x.id])}"><path d=""/></svg><figcaption>${esc(w.place[x.id])}</figcaption></figure>`).join('')}</div></div>
<p class="msg" data-text-msg role="status" data-wait="${esc(w.wait)}" data-place="${esc(w.needPlace)}" data-logo="${esc(w.needLogo)}"></p>
<p class="s">${esc(w.noReturn)}</p>
</fieldset>` : ''}
<div class="opt">
<label for="buc"><strong>${t.pieces}</strong></label>
<div class="qty"><button type="button" data-step="-1" aria-label="${t.less}">−</button><input id="buc" name="q" type="text" inputmode="numeric" value="1" maxlength="2" pattern="[0-9]{1,2}"><button type="button" data-step="1" aria-label="${t.more}">+</button></div>
</div>
<div class="pp-go">
<button class="btn big">${t.add}</button>
${trustOf(lang, 'trust')}
<p class="note"><strong>${t.note[0]}</strong> ${t.note[1]}</p>
</div>
<div class="buybar"><p><strong data-price-too>${picked ? price(picked.amount, lang, picked.cur) : from(mine, lang)}</strong><small>${t.vatIn}</small></p><button class="btn">${t.add}</button></div>
<div class="more">
<details open><summary>${t.about}</summary><div>${logoSaid(p, lang) ? `<p>${esc(logoSaid(p, lang))}</p>` : ''}${aboutOf(p, lang).map((x) => `<p>${esc(spaced(x))}</p>`).join('')}${specsOf(p, lang).length ? `<ul class="specs">${specsOf(p, lang).map((x) => `<li>${esc(spaced(x))}</li>`).join('')}</ul>` : ''}</div></details>
${p.guide ? `<details id="marimi"><summary>${WORN.has(p.section) ? t.guide : t.dims}</summary><div class="guide">${guideOf(p, lang)}</div></details>` : ''}
<details><summary>${t.ship}</summary><div>${t.shipP.map((x) => `<p>${x}</p>`).join('')}</div></details>
</div>
</form>
</div>
</section>
${others.length ? `<section class="wrap shop-block">
<div class="shop-head"><h2 class="display">${t.goes}</h2><a class="btn ghost small" href="${path.all}">${t.seeAll}</a></div>
<div class="grid4">
${others.map((x) => tile(x, lang)).join('\n')}
</div>
</section>` : ''}` };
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
async function framed(request, env, lang, out, list, { open, status = 200, bare = false, home = false }) {
  const shell = await (await env.ASSETS.fetch(new Request(new URL(`/shell/${lang}${bare && !open ? '-plain' : ''}.txt`, request.url)))).text();
  const t = W[lang], notes = bare ? [] : [open ? '' : t.closed, stripeMode(env) === 'test' && !open ? t.test : ''].filter(Boolean);
  // while the shop delivers in Romania alone, the sentences about the whole Union give way
  const said = (text) => (home ? (AT_HOME[lang] || []).reduce((all, [union, alone]) => all.replaceAll(union, alone), String(text)) : String(text));
  // the page in its other languages: the ones it has an address in, of those the shop speaks now. Search engines are
  // told each of them, and that a visitor of any other language gets the English page; the header offers them.
  const langs = spoken(home).filter((l) => out.paths[l]);
  const alt = `<link rel="canonical" href="${DOMAIN}${out.paths[lang]}">\n${langs.map((l) => `<link rel="alternate" hreflang="${l}" href="${DOMAIN}${out.paths[l]}">`).join('\n')}\n<link rel="alternate" hreflang="x-default" href="${DOMAIN}${out.paths.en}">`;
  const fill = { TITLE: esc(out.title), DESC: esc(said(out.desc)), ALT: alt, LANGS: langSwitch(lang, out.paths, langs, false), LANGS_IN: langSwitch(lang, out.paths, langs, true), ...Object.fromEntries(LANGS.map((l) => [`PATH_${l.toUpperCase()}`, out.paths[l] || out.paths.en])), HEAD: open && out.robots !== false ? ldScripts(out.ld) : '<meta name="robots" content="noindex, nofollow">\n',
    MAIN: `${notes.length ? `<p class="shop-note">${notes.join(' ')}</p>` : ''}${bare || out.nav === false ? '' : sectionsNav(lang, list, out.at, out.q)}\n${said(out.main)}${bare ? '' : `\n<section class="trust-band"><div class="wrap">${said(trustOf(lang, 'trust wide'))}</div></section>`}` };
  // a link to a product shows the product's own picture where it is shared
  const dressed = out.og ? shell.replace(/(<meta property="og:image" content=")[^"]*"/, (all, start) => `${start}${esc(abs(out.og))}"`).replace('<meta property="og:type" content="website">', `<meta property="og:type" content="${out.kind === 'product' ? 'product' : 'website'}">`) : shell;
  return new Response(dressed.replace(/%%([A-Z_]+)%%/g, (all, key) => fill[key] ?? ''), { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': open && !bare ? 'private, max-age=60' : 'no-store' } });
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
  if (path === WITHDRAW[lang]) return request.method === 'GET' || request.method === 'POST' ? framed(request, env, lang, await withdrawPage(request, env, lang), [], { open, bare: true }) : new Response('', { status: 405 });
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
  // what the shop has, for its menus (sold.js); "list" above is the old range's products, which only the feed still reads
  const stats = await soldStats(env), nav = stats.sections.map((section) => ({ section }));
  const listed = async (section) => { const p = url.searchParams, found = await soldList(env, { section, q: clean(p.get('q'), 60), design: clean(p.get('design'), 24), order: clean(p.get('ordine'), 10), page: p.get('pagina') }); return framed(request, env, lang, listPage(lang, { ...found, list: priced(found.list, lang, home) }, section, p), nav, state); };
  // the products feed for Google Merchant Center, in the language of the shop asked
  if (rest === 'feed.xml') return new Response(feedOf(list, lang, await carryNow(env), (await kept(env, 'curs', null))?.rate || 0, home), { headers: { 'content-type': 'application/xml; charset=utf-8', 'cache-control': open ? 'public, max-age=3600' : 'no-store' } });
  // the names and prices of a few products, for the band the site's first page gives the shop (site.js asks for them)
  if (rest === 'preturi.json') {
    const keys = clean(url.searchParams.get('k'), 300).split(',').slice(0, 8), told = Object.fromEntries(list.filter((p) => keys.includes(p.key)).map((p) => [p.key, { name: name(p, lang), price: from(p.variants, lang) }]));
    return new Response(JSON.stringify(told), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': open ? 'public, max-age=300' : 'no-store' } });
  }
  if (!rest) return framed(request, env, lang, homePage(lang, priced((await soldList(env, { per: 12 })).list, lang, home), away, null, stats), nav, state);
  if (path === PATH[lang].all) return listed('');
  if (path === PATH[lang].cart) return framed(request, env, lang, cartPage(lang), nav, state);
  if (path === PATH[lang].thanks) return framed(request, env, lang, thanksPage(lang), nav, state);
  const section = Object.keys(SLUG[lang]).find((k) => SLUG[lang][k] === rest);
  if (section) return listed(section);
  // a product: one of the partner's things with one design on it (sold.js), whole, with the other designs it is sold with
  const made = rest.startsWith('p/') && parseKey(rest.slice(2)) ? await soldOne(env, rest.slice(2), { rate: await rateNow(env), out: await outNow(env), choices: true }) : null;
  if (made) {
    const mine = priced([made], lang, home)[0], near = priced((await soldList(env, { design: made.design, per: 12 })).list, lang, home);
    return framed(request, env, lang, productPage(lang, near, mine, url.searchParams, { nets: await carryOf(env, mine.pf), rate: await rateNow(env), home, away, text: null }), nav, state);
  }
  // ... one not sold just now (not made yet, or all of it out of stock): the visitor is taken to the other products
  if (rest.startsWith('p/') && parseKey(rest.slice(2))) return Response.redirect(new URL(PATH[lang].all, url).href, 302);
  const product = rest.startsWith('p/') ? list.find((p) => p.key === rest.slice(2)) : null;
  if (product) {
    // a name and a number are offered once the importer has switched them on (Merch → Setări); before
    // that, only the address that ends in ?text=1 shows them, for his trial order
    const places = textPlaces(product), offered = places.length && ((await kept(env, 'text', false)) || url.searchParams.get('text') === '1'), print = offered ? (await catalogOne(env, product.pf))?.print : null;
    const areas = Object.fromEntries(places.map((x) => [x.id, print ? areaOf(print, product.variants[0].v, x.type) : null]).filter(([, area]) => area));
    return framed(request, env, lang, productPage(lang, list, product, url.searchParams, { nets: await carryOf(env, product.pf), rate: (await kept(env, 'curs', null))?.rate || 0, home, away, text: offered ? { areas } : null }), list, state);
  }
  // a product of the range that is not sold just now (all of it out of stock): the visitor is taken to the other products
  if (rest.startsWith('p/') && itemByKey(rest.slice(2))) return Response.redirect(new URL(PATH[lang].all, url).href, 302);
  return env.ASSETS.fetch(request);
}
