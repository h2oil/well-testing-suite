// schem-p4-sheet.test.js — Well Schematic Builder lane P4: the drawing sheet engine (WTS_schem_sheet), docs/WELL-SCHEMATIC-PLAN.md section 10.
//   PS1 every sample on every paper: valid pages, exact sizes, ids unique over the whole document, no NaN, text never below the minimum size
//   PS2 the same input gives the same strings; the model is not changed (a frozen model is taken)
//   PS3 Simple, True and both; the default follows the view of the model; each figure has its own id prefix
//   PS4 parts switch their table off; every row of the tally is on the sheets exactly once
//   PS5 a well too tall for a sheet is cut at row boundaries: the pieces cover the drawing and name the depth of the cut
//   PS6 Metric: no imperial unit on any sheet
//   PS7 title block, revision block with the pending mark, hostile text escaped, only a picture address as the logo
//   PS8 notes and open checks: none open, dismissed ones counted, the placeholder caution, the survey note
//   PS9 refusals, the print document
//   PS10 what changed since a revision: none right after an issue and after bringing it back; every group that is on the drawing; not paper or view
//   PS11 a name with half a character pair, U+FFFE or a control character: every sheet stays valid XML; an ordinary emoji is kept
//   PS12 a break mark on the ruler for every shortened run too low for the drawing's own mark, the number of sheets unchanged
'use strict';
const { engines, freeze } = require('./_schem-env');
const FILES = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '40-calc-zip.js', '48-calc-wellbore.js', '49-calc-schem-checks.js', '49-calc-schem-cmd.js', '49-calc-schem-draw.js',
  '49-calc-schem-io.js', '49-calc-schem-model.js', '49-calc-schem-sheet.js', '49-calc-schem-sym.js', '49-calc-schem-sym2.js', '49-calc-schem-true.js', '49-calc-xlsx.js'];
const mk = (o) => engines(Object.assign({ files: FILES }, o || {}));
const model = (E, k) => E.S.normalize(E.L.SAMPLES[k].build()).M;
const run = (E, M, o) => E.win.WTS_schem_sheet.build(M, E.S.ctxOf(M, {}), Object.assign({ date: '2026-12-22' }, o || {}));
const all = (r) => r.sheets.map((s) => s.svg).join('');
const words = (r) => all(r).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ');
module.exports = [
  { name: 'PS1 every sample on every paper: sizes, unique ids, no NaN, minimum type size', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk(), P = { A4: [210, 297], A3: [297, 420], Letter: [215.9, 279.4], Tabloid: [279.4, 431.8] };
    assert.deepStrictEqual(E.logs, []);
    Object.keys(E.L.SAMPLES).forEach((k) => { const M = model(E, k); Object.keys(P).forEach((paper) => [false, true].forEach((land) => {
      const r = run(E, M, { paper, land, views: 'both' }), what = [k, paper, land].join(' ');
      assert.ok(r.ok && r.N === r.sheets.length && r.N >= 1, what);
      r.sheets.forEach((s) => { assert.strictEqual(s.w_mm, P[paper][land ? 1 : 0]); assert.strictEqual(s.h_mm, P[paper][land ? 0 : 1]); assert.strictEqual(s.w, Math.round(s.w_mm * 96 / 25.4)); assert.ok(s.svg.includes('>' + s.n + ' of ' + r.N + '<'), what + ' sheet number'); });
      const t = all(r), ids = t.match(/\sid="[^"]*"/g) || [];
      assert.strictEqual(new Set(ids).size, ids.length, what + ': an id is used twice');
      assert.ok(!/NaN|undefined|Infinity|\[object/.test(t), what);
      (t.match(/url\(#([^)]+)\)/g) || []).forEach((u) => assert.ok(t.includes('id="' + u.slice(5, -1) + '"'), what + ' ' + u));
      (t.match(/font-size="[\d.]+"/g) || []).forEach((f) => assert.ok(parseFloat(f.slice(11)) >= 8, what + ' ' + f));
    })); });
  } },
  { name: 'PS2 deterministic; the model is not changed', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk(), M = freeze(model(E, 'd4')), a = run(E, M, { views: 'both' }), b = run(E, M, { views: 'both' });
    assert.strictEqual(all(a), all(b));
    assert.notStrictEqual(all(run(E, M, { views: 'both', uid: 'other-' })), all(a));
  } },
  { name: 'PS3 Simple, True, both; the default follows the model; figure id prefixes', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk(), M = model(E, 'd4'), cap = (r) => [/>Schematic</.test(all(r)), />Along the well path</.test(all(r))];
    assert.deepStrictEqual(cap(run(E, M)), [true, false]); assert.strictEqual(run(E, M).views, 'simple');
    assert.deepStrictEqual(cap(run(E, E.S.op.setView(M, { mode: 'true' }).M)), [false, true]);
    assert.deepStrictEqual(cap(run(E, M, { views: 'true' })), [false, true]);
    ['A4', 'A3'].forEach((paper) => { const r = run(E, M, { views: 'both', paper }); assert.deepStrictEqual(cap(r), [true, true]);
      const pre = new Set((all(r).match(/\sid="wsbs-f\d+-/g) || [])); assert.ok(pre.size >= 2, paper); assert.ok(!all(r).includes('probe-'), 'a trial drawing was left on the sheet'); });
    assert.strictEqual(run(E, M, { views: 'both', paper: 'A3' }).sheets.filter((s) => s.kind === 'drawing').length, 1, 'side by side on a wide sheet');
    assert.strictEqual(run(E, M, { views: 'both' }).sheets.filter((s) => s.kind === 'drawing').length, 2);
  } },
  { name: 'PS4 parts; every tally row exactly once', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk(), M = model(E, 'g7'), S = E.S, tb = M.strings.filter((s) => s.role === 'tubing')[0], t0 = S.tally(M, tb.id);
    [['A4', false], ['A4', true], ['A3', true]].forEach(([paper, land]) => { const t = all(run(E, M, { paper, land })), g = (t.match(new RegExp('data-block="tally-' + tb.id + '">[\\s\\S]*?</g>', 'g')) || []).join('');
      t0.forEach((r) => assert.strictEqual(g.split('>' + r.n + '</text>').length - 1, 1, paper + ' row ' + r.n)); });
    const T = { rows: 'String tally', casing: 'Casing programme', lines: 'Lines and cables', rock: 'Formations', notes: 'Notes', checks: 'Open checks' };
    Object.keys(T).forEach((k) => { assert.ok(all(run(E, M)).includes('>' + T[k]), k); const r = run(E, S.op.setSheet(M, { parts: { [k]: false } }).M); assert.ok(!all(r).includes('>' + T[k]), k + ' off'); });
    const d = model(E, 'd4'); assert.ok(all(run(E, d)).includes('>Survey (minimum curvature)')); assert.ok(!all(run(E, d, { survey: false })).includes('>Survey (minimum curvature)'));
  } },
  { name: 'PS5 a tall well is cut at row boundaries', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk(); let M = model(E, 'g7'); const sid = M.strings.filter((s) => s.role === 'tubing')[0].id;
    for (let i = 0; i < 110; i++) { const r = E.S.op.placeAt(M, sid, { kind: 'nipple', len_ft: 3 }, 600 + i * 70, { mode: 'fit' }); if (r.ok) M = r.M; }
    const r = run(E, M), draw = r.sheets.filter((s) => />Schematic, part/.test(s.svg)); assert.ok(draw.length >= 2);
    const win = draw.map((s) => { const m = /<svg[^>]*aria-label="Well schematic of[^>]*viewBox="0 ([\d.]+) [\d.]+ ([\d.]+)"/.exec(s.svg); return [+m[1], +m[2]]; });
    assert.strictEqual(win[0][0], 0); for (let i = 1; i < win.length; i++) assert.ok(win[i][0] < win[i - 1][0] + win[i - 1][1], 'the pieces overlap');
    const rows = E.S.depths(M).byString[sid].rows, c = /to ([\d,.]+) ft \(continued/.exec(draw[0].svg)[1].replace(/,/g, '');
    const every = [].concat(...Object.values(E.S.depths(M).byString).map((s) => s.rows)); assert.ok(rows.length && every.some((x) => Math.abs(x.bot - c) < 0.006 || Math.abs(x.top - c) < 0.006), 'cut at ' + c);
  } },
  { name: 'PS6 Metric: no imperial unit on a sheet', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk({ metric: true });
    Object.keys(E.L.SAMPLES).forEach((k) => { const w = words(run(E, model(E, k), { views: 'both' })); const bad = /.{0,30}(?:\b(?:ft|psi|psig|bbl|lb|ppf|lbf)\b|\d in\b|\(in\)).{0,10}/.exec(w); assert.ok(!bad, k + ': ' + (bad && bad[0])); assert.ok(/\(m\)/.test(w)); });
  } },
  { name: 'PS7 title block, revisions with the pending mark, escaping, logo', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk(), S = E.S; let M = model(E, 'a1');
    assert.ok(words(run(E, M)).includes('No revision has been issued'));
    M = S.op.setDoc(M, { no: '<b>1</b>', by: 'A & B', notes: ['"><script>x'] }).M;
    M = S.rev.issue(M, { status: 'Approved', desc: 'First issue', by: 'AB', date: '2026-11-01' }).M;
    let r = run(E, M, { client: { well: 'W"<x>', field: '</svg>', logo: 'data:image/png;base64,iVBORw0KGgo=' } }), w = words(r);
    assert.ok(w.includes('Approved: First issue') && w.includes('2026-11-01') && !w.includes('Pending'));
    assert.ok(!/<b>|<script|<\/svg>[^<]*<\/text>/.test(all(r)) && all(r).includes('&lt;b&gt;1&lt;/b&gt;') && all(r).includes('W&quot;&lt;x&gt;'));
    assert.ok(all(r).includes('href="data:image/png;base64,iVBORw0KGgo="'));
    assert.ok(!/<image/.test(all(run(E, M, { client: { logo: 'data:image/svg+xml;base64,AAAA' } }))) && !/<image/.test(all(run(E, M, { client: { logo: '" onload="x' } }))));
    const sid = M.strings.filter((s) => s.role === 'tubing')[0].id, M2 = S.op.placeAt(M, sid, { kind: 'nipple', len_ft: 2 }, 5000).M; r = run(E, M2); w = words(r);
    assert.ok(w.includes('B?') && /Pending: \d+ changes? since/.test(w) && r.rev === 'A + changes' && r.date === '2026-12-22', w.slice(0, 200));
  } },
  { name: 'PS8 notes and checks', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk(), S = E.S; let M = model(E, 'a1'); let w = words(run(E, M));
    assert.ok(/Open checks: none\./.test(w) && /tool lengths are placeholders/.test(w) && /No survey is entered/.test(w) && /not a design check/.test(w));
    const tb = M.strings.filter((s) => s.role === 'tubing')[0], bad = S.op.setBottom(M, tb.id, 12000); M = bad.M;
    const open = S.checks(M, S.ctxOf(M, {})).filter((c) => c.sev !== 'note'); assert.ok(open.length); w = words(run(E, M)); assert.ok(!/Open checks: none\./.test(w));
    open.forEach((c) => { M = S.ignoreCheck(M, c.key, true).M; }); w = words(run(E, M)); assert.ok(/Open checks: none\./.test(w) && /dismissed by the user/.test(w));
    assert.ok(/minimum curvature from 10 survey stations/.test(words(run(E, model(E, 'd4')))));
  } },
  { name: 'PS9 refusals; the print document', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk(), X = E.win.WTS_schem_sheet; assert.strictEqual(run(E, E.S.blank()).ok, false); assert.strictEqual(X.build(null).ok, false); assert.strictEqual(X.print({ ok: false }), '');
    const h = X.print(run(E, model(E, 'a1'), { paper: 'Tabloid', land: true }), 'A <b>'); assert.ok(h.includes('@page{size:431.8mm 279.4mm;margin:0}') && h.includes('<title>A &lt;b&gt;</title>') && !/<script/i.test(h));
  } },
  { name: 'PS10 what changed since the last revision', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk(), S = E.S, X = E.win.WTS_schem_sheet, op = S.op;
    assert.strictEqual(X.changes(model(E, 'd4')).since, null);
    Object.keys(E.L.SAMPLES).forEach((k) => {
      const M = freeze(S.rev.issue(model(E, k), { date: '2026-11-01' }).M); assert.strictEqual(X.changes(M).n, 0, k + ' right after the issue'); assert.strictEqual(X.changes(JSON.parse(JSON.stringify(M))).n, 0, k + ' read back');
      const T = { ref: op.setRef(M, { elev_ft: 81 }), ref2: op.setRef(M, { datum: M.ref.datum === 'MSL' ? 'RKB' : 'MSL' }), hole: op.setOpenHole(M, { dia_in: 8.5, td_ft: 19000 }), mark: op.addMark(M, { name: 'X', md_ft: 4999 }), surface: op.setSurface(M, { kind: 'bop', size: '13-5/8' }),
        doc: op.setDoc(M, { notes: ['new'] }), doc2: op.setDoc(M, { status: 'Approved' }), doc3: op.setDoc(M, { chk: 'QQ' }), ignore: S.ignoreCheck(M, 'ZZ|r1', true) };
      Object.keys(T).forEach((t) => { if (t === 'ignore' && JSON.stringify(T[t].M.ignore) === JSON.stringify(M.ignore)) return; assert.ok(T[t].ok !== false, k + ' ' + t); const c = X.changes(T[t].M); assert.ok(c.items.some((i) => i.type === t.replace(/\d/, '')), k + ' ' + t); assert.strictEqual(new Set(c.items.map((i) => i.type + i.id)).size, c.n); });
      assert.strictEqual(X.changes(S.rev.restore(T.ref.M, 'A').M).n, 0, k + ' brought back');
      assert.strictEqual(X.changes(op.setSheet(op.setView(M, { mode: 'true' }).M, { paper: 'A3' }).M).n, 0, k + ' paper and view');
    });
    const M = S.rev.issue(model(E, 'd4'), { date: '2026-11-01' }).M, r = run(E, op.setRef(M, { elev_ft: 81 }).M); assert.ok(r.rev === 'A + changes' && r.date === '2026-12-22' && /Pending: 1 change since revision A/.test(words(r))); assert.strictEqual(run(E, M).rev, 'A');
  } },
  { name: 'PS11 characters XML does not allow', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk(), S = E.S, bad = (t) => /[\ud800-\udbff](?![\udc00-\udfff])|[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/.test(t) || /(?:^|[^\ud800-\udbff])[\udc00-\udfff]/.test(t); let M = model(E, 'd4'); const s = M.strings.filter((x) => x.role === 'tubing')[0];
    ['Nipple ' + '\ud83d\ude00'.repeat(60), 'Nip \ufffe x', 'Half \ude00 x'].forEach((nm) => { const N = S.op.setDoc(S.op.updateRow(M, s.id, s.rows[0].id, { name: nm }).M, { title: 'Rig \ud83d\ude00' }).M, r = run(E, N, { views: 'both' }); assert.ok(!bad(all(r)), nm.slice(0, 6)); assert.doesNotThrow(() => encodeURIComponent(all(r))); assert.ok(all(r).includes('Rig \ud83d\ude00')); assert.ok(!bad(E.win.WTS_schem_sheet.print(r, 'x'))); });
  } },
  { name: 'PS12 break marks on a busy well', wp: 'WSB', opts: false, run(app, assert) {
    const E = mk(); Object.keys(E.L.SAMPLES).forEach((k) => ['A4', 'A3'].forEach((paper) => { const M = model(E, k), t = all(run(E, M, { paper, land: paper === 'A3', views: 'simple' })); if (/runs shortened|\(breaks\)/.test(t)) assert.ok(/data-break="(?:1|ruler)"/.test(t), k + ' ' + paper); }));
    const M = model(E, 'd4'), D = E.win.WTS_schem_draw, o = { theme: 'paper', width: 700, height: 830, zoom: 1, sel: [] }, r = D.svg(M, E.S.ctxOf(M, {}), o), s = E.win.WTS_schem_sheet.rulerBreaks(r, M, E.S.ctxOf(M, {}), o), low = r.map.breaks.filter((b) => b.short && b.y1 - b.y0 < 14);
    const n = (s.match(/stroke="#ffffff" stroke-width="3.4"/g) || []).length; assert.ok(low.length && n > 3 && n <= low.length); assert.ok(s.endsWith('</g></svg>'));
  } },
];
