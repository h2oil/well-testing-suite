// Release 6.0 lane P5 — the QR encoder WTS_qr (prism-build/40-calc-schem-qr.js; docs/WELL-SCHEMATIC-PLAN.md section 11).
// An independent reader in this file, written from the structure of the symbol: it does not call the encoder's tables.
//   QR1  API, levels, capacities at the published corner values; loads alone in a smoke-shaped context
//   QR2  every version and level, shortest and longest text: format words (both copies), version words, finder / timing / alignment, the bytes back
//        through the codeword path, and zero Reed-Solomon syndromes in every block
//   QR3  text: UTF-8, half a pair, each mask, minVersion, too long → null, not a string → null; pinned digests of symbols that a separate
//        decoder read in development
//   QR4  svg / path: one unit per dark module, escaped title, the quiet zone
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const SRC = path.join(__dirname, '..', '40-calc-schem-qr.js');
function load() { const win = {}, errs = [], ctx = { window: win, console: { error: (t) => errs.push(t), log() {}, warn() {} }, Math, JSON }; vm.createContext(ctx); vm.runInContext(fs.readFileSync(SRC, 'utf8'), ctx); return { Q: win.WTS_qr, errs }; }
const EXP = [], LOG = []; { let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x * 2; if (x > 255) x ^= 0x11d; } }
const mul = (a, b) => (a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0);
// the code words of all 32 formats, by division (generator 10100110111), and the version words (1111100100101)
function rem(v, g, n) { let r = v << n; for (let i = 31; i >= n; i--) if (r >>> i & 1) r ^= g << (i - n); return v << n | r; }
const LV = { 1: 'L', 0: 'M', 3: 'Q', 2: 'H' };
const MASK = [(r, c) => (r + c) % 2, (r) => r % 2, (r, c) => c % 3, (r, c) => (r + c) % 3, (r, c) => ((r >> 1) + Math.floor(c / 3)) % 2, (r, c) => (r * c) % 2 + (r * c) % 3, (r, c) => ((r * c) % 2 + (r * c) % 3) % 2, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2];
// alignment centres of a few versions as printed in the standard (the others follow by equal spacing, checked against the drawn patterns)
const ALIGN = { 2: [6, 18], 7: [6, 22, 38], 14: [6, 26, 46, 66], 21: [6, 28, 50, 72, 94], 23: [6, 30, 54, 78, 102], 32: [6, 34, 60, 86, 112, 138], 36: [6, 24, 50, 76, 102, 128, 154], 40: [6, 30, 58, 86, 114, 142, 170] };
function centres(m) {   // read from the symbol: the row of patterns at row n-7 has one for every centre but the first
  const n = m.length, v = (n - 17) / 4, out = [];
  if (v === 1) return out;
  for (let c = 6; c <= n - 7; c++) {      // test the bottom row of patterns (row n-7), which exists for every centre but the first
    let ok = true;
    for (let i = -2; i <= 2 && ok; i++) for (let j = -2; j <= 2; j++) { const d = Math.max(Math.abs(i), Math.abs(j)); if (c + j < 0 || c + j >= n || m[n - 7 + i][c + j] !== (d === 1 ? 0 : 1)) { ok = false; break; } }
    if (ok) out.push(c);
  }
  return out;
}
function read(m, assert, T) {
  const n = m.length, v = (n - 17) / 4, f = m.map((r) => r.map(() => 0));
  const box = (r0, c0, h, w) => { for (let r = r0; r < r0 + h; r++) for (let c = c0; c < c0 + w; c++) f[r][c] = 1; };
  box(0, 0, 9, 9); box(0, n - 8, 9, 8); box(n - 8, 0, 8, 9);
  for (let i = 8; i < n - 8; i++) { f[6][i] = f[i][6] = 1; assert.strictEqual(m[6][i], i % 2 ? 0 : 1, 'timing'); assert.strictEqual(m[i][6], i % 2 ? 0 : 1); }
  T.forEach((a) => T.forEach((b) => { if ((a === 6 && b === 6) || (a === 6 && b === n - 7) || (a === n - 7 && b === 6)) return; box(a - 2, b - 2, 5, 5); assert.strictEqual(m[a][b], 1); assert.strictEqual(m[a - 1][b], 0); assert.strictEqual(m[a - 2][b], 1); }));
  if (v >= 7) {
    let w = 0, w2 = 0; for (let i = 17; i >= 0; i--) { w = w << 1 | m[Math.floor(i / 3)][n - 11 + i % 3]; w2 = w2 << 1 | m[n - 11 + i % 3][Math.floor(i / 3)]; }
    assert.strictEqual(w, rem(v, 0x1f25, 12), 'version word'); assert.strictEqual(w2, w); box(0, n - 11, 6, 3); box(n - 11, 0, 3, 6);
  }
  const p1 = [], p2 = [];
  for (let i = 0; i <= 5; i++) p1.push(m[8][i]); p1.push(m[8][7], m[8][8], m[7][8]); for (let i = 5; i >= 0; i--) p1.push(m[i][8]);
  for (let i = 0; i < 7; i++) p2.push(m[n - 1 - i][8]); for (let i = 0; i < 8; i++) p2.push(m[8][n - 8 + i]);
  const num = (b) => b.reduce((a, x) => a << 1 | x, 0), fw = num(p1);
  assert.strictEqual(num(p2), fw, 'the two format words'); assert.strictEqual(m[n - 8][8], 1, 'dark module');
  const d5 = (fw ^ 0x5412) >> 10; assert.strictEqual(rem(d5, 0x537, 10) ^ 0x5412, fw, 'format word');
  const bits = []; let up = true;
  for (let c = n - 1; c > 0; c -= 2) { if (c === 6) c--; for (let i = 0; i < n; i++) { const r = up ? n - 1 - i : i; for (const cc of [c, c - 1]) if (!f[r][cc]) bits.push(m[r][cc] ^ (MASK[d5 & 7](r, cc) === 0 ? 1 : 0)); } up = !up; }
  const words = []; for (let i = 0; i + 8 <= bits.length; i += 8) words.push(num(bits.slice(i, i + 8)));
  return { ec: LV[d5 >> 3], mask: d5 & 7, words };
}
// the block split is found, not looked up: the one split whose blocks all have zero syndromes
function blocks(words, nb, ne) {
  const total = words.length, short = Math.floor(total / nb) - ne, nLong = total % nb, D = [], out = [];
  for (let i = 0; i < nb; i++) D.push([]);
  let k = 0; for (let j = 0; j <= short; j++) for (let i = 0; i < nb; i++) if (j < short || i >= nb - nLong) D[i].push(words[k++]);
  D.forEach((d) => out.push(...d));
  for (let j = 0; j < ne; j++) for (let i = 0; i < nb; i++) D[i].push(words[k++]);
  return { ok: D.every((d) => { for (let s = 0; s < ne; s++) { let x = 0; for (const w of d) x = mul(x, EXP[s]) ^ w; if (x) return false; } return true; }), data: out };
}
function text(data, v) { const b = []; data.forEach((w) => { for (let i = 7; i >= 0; i--) b.push(w >> i & 1); }); const n = (a, l) => b.slice(a, a + l).reduce((x, y) => x * 2 + y, 0), c = v < 10 ? 8 : 16, len = n(4, c), o = []; if (n(0, 4) !== 4) return null; for (let i = 0; i < len; i++) o.push(n(4 + c + 8 * i, 8)); return Buffer.from(o); }
const AB = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 -:abc';
const make = (n, k) => { let s = ''; for (let i = 0; i < n; i++) s += AB[(i * 7 + k * 3 + (i >> 3)) % AB.length]; return s; };
const digest = (m) => crypto.createHash('sha256').update(m.map((r) => r.join('')).join('\n')).digest('hex').slice(0, 16);
module.exports = [
  { name: 'QR1 the encoder alone: API, capacities at the corner values, no self-test failure', wp: 'WSB-P5', opts: false, run(app, assert) {
    const { Q, errs } = load(); assert.deepStrictEqual(errs, []);
    [['1', 'L', 17], ['1', 'H', 7], ['9', 'M', 180], ['10', 'M', 213], ['40', 'L', 2953], ['40', 'M', 2331], ['40', 'Q', 1663], ['40', 'H', 1273]].forEach(([v, e, n]) => assert.strictEqual(Q.capacity(+v, e), n, v + e));
    assert.strictEqual(Q.capacity(0, 'M'), 0); assert.strictEqual(Q.capacity(41, 'M'), 0);
  } },
  { name: 'QR2 every version and level reads back: format, version, alignment, zero syndromes, the bytes', wp: 'WSB-P5', opts: false, run(app, assert) {
    const { Q } = load(); let n = 0;
    for (const ec of 'LMQH') for (let v = 1; v <= 40; v++) for (const len of [(v > 1 ? Q.capacity(v - 1, ec) : 0) + 1, Q.capacity(v, ec)]) {
      if (v % 4 && len === Q.capacity(v, ec) && ec !== 'M') continue;
      const s = make(len, v), m = Q.encode(s, { ec }), T = v === 1 ? [] : centres(m), at = ec + v + ' ' + len;
      assert.strictEqual(m.version, v, at); assert.strictEqual(m.length, 17 + 4 * v);
      if (ALIGN[v]) ALIGN[v].slice(1).forEach((c) => assert.ok(T.includes(c), at + ' centre ' + c));
      const L = ALIGN[v] || [6].concat(T.filter((c, i) => c > 6)), step = L.slice(2).map((c, i) => c - L[i + 1]); assert.strictEqual(new Set(step).size <= 1, true, at + ' equal spacing ' + L);
      const R = read(m, assert, L); assert.strictEqual(R.ec, ec); assert.strictEqual(R.mask, m.mask);
      // find the split: data words follow from the capacity, so nb * ne is known
      const ecw = R.words.length - Math.ceil((Q.capacity(v, ec) * 8 + 4 + (v < 10 ? 8 : 16)) / 8); let hit = null;
      for (let ne = 7; ne <= 30 && !hit; ne++) if (ecw % ne === 0) { const b = blocks(R.words, ecw / ne, ne); if (b.ok) hit = b; }
      assert.ok(hit, at + ' every block has zero syndromes'); assert.strictEqual(text(hit.data, v).toString('utf8'), s, at); n++;
    }
    assert.ok(n > 200, String(n));
  } },
  { name: 'QR3 text: UTF-8, masks, limits, and the pinned symbols', wp: 'WSB-P5', opts: false, run(app, assert) {
    const { Q } = load(), back = (m, v) => { const R = read(m, assert, v === 1 ? [] : ALIGN[v]); for (let ne = 7; ne <= 30; ne++) for (let nb = 1; nb <= 4; nb++) { const b = blocks(R.words, nb, ne); if (b.ok) { const t = text(b.data, v); if (t) return t.toString('utf8'); } } return null; };
    const u = '2\u215e" \u00e9 \ud83d\ude00'; assert.strictEqual(back(Q.encode(u, { ec: 'M', minVersion: 2 }), 2), u);
    assert.strictEqual(back(Q.encode('a\ud83d', { ec: 'M', minVersion: 2 }), 2), 'a\ufffd');
    for (let k = 0; k < 8; k++) { const m = Q.encode('ASSEMBLY A-001', { ec: 'M', mask: k }); assert.strictEqual(m.mask, k); assert.strictEqual(back(m, 1), 'ASSEMBLY A-001'); }
    assert.strictEqual(Q.encode(make(2954, 1), { ec: 'L' }), null); assert.strictEqual(Q.encode(null), null); assert.strictEqual(Q.encode(12), null); assert.strictEqual(Q.encode('').version, 1);
    assert.strictEqual(Q.encode('x', { ec: 'Z' }).ec, 'M');
    assert.deepStrictEqual([digest(Q.encode('ASSEMBLY A-001 REV A FP DE38907E20DD79D3', { ec: 'M' })), digest(Q.encode(make(300, 300), { ec: 'M' })), digest(Q.encode(make(Q.capacity(40, 'H'), 40), { ec: 'H' }))], PINS);
  } },
  { name: 'QR4 the drawing: dark modules only, the quiet zone, an escaped title', wp: 'WSB-P5', opts: false, run(app, assert) {
    const { Q } = load(), m = Q.encode('A', {}), d = Q.path(m, 4); let dark = 0, sum = 0; m.forEach((r) => r.forEach((x) => { dark += x; }));
    d.replace(/h(\d+)v1/g, (a, b) => { sum += +b; return a; }); assert.strictEqual(sum, dark);
    const s = Q.svg(m, 112, { title: '<b>"' }); assert.ok(s.includes('viewBox="0 0 29 29"') && s.includes('width="112"') && s.includes('&lt;b&gt;&quot;') && !s.includes('<b>')); assert.strictEqual(Q.svg(null, 10), '');
  } }
];
const PINS = ['a3e687e0f9ed4697', '2bea6a4c655e07cb', 'ade3c254f5b7ec24'];
