// A product's page: its pictures, the choices (colour, design, size), the price, and what a buyer wants to know.
import { esc } from '../admin/util.js';
import { icon } from '../brand.js';
import { FONT_KEYS, fontName, sampleOf } from './draw.js';
import { NAME_MAX, NUMBER_MAX, P, ownLogoElsewhere, textPlaces } from './personal.js';
import { darkOn, itemByKey, setOf } from './range.js';
import { COLLECTIONS, MORE, PATH, W, colourName, colourSlug, logoIn, measureIn, price, sizeName, word } from './words.js';
import { DOMAIN, abs, card, clip, colOf, colours, crumbs, from, img, lowest, name, pathsOf, sectionName, sendingLd, spaced, trailLd, trustOf } from './parts.js';

// a product's description and details in a language; a later language shows the English ones until its own are written
const aboutOf = (p, lang) => p.about?.[lang] || (lang === 'ro' ? null : p.about?.en) || [];
const specsOf = (p, lang) => p.specs?.[lang] || (lang === 'ro' ? null : p.specs?.en) || [];
// the sentence a product's page says about its logo
export const logoSaid = (p, lang) => (p.logo ? W[lang].aboutP(logoIn(p.logo, lang)) : '');
// a print the buyer may add, and what a product is chosen by ("Shape" for the patch), by name
const addName = (a, lang) => (lang === 'ro' || !a.en ? a.ro : word(a.en, lang));
const pickName = (p, lang) => (p.pick ? (lang === 'ro' ? p.pick[0] : word(p.pick[1], lang)) : '');
// Products the range ties into one ("set") offer each other on their pages
const choicesOf = (key) => setOf(key);
// A product's size guide: a table of the body's measures and one of the product's, a row for each size sold
export const WORN = new Set(['tricouri', 'hanorace', 'jachete', 'pantaloni', 'sepci', 'copii']);
function guideOf(p, lang) {
  const t = W[lang], worn = WORN.has(p.section), sizes = [...new Set(p.variants.map((v) => v.s))], said = (label) => measureIn(label, lang);
  const table = (title, rows) => (rows?.length ? `<h3>${title}</h3><div class="scroll"><table class="sizes-t"><thead><tr><th>${t.size}</th>${rows.map(([label]) => `<th>${esc(said(label))}</th>`).join('')}</tr></thead><tbody>
${sizes.filter((s) => rows.some(([, by]) => by[s])).map((s) => `<tr><th>${esc(sizeName(s, lang))}</th>${rows.map(([, by]) => `<td>${esc(by[s] || '')}</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div>` : '');
  return p.guide ? `${worn && p.guide.body?.length ? `<p>${t.guideHow}</p>` : ''}${table(t.guideBody, p.guide.body)}${table(worn ? t.guideItem : t.dimsItem, p.guide.item)}` : '';
}
export function productPage(lang, list, p, params, sent) {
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
  const others = list.filter((x) => x.key !== p.key && x.section !== p.section).filter((x, n, arr) => arr.findIndex((y) => y.section === x.section) === n).slice(0, 4);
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
<div class="grid four">
${others.map((x) => card(x, lang)).join('\n')}
</div>
</section>` : ''}` };
}
