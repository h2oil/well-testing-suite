// Release 5.3 "Blowout, kill and test-string hydraulics" — Wave 0 (docs/V5X-PLAN.md §5.3.9, records §5.3.15; fixture tests/_v5x-53-shapes.js).
//
//   X53-1 the fixture is pinned (SHA-256 of the LF text + VERSION v5x-53-3; a change goes through the lead: record + VERSION bump + new pin, also in
//         v5-shapes.test.js V5S9), is plain data, and the two frozen copies tests/_v53-frozen/48-calc-wellkill.js / 49-calc-fluids.js are pinned
//         (taken at the 5.2 tip c77ca82; never edit).
//   X53-2 every engineering value of the fixture re-computed by hand arithmetic (independent of any engine; R-DIAL, R-VEL, R-LAM by closed forms
//         and Simpson-128 + bisection, R-NEWT, R-TURB, R-ECD, R-SURGE, R-DK1/2, R-MC, R-PCT, R-WT) within half a unit of its printed precision.
//   X53-3 the shipped anchors the 5.3 rules copy: WTS_wellkill_compute bullhead friction at 84 and 31.5 gpm = the R-NEWT hand pipe bit for bit (the
//         HYD-NEWT-ID basis) and = the fixture; PRiSM_rng(1) = MC.u; the 35-rta-dca.js function _pct (source text) gives the MC2 percentiles and its
//         n = 1 / non-finite branches (W0-C4: the nearer neighbour by position, which may be the non-finite one).
//   X53-4 every 5.3 namespace exists — built, or a Wave-0 stub (NOT_BUILT answers, its name in __V5_STUBS); the stub page part is inert (no
//         wellperf HTML, studies, CSV or notes); the three unit categories with exact factors; JOB_KEYS.wts_rheo_fluids; the shipped engines the
//         lanes call (WTS_wp_sens.VARS setters, WTS_gaspvt_state().c, PRiSM_runAsync kind 'study', traverse rows with vm / vsg / p / t at MD 0).
//   X53-5 W0-C3 exit floor: on clones of FIX.oilWell / FIX.gasWell (choke out, flowline [], node bottom) the EXIT_FLOOR ladder rule finds a floor
//         in the ladder (≤ 100 psig) for both wells; 16 perturbed oil-well samples (PRiSM_rng(7)) that lose their stable root at the base floor
//         recover within sampleMaxClimb ladder values (the sample rule); the measured values are information only.
//   X53-6 W0-C1 ids: Well Performance hands only wpv_* controls to an extension's change(); a card with data-no-persist keeps its controls out of
//         wts_page_wellperf so the render re-fill from M.wcd wins after a revisit (a persisted wpv_ control is put back by the restore instead).
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const WP = 'V53W0';
const DIR = __dirname;
const FILE = '_v5x-53-shapes.js';
const PIN = { version: 'v5x-53-3', sha256: 'e31f7e9cfec1d2bfa1dd5187f0ff20ad5e0a2d276ee879aaa751a3e4e62053d4' };
const FROZEN = {
  '_v53-frozen/48-calc-wellkill.js': 'c1a40bbcedfaec8fbdb67f923b55cbb2778e21c933bb61c579febf725ca1c1ad',
  '_v53-frozen/49-calc-fluids.js': '9d1cd36763fd63c3564e26cb839d9bff90027e845a1e97f048f3ec19ae7e2b6f',
};
const F = require(path.join(DIR, FILE));
const sha = (f) => crypto.createHash('sha256').update(fs.readFileSync(path.join(DIR, f), 'utf8').replace(/\r\n/g, '\n')).digest('hex');
const J = (o) => JSON.parse(JSON.stringify(o));
// half a unit of the printed precision of `want` (the fixture prints rounded values)
const halfUnit = (v) => { const s = String(v), i = s.indexOf('.'); return 0.5 * Math.pow(10, -(i < 0 ? 0 : s.length - i - 1)) * (1 + 1e-7); };
const near = (assert, got, want, m, tol) => { const t = tol == null ? halfUnit(want) : tol; assert.ok(typeof got === 'number' && Math.abs(got - want) <= t, m + ': ' + got + ' vs ' + want + ' (tol ' + t + ')'); };
// 5.3 namespaces: stub name → functions (the lane's file)
const NS53 = {
  WTS_hydraulics: { file: '49-calc-hydraulics.js', lane: '5.3/L1', fns: ['fitReadings', 'rheo', 'pipe', 'annulus', 'circulate', 'surgeSwab'] },
  WTS_circUi: { file: '49-calc-circ.js', lane: '5.3/L1', fns: ['mount'] },
  WTS_wk_dynamic: { file: '48-calc-wk-dynamic.js', lane: '5.3/L2', fns: ['compute', 'fromWcd'] },
  WTS_wp_wcd: { file: '49-calc-wp-wcd.js', lane: '5.3/L2', fns: ['model', 'base', 'job', 'sample', 'pct'] },
};
const EXT_FNS = ['stepHtml', 'resHtml', 'act', 'change', 'studies', 'csv', 'notes', 'reset'];

// ── hand arithmetic (no engine) ──────────────────────────────────────────────────────────────────────────────────────────────────────────
const DF = 1.0678, K0 = 0.0020885, L10 = Math.log10;
function fanning(nre, rr) {   // Fanning: 16/NRe below 2,100; Colebrook from the Swamee-Jain start (the wellkill rule, R-NEWT)
  if (nre < 2100) return 16 / nre;
  let x = -4 * Math.log(rr / 3.7 + 5.74 / Math.pow(nre, 0.9)) / Math.LN10;
  for (let k = 0; k < 60; k++) { const xn = -4 * Math.log(rr / 3.7 + 1.255 * x / nre) / Math.LN10; if (Math.abs(xn - x) < 1e-12) { x = xn; break; } x = xn; }
  return 1 / (x * x);
}
function newtPipe(q, d, rho, mu, rough) { const v = q / (2.448 * d * d), nre = 928 * rho * v * d / mu, f = fanning(nre, rough / d); return { v, nre, f, grad: f * rho * v * v / (25.8 * d) }; }
function newtAnn(q, d2, d1, rho, mu, rough) {
  const dd = d2 - d1, v = q / (2.448 * (d2 * d2 - d1 * d1)), nre = 757 * rho * v * dd / mu;
  if (nre < 2100) return { v, nre, f: null, grad: mu * v / (1000 * dd * dd) };
  const f = fanning(nre, rough / (0.816 * dd)); return { v, nre, f, grad: f * rho * v * v / (21.1 * dd) };
}
function simpson(fn, a, b, n) { const h = (b - a) / n; let s = fn(a) + fn(b); for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * fn(a + i * h); return s * h / 3; }
function bisect(fn, lo, hi) { let flo = fn(lo); for (let i = 0; i < 200; i++) { const m = 0.5 * (lo + hi), fm = fn(m); if ((fm > 0) === (flo > 0)) { lo = m; flo = fm; } else hi = m; if (hi - lo < 1e-13 * Math.max(1, hi)) break; } return 0.5 * (lo + hi); }
const gam = (t, tY, K, n) => (t <= tY ? 0 : Math.pow((t - tY) / K, 1 / n));
const hbPipeTw = (gN, tY, K, n) => bisect((tw) => (4 / (tw * tw * tw)) * simpson((t) => t * t * gam(t, tY, K, n), tY, tw, 128) - gN, tY * (1 + 1e-12) + 1e-12, 1e4);
const hbSlotTw = (gN, tY, K, n) => bisect((tw) => (3 / (tw * tw)) * simpson((t) => t * gam(t, tY, K, n), tY, tw, 128) - gN, tY * (1 + 1e-12) + 1e-12, 1e4);
function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
// the 35-rta-dca.js percentile, evaluated from its source text (R-PCT / WCD-PCT)
function pctFrom35() {
  const src = fs.readFileSync(path.join(DIR, '..', '35-rta-dca.js'), 'utf8');
  const m = src.match(/function _pct\(sorted, q\) \{[\s\S]*?\n\}/);
  if (!m) throw new Error('function _pct not found in 35-rta-dca.js');
  return new Function(m[0] + '\nreturn _pct;')();   // eslint-disable-line no-new-func
}
// the W0-C3 floor rule on one fixture well
function exitFloor(W, SN, SY, M0) {
  const L = F.EXIT_FLOOR.ladder_psig, res = [];
  const at = (i) => { if (res[i] === undefined) { const M = J(M0); SN.VARS.thp.apply(M, L[i]); M.surface.flowline = []; M.system.node = 'bottom'; const R = SY.solve(W.toWin ? W.toWin(M) : M); res[i] = !!(R && R.ok && R.op && R.op.stable !== false) ? R.op.q : null; } return res[i]; };
  for (let i = 0; i < L.length - 1; i++) if (at(i) != null && at(i + 1) != null) return { floor: L[i], q: at(i), solves: res.filter((x) => x !== undefined).length };
  return { floor: null, q: null, solves: res.length };
}

module.exports = [
  {
    name: 'X53-1 the 5.3 fixture is pinned (SHA-256 + VERSION v5x-53-3), plain data; the frozen wellkill / fluids copies are pinned',
    wp: WP,
    opts: false,
    run(app, assert) {
      assert.strictEqual(sha(FILE), PIN.sha256, FILE + ' changed: a contract change needs a §5.3.15 record, a VERSION bump and a new pin (here and in v5-shapes V5S9)');
      assert.strictEqual(F.VERSION, PIN.version);
      const hasFn = (o) => typeof o === 'function' || (o && typeof o === 'object' && Object.keys(o).some((k) => hasFn(o[k])));
      assert.ok(!hasFn(F), 'plain data');
      assert.ok(Object.isFrozen(F), 'frozen module object');
      assert.strictEqual(F.LABEL, 'provisional — not verified against a published example');
      Object.keys(FROZEN).forEach((f) => assert.strictEqual(sha(f), FROZEN[f], f + ' is a frozen copy of the 5.2 tip (never edit)'));
      assert.deepStrictEqual(F.MC.keyOrder, ['pr', 'kmult', 'skin', 'gor', 'cgr', 'wc'], 'R-MC key order');
      assert.strictEqual(F.STORAGE.wcdIdsPrefix, 'wpv_wcd_', 'W0-C1 id prefix');
      assert.strictEqual(F.STORAGE.bannedPrefix, 'ci_');
      assert.ok(Array.isArray(F.EXIT_FLOOR.ladder_psig) && F.EXIT_FLOOR.ladder_psig[0] === 0 && F.EXIT_FLOOR.ladder_psig.every((v, i, a) => !i || v > a[i - 1]), 'W0-C3 ladder ascending from 0 psig');
    },
  },
  {
    name: 'X53-2 every fixture value re-computed by hand (R-DIAL … R-WT, no engine) within half a unit of its printed precision',
    wp: WP,
    opts: false,
    run(app, assert) {
      const R = F.READINGS, X = F.FIT;
      // R-DIAL
      const pv = R.r600 - R.r300, yp = R.r300 - pv, ty = DF * yp;
      near(assert, pv, X.pv_cp, 'PV'); near(assert, yp, X.yp_dial, 'YP'); near(assert, ty, X.ty_bingham, 'τy Bingham'); near(assert, DF, X.dialFactor, 'dial factor', 0);
      const np = 3.32 * L10(R.r600 / R.r300), Kp = DF * R.r600 / Math.pow(1022, np), na = 0.657 * L10(R.r100 / R.r3), Ka = DF * R.r100 / Math.pow(170.2, na);
      near(assert, np, X.powerLaw.pipe.n, 'n_p'); near(assert, Kp, X.powerLaw.pipe.K, 'K_p'); near(assert, na, X.powerLaw.ann.n, 'n_a'); near(assert, Ka, X.powerLaw.ann.K, 'K_a');
      const thy = 2 * R.r3 - R.r6, tyH = DF * thy, nH = 3.32 * L10((R.r600 - thy) / (R.r300 - thy)), KH = DF * (R.r300 - thy) / Math.pow(511, nH);
      near(assert, tyH, X.hb.ty, 'HB τy'); near(assert, nH, X.hb.n, 'HB n'); near(assert, KH, X.hb.K, 'HB K');
      near(assert, tyH + KH * Math.pow(511, nH), X.hbCheck.tau511, 'HB τ(511)'); near(assert, DF * R.r300, X.hbCheck.meas511, 'measured 511');
      near(assert, tyH + KH * Math.pow(1022, nH), X.hbCheck.tau1022, 'HB τ(1022)'); near(assert, DF * R.r600, X.hbCheck.meas1022, 'measured 1022');
      // pipe (R-VEL, R-NEWT, R-LAM)
      const P = F.PIPE, d = P.d_in, Lf = P.L_ft, V = P.q_gpm / (2.448 * d * d), gN = 96 * V / d;
      near(assert, V, P.V, 'pipe V'); near(assert, gN, P.gN, 'pipe γN');
      const a84 = newtPipe(P.NEWT_ID_84.pump_bblstk * P.NEWT_ID_84.spm * 42, d, P.rho_ppg, P.NEWT_ID_84.mu_cp, P.rough_in);
      near(assert, a84.nre, P.NEWT_ID_84.nre, 'NEWT-ID 84 NRe'); near(assert, a84.f, P.NEWT_ID_84.f, 'NEWT-ID 84 f'); near(assert, a84.grad, P.NEWT_ID_84.grad, 'NEWT-ID 84 grad'); near(assert, a84.grad * Lf, P.NEWT_ID_84.dp, 'NEWT-ID 84 dp');
      assert.strictEqual(a84.nre >= 2100 ? 'turbulent' : 'laminar', P.NEWT_ID_84.regime);
      const a31 = newtPipe(P.NEWT_ID_31_5.q_gpm, d, P.rho_ppg, P.NEWT_ID_31_5.mu_cp, P.rough_in);
      near(assert, P.NEWT_ID_31_5.q_gpm / 42, P.NEWT_ID_31_5.bpm, '31.5 gpm in bbl/min');
      near(assert, a31.v, P.NEWT_ID_31_5.v, 'NEWT-ID 31.5 V'); near(assert, a31.nre, P.NEWT_ID_31_5.nre, 'NEWT-ID 31.5 NRe'); near(assert, a31.f, P.NEWT_ID_31_5.f, 'NEWT-ID 31.5 f');
      near(assert, a31.grad, P.NEWT_ID_31_5.grad, 'NEWT-ID 31.5 grad'); near(assert, a31.grad * Lf, P.NEWT_ID_31_5.dp, 'NEWT-ID 31.5 dp'); assert.strictEqual(a31.nre < 2100 ? 'laminar' : 'turbulent', P.NEWT_ID_31_5.regime);
      const mug = K0 * X.pv_cp * gN, twB = bisect((tw) => { const x = ty / tw; return tw * (1 - 4 * x / 3 + Math.pow(x, 4) / 3) - mug; }, ty * 1.0000001, 1e4), L1 = P.LAM1_bingham;
      near(assert, twB, L1.tw, 'LAM1 τw'); near(assert, twB / (300 * d), L1.grad, 'LAM1 grad'); near(assert, twB / (300 * d) * Lf, L1.dp, 'LAM1 dp');
      const mue1 = twB / (K0 * gN); near(assert, mue1, L1.muEff_cp, 'LAM1 μeff'); near(assert, 928 * P.rho_ppg * V * d / mue1, L1.reG, 'LAM1 Re_g', 1);
      near(assert, 4 / 3 * ty + mug, L1.closedTw, 'LAM1 closed τw'); near(assert, (4 / 3 * ty + mug) / (300 * d) * Lf, L1.closedDp, 'LAM1 closed dp');
      const pr1 = (X.pv_cp * V / (1500 * d * d) + ty / (225 * d)) * Lf, pr2 = (X.pv_cp * V / (1500 * d * d) + X.yp_dial / (225 * d)) * Lf;
      near(assert, pr1, L1.printedDp_ty, 'LAM1 printed form, physical τy'); near(assert, pr2, L1.printedDp_dialYP, 'LAM1 printed form, dial YP (information)');
      assert.ok(L1.closedDp >= L1.dp && L1.printedDp_ty >= L1.dp && (L1.closedDp - L1.dp) / L1.dp * 100 <= L1.closedTolPct && L1.printedDp_dialYP < L1.dp, 'LAM1 closed / printed ≥ exact within 5 %; dial YP below');
      const twP = Kp * Math.pow((3 * np + 1) / (4 * np) * gN, np), L2 = P.LAM2_powerLaw;
      near(assert, twP, L2.tw, 'LAM2 τw'); near(assert, twP / (300 * d), L2.grad, 'LAM2 grad'); near(assert, twP / (300 * d) * Lf, L2.dp, 'LAM2 dp');
      const rp = (vk) => { const Vp = vk * P.q_gpm / (d * d), Kd = 5.11 * R.r600 / Math.pow(1022, np), mu = 100 * Kd * Math.pow(96 * Vp / d, np - 1) * Math.pow((3 * np + 1) / (4 * np), np); return 16 / (928 * P.rho_ppg * Vp * d / mu) * Vp * Vp * P.rho_ppg / (25.81 * d); };
      near(assert, rp(0.408), L2.rp13dPrinted, 'LAM2 printed-constant form (0.408)'); near(assert, rp(1 / 2.448), L2.printed2448, 'LAM2 printed form with 2.448');
      assert.ok(Math.abs(L2.rp13dPrinted - L2.grad) / L2.grad * 100 <= L2.tolPct, 'LAM2 printed form within 0.3 %');
      const twH = hbPipeTw(gN, tyH, KH, nH), L3 = P.LAM3_hb;
      near(assert, twH, L3.tw, 'LAM3 τw'); near(assert, twH / (300 * d), L3.grad, 'LAM3 grad'); near(assert, twH / (300 * d) * Lf, L3.dp, 'LAM3 dp');
      const mue3 = twH / (K0 * gN); near(assert, mue3, L3.muEff_cp, 'LAM3 μeff'); near(assert, 928 * P.rho_ppg * V * d / mue3, L3.reG, 'LAM3 Re_g', 1);
      const v30 = 30 / (2.448 * d * d), g30 = 96 * v30 / d, tw30 = hbPipeTw(g30, 0, K0 * X.pv_cp, 1), L4 = P.LAM4;
      near(assert, tw30, L4.q30_newtTw, 'LAM4 HB(0,1) τw at 30 gpm'); near(assert, tw30 / (300 * d), L4.q30_grad, 'LAM4 grad'); near(assert, newtPipe(30, d, P.rho_ppg, X.pv_cp, P.rough_in).grad, L4.q30_rnewtGrad, 'LAM4 R-NEWT grad');
      assert.ok(Math.abs(hbPipeTw(gN, ty, K0 * X.pv_cp, 1) / twB - 1) <= L4.simpsonRelTol && Math.abs(hbPipeTw(gN, 0, Kp, np) / twP - 1) <= L4.simpsonRelTol, 'Simpson-128 = the closed forms within 1e-8');
      // annulus (slot)
      const A = F.ANN, d2 = A.d2_in, d1 = A.d1_in, dd = d2 - d1, Va = A.q_gpm / (2.448 * (d2 * d2 - d1 * d1)), gA = 144 * Va / dd;
      near(assert, Va, A.V, 'ann V'); near(assert, gA, A.gN, 'ann γN');
      const twA = Ka * Math.pow((2 * na + 1) / (3 * na) * gA, na);
      near(assert, twA, A.LAM5_powerLaw.tw, 'LAM5 τw'); near(assert, twA / (300 * dd), A.LAM5_powerLaw.grad, 'LAM5 grad'); near(assert, twA / (300 * dd) * Lf, A.LAM5_powerLaw.dp, 'LAM5 dp');
      const muA = K0 * X.pv_cp * gA, twBA = bisect((tw) => { const x = ty / tw; return tw * (1 - 1.5 * x + x * x * x / 2) - muA; }, ty * 1.0000001, 1e4);
      near(assert, twBA, A.bingham.tw, 'slot Bingham τw'); near(assert, twBA / (300 * dd) * Lf, A.bingham.dp, 'slot Bingham dp'); near(assert, (1.5 * ty + muA) / (300 * dd) * Lf, A.bingham.closedDp, 'slot closed form');
      assert.ok(A.bingham.closedDp >= A.bingham.dp, 'slot closed form ≥ exact');
      const twHA = hbSlotTw(gA, tyH, KH, nH); near(assert, twHA, A.hb.tw, 'slot HB τw'); near(assert, twHA / (300 * dd) * Lf, A.hb.dp, 'slot HB dp');
      const na1 = newtAnn(A.q_gpm, d2, d1, A.rho_ppg, X.pv_cp, 0.0018);
      near(assert, na1.nre, A.NA1_newt22.nre, 'NA1 NRe'); near(assert, na1.grad, A.NA1_newt22.grad, 'NA1 grad'); near(assert, muA / (300 * dd), A.NA1_newt22.slotIdentityGrad, 'NA1 slot identity');
      // R-TURB vs R-NEWT
      const T = F.TURB2, vt = T.q_gpm / (2.448 * (T.d2_in * T.d2_in - T.d1_in * T.d1_in)), rn = newtAnn(T.q_gpm, T.d2_in, T.d1_in, T.rho_ppg, T.mu_cp, 0.0018), ddt = T.d2_in - T.d1_in;
      near(assert, vt, T.V, 'TURB2 V'); near(assert, rn.nre, T.rnewt.nre, 'TURB2 R-NEWT NRe'); near(assert, rn.f, T.rnewt.f, 'TURB2 R-NEWT f'); near(assert, rn.grad, T.rnewt.grad, 'TURB2 R-NEWT grad', 5e-8);
      const reG = 928 * T.rho_ppg * vt * ddt / T.mu_cp, ft = ((L10(T.rturb.nPrime) + 3.93) / 50) / Math.pow(reG, (1.75 - L10(T.rturb.nPrime)) / 7), gt = ft * T.rho_ppg * vt * vt / (25.8 * ddt);
      near(assert, reG, T.rturb.reG, 'TURB2 Re_g'); near(assert, ft, T.rturb.f, 'TURB2 f'); near(assert, gt, T.rturb.grad, 'TURB2 grad'); near(assert, gt / rn.grad, T.ratio, 'TURB2 ratio', T.ratioTol);
      // R-ECD, bottoms-up
      const E = F.ECD1, dpA = twA / (300 * dd) * Lf, dpS = twP / (300 * d) * Lf, h = 0.052 * E.tvd_ft;
      near(assert, 10 + dpA / h, E.fwd_ppg, 'ECD forward'); near(assert, 10 + dpS / h, E.rev_ppg, 'ECD reverse'); near(assert, dpA + dpS, E.pump_psi, 'pump pressure');
      near(assert, 10 + dpA / h, E.back200.fwd_ecd_ppg, 'ECD with back pressure (unchanged)'); near(assert, (E.back200.back_psi + 10 * h + dpA) / h, E.back200.emwBottom_ppg, 'EMW at bottom incl. back pressure (W0-C2)');
      near(assert, dpA + dpS + E.back200.back_psi, E.back200.pump_psi, 'pump pressure + back pressure');
      const Bu = F.BU1, sb = d * d / 1029.4, ab = (d2 * d2 - d1 * d1) / 1029.4;
      near(assert, sb, Bu.string_bblft, 'string bbl/ft'); near(assert, sb * 1e4, Bu.string_bbl, 'string bbl'); near(assert, ab, Bu.ann_bblft, 'annulus bbl/ft'); near(assert, ab * 1e4, Bu.ann_bbl, 'annulus bbl');
      near(assert, ab * 1e4 / Bu.rate_bpm, Bu.fwd_min, 'bottoms-up forward'); near(assert, sb * 1e4 / Bu.rate_bpm, Bu.rev_min, 'bottoms-up reverse');
      // R-SURGE
      const S = F.SURGE1, vae = (vp) => vp / 60 * (d1 * d1 / (d2 * d2 - d1 * d1) + S.kc), dpAt = (vp) => Ka * Math.pow((2 * na + 1) / (3 * na) * 144 * vae(vp) / dd, na) / (300 * dd) * Lf;
      near(assert, vae(S.vp_ftmin), S.vae, 'v_ae'); near(assert, dpAt(S.vp_ftmin) * 300 * dd / Lf, S.tw, 'surge τw'); near(assert, dpAt(S.vp_ftmin), S.dp, 'surge Δp');
      near(assert, 10 + dpAt(S.vp_ftmin) / 520, S.surgeEmw, 'surge EMW'); near(assert, 10 - dpAt(S.vp_ftmin) / 520, S.swabEmw, 'swab EMW');
      near(assert, bisect((vp) => dpAt(vp) - (10 - 9.8) * 520, 1e-6, 1000), S.vMaxSwab_pore9_8, 'max trip speed, swab EMW ≥ 9.8 ppg');
      const twhs = hbSlotTw(144 * vae(S.vp_ftmin) / dd, tyH, KH, nH); near(assert, twhs / (300 * dd) * Lf, S.hb_dp, 'surge HB Δp'); near(assert, 10 + twhs / (300 * dd) * Lf / 520, S.hb_surgeEmw, 'surge HB EMW');
      // R-DK1 / R-DK2
      const D = F.DK, sk = D.p_res_psig / (0.052 * D.path.tvd_ft);
      near(assert, sk, D.DK1_static_ppg, 'DK-1 static kill'); near(assert, Math.ceil(sk * 10 - 1e-9) / 10, D.DK1_ppgUp, 'DK-1 ppgUp');
      assert.strictEqual(0.052 * sk * D.path.tvd_ft >= D.p_res_psig * (1 - 1e-9), D.DK1_dead0, 'DK-1 dead0');
      const s1b = D.DK1b.p_res_psig / (0.052 * D.DK1b.tvd_ft);
      near(assert, s1b, D.DK1b.static_ppg, 'DK-1b static'); near(assert, Math.ceil(s1b * 10 - 1e-9) / 10, D.DK1b.ppgUp, 'DK-1b ppgUp');
      assert.ok(0.052 * s1b * D.DK1b.tvd_ft >= D.DK1b.p_res_psig * (1 - D.DK1b.deadTolRel), 'DK-1b dead0 at the static density (relative tolerance)');
      const mu = D.rheo.mu_cp, ann = (q, rho) => newtAnn(q, D.path.d2_in, D.path.d1_in, rho, mu, D.path.rough_in).grad * D.path.md_ft, tub = (q, rho) => newtPipe(q, D.inj.d_in, rho, mu, D.inj.rough_in).grad * D.inj.md_ft;
      const D2 = D.DK2; near(assert, 0.052 * D2.kill_ppg * D.path.tvd_ft, D2.hyd_psi, 'DK-2 hydrostatic'); near(assert, D.p_res_psig - D2.hyd_psi, D2.deficit_psi, 'DK-2 deficit');
      const qmin = bisect((q) => ann(q, D2.kill_ppg) - D2.deficit_psi, 1, 20000), am = newtAnn(qmin, D.path.d2_in, D.path.d1_in, D2.kill_ppg, mu, D.path.rough_in);
      near(assert, qmin, D2.qmin_gpm, 'DK-2 q_min'); near(assert, qmin / 42, D2.qmin_bpm, 'DK-2 q_min bbl/min'); near(assert, am.v, D2.annV, 'DK-2 V'); near(assert, am.nre, D2.annNre, 'DK-2 NRe'); near(assert, am.f, D2.annF, 'DK-2 f');
      const D3 = D.DK3, tp = newtPipe(qmin, D.inj.d_in, D2.kill_ppg, mu, D.inj.rough_in), pp = D.p_res_psig - D2.hyd_psi + tp.grad * D.inj.md_ft;
      near(assert, tp.v, D3.tubV, 'DK-3 tubing V'); near(assert, tp.nre, D3.tubNre, 'DK-3 tubing NRe'); near(assert, tp.f, D3.tubF, 'DK-3 tubing f'); near(assert, tp.grad, D3.tubGrad, 'DK-3 tubing grad');
      near(assert, tp.grad * D.inj.md_ft, D3.tubDp, 'DK-3 tubing Δp'); near(assert, pp, D3.pump_psi, 'DK-3 pump pressure'); near(assert, pp * qmin / 1714, D3.hhp, 'DK-3 HHP');
      const cv = D3.curve, pmax = (q) => { for (let i = 0; i < cv.length - 1; i++) if (q >= cv[i][0] && q <= cv[i + 1][0]) return cv[i][1] + (q - cv[i][0]) / (cv[i + 1][0] - cv[i][0]) * (cv[i + 1][1] - cv[i][1]); return NaN; };
      near(assert, pmax(qmin), D3.pMaxAtQmin, 'DK-3 p_max at q_min'); assert.ok(pmax(qmin) >= pp, 'pump delivers q_min');
      const qmp = bisect((q) => ann(q, D2.kill_ppg) + tub(q, D2.kill_ppg) - pmax(q), cv[0][0], cv[cv.length - 1][0]);
      near(assert, qmp, D3.qMaxPump_gpm, 'DK-3 largest pump rate'); near(assert, ann(qmp, D2.kill_ppg) + tub(qmp, D2.kill_ppg), D3.pAtQMaxPump, 'DK-3 pressure there');
      Object.keys(D.DK4_grid_margin_psi).forEach((k) => Object.keys(D.DK4_grid_margin_psi[k]).forEach((q) => near(assert, 0.052 * Number(k) * D.path.tvd_ft + ann(Number(q), Number(k)) - D.p_res_psig, D.DK4_grid_margin_psi[k][q], 'DK-4 margin ' + k + ' ppg @ ' + q + ' gpm')));
      near(assert, 0.052 * D.frac.fg_ppg * D.path.tvd_ft, D.frac.limit_psi, 'fracture limit'); assert.strictEqual(D.p_res_psig <= D.frac.limit_psi, D.frac.ok);
      // R-MC / R-PCT / R-WT (standard mulberry32 seeded 1 — X53-3 compares it with the shipped PRiSM_rng)
      const M = F.MC, rng = mulberry32(M.seed), u = M.u.map(() => rng());
      u.forEach((x, i) => near(assert, x, M.u[i], 'u' + i));
      const t = M.MC1_tri_pr_psia, Fc = (t.mode - t.lo) / (t.hi - t.lo), tri = (x) => (x < Fc ? t.lo + Math.sqrt(x * (t.hi - t.lo) * (t.mode - t.lo)) : t.hi - Math.sqrt((1 - x) * (t.hi - t.lo) * (t.hi - t.mode)));
      const dr = u.map(tri); dr.forEach((x, i) => near(assert, x, t.draws[i], 'MC-1 draw ' + i));
      const q = dr.map((p) => M.MC2_stub.J * (p - M.MC2_stub.pwf_psia)); q.forEach((x, i) => near(assert, x, M.MC2_stub.q[i], 'MC-2 q' + i));
      const s = q.slice().sort((a, b) => a - b), pct = (p) => { const pos = p * (s.length - 1), lo = Math.floor(pos), hi = Math.ceil(pos); return s[lo] + (pos - lo) * (s[hi] - s[lo]); };
      near(assert, pct(0.1), M.MC2_stub.P90, 'MC-2 P90 = 10th percentile'); near(assert, pct(0.5), M.MC2_stub.P50, 'MC-2 P50'); near(assert, pct(0.9), M.MC2_stub.P10, 'MC-2 P10 = 90th percentile');
      near(assert, q.reduce((a, b) => a + b, 0) / q.length, M.MC2_stub.mean, 'MC-2 mean');
      const g = M.MC3_logn, m0 = (Math.log(g.p90) + Math.log(g.p10)) / 2, sg = (Math.log(g.p10) - Math.log(g.p90)) / (2 * 1.2815516), z = Math.sqrt(-2 * Math.log(M.u[0])) * Math.cos(2 * Math.PI * M.u[1]);
      near(assert, m0, g.mu, 'MC-3 μ', 1e-12); near(assert, sg, g.sigma, 'MC-3 σ'); near(assert, z, g.z1, 'MC-3 z'); near(assert, Math.exp(m0 + sg * z), g.x1, 'MC-3 x');
      const w = M.WT1, ws = w.w.openhole + w.w.tubing + w.w.annulus;
      assert.ok(Math.abs(ws - 1) <= 0.001, 'weights sum to 1'); near(assert, w.w.openhole * w.mean.openhole + w.w.tubing * w.mean.tubing + w.w.annulus * w.mean.annulus, w.weighted, 'WT-1 weighted rate');
      assert.ok(Math.abs(w.badWeightsSum - 1) > 0.001 && w.badResult === null, 'WT-1 weights summing to 0.9 → no weighted rate');
    },
  },
  {
    name: 'X53-3 shipped anchors: wellkill bullhead friction = the R-NEWT hand pipe bit for bit at 84 / 31.5 gpm; PRiSM_rng(1) = MC.u; 35 _pct (source text)',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = F.PIPE;
      const base = { pres: 5200, tvd: 10000, ob: 200, fg: 15, wf: 1.9, ann: 8.6, tub: 'tubing-3.5-9.3', cas: 'casing-7-26', kwo: P.rho_ppg, mu: P.NEWT_ID_84.mu_cp,
        rough: P.rough_in, pmd: 9800, ptvd: 9620, tmd: 10150, bmd: 10250, pbtd: 10400, to: 'top', od: 10 };
      assert.strictEqual(W.WTS_tubulars.find('tubing-3.5-9.3').id, P.d_in, 'tubing ID 2.992 in'); assert.strictEqual(W.WTS_tubulars.find('casing-7-26').id, F.ANN.d2_in, 'casing ID 6.276 in');
      [[P.NEWT_ID_84, { pump: P.NEWT_ID_84.pump_bblstk, spm: P.NEWT_ID_84.spm }], [P.NEWT_ID_31_5, { pump: 0.075, spm: 10 }]].forEach(([X, pk]) => {
        const r = W.WTS_wellkill_compute(app.toWin(Object.assign({}, base, pk)));
        assert.ok(r.ok, JSON.stringify(r.errors));
        assert.strictEqual(r.kill.used, P.rho_ppg, 'kill-weight override forces ρ = 10.0 ppg');
        const fr = r.bullhead.friction, tb = fr.tubing, h = newtPipe(fr.rate * 42, P.d_in, r.kill.used, fr.mu, fr.rough);
        ['v', 'nre', 'f', 'grad'].forEach((k) => assert.strictEqual(tb[k], h[k], 'HYD-NEWT-ID basis: wellkill ' + k + ' = the hand R-NEWT pipe bit for bit (' + tb[k] + ' vs ' + h[k] + ')'));
        near(assert, fr.rate * 42, X.q_gpm || F.PIPE.q_gpm, 'rate × 42 gpm', 1e-9);
        near(assert, tb.nre, X.nre, 'NRe'); near(assert, tb.f, X.f, 'f'); near(assert, tb.grad, X.grad, 'grad'); assert.strictEqual(tb.regime, X.regime);
        near(assert, tb.grad * P.L_ft, X.dp, 'Δp over 10,000 ft');
      });
      // PRiSM_rng(1) is the generator R-MC names (05, mulberry32)
      assert.strictEqual(typeof W.PRiSM_rng, 'function', 'PRiSM_rng');
      const r1 = W.PRiSM_rng(F.MC.seed); F.MC.u.forEach((u, i) => near(assert, r1(), u, 'PRiSM_rng(1) u' + i, 5e-9));
      const r2 = W.PRiSM_rng(F.MC.seed), m = mulberry32(F.MC.seed); for (let i = 0; i < 50; i++) assert.strictEqual(r2(), m(), 'PRiSM_rng = standard mulberry32 (draw ' + i + ')');
      // R-PCT = 35 _pct (WCD-PCT reads the same text)
      const t = F.MC.MC1_tri_pr_psia, Fc = (t.mode - t.lo) / (t.hi - t.lo), tri = (x) => (x < Fc ? t.lo + Math.sqrt(x * (t.hi - t.lo) * (t.mode - t.lo)) : t.hi - Math.sqrt((1 - x) * (t.hi - t.lo) * (t.hi - t.mode)));
      const pct = pctFrom35(), s = F.MC.u.map((u) => F.MC.MC2_stub.J * (tri(u) - F.MC.MC2_stub.pwf_psia)).sort((a, b) => a - b);   // unrounded stub rates
      near(assert, pct(s, 0.1), F.MC.MC2_stub.P90, '_pct P90'); near(assert, pct(s, 0.5), F.MC.MC2_stub.P50, '_pct P50'); near(assert, pct(s, 0.9), F.MC.MC2_stub.P10, '_pct P10');
      assert.strictEqual(pct(F.MC.PCT_edge.n1.arr, F.MC.PCT_edge.n1.p), F.MC.PCT_edge.n1.value, 'n = 1 returns the value');
      // W0-C4: a non-finite neighbour → the NEARER neighbour by position (it may be the non-finite one); the plan prose "the finite one" was loose
      assert.strictEqual(pct([1, Infinity], 0.4), 1, 'position 0.4 → the lower neighbour');
      assert.strictEqual(pct([1, Infinity], 0.9), Infinity, 'position 0.9 → the upper neighbour even when non-finite (shipped 35 rule)');
      assert.ok(Number.isNaN(pct([], 0.5)), 'empty → NaN');
    },
  },
  {
    name: 'X53-4 5.3 namespaces built or Wave-0 stubs; the stub page part is inert; unit categories, JOB_KEYS and the shipped engines the lanes call',
    wp: WP,
    run(app, assert) {
      const W = app.win, stubs = W.__V5_STUBS || [];
      Object.keys(NS53).forEach((n) => {
        const N = NS53[n], v = W[n];
        assert.ok(v && N.fns.every((f) => typeof v[f] === 'function'), n + ' present with ' + N.fns.join(', ') + ' (' + N.file + ')');
        if (v.NOT_BUILT) {
          assert.ok(stubs.indexOf(n) !== -1, n + ' stub listed in __V5_STUBS');
          N.fns.forEach((f) => { const r = v[f](); assert.ok(r && r.ok === false && r.code === 'NOT_BUILT', n + '.' + f + ' answers NOT_BUILT'); });
        } else assert.ok(stubs.indexOf(n) === -1, n + ' built (' + N.lane + '): not listed');
      });
      const X = W.WTS_wellperf_ext && W.WTS_wellperf_ext.wcd;
      assert.ok(X && EXT_FNS.every((f) => typeof X[f] === 'function'), 'WTS_wellperf_ext.wcd hooks ' + EXT_FNS.join(', '));
      assert.strictEqual(stubs.indexOf('WTS_wellperf_ext.wcd') !== -1, !!X.NOT_BUILT, 'listed while a stub');
      if (X.NOT_BUILT) {
        [1, 2, 3, 4, 5, 6, 7].forEach((n) => assert.strictEqual(X.stepHtml(n), null, 'stub stepHtml(' + n + ') null'));
        assert.strictEqual(X.resHtml(), null); assert.strictEqual(X.studies(), null); assert.deepStrictEqual(J(X.csv()), []); assert.deepStrictEqual(J(X.notes()), []);
        assert.strictEqual(X.act('wcd_run'), false); assert.strictEqual(X.change({ id: 'wpv_wcd_n' }), false);
        assert.ok(!(W.WTS_methods && (W.WTS_methods.queue || []).some((e) => /^(hydr|wcd|wk)\./.test(String(e && e.key)))), 'stubs queue no methods');
      }
      // 22-units: the three categories (exact factors), appended — unitTable() first-wins keeps every older spelling
      const U = W.WTS_units, C = U.CATEGORIES;
      [['shearStress', 'lbf/100ft2', 'Pa'], ['consistency', 'lbf.s^n/100ft2', 'Pa.s^n'], ['tripSpeed', 'ft/min', 'm/min']].forEach(([k, iu, mu]) => {
        assert.ok(C[k] && C[k].imperial.unit === iu && C[k].metric.unit === mu && C[k].metric.factor === 1, k + ' category');
      });
      near(assert, C.shearStress.imperial.factor, 0.4788026, 'lbf/100 ft² → Pa (plan ×0.4788026)', 5e-8);
      assert.strictEqual(C.consistency.imperial.factor, C.shearStress.imperial.factor, 'K uses the same factor');
      assert.strictEqual(C.tripSpeed.imperial.factor, 0.3048);
      near(assert, U.convertCategory(12.8136, 'shearStress', 'imperial', 'metric'), 12.8136 * 0.47880259, 'τy in Pa', 1e-6);
      near(assert, U.convertCategory(90, 'tripSpeed', 'imperial', 'metric'), 27.432, 'trip speed m/min', 1e-9);
      const tbl = U.unitTable(), sp = (k) => tbl.find((r) => r.spelling === k);
      assert.ok(sp('psi').cat === 'pressure' && sp('kpa').cat === 'pressure', 'older spellings keep their category');
      assert.ok(sp('ft/min').cat === 'tripSpeed' && sp('pa').cat === 'shearStress', 'new spellings');
      // 29-multiwell: the fluid list is project-wide
      assert.ok(W.WTS_wells && W.WTS_wells._isWellKey('wts_wellperf_model') && !W.WTS_wells._isWellKey(F.STORAGE.rheoFluids), 'wts_rheo_fluids is a job key (JOB_KEYS)');
      // shipped engines the lanes call at run time (W53-C2, C8, C9, §5.3.2)
      const SN = W.WTS_wp_sens; ['thp', 'pr', 'gor', 'cgr', 'wc', 'skin', 'kh'].forEach((k) => assert.ok(SN.VARS[k] && typeof SN.VARS[k].apply === 'function' && typeof SN.VARS[k].base === 'function', 'WTS_wp_sens.VARS.' + k));
      const st = W.WTS_gaspvt_state(0.65, 500, 120, 0, 0, 0); assert.ok(st && st.c > 1000 && st.c < 1600, 'W53-C2 speed of sound ' + (st && st.c) + ' ft/s');
      assert.ok(W.PRiSM_runAsync && W.PRiSM_runAsync.KINDS.indexOf('study') !== -1, 'W53-C8 kind study');
      const S = require('./_wellperf-shapes.js'), M = J(S.FIX.oilWell); SN.VARS.thp.apply(M, 15); M.surface.flowline = []; M.system.node = 'bottom';
      const R = W.WTS_wp_system.solve(app.toWin(M));
      assert.ok(R.ok && R.op && R.traverse && Array.isArray(R.traverse.profile), 'clone solves at 15 psig');
      const top = R.traverse.profile.find((r) => r.md === 0);
      assert.ok(top && ['p', 't', 'vm', 'vsg'].every((k) => typeof top[k] === 'number'), 'W53-C9 the top traverse row carries p, t, vm, vsg');
      near(assert, top.p - 14.696, 15, 'top p = THP + 14.696 psia', 1e-9);
      assert.ok(R.surface && typeof R.surface.thp_psig === 'number' && typeof R.surface.tht === 'number', 'surface THP / THT');
    },
  },
  {
    name: 'X53-5 W0-C3 exit floor: the ladder rule finds a floor ≤ 100 psig on both fixture wells; perturbed samples lost at the floor recover within the climb',
    wp: WP,
    run(app, assert) {
      const W = app.win, SN = W.WTS_wp_sens, SY = W.WTS_wp_system, S = require('./_wellperf-shapes.js'), E = F.EXIT_FLOOR;
      ['oilWell', 'gasWell'].forEach((k) => {
        const r = exitFloor(app, SN, SY, S.FIX[k]);
        assert.ok(r.floor != null && r.floor <= 100, k + ': floor ' + r.floor + ' psig (measured at Wave 0: ' + E.measured[k].floor_psig + ')');
        assert.ok(r.solves <= E.maxSolves, k + ': ≤ ' + E.maxSolves + ' solves');
        assert.ok(r.q > 0, k + ': rate at the floor');
      });
      assert.strictEqual(E.code, 'WCD_EXIT_FLOOR');
      // the sample rule: perturbed clones at the oil well's base floor that lose their stable root recover within sampleMaxClimb ladder values
      const M0 = S.FIX.oilWell, fl = exitFloor(app, SN, SY, M0).floor, L = E.ladder_psig, rng = W.PRiSM_rng(7), b = (k) => SN.VARS[k].base(M0);
      let lost = 0, recovered = 0;
      for (let i = 0; i < 16; i++) {
        const M = J(M0), f = () => 0.8 + 0.4 * rng();
        SN.VARS.pr.apply(M, b('pr') * (0.9 + 0.2 * rng())); SN.VARS.gor.apply(M, b('gor') * f()); SN.VARS.wc.apply(M, Math.min(95, b('wc') * f()));
        M.surface.flowline = []; M.system.node = 'bottom';
        const at = (t) => { SN.VARS.thp.apply(M, t); const R = SY.solve(app.toWin(M)); return !!(R && R.ok && R.op && R.op.stable !== false); };
        if (at(fl)) continue;
        lost++;
        if (L.filter((t) => t > fl).slice(0, E.sampleMaxClimb).some(at)) recovered++;
      }
      assert.strictEqual(recovered, lost, 'every sample lost at the floor (' + lost + ' of 16) recovers within ' + E.sampleMaxClimb + ' ladder values');
    },
  },
  {
    name: 'X53-6 W0-C1 ids: only wpv_* controls reach an extension change(); data-no-persist keeps them out of wts_page_wellperf so the render re-fill wins',
    wp: WP,
    opts: { sourceOverrides: { '49-calc-zzprobe53.js': "(function(){var G=window;var X=G.WTS_wellperf_ext=G.WTS_wellperf_ext||{};G.__hits=[];G.__val='B0';" +
      "X.zzprobe53={stepHtml:function(n){return n===5?'<div class=\"card\" id=\"zz53a\"><input id=\"wpw_probe\" type=\"text\" value=\"'+G.__val+'\"><input id=\"wpv_wcd_probe\" type=\"text\" value=\"'+G.__val+'\"></div>'+" +
      "'<div class=\"card\" id=\"zz53b\" data-no-persist><input id=\"wpv_wcd_probe2\" type=\"text\" value=\"'+G.__val+'\"></div>':null;}," +
      "change:function(el){if(/probe/.test(el.id)){G.__hits.push(el.id);return true;}return false;}};})();" } },
    run(app, assert) {
      const W = app.win, open = () => { app.hook.nav('home'); app.flush(10); app.hook.nav('wellperf'); app.flush(60); };
      const ids = ['wpw_probe', 'wpv_wcd_probe', 'wpv_wcd_probe2'];
      open();
      ids.forEach((id) => { const e = app.el(id); assert.ok(e, id + ' rendered on step ⑤'); e.value = 'A1'; app.fire(e, 'change'); app.flush(10); });
      assert.deepStrictEqual(J(W.__hits), ['wpv_wcd_probe', 'wpv_wcd_probe2'], 'a wpw_ control never reaches change() (the page routes wpv_ only)');
      W.WTS_pageAutosave.flush(); app.flush(1200);
      const rec = app.storage.getItem('wts_page_wellperf') || '';
      assert.ok(rec.indexOf('"wpv_wcd_probe"') !== -1 && rec.indexOf('"wpv_wcd_probe2"') === -1, 'the generic autosave stores wpv_ controls unless the card carries data-no-persist');
      W.__val = 'B1'; W.__hits.length = 0; open();   // the model changed under the page (another well / a project): the render shows B1
      assert.strictEqual(app.el('wpv_wcd_probe2').value, 'B1', 'data-no-persist: the render re-fill (M.wcd) wins');
      assert.strictEqual(app.el('wpv_wcd_probe').value, 'A1', 'persisted: the restore puts the stale value back (why the WCD card needs data-no-persist)');
      assert.strictEqual(W.__hits.length, 0, 'the restore fires no change() into the extension');
    },
  },
];
