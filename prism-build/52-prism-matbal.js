// prism-build/52-prism-matbal.js — release 5.0 WAVE-0 STUB (docs/V5-PLAN.md §3.3, fixture _v5-l3-shapes.js). Lane L3 replaces this file.
// Round 8 (concat-round8.js FILES, Wave 0). Until the lane lands, every function returns {ok:false, code:'NOT_BUILT'} (a Promise of it for the asynchronous
// ones) and the namespace name is listed in window.__V5_STUBS (the smoke test warns; the release gate needs the list empty).
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    function NB(name) { return { ok: false, code: 'NOT_BUILT', errors: ['PRiSM_matbal' + (name ? '.' + name : '') + ' is not built yet (5.0 lane L3)'], warnings: [] }; }
    if (G.PRiSM_matbal && !G.PRiSM_matbal.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true };
    ns.oil = function () { return NB('oil'); };
    ns.gas = function () { return NB('gas'); };
    ns.aquifer = function () { return NB('aquifer'); };
    G.PRiSM_matbal = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf('PRiSM_matbal') === -1) G.__V5_STUBS.push('PRiSM_matbal');
})();
