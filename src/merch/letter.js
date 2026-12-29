// The e-mails a customer gets: one once the order is paid, one when a parcel leaves. Their words, and the same words
// dressed in the brand's colours.
// E-mail programs know little, so the dressed one is made of tables, with the styles written on each tag, the fonts a
// reader's device already has, and pictures called by their full address (the logo is a picture, assets/img/mail-tcustom.png).
import { esc } from '../admin/util.js';
import { lookPictures, parseKey } from './sold.js';
import { P } from './personal.js';
import { MORE, SELLER, colourName, countryIn, langOf, price, sizeName } from './words.js';

// navy, the gold of the stripe, cream paper, slate for small print
const INK = '#14213D', LIME = '#E0BC62', PAPER = '#F6F1E7', SOFT = '#4B546B', LINE = '#DDD6C5', PALE = '#D9D5CA', BRICK = '#B23817';
const SANS = 'Arial,Helvetica,sans-serif', HEAVY = "Georgia,'Times New Roman',serif";
const SITE = 'https://tcustom.shop';

export const countryName = countryIn;
// an order with a name or a number printed on a product: the note that such a product is not taken back
const own = (order, lang) => (order.lines.some((l) => l.text) ? [P[lang].mail] : []);
// what tells one piece of a product from another: its colour and its size
export const what = (l, lang) => [l.c ? colourName(l.c, lang) : '', l.s && !/^one size$/i.test(l.s) ? sizeName(l.s, lang) : ''].filter(Boolean).join(', ');
// the prints the buyer added to a line, by name
export const plus = (l, lang) => (lang === 'ro' ? l.onRo || l.on : l.on) || [];
// a line by its name in Romanian or in the buyer's language ("name" is kept in the language the order was made in) with what tells it apart: "Tricou, Negru, M, + Logo mare pe spate"
export const withAdds = (l, lang) => [lang === 'ro' ? l.ro || l.name : l.name, what(l, lang), ...plus(l, lang).map((x) => `+ ${x}`)].filter(Boolean).join(', ');
const dayOf = (iso, lang) => { try { return new Intl.DateTimeFormat(lang === 'ro' ? 'ro-RO' : MORE[lang]?.locale || 'en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Bucharest' }).format(new Date(iso)); } catch { return ''; } };

const T = {
  ro: { subject: (id) => `Comanda ta Tcustom M-${id} a fost primită`, hello: (n) => `Bună, ${n},`, thanks: 'Îți mulțumim pentru comandă. Am primit plata, iar produsele tale intră în lucru.', test: 'Aceasta este o comandă de test: nu s-au luat bani.',
    order: (id) => `Comanda M-${id}`, code: (c) => `Reducere, cod ${c}`, shipping: 'Livrare', total: 'Total plătit', vat: 'TVA inclus', to: 'Livrare la', track: 'Când pleacă pachetul, primești pe e-mail numărul de urmărire.', bill: ['Factura îți vine pe e-mail.', 'Factura este atașată.'],
    back: 'Ai 14 zile de la primire ca să te retragi din contract, fără să spui de ce:', backAt: `${SITE}/ro/magazin/retragere`, backMore: 'Condițiile sunt la', backMoreAt: `${SITE}/ro/retur/`,
    ask: 'Pentru orice întrebare, răspunde la acest e-mail.', sign: 'Tcustom',
    title: 'Comanda ta e în lucru.', lead: (n) => `Îți mulțumim, ${n}. Am primit plata, iar produsele tale intră în lucru.`, pre: (id) => `Am primit plata. Comanda M-${id} intră în lucru.`, testBox: 'Comandă de test: nu s-au luat bani.',
    bought: 'Ce ai comandat', pieces: (q) => `${q} buc.`, where: 'Livrăm la', next: 'Ce urmează', made: 'Facem produsele la comandă, special pentru tine.', billAt: ['Factura îți vine pe e-mail.', 'Factura este atașată la acest e-mail.'],
    give: (sum, cause) => `Din această comandă, ${sum} merg la: ${cause}.`, closeH: 'Fiecare produs dă ceva înapoi.', wear: 'Din prețul fiecărui produs, 10% merg la școală sau la cauza pe care ai ales-o în coș.', follow: 'Intră în magazin', at: '/ro/magazin',
    askLong: 'Ai o întrebare despre comandă? Răspunde la acest e-mail.', firm: 'Tcustom, merch pentru zilele fără uniformă.' },
  en: { subject: (id) => `Your Tcustom order M-${id} was received`, hello: (n) => `Hello ${n},`, thanks: 'Thank you for your order. We received the payment and your products go into production.', test: 'This is a test order: no money was taken.',
    order: (id) => `Order M-${id}`, code: (c) => `Discount, code ${c}`, shipping: 'Delivery', total: 'Total paid', vat: 'VAT included', to: 'Delivery to', track: 'When the parcel leaves, you get the tracking number by e-mail.', bill: ['Your invoice follows by e-mail.', 'Your invoice is attached.'],
    back: 'You have 14 days from receiving the products to withdraw from the contract, without giving a reason:', backAt: `${SITE}/shop/withdrawal`, backMore: 'The conditions are at', backMoreAt: `${SITE}/returns/`,
    ask: 'For any question, just reply to this e-mail.', sign: 'Tcustom',
    title: 'Your order is in production.', lead: (n) => `Thank you, ${n}. We received the payment and your products go into production.`, pre: (id) => `We received the payment. Order M-${id} goes into production.`, testBox: 'Test order: no money was taken.',
    bought: 'What you ordered', pieces: (q) => `${q} pc.`, where: 'We deliver to', next: 'What happens next', made: 'We make your products to order, just for you.', billAt: ['Your invoice follows by e-mail.', 'Your invoice is attached to this e-mail.'],
    give: (sum, cause) => `From this order, ${sum} goes to: ${cause}.`, closeH: 'Every product gives something back.', wear: '10% of the price of every product goes to the school or to the cause you chose in the basket.', follow: 'Visit the shop', at: '/shop',
    askLong: 'A question about your order? Just reply to this e-mail.', firm: 'Tcustom, merch for non-uniform days.' },
};
// the four later languages: their own words (lang/); the withdrawal page and the conditions they point to are the English ones
for (const [l, m] of Object.entries(MORE)) T[l] = { ...T.en, ...m.mail };

// ---- the pieces of a dressed e-mail
const title = (text) => `<tr><td style="padding:34px 32px 14px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td bgcolor="${LIME}" width="6" style="background:${LIME};width:6px;border-radius:3px;font-size:0;line-height:0">&nbsp;</td>
<td style="padding:2px 0 2px 12px;font-family:${HEAVY};font-size:20px;line-height:1.15;font-weight:bold;color:${INK}">${esc(text)}</td></tr></table></td></tr>`;

// The frame every e-mail of the shop wears: the logo and a headline on navy, a brick band, the message, the shop's
// closing words on navy, the seller's details. "rows" are table rows; "contact" is the address customers write to.
export function dress(origin, lang, { pre, headline, lead, chip, date, rows, contact = '' }) {
  const t = T[lang];
  return `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light only"><meta name="supported-color-schemes" content="light only"><title>${esc(headline)}</title></head>
<body style="margin:0;padding:0;background:${PAPER}">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;color:${PAPER};font-size:1px;line-height:1px">${esc(pre)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAPER}" style="background:${PAPER}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="width:100%;max-width:600px;background:#ffffff;border-radius:8px;overflow:hidden;border-collapse:separate">
<tr><td bgcolor="${INK}" style="background:${INK};padding:30px 32px 0;border-radius:8px 8px 0 0"><a href="${SITE}/" style="text-decoration:none"><img src="${esc(origin)}/assets/img/mail-tcustom.png" width="220" height="50" alt="Tcustom" style="display:block;border:0"></a></td></tr>
<tr><td bgcolor="${INK}" style="background:${INK};padding:40px 32px 0;font-family:${HEAVY};font-size:38px;line-height:1.05;font-weight:bold;letter-spacing:-0.5px;color:#ffffff">${esc(headline)}</td></tr>
<tr><td bgcolor="${INK}" style="background:${INK};padding:16px 32px 0;font-family:${SANS};font-size:16px;line-height:1.55;color:${PALE}">${esc(lead)}</td></tr>
<tr><td bgcolor="${INK}" style="background:${INK};padding:24px 32px 32px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td bgcolor="${LIME}" style="background:${LIME};padding:9px 14px;border-radius:4px;font-family:${SANS};font-size:14px;line-height:1;font-weight:bold;color:${INK};white-space:nowrap">${esc(chip)}</td>
<td style="padding:0 0 0 14px;font-family:${SANS};font-size:14px;line-height:1.2;color:#ffffff">${esc(date)}</td></tr></table></td></tr>
<tr><td bgcolor="${BRICK}" height="8" style="background:${BRICK};height:8px;font-size:0;line-height:0">&nbsp;</td></tr>
${rows}
<tr><td height="38" style="height:38px;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td bgcolor="${INK}" style="background:${INK};padding:38px 32px 36px;border-radius:0 0 8px 8px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${LIME}" width="56" height="4" style="background:${LIME};width:56px;height:4px;font-size:0;line-height:0">&nbsp;</td></tr></table>
<p style="margin:20px 0 0;font-family:${HEAVY};font-size:26px;line-height:1.18;font-weight:bold;letter-spacing:-0.3px;color:#ffffff">${esc(t.closeH)}</p>
<p style="margin:16px 0 0;font-family:${SANS};font-size:15px;line-height:1.55;color:${PALE}">${esc(t.wear)}</p>
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:22px"><tr>
<td bgcolor="${LIME}" style="background:${LIME};border-radius:4px"><a href="${SITE}${t.at}" style="display:block;padding:14px 24px;border-radius:4px;font-family:${SANS};font-size:14px;line-height:1;font-weight:bold;color:${INK};text-decoration:none">${esc(t.follow)}</a></td>
<td style="padding:0 0 0 18px;font-family:${SANS};font-size:14px;line-height:1"><a href="${SITE}${t.at}" style="color:#ffffff;text-decoration:underline">tcustom.shop</a></td></tr></table>
</td></tr>
</table>
<table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px">
<tr><td bgcolor="${PAPER}" style="background:${PAPER};padding:26px 32px 8px;font-family:${SANS};font-size:14px;line-height:1.55;color:${INK}">${esc(t.askLong)}</td></tr>
<tr><td bgcolor="${PAPER}" style="background:${PAPER};padding:0 32px 30px;font-family:${SANS};font-size:12px;line-height:1.6;color:${SOFT}">${esc(t.firm)}<br>${esc([SELLER.name, ...SELLER[lang === 'ro' ? 'ro' : 'en']].join(', '))}${contact ? `<br><a href="mailto:${esc(contact)}" style="color:${SOFT}">${esc(contact)}</a>` : ''}</td></tr>
</table>
</td></tr></table>
</body></html>`;
}

// The e-mail of a paid order: { subject, text, html }. "pictures" holds, for each line of the order, the full address
// of the product's picture, or nothing.
export function letter(id, order, origin = SITE, pictures = [], contact = '') {
  const lang = langOf(order.lang), t = T[lang], cur = order.currency, c = order.customer, to = c.to, test = order.mode !== 'live';
  const goods = order.lines.reduce((sum, l) => sum + l.price * l.q, 0), total = price(goods + order.shipping.cents, lang, cur), invoice = order.invoice?.number && !order.invoice.draft ? 1 : 0;
  // a discount code: the lines carry the reduced prices; what it took off is said once, above the transport
  const off = order.code ? order.lines.reduce((sum, l) => sum + ((l.was || l.price) - l.price) * l.q, 0) : 0, offSaid = off > 0 ? `−${price(off, lang, cur)}` : '';
  const place = [to.line1, to.line2, `${to.zip} ${to.city}`, countryName(to.country, lang)].filter(Boolean);
  const text = [t.hello(c.name), '', t.thanks, ...(test ? ['', t.test] : []), '', t.order(id),
    ...order.lines.map((l) => { const about = [what(l, lang), ...(l.on || []).map((x) => `+ ${x}`)].filter(Boolean).join(', '); return `- ${l.q} × ${l.name}${about ? ` (${about})` : ''}: ${price(l.price * l.q, lang, cur)}`; }),
    ...(offSaid ? [`${t.code(order.code.code)}: ${offSaid}`] : []), `${t.shipping}: ${price(order.shipping.cents, lang, cur)}`, `${t.total}: ${total} (${t.vat})`, '', `${t.to}: ${[c.name, ...place].join(', ')}`, t.track, t.bill[invoice], '', `${t.back} ${t.backAt}`, `${t.backMore} ${t.backMoreAt}`, ...own(order, lang), '', t.ask, '', t.sign].join('\n');

  const cell = `border-top:1px solid ${LINE};font-family:${SANS};color:${INK}`, small = `font-weight:normal;font-size:13px;line-height:1.5;color:${SOFT}`;
  const bought = order.lines.map((l, n) => `<tr>
<td width="88" valign="top" style="padding:14px 0;${cell}">${pictures[n] ? `<img src="${esc(pictures[n])}" width="88" alt="" style="display:block;border:0;border-radius:12px;width:88px;height:auto;background:#f3f3ef">` : `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f3f3ef" width="88" height="88" style="background:#f3f3ef;width:88px;height:88px;border-radius:12px;font-size:0;line-height:0">&nbsp;</td></tr></table>`}</td>
<td valign="top" style="padding:14px 12px 14px 16px;${cell};font-size:16px;line-height:1.3;font-weight:bold">${esc(l.name)}${what(l, lang) ? `<br><span style="${small}">${esc(what(l, lang))}</span>` : ''}${(l.on || []).map((x) => `<br><span style="${small}">+ ${esc(x)}</span>`).join('')}<br><span style="${small}">${esc(t.pieces(l.q))}</span></td>
<td valign="top" align="right" style="padding:14px 0;${cell};font-size:16px;line-height:1.3;font-weight:bold;white-space:nowrap">${esc(price(l.price * l.q, lang, cur))}</td></tr>`).join('\n');
  const step = (n, words) => `<tr><td valign="top" width="28" style="padding:0 0 12px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="${INK}" width="28" height="28" align="center" style="background:${INK};width:28px;height:28px;border-radius:14px;font-family:${SANS};font-size:14px;line-height:28px;font-weight:bold;color:#ffffff">${n}</td></tr></table></td>
<td valign="top" style="padding:4px 0 12px 14px;font-family:${SANS};font-size:15px;line-height:1.5;color:${INK}">${esc(words)}</td></tr>`;
  const rows = `${test ? `<tr><td style="padding:24px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border:2px solid ${INK};padding:11px 14px;font-family:${SANS};font-size:14px;line-height:1.4;font-weight:bold;color:${INK}">${esc(t.testBox)}</td></tr></table></td></tr>` : ''}
${title(t.bought)}
<tr><td style="padding:0 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${bought}
</table></td></tr>
<tr><td style="padding:0 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-top:2px solid ${INK}">
${offSaid ? `<tr><td style="padding:14px 0 0;font-family:${SANS};font-size:14px;line-height:1.4;color:${SOFT}">${esc(t.code(order.code.code))}</td><td align="right" style="padding:14px 0 0;font-family:${SANS};font-size:14px;line-height:1.4;color:${INK};white-space:nowrap">${esc(offSaid)}</td></tr>
` : ''}<tr><td style="padding:${offSaid ? 6 : 14}px 0 0;font-family:${SANS};font-size:14px;line-height:1.4;color:${SOFT}">${esc(t.shipping)}</td><td align="right" style="padding:${offSaid ? 6 : 14}px 0 0;font-family:${SANS};font-size:14px;line-height:1.4;color:${INK};white-space:nowrap">${esc(price(order.shipping.cents, lang, cur))}</td></tr>
<tr><td valign="bottom" style="padding:12px 0 0;font-family:${SANS};font-size:16px;line-height:1.3;font-weight:bold;color:${INK}">${esc(t.total)}<br><span style="${small}">${esc(t.vat)}</span></td>
<td valign="bottom" align="right" style="padding:12px 0 0;font-family:${HEAVY};font-size:28px;line-height:1.1;font-weight:bold;color:${INK};white-space:nowrap">${esc(total)}</td></tr>
</table></td></tr>
${title(t.where)}
<tr><td style="padding:0 32px;font-family:${SANS};font-size:15px;line-height:1.6;color:${INK}"><b>${esc(c.name)}</b><br>${place.map(esc).join('<br>')}</td></tr>
${title(t.next)}
<tr><td style="padding:2px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
${step(1, t.made)}
${step(2, t.track)}
${step(3, t.billAt[invoice])}
</table></td></tr>
<tr><td style="padding:14px 32px 0;font-family:${SANS};font-size:13px;line-height:1.6;color:${SOFT}">${esc(t.back)} <a href="${t.backAt}" style="color:${INK}">${t.backAt.replace('https://', '')}</a>. ${esc(t.backMore)} <a href="${t.backMoreAt}" style="color:${INK}">${t.backMoreAt.replace('https://', '')}</a>.${own(order, lang).map((x) => ` ${esc(x)}`).join('')}</td></tr>`;
  const html = dress(origin, lang, { pre: t.pre(id), headline: t.title, lead: t.lead(c.name), chip: t.order(id), date: dayOf(order.paid?.at, lang), rows, contact });
  return { subject: `${test ? '[TEST] ' : ''}${t.subject(id)}`, text, html };
}

// ---- the e-mail of a parcel that left
const S = {
  ro: { subject: (id) => `Comanda ta Tcustom M-${id} a plecat spre tine`, pre: (id, nr) => `Pachetul comenzii M-${id} este la curier.${nr ? ` Număr de urmărire: ${nr}.` : ''}`,
    title: 'Comanda ta a plecat.', lead: (n) => `${n}, am predat pachetul curierului. Îl poți urmări până la ușa ta.`, leadAgain: (n) => `${n}, am trimis un pachet nou pentru comanda ta. Îl poți urmări până la ușa ta.`,
    said: (id) => `Comanda ta M-${id} a plecat: am predat pachetul curierului.`, saidAgain: (id) => `Am trimis un pachet nou pentru comanda ta M-${id}.`,
    track: 'Urmărește pachetul', number: 'Număr de urmărire', carrier: 'Curier', see: 'Vezi unde este pachetul', slow: 'Curierul poate arăta primele date abia după câteva ore.',
    inside: 'Ce este în pachet', part: 'Restul comenzii pleacă într-un alt pachet. Primești câte un e-mail pentru fiecare.', last: 'Cu acest pachet, comanda ta este completă.' },
  en: { subject: (id) => `Your Tcustom order M-${id} is on its way`, pre: (id, nr) => `The parcel of order M-${id} is with the courier.${nr ? ` Tracking number: ${nr}.` : ''}`,
    title: 'Your order is on its way.', lead: (n) => `${n}, we handed your parcel to the courier. You can follow it to your door.`, leadAgain: (n) => `${n}, we sent a new parcel for your order. You can follow it to your door.`,
    said: (id) => `Your order M-${id} is on its way: we handed the parcel to the courier.`, saidAgain: (id) => `We sent a new parcel for your order M-${id}.`,
    track: 'Follow your parcel', number: 'Tracking number', carrier: 'Courier', see: 'See where your parcel is', slow: 'The courier may need a few hours before it shows the first details.',
    inside: 'What is in the parcel', part: 'The rest of your order leaves in another parcel. You get an e-mail for each one.', last: 'With this parcel, your order is complete.' },
};
// the four later languages say the parcel's e-mail in their own words (lang/)
for (const [l, m] of Object.entries(MORE)) S[l] = { ...S.en, ...m.sent };
// The customer never reads the maker's name: a carrier, a number or a link that carries it is left out
const ours = (x) => (/printful/i.test(String(x || '')) ? '' : String(x || ''));

// The e-mail that tells a customer the parcel left, in the same dress as the order's: { subject, text, html }.
// "ship" is what the maker said of the parcel: { carrier, service, number, url, date, again, lines: [[line of the order, pieces]] };
// without "lines" the parcel is taken to hold the whole order. "pictures" is as in letter().
export function shipLetter(id, order, ship, origin = SITE, pictures = [], contact = '') {
  const lang = langOf(order.lang), t = T[lang], s = S[lang], c = order.customer, to = c.to, test = order.mode !== 'live';
  const packed = (ship.lines || []).map(([n, q]) => [order.lines[n], q, pictures[n]]).filter(([l, q]) => l && q > 0);
  const inside = packed.length ? packed : order.lines.map((l, n) => [l, l.q, pictures[n]]);
  // a parcel with a part of the order: the e-mail says whether more follows, counting the parcels that left before it
  const pieces = order.lines.reduce((sum, l) => sum + l.q, 0), parcels = order.ships?.some((x) => x.id === ship.id) ? order.ships : [ship];
  const left = parcels.some((x) => !x.lines?.length) ? pieces : parcels.reduce((sum, x) => sum + x.lines.reduce((n, [, q]) => n + q, 0), 0);
  const some = packed.length > 0 && packed.reduce((sum, [, q]) => sum + q, 0) < pieces, more = some ? (left < pieces ? s.part : s.last) : '';
  const by = ours(ship.service) || ours(ship.carrier), number = ours(ship.number), link = /^https:\/\//.test(ship.url || '') ? ours(ship.url) : '';
  const place = [to.line1, to.line2, `${to.zip} ${to.city}`, countryName(to.country, lang)].filter(Boolean);
  const text = [t.hello(c.name), '', ship.again ? s.saidAgain(id) : s.said(id), ...(test ? ['', t.test] : []), '',
    ...(by ? [`${s.carrier}: ${by}`] : []), ...(number ? [`${s.number}: ${number}`] : []), ...(link ? [`${s.see}: ${link}`] : []), ...(number || link ? [s.slow] : []), '',
    s.inside, ...inside.map(([l, q]) => { const about = [what(l, lang), ...plus(l, lang).map((x) => `+ ${x}`)].filter(Boolean).join(', '); return `- ${q} × ${lang === 'ro' ? l.ro || l.name : l.name}${about ? ` (${about})` : ''}`; }), ...(more ? ['', more] : []), '',
    `${t.to}: ${[c.name, ...place].join(', ')}`, '', `${t.back} ${t.backAt}`, `${t.backMore} ${t.backMoreAt}`, ...own(order, lang), '', t.ask, '', t.sign].join('\n');

  const cell = `border-top:1px solid ${LINE};font-family:${SANS};color:${INK}`, small = `font-weight:normal;font-size:13px;line-height:1.5;color:${SOFT}`;
  const goods = inside.map(([l, q, picture]) => `<tr>
<td width="88" valign="top" style="padding:14px 0;${cell}">${picture ? `<img src="${esc(picture)}" width="88" alt="" style="display:block;border:0;border-radius:12px;width:88px;height:auto;background:#f3f3ef">` : `<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td bgcolor="#f3f3ef" width="88" height="88" style="background:#f3f3ef;width:88px;height:88px;border-radius:12px;font-size:0;line-height:0">&nbsp;</td></tr></table>`}</td>
<td valign="top" style="padding:14px 0 14px 16px;${cell};font-size:16px;line-height:1.3;font-weight:bold">${esc(lang === 'ro' ? l.ro || l.name : l.name)}${what(l, lang) ? `<br><span style="${small}">${esc(what(l, lang))}</span>` : ''}${plus(l, lang).map((x) => `<br><span style="${small}">+ ${esc(x)}</span>`).join('')}<br><span style="${small}">${esc(t.pieces(q))}</span></td></tr>`).join('\n');
  const rows = `${test ? `<tr><td style="padding:24px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr><td style="border:2px solid ${INK};padding:11px 14px;font-family:${SANS};font-size:14px;line-height:1.4;font-weight:bold;color:${INK}">${esc(t.testBox)}</td></tr></table></td></tr>` : ''}
${title(s.track)}
<tr><td style="padding:4px 32px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAPER}" style="background:${PAPER};border-radius:20px;border-collapse:separate"><tr><td style="padding:22px 24px 24px">
${number ? `<p style="margin:0;font-family:${SANS};font-size:13px;line-height:1.4;color:${SOFT}">${esc(s.number)}</p>
<p style="margin:4px 0 0;font-family:${HEAVY};font-size:26px;line-height:1.2;font-weight:bold;letter-spacing:-0.2px;color:${INK};word-break:break-all">${esc(number)}</p>` : ''}
${by ? `<p style="margin:${number ? '12px' : '0'} 0 0;font-family:${SANS};font-size:15px;line-height:1.5;color:${INK}"><span style="color:${SOFT}">${esc(s.carrier)}:</span> <b>${esc(by)}</b></p>` : ''}
${link ? `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:18px"><tr><td bgcolor="${INK}" style="background:${INK};border-radius:4px"><a href="${esc(link)}" style="display:block;padding:16px 28px;border-radius:4px;font-family:${SANS};font-size:15px;line-height:1;font-weight:bold;color:#ffffff;text-decoration:none">${esc(s.see)}</a></td></tr></table>` : ''}
</td></tr></table></td></tr>
${number || link ? `<tr><td style="padding:12px 32px 0;font-family:${SANS};font-size:13px;line-height:1.6;color:${SOFT}">${esc(s.slow)}</td></tr>` : ''}
${title(s.inside)}
<tr><td style="padding:0 32px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-bottom:1px solid ${LINE}">
${goods}
</table></td></tr>
${more ? `<tr><td style="padding:14px 32px 0;font-family:${SANS};font-size:14px;line-height:1.55;color:${INK}">${esc(more)}</td></tr>` : ''}
${title(t.where)}
<tr><td style="padding:0 32px;font-family:${SANS};font-size:15px;line-height:1.6;color:${INK}"><b>${esc(c.name)}</b><br>${place.map(esc).join('<br>')}</td></tr>
<tr><td style="padding:22px 32px 0;font-family:${SANS};font-size:13px;line-height:1.6;color:${SOFT}">${esc(t.back)} <a href="${t.backAt}" style="color:${INK}">${t.backAt.replace('https://', '')}</a>. ${esc(t.backMore)} <a href="${t.backMoreAt}" style="color:${INK}">${t.backMoreAt.replace('https://', '')}</a>.${own(order, lang).map((x) => ` ${esc(x)}`).join('')}</td></tr>`;
  const html = dress(origin, lang, { pre: s.pre(id, number), headline: s.title, lead: (ship.again ? s.leadAgain : s.lead)(c.name), chip: t.order(id), date: dayOf(ship.date ? `${ship.date}T12:00:00Z` : ship.at, lang), rows, contact });
  return { subject: `${test ? '[TEST] ' : ''}${s.subject(id)}`, text, html };
}

// For each line of an order, the full address of its product's picture as the shop shows it, or nothing
export async function picturesOf(env, lines, origin) {
  const rows = (await env.DB.prepare(`SELECT key, data FROM merch_products`).all()).results || [], by = {};
  for (const r of rows) { try { by[r.key] = JSON.parse(r.data).images || {}; } catch { /* a product that cannot be read has no picture */ } }
  // (a product of the range made of looks has its pictures with its look: sold.js)
  for (const l of lines) { const at = parseKey(l.key); if (at && !by[l.key]) by[l.key] = await lookPictures(env, at); }
  return lines.map((l) => { const im = by[l.key] || {}, src = (im[l.c] || im[''] || Object.values(im)[0] || [])[0]; return src ? new URL(src, origin).href : ''; });
}
