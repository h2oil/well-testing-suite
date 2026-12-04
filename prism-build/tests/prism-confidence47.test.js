// 4.7 "Units, formats and interpretation confidence" — PRiSM lane.
// Audit findings prism-04 (straight-line skin with φ ≥ 1), prism-05 (q / ct ≤ 0 typed in
// Well & Test replaced without a message). The Analyse model-ranking, IARF-window and DFIT
// findings have their own files (prism-ranking47, dfit-alpha47, prism-iarfwin47).
'use strict';

const WP = 'P47';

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
];
