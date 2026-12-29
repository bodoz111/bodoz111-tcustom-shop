// Builds dist/, what Cloudflare serves beside the Worker: the frame the shop's pages stand in (dist/shell/<lang>.txt,
// filled by src/merch/shop.js), the pages of text, and the static files. Run: node build.mjs. No dependencies.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CREAM, NAVY, icon, logo } from './src/brand.js';
import { SECTIONS } from './src/merch/range.js';
import { COLLECTIONS, FRAME, HOUSES, LANGS, PAGES, PATH, SELLER, WITHDRAW, langSwitch } from './src/merch/words.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.OUT_DIR ? path.resolve(process.env.OUT_DIR) : path.join(ROOT, 'dist');
const DOMAIN = 'https://tcustom.shop';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// The stylesheet is written in parts (src/css/*.css, joined in the order of their names): the frame, what the shop's
// pages share, then each kind of page.
const CSS = fs.readdirSync(path.join(ROOT, 'src', 'css')).filter((f) => f.endsWith('.css')).sort().map((f) => fs.readFileSync(path.join(ROOT, 'src', 'css', f), 'utf8')).join('\n');
// The stylesheet and the scripts carry a stamp of their content in their address, so a page never pairs with an older
// copy that a browser kept.
const stamp = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 8);
const stamped = (f) => `/assets/${f}?v=${f === 'site.css' ? stamp(CSS) : stamp(fs.readFileSync(path.join(ROOT, 'src', f)))}`;
const write = (to, text) => { const at = path.join(OUT, to.endsWith('/') ? `${to}index.html` : to); fs.mkdirSync(path.dirname(at), { recursive: true }); fs.writeFileSync(at, text); };
const collection = (key, lang) => COLLECTIONS.find(([k]) => k === key)[lang === 'ro' ? 1 : 2];

// "paths" is a page's address in each language, or the mark the Worker fills for a page of the shop. English is the
// language a visitor of any other language is sent to.
function head(lang, title, desc, paths) {
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="${NAVY}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="icon" href="/favicon.ico" sizes="48x48">
<link rel="apple-touch-icon" href="/assets/img/apple-touch-icon.png">
<title>${title}</title>
<meta name="description" content="${desc}">
${typeof paths === 'string' ? paths : `<link rel="canonical" href="${DOMAIN}${paths[lang]}">
${LANGS.filter((l) => paths[l]).map((l) => `<link rel="alternate" hreflang="${l}" href="${DOMAIN}${paths[l]}">`).join('\n')}
<link rel="alternate" hreflang="x-default" href="${DOMAIN}${paths.en}">`}
<meta property="og:title" content="${title}">
<meta property="og:description" content="${desc}">
<meta property="og:image" content="${DOMAIN}/assets/img/og.png">
<meta property="og:type" content="website">
<link rel="preload" href="/assets/fonts/archivo.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${stamped('site.css')}">
</head>`;
}

const crest = (key, size = 24) => `<img class="crest" src="/assets/img/c-${key}.webp" alt="" width="${size}" height="${size}">`;
// The bar: the logo, the collections, the search, the language and the basket, over the rugby stripe; under it the
// departments, one row of plain names. Every link that leads to a list carries data-nav="<key>": the Worker marks the
// one the page stands in. On phones the collections and the departments also wait in the menu behind its button
// (src/site.js), with the language switch, and the departments' row can be pushed sideways.
// "q" is what the search field holds: the Worker's mark on a page of the shop, nothing on a page of text.
function header(lang, paths, q = '') {
  const f = FRAME[lang], p = PATH[lang], pg = PAGES[lang];
  const langs = (inMenu) => (typeof paths === 'string' ? `%%LANGS${inMenu ? '_IN' : ''}%%` : langSwitch(lang, paths, LANGS.filter((l) => paths[l]), inMenu));
  const depts = [['toate', p.all], ...SECTIONS.map(([k]) => [k, p.section(k)])];
  return `<a class="skip" href="#main">${f.skip}</a>
<header class="top">
<div class="top-bar">
<div class="wrap top-in">
<button class="ib menu-btn" type="button" aria-expanded="false" aria-controls="drawer" aria-label="${f.openMenu}">${icon('menu', 24)}</button>
<a class="logo" href="${p.home}" aria-label="${f.home}">${logo(CREAM, NAVY)}</a>
<nav class="top-nav" aria-label="${f.collections}">
<a href="${p.section('ibsb')}" data-nav="ibsb">${collection('ibsb', lang)}</a>
<details class="drop"><summary data-nav="case">${collection('case', lang)}<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></summary>
<div class="drop-list">${HOUSES.map((k) => `<a href="${p.section(k)}" data-nav="${k}">${crest(k, 28)}${collection(k, lang)}</a>`).join('')}<a class="all" href="${p.section('case')}">${f.allHouses}</a></div></details>
<a href="${p.home}#causes">${f.tenth}</a>
</nav>
<form class="find" id="cauta" action="${p.all}" role="search"><label class="sr" for="q">${f.find}</label><input id="q" type="search" name="q" value="${q}" placeholder="${f.findHint}" maxlength="60" autocomplete="off" enterkeyhint="search"><button aria-label="${f.findGo}">${icon('find', 20)}</button></form>
<div class="top-end">
${langs(false)}
<button class="ib find-btn" type="button" aria-expanded="false" aria-controls="cauta" aria-label="${f.find}">${icon('find', 22)}</button>
<a class="cart" href="${p.cart}">${icon('cart', 20)}<span>${f.basket}</span><span class="cart-n" data-cart-count hidden>0</span></a>
</div>
</div>
</div>
<div class="stripe" aria-hidden="true"></div>
<nav class="depts" aria-label="${f.products}"><div class="wrap">${depts.map(([k, to]) => `<a href="${to}" data-nav="${k}">${f.nav[k]}</a>`).join('')}</div></nav>
<div class="drawer" id="drawer" hidden>
<div class="drawer-in" role="dialog" aria-modal="true" aria-label="${f.menu}">
<div class="drawer-top"><strong>${f.menu}</strong><button class="ib drawer-x" type="button" aria-label="${f.closeMenu}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
<p>${f.collections}</p>
<a href="${p.section('ibsb')}" data-nav="ibsb">${crest('ibsb', 28)}${collection('ibsb', lang)}</a>
${HOUSES.map((k) => `<a href="${p.section(k)}" data-nav="${k}">${crest(k, 28)}${collection(k, lang)}</a>`).join('\n')}
<p>${f.products}</p>
${depts.map(([k, to]) => `<a href="${to}" data-nav="${k}">${f.nav[k]}</a>`).join('\n')}
<p>${f.cols[1]}</p>
<a href="${p.home}#causes">${f.tenth}</a>
<a href="${pg.delivery}">${f.pages.delivery}</a>
<a href="${pg.returns}">${f.pages.returns}</a>
<a href="${pg.contact}">${f.pages.contact}</a>
${langs(true)}
</div>
</div>
</header>`;
}

function footer(lang) {
  const f = FRAME[lang], p = PATH[lang], pg = PAGES[lang], link = (to, label) => `<a href="${to}">${label}</a>`;
  return `<footer class="foot">
<div class="wrap foot-in">
<div class="foot-brand">${logo(CREAM, NAVY)}<p>${f.tagline}</p></div>
<nav aria-label="${f.collections}"><h2>${f.collections}</h2>${link(p.section('ibsb'), collection('ibsb', lang))}${HOUSES.map((k) => link(p.section(k), collection(k, lang))).join('')}${link(`${p.home}#causes`, f.tenth)}</nav>
<nav class="two" aria-label="${f.products}"><h2>${f.products}</h2>${link(p.all, f.nav.toate)}${SECTIONS.map(([k]) => link(p.section(k), f.nav[k])).join('')}</nav>
<nav aria-label="${f.cols[1]}"><h2>${f.cols[1]}</h2>${['delivery', 'returns'].map((k) => link(pg[k], f.pages[k])).join('')}${link(WITHDRAW[lang], f.withdraw)}${['warranty', 'contact'].map((k) => link(pg[k], f.pages[k])).join('')}</nav>
<nav aria-label="${f.cols[2]}"><h2>${f.cols[2]}</h2>${['terms', 'privacy', 'cookies'].map((k) => link(pg[k], f.pages[k])).join('')}</nav>
<div class="foot-end">
<div class="marks"><a class="sal" href="https://reclamatiisal.anpc.ro/" rel="noopener"><img src="/assets/img/anpc-sal-250x50.png" alt="${f.sal}" width="250" height="50" loading="lazy"></a><a href="https://anpc.ro/" rel="noopener">${f.anpc}</a></div>
<p>© ${new Date().getFullYear()} Tcustom. ${f.sold} ${SELLER.name}, ${SELLER[lang][0]}.</p>
</div>
</div>
</footer>
<script src="${stamped('site.js')}" defer></script>
<script src="${stamped('vizite.js')}" defer></script>
</body>
</html>`;
}

// a page of text, written here once and served as a file
const page = (lang, title, desc, paths, main) => `${head(lang, esc(title), esc(desc), paths)}
<body>
${header(lang, paths)}
<main id="main" class="shop">
${main}
</main>
${footer(lang)}`;

// The frame of the shop's pages, which are made in the Worker, where there is no build: this site's head, bar and
// footer around marks the Worker fills in. Kept as text files, so nothing rewrites their addresses.
const shopFrame = (lang) => `${head(lang, '%%TITLE%%', '%%DESC%%', '%%ALT%%')}
<body>
${header(lang, '%%LANGS%%', '%%Q%%')}
<main id="main" class="shop">
%%MAIN%%
</main>
${footer(lang)}`.replace('</head>', '%%HEAD%%</head>').replace('</body>', `<script src="${stamped('shop.js')}" defer></script>\n</body>`);

fs.rmSync(OUT, { recursive: true, force: true });
for (const lang of LANGS) { write(`shell/${lang}.txt`, shopFrame(lang)); write(`shell/${lang}-plain.txt`, shopFrame(lang)); }
write('assets/site.css', CSS);
for (const f of ['site.js', 'vizite.js', 'shop.js', 'intrare.js', 'tipar.js']) fs.copyFileSync(path.join(ROOT, 'src', f), path.join(OUT, 'assets', f));
// the door's script is asked for before anyone is let in: it stands at an address of its own (src/gate.js)
fs.copyFileSync(path.join(ROOT, 'src', 'door.js'), path.join(OUT, 'door.js'));
// assets/merch holds the print files: the maker fetches them from their public address
for (const dir of ['img', 'fonts', 'merch']) {
  if (!fs.existsSync(path.join(ROOT, 'assets', dir))) continue;
  fs.mkdirSync(path.join(OUT, 'assets', dir), { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, 'assets', dir))) fs.copyFileSync(path.join(ROOT, 'assets', dir, f), path.join(OUT, 'assets', dir, f));
}
for (const f of ['favicon.ico', 'favicon.svg']) fs.copyFileSync(path.join(ROOT, 'assets', 'img', f), path.join(OUT, f));
fs.copyFileSync(path.join(ROOT, 'src', '_headers'), path.join(OUT, '_headers'));
// what search engines are told once the shop is open; while it is closed the Worker answers "nothing" itself
fs.writeFileSync(path.join(OUT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\nSitemap: ${DOMAIN}/shop/sitemap.xml\n`);
const f = FRAME.en;
write('404.html', page('en', `${f.gone} | Tcustom`, f.goneP, { en: '/shop', ro: '/ro/magazin' }, `<section class="wrap doc"><h1 class="display">${f.gone}</h1><p class="shop-lead">${f.goneP} <a class="u" href="/">${f.goneGo}</a>.</p></section>`));
console.log(`built into ${OUT}`);
