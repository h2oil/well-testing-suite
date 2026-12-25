// 5.0 lane L6 — WTS_store engine (prism-build/40-calc-store.js; docs/V5-PLAN.md §3.6 / §4.6, fixture tests/_v5-l6-shapes.js).
//
//   SE1  the API of the fixture's STORE_API, IndexedDB engine: put / get (a copy) / getSync (the mirror, at once) / list / remove /
//        usage byArea, key and value checks; the stub is gone from window.__V5_STUBS
//   SE2  L6-ST-MEM: no IndexedDB → engine 'memory', the app works, nothing is lost in the session, migrate() moves nothing
//   SE3  durable across a reload (shared IndexedDB fake); a remove made before init does not come back
//   SE4  writes are serialised: remove then put of one key lands the put; clear(areas) removes only those areas
//   SE5  L6-ST-FAIL: a quota error → {ok:false, code:'QUOTA'}, ONE visible notice, the mirror keeps the value for the session
//   SE6  budget: getSync ≤ 0.1 ms on a 20k-row value; no pending timer is left by the store (smoke rule)
'use strict';

const assertMod = require('assert');
const FX = require('./_v5-l6-shapes');
const { settle, failingIDB, idbRecords } = require('./_store-helpers');

const WP = 'L6ST';

module.exports = [
  {
    name: 'SE1 WTS_store API on IndexedDB: put / get / getSync / list / remove / usage, key and value checks, not a stub',
    wp: WP, opts: { idb: 'fake' },
    async run(app, assert) {
      const S = app.win.WTS_store;
      assert.ok(S && !S.NOT_BUILT, 'the lane build replaced the Wave-0 stub');
      assert.ok(!(app.win.__V5_STUBS || []).includes('WTS_store'), 'not listed as a stub');
      Object.keys(FX.STORE_API).forEach((sig) => { const fn = sig.split('(')[0]; assert.strictEqual(typeof S[fn], 'function', 'API ' + fn); });
      const r0 = await S.init();
      assert.strictEqual(r0.engine, 'idb');
      const p = S.put('well/w2', '{"v":1}');
      assert.strictEqual(S.getSync('well/w2'), '{"v":1}', 'getSync sees the value at once (mirror first)');
      const r1 = await p;
      assert.strictEqual(r1.ok, true); assert.strictEqual(r1.bytes, 7);
      const obj = { a: [1, 2, 3], b: { c: 'x' } };
      await S.put('prism/w1', obj);
      obj.a.push(4);
      assert.deepStrictEqual(JSON.parse(JSON.stringify(S.getSync('prism/w1'))), { a: [1, 2, 3], b: { c: 'x' } }, 'stored as a detached copy');
      const got = await S.get('prism/w1');
      got.a.push(99);
      assert.strictEqual(S.getSync('prism/w1').a.length, 3, 'get() returns a copy');
      await S.put('run/w1.20261205T000000Z.aga3', { x: 1 });   // areas are not whitelisted (5.1 'run', V5X R0-C9)
      const l = await S.list('');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(l.map((e) => e.key))), ['prism/w1', 'run/w1.20261205T000000Z.aga3', 'well/w2']);
      const u = await S.usage();
      assert.strictEqual(u.engine, 'idb');
      assert.deepStrictEqual(Object.keys(u.byArea).sort(), ['prism', 'run', 'well']);
      assert.strictEqual(u.bytes, u.byArea.prism + u.byArea.run + u.byArea.well);
      const bad = await S.put('Bad Key', 1);
      assert.strictEqual(bad.ok, false); assert.strictEqual(bad.code, 'BAD_KEY');
      const badV = await S.put('well/x', function () {});
      assert.strictEqual(badV.ok, false); assert.strictEqual(badV.code, 'BAD_VALUE');
      await S.remove('well/w2');
      assert.strictEqual(S.getSync('well/w2'), undefined);
      await settle(app);
      const recs = await idbRecords(app.idb);
      assert.deepStrictEqual(Object.keys(recs).sort(), ['prism/w1', 'run/w1.20261205T000000Z.aga3'], 'IndexedDB holds what the mirror holds');
    },
  },
  {
    name: 'SE2 L6-ST-MEM: no IndexedDB → memory engine, the session keeps its data, migrate() leaves localStorage alone',
    wp: WP,
    async run(app, assert) {
      const S = app.win.WTS_store;
      app.storage.setItem('wts_well_w2', '{"v":1,"keys":{},"modules":{}}');
      const r = await S.init();
      assert.deepStrictEqual({ engine: r.engine }, FX.STORE_CASES.find((c) => c.id === 'L6-ST-MEM').expected);
      const w = await S.put('testlog/w1', [{ t: 0 }]);
      assert.strictEqual(w.ok, true);
      assert.deepStrictEqual(JSON.parse(JSON.stringify(await S.get('testlog/w1'))), [{ t: 0 }]);
      const m = await S.migrate();
      assert.strictEqual(m.moved.length, 0);
      assert.ok(m.kept.some((k) => /memory engine/.test(k.reason)));
      assert.strictEqual(app.storage.getItem('wts_well_w2'), '{"v":1,"keys":{},"modules":{}}', 'source untouched');
      assert.strictEqual(app.storage.getItem('wts_store_m1'), null, 'no marker on a non-durable engine');
    },
  },
  {
    name: 'SE3 durable across a reload; a remove made before init is not brought back by the load of the mirror',
    wp: WP, opts: { idb: 'fake' },
    async run(app, assert) {
      const S = app.win.WTS_store;
      await S.init();
      await S.put('well/w7', 'seven'); await S.put('well/w8', 'eight');
      await settle(app);
      const b = app.reload();
      try {
        const S2 = b.win.WTS_store;
        const rm = S2.remove('well/w8');     // before init finished
        await S2.init(); await rm; await settle(b);
        assert.strictEqual(S2.getSync('well/w7'), 'seven', 'reloaded from IndexedDB');
        assert.strictEqual(S2.getSync('well/w8'), undefined, 'the early remove wins');
        const recs = await idbRecords(app.idb);
        assert.deepStrictEqual(Object.keys(recs).filter((k) => k.indexOf('well/') === 0).sort(), ['well/w7']);
      } finally { b.dispose(); }
    },
  },
  {
    name: 'SE4 serialised writes: remove-then-put of one key lands the put; clear(areas) removes exactly those areas',
    wp: WP, opts: { idb: 'fake' },
    async run(app, assert) {
      const S = app.win.WTS_store;
      await S.init();
      await S.put('well/w2', 'old');
      S.remove('well/w2'); const p = S.put('well/w2', 'new');
      await p; await settle(app);
      let recs = await idbRecords(app.idb);
      assert.strictEqual(recs['well/w2'], 'new');
      await S.put('snap/aga3', { at: '1' }); await S.put('testlog/w1', 'rows'); await S.put('run/x', 1);
      const c = await S.clear(['well', 'snap', 'testlog']);
      assert.strictEqual(c.ok, true); assert.strictEqual(c.removed, 3);
      await settle(app);
      recs = await idbRecords(app.idb);
      assert.deepStrictEqual(Object.keys(recs).sort(), ['run/x']);
    },
  },
  {
    name: 'SE5 L6-ST-FAIL: a quota error on put → {ok:false, code:QUOTA} + one visible notice; the session keeps the value',
    wp: WP, opts: false,
    async run(app0, assert, ctx) {
      const fail = { on: false, re: /^prism\// };
      const app = ctx.loadApp({ idb: failingIDB(fail) });
      try {
        const S = app.win.WTS_store;
        await S.init();
        fail.on = true;
        const r = await S.put('prism/w1', { big: 'x'.repeat(1000) });
        assert.deepStrictEqual({ ok: r.ok }, FX.STORE_CASES.find((c) => c.id === 'L6-ST-FAIL').expected);
        assert.strictEqual(r.code, 'QUOTA');
        assert.strictEqual(S.getSync('prism/w1').big.length, 1000, 'the mirror keeps it for this session');
        const notes = () => (/Device storage is full: some data was kept only for this session/.test((app.el('pgNote') || { textContent: '' }).textContent) ? app.findAll('#pgNote').length : 0);   // 6.3: in the reminder line
        assert.strictEqual(notes(), 1, 'one notice');
        await S.put('prism/w2', { y: 1 });
        assert.strictEqual(notes(), 1, 'still one notice after a second failure');
        const ok = await S.put('well/w2', 'fine');
        assert.strictEqual(ok.ok, true, 'other keys still write');
      } finally { app.dispose(); }
    },
  },
  {
    name: 'SE6 budgets: getSync ≤ 0.1 ms on a 20k-row value; the store leaves no pending timer behind',
    wp: WP, opts: { idb: 'fake' },
    async run(app, assert) {
      const S = app.win.WTS_store;
      await S.init();
      const n = 20000, ds = { t: new Array(n), p: new Array(n) };
      for (let i = 0; i < n; i++) { ds.t[i] = i / 100; ds.p[i] = 3000 - i / 10; }
      await S.put('prism/w1', ds);
      await settle(app);
      const N = 20000;
      // best of 5 batches: scheduler / GC noise on a shared runner only adds time (budget unchanged); the count is checked on the first batch
      let per = Infinity, x0 = -1;
      for (let k = 0; k < 5; k++) {
        const t0 = process.hrtime.bigint();
        let x = 0;
        for (let i = 0; i < N; i++) { const v = S.getSync('prism/w1'); if (v) x += 1; }
        per = Math.min(per, Number(process.hrtime.bigint() - t0) / 1e6 / N);
        if (!k) x0 = x;
      }
      const x = x0;
      assertMod.strictEqual(x, N);
      assert.ok(per <= 0.1, 'getSync ' + per.toFixed(5) + ' ms ≤ 0.1 ms');
      app.flushUntilIdle(10000);
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left');
    },
  },
];
