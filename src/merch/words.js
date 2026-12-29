// The shop's words, its addresses, and the names of colours and countries. Romanian and English are written here; the
// four languages added on 18 December 2026 (Italian, Spanish, German, French) each have a file under lang/ and are
// said from English: what such a file does not say is shown in English.
// Tcustom speaks English and Romanian. A further language would be a file in ./lang/, listed here.
export const MORE = {};
export const LANGS = ['en', 'ro', ...Object.keys(MORE)];
// an English word or phrase of the shop (a colour, the place of a logo, a measure) in a later language
export const word = (english, lang) => MORE[lang]?.words[english] ?? english;
const each = (of) => Object.fromEntries(Object.entries(MORE).map(([l, m]) => [l, of(m)]));
export const SLUG = { ro: { tricouri: 'tricouri', hanorace: 'hanorace', copii: 'copii', sepci: 'sepci', genti: 'genti', cani: 'cani', tech: 'telefon-si-birou', papetarie: 'papetarie', casa: 'casa', postere: 'postere', accesorii: 'accesorii', ibsb: 'ibsb', case: 'case', transilvania: 'transilvania', muntenia: 'muntenia', dobrogea: 'dobrogea' },
  en: { tricouri: 't-shirts', hanorace: 'hoodies', copii: 'kids', sepci: 'caps', genti: 'bags', cani: 'mugs', tech: 'phone-and-desk', papetarie: 'stationery', casa: 'home-living', postere: 'posters', accesorii: 'accessories', ibsb: 'ibsb', case: 'houses', transilvania: 'transilvania', muntenia: 'muntenia', dobrogea: 'dobrogea' }, ...each((m) => m.slug) };
// Romanian counts: "de" stands before the noun unless the number ends in 01 to 19 (5 produse, 20 de produse, 101 produse)
const few = (n) => n === 0 || (n % 100 >= 1 && n % 100 <= 19);
export const PATH = {
  ro: { home: '/ro/magazin', all: '/ro/magazin/toate', cart: '/ro/magazin/cos', thanks: '/ro/magazin/multumim', product: (key) => `/ro/magazin/p/${key}`, section: (s) => `/ro/magazin/${SLUG.ro[s]}` },
  en: { home: '/shop', all: '/shop/all', cart: '/shop/basket', thanks: '/shop/thanks', product: (key) => `/shop/p/${key}`, section: (s) => `/shop/${SLUG.en[s]}` },
  ...each((m) => ({ ...m.path, product: (key) => `${m.path.home}/p/${key}`, section: (s) => `${m.path.home}/${m.slug[s]}` })),
};
// the language of a shop's address ("/it/negozio/carrello" is Italian); none for an address that is no shop's
export const langOfPath = (path) => LANGS.find((l) => path === PATH[l].home || path.startsWith(`${PATH[l].home}/`)) || '';
// the language an order or a cart was written in, as kept with it
export const langOf = (lang) => (LANGS.includes(lang) ? lang : 'en');
// the language the site's own pages (models, news, contact) are read in from a shop: Romanian or English
export const siteLang = (lang) => (lang === 'ro' ? 'ro' : 'en');
// The header's language switch on a page that exists in the languages "langs" ("paths" has its address in each). With
// two it is RO EN side by side. With more, the bar shows the page's language and opens the others under it, by their
// own names; the phone's menu lists all of them by their two letters.
export const LANG_NAMES = { ro: 'Română', en: 'English', it: 'Italiano', es: 'Español', de: 'Deutsch', fr: 'Français' };
export function langSwitch(lang, paths, langs, inMenu) {
  const code = (l) => (l === lang ? `<span aria-current="true">${l.toUpperCase()}</span>` : `<a href="${paths[l]}" lang="${l}" hreflang="${l}">${l.toUpperCase()}</a>`);
  if (langs.length <= 2) return `<div class="lang${inMenu ? ' in-menu' : ''}">${langs.map(code).join('')}</div>`;
  if (inMenu) return `<div class="lang in-menu many">${langs.map(code).join('')}</div>`;
  return `<details class="lang pick"><summary aria-label="${MORE[lang]?.frame.langs || (lang === 'ro' ? 'Limba' : 'Language')}: ${LANG_NAMES[lang]}">${lang.toUpperCase()}<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 9l7 7 7-7"/></svg></summary><div>${langs.filter((l) => l !== lang).map((l) => `<a href="${paths[l]}" lang="${l}" hreflang="${l}">${LANG_NAMES[l]}</a>`).join('')}</div></details>`;
}
// the page of the withdrawal function in each language of the shop
export const WITHDRAW = { ro: '/ro/magazin/retragere', en: '/shop/withdrawal', ...each((m) => m.withdrawAt) };
// the "Withdrawal and returns" page a language's shop points to
export const returnsAt = (lang) => MORE[lang]?.pages.returns || (lang === 'ro' ? '/ro/retur/' : '/returns/');
// Printful's colour names, as the shop says them: [Romanian, English]
const COLOURS = { black: ['Negru', 'Black'], white: ['Alb', 'White'], 'sport grey': ['Gri', 'Grey'], 'dark heather': ['Gri închis', 'Dark grey'], navy: ['Bleumarin', 'Navy'], 'french navy': ['Bleumarin', 'Navy'] };
export const colourName = (name, lang) => { const [ro, en] = COLOURS[String(name).toLowerCase()] || [name, name]; return lang === 'ro' ? ro : word(en, lang); };
// Printful's sizes in inches and ounces, as the shop says them
const SIZE = { '3″×3″': '7,6 × 7,6 cm', '4″×4″': '10 × 10 cm', '5.5″×5.5″': '14 × 14 cm', '15″×3.75″': '38 × 9,5 cm', '11 oz': '325 ml', '12 oz': '350 ml', '15 oz': '440 ml', '17 oz': '500 ml', '30″×60″': '76 × 152 cm', '36″×72″': '91 × 183 cm', '15″×17″': '38 × 43 cm',
  '8.7"x7.1"': '22 × 18 cm', '5.5″×8.5″': '14 × 21,5 cm', '5.83″×8.27″': 'A5', 'Rectangle 3.5″×2.25″': ['Dreptunghiular, 9 × 5,7 cm', 'Rectangle, 9 × 5.7 cm'], 'Circular ⌀3 in': ['Rotund, 7,6 cm', 'Round, 7.6 cm'] };
// A child's size given by age: "4Y" is four years, "3-6M" three to six months, "24M" twenty-four months
const AGE = { ro: ['ani', 'luni'], en: ['years', 'months'], it: ['anni', 'mesi'], es: ['años', 'meses'], de: ['Jahre', 'Monate'], fr: ['ans', 'mois'] };
const byAge = (size, lang) => { const m = /^(\d+)(?:-(\d+))?([YM])$/.exec(String(size)); if (!m) return null; const last = Number(m[2] || m[1]), unit = (AGE[lang] || AGE.en)[m[3] === 'Y' ? 0 : 1];
  // Romanian counts from twenty on with "de": 18 luni, 24 de luni
  return `${m[2] ? `${m[1]}–${m[2]}` : m[1]} ${lang === 'ro' && last % 100 >= 20 ? 'de ' : ''}${unit}`; };
export const sizeName = (size, lang) => { const said = SIZE[size] ?? byAge(size, lang) ?? String(size).replace(/^Samsung Galaxy /, 'Galaxy ').replace(/^(Galaxy S\d+) P$/, '$1 Plus').replace(/^(Galaxy S\d+) U$/, '$1 Ultra'); return Array.isArray(said) ? (lang === 'ro' ? said[0] : word(said[1], lang)) : lang === 'en' ? said.replace(/(\d),(\d)/g, '$1.$2') : said; };
// A price as the shop writes it: euros always with their cents; lei whole when they are whole ("139 lei")
// thousands are set apart as each language does it: 1.176,12 lei, €1,176.12, and in French with a narrow space
const figure = (cents, lang, whole) => { const [units, part] = (cents / 100).toFixed(2).split('.'), u = units.replace(/\B(?=(\d{3})+$)/g, lang === 'en' ? ',' : lang === 'fr' ? '\u202f' : '.'); return whole && !(cents % 100) ? u : `${u}${lang === 'en' ? '.' : ','}${part}`; };
export const price = (cents, lang, cur = 'EUR') => (cur === 'RON' ? `${figure(cents, lang, true)} lei` : lang === 'en' ? `€${figure(cents, lang, false)}` : `${figure(cents, lang, false)} €`);
export const colourSlug = (name) => String(name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// where the shop delivers: the European Union
export const COUNTRIES = [['RO', 'România', 'Romania'], ['AT', 'Austria', 'Austria'], ['BE', 'Belgia', 'Belgium'], ['BG', 'Bulgaria', 'Bulgaria'], ['CY', 'Cipru', 'Cyprus'], ['HR', 'Croația', 'Croatia'], ['CZ', 'Cehia', 'Czechia'],
  ['DK', 'Danemarca', 'Denmark'], ['EE', 'Estonia', 'Estonia'], ['FI', 'Finlanda', 'Finland'], ['FR', 'Franța', 'France'], ['DE', 'Germania', 'Germany'], ['GR', 'Grecia', 'Greece'], ['HU', 'Ungaria', 'Hungary'], ['IE', 'Irlanda', 'Ireland'],
  ['IT', 'Italia', 'Italy'], ['LV', 'Letonia', 'Latvia'], ['LT', 'Lituania', 'Lithuania'], ['LU', 'Luxemburg', 'Luxembourg'], ['MT', 'Malta', 'Malta'], ['NL', 'Țările de Jos', 'Netherlands'], ['PL', 'Polonia', 'Poland'], ['PT', 'Portugalia', 'Portugal'],
  ['SK', 'Slovacia', 'Slovakia'], ['SI', 'Slovenia', 'Slovenia'], ['ES', 'Spania', 'Spain'], ['SE', 'Suedia', 'Sweden']];
export const isCountry = (code) => COUNTRIES.some(([c]) => c === code);
export const countryIn = (code, lang) => { const c = COUNTRIES.find(([k]) => k === code); return c ? (lang === 'ro' ? c[1] : MORE[lang]?.countries[code] || c[2]) : code; };
// The shop delivers in Romania alone for now, and its words say so. The pairs below are for the day it delivers
// elsewhere too (Magazin → Setări): [the sentence for the wider shop, the one for Romania alone]. None are needed yet.
export const AT_HOME = { ro: [], en: [] };

// The collections a product can belong to by its design: the school's own, and one for each house ("case" is the
// three together). [key, Romanian, English]. Their place in an address is in SLUG, next to the departments'.
export const COLLECTIONS = [['ibsb', 'Colecția IBSB', 'IBSB Collection'], ['case', 'Casele', 'Houses'], ['transilvania', 'Transilvania', 'Transilvania'], ['muntenia', 'Muntenia', 'Muntenia'], ['dobrogea', 'Dobrogea', 'Dobrogea']];
export const HOUSES = ['transilvania', 'muntenia', 'dobrogea'];
// the pages around the shop, in each language
export const PAGES = {
  en: { terms: '/terms/', privacy: '/privacy/', cookies: '/cookies/', delivery: '/delivery/', returns: '/returns/', warranty: '/warranty/', contact: '/contact/', causes: '/causes' },
  ro: { terms: '/ro/termeni/', privacy: '/ro/confidentialitate/', cookies: '/ro/cookies/', delivery: '/ro/livrare/', returns: '/ro/retur/', warranty: '/ro/garantie/', contact: '/ro/contact/', causes: '/ro/cauze' } };
// The address customers write to: the CONTACT_EMAIL variable in Cloudflare (wrangler.jsonc holds the first one), else
// the owner's own. One place, so that the day the shop gets its own address nothing else has to change.
export const contactOf = (env) => String(env?.CONTACT_EMAIL || env?.ADMIN_EMAIL || '').trim();
// who sells: said in the footer, on the policies and on every invoice
export const SELLER = { name: 'MIBO TRADE IMPORT EXPORT SRL', ro: ['CUI RO36438576', 'Nr. Reg. Com. J22/2367/2020', 'Str. Bucium nr. 57A, Iași'], en: ['VAT ID RO36438576', 'Trade Register J22/2367/2020', '57A Bucium St., Iași, Romania'] };
// the words of the frame every page stands in (build.mjs writes it)
export const FRAME = {
  en: { skip: 'Skip to content', home: 'Tcustom, home', menu: 'Menu', openMenu: 'Open the menu', find: 'Search the shop', basket: 'Basket', everything: 'Everything', causes: 'Causes',
    collections: 'Collections', products: 'Products', allHouses: 'All three houses', tenth: '10% for a cause', findHint: 'Search products and designs', findGo: 'Search', closeMenu: 'Close the menu',
    nav: { toate: 'All products', tricouri: 'T-shirts', hanorace: 'Hoodies', copii: 'Kids', sepci: 'Caps & hats', genti: 'Bags', cani: 'Mugs & bottles', tech: 'Phone & desk', papetarie: 'Stationery', casa: 'Home & living', postere: 'Wall art', accesorii: 'Accessories' },
    tagline: 'Merch for non-uniform days. The IBSB logo belongs to the school and is used with its permission.', cols: ['Shop', 'Help', 'Legal'],
    pages: { terms: 'Terms and conditions', privacy: 'Privacy', cookies: 'Cookies', delivery: 'Delivery', returns: 'Withdrawal and returns', warranty: 'Warranty', contact: 'Contact' }, withdraw: 'Withdrawal form',
    sal: 'ANPC: alternative dispute resolution (SAL)', anpc: 'ANPC, consumer protection', sold: 'Sold by', gone: 'This page does not exist', goneP: 'The address has changed or never existed.', goneGo: 'Go to the first page' },
  ro: { skip: 'Sari la conținut', home: 'Tcustom, prima pagină', menu: 'Meniu', openMenu: 'Deschide meniul', find: 'Caută în magazin', basket: 'Coș', everything: 'Toate produsele', causes: 'Cauze',
    collections: 'Colecții', products: 'Produse', allHouses: 'Toate cele trei case', tenth: '10% pentru o cauză', findHint: 'Caută produse și designuri', findGo: 'Caută', closeMenu: 'Închide meniul',
    nav: { toate: 'Toate produsele', tricouri: 'Tricouri', hanorace: 'Hanorace', copii: 'Copii', sepci: 'Șepci', genti: 'Genți', cani: 'Căni și sticle', tech: 'Telefon și birou', papetarie: 'Papetărie', casa: 'Pentru casă', postere: 'Postere', accesorii: 'Accesorii' },
    tagline: 'Merch pentru zilele fără uniformă. Logoul IBSB aparține școlii și e folosit cu acordul ei.', cols: ['Magazin', 'Ajutor', 'Legal'],
    pages: { terms: 'Termeni și condiții', privacy: 'Confidențialitate', cookies: 'Cookie-uri', delivery: 'Livrare', returns: 'Retragere și retur', warranty: 'Garanție', contact: 'Contact' }, withdraw: 'Formular de retragere',
    sal: 'ANPC: soluționarea alternativă a litigiilor (SAL)', anpc: 'ANPC, protecția consumatorilor', sold: 'Vândut de', gone: 'Pagina nu există', goneP: 'Adresa s-a schimbat sau nu a existat.', goneGo: 'Mergi la prima pagină' } };

export const W = {
  en: {
    shop: 'Shop', all: 'All', allProducts: 'All products', seeAll: 'See all products', sections: 'Collections', sectionsNav: 'Shop departments', search: 'Search the shop', searchHint: 'Search for a product', picks: 'New in', whole: 'The whole collection',
    title: 'Tcustom: IBSB merch for non-uniform days', desc: 'T-shirts, hoodies and everyday things with the IBSB logo seen differently, designed by a student of the school. Made to order and delivered in Romania. 10% of every product goes to a cause.',
    eyebrow: 'IBSB Collection · designed by a student of the school', h1: 'For non-uniform days.', lead: 'T-shirts, hoodies and everyday things, with the school’s logo seen differently. Made to order, delivered in Romania.', heroGo: 'Shop the collection', heroHow: 'How the 10% works', sealFor: 'for a cause',
    coName: 'IBSB Collection', coSchool: 'International British School of Bucharest', coP: 'The school’s logo and motto stay unchanged. Every design is approved by the school before it reaches the shop.', crestAlt: 'Crest of the International British School of Bucharest', houseAlt: (house) => `Crest of ${house} house`,
    giveEyebrow: '10% for a cause', giveH: 'Every product gives something back.', giveP: '10% of the price of every product goes to the school or to a cause you choose in the basket. The list of causes is set by the school.', giveSee: 'See how much has been raised so far', giveTotal: (sum) => `Raised in total: ${sum}`, gives: (sum) => `<strong>${sum}</strong> from this product goes to the school or to the cause you choose in the basket.`,
    madeEyebrow: 'Made in school', madeH: 'Designed by an IBSB student.', madeP: 'The idea, the designs and the shop all started with a student of the school. The school approved the proposal and approves each design in turn.', madeAlt: ['The Motto design', 'The Border Stamps design'],
    // for search engines: the end of a page's title, and what a department's page says of itself
    tail: 'Tcustom', seoDesc: (what) => `${what} from Tcustom: IBSB merch designed by a student of the school, made to order and delivered in Romania.`, seo: {}, from: 'from',
    where: 'Where you are', colour: 'Colour', size: 'Size', order: 'Sort', orders: [['', 'Recommended'], ['pret-mic', 'Price, low to high'], ['pret-mare', 'Price, high to low']], apply: 'Apply', allDesigns: 'All designs', prev: 'Previous', next: 'Next', pageOf: (a, b) => `Page ${a} of ${b}`, pagesNav: 'Pages', count: (n) => (n === 1 ? '1 product' : `${n} products`),
    none: 'No product matches what you chose.', noneAll: 'Clear the filters', found: (q) => `Results for “${q}”`, soon: 'The products arrive soon.',
    homeDepts: 'What are you looking for?', homeDesigns: 'Start from a design', homeDesignsP: 'Seven designs with the school’s crest and motto. Pick one and see it on everything.', homeHouses: 'Which house are you?', homeHousesP: 'Four designs for each house, on every product in the shop.', homePicks: 'A few to start with', heroPics: 'Three products from the shop',
    wholeCol: 'The whole collection', allHouses: 'All three houses', noneQ: (q) => `Nothing in the shop matches “${q}”.`, noneTry: 'Try a kind of product (“hoodie”, “mug”), a design (“Motto”) or a house, or start from a department:',
    colours: 'Colours', filters: 'Filters', filtersClose: 'Close the filters', fProduct: 'Product', fDesign: 'Design', fColour: 'Colour', fSize: 'Size', anyColour: 'Any colour', anySize: 'Any size', show: 'Show the products', removeF: (what) => `Remove the filter: ${what}`,
    showing: (a, b, n) => `${a}–${b} of ${n}`, pageN: (n) => `Page ${n}`, designsN: (n) => (n === 1 ? '1 design' : `${n} designs`), design: 'design', seeDesign: (name) => `See everything with ${name}`,
    fams: { white: 'White', black: 'Black', navy: 'Navy', grey: 'Grey', cream: 'Cream', red: 'Red', orange: 'Orange', yellow: 'Yellow', green: 'Green', teal: 'Teal', blue: 'Blue', purple: 'Purple', pink: 'Pink' },
    colLead: { ibsb: 'Seven designs with the school’s crest and motto, drawn by an IBSB student. Each one goes on every product in the shop.', case: 'Four designs for each house: Transilvania, Muntenia and Dobrogea.', transilvania: 'Four designs for Transilvania house, on every product in the shop.', muntenia: 'Four designs for Muntenia house, on every product in the shop.', dobrogea: 'Four designs for Dobrogea house, on every product in the shop.' },
    embroidered: 'Embroidered', logoPick: 'Design', trustH: 'How buying from the shop works',
    trust: [['Delivery in Romania', 'By courier. You get the tracking number by e-mail.'], ['Made to order', 'Each product is made for you, in 2–5 working days.'], ['14-day withdrawal', 'An online form, no reasons needed. Pieces with a name on them are the exception.'], ['Card payment', 'On Stripe’s secure page. The invoice comes by e-mail.']],
    vat: 'VAT included. Delivery is calculated in the basket.', pieces: 'Quantity', less: 'One less', more: 'One more', add: 'Add to basket', pick: 'Choose a size', photos: 'Product photos', photo: (n) => `Photo ${n}`,
    note: ['Made to order.', 'Ready in 2–5 working days, then delivered by courier in Romania.'], about: 'About the design', aboutP: (how) => `The print: ${how}.`,
    ship: 'Delivery and withdrawal', shipP: ['We deliver in Romania, by courier. Delivery is calculated in the basket.', 'Each product is made after you order, in 2–5 working days, then leaves for you.', 'You have 14 days from delivery to withdraw from the contract; the steps are on the “Withdrawal and returns” page. A piece with a name on it is made only for you and cannot be returned, unless it is faulty.'], goes: 'You may also like',
    dims: 'Dimensions', dimsItem: 'Product dimensions, in cm', specsH: 'Details',
    guide: 'Size guide', guideBody: 'Body measurements, in cm', guideItem: 'Product measurements, in cm, laid flat', guideHow: 'Choose your size by the body measurements; between two sizes, take the larger one.',
    addsH: 'Make it yours · optional', addsP: 'The price and the pictures change as you tick.',
    cart: 'Your basket', empty: 'Your basket is empty.', emptyGo: 'See the products', remove: 'Remove', removeOf: (n) => `Remove from basket: ${n}`, qtyOf: (n) => `Quantity, ${n}`, keep: 'Continue shopping', summary: 'Summary', country: 'Delivery country', onlyHome: 'For now we deliver only in Romania.', choose: 'Choose the country',
    code: 'Discount code', codeGo: 'Apply', codeOff: 'Remove the code', codeBad: 'This code is not valid.', codeRow: 'Discount', codeOn: (c) => `Code applied: <b>${c}</b>.`, codeNone: 'It does not change the price of these products.',
    products: 'Items', shipping: 'Delivery', byCountry: 'by country', total: 'Total', vatIn: 'VAT included', firm: 'I need a company invoice', firmName: 'Company name', firmCode: 'Company tax number (CUI)', pay: 'Pay by card',
    payNote: 'Payment is made on Stripe’s secure page. The invoice comes by e-mail.', legalNote: 'By paying you accept the <a class="u" href="/terms/">Terms and conditions</a>. You have 14 days from delivery to withdraw from the contract: <a class="u" href="/returns/">Withdrawal and returns</a>.', days: (a, b) => (a && b ? `delivered ${a === b ? a : `${a}–${b}`} working ${b === 1 ? 'day' : 'days'} after it is made` : ''), noShip: 'We could not calculate the delivery. Try again in a moment.',
    noJs: 'The basket needs JavaScript switched on in the browser.', gone: 'A product in the basket is no longer in the shop and was removed.', payFail: 'The payment could not be started. Try again.', needCountry: 'Choose the delivery country.', needFirm: 'Write the company name and its tax number.',
    thanks: 'Thank you!', thanksP: 'Your order was received. We e-mail you the confirmation and the invoice, then the tracking number when the parcel leaves.', closed: 'The shop is not open yet. You see it because you are signed in.', test: 'Payments are in test mode: no money is taken.',
    onlyOne: 'One size',
  },
  ro: {
    shop: 'Magazin', all: 'Toate', allProducts: 'Toate produsele', seeAll: 'Vezi toate produsele', sections: 'Colecții', sectionsNav: 'Categoriile magazinului', search: 'Caută în magazin', searchHint: 'Caută un produs', picks: 'Noutăți', whole: 'Toată colecția',
    title: 'Tcustom: merch IBSB pentru zilele fără uniformă', desc: 'Tricouri, hanorace și lucruri de zi cu zi cu logoul IBSB văzut altfel, desenate de un elev al școlii. Făcute la comandă și livrate în România. 10% din fiecare produs merge la o cauză.',
    eyebrow: 'Colecția IBSB · desenată de un elev al școlii', h1: 'Pentru zilele fără uniformă.', lead: 'Tricouri, hanorace și lucruri de zi cu zi, cu logoul școlii văzut altfel. Făcute la comandă, livrate în România.', heroGo: 'Vezi colecția', heroHow: 'Cum funcționează cei 10%', sealFor: 'pentru o cauză',
    coName: 'Colecția IBSB', coSchool: 'International British School of Bucharest', coP: 'Logoul și deviza școlii rămân neschimbate. Fiecare design e aprobat de școală înainte să ajungă în magazin.', crestAlt: 'Stema International British School of Bucharest', houseAlt: (house) => `Stema casei ${house}`,
    giveEyebrow: '10% pentru o cauză', giveH: 'Din fiecare produs, 10% merg mai departe.', giveP: '10% din prețul fiecărui produs merge la școală sau la o cauză pe care o alegi în coș. Lista cauzelor e stabilită de școală.', giveSee: 'Vezi cât s-a strâns până acum', giveTotal: (sum) => `Strâns în total: ${sum}`, gives: (sum) => `<strong>${sum}</strong> din acest produs merg la școală sau la cauza pe care o alegi în coș.`,
    madeEyebrow: 'Făcut în școală', madeH: 'Desenat de un elev IBSB.', madeP: 'Ideea, designurile și magazinul au pornit de la un elev al școlii. Școala a aprobat propunerea și aprobă fiecare design în parte.', madeAlt: ['Designul Motto', 'Designul Border Stamps'],
    tail: 'Tcustom', seoDesc: (what) => `${what} de la Tcustom: merch IBSB desenat de un elev al școlii, făcut la comandă și livrat în România.`, seo: {}, from: 'de la',
    where: 'Unde te afli', colour: 'Culoare', size: 'Mărime', order: 'Sortare', orders: [['', 'Recomandate'], ['pret-mic', 'Preț, de la mic la mare'], ['pret-mare', 'Preț, de la mare la mic']], apply: 'Aplică', allDesigns: 'Toate designurile', prev: 'Înapoi', next: 'Înainte', pageOf: (a, b) => `Pagina ${a} din ${b}`, pagesNav: 'Pagini', count: (n) => (n === 1 ? '1 produs' : `${n} ${few(n) ? '' : 'de '}produse`),
    none: 'Niciun produs nu se potrivește cu ce ai ales.', noneAll: 'Șterge filtrele', found: (q) => `Rezultate pentru „${q}”`, soon: 'Produsele ajung în curând.',
    homeDepts: 'Ce cauți?', homeDesigns: 'Pornește de la un design', homeDesignsP: 'Șapte designuri cu stema și deviza școlii. Alege unul și vezi-l pe toate produsele.', homeHouses: 'Din ce casă ești?', homeHousesP: 'Câte patru designuri pentru fiecare casă, pe orice produs din magazin.', homePicks: 'Câteva pentru început', heroPics: 'Trei produse din magazin',
    wholeCol: 'Toată colecția', allHouses: 'Toate cele trei case', noneQ: (q) => `Nimic din magazin nu se potrivește cu „${q}”.`, noneTry: 'Încearcă un fel de produs („hanorac”, „cană”), un design („Motto”) sau o casă, ori pornește de la o categorie:',
    colours: 'Culori', filters: 'Filtre', filtersClose: 'Închide filtrele', fProduct: 'Produs', fDesign: 'Design', fColour: 'Culoare', fSize: 'Mărime', anyColour: 'Orice culoare', anySize: 'Orice mărime', show: 'Arată produsele', removeF: (what) => `Scoate filtrul: ${what}`,
    showing: (a, b, n) => `${a}–${b} din ${n}`, pageN: (n) => `Pagina ${n}`, designsN: (n) => (n === 1 ? '1 design' : `${n} ${few(n) ? '' : 'de '}designuri`), design: 'design', seeDesign: (name) => `Vezi tot ce are ${name}`,
    fams: { white: 'Alb', black: 'Negru', navy: 'Bleumarin', grey: 'Gri', cream: 'Crem', red: 'Roșu', orange: 'Portocaliu', yellow: 'Galben', green: 'Verde', teal: 'Turcoaz', blue: 'Albastru', purple: 'Mov', pink: 'Roz' },
    colLead: { ibsb: 'Șapte designuri cu stema și deviza școlii, desenate de un elev IBSB. Fiecare se pune pe orice produs din magazin.', case: 'Câte patru designuri pentru fiecare casă: Transilvania, Muntenia și Dobrogea.', transilvania: 'Patru designuri pentru casa Transilvania, pe orice produs din magazin.', muntenia: 'Patru designuri pentru casa Muntenia, pe orice produs din magazin.', dobrogea: 'Patru designuri pentru casa Dobrogea, pe orice produs din magazin.' },
    embroidered: 'Brodat', logoPick: 'Design', trustH: 'Cum cumperi din magazin',
    trust: [['Livrare în România', 'Cu curierul. Primești numărul de urmărire pe e-mail.'], ['Făcut la comandă', 'Fiecare produs e făcut pentru tine, în 2–5 zile lucrătoare.'], ['Retragere în 14 zile', 'Formular online, fără să spui motivul. Piesele cu nume sunt excepția.'], ['Plată cu cardul', 'Pe pagina securizată Stripe. Factura vine pe e-mail.']],
    vat: 'TVA inclus. Livrarea se calculează în coș.', pieces: 'Bucăți', less: 'Scade o bucată', more: 'Adaugă o bucată', add: 'Adaugă în coș', pick: 'Alege o mărime', photos: 'Pozele produsului', photo: (n) => `Poza ${n}`,
    note: ['Făcut la comandă.', 'E gata în 2–5 zile lucrătoare, apoi pleacă spre tine cu curierul, în România.'], about: 'Despre design', aboutP: (how) => `Imprimeul: ${how}.`,
    ship: 'Livrare și retragere', shipP: ['Livrăm în România, cu curierul. Livrarea se calculează în coș.', 'Fiecare produs se face după ce comanzi, în 2–5 zile lucrătoare, apoi pleacă spre tine.', 'Ai 14 zile de la primire ca să te retragi din contract; pașii sunt în pagina „Retragere și retur”. O piesă cu nume e făcută doar pentru tine și nu poate fi returnată, decât dacă are un defect.'], goes: 'Poate îți plac și',
    dims: 'Dimensiuni', dimsItem: 'Dimensiunile produsului, în cm', specsH: 'Detalii',
    guide: 'Ghid de mărimi', guideBody: 'Măsurile corpului, în cm', guideItem: 'Măsurile produsului întins pe o suprafață plană, în cm', guideHow: 'Alege mărimea după măsurile corpului; dacă ești între două mărimi, ia-o pe cea mai mare.',
    addsH: 'Fă-l al tău · opțional', addsP: 'Prețul și pozele se schimbă după ce bifezi.',
    cart: 'Coșul tău', empty: 'Coșul tău e gol.', emptyGo: 'Vezi produsele', remove: 'Scoate', removeOf: (n) => `Scoate din coș: ${n}`, qtyOf: (n) => `Bucăți, ${n}`, keep: 'Continuă cumpărăturile', summary: 'Sumar', country: 'Țara de livrare', onlyHome: 'Deocamdată livrăm doar în România.', choose: 'Alege țara',
    code: 'Cod de reducere', codeGo: 'Aplică', codeOff: 'Scoate codul', codeBad: 'Codul nu este valabil.', codeRow: 'Reducere', codeOn: (c) => `Cod aplicat: <b>${c}</b>.`, codeNone: 'La aceste produse nu schimbă prețul.',
    products: 'Produse', shipping: 'Livrare', byCountry: 'după țară', total: 'Total', vatIn: 'TVA inclus', firm: 'Vreau factură pe firmă', firmName: 'Numele firmei', firmCode: 'CUI', pay: 'Plătește cu cardul',
    payNote: 'Plata se face pe pagina securizată Stripe. Factura vine pe e-mail.', legalNote: 'Prin plată accepți <a class="u" href="/ro/termeni/">Termenii și condițiile</a>. Ai 14 zile de la primire ca să te retragi din contract: <a class="u" href="/ro/retur/">Retragere și retur</a>.', days: (a, b) => (a && b ? `livrare în ${a === b ? a : `${a}–${b}`} ${b === 1 ? 'zi lucrătoare' : `${few(b) ? '' : 'de '}zile lucrătoare`} după ce e gata comanda` : ''), noShip: 'Nu am putut calcula livrarea. Încearcă din nou peste puțin timp.',
    noJs: 'Coșul are nevoie de JavaScript pornit în browser.', gone: 'Un produs din coș nu mai este în magazin și a fost scos.', payFail: 'Plata nu a putut fi pornită. Încearcă din nou.', needCountry: 'Alege țara de livrare.', needFirm: 'Scrie numele firmei și CUI-ul.',
    thanks: 'Mulțumim!', thanksP: 'Comanda ta a fost primită. Îți trimitem pe e-mail confirmarea și factura, apoi numărul de urmărire când pleacă pachetul.', closed: 'Magazinul nu e deschis încă. Îl vezi pentru că ești intrat în cont.', test: 'Plățile sunt de test: nu se iau bani.',
    onlyOne: 'Mărime unică',
  },
};
for (const [l, m] of Object.entries(MORE)) W[l] = { ...W.en, ...m.W };
// A product's name in a language: Romanian and English are kept with the product, the later languages by its key
export const productName = (p, lang) => (lang === 'ro' ? p.ro : MORE[lang]?.names[p.key] || p.en || p.ro);
// where a product's print is, as its page says it: the range says it in Romanian, PLACE_EN in English
export const logoIn = (place, lang) => (lang === 'ro' ? place : word(PLACE_EN[place] || place, lang));
// the name of a measure in a size guide; one not known is shown as the maker has it
export const measureIn = (label, lang) => (lang === 'ro' ? MEASURES[label] || label : word(label, lang));
export const PLACE_EN = { 'pe piept': 'on the chest', 'pe spate': 'on the back', 'pe piept și pe spate': 'on the chest and on the back', 'mic, pe pieptul stâng': 'small, on the left chest', 'brodat, pe pieptul stâng': 'embroidered, on the left chest',
  'brodat, în față': 'embroidered, on the front', 'brodat, pe manșetă': 'embroidered, on the cuff', 'în față': 'on the front', 'pe o parte': 'on one side', 'pe ambele părți': 'on both sides', 'de jur împrejur': 'all the way round', 'pe toată suprafața': 'all over' };
// Printful's names of the measures in a size guide, in Romanian; a name not known here is shown as Printful has it
export const MEASURES = { Length: 'Lungime', Width: 'Lățime', Chest: 'Piept', Waist: 'Talie', Hips: 'Șolduri', 'Sleeve length': 'Lungimea mânecii', Inseam: 'Lungimea interioară a piciorului', Height: 'Înălțime', 'Foot length': 'Lungimea tălpii',
  'Head circumference': 'Circumferința capului', Circumference: 'Circumferință', Shoulders: 'Umeri', Bust: 'Bust', Thigh: 'Coapsă', 'Leg opening': 'Lățimea cracului, jos', 'Front length': 'Lungime în față', 'Back length': 'Lungime în spate', Diameter: 'Diametru', Depth: 'Adâncime', Volume: 'Volum', Weight: 'Greutate', Capacity: 'Capacitate', 'Strap length': 'Lungimea curelei', 'Handle length': 'Lungimea mânerului' };
