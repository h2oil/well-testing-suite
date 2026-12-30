// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 data module (no page): flammable gas cloud of a cold vent, an unlit flare, a relief valve or a leak (release 6.8)
//
// PURPOSE
//   How far gas that comes out and does not burn is still at 100, 50, 20 and 10 % of its lower flammable limit (LFL), how high the cloud goes and
//   whether it comes down to grade, in the wind entered and in eight standard weathers. SCREENING ONLY, provisional.
//
// METHOD (SI inside; docs of the release: specification "Flammable gas cloud")
//   1. LFL of the mixture: Le Chatelier over the mole fractions of the whole gas; the inert part counts like air.
//   2. State at the outlet of area A: sonic trial, else subsonic with the energy balance. Momentum J0 = m·u0 (the pressure part of a choked outlet is
//      left out: with it the cloud is too short against the measured decay constant 4.45, Birch 1984).
//   3. One integral model from jet to plume, along the path s, Runge-Kutta 4:
//        E1 = 0.2836·√(ρa·m·|V − U·ex|)         entrainment of a jet (Ricou and Spalding 1961; 0.32·√π/2)
//        E2 = 2π·b·ρa·0.5·U·sinφ·|ex|           bending in the cross wind (Ooms 1972)
//        E3 = ρa·U·π·2κ·d(0.5σy·σz)/dx          air turbulence, Briggs curves (WTS_dispersion_sigma), 18.75 s average in place of 10 minutes
//        E = max(E1 + E2, E3)
//      centre line: Yc = κ·m0/(m − m0), κ = 1.6 (Chen and Rodi 1980), bell curve σ = b/√(2κ), mirror image at grade.
//   4. Not judged: a cloud heavier than air on the ground (Ri > 1, ASSUMED limit), a wind under 1.5 m/s where a plume sets the reach, a level that is not
//      reached before the end of the calculation.
//
// PUBLIC (window.*)
//   WTS_gascloud_lfl({x, set, m7}) → {ok, errors[], sum, y, M, lfl (vol %), inert, cp0(T_K), h2s}
//   WTS_gascloud_run(o)            → {ex, pts[], level(c), rhoA}      SI, one direction, one weather (the tests of the published cases call it)
//   WTS_gascloud_compute(input)    → {ok, …} in Field units, or {ok:false, errors[], bad[]}
//   WTS_gascloud = {WEATHER, LEVELS, METHODS, api521(d, rho0, rhoA, r), outlet, concAt, LIMITS}
// Molar masses, heat capacities and the lower LFL set: WTS_gascomp.TABLE (40-calc-gascomp.js). Only the second LFL set stands here.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var R = 8314.462618, GRAV = 9.80665, MA = 28.9647, CPA = 1006, KENT = 0.32 * Math.sqrt(Math.PI) / 2, KAPPA = 1.6, BETA = 0.5, FAV = 0.5;
    var PSI = 6894.757, LB = 0.45359237, FT = 0.3048, IN = 0.0254, MPH = 0.44704, UST = 0.07, CALM = 1.5, RI_MAX = 1;
    var LEVELS = [1, 0.5, 0.2, 0.1];
    // vol % in air: Bureau of Mines Bulletin 627 (Zabetakis 1965), the second choice of the page
    var USBM = { c1: 5.0, c2: 3.0, c3: 2.1, ic4: 1.8, nc4: 1.8, ic5: 1.4, nc5: 1.4, c6: 1.2, c7: 1.05, h2s: 4.0, h2: 4.0 };
    var WEATHER = [[1.5, 'F'], [3, 'F'], [5, 'E'], [3, 'D'], [5, 'D'], [10, 'D'], [15, 'D'], [20, 'D']];
    var AZI = [[0, 'with'], [90, 'across'], [180, 'against']];
    // [lowest, highest, 'above' = the lowest itself is refused]
    var LIMITS = { q: [0, 2000, 1], w: [0, 5e6, 1], d: [0.05, 120], h: [0, 1000], t: [-100, 600], p: [0, 10000, 1], hole: [0.01, 12], cd: [0.5, 1], sg: [0.07, 5], lfl: [0.5, 30], u: [1, 100], ta: [-60, 140], px: [0, 30000], pxh: [0, 1000] };
    var NAME = { q: 'Gas rate', w: 'Relief rate', d: 'Inside diameter of the outlet', h: 'Height of the outlet', t: 'Gas temperature', p: 'Pressure at the leak', hole: 'Size of the hole', cd: 'Discharge coefficient', sg: 'Gas gravity', lfl: 'LFL of the gas', u: 'Wind at 10 m', ta: 'Air temperature', px: 'Distance of the point', pxh: 'Height of the point' };

    function fin(v) { return typeof v === 'number' && isFinite(v); }
    function num(v) { return v === '' || v == null ? NaN : Number(v); }

    // ── the gas ──────────────────────────────────────────────────────
    function lfl(o) {
        o = o || {}; var C = G.WTS_gascomp, T = C && C.TABLE, x = o.x || {}, sum = 0, M = 0, q = 0, burn = 0, y = {}, bad = [], used = [], low = o.set !== 'usbm', m7 = num(o.m7);
        if (!T) return { ok: false, errors: ['The table of gas components is not loaded'] };
        Object.keys(x).forEach(function (k) { var v = x[k] === '' || x[k] == null ? 0 : Number(x[k]); if (!T[k]) return; if (!fin(v) || v < 0 || v > 100) { bad.push(k); return; } if (v > 0) { used.push(k); y[k] = v; sum += v; } });
        if (bad.length) return { ok: false, bad: bad, errors: ['Each component goes from 0 to 100 %'] };
        if (!(sum > 94.995 && sum < 105.005)) return { ok: false, bad: ['x'], sum: sum, errors: ['sum'] };
        var heavy = function (k) { return k === 'c7' && m7 > 0; };
        used.forEach(function (k) {
            y[k] /= sum; var t = T[k], L = low ? t.lfl : USBM[k]; M += y[k] * (heavy(k) ? m7 : t.M);
            if (L > 0) { burn += y[k]; q += y[k] / (heavy(k) ? L * T.c7.M / m7 : L); }
        });
        if (!(q > 0)) return { ok: false, bad: ['x'], sum: sum, y: y, M: M, errors: ['This gas has nothing that burns'] };
        // ideal heat capacity, J/(mol K)
        var cp0 = function (K) { var s = 0; used.forEach(function (k) { var t = T[k], c = t.cp || [t.a, t.b, t.c, t.d]; s += y[k] * (c[0] + K * (c[1] + K * (c[2] + K * c[3]))) * (heavy(k) ? m7 / T.c7.M : 1); }); return s; };
        return { ok: true, errors: [], sum: sum, y: y, M: M, lfl: 1 / q, inert: 1 - burn, h2s: y.h2s || 0, cp0: cp0 };
    }

    // ── outlet: m kg/s through A m², T0 total temperature K, M kg/kmol ──
    function outlet(m, A, T0, M, k, pa) {
        var Rs = R / M, cp = k * Rs / (k - 1), Ts = T0 * 2 / (k + 1), us = Math.sqrt(k * Rs * Ts), ps = m * Rs * Ts / (A * us), f = Math.pow((k + 1) / 2, k / (k - 1)), a, T, u;
        if (ps >= pa) return { choked: true, Mach: 1, u: us, T: Ts, p: ps, P0: ps * f, J: m * us };
        a = m * Rs / (A * pa); T = 2 * T0 / (1 + Math.sqrt(1 + 2 * a * a * T0 / cp)); u = a * T;      // the same root as (−1 + √(…))·cp/a², without the loss of figures at a small a
        return { choked: false, Mach: u / Math.sqrt(k * Rs * T), u: u, T: T, p: pa, P0: pa * Math.pow(T0 / T, k / (k - 1)), J: m * u };
    }
    // mass rate of a leak through the area A (Cd already in it), pressures in Pa absolute
    function leakRate(A, p0, pa, T0, M, k, Z) {
        var Rs = R / M, r = pa / p0, c = Math.pow(2 / (k + 1), k / (k - 1));
        if (r <= c) return A * p0 * Math.sqrt(k / (Z * Rs * T0)) * Math.pow(2 / (k + 1), (k + 1) / (2 * (k - 1)));
        return A * p0 * Math.sqrt(2 * k / (Z * Rs * T0 * (k - 1)) * (Math.pow(r, 2 / k) - Math.pow(r, (k + 1) / k)));
    }

    // ── one direction in one weather ─────────────────────────────────
    // o: {m, A, T0, M, k, h, elev (° above the horizontal), azi (0 with the wind, 90 across, 180 against), u10, cls, Ta, lfl (fraction), pa, block,
    //     hf step factor, stop; for the published cases: still, uconst, J, rhoA, rhoOf(Y), noAir (E3 off), maxS}
    function run(o) {
        var pa = o.pa || 101325, ex = o.ex || outlet(o.m, o.A, o.T0, o.M, o.k, pa), cpg = o.k * (R / o.M) / (o.k - 1), ra = o.rhoA || pa * MA / (R * o.Ta), J0 = (o.J != null ? o.J : ex.J) * (o.block ? 1e-3 : 1), hf = o.hf || 0.25;
        var el = o.elev * Math.PI / 180, az = (o.azi || 0) * Math.PI / 180, sig = G.WTS_dispersion_sigma, pe = (G.WTS_dispersion_windExp || {})[o.cls], calm = o.still || o.noAir;
        function wind(z) { return o.uconst != null ? o.uconst : o.still ? 0 : o.u10 * Math.pow(Math.max(z, 2) / 10, pe); }
        function area(x) { var s = sig(o.cls, x); return 2 * KAPPA * FAV * s.sy * s.sz; }
        var last = 1;
        function xv(b2) { var lo = last / 4, hi = last * 4, i, x; while (area(lo) > b2 && lo > 1e-6) lo /= 8; while (area(hi) < b2 && hi < 1e9) hi *= 8; for (i = 0; i < 46; i++) { x = Math.sqrt(lo * hi); if (area(x) < b2) lo = x; else hi = x; } last = Math.sqrt(lo * hi); return last; }
        function f(S) {
            var m = S[0], z = Math.max(0, S[6]), Jm = Math.sqrt(S[1] * S[1] + S[2] * S[2] + S[3] * S[3]), V = Math.max(1e-3, Jm / m), e1 = S[1] / m / V, e2 = S[2] / m / V, e3 = S[3] / m / V, U = wind(z);
            var Y = Math.min(1, o.m / m), T = (Y * cpg * o.T0 + (1 - Y) * CPA * o.Ta) / (Y * cpg + (1 - Y) * CPA), rho = o.rhoOf ? o.rhoOf(Y) : pa / (R * T * (Y / o.M + (1 - Y) / MA));
            var b2 = m / (Math.PI * rho * V), b = Math.sqrt(b2), Ej = KENT * Math.sqrt(ra * m * Math.abs(V - U * e1)) + 2 * Math.PI * b * ra * BETA * U * Math.sqrt(Math.max(0, 1 - e1 * e1)) * Math.abs(e1), Ea = 0;
            if (!calm && U > 0) { var x = xv(b2); Ea = ra * U * Math.PI * (area(x * 1.001) - area(x * 0.999)) / (0.002 * x); }
            var E = Math.max(Ej, Ea), B = (ra - rho) * GRAV * Math.PI * b2; if (S[6] <= 0 && B < 0) B = 0; if (o.block && B > 0) B = 0;
            return { d: [E, E * U, 0, B, e1, e2, e3], b: b, V: V, rho: rho, T: T, plume: Ea > Ej };
        }
        var S = [o.m, J0 * Math.cos(el) * Math.cos(az), J0 * Math.cos(el) * Math.sin(az), J0 * Math.sin(el), 0, 0, o.h], s = 0, pts = [], stop = (o.stop || 0.09) * o.lfl, maxS = o.maxS || 2e4, end = false, us2 = Math.pow(UST * (o.u10 || 0), 2);
        function add(a, c, q) { var r = new Array(7), j; for (j = 0; j < 7; j++) r[j] = a[j] + c[j] * q; return r; }
        for (var i = 0; i < 20000; i++) {
            var k1 = f(S), Yc = S[0] > o.m * (1 + KAPPA) ? KAPPA * o.m / (S[0] - o.m) : 1, Cc = (Yc / o.M) / (Yc / o.M + (1 - Yc) / MA), p = { s: s, x: S[4], y: S[5], z: S[6], hd: Math.sqrt(S[4] * S[4] + S[5] * S[5]), m: S[0], b: k1.b, sig: k1.b / Math.sqrt(2 * KAPPA), Cc: Cc, V: k1.V, rho: k1.rho, T: k1.T, ex: k1.d[4], ey: k1.d[5], ez: k1.d[6], plume: k1.plume };
            p.g = Math.min(1, 2 * Cc * Math.exp(-p.z * p.z / (2 * p.sig * p.sig)));      // at grade under the path
            if (p.g >= o.lfl / 2 && p.rho > ra) { p.Ri = us2 > 0 ? GRAV * (p.rho - ra) / ra * p.b / us2 : Infinity; p.heavy = p.Ri > RI_MAX; }
            pts.push(p); if (Cc * 2 < stop) { end = true; break; } if (s > maxS) break;
            var h = Math.max(1e-5, hf * Math.min(0.04 * S[0] / k1.d[0], 0.5 * k1.b)), k2 = f(add(S, k1.d, h / 2)), k3 = f(add(S, k2.d, h / 2)), k4 = f(add(S, k3.d, h)), j;
            for (j = 0; j < 7; j++) S[j] += h / 6 * (k1.d[j] + 2 * k2.d[j] + 2 * k3.d[j] + k4.d[j]);
            s += h; if (S[6] < 0) { S[6] = 0; if (S[3] < 0) S[3] = 0; }
        }
        var iHeavy = -1; pts.some(function (p, n) { if (p.heavy) iHeavy = n; return p.heavy; });
        // the contour c (volume fraction)
        function level(c) {
            var q = { c: c, reached: false, reach: 0, top: 0, low: Infinity, half: 0, grade: null, mass: 0, path: 0, plume: false, heavy: false, open: false }, at = null;
            pts.forEach(function (p, n) {
                var C = Math.min(1, p.Cc * (1 + Math.exp(-2 * p.z * p.z / (p.sig * p.sig)))); if (C < c) return; q.reached = true;
                var r = p.sig * Math.sqrt(2 * Math.log(C / c)), eh = Math.sqrt(Math.max(0, 1 - p.ez * p.ez)), w = Math.max(p.hd + r * Math.abs(p.ez), Math.sqrt(p.hd * p.hd + r * r));
                if (w > q.reach) { q.reach = w; q.plume = p.plume; at = p; } q.top = Math.max(q.top, p.z + r * eh); q.low = Math.min(q.low, Math.max(0, p.z - r * eh)); q.half = Math.max(q.half, r); q.path = p.s;
                if (p.g >= c) q.grade = Math.max(q.grade || 0, p.hd);
                if (iHeavy >= 0 && n >= iHeavy) q.heavy = true;
                if (n === pts.length - 1 && !end) q.open = true;
                if (pts[n + 1]) q.mass += o.m / p.V * (pts[n + 1].s - p.s) * (1 - c / C);
            });
            if (!q.reached) q.low = null; q.far = at ? [at.x, at.y] : [1, 0]; return q;
        }
        return { ex: ex, pts: pts, level: level, rhoA: ra, J0: J0, ended: end };
    }
    // mean concentration at the horizontal distance d and the height z (m), the cloud blown towards that place
    function concAt(r, d, z) { var c = 0; r.pts.forEach(function (p) { var a = 2 * p.sig * p.sig, h = (p.hd - d) * (p.hd - d), v = p.Cc * (Math.exp(-(h + (p.z - z) * (p.z - z)) / a) + Math.exp(-(h + (p.z + z) * (p.z + z)) / a)); if (v > c) c = v; }); return Math.min(1, c); }
    // farthest distance of the LFL of a hydrocarbon vent, a published polynomial of the figure of API 521 (Smith, Burgess and Ngo 2022); comparison only
    function api521(d, rho0, rhoA, r) { return d * Math.sqrt(rho0 / rhoA) * (19301 * r * r * r - 5660 * r * r + 334 * r + 37.9); }

    // ── the page's case, Field units ─────────────────────────────────
    // input: {src vent|flare|prv|leak, q MMSCFD, w lb/hr, d in, h ft, dir up|level|down, t °F, p psig, hole in, cd, block,
    //         gas comp|typed, x {c1…} mol %, m7, sg, lfl vol %, set low|usbm, u mph, cls, ta °F, px ft, pxh ft, patm psia, vm scf/lbmol, hf}
    function compute(input) {
        var i = input || {}, errors = [], bad = [], src = { vent: 1, flare: 1, prv: 1, leak: 1 }[i.src] ? i.src : 'flare', leak = src === 'leak', typed = i.gas === 'typed', V = {}, dir = { up: 1, level: 1, down: 1 }[i.dir] ? i.dir : 'up', cls = String(i.cls || 'D').toUpperCase();
        function err(k, t) { errors.push(t); bad.push(k); }
        function need(k, blank) { var v = num(i[k]), L = LIMITS[k]; V[k] = v; if (!fin(v)) { if (!blank) err(k, NAME[k] + ' needs a number'); return; } var e = 1e-9 * Math.max(1, Math.abs(L[1])); if (v > L[1] + e || v < L[0] - e || (L[2] && !(v > L[0]))) err(k, L[2] ? NAME[k] + ' has to be above ' + L[0] + ' and not more than ' + L[1] : NAME[k] + ' goes from ' + L[0] + ' to ' + L[1]); }
        if (leak) { need('p'); need('hole'); need('cd'); } else { need(src === 'prv' ? 'w' : 'q'); need('d'); }
        need('h'); need('t'); need('u'); need('ta'); need('px', true); if (fin(V.px)) need('pxh');
        if (!/^[A-F]$/.test(cls)) err('cls', 'Choose a stability class from A to F');
        var patm = fin(num(i.patm)) ? num(i.patm) : 14.696, vm = num(i.vm) > 0 ? num(i.vm) : 379.48, gas, M, k, L, T0 = (V.t + 459.67) / 1.8, Ta = (V.ta + 459.67) / 1.8, pa = patm * PSI, note = [];
        if (typed) { need('sg'); need('lfl'); M = V.sg * MA; L = V.lfl; } else {
            gas = lfl({ x: i.x, set: i.set, m7: i.m7 });
            if (!gas.ok) gas.errors.forEach(function (t, n) { err((gas.bad || ['x'])[n] || 'x', t === 'sum' ? 'The components add up to ' + Number((gas.sum || 0).toFixed(2)) + ' %: the analysis has to add up to 95 to 105 %' : t); });
            else { M = gas.M; L = gas.lfl; if (Math.abs(gas.sum - 100) > 0.05) note.push({ code: 'SUM', v: gas.sum }); if (gas.inert > 0.6) note.push({ code: 'INERT', v: gas.inert * 100 }); }
        }
        if (fin(L) && L > 100) err('x', 'This gas cannot burn in air by this rule');
        if (errors.length) return { ok: false, errors: errors, bad: bad };
        if (gas) { var cp = gas.cp0(T0); k = cp / (cp - R / 1000); } else k = G.WTS_gaspvt_k ? G.WTS_gaspvt_k(V.sg, V.t, 0, 0, 0) : NaN;
        if (!(k > 1.01 && k < 1.7)) k = !fin(k) ? 1.27 : Math.min(1.67, Math.max(1.02, k));
        var m, A, Z = null, dOut = leak ? V.hole * IN * Math.sqrt(V.cd) : V.d * IN; A = Math.PI * dOut * dOut / 4;
        if (leak) {
            var pAbs = V.p + patm, z = null;
            if (gas) { var C = G.WTS_gascomp.compute({ x: i.x, m7: i.m7, sg7: i.sg7, p: pAbs, t: V.t }); if (!C || !C.ok) { return { ok: false, errors: (C && C.errors && C.errors.length ? C.errors : ['Z of this gas could not be worked out']).map(String), bad: ['p'] }; } z = C.z; }
            else { var g = G.WTS_gaspvt_z ? G.WTS_gaspvt_z({ sg: V.sg, p: pAbs, t: V.t, co2: 0, h2s: 0, n2: 0 }) : null; z = g && g.ok !== false ? g.z : null; }
            if (!(z > 0)) return { ok: false, errors: ['Z of this gas could not be worked out at this pressure'], bad: ['p'] };
            Z = z; if (z < 0.8 || z > 1.1) note.push({ code: 'LEAK_Z', v: z }); m = leakRate(A, pAbs * PSI, pa, T0, M, k, Math.min(1, z));
        } else m = src === 'prv' ? V.w * LB / 3600 : V.q * 1e6 / vm * M * LB / 86400;

        var lf = L / 100, ex = outlet(m, A, T0, M, k, pa), exQ = src === 'prv' ? outlet(m / 4, A, T0, M, k, pa) : null, h = V.h * FT, elev = dir === 'up' ? 90 : dir === 'down' ? -90 : 0, N = 0;
        // every run of one weather: the sides of a level outlet; a blocked leak and the free one; a relief valve at a quarter of its rate
        function weather(u, c, own) {
            var runs = [], go = function (azi, side, o) { N++; var r = run(Object.assign({ m: m, A: A, T0: T0, M: M, k: k, h: h, elev: elev, azi: azi, u10: u, cls: c, Ta: Ta, lfl: lf, pa: pa, hf: i.hf, ex: ex }, o || {})); r.side = side; r.kind = o ? o.kind : 'free'; runs.push(r); };
            if (elev) go(0, null); else AZI.forEach(function (a) { go(a[0], a[1]); });
            if (leak && i.block) go(0, elev ? null : 'with', { block: true, kind: 'block' });
            if (exQ) { if (elev) go(0, null, { m: m / 4, ex: exQ, kind: 'quarter' }); else AZI.forEach(function (a) { go(a[0], a[1], { m: m / 4, ex: exQ, kind: 'quarter' }); }); }
            var calm = own && u < CALM, W = { u: u, cls: c, own: !!own, runs: runs };
            W.levels = LEVELS.map(function (f) {
                var q = { f: f, reach: 0, top: 0, low: Infinity, half: 0, grade: null, mass: 0, judged: true, why: null, run: null };
                runs.forEach(function (r) {
                    var v = r.level(f * lf); if (!v.reached) return; if (v.reach > q.reach || !q.run) { q.reach = v.reach; q.run = r; q.far = v.far; }
                    q.top = Math.max(q.top, v.top); q.low = Math.min(q.low, v.low); q.half = Math.max(q.half, v.half); q.mass = Math.max(q.mass, v.mass); if (v.grade != null) q.grade = Math.max(q.grade || 0, v.grade);
                    var w = v.heavy ? 'heavy' : v.open ? 'open' : calm && v.plume ? 'calm' : null; if (w) { q.judged = false; if (q.why !== 'heavy') q.why = w; }
                });
                if (!q.run) q.low = null; return q;
            });
            return W;
        }
        var own = weather(V.u * MPH, cls, true), all = [own].concat(WEATHER.map(function (w) { return weather(w[0], w[1]); }));
        // the farthest and the lowest of the nine at 50 % of the LFL
        var H = function (w) { return w.levels[1]; }, worst = all.reduce(function (a, w) { return H(w).reach > H(a).reach ? w : a; }), un = all.filter(function (w) { return !H(w).judged; }), grade = null, gradeW = null, top = 0, low = Infinity;
        all.forEach(function (w) { var q = H(w); if (q.grade != null && (grade == null || q.grade > grade)) { grade = q.grade; gradeW = w; } top = Math.max(top, q.top); if (q.low != null) low = Math.min(low, q.low); });
        var why = un.length ? (un.some(function (w) { return H(w).why === 'heavy'; }) ? 'heavy' : H(un[0]).why) : null;
        // the curve of API 521 where it applies: straight up, 100 ft/s or more, ten times the wind, M below 80, not choked
        var api = null, u0 = ex.u, rho0 = pa * M / (R * ex.T), ra = pa * MA / (R * Ta);
        if (dir === 'up' && !leak && u0 >= 100 * FT && M < 80 && !ex.choked) all.forEach(function (w) { var U = w.u * Math.pow(Math.max(h, 2) / 10, (G.WTS_dispersion_windExp || {})[w.cls]), x; if (!(u0 / U >= 10)) return; x = api521(dOut, rho0, ra, U / u0); if (w.own) (api = api || {}).own = x; if (!api || !(api.max >= x)) { api = api || {}; api.max = x; api.w = w; } });
        var best = H(worst).reach, byApi = !!(api && api.max > best && !un.length);
        var pt = null; if (fin(V.px)) { pt = { own: 0, worst: 0, w: own }; all.forEach(function (w) { var c = 0; w.runs.forEach(function (r) { c = Math.max(c, concAt(r, V.px * FT, V.pxh * FT)); }); if (w.own) pt.own = c / lf * 100; if (c / lf * 100 > pt.worst) { pt.worst = c / lf * 100; pt.w = w; } }); }
        return {
            ok: true, src: src, dir: dir, block: !!(leak && i.block), M: M, sg: M / MA, k: k, Z: Z, lfl: L, y: gas ? gas.y : null, inert: gas ? gas.inert : null, sum: gas ? gas.sum : null,
            m: m, m_lbhr: m * 3600 / LB, ex: ex, u0: u0, u0_fts: u0 / FT, A: A, dOut: dOut, h: h, patm: patm, notes: note, runs: N, input: i, V: V, cls: cls,
            weathers: all, own: own, worst: worst, worst50: byApi ? api.max : best, byApi: byApi, judged: !un.length, why: why, unjudged: un.length, grade50: grade, gradeW: gradeW, top50: top, low50: low === Infinity ? null : low, slow: u0 < 100 * FT && dir === 'up' && !leak,
            api: api, point: pt, h2sPpm: gas && gas.h2s > 0 ? 1e6 * gas.h2s * 0.5 * lf : null, h2s_lbhr: gas && gas.h2s > 0 ? m * 3600 / LB * gas.h2s * G.WTS_gascomp.TABLE.h2s.M / M : 0
        };
    }

    // ── status of the methods ────────────────────────────────────────
    var PROV = 'screening; 40-calc-cloud.js', METHODS = [
        ['lfl', 'LFL of a gas mixture (Le Chatelier, inert part as air)', 'provisional', 'Le Chatelier 1891; values IEC 60079-20 series (lower set) or Zabetakis, Bureau of Mines Bulletin 627 (1965)', null, true],
        ['jet', 'Free jet: entrainment 0.32, centre line constant 5', 'verified', 'Ricou and Spalding 1961; Chen and Rodi 1980; Birch et al. 1984 (decay constant 4.45)', 'gascloud-engine.test.js P1 free jet, P2 sonic jet', true],
        ['crosswind', 'Jet bent over by the wind: path', 'provisional', 'Ooms 1972; path compared with Fan 1967 within 12 % (gascloud-engine P3); concentration in a cross wind without a published example', null, true],
        ['plume', 'From jet to plume: larger of jet mixing and air turbulence, 18.75 s average', 'provisional', 'Briggs 1973 curves × 0.5 across the wind; own combination', null, true],
        ['heavy', 'Heavy cloud on the ground is not judged above Ri 1', 'assumption', 'friction velocity 0.07 × wind at 10 m and the limit 1 are assumed', null, true],
        ['block', 'Leak against an obstacle: no momentum, no lift', 'assumption', 'momentum × 0.001; the free leak counts too', null, false],
        ['api521fit', 'Distance of the LFL by the curve of API 521 (comparison)', 'provisional', 'polynomial of Smith, Burgess and Ngo 2022', null, false]
    ];
    G.WTS_methods = G.WTS_methods || { queue: [] };
    METHODS.forEach(function (r) { (G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); })({ key: 'gascloud.' + r[0], module: 'gascloud', title: r[1], status: r[2], kind: r[2] === 'assumption' ? 'assumption' : 'method', source: r[3], test: r[4], usedBy: ['gascloud'], isDefault: r[5], note: PROV }); });

    G.WTS_gascloud_lfl = lfl; G.WTS_gascloud_run = run; G.WTS_gascloud_compute = compute;
    G.WTS_gascloud = { WEATHER: WEATHER, LEVELS: LEVELS, LIMITS: LIMITS, USBM: USBM, METHODS: METHODS, api521: api521, outlet: outlet, leakRate: leakRate, concAt: concAt, CALM_MS: CALM };
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, C = G.WTS_gascloud, e = C.outlet(0.2728, Math.PI * Math.pow(4.026 * 0.0254, 2) / 4, 288.7056, 19.7175, 1.27, 101325), bad = [];
    if (Math.abs(e.u - 39.85) > 0.05 || Math.abs(e.J - 10.87) > 0.02) bad.push('outlet ' + e.u);
    if (Math.abs(C.api521(4.026 * 0.0254, 44.1, 28.9647, 0.0363) - 5.49) > 0.01) bad.push('api');
    if (bad.length) { if (typeof console !== 'undefined') console.error('[gascloud self-test] FAILED: ' + bad.join(', ')); if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1; }
    else if (typeof console !== 'undefined') console.log('[gascloud self-test] 2/2 checks passed');
})();
