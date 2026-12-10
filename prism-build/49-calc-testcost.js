// prism-build/49-calc-testcost.js — release 5.5 WAVE-0 STUB (docs/V5X-PLAN.md §5.5-3 C55-1 WTS_testcost, §5.5-6 lane 5.5/L1; fixture tests/_v5x-55-shapes.js).
// Lane 5.5/L1 replaces this file: the pure time & cost engine (R-TC-COST / TRI / DRAW / PCT / PAIR / PLAN / ACT), the
// testcost.* methods-register entries and the thin API wrapper window.WTS_testcost_compute(input).
// helper module: does not add a page to window.WTS_calcRegistry (Round 9, discovered by concat-round9.js; no sidebar row, no route).
// Until the lane lands every function answers {ok:false, code:'NOT_BUILT'} and 'WTS_testcost' is listed in window.__V5_STUBS (the smoke test
// warns; the 5.5 release gate needs the list empty — tests/int-v5.test.js IV1 is red on the Wave-0 branch by design). The stub queues nothing in the methods register and
// defines no window.WTS_testcost_compute.
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_testcost';
    function NB(fn) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_testcost.' + fn + ' is not built yet (5.5 lane 5.5/L1)'], warnings: [], verified: false }; }
    if (G.WTS_testcost && !G.WTS_testcost.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true, VERSION: '0.0.0-stub', METHODS: [] };
    ns.estimate = function () { return NB('estimate'); };
    ns.compare = function () { return NB('compare'); };
    ns.fromPlan = function () { return NB('fromPlan'); };
    ns.actualsFrom = function () { return NB('actualsFrom'); };
    ns.rules = function () { return NB('rules'); };
    ns.tri = function () { return NB('tri'); };
    ns.triCdf = function () { return NB('triCdf'); };
    ns.pct = function () { return NB('pct'); };
    G.WTS_testcost = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
