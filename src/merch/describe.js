// What a product's page says about the product itself: the maker's own description of it (Printful's catalogue gives
// it in English, for shops to use), put in order for this shop, in English and in Romanian. Written once for each
// description, when the product is read from Printful; nothing is added to what the maker says.
import { aiReady, ask } from '../admin/generate.js';
import { clean } from '../admin/util.js';

const RULES = `You prepare the description of a product for Tcustom, an online shop in Romania that sells clothing and accessories printed with designs made for a school's community (its buyers are parents, older pupils and teachers); everything is made to order. You are given the maker's own description of the plain product, in English. Write the shop's description of it, in English and in Romanian.

Rules:
- Use only facts found in the description given. Never add a fact, a material, a number, a feature or a claim that is not there. If the description is thin, the result is short.
- Keep every fact a buyer needs: what the product is, the material and its composition, the fabric weight, the fit, how it is made, its sizes or dimensions, its capacity, how to care for it, and any warning about use or about choosing a size.
- Give measures in metric units only: centimetres, millimetres, grams, g/m², litres or millilitres. Convert what is given in inches, ounces, oz/yd², pounds or fluid ounces, rounding sensibly, and do not keep the imperial figure.
- Leave out: anything about designing, printing or selling the product yourself, "your design", "your brand", sales talk, where the plain product is sourced from, notes about print files, size tables, and any mention of Printful. The brand and model of the garment may be named once, plainly, as a fact.
- Do not describe the logo or the print: the shop says that itself.
- Romanian is what most buyers read, and it must read as written by a Romanian copywriter of a clothing shop, never as a translation. Write it from the facts, not from the English sentences: decide what a Romanian shop would say about this product and say that. Standard Romanian as written in Romania, with correct diacritics (ș and ț with a comma below), Romanian quotation marks („…”), a comma for decimals and a space before the unit (950 ml, 0,95 l, 180 g/m², 38 × 30 cm, 30 °C). Address nobody, use no exclamation marks and no superlatives.
  Read every Romanian sentence as if aloud; when a Romanian would not say it that way, write it again. Prefer verbs to strings of nouns, short sentences, and the plain word. What to avoid, and what to write instead:
  · "potrivit pentru zilnic" → "bun de purtat zi de zi"; "pentru utilizare zilnică" → "pentru fiecare zi"
  · "permite băut fără scurgeri" → "nu curge când bei din ea"; "permite", "oferă", "asigură", "dispune de" as all-purpose verbs → say what the thing does or has: "are", "ține", "se închide cu"
  · "oferă loc pentru lucrurile de zi cu zi" → "are loc pentru tot ce porți cu tine zilnic"
  · "face rucsacul comod la purtat" → "rucsacul se poartă comod"
  · "obiectele de valoare la păstrare sigură" → "buzunarul cu fermoar ține la adăpost lucrurile de valoare"
  · "ideal pentru", "perfect pentru", "versatil", "premium", "de înaltă calitate" → say plainly what it is good for, or leave it out
  · "durabil" for a thing that lasts → "rezistent"; "confort superior" → "comod"; "design" → "croială" for clothes, "formă" for objects
  · "acest produs", "acest articol" → name the thing (tricoul, hanoracul, șapca, rucsacul, cana)
  · "fermoar cu 2 cursoare cu tragere", "trăgătoare de fermoar" → "fermoar cu două cursoare"
  · strings of nouns ("ajustare a taliei cu șnur", "închidere cu fermoar a buzunarului") → "talie reglabilă cu șnur", "buzunar cu fermoar"
  The words of the trade: croială dreaptă / lejeră / pe corp, tiv, guler rotund, guler polo, manșete elastice, glugă cu șnur, buzunar tip cangur, fermoar, capse, cusătură dublă, bandă de întărire pe umeri, etichetă detașabilă, bumbac pieptănat, bumbac organic, poliester reciclat, interior scămoșat (for brushed fleece), material prespălat (pre-shrunk), talie elastică, șapcă cu calotă rigidă / moale, cozoroc curbat / drept, spate din plasă, închidere reglabilă cu capse, broderie, bretele căptușite și reglabile, compartiment pentru laptop, oțel inoxidabil, perete dublu, capac cu pai, mărime universală. Care: "se spală la 30 °C", "se spală de mână", "nu se usucă în uscător", "nu se pune în mașina de spălat vase", "nu se pune la microunde".
  The Romanian points of "specs" are short phrases of the same kind ("100% bumbac pieptănat", "Croială lejeră", "Se spală la 30 °C"), not sentences translated word for word.
- English: plain British English, with the same content.
- "text": one or two short paragraphs, 25 to 60 words in all, saying what the product is and what it is like to wear or use. "specs": the facts as short points, 3 to 10 of them, a few words each, with no full stop at the end.

Answer with one JSON object and nothing else, of this shape: {"en": {"text": [string], "specs": [string]}, "ro": {"text": [string], "specs": [string]}}`;
const PART = { type: 'object', additionalProperties: false, required: ['text', 'specs'], properties: { text: { type: 'array', items: { type: 'string' } }, specs: { type: 'array', items: { type: 'string' } } } };
const SCHEMA = { type: 'object', additionalProperties: false, required: ['en', 'ro'], properties: { en: PART, ro: PART } };

// a short mark of a description, to know when Printful has changed it; it carries the number of these rules too, so
// that a description written by older rules is written again at the next reading
const RULES_NO = 2;
export const markOf = (text) => { let h = 5381; for (let n = 0; n < text.length; n += 1) h = ((h * 33) ^ text.charCodeAt(n)) >>> 0; return `${text.length}-${h.toString(36)}-r${RULES_NO}`; };
const part = (p) => ({ text: (Array.isArray(p?.text) ? p.text : []).map((x) => clean(x, 600)).filter(Boolean).slice(0, 2), specs: (Array.isArray(p?.specs) ? p.specs : []).map((x) => clean(x, 160).replace(/\.$/, '')).filter(Boolean).slice(0, 10) });

// { en: { text, specs }, ro: { text, specs } }, or null when it could not be written now
export async function describe(env, title, description) {
  if (!aiReady(env) || description.length < 40) return null;
  const base = { model: env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 3000, system: RULES, messages: [{ role: 'user', content: `Product: ${title}\n\nThe maker's description:\n<<<\n${description}\n>>>` }] };
  let got = await ask(env, { ...base, output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } } });
  // should the API not take the schema as written, the rules alone ask for the same shape
  if (!got.ok && got.status === 400) got = await ask(env, base);
  if (!got.ok) return null;
  let out = null;
  try { out = JSON.parse(got.text.slice(got.text.indexOf('{'), got.text.lastIndexOf('}') + 1)); } catch { return null; }
  const about = { en: part(out?.en), ro: part(out?.ro) };
  return about.en.text.length || about.ro.text.length || about.en.specs.length ? about : null;
}

// ---- The same description in the shop's four later languages (Italian, Spanish, German, French), written from the
// English one the shop already shows: one question for a product gives all four. Nothing is added to what it says.
export const LATER = ['it', 'es', 'de', 'fr'];
const RULES_MORE = `You write the description of a product for Tcustom, an online shop that sells clothing and accessories printed with designs made for a school's community, in Italian, Spanish, German and French. You are given the shop's English description of one product: one or two short paragraphs ("text") and a list of short points ("specs").

Rules:
- Say exactly what the English says: every fact, figure and warning, and nothing more. Never add a fact, a material, a number, a feature or a claim. Keep the same number of paragraphs and the same number of points, in the same order.
- Each language must read as written by a copywriter of a clothing shop in that country, never as a translation. Take the facts and say them the way such a shop would; do not follow the English sentence word for word. Use the words of the trade in each language (for example "girocollo", "cappuccio con coulisse", "tasca a marsupio"; "cuello redondo", "capucha con cordón", "bolsillo canguro"; "Rundhalsausschnitt", "Kapuze mit Kordelzug", "Kängurutasche"; "col rond", "capuche à cordon", "poche kangourou").
- Address nobody (no "you"), use no exclamation marks, no superlatives and no sales talk.
- Measures stay metric, with a comma for decimals and a space before the unit (950 ml, 0,95 l, 180 g/m², 38 × 30 cm, 30 °C).
- Italian: standard Italian of Italy. Spanish: Spanish of Spain. German: standard German of Germany, with „…“ for quotations. French: French of France, with « … » for quotations.
- A brand or a model name of the garment stays as it is written. Never mention Printful.
- The points of "specs" are short phrases, a few words each, with no full stop at the end.

Answer with one JSON object and nothing else, of this shape: {"it": {"text": [string], "specs": [string]}, "es": {…}, "de": {…}, "fr": {…}}`;
const SCHEMA_MORE = { type: 'object', additionalProperties: false, required: LATER, properties: Object.fromEntries(LATER.map((l) => [l, PART])) };
const RULES_MORE_NO = 1;
// a mark of the English description a translation was made from: when the English is written again, so is the translation
export const moreMark = (english) => `${markOf(JSON.stringify([english?.text || [], english?.specs || []]))}-m${RULES_MORE_NO}`;
// does a catalogue product, as kept, still need its description in the later languages? One that has all four and no
// mark does not: its mark was lost when the prices were read again on 19 December 2026 (the reading keeps it now), and
// a description written again comes without the four languages, so it is caught by their absence.
export const needsMore = (product) => Boolean(product?.about?.en && (product.about.en.text?.length || product.about.en.specs?.length)) && (LATER.some((l) => !product.about[l]) || (Boolean(product.aboutMore) && product.aboutMore !== moreMark(product.about.en)));
// French sets a space that does not break before : ; ? ! and inside « »
const french = (text) => text.replace(/ ([:;?!»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');

// { it: { text, specs }, es: …, de: …, fr: … }, or null when it could not be written now
export async function translate(env, title, english) {
  if (!aiReady(env) || !english || !(english.text?.length || english.specs?.length)) return null;
  const base = { model: env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 5000, system: RULES_MORE, messages: [{ role: 'user', content: `Product: ${title}\n\nThe shop's English description:\n${JSON.stringify({ text: english.text || [], specs: english.specs || [] })}` }] };
  let got = await ask(env, { ...base, output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA_MORE } } });
  if (!got.ok && got.status === 400) got = await ask(env, base);
  if (!got.ok) return null;
  let out = null;
  try { out = JSON.parse(got.text.slice(got.text.indexOf('{'), got.text.lastIndexOf('}') + 1)); } catch { return null; }
  const more = Object.fromEntries(LATER.map((l) => { const p = part(out?.[l]); return [l, l === 'fr' ? { text: p.text.map(french), specs: p.specs.map(french) } : p]; }));
  // a language that came back empty, or with fewer points than the English has, is not kept: all four or nothing
  const whole = LATER.every((l) => more[l].text.length >= Math.min(1, (english.text || []).length) && more[l].specs.length >= Math.min(1, (english.specs || []).length));
  return whole ? more : null;
}
