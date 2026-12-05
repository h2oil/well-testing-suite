// prism-build/49-calc-wp-integ-loads.js — release 5.2 WAVE-0 STUB (docs/V5X-PLAN.md §5.2.4, §5.2.8 lane 5.2/L1; fixture tests/_v5x-52-shapes.js).
// Lane 5.2/L1 replaces this file: pipe ratings, SITHP source, dogleg bending, the seven load cases, the triaxial envelope.
// helper module: does not add a page to window.WTS_calcRegistry (Round 9, discovered by concat-round9.js).
// LOAD ORDER (§5.2.3 "File numbering"): this file sorts BEFORE the 5.0 49-calc-wp-integrity.js, so it MERGES into G.WTS_wp_integrity and never
// sets NOT_BUILT on the namespace itself (the 5.0 file starts a new object when the namespace carries NOT_BUILT, and WTS_wp_model.validate
// skips validateRec then). GRADES and validateRec are 5.0 names: the 5.0 file loads last and assigns them, so 5.2/L1 extends validateRec
// inside 49-calc-wp-integrity.js (record §5.2.14 W0-C3), not here. Until the lane lands every function below answers
// {ok:false, code:'NOT_BUILT'} and carries fn.NOT_BUILT = true; 'WTS_wp_integrity:loads' is listed in window.__V5_STUBS (the 5.2 release
// gate needs the list empty — tests/int-v5.test.js IV1 is red on the Wave-0 branch by design).
// No timers, polling or function wrapping; nothing runs at load except the namespace merge.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wp_integrity:loads';
    function NB(fn) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_wp_integrity.' + fn + ' is not built yet (5.2 lane 5.2/L1)'], warnings: [], verified: false }; }
    var NS = G.WTS_wp_integrity = G.WTS_wp_integrity || {};   // merge, never replace; never NOT_BUILT on the namespace
    if (typeof NS.loads === 'function' && !NS.loads.NOT_BUILT) return;   // the lane's build is already loaded
    ['ratings', 'sithp', 'bendingStress', 'loads', 'triaxial'].forEach(function (fn) {
        var f = function () { return NB(fn); };
        f.NOT_BUILT = true;
        NS[fn] = f;
    });
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
