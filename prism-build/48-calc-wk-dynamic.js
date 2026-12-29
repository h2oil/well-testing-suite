// =============================================================================
// WTS — 48-calc-wk-dynamic.js  (Round 9; helper module: no page in window.WTS_calcRegistry — the card lives on Well Kill & Bullhead)
// -----------------------------------------------------------------------------
// Release 5.3, lane 5.3/L2 — the steady dynamic kill (docs/V5X-PLAN.md §5.3.5 R-DK1 … R-DK3, §5.3.7; fixture tests/_v5x-53-shapes.js DK).
// Every number here is provisional (D17: verified:false, "provisional — not verified against a published example"): the kill-fluid-only
// criterion after Blount & Soeiinah (1981) is our own arithmetic on the recalled rule, no worked example is in the repo (O53-4).
//
// R-DK1 kill-fluid-only steady criterion. The blowout path full of kill fluid flowing up at q:
//         BHP(q) = p_exit + 0.052·ρ_k·TVD + Δp_path(q)            (psi gauge, ppg, ft)
//       the well is dead when BHP(q) ≥ p_res·(1 − 1e-9); dead0 = dead at q = 0.
//       static kill density ρ_s = (p_res − p_exit) / (0.052·TVD); ppgUp = ceil(ρ_s·10 − 1e-9) / 10 (the wellkill rounding rule).
//       ρ_k < ρ_s: q_min solves Δp_path(q) = p_res − p_exit − 0.052·ρ_k·TVD (bisection on 1 … 20,000 gpm, ≤ 200 halvings, stopped
//       at |Δq| < 1e-6 gpm — inside the plan's 0.01 gpm).
//       Δp_path = one conduit (manual entry: friction on MD, gravity on TVD), or the sum over path.segments (WTS_wp_well.segmentsFor
//       rows pulled from the worst-case discharge or the stored well model).
// R-DK2 pump pressure through an injection path, a balance at the injection depth (5.3 review): p_pump = BHP(q) − 0.052·ρ_k·TVD + Δp_inj(q)
//       − Δp_path(q, below TVD_inj) (= BHP − 0.052·ρ_k·TVD_inj + Δp_inj when the injection point is at the path bottom); HHP = p_pump·q / 1714.
//       The cut below TVD_inj is by TVD (a tail inside a horizontal section drops the friction beyond it: conservative).
//       pump curve = points (q gpm, p_max psi), linear between them, "no data" outside. A pump power limit (hp) cuts it: p_max(q) is never more than
//       1714·limit / q (6.6). The largest rate the pump delivers solves p_pump(q) = p_max(q) (bisection); with a limit and no curve, p_pump(q)·q = 1714·limit. Fracture: BHP ≤ 0.052·fg·TVD at the perforations; at the shoe
//       p_shoe = BHP − 0.052·ρ_k·(TVD − TVD_shoe) − Δp_path(below the shoe) ≤ 0.052·sfg·TVD_shoe.
// R-DK3 pressures are gauge (as on the bullhead page). fromWcd converts p̄r psia → psig by − 14.696 and always takes p_exit = 0 psig.
//
// Friction comes from WTS_hydraulics.pipe / .annulus (5.3/L1, the frozen §5.3.5 contract), resolved at call time; the 'newtonian'
// pipe there is the wellkill formula. With WTS_hydraulics missing or still the Wave-0 stub → {ok:false, code:'MISSING_ENGINE'}.
//
// PUBLIC: window.WTS_wk_dynamic = { compute(input), fromWcd(wcdResult, M, pathKey), VERSION, LABEL, METHODS }
// Every result {ok, errors[], warnings[{code, msg}]}; nothing throws on user data. No DOM, storage, timers or function wrapping.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wk_dynamic';
    var HYD = 0.052, PATM = 14.696, QLO = 1, QHI = 20000, MAX_HALV = 200, QTOL = 1e-6, DEAD_TOL = 1e-9;
    var LABEL = 'provisional — not verified against a published example';

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _num(v) { if (v === null || v === undefined || v === '') return null; var x = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return _fin(x) ? x : null; }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _w(code, msg) { return { code: code, msg: String(msg).slice(0, 299) }; }
    function _fail(code, errors, warnings) { return { ok: false, code: code, errors: errors || [], warnings: warnings || [], verified: false, label: LABEL }; }
    // WTS_hydraulics resolved at call time; the Wave-0 stub (or a NOT_BUILT answer) counts as missing
    function _H() { var H = G.WTS_hydraulics; return (H && !H.NOT_BUILT && typeof H.pipe === 'function' && typeof H.annulus === 'function') ? H : null; }
    function _rheo(H, spec) {
        spec = _isObj(spec) ? spec : { model: 'newtonian', mu_cp: 1 };
        var r = (typeof H.rheo === 'function') ? H.rheo(spec) : null;
        if (r && r.ok === false) return r;
        // the spec's own fields travel with the resolved RHEO (mu_cp of a Newtonian fluid is then exact)
        var o = {}; Object.keys(spec).forEach(function (k) { o[k] = spec[k]; }); if (r) Object.keys(r).forEach(function (k) { o[k] = r[k]; });
        return o;
    }

    // one conduit's friction at q (gpm) over L (ft MD)
    function _flow(H, c, q, L, rho, rh) {
        var r = c.kind === 'annulus'
            ? H.annulus({ q_gpm: q, d2_in: c.d2_in, d1_in: c.d1_in, L_ft: L, rho_ppg: rho, rough_in: c.rough_in, rheo: rh })
            : H.pipe({ q_gpm: q, d_in: c.d_in, L_ft: L, rho_ppg: rho, rough_in: c.rough_in, rheo: rh });
        if (!r || r.ok === false || !_fin(r.grad)) return null;
        return r;
    }
    // a conduit (or the segments) → [{c, L, tvdTop, tvdBot}] friction pieces; null when the geometry is bad
    function _pieces(p, errors, what) {
        if (!_isObj(p)) { errors.push(what + ': the conduit is missing.'); return null; }
        var rough = _num(p.rough_in); if (rough == null) rough = 0.0018;
        if (Array.isArray(p.segments) && p.segments.length) {
            var out = [];
            for (var i = 0; i < p.segments.length; i++) {
                var s = p.segments[i]; if (!_isObj(s)) continue;
                var c = _conduit(s, rough), md0 = _num(s.md0), md1 = _num(s.md1), t0 = _num(s.tvd0), t1 = _num(s.tvd1);
                if (!c || md0 == null || md1 == null || t0 == null || t1 == null) { errors.push(what + ': segment ' + (i + 1) + ' needs MD, TVD and a bore.'); return null; }
                out.push({ c: c, L: Math.abs(md0 - md1), tvdTop: Math.min(t0, t1), tvdBot: Math.max(t0, t1), mdTop: Math.min(md0, md1), mdBot: Math.max(md0, md1) });
            }
            return out.length ? out : null;
        }
        var c1 = _conduit(p, rough), md = _num(p.md_ft), tvd = _num(p.tvd_ft);
        if (!c1) { errors.push(what + ': enter the conduit diameter(s) (annulus: outer ID above the inner OD).'); return null; }
        if (!(md > 0 && tvd > 0 && tvd <= md + 1e-6)) { errors.push(what + ': MD and TVD must be above 0 with TVD no more than MD.'); return null; }
        return [{ c: c1, L: md, tvdTop: 0, tvdBot: tvd, mdTop: 0, mdBot: md }];
    }
    function _conduit(s, roughDef) {
        var rough = _num(s.rough_in); if (rough == null) rough = _num(s.rough); if (rough == null) rough = roughDef;
        if (s.kind === 'annulus') {
            var d2 = _num(s.d2_in), d1 = _num(s.d1_in);
            if ((d2 == null || d1 == null) && _num(s.id) > 0 && _num(s.area) > 0) {   // a WTS_wp_well annulus segment: id = d2 − d1, area = π/4·(d2² − d1²)
                var sum = 4 * s.area / Math.PI / s.id; d2 = (sum + s.id) / 2; d1 = (sum - s.id) / 2;
            }
            if (!(d2 > 0 && d1 > 0 && d2 > d1)) return null;
            return { kind: 'annulus', d2_in: d2, d1_in: d1, rough_in: rough };
        }
        var d = _num(s.d_in); if (d == null) d = _num(s.id);
        if (!(d > 0)) return null;
        return { kind: 'pipe', d_in: d, rough_in: rough };
    }
    function _dpOf(H, pcs, q, rho, rh, below) {
        var dp = 0, first = null;
        for (var i = 0; i < pcs.length; i++) {
            var pc = pcs[i], L = pc.L;
            if (below != null) {   // only the part below a TVD (MD shares the segment's MD / TVD ratio)
                if (pc.tvdBot <= below) continue;
                var fr = pc.tvdBot > pc.tvdTop ? Math.min(1, (pc.tvdBot - below) / (pc.tvdBot - pc.tvdTop)) : 1;
                L = pc.L * fr;
            }
            if (!(L > 0)) continue;
            var f = _flow(H, pc.c, q, L, rho, rh);
            if (!f) return null;
            dp += f.grad * L;
            if (!first) first = f;
        }
        return { dp: dp, flow: first };
    }
    function _interp(curve, q) {
        if (!curve.length || q < curve[0][0] - 1e-9 || q > curve[curve.length - 1][0] + 1e-9) return null;
        for (var i = 1; i < curve.length; i++) if (q <= curve[i][0] + 1e-9) { var a = curve[i - 1], b = curve[i]; return b[0] > a[0] ? a[1] + (b[1] - a[1]) * (q - a[0]) / (b[0] - a[0]) : b[1]; }
        return curve[curve.length - 1][1];
    }

    function compute(input) {
        var i = _isObj(input) ? input : {}, errors = [], warnings = [];
        var H = _H();
        if (!H) return _fail('MISSING_ENGINE', ['The dynamic kill needs the hydraulics engine (WTS_hydraulics), which is not loaded.']);
        var pres = _num(i.p_res_psig), pexit = _num(i.p_exit_psig); if (pexit == null) pexit = 0;
        var rho = _num(i.kill_ppg);
        if (!(pres > 0 && pres <= 30000)) errors.push('Reservoir pressure must be above 0 and no more than 30,000 psig.');
        if (!(pexit >= 0 && (pres == null || pexit < pres))) errors.push('Exit pressure must be 0 or more and below the reservoir pressure.');
        if (!(rho >= 6 && rho <= 25)) errors.push('Kill fluid density must be between 6 and 25 ppg.');
        var path = _isObj(i.path) ? i.path : null, pcs = _pieces(path, errors, 'Blowout path');
        var tvd = pcs ? Math.max.apply(null, pcs.map(function (p) { return p.tvdBot; })) : null;
        if (pcs && !(tvd > 0)) errors.push('Blowout path: the TVD must be above 0.');
        var inj = _isObj(i.inj) ? i.inj : { kind: 'none' }, ipcs = null, injTvd = null;
        if (inj.kind === 'pipe' || inj.kind === 'annulus') { ipcs = _pieces(inj, errors, 'Injection path'); if (ipcs) injTvd = Math.max.apply(null, ipcs.map(function (p) { return p.tvdBot; })); }
        var curve = [], pump = _isObj(i.pump) ? i.pump : {};
        (Array.isArray(pump.curve) ? pump.curve : []).forEach(function (r) { var q = _num(r && r[0]), p = _num(r && r[1]); if (q != null && p != null && q >= 0 && p >= 0) curve.push([q, p]); });
        curve.sort(function (a, b) { return a[0] - b[0]; });
        if (curve.length > 12) { curve = curve.slice(0, 12); warnings.push(_w('CURVE_CUT', 'Only the first 12 pump-curve points are used.')); }
        var hhpMax = _num(pump.hhpMax), hhpBad = hhpMax != null && !(hhpMax > 0);      // a limit of 0 or less is no limit: nothing is said about the pump until it is corrected
        var rh = _rheo(H, i.rheo);
        if (rh && rh.ok === false) errors.push((rh.errors && rh.errors[0]) || 'The kill-fluid rheology is not valid.');
        if (errors.length) return _fail('BAD_INPUT', errors, warnings);

        var frac = _isObj(i.frac) ? i.frac : {}, fg = _num(frac.fg_ppg), fTvd = _num(frac.tvd_ft); if (fTvd == null) fTvd = tvd;
        var shoe = _isObj(frac.shoe) ? frac.shoe : null, sTvd = shoe ? _num(shoe.tvd_ft) : null, sfg = shoe ? _num(shoe.sfg_ppg) : null;
        if (shoe && !(sTvd > 0 && sTvd <= tvd && sfg > 0)) { warnings.push(_w('SHOE_SKIPPED', 'The shoe check needs a shoe TVD above the path bottom and its fracture gradient.')); shoe = null; }

        var hyd = HYD * rho * tvd, need = pres - pexit - hyd;
        var lost = false;
        function dpPath(q) { var r = _dpOf(H, pcs, q, rho, rh); if (!r) { lost = true; return NaN; } return r.dp; }
        function bhp(q) { return pexit + hyd + (q > 0 ? dpPath(q) : 0); }
        function isDead(b) { return b >= pres * (1 - DEAD_TOL); }
        function pPump(q, b) {
            if (!ipcs) return null;
            // balance at the injection depth (R-DK2, 5.3 review): p_pump = BHP − 0.052·ρ·TVD + Δp_inj − Δp_path(below TVD_inj)
            var r = q > 0 ? _dpOf(H, ipcs, q, rho, rh) : { dp: 0 }; if (!r) return null;
            var rb = q > 0 ? _dpOf(H, pcs, q, rho, rh, injTvd) : { dp: 0 }; if (!rb) return null;
            return b - HYD * rho * tvd + r.dp - rb.dp;
        }
        function pShoe(q, b) { if (!shoe) return null; var r = q > 0 ? _dpOf(H, pcs, q, rho, rh, sTvd) : { dp: 0 }; return r ? b - HYD * rho * (tvd - sTvd) - r.dp : null; }
        function fracAt(q, b) {
            var o = { perfs: fg != null ? { p: b, limit: HYD * fg * fTvd, ok: b <= HYD * fg * fTvd + 1e-9 } : null, shoe: null };
            if (shoe) { var ps = pShoe(q, b), lim = HYD * sfg * sTvd; o.shoe = { p: ps, limit: lim, ok: ps != null && ps <= lim + 1e-9 }; }
            return o;
        }
        // what the pump can give at q: its curve, cut by the power limit; null = no data
        function pcap(q) { return hhpMax > 0 && q > 0 ? 1714 * hhpMax / q : Infinity; }
        function pmax(q) { var c = _interp(curve, q); return c == null ? null : Math.min(c, pcap(q)); }
        function pumpOk(pp, q) { return pp == null || hhpBad ? null : pp > pcap(q) * (1 + 1e-9) ? false : pmax(q) == null ? null : pp <= pmax(q) * (1 + 1e-9) + 1e-9; }

        var sk = (pres - pexit) / (HYD * tvd);
        var out = { ok: true, errors: [], warnings: warnings, verified: false, label: LABEL, rheoModel: rh.model || 'newtonian', tvd_ft: tvd, hyd_psi: hyd,
                    staticKill: { ppg: sk, ppgUp: Math.ceil(sk * 10 - 1e-9) / 10 }, dead0: isDead(bhp(0)), hhpMax: hhpMax, hhpBad: hhpBad,
                    path_bbl: pcs.reduce(function (a, p) { var c = p.c; return a + (c.kind === 'annulus' ? c.d2_in * c.d2_in - c.d1_in * c.d1_in : c.d_in * c.d_in) / 1029.4 * p.L; }, 0), minRate: null, atMin: null, qMaxPump: null, frac: null, grid: [] };
        if (!out.dead0) {
            var g = function (q) { return dpPath(q) - need; };
            var glo = g(QLO), ghi = g(QHI);
            if (lost) return _fail('FLOW_FAILED', ['The hydraulics engine returned no friction for the blowout path.'], warnings);
            if (glo >= 0) out.minRate = { gpm: QLO };
            else if (ghi < 0) warnings.push(_w('NO_RATE', 'No rate up to 20,000 gpm kills the well with this fluid: use a heavier fluid.'));
            else {
                var lo = QLO, hi = QHI;
                for (var k = 0; k < MAX_HALV && hi - lo > QTOL; k++) { var m = 0.5 * (lo + hi); if (g(m) >= 0) hi = m; else lo = m; }
                out.minRate = { gpm: 0.5 * (lo + hi) };
            }
            if (out.minRate) {
                var q0 = out.minRate.gpm, f0 = _dpOf(H, pcs, q0, rho, rh);
                out.minRate.bpm = q0 / 42;
                out.minRate.regime = f0 && f0.flow ? f0.flow.regime : null; out.minRate.nre = f0 && f0.flow ? f0.flow.nre : null;
                out.minRate.grad = f0 && f0.flow ? f0.flow.grad : null; out.minRate.v = f0 && f0.flow ? f0.flow.v : null; out.minRate.f = f0 && f0.flow ? f0.flow.f : null;
                var b0 = bhp(q0), pp = pPump(q0, b0);
                out.atMin = { gpm: q0, bhp: b0, pPump: pp, hhp: pp != null ? pp * q0 / 1714 : null, pMaxPump: _interp(curve, q0), pAvail: pmax(q0),
                              powerOk: pp != null && hhpMax > 0 ? pp <= pcap(q0) * (1 + 1e-9) : null, pumpOk: pumpOk(pp, q0) };
                out.frac = fracAt(q0, b0);
            }
        } else out.frac = fracAt(0, bhp(0));
        // the largest rate the pump delivers: p_pump(q) = p_max(q) inside the curve; without a curve where the power limit is reached
        var byPower = curve.length < 2 && hhpMax > 0;
        if (ipcs && !hhpBad && (curve.length >= 2 || byPower)) {
            var h = function (q) { var pp2 = pPump(q, bhp(q)); return pp2 == null ? NaN : (byPower ? pcap(q) : pmax(q)) - pp2; };
            var a = byPower ? QLO : curve[0][0], b = byPower ? QHI : curve[curve.length - 1][0], ha = h(a), hb = h(b);
            if (hb >= 0) { if (!byPower) out.qMaxPump = { gpm: b, p: pPump(b, bhp(b)), atEnd: true }; }
            else if (ha >= 0) {
                for (var j = 0; j < MAX_HALV && b - a > QTOL; j++) { var mm = 0.5 * (a + b); if (h(mm) >= 0) a = mm; else b = mm; }
                var qx = 0.5 * (a + b); out.qMaxPump = { gpm: qx, p: pPump(qx, bhp(qx)), atEnd: false };
            } else if (hhpMax > 0 && (byPower || !(pPump(a, bhp(a)) > _interp(curve, a)))) warnings.push(_w('POWER_SHORT', 'The pump power limit is too low at every rate' + (byPower ? '.' : ' of the pump curve.')));
            else warnings.push(_w('PUMP_SHORT', 'The pump curve does not reach the pressure the injection path needs at any of its rates.'));
        }
        if (ipcs && curve.length < 2) warnings.push(_w('NO_CURVE', 'Enter at least two pump-curve points (rate, maximum pressure) for the pump checks.'));
        // sensitivity grid (density × rate)
        var G1 = _isObj(i.grid) ? i.grid : {};
        var gp = (Array.isArray(G1.ppg) ? G1.ppg : []).map(_num).filter(function (x) { return x != null && x >= 6 && x <= 25; }).slice(0, 10);
        var gq = (Array.isArray(G1.gpm) ? G1.gpm : []).map(_num).filter(function (x) { return x != null && x > 0 && x <= QHI; }).slice(0, 12);
        var gDrop = (Array.isArray(G1.ppg) ? G1.ppg.length : 0) + (Array.isArray(G1.gpm) ? G1.gpm.length : 0) - gp.length - gq.length;
        if (gDrop > 0) { var gw = _w('GRID_RANGE', 'Sensitivity entries outside 6 … 25 ppg / 0 … 20,000 gpm (or beyond the first 10 densities / 12 rates) are left out of the grid (' + gDrop + ').'); gw.n = gDrop; warnings.push(gw); }
        gp.forEach(function (d) {
            var sub = compute1(d);
            out.grid.push({ ppg: d, rows: gq.map(sub) });
        });
        function compute1(d) {
            var hyd1 = HYD * d * tvd;
            return function (q) {
                var r = _dpOf(H, pcs, q, d, rh), b1 = r ? pexit + hyd1 + r.dp : NaN, ri = ipcs ? _dpOf(H, ipcs, q, d, rh) : null;
                var rbl = (ipcs && ri) ? _dpOf(H, pcs, q, d, rh, injTvd) : null;
                var pp1 = (ipcs && ri && rbl) ? b1 - HYD * d * tvd + ri.dp - rbl.dp : null, fOk = fg != null ? b1 <= HYD * fg * fTvd + 1e-9 : null;
                if (fOk !== false && shoe && r) { var rs = _dpOf(H, pcs, q, d, rh, sTvd); if (rs) fOk = (b1 - HYD * d * (tvd - sTvd) - rs.dp) <= HYD * sfg * sTvd + 1e-9 && fOk !== false; }
                return { gpm: q, bhp: b1, margin: b1 - pres, dead: b1 >= pres * (1 - DEAD_TOL), pPump: pp1, pMaxPump: _interp(curve, q),
                         pumpOk: pumpOk(pp1, q), fracOk: fOk };
            };
        }
        if (rh.model && rh.model !== 'newtonian') warnings.push(_w('RTURB_NOTE', 'Switching between Newtonian and a rheology model changes the turbulent annulus correlation (smooth-wall fit with a rheology model; it reads a lower loss).'));
        return out;
    }

    // ── the hand-off from the worst-case discharge (R-DK3) ────────────────────────────────────────────────────────────────────────────
    // wcdResult: the WCD result (WTS_state.wcd.result) or null; M: the stored well model; pathKey 'tubing' | 'annulus' | 'openhole'.
    // The blowout path = the WCD model transform of M for that path (open-hole pseudo-string included) marched by WTS_wp_well.segmentsFor
    // (friction on MD, gravity on TVD); the injection path = the tubing (pipe) for an annulus blowout, else none (a separate line).
    function fromWcd(wcdResult, M, pathKey) {
        var key = pathKey === 'annulus' || pathKey === 'openhole' ? pathKey : 'tubing';
        if (!_isObj(M) || !_isObj(M.well) || !_isObj(M.res)) return _fail('NO_MODEL', ['No Well Performance well model to take the path from.']);
        var WW = G.WTS_wp_well, WC = G.WTS_wp_wcd;
        if (!WW || typeof WW.build !== 'function' || typeof WW.segmentsFor !== 'function') return _fail('MISSING_ENGINE', ['The Well Performance well engine (WTS_wp_well) is not loaded.']);
        var spec = (wcdResult && _isObj(wcdResult.spec)) ? wcdResult.spec : (_isObj(M.wcd) ? M.wcd : null);
        var Mx = M, notes = [];
        if (WC && !WC.NOT_BUILT && typeof WC.model === 'function') {
            var tm = WC.model(M, key, spec || {});
            if (!tm || !tm.ok) return _fail(tm && tm.code || 'WCD_MODEL', (tm && tm.errors) || ['The worst-case discharge model could not be built for this path.']);
            Mx = tm.M; notes = tm.notes || [];
        } else if (key !== 'tubing') return _fail('MISSING_ENGINE', ['The worst-case discharge engine (WTS_wp_wcd) is not loaded.']);
        var W = WW.build(Mx.well, { res: Mx.res, fluidType: Mx.fluid && Mx.fluid.type });
        if (!W || !W.ok) return _fail(W && W.code || 'NO_WELL', (W && W.errors) || ['The well path could not be built.']);
        var segs = WW.segmentsFor(W, { path: Mx.well.path === 'annulus' ? 'annulus' : 'tubing' });
        if (!Array.isArray(segs) || !segs.length) return _fail((segs && segs.code) || 'NO_SEGMENTS', (segs && segs.errors) || ['The well path has no segments.']);
        var rows = segs.map(function (s) { return { md0: s.md0, md1: s.md1, tvd0: s.tvd0, tvd1: s.tvd1, kind: s.kind === 'annulus' ? 'annulus' : 'pipe', id: s.id, area: s.area, rough_in: s.rough }; });
        var mdBot = W.nodes.midPerfMd, tvdBot = W.nodes.midPerfTvd;
        var pr = _num(M.res.pr), out = {
            ok: true, errors: [], warnings: [], pathKey: key, label: (wcdResult && Array.isArray(wcdResult.paths) && (wcdResult.paths.filter(function (p) { return p.key === key; })[0] || {}).label) || null,
            input: { path: { kind: rows[0].kind, md_ft: mdBot, tvd_ft: tvdBot, rough_in: rows[0].rough_in, segments: rows }, p_res_psig: pr != null ? pr - PATM : null, p_exit_psig: 0,
                     inj: { kind: 'none' } },
            notes: notes, wcdRate: null
        };
        if (key === 'annulus') {
            var tub = (Mx.well.strings || []).filter(function (s) { return s && s.kind === 'tubing' && _num(s.id) > 0; });
            if (tub.length) {
                var bot = Math.max.apply(null, tub.map(function (s) { return _num(s.botMd) || 0; }));
                var isegs = WW.segmentsFor(W, { path: 'tubing', from: bot, toMd: 0 });
                if (Array.isArray(isegs) && isegs.length) out.input.inj = { kind: 'pipe', md_ft: bot, tvd_ft: W.tvdAt(bot), segments: isegs.map(function (s) { return { md0: s.md0, md1: s.md1, tvd0: s.tvd0, tvd1: s.tvd1, kind: 'pipe', id: s.id, rough_in: s.rough }; }) };
            }
        }
        // a string inside the tubing (WTS_wp_well.innerTubing; nothing for every other well): what the path and the pump pressure stand for
        if (key !== 'openhole' && typeof WW.innerTubing === 'function' && WW.innerTubing(Mx.well.strings || []).length) out.warnings.push(_w('INNER_STRING', key === 'annulus'
            ? 'The kill fluid is taken down the string inside the tubing where that string stands: the pump pressure is higher than down the tubing alone.'
            : 'The path is up the string inside the tubing where that string stands. If the string is lost, or the space around it is open, the well needs a higher kill rate.'));
        if (wcdResult && Array.isArray(wcdResult.paths)) {
            var pp = wcdResult.paths.filter(function (p) { return p.key === key; })[0];
            if (pp && pp.base && _fin(pp.base.q)) out.wcdRate = { q: pp.base.q, unit: wcdResult.rateUnit || null };
        } else out.warnings.push(_w('NO_WCD_RUN', 'No worst-case discharge run is in memory: the path and the reservoir pressure are taken from the stored well model.'));
        return out;
    }

    var METHODS = [
        { key: 'wk.dynamic.killFluidOnly', module: 'wellkill', title: 'Dynamic kill: kill-fluid-only steady criterion (static kill density, minimum kill rate, pump pressure, pump curve, fracture checks)', status: 'provisional', kind: 'method',
          source: 'Blount & Soeiinah (1981); our own arithmetic on the recalled rule (no worked example in the repo, O53-4)', test: 'wk-dynamic.test.js DK-1…DK-4', usedBy: ['wellkill'], isDefault: false,
          note: 'friction from WTS_hydraulics; the commingled (two-phase) check is not in 5.3 (O53-2)' }
    ];
    var api = { VERSION: '1.0.0', LABEL: LABEL, METHODS: METHODS, compute: compute, fromWcd: fromWcd };
    G.WTS_wk_dynamic = api;
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf(NAME); if (si !== -1) G.__V5_STUBS.splice(si, 1); }
    G.WTS_methods = G.WTS_methods || { queue: [] };
    var reg = G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); };
    METHODS.forEach(function (e) { reg(e); });
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, D = G.WTS_wk_dynamic;
    if (!D || typeof D.compute !== 'function') return;
    var r = D.compute({});
    if (r.ok !== false && typeof console !== 'undefined') console.error('[wk-dynamic self-test] an empty input must be refused');
})();
