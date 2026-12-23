// A buyer's own name and race number on a product: the letters, the print file, the rules, the words.
import assert from 'node:assert/strict';
import test from 'node:test';
import zlib from 'node:zlib';
import { FONT_KEYS, edgesOf, fontName, layout, missingIn, outline, printPng, sampleOf } from '../src/merch/draw.js';
import { FONTS } from '../src/merch/letters.js';
import { linesOf, textsOf } from '../src/merch/cart.js';
import { NAME_MAX, P, PERSONAL, check, fileAddress, fileAsked, keepsLogo, ownLogoElsewhere, textLine, textOf, textPlaces, tokenOf } from '../src/merch/personal.js';
import { foul } from '../src/merch/urate.js';

const TEXT = { n: 'FRANCI', d: '122', fn: 'racing', fd: 'block', at: 'b' };
// a PNG's size and its dots as [r, g, b, a] rows
function read(png) {
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  let at = 8, w = 0, h = 0, kind = 0; const data = [];
  while (at < png.length) {
    const view = new DataView(png.buffer, png.byteOffset + at), len = view.getUint32(0), type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    if (type === 'IHDR') { w = view.getUint32(8); h = view.getUint32(12); kind = png[at + 17]; }
    if (type === 'IDAT') data.push(png.subarray(at + 8, at + 8 + len));
    at += 12 + len;
  }
  return { w, h, kind, raw: zlib.inflateSync(Buffer.concat(data)) };
}

test('five fonts, each with the letters of the shop\'s languages, and a sample for its button', () => {
  assert.deepEqual(FONT_KEYS, ['racing', 'block', 'stencil', 'varsity', 'comic']);
  for (const key of FONT_KEYS) {
    assert.deepEqual(missingIn(key, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ĂÂÎȘȚÄÖÜÉÈÊÀÇÑÓÚÍ -\'.'), [], `${key}: a letter is missing`);
    assert.ok(FONTS[key].cap > 0 && FONTS[key].upm > 0 && fontName(key));
    assert.match(sampleOf(key, '27'), /^<svg viewBox="0 -?\d+ \d+ \d+"[^>]*><path fill="currentColor" d="M/);
  }
  assert.deepEqual(missingIn('racing', 'ẞ'), ['ẞ']);
});

test('the text is laid out by the shape of its place and stays inside it', () => {
  const box = (text, area) => { const xs = [], ys = []; for (const [ax, ay, bx, by] of edgesOf(text, area)) { xs.push(ax, bx); ys.push(ay, by); } return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
  for (const area of [[1800, 2400], [2100, 2400], [1050, 1200], [600, 525], [1600, 300], [1500, 1500]]) {
    for (const text of [TEXT, { ...TEXT, n: 'ȘTEFĂNUȚ-POPA' }, { ...TEXT, n: 'MMMMMMMMMMMM', d: '000', fn: 'racing', fd: 'racing' }, { ...TEXT, d: '' }, { ...TEXT, n: '' }]) {
      const [x0, y0, x1, y1] = box(text, area);
      assert.ok(x0 >= area[0] * 0.03 && x1 <= area[0] * 0.97 && y0 >= 0 && y1 <= area[1], `${JSON.stringify(text)} leaves ${area}: ${[x0, y0, x1, y1].map(Math.round)}`);
      // set in the middle of the width
      assert.ok(Math.abs((x0 + x1) / 2 - area[0] / 2) < 1.5);
    }
  }
  // on a back: the name above the number, the number the larger; on a wide strip: side by side
  const [name, number] = layout(TEXT, [1800, 2400]);
  assert.ok(name.base < number.base && number.scale * number.line.f.cap > 3 * name.scale * name.line.f.cap);
  const [a, b] = layout(TEXT, [1600, 300]);
  assert.ok(Math.abs(a.base - b.base) < 0.01 && a.x < b.x);
  assert.equal(layout({ ...TEXT, n: '', d: '' }, [1800, 2400]).length, 0);
  assert.match(outline(TEXT, [1800, 2400]), /^M[\d.]+ [\d.]+[LQ]/);
});

test('the print file is a PNG of the place\'s size, clear around the letters, inked exactly as the outlines say', async () => {
  for (const [text, area, ink] of [[TEXT, [1800, 2400], 'white'], [{ ...TEXT, fn: 'comic', fd: 'varsity' }, [600, 525], 'black'], [{ ...TEXT, fn: 'stencil', fd: 'stencil' }, [1600, 300], 'white']]) {
    const png = await printPng(text, area, ink), { w, h, kind, raw } = read(png), line = w * 4 + 1;
    assert.deepEqual([w, h, kind, raw.length], [area[0], area[1], 6, h * line]);
    let inked = 0, wrong = 0;
    for (let y = 0; y < h; y += 1) { assert.equal(raw[y * line], 0); for (let x = 0; x < w; x += 1) { const p = y * line + 1 + x * 4, a = raw[p + 3]; if (a) { inked += a / 255; if (raw[p] !== (ink === 'white' ? 255 : 0)) wrong += 1; } } }
    // the area under the outlines themselves: the sum of the trapezes under their edges
    let exact = 0; for (const [ax, ay, bx, by, dir] of edgesOf(text, area)) exact += dir * (by - ay) * (ax + bx) / 2;
    assert.ok(Math.abs(inked - Math.abs(exact)) / Math.abs(exact) < 0.004, `${area}: ${inked} against ${Math.abs(exact)}`);
    assert.equal(wrong, 0);
    // the corners are clear
    assert.deepEqual([raw[4], raw[line - 1], raw[raw.length - 1]], [0, 0, 0]);
  }
});

test('what a buyer writes is read the shop\'s way, and refused where it cannot be printed', () => {
  assert.deepEqual(check({ n: ' franci ', d: '122', fn: 'racing', fd: 'block', at: 'cb' }), { ok: true, text: { n: 'FRANCI', d: '122', fn: 'racing', fd: 'block', at: 'bc' } });
  assert.deepEqual(check({ n: 'ştefănuţ', d: '' }).text, { n: 'ȘTEFĂNUȚ', d: '', fn: 'racing', fd: 'racing', at: '' });
  assert.equal(check({ n: 'Weiß', d: '7' }).text.n, 'WEISS');
  assert.equal(check({ n: 'O’Neill jr.', d: '' }).text.n, "O'NEILL JR.");
  assert.deepEqual([check({}).why, check({ n: '', d: '' }).why], ['none', 'none']);
  for (const bad of [{ n: 'A'.repeat(NAME_MAX + 1) }, { n: 'MAX 😀' }, { n: 'ИВАН' }, { n: 'A~B' }, { n: '<B>' }, { n: '--' }, { d: '1234' }, { d: '12A' }, { d: '-1' }]) assert.equal(check(bad).why, 'bad', JSON.stringify(bad));
  assert.deepEqual(check({ n: 'GROẞ', fn: 'racing' }), { ok: false, why: 'sign', sign: 'ẞ', font: 'Racing' });
  assert.equal(check({ n: 'GROẞ', fn: 'block' }).ok, true);
  assert.equal(check({ n: 'p.u.l.a', d: '1' }).why, 'foul');
  // the same text, as it travels in a cart
  const text = textOf('text~franci~122~racing~block~lb');
  assert.deepEqual([text, tokenOf(text)], [{ ...TEXT, at: 'bl' }, 'text~FRANCI~122~racing~block~bl']);
  for (const no of ['text~FRANCI~122~racing~block~', 'text~FRANCI~122~racing~block~x', 'text~~~racing~block~b', 'text~FUCK~1~racing~block~b', 'back', '', null]) assert.equal(textOf(no), null, String(no));
});

test('the filter catches swear words in the six languages, however they are written, and lets names through', () => {
  for (const word of ['pula', 'P U L A', 'p.u.l.a', 'PULĂ', 'pizda', 'muie', 'căcat', 'curvă', 'târfă', 'MORTII MATII', 'fuck', 'F U C K', 'fuuuck', 'fvck', 'sh1t', 'bullshit', 'bitch', 'asss', 'cunt', 'd1ck', 'nigger', 'N A Z I', 'hitler', 'kkk', 'cazzo', 'vaffanculo', 'stronzo', 'merda', 'puttana',
    'mierda', 'puta', 'HIJO PUTA', 'joder', 'cabrón', 'coño', 'scheiße', 'arschloch', 'fotze', 'FICK DICH', 'hurensohn', 'merde', 'putain', 'salope', 'connard', 'enculé', 'ntm', 'kurwa', 'bazdmeg', 'porno', 'sex', 'penis']) assert.equal(foul(word), true, `${word} passes`);
  for (const name of ['Franci', 'Francesco', 'Ștefănuț', 'Ignazio', 'Nazario', 'Dickson', 'Analia', 'Sexton', 'Cummings', 'Assunta', 'Hancock', 'Cazzola', 'Pennisi', 'Pullano', 'Pulev', 'Salopek', 'Wankel', 'Futura', 'Marica', 'Kike', 'Țigănuș', 'Conard', 'Pola', 'Hercule', 'Titti', 'Pissarro', 'Slutsky', 'Curtis', 'Mata', 'Fică', 'Negru',
    'Popa', 'Müller', 'Weiß', 'Iñaki', 'Núñez', 'François', 'Łukasz', 'Dvořák', 'Rossi', 'Marquez', 'Bagnaia', 'Bezzecchi', 'Acosta', 'Tito', 'Cocoș', 'Puiu', 'Pușa', 'Hassel', 'Cassandra', 'Massimo', 'Vanessa', 'Hussein', 'Putin', 'Pedro', 'Connor', 'Max 33', 'VR46', 'Tcustom Shop', 'Speedy', 'Turbo', '', '122']) assert.equal(foul(name), false, `${name} is caught`);
});

const tee = { key: 'tricou', variants: [{ v: 1, c: 'Black', s: 'M', price: 2890, lei: 14900, cost: 1300 }], adds: [{ t: 'back', ro: 'Logo mare pe spate', en: 'Large logo on the back', cost: 525, price: 1300, lei: 7000 }, { t: 'sleeve_left', ro: 'Logo pe mâneca stângă', en: 'Logo on the left sleeve', cost: 225, price: 600, lei: 3000 }] };
test('a text is offered where a logo can be added, at one and a half times the logo\'s price, rounded up to a whole unit', () => {
  assert.equal(PERSONAL, 1.5);
  assert.deepEqual(textPlaces(tee).map((x) => [x.id, x.type, x.cost, x.price, x.lei]), [['b', 'back', 525, 2000, 10500], ['l', 'sleeve_left', 225, 900, 4500]]);
  // nothing where no logo can be added (a mug, a product printed in one place only, a product whose added prints are sewn)
  assert.deepEqual([textPlaces({ key: 'cana' }), textPlaces({ key: 'tricou', adds: [] }), textPlaces({ ...tee, adds: [{ t: 'embroidery_back', cost: 300, price: 800 }] })], [[], [], []]);
  const line = textLine(tee, { ...TEXT, at: 'bl' });
  assert.deepEqual([line.t, line.cost, line.price, line.lei, line.types], ['text~FRANCI~122~racing~block~bl', 750, 2900, 15000, ['back', 'sleeve_left']]);
  assert.equal(line.said.ro, 'Nume: FRANCI 122 (Racing, Block; pe spate, pe mâneca stângă)');
  assert.equal(line.said.en, 'Name: FRANCI 122 (Racing, Block; on the back, on the left sleeve)');
  // a place the product does not have
  assert.equal(textLine(tee, { ...TEXT, at: 'br' }), null);
});

test('in a cart a text is a line of its own kind: it takes the place of the logo added there, and a text that is not printed takes the line out', () => {
  const list = [tee], items = (o) => [{ k: 'tricou', v: 1, q: 1, o }];
  const { lines, gone } = linesOf(items(['back', 'sleeve_left', 'text~franci~122~racing~block~b']), list);
  assert.equal(gone, false);
  assert.deepEqual(lines[0].o.map((a) => a.t), ['sleeve_left', 'text~FRANCI~122~racing~block~b']);
  assert.equal(textsOf(lines), 'text~FRANCI~122~racing~block~b');
  // the same text twice is one line; another text is another line
  const two = linesOf([...items(['text~franci~122~racing~block~b']), ...items(['text~FRANCI~122~racing~block~b']), ...items(['text~FRANCI~7~racing~block~b']), ...items([])], list).lines;
  assert.deepEqual(two.map((l) => [l.q, textsOf([l])]), [[2, 'text~FRANCI~122~racing~block~b'], [1, 'text~FRANCI~7~racing~block~b'], [1, '']]);
  for (const bad of ['text~fuck~1~racing~block~b', 'text~FRANCI~122~racing~block~r', 'text~~~racing~block~b']) assert.deepEqual(linesOf(items([bad]), list), { lines: [], gone: true }, bad);
  assert.deepEqual(linesOf(items(['text~FRANCI~1~racing~block~b']), [{ ...tee, adds: [] }]), { lines: [], gone: true });
  // a text on the chest is not sold while the range's products keep their design there
  assert.deepEqual(linesOf(items(['text~FRANCI~1~racing~block~c']), list), { lines: [], gone: true });
});

test('a print file\'s address is the shop\'s own: signed, and refused when a letter of it is changed', async () => {
  const env = { PRINTFUL_TOKEN: 'a-key-of-the-test' }, at = await fileAddress(env, 'https://tcustom.shop', TEXT, [1800, 2400], 'white');
  const [, sig, body] = /^https:\/\/tcustom\.shop\/shop\/print\/([a-f0-9]{32})\/([A-Za-z0-9_-]+)\.png$/.exec(at);
  assert.deepEqual(await fileAsked(env, sig, body), { text: TEXT, area: [1800, 2400], ink: 'white' });
  assert.equal(await fileAsked(env, sig, `${body.slice(0, -2)}AA`), null);
  assert.equal(await fileAsked({ PRINTFUL_TOKEN: 'another' }, sig, body), null);
  assert.equal(await fileAsked(env, 'f'.repeat(32), body), null);
  assert.ok(!at.includes('a-key-of-the-test'));
});

test('the words of the personalising are whole in both languages and say nothing of the maker', () => {
  const keys = Object.keys(P.ro).sort();
  for (const lang of ['ro', 'en']) {
    assert.deepEqual(Object.keys(P[lang]).sort(), keys, lang);
    const all = JSON.stringify(P[lang]) + P[lang].sure('X') + P[lang].sign('Ț', 'Racing');
    assert.ok(!/printful/i.test(all) && all.length > 900, lang);
    assert.deepEqual(Object.keys(P[lang].place), ['b', 'l', 'r', 'c']);
  }
  // the buyer is told, in each language, that such a product is not taken back
  for (const [lang, word] of [['ro', 'retur'], ['en', 'returned']]) assert.ok(P[lang].noReturn.includes(word) && P[lang].sure('FRANCI 122').includes('FRANCI 122') && P[lang].mail.length > 60, lang);
});
