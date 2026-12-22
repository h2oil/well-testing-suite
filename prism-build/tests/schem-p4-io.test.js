// schem-p4-io.test.js — Well Schematic Builder lane P4: files out and in (WTS_schem_io), docs/WELL-SCHEMATIC-PLAN.md section 10.
//   PI1 the PDF writer: every offset of the cross-reference table points at its object, lengths, page sizes, the title, the picture bytes
//   PI2 the schematic file: a round trip of every sample; every refusal; an invalid model is refused; what was put right in a valid one is in warnings
//   PI3 the workbook: written, read back, numbers equal to the engine in feet and in metres; the picture sheet holds the PNG bytes
//   PI4 CSV: quotes, formula rule, decimal comma, metric headings     PI5 file names     PI6 copying without a clipboard; the clipboard path
'use strict';
const { engines } = require('./_schem-env');
const FILES = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '40-calc-zip.js', '48-calc-wellbore.js', '49-calc-schem-checks.js', '49-calc-schem-cmd.js', '49-calc-schem-draw.js',
  '49-calc-schem-io.js', '49-calc-schem-model.js', '49-calc-schem-sheet.js', '49-calc-schem-sym.js', '49-calc-schem-sym2.js', '49-calc-schem-true.js', '49-calc-xlsx.js'];
const mk = (o) => { const E = engines(Object.assign({ files: FILES }, o || {})); E.ctx.TextEncoder = TextEncoder; E.ctx.TextDecoder = TextDecoder; E.ctx.atob = atob; return E; };
const model = (E, k) => E.S.normalize(E.L.SAMPLES[k].build()).M;
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
module.exports = [
  { name: 'PI1 the PDF writer', wp: 'WSB', opts: false, run(app, assert) {
    const X = mk().win.WTS_schem_io, j1 = new Uint8Array([255, 216, 1, 2, 3, 255, 217]), j2 = new Uint8Array(3000).fill(200);
    const b = Buffer.from(X.pdf([{ jpeg: j1, w: 10, h: 20, wPt: 595.2756, hPt: 841.8898 }, { jpeg: j2, w: 30, h: 40, wPt: 1190.55, hPt: 841.8898 }], { title: 'W\u00f6ll' })), t = b.toString('latin1');
    const at = +/startxref\n(\d+)\n%%EOF\n$/.exec(t)[1], x = /^xref\n0 (\d+)\n/.exec(t.slice(at)); assert.strictEqual(+x[1], 10);
    const tab = t.slice(at + x[0].length); for (let i = 1; i < 10; i++) { const ln = tab.slice(i * 20, i * 20 + 20); assert.ok(/^\d{10} 00000 n \n$/.test(ln)); assert.ok(t.slice(+ln.slice(0, 10)).startsWith(i + ' 0 obj\n'), 'object ' + i); }
    assert.ok(t.includes('/MediaBox[0 0 595.276 841.89]') && t.includes('/MediaBox[0 0 1190.55 841.89]') && t.includes('/Count 2') && t.includes('<FEFF005700F6006C006C>'));
    const s = t.indexOf('/Length 3000>>\nstream\n') + 22; assert.ok(b.slice(s, s + 3000).equals(Buffer.from(j2)) && t.slice(s + 3000).startsWith('\nendstream')); assert.ok(b.includes(Buffer.from(j1)));
    assert.throws(() => X.pdf([]));
  } },
  { name: 'PI2 the schematic file', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk(), X = E.win.WTS_schem_io;
    Object.keys(E.L.SAMPLES).forEach((k) => { const M = model(E, k), r = X.fromFile('\ufeff' + X.toFile(M, { saved: '2026-12-22' })); assert.ok(r.ok, k); assert.strictEqual(JSON.stringify(r.M), JSON.stringify(M)); assert.strictEqual(r.saved, '2026-12-22'); });
    let M = model(E, 'a1'); M = E.S.rev.issue(M, { by: 'x' }).M; assert.strictEqual(X.fromFile(X.toFile(M)).info.revs, 1);
    const file = (p) => JSON.stringify(Object.assign({ format: 'wts-schematic', version: 1, model: M }, p)), code = (t) => { const r = X.fromFile(t); assert.strictEqual(r.ok, false); assert.ok(r.text && r.text.length < 300 && !r.M); return r.code; };
    assert.strictEqual(code(''), 'EMPTY'); assert.strictEqual(code('x{'), 'NOT_JSON'); assert.strictEqual(code('[1]'), 'NOT_SCHEMATIC'); assert.strictEqual(code(file({ format: 'other' })), 'NOT_SCHEMATIC'); assert.strictEqual(code(file({ model: null })), 'NOT_SCHEMATIC');
    assert.strictEqual(code(file({ version: 2 })), 'NEWER'); assert.strictEqual(code(file({ version: 'a' })), 'NOT_SCHEMATIC'); assert.strictEqual(code(file({ model: Object.assign({}, M, { v: 2 }) })), 'NEWER');
    const bad = JSON.parse(JSON.stringify(M)); bad.strings[0].rows[0].len_ft = -4; assert.strictEqual(code(file({ model: bad })), 'INVALID'); assert.ok(!/is used/.test(X.fromFile(file({ model: bad })).text));
    const fat = JSON.parse(JSON.stringify(M)); fat.doc.notes = [new Array(400100).join('x')]; assert.strictEqual(code(file({ model: fat })), 'TOO_BIG');
    M = model(E, 'd4'); assert.deepStrictEqual(Array.from(X.fromFile(X.toFile(M)).warnings), []); const odd = JSON.parse(JSON.stringify(M)), p = odd.perfs[0], t = p.top_ft; p.top_ft = p.bot_ft; p.bot_ft = t; odd.survey.rows.reverse(); odd.formsX = 1; assert.strictEqual(X.fromFile(file({ model: odd })).warnings.length, 3);
  } },
  { name: 'PI3 the workbook, read back', wp: 'WSB', opts: false, async run(app, assert) {
    for (const metric of [false, true]) {
      const E = mk({ metric }), X = E.win.WTS_schem_io, M = model(E, 'd4'), k = metric ? 0.3048 : 1, r = X.workbook(M, E.S.ctxOf(M, {}), { date: '2026-12-22', client: { well: 'W-1' }, picture: { png: PNG, w: 1200, h: 1000 } });
      assert.ok(r.ok, r.text); assert.deepStrictEqual(Array.from(r.warnings), []); assert.deepStrictEqual(Array.from(r.sheets), ['Tally', 'Casing', 'Lines', 'Perforations', 'Formations', 'Checks', 'Information', 'Survey', 'Drawing']);
      const g = await E.win.WTS_xlsx.read(r.bytes); assert.ok(g.ok !== false, JSON.stringify(g.errors)); const sh = g.sheets;
      const H = sh.Tally[0], tb = M.strings.filter((s) => s.role === 'tubing')[0], t = E.S.tally(M, tb.id), top = H.indexOf(metric ? 'Top MD (m)' : 'Top MD (ft)'), len = H.indexOf(metric ? 'Length (m)' : 'Length (ft)'); assert.ok(top > 0 && len > 0, H.join('|'));
      t.forEach((x, i) => { const c = sh.Tally[i + 1]; assert.strictEqual(c[3], x.name); assert.ok(Math.abs(c[top] - x.top * k) < 1e-6 && Math.abs(c[len] - x.len * k) < 1e-6); });
      assert.strictEqual(sh.Casing.length, 1 + M.strings.filter((s) => s.role === 'casing').length + (M.openHole ? 1 : 0)); assert.strictEqual(sh.Survey.length, 1 + M.survey.rows.length); assert.strictEqual(sh.Lines.length, 1 + M.lines.length); assert.ok(JSON.stringify(sh.Information).includes('W-1'));
      if (metric) assert.ok(!/\((ft|in|psi|lb\/ft)\)/.test(JSON.stringify(sh)));
      const iss = E.S.rev.issue(M, {}).M, moved = E.S.op.setRef(iss, { elev_ft: 81 }).M, info = (m) => X.book(m, E.S.ctxOf(m, {}), {}).sheets.filter((s) => s.name === 'Information').map((s) => JSON.stringify(s)).join(''); assert.ok(!/Changes since/.test(info(iss)) && /Changes since/.test(info(moved)), 'the workbook counts the same changes');
      const z = await E.win.WTS_zip.read(r.bytes), pic = z.entries.filter((e) => /media\/.*\.png$/.test(e.name))[0]; assert.ok(pic && Buffer.from(pic.data).equals(Buffer.from(PNG.split(',')[1], 'base64')));
      assert.strictEqual(Buffer.compare(Buffer.from(r.bytes), Buffer.from(X.workbook(M, E.S.ctxOf(M, {}), { date: '2026-12-22', client: { well: 'W-1' }, picture: { png: PNG, w: 1200, h: 1000 } }).bytes)), 0);
    }
  } },
  { name: 'PI4 CSV', wp: 'WSB', opts: false, run(app, assert) {
    const run = (o) => { const E = mk(o); let M = model(E, 'b2'); const s = M.strings.filter((x) => x.role === 'tubing')[0]; M = E.S.op.updateRow(M, s.id, s.rows[1].id, { name: '=1+1, "x"' }).M; return E.win.WTS_schem_io.csv(M, null).split('\r\n'); };
    const a = run({ metric: false, dc: false }); assert.ok(a[0].includes('Length (ft)') && a[2].includes('"\'=1+1, ""x"""')); assert.strictEqual(a[a.length - 1], '');
    const m = run({ metric: true, dc: true }); assert.ok(m[0].split(';').includes('Length (m)') && !/ft|\(in\)/.test(m[0])); assert.strictEqual(m[3].split(';')[11], '61,83'); m.slice(0, -1).forEach((l) => assert.strictEqual(l.replace(/"[^"]*"/g, '').split(';').length, 22));
  } },
  { name: 'PI5 file names', wp: 'WSB', opts: false, run(app, assert) {
    const f = mk().win.WTS_schem_io.fileName; assert.strictEqual(f('sheets', '.pdf', { well: 'Example well A-1', rev: 'B' }), 'Example-well-A-1_Rev-B_sheets.pdf'); assert.strictEqual(f('sheet', '.png', { well: '../\u00c4 b/', n: 2 }), 'A-b_sheet-2.png'); assert.strictEqual(f('tally', '.csv', { well: '\u6f22' }), 'Well_tally.csv');
  } },
  { name: 'PI6 copying a picture', wp: 'WSB', opts: false, async run(app, assert) {
    const E = mk(), X = E.win.WTS_schem_io; let r = await X.copyPicture(() => Promise.resolve('b')); assert.ok(!r.ok && /PNG/.test(r.text));
    const got = []; E.ctx.ClipboardItem = function (x) { this.x = x; }; E.ctx.navigator = { clipboard: { write: (l) => { got.push(l); return Promise.resolve(); } } }; r = await X.copyPicture(() => Promise.resolve('b')); assert.ok(r.ok); assert.strictEqual(await got[0][0].x['image/png'], 'b');
    E.ctx.navigator.clipboard.write = () => Promise.reject(new Error('x')); r = await X.copyPicture(() => Promise.resolve('b')); assert.strictEqual(r.ok, false);
  } },
];
