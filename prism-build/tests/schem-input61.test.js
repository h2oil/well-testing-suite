// Release 6.1, lane L1 (docs/V61-PLAN.md section 6): typed lines and pasted tables of the Well Schematic Builder
// (prism-build/49-calc-schem-cmd.js, 49-calc-schem-ui-tally.js). Judge of every form: right, asked with the named words, or refused; never silent.
//
//   IN1  1.1  forced joint lists and formation tops of the table generator: nothing is stored wrong in silence
//   IN2  1.2  "Fill in numbers": a serial number goes to the row its depth or its length points to; asked where nothing points; no replaced number without a word
//   IN3  1.2  what is no serial number; one serial number on several lines
//   IN4  1.3  typed injection strings and line sizes with their answers, in feet, metres and with the decimal comma; what says too little is refused with a line that reads
//   IN10 1.3  what is stored is likely, or asked: a wall as the inside diameter, the other unit, a line on the injection string, a tool beside it; every offered line reads
//   IN5  1.3  the injection string that is there; describe writes both forms and they read back to the same well; without WTS_schem.INJECT as in 6.0; wash pipe
//   IN6  1.3  the generator form inject: nothing silent
//   IN9  1.9  a casing programme, two strings in one table and one depth per item stay refused, with the way out in the words
//   IN8  1.6  X, R, XN and RN nipples: asked at first use, a number or the letters alone refused, the no-go bore named when it is not there; described and read back
//   IN7  1.4  ditto marks: certain, asked and refused, in the order of the paste; the generator with ditto marks is never silent
'use strict';

const FX = require('./_schem-shapes.js');
const env = require('./_schem-env.js');
const { plain } = env;
const WP = 'WSB-61L1';

// ── the paste dialog of the tally ──
const P = (app) => app.win.WTS_schem_page;
const tub = (m) => m.strings.filter((s) => s.role === 'tubing')[0];
const T35 = { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', conn: '', jt_ft: 31 };
// Tubing 0 to 7,000; upper nipple 7,000 to 7,002; pipe; packer 7,100 to 7,106; pipe; lower nipple 7,200 to 7,203; guide
function two(S, more) {
  const M = plain(S.blank()), t = (n, len) => ({ id: 'r' + n, kind: 'tubing', name: 'Tubing', len_ft: len, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3 });
  const x = (n, kind, name, len, o) => Object.assign({ id: 'r' + n, kind, name, len_ft: len }, o || {});
  M.strings = [{ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: T35, hole_in: null, toc_ft: null,
    rows: [t(1, 7000), x(2, 'nipple', 'Landing nipple', 2, more && more.up), t(3, 98), x(4, 'packer', 'Production packer', 6), t(5, 94), x(6, 'nipple', 'Landing nipple', 3), t(7, 95), x(8, 'guide', 'Wireline entry guide', 2)] }];
  M.next = 20; return S.normalize(M).M;
}
function start(app, more) {
  app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300);
  P(app).load(two(app.win.WTS_schem, more), 'test'); P(app).view('tally'); app.flush(10);
}
function paste(app, text, mode) {
  P(app).api().open('tallypaste', { mode: mode || 'fill' }); app.flush(5);
  const d = app.el('wsb_dlg'), f = Array.from(d.querySelectorAll('[data-k]')).filter((x) => x.getAttribute('data-k') === 'p.text')[0]; app.input(f, text); app.flush(10);
  const X = app.win.WTS_schem_ext.tally.test.pasteNow(), b = d.querySelector('[data-act="ptgo"]');
  return { X, d, b, off: b.getAttribute('aria-disabled') === 'true', text: d.textContent, doubts: Array.from(X.doubts, (q) => q.text), to: Array.from(X.rows, (y) => (y.to ? y.to.id : null)) };
}
const serials = (app) => { const o = {}; tub(P(app).model()).rows.forEach((r) => { if (r.serial) o[r.id] = r.serial; }); return o; };
const press = (app, q) => { app.click(q.d.querySelector('[data-act="ptgo"]')); app.flush(10); };
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|ft|bbls?|lbm|lb)(?![A-Za-z0-9_])/;

// ── typed lines ──
const LIBS = ['40-calc-chemlib.js', '40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '49-calc-schem-checks.js', '49-calc-schem-cmd.js', '49-calc-schem-draw.js', '49-calc-schem-model.js'], ENG = {};
const eng = (m, dc) => { const k = !!m + '/' + !!dc; if (!ENG[k]) { ENG[k] = env.engines({ metric: !!m, dc: !!dc, files: LIBS }); ENG[k].S.FEATURES.velocityTemplate = true; ENG[k].a1 = plain(ENG[k].L.SAMPLES.a1.build()); } return ENG[k]; };
// equal tools listed without a depth fit the string from both ends: one question, which end the first line is, with the rows named (6.1, lead)
const ENDS = /^The lines fit the string from the top down and from the bottom up\. The first line is taken as the top: /;
const ends = (q) => !q.off && q.doubts.length === 1 && ENDS.test(q.doubts[0]);
const go = (E, t, m, M) => { const X = M || E.a1; return plain(E.C.plan(env.freeze(X), t, { metric: !!m, sid: tub(X).id })); };
const said = (r) => r.lines.map((l) => l.kind + ': ' + l.text).join('\n');
const near = (a, b, t) => (b === null ? a === null || a === undefined : typeof a === 'number' && Math.abs(a - b) <= (t || 1e-6));
const inj = (M) => M.strings.filter((s) => s.inject).map((s) => ({ name: s.name, kind: s.kind, pipe: s.pipe.kind, od: s.pipe.od_in, id: s.pipe.id_in, top: s.top_ft, bot: s.rows.reduce((d, r) => d + r.len_ft, s.top_ft), psi: s.inject.set_psi, in: (M.strings.filter((x) => x.id === s.in)[0] || {}).name }));
const M_ = (m) => m / 0.3048;
// tubing of example A-1: 0 to 7,600 ft; row 5 = pipe below the sleeve, row 6 = packer. OD, ID in; top, end ft; valve psi
const CAP = [
  ['capillary string 1/4 x 0.049 in inside the tubing to 7000 ft', 0.25, 0.152, 0, 7000, null], ['capillary string 1/4 x 0.035 in inside the tubing to 7000 ft', 0.25, 0.18, 0, 7000, null],
  ['injection string 3/8 in inside the tubing from 330 ft to 7000 ft, id 0.277 in, valve 1500 psi, name DHCI', 0.375, 0.277, 330, 7000, 1500, 'DHCI'], ['run a 3/8 x 0.065" capillary string inside the tubing from surface to 2100 m', 0.375, 0.245, 0, M_(2100), null],
  ['capillary string 1/2 in, wall 0.049 in, inside the tubing to 6000 ft', 0.5, 0.402, 0, 6000, null], ['capillary tube 0.25 in id 0.152 in in the tubing down to 7000 ft', 0.25, 0.152, 0, 7000, null], ['injection string 6.35 x 1.24 mm inside the tubing to 2100 m, valve 103 bar', 0.25, 0.152, 0, M_(2100), 103 * 14.5037738],
  ['capillary string 1/4x.049 in inside Tubing from below the valve to 100 ft above the packer', 0.25, 0.152, 316, 7410, null], ['capillary string 1/2 x 0.049 in wall inside the tubing to 6000 ft', 0.5, 0.402, 0, 6000, null], ['chemical injection string 1/4 x 0.049 in inside the tubing to 7000 ft, no valve', 0.25, 0.152, 0, 7000, null]
];
const LINE = [
  ['capillary line 1/4 x 0.049 in to row 5, valve 1500 psi', 'chem', 0.25, 0.152, 1500, 5], ['chemical injection line 3/8 in to the packer, id 0.277 in, name CI-1', 'chem', 0.375, 0.277, null, 6], ['control line 1/4 x 0.049 in to the subsurface valve on the right', 'hyd', 0.25, 0.152, null, 2],
  ['capillary string 1/4 x 0.049 in to row 5', 'chem', 0.25, 0.152, null, 5], ['capillary line to row 5, valve 1500 psi', 'chem', null, null, 1500, 5]
];
const NO = [      // [line, code, words of the answer]: nothing is stored
  ['capillary string inside the tubing to 7000 ft', 'BAD_NUMBER', 'size', 'capillary string 1/4 x 0.049 in inside the tubing to 7000 ft'], ['capillary string 1/4 in inside the tubing to 7000 ft', 'BAD_NUMBER', 'id 0.152 in', 'wall 0.049 in'], ['capillary string 1/2 x 0.049 in inside the tubing to 7000 ft', 'BAD_NUMBER', 'not a listed size', 'wall 0.049 in'],
  ['capillary string 1/4 x 0.049 in to 7000 ft', 'AMBIGUOUS', 'capillary string 1/4 x 0.049 in inside the tubing to 7000 ft', 'capillary line 1/4 x 0.049 in to row 3'], ['capillary line to 7000 ft', 'BAD_NUMBER', 'capillary line to row 3'], ['capillary line to 7571 ft', 'BAD_NUMBER', 'capillary line to row 8', 'Landing nipple'],
  ['capillary string 1/4 x 0.049 in inside the tubing to 7000 ft, id 0.2 in', 'BAD_NUMBER', 'different pipes'], ['capillary string 1/4 in inside the tubing to 7000 ft, id 0.3 in', 'BAD_LEN', 'smaller'], ['capillary string 1/4 x 0.049 in inside the tubing to 7000 ft, valve 0 psi', 'OUT_OF_RANGE', 'above 0'], ['capillary string 1/4 x 0.049 in inside the tubing to 7000 ft, valve 1500 ft', 'BAD_UNIT', 'ft'],
  ['capillary string 1/4 x 0.049 in inside the tubing to 7000 ft 25', 'BAD_NUMBER', '25'], ['capillary string 1/4 x 0.049 in inside the tubing to 7000 ft, serial 12', 'BAD_KIND', 'serial'], ['capillary string 1/4 x 0.049 in inside the production casing to 7000 ft', 'BAD_KIND', 'casing'], ['capillary string 1/4 x 0.049 in, id 0.152 in, id 0.152 in, inside the tubing to 7000 ft', 'BAD_NUMBER', 'twice'],
  ['capillary line 1/4 in to row 5', 'BAD_NUMBER', 'id 0.152 in', 'wall 0.049 in'], ['velocity string 1.9 from 330 ft to 7000 ft, valve 1500 psi', null], ['capillary string', 'AMBIGUOUS', 'inside the tubing'], ['wash pipe at 5000 ft', 'AMBIGUOUS', 'inside a screen, or washover pipe for fishing', 'washover pipe at 5000 ft'], ['washpipe 30 ft above the packer', 'AMBIGUOUS', 'washover pipe 30 ft above the packer']
];

module.exports = [
  { name: 'IN1 forced joint lists and formation tops of the generator: never silent', wp: WP, run(app, assert) {
    const G = require('./_schem-gen-tables.js');
    ['joints', 'tops'].forEach((kind) => { for (let i = 0; i < 80; i++) { const c = G.make(9300001 + i, { kind }), r = G.judge(app, c); assert.ok(c.kind === kind && r.outcome !== 'silent' && r.outcome !== 'dropped' && r.outcome !== 'crash', kind + ' ' + c.seed + ': ' + r.outcome + ' ' + JSON.stringify(r.diffs.slice(0, 2))); } });
  } },
  { name: 'IN2 fill in numbers: the row a depth or a length points to; asked where nothing points; a replaced number is named', wp: WP, run(app, assert) {
    start(app);
    // the depth of the lower nipple: its serial number lands there
    [['Item\tTop (ft)\tSerial no\nLanding nipple\t7200.4\tSN 123', 'top'], ['Item\tBottom (ft)\tSerial no\nLanding nipple\t7203\tSN 123', 'bottom'], ['Item\tDepth (ft)\tSerial no\nLanding nipple\t7200\tSN 123', 'depth'],
      ['Item\tDepth (m)\tSerial no\nLanding nipple\t2194.56\tSN 123', 'metres'], ['Item\tLength (ft)\tSerial no\nLanding nipple\t3.02\tSN 123', 'length'], ['Tally of 3 May, all depths in metres\nItem\tDepth\tSerial no\nLanding nipple\t2194.56\tSN 123', 'title']].forEach(([t, w]) => {
      const q = paste(app, t); assert.deepStrictEqual(q.to, ['r6'], w); assert.deepStrictEqual(q.doubts, [], w); assert.ok(!q.off, w);
    });
    press(app, paste(app, 'Item\tTop (ft)\tSerial no\nLanding nipple\t7200\tSN 123')); assert.deepStrictEqual(serials(app), { r6: 'SN 123' }, 'stored on the lower one');
    // two rows, one line, nothing that points: asked, and only the second press stores
    start(app); let q = paste(app, 'Item\tSerial no\nLanding nipple\t123');
    assert.strictEqual(q.doubts.length, 1); assert.ok(/2 landing nipples in the string, 1 in the table: row 2 gets SN 123/.test(q.doubts[0]), q.doubts[0]);
    assert.ok(/: correct$/.test(q.b.textContent) && q.text.includes(q.doubts[0]), q.b.textContent); press(app, q); assert.deepStrictEqual(serials(app), {}, 'not on the first press');
    press(app, q); assert.deepStrictEqual(serials(app), { r2: '123' });
    // as many rows as lines in the same order; the same kinds stand up and down the string, so the first line is asked, and stored on the second press
    start(app); q = paste(app, 'Item\tSerial no\nLanding nipple\tA1\nProduction packer\tB1\nLanding nipple\tC1'); assert.ok(ends(q) && /row 2 [^;]*A1; row 6 [^;]*C1/.test(q.doubts[0]), q.doubts.join('\n')); press(app, q); assert.deepStrictEqual(serials(app), {}, 'not on the first press'); press(app, q); assert.deepStrictEqual(serials(app), { r2: 'A1', r4: 'B1', r6: 'C1' });
    // a depth that points to one row only decides for a part of the lines too
    start(app); q = paste(app, 'Item\tTop (ft)\tSerial no\nLanding nipple\t7200\tC1\nLanding nipple\t7000\tA1', 'fill'); assert.deepStrictEqual(q.to.slice().sort(), ['r2', 'r6']);
    q = paste(app, 'No\tItem\tTop (ft)\tSerial no\n1\tLanding nipple\t7200\tC1\n2\tProduction packer\t7100\tB1\n3\tLanding nipple\t7199\tA1'); assert.ok(q.off && /point to row 6/.test(q.text), q.text);
    // the depth of one line and the order point to different rows
    q = paste(app, 'Item\tLength (ft)\tSerial no\nLanding nipple\t3\tC1\nLanding nipple\t2\tA1'); assert.deepStrictEqual(q.to, ['r6', 'r2']); assert.ok(q.doubts.some((t) => /order/.test(t) && /row 6/.test(t)), JSON.stringify(q.doubts));
    // a depth that fits no row of that name is said, never dropped
    q = paste(app, 'Item\tTop (ft)\tSerial no\nProduction packer\t7300\tB1'); assert.ok(q.doubts.some((t) => /7,300/.test(t) && /7,100/.test(t) && /row 4/.test(t)), JSON.stringify(q.doubts));
    // more lines than rows: refused
    q = paste(app, 'Item\tSerial no\nProduction packer\tB1\nProduction packer\tB2'); assert.ok(q.off && /No row of Tubing is left/.test(q.text), q.text);
    // a number that is replaced: old and new are named
    start(app, { up: { serial: 'OLD-7', maker: 'Own stock' } }); q = paste(app, 'Item\tTop (ft)\tSerial no\tMaker\nLanding nipple\t7000\tNEW-8\tOwn stock');
    assert.strictEqual(q.doubts.length, 1, JSON.stringify(q.doubts)); assert.ok(/row 2/i.test(q.doubts[0]) && q.doubts[0].includes('OLD-7') && q.doubts[0].includes('NEW-8') && !/Own stock/.test(q.doubts[0]), q.doubts[0]);
    assert.deepStrictEqual(paste(app, 'Item\tTop (ft)\tSerial no\nLanding nipple\t7000\tOLD-7').doubts, [], 'the same number again');
    // what the reader takes for granted stays a question here: which end is first, which string, columns without headings
    q = paste(app, 'Item\tSerial no\nWireline entry guide\tG1\nLanding nipple\tC1\nProduction packer\tB1\nLanding nipple\tA1'); assert.deepStrictEqual(q.to, ['r2', 'r4', 'r6', 'r8']); assert.ok(q.doubts.some((t) => /bottom up/.test(t)), JSON.stringify(q.doubts));
    q = paste(app, 'String\tItem\tSerial no\nUpper\tProduction packer\tB1\nLower\tLanding nipple\tC1'); assert.ok(q.doubts.some((t) => /holds 2 strings/.test(t)), JSON.stringify(q.doubts));
    // two depths that point to different rows, or stand the wrong way round (review L1-R6)
    start(app); q = paste(app, 'Item\tTop (ft)\tBottom (ft)\tSerial no\nLanding nipple\t7200\t7002\tA'); assert.ok(q.off && q.to[0] === null && /bottom depth .* is above the top depth/.test(q.text), q.text);
    q = paste(app, 'Item\tTop (ft)\tBottom (ft)\tSerial no\nLanding nipple\t7000\t7203\tA'); assert.ok(q.doubts.length === 1 && /top \(7,000\.00 ft\) is that of row 2 and the bottom \(7,203\.00 ft\) that of row 6/.test(q.doubts[0]) && q.to[0] === 'r2', JSON.stringify(q.doubts));
    q = paste(app, 'Item\tTop (ft)\tBottom (ft)\tSerial no\nLanding nipple\t7200\t7203\tA'); assert.deepStrictEqual([q.to, q.doubts], [['r6'], []]);
    q = paste(app, 'Item\tTop (ft)\tBottom (ft)\tSerial no\nLanding nipple\t7200\t7206\tA'); assert.deepStrictEqual([q.to, q.doubts], [['r6'], []], 'the length in the string can be a placeholder');
    // a depth of a row of the same kind with another name: that row is offered, with both names (review L1-R7)
    start(app, { up: { name: 'Upper nipple' } }); q = paste(app, 'Item\tTop (ft)\tSerial no\nLanding nipple\t7000\tA'); assert.deepStrictEqual(q.to, ['r2']); assert.ok(q.doubts.length === 1 && /There stands row 2, called Upper nipple; row 6 \(Landing nipple\) stands at 7,200\.00 ft\. Row 2 gets SN A/.test(q.doubts[0]), JSON.stringify(q.doubts));
    q = paste(app, 'Item\tTop (ft)\tSerial no\nLanding nipple\t7000\tA\nUpper nipple\t7000\tB'); assert.ok(q.to[1] === 'r2' && q.to[0] !== 'r2' && q.doubts.length, 'the row that another line names is not taken');
    // Metric: no imperial unit in the words
    app.win.WTS_units.setSystem('metric'); app.flush(20); q = paste(app, 'Item\tTop (m)\tSerial no\nProduction packer\t2225\tB1'); assert.ok(q.doubts.length === 1 && !UA10.test(q.doubts[0]), JSON.stringify(q.doubts));
  } },
  { name: 'IN3 blank, dash, n/a, various and see list are no serial number; one serial number on several lines is asked', wp: WP, run(app, assert) {
    const E = env.engines({ metric: false }), R = plain(E.C.readTable('Item\tLength (ft)\tSerial no\nPacker\t6\tvarious\nLanding nipple\t2\tsee list\nSliding sleeve\t4\t-\nPup joint\t6\tn/a\nTubing anchor\t3\tV-1', {}));
    assert.deepStrictEqual(R.rows.map((r) => r.serial), ['', '', '', '', 'V-1']); assert.ok(R.notes.some((t) => /various/.test(t) && /see list/.test(t)), JSON.stringify(R.notes));
    start(app); let q = paste(app, 'Item\tLength (ft)\tSerial no\nPacker\t6\tS1\nLanding nipple\t2\tS2\nSliding sleeve\t4\tS1', 'new');
    let t = q.doubts.filter((x) => /S1/.test(x)); assert.strictEqual(t.length, 1, JSON.stringify(q.doubts)); assert.ok(/lines 2 and 4/.test(t[0]), t[0]);
    q = paste(app, 'Tally A-12\nItem\tLength (ft)\tSerial no\nPacker\t6\tS1\nLanding nipple\t2\tS2\nSliding sleeve\t4\tS1', 'new'); assert.ok(q.doubts.some((x) => /lines 3 and 5/.test(x)), JSON.stringify(q.doubts));
    q = paste(app, 'Item\tLength (ft)\tSerial no\nPacker\t6\tvarious\nLanding nipple\t2\tvarious', 'new'); assert.ok(!q.doubts.some((x) => /various/.test(x)));
    q = paste(app, 'Item\tTop (ft)\tSerial no\nProduction packer\t7100\tS1\nLanding nipple\t7200\tS1'); assert.ok(q.doubts.some((x) => /S1/.test(x) && /lines 2 and 3/.test(x)), JSON.stringify(q.doubts));
  } },
  { name: 'IN4 injection strings and line sizes: the numbers land in their own fields; too little is refused with a line that reads', wp: WP, opts: false, run(app, assert) {
    [[false, false], [true, false], [false, true], [true, true]].forEach(([m, dc]) => {
      const E = eng(m, dc), T = (t) => (dc ? t.replace(/(\d|\s|x)\.(\d)/g, (a, b, c) => (b === 'x' || b === ' ' ? b + '0,' : b + ',') + c) : t), w = (m ? 'metric ' : '') + (dc ? 'comma ' : '');
      CAP.forEach(([t, od, id, top, bot, psi, name]) => {
        const r = go(E, T(t), m); assert.ok(r.ok && !r.ask, w + t + '\n' + said(r)); const q = inj(r.M2); assert.strictEqual(q.length, 1, t); const s = q[0];
        assert.ok(near(s.od, od) && near(s.id, id) && near(s.top, top, 0.01) && near(s.bot, bot, 0.01) && near(s.psi, psi, 0.02) && s.kind === 'work' && s.pipe === 'ct' && s.in === 'Tubing' && s.name === (name || 'Injection string'), w + t + ' ' + JSON.stringify(s));
        assert.ok(/an injection string/.test(said(r)) && !/a job string/.test(r.lines[0].text), said(r)); assert.strictEqual(r.M2.lines.length, E.a1.lines.length);
      });
      LINE.forEach(([t, kind, od, id, psi, row]) => { const r = go(E, T(t), m); assert.ok(r.ok, w + t + '\n' + said(r)); const l = r.M2.lines[r.M2.lines.length - 1]; assert.ok(r.M2.lines.length === E.a1.lines.length + 1 && l.kind === kind && near(l.od_in, od) && near(l.id_in, id) && near(l.set_psi, psi, 1e-3) && l.toRow === tub(r.M2).rows[row - 1].id, w + t + ' ' + JSON.stringify(l)); assert.strictEqual(inj(r.M2).length, 0); });
      NO.forEach(([t, code, ...words]) => { const r = go(E, T(t), m); assert.ok(!r.ok && r.M2 === null, w + t + '\n' + said(r)); if (code) assert.strictEqual(r.errors[0].code, code, w + t + '\n' + said(r)); words.forEach((x) => assert.ok(said(r).includes(T(x)), w + t + ' says ' + T(x) + ': ' + said(r))); assert.ok(r.lines.every((l) => l.text.length < 300)); });
    });
    // a number without a unit is read only when one of the two units can be meant; the ledger is a second reader
    const E = eng(false, false); assert.ok(near(inj(go(E, 'capillary string 1/4 in, id 3.86, inside the tubing to 7000 ft').M2)[0].id, 0.152, 1e-4)); assert.ok(near(inj(go(E, 'capillary string 6.35 inside the tubing to 7000 ft, id 3.86 mm').M2)[0].od, 0.25)); assert.strictEqual(go(E, 'capillary string 2 inside the tubing to 7000 ft, id 0.2 in').errors[0].code, 'BAD_UNIT');
    assert.ok(near(inj(go(E, 'capillary string 1/4" OD x 0.152" ID inside the tubing to 7000 ft').M2)[0].id, 0.152)); const odd = go(E, 'capillary string 1/4 x 0.049 in inside the tubing to 7000 ft, valve 1.500 psi'); assert.ok(odd.ask && /For thousands write the number without a mark: 1500/.test(said(odd)), said(odd)); assert.ok(go(E, 'capillary line to row 5, valve 1.500 psi').ask);
    // the lines of the answers read as they stand
    ['capillary string 1/4 x 0.049 in inside the tubing to 7000 ft', 'capillary line 1/4 x 0.049 in to row 3', 'capillary string 1/4 in inside the tubing to 7000 ft, id 0.152 in', 'capillary string 1/4 in inside the tubing to 7000 ft, wall 0.049 in', 'washover pipe at 5000 ft'].forEach((t) => assert.ok(go(E, t).ok, t));
  } },
  { name: 'IN10 sizes that are not likely are asked; lines and tools go on the tubing around an injection string; the offered lines read', wp: WP, opts: false, run(app, assert) {
    const E = eng(false, false), D = 'capillary string 1/4 x 0.049 in inside the tubing to 7000 ft, valve 1500 psi, name DHCI', A = go(E, D).M2, dh = A.strings.filter((s) => s.inject)[0].id, on = (t) => plain(E.C.plan(env.freeze(A), t, { metric: false, sid: dh }));
    const asks = (r) => r.lines.filter((l) => l.kind === 'ask').map((l) => l.text).join(' ');
    // the lines behind "write:" in an answer, planned as they stand (a blank to fill in gets the number of a 1 in pipe)
    const offers = (t) => t.replace(/ (?:Press Enter|\(Row \d+ there).*$/, '').split(/(?:[Ww]rite(?: for example| the row it ends on)?|, or): /).slice(1).map((x) => x.split(/\. (?=[A-Z(])|\.$|, or: /)[0].replace(/\u2039inside diameter\u203a/, '0.4').replace(/\u2039wall\u203a/, '0.05'));
    // review L1-R1, L1-R9: asked whatever the unit, stored as written
    [['capillary string 3/8 in inside the tubing to 7000 ft, id 0.049 in', /Is 0\.049 in the inside diameter .* wall 0\.049 in/], ['capillary string 3/8 in inside the tubing to 7000 ft, id 0.065 in', /wall 0\.065 in/], ['capillary string 1/4 in inside the tubing to 7000 ft, id 0.035 in', /wall 0\.035 in/], ['capillary string 3/8 in inside the tubing to 7000 ft, id 0.049', /wall 0\.049/],
      ['capillary line 1/4 in to row 5, id 0.152 mm', /0\.152 mm .*Check its unit/], ['capillary line to row 5, 3/8 x 0.049 in id', /wall 0\.049 in/], ['capillary string 1/4 in inside the tubing to 7000 ft, wall 0.12 in', /With a wall of 0\.12 in the inside diameter is only 0\.01 in/], ['capillary string 1/4 in inside the tubing to 7000 ft, id 0.245 in', /a wall of only 0\.003 in/],
      ['capillary line 6.35 in to row 5, id 3.86 in', /6\.35 in right, or is it 6\.35 mm/], ['capillary line 30 in to row 5, id 29 in', /30 in right/]].forEach(([t, re]) => { const r = go(E, t); assert.ok(r.ok && r.ask && re.test(asks(r)), t + '\n' + said(r)); });
    ['capillary string 1/4 in inside the tubing to 7000 ft, id 0.18 in', 'capillary line 1/4 in to row 5, wall 0.065 in', 'capillary line 1/8 in to row 5, id 0.069 in', 'capillary string 1 in inside the tubing to 7000 ft, wall 0.109 in', 'capillary line 6.35 mm to row 5, id 3.86 mm'].forEach((t) => { const r = go(E, t); assert.ok(r.ok && !r.ask, t + '\n' + said(r)); });
    assert.ok(/or its wall/.test(asks(on('set id of DHCI to 0.049 in'))), said(on('set id of DHCI to 0.049 in')));
    // a well that holds such a size is described and read back
    const Q = plain(go(E, 'capillary line 6.35 in to row 5, id 0.2 in').M2), W = go(E, 'capillary string 3/8 in inside the tubing to 7000 ft, id 0.049 in', false, Q).M2, d = plain(E.C.describe(W, {})), b = plain(E.C.plan(E.S.blank(), d.text, {})); assert.ok(b.ok, said(b)); assert.ok(near(inj(b.M2)[0].id, 0.049) && near(b.M2.lines[b.M2.lines.length - 1].id_in, 0.2), d.text);
    // review L1-R2: rows are those of the tubing, and that is said; the injection string takes no line
    const T5 = tub(A).rows[4].id; [['capillary line 1/4 x 0.049 in to row 5, valve 1500 psi', T5], ['capillary line 1/4 x 0.049 in to row 1, valve 1500 psi', tub(A).rows[0].id], ['control line to row 5', T5]].forEach(([t, row]) => { const r = on(t), l = r.ok && r.M2.lines[r.M2.lines.length - 1]; assert.ok(r.ok && !r.ask && l.toRow === row && l.sid === tub(A).id && /counted on Tubing/.test(said(r)), t + '\n' + said(r)); });
    let r = on('capillary line 1/4 x 0.049 in to row 1 of DHCI'); assert.ok(!r.ok && /strapped outside the tubing/.test(said(r)), said(r)); assert.ok(E.S.injection(on('capillary line 1/4 x 0.049 in to row 5').M2, null).some((x) => x.how === 'strapped' && x.md_ft > 7000), 'the line ends at its row of the tubing');
    // review L1-R3: a tool goes on the tubing; on the injection string when the line says so, and asked where a row or an end is counted on it
    ['landing nipple at 6000 ft', 'landing nipple at 7100 ft'].forEach((t) => { r = on(t); assert.ok(r.ok && /goes on Tubing, not into DHCI/.test(said(r)), t + '\n' + said(r)); assert.deepStrictEqual(r.M2.strings.filter((s) => s.inject)[0].rows, A.strings.filter((s) => s.inject)[0].rows); assert.strictEqual(tub(r.M2).rows.length, tub(A).rows.length + 2); });
    r = on('landing nipple at 6000 ft on DHCI'); assert.ok(r.ok && r.M2.strings.filter((s) => s.inject)[0].rows.length === 3, said(r)); assert.ok(/go on DHCI, the injection string/.test(asks(on('landing nipple 10 ft above the bottom'))));
    const V = go(E, 'velocity string 1.9 from 330 ft to 7000 ft').M2, vs = V.strings.filter((s) => s.in)[0].id; r = plain(E.C.plan(env.freeze(V), 'landing nipple at 6000 ft', { metric: false, sid: vs })); assert.ok(r.ok && /on Velocity string/.test(said(r)) && !/not into/.test(said(r)), 'any other string inside as in 6.0: ' + said(r));
    // the well with a tool on the injection string is described and read back: the tool stays there
    { const N = on('landing nipple at 6000 ft on DHCI').M2, t = plain(E.C.describe(N, {})).text, z = plain(E.C.plan(E.S.blank(), t, {})); assert.ok(z.ok, said(z)); const k = (M) => M.strings.map((s) => s.name + ': ' + s.rows.map((x) => x.kind + ' ' + x.len_ft.toFixed(2)).join(', ')); assert.deepStrictEqual(k(z.M2), k(N), t); }
    // review L1-R8 and L1-R10: the question about wash pipe comes first; the offered lines read
    ['wash pipe, length 30 ft', 'wash pipe', 'add a wash pipe, length 30 ft'].forEach((t) => { r = go(E, t); assert.ok(!r.ok && /inside a screen, or washover pipe for fishing/.test(said(r)), said(r)); });
    [[go, 'wash pipe, length 30 ft', 1], [on, 'control line to row 1 of DHCI', 0], [go, 'capillary string 1/4 in inside the tubing to 7000 ft', 2], [go, 'capillary string 1 in inside the tubing to 7000 ft', 2], [go, 'capillary line 1 in to row 5', 2], [go, 'capillary string 1/4 to 7000 ft', 1], [go, 'capillary string 1 in to 7000 ft', 1], [go, 'capillary line 1/4 to 7100 ft', 2], [go, 'capillary line 1 in to 7100 ft', 2], [go, 'injection tubing 3-1/2" 9.3# to 9000 ft', 2],
      [on, 'capillary line 1/4 x 0.049 in to 7100 ft', 2], [on, 'DHCI 1/4 in', 2]].forEach(([fn, t, n]) => { r = fn === go ? go(E, t) : on(t); const o = offers(said(r)); assert.ok(r.lines.every((l) => l.text.length < 300), t + ' ' + r.lines.map((l) => l.text.length)); assert.ok(!r.ok && o.length >= n && !/\s,/.test(said(r)), t + ' ' + JSON.stringify(o) + '\n' + said(r)); o.forEach((x) => { const z = fn === go ? go(E, x) : on(x); assert.ok(z.ok, t + ' offers ' + x + '\n' + said(z)); }); });
    assert.ok(on('control line to row 2 of string 5').ok && go(E, 'washover pipe').ok);
    assert.ok(!/0\.152/.test(said(go(E, 'capillary string 1 in inside the tubing to 7000 ft'))));
  } },
  { name: 'IN5 the injection string that is there; described and read back; without the flag as in 6.0', wp: WP, opts: false, run(app, assert) {
    const E = eng(false, false), ONE = 'injection string 3/8 in inside the tubing from 330 ft to 7000 ft, id 0.277 in, valve 1500 psi, name DHCI', A = go(E, ONE).M2;
    const one = (t) => { const r = go(E, t, false, A); assert.ok(r.ok, t + '\n' + said(r)); const q = inj(r.M2); assert.strictEqual(q.length, 1, t); return q[0]; };
    assert.strictEqual(one('injection string to 6500 ft').bot, 6500); assert.strictEqual(one('DHCI to 6500 ft').bot, 6500); assert.strictEqual(one('capillary string, valve 2000 psi').psi, 2000); assert.strictEqual(one('DHCI, no valve').psi, null); assert.strictEqual(one('DHCI from 400 ft').top, 400);
    assert.strictEqual(one(ONE).psi, 1500); assert.strictEqual(inj(go(E, 'pull the capillary string', false, A).M2).length, 0); assert.strictEqual(go(E, 'coiled tubing to 5000 ft', false, A).errors[0].code, 'OVERLAP', 'the words of a job string do not mean it');
    // describe: both forms, both unit systems, both number formats, also with sizes that are not known
    [[false, false], [true, false], [false, true], [true, true]].forEach(([m, dc]) => {
      const X = eng(m, dc), T = (t) => (dc ? t.replace(/(\d)\.(\d)/g, '$1,$2') : t); let M = go(X, T(ONE), m).M2;
      ['capillary line 1/4 x 0.049 in to row 5, valve 1500 psi, name CI', 'new capillary string 1/2 in, wall 0.049 in, inside the tubing to 300 ft', 'control line 1/4 in to the packer, id 0.18 in'].forEach((t) => { const r = go(X, T(t), m, M); assert.ok(r.ok, said(r)); M = r.M2; });
      [M, (() => { const Q = plain(M), s = Q.strings.filter((x) => x.inject)[0]; s.pipe.id_in = null; s.rows.forEach((r) => { delete r.id_in; }); Q.lines[Q.lines.length - 1].id_in = undefined; return plain(X.S.normalize(plain(Q)).M); })()].forEach((W, i) => {
        const d = plain(X.C.describe(W, { metric: m })), r = plain(X.C.plan(X.S.blank(), d.text, { metric: m })); assert.ok(/injection string inside string \d+ from/.test(d.text) && /valve/.test(d.text), d.text); assert.ok(r.ok, said(r) + '\n' + d.text);
        const L = (Z) => Z.lines.map((l) => [l.kind, l.name, l.side, l.od_in, l.id_in, l.set_psi].map((v) => (typeof v === 'number' ? Math.round(v * 1e5) / 1e5 : v || null))), Q = (Z) => inj(Z).map((s) => Object.keys(s).map((k) => (typeof s[k] === 'number' ? Math.round(s[k] * 1e5) / 1e5 : s[k])));
        assert.deepStrictEqual(Q(r.M2), Q(W), 'case ' + i + '\n' + d.text); assert.deepStrictEqual(L(r.M2), L(W), 'case ' + i + '\n' + d.text);
      });
    });
    // a model without the forms is described as before, and an older engine refuses them
    const O = env.engines({ metric: false, files: LIBS }); O.S.FEATURES.velocityTemplate = true; delete O.S.INJECT; const B = plain(O.L.SAMPLES.a1.build()), z = (t) => plain(O.C.plan(B, t, { metric: false, sid: tub(B).id }));
    const z2 = (t, M) => plain(O.C.plan(env.freeze(M), t, { metric: false, sid: tub(M).id }));
    assert.strictEqual(z('capillary string 1/4 x 0.049 in inside the tubing to 7000 ft').errors[0].code, 'UNKNOWN_ITEM'); assert.ok(!z('capillary line 1/4 x 0.049 in to row 5').ok); assert.ok(z('capillary line to row 5').ok);
    // a well of 6.0 with a string that is only called so: the words mean that string, as they did
    [['velocity string 1.9 from 330 ft to 7000 ft', 'velocity string'], [null, 'tubing']].forEach(([mk, was]) => ['Capillary string', 'Injection string'].forEach((name) => { let M = E.a1; if (mk) M = go(E, mk).M2; M = plain(M); M.strings.filter((s) => s.role === 'tubing' && (mk ? s.in : !s.in))[0].name = name; ['to 6900 ft', 'to 7650 ft'].forEach((d) => { const a = go(E, name.toLowerCase() + ' ' + d, false, M), b = z2(name.toLowerCase() + ' ' + d, M); assert.deepStrictEqual([a.ok, a.lines, a.M2], [b.ok, b.lines, b.M2], name + ' ' + d + ' ' + was); if (d === 'to 7650 ft') assert.ok(a.ok, said(a)); }); }));
    // wash pipe in a table is asked, washover pipe is not
    const R = plain(E.C.readTable('Item\tLength (ft)\nWash pipe\t30\nWashover pipe\t30', {})); assert.deepStrictEqual(R.rows.map((r) => r.kind), [null, 'washpipe']); assert.ok(/inside a screen/.test(R.issues[0].text));
  } },
  { name: 'IN6 the generator form inject: 400 lines, nothing silent', wp: WP, opts: false, run(app, assert) {
    const G = require('./_schem-gen-lines.js'), of = G.formEngines(), n = {}; for (let i = 0; i < 400; i++) { const c = G.makeForm(610001 + i, 'inject'), J = G.judgeForm(of, c); n[J.verdict] = (n[J.verdict] || 0) + 1; assert.ok(J.verdict !== 'silent', c.text + ' ' + J.why + '\n' + J.lines.map((l) => l.text).join('\n')); }
    assert.ok(n.right > 150, JSON.stringify(n));
  } },
  { name: 'IN7 ditto marks: the cell above when it is certain, asked on another kind of item or in a length, refused where nothing stands above', wp: WP, run(app, assert) {
    const E = eng(false, false), rd = (t, x) => plain(E.C.readTable(t, x || {})), H = 'Item\tOD (in)\tID (in)\tWeight (lb/ft)\tGrade\tConnection\tMaker\tPart no\tModel\tLength (ft)\n', T0 = 'Tubing\t3-1/2\t2.992\t9.3\tL80\tEUE\tOwn stock\tT-7\tM1\t100';
    ['"', "''", '\u201d', '\u2033', 'ditto', 'Ditto', 'do', 'do.', '-do-'].forEach((d) => {
      const R = rd(H + T0 + '\n' + new Array(9).fill(d).join('\t') + '\t200\n' + new Array(9).fill(d).join('\t') + '\t31'); assert.deepStrictEqual(R.issues, [], d); assert.deepStrictEqual(R.doubts, [], d);
      R.rows.forEach((r) => assert.deepStrictEqual([r.kind, r.od_in, r.id_in, r.wt_ppf, r.grade, r.conn, r.maker, r.partNo, r.equip], ['tubing', 3.5, 2.992, 9.3, 'L80', 'EUE', 'Own stock', 'T-7', 'M1'], d)); assert.deepStrictEqual(R.rows.map((r) => r.len_ft), [100, 200, 31]);
      assert.ok(R.notes.some((t) => /^18 ditto marks were read as the cells above them/.test(t)), JSON.stringify(R.notes));
    });
    // asked: a tool under a pipe, a length
    let R = rd('Item\tOD (in)\tLength (ft)\nTubing 3-1/2" 9.3#\t3.5\t100\nPacker\t"\t6'); assert.strictEqual(R.doubts.length, 1, JSON.stringify(R.doubts)); assert.ok(/Packer/.test(R.doubts[0].text) && /3\.5/.test(R.doubts[0].text) && /another kind of item/.test(R.doubts[0].text), R.doubts[0].text);
    R = rd('Item\tOD (in)\tLength (ft)\nPacker\t5.9\t6\nLanding nipple\t"\t"'); assert.strictEqual(R.doubts.length, 1); assert.ok(/"6" under "Length \(ft\)"/.test(R.doubts[0].text) && !/5\.9/.test(R.doubts[0].text), R.doubts[0].text); assert.deepStrictEqual(R.rows.map((r) => [r.od_in, r.len_ft]), [[5.9, 6], [5.9, 6]]);
    // refused: the first line, below an empty line, a total or an empty cell, and under a depth, a running total or a serial number
    const no = (t, row, re, x) => { const Q = rd(t, x); assert.ok(!Q.ok && Q.issues.some((i) => i.row === row && re.test(i.text)), t + ' ' + JSON.stringify(Q.issues)); };
    no('Item\tOD (in)\tLength (ft)\nPacker\t"\t6', 2, /nothing stands above it/); no('Item\tOD (in)\tLength (ft)\nPacker\t5.9\t6\n\nLanding nipple\t"\t2', 3, /an empty line stands above it/); no('Item\tOD (in)\tLength (ft)\nPacker\t5.9\t6\nTotal\t\t6\nLanding nipple\t"\t2', 4, /a total stands above it/);
    no('Item\tOD (in)\tLength (ft)\nPacker\t5.9\t6\nLanding nipple\t\t2\nLanding nipple\t"\t2', 4, /the cell above it is empty/); no('Item\tTop (ft)\tBottom (ft)\nPacker\t100\t106\nLanding nipple\t"\t108', 3, /same depth/); no('Item\tLength (ft)\tCumulative\nPacker\t6\t6\nLanding nipple\t2\t"', 3, /same depth/); no('Item\tLength (ft)\tSerial no\nPacker\t6\tS1\nLanding nipple\t2\tditto', 3, /one item/);
    // in the order of the paste, also when the rows are turned round; behind repeated headings; an inch mark in the row of units is a unit
    R = rd('Item\tOD (in)\tTop (ft)\tBottom (ft)\nTubing\t2.875\t100\t200\n"\t"\t50\t100\nTubing\t3.5\t0\t50'); assert.deepStrictEqual(R.rows.map((r) => [r.od_in, r.top_ft]), [[3.5, 0], [2.875, 50], [2.875, 100]]);
    R = rd('Item\tOD\tLength\n\t"\tft\nTubing\t3.5\t100\nItem\tOD\tLength\n"\t"\t40'); assert.deepStrictEqual(R.rows.map((r) => [r.kind, r.od_in, r.len_ft]), [['tubing', 3.5, 100], ['tubing', 3.5, 40]]);
    // the dialog shows the values, and knows of an empty line between the rows and of lines above the headings
    start(app); let q = paste(app, 'Tally A-12\nItem\tOD (in)\tLength (ft)\nPacker\t5.9\t6\nLanding nipple\t"\t2', 'new'); assert.ok(!q.off && /One ditto mark/.test(q.text), q.text); assert.strictEqual(q.X.rows[1].r.od_in, 5.9);
    q = paste(app, 'Tally A-12\n\nItem\tOD (in)\tLength (ft)\nPacker\t5.9\t6\n\nLanding nipple\t"\t2', 'new'); assert.ok(q.off && /an empty line stands above it/.test(q.text), q.text);
    const G = require('./_schem-gen-tables.js'), n = {}; for (let i = 0; i < 25; i++) { const c = G.make(8200001 + i, { kind: 'tally', ditto: true, singles: true, jtName: false }), r = G.judge(app, c); n[r.outcome] = (n[r.outcome] || 0) + 1; assert.ok(!/silent|dropped|crash/.test(r.outcome), c.seed + ' ' + JSON.stringify(r.diffs.slice(0, 2))); } assert.ok(n.right > 8, JSON.stringify(n));
  } },
  { name: 'IN8 X, R, XN and RN nipples, typed and in a table; a no-go nipple with a seal bore and no ID is asked', wp: WP, opts: false, run(app, assert) {
    const E = eng(false, false), rowOf = (r) => tub(r.M2).rows.filter((x) => x.opts && x.opts.profile)[0];
    [['XN nipple at 7000 ft', 'nogo', 'XN', 'XN nipple'], ['run RN nipple at 7000 ft', 'nogo', 'RN', 'RN nipple'], ['X nipple at 7000 ft', 'nipple', 'X', 'X nipple'], ['R landing nipple 30 ft above the packer', 'nipple', 'R', 'R landing nipple'], ['XN nipple at 7000 ft, name "XN 2.75"', 'nogo', 'XN', 'XN 2.75'], ['X nipple at 7000 ft, seal bore 2.75 in', 'nipple', 'X', 'X nipple']].forEach(([t, kind, prof, name]) => {
      const r = go(E, t); assert.ok(r.ok && r.ask, t + '\n' + said(r)); const x = rowOf(r); assert.deepStrictEqual([x.kind, x.opts.profile, x.name, x.id_in], [kind, prof, name, undefined], t); assert.strictEqual(r.lines.filter((l) => l.kind === 'ask').length, 1, said(r));
      const again = go(E, prof + ' nipple at 6000 ft', false, r.M2); assert.ok(again.ok && !again.ask, 'asked at first use only: ' + said(again));
    });
    // the seal bore is never the smallest bore of a no-go nipple
    let r = go(E, 'XN nipple at 7000 ft, seal bore 2.75 in'); assert.ok(r.ask && /no-go bore not entered: the smallest bore can be less than 2\.75 in/.test(said(r)), said(r)); assert.deepStrictEqual([rowOf(r).sealBore_in, rowOf(r).id_in], [2.75, undefined]);
    r = go(E, 'XN nipple at 7000 ft, seal bore 2.75 in, id 2.635 in'); assert.ok(!/not entered: the smallest/.test(said(r))); assert.deepStrictEqual([rowOf(r).sealBore_in, rowOf(r).id_in], [2.75, 2.635]);
    assert.ok(/no-go bore not entered/.test(said(go(E, 'no-go nipple at 7000 ft, seal bore 2.75 in')))); assert.ok(/no-go bore not entered/.test(said(go(E, 'set seal bore of the no-go nipple to 2.75 in', false, go(E, 'no-go nipple at 7000 ft').M2)))); assert.ok(!go(E, 'no-go nipple at 7000 ft').ask);
    // refused, with lines that read
    [['XN nipple 2.75 at 7000 ft', 'BAD_NUMBER', ['seal bore 2.75 in, id \u2039no-go bore\u203a in', 'name "XN 2.75"']], ['X nipple 2.75 at 7000 ft', 'BAD_NUMBER', ['X nipple at 7000 ft, seal bore 2.75 in', 'name "X 2.75"']], ['2.75" R nipple at 7000 ft', 'BAD_NUMBER', ['R nipple at 7000 ft, seal bore 2.75"']], ['XN at 7000 ft', 'UNKNOWN_ITEM', ['XN nipple at 7000 ft']], ['XN 2.75 at 7000 ft', 'UNKNOWN_ITEM', ['XN nipple at 7000 ft']], ['QN nipple at 7000 ft', 'UNKNOWN_ITEM', []], ['1 x landing nipple at 7000 ft', 'BAD_NUMBER', ['The number "1" was not used']], ['XN nipple', 'NO_DEPTH', ['XN nipple at']]].forEach(([t, code, words]) => { const q = go(E, t); assert.ok(!q.ok && q.errors[0].code === code, t + '\n' + said(q)); words.forEach((w) => assert.ok(said(q).includes(w), t + ' says ' + w + ': ' + said(q))); });
    ['X nipple at 7000 ft, seal bore 2.75 in', 'X nipple at 7000 ft, name "X 2.75"', 'XN nipple at 7000 ft, name "XN 2.75"', 'profile nipple at 7000 ft'].forEach((t) => assert.ok(go(E, t).ok, t));
    // described with its letters and read back
    [[false, false], [true, true]].forEach(([m, dc]) => { const X = eng(m, dc), M = go(X, (dc ? 'XN nipple at 7000 ft, seal bore 2,75 in, id 2,635 in' : 'XN nipple at 7000 ft, seal bore 2.75 in, id 2.635 in'), m).M2, d = plain(X.C.describe(M, { metric: m })), b = plain(X.C.plan(X.S.blank(), d.text, { metric: m })); assert.ok(/profile XN/.test(d.text) && !d.left.some((t) => /profile/.test(t)), d.text); assert.ok(b.ok, said(b)); const x = rowOf(b); assert.ok(x.kind === 'nogo' && x.name === 'XN nipple' && x.opts.profile === 'XN' && near(x.sealBore_in, 2.75) && near(x.id_in, 2.635), JSON.stringify(x)); });
    // a table: one doubt for the letters, one for the no-go bore
    const R = plain(E.C.readTable('Item\tOD (in)\tID (in)\tSeal bore (in)\tLength (ft)\nXN nipple\t4.5\t\t2.75\t1.5\nX nipple 2.813\t4.5\t2.813\t2.813\t1.5\nRN nipple\t4\t2.6\t2.75\t1\nQN nipple\t4\t2.6\t\t1', {}));
    assert.deepStrictEqual(R.rows.map((x) => x.kind), ['nogo', 'nipple', 'nogo', null]); assert.deepStrictEqual(R.rows.slice(0, 3).map((x) => [x.row.name, x.row.opts.profile, x.row.sealBore_in, x.row.id_in === undefined ? null : x.row.id_in]), [['XN nipple', 'XN', 2.75, null], ['X nipple 2.813', 'X', 2.813, 2.813], ['RN nipple', 'RN', 2.75, 2.6]]);
    assert.strictEqual(R.doubts.filter((d) => /is taken as a/.test(d.text)).length, 1); assert.strictEqual(R.doubts.filter((d) => /No-go bore not entered: the smallest bore can be less than 2\.75 in at "XN nipple"/.test(d.text)).length, 1, JSON.stringify(R.doubts)); assert.ok(R.doubts.some((d) => /"2\.813" in "X nipple 2\.813" is kept in the name only/.test(d.text)));
    // a seal bore is no pipe size: never taken to the nearest one, in a cell with its unit, under a heading with it, or bare
    [['Seal bore', '47.63 mm', 1.875], ['Seal bore (mm)', '47.63', 1.875], ['Seal bore', '47.63', 1.875], ['Seal bore', '71.45', 2.813], ['Seal bore (mm)', '71.45', 2.813], ['Seal bore (mm)', '31.75', 1.25], ['Seal bore', '31.75', 1.25]].forEach(([h, v, want]) => { const Q = plain(eng(true, false).C.readTable('Item\tOD (mm)\t' + h + '\tLength (m)\nLanding nipple\t114.3\t' + v + '\t0.5', { metric: true })); assert.ok(Q.issues.length === 0 && near(Q.rows[0].row.sealBore_in, want, 0.0015), h + ' ' + v + ' ' + JSON.stringify([Q.rows[0].row, Q.issues])); });
    { const Q = plain(E.C.readTable('Item\tOD\tSeal bore\tLength (ft)\nLanding nipple\t2.5\t1.25\t2', {})); assert.ok(Q.issues.length === 0 && Q.rows[0].row.sealBore_in === 1.25, JSON.stringify(Q.issues)); }
    // the no-go bore is smaller than the seal bore, and the letters fit the nipple: asked where they do not (review L1-R4, L1-R5); a stored one reads back
    const askOf = (r) => r.lines.filter((l) => l.kind === 'ask').map((l) => l.text).join(' '), N0 = go(E, 'no-go nipple at 7000 ft, seal bore 2.75 in').M2;
    [['XN nipple at 7000 ft, seal bore 2.75 in, id 2.75 in', /no-go bore 2\.75 in is not smaller than the seal bore 2\.75 in/], ['XN nipple at 7000 ft, seal bore 2.75 in, id 2.85 in', /no-go bore 2\.85 in is not smaller/], ['set id of the no-go nipple to 2.75 in', /not smaller/, N0], ['landing nipple at 7000 ft, profile XN, seal bore 2.75 in', /XN is the profile of a no-go nipple/],
      ['set profile of row 8 to XN', /XN is the profile of a no-go nipple/], ['XN nipple at 7000 ft, profile R', /the name says XN and the profile R/], ['set profile of the no-go nipple to X', /X is the profile of a nipple without a no-go/, N0]].forEach(([t, re, M]) => { const q = go(E, t, false, M); assert.ok(q.ok && q.ask && re.test(askOf(q)), t + '\n' + said(q)); if (!M) { const b = plain(E.C.plan(E.S.blank(), plain(E.C.describe(q.M2, {})).text, {})); assert.ok(b.ok && rowOf(b).opts.profile === rowOf(q).opts.profile && rowOf(b).id_in === rowOf(q).id_in, said(b)); } });
    ['landing nipple at 7000 ft, profile X', 'set profile of row 8 to R', 'sliding sleeve at 7000 ft, profile X', 'no-go nipple at 7000 ft, profile XN, seal bore 2.75 in, id 2.635 in'].forEach((t) => { const q = go(E, t); assert.ok(q.ok && !q.ask, said(q)); }); assert.ok(!go(E, 'set id of the no-go nipple to 2.6 in', false, N0).ask);
    { const Q = plain(E.C.readTable('Item\tOD (in)\tID (in)\tSeal bore (in)\tLength (ft)\nNo-go nipple\t4.5\t2.85\t2.75\t1.5\nNo-go nipple\t4.5\t2.6\t2.75\t1.5', {})); assert.ok(Q.doubts.length === 1 && /no-go bore 2\.85 in of "No-go nipple" is not smaller than its seal bore 2\.75 in/.test(Q.doubts[0].text), JSON.stringify(Q.doubts)); }
    { const q = go(E, 'add 2 XN nipples'); assert.ok(!q.ok && /write one line for each/.test(said(q)) && !/nominal/.test(said(q)), said(q)); }
    const G = require('./_schem-gen-lines.js'), of = G.formEngines(); for (let i = 0; i < 400; i++) { const c = G.makeForm(620001 + i, 'nipple'), J = G.judgeForm(of, c); assert.ok(J.verdict !== 'silent', c.text + ' ' + J.why); }
  } },
  { name: 'IN9 a casing programme, two strings and one depth per item: refused with the way out', wp: WP, opts: false, run(app, assert) {
    [false, true].forEach((m) => { const E = eng(m, false), u = m ? 'm' : 'ft', no = (t, re) => { const R = plain(E.C.readTable(t, { metric: m })); assert.ok(!R.ok && re.test(R.issues[0].text) && R.issues[0].text.length < 300, t + ' ' + JSON.stringify(R.issues)); }, P = /^This looks like a casing programme.*one line per string in Describe it/;
      ['Casing size\tWeight\tSetting depth (' + u + ')\n13-3/8\t68\t2000\n9-5/8\t47\t2500', 'Size\tWeight\tGrade\tSetting depth (' + u + ')\n13-3/8\t68\tK55\t2000\n9-5/8\t47\tL80\t2500', 'String\tSize\tShoe (' + u + ')\nSurface casing\t13-3/8\t2000\nProduction casing\t9-5/8\t2500', 'Casing\tSize\tSet depth (' + u + ')\nSurface\t13-3/8\t2000\nProduction\t9-5/8\t2500',
        'Casing size (in)\tTop (' + u + ')\tBottom (' + u + ')\n13-3/8\t0\t2000\n9-5/8\t0\t2500', 'Hole\tSize\tTOC (' + u + ')\tSetting depth (' + u + ')\n17-1/2\t13-3/8\t0\t2000\n12-1/4\t9-5/8\t1500\t2500'].forEach((t) => no(t, P));
      no('Item\tOD (in)\tDepth (' + u + ')\nPacker\t5.9\t2100\nLanding nipple\t4\t2150', /one line per item in Describe it, for example: packer at/); no('Item\tOD (in)\tSetting depth (' + u + ')\nPacker\t5.9\t2100\nLanding nipple\t4\t2150', /one line per item in Describe it/);
      no('Item\tLength (' + u + ')\nCasing string\t\nCasing 9-5/8 47#\t2500\nTubing string\t\nTubing 3-1/2 9.3#\t2100', /one line per string in Describe it/);
      // a tally of one casing string with those words is still a tally
      const R = plain(E.C.readTable('Item\tOD (in)\tWeight (lb/ft)\tLength (' + u + ')\tSetting depth (' + u + ')\nCasing\t9.625\t47\t2400\t2400\nFloat shoe\t9.625\t\t0.5\t2400.5', { metric: m })); assert.strictEqual(R.issues.length, 0, JSON.stringify(R.issues));
      assert.strictEqual(plain(E.C.plan(E.S.blank(), '9-5/8" 47 lb/ft casing to 8500 ft, cemented to 5000 ft', { metric: m })).ok, true, 'the example reads');
    });
  } },
  { name: 'IN11 "inside diameter" is never the place inside the tubing: refused with the line written out; "with valve" behind a row; offered depths (review of 6.1, TYPED-1, 2, 4, 5)', wp: WP, opts: false, run(app, assert) {
    [[false, false], [true, false], [false, true]].forEach(([m, dc]) => {
      const E = eng(m, dc), D = (t) => (dc ? t.replace(/(\d)\.(\d)/g, '$1,$2') : t);
      // [typed, words of the answer, the line it offers as it reads]
      const L = [['capillary line 1/4 in to row 5, inside diameter 0.152 in', 'capillary line 1/4 in to row 5, id 0.152 in.'], ['capillary line 1/4 in inside diameter 0.152 in to row 5', 'capillary line 1/4 in id 0.152 in to row 5.'],
        ['capillary line 1/4 in to row 5 inside diameter 0.152 in', 'capillary line 1/4 in to row 5, id 0.152 in.'], ['capillary line 6.35 mm to row 5, inside diameter 3.86 mm', 'capillary line 6.35 mm to row 5, id 3.86 mm.'], ['capillary line 1/4 in to the packer, inside dia. 0.152 in', 'capillary line 1/4 in to the packer, id 0.152 in.'],
        ['capillary line 1/4 in to 7000 ft, inside diameter 0.152 in', 'capillary string 1/4 in inside the tubing to 7000 ft, id 0.152 in.'], ['capillary string 1/4 in to 7000 ft, inside diameter 0.152 in', 'capillary line 1/4 in to row 3, id 0.152 in.'],
        ['capillary line 1/4 x 0.049 in to row 5 with valve 1500 psi', 'capillary line 1/4 x 0.049 in to row 5, valve 1500 psi.'], ['capillary line 1/4 x 0.049 in to the packer with valve setting 2450 psi', 'capillary line 1/4 x 0.049 in to the packer, valve setting 2450 psi.'],
        ['injection string 1/4 x 0.049 in inside the tubing from 7000 ft', m ? 'to 2233.6 m.' : 'to 7300 ft.']];
      L.forEach(([t, out]) => [t, t.toUpperCase()].forEach((x) => { const r = go(E, D(x), m); assert.ok(!r.ok && r.M2 === null, x + '\n' + said(r)); assert.ok(said(r).toLowerCase().includes(D(out).toLowerCase()), x + ' offers ' + D(out) + ': ' + said(r)); if (!/^to /.test(out)) assert.ok(go(E, D(out.slice(0, -1)), m).ok, out); }));
      // with the place written, or for a line that is never inside, the words are read
      [['capillary string 1/4 in inside the tubing to 7000 ft, inside diameter 0.152 in', 1], ['capillary string 1/4 in inside diameter 0.152 in inside the tubing to 7000 ft', 1], ['control line 1/4 in to row 5, inside diameter 0.152 in', 0]].forEach(([t, n]) => { const r = go(E, D(t), m); assert.ok(r.ok, t + '\n' + said(r)); assert.strictEqual(inj(r.M2).length, n); assert.ok(near(n ? inj(r.M2)[0].id : r.M2.lines[r.M2.lines.length - 1].id_in, 0.152, 1e-4), t); });
    });
    const E = eng(false, false); let r = go(E, 'landing nipple at 3000 ft, profile XN'); assert.ok(r.ask && said(r).includes('no-go nipple at 3000 ft, profile XN.'), said(r)); assert.ok(go(E, 'no-go nipple at 3000 ft, profile XN').ok);
    r = go(E, 'set profile of row 8 to XN'); assert.ok(r.ask && said(r).includes('replace row 8 with no-go nipple, profile XN.'), said(r)); r = go(E, 'replace row 8 with no-go nipple, profile XN'); assert.ok(r.ok && tub(r.M2).rows[7].kind === 'nogo' && tub(r.M2).rows[7].opts.profile === 'XN', said(r));
    assert.ok(said(go(E, 'XN nipple at 3000 ft, seal bore 2.75')).includes('the seal bore 2.75 is read in inches'));
    const G = require('./_schem-gen-lines.js'), of = G.formEngines(); for (let i = 0; i < 400; i++) { const c = G.makeForm(630001 + i, 'inject', { words: true }), J = G.judgeForm(of, c); assert.ok(J.verdict !== 'silent', c.text + ' ' + J.why + '\n' + J.lines.map((l) => l.text).join('\n')); }
  } },
  { name: 'IN12 "Fill in numbers": a line without a number in a table with numbers takes its row and stores nothing; a line that is left out keeps its place (review of 6.1, TYPED-3)', wp: WP, run(app, assert) {
    start(app); ['-', '', 'n/a', 'various', 'see list'].forEach((w) => { const q = paste(app, 'Item\tSerial no\nLanding nipple\t' + w + '\nLanding nipple\tSN-222'); assert.deepStrictEqual(q.to, ['r2', 'r6'], w); assert.ok(ends(q), w + ' ' + q.text); });
    let q = paste(app, 'Item\tSerial no\nLanding nipple\t-\nLanding nipple\tSN-222'); press(app, q); press(app, q); assert.deepStrictEqual(serials(app), { r6: 'SN-222' });
    start(app); q = paste(app, 'Item\tSerial no\nLanding nipple\tX\nLanding nipple\tSN-222'); const X = app.win.WTS_schem_ext.tally.test; app.click(q.d.querySelector('[data-k^="p.skip"]') || q.d.querySelector('[data-act="ptskip"]')); app.flush(10);
    const Y = X.pasteNow(); assert.deepStrictEqual(Array.from(Y.rows, (y) => [!!y.skip, y.to ? y.to.id : null]), [[true, null], [false, 'r6']]); assert.strictEqual(Y.doubts.length, 0, JSON.stringify(Array.from(Y.doubts, (d) => d.text)));
    // nothing to store at all: said as before
    q = paste(app, 'Item\tSerial no\nLanding nipple\t-\nLanding nipple\tn/a'); assert.ok(q.off, q.text);
  } },
  { name: 'IN13 "Fill in numbers": a table listed from the bottom up is seen from the lines of the other kinds and asked with the rows named; in the order of the string nothing is asked (review of 6.1, TYPED2-1)', wp: WP, run(app, assert) {
    const put = () => { start(app); const M = plain(P(app).model()), t = tub(M), T = (n, len) => ({ id: 'r' + n, kind: 'tubing', name: 'Tubing', len_ft: len, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3 }), x = (n, kind, name, len) => ({ id: 'r' + n, kind, name, len_ft: len });
      t.rows = [T(1, 1243), x(2, 'glmandrel', 'Gas lift mandrel', 8), T(3, 642), x(4, 'glmandrel', 'Gas lift mandrel', 8), T(5, 560), x(6, 'packer', 'Production packer', 6), T(7, 133), x(8, 'nipple', 'Landing nipple', 2), T(9, 4998)]; P(app).load(app.win.WTS_schem.normalize(M).M, 'test'); P(app).view('tally'); app.flush(10); };
    put(); assert.ok(tub(P(app).model()).rows.filter((r) => /mandrel/i.test(r.name)).length === 2, JSON.stringify(tub(P(app).model()).rows.map((r) => r.kind)));
    const say = /runs from the bottom up: row 2 \(Gas lift mandrel at 1,243[^)]*\) gets SN GLM-UPPER; row 4 \([^)]*\) gets SN GLM-LOWER/, right = { r2: 'GLM-UPPER', r4: 'GLM-LOWER', r6: 'PK-1', r8: 'LN-1' };
    const A = [['Landing nipple', 'LN-1'], ['Production packer', 'PK-1'], ['Gas lift mandrel', 'GLM-LOWER'], ['Gas lift mandrel', 'GLM-UPPER']];
    const tA = 'Item\tSerial no\n' + A.map((x) => x.join('\t')).join('\n'), tN = 'No\tItem\tSerial no\n' + A.map((x, i) => (4 - i) + '\t' + x.join('\t')).join('\n');
    const tB = 'Item\tLength (ft)\tSerial no\nTubing\t4998\t\nLanding nipple\t2\tLN-1\nTubing\t133\t\nProduction packer\t6\tPK-1\nTubing\t560\t\nGas lift mandrel\t8\tGLM-LOWER\nTubing\t642\t\nGas lift mandrel\t8\tGLM-UPPER\nTubing\t1243\t';
    [tA, tN, tB].forEach((t) => {
      put(); let q = paste(app, t); assert.ok(q.doubts.some((d) => say.test(d)) || q.doubts.some((d) => /turned round/.test(d)), t + '\n' + q.doubts.join('\n')); assert.ok(q.doubts.length, q.text); assert.ok(!q.doubts.some((d) => /different rows/.test(d)), q.doubts.join('\n'));
      press(app, q); assert.deepStrictEqual(serials(app), {}, 'the first press stores nothing'); press(app, q); assert.deepStrictEqual(serials(app), right, t);
    });
    // in the order of the string: nothing is asked; the other kinds out of order in another way: asked, the order of the lines is used
    put(); let q = paste(app, 'Item\tSerial no\n' + A.slice().reverse().map((x) => x.join('\t')).join('\n')); assert.deepStrictEqual([q.off, q.doubts], [false, []]); press(app, q); assert.deepStrictEqual(serials(app), right);
    put(); q = paste(app, 'Item\tSerial no\nLanding nipple\tLN-1\nGas lift mandrel\tG1\nGas lift mandrel\tG2\nProduction packer\tPK-1'); assert.ok(q.doubts.length === 1 && /do not run in the order of the string.*row 2 [^;]*G1; row 4 [^;]*G2/.test(q.doubts[0]), q.doubts.join('\n'));
    // the depths say it: no question of this kind
    put(); q = paste(app, 'Item\tTop (ft)\tSerial no\nProduction packer\t2461\tPK-1\nGas lift mandrel\t1893\tGLM-LOWER\nGas lift mandrel\t1243\tGLM-UPPER'); assert.ok(!q.doubts.some((d) => /bottom up|order of the string/.test(d)), q.doubts.join('\n')); assert.deepStrictEqual(q.to.slice().sort(), ['r2', 'r4', 'r6']);
  } },
  { name: 'IN14 a refused capillary or injection line is written out with every field that was typed, and the line written out reads; an x between two sizes is no X nipple (review of 6.1, TYPED2-2 to 4, C60B-6)', wp: WP, opts: false, run(app, assert) {
    const E = eng(false, false), same = (t, E1, m) => { const r = go(E1 || E, t, m); assert.ok(r.ok, t + '\n' + said(r)); return r; }, no = (t, E1, m) => { const r = go(E1 || E, t, m); assert.ok(!r.ok && r.M2 === null, t + '\n' + said(r)); return said(r); };
    // [typed, the line it offers]
    [['capillary line 1/4 in to row 5, valve 1500 psi, name DHCI', 'capillary line 1/4 in to row 5, id 0.152 in, valve 1500 psi, name DHCI'], ['capillary line 0.25 x 0.028 in to the sleeve, valve 11600 kPa', 'capillary line 0.25 in to the sleeve, wall 0.028 in, valve 11600 kPa'],
      ['capillary string 1/2 x 0.049 in inside the tubing to 7000 ft, valve 1500 psi, name DHCI', 'capillary string 1/2 inside the tubing to 7000 ft, wall 0.049 in, valve 1500 psi, name DHCI'],
      ['capillary string 1/4 in inside the tubing to 7000 ft, inside bore 0.18 in, valve 1500 psi', 'capillary string 1/4 in inside the tubing to 7000 ft, id 0.18 in, valve 1500 psi'],
      ['capillary line 1/4 x 0.049 in to 7000 ft, valve 1500 psi, name DHCI', 'capillary line 1/4 x 0.049 in to row 3, valve 1500 psi, name DHCI'], ['capillary string 1/4 x 0.049 in to 7000 ft, valve 1500 psi', 'capillary string 1/4 x 0.049 in inside the tubing to 7000 ft, valve 1500 psi'],
      ['capillary line 3/8 in to the packer with valve 175.8 bar, id 0.277 in', 'capillary line 3/8 in to the packer, valve 175.8 bar, id 0.277 in'], ['capillary line 1/4 x 0.049 in to row 5 valve 1500 psi', 'capillary line 1/4 x 0.049 in to row 5, valve 1500 psi'],
      ['control line 1/4 x 0.049 in to the packer valve 2400 psi', 'control line 1/4 x 0.049 in to the packer, valve 2400 psi'], ['control line to row 4 of tubing valve 146 bar', 'control line to row 4 of tubing, valve 146 bar'], ['capillary line 3/8 in to row 5 wall 0.049 in with valve 1500 psi, name DHCI', 'capillary line 3/8 in to row 5, wall 0.049 in, valve 1500 psi, name DHCI'],
      ['capillary line 0.5 x 1/8 to row 5', 'capillary line 0.5 to row 5, wall 1/8'],
      ['capillary line 1/4 in to row 5 id 0.152 in', 'capillary line 1/4 in to row 5, id 0.152 in'], ['capillary line 3/8 in, ID 0.245 in, to the packer', 'capillary line 3/8 in to the packer, ID 0.245 in']].forEach(([t, out]) => { const w = no(t); assert.ok(w.includes(out), t + '\n offers ' + out + '\n' + w); assert.notStrictEqual(out, t); same(out); });
    const psi = (t) => plain(same(t).M2.lines).pop(); assert.ok(near(psi('capillary line 3/8 in to the packer, valve 175.8 bar, id 0.277 in').set_psi, 175.8 * 14.503774, 0.5)); assert.ok(near(psi('capillary line 1/4 in to row 5, id 0.18 in').id_in, 0.18, 1e-4));
    // a wall behind the depth belongs to the number behind it: 3/8 in with 0.049 in = 0.277 in
    const w = inj(same('capillary string 3/8 in inside the tubing to 7000 ft wall 0.049 in').M2)[0]; assert.ok(near(w.od, 0.375, 1e-9) && near(w.id, 0.277, 1e-6) && near(w.bot, 7000), JSON.stringify(w));
    // the decimal comma
    const C = eng(true, true); let q = no('cap string ,25 in within the tubing to 1310m, id 4,93 mm', C, true); assert.ok(q.includes('cap string 0,25 in within the tubing to 1310m, id 4,93 mm.'), q); same('cap string 0,25 in within the tubing to 1310m, id 4,93 mm', C, true);
    q = no('washpipe 2-3/8 in from 100 ft to 3846 ft', C, true); assert.ok(/washover pipe for fishing/.test(q) && !/two ways/.test(q), q);
    // sizes with an x
    q = no('- 20" x 13-3/8 in x 9-5/8 in casing at 66.25 x 840.5 x 2529.25'); assert.ok(!/X nipple/.test(q), q); assert.ok(no('x at 3000 ft').includes('X nipple at 3000 ft.')); assert.ok(no('XN at 3000 x 20 ft').includes('XN nipple at 7000 ft.')); same('X nipple at 3000 ft');
  } },
  { name: 'IN15 a pasted joint count that was asked about and confirmed is the one that is stored (review of 6.1, TYPED2-5)', wp: WP, run(app, assert) {
    app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); P(app).load(app.win.WTS_schem.blank(), 'test'); app.flush(5);
    const q = paste(app, 'Item\tJoints\tLength (ft)\tOD (in)\tID (in)\nTubing\t38\t1185.6\t3.5\t2.992\nLanding nipple\t1\t2\t4\t2.8\nTubing\t9\t1185.6\t3.5\t2.992', 'new');
    assert.ok(q.doubts.some((d) => /9 joints in/.test(d)), q.doubts.join('\n')); press(app, q); press(app, q);
    assert.deepStrictEqual(plain(tub(P(app).model()).rows).map((r) => [r.len_ft, r.count || null]), [[1185.6, 38], [2, null], [1185.6, 9]]);
  } },
  { name: 'IN16 "Fill in numbers": two wordings of one kind go by their order; no table in the order of the string is called turned round (review of 6.1, TYPED3-1)', wp: WP, run(app, assert) {
    const put = (rows) => { start(app); const M = plain(P(app).model()), t = tub(M); t.rows = []; let n = 0; rows.forEach(([kind, name, len, at]) => { n++; t.rows.push({ id: 'r' + (2 * n + 1), kind: 'tubing', name: 'Tubing', len_ft: at, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3 }); t.rows.push({ id: 'r' + 2 * n, kind, name, len_ft: len }); }); P(app).load(app.win.WTS_schem.normalize(M).M, 'test'); P(app).view('tally'); app.flush(10); };
    const PK = [['packer', 'Production packer', 6, 581], ['packer', 'Production packer', 6, 1121]], SL = [['sleeve', 'Sliding sleeve', 4, 821], ['packer', 'Production packer', 6, 718], ['sleeve', 'Sliding sleeve', 4, 979]], GL = [['spm', 'Gas lift mandrel', 8, 900], ['nipple', 'Landing nipple', 2, 300], ['spm', 'Gas lift mandrel', 8, 700]];
    const asks = (rows, t, want) => { put(rows); const q = paste(app, t); assert.ok(ends(q), t + '\n' + q.doubts.join('\n') + q.text); press(app, q); assert.deepStrictEqual(serials(app), {}, t); press(app, q); assert.deepStrictEqual(serials(app), want, t); };
    const sure = (rows, t, want) => { put(rows); const q = paste(app, t); assert.deepStrictEqual([q.off, q.doubts], [false, []], t + '\n' + q.doubts.join('\n') + q.text); press(app, q); assert.deepStrictEqual(serials(app), want, t); };
    asks(PK, 'Item\tSerial no\nPacker\tA\nProduction packer\tB', { r2: 'A', r4: 'B' }); asks(PK, 'Item\tSerial no\nProduction packer\tA\nPacker\tB', { r2: 'A', r4: 'B' });
    asks(SL, 'Item\tSerial no\nSSD\tA\nPacker\tK\nSliding sleeve\tB', { r2: 'A', r4: 'K', r6: 'B' }); asks(GL, 'Item\tSerial no\nGLM\tA\nLanding nipple\tN\nGas lift mandrel\tB', { r2: 'A', r4: 'N', r6: 'B' });
    sure(SL, 'Item\tLength (ft)\tSerial no\nTubing\t821\t\nSSD\t4\tA\nTubing\t718\t\nPacker\t6\tK\nTubing\t979\t\nSliding sleeve\t4\tB', { r2: 'A', r4: 'K', r6: 'B' });
    // the same kinds from both ends: asked, and right when the first line is set to the bottom
    put(SL); let q = paste(app, 'Item\tSerial no\nSliding sleeve\tB\nPacker\tK\nSSD\tA'); assert.ok(ends(q) && /row 2 [^;]*SN B/.test(q.doubts[0]), q.doubts.join('\n'));
    put(GL.concat([['packer', 'Production packer', 6, 400]])); q = paste(app, 'Item\tSerial no\nPacker\tK\nGas lift mandrel\tB\nLanding nipple\tN\nGLM\tA'); assert.ok(q.doubts.length === 1 && /bottom up/.test(q.doubts[0]), q.doubts.join('\n')); press(app, q); press(app, q); assert.deepStrictEqual(serials(app), { r2: 'A', r4: 'N', r6: 'B', r8: 'K' });
    // one line for two rows: the count names every wording; a row with a name of its own is found by it
    put(PK.concat([['packer', 'Production packer', 6, 300]])); q = paste(app, 'Item\tSerial no\nPacker\tA\nProduction packer\tB'); assert.ok(q.doubts.length === 2 && ENDS.test(q.doubts[0]) && /^3 production packers in the string, 2 in the table: row 2 gets SN A; row 4 gets SN B/.test(q.doubts[1]), q.doubts.join('\n'));
    sure([['sleeve', 'Upper SSD', 4, 821], ['sleeve', 'Sliding sleeve', 4, 979]], 'Item\tSerial no\nSSD\tA\nSliding sleeve\tB', { r2: 'A', r4: 'B' });
    // a line that is left out is never a reason to store without asking or on the wrong row
    put(PK); q = paste(app, 'Item\tSerial no\nPacker\tA\nProduction packer\tB'); app.click(q.d.querySelector('[data-k^="p.skip"]') || q.d.querySelector('[data-act="ptskip"]')); app.flush(10); const Y = app.win.WTS_schem_ext.tally.test.pasteNow(); assert.deepStrictEqual([Y.rows[1].to.id, Y.doubts.length], ['r4', 0]);
  } },
  { name: 'IN17 a setting, a size or a serial number typed behind a name without a comma is asked, with the line to write; in quote marks it is the name (review of 6.1, TYPED3-2)', wp: WP, opts: false, run(app, assert) {
    const E = eng(false, false), ask = (t, out, E1, m) => { const r = go(E1 || E, t, m); assert.ok(!r.ok && r.M2 === null, t + '\n' + said(r)); assert.ok(/the whole name/.test(said(r)), t + '\n' + said(r)); if (out) { assert.ok(said(r).includes(out), t + '\n offers ' + out + '\n' + said(r)); assert.ok(go(E1 || E, out, m).ok, out + '\n' + said(go(E1 || E, out, m))); } return said(r); };
    const S1 = 'capillary string 3/8 x 0.049 in inside the tubing to 5000 ft, name ', L1 = 'capillary line 1/4 x 0.049 in to row 5, name ';
    ask(S1 + 'DHCI valve 1500 psi', S1 + 'DHCI, valve 1500 psi'); ask(L1 + 'DHCI valve 1500 psi', L1 + 'DHCI, valve 1500 psi'); ask('capillary line to row 5, name INJ-02 opening pressure 294 bar'); ask(S1 + 'Cap 2 opening pressure 1500 psi'); ask(S1 + 'DHCI 1500 psi');
    ask(S1 + 'DHCI id 0.245 in'); ask(S1 + 'Cap 2 inside diameter 0.277 in'); ask(S1 + 'DHCI wall 0.049 in'); ask(L1 + 'DHCI WT 0.049 in'); ask(L1 + 'DHCI id 0.152 in');
    ask('XN nipple at 3000 ft, name XN-1 seal bore 2.75 in'); ask('landing nipple at 3000 ft, name NIP-1 id 2.75 in', 'landing nipple at 3000 ft, name NIP-1, id 2.75 in'); ask('landing nipple at 3000 ft, name NIP-1 inside diameter 2.75 in'); ask('landing nipple at 3000 ft, name NIP-1 serial S-81', 'landing nipple at 3000 ft, name NIP-1, serial S-81');
    ask(S1 + 'DHCI valve 10000 kPa', null, eng(true, true), true);
    // the name as such: in quote marks, and names of the field that hold no setting
    let r = go(E, S1 + '"DHCI valve 1500 psi"'); assert.ok(r.ok, said(r)); assert.strictEqual(inj(r.M2)[0].name, 'DHCI valve 1500 psi');
    ['Gas lift valve 2', 'Valve 3', 'XN-1', 'Seal bore 2', 'Cap 2'].forEach((n) => { const q = go(E, 'landing nipple at 3000 ft, name ' + n); assert.ok(q.ok, n + '\n' + said(q)); assert.ok(tub(q.M2).rows.some((x) => x.name === n), n); });
    assert.ok(go(E, 'rename row 4 to Safety valve 5000 psi').ok, 'a new name is a name');
  } }
];
