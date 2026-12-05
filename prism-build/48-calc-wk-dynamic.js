// prism-build/48-calc-wk-dynamic.js — release 5.3 WAVE-0 STUB (docs/V5X-PLAN.md §5.3.5 WTS_wk_dynamic, §5.3.7 lane 5.3/L2; fixture tests/_v5x-53-shapes.js).
// Lane 5.3/L2 replaces this file: the steady dynamic kill (kill-fluid-only criterion R-DK1, pump pressure and pump curve R-DK2, gauge
// pressures and the hand-off from the worst-case discharge R-DK3) on WTS_hydraulics.
// helper module: does not add a page to window.WTS_calcRegistry (Round 9; the card lives on the Well Kill & Bullhead page).
// Until the lane lands every function answers {ok:false, code:'NOT_BUILT'} and 'WTS_wk_dynamic' is listed in window.__V5_STUBS. The stub queues
// nothing in the methods register. No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wk_dynamic';
    function NB(fn) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_wk_dynamic.' + fn + ' is not built yet (5.3 lane 5.3/L2)'], warnings: [], verified: false }; }
    if (G.WTS_wk_dynamic && !G.WTS_wk_dynamic.NOT_BUILT) return;   // the lane's build is already loaded
    G.WTS_wk_dynamic = {
        NOT_BUILT: true,
        compute: function () { return NB('compute'); },
        fromWcd: function () { return NB('fromWcd'); }
    };
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
