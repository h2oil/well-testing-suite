// prism-build/49-calc-wp-integ-tsf.js — release 5.2 WAVE-0 STUB (docs/V5X-PLAN.md §5.2.4, §5.2.8 lane 5.2/L2; fixture tests/_v5x-52-shapes.js).
// Lane 5.2/L2 replaces this file: test-string movement and packer forces (stringForces), the step importer (steps.fromTestlog) and the
// annulus temperatures (annulusTemps).
// helper module: does not add a page to window.WTS_calcRegistry (Round 9, discovered by concat-round9.js).
// LOAD ORDER: sorts BEFORE the 5.0 49-calc-wp-integrity.js — merges into G.WTS_wp_integrity and never sets NOT_BUILT on the namespace.
// Until the lane lands every function answers {ok:false, code:'NOT_BUILT'} and carries fn.NOT_BUILT = true; 'WTS_wp_integrity:tsf' is listed
// in window.__V5_STUBS. No timers, polling or function wrapping; nothing runs at load except the namespace merge.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wp_integrity:tsf';
    function NB(fn) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_wp_integrity.' + fn + ' is not built yet (5.2 lane 5.2/L2)'], warnings: [], verified: false }; }
    var NS = G.WTS_wp_integrity = G.WTS_wp_integrity || {};   // merge, never replace; never NOT_BUILT on the namespace
    if (typeof NS.stringForces === 'function' && !NS.stringForces.NOT_BUILT) return;
    var sf = function () { return NB('stringForces'); }; sf.NOT_BUILT = true; NS.stringForces = sf;
    var at = function () { return NB('annulusTemps'); }; at.NOT_BUILT = true; NS.annulusTemps = at;
    var ft = function () { return NB('steps.fromTestlog'); }; ft.NOT_BUILT = true;
    NS.steps = { NOT_BUILT: true, fromTestlog: ft };
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
