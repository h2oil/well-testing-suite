// Release 5.2 review fixes on the Well Integrity page and its engines (docs/V5X-PLAN.md §5.2.14 "Review fixes"):
//   IR1 a tapered tubing string (3-1/2" 9.3 over 2-7/8" 6.5, L80, packer 10,000 ft): the as-landed axial force at the surface carries the
//       lower section's weight and the cross-over pressure-area terms — 69,156.6 lbf (hand), the same as the test-string set step top.Fa;
//       the single-section string is unchanged (IL2 231,410.28 lbf)
//   IR2 buckling onset in a 60° and a horizontal well: F_sin = 2√(E·I·w_b·sinθ / r_c) with the full buoyed weight w_b (not w_b·cosθ)
//   IR3 a live Imperial → Metric switch rebuilds tab ④ (headers, rate units, conductivity labels)
//   IR4 the "SITHP from a Test Data Sheet shut-in period" choice is stored in the well model and survives leaving the page; a lost period warns
//   IR5 display fixes: the Well Performance integrity row in the display units, the Test Data Sheet rates with their units, the movement table
//       headers with their length unit, the Notes design factors as edited, the ratings box force unit and OD format, the Inputs-used rows,
//       the triaxial plot tick labels
'use strict';

const F = require('./_v5x-52-shapes.js');
const WP = 'V52REV';
const J = (o) => JSON.parse(JSON.stringify(o));
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');
const STEPS = [{ id: 'set', kind: 'set', thp_psig: 0, csg_psig: 0, source: 'user' }, { id: 'test', kind: 'test', thp_psig: 5000, csg_psig: 0, source: 'user' }];
function seed(app, edit, scal) {
  const rec = J(F.FIXTURE_RECORD);
  if (edit) edit(rec);
  app.storage.setItem('wts_wellperf_model', JSON.stringify(rec));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: Object.assign({}, F.FIXTURE_SCALARS, scal || {}) }));
  return app.win.WTS_wp_model.read();
}
const open = (app) => { app.hook.nav('integrity'); app.flush(300); };
const txt = (h) => String(h).replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');
const taper = (r) => {
  r.strings = [{ kind: 'tubing', tubKey: null, id: 2.992, od: 3.5, wall: 0.254, rough: 0.0006, topMd: 0, botMd: 5000 },
    { kind: 'tubing', tubKey: null, id: 2.441, od: 2.875, wall: 0.217, rough: 0.0006, topMd: 5000, botMd: 10000 },
    { kind: 'casing', tubKey: null, id: 6.276, od: 7, wall: 0.362, rough: 0.0006, topMd: 0, botMd: 10300 }];
  r.integrity.ratings = [{ str: 0, grade: 'L80', Yp_psi: 80000, burst_psi: null, collapse_psi: 10000, source: 'user' },
    { str: 1, grade: 'L80', Yp_psi: 80000, burst_psi: null, collapse_psi: 10000, source: 'user' },
    { str: 2, grade: 'L80', Yp_psi: 80000, burst_psi: null, collapse_psi: null, source: 'barlow' }];
};

module.exports = [
  {
    name: 'IR1 tapered tubing 3-1/2" × 2-7/8": as-landed top force 69,156.6 lbf (hand) = the test-string set-step top force; one section unchanged',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity;
      const M = seed(app, taper);
      const L = I.loads(M, { solve: false });
      assert.ok(L.ok, JSON.stringify(L.errors));
      const s0 = L.strings.find((s) => s.idx === 0), s1 = L.strings.find((s) => s.idx === 1);
      near(assert, s0.lbft, 9.3, 1e-9, 'catalogue 9.3 lb/ft'); near(assert, s1.lbft, 6.5, 1e-9, 'catalogue 6.5 lb/ft');
      const g = 0.052 * 8.6, A = (d) => Math.PI / 4 * d * d;
      const bot = 6.5 * 5000 - g * 10000 * (A(2.875) - A(2.441));
      const xo = g * 5000 * (A(2.875) - A(3.5)) - g * 5000 * (A(2.441) - A(2.992));
      const hand = bot + xo + 9.3 * 5000;
      near(assert, hand, 69156.6, 0.1, 'hand arithmetic of the review');
      near(assert, s0.Ftop_lbf, hand, 1e-6, 'strings[0].Ftop_lbf');
      near(assert, s1.Ftop_lbf, bot, 1e-6, 'lower section: its own weight and open end');
      const te = L.cases.find((c) => c.id === 'tubEvac' && c.string === 'tubing:0');
      near(assert, te.pts.find((p) => p.md === 0).Fa, hand, 1e-6, 'tubEvac axial at the surface');
      near(assert, te.pts.find((p) => Math.abs(p.md - 5000) < 1e-6).Fa, bot + xo + 0, 1e-6, 'upper section at the cross-over (below the shoulder terms)');
      const sf = I.stringForces(M, J(STEPS));
      assert.ok(sf.ok, JSON.stringify(sf.errors));
      near(assert, sf.steps[0].top.Fa, hand, 0.01, 'test-string set step top.Fa');
      near(assert, s0.sfAxialTop, s0.tension_lbf / hand, 1e-9, 'axial SF on the full force');
      // one section: unchanged (IL2)
      const L1 = I.loads(seed(app), { solve: false });
      near(assert, L1.strings.find((s) => s.idx === 0).Ftop_lbf, 9.3 * 10000 - g * 10000 * (A(3.5) - A(2.992)), 1e-6, 'single tubing unchanged (open end)');
      near(assert, L1.strings.find((s) => s.idx === 1).Ftop_lbf, 231410.28, 0.01, 'casing IL2 unchanged');
    },
  },
  {
    name: 'IR2 buckling onset with the full buoyed weight: 60° well F_sin = 2√(E·I·w_b·sin60/r_c); horizontal packer F_sin > 0 (not "helical" from zero)',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity;
      const wb = (9.3 - 0.052 * 8.6 * (Math.PI / 4 * (3.5 * 3.5 - 2.992 * 2.992))) / 12;
      const dev = (surv, pk) => seed(app, (r) => {
        r.survey = surv;
        r.strings[0].botMd = pk; r.strings[1].botMd = pk + 300; r.integrity.packer.md = pk;
      }, { wp_perfTop: pk + 100, wp_perfBot: pk + 200 });
      // 60°: kick-off 2,000 ft, 3°/100 ft to 60° at 4,000 ft, tangent
      let M = dev([[0, 0, 0], [2000, 0, 0], [4000, 60, 0], [12300, 60, 0]], 12000);
      let r = I.stringForces(M, J(STEPS));
      assert.ok(r.ok, JSON.stringify(r.errors));
      near(assert, r.geom.w, wb * 0.5, 1e-4, 'axial component w_b·cos60 (buckling integral)');
      near(assert, r.geom.wb, wb, 1e-4, 'full buoyed weight per inch');
      const b = r.steps[1].buckling, E = 30e6, Ig = Math.PI / 64 * (Math.pow(3.5, 4) - Math.pow(2.992, 4));
      near(assert, b.incDeg, 60, 1e-6, 'packer inclination');
      near(assert, b.Fsin, 2 * Math.sqrt(E * Ig * r.geom.wb * Math.sin(Math.PI / 3) / r.geom.rc), 1e-6, 'F_sin (hand, w_b)');
      near(assert, b.Fhel, b.Fsin * Math.SQRT2, 1e-6, 'F_hel = √2·F_sin');
      near(assert, b.Fsin, 13204.5, 1, 'review hand value 13,204.5 lbf at 60°');
      // horizontal: build 3°/100 ft to 90° at 5,000 ft, packer at 8,000 ft MD (90°)
      M = dev([[0, 0, 0], [2000, 0, 0], [5000, 90, 0], [8300, 90, 0]], 8000);
      r = I.stringForces(M, [J(STEPS[0]), { id: 'test', kind: 'test', thp_psig: 500, csg_psig: 0, source: 'user' }]);
      assert.ok(r.ok, JSON.stringify(r.errors));
      const h = r.steps[1].buckling;
      near(assert, h.incDeg, 90, 1e-6, 'horizontal packer');
      near(assert, r.geom.wb, wb, 1e-3, 'w_b from the gradients of the interval above');
      assert.ok(h.Fsin > 1000, 'F_sin > 0 at 90°: ' + h.Fsin);
      near(assert, h.Fsin, 2 * Math.sqrt(E * Ig * r.geom.wb / r.geom.rc), 1e-6, 'F_sin at 90° (hand)');
      near(assert, h.Fsin, 14189, 2, 'review hand value ≈ 14,189 lbf at 90°');
      assert.ok(h.F > 0 && h.F < h.Fsin, 'compressive but below the onset: ' + h.F);
      assert.strictEqual(h.state, 'none', 'no buckling at 500 psi in the horizontal well (was "helical" from a zero onset)');
      // a vertical packer keeps F_sin = 0 (sinθ = 0) and the vertical w_b = w (cos 0 = 1)
      r = I.stringForces(seed(app), J(STEPS));
      near(assert, r.geom.wb, r.geom.w, 1e-12, 'vertical: w_b = w');
    },
  },
  {
    name: 'IR3 a live Imperial → Metric switch rebuilds tab ④: headers in kPa(g) / kPa/m, rate unit m³/d, conductivity W/m·K',
    wp: WP,
    run(app, assert) {
      const W = app.win, U = W.WTS_units;
      seed(app, (r) => { r.integrity.steps = [J(STEPS[0]), { id: 'f', kind: 'flow', thp_psig: 500, csg_psig: 0, q: 1000, source: 'user' }]; });
      open(app);
      try {
        assert.ok(/Tubing head \(psig\)/.test(app.el('ig_pn_4').textContent), 'imperial header');
        U.setSystem('metric'); app.flush(100);
        const t = app.el('ig_pn_4').textContent;
        assert.ok(/Tubing head \(kPa\(g\)\)/.test(t) && t.indexOf('psig') < 0, 'metric header, no psig: ' + t.slice(0, 200));
        assert.ok(/Tubing gradient \(kPa\/m\)/.test(t), 'gradient header');
        assert.ok(/W\/m·K/.test(t) && t.indexOf('Btu') < 0, 'conductivity labels');
        assert.strictEqual(app.el('ig_tsf_s1_q_u').textContent, 'm³/d', 'rate unit span');
        near(assert, parseFloat(app.el('ig_tsf_s1_thp_psig').value), U.convertCategory(500, 'pressureG', 'imperial', 'metric'), 1e-3, 'value converted');
      } finally { U.setSystem('imperial'); app.flush(50); }
    },
  },
  {
    name: 'IR4 SITHP from a Test Data Sheet shut-in: stored in the well model, kept after leaving the page; a lost period falls back with a warning',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const rows = [{ t: 0, whp_psig: 900, csg_psig: 40, wht_F: 110, period: 'F1', oil: { rate_stbd: 800 } }, { t: 1, whp_psig: 950, csg_psig: 42, wht_F: 112, period: 'F1', oil: { rate_stbd: 820 } },
        { t: 2, whp_psig: 3000, csg_psig: 40, wht_F: 95, period: 'S1' }, { t: 3, whp_psig: 3200, csg_psig: 41, wht_F: 90, period: 'S1' }];
      let store = { rows: rows, setup: { periodKinds: { S1: 'shutin' } } };
      W.WTS_testlog_store = { load: () => store };
      seed(app, (r) => { delete r.integrity.loads.sithp_psig; });
      open(app);
      const sel = app.el('ig_ld_sisrc');
      assert.ok(sel && /testlog:S1/.test(sel.innerHTML), 'the shut-in period is offered: ' + (sel && sel.innerHTML));
      app.change('ig_ld_sisrc', 'testlog:S1'); app.flush(50);
      assert.strictEqual(W.WTS_wp_model.read().integrity.loads.sithpFrom, 'testlog:S1', 'stored in the well model');
      const res = () => app.el('ig_res').textContent;
      assert.ok(/SITHP \(gas to surface\)\s*3,200 psig — source Test Data Sheet S1/.test(res()), 'SITHP from S1: ' + res().slice(0, 300));
      app.hook.nav('home'); app.flush(100); open(app);
      assert.strictEqual(app.el('ig_ld_sisrc').value, 'testlog:S1', 'choice back after leaving the page');
      assert.ok(/3,200 psig — source Test Data Sheet S1/.test(res()), 'SITHP still from S1');
      // the period is gone: listed as not found, the next source is used and the summary says so
      store = { rows: rows.slice(0, 2), setup: {} };
      app.hook.nav('home'); app.flush(100); open(app);
      assert.ok(/not found/.test(app.el('ig_ld_sisrc').innerHTML), 'the lost period stays listed');
      assert.ok(/Test Data Sheet period S1 not found/.test(res()), 'warning in the summary');
      assert.ok(!/source Test Data Sheet S1/.test(res()), 'fallback source');
      // "No" clears it
      app.change('ig_ld_sisrc', ''); app.flush(50);
      assert.ok(!('sithpFrom' in W.WTS_wp_model.read().integrity.loads), 'cleared');
    },
  },
  {
    name: 'IR5 display fixes: Well Performance row in metric, Test Data Sheet rates with units, movement headers, Notes design factors, ratings units, inputs used, plot ticks',
    wp: WP,
    run(app, assert) {
      const W = app.win, U = W.WTS_units, X = W.WTS_integrity_ext.tsf;
      seed(app, (r) => { r.integrity.steps = J(STEPS); });
      open(app);
      // movement table headers carry the length unit; "Packer-force stretch"
      const res = app.el('ig_res').innerHTML;
      ['Piston (in)', 'Ballooning (in)', 'Buckling (in)', 'Temperature (in)', 'Packer-force stretch (in)'].forEach((h) => assert.ok(res.indexOf(h) >= 0, 'header ' + h));
      // Notes with the default factors, then edited
      assert.ok(/design factors burst 1\.1 \/ collapse 1 \/ tension 1\.3 \/ triaxial 1\.25 \(assumed\)/.test(app.el('ig_res').textContent), 'default design factors in the Notes');
      app.change('ig_df_burst', '1.4'); app.flush(50);
      const t2 = app.el('ig_res').textContent;
      assert.ok(/design factors burst 1\.4 \/ collapse 1 \/ tension 1\.3 \/ triaxial 1\.25 \(assumed defaults 1\.1 \/ 1 \/ 1\.3 \/ 1\.25; edited where different\)/.test(t2), 'edited factor in the Notes');
      // inputs used (whatever tab is open) in the summary box and in the report
      ['Inputs — load cases', 'Inputs — design factors', 'Inputs — packer', 'Inputs — fluids', 'Inputs — test-string steps'].forEach((l) => assert.ok(t2.indexOf(l) >= 0, l));
      const m = W.collectPageReport(app.el('pgBody'), { charts: false });
      const all = JSON.stringify(m.results);
      assert.ok(all.indexOf('Inputs — test-string steps') >= 0 && all.indexOf('burst 1.4') >= 0, 'inputs used reach the report with tab ① open');
      // ratings box: effective force with its unit
      assert.ok(/effective \(buoyancy [0-9.,]+, information\) [0-9,.-]+ lbf/.test(t2), 'effective force unit');
      // plot: tick labels drawn
      const ct = app.canvasTexts('ig_tri_cv');
      assert.ok(ct.length >= 8 && ct.some((x) => /^Axial force/.test(x)) && ct.filter((x) => /^-?[0-9][0-9,.]*$/.test(x)).length >= 6, 'tick labels + titles drawn: ' + JSON.stringify(ct));
      // the Test Data Sheet rates with their units, converted in metric
      W.WTS_integrity_page.write({ steps: J(STEPS).concat([{ id: 'F2', kind: 'flow', thp_psig: 900, csg_psig: 0, q: { qo: 1500, qw: 20, qg_Mscfd: 2500 }, source: 'testlog:F2' }]) });
      app.flush(50);
      app.el('pgBody').innerHTML = X.tabHtml(4);
      assert.strictEqual(app.el('ig_tsf_s2_q').value, 'oil 1,500 BPD, water 20 BPD, gas 2,500 Mscf/d', 'imperial rate text');
      try {
        U.setSystem('metric'); app.flush(50);
        app.el('pgBody').innerHTML = X.tabHtml(4);
        const q = app.el('ig_tsf_s2_q').value;
        assert.ok(/^oil 238[.,]5 m³\/d, water 3[.,]2 m³\/d, gas [0-9.,]+ [^ ]+$/.test(q) && q.indexOf('Mscf') < 0, 'metric rate text: ' + q);
        assert.ok(/Packer-force stretch \(mm\)/.test(X.resHtml()), 'metric movement header');
        // the Well Performance integrity row in the display units
        open(app);
        W.WTS_a11y.decimalComma(true); app.flush(50);
        app.hook.nav('wellperf'); app.flush(300);
        const link = app.el('wpv_int_link');
        assert.ok(link, 'Well Integrity row on Well Performance');
        {
          assert.ok(link.textContent.indexOf('ft MD') < 0 && / m MD/.test(link.textContent), 'metric governing row: ' + link.textContent);
          assert.ok(!/SF \d+\.\d/.test(link.textContent), 'decimal comma in the SF: ' + link.textContent);
        }
      } finally { W.WTS_a11y.decimalComma(false); U.setSystem('imperial'); app.flush(50); }
    },
  },
];
