// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 engine module (no page): WTS_hydcomp — temperature at which hydrates form, from the gas composition (release 6.8)
//
// Van der Waals and Platteeuw model with the parameters of Munck, Skjold-Jørgensen and Rasmussen (1988), fugacities of Soave-Redlich-Kwong, CO2 and H2S
// dissolved in the water. Checked with 1,019 measured points (32 to 89 °F, 26 to 10,005 psia): 1.1 °F off on average, 0.5 °F too cold; 38 of them stand
// in tests/hydcomp.test.js. Fresh liquid water, no salt, no ice, structures I and II. psia and °F outside, K and Pa inside.
//
//   thyd({y, p_psia}) → {ok, t_F, T_K, str: 'I' | 'II', below32, warnings, errors}      y in mole fractions (WTS_gascomp.compute().y)
//   pressure({y, t_F}) → psia | null      curve({y, pMax, n}) → [{p, t_F, str}] from 32 °F on      allowance(y) → °F added before a rate is worked out
//   source(y) → {a, t(psia) → °F with the allowance | null, say(psia) → {why, ice, notes}}      what Hydrate Management and Chemical Injection work with
//   side(str, y, T_K, p_Pa) → the two sides of the balance and what is in them (tests)
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis, VERSION = '1.0.0';
    var R = 8.31446, T0 = 273.15, PA = 6894.757293168, ATM = 101325, P_MAX = 10000;
    // reference potentials: Δμ0, Δh0 J/mol, Δcp J/(mol K), Δv m³/mol, cages per water molecule (small, large). Δh = Δh0 − Δcp (T − T0)
    var LAT = { I: { mu: 1264, h: -4858, cp: 39.16, v: 4.6e-6, s: 1 / 23, l: 3 / 23 }, II: { mu: 883, h: -5201, cp: 39.16, v: 5.0e-6, s: 2 / 17, l: 1 / 17 } };
    // C = A/T · exp(B/T) in 1/atm; A in 1e-3 K/atm, B in K: I small, I large, II small, II large
    var CAGE = {
        c1: [0.7228, 3187, 23.35, 2653, 0.2207, 3453, 100.0, 1916], c2: [0, 0, 3.039, 3861, 0, 0, 240.0, 2967], c3: [0, 0, 0, 0, 0, 0, 5.455, 4638],
        ic4: [0, 0, 0, 0, 0, 0, 189.3, 3800], nc4: [0, 0, 0, 0, 0, 0, 30.51, 3699], n2: [1.617, 2905, 6.078, 2431, 0.1742, 3082, 18.00, 1728],
        co2: [0.2474, 3410, 42.46, 2813, 0.0845, 3615, 851.0, 2025], h2s: [0.0250, 4568, 16.34, 3737, 0.0298, 4878, 87.2, 2633]
    };
    // Henry constants in water: Fernández-Prini, Alvarez and Harvey 2003
    var HEN = { co2: [-8.55445, 4.01195, 9.52345], h2s: [-4.51499, 5.23538, 4.42126] };
    function fin(v) { return typeof v === 'number' && isFinite(v); }
    function f(v, d) { return G.WTS_fmtNum ? G.WTS_fmtNum(v, d, d) : Number(v).toFixed(d); }

    function pSat(T) { var t = 1 - T / 647.096; return 22.064e6 * Math.exp(647.096 / T * (-7.85951783 * t + 1.84408259 * Math.pow(t, 1.5) - 11.7866497 * Math.pow(t, 3) + 22.6807411 * Math.pow(t, 3.5) - 15.9618719 * Math.pow(t, 4) + 1.80122502 * Math.pow(t, 7.5))); }
    function henry(k, T) { var c = HEN[k], r = T / 647.096, t = 1 - r; return pSat(T) * Math.exp(c[0] / r + c[1] * Math.pow(t, 0.355) / r + c[2] * Math.pow(r, -0.41) * Math.exp(t)); }

    // the gas without its water vapour, as arrays: one set for all temperatures of a solution
    function gasOf(y) {
        var T = G.WTS_gascomp && G.WTS_gascomp.TABLE, k, s = 0, g = { k: [], y: [], sq: [], m: [], tc: [], b: [], c: [] }; if (!T || !y) return null;
        for (k in T) if (k !== 'h2o' && fin(y[k]) && y[k] > 0) s += y[k]; if (!(s > 0)) return null;
        for (k in T) if (k !== 'h2o' && fin(y[k]) && y[k] > 0) { var c = T[k], pc = c.Pc * 1e5; g.k.push(k); g.y.push(y[k] / s); g.sq.push(Math.sqrt(0.42748 / pc) * R * c.Tc); g.m.push(0.48 + 1.574 * c.w - 0.176 * c.w * c.w); g.tc.push(c.Tc); g.b.push(0.08664 * R * c.Tc / pc); g.c.push(CAGE[k] || null); }
        g.B = 0; g.y.forEach(function (v, i) { g.B += v * g.b[i]; }); return g;
    }
    // Z³ − Z² + (A − B − B²) Z − A B = 0: closed form, two Newton steps
    function roots(A, B) {
        var q = A - B - B * B, r = -A * B, p = q - 1 / 3, h = -2 / 27 + q / 3 + r, d = h * h / 4 + p * p * p / 27, l = [], i, z, n;
        if (d >= 0) { n = Math.sqrt(d); l = [Math.cbrt(-h / 2 + n) + Math.cbrt(-h / 2 - n) + 1 / 3]; }
        else { n = 2 * Math.sqrt(-p / 3); z = Math.acos(Math.max(-1, Math.min(1, 3 * h / (p * n)))) / 3; for (i = 0; i < 3; i++) l.push(n * Math.cos(z - 2 * Math.PI * i / 3) + 1 / 3); }
        return l.map(function (x) { for (i = 0; i < 2; i++) { var s = 3 * x * x - 2 * x + q; if (s) x -= (((x - 1) * x + q) * x + r) / s; } return x; }).filter(function (x) { return x > B; });
    }
    function fugacity(g, T, p) {                      // Pa, all interaction constants 0. Of three volumes the one with the lowest Gibbs energy
        var n = g.y.length, a = 0, sa = [], i; for (i = 0; i < n; i++) { sa[i] = g.sq[i] * Math.abs(1 + g.m[i] * (1 - Math.sqrt(T / g.tc[i]))); a += g.y[i] * sa[i]; }      // √a
        var A = a * a * p / (R * R * T * T), B = g.B * p / (R * T), best = null;
        roots(A, B).forEach(function (Z) {
            var o = { Z: Z, f: [], G: 0 }, l1 = Math.log(Z - B), l2 = A / B * Math.log(1 + B / Z); for (var j = 0; j < n; j++) { var q = g.b[j] / g.B, ph = q * (Z - 1) - l1 - l2 * (2 * sa[j] / a - q); o.f[j] = g.y[j] * p * Math.exp(ph); o.G += g.y[j] * ph; }
            if (!best || o.G < best.G) best = o;
        }); return best;
    }
    // hydrate side minus water side; above 0 the hydrate is stable
    function balance(s, g, T, p, F) {
        var L = LAT[s], k = s === 'I' ? 0 : 4, S = 0, B = 0, x = 0, i, c; F = F || fugacity(g, T, p); if (!F) return null;
        for (i = 0; i < g.k.length; i++) { c = g.c[i]; if (c) { S += c[k] * 1e-3 / T * Math.exp(c[k + 1] / T) * F.f[i] / ATM; B += c[k + 2] * 1e-3 / T * Math.exp(c[k + 3] / T) * F.f[i] / ATM; } if (HEN[g.k[i]]) x += F.f[i] / henry(g.k[i], T); }
        var aw = 1 - Math.min(x / (1 + x), 0.2), hyd = L.s * Math.log(1 + S) + L.l * Math.log(1 + B);
        var wat = L.mu / (R * T0) - ((L.h + L.cp * T0) * (1 / T0 - 1 / T) - L.cp * Math.log(T / T0)) / R + L.v * p / (R * T) - Math.log(aw);
        return { F: hyd - wat, hydrate: hyd, water: wat, small: S, large: B, aw: aw, Z: F.Z, f: F.f };
    }
    function solve(g, p) {                            // the warmer of the two structures; null: none above 32 °F
        var best = null; ['I', 'II'].forEach(function (s) { var lo = T0, hi = 335, i, m; if (balance(s, g, lo, p).F < 0) return; for (i = 0; i < 40; i++) { m = (lo + hi) / 2; if (balance(s, g, m, p).F > 0) lo = m; else hi = m; } m = (lo + hi) / 2; if (!best || m > best.T) best = { T: m, str: s }; }); return best;
    }
    function range(y) {                               // what the measured gases do not cover: {errors, warnings}
        var E = [], W = [], q = function (k) { return fin(y && y[k]) ? y[k] : 0; }, s = 0, h = 0; if (!y || typeof y !== 'object' || !G.WTS_gascomp) return { errors: ['No gas composition'], warnings: W };
        Object.keys(y).forEach(function (k) { if (k !== 'h2o') s += q(k); }); Object.keys(CAGE).forEach(function (k) { h += q(k); }); if (!(s > 0)) return { errors: ['No gas composition'], warnings: W };
        if (h / s < 0.5) E.push('Less than half of this gas can form hydrates: the model is not made for it'); if ((q('co2') + q('n2')) / s > 0.75) E.push('CO2 and N2 are more than 75 mol % together: the model was not checked for such a gas');
        [['h2s', 0.32, 'H2S', 32], ['co2', 0.5, 'CO2', 50], ['n2', 0.25, 'N2', 25]].forEach(function (l) { if (q(l[0]) / s > l[1] + 1e-9) W.push(l[2] + ' is above ' + l[3] + ' mol %, beyond the measured gases.'); }); return { errors: E, warnings: W };
    }
    var MEMO = (typeof Map === 'function') ? new Map() : null;
    function thyd(o) {
        var y = o && o.y, p = Number(o && o.p_psia), r = range(y), out = { ok: false, t_F: null, T_K: null, str: null, below32: false, errors: r.errors, warnings: r.warnings };
        if (!(o && o.p_psia !== '' && o.p_psia != null && p > 0)) out.errors.push('The pressure has to be above 0 psia'); else if (p > P_MAX * (1 + 1e-9)) out.errors.push('Measured hydrate points end at ' + f(P_MAX, 0) + ' psia'); if (out.errors.length) return out;
        var g = gasOf(y), key = g.k.map(function (k, i) { return k + g.y[i].toPrecision(9); }).join() + '|' + p.toPrecision(9), s = MEMO && MEMO.get(key); if (s === undefined || !MEMO) { s = solve(g, p * PA); if (MEMO) { if (MEMO.size >= 64) MEMO['delete'](MEMO.keys().next().value); MEMO.set(key, s); } }
        out.ok = true; if (!s) { out.below32 = true; out.text = 'below 32 °F: ice, no liquid water'; return out; } out.T_K = s.T; out.t_F = s.T * 1.8 - 459.67; out.str = s.str; if (out.t_F > 90) out.warnings.push('Above 90 °F no hydrate was measured in such gases: extrapolated.'); return out;
    }
    function pressure(o) {
        var y = o && o.y, T = (Number(o && o.t_F) + 459.67) / 1.8, g = range(y).errors.length ? null : gasOf(y); if (!g || !(T >= T0 - 1e-6)) return null;
        var on = function (p) { return balance('I', g, T, p).F > 0 || balance('II', g, T, p).F > 0; }, lo = Math.log(1.5 * PA), hi = Math.log(P_MAX * PA), i, m; if (!on(Math.exp(hi))) return null; if (on(Math.exp(lo))) return 1.5; for (i = 0; i < 40; i++) { m = (lo + hi) / 2; if (on(Math.exp(m))) hi = m; else lo = m; } return Math.exp((lo + hi) / 2) / PA;
    }
    function curve(o) {
        var y = o.y, p0 = pressure({ y: y, t_F: 32 }), top = Math.min(o.pMax || P_MAX, P_MAX), n = o.n || 40, l = [], i, p, r; if (p0 == null || p0 >= top) return l; l.push({ p: p0, t_F: 32, str: null });
        for (i = 1; i <= n; i++) { p = p0 * Math.pow(top / p0, i / n); r = thyd({ y: y, p_psia: Math.min(p, top) }); if (r.ok && r.t_F != null) l.push({ p: Math.min(p, top), t_F: r.t_F, str: r.str }); } l[0].str = l[1] ? l[1].str : null; return l;
    }
    // what a page works with: t(psia) = the temperature with its allowance, null when there is none; say(psia) = why there is none, and what to add to it
    function source(y) {
        var a = allowance(y), look = function (p) { return thyd({ y: y, p_psia: p }); };
        return { a: a, sour: a > 5, t: function (p) { var r = look(p); return !r.ok ? null : (r.t_F == null ? 32 : r.t_F) + a; }, say: function (p) { var r = look(p); return { why: r.ok ? '' : r.errors.join('. '), ice: !!r.below32, notes: r.ok ? r.warnings.slice() : [] }; } };
    }
    function allowance(y) { return y && y.h2s >= 0.01 - 1e-12 ? 7 : 5; }

    G.WTS_hydcomp = { VERSION: VERSION, P_MAX: P_MAX, thyd: thyd, pressure: pressure, curve: curve, allowance: allowance, source: source, range: range, henry: henry, side: function (s, y, T, p) { return balance(s, gasOf(y), T, p); }, gas: function (y) { return gasOf(y); } };

    G.WTS_methods = G.WTS_methods || { queue: [] };
    var reg = G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); };
    reg({ key: 'hydrate.temp.vdwp', module: 'hydrate', title: 'Hydrate temperature from the gas composition (van der Waals and Platteeuw model)', status: 'provisional', kind: 'method', source: 'Munck, Skjold-Jørgensen and Rasmussen 1988; published measured points, 1941 to 1997', test: 'hydcomp.test.js HC1', usedBy: ['hydrate', 'cheminj', 'gaspvt'], isDefault: false, note: '1,019 measured points: 1.1 °F off on average, 38 of them in the test' });
    reg({ key: 'hydrate.temp.allowance', module: 'hydrate', title: 'Allowance added to the hydrate temperature from the composition: 5 °F, 7 °F from 1 mol % H2S', status: 'assumption', kind: 'assumption', source: 'covers 98.2 % of 1,019 measured points', test: 'hydcomp.test.js HC5', usedBy: ['hydrate', 'cheminj'], isDefault: false });
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, H = G.WTS_hydcomp; if (!H || !G.WTS_gascomp) return;
    var r = H.thyd({ y: { c1: 1 }, p_psia: 1000 }); if (!(Math.abs(r.t_F - 49.02) < 0.01) && typeof console !== 'undefined') console.error('[hydcomp self-test] FAILED: methane ' + r.t_F);
})();
