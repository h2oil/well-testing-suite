'use strict';
// 5.6.4: forgiving tag-unit spellings and a unit-mismatch message that names the tag unit (Mini WellOS "unit mismatch" report).
const WP = 'LIVE';
module.exports = [
  {
    name: 'LU1 phone / SCADA spellings convert; every existing spelling unchanged',
    wp: WP,
    run(app, assert) {
      const M = app.win.WTS_modbus;
      const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, m + ': ' + a + ' vs ' + b);
      [['ºC', 50], ['˚C', 50], ['℃', 50], ['oC', 50], ['C°', 50], ['deg.C', 50], ['degC.', 50], ['° C', 50], ['°C', 50], ['degC', 50], ['C', 50]]
        .forEach(([u, v]) => near(M.toCanonical(10, u, 'temperature'), v, u));
      near(M.toCanonical(10, '℉', 'temperature'), 10, '℉');
      [['psig.', 10], ['lb/in²', 10], ['PSIG​', 10], ['psig', 10], ['psi g', 10], ['kg/cm²', 10 * 98.0665 / 6.894757293168361]]
        .forEach(([u, v]) => assert.ok(Math.abs(M.toCanonical(10, u, 'pressureG') - v) < 1e-6, u));
      assert.ok(isNaN(M.toCanonical(10, 'bbl/d', 'pressureG')), 'a wrong unit still does not convert');
      near(M.toCanonical(1, 'in. h2o', 'pressureD'), 1 / 27.707, 'in. h2o kept');
      near(M.toCanonical(1, '10³ m³/d', 'gasRate'), M.toCanonical(1, 'e3m3/d', 'gasRate'), '10³ m³/d kept');
      assert.strictEqual(JSON.stringify(M.unitCategories('inH2O')), '["pressureD"]', 'inH2O still psid only');
    },
  },
  {
    name: 'LU2 a unit that does not fit: the message names the tag unit and the units that would',
    wp: WP,
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const b = L.build(M.defaultConfig(), { template: 'surgeTank' }); assert.ok(b.ok);
      b.config.tags.forEach((t) => { if (t.name === 'WHP') t.unit = 'bbl/d'; });
      const S = M.createSlave({ unit: 1, sizes: { holding: 32 } });
      b.config.tags.forEach((t) => S.setValue('holding', M.protocolAddress(t.address, 'holding', 1), 'float32', 'CDAB', 100));
      const st = M.createStation(b.config, { transportFor: () => M.transports.sim({ slave: S }) });
      await st.pollNow(); await new Promise((r) => setImmediate(r));
      const v = st.getVar('whp');
      assert.strictEqual(v.unitErr, true);
      assert.ok(/^unit "bbl\/d" is not a pressure unit \(use psig/.test(v.err), v.err);
      assert.ok(Math.abs(st.getVar('wht').value - 212) < 1e-6 && !st.getVar('wht').unitErr, 'WHT °C still converts');
      st.dispose(); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0);
    },
  },
];
