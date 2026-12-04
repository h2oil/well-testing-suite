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
];
