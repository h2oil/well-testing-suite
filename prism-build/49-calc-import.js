// prism-build/49-calc-import.js — release 5.0 WAVE-0 STUB (docs/V5-PLAN.md §3.2, fixture _v5-l2-shapes.js). Lane L2 replaces this file.
// Round 9 (discovered by concat-round9.js). Until the lane lands, every function returns {ok:false, code:'NOT_BUILT'} (a Promise of it for the asynchronous
// ones) and the namespace name is listed in window.__V5_STUBS (the smoke test warns; the release gate needs the list empty).
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    function NB(name) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_import' + (name ? '.' + name : '') + ' is not built yet (5.0 lane L2)'], warnings: [] }; }
    if (G.WTS_import && !G.WTS_import.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true };
    ns.map = function () { return NB('map'); };
    ns.detect = function () { return NB('detect'); };
    ns.datum = function () { return NB('datum'); };
    ns.gaugeDiff = function () { return NB('gaugeDiff'); };
    ns.las = { read: function () { return NB('las.read'); }, write: function () { return NB('las.write'); } };
    G.WTS_import = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf('WTS_import') === -1) G.__V5_STUBS.push('WTS_import');
})();
