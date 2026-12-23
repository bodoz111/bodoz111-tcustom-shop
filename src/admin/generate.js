// Text written through Anthropic's API (the shop's product descriptions, src/merch/describe.js). The key is the
// Cloudflare secret ANTHROPIC_API_KEY; it is never shown or logged.
import { clean } from './util.js';

const API = 'https://api.anthropic.com/v1/messages';
export const aiReady = (env) => Boolean(env.ANTHROPIC_API_KEY);

// One call: { ok, text, usage } or { ok: false, status, error } with the error in words the admin can show
export async function ask(env, body) {
  let answer;
  try {
    answer = await fetch(API, { method: 'POST', signal: AbortSignal.timeout(150000), body: JSON.stringify(body),
      headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': env.ANTHROPIC_VERSION || '2026-10-21', 'content-type': 'application/json' } });
  } catch (error) {
    console.log('anthropic could not be reached', String(error));
    return { ok: false, status: 0, error: 'Generarea nu a răspuns la timp. Încearcă din nou peste un minut.' };
  }
  const raw = await answer.text();
  let got = null;
  try { got = JSON.parse(raw); } catch { /* not JSON: an error page */ }
  if (!answer.ok) {
    console.log('anthropic refused a call', answer.status, raw.slice(0, 300));
    const why = answer.status === 401 || answer.status === 403 ? 'cheia nu este primită. Verifică secretul ANTHROPIC_API_KEY din Cloudflare'
      : answer.status === 429 ? 'prea multe cereri sau credit terminat. Verifică contul Anthropic și încearcă din nou peste un minut' : answer.status >= 500 ? 'serviciul este încărcat acum. Încearcă din nou peste un minut'
        : clean(got?.error?.message || `răspuns ${answer.status}`, 300);
    return { ok: false, status: answer.status, error: `Generarea a fost refuzată: ${why}.` };
  }
  if (got?.stop_reason === 'max_tokens') return { ok: false, status: 200, error: 'Răspunsul a ieșit prea lung și a fost tăiat. Împarte cererea în două și încearcă din nou.' };
  const text = (got?.content || []).filter((b) => b?.type === 'text').map((b) => b.text).join('');
  return text ? { ok: true, text, usage: got.usage || null } : { ok: false, status: 200, error: 'Generarea nu a dat niciun răspuns. Încearcă din nou.' };
}
