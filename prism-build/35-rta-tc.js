// =============================================================================
// PRiSM — 35-rta-tc.js  (Round 8, release 5.0 lane L4 — docs/V5-PLAN.md §3.4, §4.4; fixture tests/_v5-l4-shapes.js)
// Decline type curves (stems), overlay match and production-data QC for rate-transient analysis
// =============================================================================
//
// PUBLIC API (window.*)
//   PRiSM_rtaTC.stems(family, opts) → STEM[]           pure; cached by (family, reD, b, n, tDd list)
//   PRiSM_rtaTC.match(rtaData?, opts) → MATCH          auto (or manual: opts.logTM / logRM) overlay match; stores st.rtaMatch
//   PRiSM_rtaTC.results(rtaData, spec) → MATCH         parameters for one match point (used while dragging)
//   PRiSM_rtaTC.data(rtaData, family) → {x, y, …}      the data series each family is matched on
//   PRiSM_rtaTC.qc(ds?) → {ok, findings:[{code, rows, text}]}   production-data QC
//   PRiSM_rtaTC.FAMILIES, .LABEL, .CONVENTION, .renderPanel(host)
//   Tab-2 panel "Decline type-curve match (provisional)" (C7) and a report block (PRiSM_reportSectionsExtra).
//
// FAMILIES AND THE ONE DIMENSIONLESS CONVENTION PER PLOT (named on the plot)
//   reD = re / rwa (rwa = rw·e^−S); radial stems from the closed-circle Laplace kernel p̄wD(s) of 53
//   (PRiSM_autoInterp.kernels.closedCircleLap, constant rate, van Everdingen & Hurst 1949), inverted by Stehfest N = 16.
//   fetkovich       constant pwf: q̄D = 1/(s²·p̄wD); tDd = tD / [½(reD² − 1)(ln reD − ½)], qDd = qD·(ln reD − ½);
//                   x = real time; transient stems end at tDd = 1, depletion stems = Arps in dimensionless form
//                   qDd = (1 + b·tDd)^(−1/b) (b = 0: e^−tDd) — Fetkovich (1980).
//   blasingame      constant-rate kernel on material-balance time: qDd = (ln reD − ½)/pwD, same tDd; rate integral
//                   qDdi = (1/tDd)∫qDd, integral-derivative qDdid = qDdi − qDd; x = tc = Np/q — Palacio & Blasingame (1993).
//                   The Arps stems (with their integrals) are drawn for reference; the harmonic one is the
//                   boundary-dominated stem in material-balance time.
//   agarwalGardner  qD = 1/pwD, tDA = tD/(π·reD²) (A = π·re²); qDi, qDid as above; x = tc — Agarwal et al. (1999).
//   npi             normalised pressure integral: pDd = pwD/(ln reD − ½) = 1/qDd(blasingame), pDdi = (1/tDd)∫pDd
//                   (∫pwD from p̄wD/s, exact), pDdid = pDd − pDdi; data RNPi vs tc — Blasingame, McCray & Johnston (1991).
//                   For npi the STEM fields qDd / qDdi / qDdid hold pDd / pDdi / pDdid (stem.quantity = 'pressure').
//
// MATCH → PARAMETERS (oil; gas uses B = Bg_i, μ = μ_i, ct = Sg·cg_i, normalised pseudo-pressure and material-balance
// pseudo-time from 52; TM = tDd/t (t in days), RM = qDd/(q/Δp) (npi: pDd/(Δp/q)))
//   fetkovich / blasingame:  kh = 141.2·B·μ·(ln reD − ½)/RM,  Vp/B = 1/(ct·TM·RM) STB,  N = (1 − Sw)·Vp/B
//   npi:                     kh = 141.2·B·μ·(ln reD − ½)·RM,  Vp/B = RM/(ct·TM)
//   agarwalGardner:          kh = 141.2·B·μ/RM,  A = 0.0063288·k/(φ·μ·ct·TM),  Vp/B = A·h·φ/(5.615·B)
//   A = 5.615·Vp/(h·φ), re = √(A/π), rwa = re/reD, S = ln(rw/rwa); gas: G = 1/(cg_i·TM·RM) (= Sg·Vp/Bg_i).
//   Dynamic drainage area (derived): A_inv(t) = π·min(r_inv, re)², r_inv = √(k·t_h/(948·φ·μ·ct)).
//
// D17: no published worked example of these stems, matches or gas forms is pinned in the repo — every stem and match is
// verified:false and carries LABEL; Arps stays the default decline (35 PRiSM_fitDecline / the decline workflow).
// Units: field (psia, STB/d | Mscf/d, md, ft, cp, 1/psi); time in days inside this file (35 convention).
// No timers, no polling, no function wrapping; every cross-module call is resolved at call time.
// =============================================================================

(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;

    var LABEL = 'provisional — not verified against a published example';
    var FAMILIES = ['fetkovich', 'blasingame', 'agarwalGardner', 'npi'];
    var CONVENTION = {
        fetkovich: 'Fetkovich: tDd = tD/[½(reD²−1)(ln reD−½)], qDd = qD·(ln reD−½), constant pwf, real time; reD = re/rwa',
        blasingame: 'Blasingame: tDd = tD/[½(reD²−1)(ln reD−½)], qDd = (ln reD−½)/pwD, material-balance time tc = Np/q; reD = re/rwa',
        agarwalGardner: 'Agarwal-Gardner: tDA = tD/(π·reD²), qD = 1/pwD, material-balance time tc = Np/q; reD = re/rwa',
        npi: 'NPI: tDd as Blasingame, pDd = pwD/(ln reD−½), pDdi = (1/tDd)∫pDd, data RNPi vs tc; reD = re/rwa'
    };
    var FAMILY_TITLE = { fetkovich: 'Fetkovich', blasingame: 'Blasingame', agarwalGardner: 'Agarwal-Gardner', npi: 'NPI (normalised pressure integral)' };
    var DEF_REDS = [4, 10, 20, 50, 100, 200, 500, 1000, 10000];
    var DEF_BS = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
    var T_JOIN = 0.3;        // Fetkovich composite: transient stem below tDd 0.3 (where the published stems merge), Arps stem scaled to join above
    var Q_FLOOR = 1e-3;      // stem values below this are not scored (far exponential tail)
    var T_TRANS_END = 1;     // transient Fetkovich stems end at tDd 1 (Stehfest N 16 error ≤ 1e-4 there; plan §10.4)

    function isNum(v) { return typeof v === 'number' && isFinite(v); }
    function pos(v) { return isNum(v) && v > 0; }
    function isArr(a) { return !!a && typeof a !== 'string' && typeof a.length === 'number'; }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function fmt(v, sig) {
        if (!isNum(v)) return '—';
        var NF = G.WTS_numFormat, s;
        if (Math.abs(v) >= 1e6 || (Math.abs(v) < 1e-3 && v !== 0)) s = v.toExponential(Math.max(0, (sig || 4) - 1));
        else s = String(+v.toPrecision(sig || 4));
        try { if (NF && NF.decimalComma && NF.decimalComma()) s = s.replace('.', ','); } catch (e) { /* default point */ }
        return s;
    }
    function st() { if (!G.PRiSM_state || typeof G.PRiSM_state !== 'object') G.PRiSM_state = {}; return G.PRiSM_state; }
    function NB(code, msg) { return { ok: false, code: code, errors: [msg], warnings: [], reason: msg, verified: false, label: LABEL }; }

    // ── Stehfest N = 16 (weights computed once) ────────────────────────────
    var STEH_N = 16, STEH_W = (function () {
        function f(n) { var r = 1; for (var i = 2; i <= n; i++) r *= i; return r; }
        var N = STEH_N, H = N / 2, V = [];
        for (var i = 1; i <= N; i++) {
            var s = 0;
            for (var k = Math.floor((i + 1) / 2); k <= Math.min(i, H); k++) s += Math.pow(k, H) * f(2 * k) / (f(H - k) * f(k) * f(k - 1) * f(i - k) * f(2 * k - i));
            V.push(((H + i) % 2 ? -1 : 1) * s);
        }
        return V;
    })();
    function inv(Fhat, t) {
        var a = Math.LN2 / t, acc = 0;
        for (var i = 1; i <= STEH_N; i++) acc += STEH_W[i - 1] * Fhat(i * a);
        return acc * a;
    }
    function kernel() {
        var AI = G.PRiSM_autoInterp;
        return (AI && AI.kernels && typeof AI.kernels.closedCircleLap === 'function') ? AI.kernels.closedCircleLap : null;
    }

    // ── grids and dimensionless helpers ────────────────────────────────────
    function logspace(a, b, n) { var o = new Array(n); for (var i = 0; i < n; i++) o[i] = Math.pow(10, a + (b - a) * (n > 1 ? i / (n - 1) : 0)); return o; }
    function lnTerm(reD) { return Math.log(reD) - 0.5; }
    function tScaleDd(reD) { return 0.5 * (reD * reD - 1) * lnTerm(reD); }        // tD = tDd · tScaleDd
    function arpsQ(b, t) { return b === 0 ? Math.exp(-t) : Math.pow(1 + b * t, -1 / b); }
    function arpsQi(b, t) {
        if (!(t > 0)) return 1;
        if (b === 0) return -Math.expm1(-t) / t;
        if (b === 1) return Math.log1p(t) / t;
        return (Math.pow(1 + b * t, 1 - 1 / b) - 1) / ((b - 1) * t);
    }
    function toF64(a) { var o = new Float64Array(a.length); for (var i = 0; i < a.length; i++) o[i] = a[i]; return o; }

    // integral (1/x)∫₀^x y over a log grid: first panel y(x0)·x0 (35 convention), trapezoid after; firstPL: the first
    // panel assumes y ∝ x^m below x0 with m from the first two points (−0.9 … 3), i.e. ∫₀^x0 y = y0·x0/(m + 1) (data series)
    function runIntegral(x, y, firstPL) {
        var n = x.length, out = new Array(n), I = y[0] * x[0];
        if (firstPL && n > 1 && x[1] > x[0] && y[0] > 0 && y[1] > 0) {
            var m = Math.log(y[1] / y[0]) / Math.log(x[1] / x[0]);
            if (isNum(m)) I = y[0] * x[0] / (Math.min(3, Math.max(-0.9, m)) + 1);
        }
        out[0] = I / x[0];
        for (var i = 1; i < n; i++) { I += 0.5 * (y[i] + y[i - 1]) * (x[i] - x[i - 1]); out[i] = I / x[i]; }
        return out;
    }

    // ── stems ──────────────────────────────────────────────────────────────
    var _cache = new Map(), CACHE_MAX = 200;
    function cacheGet(k) { return _cache.get(k); }
    function cachePut(k, v) { if (_cache.size >= CACHE_MAX) _cache.clear(); _cache.set(k, v); return v; }

    function arpsStem(family, b, tDd) {
        var q = tDd.map(function (t) { return arpsQ(b, t); });
        var withI = family === 'blasingame';
        var qi = withI ? tDd.map(function (t) { return arpsQi(b, t); }) : null;
        var qid = withI ? qi.map(function (v, i) { return v - q[i]; }) : null;
        return { family: family, kind: 'depletion', reD: null, b: b, tDd: toF64(tDd), qDd: toF64(q), qDdi: qi ? toF64(qi) : null, qDdid: qid ? toF64(qid) : null,
                 quantity: 'rate', convention: CONVENTION[family] + ' — depletion stem: Arps (1945) in dimensionless form', verified: false, label: LABEL };
    }
    // Exact pseudo-steady pwD of the closed circle (van Everdingen & Hurst 1949), used beyond tDA = 0.25 where it equals the
    // Laplace inversion to ≤ 1e-4 (measured, plan §10.4) and Stehfest is not needed:
    //   pwD = 2(tD + ¼)/(reD² − 1) − [3reD⁴ − 4reD⁴·ln reD − 2reD² − 1] / [4(reD² − 1)²]
    function pwdPss(tD, reD) {
        var r2 = reD * reD, r4 = r2 * r2;
        return 2 * (tD + 0.25) / (r2 - 1) - (3 * r4 - 4 * r4 * Math.log(reD) - 2 * r2 - 1) / (4 * (r2 - 1) * (r2 - 1));
    }
    function radialStem(family, reD, tDdOut, lap) {
        var L = lnTerm(reD), scale = tScaleDd(reD), tPss = 0.25 * Math.PI * reD * reD;
        var P = function (s) { return lap(s, reD); };
        var pwd = function (tD) { return tD >= tPss ? pwdPss(tD, reD) : inv(P, tD); };
        if (family === 'fetkovich') {
            var q = tDdOut.map(function (t) { return L * inv(function (s) { return 1 / (s * s * P(s)); }, t * scale); });
            return { family: family, kind: 'transient', reD: reD, b: null, tDd: toF64(tDdOut), qDd: toF64(q), qDdi: null, qDdid: null, quantity: 'rate',
                     convention: CONVENTION.fetkovich, verified: false, label: LABEL };
        }
        if (family === 'npi') {
            var pd = [], pdi = [];
            tDdOut.forEach(function (t) {
                var tD = t * scale;
                pd.push(pwd(tD) / L);
                pdi.push(inv(function (s) { return P(s) / s; }, tD) / (L * tD));
            });
            return { family: family, kind: 'transient', reD: reD, b: null, tDd: toF64(tDdOut), qDd: toF64(pd), qDdi: toF64(pdi),
                     qDdid: toF64(pd.map(function (v, i) { return v - pdi[i]; })), quantity: 'pressure', convention: CONVENTION.npi, verified: false, label: LABEL };
        }
        // blasingame / agarwalGardner: 1/pwD on a fine internal grid (rate integral by quadrature), then sampled
        var ag = family === 'agarwalGardner';
        var xScale = ag ? Math.PI * reD * reD : scale;        // tD = x · xScale
        var yFac = ag ? 1 : L;
        var lo = Math.log10(tDdOut[0]) - 3, hi = Math.log10(tDdOut[tDdOut.length - 1]);
        var nF = Math.max(60, Math.ceil((hi - lo) * 40)), xf = logspace(lo, hi, nF);
        var yf = xf.map(function (x) { return yFac / pwd(x * xScale); });
        var yi = runIntegral(xf, yf);
        var out = { q: [], qi: [] };
        tDdOut.forEach(function (x) {
            var lx = Math.log10(x), j = Math.min(nF - 2, Math.max(0, Math.floor((lx - lo) / (hi - lo) * (nF - 1))));
            var x0 = Math.log10(xf[j]), x1 = Math.log10(xf[j + 1]), f = (lx - x0) / (x1 - x0);
            out.q.push(yFac / pwd(x * xScale));
            out.qi.push(yi[j] + f * (yi[j + 1] - yi[j]));
        });
        return { family: family, kind: 'transient', reD: reD, b: null, tDd: toF64(tDdOut), qDd: toF64(out.q), qDdi: toF64(out.qi),
                 qDdid: toF64(out.qi.map(function (v, i) { return v - out.q[i]; })), quantity: 'rate', convention: CONVENTION[family], verified: false, label: LABEL };
    }

    /**
     * stems(family, opts) → STEM[] (frozen fields of tests/_v5-l4-shapes.js STEM_FIELDS).
     * opts: {reD: number | number[], b: number | number[], tDd: number | number[] (evaluation points), n (points per stem, 60),
     *        tMin, tMax (log range of the radial stems), radial: false, depletion: false}
     * Given only b (no reD) → depletion stems only; only reD → radial stems only; neither → the family's default set.
     */
    function stems(family, opts) {
        opts = opts || {};
        if (FAMILIES.indexOf(family) === -1) return [];
        var reDs = opts.reD === undefined ? null : [].concat(opts.reD).filter(function (v) { return isNum(+v) && +v > 1; }).map(Number);
        var bs = opts.b === undefined ? null : [].concat(opts.b).filter(function (v) { return isNum(+v) && +v >= 0 && +v <= 1; }).map(Number);
        var hasDep = family === 'fetkovich' || family === 'blasingame';
        if (!reDs && !bs) { reDs = opts.radial === false ? [] : DEF_REDS.slice(); bs = (hasDep && opts.depletion !== false) ? DEF_BS.slice() : []; }
        if (!reDs) reDs = [];
        if (!bs || !hasDep) bs = hasDep ? (bs || []) : [];
        var n = pos(opts.n) ? Math.min(400, Math.floor(opts.n)) : 60;
        var given = opts.tDd !== undefined ? [].concat(opts.tDd).map(Number).filter(function (v) { return v > 0; }) : null;
        var out = [], lap = null;
        bs.forEach(function (b) {
            var tg = given || logspace(family === 'fetkovich' ? -3 : -4, 2, n);
            var key = family + '|b' + b + '|' + (given ? given.join(',') : n);
            out.push(cacheGet(key) || cachePut(key, arpsStem(family, b, tg)));
        });
        if (reDs.length) {
            lap = kernel();
            if (!lap) return out.concat([{ family: family, kind: 'transient', ok: false, code: 'MISSING_ENGINE', reason: 'Laplace kernel (53 PRiSM_autoInterp) not loaded', verified: false, label: LABEL }]);
        }
        reDs.forEach(function (reD) {
            var tg;
            if (given) tg = given;
            else if (family === 'fetkovich') tg = logspace(-5, Math.log10(T_TRANS_END), n);
            else if (family === 'agarwalGardner') tg = logspace(-5, 6, Math.round(n * 11 / 6));
            else tg = logspace(-4, 7, Math.round(n * 11 / 5));
            var key = family + '|r' + reD + '|' + (given ? given.join(',') : n);
            out.push(cacheGet(key) || cachePut(key, radialStem(family, reD, tg, lap)));
        });
        return out;
    }

    // ── log-log interpolation on a stem ────────────────────────────────────
    function interpLL(xs, ys, x) {
        var n = xs.length;
        if (!(x >= xs[0]) || !(x <= xs[n - 1])) return NaN;
        var lo = 0, hi = n - 1;
        while (hi - lo > 1) { var m = (lo + hi) >> 1; if (xs[m] <= x) lo = m; else hi = m; }
        var y0 = ys[lo], y1 = ys[hi];
        if (!(y0 > 0) || !(y1 > 0)) return NaN;
        if (hi === lo) return y0;
        var f = (Math.log(x) - Math.log(xs[lo])) / (Math.log(xs[hi]) - Math.log(xs[lo]));
        return Math.exp(Math.log(y0) + f * (Math.log(y1) - Math.log(y0)));
    }
    // A match candidate: one function tDd → stem value, with the stems used (for drawing).
    function candidates(family, opts) {
        opts = opts || {};
        return candidatesFor(family, opts, opts.reD !== undefined ? opts.reD : DEF_REDS, opts.b !== undefined ? opts.b : DEF_BS);
    }
    function candidatesFor(family, opts, reDs, bs) {
        var useI = family === 'npi' || ((family === 'blasingame' || family === 'agarwalGardner') && opts.on === 'integral');
        var list = [];
        if (family === 'fetkovich') {
            var tr = stems('fetkovich', { reD: reDs });
            var dp = stems('fetkovich', { b: bs });
            tr.forEach(function (rs) {
                if (rs.ok === false) return;
                var vJ = interpLL(rs.tDd, rs.qDd, T_JOIN);
                dp.forEach(function (ds) {
                    var aJ = arpsQ(ds.b, T_JOIN), sc = vJ / aJ;
                    list.push({ reD: rs.reD, b: ds.b, stems: [rs, ds], f: function (t) {
                        if (t <= T_JOIN) return interpLL(rs.tDd, rs.qDd, t);
                        return t <= 100 ? sc * arpsQ(ds.b, t) : NaN;
                    } });
                });
            });
        } else {
            stems(family, { reD: reDs }).forEach(function (rs) {
                if (rs.ok === false) return;
                var ys = useI ? rs.qDdi : rs.qDd;
                list.push({ reD: rs.reD, b: null, stems: [rs], f: function (t) { return interpLL(rs.tDd, ys, t); } });
            });
        }
        return list;
    }

    // ── data per family ────────────────────────────────────────────────────
    function rtaNow(rta) {
        if (rta && typeof rta === 'object' && rta.ok !== undefined && (rta.tc || rta.reason)) return rta;
        if (typeof G.PRiSM_rtaData !== 'function') return { ok: false, reason: 'RTA layer (35) not loaded' };
        try { return G.PRiSM_rtaData(G.PRiSM_dataset || null, null, {}); } catch (e) { return { ok: false, reason: String(e && e.message || e) }; }
    }
    function data(rta, family, opts) {
        opts = opts || {};
        rta = rtaNow(rta);
        if (!rta || !rta.ok) return { ok: false, reason: (rta && rta.reason) || 'No rate-transient data.' };
        var gas = !!(rta.pseudo && rta.gasPT && rta.gasPT.ok && isArr(rta.tca) && isArr(rta.dpn));
        if (rta.pseudo && !gas) return { ok: false, reason: 'Gas type-curve matching needs material-balance pseudo-time (gas gravity, temperature and pi): ' + ((rta.gasPT && rta.gasPT.reason) || 'not available') + '.' };
        var n = rta.n, t = gas ? rta.tca.slice() : rta.tc.slice(), y, yi, yid, warnings = [];
        var q = rta.q, dp = gas ? rta.dpn : rta.dp;
        var qdp = [], rnp = [];
        for (var i = 0; i < n; i++) { qdp.push(q[i] / dp[i]); rnp.push(dp[i] / q[i]); }
        if (family === 'fetkovich') {
            t = rta.tDays.slice();
            var order = t.map(function (_, k) { return k; }).sort(function (a, b) { return t[a] - t[b]; });
            t = order.map(function (k) { return rta.tDays[k]; }); qdp = order.map(function (k) { return qdp[k]; });
            if (isNum(rta.cvDp) && isNum(rta.cvQ) && rta.cvDp > 0.25) warnings.push('Fetkovich stems assume a constant flowing pressure; Δp varies (CV ' + fmt(100 * rta.cvDp, 3) + ' %) — prefer the Blasingame or Agarwal-Gardner family (material-balance time).');
            if (gas) warnings.push('Gas on Fetkovich stems: real time with normalised pseudo-pressure (no pseudo-time on this family).');
            return { ok: true, family: family, gas: gas, x: t, y: qdp, yi: null, yid: null, xLabel: 'Time (days)', yLabel: gas ? 'q/Δp_p' : 'q/Δp', warnings: warnings, rta: rta };
        }
        if (family === 'npi') {
            var ri = runIntegral(t, rnp, true);
            return { ok: true, family: family, gas: gas, x: t, y: ri, yi: ri, yid: ri.map(function (v, k) { return rnp[k] - v; }), yRaw: rnp,
                     xLabel: gas ? 'Material-balance pseudo-time t_ca (days)' : 'Material-balance time tc = Np/q (days)', yLabel: gas ? 'RNPi on Δp_p' : 'RNPi = (1/tc)∫Δp/q', warnings: warnings, rta: rta };
        }
        yi = runIntegral(t, qdp, true);
        yid = yi.map(function (v, k) { return v - qdp[k]; });
        y = opts.on === 'integral' ? yi : qdp;
        return { ok: true, family: family, gas: gas, x: t, y: y, yq: qdp, yi: yi, yid: yid,
                 xLabel: gas ? 'Material-balance pseudo-time t_ca (days)' : 'Material-balance time tc = Np/q (days)',
                 yLabel: (opts.on === 'integral' ? 'integral ' : '') + (gas ? '(q/Δp_p)' : '(q/Δp)'), warnings: warnings, rta: rta };
    }

    // ── fit of one candidate: 1-D search on logTM, closed-form logRM ───────
    function fitCandidate(cand, lx, ly, range) {
        var nPts = lx.length;
        function score(lTM) {
            var TM = Math.pow(10, lTM), d = [], used = 0, floor = 0;
            for (var i = 0; i < nPts; i++) {
                var v = cand.f(Math.pow(10, lx[i]) * TM);
                // points where the stem has fallen below 1e-3 (the far exponential tail of a Fetkovich stem) are left out without
                // a penalty: on a log scale they would dominate the misfit although the published charts end there
                if (v > 0 && v < Q_FLOOR) { floor++; continue; }
                if (v > 0) { d.push(Math.log10(v) - ly[i]); used++; }
            }
            var nEff = nPts - floor;
            if (used < Math.max(3, Math.ceil(0.6 * nPts))) return { s: Infinity, used: used };
            var m = 0; d.forEach(function (v) { m += v; }); m /= d.length;
            var ss = 0; d.forEach(function (v) { ss += (v - m) * (v - m); });
            return { s: Math.sqrt(ss / d.length) + 0.5 * (nEff - used) / nEff, rms: Math.sqrt(ss / d.length), lRM: m, used: used };
        }
        var best = null, lo = range[0], hi = range[1], N = 90;
        for (var k = 0; k <= N; k++) { var l = lo + (hi - lo) * k / N, r = score(l); if (r.s < Infinity && (!best || r.s < best.s)) { best = r; best.lTM = l; } }
        if (!best) return null;
        var a = best.lTM - (hi - lo) / N, b = best.lTM + (hi - lo) / N, g = 0.6180339887;
        for (var it = 0; it < 40; it++) {
            var c = b - g * (b - a), dd = a + g * (b - a), sc = score(c), sd = score(dd);
            if (sc.s < sd.s) b = dd; else a = c;
        }
        var fin = score(0.5 * (a + b));
        if (fin.s <= best.s) { best = fin; best.lTM = 0.5 * (a + b); }
        return best;
    }

    // ── parameters from a match point ──────────────────────────────────────
    function wellFor(rta, opts) {
        var w = (rta && rta.well) || {}, gp = rta && rta.gasPT;
        var gas = !!(rta && rta.pseudo && gp && gp.ok);
        var Sg = gas ? (pos(gp.Sg) ? gp.Sg : 1) : null;
        var Sw = isNum(opts && opts.Sw) ? Math.min(Math.max(+opts.Sw, 0), 0.99) : (gas ? 1 - Sg : 0);
        return {
            gas: gas, B: gas ? gp.Bg_i : +w.B, mu: gas ? gp.mu_i : +w.mu, ct: gas ? Sg * gp.ct_i : (pos(opts && opts.ct) ? +opts.ct : +w.ct), cg: gas ? gp.ct_i : null,
            h: +w.h, phi: +w.phi, rw: +w.rw, Sw: Sw, Sg: Sg
        };
    }
    function results(rta, spec, opts) {
        opts = opts || {};
        rta = rtaNow(rta);
        var family = spec.family, reD = spec.reD, b = isNum(spec.b) ? spec.b : null;
        var lTM = +spec.logTM, lRM = +spec.logRM, TM = Math.pow(10, lTM), RM = Math.pow(10, lRM);
        var W = wellFor(rta, opts), warnings = [], missing = [];
        ['B', 'mu', 'ct', 'h', 'phi', 'rw'].forEach(function (k) { if (!pos(W[k])) missing.push(k); });
        var out = { ok: false, family: family, reD: reD, b: family === 'fetkovich' ? b : null, match: { logTM: lTM, logRM: lRM },
                    k_md: null, kh: null, S: null, re_ft: null, A_acres: null, N_mstb: null, G_mmscf: null, rwa_ft: null,
                    gas: W.gas, verified: false, label: LABEL, convention: CONVENTION[family], warnings: warnings, missing: missing };
        if (!pos(reD) || !isNum(lTM) || !isNum(lRM)) { out.reason = 'No match point.'; return out; }
        if (missing.length) { out.reason = 'Missing well inputs (' + missing.join(', ') + ') — parameters cannot be computed.'; warnings.push(out.reason); return out; }
        var L = lnTerm(reD), kh, VpStb, A;
        if (family === 'agarwalGardner') {
            kh = 141.2 * W.B * W.mu / RM;
            A = 0.0063288 * (kh / W.h) / (W.phi * W.mu * W.ct * TM);
            VpStb = A * W.h * W.phi / (5.615 * W.B);
        } else {
            kh = family === 'npi' ? 141.2 * W.B * W.mu * L * RM : 141.2 * W.B * W.mu * L / RM;
            VpStb = family === 'npi' ? RM / (W.ct * TM) : 1 / (W.ct * TM * RM);
            A = 5.615 * VpStb * W.B / (W.h * W.phi);
        }
        var re = Math.sqrt(A / Math.PI), rwa = re / reD;
        out.kh = kh; out.k_md = kh / W.h; out.re_ft = re; out.A_ft2 = A; out.A_acres = A / 43560; out.rwa_ft = rwa;
        out.S = Math.log(W.rw / rwa);
        out.Vp_rb = VpStb * W.B;
        if (W.gas) { out.G_mscf = VpStb * W.Sg; out.G_mmscf = out.G_mscf / 1000; }
        else { out.N_stb = VpStb * (1 - W.Sw); out.N_mstb = out.N_stb / 1000; }
        out.Sw = W.Sw;
        if (!(out.S > -8 && out.S < 50)) warnings.push('Skin ' + fmt(out.S, 3) + ' from the stem reD is outside −8 … 50: the stem or the time match is probably wrong.');
        // dynamic drainage area (derived): radius of investigation capped at re
        var x = rta && rta.ok ? (family === 'fetkovich' ? rta.tDays : (W.gas && isArr(rta.tca) ? rta.tca : rta.tc)) : null;
        if (x) {
            var dda = [];
            for (var i = 0; i < x.length; i++) {
                var ri = Math.sqrt(out.k_md * x[i] * 24 / (948 * W.phi * W.mu * W.ct));
                dda.push(Math.PI * Math.pow(Math.min(ri, re), 2) / 43560);
            }
            out.dda_acres = dda;
            out.ddaFinal_acres = dda.length ? dda[dda.length - 1] : null;
            out.bdfReached = dda.length ? dda[dda.length - 1] >= out.A_acres * (1 - 1e-12) : false;
        }
        out.ok = true;
        return out;
    }

    // ── match ──────────────────────────────────────────────────────────────
    function match(rtaIn, opts) {
        opts = opts || {};
        var family = FAMILIES.indexOf(opts.family) >= 0 ? opts.family : 'blasingame';
        var rta = rtaNow(rtaIn);
        var d = data(rta, family, opts);
        if (!d.ok) return NB('NO_DATA', d.reason);
        if (!kernel()) return NB('MISSING_ENGINE', 'Laplace kernel (53 PRiSM_autoInterp) not loaded.');
        var lx = [], ly = [];
        for (var i = 0; i < d.x.length; i++) if (d.x[i] > 0 && d.y[i] > 0 && isNum(d.x[i]) && isNum(d.y[i])) { lx.push(Math.log10(d.x[i])); ly.push(Math.log10(d.y[i])); }
        if (lx.length < 5) return NB('FEW_POINTS', 'Fewer than 5 points with positive time and rate — type-curve matching needs more data.');
        var best = null, cand = null;
        if (isNum(opts.logTM) && isNum(opts.logRM) && pos(opts.reD)) {
            best = { lTM: +opts.logTM, lRM: +opts.logRM, rms: null, manual: true };
            cand = { reD: +opts.reD, b: isNum(opts.b) ? +opts.b : (family === 'fetkovich' ? 0 : null) };
        } else {
            var lxMin = Math.min.apply(null, lx), lxMax = Math.max.apply(null, lx);
            var tTop = family === 'fetkovich' ? 2 : (family === 'agarwalGardner' ? 6 : 7);   // log10 of the stems' last time
            var range = [-6 - lxMin, tTop - lxMax];   // the data stay within the stems' time span
            if (!(range[1] > range[0])) range = [range[1] - 1, range[0] + 1];
            candidates(family, opts).forEach(function (c) {
                var r = fitCandidate(c, lx, ly, range);
                if (r && (!best || r.s < best.s)) { best = r; cand = c; }
            });
            if (!best) return NB('NO_MATCH', 'No stem overlaps the data — check the rate and pressure data.');
            // Continuous refinement (golden section) of log10 reD between the neighbouring drawn stems (bounded to 2 … 1e5),
            // then of b for Fetkovich; stems for the refined values are computed on demand (cached).
            if (opts.refine !== false && opts.reD === undefined) {
                var grid = DEF_REDS, ix = grid.indexOf(cand.reD);
                var loR = Math.log10(ix > 0 ? grid[ix - 1] : 2), hiR = Math.log10(ix >= 0 && ix < grid.length - 1 ? grid[ix + 1] : 1e5);
                var evalR = function (lr) {
                    var cs = candidatesFor(family, opts, [Math.pow(10, lr)], [isNum(cand.b) ? cand.b : 0]);
                    var r = cs.length ? fitCandidate(cs[0], lx, ly, range) : null;
                    return r ? { r: r, c: cs[0] } : null;
                };
                var gs = function (lo0, hi0, fn) {
                    var a = lo0, b2 = hi0, g = 0.6180339887, top = null;
                    for (var it = 0; it < 18; it++) {
                        var x1 = b2 - g * (b2 - a), x2 = a + g * (b2 - a), f1 = fn(x1), f2 = fn(x2);
                        var s1 = f1 ? f1.r.s : Infinity, s2 = f2 ? f2.r.s : Infinity;
                        if (f1 && (!top || s1 < top.r.s)) top = f1;
                        if (f2 && (!top || s2 < top.r.s)) top = f2;
                        if (s1 < s2) b2 = x2; else a = x1;
                    }
                    return top;
                };
                var tR = gs(loR, hiR, evalR);
                if (tR && tR.r.s < best.s) { best = tR.r; cand = tR.c; }
                if (family === 'fetkovich') {
                    var reD0 = cand.reD;
                    var tB = gs(0, 1, function (bb) { var cs = candidatesFor(family, opts, [reD0], [bb]); var r = cs.length ? fitCandidate(cs[0], lx, ly, range) : null; return r ? { r: r, c: cs[0] } : null; });
                    if (tB && tB.r.s < best.s) { best = tB.r; cand = tB.c; }
                }
            }
        }
        var res = results(rta, { family: family, reD: cand.reD, b: cand.b, logTM: best.lTM, logRM: best.lRM }, opts);
        res.rms_log10 = isNum(best.rms) ? best.rms : null;
        res.nPoints = lx.length;
        res.manual = !!best.manual;
        res.on = family === 'fetkovich' ? 'q' : (family === 'npi' ? 'rnpi' : (opts.on === 'integral' ? 'integral' : 'q'));
        (d.warnings || []).forEach(function (w) { res.warnings.push(w); });
        if (!res.manual && isNum(best.rms) && best.rms > 0.08) res.warnings.push('Match RMS ' + fmt(best.rms, 2) + ' log cycles: the data do not follow one stem closely.');
        if (!res.manual && isNum(cand.reD) && (cand.reD <= 2.0001 || cand.reD >= 0.9999e5 || cand.reD < DEF_REDS[0] || cand.reD > DEF_REDS[DEF_REDS.length - 1]))
            res.warnings.push('The matched stem (reD ' + fmt(cand.reD, 3) + ') is outside the drawn set ' + DEF_REDS[0] + ' … ' + DEF_REDS[DEF_REDS.length - 1] + ' (refined beyond the drawn stems)' + ((cand.reD <= 2.0001 || cand.reD >= 0.9999e5) ? ' and at the search bound: the data do not fix reD, so k and S are weakly defined (N / G stays usable).' : '.'));
        res.datasetHash = (typeof G.PRiSM_datasetHash === 'function') ? (function () { try { return G.PRiSM_datasetHash(); } catch (e) { return null; } })() : null;
        res.timestamp = Date.now();
        if (opts.store !== false) {
            var keep = {};
            Object.keys(res).forEach(function (k) { if (k !== 'dda_acres') keep[k] = res[k]; });
            st().rtaMatch = keep;
            if (typeof G.PRiSM_saveState === 'function') { try { G.PRiSM_saveState(); } catch (e) { /* storage optional */ } }
        }
        return res;
    }

    // ── production-data QC ─────────────────────────────────────────────────
    function qc(dsIn, opts) {
        opts = opts || {};
        var ds = dsIn || G.PRiSM_dataset || null;
        var findings = [];
        if (!ds || !isArr(ds.t) || !ds.t.length) return { ok: false, reason: 'No dataset loaded.', findings: findings };
        if (!isArr(ds.q)) return { ok: false, reason: 'Production-data QC needs the rate column.', findings: findings };
        var n = ds.t.length, rows = [];
        for (var i = 0; i < n; i++) rows.push({ i: i, t: +ds.t[i], q: +ds.q[i], p: isArr(ds.p) ? +ds.p[i] : NaN });
        rows = rows.filter(function (r) { return isNum(r.t); }).sort(function (a, b) { return a.t - b.t || a.i - b.i; });
        function add(code, rs, text) { findings.push({ code: code, rows: rs.slice(0, 50), count: rs.length, text: text }); }
        var neg = rows.filter(function (r) { return isNum(r.q) && r.q < 0; }).map(function (r) { return r.i; });
        var bad = rows.filter(function (r) { return !isNum(r.q); }).map(function (r) { return r.i; });
        if (neg.length && neg.length < rows.length) add('RATE_NEGATIVE', neg, neg.length + ' row(s) with a negative rate in production data (allocation or sign error?).');
        if (bad.length) add('RATE_MISSING', bad, bad.length + ' row(s) without a numeric rate.');
        var noP = rows.filter(function (r) { return isNum(r.q) && r.q > 0 && !isNum(r.p); }).map(function (r) { return r.i; });
        if (isArr(ds.p) && noP.length) add('PRESSURE_MISSING', noP, noP.length + ' producing row(s) without a flowing pressure: they count in the cumulative only.');
        // rate vs pressure consistency: on a producing well a higher rate needs a lower pwf (and the reverse)
        var pr = rows.filter(function (r) { return isNum(r.q) && r.q > 0 && isNum(r.p); });
        var inc = [], steps = 0;
        if (pr.length >= 3) {
            var qs = pr.map(function (r) { return r.q; }).sort(function (a, b) { return a - b; });
            var ps = pr.map(function (r) { return r.p; }).sort(function (a, b) { return a - b; });
            var qTol = 0.05 * qs[Math.floor(qs.length / 2)], pTol = Math.max(1, 0.002 * ps[Math.floor(ps.length / 2)]);
            for (var k = 1; k < pr.length; k++) {
                var dq = pr[k].q - pr[k - 1].q, dpw = pr[k].p - pr[k - 1].p;
                if (Math.abs(dq) <= qTol || Math.abs(dpw) <= pTol) continue;
                steps++;
                if ((dq > 0 && dpw > 0) || (dq < 0 && dpw < 0)) inc.push(pr[k].i);
            }
        }
        if (inc.length && inc.length >= Math.max(2, 0.2 * steps)) add('RATE_PRESSURE_INCONSISTENT', inc, inc.length + ' of ' + steps + ' rate changes move in the same direction as the flowing pressure (a producing well should draw down when the rate rises): check the rate allocation, the gauge depth or a changing completion.');
        // allocation sanity: long runs of an identical rate (allocated / monthly-constant volumes)
        var runs = [], cur = [];
        rows.forEach(function (r, ix) {
            if (ix > 0 && isNum(r.q) && r.q > 0 && r.q === rows[ix - 1].q) { if (!cur.length) cur.push(rows[ix - 1].i); cur.push(r.i); }
            else { if (cur.length >= 5) runs.push(cur); cur = []; }
        });
        if (cur.length >= 5) runs.push(cur);
        var inRuns = runs.reduce(function (a, r) { return a + r.length; }, 0);
        // one constant-rate run is a constant-rate test; three or more plateaus covering ≥ 30 % of the rows look like allocation
        if (runs.length >= 3 && inRuns >= 0.3 * rows.length) add('RATE_ALLOCATED', [].concat.apply([], runs), inRuns + ' of ' + rows.length + ' rows sit in ' + runs.length + ' runs of an identical rate (≥ 5 rows each): the rates look allocated rather than measured — normalised rates will show steps.');
        // time gaps
        if (rows.length >= 4) {
            var dts = [];
            for (var g = 1; g < rows.length; g++) dts.push(rows[g].t - rows[g - 1].t);
            // a gap = an interval more than 10 × the median of its neighbours (±3 intervals), so log-spaced sampling is not a gap
            var gaps = [];
            for (var g2 = 0; g2 < dts.length; g2++) {
                var nb = [];
                for (var j2 = Math.max(0, g2 - 3); j2 <= Math.min(dts.length - 1, g2 + 3); j2++) if (j2 !== g2) nb.push(dts[j2]);
                nb.sort(function (a, b) { return a - b; });
                var med = nb.length ? nb[Math.floor(nb.length / 2)] : 0;
                if (med > 0 && dts[g2] > 10 * med) gaps.push(rows[g2 + 1].i);
            }
            if (gaps.length) add('TIME_GAP', gaps, gaps.length + ' gap(s) longer than 10 × the neighbouring sampling intervals: shut-ins or missing records change the material-balance time.');
        }
        var pi = isNum(opts.pi) ? opts.pi : null;
        if (pi === null && typeof G.PRiSM_getWell === 'function') { try { var w = G.PRiSM_getWell(); if (w && pos(w.pi)) pi = w.pi; } catch (e) { /* none */ } }
        if (pi !== null) {
            var above = pr.filter(function (r) { return r.p >= pi; }).map(function (r) { return r.i; });
            if (above.length) add('PWF_ABOVE_PI', above, above.length + ' producing row(s) with pwf ≥ pi: Δp ≤ 0 there (check pi or the gauge).');
        }
        return { ok: true, n: rows.length, findings: findings, verified: false };
    }

    // ── UI: Tab-2 panel with drag (C5 style) ───────────────────────────────
    var _panel = { host: null, family: 'blasingame', spec: null, drag: null, rendering: false };
    function stemSeries(family, spec, T) {
        var out = [];
        if (family === 'fetkovich') {
            stems('fetkovich').forEach(function (s) {
                if (s.ok === false) return;
                var hit = spec && ((s.kind === 'transient' && s.reD === spec.reD) || (s.kind === 'depletion' && s.b === spec.b));
                out.push({ x: Array.prototype.slice.call(s.tDd), y: Array.prototype.slice.call(s.qDd), type: 'line', color: hit ? T.blue : T.text3, width: hit ? 2 : 1, label: hit ? (s.kind === 'transient' ? 'reD ' + s.reD : 'b ' + s.b) : undefined });
            });
        } else {
            stems(family, { reD: DEF_REDS }).forEach(function (s) {
                if (s.ok === false) return;
                var hit = spec && s.reD === spec.reD;
                var y = family === 'npi' ? s.qDdi : s.qDdi;
                out.push({ x: Array.prototype.slice.call(s.tDd), y: Array.prototype.slice.call(y), type: 'line', color: hit ? T.blue : T.text3, width: hit ? 2 : 1, label: hit ? 'reD ' + s.reD + ' (integral)' : undefined });
                if (hit) out.push({ x: Array.prototype.slice.call(s.tDd), y: Array.prototype.slice.call(s.qDd), type: 'line', color: T.cyan || T.blue, width: 1.5, dash: [5, 3], label: family === 'npi' ? 'pDd' : 'qDd' });
            });
        }
        return out;
    }
    function theme() {
        var T = { bg: '#0d1117', panel: '#161b22', text: '#c9d1d9', text2: '#8b949e', text3: '#6e7681', accent: '#f0883e', blue: '#58a6ff', green: '#3fb950', cyan: '#39c5cf', purple: '#bc8cff' };
        return T;
    }
    function draw(canvas) {
        var P = _panel, draw35 = G.PRiSM_rtaDrawChart;
        if (!canvas || typeof draw35 !== 'function') return null;
        var T = theme(), fam = P.family, rta = rtaNow(null), d = data(rta, fam, {});
        var spec = { title: FAMILY_TITLE[fam] + ' type curves — ' + LABEL, shortTitle: FAMILY_TITLE[fam] + ' (provisional)', plotKey: 'rtaTC', xKind: 'log', yKind: 'log',
                     xLabel: fam === 'agarwalGardner' ? 'tDA' : 'tDd', yLabel: fam === 'npi' ? 'pDd, pDdi' : (fam === 'agarwalGardner' ? 'qD, qDi' : 'qDd, qDdi') };
        if (!d.ok) { spec.message = d.reason; return draw35(canvas, spec, {}); }
        spec.series = stemSeries(fam, P.spec, T);
        if (P.spec) {
            var TM = Math.pow(10, P.spec.logTM), RM = Math.pow(10, P.spec.logRM);
            var xs = d.x.map(function (v) { return v * TM; });
            spec.series.push({ x: xs, y: d.y.map(function (v) { return v * RM; }), color: T.accent, r: 2.6, label: 'data (' + (fam === 'fetkovich' ? 'q/Δp' : fam === 'npi' ? 'RNPi' : 'integral q/Δp') + ')', range: false });
            if (fam !== 'fetkovich' && d.yq) spec.series.push({ x: xs, y: d.yq.map(function (v) { return v * RM; }), color: T.green, type: 'hollow', r: 2.2, label: 'q/Δp', range: false });
        }
        spec.notes = [CONVENTION[fam]];
        return draw35(canvas, spec, {});
    }
    function resultsHTML(r) {
        if (!r) return '<div class="prism-muted">Press "Match" to fit the stems (or drag the data on the plot).</div>';
        if (!r.ok) return '<div class="prism-note">⚠ ' + esc(r.reason || 'No result.') + '</div>';
        var kv = function (l, v, u) { return '<div class="prism-kv"><span>' + esc(l) + '</span><b>' + esc(v) + '</b> <span class="prism-muted">' + esc(u || '') + '</span></div>'; };
        var h = '<div class="prism-kv-grid" id="prism_rtatc_res">' +
            kv('Stem', 'reD ' + fmt(r.reD, 4) + (r.family === 'fetkovich' ? ' · b ' + fmt(r.b, 2) : ''), FAMILY_TITLE[r.family]) +
            kv('Permeability k', fmt(r.k_md, 4), 'md (k·h ' + fmt(r.kh, 4) + ' md·ft)') +
            kv('Skin S', fmt(r.S, 3), 'from reD (rwa ' + fmt(r.rwa_ft, 3) + ' ft)') +
            kv('Drainage radius re', fmt(r.re_ft, 4), 'ft · area ' + fmt(r.A_acres, 4) + ' acres') +
            (r.gas ? kv('Gas in place G', fmt(r.G_mmscf, 4), 'MMscf') : kv('Oil in place N', fmt(r.N_mstb, 4), 'Mstb')) +
            kv('Dynamic drainage area (end)', fmt(r.ddaFinal_acres, 4), 'acres' + (r.bdfReached ? ' (boundary reached)' : ' (still growing)')) +
            kv('Match', 'log TM ' + fmt(r.match.logTM, 4) + ' · log RM ' + fmt(r.match.logRM, 4), isNum(r.rms_log10) ? 'RMS ' + fmt(r.rms_log10, 2) + ' log' : (r.manual ? 'manual (dragged)' : '')) +
            '</div><div class="prism-note">⚠ ' + esc(LABEL) + '. Arps stays the default decline.</div>';
        (r.warnings || []).forEach(function (w) { h += '<div class="prism-note">⚠ ' + esc(w) + '</div>'; });
        return h;
    }
    function qcHTML() {
        var q = qc(null);
        if (!q.ok) return '';
        if (!q.findings.length) return '<div class="prism-muted" id="prism_rtatc_qc">✓ Production-data QC: no finding.</div>';
        return '<div id="prism_rtatc_qc">' + q.findings.map(function (f) { return '<div class="prism-note">⚠ ' + esc(f.text) + '</div>'; }).join('') + '</div>';
    }
    function renderPanel(hostEl) {
        var host = hostEl && hostEl.nodeType ? hostEl : (typeof document !== 'undefined' && document.getElementById ? document.getElementById(hostEl) : null);
        if (!host) return null;
        var P = _panel; P.host = host;
        if (P.rendering) return null;
        P.rendering = true;
        try {
            var saved = st().rtaMatch;
            var hash = null; try { hash = typeof G.PRiSM_datasetHash === 'function' ? G.PRiSM_datasetHash() : null; } catch (e) { hash = null; }
            if (saved && saved.family && (!saved.datasetHash || saved.datasetHash === hash)) { P.family = saved.family; P.spec = { family: saved.family, reD: saved.reD, b: saved.b, logTM: saved.match && saved.match.logTM, logRM: saved.match && saved.match.logRM }; }
            else P.spec = null;            // no valid saved match (new project, other dataset or well): never carry a match point over
            var r = P.spec ? results(null, P.spec, {}) : null;
            if (r) { r.rms_log10 = saved && saved.rms_log10; r.manual = saved && saved.manual; if (saved && saved.warnings) r.warnings = saved.warnings; }
            host.innerHTML = '<div class="prism-rtatc" id="prism_rtatc_root">' +
                '<div class="prism-io"><div class="prism-io-l"><div class="prism-row" style="margin:0 0 6px;align-items:center"><label class="prism-vt-l" for="prism_rtatc_family">Type curves</label><select id="prism_rtatc_family" class="wts-b">' +
                FAMILIES.map(function (f) { return '<option value="' + f + '"' + (f === P.family ? ' selected' : '') + '>' + esc(FAMILY_TITLE[f]) + '</option>'; }).join('') +
                '</select><button type="button" class="prism-btn prism-btn--primary btn btn-primary" id="prism_rtatc_match">Match</button></div>' +
                '<div class="chart-wrap"><canvas id="prism_rtatc_canvas" style="width:100%;height:340px;display:block;touch-action:none"></canvas></div></div><div class="prism-io-r">' +
                '<div id="prism_rtatc_out">' + resultsHTML(r) + '</div>' + qcHTML() +
                '<details><summary class="prism-muted">Method and limits</summary><div class="prism-muted"><b>Notes</b> Drag the data on the plot to move the match point; the stem is the one picked by Match (or the last one). ' +
                esc(CONVENTION[P.family]) + '. Methods: Fetkovich (1980), Palacio & Blasingame (1993), Agarwal et al. (1999), Blasingame, McCray & Johnston (1991); ' +
                'gas uses material-balance pseudo-time. ' + esc(LABEL) + '.</div></details></div></div></div>';
            var cv = host.querySelector ? host.querySelector('#prism_rtatc_canvas') : null;
            draw(cv);
            if (cv && typeof G.PRiSM_roomChart === 'function') G.PRiSM_roomChart('prism_rtatc_canvas', 'prism_rtatc_root', function () { draw(cv); });
            var sel = host.querySelector ? host.querySelector('#prism_rtatc_family') : null;
            if (sel) sel.onchange = function () { P.family = sel.value; P.spec = null; st().rtaMatch = null; P.rendering = false; renderPanel(host); };
            var btn = host.querySelector ? host.querySelector('#prism_rtatc_match') : null;
            if (btn) btn.onclick = function () {
                var m = match(null, { family: P.family });
                if (m.ok) P.spec = { family: m.family, reD: m.reD, b: m.b, logTM: m.match.logTM, logRM: m.match.logRM };
                var out = host.querySelector('#prism_rtatc_out');
                if (out) out.innerHTML = resultsHTML(m);
                draw(cv);
            };
            if (cv) attachDrag(cv, host);
            return r;
        } finally { P.rendering = false; }
    }
    function attachDrag(cv, host) {
        var P = _panel;
        function px(ev) {
            var rc = cv.getBoundingClientRect ? cv.getBoundingClientRect() : { left: 0, top: 0 };
            return { x: (ev.clientX || 0) - (rc.left || 0), y: (ev.clientY || 0) - (rc.top || 0) };
        }
        cv.onpointerdown = function (ev) {
            if (!P.spec || !cv._prismAxes) return;
            var p = px(ev); P.drag = { x: p.x, y: p.y, lTM: P.spec.logTM, lRM: P.spec.logRM };
            try { if (cv.setPointerCapture && ev.pointerId !== undefined) cv.setPointerCapture(ev.pointerId); } catch (e) { /* ignore */ }
        };
        cv.onpointermove = function (ev) { if (P.drag) dragTo(cv, host, px(ev)); };
        cv.onpointerup = cv.onpointercancel = function () {
            if (!P.drag) return;
            P.drag = null;
            var r = results(null, P.spec, {});
            r.manual = true;
            var keep = {}; Object.keys(r).forEach(function (k) { if (k !== 'dda_acres') keep[k] = r[k]; });
            try { keep.datasetHash = typeof G.PRiSM_datasetHash === 'function' ? G.PRiSM_datasetHash() : null; } catch (e) { keep.datasetHash = null; }
            st().rtaMatch = keep;
            if (typeof G.PRiSM_saveState === 'function') { try { G.PRiSM_saveState(); } catch (e) { /* optional */ } }
        };
    }
    // One drag step: shift the match point by the pointer move in decades (data move with the pointer), recompute, redraw.
    function dragTo(cv, host, p) {
        var P = _panel, ax = cv._prismAxes;
        if (!P.drag || !ax || typeof ax.fromX !== 'function') return null;
        var dx = Math.log10(ax.fromX(p.x)) - Math.log10(ax.fromX(P.drag.x));
        var dy = Math.log10(ax.fromY(p.y)) - Math.log10(ax.fromY(P.drag.y));
        if (!isNum(dx) || !isNum(dy)) return null;
        P.spec.logTM = P.drag.lTM + dx; P.spec.logRM = P.drag.lRM + dy;
        var r = results(null, P.spec, {});
        r.manual = true;
        var out = host.querySelector ? host.querySelector('#prism_rtatc_out') : null;
        if (out) out.innerHTML = resultsHTML(r);
        draw(cv);
        return r;
    }

    // ── registration: Tab-2 panel, report block, methods register ──────────
    (function registerPanel() {
        var spec = { id: 'rtaTC', title: 'Decline type-curve match (provisional)', order: 62,
                     when: function () { return typeof G.PRiSM_rtaWhen === 'function' ? !!G.PRiSM_rtaWhen() : false; },
                     render: function (el) { renderPanel(el); } };
        try { if (typeof G.PRiSM_registerTabPanel === 'function') { G.PRiSM_registerTabPanel(2, spec); return; } } catch (e) { /* raw registry */ }
        G.PRiSM_tabPanels = G.PRiSM_tabPanels || {};
        var list = G.PRiSM_tabPanels[2] = G.PRiSM_tabPanels[2] || [];
        for (var i = 0; i < list.length; i++) if (list[i] && list[i].id === spec.id) { list[i] = spec; return; }
        list.push(spec);
    })();
    (function registerReport() {
        var reg = G.PRiSM_reportSectionsExtra = Array.isArray(G.PRiSM_reportSectionsExtra) ? G.PRiSM_reportSectionsExtra : [];
        var entry = {
            id: 'rtaMatch', title: 'Decline type-curve match (provisional)', order: 64,
            when: function () {
                var m = st().rtaMatch, h = null;
                try { h = typeof G.PRiSM_datasetHash === 'function' ? G.PRiSM_datasetHash() : null; } catch (e) { h = null; }
                return !!(m && m.ok && (!m.datasetHash || m.datasetHash === h));
            },
            blocks: function () {
                var m = st().rtaMatch;
                var pairs = [['Family', FAMILY_TITLE[m.family] || m.family], ['Stem', 'reD ' + fmt(m.reD, 4) + (m.family === 'fetkovich' ? ', b ' + fmt(m.b, 2) : '')],
                    ['Permeability k', fmt(m.k_md, 4) + ' md'], ['k·h', fmt(m.kh, 4) + ' md·ft'], ['Skin S', fmt(m.S, 3)], ['Drainage radius re', fmt(m.re_ft, 4) + ' ft'],
                    ['Drainage area', fmt(m.A_acres, 4) + ' acres'], [m.gas ? 'Gas in place G' : 'Oil in place N', m.gas ? fmt(m.G_mmscf, 4) + ' MMscf' : fmt(m.N_mstb, 4) + ' Mstb'],
                    ['Match point', 'log TM ' + fmt(m.match && m.match.logTM, 4) + ', log RM ' + fmt(m.match && m.match.logRM, 4) + (m.manual ? ' (dragged)' : '')]];
                var b = [{ kind: 'kv', pairs: pairs }, { kind: 'verdict', level: 'warn', text: 'Type-curve results are ' + LABEL + '; Arps stays the default decline.' }];
                if (m.warnings && m.warnings.length) b.push({ kind: 'notes', items: m.warnings.slice(0, 6) });
                b.push({ kind: 'notes', items: [CONVENTION[m.family] || ''] });
                return b;
            }
        };
        for (var i = 0; i < reg.length; i++) if (reg[i] && reg[i].id === entry.id) { reg[i] = entry; return; }
        reg.push(entry);
    })();
    (function registerMethods() {
        G.WTS_methods = G.WTS_methods || { queue: [] };
        var add = G.WTS_methods.register || function (e) { G.WTS_methods.queue.push(e); };
        [['prism.rta.fetkovich', 'Fetkovich decline type curves (constant-pressure radial stems + Arps depletion stems)', 'Fetkovich, M.J. (1980) Decline curve analysis using type curves'],
         ['prism.rta.blasingame', 'Blasingame type curves on material-balance time (rate, integral, integral-derivative)', 'Palacio, J.C. & Blasingame, T.A. (1993) Decline-curve analysis using type curves — analysis of gas well production data'],
         ['prism.rta.agarwalgardner', 'Agarwal-Gardner rate-time type curves', 'Agarwal, R.G., Gardner, D.C., Kleinsteiber, S.W. & Fussell, D.D. (1999) Analyzing well production data using combined-type-curve and decline-curve analysis concepts'],
         ['prism.rta.npi', 'Normalised pressure integral type curves', 'Blasingame, T.A., McCray, T.L. & Johnston, J.L. (1991) Decline curve analysis for variable pressure drop / variable flowrate systems'],
         ['prism.rta.gaspseudotime', 'Gas material-balance pseudo-time at the p/z average pressure (RTA)', 'Agarwal (1979); Fraim, M.L. & Wattenbarger, R.A. (1987) Gas reservoir decline-curve analysis using type curves with real gas pseudopressure and normalized time'],
         ['prism.rta.gasfmb', 'Gas flowing material balance on normalised pseudo-pressure', 'Mattar, L. & Anderson, D. (2005) Dynamic material balance (oil or gas-in-place without shut-ins)']
        ].forEach(function (r) {
            try { add({ key: r[0], module: 'prism', title: r[1], status: 'provisional', kind: 'method', source: r[2], test: 'prism-rtatc.test.js', usedBy: ['prism'], isDefault: false }); } catch (e) { /* register optional */ }
        });
    })();

    var ns = { NOT_BUILT: false, stems: stems, match: match, results: results, data: data, qc: qc, renderPanel: renderPanel,
               FAMILIES: FAMILIES.slice(), LABEL: LABEL, CONVENTION: CONVENTION, DEF_REDS: DEF_REDS.slice(), DEF_BS: DEF_BS.slice(),
               T_TRANS_END: T_TRANS_END, T_JOIN: T_JOIN, defaultDecline: 'arps',
               _inv: inv, _interpLL: interpLL, _dragTo: function (cv, host, p) { return dragTo(cv, host, p); }, _panel: _panel, _clearCache: function () { _cache.clear(); } };
    G.PRiSM_rtaTC = ns;
    if (Array.isArray(G.__V5_STUBS)) { var ix = G.__V5_STUBS.indexOf('PRiSM_rtaTC'); if (ix >= 0) G.__V5_STUBS.splice(ix, 1); }
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var T = G.PRiSM_rtaTC;
    if (!T || typeof T.stems !== 'function') return;
    var c = [];
    var s0 = T.stems('fetkovich', { b: 0, tDd: 1 })[0];
    c.push(['arps exp', Math.abs(s0.qDd[0] - Math.exp(-1)) < 1e-12]);
    var s1 = T.stems('blasingame', { b: 0.5, tDd: 1 })[0];
    c.push(['blas integral b 0.5', Math.abs(s1.qDdi[0] - 2 / 3) < 1e-12]);
    var bad = c.filter(function (x) { return !x[1]; });
    if (bad.length && typeof console !== 'undefined') console.error('[35-rta-tc self-test] failed:', bad.map(function (x) { return x[0]; }).join(', '));
})();
