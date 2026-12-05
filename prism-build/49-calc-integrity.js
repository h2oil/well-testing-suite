// prism-build/49-calc-integrity.js — release 5.2 WAVE-0 STUB of the Well Integrity page (docs/V5X-PLAN.md §5.2.5; route integrity, ids ig_*;
// fixture tests/_v5x-52-shapes.js ROUTE / STORAGE). Lane 5.2/L1 replaces the page part of this file. The registry entry is final (key, title,
// navTitle, sub, group, icon); the page says it is not built yet. It is a hidden member of the host hub __NAV_HUBS.tubulars "Casing & Integrity"
// (members casing, integrity; the hub row takes the casing slot, so Well Test & Flowlines keeps 7 visible rows).
// FINAL at Wave 0 (5.2/L1 keeps it unchanged; fixture STORAGE.write, record §5.2.14 W0-C4): window.WTS_integrity_page.read() / .write(patch) —
// the ONE writer of the 5.2 sub-keys of wts_wellperf_model.integrity: read the stored integrity record, replace only the named 5.2 sub-keys,
// keep every other key (the 5.0 annuli / scp / fgSource and v52), refuse with INTEGRITY_TOO_BIG (nothing written, no event) when the merged record
// is above the 24 kB cap, else WTS_wp_model.write({integrity}) (which fires wts:wellperf-model-changed), then dispatch document
// 'wts:integrity-changed' {keys}. Lanes 5.2/L2 and 5.2/L3 call it at call time; the 5.0 Well Performance card keeps its own
// read-clone-write of the whole record, which preserves the 5.2 sub-keys.
// window.WTS_integrity_ext is merge-created (the two extension files sort before this one). No timers, polling or function wrapping.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var SUB_KEYS = ['df', 'ratings', 'fluids', 'packer', 'loads', 'steps', 'apb', 'annT'];

    // ── FINAL: the integrity sub-key writer (contract STORAGE.write) ─────────────────────────────────────────────────────────────────
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function read() {
        var M = G.WTS_wp_model; var m = null;
        try { m = M && typeof M.read === 'function' ? M.read() : null; } catch (e) { m = null; }
        return m && _isObj(m.integrity) ? _clone(m.integrity) : null;
    }
    function write(patch) {
        var Mm = G.WTS_wp_model;
        if (!Mm || typeof Mm.write !== 'function') return { ok: false, code: 'MISSING_ENGINE', errors: ['the well model is not loaded'], warnings: [], keys: [] };
        if (!_isObj(patch)) return { ok: false, code: 'NO_KEYS', errors: ['nothing to write'], warnings: [], keys: [] };
        var keys = Object.keys(patch).filter(function (k) { return SUB_KEYS.indexOf(k) !== -1; });
        if (!keys.length) return { ok: false, code: 'NO_KEYS', errors: ['nothing to write (5.2 integrity sub-keys: ' + SUB_KEYS.join(', ') + ')'], warnings: [], keys: [] };
        var R = read() || { v: 1 };
        keys.forEach(function (k) { if (patch[k] === undefined || patch[k] === null) delete R[k]; else R[k] = _clone(patch[k]); });
        R.v52 = 1;
        // over the 24 kB cap WTS_wp_model.write would answer ok and DROP the whole integrity key (5.0 annuli and SCP log included):
        // refuse here instead — nothing is written and no event fires
        var IV = G.WTS_wp_integrity, cap = (IV && IV.CAP_BYTES > 0) ? IV.CAP_BYTES : 24576, bytes = JSON.stringify(R).length;
        if (IV && typeof IV.validateRec === 'function') { try { var vr = IV.validateRec(R); if (vr && vr.ok === false && vr.code !== 'NOT_BUILT') bytes = Math.max(bytes, cap + 1); else if (vr && vr.bytes > 0) bytes = vr.bytes; } catch (e) { /* the size rule below still applies */ } }
        if (bytes > cap) return { ok: false, code: 'INTEGRITY_TOO_BIG', errors: ['integrity: ' + Math.round(bytes / 1024) + ' kB is above the 24 kB limit — nothing was written'], warnings: [], keys: keys, bytes: bytes };
        var r = Mm.write({ integrity: R });
        if (r && r.ok && typeof document !== 'undefined' && document && typeof document.dispatchEvent === 'function') {
            var ev = null, detail = { keys: keys.slice() };
            try {
                if (typeof CustomEvent === 'function') ev = new CustomEvent('wts:integrity-changed', { detail: detail });
                else if (document.createEvent) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent('wts:integrity-changed', false, false, detail); }
            } catch (e) { ev = null; }
            if (ev) { try { document.dispatchEvent(ev); } catch (e) { /* a listener's error never breaks the write */ } }
        }
        return Object.assign({}, r || {}, { keys: keys });
    }
    G.WTS_integrity_page = G.WTS_integrity_page || {};
    G.WTS_integrity_page.read = read;
    G.WTS_integrity_page.write = write;
    G.WTS_integrity_page.SUB_KEYS = SUB_KEYS.slice();
    G.WTS_integrity_ext = G.WTS_integrity_ext || {};   // merge, never replace (the extension files load first)

    // ── STUB: the page (lane 5.2/L1 replaces from here) ──────────────────────────────────────────────────────────────────────────────
    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    if (G.WTS_calcRegistry.integrity && !G.WTS_calcRegistry.integrity.NOT_BUILT) return;
    function render(body) {
        if (!body) return;
        body.innerHTML = '<div id="ig_root"><div class="card"><div class="card-title">Well Integrity</div>' +
            '<div class="info-bar">This page is being built for release 5.2: pipe ratings and load cases, test-string movement and packer forces, ' +
            'annulus temperatures and annulus pressure build-up, checked against the annulus pressure limits.</div>' +
            '<div><b>Notes</b> Screening — not a design certification. The casing and tubing sizes stay on the Casing &amp; Tubing tab of this group.</div>' +
            '</div></div>';
        if (typeof G.calcIntegrity === 'function') G.calcIntegrity();
    }
    G.calcIntegrity = G.calcIntegrity || function () {
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.integrity = { ok: false, code: 'NOT_BUILT', governing: [], apb: { worst: null }, ts: null };
    };
    G.WTS_calcRegistry.integrity = {
        key: 'integrity',
        title: 'Well Integrity',
        navTitle: 'Integrity',
        sub: 'Casing and tubing load cases, test-string forces and annulus pressure build-up (screening)',
        group: 'Well Test & Flowlines',
        icon: '&#9636;',
        NOT_BUILT: true,
        render: render
    };
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf('integrity page') === -1) G.__V5_STUBS.push('integrity page');
})();
