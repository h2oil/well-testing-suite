// =============================================================================
// WTS — 49-calc-testcost.js  (Round 9; data module: no page in window.WTS_calcRegistry, no sidebar row, no route)
// -----------------------------------------------------------------------------
// Release 5.5, lane 5.5/L1 — TEST PROGRAMME TIME & COST engine (docs/V5X-PLAN.md §5.5-3 C55-1, §5.5-4, §5.5-5; frozen fixture
// tests/_v5x-55-shapes.js VERSION v5x-55-2; the Wave-0 corrections of §5.5-12 win over the plan text — W0-C1 = the actuals rule below).
//
// Pure: no DOM, no storage, no timers, no polling, no function wrapping. Hours and the user's own money unit inside (the currency is a label).
//
//   WTS_testcost = { VERSION, LABEL, METHODS, KINDS,
//     estimate(prog, opts?) → EST        opts {keepSamples, asOf_h, actuals: ACT, allowSmallN (tests only)}
//     compare(progs[], opts?) → CMP      ≤ 4 programmes, paired on progs[0].sim (seed, n, corr) and the shared M (max step count)
//     fromPlan(plan, ruleSet?) → {ok, errors, warnings, steps[], governing[]}     (PRiSM_design.plan() PLAN → steps, R-TC-PLAN)
//     actualsFrom(periods, prog, asOf_h?) → ACT                                  (WTS_testlog.periods() list → step states, W0-C1)
//     rules(id?) → RULESET | [RULESET]   built-in 'example-1' (durations and resource names only — no money, OD55-2)
//     tri(lo, ml, hi, u), triCdf(lo, ml, hi, x), pct(sortedAsc, p) (= window.PRiSM_percentile at call time; null when absent) }
//   window.WTS_testcost_compute(input) = estimate(input.prog, {keepSamples, asOf_h} of input.opts) — the thin wrapper for the calculation API.
//
// FROZEN RULES (each pinned by a fixture case; tests/testcost-engine.test.js, tests/testcost-plan.test.js)
//   R-TC-COST  c_j = Σ_{r active on j} rate_day_r / 24 + perHour_j (a resource is active on every step from `from` to `to` inclusive);
//              F = Σ_r (mob_r + demob_r) + Σ_j fixed_j; C = F + Σ_j c_j · d_j; T = Σ_j d_j. Steps are sequential (no overlap modelled).
//   R-TC-TRI   triangle inverse CDF Q(u) = lo + √(u(hi−lo)(ml−lo)) for u < (ml−lo)/(hi−lo), else hi − √((1−u)(hi−lo)(hi−ml)); lo = hi → lo.
//   R-TC-DRAW  rng = PRiSM_rng(seed); per sample M draws u_0 … u_{M−1} in index order, step j uses u_j (M = the step count, or the largest
//              step count inside compare); draws are taken also for degenerate and done steps; corr 'full' = one u per sample for every step.
//              No PRiSM_rng / PRiSM_percentile → warning NO_RNG, p / sd / eac percentiles null, ml and mean still exact.
//   R-TC-PCT   type-7 sample quantile through PRiSM_percentile (05-regression _percentile); time and cost percentiles taken independently.
//   R-TC-PAIR  compare runs every concept on progs[0].sim and the shared M; unequal step counts (or kinds) → warning STEPS_DIFFER.
//   R-TC-PLAN  one step per PLAN period (ml = dur_h); governing objective = the period's met objective with the largest P50_h; lo = dur·P10/P50,
//              hi = dur·P90/P50 (last-period ratios reused for every period); no objective → 0.9 / 1.3 × dur (spreadNoObjective);
//              rig-up / clean-up before, sampling / rig-down after, from the rule set; PLAN.ok false or no period → NO_PLAN.
//   R-TC-ACT   (W0-C1) period i is done when the next period of the list has started by asOf_h (d = t0_next − t0_i); the not-done period with
//              t0 ≤ asOf_h is open (e = asOf_h − t0) and samples Q(F(e) + u(1 − F(e))) (e ≥ hi → d = e, warning OVERRUN); t0 > asOf_h → future;
//              t1 is never an end; asOf_h defaults to the last reading's time; a typed actual_h wins. Cost to date = Σ mob of resources whose
//              first step has started + Σ fixed of started steps + Σ_done c·d + c_open·e (demob only at the end); eac = the full cost with the
//              actuals applied (ml / mean analytic, P10 / P50 / P90 sampled).
//   σ (sd)     the exact value: Σ c_j² var_j for independent durations; for corr 'full' the comonotonic sum's variance by a 4,096-point midpoint
//              quadrature over u (sampling would miss the analytic pins; recorded in §5.5-12). Null when NO_RNG, as the frozen rule says.
//
// Validation (nothing throws on user data): errors / warnings are {code, msg}; codes BAD_DUR, BAD_RATE, BAD_RANGE, TOO_MANY, N_SMALL, NO_PLAN,
// NO_RNG, OVERRUN, STEPS_DIFFER, PLAN_NO_P50 (frozen) and the additive NO_STEPS (no step / no concept) and BAD_ID (a step / resource id that is
// not /^s\d{1,3}$/ / /^r\d{1,3}$/ or is used twice).
// Every method is an assumption or a definition (D17: no published worked example; nothing here is a default anywhere else).
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var VERSION = '1.0.0';
    var LABEL = 'estimate from your rates and durations — not a quotation';
    var KINDS = ['rigup', 'cleanup', 'flow', 'shutin', 'sampling', 'rigdown', 'standby', 'other'];
    var RKINDS = ['equipment', 'crew', 'service', 'other'];
    var LIM = { steps: 40, resources: 30, concepts: 4, nMin: 100, nMax: 20000, nDef: 4000, durMax: 2000 };
    var METHOD_KEYS = ['testcost.costModel', 'testcost.triangular', 'testcost.independence'];
    var RULES = [{
        id: 'example-1', name: 'Example rule set (durations only)', label: 'example — replace with your own',
        kinds: { rigup: { lo: 10, ml: 12, hi: 18 }, cleanup: { lo: 6, ml: 8, hi: 14 }, sampling: { lo: 2, ml: 3, hi: 5 },
                 rigdown: { lo: 8, ml: 10, hi: 14 }, standby: { lo: 0, ml: 4, hi: 12 } },
        spreadNoObjective: { lo: 0.9, hi: 1.3 },
        resources: [{ name: 'well-test package', kind: 'equipment' }, { name: 'crew', kind: 'crew' },
                    { name: 'downhole gauge service', kind: 'service' }, { name: 'sampling service', kind: 'service' }]
    }];
    var KIND_LABEL = { rigup: 'Rig-up', cleanup: 'Clean-up', flow: 'Flow', shutin: 'Shut-in', sampling: 'Sampling', rigdown: 'Rig-down', standby: 'Standby', other: 'Other' };

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _s(v, n) { v = v == null ? '' : String(v); return n && v.length > n ? v.slice(0, n) : v; }
    function _clone(o) { return JSON.parse(JSON.stringify(o)); }
    function _msg(code, msg) { return { code: code, msg: msg }; }
    function _fail(errors, warnings) { return { ok: false, code: errors[0] ? errors[0].code : 'ERROR', errors: errors, warnings: warnings || [], v: 1, label: LABEL }; }

    // ── R-TC-TRI ─────────────────────────────────────────────────────────
    function tri(lo, ml, hi, u) {
        if (!(hi > lo)) return lo;
        var fc = (ml - lo) / (hi - lo);
        return u < fc ? lo + Math.sqrt(u * (hi - lo) * (ml - lo)) : hi - Math.sqrt((1 - u) * (hi - lo) * (hi - ml));
    }
    function triCdf(lo, ml, hi, x) {
        if (!(hi > lo)) return x < lo ? 0 : 1;
        if (x <= lo) return 0;
        if (x >= hi) return 1;
        return x <= ml ? (x - lo) * (x - lo) / ((hi - lo) * (ml - lo)) : 1 - (hi - x) * (hi - x) / ((hi - lo) * (hi - ml));
    }
    function triMean(d) { return (d.lo + d.ml + d.hi) / 3; }
    function triVar(d) { return (d.lo * d.lo + d.ml * d.ml + d.hi * d.hi - d.lo * d.ml - d.lo * d.hi - d.ml * d.hi) / 18; }
    // E[d | d ≥ e] of the triangle (the open step's analytic mean); e ≤ lo → the mean, e ≥ hi → e
    function triMeanAbove(d, e) {
        var lo = d.lo, ml = d.ml, hi = d.hi;
        if (!(e > lo)) return triMean(d);
        if (e >= hi) return e;
        var S = hi - lo, I = 0;
        if (e < ml) I += 2 / (S * (ml - lo)) * ((ml * ml * ml - e * e * e) / 3 - lo * (ml * ml - e * e) / 2);
        var a = Math.max(e, ml);
        if (hi > ml) I += 2 / (S * (hi - ml)) * (hi * (hi * hi - a * a) / 2 - (hi * hi * hi - a * a * a) / 3);
        return I / (1 - triCdf(lo, ml, hi, e));
    }
    function pct(sorted, p) { return typeof G.PRiSM_percentile === 'function' ? G.PRiSM_percentile(sorted, p) : null; }
    function _rngOk() { return typeof G.PRiSM_rng === 'function' && typeof G.PRiSM_percentile === 'function'; }

    // ── validation and the rates of R-TC-COST ────────────────────────────
    function _check(prog, opts) {
        var E = [], W = [];
        opts = opts || {};
        if (!prog || typeof prog !== 'object') return { errors: [_msg('NO_STEPS', 'no programme')], warnings: W };
        var steps = Array.isArray(prog.steps) ? prog.steps : [], res = Array.isArray(prog.resources) ? prog.resources : [];
        if (!steps.length) E.push(_msg('NO_STEPS', 'the programme has no step'));
        if (steps.length > LIM.steps) E.push(_msg('TOO_MANY', 'at most ' + LIM.steps + ' steps'));
        if (res.length > LIM.resources) E.push(_msg('TOO_MANY', 'at most ' + LIM.resources + ' resources'));
        if (E.length) return { errors: E, warnings: W };
        var idx = {}, S = [], R = [];
        steps.forEach(function (s, j) {
            s = s || {};
            var id = _s(s.id), lab = _s(s.label, 60) || (KIND_LABEL[s.kind] || 'Step') + ' ' + (j + 1);
            if (!/^s\d{1,3}$/.test(id) || idx[id] !== undefined) E.push(_msg('BAD_ID', 'step ' + (j + 1) + ': id "' + _s(id, 12) + '" is not s1 … s999 or is used twice'));
            else idx[id] = j;
            var d = s.dur || {}, lo = d.lo, ml = d.ml, hi = d.hi;
            if (!_fin(lo) || !_fin(ml) || !_fin(hi) || lo < 0 || lo > ml || ml > hi || hi > LIM.durMax)
                E.push(_msg('BAD_DUR', lab + ': durations need 0 ≤ low ≤ most likely ≤ high ≤ ' + LIM.durMax + ' h'));
            var ph = s.perHour == null ? 0 : s.perHour, fx = s.fixed == null ? 0 : s.fixed;
            if (!_fin(ph) || ph < 0 || !_fin(fx) || fx < 0) E.push(_msg('BAD_RATE', lab + ': cost per hour and fixed cost must be zero or more'));
            var act = s.actual_h == null ? null : s.actual_h;
            if (act !== null && (!_fin(act) || act < 0 || act > LIM.durMax)) E.push(_msg('BAD_DUR', lab + ': the actual duration must be 0 … ' + LIM.durMax + ' h'));
            S.push({ id: id, kind: KINDS.indexOf(s.kind) !== -1 ? s.kind : 'other', label: lab, dur: { lo: lo, ml: ml, hi: hi }, src: s.src || 'user',
                     periodId: s.periodId == null ? null : _s(s.periodId, 12), actual_h: act, perHour: ph, fixed: fx });
        });
        var rid = {};
        res.forEach(function (r, i) {
            r = r || {};
            var id = _s(r.id), nm = _s(r.name, 60) || 'resource ' + (i + 1);
            if (!/^r\d{1,3}$/.test(id) || rid[id]) E.push(_msg('BAD_ID', 'resource ' + (i + 1) + ': id "' + _s(id, 12) + '" is not r1 … r999 or is used twice'));
            rid[id] = 1;
            var rd = r.rate_day == null ? 0 : r.rate_day, mob = r.mob == null ? 0 : r.mob, dm = r.demob == null ? 0 : r.demob;
            if (!_fin(rd) || rd < 0 || !_fin(mob) || mob < 0 || !_fin(dm) || dm < 0) E.push(_msg('BAD_RATE', nm + ': day rate, mobilisation and demobilisation must be zero or more'));
            var f = idx[_s(r.from)], t = idx[_s(r.to)];
            if (f === undefined || t === undefined || f > t) E.push(_msg('BAD_RANGE', nm + ': "from" / "to" must name steps of the programme, "from" not after "to"'));
            R.push({ id: id, name: nm, kind: RKINDS.indexOf(r.kind) !== -1 ? r.kind : 'other', rate_day: rd, from: _s(r.from), to: _s(r.to), f: f, t: t, mob: mob, demob: dm });
        });
        if (E.length) return { errors: E, warnings: W };
        var c = S.map(function (s) { return s.perHour; }), Fm = 0, Fd = 0, Fs = 0;
        R.forEach(function (r) { for (var j = r.f; j <= r.t; j++) c[j] += r.rate_day / 24; Fm += r.mob; Fd += r.demob; });
        S.forEach(function (s) { Fs += s.fixed; });
        // simulation settings
        var sim = (prog.sim && typeof prog.sim === 'object') ? prog.sim : {};
        var n = _fin(sim.n) ? Math.floor(sim.n) : LIM.nDef;
        if (n < LIM.nMin) {
            if (opts.allowSmallN && n >= 1) { /* tests only */ }
            else { W.push(_msg('N_SMALL', 'samples raised from ' + n + ' to ' + LIM.nMin)); n = LIM.nMin; }
        }
        if (n > LIM.nMax) { W.push(_msg('TOO_MANY', 'samples cut from ' + n + ' to ' + LIM.nMax)); n = LIM.nMax; }
        var seed = _fin(sim.seed) ? Math.floor(sim.seed) : 1;
        return { errors: E, warnings: W, steps: S, resources: R, c: c, F: Fm + Fd + Fs, Fmob: Fm, Fdemob: Fd, Fsteps: Fs, idx: idx,
                 sim: { n: n, seed: seed, corr: sim.corr === 'full' ? 'full' : 'independent' }, name: _s(prog.name, 40), currency: _s(prog.currency, 8) };
    }

    // ── actuals (W0-C1) ──────────────────────────────────────────────────
    function actualsFrom(periods, prog, asOf_h) {
        var P = Array.isArray(periods) ? periods.filter(function (p) { return p && _fin(p.t0); }) : [];
        var asOf = _fin(asOf_h) ? asOf_h : null;
        if (asOf === null) P.forEach(function (p) { var t = _fin(p.t1) ? p.t1 : p.t0; if (asOf === null || t > asOf) asOf = t; });
        var byId = {};
        P.forEach(function (p, i) {
            var nx = P[i + 1];
            byId[String(p.id)] = (asOf !== null && nx && nx.t0 <= asOf) ? { state: 'done', actual_h: nx.t0 - p.t0 }
                : (asOf !== null && p.t0 <= asOf ? { state: 'open', elapsed_h: asOf - p.t0 } : { state: 'future' });
        });
        var out = { steps: {}, asOf_h: asOf };
        ((prog && Array.isArray(prog.steps)) ? prog.steps : []).forEach(function (s) {
            if (!s || !s.id) return;
            if (_fin(s.actual_h)) out.steps[s.id] = { state: 'done', actual_h: s.actual_h };
            else if (s.periodId != null && byId[String(s.periodId)]) out.steps[s.id] = _clone(byId[String(s.periodId)]);
            else out.steps[s.id] = { state: 'future' };
        });
        return out;
    }
    function _actFor(V, opts) {
        var A = opts && opts.actuals && typeof opts.actuals === 'object' && opts.actuals.steps ? opts.actuals : null;
        var typed = V.steps.some(function (s) { return _fin(s.actual_h); });
        if (!A && !typed) return null;
        var st = {}, any = false;
        V.steps.forEach(function (s) {
            var a = A && A.steps[s.id];
            if (_fin(s.actual_h)) a = { state: 'done', actual_h: s.actual_h };
            if (a && a.state === 'done' && _fin(a.actual_h)) { st[s.id] = { state: 'done', actual_h: a.actual_h }; any = true; }
            else if (a && a.state === 'open' && _fin(a.elapsed_h)) { st[s.id] = { state: 'open', elapsed_h: Math.max(0, a.elapsed_h) }; any = true; }
            else st[s.id] = { state: 'future' };
        });
        if (!any) return null;
        var asOf = A && _fin(A.asOf_h) ? A.asOf_h : (opts && _fin(opts.asOf_h) ? opts.asOf_h : null);
        return { steps: st, asOf_h: asOf };
    }

    // ── sampling (R-TC-DRAW / R-TC-PAIR / R-TC-ACT) ──────────────────────
    function _simulate(V, sim, M, act) {
        var n = sim.n, m = V.steps.length, rng = G.PRiSM_rng(sim.seed), full = sim.corr === 'full';
        var T = new Float64Array(n), C = new Float64Array(n), TA = act ? new Float64Array(n) : null, CA = act ? new Float64Array(n) : null;
        var u = new Float64Array(M), lo = [], ml = [], hi = [], c = V.c, ast = [], Fe = [];
        V.steps.forEach(function (s, j) {
            lo[j] = s.dur.lo; ml[j] = s.dur.ml; hi[j] = s.dur.hi;
            var a = act ? act.steps[s.id] : null;
            ast[j] = a || { state: 'future' };
            Fe[j] = a && a.state === 'open' ? triCdf(lo[j], ml[j], hi[j], a.elapsed_h) : 0;
        });
        for (var i = 0; i < n; i++) {
            if (full) { var v = rng(); for (var k = 0; k < M; k++) u[k] = v; }
            else for (var k2 = 0; k2 < M; k2++) u[k2] = rng();
            var t = 0, cc = V.F, ta = 0, ca = V.F;
            for (var j = 0; j < m; j++) {
                var d = tri(lo[j], ml[j], hi[j], u[j]);
                t += d; cc += c[j] * d;
                if (act) {
                    var a2 = ast[j], da;
                    if (a2.state === 'done') da = a2.actual_h;
                    else if (a2.state === 'open') da = a2.elapsed_h >= hi[j] ? a2.elapsed_h : tri(lo[j], ml[j], hi[j], Fe[j] + u[j] * (1 - Fe[j]));
                    else da = d;
                    ta += da; ca += c[j] * da;
                }
            }
            T[i] = t; C[i] = cc;
            if (act) { TA[i] = ta; CA[i] = ca; }
        }
        return { T: T, C: C, TA: TA, CA: CA };
    }
    function _p3(arr) {
        var s = Float64Array.from(arr).sort();
        return { P10: pct(s, 0.1), P50: pct(s, 0.5), P90: pct(s, 0.9) };
    }
    function _sd(V, corr) {
        if (corr !== 'full') {
            var vt = 0, vc = 0;
            V.steps.forEach(function (s, j) { var v = triVar(s.dur); vt += v; vc += V.c[j] * V.c[j] * v; });
            return { time_h: Math.sqrt(vt), cost: Math.sqrt(vc) };
        }
        // comonotonic sum: Var = ∫0..1 (X(u) − E X)² du, 4,096-point midpoint rule
        var N = 4096, mt = 0, mc = 0, st = 0, sc = 0, xt = [], xc = [];
        for (var i = 0; i < N; i++) {
            var u = (i + 0.5) / N, t = 0, c = 0;
            for (var j = 0; j < V.steps.length; j++) { var d = tri(V.steps[j].dur.lo, V.steps[j].dur.ml, V.steps[j].dur.hi, u); t += d; c += V.c[j] * d; }
            xt.push(t); xc.push(c); mt += t; mc += c;
        }
        mt /= N; mc /= N;
        for (var k = 0; k < N; k++) { st += (xt[k] - mt) * (xt[k] - mt); sc += (xc[k] - mc) * (xc[k] - mc); }
        return { time_h: Math.sqrt(st / N), cost: Math.sqrt(sc / N) };
    }
    function _mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return s / a.length; }

    function _core(V, opts, M) {
        opts = opts || {};
        var W = V.warnings.slice(), rngOk = _rngOk();
        if (!rngOk) W.push(_msg('NO_RNG', 'the seeded generator or the shared percentile is not loaded: P10 / P50 / P90 and σ are not available'));
        var act = _actFor(V, opts);
        var mlT = 0, mlC = V.F, mnT = 0, mnC = V.F;
        var byStep = V.steps.map(function (s, j) {
            var mean = triMean(s.dur);
            mlT += s.dur.ml; mlC += V.c[j] * s.dur.ml; mnT += mean; mnC += V.c[j] * mean;
            return { id: s.id, label: s.label, kind: s.kind, dur_ml: s.dur.ml, rate_h: V.c[j], cost_ml: s.fixed + V.c[j] * s.dur.ml, cost_mean: s.fixed + V.c[j] * mean, share_mean: 0 };
        });
        byStep.forEach(function (b) { b.share_mean = mnC > 0 ? b.cost_mean / mnC : 0; });
        var byResource = V.resources.map(function (r) {
            var h = 0; for (var j = r.f; j <= r.t; j++) h += V.steps[j].dur.ml;
            return { id: r.id, name: r.name, days_ml: h / 24, cost_ml: r.rate_day * h / 24, mob: r.mob, demob: r.demob };
        });
        var out = { ok: true, errors: [], warnings: W, v: 1, name: V.name, currency: V.currency, n: V.sim.n, seed: V.sim.seed, corr: V.sim.corr,
            ml: { time_h: mlT, cost: mlC }, mean: { time_h: mnT, cost: mnC }, sd: null, p: null,
            byStep: byStep, byResource: byResource, fixed: { mob: V.Fmob, demob: V.Fdemob, steps: V.Fsteps }, toDate: null, eac: null,
            methods: METHOD_KEYS.slice(), label: LABEL };
        // actuals: cost to date and the analytic eac
        if (act) {
            var started = V.steps.map(function (s) { var a = act.steps[s.id]; return a.state === 'done' || a.state === 'open'; });
            var td = 0, el = 0, eml = V.F, emn = V.F, etml = 0, etmn = 0;
            V.resources.forEach(function (r) { if (started[r.f]) td += r.mob; });
            V.steps.forEach(function (s, j) {
                var a = act.steps[s.id], c = V.c[j], dml, dmn;
                if (started[j]) td += s.fixed;
                if (a.state === 'done') { td += c * a.actual_h; el += a.actual_h; dml = dmn = a.actual_h; }
                else if (a.state === 'open') {
                    td += c * a.elapsed_h; el += a.elapsed_h;
                    if (a.elapsed_h >= s.dur.hi) { W.push(_msg('OVERRUN', s.label + ': ' + a.elapsed_h + ' h elapsed, beyond the high duration ' + s.dur.hi + ' h')); dml = dmn = a.elapsed_h; }
                    else { dml = Math.max(s.dur.ml, a.elapsed_h); dmn = triMeanAbove(s.dur, a.elapsed_h); }
                } else { dml = s.dur.ml; dmn = triMean(s.dur); }
                eml += c * dml; emn += c * dmn; etml += dml; etmn += dmn;
            });
            out.toDate = { asOf_h: act.asOf_h, elapsed_h: el, cost: td };
            out.eac = { ml: eml, mean: emn, P10: null, P50: null, P90: null, time_h: { ml: etml, mean: etmn, P10: null, P50: null, P90: null } };
        }
        if (rngOk) {
            var S = _simulate(V, V.sim, M, act);
            var pt = _p3(S.T), pc = _p3(S.C);
            out.p = { P10: { time_h: pt.P10, cost: pc.P10 }, P50: { time_h: pt.P50, cost: pc.P50 }, P90: { time_h: pt.P90, cost: pc.P90 } };
            out.sd = _sd(V, V.sim.corr);
            if (act) {
                var ac = _p3(S.CA), at = _p3(S.TA);
                out.eac.P10 = ac.P10; out.eac.P50 = ac.P50; out.eac.P90 = ac.P90;
                out.eac.time_h.P10 = at.P10; out.eac.time_h.P50 = at.P50; out.eac.time_h.P90 = at.P90;
            }
            out._C = S.C; out._T = S.T;
            if (opts.keepSamples) out.samples = { time_h: S.T, cost: S.C };
        }
        return out;
    }
    function _strip(o) { delete o._C; delete o._T; return o; }

    function estimate(prog, opts) {
        var V = _check(prog, opts);
        if (V.errors.length) return _fail(V.errors, V.warnings);
        return _strip(_core(V, opts, V.steps.length));
    }

    function compare(progs, opts) {
        opts = opts || {};
        if (!Array.isArray(progs) || !progs.length) return _fail([_msg('NO_STEPS', 'no concept to compare')]);
        if (progs.length > LIM.concepts) return _fail([_msg('TOO_MANY', 'at most ' + LIM.concepts + ' concepts')]);
        var sim0 = (progs[0] && progs[0].sim) || {}, Vs = [], E = [];
        progs.forEach(function (p, i) {
            var q = p && typeof p === 'object' ? Object.assign({}, p, { sim: sim0 }) : p;
            var V = _check(q, opts);
            V.errors.forEach(function (e) { E.push(_msg(e.code, 'concept ' + (i + 1) + ': ' + e.msg)); });
            Vs.push(V);
        });
        if (E.length) return _fail(E);
        var M = Vs.reduce(function (a, V) { return Math.max(a, V.steps.length); }, 0), W = Vs[0].warnings.slice();
        var sig = function (V) { return V.steps.map(function (s) { return s.kind; }).join(','); };
        if (Vs.some(function (V) { return sig(V) !== sig(Vs[0]); }))
            W.push(_msg('STEPS_DIFFER', 'the concepts have different steps: step j of one concept is paired with step j of the other, whatever their kinds'));
        var ests = Vs.map(function (V) { return _core(V, {}, M); });
        if (ests[0].warnings.some(function (w) { return w.code === 'NO_RNG'; })) W.push(ests[0].warnings.filter(function (w) { return w.code === 'NO_RNG'; })[0]);
        var rows = ests.map(function (e, i) {
            return { name: Vs[i].name || 'Concept ' + (i + 1), ml: e.ml.cost, mean: e.mean.cost, P10: e.p ? e.p.P10.cost : null, P50: e.p ? e.p.P50.cost : null,
                     P90: e.p ? e.p.P90.cost : null, time_P50: e.p ? e.p.P50.time_h : null, rank: 0, dP50: null };
        });
        var key = function (r) { return r.P50 != null ? r.P50 : r.mean; };
        rows.map(function (r, i) { return i; }).sort(function (a, b) { return key(rows[a]) - key(rows[b]) || a - b; }).forEach(function (i, k) { rows[i].rank = k + 1; });
        rows.forEach(function (r) { r.dP50 = (r.P50 != null && rows[0].P50 != null) ? r.P50 - rows[0].P50 : null; });
        var n = Vs[0].sim.n, pc = null;
        if (ests[0]._C) {
            pc = ests.map(function (ei, i) {
                return ests.map(function (ej, j) {
                    if (i === j) return null;
                    var k = 0; for (var s = 0; s < n; s++) if (ej._C[s] < ei._C[s]) k++;
                    return k / n;
                });
            });
        }
        return { ok: true, errors: [], warnings: W, rows: rows, pCheaper: pc, n: n, seed: Vs[0].sim.seed, corr: Vs[0].sim.corr, M: M, label: LABEL };
    }

    // ── R-TC-PLAN ────────────────────────────────────────────────────────
    function rules(id) {
        if (id == null) return _clone(RULES);
        var r = RULES.filter(function (x) { return x.id === id; })[0];
        return r ? _clone(r) : null;
    }
    function _ruleDur(rs, kind) {
        var d = rs && rs.kinds && rs.kinds[kind];
        return d && _fin(d.lo) && _fin(d.ml) && _fin(d.hi) && d.lo >= 0 && d.lo <= d.ml && d.ml <= d.hi && d.hi <= LIM.durMax ? { lo: d.lo, ml: d.ml, hi: d.hi } : null;
    }
    function fromPlan(plan, ruleSet) {
        var E = [], W = [];
        var rs = (ruleSet && typeof ruleSet === 'object' && ruleSet.kinds) ? ruleSet : rules('example-1');
        if (!plan || plan.ok === false || !Array.isArray(plan.periods) || !plan.periods.length) return { ok: false, code: 'NO_PLAN', errors: [_msg('NO_PLAN', 'no test design plan: run the plan in PRiSM → Tools → Test programme first')], warnings: W, steps: [], governing: [] };
        var obj = {}, warned = {};
        (Array.isArray(plan.objectives) ? plan.objectives : []).forEach(function (o) {
            if (!o || o.met !== true) return;
            if (!_fin(o.P50_h) || o.P50_h <= 0) { if (!warned[o.kind]) { warned[o.kind] = 1; W.push(_msg('PLAN_NO_P50', 'objective ' + _s(o.kind, 20) + ' has no P50 time; skipped')); } return; }
            obj[o.kind] = o;
        });
        var sp = rs.spreadNoObjective && _fin(rs.spreadNoObjective.lo) && _fin(rs.spreadNoObjective.hi) ? rs.spreadNoObjective : { lo: 0.9, hi: 1.3 };
        var steps = [], governing = [], nFlow = 0, nShut = 0;
        var add = function (kind, dur, src, label) { steps.push({ id: 's' + (steps.length + 1), kind: kind, label: label, dur: dur, src: src, periodId: null, actual_h: null, perHour: 0, fixed: 0 }); };
        ['rigup', 'cleanup'].forEach(function (k) { var d = _ruleDur(rs, k); if (d) add(k, d, 'rule', KIND_LABEL[k]); });
        var nPer = 0;
        plan.periods.forEach(function (p, i) {
            if (!p || !_fin(p.dur_h) || p.dur_h <= 0) { W.push(_msg('PLAN_NO_P50', 'plan period ' + (i + 1) + ' has no duration; skipped')); return; }
            var kind = p.kind === 'shutin' ? 'shutin' : 'flow', dur = Math.min(p.dur_h, LIM.durMax), g = null;
            (Array.isArray(p.objectivesMet) ? p.objectivesMet : []).forEach(function (k) { var o = obj[k]; if (o && (!g || o.P50_h > g.P50_h)) g = o; });
            var lo, hi;
            if (g) {
                lo = _fin(g.P10_h) ? dur * g.P10_h / g.P50_h : dur * sp.lo;
                hi = _fin(g.P90_h) ? dur * g.P90_h / g.P50_h : dur * sp.hi;
            } else { lo = sp.lo * dur; hi = sp.hi * dur; }
            lo = Math.max(0, Math.min(lo, dur)); hi = Math.min(LIM.durMax, Math.max(hi, dur));
            governing.push(g ? g.kind : null);
            nPer++;
            add(kind, { lo: lo, ml: dur, hi: hi }, 'plan', kind === 'flow' ? 'Flow ' + (++nFlow) : 'Shut-in ' + (++nShut));
        });
        if (!nPer) return { ok: false, code: 'NO_PLAN', errors: [_msg('NO_PLAN', 'the plan has no period with a duration')], warnings: W, steps: [], governing: [] };
        ['sampling', 'rigdown'].forEach(function (k) { var d = _ruleDur(rs, k); if (d) add(k, d, 'rule', KIND_LABEL[k]); });
        if (steps.length > LIM.steps) E.push(_msg('TOO_MANY', 'at most ' + LIM.steps + ' steps'));
        if (E.length) return { ok: false, code: E[0].code, errors: E, warnings: W, steps: [], governing: [] };
        return { ok: true, errors: [], warnings: W, steps: steps, governing: governing };
    }

    // ── methods register (5.0 queue pattern; D17: definitions / assumptions only) ──
    var METHODS = [
        { key: 'testcost.costModel', title: 'Programme cost = day rates × durations + one-off costs; steps sequential, no overlap', status: 'assumption', kind: 'assumption',
          source: 'arithmetic (a definition)', test: 'testcost-engine.test.js TCE2' },
        { key: 'testcost.triangular', title: 'Triangular step durations (your low / most likely / high — a judgement)', status: 'assumption', kind: 'assumption',
          source: 'definition of the triangular distribution', test: 'testcost-engine.test.js TCE1' },
        { key: 'testcost.independence', title: 'Step durations independent (or fully correlated on request, the upper bound of the spread)', status: 'assumption', kind: 'assumption',
          source: 'engineering choice (correlation is not modelled)', test: 'testcost-engine.test.js TCE4' },
        { key: 'testcost.planSpread', title: 'Plan hand-off: objective P10 / P90 times as the triangle ends, last-period ratios reused, 0.9 / 1.3 without an objective',
          status: 'assumption', kind: 'assumption', source: 'engineering choice', test: 'testcost-plan.test.js TCP1' },
        { key: 'testcost.percentile', title: 'Type-7 sample quantile (definition; the shared PRiSM_percentile)', status: 'assumption', kind: 'method',
          source: 'Hyndman & Fan, "Sample quantiles in statistical packages" (1996)', test: 'testcost-engine.test.js TCE6' },
        { key: 'testcost.rules.example-1', title: 'Example step durations — example, replace with your own', status: 'assumption', kind: 'assumption',
          source: 'none (illustrative)', test: 'testcost-plan.test.js TCP1' }
    ];
    G.WTS_methods = G.WTS_methods || { queue: [] };
    METHODS.forEach(function (m) {
        var e = _clone(m); e.module = 'testcost'; e.usedBy = ['testlog', 'prism']; e.isDefault = false; e.from = 'register';
        (typeof G.WTS_methods.register === 'function' ? G.WTS_methods.register : function (x) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(x); })(e);
    });

    G.WTS_testcost = {
        VERSION: VERSION, LABEL: LABEL, KINDS: KINDS.slice(), RKINDS: RKINDS.slice(), LIMITS: _clone(LIM), KIND_LABEL: _clone(KIND_LABEL),
        METHODS: METHODS.map(function (m) { return m.key; }),
        estimate: estimate, compare: compare, fromPlan: fromPlan, actualsFrom: actualsFrom, rules: rules,
        tri: tri, triCdf: triCdf, triMeanAbove: function (lo, ml, hi, e) { return triMeanAbove({ lo: lo, ml: ml, hi: hi }, e); }, pct: pct
    };
    G.WTS_testcost_compute = function (input) {
        input = (input && typeof input === 'object') ? input : {};
        var o = (input.opts && typeof input.opts === 'object') ? input.opts : {}, opts = {};
        if (o.keepSamples === true) opts.keepSamples = true;
        if (_fin(o.asOf_h)) opts.asOf_h = o.asOf_h;
        return estimate(input.prog, opts);   // allowSmallN and actuals are not accepted from files (C55-4)
    };
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_testcost'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var T = G.WTS_testcost;
    if (!T || T.NOT_BUILT) return;
    var ok = Math.abs(T.tri(10, 12, 18, 0.5) - (18 - Math.sqrt(24))) < 1e-12 && T.triCdf(10, 12, 18, 12) === 0.25;
    if (!ok && typeof console !== 'undefined') console.warn('[49-calc-testcost] self-test failed');
})();
