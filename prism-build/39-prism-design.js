// =============================================================================
// PRiSM — 39-prism-design.js  (Round 8, release 5.0 lane L3; docs/V5-PLAN.md §3.3, §4.3; fixture tests/_v5-l3-shapes.js)
// -----------------------------------------------------------------------------
// Test programme designer: flow / shut-in durations from objectives.
//
//   PRiSM_design.plan(spec)      → PLAN (synchronous; the frozen PLAN_FIELDS shape)
//   PRiSM_design.planJob(spec)   → {step() → {done, progress, label}, result() → PLAN, cancel()} for PRiSM_autoInterp.drive
//   PRiSM_design.run(spec, opts) → Promise<PLAN> through PRiSM_autoInterp.drive (one sweep sample per slice)
//   PRiSM_design.rinv(i) / tRinv(i) / dpResolve(i) / flaring(i) / shortcuts(i)   pure helpers (the fixture cases)
//   PRiSM_renderDesignTool(host)  Tools drawer entry "Test programme" (PRiSM_toolCatalogueExtra id 'design', modes '*')
//
// METHOD
//   Forward runs only: the chosen shipped PRiSM_MODELS entry through PRiSM_physicalModel (C3, isolated, physical mode) with the
//   schedule as the rate history (superposition). Each model keeps its own D17 status. The response of a period is Δp from the
//   start of that period (sign-aware) and its derivative against the superposition time function of the schedule up to that
//   period, so the radial-flow plateau is 70.6·|Δq|·B·μ/(k·h) in every period (PRiSM_convert.plateau).
//   Objectives (the last period of the schedule; earlier periods report which objectives they meet):
//     wbsEnd     storage no longer distorts the derivative: the run with C stays within WBS_TOL of a run with C → C·1e-4
//     radial     the derivative stays within RADIAL_TOL of the radial plateau for RADIAL_CYCLES log cycles (t = end of that window)
//     rinv       r_inv = √(k·t / (948·φ·μ·ct)) reaches target_ft (the existing 34 / PRiSM_convert form; an estimate, not a hard limit)
//     dpResolve  the late-time semilog Δp rate (m/ln10)·dX/dΔt stays ≥ RES_FACTOR × (resolution / RES_WINDOW_H + drift / 24):
//                t = the time up to which it holds; met = the period ends before that time
//     boundary   the derivative departs from the plateau by more than BOUNDARY_TOL after radial flow (a model with a boundary,
//                or a sealing fault at target_ft through the shipped linearBoundary model)
//   Sweep: h, φ, ct, μ each uniform within ±pct (seeded PRiSM_rng; n ≤ 64); P10 / P50 / P90 = linear-interpolated percentiles of
//   the objective times (a time not reached within HORIZON_FACTOR × the period counts as not reached).
//   Flaring: plain volumes per flowing period and one WTS_flareghg_compute call per period (identity).
//   Gauge advice: PRiSM_gaugeAdvice (39-prism-fieldtools: range, temperature rating, memory, battery, resolution).
//   Shortcut formulas (start of the semilog line) are off by default and verified:false.
//   Every threshold in ASSUMED is an engineering choice (recorded in docs/V5-PLAN.md §10.3).
//
// D17 — nothing here is verified against a published example: every objective carries verified:false; the r_inv and semilog
// arithmetic is pinned by hand values (L3-RINV-1/2, L3-DPRES-1).
// CONVENTIONS — single outer IIFE, window.PRiSM_* names, field units (psia, h, STB/d | Mscf/d, md, ft, cp, 1/psi), no timers
// (the only timer user is PRiSM_autoInterp.drive), no polling, no function wrapping; cross-file calls resolved at call time.
// =============================================================================

(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    var D = G.document || null;
    var LN10 = Math.log(10);
    var PROV = 'provisional — not verified against a published example';
    var LABEL_RINV = 'r_inv is an estimate, not a hard limit';
    var ASSUMED = {
        WBS_TOL: 0.10, RADIAL_TOL: 0.10, RADIAL_CYCLES: 0.5, BOUNDARY_TOL: 0.10,
        RES_FACTOR: 10, RES_WINDOW_H: 1, HORIZON_FACTOR: 10, T_MIN_H: 1e-4, PTS_PER_CYCLE: 20,
        NO_STORAGE_FACTOR: 1e-4, N_MAX: 64
    };
    var KINDS = ['wbsEnd', 'radial', 'rinv', 'dpResolve', 'boundary'];
    var METHOD = {
        wbsEnd: 'derivative within ' + (100 * ASSUMED.WBS_TOL) + ' % of the no-storage run (forward model)',
        radial: 'derivative within ' + (100 * ASSUMED.RADIAL_TOL) + ' % of 70.6·|Δq|·B·μ/(k·h) for ' + ASSUMED.RADIAL_CYCLES + ' log cycle (forward model)',
        rinv: 'r_inv = √(k·t/(948·φ·μ·ct)) (existing PRiSM form)',
        dpResolve: 'semilog Δp rate ≥ ' + ASSUMED.RES_FACTOR + ' × (resolution per ' + ASSUMED.RES_WINDOW_H + ' h + drift)',
        boundary: 'derivative departs > ' + (100 * ASSUMED.BOUNDARY_TOL) + ' % from the radial plateau (forward model)'
    };
    var SLOW_MODELS = /^(horizontal|ml|multiLat|linearCompMultiLat|inclined)/;
    // Flare page defaults (43-calc-flareghg.js page inputs fe_*), used only when neither the spec nor the Flare page autosave
    // holds a composition (warning FLARE_COMP_DEFAULT).
    var FLARE_KEYS = ['c1', 'c2', 'c3', 'ic4', 'nc4', 'ic5', 'nc5', 'c6', 'c7', 'co2', 'n2', 'h2s'];
    var FLARE_PAGE_DEFAULT = { c1: 85, c2: 6, c3: 3, ic4: 0.6, nc4: 0.8, ic5: 0.3, nc5: 0.3, c6: 0.2, c7: 0.2, co2: 2, n2: 1.5, h2s: 0.1 };

    // ─── helpers ────────────────────────────────────────────────────────────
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
    function esc(s) {
        return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function fmt(v, sig) {
        if (!isNum(v)) return '—';
        if (typeof G.WTS_numFormat === 'function') { try { return G.WTS_numFormat(Number(v.toPrecision(sig || 4))); } catch (e) { /* fall back */ } }
        return String(Number(v.toPrecision(sig || 4)));
    }
    function w(code, msg) { return { code: code, msg: msg }; }
    function C(name, fb) {
        var K = G.PRiSM_convert && G.PRiSM_convert.CONST;
        return (K && isPos(K[name])) ? K[name] : fb;
    }
    function st() { if (!G.PRiSM_state || typeof G.PRiSM_state !== 'object') G.PRiSM_state = {}; return G.PRiSM_state; }
    function $(id) { try { return D && D.getElementById ? D.getElementById(id) : null; } catch (e) { return null; } }

    // percentile, linear interpolation between order statistics (type 7); +Infinity = not reached
    function percentile(sorted, q) {
        var n = sorted.length;
        if (!n) return null;
        var h = (n - 1) * q, lo = Math.floor(h), hi = Math.ceil(h);
        var a = sorted[lo], b = sorted[hi];
        if (!isNum(a) || !isNum(b)) return null;
        return a + (h - lo) * (b - a);
    }
    function mulberry32(seed) {   // the 05 PRiSM_rng stream (used only when PRiSM_rng is absent)
        var a = seed >>> 0;
        return function () {
            a = (a + 0x6D2B79F5) >>> 0;
            var t = a;
            t = Math.imul(t ^ (t >>> 15), t | 1);
            t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }
    function rngFor(seed) {
        var s = isNum(seed) ? seed : 1;
        if (typeof G.PRiSM_rng === 'function') { try { var r = G.PRiSM_rng(s); if (typeof r === 'function') return r; } catch (e) { /* fall back */ } }
        return mulberry32(s);
    }

    // ─── pure helpers (fixture cases) ───────────────────────────────────────
    // r_inv = √(k·t/(948·φ·μ·ct)) — the form of 34-semilog-skin and PRiSM_convert.rinv
    function rinv(i) {
        i = i || {};
        if (!isPos(i.k) || !isPos(i.t_h) || !isPos(i.phi) || !isPos(i.mu) || !isPos(i.ct)) return { ok: false, errors: ['k, t_h, phi, mu and ct must be > 0'], warnings: [], rinv_ft: null };
        var r = (G.PRiSM_convert && typeof G.PRiSM_convert.rinv === 'function') ? G.PRiSM_convert.rinv({ k: i.k, t: i.t_h, phi: i.phi, mu: i.mu, ct: i.ct })
            : Math.sqrt(i.k * i.t_h / (948 * i.phi * i.mu * i.ct));
        return { ok: true, errors: [], warnings: [], rinv_ft: r, label: LABEL_RINV, verified: false };
    }
    // time for r_inv to reach target_ft: t = 948·φ·μ·ct·r² / k
    function tRinv(i) {
        i = i || {};
        if (!isPos(i.k) || !isPos(i.target_ft) || !isPos(i.phi) || !isPos(i.mu) || !isPos(i.ct)) return { ok: false, errors: ['k, target_ft, phi, mu and ct must be > 0'], warnings: [], t_h: null };
        return { ok: true, errors: [], warnings: [], t_h: C('rinv', 948) * i.phi * i.mu * i.ct * i.target_ft * i.target_ft / i.k, label: LABEL_RINV, verified: false };
    }
    function _threshold(res, drift) {
        return ASSUMED.RES_FACTOR * (res / ASSUMED.RES_WINDOW_H + (isPos(drift) ? drift / 24 : 0));
    }
    // late-time semilog Δp rate vs the gauge resolution (drawdown form): m = 162.6·q·B·μ/(k·h), dp/dt = m/(ln 10·t)
    function dpResolve(i) {
        i = i || {};
        var bad = ['q', 'B', 'mu', 'k', 'h', 't_h', 'resolution_psi'].filter(function (k) { return !isPos(i[k]); });
        if (bad.length) return { ok: false, errors: [bad.join(', ') + ' must be > 0'], warnings: [] };
        var m = (G.PRiSM_convert && typeof G.PRiSM_convert.semilogSlope === 'function') ? G.PRiSM_convert.semilogSlope({ q: i.q, B: i.B, mu: i.mu, k: i.k, h: i.h })
            : 162.6 * i.q * i.B * i.mu / (i.k * i.h);
        var rate = m / (LN10 * i.t_h), thr = _threshold(i.resolution_psi, i.drift_psi_per_day);
        return { ok: true, errors: [], warnings: [], m_psi_cycle: m, dpdt_psi_h: rate, threshold_psi_h: thr, resolvable: rate >= thr,
                 tLimit_h: m / (LN10 * thr), method: METHOD.dpResolve, verified: false };
    }
    function _flareComposition(spec) {
        var y = spec && spec.y;
        if (y && typeof y === 'object') return { y: y, source: 'spec' };
        try {
            var raw = G.localStorage && G.localStorage.getItem('wts_page_flareghg');
            var saved = raw ? JSON.parse(raw) : null;
            if (saved && typeof saved === 'object') {
                var o = {}, any = false;
                FLARE_KEYS.forEach(function (k) { var v = num(saved['fe_' + k]); if (v != null) { o[k] = v; any = true; } });
                if (any) return { y: o, source: 'flare page' };
            }
        } catch (e) { /* storage optional */ }
        return { y: clone(FLARE_PAGE_DEFAULT), source: 'default' };
    }
    // flared volumes of one flowing period + the WTS_flareghg_compute result (identity: the engine called with the same input)
    function flaring(i) {
        i = i || {};
        var warnings = [];
        var gas = isNum(i.gas_mscfd) && i.gas_mscfd > 0 ? i.gas_mscfd : 0, oil = isNum(i.oil_stbd) && i.oil_stbd > 0 ? i.oil_stbd : 0;
        if (!isPos(i.dur_h)) return { ok: false, errors: ['dur_h must be > 0'], warnings: [], gas_mscf: null, oil_stb: null, co2e_t: null };
        var out = { ok: true, errors: [], warnings: warnings, gas_mscf: gas * i.dur_h / 24, oil_stb: oil * i.dur_h / 24, co2e_t: null, input: null, engine: null };
        var burn = !!i.burnOil && oil > 0;
        if (gas <= 0 && !burn) return out;
        if (typeof G.WTS_flareghg_compute !== 'function') { warnings.push(w('MISSING_ENGINE', 'WTS_flareghg_compute is not available: no CO2e.')); return out; }
        var comp = _flareComposition(i);
        if (comp.source === 'default') warnings.push(w('FLARE_COMP_DEFAULT', 'No gas composition: the Flare page defaults are used for CO2e.'));
        var inp = { qg: gas / 1000, hrs: i.dur_h, ce: isNum(i.ce) ? i.ce : 98, ox1: !!i.ox1, gwp: i.gwp || 'ar5', tb: isNum(i.tb) ? i.tb : 60,
                    pbase: isNum(i.pbase) ? i.pbase : 14.696, y: comp.y, c7n: isNum(i.c7n) ? i.c7n : 7,
                    qo: burn ? oil : 0, api: isNum(i.api) ? i.api : 40, wc: isNum(i.wc) ? i.wc : 85 };
        var r = null;
        try { r = G.WTS_flareghg_compute(inp); } catch (e) { r = null; }
        out.input = inp;
        if (r && r.ok) { out.co2e_t = r.co2e_t; out.engine = { co2e_t: r.co2e_t, co2_t: r.co2_t, ch4_t: r.ch4_t, E_MMBtu: r.E_MMBtu }; }
        else warnings.push(w('FLARE_ENGINE', 'CO2e not computed: ' + ((r && r.errors && r.errors[0]) || 'the flare engine refused the input') + '.'));
        return out;
    }
    // shortcut formulas for the start of the semilog straight line (recalled textbook forms; off by default)
    function shortcuts(i) {
        i = i || {};
        if (!isPos(i.C) || !isPos(i.mu) || !isPos(i.k) || !isPos(i.h) || !isNum(i.S)) return [];
        var kh = i.k * i.h;
        return [
            { name: 'semilog start, drawdown: (200000 + 12000·S)·C·μ/(k·h)', value: (200000 + 12000 * i.S) * i.C * i.mu / kh, unit: 'h', verified: false, label: PROV,
              source: 'Earlougher (1977), Advances in Well Test Analysis (after Ramey 1970), t_D > (60 + 3.5 s)·C_D (recalled)' },
            { name: 'semilog start, build-up: 170000·e^(0.14·S)·C·μ/(k·h)', value: 170000 * Math.exp(0.14 * i.S) * i.C * i.mu / kh, unit: 'h', verified: false, label: PROV,
              source: 'Chen & Brigham (1978), pressure build-up with storage and skin, Δt_D > 50·C_D·e^(0.14 s) (recalled)' }
        ];
    }

    // ─── spec normalisation ─────────────────────────────────────────────────
    function _registryKeys(entry) {
        var keys = [], seen = {};
        (entry.paramSpec || []).forEach(function (s) { if (s && s.key && !seen[s.key]) { seen[s.key] = 1; keys.push(s.key); } });
        Object.keys(entry.defaults || {}).forEach(function (k) { if (!seen[k]) { seen[k] = 1; keys.push(k); } });
        return keys;
    }
    function _distanceKeys(entry) {
        var out = [];
        (entry.paramSpec || []).forEach(function (s) { if (s && s.key && (s.unit === 'r_w' || s.unit === 'rw' || s.unit === 'L_ref' || /^(dF|dF1|dF2|dEnd|dN|dS|dE|dW|reD)$/.test(s.key))) out.push(s.key); });
        return out;
    }
    function normalise(spec) {
        spec = spec || {};
        var errors = [], warnings = [];
        var reg = G.PRiSM_MODELS || {};
        var model = (typeof spec.model === 'string' && spec.model) ? spec.model : 'homogeneous';
        var entry = reg[model];
        if (!entry || typeof entry.pd !== 'function') errors.push('Unknown model "' + model + '".');
        else if (entry.kind === 'rate' || entry.timeInput === 'days') errors.push('Model "' + model + '" is a rate (decline) model: the designer runs pressure models only.');
        if (typeof G.PRiSM_physicalModel !== 'function') errors.push('PRiSM_physicalModel is not available.');
        var wl = spec.well;
        if (!wl && typeof G.PRiSM_getWell === 'function') { try { wl = G.PRiSM_getWell(); } catch (e) { wl = null; } }
        wl = wl || {};
        var well = { fluid: wl.fluid === 'gas' ? 'gas' : 'oil', q: num(wl.q), B: num(wl.B), mu: num(wl.mu), ct: num(wl.ct), h: num(wl.h), phi: num(wl.phi),
                     rw: num(wl.rw), T_F: num(wl.T_F), pi: num(wl.pi) != null ? num(wl.pi) : num(wl.piStored) };
        ['B', 'mu', 'ct', 'h', 'phi', 'rw'].forEach(function (k) { if (!isPos(well[k])) errors.push('Well input ' + k + ' must be > 0.'); });
        if (isNum(well.phi) && well.phi >= 1) errors.push('Well input phi must be below 1.');
        if (well.fluid === 'gas') warnings.push(w('GAS_LIQUID_EQUIVALENT', 'Gas well: the forward runs use the liquid-equivalent Δp with B = Bg (no pseudo-pressure); times are indicative.'));
        var pr = spec.params || {};
        var params = {};
        Object.keys(pr).forEach(function (k) { if (k !== 'distances_ft') params[k] = pr[k]; });
        if (!isPos(num(params.k))) errors.push('Permeability k (md) must be > 0.');
        else params.k = num(params.k);
        params.S = isNum(num(params.S)) ? num(params.S) : 0;
        var hasCd = false, refLength = 'rw', distKeys = [];
        if (entry) {
            var rk = _registryKeys(entry);
            hasCd = rk.indexOf('Cd') >= 0;
            refLength = (entry.refLength === 'xf' || entry.refLength === 'Lh') ? entry.refLength : 'rw';
            distKeys = _distanceKeys(entry);
            if (hasCd) {
                if (isPos(num(params.C))) params.C = num(params.C);
                else if (!errors.length) {
                    var Cd0 = isPos((entry.defaults || {}).Cd) ? entry.defaults.Cd : 100, L0 = well.rw;
                    params.C = Cd0 * well.phi * well.ct * well.h * L0 * L0 / C('Cd', 0.8936);
                    warnings.push(w('DEFAULT_C', 'No wellbore storage C given: C = ' + fmt(params.C, 3) + ' bbl/psi from the model default C_D.'));
                }
            }
            if (refLength !== 'rw') {
                var L = num(params[refLength]);
                if (!isPos(L)) { params[refLength] = refLength === 'xf' ? 100 : 1000; warnings.push(w('DEFAULT_' + refLength.toUpperCase(), refLength + ' not given: ' + params[refLength] + ' ft is used.')); }
                else params[refLength] = L;
            }
            var dft = pr.distances_ft || {};
            Object.keys(dft).forEach(function (k) {
                var v = num(dft[k]);
                if (distKeys.indexOf(k) >= 0 && isPos(v)) params[k] = v / (refLength === 'rw' ? well.rw : params[refLength]);
            });
            if (SLOW_MODELS.test(model)) warnings.push(w('SLOW_MODEL', 'This model family is slow to evaluate (tens of ms per run): keep the sweep small or run it as a Job.'));
        }
        // schedule
        var sch = toArr(spec.schedule).map(function (p) {
            p = p || {};
            var kind = p.kind === 'shutin' ? 'shutin' : 'flow';
            var q = kind === 'flow' ? (isPos(num(p.q)) ? num(p.q) : well.q) : 0;
            return { kind: kind, dur_h: num(p.dur_h), q: q };
        });
        if (!sch.length) errors.push('The schedule needs at least one period.');
        sch.forEach(function (p, i) {
            if (!isPos(p.dur_h)) errors.push('Period ' + (i + 1) + ': duration must be > 0 h.');
            if (p.kind === 'flow' && !isPos(p.q)) errors.push('Period ' + (i + 1) + ': a flow period needs a rate q > 0.');
        });
        if (sch.length && sch[0].kind === 'shutin') errors.push('The first period must be a flow period.');
        var t = 0;
        sch.forEach(function (p) { p.t0 = t; t += isPos(p.dur_h) ? p.dur_h : 0; });
        // objectives
        var objs = toArr(spec.objectives).map(function (o) {
            o = o || {};
            return { kind: o.kind, target_ft: num(o.target_ft), resolution_psi: num(o.resolution_psi), drift_psi_per_day: num(o.drift_psi_per_day) };
        }).filter(function (o) {
            if (KINDS.indexOf(o.kind) === -1) { warnings.push(w('BAD_OBJECTIVE', 'Unknown objective "' + o.kind + '" ignored.')); return false; }
            return true;
        });
        objs.forEach(function (o) {
            if (o.kind === 'rinv' && !isPos(o.target_ft)) errors.push('Objective r_inv needs target_ft > 0.');
            if (o.kind === 'dpResolve' && !isPos(o.resolution_psi)) {
                var pg = typeof G.PRiSM_primaryGauge === 'function' ? G.PRiSM_primaryGauge() : null;
                if (pg && isPos(pg.resolution)) { o.resolution_psi = pg.resolution; o.fromGauge = pg.serial || pg.id; }
                else errors.push('Objective Δp resolution needs resolution_psi > 0 (or a primary gauge with a resolution).');
            }
        });
        var sw = spec.sweep || null, sweep = null;
        if (sw) {
            var n = Math.round(num(sw.n) || 0);
            if (n > ASSUMED.N_MAX) { warnings.push(w('SWEEP_CAP', 'Sweep size capped at ' + ASSUMED.N_MAX + '.')); n = ASSUMED.N_MAX; }
            sweep = { h_pct: Math.abs(num(sw.h_pct) || 0), phi_pct: Math.abs(num(sw.phi_pct) || 0), ct_pct: Math.abs(num(sw.ct_pct) || 0),
                      mu_pct: Math.abs(num(sw.mu_pct) || 0), n: Math.max(0, n), seed: isNum(num(sw.seed)) ? num(sw.seed) : 1 };
            ['h_pct', 'phi_pct', 'ct_pct', 'mu_pct'].forEach(function (k) { if (sweep[k] >= 100) errors.push('Sweep ' + k + ' must be below 100 %.'); });
        }
        return { errors: errors, warnings: warnings, model: model, entry: entry, hasCd: hasCd, refLength: refLength, distKeys: distKeys,
                 well: well, params: params, schedule: sch, objectives: objs, sweep: sweep, shortcuts: spec.shortcuts === true,
                 gauges: spec.gauges, flare: spec.flare || {} };
    }

    // ─── forward runs ───────────────────────────────────────────────────────
    function _grid(horizon) {
        var out = [], t0 = Math.min(ASSUMED.T_MIN_H, horizon / 1e4), n = Math.ceil(Math.log10(horizon / t0) * ASSUMED.PTS_PER_CYCLE);
        for (var j = 0; j <= n; j++) out.push(Math.min(horizon, t0 * Math.pow(10, j / ASSUMED.PTS_PER_CYCLE)));
        return out;
    }
    function _wellObj(base, f) {
        f = f || {};
        return { complete: true, fluid: base.fluid, q: base.q, B: base.B, mu: base.mu * (f.mu || 1), ct: base.ct * (f.ct || 1), h: base.h * (f.h || 1),
                 phi: base.phi * (f.phi || 1), rw: base.rw, missing: [], defaulted: [] };
    }
    // steps of the schedule up to period n (absolute times), the period's Δq and the response sign
    function _steps(sch, n) {
        var steps = [];
        for (var i = 0; i <= n; i++) steps.push({ t: sch[i].t0, q: sch[i].q });
        var dq = sch[n].q - (n ? sch[n - 1].q : 0);
        return { steps: steps, dq: dq, t0: sch[n].t0 };
    }
    // Δp (sign-aware, from the start of period n) and its derivative on the superposition time of the steps
    function _response(ns, key, phys, well, n, dt) {
        var s = _steps(ns.schedule, n);
        if (s.dq === 0) return { ok: false, reason: 'no rate change at the start of period ' + (n + 1) };
        var qmax = 0;
        s.steps.forEach(function (x) { qmax = Math.max(qmax, Math.abs(x.q)); });
        var adata = { ok: true, rateHistory: s.steps, qFlow: qmax, qRef: qmax, sign: s.dq > 0 ? -1 : 1, tStart: s.t0, testType: s.dq > 0 ? 'drawdown' : 'buildup',
                      dRef: 'start', timeFnSpec: { kind: 'dt' }, dp: [0], t: [], pRef: 0, pRefPressure: 0, pseudo: false, dpUnit: 'psi', mpSpec: null };
        var pm = null;
        try { pm = G.PRiSM_physicalModel(key, well, adata, { isolated: true, mode: 'physical' }); } catch (e) { pm = null; }
        if (!pm || pm.ok === false || typeof pm.dp !== 'function') return { ok: false, reason: (pm && pm.reason) || 'the model could not be set up' };
        var dp;
        try { dp = pm.dp(dt, phys); } catch (e) { dp = null; }
        if (!dp || dp.length !== dt.length) return { ok: false, reason: 'the model evaluation failed' };
        for (var j = 0; j < dp.length; j++) if (!isNum(dp[j])) return { ok: false, reason: 'the model returned a non-finite value' };
        var X = dt.map(function (d) {
            var x = 0;
            for (var i = 0; i < s.steps.length; i++) {
                var dqi = s.steps[i].q - (i ? s.steps[i - 1].q : 0);
                if (dqi !== 0) x += (dqi / s.dq) * Math.log(s.t0 + d - s.steps[i].t);
            }
            return x;
        });
        var dXdt = dt.map(function (d) {
            var x = 0;
            for (var i = 0; i < s.steps.length; i++) {
                var dqi = s.steps[i].q - (i ? s.steps[i - 1].q : 0);
                if (dqi !== 0) x += (dqi / s.dq) / (s.t0 + d - s.steps[i].t);
            }
            return x;
        });
        var der = [], m = dt.length;
        for (var k = 0; k < m; k++) {
            var a = Math.max(0, k - 1), c = Math.min(m - 1, k + 1);
            der.push((dp[c] - dp[a]) / (X[c] - X[a]));
        }
        var plateau = (G.PRiSM_convert && typeof G.PRiSM_convert.plateau === 'function')
            ? G.PRiSM_convert.plateau({ q: Math.abs(s.dq), B: well.B, mu: well.mu, k: phys.k, h: well.h })
            : C('plateau', 70.6) * Math.abs(s.dq) * well.B * well.mu / (phys.k * well.h);
        return { ok: true, dt: dt, dp: dp, der: der, dXdt: dXdt, plateau: plateau, dq: s.dq, steps: s.steps, t0: s.t0 };
    }
    function _lerpT(dt, k, ra, rb, target) {   // log-linear crossing between dt[k-1] (value ra) and dt[k] (value rb)
        if (k <= 0 || !isNum(ra) || !isNum(rb) || ra === rb) return dt[Math.max(0, k)];
        var f = (target - ra) / (rb - ra);
        f = Math.max(0, Math.min(1, f));
        return Math.exp(Math.log(dt[k - 1]) + f * (Math.log(dt[k]) - Math.log(dt[k - 1])));
    }
    function _radial(r) {
        var dev = r.der.map(function (d) { return Math.abs(d / r.plateau - 1); });
        var wN = Math.round(ASSUMED.RADIAL_CYCLES * ASSUMED.PTS_PER_CYCLE), n = dev.length;
        for (var j = 0; j + wN < n; j++) {
            var okAll = true;
            for (var k = j; k <= j + wN; k++) if (!(dev[k] <= ASSUMED.RADIAL_TOL)) { okAll = false; break; }
            if (okAll) {
                var tStart = _lerpT(r.dt, j, dev[j - 1], dev[j], ASSUMED.RADIAL_TOL);
                return { t_h: Math.min(r.dt[n - 1], tStart * Math.pow(10, ASSUMED.RADIAL_CYCLES)), j: j, jEnd: j + wN, dev: dev };
            }
        }
        return { t_h: Infinity, j: -1, jEnd: -1, dev: dev };
    }
    function _wbsEnd(r, rN) {
        if (!rN) return { t_h: r.dt[0] };
        var n = r.der.length, last = -1, rat = [];
        for (var k = 0; k < n; k++) {
            var v = Math.abs(r.der[k] / rN.der[k] - 1);
            rat.push(v);
            if (!(v <= ASSUMED.WBS_TOL)) last = k;
        }
        if (last === -1) return { t_h: r.dt[0] };
        if (last === n - 1) return { t_h: Infinity };
        return { t_h: _lerpT(r.dt, last + 1, rat[last], rat[last + 1], ASSUMED.WBS_TOL) };
    }
    function _boundary(r, rad) {
        if (rad.j < 0) return { t_h: Infinity };
        for (var k = rad.jEnd + 1; k < rad.dev.length; k++) {
            if (rad.dev[k] > ASSUMED.BOUNDARY_TOL) return { t_h: _lerpT(r.dt, k, rad.dev[k - 1], rad.dev[k], ASSUMED.BOUNDARY_TOL) };
        }
        return { t_h: Infinity };
    }
    function _dpLimit(r, well, k, o) {
        var m = ((G.PRiSM_convert && typeof G.PRiSM_convert.semilogSlope === 'function') ? G.PRiSM_convert.semilogSlope({ q: Math.abs(r.dq), B: well.B, mu: well.mu, k: k, h: well.h })
            : 162.6 * Math.abs(r.dq) * well.B * well.mu / (k * well.h));
        var thr = _threshold(o.resolution_psi, o.drift_psi_per_day);
        var rate = function (d) {
            var x = 0;
            for (var i = 0; i < r.steps.length; i++) {
                var dqi = r.steps[i].q - (i ? r.steps[i - 1].q : 0);
                if (dqi !== 0) x += (dqi / r.dq) / (r.t0 + d - r.steps[i].t);
            }
            return (m / LN10) * x;
        };
        var dt = r.dt, n = dt.length;
        if (!(rate(dt[0]) >= thr)) return { t_h: 0, m: m, thr: thr };
        for (var j = 1; j < n; j++) {
            if (!(rate(dt[j]) >= thr)) {   // bisection in ln t between dt[j-1] and dt[j]
                var lo = Math.log(dt[j - 1]), hi = Math.log(dt[j]);
                for (var it = 0; it < 60; it++) { var mid = 0.5 * (lo + hi); if (rate(Math.exp(mid)) >= thr) lo = mid; else hi = mid; }
                return { t_h: Math.exp(lo), m: m, thr: thr };
            }
        }
        return { t_h: Infinity, m: m, thr: thr };
    }
    // the objective times of period n for one parameter set (factors f on h, φ, ct, μ); horizon in h from the start of the period
    function _evalPeriod(ns, n, f, horizon, wantKinds) {
        var well = _wellObj(ns.well, f), phys = clone(ns.params), out = {}, errs = [];
        var dt = _grid(horizon);
        var need = function (k) { return wantKinds.indexOf(k) >= 0; };
        var r = null, rad = null;
        if (need('radial') || need('wbsEnd') || need('boundary') || need('dpResolve')) {
            r = _response(ns, ns.model, phys, well, n, dt);
            if (!r.ok) { errs.push(r.reason); r = null; }
        }
        if (r) rad = _radial(r);
        ns.objectives.forEach(function (o, oi) {
            var t = Infinity, extra = {};
            if (o.kind === 'rinv') {
                var tr = tRinv({ k: phys.k, target_ft: o.target_ft, phi: well.phi, mu: well.mu, ct: well.ct });
                t = tr.ok ? tr.t_h : Infinity;
            } else if (!r) {
                t = Infinity;
            } else if (o.kind === 'radial') {
                t = rad.t_h;
            } else if (o.kind === 'wbsEnd') {
                if (!ns.hasCd) t = dt[0];
                else {
                    var physN = clone(phys); physN.C = Math.max(1e-7, phys.C * ASSUMED.NO_STORAGE_FACTOR);
                    var rN = _response(ns, ns.model, physN, well, n, dt);
                    t = rN.ok ? _wbsEnd(r, rN).t_h : Infinity;
                }
            } else if (o.kind === 'boundary') {
                if (ns.distKeys.length || !isPos(o.target_ft)) t = _boundary(r, rad).t_h;
                else if (ns.refLength === 'rw' && ns.model !== 'linearBoundary') {
                    var physB = { k: phys.k, S: phys.S, C: phys.C, dF: o.target_ft / ns.well.rw, BC: 'noflow' };
                    var rB = _response(ns, 'linearBoundary', physB, well, n, dt);
                    t = rB.ok ? _boundary(rB, _radial(rB)).t_h : Infinity;
                    extra.via = 'linearBoundary';
                } else t = _boundary(r, rad).t_h;
            } else if (o.kind === 'dpResolve') {
                var dl = _dpLimit(r, well, phys.k, o);
                t = dl.t_h; extra.m = dl.m; extra.thr = dl.thr;
            }
            out[oi] = { t: t, extra: extra };
        });
        return { times: out, errors: errs, response: r };
    }

    // ─── the Job ────────────────────────────────────────────────────────────
    function planJob(spec) {
        var ns = normalise(spec), cancelled = false;
        var plan = { ok: false, errors: ns.errors.slice(), warnings: ns.warnings.slice(), periods: [], objectives: [], flaring: null, gaugeAdvice: [], shortcuts: [],
                     label: LABEL_RINV, provisional: PROV, verified: false, model: ns.model, samples: 0, assumed: clone(ASSUMED) };
        var stage = ns.errors.length ? 'done' : 'base', idx = 0, nS = ns.sweep ? ns.sweep.n : 0, last = ns.schedule.length - 1;
        var rng = ns.sweep ? rngFor(ns.sweep.seed) : null, sampleTimes = [];
        var kinds = ns.objectives.map(function (o) { return o.kind; });
        var lastDur = last >= 0 ? ns.schedule[last].dur_h : 0, baseLast = null;
        function stepBase() {
            // every period over its own duration (objectivesMet), then the last period over the horizon
            ns.schedule.forEach(function (p, i) {
                var rinvEnd = rinv({ k: ns.params.k, t_h: p.dur_h, phi: ns.well.phi, mu: ns.well.mu, ct: ns.well.ct });
                var rinvObj = ns.objectives.filter(function (o) { return o.kind === 'rinv'; })[0];
                var tr = rinvObj ? tRinv({ k: ns.params.k, target_ft: rinvObj.target_ft, phi: ns.well.phi, mu: ns.well.mu, ct: ns.well.ct }) : null;
                var met = [];
                var ev = i === last ? null : _evalPeriod(ns, i, null, p.dur_h, kinds);
                if (ev) {
                    ns.objectives.forEach(function (o, oi) {
                        var t = ev.times[oi].t;
                        var ok = o.kind === 'dpResolve' ? (isNum(t) && p.dur_h <= t) : (isNum(t) && t <= p.dur_h * (1 + 1e-12));
                        if (ok && met.indexOf(o.kind) === -1) met.push(o.kind);
                    });
                }
                plan.periods.push({ kind: p.kind, dur_h: p.dur_h, q: p.q, objectivesMet: met, t_rinv_h: tr && tr.ok ? tr.t_h : null,
                                    rinv_ft: rinvEnd.ok ? rinvEnd.rinv_ft : null });
            });
            baseLast = _evalPeriod(ns, last, null, lastDur * ASSUMED.HORIZON_FACTOR, kinds);
            baseLast.errors.forEach(function (e) { plan.warnings.push(w('MODEL', 'Last period: ' + e + '.')); });
            var pl = plan.periods[last];
            ns.objectives.forEach(function (o, oi) {
                var t = baseLast.times[oi].t;
                var ok = o.kind === 'dpResolve' ? (isNum(t) && lastDur <= t) : (isNum(t) && t <= lastDur * (1 + 1e-12));
                if (ok && pl.objectivesMet.indexOf(o.kind) === -1) pl.objectivesMet.push(o.kind);
            });
        }
        function stepSample() {
            var f = {
                h: 1 + ns.sweep.h_pct / 100 * (2 * rng() - 1), phi: 1 + ns.sweep.phi_pct / 100 * (2 * rng() - 1),
                ct: 1 + ns.sweep.ct_pct / 100 * (2 * rng() - 1), mu: 1 + ns.sweep.mu_pct / 100 * (2 * rng() - 1)
            };
            var ev = _evalPeriod(ns, last, f, lastDur * ASSUMED.HORIZON_FACTOR, kinds);
            sampleTimes.push(ns.objectives.map(function (o, oi) { return ev.times[oi].t; }));
        }
        function finish() {
            plan.samples = sampleTimes.length;
            ns.objectives.forEach(function (o, oi) {
                var b = baseLast.times[oi], tb = b.t;
                var arr = sampleTimes.length ? sampleTimes.map(function (s) { return s[oi]; }) : [tb];
                var notReached = arr.filter(function (v) { return !isNum(v); }).length;
                arr = arr.map(function (v) { return isNum(v) ? v : Infinity; }).sort(function (a, c) { return a - c; });
                var met = o.kind === 'dpResolve' ? (isNum(tb) && lastDur <= tb) : (isNum(tb) && tb <= lastDur * (1 + 1e-12));
                var e = { kind: o.kind, t_h: isNum(tb) ? tb : null, met: !!met, P10_h: percentile(arr, 0.10), P50_h: percentile(arr, 0.50), P90_h: percentile(arr, 0.90),
                          method: METHOD[o.kind] + (b.extra.via ? ' — sealing fault at ' + fmt(o.target_ft, 4) + ' ft (linearBoundary)' : ''), verified: false,
                          notReached: arr.length ? notReached / arr.length : 0 };
                if (o.kind === 'rinv' || o.kind === 'boundary') e.target_ft = o.target_ft;
                if (o.kind === 'dpResolve') { e.resolution_psi = o.resolution_psi; e.drift_psi_per_day = o.drift_psi_per_day; e.m_psi_cycle = b.extra.m || null; e.threshold_psi_h = b.extra.thr || null; if (o.fromGauge) e.gauge = o.fromGauge; }
                if (o.kind === 'rinv') e.label = LABEL_RINV;
                if (!isNum(tb)) plan.warnings.push(w('NOT_REACHED', 'Objective ' + o.kind + ' is not reached within ' + fmt(lastDur * ASSUMED.HORIZON_FACTOR, 3) + ' h of the last period.'));
                plan.objectives.push(e);
            });
            // flaring per flowing period (plain volumes + one flare-engine call per period)
            var flows = ns.schedule.filter(function (p) { return p.kind === 'flow'; });
            if (flows.length) {
                var fl = { gas_mscf: 0, oil_stb: 0, co2e_t: 0, perPeriod: [] }, anyCo2 = false, gor = num(ns.flare.gor_scf_stb);
                if (ns.well.fluid === 'oil' && !isPos(gor)) plan.warnings.push(w('NO_GOR', 'Oil well without a GOR (flare.gor_scf_stb): no flared gas is counted.'));
                flows.forEach(function (p) {
                    var gas = ns.well.fluid === 'gas' ? p.q : (isPos(gor) ? p.q * gor / 1000 : 0), oil = ns.well.fluid === 'gas' ? 0 : p.q;
                    var r = flaring({ gas_mscfd: gas, oil_stbd: oil, dur_h: p.dur_h, burnOil: !!ns.flare.burnOil, y: ns.flare.y, ce: ns.flare.ce, gwp: ns.flare.gwp, api: ns.flare.api });
                    fl.gas_mscf += r.gas_mscf || 0; fl.oil_stb += r.oil_stb || 0;
                    if (isNum(r.co2e_t)) { fl.co2e_t += r.co2e_t; anyCo2 = true; }
                    fl.perPeriod.push({ dur_h: p.dur_h, gas_mscf: r.gas_mscf, oil_stb: r.oil_stb, co2e_t: r.co2e_t });
                    r.warnings.forEach(function (x) { if (!plan.warnings.some(function (y) { return y.code === x.code; })) plan.warnings.push(x); });
                });
                if (!anyCo2) fl.co2e_t = null;
                plan.flaring = fl;
            }
            // gauge advice (39-prism-fieldtools)
            if (typeof G.PRiSM_gaugeAdvice === 'function') {
                var ids = isArr(ns.gauges) ? toArr(ns.gauges).map(String) : null;
                var dpo = plan.objectives.filter(function (o) { return o.kind === 'dpResolve'; })[0];
                var m = dpo && dpo.m_psi_cycle ? dpo.m_psi_cycle : (G.PRiSM_convert && isPos(ns.params.k) ? G.PRiSM_convert.semilogSlope({ q: Math.abs(ns.schedule[last].q - (last ? ns.schedule[last - 1].q : 0)), B: ns.well.B, mu: ns.well.mu, k: ns.params.k, h: ns.well.h }) : null);
                var total = 0; ns.schedule.forEach(function (p) { total += p.dur_h; });
                var ga = null;
                try { ga = G.PRiSM_gaugeAdvice({ gaugeIds: ids, duration_h: total, pmax_psia: ns.well.pi, T_F: ns.well.T_F, m_psi_cycle: m, tEnd_h: lastDur }); } catch (e) { ga = null; }
                if (ga && ga.ok) {
                    plan.gaugeAdvice = ga.advice;
                    (ga.warnings || []).forEach(function (x) { plan.warnings.push(x); });
                }
            }
            if (ns.shortcuts) {
                plan.shortcuts = ns.hasCd ? shortcuts({ C: ns.params.C, mu: ns.well.mu, k: ns.params.k, h: ns.well.h, S: ns.params.S }) : [];
            }
            plan.ok = true;
            stage = 'done';
        }
        return {
            step: function () {
                if (cancelled) return { done: true, progress: 1, label: 'cancelled' };
                if (stage === 'base') {
                    stepBase();
                    stage = nS > 0 ? 'sweep' : 'finish';
                    return { done: false, progress: 1 / (nS + 2), label: 'base case' };
                }
                if (stage === 'sweep') {
                    stepSample(); idx++;
                    if (idx >= nS) stage = 'finish';
                    return { done: false, progress: (idx + 1) / (nS + 2), label: 'sample ' + idx + ' of ' + nS };
                }
                if (stage === 'finish') finish();
                return { done: true, progress: 1, label: 'done' };
            },
            result: function () { return plan; },
            cancel: function () { cancelled = true; }
        };
    }
    function plan(spec) {
        var job = planJob(spec), s, guard = 0;
        do { s = job.step(); guard++; } while (!s.done && guard < 1000);
        return job.result();
    }
    function run(spec, opts) {
        var job = planJob(spec);
        if (G.PRiSM_autoInterp && typeof G.PRiSM_autoInterp.drive === 'function') return G.PRiSM_autoInterp.drive(job, opts || {});
        return Promise.resolve(plan(spec));
    }

    // ─── state, report block ────────────────────────────────────────────────
    function keep(spec, pl) {
        st().design = { v: 1, spec: clone(spec), plan: clone(pl), at: (function () { try { return Date.now(); } catch (e) { return 0; } })() };
        if (typeof G.PRiSM_saveState === 'function') { try { G.PRiSM_saveState(); } catch (e) { /* storage optional */ } }
        return st().design;
    }
    var OBJ_TITLE = { wbsEnd: 'End of storage', radial: 'Radial flow', rinv: 'r_inv to target', dpResolve: 'Late-time Δp resolvable until', boundary: 'Boundary seen' };
    function reportBlocks() {
        var d = st().design, p = d && d.plan;
        if (!p || !p.ok) return [];
        var spec = d.spec || {};
        var blocks = [{ kind: 'kv', pairs: [['Model', String(p.model || spec.model || 'homogeneous')], ['Sweep samples', String(p.samples || 0)],
                                             ['Status', PROV]] }];
        blocks.push({ kind: 'table', title: 'Schedule', head: ['#', 'Period', 'Duration (h)', 'Rate', 'Objectives met', 'r_inv at end (ft)'],
            rows: (p.periods || []).map(function (q, i) { return [i + 1, q.kind === 'flow' ? 'Flow' : 'Shut-in', fmt(q.dur_h, 4), q.kind === 'flow' ? fmt(q.q, 4) : '0',
                                                                   (q.objectivesMet || []).join(', ') || '—', fmt(q.rinv_ft, 4)]; }) });
        if ((p.objectives || []).length) {
            blocks.push({ kind: 'table', title: 'Objectives (last period)', head: ['Objective', 'Base (h)', 'P10 (h)', 'P50 (h)', 'P90 (h)', 'Met'],
                rows: p.objectives.map(function (o) { return [OBJ_TITLE[o.kind] || o.kind, fmt(o.t_h, 4), fmt(o.P10_h, 4), fmt(o.P50_h, 4), fmt(o.P90_h, 4), o.met ? 'yes' : 'no']; }) });
        }
        if (p.flaring) blocks.push({ kind: 'kv', pairs: [['Flared gas (Mscf)', fmt(p.flaring.gas_mscf, 5)], ['Oil produced (STB)', fmt(p.flaring.oil_stb, 5)],
                                                         ['CO2e (t)', fmt(p.flaring.co2e_t, 4)]] });
        (p.gaugeAdvice || []).forEach(function (g) { blocks.push({ kind: 'verdict', level: g.ok ? 'ok' : 'warn', text: g.text }); });
        blocks.push({ kind: 'notes', items: [LABEL_RINV + '.', 'Objective thresholds are engineering choices; each model keeps its own status; times are ' + PROV + '.'] });
        return blocks;
    }

    // ─── UI (Tools drawer) ──────────────────────────────────────────────────
    var CSS = '.prism-dz{font-size:13px}.prism-dz .prism-dz-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:6px 10px;margin:6px 0}' +
        '.prism-dz label{display:flex;flex-direction:column;gap:2px;font-size:12px}.prism-dz input,.prism-dz select{font:inherit;padding:3px 5px}' +
        '.prism-dz table{border-collapse:collapse;width:100%;margin:6px 0}.prism-dz th,.prism-dz td{border:1px solid var(--border,#ccc);padding:2px 5px;text-align:left}' +
        '.prism-dz td.num{text-align:right}.prism-dz-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:6px 0}' +
        '.prism-dz-msg{padding:4px 6px;margin:4px 0;border-radius:4px}.prism-dz-msg--ok{background:rgba(0,160,80,.10)}.prism-dz-msg--warn{background:rgba(220,150,0,.14)}' +
        '.prism-dz-msg--bad{background:rgba(210,40,40,.12)}.prism-dz-hint{color:var(--muted,#777);font-size:12px}';
    function ensureStyle() {
        if (!D || !D.createElement || $('prism-dz-style')) return;
        try { var s = D.createElement('style'); s.id = 'prism-dz-style'; s.textContent = CSS; (D.head || D.body || D.documentElement).appendChild(s); } catch (e) { /* ignore */ }
    }
    function _defaultSpec() {
        var wl = {};
        if (typeof G.PRiSM_getWell === 'function') { try { wl = G.PRiSM_getWell() || {}; } catch (e) { wl = {}; } }
        var q = isPos(wl.q) ? wl.q : 1000;
        return { model: 'homogeneous', params: { k: 10, S: 0, C: 0.01 }, schedule: [{ kind: 'flow', dur_h: 24, q: q }, { kind: 'shutin', dur_h: 48 }],
                 objectives: [{ kind: 'wbsEnd' }, { kind: 'radial' }, { kind: 'rinv', target_ft: 500 }], sweep: { h_pct: 20, phi_pct: 20, ct_pct: 20, mu_pct: 20, n: 16, seed: 7 },
                 shortcuts: false, flare: {} };
    }
    function _modelOptions(sel) {
        var reg = G.PRiSM_MODELS || {};
        return Object.keys(reg).filter(function (k) { var e = reg[k]; return e && typeof e.pd === 'function' && e.kind !== 'rate' && e.timeInput !== 'days' && k !== 'userDefined'; })
            .map(function (k) { return '<option value="' + esc(k) + '"' + (k === sel ? ' selected' : '') + '>' + esc(k) + '</option>'; }).join('');
    }
    function _q(root, sel) { try { return root.querySelector(sel); } catch (e) { return null; } }
    function _val(root, key) { var e = _q(root, '[data-dz="' + key + '"]'); return e ? e.value : ''; }
    function _chk(root, key) { var e = _q(root, '[data-dz="' + key + '"]'); return !!(e && e.checked); }
    function _schedHTML(sch) {
        var h = '<table><thead><tr><th>#</th><th>Period</th><th>Duration (h)</th><th>Rate (STB/d or Mscf/d)</th><th></th></tr></thead><tbody>';
        sch.forEach(function (p, i) {
            h += '<tr data-dz-row="' + i + '"><td>' + (i + 1) + '</td><td><select data-dz-k="' + i + '"><option value="flow"' + (p.kind !== 'shutin' ? ' selected' : '') + '>Flow</option>' +
                 '<option value="shutin"' + (p.kind === 'shutin' ? ' selected' : '') + '>Shut-in</option></select></td>' +
                 '<td><input type="number" step="any" data-dz-d="' + i + '" value="' + esc(p.dur_h == null ? '' : p.dur_h) + '" aria-label="Duration of period ' + (i + 1) + '"></td>' +
                 '<td><input type="number" step="any" data-dz-q="' + i + '" value="' + esc(p.kind === 'shutin' ? '' : (p.q == null ? '' : p.q)) + '" aria-label="Rate of period ' + (i + 1) + '"></td>' +
                 '<td><button type="button" class="prism-ft-btn" data-dz-rm="' + i + '" aria-label="Remove period ' + (i + 1) + '">×</button></td></tr>';
        });
        return h + '</tbody></table>';
    }
    function _readSpec(root, base) {
        var spec = clone(base) || _defaultSpec();
        spec.model = _val(root, 'model') || 'homogeneous';
        spec.params = { k: num(_val(root, 'k')), S: num(_val(root, 'S')), C: num(_val(root, 'C')) };
        var xf = num(_val(root, 'xf')); if (isPos(xf)) { spec.params.xf = xf; spec.params.Lh = xf; }
        var rows = [];
        var n = (spec.schedule || []).length;
        for (var i = 0; i < n; i++) {
            var k = _q(root, '[data-dz-k="' + i + '"]'), d = _q(root, '[data-dz-d="' + i + '"]'), q = _q(root, '[data-dz-q="' + i + '"]');
            if (!k) continue;
            rows.push({ kind: k.value === 'shutin' ? 'shutin' : 'flow', dur_h: num(d && d.value), q: num(q && q.value) });
        }
        spec.schedule = rows;
        var objs = [];
        if (_chk(root, 'o_wbsEnd')) objs.push({ kind: 'wbsEnd' });
        if (_chk(root, 'o_radial')) objs.push({ kind: 'radial' });
        if (_chk(root, 'o_rinv')) objs.push({ kind: 'rinv', target_ft: num(_val(root, 'o_rinv_ft')) });
        if (_chk(root, 'o_dpResolve')) objs.push({ kind: 'dpResolve', resolution_psi: num(_val(root, 'o_res')), drift_psi_per_day: num(_val(root, 'o_drift')) });
        if (_chk(root, 'o_boundary')) objs.push({ kind: 'boundary', target_ft: num(_val(root, 'o_bnd_ft')) });
        spec.objectives = objs;
        spec.sweep = { h_pct: num(_val(root, 'sw_h')) || 0, phi_pct: num(_val(root, 'sw_phi')) || 0, ct_pct: num(_val(root, 'sw_ct')) || 0, mu_pct: num(_val(root, 'sw_mu')) || 0,
                       n: num(_val(root, 'sw_n')) || 0, seed: num(_val(root, 'sw_seed')) || 1 };
        spec.shortcuts = _chk(root, 'shortcuts');
        spec.flare = { gor_scf_stb: num(_val(root, 'gor')), burnOil: _chk(root, 'burn') };
        return spec;
    }
    function _resultHTML(p) {
        if (!p) return '<div class="prism-dz-hint">Run the plan to see the objective times, P10 / P50 / P90, the flared volume and the gauge check.</div>';
        var h = '';
        if (!p.ok) return '<div class="prism-dz-msg prism-dz-msg--bad">✗ ' + esc((p.errors || []).join(' ')) + '</div>';
        if (p.objectives.length) {
            h += '<table><thead><tr><th>Objective</th><th>Base (h)</th><th>P10 (h)</th><th>P50 (h)</th><th>P90 (h)</th><th>Met in the last period</th></tr></thead><tbody>';
            p.objectives.forEach(function (o) {
                h += '<tr><td>' + esc(OBJ_TITLE[o.kind] || o.kind) + '</td><td class="num">' + fmt(o.t_h, 4) + '</td><td class="num">' + fmt(o.P10_h, 4) + '</td><td class="num">' +
                     fmt(o.P50_h, 4) + '</td><td class="num">' + fmt(o.P90_h, 4) + '</td><td>' + (o.met ? '✓ yes' : '✗ no') + '</td></tr>';
            });
            h += '</tbody></table>';
        }
        h += '<table><thead><tr><th>#</th><th>Period</th><th>Duration (h)</th><th>Objectives met</th><th>r_inv at end (ft)</th></tr></thead><tbody>';
        p.periods.forEach(function (q, i) {
            h += '<tr><td>' + (i + 1) + '</td><td>' + (q.kind === 'flow' ? 'Flow' : 'Shut-in') + '</td><td class="num">' + fmt(q.dur_h, 4) + '</td><td>' + esc(q.objectivesMet.join(', ') || '—') +
                 '</td><td class="num">' + fmt(q.rinv_ft, 4) + '</td></tr>';
        });
        h += '</tbody></table>';
        if (p.flaring) h += '<div class="prism-dz-msg prism-dz-msg--ok">Flared gas ' + fmt(p.flaring.gas_mscf, 5) + ' Mscf · oil produced ' + fmt(p.flaring.oil_stb, 5) + ' STB · CO2e ' +
                             fmt(p.flaring.co2e_t, 4) + ' t (Flare & GHG engine)</div>';
        p.gaugeAdvice.forEach(function (g) { h += '<div class="prism-dz-msg prism-dz-msg--' + (g.ok ? 'ok' : 'warn') + '">' + (g.ok ? '✓ ' : '⚠ ') + esc(g.text) + '</div>'; });
        p.shortcuts.forEach(function (s) { h += '<div class="prism-dz-msg prism-dz-msg--warn">⚠ ' + esc(s.name) + ' = ' + fmt(s.value, 4) + ' h — ' + esc(s.label) + '</div>'; });
        p.warnings.forEach(function (x) { h += '<div class="prism-dz-msg prism-dz-msg--warn">⚠ ' + esc(x.msg) + '</div>'; });
        h += '<div class="prism-dz-hint">' + esc(LABEL_RINV) + '. Times are ' + esc(PROV) + '; each model keeps its own status. ' + p.samples + ' sweep samples.</div>';
        return h;
    }
    var _mounts = 0;
    function renderDesignTool(host) {
        if (!host) return;
        ensureStyle();
        var d = st().design;
        var spec = (d && d.spec) ? clone(d.spec) : _defaultSpec();
        var lastPlan = d && d.plan ? d.plan : null;
        var mount = ++_mounts, running = null;
        function paint() {
            var o = {}; (spec.objectives || []).forEach(function (x) { o[x.kind] = x; });
            var p = spec.params || {}, sw = spec.sweep || {}, fl = spec.flare || {};
            var f = function (key, label, value) { return '<label>' + esc(label) + '<input type="number" step="any" data-dz="' + key + '" value="' + esc(value == null ? '' : value) + '"></label>'; };
            var c = function (key, label, on) { return '<label style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" data-dz="' + key + '"' + (on ? ' checked' : '') + '>' + esc(label) + '</label>'; };
            var h = '<div class="prism-dz" id="prism_dz_root" data-dz-mount="' + mount + '">' +
                '<div class="prism-dz-hint">Forward runs of a shipped model over your schedule. Well inputs (B, μ, ct, h, φ, rw) come from Data, Well &amp; fluid and are never changed here.</div>' +
                '<div class="prism-dz-grid"><label>Model<select data-dz="model">' + _modelOptions(spec.model || 'homogeneous') + '</select></label>' +
                f('k', 'k (md)', p.k) + f('S', 'Skin S', p.S) + f('C', 'Storage C (bbl/psi)', p.C) + f('xf', 'x_f or L_h (ft, frac / horizontal)', p.xf) + '</div>' +
                '<div><b>Schedule</b></div>' + _schedHTML(spec.schedule || []) +
                '<div class="prism-dz-row"><button type="button" class="prism-ft-btn" data-dz-act="addflow">+ Flow</button><button type="button" class="prism-ft-btn" data-dz-act="addshut">+ Shut-in</button></div>' +
                '<div><b>Objectives (last period)</b></div><div class="prism-dz-grid">' +
                c('o_wbsEnd', 'End of storage', !!o.wbsEnd) + c('o_radial', 'Radial flow', !!o.radial) + c('o_rinv', 'r_inv to a distance', !!o.rinv) +
                f('o_rinv_ft', 'r_inv target (ft)', o.rinv ? o.rinv.target_ft : 500) + c('o_boundary', 'Boundary seen', !!o.boundary) +
                f('o_bnd_ft', 'Boundary distance (ft)', o.boundary ? o.boundary.target_ft : '') + c('o_dpResolve', 'Late-time Δp resolvable', !!o.dpResolve) +
                f('o_res', 'Gauge resolution (psi)', o.dpResolve ? o.dpResolve.resolution_psi : 0.01) + f('o_drift', 'Gauge drift (psi/day)', o.dpResolve ? o.dpResolve.drift_psi_per_day : '') + '</div>' +
                '<div><b>Uncertainty sweep</b> (uniform ± %, seeded)</div><div class="prism-dz-grid">' +
                f('sw_h', 'h ± %', sw.h_pct) + f('sw_phi', 'φ ± %', sw.phi_pct) + f('sw_ct', 'ct ± %', sw.ct_pct) + f('sw_mu', 'μ ± %', sw.mu_pct) +
                f('sw_n', 'Samples (≤ 64)', sw.n) + f('sw_seed', 'Seed', sw.seed) + '</div>' +
                '<div class="prism-dz-grid">' + f('gor', 'GOR for flaring (scf/STB)', fl.gor_scf_stb) + c('burn', 'Oil to the burner', !!fl.burnOil) +
                c('shortcuts', 'Show shortcut formulas (provisional)', !!spec.shortcuts) + '</div>' +
                '<div class="prism-dz-row"><button type="button" class="prism-ft-btn prism-ft-btn--primary" id="prism_dz_run" data-dz-act="run">Run plan</button>' +
                '<button type="button" class="prism-ft-btn" id="prism_dz_cancel" data-dz-act="cancel" disabled>Cancel</button><span class="prism-dz-hint" data-dz="status"></span></div>' +
                '<div id="prism_dz_res">' + _resultHTML(lastPlan) + '</div>' +
                '<div class="prism-dz-row" id="prism_dz_foot"><button type="button" class="prism-ft-btn" id="prism_dz_keep" data-dz-act="keep"' + (lastPlan && lastPlan.ok ? '' : ' disabled') + '>Keep for the report</button>' +
                '<button type="button" class="prism-ft-btn" id="prism_dz_clear" data-dz-act="clear">Clear</button>' +
                // 5.5 (L1): hand the plan to the time & cost card (Test Data Sheet step ⑦) — WTS_testcostUi.fromPlan at call time
                '<button type="button" class="prism-ft-btn" id="prism_dz_cost" data-dz-act="cost"' + (lastPlan && lastPlan.ok ? '' : ' disabled') + '>Cost this programme</button></div></div>';
            host.innerHTML = h;
        }
        paint();
        var root = _q(host, '[data-dz-mount="' + mount + '"]') || $('prism_dz_root');
        if (!root || typeof root.addEventListener !== 'function') return;
        function status(t) { var e = _q(root, '[data-dz="status"]'); if (e) e.textContent = t; }
        function repaint() { paint(); root = _q(host, '[data-dz-mount="' + mount + '"]') || root; wire(); }
        function wire() {
            root.addEventListener('click', function (ev) {
                var t = ev && ev.target;
                if (!t || !t.getAttribute) return;
                var rm = t.getAttribute('data-dz-rm');
                var act = t.getAttribute('data-dz-act');
                if (rm != null) { spec = _readSpec(root, spec); spec.schedule.splice(+rm, 1); repaint(); return; }
                if (act === 'addflow' || act === 'addshut') {
                    spec = _readSpec(root, spec);
                    var q0 = (spec.schedule.filter(function (x) { return x.kind === 'flow'; })[0] || {}).q;
                    spec.schedule.push(act === 'addflow' ? { kind: 'flow', dur_h: 24, q: q0 || 1000 } : { kind: 'shutin', dur_h: 48 });
                    repaint(); return;
                }
                if (act === 'run') {
                    if (running) return;
                    spec = _readSpec(root, spec);
                    var job = planJob(spec), cancelled = false;
                    var cb = _q(root, '[data-dz-act="cancel"]'), rb = _q(root, '[data-dz-act="run"]');
                    if (cb) cb.disabled = false; if (rb) rb.disabled = true;
                    running = { cancel: function () { cancelled = true; } };
                    var done = function (pl) {
                        running = null; lastPlan = pl;
                        var res = _q(root, '#prism_dz_res'); if (res) res.innerHTML = _resultHTML(pl);
                        var kb = _q(root, '[data-dz-act="keep"]'); if (kb) kb.disabled = !(pl && pl.ok);
                        var kc = _q(root, '[data-dz-act="cost"]'); if (kc) kc.disabled = !(pl && pl.ok);
                        if (cb) cb.disabled = true; if (rb) rb.disabled = false;
                        status(pl && pl.ok ? 'Done.' : 'Not run.');
                    };
                    var fail = function (e) {
                        running = null;
                        if (cb) cb.disabled = true; if (rb) rb.disabled = false;
                        status(e && e.code === 'CANCELLED' ? 'Cancelled.' : 'Failed: ' + String((e && e.message) || e));
                    };
                    var opts = { shouldCancel: function () { return cancelled || !root.isConnected && root.isConnected !== undefined; },
                                 onProgress: function (p, l) { status('Running… ' + Math.round(100 * p) + ' % (' + l + ')'); } };
                    if (G.PRiSM_autoInterp && typeof G.PRiSM_autoInterp.drive === 'function') G.PRiSM_autoInterp.drive(job, opts).then(done, fail);
                    else { var s; do { s = job.step(); } while (!s.done); done(job.result()); }
                    return;
                }
                if (act === 'cancel') { if (running) running.cancel(); return; }
                if (act === 'keep') { if (lastPlan && lastPlan.ok) { keep(spec, lastPlan); status('Kept for the report.'); } return; }
                if (act === 'cost') {
                    var U = G.WTS_testcostUi;
                    if (!(lastPlan && lastPlan.ok)) return;
                    if (!U || U.NOT_BUILT || typeof U.fromPlan !== 'function') { status('The time & cost card is not loaded.'); return; }
                    var cr = U.fromPlan(lastPlan);
                    if (cr && !cr.ok) status(String(cr.msg || 'Not costed.'));
                    return;
                }
                if (act === 'clear') {
                    if (st().design) { delete st().design; if (typeof G.PRiSM_saveState === 'function') { try { G.PRiSM_saveState(); } catch (e) { /* ignore */ } } }
                    spec = _defaultSpec(); lastPlan = null; repaint();
                }
            });
        }
        wire();
    }

    // ─── registration ───────────────────────────────────────────────────────
    var NS = G.PRiSM_design = {
        plan: plan, planJob: planJob, run: run, keep: keep, normalise: normalise,
        rinv: rinv, tRinv: tRinv, dpResolve: dpResolve, flaring: flaring, shortcuts: shortcuts, percentile: percentile,
        reportBlocks: reportBlocks, ASSUMED: ASSUMED, KINDS: KINDS, PROVISIONAL: PROV, LABEL: LABEL_RINV, VERSION: '5.0-L3'
    };
    G.PRiSM_renderDesignTool = renderDesignTool;
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('PRiSM_design'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
    (function register() {
        var cat = G.PRiSM_toolCatalogueExtra = Array.isArray(G.PRiSM_toolCatalogueExtra) ? G.PRiSM_toolCatalogueExtra : [];
        if (!cat.some(function (t) { return t && t.id === 'design'; })) {
            cat.push({ id: 'design', fn: 'PRiSM_renderDesignTool', group: 'Plan', title: 'Test programme', sub: 'Durations from objectives', modes: '*' });
        }
        var rs = G.PRiSM_reportSectionsExtra = Array.isArray(G.PRiSM_reportSectionsExtra) ? G.PRiSM_reportSectionsExtra : [];
        if (!rs.some(function (e) { return e && e.id === 'design'; })) {
            rs.push({ id: 'design', title: 'Test programme', order: 80,
                      when: function () { var d = st().design; return !!(d && d.plan && d.plan.ok); }, blocks: function () { return reportBlocks(); } });
        }
        // 5.5 (L1): the cost of the programme (the stored wts_testcost estimate) as its own report block, after the plan
        if (!rs.some(function (e) { return e && e.id === 'testcost'; })) {
            rs.push({ id: 'testcost', title: 'Test programme cost', order: 81,
                      when: function () { var U = G.WTS_testcostUi; return !!(U && !U.NOT_BUILT && typeof U.hasEstimate === 'function' && U.hasEstimate()); },
                      blocks: function () { var U = G.WTS_testcostUi; return (U && typeof U.reportBlocks === 'function') ? U.reportBlocks() : []; } });
        }
        G.WTS_methods = G.WTS_methods || { queue: [] };
        var reg = function (e) { (typeof G.WTS_methods.register === 'function' ? G.WTS_methods.register : function (x) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(x); })(e); };
        [
            { key: 'prism.design.forward', title: 'Test design forward runs of a shipped model', status: 'provisional', kind: 'method',
              source: 'the shipped PRiSM models (each keeps its own status)', test: 'prism-design.test.js PD3' },
            { key: 'prism.design.rinv', title: 'Radius of investigation (948 form)', status: 'provisional', kind: 'method',
              source: 'the existing PRiSM r_inv form (34-semilog-skin)', test: 'prism-design.test.js PD1' },
            { key: 'prism.design.objectives', title: 'Objective thresholds (10 % bands, 0.5 cycle, 10 × resolution)', status: 'assumption', kind: 'assumption',
              source: 'engineering choice', test: 'prism-design.test.js PD3' },
            { key: 'prism.design.sweep', title: 'Uniform ± % sweep of h, phi, ct, mu', status: 'assumption', kind: 'assumption', source: 'engineering choice', test: 'prism-design.test.js PD4' },
            { key: 'prism.design.shortcuts', title: 'Start of the semilog line shortcuts', status: 'provisional', kind: 'method',
              source: 'drawdown: Earlougher (1977) Advances in Well Test Analysis, after Ramey (1970); build-up: Chen & Brigham (1978) (recalled)', test: null }
        ].forEach(function (e) { e.module = 'prism'; e.usedBy = ['prism']; e.isDefault = false; e.from = 'register'; reg(e); });
    })();
    void NS;
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var Z = G.PRiSM_design;
    if (!Z) return;
    var r = Z.rinv({ k: 10, t_h: 10, phi: 0.2, mu: 1, ct: 1e-5 });
    var t = Z.tRinv({ k: 10, target_ft: 500, phi: 0.2, mu: 1, ct: 1e-5 });
    var ok = r.ok && Math.abs(r.rinv_ft - 229.658) < 1e-3 && t.ok && Math.abs(t.t_h - 47.4) < 1e-9;
    if (!ok && typeof console !== 'undefined') console.warn('[39-prism-design] self-test failed');
})();
