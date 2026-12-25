// prism-build/40-calc-store.js — WTS_store: an asynchronous key → value store for large per-well data (release 5.0, lane L6;
// docs/V5-PLAN.md §3.6 / §4.6, frozen fixture tests/_v5-l6-shapes.js v5-l6-2). Round 9 data module (no page); it sorts before the
// calculators, and nothing reads it at load.
//
//   WTS_store.init()          → Promise<{engine:'idb'|'memory', persisted:boolean|null}>   idempotent; never asks persist()
//   WTS_store.get(key)        → Promise<value|null>          (a copy)
//   WTS_store.put(key, value) → Promise<{ok, bytes}>         the in-memory mirror first, then IndexedDB (writes are serialised)
//   WTS_store.list(prefix)    → Promise<[{key, bytes, ts}]>  sorted by key
//   WTS_store.remove(key)     → Promise<{ok}>
//   WTS_store.usage()         → Promise<{engine, bytes, quota|null, byArea:{area: bytes}}>
//   WTS_store.getSync(key)    → value|undefined              the mirror only (project Save and reports are synchronous);
//                                                             the value is shared — treat it as read-only
//   WTS_store.migrate()       → Promise<MIGRATION>           one-time move out of localStorage (see below)
//   additive helpers: ready() → boolean (the mirror holds every stored entry), engine() → 'idb'|'memory'|null,
//   clear(areas[]) → Promise<{ok, removed}> (every key of those areas), isMigrated() → boolean (the marker is set).
//
// Keys '<area>/<id>' (/^[a-z][a-z0-9_]{1,31}\/[A-Za-z0-9_.-]{1,64}$/). Areas are NOT whitelisted (5.1 adds 'run'): 5.0 writes
// 'well' (parked wells, 29-multiwell), 'prism' (the committed PRiSM dataset of a well, 19-data-managers), 'snap' (a copy of the
// report snapshots) and 'testlog' (a copy of the Test Data Sheet rows). Values are JSON-safe objects or strings.
//
// Engines: 'idb' (database 'wts_store', object store 'kv', records {k, v, ts, bytes}) → 'memory' (no IndexedDB, a failed open,
// the smoke stub). The memory engine is never durable, so migrate() moves nothing there: localStorage stays the durable store.
//
// MIGRATION (V5-D8): parked wells wts_well_<id> → well/<id> (copy, re-read from IndexedDB, compare, then remove the source; never
// before the copy re-reads equal; the device preference wtspref_store_keep_ls = '1' keeps the localStorage copies for one release).
// The active well's keys stay where the pages read them (WTS_wells rule): wts_report_snapshots is copied to snap/<route> and
// wts_testlog_rows to testlog/<activeWellId>, both kept in localStorage (the host and the Test Data Sheet read them there).
// The marker wts_store_m1 (ISO date; a device key, not a project key) is written last and only when nothing failed; an
// interrupted migration therefore resumes on the next init. Result {ok, moved:[{from, to, bytes}], kept:[{key, reason}], marker, errors}.
//
// No timers, polling or function wrapping. Nothing throws on user data.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var KEY_RE = /^[a-z][a-z0-9_]{1,31}\/[A-Za-z0-9_.-]{1,64}$/;
    var DB_NAME = 'wts_store', OS = 'kv', DB_VERSION = 1;
    var MARKER = 'wts_store_m1', KEEP_FLAG = 'wtspref_store_keep_ls';
    var WELL_PREFIX = 'wts_well_', WELL_ID_RE = /^wts_well_([A-Za-z0-9_.-]{1,64})$/;

    var _mirror = Object.create(null);   // key → {v, ts, bytes}
    var _engine = null, _db = null, _initP = null, _ready = false, _persisted = null;
    var _chain = null;                   // serialised IndexedDB operations
    var _noticed = false;
    var _tomb = Object.create(null), _tombAreas = [];   // removed / cleared before the mirror was loaded: init must not bring them back

    function _P() { return G.Promise || (typeof Promise === 'function' ? Promise : null); }
    function _resolved(v) { var P = _P(); return P ? P.resolve(v) : v; }
    function _ls() { try { return (typeof G.localStorage !== 'undefined' && G.localStorage) ? G.localStorage : null; } catch (e) { return null; } }
    function _lsKeys(ls) {
        var out = [];
        if (!ls) return out;
        try {
            if (typeof ls.key === 'function' && typeof ls.length === 'number') { for (var i = 0; i < ls.length; i++) { var k = ls.key(i); if (k != null) out.push(k); } }
            else if (ls._ && typeof ls._ === 'object') out = Object.keys(ls._);
        } catch (e) { /* blocked */ }
        return out;
    }
    function _lsGet(k) { var ls = _ls(); try { return ls ? ls.getItem(k) : null; } catch (e) { return null; } }
    // localStorage writes only through the host helpers (H1: they notify 'wts:ls-write'); without the host (the smoke stub)
    // nothing is removed and no marker is written, so the migration simply does not complete there.
    function _lsRemove(k) {
        try { if (typeof G.WTS_lsRemove === 'function') return G.WTS_lsRemove(k) !== false; } catch (e) { /* none */ }
        return false;
    }
    function _lsSetRaw(k, v) {
        try { if (typeof G.WTS_lsSet === 'function') { G.WTS_lsSet(k, v, { raw: true }); return true; } } catch (e) { /* quota */ }
        return false;
    }
    function _nowISO() { return new Date().toISOString(); }
    function _validKey(k) { return typeof k === 'string' && KEY_RE.test(k); }
    function _areaOf(k) { return String(k).split('/')[0]; }
    // JSON text of a value (the stored form is a detached copy); null when the value is not JSON-safe.
    function _text(v) {
        if (v === undefined || typeof v === 'function') return null;
        if (typeof v === 'string') return v;
        try { var s = JSON.stringify(v); return typeof s === 'string' ? s : null; } catch (e) { return null; }
    }
    function _bytesOf(v, t) { return typeof v === 'string' ? v.length : (t == null ? 0 : t.length); }
    function _copy(v) { return (v == null || typeof v !== 'object') ? v : JSON.parse(JSON.stringify(v)); }
    function _err(code, msg) { return { ok: false, code: code, errors: [String(msg || code)], warnings: [] }; }
    function _notice(key, e) {
        try { if (typeof console !== 'undefined' && console.warn) console.warn('[WTS_store] could not save ' + key, e); } catch (x) { /* none */ }
        if (_noticed) return;
        _noticed = true;
        try {
            if (typeof document !== 'undefined' && typeof CustomEvent === 'function') document.dispatchEvent(new CustomEvent('wts:store-error', { detail: { key: String(key), name: (e && e.name) || 'Error' } }));
        } catch (x) { /* none */ }
        try { if (G.WTS_header && G.WTS_header.failed) { G.WTS_header.failed('Device storage is full: some data was kept only for this session. Press Save to keep a copy of your work.'); return; } } catch (x) { /* the header is optional */ }
        try {
            if (typeof document === 'undefined' || !document.body || !document.createElement) return;
            var t = document.createElement('div');
            t.className = 'save-flash show';
            t.setAttribute('role', 'alert');
            t.setAttribute('data-wts-store-notice', '1');
            t.style.cssText = 'background:#da3633;max-width:min(360px,calc(100vw - 32px));white-space:normal;line-height:1.4';
            t.textContent = 'Device storage is full — some data was kept only for this session. Press Save to keep a copy of your work.';
            document.body.appendChild(t);
            if (typeof setTimeout === 'function') setTimeout(function () { try { t.remove(); } catch (x) { /* gone */ } }, 8000);
        } catch (x) { /* none */ }
    }

    // ── IndexedDB primitives ─────────────────────────────────────────────────────────────────────────────────────────────────
    function _idbAvail() { try { return !!(G.indexedDB && typeof G.indexedDB.open === 'function'); } catch (e) { return false; } }
    function _open() {
        var P = _P();
        return new P(function (res, rej) {
            var req;
            try { req = G.indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { rej(e); return; }
            req.onupgradeneeded = function () {
                try { var db = req.result; if (!db.objectStoreNames.contains(OS)) db.createObjectStore(OS, { keyPath: 'k' }); } catch (e) { /* reported by onerror */ }
            };
            req.onsuccess = function () { res(req.result); };
            req.onerror = function () { rej(req.error || new Error('IndexedDB open failed')); };
            req.onblocked = function () { rej(new Error('IndexedDB blocked')); };
        });
    }
    function _tx(mode, fn) {
        var P = _P();
        return new P(function (res, rej) {
            var tx, out;
            try { tx = _db.transaction(OS, mode); } catch (e) { rej(e); return; }
            tx.oncomplete = function () { res(out); };
            tx.onerror = function () { rej(tx.error || new Error('IndexedDB transaction failed')); };
            tx.onabort = function () { rej(tx.error || new Error('IndexedDB transaction aborted')); };
            try { fn(tx.objectStore(OS), function (v) { out = v; }); } catch (e) { rej(e); try { tx.abort(); } catch (x) { /* none */ } }
        });
    }
    function _idbAll() {
        return _tx('readonly', function (os, set) {
            if (typeof os.getAll === 'function') {
                var r = os.getAll();
                r.onsuccess = function () { set(r.result || []); };
                return;
            }
            var out = [];
            if (typeof os.openCursor === 'function') {   // engines without getAll
                var c = os.openCursor();
                c.onsuccess = function () { var cur = c.result; if (cur) { out.push(cur.value); cur['continue'](); } else set(out); };
                return;
            }
            var kr = os.getAllKeys();                      // minimal engines: keys, then one get each
            kr.onsuccess = function () {
                var keys = kr.result || [], left = keys.length;
                if (!left) { set(out); return; }
                keys.forEach(function (k) { var g = os.get(k); g.onsuccess = function () { if (g.result) out.push(g.result); if (--left === 0) set(out); }; });
            };
        });
    }
    function _idbGet(k) {
        return _tx('readonly', function (os, set) {
            var r = os.get(k);
            r.onsuccess = function () { set(r.result || null); };
        });
    }
    function _idbPut(rec) { return _tx('readwrite', function (os) { os.put(rec); }); }
    function _idbDel(k) { return _tx('readwrite', function (os) { os['delete'](k); }); }
    // Every IndexedDB write runs after the previous one (an Open does remove-then-put on the same key).
    function _enqueue(op) {
        var P = _P();
        if (!_chain) _chain = P.resolve();
        var p = _chain.then(op, op);
        _chain = p.then(function () { return null; }, function () { return null; });
        return p;
    }

    // ── public API ───────────────────────────────────────────────────────────────────────────────────────────────────────────
    function init() {
        if (_initP) return _initP;
        var P = _P();
        if (!P) { _engine = 'memory'; _ready = true; return { engine: 'memory', persisted: null }; }
        _initP = P.resolve().then(function () {
            if (!_idbAvail()) return null;
            return _open().then(function (db) {
                _db = db;
                return _idbAll().then(null, function (e) { _db = null; throw e; }).then(function (rows) {
                    for (var i = 0; i < rows.length; i++) {
                        var r = rows[i];
                        if (!r || !_validKey(r.k) || _mirror[r.k]) continue;   // a put made before init finished wins
                        if (_tomb[r.k] || _tombAreas.indexOf(_areaOf(r.k)) !== -1) continue;
                        _mirror[r.k] = { v: r.v, ts: r.ts || null, bytes: r.bytes || _bytesOf(r.v, _text(r.v)) };
                    }
                    return 'idb';
                });
            }).then(null, function (e) {   // a failed open OR a failed first read: memory only (never a half-loaded mirror)
                try { if (typeof console !== 'undefined' && console.warn) console.warn('[WTS_store] IndexedDB unavailable — memory only', e); } catch (x) { /* none */ }
                _db = null;
                return null;
            });
        }).then(function (eng) {
            _engine = eng || 'memory';
            _ready = true;
            var st = null;
            try { st = G.navigator && G.navigator.storage; } catch (e) { st = null; }
            if (st && typeof st.persisted === 'function') {
                return P.resolve().then(function () { return st.persisted(); }).then(function (v) { _persisted = (v === true || v === false) ? v : null; }, function () { _persisted = null; });
            }
            return null;
        }).then(function () { return { engine: _engine, persisted: _persisted }; });
        return _initP;
    }

    function getSync(key) {
        var e = _mirror[key];
        return e ? e.v : undefined;
    }
    function get(key) {
        if (!_validKey(key)) return _resolved(null);
        return init().then(function () { var e = _mirror[key]; return e ? _copy(e.v) : null; });
    }
    function put(key, value) {
        if (!_validKey(key)) return _resolved(_err('BAD_KEY', 'store key must be <area>/<id>: ' + String(key)));
        var t = _text(value);
        if (t == null) return _resolved(_err('BAD_VALUE', 'store value must be a string or a JSON-safe object'));
        var v = typeof value === 'string' ? value : JSON.parse(t);   // a detached copy
        var rec = { k: key, v: v, ts: _nowISO(), bytes: _bytesOf(v, t) };
        _mirror[key] = { v: v, ts: rec.ts, bytes: rec.bytes };     // the mirror first: getSync sees it at once
        delete _tomb[key];
        return init().then(function () {
            if (_engine !== 'idb') return { ok: true, bytes: rec.bytes, engine: _engine };
            return _enqueue(function () { return _idbPut(rec); }).then(function () {
                return { ok: true, bytes: rec.bytes, engine: 'idb' };
            }, function (e) {
                _notice(key, e);   // the mirror keeps the value for this session
                return { ok: false, code: (e && e.name === 'QuotaExceededError') ? 'QUOTA' : 'IDB', bytes: rec.bytes, errors: [String((e && e.message) || e)], warnings: [] };
            });
        });
    }
    function remove(key) {
        if (!_validKey(key)) return _resolved({ ok: false, code: 'BAD_KEY' });
        delete _mirror[key];
        if (!_ready) _tomb[key] = 1;
        return init().then(function () {
            if (_engine !== 'idb') return { ok: true };
            return _enqueue(function () { return _idbDel(key); }).then(function () { return { ok: true }; }, function (e) { return { ok: false, code: 'IDB', errors: [String((e && e.message) || e)] }; });
        });
    }
    function _keysWith(prefix) {
        prefix = String(prefix == null ? '' : prefix);
        return Object.keys(_mirror).filter(function (k) { return k.indexOf(prefix) === 0; }).sort();
    }
    function list(prefix) {
        return init().then(function () {
            return _keysWith(prefix).map(function (k) { return { key: k, bytes: _mirror[k].bytes, ts: _mirror[k].ts }; });
        });
    }
    function clear(areas) {
        var arr = Array.isArray(areas) ? areas : [];
        var keys = [];
        arr.forEach(function (a) { if (/^[a-z][a-z0-9_]{1,31}$/.test(String(a))) keys = keys.concat(_keysWith(a + '/')); });
        keys.forEach(function (k) { delete _mirror[k]; });
        var lateAreas = [];
        if (!_ready) arr.forEach(function (a) { if (_tombAreas.indexOf(String(a)) === -1) { _tombAreas.push(String(a)); lateAreas.push(String(a)); } });
        return init().then(function () {
            lateAreas.forEach(function (a) { var i = _tombAreas.indexOf(a); if (i !== -1) _tombAreas.splice(i, 1); });
            if (_engine === 'idb' && lateAreas.length) {   // entries of those areas that were only in IndexedDB
                return _enqueue(function () { return _idbAll(); }).then(function (rows) {
                    (rows || []).forEach(function (r) { if (r && lateAreas.indexOf(_areaOf(r.k)) !== -1 && keys.indexOf(r.k) === -1 && !_mirror[r.k]) keys.push(r.k); });
                });
            }
        }).then(function () {
            if (_engine !== 'idb' || !keys.length) return { ok: true, removed: keys.length };
            return _enqueue(function () { return _tx('readwrite', function (os) { keys.forEach(function (k) { os['delete'](k); }); }); })
                .then(function () { return { ok: true, removed: keys.length }; }, function (e) { return { ok: false, removed: 0, errors: [String((e && e.message) || e)] }; });
        });
    }
    function usage() {
        return init().then(function () {
            var by = {}, total = 0;
            Object.keys(_mirror).forEach(function (k) { var a = _areaOf(k); by[a] = (by[a] || 0) + _mirror[k].bytes; total += _mirror[k].bytes; });
            var out = { engine: _engine, bytes: total, quota: null, byArea: by };
            var st = null;
            try { st = G.navigator && G.navigator.storage; } catch (e) { st = null; }
            if (!st || typeof st.estimate !== 'function') return out;
            return _P().resolve().then(function () { return st.estimate(); }).then(function (est) {
                if (est && typeof est.quota === 'number' && isFinite(est.quota)) out.quota = est.quota;
                return out;
            }, function () { return out; });
        });
    }

    // copy → re-read from IndexedDB (not the mirror) → compare as text → remove the source
    function _moveOne(from, to, raw, removeSource, res) {
        return put(to, raw).then(function (r) {
            if (!r || !r.ok) { res.kept.push({ key: from, reason: 'copy failed: ' + ((r && r.code) || 'error') }); res.errors.push(from + ': copy failed'); return; }
            return _enqueue(function () { return _idbGet(to); }).then(function (rec) {
                var back = rec ? rec.v : null;
                if (typeof back !== 'string' || back !== raw) { res.kept.push({ key: from, reason: 're-read differs' }); res.errors.push(from + ': re-read differs'); return; }
                res.moved.push({ from: from, to: to, bytes: raw.length });
                if (!removeSource) return;
                if (_lsGet(from) !== raw) { res.kept.push({ key: from, reason: 'changed during the copy' }); return; }   // keep the newer source
                if (!_lsRemove(from)) res.kept.push({ key: from, reason: 'could not remove the source' });
            });
        }, function (e) { res.kept.push({ key: from, reason: 'copy failed' }); res.errors.push(from + ': ' + String((e && e.message) || e)); });
    }
    function _activeWellId() {
        try { if (G.WTS_wells && typeof G.WTS_wells.active === 'function') { var a = G.WTS_wells.active(); if (a) return String(a); } } catch (e) { /* none */ }
        return 'w1';
    }
    var _migP = null;   // single flight: a call while a migration runs gets the same promise
    function migrate() {
        if (_migP) return _migP;
        _migP = _migrate();
        var done = function () { _migP = null; };
        _migP.then(done, done);
        return _migP;
    }
    function _migrate() {
        return init().then(function () {
            var res = { ok: true, moved: [], kept: [], marker: _lsGet(MARKER) || null, errors: [] };
            if (_engine !== 'idb') { res.kept.push({ key: '*', reason: 'memory engine — localStorage stays the durable store' }); return res; }
            var ls = _ls();
            if (!ls) { res.kept.push({ key: '*', reason: 'no localStorage' }); return res; }
            var keep = _lsGet(KEEP_FLAG) === '1';
            var keys = _lsKeys(ls).sort(), P = _P(), seq = P.resolve();
            keys.forEach(function (k) {
                var m = WELL_ID_RE.exec(k);
                if (!m) return;
                seq = seq.then(function () {
                    var raw = _lsGet(k);
                    if (typeof raw !== 'string') return;
                    if (keep) res.kept.push({ key: k, reason: 'keep flag ' + KEEP_FLAG });
                    return _moveOne(k, 'well/' + m[1], raw, !keep, res);
                });
            });
            // copies only: the active well's keys stay where the pages read them
            seq = seq.then(function () {
                var raw = _lsGet('wts_report_snapshots'), snaps = null;
                if (typeof raw !== 'string') return;
                try { snaps = JSON.parse(raw); } catch (e) { snaps = null; }
                if (!snaps || typeof snaps !== 'object' || Array.isArray(snaps)) return;
                var inner = P.resolve();
                Object.keys(snaps).forEach(function (route) {
                    var id = String(route).replace(/[^A-Za-z0-9_.-]/g, '_').slice(0, 64);
                    if (!id) return;
                    inner = inner.then(function () { return put('snap/' + id, snaps[route]); });
                });
                return inner.then(function () { res.kept.push({ key: 'wts_report_snapshots', reason: 'copied to snap/<route>; the host reads the active well\'s snapshots from localStorage' }); });
            }).then(function () {
                var raw = _lsGet('wts_testlog_rows');
                if (typeof raw !== 'string') return;
                return put('testlog/' + _activeWellId(), raw).then(function () {
                    res.kept.push({ key: 'wts_testlog_rows', reason: 'copied to testlog/<wellId>; the Test Data Sheet reads the active well\'s rows from localStorage' });
                });
            }).then(function () {
                res.ok = !res.errors.length;
                if (res.ok && !res.marker) {
                    var m = _nowISO();
                    if (_lsSetRaw(MARKER, m)) res.marker = m; else { res.ok = false; res.errors.push('marker not written'); }
                }
                return res;
            });
            return seq;
        }).then(null, function (e) { return { ok: false, moved: [], kept: [], marker: _lsGet(MARKER) || null, errors: [String((e && e.message) || e)] }; });
    }

    var ns = {
        VERSION: 'L6-1',
        init: init, get: get, put: put, list: list, remove: remove, usage: usage, getSync: getSync, migrate: migrate,
        ready: function () { return _ready; },
        engine: function () { return _engine; },
        clear: clear,
        isMigrated: function () { return !!_lsGet(MARKER); },
        MARKER: MARKER, KEEP_FLAG: KEEP_FLAG, KEY_RE: KEY_RE
    };
    G.WTS_store = ns;
    if (Array.isArray(G.__V5_STUBS)) { var ix = G.__V5_STUBS.indexOf('WTS_store'); if (ix !== -1) G.__V5_STUBS.splice(ix, 1); }
})();
// === SELF-TEST ===
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var S = G.WTS_store;
    if (!S || typeof S.getSync !== 'function') return;
    // a bad key never reaches the mirror
    if (S.getSync('bad key') !== undefined && typeof console !== 'undefined') console.warn('[WTS_store self-test] bad key in mirror');
})();
