// 5.0 lane L6 — 13-auto-match.js items: C11 (O(n) Bourdet operator of the race, bit-identical) and audit prism-14 (▶ Analyse on
// near-clean build-ups dominated by storage adopted a fault at 2× k or a skin-sized radial composite: the homogeneous parent
// did not converge from its default start and an unconverged parent skipped every collapse).
//
//   AM1  C11: PRiSM_autoMatchBourdet equals the 4.8 outward-walking loop (copied below) bit for bit on monotone, duplicate,
//        unsorted, NaN and x ≤ 0 abscissas, L = 0 / 0.1 / 0.15 / 0.5; at 50,000 points over two log cycles (a dense gauge record) its cost grows linearly (4× the points ≤ 6× the time; the 4.8 loop ≈ 12×) and it is ≥ 2× faster.
//        (The operator is not exported on the 4.8 tree, so this case cannot run there; its numbers equal the old loop's.)
//   AM2–AM5 prism-14: an INDEPENDENT synthetic build-up (WTS_buildup.synth.pwd — its own Laplace kernels, Stehfest N = 16 and
//        wellbore storage / skin fold, never the PRiSM model registry): k 1 md, h 50 ft, φ 0.15, μ 0.8 cp, B 1.2, ct 1.5e-5 1/psi,
//        rw 0.3 ft, q 50 STB/d, C_D 4,137 (C = 0.0469 bbl/psi; end of storage t_D ≈ (60 + 3.5 S) C_D ≈ 197 h at S 5 — after
//        the 96 h shut-in, so storage dominates the whole test), tp 48 h, 120 points, p_i 5,000 psia, uniform noise ±amp/2 (Park–
//        Miller, fixed seed). Hand check of the scales: A = 141.2 q B μ / (k h) = 141.2 × 50 × 1.2 × 0.8 / 50 = 135.6 psi per
//        unit p_D; t_D / t = 0.0002637 k / (φ μ ct rw²) = 1,628 per hour.
//        4.8 tree (measured): clean S 5 → linearBoundary k 2.00 md, S 9.98 ("dF at its bound"); clean S 0 → radialComposite
//        k 0.906 md (unconverged). Now: homogeneous adopted, k within 15 % of 1 md, the fault / composite collapsed.
'use strict';

const WP = 'L6AM';

function oldLoop(x, y, L) {   // 13-auto-match.js _bourdet as of 4.8 (v5/w0), verbatim logic
  L = (L != null && isFinite(L)) ? Math.max(0, L) : 0.15;
  const n = x.length, d = new Array(n).fill(NaN);
  if (n < 3) return d;
  const lx = x.map((v) => (v > 0 ? Math.log(v) : NaN));
  for (let i = 1; i < n - 1; i++) {
    if (!isFinite(lx[i]) || !isFinite(y[i])) continue;
    let i1 = i - 1, i2 = i + 1;
    if (L > 0) {
      while (i1 > 0 && lx[i] - lx[i1] < L) i1--;
      while (i2 < n - 1 && lx[i2] - lx[i] < L) i2++;
    }
    const dl1 = lx[i] - lx[i1], dl2 = lx[i2] - lx[i], dlT = lx[i2] - lx[i1];
    if (!(dl1 > 0) || !(dl2 > 0) || !(dlT > 0)) continue;
    d[i] = (y[i] - y[i1]) / dl1 * (dl2 / dlT) + (y[i2] - y[i]) / dl2 * (dl1 / dlT);
  }
  return d;
}
const bits = (a) => Array.from(a, (v) => (Number.isNaN(v) ? 'NaN' : Object.is(v, -0) ? '-0' : String(v)));

const ls = (a, b, n) => Array.from({ length: n }, (_, i) => Math.pow(10, a + (b - a) * i / (n - 1)));
function lowk(app, S0, amp, seed) {
  const SY = app.win.WTS_buildup.synth;
  const q = 50, Bo = 1.2, mu = 0.8, ct = 1.5e-5, h = 50, phi = 0.15, rw = 0.3, k = 1, Cd = 4137;
  const A = 141.2 * q * Bo * mu / (k * h), tDf = 0.0002637 * k / (phi * mu * ct * rw * rw);
  const tp = 48, tDD = ls(-2, Math.log10(tp), 40); tDD[39] = tp;
  const t = tDD.concat(ls(-3, Math.log10(96), 80).map((x) => tp + x));
  const pd = (tt) => (tt <= 0 ? 0 : SY.pwd('homogeneous', { Cd, S: S0 }, [tt * tDf])[0]);
  let sd = seed; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 - 0.5; };
  const p = t.map((v) => 5000 - A * pd(v) + (v > tp ? A * pd(v - tp) : 0) + amp * rnd());
  return { ds: { t, p, q: t.map((v) => (v <= tp ? q : 0)) }, well: { fluidType: 'oil', q, Bo, mu_o: mu, ct, h, phi, rw, testType: 'auto' }, A, tDf };
}
async function settle(app, promise) {
  let done = false, v, e;
  promise.then((x) => { done = true; v = x; }, (x) => { done = true; e = x; });
  for (let t = 0; !done && t < 900000; t += 20) await app.flushAsync(20);
  if (e) throw e;
  return v;
}
async function analyse(app, S0, amp, seed) {
  const w = app.win, L = lowk(app, S0, amp, seed);
  app.openPRiSM(); await app.flushAsync(200);
  w.PRiSM_commitDataset(app.toWin(L.ds), app.toWin({ source: 'paste', name: 'lowk' }));
  w.PRiSM_setWell(app.toWin(L.well), app.toWin({ source: 'user' }));
  let rail = app.el('prism_rail');
  if (!rail) { rail = app.document.createElement('div'); rail.id = 'prism_rail'; app.el('pgBody').appendChild(rail); }
  const res = await settle(app, w.PRiSM_analyse({ goto: false }));
  return { res, fit: w.PRiSM_getLastFit(), am: w.PRiSM_state.autoMatch, L };
}
function check(assert, r, what) {
  assert.ok(r.res.ok, what + ': ' + r.res.error);
  assert.strictEqual(r.fit.modelKey, 'homogeneous', what + ': adopted ' + r.fit.modelKey + ' (k ' + (r.fit.phys && r.fit.phys.k) + ')');
  assert.ok(Math.abs(r.fit.phys.k - 1) <= 0.15, what + ': k ' + r.fit.phys.k.toFixed(3) + ' md within 15 % of 1 md');
  const ranked = Array.from(r.am.ranked);
  assert.strictEqual(ranked[0].modelKey, 'homogeneous', what + ': race leader ' + ranked[0].modelKey);
  ranked.filter((x) => ['linearBoundary', 'radialComposite'].includes(x.modelKey) && x.converged !== false && (x.undeterminedShape || []).length)
    .forEach((x) => assert.strictEqual(x.collapsedTo, 'homogeneous', what + ': ' + x.modelKey + ' collapses'));
}

module.exports = [
  {
    name: 'AM1 C11: the race Bourdet operator is O(n) and bit-identical to the 4.8 loop (monotone, duplicate, unsorted, NaN, x ≤ 0; L 0 – 0.5)',
    wp: WP,
    run(app, assert) {
      const B = app.win.PRiSM_autoMatchBourdet;
      assert.strictEqual(typeof B, 'function', 'operator exported');
      const y = (x) => x.map((v, i) => 100 * Math.log(1 + (v > 0 ? v : 0.01)) + 0.37 * Math.sin(i * 1.7));
      const sets = {
        mono: ls(-3, 2, 200),
        dup: ls(-3, 2, 120).flatMap((v, i) => (i % 9 === 0 ? [v, v] : [v])),
        unsorted: ls(-2, 1, 80).map((v, i) => (i % 13 === 5 ? v * 1.9 : v)),
        nan: ls(-2, 1, 80).map((v, i) => (i === 33 ? NaN : v)),
        nonpos: [0, -1].concat(ls(-2, 1, 60)),
        short: [1, 2],
      };
      Object.keys(sets).forEach((nm) => {
        const x = sets[nm], yy = y(x);
        if (nm === 'nan') yy[40] = NaN;
        [0, 0.1, 0.15, 0.5, undefined].forEach((L) => {
          assert.deepStrictEqual(bits(B(x, yy, L)), bits(oldLoop(x, yy, L)), nm + ' L=' + L);
        });
      });
      const xb = ls(-1, 1, 50000), yb = y(xb);   // a dense gauge record: ≈ 1,600 points in each half window
      const oldInApp = app.evalInApp('(' + oldLoop.toString() + ')');   // the same realm as the operator, for a fair timing
      oldInApp(xb, yb, 0.15); B(xb, yb, 0.15);                         // warm both
      // best of 5 per side (both pure): scheduler / GC noise on a shared runner only adds time, so the minimum of each side is its cost (ratio threshold unchanged)
      let a, b, tOld = Infinity, tNew = Infinity;
      for (let k = 0; k < 5; k++) {
        const t0 = process.hrtime.bigint(); const ra = oldInApp(xb, yb, 0.15); const t1 = process.hrtime.bigint();
        const rb = B(xb, yb, 0.15); const t2 = process.hrtime.bigint();
        tOld = Math.min(tOld, Number(t1 - t0)); tNew = Math.min(tNew, Number(t2 - t1));
        if (k === 0) { a = ra; b = rb; }
      }
      assert.deepStrictEqual(bits(b), bits(a), '50k points');
      // O(n) is checked by growth, which does not depend on the processor: 4× the points (same range, so 4× the points in each window)
      // costs ≈ 4× for an O(n) operator and ≈ 12–16× for the 4.8 windowed loop (measured 4.0 / 12–13 in the container). The old fixed
      // "≥ 5× faster at 50k" read 10× in the container but 4.2–4.6× on CI runners (a hardware ratio, not a complexity check).
      const tm = (f, n) => { const xs = ls(-1, 1, n), ys = y(xs); f(xs, ys, 0.15); let m = Infinity; for (let k = 0; k < 5; k++) { const t0 = process.hrtime.bigint(); f(xs, ys, 0.15); m = Math.min(m, Number(process.hrtime.bigint() - t0)); } return m; };
      const gNew = tm(B, 50000) / tm(B, 12500), gOld = tm(oldInApp, 50000) / tm(oldInApp, 12500);
      assert.ok(gNew <= 6, 'O(n): 4× the points costs ' + gNew.toFixed(2) + '× (≤ 6×; the 4.8 loop ' + gOld.toFixed(2) + '×)');
      assert.ok(gOld / gNew >= 2, 'the 4.8 loop grows faster: ' + gOld.toFixed(2) + '× vs ' + gNew.toFixed(2) + '×');
      const ratio = tOld / Math.max(1, tNew);
      assert.ok(ratio >= 2, 'faster than the 4.8 loop at 50k points: ' + ratio.toFixed(1) + '× (≥ 2×)');
    },
  },
  {
    name: 'AM2 prism-14: clean storage-dominated build-up, S 5 (4.8: fault at 2× k adopted) → homogeneous, k within 15 %',
    wp: WP, timeoutMs: 300000,
    async run(app, assert) {
      const r = await analyse(app, 5, 0, 1);
      assert.ok(Math.abs(r.L.A - 135.552) < 1e-9, 'A = 135.552 psi');
      check(assert, r, 'clean S 5');
    },
  },
  {
    name: 'AM3 prism-14: clean storage-dominated build-up, S 0 (4.8: unconverged radial composite adopted) → homogeneous',
    wp: WP, timeoutMs: 300000,
    async run(app, assert) { check(assert, await analyse(app, 0, 0, 1), 'clean S 0'); },
  },
  {
    name: 'AM4 prism-14: ±0.005 psi noise, S 5, seeds 1 and 2 → homogeneous, k within 15 %',
    wp: WP, timeoutMs: 300000,
    async run(app, assert, ctx) {
      check(assert, await analyse(app, 5, 0.01, 1), '±0.005 S 5 seed 1');
      const b = ctx.loadApp({});
      try { check(assert, await analyse(b, 5, 0.01, 2), '±0.005 S 5 seed 2'); } finally { b.dispose(); }
    },
  },
  {
    name: 'AM5 prism-14: ±0.005 psi noise, S 0 → homogeneous, k within 15 %',
    wp: WP, timeoutMs: 300000,
    async run(app, assert) { check(assert, await analyse(app, 0, 0.01, 1), '±0.005 S 0 seed 1'); },
  },
];
