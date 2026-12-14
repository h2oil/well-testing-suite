'use strict';
// 5.6.8: the surge tank / skid gas rate displays in scf/d by default (owner 2026-12-14), with a unit choice on the orifice card
// (scf/d · Mscf/d · MMscf/d, device preference wtspref_gas_rate_unit). Engines stay in Mscf/d; Metric keeps the app gas unit.
const WP = 'GU';
const tick = () => new Promise((r) => setImmediate(r));
async function pump(app, n) { for (let i = 0; i < n; i++) { app.flush(1000); await tick(); await tick(); } }
const VALS = { WHP: 1234.5, WHT: 60, STP: 25, STT: 30, STD: 50, ANNP: 150 };

module.exports = [
  {
    name: 'GU1 helpers: scf/d default, Mscf/d and MMscf/d choices, cumulative units, bad keys refused',
    wp: WP,
    run(app, assert) {
      const L = app.win.WTS_liveSpread;
      assert.strictEqual(L.gasUnit(), 'scfd');
      assert.strictEqual(JSON.stringify(L.gasRateDisp(268.582)), JSON.stringify({ t: '268,582', u: 'scf/d', v: 268582 }));
      assert.strictEqual(L.gasCumDisp(1.5).t + ' ' + L.gasCumDisp(1.5).u, '1,500 scf');
      assert.ok(L.setGasUnit('mscfd')); assert.strictEqual(app.storage.getItem('wtspref_gas_rate_unit'), 'mscfd');
      assert.strictEqual(L.gasRateDisp(268.582).u, 'Mscf/d'); assert.match(L.gasRateDisp(268.582).t, /^268\.6$/);
      assert.ok(L.setGasUnit('mmscfd')); assert.strictEqual(L.gasRateDisp(268.582).t + ' ' + L.gasRateDisp(268.582).u, '0.2686 MMscf/d');
      assert.ok(!L.setGasUnit('bogus')); assert.strictEqual(L.gasUnit(), 'mmscfd');
      app.storage.setItem('wtspref_gas_rate_unit', 'junk'); assert.strictEqual(L.gasUnit(), 'scfd', 'unknown stored value → default');
      assert.strictEqual(L.gasRateDisp(null).t, '—');
    },
  },
  {
    name: 'GU2 orifice card: rate in scf/d, unit buttons switch card, KPI and Viewer tile; Metric unchanged',
    wp: WP, timeoutMs: 60000,
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const b = L.build(M.defaultConfig(), { template: 'surgeTank' });
      const S = M.createSlave({ unit: 1, sizes: { holding: 32 } });
      b.config.tags.forEach((t) => S.setValue('holding', M.protocolAddress(t.address, 'holding', b.config.base), 'float32', 'CDAB', VALS[t.name]));
      b.config.devices.forEach((d) => { d.transport = 'sim'; });
      const orig = M.transports.sim; M.transports.sim = (o) => orig(Object.assign({}, o, { slave: S }));
      try {
        M.saveConfig(b.config);
        app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: '2d' }));
        app.hook.nav('wellos'); app.flush(10); await pump(app, 3);
        app.input('wos_orf_d', '1.0'); app.input('wos_orf_D', '2.067'); app.click(app.find('[data-act="orf-save"]'));
        await pump(app, 3);
        assert.match(app.el('wos_orf_res').textContent, /Gas rate268,5\d\d scf\/d/);
        assert.match(app.el('wos_kpis').textContent, /Tank gas \(orifice\)268,5\d\d scf\/d/);
        assert.match(app.el('wos_orf_res').textContent, /Cumulative gas[\d,.]+ scf|Cumulative gas—/);
        const btns = app.findAll('#wos_orfcard [data-act="orf-unit"]');
        assert.strictEqual(btns.map((x) => x.textContent).join('|'), 'scf/d|Mscf/d|MMscf/d');
        app.click(btns[1]); await pump(app, 2);
        assert.match(app.el('wos_orf_res').textContent, /Gas rate268\.\d Mscf\/d/);
        assert.match(app.el('wos_kpis').textContent, /Tank gas \(orifice\)268\.\d Mscf\/d/);
        assert.strictEqual(app.find('#wos_orfcard [data-act="orf-unit"][aria-pressed="true"]').getAttribute('data-u'), 'mscfd');
        app.click(app.find('#wos_orfcard [data-act="orf-unit"][data-u="scfd"]')); await pump(app, 2);
        assert.match(app.el('wos_orf_res').textContent, /Gas rate268,5\d\d scf\/d/);
        // Metric: the app gas-rate unit, not scf/d
        W.WTS_units.setSystem('metric'); await pump(app, 2);
        assert.ok(!/scf\/d/.test(app.el('wos_orf_res').textContent), 'metric shows the metric unit');
        W.WTS_units.setSystem('imperial'); await pump(app, 1);
        app.hook.nav('home'); app.flush(5000);
        assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      } finally { M.transports.sim = orig; }
    },
  },
];
