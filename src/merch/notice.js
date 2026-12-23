// What the maker tells the site by itself (POST /api/merch/atelier/<key>): that a product's stock changed, and that a
// parcel left. The first keeps the shop's stock current (stock.js); the second sends the customer the tracking number,
// in the same dress as the order's e-mail. Printful does not sign its notices, so the address itself ends in a key
// only Printful is given: it is made from the shop's own Printful key, never shown and never logged.
import { contactOf } from './words.js';
import { mailCustomer } from '../admin/mail.js';
import { clean, now } from '../admin/util.js';
import { picturesOf, shipLetter } from './letter.js';
import { orderOf, saveOrder } from './orders.js';
import { printful, printfulReady } from './printful.js';
import { RANGE } from './range.js';
import { stockStep } from './stock.js';
import { keep, kept } from './store.js';

const KINDS = ['package_shipped', 'stock_updated'];
const hex = (bytes) => [...new Uint8Array(bytes)].map((b) => b.toString(16).padStart(2, '0')).join('');
export const noticeKey = async (env) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`tcustom-merch-notices:${env.PRINTFUL_TOKEN}`))).slice(0, 40);
const same = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let n = 0; n < a.length; n += 1) d |= a.charCodeAt(n) ^ b.charCodeAt(n); return d === 0; };
const address = async (env, origin) => `${origin}/api/merch/atelier/${await noticeKey(env)}`;
const rangeIds = () => [...new Set(RANGE.map((i) => i.pf))].sort((a, b) => a - b);

// Asks Printful to send its notices here, for the parcels of this store and the stock of the range's products.
// A store has one address for notices: this one takes the place of any other. { ok, error }
export async function linkNotices(env, origin) {
  const ids = rangeIds(), got = await printful(env, '/webhooks', { method: 'POST', body: { url: await address(env, origin), types: KINDS, params: { stock_updated: { product_ids: ids } } } });
  await keep(env, 'anunturi', got.ok ? { at: now(), ids } : { ...((await kept(env, 'anunturi', null)) || {}), error: got.error });
  return got.ok ? { ok: true, error: '' } : { ok: false, error: got.error };
}
// After the range changed: the notices already asked for are asked again for the products it has now
export async function relinkNotices(env, origin) {
  const linked = await kept(env, 'anunturi', null);
  if (!linked?.at || JSON.stringify(linked.ids || []) === JSON.stringify(rangeIds())) return;
  await linkNotices(env, origin).catch(() => null);
}
// What Printful has now: { ok, linked: the notices of both kinds come to this site, products: how many it watches, error }
export async function noticesState(env, origin) {
  const got = await printful(env, '/webhooks');
  if (!got.ok) return { ok: false, linked: false, products: 0, error: got.error };
  const types = got.result?.types || [], ids = got.result?.params?.stock_updated?.product_ids || [];
  return { ok: true, linked: got.result?.url === (await address(env, origin)) && KINDS.every((k) => types.includes(k)), products: ids.length, error: '' };
}

// A parcel left: kept on its order and told to the customer, once. False when the e-mail did not leave, so that
// Printful sends the notice again later.
async function shipped(env, data, origin) {
  const id = Number((/^M-(\d+)$/.exec(String(data.order?.external_id || '')) || [])[1]), found = id ? await orderOf(env, id) : null;
  if (!found?.order.customer?.email || !found.order.lines?.length) return true;      // not an order of this shop
  const { order } = found, s = data.shipment || {}, key = clean(String(s.id || s.tracking_number || ''), 60);
  if (!key) return true;
  order.ships = order.ships || [];
  let ship = order.ships.find((x) => x.id === key);
  if (ship?.mail?.at) return true;                                                     // a notice sent again
  if (!ship) {
    // which lines of the order are in this parcel: Printful names its own items, in the order's own sequence
    const theirs = data.order?.items || [], lines = [];
    for (const item of s.items || []) {
      const n = theirs.findIndex((x) => x.id === item.item_id), line = order.lines[n];
      if (!line || (theirs[n].variant_id && Number(theirs[n].variant_id) !== line.v)) { lines.length = 0; break; }
      lines.push([n, Math.max(1, Math.floor(Number(item.quantity)) || 1)]);
    }
    const number = clean(String(s.tracking_number ?? ''), 80);
    ship = { id: key, at: now(), carrier: clean(s.carrier, 60), service: clean(s.service, 80), number: /^0*$/.test(number) ? '' : number, url: /^https:\/\//.test(String(s.tracking_url || '')) ? clean(s.tracking_url, 400) : '',
      date: /^\d{4}-\d{2}-\d{2}$/.test(String(s.ship_date || '')) ? s.ship_date : '', ...(s.reshipment ? { again: true } : {}), ...(lines.length ? { lines } : {}) };
    order.ships.push(ship);
  }
  const sent = await mailCustomer(env, { to: order.customer.email, ...shipLetter(id, order, ship, origin, await picturesOf(env, order.lines, origin).catch(() => []), contactOf(env)) }).catch(() => ({ ok: false }));
  ship.mail = sent.ok ? { at: now() } : { error: 'E-mailul către client nu a plecat.' };
  await saveOrder(env, id, order, 'expediata');
  return Boolean(sent.ok);
}

export async function supplierNotice(request, env, given) {
  if (!printfulReady(env) || !same(given, await noticeKey(env))) return new Response('', { status: 404 });
  let notice;
  try { const raw = await request.text(); if (raw.length > 400000) return new Response('ok'); notice = JSON.parse(raw); } catch { return new Response('', { status: 400 }); }
  const data = notice?.data && typeof notice.data === 'object' ? notice.data : {};
  if (notice?.type === 'stock_updated') await stockStep(env, [Number(data.product_id)]);
  if (notice?.type === 'package_shipped' && !(await shipped(env, data, new URL(request.url).origin))) return new Response('again', { status: 503 });
  return new Response('ok');
}

// ---- for the importer to look at the e-mail of a parcel: the order's own parcel, or a made-up one while none has left
const EXAMPLE = { id: 'exemplu', carrier: 'DPD', service: 'DPD Classic', number: 'EXEMPLU 0123456789', url: 'https://tcustom.shop/', date: '' };
export async function shipLetterOf(env, id, origin) {
  const found = await orderOf(env, id);
  if (!found?.order.customer || !found.order.lines?.length) return null;
  const ship = found.order.ships?.at(-1) || { ...EXAMPLE, at: now() };
  return shipLetter(id, found.order, ship, origin, await picturesOf(env, found.order.lines, origin).catch(() => []), contactOf(env));
}
export async function shipLetterTrial(env, id, origin) {
  const made = await shipLetterOf(env, id, origin), admin = env.ADMIN_EMAIL || env.FORM_TO;
  if (!made || !admin) return false;
  return (await mailCustomer(env, { to: admin, ...made, subject: `[PROBĂ] ${made.subject.replace(/^\[TEST\] /, '')}` }, true)).ok;
}
