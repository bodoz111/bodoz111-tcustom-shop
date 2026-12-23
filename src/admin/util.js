// Small helpers shared by the admin and by the page a customer opens to accept an offer.
export const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

// 104463, 'EUR' -> "1.044,63 €"
export function money(cents, currency = 'EUR') {
  const [whole, part] = (Math.abs(cents) / 100).toFixed(2).split('.');
  return (cents < 0 ? '−' : '') + whole.replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ',' + part + (currency === 'EUR' ? ' €' : currency === 'RON' ? ' lei' : ' ' + currency);
}

// a random address-safe string; 16 bytes is 128 bits
export function token(bytes = 32) {
  const raw = crypto.getRandomValues(new Uint8Array(bytes));
  return btoa(String.fromCharCode(...raw)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// of a text, or of bytes (an ArrayBuffer)
export async function sha256(data) {
  const hash = await crypto.subtle.digest('SHA-256', typeof data === 'string' ? new TextEncoder().encode(data) : data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const now = () => new Date().toISOString();
export const later = (minutes) => new Date(Date.now() + minutes * 60000).toISOString();

const MONTHS = ['ianuarie', 'februarie', 'martie', 'aprilie', 'mai', 'iunie', 'iulie', 'august', 'septembrie', 'octombrie', 'noiembrie', 'decembrie'];
// '2026-12-11' -> "11 decembrie 2026"
export function day(ymd) {
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(ymd || '');
  return m ? `${Number(m[3])} ${MONTHS[Number(m[2]) - 1]} ${m[1]}` : '';
}
// an instant, shown on Romania's clock: "11 decembrie 2026, 21:40"
export function when(iso) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', year: 'numeric', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${Number(p.day)} ${MONTHS[Number(p.month) - 1]} ${p.year}, ${p.hour}:${p.minute}`;
}
// the calendar day of an instant on Romania's clock, as 2026-12-11 ('' for no instant)
export function dayOf(iso) {
  if (!iso) return '';
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Bucharest', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
// today's date on Romania's clock
export const today = () => dayOf(new Date().toISOString());

// a real calendar day written as 2026-12-18
export const isDay = (ymd) => /^\d{4}-\d{2}-\d{2}$/.test(ymd) && !Number.isNaN(Date.parse(`${ymd}T12:00:00Z`)) && new Date(`${ymd}T12:00:00Z`).toISOString().slice(0, 10) === ymd;
// A day as people here write it, 18.12.2026 (also 18/12/2026, 18-12-2026, 18.12.26, or 2026-12-18) -> '2026-12-18';
// '' when it is not a real day. Dates are typed as text in the admin: a browser's own date field shows the month
// first on a computer set to American English.
export function readDay(text) {
  const t = String(text ?? '').trim();
  if (isDay(t)) return t;
  const m = /^(\d{1,2})\s*[./-]\s*(\d{1,2})\s*[./-]\s*(\d{4}|\d{2})$/.exec(t);
  if (!m) return '';
  const ymd = `${m[3].length === 2 ? `20${m[3]}` : m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
  return isDay(ymd) ? ymd : '';
}
// '2026-12-18' -> '18.12.2026', for a field in which a day is typed
export const showDay = (ymd) => (isDay(ymd || '') ? `${ymd.slice(8, 10)}.${ymd.slice(5, 7)}.${ymd.slice(0, 4)}` : '');
// a field for a day: text, day first
export const dayField = (id, name, value, extra = '') => `<input type="text" id="${id}" name="${name}" value="${showDay(value)}" inputmode="numeric" maxlength="10" placeholder="zz.ll.aaaa" autocomplete="off"${extra}>`;
// '2026-12-18', 7 -> '2026-12-25'
export function plusDays(ymd, days) {
  const d = new Date(`${ymd}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
// whole days from one calendar day to another: ('2026-12-11', '2026-12-18') -> 7
export const daysBetween = (from, to) => Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86400000);
// "0751 129 101" or "+40 751 129 101" -> "40751129101", the form a WhatsApp link wants; '' when it is not a phone number
export function phoneDigits(text) {
  let digits = String(text ?? '').replace(/[^\d+]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1); else if (digits.startsWith('00')) digits = digits.slice(2); else if (digits.startsWith('0')) digits = `40${digits.slice(1)}`;
  return /^\d{9,15}$/.test(digits) ? digits : '';
}
// an e-mail address as people write one; this is a check against slips, not a proof that the address exists
export const isEmail = (text) => /^[^\s@<>(),;:"]+@[^\s@<>(),;:"]+\.[a-z]{2,}$/i.test(String(text ?? '')) && String(text).length <= 120;
// 1930000 -> "1,8 MB", 8388608 -> "8 MB"
export const size = (bytes) => (bytes >= 1048576 ? `${(bytes / 1048576).toFixed(1).replace(/\.0$/, '').replace('.', ',')} MB` : `${Math.max(1, Math.round(bytes / 1024))} kB`);

export const clean = (value, max) => String(value ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);

// only pages of this site may post here; a browser always names the origin of a POST
export function sameSite(request) {
  const from = request.headers.get('origin') || request.headers.get('referer');
  if (!from) return false;
  try { return new URL(from).host === new URL(request.url).host; } catch { return false; }
}
