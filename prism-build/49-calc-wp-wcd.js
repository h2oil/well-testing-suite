// =============================================================================
// WTS — 49-calc-wp-wcd.js  (Round 9; helper module: no page in window.WTS_calcRegistry — the page part is 49-calc-wp-wcdui.js)
// -----------------------------------------------------------------------------
// Release 5.3, lane 5.3/L2 — worst-case discharge (WCD) on the Well Performance nodal solve (docs/V5X-PLAN.md §5.3.5 R-W1…W6, R-EXIT,
// R-MC, R-PCT, R-WT; §5.3.7; Wave-0 corrections W0-C3 exit floor and W0-C4 percentile rule, §5.3.15; fixture tests/_v5x-53-shapes.js).
// Engineering screening — not a regulatory submission. Every WCD number is provisional (D17: verified:false, "provisional — not verified
// against a published example"); the lift / inflow correlations keep their own status (Beggs & Brill stays the default).
//
// The engine has NO flow numerics of its own: every rate is one WTS_wp_system.solve on a CLONE of the well model (the stored model is never
// written). Its only own arithmetic is the sampling, the percentiles, the weighted rate and the computed exit-velocity fallback (R-EXIT).
//
// MODEL TRANSFORM model(M, pathKey, spec) (R-W1…W6): WTS_wp_sens.VARS.thp.apply(M', 0) (choke out of line, fixed THP, mode 'rate'),
//   surface.flowline = [], node 'bottom'; gas lift / ESP off (WCD_LIFT_OFF); restrictions dropped unless keepRestrictions; skin 0 when
//   zeroSkin (VARS.skin: Darcy inflow only, else the option is off with the VARS message, WCD_VAR_UNSUPPORTED);
//   tubing   = the strings as stored, well.path 'tubing';  annulus = well.path 'annulus';
//   openhole = every tubing string removed, plus a pseudo-string {kind 'casing', id = hole size, od = hole size + 0.01 in (ASSUMED: the
//              well engine drops a string with od ≤ id; the od only sets the heat-transfer outside radius), rough default 0.06 in (ASSUMED),
//              topMd = shoe MD, botMd = TD} when a hole size and a shoe MD above TD are given — label "open hole"; else no pseudo-string and
//              the label "casing, string out".
// EXIT FLOOR (W0-C3, the plan's "exit at 0 psig" did not hold on the shipped solver): the exit pressure is the first value of the ladder
//   0, 5, 10, 15, 25, 50, 75, 100, 150, 200, 300, 500 psig whose solve AND the next value's both have a stable operating point; above 0 the
//   path is flagged WCD_EXIT_FLOOR; none in the ladder → the path does not flow (reason listed). ≤ 12 extra solves per path, in base only.
// R-EXIT sonic exit (gas and condensate; provisional): at the floor the exit velocity (traverse top row vm, vSrc 'traverse'; else
//   q_g·B_g / A_top, vSrc 'computed') is compared with the gas speed of sound WTS_gaspvt_state(γg, p, T, yCO2, yH2S, yN2).c (mole
//   fractions; the model keeps mol %). v > c → the THP is raised by bisection (≤ 30 solves, |Δ| < 0.5 psi) until v = c; the path is flagged
//   sonic. Oil wells: a warning only. R-EXIT may only raise the floor.
// MONTE CARLO R-MC: one input vector per sample, used for every path (common random numbers); keys in the order pr, kmult, skin, gor, cgr,
//   wc; each key whose distribution is not none consumes one uniform from PRiSM_rng(seed) (logn two: Box-Muller z = √(−2 ln u1)·cos(2π u2)):
//   uniform(lo, hi), tri(lo, mode, hi) (inverse CDF), logn(p90, p10) (μ = (ln p90 + ln p10)/2, σ = (ln p10 − ln p90)/(2·1.2815516)).
//   Values go through WTS_wp_sens.VARS[k].apply (pr psia, gor scf/STB, cgr STB/MMscf, wc %, skin); kmult = VARS.kh.apply(M', kh·kmult)
//   (Darcy only). A key that does not apply to the model (VARS: fluid type or inflow model) is off and draws nothing (WCD_VAR_UNSUPPORTED).
//   Every sample is solved at the path's base exit pressure; a sample with no stable root there climbs the ladder from the next value up
//   (≤ 3 values, counted in floorUp, WCD_FLOOR_UP); only a sample with no stable value within the climb counts as failed (rate 0). Gas
//   samples whose exit Mach exceeds 1.05 at the base exit pressure are counted in exitCheck (no re-solve). Inputs are independent (stated).
// R-PCT the 35-rta-dca.js _pct, copied whole (test WCD-PCT compares it with the source text); P90 = 10th percentile (low), P10 = 90th.
// R-WT  weighted rate = Σ w·mean over the paths that are on; the weights must sum to 1 ± 0.001, else ✗ and no weighted rate.
//
// PUBLIC window.WTS_wp_wcd (every result {ok, errors[], warnings[{code, msg}]}; nothing throws on user data):
//   .model(M, pathKey, spec) → {ok, M, label, notes[{code, msg}]}
//   .base(M, spec)            → {ok, paths:[{key, label, on, w, ok, q, pwf, thp_psig, floor, exit:{v, c, mach, sonic, p_psig, vSrc}, R, reason}], aof, rateUnit}
//   .job(M, spec)             → Job {step() → {done, progress, label}, done(), progress(), result(), cancel()}; result → WCD (§5.3.5)
//   .sample(spec, n, seed)    → [{pr, kmult, skin, gor, cgr, wc}] (null = not sampled)
//   .pct(sorted, p)           R-PCT
//   .weighted(paths)          → {ok, q, basis:'mean', sum} | {ok:false, code:'WCD_WEIGHTS', sum}
//   .spec(s)                  the cleaned spec with defaults;  .LADDER, .LABEL, .SCREENING, .METHODS, .VERSION
// No DOM, storage, timers or function wrapping.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wp_wcd';
    var PATHS = ['tubing', 'annulus', 'openhole'], KEYS = ['pr', 'kmult', 'skin', 'gor', 'cgr', 'wc'], DISTS = ['none', 'uniform', 'tri', 'logn'];
    var LADDER = [0, 5, 10, 15, 25, 50, 75, 100, 150, 200, 300, 500], CLIMB = 3, Z90 = 1.2815516, PATM = 14.696;
    var EXIT_MAX = 30, EXIT_TOL = 0.5, MACH_CHECK = 1.05, ROWS_MAX = 1000, HIST_BINS = 20, OH_ROUGH = 0.06, OH_WALL = 0.005;
    var LABEL = 'provisional — not verified against a published example';
    var SCREENING = 'engineering screening — not a regulatory submission';
    var PATH_LABEL = { tubing: 'tubing', annulus: 'annulus', openhole: 'open hole' };

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _num(v) { if (v === null || v === undefined || v === '') return null; var x = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return _fin(x) ? x : null; }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _clone(o) { return o == null ? o : JSON.parse(JSON.stringify(o)); }
    function _w(code, msg) { return { code: code, msg: String(msg).slice(0, 299) }; }
    function _fail(code, errors, extra) { var o = { ok: false, code: code, errors: errors || [], warnings: [], verified: false, label: LABEL }; if (extra) Object.keys(extra).forEach(function (k) { o[k] = extra[k]; }); return o; }
    function _now() { return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now(); }
    function _VARS() { var S = G.WTS_wp_sens; return S && S.VARS && S.VARS.thp && typeof S.VARS.thp.apply === 'function' ? S.VARS : null; }
    function _SYS() { var S = G.WTS_wp_system; return S && typeof S.solve === 'function' ? S : null; }
    function _gas(t) { return t === 'gas' || t === 'condensate'; }

    // ── R-PCT: the 35-rta-dca.js _pct, copied whole (W0-C4: a non-finite neighbour → the nearer neighbour by position) ─────────────────
    function _pct(sorted, q) {
        var n = sorted.length;
        if (!n) return NaN;
        if (n === 1) return sorted[0];
        var pos = q * (n - 1), lo = Math.floor(pos), hi = Math.ceil(pos);
        if (lo === hi) return sorted[lo];
        if (!isFinite(sorted[hi]) || !isFinite(sorted[lo])) return (pos - lo < 0.5) ? sorted[lo] : sorted[hi];
        return sorted[lo] + (pos - lo) * (sorted[hi] - sorted[lo]);
    }

    // ── spec (the stored M.wcd shape, §5.3.5 Storage; the same cleaning as WTS_wp_model._wcdClean, defaults when absent) ───────────────
    function spec(s) {
        s = _isObj(s) ? s : {};
        var P = _isObj(s.paths) ? s.paths : null, o = { v: 1, paths: {}, unc: [], n: 200, seed: 1, keepRestrictions: s.keepRestrictions === true, zeroSkin: s.zeroSkin === true };
        PATHS.forEach(function (k) {
            var p = P && _isObj(P[k]) ? P[k] : null, w = p ? _num(p.w) : null;
            var x = p ? { on: p.on === true, w: _fin(w) && w >= 0 && w <= 1 ? w : 0 } : { on: k === 'tubing', w: k === 'tubing' ? 1 : 0 };   // default: tubing only, weight 1
            if (k === 'openhole') ['holeId_in', 'shoeMd', 'rough_in'].forEach(function (f) { var v = p ? _num(p[f]) : null; x[f] = _fin(v) && v >= 0 ? v : null; });
            o.paths[k] = x;
        });
        var seen = {};
        o.unc = (Array.isArray(s.unc) ? s.unc : []).filter(function (u) { return _isObj(u) && KEYS.indexOf(u.key) !== -1 && !seen[u.key] && (seen[u.key] = 1); }).slice(0, 6).map(function (u) {
            var x = { key: u.key, dist: DISTS.indexOf(u.dist) !== -1 ? u.dist : 'none' };
            ['lo', 'mode', 'hi', 'p90', 'p10'].forEach(function (f) { x[f] = _num(u[f]); });
            return x;
        });
        var n = _num(s.n); if (_fin(n)) o.n = Math.max(1, Math.min(1000, Math.round(n)));   // the stored record keeps 20–1000 (WTS_wp_model); a direct call may ask for fewer (tests run n = 8)
        var sd = _num(s.seed); if (_fin(sd)) o.seed = Math.max(0, Math.min(4294967295, Math.round(Math.abs(sd))));
        return o;
    }
    // the distribution of one row is usable (values in order) → null, else the reason
    function _distBad(u) {
        if (u.dist === 'uniform') return (_fin(u.lo) && _fin(u.hi) && u.hi > u.lo) ? null : 'uniform needs low < high';
        if (u.dist === 'tri') return (_fin(u.lo) && _fin(u.mode) && _fin(u.hi) && u.lo <= u.mode && u.mode <= u.hi && u.hi > u.lo) ? null : 'triangular needs low ≤ mode ≤ high';
        if (u.dist === 'logn') return (_fin(u.p90) && _fin(u.p10) && u.p90 > 0 && u.p10 > u.p90) ? null : 'lognormal needs 0 < P90 < P10';
        return null;
    }

    // ── R-MC sampling (pure) ──────────────────────────────────────────────────────────────────────────────────────────────────────────
    function _rng(seed) {
        if (typeof G.PRiSM_rng === 'function') { var r = G.PRiSM_rng(seed); if (typeof r === 'function') return r; }
        var a = seed >>> 0;   // the same mulberry32 as 05-regression.js, only when PRiSM_rng is absent (smoke stub)
        return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    }
    function _draw(u, rnd) {
        if (u.dist === 'uniform') return u.lo + rnd() * (u.hi - u.lo);
        if (u.dist === 'tri') {
            var x = rnd(), fc = (u.mode - u.lo) / (u.hi - u.lo);
            return x < fc ? u.lo + Math.sqrt(x * (u.hi - u.lo) * (u.mode - u.lo)) : u.hi - Math.sqrt((1 - x) * (u.hi - u.lo) * (u.hi - u.mode));
        }
        if (u.dist === 'logn') {
            var u1 = rnd(), u2 = rnd(), z = Math.sqrt(-2 * Math.log(Math.max(u1, 1e-300))) * Math.cos(2 * Math.PI * u2);
            var mu = (Math.log(u.p90) + Math.log(u.p10)) / 2, sg = (Math.log(u.p10) - Math.log(u.p90)) / (2 * Z90);
            return Math.exp(mu + sg * z);
        }
        return null;
    }
    // the active rows in key order (a row whose distribution is none, bad or switched off draws nothing)
    function _active(sp, off) {
        var by = {}; (sp.unc || []).forEach(function (u) { by[u.key] = u; });
        return KEYS.map(function (k) { return by[k]; }).filter(function (u) { return u && u.dist !== 'none' && !_distBad(u) && !(off && off[u.key]); });
    }
    function sample(s, n, seed, off) {
        var sp = spec(s), act = _active(sp, off), N = Math.max(0, Math.min(100000, Math.round(_num(n) || 0))), rnd = _rng(_fin(_num(seed)) ? _num(seed) : sp.seed), out = [];
        for (var i = 0; i < N; i++) {
            var x = { pr: null, kmult: null, skin: null, gor: null, cgr: null, wc: null };
            act.forEach(function (u) { x[u.key] = _draw(u, rnd); });
            out.push(x);
        }
        return out;
    }

    // ── R-WT ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function weighted(paths) {
        var on = (Array.isArray(paths) ? paths : []).filter(function (p) { return p && p.on; }), sum = 0, q = 0;
        on.forEach(function (p) { sum += _num(p.w) || 0; });
        if (!on.length || Math.abs(sum - 1) > 0.001 + 1e-12) return { ok: false, code: 'WCD_WEIGHTS', sum: sum, errors: ['The path weights of the paths that are on must sum to 1 (± 0.001); they sum to ' + (Math.round(sum * 1000) / 1000) + '.'] };
        for (var i = 0; i < on.length; i++) {
            var m = on[i].mc ? _num(on[i].mc.mean) : _num(on[i].mean);
            if (m == null) return { ok: false, code: 'WCD_NO_MEAN', sum: sum, errors: ['The ' + (PATH_LABEL[on[i].key] || on[i].key) + ' path has no mean rate.'] };
            q += (_num(on[i].w) || 0) * m;
        }
        return { ok: true, q: q, basis: 'mean', sum: sum };
    }

    // ── R-W1…W6 model transform ──────────────────────────────────────────────────────────────────────────────────────────────────────
    var INNER_NOTE = 'The flow is taken up the string inside the tubing. If that string is lost, or the space around it is open at surface, the rate is higher.';
    function _td(M) {
        var w = M.well || {}, d = 0;
        [w.midPerfMd, w.perfBotMd].forEach(function (x) { if (_num(x) > d) d = _num(x); });
        (w.strings || []).forEach(function (s) { if (s && _num(s.botMd) > d) d = _num(s.botMd); });
        var sv = w.survey || []; if (sv.length && Array.isArray(sv[sv.length - 1]) && _num(sv[sv.length - 1][0]) > d) d = _num(sv[sv.length - 1][0]);
        return d;
    }
    function _injector(M) { var t = M.fluid && M.fluid.type; return t === 'waterinj' || t === 'gasinj' || !!(M.res && (M.res.inj === true || M.res.model === 'injector')); }
    function model(M, pathKey, s) {
        if (!_isObj(M) || !_isObj(M.well) || !_isObj(M.res) || !_isObj(M.fluid) || !_isObj(M.surface) || !_isObj(M.system)) return _fail('NO_MODEL', ['The well model is incomplete.']);
        if (_injector(M)) return _fail('WCD_INJECTOR', ['Worst-case discharge applies to producing wells; this is an injector.']);
        if (['oil', 'gas', 'condensate'].indexOf(M.fluid.type) === -1) return _fail('WCD_FLUID', ['Worst-case discharge is for oil, gas and condensate wells.']);
        if (PATHS.indexOf(pathKey) === -1) return _fail('WCD_PATH', ['Unknown path ' + String(pathKey).slice(0, 20) + ' (tubing, annulus or openhole).']);
        var V = _VARS(); if (!V) return _fail('MISSING_ENGINE', ['The Well Performance sensitivity setters (WTS_wp_sens.VARS) are not loaded.']);
        var sp = spec(s), Mc = _clone(M), notes = [], label = PATH_LABEL[pathKey];
        delete Mc.meta;
        V.thp.apply(Mc, 0);                                              // W1: choke out of line, THP fixed at 0 psig, mode 'rate'
        Mc.surface.flowline = []; Mc.system.node = 'bottom';
        if (Mc.lift && Mc.lift.type && Mc.lift.type !== 'none') { Mc.lift.type = 'none'; notes.push(_w('WCD_LIFT_OFF', 'Gas lift / ESP is switched off for the worst case (natural flow).')); }
        if (!sp.keepRestrictions) { if ((Mc.well.restrictions || []).length) notes.push(_w('WCD_RESTR_DROPPED', 'Downhole restrictions are dropped (option "keep restrictions" is off).')); Mc.well.restrictions = []; }   // W5
        if (sp.zeroSkin) { var m = V.skin.apply(Mc, 0); if (m) notes.push(_w('WCD_VAR_UNSUPPORTED', 'Zero skin is off: ' + m)); }   // W6
        if (pathKey === 'tubing') Mc.well.path = 'tubing';                                     // W2
        if (pathKey === 'tubing' && G.WTS_wp_well && typeof G.WTS_wp_well.innerTubing === 'function' && G.WTS_wp_well.innerTubing(Mc.well.strings || []).length) notes.push(_w('WCD_INNER', INNER_NOTE));
        if (pathKey === 'annulus') Mc.well.path = 'annulus';                              // W3
        else if (pathKey === 'openhole') {                                                      // W4
            Mc.well.path = 'tubing';
            Mc.well.strings = (Mc.well.strings || []).filter(function (x) { return !(x && (x.kind || 'tubing') === 'tubing'); });
            var oh = sp.paths.openhole, hid = _num(oh.holeId_in), shoe = _num(oh.shoeMd), td = _td(M);
            if (hid > 0 && shoe != null && shoe < td) {
                Mc.well.strings.push({ kind: 'casing', tubKey: null, id: hid, od: hid + 2 * OH_WALL, wall: OH_WALL, rough: _num(oh.rough_in) != null ? oh.rough_in : OH_ROUGH, topMd: shoe, botMd: td, wcdOpenHole: true });
            } else { label = 'casing, string out'; notes.push(_w('WCD_NO_HOLE', 'No hole size and shoe MD above TD: the path is the casing with the string out (no open-hole section).')); }
            if (!Mc.well.strings.length) return _fail('WCD_NO_CASING', ['The open-hole path needs a casing string or a hole size and a shoe MD.']);
        }
        return { ok: true, errors: [], warnings: [], M: Mc, key: pathKey, label: label, notes: notes };
    }

    // ── one solve at a fixed exit pressure ───────────────────────────────────────────────────────────────────────────────────────────
    function _solveAt(S, Mp, thp) { var M1 = _clone(Mp); M1.system.thp_psig = thp; var R; try { R = S.solve(M1); } catch (e) { R = { ok: false, code: 'THREW', errors: [String(e && e.message || e)] }; } return R; }
    function _stable(R) { return !!(R && R.ok && R.op && R.op.stable !== false && _fin(R.op.q) && R.op.q > 0); }
    function _why(R) { return R ? ((R.errors && R.errors[0]) || R.code || 'no operating point') : 'no solve'; }
    // exit velocity and Mach at the top of the traverse (R-EXIT)
    function _exit(R, Mp) {
        var o = { v: null, c: null, mach: null, sonic: false, p_psig: null, vSrc: null };
        if (!R || !R.traverse || !Array.isArray(R.traverse.profile) || !R.traverse.profile.length) return o;
        var top = R.traverse.profile[0]; R.traverse.profile.forEach(function (r) { if (r && _fin(r.md) && r.md < top.md) top = r; });
        var p = _num(top.p), T = _num(top.t), F = Mp.fluid || {};
        if (!_fin(p)) return o;
        o.p_psig = p - PATM;
        var st = null;
        if (typeof G.WTS_gaspvt_state === 'function' && _fin(T)) { try { st = G.WTS_gaspvt_state(_num(F.sgg) || 0.65, p, T, (_num(F.yCO2) || 0) / 100, (_num(F.yH2S) || 0) / 100, (_num(F.yN2) || 0) / 100); } catch (e) { st = null; } }
        if (st && _fin(st.c) && st.c > 0) o.c = st.c;
        if (_fin(_num(top.vm))) { o.v = top.vm; o.vSrc = 'traverse'; }
        else if (st && _fin(st.z) && R.rates && _fin(R.rates.qg)) {   // computed fallback: q_g·B_g / A_top (the engine's only own numerics)
            var A = _topArea(Mp);
            if (A > 0) { var Bg = 0.028269 * st.z * (T + 459.67) / p; o.v = R.rates.qg * 1000 * Bg / 86400 / A; o.vSrc = 'computed'; }
        }
        if (_fin(o.v) && _fin(o.c)) o.mach = o.v / o.c;
        return o;
    }
    function _topArea(Mp) {
        var WW = G.WTS_wp_well; if (!WW || typeof WW.build !== 'function') return null;
        var W = WW.build(Mp.well, { res: Mp.res, fluidType: Mp.fluid.type }); if (!W || !W.ok || !W.segments || !W.segments.length) return null;
        var s = W.segments[W.segments.length - 1];
        return (s.area ? s.area : Math.PI / 4 * s.id * s.id) / 144;
    }
    function _qOf(R) { return R && R.op ? R.op.q : null; }

    // ── the runner: base (ladder + sonic exit per path) then Monte Carlo; at most one solve per step ──────────────────────────────────
    function _runner(M, s, withMc) {
        var t0 = _now(), sp = spec(s), S = _SYS(), V = _VARS(), warnings = [], cancelled = false, fin = false, out = null;
        var gas = _isObj(M) && _isObj(M.fluid) && _gas(M.fluid.type), rateUnit = gas ? 'Mscf/d' : 'STB/d';
        var pre = null;
        if (!S || !V) pre = _fail('MISSING_ENGINE', ['The Well Performance engines (WTS_wp_system / WTS_wp_sens) are not loaded.']);
        else if (!_isObj(M) || !_isObj(M.fluid)) pre = _fail('NO_MODEL', ['The well model is incomplete.']);
        else if (_injector(M)) pre = _fail('WCD_INJECTOR', ['Worst-case discharge applies to producing wells; this is an injector.']);
        else if (['oil', 'gas', 'condensate'].indexOf(M.fluid.type) === -1) pre = _fail('WCD_FLUID', ['Worst-case discharge is for oil, gas and condensate wells.']);
        var paths = PATHS.map(function (k) { var p = sp.paths[k]; return { key: k, label: PATH_LABEL[k], on: !!p.on, w: p.w, ok: false, q: null, reason: null, notes: [] }; });
        var onPaths = paths.filter(function (p) { return p.on; });
        if (!pre && !onPaths.length) pre = _fail('WCD_NO_PATH', ['Switch at least one path on.']);
        // keys that do not apply to this model are off (VARS applicability: fluid type, inflow model) — they draw nothing
        var off = {}, act = [];
        if (!pre) {
            var probe = model(M, onPaths[0].key, sp);
            sp.unc.forEach(function (u) {
                if (u.dist === 'none') return;
                var bad = _distBad(u); if (bad) { warnings.push(_w('WCD_DIST_BAD', u.key + ': ' + bad + ' — the row is off.')); off[u.key] = 1; return; }
                var vk = u.key === 'kmult' ? 'kh' : u.key, d = V[vk], why = null;
                if (!d) why = 'unknown variable';
                else if (d.types.indexOf(M.fluid.type) === -1) why = d.label + ' does not apply to a' + (/^[aeio]/.test(M.fluid.type) ? 'n ' : ' ') + M.fluid.type + ' well.';
                else if (probe.ok) { var Mt = _clone(probe.M), b = d.base(Mt); why = (vk === 'kh' && !_fin(b)) ? 'The k·h variable needs a Darcy inflow model (darcyOil or darcyGas) in step ②.' : d.apply(Mt, _fin(b) ? b : 1); }
                if (why) { off[u.key] = 1; warnings.push(_w('WCD_VAR_UNSUPPORTED', u.key + ': ' + why)); }
            });
            act = _active(sp, off);
        }
        var nEff = withMc ? (act.length ? sp.n : 1) : 0;
        if (withMc && !act.length && !pre) warnings.push(_w('WCD_NO_UNC', 'No uncertain input is on: every percentile equals the base rate (no Monte Carlo solves).'));
        var samples = (withMc && act.length) ? sample(sp, sp.n, sp.seed, off) : [];
        var solves = 0, total = onPaths.length * 3 + samples.length * onPaths.length, done = 0;
        var aof = null;

        // per-path base state machine
        var st = onPaths.map(function (p) { return { p: p, res: {}, Rs: {}, cur: 0, phase: 'ladder', Mp: null, sonic: null }; });
        st.forEach(function (x) {
            if (pre) return;
            var m = model(M, x.p.key, sp);
            if (!m.ok) { x.phase = 'done'; x.p.reason = m.errors[0]; x.p.code = m.code; return; }
            x.Mp = m.M; x.p.label = m.label; x.p.notes = m.notes;
        });
        var bi = 0;   // path index in the base phase
        function ladderStep(x) {
            // advance without solving where possible; at most one solve per call
            for (;;) {
                var i = x.cur;
                if (i >= LADDER.length - 1) { x.phase = 'done'; x.p.reason = 'No stable operating point at any exit pressure of the ladder (0 … 500 psig): ' + (x.lastWhy || 'no flow') + '.'; x.p.code = 'WCD_NO_FLOW'; return false; }
                if (!(i in x.res)) { x.Rs[i] = _solveAt(S, x.Mp, LADDER[i]); x.res[i] = _stable(x.Rs[i]); if (!x.res[i]) x.lastWhy = _why(x.Rs[i]); solves++; return true; }
                if (!x.res[i]) { x.cur = i + 1; continue; }
                if (!((i + 1) in x.res)) { x.Rs[i + 1] = _solveAt(S, x.Mp, LADDER[i + 1]); x.res[i + 1] = _stable(x.Rs[i + 1]); if (!x.res[i + 1]) x.lastWhy = _why(x.Rs[i + 1]); solves++; return true; }
                if (!x.res[i + 1]) { x.cur = i + 2; continue; }
                // floor found
                x.floor = LADDER[i]; x.R = x.Rs[i]; x.thp = LADDER[i]; x.Rs = null;
                if (x.floor > 0) x.p.notes.push(_w('WCD_EXIT_FLOOR', 'No stable operating point below ' + x.floor + ' psig at the exit (the marcher\'s kinetic term): the exit floor is ' + x.floor + ' psig.'));
                var e = _exit(x.R, x.Mp);
                x.exit = e;
                if (gas && _fin(e.mach) && e.mach > 1) { x.phase = 'sonic'; x.sLo = x.floor; x.sHi = null; x.sN = 0; return false; }
                if (!gas && _fin(e.mach) && e.mach > 1) x.p.notes.push(_w('WCD_SONIC_OIL', 'The gas velocity at the exit exceeds the gas speed of sound (Mach ' + Math.round(e.mach * 100) / 100 + '); the sonic rule is applied to gas wells only.'));
                x.phase = 'done'; return false;
            }
        }
        function sonicStep(x) {
            if (x.sN >= EXIT_MAX) { x.phase = 'done'; x.p.notes.push(_w('WCD_SONIC_CAP', 'The sonic exit search stopped after ' + EXIT_MAX + ' solves.')); return false; }
            var p;
            if (x.sHi == null) p = x.sLo === 0 ? 50 : x.sLo * 2;     // bracket: double until the exit is subsonic
            else { if (x.sHi - x.sLo < EXIT_TOL) { x.phase = 'done'; return false; } p = 0.5 * (x.sLo + x.sHi); }
            var R = _solveAt(S, x.Mp, p); solves++; x.sN++;
            var e = _stable(R) ? _exit(R, x.Mp) : null;
            if (e && _fin(e.mach) && e.mach <= 1) { x.sHi = p; x.R = R; x.thp = p; x.exit = e; x.exit.sonic = true; }
            else if (e) x.sLo = p;
            else if (x.sHi == null) { x.phase = 'done'; x.p.notes.push(_w('WCD_SONIC_LOST', 'No stable solve while raising the exit pressure for the sonic rule; the floor is kept.')); return false; }
            else x.sLo = p;   // treat a lost solve inside the bracket as still sonic (conservative: a higher exit pressure is not taken)
            if (x.sHi != null && x.sHi - x.sLo < EXIT_TOL) { x.phase = 'done'; x.exit.sonic = true; return false; }
            return true;
        }
        function finishPath(x) {
            var p = x.p;
            if (!x.R) { p.ok = false; return; }
            var R = x.R;
            p.ok = true; p.q = _qOf(R); p.pwf = R.op ? R.op.p : null; p.thp_psig = x.thp; p.floor = x.floor;
            if (x.exit) { x.exit.p_psig = x.thp; p.exit = x.exit; if (x.exit.sonic) p.notes.push(_w('WCD_SONIC', 'Sonic exit: the exit pressure is raised to ' + Math.round(x.thp * 10) / 10 + ' psig (v = c).')); }
            p.R = R;
            if (aof == null && R.I && _fin(R.I.aof)) aof = R.I.aof;
            (R.warnings || []).forEach(function (w) { if (w && w.code && w.sev === 'fail') p.notes.push(_w(w.code, w.msg)); });
        }
        // Monte Carlo state
        var mi = 0, mp = 0, climb = null, mc = onPaths.map(function () { return { qs: [], rows: [], failed: 0, floorUp: 0, exitCheck: 0 }; });
        function mcStep() {
            var x = st[mp], p = x.p, smp = samples[mi], acc = mc[mp];
            if (!p.ok) { acc.qs.push(0); acc.failed++; acc.rows.length < ROWS_MAX && acc.rows.push({ i: mi, inputs: smp, q: 0, failed: true, why: p.reason }); return _advance(); }
            if (!climb) {
                var Mi = _clone(x.Mp), err = _applySample(Mi, smp, x.Mp);
                if (err) { acc.qs.push(0); acc.failed++; acc.rows.length < ROWS_MAX && acc.rows.push({ i: mi, inputs: smp, q: 0, failed: true, why: err }); return _advance(); }
                var R = _solveAt(S, Mi, x.thp); solves++;
                if (_stable(R)) return _took(R, Mi, x.thp, false);
                climb = { Mi: Mi, k: 0, vals: LADDER.filter(function (t) { return t > x.thp; }).slice(0, CLIMB), why: _why(R) };
                if (!climb.vals.length) return _lost();
                return true;
            }
            var R2 = _solveAt(S, climb.Mi, climb.vals[climb.k]); solves++;
            if (_stable(R2)) { var Mc2 = climb.Mi, t2 = climb.vals[climb.k]; climb = null; return _took(R2, Mc2, t2, true); }
            climb.why = _why(R2); climb.k++;
            if (climb.k >= climb.vals.length) return _lost();
            return true;
            function _took(Rr, Mm, t, up) {
                var q = _qOf(Rr); acc.qs.push(q); if (up) acc.floorUp++;
                if (gas) { var e2 = _exit(Rr, Mm); if (_fin(e2.mach) && e2.mach > MACH_CHECK) acc.exitCheck++; }
                if (acc.rows.length < ROWS_MAX) acc.rows.push({ i: mi, inputs: smp, q: q, thp_psig: t, floorUp: up || undefined });
                return _advance();
            }
            function _lost() { var why = climb ? climb.why : 'no flow'; climb = null; acc.qs.push(0); acc.failed++; if (acc.rows.length < ROWS_MAX) acc.rows.push({ i: mi, inputs: smp, q: 0, failed: true, why: why }); return _advance(); }
        }
        function _advance() { done++; mp++; if (mp >= st.length) { mp = 0; mi++; } return true; }
        function _applySample(Mi, smp, Mbase) {
            var m;
            for (var k = 0; k < KEYS.length; k++) {
                var key = KEYS[k], v = smp[key]; if (v == null) continue;
                if (key === 'kmult') { var b = V.kh.base(Mbase); if (!_fin(b)) return 'k·h needs a Darcy inflow model'; m = V.kh.apply(Mi, _clamp(b * v, V.kh)); }
                else m = V[key].apply(Mi, _clamp(v, V[key]));
                if (m) return m;
            }
            return null;
        }
        var clampWarned = false;
        function _clamp(v, d) { if (v < d.lo || v > d.hi) { if (!clampWarned) { clampWarned = true; warnings.push(_w('WCD_CLAMPED', 'Some sampled values were outside the variable\'s valid range and were clamped to it.')); } return Math.min(d.hi, Math.max(d.lo, v)); } return v; }

        function step() {
            if (fin) return { done: true, progress: 1, label: 'done' };
            if (pre) { fin = true; out = pre; return { done: true, progress: 1, label: 'refused' }; }
            if (cancelled) { fin = true; out = _fail('CANCELLED', ['The worst-case discharge run was cancelled.']); return { done: true, progress: 1, label: 'cancelled' }; }
            // base phase: one path at a time
            while (bi < st.length) {
                var x = st[bi];
                if (x.phase === 'ladder') { if (ladderStep(x)) { done = Math.min(done + 1, total); return { done: false, progress: _prog(), label: 'base: ' + x.p.label }; } continue; }
                if (x.phase === 'sonic') { if (sonicStep(x)) { return { done: false, progress: _prog(), label: 'sonic exit: ' + x.p.label }; } continue; }
                finishPath(x); bi++;
                if (bi === st.length) done = onPaths.length * 3;
            }
            if (withMc && samples.length && mi < samples.length) { mcStep(); return { done: false, progress: _prog(), label: 'sample ' + Math.min(mi + 1, samples.length) + ' of ' + samples.length }; }
            fin = true; out = _result(); return { done: true, progress: 1, label: 'done' };
        }
        function _prog() { return total > 0 ? Math.max(0, Math.min(0.999, done / total)) : 0; }
        function _result() {
            if (aof == null && !pre) {   // the sandface AOF of the model's IPR (no wellbore) — the upper bound
                try { var Fb = G.WTS_wp_fluid && G.WTS_wp_fluid.build ? G.WTS_wp_fluid.build(M.fluid, { T_F: M.res.T_F }) : null, I = G.WTS_wp_ipr && G.WTS_wp_ipr.curve ? G.WTS_wp_ipr.curve(M.res, Fb) : null; if (I && _fin(I.aof)) aof = I.aof; } catch (e) { aof = null; }
            }
            var resPaths = paths.map(function (p) {
                var k = onPaths.indexOf(p), o = { key: p.key, label: p.label, on: p.on, w: p.w, ok: p.ok, reason: p.reason || null, code: p.code || null, notes: p.notes || [],
                    base: p.ok ? { q: p.q, pwf: p.pwf, thp_psig: p.thp_psig, floor: p.floor, exit: p.exit || null } : null, mc: null, rows: [] };
                if (!withMc && p.R) o.R = p.R;   // base() hands the solve back; the Job result keeps no solve objects
                if (k === -1 || !withMc) return o;
                var a = mc[k], qs;
                if (!samples.length) { qs = [p.ok ? p.q : 0]; a = { qs: qs, rows: [], failed: p.ok ? 0 : 1, floorUp: 0, exitCheck: 0 }; }
                qs = a.qs.slice().sort(function (x, y) { return x - y; });
                var sum = 0; qs.forEach(function (q) { sum += q; });
                var lo = qs.length ? qs[0] : null, hi = qs.length ? qs[qs.length - 1] : null, hist = [];
                if (qs.length) { var wbin = (hi - lo) / HIST_BINS || 1; for (var b = 0; b < HIST_BINS; b++) hist.push({ lo: lo + b * wbin, hi: lo + (b + 1) * wbin, n: 0 }); qs.forEach(function (q) { var j = Math.min(HIST_BINS - 1, Math.floor((q - lo) / wbin)); hist[j].n++; }); }
                o.mc = { n: qs.length, failed: a.failed, floorUp: a.floorUp, exitCheck: a.exitCheck, P90: _pct(qs, 0.1), P50: _pct(qs, 0.5), P10: _pct(qs, 0.9), mean: qs.length ? sum / qs.length : null, min: lo, max: hi, hist: hist };
                if (a.floorUp) o.notes.push(_w('WCD_FLOOR_UP', a.floorUp + ' sample(s) had no stable root at the base exit pressure and were solved one to three ladder values higher.'));
                o.rows = a.rows;
                return o;
            });
            var wt = withMc ? weighted(resPaths) : null, maxP10 = null;
            resPaths.forEach(function (p) { if (p.on && p.mc && _fin(p.mc.P10) && (maxP10 == null || p.mc.P10 > maxP10.q)) maxP10 = { q: p.mc.P10, key: p.key }; });
            if (wt && !wt.ok) warnings.push(_w(wt.code, wt.errors[0]));
            var okAny = resPaths.some(function (p) { return p.on && p.ok; });
            return { ok: okAny, code: okAny ? null : 'WCD_NO_FLOW', errors: okAny ? [] : ['No path flows: ' + resPaths.filter(function (p) { return p.on; }).map(function (p) { return p.label + ' — ' + (p.reason || 'no flow'); }).join('; ')],
                     warnings: warnings, seed: sp.seed, n: withMc ? (samples.length || 1) : 0, spec: sp, paths: resPaths, weighted: wt && wt.ok ? { q: wt.q, basis: 'mean' } : null,
                     weightSum: wt ? wt.sum : null, maxP10: maxP10, aof: aof, rateUnit: rateUnit, solves: solves, verified: false, label: LABEL, screening: SCREENING, ms: Math.round(_now() - t0) };
        }
        return {
            step: step,
            done: function () { return fin; },
            progress: function () { return fin ? 1 : _prog(); },
            result: function () { return out || (fin ? null : null); },
            cancel: function () { cancelled = true; },
            _runAll: function () { var s2, k = 0; do { s2 = step(); k++; } while (!s2.done && k < 1e6); return out; }
        };
    }
    function base(M, s) {
        var r = _runner(M, s, false)._runAll();
        if (!r || r.code === 'CANCELLED') return r;
        if (r.errors && r.errors.length && !r.paths) return r;
        return { ok: r.ok, code: r.code, errors: r.errors, warnings: r.warnings, aof: r.aof, rateUnit: r.rateUnit, solves: r.solves, verified: false, label: LABEL,
                 paths: r.paths.filter(function (p) { return p.on; }).map(function (p) { return { key: p.key, label: p.label, on: true, w: p.w, ok: p.ok, reason: p.reason, code: p.code, notes: p.notes,
                     q: p.base ? p.base.q : null, pwf: p.base ? p.base.pwf : null, thp_psig: p.base ? p.base.thp_psig : null, floor: p.base ? p.base.floor : null, exit: p.base ? p.base.exit : null, R: p.R || null }; }) };
    }
    function job(M, s) { var r = _runner(M, s, true); delete r._runAll; return r; }

    var METHODS = [
        { key: 'wcd.paths', module: 'wellperf', title: 'Worst-case discharge paths: choke and flowline removed, exit floor ladder from 0 psig, open-hole pseudo-string, restrictions dropped', status: 'assumption', kind: 'assumption',
          source: 'engineering assumptions on the shipped nodal solve (WTS_wp_system); the lift and inflow correlations keep their own status', test: 'wcd-engine.test.js WCD-W*', usedBy: ['wellperf'], isDefault: false,
          note: 'provisional — exit floor W0-C3; open-hole pseudo-string od = hole size + 0.01 in, roughness 0.06 in ASSUMED; engineering screening — not a regulatory submission' },
        { key: 'wcd.sonicExit', module: 'wellperf', title: 'Worst-case discharge sonic exit: exit velocity against the gas speed of sound (gas and condensate wells)', status: 'provisional', kind: 'method',
          source: 'speed of sound from WTS_gaspvt_state; exit velocity from the traverse top row (or q·Bg/A)', test: 'wcd-engine.test.js WCD-EXIT-1 (regression only)', usedBy: ['wellperf'], isDefault: false },
        { key: 'wcd.mc', module: 'wellperf', title: 'Worst-case discharge Monte Carlo: inverse-CDF / Box-Muller sampling on PRiSM_rng, percentiles by the 35-rta-dca rule (P90 low)', status: 'assumption', kind: 'assumption',
          source: 'arithmetic (inputs independent; failed samples count 0)', test: 'wcd-engine.test.js WCD-MC-1…3, WCD-PCT', usedBy: ['wellperf'], isDefault: false },
        { key: 'wcd.weighted', module: 'wellperf', title: 'Worst-case discharge probability-weighted rate (weights entered by the user, on the path means)', status: 'assumption', kind: 'assumption',
          source: 'arithmetic; the weights are the user\'s judgement', test: 'wcd-engine.test.js WCD-WT-1', usedBy: ['wellperf'], isDefault: false }
    ];
    var api = { VERSION: '1.0.0', LABEL: LABEL, SCREENING: SCREENING, LADDER: LADDER.slice(), CLIMB: CLIMB, PATHS: PATHS.slice(), KEYS: KEYS.slice(), DISTS: DISTS.slice(), METHODS: METHODS,
                model: model, base: base, job: job, sample: function (s, n, seed) { return sample(s, n, seed); }, pct: _pct, weighted: weighted, spec: spec };
    G.WTS_wp_wcd = api;
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf(NAME); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
    G.WTS_methods = G.WTS_methods || { queue: [] };
    var reg = G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); };
    METHODS.forEach(function (e) { reg(e); });
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, C = G.WTS_wp_wcd, bad = [];
    if (!C || typeof C.pct !== 'function') return;
    if (C.pct([1, 2, 3, 4, 5], 0.1) !== 1.4) bad.push('pct');
    var x = C.sample({ unc: [{ key: 'pr', dist: 'tri', lo: 4800, mode: 5200, hi: 5600 }] }, 3, 1);
    if (x.length !== 3 || !(x[0].pr >= 4800 && x[0].pr <= 5600) || x[0].gor !== null) bad.push('sample');
    if (!C.weighted([{ on: true, w: 0.5, mc: { mean: 10 } }, { on: true, w: 0.5, mc: { mean: 20 } }]).ok) bad.push('weighted');
    if (bad.length && typeof console !== 'undefined') console.error('[wp-wcd self-test] ' + bad.join(', '));
})();
