// Release 5.3 lane 5.3/L1 — rheology from rotational-viscometer dial readings (docs/V5X-PLAN.md §5.3.5 R-DIAL, §5.3.6; fixture _v5x-53-shapes.js).
//
// Expected values are the fixture's own arithmetic (HYD-FIT-1) and hand formulas written here — never the engine's output.
//   HR1 HYD-FIT-1 every value: PV 22 cp, YP 12 (dial), τy 12.8136; power law pipe n 0.71947 / K 0.40875, annulus n 0.49494 / K 1.42809;
//       Herschel-Bulkley τy 2.1356, n 0.75445, K 0.30922 (and its τ(511) / τ(1022) checks); verified:false and the D17 label.
//   HR2 missing readings: no θ100 / θ3 → no annulus fit (warning, rheo uses the pipe values in the annulus); no θ6 / θ3 → no HB fit (warning, rheo
//       'hb' from readings refuses); the fits that remain are unchanged.
//   HR3 input errors: θ600 < θ300, θ600 = θ300, a missing θ600 or a negative reading → ok:false with a message, no NaN; a reading that rises
//       as the speed falls → warning.
//   HR4 R-DIAL: τ = 1.0678·θ (rheo bingham with a typed YP 12 gives τy 12.8136); the Newtonian least-squares slope through the origin and
//       AV = θ600/2 by hand; RSS per model by hand on the six readings; best = the smallest (information only).
//   HR5 rheo(): Newtonian verified:null, the others false; power law from readings carries the annulus pair; unknown model / blank input → a
//       message, never NaN.
//   HR6 the methods register lists every hydr.* row (provisional or assumption, the D17 label, author / title / year only, no web address)
//       and the register has no warning.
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
const noNaN = (o) => !/NaN|Infinity/.test(JSON.stringify(o, (k, v) => (typeof v === 'number' && !isFinite(v) ? 'NaN' : v)));
const DF = 1.0678, K0 = 0.0020885, RPM = { r600: 600, r300: 300, r200: 200, r100: 100, r6: 6, r3: 3 };

module.exports = [
  {
    name: 'HR1 HYD-FIT-1: Bingham, two-region power law and Herschel-Bulkley from the six dial readings (fixture values); provisional',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), f = H.fitReadings(F.READINGS), X = F.FIT;
      assert.ok(H && !H.NOT_BUILT && f.ok === true, 'fitReadings built and ok: ' + JSON.stringify(f.errors || f.code));
      near(assert, f.bingham.pv_cp, X.pv_cp, 'PV'); near(assert, f.bingham.yp, X.yp_dial, 'YP (dial)'); near(assert, f.bingham.ty, X.ty_bingham, 'τy for the calculation');
      near(assert, f.powerLaw.pipe.n, X.powerLaw.pipe.n, 'n_p'); near(assert, f.powerLaw.pipe.K, X.powerLaw.pipe.K, 'K_p');
      near(assert, f.powerLaw.ann.n, X.powerLaw.ann.n, 'n_a'); near(assert, f.powerLaw.ann.K, X.powerLaw.ann.K, 'K_a');
      near(assert, f.hb.ty, X.hb.ty, 'HB τy'); near(assert, f.hb.n, X.hb.n, 'HB n'); near(assert, f.hb.K, X.hb.K, 'HB K');
      near(assert, f.hb.ty + f.hb.K * Math.pow(511, f.hb.n), X.hbCheck.tau511, 'HB τ(511) = 1.0678 θ300');
      near(assert, f.hb.ty + f.hb.K * Math.pow(1022, f.hb.n), X.hbCheck.tau1022, 'HB τ(1022) (0.03 % below 1.0678 θ600: the 3.32 constant)');
      assert.strictEqual(f.verified, false); assert.strictEqual(f.label, F.LABEL);
      assert.strictEqual(f.dialFactor, X.dialFactor, 'dial factor 1.0678');
      assert.strictEqual(f.warnings.length, 0, 'all six readings: no warning');
    },
  },
  {
    name: 'HR2 missing readings: no θ100 / θ3 → no annulus power-law fit (pipe values used); no θ6 / θ3 → no Herschel-Bulkley fit',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), R = F.READINGS;
      const a = H.fitReadings({ r600: R.r600, r300: R.r300, r200: R.r200, r6: R.r6 });
      assert.ok(a.ok, 'θ600 / θ300 suffice');
      assert.strictEqual(a.powerLaw.ann, null, 'no annulus fit'); assert.strictEqual(a.hb, null, 'no HB fit');
      const codes = a.warnings.map((w) => w.code);
      assert.ok(codes.indexOf('NO_ANN_FIT') !== -1 && codes.indexOf('NO_HB') !== -1, 'warnings: ' + codes.join(', '));
      near(assert, a.powerLaw.pipe.n, F.FIT.powerLaw.pipe.n, 'pipe n unchanged'); near(assert, a.bingham.ty, F.FIT.ty_bingham, 'Bingham unchanged');
      const pl = H.rheo({ model: 'powerLaw', readings: { r600: R.r600, r300: R.r300 } });
      assert.ok(pl.ok && pl.nAnn === pl.n && pl.KAnn === pl.K, 'rheo power law without θ100 / θ3: annulus = pipe values');
      const hb = H.rheo({ model: 'hb', readings: { r600: R.r600, r300: R.r300, r100: R.r100, r3: R.r3 } });
      assert.ok(hb.ok === false && /Herschel-Bulkley/.test(hb.errors.join(' ')), 'rheo hb from readings without θ6 refuses with a message');
      const b = H.fitReadings({ r600: 56, r300: 34, r6: 10, r3: 3 });   // 2θ3 − θ6 < 0
      assert.ok(b.ok && b.hb && b.hb.ty === 0 && b.warnings.some((w) => w.code === 'HB_TY_NEG'), 'negative HB yield stress taken as 0 with a warning');
    },
  },
  {
    name: 'HR3 input errors (θ600 < θ300, equal, missing, negative) → ok:false with messages and no NaN; non-monotone readings warn',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine();
      [[{ r600: 30, r300: 34 }, /greater than θ300/], [{ r600: 34, r300: 34 }, /greater than θ300/], [{ r300: 34 }, /θ600 is needed/],
       [{ r600: '', r300: '' }, /θ600 is needed/], [{ r600: 56, r300: 34, r3: -1 }, /negative/], [null, /θ600 is needed/]].forEach(([rd, re]) => {
        const r = H.fitReadings(rd);
        assert.ok(r.ok === false && re.test(r.errors.join(' ')), JSON.stringify(rd) + ' → ' + JSON.stringify(r.errors));
        assert.ok(noNaN(r), 'no NaN in the refusal');
      });
      const w = H.fitReadings({ r600: 56, r300: 34, r200: 40, r100: 17 });
      assert.ok(w.ok && w.warnings.some((x) => x.code === 'NOT_MONOTONE'), 'θ200 above θ300 → warning');
    },
  },
  {
    name: 'HR4 R-DIAL factor 1.0678 (typed YP in dial units), Newtonian least-squares slope and AV by hand, RSS per model by hand; best = smallest',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), R = F.READINGS, f = H.fitReadings(R);
      const b = H.rheo({ model: 'bingham', pv_cp: 22, yp: 12 });
      near(assert, b.ty, F.FIT.ty_bingham, 'typed YP 12 → τy 12.8136 (×1.0678)', 1e-12); near(assert, b.K, K0 * 22, 'K = 0.0020885·PV', 1e-15);
      const pts = Object.keys(RPM).map((k) => ({ g: 1.7033 * RPM[k], t: DF * R[k] }));
      let stg = 0, sgg = 0; pts.forEach((p) => { stg += p.t * p.g; sgg += p.g * p.g; });
      const mu = stg / sgg / K0;
      near(assert, f.newtonian.mu_cp, mu, 'Newtonian least-squares μ', 1e-9 * mu);
      assert.ok(mu > 20 && mu < 40, 'μ ≈ 29 cp (sanity): ' + mu);
      near(assert, f.newtonian.av_cp, 28, 'AV = θ600/2', 1e-12);
      const rss = (fn) => pts.reduce((s, p) => s + Math.pow(fn(p.g) - p.t, 2), 0), X = F.FIT;
      const want = {
        newtonian: rss((g) => K0 * mu * g), bingham: rss((g) => X.ty_bingham + K0 * X.pv_cp * g),
        powerLaw: rss((g) => (DF * R.r600 / Math.pow(1022, 3.32 * Math.log10(R.r600 / R.r300))) * Math.pow(g, 3.32 * Math.log10(R.r600 / R.r300))),
        hb: rss((g) => { const ty = DF * 2, n = 3.32 * Math.log10(54 / 32), K = DF * 32 / Math.pow(511, n); return ty + K * Math.pow(g, n); }),
      };
      Object.keys(want).forEach((k) => near(assert, f.rss[k], want[k], 'RSS ' + k, 1e-9 * Math.max(1, want[k])));
      const best = Object.keys(want).reduce((a, k) => (want[k] < want[a] ? k : a), 'newtonian');
      assert.strictEqual(f.best, best, 'best fit = smallest RSS (' + best + ')');
      assert.strictEqual(best, 'hb', 'on these readings Herschel-Bulkley fits best');
    },
  },
  {
    name: 'HR5 rheo(): verified null only for Newtonian; power law from readings keeps the annulus pair; unknown model / blanks → message, no NaN',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), X = F.FIT;
      const n = H.rheo({ model: 'newtonian', mu_cp: 22 });
      assert.ok(n.ok && n.verified === null && n.ty === 0 && n.n === 1 && Math.abs(n.K - K0 * 22) < 1e-15 && n.src === 'input', 'Newtonian RHEO');
      const pl = H.rheo({ model: 'powerLaw', readings: F.READINGS });
      assert.ok(pl.ok && pl.verified === false && pl.src === 'readings', 'power law from readings, provisional');
      near(assert, pl.n, X.powerLaw.pipe.n, 'n pipe'); near(assert, pl.nAnn, X.powerLaw.ann.n, 'n annulus'); near(assert, pl.KAnn, X.powerLaw.ann.K, 'K annulus');
      const hb = H.rheo({ model: 'hb', readings: F.READINGS }); near(assert, hb.ty, X.hb.ty, 'HB τy'); assert.strictEqual(hb.verified, false);
      const nr = H.rheo({ model: 'newtonian', readings: F.READINGS }); assert.ok(nr.ok && nr.mu_cp > 0 && nr.verified === null, 'Newtonian from readings = the least-squares μ');
      [{ model: 'casson' }, { model: 'newtonian' }, { model: 'newtonian', mu_cp: '' }, { model: 'bingham', pv_cp: 0, yp: 5 }, { model: 'powerLaw', n: 0, K: 1 }, {}, null].forEach((s) => {
        const r = H.rheo(s); assert.ok(r.ok === false && r.errors.length && noNaN(r), JSON.stringify(s) + ' refused: ' + JSON.stringify(r.errors));
      });
    },
  },
  {
    name: 'HR6 the methods register lists every hydr.* row (provisional / assumption, D17 label, citations without a web address); no register warning',
    wp: WP,
    run(app, assert) {
      const W = app.win, H = W.WTS_hydraulics, M = W.WTS_methods;
      assert.ok(H && !H.NOT_BUILT && (W.__V5_STUBS || []).indexOf('WTS_hydraulics') === -1, 'built, not a stub');
      const keys = ['hydr.newtonian.pipe', 'hydr.newtonian.annulus', 'hydr.fit.bingham', 'hydr.fit.powerlaw', 'hydr.fit.hb', 'hydr.laminar.exact', 'hydr.turbulent', 'hydr.ecd', 'hydr.bottomsup', 'hydr.surgeswab'];
      const all = M.list(), rows = all.filter((e) => /^hydr\./.test(e.key));
      assert.deepStrictEqual(JSON.parse(JSON.stringify(rows.map((e) => e.key))).sort(), keys.slice().sort(), 'every D17 row registered once');
      rows.forEach((e) => {
        assert.ok(e.status === 'provisional' || e.status === 'assumption', e.key + ' is ' + e.status + ' (nothing verified)');
        assert.ok(!/https?:|www\./i.test(e.source) && /\d{4}|definition|arithmetic/.test(e.source), e.key + ' source cites author / year: ' + e.source);
        assert.ok(e.test && fs.existsSync(path.join(__dirname, String(e.test).split(' ')[0])), e.key + ' names an existing test file: ' + e.test);
      });
      assert.ok(!rows.some((e) => e.status === 'verified'), 'no verified claim');
      assert.ok(!rows.some((e) => e.status === 'provisional' && e.isDefault), 'D17: no provisional hydr.* row is a default: ' + rows.filter((e) => e.status === 'provisional' && e.isDefault).map((e) => e.key));
      assert.strictEqual(M.badge('hydr.turbulent').label, F.LABEL, 'badge text = the D17 label');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(M.warnings())), [], 'no register warning (no duplicate key)');
      assert.strictEqual(H.METHODS.length, keys.length, 'WTS_hydraulics.METHODS mirrors the rows');
    },
  },
];
