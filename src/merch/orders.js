// After the payment: Stripe tells the site an order was paid, and the site sends the order to Printful, writes the
// invoice in SmartBill on the shop's own series, and e-mails the customer. Each step is kept on the order, so one
// that failed can be tried again from the admin without redoing the others.
// While Stripe runs on a test key nothing is real: the Printful order stays a draft, the invoice is a draft.
import { mailAdmin, mailCustomer } from '../admin/mail.js';
import { base64 } from '../admin/png.js';
import { bnrRate, createInvoice, invoicePdf, showRate, smartbillReady, standardTax, taxList } from '../admin/smartbill.js';
import { clean, now, today } from '../admin/util.js';
import { countryName, letter, picturesOf, withAdds } from './letter.js';
import { MORE, contactOf } from './words.js';
import { printful } from './printful.js';
import { fileAddress, isToken, typeOf } from './personal.js';
import { addFiles, areaOf, darkOn, filesFor, fitted, itemByKey, optionsFor } from './range.js';
import { lookFiles, parseKey } from './sold.js';
import { catalogOne } from './store.js';
import { noticeOf } from './stripe.js';

// What the slip in the parcel says, in the language of the order; "mail" is the address customers write to
const SLIP = { ro: (mail) => `Îți mulțumim pentru comandă. Din prețul fiecărui produs, 10% merg la școală sau la cauza aleasă de tine.${mail ? ` Întrebări despre comandă: ${mail}.` : ''} Retragere și retur: tcustom.shop/ro/retur`,
  en: (mail) => `Thank you for your order. 10% of the price of every product goes to the school or to the cause you chose.${mail ? ` Questions about your order: ${mail}.` : ''} Withdrawal and returns: tcustom.shop/returns` };
// the SmartBill series of the shop's invoices: its own, apart from the seller's other shops (SMARTBILL_SERIES in Cloudflare)
export const seriesOf = (env) => String(env?.SMARTBILL_SERIES || 'TC').trim();
export const orderOf = async (env, id) => { const row = await env.DB.prepare(`SELECT * FROM merch_orders WHERE id = ?`).bind(id).first(); return row ? { row, order: JSON.parse(row.data) } : null; };
export const saveOrder = (env, id, order, status) => env.DB.prepare(`UPDATE merch_orders SET data = ?, status = ?, email = ?, name = ? WHERE id = ?`).bind(JSON.stringify(order), status, order.customer?.email || '', order.customer?.name || '', id).run();

// POST /api/merch/stripe: Stripe's notice. Only a notice signed by Stripe, of a paid session, for an order still begun, does anything.
export async function stripeNotice(request, env) {
  const notice = await noticeOf(env, await request.text(), request.headers.get('stripe-signature'));
  if (!notice) return new Response('semnătură greșită', { status: 400 });
  const session = notice.data?.object || {}, id = Number(session.metadata?.order);
  if (!/^checkout\.session\.(completed|async_payment_succeeded)$/.test(notice.type || '') || session.payment_status !== 'paid' || !id) return new Response('ok');
  // the order is taken once: a notice sent again finds it already paid
  const claimed = await env.DB.prepare(`UPDATE merch_orders SET status = 'platita' WHERE id = ? AND status = 'inceputa' AND session = ? RETURNING data`).bind(id, clean(session.id, 120)).first('data');
  if (!claimed) return new Response('ok');
  const order = JSON.parse(claimed), details = session.customer_details || {}, ship = session.shipping_details || session.collected_information?.shipping_details || session.shipping || {};   // where Stripe puts the delivery address depends on the notice's API version
  const place = (a) => ({ line1: clean(a?.line1, 120), line2: clean(a?.line2, 120), city: clean(a?.city, 80), state: clean(a?.state, 80), zip: clean(a?.postal_code, 20), country: clean(a?.country, 2).toUpperCase() });
  order.customer = { name: clean(ship.name || details.name, 120), email: clean(details.email, 160), phone: clean(details.phone, 40), to: place(ship.address || details.address), bill: { name: clean(details.name || ship.name, 120), ...place(invoiceAddress(details.address, ship.address)) } };
  order.paid = { at: now(), total: Number(session.amount_total) || 0, currency: clean(session.currency, 3).toUpperCase() };
  await saveOrder(env, id, order, 'platita');
  await fulfil(env, id, new URL(request.url).origin);
  return new Response('ok');
}

// A payer's address as Stripe has it is good for an invoice only with its street and its town: paid with a saved card
// or a wallet, it can be the country and the postal code alone, and then the invoice takes the delivery address.
const whole = (a) => Boolean(a?.line1 && a?.city);
export const invoiceAddress = (payer, delivery) => (whole(payer) ? payer : delivery || payer);

// The county of a Romanian address, by the first two digits of its postal code (Stripe's form asks Romanians for no
// county, and RO e-Factura refuses an invoice without one). In Bucharest the same digits give the sector, which
// e-Factura wants in place of the town. Names are written without diacritics, as SmartBill lists them.
const RO_COUNTY = { '07': 'Ilfov', '08': 'Giurgiu', 10: 'Prahova', 11: 'Arges', 12: 'Buzau', 13: 'Dambovita', 14: 'Teleorman', 20: 'Dolj', 21: 'Gorj', 22: 'Mehedinti', 23: 'Olt', 24: 'Valcea',
  30: 'Timis', 31: 'Arad', 32: 'Caras-Severin', 33: 'Hunedoara', 40: 'Cluj', 41: 'Bihor', 42: 'Bistrita-Nasaud', 43: 'Maramures', 44: 'Satu Mare', 45: 'Salaj', 50: 'Brasov', 51: 'Alba', 52: 'Covasna',
  53: 'Harghita', 54: 'Mures', 55: 'Sibiu', 60: 'Bacau', 61: 'Neamt', 62: 'Vrancea', 70: 'Iasi', 71: 'Botosani', 72: 'Suceava', 73: 'Vaslui', 80: 'Galati', 81: 'Braila', 82: 'Tulcea', 90: 'Constanta', 91: 'Calarasi', 92: 'Ialomita' };
// { city, county } for the invoice, from an address { city, state, zip, country }
export function invoicePlace(b) {
  const zip = String(b?.zip || '').replace(/\D/g, ''), at = zip.slice(0, 2);
  if (b?.country !== 'RO' || zip.length !== 6) return { city: b?.city || '', county: b?.state || '' };
  if (/^0[1-6]$/.test(at)) return { city: `Sector ${at[1]}`, county: 'Bucuresti' };
  return { city: b.city || '', county: RO_COUNTY[at] || b.state || '' };
}

async function toPrintful(env, id, order, origin) {
  const items = [];
  for (const l of order.lines) {
    // a product of the range made of looks (sold.js): its one design, placed in the print area of the variant ordered
    const look = parseKey(l.key);
    if (look) {
      const files = await lookFiles(env, look, l.v, origin);
      if (!files) return { error: `„${l.ro}” nu mai poate fi tipărit: îi lipsește zona de tipar sau designul.` };
      items.push({ variant_id: l.v, quantity: l.q, name: clean(withAdds(l, 'ro'), 160), files });
      continue;
    }
    const entry = itemByKey(l.key), own = entry ? filesFor(entry, { c: l.c, s: l.s }, origin) : null, places = l.text ? [...l.text.at].map(typeOf) : [];
    // (a text on the chest takes the place of the product's own logo there)
    const files = own && places.includes('front') ? own.filter((f) => f.type !== 'front') : own;
    if (!files) return { error: `„${l.ro}” nu mai are fișiere de tipar în gamă.` };
    // the prints the buyer added, placed in the print areas Printful has for this variant
    const base = await catalogOne(env, entry.pf), logos = (l.o || []).filter((t) => !isToken(t)), added = logos.length ? addFiles(entry, { v: l.v, c: l.c, s: l.s }, logos, base?.print, origin) : [];
    if (!added) return { error: `„${l.ro}”: un imprimeu adăugat nu mai poate fi făcut pe acest produs.` };
    // the buyer's name and number: for each place asked, a print file of that place's whole print area, drawn by the
    // site when Printful asks for it, in white on a dark product and in black on a light one
    for (const type of places) {
      const area = type ? areaOf(base?.print, l.v, type) : null;
      if (!area) return { error: `„${l.ro}”: numele și numărul nu mai pot fi imprimate pe acest produs în locul cerut.` };
      added.push({ type, url: await fileAddress(env, origin, l.text, area, darkOn(entry, { c: l.c }) ? 'white' : 'black'), position: { area_width: area[0], area_height: area[1], width: area[0], height: area[1], top: 0, left: 0 } });
    }
    const options = optionsFor(entry, { c: l.c, s: l.s }, base?.options ? base.options.map(([name]) => name) : null, added);
    items.push({ variant_id: l.v, quantity: l.q, name: clean(withAdds(l, 'ro'), 160), files: [...fitted(files, base?.print, l.v), ...added].map(({ loose, position, ...file }) => (loose ? file : { ...file, position })), ...(options.length ? { options } : {}) });
  }
  const c = order.customer, to = c.to;
  // Printful asks at the order for thread colours its catalogue does not always list: the option it names is added to
  // that product, in the colour of its file, and the order is sent again
  let got;
  for (let tries = 0; tries < 4; tries += 1) {
    got = await printful(env, `/orders${order.mode === 'live' ? '?confirm=1' : ''}`, { method: 'POST', body: { external_id: `M-${id}`, shipping: order.shipping.id || 'STANDARD',
      recipient: { name: c.name, address1: to.line1, ...(to.line2 ? { address2: to.line2 } : {}), city: to.city, country_code: to.country, zip: to.zip, ...(c.phone ? { phone: c.phone } : {}), email: c.email }, items,
      packing_slip: { ...(contactOf(env) ? { email: contactOf(env) } : {}), message: (SLIP[order.lang] || SLIP.en)(contactOf(env)) } } });
    const asked = got.ok ? null : /Item (\d+): (thread_colors\w*) option is missing or incorrect/.exec(got.error || ''), item = asked && items[Number(asked[1])];
    if (!item || (item.options || []).some((o) => o.id === asked[2])) break;
    item.options = [...(item.options || []), { id: asked[2], value: [!asked[2].includes('outline') && item.files.some((f) => /-white\.png$/.test(f.url)) ? '#FFFFFF' : '#000000'] }];
  }
  return got.ok ? { id: got.result?.id || 0, status: clean(got.result?.status, 30), at: now() } : { error: got.error };
}

async function toSmartBill(env, id, order) {
  if (!smartbillReady(env)) return { error: 'SmartBill nu este legat.' };
  const tax = standardTax(await taxList(env));
  if (!tax) return { error: 'Nu am găsit în SmartBill cota de TVA.' };
  // an order paid in lei is invoiced as paid; one paid in euro, in lei at the day's BNR rate, as the importer's other invoices
  const curs = order.currency === 'RON' ? null : await bnrRate();
  if (order.currency !== 'RON' && !curs) return { error: 'BNR nu a dat cursul zilei. Încearcă din nou.' };
  const lei = (amount) => (curs ? Math.round(amount * curs.rate) : amount) / 100, c = order.customer, b = c.bill, firm = order.firm;
  const line = (name, quantity, amount, unit = 'buc') => ({ name, isDiscount: false, measuringUnitName: unit, currency: 'RON', quantity, price: lei(amount), isTaxIncluded: true, taxName: tax.name, taxPercentage: Number(tax.percentage), saveToDb: false, isService: false });
  const made = await createInvoice(env, { companyVatCode: env.SMARTBILL_CIF || 'RO36438576',
    client: { name: firm ? firm.name : b.name, vatCode: firm ? firm.code : b.country === 'RO' ? '0000000000000' : '', regCom: '', address: [b.line1, b.line2, b.zip].filter(Boolean).join(', '), isTaxPayer: Boolean(firm && /^RO/i.test(firm.code)),
      ...invoicePlace(b), country: countryName(b.country, 'en'), email: c.email, saveToDb: false },
    issueDate: today(), dueDate: today(), seriesName: seriesOf(env), isDraft: order.mode !== 'live', currency: 'RON', language: !order.lang || order.lang === 'ro' ? 'RO' : 'EN', precision: 2, useStock: false,
    mentions: `Comanda M-${id} din magazinul tcustom.shop, plătită cu cardul.${curs ? ` Prețuri în lei la cursul de ${showRate(curs.rate)} lei pentru 1 euro (BNR, ${curs.date}).` : ''}`,
    products: [...order.lines.map((l) => line(withAdds(l, 'ro'), l.q, l.price)), line('Transport', 1, order.shipping.cents, 'serv')] });
  // the rate an order paid in euro was invoiced at stays with it: the count of the sales in the Union (union.js) is in lei
  return made.ok ? { series: made.series, number: made.number, draft: order.mode !== 'live', at: now(), ...(curs ? { rate: curs.rate } : {}) } : { error: made.error, unsure: made.unsure };
}

// Does the steps a paid order still lacks: the order at Printful, the invoice, the e-mail to the customer
export async function fulfil(env, id, origin) {
  const found = await orderOf(env, id);
  if (!found || !found.order.customer || ['inceputa', 'neinceputa'].includes(found.row.status)) return null;
  const { order } = found;
  if (!order.printful?.id) order.printful = await toPrintful(env, id, order, origin).catch((error) => ({ error: clean(String(error?.message || error), 200) }));
  // an invoice SmartBill may have written without answering is never written twice by itself
  if (!order.invoice?.at && !order.invoice?.unsure) order.invoice = await toSmartBill(env, id, order).catch((error) => ({ error: clean(String(error?.message || error), 200) }));
  if (!order.mail?.at) {
    const pdf = order.invoice?.number && !order.invoice.draft ? await invoicePdf(env, order.invoice.series, order.invoice.number) : null;
    const sent = await mailCustomer(env, { to: order.customer.email, ...letter(id, order, origin, await picturesOf(env, order.lines, origin).catch(() => []), contactOf(env)), attachments: pdf ? [{ filename: `Factura-${order.invoice.series}-${order.invoice.number}.pdf`, content: base64(new Uint8Array(pdf)) }] : [] });
    order.mail = sent.ok ? { at: now(), invoice: Boolean(pdf) } : { error: 'E-mailul către client nu a plecat.' };
  }
  // a paid order with a step that did not go through must not wait unseen: the importer is told, once for the same trouble
  const wrong = [order.printful?.error && `Comanda la Printful: ${order.printful.error}`, order.invoice?.error && `Factura: ${order.invoice.error}`, order.mail?.error && `E-mailul către client: ${order.mail.error}`].filter(Boolean);
  if (!wrong.length) delete order.alert;
  else if (order.alert !== wrong.join(' | ')) {
    const told = await mailAdmin(env, `${order.mode !== 'live' ? '[TEST] ' : ''}Merch: comanda M-${id} are un pas nefăcut`, [`Comanda M-${id} este plătită, dar un pas nu a mers:`, '', ...wrong.map((w) => `- ${w}`), '', 'Deschide comanda și apasă „Încearcă din nou pașii rămași”:', `${origin}/admin/merch/comanda/${id}`].join('\n')).catch(() => false);
    if (told) order.alert = wrong.join(' | ');
  }
  await saveOrder(env, id, order, order.ships?.length ? 'expediata' : order.printful?.id ? 'in lucru' : 'platita');
  return order;
}

// The e-mail of a paid order as its customer gets it, for the importer to look at: { subject, text, html }, or null
export async function letterOf(env, id, origin) {
  const found = await orderOf(env, id);
  if (!found?.order.customer || !found.order.lines?.length) return null;
  return letter(id, found.order, origin, await picturesOf(env, found.order.lines, origin).catch(() => []), contactOf(env));
}
// The same e-mail sent to the importer alone, to see it in his own mail program; true when it left
export async function letterTrial(env, id, origin) {
  const made = await letterOf(env, id, origin), admin = env.ADMIN_EMAIL || env.FORM_TO;
  if (!made || !admin) return false;
  return (await mailCustomer(env, { to: admin, ...made, subject: `[PROBĂ] ${made.subject.replace(/^\[TEST\] /, '')}` }, true)).ok;
}
