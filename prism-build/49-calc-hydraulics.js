// prism-build/49-calc-hydraulics.js — release 5.3 WAVE-0 STUB (docs/V5X-PLAN.md §5.3.5 WTS_hydraulics, §5.3.6 lane 5.3/L1; fixture tests/_v5x-53-shapes.js).
// Lane 5.3/L1 replaces this file: drilling-fluid rheology from rotational-viscometer dial readings, pipe / annulus pressure loss, circulation
// (pump pressure, BHP, ECD, bottoms-up both ways) and surge / swab.
// helper module: does not add a page to window.WTS_calcRegistry (Round 9, discovered by concat-round9.js; a data module with no page).
// Until the lane lands every function answers {ok:false, code:'NOT_BUILT'} and 'WTS_hydraulics' is listed in window.__V5_STUBS (the smoke
// test warns; the 5.3 release gate needs the list empty — tests/int-v5.test.js IV1 is red on the Wave-0 branch by design). The stub queues
// nothing in the methods register. No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_hydraulics';
    function NB(fn) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_hydraulics.' + fn + ' is not built yet (5.3 lane 5.3/L1)'], warnings: [], verified: false }; }
    if (G.WTS_hydraulics && !G.WTS_hydraulics.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true, VERSION: '0.0.0-stub', METHODS: [] };
    ns.fitReadings = function () { return NB('fitReadings'); };
    ns.rheo = function () { return NB('rheo'); };
    ns.pipe = function () { return NB('pipe'); };
    ns.annulus = function () { return NB('annulus'); };
    ns.circulate = function () { return NB('circulate'); };
    ns.surgeSwab = function () { return NB('surgeSwab'); };
    G.WTS_hydraulics = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
