// 5.0 Wave 0 (docs/V5-PLAN.md §11.2 "Lead (Wave 0)") — units / settings items settled before the contracts freeze.
//
//   W0U1 (units-48-01, crosscut-48-02) a toolbar New refreshes the header Std select and the gas factor at once.
//   W0U2 (units-48-02, units-48-10) every page that calls _baseCond and shows a result is in BASE_RECALC (completeness), and
//        Separator Rating / Handling / Indirect Heater re-run when Std changes.
//   W0U3 (units-48-03, units-48-10) every category whose metric label says Sm³ carries a gas-basis sign; gasPI follows the 15 °C basis.
//   W0U4 (crosscut-48-04, metering-i05) wts_metric_gas_basis, wts_site_patm and wts_wells_meta are job keys: a new well keeps them,
//        a switch keeps them; the site atmospheric pressure resolver: no key = the page's own default (identity).
//   W0U5 WTS_wells.meta (additive; tz validation; no write on read; removed with the well).
//   W0U6 (units-48-11) WTS_units.unitTable(): one spelling table; a bare 'psi' is gauge, 'psia' absolute; factors are CATEGORIES'.
'use strict';

const fs = require('fs');
const path = require('path');

const WP = 'V5W0';
const J = (x) => JSON.stringify(x);
function go(app, route) { app.hook.nav(route); app.flush(50); }

module.exports = [
  {
    name: 'W0U1 toolbar New refreshes the header Std select (and the Sm³ factor) without a reload (units-48-01, crosscut-48-02)',
    wp: WP,
    run(app, assert) {
      const W = app.win, B = W.WTS_baseConditions;
      go(app, 'aga3');
      W.WTS_units.setSystem('metric'); app.flush(20);
      B.set('0C_101.325'); app.flush(20);
      W.WTS_units.gasBasis.set('15C'); app.flush(20);
      const sel = app.el('wts_base_select');
      assert.ok(sel, 'header Std select is mounted');
      assert.strictEqual(sel.value, '0C_101.325');
      W.WTS_project.new(); app.flush(100);
      assert.strictEqual(app.storage.getItem('wts_base_conditions'), null, 'storage basis after New = calculator default');
      assert.strictEqual(app.el('wts_base_select').value, 'calc', 'the select follows New at once');
      assert.strictEqual(W.WTS_units.gasBasis.get(), 'scf', 'gas basis back to the scf base');
      assert.strictEqual(W.WTS_units.gasBasis.k(), 1, 'Sm³ factor back to 1');
      W.WTS_units.setSystem('imperial'); app.flush(20);
    },
  },
  {
    name: 'W0U2 every _baseCond caller with a result box is registered for a Std re-run; Separator Rating / Handling / Heater re-run (units-48-02)',
    wp: WP,
    run(app, assert) {
      const src = fs.readFileSync(path.join(__dirname, '..', '22-units.js'), 'utf8');
      const m = src.match(/var BASE_RECALC = \{([\s\S]*?)\n    \};/);
      assert.ok(m, 'BASE_RECALC found');
      const reg = {};
      m[1].replace(/(\w+):\s*\['(\w+)',\s*'(\w+)'\]/g, (all, route, fn, res) => { reg[route] = [fn, res]; });
      // host pages whose calc reads _baseCond(…) (4.8: seprate / sephand / heater added) — the static completeness list
      const html = fs.readFileSync(path.join(__dirname, '..', '..', 'well-testing-app.html'), 'utf8');
      const calls = (html.match(/_baseCond\(/g) || []).length;
      assert.ok(calls >= 8, '_baseCond call sites in the host: ' + calls);
      const NEED = { aga3: 'calcAGA3', oilgas: 'calcOilGas', gascalc: 'calcGasVel', choke: 'calcChoke', seprate: 'calcSepRate', sephand: 'calcSepHandling', heater: 'calcHeater' };
      Object.keys(NEED).forEach((r) => assert.ok(reg[r] && reg[r][0] === NEED[r], 'BASE_RECALC has ' + r + ' → ' + NEED[r]));
      // each registered calc exists and its result box is the page's
      const W = app.win;
      ['seprate', 'sephand', 'heater'].forEach((r) => {
        go(app, r);
        if (r === 'heater') { app.input('ih_qg', '2'); app.flush(20); }   // gas duty uses the Std basis (default gas rate 0)
        assert.strictEqual(typeof W[reg[r][0]], 'function', reg[r][0] + ' is a window function');
        W[reg[r][0]](); app.flush(20);
        const box = app.el(reg[r][1]);
        assert.ok(box && box.querySelector('.rrow'), r + ': result box ' + reg[r][1] + ' has .rrow rows (re-run condition)');
        const before = box.innerHTML;
        W.WTS_baseConditions.set('0C_101.325'); app.flush(50);
        assert.notStrictEqual(app.el(reg[r][1]).innerHTML, before, r + ': the result re-ran on the Std change');
        W.WTS_baseConditions.set('calc'); app.flush(50);
      });
    },
  },
  {
    name: 'W0U3 every Sm³ category carries a gas-basis sign; gasPI follows the 15 °C basis (units-48-03)',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units;
      go(app, 'buildup');   // its categories (gasPI) are added by 49-calc-buildup.js
      const sign = (c) => { const G = U.gasBasis.CATEGORIES; if (Object.prototype.hasOwnProperty.call(G, c)) return G[c]; const x = U.CATEGORIES[c]; return x && x.gasStd; };
      const missing = Object.keys(U.CATEGORIES).filter((c) => {
        const m = U.CATEGORIES[c] && U.CATEGORIES[c].metric;
        return m && /Sm³|Sm3/.test(String(m.label) + ' ' + String(m.unit)) && !(sign(c) === 1 || sign(c) === -1);
      });
      assert.strictEqual(J(missing), J([]), 'Sm³ categories without a gas-basis sign');
      assert.strictEqual(sign('gasPI'), 1, 'gasPI: gas volume in the numerator');
      U.setSystem('metric'); U.gasBasis.set('15C'); app.flush(20);
      const k = U.gasBasis.k();
      const v = U.convertCategory(1, 'gasPI', 'imperial', 'metric');
      assert.ok(Math.abs(v - 4.10697 / k) < 1e-9, 'gasPI 1 Mscf/d/psi = 4.10697 / k Sm³(15 °C)/d/kPa: ' + v);
      U.gasBasis.set('scf'); U.setSystem('imperial'); app.flush(20);
    },
  },
  {
    name: 'W0U4 Sm³ basis, site atmospheric pressure and well metadata are job keys; no key = each page keeps its own default (crosscut-48-04, metering-i05)',
    wp: WP,
    run(app, assert) {
      const W = app.win, B = W.WTS_baseConditions;
      assert.strictEqual(B.patm.get(), null, 'no setting by default');
      assert.strictEqual(J(B.patm.resolve(14.7)), J({ psia: 14.7, fromSetting: false }), 'no key → the page default (identity)');
      assert.strictEqual(B.patm.set(3).ok, false, 'below 4 psia refused');
      assert.strictEqual(B.patm.set(13.9).ok, true);
      assert.strictEqual(J(B.patm.resolve(14.696)), J({ psia: 13.9, fromSetting: true }));
      W.WTS_units.gasBasis.set('15C'); app.flush(20);
      W.WTS_wells.meta(null, { tz: '+04:00' });
      const c = W.WTS_wells.create('B'); app.flush(100);
      assert.ok(c.ok, 'well created');
      assert.strictEqual(W.WTS_units.gasBasis.get(), '15C', 'a new well keeps the job Sm³ basis');
      assert.strictEqual(B.patm.get(), 13.9, 'a new well keeps the site atmospheric pressure');
      W.WTS_wells.switchTo(W.WTS_wells.list()[0].id); app.flush(100);
      assert.strictEqual(W.WTS_units.gasBasis.get(), '15C', 'switch keeps it');
      assert.strictEqual(W.WTS_wells.meta(W.WTS_wells.list()[0].id).tz, '+04:00', 'meta of the first well');
      assert.ok(!W.WTS_wells._isWellKey('wts_metric_gas_basis') && !W.WTS_wells._isWellKey('wts_site_patm') && !W.WTS_wells._isWellKey('wts_wells_meta'), 'job keys');
      B.patm.set(null); W.WTS_units.gasBasis.set('scf'); app.flush(20);
      assert.strictEqual(app.storage.getItem('wts_site_patm'), null, 'clearing removes the key');
    },
  },
  {
    name: 'W0U5 WTS_wells.meta: additive, read writes nothing, tz validated, merge / null removes, removed with its well',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      assert.strictEqual(J(W.WTS_wells.meta()), J({}), 'empty by default');
      assert.strictEqual(app.storage.getItem('wts_wells_meta'), null, 'a read writes nothing');
      assert.strictEqual(W.WTS_wells.meta(null, { tz: '4:00' }).ok, false, 'tz must be ±hh:mm');
      assert.strictEqual(W.WTS_wells.meta('w99', { tz: '+04:00' }).ok, false, 'unknown well');
      const r = W.WTS_wells.meta(null, { tz: '-03:30', site: 'Pad A' });
      assert.ok(r.ok, 'merge'); assert.strictEqual(J(r.meta), J({ tz: '-03:30', site: 'Pad A' }));
      assert.strictEqual(J(W.WTS_wells.meta(null, { site: null }).meta), J({ tz: '-03:30' }), 'null removes a field');
      const c = W.WTS_wells.create('Second'); app.flush(100);
      W.WTS_wells.meta(c.id, { tz: '+01:00' });
      W.WTS_wells.remove(c.id); app.flush(100);
      const all = JSON.parse(app.storage.getItem('wts_wells_meta'));
      assert.ok(!(c.id in all), 'removed with its well');
    },
  },
  {
    name: 'W0U6 WTS_units.unitTable(): one spelling table — bare psi is gauge / difference, psia absolute, factors equal CATEGORIES (units-48-11)',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units;
      const t = U.unitTable();
      const by = {}; t.forEach((r) => { by[r.spelling] = r; });
      assert.strictEqual(by.psi.cat, 'pressure'); assert.strictEqual(by.psi.abs, false, 'bare psi = gauge (4.6.2 / Live Data rule)');
      assert.strictEqual(by.psia.cat, 'pressureA'); assert.strictEqual(by.psia.abs, true);
      assert.strictEqual(by.psig.cat, 'pressureG');
      assert.strictEqual(by.psi.factor, U.CATEGORIES.pressure.imperial.factor, 'the table repeats CATEGORIES, no second constant');
      assert.strictEqual(new Set(t.map((r) => r.spelling)).size, t.length, 'spellings unique');
    },
  },
];
