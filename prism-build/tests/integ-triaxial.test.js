// Release 5.2 lane 5.2/L1 — the triaxial limit envelope (docs/V5X-PLAN.md §5.2.4 triaxial(), §5.2.7; fixture R52-ELLIPSE / L52-VME-*).
//
//   IT1 181 axial values from −T to +T (T = the tension rating); every envelope point lies ON the von Mises limit Yp / DF_tri (independent
//       Lamé arithmetic); symmetry yBurst(x) = −yColl(−x) (all stresses change sign together).
//   IT2 every load-case point: x = F_a + p_o·A_s, y = p_i − p_o, ratio = σ_vme / (Yp / DF_tri); the shift identity VME(σa, p_i, p_o) =
//       VME(σa + p_o, p_i − p_o, 0) holds point by point, so the p_o = 0 envelope is exact for every point.
//   IT3 the rating box (burst / DF_b, tension / DF_t; the collapse side only with a rating), R52-ELLIPSE Holmquist-Nadai information curve
//       60,139.89 psi at σ_a 30,653.99; refusals without a grade; ≤ 5 ms (§5.2.10).
'use strict';

const F = require('./_v5x-52-shapes.js');
const WP = 'V52L1';
const caseOf = (id) => F.CASES.find((c) => c.id === id);
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');
const vmeHand = (sa, pi, po, od, id) => {
  const ro = od / 2, ri = id / 2, A = ro * ro - ri * ri, sr = -pi, st = (pi * ri * ri - po * ro * ro) / A + (pi - po) * ro * ro / A;
  return Math.sqrt(0.5 * ((sa - st) ** 2 + (st - sr) ** 2 + (sr - sa) ** 2));
};
function seed(app) {
  app.storage.setItem('wts_wellperf_model', JSON.stringify(F.FIXTURE_RECORD));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
  return app.win.WTS_wp_model.read();
}
function built(app, assert) {
  const I = app.win.WTS_wp_integrity;
  assert.ok(typeof I.triaxial === 'function' && !I.triaxial.NOT_BUILT, 'triaxial built (not the Wave-0 stub)');
}

module.exports = [
  {
    name: 'IT1 envelope: 181 axial values −T … +T, every point on the von Mises limit Yp / DF_tri (hand Lamé), yBurst(x) = −yColl(−x)',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const I = app.win.WTS_wp_integrity, R = I.ratings(F.PIPES.cas7_26_L80), T = I.triaxial(R, [], { triaxial: 1.25 });
      assert.ok(T.ok); assert.strictEqual(T.verified, false);
      const E = T.envelope, Y = 80000 / 1.25;
      assert.strictEqual(E.x.length, 181); assert.strictEqual(E.yBurst.length, 181); assert.strictEqual(E.yColl.length, 181);
      near(assert, E.x[0], -R.tension_lbf, 1e-6, 'x from −T'); near(assert, E.x[180], R.tension_lbf, 1e-6, 'to +T'); near(assert, E.x[90], 0, 1e-6, 'centre');
      near(assert, T.limit_psi, Y, 1e-9, 'limit Yp / 1.25');
      let onLine = 0;
      for (let j = 0; j <= 180; j++) {
        const a = E.x[j] / R.As_in2;
        [E.yBurst[j], E.yColl[j]].forEach((y) => { if (y == null) return; near(assert, vmeHand(a, y, 0, 7, 6.276), Y, 1e-6, 'on the limit at j=' + j); onLine++; });
        if (E.yBurst[j] != null) { assert.ok(E.yBurst[j] >= E.yColl[j], 'burst branch above collapse'); near(assert, E.yBurst[j], -E.yColl[180 - j], 1e-6, 'symmetry at j=' + j); }
      }
      assert.ok(onLine >= 300, 'most of the envelope exists (' + onLine + ' points)');
      // at zero axial force: p = ±Y / √(k² + k + 1) with k = (r_o² + r_i²)/(r_o² − r_i²) (hand)
      const k = (12.25 + 3.138 ** 2) / (12.25 - 3.138 ** 2);
      near(assert, E.yBurst[90], Y / Math.sqrt(k * k + k + 1), 1e-6, 'ΔP at F = 0 (hand)');
      const Rt = I.ratings(F.PIPES.tub35_93_L80), Tt = I.triaxial(Rt, [], {});
      near(assert, Tt.limit_psi, 80000 / 1.25, 1e-9, 'default DF_tri 1.25');
    },
  },
  {
    name: 'IT2 every load-case point: x = F_a + p_o·A_s, y = p_i − p_o, ratio = σ_vme / (Yp/DF); the shift identity point by point',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const I = app.win.WTS_wp_integrity, L = I.loads(seed(app), { solve: false });
      const pts = []; L.cases.forEach((c) => { if (c.strIdx === 1) c.pts.forEach((p) => pts.push(p)); });
      const R = I.ratings(F.PIPES.cas7_26_L80), T = I.triaxial(R, pts, L.df), Y = 80000 / 1.25;
      assert.strictEqual(T.points.length, pts.length, 'one plot point per load-case point');
      T.points.forEach((q, j) => {
        const p = pts[j];
        near(assert, q.x, p.Fa + p.po * R.As_in2, 1e-6, 'x'); near(assert, q.y, p.pi - p.po, 1e-9, 'y');
        near(assert, q.ratio, p.vme / Y, 1e-12, 'ratio');
        near(assert, vmeHand(p.sa, p.pi, p.po, 7, 6.276), vmeHand(p.sa + p.po, p.pi - p.po, 0, 7, 6.276), 1e-6, 'shift identity at ' + p.md);
        near(assert, vmeHand(q.x / R.As_in2, q.y, 0, 7, 6.276), p.vme, 1e-6, 'the plotted point has the same VME at ' + p.md);
      });
      // L52-VME-PACKER: (σa + p_o, p_i − p_o) = (862.83, 3,822) → 36,849.87
      const vp = caseOf('L52-VME-PACKER');
      near(assert, vmeHand(vp.input.sigmaA + vp.input.po, vp.input.pi - vp.input.po, 0, 7, 6.276), vp.expected.vmeShifted, vp.tol, 'shifted VME');
      const tl = T.points.find((q) => q.md === 0);
      near(assert, tl.ratio, caseOf('L52-VME-TOP').expected.vme / Y, 1e-6, 'tubing-leak top ratio = 38,090.20 / 64,000');
      assert.ok(T.points.every((q) => q.ratio < 1), 'every fixture point inside the envelope');
      // points without pressures are left out, never thrown on
      assert.strictEqual(I.triaxial(R, [{ md: 1 }, null, { pi: 'x' }], {}).points.length, 0);
    },
  },
  {
    name: 'IT3 rating box (collapse side only with a rating), R52-ELLIPSE 60,139.89 psi (information), refusals, ≤ 5 ms',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const I = app.win.WTS_wp_integrity, R = I.ratings(F.PIPES.cas7_26_L80), T = I.triaxial(R, [], { burst: 1.1, collapse: 1, tension: 1.3, triaxial: 1.25 });
      near(assert, T.box.burst, 7240 / 1.1, 1e-6, 'burst / DF'); near(assert, T.box.tension, R.tension_lbf / 1.3, 1e-6, 'tension / DF');
      assert.strictEqual(T.box.collapse, null, 'no collapse side without a rating');
      assert.ok(T.warnings.some((w) => w.code === 'COLLAPSE_RATING_NEEDED'));
      const Rc = I.ratings(Object.assign({}, F.PIPES.cas7_26_L80, { collapse_psi: 5000 })), Tc = I.triaxial(Rc, [], {});
      near(assert, Tc.box.collapse, -5000, 1e-9, 'collapse side drawn with a rating');
      assert.ok(Tc.ellipse.info === true && Array.isArray(Tc.ellipse.collapse), 'the reduced-yield curve is information only');
      const e = caseOf('R52-ELLIPSE');
      near(assert, I.reducedYield(e.input.sigmaA_psi, e.input.Yp_psi), e.expected.YpA_psi, e.tol, 'Yp_a');
      const r = e.input.sigmaA_psi / 80000; near(assert, I.reducedYield(e.input.sigmaA_psi, 80000), (Math.sqrt(1 - 0.75 * r * r) - r / 2) * 80000, 1e-9, 'hand Holmquist-Nadai');
      assert.ok(T.ellipse.info === true && T.ellipse.ypa.length === 181 && T.ellipse.collapse === null);
      // refusals
      assert.strictEqual(I.triaxial({ od_in: 7, id_in: 6.276 }, [], {}).code, 'NO_GRADE');
      assert.strictEqual(I.triaxial({ od_in: 7 }, [], {}).code, 'BAD_PIPE');
      // budget (§5.2.10): ≤ 5 ms (best of 5)
      let best = Infinity;
      for (let k = 0; k < 5; k++) { const t0 = process.hrtime.bigint(); I.triaxial(R, [], {}); best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6); }
      assert.ok(best <= 5, 'triaxial envelope ' + best.toFixed(3) + ' ms (budget 5)');
    },
  },
];
