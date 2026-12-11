// Release 5.5 lane 5.5/L1 — time & cost engine WTS_testcost (prism-build/49-calc-testcost.js; docs/V5X-PLAN.md §5.5-3 C55-1, §5.5-5;
// frozen fixture tests/_v5x-55-shapes.js v5x-55-2, never edited here). Every number is a fixture pin or a hand value written out below.
//   TCE1  R-TC-TRI: TC-TRI-1 (18 − √24), the CDF at the mode, a degenerate triangle; TC-PCT-5 through pct() = PRiSM_percentile (05 _percentile)
//   TCE2  R-TC-COST: TC-ML-A / TC-MEAN-A / TC-ML-B / TC-MEAN-B, the per-step rates and one-off costs, the by-resource cross-check, the label
//   TCE3  σ TC-SD-A (exact Σ c_j² var_j), and the fully correlated σ = the comonotonic sum (hand quadrature here)
//   TCE4  TC-CORR: the analytic comonotonic quantile sums through tri() and the sampled estimate(A, {corr:'full'})
//   TCE5  TC-S1 (first sample, seed 1) and TC-N5 (n 5 with allowSmallN; without it n → 100 and N_SMALL)
//   TCE6  TC-PCT-5 = PRiSM_percentile; the LM bootstrap percentiles are unchanged by the 05 alias (identity against the 5.3 tag file)
//   TCE7  TC-MC-A / TC-MC-B (n 4,000, seed 1, independent) incl. the sample means
//   TCE8  TC-CMP: rank, dP50, the pCheaper matrix (3,107 of 4,000), the first paired sample
//   TCE9  TC-CMP-UNEQ: max-M pairing (C's s6 on u_4), STEPS_DIFFER, A unchanged, C cheaper in every sample
//   TCE10 TC-ACT / TC-ACT-MOB: actualsFrom on both period lists (W0-C1 states), cost to date 107,200, EAC 179,187.5 / 185,426.11, mob only once started
//   TCE11 open-step branches the fixture does not pin: e between lo and ml (conditional mean by an independent Simpson integral), e above ml,
//         OVERRUN, every sampled open duration ≥ e; corr 'full' with actuals
//   TCE12 validation codes (BAD_DUR, BAD_RATE, BAD_RANGE, TOO_MANY steps / resources / concepts, NO_STEPS, BAD_ID); nothing throws on garbage
//   TCE13 NO_RNG: p / sd / eac percentiles null, ml and mean exact
//   TCE14 determinism, another seed differs, the n floor (100) and cap (20,000)
//   TCE15 methods register entries (assumptions, none verified, none default) and WTS_testcost_compute (allowSmallN / actuals not taken from files)
//   TCE16 budget: estimate n 4,000 × 40 steps and compare of 4 concepts (harness timing, recorded)
'use strict';

const path = require('path');
const { execFileSync } = require('child_process');
const F = require('./_v5x-55-shapes.js');

const WP = 'V55L1';
const near = (assert, got, want, m, tol) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want + ' (tol ' + tol + ')');
const J = (o) => JSON.parse(JSON.stringify(o));
const progA = () => J(F.FIX_TC_A);
function progB() { const B = progA(); B.steps[3].dur = J(F.TC_RATES_B.s4); B.steps[2].fixed += 6000; B.resources.push({ id: 'r5', name: 'tool rental', rate_day: 5000, from: 's3', to: 's4' }); return B; }
function progC() { const C = progA(); C.steps = C.steps.filter((s) => s.id !== 's5'); C.resources = C.resources.filter((r) => r.id !== 'r4'); return C; }
function linked(p) { p.steps.forEach((s) => { s.periodId = F.TC_ACT.links[s.id] || null; s.actual_h = s.id === 's1' ? F.TC_ACT.s1Typed_h : null; }); return p; }
const T = (app) => { const t = app.win.WTS_testcost; if (!t || t.NOT_BUILT) throw new Error('WTS_testcost is the Wave-0 stub (not built)'); return t; };
const meanOf = (a) => { let s = 0; for (let i = 0; i < a.length; i++) s += a[i]; return s / a.length; };

module.exports = [
  {
    name: 'TCE1 R-TC-TRI: TC-TRI-1 = 18 − √24, CDF 0.25 at the mode, lo = hi; pct() = PRiSM_percentile on TC-PCT-5',
    wp: WP,
    run(app, assert) {
      const t = T(app), f = F.TC_TRI_1;
      near(assert, t.tri(f.lo, f.ml, f.hi, f.u), f.d, 'TC-TRI-1', 1e-12);
      near(assert, t.tri(10, 12, 18, 0.1), 10 + Math.sqrt(0.1 * 8 * 2), 's1 P10 (u < F_c branch, 11.26491)', 1e-12);
      assert.strictEqual(t.triCdf(10, 12, 18, 12), 0.25, 'F at the mode = (ml − lo)/(hi − lo)');
      near(assert, t.triCdf(10, 12, 18, t.tri(10, 12, 18, 0.7)), 0.7, 'CDF inverts Q', 1e-12);
      assert.strictEqual(t.tri(5, 5, 5, 0.3), 5, 'degenerate triangle');
      const P = F.TC_PCT_5;
      assert.strictEqual(typeof app.win.PRiSM_percentile, 'function', 'PRiSM_percentile exposed by 05');
      near(assert, t.pct(P.data, 0.1), P.P10, 'P10', 1e-12); assert.strictEqual(t.pct(P.data, 0.5), P.P50, 'P50'); near(assert, t.pct(P.data, 0.9), P.P90, 'P90', 1e-12);
    },
  },
  {
    name: 'TCE2 R-TC-COST: TC-ML-A 93 h / 175,587.5, TC-MEAN-A, TC-ML-B, TC-MEAN-B, per-step rates, one-off costs, by-resource cross-check, label',
    wp: WP,
    run(app, assert) {
      const t = T(app), e = t.estimate(app.toWin(progA()));
      assert.ok(e.ok, 'ok: ' + JSON.stringify(e.errors));
      near(assert, e.ml.time_h, F.TC_ML_A.time_h, 'ml time', 1e-12); near(assert, e.ml.cost, F.TC_ML_A.cost, 'ml cost', 1e-6);
      near(assert, e.mean.time_h, F.TC_MEAN_A.time_h, 'mean time', 1e-9); near(assert, e.mean.cost, F.TC_MEAN_A.cost, 'mean cost', 0.01);
      e.byStep.forEach((b, j) => near(assert, b.rate_h, F.TC_RATES_A.c[j], 'rate s' + (j + 1), 1e-9));
      assert.strictEqual(e.fixed.mob + e.fixed.demob + e.fixed.steps, F.TC_RATES_A.F, 'one-off 52,000');
      // by resource: r1 18,000·93/24 = 69,750; r2 37,200; r3 6,000·60/24 = 15,000; r4 3,500·3/24 = 437.5
      [69750, 37200, 15000, 437.5].forEach((v, i) => near(assert, e.byResource[i].cost_ml, v, 'resource r' + (i + 1), 1e-9));
      const sumRes = e.byResource.reduce((a, r) => a + r.cost_ml, 0) + 150 * 8 + 52000;
      near(assert, sumRes, F.TC_ML_A.cost, 'cross-check by resource + 1,200 chemicals + 52,000 one-off', 1e-6);
      near(assert, e.byStep.reduce((a, b) => a + b.cost_ml, 0) + e.fixed.mob + e.fixed.demob, F.TC_ML_A.cost, 'steps sum to the total', 1e-6);
      near(assert, e.byStep.reduce((a, b) => a + b.share_mean, 0) + (e.fixed.mob + e.fixed.demob) / e.mean.cost, 1, 'shares + mob/demob = 1', 1e-12);
      assert.strictEqual(e.label, 'estimate from your rates and durations — not a quotation', 'label on every result');
      assert.deepStrictEqual(J(e.methods), ['testcost.costModel', 'testcost.triangular', 'testcost.independence'], 'methods');
      const b = t.estimate(app.toWin(progB()));
      near(assert, b.ml.time_h, F.TC_ML_B.time_h, 'B ml time', 1e-12); near(assert, b.ml.cost, F.TC_ML_B.cost, 'B ml cost', 1e-6);
      near(assert, b.mean.time_h, F.TC_MEAN_B.time_h, 'B mean time', 1e-9); near(assert, b.mean.cost, F.TC_MEAN_B.cost, 'B mean cost', 0.01);
      b.byStep.forEach((x, j) => near(assert, x.rate_h, F.TC_RATES_B.c[j], 'B rate s' + (j + 1), 1e-9));
      assert.strictEqual(b.fixed.mob + b.fixed.demob + b.fixed.steps, F.TC_RATES_B.F, 'B one-off 58,000');
    },
  },
  {
    name: 'TCE3 σ: TC-SD-A 7.0571 h / 9,689.68 (exact); fully correlated σ = the comonotonic sum (independent quadrature)',
    wp: WP,
    run(app, assert) {
      const t = T(app), A = progA();
      const e = t.estimate(app.toWin(A));
      near(assert, e.sd.time_h, F.TC_SD_A.time_h, 'σ_T', 1e-4); near(assert, e.sd.cost, F.TC_SD_A.cost, 'σ_C', 0.01);
      near(assert, e.sd.time_h * e.sd.time_h, 49.8022, 'var_T 49.8022', 1e-4);
      A.sim.corr = 'full';
      const f = t.estimate(app.toWin(A));
      // hand: Var of Σ Q_j(U) by Simpson (n 20,000) with the closed-form Q written out here
      const Q = (d, u) => (d.hi === d.lo ? d.lo : (u < (d.ml - d.lo) / (d.hi - d.lo) ? d.lo + Math.sqrt(u * (d.hi - d.lo) * (d.ml - d.lo)) : d.hi - Math.sqrt((1 - u) * (d.hi - d.lo) * (d.hi - d.ml))));
      const N = 20000; let m1 = 0, m2 = 0;
      for (let i = 0; i <= N; i++) { const u = i / N, w = (i === 0 || i === N) ? 1 : (i % 2 ? 4 : 2), x = A.steps.reduce((a, s) => a + Q(s.dur, u), 0); m1 += w * x; m2 += w * x * x; }
      m1 /= 3 * N; m2 /= 3 * N;
      near(assert, f.sd.time_h, Math.sqrt(m2 - m1 * m1), 'σ_T fully correlated', 2e-3);
      assert.ok(f.sd.time_h > e.sd.time_h * 2, 'fully correlated spread wider (' + f.sd.time_h + ')');
    },
  },
  {
    name: 'TCE4 TC-CORR: analytic quantile sums through tri() (84.5189 / 100.5537 / 122.9119 h) and the sampled corr:full estimate',
    wp: WP,
    run(app, assert) {
      const t = T(app), A = progA(), c = F.TC_RATES_A.c;
      ['P10', 'P50', 'P90'].forEach((k) => {
        const q = { P10: 0.1, P50: 0.5, P90: 0.9 }[k];
        let tt = 0, cc = F.TC_RATES_A.F;
        A.steps.forEach((s, j) => { const d = t.tri(s.dur.lo, s.dur.ml, s.dur.hi, q); tt += d; cc += c[j] * d; });
        near(assert, tt, F.TC_CORR_A_ANALYTIC[k].time_h, 'analytic ' + k + ' time', 1e-4); near(assert, cc, F.TC_CORR_A_ANALYTIC[k].cost, 'analytic ' + k + ' cost', 0.01);
      });
      A.sim.corr = 'full';
      const e = t.estimate(app.toWin(A), { keepSamples: true });
      assert.strictEqual(e.corr, 'full');
      ['P10', 'P50', 'P90'].forEach((k) => { near(assert, e.p[k].time_h, F.TC_CORR_A_MC.time_h[k], 'MC time ' + k, 1e-4); near(assert, e.p[k].cost, F.TC_CORR_A_MC.cost[k], 'MC cost ' + k, 0.01); });
      near(assert, meanOf(e.samples.cost), F.TC_CORR_A_MC.meanCost, 'MC sample mean', 0.01);
    },
  },
  {
    name: 'TCE5 TC-S1 first sample (111.3446 h / 200,884.58) and TC-N5 (allowSmallN; without it n 100 + N_SMALL)',
    wp: WP,
    run(app, assert) {
      const t = T(app), A = progA();
      A.sim.n = 1;
      const e1 = t.estimate(app.toWin(A), { allowSmallN: true, keepSamples: true });
      assert.strictEqual(e1.n, 1, 'n 1 with allowSmallN');
      near(assert, e1.samples.time_h[0], F.TC_S1.time_h, 'S1 time', 1e-4); near(assert, e1.samples.cost[0], F.TC_S1.cost, 'S1 cost', 0.01);
      A.sim.n = 5;
      const e = t.estimate(app.toWin(A), { allowSmallN: true, keepSamples: true }), N5 = F.TC_N5_A;
      Array.from(e.samples.cost).forEach((x, i) => near(assert, x, N5.costs[i], 'N5 cost ' + i, 0.01));
      Array.from(e.samples.time_h).forEach((x, i) => near(assert, x, N5.times[i], 'N5 time ' + i, 1e-4));
      near(assert, e.p.P10.cost, N5.P10, 'N5 P10', 0.01); near(assert, e.p.P50.cost, N5.P50, 'N5 P50', 0.01); near(assert, e.p.P90.cost, N5.P90, 'N5 P90', 0.01);
      near(assert, e.p.P10.time_h, N5.tP10, 'N5 tP10', 1e-4); near(assert, e.p.P50.time_h, N5.tP50, 'N5 tP50', 1e-4); near(assert, e.p.P90.time_h, N5.tP90, 'N5 tP90', 1e-4);
      assert.ok(!e.warnings.some((w) => w.code === 'N_SMALL'), 'no N_SMALL with allowSmallN');
      const e2 = t.estimate(app.toWin(A));
      assert.strictEqual(e2.n, 100, 'raised to 100'); assert.ok(e2.warnings.some((w) => w.code === 'N_SMALL'), 'N_SMALL');
    },
  },
  {
    name: 'TCE6 PRiSM_percentile is 05\'s type-7 _percentile; the LM bootstrap percentiles are bit-identical to the 5.3 tag build of 05',
    wp: WP,
    timeoutMs: 240000,
    run(app, assert, ctx) {
      const W = app.win;
      assert.strictEqual(typeof W.PRiSM_percentile, 'function', 'alias present');
      const s = [3, 1.5, 9, 4, 7.25, 2].sort((a, b) => a - b);
      [0, 0.1, 0.25, 0.5, 0.9, 1].forEach((q) => { const pos = q * (s.length - 1), lo = Math.floor(pos), hi = Math.ceil(pos); near(assert, W.PRiSM_percentile(app.toWin(s), q), lo === hi ? s[lo] : s[lo] + (pos - lo) * (s[hi] - s[lo]), 'type 7 at ' + q, 1e-15); });
      assert.ok(Number.isNaN(W.PRiSM_percentile([], 0.5)) && W.PRiSM_percentile([4], 0.9) === 4, 'edge cases as _percentile');
      const run = (w) => w.evalInApp ? w.evalInApp('(function(){var m=function(t,p){return t.map(function(x){return p.a+p.b*x;});};' +
        'var t=[],p=[];for(var i=0;i<24;i++){t.push(i);p.push(3+0.5*i+Math.sin(i*1.7)*0.3);}' +
        'var r=PRiSM_bootstrap(m,{t:t,p:p},{a:3,b:0.5},{nBootstrap:40,seed:7});return JSON.stringify({ci:r.ci,pc:r.percentiles});})()') : null;
      const now = run(app);
      assert.ok(now && /"p10"/.test(now), 'bootstrap ran: ' + String(now).slice(0, 120));
      const pc = JSON.parse(now).pc;
      Object.keys(pc).forEach((k) => assert.ok(Number.isFinite(pc[k].p50), 'finite ' + k));
      let base = null;
      try { base = execFileSync('git', ['show', '42d1cb5:prism-build/05-regression.js'], { cwd: path.join(__dirname, '..', '..'), encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { base = null; }
      if (!base) { assert.ok(true, 'git not available: identity against the tag skipped'); return; }
      assert.ok(base.indexOf('PRiSM_percentile') === -1, 'the 5.3 file has no alias');
      const old = ctx.loadApp({ fromSources: true, sourceOverrides: { '05-regression.js': base } });
      try {
        assert.strictEqual(typeof old.win.PRiSM_percentile, 'undefined', 'the tag build has no alias');
        assert.strictEqual(run(old), now, 'bootstrap ci / percentiles identical to the 5.3 build');
      } finally { if (old.dispose) old.dispose(); }
    },
  },
  {
    name: 'TCE7 TC-MC-A and TC-MC-B (n 4,000, seed 1, independent): P10 / P50 / P90 time and cost, sample means',
    wp: WP,
    run(app, assert) {
      const t = T(app);
      [[progA(), F.TC_MC_A, 'A'], [progB(), F.TC_MC_B, 'B']].forEach(([p, f, nm]) => {
        const e = t.estimate(app.toWin(p), { keepSamples: true });
        assert.ok(e.ok && e.n === 4000 && e.seed === 1 && e.corr === 'independent', nm + ' settings');
        ['P10', 'P50', 'P90'].forEach((k) => { near(assert, e.p[k].time_h, f.time_h[k], nm + ' time ' + k, 1e-3); near(assert, e.p[k].cost, f.cost[k], nm + ' cost ' + k, 0.01); });
        near(assert, meanOf(e.samples.cost), f.meanCost, nm + ' sample mean', 0.01);
        assert.ok(e.samples.cost.length === 4000 && e.samples.time_h.length === 4000, 'samples kept on request');
      });
      assert.strictEqual(t.estimate(app.toWin(progA())).samples, undefined, 'no samples unless asked');
    },
  },
  {
    name: 'TCE8 TC-CMP: B ranks 1, dP50 −1,434.44, pCheaper [[null, 0.77675], [0.22325, null]], first pair 200,884.58 / 195,540.75',
    wp: WP,
    run(app, assert) {
      const t = T(app), c = t.compare(app.toWin([progA(), progB()]));
      assert.ok(c.ok, JSON.stringify(c.errors));
      assert.strictEqual(c.M, F.TC_CMP.M, 'M 6'); assert.strictEqual(c.n, 4000); assert.strictEqual(c.seed, 1);
      assert.deepStrictEqual(J(c.rows.map((r) => r.rank)), [2, 1], 'B first (rank 1)');
      near(assert, c.rows[1].dP50, F.TC_CMP.dP50_B, 'dP50 B', 0.01); assert.strictEqual(c.rows[0].dP50, 0, 'concept 0 dP50 0');
      near(assert, c.rows[0].P50, F.TC_MC_A.cost.P50, 'A P50 = TC-MC-A', 0.01); near(assert, c.rows[1].P50, F.TC_MC_B.cost.P50, 'B P50 = TC-MC-B', 0.01);
      assert.strictEqual(c.pCheaper[0][0], null); assert.strictEqual(c.pCheaper[1][1], null);
      assert.strictEqual(c.pCheaper[0][1], F.TC_CMP.pCheaper[0][1], 'B cheaper than A in 3,107 of 4,000');
      near(assert, c.pCheaper[1][0], F.TC_CMP.pCheaper[1][0], 'A cheaper than B', 1e-12);
      assert.strictEqual(Math.round(c.pCheaper[0][1] * 4000), F.TC_CMP.countCheaper, 'count');
      const a1 = progA(), b1 = progB(); a1.sim.n = 1; b1.sim.n = 1;
      const ea = t.estimate(app.toWin(a1), { allowSmallN: true, keepSamples: true }), eb = t.estimate(app.toWin(b1), { allowSmallN: true, keepSamples: true });
      near(assert, ea.samples.cost[0], F.TC_CMP.firstPair.A, 'first A', 0.01); near(assert, eb.samples.cost[0], F.TC_CMP.firstPair.B, 'first B', 0.01);
      near(assert, t.tri(19.2, 24, 36, F.TC_S1.u[3]), F.TC_CMP.firstPair.s4B, 'B s4 on u_3 (34.0455)', 1e-4);
      assert.ok(!c.warnings.some((w) => w.code === 'STEPS_DIFFER'), 'same steps: no STEPS_DIFFER');
    },
  },
  {
    name: 'TCE9 TC-CMP-UNEQ: compare([A, C]) draws M = 6, C\'s s6 uses u_4, STEPS_DIFFER, A unchanged, C cheaper in 4,000 of 4,000',
    wp: WP,
    run(app, assert) {
      const t = T(app), U = F.TC_CMP_UNEQ, c = t.compare(app.toWin([progA(), progC()]));
      assert.ok(c.ok, JSON.stringify(c.errors));
      assert.strictEqual(c.M, U.M, 'M 6');
      assert.ok(c.warnings.some((w) => w.code === U.warning), 'STEPS_DIFFER');
      near(assert, c.rows[0].P50, F.TC_MC_A.cost.P50, 'A unchanged (TC-MC-A)', 0.01); near(assert, c.rows[0].P90, F.TC_MC_A.cost.P90, 'A P90 unchanged', 0.01);
      near(assert, c.rows[1].ml, U.C_ml.cost, 'C ml 163,700', 1e-6); near(assert, c.rows[1].mean, U.C_meanCost, 'C mean', 0.01);
      ['P10', 'P50', 'P90'].forEach((k) => near(assert, c.rows[1][k], U.C_MC.cost[k], 'C cost ' + k, 0.01));
      near(assert, c.rows[1].time_P50, U.C_MC.time_h.P50, 'C time P50', 1e-4);
      assert.deepStrictEqual(J(c.pCheaper), U.pCheaper, 'pCheaper'); assert.deepStrictEqual(J(c.rows.map((r) => r.rank)), [2, 1], 'C first');
      near(assert, t.tri(8, 10, 14, F.TC_S1.u[4]), U.firstC.s6, 'C s6 = Q(8, 10, 14, u_4)', 1e-5);
      // C alone draws only 5 values per sample: a different (misaligned) result — the pairing is what pins the numbers above
      const alone = t.estimate(app.toWin(progC()));
      assert.ok(Math.abs(alone.p.P50.cost - U.C_MC.cost.P50) > 0.01, 'C estimated alone is not the paired C');
    },
  },
  {
    name: 'TCE10 TC-ACT / TC-ACT-MOB: W0-C1 states from both period lists, cost to date 107,200, EAC 179,187.5 / 185,426.11; r4 mob only once s5 starts',
    wp: WP,
    run(app, assert) {
      const t = T(app), A = linked(progA()), X = F.TC_ACT;
      [X.periods, X.periodsExplicit].forEach((list, i) => {
        const act = t.actualsFrom(app.toWin(list), app.toWin(A), X.asOf_h);
        assert.deepStrictEqual(J(act.steps), X.states, 'states from list ' + i);
        assert.strictEqual(act.asOf_h, X.asOf_h, 'asOf');
      });
      const dflt = t.actualsFrom(app.toWin(X.periods), app.toWin(A));
      assert.strictEqual(dflt.asOf_h, 45, 'asOf defaults to the last reading (t1 of the last period)');
      const act = t.actualsFrom(app.toWin(X.periods), app.toWin(A), X.asOf_h);
      const e = t.estimate(app.toWin(A), { actuals: act });
      assert.ok(e.ok && e.toDate && e.eac, 'toDate and eac');
      near(assert, e.toDate.cost, X.toDate, 'cost to date', 1e-6); assert.strictEqual(e.toDate.asOf_h, 45);
      assert.strictEqual(e.toDate.elapsed_h, 14 + 9 + 24 + 12, 'elapsed = done + open');
      near(assert, e.eac.ml, X.eacML, 'EAC ml', 1e-6); near(assert, e.eac.mean, X.eacMean, 'EAC mean', 0.01);
      assert.ok(e.eac.P10 <= e.eac.P50 && e.eac.P50 <= e.eac.P90 && e.eac.P10 > X.toDate, 'EAC percentiles ordered, above the cost to date');
      near(assert, e.ml.cost, F.TC_ML_A.cost, 'the planned ml is kept beside the EAC', 1e-6);
      near(assert, e.p.P50.cost, F.TC_MC_A.cost.P50, 'the planned P50 is kept (same draws)', 0.01);
      // the EAC median with the done durations fixed is below the plan's (s1 2 h over, s4 conditional on 12 h elapsed < lo)
      const M = linked(progA()); M.resources[3].mob = F.TC_ACT_MOB.r4mob;
      const em = t.estimate(app.toWin(M), { actuals: t.actualsFrom(app.toWin(X.periods), app.toWin(M), X.asOf_h) });
      near(assert, em.toDate.cost, F.TC_ACT_MOB.toDate, 'r4 not started: its mob not in cost to date', 1e-6);
      near(assert, em.eac.ml, F.TC_ACT_MOB.eacML, 'EAC ml with r4 mob', 1e-6);
      // typed actual alone (no period list) still gives a cost to date: s1 14 h → 25,000 mob + 1,150·14
      const only = progA(); only.steps[0].actual_h = 14;
      const eo = t.estimate(app.toWin(only));
      near(assert, eo.toDate.cost, 25000 + 1150 * 14, 'typed actual wins without periods', 1e-9);
    },
  },
  {
    name: 'TCE11 open step: e between lo and ml (Simpson conditional mean), e above ml (mean e + (hi − e)/3), OVERRUN, sampled d ≥ e, corr full with actuals',
    wp: WP,
    run(app, assert) {
      const t = T(app), A = linked(progA()), X = F.TC_ACT, c4 = 1400;
      const base = (e4) => { const a = J(X.periodsExplicit); a[2].t0 = 33; return t.actualsFrom(app.toWin(a), app.toWin(A), 33 + e4); };
      const tri = { lo: 28.8, ml: 36, hi: 54 }, pdf = (x) => (x < tri.lo || x > tri.hi ? 0 : (x <= tri.ml ? 2 * (x - tri.lo) / ((tri.hi - tri.lo) * (tri.ml - tri.lo)) : 2 * (tri.hi - x) / ((tri.hi - tri.lo) * (tri.hi - tri.ml))));
      const condMean = (e) => { const N = 20000, h = (tri.hi - e) / N; let a = 0, b = 0; for (let i = 0; i <= N; i++) { const x = e + i * h, w = (i === 0 || i === N) ? 1 : (i % 2 ? 4 : 2); a += w * x * pdf(x); b += w * pdf(x); } return a / b; };
      const doneCost = 25000 + 4000 + 1150 * 14 + 1300 * 9 + 1400 * 24;      // mob r1 + s3 fixed + done steps
      const rest = (d4, d5, d6) => doneCost + c4 * d4 + (3500 / 24 + 1150) * d5 + 8000 + 1150 * d6 + 15000;
      // e = 32 h (between lo 28.8 and ml 36): ml stays 36, mean = E[d | d ≥ 32]
      let e = t.estimate(app.toWin(A), { actuals: base(32) });
      near(assert, e.toDate.cost, doneCost + c4 * 32, 'cost to date at e 32', 1e-6);
      near(assert, e.eac.ml, rest(36, 3, 10), 'EAC ml (mode 36)', 1e-6);
      near(assert, e.eac.mean, rest(condMean(32), 10 / 3, 32 / 3), 'EAC mean with E[d | d ≥ 32]', 0.01);
      near(assert, t.triMeanAbove(28.8, 36, 54, 32), condMean(32), 'triMeanAbove(32)', 1e-6);
      // e = 40 h (above the mode): mode → 40, mean = 40 + 14/3
      e = t.estimate(app.toWin(A), { actuals: base(40), keepSamples: true });
      near(assert, t.triMeanAbove(28.8, 36, 54, 40), 40 + 14 / 3, 'E[d | d ≥ 40] = 44.6667 (descending side)', 1e-9);
      near(assert, e.eac.ml, rest(40, 3, 10), 'EAC ml uses max(ml, e)', 1e-6);
      near(assert, e.eac.mean, rest(40 + 14 / 3, 10 / 3, 32 / 3), 'EAC mean', 1e-6);
      near(assert, e.eac.time_h.ml, 14 + 9 + 24 + 40 + 3 + 10, 'EAC time ml', 1e-9);
      // every sampled completion is at least the cost with s4 = e and the future steps at their lows
      assert.ok(e.eac.P10 >= rest(40, 2, 8) - 1e-6, 'EAC P10 ≥ the lower bound (' + e.eac.P10 + ')');
      assert.ok(!e.warnings.some((w) => w.code === 'OVERRUN'), 'no OVERRUN below hi');
      // e = 60 h ≥ hi 54: d = e and OVERRUN
      e = t.estimate(app.toWin(A), { actuals: base(60) });
      assert.ok(e.warnings.some((w) => w.code === 'OVERRUN'), 'OVERRUN');
      near(assert, e.eac.ml, rest(60, 3, 10), 'EAC ml with d = e', 1e-6); near(assert, e.eac.mean, rest(60, 10 / 3, 32 / 3), 'EAC mean with d = e', 1e-6);
      // corr full with actuals: s4 open at e 40 and s5 / s6 on the same u — the EAC is monotone in u, so its median is at u ≈ 0.5
      const AF = linked(progA()); AF.sim.corr = 'full';
      const ef = t.estimate(app.toWin(AF), { actuals: base(40) });
      const Fe = t.triCdf(28.8, 36, 54, 40), med = rest(t.tri(28.8, 36, 54, Fe + 0.5 * (1 - Fe)), t.tri(2, 3, 5, 0.5), t.tri(8, 10, 14, 0.5));
      near(assert, ef.eac.P50, med, 'full-correlation EAC median ≈ the u = 0.5 value', 0.003 * med);
      assert.ok(ef.eac.P10 <= ef.eac.P50 && ef.eac.P50 <= ef.eac.P90, 'ordered');
    },
  },
  {
    name: 'TCE12 validation codes BAD_DUR / BAD_RATE / BAD_RANGE / TOO_MANY / NO_STEPS / BAD_ID; nothing throws on garbage',
    wp: WP,
    run(app, assert) {
      const t = T(app), code = (r) => (r.errors || []).map((x) => x.code);
      const mut = (f) => { const p = progA(); f(p); return t.estimate(app.toWin(p)); };
      assert.ok(code(mut((p) => { p.steps[0].dur = { lo: 13, ml: 12, hi: 18 }; })).indexOf('BAD_DUR') !== -1, 'lo > ml');
      assert.ok(code(mut((p) => { p.steps[0].dur = { lo: -1, ml: 12, hi: 18 }; })).indexOf('BAD_DUR') !== -1, 'negative');
      assert.ok(code(mut((p) => { p.steps[0].dur = { lo: 10, ml: 12, hi: 2001 }; })).indexOf('BAD_DUR') !== -1, '> 2,000 h');
      assert.ok(code(mut((p) => { p.steps[0].actual_h = -2; })).indexOf('BAD_DUR') !== -1, 'negative actual');
      assert.ok(code(mut((p) => { p.resources[0].rate_day = -5; })).indexOf('BAD_RATE') !== -1, 'negative rate');
      assert.ok(code(mut((p) => { p.resources[0].mob = 'lots'; })).indexOf('BAD_RATE') !== -1, 'non-numeric mob');
      assert.ok(code(mut((p) => { p.steps[1].perHour = -1; })).indexOf('BAD_RATE') !== -1, 'negative per hour');
      assert.ok(code(mut((p) => { p.resources[2].from = 's9'; })).indexOf('BAD_RANGE') !== -1, 'unknown from');
      assert.ok(code(mut((p) => { p.resources[2].from = 's4'; p.resources[2].to = 's3'; })).indexOf('BAD_RANGE') !== -1, 'from after to');
      assert.ok(code(mut((p) => { p.steps[1].id = 's1'; })).indexOf('BAD_ID') !== -1, 'duplicate step id');
      assert.ok(code(mut((p) => { p.resources[0].id = 'x1'; })).indexOf('BAD_ID') !== -1, 'bad resource id');
      assert.ok(code(mut((p) => { for (let i = 7; i <= 41; i++) p.steps.push({ id: 's' + i, kind: 'other', dur: { lo: 0, ml: 0, hi: 0 } }); })).indexOf('TOO_MANY') !== -1, '41 steps');
      assert.ok(code(mut((p) => { for (let i = 5; i <= 31; i++) p.resources.push({ id: 'r' + i, name: 'x', rate_day: 0, from: 's1', to: 's1' }); })).indexOf('TOO_MANY') !== -1, '31 resources');
      assert.ok(code(t.compare(app.toWin([progA(), progA(), progA(), progA(), progA()]))).indexOf('TOO_MANY') !== -1, '5 concepts');
      assert.ok(code(t.estimate(app.toWin({ steps: [] }))).indexOf('NO_STEPS') !== -1, 'no steps');
      const ok40 = mut((p) => { for (let i = 7; i <= 40; i++) p.steps.push({ id: 's' + i, kind: 'other', dur: { lo: 0, ml: 0, hi: 0 } }); });
      assert.ok(ok40.ok, '40 steps accepted');
      [null, undefined, 'x', 5, { steps: 'no' }, { steps: [null] }, { steps: [{ id: 's1', dur: null }] }].forEach((g) => {
        let r; assert.doesNotThrow(() => { r = t.estimate(g); }, 'estimate(' + JSON.stringify(g) + ')'); assert.strictEqual(r.ok, false);
      });
      assert.doesNotThrow(() => t.compare(null)); assert.doesNotThrow(() => t.fromPlan(null)); assert.doesNotThrow(() => t.actualsFrom(null, null));
      const bad = t.estimate(app.toWin(Object.assign(progA(), { steps: [{ id: 's1', kind: 'flow', dur: { lo: 2, ml: 1, hi: 3 } }], resources: [] })));
      assert.strictEqual(bad.ok, false); assert.strictEqual(bad.code, 'BAD_DUR'); assert.strictEqual(bad.label, 'estimate from your rates and durations — not a quotation');
    },
  },
  {
    name: 'TCE13 NO_RNG: without PRiSM_rng the p / sd / eac percentiles are null, ml / mean exact, warning NO_RNG',
    wp: WP,
    run(app, assert) {
      const t = T(app), W = app.win, keep = W.PRiSM_rng;
      W.PRiSM_rng = undefined;
      try {
        const A = linked(progA());
        const e = t.estimate(app.toWin(A), { actuals: t.actualsFrom(app.toWin(F.TC_ACT.periods), app.toWin(A), 45) });
        assert.ok(e.ok && e.warnings.some((w) => w.code === 'NO_RNG'), 'NO_RNG');
        assert.strictEqual(e.p, null); assert.strictEqual(e.sd, null);
        near(assert, e.ml.cost, F.TC_ML_A.cost, 'ml exact', 1e-6); near(assert, e.mean.cost, F.TC_MEAN_A.cost, 'mean exact', 0.01);
        assert.strictEqual(e.eac.P50, null, 'eac percentile null'); near(assert, e.eac.ml, F.TC_ACT.eacML, 'eac ml exact', 1e-6);
        const c = t.compare(app.toWin([progA(), progB()]));
        assert.ok(c.ok && c.pCheaper === null && c.rows[0].P50 === null, 'compare without percentiles');
        assert.deepStrictEqual(J(c.rows.map((r) => r.rank)), [2, 1], 'ranked by mean without samples');
      } finally { W.PRiSM_rng = keep; }
      assert.ok(t.estimate(app.toWin(progA())).p, 'back with the generator');
    },
  },
  {
    name: 'TCE14 determinism: same seed → identical samples; another seed differs; n floor 100 and cap 20,000',
    wp: WP,
    run(app, assert) {
      const t = T(app), A = progA();
      const a = t.estimate(app.toWin(A), { keepSamples: true }), b = t.estimate(app.toWin(A), { keepSamples: true });
      assert.deepStrictEqual(J(Array.from(a.samples.cost)), J(Array.from(b.samples.cost)), 'identical runs');
      A.sim.seed = 2;
      const c = t.estimate(app.toWin(A));
      assert.ok(Math.abs(c.p.P50.cost - a.p.P50.cost) > 1e-6, 'seed 2 differs');
      A.sim.n = 20001;
      const d = t.estimate(app.toWin(A));
      assert.strictEqual(d.n, 20000, 'cap'); assert.ok(d.warnings.some((w) => w.code === 'TOO_MANY'), 'cap warning');
      A.sim.n = 12;
      assert.strictEqual(t.estimate(app.toWin(A)).n, 100, 'floor');
      delete A.sim;
      const f = t.estimate(app.toWin(A));
      assert.ok(f.n === 4000 && f.seed === 1 && f.corr === 'independent', 'defaults n 4,000, seed 1, independent');
    },
  },
  {
    name: 'TCE15 methods register: testcost.* queued as assumptions (none verified, none default); WTS_testcost_compute = estimate(prog, {keepSamples, asOf_h})',
    wp: WP,
    run(app, assert) {
      const W = app.win, t = T(app);
      const keys = ['testcost.costModel', 'testcost.triangular', 'testcost.independence', 'testcost.planSpread', 'testcost.percentile', 'testcost.rules.example-1'];
      const listed = W.WTS_methods.list().filter((e) => /^testcost\./.test(e.key));
      keys.forEach((k) => assert.ok(listed.some((e) => e.key === k.toLowerCase()), 'listed ' + k));
      assert.ok(listed.every((e) => e.status !== 'verified' && e.isDefault === false), 'none verified, none default');
      assert.ok(!(W.WTS_methods.warnings() || []).some((w) => /testcost/i.test(w)), 'no register warning');
      assert.deepStrictEqual(J(t.METHODS), keys, 'METHODS');
      assert.ok((W.__V5_STUBS || []).indexOf('WTS_testcost') === -1, 'no longer a stub');
      const r = W.WTS_testcost_compute(app.toWin({ prog: progA(), opts: { allowSmallN: true } }));
      near(assert, r.ml.cost, F.TC_ML_A.cost, 'compute = estimate', 1e-6);
      const s = progA(); s.sim.n = 5;
      const r2 = W.WTS_testcost_compute(app.toWin({ prog: s, opts: { allowSmallN: true, actuals: { steps: { s1: { state: 'done', actual_h: 99 } } } } }));
      assert.ok(r2.n === 100 && r2.toDate === null, 'allowSmallN and actuals are not taken from files');
      assert.strictEqual(W.WTS_testcost_compute(null).ok, false, 'no programme');
    },
  },
  {
    name: 'TCE16 budget: estimate n 4,000 × 40 steps and compare of 4 concepts (harness wall time, generous bounds; plan budgets 60 / 250 ms in Chromium)',
    wp: WP,
    run(app, assert) {
      const t = T(app), p = progA();
      for (let i = 7; i <= 40; i++) p.steps.push({ id: 's' + i, kind: 'standby', dur: { lo: 1, ml: 2, hi: 4 } });
      p.resources[0].to = 's40'; p.resources[1].to = 's40';
      const P = app.toWin(p);
      t.estimate(P);
      // best of 5 runs each (fresh input every compare): scheduler / GC noise on a shared runner only adds time (budgets unchanged)
      let e, c, ms1 = Infinity, ms2 = Infinity;
      for (let k = 0; k < 5; k++) { const t0 = Date.now(); const r = t.estimate(P); ms1 = Math.min(ms1, Date.now() - t0); if (!k) e = r; }
      assert.ok(e.ok && e.byStep.length === 40, '40 steps');
      for (let k = 0; k < 5; k++) { const C = app.toWin([p, progA(), progB(), progC()]); const t0 = Date.now(); const r = t.compare(C); ms2 = Math.min(ms2, Date.now() - t0); if (!k) c = r; }
      assert.ok(c.ok && c.M === 40, 'compare 4');
      console.log('      [budget] estimate 4,000 × 40: ' + ms1 + ' ms; compare 4 concepts: ' + ms2 + ' ms');
      assert.ok(ms1 < 600 && ms2 < 2500, 'within generous harness bounds (' + ms1 + ' / ' + ms2 + ' ms)');
    },
  },
];
