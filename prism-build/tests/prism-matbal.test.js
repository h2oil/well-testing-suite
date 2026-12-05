// Release 5.0 lane L3 — PRiSM material balance (docs/V5-PLAN.md §3.3, §4.3; frozen fixture tests/_v5-l3-shapes.js MB_CASES).
//
//   MB1  L3-MB-F (F = 3,399.7096 Mrb, Eo = 0.0068) and L3-MB-EFW (lumped 7.657e-6 1/psi → N at the last point 288.453 MMSTB); verified:false,
//        the provisional label; L3-MB-N stays expected:null (cw / cf / Swi and the regression form not sourced, O11) — not asserted
//   MB2  a saturated row with a gas cap, hand-calculated (F, Eo, Eg, Efw, Et, N, drive indices summing to 1); Campbell flat / rising
//   MB3  L3-MB-PZ: G = 10 Bscf, intercept = p_i/z_i (exact) and the fixture's printed 3,529.4118 at its printed precision (record §10.3)
//   MB4  overpressured correction recovers G on data built with it; the plain p/z line overstates G on the same data; Cole diagnostic
//   MB5  W_D(t_D) (Stehfest on the Laplace solution) against the Edwardson et al. (1962) polynomial (recalled) and the bounded limit
//        (reD² − 1)/2; van Everdingen-Hurst We by hand superposition
//   MB6  Fetkovich one step by hand; Carter-Tracy close to van Everdingen-Hurst on a smooth history; alternatives listed; NO_TIME
//   MB7  oil + aquifer on exact synthetic data: F/Et = N + s·We/Et → N = 50 MMSTB, s = 1; the other aquifer models are listed beside it
//   MB8  identity with the Well Performance tank (WTS_wp_forecast.tank on FIX.oilWell, below the bubble point): same F and Et, N recovered
//   MB9  PVT fill from 16-pvt (Standing Rs / Bo, DAK z, Bg) = PRiSM_pvt_correlations; provenance warning
//   MB10 Tools entry + Tab-2 panel (fixture REGISTRATION), two mounts never cross-update, render writes nothing / no timer,
//        Keep → PRiSM_state.matbal → the report section; parse() of a pasted table; method entries queued
'use strict';

const F = require('./_v5-l3-shapes.js');
const S = require('./_wellperf-shapes');

const WP = 'V5-L3';
const plain = (x) => JSON.parse(JSON.stringify(x));
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const rel = (a, b, tol) => Math.abs(a / b - 1) <= tol;
const CASE = (id) => F.MB_CASES.filter((c) => c.id === id)[0];
const PROV = 'provisional — not verified against a published example';
function storageSnapshot(app) {
  const o = app.storage.__snapshot();
  return JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
}
// Edwardson, Girner, Parkison, Williams & Matthews (1962) polynomial for the infinite radial aquifer W_D (recalled; 0.01 < t_D < 200)
function wdEdwardson(t) {
  const s = Math.sqrt(t);
  return (1.12838 * s + 1.19328 * t + 0.269872 * t * s + 0.00855294 * t * t) / (1 + 0.616599 * s + 0.0413008 * t);
}

module.exports = [
  {
    name: 'MB1 L3-MB-F / L3-MB-EFW: F = Np·Bo + Wp·Bw = 3,399.7096 Mrb, Eo = 0.0068; lumped 7.657e-6 → N(last point) = 288.453 MMSTB; provisional',
    wp: WP,
    run(app, assert) {
      const M = app.win.PRiSM_matbal, c = CASE('L3-MB-F'), e = CASE('L3-MB-EFW');
      const r = M.oil(app.toWin({ pi_psia: c.input.pi_psia, Boi: c.input.Boi, rows: [c.input.row] }));
      assert.ok(r.ok, JSON.stringify(plain(r.errors)));
      assert.ok(near(r.rows[0].F_mstb, c.expected.F_mstb, c.tol), 'F ' + r.rows[0].F_mstb);
      assert.ok(near(r.rows[0].Eo, c.expected.Eo, c.tol), 'Eo ' + r.rows[0].Eo);
      assert.strictEqual(r.verified, false);
      assert.ok(r.label.indexOf(PROV) !== -1 && /not booked reserves/.test(r.label), 'label');
      // Efw from the published Eo + Efw: choose cw / cf / Swi with the lumped (cw·Swi + cf)/(1 − Swi) = Efw/(Boi·Δp)
      const Efw = e.input.EoPlusEfw - e.input.Eo;
      assert.ok(near(Efw, e.expected.Efw, e.tol.Efw), 'Efw');
      const lump = Efw / (e.input.Boi * e.input.dp);
      assert.ok(near(lump, e.expected.lumped_per_psi, e.tol.lumped_per_psi), 'lumped ' + lump);
      const Swi = 0.2, cw = 3e-6, cf = lump * (1 - Swi) - cw * Swi;
      const r2 = M.oil(app.toWin({ pi_psia: 3685, Boi: 1.3102, cw, cf, Swi, rows: [c.input.row] }));
      assert.ok(near(r2.rows[0].Efw, Efw, 1e-12) && near(r2.lumped_per_psi, lump, 1e-15), 'Efw through the engine');
      assert.ok(near(r2.fit.N_mmstb, e.expected.N_lastPoint_mmstb, e.tol.N_lastPoint_mmstb), 'N at the last point ' + r2.fit.N_mmstb);
      assert.strictEqual(r2.fit.form, 'F_vs_Et_origin');
      const n = CASE('L3-MB-N');
      assert.strictEqual(n.expected, null, 'L3-MB-N is not reproduced (expected:null, O11): N = 257 MMSTB is not asserted');
      assert.ok(!M.oil(app.toWin({ pi_psia: 3685, rows: [c.input.row] })).ok, 'Boi needed');
      assert.ok(!M.oil(app.toWin({ pi_psia: 3000, Boi: 1.3, rows: [{ p_psia: 3100, Np_mstb: 1, Bo: 1.3 }] })).ok, 'p above pi refused');
      const g0 = M.oil(app.toWin({ pi_psia: 3000, Boi: 1.3, rows: [{ p_psia: 2900, Np_mstb: 10, Gp_mmscf: 5, Bo: 1.31, Bg: 1 }] }));
      assert.ok(!g0.ok && /Rs or Rsi/.test(g0.errors.join(' ')), 'Gp without Rs / Rsi refused (no silent Rs = 0)');
    },
  },
  {
    name: 'MB2 saturated row with a gas cap by hand: F 1,960.2 Mrb, Eo 0.05, Eg 0.35, Efw 0.00532, N 15.6415 MMSTB, drive indices sum 1; Campbell',
    wp: WP,
    run(app, assert) {
      const M = app.win.PRiSM_matbal;
      const inp = { pi_psia: 3000, Boi: 1.40, Rsi: 700, Bgi: 0.80, m: 0.2, cw: 3e-6, cf: 4e-6, Swi: 0.25,
        rows: [{ p_psia: 2500, Np_mstb: 1000, Gp_mmscf: 1200, Wp_mstb: 10, Bo: 1.35, Rs: 600, Bg: 1.0, Bw: 1.02 }] };
      const r = M.oil(app.toWin(inp));
      assert.ok(r.ok, JSON.stringify(plain(r.errors)));
      const x = r.rows[0];
      // hand: F = 1000·1.35 + (1,200,000 − 1000·600)·1.0/1000 + 10·1.02 = 1,960.2
      assert.ok(near(x.F_mstb, 1960.2, 1e-9), 'F ' + x.F_mstb);
      assert.ok(near(x.Eo, -0.05 + 0.1, 1e-12), 'Eo ' + x.Eo);
      assert.ok(near(x.Eg, 1.40 * (1.0 / 0.8 - 1), 1e-12), 'Eg ' + x.Eg);
      const Efw = 1.2 * 1.40 * ((3e-6 * 0.25 + 4e-6) / 0.75) * 500;
      assert.ok(near(x.Efw, Efw, 1e-15) && near(Efw, 0.00532, 1e-12), 'Efw ' + x.Efw);
      const Et = 0.05 + 0.2 * 0.35 + Efw;
      assert.ok(near(r.fit.N_mmstb, 1960.2 / Et / 1000, 1e-12) && near(r.fit.N_mmstb, 15.6415, 1e-4), 'N ' + r.fit.N_mmstb);
      const d = r.driveIndices;
      assert.ok(near(d.sum, 1, 1e-12) && near(d.depletion, 0.05 / Et, 1e-12) && near(d.gasCap, 0.07 / Et, 1e-12), 'drive indices ' + JSON.stringify(plain(d)));
      // refusals: below the bubble point without Gp; gas cap without Bgi
      assert.ok(!M.oil(app.toWin(Object.assign({}, inp, { rows: [Object.assign({}, inp.rows[0], { Gp_mmscf: null })] }))).ok, 'Gp needed below p_b');
      assert.ok(!M.oil(app.toWin(Object.assign({}, inp, { Bgi: null }))).ok, 'Bgi needed with m > 0');
      // Campbell: exact volumetric data → flat; the same with an extra influx → rising
      const N = 20000, Boi = 1.3, co = 1e-5;
      const mk = (we) => [3900, 3700, 3500, 3300].map((p, i) => {
        const Bo = Boi * (1 + co * (4000 - p)), Et2 = Bo - Boi, Fv = N * Et2 + (we ? we * (i + 1) * (i + 1) : 0);
        return { p_psia: p, Np_mstb: Fv / Bo, Bo };
      });
      const flat = M.oil(app.toWin({ pi_psia: 4000, Boi, rows: mk(0) }));
      assert.ok(flat.campbell.trend === 'flat' && near(flat.fit.N_mmstb, 20, 1e-9) && near(flat.fit.r2, 1, 1e-12), 'flat, N 20: ' + flat.fit.N_mmstb);
      const up = M.oil(app.toWin({ pi_psia: 4000, Boi, rows: mk(150) }));   // an influx growing faster than Et
      assert.strictEqual(up.campbell.trend, 'rising', 'influx → rising');
      assert.ok(up.fitFree && typeof up.fitFree.intercept === 'number', 'free-intercept line reported');
    },
  },
  {
    name: 'MB3 L3-MB-PZ: G = 10 Bscf; intercept = p_i/z_i exactly, and the fixture\'s 3,529.4118 at its printed precision (deviation recorded)',
    wp: WP,
    run(app, assert) {
      const M = app.win.PRiSM_matbal, c = CASE('L3-MB-PZ');
      const piz = c.input.pi_psia / c.input.zi, G = c.input.G_bscf * 1000;
      const rows = [0, 2500, 5000].map((gp) => { const y = piz * (1 - gp / G); return { p_psia: y * c.input.zi, Gp_mmscf: gp, z: c.input.zi }; });
      const r = M.gas(app.toWin({ pi_psia: c.input.pi_psia, rows }));
      assert.ok(r.ok, JSON.stringify(plain(r.errors)));
      assert.strictEqual(r.fit.form, 'p_over_z');
      assert.ok(near(r.fit.G_bscf, c.expected.G_bscf, c.tol), 'G ' + r.fit.G_bscf);
      assert.ok(near(r.fit.intercept, 3000 / 0.85, 1e-6), 'intercept = p_i/z_i = 3529.411765 ' + r.fit.intercept);
      // the fixture prints 3529.4118 with tol 1e-6; 3000/0.85 = 3529.411765 differs from it by 3.5e-5 (a rounding of the printed value):
      // compared at the printed precision (5e-5); recorded in docs/V5-PLAN.md §10.3 for the lead
      assert.ok(near(r.fit.intercept, c.expected.intercept_psia, 5e-5), 'printed precision');
      assert.strictEqual(r.verified, false);
      // z_i only: the initial point is added
      const r2 = M.gas(app.toWin({ pi_psia: 3000, zi: 0.85, rows: rows.slice(1) }));
      assert.ok(r2.fit.initialPointAdded && near(r2.fit.G_bscf, 10, 1e-9), 'initial point added');
      assert.ok(!M.gas(app.toWin({ pi_psia: 3000, rows: [{ p_psia: 2000, Gp_mmscf: 1, z: 0.9 }] })).ok, 'one point refused');
    },
  },
  {
    name: 'MB4 overpressured p/z·(1 − ce·Δp) recovers G = 50 Bscf on data built with it; the plain line overstates G; Cole rising / falling',
    wp: WP,
    run(app, assert) {
      const M = app.win.PRiSM_matbal;
      const pi = 6000, cw = 3e-6, cf = 1e-5, Swi = 0.2, ce = (cw * Swi + cf) / (1 - Swi), G = 50000;
      const rows = [6000, 5400, 4800, 4200].map((p) => { const y = p * (1 - ce * (pi - p)); return { p_psia: p, Gp_mmscf: G * (1 - y / pi), z: 1 }; });
      const r = M.gas(app.toWin({ pi_psia: pi, overpressured: true, cw, cf, Swi, rows }));
      assert.ok(r.ok && near(r.fit.G_bscf, 50, 1e-9) && near(r.fit.ce_per_psi, ce, 1e-18), 'G ' + r.fit.G_bscf);
      assert.ok(r.warnings.some((x) => x.code === 'OVERPRESSURED'), 'option named');
      const p = M.gas(app.toWin({ pi_psia: pi, rows }));
      assert.ok(p.fit.G_bscf > 50, 'plain p/z overstates G on overpressured data: ' + p.fit.G_bscf);
      // Cole: with T the rows get Bg = 5.035·z·T/p; F/Eg = G·(1 + p·ce) here, so strongly overpressured data read "falling"
      // (ce 7.6e-5 1/psi: F/Eg falls ≈ 9 % over the rows, beyond the ASSUMED 5 % flat band)
      const ce2 = (cw * Swi + 6e-5) / (1 - Swi);
      const rows2 = [6000, 5400, 4800, 4200].map((p) => { const y = p * (1 - ce2 * (pi - p)); return { p_psia: p, Gp_mmscf: G * (1 - y / pi), z: 1 }; });
      const c = M.gas(app.toWin({ pi_psia: pi, T_F: 200, rows: rows2 }));
      assert.ok(c.cole && c.cole.trend === 'falling', 'Cole falling: ' + (c.cole && c.cole.trend));
      const piz = 3000 / 0.85, vol = [0, 2000, 4000, 6000].map((gp) => ({ p_psia: piz * (1 - gp / 10000) * 0.85, Gp_mmscf: gp, z: 0.85 }));
      const cv = M.gas(app.toWin({ pi_psia: 3000, T_F: 200, rows: vol }));
      assert.ok(cv.cole && cv.cole.trend === 'flat', 'volumetric → flat');
    },
  },
  {
    name: 'MB5 W_D(t_D) = the Edwardson (1962) polynomial within 0.1 % (0.1 … 100), bounded limit (reD² − 1)/2; van Everdingen-Hurst We by hand',
    wp: WP,
    run(app, assert) {
      const M = app.win.PRiSM_matbal, K = M.kernels();
      assert.ok(K, 'Stehfest + Bessel kernels reached');
      [0.1, 1, 10, 50, 100].forEach((t) => assert.ok(rel(K.WD(t), wdEdwardson(t), 1e-3), 'W_D(' + t + ') ' + K.WD(t) + ' vs ' + wdEdwardson(t)));
      assert.ok(rel(K.WD(1000, 5), 12, 1e-5), 'bounded reD 5 → 12');
      assert.ok(rel(K.PD(1000), 0.5 * (Math.log(1000) + 0.80907), 2e-3), 'p_D large-time log form');
      assert.ok(rel(K.PDd(1000), 1 / 2000, 2e-2), "p_D' → 1/(2 t_D)");
      const aq = { model: 'veh', k_md: 100, phi: 0.2, mu_cp: 0.5, ct: 1e-5, h_ft: 50, ro_ft: 2000 };
      const U = 2 * Math.PI / 5.614583 * 0.2 * 1e-5 * 50 * 2000 * 2000, tdc = 0.0002637 * 24 * 100 / (0.2 * 0.5 * 1e-5 * 2000 * 2000);
      const pi = 3000, rows = [{ t_days: 100, p_psia: 2900 }, { t_days: 200, p_psia: 2850 }];
      const r = M.aquifer(app.toWin({ pi_psia: pi, rows, aquifer: aq }));
      assert.ok(r.ok && r.model === 'veh', JSON.stringify(plain(r.errors)));
      // hand superposition: Δp0 = (3000 − 2900)/2 = 50 at t 0; Δp1 = (3000 − 2850)/2 = 75 at t 100
      const we1 = U * 50 * K.WD(tdc * 100) / 1000, we2 = U * (50 * K.WD(tdc * 200) + 75 * K.WD(tdc * 100)) / 1000;
      assert.ok(rel(r.rows[0].We_mstb, we1, 1e-12) && rel(r.rows[1].We_mstb, we2, 1e-12), 'We ' + r.rows.map((x) => x.We_mstb));
      assert.ok(rel(r.rows[0].We_mstb, U * 50 * wdEdwardson(tdc * 100) / 1000, 2e-3), 'independent W_D at t_D ' + (tdc * 100).toFixed(2));
      assert.ok(near(r.params.U_rb_psi, U, 1e-9), 'U = 1.119·φ·ct·h·r_o²·f');
      assert.strictEqual(r.verified, false);
    },
  },
  {
    name: 'MB6 Fetkovich one step by hand (75.198 Mrb); Carter-Tracy within 5 % of van Everdingen-Hurst on a smooth history; alternatives; NO_TIME',
    wp: WP,
    run(app, assert) {
      const M = app.win.PRiSM_matbal;
      const f = M.aquifer(app.toWin({ pi_psia: 3000, rows: [{ t_days: 100, p_psia: 2900 }], aquifer: { model: 'fetkovich', Wei_mrb: 10000, J: 20 } }));
      const hand = (1e7 / 3000) * (3000 - 2950) * (1 - Math.exp(-20 * 3000 * 100 / 1e7)) / 1000;
      assert.ok(f.ok && rel(f.rows[0].We_mstb, hand, 1e-12) && near(hand, 75.198, 1e-3), 'Fetkovich ' + f.rows[0].We_mstb + ' vs ' + hand);
      const aq = { k_md: 100, phi: 0.2, mu_cp: 0.5, ct: 1e-5, h_ft: 50, ro_ft: 2000, re_ft: 20000 };
      const rows = []; for (let i = 1; i <= 10; i++) rows.push({ t_days: 60 * i, p_psia: 3000 - 20 * i });
      const inf = Object.assign({}, aq); delete inf.re_ft;   // both infinite for the comparison (Carter-Tracy uses the infinite p_D)
      const v0 = M.aquifer(app.toWin({ pi_psia: 3000, rows, aquifer: Object.assign({ model: 'veh' }, inf) }));
      const ct = M.aquifer(app.toWin({ pi_psia: 3000, rows, aquifer: Object.assign({ model: 'carterTracy' }, inf) }));
      const v = M.aquifer(app.toWin({ pi_psia: 3000, rows, aquifer: Object.assign({ model: 'veh' }, aq) }));
      assert.ok(v.ok && v0.ok && ct.ok, 'all run');
      const a = v0.rows[9].We_mstb, b = ct.rows[9].We_mstb;
      assert.ok(Math.abs(b / a - 1) < 0.05, 'Carter-Tracy ' + b + ' vs van Everdingen-Hurst ' + a);
      assert.strictEqual(JSON.stringify(v.alternatives.map((x) => x.model).sort()), JSON.stringify(['carterTracy', 'fetkovich']), 'alternatives listed');
      assert.ok(v.warnings.some((x) => x.code === 'NON_UNIQUE'), 'non-uniqueness stated');
      const nt = M.aquifer(app.toWin({ pi_psia: 3000, rows: [{ p_psia: 2900 }], aquifer: Object.assign({ model: 'veh' }, aq) }));
      assert.ok(!nt.ok && nt.code === 'NO_TIME', 'time needed');
      assert.ok(!M.aquifer(app.toWin({ pi_psia: 3000, rows: [{ t_days: 1, p_psia: 2900 }], aquifer: { model: 'fetkovich' } })).ok, 'Fetkovich needs W_ei and J or the geometry');
    },
  },
  {
    name: 'MB7 oil + aquifer on exact synthetic data: F/Et = N + s·We/Et → N = 50 MMSTB, s = 1; the other aquifer models listed beside it',
    wp: WP,
    run(app, assert) {
      const M = app.win.PRiSM_matbal;
      const aq = { model: 'veh', k_md: 100, phi: 0.2, mu_cp: 0.5, ct: 1e-5, h_ft: 50, ro_ft: 2000, re_ft: 20000 };
      const pi = 4000, Boi = 1.3, co = 1e-5, N = 50000;
      const base = []; for (let i = 1; i <= 8; i++) base.push({ t_days: 90 * i, p_psia: pi - 40 * i });
      const we = M.aquifer(app.toWin({ pi_psia: pi, rows: base, aquifer: aq })).rows.map((x) => x.We_mstb);
      const rows = base.map((r, i) => { const Bo = Boi * (1 + co * (pi - r.p_psia)), Fv = N * (Bo - Boi) + we[i]; return Object.assign({ Np_mstb: Fv / Bo, Bo }, r); });
      const r = M.oil(app.toWin({ pi_psia: pi, Boi, rows, aquifer: aq }));
      assert.ok(r.ok, JSON.stringify(plain(r.errors)));
      assert.strictEqual(r.fit.form, 'F_over_Et_vs_We_over_Et');
      assert.ok(near(r.fit.N_mmstb, 50, 1e-6) && near(r.fit.slope, 1, 1e-9), 'N ' + r.fit.N_mmstb + ', s ' + r.fit.slope);
      assert.ok(r.aquifers.length === 3 && r.aquifers[0].chosen && r.aquifers[0].model === 'veh', 'three models side by side');
      assert.ok(r.aquifers.slice(1).every((a) => typeof a.N_mmstb === 'number'), 'alternatives fitted');
      assert.ok(near(r.driveIndices.sum, 1, 1e-6) && r.driveIndices.water > 0, 'drive indices incl. water');
      assert.strictEqual(r.campbell.trend, 'rising', 'Campbell sees the influx');
      // the same table led by the initial row (t = 0, p = p_i, Np = 0): We stays aligned to the rows, same N and s
      const r0 = M.oil(app.toWin({ pi_psia: pi, Boi, rows: [{ t_days: 0, p_psia: pi, Np_mstb: 0, Bo: Boi }].concat(rows), aquifer: aq }));
      assert.ok(r0.ok && near(r0.fit.N_mmstb, 50, 1e-6) && near(r0.fit.slope, 1, 1e-9), 'with the initial row: N ' + r0.fit.N_mmstb + ', s ' + r0.fit.slope);
      assert.ok(r0.rows[0].We_mstb === 0 && near(r0.rows[1].We_mstb, we[0], 1e-12), 'We aligned (0 at t = 0)');
      const a0 = M.aquifer(app.toWin({ pi_psia: pi, rows: [{ t_days: 0, p_psia: pi }].concat(base), aquifer: aq }));
      assert.ok(a0.rows.length === base.length + 1 && a0.alternatives.every((x) => x.We_mstb.length === base.length + 1), 'aquifer() aligned to the input rows');
      // gas with an aquifer, table led by the initial row: F/Eg = G + s·We/Eg → G = 10 Bscf, s = 1
      const T = 200, Gm = 10000, z = 0.9, Bgi = 5.035 * z * (T + 459.67) / pi;
      const grow = [{ t_days: 0, p_psia: pi, Gp_mmscf: 0, z }].concat(base.map((b, i) => {
        const Bg = 5.035 * z * (T + 459.67) / b.p_psia; return { t_days: b.t_days, p_psia: b.p_psia, z, Gp_mmscf: (Gm * (Bg - Bgi) + we[i]) / Bg };
      }));
      const gr = M.gas(app.toWin({ pi_psia: pi, T_F: T, rows: grow, aquifer: aq }));
      assert.ok(gr.ok && gr.aquifers && near(gr.aquifers[0].G_bscf, 10, 1e-6) && near(gr.aquifers[0].slope, 1, 1e-9), 'gas + aquifer: ' + JSON.stringify(plain(gr.aquifers)));
    },
  },
  {
    name: 'MB8 identity with the Well Performance tank (WTS_wp_forecast.tank, FIX.oilWell) below the bubble point: same F and Et; N = 20 MMSTB recovered',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.PRiSM_matbal, FC = W.WTS_wp_forecast;
      const T = FC.tank(S.FIX.oilWell, { N_MMstb: 20, m: 0, swi: 0.25, cw: 3e-6, cf: 5e-6 });
      assert.ok(T.ok && T.kind === 'oil', 'tank');
      const ps = [T.pb + 300, T.pb - 200, T.pb - 600, T.pb - 1000];
      const rows = [], tankF = [], tankEt = [];
      ps.forEach((p, i) => {
        const t = T.at(p, 0, 0, 0);
        const Np = 200000 * (i + 1), Wp = 5000 * i, bw = isFinite(t.bw) ? t.bw : 1;
        // choose Gp so that F = N·Et exactly (rb, STB, scf; Bg in rb/scf in the tank)
        const Gp = (T.N * t.Et - Np * t.bo - Wp * bw) / t.bg + Np * t.rs;
        const a = T.at(p, Np, Gp, Wp);
        tankF.push(a.F); tankEt.push(a.Et);
        rows.push({ p_psia: p, Np_mstb: Np / 1000, Gp_mmscf: Gp / 1e6, Wp_mstb: Wp / 1000, Bo: t.bo, Rs: t.rs, Bg: t.bg * 1000, Bw: bw });
      });
      const r = M.oil(app.toWin({ pi_psia: T.pi, Boi: T.Boi, Rsi: T.Rsi, Bgi: T.Bgi * 1000, m: 0, Swi: 0.25, cw: 3e-6, cf: 5e-6, rows }));
      assert.ok(r.ok, JSON.stringify(plain(r.errors)));
      r.rows.forEach((x, i) => {
        assert.ok(rel(x.F_mstb * 1000, tankF[i], 1e-10), 'F row ' + i + ': ' + x.F_mstb * 1000 + ' vs ' + tankF[i]);
        assert.ok(rel(x.Et, tankEt[i], 1e-10), 'Et row ' + i);
      });
      assert.ok(rel(r.fit.N_mmstb, 20, 1e-9) && near(r.fit.r2, 1, 1e-9), 'N ' + r.fit.N_mmstb);
    },
  },
  {
    name: 'MB9 PVT fill from 16-pvt (Standing Rs / Bo, DAK z, Bg) = PRiSM_pvt_correlations; provenance warning',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.PRiSM_matbal, L = W.PRiSM_pvt_correlations;
      const pvt = { api: 35, sgg: 0.7, T_F: 180, pb: 2500 };
      const r = M.oil(app.toWin({ pi_psia: 3000, Boi: 1.35, Rsi: L.Rs_standing(35, 0.7, 2500, 180), pvt, rows: [{ p_psia: 2000, Np_mstb: 500, Gp_mmscf: 400 }] }));
      assert.ok(r.ok, JSON.stringify(plain(r.errors)));
      const Rs = L.Rs_standing(35, 0.7, 2000, 180), Bo = L.Bo_standing(35, 0.7, Rs, 180);
      const z = L.Z_dranchukAbouKassem((180 + 459.67) / L.Tpc_sutton(0.7), 2000 / L.Ppc_sutton(0.7)), Bg = L.Bg(2000, 180, z);
      const Fh = 500 * Bo + (400 * 1000 - 500 * Rs) * Bg / 1000;
      assert.ok(rel(r.rows[0].F_mstb, Fh, 1e-12), 'F with correlation PVT ' + r.rows[0].F_mstb + ' vs ' + Fh);
      assert.ok(r.warnings.some((x) => x.code === 'PVT_CORRELATION'), 'provenance named');
      const g = M.gas(app.toWin({ pi_psia: 3000, pvt: { sgg: 0.7, T_F: 180 }, rows: [{ p_psia: 3000, Gp_mmscf: 0 }, { p_psia: 2000, Gp_mmscf: 3000 }] }));
      assert.ok(g.ok && rel(g.rows[1].z, z, 1e-12), 'gas z from DAK');
    },
  },
  {
    name: 'MB10 Tools entry + Tab-2 panel (REGISTRATION), mounts scoped, render writes nothing / no timer; Keep → report section; parse(); method entries',
    wp: WP,
    run(app, assert) {
      const W = app.win, M = W.PRiSM_matbal;
      const e = W.PRiSM_toolCatalogueExtra.filter((t) => t.id === 'matbal')[0];
      assert.deepStrictEqual(plain(e), { id: 'matbal', fn: 'PRiSM_renderMatbalTool', group: 'Analysis', title: 'Material balance', sub: 'In-place volume check', modes: '*' }, 'REGISTRATION.tools');
      const panel = (W.PRiSM_tabPanels[2] || []).filter((p) => p && p.id === 'prism_mb')[0];
      assert.ok(panel && panel.title === 'Material balance' && panel.order === 60 && typeof panel.when === 'function', 'REGISTRATION.panel');
      assert.ok(/PRiSM_registerTabPanel\(2, \{id:'prism_mb', title:'Material balance', order:60/.test(F.REGISTRATION.panel), 'fixture text');
      // parse
      const pr = M.parse('p\tNp\tWp\tBo\n3685\t0\t0\t1.3102\n3188\t2575.33\t8\t1.317');
      assert.ok(pr.ok && pr.rows.length === 2 && pr.rows[1].Np_mstb === 2575.33 && pr.rows[1].Wp_mstb === 8, 'parse');
      assert.ok(!M.parse('Np\n1').ok, 'header needs p');
      const h1 = app.document.createElement('div'), h2 = app.document.createElement('div');
      app.document.body.appendChild(h1); app.document.body.appendChild(h2);
      const st0 = storageSnapshot(app), t0 = app.pendingTimers();
      W.PRiSM_renderMatbalTool(h1); panel.render(h2);
      assert.strictEqual(storageSnapshot(app), st0, 'render writes no storage');
      assert.strictEqual(app.pendingTimers(), t0, 'no timer');
      const run1 = h1.querySelector('[data-mb-act="run"]');
      app.click(run1);
      assert.ok(/N = /.test(h1.querySelector('[data-mb="res"]').textContent), 'mount 1 result');
      assert.ok(!/N = /.test(h2.querySelector('[data-mb="res"]').textContent), 'mount 2 untouched');
      assert.strictEqual(storageSnapshot(app), st0, 'Run writes nothing');
      app.click(h1.querySelector('[data-mb-act="keep"]'));
      assert.ok(W.PRiSM_state.matbal && W.PRiSM_state.matbal.result.ok, 'kept');
      const snap = W.PRiSM_saveState();
      assert.ok(snap && snap.matbal && snap.matbal.v === 1, 'saved through STATE_FIELDS');
      app.seedSample();
      const m = W.PRiSM_reportData();
      const s = (m.extra || []).filter((x) => x.id === 'matbal')[0];
      assert.ok(s && s.title === 'Material balance' && s.blocks.some((b) => b.kind === 'notes' && b.items.join(' ').indexOf(PROV) !== -1), 'report section with the label');
      const keys = (W.WTS_methods.queue || []).map((x) => x.key);
      ['prism.matbal.oil', 'prism.matbal.gaspz', 'prism.matbal.overpressured', 'prism.matbal.aquifer.fetkovich', 'prism.matbal.aquifer.veh', 'prism.matbal.aquifer.cartertracy']
        .forEach((k) => assert.ok(keys.indexOf(k) !== -1 || (typeof W.WTS_methods.list === 'function' && !W.WTS_methods.NOT_BUILT), 'method entry ' + k));
      assert.ok((W.__V5_STUBS || []).indexOf('PRiSM_matbal') === -1, 'no longer a stub');
      // reachable through the Tools drawer (new group "Analysis")
      app.openPRiSM();
      W.PRiSM_openTools('matbal');
      const dr = app.el('prism_tools_drawer');
      assert.ok(dr && dr.querySelector('[data-mb-mount]') && dr.querySelector('[data-mb-act="run"]'), 'drawer mounts the tool');
      if (typeof W.PRiSM_closeTools === 'function') W.PRiSM_closeTools();
    },
  },
];
