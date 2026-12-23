// A string inside the tubing: the findings of the third review (docs/WELL-SCHEMATIC-PLAN.md section 19.16 V), engine, page and drawings. The typed lines are in
// schem-inner-words.test.js, the two released engines in schem-inner-wp2.test.js (INW7, INW8). Base models tests/_schem-inner.js.
//
//   INV1  a hang-off that is unset, and a latch or seal with nothing to land in, hold and seal nothing: the hand-off asks, the check and the report say it; the
//         row goes on being the one the string hangs by; IN8 (landed) and I-9 (set) stay sealed
//   INV2  the hang-off never goes into the body of a valve: engine, drop, Change dialog, tally and "move to a depth" refuse with one text and change nothing; a
//         string that already stands there is said by a check and can be moved out; metres round down the hole
//   INV3  a longer string never runs into another string in the same tubing (setEnd, setBottom); shorter and up to the other one is allowed
//   INV4  INNER_VALVE is never cut, for every valve, with and without a barrier
//   INV6  the report has the reasons and the screening sentence of the block of a string inside (IN1, IN4, I-9), and no value too long for two columns
//   INV7  drawing sheet: with a string inside, no label passes its drawing, none is cut, no text is under 8 px, on every paper, IN7 included; other wells' sheets
//         are laid out as before
//   INV8  True view on a phone with a survey: the string inside keeps its name, whichever string is active (plan 19.10)
//   INV9  Simple view on a narrow page drawing: the depth range of the string inside keeps both depths and its unit
//   INV10 the pipe table of the hand-off is marked for the phone rule
//   INV11 a hang-off above or below the tubing seals nothing: the hand-off asks which way the well flows (re-4)
//   INV5  the moved hang-off row stays selected, with its grip and its panel
'use strict';
const I = require('./_schem-inner.js');
const { engines, plain } = require('./_schem-env.js');
const WP = 'WSB-INNER', T = I.TBG, V = 's100';
const FILES = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '40-calc-zip.js', '48-calc-wellbore.js', '49-calc-schem-checks.js', '49-calc-schem-cmd.js', '49-calc-schem-draw.js',
  '49-calc-schem-io.js', '49-calc-schem-model.js', '49-calc-schem-sheet.js', '49-calc-schem-sym.js', '49-calc-schem-sym2.js', '49-calc-schem-true.js', '49-calc-xlsx.js'];
const eng = (o) => engines(Object.assign({ files: FILES }, o || {}));
const go = (app, r) => { app.win.WTS_nav(r); app.flush(300); };
const P = (app) => app.win.WTS_schem_page;
const Q = (app, s) => app.win.document.querySelector(s);
const act = (app, name, scope) => { const e = Q(app, (scope || '#wsb_root ') + '[data-act="' + name + '"]'); if (!e) throw new Error('no control ' + name); e.dispatchEvent(new app.win.MouseEvent('click', { bubbles: true, cancelable: true })); app.flush(5); };
const type = (app, sel, v) => { const e = Q(app, sel); if (!e) throw new Error('no field ' + sel); e.value = v; e.dispatchEvent(new app.win.Event('input', { bubbles: true })); app.flush(5); return e; };
const find = (E, M, code) => plain(E.S.checks(M, E.S.ctxOf(M, {}), {})).filter((c) => c.code === code);
const topOf = (M) => I.string(M, V).top_ft;
const bot = (s) => s.rows.reduce((d, r) => d + r.len_ft, s.top_ft);

module.exports = [
  { name: 'INV1 an unset hang-off, and a latch or seal with nothing to land in, hold and seal nothing: question, check, report', wp: WP, run(app, assert) {
    const E = eng(), S = E.S, MS = I.models(E), hang = (M) => plain(S.innerOf(M, V)).hang, name = 'Hang-off packer (seals in the tubing) (Velocity string, row 1)';
    ['IN1', 'IN10'].forEach((k) => {
      const M = MS[k]; assert.deepStrictEqual(hang(M), { how: 'sealed', rowId: 'r101', md_ft: 330 }, k); assert.ok(S.wp.exportTo(M).ok); assert.deepStrictEqual(find(E, M, 'INNER_HANG'), [], k);
      const r = S.op.updateRow(M, V, 'r101', { state: 'unset' }, {}); assert.ok(r.ok); const U = plain(r.M); assert.deepStrictEqual(hang(U), { how: 'none', rowId: 'r101', md_ft: 330 }, k + ' unset');
      const x = plain(S.wp.exportTo(U)); assert.strictEqual(x.ok, false); assert.strictEqual(x.error.code, 'ASK_FLOW'); assert.strictEqual(x.error.choices.length, 2);
      assert.deepStrictEqual(find(E, U, 'INNER_HANG').map((c) => c.text), [name + ' is unset: it holds nothing and seals nothing. Set it, or say what holds Velocity string.']);
      assert.deepStrictEqual(find(E, U, 'INNER_BEHIND').filter((c) => /closes the space/.test(c.text)), [], 'an unset packer closes nothing');
      const rows = plain(E.win.WTS_schem_io.innerRows(U, V, S.ctxOf(U, {}), {})).rows; assert.ok(!/sealed|seals the space/.test(rows.filter((q) => q.k === 'Hangs')[0].t), JSON.stringify(rows)); assert.ok(/unset/.test(rows.filter((q) => q.k === 'Hangs')[0].t));
    });
    const slip = plain(MS.IN1); I.rowOf(slip, 'r101').kind = 'hangslip'; assert.strictEqual(hang(slip).how, 'open'); I.rowOf(slip, 'r101').state = 'unset'; assert.strictEqual(hang(slip).how, 'none');
    // a latch in bare pipe holds nothing; in a nipple it is sealed
    const L = I.put(plain(E.L.SAMPLES.a1.build()), T, { top: 200, pipe: I.P19, rows: [['seal', 2, { kind: 'latch', name: 'Latch' }], ['tubing', 6800]] });
    assert.deepStrictEqual(hang(L), { how: 'none', rowId: 'r101', md_ft: 200 }); assert.strictEqual(plain(S.wp.exportTo(L)).error.code, 'ASK_FLOW'); assert.ok(/no nipple or seal bore of Tubing at 200\.00 ft/.test(find(E, L, 'INNER_HANG')[0].text)); assert.strictEqual(find(E, L, 'INNER_HANG').length, 1);
    assert.strictEqual(hang(MS.IN8).how, 'sealed'); assert.ok(S.wp.exportTo(MS.IN8).ok); const i9 = plain(E.L.SAMPLES.i9.build()); assert.strictEqual(plain(S.innerOf(i9, i9.strings.filter((s) => s.in)[0].id)).hang.how, 'sealed'); assert.ok(S.wp.exportTo(i9).ok);
  } },
  { name: 'INV2 the hang-off never goes into the body of a valve: one refusal for the engine, the drop, the dialog, the tally and the row panel', wp: WP, run(app, assert) {
    const E = eng(), S = E.S, M = I.models(E).IN1, F = E.win.WTS_schem_fmt, WHY = '312.00 ft is inside Subsurface valve (tubing-retrievable) (row 2) of Tubing (310.00 ft to 316.00 ft): the first depth below it is 316.00 ft.';
    const j = JSON.stringify(M), no = plain(S.op.updateString(M, V, { top_ft: 312 }, { fmt: F })); assert.deepStrictEqual([no.ok, no.error.code, no.error.text], [false, 'BAD_DEPTH', WHY]); assert.strictEqual(JSON.stringify(M), j);
    [310, 315.9].forEach((d) => assert.strictEqual(S.op.updateString(M, V, { top_ft: d }, {}).ok, false, d + '')); [309, 316, 400].forEach((d) => assert.ok(S.op.updateString(M, V, { top_ft: d }, {}).ok, d + ''));
    assert.strictEqual(plain(S.op.addInner(plain(E.L.SAMPLES.a1.build()), { in: T, pipe: { od_in: 1.9 }, top_ft: 312, bot_ft: 7000, hang: 'open' }, { fmt: F })).error.text, WHY);
    // metres: the depth offered works when it is typed
    const EM = eng({ metric: true }), m = plain(EM.S.op.updateString(I.models(EM).IN1, V, { top_ft: 312 }, { fmt: EM.win.WTS_schem_fmt })).error.text, off = /below it is ([\d.]+) m\.$/.exec(m); assert.ok(off, m); assert.ok(+off[1] / 0.3048 >= 316 && +off[1] / 0.3048 < 316.04, m); assert.ok(EM.S.op.updateString(I.models(EM).IN1, V, { top_ft: +off[1] / 0.3048 }, {}).ok);
    // an old record that stands there: said, may be renamed, and can be moved out
    const old = plain(M), s = I.string(old, V); s.top_ft = 312; s.rows[1].len_ft += 18; const hg = find(E, old, 'INNER_HANG').map((c) => c.text);
    assert.deepStrictEqual(hg, ['Hang-off packer (seals in the tubing) (Velocity string, row 1) stands inside Subsurface valve (tubing-retrievable) (Tubing, row 2) of Tubing: the first depth below it is 316.00 ft.']);
    assert.ok(S.op.updateString(old, V, { name: 'X' }, {}).ok && S.op.updateString(old, V, { top_ft: 312, name: 'X' }, {}).ok && S.op.updateString(old, V, { top_ft: 330 }, {}).ok); assert.deepStrictEqual(find(E, M, 'INNER_HANG'), []);
    // the page
    go(app, 'schematic'); const p = P(app), A = I.models({ S: app.win.WTS_schem, L: app.win.WTS_schem_lib }), same = (what) => { assert.strictEqual(topOf(plain(p.model())), 330, what); };
    p.load(plain(A.IN1), 't'); p.api().setSid(V); const d = plain(p.dropAt({ id: 'r101' }, 312)); assert.deepStrictEqual([d.ok, d.error.text], [false, WHY]); same('drop');
    act(app, 'chstr'); type(app, '#wsb_dlg [data-k="top"]', '312'); act(app, 'addgo', '#wsb_dlg '); same('dialog'); assert.ok(Q(app, '#wsb_dlg').textContent.includes(WHY), Q(app, '#wsb_dlg').textContent);
    type(app, '#wsb_dlg [data-k="top"]', '400'); act(app, 'addgo', '#wsb_dlg '); assert.strictEqual(topOf(plain(p.model())), 400);
    // the Top cell of the tally: the same text; a depth that works moves the string and keeps the row selected; an unset hang-off too
    [null, 'unset'].forEach((state) => {
      const X = plain(A.IN1); if (state) I.rowOf(X, 'r101').state = state; p.load(X, 't'); p.api().setSid(V); p.api().select(['r101']); p.view('tally'); app.flush(30);
      const cell = () => app.findAll('[data-wsb-ext="tally"] [data-k]').filter((e) => /r101\.top$/.test(e.getAttribute('data-k')))[0]; assert.ok(cell(), 'the cell'); app.input(cell(), '312'); app.flush(20); same('tally'); assert.ok(app.find('[data-wsb-ext="tally"]').textContent.includes(WHY), 'the text beside the cell');
      app.input(cell(), '500'); app.flush(20); const s = I.string(plain(p.model()), V); assert.deepStrictEqual([s.top_ft, s.rows[0].kind], [500, 'hangpack']); assert.ok(Math.abs(bot(s) - 7000) < 1e-6); assert.deepStrictEqual(plain(p.state().sel), ['r101']);
    });
    // "Move to a depth" of the row panel is dropAt
    assert.ok(/a\.dropAt\(\{ id: I\.f\.obj\.id \}, q\.v\)/.test(require('fs').readFileSync(require('path').join(__dirname, '..', '49-calc-schem-ui-row.js'), 'utf8')));
  } },
  { name: 'INV3 a string that is made longer never runs into another one in the same tubing', wp: WP, run(app, assert) {
    const E = eng(), S = E.S; let M = plain(E.L.SAMPLES.a1.build());
    const add = (a, b) => { const r = S.op.addInner(M, { in: T, pipe: { od_in: 1.9, id_in: 1.61 }, top_ft: a, bot_ft: b }, {}); assert.ok(r.ok, JSON.stringify(r.error)); M = plain(r.M); return r.sel[0]; };
    const a = add(330, 2000), b = add(3000, 6000), j = JSON.stringify(M), at = (R, id) => bot(plain(R.M).strings.filter((s) => s.id === id)[0]);
    ['setEnd', 'setBottom'].forEach((op) => { [4000, 7000].forEach((md) => { const r = plain(S.op[op](M, a, md, {})); assert.strictEqual(r.ok, false, op); assert.strictEqual(r.error.code, 'OVERLAP'); assert.ok(/^Velocity string 2 is already inside Tubing from 3,?000\.00 ft to 6,?000\.00 ft\.$/.test(r.error.text), r.error.text); });
      [3000, 2500, 1500].forEach((md) => { const r = S.op[op](M, a, md, {}); if (op === 'setBottom' && md === 1500) return; assert.ok(r.ok, op + ' ' + md); assert.ok(Math.abs(at(r, a) - md) < 1e-6); }); const r = S.op[op](M, b, 7000, {}); assert.ok(r.ok, op + ' of the lower one'); });
    assert.strictEqual(JSON.stringify(M), j);
    // two strings that overlap in an old record: the end can still be pulled up, never further down
    const old = plain(M), s = old.strings.filter((x) => x.id === a)[0]; s.rows[1].len_ft += 2000; assert.ok(S.op.setEnd(old, a, 3500, {}).ok); assert.strictEqual(S.op.setEnd(old, a, 4500, {}).ok, false);
  } },
  { name: 'INV4 the text about a valve on the way is never cut, with its barrier and its insert', wp: WP, run(app, assert) {
    const E = eng(), S = E.S; let n = 0;
    ['sssv', 'wrsv', 'injv', 'tester', 'lubval', 'sstt'].concat(Object.keys(E.L.ENTRIES).filter((k) => E.L.ENTRIES[k].sym === 'sssv_wr')).forEach((kind) => { const e = E.L.entry(kind); if (!e) return;
      ['P', 'S', null].forEach((bar) => [false, true].forEach((job) => { const M = I.models(E)[job ? 'IN5' : 'IN2'], r = I.rowOf(M, 'r15'); r.kind = kind; r.name = e.name; r.barrier = bar;
        const c = find(E, M, 'INNER_VALVE'); assert.strictEqual(c.length, 1, kind); n++; assert.ok(/\.$/.test(c[0].text) && !/\u2026/.test(c[0].text) && c[0].text.length <= 290, c[0].text); assert.strictEqual(/It is marked as a barrier and is not drawn as one\.$/.test(c[0].text), !!bar, c[0].text);
        if (!job) { assert.ok(c[0].text.includes('cannot close with Velocity string through it')); assert.strictEqual(/Its insert has to come out before the string is run\./.test(c[0].text), e.sym === 'sssv_wr', c[0].text); } })); });
    assert.ok(n >= 24, n + '');
  } },
  { name: 'INV5 the hang-off row that was moved stays selected', wp: WP, run(app, assert) {
    go(app, 'schematic'); const p = P(app), A = I.models({ S: app.win.WTS_schem, L: app.win.WTS_schem_lib });
    p.load(plain(A.IN1), 't'); p.api().setSid(V); p.api().select(['r101']); assert.deepStrictEqual(plain(p.state().sel), ['r101']);
    const r = p.dropAt({ id: 'r101' }, 500); assert.ok(r.ok); app.flush(30); assert.deepStrictEqual(plain(p.state().sel), ['r101'], 'still the hang-off packer'); assert.strictEqual(topOf(plain(p.model())), 500); assert.ok(Math.abs(bot(I.string(plain(p.model()), V)) - 7000) < 1e-6, 'its end stays');
    // an unset one is moved the same way: never bare pipe above it
    p.commit(app.win.WTS_schem.op.updateRow(p.model(), V, 'r101', { state: 'unset' }, {}), 'unset'); assert.ok(p.dropAt({ id: 'r101' }, 600).ok); const s = I.string(plain(p.model()), V); assert.deepStrictEqual([s.top_ft, s.rows[0].kind], [600, 'hangpack']);
  } },
  { name: 'INV6 the report block of a string inside: its notes are in the report, its values are short', wp: WP, run(app, assert) {
    go(app, 'schematic'); const W = app.win, p = P(app), A = I.models({ S: W.WTS_schem, L: W.WTS_schem_lib });
    const rep = (M) => { p.load(plain(M), 't'); app.flush(30); return JSON.stringify(plain(W.WTS_reportModel.page('schematic'))); }, SCR = 'Pipe body only; tools are counted as pipe (screening). The strength of the strings is not checked.';
    let t = rep(A.IN4); assert.ok(t.includes('No volumes or flow areas: Velocity string has no outside diameter (row 2).'), 'why no volumes'); assert.ok(t.includes(SCR));
    t = rep(A.IN1); assert.ok(/not checked through 1 tool without a bore: Subsurface valve/.test(t), 'the tool without a bore'); assert.ok(t.includes(SCR));
    t = rep(W.WTS_schem_lib.SAMPLES.i9.build()); assert.ok(t.includes(SCR)); assert.ok(t.includes('at 400.00 ft, sealed hang-off') && t.includes('3 tools: rows 1, 3, 5'), 'short values');
    const box = app.findAll('#wsb_res .rbox').filter((b) => /inside Tubing/.test(b.querySelector('.rbox-title').textContent))[0]; box.querySelectorAll('.rrow').forEach((r) => assert.ok(r.querySelector('.rv').textContent.length <= 32, r.textContent));
    rep(A.IN6); app.findAll('#wsb_res .rbox').filter((b) => /inside Tubing/.test(b.querySelector('.rbox-title').textContent))[0].querySelectorAll('.rrow').forEach((r) => assert.ok(r.querySelector('.rv').textContent.length <= 32, r.textContent));
    // an old record with an inside diameter that cannot be: no volume, and why
    const bad = plain(A.IN1); I.string(bad, V).pipe.id_in = 40; I.string(bad, V).rows.forEach((r) => { if (r.id_in) r.id_in = 40; }); assert.strictEqual(W.WTS_schem.innerOf(bad, V).vol, null); assert.ok(rep(bad).includes('the inside diameter of Velocity string is not smaller than its outside diameter'));
    assert.ok(!rep(W.WTS_schem_lib.SAMPLES.a1.build()).includes(SCR), 'nothing of it without a string inside');
  } },
  { name: 'INV7 on the sheet no label of a well with a string inside passes its drawing, is cut or is too small', wp: WP, opts: false, run(app, assert) {
    const E = eng(), MS = I.models(E), SH = E.win.WTS_schem_sheet; MS.i9 = plain(E.L.SAMPLES.i9.build()); let n = 0;
    // the width of a text in the drawing font by group of characters, in em (as in 49-calc-schem-draw.js, without its 2 % margin)
    const W = (t, fs) => Array.from(t).reduce((w, c) => w + (/[ .,;:\/iljt|!'\u00b7]/.test(c) ? 0.28 : /[()\-rf"\u00b0]/.test(c) ? 0.345 : /[mwMW%]/.test(c) ? 0.86 : /[A-Z&+\u2026]/.test(c) ? 0.73 : 0.56), 0) * fs;
    ['IN1', 'IN5', 'IN6', 'IN7', 'IN8', 'IN10', 'i9'].forEach((k) => ['A4', 'Letter', 'A3'].forEach((paper) => [true, false].forEach((land) => ['simple', 'both'].forEach((views) => {
      const R = SH.build(MS[k], E.S.ctxOf(MS[k], {}), { date: '2026-12-22', paper, land, views }), what = [k, paper, land, views].join(' '); assert.ok(R.ok, what);
      R.sheets.forEach((s) => { for (const m of s.svg.matchAll(/<svg([^>]*aria-label="Well schematic of[^>]*)>([\s\S]*?)<\/svg>/g)) { n++; const w = +/ width="([\d.]+)"/.exec(m[1])[1], vb = / viewBox="[\d.-]+ [\d.-]+ ([\d.]+)/.exec(m[1])[1], z = w / +vb, fs0 = +(/font-size="([\d.]+)"/.exec(m[1]) || [0, 11])[1];
        for (const t of m[2].matchAll(/<text x="([\d.-]+)"([^>]*)>([\s\S]*?)<\/text>/g)) { const f = +(/font-size="([\d.]+)"/.exec(t[2]) || [0, fs0])[1], x = t[3].replace(/<[^>]*>/g, '').replace(/&quot;/g, '"').replace(/&amp;/g, '&'); assert.ok(f * z >= 7.95, what + ': ' + f * z + ' px: ' + x); assert.ok(!/\u2026/.test(x), what + ': cut: ' + x); if (!/text-anchor/.test(t[2])) assert.ok(+t[1] + W(x, f) <= +vb + 0.5, what + ': past the drawing: ' + x); } } });
    })))); assert.ok(n >= 80, n + ' drawings');
    // the name of the host is whole on the dual well
    const t = SH.build(MS.IN7, E.S.ctxOf(MS.IN7, {}), { date: '2026-12-22', paper: 'A4', land: true, views: 'simple' }).sheets[0].svg.replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' '); assert.ok(/Velocity string 1\.9" in Short string/.test(t));
  } },
  { name: 'INV8 the True view on a phone keeps the name of the string inside', wp: WP, opts: false, run(app, assert) {
    const E = eng(), M = plain(E.L.SAMPLES.i9.build()), sv = [[0, 0, 0], [1000, 0, 0], [3000, 35, 45], [5000, 55, 45], [9500, 70, 45]], r = E.S.op.setSurvey(M, { rows: sv, source: 'typed' }), N = r.ok ? plain(r.M) : null; assert.ok(N, JSON.stringify(plain(r.error || {})));
    N.strings.filter((s) => s.role === 'tubing').forEach((s) => [360, 390].forEach((w) => { const v = E.D.trueView(N, E.S.ctxOf(N, {}), { width: w, height: 560, sid: s.id }); assert.ok(v.svg.replace(/<title>[\s\S]*?<\/title>/g, '').includes('>Velocity string'), w + ' with ' + s.name); }));
  } },
  { name: 'INV9 the depth range of the string inside is never cut on the page drawing', wp: WP, opts: false, run(app, assert) {
    [false, true].forEach((metric) => { const E = eng({ metric }), M = I.models(E).IN1; let short = 0;
      [330, 390, 480, 500, 520, 560, 600, 700, 900].forEach((width) => { const l = plain(E.D.layout(M, E.S.ctxOf(M, {}), { width, height: 700 })).labels.filter((x) => x.type === 'inner')[0]; if (!l.text2) return; assert.ok(metric ? /^(?:from )?100\.58 m$|^100\.58(?: m)?(?: to |\u2013)2,?133\.60? m$/.test(l.text2) : /^330(?:\.00)?(?: to |\u2013)7,?000(?:\.00)? ft$/.test(l.text2), width + ': ' + l.text2); if (l.text2 === '330 to 7,000 ft') short++; });
      if (!metric) assert.ok(short >= 1, 'the short form is used where the long one does not fit'); });
  } },
  { name: 'INV10 the pipe table of the hand-off is made for a phone too', wp: WP, run(app, assert) {
    go(app, 'schematic'); const W = app.win, p = P(app), src = require('fs').readFileSync(require('path').join(__dirname, '..', '49-calc-schem-ui-well.js'), 'utf8'); assert.ok(/@media \(max-width:480px\)\{#wsb_root \.wsb-wpt :is\(td,th\)\{padding-left:5px;padding-right:5px\}/.test(src));
    p.load(plain(I.models({ S: W.WTS_schem, L: W.WTS_schem_lib }).IN1), 't'); assert.strictEqual((src.match(/cls: 'wsb-wpt'/g) || []).length, 2, 'both tables');
  } },
  { name: 'INV11 a hang-off that stands below the end of the tubing holds and seals nothing, and the hand-off asks', wp: WP, opts: false, run(app, assert) {
    const E = eng(); E.S.FEATURES.velocityTemplate = true; let M = plain(E.L.SAMPLES.a1.build());
    const line = (t) => { const r = plain(E.C.plan(M, t, { metric: false, sid: M.strings.filter((s) => s.role === 'tubing' && !s.in).map((s) => s.id)[0] })); assert.ok(r.ok, t + ': ' + JSON.stringify(r.errors)); M = r.M2; }, inn = () => M.strings.filter((s) => s.in)[0];
    ['delete the tubing', 'tubing 3-1/2 9.3 lb/ft to 7600 ft', 'velocity string 1.9 from 1500 ft to 6000 ft'].forEach(line);
    let x = plain(E.S.innerOf(M, inn().id, null)); assert.strictEqual(x.hang.how, 'sealed'); const row = x.hang.rowId; assert.ok(E.S.wp.exportTo(M).ok, 'inside the tubing: sent without a question');
    line('tubing to 1000 ft'); x = plain(E.S.innerOf(M, inn().id, null)); assert.deepStrictEqual([x.hang.how, x.hang.rowId, x.hang.md_ft], ['none', row, 1500]);
    let r = plain(E.S.wp.exportTo(M)); assert.deepStrictEqual([r.ok, r.error.code], [false, 'ASK_FLOW']); assert.ok(/below the end of Tubing at 1,000\.00 ft: it does not hang in it/.test(find(E, M, 'INNER_HANG').map((c) => c.text).join()));
    // exactly at the end of the tubing is not inside it; just above it is
    line('tubing to 1500 ft'); assert.strictEqual(plain(E.S.innerOf(M, inn().id, null)).hang.how, 'none'); line('tubing to 1510 ft'); assert.strictEqual(plain(E.S.innerOf(M, inn().id, null)).hang.how, 'sealed');
    // above the top of the tubing (an old record)
    const H = plain(I.models(E).IN1); I.string(H, T).top_ft = 400; assert.strictEqual(plain(E.S.innerOf(H, V, null)).hang.how, 'none');
  } },
];
