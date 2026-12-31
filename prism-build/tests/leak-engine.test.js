// Release 6.8, WTS_leak and WTS_leakrate_compute (48-calc-leak.js) against the worked examples of _v68-a-shapes.js.
//   LK1 the published example · LK2 gas above a safety valve (E2, E2b, E2c) · LK3 the same leak at full pressure · LK4 liquid, measured stiffness, gas cap (E4, E5)
//   LK5 planner (E3, E3b, E6) · LK6 bubbles and meter (E7, E9, E11) · LK7 a leaking valve that would have passed (E10) · LK8 limits and their units
//   LK9 limits and symmetry of the balance (L1 to L7) · LK10 no ✓ without the temperature change, the high side pressure, three readings (L8), “zero leak” never (L9)
//   LK11 every refusal names its field · LK12 verdict table V-1 to V-5 · LK13 warnings W-1 to W-9, W-6b, W-7
'use strict';
const X = require('./_v68-a-shapes.js'), WP = 'V68A', { A } = X;
const zOf = (W, sg) => (p, t) => W.WTS_gaspvt_z({ sg: sg || X.S, p, t }).z;
const abs = (rows, T) => rows.map((r, i) => ({ t: r.t, p: r.p + A, T: typeof T === 'function' ? T(i) : T }));
const v2 = { V: X.E2.V, cap: X.E2.V, c: 0, al: 0, cp: 0 }, g2 = { H: X.E2.H, sg: X.S }, u2 = { res: 1, dT: 1, V: 0.02 };
const V4 = X.E4.V, v4 = { V: V4, cap: 0, c: X.E4.c, al: X.E4.al, cp: X.E4.cp }, g4 = { H: 0, sg: X.S }, u4 = { res: 1, dT: 0.1, V: 0.02 };
// inputs of the page for E2, E4 and E10
const vol2 = { mode: 'sizes', rows: [{ kind: 'in', id: X.E2.id, wall: X.E2.wall, top: 0, bot: X.E2.md }], extra: X.E2.extra };
const e2 = (o) => Object.assign({ what: 'sssv', mode: 'press', fill: 'gas', leak: 'gas', dir: 'in', psrc: 2500, sg: 0.65, T: 80, dT: 1, res: 1, uV: 2, rows: X.E2.rows, vol: vol2, H: X.E2.H, lim: { key: 'us_sssv' }, patm: A }, o);
const e4 = (o) => Object.assign({ what: 'plug', mode: 'press', fill: 'liquid', leak: 'liquid', dir: 'in', psrc: 5000, T: 120, dT: 0.1, res: 1, uV: 2, liq: 'other', c: X.E4.c, al: X.E4.al, rows: X.E4.rows, vol: { mode: 'sizes', rows: [{ kind: 'in', id: X.E4.id, wall: X.E4.wall, top: 0, bot: X.E4.md }] }, lim: { key: 'us_sssv' }, patm: A }, o);
const e10 = (o) => Object.assign({ mode: 'press', fill: 'gas', leak: 'gas', psrc: 560, sg: 0.65, T: 80, dT: 1, res: 1, uV: 2, rows: X.E10.rows, vol: { mode: 'typed', V: 75.24 }, lim: { key: 'us_sssv' }, patm: A }, o);
const codes = (r) => Array.from(r.warnings, (x) => x.code);
const C = 28316.846592;
module.exports = [
  { name: 'LK1 the published example: 0.28 ft³, 12,270 psi in 15 min is 900 scf/h, forwards and backwards (0.05 %)', wp: WP, run(app, assert) {
    const L = app.win.WTS_leak, E = X.E1, one = () => 1, v = app.toWin({ V: E.V, cap: E.V, c: 0, al: 0, cp: 0 }), g = app.toWin({ H: 0, sg: 0.65 });
    const q = 60 * L.leak(app.toWin([{ t: 0, p: A, T: E.T }, { t: 15, p: A + E.dp, T: E.T }]), v, g, 'gas', app.toWin({ res: 0, dT: 0, V: 0 }), one).q;
    assert.rel(q, E.ours_scfh, 1e-6); assert.rel(q, E.scfh, 5e-4, 'as printed'); assert.rel(L.plan(A, E.T, v, g, 'gas', E.scfh / 60, 1, 0, 0.25, one).pAt(15) - A, E.ours_dp, 1e-6);
  } },
  { name: 'LK2 E2 gas above a safety valve: volume, column, amounts, rate, every part of the uncertainty, warming and cooling', wp: WP, run(app, assert) {
    const W = app.win, L = W.WTS_leak, E = X.E2, z = zOf(W), T = (x) => app.toWin(x);
    assert.rel(L.volume(T(vol2)).V, E.V, 1e-5); for (const [p, w] of [[500, E.top0], [532, E.topL]]) { const c = L.column(p + A, 80, E.H, X.S, z); for (const k of Object.keys(w)) assert.rel(c[k], w[k], 1e-5, k); }
    assert.rel(L.scf(E.V, 500 + A, 80, T(g2), z), E.N0, 1e-5);
    const r = L.leak(T(abs(E.rows, 80)), T(v2), T(g2), 'gas', T(u2), z); r.y.forEach((y, i) => assert.near(y, E.y[i], 2e-3)); for (const [k, w] of [['q', E.q], ['dNdp', E.dNdp], ['dNdT', E.dNdT], ['uFit', E.uFit], ['uRes', E.uRes], ['uT', E.uT], ['uV', E.uV_], ['U', E.U], ['total', E.total]]) assert.rel(r[k], w, 1e-4, k); assert.rel(r.fit.se, E.se, 1e-4);
    assert.rel(L.leak(T(abs(E.rows, 80)), T(v2), T({ H: 0, sg: X.S }), 'gas', T(u2), z).q, E.noColumn, 1e-4); assert.rel(L.noLeakT(T(abs(E.rows, 80)), T(v2), T(g2), 'gas', z), E.tNo, 1e-4);
    const w = T(abs(E.rows, (i) => 80 + i)); assert.rel(L.leak(w, T(v2), T(g2), 'gas', T(u2), z).q, E.warm.q, 1e-4); assert.rel(L.noLeakP(w, T(v2), T(g2), 'gas', z) - A, E.warm.pNo, 1e-5); assert.rel(L.leak(T(abs(E.rows, (i) => 80 - i)), T(v2), T(g2), 'gas', T(u2), z).q, E.cool.q, 1e-4);
    const p = W.WTS_leakrate_compute(T(e2())); assert.ok(p.ok, JSON.stringify(p.errors)); assert.rel(p.q, E.q, 1e-4); assert.rel(p.U, Math.hypot(E.U, p.parts.Z), 1e-4); assert.near(p.parts.Z, 0.1365, 1e-3, 'part of the gas factor'); assert.near(p.dTstar, 27.4565, 2e-3); assert.strictEqual(p.verdict.st, 'ok', p.verdict.text); assert.match(p.verdict.text, /^Below the limit you chose: at most 6\.81 against 15 scf\/min\. Tested at 2,000 to 1,968 psi difference\.$/);
    assert.deepStrictEqual(codes(p), []);
  } },
  { name: 'LK3 the same leak at full pressure: two cases, refused at more than 3 times the tested difference, never in the verdict', wp: WP, run(app, assert) {
    const W = app.win, L = W.WTS_leak, z = zOf(W), F = X.E2.full, k = W.WTS_gaspvt_k(0.65, 80, 0, 0, 0), T = (x) => app.toWin(x); assert.rel(k, X.E2.k, 1e-6);
    let s = L.scaleGas(T({ p1: 2500 + A, p2: 516 + A, T: 80 }), T({ p1: 2500 + A, p2: A, T: 80 }), k, z); assert.rel(s.nozzle, F.open, 1e-6); assert.rel(s.seep, F.seep, 1e-6); const a = L.psi(F.ra, k); assert.rel(a.rc, F.rc, 1e-6); assert.rel(a.v, F.v, 1e-6); assert.ok(a.sonic);
    s = L.scaleGas(T({ p1: 1000 + A, p2: 800 + A, T: 80 }), T({ p1: 1000 + A, p2: A, T: 80 }), k, z); assert.rel(s.nozzle, X.E2.sub.open, 1e-6); assert.rel(s.seep, X.E2.sub.seep, 1e-6);
    let r = W.WTS_leakrate_compute(T(e2())); assert.ok(r.full.ok); assert.rel(r.full.open, 1, 1e-6); assert.rel(r.full.seep, 1.013, 1e-3);
    r = W.WTS_leakrate_compute(T(e2({ psrc: 1000, rows: [800, 806, 811, 817].map((p, i) => ({ t: 5 * i, p })) }))); assert.ok(!r.full.ok); assert.match(r.full.why, /more than 3 times the tested one.*higher difference/);
    assert.match(W.WTS_leakrate_compute(T(e2({ psrc: '' }))).full.why, /not entered/); assert.match(W.WTS_leakrate_compute(T(e2({ res: 100 }))).full.why, /noise/);
    r = W.WTS_leakrate_compute(T(e4({ full: { p1: 5000, p2: 0 } }))); assert.rel(r.full.seep, 5000 / (5000 - 1030), 1e-6); assert.rel(r.full.open, Math.sqrt(5000 / 3970), 1e-6);
  } },
  { name: 'LK4 E4 and E5: tubing full of water, measured stiffness, gas over liquid', wp: WP, run(app, assert) {
    const W = app.win, L = W.WTS_leak, z = zOf(W), T = (x) => app.toWin(x), E = X.E4, P = T(abs(E.rows, 120)), w = W.WTS_wp_integrity.apb.props(1000 + A, 120); assert.rel(w.c, E.c, 1e-5); assert.rel(w.alpha, E.al, 1e-5);
    const vol = L.volume(T(e4().vol)); assert.rel(vol.V, E.V, 1e-6); assert.rel(vol.cp, E.cp, 1e-6); assert.rel(vol.V * (w.c + vol.cp) * L.GAL_FT3 * 100, E.gal100, 1e-5); assert.rel(w.alpha / (w.c + vol.cp), E.psiPerF, 1e-5);
    let r = L.leak(P, T(v4), T(g4), 'liquid', T(u4), z); for (const [k, x] of [['q', E.q], ['U', E.U], ['uFit', E.uFit], ['uRes', E.uRes], ['uT', E.uT], ['uV', E.uV_]]) assert.rel(r[k] * C, x, 1e-4, k); assert.rel(L.noLeakT(P, T(v4), T(g4), 'liquid', z), E.tNo, 1e-5); assert.rel(L.leak(P, T(v4), T(g4), 'gas', T(u4), z).q, E.gasIn, 1e-4);
    r = L.leak(P, T(Object.assign({}, v4, { cap: X.E5.cap * V4 })), T(g4), 'liquid', T(Object.assign({ cap: 0.2 }, u4)), z); for (const [k, x] of [['q', X.E5.q], ['U', X.E5.U], ['uFit', X.E5.uFit], ['uRes', X.E5.uRes], ['uT', X.E5.uT], ['uV', X.E5.uV_], ['uCap', X.E5.uCap]]) assert.rel(r[k] * C, x, 1e-4, k);
    assert.rel(L.leak(P, T(Object.assign({}, v4, { cap: X.E5.cap * V4 })), T(g4), 'gas', T(u4), z).q, X.E5.gasIn, 1e-4);
    // the page: ⚠ until the stiffness is measured; then softer, with gas in it
    let p = W.WTS_leakrate_compute(T(e4())); assert.rel(p.q * C, E.q, 1e-4); assert.strictEqual(p.verdict.st, 'warn'); assert.match(p.verdict.text, /no pass yet: pump a measured volume/);
    p = W.WTS_leakrate_compute(T(e4({ dVp: 5, dpp: 200, dp0: 1000 - A }))); assert.rel(p.stiff.c, E.stiff.c, 1e-5); assert.rel(p.stiff.ratio, E.stiff.ratio, 1e-5); assert.rel(p.stiff.gas, E.stiff.share, 1e-4); assert.near(p.q * C, E.stiff.q, 0.1); assert.deepStrictEqual(codes(p), ['W-6']); assert.match(p.warnings[0].text, /3\.4 times softer than liquid alone: there is gas in it \(about 0\.89 %/); assert.strictEqual(p.verdict.st, 'ok', p.verdict.text);
    p = W.WTS_leakrate_compute(T(e4({ fill: 'cap', cap: X.E5.cap * V4 }))); assert.rel(p.q * C, X.E5.q, 1e-4); assert.rel(p.U * C, Math.hypot(X.E5.U, p.parts.Z * C), 1e-4); assert.strictEqual(p.verdict.st, 'ok', p.verdict.text);
    p = W.WTS_leakrate_compute(T(e4({ liq: 'water' }))); assert.rel(p.q * C, 27.71, 2e-3, 'water at the mean of first and last reading');
  } },
  { name: 'LK5 E3, E3b, E6 planner: time for the gauge and the temperature, pressure at the limit, a cavity that is too small', wp: WP, run(app, assert) {
    const W = app.win, T = (x) => app.toWin(x), E = X.E3; let p = W.WTS_leakrate_compute(T(e2({ rows: [], pl: { p: 500, f: 25 } }))).plan; assert.ok(p.ok, p.why); for (const k of ['dNdp', 'dNdT', 'rise', 'tGauge', 'tNeed', 'pSteady', 'tSteady']) assert.rel(p[k], E[k], 1e-4, k); assert.rel(p.at[1].p, E.p30, 1e-5); assert.strictEqual(p.codes.length, 0);
    p = W.WTS_leakrate_compute(T(e2({ rows: [], H: '', psrc: 1500, vol: { mode: 'typed', V: 0.28 }, pl: { p: 0, f: 25 } }))).plan; assert.rel(p.rise, E.cavity.rise, 1e-4); assert.rel(p.tSrc * 60, E.cavity.sec, 1e-4); assert.strictEqual(p.codes[0].code, 'P-1'); assert.match(p.codes[0].text, /814 psi a minute\. It is too small/); assert.ok(p.at[0].full);
    p = W.WTS_leakrate_compute(T(e4({ rows: [], pl: { p: 1000, f: 25 } }))).plan; for (const k of ['rise', 'tGauge', 'tNeed']) assert.rel(p[k], X.E6[k], 1e-4, k);
    assert.match(W.WTS_leakrate_compute(T(e2({ rows: [], lim: { key: 'zero' }, pl: { p: 500 } }))).plan.why, /largest leak that may stay hidden/); assert.match(W.WTS_leakrate_compute(T(e2({ rows: [], res: 100, lim: { key: 'zero', det: 0.5, u: 'scf/min' }, psrc: 700, pl: { p: 500 } }))).plan.codes[0].text, /before the gauge can tell/);
    p = W.WTS_leakrate_compute(T(e2({ rows: [], dir: 'out', psrc: 0, pl: { p: 500 } }))).plan; assert.ok(p.ok && p.rise < 0 && p.at[1].p < 500);
  } },
  { name: 'LK6 E7, E9, E11: bubbles, a meter at its own pressure and temperature, a bucket on a tubing that cools', wp: WP, run(app, assert) {
    const W = app.win, L = W.WTS_leak, T = (x) => app.toWin(x), b = L.bubble(T({ hose_in: X.E7.hose })); assert.rel(b.d_mm, X.E7.d, 1e-6); assert.rel(b.ml, X.E7.ml, 1e-6); assert.near(L.bubble(T({ d_mm: X.E7.d })).ml, X.E7.ml, 1e-6); assert.strictEqual(L.bubble(T({ ml: 5, k: 20 })).ml, 0.25);
    let r = W.WTS_leakrate_compute(T(e2({ mode: 'bubble', pm: 0, tm: 75, bub: { n: 30, min: 1, hose_in: 0.25 } }))); assert.rel(r.q, X.E7.scf, 1e-5); assert.rel(r.mlmin, X.E7.ml_min, 1e-5); assert.ok(r.parts.V >= 0.5 * r.q); assert.ok(codes(r).includes('W-12'));
    assert.rel(L.t95(4), X.E9.t95, 1e-9); const M = X.E9; r = W.WTS_leakrate_compute(T(e2({ mode: 'flow', pm: M.psia - A, tm: M.T, vstep: 0.1, rows: M.rows.map(([t, v]) => ({ t, v })) }))); assert.rel(r.q, M.q, 1e-5); assert.rel(r.fit.se / r.kMeter, M.se, 1e-4); assert.ok(r.parts.T > 0);
    r = W.WTS_leakrate_compute(T(e4({ liq: 'water', mode: 'flow', pm: 0, dT: X.E11.dT, vstep: 0.01, rows: [0, 5, 10].map((t) => ({ t, v: t * 0.01 })) }))); assert.rel(r.parts.T * C, X.E11.cm3, 1e-4, '1 °F over 10 min hides half of the limit'); assert.strictEqual(r.q * C > 0, true); assert.strictEqual(r.verdict.st, 'ok', r.verdict.text);
    r = W.WTS_leakrate_compute(T(e4({ liq: 'water', mode: 'flow', pm: 0, dT: 2, vstep: 0.01, rows: [0, 5, 10].map((t) => ({ t, v: t * 0.01 })) }))); assert.strictEqual(r.verdict.code, 'V-2', '2 °F hides more than the limit');
    assert.match(W.WTS_leakrate_compute(T(e4({ mode: 'flow', vol: { mode: 'typed', V: '' }, rows: [0, 5, 10].map((t) => ({ t, v: t * 0.01 })) }))).verdict.text, /volume between the barrier and the meter/); assert.match(W.WTS_leakrate_compute(T(e4({ mode: 'bubble', bub: { n: 1, min: 1, d_mm: 5 } }))).errors[0].text, /Bubbles are gas/);
  } },
  { name: 'LK7 E10: a valve that leaks 18 scf/min reads below 15 because the volume filled up. No ✓', wp: WP, run(app, assert) {
    const W = app.win, E = X.E10, r = W.WTS_leakrate_compute(app.toWin(e10())); assert.rel(r.q, E.q, 1e-4); assert.rel(r.U, Math.hypot(E.U, r.parts.Z), 1e-4); assert.rel(r.atMost, E.q + r.U, 1e-4); assert.rel(r.halves[0], E.h1, 1e-4); assert.rel(r.halves[1], E.h2, 1e-4); assert.rel(r.pl / (560 + A), E.r, 1e-6); assert.rel(r.rc, E.rc, 1e-6);
    assert.ok(codes(r).includes('W-4') && codes(r).includes('W-1')); assert.match(r.warnings.find((x) => x.code === 'W-4').text, /92 % of the high side pressure/); assert.strictEqual(r.verdict.st, 'warn'); assert.strictEqual(W.WTS_leakrate_compute(app.toWin(e10({ psrc: '' }))).verdict.st, 'warn');
  } },
  { name: 'LK8 limits: values, sources, units; gas against gas, liquid against liquid', wp: WP, run(app, assert) {
    const L = app.win.WTS_leak, T = (x) => app.toWin(x), l = L.limits(); assert.strictEqual(l.map((x) => x.key).join(), 'us_sssv,us_ssv,no_dhsv,zero,own'); assert.ok(l.every((x) => x.source || x.key === 'own')); assert.ok(!/250\.804|5 ft³\/min|200 cm³/.test(JSON.stringify(l)), 'the old rule is not offered');
    assert.rel(1 / L.SM3, X.LIM.sm3, 2e-6); assert.rel(L.limitOf(T({ key: 'no_dhsv' }), 'gas').q, X.LIM.no, 1e-6); assert.rel(L.limitOf(T({ key: 'us_sssv' }), 'liquid').q / 5.614583 * 1440, X.LIM.bpd400, 1e-6); assert.rel(L.limitOf(T({ key: 'own', v: 900, u: 'scf/h', src: 'x' }), 'gas').q, 15, 1e-12); assert.rel(L.limitOf(T({ key: 'own', v: X.LIM.bpd400, u: 'bbl/d', src: 'x' }), 'liquid').q * C, 400, 1e-6);
    assert.rel(L.limitOf(T({ key: 'own', v: 1, u: 'gal/h', src: 'x' }), 'liquid').q * C, 3785.411784 / 60, 1e-9); assert.strictEqual(L.limitOf(T({ key: 'own', v: 1, u: 'gal/h', src: 'x' }), 'gas').err, 'L-11'); assert.strictEqual(L.limitOf(T({ key: 'own', v: 1, u: 'scf/h' }), 'gas').err, 'L-12'); assert.strictEqual(L.limitOf(T({ key: 'own', v: 0, u: 'scf/h', src: 'x' }), 'gas').err, 'L-12');
  } },
  { name: 'LK9 limits and symmetry: nothing moves = 0, plain formula, gas share to 0 and to 1, out = minus in, cooling at one pressure', wp: WP, run(app, assert) {
    const W = app.win, L = W.WTS_leak, z = zOf(W), T = (x) => app.toWin(x), E = X.E2;
    assert.strictEqual(L.leak(T(E.rows.map((r) => ({ t: r.t, p: 514.696, T: 80 }))), T(v2), T(g2), 'gas', T(u2), z).q, 0);
    assert.rel(L.amounts(T(abs(E.rows, 80)), T(v2), T({ H: 0, sg: X.S }), 'gas', z)[6] / 30, X.LIM.plain, 1e-6); assert.rel(E.V * L.KSC / 539.67 * ((532 + A) / z(532 + A, 80) - (500 + A) / z(500 + A, 80)) / 30, X.LIM.plain, 1e-6);
    X.LIM.cap.forEach(([f, q]) => assert.rel(L.leak(T(abs(X.E4.rows, 120)), T(Object.assign({}, v4, { cap: f * V4 })), T(g4), 'liquid', T(u4), z).q * C, q, 1e-4, 'cap ' + f));
    X.LIM.share.forEach(([f, q]) => assert.rel(L.leak(T(abs(E.rows, 80)), T({ V: E.V, cap: f * E.V, c: 3e-6, al: 2.5e-4, cp: 0 }), T(g2), 'gas', T(u2), z).q, q, 1e-4, 'share ' + f));
    const a = W.WTS_leakrate_compute(T(e2())), b = W.WTS_leakrate_compute(T(e2({ dir: 'out', psrc: 0 }))); assert.strictEqual(b.q, -a.q); assert.ok(codes(b).includes('W-3')); assert.match(b.warnings.find((x) => x.code === 'W-3').text, /rose although it should fall/); assert.notStrictEqual(b.verdict.st, 'ok');
    const c = W.WTS_leakrate_compute(T(e2({ rows: E.rows.map((r, i) => ({ t: r.t, p: 500, T: 80 + 3 * i })) }))); assert.ok(c.q < -c.U); assert.ok(codes(c).includes('W-3')); assert.notStrictEqual(c.verdict.st, 'ok');
  } },
  { name: 'LK10 never a ✓ without the unseen temperature change, the high side pressure or three readings, in every mode and filling; “zero leak” in no result', wp: WP, run(app, assert) {
    const W = app.win, T = (x) => app.toWin(x), bases = [e2(), e2({ dir: 'out', psrc: 0, rows: [500, 499, 499, 498].map((p, i) => ({ t: 10 * i, p })) }), e4({ dVp: 0.75, dpp: 100, dp0: 900 }), e4({ fill: 'cap', cap: 3 }), e2({ mode: 'flow', vstep: 0.01, rows: [0, 10, 20, 30].map((t) => ({ t, v: t / 10 })) }), e4({ liq: 'water', mode: 'flow', vstep: 0.001, rows: [0, 10, 20, 30].map((t) => ({ t, v: t / 1000 })) }), e2({ mode: 'bubble', bub: { n: 20, min: 30, ml: 5, k: 20 } })];
    for (const b of bases) for (const lim of [{ key: 'us_sssv' }, { key: 'zero', det: 1e6, u: b.leak === 'gas' ? 'scf/min' : 'cm3/min' }]) {
      const say = b.mode + ' ' + b.fill + ' ' + lim.key, r = W.WTS_leakrate_compute(T(Object.assign({}, b, { lim }))); assert.ok(r.ok, say + JSON.stringify(r.errors)); if (lim.key !== 'zero' || !(r.resolved && r.q > 0)) assert.strictEqual(r.verdict.st, 'ok', say + ': ' + r.verdict.text + codes(r));
      for (const o of [{ dT: '' }, { psrc: '' }]) assert.notStrictEqual(W.WTS_leakrate_compute(T(Object.assign({}, b, { lim }, o))).verdict.st, 'ok', say + JSON.stringify(o)); if (b.mode !== 'bubble') assert.notStrictEqual(W.WTS_leakrate_compute(T(Object.assign({}, b, { lim, rows: [b.rows[0], b.rows[3]] }))).verdict.st, 'ok', say + ' two readings');
      assert.ok(!/zero leak/i.test(r.verdict.text + r.warnings.map((x) => x.text).join()), say);
    }
  } },
  { name: 'LK11 every refusal says what is wrong and names its field and row', wp: WP, run(app, assert) {
    const W = app.win, T = (x) => app.toWin(x), rows = (f) => X.E2.rows.map((r, i) => Object.assign({}, r, f(i))), no = (o, code, field, re, row) => { const r = W.WTS_leakrate_compute(T(o)); assert.ok(!r.ok && r.q === null); const e = r.errors.find((x) => x.code === code && x.field === field); assert.ok(e, code + ' ' + field + ' in ' + JSON.stringify(r.errors)); assert.match(e.text, re); if (row) assert.strictEqual(e.row, row); };
    no(e2({ vol: { mode: 'typed', V: '' } }), 'L-1', 'V', /closed volume/); no(e2({ vol: { mode: 'typed', V: 60000 } }), 'L-1', 'V', /50,000/); no(e2({ vol: { mode: 'sizes', rows: [] } }), 'L-1', 'V', /pipe sizes and depths/); no(e2({ rows: [{ t: 0, p: 500 }] }), 'L-2', 't', /Two readings/);
    no(e2({ rows: rows((i) => (i === 2 ? { p: '' } : {})) }), 'L-2', 'p', /Reading 3: the pressure is missing/, 3); no(e2({ rows: rows((i) => (i === 4 ? { t: 15 } : {})) }), 'L-3', 't', /Reading 5: the time is not later/, 5); no(e2({ rows: rows((i) => (i === 1 ? { p: -20 } : {})) }), 'L-4', 'p', /below vacuum/, 2); no(e2({ sg: 1.4, T: 40 }), 'L-5', 'T', /pseudo-critical/i);
    no(e4({ c: '' }), 'L-6', 'c', /compressibility/); no(e4({ al: '' }), 'L-6', 'al', /thermal expansion/); no(e4({ fill: 'cap' }), 'L-7', 'cap', /gas volume at the start/); no(e4({ fill: 'cap', cap: 500 }), 'L-7', 'cap', /larger than the closed volume/); no(e4({ fill: 'cap', cap: 0 }), 'L-7', 'cap', /above 0/);
    const sz = (l) => e2({ vol: { mode: 'sizes', rows: l } }); no(sz([{ kind: 'in', id: 3, top: 0, bot: 100 }, { kind: 'ann', id: 6, od: 7, top: 0, bot: 100 }]), 'L-8', 'od', /Row 2: the inner pipe does not fit/, 2); no(sz([{ kind: 'in', id: 3, top: 0, bot: 100 }, { kind: 'in', id: 2, top: 50, bot: 200 }]), 'L-8', 'top', /Row 2 overlaps row 1/, 2); no(sz([{ kind: 'in', id: 3, top: 100, bot: 100 }]), 'L-8', 'bot', /deeper than the top/, 1); no(sz([{ kind: 'in', id: '', top: 0, bot: 100 }]), 'L-8', 'id', /inside diameter/, 1);
    no(e2({ fill: '' }), 'L-9', 'fill', /filled/); no(e2({ leak: '' }), 'L-9', 'leak', /what leaks/); no(e2({ from: 20, to: 10 }), 'L-10', 'from', /before the last/); no(e2({ from: 11, to: 16 }), 'L-10', 'from', /Fewer than two/); no(e2({ lim: { key: 'own', v: 1, u: 'L/min', src: 'x' } }), 'L-11', 'limU', /no conversion/); no(e2({ lim: { key: 'own', v: 1, u: 'scf/min', src: ' ' } }), 'L-12', 'limSrc', /where it comes from/);
    no(e2({ rows: rows((i) => (i < 6 ? { T: 80 } : {})) }), 'L-13', 'T', /Reading 7 has no temperature/, 7); no(e2({ T: '' }), 'L-13', 'T', /mean temperature/); no(e4({ dVp: 5, dpp: 200 }), 'L-14', 'dp0', /all three or none/);
    // temperatures straight in time between two measured ones; the mean value is not mixed in
    const r = W.WTS_leakrate_compute(T(e2({ T: 200, rows: rows((i) => (i === 0 || i === 6 ? { T: 80 + i } : {})) }))); assert.rel(r.q, X.E2.warm.q, 1e-4); assert.strictEqual(r.tGaps, 5);
  } },
  { name: 'LK12 verdict table: above, too close, below, not resolved, zero limit with and without the size that may hide', wp: WP, run(app, assert) {
    const W = app.win, T = (x) => app.toWin(x), v = (o) => W.WTS_leakrate_compute(T(e2(o))).verdict, own = (x) => ({ lim: { key: 'own', v: x, u: 'scf/min', src: 'procedure 7' } });
    let r = v(own(6.3)); assert.strictEqual(r.code + r.st, 'V-1bad'); assert.match(r.text, /above the limit: 6\.39 against 6\.3 scf\/min/); r = v(own(6.39)); assert.match(r.text, /6\.391 against 6\.39 /, 'as many figures as it takes'); r = v(own(6.5)); assert.strictEqual(r.code + r.st, 'V-2warn'); assert.match(r.text, /Too close to call/); r = v(own(6.9)); assert.strictEqual(r.code + r.st, 'V-3ok');
    assert.strictEqual(v({ dT: '' }).text, 'Below the limit if the temperature did not change: say how much it can have changed.'); const flat = [500, 500, 500, 501, 500].map((p, i) => ({ t: 5 * i, p })); r = W.WTS_leakrate_compute(T(e2({ rows: flat }))); assert.ok(!r.resolved); assert.match(r.seen, /No leak can be told from the noise\. If there is one, it is at most/); assert.strictEqual(r.verdict.st, 'ok');
    r = v({ lim: { key: 'zero' } }); assert.strictEqual(r.st, 'bad'); assert.match(r.text, /A leak is seen/); r = v({ rows: flat, lim: { key: 'us_ssv' } }); assert.strictEqual(r.st, 'warn'); assert.match(r.text, /No leak seen, but there can be one of up to/); r = v({ rows: flat, lim: { key: 'zero', det: 5, u: 'scf/min' } }); assert.strictEqual(r.st, 'ok', r.text); assert.match(r.text, /you allow 5 scf\/min to stay hidden/); r = v({ rows: flat, lim: { key: 'zero', det: 0.1, u: 'scf/min' } }); assert.strictEqual(r.st, 'warn'); assert.strictEqual(v({ rows: flat, dT: '', lim: { key: 'zero', det: 5, u: 'scf/min' } }).st, 'warn'); assert.strictEqual(v({ lim: { key: '' } }).st, null);
  } },
  { name: 'LK13 warnings: rate that grows, stiffness taken at a higher pressure or too stiff, thermal part, wrong way, short test, column not counted', wp: WP, run(app, assert) {
    const W = app.win, T = (x) => app.toWin(x), run = (o) => W.WTS_leakrate_compute(T(o)); let r = run(e2({ rows: [500, 501, 503, 507, 513, 521, 531].map((p, i) => ({ t: 5 * i, p })) })); assert.ok(codes(r).includes('W-2')); assert.strictEqual(r.verdict.st, 'warn');
    r = run(e4({ dVp: 5, dpp: 200, dp0: 3000 })); assert.deepStrictEqual(codes(r), ['W-6', 'W-6b']); assert.match(r.warnings[1].text, /pumped at a higher pressure/); assert.strictEqual(r.verdict.st, 'warn'); r = run(e4({ dVp: 1, dpp: 200, dp0: 1000 })); assert.deepStrictEqual(codes(r), ['W-6b']); assert.match(r.warnings[0].text, /stiffer than liquid alone/); assert.notStrictEqual(r.verdict.st, 'ok');
    r = run(e2({ rows: X.E2.rows.map((x, i) => ({ t: x.t, p: x.p, T: 80 + 3 * i })) })); assert.ok(codes(r).includes('W-7'), codes(r).join()); assert.notStrictEqual(r.verdict.st, 'ok'); r = run(e2({ psrc: 510 })); assert.ok(codes(r).includes('W-5')); assert.match(r.verdict.text, /No verdict/); r = run(e2({ dir: 'out', psrc: 505, rows: [500, 495, 490].map((p, i) => ({ t: i, p })) })); assert.match(r.verdict.text, /No verdict/);
    r = run(e2({ rows: X.E2.rows.slice(0, 5), H: '' })); assert.deepStrictEqual(codes(r).sort(), ['W-8', 'W-9']); assert.ok(!codes(run(e2({ what: 'plug', rows: X.E2.rows.slice(0, 5) }))).includes('W-9')); r = run(e4({ psrc: 1100 })); assert.ok(codes(r).includes('W-4'), 'liquid: the difference fell below 80 %'); r = run(e4({ vol: { mode: 'typed', V: 292.5 } })); assert.ok(codes(r).includes('W-11'));
  } },
  { name: 'LK14 a leak worked forward into water with a little gas, stiffness pumped at up to 1.24 times the pressure of the test: the top of the range is never below the true leak', wp: WP, run(app, assert) {
    const W = app.win, V = 300, N = 0.01 * V * 1000, c = 3.3e-6, vol = (p) => N / p - V * c * (p - 1000);      // gas and water together at p (psia, one temperature, ideal gas): what goes in is the fall of this volume
    for (const f of [0.8, 1, 1.1, 1.2, 1.24]) for (const cm3 of [50, 200, 390]) {
      const q = cm3 / C, at = (t) => { let a = 100, b = 9000; for (let k = 0; k < 90; k++) { const m = (a + b) / 2; if (vol(1000) - vol(m) < q * t) a = m; else b = m; } return a; }, rows = [0, 5, 10, 15, 20, 25, 30].map((t) => ({ t, p: at(t) - A })), mean = (rows[0].p + rows[6].p) / 2 + A, p1 = f * mean - 20, dV = (vol(p1) - vol(p1 + 40)) * 1728 / 231;
      const r = W.WTS_leakrate_compute(app.toWin({ mode: 'press', fill: 'liquid', leak: 'liquid', psrc: 8000, T: 100, dT: 0, res: 0.0001, uV: 0, liq: 'other', c, al: 2e-4, rows, vol: { mode: 'typed', V }, dVp: dV, dpp: 40, dp0: p1 - A, lim: { key: 'us_sssv' }, patm: A })); assert.ok(r.ok, JSON.stringify(r.errors)); assert.ok(r.atMost * C > cm3 * 0.985, 'pumped at ' + f + ' times: at most ' + r.atMost * C + ', true ' + cm3); if (f < 0.9) assert.strictEqual(r.parts.cap, 0); if (f > 1.05) assert.ok(r.parts.cap > 0.05 * r.q);
    }
  } },
  { name: 'LK16 a meter at 250 psig: Z counts there, and the gas before the meter breathes (numbers of a separate program)', wp: WP, run(app, assert) {
    const r = app.win.WTS_leakrate_compute(app.toWin({ mode: 'flow', fill: 'gas', leak: 'gas', psrc: 2000, sg: 0.65, T: 110, dT: 0.5, pm: 250, tm: 70, vstep: 0.1, um: 1.5, vol: { mode: 'typed', V: 60 }, patm: A, rows: [[0, 10], [3, 14.1], [6, 18.3], [9, 22.2], [12, 26.5]].map(([t, v]) => ({ t, v })) })); assert.rel(r.q, 25.3091, 1e-4); assert.rel(r.U, 0.72038, 1e-3);
  } },
  { name: 'LK15 gas over liquid in a pipe without a known wall: said when the gas is so little that the stretch counts', wp: WP, run(app, assert) {
    const go = (cap) => codes(app.win.WTS_leakrate_compute(app.toWin(e4({ fill: 'cap', cap, vol: { mode: 'typed', V: V4 } })))); assert.ok(go(0.05).includes('W-11')); assert.ok(!go(6).includes('W-11'));
  } },
];
