// Reads the outlines of the letters a buyer may put on a product (a name, a race number) out of the font files in
// tools/fonts and writes them to src/merch/letters.js, which the Worker draws print files from (src/merch/draw.js).
// Run by hand when a font is added or changed:   node tools/litere.mjs
// No dependencies: TrueType outlines ("glyf") only, from .ttf or .woff files.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
// key, name shown in the shop, file, and the tracking between letters (thousandths of the font's size)
export const FONT_FILES = [
  ['racing', 'Racing', 'archivo-expanded-800i.woff', 10],
  ['block', 'Block', 'Anton-Regular.ttf', 30],
  ['stencil', 'Stencil', 'SairaStencilOne-Regular.ttf', 20],
  ['varsity', 'Varsity', 'AlfaSlabOne-Regular.ttf', 20],
  ['comic', 'Comic', 'Bangers-Regular.ttf', 20],
];
// What may be written: capitals, digits, a few signs, and the capitals with marks of the languages of the countries
// the shop delivers to. A font keeps the ones it has.
export const WANTED = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -'.&!#"
  + 'ĂÂÎȘȚÄÖÜẞÁÉÍÓÚÝÀÈÌÒÙÊÔÛÃÕÑËÏŸÇŒÆØÅĄĆĘŁŃŚŹŻČĎĚŇŘŠŤŮŽĹĽŔŐŰĐĀĒĢĪĶĻŅŪĖĮŲ';

function tablesOf(file) {
  const d = fs.readFileSync(file), tabs = {};
  if (d.toString('latin1', 0, 4) === 'wOFF') {
    const n = d.readUInt16BE(12);
    for (let i = 0; i < n; i += 1) { const at = 44 + i * 20, off = d.readUInt32BE(at + 4), clen = d.readUInt32BE(at + 8), olen = d.readUInt32BE(at + 12), raw = d.subarray(off, off + clen); tabs[d.toString('latin1', at, at + 4)] = clen === olen ? raw : zlib.inflateSync(raw); }
  } else {
    const n = d.readUInt16BE(4);
    for (let i = 0; i < n; i += 1) { const at = 12 + i * 16, off = d.readUInt32BE(at + 8), len = d.readUInt32BE(at + 12); tabs[d.toString('latin1', at, at + 4)] = d.subarray(off, off + len); }
  }
  if (!tabs.glyf) throw new Error(`${path.basename(file)} has no TrueType outlines`);
  return tabs;
}
// character code → glyph number, from the font's Unicode table
function cmapOf(t) {
  const n = t.readUInt16BE(2), found = [];
  for (let i = 0; i < n; i += 1) { const p = t.readUInt16BE(4 + i * 8), e = t.readUInt16BE(6 + i * 8), off = t.readUInt32BE(8 + i * 8), f = t.readUInt16BE(off); if ((p === 3 && (e === 1 || e === 10)) || p === 0) found.push([f, off]); }
  const pick = found.find(([f]) => f === 12) || found.find(([f]) => f === 4);
  if (!pick) throw new Error('no Unicode table');
  const [format, off] = pick, map = new Map();
  if (format === 12) {
    const groups = t.readUInt32BE(off + 12);
    for (let g = 0; g < groups; g += 1) { const a = t.readUInt32BE(off + 16 + g * 12), b = t.readUInt32BE(off + 20 + g * 12), s = t.readUInt32BE(off + 24 + g * 12); for (let c = a; c <= b; c += 1) map.set(c, s + c - a); }
  } else {
    const segs = t.readUInt16BE(off + 6) / 2, ends = off + 14, starts = ends + segs * 2 + 2, deltas = starts + segs * 2, ranges = deltas + segs * 2;
    for (let s = 0; s < segs; s += 1) {
      const end = t.readUInt16BE(ends + s * 2), start = t.readUInt16BE(starts + s * 2), delta = t.readInt16BE(deltas + s * 2), range = t.readUInt16BE(ranges + s * 2);
      for (let c = start; c <= end && c !== 0xffff; c += 1) {
        let g;
        if (range === 0) g = (c + delta) & 0xffff; else { const at = ranges + s * 2 + range + (c - start) * 2; g = t.readUInt16BE(at); if (g) g = (g + delta) & 0xffff; }
        if (g) map.set(c, g);
      }
    }
  }
  return map;
}
// The contours of one glyph, each a list of [x, y, onCurve], with the glyphs it is put together from resolved
function contoursOf(tabs, loca, gid, depth = 0) {
  const g = tabs.glyf, at = loca[gid], end = loca[gid + 1];
  if (end <= at || depth > 6) return [];
  const count = g.readInt16BE(at);
  let p = at + 10;
  if (count < 0) {
    const out = [];
    for (;;) {
      const flags = g.readUInt16BE(p), part = g.readUInt16BE(p + 2); p += 4;
      let dx, dy; if (flags & 1) { dx = g.readInt16BE(p); dy = g.readInt16BE(p + 2); p += 4; } else { dx = g.readInt8(p); dy = g.readInt8(p + 1); p += 2; }
      if (!(flags & 2)) throw new Error('a glyph is placed by points, which this reader does not do');
      let a = 1, b = 0, c = 0, d = 1; const f = () => { const v = g.readInt16BE(p) / 16384; p += 2; return v; };
      if (flags & 8) { a = f(); d = a; } else if (flags & 0x40) { a = f(); d = f(); } else if (flags & 0x80) { a = f(); b = f(); c = f(); d = f(); }
      for (const contour of contoursOf(tabs, loca, part, depth + 1)) out.push(contour.map(([x, y, on]) => [a * x + c * y + dx, b * x + d * y + dy, on]));
      if (!(flags & 0x20)) break;
    }
    return out;
  }
  const ends = []; for (let i = 0; i < count; i += 1) { ends.push(g.readUInt16BE(p)); p += 2; }
  const n = count ? ends[count - 1] + 1 : 0; p += 2 + g.readUInt16BE(p);
  const flags = []; while (flags.length < n) { const f = g.readUInt8(p); p += 1; flags.push(f); if (f & 8) { let r = g.readUInt8(p); p += 1; while (r > 0) { flags.push(f); r -= 1; } } }
  const coord = (short, same) => { const out = []; let v = 0; for (const f of flags) { if (f & short) { const d = g.readUInt8(p); p += 1; v += f & same ? d : -d; } else if (!(f & same)) { v += g.readInt16BE(p); p += 2; } out.push(v); } return out; };
  const xs = coord(2, 16), ys = coord(4, 32), out = [];
  let from = 0; for (const e of ends) { const c = []; for (let i = from; i <= e; i += 1) c.push([xs[i], ys[i], flags[i] & 1]); out.push(c); from = e + 1; }
  return out;
}
// a contour as a path: M, L and Q (quadratic curves), closed, in the font's units, y upwards
const r = (v) => String(Math.round(v));
function pathOf(contour) {
  const n = contour.length; if (n < 2) return '';
  const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 1];
  let pts = contour; const first = pts.findIndex((q) => q[2]);
  pts = first >= 0 ? [...pts.slice(first), ...pts.slice(0, first)] : [mid(pts[n - 1], pts[0]), ...pts];
  let d = `M${r(pts[0][0])} ${r(pts[0][1])}`;
  for (let i = 1; i <= pts.length; i += 1) {
    const q = pts[i % pts.length];
    if (q[2]) { if (i < pts.length) d += `L${r(q[0])} ${r(q[1])}`; continue; }
    const next = pts[(i + 1) % pts.length], to = next[2] ? next : mid(q, next);
    d += `Q${r(q[0])} ${r(q[1])} ${r(to[0])} ${r(to[1])}`;
    if (next[2]) i += 1;
  }
  return `${d}Z`;
}
export function readFont(file) {
  const tabs = tablesOf(file), upm = tabs.head.readUInt16BE(18), long = tabs.head.readInt16BE(50), glyphs = tabs.maxp.readUInt16BE(4), loca = [];
  for (let i = 0; i <= glyphs; i += 1) loca.push(long ? tabs.loca.readUInt32BE(i * 4) : tabs.loca.readUInt16BE(i * 2) * 2);
  const cmap = cmapOf(tabs.cmap), widths = tabs.hhea.readUInt16BE(34), adv = (gid) => tabs.hmtx.readUInt16BE(Math.min(gid, widths - 1) * 4);
  const out = {};
  for (const ch of WANTED) {
    // (the comma-below letters of Romanian fall back on the cedilla ones a font may have instead, drawn the same in display faces)
    const code = ch.codePointAt(0), gid = cmap.get(code) ?? cmap.get({ 0x218: 0x15e, 0x21a: 0x162 }[code] ?? -1);
    if (gid === undefined) continue;
    out[ch] = [adv(gid), contoursOf(tabs, loca, gid).map(pathOf).join('')];
  }
  // the height of a capital: the top of the H's outline
  const ys = [...(out.H?.[1] || '').matchAll(/-?\d+ (-?\d+)/g)].map((m) => Number(m[1]));
  return { upm, cap: Math.max(...ys), glyphs: out };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const fonts = {};
  for (const [key, name, file, track] of FONT_FILES) {
    const f = readFont(path.join(HERE, 'fonts', file));
    fonts[key] = { name, upm: f.upm, cap: f.cap, track, glyphs: f.glyphs };
    console.log(key, file, Object.keys(f.glyphs).length, 'of', [...WANTED].length, 'signs; missing:', [...WANTED].filter((c) => !f.glyphs[c]).join('') || 'none');
  }
  const body = `// Written by tools/litere.mjs from the font files in tools/fonts (all under the SIL Open Font License): do not edit by hand.\n// FONTS[key] = { name, upm: units of the font's size, cap: height of a capital, track, glyphs: { sign: [advance, outline] } }\nexport const FONTS = ${JSON.stringify(fonts)};\n`;
  fs.writeFileSync(path.join(HERE, '..', 'src', 'merch', 'letters.js'), body);
  console.log('wrote src/merch/letters.js', Math.round(body.length / 1024), 'KB');
}
