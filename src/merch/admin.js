// The merch area of the admin, kept apart from parts and motorcycles: its orders, its products, the range proposed
// for the shop with Printful's prices and the selling prices that follow from them, and its settings.
// /admin/merch (orders), /admin/merch/produse, /admin/merch/gama, /admin/merch/setari.
import { crumbs, panel, told } from '../admin/pages.js';
import { seriesList, smartbillReady } from '../admin/smartbill.js';
import { clean, esc, money, showDay, when } from '../admin/util.js';
import { approvalDocument, approvalPage } from './approval.js';
import { CARRY_STEP, CARRY_WAIT, carryKept, carryOn, carryStart } from './carry.js';
import { catalogRows, catalogSeen, listCatalog, readCatalog } from './catalog.js';
import { looksOf, looksSeen } from './looks.js';
import { DEPTS, settle } from './wares.js';
import { aboutParts, makeProducts, picturesStep } from './make.js';
import { leadWith, unplain, unsorted } from './lead.js';
import { fulfil, letterOf, letterTrial, orderOf, seriesOf } from './orders.js';
import { aiReady } from '../admin/generate.js';
import { LATER, describe, markOf, moreMark, needsMore, translate } from './describe.js';
import { linkNotices, noticesState, relinkNotices, shipLetterOf, shipLetterTrial } from './notice.js';
import { catalogProduct, printFiles, printfulReady, sizeGuide, storeName } from './printful.js';
import { P, fileAddress, typeOf } from './personal.js';
import { DESIGNS, RANGE, RULE, SECTIONS, TIMES, VAT, areaOf, choose, darkOn, itemByKey, retail, retailLei, timesOf } from './range.js';
import { keepStock, outNow, stockAll } from './stock.js';
import { catalogKept, catalogOne, deliversTo, keep, keepAbout, keepCatalog, kept } from './store.js';
import { CODE_FLOOR, codeSaid, codeSave, codeState, codeSwitch, codesKept } from './codes.js';
import { UNION_CAP, UNION_NEAR, unionSaid, unionSales } from './union.js';
import { COUNTRIES, PATH, colourName, colourSlug, price, sizeName } from './words.js';

const AT_ONCE = 1;                  // catalogue products read from Printful in one go: their answers are large
// The products made before the range last changed: their print files are others now (another logo), or the range no
// longer has them. Their pictures show what is no longer sold until the products are made again from the range.
const outdated = (rows) => rows.filter((p) => { const entry = itemByKey(p.key); return !entry || (Boolean(p.art) && p.art !== JSON.stringify(entry.art)); });
const TABS = [['comenzi', '/admin/merch', 'Comenzi'], ['produse', '/admin/merch/produse', 'Produse'], ['gama', '/admin/merch/gama', 'Gamă'], ['catalog', '/admin/merch/catalog', 'Catalog'], ['poze', '/admin/merch/poze', 'Poze'], ['setari', '/admin/merch/setari', 'Setări']];
const tabs = (at) => `<nav class="tabs kinds" aria-label="Magazinul">${TABS.map(([key, to, label]) => `<a href="${to}"${key === at ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
const frame = (at, title, lead, body) => `<div class="top"><h1>${title}</h1></div>
<div class="bar2 left">
${tabs(at)}
</div>
<p class="lead">${lead}</p>
${body}`;
const span = (low, high, currency) => (low === high ? money(low, currency) : `${money(low, currency)} – ${money(high, currency)}`);
const times = (value, otherwise = TIMES) => { const n = Number(String(value ?? '').replace(',', '.')); return n >= 1 && n <= 5 ? Math.round(n * 100) / 100 : otherwise; };

// the importer's choices on the range: { <key>: { off: true, x: 1.6 } } (an entry is in, at the rule's multiplier, unless said otherwise)
const choices = (env) => kept(env, 'gama', {});
// what Stripe key is in place, told by how it starts, never shown
const stripeKind = (env) => (/^(sk|rk)_test_/.test(env.STRIPE_SECRET_KEY || '') ? 'test' : /^(sk|rk)_live_/.test(env.STRIPE_SECRET_KEY || '') ? 'live' : env.STRIPE_SECRET_KEY ? 'altfel' : '');

async function rangePage(env, params) {
  const [catalog, chosen, reading, curs, describing] = await Promise.all([catalogKept(env), choices(env), kept(env, 'citire', null), kept(env, 'curs', null), kept(env, 'descrieri', null)]);
  const texts = described(catalog, describing?.from || ''), translating = await kept(env, 'traduceri', null), more = translatable(catalog);
  const lei = (cents) => `${cents / 100} lei`, leiSpan = (low, high) => (low === high ? lei(low) : `${lei(low)} – ${lei(high)}`);
  const read = RANGE.filter((i) => catalog[i.pf]).length, said = params.get('spus');
  let ins = 0, total = 0;
  const row = (i) => {
    const c = catalog[i.pf], mine = chosen[i.key] || {}, x = timesOf(i, chosen), on = !mine.off;
    const got = c ? choose(i, c.product) : null, costs = got?.variants.map((v) => v.cost) || [], currency = c?.product.currency || 'EUR';
    if (on) { ins += 1; if (costs.length) total += 1; }
    const state = !c ? '<span class="chip">necitit</span>' : !i.art && costs.length ? '<span class="chip">așteaptă fișierele de tipar</span>' : !costs.length ? '<span class="chip refuzata">nu se face în Europa</span>' : got.missing.length ? `<span class="chip">lipsesc: ${esc(got.missing.join(', '))}</span>` : '<span class="chip acceptata">în Europa</span>';
    return `<tr><td class="n"><input type="checkbox" name="in" value="${esc(i.key)}"${on ? ' checked' : ''} aria-label="Păstrează ${esc(i.ro)} în gamă"></td>
<td><b>${esc(i.ro)}</b><small>${c ? esc(c.product.title) : `produsul Printful ${i.pf}`}${i.colours.length ? `; ${esc(i.colours.join(', '))}` : ''}</small><small>${esc(i.logo)}</small></td>
<td class="n" data-l="Cost Printful"><span class="nw">${costs.length ? span(Math.min(...costs), Math.max(...costs), currency) : '–'}</span></td>
<td class="n" data-l="Înmulțit cu"><input type="text" class="qty" name="x_${esc(i.key)}" value="${String(x).replace('.', ',')}" inputmode="decimal" maxlength="4" aria-label="De câte ori costul, la ${esc(i.ro)}"></td>
<td class="n" data-l="Preț de vânzare"><b>${costs.length ? span(retail(Math.min(...costs), x), retail(Math.max(...costs), x), currency) : '–'}</b>${costs.length && curs?.rate ? `<small>${leiSpan(retailLei(Math.min(...costs), x, curs.rate), retailLei(Math.max(...costs), x, curs.rate))}</small>` : ''}</td>
<td data-l="Stare">${state}</td></tr>`;
  };
  const sections = SECTIONS.map(([key, name]) => `<h3>${esc(name)}</h3>
<div class="scroll"><table class="lines parts-t merch-t"><thead><tr><th class="n">În gamă</th><th>Produs</th><th class="n">Cost Printful</th><th class="n">Înmulțit cu</th><th class="n">Preț de vânzare</th><th>Stare</th></tr></thead><tbody>
${RANGE.filter((i) => i.section === key).map(row).join('\n')}
</tbody></table></div>`).join('\n');
  const currencies = [...new Set(Object.values(catalog).map((c) => c.product.currency))];
  const body = `${told({ salvat: 'Alegerea a fost salvată.', citit: 'Am citit prețurile din Printful.', descris: 'Descrierile au fost rescrise. Apasă „Fă din nou produsele din gamă” în Produse, ca să apară în magazin.' }[said])}${told(translating?.error && !translating.on ? translating.error : '', true)}${told(describing?.error && !describing.on ? describing.error : '', true)}${told(reading?.error && !reading.on ? `Citirea s-a oprit: ${reading.error}` : '', true)}${told(currencies.some((c) => c !== 'EUR') && currencies.length ? `Printful dă prețurile în ${currencies.join(', ')}, nu în EUR. Magazinul vinde în euro: schimbă moneda magazinului Tcustom în Printful, apoi citește din nou.` : '', true)}
${panel('Prețurile din Printful', `<p>${read === RANGE.length ? `Toate cele ${RANGE.length} produse sunt citite${reading?.at ? `, ultima dată pe ${esc(when(reading.at))}` : ''}.` : `${read} din ${RANGE.length} produse citite.`}${reading?.on ? ' Citesc acum, pagina se reîncarcă singură.' : ''}</p>
<p>${describing?.on ? `Rescriu descrierile produselor: ${texts.ids.length - texts.left.length} din ${texts.ids.length}. Pagina se reîncarcă singură.` : describing?.at ? `Descrierile produselor au fost rescrise ultima dată pe ${esc(when(describing.at))}.` : 'Descrierile produselor sunt cele scrise la prima citire.'}</p>
<form method="post" action="/admin/merch/gama" class="acts">${read && read < RANGE.length ? `<button class="btn lime" name="fa" value="citeste-noi"${printfulReady(env) ? '' : ' disabled'}>Citește doar produsele noi</button>` : ''}<button class="btn${read ? ' ghost' : ' lime'}" name="fa" value="citeste"${printfulReady(env) ? '' : ' disabled'}>${read ? 'Citește din nou prețurile' : 'Citește prețurile din Printful'}</button>${read ? `<button class="btn ghost" name="fa" value="descrie"${aiReady(env) && !reading?.on && !describing?.on && !translating?.on ? '' : ' disabled'}>Rescrie descrierile</button>` : ''}</form>
<p class="note">Costul este prețul Printful pentru produs, cu locurile de tipar plătite în plus, fără TVA. Prețul de vânzare este costul înmulțit cu ${String(TIMES).replace('.', ',')} (cifra din dreptul fiecărui produs se poate schimba), plus TVA ${VAT} %, rotunjit în sus la ,90. Transportul se adaugă la comandă, la cost.</p>
<p class="note">În România prețurile se arată și se plătesc în lei: aceeași regulă, la cursul BNR din ziua în care faci produsele, rotunjit în sus la lei întregi terminați în 9 (în 4 sau 9 sub 50 de lei). ${curs?.rate ? `Cursul folosit acum: ${String(curs.rate.toFixed(4)).replace('.', ',')} lei, din ${esc(curs.date || '')}.` : 'Cursul se citește când faci produsele.'}</p>`, { no: '1', aside: `${read} din ${RANGE.length}` })}
<form method="post" action="/admin/merch/gama">
${panel('Gama propusă', `${sections}
<p class="note">Debifează ce nu vrei în magazin. Unde dublul dă un preț prea mare, scrie alt înmulțitor doar la produsul acela, de exemplu 1,6.</p>
<div class="acts"><button class="btn lime" name="fa" value="salveaza">Salvează alegerea</button></div>`, { no: '2', aside: `${ins} în gamă` })}
</form>
${panel('Datele de tipar', `<p>Pentru fișierele de tipar am nevoie de mărimile exacte ale zonelor de tipar din contul tău. Le găsești adunate într-o pagină, ca text de copiat.</p><div class="acts"><a class="btn ghost" href="/admin/merch/tipar"${read ? '' : ' aria-disabled="true"'}>Deschide datele de tipar</a></div><p class="note">Când gama e cum o vrei, mergi la <a href="/admin/merch/produse">Produse</a> și fă produsele din ea.</p>`, { no: '3', state: 'later' })}`;
  return { title: 'Magazin: gama', body: frame('gama', 'Gama magazinului', 'Produsele propuse, cu prețul Printful din contul tău și prețul de vânzare care rezultă.', body), refresh: reading?.on || describing?.on || translating?.on ? '/admin/merch/gama?continua=da' : '' };
}

// Reads from Printful the next catalogue products the range needs and has not got since the reading started
async function readOn(env) {
  const reading = await kept(env, 'citire', null);
  if (!reading?.on) return;
  const catalog = await catalogKept(env), ids = [...new Set(RANGE.map((i) => i.pf))].filter((id) => !catalog[id] || catalog[id].at < reading.from);
  for (const id of ids.slice(0, AT_ONCE)) {
    const got = await catalogProduct(env, id);
    if (!got.ok) return keep(env, 'citire', { ...reading, on: false, error: got.error });
    // where the product is printed, for the variants of the colours the range wants (all of them, when it names none)
    const colours = new Set(RANGE.filter((i) => i.pf === id).flatMap((i) => i.colours.map((c) => c.toLowerCase()))), open = RANGE.some((i) => i.pf === id && !i.colours.length);
    const print = await printFiles(env, id, got.product.variants.filter((v) => open || colours.has(v.c.toLowerCase())).map((v) => v.id));
    // and its size guide, in centimetres, for the product's page
    const guide = await sizeGuide(env, id).catch(() => null);
    // and the shop's description of it, written once from the maker's own words (again only when those change)
    const old = catalog[id]?.product, mark = markOf(got.product.desc || '');
    const about = old?.about && old.aboutOf === mark ? old.about : (await describe(env, got.product.title, got.product.desc || '').catch(() => null)) || old?.about || null;
    await keepCatalog(env, { ...got.product, ...(old?.single ? { single: true } : {}), print: print.print, printError: print.error, ...(guide ? { guide } : {}), ...(about ? { about, aboutOf: about === old?.about ? old.aboutOf : mark, ...(about === old?.about && old.aboutMore ? { aboutMore: old.aboutMore } : {}) } : {}) });
    // and which of its variants Europe is out of just now: the shop hides them until their stock returns
    await keepStock(env, id, got.product.out || []);
  }
  if (ids.length <= AT_ONCE) await keep(env, 'citire', { from: reading.from, at: new Date().toISOString(), on: false, error: '' });
}
// Writes again the descriptions of the range's products, by the rules of describe.js as they stand now, from the
// maker's own words kept at the last reading: two products in one go, nothing asked of Printful
const described = (catalog, from) => { const ids = [...new Set(RANGE.map((i) => i.pf))].filter((id) => (catalog[id]?.product.desc || '').length >= 40); return { ids, left: ids.filter((id) => !(catalog[id].product.aboutAt >= from)) }; };
async function describeOn(env) {
  const state = await kept(env, 'descrieri', null);
  if (!state?.on) return;
  const catalog = await catalogKept(env), { left } = described(catalog, state.from), now = left.slice(0, 2);
  const made = await Promise.all(now.map(async (id) => {
    const p = catalog[id].product, about = await describe(env, p.title, p.desc).catch(() => null);
    if (about) await keepAbout(env, { ...p, about, aboutOf: markOf(p.desc), aboutAt: new Date().toISOString() });
    return Boolean(about);
  }));
  if (made.some((ok) => !ok)) return keep(env, 'descrieri', { ...state, on: false, error: 'O descriere nu a putut fi scrisă acum. Apasă din nou „Rescrie descrierile”: continuă de unde a rămas.' });
  if (left.length <= now.length) await keep(env, 'descrieri', { from: state.from, at: new Date().toISOString(), on: false, error: '' });
}
// The descriptions in the four later languages (Italian, Spanish, German, French), written from the English ones the
// shop shows: two products in one go. Each is also written at once into the shop's own products made from that
// catalogue product, so the shops in those languages show it without the products being made again.
const translatable = (catalog) => { const ids = [...new Set(RANGE.map((i) => i.pf))].filter((id) => { const en = catalog[id]?.product.about?.en; return Boolean(en && (en.text?.length || en.specs?.length)); }); return { ids, left: ids.filter((id) => needsMore(catalog[id].product)) }; };
async function translateOn(env) {
  const state = await kept(env, 'traduceri', null);
  if (!state?.on) return;
  const catalog = await catalogKept(env), { left } = translatable(catalog), now = left.slice(0, 2);
  const made = await Promise.all(now.map(async (id) => {
    const p = catalog[id].product, more = await translate(env, p.title, p.about.en).catch(() => null);
    if (!more) return false;
    const about = { ...p.about, ...more };
    await keepAbout(env, { ...p, about, aboutMore: moreMark(p.about.en) });
    const parts = aboutParts(about), rows = (await env.DB.prepare(`SELECT key, data FROM merch_products`).all()).results;
    for (const r of rows) {
      const d = JSON.parse(r.data);
      if (Number(d.pf) !== Number(id)) continue;
      // Romanian and English stay as the product has them: only the later languages are added
      const next = { ...d, about: { ...d.about, ...Object.fromEntries(LATER.map((l) => [l, parts.about[l]])) }, specs: { ...d.specs, ...Object.fromEntries(LATER.map((l) => [l, parts.specs[l]])) } };
      await env.DB.prepare(`UPDATE merch_products SET data = ? WHERE key = ?`).bind(JSON.stringify(next), r.key).run();
    }
    return true;
  }));
  if (made.some((ok) => !ok)) return keep(env, 'traduceri', { on: false, error: 'O descriere nu a putut fi tradusă acum. Apasă din nou „Tradu descrierile”: continuă de unde a rămas.' });
  if (left.length <= now.length) await keep(env, 'traduceri', { at: new Date().toISOString(), on: false, error: '' });
}
async function saveRange(env, form) {
  const what = form.get('fa');
  if (what === 'tradu') { await keep(env, 'traduceri', { on: true, error: '' }); return '/admin/merch/gama?continua=da'; }
  // the descriptions written again; after a stop, from where it stopped
  if (what === 'descrie') { const old = await kept(env, 'descrieri', null); await keep(env, 'descrieri', { from: old?.error && old.from ? old.from : new Date().toISOString(), on: true, error: '' }); return '/admin/merch/gama?continua=da'; }
  if (what === 'citeste') { await keep(env, 'citire', { from: new Date().toISOString(), on: true, error: '' }); return '/admin/merch/gama?continua=da'; }
  // only the products added to the range since the last reading: the others keep what was read
  if (what === 'citeste-noi') { await keep(env, 'citire', { ...((await kept(env, 'citire', null)) || {}), from: '', on: true, error: '' }); return '/admin/merch/gama?continua=da'; }
  const ins = new Set(form.getAll('in')), chosen = { _rule: RULE };
  for (const i of RANGE) { const own = i.times || TIMES, x = times(form.get(`x_${i.key}`), own), entry = { ...(ins.has(i.key) ? {} : { off: true }), ...(x !== own ? { x } : {}) }; if (Object.keys(entry).length) chosen[i.key] = entry; }
  await keep(env, 'gama', chosen);
  return '/admin/merch/gama?spus=salvat';
}

// "1 produs", "6 produse", "27 de țări": Romanian puts "de" after the numbers from 20 on that do not end in 1 to 19
const counted = (n, one, many) => `${n} ${n === 1 ? one : `${n >= 20 && (n % 100 === 0 || n % 100 >= 20) ? 'de ' : ''}${many}`}`;
async function settingsPage(env, params, origin) {
  const open = await kept(env, 'deschis', false), check = params.get('verifica') === 'da', stripe = stripeKind(env), personal = Boolean(await kept(env, 'text', false));
  const old = outdated((await env.DB.prepare(`SELECT data FROM merch_products`).all()).results.map((r) => JSON.parse(r.data))).length;
  const store = check ? await storeName(env) : null, series = check && smartbillReady(env) ? await seriesList(env).catch(() => null) : null;
  const hasSeries = Array.isArray(series) ? series.some((s) => String(s.name).toLowerCase() === seriesOf(env).toLowerCase()) : null;
  const products = await env.DB.prepare(`SELECT COUNT(*) AS n FROM merch_products`).first('n');
  // the maker's notices (stock, parcels): what was asked of Printful, and, when checking, what Printful has now
  const linked = await kept(env, 'anunturi', null), stock = await kept(env, 'stoc', null), notices = check && printfulReady(env) ? await noticesState(env, origin) : null;
  const live = notices?.ok ? notices.linked : Boolean(linked?.at);
  const union = (await deliversTo(env)) === 'ue', carried = await kept(env, 'transport', null), carry = await carryKept(env);
  const line = (ok, text) => `<li><span class="chip${ok === true ? ' acceptata' : ok === false ? ' refuzata' : ''}">${ok === true ? 'în regulă' : ok === false ? 'de rezolvat' : ok === 'later' ? 'urmează' : 'neverificat'}</span> ${text}</li>`;
  const codes = await codesKept(env), named = clean(params.get('cod'), 24), chips = { activ: ' acceptata', oprit: '', expirat: ' refuzata', neînceput: '' };
  const validity = (c) => (c.from_day || c.until_day ? [c.from_day ? `din ${showDay(c.from_day)}` : '', c.until_day ? `până pe ${showDay(c.until_day)}` : ''].filter(Boolean).join(' ') : 'nelimitat');
  const body = `${told({ deschis: 'Magazinul este deschis pentru vizitatori.', inchis: 'Magazinul este închis pentru vizitatori.', 'text-on': 'Personalizarea cu nume și număr este pornită.', 'text-off': 'Personalizarea cu nume și număr este oprită.', 'cod-adaugat': `Codul ${named} a fost adăugat.`, 'cod-schimbat': `Codul ${named} a fost schimbat.`, 'cod-stare': `Codul ${named} este acum ${codeState(codes.find((c) => c.code === named) || { active: 0 }) === 'oprit' ? 'oprit' : 'pornit'}.` }[params.get('spus')])}${told(params.get('spus') === 'cod-gresit' ? 'Codul nu a fost salvat. Numele are între 3 și 24 de litere, cifre sau liniuțe; procentul este între 1 și 90 (la „prețul Printful plus”, între 0 și 100); zilele se scriu ca 18.12.2026, iar „până la” nu poate fi înaintea lui „de la”.' : '', true)}${told(params.get('spus') === 'faraproduse' ? 'Magazinul nu are încă produse, așa că rămâne închis.' : '', true)}${told({ legat: 'Printful anunță de acum site-ul despre stoc și despre pachetele plecate.', stoc: 'Am verificat stocul întregii game.', 'tari-ro': 'Magazinul livrează de acum doar în România.', 'tari-ue': 'Magazinul livrează de acum în toată Uniunea Europeană.', transport: 'Am citit costul de transport al produselor pentru feed.', 'transport-pornit': 'Am început să citesc costul de transport. Pagina continuă singură.' }[params.get('spus')])}${told(params.get('spus') === 'nelegat' ? `Legătura nu s-a făcut: ${linked?.error || 'Printful nu a răspuns.'}` : '', true)}
${panel('Legături', `<ul class="log">
${line(printfulReady(env) ? (store ? store.ok : null) : false, printfulReady(env) ? (store ? (store.ok ? `Printful: magazinul „${esc(store.name)}”.` : `Printful: ${esc(store.error)}`) : 'Printful: cheia este pusă.') : 'Printful: lipsește cheia PRINTFUL_TOKEN din Cloudflare.')}
${line(stripe === 'test' || stripe === 'live' ? true : false, stripe === 'test' ? 'Stripe: cheie de test, cu bani falși. La lansare se înlocuiește cu cea reală.' : stripe === 'live' ? 'Stripe: cheie reală.' : stripe ? 'Stripe: cheia nu arată ca o cheie secretă Stripe.' : 'Stripe: lipsește cheia STRIPE_SECRET_KEY din Cloudflare.')}
${line(env.STRIPE_WEBHOOK_SECRET ? true : false, env.STRIPE_WEBHOOK_SECRET ? 'Stripe: cheia de confirmare a plăților este pusă.' : 'Stripe: lipsește STRIPE_WEBHOOK_SECRET. Fără ea, o plată nu pornește comanda. În Stripe, la Developers → Webhooks, adaugă adresa https://tcustom.shop/api/merch/stripe cu evenimentul checkout.session.completed, apoi pune în Cloudflare, ca Secret, cheia „Signing secret” (începe cu whsec_).')}
${line(smartbillReady(env) ? hasSeries : false, smartbillReady(env) ? (hasSeries === null ? (check ? 'SmartBill: nu a răspuns la verificare. Încearcă din nou.' : `SmartBill: legat. Facturile de merch merg pe seria „${seriesOf(env)}”.`) : hasSeries ? `SmartBill: seria „${seriesOf(env)}” există.` : `SmartBill: seria „${seriesOf(env)}” nu apare în cont.`) : 'SmartBill: nu este legat.')}
</ul>
<div class="acts"><a class="btn ghost" href="/admin/merch/setari?verifica=da">Verifică legăturile acum</a></div>`)}
${panel('Magazinul pentru vizitatori', `<p>${open ? 'Magazinul este <b>deschis</b>: oricine îl poate vedea și poate comanda.' : 'Magazinul este <b>închis</b>: îl vezi doar tu, cât ești intrat în admin.'}</p>
<form method="post" action="/admin/merch/setari" class="acts"><button class="btn ${open ? 'ghost' : 'lime'}" name="fa" value="${open ? 'inchide' : 'deschide'}"${open || products ? '' : ' disabled'}>${open ? 'Închide magazinul' : 'Deschide magazinul'}</button></form>
${old ? `<p class="note"><b>${counted(old, 'produs s-a schimbat', 'produse s-au schimbat')} în gamă</b> de când ${old === 1 ? 'a fost făcut' : 'au fost făcute'}. Înainte să deschizi, apasă „Fă din nou produsele din gamă” în <a href="/admin/merch/produse">Produse</a> și așteaptă pozele noi.</p>` : ''}
<p class="note">Îl deschizi când produsele sunt puse, plata e pe cheia reală și Stripe a aprobat contul.</p>`, { state: open ? 'done' : 'later' })}
${panel('Coduri de reducere', `<p>Cumpărătorul scrie codul în coș. Reducerea se aplică produselor, nu transportului, iar factura iese cu prețurile reduse.</p>
${codes.length ? `<ul class="codes">
${codes.map((c) => `<li><div><p><b>${esc(c.code)}</b> <span class="chip${chips[codeState(c)] || ''}">${codeState(c)}</span></p><small>${esc(codeSaid(c))}</small><small>Valabil: ${esc(validity(c))}. Folosit: ${c.used ? counted(c.used, 'comandă', 'comenzi') : 'încă nu'}.</small>${c.note ? `<small>${esc(c.note)}</small>` : ''}</div>
<form method="post" action="/admin/merch/setari"><input type="hidden" name="cod" value="${esc(c.code)}"><button class="btn ghost small" name="fa" value="cod-stare">${c.active ? 'Oprește' : 'Pornește'}</button></form></li>`).join('\n')}
</ul>` : '<p class="note">Încă nu ai niciun cod.</p>'}
<form method="post" action="/admin/merch/setari">
<div class="fields">
<label>Cod<input type="text" name="cod" maxlength="24" autocomplete="off" placeholder="gol = îl fac eu"></label>
<label>Ce face<select name="fel"><option value="pct">Procent din preț</option><option value="cost">Prețul Printful plus un procent</option></select></label>
<label>Procent<input type="text" name="procent" inputmode="decimal" maxlength="5" placeholder="de exemplu 20"></label>
<label>Notă, doar pentru tine<input type="text" name="nota" maxlength="80" placeholder="pentru cine e"></label>
<label>Valabil de la<input type="text" name="dela" inputmode="numeric" maxlength="10" placeholder="zz.ll.aaaa sau gol"></label>
<label>Valabil până la, inclusiv<input type="text" name="panala" inputmode="numeric" maxlength="10" placeholder="zz.ll.aaaa sau gol"></label>
</div>
<div class="acts"><button class="btn lime" name="fa" value="cod">Salvează codul</button></div>
</form>
<p class="note">Zilele lăsate goale înseamnă valabilitate nelimitată. La codurile cu procent, niciun produs nu coboară sub prețul Printful + ${CODE_FLOOR}%, plus TVA: unde procentul l-ar duce mai jos, acela îi este prețul. Codurile „prețul Printful plus un procent” nu au această limită. Un cod scris din nou cu același nume îl schimbă pe cel vechi. Codurile se opresc, nu se șterg, ca să rămână legate de comenzile lor.</p>`, { id: 'coduri' })}
${panel('Unde livrăm', `<p>${union ? 'Magazinul livrează în <b>toată Uniunea Europeană</b>.' : 'Magazinul livrează acum <b>doar în România</b>: în coș apare numai România, iar prețurile sunt în lei și pe pagina în engleză.'}</p>
<form method="post" action="/admin/merch/setari" class="acts"><button class="btn ghost" name="fa" value="${union ? 'tari-ro' : 'tari-ue'}">${union ? 'Livrează doar în România' : 'Deschide livrarea în toată Uniunea Europeană'}</button></form>
<p class="note">Magazinul pune 21% TVA pentru orice țară. Înainte să deschizi restul Uniunii, confirmă cu contabilul ce TVA se datorează pentru clienții din alte țări, fiindcă produsele pleacă din Letonia și Spania, nu din România.</p>`, { state: 'done' })}
${panel('Personalizare cu nume și număr', `<p>Cumpărătorul își poate pune numele și numărul de concurs pe haine: pe spate, pe mâneci sau pe piept, în locul logoului de acolo. Fiecare loc costă dublul logoului adăugat în el; pe piept, cât pe spate. Alege câte un font din cinci pentru nume și pentru număr. Cuvintele urâte sunt refuzate, iar înainte de plată cumpărătorul bifează că textul e corect și că produsul nu se returnează.</p>
<p>Personalizarea este acum <b>${personal ? 'pornită: o văd toți vizitatorii' : 'oprită: nu o vede nimeni'}</b>.${personal ? '' : ` O poți încerca tu, cu o comandă de probă, la orice produs care o primește, adăugând <code>?text=1</code> la adresa lui: <a href="/shop/p/tricou-logo-mare?text=1">/shop/p/tricou-logo-mare?text=1</a>.`}</p>
<form method="post" action="/admin/merch/setari" class="acts"><button class="btn ghost" name="fa" value="${personal ? 'text-off' : 'text-on'}">${personal ? 'Oprește personalizarea' : 'Pornește personalizarea pentru toți'}</button></form>
<p class="note">Înainte s-o pornești, fă o comandă cu textul tău și uită-te la produsul primit: fișierul de tipar îl desenează site-ul, iar cum iese la tipar se vede doar pe produs.</p>`, { id: 'personalizare', state: personal ? 'done' : '' })}
${panel('Stoc și expediere, automat', `<ul class="log">
${line(live ? (notices && !notices.ok ? null : true) : false, live ? `Printful anunță site-ul când se schimbă stocul unui produs din gamă și când pleacă un pachet${linked?.at ? ` (legat pe ${esc(when(linked.at))}, ${(linked.ids || []).length} produse urmărite)` : ''}.${notices && !notices.ok ? ` Verificarea nu a mers: ${esc(notices.error)}` : ''}` : `Printful nu anunță încă site-ul${notices?.ok && linked?.at ? ' (legătura făcută mai demult nu mai este la Printful)' : ''}. Apasă „Leagă stocul și expedierea”.${linked?.error && !linked.at ? ` Ultima încercare: ${esc(linked.error)}` : ''}`)}
${line(stock?.at ? true : 'later', stock?.at ? `Stocul întregii game a fost verificat ultima dată pe ${esc(when(stock.at))}: ${stock.checked} produse${stock.failed ? `, ${stock.failed} fără răspuns` : ''}.` : 'Stocul întregii game nu a fost verificat încă.')}
</ul>
<form method="post" action="/admin/merch/setari" class="acts"><button class="btn ${live ? 'ghost' : 'lime'}" name="fa" value="leaga"${printfulReady(env) ? '' : ' disabled'}>${live ? 'Leagă din nou' : 'Leagă stocul și expedierea'}</button><button class="btn ghost" name="fa" value="stoc"${printfulReady(env) ? '' : ' disabled'}>Verifică stocul acum</button></form>
<p class="note">O mărime fără stoc dispare din magazin și revine singură când se întoarce stocul. Site-ul mai verifică toată gama la fiecare 6 ore și, pentru produsele din coș, încă o dată în clipa plății.</p>
<p class="note">Când pleacă pachetul, clientul primește singur e-mailul cu numărul de urmărire. Îl vezi în pagina fiecărei comenzi.</p>`, { state: live ? 'done' : '' })}
${panel('Google Merchant Center', `<p>Feedul de produse pentru fila Shopping din Google: câte o intrare pentru fiecare culoare și mărime de vânzare, cu prețul ei și cu costul de transport. Feedul în română este pentru România, în lei. Cel în engleză este, cât livrezi doar în România, tot pentru România; după ce deschizi livrarea în toată Uniunea Europeană, este pentru celelalte țări, în euro, cu transportul fiecărei țări. Le dai o singură dată în Merchant Center; Google le recitește singur.</p>
<label for="feed-ro">Feedul în română</label>
<input class="link" id="feed-ro" type="text" readonly value="${esc(origin)}/ro/magazin/feed.xml">
<label for="feed-en">Feedul în engleză</label>
<input class="link" id="feed-en" type="text" readonly value="${esc(origin)}/shop/feed.xml">
<ul class="log">
${line(open ? true : 'later', open ? 'Magazinul este deschis: Google poate citi feedul.' : 'Cât magazinul e închis, feedul îl vezi doar tu, intrat în admin. Google îl poate citi după ce deschizi magazinul.')}
${carried?.on ? line('later', `Citesc costul de transport: ${Math.max(0, (carried.total || 0) - (carried.todo || []).length)} din ${counted(carried.total || 0, 'produs', 'produse')}. Pagina continuă singură, cu câte ${CARRY_STEP} produse pe minut: furnizorul nu primește mai multe întrebări deodată. Poți lăsa pagina deschisă; dacă o închizi, site-ul continuă singur, mai încet.`) : line(carry.products ? true : 'later', carry.products ? `Costul de transport este citit pentru ${counted(carry.products, 'produs', 'produse')}, în ${carry.countries === 1 ? 'o țară' : counted(carry.countries, 'țară', 'țări')}${carried?.failed ? `; la ultima citire ${carried.failed} au rămas fără răspuns` : ''}. Cea mai veche citire: ${esc(when(carry.oldest))}.` : 'Costul de transport nu a fost citit încă: fără el, Google nu arată produsele.')}
</ul>
<form method="post" action="/admin/merch/setari" class="acts"><button class="btn ghost" name="fa" value="transport"${printfulReady(env) && !carried?.on ? '' : ' disabled'}>Citește costul de transport</button></form>
<p class="note">Costul este cel pe care îl plătește clientul în coș pentru o singură bucată, în fiecare țară din Uniunea Europeană. Citirea întregii game durează cam un sfert de oră. Apoi site-ul îl recitește singur, câte puțin, astfel încât niciun cost să nu fie mai vechi de o săptămână.</p>`, { state: carry.products && !carried?.on ? 'done' : '' })}`;
  return { title: 'Magazin: setări', body: frame('setari', 'Setările magazinului', 'Legăturile magazinului și deschiderea lui pentru vizitatori.', body), refresh: carried?.on ? '/admin/merch/setari?continua=da' : '', wait: CARRY_WAIT };
}

// What Printful says about printing each product of the range, as plain text to copy: no price of the shop, no key
// "all": every product; otherwise only the ones that still wait for their print files, when there are any
async function printText(env, all) {
  const catalog = await catalogKept(env), lines = [], waiting = RANGE.filter((i) => !i.art);
  for (const id of [...new Set((all || !waiting.length ? RANGE : waiting).map((i) => i.pf))]) {
    const c = catalog[id]?.product;
    if (!c) { lines.push(`#${id} necitit`); continue; }
    const wanted = new Set(RANGE.filter((i) => i.pf === id).flatMap((i) => i.colours.map((x) => x.toLowerCase()))), all = RANGE.some((i) => i.pf === id && !i.colours.length);
    const mine = c.variants.filter((v) => all || wanted.has(v.c.toLowerCase())), sizes = [...new Set(mine.map((v) => v.s))], colours = [...new Set(c.variants.map((v) => v.c))];
    lines.push(`#${id} ${c.title} | ${c.currency} | ${c.techniques.join(',')} | EU ${c.variants.length}/${c.all}`);
    lines.push(`  sizes: ${sizes.join(',')} | cost: ${[...new Set(mine.map((v) => v.p))].sort((a, b) => a - b).join(',')}`);
    lines.push(`  colours: ${colours.slice(0, 40).join(',')}${colours.length > 40 ? ',…' : ''}`);
    lines.push(`  files: ${c.files.map(([type, , more]) => `${type}+${more}`).join(' ')} | opts: ${(c.options || []).map(([o, type]) => `${o}:${type}`).join(' ')}`);
    if (!c.print) { lines.push(`  print: ${c.printError || 'necitit'}`); continue; }
    lines.push(`  pf: ${Object.entries(c.print.files).map(([f, [w, h, dpi, fill]]) => `${f}=${w}x${h}@${dpi}${fill ? `/${fill}` : ''}`).join(' ')}`);
    if (c.print.kinds?.length || c.print.views?.length) lines.push(`  mockups: ${(c.print.kinds || []).join(',')} | ${(c.print.views || []).join(',')}`);
    c.print.groups.slice(0, 6).forEach((g) => lines.push(`  ${g.ids.length}v(${mine.find((v) => v.id === g.ids[0])?.s || ''}): ${Object.entries(g.p).map(([k, f]) => `${k}=${f}`).join(' ')}`));
  }
  return lines.join('\n');
}
const printPage = async (env, all) => ({ title: 'Magazin: date de tipar', body: `${crumbs(['Magazin', '/admin/merch'], ['Gamă', '/admin/merch/gama'], ['Date de tipar', ''])}<div class="top"><h1>Date de tipar</h1></div>
<p class="lead">Selectează tot textul din casetă, copiază-l și lipește-l în conversația cu Claude. Nu conține chei și nici prețurile tale de vânzare.</p>
${!all && RANGE.some((i) => !i.art) ? '<p class="note">Aici sunt doar produsele care își așteaptă fișierele de tipar. <a href="/admin/merch/tipar?toate=da">Arată-le pe toate</a>.</p>' : ''}
<textarea readonly rows="24" class="mono" aria-label="Datele de tipar, de copiat">${esc(await printText(env, all))}</textarea>` });

const STATUS = { platita: 'plătită, de terminat', 'in lucru': 'în lucru la Printful', expediata: 'expediată' };
const ordersPage = async (env) => {
  const rows = (await env.DB.prepare(`SELECT id, at, status, name, country, total, data FROM merch_orders WHERE status NOT IN ('inceputa', 'neinceputa') ORDER BY id DESC LIMIT 200`).all()).results;
  // the statements of withdrawal made through the shop's withdrawal function, newest first
  const back = (await env.DB.prepare(`SELECT at, order_id, name, email, what, matched FROM merch_withdrawals ORDER BY id DESC LIMIT 50`).all().catch(() => ({ results: [] }))).results;
  const backPanel = back.length ? panel('Retrageri din contract', `<ul class="log">${back.map((w) => `<li><b>${esc(when(w.at))}</b>: ${esc(w.name)} (${esc(w.email)}) s-a retras din <a href="/admin/merch/comanda/${w.order_id}">comanda M-${w.order_id}</a>, ${esc(w.what || 'toată comanda')}.${w.matched ? '' : ' Adresa de e-mail nu este a comenzii: verifică și răspunde-i tu.'}</li>`).join('')}</ul>
<p class="note">Banii se dau înapoi în cel mult 14 zile de la declarație; poți aștepta până primești produsele sau dovada că au fost trimise.</p>`, {}) : '';
  // the year's sales to the other countries of the Union against the 10,000 euro threshold: shown once the shop delivers there or has sold there
  const u = await unionSales(env), lei = (bani) => price(bani, 'ro', 'RON'), part = Math.floor(u.share * 100);
  const unionPanel = u.orders || u.last.orders || u.unrated || (await deliversTo(env)) === 'ue' ? panel(`Vânzări în alte țări din UE, ${u.year}`, `<dl class="nums"><div><dt>Fără TVA, ${u.orders ? `din ${counted(u.orders, 'comandă', 'comenzi')}` : 'nicio comandă încă'}</dt><dd>${lei(u.lei)}</dd></div><div><dt>Plafonul anului (10.000 €)</dt><dd>${lei(UNION_CAP)}</dd></div></dl>
<div class="meter" role="img" aria-label="${part}% din plafon"><i style="width:${Math.min(100, Math.max(0, u.share * 100)).toFixed(1)}%"></i></div>
<p class="note">Sunt numărate comenzile reale din magazin livrate în alte țări din Uniune, cu transport, fără TVA. Cele plătite în euro sunt trecute în lei la cursul facturii. Banii dați înapoi nu sunt scăzuți. De la ${lei(Math.round(UNION_CAP * UNION_NEAR))} (8.000 €) te anunț aici și pe pagina „Azi”. Cifra e orientativă: cea oficială o ține contabila.</p>${u.last.orders ? `
<p class="note">În ${u.year - 1}: ${lei(u.last.lei)} din ${counted(u.last.orders, 'comandă', 'comenzi')}.</p>` : ''}${u.unrated ? `
<p class="note">${counted(u.unrated, 'comandă plătită', 'comenzi plătite')} în euro nu ${u.unrated === 1 ? 'este numărată' : 'sunt numărate'}: nu am cursul zilei.</p>` : ''}`, { aside: `${part}% din plafon` }) : '';
  return { title: 'Magazin: comenzi', body: frame('comenzi', 'Magazin', 'Comenzile plătite în magazin.', told(unionSaid(u), u.over) + unionPanel + backPanel + (rows.length ? `<section class="panel"><ul class="rows">
${rows.map((r) => { const d = JSON.parse(r.data); return `<li><a class="main" href="/admin/merch/comanda/${r.id}"><span class="nr">M-${r.id} ${esc(r.name)} <span class="chip${r.status === 'in lucru' || r.status === 'expediata' ? ' acceptata' : ''}">${esc(STATUS[r.status] || r.status)}</span>${d.mode !== 'live' ? ' <span class="chip">test</span>' : ''}</span><span class="sum">${price(r.total, 'ro', d.currency)}</span><span class="sub">${esc(when(r.at))}${r.country ? `, ${esc(r.country)}` : ''}</span><span class="sub"></span></a></li>`; }).join('\n')}
</ul></section>` : '<p class="lead">Nicio comandă încă. Comenzile apar aici când un client plătește.</p>')) };
};
// One order: what was bought, who gets it, and the three steps after the payment, each with what happened
async function orderPage(env, id, params, origin) {
  const found = await orderOf(env, id);
  if (!found || ['inceputa', 'neinceputa'].includes(found.row.status)) return null;
  const { row, order } = found, c = order.customer || {}, to = c.to || {}, cur = order.currency, goods = order.lines.reduce((sum, l) => sum + l.price * l.q, 0);
  const about = (l) => [l.c ? colourName(l.c, 'ro') : '', l.s && !/^one size$/i.test(l.s) ? sizeName(l.s, 'ro') : '', ...(l.onRo || l.on || []).map((x) => `+ ${x}`)].filter(Boolean).join(', ');
  const step = (ok, text) => `<li><span class="chip${ok ? ' acceptata' : ' refuzata'}">${ok ? 'făcut' : 'de făcut'}</span> ${text}</li>`;
  // a name and a number printed on a product: the files the site draws for Printful, one for each place, to be looked at
  const drawn = [];
  for (const l of order.lines.filter((x) => x.text)) {
    const entry = itemByKey(l.key), print = entry ? (await catalogOne(env, entry.pf))?.print : null;
    for (const id of l.text.at) { const type = typeOf(id), area = print ? areaOf(print, l.v, type) : null; if (area) drawn.push([`${l.ro}, ${P.ro.place[id]}`, await fileAddress(env, origin, l.text, area, darkOn(entry, { c: l.c }) ? 'white' : 'black'), darkOn(entry, { c: l.c })]); }
  }
  const pf = order.printful || {}, inv = order.invoice || {}, mail = order.mail || {}, left = !pf.id || !inv.at || !mail.at, ships = order.ships || [];
  const body = `${crumbs(['Comenzi', '/admin/merch'], [`M-${id}`, ''])}<div class="top"><h1>Comanda M-${id}</h1></div>
${told({ reluat: 'Am încercat din nou pașii rămași.', proba: 'Ți-am trimis e-mailul de probă pe adresa ta. Clientul nu a primit nimic.', probanu: 'E-mailul de probă nu a plecat. Încearcă din nou.' }[params.get('spus')] || '')}${told(order.mode !== 'live' ? 'Comandă de test: plata e cu bani falși, comanda la Printful rămâne ciornă, factura e ciornă.' : '')}${told(order.paid && (order.paid.total !== row.total || order.paid.currency !== cur) ? `Stripe a încasat ${price(order.paid.total, 'ro', order.paid.currency)}, iar comanda era de ${price(row.total, 'ro', cur)}. Verifică în Stripe.` : '', true)}
${panel('Ce s-a comandat', `<div class="scroll"><table class="lines parts-t"><thead><tr><th>Produs</th><th class="n">Buc.</th><th class="n">Valoare</th></tr></thead><tbody>
${order.lines.map((l) => `<tr><td><b>${esc(l.ro)}</b><small>${esc(about(l))}</small></td><td class="n">${l.q}</td><td class="n">${price(l.price * l.q, 'ro', cur)}</td></tr>`).join('\n')}
${order.code ? `<tr><td>Cod de reducere ${esc(order.code.code)}<small>${esc(codeSaid(order.code))}; prețurile de mai sus sunt cele reduse</small></td><td class="n"></td><td class="n">−${price(order.lines.reduce((sum, l) => sum + ((l.was || l.price) - l.price) * l.q, 0), 'ro', cur)}</td></tr>
` : ''}<tr><td>Transport<small>${esc(order.shipping.name || '')}</small></td><td class="n"></td><td class="n">${price(order.shipping.cents, 'ro', cur)}</td></tr>
<tr><td><b>Total plătit, cu TVA</b></td><td class="n"></td><td class="n"><b>${price(goods + order.shipping.cents, 'ro', cur)}</b></td></tr>
</tbody></table></div>
<p class="note">Plătită pe ${esc(when(order.paid?.at || row.at))}.</p>${drawn.length ? `
<p class="note">Fișierele de tipar ale textului, cum le primește Printful. Fondul lor e transparent, iar textul e alb pentru un produs închis și negru pentru unul deschis: de aceea le arăt aici pe culoarea produsului. Deschis singur, un fișier alb pare gol.</p>
<div class="drawn">${drawn.map(([said, at, dark]) => `<a href="${esc(at)}" target="_blank" rel="noopener"><img src="${esc(at)}" alt="" loading="lazy" style="background:${dark ? '#111111' : '#F4F4F0'}"><span>${esc(said)}</span></a>`).join('')}</div>${order.sure ? `
<p class="note">Cumpărătorul a bifat înainte de plată că textul e corect și că produsul nu se returnează.</p>` : ''}` : ''}`, { no: '1' })}
${panel('Client și livrare', `<p><b>${esc(c.name)}</b>${order.firm ? `, pentru ${esc(order.firm.name)} (${esc(order.firm.code)})` : ''}</p>
<p>${esc(c.email)}${c.phone ? `, ${esc(c.phone)}` : ''}</p>
<p>${esc([to.line1, to.line2, `${to.zip || ''} ${to.city || ''}`.trim(), to.state, (COUNTRIES.find(([k]) => k === to.country) || [0, to.country])[1]].filter(Boolean).join(', '))}</p>`, { no: '2' })}
${panel('După plată', `<ul class="log">
${step(pf.id, pf.id ? `Comanda la Printful: nr. ${esc(String(pf.id))}${pf.status ? ` (${esc(pf.status)})` : ''}.` : `Comanda la Printful${pf.error ? `: ${esc(pf.error)}` : ' nu a fost trimisă.'}`)}
${step(inv.at, inv.at ? (inv.draft ? `Factura: ciornă în SmartBill, pe seria „${seriesOf(env)}”.` : `Factura ${esc(inv.series)} ${esc(inv.number)}.`) : inv.unsure ? 'Factura: SmartBill nu a răspuns. Uită-te în SmartBill dacă factura există înainte să încerci din nou.' : `Factura${inv.error ? `: ${esc(inv.error)}` : ' nu a fost făcută.'}`)}
${step(mail.at, mail.at ? `E-mailul către client a plecat${mail.invoice ? ', cu factura atașată' : ''}.` : `E-mailul către client${mail.error ? `: ${esc(mail.error)}` : ' nu a plecat.'}`)}
</ul>
${left ? `<form method="post" action="/admin/merch/comanda/${id}" class="acts"><button class="btn lime" name="fa" value="reia">Încearcă din nou pașii rămași</button></form>` : ''}
<form method="post" action="/admin/merch/comanda/${id}" class="acts"><a class="btn ghost" href="/admin/merch/comanda/${id}/email" target="_blank" rel="noopener">Vezi e-mailul clientului</a><button class="btn ghost" name="fa" value="proba">Trimite-mi-l de probă</button></form>
<p class="note">Proba vine doar la tine, pe adresa adminului. Clientul nu primește nimic.</p>`, { no: '3', state: left ? '' : 'done' })}
${panel('Expediere', `${ships.length ? `<ul class="log">${ships.map((x) => `<li><b>${esc(when(x.at))}</b>: ${esc(x.service || x.carrier || 'curier')}${x.number ? `, număr de urmărire ${esc(x.number)}` : ''}${x.url ? ` (<a href="${esc(x.url)}" target="_blank" rel="noopener">urmărește</a>)` : ''}. ${x.mail?.at ? 'Clientul a primit e-mailul cu numărul de urmărire.' : 'E-mailul către client nu a plecat încă; site-ul încearcă din nou când Printful repetă anunțul.'}</li>`).join('')}</ul>` : '<p>Pachetul nu a plecat încă. Când pleacă, clientul primește singur e-mailul cu numărul de urmărire.</p>'}
<form method="post" action="/admin/merch/comanda/${id}" class="acts"><a class="btn ghost" href="/admin/merch/comanda/${id}/expediere" target="_blank" rel="noopener">Vezi e-mailul de expediere</a><button class="btn ghost" name="fa" value="proba-expediere">Trimite-mi-l de probă</button></form>
${ships.length ? '' : '<p class="note">Cât timp pachetul nu a plecat, e-mailul este arătat cu un curier și un număr de exemplu.</p>'}`, { no: '4', state: ships.length ? 'done' : '' })}`;
  return { title: `Comanda M-${id}`, body };
}

async function productsPage(env, params) {
  const rows = (await env.DB.prepare(`SELECT data FROM merch_products`).all()).results.map((r) => JSON.parse(r.data)).sort((a, b) => a.pos - b.pos), state = await kept(env, 'poze', null), out = await outNow(env);
  // the variants of a product that are out of stock now, by name: "Negru L, Negru XL"
  const gone = (p) => p.variants.filter((v) => out[p.pf]?.has(v.v)).map((v) => [v.c ? colourName(v.c, 'ro') : '', v.s && !/^one size$/i.test(v.s) ? sizeName(v.s, 'ro') : ''].filter(Boolean).join(' ') || 'singura variantă');
  const waiting = RANGE.filter((i) => !i.art).length, left = state?.todo?.length || 0, said = params.get('spus'), held = rows.filter((p) => itemByKey(p.key)?.hold).length;
  const line = (p) => { const colours = [...new Set(p.variants.map((v) => v.c))], prices = p.variants.map((v) => v.price), first = Object.values(p.images || {})[0]?.[0], with_ = colours.filter((c) => p.images?.[c]?.length).length;
    return `<tr><td class="pic">${first ? `<img src="${esc(first)}" alt="" width="56" height="56" loading="lazy">` : ''}</td><td><b><a href="/shop/p/${esc(p.key)}">${esc(p.ro)}</a></b>${itemByKey(p.key)?.hold ? ' <span class="chip">nu se vinde încă: îi verificăm pozele</span>' : ''}<small>${colours.filter(Boolean).length ? `${esc(colours.filter(Boolean).join(', '))}; ` : ''}${p.variants.length} ${p.variants.length === 1 ? 'variantă' : 'variante'}; ${Object.values(p.images || {}).reduce((sum, list) => sum + list.length, 0) + Object.values(p.plus || {}).reduce((sum, by) => sum + Object.values(by).reduce((n, list) => n + list.length, 0), 0)} poze</small>${gone(p).length ? `<small><b>Fără stoc acum, ${gone(p).length === p.variants.length ? 'produsul e ascuns în magazin' : 'ascunse în magazin'}:</b> ${esc(gone(p).join(', '))}</small>` : ''}${p.adds?.length ? `<small>Se poate adăuga: ${p.adds.map((a) => `${esc(a.ro)} (+${price(a.price, 'ro', 'EUR')}${a.lei ? `, +${price(a.lei, 'ro', 'RON')}` : ''})`).join('; ')}</small>` : ''}${p.views?.length ? `<small>Printful a făcut: ${esc(p.views.join(', '))}</small>` : ''}</td>
<td class="n" data-l="Preț"><b>${span(Math.min(...prices), Math.max(...prices), 'EUR')}</b>${p.variants.every((v) => v.lei > 0) ? `<small>${Math.min(...p.variants.map((v) => v.lei)) / 100}${p.variants.some((v) => v.lei !== p.variants[0].lei) ? ` – ${Math.max(...p.variants.map((v) => v.lei)) / 100}` : ''} lei</small>` : '<small>fără preț în lei: fă din nou produsele</small>'}</td><td data-l="Poze"><span class="chip${with_ === colours.length ? ' acceptata' : ''}">${with_ === colours.length ? 'poze gata' : `${with_} din ${colours.length} culori`}</span><form method="post" action="/admin/merch/produse" class="redo"><input type="hidden" name="key" value="${esc(p.key)}"><button class="btn ghost small" name="fa" value="poze"${state?.on ? ' disabled' : ''}>Refă pozele</button></form>${first ? `<a class="pick" href="/admin/merch/produse?p=${esc(p.key)}#poze">Alege prima poză</a>` : ''}</td></tr>`; };
  // the pictures still to be looked at for their ground (src/fundal.js does it in this browser), while none are being made
  const waitingLook = state?.on ? [] : unsorted(rows), noPlain = unplain(rows), one = rows.find((p) => p.key === params.get('p'));
  const look = waitingLook.length && said !== 'fundal' ? panel('Poza din liste', `<p data-fundal="${esc(JSON.stringify(waitingLook))}">Aleg, pentru fiecare culoare a fiecărui produs, poza cu fundal simplu care se vede în liste: <b data-done>0</b> din ${waitingLook.length}. Lasă pagina deschisă; se reîncarcă singură când termină.</p>`, { state: 'now' }) : '';
  // one product's pictures, by colour: the importer may put any of them first
  const chosen = one ? panel(`Pozele produsului: ${esc(one.ro)}`, `<p>Prima poză a fiecărei culori este cea din liste, din coș, din e-mailuri și din Google. Apasă „Pune-o prima” sub poza pe care o vrei acolo.</p>
${Object.entries(one.images || {}).map(([colour, urls]) => `${colour ? `<h3>${esc(colourName(colour, 'ro'))}</h3>` : ''}<ul class="pics">
${urls.map((src, n) => `<li><img src="${esc(src)}" alt="" width="160" height="160" loading="lazy">${n === 0 ? '<span class="chip acceptata">prima</span>' : `<form method="post" action="/admin/merch/produse"><input type="hidden" name="key" value="${esc(one.key)}"><input type="hidden" name="culoare" value="${esc(colour)}"><input type="hidden" name="n" value="${n}"><button class="btn ghost small" name="fa" value="prima">Pune-o prima</button></form>`}</li>`).join('\n')}
</ul>`).join('\n') || '<p>Produsul nu are încă poze.</p>'}
<div class="acts"><a class="btn quiet" href="/admin/merch/produse">Închide</a></div>`, { id: 'poze', state: 'now' }) : '';
  const old = outdated(rows);
  const body = `${told({ facut: 'Produsele au fost făcute din gamă.', gata: 'Pozele sunt gata.', prima: 'Poza aleasă este acum prima.', fundal: waitingLook.length ? `Am ales pozele din liste. ${counted(waitingLook.length, 'culoare nu a putut fi verificată', 'culori nu au putut fi verificate')} acum: se reiau când deschizi din nou pagina.` : 'În liste se vede acum, la fiecare produs, poza cu fundal simplu.' }[said])}${told(noPlain.length && !waitingLook.length ? `${counted(noPlain.length, 'produs nu are', 'produse nu au')} nicio poză cu fundal simplu, deci în liste ${noPlain.length === 1 ? 'apare' : 'apar'} cu o poză cu decor: ${noPlain.map((p) => p.ro).join(', ')}. „Refă pozele” le poate aduce una; altfel alege tu prima poză.` : '', true)}${told(state?.error ? `Pozele s-au oprit: ${state.error}` : '', true)}${told(old.length ? `${counted(old.length, 'produs s-a schimbat', 'produse s-au schimbat')} în gamă de când ${old.length === 1 ? 'a fost făcut' : 'au fost făcute'} (alt logo sau scos din vânzare): ${old.map((p) => p.ro).join(', ')}. Apasă „Fă din nou produsele din gamă”: cele scoase dispar, iar pozele celorlalte se refac singure.` : '', true)}
${look}${chosen}${panel('Produsele din gamă', `<p>${rows.length ? `Magazinul are ${rows.length} ${rows.length === 1 ? 'produs' : 'produse'}.` : 'Magazinul nu are încă produse.'} Se fac din <a href="/admin/merch/gama">gamă</a>, cu prețurile de acolo și cu fișierele de tipar făcute din logoul oficial.${waiting ? ` ${waiting === 1 ? 'Un produs din gamă își așteaptă' : `${waiting}${waiting % 100 >= 20 ? ' de' : ''} produse din gamă își așteaptă`} încă fișierele de tipar.` : ''}${held ? ` ${held === 1 ? 'Un produs este făcut, dar nu se vinde' : `${held}${held % 100 >= 20 ? ' de' : ''} produse sunt făcute, dar nu se vând`} încă: sunt imprimate integral, iar locul logoului se verifică întâi pe poze. Deschide pozele fiecăruia (apasă pe „poze”) și trimite-i lui Claude ce vezi.` : ''}</p>
<form method="post" action="/admin/merch/produse" class="acts"><button class="btn lime" name="fa" value="produse"${printfulReady(env) ? '' : ' disabled'}>${rows.length ? 'Fă din nou produsele din gamă' : 'Fă produsele din gamă'}</button>${rows.length ? '<button class="btn ghost" name="fa" value="poze">Fă din nou toate pozele</button>' : ''}</form>
${rows.length ? '<div class="acts"><a class="btn ghost" href="/admin/merch/aprobare">Document pentru aprobarea școlii</a></div>' : ''}
<p class="note">Pozele sunt machetele Printful: produsul lor, cu fișierul nostru de tipar pe el. Printful face doar câteva pe minut, așa că durează; pagina merge singură, o poți lăsa deschisă.</p>
<p class="note">Pentru un singur produs folosește „Refă pozele” din dreptul lui. Numele produsului duce la pagina lui din magazin, unde pozele se văd mari.</p>`, { no: '1' })}
${state?.on ? panel('Pozele', `<p>Fac pozele: ${state.done || 0} gata, ${left} rămase.${state.task ? ` Acum: ${esc(itemByKey(state.task.key)?.ro || state.task.key)}${state.task.colour ? `, ${esc(state.task.colour)}` : ''}.` : ''} Pagina se reîncarcă singură.</p>`, { no: '2' }) : ''}
${state?.skipped?.length ? panel('Poze care nu s-au putut face', `<ul class="log">${state.skipped.map((x) => `<li>${esc(x)}</li>`).join('')}</ul><p class="note">Trimite-i lui Claude lista aceasta.</p>`, { state: 'later' }) : ''}
${rows.length ? `<div class="scroll"><table class="lines parts-t merch-t prod-t"><thead><tr><th></th><th>Produs</th><th class="n">Preț</th><th>Poze</th></tr></thead><tbody>
${rows.map(line).join('\n')}
</tbody></table></div>` : ''}`;
  return { title: 'Magazin: produse', script: look ? 'fundal' : '', body: frame('produse', 'Produsele din magazin', 'Ce vinde magazinul, cu prețurile și pozele fiecărui produs.', body), refresh: state?.on ? '/admin/merch/produse?continua=da' : '', wait: state?.wait };
}
// Which picture leads a colour of a product (lead.js): 'fundal' is told by the browser that looked at the pictures,
// 'prima' is the importer's own choice. Gives where to go next, or '' for the browser's own call.
async function saveLead(env, form) {
  const key = clean(form.get('key'), 60), colour = clean(form.get('culoare'), 60), byHand = form.get('fa') === 'prima';
  const row = await env.DB.prepare(`SELECT data FROM merch_products WHERE key = ?`).bind(key).first('data'), product = row ? JSON.parse(row) : null;
  const index = Number.parseInt(String(form.get(byHand ? 'n' : 'prima') ?? ''), 10);
  if (product && leadWith(product, colour, index, byHand ? { by: 'mana' } : { of: String(form.get('din') || '').slice(0, 4000) })) await env.DB.prepare(`UPDATE merch_products SET data = ? WHERE key = ?`).bind(JSON.stringify(product), key).run();
  return byHand ? `/admin/merch/produse?p=${encodeURIComponent(key)}&spus=prima#poze` : '';
}
async function saveProducts(env, form, origin) {
  const what = form.get('fa');
  if (what === 'poze') {
    // the pictures of every product, or of the one named
    const one = clean(form.get('key'), 60), rows = (await env.DB.prepare(`SELECT key, data FROM merch_products`).all()).results.filter((r) => !one || r.key === one);
    for (const r of rows) { const p = JSON.parse(r.data); p.images = {}; p.plus = {}; await env.DB.prepare(`UPDATE merch_products SET data = ? WHERE key = ?`).bind(JSON.stringify(p), r.key).run(); }
  }
  const made = await makeProducts(env);
  // Printful is asked for the stock notices of the products the range has now, if it was asked before
  await relinkNotices(env, origin);
  await keep(env, 'poze', { on: made.todo.length > 0, todo: made.todo, task: null, done: 0, error: '', skipped: [], wait: 1 });
  return made.todo.length ? '/admin/merch/produse?continua=da' : '/admin/merch/produse?spus=facut';
}

// The partner's whole catalogue: how far its reading is, and what the partner makes in Europe, counted by its own
// categories; the products of a category are shown when it is opened (?c=<category>)
async function catalogPage(env, params) {
  const { state, total, cats, groups } = await catalogSeen(env), said = params.get('spus') || '', n = (x) => Number(x) || 0;
  const byId = new Map(cats.map((c) => [c.id, c]));
  const pathOf = (id) => { const out = []; for (let c = byId.get(id), k = 0; c && k < 6; c = byId.get(c.parent), k++) out.unshift(c.title); return out.join(' › ') || 'Fără categorie'; };
  const KIND = { print: 'cu zonă de tipar', sewn: 'brodat', cut: 'croit din material tipărit', other: 'altfel' }, KINDS = { print: 'cu zonă de tipar', sewn: 'brodate', cut: 'croite din material tipărit', other: 'altfel' };
  const byCat = new Map();
  for (const g of groups) { if (!byCat.has(g.category)) byCat.set(g.category, {}); byCat.get(g.category)[g.kind] = n(g.n); }
  const list = [...byCat.entries()].map(([id, kinds]) => ({ id, title: pathOf(id), kinds, n: Object.values(kinds).reduce((a, b) => a + b, 0) })).sort((a, b) => a.title.localeCompare(b.title));
  const reading = Boolean(state?.on) && n(total.n) > n(total.read), open = params.get('c'), rows = open != null && /^\d+$/.test(open) ? await catalogRows(env, open) : null;
  const body = `${told({ citit: 'Am citit catalogul furnizorului.' }[said])}${told(said === 'eroare' ? `Catalogul nu a putut fi citit. ${state?.error || ''}` : state?.error, true)}
${panel('Citirea catalogului', `<p>${n(total.n) ? `${n(total.read)} din ${n(total.n)} produse citite${reading ? '. Citirea merge mai departe singură cât ții pagina deschisă.' : '.'}` : 'Catalogul nu a fost citit încă.'}</p>
<form method="post" action="/admin/merch/catalog" class="acts"><button class="btn${n(total.n) ? ' ghost' : ' lime'}" name="fa" value="citeste"${printfulReady(env) ? '' : ' disabled'}>${n(total.n) ? 'Citește din nou catalogul' : 'Citește catalogul furnizorului'}</button></form>
${printfulReady(env) ? '' : '<p class="note">Cheia furnizorului nu este pusă în Cloudflare (PRINTFUL_TOKEN), așa că de aici nu se poate citi nimic.</p>'}
${n(total.read) ? `<dl class="nums"><div><dt>Făcute în Europa</dt><dd>${n(total.europe)}</dd></div><div><dt>Cu zonă de tipar</dt><dd>${n(total.print)}</dd></div><div><dt>Brodate</dt><dd>${n(total.sewn)}</dd></div><div><dt>Croite din material tipărit</dt><dd>${n(total.cut)}</dd></div><div><dt>Altfel</dt><dd>${n(total.other)}</dd></div><div><dt>Cu eroare la citire</dt><dd>${n(total.failed)}</dd></div></dl>` : ''}
<p class="note">Magazinul vinde produsele făcute în Europa care primesc un design într-o zonă de tipar. Cele brodate și cele croite din material tipărit integral vin mai târziu.</p>`, { no: 1, aside: n(total.n) ? `${n(total.read)} din ${n(total.n)}` : '' })}
${rows ? panel(esc(pathOf(Number(open))), `<p class="acts"><a class="btn ghost" href="/admin/merch/catalog">Toate categoriile</a></p>
<ul class="rows">${rows.map((r) => { const d = r.data ? JSON.parse(r.data) : {}; return `<li><span class="main"><span class="nr">${esc(r.title)} <span class="chip">${KIND[r.kind] || esc(r.kind)}</span></span><span class="sum">${r.low != null ? `de la ${price(r.low, 'ro', 'EUR')}` : ''}</span><span class="sub wide">produsul ${r.pf}; ${esc(r.type || 'fără tip')}; ${esc((r.techniques || 'fără tehnică').replace(/,/g, ', '))}; ${n(r.europe)} variante; locuri de tipar: ${esc((d.files || []).map((f) => f[0]).join(', ') || 'niciunul')}</span></span></li>`; }).join('\n')}</ul>`, { no: 2, aside: `${rows.length} produse` })
    : list.length ? `${panel('Produsele făcute în Europa, pe categoriile furnizorului', `<ul class="rows">${list.map((c) => `<li><a class="main" href="/admin/merch/catalog?c=${c.id}"><span class="nr">${esc(c.title)}</span><span class="sum">${c.n}</span><span class="sub wide">${Object.keys(KINDS).filter((k) => c.kinds[k]).map((k) => `${c.kinds[k]} ${KINDS[k]}`).join('; ')}</span></a></li>`).join('\n')}</ul>`, { no: 2, aside: list.length === 1 ? 'o categorie' : `${list.length} categorii` })}
` : ''}`;
  return { title: 'Magazin: catalogul furnizorului', body: frame('catalog', 'Catalogul furnizorului', 'Tot ce face furnizorul în Europa. De aici se alege gama magazinului.', body), ...(reading ? { refresh: '/admin/merch/catalog?continua=da', wait: 1 } : {}) };
}

// The pictures of the looks (looks.js): the making's switch and state, what was made last, what did not work; with
// ?p=<product> every look of one product, with all its pictures
async function looksPage(env, params) {
  await settle(env);
  const { state, counts, failed, made, sections } = await looksSeen(env), said = params.get('spus') || '', n = (x) => Number(x) || 0;
  const total = Object.values(counts).reduce((a, b) => a + b, 0), wares = sections.reduce((a, s) => a + n(s.n), 0), nameOf = (d) => (DESIGNS.find((x) => x[0] === d) || [])[2] || d;
  const dept = (key) => (DEPTS.find((d) => d[0] === key) || [])[1] || key || 'fără raion';
  const first = (data) => { const pics = data?.pics || {}, of = (p) => (p?.f || p?.b)?.[0], c = (data?.colours || []).map((x) => of(pics[colourSlug(x.c) || 'one'])).find(Boolean); return c || Object.values(pics).map(of).find(Boolean) || ''; };
  const open = params.get('p'), mine = open && /^\d+$/.test(open) ? await looksOf(env, open) : null;
  const paused = state?.pause && Date.now() < state.pause;
  const body = `${told({ pornit: 'Am pornit facerea pozelor. Merge singură, în fundal, și cu pagina închisă.', oprit: 'Am oprit facerea pozelor. Cele făcute rămân.', iar: 'Cele la care renunțasem intră din nou la rând.' }[said])}${told(state?.error, true)}
${panel('Facerea pozelor', `<p>${state?.on ? `Pornită${paused ? ', în pauză un minut: furnizorul a spus că i-am cerut prea des' : ''}. Furnizorul face cel mult câteva machete pe minut, așa că magazinul se umple treptat: întâi produsele principale cu toate designurile, apoi fiecare produs cu un design, apoi restul.` : 'Oprită.'}</p>
<form method="post" action="/admin/merch/poze" class="acts">${state?.on ? '<button class="btn ghost" name="fa" value="opreste">Oprește facerea pozelor</button>' : `<button class="btn lime" name="fa" value="porneste"${printfulReady(env) && total ? '' : ' disabled'}>Pornește facerea pozelor</button>`}${n(counts.failed) ? ' <button class="btn ghost" name="fa" value="iar">Încearcă din nou cele la care am renunțat</button>' : ''}</form>
${total ? '' : '<p class="note">Nu e nimic de făcut încă: citește întâi catalogul furnizorului, din pagina Catalog.</p>'}
<dl class="nums"><div><dt>Gata</dt><dd>${n(counts.ready)}</dd></div><div><dt>Cerute, în lucru la furnizor</dt><dd>${n(counts.asked)}</dd></div><div><dt>La rând</dt><dd>${n(counts.todo)}</dd></div><div><dt>La care am renunțat</dt><dd>${n(counts.failed)}</dd></div><div><dt>Produse în vânzare</dt><dd>${wares}</dd></div><div><dt>Designuri</dt><dd>${DESIGNS.length}</dd></div></dl>
<p class="note">${sections.sort((a, b) => DEPTS.findIndex((d) => d[0] === a.section) - DEPTS.findIndex((d) => d[0] === b.section)).map((s) => `${esc(dept(s.section))}: ${n(s.n)}`).join(' · ')}</p>
${Array.isArray(state?.log) && state.log.length ? `<details class="rest"><summary>Jurnalul ultimelor cereri către furnizor (ora UTC)</summary><p class="note">${state.log.map(([at, what]) => `${esc(at)} ${esc(what)}`).join('<br>')}</p></details>` : ''}`, { no: 1, aside: total ? `${n(counts.ready)} din ${total}` : '' })}
${mine ? panel(`Produsul ${esc(open)}`, `<p class="acts"><a class="btn ghost" href="/admin/merch/poze">Înapoi la toate</a></p>
${mine.map((l) => { const data = l.data ? JSON.parse(l.data) : {}; return `<h3>${esc(nameOf(l.design))} <span class="chip">${{ ready: 'gata', asked: 'cerut', todo: 'la rând', failed: 'renunțat' }[l.state] || esc(l.state)}</span></h3>${l.error ? `<p class="note">${esc(l.error)}</p>` : ''}
<div class="shots">${(data.colours || []).flatMap((c) => Object.entries(data.pics?.[colourSlug(c.c) || 'one'] || {}).flatMap(([place, urls]) => urls.map((u) => `<figure><img src="${esc(u)}" alt="" loading="lazy" width="200" height="200"><figcaption>${esc(c.c || 'o singură culoare')} · ${{ f: 'față', b: 'spate', l: 'mâneca stângă', r: 'mâneca dreaptă' }[place] || place}</figcaption></figure>`))).join('')}</div>`; }).join('\n')}`, { no: 2, aside: `${mine.length} designuri` })
    : `${made.length ? panel('Ultimele făcute', `<div class="shots">${made.map((l) => { const data = JSON.parse(l.data || '{}'), src = first(data); return `<figure><a href="/admin/merch/poze?p=${l.pf}">${src ? `<img src="${esc(src)}" alt="" loading="lazy" width="200" height="200">` : ''}</a><figcaption>${esc(l.title.split('|')[0].trim())} · ${esc(nameOf(l.design))}</figcaption></figure>`; }).join('')}</div>`, { no: 2, aside: 'apasă pe o poză pentru toate pozele produsului' }) : ''}
${failed.length ? panel('Ce nu a mers', `<ul class="rows">${failed.map((l) => `<li><a class="main" href="/admin/merch/poze?p=${l.pf}"><span class="nr">${esc(l.title.split('|')[0].trim())} · ${esc(nameOf(l.design))}</span><span class="sum">${l.state === 'failed' ? 'renunțat' : `încercarea ${n(l.tries)}`}</span><span class="sub wide">${esc(l.error)}</span></a></li>`).join('\n')}</ul>`, { no: 3 }) : ''}`}`;
  return { title: 'Magazin: pozele', body: frame('poze', 'Pozele produselor', 'Fiecare produs, cu fiecare design pe el, în pozele făcute de furnizor.', body), ...(state?.on && !mine ? { refresh: '/admin/merch/poze', wait: 45 } : {}) };
}

// The merch area: { title, body, refresh } for a page, { go } after something was done, null for an address it has not
export async function merchAdmin(request, env, url, path) {
  const post = request.method === 'POST', form = post ? await request.formData() : null;
  if (path === '/admin/merch') return post ? null : ordersPage(env);
  if (path === '/admin/merch/produse') {
    if (post && (form.get('fa') === 'fundal' || form.get('fa') === 'prima')) { const to = await saveLead(env, form); return to ? { go: to } : { raw: 'ok' }; }
    if (post) return { go: await saveProducts(env, form, url.origin) };
    if (url.searchParams.get('continua') === 'da') { const state = await picturesStep(env, url.origin); if (state && !state.on) return { go: `/admin/merch/produse${state.error ? '' : '?spus=gata'}` }; }
    return productsPage(env, url.searchParams);
  }
  if (path === '/admin/merch/gama') {
    if (post) return { go: await saveRange(env, form) };
    if (url.searchParams.get('continua') === 'da') {
      const writing = Boolean((await kept(env, 'descrieri', null))?.on), turning = Boolean((await kept(env, 'traduceri', null))?.on);
      await readOn(env); await describeOn(env); await translateOn(env);
      const reading = await kept(env, 'citire', null), describing = await kept(env, 'descrieri', null), translating = await kept(env, 'traduceri', null);
      if (!reading?.on && !describing?.on && !translating?.on) return { go: `/admin/merch/gama${reading?.error || describing?.error || translating?.error ? '' : `?spus=${turning ? 'tradus' : writing ? 'descris' : 'citit'}`}` };
    }
    return rangePage(env, url.searchParams);
  }
  // the e-mail of an order, as its customer gets it
  const mail = /^\/admin\/merch\/comanda\/(\d+)\/email$/.exec(path);
  if (mail) { const made = post ? null : await letterOf(env, Number(mail[1]), url.origin); return made ? { raw: made.html } : null; }
  const left = /^\/admin\/merch\/comanda\/(\d+)\/expediere$/.exec(path);
  if (left) { const made = post ? null : await shipLetterOf(env, Number(left[1]), url.origin); return made ? { raw: made.html } : null; }
  const one = /^\/admin\/merch\/comanda\/(\d+)$/.exec(path);
  if (one) {
    if (!post) return orderPage(env, Number(one[1]), url.searchParams, url.origin);
    const found = await orderOf(env, Number(one[1]));
    if (!found) return null;
    if (form.get('fa') === 'proba') return { go: `/admin/merch/comanda/${one[1]}?spus=${(await letterTrial(env, Number(one[1]), url.origin)) ? 'proba' : 'probanu'}` };
    if (form.get('fa') === 'proba-expediere') return { go: `/admin/merch/comanda/${one[1]}?spus=${(await shipLetterTrial(env, Number(one[1]), url.origin)) ? 'proba' : 'probanu'}` };
    // "try again" also lets an invoice SmartBill left unanswered be written, the importer having looked
    if (found.order.invoice?.unsure) { delete found.order.invoice; await env.DB.prepare(`UPDATE merch_orders SET data = ? WHERE id = ?`).bind(JSON.stringify(found.order), Number(one[1])).run(); }
    await fulfil(env, Number(one[1]), url.origin);
    return { go: `/admin/merch/comanda/${one[1]}?spus=reluat` };
  }
  // the partner's whole catalogue: listed in one call, then read a few products at a time while the page stays open
  if (path === '/admin/merch/catalog') {
    if (post) { if (form.get('fa') !== 'citeste') return null; const got = await listCatalog(env); if (!got.ok) await keep(env, 'catalog', { ...(await kept(env, 'catalog', {})), on: false, error: got.error }); return { go: got.ok ? '/admin/merch/catalog?continua=da' : '/admin/merch/catalog?spus=eroare' }; }
    if (url.searchParams.get('continua') === 'da' && (await kept(env, 'catalog', null))?.on) { const { left } = await readCatalog(env); if (!left) return { go: '/admin/merch/catalog?spus=citit' }; }
    return catalogPage(env, url.searchParams);
  }
  // the pictures of every product with every design: made in the background by the timed job, switched on and off here
  if (path === '/admin/merch/poze') {
    if (post) {
      const fa = form.get('fa'), state = (await kept(env, 'looks', null)) || {};
      if (fa === 'porneste') { await settle(env); await keep(env, 'looks', { ...state, on: true, origin: url.origin, busy: 0, pause: 0, error: '' }); return { go: '/admin/merch/poze?spus=pornit' }; }
      if (fa === 'opreste') { await keep(env, 'looks', { ...state, on: false }); return { go: '/admin/merch/poze?spus=oprit' }; }
      if (fa === 'iar') { await env.DB.prepare(`UPDATE looks SET state = 'todo', tries = 0, error = NULL, at = NULL WHERE state = 'failed'`).run(); return { go: '/admin/merch/poze?spus=iar' }; }
      return null;
    }
    return looksPage(env, url.searchParams);
  }
  if (path === '/admin/merch/tipar') return post ? null : printPage(env, url.searchParams.get('toate') === 'da');
  if (path === '/admin/merch/aprobare') return post ? null : approvalPage(env);
  if (path === '/admin/merch/aprobare/document') { const raw = post ? null : await approvalDocument(env, url.searchParams.getAll('p'), new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Bucharest' }).format(new Date())); return raw ? { raw } : { go: '/admin/merch/aprobare' }; }
  if (path === '/admin/merch/setari') {
    if (post) {
      if (form.get('fa') === 'leaga') return { go: `/admin/merch/setari?spus=${(await linkNotices(env, url.origin)).ok ? 'legat' : 'nelegat'}` };
      if (form.get('fa') === 'stoc') { await stockAll(env); return { go: '/admin/merch/setari?spus=stoc' }; }
      if (form.get('fa') === 'transport') { const state = await carryStart(env); return { go: `/admin/merch/setari?spus=${state?.on ? 'transport-pornit' : 'transport'}` }; }
      // discount codes: one added or changed, one switched off or on
      if (form.get('fa') === 'cod') { const made = await codeSave(env, form); return { go: `/admin/merch/setari?spus=${made.ok ? (made.changed ? 'cod-schimbat' : 'cod-adaugat') : 'cod-gresit'}${made.ok ? `&cod=${encodeURIComponent(made.code)}` : ''}#coduri` }; }
      if (form.get('fa') === 'cod-stare') { const code = await codeSwitch(env, form.get('cod')); return { go: `/admin/merch/setari?spus=cod-stare&cod=${encodeURIComponent(code)}#coduri` }; }
      if (form.get('fa') === 'text-on' || form.get('fa') === 'text-off') { await keep(env, 'text', form.get('fa') === 'text-on'); return { go: `/admin/merch/setari?spus=${form.get('fa')}#personalizare` }; }
      if (form.get('fa') === 'tari-ro' || form.get('fa') === 'tari-ue') { await keep(env, 'tari', form.get('fa') === 'tari-ue' ? 'ue' : 'ro'); return { go: `/admin/merch/setari?spus=${form.get('fa')}` }; }
      const open = form.get('fa') === 'deschide';
      if (open && !(await env.DB.prepare(`SELECT COUNT(*) AS n FROM merch_products`).first('n'))) return { go: '/admin/merch/setari?spus=faraproduse' };
      await keep(env, 'deschis', open); return { go: `/admin/merch/setari?spus=${open ? 'deschis' : 'inchis'}` };
    }
    // the reading of the delivery costs goes one step on each time its page comes back
    if (url.searchParams.get('continua') === 'da') { const state = await carryOn(env); if (state && !state.on) return { go: '/admin/merch/setari?spus=transport' }; }
    return settingsPage(env, url.searchParams, url.origin);
  }
  return null;
}
