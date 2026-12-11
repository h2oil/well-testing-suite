// prism-build/49-calc-wp-planui.js — release 5.4 WAVE-0 STUB (docs/V5X-PLAN.md section 5.4 §3.3 WTS_wellperf_ext.plan, §7 / §8 lane 5.4/L2).
// Lane 5.4/L2 replaces this file: the "Well path plan" card on Well Performance step ③ (stepHtml(3), resHtml, render, act, change, input,
// marks, csv, notes, reset, resize; control ids wpv_pl_* — the page hands only wpv_* controls to an extension's change() / input(), and wpl_*
// is the lab-match prefix (§15 Wave-0 correction); model scalars wp_pl_*).
// helper module: does not add a page to window.WTS_calcRegistry (Round 9; merges into WTS_wellperf_ext, never replaces it).
// The stub is INERT so the Well Performance page, its report, its autosave and its identity tests are unchanged: stepHtml / resHtml return
// null (the page drops null), marks / csv / notes return [], act / change / input return false, render / reset / resize do nothing;
// 'WTS_wellperf_ext.plan' is listed in window.__V5_STUBS. No timers, polling or function wrapping.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wellperf_ext.plan';
    var X = G.WTS_wellperf_ext = G.WTS_wellperf_ext || {};   // merge, never replace
    if (X.plan && !X.plan.NOT_BUILT) return;
    X.plan = {
        NOT_BUILT: true,
        stepHtml: function () { return null; },
        resHtml: function () { return null; },
        render: function () {},
        act: function () { return false; },
        change: function () { return false; },
        input: function () { return false; },
        marks: function () { return []; },
        csv: function () { return []; },
        notes: function () { return []; },
        reset: function () {},
        resize: function () {}
    };
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
