// prism-build/49-calc-batch-ui.js — release 5.5 WAVE-0 STUB (docs/V5X-PLAN.md §5.5-6 lane 5.5/L3 (card); fixture tests/_v5x-55-shapes.js).
// Lane 5.5/L3 replaces this file: the "Batch run from a case file" card on the wells page, added through
// window.WTS_wellsPageExt (29-multiwell renderPage, 5.5 Wave 0).
// helper module: does not add a page to window.WTS_calcRegistry (Round 9, discovered by concat-round9.js; no sidebar row, no route).
// Until the lane lands every function answers {ok:false, code:'NOT_BUILT'} and 'WTS_batchUi' is listed in window.__V5_STUBS (the smoke test
// warns; the 5.5 release gate needs the list empty — tests/int-v5.test.js IV1 is red on the Wave-0 branch by design). The stub pushes NOTHING into
// window.WTS_wellsPageExt, so the wells page is unchanged.
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_batchUi';
    function NB(fn) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_batchUi.' + fn + ' is not built yet (5.5 lane 5.5/L3)'], warnings: [], verified: false }; }
    if (G.WTS_batchUi && !G.WTS_batchUi.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true, VERSION: '0.0.0-stub' };
    ns.render = function () { return NB('render'); };
    G.WTS_batchUi = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
