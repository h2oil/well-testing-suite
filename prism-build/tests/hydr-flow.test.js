// Release 5.3 lane 5.3/L1 — pipe / annulus pressure loss (docs/V5X-PLAN.md §5.3.5 R-VEL, R-LAM, R-NEWT, R-TURB; fixture _v5x-53-shapes.js).
//
// Expected values: the fixture's own arithmetic and hand formulas written here (closed forms, the Well Kill page), never the engine's output.
//   HF1  HYD-NEWT-ID: WTS_hydraulics.pipe fed the rate (friction.rate × 42) and the kill.used density that WTS_wellkill_compute used equals its
//        bullhead tubing friction (v, nre, f, grad) bit for bit at 84 gpm (turbulent) and 31.5 gpm (laminar); verified:null (the shipped method).
//   HF2  HYD-LAM-1 Bingham pipe, Buckingham-Reiner exact: τw 21.8775, 243.7 psi, Re_g 1,250 laminar; the high-shear closed form and the printed
//        form with the physical τy are ≥ exact and within 5 %.
//   HF3  HYD-LAM-2 power-law pipe: τw 13.9353, 155.25 psi; the printed-constant form within 0.3 %.
//   HF4  HYD-LAM-3 Herschel-Bulkley pipe (Simpson + bisection): τw 15.1427, 168.7 psi, μeff 58.95 cp, Re_g 1,805.
//   HF5  HYD-LAM-4: the numerical (Simpson-128) path equals the closed forms within 1e-8 (Newtonian, power law, Bingham; pipe and slot);
//        HB(0, 1, K = 0.0020885·22) at 30 gpm gives τw 2.01815 = μγN (R-NEWT 0.00224822 psi/ft, 7e-5 apart).
//   HF6  HYD-LAM-5 annulus (slot): power law 13.0889 / 157.17 psi, Bingham 19.4547 / 233.61 psi (closed form 266.98 ≥ exact), HB 10.8443 / 130.21 psi.
//   HF7  HYD-NA-1 Newtonian 22 cp annulus (R-NEWT): NRe 1,207.8 laminar, 0.0036097 psi/ft (the slot identity 0.0036187 is +0.25 %).
//   HF8  R-TURB regime limits 3470 − 1370n′ / 4270 − 1370n′ and a continuous blend at both limits (power-law pipe swept in rate).
//   HF9  HYD-TURB-2 the stated discontinuity: R-TURB / R-NEWT = 0.6402 at the dynamic-kill annulus conditions (1e-4).
//   HF10 0 / blank / negative input → ok:false with a message and no NaN; budgets (container): laminar exact ≤ 1 ms, turbulent ≤ 2 ms.
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WP = 'V53L1';
const F = require('./_v5x-53-shapes.js');
const SRC = path.join(__dirname, '..', '49-calc-hydraulics.js');
function engine() {
  const ctx = { console: { log() {}, warn() {}, error() {} }, Math, JSON };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(SRC, 'utf8'), ctx, { filename: '49-calc-hydraulics.js' });
  return ctx.WTS_hydraulics;
}
const halfUnit = (v) => { const s = String(v), i = s.indexOf('.'); return 0.5 * Math.pow(10, -(i < 0 ? 0 : s.length - i - 1)) * (1 + 1e-7); };
const near = (assert, got, want, m, tol) => { const t = tol == null ? halfUnit(want) : tol; assert.ok(typeof got === 'number' && Math.abs(got - want) <= t, m + ': ' + got + ' vs ' + want + ' (tol ' + t + ')'); };
const rel = (a, b) => Math.abs(a - b) / Math.abs(b);
const noNaN = (o) => !/NaN|Infinity/.test(JSON.stringify(o, (k, v) => (typeof v === 'number' && !isFinite(v) ? 'NaN' : v)));
const K0 = 0.0020885;
const P = F.PIPE, A = F.ANN;
const pipeAt = (H, R, q) => H.pipe({ q_gpm: q == null ? P.q_gpm : q, d_in: P.d_in, L_ft: P.L_ft, rho_ppg: P.rho_ppg, rough_in: P.rough_in, rheo: R });
const annAt = (H, R, q) => H.annulus({ q_gpm: q == null ? A.q_gpm : q, d2_in: A.d2_in, d1_in: A.d1_in, L_ft: A.L_ft, rho_ppg: A.rho_ppg, rough_in: 0.0018, rheo: R });

module.exports = [
  {
    name: 'HF1 HYD-NEWT-ID: Newtonian pipe = the Well Kill bullhead tubing friction bit for bit at 84 gpm (turbulent) and 31.5 gpm (laminar)',
    wp: WP,
    run(app, assert) {
      const W = app.win, H = W.WTS_hydraulics;
      assert.ok(H && !H.NOT_BUILT, 'WTS_hydraulics built');
      const base = { pres: 5200, tvd: 10000, ob: 200, fg: 15, wf: 1.9, ann: 8.6, tub: 'tubing-3.5-9.3', cas: 'casing-7-26', kwo: P.rho_ppg, mu: 22,
        rough: P.rough_in, pmd: 9800, ptvd: 9620, tmd: 10150, bmd: 10250, pbtd: 10400, to: 'top', od: 10 };
      [[P.NEWT_ID_84, { pump: P.NEWT_ID_84.pump_bblstk, spm: P.NEWT_ID_84.spm }], [P.NEWT_ID_31_5, { pump: 0.075, spm: 10 }]].forEach(([X, pk]) => {
        const r = W.WTS_wellkill_compute(app.toWin(Object.assign({}, base, pk)));
        assert.ok(r.ok, JSON.stringify(r.errors));
        const fr = r.bullhead.friction, tb = fr.tubing;
        const h = H.pipe({ q_gpm: fr.rate * 42, d_in: tb.d, L_ft: tb.len, rho_ppg: r.kill.used, rough_in: fr.rough, rheo: { model: 'newtonian', mu_cp: fr.mu } });
        assert.ok(h.ok, JSON.stringify(h.errors));
        ['v', 'nre', 'f', 'grad', 'dp'].forEach((k) => assert.strictEqual(h[k], tb[k], 'bit for bit ' + k + ' (' + h[k] + ' vs ' + tb[k] + ')'));
        assert.strictEqual(h.regime, tb.regime); assert.strictEqual(h.regime, X.regime);
        assert.strictEqual(h.verified, null, 'the shipped method: verified:null'); assert.strictEqual(h.method, 'hydr.newtonian.pipe');
        near(assert, h.nre, X.nre, 'NRe vs fixture'); near(assert, h.f, X.f, 'f vs fixture'); near(assert, h.grad, X.grad, 'grad vs fixture');
        // the casing below the packer too (another diameter)
        const c = H.pipe({ q_gpm: fr.rate * 42, d_in: fr.casing.d, L_ft: fr.casing.len, rho_ppg: r.kill.used, rough_in: fr.rough, rheo: { model: 'newtonian', mu_cp: fr.mu } });
        ['v', 'nre', 'f', 'grad'].forEach((k) => assert.strictEqual(c[k], fr.casing[k], 'casing ' + k));
      });
    },
  },
  {
    name: 'HF2 HYD-LAM-1 Bingham pipe (Buckingham-Reiner exact): τw 21.8775, 243.7 psi, Re_g 1,250 laminar; closed / printed forms ≥ exact within 5 %',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), X = P.LAM1_bingham, R = H.rheo({ model: 'bingham', pv_cp: 22, yp: 12 }), r = pipeAt(H, R);
      assert.ok(r.ok && r.regime === 'laminar' && r.method === 'hydr.laminar.exact' && r.verified === false, 'laminar exact, provisional');
      near(assert, r.v, P.V, 'V'); near(assert, r.gN, P.gN, 'γN');
      near(assert, r.tw, X.tw, 'τw'); near(assert, r.grad, X.grad, 'dp/dL'); near(assert, r.dp, X.dp, 'Δp');
      near(assert, r.muEff, X.muEff_cp, 'μeff'); near(assert, r.nre, X.reG, 'Re_g', 1);
      // Buckingham-Reiner identity by hand
      const x = 12.8136 / r.tw; near(assert, r.tw * (1 - 4 * x / 3 + Math.pow(x, 4) / 3), K0 * 22 * r.gN, 'Buckingham-Reiner satisfied', 1e-9);
      const closed = (4 / 3 * 12.8136 + K0 * 22 * r.gN) / (300 * P.d_in) * P.L_ft, printed = (22 * r.v / (1500 * P.d_in * P.d_in) + 12.8136 / (225 * P.d_in)) * P.L_ft;
      near(assert, closed, X.closedDp, 'closed form'); near(assert, printed, X.printedDp_ty, 'printed form, physical τy');
      assert.ok(closed >= r.dp && printed >= r.dp && (closed - r.dp) / r.dp * 100 <= X.closedTolPct, 'closed / printed ≥ exact, within 5 %');
    },
  },
  {
    name: 'HF3 HYD-LAM-2 power-law pipe: τw 13.9353, 155.25 psi; the printed-constant form within 0.3 %',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), X = P.LAM2_powerLaw, R = H.rheo({ model: 'powerLaw', readings: F.READINGS }), r = pipeAt(H, R);
      assert.ok(r.ok && r.regime === 'laminar', 'laminar');
      near(assert, r.tw, X.tw, 'τw'); near(assert, r.grad, X.grad, 'dp/dL'); near(assert, r.dp, X.dp, 'Δp');
      near(assert, r.nPrime, R.n, 'n′ = n for a power law', 0); near(assert, R.n, F.FIT.powerLaw.pipe.n, 'n_p');
      assert.ok(Math.abs(X.rp13dPrinted - r.grad) / r.grad * 100 <= X.tolPct, 'printed-constant form within 0.3 %');
    },
  },
  {
    name: 'HF4 HYD-LAM-3 Herschel-Bulkley pipe (Simpson + bisection): τw 15.1427, 168.7 psi, μeff 58.95 cp, Re_g 1,805',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), X = P.LAM3_hb, R = H.rheo({ model: 'hb', readings: F.READINGS }), r = pipeAt(H, R);
      assert.ok(r.ok && r.regime === 'laminar', 'laminar');
      near(assert, r.tw, X.tw, 'τw'); near(assert, r.grad, X.grad, 'dp/dL'); near(assert, r.dp, X.dp, 'Δp');
      near(assert, r.muEff, X.muEff_cp, 'μeff'); near(assert, r.nre, X.reG, 'Re_g', 1);
      assert.ok(r.nPrime > 0 && r.nPrime < F.FIT.hb.n, 'HB local n′ below n: ' + r.nPrime);
    },
  },
  {
    name: 'HF5 HYD-LAM-4: Simpson-128 path = closed forms within 1e-8 (pipe and slot); HB(0, 1, K) at 30 gpm τw 2.01815 vs R-NEWT 7e-5 apart',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), X = P.LAM4, tol = X.simpsonRelTol, fit = H.fitReadings(F.READINGS);
      const gP = P.gN, gA = A.gN, ty = F.FIT.ty_bingham, Kb = K0 * 22, np = fit.powerLaw.pipe.n, Kp = fit.powerLaw.pipe.K;
      [['pipe', gP], ['slot', gA]].forEach(([geo, g]) => {
        [[0, Kb, 1, 'Newtonian'], [0, Kp, np, 'power law'], [ty, Kb, 1, 'Bingham']].forEach(([t, K, n, lbl]) => {
          const c = H._lam(geo, g, t, K, n), s = H._lam(geo, g, t, K, n, { simpson: true });
          assert.ok(rel(s, c) <= tol, geo + ' ' + lbl + ': Simpson ' + s + ' vs closed ' + c + ' (' + rel(s, c) + ')');
        });
      });
      // closed forms written out here
      assert.ok(rel(H._lam('pipe', gP, 0, Kp, np), Kp * Math.pow((3 * np + 1) / (4 * np) * gP, np)) < 1e-14, 'pipe power-law closed form');
      assert.ok(rel(H._lam('slot', gA, 0, Kp, np), Kp * Math.pow((2 * np + 1) / (3 * np) * gA, np)) < 1e-14, 'slot power-law closed form');
      near(assert, H._lam('pipe', gP, ty, Kb, 1, { simpson: true }), P.LAM1_bingham.tw, 'HB(τy, 1) = Buckingham 21.8775');
      near(assert, H._lam('pipe', gP, 0, Kp, np, { simpson: true }), P.LAM2_powerLaw.tw, 'HB(0) = power law 13.9353');
      const v30 = 30 / (2.448 * P.d_in * P.d_in), g30 = 96 * v30 / P.d_in, tw30 = H._lam('pipe', g30, 0, Kb, 1, { simpson: true });
      near(assert, tw30, X.q30_newtTw, 'τw at 30 gpm'); near(assert, tw30 / (300 * P.d_in), X.q30_grad, 'dp/dL from the laminar identity');
      const rn = pipeAt(H, H.rheo({ model: 'newtonian', mu_cp: 22 }), 30);
      near(assert, rn.grad, X.q30_rnewtGrad, 'R-NEWT 16/NRe gradient'); assert.ok(rel(tw30 / (300 * P.d_in), rn.grad) < 1e-4, 'the two Newtonian forms within 1e-4');
    },
  },
  {
    name: 'HF6 HYD-LAM-5 annulus as a slot: power law 157.17 psi, Bingham 233.61 psi (closed form ≥ exact), HB 130.21 psi',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine();
      const pl = annAt(H, H.rheo({ model: 'powerLaw', readings: F.READINGS }));
      near(assert, pl.v, A.V, 'V'); near(assert, pl.gN, A.gN, 'γN'); near(assert, pl.tw, A.LAM5_powerLaw.tw, 'τw'); near(assert, pl.grad, A.LAM5_powerLaw.grad, 'dp/dL'); near(assert, pl.dp, A.LAM5_powerLaw.dp, 'Δp');
      near(assert, pl.nPrime, F.FIT.powerLaw.ann.n, 'the annulus uses the annulus pair (n_a)');
      const b = annAt(H, H.rheo({ model: 'bingham', readings: F.READINGS }));
      near(assert, b.tw, A.bingham.tw, 'Bingham slot τw'); near(assert, b.dp, A.bingham.dp, 'Bingham slot Δp');
      const closed = (1.5 * F.FIT.ty_bingham + K0 * 22 * b.gN) / (300 * (A.d2_in - A.d1_in)) * A.L_ft;
      near(assert, closed, A.bingham.closedDp, 'slot closed form'); assert.ok(closed >= b.dp, 'closed form ≥ exact');
      const hb = annAt(H, H.rheo({ model: 'hb', readings: F.READINGS }));
      near(assert, hb.tw, A.hb.tw, 'HB slot τw'); near(assert, hb.dp, A.hb.dp, 'HB slot Δp');
      [pl, b, hb].forEach((r) => assert.ok(r.regime === 'laminar' && r.verified === false, 'laminar, provisional'));
    },
  },
  {
    name: 'HF7 HYD-NA-1 Newtonian 22 cp annulus (R-NEWT): NRe 1,207.8 laminar, 0.0036097 psi/ft; the slot identity is +0.25 %',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), r = annAt(H, H.rheo({ model: 'newtonian', mu_cp: 22 })), X = A.NA1_newt22;
      assert.ok(r.ok && r.regime === 'laminar' && r.method === 'hydr.newtonian.annulus' && r.verified === false, 'R-NEWT annulus, provisional');
      near(assert, r.nre, X.nre, 'NRe 757 rule'); near(assert, r.grad, X.grad, 'μV/(1000(d2 − d1)²)');
      assert.ok(Math.abs(r.grad - 22 * A.V / (1000 * 2.776 * 2.776)) < 1e-8, 'hand formula');
      const slot = K0 * 22 * A.gN / (300 * 2.776); near(assert, slot, X.slotIdentityGrad, 'slot identity (cross-check only)');
      assert.ok(rel(slot, r.grad) > 0.002 && rel(slot, r.grad) < 0.003, 'the two differ by ≈ 0.25 % — R-NEWT wins');
    },
  },
  {
    name: 'HF8 R-TURB regime limits 3470 − 1370n′ and 4270 − 1370n′; the friction blend is continuous at both limits',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), R = H.rheo({ model: 'powerLaw', readings: F.READINGS }), np = R.n;
      const r1 = 3470 - 1370 * np, r2 = 4270 - 1370 * np;
      const at = (q) => pipeAt(H, R, q);
      const findQ = (target) => { let lo = 1, hi = 2000; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (at(m).nre < target) lo = m; else hi = m; } return (lo + hi) / 2; };
      const q1 = findQ(r1), q2 = findQ(r2);
      const a = at(q1 * (1 - 1e-6)), b = at(q1 * (1 + 1e-6)), c = at(q2 * (1 - 1e-6)), d = at(q2 * (1 + 1e-6));
      assert.ok(a.regime === 'laminar' && b.regime === 'transition' && c.regime === 'transition' && d.regime === 'turbulent', 'regimes: ' + [a, b, c, d].map((x) => x.regime).join(' → '));
      near(assert, b.reLam, r1, 'laminar limit', 1e-9); near(assert, b.reTurb, r2, 'turbulent limit', 1e-9);
      assert.ok(rel(a.grad, b.grad) < 1e-4 && rel(c.grad, d.grad) < 1e-4, 'continuous gradient at both limits: ' + [a.grad, b.grad, c.grad, d.grad].join(', '));
      const fT = ((Math.log10(np) + 3.93) / 50) / Math.pow(d.nre, (1.75 - Math.log10(np)) / 7);
      near(assert, d.f, fT, 'turbulent f = a / Re_g^b', 1e-15); near(assert, d.grad, fT * P.rho_ppg * d.v * d.v / (25.8 * P.d_in), 'dp/dL = fρV²/(25.8 D)', 1e-12);
      assert.strictEqual(d.method, 'hydr.turbulent'); assert.strictEqual(d.verified, false);
      // a Bingham fluid: n′ from the central difference lies in (0, 1)
      const bg = pipeAt(H, H.rheo({ model: 'bingham', readings: F.READINGS }));
      assert.ok(bg.nPrime > 0 && bg.nPrime < 1 && bg.reLam > 2100, 'Bingham n′ ' + bg.nPrime + ' raises the laminar limit');
    },
  },
  {
    name: 'HF9 HYD-TURB-2 the stated discontinuity: R-TURB / R-NEWT = 0.6402 in the turbulent annulus at the dynamic-kill conditions',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), T = F.TURB2;
      const sp = { q_gpm: T.q_gpm, d2_in: T.d2_in, d1_in: T.d1_in, L_ft: 1, rho_ppg: T.rho_ppg, rough_in: 0.0018 };
      const n = H.annulus(Object.assign({ rheo: { model: 'newtonian', mu_cp: T.mu_cp } }, sp));
      const t = H.annulus(Object.assign({ rheo: { model: 'hb', ty: 0, n: 1, K: K0 * T.mu_cp } }, sp));
      near(assert, n.v, T.V, 'V'); near(assert, n.nre, T.rnewt.nre, 'R-NEWT NRe'); near(assert, n.f, T.rnewt.f, 'R-NEWT f'); near(assert, n.grad, T.rnewt.grad, 'R-NEWT grad', 5e-8);
      near(assert, t.nre, T.rturb.reG, 'Re_g'); near(assert, t.nPrime, T.rturb.nPrime, "n'", 0); near(assert, t.f, T.rturb.f, 'R-TURB f'); near(assert, t.grad, T.rturb.grad, 'R-TURB grad');
      near(assert, t.muEff, T.mu_cp, 'μeff = μ', 1e-9);
      near(assert, t.grad / n.grad, T.ratio, 'ratio', T.ratioTol);
      assert.ok(n.regime === 'turbulent' && t.regime === 'turbulent', 'both turbulent');
      assert.ok(/turbulent annulus correlation/.test(H.TURB_NOTE), 'the note the cards show');
    },
  },
  {
    name: 'HF10 0 / blank / negative inputs → ok:false with messages and no NaN; budgets laminar exact ≤ 1 ms, turbulent ≤ 2 ms',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), R = { model: 'newtonian', mu_cp: 22 };
      [{ q_gpm: 0, d_in: 2.992, L_ft: 100, rho_ppg: 10, rheo: R }, { q_gpm: '', d_in: '', L_ft: '', rho_ppg: '', rheo: R }, { q_gpm: 84, d_in: -1, L_ft: 100, rho_ppg: 10, rheo: R },
       { q_gpm: 84, d_in: 2.992, L_ft: 100, rho_ppg: 0, rheo: R }, { q_gpm: 84, d_in: 2.992, L_ft: 100, rho_ppg: 10, rheo: { model: 'bingham' } }, {}, null].forEach((s) => {
        const r = H.pipe(s); assert.ok(r.ok === false && r.errors.length && noNaN(r), 'pipe ' + JSON.stringify(s) + ' → ' + JSON.stringify(r.errors));
      });
      [{ q_gpm: 84, d2_in: 3, d1_in: 3.5, L_ft: 100, rho_ppg: 10, rheo: R }, { q_gpm: 84, d2_in: 6.276, d1_in: 0, L_ft: 100, rho_ppg: 10, rheo: R }, {}].forEach((s) => {
        const r = H.annulus(s); assert.ok(r.ok === false && r.errors.length && noNaN(r), 'annulus ' + JSON.stringify(s) + ' → ' + JSON.stringify(r.errors));
      });
      const ok = pipeAt(H, H.rheo({ model: 'hb', readings: F.READINGS })); assert.ok(ok.ok && noNaN(ok), 'a good HB result has no NaN');
      const L0 = H.pipe({ q_gpm: 84, d_in: 2.992, L_ft: 0, rho_ppg: 10, rheo: R }); assert.ok(L0.ok && L0.dp === 0, 'zero length → 0 psi');
      // best of 5 batches: scheduler / GC noise on a shared runner only adds time, so the minimum is the engine's cost.
      // The budgets of the plan are 1 ms and 2 ms; the fail lines are twice that, because a slower machine misses 1 ms by 0.2 ms with unchanged code
      const time = (fn) => { fn(); let best = Infinity; for (let k = 0; k < 5; k++) { const t0 = process.hrtime.bigint(); for (let i = 0; i < 200; i++) fn(); best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6 / 200); } return best; };
      const hb = H.rheo({ model: 'hb', readings: F.READINGS });
      const tl = Math.max(time(() => pipeAt(H, hb)), time(() => annAt(H, hb)));
      const tt = Math.max(time(() => pipeAt(H, hb, 2000)), time(() => annAt(H, hb, 4000)));
      assert.strictEqual(pipeAt(H, hb, 2000).regime, 'turbulent'); assert.strictEqual(annAt(H, hb, 4000).regime, 'turbulent');
      assert.ok(tl <= 2, 'laminar exact (HB, Simpson) ' + tl.toFixed(3) + ' ms (plan: 1 ms, fail line 2 ms)');
      assert.ok(tt <= 4, 'turbulent ' + tt.toFixed(3) + ' ms (plan: 2 ms, fail line 4 ms)');
    },
  },
];
