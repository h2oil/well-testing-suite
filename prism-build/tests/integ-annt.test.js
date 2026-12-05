// Release 5.2 lane 5.2/L2 — annulus temperatures (docs/V5X-PLAN.md §5.2.5, §5.2.7 I4, §5.2.8; fixture tests/_v5x-52-shapes.js A52-NET).
//
//   ANT1 A52-NET through the pure network (one depth): t_D, f(t_D), the five resistances, ΣR, q′, the wall temperatures, T_A, U_to and
//        U_to in Metric through the category heatTransferCoef (never heatTransfer)
//   ANT2 A52-NET through annulusTemps on the fixture well (radii from the strings, k_e / α / t / d_wb from M.well.heat, the defaults
//        k 26 / 0.36 / 0.5): the same R and U_to at every depth; q′ = (T_f − T_ei)/ΣR from the step's tubing profile
//   ANT3 consistency with the relaxation model: with the network U equal to the relax U (k_ann chosen), the network heat loss per ft
//        equals w·c_p·(T_f − T_ei)/A of WTS_wp_well.relax; as the annulus R → 0 the network U tends to the walls + cement value
//   ANT4 profiles: a producing step → annulus A warmer than the geotherm and monotone with depth; static → the geotherm; a cold
//        injection → the tubing warms downward and annulus A is below the geotherm; CONVECTION_NOT_MODELLED
//   ANT5 completion sections: a second casing makes annulus B and two layer rows [topMd, botMd, U, ke]; the U is converted to the model's
//        basis (Ubasis 'ti'); errors never throw
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-52-shapes.js'));

const WP = 'V52L2';
const J = (o) => JSON.parse(JSON.stringify(o));
const N = F.CASES.find((c) => c.id === 'A52-NET');
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');
function seed(app) {
  app.storage.setItem('wts_wellperf_model', JSON.stringify(F.FIXTURE_RECORD));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
  return J(app.win.WTS_wp_model.read());
}
const LAYERS = (i) => [{ name: 'tubing', kind: 'wall', ri_in: 2.992 / 2, ro_in: 3.5 / 2, k: i.k_steel }, { name: 'A', kind: 'annulus', ri_in: 3.5 / 2, ro_in: 6.276 / 2, k: i.k_ann },
  { name: 'casing', kind: 'wall', ri_in: 6.276 / 2, ro_in: 7 / 2, k: i.k_steel }, { name: 'cement', kind: 'cement', ri_in: 7 / 2, ro_in: i.dwb_in / 2, k: i.k_cem }];

module.exports = [
  {
    name: 'ANT1 A52-NET through the pure network: t_D, f(t_D), R, ΣR, q′, wall temperatures, T_A, U_to (+ Metric via heatTransferCoef)',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_wp_integrity, i = N.input, e = N.expected, t = N.tol;
      const rwb = i.dwb_in / 24, tD = i.alpha * i.t_hr / (rwb * rwb), fTD = W.WTS_wellbore.flowingTempF(tD);
      near(assert, tD, e.tD, t.tD, 'tD'); near(assert, fTD, e.fTD, t.fTD, 'f(tD) (Hasan & Kabir, the registered function)');
      assert.strictEqual(typeof I.annulusTemps.network, 'function', 'annulusTemps.network');
      const n = I.annulusTemps.network({ Tf: i.Tf, Tei: i.Tei, layers: LAYERS(i), earth: { fTD, ke: i.ke } });
      assert.ok(n.ok, JSON.stringify(n.errors)); assert.strictEqual(n.verified, false);
      assert.deepStrictEqual(J([n.errors, n.warnings, n.label]), [[], [], 'provisional — not verified against a published example'], 'common result shape');
      assert.strictEqual(n.R.length, 5);
      n.R.forEach((x, j) => near(assert, x, e.R[j], t.R, 'R' + j));
      near(assert, n.Rtot, e.Rtot, t.Rtot, 'ΣR'); near(assert, n.q, e.q_Btu_hr_ft, t.q_Btu_hr_ft, 'q′');
      assert.strictEqual(n.T.length, 6); n.T.forEach((x, j) => near(assert, x, e.T[j], t.T, 'T' + j));
      near(assert, n.ann.A, e.TannA, t.TannA, 'T_A = mean of its walls'); near(assert, n.Uto, e.Uto, t.Uto, 'U_to (wellbore, earth excluded)');
      const U = W.WTS_units;
      near(assert, U.convertCategory(n.Uto, 'heatTransferCoef', 'imperial', 'metric'), e.UtoMetric_W_m2K, t.UtoMetric_W_m2K, 'U_to Metric (W/m²·K)');
      assert.notStrictEqual(U.CATEGORIES.heatTransferCoef, U.CATEGORIES.heatTransfer, 'U is never the conductance category heatTransfer');
      const bad = I.annulusTemps.network({ Tf: 250, Tei: 200, layers: [{ ri_in: 2, ro_in: 1, k: 1 }], earth: { fTD, ke: 1.4 } });
      assert.strictEqual(bad.ok, false); assert.strictEqual(bad.code, 'BAD_LAYER');
    },
  },
  {
    name: 'ANT2 A52-NET through annulusTemps on the fixture well: radii from the strings, heat inputs from the model, defaults k 26 / 0.36 / 0.5',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_wp_integrity, M = seed(app), e = N.expected, t = N.tol;
      const a = I.annulusTemps(M, { id: 'f', kind: 'flow', q: 1000 });
      assert.ok(a.ok, JSON.stringify(a.errors)); assert.strictEqual(a.verified, false); assert.strictEqual(a.label, 'provisional — not verified against a published example');
      near(assert, a.tD, e.tD, t.tD, 'tD from heat.tProd_d / alpha / dwb_in'); near(assert, a.fTD, e.fTD, t.fTD, 'f(tD)');
      [500, 5000, 9900].forEach((md) => {
        const n = a.at(md);
        n.R.forEach((x, j) => near(assert, x, e.R[j], t.R, md + ' ft R' + j));
        near(assert, n.Uto, e.Uto, t.Uto, md + ' ft U_to');
        const Tf = a.tubing.tAt(md), Te = a.earth.tAt(md);
        near(assert, n.q, (Tf - Te) / e.Rtot, 1e-2, md + ' ft q′ = (T_f − T_ei)/ΣR');
        near(assert, n.ann.A, 0.5 * (n.T[1] + n.T[2]), 1e-9, md + ' ft T_A = mean of the walls');
        near(assert, a.annuli[0].tAt(md), n.ann.A, 1e-6, md + ' ft tAt on a node');
      });
      near(assert, a.Uto, e.Uto, t.Uto, 'U_to at the report depth');
      assert.deepStrictEqual(J(a.annuli.map((x) => x.name)), ['A'], 'one annulus on the fixture well');
      near(assert, a.annuli[0].topMd, 0, 0, 'annulus A from the surface'); near(assert, a.annuli[0].botMd, 10000, 0, 'to the packer');
      // the same depth with an imposed T_f = 250 and T_ei: the fixture numbers exactly
      const at = I.annulusTemps(M, null, { Tf: { at: () => 250 }, md: 5000 });
      const n5 = at.at(5000), q = (250 - a.earth.tAt(5000)) / n5.Rtot;
      near(assert, n5.Rtot, e.Rtot, t.Rtot, 'ΣR');
      near(assert, n5.q, q, 1e-9, 'imposed T_f');
      near(assert, n5.T[0] - n5.T[1], q * n5.R[0], 1e-9, 'tubing wall drop');
    },
  },
  {
    name: 'ANT3 consistency with the relaxation model: equal U → equal heat loss; annulus R → 0 → the walls + cement U',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_wp_integrity, M = seed(app);
      const Wl = W.WTS_wp_well.build(M.well, { res: M.res }), Fl = W.WTS_wp_fluid.build(M.fluid, { T_F: M.res.T_F });
      const rx = W.WTS_wp_well.relax(Wl, Fl, 1000);
      assert.ok(rx.ok, 'relax on the fixture well');
      const a0 = I.annulusTemps(M, { id: 'f', kind: 'flow', q: 1000 }), md = 5000, n0 = a0.at(md), L = n0.radial.layers;
      // the k_ann that makes the network wellbore resistance 1/(2π r_to U) with the relax r_to and U
      const others = n0.R[0] + n0.R[2] + n0.R[3], Rt = 1 / (2 * Math.PI * rx.r_to * rx.U_to);
      const kA = Math.log(L[1].ro_in / L[1].ri_in) / (2 * Math.PI * (Rt - others));
      assert.ok(kA > 0, 'a positive annulus conductivity reaches the relax U: ' + kA);
      const m = J(M); m.integrity.annT = { k_ann: { A: kA } };
      const a = I.annulusTemps(m, { id: 'f', kind: 'flow', q: 1000 }), n = a.at(md);
      const Tf = a.tubing.tAt(md), Te = a.earth.tAt(md);
      near(assert, rx.tAt(md), Tf, 1e-9, 'the tubing profile is the relax profile');
      near(assert, n.q, rx.w * rx.cp * (Tf - Te) / rx.A, 1e-9 * Math.abs(n.q), 'network heat loss = relax heat loss per ft');
      // annulus R → 0
      const m2 = J(M); m2.integrity.annT = { k_ann: { A: 1e12 } };
      const n2 = I.annulusTemps(m2, { id: 'f', kind: 'flow', q: 1000 }).at(md);
      near(assert, n2.R[1], 0, 1e-12, 'annulus R → 0');
      near(assert, n2.Uto, 1 / (2 * Math.PI * (3.5 / 24) * others), 1e-6, 'U → 1/(2π r_to (R_tubing + R_casing + R_cement))');
      assert.ok(n2.Uto > n0.Uto, 'a better-conducting annulus raises U');
    },
  },
  {
    name: 'ANT4 profiles: producing (monotone, above the geotherm), static (= geotherm), cold injection (below the geotherm), convection warning',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity, M = seed(app);
      const a = I.annulusTemps(M, { id: 'f', kind: 'flow', q: 1000 }), A = a.annuli[0];
      assert.strictEqual(a.tempSource, 'relax');
      let prev = -Infinity;
      for (let md = 0; md <= 10000; md += 250) {
        const t = A.tAt(md);
        assert.ok(t >= prev - 1e-9, 'annulus A monotone with depth at ' + md); prev = t;
        assert.ok(t >= a.earth.tAt(md) - 1e-9 && t <= a.tubing.tAt(md) + 1e-9, 'between the geotherm and the tubing at ' + md);
      }
      assert.ok(A.tMean > A.tAt(0) && A.tMean < A.tAt(10000), 'mean inside the range');
      const s = I.annulusTemps(M, { id: 's', kind: 'shutin' });
      [0, 3000, 9000].forEach((md) => near(assert, s.annuli[0].tAt(md), s.earth.tAt(md), 1e-9, 'static = geotherm at ' + md));
      const j = I.annulusTemps(M, { id: 'i', kind: 'inject', q: 2000, tInj_F: 60 });
      assert.strictEqual(j.tempSource, 'inject');
      assert.ok(j.tubing.tAt(0) === 60 && j.tubing.tAt(5000) > 60 && j.tubing.tAt(10000) > j.tubing.tAt(5000), 'the injected fluid warms downward');
      [2000, 6000, 10000].forEach((md) => assert.ok(j.annuli[0].tAt(md) < j.earth.tAt(md), 'cold injection: annulus A below the geotherm at ' + md));
      const m = J(M); m.integrity.annT = { convection: true };
      assert.ok(I.annulusTemps(m, { id: 's', kind: 'shutin' }).warnings.some((w) => w.code === 'CONVECTION_NOT_MODELLED'), 'CONVECTION_NOT_MODELLED');
      assert.ok(!a.warnings.some((w) => w.code === 'CONVECTION_NOT_MODELLED'), 'conduction only by default, no warning');
    },
  },
  {
    name: 'ANT5 completion sections and layers: annulus B, rows [topMd, botMd, U, ke], Ubasis ti, errors never throw',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity, M = seed(app);
      const a = I.annulusTemps(M, { id: 's', kind: 'shutin' });
      assert.strictEqual(a.layers.length, 1);
      assert.deepStrictEqual(J(a.layers[0].slice(0, 2)), [0, 10000]);
      near(assert, a.layers[0][2], N.expected.Uto, N.tol.Uto, 'U on the to basis'); near(assert, a.layers[0][3], 1.4, 0, 'k_e');
      // a 9-5/8" 47 intermediate casing to 3,000 ft (ID 8.681), hole 12.25" → annulus B over 0–3,000 ft
      const m = J(M);
      m.well.strings.push({ kind: 'casing', tubKey: null, id: 8.681, od: 9.625, wall: 0.472, rough: 0.0006, topMd: 0, botMd: 3000 });
      m.well.heat = Object.assign({}, m.well.heat, { dwb_in: 12.25 });
      const b = I.annulusTemps(m, { id: 'f', kind: 'flow', q: 1000 });
      assert.ok(b.ok, JSON.stringify(b.errors));
      assert.deepStrictEqual(J(b.annuli.map((x) => x.name)), ['A', 'B']);
      near(assert, b.annuli[1].botMd, 3000, 0, 'annulus B ends at the 9-5/8" shoe');
      assert.strictEqual(b.layers.length, 2, 'two completion sections');
      assert.deepStrictEqual(J(b.layers.map((l) => [l[0], l[1]])), [[0, 3000], [3000, 10000]]);
      // hand U per section (r in inches, k defaults 26 / 0.36 / 0.5): U = 1/(2π r_to ΣR_wellbore)
      const Rl = (ri, ro, k) => Math.log(ro / ri) / (2 * Math.PI * k), rto = 3.5 / 24;
      const Rtop = Rl(1.496, 1.75, 26) + Rl(1.75, 3.138, 0.36) + Rl(3.138, 3.5, 26) + Rl(3.5, 4.3405, 0.36) + Rl(4.3405, 4.8125, 26) + Rl(4.8125, 6.125, 0.5);
      const Rbot = Rl(1.496, 1.75, 26) + Rl(1.75, 3.138, 0.36) + Rl(3.138, 3.5, 26) + Rl(3.5, 6.125, 0.5);
      near(assert, b.layers[0][2], 1 / (2 * Math.PI * rto * Rtop), 1e-6, 'U of the section with annulus B');
      near(assert, b.layers[1][2], 1 / (2 * Math.PI * rto * Rbot), 1e-6, 'U of the cemented section');
      const n1 = b.at(1000);
      assert.strictEqual(n1.R.length, 7, 'tubing, A, 7", B, 9-5/8", cement, earth');
      assert.ok(n1.ann.B < n1.ann.A, 'annulus B cooler than A on a producing step');
      // the model's basis: Ubasis 'ti' → U_ti = U_to·r_to / r_ti
      const m2 = J(M); m2.well.heat = Object.assign({}, m2.well.heat, { Ubasis: 'ti' });
      const c = I.annulusTemps(m2, { id: 's', kind: 'shutin' });
      assert.strictEqual(c.Ubasis, 'ti'); near(assert, c.layers[0][2], a.layers[0][2] * 3.5 / 2.992, 1e-5, 'U on the inside-radius basis (U_ti = U_to·r_to/r_ti)');
      const MR = app.win.WTS_methods, e = MR.list().find((x) => x.key === 'integrity.annt.network');
      assert.ok(e && e.status === 'provisional' && e.isDefault === false, 'integrity.annT.network registered provisional (register keys are lower case)');
      assert.ok(!MR.warnings().some((w) => /integrity\.(tsf|buckle|annt)/.test(w)), 'no register warning for the lane keys');
      [null, {}, { well: {} }, { well: { strings: [] } }].forEach((mm) => {
        let r; try { r = I.annulusTemps(mm, null); } catch (e) { r = { threw: e.message }; }
        assert.ok(r && r.ok === false && !r.threw, 'error object for ' + JSON.stringify(mm));
      });
    },
  },
];
