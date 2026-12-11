// prism-build/49-calc-wp-plan.js — release 5.4 WAVE-0 STUB (docs/V5X-PLAN.md section 5.4 §3.2 WTS_wp_plan, §7 lane 5.4/L1; fixture tests/_v5x-54-shapes.js).
// Lane 5.4/L1 replaces this file: the well path planner engine (design with rules T1 / V1, templates, solveTangent / solveTangent2,
// toolfaceStep, uncertainty, separation, offsets, job, adoptRows, doglegAt / bendingAt, METHODS), every minimum-curvature step on
// WTS_wellbore.surveyMC (48), bending delegated to WTS_wp_integrity.bendingStress (5.2, XR-2).
// helper module: does not add a page to window.WTS_calcRegistry (Round 9; the page part is 49-calc-wp-planui.js on Well Performance step ③).
// Until the lane lands every function answers {ok:false, code:'NOT_BUILT'} (job() too: it returns no Job), templates answer NOT_BUILT,
// METHODS is empty, nothing is queued in the methods register and 'WTS_wp_plan' is listed in window.__V5_STUBS (the smoke test warns; the
// release gate needs the list empty — tests/int-v5.test.js IV1 is red on the Wave-0 branch by design).
// No timers, polling or function wrapping; nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wp_plan';
    function NB(fn) { return { ok: false, code: 'NOT_BUILT', errors: ['WTS_wp_plan.' + fn + ' is not built yet (5.4 lane 5.4/L1)'], warnings: [], verified: false }; }
    if (G.WTS_wp_plan && !G.WTS_wp_plan.NOT_BUILT) return;   // the lane's build is already loaded
    var ns = { NOT_BUILT: true, VERSION: '0.0.0-stub', METHODS: [] };
    ['design', 'solveTangent', 'solveTangent2', 'toolfaceStep', 'uncertainty', 'separation', 'offsets', 'job', 'adoptRows', 'doglegAt', 'bendingAt'].forEach(function (fn) {
        ns[fn] = function () { return NB(fn); };
    });
    ns.templates = { buildHold: function () { return NB('templates.buildHold'); }, sWell: function () { return NB('templates.sWell'); } };
    G.WTS_wp_plan = ns;
    G.__V5_STUBS = G.__V5_STUBS || [];
    if (G.__V5_STUBS.indexOf(NAME) === -1) G.__V5_STUBS.push(NAME);
})();
