// Release 5.3 lane 5.3/L2 — worst-case discharge engine WTS_wp_wcd (prism-build/49-calc-wp-wcd.js; docs/V5X-PLAN.md §5.3.5 R-W1…W6, R-EXIT,
// R-MC, R-PCT, R-WT; §5.3.7; Wave-0 W0-C3 exit floor, W0-C4 percentile rule; fixture tests/_v5x-53-shapes.js MC / EXIT_FLOOR).
//
//   WCD1 WCD-W1…W6 model transform on clones of FIX.oilWell / FIX.gasWell (frozen _wellperf-shapes.js); the stored model is never mutated
//   WCD2 open-hole pseudo-string (od present, relaxation and enthalpy temperature run on it); "casing, string out" without a hole / shoe
//   WCD3 WCD-MC-1 / MC-3 sampling exact; key order, "none" draws nothing; WCD-PCT = the _pct source text of 35-rta-dca.js (n = 1, ∞ neighbour)
//   WCD4 WCD-MC-2 on a stub solver (q = 2·(p̄r − 1,500)): P90 / P50 / P10 / mean exact; the VARS setters are used (a spy); failed samples = 0
//   WCD5 WCD-WT-1 weighted rate 25,640; weights summing to 0.9 → ✗, no weighted rate
//   WCD6 base on the nodal solve: exit floor ladder (≤ 12 solves per path), exit velocity from the traverse (W53-C9), AOF bound; regression pins
//   WCD7 job: determinism (same seed → same result), cancel, injector / water refusal, kmult / skin refused on a non-Darcy IPR, Darcy kmult applied
//   WCD8 sonic exit rule on a stub traverse (v > c → the exit pressure is raised by bisection until v = c), computed velocity fallback
'use strict';

const fs = require('fs');
const path = require('path');
const F = require(path.join(__dirname, '_v5x-53-shapes.js'));
const S = require(path.join(__dirname, '_wellperf-shapes.js'));

const WP = 'V53L2';
const MC = F.MC;
const J = (o) => JSON.parse(JSON.stringify(o));
const halfUnit = (v) => { const s = String(v), i = s.indexOf('.'); return 0.5 * Math.pow(10, -(i < 0 ? 0 : s.length - i - 1)) * (1 + 1e-7); };
const near = (assert, got, want, m, tol) => { const t = tol == null ? halfUnit(want) : tol; assert.ok(typeof got === 'number' && Math.abs(got - want) <= t, m + ': ' + got + ' vs ' + want + ' (tol ' + t + ')'); };
function pctFrom35() {
  const src = fs.readFileSync(path.join(__dirname, '..', '35-rta-dca.js'), 'utf8');
  const m = src.match(/function _pct\(sorted, q\) \{[\s\S]*?\n\}/);
  if (!m) throw new Error('function _pct not found in 35-rta-dca.js');
  return new Function(m[0] + '\nreturn _pct;')();   // eslint-disable-line no-new-func
}
// a clone of a fixture well with a 7" casing from surface over the tubing (the fixtures have casing below the tubing only)
function withCasing(k) {
  const M = J(S.FIX[k]), strs = M.well.strings, top = strs[strs.length - 1].topMd;
  strs.push({ kind: 'casing', tubKey: null, rough: 0.0006, topMd: 0, botMd: top, id: 6.276, od: 7, wall: 0.362 });
  return M;
}
// a stub solver: q = 2·(p̄r − 1,500) (WCD-MC-2), one stable root, a traverse top row with the given velocity
function stubSolve(W, opt) {
  const o = opt || {};
  const calls = [];
  W.WTS_wp_system = Object.assign({}, W.WTS_wp_system, {
    solve(M) {
      calls.push({ pr: M.res.pr, thp: M.system.thp_psig });
      if (o.failBelow && M.res.pr < o.failBelow) return { ok: false, code: 'UNSTABLE_ONLY', errors: ['Only statically unstable intersections.'], warnings: [] };
      const q = 2 * (M.res.pr - 1500);
      const row = { md: 0, p: M.system.thp_psig + 14.696, t: 100 };
      if (o.vm) row.vm = typeof o.vm === 'function' ? o.vm(M.system.thp_psig) : o.vm;
      return { ok: true, op: { q, p: 1500, stable: true }, traverse: { profile: [row, { md: 100, p: row.p + 5, t: 101 }] }, rates: { qg: o.qg || q }, I: { aof: 6000 }, warnings: [] };
    },
  });
  return calls;
}
function run(job) { let s, k = 0; do { s = job.step(); k++; } while (!s.done && k < 100000); return job.result(); }

module.exports = [
  {
    name: 'WCD1 WCD-W1…W6: choke out, THP 0, flowline [], node bottom, lift off, restrictions dropped / kept, zero skin (Darcy only), tubing / annulus path; the stored model is untouched',
    wp: WP,
    run(app, assert) {
      const W = app.win, C = W.WTS_wp_wcd;
      assert.ok(C && !C.NOT_BUILT, 'WTS_wp_wcd built');
      const M = J(S.FIX.oilWell);
      M.well.restrictions = [{ kind: 'nipple', md: 3000, id: 1.875 }];
      M.lift = Object.assign({}, M.lift || {}, { type: 'gaslift' });
      const before = JSON.stringify(M), Mw = app.toWin(M);
      const t = C.model(Mw, 'tubing', {});
      assert.ok(t.ok, JSON.stringify(t.errors));
      assert.strictEqual(JSON.stringify(Mw), before, 'the input model is not mutated');
      const X = t.M;
      assert.strictEqual(X.surface.choke.present, false, 'W1 choke out of line');
      assert.strictEqual(X.system.thp_psig, 0, 'W1 THP 0 psig');
      assert.strictEqual(X.system.mode, 'rate');
      assert.deepStrictEqual(J(X.surface.flowline), [], 'W1 flowline removed');
      assert.strictEqual(X.system.node, 'bottom');
      assert.strictEqual(X.well.path, 'tubing', 'W2');
      assert.strictEqual(X.lift.type, 'none', 'lift off');
      assert.ok(t.notes.some((n) => n.code === 'WCD_LIFT_OFF'));
      assert.deepStrictEqual(J(X.well.restrictions), [], 'W5 restrictions dropped');
      assert.strictEqual(C.model(Mw, 'tubing', { keepRestrictions: true }).M.well.restrictions.length, 1, 'W5 keep restrictions');
      assert.strictEqual(C.model(Mw, 'annulus', {}).M.well.path, 'annulus', 'W3');
      const zs = C.model(Mw, 'tubing', { zeroSkin: true });
      assert.ok(zs.notes.some((n) => n.code === 'WCD_VAR_UNSUPPORTED'), 'W6 zero skin off for the pi inflow model (VARS message)');
      const D = J(S.FIX.oilWell); D.res.model = 'darcyOil'; D.res.params = { k: 50, h: 40, rw: 0.354, re: 1490, S: 6 };
      const zd = C.model(app.toWin(D), 'tubing', { zeroSkin: true });
      assert.strictEqual(zd.M.res.params.S, 0, 'W6 skin 0 on a Darcy model');
      // a frozen model straight from WTS_wp_model.read() works too
      const Mf = W.WTS_wp_model.read();
      assert.ok(Object.isFrozen(Mf) && C.model(Mf, 'tubing', {}).ok, 'frozen model accepted (cloned)');
      assert.strictEqual(C.model(Mw, 'sideways', {}).code, 'WCD_PATH');
    },
  },
  {
    name: 'WCD2 open hole: tubing removed + pseudo-string (od present, casing kind, shoe → TD); relaxation and enthalpy temperature solve on it; "casing, string out" without a hole size / shoe',
    wp: WP,
    run(app, assert) {
      const C = app.win.WTS_wp_wcd, SY = app.win.WTS_wp_system;
      const M = withCasing('oilWell'), Mw = app.toWin(M);
      const o = C.model(Mw, 'openhole', { paths: { openhole: { on: true, w: 1, holeId_in: 6.125, shoeMd: 7700 } } });
      assert.ok(o.ok && o.label === 'open hole', o.label);
      const strs = J(o.M.well.strings);
      assert.ok(!strs.some((s) => s.kind === 'tubing'), 'every tubing string removed');
      const ph = strs.filter((s) => s.wcdOpenHole)[0];
      assert.ok(ph && ph.kind === 'casing' && ph.id === 6.125 && ph.od > ph.id && ph.topMd === 7700 && ph.botMd === 8100 && ph.rough === 0.06, 'pseudo-string ' + JSON.stringify(ph));
      const W = app.win.WTS_wp_well.build(o.M.well, { res: o.M.res });
      assert.ok(W.ok && W.strings.some((s) => s.id === 6.125), 'the well engine keeps the pseudo-string (od > id)');
      ['relax', 'enthalpy'].forEach((mode) => {
        const X = J(o.M); X.well.heat = Object.assign({}, X.well.heat || {}, { mode }); X.system.thp_psig = 10;
        const R = SY.solve(app.toWin(X));
        assert.ok(R && R.ok && R.op && R.op.q > 0, mode + ' temperature solves on the open-hole path: ' + (R && R.errors && R.errors[0]));
      });
      const c = C.model(Mw, 'openhole', {});
      assert.ok(c.ok && c.label === 'casing, string out' && c.notes.some((n) => n.code === 'WCD_NO_HOLE'), 'no hole size → casing, string out');
      assert.ok(!c.M.well.strings.some((s) => s.wcdOpenHole), 'no pseudo-string');
      const d = C.model(Mw, 'openhole', { paths: { openhole: { on: true, w: 1, holeId_in: 6.125, shoeMd: 9000 } } });
      assert.strictEqual(d.label, 'casing, string out', 'a shoe at or below TD gives no open hole');
    },
  },
  {
    name: 'WCD3 WCD-MC-1 tri p̄r draws, WCD-MC-3 lognormal first draw, fixed key order (none draws nothing); WCD-PCT = the 35-rta-dca.js _pct text',
    wp: WP,
    run(app, assert) {
      const C = app.win.WTS_wp_wcd, R1 = MC.MC1_tri_pr_psia;
      const u = app.win.PRiSM_rng(MC.seed); MC.u.forEach((x, i) => near(assert, u(), x, 'PRiSM_rng(1) u' + i, 5e-9));
      const tri = { key: 'pr', dist: 'tri', lo: R1.lo, mode: R1.mode, hi: R1.hi };
      const a = C.sample(app.toWin({ unc: [tri] }), 5, MC.seed);
      a.forEach((x, i) => { near(assert, x.pr, R1.draws[i], 'MC-1 draw ' + i); assert.strictEqual(x.kmult, null); });
      const L = MC.MC3_logn, b = C.sample(app.toWin({ unc: [{ key: 'kmult', dist: 'logn', p90: L.p90, p10: L.p10 }] }), 1, MC.seed)[0];
      near(assert, b.kmult, L.x1, 'MC-3 x1');
      // key order: wc listed first in the spec still draws after pr; a 'none' row draws nothing
      const c = C.sample(app.toWin({ unc: [{ key: 'wc', dist: 'uniform', lo: 0, hi: 1 }, { key: 'skin', dist: 'none' }, tri] }), 1, MC.seed)[0];
      near(assert, c.pr, R1.draws[0], 'pr takes u1'); near(assert, c.wc, MC.u[1], 'wc takes u2 (uniform 0…1)', 1e-8);
      assert.strictEqual(c.skin, null);
      const P = pctFrom35(), arrs = [[42], [1, 2, 3, 4, 5], [1, Infinity], [-Infinity, 3, 7], [], [5, 1, 9, 2]];
      arrs.forEach((x) => { const s = x.slice().sort((p, q) => p - q); [0, 0.1, 0.5, 0.6, 0.9, 1].forEach((p) => { const e = P(s, p), g = C.pct(s, p); assert.ok(Object.is(e, g) || (isNaN(e) && isNaN(g)), 'pct ' + JSON.stringify(x) + ' @' + p + ': ' + g + ' vs ' + e); }); });
      assert.strictEqual(C.pct(app.toWin([42]), 0.9), MC.PCT_edge.n1.value);
      assert.strictEqual(C.pct([1, Infinity], 0.9), Infinity, 'W0-C4: the nearer neighbour (∞)');
    },
  },
  {
    name: 'WCD4 WCD-MC-2 stub solver q = 2·(p̄r − 1,500): P90 6,964.412 / P50 7,509.098 / P10 8,026.081 / mean 7,526.723; VARS.pr setter used; failed samples count 0',
    wp: WP,
    run(app, assert) {
      const W = app.win, C = W.WTS_wp_wcd, R2 = MC.MC2_stub, R1 = MC.MC1_tri_pr_psia;
      const calls = stubSolve(W, { vm: 10 });
      let applied = 0; const orig = W.WTS_wp_sens.VARS.pr.apply;
      W.WTS_wp_sens.VARS.pr.apply = function (M, v) { applied++; return orig.call(this, M, v); };
      const spec = { unc: [{ key: 'pr', dist: 'tri', lo: R1.lo, mode: R1.mode, hi: R1.hi }], n: 5, seed: MC.seed };
      const r = run(C.job(app.toWin(S.FIX.oilWell), app.toWin(spec)));
      assert.ok(r.ok, JSON.stringify(r.errors));
      const p = r.paths.filter((x) => x.key === 'tubing')[0];
      assert.strictEqual(r.rateUnit, 'STB/d');
      p.rows.forEach((row, i) => near(assert, row.q, R2.q[i], 'q' + i));
      near(assert, p.mc.P90, R2.P90, 'P90 (10th percentile, low)'); near(assert, p.mc.P50, R2.P50, 'P50'); near(assert, p.mc.P10, R2.P10, 'P10'); near(assert, p.mc.mean, R2.mean, 'mean');
      assert.strictEqual(p.mc.n, 5); assert.strictEqual(p.mc.failed, 0);
      assert.strictEqual(applied, 5 + 1, 'VARS.pr.apply once per sample (+ the one applicability probe on a clone)');
      assert.ok(calls.slice(-5).every((c) => c.thp === p.base.thp_psig), 'samples solved at the base exit pressure');
      assert.strictEqual(p.base.floor, 0, 'the stub flows at 0 psig');
      assert.strictEqual(p.mc.hist.length, 20); assert.strictEqual(p.mc.hist.reduce((s, h) => s + h.n, 0), 5);
      // failed samples: a stub with no root below p̄r 5,000 psia (and none higher up the ladder) → two of five samples fail (4,829.6 and … below)
      stubSolve(W, { vm: 10, failBelow: 5000 });
      const f = run(C.job(app.toWin(S.FIX.oilWell), app.toWin(Object.assign({}, spec, { unc: [{ key: 'pr', dist: 'tri', lo: R1.lo, mode: R1.mode, hi: R1.hi }] })))), fp = f.paths[0];
      // the base model's own p̄r (3,000) fails too, so the path does not flow and every sample counts 0
      assert.strictEqual(fp.ok, false); assert.strictEqual(fp.mc.failed, 5); assert.strictEqual(fp.mc.P50, 0, 'failed samples count as rate 0');
      const M5 = J(S.FIX.oilWell); M5.res.pr = 5300;
      const g = run(C.job(app.toWin(M5), app.toWin(spec))).paths[0];
      assert.strictEqual(g.mc.failed, 1, 'one draw (4,829.6) below 5,000: failed, rate 0');
      assert.strictEqual(g.mc.min, 0);
      assert.ok(g.rows.some((x) => x.failed && x.q === 0));
    },
  },
  {
    name: 'WCD5 WCD-WT-1 weighted rate 0.2·41,000 + 0.5·18,500 + 0.3·27,300 = 25,640 STB/d; weights summing to 0.9 → ✗ (no weighted rate)',
    wp: WP,
    run(app, assert) {
      const C = app.win.WTS_wp_wcd, T = MC.WT1;
      const paths = Object.keys(T.w).map((k) => ({ key: k, on: true, w: T.w[k], mc: { mean: T.mean[k] } }));
      const r = C.weighted(app.toWin(paths));
      assert.ok(r.ok); near(assert, r.q, T.weighted, 'weighted', 1e-6); assert.strictEqual(r.basis, 'mean');
      const bad = paths.map((p) => Object.assign({}, p, { w: p.key === 'tubing' ? 0.4 : p.w }));
      const b = C.weighted(app.toWin(bad));
      assert.strictEqual(b.ok, false); assert.strictEqual(b.code, 'WCD_WEIGHTS'); near(assert, b.sum, T.badWeightsSum, 'sum', 1e-12);
      assert.strictEqual(b.q, undefined, 'no weighted rate');
      const off = paths.map((p) => Object.assign({}, p, p.key === 'annulus' ? { on: false } : {}));
      assert.strictEqual(C.weighted(app.toWin(off)).ok, false, 'only the paths that are on count (0.7)');
      assert.ok(C.weighted(app.toWin([{ key: 'tubing', on: true, w: 1.0005, mc: { mean: 5 } }])).ok, 'inside ± 0.001');
    },
  },
  {
    name: 'WCD6 base on the nodal solve: exit floor ladder (W0-C3; ≤ 12 solves per path), exit velocity from the traverse (W53-C9), sandface AOF; regression pins (expected:null, measured)',
    wp: WP,
    run(app, assert) {
      const C = app.win.WTS_wp_wcd, E = F.EXIT_FLOOR;
      assert.deepStrictEqual(J(C.LADDER), E.ladder_psig); assert.strictEqual(C.CLIMB, E.sampleMaxClimb);
      const o = C.base(app.toWin(S.FIX.oilWell), app.toWin({}));
      assert.ok(o.ok, JSON.stringify(o.errors));
      assert.strictEqual(o.paths.length, 1, 'default spec: tubing only');
      const p = o.paths[0];
      assert.strictEqual(p.floor, E.measured.oilWell.floor_psig, 'oil floor (Wave 0 measured 10 psig)');
      assert.ok(p.notes.some((n) => n.code === E.code), 'flagged ' + E.code);
      assert.ok(o.solves <= E.maxSolves, o.solves + ' solves');
      near(assert, p.q, 1816.06, 'oil tubing rate at the floor (regression pin)', 2);
      assert.strictEqual(p.exit.vSrc, 'traverse', 'W53-C9: vm of the top traverse row');
      assert.ok(p.exit.mach > 0 && p.exit.mach < 1 && p.exit.sonic === false, 'subsonic (oil: warning only)');
      assert.ok(o.aof > p.q, 'sandface AOF ' + o.aof + ' above the rate (upper bound)');
      assert.ok(p.R && p.R.ok, 'base hands the solve back');
      const g = C.base(app.toWin(S.FIX.gasWell), app.toWin({}));
      assert.strictEqual(g.rateUnit, 'Mscf/d');
      const gp = g.paths[0];
      assert.strictEqual(gp.floor, E.measured.gasWell.floor_psig, 'gas floor (Wave 0 measured 75 psig)');
      near(assert, gp.q, 15077.6, 'gas tubing rate at the floor (regression pin)', 10);
      assert.ok(gp.exit.c > 0 && gp.exit.mach < 1 && !gp.exit.sonic, 'speed of sound from WTS_gaspvt_state; subsonic at the floor (Mach ' + gp.exit.mach + ')');
      assert.ok(g.solves <= E.maxSolves);
      // annulus without casing over the tubing → the path does not flow, with the reason
      const a = C.base(app.toWin(S.FIX.oilWell), app.toWin({ paths: { tubing: { on: true, w: 0.5 }, annulus: { on: true, w: 0.5 } } }));
      const ap = a.paths.filter((x) => x.key === 'annulus')[0];
      assert.ok(a.ok && ap.ok === false && /casing/i.test(ap.reason), 'annulus reason: ' + ap.reason);
    },
  },
  {
    name: 'WCD7 job (n = 8): same seed → same result, cancel, injector / water refusal, kmult and skin off on a non-Darcy IPR, kmult applied on a Darcy IPR',
    wp: WP,
    run(app, assert) {
      const W = app.win, C = W.WTS_wp_wcd;
      const spec = { unc: [{ key: 'pr', dist: 'uniform', lo: 2800, hi: 3200 }, { key: 'kmult', dist: 'logn', p90: 0.5, p10: 2 }, { key: 'gor', dist: 'tri', lo: 400, mode: 500, hi: 650 }], n: 8, seed: 3 };
      const a = run(C.job(app.toWin(S.FIX.oilWell), app.toWin(spec))), b = run(C.job(app.toWin(S.FIX.oilWell), app.toWin(spec)));
      const strip = (r) => JSON.stringify(Object.assign({}, r, { ms: 0 }));
      assert.strictEqual(strip(a), strip(b), 'deterministic');
      assert.ok(a.ok && a.paths[0].mc.n === 8, 'n = 8');
      assert.ok(a.warnings.some((w) => w.code === 'WCD_VAR_UNSUPPORTED' && /^kmult/.test(w.msg)), 'kmult off on the pi IPR');
      assert.ok(a.paths[0].rows.every((r) => r.inputs.kmult === null && r.inputs.pr !== null && r.inputs.gor !== null), 'kmult draws nothing');
      assert.ok(a.paths[0].mc.P90 <= a.paths[0].mc.P50 && a.paths[0].mc.P50 <= a.paths[0].mc.P10, 'P90 ≤ P50 ≤ P10');
      assert.ok(a.weighted && Math.abs(a.weighted.q - a.paths[0].mc.mean) < 1e-9, 'one path, weight 1');
      assert.strictEqual(a.verified, false); assert.strictEqual(a.label, F.LABEL); assert.ok(/not a regulatory submission/.test(a.screening));
      const j = C.job(app.toWin(S.FIX.oilWell), app.toWin(spec)); j.step(); j.step(); j.cancel(); const c = run(j);
      assert.strictEqual(c.code, 'CANCELLED', 'cancel');
      const I = J(S.FIX.oilWell); I.fluid.type = 'waterinj';
      assert.strictEqual(run(C.job(app.toWin(I), app.toWin(spec))).code, 'WCD_INJECTOR');
      assert.strictEqual(C.model(app.toWin(I), 'tubing', {}).code, 'WCD_INJECTOR');
      const Wt = J(S.FIX.oilWell); Wt.fluid.type = 'water';
      assert.strictEqual(C.base(app.toWin(Wt), app.toWin({})).code, 'WCD_FLUID');
      // Darcy IPR: kmult multiplies k·h through VARS.kh (stub solver records k)
      const D = J(S.FIX.oilWell); D.res.model = 'darcyOil'; D.res.params = { k: 50, h: 40, rw: 0.354, re: 1490, S: 6 };
      const seen = [];
      W.WTS_wp_system = Object.assign({}, W.WTS_wp_system, { solve(M) { seen.push(M.res.params.k); return { ok: true, op: { q: 100 * M.res.params.k, p: 1000, stable: true }, traverse: { profile: [{ md: 0, p: 14.7, t: 90, vm: 1 }] }, rates: {}, warnings: [] }; } });
      const k = run(C.job(app.toWin(D), app.toWin({ unc: [{ key: 'kmult', dist: 'uniform', lo: 0.5, hi: 1.5 }], n: 4, seed: 1 })));
      const ks = k.paths[0].rows.map((r) => r.inputs.kmult);
      seen.slice(-4).forEach((kk, i) => near(assert, kk, 50 * ks[i], 'k = 50 · kmult (sample ' + i + ')', 1e-9));
      assert.ok(!k.warnings.some((w) => w.code === 'WCD_VAR_UNSUPPORTED'), 'kmult applies on darcyOil');
    },
  },
  {
    name: 'WCD8 R-EXIT sonic rule on a stub gas traverse: v > c at the floor → exit pressure raised by bisection to v = c (|Δ| < 0.5 psi); computed velocity fallback; oil only warns',
    wp: WP,
    run(app, assert) {
      const W = app.win, C = W.WTS_wp_wcd;
      const st = W.WTS_gaspvt_state(0.65, 100 + 14.696, 100, 0, 0, 0);
      assert.ok(st && st.c > 0, 'speed of sound (W53-C2)');
      const c0 = st.c;
      // exit velocity falls with the exit pressure: v = 2·c at 0 psig, v = c near 100 psig (speed of sound nearly constant in p)
      stubSolve(W, { vm: (thp) => c0 * 2 * 100 / (100 + thp) });
      const G0 = J(S.FIX.gasWell); G0.res.pr = 5000;
      const b = C.base(app.toWin(G0), app.toWin({}));
      const p = b.paths[0];
      assert.ok(p.exit.sonic === true, 'flagged sonic');
      assert.ok(p.exit.mach <= 1 + 1e-9 && p.exit.mach > 0.98, 'v ≈ c at the raised exit pressure: Mach ' + p.exit.mach);
      assert.ok(p.thp_psig > 50 && p.thp_psig < 200, 'exit pressure raised to ' + p.thp_psig);
      assert.ok(p.notes.some((n) => n.code === 'WCD_SONIC'));
      assert.ok(b.solves <= 2 + 30, 'bisection ≤ 30 extra solves: ' + b.solves);
      // no vm on the traverse row → q·Bg/A (vSrc computed)
      stubSolve(W, { qg: 5000 });
      const cpt = C.base(app.toWin(G0), app.toWin({})).paths[0];
      assert.strictEqual(cpt.exit.vSrc, 'computed'); assert.ok(cpt.exit.v > 0, 'computed velocity ' + cpt.exit.v);
      // oil: a warning only
      stubSolve(W, { vm: c0 * 3 });
      const oil = C.base(app.toWin(S.FIX.oilWell), app.toWin({})).paths[0];
      assert.ok(oil.exit.sonic === false && oil.notes.some((n) => n.code === 'WCD_SONIC_OIL') && oil.thp_psig === 0, 'oil: warning, exit pressure kept');
    },
  },
];
