// A buyer's own name on a product (the owner, 23 December 2026: "very, very important"; the engine also takes a number
// of up to three digits). On clothes the buyer chooses where: the back or a sleeve, up near the shoulder. Wherever the
// text goes it takes the place of the print that could be added there. It is written in one of five fonts
// (letters.js). A place costs one and a half times the print added in it (PERSONAL), rounded up to a whole leu.
// A text with a swear word is refused (urate.js). A product with a name on it is made for one buyer alone: it is the
// one kind of product that cannot be withdrawn from or returned, and the buyer ticks that he knows before paying.
import { FONT_KEYS, fontName, missingIn } from './draw.js';
import { itemByKey } from './range.js';
import { foul } from './urate.js';

export const PERSONAL = 1.5;       // times the price of the print added in the same place
export const NAME_MAX = 12, NUMBER_MAX = 3, MARK = 'text~';
// a place's letter and Printful's name for it, in the order they are offered and said
export const PLACES = [['b', 'back'], ['l', 'sleeve_left'], ['r', 'sleeve_right'], ['c', 'front']];
export const typeOf = (id) => (PLACES.find(([x]) => x === id) || [])[1];
const placesOf = (raw) => PLACES.map(([id]) => id).filter((id) => String(raw ?? '').includes(id)).join('');
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZĂÂÎȘȚÄÖÜẞÁÉÍÓÚÝÀÈÌÒÙÊÔÛÃÕÑËÏŸÇŒÆØÅĄĆĘŁŃŚŹŻČĎĚŇŘŠŤŮŽĹĽŔŐŰĐĀĒĢĪĶĻŅŪĖĮŲ';
const NAME_SIGNS = new Set([...LETTERS, ...'0123456789', ' ', '-', "'", '.']);

// A name as it is printed: capitals, the Romanian letters with their comma, one space between words
export const nameOf = (raw) => String(raw ?? '').normalize('NFC').toUpperCase().replace(/Ş/g, 'Ș').replace(/Ţ/g, 'Ț').replace(/[’`´‘]/g, "'").replace(/[‐‑–—]/g, '-').replace(/\s+/g, ' ').trim();
export const numberOf = (raw) => String(raw ?? '').replace(/\s+/g, '');
export const isToken = (x) => typeof x === 'string' && x.startsWith(MARK);
export const tokenOf = (t) => `${MARK}${t.n}~${t.d}~${t.fn}~${t.fd}~${t.at}`;

// What was asked, checked: { ok: true, text: { n, d, fn, fd, at } } (at: the places, as their letters) or { ok: false, why, sign?, font? } with why one of
// "none" (nothing written), "bad" (a sign that is not a letter, too long, a number that is not one),
// "sign" (the chosen font does not have a letter) and "foul" (a word that is not printed).
export function check(asked) {
  const n = nameOf(asked?.n), d = numberOf(asked?.d), fn = FONT_KEYS.includes(asked?.fn) ? asked.fn : FONT_KEYS[0], fd = FONT_KEYS.includes(asked?.fd) ? asked.fd : FONT_KEYS[0], at = placesOf(asked?.at);
  if (!n && !d) return { ok: false, why: 'none' };
  if ([...n].length > NAME_MAX || [...n].some((ch) => !NAME_SIGNS.has(ch)) || (n && ![...n].some((ch) => LETTERS.includes(ch) || /\d/.test(ch))) || !new RegExp(`^\\d{0,${NUMBER_MAX}}$`).test(d)) return { ok: false, why: 'bad' };
  const lost = n ? missingIn(fn, n) : [];
  if (lost.length) return { ok: false, why: 'sign', sign: lost[0], font: fontName(fn) };
  if (foul(n)) return { ok: false, why: 'foul' };
  return { ok: true, text: { n, d, fn, fd, at } };
}
export function textOf(token) {
  if (!isToken(token)) return null;
  const [n = '', d = '', fn = '', fd = '', at = ''] = token.slice(MARK.length).split('~'), got = check({ n, d, fn, fd, at });
  return got.ok && got.text.at ? got.text : null;
}
// "FRANCI 122"
export const shown = (t) => [t.n, t.d].filter(Boolean).join(' ');

// Where a product takes a text and what each place costs there: [{ id, type, cost, price, lei?, amount? }].
// A sleeve or the back: where the product lets a buyer add a logo, at twice that logo's price. The chest: where the
// product's own logo is printed there on a sheet of its own (not embroidered, not part of an all-over print), at
// the back's price, or the dearest place's where the back is not offered. Nothing where no logo can be added.
export function textPlaces(p) {
  const more = (n) => Math.ceil((n * PERSONAL) / 100 - 1e-9) * 100;   // up to a whole euro or leu
  const twice = (a) => ({ cost: a.cost, price: more(a.price), ...(a.lei > 0 ? { lei: more(a.lei) } : {}), ...(a.amount > 0 ? { amount: more(a.amount) } : {}) });
  const adds = (p?.adds || []).filter((a) => a.cost > 0 && a.price > 0), out = [];
  for (const [id, type] of PLACES) { const a = adds.find((x) => x.t === type); if (a) out.push({ id, type, ...twice(a) }); }
  const front = (itemByKey(p?.key)?.art || []).find(([place]) => place === 'front'), sheets = front ? (typeof front[1] === 'string' ? [front[1]] : Object.values(front[1])) : [];
  if (out.length && sheets.length && sheets.every((f) => String(f).startsWith('t-'))) { const like = out.find((x) => x.id === 'b') || [...out].sort((x, y) => y.price - x.price)[0]; out.push({ ...like, id: 'c', type: 'front', cost: 0 }); }
  return out;
}
// The line of a cart that carries a text: an "added print" of its own, named in the six languages, at the price of
// its places together; null where the product does not take a text in one of the places asked
export function textLine(p, text) {
  const offered = textPlaces(p), mine = [...text.at].map((id) => offered.find((x) => x.id === id));
  if (!mine.length || mine.some((x) => !x)) return null;
  const sum = (k) => mine.reduce((total, x) => total + (x[k] || 0), 0), all = (k) => mine.every((x) => x[k] > 0);
  const fonts = [text.n ? fontName(text.fn) : '', text.d ? fontName(text.fd) : ''].filter(Boolean).filter((x, i, list) => list.indexOf(x) === i).join(', ');
  // (the maker asks nothing more for a text on the chest: the line still says a cent, so a discount code counts it)
  return { t: tokenOf(text), cost: Math.max(1, sum('cost')), price: sum('price'), ...(all('lei') ? { lei: sum('lei') } : {}), ...(all('amount') ? { amount: sum('amount') } : {}), text, types: mine.map((x) => x.type),
    said: Object.fromEntries(Object.entries(P).map(([lang, w]) => [lang, `${w.line}: ${shown(text)} (${fonts}; ${mine.map((x) => w.place[x.id]).join(', ')})`])) };
}

// A product always carries its design: where the text takes the chest,
// the logo must stand somewhere else, either the product's own in another place or one the buyer adds. "types" are
// the places the text takes, "o" the prints of the cart's line.
export const ownLogoElsewhere = (key, types = ['front']) => (itemByKey(key)?.art || []).some(([place]) => place !== 'front' && !types.includes(place));
export const keepsLogo = (key, types, o) => !types.includes('front') || ownLogoElsewhere(key, types) || o.some((a) => !a.text);

// The address of a text's print file. It is made when it is asked for, from what the address itself says, and the
// address is signed with a key made from the shop's own maker key (never shown, never logged), so nobody else can
// have a text drawn under the shop's name.
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));
const signed = async (env, body) => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`tcustom-merch-text:${env.PRINTFUL_TOKEN || ''}:${body}`))).slice(0, 32);
export async function fileAddress(env, origin, text, [aw, ah], ink) {
  const body = b64(JSON.stringify({ ...text, w: Math.round(aw), h: Math.round(ah), ink }));
  return `${origin}/shop/print/${await signed(env, body)}/${body}.png`;
}
// { text, area, ink } of a file address's two parts, or null when the signature is not the shop's
export async function fileAsked(env, sig, body) {
  if (!/^[a-f0-9]{32}$/.test(sig) || (await signed(env, body)) !== sig) return null;
  try {
    const { n, d, fn, fd, at, w, h, ink } = JSON.parse(unb64(body)), got = check({ n, d, fn, fd, at });
    return got.ok && w >= 100 && h >= 100 && w <= 6000 && h <= 7200 ? { text: got.text, area: [w, h], ink: ink === 'black' ? 'black' : 'white' } : null;
  } catch { return null; }
}

// The words of the personalising
export const P = {
  ro: { needLogo: 'Cu textul pe piept, produsul rămâne fără design. Alege alt loc pentru text sau bifează și un logo în alt loc.',
    where: 'Unde se imprimă', place: { b: 'pe spate', l: 'pe mâneca stângă', r: 'pe mâneca dreaptă', c: 'pe piept' }, placeNote: { c: 'în locul designului' }, needPlace: 'Bifează cel puțin un loc.',
    h: 'Pune-ți numele', lead: 'Scrie numele și alege unde se imprimă.', name: 'Nume', number: 'Număr', nameHint: `cel mult ${NAME_MAX} semne`, numberHint: `1–${NUMBER_MAX} cifre`, fontName: 'Fontul numelui', fontNumber: 'Fontul numărului',
    show: 'Așa se imprimă', showNote: 'Previzualizare. Mărimea reală ține de mărimea produsului.', noReturn: 'O piesă cu nume se face doar pentru tine: nu poate fi returnată și nu are drept de retragere. Dacă ajunge greșită sau cu defect, o rezolvăm pe garanție.',
    bad: 'Scrie doar litere, cifre, spațiu, cratimă, apostrof sau punct; numărul are cel mult trei cifre.', sign: (ch, font) => `Fontul ${font} nu are semnul „${ch}”. Alege alt font pentru nume.`, foul: 'Textul acesta nu se poate imprima. Scrie altceva.', wait: 'Așteaptă previzualizarea, apoi adaugă în coș.',
    line: 'Nume',
    sure: (texts) => `Am verificat textul: ${texts}. Știu că o piesă cu nume nu poate fi returnată.`, needSure: 'Bifează că ai verificat numele.',
    mail: 'Piesele cu nume sunt făcute doar pentru tine: nu pot fi returnate și nu au drept de retragere.' },
  en: { needLogo: 'With the text on the chest the product has no design left. Choose another place for the text, or tick a logo in another place too.',
    where: 'Where it is printed', place: { b: 'on the back', l: 'on the left sleeve', r: 'on the right sleeve', c: 'on the chest' }, placeNote: { c: 'in place of the design' }, needPlace: 'Tick at least one place.',
    h: 'Add your name', lead: 'Write the name and choose where it is printed.', name: 'Name', number: 'Number', nameHint: `up to ${NAME_MAX} characters`, numberHint: `1–${NUMBER_MAX} digits`, fontName: 'Font of the name', fontNumber: 'Font of the number',
    show: 'How it prints', showNote: 'Preview. The real size depends on the size of the product.', noReturn: 'A piece with a name on it is made only for you: it can’t be returned and has no right of withdrawal. If it arrives wrong or faulty, the legal guarantee still covers it.',
    bad: 'Use only letters, digits, a space, a hyphen, an apostrophe or a full stop; the number has at most three digits.', sign: (ch, font) => `The ${font} font has no “${ch}”. Choose another font for the name.`, foul: 'This text cannot be printed. Write something else.', wait: 'Wait for the preview, then add to the basket.',
    line: 'Name',
    sure: (texts) => `I have checked the text: ${texts}. I know a piece with a name on it can’t be returned.`, needSure: 'Tick that you have checked the name.',
    mail: 'Pieces with a name on them are made only for you: they can’t be returned and have no right of withdrawal.' },
};
