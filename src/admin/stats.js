// The site's own count of visits. No cookies and no identifiers: nothing about a visitor is kept, only how many times
// a page was opened that day, for how long and, for a visitor who has just arrived, the site they came from and the
// country and city Cloudflare reads from the network address (the address itself is never kept). A page of the site
// tells /api/v (src/vizite.js); the admin reads the counts on "Azi" and at /admin/statistici.
//
// One row per day, kind and key:   p  a page opened (key: its address)
//                                  v  a visitor arrived (key: where from: Google, Instagram, direct…)
//                                  l  the page a visitor arrived on
//                                  c  a campaign named in the link (utm_source / utm_campaign)
//                                  e  something done in the shop (cos:<product>, plata)
//                                  t  the country a visitor arrived from (key: its two letters)
//                                  o  the city (key: "City, RO")
//                                  d  time with a page in view: key "sec" the seconds, key "n" the pages they were measured on
//                                  s  the seconds a page was in view (key: its address)
import { prepare } from './db.js';
import { PATH as SHOP_PATH, langOfPath } from '../merch/words.js';
import { panel } from './pages.js';
import { esc, plusDays, today } from './util.js';

const ROBOT = /bot|crawl|spider|slurp|headless|lighthouse|pingdom|uptime|monitor|preview|curl|wget|python|scrapy|facebookexternalhit|whatsapp|telegram/i;
const PATH = /^\/[A-Za-z0-9\-._~/%]{0,159}$/;
const SOURCES = [[/(^|\.)google\.[a-z.]+$/, 'Google'], [/(^|\.)bing\.com$/, 'Bing'], [/(^|\.)duckduckgo\.com$/, 'DuckDuckGo'], [/(^|\.)instagram\.com$/, 'Instagram'],
  [/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/, 'Facebook'], [/(^|\.)tiktok\.com$/, 'TikTok'], [/(^|\.)(youtube\.com|youtu\.be)$/, 'YouTube'],
  [/(^|\.)(t\.co|twitter\.com|x\.com)$/, 'X'], [/(^|\.)whatsapp\.com$/, 'WhatsApp']];
// the name a count is kept under for the site a visitor came from ('' is a visitor who typed the address or used a bookmark)
export function sourceOf(host) {
  const h = String(host || '').toLowerCase().replace(/^www\./, '');
  if (!h) return 'direct';
  for (const [like, name] of SOURCES) if (like.test(h)) return name;
  return /^[a-z0-9.-]{1,60}$/.test(h) ? h : 'alt site';
}
const EVENTS = new Set(['cos', 'plata']);
const up = (db, day, kind, key, by = 1) => db.prepare(`INSERT INTO stats (day, kind, key, n) VALUES (?, ?, ?, ?) ON CONFLICT (day, kind, key) DO UPDATE SET n = n + excluded.n`).bind(day, kind, key, by);
const LONGEST = 1800;   // seconds: a page left open in a forgotten tab does not count for hours
// where a visitor is, as Cloudflare reads it from the network address of the request: { country: 'RO', city: 'Iasi' }
function placeOf(request) {
  const cf = request.cf || {}, country = /^[A-Z]{2}$/.test(cf.country || '') && !['XX', 'T1'].includes(cf.country) ? cf.country : '';
  const city = country ? String(cf.city || '').replace(/[^\p{L}\p{M} .'’-]/gu, '').trim().slice(0, 60) : '';
  return { country, city };
}

// POST /api/v, from a page of the site. Always answers 204: a page never waits for the count and never learns from it.
export async function count(request, env) {
  const none = new Response(null, { status: 204 });
  if (request.method !== 'POST' || !env.DB) return none;
  if (ROBOT.test(request.headers.get('user-agent') || '')) return none;
  // the importer's own visits are not counted: a browser signed in to the admin carries its cookie
  if (/(^|;\s*)(__Host-)?tcustom-admin=/.test(request.headers.get('cookie') || '')) return none;
  // only the site's own pages may report
  let from = '';
  try { from = new URL(request.headers.get('origin') || request.headers.get('referer') || '').host; } catch { /* no sender named */ }
  if (from !== new URL(request.url).host) return none;
  let said;
  try { said = JSON.parse((await request.text()).slice(0, 600)); } catch { return none; }
  const p = String(said?.p || '');
  if (!PATH.test(p) || /^\/(admin|api|o|shell)(\/|$)/.test(p)) return none;
  const day = today(), list = [];
  if (said.s !== undefined) {
    // how long the page was in view since it was last told; "f" marks a page's first telling
    const seconds = Math.min(LONGEST, Math.round(Number(said.s)));
    if (!(seconds >= 1)) return none;
    list.push(up(env.DB, day, 'd', 'sec', seconds), up(env.DB, day, 's', p, seconds));
    if (said.f) list.push(up(env.DB, day, 'd', 'n'));
  } else if (said.e) {
    const [what, key = ''] = String(said.e).split(':');
    if (!EVENTS.has(what) || !/^[a-z0-9-]{0,40}$/.test(key)) return none;
    list.push(up(env.DB, day, 'e', key ? `${what}:${key}` : what));
  } else {
    list.push(up(env.DB, day, 'p', p));
    // a buyer coming back from the payment page has not just arrived: the visit began before the payment
    const from = String(said.r || '').slice(0, 80).toLowerCase(), back = /(^|\.)stripe\.com$/.test(from);
    if (said.x && !back) {
      list.push(up(env.DB, day, 'v', sourceOf(from)), up(env.DB, day, 'l', p));
      const named = (s) => (/^[a-z0-9._-]{1,40}$/.test(s) ? s : ''), u = named(String(said.u || '').toLowerCase()), c = named(String(said.c || '').toLowerCase());
      if (u) list.push(up(env.DB, day, 'c', c ? `${u} / ${c}` : u));
      const { country, city } = placeOf(request);
      if (country) list.push(up(env.DB, day, 't', country));
      if (city) list.push(up(env.DB, day, 'o', `${city}, ${country}`));
    }
  }
  await prepare(env);
  await env.DB.batch(list);
  return none;
}

const MONTHS = ['ian.', 'feb.', 'mar.', 'apr.', 'mai', 'iun.', 'iul.', 'aug.', 'sept.', 'oct.', 'nov.', 'dec.'];
const shortDay = (ymd) => `${Number(ymd.slice(8))} ${MONTHS[Number(ymd.slice(5, 7)) - 1]}`;
const num = (n) => String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const sumOf = (rows) => rows.reduce((s, r) => s + Number(r.n), 0);
// 45 s, 2 min 05 s, 1 h 04 min
const lasting = (seconds) => { const s = Math.round(seconds || 0); return s < 60 ? `${s} s` : s < 3600 ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')} min`; };
// the countries most visits can come from, by name; another one is shown by its two letters
const COUNTRIES = { RO: 'România', MD: 'Republica Moldova', IT: 'Italia', ES: 'Spania', DE: 'Germania', FR: 'Franța', GB: 'Regatul Unit', IE: 'Irlanda', US: 'Statele Unite', CA: 'Canada', NL: 'Țările de Jos', BE: 'Belgia', LU: 'Luxemburg', AT: 'Austria', CH: 'Elveția',
  HU: 'Ungaria', BG: 'Bulgaria', GR: 'Grecia', CY: 'Cipru', PL: 'Polonia', CZ: 'Cehia', SK: 'Slovacia', SI: 'Slovenia', HR: 'Croația', RS: 'Serbia', UA: 'Ucraina', TR: 'Turcia', PT: 'Portugalia', SE: 'Suedia', NO: 'Norvegia', DK: 'Danemarca', FI: 'Finlanda',
  EE: 'Estonia', LV: 'Letonia', LT: 'Lituania', MT: 'Malta', IS: 'Islanda', IL: 'Israel', AE: 'Emiratele Arabe Unite', IN: 'India', CN: 'China', JP: 'Japonia', SG: 'Singapore', AU: 'Australia', BR: 'Brazilia', RU: 'Rusia' };
let regions = null;   // the names of the other countries, where the worker knows them in Romanian
const countryName = (code) => {
  if (COUNTRIES[code]) return COUNTRIES[code];
  try { regions ||= new Intl.DisplayNames(['ro'], { type: 'region' }); const name = regions.of(code); return name && name !== code ? name : code; } catch { return code; }
};

// the last seven days in four numbers, for the admin's first page
export async function visitsPanel(env) {
  const t = today();
  const rows = (await env.DB.prepare(`SELECT day, kind, SUM(n) AS n FROM stats WHERE day >= ? AND kind IN ('p', 'v') GROUP BY day, kind`).bind(plusDays(t, -6)).all()).results;
  const of = (kind, day) => sumOf(rows.filter((r) => r.kind === kind && (!day || r.day === day)));
  return panel('Vizite pe site', `<dl class="nums"><div><dt>Azi, vizite</dt><dd>${num(of('v', t))}</dd></div><div><dt>Azi, pagini văzute</dt><dd>${num(of('p', t))}</dd></div><div><dt>Ultimele 7 zile, vizite</dt><dd>${num(of('v'))}</dd></div><div><dt>Ultimele 7 zile, pagini văzute</dt><dd>${num(of('p'))}</dd></div></dl>
<p class="note" style="margin-top:12px"><a href="/admin/statistici">Toate statisticile</a>: de unde vin vizitatorii, ce pagini citesc și ce se întâmplă în magazin.</p>`, { id: 'vizite' });
}

const CSS = `<style>
.st{width:100%;border-collapse:collapse;margin-top:10px;font-size:15px}
.st td,.st th{padding:7px 8px;border-bottom:1px solid var(--mist);text-align:left;vertical-align:middle}
.st th{font-size:13px;color:var(--graphite);font-weight:600}
.st .n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap;width:1%}
.st .b{width:34%}.st .bar{display:block;height:10px;border-radius:99px;background:var(--lime);min-width:2px}
.st a{overflow-wrap:anywhere}.st tr:last-child td{border-bottom:0}
.nums.four{grid-template-columns:repeat(4,minmax(0,1fr))}@media (max-width:700px){.nums.four{grid-template-columns:repeat(2,minmax(0,1fr))}.st .b{display:none}}
</style>`;
const table = (heads, rows, empty) => (rows.length ? `<table class="st"><thead><tr>${heads.map(([h, cls]) => `<th${cls ? ` class="${cls}"` : ''}>${h}</th>`).join('')}</tr></thead><tbody>
${rows.join('\n')}
</tbody></table>` : `<p class="note">${empty}</p>`);
const bar = (n, most) => `<td class="b"><span class="bar" style="width:${most ? Math.max(1, Math.round((n / most) * 100)) : 0}%"></span></td>`;
const ranked = (rows, limit) => [...rows].sort((a, b) => b.n - a.n || a.key.localeCompare(b.key)).slice(0, limit);
// a lone slash is hard to read as a link: the two first pages are called by their names
const PAGE_NAMES = { '/': 'Prima pagină', '/ro': 'Prima pagină, în română', '/ro/magazin': 'Magazin, prima pagină, în română', '/shop': 'Magazin, prima pagină', };
const pageRows = (rows, limit) => { const top = ranked(rows, limit), most = top[0]?.n || 0; return top.map((r) => `<tr><td><a href="${esc(r.key)}" target="_blank" rel="noopener">${esc(PAGE_NAMES[r.key] || r.key)}</a></td><td class="n">${num(r.n)}</td>${bar(r.n, most)}</tr>`); };
// a product's page, in any of the shop's languages
const productOf = (path) => { const lang = langOfPath(path.replace(/\/+$/, '')), rest = lang ? path.replace(/\/+$/, '').slice(SHOP_PATH[lang].home.length) : ''; return (/^\/p\/([a-z0-9-]+)$/.exec(rest) || [])[1] || ''; };
const isArticle = (path) => /^\/(?:en\/)?(?:noutati|competitii|news|racing)\/[^/]+\/?$/.test(path);

// /admin/statistici?zile=7|30|90
export async function statsPage(env, params) {
  const span = [7, 30, 90].includes(Number(params.get('zile'))) ? Number(params.get('zile')) : 30;
  const end = today(), start = plusDays(end, -(span - 1));
  const all = (await env.DB.prepare(`SELECT kind, key, SUM(n) AS n FROM stats WHERE day >= ? AND day <= ? GROUP BY kind, key`).bind(start, end).all()).results.map((r) => ({ ...r, n: Number(r.n) }));
  const daily = (await env.DB.prepare(`SELECT day, kind, SUM(n) AS n FROM stats WHERE day >= ? AND day <= ? AND kind IN ('p', 'v') GROUP BY day, kind`).bind(start, end).all()).results;
  const first = await env.DB.prepare(`SELECT MIN(day) AS d FROM stats`).first('d');
  const since = `${start}T00:00:00`;
  const orders = Number(await env.DB.prepare(`SELECT COUNT(*) AS n FROM merch_orders WHERE status != 'inceputa' AND at >= ?`).bind(since).first('n')) || 0;
  const kind = (k) => all.filter((r) => r.kind === k);
  const pages = kind('p'), visits = kind('v'), lands = kind('l'), camps = kind('c'), events = kind('e'), countries = kind('t'), cities = kind('o'), timed = kind('d'), stays = kind('s');
  const seconds = sumOf(timed.filter((r) => r.key === 'sec')), timedPages = sumOf(timed.filter((r) => r.key === 'n'));
  // how long each page holds a reader: its seconds over the times it was opened
  const opened = new Map(pages.map((r) => [r.key, r.n])), held = ranked(stays.filter((r) => opened.get(r.key)), 12);
  const topCountries = ranked(countries, 15), topCities = ranked(cities, 20);
  // the shop: a product's page in either language counts for the product
  const seen = new Map(), carted = new Map();
  for (const r of pages) { const k = productOf(r.key); if (k) seen.set(k, (seen.get(k) || 0) + r.n); }
  for (const r of events) if (r.key.startsWith('cos:')) carted.set(r.key.slice(4), (carted.get(r.key.slice(4)) || 0) + r.n);
  const products = [...new Set([...seen.keys(), ...carted.keys()])].map((k) => ({ key: k, n: seen.get(k) || 0, cart: carted.get(k) || 0 }));
  const days = [];
  for (let d = end; d >= start; d = plusDays(d, -1)) days.push(d);
  const onDay = (k, d) => sumOf(daily.filter((r) => r.kind === k && r.day === d)), mostDay = Math.max(0, ...days.map((d) => onDay('v', d)));
  const topSources = ranked(visits, 12), mostSource = topSources[0]?.n || 0;
  const tabs = `<nav class="tabs" aria-label="Perioada">${[[7, '7 zile'], [30, '30 de zile'], [90, '90 de zile']].map(([n, label]) => `<a href="/admin/statistici?zile=${n}"${n === span ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>`;
  return `${CSS}<div class="top"><div><h1>Statistici</h1><p class="note">Numărătoarea proprie a site-ului, fără cookie-uri${first ? `, pornită pe ${esc(shortDay(first))} ${esc(first.slice(0, 4))}` : ''}. Vizitele tale nu se numără cât ești intrat în admin.</p></div></div>
${tabs}
${panel('Pe scurt', `<dl class="nums"><div><dt>Vizite</dt><dd>${num(sumOf(visits))}</dd></div><div><dt>Pagini văzute</dt><dd>${num(sumOf(pages))}</dd></div><div><dt>Comenzi plătite în magazin</dt><dd>${num(orders)}</dd></div></dl>
<p class="note" style="margin-top:12px">O vizită începe când cineva ajunge pe site din altă parte sau scrie adresa. Paginile văzute numără fiecare pagină deschisă.</p>`, { id: 'scurt' })}
${panel('De unde vin vizitatorii', table([['Sursa'], ['Vizite', 'n'], ['', 'b']], topSources.map((r) => `<tr><td>${r.key === 'direct' ? 'Direct (adresă scrisă, semn de carte, aplicații)' : esc(r.key)}</td><td class="n">${num(r.n)}</td>${bar(r.n, mostSource)}</tr>`), 'Încă nicio vizită numărată în perioada aceasta.'), { id: 'surse' })}
${panel('Din ce țări și orașe', `${table([['Țara'], ['Vizite', 'n'], ['', 'b']], topCountries.map((r) => `<tr><td>${esc(countryName(r.key))}</td><td class="n">${num(r.n)}</td>${bar(r.n, topCountries[0].n)}</tr>`), 'Încă nicio vizită cu țara cunoscută în perioada aceasta. Țările și orașele se numără din 17 dec. 2026.')}
${topCities.length ? table([['Orașul'], ['Vizite', 'n'], ['', 'b']], topCities.map((r) => { const at = r.key.lastIndexOf(', '); return `<tr><td>${esc(r.key.slice(0, at))}, ${esc(countryName(r.key.slice(at + 2)))}</td><td class="n">${num(r.n)}</td>${bar(r.n, topCities[0].n)}</tr>`; }), '') : ''}
<p class="note" style="margin-top:12px">Țara și orașul sunt cele pe care Cloudflare le citește din adresa de rețea a vizitatorului; adresa nu se păstrează. Orașul e aproximativ, mai ales pe telefon, unde poate apărea orașul operatorului.</p>`, { id: 'locuri' })}
${panel('Cât stau pe site', `<dl class="nums four"><div><dt>Timp mediu pe vizită</dt><dd>${sumOf(visits) && seconds ? lasting(seconds / sumOf(visits)) : '–'}</dd></div><div><dt>Timp mediu pe pagină</dt><dd>${timedPages ? lasting(seconds / timedPages) : '–'}</dd></div><div><dt>Pagini pe vizită</dt><dd>${sumOf(visits) ? (sumOf(pages) / sumOf(visits)).toFixed(1).replace('.', ',') : '–'}</dd></div><div><dt>Timp în total</dt><dd>${seconds ? lasting(seconds) : '–'}</dd></div></dl>
${table([['Pagina'], ['Timp mediu', 'n'], ['Timp în total', 'n']], held.map((r) => `<tr><td><a href="${esc(r.key)}" target="_blank" rel="noopener">${esc(PAGE_NAMES[r.key] || r.key)}</a></td><td class="n">${lasting(r.n / opened.get(r.key))}</td><td class="n">${lasting(r.n)}</td></tr>`), 'Încă niciun timp măsurat în perioada aceasta. Timpul se măsoară din 17 dec. 2026.')}
<p class="note" style="margin-top:12px">Se numără doar timpul cât pagina e în față, pe ecran: o filă lăsată deschisă în spate nu se adună, iar o pagină ținută în față mai mult de 30 de minute se oprește la 30.</p>`, { id: 'timp' })}
${panel('Magazin', `<dl class="nums four"><div><dt>Produse văzute</dt><dd>${num(sumOf([...seen.values()].map((n) => ({ n }))))}</dd></div><div><dt>Puse în coș</dt><dd>${num(sumOf([...carted.values()].map((n) => ({ n }))))}</dd></div><div><dt>Plăți începute</dt><dd>${num(sumOf(events.filter((r) => r.key === 'plata')))}</dd></div><div><dt>Comenzi plătite</dt><dd>${num(orders)}</dd></div></dl>
${table([['Produs'], ['Văzut', 'n'], ['În coș', 'n']], ranked(products, 15).map((r) => `<tr><td><a href="/shop/p/${esc(r.key)}" target="_blank" rel="noopener">${esc(r.key)}</a></td><td class="n">${num(r.n)}</td><td class="n">${num(r.cart)}</td></tr>`), 'Încă niciun produs văzut în perioada aceasta.')}`, { id: 'magazin' })}
${panel('Articole', table([['Articol'], ['Văzut', 'n'], ['', 'b']], pageRows(pages.filter((r) => isArticle(r.key)), 15), 'Încă niciun articol citit în perioada aceasta.'), { id: 'articole' })}
${panel('Paginile cele mai văzute', table([['Pagina'], ['Văzută', 'n'], ['', 'b']], pageRows(pages, 20), 'Încă nicio pagină numărată în perioada aceasta.'), { id: 'pagini' })}
${panel('Pe ce pagină intră', table([['Pagina'], ['Vizite', 'n'], ['', 'b']], pageRows(lands, 12), 'Încă nicio vizită numărată în perioada aceasta.'), { id: 'intrari' })}
${camps.length ? panel('Campanii din linkuri', table([['Campanie'], ['Vizite', 'n']], ranked(camps, 15).map((r) => `<tr><td>${esc(r.key)}</td><td class="n">${num(r.n)}</td></tr>`), ''), { id: 'campanii' }) : ''}
${panel('Pe zile', table([['Ziua'], ['Vizite', 'n'], ['Pagini', 'n'], ['', 'b']], days.map((d) => `<tr><td>${esc(shortDay(d))}</td><td class="n">${num(onDay('v', d))}</td><td class="n">${num(onDay('p', d))}</td>${bar(onDay('v', d), mostDay)}</tr>`), ''), { id: 'zile' })}`;
}
