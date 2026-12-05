// prism-build/49-calc-wp-integ-apb.js — release 5.2 WAVE-0 STUB (docs/V5X-PLAN.md §5.2.4, §5.2.8 lane 5.2/L3; fixture tests/_v5x-52-shapes.js).
// Lane 5.2/L3 replaces this file: annulus pressure build-up (apb) with ballooning, gas cap, bleed / top-up chain, checked against the 5.0 MAASP.
// helper module: does not add a page to window.WTS_calcRegistry (Round 9, discovered by concat-round9.js).
// LOAD ORDER: sorts BEFORE the 5.0 49-calc-wp-integrity.js — merges into G.WTS_wp_integrity and never sets NOT_BUILT on the namespace.
// Until the lane lands apb() answers {ok:false, code:'NOT_BUILT'} and carries fn.NOT_BUILT = true; 'WTS_wp_integrity:apb' is listed in
// window.__V5_STUBS. No timers, polling or function wrapping; nothing runs at load except the namespace merge.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wp_integrity:apb';
    var NS = G.WTS_wp_integrity = G.WTS_wp_integrity || {};   // merge, never replace; never NOT_BUILT on the namespace
    if (typeof NS.apb === 'function' && !NS.apb.NOT_BUILT) return;
    var f = function () { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_wp_integrity.apb is not built yet (5.2 lane 5.2/L3)'], warnings: [], verified: false }; };
    f.NOT_BUILT = true;
    NS.apb = f;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
