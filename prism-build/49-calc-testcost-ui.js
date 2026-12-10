// prism-build/49-calc-testcost-ui.js — release 5.5 WAVE-0 STUB (docs/V5X-PLAN.md §5.5-6 lane 5.5/L1 (card); fixture tests/_v5x-55-shapes.js).
// Lane 5.5/L1 replaces this file: the "Programme & cost" card (ids tc_*, root #tc_root, data-no-persist) mounted as step ⑦ of the
// Test Data Sheet (testlog) and from the PRiSM test design tool ("Cost this programme").
// helper module: does not add a page to window.WTS_calcRegistry (Round 9, discovered by concat-round9.js; no sidebar row, no route).
// Until the lane lands every function answers {ok:false, code:'NOT_BUILT'} and 'WTS_testcostUi' is listed in window.__V5_STUBS (the smoke test
// warns; the 5.5 release gate needs the list empty — tests/int-v5.test.js IV1 is red on the Wave-0 branch by design). mount() touches nothing and
// fromPlan() writes nothing; the stub defines no window.calc* function.
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_testcostUi';
    function NB(fn) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_testcostUi.' + fn + ' is not built yet (5.5 lane 5.5/L1)'], warnings: [], verified: false }; }
    if (G.WTS_testcostUi && !G.WTS_testcostUi.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true, VERSION: '0.0.0-stub' };
    ns.mount = function () { return NB('mount'); };
    ns.fromPlan = function () { return NB('fromPlan'); };
    G.WTS_testcostUi = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
