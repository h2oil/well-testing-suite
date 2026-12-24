// =============================================================================
// WTS — 40-calc-ct.js  (Round 9; data module: no page in window.WTS_calcRegistry)
// -----------------------------------------------------------------------------
// Coiled tubing sizes (release 6.1, docs/V61-PLAN.md section 3.6): window.WTS_ctpipe = { ODS (in), WALLS (in), GRADES {name: minimum yield, psi},
// status 'assumption', note, props(od, wall) → {ok, id_in, area_in2, inertia_in4, wt_ppf} | {ok:false, code} }.
// Two separate lists: a pair of an outside diameter and a wall is not claimed as made. The numbers are to be confirmed against the certificate of the
// pipe. ID = OD − 2t, A = π t (OD − t), I = π/64 (OD⁴ − ID⁴), weight = steel 0.2833 lb/in³ × 12 × A. Pure: no DOM, storage, timers.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var ODS = [1, 1.25, 1.5, 1.75, 2, 2.375, 2.625, 2.875, 3.25, 3.5];
    var WALLS = [0.080, 0.087, 0.095, 0.102, 0.109, 0.118, 0.125, 0.134, 0.145, 0.156, 0.175, 0.188, 0.204, 0.224, 0.250];
    var GRADES = { CT70: 70000, CT80: 80000, CT90: 90000, CT100: 100000, CT110: 110000 };
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function props(od, wall) {
        if (!_fin(od) || !(od > 0)) return { ok: false, code: 'NO_OD' };
        if (!_fin(wall) || !(wall > 0)) return { ok: false, code: 'NO_WALL' };
        if (wall >= od / 2) return { ok: false, code: 'BAD_WALL' };
        var id = od - 2 * wall, A = Math.PI * wall * (od - wall);
        return { ok: true, id_in: id, area_in2: A, inertia_in4: Math.PI / 64 * (Math.pow(od, 4) - Math.pow(id, 4)), wt_ppf: 0.2833 * 12 * A };
    }
    G.WTS_ctpipe = Object.freeze({ ODS: Object.freeze(ODS), WALLS: Object.freeze(WALLS), GRADES: Object.freeze(GRADES), status: 'assumption', note: 'sizes to confirm against the pipe certificate', props: props });
    G.WTS_methods = G.WTS_methods || { queue: [] };
    (G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); })({
        key: 'integrity.ct.sizes', module: 'integrity', title: 'Coiled tubing size lists (outside diameter, wall, minimum yield)', status: 'assumption', kind: 'assumption',
        source: 'customary sizes and yield strengths; sizes to confirm against the pipe certificate', test: null, usedBy: ['integrity', 'schematic'], isDefault: false, note: 'two separate lists, no pair is claimed as made' });
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, p = G.WTS_ctpipe.props(1.5, 0.125);
    if (!(Math.abs(p.area_in2 - 0.539961) < 1e-5 && Math.abs(p.wt_ppf - 1.8357) < 1e-3) && typeof console !== 'undefined') console.error('[ct self-test] FAILED');
})();
