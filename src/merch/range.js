// The shop's range: what is sold, department by department, and the rule that prices it.
// A product of the shop is one of the designs below on a plain product of the production partner's catalogue (a
// "base"). Until a base's print data is read from the partner and its print files are drawn to those measures, its
// entry has no "art": the admin reads it, Magazin → Tipar shows where and how large it prints, and nothing of it is
// made or sold. The bases were first chosen from those printed in the partner's European houses.
export const SECTIONS = [['tricouri', 'Tricouri și topuri', 'T-shirts and tops'], ['hanorace', 'Hanorace și bluze', 'Hoodies and sweatshirts'], ['copii', 'Copii și bebeluși', 'Kids and babies'],
  ['sepci', 'Șepci și pălării', 'Caps and hats'], ['genti', 'Genți', 'Bags'], ['cani', 'Căni și sticle', 'Mugs and bottles'], ['tech', 'Telefon și birou', 'Phone and desk'],
  ['papetarie', 'Papetărie și stickere', 'Stationery and stickers'], ['casa', 'Pentru casă', 'Home and living'], ['postere', 'Postere și tablouri', 'Posters and wall art'], ['accesorii', 'Accesorii', 'Accessories']];

// The designs: [key, collection (words.js), name]. Seven for the school and four for each house, as the owner chose
// them on 23 December 2026. A design's name is its own, the same in both languages.
export const DESIGNS = [
  ['varsity', 'ibsb', 'Varsity ’00'], ['stamps', 'ibsb', 'Border Stamps'], ['motto', 'ibsb', 'Motto'], ['pop', 'ibsb', 'Pop Crest'], ['elements', 'ibsb', 'Elements'], ['badges', 'ibsb', 'Merit Badges'], ['lost', 'ibsb', 'Lost Property'],
  ['t-bear', 'transilvania', 'Bear Minimum'], ['t-settings', 'transilvania', 'Settings'], ['t-excuse', 'transilvania', 'The Excuse'], ['t-search', 'transilvania', 'The Search'],
  ['m-here', 'muntenia', 'You Are Here'], ['m-wing', 'muntenia', 'Wing It'], ['m-settings', 'muntenia', 'Settings'], ['m-excuse', 'muntenia', 'The Excuse'],
  ['d-only', 'dobrogea', 'The Only D'], ['d-excuse', 'dobrogea', 'The Excuse'], ['d-settings', 'dobrogea', 'Settings'], ['d-creature', 'dobrogea', 'Mythical Creature'],
];

// One print of a product: [placement at the partner, print file in assets/merch, tone, and "fit" where the size of the
// print area is not confirmed, so an order lets the partner fit the file itself]. The tone says which version of the
// art goes on which colour: "p" printed (the light version on dark products, the dark one on light), "e" embroidered,
// or "" for a file that has one version. A file that differs by size is given as { <size>: file }.
// key, department, name (ro, en), the partner's product, colours wanted, where the print goes (in words), its prints
const item = (key, section, ro, en, pf, colours, logo, art, more = {}) => ({ key, section, ro, en, pf, colours, logo, art, sizes: null, options: [], ...more });
const FLAT = [{ id: 'embroidery_type', value: 'flat' }];
const LIGHT_DARK = ['White', 'Navy', 'Black'];
// The bases, waiting for their print data (art: null). The partner's product numbers come from a range checked on
// 14 December 2026 for being printed in Europe; each is read again from the partner before anything is drawn.
export const RANGE = [
  item('tricou', 'tricouri', 'Tricou', 'T-shirt', 71, LIGHT_DARK, 'pe piept', null),
  item('tricou-maneca-lunga', 'tricouri', 'Tricou cu mânecă lungă', 'Long sleeve T-shirt', 57, LIGHT_DARK, 'pe piept', null),
  item('polo', 'tricouri', 'Polo', 'Polo shirt', 810, LIGHT_DARK, 'brodat, pe pieptul stâng', null),
  item('hanorac', 'hanorace', 'Hanorac', 'Hoodie', 146, ['Navy', 'Sport Grey', 'Black', 'White'], 'pe piept', null),
  item('hanorac-fermoar', 'hanorace', 'Hanorac cu fermoar', 'Zip hoodie', 692, ['Navy', 'Sport Grey', 'Black'], 'brodat, pe pieptul stâng', null),
  item('hanorac-organic', 'hanorace', 'Hanorac din bumbac organic', 'Organic cotton hoodie', 821, LIGHT_DARK, 'pe piept', null),
  item('bluza', 'hanorace', 'Bluză', 'Sweatshirt', 145, ['Navy', 'Sport Grey', 'Black', 'White'], 'pe piept', null),
  item('tricou-copii', 'copii', 'Tricou pentru copii', 'Kids T-shirt', 732, LIGHT_DARK, 'pe piept', null),
  item('tricou-copii-organic', 'copii', 'Tricou pentru copii, bumbac organic', 'Kids T-shirt, organic cotton', 476, LIGHT_DARK, 'pe piept', null),
  item('hanorac-copii', 'copii', 'Hanorac pentru copii', 'Kids hoodie', 689, LIGHT_DARK, 'pe piept', null),
  item('hanorac-copii-eco', 'copii', 'Hanorac eco pentru copii', 'Kids eco hoodie', 483, LIGHT_DARK, 'pe piept', null),
  item('bluza-copii', 'copii', 'Bluză pentru copii', 'Kids sweatshirt', 677, LIGHT_DARK, 'pe piept', null),
  item('body-bebe', 'copii', 'Body pentru bebeluși, bumbac organic', 'Baby bodysuit, organic cotton', 512, ['White', 'Black'], 'pe piept', null, { age: 'infant', single: true }),
  item('tricou-bebe', 'copii', 'Tricou pentru bebeluși', 'Baby T-shirt', 854, ['White', 'Black'], 'pe piept', null, { age: 'infant' }),
  item('sapca', 'sepci', 'Șapcă', 'Cap', 206, LIGHT_DARK, 'brodat, în față', null, { options: FLAT }),
  item('sapca-snapback', 'sepci', 'Șapcă snapback', 'Snapback cap', 99, LIGHT_DARK, 'brodat, în față', null, { options: FLAT }),
  item('sapca-trucker', 'sepci', 'Șapcă trucker', 'Trucker cap', 252, LIGHT_DARK, 'brodat, în față', null, { options: FLAT }),
  item('caciula', 'sepci', 'Căciulă', 'Beanie', 266, LIGHT_DARK, 'brodat, pe manșetă', null, { options: FLAT }),
  item('sacosa', 'genti', 'Sacoșă', 'Tote bag', 367, [], 'în față', null),
  item('rucsac', 'genti', 'Rucsac', 'Backpack', 279, [], 'pe toată suprafața', null),
  item('sac-snur', 'genti', 'Sac cu șnur', 'Drawstring bag', 262, [], 'pe toată suprafața', null),
  item('geanta-sport', 'genti', 'Geantă de sport', 'Duffle bag', 465, [], 'pe toată suprafața', null),
  item('borseta', 'genti', 'Borsetă', 'Fanny pack', 350, [], 'pe toată suprafața', null),
  item('cana', 'accesorii', 'Cană albă', 'White mug', 19, [], 'de jur împrejur', null, { sizes: ['11 oz', '15 oz'] }),
  item('cana-neagra', 'accesorii', 'Cană neagră', 'Black mug', 300, [], 'de jur împrejur', null),
  item('cana-emailata', 'accesorii', 'Cană emailată', 'Enamel mug', 407, [], 'de jur împrejur', null),
  item('sticla', 'accesorii', 'Sticlă din oțel inoxidabil', 'Stainless steel bottle', 382, ['White', 'Black'], 'pe o parte', null),
  item('sticla-pai', 'accesorii', 'Sticlă cu pai', 'Water bottle with a straw lid', 788, [], 'de jur împrejur', null),
  item('caiet', 'accesorii', 'Caiet cu spirală', 'Spiral notebook', 474, [], 'pe ambele părți', null),
  item('mousepad', 'accesorii', 'Mousepad', 'Mouse pad', 518, [], 'pe toată suprafața', null),
  item('husa-iphone', 'accesorii', 'Husă pentru iPhone', 'Case for iPhone', 181, [], 'pe toată suprafața', null, { pick: ['Model', 'Model'] }),
  item('husa-samsung', 'accesorii', 'Husă pentru Samsung', 'Case for Samsung', 267, [], 'pe toată suprafața', null, { pick: ['Model', 'Model'] }),
  item('sosete', 'accesorii', 'Șosete', 'Socks', 186, [], 'pe toată suprafața', null),
];
export const itemByKey = (key) => RANGE.find((i) => i.key === key) || null;
// the products that are one product with a choice of logo, in the range's order; empty for a product that stands alone
export const setOf = (key) => { const set = itemByKey(key)?.set; return set ? RANGE.filter((i) => i.set === set) : []; };

// The prints a buyer may add to a product, on top of the print it always has: [placement at the partner, name in
// Romanian, in English, the art]. "sheet" is a large print, as on a chest; "wide" a small one alone; "sewn" a small
// one in thread. A product offers the ones the partner makes on it, at the partner's price for them times the shop's
// rule; the site reads the size of each print area from the partner and places the art in it. Only clothes and caps,
// and only in the technique the product already has (print with print, embroidery with embroidery).
export const ADDS = [
  ['back', 'Logo pe spate', 'Logo on the back', 'sheet'],
  ['sleeve_left', 'Logo pe mâneca stângă', 'Logo on the left sleeve', 'wide'],
  ['sleeve_right', 'Logo pe mâneca dreaptă', 'Logo on the right sleeve', 'wide'],
  ['embroidery_back', 'Logo brodat pe spate', 'Embroidered logo on the back', 'sewn'],
];
const WORN = new Set(['tricouri', 'hanorace', 'sepci', 'copii']);
const ART = { sheet: ['logo-1800x2400', 'p', [1800, 2400]], wide: ['logo-900x900', 'p', [900, 900]], sewn: ['logo-900x900', 'e', [900, 900]] };
// The print area of a placement on one variant, as [width, height] in the print file's dots, from what the site
// keeps of Printful's print files; null when the variant does not take that print.
export function areaOf(print, variantId, placement) {
  const group = (print?.groups || []).find((g) => g.ids.includes(variantId)), size = group ? print.files?.[group.p?.[placement]] : null;
  return size && size[0] > 0 && size[1] > 0 ? [size[0], size[1]] : null;
}
// The prints an entry of the range offers on top of its own, for the variants it sells: [{ t, ro, en, cost }], the
// cost being what Printful asks for that print. "product" is what the site keeps of Printful's product.
export function addsOf(entry, product, variants) {
  const first = entry.art?.[0]?.[0] || '', sewn = first.startsWith('embroidery_');
  // (none where Printful prints one place only: the range says so, or Printful did when a second place was asked for)
  if (entry.single || product?.single || !WORN.has(entry.section) || !product?.print || !(first === 'front' || sewn)) return [];
  const has = new Set(entry.art.map(([place]) => place)), paid = (type) => (product.files || []).find((f) => f[0] === type);
  return ADDS.filter(([t]) => !has.has(t) && t.startsWith('embroidery_') === sewn && paid(t)?.[2] > 0 && variants.length > 0 && variants.every((v) => areaOf(product.print, v.v ?? v.id, t)))
    .map(([t, ro, en]) => ({ t, ro, en, cost: paid(t)[2] }));
}
// What an added print sells for, on top of the product: Printful's price for it times the multiplier, VAT put on,
// rounded up to a whole euro; in lei rounded up to ten lei, so the product's price keeps its ending.
export const retailAdd = (cost, times = TIMES) => Math.max(100, Math.ceil((cost * times * (1 + VAT / 100)) / 100 - 1e-9) * 100);
export const retailAddLei = (cost, times, rate) => Math.max(10, Math.ceil(((cost / 100) * times * (1 + VAT / 100) * rate) / 10 - 1e-9) * 10) * 100;
// Where the art of an added print sits in a print area: the chest's sheet as large as the area takes, from its top;
// the logo alone in the middle, with air around it.
export function placeIn(kind, [aw, ah]) {
  const [, , [iw, ih]] = ART[kind], room = kind === 'sheet' ? 1 : kind === 'wide' ? 0.84 : 0.9, scale = Math.min((aw * room) / iw, (ah * room) / ih);
  const width = Math.round(iw * scale), height = Math.round(ih * scale);
  return { area_width: aw, area_height: ah, width, height, top: kind === 'sheet' ? 0 : Math.round((ah - height) / 2), left: Math.round((aw - width) / 2) };
}
// The files of the prints a buyer added to one variant: [{ type, url, position }]; null when one of them cannot be
// made on that variant.
export function addFiles(entry, variant, adds, print, origin) {
  const dark = !variant.c || DARK.has(variant.c.toLowerCase()) || !entry.colours.length, out = [];
  for (const t of adds) {
    const kind = (ADDS.find((a) => a[0] === t) || [])[3], area = areaOf(print, variant.v ?? variant.id, t);
    if (!kind || !area) return null;
    const [base, tone] = ART[kind];
    out.push({ type: t, url: `${origin}/assets/merch/${base}${tone === 'p' ? (dark ? '-color' : '-black') : dark ? '-white' : '-black'}.png`, position: placeIn(kind, area) });
  }
  return out;
}

// whether a variant of an entry is a dark product: its prints are then the light versions
export const darkOn = (entry, variant) => !variant.c || DARK.has(variant.c.toLowerCase()) || !entry.colours.length;

export const VAT = 21;          // per cent, as on the rest of the site
// The owner's rule for the selling price: the partner's price times 2 ("times" on an entry says otherwise), then VAT.
export const TIMES = 2;
// The multiplier of one entry: the one the owner wrote for it in the range's page, else the entry's own, else the
// rule. What was written there before the rule changed is not followed any more (the choices carry the rule's number).
export const RULE = 1;
export function timesOf(entry, chosen) {
  const x = chosen?._rule === RULE ? Number(chosen[entry.key]?.x) : NaN;
  return x >= 1 && x <= 5 ? x : entry.times || TIMES;
}
// The selling price of something that costs "cost" cents at Printful, VAT not in: cost times the multiplier, VAT put
// on, rounded up to the next price ending in ,90.
export function retail(cost, times = TIMES) {
  const gross = cost * times * (1 + VAT / 100);
  return Math.max(90, Math.ceil((gross - 90) / 100 - 1e-9) * 100 + 90);
}
// The selling price in lei (as bani) of something that costs "cost" euro cents at Printful: the same rule, at the BNR
// rate given, rounded up to whole lei ending in 9 (in 4 or 9 for the cheapest things, so a sticker is not made a third dearer).
// Romanian law asks for prices shown and paid in lei in Romania; the rest of the Union pays in euro.
export function retailLei(cost, times, rate) {
  const lei = (cost / 100) * times * (1 + VAT / 100) * rate, step = lei <= 49 ? 5 : 10;
  return (Math.ceil((lei + 1 - 1e-9) / step) * step - 1) * 100;
}
const DARK = new Set(['black', 'navy', 'french navy', 'dark heather', 'charcoal', 'anthracite']);
// the largest sizes are left out, to keep the choice short
const SIZES = ['3XS', '2XS', 'XXS', 'XS', 'S', 'M', 'L', 'XL', '2XL', '3XL'], LEFT_OUT = new Set(['4XL', '5XL', '20 oz']);
const sizeRank = (size) => { const at = SIZES.indexOf(size.split('/')[0]); return at >= 0 ? at + (size.includes('/') ? 0.5 : 0) : /^\d/.test(size) ? 100 + parseFloat(size) : 50; };
// The variants of a catalogue product that an entry of the range sells: its colours (all, when it names none) and
// sizes in their natural order, each with what it costs with every print the entry puts on it.
// { variants, missing: colours not found, more: what the prints add }
export function choose(entry, product) {
  const names = (product.variants || []).map((v) => v.c.toLowerCase());
  const missing = entry.colours.filter((c) => !names.includes(c.toLowerCase()));
  const places = (entry.art || []).map(([place]) => place), paid = (type) => ((product.files || []).find((f) => f[0] === type) || [0, 0, 0])[2];
  const more = places.reduce((sum, type) => sum + paid(type), 0);
  const variants = (product.variants || []).filter((v) => (!entry.colours.length || entry.colours.some((c) => c.toLowerCase() === v.c.toLowerCase())) && (entry.sizes ? entry.sizes.includes(v.s) : !LEFT_OUT.has(v.s)))
    .map((v) => ({ ...v, cost: v.p + more }))
    .sort((a, b) => (entry.colours.length ? entry.colours.findIndex((c) => c.toLowerCase() === a.c.toLowerCase()) - entry.colours.findIndex((c) => c.toLowerCase() === b.c.toLowerCase()) : 0) || sizeRank(a.s) - sizeRank(b.s));
  return { variants, missing, more };
}
// Where a print file sits in its print area, as Printful wants it said. Every file is a sheet of the whole area (its
// size is in its name), so it fills the area; the boxed sticker alone is fitted by its width.
const ODD = { 'st-900': [900, 900], 'st-1200': [1200, 1200], 'st-1650': [1650, 1650] };
export function positionOf(base) {
  if (base === 'st-lung') return { area_width: 4500, area_height: 1125, width: 4500, height: 961, top: 82, left: 0 };
  const size = ODD[base] || (/(\d+)x(\d+)/.exec(base) || []).slice(1).map(Number);
  return size.length === 2 ? { area_width: size[0], area_height: size[1], width: size[0], height: size[1], top: 0, left: 0 } : null;
}
// The same files, each placed in the print area Printful really has for that variant, where the site knows it: a file
// made for another size of area is shown whole, in the middle, as large as the area takes, instead of being refused
// for its proportion. A file whose area the site does not know stays as it was.
export function fitted(files, print, variantId) {
  return files.map((f) => {
    const area = areaOf(print, variantId, f.type), at = f.position;
    if (!area || !at) return f;
    if (at.area_width === area[0] && at.area_height === area[1]) return { ...f, loose: false };
    const scale = Math.min(area[0] / at.area_width, area[1] / at.area_height), r = (n) => Math.round(n * scale);
    const width = r(at.width), height = r(at.height), left = Math.round((area[0] - r(at.area_width)) / 2) + r(at.left), top = Math.round((area[1] - r(at.area_height)) / 2) + r(at.top);
    return { ...f, loose: false, position: { area_width: area[0], area_height: area[1], width, height, top, left } };
  });
}
// The files Printful prints on one variant of an entry: [{ type, url, position }], with addresses on "origin"; null when the
// entry has no print files yet, or none for this size.
export function filesFor(entry, variant, origin) {
  if (!entry.art) return null;
  const dark = !variant.c || DARK.has(variant.c.toLowerCase()) || !entry.colours.length, out = [];
  for (const [type, file, tone, fit] of entry.art) {
    const base = typeof file === 'string' ? file : file[variant.s];
    if (!base) return null;
    out.push({ type, url: `${origin}/assets/merch/${base}${tone === 'p' ? (dark ? '-color' : '-black') : tone === 'e' ? (dark ? '-white' : '-black') : ''}.png`, position: positionOf(base), ...(fit ? { loose: true } : {}) });
  }
  return out;
}
// The options Printful wants with one variant of an entry: the entry's own, and for each embroidered placement the
// colour of its thread, which Printful does not guess: white where the white logo is sewn, black where the black one.
// "known" is the list of option names Printful has for the product; an option it does not have is left out.
export function optionsFor(entry, variant, known = null, added = []) {
  const out = [...entry.options], has = (id) => !known || known.includes(id);
  for (const f of [...(filesFor(entry, variant, '') || []), ...added]) {
    if (!f.type.startsWith('embroidery_')) continue;
    const id = f.type === 'embroidery_front' ? 'thread_colors' : `thread_colors_${f.type.slice('embroidery_'.length)}`;
    // "thread_colors" is asked for at the order although the catalogue does not list it among a cap's options
    if (id === 'thread_colors' || has(id)) out.push({ id, value: [/-white\.png$/.test(f.url) ? '#FFFFFF' : '#000000'] });
    // a patch's edge is sewn in black, the colour of the patch
    if (f.type === 'embroidery_patch_front' && has('thread_colors_outline')) out.push({ id: 'thread_colors_outline', value: ['#000000'] });
  }
  return out;
}
