// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 plug-in calculator — Gas Lift Quick Design (gaslift)
//
// PURPOSE
//   Continuous-flow gas lift with injection-pressure-operated (IPO) valves,
//   one vertical well (MD = TVD):
//     • injection-gas pressure in the annulus vs depth;
//     • point of injection (POI) from the flowing traverse below it;
//     • gas requirement: injection rate for a target total GLR, and the
//       minimum total GLR that lifts the target rate at the wellhead pressure;
//     • unloading-valve spacing (kill-fluid gradient, kickoff and operating
//       pressures, design tubing line, pressure drop per valve, bottom valve);
//     • valve schedule with dome and test-rack opening pressures;
//     • pressure–depth chart.
//
// METHOD (field units: psig, ft, °F, STB/d, scf/STB, MMSCFD)
//   Design procedure: API RP 11V6 (1999), "Design of Continuous Flow Gas Lift
//   Installations Using Injection Pressure Operated Valves", §5–6, and Brown,
//   K.E. (1980), "The Technology of Artificial Lift Methods", Vol. 2a, Ch. 3
//   (graphical IPO design with a pressure drop per valve), written numerically:
//   1. Injection gas at depth (static gas column), in layers of ≤ 500 ft each with
//      its own average T and Z:
//        p_bot = (p_top + 14.7)·exp(0.018743·γg·Δz/(Z̄·T̄)) − 14.7
//      via WTS_gradient_compute (48-calc-wellkill.js); Z̄ at the layer's mean
//      pressure and temperature from DAK with the Sutton pseudo-criticals of
//      WTS_gaspvt_pseudoCriticals (46-calc-gaspvt.js), iterated to convergence.
//      The annulus gas is taken at the flowing temperature, linear from the
//      wellhead to the bottomhole temperature.
//   2. Flowing bottomhole pressure from a straight-line PI: p_wf = p_r − q_L/J.
//   3. Traverse below the POI: formation GLR, from p_wf at the perforations
//      upward (Beggs & Brill with the Payne corrections, 49-calc-flowline.js
//      WTS_flowline_march). POI = the deepest depth where
//        p_c(D) − Δp_valve ≥ p_below(D)      (point of balance less the valve
//      differential, RP 11V6 §5), limited to the deepest mandrel.
//   4. Traverse above the POI: total GLR (formation + injection gas, gas gravity
//      mixed by rate), from the wellhead pressure downward. Lift is achieved at
//      the target rate when p_above(POI) ≤ p_below(POI). Injection rate
//        q_inj = (GLR_total − GLR_formation)·q_L; the minimum total GLR is found
//      by bisection on p_above(POI) = p_below(POI).
//   5. Design tubing line (transfer line): straight from
//        p_wh + f·(p_so − p_wh) at surface (f = design tubing effect, 20 % in
//        Brown) to the flowing tubing pressure at the POI.
//   6. Spacing: top valve where the kickoff casing line meets the kill-fluid
//      column from the unloading wellhead pressure,
//        p_c(D₁; p_ko) = p_wh + g_s·D₁ ;
//      valve k+1 where the casing line of valve k+1 (surface pressure
//      p_so − k·Δp_drop) meets the kill-fluid gradient from the design tubing
//      pressure at valve k,
//        p_c(D_{k+1}; p_so − k·Δp_drop) = p_td(D_k) + g_s·(D_{k+1} − D_k),
//      at least the minimum spacing apart; the last (operating) valve is at the
//      POI. The POI is re-found with the operating valve's casing pressure until
//      the valve count is stable.
//   7. Valve setting (IPO, nitrogen-charged bellows, force balance):
//        p_d = p_vo·(1 − R) + p_t·R,   R = A_port/A_bellows,
//        p_d(60 °F) = C_t·p_d with C_t from the real-gas nitrogen dome at constant
//        volume (DAK Z, Tc 227.16 °R, Pc 493.1 psia; absolute pressures),
//        p_tro = p_d(60 °F)/(1 − R)   (test-rack opening pressure, API RP 11V2);
//      the Winkler approximation C_t ≈ 1/(1 + 0.00215·(T − 60)) is shown for
//      comparison. Surface closing pressure = surface casing pressure whose gas
//      column gives p_d at the valve.
//
// PUBLIC API (window.*)
//   WTS_gaslift_compute(input) → {ok, poi, valves[], qinj, glrMin, …} or {ok:false, errors, bad}
//   WTS_gaslift_casingP(psurf psig, D ft, sg, tTop, tBot °F) → {p psig, z}
//   WTS_gaslift_ct(pdPsia, tF) → {ct, winkler}
//   renderGasLift(body), calcGasLift()
//
// STATE  WTS_state.gaslift = {ok, poi, poiValve, nValves, qinj, glrMin, ts, result}
// Registers window.WTS_calcRegistry.gaslift (group "Production & Reservoir").
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    // 4.6.1 (performance, results unchanged): the module body runs in an inner function that receives Math / isFinite as
    // parameters (the same global objects), so its hot loops read a local binding instead of a global name lookup per call
    (function (Math, isFinite) {
    var PATM = 14.696, RANK = 459.67;
    var N2 = { Tc: 227.16, Pc: 493.1 };            // nitrogen, °R / psia (GPSA; as 46-calc-gaspvt.js)
    var MAXV = 20;
    var PSIFT_KPAM = 6.894757 / 0.3048;

    (function _cats() {
        var U = G.WTS_units, C = U && U.CATEGORIES;
        if (!C) return;
        if (!C.pressureGradient) C.pressureGradient = { imperial: { unit: 'psi/ft', label: 'psi/ft', factor: PSIFT_KPAM, offset: 0 }, metric: { unit: 'kPa/m', label: 'kPa/m', factor: 1, offset: 0 } };
    })();

    // ── Helpers ─────────────────────────────────────────────────────
    function _byId(id) { return (typeof document !== 'undefined' && document.getElementById) ? document.getElementById(id) : null; }
    function _num(id) { var e = _byId(id); if (!e) return NaN; var s = String(e.value).trim(); return s === '' ? NaN : parseFloat(s); }
    function _str(id) { var e = _byId(id); return e ? String(e.value) : ''; }
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _fmt(v, d) {
        if (v == null || !isFinite(v)) return '—';
        return ((typeof (typeof window !== 'undefined' ? window : globalThis).WTS_fmtNum === 'function') ? (typeof window !== 'undefined' ? window : globalThis).WTS_fmtNum(v, 0, (d == null ? 2 : d)) : Number(v).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: (d == null ? 2 : d) }));   // 4.7: the app number format
    }
    function _metric() { var U = G.WTS_units; return !!(U && U.getSystem && U.getSystem() === 'metric'); }
    function _u(v, cat, d, impLabel, dMet) {
        var U = G.WTS_units;
        if (v == null || !isFinite(v)) return '—';
        if (_metric() && U.format && U.CATEGORIES && U.CATEGORIES[cat]) { var f = U.format(v, cat); return _fmt(f.value, dMet == null ? d : dMet) + ' ' + f.label; }
        return _fmt(v, d) + ' ' + impLabel;
    }
    function _dv(v, cat) { var U = G.WTS_units; return (_metric() && U && U.format && U.CATEGORIES && U.CATEGORIES[cat]) ? U.format(v, cat).value : v; }
    function _lab(cat, imp) { var U = G.WTS_units; return (_metric() && U && U.CATEGORIES && U.CATEGORIES[cat]) ? U.CATEGORIES[cat].metric.label : imp; }
    function _tag(map) { var U = G.WTS_units; if (!U || !U.tagInput) return; for (var id in map) U.tagInput(id, map[id]); }
    function _canon(fn) { var U = G.WTS_units; return (U && U.runCanonical) ? U.runCanonical(fn) : fn(); }
    function _lib() { return G.PRiSM_pvt_correlations || null; }
    function _bisect(f, a, b, n) {             // f(a) > 0 ≥ f(b) assumed
        var fa = f(a);
        for (var k = 0; k < (n || 60); k++) {
            var m = (a + b) / 2, fm = f(m);
            if ((fm > 0) === (fa > 0)) { a = m; fa = fm; } else b = m;
            if (b - a < 1e-3) break;
        }
        return (a + b) / 2;
    }

    // ── Injection gas column ────────────────────────────────────────
    var _pcCache = {};
    function _pcFor(sg) {
        if (_pcCache[sg]) return _pcCache[sg];
        var p = (typeof G.WTS_gaspvt_pseudoCriticals === 'function') ? G.WTS_gaspvt_pseudoCriticals(sg, 0, 0, 0) : null;
        if (!(p && p.Tpc > 0)) { var L = _lib(); p = { Tpc: L.Tpc_sutton(sg), Ppc: L.Ppc_sutton(sg) }; }
        _pcCache[sg] = { Tpc: p.Tpc, Ppc: p.Ppc };
        return _pcCache[sg];
    }
    // Layers of at most 500 ft, each with its own average T and Z (iterated), so the
    // temperature profile and Z(p, T) are followed (a single average over 10,000 ft with
    // 80 → 250 °F is ≈ 3 % low on the pressure gain).
    function _layer(L, pc, ps, dz, sg, tAvg) {
        var TR = tAvg + RANK, z = L.Z_dranchukAbouKassem(TR / pc.Tpc, (ps + PATM) / pc.Ppc), pb = ps;
        for (var k = 0; k < 8; k++) {
            var r = G.WTS_gradient_compute({ dir: 's2b', p: ps, tvd: dz, gasLen: dz, mixLen: 0, hl: 0, rho: 8.33, sg: sg, t: tAvg, z: z });
            if (!r || !r.ok) return { p: NaN, z: z };
            var zn = L.Z_dranchukAbouKassem(TR / pc.Tpc, ((ps + r.pBot) / 2 + PATM) / pc.Ppc);
            pb = r.pBot;
            if (Math.abs(zn - z) < 1e-7) { z = zn; break; }
            z = zn;
        }
        return { p: pb, z: z };
    }
    function casingP(psurf, D, sg, tTop, tBot) {
        if (!(D > 0)) return { p: psurf, z: null };
        var L = _lib(), pc = _pcFor(sg), n = Math.max(1, Math.ceil(D / 500)), dz = D / n, p = psurf, zs = 0, lay = null;
        for (var k = 0; k < n; k++) {
            var tMid = tTop + (tBot - tTop) * (k + 0.5) / n;
            lay = _layer(L, pc, p, dz, sg, tMid);
            p = lay.p; zs += lay.z;
        }
        return { p: p, z: zs / n };
    }

    // ── Nitrogen dome temperature correction ────────────────────────
    // Constant dome volume: p/(Z·T) constant → p60 = pT·(T60/T)·(Z60/ZT), fixed point on Z60.
    function ct(pdPsia, tF) {
        var L = _lib(), T = tF + RANK, T60 = 60 + RANK;
        var zT = L.Z_dranchukAbouKassem(T / N2.Tc, pdPsia / N2.Pc), p60 = pdPsia * T60 / T;
        for (var k = 0; k < 50; k++) {
            var z60 = L.Z_dranchukAbouKassem(T60 / N2.Tc, p60 / N2.Pc);
            var pn = pdPsia * (T60 / T) * (z60 / zT);
            if (Math.abs(pn - p60) < 1e-9 * pn) { p60 = pn; break; }
            p60 = pn;
        }
        return { ct: p60 / pdPsia, winkler: 1 / (1 + 0.00215 * (tF - 60)), p60: p60 };
    }

    // ── Pure compute ────────────────────────────────────────────────
    // input = {qo, qw STB/d, gor scf/STB, api, sgg, sgw, sginj, pr psig, pi STB/d/psi, dperf ft, dmax ft,
    //          tub (WTS_tubulars key) | tubId in, rough in, pwh psig, twh °F, bht °F,
    //          pko, pso psig, glr scf/STB (target total), dpv psi, dpdrop psi, gs psi/ft, ftub %, minsp ft, R}
    // Well Performance B (WP25, docs/WELL-PERFORMANCE-PLAN.md §2.3, §7.2) — additive inputs; absent → today's output bit for bit:
    //   ipr       a WTS_wp_ipr curve object {pr psia, pwfAt(q) psia}: replaces the straight-line PI (pr / pi not needed)
    //   segments  the deviated flow path from the mid-perforations to the wellhead in flow order (WTS_wp_well.segmentsFor shape:
    //             [{len ft MD, id in, dz ft (TVD rise), area?, restr?}]): replaces [{len: L, dz: L}]. Every depth D of the design is
    //             then an MD; the injection-gas column, the kill-fluid gradient and the design tubing line work on the TVD of D
    //             (minimum-curvature dz of the segments); valve spacing (minsp) is along the hole. dperf = the path MD.
    //   tAt(md)   °F along the hole (e.g. the flowing profile of the Well Performance solve — linear, relaxation or enthalpy);
    //             replaces the linear twh → bht profile in the marches, the casing gas column and the valve temperatures
    //   corr      a WTS_flowline_corr key for the tubing marches (default Beggs & Brill)   pvt  fluid.pvt options for the marches
    // With segments the result adds tvd to every valve, curve point and the point of injection (poiTvd) and deviated: true.
    function compute(input) {
        var i = input || {}, errors = [], bad = [];
        function need(ok, key, msg) { if (!ok) { errors.push(msg); bad.push(key); } return ok; }
        var n = function (k) { var v = i[k]; return (v === '' || v == null) ? NaN : Number(v); };
        var qo = n('qo'), qw = n('qw'), gor = n('gor'), api = n('api'), sgg = n('sgg'), sgw = n('sgw'), sginj = n('sginj');
        var pr = n('pr'), pi = n('pi'), dperf = n('dperf'), dmax = n('dmax'), rough = _fin(n('rough')) ? n('rough') : 0.0018;
        var pwh = n('pwh'), twh = n('twh'), bht = n('bht'), pko = n('pko'), pso = n('pso'), glr = n('glr');
        var dpv = n('dpv'), dpdrop = n('dpdrop'), gs = n('gs'), ftub = n('ftub'), minsp = n('minsp'), R = n('R');
        var T = G.WTS_tubulars, tub = (i.tub && T && T.find) ? T.find(String(i.tub)) : null;
        var tid = tub ? tub.id : n('tubId');
        // WP25 additive inputs (see above)
        var iprIn = (i.ipr && typeof i.ipr.pwfAt === 'function') ? i.ipr : null, segIn = null, tvdOf = null;
        if (Array.isArray(i.segments) && i.segments.length) {
            segIn = i.segments.map(function (q) { var o = { name: q.name || 'Tubing', len: +q.len, id: +q.id, dz: +q.dz || 0 }; if (+q.area > 0) o.area = +q.area; if (q.restr && +q.restr.d > 0) o.restr = { d: +q.restr.d, k: q.restr.k == null ? null : +q.restr.k }; return o; })
                .filter(function (q) { return q.len > 0 && q.id > 0; });
            if (!segIn.length) segIn = null;
        }
        if (iprIn) { pr = _fin(+iprIn.pr) ? +iprIn.pr - PATM : NaN; pi = 1; }
        if (segIn) {
            // MD / TVD stations from the wellhead down (the segments come in flow order: mid-perforations first)
            var mdS = [0], tvS = [0];
            for (var sk = segIn.length - 1; sk >= 0; sk--) { mdS.push(mdS[mdS.length - 1] + segIn[sk].len); tvS.push(tvS[tvS.length - 1] + segIn[sk].dz); }
            dperf = mdS[mdS.length - 1];
            if (!_fin(tid)) tid = segIn[segIn.length - 1].id;
            tvdOf = function (D) {
                if (!(D > 0)) return 0;
                for (var k = 1; k < mdS.length; k++) if (D <= mdS[k]) return tvS[k - 1] + (tvS[k] - tvS[k - 1]) * (D - mdS[k - 1]) / ((mdS[k] - mdS[k - 1]) || 1);
                return tvS[tvS.length - 1] + (D - mdS[mdS.length - 1]);
            };
        }
        need(_fin(qo) && qo >= 0 && qo <= 50000, 'qo', 'Oil rate must be between 0 and 50,000 STB/d.');
        need(_fin(qw) && qw >= 0 && qw <= 50000, 'qw', 'Water rate must be between 0 and 50,000 BWPD.');
        if (_fin(qo) && _fin(qw)) need(qo + qw >= 10, 'qo', 'Liquid rate (oil + water) must be at least 10 STB/d.');
        need(_fin(gor) && gor >= 0 && gor <= 20000, 'gor', 'Formation GOR must be between 0 and 20,000 scf/STB.');
        need(_fin(api) && api >= 10 && api <= 60, 'api', 'Oil gravity must be between 10 and 60 °API.');
        need(_fin(sgg) && sgg >= 0.55 && sgg <= 1.2, 'sgg', 'Formation gas gravity must be between 0.55 and 1.2.');
        need(_fin(sgw) && sgw >= 0.95 && sgw <= 1.3, 'sgw', 'Water specific gravity must be between 0.95 and 1.3.');
        need(_fin(sginj) && sginj >= 0.55 && sginj <= 1.0, 'sginj', 'Injection gas gravity must be between 0.55 and 1.0.');
        need(_fin(pr) && pr > 0 && pr <= 15000, 'pr', 'Reservoir pressure must be above 0 and no more than 15,000 psig.');
        need(_fin(pi) && pi > 0 && pi <= 1000, 'pi', 'Productivity index must be above 0 and no more than 1,000 STB/d/psi.');
        var dOk = need(_fin(dperf) && dperf >= 500 && dperf <= (segIn ? 40000 : 20000), 'dperf', 'Mid-perforation depth must be between 500 and ' + (segIn ? '40,000 ft MD.' : '20,000 ft.'));
        need(_fin(dmax) && dmax >= 200 && (!dOk || dmax < dperf), 'dmax', 'Deepest mandrel depth must be at least 200 ft and above the perforations.');
        need(_fin(tid) && tid >= 1 && tid <= 7, 'tub', 'Select a tubing size.');
        need(_fin(rough) && rough >= 0 && rough <= 0.01, 'rough', 'Pipe roughness must be between 0 and 0.01 in.');
        need(_fin(pwh) && pwh >= 0 && pwh <= 3000, 'pwh', 'Flowing wellhead pressure must be between 0 and 3,000 psig.');
        need(_fin(twh) && twh >= 32 && twh <= 300, 'twh', 'Wellhead temperature must be between 32 and 300 °F.');
        need(_fin(bht) && bht >= 32 && bht <= 400 && (!_fin(twh) || bht >= twh), 'bht', 'Bottomhole temperature must be between 32 and 400 °F and not below the wellhead temperature.');
        var psoOk = need(_fin(pso) && pso > 0 && pso <= 5000 && (!_fin(pwh) || pso > pwh), 'pso', 'Surface operating injection pressure must be above the wellhead pressure and no more than 5,000 psig.');
        need(_fin(pko) && pko <= 5000 && (!psoOk || pko >= pso), 'pko', 'Kickoff pressure must be at least the operating pressure and no more than 5,000 psig.');
        need(_fin(glr) && glr > 0 && glr <= 20000, 'glr', 'Target total GLR must be above 0 and no more than 20,000 scf/STB.');
        need(_fin(dpv) && dpv >= 0 && dpv <= 500, 'dpv', 'Valve differential at the point of injection must be between 0 and 500 psi.');
        need(_fin(dpdrop) && dpdrop >= 0 && dpdrop <= 100, 'dpdrop', 'Pressure drop per valve must be between 0 and 100 psi.');
        need(_fin(gs) && gs >= 0.3 && gs <= 0.8, 'gs', 'Kill-fluid gradient must be between 0.3 and 0.8 psi/ft.');
        need(_fin(ftub) && ftub >= 0 && ftub <= 100, 'ftub', 'Design tubing effect at surface must be between 0 and 100 %.');
        need(_fin(minsp) && minsp >= 0 && minsp <= 2000, 'minsp', 'Minimum valve spacing must be between 0 and 2,000 ft.');
        need(_fin(R) && R >= 0 && R < 0.5, 'R', 'Valve port-to-bellows area ratio R must be 0 or more and below 0.5.');
        if (!errors.length && (typeof G.WTS_flowline_march !== 'function' || typeof G.WTS_gradient_compute !== 'function' || !_lib())) {
            errors.push('The flowline, gradient or PVT engines are not loaded.'); bad.push('lib');
        }
        if (errors.length) return { ok: false, errors: errors, bad: bad };

        var qL = qo + qw, glrF = qo * gor / qL, qgF = qo * gor / 1e6;
        var pwf = iprIn ? +iprIn.pwfAt(qL) - PATM : pr - qL / pi;
        if (!(pwf > 0)) return { ok: false, errors: ['The target liquid rate needs a flowing bottomhole pressure below zero (p_r − q_L/J): lower the rate or check the PI.'], bad: ['pi'] };
        var tAt = typeof i.tAt === 'function' ? function (D) { var t = +i.tAt(D); return _fin(t) ? t : twh + (bht - twh) * D / dperf; } : function (D) { return twh + (bht - twh) * D / dperf; };
        var seg = function (L) { return [{ name: 'Tubing', len: L, id: tid, dz: L }]; };
        var opt = { rough: rough, payne: true, accel: false };
        var fluidF = { qo: qo, qw: qw, qg: qgF, api: api, sgg: sgg, sgw: sgw };
        // WP25: the deviated path cut at MD L (flow order, mid-perforations first), its top-down order for the reverse marches, the
        // temperature along each march and the model's correlation / PVT options; vertical depth of an MD (identity without segments)
        var Dv = tvdOf || function (D) { return D; };
        var pvtIn = (i.pvt && typeof i.pvt === 'object') ? (function () { var o = {}; Object.keys(i.pvt).forEach(function (k) { if (k !== 'table' && k !== 'injGas') o[k] = i.pvt[k]; }); return o; })() : null;
        if (pvtIn) fluidF.pvt = pvtIn;
        if (i.corr != null && i.corr !== '') opt.corr = String(i.corr);
        if (segIn) seg = function (L) {
            var out = [], top = 0;
            for (var k = segIn.length - 1; k >= 0 && top < L - 1e-9; k--) {
                var s0 = segIn[k], take = Math.min(s0.len, L - top), f = take / s0.len, c = Object.assign({}, s0, { len: take, dz: s0.dz * f });
                if (f < 1) delete c.restr;              // a restriction sits at the segment inlet (its deepest end)
                out.unshift(c); top += take;
            }
            return out;
        };
        var segDown = function (L) { return segIn ? seg(L).reverse() : seg(L); };
        var optUp = function () { return typeof i.tAt === 'function' ? Object.assign({}, opt, { tAt: function (x) { return tAt(Math.max(0, dperf - x)); } }) : opt; };
        var optDown = function () { return typeof i.tAt === 'function' ? Object.assign({ reverse: true }, opt, { tAt: function (x) { return tAt(x); } }) : Object.assign({ reverse: true }, opt); };

        // 3. Traverse below the POI: from the perforations upward, formation GLR.
        var below = G.WTS_flowline_march(seg(dperf), fluidF, pwf, bht, twh, optUp());
        var bp = below.profile.map(function (q) { return { d: dperf - q.x, p: q.p }; }).reverse();   // shallow → deep
        function pBelow(D) {
            if (D >= bp[bp.length - 1].d) return bp[bp.length - 1].p;
            if (D <= bp[0].d) return bp[0].d > 0 ? -Infinity : bp[0].p;              // traverse died above: no support
            for (var k = 1; k < bp.length; k++) {
                if (bp[k].d >= D) { var a = bp[k - 1], b = bp[k]; return a.p + (b.p - a.p) * (D - a.d) / (b.d - a.d); }
            }
            return bp[bp.length - 1].p;
        }
        var naturalWh = below.lost ? null : below.pOut;
        var pc = function (ps, D) { return casingP(ps, Dv(D), sginj, twh, tAt(D)).p; };

        function findPoi(psoOp) {
            var f = function (D) { return pc(psoOp, D) - dpv - pBelow(D); };
            if (f(dperf) >= 0) return { poi: dperf, balance: dperf, atPerfs: true };
            // scan upward on the traverse points, then bisect
            var prev = dperf;
            for (var k = bp.length - 1; k >= 0; k--) {
                var D = bp[k].d;
                if (f(D) >= 0) {
                    var x = _bisect(function (z) { return f(z); }, D, prev, 60);
                    return { poi: x, atPerfs: false };
                }
                prev = D;
            }
            return null;
        }

        var sgMix = function (glrT) {
            var qi = Math.max(0, glrT - glrF) * qL / 1e6;
            return (qgF + qi) > 0 ? (qgF * sgg + qi * sginj) / (qgF + qi) : sgg;
        };
        function above(glrT, D) {
            var fl = { qo: qo, qw: qw, qg: Math.max(glrT, glrF) * qL / 1e6, api: api, sgg: sgMix(glrT), sgw: sgw };
            if (pvtIn) fl.pvt = pvtIn;
            return G.WTS_flowline_march(segDown(D), fl, pwh, twh, tAt(D), optDown());
        }

        // Iterate POI ↔ valve count (the operating valve opens at p_so − (n−1)·Δp_drop).
        var nPrev = 1, P = null, valves = null, spacingFail = null, it;
        for (it = 0; it < 6; it++) {
            var psoOp = pso - (nPrev - 1) * dpdrop;
            var fp = findPoi(psoOp);
            if (!fp) return { ok: false, errors: ['The injection gas cannot reach the flowing tubing pressure at any depth: raise the injection pressure or lower the valve differential.'], bad: ['pso'] };
            var poi = fp.poi, poiV = Math.min(poi, dmax);
            var ab = above(glr, poiV);
            var pAbove = ab.pOut, pBel = pBelow(poiV);
            var pts = pwh + ftub / 100 * (pso - pwh), ptPoi = pAbove;
            var ptd = function (D) { return pts + (ptPoi - pts) * Dv(D) / Dv(poiV); };
            // 6. Spacing
            valves = []; spacingFail = null;
            var fTop = function (D) { return pc(pko, D) - (pwh + gs * Dv(D)); };
            var D1 = fTop(poiV) > 0 ? poiV : _bisect(fTop, 0, poiV, 80);
            valves.push({ n: 1, d: D1, pso: pso, kick: true });
            while (valves[valves.length - 1].d < poiV - 1e-6 && valves.length < MAXV) {
                var k = valves.length, Dk = valves[k - 1].d, psoK = pso - k * dpdrop, ptk = ptd(Dk);
                var h = function (D) { return pc(psoK, D) - (ptk + gs * (Dv(D) - Dv(Dk))); };
                if (!(h(Dk) > 0)) { spacingFail = { after: k, d: Dk }; break; }
                var Dn = h(poiV) > 0 ? poiV : _bisect(h, Dk, poiV, 80);
                if (Dn - Dk < minsp) Dn = Math.min(poiV, Dk + minsp);
                if (poiV - Dn < 1e-6 || poiV - Dn < 0.5 * minsp) Dn = poiV;
                valves.push({ n: k + 1, d: Dn, pso: psoK });
            }
            P = { psoOp: psoOp, poi: poi, poiV: poiV, atPerfs: fp.atPerfs, ab: ab, pAbove: pAbove, pBelow: pBel, pts: pts, ptPoi: ptPoi, ptd: ptd };
            if (valves.length === nPrev) break;
            nPrev = valves.length;
        }
        var last = valves[valves.length - 1];
        var reachesPoi = !spacingFail && last.d >= P.poiV - 1e-6;
        valves.forEach(function (v, k) {
            v.role = (k === valves.length - 1 && reachesPoi) ? 'Operating' : 'Unloading';
            v.t = tAt(v.d);
            v.pvo = pc(v.pso, v.d);
            v.pt = P.ptd(v.d);
            v.spacing = k === 0 ? v.d : v.d - valves[k - 1].d;
            v.pd = v.pvo * (1 - R) + v.pt * R;
            var c = ct(v.pd + PATM, v.t);
            v.ct = c.ct; v.ctW = c.winkler;
            v.pd60 = c.ct * (v.pd + PATM) - PATM;
            v.ptro = v.pd60 / (1 - R);
            var pdAt = v.pd;
            v.pvcs = _bisect(function (ps) { return pdAt - pc(ps, v.d); }, 0, v.pso, 60);
        });

        // 4. Gas requirement: target and minimum total GLR.
        var qinj = Math.max(0, glr - glrF) * qL / 1e6;
        var lifts = P.pAbove != null && P.pAbove <= P.pBelow + 1e-6;
        function excess(g) { var a = above(g, P.poiV); return (a.pOut == null ? Infinity : a.pOut) - P.pBelow; }
        var glrMin = null, glrMinNote = null;
        if (excess(glrF) <= 0) { glrMin = glrF; glrMinNote = 'natural'; }
        else {
            var lo = glrF, hi = null, grid = 16, gMax = 12000;
            for (var s = 1; s <= grid; s++) {
                var g = glrF + (gMax - glrF) * (s / grid) * (s / grid);
                if (excess(g) <= 0) { hi = g; break; }
                lo = g;
            }
            if (hi != null) {
                for (var b = 0; b < 30 && hi - lo > 0.5; b++) {
                    var m = (lo + hi) / 2;
                    if (excess(m) <= 0) hi = m; else lo = m;
                }
                glrMin = hi;
            } else glrMinNote = 'none';
        }
        var qinjMin = glrMin != null ? Math.max(0, glrMin - glrF) * qL / 1e6 : null;
        // Gas gradient at surface (psi/ft) for display
        var gGrad = (pc(pso, 1000) - pso) / 1000;

        // Curves for the chart (depth, pressure)
        var N = 24, curves = { pko: [], pso: [], psoOp: [], ptd: [], above: [], below: [], load: [] };
        for (var q = 0; q <= N; q++) {
            var D = dperf * q / N;
            curves.pko.push({ d: D, p: pc(pko, D) });
            curves.pso.push({ d: D, p: pc(pso, D) });
        }
        curves.ptd = [{ d: 0, p: P.pts }, { d: P.poiV, p: P.ptPoi }];
        curves.above = P.ab.profile.map(function (x) { return { d: x.x, p: x.p }; });
        curves.below = bp.slice();
        curves.load.push({ d: 0, p: pwh }, { d: valves[0].d, p: pwh + gs * Dv(valves[0].d) });
        for (var v2 = 1; v2 < valves.length; v2++) {
            curves.load.push(null, { d: valves[v2 - 1].d, p: P.ptd(valves[v2 - 1].d) }, { d: valves[v2].d, p: P.ptd(valves[v2 - 1].d) + gs * (Dv(valves[v2].d) - Dv(valves[v2 - 1].d)) });
        }
        if (segIn) {
            Object.keys(curves).forEach(function (k) { curves[k].forEach(function (c) { if (c) c.tvd = Dv(c.d); }); });
            valves.forEach(function (v) { v.md = v.d; v.tvd = Dv(v.d); });
        }

        var warnings = [];
        if (naturalWh != null && naturalWh >= pwh) warnings.push('The well flows naturally at this rate: the formation-GLR traverse reaches surface at ' + _fmt(naturalWh, 0) + ' psig, above the wellhead pressure.');
        if (P.poi > dmax + 1e-6) warnings.push('The point of balance (' + _fmt(P.poi, 0) + ' ft) is below the deepest mandrel: the operating valve is at the deepest mandrel, ' + _fmt(dmax, 0) + ' ft.');
        if (glr <= glrF) warnings.push('Target total GLR is not above the formation GLR (' + _fmt(glrF, 0) + ' scf/STB): no injection gas is needed for it.');
        if (P.ab.lost) warnings.push('The traverse above the point of injection fails (pressure or critical flow): check the rate and tubing size.');
        var out = {
            ok: true, pwh: pwh, pko: pko, pso: pso, qL: qL, glrF: glrF, qgF: qgF, pwf: pwf, glr: glr, qinj: qinj, injGlr: Math.max(0, glr - glrF),
            glrMin: glrMin, glrMinNote: glrMinNote, qinjMin: qinjMin, lifts: lifts,
            poi: P.poi, poiValve: P.poiV, poiAtPerfs: P.atPerfs, psoOp: P.psoOp,
            pAbove: P.pAbove, pBelow: P.pBelow, pcPoi: pc(P.psoOp, P.poiV), tPoi: tAt(P.poiV),
            dpPoi: pc(P.psoOp, P.poiV) - P.pAbove,
            pts: P.pts, ptPoi: P.ptPoi, valves: valves, spacingFail: spacingFail, reachesPoi: reachesPoi,
            gasGrad: gGrad, sgMix: sgMix(glr), naturalWh: naturalWh, curves: curves, dperf: dperf, dmax: dmax,
            tubing: tub ? tub.label : null, tid: tid, warnings: warnings, iterations: it + 1
        };
        if (segIn || iprIn || typeof i.tAt === 'function') {
            out.deviated = !!segIn; out.poiTvd = Dv(P.poi); out.poiValveTvd = Dv(P.poiV); out.dperfTvd = Dv(dperf); out.pr = pr;
            if (iprIn) out.ipr = { key: iprIn.key || null, label: iprIn.label || null, pr_psia: +iprIn.pr };
        }
        return out;
    }

    G.WTS_gaslift_compute = compute;
    G.WTS_gaslift_casingP = function (ps, D, sg, tTop, tBot) { return _lib() && G.WTS_gradient_compute ? casingP(ps, D, sg, tTop, tBot == null ? tTop : tBot) : null; };
    G.WTS_gaslift_ct = function (pdPsia, tF) { return _lib() ? ct(pdPsia, tF) : null; };

    // ── Page ─────────────────────────────────────────────────────────
    var TITLE = 'Gas Lift Quick Design';
    var SUB = 'Continuous gas lift with IPO valves: injection-gas gradient, point of injection, gas requirement, unloading-valve spacing, valve schedule and pressure–depth chart (API RP 11V6)';
    var UNITS = {
        gl_qo: 'liquidRate', gl_qw: 'liquidRate', gl_gor: 'gor', gl_api: 'api', gl_sgg: 'sg', gl_sgw: 'sg', gl_sginj: 'sg',
        gl_pr: 'pressureG', gl_pi: 'productivityIndex', gl_dperf: 'length', gl_dmax: 'length', gl_rough: 'lengthSmall',
        gl_pwh: 'pressureG', gl_twh: 'temperature', gl_bht: 'temperature', gl_pko: 'pressureG', gl_pso: 'pressureG',
        gl_glr: 'gor', gl_dpv: 'pressure', gl_dpdrop: 'pressure', gl_gs: 'pressureGradient', gl_ftub: 'percent', gl_minsp: 'length'
    };
    var IDS = ['qo', 'qw', 'gor', 'api', 'sgg', 'sgw', 'sginj', 'pr', 'pi', 'dperf', 'dmax', 'rough', 'pwh', 'twh', 'bht',
        'pko', 'pso', 'glr', 'dpv', 'dpdrop', 'gs', 'ftub', 'minsp', 'R'];
    var MSG = {
        pwh: function () { return 'Flowing wellhead pressure must be between 0 and ' + _u(3000, 'pressureG', 0, 'psig') + '.'; },
        pr: function () { return 'Reservoir pressure must be above 0 and no more than ' + _u(15000, 'pressureG', 0, 'psig') + '.'; },
        dperf: function () { return 'Mid-perforation depth must be between ' + _u(500, 'length', 0, 'ft') + ' and ' + _u(20000, 'length', 0, 'ft') + '.'; },
        gs: function () { return 'Kill-fluid gradient must be between ' + _u(0.3, 'pressureGradient', 2, 'psi/ft') + ' and ' + _u(0.8, 'pressureGradient', 2, 'psi/ft') + '.'; }
    };

    // what a field takes, in Field units: the limits are those of compute(); a value that only does not go with another one is explained by the list of errors
    var RULES = {
        gl_qo: ['Target oil rate', 0, 50000], gl_qw: ['Water rate', 0, 50000], gl_gor: ['Formation GOR', 0, 20000], gl_api: ['Oil gravity', 10, 60, '°API'], gl_sgg: ['Formation gas gravity', 0.55, 1.2],
        gl_sgw: ['Water specific gravity', 0.95, 1.3], gl_sginj: ['Injection gas gravity', 0.55, 1], gl_pr: ['Reservoir pressure', 0, 15000, '', { above: true }], gl_pi: ['Productivity index', 0, 1000, '', { above: true }],
        gl_dperf: ['Mid-perforation depth', 500, 20000], gl_dmax: ['Deepest mandrel depth', 200, 20000], gl_rough: ['Tubing roughness', 0, 0.01], gl_pwh: ['Wellhead pressure', 0, 3000], gl_twh: ['Wellhead temperature', 32, 300],
        gl_bht: ['Bottomhole temperature', 32, 400], gl_pko: ['Kickoff pressure', 0, 5000, '', { above: true }], gl_pso: ['Operating injection pressure', 0, 5000, '', { above: true }], gl_glr: ['Target total GLR', 0, 20000, '', { above: true }],
        gl_dpv: ['Differential at the operating valve', 0, 500], gl_dpdrop: ['Pressure drop per valve', 0, 100], gl_gs: ['Kill-fluid gradient', 0.3, 0.8], gl_ftub: ['Design tubing effect', 0, 100, '%'], gl_minsp: ['Minimum valve spacing', 0, 2000], gl_R: ['Area ratio R', 0, 0.499]
    };
    var EX = { gl_qo: 800, gl_qw: 400, gl_gor: 300, gl_api: 35, gl_sgg: 0.7, gl_sgw: 1.07, gl_pr: 3000, gl_pi: 2, gl_dperf: 8000, gl_dmax: 7700, gl_tub: 'tubing-2.875-6.5', gl_rough: 0.0018, gl_pwh: 120, gl_twh: 110, gl_bht: 190,
        gl_sginj: 0.65, gl_pko: 1100, gl_pso: 1000, gl_glr: 800, gl_dpv: 100, gl_dpdrop: 25, gl_gs: 0.465, gl_ftub: 20, gl_minsp: 250, gl_R: 0.067 };
    function _K() { return G.WTS_perfkit; }
    var F = { left: null, right: null, strip: null, hOpen: 0 };      // the lists of small tabs and the strip of the page that is open

    function _fg(id, label, val, extra) {
        return '<div class="fg-item"><label for="' + id + '"' + (STRIP[id] ? ' data-short="' + STRIP[id][0] + '"' : '') + '>' + label + '</label>' +
            '<input type="number" id="' + id + '" value="' + val + '" step="any"' + (STRIP[id] ? ' data-inc="' + STRIP[id][1] + '"' : '') + (/^gl_q[ow]$/.test(id) ? ' data-wts-word="STB/d"' : /^gl_g[ol]r$/.test(id) ? ' data-wts-word="scf/STB"' : '') + (extra || '') + '></div>';
    }
    var STRIP = { gl_pwh: ['WHP', 10], gl_qo: ['Oil', 50], gl_qw: ['Water', 50], gl_gor: ['GOR', 50], gl_pso: ['P inj', 50], gl_glr: ['Total GLR', 50] };
    function _sel(id, label, opts, val) {
        var h = '<div class="fg-item pk-list"><label for="' + id + '">' + label + '</label><select id="' + id + '">';
        opts.forEach(function (o) { h += '<option value="' + o.v + '"' + (o.v === val ? ' selected' : '') + '>' + o.t + '</option>'; });
        return h + '</select></div>';
    }
    function _row(l, v) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    var SAID = null;                                                     // while the results are written: every verdict in its order
    function _ok(t) { if (SAID) SAID.push(['ok', t]); return '<div style="color:var(--green)">✓ ' + t + '</div>'; }
    function _warn(t) { if (SAID) SAID.push(['warn', t]); return '<div style="color:var(--yellow)">⚠ ' + t + '</div>'; }
    function _bad(t) { if (SAID) SAID.push(['bad', t]); return '<div style="color:var(--red)">✗ ' + t + '</div>'; }
    function _note(t) { return _K().fold('<div style="margin-top:10px;font-size:12px;color:var(--text2)"><b>Notes</b> ' + t + '</div>'); }
    // on the page the unit stands once, in the head of the column (data-u, written by the style); report, CSV and workbook read the text of the cells, unit and all
    function _cell(s) { return s.replace(/^(\S+)( .+)$/, '$1<span class="pk-u">$2</span>'); }
    function _tbl(head, rows) {
        return '<div class="pk-scroll" tabindex="0" role="group" aria-label="Valve schedule, slides sideways"><table class="dtable pk-fix"><thead><tr>' + head.map(function (h) { return Array.isArray(h) ? '<th data-u="' + h[1] + '">' + h[0] + '</th>' : '<th>' + h + '</th>'; }).join('') +
            '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
            '</tbody></table></div>';
    }
    function _tubOpts() {
        var T = G.WTS_tubulars;
        if (!T || !T.tubing) return [{ v: 'tubing-2.875-6.5', t: '2-7/8 in 6.5 lb/ft' }];
        return T.tubing.map(function (e) { return { v: e.key, t: e.label }; });
    }

    // compute() writes its warnings in Field units; in Metric the same sentences get the same numbers of the result in the units of the screen
    function _metricWords(r) {
        var ft = function (v) { return _u(v, 'length', 0, 'ft', 1); };
        return r.warnings.map(function (x) {
            if (/^The well flows naturally/.test(x)) return x.replace(/at [^ ]+ psig/, 'at ' + _u(r.naturalWh, 'pressureG', 0, 'psig', 0));
            if (/^The point of balance/.test(x)) return x.replace(/\([^ ]+ ft\)/, '(' + ft(r.poi) + ')').replace(/, [^ ]+ ft\.$/, ', ' + ft(r.dmax) + '.');
            return /^Target total GLR/.test(x) ? x.replace(/\([^ ]+ scf\/STB\)/, '(' + _u(r.glrF, 'gor', 0, 'scf/STB', 1) + ')') : x;
        });
    }
    function _paint(r) {
        var res = _byId('gl_res');
        if (!res) return;
        if (!r.ok) {
            var list = [], seen = {}, sub = {};
            r.bad.forEach(function (k, n) {
                var el = _byId('gl_' + k), t = MSG[k] ? MSG[k]() : r.errors[n];
                if (el && el.classList) el.classList.add('input-err');
                if (seen[k]) return; seen[k] = 1;
                list.push({ id: 'gl_' + k, text: t }); if (el && F.left && F.left.paneOf(el)) sub[F.left.paneOf(el)] = t;
            });
            res.innerHTML = _K().errors(list);
            _say([]); _answers(null); if (F.left) ['well', 'lift'].forEach(function (id) { F.left.mark(id, sub[id] ? 'bad' : null, sub[id]); });
            res.setAttribute('data-done', '1');
            return;
        }
        var P = function (v) { return _u(v, 'pressureG', 0, 'psig', 0); };
        var dP = function (v) { return _u(v, 'pressure', 0, 'psi', 0); };
        var ft = function (v) { return _u(v, 'length', 0, 'ft', 1); };
        var T = function (v) { return _u(v, 'temperature', 0, '°F'); };
        var glrU = function (v) { return _u(v, 'gor', 0, 'scf/STB', 1); };
        var gas = function (v) { return _u(v, 'gasRate', 3, 'MMSCFD'); };
        var grad = function (v) { return _metric() ? _fmt(v * PSIFT_KPAM, 4) + ' kPa/m' : _fmt(v, 4) + ' psi/ft'; };
        var h = '';
        if (F.left) ['well', 'lift'].forEach(function (id) { F.left.mark(id, null); });

        // Point of injection and gas requirement
        var v = '', said = SAID = [];
        if (r.lifts) v += _ok('The target GLR lifts ' + _u(r.qL, 'liquidRate', 0, 'STB/d') + ' against ' + P(r.pwh) + ' at the wellhead: tubing pressure at the point of injection ' + P(r.pAbove) + ', the well supports ' + P(r.pBelow) + '.');
        else v += _bad('The target GLR does not lift the target rate: tubing pressure at the point of injection would be ' + P(r.pAbove) + ', above the ' + P(r.pBelow) + ' the well can support.' + (r.glrMinNote === 'none' ? '' : ' Use at least the minimum GLR.'));
        if (r.glrMinNote === 'none') v += _bad('No total GLR up to ' + glrU(12000) + ' lifts this rate: friction dominates. Check the rate, tubing size and injection depth.');
        (_metric() ? _metricWords(r) : r.warnings).forEach(function (x) { v += _warn(x); });
        h += '<div class="rbox" data-wts-view="numbers"><div class="rbox-title">Point of Injection and Gas Requirement</div>' +
            _row('Liquid rate', _u(r.qL, 'liquidRate', 0, 'STB/d')) +
            _row('Flowing bottomhole pressure, p_r − q/J', P(r.pwf)) +
            _row('Formation GLR', glrU(r.glrF)) +
            _row('Target total GLR', glrU(r.glr)) +
            _row('Injection GLR', glrU(r.injGlr)) +
            _row('Injection gas rate at target GLR', gas(r.qinj)) +
            _row('Minimum total GLR to lift the target rate', r.glrMin == null ? '—' : glrU(r.glrMin) + (r.glrMinNote === 'natural' ? ' (flows naturally)' : '')) +
            _row('Minimum injection gas rate', r.qinjMin == null ? '—' : gas(r.qinjMin)) +
            _row('Point of balance less valve differential', ft(r.poi) + (r.poiAtPerfs ? ' (at the perforations)' : '')) +
            _row('Point of injection (operating valve)', ft(r.poiValve)) +
            _row('Temperature at the point of injection', T(r.tPoi)) +
            _row('Casing pressure at the point of injection', P(r.pcPoi)) +
            _row('Tubing pressure at the point of injection, above (total GLR)', P(r.pAbove)) +
            _row('Tubing pressure the well supports at the point of injection (formation GLR)', P(r.pBelow)) +
            _row('Casing − tubing differential at the operating valve', dP(r.dpPoi)) +
            _row('Injection gas gradient near surface', grad(r.gasGrad)) +
            v + '</div>';

        // Valve schedule
        var sv = '', uL = _lab('length', 'ft'), uT = _lab('temperature', '°F'), uP = _lab('pressureG', 'psig');
        if (r.spacingFail) sv += _bad('Unloading stops after valve ' + r.spacingFail.after + ' at ' + ft(r.spacingFail.d) + ': the casing pressure less the drop per valve no longer exceeds the design tubing pressure. Raise the injection pressure or lower the drop per valve.');
        else if (r.valves.length >= MAXV && !r.reachesPoi) sv += _bad('More than ' + MAXV + ' valves would be needed.');
        else sv += _ok(r.valves.length + ' valve' + (r.valves.length > 1 ? 's' : '') + ' unload the well to the point of injection at ' + ft(r.poiValve) + '.');
        h += '<div class="rbox" data-wts-view="valves"><div class="rbox-title">Valve Schedule</div>' +
            _tbl(['Valve', 'Role', ['Depth', uL], ['Spacing', uL], ['Temperature', uT], ['Surface opening', uP], ['Casing opening at depth', uP], ['Design tubing', uP], ['Dome at T', uP],
                'Ct (N2)', ['Test-rack opening, ' + (_metric() ? '15.6 °C' : '60 °F'), uP], ['Surface closing', uP]], r.valves.map(function (x) {
                return [String(x.n), x.role, _cell(ft(x.d)), _cell(ft(x.spacing)), _cell(T(x.t)), _cell(P(x.pso)) + (x.kick ? ' (kickoff ' + _cell(P(r.pko)) + ')' : ''), _cell(P(x.pvo)), _cell(P(x.pt)), _cell(P(x.pd)),
                    _fmt(x.ct, 4), _cell(P(x.ptro)), _cell(P(x.pvcs))];
            })) +
            _row('Design tubing pressure at surface', P(r.pts)) +
            _row('Design tubing pressure at the point of injection', P(r.ptPoi)) +
            sv +
            _note('Spacing: top valve where the kickoff casing pressure meets the kill fluid from the wellhead pressure; each ' +
                'next valve where the next valve\'s casing line (surface pressure less the drop per valve) meets the kill-fluid ' +
                'gradient from the design tubing pressure at the valve above (API RP 11V6; Brown 1980, Vol. 2a). The well is taken ' +
                'full of kill fluid to surface (conservative). Valves: injection-pressure operated, p_d = p_vo·(1 − R) + p_t·R, ' +
                'test-rack opening p_d(60 °F)/(1 − R) with the real-gas nitrogen correction Ct (Winkler 1/(1 + 0.00215(T − 60)) ' +
                'agrees within about 1 % up to about 1,200 psi dome pressure). Valve temperature = flowing temperature, linear from wellhead to bottomhole. Screening ' +
                'design: confirm with the valve maker\'s data, the casing / tubing ratings and a full nodal analysis.') +
            '</div>';

        // Chart
        h += '<div class="rbox" data-wts-view="chart"><div class="rbox-title">Pressure vs Depth</div>' +
            '<div class="chart-wrap"><canvas id="gl_chart" width="600" height="420"></canvas></div>' +
            _note('Injection gas: static gas column with average Z (DAK, Sutton pseudo-criticals) and temperature. Flowing ' +
                'traverses: Beggs &amp; Brill with the Payne corrections (Flowline page engine), linear flowing temperature; ' +
                'below the point of injection at the formation GLR from p_wf, above it at the total GLR from the wellhead pressure. ' +
                'Straight-line PI. Vertical well (depth = TVD).') +
            '</div>';
        res.innerHTML = h;
        res.setAttribute('data-done', '1');
        _K().folds(res, 'gaslift_notes');
        if (F.right) F.right.refresh();
        SAID = null; _say(said); _answers(r);
        _fit();
    }

    // the verdicts over the three views: what is not right first; the same lines stand in the results, so nothing of it is printed twice
    function _say(list) {
        var h = _byId('gl_said'); if (!h) return;
        var rank = { bad: 0, warn: 1, ok: 2 }, l = list.slice().sort(function (a, b) { return rank[a[0]] - rank[b[0]]; }), top = l.filter(function (x) { return x[0] !== 'ok'; }).slice(0, 2);
        if (!top.length) top = l.slice(0, 1);
        h.innerHTML = top.map(function (x) { return (x[0] === 'ok' ? _ok : x[0] === 'bad' ? _bad : _warn)(x[1]); }).join('') + (l.filter(function (x) { return x[0] !== 'ok'; }).length > 2 ? '<div><button type="button" data-view="numbers">All that needs a look ▸</button></div>' : '');
    }
    function _answers(r) {
        var h = _byId('gl_ans'), k = G.WTS_ui; if (!h || !k || !k.answers) return;
        var t = _K().text, some = !!(r && r.ok), v = function (x) { return some ? x : '—'; }, stop = some && !!(r.spacingFail || (r.valves.length >= MAXV && !r.reachesPoi));      // the valves end above the injection point
        var A = [
            { label: 'Injection point', value: v(some && t(r.poiValve, 'length', 0, 'ft')), st: !some ? null : stop ? 'bad' : r.poi > r.dmax + 1e-6 ? 'warn' : r.lifts ? 'ok' : null, title: stop ? 'The valves do not reach this depth' : some && r.poi > r.dmax + 1e-6 ? 'Held by the deepest mandrel; the point of balance lies deeper' : 'Depth of the operating valve', open: 'chart' },
            { label: 'Lift gas', value: v(some && t(r.qinj, 'gasRate', G.WTS_units && G.WTS_units.getSystem() === 'metric' ? 1 : 3, 'MMSCFD')), st: !some ? null : !r.lifts ? 'bad' : r.glr <= r.glrF ? 'warn' : 'ok', title: !some ? '' : r.lifts ? 'Injection gas for the target GLR' : 'This GLR does not lift the target rate', open: 'numbers' },
            { label: 'Min GLR', value: v(some && (r.glrMin == null ? '—' : t(r.glrMin, 'gor', 0, 'scf/STB'))), st: !some ? null : r.glrMinNote === 'none' ? 'bad' : null, title: 'Smallest total GLR that lifts the target rate', open: 'numbers' },
            { label: 'Valves', value: v(some && String(r.valves.length)), st: !some ? null : stop ? 'bad' : 'ok', title: stop ? 'The unloading stops before the point of injection' : 'Valves down to the point of injection', open: 'valves' },
            { label: 'BHP', value: v(some && t(r.pwf, 'pressureG', 0, 'psig')), st: null, title: 'Flowing bottomhole pressure at the target rate', open: 'numbers' }];
        k.answers(h, A, function (id) { if (F.right) F.right.open(id); });
    }

    // Own pressure–depth plot: pressure across, depth down (drawLineChart has no inverted axis). Drawn at the size of its box; the legend has a row of its
    // own over the plot, so no line and no number lies under it.
    function _fit(id) { if (!id || id === 'chart') _chart(LAST); if (!id || id === 'valves') _K().tall(_byId('gl_res').querySelector('.pk-scroll')); }
    function _chart(r) {
        var cv = _byId('gl_chart'), K = _K(), res = _byId('gl_res'), w = cv && cv.parentNode, pane = w && w.parentNode;
        if (!cv || !cv.getContext) return;
        var open = !!(pane && pane.classList && !pane.classList.contains('wts-pane-off') && pane.offsetHeight), h = F.hOpen;
        if (open) {                                                       // what the box needs beside the picture: its title, the fold, paddings
            var out = res.closest('.wts-out'), over = pane.getBoundingClientRect().top - out.getBoundingClientRect().top, rest = pane.offsetHeight - cv.offsetHeight;
            h = F.hOpen = K.room(cv, over, rest + 10, 200);
        }
        K.chart(cv, h, function (c) { _plot(c, r); });
    }
    function _plot(cv, r) {
        var ctx = cv.getContext('2d');
        if (!ctx) return;
        try {
            var C = r.curves, series = [
                { k: 'pko', c: '#d29922', label: 'Kickoff casing', dash: [6, 4] },
                { k: 'pso', c: '#f0883e', label: 'Operating casing' },
                { k: 'ptd', c: '#a371f7', label: 'Design tubing', dash: [3, 3] },
                { k: 'above', c: '#58a6ff', label: 'Flowing, total GLR' },
                { k: 'below', c: '#3fb950', label: 'Flowing, formation GLR' },
                { k: 'load', c: '#8b949e', label: 'Kill fluid' }
            ];
            var W = cv.width, H = cv.height; ctx.fillStyle = '#0d1117'; ctx.fillRect(0, 0, W, H);
            var pad = { t: _K().legend(ctx, W, series) + 36, r: 16, b: 12, l: 64 }, pw = W - pad.l - pad.r, ph = H - pad.t - pad.b, pMax = 0;
            series.forEach(function (s) { (C[s.k] || []).forEach(function (q) { if (q && q.p > pMax) pMax = q.p; }); });
            pMax = pMax * 1.05 || 1;
            var dMax = r.dperf;
            var toX = function (p) { return pad.l + Math.max(0, p) / pMax * pw; };
            var toY = function (d) { return pad.t + d / dMax * ph; };
            ctx.strokeStyle = '#21262d'; ctx.lineWidth = 1; ctx.fillStyle = '#8b949e';
            // round marks in the units shown
            var marks = function (top, n) {
                var raw = top / n, p10 = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)), m = raw / p10, st = (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p10, out = [];
                for (var v = 0; v <= top * (1 + 1e-9); v += st) out.push(v);
                return out;
            };
            var dTop = _dv(dMax, 'length'), pTop = _dv(pMax, 'pressureG');
            marks(dTop, 6).forEach(function (v) {
                var y = pad.t + ph * v / dTop;
                ctx.beginPath(); ctx.moveTo(pad.l, y); ctx.lineTo(W - pad.r, y); ctx.stroke();
                ctx.textAlign = 'right'; ctx.fillText(_fmt(v, 0), pad.l - 6, y + 4);
            });
            marks(pTop, pw < 380 ? 4 : 6).forEach(function (v) {
                var x = pad.l + pw * v / pTop;
                ctx.beginPath(); ctx.moveTo(x, pad.t); ctx.lineTo(x, pad.t + ph); ctx.stroke();
                ctx.textAlign = 'center'; ctx.fillText(_fmt(v, 0), x, pad.t - 7);
            });
            ctx.font = '12px sans-serif'; ctx.textAlign = 'center';
            ctx.fillText('Pressure (' + _lab('pressureG', 'psig') + ')', pad.l + pw / 2, pad.t - 22);
            ctx.save(); ctx.translate(14, pad.t + ph / 2); ctx.rotate(-Math.PI / 2); ctx.fillText('Depth (' + _lab('length', 'ft') + ')', 0, 0); ctx.restore();
            series.forEach(function (s) {
                var pts = C[s.k] || [];
                ctx.strokeStyle = s.c; ctx.lineWidth = 2; ctx.setLineDash(s.dash || []);
                ctx.beginPath();
                var pen = false;
                pts.forEach(function (q) {
                    if (!q) { pen = false; return; }
                    var X = toX(q.p), Y = toY(q.d);
                    if (!pen) { ctx.moveTo(X, Y); pen = true; } else ctx.lineTo(X, Y);
                });
                ctx.stroke(); ctx.setLineDash([]);
            });
            // valves
            var lastY = -99, side = 0; ctx.font = '11px sans-serif';
            r.valves.forEach(function (v) {
                var Y = toY(v.d), X = toX(v.pvo), x0 = X; side = Y - lastY < 12 ? side + 1 : 0; lastY = Y; X += side * 15;      // valves close together: their numbers stand side by side
                ctx.fillStyle = '#e6edf3'; ctx.fillRect(x0 - 4, Y - 1.5, 8, 3);
                ctx.fillStyle = '#0d1117'; ctx.fillRect(X + 5, Y - 6, 4 + 6 * String(v.n).length, 12);        // no line runs through the number
                ctx.fillStyle = '#e6edf3'; ctx.textAlign = 'left'; ctx.fillText(String(v.n), X + 7, Y + 4);
            });
        } catch (e) { /* chart is cosmetic */ }
    }

    function _read() {
        var o = {};
        IDS.forEach(function (k) { o[k] = _num('gl_' + k); });
        o.tub = _str('gl_tub');
        return o;
    }
    var LAST = null;                                                     // the result on the page
    function _calcImpl() {
        var root = _byId('gl_root');
        if (!root) return null;
        var ins = root.querySelectorAll ? root.querySelectorAll('input,select') : [];
        for (var n = 0; n < ins.length; n++) if (ins[n].classList) ins[n].classList.remove('input-err');
        var inp = _read();
        var r = compute(inp);
        LAST = r.ok ? r : null;
        _paint(r);
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.gaslift = {
            ok: !!r.ok, poi: r.ok ? r.poi : null, poiValve: r.ok ? r.poiValve : null, nValves: r.ok ? r.valves.length : null,
            qinj: r.ok ? r.qinj : null, glrMin: r.ok ? r.glrMin : null, ts: Date.now(), result: r
        };
        return r;
    }
    G.calcGasLift = function () { return _canon(_calcImpl); };

    // ── hand-overs: Nodal Analysis (WTS_wp_model: the well there; pressures in psia are taken to gauge with the 14.696 psia compute() adds again) ──
    function _wellThere() { var W = G.WTS_wp_model; try { return W && W.read ? W.read() : null; } catch (e) { return null; } }
    function _takeRows() {
        var M = _wellThere(), S = G.WTS_wp_system, R = null, W = null, sig = function (x, n) { return _fin(x) ? +x.toPrecision(n || 6) : null; };
        try { R = S && S.solve ? S.solve(M) : null; } catch (e) { R = null; } if (R && !R.ok) R = null;
        try { W = G.WTS_wp_well && G.WTS_wp_well.build ? G.WTS_wp_well.build(M.well, { res: M.res, fluidType: M.fluid.type, surface: M.surface }) : null; } catch (e) { W = null; }
        var fl = M.fluid, gl = M.lift.gl || {}, lift = M.lift.type === 'gaslift', mid = _fin(M.well.midPerfMd) ? M.well.midPerfMd : _fin(M.well.perfTopMd) && _fin(M.well.perfBotMd) ? (M.well.perfTopMd + M.well.perfBotMd) / 2 : null;
        var tvd = function (md) { if (!_fin(md)) return null; try { return W && W.ok && W.tvdAt ? W.tvdAt(md) : (M.well.survey || []).length ? null : md; } catch (e) { return null; } };
        var tub = (M.well.strings || []).filter(function (s) { return s.kind === 'tubing'; })[0], opt = _tubOpts(), T = G.WTS_tubulars, key = tub && tub.tubKey && opt.some(function (o) { return o.v === tub.tubKey; }) ? tub.tubKey : null;
        if (tub && !key && T && T.tubing) { var hit = T.tubing.filter(function (e) { return Math.abs(e.id - tub.id) < 0.002; })[0]; key = hit ? hit.key : null; }
        var q = R && R.rates, pk = lift && gl.packerMd > 0 ? gl.packerMd : null, end = pk || (tub ? (M.well.strings || []).reduce(function (a, s) { return s.kind === 'tubing' && s.botMd > a ? s.botMd : a; }, 0) : 0), dm = end > 230 ? end - 30 : null, d = gl.design || {}, J = /^(pi|composite)$/.test(M.res.model) ? M.res.params.J : null;
        var out = [['gl_qo', 'Oil rate', q && sig(q.qo, 4)], ['gl_qw', 'Water rate', q && sig(q.qw, 4)], ['gl_gor', 'Formation GOR', fl.gor], ['gl_api', 'Oil gravity', fl.api], ['gl_sgg', 'Formation gas gravity', fl.sgg], ['gl_sgw', 'Water specific gravity', fl.sgw],
            ['gl_pr', 'Reservoir pressure', _fin(M.res.pr) ? sig(M.res.pr - PATM) : null], ['gl_pi', 'Productivity index', _fin(J) ? J : null], ['gl_dperf', 'Mid-perforation depth, TVD', sig(tvd(mid))], ['gl_dmax', _fin(d.dmaxMd) ? 'Deepest mandrel depth' : 'Deepest mandrel, ' + _u(30, 'length', 0, 'ft') + ' over the ' + (pk ? 'packer' : 'end of the tubing'), sig(tvd(_fin(d.dmaxMd) ? d.dmaxMd : dm))],
            ['gl_tub', 'Tubing', key], ['gl_pwh', 'Wellhead pressure', R && R.surface ? sig(R.surface.thp_psig, 4) : null], ['gl_twh', 'Wellhead temperature', R && R.surface ? sig(R.surface.tht, 4) : null], ['gl_bht', 'Bottomhole temperature', M.res.T_F]];
        if (lift) out = out.concat([['gl_sginj', 'Injection gas gravity', gl.sginj], ['gl_pso', 'Injection pressure', gl.pinj_psig], ['gl_pko', 'Kickoff pressure', d.pko_psig], ['gl_dpv', 'Differential at the valve', gl.dpValve], ['gl_glr', 'Total GLR', q && q.qL > 0 && gl.qinj_Mscfd > 0 ? sig((q.qo * fl.gor + gl.qinj_Mscfd * 1000) / q.qL, 4) : null]]);
        return out.map(function (x) {
            var e = _byId(x[0]); if (!e) return null; if (x[0] === 'gl_tub') return { id: x[0], label: x[1], now: (e.options[e.selectedIndex] || {}).text, next: x[2] ? (opt.filter(function (o) { return o.v === x[2]; })[0] || {}).t : '', value: x[2] || null };
            var c = UNITS[x[0]], U = G.WTS_units, u = U && U.label ? (!_metric() && e.getAttribute('data-wts-word')) || U.label(c) : '', K = _K(), ok = _fin(x[2]), v = ok && _metric() ? U.convertCategory(x[2], c, 'imperial', 'metric') : x[2];
            return { id: x[0], label: x[1], now: U && U.displayValue && U.displayValue(e) !== '' ? K.fmt(U.displayValue(e)) + (u ? ' ' + u : '') : '', next: ok ? K.fmt(v) + (u ? ' ' + u : '') : '', value: ok ? x[2] : null };
        }).filter(Boolean);
    }
    if (G.WTS_takeFrom && G.WTS_takeFrom.register) G.WTS_takeFrom.register({
        id: 'wellperf_gaslift', label: 'Nodal Analysis', hint: 'fluid, rates, depths', to: ['gaslift'],
        ready: function () {
            var M = _wellThere(); if (!M || !(M.res.pr > 0) || !(M.well.strings || []).length) return { ok: false, why: 'no well is entered there yet' };
            return M.fluid.type === 'oil' ? { ok: true } : { ok: false, why: 'the well there is no oil well' };
        },
        rows: _takeRows
    });
    function _sendRows() {
        var r = LAST, why = r ? null : 'nothing is worked out yet', t = _K().text, TC = (G.WTS_wp_gl && G.WTS_wp_gl.TC) || { abellows_in2: 0.77 };
        return [{ label: 'Nodal Analysis: lift gas', hint: r ? t(r.qinj, 'gasRate', 2, 'MMSCFD') + ' at ' + t(r.pso, 'pressureG', 0, 'psig') : '', why: why, run: function () {
            var n = function (id) { var x = _K().vals([id])[id]; return x === '' ? null : +x; };
            var v = { sg: n('gl_sginj'), dpv: n('gl_dpv'), pko: n('gl_pko'), gs: n('gl_gs'), ftub: n('gl_ftub'), minsp: n('gl_minsp'), dpd: n('gl_dpdrop'), R: n('gl_R') };
            _K().nodal(TITLE, 4, [{ id: 'wp_lift', label: 'Lift', value: 'gaslift', text: 'Gas lift' }, { id: 'wp_gl_qinj', label: 'Lift gas rate', value: +(r.qinj * 1000).toPrecision(4) }, { id: 'wp_gl_pinj', label: 'Injection pressure', value: r.pso }, { id: 'wp_gl_sg', label: 'Injection gas gravity', value: v.sg },
                { id: 'wp_gl_dpv', label: 'Differential at the valve', value: v.dpv }, { id: 'wp_gld_pko', label: 'Kickoff pressure', value: v.pko }, { id: 'wp_gld_gs', label: 'Kill-fluid gradient', value: v.gs }, { id: 'wp_gld_ftub', label: 'Design tubing effect', value: v.ftub },
                { id: 'wp_gld_minsp', label: 'Minimum valve spacing', value: v.minsp }, { id: 'wp_gld_dpdrop', label: 'Drop per valve', value: v.dpd }, { id: 'wp_gld_R', label: 'Area ratio R', value: v.R }]);
        } }, { label: 'Nodal Analysis: valves', hint: r ? r.valves.length + (r.valves.length === 1 ? ' valve' : ' valves') : '', why: why, run: function () {
            // the depths here are vertical, those of the valves there are measured: in a deviated well each is taken along the survey there
            var N = _wellThere(), B = null, k = G.WTS_ui, no = function (s) { k.note({ id: 'glsend', text: s }); }; k.note('glsend'); try { B = N && (N.well.survey || []).length ? G.WTS_wp_well.build(N.well, { res: N.res, fluidType: N.fluid.type, surface: N.surface }) : null; } catch (e) { B = null; }
            var S = B && B.stations, dev = !!(S && B.survey.kind !== 'vertical' && B.survey.maxInc > 1e-6), td = dev ? S.reduce(function (a, x) { return Math.max(a, x.tvd); }, 0) : 0, deep = dev && r.valves.filter(function (x) { return !(x.d <= td + 0.5) || !_fin(B.mdAt(x.d)); })[0];
            if (N && (N.well.survey || []).length && !S) return no('Not sent: the well in Nodal Analysis has a survey but is not complete there: ' + ((B && B.errors || [])[0] || 'open it first'));
            if (deep) return no('Not sent: valve ' + deep.n + ' at ' + t(deep.d, 'length', 0, 'ft') + ' lies deeper than the survey of the well in Nodal Analysis, which ends at ' + t(td, 'length', 0, 'ft') + ' vertical depth');
            var R = _K().vals(['gl_R']).gl_R, port = Math.sqrt(4 * R * TC.abellows_in2 / Math.PI) * 64, W = G.WTS_wp_model, raw = W.readRaw(), was = raw && raw.rec && raw.rec.glValves || [];
            var w = W.write({ glValves: r.valves.map(function (x) { return { md: Math.round((dev ? B.mdAt(x.d) : x.d) * 10) / 10, port: Math.round(port), ptro: Math.round(x.ptro), R: +R, kind: 'ipo' }; }) }); if (!w || !w.ok) return no('Nodal Analysis did not take the valves: ' + ((w && w.errors || [])[0] || 'not stored'));
            var lift = null, go = function (l) { G.WTS_nav('wellperf'); if (G.WTS_wellperf_page && G.WTS_wellperf_page.goStep) G.WTS_wellperf_page.goStep(4); var e = _byId('wp_lift'); if (!e) return; if (lift === null) lift = e.value; if (l == null) l = lift; if (e.value !== l) _K().put({ wp_lift: l }); };
            go('gaslift');      // the valves stand there only while the lift is Gas lift
            k.done(r.valves.length + (r.valves.length === 1 ? ' valve' : ' valves') + ' sent to Nodal Analysis, as installed valves' + (dev ? '; vertical depths turned to measured depths along the survey there' : ''), { undo: function () { W.write({ glValves: was }); go(); k.done('The valves of before are back'); } });
        } }];
    }

    function render(body) {
        if (!body) return;
        var t = _byId('pgTitle'), s = _byId('pgSub');
        if (t) t.textContent = TITLE;
        if (s) s.textContent = SUB;
        var K = _K(), k = G.WTS_ui, f = function (id, label, extra) { return _fg(id, label, String(EX[id]), extra); }; K.css();
        body.innerHTML =
            '<div id="gl_root" class="pk" data-help="design">' +
            '<div class="wts-top">' + K.bar({ id: 'gl', take: true, send: true, more: true, say: 'Screening design: confirm it with the data of the valve maker' }) +
            '<div class="card wts-strip" id="gl_strip" data-help="strip"><div class="card-title wts-vh">Driving values</div>' +
            f('gl_pwh', 'Flowing wellhead pressure (psig)', ' min="0"') +
            f('gl_qo', 'Target oil rate (STB/d)', ' min="0"') +
            f('gl_qw', 'Water rate (BWPD)', ' min="0"') +
            f('gl_gor', 'Formation GOR (scf/STB)', ' min="0"') +
            f('gl_pso', 'Operating injection pressure at surface (psig)', ' min="0"') +
            f('gl_glr', 'Target total GLR (scf/STB of liquid)', ' min="0"') +
            '</div><div class="wts-ans rp-skip" id="gl_ans"></div></div>' +
            '<div class="wts-body wts-io" style="--wts-in:min(440px,39%)"><div class="wts-in" id="gl_in"><div id="gl_lt"></div>' +
            '<div class="card" data-wts-sub="well" data-help="design"><div class="card-title wts-vh">Well, Fluids &amp; Inflow</div><div class="fg wts-line">' +
            f('gl_pr', 'Static reservoir pressure (psig)', ' min="0"') +
            f('gl_pi', 'Productivity index, liquid (STB/d/psi)', ' min="0"') +
            f('gl_dperf', 'Mid-perforation depth, TVD (ft)', ' min="0"') +
            f('gl_dmax', 'Deepest mandrel depth, above the packer (ft)', ' min="0"') +
            _sel('gl_tub', 'Tubing', _tubOpts(), 'tubing-2.875-6.5') +
            f('gl_rough', 'Tubing roughness (in)', ' min="0"') +
            f('gl_twh', 'Flowing wellhead temperature (°F)') +
            f('gl_bht', 'Bottomhole temperature (°F)') +
            f('gl_api', 'Oil gravity (°API)') +
            f('gl_sgg', 'Formation gas gravity, air = 1') +
            f('gl_sgw', 'Water specific gravity') +
            '</div></div>' +
            '<div class="card" data-wts-sub="lift" data-help="lift"><div class="card-title wts-vh">Gas Lift System</div><div class="fg wts-line">' +
            f('gl_pko', 'Kickoff injection pressure at surface (psig)', ' min="0"') +
            f('gl_sginj', 'Injection gas gravity, air = 1') +
            f('gl_dpv', 'Casing − tubing differential at the operating valve (psi)', ' min="0"') +
            f('gl_dpdrop', 'Surface pressure drop per valve (psi)', ' min="0"') +
            f('gl_gs', 'Kill-fluid gradient (psi/ft)', ' min="0"') +
            f('gl_ftub', 'Design tubing effect at surface, share of p_so − p_wh (%)', ' min="0" max="100"') +
            f('gl_minsp', 'Minimum valve spacing (ft)', ' min="0"') +
            f('gl_R', 'Valve port / bellows area ratio R (e.g. 1½-in valve, ¼-in port 0.067)', ' min="0" max="0.5"') +
            '</div><div class="btn-row wts-pane-off rp-skip" inert aria-hidden="true"><button class="btn btn-primary" id="gl_calc" tabindex="-1" onclick="calcGasLift()">Calculate</button></div></div></div>' +
            '<div class="wts-out"><div id="gl_rt"></div><div class="pk-v rp-skip" id="gl_said" data-wts-view="chart valves"></div><div id="gl_res"></div></div></div>' +
            '</div>';
        _tag(UNITS);
        var root = _byId('gl_root'), P = G.WTS_panes; F = { left: null, right: null, strip: null, hOpen: 0 };
        if (root && root.addEventListener && k && k.strip && typeof P === 'function') {
            F.strip = k.strip(_byId('gl_strip'), { keys: ['gl_pwh', 'gl_qo', 'gl_pso'] });
            K.entry(root, RULES, function () { G.calcGasLift(); });
            F.left = P(_byId('gl_in'), { key: 'gaslift_in', sub: true, attr: 'data-wts-sub', host: _byId('gl_lt'), label: 'Inputs', remember: false, tabs: [{ id: 'well', label: 'Well and fluids', help: 'design' }, { id: 'lift', label: 'Lift system', help: 'lift' }] });
            F.right = P(root, { key: 'gaslift', sub: true, attr: 'data-wts-view', host: _byId('gl_rt'), panel: _byId('gl_res'), label: 'Results', remember: false, onOpen: function (id) { if (LAST) _fit(id); },
                tabs: [{ id: 'chart', label: 'Chart', help: 'design' }, { id: 'valves', label: 'Valve schedule', help: 'valves' }, { id: 'numbers', label: 'Numbers', help: 'design' }] });
            K.goTo(root); root.addEventListener('click', function (e) { var b = e.target && e.target.closest ? e.target.closest('[data-view]') : null; if (b && F.right) F.right.open(b.getAttribute('data-view')); });
            K.menus('gl', { take: function () { return G.WTS_takeFrom ? G.WTS_takeFrom.menu('gaslift') : []; }, send: _sendRows, more: function () { return [{ label: 'Example', hint: 'the well of the help', run: function () { K.change('The example well stands in the fields', EX, 'The example stands in the fields already'); } }]; } });
            K.live(root, function () { if (LAST) _fit(); });
        }
        G.calcGasLift();
    }
    G.renderGasLift = render;
    // the report prints a field that moved under its old heading, in the old order (docs/UI-PLAN.md 3.15; from ui-check.js --write-order)
    (G.WTS_rpOrder = G.WTS_rpOrder || {}).gaslift = [{ title: 'Well, Fluids & Inflow', ids: ['gl_qo', 'gl_qw', 'gl_gor', 'gl_api', 'gl_sgg', 'gl_sgw', 'gl_pr', 'gl_pi', 'gl_dperf', 'gl_dmax', 'gl_tub', 'gl_rough', 'gl_pwh', 'gl_twh', 'gl_bht'] },
        { title: 'Gas Lift System', ids: ['gl_sginj', 'gl_pko', 'gl_pso', 'gl_glr', 'gl_dpv', 'gl_dpdrop', 'gl_gs', 'gl_ftub', 'gl_minsp', 'gl_R'] }];

    // ── Registry (merge, never replace) ──────────────────────────────
    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    G.WTS_calcRegistry.gaslift = {
        key: 'gaslift',
        title: TITLE,
        sub: SUB,
        group: 'Production & Reservoir',
        icon: '&#8593;',
        badge: 'Artificial lift',
        bc: 'dc-b-green',
        hooks: { store: function (rec) { return _K().store('gaslift', rec); } },
        desc: 'Injection-gas gradient, point of injection, gas requirement, unloading-valve spacing and valve schedule with a pressure–depth chart.',
        render: function (body) { return G.renderGasLift(body); }
    };

    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('wts:unit-system-changed', function () {
            var r = _byId('gl_res');
            if (r && r.getAttribute && r.getAttribute('data-done') === '1') G.calcGasLift();
        });
    }
    })(Math, isFinite);
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    if (!G.PRiSM_pvt_correlations || typeof G.WTS_gradient_compute !== 'function' || typeof G.WTS_flowline_march !== 'function') return;
    var fails = [], n = 0;
    function yes(c, what) { n++; if (!c) fails.push(what); }
    // Gas column: exponential with the average Z (independent of the iteration's start)
    var c = G.WTS_gaslift_casingP(1000, 8000, 0.65, 110, 190);
    var b = 0.01875 * 0.65 / (c.z * (150 + 459.67));
    yes(Math.abs(c.p - ((1014.696) * Math.exp(b * 8000) - 14.696)) < 0.02 * (c.p - 1000), 'gas column');
    var ct = G.WTS_gaslift_ct(1000, 160);
    yes(Math.abs(ct.ct - ct.winkler) < 0.02, 'Ct vs Winkler');
    if (fails.length) {
        if (typeof console !== 'undefined') console.error('[gaslift self-test] ' + fails.length + '/' + n + ' FAILED:\n  ' + fails.join('\n  '));
        if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1;
    } else if (typeof console !== 'undefined') {
        console.log('[gaslift self-test] ' + n + '/' + n + ' checks passed');
    }
})();
