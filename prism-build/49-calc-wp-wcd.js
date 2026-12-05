// prism-build/49-calc-wp-wcd.js — release 5.3 WAVE-0 STUB (docs/V5X-PLAN.md §5.3.5 WTS_wp_wcd, §5.3.7 lane 5.3/L2; fixture tests/_v5x-53-shapes.js).
// Lane 5.3/L2 replaces this file: the worst-case discharge engine (model transform R-W1…W6 on a clone of the well model, sonic exit R-EXIT,
// Monte Carlo R-MC on PRiSM_rng, percentiles R-PCT, weighted rate R-WT) driving WTS_wp_system.solve.
// helper module: does not add a page to window.WTS_calcRegistry (Round 9; the page part is 49-calc-wp-wcdui.js on Well Performance).
// Until the lane lands every function answers {ok:false, code:'NOT_BUILT'} (job() too: it returns no Job) and 'WTS_wp_wcd' is listed in
// window.__V5_STUBS. No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wp_wcd';
    function NB(fn) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_wp_wcd.' + fn + ' is not built yet (5.3 lane 5.3/L2)'], warnings: [], verified: false }; }
    if (G.WTS_wp_wcd && !G.WTS_wp_wcd.NOT_BUILT) return;   // the lane's build is already loaded
    G.WTS_wp_wcd = {
        NOT_BUILT: true,
        model: function () { return NB('model'); },
        base: function () { return NB('base'); },
        job: function () { return NB('job'); },
        sample: function () { return NB('sample'); },
        pct: function () { return NB('pct'); }
    };
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
