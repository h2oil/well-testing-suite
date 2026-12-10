// prism-build/49-calc-api.js — release 5.5 WAVE-0 STUB (docs/V5X-PLAN.md §5.5-3 C55-4 WTS_calcApi, §5.5-6 lane 5.5/L3; fixture tests/_v5x-55-shapes.js).
// Lane 5.5/L3 replaces this file: the calculation API — the allow-list ENGINES over existing pure WTS_*_compute engines, the
// .json case-file parser (format 'wts-cases' v1), runCase / job, results .json / .csv / .xlsx workbook and formatDoc (docs/CASE-FORMAT.md).
// helper module: does not add a page to window.WTS_calcRegistry (Round 9, discovered by concat-round9.js; no sidebar row, no route).
// Until the lane lands every function answers {ok:false, code:'NOT_BUILT'} and 'WTS_calcApi' is listed in window.__V5_STUBS (the smoke test
// warns; the 5.5 release gate needs the list empty — tests/int-v5.test.js IV1 is red on the Wave-0 branch by design). ENGINES is empty in the stub.
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_calcApi';
    function NB(fn) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_calcApi.' + fn + ' is not built yet (5.5 lane 5.5/L3)'], warnings: [], verified: false }; }
    if (G.WTS_calcApi && !G.WTS_calcApi.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true, VERSION: '0.0.0-stub', FORMAT: 'wts-cases', RESULTS: 'wts-results', ENGINES: {} };
    ns.list = function () { return NB('list'); };
    ns.parse = function () { return NB('parse'); };
    ns.runCase = function () { return NB('runCase'); };
    ns.job = function () { return NB('job'); };
    ns.toCsv = function () { return NB('toCsv'); };
    ns.toJson = function () { return NB('toJson'); };
    ns.toWorkbook = function () { return NB('toWorkbook'); };
    ns.formatDoc = function () { return NB('formatDoc'); };
    G.WTS_calcApi = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
