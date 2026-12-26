// =============================================================================
// PRiSM — 52-prism-matbal.js  (Round 8, release 5.0 lane L3; docs/V5-PLAN.md §3.3, §4.3; fixture tests/_v5-l3-shapes.js)
// -----------------------------------------------------------------------------
// Material balance: an in-place volume check from a pressure / cumulative table.
//
//   PRiSM_matbal.oil(input)      → {ok, errors, warnings, rows:[{p_psia, F_mstb, Eo, Eg, Efw, Et, We_mstb?}], fit, fitFree, campbell,
//                                    driveIndices, aquifers?, verified:false, label}
//   PRiSM_matbal.gas(input)      → {ok, …, rows:[{p_psia, Gp_mmscf, z, poz, Bg?, F_mstb?, Eg?}], fit:{form:'p_over_z', G_bscf, intercept,
//                                    slope, r2, n}, cole?, aquifers?, verified:false, label}
//   PRiSM_matbal.aquifer(input)  → {ok, model, rows:[{t_days, p_psia, We_mstb}], alternatives:[{model, We_mstb[]}], verified:false, label}
//   PRiSM_matbal.parse(text)     → {ok, rows, columns, errors}  (pasted table with a header row)
//   PRiSM_renderMatbalTool(host) Tools drawer entry "Material balance" + the Tab-2 panel prism_mb (same renderer, scoped per mount)
//
// UNITS (field): p psia; Np, Wp, Winj in MSTB; Gp, Ginj in MMscf; Bo, Bw in rb/STB; Bg in rb/Mscf (the 16-pvt Bg unit,
//   5.035·z·T/p); Rs scf/STB; cw, cf 1/psi; F, We and the in-place N in Mrb / MSTB (N reported in MMSTB), G in Bscf; t in days.
//   Rows may carry an optional t_days (needed only by the aquifer models; a 5.0 additive field — fixture MB_FIELDS has no time column).
//
// METHOD — Havlena & Odeh (1963) straight-line forms:
//   F  = Np·Bo + (Gp·1000 − Np·Rs)·Bg/1000 + (Wp − Winj)·Bw − Ginj·Bg       (undersaturated rows without Gp: Rs = Rsi, F = Np·Bo + …)
//   Eo = (Bo − Boi) + (Rsi − Rs)·Bg/1000;  Eg = Boi·(Bg/Bgi − 1);  Efw = (1 + m)·Boi·(cw·Swi + cf)/(1 − Swi)·(pi − p);  Et = Eo + m·Eg + Efw
//   fit F_vs_Et_origin: N = Σ F·Et / Σ Et² (least squares through the origin); a free-intercept line is reported beside it;
//   with an aquifer F_over_Et_vs_We_over_Et: F/Et = N + s·We/Et (s = the aquifer strength scale; 1 for a fully specified aquifer).
//   Gas p/z: p/z·(1 − ce·(pi − p)) = (pi/zi)·(1 − Gp/G) (the overpressured correction ce = (cw·Swi + cf)/(1 − Swi) only as an option;
//   recalled form), G = −intercept / slope; Cole diagnostic F/Eg vs Gp with F = Gp·Bg + Wp·Bw, Eg = Bg − Bgi.
//   Campbell diagnostic F/Et vs F. Drive indices at the last row from the fitted N: depletion N·Eo/F, gas cap N·m·Eg/F,
//   compaction / water expansion N·Efw/F, water s·We/F.
//   Aquifers (recalled forms, provisional): Fetkovich (1971) pseudo-steady state; van Everdingen & Hurst (1949) radial
//   superposition We = U·Σ Δp_j·W_D(t_D − t_Dj) with W_D from the Laplace solution by Stehfest inversion (infinite or bounded);
//   Carter & Tracy (1960) with the constant-rate infinite-aquifer p_D. The models are not unique: every model the inputs allow is
//   run and shown side by side.
//   The forward tank of Well Performance (WTS_wp_forecast.tank, 49-calc-wp-cases.js) uses the same F / Et terms on its own PVT;
//   prism-matbal.test.js pins the identity (same F and Et, N recovered) rather than calling its closures on a pasted table.
//   PVT: rows may omit Bo / Rs / Bg / z when input.pvt = {api, sgg, T_F, pb?} is given: Standing Rs / Bo, undersaturated Bo, DAK z
//   with Sutton pseudo-criticals and Bg from 16-pvt (PRiSM_pvt_correlations; provenance 'correlation').
//
// D17 — every result carries verified:false and the provisional label (O11: the course-notes N is not reproduced: cw / cf / Swi and
// the regression form are not sourced; L3-MB-F / L3-MB-EFW pin the arithmetic only). N and G are not reserves.
// CONVENTIONS — single outer IIFE, window.PRiSM_* names, no timers, no polling, no function wrapping; rendering writes no storage.
// =============================================================================

(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var D = G.document || null;
    var PROV = 'provisional — not verified against a published example';
    var LABEL = 'Material balance (' + PROV + '): an in-place check, not booked reserves.';
    var CAMPBELL_FLAT = 0.05;      // ASSUMED: |relative change of F/Et over the F range| below 5 % reads as flat
    var BG_RB_PER_MSCF = 'rb/Mscf';
    var DAY_TD = 0.0002637 * 24;   // t_D per (k·t_day/(φ·μ·ct·r²)); the PRiSM 0.0002637 constant per hour × 24
    var U_CONST = 2 * Math.PI / 5.614583;   // 1.1191 rb/(ft³) — U = 1.119·φ·ct·h·ro²·f

    function isNum(v) { return typeof v === 'number' && isFinite(v); }
    function isPos(v) { return isNum(v) && v > 0; }
    function isArr(a) { return !!a && typeof a !== 'string' && typeof a.length === 'number'; }
    function toArr(a) { return isArr(a) ? Array.prototype.slice.call(a) : []; }
    function num(v) {
        if (v === null || v === undefined || v === '') return null;
        if (typeof v === 'number') return isFinite(v) ? v : null;
        var x = (typeof G.WTS_parseNumber === 'function') ? G.WTS_parseNumber(String(v)) : parseFloat(String(v));
        return isNum(x) ? x : null;
    }
    function clone(v) { if (v == null) return v; try { return JSON.parse(JSON.stringify(v)); } catch (e) { return null; } }
    function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;'); }
    function fmt(v, sig) {
        if (!isNum(v)) return '—';
        var x = Number(v.toPrecision(sig || 4));
        if (typeof G.WTS_numFormat === 'function') { try { return G.WTS_numFormat(x); } catch (e) { /* fall back */ } }
        return String(x);
    }
    function w(code, msg) { return { code: code, msg: msg }; }
    function st() { if (!G.PRiSM_state || typeof G.PRiSM_state !== 'object') G.PRiSM_state = {}; return G.PRiSM_state; }
    function base(extra) {
        var o = { ok: false, errors: [], warnings: [], verified: false, label: LABEL, provisional: PROV };
        for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) o[k] = extra[k];
        return o;
    }
    // Stehfest N = 12 (the app's weights when they are on window, else the same weights computed here, as 53 does — no eval)
    var _SW = null;
    function _stehW() {
        if (_SW) return _SW;
        var t = G.PRiSM_STEHFEST_W;
        if (t && t[12] && t[12].length === 12) { _SW = Array.prototype.slice.call(t[12]); return _SW; }
        var N = 12, N2 = 6, fact = [1];
        for (var i = 1; i <= 2 * N; i++) fact[i] = fact[i - 1] * i;
        var W = new Array(N);
        for (var n = 1; n <= N; n++) {
            var sum = 0;
            for (var k = Math.floor((n + 1) / 2); k <= Math.min(n, N2); k++) {
                sum += Math.pow(k, N2) * fact[2 * k] / (fact[N2 - k] * fact[k] * fact[k - 1] * fact[n - k] * fact[2 * k - n]);
            }
            W[n - 1] = (((n + N2) % 2 === 0) ? 1 : -1) * sum;
        }
        _SW = W;
        return W;
    }
    function _stehfest(fn, t) {
        var W = _stehW(), a = Math.LN2 / t, acc = 0;
        for (var i = 1; i <= 12; i++) acc += W[i - 1] * fn(i * a);
        return a * acc;
    }
    function _bessel() {
        var AI = G.PRiSM_autoInterp;
        var b = AI && AI.kernels && AI.kernels.bessel;
        return (b && typeof b.K0e === 'function' && typeof b.I1e === 'function') ? b : null;
    }

    // ── least squares ───────────────────────────────────────────────────────
    function lsq(x, y) {
        var n = x.length, sx = 0, sy = 0, sxx = 0, sxy = 0, syy = 0, i;
        if (n < 2) return null;
        for (i = 0; i < n; i++) { sx += x[i]; sy += y[i]; sxx += x[i] * x[i]; sxy += x[i] * y[i]; syy += y[i] * y[i]; }
        var den = n * sxx - sx * sx;
        if (!(Math.abs(den) > 0)) return null;
        var slope = (n * sxy - sx * sy) / den, icpt = (sy - slope * sx) / n;
        var ym = sy / n, ssT = 0, ssR = 0;
        for (i = 0; i < n; i++) { ssT += (y[i] - ym) * (y[i] - ym); var e = y[i] - (icpt + slope * x[i]); ssR += e * e; }
        return { slope: slope, intercept: icpt, r2: ssT > 0 ? 1 - ssR / ssT : 1, n: n };
    }
    function lsqOrigin(x, y) {
        var n = x.length, sxx = 0, sxy = 0, sy = 0, i;
        if (n < 1) return null;
        for (i = 0; i < n; i++) { sxx += x[i] * x[i]; sxy += x[i] * y[i]; sy += y[i]; }
        if (!(sxx > 0)) return null;
        var slope = sxy / sxx, ym = sy / n, ssT = 0, ssR = 0;
        for (i = 0; i < n; i++) { ssT += (y[i] - ym) * (y[i] - ym); var e = y[i] - slope * x[i]; ssR += e * e; }
        // centred R² (conservative for a line through the origin); 1 for a single point
        return { slope: slope, intercept: 0, r2: n > 1 && ssT > 0 ? 1 - ssR / ssT : 1, n: n };
    }

    // ── PVT fill from 16-pvt (rows missing Bo / Rs / Bg / z) ────────────────
    function pvtFill(rows, pvt, fluid, warnings) {
        var L = G.PRiSM_pvt_correlations;
        if (!pvt || !L) return;
        var api = num(pvt.api), sgg = num(pvt.sgg), T = num(pvt.T_F), pb = num(pvt.pb);
        if (!isNum(T) || !isPos(sgg)) { warnings.push(w('PVT_INPUT', 'PVT fill needs the gas gravity and the temperature.')); return; }
        var Tpc = L.Tpc_sutton(sgg), Ppc = L.Ppc_sutton(sgg), used = false;
        var zAt = function (p) { return L.Z_dranchukAbouKassem((T + 459.67) / Tpc, p / Ppc); };
        rows.forEach(function (r) {
            var p = r.p_psia;
            if (!isPos(p)) return;
            if (!isPos(r.z) && fluid === 'gas') { r.z = zAt(p); used = true; }
            if (!isPos(r.Bg)) { var z = isPos(r.z) ? r.z : zAt(p); r.Bg = L.Bg(p, T, z); used = true; }
            if (fluid === 'oil' && isPos(api)) {
                var pEff = isPos(pb) ? Math.min(p, pb) : p;
                if (!isNum(r.Rs)) { r.Rs = L.Rs_standing(api, sgg, pEff, T); used = true; }
                if (!isPos(r.Bo)) {
                    var Rsb = L.Rs_standing(api, sgg, pEff, T), Bob = L.Bo_standing(api, sgg, Rsb, T);
                    r.Bo = (isPos(pb) && p > pb) ? L.Bo_undersaturated(Bob, api, sgg, Rsb, p, T, pb) : Bob; used = true;
                }
            }
        });
        if (used) warnings.push(w('PVT_CORRELATION', 'Some PVT values come from the PRiSM correlations (Standing Rs / Bo, DAK z, Bg) — provenance: correlation.'));
    }

    function normRows(list) {
        return toArr(list).map(function (r) {
            r = r || {};
            var o = {};
            ['p_psia', 'Np_mstb', 'Gp_mmscf', 'Wp_mstb', 'Winj_mstb', 'Ginj_mmscf', 'Bo', 'Rs', 'Bg', 'Bw', 'z', 't_days'].forEach(function (k) { o[k] = num(r[k]); });
            return o;
        });
    }

    // ── aquifer influence functions ─────────────────────────────────────────
    // W_D(t_D): radial aquifer, constant terminal pressure (van Everdingen & Hurst 1949), Laplace domain, inverted by Stehfest.
    //   infinite: W̄_D = K1(√s) / (s^{3/2}·K0(√s)); bounded (reD): W̄_D = [I1(b)K1(a) − K1(b)I1(a)] / (s^{3/2}[I0(a)K1(b) + K0(a)I1(b)]),
    //   a = √s, b = a·reD, written with the scaled functions so nothing overflows.
    function WDlap(s, reD, B) {
        var a = Math.sqrt(s);
        var s32 = s * a;
        if (!isPos(reD) || a * (reD - 1) > 40) return B.K1e(a) / (s32 * B.K0e(a));
        var b = a * reD, e2 = Math.exp(2 * (a - b));
        var numr = B.I1e(b) * B.K1e(a) - B.K1e(b) * B.I1e(a) * e2;
        var den = s32 * (B.I0e(a) * B.K1e(b) * e2 + B.K0e(a) * B.I1e(b));
        return numr / den;
    }
    // p_D(t_D) for a constant rate at the inner boundary of an infinite radial aquifer (Carter & Tracy 1960 use it): p̄_D = K0(√s)/(s^{3/2}K1(√s));
    // p_D′ = L⁻¹[s·p̄_D] (p_D(0) = 0).
    function PDlap(s, B) { var a = Math.sqrt(s); return B.K0e(a) / (s * a * B.K1e(a)); }
    function PDdlap(s, B) { var a = Math.sqrt(s); return B.K0e(a) / (a * B.K1e(a)); }
    function kernels() {
        var B = _bessel();
        if (!B) return null;
        var inv = function (fn, t) { if (!(t > 0)) return 0; try { return _stehfest(fn, t); } catch (e) { return NaN; } };
        return {
            WD: function (tD, reD) { return inv(function (s) { return WDlap(s, reD, B); }, tD); },
            PD: function (tD) { return inv(function (s) { return PDlap(s, B); }, tD); },
            PDd: function (tD) { return inv(function (s) { return PDdlap(s, B); }, tD); }
        };
    }

    function aqParams(a) {
        a = a || {};
        var o = {};
        ['k_md', 'phi', 'mu_cp', 'ct', 'h_ft', 'ro_ft', 're_ft', 'theta_deg', 'Wei_mrb', 'J'].forEach(function (k) { o[k] = num(a[k]); });
        o.f = isPos(o.theta_deg) ? Math.min(360, o.theta_deg) / 360 : 1;
        o.model = a.model;
        return o;
    }
    function _radialReady(a) { return isPos(a.k_md) && isPos(a.phi) && isPos(a.mu_cp) && isPos(a.ct) && isPos(a.h_ft) && isPos(a.ro_ft); }
    function _fetkReady(a) { return (isPos(a.Wei_mrb) && isPos(a.J)) || (_radialReady(a) && isPos(a.re_ft) && a.re_ft > a.ro_ft); }

    // van Everdingen & Hurst superposition; We in Mrb
    function weVEH(rows, pi, a, K) {
        var U = U_CONST * a.phi * a.ct * a.h_ft * a.ro_ft * a.ro_ft * a.f;     // rb/psi
        var tdc = DAY_TD * a.k_md / (a.phi * a.mu_cp * a.ct * a.ro_ft * a.ro_ft);
        var reD = isPos(a.re_ft) ? a.re_ft / a.ro_ft : null;
        var t = [0].concat(rows.map(function (r) { return r.t_days; })), p = [pi].concat(rows.map(function (r) { return r.p_psia; }));
        var dp = [];
        for (var j = 0; j < t.length - 1; j++) dp.push(j === 0 ? (p[0] - p[1]) / 2 : (p[j - 1] - p[j + 1]) / 2);
        var out = [];
        for (var n = 1; n < t.length; n++) {
            var we = 0;
            for (var k = 0; k < n; k++) we += dp[k] * K.WD(tdc * (t[n] - t[k]), reD);
            out.push(U * we / 1000);
        }
        return { We: out, U_rb_psi: U, tdPerDay: tdc, reD: reD };
    }
    // Carter & Tracy; We in Mrb
    function weCT(rows, pi, a, K) {
        var U = U_CONST * a.phi * a.ct * a.h_ft * a.ro_ft * a.ro_ft * a.f;
        var tdc = DAY_TD * a.k_md / (a.phi * a.mu_cp * a.ct * a.ro_ft * a.ro_ft);
        var out = [], We = 0, tDp = 0;
        rows.forEach(function (r) {
            var tD = tdc * r.t_days, dpn = pi - r.p_psia;
            var PD = K.PD(tD), PDd = K.PDd(tD);
            We = We + (tD - tDp) * (U * dpn - We * PDd) / (PD - tDp * PDd);
            tDp = tD;
            out.push(We / 1000);
        });
        return { We: out, U_rb_psi: U, tdPerDay: tdc };
    }
    // Fetkovich pseudo-steady state; We in Mrb
    function weFetk(rows, pi, a) {
        var Wei = isPos(a.Wei_mrb) ? a.Wei_mrb * 1000 : null, J = a.J;
        if (!isPos(Wei)) {
            var Wi = Math.PI * (a.re_ft * a.re_ft - a.ro_ft * a.ro_ft) * a.h_ft * a.phi * a.f / 5.614583;   // rb
            Wei = a.ct * Wi * pi;
        }
        if (!isPos(J)) J = 0.00708 * a.k_md * a.h_ft * a.f / (a.mu_cp * (Math.log(a.re_ft / a.ro_ft) - 0.75));
        var out = [], We = 0, pa = pi, pPrev = pi, tPrev = 0;
        rows.forEach(function (r) {
            var pr = (pPrev + r.p_psia) / 2, dt = r.t_days - tPrev;
            var dW = (Wei / pi) * (pa - pr) * (1 - Math.exp(-J * pi * dt / Wei));
            We += dW; pa = pi * (1 - We / Wei); pPrev = r.p_psia; tPrev = r.t_days;
            out.push(We / 1000);
        });
        return { We: out, Wei_rb: Wei, J: J };
    }
    var AQ_MODELS = ['fetkovich', 'veh', 'carterTracy'];
    function aquifer(input) {
        input = input || {};
        var out = base({ model: null, rows: [], alternatives: [] });
        var pi = num(input.pi_psia), rows = normRows(input.rows).filter(function (r) { return isPos(r.p_psia); });
        var a = aqParams(input.aquifer || input);
        var model = a.model || 'veh';
        if (AQ_MODELS.indexOf(model) === -1) { out.errors.push('Unknown aquifer model "' + model + '" (fetkovich, veh, carterTracy).'); return out; }
        if (!isPos(pi)) out.errors.push('The initial pressure pi (psia) is needed.');
        if (!rows.length) out.errors.push('No rows with a pressure.');
        if (rows.some(function (r) { return !isNum(r.t_days) || r.t_days < 0; })) { out.errors.push('The aquifer models need the time t_days on every row.'); out.code = 'NO_TIME'; }
        for (var i = 1; i < rows.length; i++) if (isNum(rows[i].t_days) && isNum(rows[i - 1].t_days) && rows[i].t_days <= rows[i - 1].t_days) { out.errors.push('t_days must increase row by row.'); break; }
        if (out.errors.length) return out;
        var lead0 = rows[0].t_days === 0;   // an initial row (t = 0) is pi itself: We = 0 there; results stay aligned to the input rows
        if (lead0) rows = rows.slice(1);
        if (!rows.length) { out.errors.push('Enter at least one row after t = 0.'); return out; }
        var K = kernels();
        var runs = {};
        function runOne(m) {
            if (m === 'fetkovich') return _fetkReady(a) ? weFetk(rows, pi, a) : null;
            if (!_radialReady(a)) return null;
            if (!K) return { error: 'MISSING_ENGINE' };
            return m === 'veh' ? weVEH(rows, pi, a, K) : weCT(rows, pi, a, K);
        }
        AQ_MODELS.forEach(function (m) { runs[m] = runOne(m); });
        var main = runs[model];
        if (!main) { out.errors.push('The ' + model + ' aquifer needs ' + (model === 'fetkovich' ? 'Wei_mrb and J, or the radial geometry with re_ft' : 'k_md, phi, mu_cp, ct, h_ft and ro_ft') + '.'); return out; }
        if (main.error) { out.errors.push('The Stehfest / Bessel kernels are not available.'); out.code = 'MISSING_ENGINE'; return out; }
        out.ok = true;
        out.model = model;
        var al = function (We) { return lead0 ? [0].concat(We) : We; };
        var allRows = lead0 ? [{ t_days: 0, p_psia: pi }].concat(rows) : rows;
        out.rows = allRows.map(function (r, k) { return { t_days: r.t_days, p_psia: r.p_psia, We_mstb: al(main.We)[k] }; });
        out.params = { U_rb_psi: main.U_rb_psi || null, tdPerDay: main.tdPerDay || null, Wei_rb: main.Wei_rb || null, J: main.J || null, reD: main.reD || null, f: a.f };
        AQ_MODELS.forEach(function (m) {
            if (m === model || !runs[m] || runs[m].error) return;
            out.alternatives.push({ model: m, We_mstb: al(runs[m].We) });
        });
        out.warnings.push(w('NON_UNIQUE', 'Aquifer models are not unique: several models (and parameter sets) can match the same history; compare the alternatives.'));
        return out;
    }

    // ── oil ─────────────────────────────────────────────────────────────────
    function oil(input) {
        input = input || {};
        var out = base({ fluid: 'oil', rows: [], fit: null, fitFree: null, campbell: null, driveIndices: null, aquifers: null });
        var pi = num(input.pi_psia), Boi = num(input.Boi), Rsi = num(input.Rsi), Bgi = num(input.Bgi);
        var cw = num(input.cw) || 0, cf = num(input.cf) || 0, Swi = num(input.Swi) || 0, m = num(input.m) || 0;
        var rows = normRows(input.rows);
        pvtFill(rows, input.pvt, 'oil', out.warnings);
        if (!isPos(pi)) out.errors.push('The initial pressure pi (psia) is needed.');
        if (!isPos(Boi)) out.errors.push('Boi (rb/STB) is needed.');
        if (Swi < 0 || Swi >= 1) out.errors.push('Swi must be in [0, 1).');
        if (cw < 0 || cf < 0) out.errors.push('cw and cf must be ≥ 0.');
        if (m < 0) out.errors.push('The gas-cap ratio m must be ≥ 0.');
        if (m > 0 && !isPos(Bgi)) out.errors.push('A gas cap (m > 0) needs Bgi (rb/Mscf).');
        if (!rows.length) out.errors.push('Enter at least one row.');
        rows.forEach(function (r, i) {
            var lab = 'Row ' + (i + 1) + ': ';
            if (!isPos(r.p_psia)) out.errors.push(lab + 'pressure must be > 0.');
            else if (isPos(pi) && r.p_psia > pi) out.errors.push(lab + 'pressure above pi.');
            if (!isNum(r.Np_mstb) || r.Np_mstb < 0) out.errors.push(lab + 'Np (MSTB) must be ≥ 0.');
            if (!isPos(r.Bo)) out.errors.push(lab + 'Bo (rb/STB) is needed.');
            var sat = isNum(r.Rs) && isNum(Rsi) && r.Rs < Rsi - 1e-9;
            if ((sat || m > 0 || isNum(r.Gp_mmscf)) && !isPos(r.Bg)) out.errors.push(lab + 'Bg (rb/Mscf) is needed (free gas, gas cap or Gp).');
            if (sat && !isNum(r.Gp_mmscf)) out.errors.push(lab + 'below the bubble point (Rs < Rsi) the cumulative gas Gp is needed.');
            if (isNum(r.Rs) && !isNum(Rsi)) out.errors.push(lab + 'Rs given without Rsi.');
            if (isNum(r.Gp_mmscf) && !isNum(r.Rs) && !isNum(Rsi)) out.errors.push(lab + 'Gp given without Rs or Rsi (the solution gas cannot be taken out).');
        });
        if (out.errors.length) return out;
        var lump = (cw * Swi + cf) / (1 - Swi);
        var R = rows.map(function (r) {
            var Rs = isNum(r.Rs) ? r.Rs : Rsi, Bw = isPos(r.Bw) ? r.Bw : 1, Bg = isPos(r.Bg) ? r.Bg : 0;
            var Wp = r.Wp_mstb || 0, Winj = r.Winj_mstb || 0, Ginj = r.Ginj_mmscf || 0;
            var F = r.Np_mstb * r.Bo + (Wp - Winj) * Bw;
            if (isNum(r.Gp_mmscf)) F += (r.Gp_mmscf * 1000 - r.Np_mstb * (isNum(Rs) ? Rs : 0)) * Bg / 1000;
            F -= Ginj * Bg;
            var Eo = (r.Bo - Boi) + (isNum(Rsi) && isNum(Rs) ? (Rsi - Rs) * Bg / 1000 : 0);
            var Eg = m > 0 ? Boi * (Bg / Bgi - 1) : 0;
            var Efw = (1 + m) * Boi * lump * (pi - r.p_psia);
            return { p_psia: r.p_psia, t_days: r.t_days, F_mstb: F, Eo: Eo, Eg: Eg, Efw: Efw, Et: Eo + m * Eg + Efw, Np_mstb: r.Np_mstb, Wp_mstb: Wp, Bw: Bw };
        });
        out.rows = R;
        var use = R.filter(function (r) { return r.Et > 0 && isNum(r.F_mstb); });
        if (!use.length) { out.errors.push('No row with Et > 0 (pressure equal to pi everywhere?).'); return out; }
        var aq = null;
        if (input.aquifer) {
            aq = aquifer({ pi_psia: pi, rows: rows, aquifer: input.aquifer });
            if (!aq.ok) { out.errors = out.errors.concat(aq.errors); if (aq.code) out.code = aq.code; return out; }
        }
        if (!aq) {
            var f0 = lsqOrigin(use.map(function (r) { return r.Et; }), use.map(function (r) { return r.F_mstb; }));
            out.fit = { form: 'F_vs_Et_origin', N_mmstb: f0.slope / 1000, intercept: 0, r2: f0.r2, n: f0.n };
            var ff = lsq(use.map(function (r) { return r.Et; }), use.map(function (r) { return r.F_mstb; }));
            if (ff) out.fitFree = { form: 'F_vs_Et_free', N_mmstb: ff.slope / 1000, intercept: ff.intercept, r2: ff.r2, n: ff.n };
        } else {
            var rowsAq = R.map(function (r, i) { r.We_mstb = aq.rows[i] ? aq.rows[i].We_mstb : null; return r; });
            var fitAq = function (We) {
                var xs = [], ys = [];
                R.forEach(function (r, i) { if (r.Et > 0 && isNum(We[i])) { xs.push(We[i] / r.Et); ys.push(r.F_mstb / r.Et); } });
                var L = lsq(xs, ys);
                return L ? { form: 'F_over_Et_vs_We_over_Et', N_mmstb: L.intercept / 1000, intercept: L.intercept, slope: L.slope, r2: L.r2, n: L.n } : null;
            };
            out.fit = fitAq(rowsAq.map(function (r) { return r.We_mstb; }));
            if (!out.fit) { out.errors.push('The aquifer fit needs at least two rows with Et > 0.'); return out; }
            out.aquifers = [{ model: aq.model, N_mmstb: out.fit.N_mmstb, slope: out.fit.slope, r2: out.fit.r2, chosen: true }];
            aq.alternatives.forEach(function (alt) { var f = fitAq(alt.We_mstb); if (f) out.aquifers.push({ model: alt.model, N_mmstb: f.N_mmstb, slope: f.slope, r2: f.r2, chosen: false }); });
            out.aquifer = { model: aq.model, params: aq.params };
            aq.warnings.forEach(function (x) { out.warnings.push(x); });
        }
        var N = out.fit.N_mmstb * 1000;
        // Campbell diagnostic F/Et vs F
        if (use.length >= 2) {
            var cx = use.map(function (r) { return r.F_mstb; }), cy = use.map(function (r) { return r.F_mstb / r.Et; });
            var cl = lsq(cx, cy);
            if (cl) {
                var ym = cy.reduce(function (s, v) { return s + v; }, 0) / cy.length, span = Math.max.apply(null, cx) - Math.min.apply(null, cx);
                var rel = ym !== 0 ? cl.slope * span / ym : 0;
                out.campbell = { points: cx.map(function (x, i) { return [x, cy[i]]; }), relChange: rel,
                                 trend: Math.abs(rel) < CAMPBELL_FLAT ? 'flat' : (rel > 0 ? 'rising' : 'falling'),
                                 text: Math.abs(rel) < CAMPBELL_FLAT ? 'F/Et is flat against F: consistent with a volumetric tank.'
                                     : (rel > 0 ? 'F/Et rises with F: energy beyond Et (an aquifer, or a gas cap larger than m).' : 'F/Et falls with F: m or the rock compressibility may be overstated.') };
            }
        }
        var last = R[R.length - 1];
        if (last.F_mstb > 0) {
            var s = out.fit.slope || 0, We = isNum(last.We_mstb) ? last.We_mstb : 0;
            var di = { depletion: N * last.Eo / last.F_mstb, gasCap: N * m * last.Eg / last.F_mstb, compaction: N * last.Efw / last.F_mstb, water: s * We / last.F_mstb };
            di.sum = di.depletion + di.gasCap + di.compaction + di.water;
            out.driveIndices = di;
        }
        out.lumped_per_psi = lump;
        out.ok = true;
        return out;
    }

    // ── gas ─────────────────────────────────────────────────────────────────
    function gas(input) {
        input = input || {};
        var out = base({ fluid: 'gas', rows: [], fit: null, cole: null, aquifers: null });
        var pi = num(input.pi_psia), zi = num(input.zi), T = num(input.T_F);
        var over = !!input.overpressured, cw = num(input.cw) || 0, cf = num(input.cf) || 0, Swi = num(input.Swi) || 0;
        var rows = normRows(input.rows);
        if (input.pvt) pvtFill(rows, input.pvt, 'gas', out.warnings);
        if (!isPos(pi)) out.errors.push('The initial pressure pi (psia) is needed.');
        if (Swi < 0 || Swi >= 1) out.errors.push('Swi must be in [0, 1).');
        if (!rows.length) out.errors.push('Enter at least one row.');
        if (!isPos(zi)) {
            var r0 = rows.filter(function (r) { return r.Gp_mmscf === 0 && isPos(r.z); })[0];
            if (r0) zi = r0.z;
            else if (input.pvt && G.PRiSM_pvt_correlations && isPos(num(input.pvt.sgg)) && isNum(num(input.pvt.T_F))) {
                var L = G.PRiSM_pvt_correlations, sgg = num(input.pvt.sgg);
                zi = L.Z_dranchukAbouKassem((num(input.pvt.T_F) + 459.67) / L.Tpc_sutton(sgg), pi / L.Ppc_sutton(sgg));
            }
        }
        rows.forEach(function (r, i) {
            var lab = 'Row ' + (i + 1) + ': ';
            if (!isPos(r.p_psia)) out.errors.push(lab + 'pressure must be > 0.');
            else if (isPos(pi) && r.p_psia > pi * (1 + 1e-12)) out.errors.push(lab + 'pressure above pi.');
            if (!isNum(r.Gp_mmscf) || r.Gp_mmscf < 0) out.errors.push(lab + 'Gp (MMscf) must be ≥ 0.');
            if (!isPos(r.z)) out.errors.push(lab + 'z is needed (or the PVT inputs).');
        });
        if (out.errors.length) return out;
        var ce = over ? (cw * Swi + cf) / (1 - Swi) : 0;
        var R = rows.map(function (r) {
            var poz = r.p_psia / r.z;
            var y = poz * (1 - ce * (pi - r.p_psia));
            return { p_psia: r.p_psia, t_days: r.t_days, Gp_mmscf: r.Gp_mmscf, z: r.z, poz: poz, y: y, Bg: r.Bg, Wp_mstb: r.Wp_mstb || 0, Bw: isPos(r.Bw) ? r.Bw : 1 };
        });
        var pts = R.map(function (r) { return [r.Gp_mmscf, r.y]; });
        var addedInitial = false;
        if (isPos(zi) && !R.some(function (r) { return r.Gp_mmscf === 0; })) { pts.unshift([0, pi / zi]); addedInitial = true; }
        out.rows = R;
        if (pts.length < 2) { out.errors.push('The p/z line needs at least two points (add the initial point or z_i).'); return out; }
        var L2 = lsq(pts.map(function (p) { return p[0]; }), pts.map(function (p) { return p[1]; }));
        if (!L2 || !(L2.slope < 0)) { out.errors.push('p/z does not fall with Gp: no volumetric G.'); return out; }
        out.fit = { form: 'p_over_z', G_bscf: -L2.intercept / L2.slope / 1000, intercept: L2.intercept, slope: L2.slope, r2: L2.r2, n: L2.n,
                    overpressured: over, ce_per_psi: over ? ce : null, initialPointAdded: addedInitial };
        if (isPos(zi)) out.fit.pi_over_zi = pi / zi;
        if (over) out.warnings.push(w('OVERPRESSURED', 'Overpressured correction p/z·(1 − ce·Δp) (recalled form) with ce = ' + fmt(ce, 4) + ' 1/psi.'));
        // Cole diagnostic F/Eg vs Gp (needs Bg on the rows; computed from z when T is given)
        var Bgi = num(input.Bgi);
        if (isNum(T)) R.forEach(function (r) { if (!isPos(r.Bg)) r.Bg = 5.035 * r.z * (T + 459.67) / r.p_psia; });
        if (!isPos(Bgi) && isNum(T) && isPos(zi)) Bgi = 5.035 * zi * (T + 459.67) / pi;
        if (isPos(Bgi) && R.every(function (r) { return isPos(r.Bg); })) {
            R.forEach(function (r) { r.F_mstb = (r.Gp_mmscf * 1000 * r.Bg / 1000) + r.Wp_mstb * r.Bw; r.Eg = r.Bg - Bgi; });
            var cp = R.filter(function (r) { return r.Eg > 0 && r.Gp_mmscf > 0; }).map(function (r) { return [r.Gp_mmscf, r.F_mstb / r.Eg]; });
            if (cp.length >= 2) {
                var cl = lsq(cp.map(function (p) { return p[0]; }), cp.map(function (p) { return p[1]; }));
                var ym = cp.reduce(function (s, p) { return s + p[1]; }, 0) / cp.length, span = cp[cp.length - 1][0] - cp[0][0];
                var rel = cl && ym !== 0 ? cl.slope * span / ym : 0;
                out.cole = { points: cp, relChange: rel, trend: Math.abs(rel) < CAMPBELL_FLAT ? 'flat' : (rel > 0 ? 'rising' : 'falling'),
                             text: Math.abs(rel) < CAMPBELL_FLAT ? 'F/Eg is flat against Gp: consistent with a volumetric gas tank.'
                                 : (rel > 0 ? 'F/Eg rises with Gp: water influx (or a weak aquifer) likely.' : 'F/Eg falls with Gp: overpressure / compaction likely.') };
            }
            if (input.aquifer) {
                var aq = aquifer({ pi_psia: pi, rows: rows, aquifer: input.aquifer });
                if (!aq.ok) { out.errors = out.errors.concat(aq.errors); if (aq.code) out.code = aq.code; return out; }
                var fitAq = function (We) {
                    var xs = [], ys = [];
                    R.forEach(function (r, i) { if (r.Eg > 0 && isNum(We[i])) { xs.push(We[i] / r.Eg); ys.push(r.F_mstb / r.Eg); } });
                    var L = lsq(xs, ys);
                    return L ? { G_bscf: L.intercept / 1000, slope: L.slope, r2: L.r2 } : null;   // F/Eg: Mrb / (rb/Mscf) = MMscf → G (Bscf) = intercept / 1000
                };
                var f0 = fitAq(aq.rows.map(function (r) { return r.We_mstb; }));
                out.aquifers = [];
                if (f0) out.aquifers.push({ model: aq.model, G_bscf: f0.G_bscf, slope: f0.slope, r2: f0.r2, chosen: true });
                aq.alternatives.forEach(function (alt) { var f = fitAq(alt.We_mstb); if (f) out.aquifers.push({ model: alt.model, G_bscf: f.G_bscf, slope: f.slope, r2: f.r2, chosen: false }); });
                aq.warnings.forEach(function (x) { out.warnings.push(x); });
            }
        } else if (input.aquifer) out.warnings.push(w('NO_BG', 'The gas aquifer fit needs Bg on the rows (or T_F with z).'));
        out.ok = true;
        return out;
    }

    // ── pasted table ────────────────────────────────────────────────────────
    var ALIASES = { p: 'p_psia', p_psia: 'p_psia', pressure: 'p_psia', np: 'Np_mstb', np_mstb: 'Np_mstb', gp: 'Gp_mmscf', gp_mmscf: 'Gp_mmscf',
                    wp: 'Wp_mstb', wp_mstb: 'Wp_mstb', winj: 'Winj_mstb', winj_mstb: 'Winj_mstb', ginj: 'Ginj_mmscf', ginj_mmscf: 'Ginj_mmscf',
                    bo: 'Bo', rs: 'Rs', bg: 'Bg', bw: 'Bw', z: 'z', t: 't_days', t_days: 't_days', days: 't_days' };
    function parse(text) {
        var lines = String(text == null ? '' : text).split(/\r?\n/).map(function (l) { return l.trim(); }).filter(function (l) { return l && l.charAt(0) !== '#'; });
        if (lines.length < 2) return { ok: false, rows: [], columns: [], errors: ['Paste a header row and at least one data row.'] };
        var split = function (l) { return /\t/.test(l) ? l.split('\t') : (/;/.test(l) ? l.split(';') : (/,/.test(l) && !/\s/.test(l.replace(/,\s*/g, ',')) ? l.split(',') : l.split(/[\s,]+/))); };
        var head = split(lines[0]).map(function (h) { return ALIASES[String(h).trim().toLowerCase().replace(/[\s()]/g, '')] || null; });
        var errors = [];
        if (head.indexOf('p_psia') === -1) errors.push('The header needs a pressure column (p).');
        var rows = lines.slice(1).map(function (l) {
            var c = split(l), o = {};
            head.forEach(function (k, i) { if (k) o[k] = num(c[i]); });
            return o;
        });
        return { ok: !errors.length, rows: rows, columns: head.filter(Boolean), errors: errors };
    }

    // ── report block ────────────────────────────────────────────────────────
    function reportBlocks() {
        var mb = st().matbal, r = mb && mb.result;
        if (!r || !r.ok) return [];
        var bl = [];
        if (r.fluid === 'gas') {
            bl.push({ kind: 'kv', pairs: [['Form', 'p/z vs Gp' + (r.fit.overpressured ? ' (overpressured correction)' : '')], ['G (Bscf)', fmt(r.fit.G_bscf, 5)],
                                          ['Intercept p/z (psia)', fmt(r.fit.intercept, 6)], ['R²', fmt(r.fit.r2, 4)], ['Points', String(r.fit.n)], ['Status', PROV]] });
            if (r.cole) bl.push({ kind: 'verdict', level: r.cole.trend === 'flat' ? 'ok' : 'warn', text: 'Cole diagnostic: ' + r.cole.text });
        } else {
            bl.push({ kind: 'kv', pairs: [['Form', r.fit.form === 'F_vs_Et_origin' ? 'F vs Et through the origin' : 'F/Et vs We/Et'], ['N (MMSTB)', fmt(r.fit.N_mmstb, 5)],
                                          ['R²', fmt(r.fit.r2, 4)], ['Points', String(r.fit.n)], ['Status', PROV]] });
            if (r.campbell) bl.push({ kind: 'verdict', level: r.campbell.trend === 'flat' ? 'ok' : 'warn', text: 'Campbell diagnostic: ' + r.campbell.text });
            if (r.driveIndices) bl.push({ kind: 'kv', pairs: [['Depletion drive', fmt(r.driveIndices.depletion, 3)], ['Gas-cap drive', fmt(r.driveIndices.gasCap, 3)],
                                                             ['Compaction / water expansion', fmt(r.driveIndices.compaction, 3)], ['Water drive', fmt(r.driveIndices.water, 3)]] });
        }
        if (r.aquifers && r.aquifers.length) {
            bl.push({ kind: 'table', title: 'Aquifer alternatives (non-unique)', head: ['Model', r.fluid === 'gas' ? 'G (Bscf)' : 'N (MMSTB)', 'Strength scale', 'R²'],
                      rows: r.aquifers.map(function (a) { return [AQ_TITLE[a.model] + (a.chosen ? ' (chosen)' : ''), fmt(r.fluid === 'gas' ? a.G_bscf : a.N_mmstb, 5), fmt(a.slope, 4), fmt(a.r2, 4)]; }) });
        }
        bl.push({ kind: 'notes', items: [LABEL] });
        return bl;
    }
    var AQ_TITLE = { fetkovich: 'Fetkovich (pseudo-steady state)', veh: 'van Everdingen-Hurst', carterTracy: 'Carter-Tracy' };

    // ── UI (Tools drawer + Tab-2 panel; scoped per mount) ───────────────────
    var CSS = '.prism-mb{font-size:13px}.prism-mb .prism-mb-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:6px 10px;margin:6px 0}' +
        '.prism-mb .prism-io-l>label{display:flex;flex-direction:column;gap:2px;font-size:12px;color:var(--text2)}.prism-mb .prism-mb-l{--wts-fw:104px;--wts-uw:46px;margin-bottom:3px}.prism-mb .prism-mb-l>.fg-item>input[type=checkbox]{width:16px;height:16px;justify-self:start}.prism-mb .prism-mb-in{order:2}.prism-mb input,.prism-mb select,.prism-mb textarea{font:inherit;padding:3px 5px}' +
        '.prism-mb textarea{width:100%;min-height:110px;font-family:monospace}.prism-mb table{border-collapse:collapse;width:100%;margin:6px 0}' +
        '.prism-mb th,.prism-mb td{border:1px solid var(--border,#ccc);padding:2px 5px;text-align:right}.prism-mb th{text-align:left}' +
        '.prism-mb-msg{padding:4px 6px;margin:4px 0;border-radius:4px}.prism-mb-msg--ok{background:rgba(0,160,80,.10)}.prism-mb-msg--warn{background:rgba(220,150,0,.14)}' +
        '.prism-mb-msg--bad{background:rgba(210,40,40,.12)}.prism-mb-hint{color:var(--muted,#777);font-size:12px}.prism-mb-row{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}';
    function ensureStyle() {
        if (!D || !D.createElement) return;
        try { if (D.getElementById('prism-mb-style')) return; var s = D.createElement('style'); s.id = 'prism-mb-style'; s.textContent = CSS; (D.head || D.body || D.documentElement).appendChild(s); } catch (e) { /* ignore */ }
    }
    var SAMPLE_OIL = 'p\tNp\tWp\tBo\n3685\t0\t0\t1.3102\n3188\t2575.33\t8\t1.317';
    var SAMPLE_GAS = 'p\tGp\tz\n3000\t0\t0.85\n2250\t2500\t0.85\n1500\t5000\t0.85';
    function _defaultInput() { return { fluid: 'oil', pi_psia: 3685, Boi: 1.3102, Rsi: '', Bgi: '', cw: 3e-6, cf: 5e-6, Swi: 0.2, m: 0, zi: '', T_F: '', overpressured: false,
                                        aqModel: '', table: SAMPLE_OIL, aquifer: {} }; }
    function _resultHTML(r) {
        if (!r) return '<div class="prism-mb-hint">Paste the table and press Run. Units: p psia, Np / Wp MSTB, Gp MMscf, Bo / Bw rb/STB, Bg rb/Mscf, Rs scf/STB, t days.</div>';
        if (!r.ok) return '<div class="prism-mb-msg prism-mb-msg--bad">✗ ' + esc(r.errors.join(' ')) + '</div>';
        var h = '';
        if (r.fluid === 'gas') {
            h += '<div class="prism-mb-msg prism-mb-msg--ok">G = ' + fmt(r.fit.G_bscf, 5) + ' Bscf from the p/z line (intercept ' + fmt(r.fit.intercept, 6) + ' psia, R² ' + fmt(r.fit.r2, 4) + ', ' + r.fit.n + ' points)</div>';
            h += '<table><thead><tr><th>p (psia)</th><th>Gp (MMscf)</th><th>z</th><th>p/z (psia)</th></tr></thead><tbody>' +
                 r.rows.map(function (x) { return '<tr><td>' + fmt(x.p_psia, 6) + '</td><td>' + fmt(x.Gp_mmscf, 6) + '</td><td>' + fmt(x.z, 4) + '</td><td>' + fmt(x.poz, 6) + '</td></tr>'; }).join('') + '</tbody></table>';
            if (r.cole) h += '<div class="prism-mb-msg prism-mb-msg--' + (r.cole.trend === 'flat' ? 'ok' : 'warn') + '">' + (r.cole.trend === 'flat' ? '✓ ' : '⚠ ') + 'Cole: ' + esc(r.cole.text) + '</div>';
        } else {
            h += '<div class="prism-mb-msg prism-mb-msg--ok">N = ' + fmt(r.fit.N_mmstb, 5) + ' MMSTB (' + (r.fit.form === 'F_vs_Et_origin' ? 'F vs Et through the origin' : 'F/Et vs We/Et') +
                 ', R² ' + fmt(r.fit.r2, 4) + ', ' + r.fit.n + ' points)' + (r.fitFree ? ' · free-intercept line N = ' + fmt(r.fitFree.N_mmstb, 5) + ' MMSTB' : '') + '</div>';
            h += '<table><thead><tr><th>p (psia)</th><th>F (Mrb)</th><th>Eo</th><th>Eg</th><th>Efw</th><th>Et</th>' + (r.aquifers ? '<th>We (Mrb)</th>' : '') + '</tr></thead><tbody>' +
                 r.rows.map(function (x) { return '<tr><td>' + fmt(x.p_psia, 6) + '</td><td>' + fmt(x.F_mstb, 6) + '</td><td>' + fmt(x.Eo, 4) + '</td><td>' + fmt(x.Eg, 4) + '</td><td>' +
                                                  fmt(x.Efw, 4) + '</td><td>' + fmt(x.Et, 4) + '</td>' + (r.aquifers ? '<td>' + fmt(x.We_mstb, 5) + '</td>' : '') + '</tr>'; }).join('') + '</tbody></table>';
            if (r.campbell) h += '<div class="prism-mb-msg prism-mb-msg--' + (r.campbell.trend === 'flat' ? 'ok' : 'warn') + '">' + (r.campbell.trend === 'flat' ? '✓ ' : '⚠ ') + 'Campbell: ' + esc(r.campbell.text) + '</div>';
            if (r.driveIndices) h += '<div class="prism-mb-hint">Drive indices at the last row: depletion ' + fmt(r.driveIndices.depletion, 3) + ', gas cap ' + fmt(r.driveIndices.gasCap, 3) +
                                     ', compaction / water expansion ' + fmt(r.driveIndices.compaction, 3) + ', water ' + fmt(r.driveIndices.water, 3) + ' (sum ' + fmt(r.driveIndices.sum, 4) + ').</div>';
        }
        if (r.aquifers && r.aquifers.length) {
            h += '<table><thead><tr><th>Aquifer model</th><th>' + (r.fluid === 'gas' ? 'G (Bscf)' : 'N (MMSTB)') + '</th><th>Strength scale</th><th>R²</th></tr></thead><tbody>' +
                 r.aquifers.map(function (a) { return '<tr><td style="text-align:left">' + esc(AQ_TITLE[a.model]) + (a.chosen ? ' (chosen)' : '') + '</td><td>' + fmt(r.fluid === 'gas' ? a.G_bscf : a.N_mmstb, 5) +
                                                      '</td><td>' + fmt(a.slope, 4) + '</td><td>' + fmt(a.r2, 4) + '</td></tr>'; }).join('') + '</tbody></table>';
        }
        r.warnings.forEach(function (x) { h += '<div class="prism-mb-msg prism-mb-msg--warn">⚠ ' + esc(x.msg) + '</div>'; });
        h += '<div class="prism-mb-hint">' + esc(LABEL) + '</div>';
        return h;
    }
    function _q(root, sel) { try { return root.querySelector(sel); } catch (e) { return null; } }
    function _val(root, k) { var e = _q(root, '[data-mb="' + k + '"]'); return e ? e.value : ''; }
    function _readInput(root, prev) {
        var o = clone(prev) || _defaultInput();
        ['pi_psia', 'Boi', 'Rsi', 'Bgi', 'cw', 'cf', 'Swi', 'm', 'zi', 'T_F'].forEach(function (k) { o[k] = _val(root, k); });
        o.fluid = _val(root, 'fluid') === 'gas' ? 'gas' : 'oil';
        var ov = _q(root, '[data-mb="overpressured"]'); o.overpressured = !!(ov && ov.checked);
        o.table = _val(root, 'table');
        o.aqModel = _val(root, 'aqModel');
        o.aquifer = {};
        ['k_md', 'phi', 'mu_cp', 'ct', 'h_ft', 'ro_ft', 're_ft', 'theta_deg', 'Wei_mrb', 'J'].forEach(function (k) { o.aquifer[k] = _val(root, 'aq_' + k); });
        return o;
    }
    function runInput(o) {
        var pr = parse(o.table);
        if (!pr.ok) return base({ errors: pr.errors, fluid: o.fluid });
        var aq = o.aqModel ? Object.assign({ model: o.aqModel }, o.aquifer) : null;
        if (o.fluid === 'gas') return gas({ pi_psia: num(o.pi_psia), zi: num(o.zi), T_F: num(o.T_F), Bgi: num(o.Bgi), overpressured: !!o.overpressured, cw: num(o.cw), cf: num(o.cf), Swi: num(o.Swi), rows: pr.rows, aquifer: aq });
        return oil({ pi_psia: num(o.pi_psia), Boi: num(o.Boi), Rsi: num(o.Rsi), Bgi: num(o.Bgi), cw: num(o.cw), cf: num(o.cf), Swi: num(o.Swi), m: num(o.m), rows: pr.rows, aquifer: aq });
    }
    var _mounts = 0;
    function renderMatbalTool(host) {
        if (!host) return;
        ensureStyle();
        var saved = st().matbal;
        var inp = saved && saved.input ? clone(saved.input) : _defaultInput();
        var res = saved && saved.result ? saved.result : null;
        var mount = ++_mounts, stale = false;      // stale: an input changed after the run, so the result is not the answer to what the fields say
        // the ids of the fields are the ones of the help; a second copy on the page (drawer over the tab) gets the number behind
        var other = typeof document !== 'undefined' && document.getElementById ? document.getElementById('prism_mb_fluid') : null, sfx = other && !(host.contains && host.contains(other)) ? '_' + mount : '';
        // one line per value; a unit that has others beside it is a button (data-wts-entry), any unit can be typed
        var UN = { 'psia': 'pressureA|psia', '1/psi': 'compressibility|1/psi', '°F': 'temperature|°F', 'md': 'permeability|md', 'cp': 'viscosity|cp', 'ft': 'length|ft' };
        var f = function (k, label, v) {
            var m = /\(([^(),]+)(?:,[^()]*)?\)$/.exec(label), id = 'prism_mb_' + k + sfx;
            return '<div class="fg-item"><label for="' + id + '">' + esc(label) + '</label><input type="number" inputmode="decimal" step="any" id="' + id + '" data-mb="' + k + '"' + (m && UN[m[1]] ? ' data-wts-entry="' + UN[m[1]] + '"' : '') + ' value="' + esc(v == null ? '' : v) + '"></div>';
        };
        var list = function (k, label, opts) { return '<div class="fg-item"><label for="prism_mb_' + k + sfx + '">' + label + '</label><select id="prism_mb_' + k + sfx + '" data-mb="' + k + '">' + opts + '</select></div>'; };
        var some = function (on, html) { return '<div class="fg wts-line prism-mb-l"' + (on ? '' : ' style="display:none"') + '>' + html + '</div>'; };
        function paint() {
            var a = inp.aquifer || {}, isGas = inp.fluid === 'gas', aq = !!inp.aqModel;
            host.innerHTML = '<div class="prism-mb" data-mb-mount="' + mount + '"><div class="prism-io"><div class="prism-io-r prism-mb-in">' +
                some(true, list('fluid', 'Fluid', '<option value="oil"' + (inp.fluid !== 'gas' ? ' selected' : '') + '>Oil (Havlena-Odeh)</option>' +
                '<option value="gas"' + (inp.fluid === 'gas' ? ' selected' : '') + '>Gas (p/z)</option>') + f('pi_psia', 'p_i (psia)', inp.pi_psia)) +
                some(!isGas, f('Boi', 'B_oi (rb/STB)', inp.Boi) + f('Rsi', 'R_si (scf/STB)', inp.Rsi) + f('m', 'Gas cap m', inp.m)) +
                some(isGas, f('zi', 'z_i (gas)', inp.zi) + f('T_F', 'T (°F, gas)', inp.T_F) + '<div class="fg-item"><label for="prism_mb_ov' + sfx + '">Overpressured correction</label><input type="checkbox" id="prism_mb_ov' + sfx + '" data-mb="overpressured"' + (inp.overpressured ? ' checked' : '') + '></div>') +
                some(true, f('Bgi', 'B_gi (rb/Mscf)', inp.Bgi) + f('cw', 'c_w (1/psi)', inp.cw) + f('cf', 'c_f (1/psi)', inp.cf) + f('Swi', 'S_wi', inp.Swi)) +
                some(true, list('aqModel', 'Aquifer', '<option value="">None (volumetric)</option>' +
                ['fetkovich', 'veh', 'carterTracy'].map(function (m) { return '<option value="' + m + '"' + (inp.aqModel === m ? ' selected' : '') + '>' + esc(AQ_TITLE[m]) + '</option>'; }).join(''))) +
                some(aq, f('aq_k_md', 'Aquifer k (md)', a.k_md) + f('aq_phi', 'Aquifer φ', a.phi) + f('aq_mu_cp', 'Water μ (cp)', a.mu_cp) + f('aq_ct', 'Aquifer ct (1/psi)', a.ct) +
                f('aq_h_ft', 'Aquifer h (ft)', a.h_ft) + f('aq_ro_ft', 'Reservoir radius r_o (ft)', a.ro_ft) + f('aq_re_ft', 'Aquifer radius r_e (ft)', a.re_ft) +
                f('aq_theta_deg', 'Encroachment angle (°)', a.theta_deg) + f('aq_Wei_mrb', 'Fetkovich W_ei (Mrb)', a.Wei_mrb) + f('aq_J', 'Fetkovich J (rb/d/psi)', a.J)) + '</div><div class="prism-io-l">' +
                '<label>Table (header row: p, Np, Gp, Wp, Winj, Bo, Rs, Bg, Bw, z, t)<textarea data-mb="table" spellcheck="false">' + esc(inp.table) + '</textarea></label>' +
                '<div class="prism-mb-row"><button type="button" class="prism-ft-btn prism-ft-btn--primary" data-mb-act="run">Run</button>' +
                '<button type="button" class="prism-ft-btn" data-mb-act="sample">Example table</button>' +
                '<button type="button" class="prism-ft-btn" data-mb-act="keep"' + (res && res.ok && !stale ? '' : ' disabled') + '>Keep for the report</button></div>' +
                '<div data-mb="res">' + _resultHTML(res) + '</div></div></div></div>';
            if (stale) mark();
            wire();      // every drawing makes a new root: its buttons have to work too (they did not after "Example table")
            if (G.WTS_units && typeof G.WTS_units.unitButtons === 'function') { try { G.WTS_units.unitButtons(host); } catch (e) { /* no units layer */ } }
        }
        // the result of before stays to be read, pale and with one line; it cannot be kept for the report until Run is pressed again
        function mark() {
            stale = true;
            var root = _q(host, '[data-mb-mount="' + mount + '"]'), kb = _q(root, '[data-mb-act="keep"]');
            if (typeof G.PRiSM_markOld === 'function') G.PRiSM_markOld(_q(root, '[data-mb="res"]'), true, 'Run');
            if (kb) kb.disabled = true;
        }
        function wire() {
        var root = _q(host, '[data-mb-mount="' + mount + '"]');
        if (!root || typeof root.addEventListener !== 'function') return;
        var old = function (ev) { var k = ev.target && ev.target.getAttribute ? ev.target.getAttribute('data-mb') : ''; if (k && k !== 'res' && res) mark(); };
        root.addEventListener('input', old); root.addEventListener('change', old);
        // another fluid or aquifer: its own fields
        root.addEventListener('change', function (ev) {
            var k = ev && ev.target && ev.target.getAttribute ? ev.target.getAttribute('data-mb') : '';
            if (k !== 'fluid' && k !== 'aqModel') return;
            inp = _readInput(root, inp); paint();
            var e = _q(host, '[data-mb="' + k + '"]'); if (e && e.focus) { try { e.focus({ preventScroll: true }); } catch (x) { /* no focus */ } }
        });
        root.addEventListener('click', function (ev) {
            var t = ev && ev.target, act = t && t.getAttribute ? t.getAttribute('data-mb-act') : null;
            if (!act) return;
            inp = _readInput(root, inp);
            if (act === 'sample') { inp.table = inp.fluid === 'gas' ? SAMPLE_GAS : SAMPLE_OIL; if (inp.fluid === 'gas') { inp.pi_psia = 3000; inp.zi = 0.85; } stale = !!res; paint(); return; }
            if (act === 'run') {
                res = runInput(inp); stale = false;
                var box = _q(root, '[data-mb="res"]'); if (box) { box.classList.remove('wts-old'); box.innerHTML = _resultHTML(res); }
                var kb = _q(root, '[data-mb-act="keep"]'); if (kb) kb.disabled = !(res && res.ok);
                return;
            }
            if (act === 'keep' && res && res.ok && !stale) {
                st().matbal = { v: 1, input: clone(inp), result: clone(res) };
                if (typeof G.PRiSM_saveState === 'function') { try { G.PRiSM_saveState(); } catch (e) { /* storage optional */ } }
            }
        });
        }
        paint();
    }

    // ── registration ────────────────────────────────────────────────────────
    G.PRiSM_matbal = { oil: oil, gas: gas, aquifer: aquifer, parse: parse, lsq: lsq, lsqOrigin: lsqOrigin, kernels: kernels, run: runInput,
                       reportBlocks: reportBlocks, AQ_MODELS: AQ_MODELS, PROVISIONAL: PROV, LABEL: LABEL, BG_UNIT: BG_RB_PER_MSCF, VERSION: '5.0-L3' };
    G.PRiSM_renderMatbalTool = renderMatbalTool;
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('PRiSM_matbal'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
    (function register() {
        var cat = G.PRiSM_toolCatalogueExtra = Array.isArray(G.PRiSM_toolCatalogueExtra) ? G.PRiSM_toolCatalogueExtra : [];
        if (!cat.some(function (t) { return t && t.id === 'matbal'; })) {
            cat.push({ id: 'matbal', fn: 'PRiSM_renderMatbalTool', group: 'Analysis', title: 'Material balance', sub: 'In-place volume check', modes: '*' });
        }
        var spec = { id: 'prism_mb', title: 'Material balance', order: 60, when: function () { return !!(G.PRiSM && G.PRiSM.mode === 'decline') || !!(st().matbal); },
                     render: function (el) { renderMatbalTool(el); } };
        if (typeof G.PRiSM_registerTabPanel === 'function') { try { G.PRiSM_registerTabPanel(2, spec); } catch (e) { /* ignore */ } }
        else { G.PRiSM_tabPanels = G.PRiSM_tabPanels || {}; (G.PRiSM_tabPanels[2] = G.PRiSM_tabPanels[2] || []).push(spec); }
        var rs = G.PRiSM_reportSectionsExtra = Array.isArray(G.PRiSM_reportSectionsExtra) ? G.PRiSM_reportSectionsExtra : [];
        if (!rs.some(function (e) { return e && e.id === 'matbal'; })) {
            rs.push({ id: 'matbal', title: 'Material balance', order: 82, when: function () { var m = st().matbal; return !!(m && m.result && m.result.ok); },
                      blocks: function () { return reportBlocks(); } });
        }
        G.WTS_methods = G.WTS_methods || { queue: [] };
        var reg = function (e) { (typeof G.WTS_methods.register === 'function' ? G.WTS_methods.register : function (x) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(x); })(e); };
        [
            { key: 'prism.matbal.oil', title: 'Oil material balance, F vs Et (Havlena-Odeh)', source: 'Havlena & Odeh (1963), The Material Balance as an Equation of a Straight Line', test: 'prism-matbal.test.js MB1' },
            { key: 'prism.matbal.gaspz', title: 'Gas p/z straight line', source: 'volumetric gas material balance (synthetic self-consistency only)', test: 'prism-matbal.test.js MB3' },
            { key: 'prism.matbal.overpressured', title: 'Overpressured p/z correction', source: 'Ramagost & Farshad (1981) form (recalled)', test: 'prism-matbal.test.js MB4' },
            { key: 'prism.matbal.gascap', title: 'Gas-cap term m·Eg', source: 'Havlena & Odeh (1963)', test: 'prism-matbal.test.js MB2' },
            { key: 'prism.matbal.aquifer.fetkovich', title: 'Fetkovich pseudo-steady-state aquifer', source: 'Fetkovich (1971), A Simplified Approach to Water Influx Calculations (recalled)', test: 'prism-matbal.test.js MB6' },
            { key: 'prism.matbal.aquifer.veh', title: 'van Everdingen-Hurst radial aquifer', source: 'van Everdingen & Hurst (1949), The Application of the Laplace Transformation to Flow Problems in Reservoirs (recalled)', test: 'prism-matbal.test.js MB5' },
            { key: 'prism.matbal.aquifer.cartertracy', title: 'Carter-Tracy aquifer', source: 'Carter & Tracy (1960), An Improved Method for Calculating Water Influx (recalled)', test: 'prism-matbal.test.js MB6' },
            { key: 'prism.matbal.diagnostics', title: 'Campbell / Cole diagnostics (5 % flat band)', source: 'Campbell plot; Cole plot (flat-band threshold an engineering choice)', test: 'prism-matbal.test.js MB2', kind: 'assumption', status: 'assumption' }
        ].forEach(function (e) { e.module = 'prism'; e.status = e.status || 'provisional'; e.kind = e.kind || 'method'; e.usedBy = ['prism']; e.isDefault = false; e.from = 'register'; reg(e); });
    })();
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var M = G.PRiSM_matbal;
    if (!M) return;
    var r = M.oil({ pi_psia: 3685, Boi: 1.3102, rows: [{ p_psia: 3188, Np_mstb: 2575.33, Wp_mstb: 8, Bo: 1.317, Bw: 1 }] });
    var ok = r.ok && Math.abs(r.rows[0].F_mstb - 3399.7096) < 1e-4 && Math.abs(r.rows[0].Eo - 0.0068) < 1e-9;
    if (!ok && typeof console !== 'undefined') console.warn('[52-prism-matbal] self-test failed');
})();
