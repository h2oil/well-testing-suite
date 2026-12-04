// 4.7 — ▶ Analyse model ranking: identifiability and evidence of the extra behaviour
// (audit prism-02, prism-03, prism-13). Independent synthetic build-up: line source + skin,
// infinite reservoir (k 25 md, h 50 ft, φ 0.15, μ 0.8 cp, B 1.2, ct 1.5e-5 1/psi, rw 0.3 ft,
// S 4, q 600 STB/d, tp 48 h, 96 h shut-in, 120 points), optional sealing fault by an image
// well, optional uniform noise ±amp/2 psi (Park-Miller generator, fixed seed).
'use strict';

const WP = 'P47R';

function E1(x) {
  if (x < 1) { let s = -0.5772156649 - Math.log(x), t = 1; for (let k = 1; k < 80; k++) { t *= -x / k; s -= t / k; } return s; }
  let b = x + 1, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 300; i++) { const a = -i * i; b += 2; d = 1 / (a * d + b); c = b + a / c; const del = c * d; h *= del; if (Math.abs(del - 1) < 1e-13) break; }
  return h * Math.exp(-x);
}
function synth(amp, seed, faultFt) {
  const A = 70.6 * 600 * 1.2 * 0.8 / (25 * 50), c = 948.1 * 0.15 * 0.8 * 1.5e-5 / 25;
  const pd = (t) => t <= 0 ? 0 : A * (E1(c * 0.09 / t) + 8) + (faultFt ? A * E1(c * 4 * faultFt * faultFt / t) : 0);
  const ls = (a, b, n) => Array.from({ length: n }, (_, i) => Math.pow(10, a + (b - a) * i / (n - 1)));
  const tDD = ls(-2, Math.log10(48), 40); tDD[39] = 48;
  const tBU = ls(-3, Math.log10(96), 80).map((x) => 48 + x);
  let sd = seed; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 - 0.5; };
  const t = tDD.concat(tBU), q = t.map((v) => v <= 48 ? 600 : 0);
  const p = t.map((v) => 5000 - pd(v) + (v > 48 ? pd(v - 48) : 0) + amp * rnd());
  return { t, p, q };
}
async function settle(app, promise, maxMs) {
  let done = false, value, error;
  promise.then((v) => { done = true; value = v; }, (e) => { done = true; error = e; });
  for (let t = 0; !done && t < (maxMs || 600000); t += 20) await app.flushAsync(20);
  if (!done) throw new Error('promise did not settle');
  if (error) throw error;
  return value;
}
async function analyse(app, amp, seed, faultFt) {
  const w = app.win;
  app.openPRiSM();
  await app.flushAsync(200);
  w.PRiSM_commitDataset(app.toWin(synth(amp, seed, faultFt)), app.toWin({ source: 'paste', name: 'synthBU' }));
  w.PRiSM_setWell(app.toWin({ fluidType: 'oil', q: 600, Bo: 1.2, mu_o: 0.8, ct: 1.5e-5, h: 50, phi: 0.15, rw: 0.3, testType: 'auto' }), app.toWin({ source: 'user' }));
  let rail = app.el('prism_rail');
  if (!rail) { rail = app.document.createElement('div'); rail.id = 'prism_rail'; app.el('pgBody').appendChild(rail); }
  const res = await settle(app, w.PRiSM_analyse({ goto: false }));
  return { res, fit: w.PRiSM_getLastFit(), rail, am: w.PRiSM_state.autoMatch, interp: w.PRiSM_state.interp };
}

module.exports = [
  {
    name: 'prism-03: clean infinite-acting build-up — homogeneous adopted; degenerate double porosity and the x_f-at-bound fracture collapse below it',
    wp: WP, timeoutMs: 180000,
    async run(app, assert) {
      const r = await analyse(app, 0, 1, 0);
      assert.ok(r.res.ok, r.res.error);
      // Before 4.7: doublePorosity adopted (ω 0.998, λ 4.9e-9); ranked infiniteFrac first (x_f 1 ft at its bound).
      assert.equal(r.fit.modelKey, 'homogeneous');
      assert.near(r.fit.phys.k, 25, 0.5, 'k');
      assert.near(r.fit.phys.S, 4, 0.1, 'S');
      const ranked = Array.from(r.am.ranked);
      assert.equal(ranked[0].modelKey, 'homogeneous', 'race leader');
      const dp = ranked.find((x) => x.modelKey === 'doublePorosity');
      if (dp) assert.equal(dp.collapsedTo, 'homogeneous', 'ω ≈ 1 double porosity collapses');
      const ff = ranked.find((x) => x.modelKey === 'infiniteFrac');
      if (ff) assert.equal(ff.collapsedTo, 'homogeneous', 'fracture with undetermined x_f collapses');
      assert.includes(r.rail.textContent, 'Homogeneous');
    },
  },
  {
    name: 'prism-02: ±0.5 psi noise on infinite-acting data — no "boundary detected"; the fault is listed as possible, not adopted',
    wp: WP, timeoutMs: 180000,
    async run(app, assert) {
      const r = await analyse(app, 1, 1, 0);
      assert.ok(r.res.ok, r.res.error);
      // Before 4.7: linearBoundary adopted (dF 1,170 ft ≈ r_inv 1,185 ft), headline "· boundary detected".
      assert.equal(r.fit.modelKey, 'homogeneous');
      const head = (r.interp && r.interp.headline) || '';
      assert.ok(!/boundary detected/.test(head), 'headline: ' + head);
      assert.ok(r.res.warnings.some((m) => /Single fault not adopted: .*not seen/.test(m)), 'warning explains the collapse: ' + JSON.stringify(r.res.warnings));
      assert.includes(r.rail.textContent, 'Possible');
      const lb = Array.from(r.am.ranked).find((x) => x.modelKey === 'linearBoundary');
      assert.ok(lb && lb.evidence && lb.evidence.seen === false && lb.possible === true, 'evidence recorded on the row');
      // no false "AIC prefers homogeneous by ΔAIC" (the fault has the lower AIC; homogeneous leads by parsimony)
      assert.ok(!Array.from((r.interp && r.interp.cautions) || []).some((m) => /AIC prefers Homogeneous/i.test(m)), 'cautions: ' + JSON.stringify(r.interp && r.interp.cautions));
      assert.ok(!(r.fit.dAIC > 0), 'leader ΔAIC 0, got ' + r.fit.dAIC);
    },
  },
  {
    name: 'true positive kept: a sealing fault at 350 ft (0.3 r_inv) with the same ±0.5 psi noise is still adopted, dF within 10 %',
    wp: WP, timeoutMs: 180000,
    async run(app, assert) {
      const r = await analyse(app, 1, 1, 350);
      assert.ok(r.res.ok, r.res.error);
      assert.equal(r.fit.modelKey, 'linearBoundary');
      const dF = r.fit.phys.distances_ft && r.fit.phys.distances_ft.dF;
      assert.within(dF, 315, 385, 'fault distance (ft)');
      const lb = Array.from(r.am.ranked).find((x) => x.modelKey === 'linearBoundary');
      assert.ok(lb.evidence && lb.evidence.seen === true, 'derivative departure seen over ≥ 0.5 log cycle');
      assert.ok(lb.evidence.span >= 0.5, 'span ' + lb.evidence.span);
    },
  },
  {
    name: 'prism-13: a storage coefficient the data cannot determine is held fixed, marked on the rail, and not shown as ±%',
    wp: WP, timeoutMs: 180000,
    async run(app, assert) {
      const r = await analyse(app, 3, 1, 0);
      assert.ok(r.res.ok, r.res.error);
      assert.equal(r.fit.modelKey, 'homogeneous');
      assert.ok(Array.from(r.fit.heldFixed || []).indexOf('C') >= 0, 'C held fixed');
      assert.ok(r.res.warnings.some((m) => /C not determined by the data: held at the fitted value/.test(m)));
      const txt = r.rail.textContent;
      assert.includes(txt, 'held fixed — not determined by the data');
      assert.ok(!/C_D [0-9.]+ ±[0-9,]+%/.test(txt), 'no ±% on an undetermined C: ' + txt.slice(0, 400));
      const und = app.win.PRiSM_undeterminedKeys(app.toWin({ phys: { k: 10, S: 2, C: 1e-3 }, ci95: { C: [-1e-2, 1.2e-2], k: [9, 11] }, identifiable: { k: true, C: true } }));
      assert.deepEqual(Array.from(und), ['C'], 'a 95 % interval wider than the value counts as undetermined');
    },
  },
  {
    name: 'true positive kept: real double porosity (ω 0.05, λ 1e-6, ±0.5 psi noise) leads with its evidence seen; not collapsed',
    wp: WP, timeoutMs: 180000,
    async run(app, assert) {
      const w = app.win;
      app.openPRiSM();
      await app.flushAsync(100);
      const well = { fluidType: 'oil', q: 600, Bo: 1.2, mu_o: 0.8, ct: 1.5e-5, h: 50, phi: 0.15, rw: 0.3, testType: 'auto' };
      const d = synth(0, 1, 0);
      w.PRiSM_commitDataset(app.toWin(d), app.toWin({ source: 'paste', name: 'x' }));
      w.PRiSM_setWell(app.toWin(well), app.toWin({ source: 'user' }));
      // the build-up Δp of the double-porosity model (same rate history) on the same times, plus noise
      const ad = w.PRiSM_getAnalysisData();
      const pm = w.PRiSM_physicalModel('doublePorosity', w.PRiSM_getWell(), ad, app.toWin({ isolated: true }));
      const dp = pm.dp(ad.t, app.toWin({ k: 25, C: 2e-5, S: 4, omega: 0.05, lambda: 1e-6, interporosityMode: 'pss' }));
      let sd = 1; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 - 0.5; };
      const p = d.p.slice(), pw = p[d.t.indexOf(48)]; let j = 0;
      for (let i = 0; i < d.t.length; i++) if (d.t[i] > 48) p[i] = pw + dp[j++] + rnd();
      w.PRiSM_commitDataset(app.toWin({ t: d.t, p, q: d.q }), app.toWin({ source: 'paste', name: 'dpor' }));
      w.PRiSM_setWell(app.toWin(well), app.toWin({ source: 'user' }));
      const r = await settle(app, w.PRiSM_autoMatch(app.toWin({ candidates: ['homogeneous', 'doublePorosity', 'linearBoundary', 'infiniteFrac'], topN: 8, maxIter: 40, silent: true })));
      const top = r.ranked[0];
      assert.equal(top.modelKey, 'doublePorosity');
      assert.ok(!top.collapsedTo, 'not collapsed');
      assert.ok(top.evidence && top.evidence.seen === true, 'dip seen over ' + (top.evidence && top.evidence.span) + ' log cycle');
      assert.near(top.params.omega, 0.05, 0.01, 'ω'); assert.near(top.phys.k, 25, 0.5, 'k');
    },
  },
];
