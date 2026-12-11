// prism-build/49-calc-wp-plan3d.js — release 5.4 WAVE-0 STUB (docs/V5X-PLAN.md section 5.4 §3.4 WTS_wp_plan3d, §7 lane 5.4/L2).
// Lane 5.4/L2 replaces this file: the 3D well path view (mount(host, data, o) → {ok, mode:'webgl'|'fallback', dispose(), snapshot()}) on the
// simulator loader WTS_3d.isSupported() / loadThree() (32-wts-3d.js, read only) with an orthographic 2D fallback; render on input only.
// helper module: does not add a page to window.WTS_calcRegistry (Round 9).
// Until the lane lands mount() answers {ok:false, code:'NOT_BUILT'} and touches nothing (no canvas, no loader call, no frame);
// 'WTS_wp_plan3d' is listed in window.__V5_STUBS. No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wp_plan3d';
    if (G.WTS_wp_plan3d && !G.WTS_wp_plan3d.NOT_BUILT) return;   // the lane's build is already loaded
    G.WTS_wp_plan3d = {
        NOT_BUILT: true,
        VERSION: '0.0.0-stub',
        mount: function () { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_wp_plan3d.mount is not built yet (5.4 lane 5.4/L2)'], warnings: [], verified: false }; }
    };
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
