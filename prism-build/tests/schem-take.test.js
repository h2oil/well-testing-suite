// Release 6.1, lane L3 (docs/V61-PLAN.md sections 3.5 and 8, item 3.1): WTS_schem_take.path, the schematic read for a calculation.
//
//   ST1  every example well: volume by hand from its rows, the casing around it, nothing written to storage or to the model; the dual well is refused by name
//   ST2  a string inside: ASK_FLOW until the flow is said; through it 24.88 bbl, the tubing alone 66.09 bbl; below the tubing end; a tapered host; a coiled tubing job
//   ST3  the four drawings of section 3.4 give the runs of that section, cut where one string stands inside the other: there the annulus is around the outer pipe
//   ST4  an injection string is only said, with its share of the volume, and never asks
//   ST5  refusals: a gap, a blank size, side by side, inside by size only, no wellhead, no schematic
//   ST6  the survey: at most 60 points with the string ends in it, null without one, the last station; the hash follows geometry and survey, and nothing else
//   ST7  packers, open perforations, plug-back depth, shoe; the casing hangs in the wellhead too; a casing without an ID is no casing
'use strict';
const B = require('./_schem-inner-base.js'), I = require('./_schem-inner.js');
const { plain, freeze } = require('./_schem-env.js');
const WP = 'V61-L3', T27 = [2.875, 2.441], T35 = [3.5, 2.992], T45 = [4.5, 3.958], T23 = [2.375, 1.995];
const FILES = B.FILES.concat(['48-calc-wellbore.js', '49-calc-schem-take.js']);
const load = () => { const E = B.load({ files: FILES, store: true }); E.win.PRiSM_autoInterp = { hash16: (s) => require('crypto').createHash('sha256').update(s).digest('hex').slice(0, 16) }; E.T = E.win.WTS_schem_take; return E; };
const near = (assert, a, b, t, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= t, (m || '') + ' ' + a + ' vs ' + b);
const short = (a) => plain(a).map((g) => [+g.from.toFixed(3), +g.to.toFixed(3), g.id_in, g.od_in]);
function well(S, list) {
  const M = plain(S.blank()); let n = 1;
  M.strings = list.map(([name, top, rows, kind]) => { const p0 = rows[0][0], P = { kind: 'tubing', od_in: p0[0], id_in: p0[1], wt_ppf: null, grade: '', conn: '', jt_ft: null };
    return { id: 's' + (n++), role: 'tubing', kind: kind || 'tubing', name, top_ft: top, pipe: P, hole_in: null, toc_ft: null, rows: rows.map((r) => ({ id: 'r' + (n++), kind: 'tubing', name: 'Tubing', len_ft: r[1], od_in: r[0][0], id_in: r[0][1] })) }; });
  M.next = n; return freeze(M);
}
const ok = (assert, r, m) => { assert.ok(r.ok, (m || '') + ' ' + JSON.stringify(r)); return r; };

module.exports = [
  { name: 'ST1 every example well: the volume by hand, the casing around the tubing, nothing written', wp: WP, opts: false, run(app, assert) {
    const E = load(), by = { a1: [[7600, 2.992]], b2: [[8398.950131, 2.441]], c3: [[11417.322835, 3.958]], d4: [[11122.047244, 3.958]], f6: [[4981.259843, 2.992]], g7: [[8880, 2.992]], h8: [[11361, 2.764]], i9: [[9120, 2.992]] }; let n = 0; E.state.events.length = 0;
    Object.keys(E.L.SAMPLES).forEach((k) => {
      const M = freeze(plain(E.L.SAMPLES[k].build())), p = E.T.path(M, { flow: k === 'i9' ? 'host' : null });
      if (k === 'e5') { assert.strictEqual(p.code, 'BESIDE'); assert.ok(p.text.includes(M.strings.filter((s) => s.kind === 'short')[0].name) && p.text.length < 300, p.text); return; }
      ok(assert, p, k); const hand = by[k].reduce((a, [to, id], i) => a + id * id / 1029.4 * (to - (i ? by[k][i - 1][0] : 0)), 0); near(assert, E.T.volume(p.tubing), hand, 1e-4, k); assert.strictEqual(p.tubing[0].from, 0); assert.strictEqual(p.inner.length > 0, k === 'i9', k + ': the velocity string of I-9'); if (k === 'i9') assert.strictEqual(E.T.path(M).code, 'ASK_FLOW');
      assert.strictEqual(p.casing[0].from, 0, k); p.casing.forEach((c, i) => { if (i) near(assert, c.from, p.casing[i - 1].to, 1e-6, k + ' casing without a gap'); }); assert.ok(p.casing[p.casing.length - 1].to >= p.end.tubing, k);
      assert.strictEqual(p.survey === null, k !== 'd4', k); assert.strictEqual(p.said.some((t) => /hangs in the wellhead at/.test(t)), M.strings.filter((s) => s.role === 'tubing')[0].top_ft > 0.5, k); n++;
    });
    assert.strictEqual(n, 8); assert.deepStrictEqual([E.state.writes, E.state.events, E.state.ls], [[], [], {}], 'read only');
    const a = E.T.path(plain(E.L.SAMPLES.a1.build())); assert.deepStrictEqual(short(a.casing), [[0, 7700, 8.681, 9.625], [7700, 10180, 6.184, 7]]); near(assert, E.T.volume(a.tubing), 66.09, 0.01);
  } },
  { name: 'ST2 a string inside: asked until the flow is said; 24.88 bbl through it, 66.09 bbl for the tubing alone', wp: WP, opts: false, run(app, assert) {
    const E = load(), T = E.T, W = I.models(E), q = plain(T.path(W.IN1)); assert.strictEqual(q.code, 'ASK_FLOW'); assert.deepStrictEqual(q.choices.map((c) => c.flow), ['s100', 'host']); assert.ok(/Velocity string/.test(q.text) && !('tubing' in q));
    [['host'], ['s100']].forEach(([f]) => { const p = ok(assert, T.path(W.IN1, { flow: f })); assert.deepStrictEqual(short(p.inner), [[330, 7000, 1.61, 1.9]]); assert.strictEqual(p.innerAtSurface, false); near(assert, T.volume(p.tubing), 66.09, 0.01);
      const t = ok(assert, T.through(p)); assert.deepStrictEqual(short(t.rows), [[0, 330, 2.992, 3.5], [330, 7000, 1.61, 3.5], [7000, 7600, 2.992, 3.5]]); near(assert, T.volume(t.rows), 24.88, 0.01); assert.deepStrictEqual(plain(p.end), { tubing: 7600, inner: 7000 }); });
    let p = ok(assert, T.path(W.IN2, { flow: 'host' })); assert.strictEqual(p.innerAtSurface, true); assert.deepStrictEqual(short(T.through(p).rows), [[0, 7000, 1.61, 3.5], [7000, 7600, 2.992, 3.5]]);
    p = ok(assert, T.path(W.IN5, { flow: 'host' })); assert.deepStrictEqual(short(p.inner), [[0, 6889.764, 40 / 25.4, 50 / 25.4]], 'the coiled tubing job'); assert.strictEqual(p.innerAtSurface, true);
    p = ok(assert, T.path(W.IN6, { flow: 'host' })); assert.deepStrictEqual(short(T.through(p).rows), [[0, 330, 2.992, 3.5], [330, 7600, 1.61, 3.5], [7600, 7650, 1.61, 1.9]], 'below the tubing the string itself');
    p = ok(assert, T.path(W.IN10, { flow: 's100' })); assert.deepStrictEqual(short(T.through(p).rows), [[0, 330, 3.958, 4.5], [330, 4000, 1.61, 4.5], [4000, 7000, 1.61, 3.5], [7000, 7600, 2.992, 3.5]]);
    const x = T.path(W.IN4, { flow: 's100' }); assert.ok(x.code === 'NO_SIZE' && /Velocity string has no OD and ID entered/.test(x.text), x.text); p = ok(assert, T.path(W.IN4, { flow: 'host' })); assert.strictEqual(T.through(p).code, 'NO_SIZE'); near(assert, T.volume(p.tubing), 66.09, 0.01);
    assert.strictEqual(T.path(W.IN1, { flow: 's999' }).code, 'NO_STRING'); assert.strictEqual(T.path(W.IN7, { flow: 'host' }).code, 'BESIDE');
  } },
  { name: 'ST3 the four drawings of section 3.4', wp: WP, opts: false, run(app, assert) {
    const E = load(), S = E.S;
    [[[['Upper', 0, [[T27, 7005]]], ['Lower', 7000, [[T45, 600]]]], [[0, 7000, 2.441, 2.875], [7000, 7005, 2.441, 4.5], [7005, 7600, 3.958, 4.5]]],
     [[['Upper', 0, [[T35, 7000], [T23, 140]]], ['Lower', 7010, [[T45, 590]]]], [[0, 7000, 2.992, 3.5], [7000, 7010, 1.995, 2.375], [7010, 7140, 1.995, 4.5], [7140, 7600, 3.958, 4.5]]],
     [[['Upper', 0, [[T45, 7005]]], ['Lower', 7000, [[T27, 600]]]], [[0, 7000, 3.958, 4.5], [7000, 7005, 2.441, 4.5], [7005, 7600, 2.441, 2.875]]],
     [[['Upper', 0, [[T27, 7200]]], ['Lower', 7000, [[T45, 600]]]], [[0, 7000, 2.441, 2.875], [7000, 7200, 2.441, 4.5], [7200, 7600, 3.958, 4.5]]]].forEach(([w, runs], i) => {
      const p = ok(assert, E.T.path(well(S, w)), 'drawing ' + (i + 1)); assert.deepStrictEqual(short(p.tubing), runs, 'drawing ' + (i + 1)); assert.deepStrictEqual(plain(p.casing), []); near(assert, E.T.volume(p.tubing), runs.reduce((a, r) => a + r[2] * r[2] / 1029.4 * (r[1] - r[0]), 0), 1e-9);
      // the shared length: the bore of the inner pipe, the annulus around the outer one, and it is said; the volume of the checks counts it once
      assert.ok(p.said.some((t) => /stands .* inside .*the annulus is the space around the outer one/.test(t)), p.said.join(' | ')); near(assert, S.stats(well(S, w)).capTbg_bbl, E.T.volume(p.tubing), 0.02, 'volume of the drawing'); });
  } },
  { name: 'ST4 an injection string is only said, with its share of the volume', wp: WP, opts: false, run(app, assert) {
    const E = load(), T = E.T, A = plain(E.L.SAMPLES.a1.build()), add = (M, x) => { const r = E.S.op.addInner(M, Object.assign({ in: I.TBG, kind: 'work', name: 'DHCI', inject: { set_psi: null }, pipe: { kind: 'ct', od_in: 0.25, id_in: 0.152 }, top_ft: 0, bot_ft: 7000, hang: 'none', equip: false }, x)); assert.ok(r.ok, JSON.stringify(r.error)); return r.M; };
    const a = ok(assert, T.path(A)), p = ok(assert, T.path(add(A)), 'no question'); assert.deepStrictEqual(plain(p.inner), []); assert.deepStrictEqual(plain(p.tubing), plain(a.tubing)); assert.deepStrictEqual(plain(p.inject), [{ name: 'DHCI', od_in: 0.25, top_ft: 0, bot_ft: 7000 }]);
    const t = p.said.filter((x) => /DHCI/.test(x)); assert.strictEqual(t.length, 1); assert.ok(/injection string DHCI.*not taken.*0\.4[23]/.test(t[0]), '0.0625 x 7000 / 1029.4 = 0.425 bbl: ' + t[0]); assert.notStrictEqual(p.hash, a.hash);
    const n = ok(assert, T.path(add(A, { pipe: { kind: 'ct' } }))); assert.ok(n.said.some((x) => /DHCI.*no OD entered/.test(x)), n.said.join(' | '));
  } },
  { name: 'ST5 refusals name what is wrong', wp: WP, opts: false, run(app, assert) {
    const E = load(), S = E.S, no = (M, code, re) => { const r = plain(E.T.path(M)); assert.strictEqual(r.ok, false); assert.strictEqual(r.code, code, r.text); assert.ok(re.test(r.text) && r.text.length < 300, r.text); };
    no(well(S, [['A', 0, [[T35, 5000]]], ['B', 6000, [[T35, 1600]]]]), 'NO_PIPE', /A, which ends at 5,?000.*B, which starts at 6,?000/); no(well(S, [['Deep', 3000, [[T35, 2000]]]]), 'NO_PIPE', /Deep starts at 3,?000/);
    no(well(S, [['A', 0, [[[3.5, null], 100]]]]), 'NO_STRING', /A has no ID entered/); no(I.models(E).SZ1, 'BESIDE', /Velocity string and .* side by side.*hangs inside the other/);
    no(well(S, [['Long', 0, [[T27, 9000]], 'long'], ['Short', 0, [[T27, 6000]], 'short']]), 'BESIDE', /Short and Long stand side by side/); no(well(S, [['Upper', 0, [[T35, 7005]]], ['Lower', 7000, [[T35, 600]]]]), 'NO_HEAD', /Lower/);
    no(null, 'NO_STRING', /no well schematic/); no(S.blank(), 'NO_STRING', /./);
  } },
  { name: 'ST6 the survey and the hash', wp: WP, opts: false, run(app, assert) {
    const E = load(), S = E.S, T = E.T, A = I.models(E).IN1, sv = (rows) => { const r = S.op.setSurvey(A, rows); assert.ok(r.ok, JSON.stringify(r.error)); return r.M; }, at = (p, z) => p.survey.filter((x) => x[0] === z)[0];
    const p0 = ok(assert, T.path(A, { flow: 'host' })); assert.deepStrictEqual([p0.survey, p0.tvdAt, p0.surveyTo], [null, null, null]);
    const M = sv([[0, 60, 10], [9000, 60, 10]]), p = ok(assert, T.path(M, { flow: 'host' })); assert.ok(p.survey.length <= 60 && p.survey.length > 40); assert.deepStrictEqual(plain(at(p, 7600)), [7600, 3800]); assert.deepStrictEqual(plain(at(p, 7000)), [7000, 3500]); assert.strictEqual(p.survey[59][0], 9000); near(assert, p.tvdAt(7600), 3800, 1e-6); assert.strictEqual(p.surveyTo, 9000);
    const s = ok(assert, T.path(sv([[0, 0, 0], [2000, 0, 0], [3000, 30, 0], [5000, 30, 0]]), { flow: 'host' })); assert.ok(s.said.some((t) => /survey ends at 5,?000/.test(t)), s.said.join()); assert.ok(at(s, 3000) && at(s, 5000) && s.survey[s.survey.length - 1][0] === 7600);
    const long = []; for (let i = 0; i <= 300; i++) long.push([i * 30, Math.min(60, i / 3), 20]); const l = ok(assert, T.path(sv(long), { flow: 'host' })); assert.ok(l.survey.length <= 60 && at(l, 7600) && at(l, 7000)); assert.ok(JSON.stringify(l.survey).length < 1600);
    const h = (X, f) => ok(assert, T.path(X, { flow: f || 'host' })).hash; assert.ok(/^[0-9a-f]{16}$/.test(p0.hash)); assert.strictEqual(h(A, 's100'), p0.hash, 'the choice plays no part'); assert.notStrictEqual(p.hash, p0.hash); assert.notStrictEqual(s.hash, p.hash);
    const N = plain(A); N.doc.title = 'Another name'; N.perfs = []; assert.strictEqual(h(N), p0.hash, 'a title or a perforation is no geometry'); const C = plain(A); C.strings.filter((x) => x.kind === 'production')[0].rows.forEach((r) => { if (r.id_in) r.id_in = 8.535; }); C.strings.filter((x) => x.kind === 'production')[0].pipe.id_in = 8.535; assert.notStrictEqual(h(C), p0.hash, 'the casing');
  } },
  { name: 'ST7 packers, perforations, plug-back depth, shoe, casing', wp: WP, opts: false, run(app, assert) {
    const E = load(), A = plain(E.L.SAMPLES.a1.build()); A.perfs.push(Object.assign({}, A.perfs[0], { id: 'x1', top_ft: 9000, bot_ft: 9010, status: 'squeezed' }), Object.assign({}, A.perfs[0], { id: 'x2', top_ft: 9100, bot_ft: 9110, status: 'planned' }));
    const p = ok(assert, E.T.path(A)); assert.deepStrictEqual(plain(p.packers).map((x) => x.md), [7510]); assert.ok(p.perfs.length && p.perfs[0].top === 9850 && p.perfs.every((x) => x.top >= 9850)); assert.strictEqual(p.packers[0].set, true); assert.deepStrictEqual(plain(p.closed), []); assert.strictEqual(p.pbtd, 10150);
    // what shuts the bore: a plug always, a safety valve only when it is drawn closed; a packer that is not set; the string inside is told apart; the hash follows
    const V = (st) => { const M = plain(E.L.SAMPLES.a1.build()); I.string(M, I.TBG).rows.forEach((r) => { if (st[r.kind]) r.state = st[r.kind]; }); return ok(assert, E.T.path(M)); }, u = V({ packer: 'unset' }), sv = V({ sssv: 'closed', trsv: 'closed', scsssv: 'closed' });
    assert.strictEqual(u.packers[0].set, false); assert.notStrictEqual(u.hash, p.hash); assert.strictEqual(sv.closed.length, 1, JSON.stringify(sv.closed)); assert.notStrictEqual(sv.hash, p.hash); assert.strictEqual(V({ sssv: 'open', trsv: 'open', scsssv: 'open' }).hash, p.hash);
    const n9 = plain(I.models(E).IN9), q9 = ok(assert, E.T.path(n9, { flow: 'host' })); assert.deepStrictEqual(plain(q9.closed).map((x) => [+x.md.toFixed(3), x.inner]), [[5000, false]]); const inn = n9.strings.filter((s) => s.in)[0]; inn.rows.push({ id: 'pz', kind: 'plug', name: 'Plug', len_ft: 1, state: 'closed' }); assert.ok(ok(assert, E.T.path(n9, { flow: 'host' })).closed.some((x) => x.inner === true));
    assert.strictEqual(p.shoe.md, 10180);
    const G7 = plain(E.L.SAMPLES.g7.build()), g = ok(assert, E.T.path(G7)); assert.strictEqual(g.casing[0].from, 0, 'the casing at 18 ft hangs in the same wellhead'); assert.strictEqual(g.casing[0].id_in, 8.681);
    const c = plain(E.L.SAMPLES.a1.build()), pr = c.strings.filter((s) => s.kind === 'production')[0]; pr.pipe.id_in = null; pr.rows.forEach((r) => { delete r.id_in; }); const q = ok(assert, E.T.path(c)); assert.ok(q.casing.every((x) => x.from >= 7700), 'not the next casing outside it: ' + JSON.stringify(q.casing)); assert.ok(q.said.some((t) => /has no ID entered/.test(t)));
  } },
];
