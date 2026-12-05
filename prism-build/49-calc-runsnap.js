// prism-build/49-calc-runsnap.js — WTS_runSnap: run snapshots, "Verify a report" and the auto-report listener (release 5.1, lane 5.1/L2;
// docs/V5X-PLAN.md §5.1-3 C51-5 / C51-6, §5.1-4; frozen fixture tests/_v5x-51-shapes.js v5x-51-3). Round 9 data module (no page, no registry entry).
//
// A RUN SNAPSHOT is a record of one exported report: the canonical inputs / outputs of the 5.0 report model (rule R-FP, WTS_report.canon), the
// model as exported ("shown"), the method-register entries used by the route (WTS_methods, with their provisional labels), the warnings and
// SHA-256 hashes. It is EDIT DETECTION only ("shows whether the values changed since export") — never a signature, never tamper-proof.
//
//   WTS_runSnap.sha256(str | bytes)       → hex (pure JS, FIPS 180-4; equals crypto.subtle and WTS_report.sha256 — tested)
//   WTS_runSnap.build(model, ctx)         → RUNSNAP (synchronous). ctx {route, title?, canonModel?, template?:{id,v}, grid?, refs?, at?, well?}
//   WTS_runSnap.check(snap)               → {ok, bad:[field]}  (recomputes every hash from the snapshot's own content)
//   WTS_runSnap.keep(snap)                → Promise<{ok, key, warnings}>  WTS_store area 'run' (≤ 20 / well, ≤ 400 kB / well, ≤ 60 kB each)
//   WTS_runSnap.list(wellId?)             → [{key, route, at, run, bytes, well}] (newest first; synchronous, from the store mirror)
//   WTS_runSnap.clear({wellId?})          → Promise<{ok, removed}>
//   WTS_runSnap.verifyWorkbook(bytes)     → Promise<VERIFY>   (reads through WTS_xlsx — lane 5.1/L1 — looked up at call time)
//   WTS_runSnap.verifyJson(obj)           → VERIFY            (a snapshot, or a results JSON export that carries `runSnapshot`)
//   additive: fromPage(opts), fromJob(template), section(tpl) (the PDF / job "Run snapshot" section), sheetRows(snap) (the workbook
//   "Run snapshot" sheet rows for WTS_xlsx), jsonChunks(snap), journal(snap, format), verifyText(v), autoreport {pref, setPref, handle, last}
//   VERIFY = {ok, state:'unchanged'|'changed'|'no-snapshot'|'unreadable', changes:[{sheet, cell, was, now}] (≤ 20), hashMismatch:[field], code?, text}
//
// Hashes (C51-5), canon(x) = PRiSM_autoInterp.canon(x, 'inputs') (53, the one canonicaliser):
//   inputs = sha256(canon(canon.inputs)), outputs = sha256(canon(canon.outputs)), methods = sha256(canon(methods sorted by key)),
//   shown = sha256(JSON.stringify(shown)) over the exact embedded text, run = sha256(canon({hashes:{inputs, methods, outputs}, route,
//   warnings: code || text, refs? (only when non-empty)})), fingerprint = sha256(WTS_report.canon(model)).slice(0, 16) (= the 5.0 footer
//   fingerprint, WTS_report.fingerprintSync(model).hex16, where crypto.subtle exists). app / at / well / unitSystem / decimalComma / template /
//   grid / note are not hashed.
// Model kinds (5.1 record): page model → canon.inputs = {sections: R-FP inputs}, canon.outputs = {sections: R-FP results}; job model (5.0
//   WTS_report.jobModel) → inputs = {sections:[client]}, outputs = {sections: R-FP sections}; PRiSM model (format 'prism') → inputs = data.inputs
//   (or null), outputs = the rest of the data. shown = {inputs, outputs, head:{kind, title, subtitle, client, date?, units?, template?, notes?}, data?} (head / data are additive, for
//   Verify: the Summary rows and the page's Number / Unit data; 5.1 integration); picture bytes are never in shown.
//
// Storage: keys run/<wellId>.<yyyymmddThhmmssZ>.<route>[.<n>] and run/index.<wellId>; project module 'runs' = the last 5 per well, ≤ 150 kB in
// total (null when none, so a project without snapshots is byte-equal to 5.0); run/* cleared on 'wts:project-new', on runs.write(null) and for a
// well that left the 'wts:well-changed' list. Auto-report: one listener on 'wts:job-done' (C51-6), pref wtspref_autoreport (off by default).
// No timers, polling or function wrapping. Nothing throws on user data.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    if (G.WTS_runSnap && !G.WTS_runSnap.NOT_BUILT && G.WTS_runSnap.VERSION) return;   // already loaded (idempotent)

    var VERSION = '1.0.0';
    var NOTE = 'Edit detection only: shows whether the values changed since export. Not a signature.';
    var PREF_AUTO = 'wtspref_autoreport', PREF_JSON = 'wtspref_report_runsnap_json';
    var CAP = { perWell: 20, perWellBytes: 400000, eachBytes: 60000, projPerWell: 5, projBytes: 150000, jsonChunk: 32000, changes: 20 };
    var ROOTS = { welldyn: 'wd_root', wellperf: 'wp_root', buildup: 'bu_root', prism: 'prism_tabs' };
    var ROUTE_RE = /^[a-z][a-z0-9_]{1,31}$/;

    function _own(o, k) { return !!o && Object.prototype.hasOwnProperty.call(o, k); }
    function _obj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
    function _str(v, n) { return (typeof v === 'string' ? v : (v == null ? '' : String(v))).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n || 300); }
    function _esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
    function _clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
    function _P() { return G.Promise || (typeof Promise === 'function' ? Promise : null); }
    function _resolved(v) { var P = _P(); return P ? P.resolve(v) : v; }
    function _built(ns) { return ns && !ns.NOT_BUILT ? ns : null; }
    function _ls() { try { return (typeof G.localStorage !== 'undefined' && G.localStorage) ? G.localStorage : null; } catch (e) { return null; } }
    function _lsGet(k) { var ls = _ls(); try { return ls ? ls.getItem(k) : null; } catch (e) { return null; } }
    function _lsSet(k, v) {
        if (typeof G.WTS_lsSet === 'function') { try { return G.WTS_lsSet(k, v) !== false; } catch (e) { return false; } }
        var ls = _ls(); try { if (!ls) return false; ls.setItem(k, v); return true; } catch (e) { return false; }   /* ls-raw: no host (smoke stub) */
    }

    // ── SHA-256 (FIPS 180-4), pure JS over UTF-8 text or bytes ─────────────────────────────────────────────────────────────────────────
    var K = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
        0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
        0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
        0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
        0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
        0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
    function _utf8(s) {
        s = String(s == null ? '' : s);
        if (typeof TextEncoder === 'function') return new TextEncoder().encode(s);
        var out = [], i, c, c2;
        for (i = 0; i < s.length; i++) {
            c = s.charCodeAt(i);
            if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length && (c2 = s.charCodeAt(i + 1)) >= 0xdc00 && c2 <= 0xdfff) { c = 0x10000 + ((c - 0xd800) << 10) + (c2 - 0xdc00); i++; }
            else if (c >= 0xd800 && c <= 0xdfff) c = 0xfffd;
            if (c < 0x80) out.push(c);
            else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
            else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
            else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
        }
        return new Uint8Array(out);
    }
    function _bytes(x) {
        if (x == null) return new Uint8Array(0);
        if (typeof x === 'string') return _utf8(x);
        if (Object.prototype.toString.call(x) === '[object Uint8Array]') return x;
        if (typeof ArrayBuffer !== 'undefined' && (x instanceof ArrayBuffer || Object.prototype.toString.call(x) === '[object ArrayBuffer]')) return new Uint8Array(x);
        if (x && x.buffer && typeof x.byteLength === 'number') return new Uint8Array(x.buffer, x.byteOffset || 0, x.byteLength);
        if (Array.isArray(x)) return new Uint8Array(x);
        return _utf8(String(x));
    }
    function sha256(input) {
        var b = _bytes(input), n = b.length;
        var h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a, h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
        var w = new Int32Array(64), tail = new Uint8Array(128);
        var full = n - (n % 64), o, i, a, bb, c, d, e, f, g, h, t1, t2, x, y;
        // the message is processed in place; only the padded tail is copied
        var tl = n - full, tn = (tl + 9 <= 64) ? 64 : 128;
        for (i = 0; i < tl; i++) tail[i] = b[full + i];
        tail[tl] = 0x80;
        var bitsHi = Math.floor(n / 0x20000000), bitsLo = (n * 8) >>> 0;
        tail[tn - 8] = (bitsHi >>> 24) & 255; tail[tn - 7] = (bitsHi >>> 16) & 255; tail[tn - 6] = (bitsHi >>> 8) & 255; tail[tn - 5] = bitsHi & 255;
        tail[tn - 4] = (bitsLo >>> 24) & 255; tail[tn - 3] = (bitsLo >>> 16) & 255; tail[tn - 2] = (bitsLo >>> 8) & 255; tail[tn - 1] = bitsLo & 255;
        function block(m, p) {
            for (i = 0; i < 16; i++) w[i] = (m[p + 4 * i] << 24) | (m[p + 4 * i + 1] << 16) | (m[p + 4 * i + 2] << 8) | m[p + 4 * i + 3];
            for (i = 16; i < 64; i++) {
                x = w[i - 15]; y = w[i - 2];
                w[i] = (w[i - 16] + (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + w[i - 7] +
                    (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10))) | 0;
            }
            a = h0; bb = h1; c = h2; d = h3; e = h4; f = h5; g = h6; h = h7;
            for (i = 0; i < 64; i++) {
                t1 = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
                t2 = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
                h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
            }
            h0 = (h0 + a) | 0; h1 = (h1 + bb) | 0; h2 = (h2 + c) | 0; h3 = (h3 + d) | 0; h4 = (h4 + e) | 0; h5 = (h5 + f) | 0; h6 = (h6 + g) | 0; h7 = (h7 + h) | 0;
        }
        for (o = 0; o < full; o += 64) block(b, o);
        for (o = 0; o < tn; o += 64) block(tail, o);
        var hs = [h0, h1, h2, h3, h4, h5, h6, h7], out = '';
        for (i = 0; i < 8; i++) out += ('0000000' + (hs[i] >>> 0).toString(16)).slice(-8);
        return out;
    }

    // ── canonical serialisation: the one canonicaliser of 53, read at call time ──────────────────────────────────────────────────────────
    function _sortedJSON(v) {
        if (Array.isArray(v)) return '[' + v.map(_sortedJSON).join(',') + ']';
        if (v !== null && typeof v === 'object') return '{' + Object.keys(v).filter(function (k) { return v[k] !== undefined && typeof v[k] !== 'function'; }).sort()
            .map(function (k) { return JSON.stringify(k) + ':' + _sortedJSON(v[k]); }).join(',') + '}';
        if (typeof v === 'number' && !isFinite(v)) return 'null';
        return JSON.stringify(v === undefined ? null : v);
    }
    function canon(x) {
        var A = G.PRiSM_autoInterp;
        if (A && typeof A.canon === 'function') { try { return A.canon(x, 'inputs'); } catch (e) { /* fall through */ } }
        return _sortedJSON(x);   // smoke stub only (no 53): not the shipped digest
    }
    function _rfpCanon(model) {
        var R = G.WTS_report;
        if (R && typeof R.canon === 'function') { try { return String(R.canon(model)); } catch (e) { /* fall through */ } }
        return canon(model);
    }

    // ── model helpers ───────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _kind(m) {
        if (!_obj(m)) return 'page';
        if (m.format === 'prism') return 'prism';
        if (Array.isArray(m.sections)) return 'job';
        return 'page';
    }
    // 5.1 integration: picture data URLs (a mode-extension plot's PNG) never enter canon — they depend on the renderer, not on the run
    function _noPics(v) {
        if (Array.isArray(v)) return v.map(_noPics);
        if (!_obj(v)) return v;
        var o = {}; Object.keys(v).forEach(function (k) { var x = v[k]; if (typeof x === 'string' && /^data:image\//.test(x)) return; o[k] = _noPics(x); });
        return o;
    }
    // R-FP canonical sections of a model → {inputs, outputs} (the wrapper {sections:[…]} of F8)
    function _canonParts(model) {
        var s = _rfpCanon(model), p = null, k = _kind(model);
        try { p = JSON.parse(s); } catch (e) { p = null; }
        if (!_obj(p)) return { inputs: { sections: [] }, outputs: { sections: [] }, rfp: s, parsed: null };
        if (k === 'prism') {
            var d = _obj(p.data) ? _noPics(_clone(p.data)) : {}, inp = _own(d, 'inputs') ? d.inputs : null;
            delete d.inputs;
            return { inputs: inp, outputs: d, rfp: s, parsed: p };
        }
        if (k === 'job') return { inputs: { sections: [{ title: 'Client & well information', items: Array.isArray(p.client) ? p.client : [] }] }, outputs: { sections: Array.isArray(p.sections) ? p.sections : [] }, rfp: s, parsed: p };
        return { inputs: { sections: Array.isArray(p.inputs) ? p.inputs : [] }, outputs: { sections: Array.isArray(p.results) ? p.results : [] }, rfp: s, parsed: p };
    }
    // an item as exported: no picture bytes (PNG / data URLs), everything else as shown (chart series kept)
    function _shownItems(items) {
        return (Array.isArray(items) ? items : []).filter(function (it) { return it && typeof it === 'object'; }).map(function (it) {
            if (it.type !== 'chart' && it.type !== 'img') return it;
            var o = {}; Object.keys(it).forEach(function (k) { if (k !== 'src' && k !== 'dataUrl' && k !== 'png' && k !== 'image') o[k] = it[k]; });
            return o;
        });
    }
    function _shownSecs(list) {
        return (Array.isArray(list) ? list : []).filter(_obj).map(function (s) {
            var o = {}; Object.keys(s).forEach(function (k) { o[k] = k === 'items' ? _shownItems(s.items) : s[k]; });
            return o;
        });
    }
    function _shown(model) {
        var k = _kind(model);
        var head = { kind: k, title: _str(model && model.title, 200), subtitle: _str(model && model.subtitle, 300),
            client: Array.isArray(model && model.client) ? model.client.map(function (f) { return { label: String(f && f.label || ''), value: String(f && f.value == null ? '' : f.value) }; }) : [] };
        // 5.1 integration: the Summary-sheet fields and the page's number / unit data travel too, so Verify rebuilds the exact grid
        // (fromReportModel writes Date / Unit system / Template / Notes rows and reads the Number / Unit columns from model.data)
        var ctx = _obj(model && model.ctx) ? model.ctx : {};
        if (model && model.date) head.date = String(model.date);
        if (ctx.units || (model && _obj(model.data) && model.data.unitSystem)) head.units = String(ctx.units || model.data.unitSystem);
        if (model && _obj(model.template) && model.template.name) head.template = { id: model.template.id || null, name: String(model.template.name) };
        if (model && model.notes) head.notes = String(model.notes);
        if (k === 'prism') {
            var d = _clone(model) || {}, inp = _own(d, 'inputs') ? d.inputs : null;
            delete d.inputs;
            // 5.1 integration: no picture bytes in the snapshot (mode-extension plots carry a PNG data URL in src); a picture sheet is
            // written without its image, so Verify's grid is the same
            if (Array.isArray(d.plots)) d.plots = d.plots.map(function (p) {
                if (!_obj(p)) return p;
                var o = {}; Object.keys(p).forEach(function (k) { if (k !== 'src' && k !== 'dataUrl' && k !== 'png' && k !== 'image') o[k] = p[k]; });
                return o;
            });
            if (Array.isArray(d.sections)) d.sections = _shownSecs(d.sections);
            return { inputs: inp, outputs: d, head: head };
        }
        if (k === 'job') return { inputs: head.client, outputs: _shownSecs(model.sections), head: head };
        var pg = { inputs: _shownSecs(model && model.inputs), outputs: _shownSecs(model && model.results), head: head };
        if (model && _obj(model.data)) pg.data = _clone(model.data);
        return pg;
    }
    // the number format of the export: the hashed copy in shown.head (5.1 review), else the readable top-level field
    function _dcOf(snap) { var h = snap && snap.shown && snap.shown.head; return (h && typeof h.dc === 'boolean') ? h.dc : !!(snap && snap.decimalComma); }
    // the model a snapshot was exported from, rebuilt from shown (Verify regenerates the workbook grid from it)
    function modelOf(snap) {
        var sh = snap && snap.shown, h = (sh && sh.head) || {};
        if (!sh) return null;
        if (h.kind === 'prism') { var m = _clone(sh.outputs) || {}; if (sh.inputs != null) m.inputs = _clone(sh.inputs); m.format = 'prism'; return m; }
        var m2 = (h.kind === 'job') ? { format: 'wts-report-model', v: 1, kind: 'job', title: h.title, subtitle: h.subtitle, client: _clone(sh.inputs) || [], sections: _clone(sh.outputs) || [] }
            : { title: h.title, subtitle: h.subtitle, client: _clone(h.client) || [], inputs: _clone(sh.inputs) || [], results: _clone(sh.outputs) || [] };
        if (h.date) m2.date = h.date;
        if (h.units) m2.ctx = { units: h.units, decimalComma: _dcOf(snap) };
        if (h.template) m2.template = _clone(h.template);
        if (h.notes) m2.notes = h.notes;
        if (_obj(sh.data)) m2.data = _clone(sh.data);
        return m2;
    }
    function _methods(route, routes) {
        var M = _built(G.WTS_methods), out = [], want = Array.isArray(routes) && routes.length ? routes : [route];
        if (!M || typeof M.list !== 'function') return out;
        var L = null;
        try { L = M.list(); } catch (e) { L = null; }
        L = Array.isArray(L) ? L : (L && Array.isArray(L.list) ? L.list : []);
        // R0-C5: list() ignores usedBy, so the register is filtered here
        var seen = {};
        L.forEach(function (e) {
            if (!e || !Array.isArray(e.usedBy) || seen[e.key] || !want.some(function (r) { return e.usedBy.indexOf(r) !== -1; })) return;
            seen[e.key] = 1;
            var b = null; try { b = typeof M.badge === 'function' ? M.badge(e.key) : null; } catch (x) { b = null; }
            out.push({ key: String(e.key || ''), status: String(e.status || ''), label: String((b && b.label) || e.label || ''), source: String(e.source || '') });
        });
        out.sort(function (a, b) { return a.key < b.key ? -1 : a.key > b.key ? 1 : 0; });
        return out;
    }
    // warnings from the canonical capture: ⚠ / ✗ notes (sem amber / red) and WTS_state[route].warnings {code, msg}
    function _warnings(parsed, route) {
        var out = [], seen = {};
        function add(code, text) { var t = _str(text, 300), key = (code || '') + '|' + t; if (!t && !code) return; if (seen[key]) return; seen[key] = 1; out.push({ code: code || null, text: t }); }
        function scan(v) {
            if (Array.isArray(v)) { v.forEach(scan); return; }
            if (!_obj(v)) return;
            if (v.type === 'note' && (v.sem === 'amber' || v.sem === 'red')) add(null, (v.title ? v.title + ' ' : '') + (v.text || ''));
            Object.keys(v).forEach(function (k) { if (v[k] && typeof v[k] === 'object') scan(v[k]); });
        }
        if (parsed) scan(parsed);
        try {
            var S = G.WTS_state && G.WTS_state[route], W = S && Array.isArray(S.warnings) ? S.warnings : [];
            W.forEach(function (w) { if (_obj(w)) add(w.code ? _str(w.code, 60) : null, w.msg || w.text || ''); else if (typeof w === 'string') add(null, w); });
        } catch (e) { /* ignore */ }
        return out.slice(0, 200);
    }
    function _well() {
        var W = G.WTS_wells;
        try {
            if (W && typeof W.active === 'function') {
                var id = W.active(), L = typeof W.list === 'function' ? W.list() : [], hit = (L || []).filter(function (w) { return w && w.id === id; })[0];
                if (id) return { id: String(id), name: _str(hit && hit.name, 80) };
            }
        } catch (e) { /* ignore */ }
        return null;
    }
    function _ctx() {
        var R = G.WTS_report;
        try { if (R && typeof R.context === 'function') { var c = R.context(); return { units: c.units === 'metric' ? 'metric' : 'imperial', decimalComma: !!c.decimalComma }; } } catch (e) { /* ignore */ }
        var U = G.WTS_units, A = G.WTS_a11y;
        return { units: (U && typeof U.getSystem === 'function' && U.getSystem() === 'metric') ? 'metric' : 'imperial', decimalComma: !!(A && typeof A.decimalComma === 'function' && A.decimalComma()) };
    }
    function _appVer(model) {
        if (model && model.run && model.run.app && model.run.app.ver) return String(model.run.app.ver);
        // 5.1 review: the host getter first (RELEASE_NOTES is a host const, not on window); the label fallback keeps only the version
        try { if (typeof G.WTS_appVersion === 'function') { var av = G.WTS_appVersion(); if (av) return _str(String(av), 20); } } catch (e) { /* ignore */ }
        try { var RN = G.RELEASE_NOTES; if (Array.isArray(RN) && RN[0] && RN[0].ver) return String(RN[0].ver); } catch (e) { /* ignore */ }
        try { var t = (typeof document !== 'undefined') && document.getElementById && document.getElementById('appVersionLabel'), mv = t && /v?(\d+(?:\.\d+)+)/.exec(String(t.textContent || '')); if (mv) return 'v' + mv[1]; } catch (e) { /* ignore */ }
        return '';
    }

    function _runHash(h, route, warnings, refs) {
        var o = { hashes: { inputs: h.inputs, methods: h.methods, outputs: h.outputs }, route: route, warnings: (warnings || []).map(function (w) { return (w && w.code) || (w && w.text) || ''; }) };
        if (Array.isArray(refs) && refs.length) o.refs = refs;
        return sha256(canon(o));
    }
    function _refs(list) {
        return (Array.isArray(list) ? list : []).filter(_obj).map(function (r) { return { id: String(r.id == null ? '' : r.id).slice(0, 80), inputHash: String(r.inputHash == null ? '' : r.inputHash).slice(0, 80) }; })
            .filter(function (r) { return r.id || r.inputHash; }).slice(0, 200);
    }

    // build(model, ctx) → RUNSNAP (synchronous)
    function build(model, ctx) {
        ctx = ctx || {};
        if (!_obj(model)) return { ok: false, code: 'NO_MODEL', errors: ['no report model'], warnings: [] };
        var route = ROUTE_RE.test(String(ctx.route || '')) ? String(ctx.route) : (model.template ? 'job' : 'page');
        var cm = _obj(ctx.canonModel) ? ctx.canonModel : model;
        var cp = _canonParts(cm), c = _ctx();
        // a job model: the methods of every page it reports (the union of its sections' routes; PRiSM sections → 'prism')
        var routes = null;
        if (_kind(model) === 'job') {
            routes = [];
            (model.sections || []).forEach(function (sx) { var r = sx && (sx.page || (/^prism/.test(String(sx.type || '')) ? 'prism' : '')); if (r && routes.indexOf(r) === -1) routes.push(r); });
        }
        var methods = _methods(route, routes), warnings = _warnings(cp.parsed, route), refs = _refs(ctx.refs);
        var g = _obj(ctx.grid) ? ctx.grid : {};
        var blk = _obj(g.blocks) ? { include: Array.isArray(g.blocks.include) ? g.blocks.include.slice(0, 40) : [], exclude: Array.isArray(g.blocks.exclude) ? g.blocks.exclude.slice(0, 40) : [] } : null;
        var gridRec = { v: (typeof g.v === 'number' && g.v >= 1) ? Math.floor(g.v) : 1, charts: g.charts === 'image' || g.charts === 'none' ? g.charts : 'native', blocks: blk };
        // 5.1 review: every field Verify rebuilds the grid from (layout version, charts, blocks, number format) sits in shown.head, so
        // hashes.shown covers it (the top-level grid / decimalComma stay as the readable copy; Verify reads the hashed one)
        var shown = _shown(model);
        shown.head.grid = _clone(gridRec); shown.head.dc = !!c.decimalComma;
        var shownText = JSON.stringify(shown);
        var hashes = { algo: 'sha256', inputs: sha256(canon(cp.inputs)), outputs: sha256(canon(cp.outputs)), methods: sha256(canon(methods)), shown: sha256(shownText), run: '' };
        hashes.run = _runHash(hashes, route, warnings, refs);
        var snap = {
            format: 'wts-run-snapshot', v: 1, app: { ver: _appVer(model) }, at: typeof ctx.at === 'string' ? ctx.at : new Date().toISOString(), route: route,
            title: _str(ctx.title || model.title, 200), well: _obj(ctx.well) ? { id: _str(ctx.well.id, 64), name: _str(ctx.well.name, 80) } : _well(),
            unitSystem: c.units, decimalComma: c.decimalComma,
            template: _obj(ctx.template) && ctx.template.id ? { id: _str(ctx.template.id, 60), v: ctx.template.v === 2 ? 2 : 1 } : null,
            grid: gridRec,
            canon: { inputs: cp.inputs, outputs: cp.outputs }, shown: shown, methods: methods, warnings: warnings
        };
        if (refs.length) snap.refs = refs;
        snap.hashes = hashes;
        snap.fingerprint = sha256(cp.rfp).slice(0, 16);
        snap.note = NOTE;
        return snap;
    }

    // check(snap) → {ok, bad} — every hash recomputed from the snapshot's own content
    function check(snap) {
        var bad = [];
        if (!_obj(snap) || snap.format !== 'wts-run-snapshot' || !_obj(snap.hashes) || !_obj(snap.canon)) return { ok: false, bad: ['format'] };
        var h = snap.hashes, route = String(snap.route || '');
        var mine = { inputs: sha256(canon(snap.canon.inputs)), outputs: sha256(canon(snap.canon.outputs)),
            methods: sha256(canon(Array.isArray(snap.methods) ? snap.methods.slice().sort(function (a, b) { return String(a && a.key) < String(b && b.key) ? -1 : String(a && a.key) > String(b && b.key) ? 1 : 0; }) : [])),
            shown: sha256(JSON.stringify(snap.shown === undefined ? null : snap.shown)) };
        ['inputs', 'outputs', 'methods', 'shown'].forEach(function (k) { if (h[k] !== mine[k]) bad.push(k); });
        mine.run = _runHash(mine, route, snap.warnings, snap.refs);
        if (h.run !== mine.run) bad.push('run');
        return { ok: bad.length === 0, bad: bad };
    }

    // ── store (WTS_store area 'run') ────────────────────────────────────────────────────────────────────────────────────────────────────
    function _store() { var S = _built(G.WTS_store); return S && typeof S.put === 'function' ? S : null; }
    function _wid(snap) { var id = snap && snap.well && snap.well.id; return /^[A-Za-z0-9_-]{1,40}$/.test(String(id || '')) ? String(id) : 'none'; }
    function _stamp(iso) { var d = new Date(iso); if (!isFinite(d.getTime())) d = new Date(); return d.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z'); }
    function _bytesOf(v) { try { return _utf8(JSON.stringify(v)).length; } catch (e) { return 0; } }
    function _index(wid) { var S = _store(), v = S && typeof S.getSync === 'function' ? S.getSync('run/index.' + wid) : null; return Array.isArray(v) ? v.slice() : (v && Array.isArray(v.items) ? v.items.slice() : []); }
    function _wellIds() {
        var ids = ['none'];
        try { var L = G.WTS_wells && typeof G.WTS_wells.list === 'function' ? G.WTS_wells.list() : []; (L || []).forEach(function (w) { if (w && w.id && ids.indexOf(String(w.id)) === -1) ids.push(String(w.id)); }); } catch (e) { /* ignore */ }
        Object.keys(_knownWells).forEach(function (k) { if (ids.indexOf(k) === -1) ids.push(k); });
        return ids;
    }
    var _knownWells = {};
    // the stored copy: ≤ 60 kB; a larger one keeps canon + hashes and drops shown (with a warning)
    function _storedCopy(snap) {
        var c = _clone(snap), w = [], b = _bytesOf(c);
        if (b > CAP.eachBytes) { delete c.shown; c.shownDropped = true; w.push({ code: 'SHOWN_DROPPED', msg: 'The stored copy keeps the hashes and the canonical values; the shown values (' + b + ' bytes) stay in the exported file only.' }); b = _bytesOf(c); }
        // still over the cap (the canonical values alone are larger): keep the hashes, methods and warnings only
        if (b > CAP.eachBytes) { delete c.canon; c.canonDropped = true; w.push({ code: 'CANON_DROPPED', msg: 'The stored copy keeps the hashes only; the values stay in the exported file.' }); b = _bytesOf(c); }
        return { copy: c, bytes: b, warnings: w };
    }
    function keep(snap) {
        var S = _store();
        if (!S) return _resolved({ ok: false, code: 'NO_STORE', errors: ['device storage is not available'], warnings: [] });
        if (!_obj(snap) || snap.format !== 'wts-run-snapshot') return _resolved({ ok: false, code: 'BAD_SNAPSHOT', errors: ['not a run snapshot'], warnings: [] });
        var wid = _wid(snap), idx = _index(wid), base = 'run/' + wid + '.' + _stamp(snap.at) + '.' + (ROUTE_RE.test(snap.route) ? snap.route : 'page'), key = base, n = 2;
        var taken = {}; idx.forEach(function (e) { if (e && e.key) taken[e.key] = 1; });
        while (taken[key]) key = base + '.' + (n++);
        var sc = _storedCopy(snap);
        _knownWells[wid] = 1;
        idx.push({ key: key, route: snap.route, at: snap.at, run: snap.hashes && snap.hashes.run, bytes: sc.bytes });
        // caps: ≤ 20 per well, ≤ 400 kB per well, oldest first
        var drop = [];
        var tot = function () { return idx.reduce(function (s, e) { return s + (e.bytes || 0); }, 0); };
        while (idx.length > CAP.perWell || (idx.length > 1 && tot() > CAP.perWellBytes)) drop.push(idx.shift());
        var P = _P();
        var ops = [S.put(key, sc.copy)];
        drop.forEach(function (e) { if (e.key !== key && typeof S.remove === 'function') ops.push(S.remove(e.key)); });
        ops.push(S.put('run/index.' + wid, idx));
        return P.all(ops).then(function (rs) {
            var ok = rs.every(function (r) { return !r || r.ok !== false; });
            return { ok: ok, key: key, dropped: drop.map(function (e) { return e.key; }), warnings: sc.warnings, errors: ok ? [] : ['device storage refused the snapshot'] };
        }, function () { return { ok: false, key: key, errors: ['device storage refused the snapshot'], warnings: sc.warnings }; });
    }
    function list(wellId) {
        var ids = wellId ? [String(wellId)] : _wellIds(), out = [];
        ids.forEach(function (w) { _index(w).forEach(function (e) { if (e && e.key) out.push({ key: e.key, route: e.route, at: e.at, run: e.run, bytes: e.bytes || 0, well: w }); }); });
        out.sort(function (a, b) { return String(b.at) < String(a.at) ? -1 : String(b.at) > String(a.at) ? 1 : (b.key < a.key ? -1 : 1); });
        return out;
    }
    function get(key) { var S = _store(), v = S && typeof S.getSync === 'function' ? S.getSync(String(key || '')) : null; return v ? _clone(v) : null; }
    function clear(o) {
        var S = _store();
        if (!S) return _resolved({ ok: false, code: 'NO_STORE', removed: 0, errors: ['device storage is not available'], warnings: [] });
        o = o || {};
        if (!o.wellId) {
            _knownWells = {};
            if (typeof S.clear === 'function') return S.clear(['run']).then(function (r) { return { ok: !r || r.ok !== false, removed: (r && r.removed) || 0, errors: [], warnings: [] }; });
        }
        var ids = o.wellId ? [String(o.wellId)] : _wellIds(), keys = [];
        ids.forEach(function (w) { _index(w).forEach(function (e) { if (e && e.key) keys.push(e.key); }); keys.push('run/index.' + w); delete _knownWells[w]; });
        return _P().all(keys.map(function (k) { return typeof S.remove === 'function' ? S.remove(k) : null; })).then(function () { return { ok: true, removed: keys.length, errors: [], warnings: [] }; });
    }

    // ── project module 'runs': the last 5 per well, ≤ 150 kB in total; null when there are none ──
    function _projRead() {
        var byWell = {}, all = [];
        _wellIds().forEach(function (w) {
            var idx = _index(w).slice(-CAP.projPerWell);
            idx.forEach(function (e) { var v = get(e.key); if (v) all.push({ w: w, at: String(e.at || ''), v: v, bytes: _bytesOf(v) }); });
        });
        if (!all.length) return null;
        all.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });   // newest first
        var total = 0;
        all.forEach(function (x) { if (total + x.bytes > CAP.projBytes) return; total += x.bytes; (byWell[x.w] = byWell[x.w] || []).push(x.v); });
        Object.keys(byWell).forEach(function (w) { byWell[w].sort(function (a, b) { return String(a.at) < String(b.at) ? -1 : 1; }); });
        return Object.keys(byWell).length ? { v: 1, wells: byWell } : null;
    }
    function _projWrite(v) {
        var S = _store();
        if (!S) return null;
        var cleared = clear({});
        if (v == null || !_obj(v) || !_obj(v.wells)) return cleared;
        return cleared.then(function () {
            var ops = [];
            Object.keys(v.wells).slice(0, 200).forEach(function (w) {
                if (!/^[A-Za-z0-9_-]{1,40}$/.test(w)) return;
                var arr = Array.isArray(v.wells[w]) ? v.wells[w].filter(function (s) { return _obj(s) && s.format === 'wts-run-snapshot'; }).slice(-CAP.perWell) : [];
                var idx = [];
                arr.forEach(function (s) {
                    var key = 'run/' + w + '.' + _stamp(s.at) + '.' + (ROUTE_RE.test(String(s.route)) ? s.route : 'page'), base = key, n = 2;
                    while (idx.some(function (e) { return e.key === key; })) key = base + '.' + (n++);
                    var sc = _storedCopy(s);
                    idx.push({ key: key, route: s.route, at: s.at, run: s.hashes && s.hashes.run, bytes: sc.bytes });
                    ops.push(S.put(key, sc.copy));
                });
                if (idx.length) { _knownWells[w] = 1; ops.push(S.put('run/index.' + w, idx)); }
            });
            return _P().all(ops);
        });
    }

    // ── fragments for the exports ───────────────────────────────────────────────────────────────────────────────────────────────────────
    function jsonChunks(snap) {
        var t = JSON.stringify(snap), out = [], i = 0;
        // 5.1 review: a chunk never ends between the two halves of a surrogate pair (a lone half is dropped from the cell text)
        while (i < t.length) {
            var e = Math.min(t.length, i + CAP.jsonChunk), cc = t.charCodeAt(e - 1);
            if (e < t.length && cc >= 0xd800 && cc <= 0xdbff) e--;
            out.push(t.slice(i, e)); i = e;
        }
        return out.length ? out : [''];
    }
    // rows of the workbook "Run snapshot" sheet (lane 5.1/L1 writes them; the order is the plan's): key / value rows, the methods table,
    // then the exact JSON text in column B, rows "json i/n" (≤ 32,000 characters each)
    function sheetRows(snap) {
        var h = (snap && snap.hashes) || {}, rows = [];
        var kv = [['format', snap.format], ['version', snap.v], ['app', snap.app && snap.app.ver], ['exported', snap.at], ['route', snap.route],
            ['well', snap.well ? (snap.well.name || snap.well.id) : ''], ['unit system', snap.unitSystem + (snap.decimalComma ? ', decimal comma' : '')],
            ['template', snap.template ? snap.template.id + ' (v' + snap.template.v + ')' : ''], ['grid version', snap.grid && snap.grid.v],
            ['hash inputs', h.inputs], ['hash outputs', h.outputs], ['hash methods', h.methods], ['hash shown', h.shown], ['hash run', h.run],
            ['fingerprint', snap.fingerprint], ['note', snap.note]];
        kv.forEach(function (r) { rows.push([r[0], r[1] == null ? '' : r[1]]); });
        rows.push([]);
        rows.push(['Key', 'Status', 'Label', 'Source']);
        (snap.methods || []).forEach(function (m) { rows.push([m.key, m.status, m.label, m.source]); });
        rows.push([]);
        var ch = jsonChunks(snap);
        ch.forEach(function (c, i) { rows.push(['json ' + (i + 1) + '/' + ch.length, c]); });
        return rows;
    }
    function journal(snap, format) {
        try {
            var A = _built(G.WTS_audit);
            if (!A || !snap || !snap.hashes) return null;
            return A.append({ kind: 'report', route: snap.route && snap.route !== 'job' ? snap.route : null, text: String(format || 'report') + ' exported, run ' + String(snap.hashes.run).slice(0, 8) });
        } catch (e) { return null; }
    }

    // ── builders on the shipped 5.0 report model ────────────────────────────────────────────────────────────────────────────────────────
    function _page() { var R = G.WTS_report; return R && typeof R.pageModel === 'function' ? R : null; }
    // fromPage({route, series}) — the active page: shown = the page model (L1's WTS_reportModel.page with series when present), canon =
    // the 5.0 canonical re-collection (Imperial, point decimal) of the same page
    function fromPage(o) {
        o = o || {};
        var R = _page(), route = String(o.route || ''), shown = null, cm = null;
        var RM = _built(G.WTS_reportModel);
        if (route === 'prism') { shown = _prismModel(); cm = shown; }
        else {
            try { shown = RM && typeof RM.page === 'function' ? RM.page({ route: route, charts: true, units: true, series: true }) : null; } catch (e) { shown = null; }
            if (!_obj(shown) || shown.ok === false) shown = R ? R.pageModel() : null;
            try { cm = R && typeof R.canonicalModel === 'function' ? R.canonicalModel() : null; } catch (e) { cm = null; }
        }
        if (!_obj(shown)) return { ok: false, code: 'NO_MODEL', errors: ['nothing to report on this page'], warnings: [] };
        if (o.blocks && G.WTS_reportTpl && typeof G.WTS_reportTpl.applyToModel === 'function') { shown = G.WTS_reportTpl.applyToModel(shown, o.blocks); if (cm) cm = G.WTS_reportTpl.applyToModel(cm, o.blocks); }
        return build(shown, { route: route || 'page', canonModel: cm || shown, refs: o.refs, template: o.template, grid: o.grid, at: o.at });
    }
    function fromJob(tpl, o) {
        o = o || {};
        var R = G.WTS_report;
        if (!R || typeof R.jobModel !== 'function') return { ok: false, code: 'MISSING_ENGINE', errors: ['the job report model is not loaded'], warnings: [] };
        var shown = R.jobModel({ template: tpl }), cm = R.jobModel({ template: tpl, canonical: true });
        if (!shown || shown.empty) return { ok: false, code: 'EMPTY', errors: ['nothing captured for this template'], warnings: [] };
        var t = _obj(tpl) ? tpl : null;
        return build(shown, { route: 'job', title: shown.title, canonModel: cm, template: { id: (t ? t.id : tpl) || (shown.template && shown.template.id), v: t && t.v === 2 ? 2 : 1 }, at: o.at });
    }
    // the PDF / job "Run snapshot" section of a template: the snapshot of the template's other sections (no recursion), without the time,
    // so the section (and the 5.0 job fingerprint that covers it) is deterministic
    var _inSection = false;
    function section(tpl) {
        if (_inSection || !_obj(tpl) || !Array.isArray(tpl.sections)) return [];
        _inSection = true;
        try {
            var rest = _clone(tpl);
            rest.sections = rest.sections.filter(function (s) { return s && s.type !== 'runsnap' && s.type !== 'signoff'; });
            if (!rest.sections.length) return [];
            var R = G.WTS_report;
            if (!R || typeof R.jobModel !== 'function') return [];
            var cm = R.jobModel({ template: rest, canonical: true });
            if (!cm || cm.empty) return [];
            var s = build(cm, { route: 'job', canonModel: cm, template: { id: tpl.id, v: tpl.v === 2 ? 2 : 1 }, at: '' });
            if (!s || s.ok === false) return [];
            var h = s.hashes;
            var items = [
                { type: 'kv', label: 'Template', value: String(tpl.name || tpl.id || ''), kind: 'result' },
                { type: 'kv', label: 'Hash inputs', value: h.inputs, kind: 'result' }, { type: 'kv', label: 'Hash outputs', value: h.outputs, kind: 'result' },
                { type: 'kv', label: 'Hash methods', value: h.methods, kind: 'result' }, { type: 'kv', label: 'Hash run', value: h.run, kind: 'result' },
                { type: 'kv', label: 'Fingerprint (the report without this section)', value: s.fingerprint, kind: 'result' }
            ];
            var out = [{ title: 'Run snapshot', items: items }];
            if (s.methods.length) out.push({ title: 'Methods used', items: [{ type: 'table', head: ['Key', 'Status', 'Label', 'Source'], rows: s.methods.map(function (m) { return [{ t: m.key }, { t: m.status }, { t: m.label }, { t: m.source }]; }) }] });
            if (s.warnings.length) out.push({ title: 'Warnings', items: s.warnings.slice(0, 40).map(function (w) { return { type: 'note', sem: 'amber', title: '⚠', text: (w.code ? w.code + ': ' : '') + w.text }; }) });
            out[out.length - 1].items.push({ type: 'note', text: NOTE });
            return out;
        } catch (e) { return []; } finally { _inSection = false; }
    }

    // ── Verify ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _V(state, o) {
        var r = { ok: state !== 'unreadable', state: state, changes: [], hashMismatch: [] };
        if (o) Object.keys(o).forEach(function (k) { r[k] = o[k]; });
        r.text = verifyText(r);
        return r;
    }
    function verifyText(v) {
        if (!v) return '';
        if (v.state === 'unreadable') return v.code === 'MISSING_ENGINE' ? 'This build cannot read workbooks yet.' : 'The file could not be read. Open the original export, or try again online.';
        if (v.state === 'no-snapshot') return 'No run snapshot in this file: it was not exported with a snapshot, or the snapshot was removed.';
        if (v.state === 'unchanged') return 'Values unchanged since export (run ' + String(v.run || '').slice(0, 8) + '). Edit detection only — not a signature.';
        var parts = [];
        if (v.hashMismatch && v.hashMismatch.length) parts.push('the snapshot does not match its hashes (' + v.hashMismatch.join(', ') + ')');
        if (v.changes && v.changes.length) parts.push(v.changes.slice(0, 5).map(function (c) { return c.sheet + (c.cell ? '!' + c.cell : '') + ' was ' + c.was + ', now ' + c.now; }).join('; ') + (v.changes.length > 5 ? ' …' : ''));
        return 'Changed since export: ' + (parts.join('; ') || 'the values differ') + '. Edit detection only — not a signature.';
    }
    function _col(n) { var s = ''; n = n + 1; while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); } return s; }
    function _cellEq(a, b) {
        var ea = (a == null || a === ''), eb = (b == null || b === '');
        if (ea || eb) return ea && eb;
        if (typeof a === 'number' && typeof b === 'number') { if (a === b) return true; var d = Math.abs(a - b), m = Math.max(Math.abs(a), Math.abs(b)); return d <= 1e-12 * m; }
        if (typeof a === 'number' || typeof b === 'number') {
            var na = typeof a === 'number' ? a : Number(String(a).trim()), nb = typeof b === 'number' ? b : Number(String(b).trim());
            if (String(typeof a === 'number' ? b : a).trim() !== '' && isFinite(na) && isFinite(nb)) return _cellEq(na, nb);
            return false;
        }
        if (typeof a === 'boolean' || typeof b === 'boolean') return String(a) === String(b);
        return String(a).trim() === String(b).trim();
    }
    function _show(v) { return v == null || v === '' ? '(empty)' : String(v).slice(0, 60); }
    var GRID_SHEET_RE = /^(Summary|Inputs|Results|T\d+\b.*|C\d+\b.*)$/;
    function _compareGrids(want, got) {
        var out = [];
        Object.keys(want || {}).forEach(function (sh) {
            if (!GRID_SHEET_RE.test(sh)) return;
            var a = want[sh] || [], b = (got && got[sh]);
            if (!b) { out.push({ sheet: sh, cell: '', was: 'sheet', now: '(missing)' }); return; }
            var nr = Math.max(a.length, b.length);
            for (var r = 0; r < nr; r++) {
                var ra = a[r] || [], rb = b[r] || [], nc = Math.max(ra.length, rb.length);
                for (var c = 0; c < nc; c++) if (!_cellEq(ra[c], rb[c])) out.push({ sheet: sh, cell: _col(c) + (r + 1), was: _show(ra[c]), now: _show(rb[c]) });
            }
        });
        return out;
    }
    function _findSheet(sheets, name) {
        if (!_obj(sheets)) return null;
        var k = Object.keys(sheets).filter(function (x) { return x.toLowerCase() === name.toLowerCase(); })[0];
        return k ? sheets[k] : null;
    }
    function _jsonFromRows(rows) {
        var parts = [];
        (rows || []).forEach(function (r) {
            var m = r && /^json (\d+)\/(\d+)$/.exec(String(r[0] == null ? '' : r[0]).trim());
            if (m) parts.push({ i: +m[1], n: +m[2], t: r[1] == null ? '' : String(r[1]) });
        });
        if (!parts.length) return null;
        parts.sort(function (a, b) { return a.i - b.i; });
        var n = parts[0].n;
        if (parts.length !== n || parts.some(function (p, i) { return p.i !== i + 1 || p.n !== n; })) return { broken: true, text: parts.map(function (p) { return p.t; }).join('') };
        return { broken: false, text: parts.map(function (p) { return p.t; }).join('') };
    }
    function verifyWorkbook(bytes) {
        var X = _built(G.WTS_xlsx);
        if (!X || typeof X.read !== 'function') return _resolved(_V('unreadable', { code: 'MISSING_ENGINE' }));
        var P = _P();
        return P.resolve().then(function () { return X.read(_bytes(bytes)); }).then(function (rd) {
            if (!rd || rd.ok === false || !_obj(rd.sheets)) return _V('unreadable', { code: (rd && rd.code) || 'UNREADABLE', via: rd && rd.code });
            var rows = _findSheet(rd.sheets, 'Run snapshot'), js = rows ? _jsonFromRows(rows) : null;
            if (!rows || !js) return _V('no-snapshot', { via: rd.code || null });
            var snap = null;
            try { snap = JSON.parse(js.text); } catch (e) { snap = null; }
            if (!_obj(snap) || js.broken) return _V('changed', { hashMismatch: ['json'], via: rd.code || null });
            var ck = check(snap), changes = [];
            // 5.1 review: fail closed — the grid is rebuilt from the hashed shown.head.grid / .dc; an unknown layout, no compared sheet, a
            // top-level grid that disagrees with the hashed one, or no grid engine all read "changed"
            var hd = (snap.shown && _obj(snap.shown.head)) ? snap.shown.head : {}, g = _obj(hd.grid) ? hd.grid : null;
            if (!g) changes = [{ sheet: '', cell: '', was: 'grid', now: 'not recorded in the snapshot' }];
            else if (typeof X.grid !== 'function' || typeof X.fromReportModel !== 'function') changes = [{ sheet: '', cell: '', was: 'grid', now: 'could not be regenerated' }];
            else {
                try {
                    var m = modelOf(snap);
                    var book = X.fromReportModel(m, { charts: g.charts, blocks: g.blocks, now: snap.at, route: snap.route, unitSystem: snap.unitSystem, decimalComma: _dcOf(snap) });
                    var want = X.grid(book, { gridV: g.v || 1 }), ws = want && want.sheets ? want.sheets : want;
                    if (!_obj(ws)) changes = [{ sheet: '', cell: '', was: 'grid v' + (g.v || 1), now: 'unknown layout' }];
                    else if (!Object.keys(ws).some(function (k) { return GRID_SHEET_RE.test(k); })) changes = [{ sheet: '', cell: '', was: 'grid', now: 'no sheet to compare' }];
                    else changes = _compareGrids(ws, rd.sheets);
                } catch (e) { changes = [{ sheet: '', cell: '', was: 'grid', now: 'could not be regenerated' }]; }
                if (_obj(snap.grid) && canon(snap.grid) !== canon(g)) changes.unshift({ sheet: 'Run snapshot', cell: 'grid', was: 'grid v' + (g.v || 1), now: 'grid v' + (snap.grid.v || '?') });
                if (typeof snap.decimalComma === 'boolean' && snap.decimalComma !== _dcOf(snap)) changes.unshift({ sheet: 'Run snapshot', cell: 'decimalComma', was: String(_dcOf(snap)), now: String(snap.decimalComma) });
            }
            var out = { hashMismatch: ck.bad, changes: changes.slice(0, CAP.changes), nChanges: changes.length, run: snap.hashes && snap.hashes.run, via: rd.code || null, snapshot: snap };
            return _V(ck.ok && !changes.length ? 'unchanged' : 'changed', out);
        }, function () { return _V('unreadable', { code: 'UNREADABLE' }); });
    }
    // JSON: a snapshot, or a results export (format 'h2oil-wts-results') carrying runSnapshot — its values are compared with snapshot.shown
    // the leading number of a shown value, read by the app's own parser (WTS_numFormat.parse: group marks / decimal comma as shown)
    // read in the number format of the export (snapshot.decimalComma), not the current setting: 1,5 on → "1.234,5"; off → "1,234.5"
    function _numOf(v, dc) {
        var m = /^\s*([-+\u2212]?(?:\d[\d,.\u00a0\u202f' ]*\d|\d|[.,]\d+)(?:[eE][-+]?\d+)?)/.exec(String(v == null ? '' : v));
        if (!m) return null;
        var N = G.WTS_numFormat, raw = m[1].trim();
        // the app's own parser with the export's mode (4.7 rules: with 1,5 a point is still a decimal mark; groups are spaces)
        try { if (N && typeof N.parse === 'function') { var x = N.parse(raw, !!dc); if (typeof x === 'number' && isFinite(x)) return x; } } catch (e) { /* fall through */ }
        var t = raw.replace(/\u2212/, '-').replace(/[\u00a0\u202f\u2009' ]/g, '');
        t = dc ? t.replace(',', '.') : t.replace(/,/g, '');
        var y = Number(t);
        return isFinite(y) ? y : null;
    }
    function _jsonDiff(obj, snap) {
        var sh = snap.shown || {}, out = [], dc = _dcOf(snap);
        function cmp(part, mine, theirs) {
            var a = Array.isArray(mine) ? mine : [], b = Array.isArray(theirs) ? theirs : [];
            var n = Math.max(a.length, b.length);
            for (var i = 0; i < n; i++) {
                var sa = a[i] || { items: [] }, sb = b[i] || { items: [] }, title = String(sa.title || sb.title || '');
                if (a[i] && !b[i]) { out.push({ sheet: part, cell: title, was: 'section', now: '(missing)' }); continue; }
                if (!a[i] && b[i]) { out.push({ sheet: part, cell: title, was: '(none)', now: 'section' }); continue; }
                if (String(sa.title || '') !== String(sb.title || '')) out.push({ sheet: part, cell: 'section ' + (i + 1), was: _show(sa.title), now: _show(sb.title) });
                var ia = (sa.items || []), ib = (sb.items || []), m = Math.max(ia.length, ib.length);
                for (var j = 0; j < m; j++) {
                    var x = ia[j], y = ib[j];
                    if (!x || !y) { out.push({ sheet: part, cell: title + ' / item ' + (j + 1), was: x ? 'item' : '(none)', now: y ? 'item' : '(missing)' }); continue; }
                    if (x.type === 'kv') {
                        var lab = title + ' / ' + (x.label || '');
                        if (String(x.label || '') !== String(y.label || '')) out.push({ sheet: part, cell: lab, was: _show(x.label), now: _show(y.label) });
                        if (String(x.value == null ? '' : x.value) !== String(y.value == null ? '' : y.value)) out.push({ sheet: part, cell: lab, was: _show(x.value), now: _show(y.value) });
                        else if (y.number != null) { var nv = _numOf(x.value, dc); if (nv != null && !_cellEq(nv, Number(y.number))) out.push({ sheet: part, cell: lab + ' (number)', was: _show(nv), now: _show(y.number) }); }
                    } else if (x.type === 'table') {
                        var ra = x.rows || [], rb = y.rows || [];
                        for (var r = 0; r < Math.max(ra.length, rb.length); r++) {
                            var p = ra[r] || [], q = rb[r] || [];
                            for (var c = 0; c < Math.max(p.length, q.length); c++) {
                                var pv = p[c] && typeof p[c] === 'object' ? p[c].t : p[c], qv = q[c] && typeof q[c] === 'object' ? q[c].t : q[c];
                                if (!_cellEq(pv == null ? '' : String(pv), qv == null ? '' : String(qv))) out.push({ sheet: part, cell: title + ' / ' + _col(c) + (r + 1), was: _show(pv), now: _show(qv) });
                            }
                        }
                    } else if (x.type === 'note') {
                        if (String(x.text || '') !== String(y.text || '')) out.push({ sheet: part, cell: title + ' / note', was: _show(x.text), now: _show(y.text) });
                    }
                }
            }
        }
        // a results export: items {type:'value'|'table'|'note'|'verdict'} → compare as kv / table / note
        function norm(list) {
            return (Array.isArray(list) ? list : []).map(function (s) {
                return { title: s && s.title, items: (s && Array.isArray(s.items) ? s.items : []).map(function (it) {
                    if (!it) return it;
                    if (it.type === 'value') return { type: 'kv', label: it.label, value: it.value, number: it.number };
                    if (it.type === 'table') return { type: 'table', rows: it.rows };
                    return { type: 'note', text: it.text };
                }) };
            });
        }
        function normShown(list) {
            return (Array.isArray(list) ? list : []).map(function (s) {
                return { title: s && s.title, items: (s && Array.isArray(s.items) ? s.items : []).filter(function (it) { return it && (it.type === 'kv' || it.type === 'table' || it.type === 'note'); }) };
            });
        }
        cmp('Inputs', normShown(sh.inputs), norm(obj.inputs));
        cmp('Results', normShown(sh.outputs), norm(obj.results));
        return out;
    }
    function verifyJson(obj) {
        if (typeof obj === 'string') { try { obj = JSON.parse(obj); } catch (e) { return _V('unreadable', { code: 'BAD_JSON' }); } }
        if (!_obj(obj)) return _V('unreadable', { code: 'BAD_JSON' });
        var snap = obj.format === 'wts-run-snapshot' ? obj : (_obj(obj.runSnapshot) ? obj.runSnapshot : null);
        if (!snap) return _V('no-snapshot');
        var ck = check(snap), changes = (snap === obj) ? [] : _jsonDiff(obj, snap);
        return _V(ck.ok && !changes.length ? 'unchanged' : 'changed', { hashMismatch: ck.bad, changes: changes.slice(0, CAP.changes), nChanges: changes.length, run: snap.hashes && snap.hashes.run });
    }
    // the results JSON export with the device option wtspref_report_runsnap_json: adds runSnapshot (host patch v51-tpl)
    function jsonPref() { return _lsGet(PREF_JSON) === '1' || _lsGet(PREF_JSON) === 'true'; }
    function withJson(data, route) {
        if (!jsonPref() || !_obj(data)) return data;
        var s = fromPage({ route: route });
        if (!s || s.ok === false) return data;
        journal(s, 'JSON');
        var o = {}; Object.keys(data).forEach(function (k) { o[k] = data[k]; });
        o.runSnapshot = s;
        return o;
    }

    // ── auto-report on wts:job-done (C51-6) ──────────────────────────────────────────────────────────────────────────────────────────────
    function pref() {
        var o = null;
        try { o = JSON.parse(_lsGet(PREF_AUTO) || 'null'); } catch (e) { o = null; }
        if (!_obj(o)) o = {};
        var on = {};
        if (_obj(o.on)) ['welldyn', 'wellperf', 'buildup', 'prism'].forEach(function (k) { if (o.on[k] === true) on[k] = true; });
        var kinds = { wellperf: ['study', 'screen', 'wells'] };
        if (_obj(o.kinds) && Array.isArray(o.kinds.wellperf)) kinds.wellperf = o.kinds.wellperf.filter(function (k) { return ['job', 'study', 'screen', 'wells'].indexOf(k) !== -1; });
        return { v: 1, on: on, kinds: kinds, mode: o.mode === 'download' ? 'download' : 'keep', format: o.format === 'pdf' ? 'pdf' : 'xlsx', template: typeof o.template === 'string' && /^[a-z0-9_-]{1,41}$/i.test(o.template) ? o.template : null };
    }
    function setPref(p) {
        var cur = pref(), n = _obj(p) ? p : {};
        var o = { v: 1, on: _obj(n.on) ? n.on : cur.on, kinds: _obj(n.kinds) ? n.kinds : cur.kinds, mode: n.mode || cur.mode, format: n.format || cur.format, template: _own(n, 'template') ? n.template : cur.template };
        _lsSet(PREF_AUTO, JSON.stringify(o));
        return pref();
    }
    function _ios() { try { return !!(typeof document !== 'undefined' && document.documentElement && document.documentElement.classList && document.documentElement.classList.contains('ios-app')); } catch (e) { return false; } }
    function _byId(id) { try { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; } catch (e) { return null; } }
    function _prismModel() {
        if (typeof G.PRiSM_reportModel === 'function') { try { var m = G.PRiSM_reportModel(); if (_obj(m)) { if (!m.format) m.format = 'prism'; return m; } } catch (e) { /* fall through */ } }
        // lane 5.1/L1 owns PRiSM_reportModel; until it lands: the 36 report data + results + the active mode-extension (DFIT) report blocks
        var d = null, r = null, ext = [];
        try { d = typeof G.PRiSM_reportData === 'function' ? G.PRiSM_reportData() : null; } catch (e) { d = null; }
        try { r = typeof G.PRiSM_reportResults === 'function' ? G.PRiSM_reportResults() : null; } catch (e) { r = null; }
        try { ext = G.WTS_report && typeof G.WTS_report.sections === 'function' ? (G.WTS_report.sections({ type: 'prismExtra' }) || []) : []; } catch (e) { ext = []; }
        var st = G.PRiSM_state, dfit = null;
        try { dfit = st && st._dfitRun && st._dfitRun.report ? _clone(st._dfitRun.report) : null; } catch (e) { dfit = null; }   // the DFIT report model of the last run (57)
        if (!d && !r && !ext.length && !dfit) return null;
        var m = { format: 'prism', title: 'PRiSM Well Test Analysis', data: _clone(d), results: _clone(r), extra: _clone(ext) };
        if (dfit) m.dfit = dfit;
        return m;
    }
    function _storedModel(route) {
        var RM = _built(G.WTS_reportModel), s = null;
        try { s = RM && typeof RM.stored === 'function' ? RM.stored(route) : null; } catch (e) { s = null; }
        if (!_obj(s)) { var S = _built(G.WTS_store); try { s = S && typeof S.getSync === 'function' ? S.getSync('snap/' + route) : null; } catch (e) { s = null; } }
        if (!_obj(s)) { try { var all = JSON.parse(_lsGet('wts_report_snapshots') || '{}'); s = all && all[route]; } catch (e) { s = null; } }
        if (!_obj(s) || !Array.isArray(s.results)) return null;
        return { title: s.title, subtitle: s.subtitle, client: [], inputs: _clone(s.inputs) || [], results: _clone(s.results) || [], ctx: s.ctx };
    }
    var _last = null;
    function _banner(root) {
        if (!root || typeof document === 'undefined') return null;
        var old = _byId('wts_autorep'); if (old && old.parentNode) old.parentNode.removeChild(old);   // a new event replaces the banner
        var d = document.createElement('div');
        d.id = 'wts_autorep'; d.className = 'rp-skip'; d.setAttribute('data-rp-nosnap', ''); d.setAttribute('role', 'status');
        d.style.cssText = 'margin:0 0 10px;padding:8px 10px;border:1px solid var(--border);border-radius:6px;background:var(--bg2);display:flex;flex-wrap:wrap;gap:8px;align-items:center';
        d.innerHTML = '<span>&#10003; Report ready' + (_last && _last.label ? ' — ' + _esc(_last.label) : '') + '</span>' +
            '<button type="button" class="btn btn-secondary" data-ar="xlsx">Download workbook</button>' +
            (_last && _last.route !== 'prism' ? '<button type="button" class="btn btn-secondary" data-ar="pdf">Download PDF</button>' : '') +
            '<button type="button" class="btn btn-secondary" data-ar="dismiss">Dismiss</button>';
        d.addEventListener('click', function (ev) {
            var b = ev.target && ev.target.closest ? ev.target.closest('[data-ar]') : null;
            if (!b) return;
            var a = b.getAttribute('data-ar');
            if (a === 'dismiss') { if (d.parentNode) d.parentNode.removeChild(d); return; }
            if (a === 'pdf') { if (typeof G.exportPagePDF === 'function') G.exportPagePDF(); return; }
            if (a === 'xlsx') download();
        });
        if (root.firstChild) root.insertBefore(d, root.firstChild); else root.appendChild(d);
        return d;
    }
    // the workbook of the last auto-report (WTS_xlsx, lane 5.1/L1); false when the writer is not available
    function download() {
        var X = _built(G.WTS_xlsx), L = _last;
        if (!L || !X || typeof X.build !== 'function' || typeof X.fromReportModel !== 'function') return _resolved(false);
        var r = null;
        try { r = X.build(X.fromReportModel(L.model, { charts: 'native' }), { now: L.snap.at, snapshot: L.snap }); } catch (e) { r = null; }
        if (!r || r.ok === false || !r.bytes) return _resolved(false);
        journal(L.snap, '.xlsx');
        var name = (String(L.model.title || L.route).replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'report') + '_' + String(L.snap.at).slice(0, 10) + '.xlsx';
        var mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
        try {
            var blob = new G.Blob([r.bytes], { type: mime });
            if (typeof saveBlobWithDialog === 'function') return _resolved(saveBlobWithDialog(blob, name, [{ description: 'Spreadsheet', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }]));
        } catch (e) { /* the banner stays */ }
        return _resolved(false);
    }
    function handle(detail) {
        var d = _obj(detail) ? detail : {};
        var route = String(d.route || ''), kind = d.kind == null ? 'job' : String(d.kind);
        var p = pref();
        if (!p.on[route]) return null;
        if (route === 'wellperf' && p.kinds.wellperf.indexOf(kind) === -1) return null;
        var rootId = ROOTS[route], root = rootId ? _byId(rootId) : null, model = null, cm = null;
        if (route === 'prism') { model = _prismModel(); cm = model; }
        else if (root) {
            if (typeof G.WTS_snapshotNow === 'function') { try { G.WTS_snapshotNow(); } catch (e) { /* ignore */ } }
            var RM = _built(G.WTS_reportModel), R = G.WTS_report;
            try { model = RM && typeof RM.page === 'function' ? RM.page({ route: route, charts: true, units: true, series: true }) : null; } catch (e) { model = null; }
            if (!_obj(model) || model.ok === false) { try { model = R && typeof R.pageModel === 'function' ? R.pageModel() : null; } catch (e) { model = null; } }
            try { cm = R && typeof R.canonicalModel === 'function' ? R.canonicalModel() : null; } catch (e) { cm = null; }
        } else model = _storedModel(route);
        if (!_obj(model)) return null;
        var T = G.WTS_reportTpl, tplObj = null;
        if (p.template && T && typeof T.resolve === 'function') tplObj = T.resolve(p.template);
        var blocks = tplObj && T && typeof T.blocksFor === 'function' ? T.blocksFor(tplObj, route) : null;
        if (blocks && typeof T.applyToModel === 'function') { model = T.applyToModel(model, blocks); if (cm) cm = T.applyToModel(cm, blocks); }
        var snap = build(model, { route: route, canonModel: cm || model, refs: d.refs, template: tplObj ? { id: tplObj.id, v: tplObj.v } : null, grid: { v: 1, charts: (tplObj && tplObj.charts) || 'native', blocks: blocks } });
        if (!snap || snap.ok === false) return null;
        _last = { route: route, kind: kind, label: _str(d.label, 80), model: model, snap: snap, at: snap.at };
        var kp = keep(snap);
        var shownOn = (route === 'prism') ? _byId('prism_tabs') : root;
        if (shownOn) _banner(route === 'prism' ? (shownOn.parentNode || shownOn) : shownOn);
        if (p.mode === 'download' && !_ios()) {
            if (p.format === 'pdf' && route !== 'prism' && root && typeof G.exportPagePDF === 'function') { try { G.exportPagePDF(); } catch (e) { /* the banner stays */ } }
            else download();
        }
        return { snap: snap, kept: kp };
    }
    function _onJobDone(ev) { try { handle(ev && ev.detail); } catch (e) { /* never breaks the emitter */ } }

    // ── wiring (idempotent): project module, clearing listeners, the job-done listener ─────────────────────────────────────────────────
    function _wire() {
        if (G.__wtsRunSnapWired) return;
        G.__wtsRunSnapWired = true;
        try { if (G.WTS_project && typeof G.WTS_project.registerModule === 'function') G.WTS_project.registerModule('runs', { read: _projRead, write: _projWrite }); } catch (e) { /* ignore */ }
        if (typeof document === 'undefined' || typeof document.addEventListener !== 'function') return;
        document.addEventListener('wts:project-new', function () { clear({}); });
        // a project opened without a runs module must not inherit this device's snapshots (well ids repeat across projects); a well switch
        // (source 'well') and a kept module (H3) leave them
        document.addEventListener('wts:project-loaded', function (ev) {
            var d = (ev && ev.detail) || {};
            if (d.source === 'well') return;
            if (Array.isArray(d.loaded) && d.loaded.indexOf('runs') !== -1) return;
            if (Array.isArray(d.keep) && d.keep.indexOf('runs') !== -1) return;
            clear({});
        });
        document.addEventListener('wts:well-changed', function (ev) {
            var L = ev && ev.detail && ev.detail.list;
            if (!Array.isArray(L)) return;                       // a missing list never reads as "every well gone"
            var live = L.map(function (w) { return String(w && w.id != null ? w.id : w); });
            Object.keys(_knownWells).concat(_wellIds()).forEach(function (w) {
                if (w === 'none' || live.indexOf(w) !== -1) return;
                if (_index(w).length) clear({ wellId: w });
            });
        });
        document.addEventListener('wts:job-done', _onJobDone);
    }
    // seed the known wells from the store mirror (index keys) when it is already loaded
    function _seed() {
        var S = _store();
        if (!S || typeof S.list !== 'function') return;
        try { S.list('run/index.').then(function (L) { (L || []).forEach(function (e) { var m = /^run\/index\.(.+)$/.exec(e && e.key || ''); if (m) _knownWells[m[1]] = 1; }); }, function () {}); } catch (e) { /* ignore */ }
    }

    var ns = {
        VERSION: VERSION, NOTE: NOTE, CAP: CAP, PREF_AUTO: PREF_AUTO, PREF_JSON: PREF_JSON,
        sha256: sha256, canon: canon, build: build, check: check, keep: keep, list: list, get: get, clear: clear,
        verifyWorkbook: verifyWorkbook, verifyJson: verifyJson, verifyText: verifyText,
        fromPage: fromPage, fromJob: fromJob, section: section, sheetRows: sheetRows, jsonChunks: jsonChunks, journal: journal, modelOf: modelOf,
        withJson: withJson, jsonPref: jsonPref,
        project: { read: _projRead, write: _projWrite },
        autoreport: { pref: pref, setPref: setPref, handle: handle, download: download, last: function () { return _last; } }
    };
    G.WTS_runSnap = ns;
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_runSnap'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
    _wire();
    _seed();
})();
