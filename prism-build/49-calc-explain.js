// prism-build/49-calc-explain.js — release 5.5 WAVE-0 STUB (docs/V5X-PLAN.md §5.5-3 C55-5 WTS_explain, §5.5-6 lane 5.5/L3; fixture tests/_v5x-55-shapes.js).
// Lane 5.5/L3 replaces this file: the "Explain this result" panel (providers, X-HAS, X-NUM, the modal dialog #wts_explain_dlg)
// and syncHeader(page) for the header button #pgExplainBtn added by v55-host-patch.js.
// helper module: does not add a page to window.WTS_calcRegistry (Round 9, discovered by concat-round9.js; no sidebar row, no route).
// Until the lane lands every function answers {ok:false, code:'NOT_BUILT'} and 'WTS_explain' is listed in window.__V5_STUBS (the smoke test
// warns; the 5.5 release gate needs the list empty — tests/int-v5.test.js IV1 is red on the Wave-0 branch by design). The stub keeps the queue pattern of
// WTS_methods: register(route, provider) only queues (ns.queue, kept for the lane's build); build / has / syncHeader / open answer NOT_BUILT
// and touch nothing (no dialog, no button).
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_explain';
    function NB(fn) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_explain.' + fn + ' is not built yet (5.5 lane 5.5/L3)'], warnings: [], verified: false }; }
    if (G.WTS_explain && !G.WTS_explain.NOT_BUILT && typeof G.WTS_explain.build === 'function') return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true, VERSION: '0.0.0-stub' };
    ns.build = function () { return NB('build'); };
    ns.has = function () { return NB('has'); };
    ns.syncHeader = function () { return NB('syncHeader'); };
    ns.open = function () { return NB('open'); };
    ns.queue = (G.WTS_explain && Array.isArray(G.WTS_explain.queue)) ? G.WTS_explain.queue : [];
    ns.register = function (route, provider) { ns.queue.push([route, provider]); return NB('register'); };
    G.WTS_explain = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
