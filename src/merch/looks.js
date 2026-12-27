// A "look" is one product the shop sells with one design on its front (on its back, where a zip splits the front:
// wares.js, mainPlace). Each look is shown in the colour the design goes best on and in two more, and its pictures
// are the partner's own mock-ups of exactly that: the master of the design placed in that one print area, and
// nothing else on the product. (A mock-up shows every print it
// is given, on every view: a front made together with a back and sleeves shows the sleeves printed too. The prints a
// buyer adds are therefore not part of a look: their picture is made for the very combination that buyer chose.)
//
// The partner makes few mock-ups a minute, so the looks are made in the background, a few a minute, by the timed job:
// the first products with every design, then every other product with one design, then the rest. One request carries
// all the colours that take the same version of the art (light products, dark products).
import { clean, now } from '../admin/util.js';
import { artFile, artSize, coloursOrder, fitIn } from './designs.js';
import { asking } from './make.js';
import { printful } from './printful.js';
import { areaOf } from './range.js';
import { catalogOne, keep, kept } from './store.js';
import { MAIN, WORN, fitKind, isWrap, mainPlace, settle, wareRead } from './wares.js';
import { colourSlug } from './words.js';

const MADE = 2;               // how looks are made now; a look made another way is made again (1: with the prints a
                              // buyer may add, which then showed on the front too)
const COLOURS = 3;            // colours a look is shown and sold in
const FRONT_PICTURES = 2;     // pictures kept of the front, for one colour: the product alone, then one more
const TRIES = 3;              // times a look is asked for before it is given up
const AGAIN = 10 * 60000;     // a look that failed waits this long for its next turn
const SLOW = 15 * 60000;      // a mock-up not ready after this long is asked for again
// The pace of the requests, as the partner was seen to count them on 27 December 2026 (the diary of the first hour):
// it takes two requests from a new store, then none until a minute has passed since the last one it took; a request
// half a minute after the second was refused each time, with "try again after" what was left of that minute. So two
// requests are sent one after the other, and the next two a minute and a little after the second.
const LIMIT = 2;              // requests the partner takes before it wants a rest
const RESET = 61500;          // the rest: this long since the last request it took
const STREAK = 3;             // the same refusal this many times in a row is not about one look: the making rests
const REST = 30 * 60000;
const FRESH = 20000;          // a mock-up is not looked for sooner than this after it was asked for (the partner says ten seconds)
const LETTER = { front: 'f', back: 'b' };

// ---- colours
const rgbOf = (cc) => { const m = /^#?([0-9a-f]{6})$/i.exec(String(cc || '').trim()); return m ? [0, 2, 4].map((i) => parseInt(m[1].slice(i, i + 2), 16)) : null; };
const light = ([r, g, b]) => { const f = (c) => { const x = c / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const DARK = /black|navy|charcoal|anthracite|dark|midnight|forest|maroon|burgundy|royal|brown|army|military|olive|purple/i;
// whether a product of this colour is a dark one: its prints are then the versions drawn for dark products
export function isDark(cc, name = '') { const rgb = rgbOf(cc); return rgb ? light(rgb) < 0.3 : DARK.test(name); }
function hsl([r, g, b]) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 510, d = max - min;
  if (!d) return [0, 0, l];
  const s = d / (l > 0.5 ? 510 - max - min : max + min), h = max === r ? ((g - b) / d + (g < b ? 6 : 0)) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
// The family of a colour, by its code (by its name where it has none): white, cream, grey, dgrey (a dark grey), black,
// navy, or the name of its hue
export function familyOf(cc, name = '') {
  const rgb = rgbOf(cc), n = String(name).toLowerCase();
  if (!rgb) return /white/.test(n) ? 'white' : /navy/.test(n) ? 'navy' : /black/.test(n) ? 'black' : /gr[ae]y|heather|ash/.test(n) ? 'grey' : /natural|cream|ecru|bone|ivory|oat|sand/.test(n) ? 'cream' : n || 'one';
  const [h, s, l] = hsl(rgb);
  if (l >= 0.93 && s <= 0.25) return 'white';
  if (l < 0.11) return 'black';
  if (s <= 0.07) return l < 0.42 ? 'dgrey' : l >= 0.9 ? 'white' : 'grey';
  if (h >= 200 && h <= 255 && l < 0.32) return 'navy';
  if (h >= 25 && h <= 70 && l >= 0.78) return 'cream';
  return h < 15 || h >= 345 ? 'red' : h < 40 ? 'orange' : h < 70 ? 'yellow' : h < 170 ? 'green' : h < 200 ? 'teal' : h < 255 ? 'blue' : h < 300 ? 'purple' : 'pink';
}
// what each usual family looks like, to take the nearest of several (the plain grey, not the darkest one)
const LIKE = { white: [255, 255, 255], navy: [31, 42, 68], grey: [169, 169, 173], black: [17, 17, 17], cream: [239, 230, 208], dgrey: [69, 69, 69] };
const far = (a, b) => (a && b ? (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 : 0);
// ... and what it is usually called: a colour called so comes before one that only looks so
const CALLED = { white: /^white$/i, navy: /navy/i, grey: /heather|gr[ae]y/i, black: /^black$/i, cream: /natural|cream|ecru|bone|ivory/i };
const nearest = (list, fam) => [...list].sort((a, b) => (CALLED[fam]?.test(a.c) ? 0 : 1) - (CALLED[fam]?.test(b.c) ? 0 : 1) || far(rgbOf(a.cc), LIKE[fam]) - far(rgbOf(b.cc), LIKE[fam]))[0];
// The colours one design is shown and sold in on one product: the one it goes best on, then two more, each of
// another family where the product has them: [{ c, cc, v, dark }]. "v" is the variant that stands for the colour in
// pictures: size M, or a middle size. A product not sold by colour gives one entry.
export function coloursFor(design, variants, most = COLOURS) {
  const by = new Map();
  for (const v of variants || []) { const k = v.c || ''; if (!by.has(k)) by.set(k, []); by.get(k).push(v); }
  const all = [...by.entries()].map(([c, list]) => { const mid = list.find((v) => v.s === 'M') || list[Math.floor((list.length - 1) / 2)]; return { c, cc: list[0].cc || '', v: mid.id, dark: isDark(list[0].cc, c), fam: familyOf(list[0].cc, c) }; });
  const out = [], take = (x) => { if (x && out.length < most && !out.includes(x)) out.push(x); };
  for (const fam of coloursOrder(design)) { const of = all.filter((x) => x.fam === fam); if (of.length) take(nearest(of, fam)); }
  for (const x of all) if (!out.some((o) => o.fam === x.fam)) take(x);
  for (const x of all) take(x);
  return out.map(({ fam, ...rest }) => rest);
}

// ---- what is asked of the partner
// The requests one look takes: its colours grouped by the version of the art they take and by their print area.
// [{ dark, vs: [variant], areas: [[place, [width, height]]] }], the place being the one a look of this product has;
// a colour with no print area there is left out.
export function partsOf(ware, print, colours) {
  const groups = new Map(), place = mainPlace(ware);
  for (const col of colours) {
    const area = areaOf(print, col.v, ware.places[place]), areas = area ? [[place, area]] : [];
    if (!area) continue;
    const sign = `${col.dark ? 'd' : 'l'}|${areas.map(([p, a]) => `${p}:${a.join('x')}`).join(',')}`;
    if (!groups.has(sign)) groups.set(sign, { dark: col.dark, vs: [], areas });
    groups.get(sign).vs.push(col.v);
  }
  return [...groups.values()];
}
// the files of one request: the design's master for that kind of product, placed in each area
export const filesOf = (design, ware, part, origin) => part.areas.map(([place, area]) => ({ place, type: ware.places[place], url: `${origin}/assets/merch/${artFile(design, part.dark)}`, position: fitIn(fitKind(ware.section, ware.places, place, ware.title), area, artSize(design)) }));

// ("single": the partner refuses kinds and views for this product; it is asked its plain way)
const wareOf = async (env, pf) => { const w = await env.DB.prepare(`SELECT w.pf, w.section, w.places, w.sold, w.rank, w.single, w.read_at, b.title FROM wares w JOIN bases b ON b.pf = w.pf WHERE w.pf = ?`).bind(pf).first(); return w ? { ...w, places: w.places ? JSON.parse(w.places) : null } : null; };
const saveLook = (env, pf, design, state, data, more = {}) => env.DB.prepare(`UPDATE looks SET state = ?, data = ?, at = ?, tries = ?, error = ? WHERE pf = ? AND design = ?`).bind(state, JSON.stringify({ ...data, m: MADE }), now(), more.tries ?? 0, more.error ?? null, pf, design).run();
// a look that could not be asked for or made: its next turn comes later; after a few times it is given up ("soft":
// the refusal is not about this look, so the turn does not count)
const failLook = (env, row, data, error, last = false, soft = false) => { const tries = (row.tries || 0) + (soft ? 0 : 1); return saveLook(env, row.pf, row.design, last || tries >= TRIES ? 'failed' : 'todo', { ...data, parts: null }, { tries, error: clean(error, 300) }); };

// Asks the partner for the next request: the one a look half asked for still waits for, else the first request of
// the look whose turn it is. Returns 'asked', 'none' (nothing waits), 'again' (something was settled: ask once more),
// { wait: seconds } when the partner says it was asked too often, or { failed: why, n } when it refused the request
// ("n" times in a row with the same words, counting from "streak").
async function askNext(env, origin, streak = { error: '', n: 0 }) {
  const half = await env.DB.prepare(`SELECT pf, design, data, tries FROM looks WHERE state = 'asked' AND data LIKE '%"task":null%' ORDER BY at LIMIT 1`).first();
  const row = half || await env.DB.prepare(`SELECT l.pf, l.design, l.data, l.tries FROM looks l JOIN wares w ON w.pf = l.pf JOIN bases b ON b.pf = l.pf WHERE l.state = 'todo' AND w.sold = 1 AND b.gone = 0 AND (l.at IS NULL OR l.at < ?) ORDER BY l.rank LIMIT 1`).bind(new Date(Date.now() - AGAIN).toISOString()).first();
  if (!row) return 'none';
  const ware = await wareOf(env, row.pf), data = row.data ? JSON.parse(row.data) : {};
  if (!ware?.places) { await failLook(env, row, data, 'produsul nu are loc de tipar', true); return 'again'; }
  // the product as the partner has it now: read whole the first time one of its looks is made (what an earlier
  // reading kept of it may hold the print areas of another technique)
  let product = ware.read_at ? await catalogOne(env, row.pf) : null;
  if (!product?.print) { const read = await wareRead(env, ware); if (!read.ok) { await failLook(env, row, data, `produsul nu a putut fi citit: ${read.error}`); return 'again'; } product = read.product; }
  if (!data.parts) {
    data.colours = coloursFor(row.design, product.variants);
    data.parts = partsOf(ware, product.print, data.colours).map((p) => ({ ...p, task: null, since: null, done: false }));
    data.colours = data.colours.filter((c) => data.parts.some((p) => p.vs.includes(c.v)));
    data.pics = {};
    // (made with the fit for round things: a look of a round thing made without it is made again)
    if (isWrap(ware.section, ware.title)) data.w = 1; else delete data.w;
    // (made with the print on the back, as a thing with a zip is: a look of such a thing made on the front is made again)
    if (mainPlace(ware) === 'back') data.z = 1; else delete data.z;
    if (!data.parts.length) { await failLook(env, row, data, `fără zonă de tipar pentru „${ware.places[mainPlace(ware)]}” la variantele alese`, true); return 'again'; }
  }
  const part = data.parts.find((p) => !p.task && !p.done);
  if (!part) { await saveLook(env, row.pf, row.design, 'asked', data, { tries: row.tries }); return 'again'; }
  const files = filesOf(row.design, ware, part, origin), body = { variant_ids: part.vs, format: 'jpg', width: 1000, files: files.map((f) => ({ placement: f.type, image_url: f.url, position: f.position })) };
  // the plain kind of picture; for the first products one more kind, with somebody wearing or holding the product
  const ask = ware.single ? {} : asking(product.print, files.map((f) => f.type), WORN.has(ware.section), MAIN.includes(row.pf) ? 1 : 0);
  const create = (what) => { requests += 1; return printful(env, `/mockup-generator/create-task/${row.pf}`, { method: 'POST', body: what }); };
  let got = await create({ ...body, ...ask });
  note(`cer ${row.pf} ${row.design} (${part.vs.length} culori): ${got.ok ? 'primit' : `${got.status} ${got.error}`}`);
  // a kind or a view the partner does not take for this product: asked again its plain way, and from now on so
  if (!got.ok && ask.option_groups && got.status !== 429 && /option/i.test(got.error || '')) {
    got = await create(body); delete ask.option_groups;
    note(`cer ${row.pf} ${row.design} fără feluri și unghiuri: ${got.ok ? 'primit' : `${got.status} ${got.error}`}`);
    if (got.ok) await env.DB.prepare(`UPDATE wares SET single = 1 WHERE pf = ?`).bind(row.pf).run();
  }
  if (!got.ok && (got.status === 429 || /too many|rate limit/i.test(got.error || ''))) return { wait: Math.min(180, Math.max(5, Number(/(\d+)\s*sec/i.exec(got.error || '')?.[1]) || 60)) };
  if (!got.ok || !got.result?.task_key) {
    const why = clean(got.error || 'răspuns fără cheie de sarcină', 300), n = streak.error === why ? streak.n + 1 : 1;
    await failLook(env, row, data, why, false, n >= STREAK);
    return { failed: why, n };
  }
  part.task = clean(got.result.task_key, 80); part.since = now(); part.plain = ask.option_groups?.[0] || '';
  await saveLook(env, row.pf, row.design, 'asked', data, { tries: row.tries });
  return 'asked';
}

// The pictures kept of a look, of what the partner made for one colour: the product alone, on a plain ground and
// seen from the side that carries the print ("side": front, or back), first (the partner's own first picture is
// often one with people in it), then one more: somebody wearing or holding it, else another view. On clothes
// ("strict") a view of another side is never taken.
const NEVER = /label|inside|detail|zoom|close/i, sideOfView = (v) => (/back/i.test(v) ? 'back' : /left/i.test(v) ? 'left' : /right/i.test(v) ? 'right' : 'front'), WORN_KIND = /\b(men'?s?|women'?s?|unisex|models?|person|people|kids?|youth|boys?|girls?|toddlers?|bab(y|ies)|couple'?s?|on[- ]body|lifestyle)\b/i;
export function frontPictures(mine, plain, strict, side = 'front') {
  const all = [];
  for (const m of mine) {
    const twin = (m.extra || []).find((x) => x.url && x.url === m.mockup_url);
    all.push({ url: m.mockup_url, kind: `${twin?.option_group || ''}`, view: `${twin?.option || twin?.title || ''}`, main: true });
    for (const x of m.extra || []) all.push({ url: x.url, kind: `${x.option_group || ''}`, view: `${x.option || x.title || ''}`, main: false });
  }
  const good = all.filter((x, n) => /^https:\/\//.test(x.url || '') && all.findIndex((y) => y.url === x.url) === n), front = (x) => !NEVER.test(x.view) && sideOfView(x.view) === side, named = new RegExp(`^${side}( \\d+)?$`, 'i');
  const alone = (x) => (plain ? x.kind === plain : !WORN_KIND.test(x.kind));
  const first = good.find((x) => alone(x) && named.test(x.view.trim())) || good.find((x) => alone(x) && front(x)) || good.find((x) => front(x)) || good[0];
  const second = good.find((x) => x !== first && !alone(x) && front(x)) || (strict ? null : good.find((x) => x !== first && x.kind === first?.kind)) || null;
  return [first, second].filter(Boolean).slice(0, FRONT_PICTURES).map((x) => x.url);
}

// Copies the pictures of one finished request into the site's file store, under names of their own, and returns
// them by colour and place: { <colour>: { f: [address] } }; null when the store takes no more files.
async function copyPictures(env, row, data, ware, part, mockups) {
  const out = {}, stamp = Date.now().toString(36), strict = WORN.has(ware.section);
  for (const v of part.vs) {
    const colour = data.colours.find((c) => c.v === v), slug = colourSlug(colour?.c || '') || 'one';
    out[slug] = {};
    for (const [place] of part.areas) {
      // (the partner's pictures of this place on this colour; all of the colour's, where one place alone was asked
      // for and the partner calls it otherwise in its answer)
      const type = ware.places[place], ofColour = mockups.filter((m) => !Array.isArray(m.variant_ids) || m.variant_ids.includes(v)), named = ofColour.filter((m) => m.placement === type);
      const mine = named.length ? named : ofColour, urls = frontPictures(mine, part.plain || '', strict, place === 'back' ? 'back' : 'front'), made = [];
      for (const [n, url] of urls.entries()) {
        const picture = await fetch(url, { signal: AbortSignal.timeout(20000) }).catch(() => null);
        if (!picture?.ok) continue;
        const name = `${row.design}-${slug}-${LETTER[place]}${n + 1}.jpg`;
        try { await env.FILES.put(`merch/b${row.pf}/${name}`, await picture.arrayBuffer()); } catch (error) { console.log('a picture could not be kept', String(error?.message || error)); return null; }
        made.push(`/shop/picture/b${row.pf}/${name}?v=${stamp}`);
      }
      if (made.length) out[slug][LETTER[place]] = made;
    }
  }
  return out;
}

// Looks whether the mock-ups asked for are ready, and keeps their pictures. Returns false when the making has to
// stop (the file store refuses files), with the reason kept in the state.
async function collect(env, fresh = FRESH) {
  const { results } = await env.DB.prepare(`SELECT pf, design, data, tries FROM looks WHERE state = 'asked' ORDER BY at LIMIT 4`).all();
  for (const row of results) {
    const data = JSON.parse(row.data), ware = await wareOf(env, row.pf);
    let changed = false, failed = '';
    for (const part of data.parts || []) {
      if (!part.task || part.done || Date.now() - Date.parse(part.since) < fresh) continue;
      const got = await printful(env, `/mockup-generator/task?task_key=${encodeURIComponent(part.task)}`);
      note(`întreb de ${row.pf} ${row.design}: ${got.ok ? got.result?.status : `${got.status} ${got.error}`}`);
      if (!got.ok) { if (got.status === 429) return true; part.fails = (part.fails || 0) + 1; changed = true; if (part.fails >= TRIES) failed = got.error; continue; }
      const status = got.result?.status;
      if (status === 'pending') { if (Date.now() - Date.parse(part.since) > SLOW) { part.task = null; part.fails = (part.fails || 0) + 1; changed = true; if (part.fails >= TRIES) failed = 'macheta nu a fost gata după trei încercări'; } continue; }
      if (status !== 'completed') { failed = clean(got.result?.error || status || 'macheta nu a fost făcută', 200); break; }
      const pics = await copyPictures(env, row, data, ware, part, got.result.mockups || []);
      if (!pics) { await keep(env, 'looks', { ...(await kept(env, 'looks', {})), on: false, error: 'Cloudflare nu a primit o poză în depozitul de fișiere. Pozele făcute până acum rămân.' }); return false; }
      // a colour whose front did not come is asked for again
      const letter = LETTER[part.areas[0]?.[0]] || 'f', whole = part.vs.every((v) => { const c = data.colours.find((x) => x.v === v); return pics[colourSlug(c?.c || '') || 'one']?.[letter]?.length; });
      for (const [slug, by] of Object.entries(pics)) data.pics[slug] = { ...(data.pics[slug] || {}), ...by };
      changed = true;
      if (whole) part.done = true; else { part.fails = (part.fails || 0) + 1; if (part.fails >= TRIES) failed = `partenerul nu a dat poza din față (a dat: ${[...new Set((got.result.mockups || []).map((m) => clean(m.placement, 30)))].join(', ') || 'nimic'})`; }
    }
    if (failed) await failLook(env, row, data, failed);
    else if ((data.parts || []).length && data.parts.every((p) => p.done)) await saveLook(env, row.pf, row.design, 'ready', data);
    else if (changed) await env.DB.prepare(`UPDATE looks SET data = ? WHERE pf = ? AND design = ?`).bind(JSON.stringify(data), row.pf, row.design).run();
  }
  return true;
}

// A short diary of what was asked of the partner and how it answered, kept with the state (the last forty lines):
// the way to see what pace the partner really allows. [time, what]
const diary = [];
// how many requests for mock-ups were sent to the partner (it counts every one, the refused ones too)
let requests = 0;
const note = (what) => { diary.push([new Date().toISOString().slice(11, 19), clean(what, 120)]); };

// How long to wait before the next request, by what the partner has taken since its last rest: { n, last }
export const burstWait = (burst, at, reset = RESET) => (!burst?.last || at - burst.last >= reset || burst.n < LIMIT ? 0 : burst.last + reset - at);
// ... and that count after it took one more
export const burstAfter = (burst, at, reset = RESET) => (!burst?.last || at - burst.last >= reset ? { n: 1, last: at } : { n: burst.n + 1, last: at });

// One minute of the making: what was asked is collected, then the requests the partner will take are sent.
// State kept under "looks": { on, origin, busy, pause, error, burst, streak, log }. "origin" is where the partner
// fetches the masters from; "burst" what it has taken since its last rest.
export async function looksTick(env, { reset = RESET, fresh = FRESH } = {}) {
  const state = await kept(env, 'looks', null), t = Date.now();
  if (!state?.on || !state.origin || !env.FILES || (state.busy && t < state.busy) || (state.pause && t < state.pause)) return;
  await keep(env, 'looks', { ...state, busy: t + 58000 });
  diary.length = 0;
  let pause = 0, error = state.error || '', burst = state.burst?.last ? { n: Number(state.burst.n) || 0, last: Number(state.burst.last) } : { n: 0, last: 0 }, streak = state.streak || { error: '', n: 0 };
  // what a request changed is kept at once: the next minute must know of it whatever becomes of this one
  const sent = async (n) => { for (let k = 0; k < n; k++) burst = burstAfter(burst, Date.now(), reset); await keep(env, 'looks', { ...(await kept(env, 'looks', {})), burst }); };
  try {
    await settle(env);
    // a look made the way looks were made before is made again
    await env.DB.prepare(`UPDATE looks SET state = 'todo', data = NULL, at = NULL, tries = 0, error = NULL WHERE state IN ('asked', 'ready', 'failed') AND (data IS NULL OR data NOT LIKE ?)`).bind(`%"m":${MADE}%`).run();
    // ... and so is a look of a thing with a zip that was made with the print on its front
    const { results: zips } = await env.DB.prepare(`SELECT w.pf, w.places, b.title FROM wares w JOIN bases b ON b.pf = w.pf WHERE w.sold = 1 AND b.title LIKE '%zip%'`).all();
    const backs = zips.filter((w) => mainPlace({ title: w.title, places: w.places ? JSON.parse(w.places) : null }) === 'back').map((w) => Number(w.pf));
    if (backs.length) await env.DB.prepare(`UPDATE looks SET state = 'todo', data = NULL, at = NULL, tries = 0, error = NULL WHERE state IN ('asked', 'ready') AND data NOT LIKE '%"z":1%' AND pf IN (${backs.join(',')})`).run();
    await env.DB.prepare(`UPDATE looks SET state = 'todo', data = NULL, at = NULL, tries = 0, error = NULL WHERE state IN ('asked', 'ready') AND data NOT LIKE '%"w":1%' AND pf IN (SELECT w.pf FROM wares w JOIN bases b ON b.pf = w.pf WHERE (w.section = 'cani' AND b.title NOT LIKE '%oaster%') OR b.title LIKE '%Bowl%')`).run();
    for (let turn = 0, asked = 0; turn < 8 && asked < LIMIT; turn++) {
      if (!(await collect(env, fresh))) return;
      // never more than the partner takes; what does not fit in this minute waits for the next
      const rest = burstWait(burst, Date.now(), reset);
      if (rest > 0) { if (Date.now() - t + rest > 50000) break; await new Promise((done) => setTimeout(done, rest)); if (!(await collect(env, fresh))) return; }
      const before = requests, did = await askNext(env, state.origin, streak), made = requests - before;
      if (did === 'none') break;
      // refused as too many: nothing more until the partner's own rest has passed, then it counts from nothing
      if (did?.wait) { pause = Date.now() + did.wait * 1000 + 1500; burst = { n: 0, last: 0 }; break; }
      if (did?.failed) {
        await sent(made); streak = { error: did.failed, n: did.n };
        if (did.n >= STREAK) { pause = Date.now() + REST; error = `Furnizorul a refuzat de ${STREAK} ori la rând: ${did.failed} Mai încerc peste o jumătate de oră.`; break; }
      }
      if (did === 'asked') { asked += 1; error = ''; streak = { error: '', n: 0 }; await sent(made); }
    }
  } catch (problem) { error = clean(String(problem?.message || problem), 300); console.log('the looks could not be made', error); } finally {
    const last = await kept(env, 'looks', {});
    const log = [...(Array.isArray(last.log) ? last.log : []), ...diary].slice(-40);
    if (last.on || !last.error) await keep(env, 'looks', { ...last, busy: 0, pause, error, burst, streak, log });
    else await keep(env, 'looks', { ...last, busy: 0, burst, streak, log });
  }
}

// What the admin shows of the making: the state, how many looks are in each state, the last ones that failed and
// the last ones made
export async function looksSeen(env) {
  const state = await kept(env, 'looks', null);
  const { results: counts } = await env.DB.prepare(`SELECT l.state, COUNT(*) AS n FROM looks l JOIN wares w ON w.pf = l.pf JOIN bases b ON b.pf = l.pf WHERE w.sold = 1 AND b.gone = 0 GROUP BY l.state`).all();
  const { results: failed } = await env.DB.prepare(`SELECT l.pf, l.design, l.state, l.tries, l.error, l.at, b.title FROM looks l JOIN bases b ON b.pf = l.pf WHERE l.error IS NOT NULL ORDER BY l.at DESC LIMIT 12`).all();
  const { results: made } = await env.DB.prepare(`SELECT l.pf, l.design, l.at, l.data, b.title FROM looks l JOIN bases b ON b.pf = l.pf WHERE l.state = 'ready' ORDER BY l.at DESC LIMIT 24`).all();
  const { results: sections } = await env.DB.prepare(`SELECT w.section, COUNT(*) AS n FROM wares w JOIN bases b ON b.pf = w.pf WHERE w.sold = 1 AND b.gone = 0 GROUP BY w.section`).all();
  return { state, counts: Object.fromEntries(counts.map((c) => [c.state, Number(c.n)])), failed, made, sections };
}
// the looks of one product, for the admin: every design, with its pictures
export async function looksOf(env, pf) {
  const { results } = await env.DB.prepare(`SELECT pf, design, state, tries, error, at, data FROM looks WHERE pf = ? ORDER BY rank`).bind(Number(pf) || 0).all();
  return results;
}
