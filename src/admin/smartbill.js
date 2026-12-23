// Invoices in SmartBill, made from an offer. The importer's SmartBill account is reached through its API V1
// (https://ws.smartbill.ro/SBORO/api, Basic auth with the account's e-mail and API token: SMARTBILL_EMAIL is a plain
// variable, SMARTBILL_TOKEN a secret, both set in the Cloudflare dashboard and never written in this repository).
// An invoice is made as a draft ("ciornă"), which the importer checks and issues in SmartBill, or as a final one.
// Prices go in lei: each euro price of the offer is turned into lei at a rate the importer sees and can change
// (the latest one published by the National Bank), and rounded to bani, as SmartBill itself does on a lei invoice.
import { day } from './util.js';

const API = 'https://ws.smartbill.ro/SBORO/api';
const BNR = ['https://www.bnr.ro/nbrfxrates.xml', 'https://curs.bnr.ro/nbrfxrates.xml'];

export const smartbillReady = (env) => Boolean(env.SMARTBILL_EMAIL && env.SMARTBILL_TOKEN);
const cif = (env) => env.SMARTBILL_CIF || 'RO36438576';

// One call to SmartBill. Gives { ok, status, body, error }: "error" is a sentence fit to show the importer.
async function call(env, path, init = {}) {
  let answer;
  try {
    answer = await fetch(API + path, { ...init, signal: AbortSignal.timeout(20000),
      headers: { authorization: `Basic ${btoa(`${env.SMARTBILL_EMAIL}:${env.SMARTBILL_TOKEN}`)}`, accept: 'application/json', ...(init.body ? { 'content-type': 'application/json' } : {}) } });
  } catch (error) {
    console.log('smartbill could not be reached', String(error));
    return { ok: false, status: 0, body: null, error: 'SmartBill nu a răspuns. Încearcă din nou peste un minut.' };
  }
  const text = await answer.text();
  let body = null;
  try { body = JSON.parse(text); } catch { /* not JSON: an error page */ }
  // SmartBill says what went wrong in errorText; a request it could not read comes back as { errors: [{ code, param }] }
  const said = body?.errorText || (Array.isArray(body?.errors) ? body.errors.map((e) => [e.code, e.param, e.message].filter(Boolean).join(' ')).join('; ') : '');
  if (answer.ok && !said) return { ok: true, status: answer.status, body, error: '' };
  if (!answer.ok) console.log('smartbill refused a call', path.split('?')[0], answer.status, text.slice(0, 300));
  const why = said || (answer.status === 401 || answer.status === 403 ? 'e-mailul sau tokenul nu sunt primite' : `răspuns ${answer.status}`);
  return { ok: false, status: answer.status, body, error: `SmartBill a refuzat: ${why}` };
}

// The invoice series of the account: [{ name, nextNumber }], or null when they could not be read.
export async function seriesList(env) {
  const got = await call(env, `/series?cif=${encodeURIComponent(cif(env))}&type=f`);
  return got.ok && Array.isArray(got.body?.list) ? got.body.list.filter((s) => s && typeof s.name === 'string') : null;
}
// The VAT rates of the account: [{ name, percentage }], or null.
export async function taxList(env) {
  const got = await call(env, `/tax?cif=${encodeURIComponent(cif(env))}`);
  return got.ok && Array.isArray(got.body?.taxes) ? got.body.taxes.filter((t) => t && typeof t.name === 'string') : null;
}
// The standard rate to put on parts: the account's own name for 21 %, else the name SmartBill gives it by default.
export const standardTax = (taxes) => (taxes || []).find((t) => Number(t.percentage) === 21 && /normal/i.test(t.name)) || (taxes || []).find((t) => Number(t.percentage) === 21) || { name: 'Normala', percentage: 21 };

// The latest euro rate published by the National Bank: { rate: 5.3496, date: '2026-12-11' }, or null.
export async function bnrRate() {
  for (const address of BNR) {
    try {
      const answer = await fetch(address, { signal: AbortSignal.timeout(8000), headers: { accept: 'application/xml, text/xml' } });
      if (!answer.ok) continue;
      const xml = await answer.text();
      const date = /<Cube\s+date="(\d{4}-\d{2}-\d{2})"/.exec(xml), euro = /<Rate\s+currency="EUR"(?:\s+multiplier="(\d+)")?\s*>\s*([\d.]+)\s*<\/Rate>/.exec(xml);
      const rate = euro ? Number(euro[2]) / Number(euro[1] || 1) : 0;
      if (date && rate > 1 && rate < 20) return { rate, date: date[1] };
    } catch (error) { console.log('the BNR rate could not be read', address, String(error)); }
  }
  return null;
}
// "5,3496" or "5.3496" as typed by the importer -> 5.3496, or 0 when it is not a plausible rate
export function readRate(text) {
  const clean = String(text ?? '').trim().replace(',', '.');
  const rate = /^\d{1,2}(\.\d{1,6})?$/.test(clean) ? Number(clean) : 0;
  return rate > 1 && rate < 20 ? rate : 0;
}
export const showRate = (rate) => rate.toFixed(4).replace('.', ',');

// The lines an invoice gets for an offer, in euro cents: the ones written with the offer (data.factura), else, for
// an offer whose positions are single parts, those positions. Null when there is nothing to invoice line by line.
export function invoiceLines(offer) {
  const d = JSON.parse(offer.data);
  if (Array.isArray(d.factura) && d.factura.length) return d.factura;
  const positions = d.pozitii || [];
  if (!positions.length || positions.some((p) => p.sub?.length || !p.cod)) return null;
  const unit = (um) => (/set/i.test(um) ? 'set' : /kit/i.test(um) ? 'kit' : 'buc');
  return positions.map((p) => ({ cod: p.cod, den: p.den, um: unit(p.um), cant: p.cant, pret: p.unitar }));
}

// Euro cents to bani at a rate, rounded half up in whole numbers (no fractions of a ban are ever kept).
const toBani = (cents, rate) => Math.floor((cents * Math.round(rate * 10000) + 5000) / 10000);
// The same lines in lei, with what SmartBill will work out on each: value and VAT, in bani.
export function inLei(lines, rate, taxPercent) {
  const out = lines.map((l) => {
    const pret = toBani(l.pret, rate), valoare = pret * l.cant;
    return { ...l, pret, valoare, tva: Math.floor((valoare * Math.round(taxPercent * 100) + 5000) / 10000) };
  });
  // The amount to pay is the sum of the lines with their VAT. SmartBill then splits that amount into a value without
  // VAT and the VAT, which is why its "value without VAT" can be a few bani away from the sum of the lines' values.
  const total = out.reduce((sum, l) => sum + l.valoare + l.tva, 0), share = 10000 + Math.round(taxPercent * 100);
  const net = Math.floor((total * 10000 + share / 2) / share);
  return { lines: out, sum: out.reduce((sum, l) => sum + l.valoare, 0), net, tva: total - net, total };
}

// The lines of an invoice for a part of an order, in lei, in the shape inLei gives. "part" is null for the whole order,
// { kind: 'avans', percent } for an advance (one line: that share of the order's value without VAT), or
// { kind: 'rest', advance: { name, date, net, vat } } for the whole order with the advance taken off (every line of
// the order, then one line with the advance as it was invoiced, at minus one piece, so the amount to pay is the rest).
export function partLines(offer, rate, taxPercent, part = null) {
  const whole = inLei(invoiceLines(offer), rate, taxPercent);
  if (!part) return whole;
  const vat = (value) => Math.floor((value * Math.round(taxPercent * 100) + 5000) / 10000);
  let lines;
  if (part.kind === 'avans') {
    const value = Math.round((whole.sum * part.percent) / 100);
    lines = [{ cod: '', den: `Avans ${String(part.percent).replace('.', ',')} % pentru comanda nr. ${offer.number}`, um: 'buc', cant: 1, pret: value, valoare: value, tva: vat(value) }];
  } else lines = [...whole.lines, { cod: '', den: `Avans facturat cu factura ${part.advance.name}${part.advance.date ? ` din ${day(part.advance.date)}` : ''}`, um: 'buc', cant: -1, pret: part.advance.net, valoare: -part.advance.net, tva: -part.advance.vat }];
  const total = lines.reduce((sum, l) => sum + l.valoare + l.tva, 0), share = 10000 + Math.round(taxPercent * 100), net = Math.floor((total * 10000 + share / 2) / share);
  return { lines, sum: lines.reduce((sum, l) => sum + l.valoare, 0), net, tva: total - net, total };
}

// What is sent to SmartBill for an invoice: a draft, or a final one when "final" is true.
export function invoiceBody(env, { offer, client, series, tax, rate, rateDate, issueDate, dueDate, acceptedAt, final = false, part = null }) {
  const { lines } = partLines(offer, rate, Number(tax.percentage), part);
  const basis = acceptedAt ? `Conform ofertei nr. ${offer.number}, acceptată pe ${day(acceptedAt)}.` : `Conform ofertei nr. ${offer.number} din ${day(offer.issued)}.`;
  return {
    companyVatCode: cif(env),
    client: { name: client.name, vatCode: client.vatCode || '', regCom: client.regCom || '', address: client.address || '', isTaxPayer: Boolean(client.isTaxPayer),
      city: client.city || '', county: client.county || '', country: client.country || 'Romania', email: client.email || '', saveToDb: false },
    issueDate, seriesName: series, isDraft: !final, dueDate,
    currency: 'RON', language: 'RO', precision: 2, useStock: false,
    mentions: `${basis} Prețuri în lei la cursul de ${showRate(rate)} lei pentru 1 euro${rateDate ? ` (BNR, ${day(rateDate)})` : ''}.${part?.kind === 'avans' ? ' Factură de avans.' : part?.kind === 'rest' ? ` Din total s-a scăzut avansul facturat cu factura ${part.advance.name}.` : ''}`,
    // the account keeps no product codes, so the code leads the name, as on the invoices written by hand
    products: lines.map((l) => ({ name: [l.cod, l.den].filter(Boolean).join(' '), isDiscount: false, measuringUnitName: l.um, currency: 'RON', quantity: l.cant, price: l.pret / 100,
      isTaxIncluded: false, taxName: tax.name, taxPercentage: Number(tax.percentage), saveToDb: false, isService: false })),
  };
}

// Makes the invoice the body describes. Gives { ok, series, number, url, error, unsure }: "unsure" is true when
// SmartBill gave no answer at all, so nobody knows whether the invoice was made.
export async function createInvoice(env, body) {
  const got = await call(env, '/invoice', { method: 'POST', body: JSON.stringify(body) });
  if (!got.ok) return { ok: false, error: got.error, unsure: got.status === 0 };
  return { ok: true, series: String(got.body?.series || body.seriesName), number: String(got.body?.number || ''), url: /^https:\/\//.test(got.body?.url || '') ? got.body.url : '', error: '', unsure: false };
}

// Reverses an issued invoice: SmartBill makes its storno invoice, whole, on the day given. The same answer as createInvoice.
export async function reverseInvoice(env, series, number, issueDate) {
  const got = await call(env, '/invoice/reverse', { method: 'POST', body: JSON.stringify({ companyVatCode: cif(env), seriesName: series, number, issueDate }) });
  if (!got.ok) return { ok: false, error: got.error, unsure: got.status === 0 };
  return { ok: true, series: String(got.body?.series || series), number: String(got.body?.number || ''), url: /^https:\/\//.test(got.body?.url || '') ? got.body.url : '', error: '', unsure: false };
}

// The PDF of an issued invoice, as SmartBill prints it: its bytes, or null when it could not be fetched.
export async function invoicePdf(env, series, number) {
  try {
    const answer = await fetch(`${API}/invoice/pdf?cif=${encodeURIComponent(cif(env))}&seriesname=${encodeURIComponent(series)}&number=${encodeURIComponent(number)}`, { signal: AbortSignal.timeout(20000),
      headers: { authorization: `Basic ${btoa(`${env.SMARTBILL_EMAIL}:${env.SMARTBILL_TOKEN}`)}`, accept: 'application/octet-stream' } });
    const bytes = await answer.arrayBuffer();
    if (answer.ok && new TextDecoder('latin1').decode(bytes.slice(0, 5)) === '%PDF-') return bytes;
    console.log('smartbill gave no PDF for an invoice', answer.status, bytes.byteLength);
  } catch (error) { console.log('smartbill could not be reached for a PDF', String(error)); }
  return null;
}
