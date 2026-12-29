// =============================================================================
// WTS — 49-calc-wp-integ-apb.js  (Round 9; release 5.2 lane 5.2/L3 — annulus pressure build-up, item I3 of docs/V5X-PLAN.md §5.2)
// helper module: does not add a page to window.WTS_calcRegistry (Round 9, discovered by concat-round9.js).
// -----------------------------------------------------------------------------
// LOAD ORDER (§5.2.3 "File numbering"): this file sorts BEFORE the 5.0 49-calc-wp-integrity.js, so it MERGES into G.WTS_wp_integrity and
// never sets NOT_BUILT on the namespace. Everything it reads from other files (the 5.0 compute() / rating() / barlow(), the 5.2/L1 ratings(),
// the 5.2/L2 annulusTemps(), WTS_wellbore.rhoAt, WTS_tubulars, WTS_wp_well.build, WTS_gaspvt_z, WTS_wp_model.read) is looked up at CALL
// time; a missing or NOT_BUILT function is treated as absent (the engine falls back or says MISSING_ENGINE). Since 6.6 the water properties
// are worked out here (IAPWS-IF97 region 1), not from WTS_wellbore.rhoAt.
//
// SCREENING ONLY — "screening — not a design certification"; every method here is provisional (D17: verified:false, "provisional — not
// verified against a published example"); no published worked example of trapped-annulus pressure is in the repo (O52-5).
//
// MODEL (field units: psig, psia named, °F, bbl, 1/psi, 1/°F; frozen fixture tests/_v5x-52-shapes.js P52-*):
//   liquid-full annulus of reference volume V (bbl, from the strings or entered), linear increments (Halal & Mitchell 1994; Oudeman &
//   Bacarreza 1995):  dV_liquid / V = α dT − c_f dp,  dV_annulus / V = c_ann dp   →   dp = α dT / (c_f + c_ann)
//   props 'constant' (α, c entered): the exact linear form, one increment per chain step (P52-RIGID 8,000 psi, P52-BALLOON 5,993.63 psi).
//   props 'correlation' (water / brine without entered α, c): α = ∂v/∂T / v and c = −∂v/∂p / v of the IAPWS-IF97 region 1 equation for
//   liquid water (6.6; until 6.5 a B_w correlation, whose compressibility grows with pressure and read the build-up too low above ≈ 3,000 psia;
//   P52-WPROPS, tests/calc-eng66-e1.test.js proves the coefficients with the three check values of the release), at the
//   annulus mean pressure (surface psig + atmosphere + ½·G_ann·TVD_bottom) and mean temperature; a pressure-stepped march in sub-steps of
//   ≤ 2 °F and ≤ 100 psi with the properties at the sub-step midpoint. Outside T ≤ 600 °F / p ≤ 14,500 psia (edges inclusive) the
//   properties of the edge are used and the result carries PROPS_EXTRAPOLATED: no pass is given. Brine is taken as water.
//   Base oil / custom fluids need entered α and c (NEEDS_PROPS otherwise — no defaults are invented).
//   compliance c_ann (V52-D7, the WTS_wellbore.csys convention ψ·D/(E·t), ψ = 1): 'thin' (default)
//     c_ann = [D_ci³/t_c + D_to³/t_t] / (E·(D_ci² − D_to²))       (outer wall swells under the inner pressure, inner wall shrinks)
//   'lame' (provisional option): Lamé plane-stress radial displacements of both walls (ν 0.30, no axial stress):
//     u_outer(a) = p·a/E·[(a² + b²)/(b² − a²) + ν]   (outer string, bore a, OD b);   u_inner(b) = −p·b/E·[(b² + a²)/(b² − a²) − ν]
//     c_ann = 2·(a_o·u_o + b_i·|u_i|) / (p·(a_o² − b_i²))  → the thin form as the walls get thin;   'off': c_ann = 0 (rigid).
//   Tapered strings: c_ann volume-weighted over the depth segments (the csys convention).
//   chain (V52 §5.2.4 apb.chain, applied to every annulus in order): 'heat' dT (°F); 'step' stepId → the mean temperature of that operating step
//     from WTS_wp_integrity.annulusTemps (5.2/L2) over the annulus depth range; 'bleed' to_psig (volume bled = V·∫(c_f + c_ann) dp);
//     'topup' to_psig (fills a vacuum void first, then pumps to to_psig).
//   vacuum floor (ASSUMPTION, register integrity.apb.vacuum): a liquid-full annulus that cools below 0 psig is floored at 0 psig; the void
//     V·(c_f + c_ann)·(0 − p_unfloored) is the top-up volume (P52-CHAIN); the void is carried: a later heating fills it before the pressure rises.
//   gas cap (gasV_bbl > 0): volume balance V_ann(p) = V_l(p, T) + V_g(p, T), V_g = n·z·T_R / p (z from WTS_gaspvt_z; z = 1 with
//     Z_IDEAL when it is not available or opts.gas.z = 'ideal'), solved by bisection (P52-GASCAP 33.003 / 32.911 psia).
//   open annulus (open:true): connected to the surface, no build-up.
//   limits: MAASP = the 5.0 WTS_wp_integrity.compute() result of the annulus with the same name (reused, never recomputed); the outer
//     string burst and the inner string collapse ratings from 5.2/L1 ratings() when built, else the stored integrity.ratings rows through the
//     5.0 rating() / barlow(); allowable = min(MAASP, burst / DF_burst − max(0, (G_ann − G_back)·TVD_bottom), collapse / DF_collapse − max(0, (G_ann − G_in)·TVD_bottom)) over
//     the values that exist; G_in = the inside gradient of the 5.0 annulus row, else 0 (an empty inner string), as in the 5.0 compute() (6.6).
//   verdict: 'fail' (the highest chain pressure is above the allowable), 'needsRating' (no inner collapse rating, or no limit at all — never
//     ok), 'warn' (no 5.0 MAASP for this annulus, or extrapolated / defaulted properties), else 'ok'; within 10 % of the allowable the annulus
//     carries NEAR_LIMIT (⚠ on the page) — the frozen fixture P52-MAASP-CHECK pins 5,993.63 against 6,528 (91.8 %) as 'ok' (record §5.2.14 L3).
// Not modelled: the annuli are uncoupled (the pressure of one annulus does not load the walls of its neighbour), steady temperatures only
// (no transient heat-up), no cement / formation compliance, no fluid leak-off at an open shoe, no thermal expansion of the steel.
//
// PUBLIC (merged into window.WTS_wp_integrity): apb(model, chain, opts) → {ok, errors[], warnings[], annuli:[{name, V_bbl, c_ann, props,
//   steps:[{kind, dT, T_F, p_psig, dp, bleed_bbl, topUp_bbl, vacuum, void_bbl, unfloored_psig}], limit:{maasp, governing, burstOuter,
//   collapseInner, allowable, margin_psi}, verdict}], worst, verified:false, label}; helpers on the function: apb.props(p_psia, T_F, fluid),
//   apb.compliance(outer, inner, mode), apb.geometry(model, name, opts), apb.RANGE, apb.LIMITS.
// No timers, polling or function wrapping; pure (no DOM / storage).
// =============================================================================
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var NAME = 'WTS_wp_integrity:apb';
    var PROVISIONAL = 'provisional — not verified against a published example';
    var LABEL = 'screening — not a design certification';
    var E_STEEL = 30e6, NU = 0.30, PATM = 14.696, RANK = 459.67, BBL_PER_IN2_FT = 1 / 1029.4;   // (in² · ft) → bbl: 1/1029.4 (WTS_tubulars K)
    var RANGE = Object.freeze({ T_F: 600, p_psia: 14500 });       // liquid water, IAPWS-IF97 region 1 (it goes to 100 MPa and 623.15 K)
    // IAPWS-IF97 region 1, γ(π, τ) = Σ n·(7.1 − π)^I·(τ − 1.222)^J, π = p / 16.53 MPa, τ = 1386 K / T: [I, J, n]. The volume comes from ∂γ/∂π, so the
    // eight terms with I = 0 of the 34 drop out and are not listed. v = R·T/p·π·γ_π, R = 0.461526 kJ/(kg·K).
    var IF97 = [[1, -9, 0.28319080123804e-3], [1, -7, -0.60706301565874e-3], [1, -1, -0.18990068218419e-1], [1, 0, -0.32529748770505e-1], [1, 1, -0.21841717175414e-1], [1, 3, -0.52838357969930e-4],
        [2, -3, -0.47184321073267e-3], [2, 0, -0.30001780793026e-3], [2, 1, 0.47661393906987e-4], [2, 3, -0.44141845330846e-5], [2, 17, -0.72694996297594e-15],
        [3, -4, -0.31679644845054e-4], [3, 0, -0.28270797985312e-5], [3, 6, -0.85205128120103e-9], [4, -5, -0.22425281908000e-5], [4, -2, -0.65171222895601e-6], [4, 10, -0.14341729937924e-12],
        [5, -8, -0.40516996860117e-6], [8, -11, -0.12734301741641e-8], [8, -6, -0.17424871230634e-9], [21, -29, -0.68762131295531e-18], [23, -31, 0.14478307828521e-19],
        [29, -38, 0.26335781662795e-22], [30, -39, -0.11947622640071e-22], [31, -40, 0.18228094581404e-23], [32, -41, -0.93537087292458e-25]];
    var IF_P = 16.53, IF_T = 1386, IF_R = 0.461526e-3, MPA = 0.006894757293168361;      // MPa, K, m³·MPa/(kg·K), MPa per psi
    var LIMITS = Object.freeze({ annuli: 3, chain: 20, dTsub: 2, dpSub: 100, nearFrac: 0.9 });
    var NAMES = ['A', 'B', 'C'];

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _num(v) { if (v === null || v === undefined || v === '') return null; var x = typeof v === 'number' ? v : parseFloat(String(v).replace(',', '.')); return _fin(x) ? x : null; }
    function _isObj(o) { return !!o && typeof o === 'object' && !Array.isArray(o); }
    function _w(code, msg, v) { var o = { code: code, msg: String(msg).slice(0, 299) }; if (v) o.v = v; return o; }   // v: the numbers of the text (field units) for a display in the page units
    function _fn(o, k) { var f = o ? o[k] : null; return (typeof f === 'function' && !f.NOT_BUILT) ? f : null; }
    function _per(v, name) { if (_isObj(v)) return _num(v[name]); return _num(v); }   // a number or {A:…, B:…}
    function _r(x, d) { var k = Math.pow(10, d); return Math.round(x * k) / k; }

    // ── water properties: specific volume of IAPWS-IF97 region 1 and its derivatives ──────────────────────────────────────────────
    // p MPa, T K → {v m³/kg, beta 1/K (thermal expansion), kappa 1/MPa (compressibility)}
    function water97(p, T) {
        var a = 7.1 - p / IF_P, t = IF_T / T, b = t - 1.222, g = 0, gp = 0, gt = 0, ap = [1], bp = [1], bn = [1], i;
        for (i = 1; i <= 32; i++) ap[i] = ap[i - 1] * a;
        for (i = 1; i <= 17; i++) bp[i] = bp[i - 1] * b;
        for (i = 1; i <= 42; i++) bn[i] = bn[i - 1] / b;
        for (i = 0; i < IF97.length; i++) {
            var q = IF97[i], I = q[0], J = q[1], x = q[2] * I * (J < 0 ? bn[-J] : bp[J]);
            g -= x * ap[I - 1];                                                                    // γ_π
            if (I > 1) gp += x * (I - 1) * ap[I - 2];                                              // γ_ππ
            if (J) gt -= q[2] * I * J * (J - 1 < 0 ? bn[1 - J] : bp[J - 1]) * ap[I - 1];           // γ_πτ
        }
        return { v: IF_R * T * g / IF_P, beta: (1 - t * gt / g) / T, kappa: -gp / g / IF_P };
    }
    function props(p_psia, T_F, fluid) {
        var p = _num(p_psia), T = _num(T_F);
        if (!(_fin(p) && p > 0 && _fin(T))) return { ok: false, code: 'BAD_INPUT', errors: ['props need p > 0 psia and T °F'], warnings: [] };
        var w = water97(Math.min(p, RANGE.p_psia) * MPA, (Math.max(32, Math.min(T, RANGE.T_F)) + RANK) / 1.8), alpha = w.beta / 1.8, c = w.kappa * MPA;
        if (!(_fin(alpha) && _fin(c) && c > 0)) return { ok: false, code: 'PROPS_FAILED', errors: ['the water properties could not be evaluated'], warnings: [] };
        var ext = T > RANGE.T_F || p > RANGE.p_psia;
        var warnings = ext ? [_w('PROPS_EXTRAPOLATED', 'Water properties at ' + _r(p, 1) + ' psia / ' + _r(T, 1) + ' °F are outside the water data (T ≤ ' + RANGE.T_F + ' °F, p ≤ ' + RANGE.p_psia + ' psia): the values of the edge are used.')] : [];
        return { ok: true, alpha: alpha, c: c, source: 'correlation', extrapolated: ext, warnings: warnings, verified: false };
    }

    // ── compliance of one annulus section: outer string {id, wall}, inner string {od, wall} ──────────────────────────────────────────
    function compliance(outer, inner, mode) {
        mode = mode === 'lame' || mode === 'off' ? mode : 'thin';
        if (mode === 'off') return 0;
        var Dci = _num(outer && outer.id), tc = _num(outer && outer.wall), Dto = _num(inner && inner.od), tt = _num(inner && inner.wall);
        if (!(Dci > 0 && tc > 0 && Dto > 0 && tt > 0 && Dci > Dto)) return null;
        var A = Dci * Dci - Dto * Dto;
        if (mode === 'thin') return (Dci * Dci * Dci / tc + Dto * Dto * Dto / tt) / (E_STEEL * A);
        var a = Dci / 2, b = a + tc, ai = Dto / 2 - tt, bi = Dto / 2;   // outer string bore a, OD b; inner string bore ai, OD bi
        if (!(ai > 0)) return null;
        var uo = a / E_STEEL * ((a * a + b * b) / (b * b - a * a) + NU);          // per psi of annulus pressure (outward)
        var ui = bi / E_STEEL * ((bi * bi + ai * ai) / (bi * bi - ai * ai) - NU); // per psi (inward)
        return 2 * (a * uo + bi * ui) / (a * a - bi * bi);
    }

    // ── geometry of annulus A / B / C from the well model strings ───────────────────────────────────────────────────────────────────
    function _strings(M) {
        var S = M && M.well && Array.isArray(M.well.strings) ? M.well.strings : [];
        // a string inside the tubing bounds no annulus here and does not say where annulus A ends (WTS_wp_well.innerTubing; [] for every other well)
        var inn = G.WTS_wp_well && typeof G.WTS_wp_well.innerTubing === 'function' ? G.WTS_wp_well.innerTubing(S) : [];
        return S.map(function (s, i) { return inn.indexOf(i) !== -1 ? {} : { i: i, kind: s.kind, id: _num(s.id), od: _num(s.od), wall: _num(s.wall), topMd: _num(s.topMd) || 0, botMd: _num(s.botMd) }; })
            .filter(function (s) { return s.id > 0 && s.od > s.id && _fin(s.botMd) && s.botMd > s.topMd; })
            .map(function (s) { if (!(s.wall > 0)) s.wall = (s.od - s.id) / 2; return s; });
    }
    function _packerMd(M) {
        var I = M && _isObj(M.integrity) ? M.integrity : {}, pk = _isObj(I.packer) ? _num(I.packer.md) : null;
        if (pk > 0) return { md: pk, source: 'integrity' };
        var gl = M && M.lift && M.lift.gl ? _num(M.lift.gl.packerMd) : null;
        return gl > 0 ? { md: gl, source: 'lift' } : null;
    }
    function geometry(M, name, o) {
        o = o || {};
        var S = _strings(M), warnings = [];
        var tub = S.filter(function (s) { return s.kind === 'tubing'; }).sort(function (x, y) { return x.topMd - y.topMd; });
        var surfCas = S.filter(function (s) { return s.kind !== 'tubing' && s.topMd <= 1; }).sort(function (x, y) { return x.id - y.id; });
        var k = NAMES.indexOf(name), inner = [], outer = [], bot = null;
        if (k < 0) return { ok: false, code: 'BAD_ANNULUS', errors: ['annulus ' + name + ': only A, B and C'], warnings: [] };
        if (k === 0) {
            if (!tub.length) return { ok: false, code: 'NO_STRINGS', errors: ['annulus A needs a tubing string in the well model'], warnings: [] };
            inner = tub;
            outer = S.filter(function (s) { return s.kind !== 'tubing'; });
            var pk = _packerMd(M);
            if (pk) bot = pk.md;
            else { bot = tub.reduce(function (m, s) { return Math.max(m, s.botMd); }, 0); warnings.push(_w('NO_PACKER', 'Annulus A: no packer depth (integrity packer or the gas-lift packer) — the annulus is taken to the tubing bottom ' + Math.round(bot) + ' ft MD.', { md: bot })); }
        } else {
            if (surfCas.length < k + 1) return { ok: false, code: 'NO_STRINGS', errors: ['annulus ' + name + ' needs ' + (k + 1) + ' casing strings that reach the surface'], warnings: [] };
            inner = [surfCas[k - 1]]; outer = [surfCas[k]];
            bot = Math.min(surfCas[k - 1].botMd, surfCas[k].botMd);
            warnings.push(_w('VOLUME_TO_SHOE', 'Annulus ' + name + ': the volume is taken to ' + Math.round(bot) + ' ft MD (the shallower shoe); the top of cement is not modelled — enter the volume if known.', { md: bot }));
        }
        // depth segments between every string boundary
        var cuts = [0, bot];
        inner.concat(outer).forEach(function (s) { [s.topMd, s.botMd].forEach(function (d) { if (d > 0 && d < bot) cuts.push(d); }); });
        cuts = cuts.sort(function (x, y) { return x - y; }).filter(function (d, i, a) { return i === 0 || d - a[i - 1] > 1e-6; });
        var segs = [], V = 0, VC = 0, okC = true, mode = o.ballooning;
        for (var j = 0; j + 1 < cuts.length; j++) {
            var m = (cuts[j] + cuts[j + 1]) / 2, len = cuts[j + 1] - cuts[j];
            var si = inner.filter(function (s) { return s.topMd <= m && s.botMd >= m; }).sort(function (x, y) { return y.od - x.od; })[0];
            var cand = outer.filter(function (s) { return s.topMd <= m && s.botMd >= m && (!si || s.id > si.od); }).sort(function (x, y) { return x.id - y.id; });
            var so = cand[0];
            if (!si || !so) { warnings.push(_w('GEOMETRY_GAP', 'Annulus ' + name + ': no ' + (!si ? 'inner' : 'outer') + ' string between ' + Math.round(cuts[j]) + ' and ' + Math.round(cuts[j + 1]) + ' ft MD — that interval is left out of the volume.')); continue; }
            var cap = (so.id * so.id - si.od * si.od) * BBL_PER_IN2_FT, v = cap * len;
            var c = compliance(so, si, mode);
            if (c == null) okC = false; else VC += v * c;
            V += v;
            segs.push({ topMd: cuts[j], botMd: cuts[j + 1], outerStr: so.i, innerStr: si.i, outerId: so.id, innerOd: si.od, cap_bbl_ft: cap, V_bbl: v, c_ann: c });
        }
        if (!segs.length) return { ok: false, code: 'NO_STRINGS', errors: ['annulus ' + name + ': no inner / outer string pair found'], warnings: warnings };
        var top = segs[0];
        return { ok: true, name: name, topMd: 0, botMd: bot, V_bbl: V, c_ann: okC && V > 0 ? VC / V : null, segments: segs, warnings: warnings,
                 outerStr: top.outerStr, innerStr: top.innerStr };
    }

    // ── ratings of a string (5.2/L1 ratings() when built, else the stored rows through the 5.0 rating()) ────────────────────────────
    function _ratingOf(M, strIdx) {
        var NS = G.WTS_wp_integrity || {}, s = M && M.well && Array.isArray(M.well.strings) ? M.well.strings[strIdx] : null;
        if (!s) return null;
        var I = M && _isObj(M.integrity) ? M.integrity : {};
        var row = (Array.isArray(I.ratings) ? I.ratings : []).filter(function (r) { return _isObj(r) && r.str === strIdx; })[0] || {};
        var od = _num(s.od), id = _num(s.id), wall = _num(s.wall) || (od - id) / 2;
        var grade = typeof row.grade === 'string' ? row.grade.toUpperCase() : null, GR = NS.GRADES || {};
        var Yp = _num(row.Yp_psi) || (grade && GR[grade]) || null;
        var Lr = _fn(NS, 'ratings'), Pf = _fn(NS, 'pipeFor');
        if (Lr) {
            try {
                var Pp = Pf ? Pf(M, strIdx) : null, no = function (w) { return !!(Pp && (Pp.odd || []).some(function (q) { return q.what === w && q.refused; })); };       // a rating above what the pipe can hold is not used (6.6)
                var r = Lr({ od_in: od, id_in: id, wall_in: wall, Yp_psi: Yp, burst_psi: no('burst') ? null : _num(row.burst_psi), collapse_psi: no('collapse') ? null : _num(row.collapse_psi), tension_lbf: _num(row.tension_lbf) }, {});
                if (r && r.ok !== false && (_fin(r.burst_psi) || r.collapse_psi === null || _fin(r.collapse_psi))) return { burst_psi: _fin(r.burst_psi) ? r.burst_psi : null, collapse_psi: _fin(r.collapse_psi) ? r.collapse_psi : null, from: 'ratings' };
            } catch (e) { /* fall back to the 5.0 rating */ }
        }
        var R50 = _fn(NS, 'rating');
        if (R50) {
            var q = R50({ od_in: od, wall_in: wall, Yp_psi: Yp, grade: grade, burst_psi: _num(row.burst_psi), collapse_psi: _num(row.collapse_psi) });
            return { burst_psi: _fin(q.burst_psi) ? q.burst_psi : null, collapse_psi: _fin(q.collapse_psi) ? q.collapse_psi : null, from: 'rating' };
        }
        var bt = _num(row.burst_psi);
        if (!(bt > 0) && Yp > 0 && od > 0 && wall > 0) bt = 0.875 * 2 * Yp * wall / od;
        return { burst_psi: bt > 0 ? bt : null, collapse_psi: _num(row.collapse_psi) > 0 ? _num(row.collapse_psi) : null, from: 'local' };
    }

    // ── temperatures for 'step' chain items (5.2/L2 annulusTemps at call time) ───────────────────────────────────────────────────────
    function _meanOver(fn, top, bot) {
        if (typeof fn !== 'function' || !(bot > top)) return null;
        var n = 50, s = 0;
        for (var i = 0; i <= n; i++) { var md = top + (bot - top) * i / n, t = fn(md); if (!_fin(t)) return null; s += (i === 0 || i === n ? 0.5 : 1) * t; }
        return s / n;
    }
    function _annTemp(M, step, name, top, bot, opts) {
        var AT = _fn(G.WTS_wp_integrity || {}, 'annulusTemps');
        if (!AT) return { ok: false, code: 'MISSING_ENGINE' };
        var r; try { r = AT(M, step, opts && opts.annT ? opts.annT : {}); } catch (e) { r = null; }
        if (!r || r.ok === false || !Array.isArray(r.annuli)) return { ok: false, code: 'NO_ANNULUS_TEMPS', msg: r && r.errors ? r.errors.join(' ') : '' };
        var a = r.annuli.filter(function (x) { return x && x.name === name; })[0];
        if (!a) return { ok: false, code: 'NO_ANNULUS_TEMPS' };
        var t = _meanOver(a.tAt, top, bot);
        if (!_fin(t)) t = _num(a.tMean);
        return _fin(t) ? { ok: true, T_F: t } : { ok: false, code: 'NO_ANNULUS_TEMPS' };
    }
    // static geotherm mean over [0, bot] MD (M.well.geo + M.res.T_F at the mid-perforations) — the initial temperature when nothing better
    function _geoMean(M, tvdAt, bot) {
        var geo = M && M.well && M.well.geo ? M.well.geo : null, surf = geo ? _num(geo.surfT_F) : null, resT = M && M.res ? _num(M.res.T_F) : null;
        var pts = (geo && Array.isArray(geo.points) ? geo.points : []).map(function (p) { return [_num(p && p[0]), _num(p && p[1])]; }).filter(function (p) { return _fin(p[0]) && _fin(p[1]); }).sort(function (a, b) { return a[0] - b[0]; });
        if (_fin(surf) && !(pts.length && pts[0][0] === 0)) pts.unshift([0, surf]);
        var mid = M && M.well ? (_num(M.well.midPerfMd) || ((_num(M.well.perfTopMd) + _num(M.well.perfBotMd)) / 2)) : null;
        if (pts.length === 1 && _fin(resT) && _fin(mid) && mid > 0) pts.push([tvdAt(mid), resT]);
        if (pts.length < 2) return null;
        var f = function (tvd) { var k = 1; while (k < pts.length - 1 && tvd > pts[k][0]) k++; var a = pts[k - 1], b = pts[k]; return b[0] > a[0] ? a[1] + (b[1] - a[1]) * (tvd - a[0]) / (b[0] - a[0]) : a[1]; };
        return _meanOver(function (md) { return f(tvdAt(md)); }, 0, bot);
    }

    // ── one annulus through the chain ───────────────────────────────────────────────────────────────────────────────────────────────
    function _gasZ(sg, p_psia, T_F, gopt) {
        if (gopt.ideal) return { z: 1, ideal: true };
        var f = G.WTS_gaspvt_z;
        if (typeof f !== 'function') return { z: 1, ideal: true };
        try { var r = f({ sg: sg, p: p_psia, t: T_F, n2: gopt.n2 || 0, co2: gopt.co2 || 0, h2s: gopt.h2s || 0 }); if (r && r.ok && _fin(r.z) && r.z > 0) return { z: r.z, ideal: false }; } catch (e) { /* ideal below */ }
        return { z: 1, ideal: true };
    }
    function _bisect(f, lo, hi) {
        var flo = f(lo), fhi = f(hi), k = 0;
        while (flo * fhi > 0 && k < 60) { hi *= 2; fhi = f(hi); k++; }
        if (flo * fhi > 0) return null;
        for (var i = 0; i < 200 && (hi - lo) > 1e-10 * Math.max(1, hi); i++) { var m = (lo + hi) / 2, fm = f(m); if (fm * flo > 0) { lo = m; flo = fm; } else hi = m; }
        return (lo + hi) / 2;
    }

    function _runAnnulus(M, spec, chain, ctx) {
        var name = spec.name, warnings = [], errors = [];
        var I = M && _isObj(M.integrity) ? M.integrity : {};
        var mode = spec.ballooning === 'lame' || spec.ballooning === 'off' ? spec.ballooning : 'thin';
        var geo = geometry(M, name, { ballooning: mode });
        (geo.warnings || []).forEach(function (w) { warnings.push(w); });
        var V = _num(spec.V_bbl) > 0 ? _num(spec.V_bbl) : (geo.ok ? geo.V_bbl : null), Vsrc = _num(spec.V_bbl) > 0 ? 'user' : 'strings';
        if (Vsrc === 'user') warnings = warnings.filter(function (w) { return w.code !== 'VOLUME_TO_SHOE'; });
        var out = { name: name, open: !!spec.open, V_bbl: V, Vsource: Vsrc, Vstrings_bbl: geo.ok ? geo.V_bbl : null, topMd: 0, botMd: geo.ok ? geo.botMd : null,
                    ballooning: mode, c_ann: null, props: null, gas: null, steps: [], pMax_psig: null, limit: null, verdict: null, warnings: warnings, errors: errors };
        if (!(V > 0)) { errors.push('annulus ' + name + ': no volume (' + (geo.errors || []).join(' ') + ' — enter the annulus volume)'); return out; }
        var cAnn = mode === 'off' ? 0 : (geo.ok ? geo.c_ann : null);
        if (cAnn == null) { cAnn = 0; warnings.push(_w('NO_COMPLIANCE', 'Annulus ' + name + ': the string walls are not known, so ballooning is left out (rigid annulus, conservative).')); }
        out.c_ann = cAnn;
        // fluid properties
        var fluid = ['water', 'brine', 'oil', 'custom'].indexOf(spec.fluid) !== -1 ? spec.fluid : 'water';
        var aU = _num(spec.alpha), cU = _num(spec.c), constant = aU > 0 && cU != null && cU >= 0;
        if (!constant && (aU != null || cU != null) && (fluid === 'water' || fluid === 'brine'))
            warnings.push(_w('PROPS_PARTIAL', 'Annulus ' + name + ': enter both α and c to use your own values — the water properties are used.'));
        if (!constant && (fluid === 'oil' || fluid === 'custom')) { errors.push('annulus ' + name + ': a ' + (fluid === 'oil' ? 'base oil' : 'custom fluid') + ' needs the thermal expansion α (1/°F) and the compressibility c (1/psi) — NEEDS_PROPS'); out.code = 'NEEDS_PROPS'; return out; }
        // initial state
        var p0 = _per(ctx.opts.p0_psig, name); if (!_fin(p0)) p0 = 0;
        var Gann = _annGrad(I, name);
        var tvdBot = out.botMd != null ? ctx.tvdAt(out.botMd) : 0;
        var T0 = _per(ctx.opts.T0_F, name), T0src = 'opts';
        if (!_fin(T0)) { var setStep = (Array.isArray(I.steps) ? I.steps : []).filter(function (s) { return _isObj(s) && s.kind === 'set'; })[0];
            var tr = _annTemp(M, setStep || { id: 'set', kind: 'set' }, name, 0, out.botMd, ctx.opts); if (tr.ok) { T0 = tr.T_F; T0src = 'annulusTemps'; } }
        if (!_fin(T0)) { var gm = _geoMean(M, ctx.tvdAt, out.botMd); if (_fin(gm)) { T0 = gm; T0src = 'geotherm'; } }
        var gasV = _num(spec.gasV_bbl) > 0 ? _num(spec.gasV_bbl) : 0;
        if (gasV >= V) { errors.push('annulus ' + name + ': the gas cap is not smaller than the annulus volume'); return out; }
        if (!_fin(T0)) { T0 = 100; T0src = 'default'; if (!constant || gasV > 0) warnings.push(_w('T0_DEFAULT', 'Annulus ' + name + ': no initial temperature (enter it, or the geotherm / annulus temperatures) — 100 °F is assumed for the ' + (gasV > 0 ? 'gas cap' : 'water properties') + '.', { T: 100 })); }
        var patm = _num(ctx.opts.patm_psia) > 0 ? _num(ctx.opts.patm_psia) : PATM;
        var pMean = function (p) { return Math.max(1, p + patm + 0.5 * Gann * tvdBot); };
        var extr = false;
        var pr = function (p, T) {
            if (constant) return { alpha: aU, c: cU };
            var q = props(pMean(p), T, { rhoPpg: Gann / 0.052 });
            if (!q.ok) return null;
            if (q.extrapolated) extr = true;
            return q;
        };
        var first = pr(Math.max(p0, 0), T0);
        if (!first) { errors.push('annulus ' + name + ': the water properties could not be evaluated — enter α and c'); out.code = 'PROPS_FAILED'; return out; }
        out.props = { alpha: first.alpha, c: first.c, source: constant ? 'user' : 'correlation', fluid: fluid, extrapolated: false, at: { p_psia: _r(pMean(Math.max(p0, 0)), 2), T_F: _r(T0, 2) } };
        out.T0_F = T0; out.T0source = T0src; out.p0_psig = p0;
        // gas cap state
        var gopt = _isObj(ctx.opts.gas) ? ctx.opts.gas : {}, sg = _num(gopt.sg) > 0 ? _num(gopt.sg) : (M && M.fluid && _num(M.fluid.sgg) > 0 ? _num(M.fluid.sgg) : 0.65);
        gopt = { ideal: gopt.z === 'ideal', n2: _num(gopt.n2), co2: _num(gopt.co2), h2s: _num(gopt.h2s) };
        var st = { q: p0, p: p0, T: T0, Va: V, Vl: V - gasV, idealSeen: false };
        if (gasV > 0) {
            var z0 = _gasZ(sg, p0 + patm, T0, gopt); if (z0.ideal) st.idealSeen = true;
            st.n = (p0 + patm) * gasV / (z0.z * (T0 + RANK));
            out.gas = { V0_bbl: gasV, sg: sg, ideal: !!gopt.ideal };
        }
        if (out.open) {
            warnings.push(_w('OPEN_ANNULUS', 'Annulus ' + name + ' is open to the surface: no pressure build-up.'));
        }
        var steps = (Array.isArray(chain) ? chain : []).filter(_isObj).slice(0, LIMITS.chain);
        steps.forEach(function (ch, idx) {
            var kind = ['heat', 'bleed', 'topup', 'step'].indexOf(ch.kind) !== -1 ? ch.kind : null;
            var rec = { kind: kind || String(ch.kind), dT: 0, T_F: null, p_psig: null, dp: 0, bleed_bbl: 0, topUp_bbl: 0, vacuum: false, void_bbl: 0, unfloored_psig: null };
            var pStart = gasV > 0 ? st.p : Math.max(st.q, 0);
            if (!kind) { warnings.push(_w('BAD_STEP', 'Annulus ' + name + ', chain item ' + (idx + 1) + ': unknown kind — skipped.')); }
            var dT = 0;
            if (kind === 'heat') {
                dT = _isObj(ch.dT) ? _num(ch.dT[name]) : _num(ch.dT);
                if (!_fin(dT)) { warnings.push(_w('NO_DT', 'Annulus ' + name + ', chain item ' + (idx + 1) + ': enter the temperature change (°F).')); dT = 0; }
            } else if (kind === 'step') {
                var stp = (Array.isArray(I.steps) ? I.steps : []).filter(function (s) { return _isObj(s) && s.id != null && String(s.id) === String(ch.stepId); })[0];
                if (!stp) { warnings.push(_w('NO_STEP', 'Annulus ' + name + ', chain item ' + (idx + 1) + ': operating step "' + String(ch.stepId).slice(0, 20) + '" not found — skipped.')); }
                else {
                    var ta = _annTemp(M, stp, name, 0, out.botMd, ctx.opts);
                    if (ta.ok) dT = ta.T_F - st.T;
                    else if (ta.code === 'MISSING_ENGINE') { warnings.push(_w('MISSING_ENGINE', 'Annulus ' + name + ', chain item ' + (idx + 1) + ': the annulus temperatures (test-string tab) are not available — enter a temperature change instead.')); rec.code = 'MISSING_ENGINE'; }
                    else warnings.push(_w('NO_ANNULUS_TEMPS', 'Annulus ' + name + ', chain item ' + (idx + 1) + ': no annulus temperature for that step — skipped.'));
                }
            }
            if (out.open) {
                st.T += dT; rec.dT = dT; rec.T_F = st.T; rec.p_psig = p0; rec.dp = 0; out.steps.push(rec); return;
            }
            if (gasV > 0) _gasStep(st, kind, dT, ch, rec, pr, cAnn, sg, gopt, patm, constant, warnings, name);
            else _liqStep(st, kind, dT, ch, rec, pr, cAnn, V, constant, warnings, name);
            rec.dT = dT; rec.T_F = st.T;
            rec.dp = rec.p_psig - pStart;
            out.steps.push(rec);
        });
        if (!steps.length) warnings.push(_w('NO_CHAIN', 'Annulus ' + name + ': no chain step — add a heating step.'));
        if (st.idealSeen && gasV > 0 && !gopt.ideal) warnings.push(_w('Z_IDEAL', 'Annulus ' + name + ': the gas z-factor could not be evaluated — ideal gas (z = 1) is used.'));
        if (extr) { out.props.extrapolated = true; warnings.push(_w('PROPS_EXTRAPOLATED', 'Annulus ' + name + ': beyond the water data (T ≤ ' + RANGE.T_F + ' °F, p ≤ ' + RANGE.p_psia + ' psia). The real pressure can be higher.', { T: RANGE.T_F, p: RANGE.p_psia })); }
        var pmax = p0; out.steps.forEach(function (s) { if (_fin(s.p_psig) && s.p_psig > pmax) pmax = s.p_psig; });
        out.pMax_psig = pmax;
        // limits and verdict
        out.limit = _limits(M, name, geo, ctx);
        var L = out.limit, judged = steps.length > 0 || p0 > 0;
        out.unsure = !out.open && (extr || (steps.length > 0 && warnings.some(function (w) { return ['NO_DT', 'NO_STEP', 'NO_ANNULUS_TEMPS', 'MISSING_ENGINE', 'BAD_STEP', 'NO_CONVERGE'].indexOf(w.code) !== -1; })) || (T0src === 'default' && (!constant || gasV > 0)));       // the pressure itself is not certain (6.6: no pass then)
        if (out.open) out.verdict = 'ok';
        else if (L.allowable == null) out.verdict = 'needsRating';
        else if (pmax > L.allowable + 1e-9) out.verdict = judged ? 'fail' : 'warn';      // nothing entered yet: said, not failed
        else if (L.collapseInner == null) out.verdict = 'needsRating';
        else if (L.maasp == null || extr || (T0src === 'default' && (!constant || gasV > 0))) out.verdict = 'warn';
        else out.verdict = 'ok';
        if (L.allowable != null) L.margin_psi = L.allowable - pmax;
        if (!out.open && L.allowable != null && pmax <= L.allowable && pmax > LIMITS.nearFrac * L.allowable)
            warnings.push(_w('NEAR_LIMIT', 'Annulus ' + name + ': the highest pressure ' + _r(pmax, 1) + ' psig is within 10 % of the allowable ' + _r(L.allowable, 1) + ' psig.', { p: pmax, lim: L.allowable }));
        if (!out.open && L.collapseInner == null) warnings.push(_w('COLLAPSE_RATING_NEEDED', 'Annulus ' + name + ': the inner string has no collapse rating — collapse rating needed (enter it on ① Well & pipe).'));
        if (!out.open && L.maasp == null) warnings.push(_w('NO_MAASP', 'Annulus ' + name + ': no annulus pressure limit (MAASP) entered on Nodal Analysis, Annuli — checked against the ratings only.'));
        return out;
    }
    function _annGrad(I, name) {
        var a = (Array.isArray(I.annuli) ? I.annuli : []).filter(function (x) { return _isObj(x) && x.name === name; })[0];
        if (a && _num(a.G_ann_psi_ft) > 0) return _num(a.G_ann_psi_ft);
        if (a && _num(a.ann_ppg) > 0) return _num(a.ann_ppg) * 0.052;
        var f = _isObj(I.fluids) ? I.fluids : {};
        var ppg = name === 'A' ? _num(f.packer_ppg) : _num(f.mudBehind_ppg);
        return ppg > 0 && ppg < 30 ? ppg * 0.052 : 0.465;
    }
    // what stands outside the outer string against burst: the gradient of the annulus row, else the back-up of the load cases (6.6)
    function _backGrad(M, I, row) {
        if (row && _num(row.G_back_psi_ft) != null) return _num(row.G_back_psi_ft);
        var f = _isObj(I.fluids) ? I.fluids : {}, g = _num(f.backup_psift);
        return g != null && g >= 0 && g < 1.56 ? g : 0.465;
    }
    function _limits(M, name, geo, ctx) {
        var NS = G.WTS_wp_integrity || {}, I = M && _isObj(M.integrity) ? M.integrity : {};
        var L = { maasp: null, governing: null, burstOuter: null, collapseInner: null, allowable: null, margin_psi: null, df: null, basis: [] };
        var C = ctx.compute;
        if (C && Array.isArray(C.annuli)) { var a = C.annuli.filter(function (x) { return x.name === name; })[0]; if (a && _fin(a.maasp_psi)) { L.maasp = a.maasp_psi; L.governing = a.governing; } }
        var df = _fn(NS, 'dfOf') ? NS.dfOf(M) : _isObj(I.df) ? I.df : {}, DFD = NS.DF_DEFAULT || { burst: 1.1, collapse: 1.0 };
        var dfb = _num(df.burst) > 0 ? _num(df.burst) : DFD.burst, dfc = _num(df.collapse) > 0 ? _num(df.collapse) : DFD.collapse;
        L.df = { burst: dfb, collapse: dfc };
        if (geo && geo.ok) {
            var ro = _ratingOf(M, geo.outerStr), ri = _ratingOf(M, geo.innerStr);
            if (ro && ro.burst_psi > 0) L.burstOuter = ro.burst_psi;
            if (ri && ri.collapse_psi > 0) L.collapseInner = ri.collapse_psi;
            // the weight of the annulus fluid already loads the inner string at the bottom; inside: the gradient of the annulus row, else empty (6.6)
            var row = (Array.isArray(I.annuli) ? I.annuli : []).filter(function (x) { return _isObj(x) && x.name === name; })[0], gIn = row ? _num(row.G_in_psi_ft) : null;
            L.collapseHead = Math.max(0, (_annGrad(I, name) - (gIn != null ? gIn : 0)) * ctx.tvdAt(geo.botMd)); L.innerEmpty = !(gIn > 0);
            // and loads the outer string at the bottom where it is heavier than what stands outside, as in the 5.0 compute() (6.6)
            L.burstHead = Math.max(0, (_annGrad(I, name) - _backGrad(M, I, row)) * ctx.tvdAt(geo.botMd));
        }
        var cands = [];
        if (L.maasp != null) cands.push({ v: L.maasp, b: 'MAASP (' + (L.governing || '') + ')' });
        if (L.burstOuter != null) cands.push({ v: L.burstOuter / dfb - L.burstHead, b: 'outer burst / DF' + (L.burstHead > 0 ? ' − weight of the annulus fluid over the back-up' : '') });
        if (L.collapseInner != null) cands.push({ v: L.collapseInner / dfc - L.collapseHead, b: 'inner collapse / DF' + (L.collapseHead > 0 ? ' − weight of the annulus fluid' + (L.innerEmpty ? ', inner string empty' : '') : '') });
        cands.forEach(function (c) { if (L.allowable == null || c.v < L.allowable) { L.allowable = c.v; L.allowableBasis = c.b; } });
        return L;
    }
    // liquid-full annulus: the state is the equivalent pressure q (q < 0 = a vacuum void V·c_tot·(−q) at 0 psig)
    function _liqStep(st, kind, dT, ch, rec, pr, cAnn, V, constant, warnings, name) {
        var ct = function (p, T) { var q = pr(Math.max(p, 0), T); return q ? q.c + cAnn : null; };
        if (kind === 'heat' || kind === 'step') {
            if (constant) { var q0 = pr(0, st.T); st.q += q0.alpha * dT / (q0.c + cAnn); st.T += dT; }
            else {
                var rem = dT, guard = 0;
                while (Math.abs(rem) > 1e-12 && guard++ < 100000) {
                    var h = (rem > 0 ? 1 : -1) * Math.min(LIMITS.dTsub, Math.abs(rem));
                    var a0 = pr(Math.max(st.q, 0), st.T), d0 = a0.alpha * h / (a0.c + cAnn);
                    if (Math.abs(d0) > LIMITS.dpSub) { h = h * LIMITS.dpSub / Math.abs(d0); d0 = a0.alpha * h / (a0.c + cAnn); }
                    var am = pr(Math.max(st.q + d0 / 2, 0), st.T + h / 2);
                    st.q += am.alpha * h / (am.c + cAnn); st.T += h; rem -= h;
                }
            }
        } else if (kind === 'bleed') {
            var to = _num(ch.to_psig); if (!_fin(to) || to < 0) to = 0;
            if (st.q > to) { rec.bleed_bbl = V * _intC(ct, to, st.q, st.T, constant); st.q = to; }
            else warnings.push(_w('BLEED_NOT_NEEDED', 'Annulus ' + name + ': the pressure is not above the bleed target — nothing bled.'));
        } else if (kind === 'topup') {
            var tu = _num(ch.to_psig); if (!_fin(tu) || tu < 0) tu = 0;
            var vol = 0;
            if (st.q < 0) { vol += V * ct(0, st.T) * (-st.q); st.q = 0; }
            if (st.q < tu) { vol += V * _intC(ct, st.q, tu, st.T, constant); st.q = tu; }
            else if (vol === 0) warnings.push(_w('TOPUP_NOT_NEEDED', 'Annulus ' + name + ': the pressure is not below the top-up target and there is no void — nothing pumped.'));
            rec.topUp_bbl = vol;
        }
        rec.unfloored_psig = st.q;
        if (st.q < 0) { rec.vacuum = true; rec.p_psig = 0; rec.void_bbl = V * ct(0, st.T) * (-st.q); if (kind !== 'topup') rec.topUp_bbl = rec.void_bbl; }
        else rec.p_psig = st.q;
    }
    function _intC(ct, a, b, T, constant) {   // ∫_a^b c_tot dp (midpoint, ≤ 100 psi sub-steps)
        if (constant) return ct(a, T) * (b - a);
        var n = Math.max(1, Math.ceil(Math.abs(b - a) / LIMITS.dpSub)), h = (b - a) / n, s = 0;
        for (var i = 0; i < n; i++) s += ct(a + (i + 0.5) * h, T) * h;
        return s;
    }
    // annulus with a gas cap: state {p psig, T, Va, Vl, n (gas p·V/(z·T_R))}
    function _gasStep(st, kind, dT, ch, rec, pr, cAnn, sg, gopt, patm, constant, warnings, name) {
        var self = function (pp, T) { var z = _gasZ(sg, pp + patm, T, gopt); if (z.ideal) st.idealSeen = true; return z.z; };
        var solve = function (T1, dTs) {   // new pressure after a temperature change dTs at fixed contents
            var a = constant ? pr(0, st.T) : pr(Math.max(st.p, 0), st.T + dTs / 2);
            var Va0 = st.Va, Vl0 = st.Vl, p0 = st.p, al = a.alpha, cf = a.c, n = st.n;
            var f = function (pa) { var pg = pa - patm, d = pg - p0; return Va0 * (1 + cAnn * d) - Vl0 * (1 + al * dTs - cf * d) - n * self(pg, T1) * (T1 + RANK) / pa; };
            var pa = _bisect(f, 1e-3, Math.max(2 * (p0 + patm), 10));
            if (pa == null) return false;
            var d = pa - patm - p0;
            st.Va = Va0 * (1 + cAnn * d); st.Vl = Vl0 * (1 + al * dTs - cf * d); st.p = pa - patm; st.T = T1;
            return true;
        };
        if (kind === 'heat' || kind === 'step') {
            if (constant || dT === 0) { if (dT !== 0 && !solve(st.T + dT, dT)) warnings.push(_w('NO_CONVERGE', 'Annulus ' + name + ': the gas-cap balance did not converge.')); }
            else {
                var rem = dT;
                while (Math.abs(rem) > 1e-12) { var h = (rem > 0 ? 1 : -1) * Math.min(LIMITS.dTsub, Math.abs(rem)); if (!solve(st.T + h, h)) { warnings.push(_w('NO_CONVERGE', 'Annulus ' + name + ': the gas-cap balance did not converge.')); break; } rem -= h; }
            }
        } else if (kind === 'bleed') {
            var to = _num(ch.to_psig); if (!_fin(to)) to = 0;
            if (st.p > to) {
                var a = pr(Math.max(st.p, 0), st.T), d = to - st.p;
                var Va1 = st.Va * (1 + cAnn * d), Vl1 = st.Vl * (1 - a.c * d), Vg1 = Va1 - Vl1;
                var z1 = self(to, st.T);
                var nNew = (to + patm) * Vg1 / (z1 * (st.T + RANK));
                rec.bleed_bbl = Math.max(0, (st.n - nNew) * z1 * (st.T + RANK) / (to + patm));   // gas removed, measured at the annulus conditions after the bleed
                rec.bleedPhase = 'gas';
                st.n = nNew; st.Va = Va1; st.Vl = Vl1; st.p = to;
            } else warnings.push(_w('BLEED_NOT_NEEDED', 'Annulus ' + name + ': the pressure is not above the bleed target — nothing bled.'));
        } else if (kind === 'topup') {
            var tu = _num(ch.to_psig); if (!_fin(tu)) tu = 0;
            if (st.p < tu) {
                var b = pr(Math.max(st.p, 0), st.T), dd = tu - st.p;
                var VaT = st.Va * (1 + cAnn * dd), VlC = st.Vl * (1 - b.c * dd), VgT = st.n * self(tu, st.T) * (st.T + RANK) / (tu + patm);
                var add = VaT - VgT - VlC;
                rec.topUp_bbl = Math.max(0, add); st.Vl = VlC + Math.max(0, add); st.Va = VaT; st.p = tu;
            } else warnings.push(_w('TOPUP_NOT_NEEDED', 'Annulus ' + name + ': the pressure is not below the top-up target — nothing pumped.'));
        }
        rec.p_psig = st.p; rec.unfloored_psig = st.p; rec.p_psia = st.p + patm; rec.gas_bbl = st.Va - st.Vl;
        if (st.p < 0) rec.vacuum = true;   // sub-atmospheric gas: no floor (the gas expands)
    }

    // ── the API ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
    function apb(model, chain, opts) {
        opts = _isObj(opts) ? opts : {};
        var errors = [], warnings = [];
        var M = model;
        if (!_isObj(M)) { var Mm = G.WTS_wp_model; try { M = Mm && typeof Mm.read === 'function' ? Mm.read() : null; } catch (e) { M = null; } }
        if (!_isObj(M)) return { ok: false, code: 'NO_MODEL', errors: ['no well model'], warnings: [], annuli: [], verified: false, label: PROVISIONAL, screening: LABEL };
        var I = _isObj(M.integrity) ? M.integrity : {}, A = _isObj(I.apb) ? I.apb : {};
        var specs = Array.isArray(opts.annuli) ? opts.annuli : (Array.isArray(A.annuli) && A.annuli.length ? A.annuli : [{ name: 'A' }]);
        specs = specs.filter(_isObj).slice(0, LIMITS.annuli).map(function (s, i) { var o = Object.assign({}, s); o.name = NAMES.indexOf(s.name) !== -1 ? s.name : NAMES[i]; return o; });
        if (chain == null) chain = Array.isArray(A.chain) ? A.chain : [];
        if (!Array.isArray(chain)) chain = [];
        if (chain.length > LIMITS.chain) warnings.push(_w('CHAIN_CAPPED', 'Only the first ' + LIMITS.chain + ' chain steps are used.'));
        // depth → TVD from the shipped well builder (vertical when it is not available)
        var tvdAt = function (md) { return md; };
        var WW = G.WTS_wp_well;
        if (WW && typeof WW.build === 'function' && M.well) { try { var Wb = WW.build(M.well, { res: M.res }); if (Wb && Wb.ok && typeof Wb.tvdAt === 'function') tvdAt = Wb.tvdAt; } catch (e) { /* vertical */ } }
        var NS = G.WTS_wp_integrity || {}, Cf = _fn(NS, 'compute'), C = null;
        // the 5.0 limits exactly as the Well Performance ① card computes them (its _annSpec: a catalogue key / grade becomes the outer string,
        // the record-level fgSource 'dfit' the shoe gradient source; rows without an annulus gradient are not computed)
        if (Cf) {
            var rows = (Array.isArray(I.annuli) ? I.annuli : []).filter(function (a) { return _isObj(a) && a.G_ann_psi_ft != null; }).map(function (a) {
                var sp = Object.assign({}, a);
                if (!_num(a.outer_burst_psi) && (a.outer_key || a.outer_grade)) { sp.outer = { key: a.outer_key || null, grade: a.outer_grade || null }; delete sp.outer_burst_psi; }
                if (I.fgSource === 'dfit') sp.FG_source = 'dfit';
                return sp;
            });
            if (rows.length) { try { C = Cf(null, { annuli: rows }); } catch (e) { C = null; } }
        }
        var ctx = { opts: opts, tvdAt: tvdAt, compute: C };
        var annuli = specs.map(function (s) { var r = _runAnnulus(M, s, chain, ctx); errors = errors.concat(r.errors); delete r.errors; return r; });
        var order = { fail: 4, needsRating: 3, warn: 2, ok: 1 }, worst = null, rk = function (a) { return a.unsure ? Math.max(2.5, order[a.verdict]) : order[a.verdict]; };      // an annulus whose pressure is not certain goes before one that passes (6.6)
        annuli.forEach(function (a) { if (a.verdict && (!worst || rk(a) > rk(worst) || (rk(a) === rk(worst) && a.pMax_psig > worst.pMax_psig))) worst = { name: a.name, verdict: a.verdict, pMax_psig: a.pMax_psig, allowable: a.limit ? a.limit.allowable : null, unsure: !!a.unsure, open: !!a.open }; });
        return { ok: annuli.some(function (a) { return !!a.verdict; }), errors: errors, warnings: warnings, annuli: annuli, worst: worst,
                 verified: false, label: PROVISIONAL, screening: LABEL };
    }
    apb.props = props; apb.compliance = compliance; apb.geometry = geometry; apb.RANGE = RANGE; apb.LIMITS = LIMITS;
    apb.PROVISIONAL = PROVISIONAL; apb.LABEL = LABEL;

    var NS = G.WTS_wp_integrity = G.WTS_wp_integrity || {};   // merge, never replace; never NOT_BUILT on the namespace
    NS.apb = apb;
    if (Array.isArray(G.__V5_STUBS)) { var si = G.__V5_STUBS.indexOf(NAME); if (si !== -1) G.__V5_STUBS.splice(si, 1); }

    // methods register entries (queue pattern; all provisional or an assumption — D17)
    G.WTS_methods = G.WTS_methods || { queue: [] };
    var reg = G.WTS_methods.register || function (e) { G.WTS_methods.queue.push(e); };
    reg({ key: 'integrity.apb', module: 'integrity', title: 'Trapped-annulus pressure build-up from α, c and wall compliance; bleed / top-up chain', status: 'provisional', kind: 'method',
        source: 'Halal & Mitchell, Casing design for trapped annular pressure buildup, 1994; Oudeman & Bacarreza, Field trial results of annular pressure behavior in a high-pressure / high-temperature well, 1995 — no published worked example checked (O52-5)',
        test: null, usedBy: ['integrity'], isDefault: false, note: 'integ-apb.test.js P52-RIGID / P52-BALLOON / P52-CHAIN reproduce our own arithmetic only; annuli uncoupled; screening — not a design certification' });
    reg({ key: 'integrity.apb.vacuum', module: 'integrity', title: 'Cool-down of a liquid-full annulus floored at 0 psig; void volume = top-up', status: 'assumption', kind: 'assumption',
        source: 'engineering choice', test: null, usedBy: ['integrity'], isDefault: true, note: 'integ-apb.test.js P52-CHAIN' });
    reg({ key: 'integrity.apb.water', module: 'integrity', title: 'Thermal expansion and compressibility of the annulus water (T ≤ 600 °F, p ≤ 14,500 psia)', status: 'verified', kind: 'method',
        source: 'IAPWS Industrial Formulation 1997 for the thermodynamic properties of water and steam, region 1; the three specific volumes of its verification table',
        test: 'calc-eng66-e1.test.js E1-B2 water', usedBy: ['integrity'], isDefault: true, note: 'brine is taken as water: a heavy brine is stiffer, enter its α and c; the build-up method itself (integrity.apb) stays provisional' });
    reg({ key: 'integrity.apb.gascap', module: 'integrity', title: 'Annulus gas cap: real-gas volume balance (z from the gas PVT engine)', status: 'provisional', kind: 'method',
        source: 'arithmetic on the shipped z-factor (WTS_gaspvt_z; z = 1 when it is not available)', test: null, usedBy: ['integrity'], isDefault: false, note: 'integ-apb.test.js P52-GASCAP' });
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, I = G.WTS_wp_integrity;
    if (!I || typeof I.apb !== 'function' || !I.apb.compliance) return;
    var c = I.apb.compliance({ id: 6.276, wall: 0.362 }, { od: 3.5, wall: 0.254 }, 'thin');
    if (!(Math.abs(c - 1.0460942e-6) < 1e-12) && typeof console !== 'undefined') console.warn('[49-calc-wp-integ-apb self-test] c_ann ' + c);
})();
