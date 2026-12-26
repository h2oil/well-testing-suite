// Release 4.8 lane livedata — engineering depth (audit livedata-05, -10, -15, -16, -17; batch 3).
//
//   LE1  more tag units (MPa(a), mbar, atm (absolute), kg/cm²(a), °R, 10⁶ m³/d, m³/min, L/s …) and the gas base of a gas
//        tag: a standard volume at 15 °C / 101.325 kPa (or 0 °C) is referred to the app scf base by the ideal-gas ratio;
//        no gas base = the volume factor alone (as before); config / CSV keep the new tag fields
//   LE2  historian time-weighted mean ('twa'): a sample held until the next row (or holdMs), carried in from before the
//        range, split at bucket edges; bad rows end the hold; 'avg' (sample mean) unchanged; the same on memory, sql.js
//        and IndexedDB; a rolled-up minute counts as its mean held for 60 s
//   LE3  historian integrate(): 1,200 STB/d for 30 min = 25.000 bbl; a 15 min gap beyond the hold is not counted
//   LE4  station cumulative volume (1,200 STB/d × 30 min = 25 bbl; gap over the stale limit not integrated; reset) and the
//        flat-line alarm (FLAT after the window within the band, cleared by a change, no false alarm after a gap)
//   LE5  alarm list CSV (alarm manager) and the Mini WellOS "Alarms CSV" / cumulative volume card
//   LE6  one display path: WTS_modbus.displayValue in Metric (barg → kPa(g)), m³/d alone not converted; Modbus page live
//        column and historian export in app units; historian lanes key one physical unit (degF = °F, MMscf/d = MMSCFD)
//   LE7  tag CSV with ';' and decimal commas imports; exception 1 on a write through the bridge says why
//
// Hand values: 1 psi = 6.894757293168 kPa, 1 atm = 101.325 kPa (NIST SP 811); 1 ft³ = 0.028316846592 m³,
// 1 bbl = 0.158987294928 m³ (exact). Base ratio = (Pb_tag / Pb_app) × (Tb_app / Tb_tag) with °R = °F + 459.67.
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WP = 'MODBUS';
const D = path.resolve(__dirname, '..');
const KPA_PSI = 6.894757293168, ATM = 101.325 / KPA_PSI, FT3 = 0.028316846592, BBL = 0.158987294928;

function load(extra) {
  const ctx = Object.assign({ console: { log() {}, warn() {}, error() {} }, Math, Date, JSON, setTimeout, clearTimeout, Promise,
    Uint8Array, Uint16Array, Float64Array, DataView, ArrayBuffer, Buffer }, extra || {});
  ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['60-modbus-core.js', '61-modbus-station.js']) vm.runInContext(fs.readFileSync(path.join(D, f), 'utf8'), ctx, { filename: f });
  return ctx.WTS_modbus;
}
const near = (assert, a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b);
const { createIndexedDB } = require('./_idb-mock');
const REPO = path.resolve(D, '..');
const LIBDIR = path.join(REPO, 'ios-app', 'ios-additions', 'libs');
const tick = () => new Promise((r) => setImmediate(r));
function libFile(url) { const b = path.basename(String(url)); return b === 'index.mjs' ? 'sqlite3.mjs' : b; }
function useLibs(app) { app.win.WTS_historian._test.fetchBytes = (url) => fs.readFileSync(path.join(LIBDIR, libFile(url))); }
function useIdb(app) { const idb = createIndexedDB(); app.win.indexedDB = idb.indexedDB; app.win.IDBKeyRange = idb.IDBKeyRange; return idb; }
const H0 = Date.UTC(2026, 8, 29, 6, 0, 0), MIN = 60000, HOUR = 3600000;
// h5 of the audit: 100 at the top of the hour, then 200 every second for the last minute (logged by exception)
function h5(H) {
  const s = [{ tag: 'P', t: H0, v: 100, q: 'good', unit: 'psig' }];
  for (let i = 0; i < 60; i++) s.push({ tag: 'P', t: H0 + 59 * MIN + i * 1000, v: 200, q: 'good', unit: 'psig' });
  // second hour: 50 good, a bad row at +20 min ends the hold, 80 at +40 min
  s.push({ tag: 'P', t: H0 + HOUR, v: 50, q: 'good', unit: 'psig' }, { tag: 'P', t: H0 + HOUR + 20 * MIN, v: null, q: 'bad', unit: 'psig' },
    { tag: 'P', t: H0 + HOUR + 40 * MIN, v: 80, q: 'good', unit: 'psig' });
  // a stale-only tag
  s.push({ tag: 'S', t: H0, v: 10, q: 'stale', unit: 'psig' }, { tag: 'S', t: H0 + 30 * MIN, v: 20, q: 'stale', unit: 'psig' });
  H.record(s);
}
async function twaCase(app, assert, label) {
  const H = app.win.WTS_historian;
  h5(H); await H.flush();
  const q = (o) => H.query(Object.assign({ tags: ['P'], agg: 'twa', bucketMs: HOUR }, o)).then((r) => r.series[0]);
  const a = await q({ from: H0, to: H0 + 2 * HOUR - 1 });
  near(assert, a.v[0], (100 * 3540 + 200 * 60) / 3600, 1e-9, label + ' hour 1 time-weighted (audit h5: 101.67)');
  // hour 2: 50 for 20 min, bad 20 min (no value), 80 for 20 min
  near(assert, a.v[1], (50 * 20 + 80 * 20) / 40, 1e-9, label + ' hour 2: the bad row ends the hold');
  assert.strictEqual(a.q[0], 0); assert.strictEqual(a.w[1], 40 * MIN, label + ' held time');
  const avg = (await H.query({ tags: ['P'], agg: 'avg', bucketMs: HOUR, from: H0, to: H0 + HOUR - 1 })).series[0];
  near(assert, avg.v[0], (100 + 200 * 60) / 61, 1e-9, label + ' sample mean unchanged (198.36)');
  const h10 = await q({ from: H0, to: H0 + HOUR - 1, holdMs: 10 * MIN });
  near(assert, h10.v[0], (100 * 600 + 200 * 60) / 660, 1e-9, label + ' hold limit 10 min');
  const c = await q({ from: H0 + 30 * MIN, to: H0 + HOUR - 1, bucketMs: 30 * MIN });
  near(assert, c.v[0], (100 * 1740 + 200 * 60) / 1800, 1e-9, label + ' carried in from before the range');
  const st = (await H.query({ tags: ['S'], agg: 'twa', bucketMs: HOUR, from: H0, to: H0 + HOUR - 1 })).series[0];
  near(assert, st.v[0], (10 * 30 + 20 * 30) / 60, 1e-9, label + ' stale-only bucket'); assert.strictEqual(st.q[0], 1);
  return a;
}

module.exports = [
  {
    name: 'LE1 tag units: MPa(a) / mbar / atm / kg/cm²(a) / °R / 10⁶ m³/d / m³/min / L/s; gas base 15 °C and 0 °C → app scf base',
    wp: WP,
    run(app, assert) {
      const M = load();
      const tc = (v, u, c, b) => M.toCanonical(v, u, c, b);
      near(assert, tc(1, 'MPa(a)', 'pressureG'), 1000 / KPA_PSI - ATM, 1e-9, 'MPa(a) → psig');
      near(assert, tc(1000, 'mbar', 'pressureG'), 100 / KPA_PSI, 1e-9, 'mbar(g) → psig');
      near(assert, tc(2, 'atm', 'pressureG'), ATM, 1e-9, 'atm is absolute: 2 atm = 1 atm gauge');
      near(assert, tc(1, 'kg/cm2a', 'pressureG'), 98.0665 / KPA_PSI - ATM, 1e-9, 'kg/cm²(a)');
      near(assert, tc(519.67, '°R', 'temperature'), 60, 1e-9, '°R');
      near(assert, tc(1, '10^6 m3/d', 'gasRate'), 1 / FT3, 1e-9, '10⁶ m³/d → MMSCFD');
      near(assert, tc(1, 'm3/min', 'gasRate'), 1440 / (1e6 * FT3), 1e-12, 'm³/min gas');
      near(assert, tc(1, 'm3/min', 'liquidRate'), 1440 / BBL, 1e-9, 'm³/min liquid');
      near(assert, tc(1, 'L/s', 'liquidRate'), 86400 / 1000 / BBL, 1e-9, 'L/s → bbl/d (543.44)');
      // gas base: 100 10³ m³/d at 15 °C / 101.325 kPa → MMSCFD at 60 °F / 14.696 psia
      const vol = 100e3 / (1e6 * FT3);                                     // 3.5314667 MMSCFD by volume only
      const f15 = (ATM / 14.696) * ((60 + 459.67) / (59 + 459.67));       // 1.0019245
      near(assert, tc(100, 'e3m3/d', 'gasRate'), vol, 1e-12, 'no gas base: volume factor only (as before 4.8)');
      near(assert, tc(100, 'e3m3/d', 'gasRate', '15C_101.325'), vol * f15, 1e-12, '15 °C base');
      assert.ok(Math.abs(f15 - 1.0019245) < 1e-6, 'hand factor 15 °C → 60 °F ≈ +0.19 %: ' + f15);
      const f0 = (ATM / 14.696) * (519.67 / 491.67);
      near(assert, tc(1000, 'Sm3/d', 'gasRate', '0C_101.325'), 1000 / (1e6 * FT3) * f0, 1e-12, '0 °C base (+5.7 %)');
      near(assert, M.fromCanonical(tc(7, 'e3m3/d', 'gasRate', '15C_101.325'), 'e3m3/d', 'gasRate', '15C_101.325'), 7, 1e-12, 'round trip');
      assert.strictEqual(tc(5, 'barg', 'pressureG', '15C_101.325'), tc(5, 'barg', 'pressureG'), 'gas base ignored for pressure');
      // the app scf base follows the Std setting: at 15 °C / 101.325 kPa the factor is 1
      const M2 = load({ WTS_baseConditions: { resolve: () => ({ Tb_F: 59, Pb_psia: ATM }) } });
      near(assert, M2.toCanonical(100, 'e3m3/d', 'gasRate', '15C_101.325'), vol, 1e-12, 'app base 15 °C: no base factor');
      // config + CSV keep the new fields; the gas base picks gasRate for a shared spelling
      const cfg = M.demoConfig();
      const g = cfg.tags.find((t) => t.name === 'GAS_RATE');
      g.unit = 'e3m3/d'; g.gasBase = '15C_101.325'; g.flatS = 600; g.flatBand = 0.01;
      const n = M.normalizeConfig(cfg);
      const g2 = n.config.tags.find((t) => t.name === 'GAS_RATE');
      assert.strictEqual(g2.gasBase, '15C_101.325'); assert.strictEqual(g2.flatS, 600); assert.strictEqual(g2.flatBand, 0.01);
      const back = M.tagsFromCsv(M.tagsToCsv(n.config), n.config);
      const g3 = M.normalizeConfig(Object.assign({}, n.config, { tags: back.tags })).config.tags.find((t) => t.name === 'GAS_RATE');
      assert.deepStrictEqual([g3.gasBase, g3.flatS, g3.flatBand], ['15C_101.325', 600, 0.01], 'CSV round trip');
      assert.strictEqual(M.tagCat({ unit: 'Sm3/d', gasBase: '15C_101.325' }), 'gasRate');
      assert.strictEqual(M.tagCat({ unit: 'Sm3/d' }), null, 'm³/d alone is gas or liquid');
      const bad = M.normalizeConfig({ devices: cfg.devices, tags: [Object.assign({}, cfg.tags[0], { gasBase: '15C_101.325' })] });
      assert.ok(bad.errors.some((e) => /gas base/.test(e)), 'gas base on a pressure tag is reported');
    },
  },
  {
    name: 'LE2 historian time-weighted mean: held until the next row / holdMs, carried in, bad ends the hold; memory, sql.js and IndexedDB agree; rollup minutes',
    wp: WP,
    timeoutMs: 180000,
    async run(app, assert) {
      app.storage.setItem('wts_historian_settings', JSON.stringify({ engine: 'memory' }));
      const m = await twaCase(app, assert, 'memory');
      const a2 = app.reload();
      try { useIdb(a2); useLibs(a2); a2.storage.setItem('wts_historian_settings', JSON.stringify({ engine: 'sqljs' }));
        const s = await twaCase(a2, assert, 'sql.js'); assert.strictEqual(a2.win.WTS_historian.status().engine, 'sqljs');
        assert.deepStrictEqual(Array.from(s.v), Array.from(m.v), 'sql.js = memory'); } finally { a2.dispose(); }
      const a3 = app.reload();
      try { useIdb(a3); a3.storage.setItem('wts_historian_settings', JSON.stringify({ engine: 'idb' }));
        const s = await twaCase(a3, assert, 'IndexedDB'); assert.strictEqual(a3.win.WTS_historian.status().engine, 'idb');
        assert.deepStrictEqual(Array.from(s.v), Array.from(m.v), 'IndexedDB = memory'); } finally { a3.dispose(); }
      // rolled-up minutes: a minute mean 10 (dt 60 s), then a raw 40 at +60 s held 30 s to the end of the range
      const U = app.win.WTS_historian.util;
      const p = U.twa([0, 60000], [10, 40], [0, 0], [60000, 0], 0, 0, 89999, HOUR)[0];
      near(assert, p.avg, (10 * 60 + 40 * 30) / 90, 1e-12, 'rollup minute held for its 60 s');
      // bucket edges: one sample held across two 1-min buckets
      const e = U.twa([30000], [5], [0], null, 60000, 0, 119999, HOUR);
      assert.deepStrictEqual(JSON.parse(JSON.stringify(e.map((x) => [x.t, x.w]))), [[0, 30000], [60000, 60000]], 'split at the bucket edge');
      // the page offers it next to the sample mean
      app.click(app.find('.nav-btn[data-p="historian"]'));
      const opts = app.findAll('#hist_root [data-h="agg"] option').map((o) => o.getAttribute('value'));
      assert.ok(opts.includes('twa') && opts.includes('avg'), 'trend values offer time-weighted and sample mean: ' + opts);
    },
  },
  {
    name: 'LE3 historian integrate(): 1,200 STB/d for 30 min = 25.000 bbl; a gap beyond the hold is not counted',
    wp: WP,
    async run(app, assert) {
      app.storage.setItem('wts_historian_settings', JSON.stringify({ engine: 'memory' }));
      const H = app.win.WTS_historian, s = [];
      for (let t = 0; t < 1800; t += 10) s.push({ tag: 'QO', t: H0 + t * 1000, v: 1200, q: 'good', unit: 'STB/d' });
      H.record(s); await H.flush();
      const r = await H.integrate({ tag: 'QO', from: H0, to: H0 + 30 * MIN - 1 });
      near(assert, r.perDay, 1200 * 30 / 1440, 1e-9, 'volume = rate × time (25 bbl)');
      assert.strictEqual(r.heldMs, 30 * MIN); near(assert, r.mean, 1200, 1e-9, 'mean');
      // 15 min later another 10 min of 600 STB/d; with a 5 min hold the silence after the 5 min is not counted
      const s2 = []; for (let t = 0; t < 600; t += 10) s2.push({ tag: 'QO', t: H0 + 45 * MIN + t * 1000, v: 600, q: 'good', unit: 'STB/d' });
      H.record(s2); await H.flush();
      const r2 = await H.integrate({ tag: 'QO', from: H0, to: H0 + 55 * MIN - 1, holdMs: 5 * MIN });
      // the last 1,200 sample (29:50) is held 5 min (to 34:50): 30 min + 4 min 50 s... 1,200 for 29:50 + 5:00 = 34:50
      near(assert, r2.perDay, 1200 * (34 * 60 + 50) / 86400 + 600 * 10 / 1440, 1e-9, '1,200 for 34 min 50 s + 600 for 10 min');
      assert.strictEqual(r2.heldMs, (34 * 60 + 50) * 1000 + 10 * MIN);
    },
  },
  {
    name: 'LE4 station: cumulative volume 1,200 STB/d × 30 min = 25 bbl (gap not integrated, reset) and the flat-line alarm',
    wp: WP,
    async run(app, assert) {
      const M = load();
      let T = H0;
      const slave = M.createSlave({ unit: 1 });
      const setOil = (v) => slave.setValue('holding', 0, 'float32', 'ABCD', v);
      const setP = (v) => slave.setValue('holding', 2, 'float32', 'ABCD', v);
      const cfg = M.defaultConfig();
      cfg.devices.push(Object.assign(M.defaultDevice({ id: 'd1' }), { pollMs: 10000, timeoutMs: 1000, retries: 0 }));
      cfg.tags.push(Object.assign(M.defaultTag({ id: 'oil' }), { name: 'OIL', device: 'd1', table: 'holding', address: 0, unit: 'STB/d', link: 'oil_rate', deadband: 5 }));
      cfg.tags.push(Object.assign(M.defaultTag({ id: 'p' }), { name: 'PT', device: 'd1', table: 'holding', address: 2, unit: 'psig', flatS: 60, flatBand: 0.5 }));
      const S = M.createStation(cfg, { now: () => T, slave });
      setOil(1200); setP(100);
      const poll = async (dt) => { T += dt; await S.pollNow(); };
      await poll(0);
      for (let i = 0; i < 180; i++) await poll(10000);           // 30 min of 10 s polls
      let x = S.totals().find((t) => t.name === 'OIL');
      near(assert, x.vol, 25, 1e-9, '1,200 STB/d × 30 min'); assert.strictEqual(x.unit, 'bbl'); assert.strictEqual(x.gaps, 0);
      assert.strictEqual(S.totals().length, 1, 'only rate tags are totalized');
      // flat-line: PT has read 100 the whole time → FLAT
      const fl = S.alarms.get('p:flat');
      assert.ok(fl && fl.active && fl.level === 'FLAT', 'flat-line alarm after 60 s within 0.5 psi');
      assert.strictEqual(S.alarms.get('p'), null, 'the limit / BAD alarm slot of the tag is untouched');
      setP(102); await poll(10000);
      assert.ok(!S.alarms.get('p:flat') || !S.alarms.get('p:flat').active, 'cleared by a change beyond the band');
      // a 60 s silence (over the 30 s stale limit): the interval is a gap, not integrated; the flat window restarts
      await poll(60000);
      x = S.totals().find((t) => t.name === 'OIL');
      near(assert, x.vol, 25 + 1200 * 10000 / 86400000, 1e-9, 'the 10 s before the gap counted, the 60 s gap not');
      assert.strictEqual(x.gaps, 1); assert.strictEqual(x.gapMs, 60000);
      await poll(10000); await poll(10000);
      assert.ok(!S.alarms.get('p:flat') || !S.alarms.get('p:flat').active, 'no flat alarm right after the gap (window restarted)');
      assert.strictEqual(M.totals.reset('OIL', T), 1);
      await poll(10000);
      near(assert, S.totals().find((t) => t.name === 'OIL').vol, 1200 * 10000 / 86400000, 1e-12, 'counts again from the reset');
      S.dispose();
    },
  },
  {
    name: 'LE5 alarm list CSV (alarm manager) and Mini WellOS "Alarms CSV" + cumulative volumes card (form data, simulated time)',
    wp: WP, opts: { console: 'capture' },
    async run(app, assert) {
      const M0 = load(), A = M0.createAlarmManager();
      A.update('t1', 'HI', { t: H0, tag: 'PT-1', device: 'D', value: 3400, limit: 3300, msg: '3400 psig ≥ 3300' });
      A.update('t2:flat', 'FLAT', { t: H0 + 1000, tag: 'PT-2', device: 'D', value: 50, msg: 'flat-line, "stuck"' });
      A.ack('t1', H0 + 2000);
      const csv = A.toCsv().trim().split('\r\n');
      // 5.0 (L2, livedata-26): a unit column appended last
      assert.strictEqual(csv[0], 'section,time_utc,tag,device,level,severity,state,active,value,limit,cleared_utc,message,unit');
      assert.ok(csv.some((l) => l.startsWith('alarm,2026-09-29T06:00:00.000Z,PT-1,D,HI,warn,ACK,1,3400,3300,')), 'acknowledged HI row');
      assert.ok(csv.some((l) => l.indexOf(',PT-2,D,FLAT,warn,UNACK,1,50,,,"flat-line, ""stuck"""') > 0), 'FLAT row, RFC 4180 quoting');
      assert.ok(csv.some((l) => /^event,.*Acknowledged PT-1 HI,[^,]*$/.test(l)), 'event log rows (5.0: the unit column follows the message)');
      const W = app.win, M = W.WTS_modbus;
      app.click(app.find('.nav-btn[data-p="wellos"]'));
      const C0 = M.wellos.controller();
      if (!C0.alarms().list().length && !C0.alarms().events().length) assert.ok(!app.find('[data-act="alcsv"]'), 'no export button with nothing to export');
      C0.alarms().update('sim:test', 'WARN', { t: Date.now(), tag: 'TEST', device: 'form', msg: 'test alarm' }); C0.updateUi(true);
      app.click(app.find('[data-act="alcsv"]'));
      const dl = app.downloads[app.downloads.length - 1];
      assert.ok(dl && /^section,time_utc/.test(String(dl.content)) && /TEST,form,WARN/.test(String(dl.content)), 'download from the page');
      const C = M.wellos.controller();
      C.ui().speed = 60;
      await app.flushAsync(3200);
      const tot = C.totalsNow().find((r) => r.key === 'form:oil_rate');
      assert.ok(tot && tot.total && tot.total.vol > 0, 'form-data oil total grows: ' + (tot && tot.total && tot.total.vol));
      assert.match(String(app.el('wos_tot').textContent), /Oil[\s\S]*bbl/, 'card shows the oil volume');
      assert.match(String(app.el('wos_tot').textContent), /simulated \d/, 'form totals show their simulated span, not a wall-clock time');
      const btn = app.find('#wos_tot [data-act="totreset"]');
      C.renderTotals();
      assert.strictEqual(app.find('#wos_tot [data-act="totreset"]'), btn, 'updated in place: the Reset button is not rebuilt');
      app.click(app.find('.nav-btn[data-p="home"]'));
    },
  },
  {
    name: 'LE6 one display path: Metric barg → kPa(g), m³/d alone kept; Modbus live column and historian export in app units; lanes per physical unit',
    wp: WP, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, U = W.WTS_units;
      U.setSystem('metric'); app.flush(20);
      try {
        const d = M.displayValue(10, 'barg', { mode: 'app' });
        assert.ok(d.converted && d.u === 'kPa(g)', 'label ' + d.u); near(assert, d.v, 1000, 0.01, '10 barg = 1,000 kPa(g)');
        assert.strictEqual(M.displayValue(10, 'm3/d', { mode: 'app' }).converted, false, 'm³/d alone (gas or liquid) stays as recorded');
        near(assert, M.displayValue(10, 'm3/d', { mode: 'app', cat: 'liquidRate' }).v, 10, 1e-3, 'liquid m³/d with its category');
        assert.strictEqual(M.displayValue(10, 'barg', {}).converted, false, 'default display mode = tag units');
        assert.strictEqual(M.displayValue(10, 'mm', { mode: 'app' }).converted, false, 'mm alone is not taken as a choke size');
        near(assert, M.displayValue(8, 'mm', { mode: 'app', cat: 'choke' }).v, 8 * 64 / 25.4, 1e-9, 'a linked choke tag in mm → 1/64 in');
        app.click(app.find('.nav-btn[data-p="modbus"]'));
        app.click(app.find('[data-act="demo"]'));
        app.click(app.find('[data-act="monitor"]'));
        await M.station().pollNow();
        app.click('mbc_state'); app.click(app.findAll('#mbc_bar [data-act="liveunits"]')[1]);      // 6.6: rows of the state menu
        assert.strictEqual(M.displayMode(), 'app'); assert.strictEqual(app.storage.getItem('wtspref_live_units'), 'app', 'device preference');
        const row = (n) => app.findAll('#mbc_tagtable tbody tr').find((tr) => tr.querySelector('[data-f="name"]') && tr.querySelector('[data-f="name"]').value === n);
        assert.match(String(row('BHP_GAUGE').querySelector('[data-live]').textContent), /kPa\(g\)/, 'BHP_GAUGE (barg) shown in kPa(g)');
        assert.match(String(row('OIL_RATE').querySelector('[data-live]').textContent), /m³\/d/, 'oil rate in m³/d');
        app.click(app.find('[data-act="monitor"]'));
        const H = W.WTS_historian;
        H.record([{ tag: 'BHPX', t: H0, v: 10, q: 'good', unit: 'barg' }]);
        const x = await H.exportCSV({ tags: ['BHPX'], units: 'app', download: false });
        const r1 = x.text.trim().split('\r\n')[1].split(',');
        near(assert, +r1[3], 1000, 0.01, 'exported value in kPa(g)'); assert.strictEqual(r1[5], 'kPa(g)', 'unit column');
        const y = await H.exportCSV({ tags: ['BHPX'], download: false });
        assert.strictEqual(y.text.trim().split('\r\n')[1].split(',')[5], 'barg', 'tag units by default');
        const lk = H.util.laneKey;
        assert.strictEqual(lk('degF'), lk('°F')); assert.strictEqual(lk('MMscf/d'), lk('MMSCFD')); assert.strictEqual(lk('BPD'), lk('bbl/d'));
        assert.notStrictEqual(lk('psig'), lk('barg'), 'different units keep their own lanes');
      } finally { M.setDisplayMode('tag'); U.setSystem('imperial'); app.flush(20); }
    },
  },
  {
    name: 'LE7 tag CSV with ";" and decimal commas imports; exception 1 on a bridge write says the bridge is read-only',
    wp: WP, opts: { console: 'capture' },
    async run(app, assert) {
      const M0 = load(), cfg = M0.demoConfig();
      const semi = 'name;device;table;address;type;unit;hi;deadband;flat_band\r\nPT_A;Virtual slave;holding;10;float32;bar;12,5;0,25;0,1\r\n';
      const r = M0.tagsFromCsv(semi, cfg);
      assert.deepStrictEqual(Array.from(r.errors), []); assert.strictEqual(r.tags.length, 1);
      const t = M0.normalizeConfig({ devices: cfg.devices, tags: r.tags }).config.tags[0];
      assert.deepStrictEqual([t.name, t.address, t.unit, t.alarm.hi, t.deadband, t.flatBand], ['PT_A', 10, 'bar', 12.5, 0.25, 0.1]);
      const W = app.win, M = W.WTS_modbus;
      app.click(app.find('.nav-btn[data-p="modbus"]'));
      const C = M.page.controller(), c = C.config();
      c.devices.push(Object.assign(M.defaultDevice({ id: 'br' }), { name: 'Bridge', transport: 'ws', host: '10.0.0.5' }));
      c.tags.push(Object.assign(M.defaultTag({ id: 'sp' }), { name: 'SP', device: 'br', table: 'holding', address: 5 }));
      c.writesEnabled = true; C.save({ dev: 1, tag: 1 });
      const real = M.createStation;
      M.createStation = () => ({ write: () => Promise.reject(M.ModbusError('exception', 'Modbus exception 1 (Illegal function)', { exception: 1 })) });
      try {
        app.find('#mbc_wtag_sel').value = 'sp'; app.find('[data-role="wval"]').value = '5';
        W.confirm = () => true;
        await C.doWrite();
        assert.match(String(app.el('mbc_wmsg').textContent), /Illegal function.*read-only unless it was started with --allow-writes/, 'hint shown');
      } finally { M.createStation = real; }
    },
  },
];
