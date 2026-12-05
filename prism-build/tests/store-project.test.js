// 5.0 lane L6 — project round trips through WTS_store (docs/V5-PLAN.md §3.6 / §4.6; fixture cases L6-ST-RT, L6-ST-PRISM,
// L6-ST-SWITCH; audit prism-08, dfit_buildup-15; V5-PLAN §11.3 L6 rows).
//
//   SP1  L6-ST-RT: WTS_project.payload() of a 3-well project (PRiSM dataset with meta, report snapshots, a Well Dynamics event
//        schedule in a parked well) is deep-equal before and after the migration (savedAt aside); Save → Open on a fresh device
//        gives the same payload again, and the Open writes no wts_* / h2oil_* key outside the file except OPEN_WRITES; the
//        stored x.events of wts_page_welldyn survive byte-equal
//   SP2  L6-ST-SWITCH: after the migration every well switch shows the inputs it showed before the update
//   SP3  L6-ST-PRISM: a committed non-demo dataset AND its meta (tpMin, hfWindows, psigConverted, demo id) come back after a reload
//        (before 5.0 the demo data came back); PRiSM_pvt is unchanged; a record that cannot be read back shows the Tab-1 card
//        "Previous dataset not restored"
//   SP4  File → New and a project Open clear the store areas of the previous project (no old well comes back)
//   SP5  cloud vhash: the same content gives the same vhash before and after the migration (the payload reads the mirror)
'use strict';

const FX = require('./_v5-l6-shapes');
const T = require('./_acct-app');
const { settle, idbRecords, lsDump, stripPayload, buildThreeWells, createIndexedDB } = require('./_store-helpers');

const WP = 'L6ST';
const go = (app, key) => { app.hook.nav(key); app.flush(60); };
const J = (v) => JSON.parse(JSON.stringify(v));

function projKeys(storage) {
  return Object.keys(lsDump(storage)).filter((k) => /^(wts_|h2oil_)/.test(k)).sort();
}

module.exports = [
  {
    name: 'SP1 L6-ST-RT: payload deep-equal before / after migrate(), after Save → Open on a fresh device; Open writes only OPEN_WRITES',
    wp: WP,
    async run(app, assert, ctx) {
      const ids = buildThreeWells(app);
      // "before" = a plain 4.8-style session on the same storage (no IndexedDB), so both sides boot alike
      const a2 = ctx.loadApp({ storage: app.storage });
      let p0;
      try { await settle(a2, 30); p0 = stripPayload(a2.win.WTS_project.payload()); } finally { a2.dispose(); }
      assert.strictEqual(p0.modules.wells.wells.length, 3, '3 wells');
      const parkedA = p0.modules.wells.wells.find((w) => w.id === 'w1').data;
      const ev0 = JSON.parse(parkedA.keys.wts_page_welldyn).x.events;
      assert.strictEqual(ev0.length, 2, 'well A holds a Well Dynamics event schedule');
      const idb = createIndexedDB();
      const b = ctx.loadApp({ storage: app.storage, idb });
      let pl;
      try {
        await settle(b, 120);
        assert.ok(b.storage.getItem('wts_store_m1'), 'migrated');
        assert.strictEqual(b.storage.getItem('wts_well_w1'), null, 'parked well A now in the store');
        const p1 = stripPayload(b.win.WTS_project.payload());
        assert.deepStrictEqual(J(p1), J(p0), 'payload unchanged by the migration');
        pl = J(b.win.WTS_project.payload());
      } finally { b.dispose(); }
      // Save → Open on a fresh device (its own IndexedDB)
      const idb2 = createIndexedDB();
      const c = ctx.loadApp({ idb: idb2 });
      try {
        await settle(c, 120);
        const res = c.win.WTS_project.loadFromObject(c.toWin ? c.toWin(pl) : pl);
        if (res && res.ready) await res.ready;
        await settle(c, 120);
        const p2 = stripPayload(c.win.WTS_project.payload());
        assert.deepStrictEqual(J(p2.modules.wells), J(p0.modules.wells), 'wells after Save → Open');
        const k0 = p0.modules.storage.keys, k2 = p2.modules.storage.keys;
        // time stamps only (the cloud vhash view drops the same two: wts_prism_state.savedAt, wts_page_*.t)
        const norm = (k, v) => { if (typeof v !== 'string' || !(k === 'wts_prism_state' || /^wts_page_/.test(k))) return v; try { const o = JSON.parse(v); delete o.savedAt; delete o.t; return JSON.stringify(o); } catch (e) { return v; } };
        const diff = Array.from(new Set(Object.keys(k0).concat(Object.keys(k2)))).filter((k) => FX.OPEN_WRITES.indexOf(k) === -1 && norm(k, k0[k]) !== norm(k, k2[k]));   // OPEN_WRITES: rewritten by Open (fixture)
        assert.deepStrictEqual(J(diff), [], 'active-well keys after Save → Open: ' + diff.map((k) => { const x = String(norm(k, k0[k])), y = String(norm(k, k2[k])); let i = 0; while (i < x.length && x[i] === y[i]) i++; return k + ' @' + i + ' ' + x.slice(Math.max(0, i - 60), i + 80) + ' → ' + y.slice(Math.max(0, i - 60), i + 80); }).join(' | '));
        const fileKeys = Object.keys(pl.modules.storage.keys).concat(['wts_wells']);
        const extra = projKeys(c.storage).filter((k) => fileKeys.indexOf(k) === -1 && !/^wts_ui_|^wts_unit_system$/.test(k));
        extra.forEach((k) => assert.ok(FX.OPEN_WRITES.indexOf(k) !== -1, 'Open wrote ' + k + ' which is not in the file and not in OPEN_WRITES'));
        assert.strictEqual(c.storage.getItem('wts_well_w1'), null, 'parked wells of the opened file go to the store');
        const recs = await idbRecords(idb2);
        const evAfter = JSON.parse(JSON.parse(recs['well/w1']).keys.wts_page_welldyn).x.events;
        assert.deepStrictEqual(J(evAfter), J(ev0), 'Well Dynamics event schedule byte-equal after the round trip');
        void ids;
      } finally { c.dispose(); }
    },
  },
  {
    name: 'SP2 L6-ST-SWITCH: after the migration each well shows the inputs it showed before the update',
    wp: WP,
    async run(app, assert, ctx) {
      const ids = buildThreeWells(app);
      const before = {};
      ids.ids.forEach((id) => { app.win.WTS_wells.switchTo(id); app.flush(60); go(app, 'flareghg'); before[id] = app.el('fe_qg').value; });
      assert.deepStrictEqual(J(Object.values(before).sort()), ['3.25', '7.5', '9']);
      const b = ctx.loadApp({ storage: app.storage, idb: createIndexedDB() });
      try {
        await settle(b, 120);
        assert.ok(b.storage.getItem('wts_store_m1'));
        ids.ids.forEach((id) => {
          const r = b.win.WTS_wells.switchTo(id);
          assert.ok(r.ok, 'switch to ' + id);
          b.flush(60); go(b, 'flareghg');
          assert.strictEqual(b.el('fe_qg').value, before[id], 'well ' + id);
        });
      } finally { b.dispose(); }
    },
  },
  {
    name: 'SP3 L6-ST-PRISM: a committed dataset and its meta survive a reload (not the demo); PRiSM_pvt unchanged; not-restored card',
    wp: WP, opts: { idb: 'fake' },
    async run(app, assert) {
      await settle(app, 60);
      const n = 2000;   // fixture: 20k rows — a 20k commit takes ≈ 2 min in the vm harness (file 34's O(n²) semilog, lane L4)
      const ds = { t: new Array(n), p: new Array(n), q: null, timeUnit: 'h', name: 'gauge file 2k', source: 'file',
        meta: { demo: 'none', tpMin: 37.5, hfWindows: [[0.5, 0.9], [2, 2.4]], psigConverted: { p: 14.696 }, primary: 'p' } };
      for (let i = 0; i < n; i++) { ds.t[i] = +(0.001 * (i + 1)).toFixed(4); ds.p[i] = +(4000 - 120 * Math.log(1 + i / 50)).toFixed(3); }
      app.win.PRiSM_commitDataset(app.toWin(ds), { source: 'file' });
      await settle(app, 60);
      const pvt0 = J(app.win.PRiSM_pvt);
      const hash0 = app.win.PRiSM_datasetStore.hash(app.win.PRiSM_dataset);
      const b = app.reload();
      try {
        await settle(b, 60);   // the restore runs when WTS_store is ready (no PRiSM render needed; the vm harness renders a
                               // 20k-row record far too slowly — the semilog O(n²) of file 34 is lane L4's item)
        const d = b.win.PRiSM_dataset;
        assert.ok(d && d.t, 'a dataset after the reload');
        assert.notStrictEqual(d.name, 'Demo data', 'not the demo data');
        assert.strictEqual(d.t.length, n);
        assert.strictEqual(b.win.PRiSM_datasetStore.hash(d), hash0, 'same samples and meta');
        assert.deepStrictEqual(J(d.meta), J(ds.meta), 'meta restored (dfit_buildup-15)');
        assert.deepStrictEqual(J(b.win.PRiSM_pvt), pvt0, 'well inputs unchanged');
        assert.strictEqual(b.win.PRiSM_datasetStore.banner(), null, 'no card');
      } finally { b.dispose(); }
      // the record is gone (storage cleared) but this device stored one: the card says so (a small record, so the PRiSM page renders)
      const small = { t: [], p: [], q: null, timeUnit: 'h', name: 'gauge file small', source: 'file', meta: { tpMin: 3 } };
      for (let i = 0; i < 80; i++) { small.t.push(+(0.01 * Math.pow(1.08, i)).toFixed(6)); small.p.push(+(3000 + 50 * Math.log(1 + i)).toFixed(3)); }
      app.win.PRiSM_commitDataset(app.toWin(small), { source: 'file' });
      await settle(app, 30);
      await app.win.WTS_store.remove('prism/w1');
      await settle(app, 30);
      const c = app.reload();
      try {
        await settle(c, 60);
        go(c, 'prism');
        await settle(c, 20);
        const bn = c.win.PRiSM_datasetStore.banner();
        assert.ok(bn && bn.n === 80, 'not-restored card state');
        const card = c.find('.prism-ds-notrestored');
        assert.ok(card && /not restored/.test(card.textContent) && /gauge file small/.test(card.textContent), 'Tab-1 card shown');
      } finally { c.dispose(); }
    },
  },
  {
    name: 'SP4 File → New and a project Open clear the previous project\'s store areas (no old well or dataset comes back)',
    wp: WP,
    async run(app, assert, ctx) {
      buildThreeWells(app);
      const idb = createIndexedDB();
      const b = ctx.loadApp({ storage: app.storage, idb });
      try {
        await settle(b, 120);
        let recs = await idbRecords(idb);
        assert.ok(Object.keys(recs).some((k) => /^well\//.test(k)), 'parked wells in the store');
        const pr = b.win.WTS_project['new']();
        if (pr && typeof pr.then === 'function') await pr;
        await settle(b, 120);
        recs = await idbRecords(idb);
        assert.deepStrictEqual(Object.keys(recs).filter((k) => /^(well|prism|testlog)\//.test(k)), [], 'well / prism / testlog areas cleared by New');
        assert.strictEqual(b.win.WTS_wells.list().length, 1, 'one well');
      } finally { b.dispose(); }
    },
  },
  {
    name: 'SP5 cloud vhash: same content, same vhash before and after the migration (the payload reads the store mirror)',
    wp: WP, opts: false, timeoutMs: 60000,
    async run(app0, assert, ctx) {
      const seed = {
        wts_wells: JSON.stringify({ v: 1, active: 'w1', wells: [{ id: 'w1', name: 'Example-1', created: '2026-11-01T00:00:00.000Z', modified: null },
          { id: 'w2', name: 'Example-2', created: '2026-11-02T00:00:00.000Z', modified: null }] }),
        wts_well_w2: JSON.stringify({ v: 1, savedAt: '2026-11-02T00:00:00.000Z', keys: { wts_page_choke: JSON.stringify({ v: 1, t: 5, f: { bean: '32' } }) }, modules: {} }),
        wts_page_hydrate: JSON.stringify({ v: 1, t: 7, f: { hy_T: '40' } }),
      };
      const storage = T.createStorage({});
      Object.keys(seed).forEach((k) => storage.setItem(k, seed[k]));
      const t1 = T.boot(ctx, { storage });
      let v1;
      try { const s1 = await t1.sync().snapshot(); v1 = s1.vhash; } finally { t1.a.dispose(); }
      const mock = createIndexedDB();
      const t2 = T.boot(ctx, { storage, globals: { indexedDB: mock.indexedDB, IDBKeyRange: mock.IDBKeyRange } });
      try {
        await t2.settle(300);
        assert.ok(storage.getItem('wts_store_m1'), 'migrated');
        assert.strictEqual(storage.getItem('wts_well_w2'), null, 'parked well in the store');
        const s2 = await t2.sync().snapshot();
        assert.strictEqual(s2.vhash, v1, 'same vhash');
        assert.ok(s2.byName['well/w2'] && /"bean":"32"/.test(s2.byName['well/w2'].text.replace(/\\"/g, '"')), 'the parked well is in the snapshot');
      } finally { t2.a.dispose(); }
    },
  },
];
