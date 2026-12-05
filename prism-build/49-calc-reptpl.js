// prism-build/49-calc-reptpl.js — release 5.1 WAVE-0 STUB (docs/V5X-PLAN.md §5.1-3 C51-4, fixture tests/_v5x-51-shapes.js). Lane 5.1/L2 replaces this file.
// report templates v2 (blocks, page scope, page defaults, device library) and the built-in wellintegrity; the stub pushes nothing into RT_BUILTIN.
// Round 9 (discovered by concat-round9.js; no page, no registry entry). Until the lane lands, every function returns {ok:false, code:'NOT_BUILT'}
// (a Promise of it for the asynchronous ones) and the namespace name is listed in window.__V5_STUBS (the smoke test warns; the 5.1 release gate
// needs the list empty — tests/int-v5.test.js IV1 is red on the Wave-0 branch by design until both 5.1 lanes have merged).
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    function NB(name) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_reportTpl' + (name ? '.' + name : '') + ' is not built yet (5.1 lane 5.1/L2)'], warnings: [] }; }
    if (G.WTS_reportTpl && !G.WTS_reportTpl.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true };
    ns.sanitizeExtra = function () { return NB('sanitizeExtra'); };
    ns.sanitizePageDefault = function () { return NB('sanitizePageDefault'); };
    ns.applyBlocks = function () { return NB('applyBlocks'); };
    ns.pageTemplate = function () { return NB('pageTemplate'); };
    G.WTS_reportTpl = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf('WTS_reportTpl') === -1) G.__V5_STUBS.push('WTS_reportTpl');
})();
