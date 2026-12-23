// Stripe, which takes the card payments of the shop: its API as this site uses it. The key is the Cloudflare secret
// STRIPE_SECRET_KEY (a test key until launch); STRIPE_WEBHOOK_SECRET proves that a payment notice comes from Stripe.
// Neither is ever shown or logged.
import { clean } from '../admin/util.js';

export const stripeMode = (env) => (/^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY || '') ? 'test' : /^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY || '') ? 'live' : '');
// Stripe reads forms, with what is inside something written as key[inner]
function flat(value, prefix, out) {
  for (const [key, inner] of Object.entries(value)) {
    const name = prefix ? `${prefix}[${key}]` : key;
    if (inner === null || inner === undefined || inner === '') continue;
    if (typeof inner === 'object') flat(inner, name, out); else out.append(name, String(inner));
  }
  return out;
}
export const formOf = (params) => flat(params, '', new URLSearchParams()).toString();
// One call: { ok, data, error }
export async function stripe(env, path, params = null, method = params ? 'POST' : 'GET') {
  if (!stripeMode(env)) return { ok: false, data: null, error: 'Cheia Stripe nu este pusă în Cloudflare (STRIPE_SECRET_KEY).' };
  try {
    const answer = await fetch(`https://api.stripe.com/v1${path}`, { method, headers: { authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, ...(params ? { 'content-type': 'application/x-www-form-urlencoded' } : {}) }, body: params ? formOf(params) : undefined, signal: AbortSignal.timeout(20000) });
    const data = await answer.json().catch(() => null);
    return answer.ok && data ? { ok: true, data, error: '' } : { ok: false, data: null, error: clean(data?.error?.message || `Stripe a răspuns ${answer.status}`, 300) };
  } catch (error) {
    return { ok: false, data: null, error: clean(`Stripe nu a răspuns: ${error?.message || error}`, 200) };
  }
}

const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
export async function sign(secret, text) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(text)));
}
// The notice Stripe sent, if its signature is right and it is at most five minutes old; otherwise null.
export async function noticeOf(env, payload, header, at = Date.now()) {
  if (!env.STRIPE_WEBHOOK_SECRET) return null;
  const parts = String(header || '').split(',').map((p) => p.trim().split('=')), time = parts.find(([k]) => k === 't')?.[1], given = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!/^\d+$/.test(time || '') || Math.abs(at / 1000 - Number(time)) > 300) return null;
  const right = await sign(env.STRIPE_WEBHOOK_SECRET, `${time}.${payload}`);
  // every character is compared, whatever the first difference
  const same = (a) => a.length === right.length && [...a].reduce((diff, ch, n) => diff | (ch.charCodeAt(0) ^ right.charCodeAt(n)), 0) === 0;
  if (!given.some(same)) return null;
  try { return JSON.parse(payload); } catch { return null; }
}
