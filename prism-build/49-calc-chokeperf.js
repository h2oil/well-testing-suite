// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 plug-in calculator — Choke Performance & Critical Flow (chokeperf)
//
// PURPOSE (roadmap #9, method notes §1.3)
//   One surface bean (choke), sized in 64ths or decimal inches:
//     • critical pressure ratio (p2/p1)c = (2/(k+1))^(k/(k−1)), k = Cp/Cv from
//       the Gas PVT engine (WTS_gaspvt_k) or entered;
//     • dry-gas rate through the bean, subcritical and critical, from the
//       compressible-orifice (isentropic nozzle) equation with a discharge
//       coefficient Cd and Z at upstream conditions (WTS_gaspvt_compute, DAK);
//     • multiphase (gas–liquid) bean correlations of the form
//         q = p1 · S^b / (a · GLR^c)
//       with the published Gilbert, Ros, Baxendell and Achong constants;
//     • a chart of rate vs wellhead pressure for several bean sizes, with the
//       well's wellhead performance curve when the shut-in WHP is given;
//     • a bean-up planning table: next bean → expected rate and WHP.
//
// REFERENCES
//   Gas through a bean — isentropic nozzle flow of a perfect gas with a real-gas
//   Z at upstream conditions (e.g. Guo, Lyons & Ghalambor, Petroleum Production
//   Engineering, 2007, §5.2, Eqs. 5.3–5.8; Beggs, Gas Production Operations,
//   1984, ch. 5):
//       ṁ   = Cd·A·p1·√( 2·gc·M/(Z1·R·T1) · k/(k−1)·(r^(2/k) − r^((k+1)/k)) )
//       q_sc = ṁ / ρ_sc ,  ρ_sc = Pb·M/(R·Tb) ,  r = max(p2/p1, rc)
//   which in field units is
//       q[Mscf/d] = K_G · Cd · A[in²] · p1[psia] · √( k/(k−1)·(r^(2/k) − r^((k+1)/k)) / (γg·T1[°R]·Z1) )
//       K_G = 86.4 · Tb/(144·Pb) · √(2·gc·R/M_air) = 1243.2 at 60 °F / 14.696 psia
//   (Guo et al. round it to 1,248; the sonic form 879·√(2k/(k+1)·…) is the same
//   equation at r = rc: 879·√2 = 1243.1).
//   Critical ratio — (2/(k+1))^(k/(k−1)): 0.5283 for k = 1.4, 0.5457 for k = 1.3.
//   Multiphase bean correlations (critical flow), p1 psig, S bean in 64ths,
//   GLR scf/STB, q gross liquid STB/d — constants as tabulated by Guo et al.
//   (2007) Table 5.1 and Brown & Beggs, The Technology of Artificial Lift
//   Methods, Vol. 1 (1977):
//       Gilbert (1954)   a = 10.01  b = 1.89  c = 0.546   (v3.0: exactly Gilbert's
//                        published q = p1·S^1.89/(435·R^0.546), R in Mscf/bbl, i.e.
//                        a = 435/1000^0.546 = 10.0113 with GLR in scf/STB — the same
//                        form as the host Choke Flow Rates and Dual Choke pages; the
//                        rounded a = 10.00 of the tabulations read 0.11 % high)
//       Ros (1960)       a = 17.40  b = 2.00  c = 0.500
//       Baxendell (1958) a =  9.56  b = 1.93  c = 0.546
//       Achong (1961)    a =  3.82  b = 1.88  c = 0.650
//     Gilbert, W.E. (1954) "Flowing and Gas-Lift Well Performance", API
//     Drilling & Production Practice, 126–157. Ros, N.C.J. (1960) "An Analysis
//     of Critical Simultaneous Gas/Liquid Flow Through a Restriction", Appl.
//     Sci. Res. 9, 374. Baxendell, P.B. (1958) and Achong, I. (1961) "Revised
//     Bean Performance Formula for Lake Maracaibo Wells" (company reports, as
//     tabulated in the references above).
//     Validity: critical flow through the bean — Gilbert: upstream pressure at
//     least 1.7 × downstream (p2/p1 ≤ 0.588, absolute).
//   Bean-up (Gilbert 1954 graphical method: the new rate is where the bean
//   performance line crosses the wellhead performance curve):
//     gas     wellhead back-pressure curve q = Cw·(pws² − pwh²)^n (Rawlins &
//             Schellhardt 1936 form written at the wellhead, psia), Cw from
//             the current point;
//     liquid  straight wellhead performance line from the shut-in WHP through
//             the current point (psig): pwh = pws − (pws − p1)·q/q0.
//   A measured current rate, when given, tunes the bean equation by
//   f = q_measured / q_calculated and is carried to the next beans.
//
// UNITS
//   Field units in and out (psig, °F, Mscf/d, STB/d, scf/STB). Standard gas
//   volumes at the app standard-conditions setting (WTS_baseConditions;
//   calculator default 60 °F / 14.696 psia). Bean sizes stay in 64ths and
//   inches (mm shown in Metric mode).
//
// PUBLIC API (window.*)
//   renderChokePerf(body)          paints the page into #pgBody
//   calcChokePerf()                reads the DOM, validates, computes, renders
//   WTS_chokeperf_compute(input)   pure → {ok, …} | {ok:false, errors[], keys[], bad[]}
//   WTS_chokeperf_criticalRatio(k)
//   WTS_chokeperf_gasRate({s64, cd, p1a, p2a, tR, sg, k, z, Tb_R, Pb})   Mscf/d
//   WTS_chokeperf_multiphaseRate(corrKey, p1psig, s64, glr)                STB/d
//   WTS_chokeperf_CORR             correlation constants {key: {name, a, b, c}}
//   WTS_chokeperf_BEANS            standard bean sizes, 64ths
//   WTS_chokeperf_sachdeva({s64, cd, p1a, p2a, x1, rhoL, rhoG1, k, sg, cL})   Sachdeva et al. (1986) continuous two-phase
//                                  model → {ok, yc, y, critical, regime, G lbm/ft²s, w lbm/s, n, it, converged} (A2, provisional)
//   WTS_chokeperf_liquidCv({cv | s64 + cd, sg, dp_psi | q_bpd})            liquid valve-coefficient law → {ok, cv, q_bpd, dp_psi}
//   WTS_chokeperf_liquidLimit({s64 | d2, cd, wc, dp_psi})   the same bean with liquid alone, BPD: the upper limit of the bean correlations (6.6)
//   WTS_chokeperf_limitText({name, q, lim, glr, crit, more})   the ⚠ line for a correlation above that limit
//                                  WTS_chokeperf_compute puts the limit in only with input.limit === true (this page; other callers keep their numbers)
//   WTS_chokeperf_SACHDEVA         {cd 0.75, cL, maxIt 30, verified:false, label, range}
//
// STATE
//   WTS_state.chokeperf = {ok, fluid, s64, sizeIn, q, qOil, rc, ratio, critical, k, z, f, beanUp[], ts}
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;
    // 4.6.1 (performance, results unchanged): the module body runs in an inner function that receives Math / isFinite as
    // parameters (the same global objects), so its hot loops read a local binding instead of a global name lookup per call
    (function (Math, isFinite) {

    // ── Constants ────────────────────────────────────────────────────
    var PATM = 14.696;                 // psia
    var RANKINE = 459.67;
    var GC = 32.174;                   // lbm·ft/(lbf·s²)
    var R_FT_LBF = 1545.35;            // ft·lbf/(lb-mol·°R)
    var MW_AIR = 28.9647;              // lb/lb-mol
    var GILBERT_CRIT = 0.588;          // p2/p1 (absolute) for critical multiphase flow — Gilbert (1954): p1 ≥ 1.7·p2
    var CORR = {
        gilbert:   { key: 'gilbert',   name: 'Gilbert (1954)',   a: 435 / Math.pow(1000, 0.546), b: 1.89, c: 0.546 },   // = 435·(GLR/1000)^0.546
        ros:       { key: 'ros',       name: 'Ros (1960)',       a: 17.40, b: 2.00, c: 0.500 },
        baxendell: { key: 'baxendell', name: 'Baxendell (1958)', a: 9.56,  b: 1.93, c: 0.546 },
        achong:    { key: 'achong',    name: 'Achong (1961)',    a: 3.82,  b: 1.88, c: 0.650 }
    };
    var CORR_KEYS = ['gilbert', 'ros', 'baxendell', 'achong'];
    // Standard positive / adjustable bean sizes, 64ths of an inch.
    var BEANS = [4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 32, 34, 36, 40, 44, 48, 52, 56, 60, 64, 72, 80, 88, 96, 104, 112, 120, 128];
    var N_BEANUP = 4;

    // ── Helpers ──────────────────────────────────────────────────────
    function _byId(id) { return (typeof document !== 'undefined') ? document.getElementById(id) : null; }
    function _num(id) { var e = _byId(id); if (!e) return NaN; var s = String(e.value).trim(); return s === '' ? NaN : parseFloat(s); }
    function _str(id) { var e = _byId(id); return e ? String(e.value) : ''; }
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _opt(x) { return (x === '' || x == null) ? NaN : Number(x); }
    function _fmt(v, d) {
        if (v == null || !isFinite(v)) return '—';
        return (G.WTS_fmtNum ? G.WTS_fmtNum(v, (d == null ? 2 : d), (d == null ? 2 : d)) : Number(v).toLocaleString(undefined, { minimumFractionDigits: (d == null ? 2 : d), maximumFractionDigits: (d == null ? 2 : d) }));
    }
    function _metric() { var U = G.WTS_units; return !!(U && U.getSystem && U.getSystem() === 'metric' && U.format); }
    function _u(v, cat, d, impLabel, dMet) {
        if (v == null || !isFinite(v)) return '—';
        if (_metric()) { var f = G.WTS_units.format(v, cat); return _fmt(f.value, dMet == null ? d : dMet) + ' ' + f.label; }
        return _fmt(v, d) + ' ' + impLabel;
    }
    function _dv(v, cat) { return _metric() ? G.WTS_units.format(v, cat).value : v; }
    function _lab(cat, impLabel) { return _metric() ? G.WTS_units.format(1, cat).label : impLabel; }
    function _tag(map) { var U = G.WTS_units; if (!U || !U.tagInput) return; for (var id in map) U.tagInput(id, map[id]); }
    function _canon(fn) { var U = G.WTS_units; return (U && U.runCanonical) ? U.runCanonical(fn) : fn(); }
    function _basis() {
        var B = G.WTS_baseConditions;
        if (B && typeof B.resolve === 'function') { try { var b = B.resolve(60, PATM); if (b && b.Tb_R > 0 && b.Pb_psia > 0) return b; } catch (e) { /* fall through */ } }
        return { Tb_F: 60, Tb_R: 519.67, Pb_psia: PATM, label: '60 °F / 14.696 psia', fromSetting: false };
    }
    function _size(s64) {
        var inch = s64 / 64;
        return s64.toFixed(Math.abs(s64 - Math.round(s64)) < 1e-9 ? 0 : 1) + '/64" (' + inch.toFixed(4) + '"' + (_metric() ? ', ' + _fmt(inch * 25.4, 2) + ' mm' : '') + ')';
    }

    // ── Pure compute ─────────────────────────────────────────────────
    function criticalRatio(k) { return Math.pow(2 / (k + 1), k / (k - 1)); }

    // K_G of the field-unit compressible-orifice equation (see header).
    function gasConst(Tb_R, Pb) { return 86.4 * Tb_R / (144 * Pb) * Math.sqrt(2 * GC * R_FT_LBF / MW_AIR); }

    // Dry-gas rate (Mscf/d at Tb/Pb) through a bean of s64/64 in, Cd, upstream
    // p1a psia, downstream p2a psia, T1 °R, gravity sg, Cp/Cv k, Z at upstream.
    function gasRate(o) {
        var k = o.k, rc = criticalRatio(k);
        var r = Math.max(o.p2a / o.p1a, rc);
        if (r >= 1) return 0;
        var br = k / (k - 1) * (Math.pow(r, 2 / k) - Math.pow(r, (k + 1) / k));
        if (!(br > 0)) return 0;
        var d = o.s64 / 64, A = Math.PI / 4 * d * d;
        var Tb = o.Tb_R > 0 ? o.Tb_R : 519.67, Pb = o.Pb > 0 ? o.Pb : PATM;
        return gasConst(Tb, Pb) * o.cd * A * o.p1a * Math.sqrt(br / (o.sg * o.tR * o.z));
    }

    // Gross liquid rate STB/d, p1 psig, S 64ths, GLR scf/STB.
    function multiphaseRate(key, p1, s64, glr) {
        var c = CORR[key];
        if (!c || !(glr > 0)) return NaN;
        return p1 * Math.pow(s64, c.b) / (c.a * Math.pow(glr, c.c));
    }

    // ── Sachdeva et al. (1986) continuous two-phase choke model (Well Performance A2, WP15; docs/WELL-PERFORMANCE-PLAN.md §4.7) ──
    // Sachdeva, R., Schmidt, Z., Brill, J.P., Blais, R.M. (1986) "Two-Phase Flow Through Chokes", SPE 15657; as presented in
    // Brill & Mukherjee, Multiphase Flow in Wells (1999), choke chapter. One model on both sides of the critical ratio:
    //   critical ratio y_c (implicit; fixed point, ≤ 30 iterations):
    //     y = { k/(k−1) + (1−x1)·v_L·(1−y) / (x1·v_G1) } / { k/(k−1) + n/2 + n·(1−x1)·v_L / (x1·v_G2) + (n/2)·[(1−x1)·v_L / (x1·v_G2)]² }
    //         raised to the power k/(k−1),   v_G2 = v_G1·y^(−1/k),
    //     n = 1 + x1·(Cp − Cv) / (x1·Cv + (1−x1)·C_L)   (polytropic exponent of the mixture; Cp − Cv = R/M, Cv = (R/M)/(k−1))
    //   mass flux at y = max(p2/p1, y_c):
    //     G2 = Cd·√{ 2·g_c·144·p1·ρ_m2²·[ (1−x1)·(1−y)/ρ_L + x1·k/(k−1)·(v_G1 − y·v_G2) ] }   lbm/(ft²·s),
    //     1/ρ_m2 = x1·v_G2 + (1−x1)/ρ_L
    //   units: p1 psia (×144 → lbf/ft²), g_c 32.174 lbm·ft/(lbf·s²), ρ lbm/ft³, v ft³/lbm, C_L / Cp / Cv Btu/(lbm·°F); w = G2·A2 lbm/s,
    //   A2 = π·d²/4 ft² (d = s64/64 in). Limits: x1 = 1 → the isentropic gas nozzle and y_c = (2/(k+1))^(k/(k−1)) exactly;
    //   x1 = 0 → the incompressible orifice Cd·A·√(2·g_c·144·ρ_L·Δp) (no critical flow, y_c = 0).
    //   Cd default 0.75 (to verify, plan Appendix B). Verified: false — no published example checked (owner Q9), so the model is
    //   labelled provisional and is never a default (D17).
    var SACH = { cd: 0.75, cL: 0.5, maxIt: 30, tol: 1e-10, R_BTU: 1.98588, verified: false,
                 label: 'Sachdeva et al. (1986)', range: { beanMin: 8, beanMax: 40 } };
    function _sachYc(x1, vL, vG1, k, n) {
        if (!(x1 > 0)) return { yc: 0, it: 0, converged: true };
        var kk = k / (k - 1), a = (1 - x1) * vL / x1, it = 0, conv = false;
        var F = function (y) {
            it++;
            var vG2 = vG1 * Math.pow(y, -1 / k), b = a / vG2;
            var num = kk + a * (1 - y) / vG1, den = kk + n / 2 + n * b + (n / 2) * b * b;
            var yn = Math.pow(num / den, kk);
            return (yn > 0 && yn < 1) ? yn : Math.min(Math.max(yn, 1e-6), 1 - 1e-9);
        };
        // the fixed point y = F(y) of the published equation, found as the root of g(y) = F(y) − y: g > 0 as y → 0 and g(1) = F(1) − 1 < 0,
        // so it is bracketed on (0, 1); regula falsi (Illinois) on u = ln y converges in ≤ 30 evaluations over the whole input range (the
        // plain iteration y ← F(y) creeps when the gas fraction is small). Every F evaluation counts as one iteration.
        var ua = Math.log(1e-9), ub = Math.log(1 - 1e-12), ga = F(Math.exp(ua)) - Math.exp(ua), gb = F(Math.exp(ub)) - Math.exp(ub), side = 0, u = ub;
        if (!(ga > 0)) return { yc: Math.exp(ua), it: it, converged: true };
        if (!(gb < 0)) return { yc: Math.exp(ub), it: it, converged: true };
        while (it < SACH.maxIt) {
            u = (ua * gb - ub * ga) / (gb - ga);
            var yy = Math.exp(u), gu = F(yy) - yy;
            if (Math.abs(gu) < SACH.tol || Math.abs(ub - ua) < SACH.tol) { conv = true; break; }
            if ((gu > 0) === (ga > 0)) { ua = u; ga = gu; if (side === 1) gb /= 2; side = 1; }
            else { ub = u; gb = gu; if (side === -1) ga /= 2; side = -1; }
        }
        return { yc: Math.exp(u), it: it, converged: conv };
    }
    // o = {s64 | d_in, cd, p1a, p2a, x1 (free-gas mass fraction at the inlet), rhoL, rhoG1 (lbm/ft³ at p1), k, sg (gas), cL}
    function sachdeva(o) {
        o = o || {};
        var errs = [];
        var d = _fin(o.d_in) ? o.d_in : (_fin(o.s64) ? o.s64 / 64 : NaN), cd = _fin(o.cd) && o.cd > 0 ? o.cd : SACH.cd;
        var p1 = o.p1a, p2 = o.p2a, x1 = o.x1, rL = o.rhoL, rG = o.rhoG1, k = _fin(o.k) ? o.k : 1.28, sg = _fin(o.sg) && o.sg > 0 ? o.sg : 0.65;
        var cL = _fin(o.cL) && o.cL > 0 ? o.cL : SACH.cL;
        if (!(d > 0)) errs.push('bean size needed');
        if (!(p1 > 0) || !(p2 > 0)) errs.push('upstream and downstream pressures needed (psia)');
        if (!(x1 >= 0 && x1 <= 1)) errs.push('gas mass fraction must be 0–1');
        if (x1 < 1 && !(rL > 0)) errs.push('liquid density needed');
        if (x1 > 0 && !(rG > 0)) errs.push('gas density needed');
        if (!(k > 1 && k < 2)) errs.push('Cp/Cv must be between 1 and 2');
        if (errs.length) return { ok: false, errors: errs, warnings: [] };
        var vL = x1 < 1 ? 1 / rL : 0, vG1 = x1 > 0 ? 1 / rG : 0;
        var Rm = SACH.R_BTU / (MW_AIR * sg), cv = Rm / (k - 1);
        var n = x1 > 0 ? 1 + x1 * Rm / (x1 * cv + (1 - x1) * cL) : 1;
        var Y = _sachYc(x1, vL, vG1, k, n);
        var yAct = p2 / p1, crit = yAct <= Y.yc, y = Math.min(Math.max(yAct, Y.yc), 1);
        var A = Math.PI / 4 * (d / 12) * (d / 12), G2 = 0;
        if (y < 1) {
            var vG2 = x1 > 0 ? vG1 * Math.pow(y, -1 / k) : 0;
            var rhoM2 = 1 / (x1 * vG2 + (1 - x1) * vL);
            var e = (1 - x1) * (1 - y) * vL + (x1 > 0 ? x1 * k / (k - 1) * (vG1 - y * vG2) : 0);
            G2 = e > 0 ? cd * Math.sqrt(2 * GC * 144 * p1 * rhoM2 * rhoM2 * e) : 0;
        }
        return { ok: true, yc: Y.yc, y: y, ratio: yAct, critical: crit, regime: crit ? 'critical' : 'subcritical', G: G2, w: G2 * A, area_ft2: A, n: n,
                 it: Y.it, converged: Y.converged, cd: cd, errors: [], warnings: Y.converged ? [] : ['the critical-ratio fixed point did not converge in ' + SACH.maxIt + ' iterations'] };
    }
    // Liquid through a bean: the valve-coefficient law q = 34.2857·Cv·√(Δp/SG) bbl/d (Cv in US gal/min at 1 psi, SG water = 1), with the
    // bean's Cv = (1022.7/34.2857)·Cd·d² (d in): the incompressible orifice of 49-calc-wp-system.js (q = 1022.7·Cd·d²·√(Δp/SG) bbl/d).
    // o = {cv | s64 | d_in (+ cd, default 0.85), sg, dp_psi | q_bpd} → {ok, cv, d_in, q_bpd, dp_psi}
    var LIQ_BPD = 1022.7, GPM_BPD = 34.2857;
    function liquidCv(o) {
        o = o || {};
        var sg = _fin(o.sg) && o.sg > 0 ? o.sg : NaN, cd = _fin(o.cd) && o.cd > 0 ? o.cd : 0.85;
        var d = _fin(o.d_in) ? o.d_in : (_fin(o.s64) ? o.s64 / 64 : NaN);
        var cv = _fin(o.cv) && o.cv > 0 ? o.cv : (d > 0 ? LIQ_BPD / GPM_BPD * cd * d * d : NaN);
        if (!(cv > 0)) return { ok: false, errors: ['a valve coefficient Cv or a bean size is needed'], warnings: [] };
        if (!(sg > 0)) return { ok: false, errors: ['the liquid specific gravity is needed'], warnings: [] };
        var out = { ok: true, cv: cv, d_in: d > 0 ? d : null, sg: sg, errors: [], warnings: [] };
        if (_fin(o.dp_psi)) { out.dp_psi = Math.max(0, o.dp_psi); out.q_bpd = GPM_BPD * cv * Math.sqrt(out.dp_psi / sg); }
        else if (_fin(o.q_bpd)) { out.q_bpd = Math.max(0, o.q_bpd); out.dp_psi = sg * Math.pow(out.q_bpd / (GPM_BPD * cv), 2); }
        else return { ok: false, errors: ['either the pressure drop or the rate is needed'], warnings: [] };
        return out;
    }

    // 6.6: gas in the stream can only lower the liquid rate, so no correlation may give more than the bean passes as liquid alone at the same
    // pressure drop: q = 1022.7·Cd·d²·√(Δp/SG). SG 0.85 for the oil and 1.0 for the water by the water cut; Cd at least 0.85, so that no valid
    // rate is cut. An upper limit, not a rate: used where the gas-liquid ratio is below the range of the correlations.
    function liquidLimit(o) {
        var wc = _fin(o.wc) ? Math.min(Math.max(o.wc, 0), 100) / 100 : 0;
        var r = liquidCv({ d_in: o.d2 > 0 ? Math.sqrt(o.d2) : o.s64 / 64, cd: Math.max(0.85, _fin(o.cd) ? o.cd : 0), sg: 0.85 * (1 - wc) + wc, dp_psi: o.dp_psi });
        return r.ok ? r.q_bpd : NaN;
    }
    function limitText(o) {
        var q = function (v) { return _u(v, 'liquidRate', 0, 'BPD', 1); };
        return o.name + ' gives ' + q(o.q) + ', but this bean passes no more than ' + q(o.lim) + ' even as liquid alone. ' +
            (o.crit === false ? 'The correlation does not hold at this pressure drop' : 'The gas-liquid ratio of ' + _u(o.glr, 'gor', 0, 'scf/STB', 1) + ' is below the range of the correlation') +
            ': take ' + q(o.lim) + ' as the upper limit.' + (o.more ? ' ' + o.more : '');
    }

    function _nextBeans(s64) {
        var up = [], below = null;
        for (var i = 0; i < BEANS.length; i++) {
            if (BEANS[i] > s64 + 1e-9 && up.length < N_BEANUP) up.push(BEANS[i]);
            if (BEANS[i] < s64 - 1e-9) below = BEANS[i];
        }
        return { up: up, below: below };
    }

    function compute(input) {
        var i = input || {};
        var fluid = i.fluid === 'liquid' ? 'liquid' : 'gas';
        var s64 = Number(i.s64), p1 = Number(i.p1), p2 = _opt(i.p2);
        var tF = _opt(i.t), sg = _opt(i.sg), cd = _opt(i.cd);
        var co2 = _fin(_opt(i.co2)) ? Number(i.co2) : 0, h2s = _fin(_opt(i.h2s)) ? Number(i.h2s) : 0, n2 = _fin(_opt(i.n2)) ? Number(i.n2) : 0;
        var kIn = _opt(i.k), zIn = _opt(i.z);
        var glr = _opt(i.glr), wc = _fin(_opt(i.wc)) ? Number(i.wc) : 0;
        var corrKey = CORR[i.corr] ? i.corr : 'gilbert';
        var pws = _opt(i.pws), qm = _opt(i.qm), nBp = _fin(_opt(i.n)) ? Number(i.n) : 1;
        var errors = [], keys = [], bad = [];
        function err(k, m) { errors.push(m); keys.push(k); if (bad.indexOf(k) === -1) bad.push(k); }
        // 5.0 (audit metering-r06): local atmospheric pressure (psia, 4–16) for gauge → absolute; blank / absent = 14.696 (the old rule).
        // The base pressure of the standard volume (basis.Pb_psia) is a separate setting and is not changed by it.
        var patmIn = _opt(i.patm), pA = PATM;
        if (_fin(patmIn)) { if (patmIn >= 4 && patmIn <= 16) pA = Number(patmIn); else err('patm', 'Local atmospheric pressure must be between 4 and 16 psia (or leave it blank for 14.696).'); }

        if (!(_fin(s64) && s64 >= 2 && s64 <= 192)) err('size', 'Bean size must be between 2/64" and 192/64" (0.031" to 3").');
        if (!(_fin(p1) && p1 > 0 && p1 <= 20000)) err('p1', 'Upstream (wellhead) pressure must be above 0 and no more than 20,000 psig.');
        if (fluid === 'gas') {
            if (!(_fin(p2) && p2 > -pA)) err('p2', 'Downstream pressure is required for gas and must be above full vacuum (−' + _fmt(pA, 3) + ' psig).');
            else if (_fin(p1) && !(p2 < p1)) err('p2', 'Downstream pressure must be below the upstream pressure.');
            if (!(_fin(tF) && tF >= -40 && tF <= 400)) err('t', 'Upstream temperature must be between −40 and 400 °F.');
            if (!(_fin(sg) && sg >= 0.55 && sg <= 3)) err('sg', 'Gas gravity must be between 0.55 and 3.0 (air = 1).');
            if (!(_fin(cd) && cd >= 0.5 && cd <= 1.2)) err('cd', 'Discharge coefficient Cd must be between 0.5 and 1.2.');
            if (!(co2 >= 0 && co2 < 100 && h2s >= 0 && h2s < 100 && n2 >= 0 && n2 < 100 && co2 + h2s + n2 < 95)) err('co2', 'CO2, H2S and N2 must each be 0–100 mol % and total below 95 %.');
            if (_fin(kIn) && !(kIn > 1 && kIn <= 1.67)) err('k', 'Cp/Cv (k) must be above 1.0 and no more than 1.67 (or leave blank to calculate it).');
            if (_fin(zIn) && !(zIn >= 0.2 && zIn <= 2)) err('z', 'Z must be between 0.2 and 2.0 (or leave blank to calculate it).');
            if (_fin(nBp) && !(nBp >= 0.5 && nBp <= 1)) err('n', 'Back-pressure exponent n must be between 0.5 and 1.0.');
        } else {
            if (_fin(p2) && !(p2 > -pA && p2 < p1)) err('p2', 'Downstream pressure must be above full vacuum and below the upstream pressure (or leave it blank).');
            if (!(_fin(glr) && glr >= 10 && glr <= 100000)) err('glr', 'Gas–liquid ratio must be between 10 and 100,000 scf/STB.');
            if (!(wc >= 0 && wc < 100)) err('wc', 'Water cut must be at least 0 and below 100 %.');
        }
        if (_fin(pws) && _fin(p1) && !(pws > p1)) err('pws', 'Shut-in wellhead pressure must be above the flowing (upstream) pressure (or leave it blank).');
        if (_fin(pws) && !(pws <= 20000)) err('pws', 'Shut-in wellhead pressure must be no more than 20,000 psig.');
        if (_fin(qm) && !(qm > 0)) err('qm', 'Measured rate must be above 0 (or leave it blank).');
        if (errors.length) return { ok: false, errors: errors, keys: keys, bad: bad };

        var nb = _nextBeans(s64);
        var out = { ok: true, fluid: fluid, s64: s64, sizeIn: s64 / 64, areaIn2: Math.PI / 4 * Math.pow(s64 / 64, 2), p1: p1, p2: _fin(p2) ? p2 : null,
            pws: _fin(pws) ? pws : null, qm: _fin(qm) ? qm : null, patm: pA, warnings: [], beanUp: [], chartBeans: [] };
        out.chartBeans = (nb.below != null ? [nb.below] : []).concat([s64], nb.up.slice(0, 3));

        if (fluid === 'gas') {
            var basis = _basis();
            var TR = tF + RANKINE, p1a = p1 + pA, p2a = p2 + pA;
            // k and Z: entered, or from the Gas PVT engine (Sutton + Kay + Wichert–Aziz, DAK Z; ideal-gas Cp°/Cv°).
            var pvt = null, L = G.PRiSM_pvt_correlations;
            var needPvt = !_fin(kIn) || !_fin(zIn);
            if (needPvt) {
                if (typeof G.WTS_gaspvt_compute !== 'function' || !L) {
                    return { ok: false, keys: ['k'], bad: ['k', 'z'], errors: ['The Gas PVT engine is not loaded: enter Cp/Cv (k) and Z.'] };
                }
                pvt = G.WTS_gaspvt_compute({ sg: sg, p: p1a, t: tF, co2: co2, h2s: h2s, n2: n2 });
                if (!pvt.ok) return { ok: false, keys: pvt.keys || [], bad: (pvt.bad || []).map(function (b) { return b === 'p' ? 'p1' : b; }), errors: pvt.errors.slice() };
            }
            var k = _fin(kIn) ? kIn : pvt.k;
            var zAt = _fin(zIn) ? function () { return zIn; } : function (pa) { return L.Z_dranchukAbouKassem(TR / pvt.Tpc, pa / pvt.Ppc); };
            var z1 = _fin(zIn) ? zIn : pvt.z;
            var rc = criticalRatio(k), ratio = p2a / p1a;
            function qc(s, pa, f) {
                return (f || 1) * gasRate({ s64: s, cd: cd, p1a: pa, p2a: p2a, tR: TR, sg: sg, k: k, z: zAt(pa), Tb_R: basis.Tb_R, Pb: basis.Pb_psia });
            }
            var q = gasRate({ s64: s64, cd: cd, p1a: p1a, p2a: p2a, tR: TR, sg: sg, k: k, z: z1, Tb_R: basis.Tb_R, Pb: basis.Pb_psia });
            var qCrit = gasRate({ s64: s64, cd: cd, p1a: p1a, p2a: 0, tR: TR, sg: sg, k: k, z: z1, Tb_R: basis.Tb_R, Pb: basis.Pb_psia });
            var f = _fin(qm) ? qm / q : 1;
            Object.assign(out, {
                k: k, kSrc: _fin(kIn) ? 'input' : 'gaspvt', z: z1, zSrc: _fin(zIn) ? 'input' : 'gaspvt',
                rc: rc, ratio: ratio, critical: ratio <= rc, q: q, qCrit: qCrit, f: f, q0: _fin(qm) ? qm : q,
                p2CritMax: rc * p1a - pA, KG: gasConst(basis.Tb_R, basis.Pb_psia), basis: basis, tF: tF, sg: sg, cd: cd, n: nBp
            });
            if (_fin(qm) && (f < 0.7 || f > 1.3)) out.warnings.push('Measured rate is ' + _fmt(100 * (f - 1), 0) + ' % off the bean equation: check the bean size, Cd, erosion of the bean, or liquid loading.');
            // Bean-up: wellhead back-pressure curve through the current point.
            if (_fin(pws)) {
                var pwsa = pws + pA, q0 = out.q0;
                var Cw = q0 / Math.pow(pwsa * pwsa - p1a * p1a, nBp);
                out.Cw = Cw;
                var qw = function (pa) { return pa >= pwsa ? 0 : Cw * Math.pow(pwsa * pwsa - pa * pa, nBp); };
                out.qwAt = qw;
                nb.up.forEach(function (s) {
                    var lo = p2a, hi = pwsa;
                    for (var it = 0; it < 100; it++) { var m = (lo + hi) / 2; if (qc(s, m, f) > qw(m)) hi = m; else lo = m; }
                    var pwh = (lo + hi) / 2, qn = qw(pwh);
                    out.beanUp.push({ s64: s, q: qn, pwh: pwh - pA, dqPct: 100 * (qn / q0 - 1), critical: p2a / pwh <= rc });
                });
            } else {
                nb.up.forEach(function (s) {
                    var qn = qc(s, p1a, f);
                    out.beanUp.push({ s64: s, q: qn, pwh: null, dqPct: 100 * (qn / out.q0 - 1), critical: ratio <= rc });
                });
            }
            out.qcAt = function (s, pwhG) { return qc(s, pwhG + pA, f); };
            out.pMin = p2;
        } else {
            var rates = {}, table = [];
            CORR_KEYS.forEach(function (key) {
                var qq = multiphaseRate(key, p1, s64, glr);
                rates[key] = qq;
                table.push({ key: key, name: CORR[key].name, a: CORR[key].a, b: CORR[key].b, c: CORR[key].c, q: qq, qOil: qq * (1 - wc / 100) });
            });
            var qSel = rates[corrKey], fl = _fin(qm) ? qm / qSel : 1;
            var qMin = Math.min.apply(null, CORR_KEYS.map(function (k2) { return rates[k2]; }));
            var qMax = Math.max.apply(null, CORR_KEYS.map(function (k2) { return rates[k2]; }));
            var ratioL = _fin(p2) ? (p2 + pA) / (p1 + pA) : null;
            var Kof = function (s) { return fl * Math.pow(s, CORR[corrKey].b) / (CORR[corrKey].a * Math.pow(glr, CORR[corrKey].c)); };
            Object.assign(out, {
                corr: corrKey, corrName: CORR[corrKey].name, glr: glr, wc: wc, table: table, rates: rates,
                q: qSel, qOil: qSel * (1 - wc / 100), f: fl, q0: _fin(qm) ? qm : qSel, spreadPct: 100 * (qMax / qMin - 1),
                rc: GILBERT_CRIT, ratio: ratioL, critical: ratioL == null ? null : ratioL <= GILBERT_CRIT,
                p2CritMax: GILBERT_CRIT * (p1 + pA) - pA
            });
            if (_fin(qm) && (fl < 0.7 || fl > 1.3)) out.warnings.push('Measured rate is ' + _fmt(100 * (fl - 1), 0) + ' % off ' + CORR[corrKey].name + ': the correlation constants are field fits — tuning is applied to the bean-up.');
            // 6.6: the upper limit (option: only this page asks for it). A measured rate above it says that this bean passes more: the limit goes up with it.
            var lim = i.limit === true ? function (s, pw) { return liquidLimit({ s64: s, wc: wc, dp_psi: Math.max(0, pw - (_fin(p2) ? p2 : 0)) }); } : null, lim1 = lim ? lim(s64, p1) : Infinity, up = 1;
            if (qSel > lim1) {
                out.limited = true; out.qCorr = qSel; out.q = lim1; out.qOil = lim1 * (1 - wc / 100); if (!_fin(qm)) out.q0 = lim1;
            }
            if (lim && _fin(qm) && qm > lim1) up = qm / lim1;
            var most = function (s, pw) { return lim ? up * lim(s, pw) : Infinity; };
            if (_fin(pws)) {
                var q0l = out.q0;
                nb.up.forEach(function (s) {
                    // Straight wellhead line through (0, pws) and (q0, p1) meets q = K(S)·pwh:
                    //   pwh = q0·pws / (K(S)·(pws − p1) + q0)
                    var K = Kof(s), pwhN = q0l * pws / (K * (pws - p1) + q0l), qn = K * pwhN, cut = qn > most(s, pwhN);
                    if (cut) {      // where the wellhead line meets the lower of the correlation and the limit
                        var lo = pwhN, hi = pws;
                        for (var it = 0; it < 100; it++) { var m = (lo + hi) / 2; if (Math.min(K * m, most(s, m)) > q0l * (pws - m) / (pws - p1)) hi = m; else lo = m; }
                        pwhN = (lo + hi) / 2; qn = q0l * (pws - pwhN) / (pws - p1);
                    }
                    out.beanUp.push({ s64: s, q: qn, qOil: qn * (1 - wc / 100), pwh: pwhN, limited: cut, dqPct: 100 * (qn / q0l - 1),
                        critical: _fin(p2) ? (p2 + pA) / (pwhN + pA) <= GILBERT_CRIT : null });
                });
                out.qwAt = function (pwhG) { return pwhG >= pws ? 0 : q0l * (pws - pwhG) / (pws - p1); };
            } else {
                nb.up.forEach(function (s) {
                    var qn = Kof(s) * p1, cut = qn > most(s, p1);
                    if (cut) qn = most(s, p1);
                    out.beanUp.push({ s64: s, q: qn, qOil: qn * (1 - wc / 100), pwh: null, limited: cut, dqPct: 100 * (qn / out.q0 - 1), critical: out.critical });
                });
            }
            out.qcAt = function (s, pwhG) { return lim ? Math.min(Kof(s) * pwhG, most(s, pwhG)) : Kof(s) * pwhG; };
            out.pMin = 0;
        }
        if (!nb.up.length) out.warnings.push('The bean is at or above the largest standard size (128/64"): no bean-up rows.');
        if (!_fin(pws)) out.warnings.push('Shut-in WHP not given: bean-up rates are at the current WHP (an upper bound; the WHP falls as the rate rises).');
        return out;
    }

    G.WTS_chokeperf_compute = compute;
    G.WTS_chokeperf_criticalRatio = criticalRatio;
    G.WTS_chokeperf_gasRate = gasRate;
    G.WTS_chokeperf_multiphaseRate = multiphaseRate;
    G.WTS_chokeperf_CORR = CORR;
    G.WTS_chokeperf_BEANS = BEANS.slice();
    G.WTS_chokeperf_sachdeva = sachdeva;
    G.WTS_chokeperf_liquidCv = liquidCv;
    G.WTS_chokeperf_liquidLimit = liquidLimit;
    G.WTS_chokeperf_limitText = limitText;
    G.WTS_methods = G.WTS_methods || { queue: [] };
    (G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); })({
        key: 'choke.limit.liquid', module: 'chokeperf', title: 'Upper limit of the bean correlations: the bean with liquid alone', status: 'assumption', kind: 'assumption',
        source: 'incompressible orifice, Cd 0.85, SG 0.85 for oil and 1.0 for water', test: null, usedBy: ['chokeperf', 'choke', 'chokeflow'], isDefault: true,
        note: '49-calc-chokeperf.js WTS_chokeperf_liquidLimit: an upper limit where the gas-liquid ratio is below the range of the correlations, not a rate' });
    G.WTS_chokeperf_SACHDEVA = { cd: SACH.cd, cL: SACH.cL, maxIt: SACH.maxIt, verified: SACH.verified, label: SACH.label, range: { beanMin: SACH.range.beanMin, beanMax: SACH.range.beanMax } };

    // ── Page ─────────────────────────────────────────────────────────
    var TITLE = 'Choke Performance & Critical Flow';
    var SUB = 'Critical pressure ratio, gas and multiphase flow through a bean (Gilbert, Ros, Baxendell, Achong), rate vs WHP for several beans and bean-up planning';
    var UNITS = {
        ck_p1: 'pressureG', ck_p2: 'pressureG', ck_patm: 'pressureBase', ck_t: 'temperature', ck_sg: 'sg',
        ck_co2: 'percent', ck_h2s: 'percent', ck_n2: 'percent',
        ck_glr: 'gor', ck_wc: 'percent', ck_pws: 'pressureG', ck_qmg: 'gasRateSmall', ck_qml: 'liquidRate'
    };
    var IDS = { size: 'ck_size', p1: 'ck_p1', p2: 'ck_p2', t: 'ck_t', sg: 'ck_sg', cd: 'ck_cd', co2: 'ck_co2', h2s: 'ck_h2s', n2: 'ck_n2',
        k: 'ck_k', z: 'ck_z', n: 'ck_n', patm: 'ck_patm', glr: 'ck_glr', wc: 'ck_wc', pws: 'ck_pws', qm: 'ck_qmg', qmL: 'ck_qml' };
    var GAS_ONLY = ['ck_t', 'ck_sg', 'ck_cd', 'ck_co2', 'ck_h2s', 'ck_n2', 'ck_k', 'ck_z', 'ck_n', 'ck_qmg'];
    var LIQ_ONLY = ['ck_glr', 'ck_wc', 'ck_corr', 'ck_qml'];
    // Validation messages in the display system (limits are imperial).
    var MSG = {
        p1: function () { return 'Upstream (wellhead) pressure must be above 0 and no more than ' + _u(20000, 'pressureG', 0, 'psig') + '.'; },
        t: function () { return 'Upstream temperature must be between ' + _u(-40, 'temperature', 0, '°F') + ' and ' + _u(400, 'temperature', 0, '°F') + '.'; },
        glr: function () { return 'Gas–liquid ratio must be between ' + _u(10, 'gor', 0, 'scf/STB', 1) + ' and ' + _u(100000, 'gor', 0, 'scf/STB') + '.'; }
    };

    function _fg(id, label, val, extra, hint) {
        return '<div class="fg-item" id="' + id + '_fg"><label for="' + id + '">' + label + '</label>' +
            '<input type="number" id="' + id + '" value="' + val + '" step="any"' + (extra || '') + '>' +
            (hint ? '<span style="font-size:10px;color:var(--text3)">' + hint + '</span>' : '') + '</div>';
    }
    function _sel(id, label, opts) {
        return '<div class="fg-item" id="' + id + '_fg"><label for="' + id + '">' + label + '</label><select id="' + id + '">' +
            opts.map(function (o) { return '<option value="' + o[0] + '"' + (o[2] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></div>';
    }
    function _row(l, v) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    function _ok(t) { return '<div style="color:var(--green)">✓ ' + t + '</div>'; }
    function _warn(t) { return '<div style="color:var(--yellow)">⚠ ' + t + '</div>'; }
    function _qTxt(r, q, d) { return r.fluid === 'gas' ? _u(q, 'gasRateSmall', d == null ? 0 : d, 'MSCF/D') : _u(q, 'liquidRate', d == null ? 0 : d, 'BPD', 1); }

    function _resultsHtml(r) {
        var h = '', met = _metric();
        h += '<div class="rbox"><div class="rbox-title">Bean</div>' +
            _row('Bean size', _size(r.s64)) +
            _row('Bean area', met ? _fmt(r.areaIn2 * 645.16, 1) + ' mm²' : _fmt(r.areaIn2, 5) + ' in²') +
            _row('Upstream (wellhead) pressure', _u(r.p1, 'pressureG', 0, 'psig')) +
            (r.p2 != null ? _row('Downstream pressure', _u(r.p2, 'pressureG', 0, 'psig')) : '') + '</div>';
        if (r.fluid === 'gas') {
            h += '<div class="rbox"><div class="rbox-title">Gas Flow Through the Bean</div>' +
                _row('Cp/Cv (k)', _fmt(r.k, 4) + (r.kSrc === 'input' ? ' (entered)' : ' (Gas PVT, ideal gas at T1)')) +
                _row('Z at upstream conditions', _fmt(r.z, 4) + (r.zSrc === 'input' ? ' (entered)' : ' (Gas PVT, DAK)')) +
                _row('Critical pressure ratio (p2/p1)c', _fmt(r.rc, 4)) +
                _row('Actual ratio p2/p1 (absolute)', _fmt(r.ratio, 4)) +
                _row('Flow regime', r.critical ? 'Critical (sonic)' : 'Subcritical') +
                _row('Gas rate', _qTxt(r, r.q, 0) + (met ? '' : ' (' + _fmt(r.q / 1000, 3) + ' MMSCF/D)')) +
                _row('Critical-flow rate at this p1', _qTxt(r, r.qCrit, 0)) +
                _row('Highest downstream pressure for critical flow', _u(r.p2CritMax, 'pressureG', 0, 'psig')) +
                _row('Discharge coefficient Cd', _fmt(r.cd, 3)) +
                (r.qm != null ? _row('Tuning factor f = measured / calculated', _fmt(r.f, 3)) : '') + '</div>';
        } else {
            h += '<div class="rbox"><div class="rbox-title">Multiphase Bean Correlations</div>' +
                _row('Selected correlation', r.corrName) +
                _row('Liquid rate (selected)', (r.limited ? 'at most ' : '') + _qTxt(r, r.q, 0)) +
                _row('Oil rate (selected)', (r.limited ? 'at most ' : '') + _qTxt(r, r.qOil, 0)) +
                _row('Gas–liquid ratio', _u(r.glr, 'gor', 0, 'scf/STB', 1)) +
                (r.ratio != null ? _row('Actual ratio p2/p1 (absolute)', _fmt(r.ratio, 4)) : '') +
                _row('Highest downstream pressure for critical flow', _u(r.p2CritMax, 'pressureG', 0, 'psig')) +
                _row('Spread between correlations', _fmt(r.spreadPct, 1) + ' %') +
                (r.qm != null ? _row('Tuning factor f = measured / calculated', _fmt(r.f, 3)) : '') +
                '<div style="overflow-x:auto"><table class="dtable"><thead><tr><th>Correlation</th><th>a</th><th>b</th><th>c</th>' +
                '<th>Liquid (' + _lab('liquidRate', 'BPD') + ')</th><th>Oil (' + _lab('liquidRate', 'BPD') + ')</th></tr></thead><tbody>';
            r.table.forEach(function (t) {
                h += '<tr><td>' + t.name + (t.key === r.corr ? ' *' : '') + '</td><td>' + _fmt(t.a, 2) + '</td><td>' + _fmt(t.b, 2) + '</td><td>' + _fmt(t.c, 3) +
                    '</td><td>' + _fmt(_dv(t.q, 'liquidRate'), met ? 1 : 0) + '</td><td>' + _fmt(_dv(t.qOil, 'liquidRate'), met ? 1 : 0) + '</td></tr>';
            });
            h += '</tbody></table></div><div style="font-size:11px;color:var(--text3)">q = p1·S^b / (a·GLR^c): p1 psig, S in 64ths, GLR scf/STB, q STB/d gross liquid. * selected.</div></div>';
        }
        // Checks
        var v = '';
        if (r.fluid === 'gas') {
            v += r.critical ? _ok('Critical (sonic) flow: p2/p1 = ' + _fmt(r.ratio, 3) + ' ≤ ' + _fmt(r.rc, 3) + ' — the rate does not depend on the downstream pressure.')
                : _warn('Subcritical flow: p2/p1 = ' + _fmt(r.ratio, 3) + ' > ' + _fmt(r.rc, 3) + ' — the rate depends on the downstream pressure.');
        } else if (r.critical == null) {
            v += _warn('Downstream pressure not given: critical flow (p2/p1 ≤ 0.588) is assumed; the correlations do not apply to subcritical flow.');
        } else if (!r.critical || !r.limited) {
            v += r.critical ? _ok('Critical flow: p2/p1 = ' + _fmt(r.ratio, 3) + ' ≤ 0.588 (Gilbert) — the bean correlations apply.')
                : _warn('Not critical: p2/p1 = ' + _fmt(r.ratio, 3) + ' > 0.588 — the bean correlations over-predict the rate.');
        }
        if (r.limited) v += _warn(limitText({ name: r.corrName.replace(/ \(.*$/, ''), q: r.qCorr, lim: r.q, glr: r.glr, crit: r.critical,
            more: r.qm > r.q ? 'The measured rate is above it too: check the bean for wear, the pressures and the meter.' : '' }));
        r.warnings.forEach(function (w) { v += _warn(w); });
        h += '<div class="rbox"><div class="rbox-title">Checks</div>' + v + '</div>';
        // Bean-up
        var qL = r.fluid === 'gas' ? _lab('gasRateSmall', 'MSCF/D') : _lab('liquidRate', 'BPD');
        h += '<div class="rbox"><div class="rbox-title">Bean-up Planning</div>';
        if (r.beanUp.length) {
            h += '<div style="overflow-x:auto"><table class="dtable" id="ck_btbl"><thead><tr><th>Bean</th><th>Rate (' + qL + ')</th>' +
                (r.fluid === 'liquid' ? '<th>Oil (' + qL + ')</th>' : '') + '<th>WHP (' + _lab('pressureG', 'psig') + ')</th><th>Change</th><th>Flow</th></tr></thead><tbody>';
            var qd = r.fluid === 'gas' ? 0 : (met ? 1 : 0);
            h += '<tr><td>' + _size(r.s64) + ' now</td><td>' + _fmt(_dv(r.q0, r.fluid === 'gas' ? 'gasRateSmall' : 'liquidRate'), qd) + '</td>' +
                (r.fluid === 'liquid' ? '<td>' + _fmt(_dv(r.q0 * (1 - r.wc / 100), 'liquidRate'), qd) + '</td>' : '') +
                '<td>' + _fmt(_dv(r.p1, 'pressureG'), 0) + '</td><td>—</td><td>' + (r.limited && r.qm == null ? 'upper limit' : r.critical === false ? 'subcritical' : 'critical') + '</td></tr>';
            r.beanUp.forEach(function (b) {
                h += '<tr><td>' + _size(b.s64) + '</td><td>' + _fmt(_dv(b.q, r.fluid === 'gas' ? 'gasRateSmall' : 'liquidRate'), qd) + '</td>' +
                    (r.fluid === 'liquid' ? '<td>' + _fmt(_dv(b.qOil, 'liquidRate'), qd) + '</td>' : '') +
                    '<td>' + (b.pwh == null ? '(held)' : _fmt(_dv(b.pwh, 'pressureG'), 0)) + '</td><td>' + (b.dqPct >= 0 ? '+' : '') + _fmt(b.dqPct, 1) + ' %</td>' +
                    '<td>' + (b.limited ? 'upper limit' : b.critical == null ? '—' : b.critical ? 'critical' : 'subcritical') + '</td></tr>';
            });
            h += '</tbody></table></div>';
            if (r.fluid === 'liquid' && r.beanUp.some(function (b) { return b.critical === false; })) h += _warn('Some bean-up rows are not in critical flow: the WHP falls below 1.7 × the downstream pressure, so those rates read high.');
            if (r.fluid === 'liquid' && r.beanUp.some(function (b) { return b.limited; })) h += _warn('Rows marked "upper limit": the correlation gives more than the bean passes as liquid alone, so the rate as liquid alone stands there.');
            if (r.fluid === 'gas' && r.beanUp.some(function (b) { return b.critical === false; })) h += _warn('Some bean-up rows are subcritical: the downstream pressure now controls the rate.');
        }
        h += '<div class="chart-wrap"><canvas id="ck_chart" width="600" height="340"></canvas></div></div>';
        // Notes
        h += '<div><b>Notes</b> ' + (r.fluid === 'gas'
            ? 'Gas: isentropic compressible-orifice (nozzle) equation with discharge coefficient Cd, ideal-gas k and Z at upstream conditions; q = ' + _fmt(r.KG, 1) +
              '·Cd·A·p1·√(k/(k−1)·(r^(2/k) − r^((k+1)/k))/(γg·T1·Z1)), r = max(p2/p1, rc). Dry gas only — liquids raise the pressure drop. Standard volumes at ' + r.basis.label + '. ' +
              'Bean-up: wellhead back-pressure curve q = Cw·(pws² − pwh²)^n (absolute pressures, n = ' + _fmt(r.n, 2) + ') through the current point. '
            : 'Multiphase: Gilbert (1954), Ros (1960), Baxendell (1958) and Achong (1961) bean correlations, q = p1·S^b/(a·GLR^c), valid for critical flow (p1 ≥ 1.7·p2). ' +
              'They give gross liquid; oil = liquid × (1 − water cut). Upstream pressure is gauge, as in Gilbert\'s original chart. ' +
              'Gilbert uses his published form q = p1·S^1.89/(435·R^0.546), R in Mscf/bbl (a = 10.01 with GLR in scf/STB; v3.0, was the rounded 10.00 — rates 0.11 % lower), the same as the Choke Flow Rates and Dual Choke pages. ' +
              'Bean-up: straight wellhead performance line from the shut-in WHP through the current point. ') +
            'A measured current rate tunes the bean equation and is carried to the next beans. Bean-up is a planning screen — the real wellhead performance ' +
            'bends with GLR and reservoir drawdown; step up one bean at a time and re-test.</div>';
        return h;
    }

    // ── "Take from" of the choke pages (6.6): the values of one page under common names → the fields of another. Field units, as stored ──
    // Gilbert and Ros want the gas over ALL liquid, so Choke Flow Rates gets the gas-liquid ratio (its field says GOR).
    // p1, p2 psig up- and downstream of one choke · t °F · sg · bean 64ths · cd · patm psia · gor, glr scf/STB · wc %
    var TO = {
        choke: { c_P1: 'p1', c_P3: 'p2', c_T: 't', c_s1: 'bean', c_cd1: 'cd', c_SG: 'sg', c_GOR: 'gor', c_WC: 'wc', c_API: 'api', c_patm: 'patm' },
        chokeflow: { cf_cs: 'bean', cf_whp: 'p1', cf_p2: 'p2', cf_wht: 't', cf_sg: 'sg', cf_cd: 'cd', cf_op: 'p1', cf_ocs: 'bean', cf_gor: 'glr', cf_patm: 'patm' },
        chokeperf: { ck_size: function (g) { return g.bean == null ? null : _str('ck_sunit') === 'in' ? g.bean / 64 : g.bean; }, ck_p1: 'p1', ck_p2: 'p2', ck_t: 't', ck_sg: 'sg', ck_cd: 'cd', ck_glr: 'glr', ck_wc: 'wc', ck_patm: 'patm', ck_pws: 'pws', ck_qmg: 'qmg', ck_qml: 'qml' }      // pws: shut-in WHP; qmg, qml: a measured rate; from the Test Data Sheet alone
    };
    // a GOR and a water cut that count for nothing on their page (gas only) are no values of the well
    function _val(s) { return s == null || s === '' || !isFinite(+s) ? null : +s; }
    function _liq(g) { if (g.gor != null && g.glr == null) g.glr = g.gor * (1 - (g.wc || 0) / 100); else if (g.glr != null && g.gor == null) g.gor = g.wc < 100 ? g.glr / (1 - (g.wc || 0) / 100) : null; return g; }
    var FROM = {
        choke: { label: 'Dual Choke', hint: 'pressures, temperature, gas, GOR', why: 'Nothing was entered there yet', get: function (f) { return f.c_P1 == null ? null : _liq({ p1: _val(f.c_P1), p2: _val(f.c_P3), t: _val(f.c_T), sg: _val(f.c_SG), cd: _val(f.c_cd1), gor: f.c_ft === 'multi' ? _val(f.c_GOR) : null, wc: f.c_ft === 'multi' ? _val(f.c_WC) : null, patm: _val(f.c_patm) }); } },
        chokeflow: { label: 'Choke Flow Rates', hint: 'bean, pressures, temperature, gas, GOR', why: 'Nothing was entered there yet', get: function (f) { var wc = _num('c_WC'); return f.cf_whp == null ? null : { p1: _val(f.cf_whp), p2: _val(f.cf_p2), t: _val(f.cf_wht), sg: _val(f.cf_sg), bean: _val(f.cf_cs), cd: _val(f.cf_cd), glr: _val(f.cf_gor), gor: _fin(wc) && wc < 100 && _val(f.cf_gor) != null ? _val(f.cf_gor) / (1 - wc / 100) : null, patm: _val(f.cf_patm) }; } },      // a GOR only with the water cut that stands on Dual Choke
        chokeperf: { label: 'Choke Performance', hint: 'bean, pressures, temperature, gas, GLR', why: 'Nothing was entered there yet', get: function (f) { var b = _val(f.ck_size); return f.ck_p1 == null ? null : _liq({ p1: _val(f.ck_p1), p2: _val(f.ck_p2), t: _val(f.ck_t), sg: _val(f.ck_sg), bean: b != null && f.ck_sunit === 'in' ? b * 64 : b, cd: _val(f.ck_cd), glr: f.ck_fluid === 'liquid' ? _val(f.ck_glr) : null, wc: f.ck_fluid === 'liquid' ? _val(f.ck_wc) : null, patm: _val(f.ck_patm) }); } }
    };
    function _wet(g, k) { var l = (g.oil || 0) + (g.water || 0); return k === 'wc' ? (l > 0 ? 100 * (g.water || 0) / l : null) : g.gasM == null ? null : k === 'gor' ? (g.oil > 0 ? 1000 * g.gasM / g.oil : null) : l > 0 ? 1000 * g.gasM / l : null; }
    // a long result row shows a short name with a chip; its whole text stays for the report and the screen reader
    var CSS = '@media (max-width:340px){.pgk .wts-line>.fg-item>label[for=cf_gor]{font-size:10px;letter-spacing:-.2px}}.pgk .ck-go{display:block;padding:3px 0;min-height:24px;border:0;background:none;color:var(--yellow);font:inherit;font-size:12.5px;line-height:1.4;text-align:left;text-decoration:underline;cursor:pointer}@media (pointer:coarse){.pgk .ck-go{min-height:36px}}.pgk .wts-line>#ck_fluid_fg.pgk-long{grid-template-columns:44px minmax(0,1fr)}@media (pointer:coarse){.pgk .wts-line>#ck_sunit_fg{grid-template-columns:84px minmax(0,1fr)}}.pgk .ck-line{font-size:12px;color:var(--text2);margin:0 0 4px}.pgk .rrow>.rl[data-short]::before{content:attr(data-short)}.pgk .rrow>.rl[data-chip]::after{content:attr(data-chip);display:inline-block;margin-left:6px;padding:0 6px;border:1px solid var(--yellow);border-radius:8px;color:var(--yellow);font-size:11px;line-height:15px}' +
        // Choke Flow Rates: gas left, oil and the coefficient table right; the table takes the height of the gas results
        '.main:is([data-w=xl],[data-w=l]) .pgk .cf-out{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto auto 1fr auto;gap:0 8px}.main:is([data-w=xl],[data-w=l]) .pgk .cf-out>.pgk-say{grid-area:1/1/2/3}.main:is([data-w=xl],[data-w=l]) .pgk .cf-out>.wts-fold{grid-area:4/1/5/3}.main:is([data-w=xl],[data-w=l]) .pgk .cf-out>#cf_gres{grid-area:2/1/4/2}.main:is([data-w=xl],[data-w=l]) .pgk .cf-out>#cf_ores{grid-area:2/2/3/3}' +
        '.main:is([data-w=xl],[data-w=l]) .pgk .cf-out>.card{grid-area:3/2/4/3;margin:0 0 8px}.cf-list{position:relative;max-height:300px;overflow-y:auto}.pgk .cf-list>table,.pgk .cc-out .dtable{display:table;width:100%}.pgk .cf-list th{position:sticky;top:0;background:var(--bg2)}' +
        '.pgk tr.is-bean td{background:var(--bg4)}.pgk tr.is-bean td:first-child{box-shadow:inset 3px 0 0 var(--accent)}' +
        '.pgk .cc-out{max-width:520px}.main:is([data-w=xl],[data-w=l],[data-w=m]) .cc-page .wts-io>.wts-in{flex:0 0 296px}.pgk .cc-out .dtable :is(td,th){padding:4px 10px}.pgk .cc-out tr[role=button]{cursor:pointer}.pgk .cc-out tr[role=button]:is(:hover,:focus-visible) td{background:var(--bg3)}.pgk .cc-out tr[role=button]:focus-visible{outline:2px solid var(--blue);outline-offset:-2px}.pgk .pgk-hint{font-size:12px;color:var(--text2);margin:0 0 6px}@media (pointer:coarse){.pgk .cc-out .dtable td{height:36px;padding:0 10px}}';
    function _css() { if (typeof document === 'undefined' || !document.head || !document.createElement || _byId('wts_choke_css')) return; var s = document.createElement('style'); s.id = 'wts_choke_css'; s.textContent = CSS; document.head.appendChild(s); }
    function chokeTake(route) {
        _css(); var to = TO[route], out = {}, P = G.WTS_pageKit, link = function (names) { var m = {}; Object.keys(to).forEach(function (id) { var n = to[id]; if (typeof n === 'function') { if (names.bean) m[id] = function (g) { return n({ bean: g[names.bean] == null ? null : g[names.bean] }); }; return; } var x = names[n]; if (x) m[id] = x; }); return m; };
        var ratio = { gor: function (g) { return _wet(g, 'gor'); }, glr: function (g) { return _wet(g, 'glr'); }, wc: function (g) { return _wet(g, 'wc'); } };
        out.sim = link(Object.assign({ p1: 'whp', p2: 'p2', t: 'wht', sg: 'sg', bean: 'bean', api: 'api' }, ratio)); out.sheet = link(Object.assign({ p1: 'whp', p2: 'p2', t: 'wht', sg: 'sg', bean: 'bean', pws: function (g) { return g.pws > g.whp ? g.pws : null; }, qmg: function (g) { return _str('ck_fluid') === 'liquid' ? null : g.gasM; }, qml: function (g) { return _str('ck_fluid') === 'liquid' ? g.liq : null; } }, ratio));
        Object.keys(FROM).forEach(function (k) { if (k === route) return; var f = FROM[k], m = {}; Object.keys(to).forEach(function (id) { if (to[id] !== 'api' && !/^(qm|pws)/.test(to[id]) && !(k === 'choke' && (to[id] === 'bean' || id === 'ck_size'))) m[id] = to[id]; }); out[k] = { label: f.label, hint: f.hint, why: f.why, get: function () { return f.get(P && P.saved ? P.saved(k) : {}); }, map: m }; });
        return out;
    }
    chokeTake.FROM = FROM; G.WTS_chokeTake = chokeTake; G.WTS_chokeCss = _css;      // FROM: also read by the noise page (6.8)

    var COLORS = ['#f0883e', '#58a6ff', '#3fb950', '#d2a8ff', '#39c5cf'];      // the bean now, then one of its own for each bean of the table
    var _plain = null;                      // draws the plot of the last result on a canvas
    function _drawChart(r) {
        var cv = _byId('ck_chart');
        if (!cv || typeof drawLineChart !== 'function') return;   // host-scope helper when injected
        var qCat = r.fluid === 'gas' ? 'gasRateSmall' : 'liquidRate';
        var pTop = Math.max(r.pws != null ? r.pws : 0, r.p1 * 1.25);
        var p0 = r.fluid === 'gas' ? r.pMin : 0;
        var ds = [], N = 40;
        [r.s64].concat(r.beanUp.map(function (b) { return b.s64; })).forEach(function (s, j) {      // 6.6: the beans of the table
            var pts = [];
            for (var i = 0; i <= N; i++) {
                var p = p0 + (pTop - p0) * i / N, q = r.qcAt(s, p);
                if (_fin(q)) pts.push({ x: _dv(p, 'pressureG'), y: _dv(q, qCat) });
            }
            ds.push({ label: s + '/64"' + (s === r.s64 ? ' (now)' : ''), color: j < COLORS.length ? COLORS[j] : '#8b949e', data: pts, points: false, width: j ? 1.5 : 2.5 });
        });
        if (r.pws != null && r.qwAt) {
            var w = [];
            for (var k = 0; k <= N; k++) {
                var pw = p0 + (r.pws - p0) * k / N;
                w.push({ x: _dv(pw, 'pressureG'), y: _dv(r.fluid === 'gas' ? r.qwAt(pw + (r.patm > 0 ? r.patm : PATM)) : r.qwAt(pw), qCat) });
            }
            ds.push({ label: 'Wellhead performance', color: '#e6edf3', data: w, points: false, width: 1.5, dash: [6, 4] });
        }
        var op = [{ x: _dv(r.p1, 'pressureG'), y: _dv(r.q0, qCat) }];
        r.beanUp.forEach(function (b) { if (b.pwh != null) op.push({ x: _dv(b.pwh, 'pressureG'), y: _dv(b.q, qCat) }); });
        ds.push({ label: 'Operating points', color: '#ff7b72', data: op, points: true, width: 0.001 });
        try {
            var draw = G.WTS_pageKit && G.WTS_pageKit.chart ? function (l, o) { _plain = function (c) { drawLineChart(c, l, o); }; G.WTS_pageKit.chart(cv, _plain); } : function (l, o) { drawLineChart(cv, l, o); };
            draw(ds, { xLabel: 'Wellhead pressure (' + _lab('pressureG', 'psig') + ')', yLabel: 'Rate (' + _lab(qCat, r.fluid === 'gas' ? 'MSCF/D' : 'BPD') + ')', xMin: _dv(p0, 'pressureG'), yMin: 0, xDec: 0, yDec: 0 });
        } catch (e) { /* chart is cosmetic */ }
    }

    // 5.0 (metering-r06, units-48-07): the page's atmospheric field; blank = the site setting (WTS_baseConditions.patm), else 14.696
    function _patmIn() {
        var v = _num('ck_patm');
        if (_fin(v)) return v;
        var B = G.WTS_baseConditions, r = (B && B.patm && typeof B.patm.resolve === 'function') ? B.patm.resolve(PATM) : null;
        return r && _fin(r.psia) ? r.psia : PATM;
    }
    function _readInputs() {
        var fluid = _str('ck_fluid') === 'liquid' ? 'liquid' : 'gas';
        var size = _num('ck_size'), unit = _str('ck_sunit');
        return {
            fluid: fluid, s64: unit === 'in' ? size * 64 : size,
            p1: _num('ck_p1'), p2: _num('ck_p2'), t: _num('ck_t'), sg: _num('ck_sg'), cd: _num('ck_cd'),
            co2: _num('ck_co2'), h2s: _num('ck_h2s'), n2: _num('ck_n2'), k: _num('ck_k'), z: _num('ck_z'), n: _num('ck_n'),
            glr: _num('ck_glr'), wc: _num('ck_wc'), corr: _str('ck_corr'), pws: _num('ck_pws'),
            qm: fluid === 'gas' ? _num('ck_qmg') : _num('ck_qml'),
            patm: _patmIn(), limit: true
        };
    }

    function _showFields(fluid) {
        GAS_ONLY.forEach(function (id) { var e = _byId(id + '_fg'); if (e && e.style) e.style.display = fluid === 'gas' ? '' : 'none'; });
        LIQ_ONLY.forEach(function (id) { var e = _byId(id + '_fg'); if (e && e.style) e.style.display = fluid === 'liquid' ? '' : 'none'; });
    }

    // 6.6: only the shut-in pressure of "Next beans" is not right. The rate of the bean does not need it: tab Rate shows it, out of the report, which
    // says what it always said. The tab of the field keeps the error.
    function _rateOnly(res, r, inp) {
        var F = G.WTS_pageKit && G.WTS_pageKit.get ? G.WTS_pageKit.get('chokeperf') : null; _pws = null;
        if (!F || !r.keys.length || r.keys.some(function (k) { return k !== 'pws'; })) return;
        var q = compute(Object.assign({}, inp, { pws: NaN })); if (!q.ok) return;
        _pws = { r: q, p1: inp.p1, pws: inp.pws }; var d = document.createElement('div'); d.innerHTML = _resultsHtml(q);
        [].slice.call(d.children).forEach(function (b) { var t = b.querySelector('.rbox-title'); if (!t || /^Bean-up/.test(t.textContent)) return; b.classList.add('rp-skip'); b.setAttribute('data-rp-nosnap', ''); res.appendChild(b); });
    }
    var _pws = null, _res = null;      // _res: the last result, for the answers and the line beside the bean table
    function _off(r) { return r && r.ok ? r.warnings.filter(function (w) { return /^Measured rate is/.test(w); })[0] || '' : ''; }
    function _calcImpl() {
        var root = _byId('ck_root'), res = _byId('ck_res');
        if (!root) return null;
        var ins = root.querySelectorAll ? root.querySelectorAll('input, select') : [];
        for (var i = 0; i < ins.length; i++) if (ins[i].classList) ins[i].classList.remove('input-err');
        var inp = _readInputs();
        _showFields(inp.fluid);
        var r = compute(inp); _pws = null; _res = r;
        G.WTS_state = G.WTS_state || {};
        if (!r.ok) {
            G.WTS_state.chokeperf = { ok: false, errors: r.errors.slice(), q: null, ts: Date.now() };
            var items = '';
            for (var j = 0; j < r.errors.length; j++) {
                var k = r.keys && r.keys[j];
                items += '<li>' + (k && MSG[k] ? MSG[k](r) : r.errors[j]) + '</li>';
            }
            for (var b = 0; b < r.bad.length; b++) {
                var id = r.bad[b] === 'qm' && inp.fluid === 'liquid' ? IDS.qmL : IDS[r.bad[b]];
                var el = _byId(id); if (el && el.classList) el.classList.add('input-err');
            }
            if (res) {
                res.innerHTML = '<div class="val-error"><strong>Please fix the following:</strong><ul>' + items + '</ul></div>';
                _rateOnly(res, r, inp);
                res.setAttribute('data-done', '1');
            }
            return r;
        }
        G.WTS_state.chokeperf = {
            ok: true, fluid: r.fluid, s64: r.s64, sizeIn: r.sizeIn, q: r.q, qOil: r.qOil == null ? null : r.qOil, q0: r.q0,
            rc: r.rc, ratio: r.ratio, critical: r.critical, k: r.k == null ? null : r.k, z: r.z == null ? null : r.z,
            kSrc: r.kSrc || null, zSrc: r.zSrc || null, qCrit: r.qCrit == null ? null : r.qCrit, f: r.f, corr: r.corr || null,
            rates: r.rates || null, beanUp: r.beanUp.map(function (x) { return { s64: x.s64, q: x.q, pwh: x.pwh, critical: x.critical }; }),
            ts: Date.now()
        };
        if (r.limited) G.WTS_state.chokeperf.limited = true;      // 6.6: q is the upper limit, not the correlation
        if (res) {
            res.innerHTML = _resultsHtml(r);
            res.setAttribute('data-done', '1');
            _drawChart(r);
        }
        return r;
    }

    G.calcChokePerf = function () { return _canon(_calcImpl); };

    function render(body) {
        if (!body) return;
        var t = _byId('pgTitle'), s = _byId('pgSub');
        if (t) t.textContent = TITLE;
        if (s) s.textContent = SUB;
        body.innerHTML =
            '<div id="ck_root"><div class="cols-2">' +
            '<div>' +
            '<div class="card"><div class="card-title">Bean and Pressures</div><div class="fg">' +
            _sel('ck_fluid', 'Flow through the bean', [['gas', 'Dry gas', true], ['liquid', 'Oil well — gas + liquid (multiphase)']]) +
            _fg('ck_size', 'Bean size', '24', ' min="0"') +
            _sel('ck_sunit', 'Bean size in', [['64', '64ths of an inch', true], ['in', 'Decimal inches']]) +
            _fg('ck_p1', 'Upstream pressure, WHP (psig)', '1500') +
            _fg('ck_p2', 'Downstream pressure (psig)', '400', '', 'Gas: required. Multiphase: optional, for the critical-flow check.') +
            _fg('ck_cd', 'Discharge coefficient Cd', '0.85', ' min="0.5" max="1.2"', 'Typical 0.82–0.86 for positive beans.') +
            _fg('ck_patm', 'Local atmospheric pressure (psia)', '', ' min="4" max="16" step="0.001" placeholder="blank = site setting or 14.696"', 'Gauge → absolute. Blank = the site setting, else the standard atmosphere.') +
            _sel('ck_corr', 'Bean correlation (for bean-up)', CORR_KEYS.map(function (k) { return [k, CORR[k].name, k === 'gilbert']; })) +
            '</div></div>' +
            '<div class="card"><div class="card-title">Fluid</div><div class="fg">' +
            _fg('ck_t', 'Upstream temperature (°F)', '120') +
            _fg('ck_sg', 'Gas gravity (air = 1)', '0.7', ' min="0.55"') +
            _fg('ck_co2', 'CO2 (mol %)', '0', ' min="0" max="100"') +
            _fg('ck_h2s', 'H2S (mol %)', '0', ' min="0" max="100"') +
            _fg('ck_n2', 'N2 (mol %)', '0', ' min="0" max="100"') +
            _fg('ck_k', 'Cp/Cv k (blank = Gas PVT)', '', ' min="1" placeholder="calculated"') +
            _fg('ck_z', 'Z at upstream (blank = Gas PVT)', '', ' min="0" placeholder="calculated"') +
            _fg('ck_glr', 'Gas–liquid ratio (SCF/STB)', '800', ' min="0"') +
            _fg('ck_wc', 'Water cut (%)', '0', ' min="0" max="100"') +
            '</div></div>' +
            '<div class="card"><div class="card-title">Bean-up Planning</div><div class="fg">' +
            _fg('ck_pws', 'Shut-in wellhead pressure (psig)', '2500', ' min="0" placeholder="blank = hold WHP"') +
            _fg('ck_qmg', 'Measured gas rate now, optional (MSCFD)', '', ' min="0" placeholder="blank = calculated"') +
            _fg('ck_qml', 'Measured liquid rate now, optional (BPD)', '', ' min="0" placeholder="blank = calculated"') +
            _fg('ck_n', 'Back-pressure exponent n (gas)', '1', ' min="0.5" max="1"', '1 = laminar; 0.5 = fully turbulent.') +
            '</div>' +
            '<div class="btn-row"><button class="btn btn-primary" id="ck_calc" onclick="calcChokePerf()">Calculate</button></div>' +
            '</div>' +
            '</div>' +
            '<div id="ck_res"></div>' +
            '</div></div>';
        _tag(UNITS);
        var root = _byId('ck_root');
        if (root && root.addEventListener) {
            root.addEventListener('change', function (e) {
                if (e && e.target && /^ck_/.test(e.target.id || '')) G.calcChokePerf();
            });
        }
        var b0 = _byId('ck_size'); if (b0 && b0.setAttribute) try { Object.defineProperty(b0, '__wtsEntry', { configurable: true, get: function () { return _str('ck_sunit') === 'in' ? { cat: 'lengthSmall', unit: 'in', label: 'Bean size' } : { cat: 'size64', unit: '64ths', label: 'Bean size' }; } }); } catch (e) { /* a number only */ }      // "3/8 in" and "10 mm" are read
        if (G.WTS_pageKit && root) { G.WTS_pageKit.mount('chokeperf', root, _form()); root.addEventListener('change', _other, true); }
        G.calcChokePerf();
    }
    // ── the form of the page (6.6: WTS_pageKit, docs/UI-PLAN.md chapter 5) ──
    // the other unit of the bean: the size stays, its number changes with the unit
    function _other(e) {
        var t = e.target; if (!t || t.id !== 'ck_sunit' || !e.isTrusted) return; var b = _byId('ck_size'), v = parseFloat(b.value); if (!(v > 0)) return;
        var inch = t.value === 'in'; if (inch ? v < 2 : v > 3) return;      // the number is already one of that unit
        b.value = String(+(inch ? v / 64 : v * 64).toPrecision(8)); b.dispatchEvent(new Event('input', { bubbles: true }));
    }
    // the closed line of the fold: an oil well has only the site in it; for gas the values that count, by name
    function _folds(F) {
        var f = F.folds[0]; if (!f || !f.api) return; var v = f.el.querySelector('.wts-fold-v'), t = f.el.querySelector('.wts-fold-t'), gas = _str('ck_fluid') !== 'liquid';
        t.textContent = gas ? 'Cd, k, Z, impurities, site' : 'Site';
        f.api.sum = function () {
            var out = [], say = function (id, n, u) { var x = _num(id); if (_fin(x) && x !== 0) out.push(n + ' ' + (G.WTS_ui && G.WTS_ui.num ? G.WTS_ui.num(String(x)) : x) + (u || '')); };
            if (_str('ck_fluid') !== 'liquid') { say('ck_cd', 'Cd'); say('ck_k', 'k'); say('ck_z', 'Z'); say('ck_co2', 'CO2', ' %'); say('ck_h2s', 'H2S', ' %'); say('ck_n2', 'N2', ' %'); }
            out.push(_canon(function () { return _u(_patmIn(), 'pressureA', 2, 'psia'); })); v.textContent = out.join(' · ');
        }; f.api.sum();
    }
    // tab Rate: the check lines of the rate, and one line that leads to the shut-in pressure when only that is not right
    function _nextSay(F) {
        var s = F.root.querySelector('.ck-say'), e = F.res[0].querySelector('.val-error'); if (!s) { s = document.createElement('div'); s.className = 'ck-say pgk-say rp-skip'; s.setAttribute('data-wts-pane', 'rate'); s.setAttribute('data-rp-nosnap', ''); F.res[0].parentNode.insertBefore(s, F.res[0]); }
        s.innerHTML = ''; if (_pws && e) {
            e.setAttribute('data-wts-pane', 'beanup'); var c = [].slice.call(F.res[0].querySelectorAll('.rbox')).filter(function (b) { return /^Checks/.test(b.textContent); })[0];
            if (c) [].slice.call(c.children).forEach(function (x) { if (/^(✓|⚠)/.test(x.textContent) && !/^⚠ Shut-in/.test(x.textContent)) { var l = document.createElement('div'); l.className = 'pgk-l'; l.style.color = x.style.color; l.textContent = x.textContent; s.appendChild(l); } });
            var b = document.createElement('button'), P = function (v) { return _u(v, 'pressureG', 0, 'psig'); }; b.type = 'button'; b.className = 'ck-go'; b.textContent = '⚠ Next beans: the shut-in WHP ' + P(_pws.pws) + ' is not above the flowing pressure ' + P(_pws.p1) + '.';
            b.addEventListener('click', function () { G.WTS_panes.reveal(_byId('ck_pws'), { focus: true, ring: true }); }); s.appendChild(b);
        }
        if (F.panes) { F.panes.refresh(); if (_pws && e) F.panes.mark('beanup', 'bad'); }
    }
    function _form() {
        _css();
        var gas = function () { return _str('ck_fluid') !== 'liquid'; }, R = {
            ck_p1: ['Upstream pressure', 0, 20000, '', { above: true }], ck_t: ['Upstream temperature', -40, 400], ck_sg: ['Gas gravity', 0.55, 3], ck_cd: ['Discharge coefficient Cd', 0.5, 1.2], ck_k: ['Cp/Cv (k)', 1, 1.67, '', { above: true, blank: true }], ck_z: ['Z', 0.2, 2, '', { blank: true }],
            ck_co2: ['CO2', 0, 95, 'mol %'], ck_h2s: ['H2S', 0, 95, 'mol %'], ck_n2: ['N2', 0, 95, 'mol %'], ck_glr: ['Gas–liquid ratio', 10, 100000], ck_wc: ['Water cut', 0, 99.99, '%'],
            ck_pws: ['Shut-in wellhead pressure', 0, 20000, '', { blank: true }], ck_qmg: ['Measured gas rate', 0, Infinity, '', { above: true, blank: true }], ck_qml: ['Measured liquid rate', 0, Infinity, '', { above: true, blank: true }], ck_n: ['Exponent n', 0.5, 1], ck_patm: ['Atmospheric pressure', 4, 16, '', { blank: true }]
        };
        return {
            res: ['ck_res'],
            // the number a tester came for stands first
            answers: function (F) {
                var s = G.WTS_state && G.WTS_state.chokeperf, r = _pws ? _pws.r : s && s.ok ? s : null, g = gas(), v = function (t) { return r ? F.val(t).replace(/ \(.*$/, '') : '—'; };
                var cap = !g && r && r.limited, most = cap ? { st: 'warn', title: 'Upper limit: the bean as liquid alone. See the line under the results' } : {};
                var q = _pws ? _pws.r : _res && _res.ok ? _res : null, m = q && _fin(q.qm), bad = m && _off(q);      // a measured rate: both stand here by name, the bean table starts from the measured one
                return [Object.assign({ label: (g ? 'Gas rate' : 'Liquid rate') + (m ? ', calculated' : ''), value: v(g ? 'Gas rate' : 'Liquid rate'), open: 'rate' }, most)].concat(m ? [{ label: 'Measured', value: _qTxt(q, q.qm, 0), st: bad ? 'warn' : null, open: 'beanup', title: bad || 'The measured rate: the next beans start from it', at: '#ck_btbl' }] : [], g ? [] : [Object.assign({ label: 'Oil rate', value: v('Oil rate'), open: 'rate' }, most)],
                    [{ label: 'Flow regime', value: !r ? '—' : r.critical == null ? 'taken as critical' : r.critical ? 'Critical' : 'Sub-critical', st: !r || r.critical ? null : 'warn', open: 'rate', title: r && r.critical == null ? 'No downstream pressure given: not judged' : '', at: '.pgk-say' }, { label: 'Critical up to', value: v('Highest downstream pressure'), open: 'rate', title: 'Highest downstream pressure for critical flow' }]);
            },
            left: [{ head: 'Bean and pressures', ids: ['ck_fluid', 'ck_size', 'ck_sunit', 'ck_p1', 'ck_p2', 'ck_t'] }, { head: 'Fluid', ids: ['ck_sg', 'ck_glr', 'ck_wc', 'ck_corr'] },
                { fold: 'Cd, k, Z, impurities, site', key: 'cd', ids: ['ck_cd', 'ck_k', 'ck_z', 'ck_co2', 'ck_h2s', 'ck_n2', 'ck_patm'], mark: ['ck_k', 'ck_z'] },
                { head: 'Bean-up', tab: 'beanup', ids: ['ck_pws', 'ck_qmg', 'ck_qml', 'ck_n'] }],
            short: { ck_fluid: 'Flow', ck_sunit: 'Bean size in', ck_corr: 'Bean correlation', ck_p1: 'Upstream (WHP)', ck_pws: 'Shut-in WHP', ck_qmg: 'Measured gas rate', ck_qml: 'Measured liquid rate', ck_n: 'Exponent n (gas)', ck_patm: 'Atmospheric pressure', ck_k: 'Cp/Cv (k)', ck_z: 'Z upstream' },
            rules: function (t) { return t.id === 'ck_size' ? (_str('ck_sunit') === 'in' ? ['Bean size in inches', 2 / 64, 3] : ['Bean size in 64ths', 2, 192]) : t.id === 'ck_p2' ? ['Downstream pressure', -_patmIn(), Infinity, '', { above: true, blank: !gas() }] : R[t.id]; },
            tabs: [{ id: 'rate', label: 'Rate', title: 'Rate through the bean, critical or not' }, { id: 'beanup', label: 'Next beans', title: 'Rate and wellhead pressure on the next beans, with the plot' }],
            right: { rate: [{ box: 'Gas Flow', wide: true }, { box: 'Multiphase', wide: true }], beanup: [{ box: 'Bean-up Planning', wide: true }] },
            // the line that says how far the measured rate is off stands beside the bean table too: there one decides
            checks: function () { var w = _off(_pws ? _pws.r : _res); return w ? [{ st: 'warn', tab: 'beanup', text: w }] : []; },
            // the phone: the table stands under the fields, so a press on Next beans brings it into sight
            onTab: function (t, F) { var b = t === 'beanup' && F.root.closest('.main[data-w=s]') ? _byId('ck_btbl') : null; if (b && b.scrollIntoView) (F.say.beanup && F.say.beanup.firstChild ? F.say.beanup : b.closest('.rbox')).scrollIntoView({ block: 'start' }); else if (t === 'beanup' && _pws && F.root.closest('.main[data-w=s]')) _byId('ck_pws').closest('.card').scrollIntoView({ block: 'start' }); },
            bar: { take: chokeTake('chokeperf') },
            after: function (F) {
                _folds(F); _nextSay(F);
                // while its tab is closed the plot has no size on the screen: the report gets it as it always was (600 x 340)
                var cv = _byId('ck_chart'); if (cv && _plain && cv.closest('.wts-pane-off')) { cv.width = 600; cv.height = 340; cv.style.width = ''; cv.style.height = ''; try { _plain(cv); } catch (e) { /* cosmetic */ } }
                // the box "Bean" repeats four inputs: it stays for the report, the screen has them in one line; "Checks" has its lines over the results
                var hide = function (b) { b.removeAttribute('data-wts-pane'); b.classList.add('wts-pane-off'); b.setAttribute('inert', ''); b.setAttribute('aria-hidden', 'true'); }, B = {};
                [].forEach.call(F.res[0].querySelectorAll('.rbox'), function (b) { var t = b.querySelector('.rbox-title'); B[t ? t.textContent.trim() : ''] = b; });
                if (B.Checks) hide(B.Checks); var f = B['Gas Flow Through the Bean'] || B['Multiphase Bean Correlations']; if (!B.Bean || !f) return; hide(B.Bean);
                if (f.querySelector('.ck-line')) return; var l = document.createElement('div'); l.className = 'ck-line rp-skip'; l.setAttribute('data-rp-nosnap', ''); l.textContent = F.val('Bean size', 'Bean') + ' · ' + F.val('Bean area', 'Bean') + ' · ' + F.val('Upstream', 'Bean') + (F.val('Downstream', 'Bean') === '—' ? '' : ' → ' + F.val('Downstream', 'Bean')); f.querySelector('.rbox-title').insertAdjacentElement('afterend', l);
            }
        };
    }
    G.renderChokePerf = render;

    // ── Registry (merge, never replace) ──────────────────────────────
    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    G.WTS_calcRegistry.chokeperf = {
        key: 'chokeperf',
        title: TITLE,
        navTitle: 'Choke Performance',
        sub: SUB,
        group: 'Metering & Chokes',
        icon: '&#9678;',
        badge: 'Chokes',
        bc: 'dc-b-green',
        desc: 'Critical ratio, gas rate through a bean (Cd), Gilbert/Ros/Baxendell/Achong multiphase beans, rate vs WHP chart and bean-up planning.',
        render: function (body) { return G.renderChokePerf(body); }
    };

    // Unit flip: recalculate a page that has already shown results.
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('wts:unit-system-changed', function () {
            var r = _byId('ck_res');
            if (r && r.getAttribute && r.getAttribute('data-done') === '1') G.calcChokePerf();
        });
        // 5.0: a change of the site atmospheric pressure re-runs a shown page (its blank field follows the setting)
        document.addEventListener('wts:site-patm-changed', function () {
            var r = _byId('ck_res');
            if (r && r.getAttribute && r.getAttribute('data-done') === '1') G.calcChokePerf();
        });
    }
    })(Math, isFinite);
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    if (typeof G.WTS_chokeperf_compute !== 'function') return;
    var fails = [], n = 0;
    function near(a, b, tol, what) { n++; if (!(isFinite(a) && Math.abs(a - b) <= tol)) fails.push(what + ': got ' + a + ', expected ' + b); }
    // Critical ratio: 0.5283 at k = 1.4, 0.5457 at k = 1.3 (textbook values)
    near(G.WTS_chokeperf_criticalRatio(1.4), 0.5283, 1e-4, 'rc 1.4');
    near(G.WTS_chokeperf_criticalRatio(1.3), 0.5457, 1e-4, 'rc 1.3');
    // Gilbert (1954), 1500 psig, 32/64, R = 1 Mscf/bbl: 1500·32^1.89/(435·1^0.546) = 2411.77
    near(G.WTS_chokeperf_multiphaseRate('gilbert', 1500, 32, 1000), 1500 * Math.pow(32, 1.89) / 435, 1e-6, 'gilbert');
    // Sachdeva, gas-only limit: y_c = the isentropic critical ratio
    var sd = G.WTS_chokeperf_sachdeva({ s64: 32, p1a: 1000, p2a: 300, x1: 1, rhoG1: 3.5, k: 1.3, sg: 0.65 });
    near(sd.yc, G.WTS_chokeperf_criticalRatio(1.3), 1e-8, 'sachdeva gas limit');
    near(G.WTS_chokeperf_liquidCv({ s64: 64, cd: 1, sg: 1, dp_psi: 1 }).q_bpd, 1022.7, 1e-6, 'liquid Cv');
    if (fails.length) {
        if (typeof console !== 'undefined') console.error('[chokeperf self-test] ' + fails.length + '/' + n + ' FAILED:\n  ' + fails.join('\n  '));
        if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1;
    } else if (typeof console !== 'undefined') {
        console.log('[chokeperf self-test] ' + n + '/' + n + ' checks passed');
    }
})();
