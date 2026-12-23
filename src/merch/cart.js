// The cart and the way to payment. The browser keeps the cart (what, which variant, how many) and sends it here:
// the prices are always the shop's own, read from the database, never what the browser says.
import { clean, esc, now, sameSite } from '../admin/util.js';
import { applyCode, codeName, codeOf } from './codes.js';
import { P, isToken, keepsLogo, shown, textLine, textOf } from './personal.js';
import { printful } from './printful.js';
import { VAT } from './range.js';
import { outNow, stockStep } from './stock.js';
import { stripe, stripeMode } from './stripe.js';
import { kept } from './store.js';
import { COUNTRIES, PATH, W, colourName, colourSlug, countryIn, isCountry, langOf, price, productName, sizeName, word } from './words.js';

const MAX_LINES = 20, MAX_EACH = 20;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
// The currency a cart is paid in: lei when it goes to Romania (before a country is chosen, on the Romanian shop), if
// the shop has its prices in lei and the rate they were made at; otherwise euro. Each line gets "a", its unit price.
async function moneyOf(env, state, lines) {
  const wants = state.country ? state.country === 'RO' : state.lang === 'ro', curs = wants && lines.every((l) => l.v.lei > 0 && l.o.every((a) => a.lei > 0)) ? await kept(env, 'curs', null) : null;
  const m = curs?.rate ? { cur: 'RON', rate: curs.rate } : { cur: 'EUR', rate: 0 };
  for (const l of lines) l.a = (m.cur === 'RON' ? l.v.lei : l.v.price) + l.o.reduce((sum, a) => sum + (m.cur === 'RON' ? a.lei : a.price), 0);
  return m;
}
const sized = (v) => (v.s && !/^one size$/i.test(v.s) ? v.s : '');
const detail = (v, lang) => [v.c ? colourName(v.c, lang) : '', sizeName(sized(v), lang)].filter(Boolean).join(', ');

// the prints added to a line, as one word
const sign = (o) => o.map((a) => a.t).join('+');
const added = (l, lang) => l.o.map((a) => (a.said ? a.said[lang] || a.said.en : lang === 'ro' || !a.en ? a.ro : word(a.en, lang)));
// the texts a cart has printed, as one word: what the buyer says was checked before paying
export const textsOf = (lines) => lines.flatMap((l) => l.o.filter((a) => a.text).map((a) => a.t)).join('+');
const textsShown = (lines) => lines.flatMap((l) => l.o.filter((a) => a.text).map((a) => shown(a.text))).join(', ');
// What a browser's cart holds of the shop's products: { lines: [{ p, v, q, o: the prints added }], gone: something was not found }
export function linesOf(items, list) {
  const lines = []; let gone = false;
  for (const item of Array.isArray(items) ? items.slice(0, MAX_LINES) : []) {
    const p = list.find((x) => x.key === item?.k), v = p?.variants.find((x) => x.v === Number(item?.v)), q = Math.min(MAX_EACH, Math.max(1, Math.floor(Number(item?.q)) || 1));
    if (!p || !v) { gone = true; continue; }
    // the prints added: the ones the product offers, in its own order, whatever the browser says
    const asked = Array.isArray(item.o) ? item.o.slice(0, 8).map(String) : [], wanted = new Set(asked), token = asked.find(isToken);
    // a name and a number: where the product takes them, written as the shop reads them; in each place they take
    // the place of the logo a buyer may add there. A text the shop does not print takes the whole line out of the cart.
    const text = token ? textOf(token) : null, own = text ? textLine(p, text) : null;
    if (token && !own) { gone = true; continue; }
    const o = [...(p.adds || []).filter((a) => wanted.has(a.t) && !own?.types.includes(a.t)), ...(own ? [own] : [])];
    // (a text on the chest leaves the product without its logo: the buyer has one added elsewhere, or the line is not sold)
    if (own && !keepsLogo(p.key, own.types, o)) { gone = true; continue; }
    const same = lines.find((l) => l.v === v && sign(l.o) === sign(o));
    if (same) same.q = Math.min(MAX_EACH, same.q + q); else lines.push({ p, v, q, o });
  }
  return { lines, gone };
}
// What Printful asks to carry the cart to a country, as the customer pays it: Printful's price with VAT put on.
// { ok, id, name, net, cents, min, max } or { ok: false, error }
export async function shippingFor(env, lines, country, m = { cur: 'EUR', rate: 0 }) {
  const got = await printful(env, '/shipping/rates', { method: 'POST', body: { recipient: { country_code: country }, items: lines.map((l) => ({ variant_id: l.v.v, quantity: l.q })), currency: 'EUR' } });
  const rates = (got.ok && Array.isArray(got.result) ? got.result : []).filter((r) => (!r.currency || r.currency === 'EUR') && Number(r.rate) >= 0).sort((a, b) => Number(a.rate) - Number(b.rate));
  if (!rates.length) return { ok: false, error: got.error || 'Printful nu a dat niciun preț de transport în EUR.' };
  const net = Math.round(Number(rates[0].rate) * 100);
  return { ok: true, id: clean(rates[0].id, 40), name: clean(rates[0].name, 120), net, cents: Math.round(net * (1 + VAT / 100) * (m.cur === 'RON' ? m.rate : 1)), min: Number(rates[0].minDeliveryDays) || 0, max: Number(rates[0].maxDeliveryDays) || 0 };
}

// "code" is the discount code the cart names, if the shop has it: the lines come with their reduced prices ("a") and
// the ones before it ("was")
function cartHtml(lang, lines, state, shipping, gone, m, home, code = null) {
  const t = W[lang], path = PATH[lang], off = lines.reduce((sum, l) => sum + ((l.was ?? l.a) - l.a) * l.q, 0);
  if (!lines.length) return `${gone ? `<p class="msg">${t.gone}</p>` : ''}<p class="shop-lead">${t.empty}</p><p><a class="btn" href="${path.all}">${t.emptyGo}</a></p>`;
  const goods = lines.reduce((sum, l) => sum + l.a * l.q, 0), ready = shipping?.ok, cur = m.cur, texts = textsOf(lines);
  const line = (l) => { const name = productName(l.p, lang), src = (l.p.images?.[l.v.c] || l.p.images?.[''] || [])[0];
    return `<li data-line="${esc(l.p.key)}:${l.v.v}${l.o.length ? `:${esc(sign(l.o))}` : ''}">${src ? `<img class="ph" src="${esc(src)}" alt="" width="200" height="200">` : '<span class="ph none" aria-hidden="true"></span>'}
<div class="what"><a href="${path.product(l.p.key)}${l.v.c ? `?c=${colourSlug(l.v.c)}` : ''}">${esc(name)}</a><span>${esc(detail(l.v, lang))}</span>${added(l, lang).map((x) => `<span>+ ${esc(x)}</span>`).join('')}<button type="button" class="u" data-remove aria-label="${esc(t.removeOf(name))}">${t.remove}</button></div>
<div class="qty"><button type="button" data-step="-1" aria-label="${t.less}">−</button><input type="text" inputmode="numeric" value="${l.q}" maxlength="2" data-qty aria-label="${esc(t.qtyOf(name))}"><button type="button" data-step="1" aria-label="${t.more}">+</button></div>
<strong>${l.was > l.a ? `<s>${price(l.was * l.q, lang, cur)}</s> ` : ''}${price(l.a * l.q, lang, cur)}</strong></li>`; };
  return `${gone ? `<p class="msg">${t.gone}</p>` : ''}<div class="cart-cols">
<div class="cart-lines">
<ul>
${lines.map(line).join('\n')}
</ul>
<a class="u" href="${path.all}">${t.keep}</a>
</div>
<aside class="cart-sum" aria-label="${t.summary}">
<h2>${t.summary}</h2>
<label>${t.country}<select data-country>${home ? '' : `<option value="">${t.choose}</option>`}${COUNTRIES.filter(([code]) => !home || code === 'RO').map(([code]) => [code, countryIn(code, lang)]).sort((a, b) => a[1].localeCompare(b[1], lang)).map(([code, said]) => `<option value="${code}"${code === state.country ? ' selected' : ''}>${said}</option>`).join('')}</select></label>${home ? `
<p class="s">${t.onlyHome}</p>` : ''}
<dl>
<div><dt>${t.products}</dt><dd>${price(goods + off, lang, cur)}</dd></div>${code ? `
<div class="off"><dt>${t.codeRow}<span>${esc(code.code)}</span></dt><dd>${off ? `−${price(off, lang, cur)}` : price(0, lang, cur)}</dd></div>` : ''}
<div><dt>${t.shipping}${ready && t.days(shipping.min, shipping.max) ? `<span>${t.days(shipping.min, shipping.max)}</span>` : ''}</dt><dd>${ready ? price(shipping.cents, lang, cur) : `<span class="g">${t.byCountry}</span>`}</dd></div>
<div class="tot"><dt>${t.total}<span>${t.vatIn}</span></dt><dd><strong>${price(goods + (ready ? shipping.cents : 0), lang, cur)}</strong></dd></div>
</dl>
${shipping && !shipping.ok ? `<p class="msg">${t.noShip}</p>` : ''}
${code ? `<p class="code-on">${t.codeOn(esc(code.code))}${off ? '' : ` ${t.codeNone}`} <button type="button" class="u" data-code-off>${t.codeOff}</button></p>`
    : `<div class="code"><label for="cod-reducere">${t.code}</label><div class="code-row"><input type="text" id="cod-reducere" data-code value="${esc(state.code)}" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false"><button type="button" class="btn ghost small" data-code-go>${t.codeGo}</button></div>${state.code ? `<p class="msg">${t.codeBad}</p>` : ''}</div>`}
${texts ? `<label class="check sure"><input type="checkbox" data-sure="${esc(texts)}"${state.sure === texts ? ' checked' : ''}><span>${esc(P[lang].sure(textsShown(lines)))}</span></label>` : ''}
<label class="check"><input type="checkbox" data-firm${state.firm ? ' checked' : ''}><span>${t.firm}</span></label>
<div class="firm"${state.firm ? '' : ' hidden'}><label>${t.firmName}<input type="text" data-firma value="${esc(state.firma)}" maxlength="120" autocomplete="organization"></label><label>${t.firmCode}<input type="text" data-cui value="${esc(state.cui)}" maxlength="20"></label></div>
<button class="btn big" type="button" data-pay${ready ? '' : ' disabled'}>${t.pay}</button>
<p class="msg" data-msg role="status"></p>
<p class="s">${t.payNote}</p>
<p class="s">${t.legalNote}</p>${texts ? `
<p class="s">${esc(P[lang].noReturn)}</p>` : ''}
</aside>
</div>
<div class="buybar pay"><p><small>${t.total}</small><strong class="display">${price(goods + (ready ? shipping.cents : 0), lang, cur)}</strong></p><button class="btn" type="button" data-pay${ready ? '' : ' disabled'}>${t.pay}</button></div>`;
}

async function asked(request) {
  if (!sameSite(request)) return null;
  try { const raw = await request.text(); if (raw.length > 6000) return null; const data = JSON.parse(raw); return data && typeof data === 'object' ? data : null; } catch { return null; }
}
const stateOf = (data, home) => ({ lang: langOf(data.lang), country: home ? 'RO' : isCountry(data.country) ? data.country : '', code: codeName(data.code), firm: Boolean(data.firm), firma: clean(data.firma, 120), cui: clean(data.cui, 20).toUpperCase().replace(/[^A-Z0-9]/g, ''), sure: typeof data.sure === 'string' ? data.sure.slice(0, 1200) : '' });

// POST /api/merch/cos: the cart as the page shows it, with the shop's prices and the transport to the chosen country
export async function cartApi(request, env, list, home = false) {
  const data = await asked(request);
  if (!data) return json(400, { ok: false });
  const state = stateOf(data, home), { lines, gone } = linesOf(data.items, list);
  const m = await moneyOf(env, state, lines), shipping = lines.length && state.country ? await shippingFor(env, lines, state.country, m) : null;
  // a discount code lowers the products' prices, never the transport
  const code = state.code ? await codeOf(env, state.code) : null;
  applyCode(lines, m, code);
  return json(200, { ok: true, html: cartHtml(state.lang, lines, state, shipping, gone, m, home, code), count: lines.reduce((sum, l) => sum + l.q, 0), items: lines.map((l) => ({ k: l.p.key, v: l.v.v, q: l.q, ...(l.o.length ? { o: l.o.map((a) => a.t) } : {}) })) });
}

// POST /api/merch/plata: keeps the order as begun and opens Stripe's payment page for it. { ok, url } or { ok: false, error }
export async function payApi(request, env, list, home = false) {
  const data = await asked(request);
  if (!data) return json(400, { ok: false });
  const state = stateOf(data, home), t = W[state.lang], { lines, gone } = linesOf(data.items, list);
  if (!lines.length || gone) return json(200, { ok: false, error: t.gone, again: true });
  if (!state.country) return json(200, { ok: false, error: t.needCountry });
  if (state.firm && (state.firma.length < 2 || state.cui.length < 2)) return json(200, { ok: false, error: t.needFirm });
  // a text to print is paid for only after the buyer has ticked that it is written right and that it is not taken back
  if (textsOf(lines) && state.sure !== textsOf(lines)) return json(200, { ok: false, error: P[state.lang].needSure });
  if (!stripeMode(env)) return json(200, { ok: false, error: t.payFail });
  // the stock of the cart's products is asked once more now: what ran out in the last hours is not sold. If the answer
  // does not come in a few seconds the payment goes on with the stock last known.
  const made = [...new Set(lines.map((l) => l.p.pf).filter(Boolean))];
  if (made.length) {
    await stockStep(env, made, 6000).catch(() => null);
    const out = await outNow(env);
    if (lines.some((l) => out[l.p.pf]?.has(l.v.v))) return json(200, { ok: false, error: t.gone, again: true });
  }
  const m = await moneyOf(env, state, lines), shipping = await shippingFor(env, lines, state.country, m);
  if (!shipping.ok) return json(200, { ok: false, error: t.noShip });
  // the code is read again now: one that ended since the cart was shown is said, not charged in silence at the full price
  const code = state.code ? await codeOf(env, state.code) : null;
  if (state.code && !code) return json(200, { ok: false, error: t.codeBad, again: true });
  applyCode(lines, m, code);
  const goods = lines.reduce((sum, l) => sum + l.a * l.q, 0), origin = new URL(request.url).origin, currency = m.cur.toLowerCase();
  const order = { lang: state.lang, country: state.country, currency: m.cur, ...(m.rate ? { rate: m.rate } : {}), mode: stripeMode(env), firm: state.firm ? { name: state.firma, code: state.cui } : null, ...(code ? { code } : {}),
    lines: lines.map((l) => ({ key: l.p.key, name: productName(l.p, state.lang), ro: l.p.ro, v: l.v.v, sv: l.v.sv || 0, c: l.v.c, s: l.v.s, q: l.q, price: l.a, ...(l.was > l.a ? { was: l.was } : {}), ...(l.o.length ? { o: l.o.map((a) => a.t), on: added(l, state.lang), onRo: added(l, 'ro') } : {}), ...(l.o.some((a) => a.text) ? { text: l.o.find((a) => a.text).text } : {}) })), ...(textsOf(lines) ? { sure: now() } : {}), shipping: { id: shipping.id, name: shipping.name, net: shipping.net, cents: shipping.cents } };
  const id = (await env.DB.prepare(`INSERT INTO merch_orders (at, status, country, total, data) VALUES (?, 'inceputa', ?, ?, ?) RETURNING id`).bind(now(), state.country, goods + shipping.cents, JSON.stringify(order)).first('id'));
  const session = await stripe(env, '/checkout/sessions', { mode: 'payment', locale: state.lang, client_reference_id: `M-${id}`, metadata: { order: id },
    success_url: `${origin}${PATH[state.lang].thanks}?s={CHECKOUT_SESSION_ID}`, cancel_url: `${origin}${PATH[state.lang].cart}`,
    line_items: lines.map((l) => { const src = (l.p.images?.[l.v.c] || l.p.images?.[''] || [])[0];
      return { quantity: l.q, price_data: { currency, unit_amount: l.a, product_data: { name: [productName(l.p, state.lang), detail(l.v, state.lang), ...added(l, state.lang).map((x) => `+ ${x}`)].filter(Boolean).join(', '), ...(src ? { images: [new URL(src, origin).href] } : {}) } } }; }),
    shipping_address_collection: { allowed_countries: [state.country] }, phone_number_collection: { enabled: true }, billing_address_collection: state.firm ? 'required' : 'auto',
    shipping_options: [{ shipping_rate_data: { type: 'fixed_amount', display_name: t.shipping, fixed_amount: { amount: shipping.cents, currency } } }] });
  if (!session.ok || !session.data.url) { await env.DB.prepare(`UPDATE merch_orders SET status = 'neinceputa' WHERE id = ?`).bind(id).run(); return json(200, { ok: false, error: t.payFail }); }
  await env.DB.prepare(`UPDATE merch_orders SET session = ? WHERE id = ?`).bind(clean(session.data.id, 120), id).run();
  return json(200, { ok: true, url: session.data.url });
}
