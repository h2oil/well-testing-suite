// 4.6.2 units lane — the metric sweep and the confirmed units defects of the full-app audit.
//
//   US1  (units-13, units-01 / process-01, units-03) every route: inputs edited in
//        imperial, saved, reopened in imperial (control) and reopened in metric — every
//        tagged input keeps its canonical value bit for bit, and no input loses its unit
//        tag on a revisit. Before the fix, 331 inputs on the plug-in pages drifted (the
//        host restore rounded a stored canonical value with a fixed 1-dp / 4-dp rule and
//        kept no memo), and 15 Well Performance ESP / Studies inputs lost their tags.
//   US2  (units-01) Flare Emissions: base pressure 14.696 psia reopened in metric shows
//        101.325 kPa, reads 14.696 exactly, and still follows the Std selector.
//   US3  (units-03) Well Performance: ESP OD 4 in shows 101.6 mm on a metric revisit.
//   US4  (units-06) AGA-3, Dual Choke, Choke Flow and Gas Calculations results follow a
//        unit switch (identical to a fresh metric calculation).
//   US5  (metering-01) totalizer / meter readings keep 4 dp in metric: re-typing the shown
//        reading moves MCF and the audit oil rate by < 0.01 %.
//   US6  (units-10) converted temperatures show 2 dp in °C (60 °F → 15.56), canonical exact.
//   US7  (process-06, units-08, crosscut-06) Unit Conversions page: exact SI factors and one
//        consistent gas basis.
//   US8  (crosscut-11) no duplicate key in the units category table.
//
// Hand values: 1 ft = 0.3048 m, 1 lb = 0.45359237 kg, 1 psi = 0.45359237 × 9.80665 /
// 0.0254² Pa = 6.894757293168 kPa, 1 mmHg = 0.133322387415 kPa, 1 ft³ = 0.028316846592 m³
// (35.3146667 ft³/m³); a cubic metre at 15 °C / 101.325 kPa (14.6959488 psia) =
// 35.3146667 × (14.6959488 / 14.696) × (519.67 / 518.67) = 35.38263 scf (60 °F / 14.696 psia);
// at 0 °C: × 518.67 / 491.67 → 37.32566 scf; Nm³ / Sm³(15 °C) = 288.15 / 273.15 = 1.0549149.
'use strict';

const fs = require('fs');
const path = require('path');

const WP = 'U462';
const PSI_KPA = 6.894757293168;

function go(app, route) { app.hook.nav(route); app.flush(50); }
function sys(app, s) { app.win.WTS_units.setSystem(s); app.flush(20); }
function num(s) {
  const m = String(s).replace(/,/g, '').match(/-?\d+(\.\d+)?(e[-+]?\d+)?/i);
  if (!m) throw new Error('no number in: ' + s);
  return parseFloat(m[0]);
}
function rv(app, resId, lab) {
  const r = app.findAll('#' + resId + ' .rrow').find((x) => {
    const l = x.querySelector('.rl'); return l && String(l.textContent).trim().indexOf(lab) === 0;
  });
  if (!r) throw new Error('no row ' + lab + ' in #' + resId);
  return String(r.querySelector('.rv').textContent).trim();
}
const retype = (t) => (String(t).indexOf('.') === -1 ? t + '.0' : t + '0');
const canonOf = (app, e) => app.win.WTS_units.runCanonical(() => e.value);
const shown = (app, id) => app.win.WTS_units.displayValue(app.el(id));
function tagged(app) {
  const o = {};
  app.findAll('#pgBody input[data-wts-unit-cat]').forEach((e) => {
    if (e.id && e.type !== 'hidden') o[e.id] = { cat: e.getAttribute('data-wts-unit-cat'), canon: canonOf(app, e), shown: app.win.WTS_units.displayValue(e) };
  });
  return o;
}
function routes(app) {
  const W = app.win;
  const r = app.findAll('.nav-btn[data-p]').map((b) => b.getAttribute('data-p')).concat(Object.keys(W.WTS_calcRegistry || {}));
  return Array.from(new Set(r)).filter((x) => !/^(account|admin)$/.test(x));
}

module.exports = [
  {
    name: 'US1 metric sweep: every tagged input of every route keeps its canonical value and its tag on a metric reopen (units-01 / units-03 / units-13)',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units;
      const all = routes(app);
      assert.ok(all.length >= 60, 'routes found: ' + all.length);
      const drift = [], lost = [];
      let nIn = 0;
      for (const rt of all) {
        sys(app, 'imperial'); go(app, rt);
        // edit every tagged input to a non-round value (7 significant digits) so the
        // restore path runs for every field, not only the default-equal ones
        app.findAll('#pgBody input[data-wts-unit-cat]').forEach((e) => {
          if (!e.id || !e.isConnected || e.readOnly || e.disabled) return;
          const x = parseFloat(U.displayValue(e));
          if (!isFinite(x) || x === 0) return;
          try { app.input(e, String(Number((x * 1.0123457).toPrecision(7)))); } catch (er) { /* a page may re-render */ }
        });
        app.flush(50);
        go(app, 'home'); go(app, rt);
        const a = tagged(app);                    // control: imperial reopen
        go(app, 'home'); sys(app, 'metric'); go(app, rt);
        const m = tagged(app);                    // metric reopen
        for (const id of Object.keys(a)) {
          nIn++;
          if (!m[id]) { lost.push(rt + ':' + id); continue; }
          const x = parseFloat(a[id].canon), y = parseFloat(m[id].canon);
          if (!isFinite(x) || !isFinite(y)) continue;
          if (Math.abs(y - x) > 1e-12 * Math.max(Math.abs(x), 1e-12)) drift.push(rt + ':' + id + ' ' + a[id].canon + ' → ' + m[id].shown + ' → ' + m[id].canon);
        }
        go(app, 'home'); sys(app, 'imperial'); go(app, rt);
        const b = tagged(app);                    // second imperial revisit keeps the tags
        for (const id of Object.keys(a)) if (!b[id]) lost.push(rt + ':' + id + ' (imperial revisit)');
        go(app, 'home');
      }
      assert.ok(nIn > 800, 'tagged inputs compared: ' + nIn);
      assert.deepEqual(drift, [], 'canonical drift on a metric reopen');
      assert.deepEqual(lost, [], 'unit tags lost on a revisit');
    },
  },
  {
    name: 'US2 Flare Emissions: 14.696 psia base reopened in metric shows 101.325 kPa, reads 14.696 exactly and follows the Std selector (units-01)',
    wp: WP,
    run(app, assert) {
      sys(app, 'imperial'); go(app, 'flareghg');
      assert.strictEqual(shown(app, 'fe_pbase'), '14.696');
      app.input('fe_hrs', shown(app, 'fe_hrs'));          // autosave the page
      app.flush(50);
      const imp = rv(app, 'fe_res', 'Total CO');
      go(app, 'home'); sys(app, 'metric'); go(app, 'flareghg');
      assert.strictEqual(shown(app, 'fe_pbase'), '101.325', 'shown with the pressureBase 3 dp');
      assert.strictEqual(canonOf(app, app.el('fe_pbase')), '14.696', 'canonical exact (was 14.692317064)');
      sys(app, 'imperial');
      assert.strictEqual(rv(app, 'fe_res', 'Total CO'), imp, 'results unchanged by the round trip');
      sys(app, 'metric');
      app.win.WTS_baseConditions.set('15C_101.325'); app.flush(40);
      assert.ok(Math.abs(parseFloat(canonOf(app, app.el('fe_pbase'))) - 101.325 / PSI_KPA) < 1e-6,
        'the field follows the Std selector: ' + canonOf(app, app.el('fe_pbase')));
      assert.ok(Math.abs(parseFloat(canonOf(app, app.el('fe_tb'))) - 59) < 1e-6, 'base temperature 15 °C = 59 °F');
      app.win.WTS_baseConditions.set('default'); app.flush(40);
    },
  },
  {
    name: 'US3 Well Performance: ESP and Studies inputs stay tagged on a revisit; OD 4 in shows 101.6 mm in metric (units-03)',
    wp: WP,
    run(app, assert) {
      sys(app, 'imperial'); go(app, 'wellperf');
      const ids = ['wp_esp_md', 'wp_esp_od', 'wp_esp_hp', 'wp_esp_clen', 'wpv_esp_tq', 'wpv_env_dd', 'wpv_env_pwf', 'wpv_fc_pi'];
      ids.forEach((id) => assert.ok(app.el(id) && app.el(id).getAttribute('data-wts-unit-cat'), id + ' tagged (visit 1)'));
      const od = parseFloat(shown(app, 'wp_esp_od'));
      go(app, 'home'); go(app, 'wellperf');
      ids.forEach((id) => assert.ok(app.el(id).getAttribute('data-wts-unit-cat'), id + ' tagged (visit 2)'));
      sys(app, 'metric');
      assert.ok(Math.abs(parseFloat(shown(app, 'wp_esp_od')) - od * 25.4) < 1e-9, 'OD in mm: ' + shown(app, 'wp_esp_od'));
      assert.strictEqual(canonOf(app, app.el('wp_esp_od')), String(od));
      go(app, 'home'); go(app, 'wellperf');
      assert.ok(Math.abs(parseFloat(shown(app, 'wp_esp_od')) - od * 25.4) < 1e-9, 'metric revisit: ' + shown(app, 'wp_esp_od'));
      assert.ok(app.el('wpv_env_dd').getAttribute('data-wts-unit-cat') === 'pressure');
    },
  },
  {
    name: 'US4 AGA-3, Dual Choke, Choke Flow and Gas Calculations results follow a unit switch (units-06)',
    wp: WP,
    run(app, assert) {
      const cases = [['aga3', 'calcAGA3', 'a_res'], ['choke', 'calcChoke', 'c_res'], ['chokeflow', 'calcChokeGas', 'cf_gres'],
        ['chokeflow', 'calcChokeOil', 'cf_ores'], ['gascalc', 'calcGasVel', 'gv_res'], ['gascalc', 'calcGasQuick', 'gq_res'],
        ['gascalc', 'calcGasGrad', 'gg_res'], ['gascalc', 'calcGasGradSimple', 'gs_res']];
      const dress = (rt) => { const F = app.win.WTS_pageKit && app.win.WTS_pageKit.get(rt); if (F) F.after(); };      // 6.6: a page in the frame folds its notes after each drawing (the browser sees that by itself)
      for (const [rt, fn, res] of cases) {
        sys(app, 'imperial'); go(app, rt); app.win[fn](); dress(rt); app.flush(20);
        const a = app.el(res).textContent;
        assert.ok(app.findAll('#' + res + ' .rrow').length > 0, fn + ' shows rows');
        sys(app, 'metric');
        const b = app.el(res).textContent;
        go(app, 'home'); go(app, rt); app.win[fn](); dress(rt); app.flush(20);
        const c = app.el(res).textContent;
        assert.ok(a !== b, fn + ': result re-rendered on the switch');
        assert.strictEqual(b, c, fn + ': switched result equals a fresh metric calculation');
        sys(app, 'imperial');
        const d = app.el(res).textContent;
        assert.strictEqual(d, a, fn + ': back to imperial');
      }
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'US5 meter readings: re-typing a shown metric totalizer reading moves MCF and the audit oil rate by < 0.01 % (metering-01)',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units;
      // (a) MCF & Shrinkage — turbine 123,456.78 → 123,466.78 bbl
      sys(app, 'imperial'); go(app, 'mcfshr');
      app.input('ms_ti', '123456.78'); app.input('ms_tf', '123466.78'); app.win.calcMCFShr(); app.flush(20);
      const mcf0 = num(rv(app, 'ms_res', 'MCF'));
      sys(app, 'metric');
      assert.strictEqual(app.el('ms_ti').getAttribute('data-wts-unit-cat'), 'volumeReading');
      assert.strictEqual(shown(app, 'ms_tf'), String(Number((123466.78 * 0.158987).toFixed(4))), '4 dp in m³: ' + shown(app, 'ms_tf'));
      // the user re-types the shown reading (typed text differs, e.g. a trailing 0, so the
      // field is read from the text, not from the units layer's memo)
      app.input('ms_tf', retype(shown(app, 'ms_tf'))); app.win.calcMCFShr(); app.flush(20);
      sys(app, 'imperial');
      const mcf1 = num(rv(app, 'ms_res', 'MCF'));
      assert.ok(Math.abs(mcf1 / mcf0 - 1) < 1e-4, 'MCF ' + mcf0 + ' → ' + mcf1 + ' (was −0.77 % with 1 dp)');
      // (b) Meter proving audit — previous / current meter 1000 / 1004.5 bbl
      go(app, 'proving'); app.win.calcProving(); app.flush(20);
      const r0 = app.win.WTS_state.proving.auditRate;
      assert.ok(isFinite(r0) && r0 > 0, 'audit rate ' + r0);
      sys(app, 'metric');
      ['pv_am0', 'pv_am1'].forEach((id) => app.input(id, retype(U.displayValue(app.el(id)))));
      app.win.calcProving(); app.flush(20);
      const r1 = app.win.WTS_state.proving.auditRate;
      assert.ok(Math.abs(r1 / r0 - 1) < 1e-4, 'audit oil rate ' + r0 + ' → ' + r1 + ' (was −1.8 % with 1 dp)');
      sys(app, 'imperial');
    },
  },
  {
    name: 'US6 converted temperatures show 2 dp in °C; the canonical value stays exact (units-10)',
    wp: WP,
    run(app, assert) {
      sys(app, 'imperial'); go(app, 'flareghg');
      assert.strictEqual(shown(app, 'fe_tb'), '60');
      sys(app, 'metric');
      assert.strictEqual(shown(app, 'fe_tb'), '15.56', '60 °F → 15.56 °C (was 15.5556)');
      assert.strictEqual(canonOf(app, app.el('fe_tb')), '60');
      go(app, 'home'); go(app, 'flareghg');
      assert.strictEqual(shown(app, 'fe_tb'), '15.56');
      assert.strictEqual(canonOf(app, app.el('fe_tb')), '60');
      sys(app, 'imperial');
      assert.strictEqual(shown(app, 'fe_tb'), '60');
      const U = app.win.WTS_units;
      assert.strictEqual(U._roundForDisplay(U.convertCategory(5, 'tempDelta', 'imperial', 'metric'), 'tempDelta', 'metric'), 2.78);
      assert.strictEqual(U._roundForDisplay(U.convertCategory(10001, 'length', 'imperial', 'metric'), 'length', 'metric'), 3048.305);
    },
  },
  {
    name: 'US7 Unit Conversions page: exact SI factors and one gas basis (process-06 / units-08 / crosscut-06)',
    wp: WP,
    run(app, assert) {
      go(app, 'units');
      const conv = (cat, from, to, v) => {
        if (cat) { const b = app.findAll('#pgBody .tab-btn').find((x) => x.textContent === cat); b.onclick(); app.flush(5); }
        app.change('uc_from', from); app.change('uc_to', to); app.input('uc_val', String(v));
        return num(app.el('uc_res').value);
      };
      const near = (a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b);
      near(conv('Length', 'ft', 'cm', 1), 30.48, 5e-7, 'ft → cm (was 30.479999)');
      near(conv(null, 'ft', 'mm', 1), 304.8, 5e-7, 'ft → mm');
      near(conv(null, 'miles', 'km', 1), 1.609344, 5e-7, 'mile → km');
      near(conv('Mass', 'lb', 'g', 1), 453.59237, 5e-7, 'lb → g (was 453.592909)');
      near(conv(null, 'lb', 'kg', 1), 0.453592, 5e-7, 'lb → kg');
      near(conv('Pressure', 'psi', 'kPa', 1), 6.894757, 5e-7, 'psi → kPa (was 6.894745)');
      near(conv(null, 'psi', 'mmHg', 1), PSI_KPA / 0.133322387415, 5e-7, 'psi → mmHg (was 51.71433)');
      near(conv(null, 'atm', 'psi', 1), 101.325 / PSI_KPA, 5e-7, 'atm → psi');
      near(conv('Volume', 'bbl', 'L', 1), 158.987295, 5e-7, 'bbl → L');
      near(conv('Gas Flow Rate', 'MMSCF/D', 'Sm3/d', 1), 1e6 * 0.028316846592, 5e-7, 'same-base Sm³ (calc-g2 value kept)');
      near(conv(null, 'MMSCF/D', 'Sm3/d (15C)', 1), 1e6 / 35.38263036, 5e-4, '15 °C / 101.325 kPa Sm³');
      near(conv(null, 'Nm3/d', 'Sm3/d (15C)', 1), 288.15 / 273.15, 5e-7, 'Nm³ → Sm³ (15 °C) is the ideal-gas ratio (was 1.05697)');
      near(conv(null, 'Nm3/d', 'SCF/D', 1), 37.32566, 5e-5, 'Nm³ → scf');
      assert.ok(/60 °F \/ 14\.696 psia/.test(app.el('uc_note').textContent), 'basis stated: ' + app.el('uc_note').textContent);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'US8 the units category table has no duplicate key (crosscut-11)',
    wp: WP,
    run(app, assert) {
      const src = fs.readFileSync(path.join(__dirname, '..', '22-units.js'), 'utf8');
      const a = src.indexOf('var CATEGORIES = {'), b = src.indexOf('\n    };', a);
      const keys = (src.slice(a, b).match(/^ {8}([A-Za-z0-9_]+)\s*:/gm) || []).map((k) => k.trim().replace(/\s*:$/, ''));
      const dup = keys.filter((k, i) => keys.indexOf(k) !== i);
      assert.ok(keys.length > 50, 'keys parsed: ' + keys.length);
      assert.deepEqual(dup, [], 'duplicate category keys');
      assert.strictEqual(app.win.WTS_units.CATEGORIES.sandLoading.metric.unit, 'kg/1e6Sm3');
    },
  },
];
