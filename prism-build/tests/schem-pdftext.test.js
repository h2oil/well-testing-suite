// schem-pdftext.test.js — Well Schematic Builder, release 6.1: the words of the sheet as invisible text in the PDF (WTS_schem_io.textRuns, pdf), docs/V61-PLAN.md
// section 11, 5.2. The PDF is read back here with a small reader of its own: cross-reference table, page objects, content, the tables back to the characters.
//   PX1 every example: the table of objects is right; the words of the PDF are the words of the sheets; every row of the tally once; code and name with a space;
//       every baseline on the page, where the sheet has it; the same input gives the same bytes
//   PX2 fail closed: no text = the bytes of release 6.0 (hash), one bad page = the picture alone, the other page keeps its text; a picture that cannot be read throws
//   PX3 brackets, backslash, more than 300 different characters, characters of two halves, other scripts
//   PX4 the walk: nested pictures, windows, transforms, anchors, titles and definitions left out, by hand
//   PX5 the page: the PDF it saves carries the words; when they cannot be read it is saved all the same
'use strict';
const crypto = require('crypto');
const { engines, plain } = require('./_schem-env.js');
const FILES = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '40-calc-zip.js', '48-calc-wellbore.js', '49-calc-schem-checks.js', '49-calc-schem-cmd.js', '49-calc-schem-draw.js',
  '49-calc-schem-io.js', '49-calc-schem-model.js', '49-calc-schem-sheet.js', '49-calc-schem-sym.js', '49-calc-schem-sym2.js', '49-calc-schem-true.js', '49-calc-xlsx.js'];
const mk = () => engines({ files: FILES });
const JPG = new Uint8Array([255, 216, 1, 2, 3, 255, 217]);
const pages = (X, R) => R.sheets.map((s) => ({ jpeg: JPG, w: 10, h: 20, wPt: s.w_mm * 72 / 25.4, hPt: s.h_mm * 72 / 25.4, text: X.textRuns(s.svg) }));

// a small reader: → {pages:[{w, h, words:[{s, x, y, fs, tz}]}]}; every offset is checked on the way
function read(bytes, assert) {
  const t = Buffer.from(bytes).toString('latin1'), at = +/startxref\n(\d+)\n%%EOF\n$/.exec(t)[1], x = /^xref\n0 (\d+)\n/.exec(t.slice(at)), n = +x[1], tab = t.slice(at + x[0].length), obj = {};
  assert.ok(tab.slice(0, 20) === '0000000000 65535 f \n' && t.includes('/Size ' + n + '/Root 1 0 R'));
  for (let i = 1; i < n; i++) { const ln = tab.slice(i * 20, i * 20 + 20); assert.ok(/^\d{10} 00000 n \n$/.test(ln), 'entry ' + i); const a = +ln.slice(0, 10), head = i + ' 0 obj\n'; assert.ok(t.startsWith(head, a), 'object ' + i); const L = /^<<[\s\S]*?\/Length (\d+)>>\nstream\n/.exec(t.slice(a + head.length, a + head.length + 600)); let b;
    if (L) { const p = a + head.length + L[0].length; b = { dict: L[0], data: t.slice(p, p + +L[1]) }; assert.ok(t.startsWith('\nendstream\nendobj\n', p + +L[1]), 'length ' + i); } else b = { dict: t.slice(a + head.length, t.indexOf('\nendobj\n', a)) }; obj[i] = b; }
  assert.strictEqual(tab.slice(n * 20, n * 20 + 7), 'trailer');
  const table = (id) => { const f = obj[id].dict, m = {}; assert.ok(/\/BaseFont\/Helvetica\//.test(f)); const c = obj[+/ToUnicode (\d+)/.exec(f)[1]].data, W = /\/Widths\[([^\]]*)\]/.exec(f)[1].split(' '), last = +/LastChar (\d+)/.exec(f)[1]; assert.strictEqual(W.length, last - 31); assert.ok(last <= 251 && obj[+/Encoding (\d+)/.exec(f)[1]].dict.includes('/Differences[32 ') && obj[+/FontDescriptor (\d+)/.exec(f)[1]].dict.includes('/FontDescriptor'));
    c.split('beginbfchar\n').slice(1).forEach((q) => { const l = q.split('\nendbfchar')[0].split('\n'); assert.ok(l.length <= 100); l.forEach((e) => { const k = /^<(..)> <([0-9A-F]+)>$/.exec(e); m[parseInt(k[1], 16)] = k[2].match(/.{4}/g).map((h) => String.fromCharCode(parseInt(h, 16))).join(''); }); }); assert.strictEqual(Object.keys(m).length, last - 31); return m; };
  return Array.from(/\/Kids\[([^\]]*)\]/.exec(obj[2].dict)[1].matchAll(/(\d+) 0 R/g)).map((k) => { const p = obj[+k[1]].dict, box = /MediaBox\[0 0 ([\d.]+) ([\d.]+)\]/.exec(p), F = {}; Array.from((/\/Font<<(.*?)>>/.exec(p) || ['', ''])[1].matchAll(/\/(T\d+) (\d+) 0 R/g)).forEach((f) => { F[f[1]] = table(+f[2]); });
    const c = obj[+/Contents (\d+)/.exec(p)[1]].data, words = []; assert.ok(/^q [\d.]+ 0 0 [\d.]+ 0 0 cm \/P Do Q/.test(c), 'the picture first'); if (c.includes('BT')) assert.ok(/Do Q\nq BT 3 Tr\n[\s\S]*ET Q$/.test(c), 'invisible');
    c.split('\n').forEach((l) => { const m = /^(\S+) (\S+) (\S+) (\S+) (\S+) (\S+) Tm (\S+) Tz (.*)$/.exec(l); if (!m) return; let s = '', fs = 0; Array.from(m[8].matchAll(/\/(T\d+) (\S+) Tf <([0-9a-f]+)> Tj/g)).forEach((q) => { fs = +q[2]; q[3].match(/../g).forEach((h) => { const ch = F[q[1]][parseInt(h, 16)]; assert.ok(ch !== undefined, 'a code without a character'); s += ch; }); }); words.push({ s, x: +m[5], y: +m[6], a: +m[1], fs, tz: +m[7] }); });
    return { w: +box[1], h: +box[2], words, raw: c }; });
}
const un = (s) => s.replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
// the words of a sheet, found another way: titles out, each text element, a code and its name with a space
const seen = (svg) => (svg.replace(/<title>[\s\S]*?<\/title>/g, '').match(/<text\b[^>]*>[\s\S]*?<\/text>/g) || []).map((t) => un(t.replace(/<tspan dx="[^"]*">/g, ' ').replace(/<[^>]*>/g, '')).replace(/\s+/g, ' ').trim()).filter(Boolean);

module.exports = [
  { name: 'PX1 every example: the words of the PDF are the words of the sheets', wp: 'WSB-PDF', opts: false, run(app, assert) {
    const E = mk(), X = E.win.WTS_schem_io, S = E.S; assert.deepStrictEqual(E.logs, []);
    Object.keys(E.L.SAMPLES).forEach((k) => [{ views: 'both' }, { paper: 'A3', land: true, views: 'simple' }].forEach((o) => {
      const M = S.normalize(E.L.SAMPLES[k].build()).M, R = E.win.WTS_schem_sheet.build(M, S.ctxOf(M, {}), Object.assign({ date: '2026-12-22' }, o)), P = pages(X, R), b = X.pdf(P, { title: 'x' }), D = read(b, assert), what = k + ' ' + o.views; assert.strictEqual(D.length, R.N);
      D.forEach((p, i) => {
        const svg = R.sheets[i].svg, a = p.words.map((w) => w.s).sort(), want = seen(svg).sort(), cut = / part \d+ of \d+/.test(want.join('|'));
        if (!cut) assert.deepStrictEqual(a, want, what + ' sheet ' + (i + 1)); else { const c = {}; want.forEach((s) => { c[s] = (c[s] || 0) + 1; }); a.forEach((s) => { assert.ok(c[s]-- > 0, what + ': ' + s); }); assert.ok(a.length < want.length); }
        p.words.forEach((w) => { assert.ok(w.x >= 0 && w.x < p.w && w.y > 0 && w.y < p.h, what + ' off the page: ' + JSON.stringify(w)); assert.ok(w.tz > 60 && w.tz < 160, w.s + ' ' + w.tz); });
        // where the sheet has it: a text of the sheet itself, by its own x and y
        const t = Array.from(svg.matchAll(/<text x="([\d.]+)" y="([\d.]+)" font-size="([\d.]+)" fill="[^"]*"( font-weight="700")? data-w="[^"]*">([^<]*)<\/text>/g))[3], z = p.w / R.sheets[i].w; assert.ok(p.words.some((w) => w.s === un(t[5]) && Math.abs(w.x - t[1] * z) < 0.02 && Math.abs(w.y - (p.h - t[2] * p.h / R.sheets[i].h)) < 0.02 && w.fs === +t[3]), what + ': ' + t[5]);
      });
      // every row of the tally is there once: its number and its name on one line, in reading order
      const lines = []; D.forEach((p) => { const by = {}; p.words.forEach((w) => { (by[w.y.toFixed(1)] = by[w.y.toFixed(1)] || []).push(w.s); }); Object.keys(by).forEach((y) => lines.push(by[y])); });
      const all = D.map((p) => p.words.map((w) => w.s)).reduce((x, y) => x.concat(y), []); const rows = []; M.strings.filter((s) => s.role === 'tubing').forEach((s) => S.tally(M, s.id, { joints: false }).forEach((r) => rows.push([String(r.n), E.F.fmt(r.top, 2, 2), E.F.fmt(r.bot, 2, 2), E.F.fmt(r.len, 2, 2)])));
      // (the two strings of a dual well can hold the same row)
      rows.forEach((need) => assert.strictEqual(lines.filter((l) => need.every((x) => l.some((w) => w === x || w === '\u2248 ' + x))).length, rows.filter((q) => q.join() === need.join()).length, what + ' row ' + need));
      const g = R.sheets.map((s) => (s.svg.match(/data-block="tally-[^"]*"[\s\S]*?<\/g>/g) || []).join('')).join(''), inTally = seen(g); inTally.forEach((s) => assert.ok(all.includes(s), s));
      const codes = S.codes(M), row = M.strings.filter((s) => s.role === 'tubing')[0].rows.find((r) => codes[r.id] && !S.kindInfo(r.kind, 'tubing').pipe); if (o.views === 'simple') assert.ok(all.some((s) => s.indexOf(codes[row.id] + ' ') === 0), what + ': a code, a space and the name: ' + codes[row.id]);
      assert.strictEqual(Buffer.compare(Buffer.from(b), Buffer.from(X.pdf(pages(X, R), { title: 'x' }))), 0, 'the same input, the same bytes');
    }));
  } },
  { name: 'PX2 fail closed', wp: 'WSB-PDF', opts: false, run(app, assert) {
    const E = mk(), X = E.win.WTS_schem_io, M = E.S.normalize(E.L.SAMPLES.a1.build()).M, R = E.win.WTS_schem_sheet.build(M, null, { date: '2026-12-22' }), P = pages(X, R), bare = P.map((p) => { const q = Object.assign({}, p); delete q.text; return q; }); P.push(Object.assign({}, P[0])); bare.push(Object.assign({}, bare[0]));
    const buf = (p) => Buffer.from(X.pdf(p, { title: 'W\u00f6ll' })), sha = (b) => crypto.createHash('sha256').update(b).digest('hex');
    const old = [{ jpeg: JPG, w: 10, h: 20, wPt: 595.2756, hPt: 841.8898 }, { jpeg: new Uint8Array(3000).fill(200), w: 30, h: 40, wPt: 1190.55, hPt: 841.8898 }]; assert.strictEqual(sha(buf(old)), 'a67513f47b08b42fe3b8568d8c9321bf87aea9b8ffb9cf4b558bac58cb740a93', 'without text: the file of release 6.0');
    [null, undefined, {}, { w: 5, h: 5, runs: [] }, 'x', { w: 0, h: 5, runs: P[0].text.runs }].forEach((t) => assert.strictEqual(Buffer.compare(buf(bare.map((p) => Object.assign({ text: t }, p))), buf(bare)), 0));
    const spoil = [(r) => { r.m = [1, 0, 0, 1, NaN, 0]; }, (r) => { r.fs = Infinity; }, (r) => { r.w = NaN; }, (r) => { r.s = ''; }, (r) => { r.m = null; }, (r) => { r.fs = 0; }];
    spoil.forEach((f, i) => { const Q = P.map((p) => Object.assign({}, p, { text: plain(p.text) })); f(Q[0].text.runs[3]); Q[0].text.runs[0].s = '\u4e95 only on the bad page'; const D = read(buf(Q), assert), B = read(buf(bare), assert); assert.strictEqual(D[0].raw, B[0].raw, 'the page ' + i + ' as the picture alone'); assert.strictEqual(D[0].words.length, 0); assert.ok(D[1].words.length > 20, 'the other page keeps its text'); assert.ok(!buf(Q).toString('latin1').includes('4E95'), 'nothing of the bad page is left'); });
    ['', '<svg', '<svg width="5" height="5" viewBox="0 0 5 5"><text x="1" y="1">a</text>', '<svg width="5" height="5" viewBox="0 0 5 5"><g transform="skewX(3)"><text>a</text></g></svg>', null].forEach((s) => assert.throws(() => X.textRuns(s), undefined, String(s)));
  } },
  { name: 'PX3 brackets, backslash, many characters, other scripts', wp: 'WSB-PDF', opts: false, run(app, assert) {
    const E = mk(), X = E.win.WTS_schem_io, svg = (l) => '<svg width="800" height="600" viewBox="0 0 800 600" font-size="10">' + l.map((s, i) => '<text x="10" y="' + (20 + i) + '">' + s.replace(/&/g, '&amp;').replace(/</g, '&lt;') + '</text>').join('') + '</svg>';
    const many = []; for (let i = 0; i < 900; i++) many.push(String.fromCharCode(0x4e00 + i)); const L = ['a (b) \\ c ) ( \\(', '5 < 6 & 7 > 3 "q"', '\u0628\u0626\u0631 \u4e95 \ud83d\ude00\ud83d\ude01', '\u2248 1,234.50 m\u00b3 \u2014 9-5/8"', '&lt;b&gt;'].concat(Array.from({ length: 30 }, (x, i) => many.slice(i * 30, i * 30 + 30).join('')));
    const b = X.pdf([{ jpeg: JPG, w: 10, h: 20, wPt: 600, hPt: 450, text: X.textRuns(svg(L)) }], {}), D = read(b, assert); L[2] = '\u0631\u0626\u0628 \u4e95 \ud83d\ude00\ud83d\ude01';      // right to left letters stand as they are seen: a reader turns them back
    assert.deepStrictEqual(D[0].words.map((w) => w.s), L); assert.ok(/\/T4 /.test(D[0].raw), 'more than one font');
  } },
  { name: 'PX4 the walk through the sheet, by hand', wp: 'WSB-PDF', opts: false, run(app, assert) {
    const E = mk(), X = E.win.WTS_schem_io, W = E.win.WTS_schem_sheet.textW, r = X.textRuns('<svg width="400" height="300" viewBox="0 0 400 300"><title>no</title><defs><g><text x="1" y="1">no</text></g></defs><text x="100" y="50" font-size="10" text-anchor="end">End</text>' +
      '<svg x="50" y="60" width="200" height="100" viewBox="0 100 100 50" font-size="8"><g transform="translate(10,5)"><text x="10" y="110">In</text><text x="10" y="90">Above</text><text x="10" y="150">Below</text></g><text x="20" y="120" font-weight="700"><title>no</title><tspan>LN1</tspan><tspan dx="5">Nipple</tspan></text><text x="150" y="120">Beside</text></svg>' +
      '<g transform="rotate(-90 20 200)"><text x="20" y="200" font-size="12" text-anchor="middle">TVD</text></g><text x="5" y="9" font-size="9"><tspan x="6" y="10">one</tspan><tspan x="6" dy="11">two</tspan></text></svg>');
    assert.deepStrictEqual([r.w, r.h], [400, 300]); assert.deepStrictEqual(plain(r.runs).map((x) => x.s), ['End', 'In', 'LN1 Nipple', 'TVD', 'one', 'two']);
    const near = (a, b, t) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, t + ' ' + a)), R = plain(r.runs); near(R[0].m, [1, 0, 0, 1, 100 - W('End', 10, false), 50], 'end'); near(R[1].m, [2, 0, 0, 2, 50 + 2 * 20, 60 + 2 * 15], 'nested ×2'); assert.strictEqual(R[1].fs, 8); near(R[2].m, [2, 0, 0, 2, 90, 100], 'bold'); assert.strictEqual(R[2].w, W('LN1 Nipple', 8, true));
    near(R[3].m, [0, -1, 1, 0, 20, 200 + W('TVD', 12, false) / 2], 'turned'); near(R[4].m, [1, 0, 0, 1, 6, 10], 'tspan'); near(R[5].m, [1, 0, 0, 1, 6, 21], 'next line');
  } },
  { name: 'PX5 the page saves the PDF with its words, or without them', wp: 'WSB-PDF', async run(app, assert) {
    app.win.WTS_nav('schematic'); app.flush(300); const W = app.win, p = W.WTS_schem_page, SH = W.WTS_schem_sheet, X = W.WTS_schem_io, got = [], pdf = X.pdf, keep = SH.raster, words = X.textRuns; p.load(W.WTS_schem_lib.SAMPLES.a1.build(), 't'); p.view('sheet');
    const save = async () => { const n = app.downloads.length; got.length = 0; assert.strictEqual(W.WTS_schem_ext.sheet.exportAs('pdf', p.api()), true); for (let i = 0; i < 12; i++) await app.flushAsync(100); assert.strictEqual(app.downloads.length, n + 1, app.win.document.querySelector('#wsb_msg').textContent); return got[0]; };
    try {
      SH.raster = () => Promise.resolve({ blob: { arrayBuffer: () => Promise.resolve(JPG.buffer.slice(0)) }, w: 10, h: 20 }); X.pdf = function (P, o) { const b = pdf(P, o); got.push(read(b, assert)); return b; };
      const a = await save(); assert.ok(a.every((q) => q.words.length > 20) && a.some((q) => q.words.some((w) => w.s === 'PP1 Production packer')));
      X.textRuns = () => { throw new Error('x'); }; const b = await save(); assert.strictEqual(b.length, a.length); assert.ok(b.every((q) => q.words.length === 0), 'the picture alone');
    } finally { SH.raster = keep; X.pdf = pdf; X.textRuns = words; }
  } },
];
