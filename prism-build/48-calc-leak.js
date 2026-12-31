// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 helper module (no page): WTS_leak — leak past a closed valve or plug (inflow test), release 6.8. The page is 49-calc-leakrate.js.
//
// PURPOSE
//   A closed volume is watched: pressure, temperature and time give the amount that came in, a straight line through the amounts the leak rate, and the
//   errors of gauge, temperature and volume how sure that is. Then the rate is held against a limit the user chose. Pure: no DOM, timers or storage.
//
// UNITS   psia (WTS_leak) or psig (input of WTS_leakrate_compute), °F, ft³, ft, minutes, scf. A gas amount is ALWAYS scf at 60 °F and 14.696 psia, whatever
//   the header says, because the published limits are on that base. 1 Sm³ here = 1 m³ at 15 °C and 101.325 kPa = 35.3828 scf.
//
// ONE BALANCE FOR EVERY FILLING (rows i, first row 0; V total, V_cap gas at the start, V_l0 = V − V_cap; c, α of the liquid; c_p of the pipe)
//     Vtot = V·[1 + c_p·(p − p0)]     Vliq = V_l0·[1 + α·(T − T0) − c·(p − p0)]     S = Vtot − Vliq
//     gas leaks:     G = scf(S) − scf(V_cap at p0, T0)          scf = S·F·p/(Z·T)·35.36132
//     liquid leaks:  L = S − the volume the first gas takes now  [ft³ at the conditions in the volume]
//   F = (e^S − 1)/S, S = 0.01875·γ·H/(Z·T): weight of the gas column of true vertical height H (H blank → F = 1).
//   For a volume full of gas at one temperature this is q[scf/h] = 2122·V/(T·t)·(p2/Z2 − p1/Z1), the formula of the subsurface valve standard; for a volume
//   full of liquid V·[(c + c_p)·Δp − α·ΔT].
// UNCERTAINTY   95 %, separate parts added as squares: scatter (Student t), one gauge step over the test, the unseen temperature change, the volume, the gas cap; with a pumped volume the gas
//   found in the liquid, when it was measured above the pressure of the test; with gas in the volume its factor Z. The gravity route misses the pseudo-critical temperature by 2 to 6.5 %
//   (more for a rich gas; found by comparing it with the composition route of 40-calc-gascomp.js), which moves the leak by up to about a quarter near 1,000 psi: zKnown() (ASSUMED).
//
// INTERFACE
//   WTS_leak = {VERSION, SM3, t95, column, scf, amounts, fitLine, leak, noLeakP, noLeakT, psi, scaleGas, plan, volume, limits(), limitOf, bubble, METHODS}
//   WTS_leakrate_compute(input, {fmt}) → {ok, errors:[{code, text, field, row}], warnings:[{code, text, block, info}], q, U, parts, limit, verdict, full, plan, …}
//     The plan part (what a test needs) is worked out without any reading. Every text comes from here; fmt writes the numbers (default: Field units).
//   Refusals L-1 … L-14, warnings W-1 … W-12, P-1, P-2 and the rules of the verdict V-1 … V-5: see compute().
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var RANK = 459.67, TSC = 519.67, PSC = 14.696, KSC = TSC / PSC;          // 35.36132 °R/psia
    var FT3_BBL = 5.614583, CM3_FT3 = 28316.846592, GAL_FT3 = 1728 / 231, E_STEEL = 30e6, K_COL = 0.01875;
    var SM3 = 518.67 / 519.67 * 0.028316846592;                              // m³ at 15 °C per scf at 60 °F, both at 14.696 psia
    var MAX_V = 50000, SHARE_MIN = 5;                                        // P-1: time to the pressure of the other side (min, ASSUMED)
    function fin(v) { return typeof v === 'number' && isFinite(v); }
    function num(v) { return v === '' || v == null ? NaN : Number(v); }

    // ── numbers of Student, 95 % two-sided; between two rows straight in 1/ν ──
    var T95 = [[1, 12.706], [2, 4.303], [3, 3.182], [4, 2.776], [5, 2.571], [6, 2.447], [7, 2.365], [8, 2.306], [9, 2.262], [10, 2.228], [12, 2.179], [15, 2.131], [20, 2.086], [30, 2.042], [60, 2.000], [120, 1.980]];
    function t95(nu) {
        if (nu < 1) return Infinity;
        for (var i = 0; i < T95.length; i++) { if (nu === T95[i][0]) return T95[i][1]; if (nu < T95[i][0]) { var a = T95[i - 1], b = T95[i], f = (1 / a[0] - 1 / nu) / (1 / a[0] - 1 / b[0]); return a[1] + f * (b[1] - a[1]); } }
        return 1.96 + (1.98 - 1.96) * 120 / nu;
    }
    // ── gas column: mean p/Z under the pressure ps at its top ──
    function column(ps, tF, H, sg, z) {
        if (!(H > 0)) { var Z0 = z(ps, tF); return { pMean: ps, Z: Z0, pz: ps / Z0, F: 1, S: 0 }; }
        var pm = ps, S = 0, F = 1, Z = z(ps, tF);
        for (var i = 0; i < 60; i++) { Z = z(pm, tF); S = K_COL * sg * H / (Z * (tF + RANK)); F = Math.expm1(S) / S; var n = ps * F; if (Math.abs(n - pm) < 1e-10 * pm) { pm = n; break; } pm = n; }
        return { pMean: pm, Z: Z, pz: pm / Z, F: F, S: S };
    }
    function scf(Vg, ps, tF, g, z) { return Vg * column(ps, tF, g.H, g.sg, z).pz / (tF + RANK) * KSC; }
    // rows [{t, p, T}]; v {V, cap, c, al, cp}; g {H, sg}; what 'gas' (scf) | 'liquid' (ft³ at the conditions of the volume)
    function amounts(rows, v, g, what, z) {
        var r0 = rows[0], Vl0 = v.V - v.cap, all = Vl0 <= 1e-12, N0 = v.cap > 0 ? scf(v.cap, r0.p, r0.T, g, z) : 0;
        return rows.map(function (r) {
            var Vt = v.V * (1 + (all ? 0 : v.cp) * (r.p - r0.p)), Vl = Vl0 * (1 + v.al * (r.T - r0.T) - v.c * (r.p - r0.p)), S = Vt - Vl;
            if (what === 'gas') return scf(S, r.p, r.T, g, z) - N0;
            return S - (v.cap > 0 ? N0 / KSC * (r.T + RANK) / column(r.p, r.T, g.H, g.sg, z).pz : 0);
        });
    }
    function fitLine(t, y) {
        var n = t.length, tm = 0, ym = 0, sxx = 0, sxy = 0, sse = 0, i; for (i = 0; i < n; i++) { tm += t[i]; ym += y[i]; } tm /= n; ym /= n;
        for (i = 0; i < n; i++) { sxx += (t[i] - tm) * (t[i] - tm); sxy += (t[i] - tm) * (y[i] - ym); }
        var b = sxy / sxx, a = ym - b * tm; for (i = 0; i < n; i++) { var d = y[i] - a - b * t[i]; sse += d * d; }
        var s = n > 2 ? Math.sqrt(sse / (n - 2)) : null; return { n: n, a: a, b: b, sxx: sxx, s: s, se: s === null ? null : s / Math.sqrt(sxx) };
    }
    // u {res psi, dT °F | null, V fraction, cap fraction}
    function leak(rows, v, g, what, u, z) {
        var y = amounts(rows, v, g, what, z), t = rows.map(function (r) { return r.t; }), L = fitLine(t, y), m = rows.length, last = rows[m - 1], dt = last.t - rows[0].t;
        function bump(k, d) { var q = rows.slice(), o = { t: last.t, p: last.p, T: last.T }; o[k] += d; q[m - 1] = o; return (amounts(q, v, g, what, z)[m - 1] - y[m - 1]) / d; }
        var dNdp = bump('p', 0.01), dNdT = bump('T', 0.01), uFit = L.se === null ? 0 : t95(L.n - 2) * L.se, uRes = Math.abs(dNdp) * u.res / dt, uT = u.dT == null ? null : Math.abs(dNdT) * u.dT / dt, uV = Math.abs(L.b) * u.V;
        // gas over liquid: the error of the gas volume at the start is a part of its own; it moves the result almost one to one
        var uCap = u.cap > 0 && v.cap > 0 && v.cap < v.V ? Math.abs(fitLine(t, amounts(rows, { V: v.V, cap: Math.min(v.V, v.cap * (1 + u.cap)), c: v.c, al: v.al, cp: v.cp }, g, what, z)).b - L.b) : 0;
        return { y: y, fit: L, q: L.b, dNdp: dNdp, dNdT: dNdT, uFit: uFit, uRes: uRes, uT: uT, uV: uV, uCap: uCap, U: Math.sqrt(uFit * uFit + uRes * uRes + (uT || 0) * (uT || 0) + uV * uV + uCap * uCap), dt: dt, total: L.b * dt };
    }
    // how well the pseudo-critical temperature is known from a gravity, as a fraction. yh: gravity of the hydrocarbon part
    function zKnown(yh) { return Math.max(0.025, Math.min(0.065, 0.03 + 0.13 * ((fin(yh) ? yh : 0.65) - 0.65))); }
    // root between a and b by halving; NaN when there is none between them
    function bis(f, a, b) {
        var fa = f(a), fb = f(b), i, m, fm; if (!isFinite(fa) || !isFinite(fb) || (fa > 0) === (fb > 0)) return fa === 0 ? a : fb === 0 ? b : NaN;
        for (i = 0; i < 200; i++) { m = (a + b) / 2; fm = f(m); if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m; if (Math.abs(b - a) < 1e-10 * Math.max(1, Math.abs(b))) break; }
        return (a + b) / 2;
    }
    // the pressure at the last temperature with nothing gone in or out; the temperature that alone gives the last pressure
    function noLeakP(rows, v, g, what, z) { var r0 = rows[0], T = rows[rows.length - 1].T; return bis(function (p) { return amounts([r0, { t: 1, p: p, T: T }], v, g, what, z)[1]; }, Math.min(1, r0.p * 0.2), r0.p * 5 + 5000); }
    function noLeakT(rows, v, g, what, z) {
        var r0 = rows[0], p = rows[rows.length - 1].p, f = function (T) { return amounts([r0, { t: 1, p: p, T: T }], v, g, what, z)[1]; }, f0 = f(r0.T), s, a = r0.T, b, k;
        if (f0 === 0) return r0.T;
        for (s = -1; s <= 1; s += 2) { a = r0.T; for (k = 0; k < (s > 0 ? 20 : 6); k++) { b = a + 10 * s; var fb = f(b); if (!isFinite(fb)) break; if ((fb > 0) !== (f0 > 0)) return bis(f, Math.min(a, b), Math.max(a, b)); a = b; } }      // from −60 to +200 °F around the first reading, as far as the gas correlation goes
        return NaN;
    }
    // flow function of a nozzle, r = p2/p1
    function psi(r, k) { var rc = Math.pow(2 / (k + 1), k / (k - 1)); return { rc: rc, sonic: r <= rc, v: r <= rc ? Math.pow(2 / (k + 1), (k + 1) / (2 * (k - 1))) : Math.sqrt(2 / (k - 1) * (Math.pow(r, 2 / k) - Math.pow(r, (k + 1) / k))) }; }
    // factor of a gas rate from the state a to the state b {p1, p2, T}: a fixed small opening and a tight seep
    function scaleGas(a, b, k, z) {
        var o = function (x) { return x.p1 * psi(x.p2 / x.p1, k).v / Math.sqrt(z(x.p1, x.T) * (x.T + RANK)); }, l = function (x) { return (x.p1 * x.p1 - x.p2 * x.p2) / (z((x.p1 + x.p2) / 2, x.T) * (x.T + RANK)); };
        return { nozzle: o(b) / o(a), seep: l(b) / l(a) };
    }
    function plan(p0, T, v, g, what, qLim, res, dT, f, z, sign) {
        var A = { t: 0, p: p0, T: T }, s = sign || 1, y = function (p, TT) { return amounts([A, { t: 1, p: p, T: TT }], v, g, what, z)[1]; }, dNdp = y(p0 + 0.01, T) / 0.01, dNdT = y(p0, T + 0.01) / 0.01, nr = dNdp * res, nT = Math.abs(dNdT) * (dT || 0);
        return { dNdp: dNdp, dNdT: dNdT, rise: qLim / dNdp, tGauge: nr / (f * qLim), tNeed: Math.sqrt(nr * nr + nT * nT) / (f * qLim), pAt: function (tm) { return tm === 0 ? p0 : s > 0 ? bis(function (p) { return y(p, T) - qLim * tm; }, p0, 25000) : bis(function (p) { return y(p, T) + qLim * tm; }, Math.min(1, p0 * 0.2), p0); }, tTo: function (p) { return s * y(p, T) / qLim; } };
    }
    // one bubble: a measured glass (ml for k bubbles), a diameter (mm), or the bore of the hose (in) by surface tension against buoyancy → ml
    function bubble(o) {
        if (o.ml > 0 && o.k > 0) return { ml: o.ml / o.k, how: 'measured' };
        if (o.d_mm > 0) return { ml: Math.PI / 6 * Math.pow(o.d_mm / 10, 3), d_mm: o.d_mm, how: 'size' };
        if (o.hose_in > 0) { var d = Math.cbrt(6 * o.hose_in * 0.0254 * 0.0725 / ((998.6 - 1.2) * 9.80665)); return { ml: Math.PI / 6 * d * d * d * 1e6, d_mm: d * 1e3, how: 'hose' }; }
        return null;
    }

    // ── the limits offered (source as it is quoted in the open) ──
    // gas in scf/min, liq in cm³/min; own unit where the source has another one
    var LIMITS = [
        { key: 'us_sssv', label: '15 scf/min or 400 cm³/min: US rule, downhole safety valve, plug', short: 'US rule 30 CFR 250.880(c)', gas: { v: 15, u: 'scf/min' }, liq: { v: 400, u: 'cm3/min' }, suits: ['sssv', 'plug'],
            source: '30 CFR 250.880(c): repair or replace above 400 cubic centimetres a minute of liquid or 15 standard cubic feet a minute of gas. Surface-controlled subsurface safety valve, tubing plug, injection valve, flowline check valve' },
        { key: 'us_ssv', label: 'No flow: US rule, surface safety valve', short: 'US rule 30 CFR 250.880(c), surface valves', zero: true, suits: ['treevalve'], source: '30 CFR 250.880(c): repair or replace at once when any gas or liquid flow is seen' },
        { key: 'no_dhsv', label: '0.42 Sm³/min or 0.4 L/min: Norwegian practice, downhole safety valve', short: 'NORSOK D-010, quoted second hand: check your edition', gas: { v: 0.42, u: 'Sm3/min' }, liq: { v: 0.4, u: 'L/min' }, suits: ['sssv'], source: 'NORSOK D-010 after API RP 14B, as quoted in a public review of 2014. Check your edition' },
        { key: 'zero', label: 'Zero leak: company policy', short: 'Company policy', zero: true, suits: [], source: 'company policy' },
        { key: 'own', label: 'Own limit', short: 'Own limit', suits: [], source: '' }];
    var UNITS = { 'scf/min': ['gas', 1, 'scf/min'], 'scf/h': ['gas', 1 / 60, 'scf/h'], 'Sm3/min': ['gas', 1 / SM3, 'Sm³/min'], 'Sm3/h': ['gas', 1 / SM3 / 60, 'Sm³/h'],
        'cm3/min': ['liquid', 1 / CM3_FT3, 'cm³/min'], 'L/min': ['liquid', 1000 / CM3_FT3, 'L/min'], 'L/h': ['liquid', 1000 / CM3_FT3 / 60, 'L/h'], 'gal/h': ['liquid', 1 / GAL_FT3 / 60, 'gal/h'], 'bbl/d': ['liquid', FT3_BBL / 1440, 'bbl/d'] };      // → scf/min or ft³/min
    function limits() { return LIMITS.map(function (l) { return JSON.parse(JSON.stringify(l)); }); }
    // → {key, q (native, null = zero leak), v, u, label, source} | {err}
    function limitOf(o, what) {
        var l = null; LIMITS.forEach(function (x) { if (o && x.key === o.key) l = x; }); if (!l) return null;
        var out = { key: l.key, label: l.short, source: l.source, q: null, zero: !!l.zero, det: null }, U = UNITS[o.u], d = num(o.det);
        if (l.zero) { if (!(d > 0)) return out; if (!U) return { err: 'L-11', field: 'limU', text: 'Choose the unit of the leak that may stay hidden' }; if (U[0] !== what) return { err: 'L-11', field: 'limU', text: 'The leak that may stay hidden is given in ' + U[2] + ', a unit for ' + U[0] + ', but ' + what + ' leaks here. Choose a unit for ' + what }; out.det = { v: d, u: U[2], q: d * U[1] }; return out; }
        if (l.key === 'own') {
            var v = num(o.v); if (!(v > 0)) return { err: 'L-12', field: 'limV', text: 'Own limit: enter its value, above 0. For no leak at all choose “Zero leak”' }; if (!U) return { err: 'L-11', field: 'limU', text: 'Own limit: choose its unit' };
            if (U[0] !== what) return { err: 'L-11', field: 'limU', text: 'The limit is given in ' + U[2] + ', a unit for ' + U[0] + ', but ' + what + ' leaks here. There is no conversion between them: enter a limit for ' + what };
            var s = String(o.src == null ? '' : o.src).trim(); if (!s) return { err: 'L-12', field: 'limSrc', text: 'Own limit: say where it comes from (procedure, clause, revision). It is printed on the report' }; out.v = v; out.u = U[2]; out.q = v * U[1]; out.source = s; return out;
        }
        var g = what === 'gas' ? l.gas : l.liq; out.v = g.v; out.u = UNITS[g.u][2]; out.q = g.v * UNITS[g.u][1]; return out;
    }

    // ── the closed volume from its pieces ──
    // o {mode:'typed'|'sizes', V, rows:[{n, kind:'in'|'ann', id, od, wall, iwall, top, bot}], extra, capmd}
    // → {ok, V, rows:[{n, V}], extra, cp (1/psi, mean over the volume with known sizes), cpKnown (share), top, bot, cap | null, errors}
    function volume(o, w) {
        w = w || words(FIELD); var E = [], out = { ok: false, V: NaN, rows: [], extra: 0, cp: 0, cpKnown: 0, top: null, bot: null, cap: null, errors: E }, T = G.WTS_tubulars, K = (T && T.BBL_PER_FT_PER_IN2) || 1 / 1029.4, S = 0, W = 0, C = 0, last = [];
        function err(code, text, field, row) { E.push({ code: code, text: text, field: field, row: row }); }
        if (o.mode === 'typed') { var v = num(o.V); if (!(v > 0)) err('L-1', 'Enter the closed volume', 'V'); else if (v > MAX_V) err('L-1', 'The closed volume is above ' + w.vol(MAX_V) + ': check the unit', 'V'); out.V = v; out.ok = !E.length; return out; }
        var X = num(o.extra), rows = (o.rows || []).filter(function (r) { return r && [r.id, r.od, r.top, r.bot].some(function (x) { return !isNaN(num(x)); }); });
        if (fin(X) && X < 0) err('L-1', 'The extra volume cannot be below 0', 'extra'); X = fin(X) && X > 0 ? X : 0;
        rows.forEach(function (r, i) {
            var n = r.n || i + 1, id = num(r.id), od = num(r.od), a = num(r.top), b = num(r.bot), ann = r.kind === 'ann', bad = E.length, w = num(r.wall), iw = num(r.iwall);
            if (!(id > 0)) err('L-8', 'Row ' + n + ': the inside diameter is missing', 'id', n); if (ann && !(od > 0)) err('L-8', 'Row ' + n + ': the outside diameter of the inner pipe is missing', 'od', n);
            if (isNaN(a)) err('L-8', 'Row ' + n + ': the top depth is missing', 'top', n); if (isNaN(b)) err('L-8', 'Row ' + n + ': the bottom depth is missing', 'bot', n);
            if (a < 0) err('L-8', 'Row ' + n + ': the top depth is below 0', 'top', n); if (b <= a) err('L-8', 'Row ' + n + ': the bottom depth has to be deeper than the top', 'bot', n);
            if (ann && id > 0 && od > 0 && od >= id) err('L-8', 'Row ' + n + ': the inner pipe does not fit into the outer pipe', 'od', n);
            if (E.length > bad) return;
            last.forEach(function (q) { if (q.ann === ann && a < q.b - 1e-6 && b > q.a + 1e-6) err('L-8', 'Row ' + n + ' overlaps row ' + q.n, 'top', n); }); last.push({ ann: ann, a: a, b: b, n: n });
            var A = id * id - (ann ? od * od : 0), dV = A * K * FT3_BBL * (b - a), cp = null; S += dV; out.rows.push({ n: n, V: dV, ann: ann, top: a, bot: b, perFt: A * K * FT3_BBL });
            if (!ann) cp = w > 0 ? id / (E_STEEL * w) : null; else if (w > 0) { var f = G.WTS_wp_integrity && G.WTS_wp_integrity.apb; cp = iw > 0 && f && f.compliance ? f.compliance({ id: id, wall: w }, { od: od, wall: iw }, 'thin') : id * id * id / w / (E_STEEL * A); }      // without the wall of the inner pipe only the outer one counts
            if (cp !== null) { W += dV; C += cp * dV; }
            if (out.top === null || a < out.top) out.top = a; if (out.bot === null || b > out.bot) out.bot = b;
        });
        out.extra = X; out.V = S + X; out.cp = W > 0 ? C / W : 0; out.cpKnown = S + X > 0 ? W / (S + X) : 0;
        if (!E.length && !(out.V > 0)) err('L-1', 'Enter the closed volume: its pipe sizes and depths, or a typed volume', 'V'); if (out.V > MAX_V) err('L-1', 'The closed volume is above ' + w.vol(MAX_V) + ': check sizes and depths', 'V');
        var m = num(o.capmd); if (fin(m)) { if (!out.rows.length || m < out.top || m > out.bot) err('L-7', 'The liquid level has to stand inside the volume', 'capmd'); else out.cap = X + out.rows.reduce(function (s, r) { return s + r.perFt * Math.max(0, Math.min(m, r.bot) - r.top); }, 0); }
        out.ok = !E.length; return out;
    }

    // ── words: Field units; the page gives its own writer for Metric and 1,5 ──
    function sig(v, n) { if (!fin(v)) return '—'; if (v === 0) return '0'; var a = Math.abs(v), d = Math.max(0, Math.min(8, (n || 3) - 1 - Math.floor(Math.log(a) / Math.LN10 + 1e-12))); var t = String(+v.toFixed(d)); return a >= 1000 ? t.replace(/\B(?=(\d{3})+(?!\d))/g, ',') : t; }
    var FIELD = {
        num: sig, up: function (v, n) { var a = Math.abs(v), k = a > 0 ? Math.pow(10, (n || 3) - 1 - Math.floor(Math.log(a) / Math.LN10 + 1e-12)) : 1; return Math.ceil(v * k - 1e-9) / k; },
        rate: function (q, gas) { var c = q * CM3_FT3; return gas ? { v: q, u: 'scf/min' } : Math.abs(c) > 1000 ? { v: c / 1000, u: 'L/min' } : { v: c, u: 'cm³/min' }; },
        p: function (v) { return { v: v, u: 'psi' }; }, dT: function (v) { return { v: v, u: '°F' }; }, T: function (v) { return { v: v, u: '°F' }; }, vol: function (v) { return { v: v, u: 'ft³' }; }
    };
    function words(F, sys) {
        var w = { F: F };
        w.rate = function (q, gas, up) { var r = F.rate(q, gas); return F.num(up ? F.up(r.v, 3) : r.v, 3) + ' ' + r.u; };
        // two rates in one unit, with as many figures as it takes to tell them apart
        w.pair = function (a, b, gas, up) { var r = F.rate(b, gas), k = r.v / b, n = 3, x, y; do { x = F.num(up ? F.up(a * k, n) : a * k, n); y = F.num(b * k, Math.max(n, 3)); n++; } while (x === y && n < 7 && Math.abs(a - b) > 1e-6 * Math.abs(b)); return [x, y + ' ' + r.u]; };
        w.p = function (v, d) { var r = F.p(v); return F.num(r.v, d || (Math.abs(r.v) >= 1000 ? 4 : 3)) + ' ' + r.u; };
        w.T = function (v) { var r = F.T(v); return F.num(r.v, 3) + ' ' + r.u; }; w.vol = function (v) { var r = F.vol(v); return F.num(r.v, 4) + ' ' + r.u; };
        w.min = function (t) { return t > 2880 ? F.num(t / 1440, 3) + ' days' : t >= 120 ? F.num(t / 60, 3) + ' h' : t < 1 ? F.num(t * 60, 2) + ' s' : F.num(t, t < 10 ? 2 : 3) + ' min'; };
        return w;
    }

    // ── the whole calculation ─────────────────────────────────────────
    // input {what, mode:'press'|'flow'|'bubble', fill:'gas'|'liquid'|'cap', leak:'gas'|'liquid', dir:'in'|'out', psrc (psig), sg, co2, h2s, n2, T, dT, res, uV, ucap, from, to,
    //   rows:[{n, t, p (psig), T, v (cumulative: ft³ of gas, gal of liquid)}], pm (psig), tm, vstep, um, bub:{n, min, d_mm, ml, k, hose_in}, vol:{see volume}, H, cap, liq:'water'|'other', c, al, dVp (gal), dpp, dp0,
    //   lim:{key, v, u, src, det}, full:{p1, p2}, pl:{p, T, f}, patm}
    function compute(i, o) {
        i = i || {}; var F = Object.assign({}, FIELD, (o && o.fmt) || {}), w = words(F), E = [], W = [], atm = i.patm > 0 ? i.patm : PSC, sg = fin(num(i.sg)) ? num(i.sg) : 0.65, co2 = num(i.co2) || 0, h2s = num(i.h2s) || 0, n2 = num(i.n2) || 0, mode = i.mode || 'press', gas = i.leak === 'gas', out = i.dir === 'out' && mode === 'press', zBad = null, zSay = {};
        var R = { ok: false, errors: E, warnings: W, mode: mode, gas: gas, atm: atm, q: null, verdict: null, full: null, plan: null, vol: null };
        function err(code, text, field, row) { E.push({ code: code, text: text, field: field, row: row }); }
        function warn(code, text, block, info) { W.push({ code: code, text: text, block: !!block, info: !!info }); }
        function z(p, t) { var a = G.WTS_gaspvt_z({ sg: sg, p: p, t: t, co2: co2, h2s: h2s, n2: n2 }); if (!a.ok) { zBad = zBad || (a.tpcF != null ? 'The gas correlation does not apply below the pseudo-critical temperature of this gas, ' + w.T(a.tpcF) + ': check temperature and gravity' : a.errors && a.errors[0]) || 'the gas correlation does not apply'; return NaN; } (a.warnings || []).forEach(function (x) { zSay[String(x).replace(/[-\d.,]+/g, '#')] = x; }); return a.z; }
        function kOf(t) { return G.WTS_gaspvt_k(sg, t, co2 / 100, h2s / 100, n2 / 100); }      // that engine takes mole fractions, WTS_gaspvt_z takes mol %
        if (typeof G.WTS_gaspvt_z !== 'function') { err('NO_ENGINE', 'The gas property engine is not loaded'); return R; }

        // the volume and what is in it: for the test and for the plan
        var vo = i.vol || {}, hasV = vo.mode === 'typed' ? !isNaN(num(vo.V)) : (vo.rows || []).some(function (r) { return r && [r.id, r.od, r.top, r.bot].some(function (x) { return !isNaN(num(x)); }); }) || num(vo.extra) > 0, vol = hasV || mode === 'press' ? volume(vo, w) : null, fill = i.fill, H = num(i.H) > 0 && fill !== 'liquid' ? num(i.H) : 0, g = { H: H, sg: sg }, cap = NaN;
        R.vol = vol;
        if (fill === 'cap') { cap = num(i.cap); if (!fin(cap) && vol && vol.cap !== null) cap = vol.cap; }
        function props(p, T, who) {                      // compressibility and expansion of the liquid
            if (i.liq === 'other') { var c = num(i.c), al = num(i.al); if (!(c > 0)) err('L-6', 'Other liquid: enter its compressibility', 'c'); if (!fin(al)) err('L-6', 'Other liquid: enter its thermal expansion', 'al'); return { c: c, alpha: al }; }
            var f = G.WTS_wp_integrity && G.WTS_wp_integrity.apb && G.WTS_wp_integrity.apb.props, a = f ? f(Math.max(p, 1), T) : null; if (!a || !a.ok) { err('NO_ENGINE', 'The water properties are not loaded'); return { c: NaN, alpha: NaN }; }
            if (who !== 'plan') (a.warnings || []).forEach(function () { warn('W-10', 'The water data end at ' + w.T(260) + ' and ' + w.p(5000) + ': the values of the edge are used.'); }); return a;
        }
        function space(p, T, who) {                      // → v for amounts() at the mean conditions p (psia), T, or null
            if (!vol || !vol.ok || !fill) return null; if (fill === 'gas') return { V: vol.V, cap: vol.V, c: 0, al: 0, cp: 0 };
            var x = props(p, T, who); return { V: vol.V, cap: fill === 'cap' ? cap : 0, c: x.c, al: x.alpha, cp: vol.cp };
        }
        // stiffness: the volume pumped for a rise of pressure. All three or none
        var dVp = num(i.dVp), dpp = num(i.dpp), dp0 = num(i.dp0), nS = [dVp, dpp, dp0].filter(fin).length, stiff = null;
        function stiffness() {
            if (fill !== 'liquid' || mode !== 'press' || !nS) return; [['dVp', dVp, 'the volume pumped'], ['dpp', dpp, 'the rise of pressure'], ['dp0', dp0, 'the pressure it started from']].forEach(function (x) { if (!fin(x[1])) err('L-14', 'Pumped volume: ' + x[2] + ' is missing (all three or none)', x[0]); });
            if (nS < 3) return; if (!(dVp > 0)) err('L-14', 'Pumped volume: it has to be above 0', 'dVp'); if (!(dpp > 0)) err('L-14', 'Pumped volume: the rise of pressure has to be above 0', 'dpp'); if (dVp > 0 && dpp > 0 && vol && vol.ok) stiff = { c: dVp / GAL_FT3 / (vol.V * dpp), p: dp0 + dpp / 2 + atm, pp: (dp0 + atm) * (dp0 + dpp + atm) };
        }

        var lim = i.lim && i.lim.key && i.leak ? limitOf(i.lim, i.leak) : null;
        // ── plan: before any reading ──
        planPart();
        // ── the test ──
        E.length = 0; W.length = 0; zSay = {}; zBad = null;
        var used = (i.rows || []).filter(function (r) { return r && [r.t, mode === 'flow' ? r.v : r.p, mode === 'press' ? r.T : null].some(function (x) { return !isNaN(num(x)); }); }).map(function (r, k) { return { n: r.n || k + 1, t: num(r.t), p: num(r.p), T: num(r.T), v: num(r.v) }; });
        R.empty = mode === 'bubble' ? isNaN(num((i.bub || {}).n)) && isNaN(num((i.bub || {}).min)) : !used.length;
        if (R.empty) return R;
        if (!i.leak) err('L-9', 'Choose what leaks: gas or liquid', 'leak'); else if (mode === 'bubble' && !gas) err('L-9', 'Bubbles are gas: choose gas under “What leaks”', 'leak');
        if (mode === 'press' && !fill) err('L-9', 'Choose what the volume is filled with', 'fill');
        if (vol) vol.errors.forEach(function (e) { E.push(e); });
        if (fill === 'cap') { if (!fin(cap)) { if (mode === 'press') err('L-7', 'Gas over liquid: enter the gas volume at the start, or the depth of the liquid level', 'cap'); } else if (!(cap > 0) || (vol && vol.ok && cap > vol.V)) err('L-7', cap > 0 ? 'The gas volume at the start is larger than the closed volume' : 'The gas volume at the start has to be above 0', 'cap'); }
        if (lim && lim.err) { err(lim.err, lim.text, lim.field); lim = null; }
        if (mode !== 'bubble') {
            used.forEach(function (r, k) {
                var what = mode === 'flow' ? 'volume' : 'pressure', y = mode === 'flow' ? r.v : r.p; if (isNaN(r.t)) err('L-2', 'Reading ' + r.n + ': the time is missing', 't', r.n); if (isNaN(y)) err('L-2', 'Reading ' + r.n + ': the ' + what + ' is missing', mode === 'flow' ? 'v' : 'p', r.n);
                if (k && r.t <= used[k - 1].t) err('L-3', 'Reading ' + r.n + ': the time is not later than the one above it', 't', r.n); if (mode === 'press' && r.p + atm <= 0) err('L-4', 'Reading ' + r.n + ': the pressure is below vacuum', 'p', r.n);
            });
            if (E.length) return R;
            var a0 = num(i.from), b0 = num(i.to); if (fin(a0) && fin(b0) && a0 >= b0) { err('L-10', 'Use readings from … to: the first time has to be before the last', 'from'); return R; }
            var all = used; used = used.filter(function (r) { return !(r.t < a0) && !(r.t > b0); }); R.left = all.length - used.length;
            if (used.length < 2) { err(all.length < 2 ? 'L-2' : 'L-10', all.length < 2 ? 'Two readings are needed at least' : 'Fewer than two readings are left between the two times', all.length < 2 ? 't' : 'from', 2); return R; }
        }
        if (mode === 'press') pressPart(all); else flowPart();
        if (E.length) return R;
        finish(); return R;

        function pressPart(all) {
            // temperatures: measured ones straight in time between them, or one mean value for all; never both
            var has = all.filter(function (r) { return fin(r.T); }), T0 = num(i.T); R.measT = has.length > 0; R.tGaps = 0;
            if (has.length) used.forEach(function (r) { if (fin(r.T)) return; var a = null, b = null; has.forEach(function (x) { if (x.t < r.t) a = x; else if (!b && x.t > r.t) b = x; }); if (!a || !b) { if (!R.t13) err('L-13', 'Reading ' + r.n + ' has no temperature and none stands ' + (a ? 'after' : 'before') + ' it: give the first and the last reading one, or empty the column', 'T', r.n); R.t13 = true; } else { r.T = a.T + (b.T - a.T) * (r.t - a.t) / (b.t - a.t); r.est = true; R.tGaps++; } });
            else if (!fin(T0)) err('L-13', 'Enter the mean temperature of the volume, or a temperature with the readings', 'T'); else used.forEach(function (r) { r.T = T0; });
            stiffness(); if (E.length) return;
            var rows = used.map(function (r) { return { n: r.n, t: r.t, p: r.p + atm, T: r.T, est: r.est }; }), n = rows.length, r0 = rows[0], rl = rows[n - 1], v = space((r0.p + rl.p) / 2, (r0.T + rl.T) / 2), u = { res: num(i.res) >= 0 ? num(i.res) : 1, dT: fin(num(i.dT)) ? num(i.dT) : null, V: (num(i.uV) >= 0 ? num(i.uV) : 2) / 100, cap: fill === 'cap' ? (num(i.ucap) >= 0 ? num(i.ucap) : 20) / 100 : 0 };
            if (E.length) return; var calc = v.c + v.cp, soft = 0; R.c = v.c; R.al = v.al; R.cp = v.cp;
            if (stiff) { var pc = props(stiff.p, (r0.T + rl.T) / 2, 'plan'); soft = Math.max(0, stiff.c - (fin(pc.c) ? pc.c : 0) - vol.cp) * Math.max(0, stiff.pp / (r0.p * rl.p) - 1); v.c = stiff.c; v.cp = 0; }
            var L = leak(rows, v, g, i.leak, u, z); if (zBad || !fin(L.q)) { err('L-5', zBad ? zBad.replace(/\.$/, '') : 'The amounts could not be worked out from these values', 'T'); return; }
            // gas in the liquid, measured above the pressure of the test: its share of the softness grows with 1/p². The leak reads low by that much: a part of its own
            if (soft > 0) { var L2 = leak(rows, { V: v.V, cap: 0, c: v.c + soft, al: v.al, cp: 0 }, g, i.leak, u, z); L.uCap = Math.abs(L2.q - L.q); L.U = Math.sqrt(L.U * L.U + L.uCap * L.uCap); }
            if (v.cap > 0) {                        // the gas factor: the same readings with the pseudo-critical temperature a little higher and lower
                var keep = [zBad, zSay], pcr = G.WTS_gaspvt_pseudoCriticals ? G.WTS_gaspvt_pseudoCriticals(sg, co2 / 100, h2s / 100, n2 / 100) : null, x = zKnown(pcr && pcr.sgHc), tt0 = rows.map(function (r) { return r.t; }), both = 0; zSay = {}; L.uZ = 0;
                [1 + x, 1 - x].forEach(function (f) { var qz = fitLine(tt0, amounts(rows, v, g, i.leak, function (p, T) { return z(p, (T + RANK) / f - RANK); })).b; if (fin(qz)) { both++; L.uZ = Math.max(L.uZ, Math.abs(qz - L.q)); } });
                zBad = keep[0]; zSay = keep[1]; L.U = Math.sqrt(L.U * L.U + L.uZ * L.uZ); if (both < 2) warn('W-13', 'This gas is close to the temperature where a part of it turns liquid: its Z is not known well enough here, and the leak can be larger than shown.', true);
            }
            var s = out ? -1 : 1; R.rows = rows; R.v = v; R.g = g; R.y = L.y; R.fit = L.fit; R.q = s * L.q; R.U = L.U; R.parts = { fit: L.uFit, res: L.uRes, T: L.uT, V: L.uV, cap: L.uCap, Z: L.uZ || 0 }; R.dt = L.dt; R.total = s * L.total; R.dNdp = L.dNdp; R.dNdT = L.dNdT; R.scatter = L.fit.s === null ? null : Math.abs(L.fit.s / L.dNdp); R.out = out;
            var zs = zBad, zk = zSay; zSay = {}; R.pNo = noLeakP(rows, v, g, i.leak, z) - atm; R.tNo = noLeakT(rows, v, g, i.leak, z); zBad = zs; zSay = zk; R.dTstar = R.tNo - r0.T; R.tNoSide = fin(R.tNo) ? 0 : ((rl.p > r0.p) ? 1 : -1);
            R.rise = rl.p - r0.p; R.thermal = Math.abs(R.rise) > 1e-9 && fin(R.pNo) ? (R.pNo + atm - r0.p) / R.rise : null; R.pl = rl.p; R.pf = r0.p; R.pm = (r0.p + rl.p) / 2; R.Tm = (r0.T + rl.T) / 2;
            // the lines of the chart: amount → pressure at one time
            R.pOf = function (N, T, near) { var a = near, b, f = function (p) { return amounts([r0, { t: 1, p: p, T: T }], v, g, i.leak, z)[1] - N; }, fa = f(a), k; if (Math.abs(fa) < 1e-9) return a; b = a - fa / L.dNdp; for (k = 0; k < 40; k++) { if (!(b > 0.5)) b = (a + 0.5) / 2; var fb = f(b); if (!fin(fb)) return NaN; if (Math.abs(b - a) < 1e-3 || fb === fa) break; var c = b - fb * (b - a) / (fb - fa); a = b; fa = fb; b = c; } return b > 0.5 ? b : NaN; };
            // W-6: gas in a liquid-filled volume; the stiffness counts at its own pressure
            if (stiff) {
                var ps = props(stiff.p, R.Tm, 'plan'), base = (fin(ps.c) ? ps.c : 0) + vol.cp, ratio = stiff.c / calc, share = (stiff.c - base) * stiff.p; R.stiff = { c: stiff.c, ratio: ratio, gas: share, p: stiff.p };
                if (ratio > 1.25) { warn('W-6', 'The volume is ' + F.num(ratio, 2) + ' times softer than liquid alone: there is gas in it (about ' + F.num(100 * share, 2) + ' % of the volume). The measured value is used.');
                    if (stiff.p > 1.25 * R.pm) warn('W-6b', 'The volume was pumped at a higher pressure than the test. Gas is much softer at the lower pressure, the leak reads too low.', true); }
                else if (ratio < 0.8) warn('W-6b', 'The volume is stiffer than liquid alone can be: check the volume, the pumped amount and the pressures.', true);
            } else if (fill !== 'gas') { if (vol.cpKnown < 0.999 && 4e-7 > 0.03 * (calc + v.cap / (v.V * R.pm))) warn('W-11', 'The stretch of the pipe is not counted for ' + (vol.cpKnown > 0 ? 'a part of the volume' : 'this volume') + ' (its wall is not known): the leak reads ' + (fill === 'liquid' ? 'about 10 % low.' : 'a little low.')); }
            if (vol.bot - vol.top > 500 && !H && fill === 'gas') warn('W-8', 'Weight of the gas column not counted: the leak reads a little low. Enter its height on Volume.');
            if (R.measT && rows.some(function (r) { return r.T !== r0.T; })) { var q0 = s * leak(rows.map(function (r) { return { t: r.t, p: r.p, T: r0.T }; }), v, g, i.leak, u, z).q; R.q0 = q0; if (Math.abs(R.q - q0) > Math.abs(R.q)) warn('W-7', 'The thermal part is larger than the leak part. Wait until the temperature is steady and test again.', true); }
        }
        function flowPart() {
            var pm = fin(num(i.pm)) ? num(i.pm) : 0, tm = fin(num(i.tm)) ? num(i.tm) : 60, pa = pm + atm, k = 1, dt, q, um = (num(i.um) >= 0 ? num(i.um) : 2) / 100, dT = fin(num(i.dT)) ? num(i.dT) : null, T = num(i.T); if (pa <= 0) { err('L-4', 'The pressure at the meter is below vacuum', 'pm'); return; }
            if (gas) { var Zm = pm > 100 ? z(pa, tm) : 1; if (zBad) { err('L-5', zBad.replace(/\.$/, ''), 'tm'); return; } k = pa / PSC * TSC / (tm + RANK) / Zm; R.zMeter = Zm; }
            R.kMeter = k; R.parts = {};
            if (mode === 'flow') {
                var c = gas ? 1 : 1 / GAL_FT3, L = fitLine(used.map(function (r) { return r.t; }), used.map(function (r) { return (r.v - used[0].v) * c * k; })), st = num(i.vstep) >= 0 ? num(i.vstep) : 0; dt = used[used.length - 1].t - used[0].t; q = L.b;
                R.rows = used; R.fit = L; R.y = used.map(function (r) { return (r.v - used[0].v) * c * k; }); R.parts.fit = L.se === null ? 0 : t95(L.n - 2) * L.se; R.parts.res = st * c * k / dt; R.parts.V = Math.abs(q) * um; R.scatterV = L.s;
            } else {
                var B = i.bub || {}, nb = num(B.n), tb = num(B.min), b = bubble({ ml: num(B.ml), k: num(B.k), d_mm: num(B.d_mm), hose_in: num(B.hose_in) }); if (!(nb >= 0)) err('L-2', 'Enter the number of bubbles', 'bn'); if (!(tb > 0)) err('L-2', 'Enter the time of the count', 'bt'); if (!b) err('L-2', 'Enter the size of a bubble: caught in a glass, its diameter, or the bore of the hose', 'bv'); if (E.length) return;
                dt = tb; q = nb / tb * b.ml / CM3_FT3 * k; R.bubble = b; R.mlmin = nb / tb * b.ml; R.parts.fit = 0; R.parts.res = b.ml / CM3_FT3 * k / tb; R.parts.V = Math.abs(q) * (b.how === 'measured' ? um : Math.max(um, 0.5)); R.estimate = true; R.rows = [];
            }
            // the volume between barrier and meter breathes with its temperature
            var uT = null; R.noVol = !vol || !vol.ok; if (dT !== null && !R.noVol && fill && fin(T) && !(fill === 'cap' && !fin(cap))) {
                uT = 0; if (fill !== 'gas') { var x = props(pa, T, ''); uT += vol.V * x.alpha * dT / dt * (gas ? pa / PSC * TSC / (T + RANK) : 1); } if (fill !== 'liquid') { var Vg = fill === 'gas' ? vol.V : cap; uT += gas ? scf(Vg, pa, T, { H: H, sg: sg }, z) * dT / ((T + RANK) * dt) : Vg * dT / ((T + RANK) * dt); }
                if (zBad) { err('L-5', zBad.replace(/\.$/, ''), 'T'); return; }
            }
            if (E.length) return; R.parts.T = uT; R.parts.cap = 0; R.q = q; R.dt = dt; R.total = q * dt; R.U = Math.sqrt(R.parts.fit * R.parts.fit + R.parts.res * R.parts.res + (uT || 0) * (uT || 0) + R.parts.V * R.parts.V); R.pl = R.pf = R.pm = pa; R.Tm = fin(T) ? T : tm;
        }
        function finish() {
            var q = R.q, U = R.U, ps = num(i.psrc), src = fin(ps) ? ps + atm : null, rc = psi(0.1, kOf(R.Tm)).rc, n = mode === 'bubble' ? 3 : R.rows.length, d1 = null, d2 = null, wrong = false; R.rc = rc;
            if (src !== null) { d1 = out ? R.pf - src : src - R.pf; d2 = out ? R.pl - src : src - R.pl; R.dp1 = d1; R.dp2 = d2; wrong = d1 <= 0 || d2 <= 0; }
            // is the rate steady: a line through each half
            if (mode !== 'bubble' && n >= 6 && !(q < -U)) {
                var h = n % 2 ? (n + 1) / 2 : n / 2, tt = R.rows.map(function (r) { return r.t; }), A = fitLine(tt.slice(0, h), R.y.slice(0, h)), B = fitLine(tt.slice(n - h), R.y.slice(n - h)), s = out ? -1 : 1, d = s * (B.b - A.b); R.halves = [s * A.b, s * B.b];
                if (Math.abs(d) > 2 * Math.sqrt(A.se * A.se + B.se * B.se) && Math.abs(d) > 1e-9 * Math.abs(q)) { if (d < 0) warn('W-1', 'The rate falls during the test. That is typical for a temperature that settles, or for a volume that reaches the pressure of the high side. Use the later part and repeat the test.'); else warn('W-2', 'The rate grows during the test: the leak path may open up. Do not rely on the mean.', true); }
            }
            if (q < -U) warn('W-3', out ? 'The pressure rose although it should fall. The volume warmed, or something flows in. This is no pass.' : (gas ? 'Gas' : 'Liquid') + ' went out of the volume although an inflow was expected. The volume cooled, or it leaks somewhere else, for example past the bleed valve. This is no pass.', true);
            if (wrong) warn('W-5', out ? 'The pressure in the volume is below the pressure of the other side: the difference points the other way.' : 'The pressure in the volume is above the pressure of the high side: the difference points the other way.', true);
            else if (src !== null && !out && gas) { if (R.pl > rc * src) { warn('W-4', 'The volume has filled up to ' + F.num(100 * R.pl / src, 2) + ' % of the high side pressure: the leak slows down by itself, the rate at the full difference is higher. Bleed down further and test again.', true); } }
            else if (src !== null && d2 < 0.8 * d1) warn('W-4', 'The pressure difference fell to ' + F.num(100 * d2 / d1, 2) + ' % during the test: the leak slows down by itself, the rate at the full difference is higher. ' + (out ? 'Pressure up' : 'Bleed down') + ' again and use a shorter test.', true);
            if (i.what === 'sssv' && R.dt < 30) warn('W-9', 'Shorter than the 30 min asked for in Norwegian practice.');
            Object.keys(zSay).slice(0, 2).forEach(function (k) { warn('W-10', String(zSay[k]).replace(/\.?$/, '.')); });
            if (R.estimate) warn('W-12', R.bubble.how === 'measured' ? 'A rate from counted bubbles is an estimate.' : 'A rate from counted bubbles is an estimate: the size of a bubble was not measured, so half of the rate is taken as its error. Catch some in a measuring glass.');
            R.limit = lim; R.resolved = Math.abs(q) > U; R.atMost = Math.max(q, 0) + U; verdict(wrong, n); fullPart(src, rc, wrong); R.ok = true;
        }
        function verdict(wrong, n) {
            var q = R.q, U = R.U, m = [], V = R.verdict = { code: '', st: 'warn', text: '', missing: m }, dp = R.dp1 != null && !wrong ? ' Tested at ' + (Math.abs(R.dp1 - R.dp2) < 0.5 ? w.p(R.dp1) : w.p(R.dp1).replace(/ \S+$/, '') + ' to ' + w.p(R.dp2)) + ' difference.' : '', most = w.rate(R.atMost, gas, true), seen = R.resolved ? '' : 'No leak can be told from the noise. If there is one, it is at most ' + most + '.';
            R.seen = seen; R.dpText = dp;
            if (wrong) { V.code = 'W-5'; V.text = 'No verdict: the pressure difference points the other way.'; return; }
            if (q < -U) { V.code = 'W-3'; V.text = 'No pass: the amount went the other way than a leak.'; return; }
            if (!lim) { V.code = ''; V.st = null; V.text = ''; return; }
            if (!fin(num(i.dT))) m.push('say how much the temperature can have changed unseen'); else if (mode !== 'press' && R.parts.T === null) m.push(R.noVol ? 'enter the volume between the barrier and the meter' : !fill ? 'say what the volume before the meter is filled with' : fill === 'cap' && !fin(cap) ? 'enter the gas volume before the meter' : 'enter the mean temperature of the volume');
            if (mode === 'press' && fill === 'liquid' && !stiff) m.push('pump a measured volume to show that no gas is in it'); if (!fin(num(i.psrc))) m.push('enter the pressure on the other side'); if (n < 3) m.push('take three readings or more');
            var blk = W.filter(function (x) { return x.block; }).length; if (blk) m.push('see the ⚠ line' + (blk > 1 ? 's' : ''));
            var p, open = function (head, tail) { V.st = 'warn'; V.text = head + (m.length === 1 && /^say how much/.test(m[0]) ? ' if the temperature did not change: say how much it can have changed.' : tail + ', but it is no pass yet: ' + m.join('; ') + '.'); };
            if (lim.zero) {
                if (R.resolved && q > 0) { V.code = 'V-5'; V.st = 'bad'; V.text = 'A leak is seen: ' + w.rate(q, gas) + ' ± ' + w.rate(U, gas) + '.' + dp; return; }
                V.code = 'V-5'; if (!lim.det) { V.text = 'No leak seen, but there can be one of up to ' + most + '. Enter the largest leak that may stay hidden.' + dp; return; }
                p = w.pair(R.atMost, lim.det.q, gas, true); if (R.atMost > lim.det.q) { V.text = 'No leak seen, but there can be one of up to ' + p[0] + ', more than the ' + p[1] + ' you allow to stay hidden.' + dp; return; }
                if (m.length) { open('No leak seen', ' (at most ' + most + ')'); return; } V.st = 'ok'; V.text = 'No leak seen; if there is one, it is at most ' + p[0] + ' (you allow ' + p[1] + ' to stay hidden).' + dp; return;
            }
            p = w.pair(q, lim.q, gas);
            if (q > lim.q) { V.code = 'V-1'; V.st = 'bad'; V.text = 'The leak is above the limit: ' + p[0] + ' against ' + p[1] + '.' + dp; return; }
            p = w.pair(R.atMost, lim.q, gas, true);
            if (R.atMost > lim.q) { V.code = 'V-2'; V.text = 'Too close to call: with its uncertainty the leak can be above the limit (' + p[0] + ' against ' + p[1] + '). Test longer or with a finer gauge.' + dp; return; }
            V.code = 'V-3'; if (m.length) { open('Below the limit', ' by the numbers (at most ' + p[0] + ' against ' + p[1] + ')'); return; } V.st = 'ok'; V.text = 'Below the limit you chose: at most ' + p[0] + ' against ' + p[1] + '.' + dp;
        }
        function fullPart(src, rc, wrong) {              // two cases side by side, never one number, never in the verdict
            var f = i.full || {}, X = R.full = { ok: false, why: '' }, p1, p2, t1 = num(f.p1), t2 = num(f.p2); if (src === null) { X.why = 'the pressure on the other side of the barrier is not entered'; return; } if (wrong) { X.why = 'the pressure difference points the other way'; return; }
            if (R.q <= 0) { X.why = 'no leak was measured'; return; } if (!R.resolved) { X.why = 'the leak cannot be told from the noise'; return; }
            p1 = out ? R.pm : src; p2 = out ? src : R.pm; t1 = fin(t1) ? t1 + atm : out ? R.pf : src; t2 = fin(t2) ? t2 + atm : atm; X.p1 = t1 - atm; X.p2 = t2 - atm; X.dpT = p1 - p2; X.dp = t1 - t2;
            if (!(t1 > t2) || t2 <= 0) { X.why = 'the high side pressure has to be above the low side pressure'; return; }
            if (X.dp > 3 * X.dpT) { X.why = 'the difference asked for, ' + w.p(X.dp) + ', is more than 3 times the tested one, ' + w.p(X.dpT) + ': test at a higher difference instead'; return; }
            if (gas) { var k = kOf(R.Tm), a = scaleGas({ p1: p1, p2: p2, T: R.Tm }, { p1: t1, p2: t2, T: R.Tm }, k, z); if (zBad) { zBad = null; X.why = 'the gas correlation does not apply at that pressure'; return; } X.open = a.nozzle; X.seep = a.seep; X.k = k; } else { X.open = Math.sqrt(X.dp / X.dpT); X.seep = X.dp / X.dpT; }
            X.qOpen = R.q * X.open; X.qSeep = R.q * X.seep; X.ok = fin(X.open) && fin(X.seep);
        }
        function planPart() {
            var a = i.pl || {}, p = num(a.p), P = { ok: false, why: '', codes: [] }; if (!fin(p)) return; R.plan = P;
            var T = fin(num(a.T)) ? num(a.T) : num(i.T), f = (num(a.f) > 0 ? num(a.f) : 25) / 100, res = num(i.res) >= 0 ? num(i.res) : 1, dT = fin(num(i.dT)) ? num(i.dT) : null, dn = i.dir === 'out', src = fin(num(i.psrc)) ? num(i.psrc) + atm : null, ql;
            if (p + atm <= 0) { P.why = 'the start pressure is below vacuum'; P.field = 'plP'; return; } if (!i.leak) { P.why = 'choose on the tab Test what leaks'; P.field = 'leak'; return; } if (!fill) { P.why = 'choose on the tab Test what the volume is filled with'; P.field = 'fill'; return; }
            if (!hasV) { P.why = 'enter the closed volume on the tab Volume'; P.field = 'V'; return; } var V = volume(vo, w); if (!V.ok) { P.why = V.errors[0].text; P.field = V.errors[0].field; P.row = V.errors[0].row; return; } vol = V; if (!fin(T)) { P.why = 'enter the temperature'; P.field = 'plT'; return; }
            if (fill === 'cap' && !(cap > 0 && cap <= V.V)) { P.why = 'enter the gas volume at the start on the tab Volume'; P.field = 'cap'; return; } if (!lim) { P.why = 'choose a limit on the tab Test'; P.field = 'lim'; return; } if (lim.err) { P.why = lim.text; P.field = lim.field; return; }
            ql = lim.zero ? lim.det && lim.det.q : lim.q; if (!ql) { P.why = 'with a zero leak limit enter the largest leak that may stay hidden'; P.field = 'det'; return; }
            var v = space(p + atm, T, 'plan'); if (E.length) { P.why = E[0].text; P.field = E[0].field; return; } stiffness(); if (stiff && !E.length) { v.c = stiff.c; v.cp = 0; } stiff = null;
            var r = plan(p + atm, T, v, g, i.leak, ql, res, dT, f, z, dn ? -1 : 1); if (zBad || !fin(r.rise)) { P.why = zBad || 'it could not be worked out'; P.field = 'plT'; zBad = null; return; }
            var at = function (t) { var x = r.pAt(t); return { t: t, p: fin(x) ? x - atm : null, full: src !== null && (!fin(x) || (dn ? x < src : x > src)) }; };
            Object.assign(P, { ok: true, q: ql, gas: gas, rise: (dn ? -1 : 1) * r.rise, tGauge: r.tGauge, tNeed: r.tNeed, dT: dT, dNdp: r.dNdp, dNdT: r.dNdT, f: f, V: V.V, at: [10, 30, 60].map(at), tSrc: null, tSteady: null, pSteady: null });
            if (src !== null && (dn ? src < p + atm : src > p + atm)) {
                P.tSrc = r.tTo(src); if (gas) { var rc = psi(0.1, kOf(T)).rc, pe = dn ? src / rc : rc * src; if (dn ? pe < p + atm : pe > p + atm) { P.pSteady = pe - atm; P.tSteady = r.tTo(pe); } else P.tSteady = 0; }
                if (P.tSrc < SHARE_MIN) P.codes.push({ code: 'P-1', text: 'At the limit the pressure in this volume would change by ' + w.p(r.rise) + ' a minute. It is too small for this limit: collect or meter the leak instead.' });
                else if (P.tNeed > P.tSrc || (P.tSteady !== null && P.tNeed > P.tSteady)) P.codes.push({ code: 'P-2', text: 'The volume reaches ' + (dn ? 'the pressure of the other side' : P.tNeed > P.tSrc ? 'the high side pressure' : 'half of the high side pressure, where the leak slows down,') + ' before the gauge can tell. Use a finer gauge or a larger volume.' });
            } else if (src !== null) P.codes.push({ code: 'W-5', text: dn ? 'The start pressure is not above the pressure of the other side.' : 'The start pressure is not below the pressure of the high side.' });
        }
    }

    var LABEL = 'provisional — not verified against a published example', METHODS = [
        { key: 'leak.gasBuildup', title: 'Leak rate from a pressure build-up in a closed gas volume (real gas balance)', status: 'verified', source: 'ISO 10417 / API RP 14B gas formula, as quoted in IChemE Symposium Series 159, paper 26 (2014)', test: 'leak-engine.test.js LK1', isDefault: true },
        { key: 'leak.gasColumn', title: 'Weight of the gas column in the closed volume', status: 'provisional', source: 'static gas column, constant 0.01875', test: 'leak-engine.test.js LK2' },
        { key: 'leak.thermal', title: 'Temperature change of the trapped gas or liquid', status: 'provisional', source: 'real gas law; expansion of the liquid', test: 'leak-engine.test.js LK2, LK9' },
        { key: 'leak.liquid', title: 'Leak rate from a build-up in a volume full of liquid', status: 'provisional', source: 'volume balance; water by IAPWS-IF97, 1997', test: 'leak-engine.test.js LK4' },
        { key: 'leak.gasCap', title: 'Leak rate with gas over liquid', status: 'provisional', source: 'volume balance with one gas volume over the liquid', test: 'leak-engine.test.js LK4, LK9' },
        { key: 'leak.uncertainty', title: 'Uncertainty of a leak rate in separate parts, 95 %', status: 'assumption', kind: 'assumption', source: 'gauge step, unseen temperature change, volume, scatter, gas factor Z; added as squares', test: 'leak-engine.test.js LK2' },
        { key: 'leak.bubble', title: 'Size of a slow bubble from a hose (surface tension against buoyancy)', status: 'assumption', kind: 'assumption', source: 'Tate, 1864', test: 'leak-engine.test.js LK6' },
        { key: 'leak.scale', title: 'The same leak at another pressure difference, two cases', status: 'assumption', kind: 'assumption', source: 'fixed small opening; laminar seep', test: 'leak-engine.test.js LK3' },
        { key: 'leak.planner', title: 'Time an inflow test needs', status: 'assumption', kind: 'assumption', source: 'gauge step and unseen temperature change against a share of the limit', test: 'leak-engine.test.js LK5' }];
    G.WTS_leak = { VERSION: '1.0.0', SM3: SM3, KSC: KSC, CM3_FT3: CM3_FT3, GAL_FT3: GAL_FT3, LABEL: LABEL, t95: t95, column: column, scf: scf, amounts: amounts, fitLine: fitLine, leak: leak, noLeakP: noLeakP, noLeakT: noLeakT, psi: psi, scaleGas: scaleGas, zKnown: zKnown, plan: plan, bubble: bubble, volume: volume, limits: limits, limitOf: limitOf, UNITS: UNITS,
        METHODS: METHODS.map(function (m) { return Object.assign({}, m); }), words: function (f) { return words(Object.assign({}, FIELD, f || {})); } };
    G.WTS_leakrate_compute = compute;
    G.WTS_methods = G.WTS_methods || { queue: [] }; var reg = G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); };
    METHODS.forEach(function (m) { reg(Object.assign({ module: 'leakrate', kind: 'method', usedBy: ['leakrate'], isDefault: false }, m)); });
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, L = G.WTS_leak, bad = [], z1 = function () { return 1; };
    var q = L.leak([{ t: 0, p: 14.696, T: 80.33 }, { t: 15, p: 12284.696, T: 80.33 }], { V: 0.28, cap: 0.28, c: 0, al: 0, cp: 0 }, { H: 0, sg: 0.65 }, 'gas', { res: 0, dT: 0, V: 0 }, z1).q * 60; if (Math.abs(q - 899.9064) > 1e-3) bad.push('published example ' + q);
    if (L.t95(5) !== 2.571 || Math.abs(L.bubble({ hose_in: 0.25 }).d_mm - 6.560813) > 1e-5) bad.push('t95 or bubble');
    if (bad.length) { if (typeof console !== 'undefined') console.error('[leak self-test] FAILED: ' + bad.join(', ')); if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1; } else if (typeof console !== 'undefined') console.log('[leak self-test] 2/2 checks passed');
})();
