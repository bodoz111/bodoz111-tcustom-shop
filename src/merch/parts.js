// What the shop's pages share: names and addresses, pictures, the product card, a design's label and its thumbnail,
// the trail, the four facts a buyer looks for, and what search engines are told.
import { esc } from '../admin/util.js';
import { DESIGNS, SECTIONS, VAT, itemByKey } from './range.js';
import { COLLECTIONS, COUNTRIES, FRAME, HOUSES, LANGS, MORE, PATH, W, colourName, colourSlug, price, productName, returnsAt, sizeName } from './words.js';

export const DOMAIN = 'https://tcustom.shop';
export const abs = (to) => (/^https?:/.test(to) ? to : `${DOMAIN}${to}`);
// A department's or a collection's name. A department has one name wherever a visitor reads it (the menu's, short:
// the row of departments, a list's title, the filters, the trail); its longer one is for search engines.
export const sectionLong = (key, lang) => { const s = SECTIONS.find(([k]) => k === key) || COLLECTIONS.find(([k]) => k === key); return s ? (lang === 'ro' ? s[1] : MORE[lang]?.sections[key] || s[2]) : key; };
export const sectionName = (key, lang) => FRAME[lang]?.nav?.[key] || sectionLong(key, lang);
export const navName = sectionName;
// the collection a product belongs to by its design
export const colOf = (p) => itemByKey(p.key)?.col || p.col || '';
export const designOf = (key) => DESIGNS.find((d) => d[0] === key) || null;
export const CRESTS = { ibsb: 'ibsb-crest.png', transilvania: 'house-transilvania.png', muntenia: 'house-muntenia.png', dobrogea: 'house-dobrogea.png' };
// a collection's crest as a small mark beside its name (decoration: the name says it)
export const crest = (col, size = 20) => (CRESTS[col] ? `<img class="crest" src="/assets/img/c-${col}.webp" alt="" width="${size}" height="${size}" loading="lazy">` : '');
// A design's thumbnail: its art on a tile in its collection's ground (a house's tint; navy for the two designs drawn
// for dark cloth). "small" is the little file, for rows of a filter.
const ON_NAVY = new Set(['varsity', 'lost']);
export const art = (design, { small = false } = {}) => { const d = designOf(design), px = small ? 112 : 400; return d ? `<span class="art art-${d[1]}${ON_NAVY.has(design) ? ' on-navy' : ''}"><img src="/assets/img/d-${design}${small ? '-s' : ''}.webp" alt="" width="${px}" height="${px}" loading="lazy"></span>` : ''; };
// A design's label, on a product's picture: the collection's crest, the design's name and, for a house's design, the house
export const tag = (design) => { const d = designOf(design), house = HOUSES.includes(d?.[1]) ? COLLECTIONS.find(([k]) => k === d[1])[2] : ''; return d ? `<span class="tag">${crest(d[1], 16)}<span>${esc(d[2])}</span>${house ? `<i>${esc(house)}</i>` : ''}</span>` : ''; };

export const name = productName;
// the thing itself, without its design ("Unisex Staple T-Shirt")
export const thing = (p, lang) => p.thing?.[lang] || p.thing?.en || productName(p, lang);
// one page's address in every language: { ro: …, en: … }
export const pathsOf = (of) => Object.fromEntries(LANGS.map((l) => [l, of(PATH[l])]));
export const colours = (p) => [...new Set(p.variants.map((v) => v.c))];
// a description's spaces that do not break are kept only between a figure and its unit ("41 cm"): anywhere else they
// would hold a whole line together, past the edge of its column
export const spaced = (text) => String(text).replace(/[\u00a0\u202f\u2009]/g, (space, at, all) => (/\d/.test(all[at - 1] || '') ? '\u00a0' : ' '));
export const picture = (p, colour) => (p.images?.[colour] || p.images?.[''] || Object.values(p.images || {})[0] || [])[0] || '';
// children's sizes are ages ("3-4Y" to "12-14Y"): their span is said as one, "3–14 years"
const ages = (sizes) => { const m = sizes.map((x) => /^(\d+)(?:-(\d+))?([YM])$/.exec(String(x))); return m.length > 1 && m.every(Boolean) && m.every((x) => x[3] === m[0][3]) ? `${m[0][1]}-${m.at(-1)[2] || m.at(-1)[1]}${m[0][3]}` : ''; };
export const sizeSpan = (list, lang) => { const raw = [...new Set(list.map((v) => v.s).filter(Boolean))]; if (ages(raw)) return sizeName(ages(raw), lang); const sizes = raw.map((x) => sizeName(x, lang)); return sizes.length > 1 ? `${sizes[0]}–${sizes.at(-1)}` : sizes[0] && !/^one size$/i.test(sizes[0]) ? sizes[0] : ''; };
export const lowest = (list) => Math.min(...list.map((v) => v.amount));
export const from = (list, lang) => `${new Set(list.map((v) => v.amount)).size > 1 ? `${W[lang].from} ` : ''}${price(lowest(list), lang, list[0].cur)}`;
export const img = (src, alt, cls = 'ph', eager = false) => (src ? `<img class="${cls}" src="${esc(src)}" alt="${esc(alt)}"${eager ? '' : ' loading="lazy"'} width="800" height="800">` : `<span class="${cls} none" aria-hidden="true"></span>`);

// A product's card, as every list shows it: the picture on its panel with a dot for each colour it comes in (a dot
// shows that colour's picture and leads to it), then two lines and the price: the design, with its collection's crest
// and, for a house's design, the house (three houses have a "Settings" of their own); and the thing. The line that
// tells the cards of a list apart comes first, in bold: the design, or the thing where the list shows one design
// ("lead": 'thing'). The picture and the words are one link each to the same page; the words' link is the one a
// keyboard and a screen reader meet.
export function card(p, lang, { eager = false, lead = 'design' } = {}) {
  const t = W[lang], to = PATH[lang].product(p.key), shades = p.shades || [], first = p.variants[0], main = shades.find((x) => x.c === first.c) || shades[0];
  const at = (c) => `${to}${c && shades.length > 1 ? `?c=${colourSlug(c)}` : ''}`, pic = main?.pic || picture(p, first.c);
  const design = p.designName ? `<span class="card-design">${crest(p.col, 18)}<span><b>${esc(p.designName)}</b>${p.house ? ` <i>${esc(p.house)}</i>` : ''}</span></span>` : '';
  return `<article class="card${lead === 'thing' ? ' by-thing' : ''}">
<div class="card-top">
<a class="shot" href="${at(main?.c)}" tabindex="-1" aria-hidden="true" data-card-to>${img(pic, '', 'ph', eager)}</a>
${shades.length > 1 ? `<div class="dots" role="group" aria-label="${t.colours}">${shades.map((x) => `<a class="dot${x === main ? ' on' : ''}" href="${at(x.c)}" title="${esc(colourName(x.c, lang))}" style="--c:${esc(x.cc || '#CCCCCC')}" data-pic="${esc(x.pic)}"><span class="sr">${esc(colourName(x.c, lang))}</span></a>`).join('')}</div>` : ''}
</div>
<a class="card-text" href="${at(main?.c)}" data-card-to>${design}<span class="card-thing">${esc(thing(p, lang))}</span><span class="card-price">${from(p.variants, lang)}</span></a>
</article>`;
}

// the four things a buyer wants to know before paying, each with its pictogram
const TRUST_ICONS = ['<path d="M2 7h11v9H2zM13 10h4l3 3v3h-7"/><circle cx="6" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>', '<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z"/><path d="M4 7.5l8 4.5 8-4.5M12 12v9"/>', '<path d="M9 7L4 12l5 5"/><path d="M4 12h11a5 5 0 0 1 0 10h-2" transform="translate(0 -3)"/>', '<rect x="3" y="5" width="18" height="14" rx="3"/><path d="M3 10h18"/>'];
export const trustOf = (lang, cls) => `<ul class="${cls}" aria-label="${W[lang].trustH}">${W[lang].trust.map(([h, p], n) => `<li><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TRUST_ICONS[n]}</svg><span><b>${h}</b> <span class="rest">${p}</span></span></li>`).join('')}</ul>`;
export const crumbs = (lang, items) => `<nav class="trail" aria-label="${W[lang].where}">${items.map(([label, to]) => (to ? `<a href="${to}">${esc(label)}</a>` : `<span aria-current="page">${esc(label)}</span>`)).join('<span aria-hidden="true">/</span>')}</nav>`;

// ---- what the shop tells search engines
// a text cut at a word, for a description of a line or two
export const clip = (text, max) => { const all = String(text).replace(/\s+/g, ' ').trim(); if (all.length <= max) return all; const cut = all.slice(0, max - 1), at = cut.lastIndexOf(' '); return `${cut.slice(0, at > max * 0.6 ? at : cut.length).replace(/[\s,;:.]+$/, '')}…`; };
// the trail of a page in schema.org's words; the last step, the page itself, has no address
export const trailLd = (items) => ({ '@type': 'BreadcrumbList', itemListElement: items.map(([label, to], n) => ({ '@type': 'ListItem', position: n + 1, name: label, ...(to ? { item: abs(to) } : {}) })) });
export const ldScripts = (things) => (things || []).map((x) => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...x }).replace(/</g, '\\u003c')}</script>\n`).join('');

// The shop's products as Google Merchant Center reads them, for the free listings of the Shopping tab: one entry for
// each variant on sale (a colour and a size), in the language and the currency of the shop that serves it, each with
// its own address (the product's page with that variant chosen, so the price Google finds there is the entry's) and
// with what carrying one piece costs: Google asks for the delivery cost of a product in each country it shows it in.
// The Romanian feed is the one for Romania and tells the cost to Romania; the English one, once the shop delivers to
// the whole Union ("home" false), is the one for the other countries, in euro, and tells the cost to each of them;
// so do the feeds of the four later languages, each for the countries that read its language.
// The countries a language's pages and feed speak for: Romania on the Romanian ones and while the shop delivers at home
// alone, the rest of the Union on the English ones; only those the maker gave a cost for ("nets", euro cents without VAT).
export const sentTo = (lang, home, nets) => COUNTRIES.map(([code]) => code).filter((code) => (lang === 'ro' || home ? code === 'RO' : code !== 'RO') && nets[code] >= 0);
// what sending one piece costs the customer, in cents of the shop's currency: the maker's price with VAT, rounded up to a whole unit
export const sending = (net, cur, rate) => Math.ceil((net * (1 + VAT / 100) * (cur === 'RON' ? rate : 1)) / 100) * 100;
// How long an order takes, in working days: made in 2 to 5, on the road 5 to 20 (the maker's own terms; the same as in Merchant Center)
const DAYS = { made: [2, 5], road: [5, 20] }, RETURN_DAYS = 14;
// For search engines, next to the price: what delivery of one piece costs in each country and how long it takes
// (schema.org's OfferShippingDetails, one for each cost, in the offer's own currency), and the withdrawal the shop's
// terms give: 14 days, sent back by post at the customer's cost. "sent" is { nets, rate, home }.
export function sendingLd(lang, cur, sent) {
  const { nets = {}, rate = 0, home = true } = sent || {}, days = ([min, max]) => ({ '@type': 'QuantitativeValue', minValue: min, maxValue: max, unitCode: 'DAY' });
  const byCost = new Map();
  if (cur === 'EUR' || rate > 0) for (const code of sentTo(lang, home, nets)) { const cents = sending(nets[code], cur, rate); byCost.set(cents, [...(byCost.get(cents) || []), code]); }
  const ships = [...byCost].map(([cents, codes]) => ({ '@type': 'OfferShippingDetails', shippingRate: { '@type': 'MonetaryAmount', value: cents / 100, currency: cur },
    shippingDestination: codes.map((code) => ({ '@type': 'DefinedRegion', addressCountry: code })), deliveryTime: { '@type': 'ShippingDeliveryTime', handlingTime: days(DAYS.made), transitTime: days(DAYS.road) } }));
  return { ...(ships.length ? { shippingDetails: ships } : {}),
    hasMerchantReturnPolicy: { '@type': 'MerchantReturnPolicy', applicableCountry: home ? ['RO'] : COUNTRIES.map(([code]) => code), returnPolicyCategory: 'https://schema.org/MerchantReturnFiniteReturnWindow', merchantReturnDays: RETURN_DAYS,
      returnMethod: 'https://schema.org/ReturnByMail', returnFees: 'https://schema.org/ReturnFeesCustomerResponsibility', merchantReturnLink: `${DOMAIN}${returnsAt(lang)}` } };
}
