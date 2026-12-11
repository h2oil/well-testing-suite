// Release 5.4 lane 5.4/L1 — the well path planner engine WTS_wp_plan (prism-build/49-calc-wp-plan.js; docs/V5X-PLAN.md section 5.4 §3.2, §4, §6;
// fixture tests/_v5x-54-shapes.js v5x-54-1). Every geometry number is checked twice: against the fixture's closed forms (±0.001 ft / 0.0001°)
// and through WTS_wellbore.surveyMC on the designed rows (round trip ±0.01 ft).
//
//   PE1  PL-F1 build-hold: design → keyRows, EOB, TD, target hit; the rows round trip; the rounded adopted rows; DLS_OVER at 2.5 °/100 ft
//   PE2  solveTangent (PL-F1 L², L, γ, θ) and PL-F5 inside the turn (dlsMin 16.852, R_max 340) — direct and through design
//   PE3  PL-F2 the minimum-curvature pair through WTS_wellbore.mc (the additive export) and a curve leg by end angles
//   PE4  PL-F3 S-well: solveTangent2 (|v|², L, γ, θ), EOB / SOD / TD, DLS per leg
//   PE5  PL-F4 3D curve-hold from an inclined start: curve length, toolface, EOC angles and position, the hit
//   PE6  PL-F6 rule T1: tie at a deviated survey station (planFromIdx, the survey kept verbatim); the naive list differs; TIE_BELOW_SURVEY; MD·TVD refused
//   PE7  hold to MD / TVD; TVD_UNREACHED on a horizontal hold
//   PE8  curve by toolface (vertical start: τ = the build azimuth; inclined: τ from the high side) = toolfaceStep = the closed-form rotation
//   PE9  S-well with an inclined in-plane start and incEnd ≠ 0 (round trip); NOT_IN_PLANE for an out-of-plane start
//   PE10 DLS_EQUIP (equipment in a section above the equipment limit; off when blank); DLS_OVER tolerance at the limit
//   PE11 bad inputs never throw; 20 legs ≤ 5 ms
//   PE12 METHODS = the fixture; the D17 rows in WTS_wp_vlp.METHOD_TABLE; register status(planGeometry) = status(minCurvature); the wp.dlsLimits queue entry
//   PE13 adoptRows: survey above the tie verbatim, plan rows rounded, the 2,000-row cap by the largest-dogleg rule (above-tie rows never decimated), hash16
//   PE14 turns of 180° or more stay exact (split into sub-arcs ≤ 90°); a target behind the start is refused (TARGET_MISSED ✗, no loop designed); a
//        missed target makes the design ok:false and adoptRows refuses it
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-54-shapes.js'));

const WP = 'V54L1';
const J = (o) => JSON.parse(JSON.stringify(o));
const D2R = Math.PI / 180, Rof = (bur) => 18000 / (Math.PI * bur);
const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want + ' (tol ' + tol + ')');
const T = F.TOL;
const t1 = F.PL_F1_buildHold.input.target;
const planF1 = (P) => ({ legs: P.templates.buildHold({ kopMd: 2000, bur: 3, target: 'T1' }), targets: [J(t1)] });
const tPolar = (id, disp, azi, tvd, r) => ({ id, n_ft: disp * Math.cos(azi * D2R), e_ft: disp * Math.sin(azi * D2R), tvd_ft: tvd, r_ft: r == null ? 10 : r });
const built = (W, assert) => assert.ok(W.WTS_wp_plan && !W.WTS_wp_plan.NOT_BUILT, 'WTS_wp_plan is built (not the Wave-0 stub)');
const last = (D) => D.mc.stations[D.mc.stations.length - 1];

module.exports = [
  {
    name: 'PE1 PL-F1 build-hold: keyRows / EOB / TD / hit = the fixture; the rows round trip through surveyMC; rounded adopted rows; DLS_OVER at 2.5',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan, f = F.PL_F1_buildHold; built(W, assert);
      assert.deepStrictEqual(J(P.templates.buildHold({ kopMd: 2000, bur: 3, target: 'T1' })), [{ type: 'hold', toMd: 2000 }, { type: 'toTarget', target: 'T1', dls: 3 }], 'template');
      const D = P.design(app.toWin(planF1(P)));
      assert.ok(D.ok, JSON.stringify(D.errors));
      assert.strictEqual(D.keyRows.length, f.keyRows.length, 'key rows');
      D.keyRows.forEach((r, i) => { near(assert, r[0], f.keyRows[i][0], T.closed, 'keyRow ' + i + ' MD'); near(assert, r[1], f.keyRows[i][1], T.deg, 'keyRow ' + i + ' inc'); near(assert, r[2], f.keyRows[i][2], T.deg, 'keyRow ' + i + ' azi'); });
      const cv = D.legs.filter((l) => l.type === 'curve')[0], hd = D.legs[D.legs.length - 1];
      near(assert, cv.md1, f.eob.md, T.closed, 'EOB MD'); near(assert, cv.tvd1, f.eob.tvd, T.closed, 'EOB TVD'); near(assert, Math.hypot(cv.n1, cv.e1), f.eob.disp, T.closed, 'EOB disp');
      near(assert, cv.n1, f.eob.n, T.closed, 'EOB N'); near(assert, cv.e1, f.eob.e, T.closed, 'EOB E'); near(assert, cv.dls, 3, 1e-9, 'build DLS');
      near(assert, cv.tf, 45, T.deg, 'vertical start: toolface = the build azimuth');
      near(assert, hd.md1, f.td.md, T.closed, 'TD MD'); near(assert, hd.tvd1, f.td.tvd, T.closed, 'TD TVD'); near(assert, Math.hypot(hd.n1, hd.e1), f.td.disp, T.closed, 'TD disp');
      near(assert, D.tdMd, f.td.md, T.closed, 'D.tdMd'); near(assert, D.tdTvd, f.td.tvd, T.roundTrip, 'D.tdTvd (surveyMC of the rows)');
      assert.strictEqual(D.targets.length, 1); assert.ok(D.targets[0].inside && D.targets[0].miss_ft < T.roundTrip, 'target hit'); near(assert, D.targets[0].hitMd, f.td.md, T.roundTrip, 'hit MD');
      // the full row list (100 ft spacing) through the real surveyMC — independent evaluation of the designed rows
      const mc = W.WTS_wellbore.surveyMC(J(D.rows)), z = mc.stations[mc.stations.length - 1];
      assert.ok(mc.ok && !mc.warnings.some((w) => w.code === 'SURVEY_TIE_IN'), 'surface tie: no tie-in added');
      near(assert, z.tvd, f.td.tvd, T.roundTrip, 'MC TD TVD'); near(assert, z.n, t1.n_ft, T.roundTrip, 'MC N'); near(assert, z.e, t1.e_ft, T.roundTrip, 'MC E');
      near(assert, mc.at(f.eob.md).tvd, f.eob.tvd, T.roundTrip, 'MC EOB TVD');
      assert.ok(D.rows.every((r, i) => i === 0 || r[0] > D.rows[i - 1][0]), 'MD rises');
      assert.ok(D.rows.some((r) => r[0] === 2100) && D.rows.some((r) => r[0] === 9600), 'stations at the 100 ft spacing');
      assert.strictEqual(D.planFromIdx, 0); assert.strictEqual(D.rows[0][0], 0);
      assert.ok(!D.checks.length, 'no check at the default 10 °/100 ft');
      // adopted rows are rounded to 0.001 ft / 0.0001°: the key rows alone reproduce the fixture's rounded-rows result
      const A = P.adoptRows({ ok: true, rows: J(D.keyRows), planFromIdx: 0 }), rr = f.roundedRowsResult, ma = W.WTS_wellbore.surveyMC(J(A.rows));
      // (the fixture key rows carry EOB MD 2,816.385, the closed form 2,816.38446 rounds to 2,816.384: both inside ±0.001 ft)
      A.rows.forEach((r, i) => { near(assert, r[0], f.keyRows[i][0], T.closed + 1e-4, 'rounded row ' + i + ' MD (two 0.0005 roundings)'); near(assert, r[1], f.keyRows[i][1], T.deg, 'rounded row ' + i + ' inc'); assert.strictEqual(r[0], Math.round(r[0] * 1e3) / 1e3); });
      // the fixture's rounded-rows result belongs to its own rows (PS3); the adopted rows (rounded the other way at EOB) stay within the round-trip tolerance
      near(assert, ma.stations[2].tvd, rr.eobTvd, T.roundTrip, 'rounded EOB TVD'); near(assert, ma.stations[3].tvd, rr.tdTvd, T.roundTrip, 'rounded TD TVD');
      near(assert, ma.stations[3].n, rr.nE, T.roundTrip, 'rounded N'); near(assert, ma.stations[3].dep, rr.dep, T.roundTrip, 'rounded dep'); near(assert, ma.stations[2].dls, rr.dls, 1e-4, 'rounded DLS');
      assert.ok(Math.abs(ma.stations[3].tvd - 9000) < 0.01 && Math.abs(ma.stations[3].dep - 3000) < 0.01, 'rounding moves the TD by < 0.01 ft');
      // DLS limit 2.5 → DLS_OVER on the build only
      const D2 = P.design(app.toWin(planF1(P)), { dlsMax: 2.5 }), c = D2.checks.filter((x) => x.code === 'DLS_OVER'), w = f.dlsMax25;
      assert.ok(D2.ok, 'DLS_OVER is a warning, not a failure');
      assert.strictEqual(c.length, 1, 'one DLS_OVER'); assert.strictEqual(c[0].sev, 'warn');
      near(assert, c[0].md0, w.md0, T.closed, 'DLS_OVER md0'); near(assert, c[0].md1, w.md1, T.closed, 'DLS_OVER md1'); near(assert, c[0].value, w.value, 1e-9, 'value'); assert.strictEqual(c[0].limit, w.limit);
    },
  },
  {
    name: 'PE2 solveTangent: PL-F1 L² / L / γ / θ; PL-F5 TARGET_INSIDE_TURN with dlsMin 16.852 and R_max 340 (direct and through design)',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan, f = F.PL_F1_buildHold, f5 = F.PL_F5_insideTurn; built(W, assert);
      const s = P.solveTangent(7000, 3000, Rof(3));
      assert.ok(s.ok); near(assert, s.L2, f.L2, 0.2, 'L²'); near(assert, s.L, f.L, T.closed, 'L'); near(assert, s.gammaDeg, f.gammaDeg, T.deg, 'γ'); near(assert, s.thetaDeg, f.thetaDeg, T.deg, 'θ');
      const x = P.solveTangent(f5.a, f5.b, Rof(f5.bur));
      assert.strictEqual(x.ok, false); assert.strictEqual(x.code, f5.code); near(assert, x.dlsMin, f5.dlsMin, T.closed, 'dlsMin'); near(assert, x.Rmax, f5.Rmax, T.closed, 'R_max');
      // the dlsMin is the exact limit: at dlsMin the target sits on the turning circle (L = 0), just above it the solve succeeds
      const atMin = P.solveTangent(f5.a, f5.b, Rof(f5.dlsMin * 1.0001));
      assert.ok(atMin.ok && atMin.L < 10, 'just above dlsMin the tangent exists (L ' + atMin.L + ')');
      const D = P.design(app.toWin({ legs: [{ type: 'hold', toMd: f5.kopMd }, { type: 'toTarget', target: 'T', dls: f5.bur }], targets: [{ id: 'T', n_ft: f5.b, e_ft: 0, tvd_ft: f5.kopMd + f5.a, r_ft: 0 }] }));
      assert.strictEqual(D.ok, false); assert.strictEqual(D.code, 'TARGET_INSIDE_TURN');
      const c = D.checks.find((k) => k.code === 'TARGET_INSIDE_TURN');
      assert.ok(c && c.sev === 'error', 'check ✗'); near(assert, c.value, f5.dlsMin, T.closed, 'check dlsMin'); assert.strictEqual(c.limit, f5.bur);
      assert.ok(/16\.85/.test(c.msg), 'the message names the DLS needed');
      assert.ok(!D.checks.some((k) => k.code === 'TARGET_MISSED'), 'no second ✗ for the same failure');
      const ok = P.design(app.toWin({ legs: [{ type: 'hold', toMd: f5.kopMd }, { type: 'toTarget', target: 'T', dls: 17 }], targets: [{ id: 'T', n_ft: f5.b, e_ft: 0, tvd_ft: f5.kopMd + f5.a, r_ft: 0 }] }));
      assert.ok(ok.ok && ok.targets[0].inside, 'at 17 °/100 ft the target is reached');
    },
  },
  {
    name: 'PE3 PL-F2 the minimum-curvature pair through WTS_wellbore.mc (dogleg / arc); a curve leg by end angles from S1 to S2 = the fixture deltas',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan, f = F.PL_F2_mcPair, mc = W.WTS_wellbore.mc; built(W, assert);
      assert.ok(mc && ['tan', 'dogleg', 'arc', 'angles'].every((k) => typeof mc[k] === 'function'), 'WTS_wellbore.mc');
      const b = mc.dogleg(10, 45, 14, 50);
      near(assert, Math.cos(b), f.cosBeta, 1e-9, 'cos β'); near(assert, b / D2R, f.doglegDeg, 1e-5, 'β');
      const a = mc.arc(mc.tan(10, 45), mc.tan(14, 50), b, 100, 1);
      near(assert, a.d[2], f.dTvd, 1e-4, 'ΔTVD'); near(assert, a.d[0], f.dN, 1e-4, 'ΔN'); near(assert, a.d[1], f.dE, 1e-4, 'ΔE');
      const ang = mc.angles(a.t); near(assert, ang.inc, 14, 1e-9, 'end inc'); near(assert, ang.azi, 50, 1e-9, 'end azi');
      // a curve leg by end angles at the pair's own DLS covers exactly 100 ft
      const D = P.design(app.toWin({ tie: { md: 0, inc: 10, azi: 45 }, legs: [{ type: 'curve', dls: f.dls, toInc: 14, toAzi: 50 }] }));
      assert.ok(D.ok, JSON.stringify(D.errors));
      const L = D.legs[0];
      near(assert, L.len, 100, 1e-3, 'length'); near(assert, L.dls, f.dls, 1e-9, 'DLS'); near(assert, L.tvd1, f.dTvd, 1e-3, 'ΔTVD'); near(assert, L.n1, f.dN, 1e-3, 'ΔN'); near(assert, L.e1, f.dE, 1e-3, 'ΔE');
      // RF from the closed form
      near(assert, 2 / b * Math.tan(b / 2), f.RF, 1e-7, 'RF');
    },
  },
  {
    name: 'PE4 PL-F3 S-well: solveTangent2 (|v|², L, γ, θ); EOB / SOD / TD = the fixture; DLS 2.5 / 0 / 2.0; the target hit',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan, f = F.PL_F3_sWell; built(W, assert);
      const R1 = Rof(2.5), R2 = Rof(2), s = P.solveTangent2([2500 - R1 - R2, 6500], R1, R2);
      assert.ok(s.ok); near(assert, f.v[0], 2500 - R1 - R2, T.closed, 'v_H'); near(assert, s.v2, f.v2, 0.5, '|v|²'); near(assert, s.vAbs, f.vAbs, T.closed, '|v|'); near(assert, s.L, f.L, T.closed, 'L');
      near(assert, s.gammaDeg, f.gammaDeg, T.deg, 'γ'); near(assert, s.thetaDeg, f.thetaDeg, T.deg, 'θ');
      const tpl = P.templates.sWell({ kopMd: 1500, bur: 2.5, dropRate: 2, incEnd: 0, target: 'T' });
      assert.deepStrictEqual(J(tpl), [{ type: 'hold', toMd: 1500 }, { type: 'sTarget', target: 'T', dls: 2.5, dropDls: 2, incEnd: 0 }]);
      const D = P.design(app.toWin({ legs: tpl, targets: [tPolar('T', 2500, 120, 8000)] }));
      assert.ok(D.ok, JSON.stringify(D.errors));
      const L = D.legs; assert.deepStrictEqual(J(L.map((x) => x.type)), ['hold', 'curve', 'hold', 'curve']);
      const H = (x) => Math.hypot(x.n1, x.e1);
      near(assert, L[1].md1, f.eob.md, T.closed, 'EOB MD'); near(assert, L[1].tvd1, f.eob.tvd, T.closed, 'EOB TVD'); near(assert, H(L[1]), f.eob.disp, T.closed, 'EOB H');
      near(assert, L[2].md1, f.sod.md, T.closed, 'SOD MD'); near(assert, L[2].tvd1, f.sod.tvd, T.closed, 'SOD TVD'); near(assert, H(L[2]), f.sod.disp, T.closed, 'SOD H');
      near(assert, L[3].md1, f.td.md, T.closed, 'TD MD'); near(assert, L[3].tvd1, f.td.tvd, T.closed, 'TD TVD'); near(assert, H(L[3]), f.td.disp, T.closed, 'TD H');
      near(assert, L[1].inc1, f.thetaDeg, T.deg, 'hold inclination');
      f.dls.forEach((d, i) => near(assert, L[1 + i].dls, d, 1e-9, 'DLS leg ' + (i + 1)));
      near(assert, L[3].tf, 180, 1e-6, 'drop toolface 180°');
      const z = last(D); near(assert, z.tvd, f.td.tvd, T.roundTrip, 'MC TD TVD'); near(assert, z.dep, f.td.disp, T.roundTrip, 'MC TD H'); near(assert, z.inc, 0, 1e-6, 'vertical at TD');
      assert.ok(D.targets[0].inside, 'hit');
    },
  },
  {
    name: 'PE5 PL-F4 3D curve-hold from 30° / 45°: curve 381.322 ft, toolface 50.470°, EOC 41.2537° / 62.9222° at the fixture point, the hold reaches the target',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan, f = F.PL_F4_curveToTarget3D; built(W, assert);
      const D = P.design(app.toWin({ tie: { md: 0, inc: 30, azi: 45 }, legs: [{ type: 'toTarget', target: 'T', dls: 4 }], targets: [{ id: 'T', n_ft: 800, e_ft: 1500, tvd_ft: 2000, r_ft: 0 }] }));
      assert.ok(D.ok, JSON.stringify(D.errors));
      const c = D.legs[0], h = D.legs[1];
      near(assert, c.len, f.curveLen, T.closed, 'curve length'); near(assert, c.tf, f.toolfaceDeg, 0.001, 'toolface'); near(assert, c.dls, 4, 1e-9, 'DLS');
      near(assert, c.inc1, f.eoc.inc, T.deg, 'EOC inc'); near(assert, c.azi1, f.eoc.azi, T.deg, 'EOC azi');
      near(assert, c.n1, f.eoc.n, T.closed, 'EOC N'); near(assert, c.e1, f.eoc.e, T.closed, 'EOC E'); near(assert, c.tvd1, f.eoc.tvd, T.closed, 'EOC TVD');
      near(assert, h.len, f.L, T.closed, 'hold L');
      near(assert, h.n1, f.hit.n, T.closed, 'hit N'); near(assert, h.e1, f.hit.e, T.closed, 'hit E'); near(assert, h.tvd1, f.hit.tvd, T.closed, 'hit TVD');
      const z = last(D); near(assert, z.n, f.hit.n, T.roundTrip, 'MC N'); near(assert, z.e, f.hit.e, T.roundTrip, 'MC E'); near(assert, z.tvd, f.hit.tvd, T.roundTrip, 'MC TVD');
      assert.ok(D.targets[0].inside && D.targets[0].miss_ft < 0.5, 'hit (r 0 → 0.5 ft)');
      // the same EOC through toolfaceStep (the constant-toolface rotation)
      const st = P.toolfaceStep(30, 45, f.toolfaceDeg, f.thetaDeg);
      near(assert, st.inc, f.eoc.inc, 1e-3, 'toolfaceStep inc'); near(assert, st.azi, f.eoc.azi, 1e-3, 'toolfaceStep azi');
    },
  },
  {
    name: 'PE6 PL-F6 rule T1: tie at a deviated survey station keeps the survey position; the naive list differs; TIE_BELOW_SURVEY ✗; an MD·TVD survey is refused',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan, f = F.PL_F6_tieInDeviated; built(W, assert);
      const D = P.design(app.toWin({ tie: f.tie, legs: f.legs }), { survey: app.toWin(f.survey) });
      assert.ok(D.ok, JSON.stringify(D.errors));
      assert.strictEqual(D.planFromIdx, 2, 'the two survey rows above the tie');
      assert.deepStrictEqual(J(D.rows.slice(0, 2)), J(f.survey.slice(0, 2)), 'survey above the tie verbatim');
      near(assert, D.rows[2][0], 2000, 0, 'tie row MD'); near(assert, D.rows[2][1], 30, 1e-9, 'tie inc'); near(assert, D.rows[2][2], 90, 1e-9, 'tie azi');
      const st = D.mc.stations, tie = st.find((s) => s.md === 2000), end = last(D);
      near(assert, tie.tvd, f.tieStation.tvd, T.closed, 'tie TVD'); near(assert, tie.e, f.tieStation.e, T.closed, 'tie E'); near(assert, tie.n, 0, 1e-9, 'tie N');
      near(assert, end.md, f.end.md, 1e-9, 'end MD'); near(assert, end.tvd, f.end.tvd, T.roundTrip, 'end TVD'); near(assert, end.e, f.end.e, T.roundTrip, 'end E'); near(assert, end.n, f.end.n, T.roundTrip, 'end N');
      near(assert, D.legs[0].tvd1, f.end.tvd, T.roundTrip, 'leg end TVD'); near(assert, D.legs[0].e1, f.end.e, T.roundTrip, 'leg end E');
      // DLS per interval: 0–1,000 0, 1,000–2,000 3, then 0 along the hold
      near(assert, st[2].dls, f.dls[1], 1e-4, 'build interval DLS'); assert.ok(st.slice(3).every((s) => s.dls < 1e-9), 'hold: DLS 0');
      assert.ok(!D.mc.warnings.some((w) => w.code === 'SURVEY_TIE_IN'), 'no surface tie-in');
      const naive = W.WTS_wellbore.surveyMC([[2000, 30, 90], [3000, 30, 90]]), nz = naive.stations[naive.stations.length - 1];
      near(assert, nz.tvd, f.naiveWrong.tvd, T.roundTrip, 'naive TVD'); assert.ok(Math.abs(nz.tvd - end.tvd) > 40 && Math.abs(nz.e - end.e) > 250, 'the naive list differs');
      // a tie between stations comes from surveyMC.at (the same arc)
      const D5 = P.design(app.toWin({ tie: { fromSurveyMd: 1500 }, legs: [{ type: 'hold', len: 100 }] }), { survey: app.toWin(f.survey) });
      const at = W.WTS_wellbore.surveyMC(f.survey).at(1500), s15 = D5.mc.stations.find((s) => s.md === 1500);
      near(assert, s15.tvd, at.tvd, 1e-6, 'mid-interval tie TVD'); near(assert, s15.e, at.e, 1e-6, 'mid-interval tie E'); near(assert, D5.rows[2][1], at.inc, 1e-9, 'tie inc from at()');
      // beyond the survey TD
      const B = P.design(app.toWin({ tie: { fromSurveyMd: 2500 }, legs: f.legs }), { survey: app.toWin(f.survey) });
      assert.strictEqual(B.ok, false); assert.strictEqual(B.code, 'TIE_BELOW_SURVEY');
      const cb = B.checks.find((c) => c.code === 'TIE_BELOW_SURVEY'); assert.ok(cb && cb.sev === 'error' && cb.limit === 2000, 'check ✗ with the survey TD');
      // an MD·TVD survey has no azimuth
      const V = P.design(app.toWin({ tie: { fromSurveyMd: 1000 }, legs: f.legs }), { survey: [[0, 0], [1000, 1000], [2000, 1950]] });
      assert.strictEqual(V.ok, false); assert.strictEqual(V.code, 'TVD_SURVEY');
    },
  },
  {
    name: 'PE7 hold to MD / to TVD; TVD_UNREACHED on a horizontal hold and above the start',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      const D = P.design(app.toWin({ tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: 1000 }, { type: 'curve', dls: 3, toInc: 60, toAzi: 90 }, { type: 'hold', toTvd: 4000 }] }));
      assert.ok(D.ok, JSON.stringify(D.errors));
      const c = D.legs[1], h = D.legs[2], R = Rof(3);
      near(assert, c.len, 2000, 1e-6, 'curve 60° at 3 °/100 ft = 2,000 ft'); near(assert, c.tvd1, 1000 + R * Math.sin(60 * D2R), T.closed, 'EOB TVD (closed form)');
      near(assert, c.e1, R * (1 - Math.cos(60 * D2R)), T.closed, 'EOB E (closed form)');
      near(assert, h.tvd1, 4000, 1e-6, 'hold to TVD'); near(assert, h.len, (4000 - c.tvd1) / Math.cos(60 * D2R), 1e-6, 'hold length = ΔTVD / cos 60°');
      near(assert, last(D).tvd, 4000, T.roundTrip, 'MC TVD');
      const H = P.design(app.toWin({ legs: [{ type: 'hold', toMd: 500 }, { type: 'curve', dls: 10, toInc: 90, toAzi: 0 }, { type: 'hold', toTvd: 9000 }] }));
      assert.strictEqual(H.ok, false); assert.strictEqual(H.code, 'TVD_UNREACHED');
      assert.ok(H.checks.some((x) => x.code === 'TVD_UNREACHED' && x.sev === 'error'), 'check ✗');
      const U = P.design(app.toWin({ legs: [{ type: 'hold', toMd: 3000 }, { type: 'hold', toTvd: 2000 }] }));
      assert.strictEqual(U.code, 'TVD_UNREACHED', 'a TVD above the start');
      const B = P.design(app.toWin({ legs: [{ type: 'hold', toMd: 3000 }, { type: 'hold', toMd: 2000 }] }));
      assert.strictEqual(B.ok, false); assert.strictEqual(B.code, 'BAD_LEG', 'a hold ending above its start');
    },
  },
  {
    name: 'PE8 curve by toolface: vertical start τ = the build azimuth; inclined start τ from the high side (90° = right turn) = toolfaceStep = the closed-form rotation',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan, mc = W.WTS_wellbore.mc; built(W, assert);
      // vertical start: τ 120 builds toward azimuth 120
      const V = P.design(app.toWin({ legs: [{ type: 'curve', dls: 2, tf: 120, len: 500 }] }));
      assert.ok(V.ok); near(assert, V.legs[0].inc1, 10, 1e-9, 'inc after 500 ft at 2°'); near(assert, V.legs[0].azi1, 120, 1e-9, 'azimuth of the build');
      // inclined start 40° / 10°, τ 90 (right): hand rotation t1 = cos β t0 + sin β l
      const st = P.toolfaceStep(40, 10, 90, 15), i = 40 * D2R, a = 10 * D2R, b = 15 * D2R;
      const t0 = [Math.sin(i) * Math.cos(a), Math.sin(i) * Math.sin(a), Math.cos(i)], l = [-Math.sin(a), Math.cos(a), 0];
      const tt = t0.map((x, k) => Math.cos(b) * x + Math.sin(b) * l[k]), inc = Math.acos(tt[2]) / D2R, azi = Math.atan2(tt[1], tt[0]) / D2R;
      near(assert, st.inc, inc, 1e-9, 'toolfaceStep inc (hand)'); near(assert, st.azi, azi, 1e-9, 'toolfaceStep azi (hand)'); assert.ok(st.azi > 10, 'right turn');
      near(assert, mc.dogleg(40, 10, st.inc, st.azi) / D2R, 15, 1e-9, 'dogleg = β');
      // high side τ 0 raises the inclination, τ 180 drops it, in the same azimuth
      const up = P.toolfaceStep(40, 10, 0, 5), dn = P.toolfaceStep(40, 10, 180, 5);
      near(assert, up.inc, 45, 1e-9, 'τ 0'); near(assert, up.azi, 10, 1e-9, 'τ 0 azi'); near(assert, dn.inc, 35, 1e-9, 'τ 180'); near(assert, dn.azi, 10, 1e-9, 'τ 180 azi');
      const D = P.design(app.toWin({ tie: { md: 0, inc: 40, azi: 10 }, legs: [{ type: 'curve', dls: 3, tf: 90, len: 500 }] }));
      assert.ok(D.ok); near(assert, D.legs[0].inc1, inc, 1e-9, 'design = toolfaceStep inc'); near(assert, D.legs[0].tf, 90, 1e-6, 'reported toolface');
      near(assert, D.legs[0].dls, 3, 1e-9, 'DLS');
    },
  },
  {
    name: 'PE9 S-well with an inclined in-plane start and incEnd 20° (target hit, end inclination, DLS); NOT_IN_PLANE for an out-of-plane start',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      const tg = tPolar('T', 3000, 120, 9000, 5);
      const D = P.design(app.toWin({ legs: [{ type: 'hold', toMd: 1000 }, { type: 'curve', dls: 2, toInc: 10, toAzi: 120 }, { type: 'sTarget', target: 'T', dls: 3, dropDls: 2, incEnd: 20 }], targets: [tg] }));
      assert.ok(D.ok, JSON.stringify(D.errors) + JSON.stringify(D.checks));
      const L = D.legs, ld = L[L.length - 1];
      assert.deepStrictEqual(J(L.map((x) => x.type)), ['hold', 'curve', 'curve', 'hold', 'curve']);
      near(assert, L[2].dls, 3, 1e-9, 'build DLS'); near(assert, ld.dls, 2, 1e-9, 'drop DLS'); near(assert, ld.inc1, 20, 1e-9, 'end inclination');
      near(assert, ld.n1, tg.n_ft, T.closed, 'target N'); near(assert, ld.e1, tg.e_ft, T.closed, 'target E'); near(assert, ld.tvd1, 9000, T.closed, 'target TVD');
      const z = last(D); near(assert, z.n, tg.n_ft, T.roundTrip, 'MC N'); near(assert, z.e, tg.e_ft, T.roundTrip, 'MC E'); near(assert, z.tvd, 9000, T.roundTrip, 'MC TVD');
      assert.ok(D.targets[0].inside, 'hit');
      // independent: the in-plane closed form (build from 10°, end 20°)
      const R1 = Rof(3), R2 = Rof(2), nr = (t) => [Math.cos(t * D2R), -Math.sin(t * D2R)], s0 = L[1];
      const H0 = Math.hypot(s0.n1, s0.e1), C1 = [H0 + R1 * nr(10)[0], s0.tvd1 + R1 * nr(10)[1]], C2 = [3000 - R2 * nr(20)[0], 9000 - R2 * nr(20)[1]];
      const s = P.solveTangent2([C2[0] - C1[0], C2[1] - C1[1]], R1, R2);
      near(assert, L[2].inc1, s.thetaDeg, 1e-9, 'hold inclination = solveTangent2'); near(assert, L[3].len, s.L, 1e-6, 'hold length');
      // out of plane: inclined toward 30° while the target lies at 120°
      const N = P.design(app.toWin({ tie: { md: 0, inc: 15, azi: 30 }, legs: [{ type: 'sTarget', target: 'T', dls: 3, dropDls: 2, incEnd: 0 }], targets: [tg] }));
      assert.strictEqual(N.ok, false); assert.strictEqual(N.code, 'NOT_IN_PLANE');
      assert.ok(N.checks.some((c) => c.code === 'NOT_IN_PLANE' && c.sev === 'error'), 'check ✗');
    },
  },
  {
    name: 'PE10 DLS_EQUIP: equipment in a section above the equipment limit (⚠); none when blank or outside; DLS_OVER not tripped by a curve at the limit',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      const eq = [{ md: 2500, label: 'Gas-lift valve 3' }, { md: 5000, label: 'Packer' }];
      const D = P.design(app.toWin(planF1(P)), { dlsEquip: 2, equip: app.toWin(eq) });
      const c = D.checks.filter((x) => x.code === 'DLS_EQUIP');
      assert.strictEqual(c.length, 1, 'only the valve sits in the 3 °/100 ft build'); assert.strictEqual(c[0].sev, 'warn');
      assert.strictEqual(c[0].md, 2500); assert.strictEqual(c[0].label, 'Gas-lift valve 3'); assert.strictEqual(c[0].limit, 2); near(assert, c[0].value, 3, 1e-9, 'value');
      assert.ok(!P.design(app.toWin(planF1(P)), { equip: app.toWin(eq) }).checks.some((x) => x.code === 'DLS_EQUIP'), 'equipment limit blank = off (P-O3)');
      assert.ok(!P.design(app.toWin(planF1(P)), { dlsEquip: 3, equip: app.toWin(eq) }).checks.length, 'a section at exactly the limit passes');
      assert.ok(!P.design(app.toWin(planF1(P)), { dlsMax: 3 }).checks.length, 'DLS_OVER not tripped at the limit');
    },
  },
  {
    name: 'PE11 bad inputs never throw (design, solvers, templates, adopt, dogleg / bending, uncertainty, separation, offsets, job); 20 legs ≤ 5 ms',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      const junk = [undefined, null, 0, 'x', [], {}, { legs: 'x' }, { legs: [null, 1, { type: 'curve' }, { type: 'toTarget', target: 'nope', dls: 3 }] },
                    { tie: { fromSurveyMd: 'a' }, legs: [{ type: 'hold', len: -5 }] }, { legs: [{ type: 'sTarget', target: 'T', dls: 0 }], targets: [{ id: 'T' }] }, { legs: [{ type: 'warp' }] }];
      junk.forEach((p, i) => {
        [undefined, null, {}, { survey: 'x', step: -1, dlsMax: 'q', equip: 7 }, { survey: [[1, 2]] }].forEach((o) => {
          let r; try { r = P.design(app.toWin(p === undefined ? null : p), o === undefined ? undefined : app.toWin(o)); } catch (e) { assert.fail('design threw on case ' + i + ': ' + e.message); }
          assert.ok(r && typeof r.ok === 'boolean' && Array.isArray(r.errors) && Array.isArray(r.warnings), 'result shape ' + i);
        });
      });
      const calls = [() => P.solveTangent(), () => P.solveTangent('a', -1, 0), () => P.solveTangent2(), () => P.solveTangent2([1], 0, 0), () => P.toolfaceStep(), () => P.toolfaceStep(200, 0, 0, 1),
                     () => P.templates.buildHold(), () => P.templates.sWell({ kopMd: -1 }), () => P.adoptRows(), () => P.adoptRows({ rows: 'x' }), () => P.doglegAt(), () => P.doglegAt({ well: {} }, 'x'),
                     () => P.bendingAt(), () => P.bendingAt({ well: { strings: [] } }, 100), () => P.uncertainty(), () => P.uncertainty([[0, 0, 0]], { k: 'x' }), () => P.separation(), () => P.separation({ rows: 'x' }, 'y'),
                     () => P.offsets({ wells: 'x' }), () => P.datumCheck(), () => P.reference(), () => P.planOptions()];
      calls.forEach((f, i) => { let r; try { r = f(); } catch (e) { assert.fail('call ' + i + ' threw: ' + e.message); } assert.ok(r !== undefined, 'call ' + i + ' answered'); });
      const j = P.job({ ref: { ok: false } }); assert.ok(j && typeof j.step === 'function' && j.step().done, 'a job without a reference ends at once');
      // 20 legs (10 curves + 10 holds) ≤ 5 ms (median of 9 after a warm-up)
      const legs = []; for (let i = 0; i < 10; i++) { legs.push({ type: 'curve', dls: 3, tf: 30 * i, len: 300 }); legs.push({ type: 'hold', len: 400 }); }
      const plan = app.toWin({ legs }), ms = [];
      P.design(plan);
      for (let k = 0; k < 9; k++) { const t0 = process.hrtime.bigint(); const r = P.design(plan); ms.push(Number(process.hrtime.bigint() - t0) / 1e6); assert.ok(r.ok && r.legs.length === 20); }
      ms.sort((a, b) => a - b);
      assert.ok(ms[4] <= 5, 'design of 20 legs: median ' + ms[4].toFixed(2) + ' ms (budget 5 ms)');
    },
  },
  {
    name: 'PE12 METHODS = the fixture (pinned / pending / pending) and the rows of WTS_wp_vlp.METHOD_TABLE; register status(planGeometry) = status(minCurvature); wp.dlsLimits assumption',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      const st = {}; P.METHODS.forEach((m) => { st[m.key] = m.status; });
      assert.deepStrictEqual(st, J(F.METHODS_D17), 'statuses');
      P.METHODS.filter((m) => m.status === 'pending').forEach((m) => { assert.strictEqual(m.verified, false); assert.strictEqual(m.label, P.PROVISIONAL); assert.strictEqual(m.isDefault, false); });
      assert.strictEqual(P.PROVISIONAL, 'provisional — not verified against a published example');
      const T = W.WTS_wp_vlp.METHOD_TABLE;
      P.METHODS.forEach((m) => {
        const r = T.find((x) => x.kind === 'well' && x.key === m.key);
        assert.ok(r, m.key + ' in METHOD_TABLE'); assert.strictEqual(r.status, m.status, m.key + ' status'); assert.strictEqual(r.test || null, m.test || null, m.key + ' test');
      });
      const reg = W.WTS_methods.list(), g = (k) => reg.find((e) => e.key === k);
      const pg = g('wellperf.well.plangeometry'), mc = g('wellperf.well.mincurvature');
      assert.ok(pg && mc && pg.status === mc.status && pg.status === 'verified', 'R-M1: planGeometry reads like minCurvature (' + (pg && pg.status) + ')');
      assert.strictEqual(g('wellperf.well.posuncertainty').status, 'provisional'); assert.strictEqual(g('wellperf.well.separationfactor').status, 'provisional');
      const dl = g('wp.dlslimits');
      assert.ok(dl && dl.status === 'assumption' && dl.kind === 'assumption' && dl.isDefault === true && dl.module === 'wellperf', 'the one queue push');
      assert.strictEqual(reg.filter((e) => /plangeometry|posuncertainty|separationfactor|dlslimits/.test(e.key)).length, 4, 'no double entries');
      assert.ok(!(W.WTS_methods.warnings ? W.WTS_methods.warnings() : []).some((w) => /DUP|NO_TEST/.test(w)), 'no DUP / NO_TEST');
    },
  },
  {
    name: 'PE13 adoptRows: the survey above the tie verbatim, plan rows rounded and rising, the 2,000-row cap by the largest-dogleg rule (above-tie rows kept), hash16',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan, f = F.PL_F6_tieInDeviated; built(W, assert);
      const D = P.design(app.toWin({ tie: f.tie, legs: f.legs }), { survey: app.toWin(f.survey) });
      const A = P.adoptRows(D);
      assert.ok(A.ok); assert.strictEqual(A.planFromIdx, 2); assert.deepStrictEqual(J(A.rows.slice(0, 2)), J(f.survey.slice(0, 2)), 'verbatim');
      assert.ok(A.rows.slice(2).every((r) => r[0] === Math.round(r[0] * 1e3) / 1e3 && r[1] === Math.round(r[1] * 1e4) / 1e4), 'rounded to 0.001 ft / 0.0001°');
      assert.deepStrictEqual(J(A.rows[A.rows.length - 1]), [3000, 30, 90], 'end row');
      assert.ok(/^[0-9a-f]{16}$/.test(A.hash16) && A.hash16 === P.adoptRows(D).hash16, 'hash16 stable'); assert.strictEqual(A.n, A.rows.length);
      // a long plan at 10 ft spacing → over 2,000 rows: the plan part is decimated, the above-tie rows are kept
      const sv = []; for (let i = 0; i <= 40; i++) sv.push([i * 50, i * 0.5, 90]);
      const L = P.design(app.toWin({ tie: { fromSurveyMd: 2000 }, legs: [{ type: 'curve', dls: 1, tf: 0, len: 2000 }, { type: 'hold', len: 20000 }, { type: 'curve', dls: 1, tf: 90, len: 2000 }] }), { survey: app.toWin(sv), step: 10 });
      assert.ok(L.ok && L.rows.length > 2000, 'rows ' + L.rows.length);
      const B = P.adoptRows(L);
      assert.strictEqual(B.rows.length, 2000, 'capped at MAX_SURVEY'); assert.ok(B.decimated > 0 && B.warnings.some((w) => w.code === 'SURVEY_DECIMATED'));
      assert.deepStrictEqual(J(B.rows.slice(0, 40)), J(sv.slice(0, 40)), 'above-tie rows never decimated');
      assert.ok(B.rows.every((r, i) => i === 0 || r[0] > B.rows[i - 1][0]), 'MD rises');
      const z1 = W.WTS_wellbore.surveyMC(J(B.rows)), z0 = last(L), z2 = z1.stations[z1.stations.length - 1];
      near(assert, z2.tvd, z0.tvd, 0.5, 'decimated path TVD at TD (largest-dogleg rule keeps the shape)'); near(assert, z2.e, z0.e, 0.5, 'E at TD');
      assert.strictEqual(P.adoptRows({ ok: false, rows: [[0, 0, 0]], code: 'TARGET_MISSED', errors: ['x'] }).code, 'PLAN_NOT_OK', 'a failed design is not adopted');
    },
  },
  {
    name: 'PE14 a 200° constant-toolface curve stays exact (sub-arcs ≤ 90°); a target behind the start is refused; a missed target → ok:false, adoptRows refuses',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_wp_plan; built(W, assert);
      // 10 °/100 ft over 2,000 ft from vertical toward north: a planar circle R = 572.958 ft through 200°
      const D = P.design(app.toWin({ legs: [{ type: 'curve', dls: 10, tf: 0, len: 2000 }] }));
      assert.ok(D.ok, JSON.stringify(D.errors)); assert.ok(D.warnings.some((w) => w.code === 'LARGE_TURN'), 'LARGE_TURN noted');
      const R = Rof(10), b = 200 * D2R, e = D.legs[D.legs.length - 1];
      assert.ok(D.legs.length >= 3 && D.legs.every((l) => l.dogleg <= 90 + 1e-9), 'sub-arcs ≤ 90°');
      D.legs.forEach((l) => near(assert, l.dls, 10, 1e-9, 'DLS of every sub-arc'));
      near(assert, D.legs.reduce((a, l) => a + l.len, 0), 2000, 1e-9, 'total length');
      near(assert, e.n1, R * (1 - Math.cos(b)), T.closed, 'N = R(1 − cos β)'); near(assert, e.tvd1, R * Math.sin(b), T.closed, 'TVD = R sin β (the hole rises above the start)');
      near(assert, e.inc1, 160, 1e-9, 'inclination 160°'); near(assert, e.azi1, 180, 1e-9, 'azimuth 180°');
      const z = last(D); near(assert, z.n, R * (1 - Math.cos(b)), T.roundTrip, 'MC N'); near(assert, z.tvd, R * Math.sin(b), T.roundTrip, 'MC TVD');
      // a target behind the start: hold 5,000 ft at 30° north to (2,500, 0, 4,330.127), then a target 4,000 ft back along the hole and 100 ft to the
      // high side (a = −4,000, b = 100): solveTangent gives θ = −129.8° → a 230° loop — refused, never designed
      const t0 = [0.5, 0, Math.cos(30 * D2R)], hs = [Math.cos(30 * D2R), 0, -0.5], p0 = t0.map((x) => 5000 * x), tb = p0.map((x, k) => x - 4000 * t0[k] + 100 * hs[k]);
      const sb = P.solveTangent(4000 * -1, 100, Rof(3)); assert.ok(sb.ok && sb.thetaDeg < 0 && sb.thetaDeg + 360 > 180, 'θ ' + sb.thetaDeg);
      const B = P.design(app.toWin({ tie: { md: 0, inc: 30, azi: 0 }, legs: [{ type: 'hold', len: 5000 }, { type: 'toTarget', target: 'T', dls: 3 }], targets: [{ id: 'T', n_ft: tb[0], e_ft: tb[1], tvd_ft: tb[2], r_ft: 0 }] }));
      assert.strictEqual(B.ok, false); assert.strictEqual(B.code, 'TARGET_MISSED');
      const c = B.checks.find((x) => x.code === 'TARGET_MISSED'); assert.ok(c && c.sev === 'error' && /behind the start/.test(c.msg), c && c.msg);
      assert.strictEqual(B.legs.length, 1, 'only the hold is designed');
      // a target that the path misses (no leg aims at it): ok:false, adoptRows refuses
      const M = P.design(app.toWin({ legs: P.templates.buildHold({ kopMd: 2000, bur: 3, target: 'T1' }), targets: [J(t1), { id: 'T2', n_ft: 0, e_ft: 3000, tvd_ft: 5000, r_ft: 100 }] }));
      assert.strictEqual(M.ok, false); assert.strictEqual(M.code, 'TARGET_MISSED');
      assert.ok(M.targets.find((t) => t.id === 'T1').inside && !M.targets.find((t) => t.id === 'T2').inside, 'T1 hit, T2 missed');
      assert.strictEqual(P.adoptRows(M).code, 'PLAN_NOT_OK', 'a plan with a ✗ check is not adopted');
    },
  },
];
