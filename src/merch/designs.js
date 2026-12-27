// The designs as they are printed: one master file for each, in a version for light products and one for dark ones
// (assets/merch/<design>-l-<number>.png and -d-), or a single file where the design carries its own ground. The same
// master goes on every product: the site places it in each print area by the rules below, and tells the partner where.
//
// Until the school gives its crest as a vector, the crest inside these files is the small picture from its site: good
// for pictures of the products, not for printing. A file the partner has fetched once is never remade under the same
// name: new art takes a new number (ART), and the old files stay where they are.
import { DESIGNS } from './range.js';

export const ART = 1;
// the size of each master, in dots, trimmed to its art
const SIZE = { varsity: [3258, 3137], stamps: [3003, 3793], motto: [3801, 3707], pop: [3488, 3889], elements: [3752, 2135], badges: [3158, 3801], lost: [3932, 2918],
  't-bear': [3632, 3517], 't-settings': [3444, 3374], 't-excuse': [3049, 3464], 't-search': [3537, 3041], 'm-here': [3592, 3126], 'm-wing': [3476, 3292], 'm-settings': [3444, 3374], 'm-excuse': [3098, 3464],
  'd-only': [3456, 3615], 'd-excuse': [3049, 3464], 'd-settings': [3444, 3374], 'd-creature': [3455, 3473] };
// a label on its own ground reads on any colour
const ONE = new Set(['lost']);

export const designKeys = DESIGNS.map(([key]) => key);
export const isDesign = (key) => Object.hasOwn(SIZE, key) && designKeys.includes(key);
export const artSize = (design) => SIZE[design] || null;
// the master of a design for a product that is dark, or light
export const artFile = (design, dark) => `${design}${ONE.has(design) ? '' : dark ? '-d' : '-l'}-${ART}.png`;

// The colours a design is shown in first, best first, by family (looks.js sorts a product's colours into families);
// after these come the rest of the usual ones. The crest's navy leads where the art was drawn for it.
const USUAL = ['white', 'navy', 'grey', 'black', 'cream', 'dgrey'];
const FIRST = { varsity: ['navy', 'white', 'grey'], stamps: ['white', 'cream', 'navy'], pop: ['white', 'black', 'navy'], badges: ['white', 'cream', 'navy'], lost: ['navy', 'black', 'grey'] };
export const coloursOrder = (design) => [...new Set([...(FIRST[design] || []), ...USUAL])];

// Where a design sits in a print area of [width, height] dots, as the partner wants it said:
// "chest" a large print on clothes, from near the top of the area; "small" a print in a small area (a sleeve, a cap,
// the left of the chest), as large as the area takes; "flat" a print in the middle of a thing that is not worn;
// "wrap" a print on a thing that is round (a mug, a bottle): its area goes all the way round, so the design takes
// the part of it seen from the front (four fifths of a bottle's area went round its sides, 27 December 2026).
const ROOM = { chest: [0.8, 0.8, 0.05], small: [0.92, 0.92, null], flat: [0.8, 0.8, null], wrap: [0.36, 0.8, null] };
export function fitIn(kind, [aw, ah], [iw, ih]) {
  const [w, h, top] = ROOM[kind] || ROOM.flat, scale = Math.min((aw * w) / iw, (ah * h) / ih);
  const width = Math.round(iw * scale), height = Math.round(ih * scale);
  return { area_width: aw, area_height: ah, width, height, top: top === null ? Math.round((ah - height) / 2) : Math.min(Math.round(ah * top), ah - height), left: Math.round((aw - width) / 2) };
}
