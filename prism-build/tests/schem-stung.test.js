// Release 6.1, lane L2 item 2.1 (docs/V61-PLAN.md 3.4 and section 7): an upper completion that stands in a lower one is sent to the well model whole.
//
//   ST1  the four drawings of the plan arrive as rows; the real well model reads one tapered tubing: innerTubing [], no overlap; what is said names the shared length
//   ST2  a path that does not reach the wellhead is a refusal, not ok:true; the size that decides it, when it is missing, too
//   ST3  every example and fixture model without a join: patch, texts and refusals of the frozen 6.0 hand-off, byte for byte; a dual well
//   ST4  a velocity string inside an upper completion that stands in a lower one; both sizes keep their roughness
//   ST5  the perforations of the well model are named when they are not the open ones that are drawn (item 2.4)
//   ST6  an injection string that runs on into the lower completion: its share there, where it ends, and no question whether the joined string stands inside
//   ST8  annulus flow in the well model is refused with a stung-in completion
//   ST8  annulus flow in the well model is refused with a stung-in completion
//   ST7  a seal assembly in a polished bore, both pipes of one size: refused, with a way out that works
'use strict';

const fs = require('fs'), path = require('path');
const B = require('./_schem-inner-base.js'), I = require('./_schem-inner.js');
const { plain, freeze } = require('./_schem-env.js');
const WP = 'V61-L2', T27 = [2.875, 2.441], T35 = [3.5, 2.992], T45 = [4.5, 3.958], T23 = [2.375, 1.995];
const FROZEN = {}; ['49-calc-schem-model.js', '49-calc-schem-checks.js'].forEach((f) => { FROZEN[f] = () => fs.readFileSync(path.join(__dirname, '_v61-frozen', f), 'utf8'); });
function well(S, list, more) {
  const M = plain(S.blank()); let n = 1;
  M.strings = list.map(([name, top, rows, kind]) => ({ id: 's' + (n++), role: 'tubing', kind: kind || 'tubing', name, top_ft: top, pipe: { kind: 'tubing', od_in: rows[0][0][0], id_in: rows[0][0][1], wt_ppf: null, grade: '', conn: '', jt_ft: null }, hole_in: null, toc_ft: null,
    rows: rows.map((r) => ({ id: 'r' + (n++), kind: 'tubing', name: 'Tubing', len_ft: r[1], od_in: r[0][0], id_in: r[0][1] })) }));
  if (more) more(M, () => n++); M.next = n; return freeze(M);
}
const DRAW = [
  { w: [['Upper', 0, [[T27, 7005]]], ['Lower completion', 7000, [[T45, 600]]]], rows: [[0, 7005, T27], [7005, 7600, T45]], said: 'Upper stands 5.00 ft inside Lower completion: sent as one flow path; the shared 5.00 ft are sent with the smaller bore. The well model draws the annulus there around the smaller pipe: a pressure loss in that annulus reads too low.' },
  { w: [['Upper', 0, [[T35, 7000], [T23, 140]]], ['Lower completion', 7010, [[T45, 590]]]], rows: [[0, 7000, T35], [7000, 7140, T23], [7140, 7600, T45]], said: 'Upper stands 130.00 ft inside Lower completion: sent as one flow path; the shared 130.00 ft are sent with the smaller bore. The well model draws the annulus there around the smaller pipe: a pressure loss in that annulus reads too low.' },
  { w: [['Upper', 0, [[T45, 7005]]], ['Lower completion', 7000, [[T27, 600]]]], rows: [[0, 7000, T45], [7000, 7600, T27]], said: 'Lower completion stands 5.00 ft inside Upper: sent as one flow path; the shared 5.00 ft are sent with the smaller bore. The well model draws the annulus there around the smaller pipe: a pressure loss in that annulus reads too low.' },
  { w: [['Upper', 0, [[T27, 7200]]], ['Lower completion', 7000, [[T45, 600]]]], rows: [[0, 7200, T27], [7200, 7600, T45]], said: 'Upper stands 200.00 ft inside Lower completion: sent as one flow path; the shared 200.00 ft are sent with the smaller bore. The well model draws the annulus there around the smaller pipe: a pressure loss in that annulus reads too low.' }];
const rows = (x) => x.patch.strings.filter((s) => s.kind === 'tubing').map((s) => [s.topMd, s.botMd, [s.od, s.id]]);

module.exports = [
  { name: 'ST1 the four drawings arrive whole, in one tapered tubing for the real well model', wp: WP, run(app, assert) {
    const S = app.win.WTS_schem, W = app.win.WTS_wp_well;
    DRAW.forEach((d, i) => [false, true].forEach((rev) => {
      let M = well(S, d.w); if (rev) M = freeze(Object.assign(plain(M), { strings: plain(M).strings.reverse() }));
      const x = plain(S.wp.exportTo(M)); assert.ok(x.ok, JSON.stringify(x)); assert.deepStrictEqual(rows(x), d.rows, 'drawing ' + (i + 1)); assert.deepStrictEqual(plain(W.innerTubing(x.patch.strings)), []); assert.ok(!x.patch.strings.some((s) => s.inner));
      assert.deepStrictEqual(x.said, [d.said]); assert.ok(!plain(app.win.WTS_wp_well.build({ strings: x.patch.strings, bhMd: 9000, perfTopMd: 8500, perfBotMd: 8600 }).warnings).some((w) => /OVERLAP|INNER|DROPPED/.test(w.code)));
    }));
    // a wellhead 25 ft below the reference: the first row starts at the depth 0 of the well model, as in 6.0
    const x = plain(S.wp.exportTo(well(S, [['Upper', 25, [[T27, 6980]]], ['Lower completion', 7000, [[T45, 600]]]]))); assert.deepStrictEqual(rows(x), [[0, 7005, T27], [7005, 7600, T45]]);
  } },
  { name: 'ST2 a path that does not reach the wellhead is refused; so is a size that is missing where the strings meet', wp: WP, opts: false, run(app, assert) {
    const S = B.load().S, no = (w, code, re) => { const x = plain(S.wp.exportTo(well(S, w))); assert.ok(!x.ok && x.error.code === code && re.test(x.error.text) && !x.patch, JSON.stringify(x)); };
    no([['Upper', 0, [[T35, 7005]]], ['Lower', 7000, [[T35, 600]]]], 'NO_HEAD', /starts at 7,?000.*Lower.*Upper.*does not lead into it/); no([['Upper', 0, [[T27, 7300]]], ['Lower', 7000, [[T45, 600]]]], 'NO_HEAD', /Upper/);
    no([['Upper', 0, [[[2.875, null], 7005]]], ['Lower', 7000, [[T45, 600]]]], 'NO_STRING', /^Upper has no ID entered/); no([['Upper', 0, [[T27, 7005]]], ['Lower', 7000, [[[4.5, null], 600]]]], 'NO_STRING', /^Lower has no ID entered/);
    assert.ok(plain(S.wp.exportTo(well(S, [['Lower', 7000, [[T45, 600]]]]))).ok, 'a string that starts deep alone, as in 6.0');
  } },
  { name: 'ST3 without a join the hand-off of the frozen 6.0 engine byte for byte, on every example and fixture model and a dual well', wp: WP, opts: false, run(app, assert) {
    const N = B.load(), O = B.load({ edit: FROZEN }), ms = B.models(N), im = I.models(N); Object.keys(N.L.SAMPLES).forEach((k) => { ms['now ' + k] = plain(N.L.SAMPLES[k].build()); }); Object.keys(im).forEach((k) => { ms['inner ' + k] = im[k]; });
    ms.dual = well(N.S, [['Long', 0, [[T27, 9000]], 'long'], ['Short', 0, [[T27, 6000]], 'short']]); ms.apart = well(N.S, [['A', 0, [[T35, 5000]]], ['B', 6000, [[T35, 1600]]]]); ms.job = well(N.S, [['Job', 0, [[T27, 7005]], 'work'], ['Tubing', 0, [[T45, 7600]]]]);
    assert.ok(Object.keys(ms).length >= 83);
    Object.keys(ms).forEach((k) => { const c = (E) => JSON.stringify([undefined, { flow: 'host' }, { flow: 's100' }, { flow: 's999' }, { wp: { well: { path: 'annulus' }, strings: [{ kind: 'tubing', od: 3.5, id: 2.992, topMd: 0, botMd: 100, rough: 0.0006 }] } }].map((o) => E.S.wp.exportTo(ms[k], o))); assert.strictEqual(c(N), c(O), k); });
  } },
  { name: 'ST4 a velocity string in the upper completion; the roughness of each size', wp: WP, run(app, assert) {
    const S = app.win.WTS_schem, W = app.win.WTS_wp_well, M = well(S, [['Upper', 0, [[T35, 7005]]], ['Lower', 7000, [[T45, 600]]]]), V = S.op.addInner(M, { in: 's1', kind: 'tubing', pipe: { kind: 'tubing', od_in: 1.9, id_in: 1.61 }, top_ft: 330, bot_ft: 6000, hang: 'sealed', equip: false });
    assert.ok(V.ok, JSON.stringify(V.error)); const x = plain(S.wp.exportTo(V.M)); assert.ok(x.ok, JSON.stringify(x)); const t = x.patch.strings.filter((s) => s.kind === 'tubing'); assert.deepStrictEqual(t.filter((s) => !s.inner).map((s) => [s.topMd, s.botMd]), [[0, 7005], [7005, 7600]]); assert.deepStrictEqual(t.filter((s) => s.inner).map((s) => [s.topMd, s.botMd, s.id]), [[330, 6000, 1.61]]); assert.strictEqual(plain(W.innerTubing(x.patch.strings)).length, 1);
    assert.ok(x.said.some((s) => /^Upper stands/.test(s)) && x.said.some((s) => /^The flow is up/.test(s)));
    const r = plain(S.wp.exportTo(M, { wp: { well: { strings: [{ kind: 'tubing', od: 3.5, id: 2.992, topMd: 0, botMd: 7000, rough: 0.0006 }, { kind: 'tubing', od: 4.5, id: 3.958, topMd: 7000, botMd: 7600, rough: 0.0018 }] } } })); assert.deepStrictEqual(r.patch.strings.map((s) => s.rough), [0.0006, 0.0018]);
  } },
  { name: 'ST5 perforations that differ by more than 1 ft are said with both depths; nothing of them is sent', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), S = E.S, A = plain(E.L.SAMPLES.a1.build()); A.perfs = [{ id: 'p1', name: '', top_ft: 9850, bot_ft: 9900, status: 'open' }, { id: 'p2', name: '', top_ft: 9920, bot_ft: 9950, status: 'open' }, { id: 'p3', name: '', top_ft: 9000, bot_ft: 9010, status: 'squeezed' }, { id: 'p4', name: '', top_ft: 9970, bot_ft: 9990, status: 'planned' }];
    const x = (well, M) => plain(S.wp.exportTo(M || A, { wp: { well } })), P = (r) => r.said.filter((t) => /erforation/.test(t)), base = JSON.stringify(plain(S.wp.exportTo(A)).patch);
    [[9850, 9950], [9851, 9949], [null, null], [9850, null], [undefined, undefined]].forEach(([a, b]) => assert.deepStrictEqual(P(x({ perfTopMd: a, perfBotMd: b })), [], a + ' ' + b));
    const r = x({ perfTopMd: 8500, perfBotMd: 8600 }); assert.deepStrictEqual(P(r), ['Perforations are not sent: open ones are drawn from 9,850.00 ft to 9,950.00 ft, the Well Performance model has 8,500.00 ft to 8,600.00 ft. Set them on Well Performance step \u2462.']); assert.strictEqual(JSON.stringify(r.patch), base); assert.deepStrictEqual(Object.keys(r.patch), ['strings']);
    assert.strictEqual(P(x({ perfTopMd: 9851.1, perfBotMd: 9950 })).length, 1); assert.ok(/no top to 8,600\.00 ft/.test(P(x({ perfTopMd: null, perfBotMd: 8600 }))[0])); assert.deepStrictEqual(P(x({ perfTopMd: 1, perfBotMd: 2 }, Object.assign({}, A, { perfs: [] }))), []); assert.deepStrictEqual(P(plain(S.wp.exportTo(A))), []);
  } },
  { name: 'ST6 an injection string through both strings: the narrowest section counts, the end is in the lower completion, and the joined strings are not asked about', wp: WP, opts: false, run(app, assert) {
    const S = B.load().S, T20 = [2.375, 1.995], cas = (M) => { M.strings.unshift({ id: 's90', role: 'casing', kind: 'production', name: 'Prod casing', top_ft: 0, pipe: { kind: 'casing', od_in: 9.625, id_in: 8.681, wt_ppf: null, grade: '', conn: '', jt_ft: null }, hole_in: null, toc_ft: null, rows: [{ id: 'r90', kind: 'casing', name: 'Casing', len_ft: 8000, od_in: 9.625, id_in: 8.681 }] }); };
    const made = (low, d, bot) => { const M = plain(well(S, [['Upper', 0, [[T45, 7005]]], ['Lower', 7000, [[low, 600]]]], cas)); M.next = 200; const r = S.op.addInner(M, { in: 's1', kind: 'work', inject: { set_psi: null }, name: 'Cap', pipe: { kind: 'ct', od_in: d, id_in: 0.1 }, top_ft: 0, bot_ft: bot }); assert.ok(r.ok, JSON.stringify(r.error)); return r.M; };
    const f = (d, D) => Math.pow(1 / (1 - d * d / D / D), 2) * D / (D - d), part = (M) => plain(S.wp.exportTo(M)).said.filter((t) => /^Cap/.test(t))[0], ends = (M) => plain(S.checks(M)).filter((c) => c.code === 'INNER_END').map((c) => c.text), at = (M) => plain(S.injection(M))[0].end;
    // by hand: 0.375 in 1.995 = 3.5 %, 1.32; 0.25 in 2.441 = 1.0 %, 1.14
    assert.deepStrictEqual([f(0.375, 1.995).toFixed(2), f(0.25, 2.441).toFixed(2)], ['1.32', '1.14']);
    let M = made(T20, 0.375, 7500); assert.strictEqual(part(M), 'Cap is left out: the flow is up Upper. It takes up to 3.5 % of the flow area; the friction there is up to 1.32 times higher than shown (estimate).');
    assert.deepStrictEqual(ends(M), ['Cap ends 495.00 ft below Upper: chemical enters Lower there.']); assert.strictEqual(at(M), 'Lower');
    assert.ok(/up to 1\.0 %.*up to 1\.14 times/.test(part(made(T27, 0.25, 7500))));
    // it ends in the upper one: only that one counts; it goes on below the lower one: the casing around its end; a tool of the lower one at its end is named
    M = made(T20, 0.375, 6900); assert.ok(/It takes 0\.9 % .* about 1\.12 times/.test(part(M)), part(M)); assert.strictEqual(at(M), 'Upper');
    M = made(T20, 0.375, 7800); assert.strictEqual(at(M), 'Prod casing'); assert.ok(/chemical enters Prod casing there/.test(ends(M)[0]) && /1\.32/.test(part(M)));
    M = plain(made(T20, 0.375, 7600)); assert.strictEqual(at(M), 'Lower'); M.strings.filter((s) => s.id === 's3')[0].rows.push({ id: 'r199', kind: 'shoe', name: 'Guide shoe', len_ft: 2, od_in: 2.5, id_in: 1.9 }); M.strings.filter((s) => s.name === 'Cap')[0].rows[0].len_ft += 1; assert.strictEqual(at(M), 'Guide shoe'); assert.ok(/chemical enters Lower there/.test(ends(M)[0]), ends(M)[0]);
    // a velocity string at the same depths keeps the words of 6.0
    const V = S.op.addInner(plain(well(S, [['Upper', 0, [[T45, 7005]]], ['Lower', 7000, [[T27, 600]]]], (m) => { cas(m); m.next = 200; })), { in: 's1', kind: 'tubing', name: 'VS', pipe: { kind: 'tubing', od_in: 1.9, id_in: 1.61 }, top_ft: 0, bot_ft: 7500, equip: false }); assert.ok(!V.ok || /from there it stands in Prod casing/.test(ends(V.M)[0]), JSON.stringify(V.ok && ends(V.M)));
    // in the short string of a dual well, which is not in the flow path: past its end the casing, not the long string beside it
    const U = plain(well(S, [['Long', 0, [[T23, 7600]], 'long'], ['Short', 0, [[T23, 6000]], 'short']], (m) => { cas(m); m.next = 200; })), Z = S.op.addInner(U, { in: 's3', kind: 'work', inject: { set_psi: null }, name: 'Cap', pipe: { kind: 'ct', od_in: 0.25, id_in: 0.152 }, top_ft: 0, bot_ft: 6500 }); assert.ok(Z.ok, JSON.stringify(Z.error)); assert.strictEqual(at(Z.M), 'Prod casing'); assert.ok(/chemical enters Prod casing there/.test(ends(Z.M)[0]));
    // no question for a pair that is one flow path, either way round; it is still asked for a string that only fits by its size
    const ask = (list) => plain(S.checks(well(S, list))).filter((c) => c.code === 'INNER_ASK').length;
    DRAW.forEach((d, i) => assert.strictEqual(ask(d.w), 0, 'drawing ' + (i + 1))); assert.strictEqual(ask([['Tubing', 0, [[T45, 7600]]], ['Tail', 0, [[T23, 7000]]]]), 1);
  } },
  { name: 'ST7 tools in the shared length: the refusal says that tools are not compared, and the way out it gives works', wp: WP, opts: false, run(app, assert) {
    const S = B.load().S, w = (tools) => well(S, [['Upper completion with a name of forty characte', 0, [[T45, 7000], [T45, 15]]], ['Lower completion with a name of forty characte', 7005, [[T45, 20], [T45, 600]]]], (M) => { if (tools) { Object.assign(M.strings[0].rows[1], { kind: 'seal', name: 'Seal assembly', od_in: 4, id_in: 3 }); Object.assign(M.strings[1].rows[0], { kind: 'pbr', name: 'PBR', od_in: 5.5, id_in: 5 }); } });
    const x = plain(S.wp.exportTo(w(true))); assert.strictEqual(x.error.code, 'NO_HEAD'); assert.ok(/ Tools are not compared: if they fit, end the upper one at 7,005\.00 ft\.$/.test(x.error.text) && x.error.text.length <= 290, x.error.text);
    const e = S.op.setBottom(w(true), 's1', 7005); assert.ok(e.ok, JSON.stringify(e.error)); const y = plain(S.wp.exportTo(e.M)); assert.ok(y.ok && !y.said.length, JSON.stringify(y)); assert.deepStrictEqual(rows(y).map((r) => r.slice(0, 2)), [[0, 7005], [7005, 7625]]);
    const p = plain(S.wp.exportTo(w(false))).error; assert.ok(p.code === 'NO_HEAD' && /where the two meet\.$/.test(p.text), p.text);
  } },
  { name: 'ST8 annulus flow in the well model: a stung-in completion is refused, because its rows would draw that annulus too wide (review of 6.1, N1)', wp: WP, opts: false, run(app, assert) {
    const S = B.load().S, M = well(S, DRAW[3].w), r = plain(S.wp.exportTo(M, { wp: { well: { path: 'annulus' }, strings: [] } })); assert.ok(!r.ok && /set to annulus flow.*Upper stands inside Lower completion.*too wide/.test(r.error.text), JSON.stringify(r)); assert.ok(S.wp.exportTo(M, { wp: { well: { path: 'tubing' }, strings: [] } }).ok);
  } }
];
