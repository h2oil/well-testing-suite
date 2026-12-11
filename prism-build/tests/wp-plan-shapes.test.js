// Release 5.4 Wave 0 — the frozen fixture tests/_v5x-54-shapes.js and the re-checks it rests on (docs/V5X-PLAN.md section 5.4 §1, §3, §6, §15).
//
//   PS1 the fixture (VERSION v5x-54-1) is pinned (SHA-256 of the LF text, the same pin as v5-shapes V5S11); plain data.
//   PS2 the frozen API names: WTS_wp_plan (§3.2 + templates + METHODS), WTS_wellperf_ext.plan (§3.3 hooks), WTS_wp_plan3d.mount (§3.4) — built, or the
//       Wave-0 stub (NOT_BUILT, listed in __V5_STUBS; the page extension inert: the Well Performance page shows nothing of it). Lane-proof: once a lane
//       replaces its stub the namespace must not be NOT_BUILT any more and its name must leave __V5_STUBS (no half-stub).
//   PS3 every geometry number of the fixture recomputed here from the plan's closed forms (written out once, no engine) AND reproduced by the
//       shipped WTS_wellbore.surveyMC (PL-F1 … F6, ±0.001 ft closed form / ±0.01 ft round trip; PL-F6 also: the naive plan-rows-only list differs),
//       the PL-U1 / PL-SF covariance arithmetic and PL-B1 against the shipped 5.2 WTS_wp_integrity.bendingStress (XR-2).
//   PS4 the 5.2 loads contract reads the survey DLS (§2 item 9, the Wave-0 read): a build-hold survey written through WTS_wp_model.write (what
//       "Use the plan as the survey" does) puts σ_b = 218.166·OD·DLS on the 7" production casing in the build only; the vertical well has none.
//   PS5 parked-well access after the 5.0 store (§14 risk; WTS_wp_batch.sources / readWell through WTS_wells.captureWell): a parked well's model
//       is read in localStorage mode and, after the IndexedDB migration, from the store mirror; the 5.5 hierarchy gives siblings() / list().pad.
//   PS6 W0-C3: WTS_audit accepts kind 'well' (5.5) and stores only kind / route / text / at — the plan's extra fields (well, n, hash16,
//       prevHash16) are not kept, so the adopt / undo entry carries them in its text.
//   PS7 the shipped anchors the Wave-0 corrections rest on (lane-proof): the D17 table lives in 49-calc-wp-vlp.js between its markers (W0-C1);
//       the page hands wpl_* inputs to the lab match and only wpv_* inputs to an extension (W0-C2); step ③ ends with the Flow segments card
//       (then at most the 5.4 stepHtml(3) mount); the schematic options take ext marks (targets need a hook, W0-C5); TABLE_KEYS ends …, wcd
//       (then at most plan); wp_datumOff is read by no engine; DFIT _clampInputs is in 59 and the survey cap 2,000 rows (56); WTS_3d loader API.
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WP = 'V54W0';
const DIR = __dirname, BUILD = path.join(__dirname, '..');
const FILE = '_v5x-54-shapes.js';
const PIN = { version: 'v5x-54-1', sha256: '8513185eee742b050a0083194c9381ffd60436d7d5d53d99dad27d38ddf9e51d' };
const F = require(path.join(DIR, FILE));
const F52 = require(path.join(DIR, '_v5x-52-shapes.js'));
const { settle, createIndexedDB } = require('./_store-helpers');
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
const src = (f) => fs.readFileSync(path.join(BUILD, f), 'utf8');
const J = (o) => JSON.parse(JSON.stringify(o));
const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want + ' (tol ' + tol + ')');
const D = Math.PI / 180, Rof = (bur) => 18000 / (Math.PI * bur);
const PLAN_FNS = ['design', 'solveTangent', 'solveTangent2', 'toolfaceStep', 'uncertainty', 'separation', 'offsets', 'job', 'adoptRows', 'doglegAt', 'bendingAt'];
const EXT_HOOKS = ['stepHtml', 'resHtml', 'render', 'act', 'change', 'input', 'marks', 'csv', 'notes', 'reset', 'resize'];

// ── the plan's closed forms, written out once (no engine) ──
function buildHold(kopMd, bur, a, b) {   // vertical start, target at depth a below the KOP and displacement b (§3.2 solveTangent, PL-F1)
  const R = Rof(bur), L2 = (b - R) ** 2 + a * a - R * R, L = Math.sqrt(L2), g = Math.atan2(b - R, a), th = g + Math.atan2(R, L);
  return { R, L2, L, g, th, eobMd: kopMd + th / D / bur * 100, eobTvdRel: R * Math.sin(th), eobDisp: R * (1 - Math.cos(th)) };
}

module.exports = [
  {
    name: 'PS1 the 5.4 fixture is pinned (SHA-256 + VERSION v5x-54-1, confirmed at the Wave 0; bump only through the lead, V5X-PLAN section 5.4 §15); plain data',
    wp: WP,
    opts: false,
    run(app, assert) {
      assert.strictEqual(sha(FILE), PIN.sha256, FILE + ' changed: a contract change needs a 5.4 §15 record, a VERSION bump and new pins here and in v5-shapes V5S11');
      assert.strictEqual(F.VERSION, PIN.version);
      const hasFn = (o) => typeof o === 'function' || (o && typeof o === 'object' && Object.keys(o).some((k) => hasFn(o[k])));
      assert.ok(!hasFn(F), 'plain data');
      assert.ok(Object.isFrozen(F), 'frozen export');
      assert.deepStrictEqual(J(F.METHODS_D17), { planGeometry: 'pinned', posUncertainty: 'pending', separationFactor: 'pending' });
      assert.strictEqual(F.DFIT_SURVEY_CAP, 2000);
    },
  },
  {
    name: 'PS2 frozen API names: WTS_wp_plan, WTS_wellperf_ext.plan, WTS_wp_plan3d — built, or the Wave-0 stub (NOT_BUILT, in __V5_STUBS, the page extension inert)',
    wp: WP,
    run(app, assert) {
      const W = app.win, stubs = Array.isArray(W.__V5_STUBS) ? W.__V5_STUBS.slice() : [];
      const P = W.WTS_wp_plan;
      assert.ok(P && PLAN_FNS.every((f) => typeof P[f] === 'function'), 'WTS_wp_plan functions');
      assert.ok(P.templates && typeof P.templates.buildHold === 'function' && typeof P.templates.sWell === 'function', 'templates');
      assert.ok(Array.isArray(P.METHODS), 'METHODS array');
      if (P.NOT_BUILT) {
        assert.ok(stubs.includes('WTS_wp_plan'), 'stub listed');
        assert.strictEqual(P.METHODS.length, 0, 'the stub carries no method row');
        PLAN_FNS.forEach((f) => { const r = P[f](); assert.ok(r && r.ok === false && r.code === 'NOT_BUILT', f + ' answers NOT_BUILT'); });
        ['buildHold', 'sWell'].forEach((f) => assert.strictEqual(P.templates[f]({}).code, 'NOT_BUILT', 'templates.' + f));
        assert.ok(!(W.WTS_methods.list() || []).some((e) => /^wp\.dlslimits$/i.test(e.key)), 'the stub queues nothing in the register');
      } else {
        assert.ok(!stubs.includes('WTS_wp_plan'), 'built: not listed as a stub');
        const st = {}; P.METHODS.forEach((m) => { st[m.key] = m.status; });
        assert.deepStrictEqual(st, J(F.METHODS_D17), 'METHODS statuses = the fixture');
      }
      const X = W.WTS_wellperf_ext && W.WTS_wellperf_ext.plan;
      assert.ok(X && EXT_HOOKS.every((f) => typeof X[f] === 'function'), 'WTS_wellperf_ext.plan hooks');
      if (X.NOT_BUILT) {
        assert.ok(stubs.includes('WTS_wellperf_ext.plan'), 'stub listed');
        assert.strictEqual(X.stepHtml(3), null); assert.strictEqual(X.resHtml(), null);
        assert.strictEqual(X.act('wpv_pl_design'), false); assert.strictEqual(X.change({ id: 'wpv_pl_step' }), false); assert.strictEqual(X.input({ id: 'wpv_pl_step' }), false);
        assert.deepStrictEqual(J([X.marks(), X.csv(), X.notes()]), [[], [], []]);
      } else assert.ok(!stubs.includes('WTS_wellperf_ext.plan'), 'built: not listed as a stub');
      const T = W.WTS_wp_plan3d;
      assert.ok(T && typeof T.mount === 'function', 'WTS_wp_plan3d.mount');
      if (T.NOT_BUILT) { assert.ok(stubs.includes('WTS_wp_plan3d')); assert.strictEqual(T.mount().code, 'NOT_BUILT'); }
      else assert.ok(!stubs.includes('WTS_wp_plan3d'), 'built: not listed as a stub');
      // none of the three is a page: no registry entry, no route
      ['wp_plan', 'wpplan', 'plan'].forEach((k) => assert.ok(!(W.WTS_calcRegistry || {})[k], 'no registry entry ' + k));
    },
  },
  {
    name: 'PS3 fixture geometry: closed forms (no engine) = the fixture; the shipped WTS_wellbore.surveyMC reproduces PL-F1 … F6; PL-U1 / PL-SF arithmetic; PL-B1 = 5.2 bendingStress',
    wp: WP,
    run(app, assert) {
      const MC = app.win.WTS_wellbore.surveyMC, T = F.TOL;
      // PL-F1 build-hold
      const f1 = F.PL_F1_buildHold, t1 = f1.input.target, h = buildHold(2000, 3, 7000, 3000);
      near(assert, h.R, f1.R, T.closed, 'F1 R'); near(assert, h.L2, f1.L2, 0.2, 'F1 L²'); near(assert, h.L, f1.L, T.closed, 'F1 L');
      near(assert, h.g / D, f1.gammaDeg, T.deg, 'F1 γ'); near(assert, h.th / D, f1.thetaDeg, T.deg, 'F1 θ');
      near(assert, h.eobMd, f1.eob.md, T.closed, 'F1 EOB MD'); near(assert, 2000 + h.eobTvdRel, f1.eob.tvd, T.closed, 'F1 EOB TVD');
      near(assert, h.eobDisp, f1.eob.disp, T.closed, 'F1 EOB disp'); near(assert, h.eobDisp * Math.SQRT1_2, f1.eob.n, T.closed, 'F1 EOB N');
      near(assert, h.eobMd + h.L, f1.td.md, T.closed, 'F1 TD MD');
      near(assert, Math.hypot(t1.n_ft, t1.e_ft), 3000, 0.001, 'F1 target displacement');
      const thd = h.th / D, rows1 = [[0, 0, 45], [2000, 0, 45], [h.eobMd, thd, 45], [h.eobMd + h.L, thd, 45]], s1 = MC(rows1), z1 = s1.stations[3];
      assert.ok(s1.ok && !s1.warnings.some((w) => w.code === 'SURVEY_TIE_IN'), 'F1 surface tie: no tie-in added');
      near(assert, s1.stations[2].tvd, f1.eob.tvd, T.roundTrip, 'F1 MC EOB TVD'); near(assert, s1.stations[2].dls, 3, 1e-9, 'F1 MC DLS');
      near(assert, z1.tvd, f1.td.tvd, T.roundTrip, 'F1 MC TD TVD'); near(assert, z1.dep, f1.td.disp, T.roundTrip, 'F1 MC dep');
      near(assert, z1.n, t1.n_ft, T.roundTrip, 'F1 MC N'); near(assert, z1.e, t1.e_ft, T.roundTrip, 'F1 MC E');
      const r1 = MC(f1.keyRows.map((r) => r.slice())), rr = f1.roundedRowsResult;
      near(assert, r1.stations[2].tvd, rr.eobTvd, T.closed, 'F1 rounded EOB TVD'); near(assert, r1.stations[3].tvd, rr.tdTvd, T.closed, 'F1 rounded TD TVD');
      near(assert, r1.stations[3].n, rr.nE, T.closed, 'F1 rounded N'); near(assert, r1.stations[3].dep, rr.dep, T.closed, 'F1 rounded dep');
      near(assert, r1.stations[2].dls, rr.dls, 1e-4, 'F1 rounded DLS');
      assert.ok(r1.stations[2].dls > f1.dlsMax25.limit && f1.dlsMax25.code === 'DLS_OVER', 'F1 DLS_OVER at 2.5');
      // PL-F2 minimum-curvature pair (station deltas)
      const f2 = F.PL_F2_mcPair, s2 = MC([f2.s1, f2.s2]), p = s2.stations[1], q = s2.stations[2], b = q.dogleg * D;
      const cosB = Math.cos(4 * D) - Math.sin(10 * D) * Math.sin(14 * D) * (1 - Math.cos(5 * D));
      near(assert, cosB, f2.cosBeta, 1e-9, 'F2 cos β (closed form)'); near(assert, Math.cos(b), f2.cosBeta, 1e-9, 'F2 cos β (MC)');
      near(assert, q.dls, f2.dls, 1e-5, 'F2 DLS'); near(assert, 2 / b * Math.tan(b / 2), f2.RF, 1e-7, 'F2 RF');
      near(assert, q.tvd - p.tvd, f2.dTvd, 1e-4, 'F2 ΔTVD'); near(assert, q.n - p.n, f2.dN, 1e-4, 'F2 ΔN'); near(assert, q.e - p.e, f2.dE, 1e-4, 'F2 ΔE');
      // PL-F3 S-well
      const f3 = F.PL_F3_sWell, R1 = Rof(2.5), R2 = Rof(2), v = [2500 - R2 - R1, 6500], v2 = v[0] ** 2 + v[1] ** 2, L3 = Math.sqrt(v2 - (R1 + R2) ** 2);
      const g3 = Math.atan2(v[0], v[1]), th3 = g3 + Math.atan2(R1 + R2, L3);
      near(assert, R1, f3.R1, T.closed, 'F3 R1'); near(assert, R2, f3.R2, T.closed, 'F3 R2'); near(assert, v[0], f3.v[0], T.closed, 'F3 v');
      near(assert, v2, f3.v2, 0.5, 'F3 |v|²'); near(assert, Math.sqrt(v2), f3.vAbs, T.closed, 'F3 |v|'); near(assert, L3, f3.L, T.closed, 'F3 L');
      near(assert, g3 / D, f3.gammaDeg, T.deg, 'F3 γ'); near(assert, th3 / D, f3.thetaDeg, T.deg, 'F3 θ');
      const e3 = 1500 + th3 / D / 2.5 * 100, so3 = e3 + L3, td3 = so3 + th3 / D / 2 * 100;
      near(assert, e3, f3.eob.md, T.closed, 'F3 EOB MD'); near(assert, 1500 + R1 * Math.sin(th3), f3.eob.tvd, T.closed, 'F3 EOB TVD'); near(assert, R1 * (1 - Math.cos(th3)), f3.eob.disp, T.closed, 'F3 EOB H');
      near(assert, so3, f3.sod.md, T.closed, 'F3 SOD MD'); near(assert, td3, f3.td.md, T.closed, 'F3 TD MD');
      const s3 = MC([[0, 0, 120], [1500, 0, 120], [e3, th3 / D, 120], [so3, th3 / D, 120], [td3, 0, 120]]);
      near(assert, s3.stations[3].tvd, f3.sod.tvd, T.roundTrip, 'F3 MC SOD TVD'); near(assert, s3.stations[3].dep, f3.sod.disp, T.roundTrip, 'F3 MC SOD H');
      near(assert, s3.stations[4].tvd, f3.td.tvd, T.roundTrip, 'F3 MC TD TVD'); near(assert, s3.stations[4].dep, f3.td.disp, T.roundTrip, 'F3 MC TD H');
      f3.dls.forEach((d, i) => near(assert, s3.stations[2 + i].dls, d, 1e-9, 'F3 DLS leg ' + (i + 1)));
      // PL-F4 3D curve-hold from an inclined start
      const f4 = F.PL_F4_curveToTarget3D, i0 = 30 * D, a0 = 45 * D, t0 = [Math.sin(i0) * Math.cos(a0), Math.sin(i0) * Math.sin(a0), Math.cos(i0)], d = [800, 1500, 2000];
      const a4 = d[0] * t0[0] + d[1] * t0[1] + d[2] * t0[2], w = d.map((x, k) => x - a4 * t0[k]), b4 = Math.hypot(w[0], w[1], w[2]), n4 = w.map((x) => x / b4), R4 = Rof(4);
      const L4 = Math.sqrt((b4 - R4) ** 2 + a4 * a4 - R4 * R4), g4 = Math.atan2(b4 - R4, a4), th4 = g4 + Math.atan2(R4, L4);
      t0.forEach((x, k) => near(assert, x, f4.t0[k], 1e-6, 'F4 t0[' + k + ']')); n4.forEach((x, k) => near(assert, x, f4.n[k], 1e-6, 'F4 n[' + k + ']'));
      near(assert, a4, f4.a, T.closed, 'F4 a'); near(assert, b4, f4.b, T.closed, 'F4 b'); near(assert, R4, f4.R, T.closed, 'F4 R'); near(assert, L4, f4.L, T.closed, 'F4 L');
      near(assert, g4 / D, f4.gammaDeg, T.deg, 'F4 γ'); near(assert, th4 / D, f4.thetaDeg, T.deg, 'F4 θ'); near(assert, th4 / D / 4 * 100, f4.curveLen, T.closed, 'F4 curve');
      const hs = [Math.cos(i0) * Math.cos(a0), Math.cos(i0) * Math.sin(a0), -Math.sin(i0)], ls = [-Math.sin(a0), Math.cos(a0), 0];
      near(assert, Math.atan2(n4[0] * ls[0] + n4[1] * ls[1], n4[0] * hs[0] + n4[1] * hs[1] + n4[2] * hs[2]) / D, f4.toolfaceDeg, 0.001, 'F4 toolface');
      const t1v = t0.map((x, k) => Math.cos(th4) * x + Math.sin(th4) * n4[k]), inc1 = Math.acos(t1v[2]) / D, az1 = (Math.atan2(t1v[1], t1v[0]) / D + 360) % 360;
      near(assert, inc1, f4.eoc.inc, T.deg, 'F4 EOC inc'); near(assert, az1, f4.eoc.azi, T.deg, 'F4 EOC azi');
      const c4 = th4 / D / 4 * 100, s4 = MC([[0, 30, 45], [c4, inc1, az1], [c4 + L4, inc1, az1]]);
      assert.ok(!s4.warnings.some((x) => x.code === 'SURVEY_TIE_IN'), 'F4 md-0 inclined start: no tie-in');
      near(assert, s4.stations[1].n, f4.eoc.n, T.roundTrip, 'F4 MC EOC N'); near(assert, s4.stations[1].e, f4.eoc.e, T.roundTrip, 'F4 MC EOC E'); near(assert, s4.stations[1].tvd, f4.eoc.tvd, T.roundTrip, 'F4 MC EOC TVD');
      near(assert, s4.stations[2].n, f4.hit.n, T.roundTrip, 'F4 hit N'); near(assert, s4.stations[2].e, f4.hit.e, T.roundTrip, 'F4 hit E'); near(assert, s4.stations[2].tvd, f4.hit.tvd, T.roundTrip, 'F4 hit TVD');
      near(assert, s4.stations[1].dls, 4, 1e-9, 'F4 DLS');
      // PL-F5 inside the turn
      const f5 = F.PL_F5_insideTurn, R5 = Rof(f5.bur);
      assert.ok((f5.b - R5) ** 2 + f5.a ** 2 - R5 * R5 < 0, 'F5 L² < 0 → ' + f5.code);
      near(assert, 18000 * 2 * f5.b / (Math.PI * (f5.a ** 2 + f5.b ** 2)), f5.dlsMin, T.closed, 'F5 dlsMin'); near(assert, (f5.a ** 2 + f5.b ** 2) / (2 * f5.b), f5.Rmax, T.closed, 'F5 R_max');
      // PL-F6 tie-in at a deviated station (rule T1): the combined list keeps the survey position; the naive list does not
      const f6 = F.PL_F6_tieInDeviated, sv = MC(f6.survey), tie = sv.at(f6.tie.fromSurveyMd);
      near(assert, tie.tvd, f6.tieStation.tvd, T.closed, 'F6 tie TVD'); near(assert, tie.e, f6.tieStation.e, T.closed, 'F6 tie E'); near(assert, tie.n, 0, 1e-9, 'F6 tie N');
      const comb = MC(f6.survey.concat([[f6.tie.fromSurveyMd + f6.legs[0].len, tie.inc, tie.azi]])), end = comb.stations[comb.stations.length - 1];
      near(assert, end.tvd, f6.end.tvd, T.roundTrip, 'F6 end TVD'); near(assert, end.e, f6.end.e, T.roundTrip, 'F6 end E'); near(assert, end.n, f6.end.n, T.roundTrip, 'F6 end N');
      assert.deepStrictEqual(J(comb.stations.slice(1).map((x) => Math.round(x.dls * 1e4) / 1e4)), J(f6.dls), 'F6 DLS per interval (0–1,000, 1,000–2,000, 2,000–3,000)');
      const naive = MC([[2000, 30, 90], [3000, 30, 90]]), nz = naive.stations[naive.stations.length - 1];
      assert.ok(naive.warnings.some((x) => x.code === 'SURVEY_TIE_IN'), 'F6 naive list is re-tied at the surface');
      near(assert, nz.tvd, f6.naiveWrong.tvd, T.roundTrip, 'F6 naive TVD'); near(assert, nz.e, f6.naiveWrong.e, T.roundTrip, 'F6 naive E');
      assert.ok(Math.abs(nz.tvd - end.tvd) > 40 && Math.abs(nz.e - end.e) > 250, 'F6 the naive list differs');
      // PL-U1 horizontal hold (rows [[0,90,0],[1000,90,0]]): misalignment on h and l, azimuth on l (sin I = 1), depth scale along the hole
      const dm = 0.2 * D, dA = 0.5 * D, eps = 0.001, Lh = 1000;
      const sN = eps * Lh, sE = Math.sqrt((Lh * dm) ** 2 + (Lh * dA) ** 2), sV = Lh * dm, u1 = F.PL_U1_horizontalHold;
      near(assert, sN, u1.sigma.n, 1e-4, 'U1 σ_n'); near(assert, sE, u1.sigma.e, 1e-4, 'U1 σ_e'); near(assert, sV, u1.sigma.v, 1e-4, 'U1 σ_v');
      near(assert, 2 * sE, u1.horizSemiE_2sig, 1e-4, 'U1 2σ east'); assert.strictEqual(u1.provisional, true);
      // PL-SF two vertical wells 100 ft apart: r = k·z·δm (lateral misalignment only), SF = D / (r_ref + r_off)
      const sf = F.PL_SF, r = (z) => 2 * z * dm;
      near(assert, r(5000), sf.at5000.r, 1e-4, 'SF r 5,000'); near(assert, 100 / (2 * r(5000)), sf.at5000.sf, 1e-4, 'SF 5,000');
      near(assert, r(3000), sf.at3000.r, 1e-4, 'SF r 3,000'); near(assert, 100 / (2 * r(3000)), sf.at3000.sf, 1e-4, 'SF 3,000');
      assert.ok(sf.at5000.sf < sf.sfWarn && sf.at5000.sf >= sf.sfFail && sf.at3000.sf >= sf.sfWarn, 'SF bands');
      assert.deepStrictEqual([sf.SF3_verticalNoSurveyNoUnc.at5000, sf.SF3_verticalNoSurveyNoUnc.at3000], [sf.at5000.sf, sf.at3000.sf], 'SF3 = SF1 / SF2 (UNC_FROM_REF)');
      // PL-B1 = the shipped 5.2 formula (one formula, XR-2)
      const I = app.win.WTS_wp_integrity, b1 = F.PL_B1_bending;
      near(assert, 30e6 * Math.PI / (2 * 180 * 1200), b1.k, 1e-3, 'B1 k (hand)'); near(assert, I.bendingStress.K, b1.k, 1e-3, 'B1 k = 5.2 K');
      near(assert, I.bendingStress(7, 3), b1.casing7in_dls3, 0.005, 'B1 7" at 3'); near(assert, I.bendingStress(2.875, 10), b1.tubing2875_dls10, 0.005, 'B1 2-7/8" at 10');
    },
  },
  {
    name: 'PS4 the 5.2 loads contract reads the survey DLS: a build-hold survey written through WTS_wp_model.write gives σ_b = 218.166·7·3 on the 7" casing in the build only; vertical: none',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_wp_integrity, Mm = W.WTS_wp_model;
      assert.ok(I && typeof I.loads === 'function' && !I.loads.NOT_BUILT && typeof I.bendingStress === 'function', '5.2 loads built');
      app.storage.setItem('wts_wellperf_model', JSON.stringify(F52.FIXTURE_RECORD));
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F52.FIXTURE_SCALARS }));
      const L0 = I.loads(Mm.read(), { solve: false });
      assert.ok(L0.ok, JSON.stringify(L0.errors));
      assert.ok(L0.cases.every((c) => c.pts.every((x) => x.sb === 0)), 'the fixture well (no doglegs) has no bending term');
      const h = buildHold(2000, 3, 7000, 3000), thd = h.th / D;
      const w = Mm.write(app.toWin({ survey: [[0, 0, 45], [2000, 0, 45], [h.eobMd, thd, 45], [10300, thd, 45]] }));
      assert.ok(w.ok, JSON.stringify(w.errors));
      const L = I.loads(Mm.read(), { solve: false });
      assert.ok(L.ok && L.warnings.some((x) => x.code === 'BENDING_ON'), 'bending on by default (O52-7)');
      const tl = L.cases.find((c) => c.id === 'tleak' && /^casing/.test(c.string));
      assert.ok(tl, 'tubing-leak case on the production casing');
      const inBuild = tl.pts.filter((x) => x.md > 2000 + 1e-6 && x.md <= h.eobMd + 1e-6), outside = tl.pts.filter((x) => x.md <= 2000 || x.md > h.eobMd + 1e-6);
      assert.ok(inBuild.length >= 2, 'points in the build');
      inBuild.forEach((x) => { near(assert, x.dls, 3, 1e-9, 'DLS at ' + x.md); near(assert, x.sb, F.PL_B1_bending.casing7in_dls3, 0.01, 'σ_b at ' + x.md); near(assert, x.sb, I.bendingStress(7, x.dls), 1e-9, '= bendingStress'); });
      outside.forEach((x) => assert.strictEqual(x.sb, 0, 'no bending at ' + x.md));
    },
  },
  {
    name: 'PS5 parked-well access: WTS_wp_batch reads a parked well\'s model in localStorage mode and from the store mirror after the migration; 5.5 siblings() / list().pad',
    wp: WP,
    async run(app, assert, ctx) {
      const W = app.win.WTS_wells, svA = [[0, 0, 90], [1000, 0, 90], [2000, 30, 90]];
      app.storage.setItem('wts_wellperf_model', JSON.stringify({ v: 1, survey: svA }));
      const first = W.active(), b = W.create('Offset B'); app.flush(60);
      assert.ok(b && b.ok, 'second well');
      const readParked = (win) => {
        const B = win.WTS_wp_batch, s = B.sources(), pk = s.wells.filter((x) => !x.active);
        assert.strictEqual(pk.length, 1, 'one parked well'); assert.strictEqual(pk[0].origin, 'parked');
        const rd = B.readWell(pk[0]);
        assert.ok(rd.ok, 'readWell ok (' + rd.code + ')');
        assert.deepStrictEqual(J(rd.M.well.survey), svA, 'the parked well\'s survey');
        return pk[0].id;
      };
      assert.strictEqual(readParked(app.win), first, 'localStorage mode: the first well is parked');
      assert.ok(app.storage.getItem('wts_well_' + first) != null, 'parked in localStorage');
      // 5.5 hierarchy: both wells on one pad → siblings / list().pad
      assert.ok(W.addNode('field', 'Field A').ok && W.addNode('pad', 'Pad 1', 'f1').ok, 'field and pad');
      assert.ok(W.move(first, 'p1').ok && W.move(b.id, 'p1').ok, 'wells moved to the pad');
      assert.deepStrictEqual(J(W.siblings(b.id)), [first], 'siblings');
      assert.ok(W.list().every((x) => x.pad === 'Pad 1' && x.field === 'Field A'), 'list().pad / field');
      // the store (5.0 L6): a new app with IndexedDB migrates the parked well to well/<id>; captureWell reads it from the mirror
      const idb = createIndexedDB(), c = ctx.loadApp({ storage: app.storage, idb });
      try {
        await settle(c, 120);
        assert.strictEqual(c.win.WTS_store.engine(), 'idb');
        assert.strictEqual(c.storage.getItem('wts_well_' + first), null, 'moved out of localStorage');
        assert.ok(typeof c.win.WTS_store.getSync('well/' + first) === 'string', 'parked in the store');
        assert.strictEqual(readParked(c.win), first, 'store mode: the parked well is read through captureWell');
        assert.deepStrictEqual(J(c.win.WTS_wells.siblings(b.id)), [first], 'siblings after the migration');
      } finally { c.dispose(); }
    },
  },
  {
    name: 'PS6 W0-C3: WTS_audit takes kind \'well\' (5.5) into the one job journal and keeps only kind / route / text / at — extra fields are dropped',
    wp: WP,
    run(app, assert) {
      const A = app.win.WTS_audit;
      assert.ok(A && !A.NOT_BUILT && A.KINDS.indexOf('well') !== -1, 'kind well (5.5)');
      const r = A.append(app.toWin({ kind: 'well', route: 'wellperf', text: "Well 'A' (w1): survey replaced by plan 0123abcd (85 stations)", well: 'w1', n: 85, hash16: '0123abcd0123abcd', prevHash16: 'ffffffffffffffff' }));
      assert.ok(r.ok, JSON.stringify(r.errors));
      assert.deepStrictEqual(Object.keys(r.entry).sort(), ['at', 'hash', 'kind', 'prev', 'route', 'seq', 'text'], 'stored fields');
      assert.strictEqual(r.entry.route, 'wellperf'); assert.ok(/plan 0123abcd/.test(r.entry.text), 'the hash travels in the text');
      const long = A.append({ kind: 'well', route: 'wellperf', text: 'x'.repeat(260) });
      assert.strictEqual(long.entry.text.length, 200, 'text capped at 200 characters');
      assert.ok(A.list({ kind: 'well' }).length === 2 && A.verify().ok, 'listed by kind; the chain verifies');
      assert.ok(app.storage.getItem('wts_audit_journal'), 'the one job-level journal');
    },
  },
  {
    name: 'PS7 shipped anchors behind the Wave-0 corrections (lane-proof): D17 table in wp-vlp, wpl_ / wpv_ dispatch, step ③ end, ext marks, TABLE_KEYS tail, datum offset, DFIT cap, WTS_3d',
    wp: WP,
    run(app, assert) {
      // W0-C1: the Well Performance D17 table is WTS_wp_vlp.METHOD_TABLE between its markers; wellperf-validate.js evaluates that text
      const vlp = src('49-calc-wp-vlp.js'), a = vlp.indexOf('// ── D17 METHOD TABLE START ──'), b = vlp.indexOf('// ── D17 METHOD TABLE END ──');
      assert.ok(a > 0 && b > a, 'markers in 49-calc-wp-vlp.js');
      const tbl = vlp.slice(a, b);
      assert.ok(/kind: 'well', key: 'minCurvature', status: 'pinned'[^\n]*test: "wellperf-well\.test\.js WW1"/.test(tbl), 'minCurvature pinned with a test');
      const val = src('wellperf-validate.js');
      assert.ok(/D17 METHOD TABLE START/.test(val) && !/key: 'minCurvature'/.test(val), 'the validator reads the table text, keeps no copy');
      if (/key: 'planGeometry'/.test(tbl)) assert.ok(/key: 'planGeometry', status: 'pinned'[^\n]*test: "wp-plan-engine/.test(tbl), 'planGeometry pinned WITH a test (else the register maps it to assumption)');
      // W0-C2: the page sends wpl_* inputs to the lab match before anything else, and only wpv_* inputs to an extension's change / input
      const wp = src('49-calc-wellperf.js');
      assert.ok(/if \(t\.id && t\.id\.indexOf\('wpl_'\) === 0\) \{ _labInputsWrite\(\); return; \}/.test(wp), 'wpl_ = the lab-match prefix');
      assert.ok(/t\.id\.indexOf\('wpv_'\) === 0 && _ext\('change', t\)/.test(wp) && /t\.id\.indexOf\('wpv_'\) === 0\) _ext\('input', t\)/.test(wp), 'ext change / input only for wpv_ ids');
      // step ③ ends with the Flow segments card, then the step's </section> — before L2 directly, after L2 with the stepHtml(3) mount in
      // between (any form; checked on the text between the card and the next </section>)
      const fs3 = wp.indexOf("_card('Flow segments', '<div id=\"wp_segs\"></div>')"), end3 = wp.indexOf("</section>'", fs3);
      assert.ok(fs3 > 0 && end3 > fs3 && end3 - fs3 < 400, 'step ③ ends after the Flow segments card');
      const tail3 = wp.slice(fs3, end3);
      assert.ok(!/_card\(/.test(tail3.slice(10)) && (!/_ext\(/.test(tail3) || /_ext\('stepHtml', 3\)/.test(tail3)), 'nothing but the 5.4 mount after the card');
      // W0-C5: the schematic takes ext marks; targets need their own hook (L2 adds it beside the marks line)
      assert.ok(/_ext\('marks'\)\.forEach\(function \(ms\) \{ if \(Array\.isArray\(ms\)\) o\.marks = o\.marks\.concat\(ms\); \}\);/.test(wp), 'ext marks reach the schematic');
      // the re-render rule of the model-changed listener re-renders tables from detail.keys (geo / hlayers; L2 adds survey in any form)
      const lst = wp.indexOf("document.addEventListener('wts:wellperf-model-changed'"), lstTxt = wp.slice(lst, lst + 900);
      assert.ok(lst > 0 && /'geo'/.test(lstTxt) && /#wp_tbl_geo/.test(lstTxt) && /_renderTable/.test(lstTxt), 'model-changed re-render rule');
      // TABLE_KEYS: …, integrity, wcd, then at most plan (XR-7)
      const TK = app.win.WTS_wp_model.TABLE_KEYS, iw = TK.indexOf('wcd');
      assert.ok(iw > 0 && TK[iw - 1] === 'integrity' && (iw === TK.length - 1 || (TK[iw + 1] === 'plan' && iw + 1 === TK.length - 1)), 'TABLE_KEYS tail ' + TK.join(','));
      assert.ok(!('wcd' in app.win.WTS_wp_model.empty()) && !('plan' in app.win.WTS_wp_model.empty()), 'empty() carries no optional object key');
      // wp_datumOff (well.datumOffset_ft): stored by the model, read by no engine (rule V1 does not reinterpret it)
      fs.readdirSync(BUILD).filter((f) => /^(\d\d)-.*\.js$/.test(f) && !/^49-calc-wp-(model|plan|planui|plan3d)\.js$/.test(f) && f !== '49-calc-wellperf.js')
        .forEach((f) => assert.ok(!/datumOffset_ft/.test(src(f)), f + ' does not read datumOffset_ft'));
      // DFIT: the survey action clamps in 59 (_clampInputs), the survey range is ≤ 2,000 rows (56); the Apply survey button
      const d59 = src('59-prism-dfit-ui.js'), d56 = src('56-prism-dfit-core.js');
      assert.ok(/function _clampInputs\(inp\)/.test(d59) && /_btn\('prism_dfit_survey_apply', 'Apply survey', 'survey'\)/.test(d59), '59 survey card');
      assert.ok(/'survey':\s+R\(0, 2000,/.test(d56), '56 survey cap 2,000 rows = F.DFIT_SURVEY_CAP');
      // the simulator loader (Round 7, read only)
      const S3 = src('32-wts-3d.js');
      assert.ok(/WTS_3d\.isSupported = isSupported;/.test(S3) && /WTS_3d\.loadThree = loadThree;/.test(S3), 'WTS_3d.isSupported / loadThree');
      // WTS_wellbore: surveyMC exported, the four helpers private until 5.4/L1 adds WTS_wellbore.mc
      const wb = src('48-calc-wellbore.js');
      assert.ok(/function _mcTan\(inc, azi\)/.test(wb) && /function _mcDogleg\(i1, a1, i2, a2\)/.test(wb) && /function _mcArc\(t1, t2, b, L, f\)/.test(wb) && /function _mcAngles\(t\)/.test(wb), 'the four MC helpers');
      assert.ok(/SURVEY_TIE_IN/.test(wb), 'surface tie-in rule');
    },
  },
];
