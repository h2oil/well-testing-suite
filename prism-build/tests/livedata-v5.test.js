// 5.0 lane L2 — B7 / §11.2 Live Data items (historian 47, Modbus station 61, Mini WellOS 63; docs/V5-PLAN.md §4.2, §11.2):
//   livedata-20 demo stops on leave, "Log form data" without a polling interval; livedata-21 decimal comma in ';' restores;
//   livedata-22 differential psi; livedata-23 display units on the chips; livedata-24 coverage + heartbeat; livedata-25 / rule U4
//   export → import identity; livedata-26 alarm CSV events; livedata-27 spellings; livedata-28 totals resolution; dfit_buildup-16.
// Hand values (exact definitions): 1 psi = 6.894757293168 kPa; 20,000 kPa(g) = 2,900.754755 psi(g) → + 14.696 = 2,915.450755 psia.
// Every test fails on v5/w0 (4.8.1 + Wave 0).
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WP = 'V5L2LD';
const KPA_PSI = 6.894757293168;
const T0 = Date.UTC(2026, 8, 29, 9, 0, 0);
const HOUR = 3600000;
const tick = () => new Promise((r) => setImmediate(r));
async function settle(app, maxRounds) {
  let quiet = 0;
  for (let i = 0; i < (maxRounds || 4000) && quiet < 25; i++) {
    await tick();
    if (app.pendingTimers()) { app.flushUntilIdle(20000); quiet = 0; } else quiet++;
  }
}
const near = (assert, a, b, tol, what) => assert.ok(Number.isFinite(a) && Math.abs(a - b) <= tol, what + ': got ' + a + ', want ' + b + ' ± ' + tol);
function loadStation() {
  const D = path.resolve(__dirname, '..');
  const ctx = { console: { log() {}, warn() {}, error() {} }, Math, Date, JSON, setTimeout, clearTimeout, Promise, Uint8Array, Uint16Array, Float64Array, DataView, ArrayBuffer, Buffer };
  ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['60-modbus-core.js', '61-modbus-station.js']) vm.runInContext(fs.readFileSync(path.join(D, f), 'utf8'), ctx, { filename: f });
  return ctx.WTS_modbus;
}
const H = (app) => app.win.WTS_historian;
const openHist = (app) => { app.click(app.find('.nav-btn[data-p="historian"]')); if (!app.el('hist_root')) throw new Error('historian page did not render'); };

module.exports = [
  {
    name: 'LV1 livedata-20: the demo generator stops when the historian page is left; "Log form data" keeps no 5 s interval while the simulator is not running',
    wp: WP,
    async run(app, assert) {
      const Hh = H(app);
      openHist(app); await settle(app);
      Hh.demo.start();
      assert.ok(Hh.demo.running());
      app.click(app.find('.nav-btn[data-p="home"]'));
      app.flush(1500);
      assert.strictEqual(Hh.demo.running(), false, 'demo stopped within a second of leaving (4.8: ran on for up to 1 h)');
      await settle(app);
      const before = app.pendingTimers();
      Hh.logForm(true);
      assert.strictEqual(app.pendingTimers(), before, 'no interval armed with the simulator stopped');
      app.win.WTS_state = app.win.WTS_state || {};
      app.win.WTS_state.sim = { running: true, rates: { gas_mmscfd: 9.5, oil_stbd: 1200 }, cum: {} };
      app.win.document.dispatchEvent(new app.win.CustomEvent('wts:calc', { detail: { inputs: { Pwh: 2000 } } }));
      assert.ok(app.pendingTimers() > before, 'simulator running: the summary timer is armed on the next form calculation');
      app.win.WTS_state.sim.running = false;
      app.flush(5100);
      assert.strictEqual(app.pendingTimers(), before, 'and it stops itself when the simulator stops');
      Hh.logForm(false);
      await settle(app);
    }
  },
  {
    name: 'LV2 livedata-21: a ";" restore reads decimal commas (12,5 / 1.234,5 / 13 → 12.5, 1234.5, 13), long and wide layouts',
    wp: WP,
    async run(app, assert) {
      const Hh = H(app);
      let r = await Hh.importFile('time_utc;tag;value;unit\r\n2026-09-29T08:00:00Z;A;12,5;bar\r\n2026-09-29T08:00:01Z;A;1.234,5;bar\r\n2026-09-29T08:00:02Z;A;13;bar\r\n', { name: 'dc.csv' });
      assert.strictEqual(r.inserted, 3, 'all three rows (4.8.1 kept 1)'); assert.strictEqual(r.invalid, 0);
      const q = await Hh.query({ tags: ['A'] });
      assert.deepStrictEqual(Array.from(q.series[0].v), [12.5, 1234.5, 13]);
      r = await Hh.importFile('time_utc;W [bar]\r\n2026-09-29T08:00:00Z;2,25\r\n2026-09-29T08:00:01Z;3,5\r\n', { name: 'w.csv' });
      assert.strictEqual(r.inserted, 2);
      assert.deepStrictEqual(Array.from((await Hh.query({ tags: ['W'] })).series[0].v), [2.25, 3.5]);
      r = await Hh.importFile('time_utc,C [bar]\r\n2026-09-29T08:00:00Z,"1,234.5"\r\n', { name: 'c.csv' });
      assert.strictEqual(r.invalid, 1, 'a comma file keeps the plain reading (no decimal comma)');
      await settle(app);
    }
  },
  {
    name: 'LV3 dfit_buildup-16: the historian wide CSV names gauge units explicitly (kPa → kPa(g)); Build-up reads it 14.696 psi higher; a bare header is flagged',
    wp: WP,
    async run(app, assert) {
      const Hh = H(app), D = app.win.WTS_buildup.data;
      Hh.record([{ tag: 'BHP', unit: 'kPa', t: T0 - 2 * HOUR, v: 20000 }, { tag: 'BHP', unit: 'kPa', t: T0 - HOUR, v: 20500 }, { tag: 'BHPA', unit: 'psia', t: T0 - HOUR, v: 3000 }]);
      const x = await Hh.exportCSV({ tags: ['BHP', 'BHPA'], layout: 'wide', download: false });
      const head = x.text.split('\r\n')[0];
      assert.strictEqual(head, 'time_utc,epoch_ms,BHP [kPa(g)],BHPA [psia]');
      assert.strictEqual(D.headerPUnit('BHP [kPa(g)]'), 'kPag');
      const one = 'time_utc,BHP [kPa(g)]\n' + x.text.split('\r\n').slice(1).filter(Boolean).map((l) => l.split(',').slice(0, 1).concat(l.split(',').slice(2, 3)).join(',')).join('\n') + '\n';
      const sn = D.sniff(one), rec = D.parse(one, { cols: sn.cols, timeFormat: sn.timeFormat, zone: { mode: 'fixed', offsetMin: 0 }, pUnit: sn.pUnitGuess, patm: 14.696 });
      const R = rec.record || rec;
      near(assert, R.p[0], 20000 / KPA_PSI + 14.696, 1e-6, 'gauge kPa → psia (4.8.1 read 2,900.75 with a green tick)');
      assert.strictEqual(D.headerPUnitBare('BHP [kPa]'), true); assert.strictEqual(D.headerPUnitBare('BHP [kPa(g)]'), false);
      assert.strictEqual(D.headerPUnitBare('Pressure (psi) Gauge 1'), true); assert.strictEqual(D.headerPUnitBare('p (bar a)'), false);
      assert.ok(/bare unit/i.test(D.BARE_NOTE));
      await settle(app);
    }
  },
  {
    name: 'LV4 livedata-25 + rule U4: a historian export in app units (Metric, decimal comma on) re-imports through WTS_import to the recorded values within 1e-9',
    wp: WP,
    async run(app, assert) {
      const W = app.win, Hh = H(app), M = W.WTS_modbus, I = W.WTS_import;
      assert.ok(I && !I.NOT_BUILT, 'WTS_import built');
      Hh.record([{ tag: 'WHP', unit: 'psig', t: T0 - HOUR, v: 1500.123 }, { tag: 'QG', unit: 'MMscf/d', t: T0 - HOUR, v: 9.875 }, { tag: 'QO', unit: 'bbl/d', t: T0 - HOUR, v: 1234.5 }, { tag: 'WHT', unit: 'degF', t: T0 - HOUR, v: 176.4 }]);
      W.WTS_units.setSystem('metric');
      if (W.WTS_a11y && W.WTS_a11y.decimalComma) W.WTS_a11y.decimalComma(true);
      M.setDisplayMode('app');
      const x = await Hh.exportCSV({ tags: ['WHP', 'QG', 'QO', 'WHT'], layout: 'wide', units: 'app', download: false });
      const head = x.text.split('\r\n')[0];
      assert.ok(/WHP \[kPa\(g\)\]/.test(head) && /QG \[10³ Sm³\/d\]/.test(head), head);
      const r = I.map(x.text, { columns: [{ match: '/^WHP/', key: 'whp_psig' }, { match: '/^QG/', key: 'qg_mscfd' }, { match: '/^QO/', key: 'qo_stbd' }, { match: '/^WHT/', key: 'wht_F' }, { match: 'epoch_ms', key: null }] });
      assert.ok(r.ok, JSON.stringify(r.errors));
      const row = r.rows[0], rel = (a, b) => Math.abs(a - b) / Math.abs(b);
      assert.ok(rel(row.whp_psig, 1500.123) <= 1e-9, 'WHP ' + row.whp_psig);
      assert.ok(rel(row.qg_mscfd, 9875) <= 1e-9, 'QG ' + row.qg_mscfd + ' Mscf/d');
      assert.ok(rel(row.qo_stbd, 1234.5) <= 1e-9, 'QO ' + row.qo_stbd);
      assert.ok(rel(row.wht_F, 176.4) <= 1e-9, 'WHT ' + row.wht_F);
      near(assert, M.displayValue(100, 'psig', { mode: 'app' }).v, 100 * KPA_PSI, 1e-9, 'displayValue: exact kPa');
      M.setDisplayMode('tag'); W.WTS_units.setSystem('imperial');
      if (W.WTS_a11y && W.WTS_a11y.decimalComma) W.WTS_a11y.decimalComma(false);
      await settle(app);
    }
  },
  {
    name: 'LV5 livedata-22 / -23 / -27: differential psi (psid, the form choke ΔP) never shows psig; chips show the display unit; field spellings',
    wp: WP,
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus;
      assert.deepStrictEqual(Array.from(M.unitCategories('psid')), ['pressureD']);
      assert.deepStrictEqual(Array.from(M.unitCategories('psi')), ['pressureG'], 'a bare psi stays gauge (rule U2)');
      W.WTS_units.setSystem('metric');
      const d = M.displayValue(250, 'psi', { cat: 'pressureD', mode: 'app' });
      assert.ok(d.converted && d.u === 'kPa', 'differential label kPa, not kPa(g): ' + d.u);
      near(assert, d.v, 250 * KPA_PSI, 1e-9, 'exact');
      const Hh = H(app);
      Hh.record([{ tag: 'FORM.CHOKE_DP', device: 'form', unit: 'psi', t: T0 - HOUR, v: 250 }, { tag: 'PT-9', unit: 'psig', t: T0 - HOUR, v: 100 }]);
      M.setDisplayMode('app');
      const x = await Hh.exportCSV({ tags: ['FORM.CHOKE_DP', 'PT-9'], layout: 'wide', units: 'app', download: false });
      assert.ok(/FORM\.CHOKE_DP \[kPa\]/.test(x.text.split('\r\n')[0]), 'choke ΔP exported as kPa: ' + x.text.split('\r\n')[0]);
      M.setDisplayMode('tag');
      const xt = await Hh.exportCSV({ tags: ['FORM.CHOKE_DP', 'PT-9'], layout: 'wide', download: false });
      assert.strictEqual(xt.text.split('\r\n')[0], 'time_utc,epoch_ms,FORM.CHOKE_DP [psi],PT-9 [psig]', 'tag units: the ΔP stays psi (never psig)');
      M.setDisplayMode('app');
      openHist(app); await settle(app);
      const chip = app.find('#hist_tagpick [data-tag="PT-9"]');
      assert.ok(chip && /kPa\(g\)/.test(chip.textContent) && !/psig/.test(chip.textContent), 'chip shows the display unit: ' + (chip && chip.textContent));
      const tbl = String(app.el('hist_tags_wrap').textContent);
      assert.ok(/kPa\(g\)/.test(tbl), 'tag table shows the display unit');
      M.setDisplayMode('tag'); W.WTS_units.setSystem('imperial');
      app.click(app.find('.nav-btn[data-p="home"]'));
      // livedata-27 spellings (Live Data table)
      near(assert, M.toCanonical(100, 'kPa g', 'pressureG'), 100 / KPA_PSI, 1e-9, 'kPa g');
      near(assert, M.toCanonical(1, 'bar a', 'pressureG'), 100 / KPA_PSI - 101.325 / KPA_PSI, 1e-9, 'bar a → psig');
      near(assert, M.toCanonical(27.707, 'inH2O', 'pressureD'), 1, 1e-9, 'inH2O');
      near(assert, M.toCanonical(5, 'STB/day', 'liquidRate'), 5, 0, 'STB/day');
      near(assert, M.toCanonical(1, 'kg/h', 'massRate'), 1 / 0.45359237, 1e-12, 'kg/h');
      near(assert, M.toCanonical(760, 'mmHg', 'pressureG'), 760 * 0.133322387415 / KPA_PSI - 101.325 / KPA_PSI, 1e-9, 'mmHg (absolute) → psig');
      const nm = M.toCanonical(1e6, 'Nm3/d', 'gasRate');
      near(assert, nm, (1e6 / (1e6 * 0.028316846592)) * (101.325 / KPA_PSI / 14.696) * (519.67 / 491.67), 1e-9, 'Nm³/d → MMSCFD at 60 °F / 14.696 psia');
      await settle(app);
    }
  },
  {
    name: 'LV6 livedata-24: integrate() reports the covered share of the range; the station logs a heartbeat every 30 min inside the log deadband',
    wp: WP,
    async run(app, assert) {
      const Hh = H(app);
      Hh.record([{ tag: 'Q', unit: 'bbl/d', t: T0 - 3 * HOUR, v: 1200 }, { tag: 'Q', unit: 'bbl/d', t: T0, v: 1250 }]);
      const g = await Hh.integrate({ tag: 'Q', from: T0 - 3 * HOUR, to: T0 });
      near(assert, g.area / 86400000, 50, 2e-5, '1,200 bbl/d held 1 h = 50 bbl (the hold limit; the range end is inclusive, +1 ms)');
      near(assert, g.coverage, 1 / 3, 1e-6, 'coverage 1 h of 3'); assert.strictEqual(g.partial, true); near(assert, g.gapMs, 2 * HOUR, 2, 'gap 2 h');
      await settle(app);
      const M = loadStation();
      let t = 1e9;
      const S = M.createSlave({ unit: 1 });
      const st = M.createStation({ devices: [{ id: 'd1', name: 'PLC', transport: 'sim', pollMs: 1000, timeoutMs: 50, retries: 0 }],
        tags: [{ id: 'a', name: 'QO', device: 'd1', table: 'holding', address: 0, type: 'float32', unit: 'bbl/d', logDeadband: 10 }] }, { now: () => t, slave: S });
      const logged = [];
      st.on('poll', (e) => (e.batch || []).forEach((b) => logged.push(b.t)));
      S.setValue('holding', 0, 'float32', 'ABCD', 1200);
      for (let k = 0; k <= 7; k++) { await st.pollNow(); t += 600000; }
      assert.deepStrictEqual(logged.map((x) => (x - 1e9) / 60000), [0, 30, 60], 'steady reading logged at 0, 30, 60 min (4.8.1: 0 only)');
      st.dispose();
      const st2 = M.createStation({ devices: [{ id: 'd1', name: 'PLC', transport: 'sim', pollMs: 1000, timeoutMs: 50, retries: 0 }],
        tags: [{ id: 'a', name: 'QO', device: 'd1', table: 'holding', address: 0, type: 'float32', unit: 'bbl/d', logDeadband: 10, logMinMs: 3600000 }] }, { now: () => t, slave: S });
      const logged2 = [], t0b = t;
      st2.on('poll', (e) => (e.batch || []).forEach((b) => logged2.push(b.t)));
      for (let k = 0; k <= 7; k++) { await st2.pollNow(); t += 600000; }
      assert.deepStrictEqual(logged2.map((x) => (x - t0b) / 60000), [0, 60], 'logMinMs 1 h still wins over the 30 min heartbeat');
      st2.dispose();
    }
  },
  {
    name: 'LV7 livedata-26 / -28: alarm CSV events keep tag, device, level and unit; totals show ≥ 3 significant figures; tag spellings agree with WTS_import',
    wp: WP,
    async run(app, assert) {
      const M = app.win.WTS_modbus, I = app.win.WTS_import;
      const A = M.createAlarmManager ? M.createAlarmManager() : null;
      assert.ok(A, 'alarm manager');
      A.update('t1', 'HI', { t: T0, tag: 'PT-1', device: 'D', value: 3400, limit: 3300, unit: 'psig', msg: 'high' });
      A.update('t1', null, { t: T0 + 1000, tag: 'PT-1' });
      const lines = A.toCsv().trim().split('\r\n');
      assert.ok(/,unit$/.test(lines[0]));
      const ev = lines.filter((l) => /^event,/.test(l));
      assert.ok(ev.length >= 2 && ev.every((l) => /^event,[^,]+,PT-1,D,HI,/.test(l)), 'event rows name the tag / device / level: ' + ev.join(' | '));
      assert.ok(ev.every((l) => /,psig$/.test(l)), 'and the unit');
      A.update('t2', 'HI', { t: T0 + 2000, tag: 'PT-2', device: 'D', value: 99, limit: 90, unit: 'bar' });
      const l2 = A.toCsv().trim().split('\r\n');
      assert.ok(l2.some((l) => /^alarm,.*,PT-2,D,HI,.*,bar$/.test(l)), 'active alarm row with its unit');
      assert.ok(A.ack('t1', T0 + 3000), 'acknowledge the returned alarm (removed from the list)');
      const ackRow = A.toCsv().trim().split('\r\n').filter((l) => /Acknowledged PT-1/.test(l))[0];
      assert.ok(ackRow && /^event,[^,]+,PT-1,D,HI,ack,/.test(ackRow) && /,psig$/.test(ackRow), 'the ack of an RTN alarm keeps its tag fields: ' + ackRow);
      // every Live Data pressure / rate spelling converts the same way through the one import table (exact factors)
      const sp = [['psig', 'pressureG', 'x_psig'], ['kPa', 'pressureG', 'x_psig'], ['barg', 'pressureG', 'x_psig'], ['bara', 'pressureG', 'x_psig'], ['kPa(a)', 'pressureG', 'x_psig'],
        ['MPa', 'pressureG', 'x_psig'], ['kgf/cm2', 'pressureG', 'x_psig'], ['psid', 'pressureD', 'x_psi'], ['inH2O', 'pressureD', 'x_psi'], ['bbl/d', 'liquidRate', 'x_stbd'],
        ['m3/h', 'liquidRate', 'x_stbd'], ['gpm', 'liquidRate', 'x_stbd'], ['L/s', 'liquidRate', 'x_stbd'], ['°C', 'temperature', 'x_F'], ['K', 'temperature', 'x_F']];
      app.win.WTS_baseConditions.patm.set(101.325 / KPA_PSI);
      sp.forEach(([u, cat, key]) => near(assert, M.toCanonical(123.4, u, cat), I.toCanon(123.4, u, key), 1e-9, u + ' (Live Data vs import)'));
      const gs = [['MMscf/d', 1], ['Mscf/d', 1e-3], ['e3m3/d', 1000 / (1e6 * 0.028316846592)]];
      gs.forEach(([u, f]) => near(assert, M.toCanonical(7, u, 'gasRate') * 1000, I.toCanon(7, u, 'x_mscfd'), 1e-9, u));
      // totals card resolution (63): every volume keeps ≥ 3 significant figures (4.8.1: 0.022 MMSCF in 1,000 scf steps)
      app.click(app.find('.nav-btn[data-p="wellos"]'));
      const C = M.wellos.controller();
      C.ui().speed = 60;
      await app.flushAsync(3200);
      C.renderTotals();
      const vals = app.findAll('#wos_tot .rv').map((e) => String(e.textContent).trim()).filter((v) => /\d/.test(v));
      assert.ok(vals.length >= 2, 'totals shown: ' + vals.join(' | '));
      vals.forEach((v) => {
        const num = v.split(' ')[0].replace(/,/g, '');
        const sig = num.replace('.', '').replace(/^0+/, '').length;
        assert.ok(sig >= 3, 'at least 3 significant figures: ' + v);
      });
      app.click(app.find('.nav-btn[data-p="home"]'));
      await settle(app);
    }
  }
];
