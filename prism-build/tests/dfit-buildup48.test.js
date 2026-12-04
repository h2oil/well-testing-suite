// DFIT ↔ Build-up Surveillance cross-check — 4.8 lane wddfit (audit dfit_buildup-9), provisional (tolerances assumed, verified:false).
//
// XC1 PRiSM_dfit_buildupCheck on hand numbers: DFIT p_i 4,495.6 psia [4,491.1, 4,721.0] at datum 10,000 ft, k 0.00303 md in bounds
//     [0.00143, 0.0334] md (the reference demo's fast run). p* 4,560 → inside the bracket: consistent (ranges overlap), Δ +64.4 psi;
//     p* 4,440 → Δ −55.6 psi ≤ max(50, 1.5 % × 4,440 = 66.6): consistent; p* 4,400 → Δ −95.6 psi > 66.0: differ + the depletion note;
//     a build-up datum of 9,500 ft → not compared; k 0.05 md inside [0.00143/3, 0.0334×3] = [0.000478, 0.100]: consistent; k 0.2: differ;
//     the latest interpreted build-up is used (a later k-held and a later excluded test are skipped); no build-up / a DFIT result for
//     another dataset → not available
// XC2 DFIT step ④ After-closure shows the cross-check card only when a Build-up Surveillance result of the active well exists, with
//     the texts of XC1; nothing is added to the stored DFIT summary
'use strict';

const WP = 'XC48';
let _shared = null;
function app0(ctx) {
  const key = String(ctx.mode);
  if (_shared && _shared.key === key) return _shared.app;
  _shared = { key, app: ctx.loadApp({}) };
  return _shared.app;
}
const DFIT = { pi: { value: 4495.6, lo: 4491.1, hi: 4721.0, label: 'medium' }, k: 0.00303, kLo: 0.00143, kHi: 0.0334, datumTvd: 10000, h: 40 };
function bu(pStar, k, o) {
  o = o || {};
  const t0 = Date.UTC(2026, 0, 10);
  return {
    input: { depth: { grad: 0.35, gaugeTVD: 9900, datumTVD: o.datum != null ? o.datum : 10000 } },
    well: { h: o.h != null ? o.h : 40, mu: o.mu != null ? o.mu : 1 },
    tests: [
      { id: 'B1', date: '2025-12-01', tc_ms: t0 - 40 * 864e5, status: 'interpreted', pStarDatum: 4700, result: { final: { k: 9, pStar: 4665 } } },
      { id: 'B2', date: '2026-01-10', tc_ms: t0, status: 'interpreted', pStarDatum: pStar, result: { final: { k: k, kh: o.kh, pStar: pStar - 35 }, chosen: { key: 'homogeneous' } } },
      { id: 'B3', date: '2026-01-20', tc_ms: t0 + 10 * 864e5, status: 'interpreted', pStarDatum: 4100, result: { kHeld: true, final: { k: 0.5, pStar: 4065 } } },
      { id: 'B4', date: '2026-01-25', tc_ms: t0 + 15 * 864e5, status: 'excluded', pStarDatum: 4000, result: { final: { k: 1, pStar: 3965 } } },
    ],
  };
}

module.exports = [
  {
    name: 'XC1 DFIT p_i / k against the latest interpreted build-up: same datum only, overlap or ±max(50 psi, 1.5 %), k bounds ×3 (hand numbers)',
    wp: WP,
    run(_a, assert, ctx) {
      const f = app0(ctx).win.PRiSM_dfit_buildupCheck;
      assert.strictEqual(typeof f, 'function');
      let r = f(DFIT, bu(4560, 0.05));
      assert.ok(r.ok && r.available && r.verified === false && /^provisional/.test(r.provisional));
      assert.strictEqual(r.test.id, 'B2', 'the latest interpreted test with its own k (B3 k-held, B4 excluded)');
      assert.ok(r.p.compared && r.p.consistent === true && Math.abs(r.p.diff - 64.4) < 1e-9);
      assert.strictEqual(r.p.text, 'Build-up p* 4,560 psia vs DFIT p_i 4,496 psia: Δ +64 psi — consistent (tolerance ranges overlap).');
      assert.ok(r.k.compared && r.k.consistent === true && Math.abs(r.k.ratio - 0.00303 / 0.05) < 1e-12);
      assert.strictEqual(r.k.text, 'Build-up k 0.05 md vs DFIT k bounds 0.00143 – 0.0334 md (point 0.00303) — consistent (tolerance: the bounds widened ×3).');
      r = f(DFIT, bu(4440, 0.2));
      assert.ok(Math.abs(r.p.diff + 55.6) < 1e-9 && Math.abs(r.p.tol - 66.6) < 1e-9 && r.p.consistent === true, 'within ±66.6 psi');
      assert.strictEqual(r.k.consistent, false, '0.2 md > 0.0334 × 3 = 0.1002');
      assert.match(r.k.text, /— differ \(tolerance: the bounds widened ×3\)\.$/);
      r = f(DFIT, bu(4400, 0.05));
      assert.ok(Math.abs(r.p.diff + 95.6) < 1e-9 && Math.abs(r.p.tol - 66) < 1e-9 && r.p.consistent === false, 'Δ −95.6 beyond ±66.0');
      assert.match(r.p.text, /— differ \(tolerance ±66 psi\)\. A lower p\* is expected after depletion between the tests\.$/);
      r = f(DFIT, bu(4560, 0.05, { datum: 9500 }));
      assert.strictEqual(r.p.compared, false);
      assert.strictEqual(r.p.text, 'p_i / p* not compared: the datums differ (DFIT 10,000 ft, build-up 9,500 ft TVD).');
      r = f(Object.assign({}, DFIT, { datumTvd: null }), bu(4560, 0.05));
      assert.match(r.p.text, /^p_i \/ p\* not compared: enter the datum TVD on both pages \(DFIT none, build-up 10,000 ft\)\.$/);
      r = f(DFIT, bu(4560, 0.05, { h: 60 }));
      assert.ok(r.notes.some((n) => /^h differs \(DFIT 40 ft, build-up 60 ft\)/.test(n)));
      r = f(Object.assign({}, DFIT, { kLo: null, kHi: null }), bu(4560, 0.006));
      assert.ok(r.k.consistent === true && Math.abs(r.k.ratio - 0.505) < 1e-9, 'point k: ratio 0.505 within 1/3 … 3');
      // kh/μ (DFIT radial after-closure): 2.0 md·ft/cp vs build-up kh 2.5 md·ft / μ 1 cp → ratio 0.8, consistent; vs kh 10 → 0.2, differ
      r = f(Object.assign({}, DFIT, { khmu: 2.0 }), bu(4560, 0.05, { kh: 2.5 }));
      assert.ok(r.k.khmu && Math.abs(r.k.khmu.ratio - 0.8) < 1e-12 && r.k.khmu.consistent === true);
      assert.match(r.k.text, / kh\/μ: build-up 2\.5 vs DFIT 2 md·ft\/cp, ratio 0\.8 — consistent\.$/);
      r = f(Object.assign({}, DFIT, { khmu: 2.0 }), bu(4560, 0.05, { kh: 10 }));
      assert.strictEqual(r.k.khmu.consistent, false);
      assert.strictEqual(f(DFIT, bu(4560, 0.05, { kh: 2.5 })).k.khmu, undefined, 'no DFIT kh/μ: no line');
      assert.strictEqual(f(DFIT, { tests: [] }).available, false);
      assert.strictEqual(f(Object.assign({}, DFIT, { forOtherDataset: true }), bu(4560, 0.05)).available, false);
      assert.strictEqual(f(null, bu(4560, 0.05)).available, false);
    },
  },
  {
    name: 'XC2 DFIT step ④ shows the Build-up cross-check card only when the active well has a Build-up Surveillance result; the stored summary is unchanged',
    wp: WP,
    run(_a, assert, ctx) {
      const app = app0(ctx), w = app.win, U = w.PRiSM_dfit_ui;
      app.storage.removeItem('wts_buildup_state');
      U.loadDemo('reference');
      assert.ok(U.runFast('test'), 'the fast pipeline ran on the reference demo');
      const T = w.PRiSM_dfit_test(), before = JSON.stringify(T.summary);
      assert.strictEqual(T.inputs.datumTvd, 10000);
      const h = app.document.createElement('div'); app.document.body.appendChild(h);
      w.PRiSM_dfit_renderStep4(h, 'aca');
      assert.ok(!/Cross-check with Build-up Surveillance/.test(h.textContent), 'no build-up: no card');
      app.storage.setItem('wts_buildup_state', JSON.stringify({ v: 1, analysis: bu(4560, 0.05) }));
      w.PRiSM_dfit_renderStep4(h, 'aca');
      const txt = h.textContent;
      assert.match(txt, /Cross-check with Build-up Surveillance \(provisional, tolerances assumed\)/);
      assert.match(txt, /B2 · 2026-01-10/);
      assert.match(txt, /Build-up p\* 4,560 psia vs DFIT p_i 4,496 psia: Δ \+6\d psi — consistent \(tolerance ranges overlap\)\./);
      assert.match(txt, /Build-up k 0\.05 md vs DFIT k bounds 0\.00143 – 0\.0334 md \(point 0\.00303\) — consistent/);
      assert.match(txt, /the tolerances are assumed/);
      assert.strictEqual(JSON.stringify(w.PRiSM_dfit_test().summary), before, 'nothing stored in the DFIT summary');
      app.storage.removeItem('wts_buildup_state');
      h.parentNode.removeChild(h);
    },
  },
];
