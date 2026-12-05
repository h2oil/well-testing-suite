// prism-build/49-calc-xlsx.js — release 5.1 WAVE-0 STUB (docs/V5X-PLAN.md §5.1-3 C51-2, fixture tests/_v5x-51-shapes.js). Lane 5.1/L1 replaces this file.
// .xlsx workbook writer with native chart parts (ISO/IEC 29500 subset), reader for Verify.
// Round 9 (discovered by concat-round9.js; no page, no registry entry). Until the lane lands, every function returns {ok:false, code:'NOT_BUILT'}
// (a Promise of it for the asynchronous ones) and the namespace name is listed in window.__V5_STUBS (the smoke test warns; the 5.1 release gate
// needs the list empty — tests/int-v5.test.js IV1 is red on the Wave-0 branch by design until both 5.1 lanes have merged).
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    function NB(name) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_xlsx' + (name ? '.' + name : '') + ' is not built yet (5.1 lane 5.1/L1)'], warnings: [] }; }
    if (G.WTS_xlsx && !G.WTS_xlsx.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true };
    ns.build = function () { return NB('build'); };
    ns.fromReportModel = function () { return NB('fromReportModel'); };
    ns.grid = function () { return NB('grid'); };
    ns.exportPage = function () { return NB('exportPage'); };
    ns.exportJob = function () { return NB('exportJob'); };
    ns.read = function () { return Promise.resolve(NB('read')); };   // asynchronous in the contract
    G.WTS_xlsx = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf('WTS_xlsx') === -1) G.__V5_STUBS.push('WTS_xlsx');
})();
