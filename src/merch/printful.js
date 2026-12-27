// Printful, the print-on-demand house that makes and ships the merchandise: its API as this site uses it. The key is
// the Cloudflare secret PRINTFUL_TOKEN, a private token made for the one Printful store of this shop (the store made for
// Tcustom), so nothing here can reach another store of the same Printful account. The key is never shown or logged.
import { clean } from '../admin/util.js';

const API = 'https://api.printful.com';
export const printfulReady = (env) => Boolean(env.PRINTFUL_TOKEN);

// One call: { ok, status, result, paging, error }. Printful answers { code, result } and, when it refuses,
// { code, result: "why", error: { message } }.
export async function printful(env, path, { method = 'GET', body, wait = 25000 } = {}) {
  if (!printfulReady(env)) return { ok: false, status: 0, error: 'Cheia Printful nu este pusă în Cloudflare (PRINTFUL_TOKEN).' };
  try {
    const answer = await fetch(API + path, { method, headers: { authorization: `Bearer ${env.PRINTFUL_TOKEN}`, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(wait) });
    const data = await answer.json().catch(() => null);
    if (!answer.ok || !data || Number(data.code) >= 400) return { ok: false, status: answer.status, error: clean(data?.error?.message || (typeof data?.result === 'string' ? data.result : '') || `Printful a răspuns ${answer.status}`, 300) };
    return { ok: true, status: answer.status, result: data.result, paging: data.paging || null, error: '' };
  } catch (error) {
    return { ok: false, status: 0, error: clean(`Printful nu a răspuns: ${error?.message || error}`, 200) };
  }
}

const cents = (price) => Math.round(Number(price || 0) * 100);
// A variant's standing in Europe, by its regions (EU, EU_LV for Latvia, EU_ES for Spain): "in" when one of them has it,
// "out" when it is made there but none has it in stock now, null when it is not made in Europe or no longer made at all
function standing(variant) {
  const regions = Object.keys(variant.availability_regions || {}).filter((r) => /^EU/.test(r));
  if (!regions.length) return null;
  const status = (variant.availability_status || []).filter((s) => /^EU/.test(s.region));
  if (!status.length || status.some((s) => !/discontinued|out_of_stock/.test(s.status))) return 'in';
  return status.every((s) => /discontinued/.test(s.status)) ? null : 'out';
}
// What the shop keeps of a product of Printful's catalogue (the answer of GET /products/<id>): its name, what a
// placement costs on top, and its variants made in Europe, each with its colour, size and price in cents. A variant
// without stock in Europe at the reading is kept too, and named in "out": the shop hides it until its stock returns.
export function summary({ product, variants }) {
  return { id: product.id, title: clean(product.title, 120), brand: clean(product.brand, 40), model: clean(product.model, 80), image: clean(product.image, 300), currency: clean(product.currency, 3),
    // the maker's own words about the product, from which the shop's description is written
    desc: String(product.description || '').replace(/\r/g, '').replace(/<[^>]+>/g, ' ').trim().slice(0, 5000),
    techniques: (product.techniques || []).map((t) => t.key), options: (product.options || []).map((o) => [clean(o.id, 40), clean(o.type, 20)]), files: (product.files || []).map((f) => [f.type, clean(f.title, 60), cents(f.additional_price)]),
    all: (variants || []).length, variants: (variants || []).filter(standing).map((v) => ({ id: v.id, c: clean(v.color, 40), cc: clean(v.color_code, 9), s: clean(v.size, 20), p: cents(v.price), img: clean(v.image, 300) })),
    out: (variants || []).filter((v) => standing(v) === 'out').map((v) => v.id) };
}
// Which variants of a catalogue product Europe has in stock now: { ok, ids: the product's variants, in: a Set of those in stock }.
// "wait" is how long the answer is waited for, in milliseconds.
export async function stockOf(env, id, wait = 25000) {
  const got = await printful(env, `/products/${Number(id)}`, { wait });
  const variants = got.ok && Array.isArray(got.result?.variants) ? got.result.variants : null;
  return variants ? { ok: true, ids: new Set(variants.map((v) => v.id)), in: new Set(variants.filter((v) => standing(v) === 'in').map((v) => v.id)) } : { ok: false, error: got.error || 'răspuns fără variante' };
}
export async function catalogProduct(env, id) {
  const got = await printful(env, `/products/${Number(id)}`);
  return got.ok ? { ok: true, product: summary(got.result), error: '' } : { ok: false, product: null, error: got.error };
}
// A product's size guide as Printful gives it (GET /products/<id>/sizes), in centimetres: the measures of the body a
// size is meant for and the measures of the product itself. { body: [[label, { <size>: "86–94" }]], item: [...] },
// or null when Printful has none. Measures are rounded to whole centimetres.
const cm = (v) => (Number.isFinite(Number(v)) && String(v).trim() !== '' ? String(Math.round(Number(v))) : '');
export function guideSummary(answer) {
  const table = (type) => ((answer?.size_tables || []).find((t) => t.type === type && /cm/i.test(t.unit || ''))?.measurements || []).slice(0, 8)
    .map((m) => [clean(m.type_label, 40), Object.fromEntries((m.values || []).map((v) => [clean(v.size, 20), v.min_value != null && v.max_value != null && cm(v.min_value) !== cm(v.max_value) ? `${cm(v.min_value)}–${cm(v.max_value)}` : cm(v.value ?? v.min_value)]).filter(([size, text]) => size && text))])
    .filter(([label, by]) => label && Object.keys(by).length);
  const body = table('measure_yourself'), item = table('product_measure');
  return body.length || item.length ? { body, item } : null;
}
export async function sizeGuide(env, id) {
  const got = await printful(env, `/products/${Number(id)}/sizes?unit=cm`);
  return got.ok ? guideSummary(got.result) : null;
}
// Where and how large a product is printed (the answer of GET /mockup-generator/printfiles/<id>), for the variants
// the shop may sell: the placements by name, each print file as [width, height, dpi, fill], and the variants grouped
// by the print files they take. { names, files, groups: [{ ids, p: { <placement>: <print file> } }] }
export function printSummary(answer, variantIds) {
  const wanted = new Set(variantIds), groups = new Map(), used = new Set();
  for (const v of answer.variant_printfiles || []) {
    if (!wanted.has(v.variant_id)) continue;
    const p = v.placements || {}, sign = JSON.stringify(Object.entries(p).sort());
    if (!groups.has(sign)) groups.set(sign, { ids: [], p });
    groups.get(sign).ids.push(v.variant_id);
    for (const id of Object.values(p)) used.add(id);
  }
  return { names: Object.fromEntries(Object.entries(answer.available_placements || {}).map(([k, v]) => [k, clean(v, 40)])),
    files: Object.fromEntries((answer.printfiles || []).filter((f) => used.has(f.printfile_id)).map((f) => [f.printfile_id, [f.width, f.height, f.dpi, clean(f.fill_mode, 10)]])), groups: [...groups.values()],
    // the kinds of mock-up Printful can make of the product (flat, worn, ...) and its views (front, back, ...)
    kinds: (answer.option_groups || []).map((x) => clean(x, 40)).slice(0, 40), views: (answer.options || []).map((x) => clean(x, 40)).slice(0, 40) };
}
// ("technique" asks for the print areas of one technique where the product has several; the product's own when empty)
export async function printFiles(env, id, variantIds, technique = '') {
  const got = await printful(env, `/mockup-generator/printfiles/${Number(id)}${/^[A-Z-]{2,20}$/.test(technique) ? `?technique=${technique}` : ''}`);
  return got.ok ? { ok: true, print: printSummary(got.result, variantIds), error: '' } : { ok: false, print: null, error: got.error };
}
// the store this key belongs to: { ok, name, error }
export async function storeName(env) {
  const got = await printful(env, '/stores');
  const store = got.ok && Array.isArray(got.result) ? got.result[0] : null;
  return got.ok ? { ok: true, name: clean(store?.name, 80), type: clean(store?.type, 30), error: '' } : { ok: false, name: '', type: '', error: got.error };
}
