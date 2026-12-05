// prism-build/35-rta-tc.js — release 5.0 WAVE-0 STUB (docs/V5-PLAN.md §3.4, fixture _v5-l4-shapes.js). Lane L4 replaces this file.
// Round 8 (concat-round8.js FILES, Wave 0). Until the lane lands, every function returns {ok:false, code:'NOT_BUILT'} (a Promise of it for the asynchronous
// ones) and the namespace name is listed in window.__V5_STUBS (the smoke test warns; the release gate needs the list empty).
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    function NB(name) { return { ok: false, code: 'NOT_BUILT', errors: ['PRiSM_rtaTC' + (name ? '.' + name : '') + ' is not built yet (5.0 lane L4)'], warnings: [] }; }
    if (G.PRiSM_rtaTC && !G.PRiSM_rtaTC.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true };
    ns.stems = function () { return NB('stems'); };
    ns.match = function () { return NB('match'); };
    ns.qc = function () { return NB('qc'); };
    G.PRiSM_rtaTC = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf('PRiSM_rtaTC') === -1) G.__V5_STUBS.push('PRiSM_rtaTC');
})();
