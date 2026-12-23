// A document for the school: some of the shop's products as the production partner's mock-ups show them, to be
// approved before anything is sold. It is made where the pictures are, and printed or saved as a PDF from the browser.
// In English, the school's working language.
import { panel } from '../admin/pages.js';
import { esc } from '../admin/util.js';
import { itemByKey } from './range.js';
import { catalogKept } from './store.js';
import { PLACE_EN, SELLER, contactOf } from './words.js';

// the products proposed first: one of each kind of printing
const FIRST = [];
const PRINTS = { DTG: 'Direct-to-garment print', SUBLIMATION: 'Sublimation print', 'CUT-SEW': 'All-over sublimation print', UV: 'UV print', DIGITAL: 'Digital print', DTFILM: 'Direct-to-film print' };
function technique(entry, product) {
  const types = entry.art.map(([type]) => type), sewn = types.filter((x) => x.startsWith('embroidery')).length;
  if (sewn) return sewn < types.length ? 'Embroidery, with a direct-to-garment print on the back' : 'Embroidery';
  return types.some((x) => /dtf/.test(x)) ? PRINTS.DTFILM : PRINTS[product?.techniques?.[0]] || 'Print';
}
// how the design is put on the product
function logoUsed(entry) {
  const tones = entry.art.map(([, , tone]) => tone);
  if (tones.includes('e')) return 'Embroidered: light threads on dark products, dark threads on light ones.';
  if (tones.includes('p')) return 'Printed: the light version of the design on dark colours, the dark version on light colours.';
  return 'Printed in the design’s own colours.';
}
const products = async (env) => (await env.DB.prepare(`SELECT data FROM merch_products`).all()).results.map((r) => JSON.parse(r.data)).sort((a, b) => a.pos - b.pos);
const pictures = (p) => { const lists = Object.values(p.images || {}); return [...lists.map((l) => l[0]), ...lists.flatMap((l) => l.slice(1))].filter(Boolean); };

// The page where the importer chooses the products of the document
export async function approvalPage(env) {
  const list = await products(env), withPics = list.filter((p) => pictures(p).length), first = new Set(FIRST.filter((k) => withPics.some((p) => p.key === k)));
  const body = `<div class="top"><h1>Document pentru aprobarea școlii</h1></div>
<p class="lead">Alege 6–8 produse. Documentul le arată cu machetele furnizorului și cu felul în care e pus designul, în engleză, gata de trimis școlii.</p>
${withPics.length ? `<form method="get" action="/admin/merch/aprobare/document">
${panel('Produsele din document', `<div class="opts">${withPics.map((p) => `<label class="check"><input type="checkbox" name="p" value="${esc(p.key)}"${first.has(p.key) ? ' checked' : ''}><span>${esc(p.ro)}</span></label>`).join('')}</div>
<div class="acts"><button class="btn lime">Fă documentul</button></div>
<p class="note">Se deschide o pagină de tipărit: apasă acolo „Tipărește sau salvează ca PDF” și alege „Save as PDF”. Atașezi PDF-ul la e-mailul către școală.</p>`, { no: '1' })}
</form>` : '<p class="lead">Niciun produs nu are încă poze. Fă întâi pozele, la <a href="/admin/merch/produse">Produse</a>.</p>'}`;
  return { title: 'Magazin: document pentru școală', body };
}

// The document itself: a page of its own, made to be printed on A4
export async function approvalDocument(env, keys, today) {
  const [list, catalog] = await Promise.all([products(env), catalogKept(env)]), chosen = keys.map((k) => list.find((p) => p.key === k)).filter((p) => p && itemByKey(p.key) && pictures(p).length).slice(0, 12);
  if (!chosen.length) return null;
  const item = (p, n) => { const entry = itemByKey(p.key), base = catalog[p.pf]?.product, colours = [...new Set(p.variants.map((v) => v.c).filter(Boolean))];
    return `<section class="item">
<h2>${n + 1}. ${esc(p.en)}</h2>
<div class="pics">${pictures(p).slice(0, 3).map((src) => `<img src="${esc(src)}" alt="">`).join('')}</div>
<dl>
${base ? `<div><dt>Product</dt><dd>${esc(base.title)}</dd></div>` : ''}
${colours.length ? `<div><dt>Colours</dt><dd>${esc(colours.join(', '))}</dd></div>` : ''}
<div><dt>Print placement</dt><dd>${esc(PLACE_EN[entry.logo] || entry.logo)}</dd></div>
<div><dt>Print</dt><dd>${logoUsed(entry)}</dd></div>
<div><dt>Technique</dt><dd>${technique(entry, base)}</dd></div>
</dl>
</section>`; };
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex, nofollow">
<title>Tcustom × IBSB: mock-ups for approval</title>
<style>
@page { size: A4; margin: 14mm; }
* { box-sizing: border-box; }
body { margin: 0 auto; max-width: 820px; padding: 24px; color: #14213D; font: 14px/1.5 Arial, Helvetica, sans-serif; }
.bar { display: flex; gap: 16px; align-items: center; padding: 12px 16px; background: #E0BC62; }
.bar button { padding: 10px 18px; border: 2px solid #14213D; background: #14213D; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
.bar a { color: inherit; }
header { display: flex; flex-wrap: wrap; align-items: center; gap: 12px 24px; margin: 24px 0 16px; padding-bottom: 16px; border-bottom: 2px solid #14213D; }
header img { height: 64px; width: auto; max-width: 100%; }
header div { flex: 1 1 320px; }
h1 { margin: 0 0 4px; font-size: 24px; }
header p, .lead { margin: 0; }
.lead { margin-bottom: 8px; }
.item { padding: 16px 0; border-bottom: 1px solid #c9ccce; break-inside: avoid; }
h2 { margin: 0 0 10px; font-size: 17px; }
.pics { display: flex; gap: 8px; margin-bottom: 10px; }
.pics img { width: calc((100% - 16px) / 3); aspect-ratio: 1 / 1; object-fit: cover; background: #F2F4EA; }
dl { margin: 0; }
dl div { display: flex; gap: 12px; padding: 2px 0; }
dt { flex: none; width: 130px; color: #434648; }
dd { margin: 0; }
.sign { display: flex; gap: 32px; margin-top: 28px; break-inside: avoid; }
.sign div { flex: 1; padding-top: 44px; border-bottom: 1px solid #14213D; }
.sign span { display: block; margin-top: 6px; color: #434648; font-size: 12px; }
@media print { .bar { display: none; } body { padding: 0; max-width: none; } }
</style></head>
<body>
<p class="bar"><button type="button" data-print>Tipărește sau salvează ca PDF</button><a href="/admin/merch/aprobare">Înapoi la alegerea produselor</a></p>
<header><img src="/assets/img/mail-tcustom.png" alt="Tcustom"><div><h1>Mock-ups for approval</h1><p>Tcustom (${esc(SELLER.name)})${contactOf(env) ? `, ${esc(contactOf(env))}` : ''}, ${esc(today)}</p></div></header>
<p class="lead">We send for the school's approval, before anything is sold, the mock-ups of products of the Tcustom shop. The pictures are the production partner's own mock-ups of the print files on the real products.</p>
<p class="lead">The school's name, crest and motto are used unchanged: scaled only, never redrawn, recoloured or distorted. The products are made to order in the European Union.</p>
${chosen.map(item).join('\n')}
<div class="sign"><div><span>Approved by (name, role)</span></div><div><span>Date and signature</span></div></div>
<script src="/assets/tipar.js"></script>
</body></html>`;
}
