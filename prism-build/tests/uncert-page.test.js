// 5.0 lane L2 — rate-uncertainty cards on Meter Proving (route proving) and Separator Sampling & GOR QC (route sepqc)
// (docs/V5-PLAN.md §4.2; WTS_uncert, contract tests/_v5-l2-shapes.js). The card values equal a direct WTS_uncert call on the same
// inputs; hand values: GOR U95 = √(0.66² + 1.0²) = 1.198165 %; En = (1050 − 1000)/√(52.5² + 20²) = 0.8900 (MPFM 5 %, separator 2 %);
// meter 14.65 vs laboratory 14.696 psia at 60 °F → 14.65/14.696 = 0.996870 (−0.313 %). The page result tables above the card are
// unchanged (calc-proving / calc-sepqc pass unedited). Every test fails on v5/w0 (no card, stub engine).
'use strict';

const WP = 'V5L2';
const near = (assert, a, b, tol, what) => assert.ok(Number.isFinite(a) && Math.abs(a - b) <= tol, what + ': got ' + a + ', want ' + b + ' ± ' + tol);
function open(app, key, root) { const b = app.find('.nav-btn[data-p="' + key + '"]'); if (!b) throw new Error('no ' + key + ' nav'); app.click(b); if (!app.el(root)) throw new Error(key + ' did not render'); }
function set(app, vals) { for (const k of Object.keys(vals)) { if (!app.el(k)) throw new Error('no #' + k); if (app.el(k).tagName === 'SELECT') app.select(k, String(vals[k])); else app.input(k, String(vals[k])); } }
const txt = (app, id) => String((app.el(id) || {}).textContent || '');
function rowNum(app, id, label, nth) {
  const r = app.findAll('#' + id + ' .rrow').find((x) => String(x.querySelector('.rl').textContent).trim() === label);
  if (!r) throw new Error('no row "' + label + '" in #' + id);
  return parseFloat(String(r.querySelector('.rv').textContent).replace(/,/g, '').match(/-?\d+(\.\d+)?/g)[nth || 0]);
}

module.exports = [
  {
    name: 'UP1 Meter Proving: "Rate Uncertainty" card — net oil ± U95 from the liquid-meter budget of the audit-trail inputs; inputs autosave; Metric; screening label',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app, 'proving', 'pv_root');
      assert.ok(app.el('pv_u_mf') && app.el('pv_unc'), 'card and result box');
      const t = txt(app, 'pv_unc');
      assert.ok(/Rate Uncertainty \(screening estimate\)/.test(t), 'box title');
      assert.ok(/screening estimate — input uncertainties are your judgement/i.test(t) && /provisional — not verified against a published example/.test(t), 'labels');
      const b = W.WTS_state.uncert.proving;
      assert.ok(b && b.ok && b.basis === 'liquid-meter' && b.verified === false);
      const direct = W.WTS_uncert.budget({ basis: 'liquid-meter', inputs: { interval: 60, apiObs: 35, tHyd: 80, m0: 1000, m1: 1004.5, tLine: 120, bsw: 2, mf: 1.0, shr: 0.95 } });
      near(assert, b.U95_pct, direct.U95_pct, 1e-12, 'page budget = direct budget at the page defaults');
      near(assert, rowNum(app, 'pv_unc', 'Expanded uncertainty U95 (k = 2)'), Math.round(direct.U95_pct * 1000) / 1000, 1e-9, 'shown U95');
      assert.strictEqual(app.findAll('#pv_unc table.dtable tbody tr').length, 6, 'six budget rows (no CPL)');
      set(app, { pv_u_mf: '0.5' }); app.click('pv_calc');
      near(assert, W.WTS_state.uncert.proving.U95_pct, Math.sqrt(direct.sum - 0.05 * 0.05 + 0.5 * 0.5), 1e-9, 'MF row 0.5 % (S = 1) replaces 0.05 %');
      set(app, { pv_ap: '100' }); app.click('pv_calc');
      assert.strictEqual(app.findAll('#pv_unc table.dtable tbody tr').length, 7, 'line pressure row with CPL');
      W.WTS_units.setSystem('metric'); app.click('pv_calc');
      assert.ok(/m³\/d/.test(txt(app, 'pv_unc')), 'Metric rate units');
      W.WTS_units.setSystem('imperial');
      const m = W.collectPageReport(app.el('pgBody'), { charts: false });
      assert.ok(JSON.stringify(m).indexOf('Rate Uncertainty (screening estimate)') !== -1, 'in the page report model');
    }
  },
  {
    name: 'UP2 Sep QC: GOR ± U95 (RSS of gas and oil), multiphase meter reconciliation (En, verdicts, drift), standard-conditions check',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app, 'sepqc', 'sq_root');
      const s0 = W.WTS_state.uncert.sepqc;
      assert.ok(s0 && s0.gor && s0.gor.ok);
      near(assert, s0.gor.U95_pct, Math.sqrt(0.66 * 0.66 + 1), 1e-12, 'GOR U95 at the defaults');
      assert.ok(/Stock-tank GOR \(laboratory-corrected\)/.test(txt(app, 'sq_unc')));
      set(app, { sq_qo: '1000', sq_basis: 'sep', sq_mpo: '1050', sq_mpu: '5', sq_uoil: '2', sq_mpprev: '2', sq_mpdays: '30', sq_bpo1: '496' });      /* 6.6 (s3): one own bottle, else the example bottles do not count beside own rates */ app.click('sq_calc');
      const rc = W.WTS_state.uncert.sepqc.reconcile;
      assert.ok(rc && rc.ok, JSON.stringify(rc && rc.errors));
      near(assert, rc.phases[0].En, 50 / Math.sqrt(52.5 * 52.5 + 20 * 20), 1e-12, 'En');
      assert.ok(/Oil: \|En\| = 0\.89 ≤ 1, consistent/.test(txt(app, 'sq_unc')), 'consistent verdict');
      near(assert, rc.drift.per_day_pct, (5 - 2) / 30, 1e-12, 'drift');
      set(app, { sq_mpo: '1100' }); app.click('sq_calc');
      assert.ok(/⚠ Oil: \|En\| = 1\.71 > 1/.test(txt(app, 'sq_unc')), 'inconsistent verdict (100/√(55² + 20²) = 1.709)');
      set(app, { sq_bpm: '14.65' }); app.click('sq_calc');
      near(assert, W.WTS_state.uncert.sepqc.base.factor, 14.65 / 14.696, 1e-12, 'base factor');
      assert.ok(/⚠ Meter and laboratory standard conditions differ by 0\.31 %/.test(txt(app, 'sq_unc')));
      const trs = app.findAll('#sq_res table.dtable tbody tr');
      assert.strictEqual(trs.length, 4, 'the sample table above is unchanged');
    }
  },
  {
    name: 'UP3 Sep QC buttons: "Gas from the AGA-3 page" runs the orifice budget on the saved AGA-3 inputs; "Oil from Meter Proving" takes its budget',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app, 'sepqc', 'sq_root');
      app.click('sq_uaga');
      assert.ok(/No saved AGA-3 inputs/.test(txt(app, 'sq_umsg')), 'nothing saved yet → message, no throw');
      app.click(app.find('.nav-btn[data-p="aga3"]'));
      app.input('a_dP', '60'); W.calcAGA3();
      app.click(app.find('.nav-btn[data-p="proving"]'));
      const pv = W.WTS_state.uncert.proving.U95_pct;
      open(app, 'sepqc', 'sq_root');
      app.click('sq_uaga');
      const g = W.WTS_state.uncert.sepqc.gas;
      assert.ok(g && g.ok && g.basis === 'orifice-gas', 'orifice budget kept');
      const rec = JSON.parse(W.localStorage.getItem('wts_page_aga3')).f;
      const direct = W.WTS_uncert.budget({ basis: 'orifice-gas', inputs: { D: +rec.a_pD, d: +rec.a_oD, hw: +rec.a_dP, Ps: +rec.a_Ps, TfF: +rec.a_Tf, SG: +rec.a_SG, sgBasis: rec.a_sgb,
        co2: +rec.a_CO2, h2s: +rec.a_H2S, n2: +rec.a_N2, TbF: +rec.a_Tb, Pb: +rec.a_Pb, tap: rec.a_tap, Patm: +rec.a_Patm, mu: +rec.a_mu, k: +rec.a_k, pc: rec.a_pc } });
      near(assert, g.U95_pct, direct.U95_pct, 1e-12, 'same budget as a direct call');
      near(assert, +app.el('sq_ugas').value, Math.round(direct.U95_pct * 1000) / 1000, 1e-12, 'gas U95 filled');
      assert.ok(app.findAll('#sq_unc table.dtable').length >= 2, 'GOR and orifice budget tables');
      app.click('sq_upv');
      near(assert, +app.el('sq_uoil').value, Math.round(pv * 1000) / 1000, 1e-12, 'oil U95 from Meter Proving');
      near(assert, W.WTS_state.uncert.sepqc.gor.U95_pct, Math.sqrt(Math.pow(Math.round(direct.U95_pct * 1000) / 1000, 2) + Math.pow(Math.round(pv * 1000) / 1000, 2)), 1e-12, 'GOR from both');
    }
  },
  {
    name: 'UP4 metering-i05 in Sep QC: the site atmospheric pressure (when set) replaces 14.696 / 14.7 in gauge → absolute; no setting = the 4.8 numbers',
    wp: WP,
    run(app, assert) {
      const W = app.win, F = W.WTS_sepqc_compute;
      const inp = { psep: 500, tsep: 100, api: 40, sgField: 0.70, sgLab: 0.75, co2: 2, h2s: 0, n2: 0.5, qGas: 5000, qOil: 2000, oilBasis: 'sep', shrMethod: 'standing',
        bottles: [{ id: 'A', kind: 'oil', pOpen: 495, tOpen: 100, psat: 505 }] };
      const a = F(inp);
      assert.ok(a.ok && a.patm === 14.696 && a.patmFromSite === false);
      const hand = (pAbs) => { const go = 141.5 / 171.5, Rs = 0.75 * Math.pow((pAbs / 18.2 + 1.4) * Math.pow(10, 0.5 - 0.091), 1.2048); return 1 / (0.9759 + 0.00012 * Math.pow(Rs * Math.sqrt(0.75 / go) + 125, 1.2)); };
      near(assert, a.S, hand(514.7), 1e-12, 'no setting: Standing at psep + 14.7 (4.8)');
      assert.ok(W.WTS_baseConditions.patm.set(13.9).ok);
      const b = F(inp);
      assert.strictEqual(b.patm, 13.9); assert.strictEqual(b.patmFromSite, true);
      near(assert, b.psepA, 513.9, 1e-12, 'absolute separator pressure');
      near(assert, b.S, hand(513.9), 1e-12, 'Standing at psep + site atmosphere');
      W.WTS_baseConditions.patm.set(null);
      near(assert, F(inp).S, a.S, 0, 'cleared → 4.8 again');
    }
  }
];
