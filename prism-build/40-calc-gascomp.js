// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 data and engine module (no page): WTS_gascomp — the gas composition of a well (release 6.8)
//
// One analysis per well, stored in 'wts_gascomp' (saved per well and in project files like every other wts_ key), edited on Gas PVT, tab
// Composition (47-calc-gascomp-ui.js). The other pages read it from here. Field units: mol %, psia, °F, lb/ft³, cP, Btu/scf at 60 °F and 14.696 psia.
//
//   TABLE, ORDER                    components: M, Tc K, Pc bar, ω, HHV (gross, ideal, Btu/scf), C and H atoms, LFL (vol % in air), Cp° constants
//   compute({x, m7, sg7, p, t, base?})  → {ok, errors, keys, warnings, …} (x in mol % as typed; divided by the sum). Without p and t: only what does not depend on them
//   curve({x, m7, sg7, t, pMax, n}) → [{p, z, zGrav}]
//   convert({q, unit, M, zb, zs, zn, basis, base}) → {ok, rows, …}   mass, moles and standard volumes (UNITS)
//   sum(x) · sumState(x)            {sum, st: 'empty' | 'ok' | 'near' | 'far' | 'refused', text}      full(x) → the values set to 100 %
//   keyOf(name)                     'Iso-Butane' → 'ic4' (null: not known)       read(text, {pick, c6plus})  → the table of a laboratory
//   get() · set(obj, {source}) · clear()      event 'wts:gascomp-changed' {ts} on document
//   label()                         the sample in a few words, for the menus      take() → the values other pages take
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var KEY = 'wts_gascomp', VERSION = '1.0.0';
    var M_AIR = 28.9647, R_GAS = 10.7316, R_J = 8.31446, RANKINE = 459.67, PSI_BAR = 14.503774, LB_KG = 0.45359237, NM3_KMOL = 22.41397;
    var Z_AIR = 0.99958, VM60 = R_GAS * 519.67 / 14.696, H_EVAP = 50.312;      // 379.48 scf/lbmol; Btu/scf to evaporate the water of one mole (18.0153 lb × 1,059.8 Btu/lb ÷ 379.48 scf)

    // M, Tc K, Pc bar, ω, HHV, C, H, LFL, Cp° = a + bT + cT² + dT³ in J/(mol K). HHV as 43-calc-flareghg.js, Cp° of C1 C2 C3 N2 CO2 H2S as 46-calc-gaspvt.js.
    var T0 = [
        ['c1', 'Methane', 'C1', 16.043, 190.56, 45.99, 0.0115, 1010.0, 1, 4, 4.4, 19.25, 5.213e-2, 1.197e-5, -1.132e-8],
        ['c2', 'Ethane', 'C2', 30.070, 305.32, 48.72, 0.0995, 1769.7, 2, 6, 2.4, 5.409, 1.781e-1, -6.938e-5, 8.713e-9],
        ['c3', 'Propane', 'C3', 44.097, 369.83, 42.48, 0.1523, 2516.1, 3, 8, 1.7, -4.224, 3.063e-1, -1.586e-4, 3.215e-8],
        ['ic4', 'i-Butane', 'iC4', 58.123, 407.80, 36.40, 0.1835, 3251.9, 4, 10, 1.3, -1.390, 3.847e-1, -1.846e-4, 2.895e-8],
        ['nc4', 'n-Butane', 'nC4', 58.123, 425.12, 37.96, 0.2002, 3262.3, 4, 10, 1.4, 9.487, 3.313e-1, -1.108e-4, -2.822e-9],
        ['ic5', 'i-Pentane', 'iC5', 72.150, 460.40, 33.80, 0.2279, 4000.9, 5, 12, 1.3, -9.525, 5.066e-1, -2.729e-4, 5.723e-8],
        ['nc5', 'n-Pentane', 'nC5', 72.150, 469.70, 33.70, 0.2515, 4008.9, 5, 12, 1.1, -3.626, 4.873e-1, -2.580e-4, 5.305e-8],
        ['c6', 'Hexanes', 'C6', 86.177, 507.60, 30.25, 0.3013, 4755.9, 6, 14, 1.0, -4.413, 5.820e-1, -3.119e-4, 6.494e-8],
        ['c7', 'Heptanes plus', 'C7+', 100.205, 540.20, 27.40, 0.3495, 5502.5, 7, 16, 0.85, -5.146, 6.762e-1, -3.651e-4, 7.658e-8],
        ['n2', 'Nitrogen', 'N2', 28.0134, 126.19, 33.96, 0.0372, 0, 0, 0, null, 31.15, -1.357e-2, 2.680e-5, -1.168e-8],
        ['co2', 'Carbon dioxide', 'CO2', 44.010, 304.13, 73.77, 0.2239, 0, 1, 0, null, 19.80, 7.344e-2, -5.602e-5, 1.715e-8],
        ['h2s', 'Hydrogen sulphide', 'H2S', 34.082, 373.10, 90.00, 0.1005, 637.1, 0, 2, 4.0, 31.94, 1.436e-3, 2.432e-5, -1.176e-8],
        ['h2o', 'Water vapour', 'H2O', 18.0153, 647.10, 220.64, 0.3449, 0, 0, 0, null, 32.24, 1.924e-3, 1.055e-5, -3.596e-9],
        ['h2', 'Hydrogen', 'H2', 2.0159, 33.15, 12.96, -0.219, 324.2, 0, 2, 4.0, 27.14, 9.274e-3, -1.381e-5, 7.645e-9],
        ['he', 'Helium', 'He', 4.0026, 5.195, 2.275, -0.390, 0, 0, 0, null, 20.786, 0, 0, 0],
        ['o2', 'Oxygen', 'O2', 31.9988, 154.58, 50.43, 0.0222, 0, 0, 0, null, 28.11, -3.680e-6, 1.746e-5, -1.065e-8]
    ];
    var TABLE = {}, ORDER = [];
    T0.forEach(function (r) { ORDER.push(r[0]); TABLE[r[0]] = { key: r[0], name: r[1], sym: r[2], M: r[3], Tc: r[4], Pc: r[5], w: r[6], hhv: r[7], C: r[8], H: r[9], lfl: r[10], cp: [r[11], r[12], r[13], r[14]] }; });
    var M7 = TABLE.c7.M;

    function fin(v) { return typeof v === 'number' && isFinite(v); }
    function n0(v) { return v === '' || v == null ? 0 : typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN; }
    function opt(v) { return v === '' || v == null ? null : Number(v); }
    function f(v, d) { return G.WTS_fmtNum ? G.WTS_fmtNum(v, d, d) : Number(v).toFixed(d); }
    function txt(v) { return String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60); }
    function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

    // ── the sum: nothing is set to 100 % in silence ──────────────────
    function sum(x) { var s = 0; ORDER.forEach(function (k) { var v = n0(x && x[k]); if (fin(v)) s += v; }); return s; }
    function sumState(x) {
        var s = sum(x), t = 'The analysis adds up to ' + f(s, 2) + ' mol %.', d = Math.abs(s - 100);
        if (!(s > 0)) return { sum: s, st: 'empty', text: 'Paste an analysis or type the components.' };
        if (d <= 0.005 + 1e-9) return { sum: s, st: 'ok', text: '' };
        if (d <= 0.5 + 1e-9) return { sum: s, st: 'near', text: t + ' The results are for 100 %.' };
        if (d <= 5 + 1e-9) return { sum: s, st: 'far', text: t + ' The results are for 100 %. Check the analysis, or press Set to 100 %.' };
        return { sum: s, st: 'refused', text: t + (s < 100 ? ' Something is missing. Complete it, or press Set to 100 % if the rest is really spread over all components.' : ' That is too much. Check the numbers, or press Set to 100 % if all of them are too high by the same share.') };
    }
    function full(x) { var s = sum(x), o = {}; if (!(s > 0)) return o; ORDER.forEach(function (k) { var v = n0(x[k]); if (v > 0) o[k] = Number((100 * v / s).toFixed(4)); }); return o; }

    // the row of C7+ for its molar mass and liquid gravity (Riazi and Daubert 1987 for Tc and Pc; carbon number and heating value as Flare Emissions)
    function heavy(m, s) {
        var c = TABLE.c7; if (m == null || (s == null && Math.abs(m - M7) <= 0.05)) return c;
        var n = (m - 2.016) / 14.027, q = m / M7;
        return { key: 'c7', name: c.name, sym: c.sym, M: m, w: c.w, hhv: 5502.5 + 746.4 * (n - 7), C: n, H: 2 * n + 2, lfl: c.lfl * M7 / m, cp: c.cp.map(function (v) { return v * q; }),
            Tc: 544.4 * Math.pow(m, 0.2998) * Math.pow(s, 1.0555) * Math.exp(-1.3478e-4 * m - 0.61641 * s) / 1.8,
            Pc: 4.5203e4 * Math.pow(m, -0.8063) * Math.pow(s, 1.6015) * Math.exp(-1.8078e-3 * m - 0.3084 * s) / PSI_BAR };
    }
    function cpAt(c, TK) { return c[0] + TK * (c[1] + TK * (c[2] + TK * c[3])); }
    function base(b) { if (b && fin(b.Tb_F) && fin(b.Pb_psia)) return b; var B = G.WTS_baseConditions; return B && B.resolve ? B.resolve(60, 14.696) : { Tb_F: 60, Tb_R: 519.67, Pb_psia: 14.696 }; }
    function dak(t, p, pc) { var L = G.PRiSM_pvt_correlations; return L ? L.Z_dranchukAbouKassem((t + RANKINE) / pc.Tpc, p / pc.Ppc) : NaN; }

    // mole-fraction rule for Tc and Pc, then Wichert-Aziz (the formula of 46-calc-gaspvt.js pseudoCriticals)
    function mix(y, row) {
        var t = 0, p = 0; Object.keys(y).forEach(function (k) { var r = row(k); t += y[k] * r.Tc * 1.8; p += y[k] * r.Pc * PSI_BAR; });
        var B = y.h2s || 0, A = (y.co2 || 0) + B, e = 120 * (Math.pow(A, 0.9) - Math.pow(A, 1.6)) + 15 * (Math.pow(B, 0.5) - Math.pow(B, 4));
        return { T0: t, P0: p, eps: e, Tpc: t - e, Ppc: p * (t - e) / (t + B * (1 - B) * e) };
    }

    function compute(input) {
        var i = input || {}, x = i.x || {}, E = [], K = [], W = [], r = { ok: false, errors: E, keys: K, warnings: W };
        function err(k, m) { E.push(m); K.push(k); }
        ORDER.forEach(function (k) { var v = n0(x[k]); if (!(fin(v) && v >= 0 && v <= 100)) err('x.' + k, TABLE[k].name + ' goes from 0 to 100 mol %'); });
        var m7 = opt(i.m7), s7 = opt(i.sg7), with7 = n0(x.c7) > 0;
        if (with7) {
            if (m7 != null && !(m7 >= 95 && m7 <= 400)) err('m7', 'C7+ molar mass goes from 95 to 400');
            if (s7 != null && !(s7 >= 0.65 && s7 <= 1)) err('sg7', 'C7+ liquid gravity goes from ' + f(0.65, 2) + ' to ' + f(1, 2));
            if (!E.length && m7 != null && s7 == null && Math.abs(m7 - M7) > 0.05) err('sg7', 'C7+ needs its liquid gravity as well');
            if (!E.length && m7 == null && s7 != null) err('m7', 'C7+ needs its molar mass as well');
        }
        if (E.length) return r;
        var S = sumState(x); r.sum = S.sum; r.sumState = S; if (S.st === 'empty' || S.st === 'refused') { err(S.st === 'empty' ? 'empty' : 'sum', S.text); return r; }
        var y = {}, c7 = heavy(m7, s7), row = function (k) { return k === 'c7' ? c7 : TABLE[k]; }; ORDER.forEach(function (k) { var v = n0(x[k]); if (v > 0) y[k] = v / S.sum; }); r.y = y; r.row7 = c7;
        var M = 0, H = 0, L = 0, o2 = 0, lf = 0, inert = 0;
        Object.keys(y).forEach(function (k) {
            var c = row(k), v = y[k]; M += v * c.M; H += v * c.hhv; if (c.lfl) lf += 100 * v / c.lfl; else inert += v;
            if (c.hhv > 0) { L += v * (c.hhv - H_EVAP * c.H / 2); o2 += v * (k === 'h2s' ? 1.5 : c.C + c.H / 4); }
        });
        o2 = Math.max(0, o2 - (y.o2 || 0)); var pc = mix(y, row), g = M / M_AIR, B = base(i.base), zb60 = dak(60, 14.696, pc), zb = dak(B.Tb_F, B.Pb_psia, pc), fb = 519.67 / (B.Tb_F + RANKINE) * B.Pb_psia / 14.696;
        r.M = M; r.G = g; r.T0 = pc.T0; r.P0 = pc.P0; r.eps = pc.eps; r.Tpc = pc.Tpc; r.Ppc = pc.Ppc; r.inert = inert;
        r.zb60 = zb60; r.zb = zb; r.base = { Tb_F: B.Tb_F, Pb_psia: B.Pb_psia, factor: fb };
        r.hhv = H; r.lhv = L; r.hhvReal = H / zb60; r.lhvReal = L / zb60; r.lhvMass = L * VM60 / M; r.Greal = g * Z_AIR / zb60;      // all at 60 °F and 14.696 psia; atBase: at the base of the app
        r.wobbe = r.hhvReal / Math.sqrt(r.Greal); r.wobbeNet = r.lhvReal / Math.sqrt(r.Greal);
        r.atBase = { hhv: H * fb, lhv: L * fb, hhvReal: H * fb / zb, lhvReal: L * fb / zb }; r.atBase.wobbe = r.atBase.hhvReal / Math.sqrt(r.Greal); r.atBase.wobbeNet = r.atBase.lhvReal / Math.sqrt(r.Greal);
        r.lfl = lf > 0 ? 100 / lf : null; r.o2 = o2; r.air = o2 / 0.20946; r.airMass = r.air * M_AIR / M;
        r.wt = {}; r.heat = {}; Object.keys(y).forEach(function (k) { var c = row(k); r.wt[k] = 100 * y[k] * c.M / M; r.heat[k] = H > 0 ? 100 * y[k] * c.hhv / H : 0; });
        var odd = 100 * ((y.h2 || 0) + (y.h2o || 0) + (y.he || 0) + (y.o2 || 0));
        r.viaGravity = { sg: g, co2: 100 * (y.co2 || 0), h2s: 100 * (y.h2s || 0), n2: 100 * ((y.n2 || 0) + (y.o2 || 0) + (y.he || 0)), note: odd > 1 ? '⚠ This page does not know helium, hydrogen, oxygen and water.' : '' };
        if (r.lfl && inert > 0.5) W.push({ key: 'lfl', text: 'With this much inert gas the rule for the ignition limit reads too low, or the gas may not burn at all: laboratory value needed.' });
        if (y.co2 > 0.544 || y.h2s > 0.738) W.push({ key: 'wa', text: 'CO2 above ' + f(54.4, 1) + ' or H2S above ' + f(73.8, 1) + ' mol % is beyond the data of the sour gas correction.' });
        if ((y.he || 0) + (y.h2 || 0) > 0.1) W.push({ key: 'light', text: 'The mixing rule is not made for much helium or hydrogen.' });
        if (n0(x.h2s) > 40) W.push({ key: 'h2s', text: 'H2S is ' + f(n0(x.h2s), 1) + '. Is this mol % and not ppm?' });

        var p = opt(i.p), t = opt(i.t); r.p = p; r.t = t; if (i.p === undefined && i.t === undefined) { r.ok = true; return r; }
        if (!(fin(p) && p > 0 && p <= 15100)) err('p', 'Pressure has to be above 0 and not above ' + f(15100, 0) + ' psia'); if (!(fin(t) && t >= -40 && t <= 400)) err('t', 'Temperature goes from -40 to 400 °F'); if (E.length) return r;
        if (!G.PRiSM_pvt_correlations) { err('lib', 'The library of gas correlations is not loaded'); return r; }
        r.Tpr = (t + RANKINE) / pc.Tpc; r.Ppr = p / pc.Ppc; if (!(r.Tpr >= 1)) { r.tpcF = pc.Tpc - RANKINE; err('tpc', 'At this temperature part of this gas is liquid by the pseudo-critical rule (' + f(r.tpcF, 1) + ' °F). Z is not worked out.'); return r; }
        var z = dak(t, p, pc); if (!(fin(z) && z > 0)) { err('p', 'Z could not be solved at these conditions'); return r; }
        r.z = z; r.rho = p * M / (z * R_GAS * (t + RANKINE)); r.bg = B.Pb_psia * z * (t + RANKINE) / ((B.Tb_F + RANKINE) * p);      // ft³ per scf of ideal gas at the base, as Gas PVT
        var v = G.WTS_gaspvt_viscosity ? G.WTS_gaspvt_viscosity(g, t, z, p, y.co2 || 0, y.h2s || 0, y.n2 || 0) : null; r.mu = v ? v.mu : null;
        var TK = (t + RANKINE) / 1.8, cp = 0; Object.keys(y).forEach(function (k) { cp += y[k] * cpAt(row(k).cp, TK); }); r.cp0 = cp; r.k0 = cp / (cp - R_J);
        var st = G.WTS_gaspvt_statePc ? G.WTS_gaspvt_statePc({ Tpc: pc.Tpc, Ppc: pc.Ppc, M: M, cp0: cp, p: p, t: t }) : null; r.kReal = st ? st.k : null; r.cpReal = st ? st.cp : null; r.c = st ? st.c : null; r.muJT = st ? st.muJT : null;
        var pg = G.WTS_gaspvt_pseudoCriticals ? G.WTS_gaspvt_pseudoCriticals(g, y.co2 || 0, y.h2s || 0, r.viaGravity.n2 / 100) : null; r.zGrav = pg && pg.sgHc >= 0.55 && (t + RANKINE) / pg.Tpc >= 1 ? dak(t, p, pg) : null; r.zDiff = r.zGrav ? 100 * (r.zGrav / z - 1) : null;
        if (r.Tpr < 1.05 || r.Tpr > 3) W.push({ key: 'tpr', text: 'Tpr ' + f(r.Tpr, 3) + ' is outside ' + f(1.05, 2) + ' to 3, the range of the Z correlation.' });
        if (r.Ppr > 15) W.push({ key: 'ppr', text: 'Ppr ' + f(r.Ppr, 1) + ' is above 15: Z is beyond the chart it was made from.' });
        if (r.zDiff != null && Math.abs(r.zDiff) > 3) W.push({ key: 'zdiff', text: 'Z from the gravity is ' + f(Math.abs(r.zDiff), 1) + ' % ' + (r.zDiff > 0 ? 'higher' : 'lower') + '. Pages that know only the gravity use that one.' });
        if (g > 0.85 || r.Tpr < 1.2) W.push({ key: 'rich', text: (g > 0.85 ? 'Rich gas' : 'Cold gas for its composition') + ': Z can be 6 % off near its dew point.' });
        r.ok = true; return r;
    }

    // Z against pressure at one temperature, both ways
    function curve(o) {
        var a = compute({ x: o.x, m7: o.m7, sg7: o.sg7, p: 14.696, t: o.t, base: o.base }), l = [], n = o.n || 40, i, p, pg; if (!a.ok) return l;
        pg = G.WTS_gaspvt_pseudoCriticals ? G.WTS_gaspvt_pseudoCriticals(a.G, a.y.co2 || 0, a.y.h2s || 0, a.viaGravity.n2 / 100) : null; if (pg && !(pg.sgHc >= 0.55 && (o.t + RANKINE) / pg.Tpc >= 1)) pg = null;
        for (i = 0; i <= n; i++) { p = i ? o.pMax * i / n : 14.696; l.push({ p: p, z: dak(o.t, p, a), zGrav: pg ? dak(o.t, p, pg) : null }); } return l;
    }

    // ── mass, moles and standard volumes ─────────────────────────────
    // kind v: standard volume at the base of the app; s: Sm³ (basis of the units menu); n: Nm³ (0 °C, 101.325 kPa); m: mass (kg each); k: moles (lbmol each). per: hours of the unit
    var UNITS = [
        { u: 'MMscf/d', k: 'v', f: 1e6, per: 24 }, { u: 'Mscf/d', k: 'v', f: 1e3, per: 24 }, { u: 'scf/d', k: 'v', f: 1, per: 24 }, { u: 'scf/h', k: 'v', f: 1, per: 1 },
        { u: 'Sm³/d', k: 's', f: 1, per: 24 }, { u: 'Sm³/h', k: 's', f: 1, per: 1 }, { u: 'Nm³/h', k: 'n', f: 1, per: 1 },
        { u: 'lb/h', k: 'm', f: LB_KG, per: 1 }, { u: 'kg/h', k: 'm', f: 1, per: 1 }, { u: 't/d', k: 'm', f: 1000, per: 24 }, { u: 'lbmol/h', k: 'k', f: 1, per: 1 }, { u: 'kmol/h', k: 'k', f: 1 / LB_KG, per: 1 }
    ];
    function convert(o) {
        o = o || {}; var q = Number(o.q), un = UNITS.filter(function (x) { return x.u === o.unit; })[0], M = Number(o.M), E = [], K = [];
        if (o.q === '' || o.q == null || !(fin(q) && q >= 0)) { E.push('The rate has to be 0 or more'); K.push('q'); } if (!un) { E.push('This unit is not known'); K.push('unit'); } if (!(fin(M) && M > 0)) { E.push('The gas needs a molar mass'); K.push('M'); }
        var real = o.basis === 'real', zb = real ? Number(o.zb) : 1, zs = real ? Number(o.zs == null ? o.zb : o.zs) : 1, zn = real ? Number(o.zn == null ? o.zb : o.zn) : 1; if (!(zb > 0 && zs > 0 && zn > 0)) { E.push('Z at the standard conditions is not known'); K.push('zb'); }
        if (E.length) return { ok: false, errors: E, keys: K };
        var B = base(o.base), Bc = G.WTS_baseConditions, Vm = Bc && Bc.molarVolume ? Bc.molarVolume(B) : 10.73159 * (B.Tb_F + RANKINE) / B.Pb_psia, GB = G.WTS_units && G.WTS_units.gasBasis, s3 = GB && GB.sm3PerScf ? GB.sm3PerScf(B) : 0.028316846592;
        // what one lbmol is in every kind of unit
        var one = { v: Vm * zb, s: Vm * s3 * zs, n: NM3_KMOL * LB_KG * zn, m: M * LB_KG, k: 1 }, n = q * un.f / un.per / one[un.k];      // lbmol/h
        return { ok: true, n_lbmolh: n, Vm: Vm, base: B, rho: M / (Vm * zb), lbh: n * M, kgh: n * M * LB_KG, scfd: n * one.v * 24, rows: UNITS.map(function (x) { return { unit: x.u, value: n * one[x.k] * x.per / x.f, from: x === un }; }) };
    }
    // Z of the gas at the base, at the basis of Sm³ and at 0 °C, for "real gas": pc from the composition or from the gravity
    function zBases(pc, b) {
        b = base(b); var GB = G.WTS_units && G.WTS_units.gasBasis, sep = !!(GB && GB.get && GB.get() === '15C'), atm = 101.325 / 6.894757293168;
        return { zb: dak(b.Tb_F, b.Pb_psia, pc), zs: sep ? dak(59, atm, pc) : dak(b.Tb_F, b.Pb_psia, pc), zn: dak(32, atm, pc) };
    }

    // ── names of a laboratory report ─────────────────────────────────
    var NAMES = {
        n2: 'nitrogen n2', co2: 'carbondioxide co2', h2s: 'hydrogensulphide hydrogensulfide h2s', h2o: 'water watervapour watervapor h2o', he: 'helium he', h2: 'hydrogen h2', o2: 'oxygen o2',
        c1: 'methane c1 ch4', c2: 'ethane c2 c2h6', c3: 'propane c3 c3h8 npropane',
        ic4: 'ibutane isobutane 2methylpropane ic4 ic4h10 c4i', nc4: 'nbutane butane nc4 nc4h10 c4h10 c4n normalbutane', ic5: 'ipentane isopentane 2methylbutane ic5 ic5h12 c5i', nc5: 'npentane pentane nc5 nc5h12 c5h12 c5n normalpentane',
        c6: 'hexane hexanes nhexane c6 c6s nc6 c6h14 normalhexane', c7: 'heptane heptanes nheptane c7 c7s nc7 c7+ c7plus heptanesplus heptanes+ heptane+ heptaneplus c7h16 heptanesandheavier c7andheavier'
    }, BY = {};
    Object.keys(NAMES).forEach(function (k) { NAMES[k].split(' ').forEach(function (n) { BY[n] = { key: k }; }); });
    // components that go to another one, and the word the page says about it
    [['neopentane 22dimethylpropane neoc5 c5neo', 'ic5'], ['argon ar', 'n2'], ['oxygenargon o2ar oxygen+argon o2+ar argonoxygen', 'o2'],
        ['methylcyclopentane cyclohexane benzene mcyclopentane mcyc5 cyc6 mcp chx 2methylpentane 3methylpentane 22dimethylbutane 23dimethylbutane ic6 ihexane isohexane isohexanes', 'c6'],
        ['octane octanes noctane nonane nonanes nnonane decane decanes ndecane undecanes dodecanes toluene xylene xylenes mxylene oxylene pxylene mpxylene ethylbenzene methylcyclohexane mcyc6 mch ic7 isoheptane isoheptanes octanesplus nonanesplus decanesplus undecanesplus dodecanesplus octanes+ nonanes+ decanes+ undecanes+ dodecanes+', 'c7']
    ].forEach(function (l) { l[0].split(' ').forEach(function (n) { BY[n] = { key: l[1], into: true }; }); });
    ['c6+', 'c6plus', 'hexanesplus', 'hexaneplus', 'hexanes+', 'hexane+', 'hexanesandheavier', 'c6andheavier'].forEach(function (n) { BY[n] = { key: 'c6', plus6: true }; });
    var NOT = /^(carbonmonoxide|co|mercaptans?|methanethiol|ethanethiol|methylmercaptan|ethylmercaptan|carbonylsulphide|carbonylsulfide|cos|cs2|carbondisulphide|carbondisulfide|ethylene|ethene|propylene|propene|methanol|ammonia|nh3|so2|sulphurdioxide|sulfurdioxide|ch3sh|c2h5sh|rsh|mercury|hg|neon|butadiene|acetylene)$/;
    function squash(s) { return String(s).toLowerCase().replace(/[₀-₉]/g, function (c) { return String(c.charCodeAt(0) - 0x2080); }).replace(/[^a-z0-9+]+/g, ''); }
    function look(s) { var n = squash(s), m; if (!n) return null; if (has(BY, n)) return BY[n]; m = /^n?c(\d{1,2})(s|\+|plus)?$/.exec(n) || /^c(\d{1,2})c?(\d{1,2})s?$/.exec(n); if (m && +m[1] >= 8 && +m[1] <= 40) return { key: 'c7', into: true }; if (NOT.test(n)) return { key: null, not: true }; return null; }
    // the whole name, then without its brackets, what stands in them, then in two parts that say the same or one of which says nothing: "Methane (C1)", "n-Butane nC4",
    // "H2S by tube". Words that change the meaning ("Methane number", "Butane plus", "Propane equivalent") make it another line, which is named as not read
    var IDLE = /^(gas|vapou?r|content|conc|concentration|fraction|residue|total|free|by|tube|value|result|measured|mol|mole|vol|ppmv?|pct|percent|[\d.)#:=%,]+)$/i;
    function find(name) {
        var s = String(name == null ? '' : name).trim(), out = s.replace(/\([^)]*\)|\[[^\]]*\]/g, ' ').trim(), inn = (/[([]([^)\]]*)[)\]]/.exec(s) || [])[1] || '', w = out.split(/\s+/), l = [s, out, inn], i, h; if (!/[a-z]/i.test(s)) return null;
        for (i = 0; i < l.length; i++) { h = l[i] ? look(l[i]) : null; if (h) return h; }
        var idle = function (a) { return a.every(function (x) { return IDLE.test(x); }); };
        for (i = w.length - 1; i > 0; i--) { var a = look(w.slice(0, i).join(' ')), b = look(w.slice(i).join(' ')); if (a && b && a.key === b.key) return a.plus6 ? a : b.plus6 ? b : a; if (a && idle(w.slice(i))) return a; if (b && idle(w.slice(0, i))) return b; } return null;
    }
    function keyOf(name) { var h = find(name); return h && h.key || null; }

    // ── the table of a laboratory ────────────────────────────────────
    var NIL = /^(nil|none|trace|traces|tr\.?|nd|n\.d\.?|n\/d|bdl|b\.d\.l\.?|bld|not detected|absent|-+|–|—|<\s*[\d.,]+.*)$/i, NUM = /^[-+]?(\d[\d.,']*|[.,]\d+)([eE][-+]?\d+)?$/;
    var PROP = /molar mass|molec|mol\.? ?w|\bmw\b|gravity|density|heat|btu|calor|wobbe|z.?factor|compressib|viscos|dew|pressure|temperature|critical|gpm\b|factor|remark|method|\bnumber\b|\bsg\b|\bapi\b/i;
    var HEAD = { mol: /^(mol|mole|molar|mols)( ?(%|percent|pct|per ?cent))?$|^(normali[sz]ed|norm\.?)( mol(e|ar)?)? ?(%|percent)?$|^(vol|volume)( ?(%|percent))?$|^(content|result|concentration|composition|amount|%|value|percent)$|mol(e|ar)? ?(%|percent|pct)|(%|percent) ?mol|vol(ume)? ?%/i, frac: /frac/i, wt: /\b(wt|weight|mass)\b/i, ppm: /ppm/i, name: /^(name|compound|constituent|component( name)?|components|analyte|gas|species)$/i, unit: /^units?$/i, skip: /un-?normali[sz]ed|raw|area|gpm|ideal|btu|liquid|detection|limit|method|uncert|molar mass|molec|mol\.? ?w/i };
    function number(s) {                              // one number as written: a comma is a decimal comma unless a point follows it, or three digits do in a number that would otherwise be no percentage
        var t = String(s).replace(/[\s\u00a0']/g, ''); if (!NUM.test(t)) return NaN; if (/,/.test(t) && /\./.test(t)) t = t.lastIndexOf(',') > t.lastIndexOf('.') ? t.replace(/\./g, '').replace(',', '.') : t.replace(/,/g, ''); else if (/,/.test(t)) { if ((t.match(/,/g) || []).length > 1) t = t.replace(/,/g, ''); else t = t.replace(',', '.'); } return (t.match(/\./g) || []).length > 1 ? NaN : Number(t);
    }
    // a cell as an amount: {v, unit: '' | '%' | 'ppm', nil}
    function amount(s) {
        var t = String(s == null ? '' : s).trim(), m; if (t === '') return null; if (NIL.test(t)) return { v: 0, nil: true, unit: '' };
        m = /^([-+]?[\d.,'\u00a0 ]*\d(?:[eE][-+]?\d+)?)\s*(ppm\s*v?|ppm\s*\(?(?:v|vol|mol)?\)?|mol(?:e)?\s*(?:%|percent)|vol\s*%|wt\s*%|%)?$/i.exec(t); if (!m) return null;
        var u = m[2] || '', n = m[1].trim(), v = number(n);
        return isFinite(v) ? { v: v, unit: /ppm/i.test(u) ? 'ppm' : /wt/i.test(u) ? 'wt' : u ? '%' : '', k: /^[1-9]\d{0,2},\d{3}$/.test(n) ? Number(n.replace(',', '')) : null, kp: /^[1-9]\d{0,2}\.\d{3}$/.test(n) ? Number(n.replace('.', '')) : null } : null;      // k: "1,200" as 1200; kp: "1.200" as 1200
    }
    // a unit that cannot be turned into mol % here: mg/m³, ppm by weight, grains, lb/MMscf
    var ALIEN = /^(ppm\s*\(?\s*w|m?g\s*\/|grains?\b|gr\s*\/|lb\s*\/|kg\s*\/|bbl|gal)/i;
    function alien(s) { var m = /^[-+<]?\s*[\d.,]+\s*([a-z].*)$/i.exec(String(s == null ? '' : s).trim()); return !!(m && ALIEN.test(m[1])); }
    // lines → cells. Tab, semicolon, bar; a comma only when it separates; else the words in front of the first number are the name
    function cells(text) {
        var L = String(text || '').replace(/^\ufeff/, '').replace(/\r\n?/g, '\n').replace(/([=:]\s*[<\d.][\d.,]*(?:\s*(?:%|ppm))?)\s*[,;]\s*(?=[a-z][^=:,;\n]*[=:]\s*[<\d.])/gi, '$1\n').split('\n').map(function (l) { return l.replace(/\u00a0/g, ' '); }).filter(function (l) { return l.trim() !== ''; }), T = L.join('\n'), sep = /\t/.test(T) ? '\t' : /;/.test(T) ? ';' : /\|/.test(T) ? '|' : null;
        function cut(l, c) { var out = [], b = '', q = false, i, h; for (i = 0; i < l.length; i++) { h = l[i]; if (h === '"') q = !q; else if (h === c && !q) { out.push(b.trim()); b = ''; } else b += h; } out.push(b.trim()); return out; }
        if (sep) return L.map(function (l) { return cut(sep === '|' ? l.replace(/^\s*\||\|\s*$/g, '') : l, sep); });
        var safe = L.map(function (l) { return l.replace(/(\d),(\d)-(?=[a-z])/gi, '$1$2-'); });      // 2,2-dimethylbutane
        if (safe.filter(function (l) { return /,\s*[-<\d.]/.test(l) && /[a-z)+%]\s*"?,/i.test(l); }).length * 2 >= L.length || (safe.length < 4 && safe.some(function (l) { return (l.match(/[a-z)+]\s*,/gi) || []).length > 2; }))) {
            var R = safe.map(function (l) { return cut(l, ','); });      // "Methane,85,2": a decimal comma in a list with commas
            if (!/\d\.\d/.test(T) && R.some(function (r) { return r.length === 3; }) && !R.some(function (r) { return r.length > 3; }) && R.every(function (r) { return r.length < 3 || (/^\d+$/.test(r[1]) && /^\d+$/.test(r[2])); })) R = R.map(function (r) { return r.length === 3 ? [r[0], r[1] + ',' + r[2]] : r; });
            return R;
        }
        return safe.map(function (l) {
            var w = l.trim(), g = w.split(/\s{2,}/); if (g.length > 1 && g.slice(1).every(function (c) { return amount(c) || !/\d\s+[-+.\d<]/.test(c); }) && (/[a-z]/i.test(g[0]) || g.length > 2)) return g;
            var k = w.split(/\s+/), i = 0, o; while (i < k.length && !(i > 0 && (NUM.test(k[i]) || NIL.test(k[i]) || (/^<$/.test(k[i]) && k[i + 1])))) i++;
            if (i >= k.length) return k.length > 3 && k.filter(function (c) { return find(c); }).length > 2 ? k : [w];      // a line of names is a heading
            o = NUM.test(k[0]) && i === 1 ? [] : [k.slice(0, i).join(' ')]; if (!o.length) i = 0;
            for (; i < k.length; i++) { if ((/^(ppmv?|mol|mole|vol|wt|%|mol%|vol%|wt%|percent)$/i.test(k[i]) || ALIEN.test(k[i])) && o.length > 1) o[o.length - 1] += ' ' + k[i]; else if (k[i] === '<' && k[i + 1]) { o.push('<' + k[++i]); } else o.push(k[i]); } return o;
        });
    }
    function kind(h) { var s = String(h || '').replace(/[()[\]]/g, ' ').replace(/\s+/g, ' ').trim(); if (!s) return ''; if (HEAD.name.test(s)) return 'name'; if (HEAD.unit.test(s)) return 'unit'; if (HEAD.skip.test(s)) return 'skip'; if (HEAD.wt.test(s)) return 'wt'; if (HEAD.frac.test(s)) return 'frac'; if (HEAD.ppm.test(s)) return 'ppm'; if (HEAD.mol.test(s)) return 'mol'; return ''; }

    function read(text, o) {
        o = o || {}; var R = cells(text), out = { ok: false, error: '', x: {}, m7: null, sg7: null, name: '', date: '', notes: [], warnings: [], rows: [], unread: [], ask: [], printed: {} }, i, k;
        function stop(m) { out.error = m; return out; } if (!R.length) return stop('There is nothing to read');
        if (String(text).length > 200000) return stop('This text is too long for one analysis');
        // components in one line, the numbers below them
        for (i = 0; i < R.length; i++) {
            var c = R[i].map(find), n = c.filter(Boolean).length; if (n < 3 || R[i].filter(function (z) { return amount(z); }).length > 1) continue;
            var H = R[i], u = R[i + 1] && !R[i + 1].some(function (z) { return z !== '' && NUM.test(z); }) ? R[i + 1] : null, V = R.slice(i + (u ? 2 : 1)).filter(function (r) { return r.filter(function (z) { return amount(z); }).length > 1; }); if (!V.length) return stop('The names were read, but there is no line of numbers under them');
            var off = V.every(function (r) { return r.length === H.length + 1; }) ? 1 : 0, lab = V.map(function (r, j) { var q = off ? r[0] : r.filter(function (z, a) { return !c[a] && z !== ''; })[0]; return txt(q || 'line ' + (j + 1)); });
            R = H.map(function (h, a) { return !c[a] && !PROP.test(h) && !/^total/i.test(h) ? null : [h].concat(V.map(function (r) { var z = r[a + off]; return z == null ? '' : u && u[a] && /ppm|%/i.test(u[a]) && NUM.test(z) ? z + ' ' + u[a] : z; })); }).filter(Boolean); R.labels = lab; out.across = true; break;
        }
        // heading, rows, other lines
        var type = R.labels ? ['name'].concat(R.labels.map(function () { return 'mol'; })) : null, head = null, rows = [], total = null, bare = {}, zero = [];
        for (i = 0; i < R.length; i++) {
            var r = R[i], first = r.filter(function (z) { return z !== ''; })[0] || '', at = r.indexOf(first), lead = NUM.test(first) && r[at + 1] && find(r[at + 1]) ? 1 : 0, name = r[at + lead] || '', nums = r.slice(at + lead + 1);
            var isProp = PROP.test(name) && !/^\s*(heptanes|c7)\s*(\+|plus)?\s*$/i.test(name), h = isProp ? null : find(name), any = nums.some(function (z) { return amount(z); }) || !!(h && h.key && nums.some(function (z) { return /\d/.test(z) && !find(z); }));
            if (/^(total|sum)\b/i.test(name) || /^(total|sum)\b/i.test(first)) { if (any) total = nums; continue; }
            if (!h || !any) {
                if (!rows.length && !type) { var ks = r.map(kind), g = ks.filter(function (z) { return z && z !== 'name'; }).length; if (g && (ks.indexOf('name') >= 0 || r.length > 1) && !any) { type = ks; head = r; if (type.indexOf('name') < 0) type[0] = 'name'; continue; } }
                else if (!rows.length && type && !any) { r.forEach(function (z, a) { var q = kind(z); if (q && q !== 'name' && (!type[a] || type[a] === 'mol')) type[a] = q; }); continue; }      // a line of units under the heading
                if (any && isProp) { var v = amount(nums.filter(function (z) { return amount(z); })[0]).v; if (/(c7|heptane|plus)/i.test(name)) { if (/mass|molec|mw|weight/i.test(name) && !/grav|dens/i.test(name)) out.m7 = v; else if (/gravity|\bsg\b/i.test(name)) out.sg7 = v; } else if (/gravity|relative density|\bsg\b/i.test(name) && out.printed.G == null) out.printed.G = v; else if (/molar mass|molec|\bmw\b/i.test(name) && out.printed.M == null) out.printed.M = v; continue; }
                var m = /^(sample|sample name|sample id|well|well name|source|sampling point|date|sample date|sampling date|date sampled)\s*[:=]?\s*(.*)$/i.exec(r.join(' ').trim()); if (m && m[2]) { if (/date/i.test(m[1])) out.date = out.date || txt(m[2].replace(/^[:=]\s*/, '')); else out.name = out.name || txt(m[2].replace(/^[:=]\s*/, '')); continue; }
                var rest = nums.filter(function (z) { return z !== ''; }), lone = !rest.length && /^(.*\S)\s+(\S*\d\S*)$/.exec(name);      // "Methane 85-90", "H2S not measured", "H2S n/a"
                if (any && /[a-z]/i.test(name)) out.unread.push({ name: txt(name), text: txt(nums.join(' ')) });
                else if (h && h.key && (rows.length || type) && rest.length && !find(rest[0])) out.unread.push({ name: txt(name), text: txt(rest.join(' ')) });
                else if (lone && !isProp && !find(lone[2]) && (find(lone[1]) || {}).key) out.unread.push({ name: txt(lone[1]), text: txt(lone[2]) });
                else if (!rest.length && !h && !isProp && (m = /^(\S+(?:\s+(?:sulph?ide|sulfide|dioxide))?)\s+(not\b.*|n\/a|see\b.*|no\b.*)$/i.exec(name)) && (find(m[1]) || {}).key) out.unread.push({ name: txt(m[1]), text: txt(m[2]) });
                continue;
            }
            rows.push({ name: name, h: h, r: r, from: at + lead, nums: nums });
        }
        if (!rows.length) return stop('No component name was found. Paste the names and their mol %, one component per line.');
        // which column holds the mol %
        var wide = rows.reduce(function (a, q) { return Math.max(a, q.r.length); }, 0), cols = []; for (k = 1; k < wide; k++) { if (rows.some(function (q) { return k > q.from && amount(q.r[k]); })) cols.push(k); }
        function colSum(a) { return rows.reduce(function (s, q) { var z = a > q.from ? amount(q.r[a]) : null; return s + (z ? z.unit === 'ppm' ? z.v / 1e4 : z.v : 0); }, 0); }
        var of = function (a) { return type && type[a] || ''; }, mol = cols.filter(function (a) { return of(a) === 'mol' || of(a) === 'frac'; }), wt = cols.filter(function (a) { return of(a) === 'wt'; }), ppm = cols.filter(function (a) { return of(a) === 'ppm'; }), use, lbl = function (a) { return R.labels ? R.labels[a - 1] : head && head[a] ? txt(head[a]) : 'column ' + a; };
        if (!type) { var good = cols.filter(function (a) { var s = colSum(a); return (s >= 95 && s <= 105) || (s >= 0.95 && s <= 1.05); }); mol = cols.length === 1 ? cols : good.length ? good : cols.length ? cols : []; if (mol.length > 1) mol = mol.filter(function (a) { return !(a === mol[0] && rows.every(function (q) { var z = amount(q.r[a]); return !z || Math.abs(z.v - (q.h.key ? TABLE[q.h.key].M : 0)) < 0.1; })); }); }
        if (!mol.length && !wt.length && ppm.length) mol = [ppm[0]]; if (!mol.length && !wt.length) mol = cols.filter(function (a) { return of(a) === ''; }); if (!mol.length && !wt.length) return stop('No column of mol % was found');
        if (mol.length > 1) { out.ask.push({ id: 'pick', text: R.labels ? 'There are ' + mol.length + ' samples in it. Which one?' : 'There are ' + mol.length + ' columns of numbers. Which one is the mol %?', options: mol.map(function (a) { return { value: String(a), label: lbl(a) + ' (adds up to ' + f(colSum(a), 2) + ')' }; }), value: o.pick != null && mol.indexOf(+o.pick) >= 0 ? String(o.pick) : null }); use = o.pick != null && mol.indexOf(+o.pick) >= 0 ? +o.pick : null; } else use = mol.length ? mol[0] : wt[0];
        out.wt = !mol.length; var unitCol = type ? type.indexOf('unit') : -1; if (use == null) return stop(out.ask[0].text); if (R.labels) out.name = out.name || (/^line \d+$/.test(R.labels[use - 1]) ? '' : R.labels[use - 1]);
        // values. A table that writes its other numbers with a point writes "1,200 ppm" for 1200; with a decimal comma, or without any sign of it, the page asks: 1.2 ppm is a thousand times less
        var flat = rows.reduce(function (a, q) { return a.concat(q.r.slice(q.from + 1)); }, []), dot = flat.some(function (z) { return /^\d*\.\d/.test(z); }), com = flat.some(function (z) { return /^\d+,(\d{1,2}|\d{4,})(\D|$)/.test(z); }), three = null, isPpm = false;
        rows = rows.filter(function (q) { var z = use > q.from ? q.r[use] : '', un = unitCol >= 0 ? String(q.r[unitCol] || '') : ''; if (!(alien(z) || (z && ALIEN.test(un)))) return true; out.unread.push({ name: txt(q.name), text: txt(z + (alien(z) ? '' : ' ' + un)), unit: true }); return false; }); if (!rows.length) return stop('No amount in mol %, ppm or wt % was found');
        var vals = rows.map(function (q) {
            var z = use > q.from ? amount(q.r[use]) : null, un = unitCol >= 0 ? String(q.r[unitCol] || '') : '';
            if (!z && ppm.length) { z = amount(q.r[ppm[0]]); if (z) z.unit = 'ppm'; } if (!z) z = q.r[use] ? { bad: true } : { v: 0, empty: true };
            if (!z.bad && z.unit !== 'ppm' && (/ppm/i.test(un) || /ppm/i.test(q.name) || of(use) === 'ppm')) z.unit = 'ppm'; if (!z.bad && z.v < 0) z.bad = true;
            if (z.unit === 'ppm') { isPpm = true; if (z.k != null) { if (!dot || com) three = { q: q, z: z }; if (o.ppmc !== 'point') z.v = z.k; } } return z;
        }), bad = rows.filter(function (q, a) { return vals[a].bad; }); if (bad.length) return stop('“' + txt(bad[0].r[use]) + '” of ' + txt(bad[0].name) + ' is no amount');
        // the other way round: "1.200 ppm" is 1200 in a table that writes its other numbers with a comma, 1.2 in one with points, and a question where nothing shows it
        var raw = rows.map(function (q) { return String(q.r[use] || (ppm.length ? q.r[ppm[0]] : '') || '').trim(); }), pt = vals.some(function (z, a) { return !(z.unit === 'ppm' && z.kp != null) && /^\d*\.\d/.test(raw[a]); });
        if (!pt) vals.forEach(function (z, a) { if (z.unit !== 'ppm' || z.kp == null) return; if (!com) three = { q: rows[a], z: { k: z.kp } }; if (o.ppmc !== 'point' || com) z.v = z.kp; });
        var fr = of(use) === 'frac', s0 = 0; vals.forEach(function (z) { if (z.unit !== 'ppm' && z.unit !== '%') s0 += z.v; }); if (!fr && s0 >= 0.95 && s0 <= 1.05 && !vals.some(function (z) { return z.unit === '%'; })) fr = true;
        vals = vals.map(function (z) { return z.unit === 'ppm' ? z.v / 1e4 : fr && z.unit !== '%' ? z.v * 100 : z.v; }); if (fr) out.notes.push('The numbers are fractions: they were multiplied by 100.');
        if (three) out.ask.push({ id: 'ppmc', text: txt(three.q.name) + ' reads “' + txt(three.q.r[use] || three.q.r[ppm[0]]).replace(/\s*ppm.*$/i, '') + ' ppm”. Which one is it?', options: [{ value: 'thousand', label: f(three.z.k, 0) + ' ppm' }, { value: 'point', label: f(three.z.k / 1000, three.z.k % 1000 ? (three.z.k % 100 ? three.z.k % 10 ? 3 : 2 : 1) : 0) + ' ppm' }], value: /^(thousand|point)$/.test(o.ppmc) ? o.ppmc : null });
        if (isPpm) out.notes.push('ppm was turned into mol % (10,000 ppm = 1 mol %).');
        rows.forEach(function (q, a) { var z = amount(q.r[use]); if (!(z && z.nil && q.h.key)) return; zero.push(txt(q.name)); var lim = q.h.key === 'h2s' && /^<\s*(.+)$/.exec(q.r[use]), l = lim && amount(lim[1]), big = l && (l.unit === 'ppm' || of(use) === 'ppm' || /ppm/i.test(q.name + (unitCol >= 0 ? q.r[unitCol] : '')) ? (l.k || l.v) / 1e4 : fr ? l.v * 100 : l.v); if (big >= 0.01) out.warnings.push('H2S is only given as below ' + txt(lim[1]) + ': 0 was taken. Type the measured value.'); });
        // a total of the heavy end beside its parts is no component
        function part(a) { var kk = squash(rows[a].name); return rows[a].h.key === 'c7' && !/(\+|plus|heavier)$/.test(kk); } var a7 = -1, a6 = -1; rows.forEach(function (q, a) { if (q.h.plus6) a6 = a; else if (q.h.key === 'c7' && !q.h.into && /(\+|plus|heavier)$/.test(squash(String(q.name).replace(/\([^)]*\)/g, '')))) a7 = a; });
        var drop = {}, rest7 = 0, rest6 = 0; rows.forEach(function (q, a) { if (a !== a7 && a !== a6 && q.h.key === 'c7') rest7 += vals[a]; if (a !== a6 && a !== a7 && (q.h.key === 'c6' || q.h.key === 'c7')) rest6 += vals[a]; });
        if (a7 >= 0 && rest7 > 0 && Math.abs(vals[a7] - rest7) <= Math.max(0.002, 0.02 * rest7)) drop[a7] = 1; if (a6 >= 0) { var r6 = rest6 + (a7 >= 0 && !drop[a7] ? vals[a7] : 0); if (r6 > 0 && Math.abs(vals[a6] - r6) <= Math.max(0.002, 0.02 * r6)) drop[a6] = 1; }
        [a7, a6].forEach(function (a) { if (a >= 0 && drop[a]) out.notes.push(txt(rows[a].name) + ' is the total of the lines beside it and was not counted twice.'); });
        var seen = {}, into = {}, six = a6 >= 0 && !drop[a6];
        for (i = 0; i < rows.length; i++) {
            var q = rows[i], key = q.h.key, w = squash(q.name.replace(/\([^)]*\)/g, '')); if (drop[i]) { out.rows.push({ name: txt(q.name), key: null, value: vals[i], out: 'a total' }); continue; }
            if (!key) { out.unread.push({ name: txt(q.name), value: vals[i], text: f(vals[i], 3) + (out.wt ? ' wt %' : ' mol %') }); continue; }
            if (seen[w]) return stop('“' + txt(q.name) + '” stands twice in it. Paste one table at a time.'); seen[w] = 1;
            if (q.h.plus6) key = o.c6plus === 'c7' || rest6 > 0 ? 'c7' : 'c6'; if (q.h.into || (q.h.plus6 && key === 'c7')) (into[key] = into[key] || []).push(txt(q.name)); else if (key === 'c7') (into.own = into.own || []).push(txt(q.name));
            out.x[key] = (out.x[key] || 0) + vals[i]; out.rows.push({ name: txt(q.name), key: key, value: vals[i] });
        }
        if (six && !(rest6 > 0)) out.ask.push({ id: 'c6plus', text: 'The report ends at C6+. Take it as C6, or as C7+?', options: [{ value: 'c6', label: 'C6' }, { value: 'c7', label: 'C7+' }], value: o.c6plus === 'c7' ? 'c7' : o.c6plus === 'c6' ? 'c6' : null, preset: 'c6' });
        if (out.wt) {                                 // wt % only: x = (w / M) / Σ (w / M)
            var s = 0; Object.keys(out.x).forEach(function (z) { s += out.x[z] / (z === 'c7' && out.m7 ? out.m7 : TABLE[z].M); }); var ws = sum(out.x); if (!(s > 0)) return stop('All amounts are 0'); Object.keys(out.x).forEach(function (z) { out.x[z] = 100 * out.x[z] / (z === 'c7' && out.m7 ? out.m7 : TABLE[z].M) / s; }); out.rows.forEach(function (z) { if (z.key) z.wt = true; });
            out.warnings.push('The report gives only wt %. It was turned into mol % with the molar masses' + (Math.abs(ws - 100) > 0.5 ? '; its wt % add up to ' + f(ws, 2) : '') + '.');
        }
        Object.keys(out.x).forEach(function (z) { out.x[z] = Number(out.x[z].toFixed(6)); if (!out.x[z]) delete out.x[z]; }); if (!Object.keys(out.x).length) return stop('All amounts are 0');
        function list(l) { return l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]; }
        if (into.c7) out.notes.push(list((into.own || []).concat(into.c7)) + ' were added up to C7+: ' + f(out.x.c7 || 0, 3) + ' mol %.'); if (into.c6) out.notes.push(list(into.c6) + (into.c6.length > 1 ? ' were' : ' was') + ' counted as C6.'); if (into.ic5) out.notes.push(list(into.ic5) + ' was added to i-pentane.');
        if (into.n2) out.notes.push('Argon was counted as nitrogen.'); if (into.o2) out.notes.push(list(into.o2) + ' was counted as oxygen.'); if (zero.length) out.notes.push((zero.length > 4 ? zero.length + ' components' : list(zero)) + ' below the limit of the laboratory or not found: 0.');
        out.unread.forEach(function (z) { out.warnings.push('Not read: ' + z.name + (z.text ? ' (' + z.text + ')' : '') + (z.unit ? '. This unit cannot be turned into mol % here: type the value.' : '.')); });
        out.sum = sum(out.x); if (total && !out.wt) { var tz = amount(total[use - 1] !== undefined && amount(total[use - 1]) ? total[use - 1] : total.filter(function (z) { return amount(z); })[0]); if (tz) { var tv = fr && tz.v <= 1.5 ? tz.v * 100 : tz.v; out.printed.total = tv; if (Math.abs(tv - out.sum) > 0.02) out.warnings.push('The report adds up to ' + f(tv, 2) + ', the components that were read to ' + f(out.sum, 2) + '.'); } }
        if (n0(out.x.h2s) > 40) out.ask.push({ id: 'h2s', text: 'H2S reads ' + f(out.x.h2s, 1) + '. Is this mol %?', options: [{ value: 'mol', label: 'mol %' }, { value: 'ppm', label: 'ppm' }], value: o.h2s === 'mol' || o.h2s === 'ppm' ? o.h2s : null }); if (o.h2s === 'ppm') { out.x.h2s = Number((out.x.h2s / 1e4).toFixed(6)); out.sum = sum(out.x); }
        if (out.sum <= 110 && out.sum >= 90) { var g2 = compute({ x: full(out.x), m7: out.m7 >= 95 && out.m7 <= 400 && out.sg7 ? out.m7 : null, sg7: out.m7 >= 95 && out.m7 <= 400 && out.sg7 ? out.sg7 : null }); if (g2.M) { out.G = g2.G; out.M = g2.M; [['G', 'a gravity of ', 3], ['M', 'a molar mass of ', 2]].forEach(function (z) { var v = out.printed[z[0]]; if (v > 0 && Math.abs(v / g2[z[0]] - 1) > 0.01) out.warnings.push('The report gives ' + z[1] + f(v, z[2]) + ', the components give ' + f(g2[z[0]], z[2]) + '.'); }); } }
        out.ok = true; return out;
    }

    // ── store ────────────────────────────────────────────────────────
    function clean(o) {                               // what may stand in the store: known components, finite numbers, short texts
        if (!o || typeof o !== 'object' || !o.x || typeof o.x !== 'object') return null; var x = {}, n = 0; ORDER.forEach(function (k) { var v = has(o.x, k) ? n0(o.x[k]) : 0; if (fin(v) && v > 0 && v <= 100) { x[k] = v; n++; } }); var m = opt(o.m7), s = opt(o.sg7);
        return { v: 1, x: x, m7: fin(m) && m >= 95 && m <= 400 ? m : null, sg7: fin(s) && s >= 0.65 && s <= 1 ? s : null, name: txt(o.name), date: txt(o.date), src: /^(paste|typed|flareghg)$/.test(o.src) ? o.src : 'typed', ts: fin(o.ts) ? o.ts : 0, n: n };
    }
    function get() { var o = null; try { o = clean(JSON.parse(G.localStorage.getItem(KEY) || 'null')); } catch (e) { o = null; } if (!o || !o.n) return null; delete o.n; return o; }
    function fire(ts) { try { if (G.document && G.document.dispatchEvent && typeof CustomEvent === 'function') G.document.dispatchEvent(new CustomEvent('wts:gascomp-changed', { detail: { ts: ts } })); } catch (e) { /* no document */ } }
    function write(s) { try { if (s == null) { if (G.WTS_lsRemove) return G.WTS_lsRemove(KEY) !== false; G.localStorage.removeItem(KEY); return true; } /* ls-raw: fallback */ if (G.WTS_lsSet) return G.WTS_lsSet(KEY, s) !== false; G.localStorage.setItem(KEY, s); return true; } /* ls-raw: fallback */ catch (e) { return false; } }
    function set(obj, o) {
        var E = [], x = obj && obj.x || {}; ORDER.forEach(function (k) { var v = n0(x[k]); if (!(fin(v) && v >= 0 && v <= 100)) E.push(TABLE[k].name + ' goes from 0 to 100 mol %'); }); var m = opt(obj && obj.m7), s = opt(obj && obj.sg7); if (m != null && !(m >= 95 && m <= 400)) E.push('C7+ molar mass goes from 95 to 400'); if (s != null && !(s >= 0.65 && s <= 1)) E.push('C7+ liquid gravity goes from ' + f(0.65, 2) + ' to ' + f(1, 2)); if (E.length) return { ok: false, errors: E };
        var c = clean({ x: x, m7: m, sg7: s, name: obj.name, date: obj.date, src: o && o.source || obj.src, ts: Date.now() }); if (!c.n) return clear(); delete c.n; if (!write(JSON.stringify(c))) return { ok: false, errors: ['The storage of this device is full: the composition was not kept'] }; fire(c.ts); return { ok: true, errors: [], ts: c.ts };
    }
    function clear() { var had = false; try { had = G.localStorage.getItem(KEY) != null; } catch (e) { had = false; } if (had) { write(null); fire(Date.now()); } return { ok: true, errors: [] }; }
    // "Sample A, 12 Dec 2026, gravity 0.759"
    function label(o) { var c = o || get(), r = c && compute(c); if (!c) return ''; return [c.name, c.date, r.G ? 'gravity ' + f(r.G, 3) : ''].filter(Boolean).join(', '); }
    // what other pages take; at(p psia, t °F) → compute() there. null: nothing stored, or an analysis that is refused
    function take() {
        var c = get(), r = c && compute(c); if (!r || !r.ok) return null;
        return { name: label(c), ts: c.ts, comp: c, r: r, sg: r.G, sgReal: r.Greal, M: r.M, co2: r.viaGravity.co2, h2s: r.viaGravity.h2s, n2: r.viaGravity.n2, note: r.viaGravity.note,
            hhv: r.atBase.hhv, lhv: r.atBase.lhv,      // per scf of the app (Std in the header), like the rate they are multiplied with
            at: function (p, t) { return fin(p) && fin(t) ? compute({ x: c.x, m7: c.m7, sg7: c.sg7, p: p, t: t }) : null; } };
    }

    G.WTS_gascomp = { VERSION: VERSION, KEY: KEY, TABLE: TABLE, ORDER: ORDER.slice(), UNITS: UNITS.map(function (u) { return u.u; }), M_AIR: M_AIR, compute: compute, curve: curve, convert: convert, zBases: zBases, sum: sum, sumState: sumState, full: full, heavy: heavy, keyOf: keyOf, read: read, get: get, set: set, clear: clear, label: label, take: take, _cells: cells };

    G.WTS_methods = G.WTS_methods || { queue: [] };
    var reg = G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); };
    [
        ['gascomp.z.kaywa', 'Z of a gas from its composition: mole-fraction rule, sour gas correction, Dranchuk and Abou-Kassem', 'verified', 'Kay 1936; Wichert and Aziz 1972; Dranchuk and Abou-Kassem 1975', 'gascomp.test.js GC2', 'Within 2 % of the AGA 8 detail method up to gravity 0.81 and H2S 30 %, 6 % at gravity 0.9'],
        ['gascomp.k.real', 'Heat capacity ratio and speed of sound of the real gas from the composition', 'provisional', 'Smith, Van Ness and Abbott, 7th edition', 'gascomp.test.js GC4', 'k 1 to 5 % low, speed of sound within 2 % of the AGA 8 detail method'],
        ['gascomp.heating', 'Heating value and Wobbe index from the composition', 'provisional', 'GPA 2145 class of ideal heating values', 'gascomp.test.js GC1', 'The sum of the ideal values equals Flare Emissions; no published worked example is pinned for the real gas'],
        ['gascomp.c7plus', 'Critical temperature and pressure of C7+ from molar mass and gravity', 'provisional', 'Riazi and Daubert 1987', 'gascomp.test.js GC5', ''],
        ['gascomp.lfl', 'Lower flammable limit of a mixture (Le Chatelier)', 'provisional', 'IEC 60079-20 class of limits; ethane, i-butane, n-pentane and heptane to be checked in the standard', 'gascomp.test.js GC5', 'The lower of the published limits: it gives the longer distance']
    ].forEach(function (m) { reg({ key: m[0], module: 'gascomp', title: m[1], status: m[2], kind: 'method', source: m[3], test: m[4], usedBy: ['gaspvt'], isDefault: false, note: m[5] }); });
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, C = G.WTS_gascomp; if (!C || !G.PRiSM_pvt_correlations) return;
    var r = C.compute({ x: { c1: 100 }, p: 1000, t: 100 }), bad = []; if (Math.abs(r.M - 16.043) > 1e-9 || Math.abs(r.lhv - 909.376) > 1e-3 || Math.abs(r.air - 9.548) > 1e-3) bad.push('methane'); if (C.keyOf('Iso-Butane') !== 'ic4') bad.push('names');
    if (bad.length && typeof console !== 'undefined') console.error('[gascomp self-test] FAILED: ' + bad.join(', '));
})();
