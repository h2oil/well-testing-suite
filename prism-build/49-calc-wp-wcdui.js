// prism-build/49-calc-wp-wcdui.js — release 5.3 WAVE-0 STUB (docs/V5X-PLAN.md §5.3.5 WTS_wellperf_ext.wcd, §5.3.7 lane 5.3/L2).
// Lane 5.3/L2 replaces this file: the worst-case discharge part of the Well Performance page (inputs on step ⑤ System, result box in the
// report block once a run exists; controls prefixed wpv_wcd_ — see the fixture STORAGE and the §5.3.15 Wave-0 record).
// helper module: does not add a page to window.WTS_calcRegistry (Round 9; merges into WTS_wellperf_ext, never replaces it).
// The stub is INERT so the Well Performance page, its report and its identity tests are unchanged: stepHtml / resHtml / studies return null,
// notes / csv return [], act / change return false; 'WTS_wellperf_ext.wcd' is listed in window.__V5_STUBS. No timers, polling or function wrapping.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wellperf_ext.wcd';
    var X = G.WTS_wellperf_ext = G.WTS_wellperf_ext || {};   // merge, never replace
    if (X.wcd && !X.wcd.NOT_BUILT) return;
    X.wcd = {
        NOT_BUILT: true,
        stepHtml: function () { return null; },
        resHtml: function () { return null; },
        act: function () { return false; },
        change: function () { return false; },
        studies: function () { return null; },
        csv: function () { return []; },
        notes: function () { return []; },
        reset: function () {}
    };
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
