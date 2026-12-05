// prism-build/49-calc-circ.js — release 5.3 WAVE-0 STUB (docs/V5X-PLAN.md §5.3.6 lane 5.3/L1; fixture tests/_v5x-53-shapes.js).
// Lane 5.3/L1 replaces this file: the "Circulation hydraulics" card (ids circ_*, root #circ_root) mounted on the host Bottoms Up page by
// WTS_circUi.mount(body) from the one-line host patch v53-host-patch.js B1, and window.calcCirc().
// helper module: does not add a page to window.WTS_calcRegistry (Round 9; the host route keeps renderBottomsUp).
// Until the lane lands mount() touches nothing and answers {ok:false, code:'NOT_BUILT'}; 'WTS_circUi' is listed in window.__V5_STUBS. The stub
// defines no window.calc* function. No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_circUi';
    if (G.WTS_circUi && !G.WTS_circUi.NOT_BUILT) return;   // the lane's build is already loaded
    G.WTS_circUi = {
        NOT_BUILT: true,
        mount: function () { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_circUi.mount is not built yet (5.3 lane 5.3/L1)'], warnings: [] }; }
    };
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
