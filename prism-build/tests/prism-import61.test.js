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
        assert.strictEqual(W.PRiSM_dataset, d0, head + ': the active dataset stays'); assert.ok(/known here/.test(msg(app)) && msg(app).includes('"' + head + '"'), msg(app));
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
      ['named', undefined].forEach((name) => near(assert, W.PRiSM_datasetFromText(app.el('prism_data_paste').value, app.toWin({ name, source: 'restored' })).p[0], 1422.334, 0.001, 'after a reload, name ' + name));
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
      load(app, T); app.el('prism_map_apply').onclick(); app.flush(10);      // the other mapping is that of the converted copy (PI7)
      const k2 = Array.from({ length: W.localStorage.length }, (_, i) => W.localStorage.key(i)).find((k) => /^wts_prism_mapping_/.test(k) && JSON.parse(W.localStorage.getItem(k)).units.pressure === 'kg/cm2');
      W.localStorage.setItem(k2, JSON.stringify(st));
      assert.strictEqual(load(app, T).p[0], 100, 'saved mapping of 6.0'); assert.ok(/as stored/.test(app.el('prism_unit_msg').textContent));
      app.el('prism_data_demo').onclick(); app.el('prism_data_demo').onclick(); app.flush(50);      // over a record of one's own the first press asks (6.4 J4)
      assert.strictEqual(W.PRiSM_dataset.t.length, 55); assert.strictEqual(W.PRiSM_dataset.source, 'sample'); assert.ok(!/u61/.test(W.localStorage.getItem('wts_prism_units') || ''), 'the demo carries no mark');
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'PI5 a unit written without brackets, anywhere in the heading: read with the g / gauge / a / abs behind it, or asked about; never psia without a word',
    wp: WP,
    run(app, assert) {
      const W = app.win; openData(app);
      // by hand: 101 × 98.0665 / 6.894757293168 = 1,436.557; + 14.696 = 1,451.253. 101 kPa = 14.6488, 101 mbar = 1.46488, 101 bar = 1,464.881
      const P = [['Pressure kg/cm2 gauge', 1451.253], ['BHP kg/cm2 corrected', 1436.557, 1], ['BHP kg cm2 corrected', 1436.557, 1], ['Pressure kPa abs', 14.6488], ['Pressure kPa g', 29.3448], ['Pressure kPa', 14.6488, 1],
        ['Pressure bar gauge', 1479.577], ['Pressure bar g', 1479.577], ['Pressure bar a', 1464.881], ['Pressure psi gauge', 115.696], ['Pressure psi abs', 101], ['Pressure psia downhole', 101], ['Pressure (psi) (gauge)', 115.696], ['Pressure psi (g)', 115.696],
        ['Pressure mbar gauge 1', 1.46488, 1], ['Pressure (mbar, gauge 1)', 1.46488, 1], ['Pressure psi gauge A', 101, 1], ['Pressure (psi gauge A)', 101, 1], ['WHP/psig', 115.696], ['BHP MPa-g corrected', 14663.5075], ['Pressure (Gauge A) barg', 1479.577], ['Pressure at 9500 ft psig', 115.696], ['Gauge depth pressure (barg)', 1479.577], ['Gauge depth pressure (bar)', 1464.881, 1], ['PA (psi)', 101, 1], ['Pressure (bar) gauge', 1479.577], ['Pressure (bar) abs', 1464.881], ['Pressure (bar) gauge 2', 1464.881, 1], ['Gauge pressure (bar)', 1464.881, 1], ['Pressure (abs. psi)', 101]];
      P.forEach((x) => {
        const d = load(app, txt('time (h),"' + x[0] + '"', [101])); assert.ok(d && d.p, x[0] + ': ' + msg(app)); near(assert, d.p[0], x[1], 0.002, x[0]);
        assert.strictEqual(/read as absolute/.test(app.el('prism_unit_msg').textContent), !!x[2], x[0] + ': ' + app.el('prism_unit_msg').textContent);
      });
      const d0 = load(app, txt('time (h),BHP (psia)', [3000]));
      ['BHP mmHg', 'BHP mmHg corrected', 'BHP inH2O gauge', 'BHP torr', 'BHP hPa', 'BHP kN/m2', 'BHP psi / bar', 'BHP (psi) kPa', 'BHP psia barg', 'BHP atm gauge', 'BHP psi x1000'].forEach((h) => { W.PRiSM_dataset = d0; load(app, txt('time (h),"' + h + '"', [101])); assert.strictEqual(W.PRiSM_dataset, d0, h + ' is asked: ' + msg(app)); assert.ok(/known here/.test(msg(app)), msg(app)); });
      // rates: per hour in words, a factor beside the unit, normal m³
      ['Oil bbl/week', 'Oil 1000 bbl/d', 'Oil bbl/d x1000', 'Gas Mscf/h', 'Gas Nm3/d corrected', 'Oil (bbl/d x 1000)'].forEach((h) => { W.PRiSM_dataset = d0; load(app, txt('time (h),BHP (psia),"' + h + '"', [1000, 5])); assert.strictEqual(W.PRiSM_dataset, d0, h + ' ' + msg(app)); });
      [['Oil rate m3/h corrected', 3019.109], ['Oil rate bbl/d corrected', 20], ['Oil bbl per day', 20], ['Gas rate 10³ m³/d', 706.293], ['Rate 2 bbl/d', 20]].forEach((x) => near(assert, load(app, txt('time (h),BHP (psia),"' + x[0] + '"', [1000, 20])).q[0], x[1], 0.001, x[0]));
      // one letter in the middle of a name is no unit
      [['Temp gauge C', 150], ['Temp C', 302], ['Temp C corrected', 302]].forEach((x) => {
        load(app, txt('time (h),BHP (psia),' + x[0], [1000, 150])); pick(app, 'prism_mapcol_2', 'temp'); app.el('prism_map_apply').onclick(); app.flush(10);
        assert.ok(W.PRiSM_dataset.T, x[0] + ': ' + msg(app)); near(assert, W.PRiSM_dataset.T[0], x[1], 1e-9, x[0]);
      });
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'PI6 words in brackets that are no unit (gauge A, SN, top, datum, at 9500 ft) do not stop the load; a pressure without a unit is said to be read as psia, one press to gauge',
    wp: WP,
    run(app, assert) {
      const W = app.win; openData(app);
      ['Pressure (Gauge A)', 'Pressure (quartz gauge A)', 'Pressure (SN 12345)', 'Pressure (S/N: G-123)', 'Pressure (top)', 'Pressure (datum)', 'Pressure (at 9500 ft)', 'Pressure (9500 ft MD)', 'Pressure'].forEach((h) => {
        W.PRiSM_dataset = null; const d = load(app, txt('time (h),"' + h + '"', [1000])); assert.ok(d && d.p, h + ': ' + msg(app)); assert.strictEqual(d.p[0], 1000, h);
        const m = app.el('prism_unit_msg').textContent; assert.ok(m.includes('"' + h + '" gives no unit: read as psia'), h + ': ' + m);
      });
      app.click('prism_unit_gauge'); app.flush(20); near(assert, W.PRiSM_dataset.p[0], 1014.696, 1e-9, 'gauge');
      W.PRiSM_dataset = null; const d = load(app, txt('Elapsed Time (hh),BHP (psia)', [1000])); assert.ok(d && d.t[3] === 3, msg(app));
      assert.ok(/The time unit could not be read/.test(app.el('prism_unit_msg').textContent), 'hours are assumed and said');
      app.el('prism_data_demo').onclick(); if (/^Press again/.test(app.el('prism_data_demo').textContent)) app.el('prism_data_demo').onclick(); app.flush(50); assert.ok(!/gives no unit/.test(app.el('prism_unit_msg').textContent), 'the demo says nothing new');
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'PI7 a unit that 6.0 does not read the same way: the kept text holds the converted numbers, and a reading as 6.0 does it gives the same record (review of 6.1, C60-1)',
    wp: WP,
    run(app, assert) {
      const W = app.win; openData(app); const box = () => app.el('prism_data_paste').value, L = (x) => (x ? Array.from(x) : null);
      // a text without the mark of 6.1 is read with the units of 6.0 and what is saved for its headings
      const as60 = () => { const n = app.storage.getItem('wts_prism_units'); app.storage.removeItem('wts_prism_units'); const d = W.PRiSM_datasetFromText(box(), app.toWin({ source: 'restored' })); if (n) app.storage.setItem('wts_prism_units', n); return d; };
      const near9 = (a, b, m) => { assert.strictEqual(a && a.length, b && b.length, m); (a || []).forEach((x, i) => assert.ok(Math.abs(x - b[i]) < 1e-6, m + ' ' + x + ' ' + b[i])); };
      const T = [txt('time (h),BHP (kg/cm2)', [100]), txt('time (h),BHP (kPa(g)),Oil (m3/h),temp (K)', [20000, 20, 350]), txt('time (min),BHP (mbar(g)),pressure_surf (psig),Gas rate (10³ m³/d)', [100, 50, 20]), txt('P_kg_cm2,time (h)', [3]),
        'Date;BHP (kg/cm2)\n01/02/2026 10:00:00;100,5\n01/02/2026 11:30:00;99,5\n01/02/2026 12:00:10;99\n'];
      T.forEach((t) => {
        openData(app); const d = load(app, t); assert.ok(d, t + msg(app)); const p = [L(d.t), L(d.p), L(d.q), L(d.T), L(d.pSurf)]; assert.notStrictEqual(box(), t, 'the text was converted'); assert.ok(/converted numbers/.test(msg(app)), msg(app));
        const o = as60(); assert.ok(o, box()); near9(L(o.t), p[0], 't'); near9(L(o.p), p[1], 'p'); near9(L(o.q), p[2], 'q'); near9(L(o.T), p[3], 'T'); near9(L(o.pSurf), p[4], 'pSurf'); assert.strictEqual(o.rateUnit, d.rateUnit);
      });
      // picked by hand for an unknown heading, and read as gauge on a press
      openData(app); load(app, txt('time (h),BHP (furlong)', [100])); pick(app, 'prism_unit_pressure', 'kg/cm2'); near(assert, W.PRiSM_dataset.p[0], 1422.334, 0.001, 'picked'); near(assert, as60().p[0], 1422.334, 0.001, 'in 6.0');
      openData(app); load(app, txt('time (h),WHP (kg/cm2)', [100])); app.click('prism_unit_gauge'); app.flush(20); near(assert, W.PRiSM_dataset.p[0], 1437.030, 0.001, 'gauge'); near(assert, as60().p[0], 1437.030, 0.001, 'gauge in 6.0');
      // what 6.0 reads the same way stays as typed
      [txt('time (h),WHP (bar)', [100]), txt('time (h),BHP (psig),Oil (bbl/d)', [1000, 5]), txt('a,b', [1000])].forEach((t) => { openData(app); load(app, t); assert.strictEqual(box(), t); assert.ok(!/converted/.test(msg(app))); });
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'PI8 while a file waits for its unit, Analyse does not interpret the record of before; the page, the rail and the unit line say so (review of 6.1, GUI61-1, GUI61-2)',
    wp: WP,
    async run(app, assert) {
      const W = app.win; openData(app); const lines = (h, f) => 'Time (h),' + h + '\n' + Array.from({ length: 30 }, (_, i) => (0.1 * (i + 1)).toFixed(1) + ',' + f(0.1 * (i + 1))).join('\n') + '\n';
      const d0 = load(app, lines('Pressure (psia)', (t) => (3000 + 10 * Math.log(t)).toFixed(3))); assert.ok(d0); load(app, lines('Pressure (furlong)', (t) => (100 + 0.5 * Math.log(t)).toFixed(3)));
      assert.strictEqual(W.PRiSM_dataset, d0); assert.ok(/record in use is still the one before, "Pasted data"/.test(msg(app)), msg(app)); assert.ok(/Pressure: unit not picked/.test(app.el('prism_unit_msg').textContent) && !/Pressure: psi/.test(app.el('prism_unit_msg').textContent), app.el('prism_unit_msg').textContent);
      assert.ok(/waits for its unit/.test(app.el('prism_rail').textContent), app.el('prism_rail').textContent.slice(0, 300));
      const go = async () => { let r = null; const p = W.PRiSM_analyse(app.toWin({ engine: 'fallback' })).then((x) => { r = x; }, (e) => { r = { ok: false, error: e.message }; }); for (let i = 0; i < 400 && !r; i++) { app.flush(50); await Promise.resolve(); } await p; return r; };
      const r = await go(); assert.ok(!r.ok && /waits for its unit/.test(r.error), JSON.stringify(r && r.error)); assert.ok(!W.PRiSM_getLastFit());
      pick(app, 'prism_unit_pressure', 'bar'); assert.strictEqual(W.PRiSM_importPending(), ''); assert.notStrictEqual(W.PRiSM_dataset, d0); assert.ok(!/waits for its unit/.test(app.el('prism_rail').textContent));
      // another record that becomes active in the meantime is not held
      load(app, lines('Pressure (cubit)', () => 5)); assert.ok(/waits/.test(W.PRiSM_importPending())); W.PRiSM_commitDataset(app.toWin({ t: [1, 2, 3], p: [1, 2, 3], q: null, name: 'Other' }), app.toWin({ source: 'file' })); assert.strictEqual(W.PRiSM_importPending(), '');
    },
  },
  {
    name: 'PI9 the hold on Analyse comes back with a reload and with a project, also before the Data tab is opened; another record or the picked unit takes it off (review of 6.1, C60B-1, GUI61-R1)',
    wp: WP,
    async run(app, assert, ctx) {
      const lines = (h, f) => 'Time (h),' + h + '\n' + Array.from({ length: 30 }, (_, i) => (0.1 * (i + 1)).toFixed(1) + ',' + f(0.1 * (i + 1))).join('\n') + '\n';
      openData(app); load(app, lines('Pressure (psia)', (t) => (3000 + 10 * Math.log(t)).toFixed(3))); load(app, lines('Pressure (furlong)', (t) => (100 + 0.5 * Math.log(t)).toFixed(3)));
      app.flush(1500); await app.flushAsync(500);
      const P = JSON.parse(JSON.stringify(app.win.WTS_project.payload())), p0 = app.win.PRiSM_dataset.p[0];
      const held = async (a, m) => {
        const W = a.win; assert.ok(/waits for its unit.*"Pasted data", 30 points/.test(W.PRiSM_importPending()), m + ': ' + W.PRiSM_importPending());
        assert.ok(/waits for its unit/.test(a.el('prism_rail').textContent), m + ' rail');
        let r = null; const p = W.PRiSM_analyse(a.toWin({ engine: 'fallback' })).then((x) => { r = x; }, (e) => { r = { ok: false, error: e.message }; }); for (let i = 0; i < 400 && !r; i++) { a.flush(50); await Promise.resolve(); } await p;
        assert.ok(!r.ok && /waits for its unit/.test(r.error), m + ' ' + JSON.stringify(r && r.error)); assert.ok(!W.PRiSM_getLastFit());
      };
      for (const visit of [false, true]) {
        const c = ctx.loadApp ? ctx.loadApp() : require('./_harness.js').loadApp({ fromSources: true }); await c.flushAsync(200);
        c.win.WTS_project.loadFromObject(c.toWin(P)); await c.flushAsync(500); c.openPRiSM(); c.flush(100);
        if (visit) { c.win.PRiSM.setTab(1); c.flush(50); assert.ok(/record in use is still the one before, "Pasted data"/.test(msg(c)), msg(c)); }
        assert.strictEqual(c.win.PRiSM_dataset.p[0], p0); await held(c, 'project, Data tab ' + visit);
        if (visit) { pick(c, 'prism_unit_pressure', 'bar'); assert.strictEqual(c.win.PRiSM_importPending(), ''); assert.ok(c.win.PRiSM_dataset.p[0] !== p0); assert.ok(!/"ask"/.test(c.win.localStorage.getItem('wts_prism_units'))); }
        else { c.win.PRiSM_commitDataset(c.toWin({ t: [1, 2, 3], p: [1, 2, 3], q: null, name: 'Other' }), c.toWin({ source: 'modbus' })); assert.strictEqual(c.win.PRiSM_importPending(), ''); }
      }
      // another well has nothing that waits; back on the first one it is held again
      { const W = app.win, w0 = W.WTS_wells.active(), n = W.WTS_wells.create('Second'); app.flush(300); assert.ok(n && n.ok !== false, JSON.stringify(n)); if (W.WTS_wells.active() === w0) { const o = Array.from(W.WTS_wells.list()).find((x) => x.id !== w0); W.WTS_wells.switchTo(o.id); app.flush(300); } await app.flushAsync(100); assert.notStrictEqual(W.WTS_wells.active(), w0);
        assert.strictEqual(W.PRiSM_importPending(), '', 'second well'); W.WTS_wells.switchTo(w0); app.flush(300); await app.flushAsync(100); app.openPRiSM(); app.flush(100); assert.strictEqual(W.PRiSM_dataset.p[0], p0); assert.ok(/waits for its unit/.test(W.PRiSM_importPending()), 'back on the first well'); }
      // a reload: the record before comes back from the device store with the source 'restored'
      const b = app.reload(); await b.flushAsync(300); b.openPRiSM(); b.flush(100); b.win.PRiSM.setTab(1); b.flush(50);
      if (!b.win.PRiSM_dataset) b.win.PRiSM_commitDataset(b.toWin(P.modules && P.modules.prism_dataset ? P.modules.prism_dataset : { t: [1, 2], p: [p0, 2], q: null, name: 'Pasted data' }), b.toWin({ source: 'restored' })); b.flush(50);
      assert.ok(/record in use is still the one before/.test(msg(b)), msg(b)); await held(b, 'reload');
      b.el('prism_data_clear').onclick(); b.el('prism_data_clear').onclick(); assert.strictEqual(b.win.PRiSM_importPending(), '');      // the first press asks (6.4 J4)
    },
  },
  {
    name: 'PI10 a well switch, a new well and New with the Data tab open: the table, the message and the open unit of the record before do not stay, and a unit pick there cannot bring its numbers (review of 6.1, GUI3-1, GUI3-2)',
    wp: WP,
    run(app, assert) {
      const W = app.win, lines = (h, f) => 'Time (h),' + h + '\n' + Array.from({ length: 30 }, (_, i) => (0.1 * (i + 1)).toFixed(1) + ',' + f(0.1 * (i + 1)).toFixed(3)).join('\n') + '\n';
      const T1 = lines('Pressure (psia)', (t) => 5000 + 10 * Math.log(t)), T2 = lines('Pressure (psia)', (t) => 1000 + 10 * Math.log(t)), FUR = lines('Pressure (furlong)', (t) => 100 + 0.5 * Math.log(t));
      const box = () => app.el('prism_data_paste').value, p0 = () => W.PRiSM_dataset && W.PRiSM_dataset.p[0], tab = () => { app.flush(400); app.openPRiSM(); app.flush(50); W.PRiSM.setTab(1); app.flush(50); };
      openData(app); load(app, T1); const a = p0(), w1 = W.WTS_wells.active();
      const n = W.WTS_wells.create('Two'); assert.ok(n.ok); app.flush(400); assert.ok(!/furlong|4977|5000/.test(box().split('\n')[1] || ''), 'the box of a new well'); tab(); assert.notStrictEqual(p0(), a, 'a new well does not start with the record before');
      load(app, T2); const b = p0(); near(assert, b, 1000 + 10 * Math.log(0.1), 0.001, 'well 2');
      W.WTS_wells.switchTo(w1); tab(); assert.strictEqual(p0(), a); assert.ok(box() === T1, box().slice(0, 60)); load(app, FUR); assert.ok(/known here/.test(msg(app))); assert.strictEqual(p0(), a);
      // to well 2 with the question open: its own text, no question, its own numbers after a pick
      W.WTS_wells.switchTo(n.id); app.flush(20); assert.strictEqual(box(), T2, 'the box at once'); tab(); assert.strictEqual(p0(), b); assert.strictEqual(box(), T2); assert.ok(!/known here|furlong/.test(msg(app)), msg(app)); assert.strictEqual(app.el('prism_unit_pressure').value, 'psi'); assert.strictEqual(W.PRiSM_importPending(), '');
      pick(app, 'prism_unit_pressure', 'bar'); near(assert, p0(), b * 14.5037738, 0.01, 'the numbers of well 2 in the picked unit'); pick(app, 'prism_unit_pressure', 'psi'); near(assert, p0(), b, 1e-6, 'and back');
      // back: held again, with the question on the page
      W.WTS_wells.switchTo(w1); tab(); assert.strictEqual(p0(), a); assert.strictEqual(box(), FUR); assert.ok(/known here/.test(msg(app)) && /record in use is still the one before/.test(msg(app)), msg(app)); assert.strictEqual(app.el('prism_unit_pressure').value, ''); assert.ok(/waits for its unit/.test(W.PRiSM_importPending()));
      // a new well while the question is open: nothing of the waiting file; a duplicate keeps text and question
      const c = W.WTS_wells.create('Three'); app.flush(20); assert.ok(!/furlong/.test(box())); tab(); assert.ok(!/furlong/.test(box()) && !/known here/.test(msg(app))); assert.ok(!(p0() > 90 && p0() < 110), 'not the waiting file as psia: ' + p0()); assert.strictEqual(W.PRiSM_importPending(), ''); assert.ok(c.ok);
      W.WTS_wells.switchTo(w1); tab(); assert.ok(W.WTS_wells.create('Copy', app.toWin({ duplicate: true })).ok); tab(); assert.strictEqual(box(), FUR); assert.strictEqual(p0(), a); assert.ok(/waits for its unit/.test(W.PRiSM_importPending()));
      pick(app, 'prism_unit_pressure', 'bar'); near(assert, p0(), (100 + 0.5 * Math.log(0.1)) * 14.5037738, 0.01, 'the unit picked in the duplicate'); W.WTS_wells.switchTo(w1); tab(); assert.strictEqual(p0(), a);
      // the pick is kept for these headings on the device: well 1 is still held, and still has the question
      assert.ok(/waits for its unit/.test(W.PRiSM_importPending()) && /known here/.test(msg(app)), msg(app)); assert.strictEqual(app.el('prism_unit_pressure').value, '');
      // a rename keeps the open question; New clears it; deleting the open well shows the text of the next one
      W.WTS_wells.rename(w1, 'One'); assert.ok(/waits for its unit/.test(W.PRiSM_importPending())); assert.strictEqual(box(), FUR);
      assert.ok(W.WTS_wells.remove(w1).ok); tab(); assert.ok(!/furlong/.test(box()) || W.WTS_wells.list().filter((x) => x.active)[0].name === 'Copy', box().slice(0, 40)); W.WTS_wells.switchTo(n.id); tab(); assert.strictEqual(box(), T2); assert.strictEqual(p0(), b);
      load(app, FUR.replace(/furlong/, 'cubit')); assert.ok(/waits for its unit/.test(W.PRiSM_importPending())); W.WTS_project.clearAll(); tab(); assert.strictEqual(W.PRiSM_importPending(), ''); assert.ok(!/cubit/.test(box()) && !/known here/.test(msg(app)));
      assert.strictEqual(app.errors.length, 0, app.errors.map((x) => x.message).join('; '));
    },
  },
];
