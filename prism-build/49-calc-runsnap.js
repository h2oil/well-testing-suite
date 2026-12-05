// prism-build/49-calc-runsnap.js — release 5.1 WAVE-0 STUB (docs/V5X-PLAN.md §5.1-3 C51-5 / C51-6, fixture tests/_v5x-51-shapes.js). Lane 5.1/L2 replaces this file.
// run snapshot (hashes, store, project module runs), Verify of workbooks / JSON, wts:job-done auto-report listener; the stub registers no module and no listener.
// Round 9 (discovered by concat-round9.js; no page, no registry entry). Until the lane lands, every function returns {ok:false, code:'NOT_BUILT'}
// (a Promise of it for the asynchronous ones) and the namespace name is listed in window.__V5_STUBS (the smoke test warns; the 5.1 release gate
// needs the list empty — tests/int-v5.test.js IV1 is red on the Wave-0 branch by design until both 5.1 lanes have merged).
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    function NB(name) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_runSnap' + (name ? '.' + name : '') + ' is not built yet (5.1 lane 5.1/L2)'], warnings: [] }; }
    if (G.WTS_runSnap && !G.WTS_runSnap.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true };
    ns.sha256 = function () { return NB('sha256'); };
    ns.build = function () { return NB('build'); };
    ns.check = function () { return NB('check'); };
    ns.list = function () { return NB('list'); };
    ns.clear = function () { return NB('clear'); };
    ns.verifyJson = function () { return NB('verifyJson'); };
    ns.keep = function () { return Promise.resolve(NB('keep')); };   // asynchronous in the contract
    ns.verifyWorkbook = function () { return Promise.resolve(NB('verifyWorkbook')); };   // asynchronous in the contract
    G.WTS_runSnap = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf('WTS_runSnap') === -1) G.__V5_STUBS.push('WTS_runSnap');
})();
