// prism-build/40-calc-zip.js — release 5.1 WAVE-0 STUB (docs/V5X-PLAN.md §5.1-3 C51-1, fixture tests/_v5x-51-shapes.js). Lane 5.1/L1 replaces this file.
// shared stored-ZIP writer / reader + CRC-32 (moved from 65-modbus-bridge-setup.js; 65 keeps its own zip / crc32 until the lane delegates).
// Round 9 (discovered by concat-round9.js; no page, no registry entry). Until the lane lands, every function returns {ok:false, code:'NOT_BUILT'}
// (a Promise of it for the asynchronous ones) and the namespace name is listed in window.__V5_STUBS (the smoke test warns; the 5.1 release gate
// needs the list empty — tests/int-v5.test.js IV1 is red on the Wave-0 branch by design until both 5.1 lanes have merged).
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    function NB(name) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_zip' + (name ? '.' + name : '') + ' is not built yet (5.1 lane 5.1/L1)'], warnings: [] }; }
    if (G.WTS_zip && !G.WTS_zip.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true };
    ns.crc32 = function () { return NB('crc32'); };
    ns.utf8 = function () { return NB('utf8'); };
    ns.write = function () { return NB('write'); };
    ns.read = function () { return Promise.resolve(NB('read')); };   // asynchronous in the contract
    G.WTS_zip = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf('WTS_zip') === -1) G.__V5_STUBS.push('WTS_zip');
})();
