// prism-build/49-calc-methods.js — release 5.0 WAVE-0 STUB (docs/V5-PLAN.md §3.5, fixture _v5-l5-shapes.js). Lane L5 replaces this file.
// Round 9. The QUEUE PATTERN is live already, so any module may register method entries before the collector exists:
//   var G = typeof window !== 'undefined' ? window : globalThis;
//   G.WTS_methods = G.WTS_methods || { queue: [] };
//   (G.WTS_methods.register || function (e) { G.WTS_methods.queue.push(e); })(entry);
// The stub keeps the queue (no register(), so entries are never dropped) and answers list / badge / render with NOT_BUILT; the name
// is listed in window.__V5_STUBS until L5 lands. No timers, polling or function wrapping.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    function NB(name) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_methods.' + name + ' is not built yet (5.0 lane L5)'], warnings: [] }; }
    G.WTS_methods = G.WTS_methods || { queue: [] };
    var M = G.WTS_methods;
    if (typeof M.list === 'function' && !M.NOT_BUILT) return;   // the lane's build is already loaded
    if (!Array.isArray(M.queue)) M.queue = [];
    M.NOT_BUILT = true;
    M.list = function () { return NB('list'); };
    M.badge = function () { return NB('badge'); };
    M.render = function () { return NB('render'); };
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf('WTS_methods') === -1) G.__V5_STUBS.push('WTS_methods');
})();
