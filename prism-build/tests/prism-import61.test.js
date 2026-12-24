// Release 6.1 — PRiSM import units (item 6.3 of docs/V61-PLAN.md section 12).
// By hand: kgf/cm² = 98.0665 kPa, so 100 kg/cm² = 9,806.65 / 6.894757293168 = 1,422.334 psi; 100 mbar = 10 kPa = 1.4504 psi;
//   m³/h = 24 × 6.28981 = 150.955 bbl/d; 10³ m³/d of gas = 35.3147 Mscf/d; gauge = + 14.696 as every gauge unit of this page.
'use strict';
const WP = 'V61L6';
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' against ' + b);
const txt = (head, v) => head + '\n' + [0, 1, 2, 3].map((t) => t + ',' + v.map((x) => x - (x > 10 ? t : 0)).join(',')).join('\n') + '\n';
const openData = (app) => { app.openPRiSM(); app.flush(100); app.win.PRiSM.setTab(1); app.flush(50); };
const load = (app, text) => { app.input('prism_data_paste', text); app.el('prism_data_parse').onclick(); app.flush(20); return app.win.PRiSM_dataset; };
const msg = (app) => app.el('prism_data_msg').textContent;
const pick = (app, id, v) => { app.select(id, v); app.flush(20); };

module.exports = [
  {
    name: 'PI1 kg/cm² and mbar, bare, (a) and (g), MPa(g) and kPa(g), m³/h and 10³ m³/d: read exactly from the heading',
    wp: WP,
    run(app, assert) {
      openData(app);
      const P = [['BHP (kg/cm²)', 100, 1422.334], ['BHP (kg/cm2)', 100, 1422.334], ['BHP (kgf/cm²(a))', 100, 1422.334], ['BHP [kg/cm²(g)]', 100, 1437.030], ['BHP (kg/cm2g)', 100, 1437.030], ['P_kg_cm2', 100, 1422.334],
        ['BHP (mbar)', 100, 1.45038], ['BHP (mbar(g))', 100, 16.14638], ['BHP (MPa)', 10, 1450.37738], ['BHP (MPa(g))', 10, 1465.07338], ['BHP (kPa(g))', 1000, 159.733738], ['BHP (bar(g))', 100, 1465.07338],
        ['BHP (psi)', 1000, 1000], ['BHP (psig)', 1000, 1014.696], ['BHP psia', 1000, 1000], ['BHP (psi, gauge 3)', 1000, 1000], ['BHP (bar, gauge)', 100, 1465.07338], ['BHP (quartz) (bara)', 100, 1450.37738], ['pressure', 1000, 1000]];
      P.forEach((x) => { const d = load(app, txt('time (h),"' + x[0] + '"', [x[1]])); assert.ok(d && d.p, x[0] + ': ' + msg(app)); near(assert, d.p[0], x[2], 0.001, x[0]); });
      let d = load(app, txt('time (h),BHP (psia),Oil (m3/h)', [1000, 20])); near(assert, d.q[0], 3019.109, 0.001, 'm³/h');
      d = load(app, txt('time (h),BHP (psia),Gas rate (10³ m³/d)', [1000, 20])); near(assert, d.q[0], 706.293, 0.001, '10³ m³/d'); assert.strictEqual(d.rateUnit, 'Mscf/d');
      d = load(app, txt('time (min),BHP (psia),temp (K)', [1000, 350])); near(assert, d.t[3], 0.05, 1e-12, 'min'); near(assert, d.T[0], 170.33, 0.001, 'K');
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'PI2 a unit the page does not know: nothing becomes the dataset and Apply mapping is blocked until the unit is picked; a reload does not slip it in',
    wp: WP,
    run(app, assert) {
      const W = app.win; openData(app);
      const d0 = load(app, txt('time (h),BHP (psia)', [3000]));
      for (const [head, sel, unit, val, want] of [['BHP (furlong)', 'pressure', 'barg', 100, 1465.07338], ['BHP (gauge)', 'pressure', 'psig', 100, 114.696], ['BHP (mmHg)', 'pressure', 'psi', 100, 100]]) {
        const text = txt('time (h),' + head + ',x' + sel + unit, [val, 1]);
        W.PRiSM_dataset = d0;
        load(app, text);
        assert.strictEqual(W.PRiSM_dataset, d0, head + ': the active dataset stays'); assert.ok(/is not known here/.test(msg(app)) && msg(app).includes('"' + head + '"'), msg(app));
        app.el('prism_map_apply').onclick(); app.flush(10);
        assert.strictEqual(W.PRiSM_dataset, d0, head + ': Apply is blocked'); assert.strictEqual(app.el('prism_unit_' + sel).value, '', 'no unit stands in the box');
        assert.strictEqual(W.PRiSM_datasetFromText(text, app.toWin({ source: 'restored' })), null, 'a reload does not read it as psia');
        openData(app);
        pick(app, 'prism_unit_' + sel, unit);
        assert.notStrictEqual(W.PRiSM_dataset, d0, 'picked: ' + msg(app)); near(assert, W.PRiSM_dataset.p[0], want, 0.001, head);
        near(assert, W.PRiSM_datasetFromText(text, app.toWin({ source: 'restored' })).p[0], want, 0.001, head + ' after a reload');
      }
      // rates per hour, 1000 bbl/d, normal m³: asked; two open units need two picks; a column set to ignore is a way out
      ['Oil (Mbbl/h)', 'Oil (1000 bbl/d)', 'Gas (Mscf/h)', 'Gas (Nm3/d)'].forEach((h) => { W.PRiSM_dataset = d0; load(app, txt('time (h),BHP (psia),' + h, [1000, 5])); assert.strictEqual(W.PRiSM_dataset, d0, h + ' ' + msg(app)); });
      load(app, txt('time (weeks),BHP (xx),Oil (bbl/d)', [1000, 5])); assert.strictEqual(W.PRiSM_dataset, d0);
      pick(app, 'prism_unit_time', 'd'); assert.strictEqual(W.PRiSM_dataset, d0, 'one still open'); pick(app, 'prism_unit_pressure', 'psi'); assert.notStrictEqual(W.PRiSM_dataset, d0); assert.strictEqual(W.PRiSM_dataset.t[1], 24);
      W.PRiSM_dataset = d0; load(app, txt('time (h),BHP (psia),Oil (barrels a week)', [1000, 5])); assert.strictEqual(W.PRiSM_dataset, d0);
      pick(app, 'prism_mapcol_2', ''); app.el('prism_map_apply').onclick(); app.flush(10); assert.ok(W.PRiSM_dataset !== d0 && W.PRiSM_dataset.q === null, msg(app));
      // a name keeps the mark of the load; a word that is no unit does not block
      const N = txt('time (h),BHP (kg/cm2),Rate (oil)', [100, 5]); near(assert, load(app, N).p[0], 1422.334, 0.001, 'Rate (oil) loads');
      ['named', undefined].forEach((name) => near(assert, W.PRiSM_datasetFromText(N, app.toWin({ name, source: 'restored' })).p[0], 1422.334, 0.001, 'after a reload, name ' + name));
      // a unit box of its own for a channel without one
      W.PRiSM_dataset = d0; load(app, txt('time (h),BHP (psia),pressure_surf (foo)', [1000, 50])); assert.strictEqual(W.PRiSM_dataset, d0);
      pick(app, 'prism_unit_pressure_surf', 'psig'); near(assert, W.PRiSM_dataset.pSurf[0], 64.696, 1e-9, 'surface pressure');
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'PI3 a bare unit keeps the 6.0 value (absolute), the page says so, one press reads it as gauge',
    wp: WP,
    run(app, assert) {
      const W = app.win; openData(app);
      const T = txt('time (h),WHP (bar)', [100]);
      near(assert, load(app, T).p[0], 1450.37738, 1e-6, 'bar as in 6.0');
      assert.ok(/"WHP \(bar\)" read as absolute/.test(app.el('prism_unit_msg').textContent), app.el('prism_unit_msg').textContent);
      app.click('prism_unit_gauge'); app.flush(20);
      near(assert, W.PRiSM_dataset.p[0], 1465.07338, 1e-6, 'gauge'); assert.strictEqual(app.el('prism_unit_pressure').value, 'barg'); assert.ok(!app.el('prism_unit_gauge'));
      near(assert, load(app, T).p[0], 1465.07338, 1e-6, 'the choice is kept for this heading');
      load(app, txt('time (h),WHP (bara)', [100])); assert.ok(!app.el('prism_unit_gauge'), 'an absolute unit needs no question');
      load(app, txt('time (h),WHP (bar),Oil (m3/d),Water (bbl/d)', [100, 50, 50])); assert.ok(/"Water \(bbl\/d\)" has another unit/.test(app.el('prism_unit_msg').textContent));
    },
  },
  {
    name: 'PI4 data stored before 6.1, saved mappings and the demo: the 6.0 values; what the heading says instead is named',
    wp: WP,
    run(app, assert) {
      const W = app.win; openData(app);
      const T = txt('time (h),BHP (kg/cm2)', [100]);
      assert.strictEqual(W.PRiSM_datasetFromText(T, app.toWin({ source: 'restored' })).p[0], 100, 'no 6.1 mark: as stored');
      assert.ok(/The heading says kg\/cm²\(a\), the data is read as psia, as stored/.test(app.el('prism_unit_msg').textContent), app.el('prism_unit_msg').textContent);
      // a mapping saved by 6.0 (every unit is in it)
      const st = JSON.parse(JSON.stringify({ v: 2, mapping: ['time', 'pressure'], units: { time: 'h', pressure: 'psi', rate: 'bbl/d', rate_g: 'Mscf/d' }, ratePhase: 'auto', cleanup: {} }));
      load(app, T); const key = Object.keys(app.win.localStorage).concat(Array.from({ length: W.localStorage.length }, (_, i) => W.localStorage.key(i))).find((k) => /^wts_prism_mapping_/.test(k));
      app.el('prism_map_apply').onclick(); app.flush(10);
      const k2 = key || Array.from({ length: W.localStorage.length }, (_, i) => W.localStorage.key(i)).find((k) => /^wts_prism_mapping_/.test(k));
      W.localStorage.setItem(k2, JSON.stringify(st));
      assert.strictEqual(load(app, T).p[0], 100, 'saved mapping of 6.0'); assert.ok(/as stored/.test(app.el('prism_unit_msg').textContent));
      app.el('prism_data_demo').onclick(); app.flush(50);
      assert.strictEqual(W.PRiSM_dataset.t.length, 55); assert.strictEqual(W.PRiSM_dataset.source, 'sample'); assert.ok(!/u61/.test(W.localStorage.getItem('wts_prism_units') || ''), 'the demo carries no mark');
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
];
