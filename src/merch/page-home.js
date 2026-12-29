// The first page: what the shop is and three things from it, then the ways in — by kind of product, by design, by
// house — a few products to start with, where the 10% goes, and who drew it all.
// "show": { depts: [{ section, n, p }], hero: [light product], picks: [light product] } (sold.js); "stats": { cols, designs, total };
// "causes": { list: [{ name, sum }], total, cur } once the shop has causes, or null.
import { esc } from '../admin/util.js';
import { icon, ten } from '../brand.js';
import { DESIGNS } from './range.js';
import { HOUSES, PAGES, PATH, W, price } from './words.js';
import { CRESTS, art, card, from, img, navName, pathsOf, picture, sectionName, tag, thing } from './parts.js';
import { listAddress } from './page-list.js';

export function homePage(lang, show, stats, causes = null) {
  const t = W[lang], path = PATH[lang], picks = show?.picks || [], depts = show?.depts || [], n = (x) => String(x).replace(/\B(?=(\d{3})+$)/g, lang === 'en' ? ',' : '.');
  const count = (k) => t.count(k).replace(String(k), n(k)), to = (state) => esc(listAddress(lang, state));
  // three things at the top of the page, of three kinds and three designs (sold.js picks them)
  const three = show?.hero?.length ? show.hero : picks.slice(0, 3);
  const pin = (p, k) => `<a class="pin pin-${k + 1}" href="${path.product(p.key)}"><span class="shot">${img(picture(p, p.variants[0].c), `${p.designName}, ${thing(p, lang)}`, 'ph', true)}</span>${tag(p.design)}<span class="pin-text"><strong>${esc(thing(p, lang))}</strong><span>${from(p.variants, lang)}</span></span></a>`;
  const ofCol = (col) => DESIGNS.filter((d) => d[1] === col);
  return { title: t.title, desc: t.desc, at: '', paths: pathsOf((x) => x.home), main: `<section class="hero on-navy">
<div class="wrap hero-in">
<div class="hero-text">
<h1 class="display">${t.h1}</h1>
<p>${t.lead}</p>
<div class="acts"><a class="btn gold big" href="${path.all}">${t.seeAll}</a><a class="u" href="#causes">${t.heroHow}</a></div>
</div>
${three.length ? `<div class="pins" role="group" aria-label="${t.heroPics}">
${three.map(pin).join('\n')}
<span class="seal" aria-hidden="true">${ten()}<span>${t.sealFor}</span></span>
</div>` : ''}
</div>
</section>
${depts.length ? `<section class="wrap block">
<h2 class="display">${t.homeDepts}</h2>
<div class="dept-grid">
${depts.map((d) => `<a class="dept" href="${path.section(d.section)}"><span class="shot">${img(picture(d.p, d.p.variants[0].c), '')}</span><strong>${esc(sectionName(d.section, lang))}</strong><span>${count(d.n)}</span></a>`).join('\n')}
<a class="dept all" href="${path.all}"><span class="shot"><span class="all-n display">${n(stats?.total || 0)}</span></span><strong>${navName('toate', lang)}</strong><span>${t.designsN(DESIGNS.length)}</span></a>
</div>
</section>
<section class="band chalk">
<div class="wrap block">
<div class="block-head"><div><h2 class="display">${t.homeDesigns}</h2><p>${t.homeDesignsP}</p></div><a class="btn ghost small" href="${path.section('ibsb')}"><img class="crest" src="/assets/img/c-ibsb.webp" alt="" width="20" height="20">${esc(sectionName('ibsb', lang))}</a></div>
<div class="picks seven">${ofCol('ibsb').map((d) => `<a class="pick" href="${to({ design: d[0] })}">${art(d[0])}<span>${esc(d[2])}</span></a>`).join('')}</div>
</div>
</section>
<section class="wrap block">
<div class="block-head"><div><h2 class="display">${t.homeHouses}</h2><p>${t.homeHousesP}</p></div></div>
<div class="house-grid">
${HOUSES.map((k) => `<a class="house-card house-${k}" href="${path.section(k)}">
<span class="house-top"><img src="/assets/img/${CRESTS[k]}" alt="${esc(t.houseAlt(sectionName(k, lang)))}" width="96" height="100" loading="lazy"><strong class="display">${esc(sectionName(k, lang))}</strong></span>
<span class="house-arts">${ofCol(k).map((d) => art(d[0])).join('')}</span>
<span class="house-go">${t.designsN(ofCol(k).length)}<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span>
</a>`).join('\n')}
</div>
</section>
${picks.length > 3 ? `<section class="wrap block">
<div class="block-head"><h2 class="display">${t.homePicks}</h2><a class="u" href="${path.all}">${t.seeAll}</a></div>
<div class="grid four">
${picks.slice(0, 8).map((p) => card(p, lang)).join('\n')}
</div>
</section>` : ''}` : `<section class="wrap block"><p class="shop-lead">${t.soon}</p></section>`}
<section class="give on-navy" id="causes">
<div class="wrap give-in${causes?.list.length ? '' : ' one'}">
<div class="give-ten display" aria-hidden="true">10%</div>
<div class="give-text"><h2 class="display">${t.giveH}</h2><p>${t.giveP}</p>${causes?.list.length ? `<a class="u" href="${PAGES[lang].causes}">${t.giveSee}</a>` : ''}</div>
${causes?.list.length ? `<div><ul class="give-list">${causes.list.map((c) => `<li><span>${icon('heart')}${esc(c.name)}</span><b>${price(c.sum, lang, causes.cur)}</b></li>`).join('')}</ul><p class="give-total">${t.giveTotal(price(causes.total, lang, causes.cur))}</p></div>` : ''}
</div>
</section>
<section class="wrap made">
<div class="made-pics"><span>${art('motto')}</span><span>${art('stamps')}</span><span>${art('badges')}</span></div>
<div class="made-text"><h2 class="display">${t.madeH}</h2><p>${t.madeP}</p><p class="made-co"><img src="/assets/img/ibsb-crest.png" alt="${t.crestAlt}" width="58" height="60" loading="lazy"><span>${t.coP}</span></p></div>
</section>` };
}
