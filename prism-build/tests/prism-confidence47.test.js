// 4.7 "Units, formats and interpretation confidence" — PRiSM lane.
// Audit findings prism-04 (straight-line skin with φ ≥ 1), prism-05 (ct / B / μ ≤ 0 typed in
// Well & Test replaced without a message) and prism-09 (automatic IARF window on noisy data).
// The Analyse model ranking and DFIT have their own files (prism-ranking47, dfit-alpha47).
'use strict';

const WP = 'P47';

// the synthetic build-up of prism-ranking47 (k 25 md, S 4, infinite, 96 h shut-in), uniform noise ±amp/2 psi
function E1(x) {
  if (x < 1) { let s = -0.5772156649 - Math.log(x), t = 1; for (let k = 1; k < 80; k++) { t *= -x / k; s -= t / k; } return s; }
  let b = x + 1, c = 1e300, d = 1 / b, h = d;
  for (let i = 1; i < 300; i++) { const a = -i * i; b += 2; d = 1 / (a * d + b); c = b + a / c; const del = c * d; h *= del; if (Math.abs(del - 1) < 1e-13) break; }
  return h * Math.exp(-x);
}
function synth(amp, seed) {
  const A = 70.6 * 600 * 1.2 * 0.8 / (25 * 50), c = 948.1 * 0.15 * 0.8 * 1.5e-5 / 25;
  const pd = (t) => t <= 0 ? 0 : A * (E1(c * 0.09 / t) + 8);
  const ls = (a, b, n) => Array.from({ length: n }, (_, i) => Math.pow(10, a + (b - a) * i / (n - 1)));
  const tDD = ls(-2, Math.log10(48), 40); tDD[39] = 48;
  const tBU = ls(-3, Math.log10(96), 80).map((x) => 48 + x);
  let sd = seed; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647 - 0.5; };
  const t = tDD.concat(tBU), q = t.map((v) => v <= 48 ? 600 : 0);
  return { t, p: t.map((v) => 5000 - pd(v) + (v > 48 ? pd(v - 48) : 0) + amp * rnd()), q };
}

function setUser(app, patch) {
  app.win.PRiSM_setWell(app.toWin(patch), app.toWin({ source: 'user' }));
}

module.exports = [
  {
    name: 'prism-04: straight-line skin refuses φ ≥ 1 (missing + warning, S and r_inv not reported); φ 0.18 gives S 2.49',
    wp: WP,
    run(app, assert) {
      const w = app.win;
      app.seedSample();
      setUser(app, { phi: 0.18 });
      const ok = w.PRiSM_semilogAnalysis();
      assert.ok(ok.ok, 'valid φ: line found');
      assert.near(ok.S, 2.485, 0.01, 'S at φ 0.18 (demo sample)');
      setUser(app, { phi: 1.5 });
      const W = w.PRiSM_getWell();
      assert.ok(W.missing.indexOf('phi') >= 0, 'core resolver lists φ 1.5 as missing');
      const bad = w.PRiSM_semilogAnalysis();
      // Before 4.7: ok, S 3.549 from φ 1.5 with no warning.
      assert.ok(!Number.isFinite(bad.S), 'no skin from φ ≥ 1, got ' + bad.S);
      assert.ok(!Number.isFinite(bad.rinv), 'no r_inv from φ ≥ 1');
      assert.ok(Array.isArray(bad.missing) && bad.missing.indexOf('phi') >= 0, 'semilog missing lists phi');
      assert.ok(bad.warnings.some((m) => /not a fraction/.test(m)), 'warning names the invalid porosity');
      assert.near(bad.k, ok.k, 1e-9, 'k does not depend on φ');
    },
  },
  {
    name: 'prism-05: ct = 0 typed by the user is invalid (kept, listed, not replaced by the computed ct); blank ct still computes',
    wp: WP,
    run(app, assert) {
      const w = app.win;
      app.seedSample();
      setUser(app, { ct: 0 });
      const W = w.PRiSM_getWell();
      // Before 4.7: ct = 1.19e-5 (computed), missing = [].
      assert.equal(W.ct, null, 'ct not replaced by the computed value');
      assert.ok(W.missing.indexOf('ct') >= 0, 'ct listed as missing');
      assert.ok(Array.isArray(W.invalid) && W.invalid.indexOf('ct') >= 0, 'ct listed as invalid');
      assert.equal(w.PRiSM_pvt.ct, 0, 'the typed value is kept in the store');
      const sl = w.PRiSM_semilogAnalysis();
      assert.ok(!Number.isFinite(sl.S), 'no skin without a valid ct');
      setUser(app, { ct: null });
      const W2 = w.PRiSM_getWell();
      assert.ok(W2.ct > 0, 'blank ct = computed');
      assert.equal((W2.invalid || []).length, 0, 'nothing invalid after clearing');
      // B and μ follow the same rule
      setUser(app, { Bo: -1 });
      const W3 = w.PRiSM_getWell();
      assert.ok(W3.invalid.indexOf('B') >= 0 && W3.missing.indexOf('B') >= 0, 'B ≤ 0 invalid');
    },
  },
  {
    name: 'prism-05: the Well & Test card shows the invalid value and a message',
    wp: WP,
    run(app, assert) {
      const w = app.win;
      app.openPRiSM();
      app.seedSample();
      setUser(app, { ct: 0 });
      const host = app.document.createElement('div');
      host.id = 'p47_well_host';
      app.el('pgBody').appendChild(host);
      if (typeof w.PRiSM_renderWellCard === 'function') w.PRiSM_renderWellCard(host);
      else if (typeof w.PRiSM_mountWellCard === 'function') w.PRiSM_mountWellCard(host);
      const sum = app.el('prism_well_summary');
      assert.ok(sum, 'well card summary rendered');
      assert.includes(sum.textContent, 'Invalid entry: ct');
      const ct = app.el('prism_well_ct');
      assert.ok(ct, 'ct input rendered');
      assert.equal(String(ct.value), '0', 'the typed 0 stays visible');
      assert.equal(ct.getAttribute('aria-invalid'), 'true');
    },
  },
  {
    name: 'prism-05b: a user-loaded dataset with p_i defaulted shows both the invalid entry and the default to review',
    wp: WP,
    run(app, assert) {
      const w = app.win;
      app.openPRiSM();
      app.seedSample();
      const T = [], P = [], Q = [];
      for (let i = 0; i < 60; i++) { const t = Math.pow(10, -2 + 4 * i / 59); T.push(t); P.push(4000 - 50 * Math.log10(t + 1)); Q.push(500); }
      w.PRiSM_commitDataset(app.toWin({ t: T, p: P, q: Q }), app.toWin({ source: 'paste', name: 'u' }));
      w.PRiSM_setWell(app.toWin({ fluidType: 'oil', q: 600, Bo: 1.2, mu_o: 0.8, ct: 0, h: 50, phi: 0.15, rw: 0.3 }), app.toWin({ source: 'user' }));
      const W = w.PRiSM_getWell();
      assert.ok(W.invalid.indexOf('ct') >= 0 && W.defaulted.indexOf('pi') >= 0, 'ct invalid, p_i defaulted: ' + JSON.stringify([W.invalid, W.defaulted]));
      const host = app.document.createElement('div');
      host.id = 'p47_well_host2';
      app.el('pgBody').appendChild(host);
      if (typeof w.PRiSM_renderWellCard === 'function') w.PRiSM_renderWellCard(host);
      else if (typeof w.PRiSM_mountWellCard === 'function') w.PRiSM_mountWellCard(host);
      const sum = app.el('prism_well_summary');
      assert.ok(sum, 'well card summary rendered');
      assert.includes(sum.textContent, 'Invalid entry: ct');
      assert.includes(sum.textContent, '1 default to review');
    },
  },
  {
    name: 'prism-09: ±1 psi noise — the automatic IARF window spans ≥ 1 log cycle for every seed (before 0.50–1.07); clean data unchanged (4.51 cycles)',
    wp: WP,
    run(app, assert) {
      const w = app.win;
      const run = (amp, seed) => {
        w.PRiSM_commitDataset(app.toWin(synth(amp, seed)), app.toWin({ source: 'paste', name: 'x' }));
        w.PRiSM_setWell(app.toWin({ fluidType: 'oil', q: 600, Bo: 1.2, mu_o: 0.8, ct: 1.5e-5, h: 50, phi: 0.15, rw: 0.3, testType: 'auto' }), app.toWin({ source: 'user' }));
        return w.PRiSM_semilogAnalysis();
      };
      const clean = run(0, 1);
      assert.near(clean.window.cycles, 4.505, 0.01, 'clean window');
      assert.ok(!clean.windowNoise, 'clean data never take the noisy path');
      assert.near(clean.k, 25, 0.1, 'k (truth 25 md)'); assert.near(clean.S, 4, 0.05, 'S (truth 4)');
      for (let seed = 1; seed <= 8; seed++) {
        const r = run(2, seed);
        assert.ok(r.window.found && r.window.cycles >= 1.0, 'seed ' + seed + ': window ' + r.window.cycles);
        assert.near(r.k, 25, 0.25, 'seed ' + seed + ' k'); assert.near(r.S, 4, 0.1, 'seed ' + seed + ' S');
      }
      const r2 = run(2, 2);
      // before 4.7: no plateau found (fallback "last log cycle", 0.56 cycle)
      assert.ok(r2.windowNoise && r2.warnings.some((m) => /Noisy derivative/.test(m)), 'the noisy-window choice is stated');
    },
  },
];
