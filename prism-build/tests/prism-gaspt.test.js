// 5.0 lane L4 — gas material-balance pseudo-time for RTA (52-prism-gas.js PRiSM_gas_pseudoTime) and the gas flowing material
// balance / Agarwal-Gardner plot in 35 that replace the two "not available yet" branches (docs/V5-PLAN.md §3.4, §4.4; fixture
// _v5-l4-shapes.js case L4-TA-CONST). Synthetic data: a p/z gas tank (G 5 Bcf, Sg 1) produced at constant pwf through a
// pseudo-steady inflow q = (p_p(p̄) − p_p(pwf))/b_pss with its own m(p) (Simpson, 4,000 panels) on the app's 16-pvt Z / μg — for that
// tank Δp_p/q = b_pss + t_ca/(G·cg_i) holds exactly, so G and b_pss are the hand values. Provisional methods (D17).
'use strict';
const LABEL = 'provisional — not verified against a published example';

function tank(app, o) {
  o = o || {};
  const C = app.win.PRiSM_pvt_correlations;
  const TF = 200, SG = 0.7, pi = 5000, Gt = 5e6, pwf = 1000, bpss = o.bpss || 1;
  const Tpc = C.Tpc_sutton(SG), Ppc = C.Ppc_sutton(SG), Tpr = (TF + 459.67) / Tpc;
  const Z = (p) => C.Z_dranchukAbouKassem(Tpr, p / Ppc), mu = (p) => C.mu_g_leeGonzalezEakin(SG, TF, Z(p), p);
  const N = 4000, top = 5250, M = [0];
  const f = (p) => (p > 0 ? 2 * p / (mu(p) * Z(p)) : 0);
  for (let i = 1; i <= N; i++) { const a = top * (i - 1) / N, b = top * i / N; M.push(M[i - 1] + (b - a) / 6 * (f(a) + 4 * f((a + b) / 2) + f(b))); }
  const mOf = (x) => { const j = Math.min(N - 1, Math.floor(x / top * N)); return M[j] + (M[j + 1] - M[j]) * (x - top * j / N) / (top / N); };
  const nI = mu(pi) * Z(pi) / (2 * pi), pp = (x) => nI * mOf(x), ZI = Z(pi);
  const pbar = (gp) => { const tg = pi / ZI * (1 - gp / Gt); let lo = 1, hi = pi; for (let k = 0; k < 100; k++) { const m = (lo + hi) / 2; if (m / Z(m) > tg) hi = m; else lo = m; } return (lo + hi) / 2; };
  let gp = 0, tt = 0; const t = [], p = [], q = [], dt = 0.05;
  let s = o.seed || 3; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647 - 0.5; };
  for (let day = 0; day <= 1500;) {
    const qn = (pp(pbar(gp)) - pp(pwf)) / bpss, qm = (pp(pbar(gp + qn * dt / 2)) - pp(pwf)) / bpss;
    gp += qm * dt; tt += dt; day = Math.round(tt * 1e6) / 1e6;
    if (Math.abs(day / 5 - Math.round(day / 5)) < 1e-9) { t.push(day * 24); p.push(pwf + (o.noise ? o.noise * 2 * rnd() : 0)); q.push((pp(pbar(gp)) - pp(pwf)) / bpss * (1 + (o.qNoise ? o.qNoise * 2 * rnd() : 0))); }
  }
  return { t, p, q, TF, SG, pi, Gt, bpss, pbarEnd: pbar(gp) };
}
function setGas(app, d) {
  app.win.PRiSM_commitDataset(app.toWin({ t: d.t, p: d.p, q: d.q }), app.toWin({ source: 'paste' }));
  app.win.PRiSM_setWell(app.toWin({ fluidType: 'gas', T_res: d.TF, SG_g: d.SG, p_res: d.pi, h: 50, phi: 0.15, rw: 0.3, testType: 'drawdown' }), app.toWin({ source: 'user' }));
}

module.exports = [
  {
    name: 'GP1 (L4-TA-CONST) material-balance pseudo-time equals real time when μ·ct is constant: t = 1, 2, 5 d, q = 1 → t_a = t_ca = 1, 2, 5 d (1e-9)',
    wp: 'V5-L4',
    run(app, assert) {
      const fx = require('./_v5-l4-shapes.js').CASES.find((c) => c.id === 'L4-TA-CONST');
      const r = app.win.PRiSM_gas_pseudoTime(app.toWin({ t: fx.input.t_d.map((d) => d * 24), q: fx.input.q }), app.toWin({ pi: 3000 }), { muCt: function () { return 2e-6; } });
      assert.ok(r.ok, r.reason);
      fx.expected.ta_d.forEach((v, i) => { assert.near(r.ta_h[i] / 24, v, fx.tol, 't_a ' + i); assert.near(r.tca_h[i] / 24, v, fx.tol, 't_ca ' + i); });
      assert.strictEqual(r.verified, false); assert.strictEqual(r.label, LABEL);
    }
  },
  {
    name: 'GP2 p/z tank (G 5 Bcf, b_pss 1 and 3): the average-pressure iteration converges (≤ 15 iterations) to G within 0.02 %, b_pss within 0.01 %, p̄(end) within 0.5 psi of the tank',
    wp: 'V5-L4',
    run(app, assert) {
      [1, 3].forEach((b) => {
        const d = tank(app, { bpss: b });
        const r = app.win.PRiSM_gas_pseudoTime(app.toWin({ t: d.t, p: d.p, q: d.q }), app.toWin({ pi: d.pi, T_F: d.TF, sg: d.SG, Sg: 1 }), app.toWin({}));
        assert.ok(r.ok && r.converged, 'converged (' + r.iterations + ')');
        assert.ok(r.iterations <= 15, 'iterations ' + r.iterations);
        assert.rel(r.G_mscf, d.Gt, 2e-4, 'G (b_pss ' + b + ')');
        assert.rel(r.bpss, b, 1e-4, 'b_pss');
        assert.near(r.pAvg_psia[r.n - 1], d.pbarEnd, 0.5, 'p̄ end');
        assert.ok(r.ta_h[r.n - 1] < r.t_h[r.n - 1], 'pseudo-time runs slower than real time as μ·cg grows');
      });
    }
  },
  {
    name: 'GP3 PRiSM_rtaData + PRiSM_rtaFMB on the gas tank: the gas flowing material balance is now computed (no "not available yet"), G within 0.05 %, provisional label; Agarwal-Gardner gas plot data available; existing gas fields unchanged',
    wp: 'V5-L4',
    run(app, assert) {
      const d = tank(app, { bpss: 1 });
      setGas(app, d);
      const s = app.win.PRiSM_rtaSummary(null, null, app.toWin({}));
      assert.ok(s.rta.ok && s.rta.pseudo, 'gas RTA with m(p)');
      assert.ok(s.rta.gasPT && s.rta.gasPT.ok, 'pseudo-time attached');
      assert.ok(s.fmb.ok, 'gas FMB: ' + s.fmb.reason);
      assert.ok(!/available yet/.test(JSON.stringify(s)), 'no "not available yet"');
      assert.rel(s.fmb.G_mscf, d.Gt, 5e-4, 'FMB G');
      assert.strictEqual(s.fmb.verified, false); assert.strictEqual(s.fmb.label, LABEL);
      assert.ok(s.fmb.warnings.some((w) => w.indexOf(LABEL) === 0), 'label in the warnings');
      assert.rel(s.fmb.b_pss, 1, 1e-3, 'b_pss');
      assert.ok(s.ag.ok && s.ag.gas && s.ag.tDA.length === s.rta.n, 'AG gas: ' + s.ag.reason);
      // additive: the same RTA without the 52 function gives every old field identical (only the warning text is new)
      app.win.__pt = app.win.PRiSM_gas_pseudoTime; app.win.PRiSM_gas_pseudoTime = undefined;
      const old = app.win.PRiSM_rtaData(null, null, app.toWin({}));
      app.win.PRiSM_gas_pseudoTime = app.win.__pt;
      const cur = s.rta;
      ['tc', 'q', 'p', 'dp', 'Np', 'rnp', 'rnpd', 'rnpi', 'rnpid', 'qdp', 'qdpi', 'qdpid', 'tDays', 'sqrtT', 'pi', 'n', 'pseudo', 'dpUnit'].forEach((k) =>
        assert.deepStrictEqual(JSON.parse(JSON.stringify(cur[k])), JSON.parse(JSON.stringify(old[k])), 'field ' + k));
      assert.strictEqual(old.tca, null); assert.strictEqual(old.gasPT, null);
    }
  },
  {
    name: 'GP4 non-convergence and missing inputs: noisy rates with maxIter 2 → converged false and a warning (last G used); no temperature / gravity → ok:false with a reason; a flat Δp_p/q (no boundary-dominated trend) → G null with a warning',
    wp: 'V5-L4',
    run(app, assert) {
      const d = tank(app, { bpss: 1, qNoise: 0.05 });
      const r = app.win.PRiSM_gas_pseudoTime(app.toWin({ t: d.t, p: d.p, q: d.q }), app.toWin({ pi: d.pi, T_F: d.TF, sg: d.SG, Sg: 1 }), app.toWin({ maxIter: 2, tol: 1e-12 }));
      assert.ok(r.ok, 'ok');
      assert.strictEqual(r.converged, false);
      assert.ok(r.warnings.some((w) => /did not converge/.test(w)), JSON.stringify(r.warnings));
      assert.ok(r.G_mscf > 0, 'last G kept');
      const r2 = app.win.PRiSM_gas_pseudoTime(app.toWin({ t: d.t, p: d.p, q: d.q }), app.toWin({ pi: d.pi }), app.toWin({}));
      assert.strictEqual(r2.ok, false); assert.ok(/temperature and gravity/.test(r2.reason), r2.reason);
      const t = [], p = [], q = []; for (let i = 1; i <= 50; i++) { t.push(i * 24); p.push(3000); q.push(1000); }
      const r3 = app.win.PRiSM_gas_pseudoTime(app.toWin({ t, p, q }), app.toWin({ pi: 5000, T_F: 200, sg: 0.7 }), app.toWin({}));
      assert.ok(r3.ok); assert.strictEqual(r3.G_mscf, null);
      assert.ok(r3.warnings.some((w) => /No boundary-dominated trend/.test(w)), JSON.stringify(r3.warnings));
    }
  }
];
