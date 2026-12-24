// Release 6.1, Wave 0 (docs/V61-PLAN.md section 3.4): WTS_schem.flowRuns, the one rule for which tubing strings form the flow path.
//
//   FR1  the four drawings of the plan with their runs by hand; the real well model reads them as one tapered tubing: innerTubing [] and no STRING_OVERLAP;
//        the same drawings sent without the cut are read as a velocity string where the plan says so
//   FR2  every example and fixture model: the strings, depths and sizes that exportTo of 6.0 (frozen) sends, before its shift to depth 0; no join
//   FR3  a dual well, a gap, a string inside another one, a size that is not known, no tubing, a tool between two sizes, a job string
//   FR4  the edges of the rule: 100 ft, half of the shorter one, the sizes, an end at the same depth
//   FR5  a path that does not reach the wellhead while a string that is left out does: NO_HEAD
'use strict';

const fs = require('fs'), path = require('path');
const B = require('./_schem-inner-base.js'), I = require('./_schem-inner.js');
const { plain, freeze } = require('./_schem-env.js');
const WP = 'V61-W0', T27 = [2.875, 2.441], T35 = [3.5, 2.992], T45 = [4.5, 3.958], T23 = [2.375, 1.995];
const FROZEN = {}; ['49-calc-schem-model.js', '49-calc-schem-checks.js'].forEach((f) => { FROZEN[f] = () => fs.readFileSync(path.join(__dirname, '_v61-frozen', f), 'utf8'); });
// a well of tubing strings written row by row: [name, top, [[size, length] | ['kind', length]] , kind]
function well(S, list) {
  const M = plain(S.blank()); let n = 1;
  M.strings = list.map(([name, top, rows, kind]) => { const p0 = rows.filter((r) => Array.isArray(r[0]))[0], P = { kind: 'tubing', od_in: p0 ? p0[0][0] : null, id_in: p0 ? p0[0][1] : null, wt_ppf: null, grade: '', conn: '', jt_ft: null };
    return { id: 's' + (n++), role: 'tubing', kind: kind || 'tubing', name, top_ft: top, pipe: P, hole_in: null, toc_ft: null, rows: rows.map((r) => (Array.isArray(r[0]) ? { id: 'r' + (n++), kind: 'tubing', name: 'Tubing', len_ft: r[1], od_in: r[0][0], id_in: r[0][1] } : { id: 'r' + (n++), kind: r[0], name: r[0], len_ft: r[1] })) }; });
  M.next = n; return freeze(M);
}
const DRAW = [
  { w: [['Upper', 0, [[T27, 7005]]], ['Lower', 7000, [[T45, 600]]]], runs: [[0, 7005, T27], [7005, 7600, T45]], inner: 'Upper', from: 7000, to: 7005 },
  { w: [['Upper', 0, [[T35, 7000], [T23, 140]]], ['Lower', 7010, [[T45, 590]]]], runs: [[0, 7000, T35], [7000, 7140, T23], [7140, 7600, T45]], inner: 'Upper', from: 7010, to: 7140 },
  { w: [['Upper', 0, [[T45, 7005]]], ['Lower', 7000, [[T27, 600]]]], runs: [[0, 7000, T45], [7000, 7600, T27]], inner: 'Lower', from: 7000, to: 7005 },
  { w: [['Upper', 0, [[T27, 7200]]], ['Lower', 7000, [[T45, 600]]]], runs: [[0, 7200, T27], [7200, 7600, T45]], inner: 'Upper', from: 7000, to: 7200 }];
const short = (r) => r.runs.map((x) => [x.from, x.to, [x.od_in, x.id_in]]);
const toWell = (a) => a.map((x) => ({ kind: 'tubing', od: x[2][0], id: x[2][1], topMd: x[0], botMd: x[1] }));
const ok = (assert, r, m) => { assert.ok(r.ok, (m || '') + ' ' + JSON.stringify(r)); return r; };

module.exports = [
  { name: 'FR1 the four drawings of the plan: the runs by hand, one join, and one tapered tubing for the real well model', wp: WP, run(app, assert) {
    const S = app.win.WTS_schem, W = app.win.WTS_wp_well;
    DRAW.forEach((d, i) => {
      const M = well(S, d.w), txt = JSON.stringify(M), r = ok(assert, plain(S.flowRuns(M))), id = (n) => M.strings.filter((s) => s.name === n)[0].id; assert.deepStrictEqual(plain(S.normalize(M)).fixes, [], 'a normal model');
      assert.deepStrictEqual(short(r), d.runs, 'drawing ' + (i + 1)); assert.deepStrictEqual(r.joins, [{ upper: id('Upper'), lower: id('Lower'), inner: id(d.inner), from: d.from, to: d.to }]); assert.deepStrictEqual(r.beside, []); assert.strictEqual(JSON.stringify(M), txt, 'read only');
      const rows = toWell(d.runs); assert.deepStrictEqual(plain(W.innerTubing(rows)), []);
      const b = W.build({ strings: rows.concat([{ kind: 'casing', od: 9.625, id: 8.681, topMd: 0, botMd: 9000 }]), bhMd: 9000, perfTopMd: 8500, perfBotMd: 8600 }); assert.ok(Array.isArray(b.warnings), 'the build answers'); assert.deepStrictEqual(plain(b.warnings).filter((w) => /STRING_OVERLAP|INNER|STRING_DROPPED/.test(w.code)), []);
      const back = Object.assign(plain(M), { strings: plain(M).strings.reverse() }); assert.deepStrictEqual(short(plain(S.flowRuns(back))), d.runs, 'the order of the strings plays no part');
    });
    const lap = W.build({ strings: toWell([[0, 7005, T27], [7000, 7600, T45]]), bhMd: 9000, perfTopMd: 8500, perfBotMd: 8600 }); assert.ok(plain(lap.warnings).some((w) => w.code === 'STRING_OVERLAP'), 'rows that are not cut do warn: ' + JSON.stringify(lap.warnings));
    assert.deepStrictEqual(plain(W.innerTubing(toWell([[0, 7000, T35], [7000, 7140, T23], [7010, 7600, T45]]))), [1], 'without the cut the tail of drawing 2 is read as a velocity string');
  } },
  { name: 'FR2 without a join: the strings, sizes and depths of the 6.0 hand-off on every example and fixture model', wp: WP, opts: false, run(app, assert) {
    const N = B.load(), O = B.load({ edit: FROZEN }), ms = B.models(N), im = I.models(N); let n = 0; const none = [];
    Object.keys(N.L.SAMPLES).forEach((k) => { ms['now ' + k] = plain(N.L.SAMPLES[k].build()); }); Object.keys(im).forEach((k) => { ms['inner ' + k] = im[k]; });
    Object.keys(ms).forEach((k) => {
      const M = ms[k], e = plain(O.S.wp.exportTo(M, { flow: 'host' })), r = plain(N.S.flowRuns(M)), tub = e.ok ? e.patch.strings.filter((s) => s.kind === 'tubing').sort((a, b) => a.topMd - b.topMd) : [];
      if (!tub.length) { assert.ok(!r.ok && r.code === 'NO_STRING' && !r.error, k + ': no tubing with a size there: ' + JSON.stringify(r)); none.push(k); return; }
      ok(assert, r, k); assert.deepStrictEqual(r.joins, [], k); const top = M.strings.filter((s) => s.id === r.runs[0].sid)[0].top_ft;
      assert.deepStrictEqual(r.runs.map((x, i) => [x.od_in, x.id_in, i ? x.from : (x.from === top && top <= 200 ? 0 : x.from), x.to]), tub.map((s) => [s.od, s.id, s.topMd, s.botMd]), k); n++;
    });
    assert.ok(n >= 75 && none.length === 8, n + ' wells with a path, without: ' + none.join(', '));
  } },
  { name: 'FR3 a dual well, a gap, a string inside, an unknown size, no tubing, a tool between two sizes, a job string', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), S = E.S, run = (w, o) => plain(S.flowRuns(well(S, w), o));
    let r = ok(assert, run([['Long', 0, [[T27, 9000]], 'long'], ['Short', 0, [[T27, 6000]], 'short']])); assert.deepStrictEqual([short(r), r.beside.length, r.joins], [[[0, 9000, T27]], 1, []]);
    r = ok(assert, run([['Long', 0, [[T27, 7005]], 'long'], ['Lower', 0, [[T45, 7600]]]])); assert.deepStrictEqual(short(r), [[0, 7600, T45]]); r = run([['Long', 0, [[T27, 7005]], 'long'], ['Lower', 7000, [[T45, 600]]]]); assert.strictEqual(r.code, 'NO_HEAD', 'a long string joins nothing');
    r = ok(assert, run([['A', 0, [[T35, 5000]]], ['B', 6000, [[T35, 1600]]]])); assert.deepStrictEqual(short(r), [[0, 5000, T35], [6000, 7600, T35]], 'a gap shows in the runs');
    r = ok(assert, run([['A', 0, [[T35, 5000]]], ['B', 5000, [[T27, 1000]]]])); assert.deepStrictEqual([short(r), r.joins], [[[0, 5000, T35], [5000, 6000, T27]], []], 'end to end without an overlap is no join');
    r = ok(assert, run([['A', 18, [['thanger', 1], [T45, 4000], ['xover', 2], [T35, 3000], ['nipple', 2], [T35, 40], ['guide', 1]]]])); assert.deepStrictEqual(short(r), [[18, 4019, T45], [4019, 7064, T35]], 'the crossover belongs to the lower size, every other tool to its run');
    const bare = [null, null]; r = run([['A', 0, [[bare, 100], [T35, 5000]]]]); assert.ok(r.code === 'NO_STRING' && /^A has no OD and ID entered from 0.* to 100/.test(r.text), JSON.stringify(r)); r = run([['A', 0, [[[3.5, null], 5000]]]]); assert.ok(/no ID entered/.test(r.text)); assert.strictEqual(run([['A', 0, [[[3.5, 3.5], 5000]]]]).code, 'NO_STRING');
    r = run([['Upper', 0, [[bare, 7005]]], ['Lower', 7000, [[T45, 600]]]]); assert.ok(r.code === 'NO_STRING' && /^Upper has/.test(r.text), 'the size that decides whether they join: ' + JSON.stringify(r)); assert.strictEqual(run([['A', 0, []]]).code, 'NO_STRING'); assert.strictEqual(plain(S.flowRuns(S.blank())).code, 'NO_STRING'); assert.strictEqual(plain(S.flowRuns(null)).code, 'NO_STRING');
    const A = plain(E.L.SAMPLES.a1.build()), IN = I.models(E).IN1; assert.deepStrictEqual(plain(S.flowRuns(IN)), plain(S.flowRuns(A)), 'a string inside the tubing is none of them'); assert.deepStrictEqual(plain(S.flowRuns(IN, { flow: 's100' })), plain(S.flowRuns(A))); assert.deepStrictEqual(plain(S.flowRuns(IN, { flow: 'host' })), plain(S.flowRuns(A))); assert.strictEqual(plain(S.flowRuns(IN, { flow: 's999' })).code, 'NO_STRING');
    const E7 = I.models(E).IN7; assert.strictEqual(plain(S.flowRuns(E7, { flow: 's100' })).runs[0].sid, 's28', 'the host of the string the well flows up comes first'); assert.notStrictEqual(plain(S.flowRuns(E7)).runs[0].sid, 's28');
    r = ok(assert, run([['Job', 0, [[T27, 7005]], 'work'], ['Tubing', 0, [[T45, 7600]]]])); assert.deepStrictEqual(short(r), [[0, 7600, T45]], 'a job string beside the tubing');
    r = ok(assert, run([['Test string', 0, [[T27, 7005]], 'work'], ['Lower', 7000, [[T45, 600]]]])); assert.deepStrictEqual(short(r), [[0, 7005, T27], [7005, 7600, T45]], 'a test string stung into a lower completion');
    r = ok(assert, run([['A', 0, [[T27, 3005]]], ['B', 3000, [[T45, 3005]]], ['C', 6000, [[T27, 1000]]]])); assert.deepStrictEqual(short(r), [[0, 3005, T27], [3005, 6000, T45], [6000, 7000, T27]], 'three strings, two joins'); assert.strictEqual(r.joins.length, 2);
  } },
  { name: 'FR4 the edges of the rule', wp: WP, opts: false, run(app, assert) {
    const S = B.load().S, join = (upTo, lo, bot, a, b) => { const r = plain(S.flowRuns(well(S, [['Upper', 0, [[a || T27, upTo]]], ['Lower', lo, [[b || T45, bot - lo]]]]))); return r.ok ? r.joins.length : r.code; };
    assert.strictEqual(join(7099.9, 7000, 7100.5), 1, 'under 100 ft'); assert.strictEqual(join(7100, 7000, 7150), 'NO_HEAD', '100 of 150 ft'); assert.strictEqual(join(7100, 7000, 7201), 1, '100 of 201 ft'); assert.strictEqual(join(7300, 7000, 7600), 'NO_HEAD', '300 of 600 ft'); assert.strictEqual(join(7299, 7000, 7600), 1);
    assert.strictEqual(join(7005, 7000, 7600, T35, T35), 'NO_HEAD', 'one size does not go into itself'); assert.strictEqual(join(7005, 7000, 7600, T35, [4, 3.5]), 'NO_HEAD', 'an OD equal to the bore'); assert.strictEqual(join(7005, 7000, 7600, T35, [4, 3.501]), 1);
    assert.strictEqual(join(7600, 7550, 7600), 0, 'both end at one depth: beside each other, as in 6.0'); assert.strictEqual(join(7000, 7000, 7600), 0);
  } },
  { name: 'FR5 NO_HEAD names both strings, in the unit of the caller; a string that starts deep alone is no refusal', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), S = E.S, w = [['Upper', 0, [[T35, 7005]]], ['Lower', 7000, [[T35, 600]]]], r = plain(S.flowRuns(well(S, w))); assert.strictEqual(r.code, 'NO_HEAD'); assert.ok(/7,?000/.test(r.text) && /Lower/.test(r.text) && /Upper/.test(r.text) && r.text.length < 300, r.text);
    const o = plain(B.load({ edit: FROZEN }).S.wp.exportTo(well(S, w))); assert.ok(o.ok && o.patch.strings.length === 1, 'what 6.0 sends: the lower string alone, and says it is sent');
    assert.strictEqual(plain(S.flowRuns(well(S, [w[1]]))).ok, true); const s = plain(S.flowRuns(well(S, [['A', 18, [[T35, 5000]]], ['B', 5, [[T27, 900]]]]))); assert.ok(s.ok && s.beside.length === 1, 'both start at the wellhead');
  } },
];
