// The shop's discount codes. A buyer writes one in the cart; the importer makes them in Merch -> Setări.
// A code is of one of two kinds:
//   "pct":  so many per cent off the price of each product. No product goes under the maker's price plus CODE_FLOOR
//           per cent, VAT put on: where the percentage would bring it lower, that is its price.
//   "cost": the maker's price plus so many per cent, VAT put on (the importer's own code: plus seven per cent).
// A code may be good between two days (both counted, on Romania's clock) or with no end. Transport is never reduced:
// it is already the maker's price with VAT. A code never raises a price.
// The maker's price ("cost", euro cents without VAT) stays on the server: a browser gets prices only.
import { clean, isDay, now, readDay, today } from '../admin/util.js';
import { VAT } from './range.js';

export const CODE_FLOOR = 18;   // per cent over the maker's price: the lowest a percentage code brings a product to (the importer's figure, 16 December 2026)
const PAID = `('platita', 'in lucru', 'expediata')`;
// a code as it is kept and compared: capitals, digits and the dash, whatever case the buyer types
export const codeName = (raw) => clean(raw, 40).toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 24);

// The code a cart names, if the shop has it, it is on and today is inside its days: { code, kind, value }, or null.
// (The table is made by the admin's first page; until then the shop has no codes.)
export async function codeOf(env, raw) {
  const code = codeName(raw), day = today();
  if (code.length < 3) return null;
  try {
    const r = await env.DB.prepare(`SELECT code, kind, value FROM merch_codes WHERE code = ? AND active = 1 AND (from_day = '' OR from_day <= ?) AND (until_day = '' OR until_day >= ?)`).bind(code, day, day).first();
    return r ? { code: r.code, kind: r.kind === 'cost' ? 'cost' : 'pct', value: Number(r.value) } : null;
  } catch { return null; }
}

// The price of one piece under a code, in the cart's money (cents or bani, VAT inside). "cost" is the maker's price
// of that piece in euro cents without VAT; "m" the cart's money: { cur, rate: the lei of one euro }.
export function reduced(normal, cost, code, m) {
  if (!code || !(cost > 0) || !(normal > 0)) return normal;
  const base = cost * (m.cur === 'RON' ? m.rate : 1) * (1 + VAT / 100), up = (x) => Math.ceil(x - 1e-6);
  if (!(base > 0)) return normal;
  const price = code.kind === 'cost' ? up(base * (1 + code.value / 100)) : Math.max(up((normal * (100 - code.value)) / 100), up(base * (1 + CODE_FLOOR / 100)));
  return Math.min(normal, price);
}
// Puts a code on a cart's lines: each keeps its price before the code as "was" and gets the reduced one as "a".
// A line whose product or added print has no maker's price kept is left as it is.
export function applyCode(lines, m, code) {
  for (const l of lines) {
    l.was = l.a;
    if (code && l.v.cost > 0 && l.o.every((a) => a.cost > 0)) l.a = reduced(l.a, l.v.cost + l.o.reduce((sum, a) => sum + a.cost, 0), code, m);
  }
  return lines.reduce((sum, l) => sum + (l.was - l.a) * l.q, 0);
}

// ---- the admin's side
// what a code does, in the importer's words
export const codeSaid = (c) => (c.kind === 'cost' ? `prețul Printful + ${String(Number(c.value)).replace('.', ',')}%, plus TVA` : `−${String(Number(c.value)).replace('.', ',')}% din preț, dar nu sub prețul Printful + ${CODE_FLOOR}%`);
// "activ", "oprit", "expirat" or "din <day>": where a code stands today
export const codeState = (c, day = today()) => (!c.active ? 'oprit' : c.until_day && c.until_day < day ? 'expirat' : c.from_day && c.from_day > day ? 'neînceput' : 'activ');
// every code, the newest first, each with the paid orders that used it
export async function codesKept(env) {
  try {
    const rows = (await env.DB.prepare(`SELECT code, at, kind, value, active, from_day, until_day, note FROM merch_codes ORDER BY at DESC, code`).all()).results || [];
    const used = Object.fromEntries(((await env.DB.prepare(`SELECT json_extract(data, '$.code.code') AS code, COUNT(*) AS n FROM merch_orders WHERE status IN ${PAID} AND json_extract(data, '$.code.code') IS NOT NULL GROUP BY 1`).all()).results || []).map((r) => [r.code, r.n]));
    return rows.map((r) => ({ ...r, used: used[r.code] || 0 }));
  } catch { return []; }
}
// a code nobody would guess, without the letters and digits that are mistaken for one another
function madeUp() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', bytes = crypto.getRandomValues(new Uint8Array(6));
  return `OHV-${[...bytes].map((b) => letters[b % letters.length]).join('')}`;
}
// Adds a code from the admin's form, or changes the one of that name. The name left empty is made up here.
// { ok, code, changed } or { ok: false }
// "client" ties the code to a customer of the admin (his page lists it).
export async function codeSave(env, form, client = '') {
  const typed = clean(form.get('cod'), 40), code = typed ? codeName(typed) : madeUp(), kind = form.get('fel') === 'cost' ? 'cost' : 'pct';
  const value = Number(String(form.get('procent') ?? '').replace(',', '.').replace('%', '').trim());
  const fromText = clean(form.get('dela'), 20), untilText = clean(form.get('panala'), 20), from = fromText ? readDay(fromText) : '', until = untilText ? readDay(untilText) : '';
  const fine = code.length >= 3 && (typed ? codeName(typed) === typed.toUpperCase().replace(/\s+/g, '') : true) && Number.isFinite(value) && (kind === 'cost' ? value >= 0 && value <= 100 : value >= 1 && value <= 90)
    && (!fromText || isDay(from)) && (!untilText || isDay(until)) && (!from || !until || from <= until);
  if (!fine) return { ok: false };
  const had = await env.DB.prepare(`SELECT code FROM merch_codes WHERE code = ?`).bind(code).first('code');
  await env.DB.prepare(`INSERT INTO merch_codes (code, at, kind, value, active, from_day, until_day, note, client_id) VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)
    ON CONFLICT(code) DO UPDATE SET kind = excluded.kind, value = excluded.value, from_day = excluded.from_day, until_day = excluded.until_day, note = excluded.note, active = 1`).bind(code, now(), kind, value, from, until, clean(form.get('nota'), 80), client).run();
  return { ok: true, code, changed: Boolean(had) };
}
// switches a code off or on again; it is never deleted, so the orders that used it keep their meaning
export async function codeSwitch(env, raw) {
  const code = codeName(raw);
  await env.DB.prepare(`UPDATE merch_codes SET active = 1 - active WHERE code = ?`).bind(code).run();
  return code;
}

// ---- a code given to a customer from his page in the admin
// one code, whatever its state, or null
export const codeByName = async (env, raw) => { try { return (await env.DB.prepare(`SELECT code, at, kind, value, active, from_day, until_day, note, client_id FROM merch_codes WHERE code = ?`).bind(codeName(raw)).first()) || null; } catch { return null; } };
// the codes made for a customer, the newest first
export const codesOfClient = async (env, clientId) => { try { return (await env.DB.prepare(`SELECT code, at, kind, value, active, from_day, until_day, note FROM merch_codes WHERE client_id = ? ORDER BY at DESC`).bind(clientId).all()).results || []; } catch { return []; } };
// Whether a percentage code gives its whole percentage on everything the shop sells now, or stops at the floor on
// some product: the customer is told "up to" in the second case, never promised more than the cart will give.
export async function codeWhole(env, code) {
  if (code.kind === 'cost') return false;
  try {
    const rows = (await env.DB.prepare(`SELECT data FROM merch_products WHERE visible = 1`).all()).results || [], eur = { cur: 'EUR', rate: 0 };
    return rows.every((r) => JSON.parse(r.data).variants.every((v) => !(v.cost > 0) || reduced(v.price, v.cost, code, eur) <= Math.ceil((v.price * (100 - code.value)) / 100 - 1e-6)));
  } catch { return false; }
}
// what a code gives, as a customer is told it: "o reducere de 20% la produsele din magazin"
export const codeGift = (code, whole) => (code.kind === 'cost' ? 'prețuri speciale la produsele din magazin' : `o reducere de ${whole ? '' : 'până la '}${String(Number(code.value)).replace('.', ',')}% la produsele din magazin`);
