// =============================================================================
// WTS — 49-calc-wp-integ-tsf.js  (Round 9; helper module: no page in window.WTS_calcRegistry)
// -----------------------------------------------------------------------------
// Release 5.2 "Test string and well integrity", lane 5.2/L2 (docs/V5X-PLAN.md §5.2.4, §5.2.6, §5.2.7, §5.2.8; frozen fixture
// tests/_v5x-52-shapes.js T52-* / A52-NET). Test-string movement and packer forces between the operating steps of a test, the
// space-out (seal travel envelope over all steps) and the annulus temperatures of the concentric completion.
//
// SCREENING ONLY — "screening — not a design certification". Every method here is provisional (D17: verified:false, "provisional —
// not verified against a published example"): no published worked example of packer forces is in the repo (O52-5).
//
// LOAD ORDER: sorts BEFORE the 5.0 49-calc-wp-integrity.js — merges into G.WTS_wp_integrity (never replaces, never NOT_BUILT on the
// namespace). Cross-file calls (the 5.2/L1 ratings, the well model, the well builder) resolve at call time.
//
// FROZEN SIGN RULE (V52-D9): axial force > 0 = tension; ΔL > 0 = elongation (the seal moves DOWN); restraint force of an effect
// F_i = −ΔL_i / C (C = Σ ℓ_j / (E·A_s,j), = −E·A_s·ΔL_i / L for one section); packer force F_pk > 0 = the packer pulls the tubing down,
// < 0 = set-down (compression); fictitious force F_f = A_p·(p_i − p_o) from the ACTUAL pressures at the packer.
//
// METHOD (Lubinski, Althouse & Logan 1962; Hammerlindl 1977 / 1980), every step relative to the 'set' step:
//   piston     at the packer and at every cross-over: ΔF_x = Δp_o·(A_o,below − A_o,above) − Δp_i·(A_i,below − A_i,above) (the seal bore
//              A_p is "below" at the packer), ΔL1 = Σ_x ΔF_x·C_above(x)  [= −L/(E A_s)·((A_p − A_i)Δp_i − (A_p − A_o)Δp_o) for one section]
//   ballooning ΔL3 = −(2ν/E)·Σ_sections ∫ (Δp_i A_i − Δp_o A_o)/A_s dMD (the full Lubinski term: surface and density changes; exact on
//              piecewise-linear pressure profiles)
//   temperature ΔL4 = β·∫ ΔT dMD,  ΔT̄ = ∫ ΔT dMD / L (length-weighted mean of T_step − T_set)
//   buckling   effective compressive force at the packer F = F_f − F_pk, decreasing upward by the axial buoyed weight per inch
//              w = (w_air·ΔTVD + Δp_i A_i − Δp_o A_o)/ΔMD; ΔL2 = −Σ r_c²/(4EI)·∫ F(x) dx where F > 0 (Lubinski's helical strain; one
//              section in a vertical well = −r_c² F²/(8 E I w) with the neutral-point correction −r_c² F L (2 − wL/F)/(8 E I) when n > L).
//              DECISION (recorded, §5.2.14 lane L2): ΔL2 is applied from zero compressive force at every inclination (Lubinski's
//              vertical-well form; conservative for the seal travel); the state none / sinusoidal / helical is reported against the
//              onset loads at the packer inclination: F_sin = 2√(E I w sinθ / r_c) (Dawson & Paslay 1984), F_hel = √2·F_sin (Chen, Lin
//              & Cheatham 1990; the factor depends on the author).
//   packer     free: F_pk = 0; anchored: Σ ΔL + (F_pk − F_pk,set)·C + ΔL2(F_f − F_pk) − ΔL2(F_f,set − F_pk,set) = 0 (bracketed
//              bisection, ≤ 200 iterations, NO_CONVERGE); landed (locator): free upward, anchored downward; slack-off S (only with
//              'landed', else SLACKOFF_NEEDS_LOCATOR) sets F_pk,set = −S.
//   stresses   tubing bottom F_b = −p_i(A_p − A_i) + p_o(A_p − A_o) + F_pk; top = F_b + Σ w_air ΔTVD + the cross-over area terms;
//              Lamé at the inner wall, von Mises; the buckling bending stress D·r_c·F/(4I) is added on both sides of σ_a (the larger
//              VME is taken); SF = Yp / VME (Yp from integrity.ratings of the tubing string).
//   packer-to-casing load = F_pk + (p_i − p_o)·(A_casing,ID − A_p) at the packer (Hammerlindl 1980).
//   space-out  seal travel = max upward + max downward movement over all steps relative to the set state; need = travel/12 + margin
//              (2 ft ASSUMED); the two governing steps are named; a landed packer has no downward travel.
//
// STEP INPUTS (stored shape, fixture STORAGE: {id, kind 'set'|'test'|'flow'|'shutin'|'inject'|'stim'|'custom', thp_psig, csg_psig, q,
//   tInj_F, tht_F, tubGrad, annGrad, source}): tubing p_i(md) = THP + tubGrad·TVD, annulus p_o(md) = casing + annGrad·TVD. Defaults:
//   annGrad = the packer fluid (0.052·packer_ppg); tubGrad = the packer fluid for set / test / inject / stim / custom, the reservoir
//   fluid column (gas_psift for a gas well, else oil_psift) for shutin; a flow step takes the shape of a traverse (opts.traverse rows
//   [{md, p psia}], else WTS_state.wellperf.traverse when a solve exists) anchored at its THP — none → NO_TRAVERSE and the fluid
//   column gradient. Temperatures: set / test / shutin / custom → the static geotherm (custom with tht_F: linear from tht_F to the
//   geotherm at the packer); flow → WTS_wp_well.relax at q (a number on the fluid's rate basis or {qo, qw, qg_Mscfd}), else a linear
//   THT → geotherm profile (NO_FLOW_TEMP; heat mode 'enthalpy' → ENTHALPY_AS_RELAX: the relaxation profile per step rate); inject / stim → WTS_wellbore.flowingTemp direction 'inject' from tInj_F with
//   w = q (bbl/d of the injected liquid) × 350.17 lbm/bbl × SG (packer fluid ppg / 8.33) / 24, c_p 1.0 Btu/lbm·°F (ASSUMED, water).
//   opts (engine-level overrides, not stored): {dTbar: {<stepId>: °F}} a uniform ΔT for a step, {E, nu, beta}, {traverse},
//   {packer: {...}} over integrity.packer, {weight_lbft} for every tubing section.
//
// ANNULUS TEMPERATURES (Willhite 1967; earth term f(t_D) of Hasan & Kabir 1994 through WTS_wellbore.flowingTempF): at every depth the
//   concentric resistances per ft R = ln(r_out/r_in)/(2πk) of the tubing wall (k_steel), annulus A (k_ann.A, conduction only —
//   ASSUMED; annT.convection → CONVECTION_NOT_MODELLED), casing walls, annuli B / C, cement to the hole (k_cem) and the earth
//   f(t_D)/(2π k_e) (t_D = α t / r_wb², t = heat.tProd_d; radii from the strings, r_wb = heat.dwb_in / 2); q′ = (T_f − T_ei)/ΣR,
//   wall temperatures by the series, annulus temperature = the mean of its two walls (ASSUMED), U_to = 1/(2π r_to ΣR_wellbore)
//   (tubing wall to the hole wall, the earth excluded — the basis of M.well.heat.U_to). T_f = the step's tubing profile (above).
//
// PUBLIC (merged into window.WTS_wp_integrity):
//   stringForces(M, steps, opts) → {ok, packer, geom:{Ao, Ai, Ap, As, I, rc, w, L_in, sections[]}, steps:[{id, kind, dTbar, dL:{piston,
//        balloon, buckle, temp, hooke, total}, dLfree, F:{piston, balloon, temp}, Ff, nFt, Fpk, mode, buckling:{state, F, Fsin, Fhel,
//        incDeg}, bottom:{Fb, sa, st, sr, sigmaB, vme, sf, pi, po}, top:{Fa, sa, vme, sf, pi, po}, packerToCasing, pk:{pi, po},
//        sections:[{str, topMd, botMd, Ftop, in:{dp, md}, out:{dp, md}}] (6.6)}],
//        seal:{upMax_in, downMax_in, travel_in, need_ft, margin_ft, governingSteps:[upId, downId]}, warnings, errors, verified:false, label}
//   stringForces.kernel(spec) (pure, the fixture path), stringForces.buckleOnset(spec) → {Fsin, Fhel}
//   annulusTemps(M, step, opts) → {ok, annuli:[{name, tAt(md), tMean, topMd, botMd}], tubing:{tAt}, earth:{tAt}, md, R[], Rtot, q,
//        T[], Uto, layers:[[topMd, botMd, U (model basis), ke]], Ubasis, fTD, tD, warnings, verified:false, label}
//   annulusTemps.network(spec) (pure, one depth: A52-NET)
//   steps.fromTestlog(periodIds, opts) → {ok, steps:[{id, kind, thp_psig, csg_psig, tht_F, q, source:'testlog:<id>'}], warnings, errors}
//   steps.KINDS, steps.MAX (20)
// No DOM, storage, timers, polling or function wrapping; nothing throws for user data.
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var PROVISIONAL = 'provisional — not verified against a published example';
    var LABEL = 'screening — not a design certification';
    var E_STEEL = 30e6, NU = 0.30, BETA = 6.9e-6;          // psi, –, 1/°F (fixture STEEL)
    var STEEL_LB_IN3 = 0.2833;                              // lb/in³ (steel area fallback for the weight)
    var MARGIN_FT = 2;                                       // seal margin ASSUMED (§5.2.6 integrity.tsf.seal)
    var GRID_FT = 100;                                       // the integration grid along MD (+ every section / survey break)
    var MAX_STEPS = 20, MAX_IT = 200;
    var KINDS = ['set', 'test', 'flow', 'shutin', 'inject', 'stim', 'custom'];
    var LBM_PER_BBL_W = 350.17;
    var ANN_NAMES = ['A', 'B', 'C', 'D'];

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _num(v) { if (v === null || v === undefined || v === '') return null; var x = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return _fin(x) ? x : null; }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _w(code, msg) { return { code: code, msg: String(msg).slice(0, 299) }; }
    function _fail(code, msg, warnings) { return { ok: false, code: code, errors: [String(msg)], warnings: warnings || [], verified: false, label: PROVISIONAL }; }
    function _area(d) { return Math.PI / 4 * d * d; }

    // ── buckling shortening on the grid (exact per interval for a linear F) ────────────────────────────────────────────────────────
    // ivs: intervals from the packer UP [{len (in), w (lb/in axial), rc, I}], F0 compressive force at the packer (lb)
    function _buckle(ivs, F0, E) {
        if (!(F0 > 0)) return { dL: 0, n_in: 0 };
        var F = F0, dL = 0, x = 0, n = null;
        for (var k = 0; k < ivs.length; k++) {
            var iv = ivs[k], l = iv.len, w = iv.w, xe = l;
            if (w > 0 && F / w < l) xe = F / w;
            dL -= iv.rc * iv.rc / (4 * E * iv.I) * (F * xe - 0.5 * w * xe * xe);
            if (xe < l) { n = x + xe; F = 0; break; }
            F -= w * l; x += l;
            if (!(F > 0)) { n = x; F = 0; break; }
        }
        if (n === null) { var wt = ivs.length ? ivs[ivs.length - 1].w : 0; n = x + (wt > 0 ? F / wt : Infinity); }   // above the top: extrapolated
        return { dL: dL, n_in: n };
    }
    function _lame(pi, po, ri, ro) {   // inner wall
        var d = ro * ro - ri * ri;
        return { st: (pi * (ri * ri + ro * ro) - 2 * po * ro * ro) / d, sr: -pi };
    }
    function _vme(sa, st, sr) { return Math.sqrt(0.5 * ((sa - st) * (sa - st) + (st - sr) * (st - sr) + (sr - sa) * (sr - sa))); }
    function onset(spec) {   // T52-BUCKLE-CRIT: {E, I, w lb/in, rc in, incDeg}
        var E = _num(spec && spec.E) || E_STEEL, I = _num(spec && spec.I), w = _num(spec && spec.w), rc = _num(spec && spec.rc), inc = _num(spec && spec.incDeg) || 0;
        if (!(I > 0 && rc > 0 && _fin(w))) return { Fsin: null, Fhel: null };
        var s = Math.sin(inc * Math.PI / 180);
        var Fs = (w > 0 && s > 0) ? 2 * Math.sqrt(E * I * w * s / rc) : 0;
        return { Fsin: Fs, Fhel: Fs * Math.SQRT2 };
    }

    // ── the kernel: string description + per-step profiles on one grid → movement, forces, stresses ──────────────────────────────
    // spec = {E, nu, beta, packer:{type, slackoff_lbf, bore_in, margin_ft, Acas_in2, incDeg},
    //         grid: [{md0, md1, tvd0, tvd1, sec}] from the SURFACE down to the packer, sections: [{od, id, wAir_lbft, Yp}],
    //         steps: [{id, kind, pi: [p at every grid node], po: [...], dT: [ΔT at every node] }] (steps[0] = the set state)}
    function kernel(spec) {
        spec = spec || {};
        var E = _num(spec.E) || E_STEEL, nu = _fin(_num(spec.nu)) ? _num(spec.nu) : NU, beta = _fin(_num(spec.beta)) ? _num(spec.beta) : BETA;
        var pk = spec.packer || {}, type = pk.type === 'anchored' || pk.type === 'landed' ? pk.type : 'free';
        var so = _num(pk.slackoff_lbf) || 0, margin = _fin(_num(pk.margin_ft)) ? _num(pk.margin_ft) : MARGIN_FT, warnings = [];
        if (so < 0) so = 0;
        if (so > 0 && type !== 'landed') return _fail('SLACKOFF_NEEDS_LOCATOR', 'A slack-off needs a landed packer with a locator (free and anchored packers carry no set-down weight).');
        var grid = spec.grid || [], secs = spec.sections || [], steps = spec.steps || [];
        if (!grid.length || !secs.length) return _fail('NO_TUBING', 'The test string needs a tubing string down to the packer.');
        if (!steps.length) return _fail('NO_STEPS', 'At least the set step is needed.');
        var S = secs.map(function (s) {
            var Ao = _area(s.od), Ai = _area(s.id), As = Ao - Ai, I = Math.PI / 64 * (Math.pow(s.od, 4) - Math.pow(s.id, 4));
            return { od: s.od, id: s.id, Ao: Ao, Ai: Ai, As: As, I: I, wAir: s.wAir_lbft / 12, Yp: _num(s.Yp) };
        });
        var nG = grid.length, bot = S[grid[nG - 1].sec];
        var Ap = _num(pk.bore_in) > 0 ? _area(pk.bore_in) : bot.Ao;
        var Acas = _num(pk.Acas_in2);
        // compliance: C(x) above each grid node (in/lb); Ctot from the packer to the surface
        var C = 0, Cabove = new Array(nG + 1), L = 0;
        Cabove[0] = 0;
        for (var g = 0; g < nG; g++) { var gg = grid[g], ll = (gg.md1 - gg.md0) * 12; C += ll / (E * S[gg.sec].As); Cabove[g + 1] = C; L += ll; }
        // cross-overs (area changes): at the bottom of grid g when grid g+1 has another section; the packer below the last node
        var xo = [];
        for (g = 0; g < nG - 1; g++) if (grid[g].sec !== grid[g + 1].sec) xo.push({ node: g + 1, above: S[grid[g].sec], below: S[grid[g + 1].sec] });
        var rcOf = function (gi) { var r = grid[gi].rc; return _fin(r) && r > 0 ? r : 0; };
        // per-step derived quantities
        function derive(st) {
            var pi = st.pi, po = st.po;
            // intervals from the packer up for the buckling integral (axial buoyed weight per inch)
            var ivs = [];
            for (var k = nG - 1; k >= 0; k--) {
                var q = grid[k], s = S[q.sec], dmd = (q.md1 - q.md0) * 12, dtvd = (q.tvd1 - q.tvd0);
                var wv = (s.wAir * 12 * dtvd + (pi[k + 1] - pi[k]) * s.Ai - (po[k + 1] - po[k]) * s.Ao) / dmd;
                ivs.push({ len: dmd, w: wv, rc: rcOf(k), I: s.I });
            }
            // the onset needs the full buoyed weight per inch along the pipe, w_b = w_air + ρ_i·A_i − ρ_o·A_o (ρ per TVD inch), not its axial
            // component iv.w = w_b·cosθ (5.2 review fix): iv.w / cosθ at the packer; in a (near-)horizontal bottom interval the fluid gradients come
            // from the nearest interval above with a TVD drop (none: the air weight)
            var wb = 0, b0 = grid[nG - 1], sb0 = S[b0.sec], c0 = (b0.tvd1 - b0.tvd0) * 12 / ((b0.md1 - b0.md0) * 12 || 1);
            if (ivs.length && c0 > 0.01) wb = ivs[0].w / c0;
            else {
                var gi = 0, go = 0;
                for (var kk = nG - 1; kk >= 0; kk--) { var qq = grid[kk], dt = qq.tvd1 - qq.tvd0; if (dt * 12 > 0.01 * (qq.md1 - qq.md0) * 12 && dt > 0) { gi = (pi[kk + 1] - pi[kk]) / (dt * 12); go = (po[kk + 1] - po[kk]) / (dt * 12); break; } }
                wb = sb0.wAir + gi * sb0.Ai - go * sb0.Ao;
            }
            return { pi: pi, po: po, ivs: ivs, wb: wb, piPk: pi[nG], poPk: po[nG], Ff: Ap * (pi[nG] - po[nG]) };
        }
        var D = steps.map(derive), s0 = D[0];
        var FpkSet = type === 'landed' ? -so : 0;
        var Bset = _buckle(s0.ivs, s0.Ff - FpkSet, E).dL;
        var out = [], up = { v: 0, id: null }, dn = { v: 0, id: null };
        var botRi = bot.id / 2, botRo = bot.od / 2, top = S[grid[0].sec];
        // pressure-area true-force jump terms at the cross-overs and the air weight above the packer
        function trueTop(Fb, d) {
            var F = Fb;
            for (var k = nG - 1; k >= 0; k--) F += S[grid[k].sec].wAir * 12 * (grid[k].tvd1 - grid[k].tvd0);
            xo.forEach(function (x) { F += d.po[x.node] * (x.below.Ao - x.above.Ao) - d.pi[x.node] * (x.below.Ai - x.above.Ai); });
            return F;
        }
        // 6.6: per tubing section (top down) the true force at its top and the largest pressure difference each way, for the check against its ratings
        function sections(Fb, d) {
            var F = Fb, o = [], c = null;
            for (var k = nG - 1; k >= 0; k--) {
                var q = grid[k];
                if (!c || c.sec !== q.sec) { c = { sec: q.sec, topMd: q.md0, botMd: q.md1, Ftop: F, out: { dp: -Infinity, md: null }, in: { dp: -Infinity, md: null } }; o.unshift(c); }
                [k + 1, k].forEach(function (n) { var md = n > k ? q.md1 : q.md0, dp = d.pi[n] - d.po[n]; if (dp > c.in.dp - 1e-6) c.in = { dp: dp, md: md }; if (-dp > c.out.dp + 1e-6) c.out = { dp: -dp, md: md }; });
                F += S[q.sec].wAir * 12 * (q.tvd1 - q.tvd0); c.Ftop = F; c.topMd = q.md0;
                xo.forEach(function (x) { if (x.node === k) F += d.po[k] * (x.below.Ao - x.above.Ao) - d.pi[k] * (x.below.Ai - x.above.Ai); });
            }
            return o;
        }
        for (var si = 0; si < steps.length; si++) {
            var st = steps[si], d = D[si];
            // piston: at the packer (bore Ap below the bottom section) and at the cross-overs, each stretching the string above it
            var dpiPk = d.piPk - s0.piPk, dpoPk = d.poPk - s0.poPk;
            var F1pk = dpoPk * (Ap - bot.Ao) - dpiPk * (Ap - bot.Ai);
            var dL1 = F1pk * Cabove[nG];
            xo.forEach(function (x) {
                var dpi = d.pi[x.node] - s0.pi[x.node], dpo = d.po[x.node] - s0.po[x.node];
                dL1 += (dpo * (x.below.Ao - x.above.Ao) - dpi * (x.below.Ai - x.above.Ai)) * Cabove[x.node];
            });
            // ballooning and temperature (trapezoid on the grid; exact for piecewise-linear profiles)
            var dL3 = 0, dL4 = 0, tInt = 0;
            for (var k = 0; k < nG; k++) {
                var q = grid[k], s = S[q.sec], l = (q.md1 - q.md0) * 12;
                var a0 = (d.pi[k] - s0.pi[k]) * s.Ai - (d.po[k] - s0.po[k]) * s.Ao, a1 = (d.pi[k + 1] - s0.pi[k + 1]) * s.Ai - (d.po[k + 1] - s0.po[k + 1]) * s.Ao;
                dL3 += -2 * nu / E * 0.5 * (a0 + a1) / s.As * l;
                var t0 = st.dT[k], t1 = st.dT[k + 1];
                tInt += 0.5 * (t0 + t1) * l;
            }
            dL4 = beta * tInt;
            var dTbar = L > 0 ? tInt / L : 0;
            var Ssum = dL1 + dL3 + dL4;
            var dLat = function (Fpk) { return Ssum + (Fpk - FpkSet) * C + (_buckle(d.ivs, d.Ff - Fpk, E).dL - Bset); };
            var Fpk = FpkSet, mode = type, conv = true, it = 0;
            var solve = function (lo, hi) {   // root of dLat (monotone increasing in F_pk) in [lo, hi], brackets widened if needed
                var flo = dLat(lo), fhi = dLat(hi), grow = 0;
                while (flo > 0 && grow < 40) { lo = lo * 2 - 1e4; flo = dLat(lo); grow++; }
                while (fhi < 0 && grow < 80) { hi = hi * 2 + 1e4; fhi = dLat(hi); grow++; }
                if (!(flo <= 0 && fhi >= 0)) { conv = false; return 0.5 * (lo + hi); }
                for (it = 0; it < MAX_IT; it++) {
                    var m = 0.5 * (lo + hi), fm = dLat(m);
                    if (fm > 0) hi = m; else lo = m;
                    if (hi - lo < 1e-6) break;
                }
                if (it >= MAX_IT) conv = false;
                return 0.5 * (lo + hi);
            };
            if (si === 0) { Fpk = FpkSet; mode = type; }
            else if (type === 'free') { Fpk = 0; mode = 'free'; }
            else if (type === 'anchored') { Fpk = solve(-1e5, 1e5); mode = 'anchored'; }
            else {   // landed: free upward, anchored downward (locator)
                if (dLat(0) <= 0) { Fpk = 0; mode = 'landed-free'; }
                else { Fpk = solve(-1e5, 0); mode = 'landed'; }
            }
            if (!conv) warnings.push(_w('NO_CONVERGE', 'Step ' + st.id + ': the packer force did not converge in ' + MAX_IT + ' iterations.'));
            var bk = _buckle(d.ivs, d.Ff - Fpk, E);
            var dL2 = si === 0 ? 0 : bk.dL - Bset;
            var dLh = si === 0 ? 0 : (Fpk - FpkSet) * C;
            var total = si === 0 ? 0 : Ssum + dLh + dL2;
            if (mode === 'anchored' || mode === 'landed') total = 0;   // restrained: the seal does not move (the residual of the bisection is not movement)
            var bkFree = _buckle(d.ivs, d.Ff - FpkSet, E);
            var dLfree = si === 0 ? 0 : Ssum + (bkFree.dL - Bset);
            // buckling state against the onset loads at the packer inclination
            var Feff = d.Ff - Fpk, iv0 = d.ivs[0] || { w: 0, rc: 0, I: 1 };
            var ons = onset({ E: E, I: iv0.I, w: d.wb, rc: iv0.rc, incDeg: _num(pk.incDeg) || 0 });
            var state = !(Feff > 0) ? 'none' : (Feff > ons.Fhel ? 'helical' : (Feff > ons.Fsin ? 'sinusoidal' : 'none'));
            // stresses
            var Fb = -d.piPk * (Ap - bot.Ai) + d.poPk * (Ap - bot.Ao) + Fpk, sa = Fb / bot.As;
            var sigB = Feff > 0 && iv0.rc > 0 ? bot.od * iv0.rc * Feff / (4 * bot.I) : 0;
            var lb = _lame(d.piPk, d.poPk, botRi, botRo);
            var vmeB = Math.max(_vme(sa + sigB, lb.st, lb.sr), _vme(sa - sigB, lb.st, lb.sr));
            var Fa = trueTop(Fb, d), saT = Fa / top.As, lt = _lame(d.pi[0], d.po[0], top.id / 2, top.od / 2), vmeT = _vme(saT, lt.st, lt.sr);
            var p2c = Acas > 0 ? Fpk + (d.piPk - d.poPk) * (Acas - Ap) : null;
            if (si > 0) {
                var mv = total;
                if (-mv > up.v + 1e-12) { up.v = -mv; up.id = st.id; }
                if (mv > dn.v + 1e-12) { dn.v = mv; dn.id = st.id; }
            }
            var Cf = function (dl) { return -dl / C; };
            out.push({ id: st.id, kind: st.kind, dTbar: dTbar,
                dL: { piston: si ? dL1 : 0, balloon: si ? dL3 : 0, buckle: dL2, temp: si ? dL4 : 0, hooke: dLh, total: total },
                dLfree: dLfree, F: { piston: si ? Cf(dL1) : 0, balloon: si ? Cf(dL3) : 0, temp: si ? Cf(dL4) : 0 },
                Ff: d.Ff, nFt: Feff > 0 ? bk.n_in / 12 : 0, Fpk: Fpk, mode: mode,
                buckling: { state: state, F: Feff, Fsin: ons.Fsin, Fhel: ons.Fhel, incDeg: _num(pk.incDeg) || 0 },
                bottom: { Fb: Fb, sa: sa, st: lb.st, sr: lb.sr, sigmaB: sigB, vme: vmeB, sf: bot.Yp > 0 ? bot.Yp / Math.max(vmeB, 1) : null, pi: d.piPk, po: d.poPk },
                top: { Fa: Fa, sa: saT, vme: vmeT, sf: top.Yp > 0 ? top.Yp / Math.max(vmeT, 1) : null, pi: d.pi[0], po: d.po[0] },
                packerToCasing: p2c, pk: { pi: d.piPk, po: d.poPk }, sections: sections(Fb, d) });
        }
        if (type === 'landed') dn = { v: 0, id: null };
        var travel = up.v + dn.v;
        var w0 = s0.ivs.length ? s0.ivs[0].w : null;
        return { ok: true, packer: { type: type, slackoff_lbf: so, FpkSet: FpkSet, bore_in: _num(pk.bore_in), Ap: Ap, Acas_in2: Acas > 0 ? Acas : null, margin_ft: margin },
            geom: { Ao: bot.Ao, Ai: bot.Ai, Ap: Ap, As: bot.As, I: bot.I, rc: rcOf(nG - 1), w: w0, wb: s0.wb, L_in: L, C_in_per_lb: C,
                    sections: S.map(function (s) { return { od: s.od, id: s.id, As: s.As, I: s.I, wAir_lbft: s.wAir * 12, Yp: s.Yp }; }) },
            steps: out, seal: { upMax_in: up.v, downMax_in: dn.v, travel_in: travel, need_ft: travel / 12 + margin, margin_ft: margin, governingSteps: [up.id, dn.id] },
            warnings: warnings, errors: [], verified: false, label: PROVISIONAL, note: LABEL };
    }

    // ── resolving the well model into the kernel spec ─────────────────────────────────────────────────────────────────────────────
    function _ns() { return G.WTS_wp_integrity || {}; }
    function _well(M) {
        var WW = G.WTS_wp_well;
        if (!WW || typeof WW.build !== 'function') return null;
        try { var W = WW.build(M.well, { res: M.res }); return W && W.ok ? W : null; } catch (e) { return null; }
    }
    function _tvdFn(W) { return function (md) { if (!(md > 0)) return 0; try { var t = W && typeof W.tvdAt === 'function' ? W.tvdAt(md) : md; return _fin(t) ? t : md; } catch (e) { return md; } }; }
    function _incAt(W, md) { try { var a = W && typeof W.at === 'function' ? W.at(md) : null; return a && _fin(a.inc) ? a.inc : 0; } catch (e) { return 0; } }
    function _geoFn(W) {
        if (W && W.temp && typeof W.temp.geoAt === 'function') return function (tvd) { var t = W.temp.geoAt(tvd); return _fin(t) ? t : null; };
        return null;
    }
    function _isGas(M) { var t = M && M.fluid && (M.fluid.type || M.fluid.fluidType); return typeof t === 'string' && /gas|cond/i.test(t); }
    function _tubWeight(s, opts) {
        var o = _num(opts && opts.weight_lbft);
        if (o > 0) return { w: o, src: 'input' };
        var T = G.WTS_tubulars, e = null;
        if (T && s.tubKey && typeof T.find === 'function') e = T.find(s.tubKey);
        if (!e && T && typeof T.all === 'function') {
            var all = T.all() || [];
            for (var i = 0; i < all.length; i++) { var r = all[i]; if (r && (r.type === 'tubing' || r.type === 'casing' || r.type === 'liner') && Math.abs(r.od - s.od) < 1e-3 && Math.abs(r.id - s.id) < 2e-3) { e = r; break; } }
        }
        if (e && _num(e.wt) > 0) return { w: _num(e.wt), src: 'catalogue' };
        return { w: STEEL_LB_IN3 * (_area(s.od) - _area(s.id)) * 12, src: 'steel' };
    }
    function _yp(M, idx) {
        var I = M && M.integrity, rs = I && Array.isArray(I.ratings) ? I.ratings : [], NS = _ns(), GR = NS.GRADES || {};
        for (var i = 0; i < rs.length; i++) {
            var r = rs[i]; if (!r || r.str !== idx) continue;
            var y = _num(r.Yp_psi); if (y > 0) return y;
            if (typeof r.grade === 'string' && GR[r.grade.toUpperCase()]) return GR[r.grade.toUpperCase()];
        }
        return null;
    }
    function _packer(M, opts) {
        var I = (M && M.integrity) || {}, p = Object.assign({}, _isObj(I.packer) ? I.packer : {}, _isObj(opts && opts.packer) ? opts.packer : {});
        var md = _num(p.md);
        if (!(md > 0)) { var gl = M && M.lift && M.lift.gl; md = gl && _num(gl.packerMd) > 0 ? _num(gl.packerMd) : null; }
        return { md: md, bore_in: _num(p.bore_in), type: p.type, slackoff_lbf: _num(p.slackoff_lbf) || 0, margin_ft: _fin(_num(p.margin_ft)) ? _num(p.margin_ft) : MARGIN_FT };
    }
    function _fluids(M) {
        var f = (M && M.integrity && M.integrity.fluids) || {};
        var pk = _num(f.packer_ppg); if (pk >= 30) pk = null;      // no well fluid is as heavy: not used, as in the load cases (6.6)
        return { packer: (pk > 0 ? pk : 8.6) * 0.052, gas: _num(f.gas_psift) != null ? _num(f.gas_psift) : 0.10, oil: _num(f.oil_psift) != null ? _num(f.oil_psift) : 0.35, packerPpg: pk > 0 ? pk : 8.6 };
    }
    // the tubing sections (surface → packer) and the casing ID at each depth
    function _strings(M, pkMd) {
        var ss = (M && M.well && Array.isArray(M.well.strings)) ? M.well.strings : [];
        // a string inside the tubing is no section of the production tubing (WTS_wp_well.innerTubing; [] for every other well)
        var tub = [], cas = [], inn = G.WTS_wp_well && typeof G.WTS_wp_well.innerTubing === 'function' ? G.WTS_wp_well.innerTubing(ss) : [];
        ss.forEach(function (s, i) {
            if (inn.indexOf(i) !== -1) return;
            if (!s || !(_num(s.od) > 0 && _num(s.id) > 0 && _num(s.od) > _num(s.id))) return;
            var r = { idx: i, kind: s.kind, od: +s.od, id: +s.id, topMd: _num(s.topMd) || 0, botMd: _num(s.botMd), tubKey: s.tubKey || null };
            if (!(r.botMd > r.topMd)) return;
            if (s.kind === 'tubing') tub.push(r); else cas.push(r);
        });
        tub.sort(function (a, b) { return a.topMd - b.topMd; });
        return { tub: tub, cas: cas, inner: inn.length };
    }
    function _casingAt(cas, md, od) {   // the innermost casing / liner around a pipe of OD od at md
        var best = null;
        cas.forEach(function (c) { if (c.topMd <= md + 1e-6 && c.botMd >= md - 1e-6 && c.id > od + 1e-6 && (!best || c.id < best.id)) best = c; });
        return best;
    }
    function _traverseFn(opts, M) {
        var rows = opts && Array.isArray(opts.traverse) ? opts.traverse : null, src = 'opts', q = null;
        if (!rows) {
            var st = G.WTS_state && G.WTS_state.wellperf;
            // the solve publishes the traverse with its table in `profile`; it counts only while the well it was solved for is the one of this page (6.6)
            var tr = st && st.ok !== false && !st.stale && (st.of == null || !M || st.of === JSON.stringify([M.fluid, M.res, M.well])) ? st.traverse : null, tb = Array.isArray(tr) ? tr : tr && tr.ok !== false && Array.isArray(tr.profile) ? tr.profile : null;
            if (tb && tb.length > 1) { rows = tb; src = 'wellperf'; q = st.rates && _fin(+st.rates.qo) ? { qo: +st.rates.qo || 0, qw: +st.rates.qw || 0, qg_Mscfd: +st.rates.qg || 0 } : null; }
        }
        if (!rows) return null;
        var pts = rows.map(function (r) { return [_num(r && r.md), _num(r && r.p)]; }).filter(function (p) { return _fin(p[0]) && _fin(p[1]); }).sort(function (a, b) { return a[0] - b[0]; });
        if (pts.length < 2) return null;
        var f = function (md) {
            if (md <= pts[0][0]) return pts[0][1];
            for (var k = 1; k < pts.length; k++) if (md <= pts[k][0]) { var a = pts[k - 1], b = pts[k]; return a[1] + (b[1] - a[1]) * (md - a[0]) / (b[0] - a[0]); }
            var a2 = pts[pts.length - 2], b2 = pts[pts.length - 1]; return b2[1] + (b2[1] - a2[1]) * (md - b2[0]) / (b2[0] - a2[0]);
        };
        return { at: function (md) { return f(md) - f(0); }, src: src, q: q };
    }
    // the tubing temperature profile of a step (°F along MD) — shared with annulusTemps
    function _stepTemp(M, W, st, pkMd, warnings, cache) {
        var geo = _geoFn(W), tvd = _tvdFn(W);
        var stat = geo ? function (md) { return geo(tvd(md)); } : null;
        if (!stat) { warnings.push(_w('NO_GEOTHERM', 'No geotherm in the well model: temperatures are taken as unchanged between steps.')); return { at: function () { return 0; }, src: 'none' }; }
        var kind = st.kind, tht = _num(st.tht_F);
        if (kind === 'flow') {
            var hm = M.well && M.well.heat && M.well.heat.mode;
            if (hm === 'enthalpy' && !cache.enthWarned) { cache.enthWarned = true; warnings.push(_w('ENTHALPY_AS_RELAX', 'The well model uses the enthalpy-balance temperature; the test string uses the relaxation profile at each step rate (no traverse at that rate).')); }
            var q = st.q, qOk = (q && typeof q === 'object') ? ((+q.qo > 0) || (+q.qw > 0) || (+q.qg_Mscfd > 0)) : _num(q) > 0;
            if (qOk && G.WTS_wp_well && typeof G.WTS_wp_well.relax === 'function' && G.WTS_wp_fluid && typeof G.WTS_wp_fluid.build === 'function' && M.fluid) {
                try {
                    var F = cache.F || (cache.F = G.WTS_wp_fluid.build(M.fluid, { T_F: M.res && M.res.T_F }));
                    var rx = F && F.ok ? G.WTS_wp_well.relax(W, F, _isObj(q) ? q : _num(q)) : null;
                    if (rx && rx.ok && typeof rx.tAt === 'function') return { at: rx.tAt, src: 'relax', relax: rx };
                } catch (e) { /* falls through */ }
            }
            var tb = stat(pkMd);
            warnings.push(_w('NO_FLOW_TEMP', 'Step ' + st.id + ': no relaxation profile (fluid or rate missing) — ' + (_fin(tht) ? 'linear THT → geotherm at the packer.' : 'static geotherm.')));
            if (_fin(tht)) return { at: function (md) { return tht + (tb - tht) * Math.min(1, Math.max(0, md / pkMd)); }, src: 'linear' };
            return { at: stat, src: 'static' };
        }
        if (kind === 'inject' || kind === 'stim') {
            var Tin = _num(st.tInj_F), qi = _num(st.q);
            var WB = G.WTS_wellbore, heat = (M.well && M.well.heat) || {};
            if (_fin(Tin) && qi > 0 && WB && typeof WB.flowingTemp === 'function') {
                var tubOd = (cache.tubOd || 3.5), U = _num(heat.U_to) || 2, basis = heat.Ubasis === 'ti' ? 'ti' : 'to';
                var sg = _fluids(M).packerPpg / 8.33;
                var opt = { direction: 'inject', w: qi * LBM_PER_BBL_W * sg / 24, cp: 1.0, r_to: tubOd / 24, ke: _num(heat.ke) || 1.4, alpha: _num(heat.alpha) || 0.04,
                    t_hr: 24 * (_num(heat.tProd_d) || 30), Tin: Tin, geo: geo, fromMd: 0, toMd: pkMd, stepFt: 50 };
                if (basis === 'ti') { opt.U_ti = U; opt.r_ti = (cache.tubId || 2.992) / 24; } else opt.U_to = U;
                if (_num(heat.dwb_in) > 0) opt.rwb = _num(heat.dwb_in) / 24;
                var col = { tvdAt: tvd, mdAt: W.mdAt, datumMd: pkMd, datumTvd: tvd(pkMd), survey: (W.stations || []).map(function (s) { return [s.md, s.tvd]; }),
                            segments: (W.strings || []).map(function (s) { return { od: s.od, id: s.id, topMd: s.topMd, botMd: s.botMd }; }) };
                try { var r = WB.flowingTemp(col, opt); if (r && r.ok) return { at: r.tAt, src: 'inject' }; } catch (e) { /* falls through */ }
            }
            warnings.push(_w('NO_INJ_TEMP', 'Step ' + st.id + ': injection temperature or rate missing — static geotherm.'));
            return { at: stat, src: 'static' };
        }
        if (kind === 'custom' && _fin(tht)) { var tb2 = stat(pkMd); return { at: function (md) { return tht + (tb2 - tht) * Math.min(1, Math.max(0, md / pkMd)); }, src: 'linear' }; }
        return { at: stat, src: 'static' };
    }
    function _pressFns(M, st, tvd, trav, warnings, fl) {
        var thp = _num(st.thp_psig) || 0, csg = _num(st.csg_psig) || 0;
        var tg = _num(st.tubGrad), ag = _num(st.annGrad);
        if (!_fin(ag)) ag = fl.packer;
        var piF;
        if (_fin(tg)) piF = function (md) { return thp + tg * tvd(md); };
        else if (st.kind === 'flow') {
            if (trav) {
                piF = function (md) { return thp + trav.at(md); };
                if (trav.src === 'wellperf') { warnings.push(_w('TRAVERSE_SHAPE', 'Step ' + st.id + ': the pressure profile takes the shape of the solved Well Performance traverse (at its own operating rate), anchored at the step THP.')); warnings[warnings.length - 1].v = { id: String(st.id), q: trav.q, step: st.q == null ? null : st.q, gas: _isGas(M) }; }
            }
            else { var g = _isGas(M) ? fl.gas : fl.oil; warnings.push(_w('NO_TRAVERSE', 'Step ' + st.id + ': no traverse (solve the well on Well Performance) — a ' + g + ' psi/ft column is used.')); warnings[warnings.length - 1].v = { id: String(st.id), g: g }; piF = function (md) { return thp + g * tvd(md); }; }
        } else if (st.kind === 'shutin') { var g2 = _isGas(M) ? fl.gas : fl.oil; piF = function (md) { return thp + g2 * tvd(md); }; }
        else piF = function (md) { return thp + fl.packer * tvd(md); };
        return { pi: piF, po: function (md) { return csg + ag * tvd(md); } };
    }
    function _cleanSteps(steps) {
        var arr = Array.isArray(steps) ? steps.filter(_isObj).slice(0, MAX_STEPS) : [];
        var out = arr.map(function (s, i) { var k = KINDS.indexOf(s.kind) >= 0 ? s.kind : 'custom'; return Object.assign({}, s, { id: s.id != null && s.id !== '' ? String(s.id) : ('S' + (i + 1)), kind: k }); });
        var iSet = -1; out.forEach(function (s, i) { if (iSet < 0 && s.kind === 'set') iSet = i; });
        if (iSet > 0) out.unshift(out.splice(iSet, 1)[0]);
        if (iSet < 0) out.unshift({ id: 'set', kind: 'set', thp_psig: 0, csg_psig: 0, source: 'default' });
        return out;
    }

    function stringForces(M, steps, opts) {
        try { return _stringForces(M, steps, opts || {}); }
        catch (e) { return _fail('ENGINE_ERROR', 'stringForces: ' + (e && e.message)); }
    }
    function _stringForces(M, steps, opts) {
        if (!M || !M.well) return _fail('NO_MODEL', 'The well model is empty: describe the strings on Well Performance ③.');
        var warnings = [];
        var pk = _packer(M, opts);
        var str = _strings(M, pk.md);
        if (!str.tub.length) return _fail('NO_TUBING', 'The well model has no tubing string.');
        if (str.inner) warnings.push(_w('INNER_STRING', 'The inner string is not load-checked.'));
        if (str.inner && (Array.isArray(steps) ? steps : []).some(function (q) { return _isObj(q) && q.kind === 'flow' && !_fin(_num(q.tubGrad)); })) warnings.push(_w('INNER_PRESSURE', 'The tubing pressure of a flow step is taken from the flow in the inner string. The space around that string can hold a different pressure, so the movement can differ.'));
        if (!(pk.md > 0)) { pk.md = str.tub[str.tub.length - 1].botMd; warnings.push(_w('PACKER_AT_TUBING_SHOE', 'No packer depth: the tubing shoe ' + pk.md + ' ft is used.')); }
        var tubBot = str.tub.reduce(function (m, s) { return Math.max(m, s.botMd); }, 0);
        if (tubBot < pk.md - 1e-6) return _fail('TUBING_SHORT', 'The tubing ends at ' + tubBot + ' ft, above the packer at ' + pk.md + ' ft.');
        var W = opts.W || _well(M), tvd = _tvdFn(W);
        if (!W) warnings.push(_w('NO_WELL', 'The well path could not be built: a vertical well (TVD = MD) is assumed.'));
        // sections clipped to [0, packer]
        var secs = [], cuts = [0, pk.md];
        str.tub.forEach(function (s) {
            var a = Math.max(0, s.topMd), b = Math.min(pk.md, s.botMd); if (!(b > a)) return;
            var wt = _tubWeight(s, opts);
            if (wt.src === 'steel') warnings.push(_w('WEIGHT_FROM_AREA', 'Tubing ' + s.od + '" × ' + s.id + '": no catalogue weight — steel area × 0.2833 lb/in³ (' + Math.round(wt.w * 100) / 100 + ' lb/ft) is used.'));
            secs.push({ od: s.od, id: s.id, wAir_lbft: wt.w, Yp: _yp(M, s.idx), topMd: a, botMd: b, idx: s.idx });
            cuts.push(a, b);
        });
        if (!secs.length) return _fail('NO_TUBING', 'No tubing between the surface and the packer.');
        if (secs.some(function (s) { return !(s.Yp > 0); })) warnings.push(_w('NO_RATING', 'No tubing grade / yield in the integrity ratings: the safety factors are not computed.'));
        for (var m = GRID_FT; m < pk.md; m += GRID_FT) cuts.push(m);
        (W && W.stations || []).forEach(function (s) { if (s.md > 0 && s.md < pk.md) cuts.push(s.md); });
        str.cas.forEach(function (c) { [c.topMd, c.botMd].forEach(function (x) { if (x > 0 && x < pk.md) cuts.push(x); }); });
        cuts.sort(function (a, b) { return a - b; });
        var nodes = []; cuts.forEach(function (x) { if (!nodes.length || x - nodes[nodes.length - 1] > 1e-6) nodes.push(x); });
        var grid = [];
        for (var k = 0; k < nodes.length - 1; k++) {
            var a = nodes[k], b = nodes[k + 1], mid = 0.5 * (a + b), si = -1;
            secs.forEach(function (s, j) { if (si < 0 && s.topMd <= mid && s.botMd >= mid) si = j; });
            if (si < 0) return _fail('TUBING_GAP', 'The tubing string has a gap at ' + Math.round(mid) + ' ft.');
            var cs = _casingAt(str.cas, mid, secs[si].od);
            grid.push({ md0: a, md1: b, tvd0: tvd(a), tvd1: tvd(b), sec: si, rc: cs ? (cs.id - secs[si].od) / 2 : null });
        }
        if (grid.some(function (g) { return g.rc === null; })) warnings.push(_w('NO_CASING', 'No casing around part of the tubing: the radial clearance is taken as zero there (no buckling shortening).'));
        var csPk = _casingAt(str.cas, pk.md - 1e-3, secs[secs.length - 1].od);
        var fl = _fluids(M), trav = _traverseFn(opts, M), cache = { tubOd: secs[0].od, tubId: secs[0].id };
        var list = _cleanSteps(steps != null ? steps : (M.integrity && M.integrity.steps));
        var dTo = _isObj(opts.dTbar) ? opts.dTbar : {};
        var tSet = null, tSrc = [];
        var ksteps = list.map(function (st, i) {
            var P = _pressFns(M, st, tvd, trav, warnings, fl);
            var pi = nodes.map(P.pi), po = nodes.map(P.po), dT;
            if (_fin(_num(dTo[st.id]))) { var u = _num(dTo[st.id]); dT = nodes.map(function () { return i === 0 ? 0 : u; }); tSrc.push('opts'); }
            else {
                var tf = _stepTemp(M, W, st, pk.md, warnings, cache);
                var Ts = nodes.map(function (md) { var t = tf.at(md); return _fin(t) ? t : 0; });
                if (i === 0) tSet = Ts;
                dT = Ts.map(function (t, j) { return i === 0 ? 0 : t - (tSet ? tSet[j] : t); });
                tSrc.push(tf.src);
            }
            return { id: st.id, kind: st.kind, pi: pi, po: po, dT: dT };
        });
        var r = kernel({ E: _num(opts.E), nu: _num(opts.nu), beta: _num(opts.beta),
            packer: { type: pk.type, slackoff_lbf: pk.slackoff_lbf, bore_in: pk.bore_in, margin_ft: pk.margin_ft, Acas_in2: csPk ? _area(csPk.id) : null, incDeg: _incAt(W, pk.md) },
            grid: grid, sections: secs, steps: ksteps });
        if (!r.ok) { r.warnings = warnings.concat(r.warnings || []); return r; }
        if (!(pk.bore_in > 0)) warnings.push(_w('PACKER_BORE_DEFAULT', 'No seal-bore diameter: the tubing OD is used (no piston area at the packer).'));
        r.packer.md = pk.md; r.packer.tvd = tvd(pk.md);
        r.steps.forEach(function (s, i) { s.tempSource = tSrc[i]; s.source = list[i].source || null; s.sections.forEach(function (q) { q.str = secs[q.sec].idx; }); });
        if (trav) r.traverseSource = trav.src;
        r.warnings = warnings.concat(r.warnings);
        return r;
    }
    stringForces.kernel = kernel;
    stringForces.buckleOnset = onset;

    // ── annulus temperatures ─────────────────────────────────────────────────────────────────────────────────────────────────────
    // spec = {Tf, Tei, layers: [{name, ri_in, ro_in, k, kind:'wall'|'annulus'|'cement'}] inside → out, earth: {fTD, ke}, r_to_in}
    function network(spec) {
        spec = spec || {};
        var Ls = Array.isArray(spec.layers) ? spec.layers : [], R = [], names = [];
        for (var i = 0; i < Ls.length; i++) {
            var l = Ls[i], ri = _num(l.ri_in), ro = _num(l.ro_in), k = _num(l.k);
            if (!(ri > 0 && ro > ri && k > 0)) return _fail('BAD_LAYER', 'Layer ' + (l.name || i) + ': radii and conductivity must be positive (r_out > r_in).');
            R.push(Math.log(ro / ri) / (2 * Math.PI * k)); names.push(l.name || l.kind || ('L' + i));
        }
        var Rw = R.reduce(function (s, x) { return s + x; }, 0);
        var fTD = _num(spec.earth && spec.earth.fTD), ke = _num(spec.earth && spec.earth.ke);
        if (!(fTD > 0 && ke > 0)) return _fail('BAD_EARTH', 'The earth term needs f(t_D) and k_e above zero.');
        R.push(fTD / (2 * Math.PI * ke)); names.push('earth');
        var Rt = Rw + R[R.length - 1], Tf = _num(spec.Tf), Tei = _num(spec.Tei);
        if (!_fin(Tf) || !_fin(Tei)) return _fail('NO_TEMP', 'T_f and T_ei are needed.');
        var q = (Tf - Tei) / Rt, T = [Tf];
        R.forEach(function (x) { T.push(T[T.length - 1] - q * x); });
        T[T.length - 1] = Tei;
        var rto = _num(spec.r_to_in) > 0 ? _num(spec.r_to_in) : (Ls[0] ? _num(Ls[0].ro_in) : null);
        var Uto = rto > 0 && Rw > 0 ? 1 / (2 * Math.PI * (rto / 12) * Rw) : null;
        var ann = {};
        Ls.forEach(function (l, j) { if (l.kind === 'annulus') ann[l.name] = 0.5 * (T[j] + T[j + 1]); });
        return { ok: true, R: R, names: names, Rtot: Rt, Rwell: Rw, q: q, T: T, Uto: Uto, ann: ann, errors: [], warnings: [], verified: false, label: PROVISIONAL };
    }
    function _radial(str, md, k, dwb_in) {   // concentric build at md, inside → out
        var tubs = str.tub.filter(function (s) { return s.topMd <= md + 1e-6 && s.botMd >= md - 1e-6; });
        if (!tubs.length) return null;
        var t = tubs[0], L = [{ name: 'tubing', kind: 'wall', ri_in: t.id / 2, ro_in: t.od / 2, k: k.steel }];
        var cs = str.cas.filter(function (c) { return c.topMd <= md + 1e-6 && c.botMd >= md - 1e-6 && c.id > t.od + 1e-6; }).sort(function (a, b) { return a.id - b.id; });
        var rIn = t.od / 2, ai = 0;
        cs.forEach(function (c) {
            if (c.id / 2 <= rIn + 1e-9) return;
            var nm = ANN_NAMES[ai++] || ('X' + ai);
            L.push({ name: nm, kind: 'annulus', ri_in: rIn, ro_in: c.id / 2, k: (k.ann && _num(k.ann[nm]) > 0) ? _num(k.ann[nm]) : 0.36 });
            L.push({ name: 'casing ' + c.od + '"', kind: 'wall', ri_in: c.id / 2, ro_in: c.od / 2, k: k.steel });
            rIn = c.od / 2;
        });
        var rwb = dwb_in > 0 ? dwb_in / 2 : rIn;
        if (rwb > rIn + 1e-9) L.push({ name: 'cement', kind: 'cement', ri_in: rIn, ro_in: rwb, k: k.cem });
        return { layers: L, r_to_in: t.od / 2, rwb_in: Math.max(rwb, rIn), key: L.map(function (l) { return l.name + ':' + l.ri_in + ':' + l.ro_in; }).join('|') };
    }
    function annulusTemps(M, step, opts) {
        try { return _annulusTemps(M, step, opts || {}); }
        catch (e) { return _fail('ENGINE_ERROR', 'annulusTemps: ' + (e && e.message)); }
    }
    function _annulusTemps(M, step, opts) {
        if (!M || !M.well) return _fail('NO_MODEL', 'The well model is empty: describe the strings on Well Performance ③.');
        var warnings = [], I = M.integrity || {}, aT = _isObj(I.annT) ? I.annT : {}, oT = _isObj(opts.annT) ? opts.annT : {};
        var kAnn = Object.assign({ A: 0.36, B: 0.36, C: 0.36 }, _isObj(aT.k_ann) ? aT.k_ann : {}, _isObj(oT.k_ann) ? oT.k_ann : {});
        var k = { steel: _num(oT.k_steel) || _num(aT.k_steel) || 26, cem: _num(oT.k_cem) || _num(aT.k_cem) || 0.5, ann: kAnn };
        if (aT.convection || oT.convection) warnings.push(_w('CONVECTION_NOT_MODELLED', 'Natural convection in the annuli is not modelled: conduction only (an assumption).'));
        var heat = (M.well && M.well.heat) || {};
        var ke = _num(heat.ke) || 1.4, alpha = _num(heat.alpha) || 0.04, tHr = 24 * (_num(heat.tProd_d) || 30), basis = heat.Ubasis === 'ti' ? 'ti' : 'to';
        var str = _strings(M, null);
        if (!str.tub.length) return _fail('NO_TUBING', 'The well model has no tubing string.');
        var odMax = 0; str.tub.concat(str.cas).forEach(function (s) { if (s.od > odMax) odMax = s.od; });
        var dwb = _num(heat.dwb_in) > 0 ? _num(heat.dwb_in) : odMax;
        var WB = G.WTS_wellbore, rwbFt = dwb / 24, tD = alpha * tHr / (rwbFt * rwbFt);
        var fTD = WB && typeof WB.flowingTempF === 'function' ? WB.flowingTempF(tD) : ((tD <= 1.5) ? 1.1281 * Math.sqrt(tD) * (1 - 0.3 * Math.sqrt(tD)) : (0.4063 + 0.5 * Math.log(tD)) * (1 + 0.6 / tD));
        var pk = _packer(M, opts), tubBot = str.tub.reduce(function (m, s) { return Math.max(m, s.botMd); }, 0);
        var botMd = pk.md > 0 ? Math.min(pk.md, tubBot) : tubBot;
        var W = opts.W || _well(M), tvd = _tvdFn(W), geo = _geoFn(W);
        if (!geo) return _fail('NO_GEOTHERM', 'The annulus temperatures need a geotherm (surface and reservoir temperature) in the well model.', warnings);
        var st = _isObj(step) ? Object.assign({ kind: 'set', id: 'step' }, step) : { kind: 'set', id: 'static' };
        var cache = { tubOd: str.tub[0].od, tubId: str.tub[0].id };
        var tf = _isObj(opts.Tf) && typeof opts.Tf.at === 'function' ? opts.Tf : _stepTemp(M, W, st, botMd, warnings, cache);
        var tei = function (md) { return geo(tvd(md)); };
        // depth nodes: every 100 ft and every string end
        var cuts = [0, botMd];
        for (var m = GRID_FT; m < botMd; m += GRID_FT) cuts.push(m);
        str.tub.concat(str.cas).forEach(function (s) { [s.topMd, s.botMd].forEach(function (x) { if (x > 0 && x < botMd) cuts.push(x); }); });
        cuts.sort(function (a, b) { return a - b; });
        var nodes = []; cuts.forEach(function (x) { if (!nodes.length || x - nodes[nodes.length - 1] > 1e-6) nodes.push(x); });
        var at = function (md) {
            var rb = _radial(str, md, k, dwb); if (!rb) return null;
            var n = network({ Tf: tf.at(md), Tei: tei(md), layers: rb.layers, earth: { fTD: fTD, ke: ke }, r_to_in: rb.r_to_in });
            if (n.ok) { n.md = md; n.radial = rb; }
            return n.ok ? n : null;
        };
        var prof = [], annNames = {};
        nodes.forEach(function (md) { var n = at(md); if (n) { prof.push(n); Object.keys(n.ann).forEach(function (a) { annNames[a] = 1; }); } });
        if (!prof.length) return _fail('NO_PROFILE', 'No depth with a tubing string inside a casing.', warnings);
        function interp(md, get) {
            if (md <= prof[0].md) return get(prof[0]);
            for (var j = 1; j < prof.length; j++) if (md <= prof[j].md) { var a = prof[j - 1], b = prof[j], va = get(a), vb = get(b); if (!_fin(va) || !_fin(vb)) return _fin(vb) ? vb : va; return va + (vb - va) * (md - a.md) / (b.md - a.md); }
            return get(prof[prof.length - 1]);
        }
        var annuli = Object.keys(annNames).sort().map(function (nm) {
            var has = prof.filter(function (n) { return _fin(n.ann[nm]); });
            var top = has[0].md, bot = has[has.length - 1].md, S = 0, Lsum = 0;
            for (var j = 1; j < has.length; j++) { var l = has[j].md - has[j - 1].md; S += 0.5 * (has[j].ann[nm] + has[j - 1].ann[nm]) * l; Lsum += l; }
            return { name: nm, topMd: top, botMd: bot, tMean: Lsum > 0 ? S / Lsum : has[0].ann[nm],
                     tAt: function (md) { return interp(md, function (n) { return _fin(n.ann[nm]) ? n.ann[nm] : null; }); } };
        });
        // the report depth: opts.md, else the deepest node
        var ref = _num(opts.md) != null ? at(_num(opts.md)) : prof[prof.length - 1];
        if (!ref) ref = prof[prof.length - 1];
        // completion sections for the explicit "Use these U values on Well Performance" write (geo.layers rows on the model's basis)
        var layers = [], cur = null;
        prof.forEach(function (n, j) {
            if (j === prof.length - 1) return;
            var nxt = prof[j + 1], rb = _radial(str, 0.5 * (n.md + nxt.md), k, dwb);   // the section of this interval (its midpoint)
            if (!rb) return;
            var nm = network({ Tf: 1, Tei: 0, layers: rb.layers, earth: { fTD: fTD, ke: ke }, r_to_in: rb.r_to_in });
            if (!nm.ok) return;
            var key = rb.key;
            var Un = basis === 'ti' ? nm.Uto * rb.r_to_in / (rb.layers[0].ri_in) : nm.Uto;
            if (cur && cur.key === key) cur.bot = nxt.md;
            else { cur = { key: key, top: n.md, bot: nxt.md, U: Un }; layers.push(cur); }
        });
        layers = layers.slice(0, 20).map(function (l) { return [l.top, l.bot, Math.round(l.U * 1e6) / 1e6, ke]; });
        return { ok: true, step: st.id, kind: st.kind, tempSource: tf.src, md: ref.md, annuli: annuli,
            tubing: { tAt: tf.at }, earth: { tAt: tei }, R: ref.R, names: ref.names, Rtot: ref.Rtot, q: ref.q, T: ref.T, Uto: ref.Uto, ann: ref.ann,
            at: at, profile: prof.map(function (n) { return { md: n.md, tf: n.T[0], tei: n.T[n.T.length - 1], ann: n.ann, Uto: n.Uto, q: n.q }; }),
            layers: layers, Ubasis: basis, fTD: fTD, tD: tD, ke: ke, k: k, warnings: warnings, errors: [], verified: false, label: PROVISIONAL, note: LABEL };
    }
    annulusTemps.network = network;

    // ── steps from the Test Data Sheet (explicit user action; the page writes them through WTS_integrity_page.write) ───────────────
    function fromTestlog(periodIds, opts) {
        opts = opts || {};
        var T = G.WTS_testlog;
        if (!T || typeof T.periods !== 'function' || typeof T.compute !== 'function') return { ok: false, code: 'MISSING_ENGINE', steps: [], errors: ['The Test Data Sheet engine is not loaded.'], warnings: [], verified: false, label: PROVISIONAL };
        try {
            var rows = Array.isArray(opts.rows) ? opts.rows : (typeof T.rows === 'function' ? T.rows() : []);
            var setup = _isObj(opts.setup) ? opts.setup : (typeof T.setup === 'function' ? T.setup() : null);
            var C = T.compute(rows, setup), R = (C && C.rows) || [];
            var P = T.periods(rows, { setup: setup }) || [];
            var want = Array.isArray(periodIds) && periodIds.length ? periodIds.map(String) : null;
            var out = [], warnings = [];
            P.forEach(function (p) {
                if (want && want.indexOf(String(p.id)) === -1) return;
                if (out.length >= MAX_STEPS) return;
                var last = (p.rows && p.rows.length) ? R[p.rows[p.rows.length - 1]] : null;
                if (!last) { warnings.push(_w('EMPTY_PERIOD', 'Period ' + p.id + ' has no reading.')); return; }
                var rt = p.rates || {}, q = null;
                if (p.kind !== 'shutin' && (_fin(rt.oil_stbd) || _fin(rt.water_bwpd) || _fin(rt.gas_mscfd))) q = { qo: _fin(rt.oil_stbd) ? rt.oil_stbd : 0, qw: _fin(rt.water_bwpd) ? rt.water_bwpd : 0, qg_Mscfd: _fin(rt.gas_mscfd) ? rt.gas_mscfd : 0 };
                out.push({ id: ('tl-' + String(p.id)).replace(/[^A-Za-z0-9_-]/g, '').slice(0, 24), kind: p.kind === 'shutin' ? 'shutin' : 'flow',
                    thp_psig: _fin(last.whp_psig) ? last.whp_psig : null, csg_psig: _fin(last.csg_psig) ? last.csg_psig : null, tht_F: _fin(last.wht_F) ? last.wht_F : null,
                    q: q, source: 'testlog:' + String(p.id) });
            });
            if (want) want.forEach(function (id) { if (!P.some(function (p) { return String(p.id) === id; })) warnings.push(_w('NO_PERIOD', 'No period ' + id + ' on the Test Data Sheet.')); });
            return { ok: out.length > 0, steps: out, warnings: warnings, errors: out.length ? [] : ['No period to copy from the Test Data Sheet.'], verified: false, label: PROVISIONAL };
        } catch (e) { return { ok: false, code: 'ENGINE_ERROR', steps: [], errors: ['fromTestlog: ' + (e && e.message)], warnings: [], verified: false, label: PROVISIONAL }; }
    }

    var NS = G.WTS_wp_integrity = G.WTS_wp_integrity || {};   // merge, never replace; never NOT_BUILT on the namespace
    NS.stringForces = stringForces;
    NS.annulusTemps = annulusTemps;
    NS.steps = { fromTestlog: fromTestlog, KINDS: KINDS.slice(), MAX: MAX_STEPS };
    NS.TSF_CONST = Object.freeze({ E: E_STEEL, nu: NU, beta: BETA, marginFt: MARGIN_FT, steelLbIn3: STEEL_LB_IN3, gridFt: GRID_FT });
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf('WTS_wp_integrity:tsf'); if (si !== -1) G.__V5_STUBS.splice(si, 1); }

    // methods register (queue pattern; every row provisional or an assumption, never a default over a verified method)
    G.WTS_methods = G.WTS_methods || { queue: [] };
    var reg = G.WTS_methods.register || function (e) { G.WTS_methods.queue.push(e); };
    var REF = 'integ-tsf.test.js';
    reg({ key: 'integrity.tsf.lubinski', module: 'integrity', title: 'Test-string piston, ballooning and helical buckling (fictitious force, neutral point)', status: 'provisional', kind: 'method',
        source: 'Lubinski, Althouse & Logan, Helical buckling of tubing sealed in packers, 1962', test: REF + ' T52-STEP1', usedBy: ['integrity'], isDefault: false,
        note: 'own arithmetic only (no published worked example in the repo, O52-5); ΔL2 from zero compressive force at every inclination (conservative)' });
    reg({ key: 'integrity.tsf.hammerlindl', module: 'integrity', title: 'Anchored / landed / combination strings and the packer-to-casing load', status: 'provisional', kind: 'method',
        source: 'Hammerlindl, Movement, forces and stresses associated with combination tubing strings sealed in packers, 1977; Hammerlindl, Packer-to-tubing forces for intermediate packers, 1980',
        test: REF + ' T52-STEP1 / T52-HEAT-LANDED / T52-SPACEOUT', usedBy: ['integrity'], isDefault: false });
    reg({ key: 'integrity.tsf.seal', module: 'integrity', title: 'Seal length = upward + downward movement envelope over all steps + margin (2 ft)', status: 'assumption', kind: 'assumption',
        source: 'engineering practice; margin 2 ft ASSUMED', test: REF + ' T52-SPACEOUT', usedBy: ['integrity'], isDefault: true });
    reg({ key: 'integrity.buckle.sin', module: 'integrity', title: 'Sinusoidal buckling onset in an inclined hole', status: 'provisional', kind: 'method',
        source: 'Dawson & Paslay, Drill pipe buckling in inclined holes, 1984', test: REF + ' T52-BUCKLE-CRIT', usedBy: ['integrity'], isDefault: false });
    reg({ key: 'integrity.buckle.hel', module: 'integrity', title: 'Helical buckling onset (√2 × sinusoidal; the factor depends on the author)', status: 'provisional', kind: 'method',
        source: 'Chen, Lin & Cheatham, Tubing and casing buckling in horizontal wells, 1990', test: REF + ' T52-BUCKLE-CRIT', usedBy: ['integrity'], isDefault: false });
    reg({ key: 'integrity.annt.network',   // the plan's integrity.annT.network; the register keys are lower case (49-calc-methods _key)
         module: 'integrity', title: 'Annulus temperatures from concentric radial resistances (conduction only)', status: 'provisional', kind: 'method',
        source: 'Willhite, Over-all heat transfer coefficients in steam and hot water injection wells, 1967; Hasan & Kabir, Aspects of wellbore heat transfer during two-phase flow, 1994 (f(t_D))',
        test: 'integ-annt.test.js A52-NET', usedBy: ['integrity'], isDefault: false, note: 'annulus by conduction only and the annulus temperature = mean of its walls are ASSUMPTIONS' });
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, I = G.WTS_wp_integrity;
    if (!I || typeof I.stringForces !== 'function' || !I.stringForces.kernel) return;
    // T52-STEP1 free movement on one vertical section (3-1/2" 9.3 in 7" 26, bore 4.00, 10,000 ft, 8.6 ppg both sides)
    var nodes = [], g = [], pi0 = [], po0 = [], pi1 = [], dT = [];
    for (var m = 0; m <= 10000; m += 500) nodes.push(m);
    for (var k = 0; k < nodes.length - 1; k++) g.push({ md0: nodes[k], md1: nodes[k + 1], tvd0: nodes[k], tvd1: nodes[k + 1], sec: 0, rc: 1.388 });
    nodes.forEach(function (z) { pi0.push(0.4472 * z); po0.push(0.4472 * z); pi1.push(5000 + 0.4472 * z); dT.push(-30); });
    var r = I.stringForces.kernel({ packer: { type: 'free', bore_in: 4 }, grid: g, sections: [{ od: 3.5, id: 2.992, wAir_lbft: 9.3 }],
        steps: [{ id: 's', kind: 'set', pi: pi0, po: po0, dT: nodes.map(function () { return 0; }) }, { id: '1', kind: 'test', pi: pi1, po: po0, dT: dT }] });
    if (!(r.ok && Math.abs(r.steps[1].dL.total + 113.7632) < 1e-3) && typeof console !== 'undefined') console.warn('[49-calc-wp-integ-tsf self-test] T52-STEP1 ' + (r.ok ? r.steps[1].dL.total : r.code));
})();
