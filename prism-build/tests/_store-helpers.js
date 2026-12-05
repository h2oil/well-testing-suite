// prism-build/tests/_store-helpers.js — shared helpers of the 5.0 lane-L6 store tests (store-engine / store-migrate / store-project).
'use strict';

const { createIndexedDB } = require('./_idb-mock');

// settle(app): let the IndexedDB fake (one request per macrotask) and the promise chains finish; app timers advance by 0.
async function settle(app, n) {
  for (let i = 0; i < (n || 60); i++) { await new Promise((r) => setImmediate(r)); app.flush(0); }
}

// A wrapped fake whose object-store writes can be made to fail with a QuotaExceededError (L6-ST-FAIL) for keys matching
// failRef.re (all keys when re is null and failRef.on is true).
function failingIDB(failRef) {
  const real = createIndexedDB();
  function quota() { const e = new Error('The quota has been exceeded.'); e.name = 'QuotaExceededError'; return e; }
  function wrapOS(os) {
    return new Proxy(os, {
      get(t, p) {
        if (p === 'put') {
          return function (rec) {
            if (failRef.on && (!failRef.re || failRef.re.test(String(rec && rec.k)))) throw quota();
            return t.put.apply(t, arguments);
          };
        }
        const v = t[p];
        return typeof v === 'function' ? v.bind(t) : v;
      },
    });
  }
  function wrapTx(tx) {
    return new Proxy(tx, {
      get(t, p) {
        if (p === 'objectStore') return function () { return wrapOS(t.objectStore.apply(t, arguments)); };
        const v = t[p];
        return typeof v === 'function' ? v.bind(t) : v;
      },
      set(t, p, v) { t[p] = v; return true; },
    });
  }
  function wrapDB(db) {
    return new Proxy(db, {
      get(t, p) {
        if (p === 'transaction') return function () { return wrapTx(t.transaction.apply(t, arguments)); };
        const v = t[p];
        return typeof v === 'function' ? v.bind(t) : v;
      },
    });
  }
  const indexedDB = {
    open(name, v) {
      const req = real.indexedDB.open(name, v);
      return new Proxy(req, {
        get(t, p) { if (p === 'result') { const r = t.result; return (r && name === 'wts_store') ? wrapDB(r) : r; } const x = t[p]; return typeof x === 'function' ? x.bind(t) : x; },
        set(t, p, val) { t[p] = val; return true; },
      });
    },
    deleteDatabase: (n) => real.indexedDB.deleteDatabase(n),
  };
  return { indexedDB, IDBKeyRange: real.IDBKeyRange, real };
}

// Read every record of the wts_store database straight from a mock (not through the app's mirror).
function idbRecords(mock) {
  const P = Promise;
  return new P((res, rej) => {
    const req = mock.indexedDB.open('wts_store', 1);
    req.onupgradeneeded = () => { try { req.result.createObjectStore('kv', { keyPath: 'k' }); } catch (e) { /* exists */ } };
    req.onsuccess = () => {
      const db = req.result;
      const tx = db.transaction('kv', 'readonly');
      const r = tx.objectStore('kv').getAll();
      r.onsuccess = () => { const out = {}; (r.result || []).forEach((x) => { out[x.k] = x.v; }); res(out); };
      r.onerror = () => rej(r.error);
    };
    req.onerror = () => rej(req.error);
  });
}

function lsDump(storage) {
  const out = {};
  for (let i = 0; i < storage.length; i++) { const k = storage.key(i); out[k] = storage.getItem(k); }
  return out;
}
// A payload without its time stamp (savedAt) — the comparison form of L6-ST-RT.
function stripPayload(p) {
  const c = JSON.parse(JSON.stringify(p));
  delete c.savedAt;
  return c;
}
// A 3-well project built through the app's own API (no IndexedDB): page inputs per well, a PRiSM dataset with meta, report
// snapshots, a Well Dynamics event schedule in a parked well.
function buildThreeWells(app) {
  const W = app.win.WTS_wells;
  const go = (key) => { app.hook.nav(key); app.flush(60); };
  app.storage.setItem('h2oil_client_info', JSON.stringify({ client: 'Operator Energy Ltd', well: 'A-1' }));
  go('flareghg'); app.input('fe_qg', '7.5'); app.flush(1200);
  app.storage.setItem('wts_page_welldyn', JSON.stringify({ v: 1, t: 1, f: { wd_speed: '60' }, x: { events: [{ t_s: 600, kind: 'bean', value: 24 }, { t_s: 1800, kind: 'shut' }] } }));
  const ds = { t: [], p: [], q: null, timeUnit: 'h', name: 'gauge A-1', source: 'file', meta: { tpMin: 42, hfWindows: [[0.1, 0.2]], psigConverted: { p: 14.696 } } };
  for (let i = 0; i < 120; i++) { ds.t.push(+(0.01 * Math.pow(1.06, i)).toFixed(6)); ds.p.push(+(3000 - 40 * Math.log(1 + i)).toFixed(3)); }
  app.win.PRiSM_commitDataset(app.toWin ? app.toWin(ds) : ds, { source: 'file' });
  const b = W.create('B-2'); app.flush(60);
  go('flareghg'); app.input('fe_qg', '3.25'); app.flush(1200);
  const c = W.create('C-3'); app.flush(60);
  go('flareghg'); app.input('fe_qg', '9'); app.flush(1200);
  return { ids: W.list().map((w) => w.id), b: b.id, c: c.id };
}

module.exports = { settle, failingIDB, idbRecords, lsDump, stripPayload, buildThreeWells, createIndexedDB };
