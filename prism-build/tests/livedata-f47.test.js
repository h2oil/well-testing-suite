// Release 4.7 lane livedata — live data integrity (audit livedata-02, -03, -04, -06, -07).
//
//   LD1  deadband after a fault: the first good reading after bad / stale is shown (not the pre-fault value)
//   LD2  a tag refused with a Modbus exception gets its own BAD alarm (cleared by the next good read) and the
//        device shows "partial"; a device that answers nothing keeps the COMMS alarm only
//   LD3  a merged block the device refuses with exception 2 is split: each tag is read on its own in the same
//        cycle, the tags are never merged again (the next poll sends no merged read)
//   LD4  historian: a unit change never relabels history (memory engine); convertible units are converted into
//        the stored unit, others go to the sibling tag "NAME [unit]"; live value and CSV follow
//   LD5  historian: the same on the sql.js engine, and a CSV import in another unit
//   LD7  historian: samples spooled to IndexedDB in another unit while home (sql.js) was away merge converted
//   LD6  Mini WellOS CSV log survives leaving the page (h2oil:pagechange → dispose) and returning
//
// Expected numbers are hand values: 1 bar = 100 kPa, 1 psi = 6.894757293168 kPa (NIST SP 811), so
// 344.7 barg = 34,470 / 6.894757293168 = 4,999.4511… psig; registers are the integers written to the slave.
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createIndexedDB } = require('./_idb-mock');

const WP = 'MODBUS';
const D = path.resolve(__dirname, '..');
const REPO = path.resolve(D, '..');
const LIBDIR = path.join(REPO, 'ios-app', 'ios-additions', 'libs');
const KPA_PSI = 6.894757293168;

function load() {
  const ctx = { console: { log() {}, warn() {}, error() {} }, Math, Date, JSON, setTimeout, clearTimeout, Promise,
    Uint8Array, Uint16Array, Float64Array, DataView, ArrayBuffer, Buffer };
  ctx.globalThis = ctx; vm.createContext(ctx);
  for (const f of ['60-modbus-core.js', '61-modbus-station.js']) vm.runInContext(fs.readFileSync(path.join(D, f), 'utf8'), ctx, { filename: f });
  return ctx.WTS_modbus;
}
// A virtual slave with "holes": a read (FC 3) touching an address in `holes` is refused with exception 2.
function holeySlave(M, holes) {
  const S = M.createSlave({ unit: 1 });
  const h = S.handlePdu;
  S.reads = [];
  S.handlePdu = (pdu) => {
    const p = Uint8Array.from(pdu), fn = p[0], addr = (p[1] << 8) | p[2], qty = (p[3] << 8) | p[4];
    if (fn === 3) {
      S.reads.push([addr, qty]);
      for (const x of holes) if (x >= addr && x < addr + qty) { S.requests++; return new Uint8Array([fn | 0x80, 2]); }
    }
    return h(pdu);
  };
  return S;
}
const tick = () => new Promise((r) => setImmediate(r));
async function settle(app, maxRounds) {
  let quiet = 0;
  for (let i = 0; i < (maxRounds || 4000) && quiet < 25; i++) {
    await tick();
    if (app.pendingTimers()) { app.flushUntilIdle(20000); quiet = 0; } else quiet++;
  }
}
function libFile(url) { const b = path.basename(String(url)); return b === 'index.mjs' ? 'sqlite3.mjs' : b; }
function useLibs(app, o) { app.win.WTS_historian._test.fetchBytes = (url) => { if (o && o.offline) throw new Error('offline'); return fs.readFileSync(path.join(LIBDIR, libFile(url))); }; }
function useIdb(app, idb) { idb = idb || createIndexedDB(); app.win.indexedDB = idb.indexedDB; app.win.IDBKeyRange = idb.IDBKeyRange; return idb; }
const arr = (a) => Array.from(a);
const plain = (x) => JSON.parse(JSON.stringify(x));      // vm-realm values → node realm for deepStrictEqual

async function unitChangeCase(app, assert, label) {
  const H = app.win.WTS_historian, t0 = Date.UTC(2026, 8, 29, 8, 0, 0);
  H.record([{ tag: 'BHP', device: 'd', t: t0, v: 5000, q: 'good', unit: 'psig' }, { tag: 'BHP', device: 'd', t: t0 + 1000, v: 5001, q: 'good', unit: 'psig' }]);
  await H.flush();
  // the tag's unit is changed to barg on the Modbus page: the same pressure arrives as 344.7 barg
  H.record([{ tag: 'BHP', device: 'd', t: t0 + 2000, v: 344.7, q: 'good', unit: 'barg' }]);
  // spelling variant of the stored unit: no conversion
  H.record([{ tag: 'BHP', device: 'd', t: t0 + 3000, v: 5002, q: 'good', unit: 'PSI' }]);
  // a unit of another quantity cannot be converted → sibling tag
  H.record([{ tag: 'BHP', device: 'd', t: t0 + 4000, v: 77, q: 'good', unit: '°C' }]);
  // a tag stored without a unit gets one (labelling, not a change)
  H.record([{ tag: 'NOU', device: 'd', t: t0, v: 1, q: 'good' }]);
  await H.flush();
  H.record([{ tag: 'NOU', device: 'd', t: t0 + 1000, v: 2, q: 'good', unit: '%' }]);
  await H.flush();
  const r = await H.query({ tags: ['BHP', 'BHP [°C]', 'NOU'], from: t0 - 1, to: t0 + 10000, agg: 'raw' });
  const s = r.series.find((x) => x.tag === 'BHP'), c = r.series.find((x) => x.tag === 'BHP [°C]'), n = r.series.find((x) => x.tag === 'NOU');
  assert.strictEqual(s.unit, 'psig', label + ': history keeps its unit');
  assert.deepStrictEqual(arr(s.t), [t0, t0 + 1000, t0 + 2000, t0 + 3000], label + ': times');
  assert.strictEqual(s.v[0], 5000); assert.strictEqual(s.v[1], 5001); assert.strictEqual(s.v[3], 5002);
  assert.near(s.v[2], 344.7 * 100 / KPA_PSI, 1e-9, label + ': 344.7 barg stored as 4,999.451 psig');
  assert.ok(c && c.unit === '°C' && arr(c.v).join() === '77', label + ': °C samples on the sibling tag');
  assert.strictEqual(n.unit, '%', label + ': empty unit filled');
  const st = H.status().unitChanges;
  assert.strictEqual(st.converted, 1, label + ': one conversion noted'); assert.strictEqual(st.split, 1, label + ': one split noted');
  const csv = await H.exportCSV({ tags: ['BHP'], from: t0 - 1, to: t0 + 10000 });
  const rows = csv.text.trim().split(/\r?\n/).slice(1);
  assert.strictEqual(rows.length, 4);
  assert.ok(rows.every((x) => x.split(',')[5] === 'psig'), label + ': every CSV row in psig');
  assert.match(rows[0], /,BHP,5000,good,psig,/);
  const tags = await H.listTags(), b = tags.find((x) => x.tag === 'BHP');
  assert.strictEqual(b.unit, 'psig'); assert.strictEqual(b.lastValue, 5002);
  return t0;
}

module.exports = [
  {
    name: 'LD1 deadband after a fault: the first good reading after bad (NaN), an exception or stale is shown',
    wp: WP, opts: false,
    async run(app, assert) {
      const M = load();
      let t = 1e6;
      const S = holeySlave(M, []);
      const cfg = { devices: [{ id: 'd1', name: 'PLC', transport: 'sim', pollMs: 1000, timeoutMs: 50, retries: 0 }],
        tags: [{ id: 'a', name: 'P', device: 'd1', table: 'holding', address: 0, type: 'float32', unit: 'psig', deadband: 5 }] };
      const st = M.createStation(cfg, { now: () => t, slave: S });
      S.setValue('holding', 0, 'float32', 'ABCD', 50); await st.pollNow();
      assert.strictEqual(st.value('a').value, 50);
      S.setValue('holding', 0, 'float32', 'ABCD', 52); t += 1000; await st.pollNow();
      assert.strictEqual(st.value('a').value, 50, 'inside the deadband between two good readings: held');
      S.setValue('holding', 0, 'float32', 'ABCD', NaN); t += 1000; await st.pollNow();
      assert.strictEqual(st.value('a').q, 'bad');
      S.setValue('holding', 0, 'float32', 'ABCD', 53); t += 1000; await st.pollNow();
      assert.strictEqual(st.value('a').q, 'good');
      assert.strictEqual(st.value('a').value, 53, 'first good value after NaN (4.6.2 showed the pre-fault 50)');
      // exception path (the register is refused) → good again inside the deadband
      const S3 = M.createSlave({ unit: 1 }); const h3 = S3.handlePdu; let refuse = false;
      S3.handlePdu = (pdu) => (refuse && Uint8Array.from(pdu)[0] === 3 ? new Uint8Array([0x83, 2]) : h3(pdu));
      const st3 = M.createStation(cfg, { now: () => t, slave: S3 });
      S3.setValue('holding', 0, 'float32', 'ABCD', 50); await st3.pollNow();
      refuse = true; t += 1000; await st3.pollNow();
      assert.strictEqual(st3.value('a').q, 'bad');
      refuse = false; S3.setValue('holding', 0, 'float32', 'ABCD', 52); t += 1000; await st3.pollNow();
      assert.strictEqual(st3.value('a').value, 52, 'first good value after an exception');
      // stale path: no update for > 3 poll intervals, then a reading inside the deadband
      t += 5000; st3.values(); assert.strictEqual(st3.value('a').q, 'stale');
      S3.setValue('holding', 0, 'float32', 'ABCD', 54); await st3.pollNow();
      assert.strictEqual(st3.value('a').value, 54, 'first good value after stale');
      st.dispose(); st3.dispose();
    },
  },
  {
    name: 'LD2 exception on one tag: own BAD alarm (cleared by the next good read), device "partial"; dead device = COMMS only',
    wp: WP, opts: false,
    async run(app, assert) {
      const M = load();
      let t = 1e6;
      const holes = new Set([100]);
      const S = holeySlave(M, holes);
      const cfg = { devices: [{ id: 'd1', name: 'PLC', transport: 'sim', pollMs: 1000, timeoutMs: 50, retries: 0 }],
        tags: [{ id: 'ok', name: 'OK', device: 'd1', table: 'holding', address: 0, type: 'uint16' },
               { id: 'x', name: 'TAG_2', device: 'd1', table: 'holding', address: 100, type: 'uint16' }] };
      const st = M.createStation(cfg, { now: () => t, slave: S });
      S.holding[0] = 7; S.holding[100] = 9;
      await st.pollNow();
      assert.strictEqual(st.value('ok').q, 'good'); assert.strictEqual(st.value('x').q, 'bad');
      assert.match(st.value('x').err, /exception 2/);
      const al = st.alarms.list().filter((a) => a.active);
      assert.strictEqual(al.length, 1, 'one active alarm (4.6.2: none)');
      assert.strictEqual(al[0].level, 'BAD'); assert.strictEqual(al[0].tag, 'TAG_2'); assert.match(al[0].msg, /exception 2/);
      assert.strictEqual(st.devices()[0].status, 'partial', 'device partial (4.6.2: online)');
      assert.ok(!st.alarms.list().some((a) => a.level === 'COMMS'), 'no COMMS alarm: the device answers');
      holes.delete(100); t += 1000; await st.pollNow();
      assert.strictEqual(st.value('x').q, 'good'); assert.strictEqual(st.value('x').value, 9);
      assert.ok(!st.alarms.list().some((a) => a.active), 'BAD alarm cleared by the good read');
      assert.strictEqual(st.devices()[0].status, 'online');
      st.dispose();
      // every read refused: device error + COMMS, no per-tag BAD flood
      const S2 = holeySlave(M, [0, 100]);
      const st2 = M.createStation(cfg, { now: () => t, slave: S2 });
      await st2.pollNow();
      const l2 = st2.alarms.list().filter((a) => a.active).map((a) => a.level);
      assert.deepStrictEqual(plain(l2), ['COMMS']);
      assert.strictEqual(st2.devices()[0].status, 'error');
      st2.dispose();
    },
  },
  {
    name: 'LD3 merged block refused with exception 2 is split and re-read per tag; never merged again',
    wp: WP, opts: false,
    async run(app, assert) {
      const M = load();
      let t = 1e6;
      // tags at 10 and 14 (uint16), an unimplemented register at 12 inside the gap (maxGap 4 → one read [10, 5])
      const S = holeySlave(M, [12]);
      S.holding[10] = 1010; S.holding[14] = 1414;
      const cfg = { devices: [{ id: 'd1', name: 'PLC', transport: 'sim', pollMs: 1000, timeoutMs: 50, retries: 0 }],
        tags: [{ id: 'a', name: 'A', device: 'd1', table: 'holding', address: 10, type: 'uint16' },
               { id: 'b', name: 'B', device: 'd1', table: 'holding', address: 14, type: 'uint16' }] };
      const st = M.createStation(cfg, { now: () => t, slave: S });
      assert.deepStrictEqual(plain(st.blocks('d1').map((b) => [b.start, b.count])), [[10, 5]], 'planned as one merged read');
      await st.pollNow();
      assert.strictEqual(st.value('a').q, 'good', '4.6.2: bad'); assert.strictEqual(st.value('a').value, 1010);
      assert.strictEqual(st.value('b').q, 'good', '4.6.2: bad'); assert.strictEqual(st.value('b').value, 1414);
      assert.deepStrictEqual(S.reads, [[10, 5], [10, 1], [14, 1]], 'merged read, then each tag on its own in the same cycle');
      assert.deepStrictEqual(plain(st.blocks('d1').map((b) => [b.start, b.count])), [[10, 1], [14, 1]], 'plan rebuilt with the tags isolated');
      assert.strictEqual(st.devices()[0].status, 'online'); assert.strictEqual(st.devices()[0].splits, 1);
      S.reads.length = 0; t += 1000; await st.pollNow();
      assert.deepStrictEqual(S.reads, [[10, 1], [14, 1]], 'second poll: no merged read, no exception');
      st.dispose();
      // audit case E: valid uint16 @1996 next to a float32 @1999 that runs past the end of a 2000-register map
      const S2 = M.createSlave({ unit: 1 }); S2.holding[1996] = 42;
      const cfg2 = { devices: [{ id: 'd1', name: 'PLC', transport: 'sim', pollMs: 1000, timeoutMs: 50, retries: 0 }],
        tags: [{ id: 'c1', name: 'A', device: 'd1', table: 'holding', address: 1996, type: 'uint16' },
               { id: 'c2', name: 'B', device: 'd1', table: 'holding', address: 1999, type: 'float32' }] };
      const st2 = M.createStation(cfg2, { now: () => t, slave: S2 });
      await st2.pollNow();
      assert.strictEqual(st2.value('c1').q, 'good', 'valid tag next to the hole is good'); assert.strictEqual(st2.value('c1').value, 42);
      assert.strictEqual(st2.value('c2').q, 'bad'); assert.match(st2.value('c2').err, /exception 2/);
      assert.deepStrictEqual(plain(st2.alarms.list().filter((a) => a.active).map((a) => a.tag)), ['B']);
      assert.strictEqual(st2.devices()[0].status, 'partial');
      st2.dispose();
    },
  },
  {
    name: 'LD4 historian (memory): a unit change never relabels history — converted into the stored unit or a sibling tag',
    wp: WP,
    async run(app, assert) {
      app.storage.setItem('wts_historian_settings', JSON.stringify({ engine: 'memory' }));
      await unitChangeCase(app, assert, 'memory');
    },
  },
  {
    name: 'LD5 historian (sql.js): unit change, and a CSV import in another unit merges converted',
    wp: WP,
    timeoutMs: 120000,
    async run(app, assert) {
      useIdb(app); useLibs(app);
      app.storage.setItem('wts_historian_settings', JSON.stringify({ engine: 'sqljs' }));
      const t0 = await unitChangeCase(app, assert, 'sqljs');
      assert.strictEqual(app.win.WTS_historian.status().engine, 'sqljs');
      const H = app.win.WTS_historian;
      // import of the same tag in kPa(g): 34,474 kPa → 34,474 / 6.894757293168 = 5,000.0 psig (hand)
      const r = await H.importFile('time_utc,epoch_ms,tag,value,quality,unit\r\n' + new Date(t0 + 9000).toISOString() + ',' + (t0 + 9000) + ',BHP,34474,good,kPa\r\n', { name: 'k.csv' });
      assert.deepStrictEqual(Array.from(r.unitsConverted), ['BHP: kPa → psig']);
      const q = await H.query({ tags: ['BHP'], from: t0 + 8000, to: t0 + 10000, agg: 'raw' });
      assert.strictEqual(q.series[0].unit, 'psig');
      assert.near(q.series[0].v[0], 34474 / KPA_PSI, 1e-9);
      await settle(app);
    },
  },
  {
    name: 'LD7 historian spool: a unit change spooled while home was away merges converted, not relabelled',
    wp: WP,
    timeoutMs: 120000,
    async run(app, assert) {
      const idb = useIdb(app); useLibs(app);
      const T = Date.UTC(2026, 8, 29, 8, 0, 0);
      app.win.WTS_historian.record([{ tag: 'S', t: T, v: 5000, unit: 'psig' }]);
      await app.win.WTS_historian.flush();
      assert.strictEqual(app.win.WTS_historian.status().engine, 'sqljs');
      await app.win.WTS_historian.persist();
      const a2 = app.reload();
      try {
        useIdb(a2, idb); useLibs(a2, { offline: true });
        a2.win.WTS_historian.record([{ tag: 'S', t: T + 1000, v: 344.7, unit: 'barg' }]);
        await a2.win.WTS_historian.flush();
        assert.strictEqual(a2.win.WTS_historian.status().spoolFor, 'sqljs', 'spooling');
      } finally { a2.dispose(); }
      const a3 = app.reload();
      try {
        useIdb(a3, idb); useLibs(a3);
        const r = await a3.win.WTS_historian.query({ tags: ['S'] });
        assert.strictEqual(a3.win.WTS_historian.status().engine, 'sqljs');
        const s0 = r.series[0];
        assert.strictEqual(s0.unit, 'psig', 'home unit kept (4.6.2: relabelled barg)');
        assert.strictEqual(s0.v[0], 5000);
        assert.near(s0.v[1], 344.7 * 100 / KPA_PSI, 1e-9, 'spooled barg sample converted');
      } finally { a3.dispose(); }
    },
  },
  {
    name: 'LD6 Mini WellOS CSV log survives leaving the page and coming back (rows kept, gap noted)',
    wp: WP, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, nav = (k) => app.click(app.find('.nav-btn[data-p="' + k + '"]'));
      nav('wellos');
      app.click(app.find('[data-act="logstart"]'));
      await app.flushAsync(3200);
      const n1 = M.wellos.controller().logger.rows.length;
      assert.ok(n1 >= 3, 'rows before leaving: ' + n1);
      nav('home');
      assert.strictEqual(M.wellos.controller(), null, 'controller disposed on the page change');
      await app.flushAsync(2000);
      nav('wellos');
      const C = M.wellos.controller();
      assert.ok(C.logger.rows.length >= n1, 'rows kept after leaving (4.6.2: 0): ' + C.logger.rows.length);
      assert.ok(C.logger.on, 'logging resumes on return');
      assert.match(String(app.el('wos_log').textContent), /page left/i, 'the gap is shown');
      await app.flushAsync(2200);
      assert.ok(C.logger.rows.length > n1, 'new rows after return');
      app.click(app.find('[data-act="logstop"]'));
      app.click(app.find('[data-act="logcsv"]'));
      const dl = app.downloads[app.downloads.length - 1];
      assert.strictEqual(String(dl.content).trim().split(/\r?\n/).length, C.logger.rows.length + 1, 'CSV holds every row');
      nav('home');
    },
  },
];
