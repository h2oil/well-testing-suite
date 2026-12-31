// 4.7 units lane — "Units, formats and interpretation confidence" (full-app audit, batch 2).
//
//   UA1  (units-04) absolute pressures carry the pressureA category: psia in Imperial,
//        kPa(a) in Metric, next to gauge psig / kPa(g); same factor, canonical exact.
//        Before: the 'pressure' category relabelled an authored "(psia)" as "(psi)" /
//        "(kPa)" on 44 inputs, so absolute and gauge could not be told apart.
//   UA2  (units-04) sweep: every tagged input whose AUTHORED label says psia, "abs" or
//        "absolute" (a pressure, not a margin) is pressureA / pressureBase.
//   UA3  (units-07) metric standard gas volumes read Sm³ everywhere (10³ Sm³/d, Sm³/d,
//        Sm³/Sm³, m³/10⁶ Sm³, MJ/Sm³); before, gasRate / gasRateSmall read m³/d.
//   UA4  (units-07 / units-12) optional metric gas basis "Sm³ at 15 °C / 101.325 kPa":
//        default unchanged; with it 1 Sm³ = 35.38263 scf (60 °F / 14.696 psia), inputs and
//        hand-converted results (AGA-3) follow, canonical values stay exact, and with the
//        Std selector on 15 °C the factor is exactly 1 (no double correction).
//   UA5  (units-07) metric sweep with the 15 °C basis on: every gas-category input keeps
//        its canonical value bit for bit across save / metric reopen.
//   UA6  (units-09) the header "Std" basis text reads °C / kPa(a) in Metric
//        (60 °F / 14.73 psia → 15.56 °C / 101.560 kPa(a)).
//
// Hand values: 1 psi = 6.894757293168 kPa; 1 ft³ = 0.028316846592 m³; an Sm³ at 15 °C /
// 101.325 kPa (14.6959488 psia) referred to 60 °F / 14.696 psia:
//   k = (14.6959488 / 14.696) × (519.67 / 518.67) = 1.0019245175 m³,
//   i.e. 35.3146667 × k = 35.38263 scf; 1,000 MSCFD = 28,316.85 m³/d = 28,262.46 Sm³(15 °C)/d.
'use strict';

const fs = require('fs');
const path = require('path');

const WP = 'U47';
const PSI_KPA = 6.894757293168;
const K15 = (101.325 / 6.894757293168 / 14.696) * (519.67 / 518.67);

function go(app, route) { app.hook.nav(route); app.flush(50); }
function sys(app, s) { app.win.WTS_units.setSystem(s); app.flush(20); }
const canonOf = (app, e) => app.win.WTS_units.runCanonical(() => e.value);
const shown = (app, id) => app.win.WTS_units.displayValue(app.el(id));
function labelOf(app, id) {
  const l = app.win.WTS_units._findLabelFor(app.el(id));
  return l ? String(l.textContent).replace(/\s+/g, ' ').trim() : '';
}
function routes(app) {
  const W = app.win;
  const r = app.findAll('.nav-btn[data-p]').map((b) => b.getAttribute('data-p')).concat(Object.keys(W.WTS_calcRegistry || {}));
  return Array.from(new Set(r)).filter((x) => !/^(account|admin)$/.test(x));
}
function rvText(app, resId, lab) {
  const r = app.findAll('#' + resId + ' .rrow').find((x) => {
    const l = x.querySelector('.rl'); return l && String(l.textContent).trim().indexOf(lab) === 0;
  });
  if (!r) throw new Error('no row ' + lab + ' in #' + resId);
  return String(r.querySelector('.rv').textContent).trim();
}
const num = (t) => parseFloat(String(t).replace(/,/g, ''));

// 22-units.js with the authored label text kept on the label node (UA2).
function authoredUnitsSrc() {
  const p = path.join(__dirname, '..', '22-units.js');
  const s = fs.readFileSync(p, 'utf8');
  const a = "var current = labelEl.textContent || labelEl.innerText || '';";
  if (s.split(a).length !== 2) throw new Error('22-units.js label hook moved');
  return s.replace(a, a + " if (labelEl.__auth == null) labelEl.__auth = current;");
}

module.exports = [
  {
    name: 'UA1 pressureA: gascalc / gaspvt / wellperf absolute inputs read psia ↔ kPa(a), gauge psig ↔ kPa(g); 1,000 kPa(a) = 145.0377 psia (units-04)',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units;
      assert.ok(U.CATEGORIES.pressureA, 'pressureA category exists');
      assert.strictEqual(U.CATEGORIES.pressureA.imperial.factor, U.CATEGORIES.pressure.imperial.factor, 'same factor as pressure: stored values unchanged');
      assert.strictEqual(U.CATEGORIES.pressureBase.metric.label, 'kPa(a)');
      sys(app, 'imperial'); go(app, 'gascalc');
      assert.strictEqual(app.el('gv_p').getAttribute('data-wts-unit-cat'), 'pressureA');
      assert.match(labelOf(app, 'gv_p'), /\(psia\)/, 'imperial label keeps psia: ' + labelOf(app, 'gv_p'));
      sys(app, 'metric');
      assert.match(labelOf(app, 'gv_p'), /\(kPa\(a\)\)/, 'metric absolute label: ' + labelOf(app, 'gv_p'));
      app.input('gv_p', '1000'); app.flush(20);
      assert.ok(Math.abs(parseFloat(canonOf(app, app.el('gv_p'))) - 1000 / PSI_KPA) < 1e-4, '1000 kPa(a) = 145.0377 psia: ' + canonOf(app, app.el('gv_p')));
      sys(app, 'imperial');
      assert.match(labelOf(app, 'gv_p'), /\(psia\)/, 'back to psia: ' + labelOf(app, 'gv_p'));
      go(app, 'pumpsz'); sys(app, 'metric');
      assert.match(labelOf(app, 'ps_vp'), /\(kPa\(a\)\)/, 'vapour pressure absolute: ' + labelOf(app, 'ps_vp'));
      assert.match(labelOf(app, 'ps_ps'), /\(kPa\(g\)\)/, 'gauge neighbour: ' + labelOf(app, 'ps_ps'));
      go(app, 'gaspvt'); sys(app, 'metric');
      assert.match(labelOf(app, 'gp_p'), /kPa\(a\)/, labelOf(app, 'gp_p'));
      go(app, 'wellperf');
      ['wp_pr', 'wp_pdew', 'wp_pbUser'].forEach((id) => {
        assert.strictEqual(app.el(id).getAttribute('data-wts-unit-cat'), 'pressureA', id);
        assert.match(labelOf(app, id), /kPa\(a\)/, id + ': ' + labelOf(app, id));
      });
      go(app, 'oilipr');
      assert.match(labelOf(app, 'oi_pr'), /kPa\(a\)/, labelOf(app, 'oi_pr'));
      // a pressure DIFFERENCE stays 'pressure' (kPa), a design pressure is gauge
      go(app, 'gaslift'); assert.strictEqual(app.el('gl_dpv').getAttribute('data-wts-unit-cat'), 'pressure');
      go(app, 'vessel'); assert.match(labelOf(app, 'vs_p'), /kPa\(g\)/, 'ASME design pressure is gauge: ' + labelOf(app, 'vs_p'));
      sys(app, 'imperial');
    },
  },
  {
    name: 'UA2 sweep: every tagged input whose authored label says psia / absolute is pressureA or pressureBase (units-04)',
    wp: WP,
    opts: { sourceOverrides: { '22-units.js': authoredUnitsSrc() } },
    run(app, assert) {
      const bad = [];
      let n = 0;
      for (const rt of routes(app)) {
        go(app, rt);
        app.findAll('#pgBody input[data-wts-unit-cat]').forEach((e) => {
          const l = app.win.WTS_units._findLabelFor(e);
          const t = String((l && l.__auth) || '').replace(/\s+/g, ' ');
          if (!/\(psia\)|, abs\b|absolute/.test(t) || /margin/i.test(t)) return;
          n++;
          const c = e.getAttribute('data-wts-unit-cat');
          if (c !== 'pressureA' && c !== 'pressureBase') bad.push(rt + ':' + e.id + ' [' + c + '] ' + t);
        });
      }
      assert.ok(n >= 25, 'absolute-pressure inputs found: ' + n);
      assert.deepEqual(bad, [], 'absolute inputs not tagged pressureA');
    },
  },
  {
    name: 'UA3 metric standard gas labels read Sm³ (10³ Sm³/d, Sm³/d, Sm³/Sm³, m³/10⁶ Sm³, MJ/Sm³); liquid stays m³/d (units-07)',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units;
      sys(app, 'metric');
      assert.strictEqual(U.label('gasRate'), '10³ Sm³/d');
      assert.strictEqual(U.label('gasVolume'), '10³ Sm³');
      assert.strictEqual(U.label('gasRateSmall'), 'Sm³/d');
      assert.strictEqual(U.label('gor'), 'Sm³/Sm³');
      assert.strictEqual(U.label('cgr'), 'm³/10⁶ Sm³');
      assert.strictEqual(U.label('heatingValue'), 'MJ/Sm³');
      assert.strictEqual(U.label('liquidRate'), 'm³/d', 'liquid rate unchanged');
      go(app, 'gascalc');
      assert.match(labelOf(app, 'gv_q'), /\(Sm³\/d\)/, labelOf(app, 'gv_q'));
      sys(app, 'imperial');
      assert.match(labelOf(app, 'gv_q'), /\(MSCFD\)/, 'imperial label restored: ' + labelOf(app, 'gv_q'));
    },
  },
  {
    name: 'UA4 metric gas basis "Sm³ at 15 °C": 1,000 MSCFD shows 28,262.46 Sm³/d (default 28,316.85), canonical exact, AGA-3 rows follow, Std 15 °C → factor 1 (units-07 / units-12)',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units, B = app.win.WTS_baseConditions;
      assert.strictEqual(U.gasBasis.get(), 'scf', 'default basis = the scf base (existing results unchanged)');
      assert.strictEqual(U.gasBasis.k(), 1);
      sys(app, 'imperial'); go(app, 'gascalc');
      app.input('gv_q', '1000'); app.flush(20);
      sys(app, 'metric');
      assert.ok(Math.abs(num(shown(app, 'gv_q')) - 28316.8) < 0.06, 'default: ' + shown(app, 'gv_q'));
      U.gasBasis.set('15C'); app.flush(20);
      assert.ok(Math.abs(U.gasBasis.k() - K15) < 1e-12, 'k = ' + U.gasBasis.k() + ' (hand ' + K15 + ')');
      assert.ok(Math.abs(num(shown(app, 'gv_q')) - 28316.846592 / K15) < 0.06, '15 °C: ' + shown(app, 'gv_q') + ' (hand 28262.46)');
      assert.strictEqual(canonOf(app, app.el('gv_q')), '1000', 'canonical exact after the basis switch');
      assert.ok(Math.abs(35.3146667 * U.gasBasis.k() - 35.38263) < 1e-4, '1 Sm³(15 °C) = 35.38263 scf');
      // a value typed under the 15 °C basis
      app.input('gv_q', '28262.455'); app.flush(20);
      assert.ok(Math.abs(parseFloat(canonOf(app, app.el('gv_q'))) - 1000) < 0.01, 'typed Sm³(15 °C) → 1000 MSCFD (category factor 28.3168, 1.6e-6 off the exact 28.316847): ' + canonOf(app, app.el('gv_q')));
      // AGA-3: Sm³/d row = scf/d × 0.028316846592 / k at the entered base (60 °F / 14.696 psia)
      go(app, 'aga3'); app.flush(20);
      if (typeof app.win.calcAGA3 === 'function') { app.win.calcAGA3(); app.flush(20); }
      const msc = num(rvText(app, 'a_res', 'Gas Rate (MSCF/D)'));
      const smRow = app.findAll('#a_res .rrow').find((x) => /^Gas Rate \(Sm(³|&#179;)\/d\)/.test(String(x.querySelector('.rl').textContent).trim()));
      assert.ok(smRow, 'AGA-3 Sm³/d row');
      const sm3 = num(smRow.querySelector('.rv').textContent);
      assert.ok(Math.abs(sm3 / (msc * 1000 * 0.028316846592 / K15) - 1) < 2e-4, 'AGA-3 Sm³/d ' + sm3 + ' vs hand ' + (msc * 1000 * 0.028316846592 / K15));
      // Std on 15 °C: the scf are already at 15 °C → factor exactly 1
      B.set('15C_101.325'); app.flush(30);
      assert.strictEqual(U.gasBasis.k(), 1, 'no double correction with Std 15 °C');
      B.set('calc'); app.flush(30);
      assert.ok(Math.abs(U.gasBasis.k() - K15) < 1e-12);
      U.gasBasis.set('scf'); app.flush(20);
      go(app, 'gascalc');
      assert.ok(Math.abs(parseFloat(canonOf(app, app.el('gv_q'))) - 1000) < 0.01, 'back on the default basis, canonical unchanged');
      assert.strictEqual(U.gasBasis.k(), 1);
      sys(app, 'imperial');
    },
  },
  {
    name: 'UA5 metric sweep with the 15 °C gas basis: every standard-gas input keeps its canonical value on a metric reopen (units-07)',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units;
      const GAS = U.gasBasis.CATEGORIES;
      U.gasBasis.set('15C'); app.flush(10);
      const drift = [];
      let n = 0;
      for (const rt of routes(app)) {
        sys(app, 'imperial'); go(app, rt);
        const ids = [];
        app.findAll('#pgBody input[data-wts-unit-cat]').forEach((e) => {
          if (!e.id || e.readOnly || e.disabled || !GAS[e.getAttribute('data-wts-unit-cat')]) return;
          const x = parseFloat(U.displayValue(e));
          if (!isFinite(x) || x === 0) return;
          try { app.input(e, String(Number((x * 1.0123457).toPrecision(7)))); ids.push(e.id); } catch (er) { /* re-render */ }
        });
        if (!ids.length) continue;
        app.flush(50);
        go(app, 'home'); go(app, rt);
        const a = {};
        ids.forEach((id) => { if (app.el(id)) a[id] = canonOf(app, app.el(id)); });
        go(app, 'home'); sys(app, 'metric'); go(app, rt);
        for (const id of Object.keys(a)) {
          if (!app.el(id)) continue;
          n++;
          const m = canonOf(app, app.el(id));
          if (parseFloat(m) !== parseFloat(a[id])) drift.push(rt + ':' + id + ' ' + a[id] + ' → ' + shown(app, id) + ' → ' + m);
        }
        go(app, 'home');
      }
      U.gasBasis.set('scf'); sys(app, 'imperial');
      assert.ok(n >= 20, 'gas inputs compared: ' + n);
      assert.deepEqual(drift, [], 'canonical drift with the 15 °C basis');
    },
  },
  {
    name: 'UA6 Std basis text in Metric reads °C / kPa(a): 60 °F / 14.73 psia → 15.56 °C / 101.560 kPa(a) (units-09)',
    wp: WP,
    run(app, assert) {
      const B = app.win.WTS_baseConditions;
      sys(app, 'imperial');
      assert.strictEqual(B.text({ Tb_F: 60, Pb_psia: 14.73 }), '60 °F / 14.73 psia');
      sys(app, 'metric');
      // 14.73 psia × 6.894757293 = 101.5597 kPa; (60 − 32) × 5/9 = 15.556 °C
      assert.strictEqual(B.text({ Tb_F: 60, Pb_psia: 14.73 }), '15.56 °C / 101.56 kPa(a)');
      assert.strictEqual(B.text({ Tb_F: 59, Pb_psia: 101.325 / PSI_KPA }), '15 °C / 101.325 kPa', 'metric preset keeps its wording');
      go(app, 'oilgas');
      sys(app, 'imperial');
    },
  },
  {
    name: 'UA7 Metric text: vessel / separator / heater companions metric-first, Souders-Brown K in m/s, brine note 0 °C, Mini WellOS empty KPIs in kPa(g) (units-09)',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const T = (id) => String(app.el(id) && app.el(id).textContent || '').replace(/\s+/g, ' ');
      sys(app, 'metric');
      go(app, 'vessel'); W.calcVesselShell(); app.flush(10);
      assert.match(T('vs_res'), /Min Wall \(with CA\)\s*[\d.,]+ mm \([\d.,]+ in\)/, 'vessel mm first: ' + T('vs_res').slice(0, 200));
      sys(app, 'imperial');
      assert.match(T('vs_res'), /Min Wall \(with CA\)\s*[\d.,]+ in \([\d.,]+ mm\)/, 'vessel in first in imperial (re-run on the switch)');
      sys(app, 'metric');
      go(app, 'sep'); W.calcSepRetention(); app.flush(10);
      assert.match(T('sp_res'), /[\d.,]+ m³ \([\d.,]+ bbls\)/, 'separator m³ first');
      go(app, 'heater'); W.calcHeater(); app.flush(10);
      assert.match(T('ih_res'), /[\d.,]+ L\/hr \([\d.,]+ gal\/hr\)/, 'heater L/hr first');
      go(app, 'sephand'); W.calcSepHandling(); app.flush(10);
      const kRow = app.findAll('#sh_res .rrow').find((x) => /Souders-Brown K/.test(x.textContent));
      assert.ok(kRow && /m\/s/.test(kRow.textContent) && !/ft\/s/.test(kRow.textContent), 'K in m/s: ' + (kRow && kRow.textContent));
      // 0.45 ft/s (low foaming, horizontal, mist pad) = 0.1372 m/s
      go(app, 'wellkill'); if (typeof W.calcWellKill === 'function') W.calcWellKill(); app.flush(10);
      assert.ok(/Freezes at 0 °C/.test(T('wk_res')) && !/32 °F/.test(T('wk_res')), 'brine note in °C');
      // H2S ROE: the escape rate reads standard m³ (283,168 Sm³/d = 10,000,000 scf/d × 0.028316847) and the rest of the box still renders
      go(app, 'h2sroe'); app.flush(20);
      assert.match(T('hs_roe_res'), /Escape rate\s*283,168 Sm³\/d \(10,000,000 scf\/d\)\s*100 ppm radius of exposure/, 'H2S ROE escape rate: ' + T('hs_roe_res').slice(0, 160));
      go(app, 'wellos'); app.flush(20);
      const k = T('wos_kpis');
      assert.ok(k && !/psig|psia|STB|MMSCF|scf\/STB/i.test(k), 'Mini WellOS KPIs in metric: ' + k.slice(0, 200));
      sys(app, 'imperial');
    },
  },
  {
    name: 'UA8 Well Dynamics in Metric: event value typed in kPa(g) (5,515.8 kPa(g) → 800 psig), type labels follow, c_t tagged, cumulative in m³ / 10³ Sm³, CSV units follow the page (welldyn-06 / -07 / -08)',
    wp: WP,
    run(app, assert) {
      const { installWellDynMock } = require('./_wd3-mock');
      installWellDynMock(app.win);
      const ex = app.win.WTS_wellperf_page.examples().oil;
      app.storage.removeItem('wts_wellperf_model');
      app.win.WTS_wp_model.write(app.toWin(JSON.parse(JSON.stringify(ex.tables))));
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: ex.scalars }));
      sys(app, 'metric');
      go(app, 'welldyn'); app.win.WTS_welldyn_page.build(); app.flush(20);
      const P = app.win.WTS_welldyn_page;
      app.select('wd_ev_type', 'psep'); assert.match(String(app.el('wd_ev_v').closest('.fg-item').querySelector('label').textContent), /^Value \(kPa\(g\)\)$/, 'the unit of an event stands at its value (6.5)');
      assert.strictEqual(app.el('wd_ct').getAttribute('data-wts-unit-cat'), 'compressibility', 'c_t tagged');
      app.input('wd_ev_t', '1'); app.select('wd_ev_type', 'psep'); app.input('wd_ev_v', '5515.81');
      app.click(app.find('[data-act="evadd"]')); app.flush(10);
      const ev = P.state().events.filter((e) => e.type === 'psep').pop();
      assert.ok(ev && Math.abs(ev.args.psig - 5515.81 / 6.89476) < 0.01, 'separator event in psig: ' + JSON.stringify(ev && ev.args));
      P.sim().run(600); app.win.calcWellDyn(); app.flush(10);
      const sum = String(app.el('wd_rsum').textContent);
      const cum = (sum.match(/Cumulative oil \/ water \/ gas[^\n]*?(?=[A-Z][a-z]|$)/) || [sum])[0];
      assert.ok(/10³ Sm³/.test(sum) && !/MMscf|STB/.test(sum), 'cumulative in metric: ' + cum.slice(0, 160));
      // numbers: oil in m³ = STB × 0.158987 (1 dp), gas in 10³ Sm³ = MMscf × 28.3168 (3 dp)
      const S0 = app.win.WTS_state.welldyn && app.win.WTS_state.welldyn.summary;
      const row = app.findAll('#wd_rsum .rrow').find((x) => /Cumulative oil/.test(x.textContent));
      const parts = String(row.querySelector('.rv').textContent).split('/').map(num);
      assert.ok(Math.abs(parts[0] - S0.cumO_STB * 0.158987) <= 0.051 + 1e-9, 'oil ' + parts[0] + ' m³ vs ' + S0.cumO_STB + ' STB');
      assert.ok(Math.abs(parts[2] - S0.cumG_MMscf * 28.3168) <= 0.0006 + 1e-9, 'gas ' + parts[2] + ' 10³ Sm³ vs ' + S0.cumG_MMscf + ' MMscf');
      assert.strictEqual(app.el('wd_csv_unit') ? app.el('wd_csv_unit').value : 'page', 'page');
      sys(app, 'imperial');
      try { P.pause(); } catch (e) { /* idle */ }
    },
  },
  {
    name: 'UA9 Well Performance in Metric: the strings hint reads mm (0.0006 in = 0.015 mm), not inches (wellperf-03)',
    wp: WP,
    run(app, assert) {
      sys(app, 'metric'); go(app, 'wellperf');
      const t = String(app.el('pgBody').textContent);
      assert.ok(/OD \/ ID in mm; roughness defaults to new steel \(0\.015 mm\)/.test(t), 'strings hint in mm');
      assert.ok(!/OD \/ ID in inches/.test(t));
      sys(app, 'imperial');
    },
  },
  {
    name: 'UA10 metric sweep gate: no route shows a new imperial unit token or NaN / undefined in Metric (units-13)',
    wp: WP,
    run(app, assert) {
      // Allowed imperial tokens per route in Metric (maximum counts, measured at 4.7) with the reason. A new token or a
      // higher count fails: route it through the units layer or add it here with a reason.
      const ALLOW = {
    "choke": { c: {"psig":1,"psi":2,"MSCF":1,"scf":1}, why: "6.6: the result stands there on opening: pressures, drops and rate in field units with the metric value beside them, the basis note of scf" },
    "chokeflow": { c: {"MSCFD":1,"scf":1}, why: "formula caption Q(MSCFD) = … (field-unit correlation); 6.6: basis note of the result that stands there on opening" },
    "esdlo": { c: {"psig":1}, why: "6.6: the result stands there on opening: Notes, above 0 psig (0 in both units)" },
    "testlog": { c: {"lb":2,"bbl":2}, why: "sand concentration lb/1000 bbl: no metric category (5.0 Test Data Sheet)" },
    "leakrate": { c: {"scf":3,"bbl":1,"lb":1068,"ft":1068,"psi":2,"°F":1}, why: "6.8: published limits and the units of an own limit in their own unit, tubular designations (OD — lb/ft) in the pipe lists; compressibility per psi and thermal expansion per °F as the laboratory gives them (the metric field would round them to 0)" },
    "turbmeter": { c: {"psig":1,"psi":3,"psia":6,"BPD":1}, why: "API MPMS 5.3 basis note (field-unit formula); 6.6: the result stands there on opening, its note names the rated minimum in BPD and the 0.3 psia screening value" },
    "aga3": { c: {"SCF":3,"MSCF":1,"MMSCF":1,"lb":1,"psia":1,"inH2O":1}, why: "6.6: the result stands there on opening: gas rate in contract units beside the Sm³ rows, density in both units, AGA factor table" },
    "tank": { c: {"bbl":4}, why: "6.6: the result stands there on opening: strapping factor in bbl/in beside L/cm" },
    "proving": { c: {"°F":7,"psi":3}, why: "imperial companions of metric values (dual)" },
    "sepqc": { c: {"STB":1,"bbl":1}, why: "GOR-per-STB definition note" },
    "wts": { c: {"psig":2,"lb":2,"bbl":2,"psi":2,"°F":1}, why: "6.4: each of these stands twice in the page text, in the label of the reports and beside the field; deliberately field-unit inputs (D28: Surge Tank Pressure 0–30 psig, sand rate lb/1000 bbl, desander rating class) and the T (°F) companion column" },
    "casing": { c: {"lb":43,"ft":45,"bbl":3}, why: "tubular designations (OD — lb/ft) and the capacity formula; 6.6: two more in the titles of the results, which stand there without a press (6.4 shows them after Calculate)" },
    "flowline": { c: {"psig":1,"STB":1}, why: "PSV set point companion and FVF (rb/STB) companion" },
    "lineheat": { c: {"°F":1,"psi":1}, why: "the \"7 °F per 100 psi\" rule name" },
    "pipesz": { c: {"lb":1,"ft³":1}, why: "API RP 14E formula note (ρ in lb/ft³)" },
    "prism": { c: {"psia":14,"STB":16,"Mscf":5,"ft":11,"psi":20,"psig":1,"bbl":4,"MMscf":1,"scf":1,"°F":4,"SCF":3}, why: "PRiSM is field-unit only (#prism_units_note; 6.4: the strip over the page and the unit buttons beside the fields show the field units) and its import unit selects; 5.0: the material-balance PVT temperature" },
    "oilgas": { c: {"STB":1,"Mscf":1,"psia":1,"inH2O":2,"psi":1}, why: "Send-to-PRiSM rate fields (PRiSM field units) and the AGA inH2O basis note" },
    "solgor": { c: {"psig":4,"psia":1,"°F":1}, why: "correlation note (Ps psia, Ts °F, 100 psig separator); 6.6: the result stands there on opening and names the 100 psig separator of the correlation twice" },
    "wellperf": { c: {"psi":2,"STB":15,"ft²":1,"psig":1,"psia":3,"Mscf":11,"ft":2}, why: "lift-curve / PVT table export in field units by design, Fetkovich / LIT coefficients in field units, earth diffusivity (no category), datum depth of the lift-curve table (its unit stands in the label and, since 6.5, behind the field)" },
    "oilipr": { c: {"STB":1,"psig":1}, why: "paste help with example unit headers" },
    "gasdeliv": { c: {"MMSCFD":1,"psig":1,"MSCFD":3,"psia":4}, why: "paste help with example unit headers, the field-unit C coefficient (MSCFD/psia²ⁿ)" },
    "gaslift": { c: {"lb":13,"ft":13,"°F":1,"psi":1}, why: "tubing designations (lb/ft) and the Winkler note" },
    "welldyn": { c: {"STB":1}, why: "FVF B (rb/STB) — the same number in both systems" },
    "buildup": { c: {"psia":2,"psig":1,"Mscf":2,"MMscf":1,"STB":1,"ft":1,"psi":1}, why: "engines-in-field-units note and its import unit selects" },
    "modbus": { c: {"psig":9,"MMSCFD":4,"STB":2,"bbl":2,"°F":6,"BPD":1,"psia":1}, why: "device register units (the tag units) and the simulated device values in its own units" },
    "cheminj": { c: {"°F":4,"psi":6,"MMscf":12,"lb":9}, why: "dose unit choices (per MMscf, per lb H2S) and the \"7 °F per 100 psi\" rule name; 6.6: the name of the dose field says its basis once more (Product per lb H2S)" },
    "h2sroe": { c: {"scf":8,"ft":6,"lb":8,"psia":4,"°F":4}, why: "imperial companions of metric results and the regulatory basis (14.65 psia and 60 °F); 6.6: the ⚠ lines stand first, their copy for the report stays under the results" },
    "wellkill": { c: {"lb":162,"ft":162}, why: "tubular designations (OD — lb/ft)" },
    "bottomsup": { c: {"lb":411,"ft":411}, why: "tubular designations (OD — lb/ft) in the 5.3 Circulation hydraulics string / casing selects" },
    "complfluids": { c: {"ft³":1}, why: "slurry yield companion (ft³/sack)" },
    "sephand": { c: {"ft/s":3,"lb":1,"ft³":1,"bbls":2}, why: "the mesh-pad prose note under the K table (0.27 / 0.45 ft/s, GPSA ranges); 6.6: the result stands there on opening, with the field value in brackets behind the metric one" },
    "sep": { c: {"bbls":2}, why: "6.6: the result stands there on opening: m³ with bbls in brackets, and the same line under the header on the phone" },
    "flare": { c: {"BTU":6,"ft":5,"ft²":9,"Btu":4}, why: "6.6: the result stands there on opening: the report gives every distance in m and ft and every level in kW/m² and BTU/hr/ft²; the names of the levels are those of the standard" },
    "heater": { c: {"Btu":1}, why: "6.6: the result stands there on opening: heating value of diesel in the name of the row (138,000 Btu/US gal)" },
    "flareghg": { c: {"scf":1}, why: "basis note \"Standard volumes (scf, 10³ Sm³)\"" },
    "dispersion": { c: {"ft":1}, why: "companion (330 ft) of 100 m" },
    "fluid": { c: {"psia":2,"psig":1,"°F":1}, why: "6.6: the bubble point calculator stands open on opening: its formula caption (Pb in psia, T in °F) and the 100 psig separator of the gravity correction" },
    "pumpsz": { c: {"BPD":1}, why: "6.6: the result stands there on opening: the flow in BPD beside m³/h" },
    "prv": { c: {"in²":1}, why: "API 526 orifice table (in² and mm² columns)" },
    "gascalc": { c: {"MSCF":1,"MMSCFD":1,"psia":1,"psi":1,"ft":1}, why: "field-unit formula captions (Q(MMSCFD) ≈ …, psi/ft)" },
    "gaspvt": { c: {"psia":3,"°F":3,"ft/s":1,"MMscf":1,"Mscf":1,"scf":2,"lb":1}, why: "standard conditions note and the NIST reference value; 6.8: the list of units of a gas rate to convert" },
    "chem": { c: {"BPD":1}, why: "formula caption (BPD × ppm)" },
    "units": { c: {"SCF":2,"MSCF":3,"MMSCF":3,"scf":1,"°F":1,"psia":1}, why: "Unit Conversions page (every unit by design)" },
    "analogsig": { c: {"BPD":1}, why: "example text (PSI, °C, BPD)" },
    "wells": { c: {"psig":1,"ft":11,"lb":7,"psi":2,"bbl":2,"MMSCFD":4,"psia":1}, why: "5.5 Batch run Format view: the case-file field list names each field's imperial and metric unit ids by design (gas basis imperial only)" },
      };
      const RE = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|°F|ft\/s|ft³|ft²|ft|bbls?|BPD|STB|MMSCFD|MSCFD|MMSCF|MMscf|Mscf|MSCF|scf|SCF|gpm|lbm|lb|inH2O|mph|in²|Btu|BTU)(?![A-Za-z0-9_])/g;
      const textOf = (root) => {
        const parts = [];
        (function walk(n) {
          if (!n) return;
          if (n.nodeType === 3) { parts.push(n.textContent); return; }
          const tn = String(n.tagName || '').toUpperCase();
          if (tn === 'STYLE' || tn === 'SCRIPT' || (n.classList && n.classList.contains('wts-u'))) return;      // 6.3: the unit button repeats the unit of its label, which is counted
          (n.childNodes || []).forEach(walk);
        })(root);
        return parts.join(' ').replace(/\s+/g, ' ');
      };
      sys(app, 'metric');
      const fails = [];
      let nr = 0;
      for (const rt of routes(app)) {
        go(app, rt); nr++;
        const t = textOf(app.el('pgBody'));
        if (/\bNaN\b|\bundefined\b|\[object Object\]/.test(t)) fails.push(rt + ': NaN / undefined in the page text');
        const c = {}; let m; RE.lastIndex = 0;
        while ((m = RE.exec(t))) c[m[1]] = (c[m[1]] || 0) + 1;
        const a = (ALLOW[rt] && ALLOW[rt].c) || {};
        Object.keys(c).forEach((k) => {
          if (c[k] > (a[k] || 0)) {
            const i = t.search(new RegExp('(^|[^A-Za-z0-9_])' + k.replace(/[/^$.*+?()[\]{}|\\]/g, '\\$&') + '(?![A-Za-z0-9_])'));
            fails.push(rt + ': ' + k + ' ×' + c[k] + ' (allowed ' + (a[k] || 0) + ') …' + t.slice(Math.max(0, i - 60), i + 20));
          }
        });
      }
      sys(app, 'imperial');
      assert.ok(nr >= 60, 'routes swept: ' + nr);
      assert.equal(fails.join('\n'), '', 'imperial unit text in Metric: ' + fails.join(' | '));
    },
  },
  {
    name: 'UA11 a stored 15 °C gas basis survives a reload (also categories added later, doseGasVol); gas deliverability SI coefficients scale 1/k, k, k² (units-07)',
    wp: WP,
    run(app, assert) {
      app.win.WTS_units.gasBasis.set('15C'); sys(app, 'metric');
      const b = app.reload(); b.flush(50);
      const U = b.win.WTS_units, C = U.CATEGORIES;
      try {
        assert.strictEqual(U.gasBasis.get(), '15C', 'stored basis');
        assert.ok(Math.abs(U.gasBasis.k() - K15) < 1e-12, 'k after reload ' + U.gasBasis.k());
        assert.ok(Math.abs(C.gasRateSmall.metric.factor - K15) < 1e-12, 'gasRateSmall factor = k');
        assert.ok(C.doseGasVol && Math.abs(C.doseGasVol.metric.factor * K15 - 1) < 1e-12, 'doseGasVol (gas in the denominator) = 1/k: ' + (C.doseGasVol && C.doseGasVol.metric.factor));
        b.hook.nav('gascalc'); b.flush(50);
        b.input('gv_q', '28262.455'); b.flush(20);
        assert.ok(Math.abs(parseFloat(U.runCanonical(() => b.el('gv_q').value)) - 1000) < 0.01, 'typed after reload → 1000 MSCFD');
        // q = C_SI·Δ(p²)ⁿ in Sm³/d: C_SI ∝ Kq = 28.3168466 / k; a_SI ∝ 1/Kq; b_SI ∝ 1/Kq²
        const on = b.win.WTS_gasdeliv_coeffSI(0.87, 0.017, 2.5, 1e-4);
        U.gasBasis.set('scf'); b.flush(10);
        const off = b.win.WTS_gasdeliv_coeffSI(0.87, 0.017, 2.5, 1e-4);
        assert.ok(Math.abs(on.C / off.C - 1 / K15) < 1e-12 && Math.abs(on.a / off.a - K15) < 1e-12 && Math.abs(on.b / off.b - K15 * K15) < 1e-12, 'SI coefficients');
        assert.ok(Math.abs(off.C - 0.017 * 28.3168466 / Math.pow(6.894757293168, 2 * 0.87)) < 1e-15, 'default C_SI = C·28.3168466 / 6.894757²ⁿ');
      } finally { try { b.win.WTS_units.gasBasis.set('scf'); b.win.WTS_units.setSystem('imperial'); } catch (e) { /* closed */ } }
    },
  },
  {
    name: 'UA12 Well Performance: co shown in 1e-6/kPa = 1e-6/psi ÷ 6.89476; a WGR sensitivity typed in m³/10⁶ Sm³ reaches the engine in STB/MMscf (wellperf-03)',
    wp: WP,
    async run(app, assert) {
      const A = app, G = app.win, U = G.WTS_units;
      sys(A, 'imperial'); go(A, 'wellperf');
      A.click(A.find('[data-act="example"][data-ex="oil"]')); A.flush(30);
      const coCell = (ri) => { const t = A.find('#wp_pvt table'); if (!t) return null; const h = Array.from(t.querySelectorAll('th')).findIndex((x) => /^co/.test(String(x.textContent))); if (h < 0) return null; const rows = Array.from(t.querySelectorAll('tbody tr')); const i = ri != null ? ri : rows.findIndex((r) => isFinite(num(r.querySelectorAll('td')[h].textContent))); return i < 0 ? null : [String(t.querySelectorAll('th')[h].textContent), num(rows[i].querySelectorAll('td')[h].textContent), i]; };
      const ci = coCell();
      assert.ok(ci, 'co column with a value (oil example)');
      if (ci) {
        sys(A, 'metric'); A.flush(20);
        const cm = coCell(ci[2]);
        assert.match(cm[0], /1e-6\/kPa/, 'header ' + cm[0]);
        assert.ok(Math.abs(cm[1] - ci[1] / 6.89476) <= 0.006, 'co ' + ci[1] + ' /psi → ' + cm[1] + ' /kPa');
        sys(A, 'imperial');
      }
      A.click(A.find('[data-act="example"][data-ex="gas"]')); A.flush(30);
      sys(A, 'metric');
      try {
        const sv = A.el('wpv_svar'); sv.value = 'wgr'; A.fire(sv, 'change'); A.flush(5);
        const k = 0.158987294928 / 28316.8466 * 1e6;      // m³/10⁶ Sm³ per STB/MMscf = 5.61458
        A.el('wpv_svals').value = [10, 20].map((x) => (x * k).toFixed(4)).join(' ');
        G.WTS_state.wellperf.sens = null;
        A.click(A.find('[data-act="sens"]'));
        for (let i = 0; i < 40 && !(G.WTS_state.wellperf && G.WTS_state.wellperf.sens); i++) await A.flushAsync(1);
        const s2 = G.WTS_state.wellperf.sens;
        assert.ok(s2 && s2.cases && s2.cases.length === 2, 'sensitivity ran');
        assert.ok(Math.abs(s2.cases[0].values.wgr - 10) < 1e-3 && Math.abs(s2.cases[1].values.wgr - 20) < 1e-3, 'WGR in STB/MMscf: ' + s2.cases.map((c) => c.values.wgr).join(', '));
      } finally { sys(A, 'imperial'); }
    },
  },
];
