// The shop's sales to the other countries of the Union, counted for the importer's eyes. Romanian VAT is charged on
// them while the calendar year's total, without VAT, stays under 10,000 euro, which the Fiscal Code gives in lei:
// 46,337 (art. 278^1). Counted: every real, paid order of the shop delivered to another member state, with its
// transport, without VAT, in lei (an order paid in euro at the rate of its invoice, or at the rate kept now while it
// has none). Money given back is not taken off, so the figure errs on the careful side. It is a guide for the
// importer; the books are the accountant's.
import { VAT } from './range.js';
import { kept } from './store.js';
import { COUNTRIES, price } from './words.js';

export const UNION_CAP = 4633700;   // bani: 46,337 lei
export const UNION_NEAR = 0.8;      // the share of it from which the admin warns: 8,000 of the 10,000 euro
const UNION = new Set(COUNTRIES.map(([code]) => code).filter((code) => code !== 'RO'));
const yearOf = (at) => Number(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Bucharest', year: 'numeric' }).format(new Date(at)));

// { year, lei, orders, last: { lei, orders }, share, near, over, unrated }: this year's total in bani and how many
// orders make it, last year's, the share of the threshold, and the orders in euro no rate was found for (left out)
export async function unionSales(env, at = new Date()) {
  const year = yearOf(at), sum = { [year]: { lei: 0, orders: 0 }, [year - 1]: { lei: 0, orders: 0 } };
  let rows = [], unrated = 0;
  try { rows = (await env.DB.prepare(`SELECT at, country, total, data FROM merch_orders WHERE status IN ('platita', 'in lucru', 'expediata') AND at >= ?`).bind(`${year - 2}-12-31`).all()).results || []; } catch { /* no orders yet */ }
  const abroad = rows.map((r) => { try { return { r, d: JSON.parse(r.data) }; } catch { return null; } }).filter((x) => x && x.d.mode === 'live' && UNION.has(x.d.customer?.to?.country || x.r.country));
  const rate = abroad.some((x) => (x.d.paid?.currency || x.d.currency) !== 'RON' && !x.d.invoice?.rate) ? (await kept(env, 'curs', null))?.rate || 0 : 0;
  for (const { r, d } of abroad) {
    const into = sum[yearOf(d.paid?.at || r.at)], by = (d.paid?.currency || d.currency) === 'RON' ? 1 : d.invoice?.rate || rate;
    if (!into) continue;
    if (!by) { unrated += 1; continue; }
    into.lei += Math.round(((d.paid?.total || r.total) * by) / (1 + VAT / 100)); into.orders += 1;
  }
  const share = sum[year].lei / UNION_CAP;
  return { year, ...sum[year], last: sum[year - 1], share, near: share >= UNION_NEAR && share < 1, over: share >= 1, unrated };
}
// What the admin says once the total nears the threshold or passes it; nothing before
export const unionSaid = (u) => (u.over ? `Vânzările din magazin în alte țări din UE au trecut anul acesta de plafonul de 10.000 € (${price(UNION_CAP, 'ro', 'RON')}): ${price(u.lei, 'ro', 'RON')} fără TVA. Vorbește cu contabila despre OSS.`
  : u.near ? `Vânzările din magazin în alte țări din UE au ajuns anul acesta la ${price(u.lei, 'ro', 'RON')} fără TVA, din plafonul de ${price(UNION_CAP, 'ro', 'RON')} (10.000 €). Vorbește cu contabila despre OSS înainte să treci de el.` : '');
