// A picture of a drawn signature, as a PNG file, made here without any library. The strokes (points on a 600 x 220
// field, as kept with an acceptance) are drawn in black on white at twice that size, one bit per pixel, so the file
// stays at a few kilobytes and costs little processor time. It goes to the importer by e-mail, as a second copy.
const FIELD_W = 600, FIELD_H = 220, SCALE = 2;
const W = FIELD_W * SCALE, H = FIELD_H * SCALE, ROW = 1 + Math.ceil(W / 8);   // each line of a PNG starts with one byte
const RADIUS = 2.5;   // in pixels: the admin draws the same strokes 2.5 units wide, which is 5 pixels here
// The drawing goes one pixel at a time along the strokes. A signature written by a hand is a few thousand pixels
// long (about 2 ms of processor time with the file); the server accepts far longer scribbles (8000 points), and those
// get no picture, so that nobody can make the Worker burn its processor time. Their strokes are still kept and still
// shown in the admin. 15000 pixels are more than twelve full widths of the field.
export const MAX_STEPS = 15000;

const BRUSH_X = [], BRUSH_Y = [];
for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (dx * dx + dy * dy <= RADIUS * RADIUS) { BRUSH_X.push(dx); BRUSH_Y.push(dy); }

const stepsOf = (ax, ay, bx, by) => Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))));

// The lines of the picture as a PNG holds them: greyscale, one bit per pixel, 1 is white. Null when the strokes are
// too long to draw within the budget.
export function raster(strokes) {
  let steps = 0;
  for (const stroke of strokes) for (let i = 1; i < stroke.length; i++) steps += stepsOf(stroke[i - 1][0] * SCALE, stroke[i - 1][1] * SCALE, stroke[i][0] * SCALE, stroke[i][1] * SCALE);
  if (steps > MAX_STEPS) return null;
  const lines = new Uint8Array(ROW * H).fill(0xFF);
  for (let y = 0; y < H; y++) lines[y * ROW] = 0;   // the filter of each line: none
  const dot = (fx, fy) => {
    const cx = Math.round(fx), cy = Math.round(fy);
    for (let b = 0; b < BRUSH_X.length; b++) {
      const x = cx + BRUSH_X[b], y = cy + BRUSH_Y[b];
      if (x >= 0 && x < W && y >= 0 && y < H) lines[y * ROW + 1 + (x >> 3)] &= ~(0x80 >> (x & 7));
    }
  };
  for (const stroke of strokes) {
    let ax = stroke[0][0] * SCALE, ay = stroke[0][1] * SCALE;
    dot(ax, ay);
    for (let i = 1; i < stroke.length; i++) {
      const bx = stroke[i][0] * SCALE, by = stroke[i][1] * SCALE, n = stepsOf(ax, ay, bx, by);
      for (let k = 1; k <= n; k++) dot(ax + (bx - ax) * k / n, ay + (by - ay) * k / n);
      ax = bx; ay = by;
    }
  }
  return lines;
}

let table;
function crc32(bytes) {
  if (!table) {
    table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; table[n] = c >>> 0; }
  }
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = table[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
  const out = new Uint8Array(12 + data.length), view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
  out.set(data, 8);
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)));
  return out;
}

// "deflate" in a CompressionStream is the zlib format, which is what a PNG holds
async function zlib(bytes) {
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
}

// the PNG file as bytes, or null when the strokes are too long to draw (see MAX_STEPS)
export async function signaturePng(strokes) {
  const lines = raster(strokes);
  if (!lines) return null;
  const head = new Uint8Array(13), view = new DataView(head.buffer);
  view.setUint32(0, W); view.setUint32(4, H); head[8] = 1; head[9] = 0;   // one bit per pixel, greyscale
  const parts = [Uint8Array.of(0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A), chunk('IHDR', head), chunk('IDAT', await zlib(lines)), chunk('IEND', new Uint8Array(0))];
  const png = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) { png.set(p, at); at += p.length; }
  return png;
}

export function base64(bytes) {
  let text = '';
  for (let i = 0; i < bytes.length; i += 0x8000) text += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(text);
}
