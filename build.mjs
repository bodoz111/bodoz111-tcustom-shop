// Builds dist/, what Cloudflare serves beside the Worker: the frame the shop's pages stand in (dist/shell/<lang>.txt,
// filled by src/merch/shop.js), the pages of text, and the static files. Run: node build.mjs. No dependencies.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CREAM, NAVY, icon, logo } from './src/brand.js';
import { COLLECTIONS, FRAME, LANGS, PAGES, PATH, SELLER, WITHDRAW, langSwitch } from './src/merch/words.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const OUT = process.env.OUT_DIR ? path.resolve(process.env.OUT_DIR) : path.join(ROOT, 'dist');
const DOMAIN = 'https://tcustom.shop';
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// The stylesheet and the scripts carry a stamp of their content in their address, so a page never pairs with an older
// copy that a browser kept.
const stamped = (f) => `/assets/${f}?v=${crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, 'src', f))).digest('hex').slice(0, 8)}`;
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
<link rel="preload" href="/assets/fonts/fraunces.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${stamped('site.css')}">
</head>`;
}

// The bar: the logo, the collections, the language and the basket, over the rugby stripe. On phones the menu folds
// behind its button (src/site.js) and takes the language switch with it.
function header(lang, paths) {
  const f = FRAME[lang], p = PATH[lang];
  const langs = (inMenu) => (typeof paths === 'string' ? `%%LANGS${inMenu ? '_IN' : ''}%%` : langSwitch(lang, paths, LANGS.filter((l) => paths[l]), inMenu));
  return `<a class="skip" href="#main">${f.skip}</a>
<header class="top">
<div class="wrap top-in">
<a class="logo" href="${p.home}" aria-label="${f.home}">${logo(CREAM, NAVY)}</a>
<nav id="menu" aria-label="${f.menu}">
<a href="${p.section('ibsb')}">${collection('ibsb', lang)}</a>
<a href="${p.section('case')}">${collection('case', lang)}</a>
<a href="${p.all}">${f.everything}</a>
<a href="${p.home}#causes">${f.causes}</a>
${langs(true)}
</nav>
<div class="top-end">
${langs(false)}
<a class="ib find" href="${p.all}#cauta" aria-label="${f.find}">${icon('find')}</a>
<a class="cart" href="${p.cart}">${icon('cart', 18)}<span>${f.basket}</span><span class="cart-n" data-cart-count hidden>0</span></a>
<button class="ib menu-btn" type="button" aria-expanded="false" aria-controls="menu" aria-label="${f.openMenu}">${icon('menu', 24)}</button>
</div>
</div>
<div class="stripe" aria-hidden="true"></div>
</header>`;
}

function footer(lang) {
  const f = FRAME[lang], p = PATH[lang], pg = PAGES[lang], link = (to, label) => `<a href="${to}">${label}</a>`;
  return `<footer class="foot">
<div class="wrap foot-in">
<div class="foot-brand">${logo(CREAM, NAVY)}<p>${f.tagline}</p></div>
<nav aria-label="${f.cols[0]}"><h2>${f.cols[0]}</h2>${link(p.section('ibsb'), collection('ibsb', lang))}${link(p.section('case'), collection('case', lang))}${link(p.all, f.everything)}${link(`${p.home}#causes`, f.causes)}</nav>
<nav aria-label="${f.cols[1]}"><h2>${f.cols[1]}</h2>${['delivery', 'returns'].map((k) => link(pg[k], f.pages[k])).join('')}${link(WITHDRAW[lang], f.withdraw)}${['warranty', 'contact'].map((k) => link(pg[k], f.pages[k])).join('')}</nav>
<nav aria-label="${f.cols[2]}"><h2>${f.cols[2]}</h2>${['terms', 'privacy', 'cookies'].map((k) => link(pg[k], f.pages[k])).join('')}</nav>
<div class="foot-end">
<div class="marks"><a class="sal" href="https://reclamatiisal.anpc.ro/" rel="noopener"><img src="/assets/img/anpc-sal-250x50.png" alt="${f.sal}" width="250" height="50" loading="lazy"></a><a href="https://anpc.ro/" rel="noopener">${f.anpc}</a></div>
<p>© ${new Date().getFullYear()} Tcustom · ${f.sold} ${SELLER.name} · ${SELLER[lang][0]}</p>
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
${header(lang, '%%LANGS%%')}
<main id="main" class="shop">
%%MAIN%%
</main>
${footer(lang)}`.replace('</head>', '%%HEAD%%</head>').replace('</body>', `<script src="${stamped('shop.js')}" defer></script>\n</body>`);

fs.rmSync(OUT, { recursive: true, force: true });
for (const lang of LANGS) { write(`shell/${lang}.txt`, shopFrame(lang)); write(`shell/${lang}-plain.txt`, shopFrame(lang)); }
for (const f of ['site.css', 'site.js', 'vizite.js', 'shop.js', 'intrare.js', 'tipar.js']) { fs.mkdirSync(path.join(OUT, 'assets'), { recursive: true }); fs.copyFileSync(path.join(ROOT, 'src', f), path.join(OUT, 'assets', f)); }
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
