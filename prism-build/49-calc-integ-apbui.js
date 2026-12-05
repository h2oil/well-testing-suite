// prism-build/49-calc-integ-apbui.js — release 5.2 WAVE-0 STUB (docs/V5X-PLAN.md §5.2.4 WTS_integrity_ext, §5.2.5 tab ⑤, lane 5.2/L3).
// Lane 5.2/L3 replaces this file: tab ⑤ "Annulus pressure" of the Well Integrity page as the page extension WTS_integrity_ext.apb.
// helper module: does not add a page to window.WTS_calcRegistry (Round 9). It sorts BEFORE the page file 49-calc-integrity.js, so
// WTS_integrity_ext is merge-created here (the page never replaces it). The stub says the tab is not built yet; 'WTS_integrity_ext.apb' is in
// window.__V5_STUBS. No timers, polling or function wrapping.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var X = G.WTS_integrity_ext = G.WTS_integrity_ext || {};   // merge, never replace
    if (X.apb && !X.apb.NOT_BUILT) return;
    X.apb = {
        NOT_BUILT: true,
        tabHtml: function (n) { return n === 5 ? '<div class="card"><div class="card-title">Annulus pressure</div><div class="info-bar">Annulus pressure build-up (heating, ballooning, gas cap, bleed / top-up) is being built for release 5.2.</div></div>' : null; },
        render: function () {}, act: function () { return false; }, change: function () { return false; },
        notes: function () { return []; }, csv: function () { return []; }, reset: function () {}
    };
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf('WTS_integrity_ext.apb') === -1) G.__V5_STUBS.push('WTS_integrity_ext.apb');
})();
