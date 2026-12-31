// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 data module (no page): heat radiation of an oil burner (release 6.8). Page: Flare Simulation (host renderFlare), "What burns: Oil burner".
//
// PURPOSE
//   Heat release, flame length and how far each radiation level reaches when the oil of the test is burned at a burner on a boom: with the wind towards the
//   people, along the rail and away from it, and the heat at the rail itself. SCREENING, provisional.
//
// METHOD
//   1. Net heating value of the oil from its gravity: 19,960 − 3,780·γ² + 1,362·γ Btu/lb (from NBS Miscellaneous Publication 97, Cragoe 1929).
//   2. All of it burns. Flame length by the curve of API 521 that the flare page uses: L = 0.00326·(Q in W / n')^0.478 m; n' = heads only when the flames
//      stand apart. The heat is always that of all heads.
//   3. Heat at a place: the largest of the point source (middle of the flame) and a line of 20 points, for the flame length L and for 0.75·L.
//   4. Flame flat for the wind towards the people and along the rail, at the typed angle for the wind away. Head below the people: the flame can rise to
//      them, so the height difference counts as 0 for the first two.
//
// PUBLIC (window.*)
//   WTS_burner_compute({q STB/d, api, qg MMscf/d, nhv Btu/scf, h m, deck m, boom m, F, tau, ang °, n, apart, ws %, levels [kW/m²]})
//     → {ok, errors[], bad[], sg, lb_bbl, nhvOil, Qoil, Qgas, Q_BTU_hr, Q_kW, L_m, P_kW, dH, K(X, wind, wet), reach(level, wind, wet), rows[], rail{}}
//       wind: 'toward' | 'along' | 'away'; reach → {x (m) | null, flame: true when the length of the flame is what counts}
//   WTS_burner = {LIMITS, NAME, nhvOil(api), METHODS}
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, KW = 0.000293071, WINDS = ['toward', 'along', 'away'];
    // [lowest, highest, 'above' = the lowest itself is refused], as the page stores them
    var LIMITS = { q: [0, 100000, 1], api: [5, 90], qg: [0, 500], nhv: [0, 5000, 1], h: [0, 200], deck: [0, 200], boom: [0.5, 500], F: [0, 1, 1], tau: [0, 1, 1], ang: [0, 90], n: [1, 12], ws: [0, 90] };
    var NAME = { q: 'Oil to the burner', api: 'Oil gravity', qg: 'Gas burned with it', nhv: 'Net heating value of the gas', h: 'Burner head', deck: 'Height of the people', boom: 'Burner head to the rail', F: 'Fraction radiated', tau: 'Transmissivity', ang: 'Flame above horizontal', n: 'Burner heads in use', ws: 'Water screen' };
    function num(v) { return v === '' || v == null ? NaN : Number(v); }
    function oil(api) { var g = 141.5 / (131.5 + api); return { sg: g, lb_bbl: 350.16 * g, btu_lb: 19960 - 3780 * g * g + 1362 * g }; }

    function compute(input) {
        var i = input || {}, v = {}, errors = [], bad = [];
        Object.keys(LIMITS).forEach(function (k) {
            var L = LIMITS[k], x = num(i[k]); v[k] = x; if (!isFinite(x)) { errors.push(NAME[k] + ' needs a number'); bad.push(k); return; } var e = 1e-9 * Math.max(1, L[1]);
            if (x > L[1] + e || x < L[0] - e || (L[2] && !(x > L[0]))) { errors.push(L[2] ? NAME[k] + ' has to be above ' + L[0] + ' and not more than ' + L[1] : NAME[k] + ' goes from ' + L[0] + ' to ' + L[1]); bad.push(k); }
        });
        if (isFinite(v.n) && v.n !== Math.round(v.n)) { errors.push('Burner heads in use has to be a whole number'); bad.push('n'); }
        if (errors.length) return { ok: false, errors: errors, bad: bad };
        var o = oil(v.api), Qoil = v.q * o.lb_bbl * o.btu_lb / 24, Qgas = v.qg * 1e6 * v.nhv / 24, Q = Qoil + Qgas, QkW = Q * KW, L = 0.00326 * Math.pow(QkW * 1000 / (i.apart ? v.n : 1), 0.478), P = v.F * v.tau * QkW, dH = v.h - v.deck, c = Math.cos(v.ang * Math.PI / 180), s = Math.sin(v.ang * Math.PI / 180), wet = 1 - v.ws / 100;
        if (L >= 1500 || Q > 1e11) return { ok: false, errors: ['Check the rates: the flame would be longer than any that was measured'], bad: ['q'] };
        function K(X, wind, water) {
            var h = wind !== 'away' && dH < 0 ? 0 : dH, best = 0;
            [L, 0.75 * L].forEach(function (l) {
                var D2 = function (t) { return wind === 'toward' ? (X - t * l) * (X - t * l) + h * h : wind === 'along' ? X * X + t * l * t * l + h * h : (X + t * l * c) * (X + t * l * c) + (h + t * l * s) * (h + t * l * s); }, sum = 0, j; for (j = 0; j < 20; j++) sum += 1 / D2((j + 0.5) / 20) / 20; best = Math.max(best, sum, 1 / D2(0.5));
            });
            return P * best / (4 * Math.PI) * (water ? wet : 1);
        }
        function reach(level, wind, water) {
            var N = 4000, x = function (j) { return 0.5 * Math.pow(1e4, j / N); }, j, lo = null, hi, m, k; for (j = N; j >= 0; j--) if (K(x(j), wind, water) >= level) { lo = x(j); hi = x(j + 1); break; }
            if (lo != null) for (k = 0; k < 50; k++) { m = (lo + hi) / 2; if (K(m, wind, water) >= level) lo = m; else hi = m; }
            if (wind !== 'toward') return { x: lo, flame: false };
            if (lo == null) return { x: K(0.5 * L, wind, water) >= level ? L : null, flame: true };
            return lo < L ? { x: L, flame: true } : { x: lo, flame: false };
        }
        var rail = {}; WINDS.forEach(function (w) { var fire = w === 'toward' && v.boom <= L; rail[w] = { flame: fire, dry: fire ? null : K(v.boom, w, false), wet: fire ? null : K(v.boom, w, true) }; });
        return { ok: true, errors: [], bad: [], v: v, apart: !!i.apart, sg: o.sg, lb_bbl: o.lb_bbl, nhvOil: o.btu_lb, Qoil: Qoil, Qgas: Qgas, Q_BTU_hr: Q, Q_kW: QkW, L_m: L, P_kW: P, dH: dH, K: K, reach: reach, rail: rail,
            rows: (i.levels || []).map(function (l) { var r = { lev: l }; WINDS.forEach(function (w) { r[w] = reach(l, w, false); if (v.ws > 0) r[w + 'Wet'] = reach(l, w, true); }); return r; }) };
    }

    var METHODS = [
        ['nhv', 'Net heating value of oil from its gravity', 'verified', 'Cragoe, NBS Miscellaneous Publication 97 (1929)', 'burner-engine.test.js Q1 heating value'],
        ['point', 'Point source of a flame', 'provisional', 'API 521, as on the flare page', null],
        ['length', 'Length of an oil flame by the curve of API 521', 'provisional', 'compared with 7 published flames: 1.0 to 1.4 times the measured length (Evans et al. 1994; RIVM 620550005, 2012)', null],
        ['line', 'Flame as a line of 20 points, the largest of four pictures', 'assumption', 'on the far side of the crude oil jets of RIVM 620550005 (2012)', null],
        ['F', 'Fraction radiated 0.50 for crude oil', 'assumption', 'published range 0.26 to 0.67 for large crude flames, best fit 0.5 (Lowesmith et al. 2007; HSE RR1196, 2023)', null]
    ];
    G.WTS_methods = G.WTS_methods || { queue: [] };
    METHODS.forEach(function (r) { (G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); })({ key: 'burner.' + r[0].toLowerCase(), module: 'flare', title: r[1], status: r[2], kind: r[2] === 'assumption' ? 'assumption' : 'method', source: r[3], test: r[4], usedBy: ['flare'], isDefault: true, note: 'oil burner on Flare Simulation; screening; 40-calc-burner.js' }); });
    G.WTS_burner_compute = compute; G.WTS_burner = { LIMITS: LIMITS, NAME: NAME, WINDS: WINDS, nhvOil: oil, METHODS: METHODS };
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, r = G.WTS_burner_compute({ q: 5000, api: 35, qg: 0, nhv: 1000, h: 20, deck: 20, boom: 26, F: 0.5, tau: 1, ang: 45, n: 1, ws: 0, levels: [1.58] });
    if (!r.ok || Math.abs(r.L_m - 38.69) > 0.02 || Math.abs(r.rows[0].toward.x - 113.1) > 0.1) { if (typeof console !== 'undefined') console.error('[burner self-test] FAILED'); if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1; }
    else if (typeof console !== 'undefined') console.log('[burner self-test] 1/1 checks passed');
})();
