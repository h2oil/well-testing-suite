// prism-build/49-calc-docx.js — release 5.0 WAVE-0 STUB (docs/V5-PLAN.md §3.7, fixture _v5-l7-shapes.js). Lane L7 replaces this file.
// Round 9 (discovered by concat-round9.js). Until the lane lands, every function returns {ok:false, code:'NOT_BUILT'} (a Promise of it for the asynchronous
// ones) and the namespace name is listed in window.__V5_STUBS (the smoke test warns; the release gate needs the list empty).
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    function NB(name) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_docx' + (name ? '.' + name : '') + ' is not built yet (5.0 lane L7)'], warnings: [] }; }
    if (G.WTS_docx && !G.WTS_docx.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true };
    ns.build = function () { return NB('build'); };
    G.WTS_docx = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf('WTS_docx') === -1) G.__V5_STUBS.push('WTS_docx');
})();
