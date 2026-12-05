// prism-build/49-calc-testlog.js — release 5.0 WAVE-0 STUB of the Test Data Sheet page (docs/V5-PLAN.md §3.1, §4.1; route testlog,
// ids tl_*; fixture _v5-l1-shapes.js ROUTE). Lane L1 replaces this file. The registry entry is final (key, title, group, icon); the page
// says it is not built yet. Group 'Well Test & Flowlines' (7 of 8 rows with this row), placed after 'wts' by the host __NAV_ORDER.
// No timers, polling or function wrapping.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    if (G.WTS_calcRegistry.testlog && !G.WTS_calcRegistry.testlog.NOT_BUILT) return;
    function render(body) {
        if (!body) return;
        body.innerHTML = '<div id="tl_root"><div class="card"><div class="card-title">Test Data Sheet</div>' +
            '<div class="info-bar">This page is being built for release 5.0: hourly readings, flow periods, stabilised rates and data checks.</div>' +
            '<div><b>Notes</b> Not built yet: nothing is calculated or stored on this page.</div>' +
            '</div></div>';
        if (typeof G.calcTestLog === 'function') G.calcTestLog();
    }
    G.calcTestLog = G.calcTestLog || function () { G.WTS_state = G.WTS_state || {}; G.WTS_state.testlog = { ok: false, code: 'NOT_BUILT', periods: [], findings: [], ts: null }; };
    G.WTS_calcRegistry.testlog = {
        key: 'testlog',
        title: 'Test Data Sheet',
        sub: 'Hourly readings, flow periods, stabilised rates and data checks',
        group: 'Well Test & Flowlines',
        icon: '&#9783;',
        NOT_BUILT: true,
        render: render
    };
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf('testlog page') === -1) G.__V5_STUBS.push('testlog page');
})();
