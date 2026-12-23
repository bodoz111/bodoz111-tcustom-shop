// Draws a buyer's name and race number as a print file: the letters' outlines (letters.js, written by
// tools/litere.mjs from open-licensed fonts) are laid out in the print area of a product, then filled, row by row,
// into a PNG with a clear ground. The same layout gives the picture the product page shows before buying, as SVG, so
// what is shown is what is printed. No dependencies: it runs in the Worker.
import { FONTS } from './letters.js';

export const FONT_KEYS = Object.keys(FONTS);
export const fontName = (key) => FONTS[key]?.name || '';
// the signs of a text that a font cannot write
export const missingIn = (key, text) => [...new Set([...text].filter((ch) => !FONTS[key]?.glyphs[ch]))];

// An outline as steps: ['M', x, y], ['L', x, y], ['Q', cx, cy, x, y], ['Z']
const STEP = /([MLQZ])([^MLQZ]*)/g;
const stepsOf = (d) => [...d.matchAll(STEP)].map((m) => [m[1], ...(m[2].trim() ? m[2].trim().split(/\s+/).map(Number) : [])]);
const parsed = new Map();
const glyph = (key, ch) => {
  const id = `${key}\n${ch}`;
  if (!parsed.has(id)) { const g = FONTS[key].glyphs[ch]; parsed.set(id, g ? { adv: g[0], steps: stepsOf(g[1]) } : null); }
  return parsed.get(id);
};

// One line of text in a font, in the font's own units: its letters with their pen positions and the box its ink takes
function lineOf(key, text) {
  const f = FONTS[key], track = (f.track || 0) * f.upm / 1000, placed = [];
  let pen = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const ch of text) {
    const g = glyph(key, ch);
    if (!g) continue;
    for (const s of g.steps) for (let i = 1; i < s.length; i += 2) { const x = pen + s[i], y = s[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    placed.push([g, pen]); pen += g.adv + track;
  }
  return { f, placed, x0, x1, y0, y1, inked: x1 > x0 };
}

// Where the name and the number sit in a print area of [width, height] dots. On a tall area (a back, a chest) they
// stand as on a team's jersey: the name above, its capitals an eighth of the area high, the number under it, half the
// area high, both from the top. On a small area about as wide as it is tall (a sleeve) they fill it, one above the
// other, in the middle. On a wide, low area they stand side by side on one line. A line too long for the width is
// made smaller until it fits; alone, a name or a number is larger. Returns the lines as
// [{ line, scale, x, base }]: scale is dots for one font unit, x where the font's zero is, base the baseline.
export function layout(text, [aw, ah]) {
  const out = [], shape = aw / ah;
  const name = text.n ? lineOf(text.fn, text.n) : null, number = text.d ? lineOf(text.fd, text.d) : null, both = name?.inked && number?.inked;
  const wideOf = (l, scale) => (l.x1 - l.x0) * scale;
  // a line as tall as asked, unless the width it may take says smaller
  const fit = (l, capDots, wide) => Math.min(capDots / l.f.cap, wide / (l.x1 - l.x0));
  const put = (l, scale, left, top) => { out.push({ line: l, scale, x: left - l.x0 * scale, base: top + l.f.cap * scale }); };
  const mid = (l, scale, top) => put(l, scale, (aw - wideOf(l, scale)) / 2, top);
  if (shape > 2) {
    // one line: the two as tall as each other, a gap of half a capital between them
    const lines = [name, number].filter((l) => l?.inked);
    if (!lines.length) return out;
    let cap = ah * 0.62, gap = () => (lines.length > 1 ? cap * 0.5 : 0), total = () => lines.reduce((sum, l) => sum + wideOf(l, cap / l.f.cap), 0) + gap();
    if (total() > aw * 0.9) cap *= (aw * 0.9) / total();
    let left = (aw - total()) / 2;
    for (const l of lines) { put(l, cap / l.f.cap, left, (ah - cap) / 2); left += wideOf(l, cap / l.f.cap) + gap(); }
    return out;
  }
  const tall = shape < 0.9, wide = aw * (tall ? 0.86 : 0.9);
  // the heights of the name, of the gap under it and of the number, as parts of the area's height
  const [hn, gap, hd] = tall ? [0.12, 0.06, 0.46] : [0.2, 0.1, 0.5];
  if (both) {
    const sn = fit(name, ah * hn, wide), sd = fit(number, ah * hd, wide), used = name.f.cap * sn + ah * gap + number.f.cap * sd, top = tall ? ah * 0.06 : (ah - used) / 2;
    mid(name, sn, top); mid(number, sd, top + name.f.cap * sn + ah * gap);
  } else if (name?.inked) { const sn = fit(name, ah * (tall ? 0.16 : 0.42), wide); mid(name, sn, tall ? ah * 0.08 : (ah - name.f.cap * sn) / 2); }
  else if (number?.inked) { const sd = fit(number, ah * (tall ? 0.5 : 0.72), wide); mid(number, sd, tall ? ah * 0.07 : (ah - number.f.cap * sd) / 2); }
  return out;
}

// The layout as one SVG outline in the area's dots
export function outline(text, area) {
  const n = (v) => String(Math.round(v * 10) / 10);
  let d = '';
  for (const { line, scale, x, base } of layout(text, area)) for (const [g, pen] of line.placed) for (const s of g.steps) {
    d += s[0];
    for (let i = 1; i < s.length; i += 2) d += `${i > 1 ? ' ' : ''}${n(x + (pen + s[i]) * scale)} ${n(base - s[i + 1] * scale)}`;
  }
  return d;
}
export const svgOf = (text, [aw, ah], colour = '#fff') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${aw} ${ah}" width="${aw}" height="${ah}"><path fill="${colour}" d="${outline(text, [aw, ah])}"/></svg>`;

// A few signs in a font, as a small SVG as tall as its capitals: what the product page shows on each font's button
export function sampleOf(key, text) {
  const l = lineOf(key, text), cap = l.f.cap, pad = Math.round(cap * 0.06);
  let d = '';
  for (const [g, pen] of l.placed) for (const s of g.steps) { d += s[0]; for (let i = 1; i < s.length; i += 2) d += `${i > 1 ? ' ' : ''}${Math.round(pen + s[i] - l.x0)} ${Math.round(cap - s[i + 1])}`; }
  return `<svg viewBox="0 ${-pad} ${Math.round(l.x1 - l.x0)} ${cap + 2 * pad}" aria-hidden="true" focusable="false"><path fill="currentColor" d="${d}"/></svg>`;
}

// The outlines as straight edges in dots, curves cut fine enough that no edge strays a fifth of a dot from its curve:
// [x0, y0, x1, y1, dir] with y0 < y1, dir +1 where the outline ran downwards and -1 where upwards.
export function edgesOf(text, area) {
  const edges = [];
  const add = (ax, ay, bx, by) => { if (ay === by) return; if (ay < by) edges.push([ax, ay, bx, by, 1]); else edges.push([bx, by, ax, ay, -1]); };
  for (const { line, scale, x, base } of layout(text, area)) for (const [g, pen] of line.placed) {
    const X = (v) => x + (pen + v) * scale, Y = (v) => base - v * scale;
    let sx = 0, sy = 0, px = 0, py = 0;
    for (const s of g.steps) {
      if (s[0] === 'M') { sx = px = X(s[1]); sy = py = Y(s[2]); }
      else if (s[0] === 'L') { const nx = X(s[1]), ny = Y(s[2]); add(px, py, nx, ny); px = nx; py = ny; }
      else if (s[0] === 'Q') {
        const cx = X(s[1]), cy = Y(s[2]), nx = X(s[3]), ny = Y(s[4]), dev = Math.hypot(px - 2 * cx + nx, py - 2 * cy + ny) / 4, parts = Math.max(1, Math.min(64, Math.ceil(Math.sqrt(dev / 0.2))));
        let lx = px, ly = py;
        for (let k = 1; k <= parts; k += 1) { const t = k / parts, u = 1 - t, qx = u * u * px + 2 * u * t * cx + t * t * nx, qy = u * u * py + 2 * u * t * cy + t * t * ny; add(lx, ly, qx, qy); lx = qx; ly = qy; }
        px = nx; py = ny;
      } else { add(px, py, sx, sy); px = sx; py = sy; }
    }
  }
  return edges.sort((a, b) => a[1] - b[1]);
}

// Fills the edges row by row: `row(y, cover)` is called for every row of the picture with how much of each dot is
// inked (0 to 1), or with null for a row that has no ink. Each row is cut in five lines; along a line the ink of a
// dot is exact. A dot is inside where the outlines around it do not cancel out (the rule of TrueType fonts).
const CUTS = 5;
export function fill(edges, width, height, row) {
  const cover = new Float32Array(width), step = new Float32Array(width + 1);
  let next = 0, live = [];
  for (let y = 0; y < height; y += 1) {
    while (next < edges.length && edges[next][1] < y + 1) { live.push(edges[next]); next += 1; }
    if (live.length) live = live.filter((e) => e[3] > y);
    if (!live.length) { row(y, null); continue; }
    cover.fill(0); step.fill(0);
    let any = false;
    for (let c = 0; c < CUTS; c += 1) {
      const at = y + (c + 0.5) / CUTS, hits = [];
      for (const e of live) if (e[1] <= at && at < e[3]) hits.push([e[0] + ((at - e[1]) * (e[2] - e[0])) / (e[3] - e[1]), e[4]]);
      if (hits.length < 2) continue;
      hits.sort((a, b) => a[0] - b[0]);
      let turns = 0, from = 0;
      for (const [x, dir] of hits) {
        const was = turns; turns += dir;
        if (was === 0 && turns !== 0) from = x;
        else if (was !== 0 && turns === 0) {
          const a = Math.max(0, Math.min(width, from)), b = Math.max(0, Math.min(width, x));
          if (b <= a) continue;
          any = true;
          const ia = Math.floor(a), ib = Math.min(width - 1, Math.floor(b));
          if (ia === ib) cover[ia] += b - a;
          else { cover[ia] += ia + 1 - a; step[ia + 1] += 1; step[ib] -= 1; cover[ib] += b - ib; }
        }
      }
    }
    if (!any) { row(y, null); continue; }
    let run = 0;
    for (let i = 0; i < width; i += 1) { run += step[i]; cover[i] = Math.min(1, (cover[i] + run) / CUTS); }
    row(y, cover);
  }
}

// PNG: the pieces of the file, with their check sums
const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n += 1) { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function chunk(type, data) {
  const out = new Uint8Array(12 + data.length), view = new DataView(out.buffer);
  view.setUint32(0, data.length); for (let i = 0; i < 4; i += 1) out[4 + i] = type.charCodeAt(i); out.set(data, 8);
  let c = 0xffffffff; for (let i = 4; i < 8 + data.length; i += 1) c = CRC[(c ^ out[i]) & 0xff] ^ (c >>> 8);
  view.setUint32(8 + data.length, (c ^ 0xffffffff) >>> 0);
  return out;
}
export const INK = { white: [255, 255, 255], black: [0, 0, 0] };

// The print file: a PNG of the print area's size, clear where there is no ink, the letters in one colour.
// Rows go to the compressor a band at a time, so a large area never stands whole in memory.
export async function printPng(text, [aw, ah], ink = 'white') {
  const width = Math.round(aw), height = Math.round(ah), [r, g, b] = INK[ink] || INK.white, edges = edgesOf(text, [width, height]);
  const packer = new CompressionStream('deflate'), writer = packer.writable.getWriter();
  const packed = (async () => { const parts = []; const reader = packer.readable.getReader(); for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); } return parts; })();
  const line = width * 4 + 1, BAND = 64, clear = new Uint8Array(line * BAND);
  let band = new Uint8Array(line * BAND), used = 0, inked = false, sends = Promise.resolve();
  const flush = () => { if (!used) return; const piece = inked ? band.subarray(0, used) : clear.subarray(0, used); sends = sends.then(() => writer.write(piece)); if (inked) band = new Uint8Array(line * BAND); used = 0; inked = false; };
  fill(edges, width, height, (y, cover) => {
    if (cover) {
      let p = used + 1; inked = true;
      for (let i = 0; i < width; i += 1, p += 4) { const a = cover[i]; if (a > 0) { band[p] = r; band[p + 1] = g; band[p + 2] = b; band[p + 3] = Math.round(a * 255); } }
    }
    used += line;
    if (used === line * BAND) flush();
  });
  flush();
  await sends; await writer.close();
  const head = new Uint8Array(13), view = new DataView(head.buffer);
  view.setUint32(0, width); view.setUint32(4, height); head[8] = 8; head[9] = 6;
  const parts = [new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), ...(await packed).map((p) => chunk('IDAT', p)), chunk('IEND', new Uint8Array(0))];
  const out = new Uint8Array(parts.reduce((sum, p) => sum + p.length, 0));
  let at = 0; for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}
