// The lists: the whole shop, a department, a collection, what a search found. One page of products beside the
// filters that narrow it: the kind of product, the design (by collection), the colour, and the size where clothes
// are listed. The filters are one form that works without scripts; the shop answers it with the list's tidy address.
import { clean, esc } from '../admin/util.js';
import { DESIGNS, SECTIONS } from './range.js';
import { FAMILIES, bySize, designFull } from './sold.js';
import { COLLECTIONS, HOUSES, PATH, W, sizeName } from './words.js';
import { CRESTS, art, card, crest, crumbs, designOf, pathsOf, sectionLong, sectionName, trailLd } from './parts.js';

const isDep = (k) => SECTIONS.some(([key]) => key === k), isCol = (k) => COLLECTIONS.some(([key]) => key === k);
// what each family of colours looks like, for its swatch
const FAM_CC = { white: '#FFFFFF', black: '#111111', navy: '#1F2A44', grey: '#A9A9AD', cream: '#EFE6D0', red: '#C8372D', orange: '#E8801A', yellow: '#F2C230', green: '#3E8E5A', teal: '#2E9CA6', blue: '#3D6FD1', purple: '#7B4FB3', pink: '#E66AA2' };
// figures with their thousands set apart, as each language does it
const num = (n, lang) => String(n).replace(/\B(?=(\d{3})+$)/g, lang === 'en' ? ',' : '.');
const counted = (n, lang) => W[lang].count(n).replace(String(n), num(n, lang));

// What a list is narrowed by, read from its address: "section" is the path's department or collection, the rest is
// the query (the form's own fields among it: dep, design=c:<collection> for a whole collection, and via=col when it
// was sent from a collection's page). "lead" says whose page the list is when it has both a department and a
// collection: a collection's page narrowed to a department stays the collection's (its crest and designs stay).
export function listState(section, params) {
  const pick = clean(params.get('design'), 24), design = designOf(pick) ? pick : '', whole = pick.startsWith('c:') && isCol(pick.slice(2)) ? pick.slice(2) : '';
  const dep = isDep(section) ? section : isDep(params.get('dep')) ? params.get('dep') : '';
  const col = design ? designOf(design)[1] : whole || (isCol(section) ? section : isCol(params.get('col')) ? params.get('col') : '');
  const lead = col && (isCol(section) || params.get('via') === 'col' || !dep) ? 'col' : dep ? 'dep' : '';
  const colour = FAMILIES.includes(params.get('culoare')) ? params.get('culoare') : '', order = ['pret-mic', 'pret-mare'].includes(params.get('ordine')) ? params.get('ordine') : '';
  return { lead, dep, col, design, colour, size: clean(params.get('marime'), 24), q: clean(params.get('q'), 60), order, page: Math.max(1, Math.floor(Number(params.get('pagina'))) || 1) };
}
// The tidy address of a list: its own page in the path (the department's, or the collection's where the collection
// leads), the rest in the query, always in the same order. "change" is what a link changes; any change but the
// page's number starts again at the first page.
export function listAddress(lang, state, change = {}) {
  const s = { ...state, page: 1, ...change }, path = PATH[lang], col = s.design ? designOf(s.design)[1] : s.col, byCol = col && (s.lead === 'col' || !s.dep), u = new URLSearchParams();
  if (byCol && s.dep) u.set('dep', s.dep);
  if (!byCol && col && !s.design) u.set('col', col);
  if (s.design) u.set('design', s.design);
  if (s.colour) u.set('culoare', s.colour);
  if (s.size) u.set('marime', s.size);
  if (s.q) u.set('q', s.q);
  if (s.order) u.set('ordine', s.order);
  if (s.page > 1) u.set('pagina', String(s.page));
  const said = u.toString();
  return `${byCol ? path.section(col) : s.dep ? path.section(s.dep) : path.all}${said ? `?${said}` : ''}`;
}
// whether an address is not the tidy one of what it asks for (the form's own, or an old one): the visitor is sent on
export const listMoved = (lang, path, params, state) => path !== listAddress(lang, state).split('?')[0] || params.has('via') || String(params.get('design') || '').startsWith('c:') || [...params.values()].some((v) => v === '');

// the pages' numbers: the first, the last, the one shown and its neighbours
function pager(lang, found, to) {
  if (found.pages < 2) return '';
  const t = W[lang], p = found.page, last = found.pages, shown = [...new Set([1, p - 1, p, p + 1, last].filter((n) => n >= 1 && n <= last))].sort((a, b) => a - b), items = [];
  let before = 0;
  for (const n of shown) {
    if (n - before > 1) items.push('<span class="gap" aria-hidden="true">…</span>');
    items.push(n === p ? `<span class="pg on" aria-current="page"><span class="sr">${t.pageN(n)}</span><span aria-hidden="true">${n}</span></span>` : `<a class="pg${Math.abs(n - p) === 1 && n !== 1 && n !== last ? ' near' : ''}" href="${to({ page: n })}#lista" aria-label="${t.pageN(n)}">${n}</a>`);
    before = n;
  }
  const arrow = (d) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
  return `<nav class="pager" aria-label="${t.pagesNav}">${p > 1 ? `<a class="pg step" rel="prev" href="${to({ page: p - 1 })}#lista">${arrow('M15 5l-7 7 7 7')}<span>${t.prev}</span></a>` : ''}${items.join('')}${p < last ? `<a class="pg step" rel="next" href="${to({ page: p + 1 })}#lista"><span>${t.next}</span>${arrow('M9 5l7 7-7 7')}</a>` : ''}</nav>`;
}

// "found": { list (light products, priced), total, page, pages, per, facets } (sold.js); "state": listState's
export function listPage(lang, found, state) {
  const t = W[lang], path = PATH[lang], s = state, f = found.facets, to = (change) => esc(listAddress(lang, s, change));
  // whose page the list is: a collection's (where it leads) or a department's; else what was looked for, or the whole shop
  const byCol = s.col && (s.lead === 'col' || !s.dep), subject = byCol ? s.col : s.dep, title = subject ? sectionName(subject, lang) : s.q ? t.found(s.q) : t.allProducts;
  const here = listAddress(lang, { lead: byCol ? 'col' : '', dep: byCol ? '' : s.dep, col: byCol ? s.col : '' }), sought = subject ? t.seo[subject] || sectionLong(subject, lang) : title;
  // ---- the filters
  const opt = (field, value, on, inner, n) => `<label class="fopt${on ? ' on' : ''}"><input type="radio" name="${field}" value="${esc(value)}"${on ? ' checked' : ''}>${inner}${n === undefined ? '' : `<small>${num(n, lang)}</small>`}</label>`;
  const sum = (map) => [...map.values()].reduce((a, b) => a + b, 0), deps = SECTIONS.map(([k]) => k).filter((k) => f.deps.get(k) || k === s.dep);
  const depBox = `<fieldset class="facet"><legend>${t.fProduct}</legend>
${opt('dep', '', !s.dep, `<span>${sectionName('toate', lang)}</span>`, sum(f.deps))}
${deps.map((k) => opt('dep', k, k === s.dep, `<span>${esc(sectionName(k, lang))}</span>`, f.deps.get(k) || 0)).join('\n')}
</fieldset>`;
  // A collection and its designs: a line that opens (open where the list is narrowed to it, and the school's own when
  // nothing is chosen), with the whole collection as its first choice. Only what the other filters leave something of.
  const group = (col) => { const whole = !s.design && s.col === col, mine = DESIGNS.filter((d) => d[1] === col && (f.designs.get(d[0]) || s.design === d[0])), n = f.cols.get(col) || 0, open = whole || mine.some((d) => d[0] === s.design) || (col === 'ibsb' && !s.col && !s.design);
    return n || whole || mine.length ? `<details class="facet-col"${open ? ' open' : ''}><summary>${crest(col, 24)}<span>${esc(sectionName(col, lang))}</span><small>${num(n, lang)}</small></summary>
${opt('design', `c:${col}`, whole, `<span>${t.wholeCol}</span>`, n)}
${mine.map((d) => opt('design', d[0], s.design === d[0], `${art(d[0], { small: true })}<span>${esc(d[2])}</span>`, f.designs.get(d[0]) || 0)).join('\n')}
</details>` : ''; };
  const houses = HOUSES.reduce((a, k) => a + (f.cols.get(k) || 0), 0);
  const designBox = `<fieldset class="facet designs"><legend>${t.fDesign}</legend>
${opt('design', '', !s.design && !s.col, `<span>${t.allDesigns}</span>`, sum(f.cols))}
${group('ibsb')}
${houses || s.col === 'case' ? opt('design', 'c:case', !s.design && s.col === 'case', `<span class="crests">${HOUSES.map((k) => crest(k, 18)).join('')}</span><span>${t.allHouses}</span>`, houses) : ''}
${HOUSES.map(group).join('\n')}
</fieldset>`;
  const fams = FAMILIES.filter((k) => f.colours.get(k) || k === s.colour);
  const colourBox = fams.length > 1 || s.colour ? `<fieldset class="facet colours"><legend>${t.fColour}</legend>
${opt('culoare', '', !s.colour, `<span>${t.anyColour}</span>`)}
${fams.map((k) => opt('culoare', k, k === s.colour, `<i class="sw" style="--c:${FAM_CC[k]}"></i><span>${t.fams[k]}</span>`, f.colours.get(k) || 0)).join('\n')}
</fieldset>` : '';
  const sizes = [...f.sizes.keys()].sort(bySize);
  const sizeBox = (sizes.length > 1 && sizes.length <= 16) || s.size ? `<fieldset class="facet sizes"><legend>${t.fSize}</legend>
<div class="facet-chips">${opt('marime', '', !s.size, `<span>${t.anySize}</span>`)}${[...new Set([...sizes, ...(s.size ? [s.size] : [])])].sort(bySize).map((k) => opt('marime', k, k === s.size, `<span>${esc(sizeName(k, lang))}</span>`)).join('')}</div>
</fieldset>` : '';
  // ---- what narrows the list now, each with a way out
  const chip = (label, change) => `<a class="fchip" href="${to(change)}" aria-label="${esc(t.removeF(label))}"><span>${esc(label)}</span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></a>`;
  const chips = [byCol && s.dep ? chip(sectionName(s.dep, lang), { dep: '' }) : '', !byCol && s.col && !s.design ? chip(sectionName(s.col, lang), { col: '' }) : '', s.design ? chip(designFull(s.design), { design: '', col: byCol ? s.col : '' }) : '',
    s.colour ? chip(t.fams[s.colour], { colour: '' }) : '', s.size ? chip(sizeName(s.size, lang), { size: '' }) : '', s.q && subject ? chip(`“${s.q}”`, { q: '' }) : ''].filter(Boolean);
  const narrowed = chips.length;
  // ---- a collection's own head: its crest, what it is, and its designs to pick from
  const rail = (col) => DESIGNS.filter((d) => d[1] === col).map((d) => `<a class="pick${s.design === d[0] ? ' on' : ''}" href="${to({ design: s.design === d[0] ? '' : d[0], col })}"${s.design === d[0] ? ' aria-current="true"' : ''}>${art(d[0])}<span>${esc(d[2])}</span></a>`).join('');
  const head = byCol && s.col === 'case' ? `<header class="lst-head col col-case">
<div class="lst-title"><div><h1 class="display">${esc(title)}</h1><p>${t.colLead.case}</p></div></div>
<div class="houses">${HOUSES.map((k) => `<a class="house house-${k}" href="${esc(listAddress(lang, { col: k }))}"><img src="/assets/img/${CRESTS[k]}" alt="" width="96" height="100" loading="lazy"><strong class="display">${esc(sectionName(k, lang))}</strong><span>${t.designsN(DESIGNS.filter((d) => d[1] === k).length)}</span></a>`).join('')}</div>
</header>` : byCol ? `<header class="lst-head col col-${s.col}">
<div class="lst-title"><img class="lst-crest" src="/assets/img/${CRESTS[s.col]}" alt="${s.col === 'ibsb' ? t.crestAlt : esc(t.houseAlt(title))}" width="96" height="100"><div><h1 class="display">${esc(title)}</h1><p>${t.colLead[s.col]}</p></div></div>
<div class="picks" role="group" aria-label="${t.fDesign}">${rail(s.col)}</div>
</header>` : `<header class="lst-head"><h1 class="display">${esc(title)}</h1></header>`;
  const first = (found.page - 1) * (found.per || found.list.length) + 1;
  // a search that met nothing: said in its own words, with the departments as ways on
  const none = found.total ? '' : `<div class="lst-none"><p class="shop-lead">${s.q && !narrowed ? t.noneQ(esc(s.q)) : narrowed || s.q ? t.none : t.soon}</p>${s.q && !narrowed ? `<p>${t.noneTry}</p><p class="lst-ways">${SECTIONS.filter(([k]) => found.all?.deps?.[k]).map(([k]) => `<a class="btn quiet small" href="${path.section(k)}">${esc(sectionName(k, lang))}</a>`).join('')}<a class="btn small" href="${path.all}">${sectionName('toate', lang)}</a></p>` : narrowed || s.q ? `<p><a class="btn quiet" href="${esc(subject ? here : path.all)}">${t.noneAll}</a></p>` : ''}</div>`;
  // a search that met nothing has nothing to narrow: its page stands without the filters
  const bare = !found.total && s.q && !narrowed;
  return { title: `${sought} | ${t.tail}`, desc: subject ? t.seoDesc(sought) : t.desc, at: subject || 'toate', q: s.q, robots: !(s.q || narrowed || s.order || found.page > 1), ld: [trailLd([[t.shop, path.home], [title, '']])],
    paths: pathsOf((x) => (byCol ? x.section(s.col) : s.dep ? x.section(s.dep) : x.all)), main: `<section class="wrap lst">
${crumbs(lang, [[t.shop, path.home], [title, '']])}
${head}
${bare ? none : `<div class="lst-cols">
<aside class="facets" id="filtre" aria-label="${t.filters}">
<form id="lf" action="${path.all}" method="get" data-facets>
<div class="facets-top"><strong>${t.filters}</strong><a class="ib" href="#lista" data-facets-close aria-label="${t.filtersClose}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></a></div>
${s.q ? `<input type="hidden" name="q" value="${esc(s.q)}">` : ''}${byCol ? '<input type="hidden" name="via" value="col">' : ''}
${depBox}
${designBox}
${colourBox}
${sizeBox}
<div class="facets-go"><button class="btn">${t.show}</button></div>
</form>
</aside>
<div class="lst-main" id="lista">
<div class="lst-bar">
<a class="btn quiet small lst-open" href="#filtre" data-facets-open><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg>${t.filters}${narrowed ? `<b>${narrowed}</b>` : ''}</a>
<p class="lst-n">${counted(found.total, lang)}</p>
<label class="lst-sort"><span>${t.order}</span><select name="ordine" form="lf" data-auto>${t.orders.map(([value, text]) => `<option value="${value}"${value === s.order ? ' selected' : ''}>${text}</option>`).join('')}</select></label>
</div>
<p class="lst-n under">${counted(found.total, lang)}</p>
${chips.length ? `<div class="fchips">${chips.join('')}<a class="u" href="${esc(here)}">${t.noneAll}</a></div>` : ''}
${found.list.length ? `<div class="grid">
${found.list.map((p, n) => card(p, lang, { eager: n < 4, lead: s.design ? 'thing' : 'design' })).join('\n')}
</div>
${found.pages > 1 ? `<p class="lst-range">${t.showing(num(first, lang), num(first + found.list.length - 1, lang), num(found.total, lang))}</p>` : ''}
${pager(lang, found, to)}` : none}
</div>
</div>`}
</section>` };
}
