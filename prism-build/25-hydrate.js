// ════════════════════════════════════════════════════════════════════
// WTS — Layer 25 — Hydrate Management
//
// PURPOSE
//   Predicts the first-hydrate-formation temperature at each test-system
//   node and computes the methanol / MEG / DEG / TEG injection rate
//   required to suppress hydrate formation below the operating
//   temperature.
//
//   Two engineering questions answered:
//
//     1. What temperature does hydrate form at this pressure for sweet
//        natural gas of given specific gravity?
//        (T_hyd — first dissociation temperature, no inhibitor)
//
//     2. How much inhibitor is required (mass + volumetric injection
//        rate) to depress T_hyd below the coldest local operating
//        temperature?
//
// PUBLIC API (all on window.*)
//
//   renderHydrateManagement(body)            paints UI into host body
//
//   WTS_hydrate_temp(P_psia, gasSG)          → T_hyd_F
//   WTS_hammerschmidt_depression(W_wt, key)  → ΔT_F
//   WTS_hammerschmidt_invert(dT_F, key)      → W_wt%
//   WTS_hydrate_injection_rate(dT, qw, key)  → { wt_pct_needed,
//                                                inhibitor_lb_hr,
//                                                inhibitor_cc_min,
//                                                allowance_factor,
//                                                total_cc_min }
//   WTS_hydrate_compute(inputs)              → multi-node analysis
//
// ENGINEERING APPROXIMATIONS (documented up-front)
//
//   • T_hyd correlation:    Towler & Mokhatab (2005) fit to the Katz
//                           gas-gravity hydrate chart:
//                             T_hyd_F = 13.47·ln P + 34.27·ln SG
//                                       − 1.675·ln P·ln SG − 20.35
//                           (P psia, SG 0.555-1.0). Sweet gas
//                           screening only. Real-design work should use
//                           a full thermodynamic flash. Acid-gas
//                           components (H2S, CO2) and high N2 are
//                           NOT corrected for.
//
//   • Inhibitor model:      Hammerschmidt formula
//                             ΔT_F = K·W / (M·(100−W))
//                           with empirical (K, M) per inhibitor; it
//                           over-predicts depression beyond ~30 wt%.
//                           Since 4.6.2 the design wt % is the
//                           Chemical Injection rule (WTS_cheminj.
//                           requiredWt 'auto'): the larger of
//                           Hammerschmidt and Nielsen-Bucklin for
//                           MeOH / MEG, Hammerschmidt for DEG / TEG.
//
//   • Vapour-phase loss:    MeOH: WTS_cheminj.methanolLoss (K-value
//                           express, lb/MMscf) at each node × the gas
//                           rate (4.6.2; was a flat +30 %, which
//                           ignored the gas rate). MEG/DEG/TEG: +5 %
//                           allowance. Without the Chemical Injection
//                           engine the pre-4.6.2 rule is used, with a
//                           warning (also reachable as method
//                           'legacy').
//
//   • 4.8: the page is a view over WTS_cheminj.nodeDose (the Chemical
//     Injection engine and defaults): free water at SG 1.05 plus water
//     condensed from the inflow (Bukacek), lean strength (MeOH 100, MEG
//     80 wt %), glycol loss 1 %, chemical-library densities, no rate
//     beyond the method range. method 'v462' = the 4.6.2 basis (free
//     water 350 lb/bbl, page densities, glycol +5 %).
//
//   • After 6.1.1 (UI audit): the design temperature of a node is its
//     outlet (downstream) temperature unless a target is typed. An empty
//     target field = the outlet temperature and follows it. A target
//     colder than the outlet is the design temperature: risk, depression
//     and dose are all judged there, so a node that needs a rate never
//     reads "no hydrate risk". A target warmer than the outlet is not used
//     (the colder of the two since 4.6.2) and the node says so. Upstream P
//     and T are inputs of the first segment only (water carried by the gas);
//     the other segments show the outlet of the segment before.
//
//   • Field units throughout. Gas in MMSCF/d; water in bbl/d; mass
//     in lb/hr; volume in cc/min.
//
// CONVENTIONS
//   - Single outer IIFE, 'use strict'.
//   - All public symbols under window.WTS_* / renderHydrateManagement.
//   - Pure vanilla JS, no external deps.
//   - Defensive against missing inputs (every branch guards).
//   - Self-test stripped at concat time via the SELF-TEST sentinel.
// ════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    var _hasDoc = (typeof document !== 'undefined');
    var _hasWin = (typeof window !== 'undefined');
    var G       = _hasWin ? window : (typeof globalThis !== 'undefined' ? globalThis : {});

    function _log() {
        if (typeof console !== 'undefined' && console.log) {
            try { console.log.apply(console, arguments); } catch (e) {}
        }
    }
    function _err() {
        if (typeof console !== 'undefined' && console.error) {
            try { console.error.apply(console, arguments); } catch (e) {}
        }
    }

    // ───────────────────────────────────────────────────────────────
    // Inhibitor reference table.
    //
    //   M  — molecular weight (g/mol)
    //   K  — Hammerschmidt constant (°F · wt%)
    //   ρ  — liquid density (lb/gal at ambient)
    //   vapAllow — vapour-phase loss multiplier (1 = no allowance)
    //   label — pretty UI label
    // ───────────────────────────────────────────────────────────────
    var INHIB = {
        methanol: { M:  32, K: 2335, rho: 6.6,  vapAllow: 1.30, label: 'Methanol (MeOH)'  },
        meg:      { M:  62, K: 2700, rho: 9.34, vapAllow: 1.05, label: 'MEG (mono-EG)'    },
        deg:      { M: 106, K: 4000, rho: 9.36, vapAllow: 1.05, label: 'DEG (di-EG)'      },
        teg:      { M: 150, K: 5400, rho: 9.39, vapAllow: 1.05, label: 'TEG (tri-EG)'     }
    };

    function _inhib(key) {
        if (!key) return INHIB.methanol;
        var k = ('' + key).toLowerCase();
        return INHIB[k] || INHIB.methanol;
    }

    // ───────────────────────────────────────────────────────────────
    // Core engineering kernels
    // ───────────────────────────────────────────────────────────────

    // Hydrate dissociation temperature for sweet natural gas.
    //
    //   P in psia, SG in 0.55-0.9 typical
    //   Returns T_hyd in °F (the first temperature at which hydrate
    //   forms at this pressure with no inhibitor in the water phase).
    //
    // 5.0 (safety-improve-hydrate-pressure-range): the gas-gravity fit states no pressure range; the page warns above this node pressure.
    // ASSUMED screening limit (the gas-gravity chart is read to a few thousand psia); WTS_hydrate_temp itself is unchanged (Chemical
    // Injection's kernel too) — the note is a page / register sidecar only.
    var HYD_P_RANGE_PSIA = 4000;
    // Correlation: Towler & Mokhatab (2005) — see body.
    function WTS_hydrate_temp(P_psia, gasSG) {
        var P = (typeof P_psia === 'number' && isFinite(P_psia)) ? P_psia : 0;
        if (P <= 0) P = 1; // guard log domain
        var SG = (typeof gasSG === 'number' && isFinite(gasSG)) ? gasSG : 0.65;
        if (SG < 0.55) SG = 0.55;
        if (SG > 1.00) SG = 1.00;

        // Towler & Mokhatab (2005), T °F, P psia:
        //   T = 13.47·ln P + 34.27·ln SG − 1.675·ln P·ln SG − 20.35
        // Reproduces the Katz gas-gravity chart (e.g. SG 0.6 @ 1000 psia ≈ 61 °F,
        // SG 0.7 @ 1000 psia ≈ 65 °F). The previous screening fit
        // (5·ln P + 35 − 30·(SG − 0.6)) had the SG trend reversed (heavier gas
        // forms hydrate at HIGHER T) and was ~15-20 °F high below ~300 psia.
        var lnP = Math.log(P), lnG = Math.log(SG);
        var T = 13.47 * lnP + 34.27 * lnG - 1.675 * lnP * lnG - 20.35;
        return T;
    }

    // Hammerschmidt depression: given inhibitor wt% in the LIQUID
    // WATER PHASE, return how many °F the hydrate-formation
    // temperature is depressed.
    //
    //   ΔT_F = K · W_wt% / (M · (100 − W_wt%))
    //
    // K, M from INHIB table. W_wt% MUST be in (0, 100).
    function WTS_hammerschmidt_depression(W_wtPct, inhibitor) {
        var inh = _inhib(inhibitor);
        var W = (typeof W_wtPct === 'number' && isFinite(W_wtPct)) ? W_wtPct : 0;
        if (W <= 0) return 0;
        if (W >= 99.999) W = 99.999;
        var dT = (inh.K * W) / (inh.M * (100 - W));
        return dT;
    }

    // Hammerschmidt INVERSE: given a desired depression in °F, return
    // the wt% inhibitor required in the liquid water phase.
    //
    //   ΔT = K·W / (M·(100−W))
    //   ⇒ W = ΔT · M · 100 / (K + ΔT · M)
    //
    // Returned value is clamped to [0, 80] wt% (above which the
    // formula is unreliable anyway).
    function WTS_hammerschmidt_invert(deltaT_F, inhibitor) {
        var inh = _inhib(inhibitor);
        var dT = (typeof deltaT_F === 'number' && isFinite(deltaT_F)) ? deltaT_F : 0;
        if (dT <= 0) return 0;
        var W = (dT * inh.M * 100) / (inh.K + dT * inh.M);
        if (W < 0)  W = 0;
        if (W > 80) W = 80;
        return W;
    }

    // ───────────────────────────────────────────────────────────────
    // 4.6.2 — design basis shared with the Chemical Injection engine
    // (49-calc-cheminj.js, WTS_cheminj; Round 9, resolved at call time):
    //   • wt % in the free water = WTS_cheminj.requiredWt(key, ΔT, 'auto'):
    //     the larger of Hammerschmidt and Nielsen–Bucklin for MeOH / MEG
    //     (Hammerschmidt under-predicts the wt % needed above ~30 wt %),
    //     Hammerschmidt only for DEG / TEG;
    //   • methanol lost to the gas = WTS_cheminj.methanolLoss(p, T, W)
    //     lb/MMscf (K-value express) × the gas rate, at each node's
    //     downstream condition — replaces the flat +30 % allowance, which
    //     under-dosed lean gas with little free water by up to ~70 %;
    //   • glycols keep the +5 % screening allowance (the Chemical Injection
    //     page uses a 1 % glycol loss on its lean / rich balance).
    // Without the engine (stand-alone loading) the page falls back to the
    // pre-4.6.2 rule (Hammerschmidt + flat allowance) with a warning; the
    // same rule stays reachable with opts.legacy / inputs.method 'legacy'.
    // ───────────────────────────────────────────────────────────────
    var CJ_KEY = { methanol: 'meoh', meg: 'meg', deg: 'deg', teg: 'teg' };
    function _key(inhibitor) {
        var k = ('' + (inhibitor || 'methanol')).toLowerCase();
        return INHIB[k] ? k : 'methanol';
    }
    function _cj() {
        var C = G.WTS_cheminj;
        return (C && typeof C.requiredWt === 'function' && typeof C.methanolLoss === 'function') ? C : null;
    }
    function _uPa(v) {
        return _metric() ? _fmt(_uval(v, 'pressure'), 0) + ' kPa(a)' : _fmt(v, 0) + ' psia';
    }
    // Design wt % for a depression dT (°F).
    function _designWt(dT, key, legacy) {
        var wh = WTS_hammerschmidt_invert(dT, key), C = legacy ? null : _cj();
        if (C) {
            var r = C.requiredWt(CJ_KEY[key], dT, 'auto');
            if (r && r.ok) {
                return { W: r.W, W_ham: r.W_ham, W_nb: (r.W_nb == null ? null : r.W_nb), method: r.methodUsed,
                    marginal: !!r.marginal, overMax: !!r.overMax, warnings: (r.warnings || []).slice(), engine: true };
            }
        }
        return { W: wh, W_ham: wh, W_nb: null, method: 'ham', marginal: false, overMax: wh >= 79.99,
            warnings: legacy ? [] : ['Chemical Injection engine not loaded: Hammerschmidt only, which under-predicts the wt % needed above about 30 wt %.'],
            engine: false };
    }
    // Design depression (°F) reached by W wt % (the smaller of the two methods
    // where Nielsen–Bucklin applies — consistent with _designWt).
    function _designDep(W, key, legacy) {
        var C = legacy ? null : _cj();
        if (C && typeof C.depression === 'function') {
            var d = C.depression(CJ_KEY[key], W, 'auto');
            if (typeof d === 'number' && isFinite(d)) return d;
        }
        return WTS_hammerschmidt_depression(W, key);
    }
    // Pure-inhibitor mass rates (lb/h) for W wt % in qw bbl/d of free water.
    function _massAt(W, qw, key, o) {
        var inh = INHIB[key], mWater = qw * 350 / 24;
        var aq = (W > 0 && W < 99.999) ? mWater * W / (100 - W) : 0;
        var vap = 0, total, inRange = true, mode;
        if (key === 'methanol' && !o.legacy && o.engine) {
            var qg = (typeof o.qg === 'number' && isFinite(o.qg) && o.qg > 0) ? o.qg : 0;
            if (qg > 0 && o.P_psia > 0 && typeof o.T_F === 'number' && isFinite(o.T_F)) {
                var ml = _cj().methanolLoss(o.P_psia, o.T_F, W);
                vap = Math.max(0, ml.lbPerMMscf) * qg / 24;
                inRange = !!ml.inRange;
            }
            total = aq + vap; mode = 'kvalue';
        } else {
            total = aq * inh.vapAllow; vap = total - aq; mode = 'allowance';
        }
        return { aq: aq, vap: vap, total: total, inRange: inRange, mode: mode };
    }
    // 4.8 — the Hydrate page as a view over the Chemical Injection node engine (WTS_cheminj.nodeDose):
    // same wt % rule, free + condensed water, methanol lost to the gas, lean strength and glycol loss,
    // densities from the chemical library. Basis = the Chemical Injection defaults unless given:
    // water SG 1.05, condensed water from the inflow (first segment's upstream P / T, Bukacek),
    // lean strength = the chemical default (MeOH 100, MEG 80, DEG 90, TEG 95 wt %), glycol loss 1 %.
    function _cjNode() { var C = _cj(); return (C && typeof C.nodeDose === 'function') ? C : null; }
    function _basisOf(inp) {
        var n = function (v, d) { var x = (v === '' || v == null) ? NaN : Number(v); return isFinite(x) ? x : d; };
        return { sgw: n(inp.waterSG, 1.05), cond: inp.condensed === 'none' ? 'none' : 'buk',
            leanPct: n(inp.leanPct, null), glyLossPct: n(inp.glyLossPct, 1), pIn_psia: n(inp.pIn_psia, null), tIn_F: n(inp.tIn_F, null) };
    }
    function _leanOf(key, b) {
        if (b && b.leanPct != null) return b.leanPct;
        var L = G.WTS_chemlib, c = L && L.find && L.find(CJ_KEY[key]);
        return c && c.leanDef ? c.leanDef : 100;
    }
    function _nodeIn(key, qw, o, W) {
        var b = o.basis || {};
        return { chem: CJ_KEY[key], p_psia: o.P_psia, t_F: o.T_F, dT: o.dT == null ? 0 : o.dT, qw: qw, sgw: b.sgw, qg: o.qg_MMscfd,
            cond: b.cond, pIn_psia: b.pIn_psia, tIn_F: b.tIn_F, leanPct: b.leanPct == null ? '' : b.leanPct, glyLossPct: b.glyLossPct,
            W: W == null ? '' : W };
    }
    function _lbhToCc(lbh, key) { var r = INHIB[key].rho; return r > 0 ? lbh / r * 3785.41 / 60 : 0; }

    // Required injection rate for a single segment.
    //
    //   deltaT_F     desired depression (T_hyd_no_inhib − T_protect + margin)
    //   water_bpd    free-water rate at this segment (bbl/d)
    //   inhibitor    'methanol' | 'meg' | 'deg' | 'teg'
    //   opts         { qg_MMscfd, P_psia, T_F } — the node's gas rate and
    //                downstream condition (methanol vapour loss); { legacy:true }
    //                = the pre-4.6.2 rule (Hammerschmidt + flat allowance)
    //
    // Returns:
    //   { wt_pct_needed, wt_pct_ham, wt_pct_nb, method_used,
    //     inhibitor_lb_hr (to the water), vapour_lb_hr, total_lb_hr,
    //     inhibitor_cc_min (to the water), allowance_factor (total / water),
    //     total_cc_min, marginal, overMax, warnings[] }
    //
    // Mass balance:
    //   m_water       = water_bpd · 350 / 24                   [lb/hr]
    //   m_inhib       = m_water · W / (100 − W)                [lb/hr]
    //   m_vap (MeOH)  = loss(p, T, W) [lb/MMscf] · q_g / 24    [lb/hr]
    //   m_total       = m_inhib + m_vap   (glycols: m_inhib · 1.05)
    //   V_total       = m_total / ρ_lb_gal · 3785.41 / 60      [cc/min]
    function WTS_hydrate_injection_rate(deltaT_F, water_rate_bpd, inhibitor, opts) {
        var key = _key(inhibitor), inh = INHIB[key], o = opts || {};
        var legacy = !!o.legacy;
        var dT = (typeof deltaT_F === 'number' && isFinite(deltaT_F)) ? deltaT_F : 0;
        var qw = (typeof water_rate_bpd === 'number' && isFinite(water_rate_bpd)) ? water_rate_bpd : 0;
        if (dT <= 0 || qw <= 0) {
            return {
                wt_pct_needed: 0, wt_pct_ham: 0, wt_pct_nb: null, method_used: null,
                inhibitor_lb_hr: 0, vapour_lb_hr: 0, total_lb_hr: 0, inhibitor_cc_min: 0,
                allowance_factor: inh.vapAllow, total_cc_min: 0, marginal: false, overMax: false, warnings: []
            };
        }
        var d = _designWt(dT, key, legacy), warnings = d.warnings.slice();
        var m = _massAt(d.W, qw, key, { legacy: legacy, engine: d.engine, qg: o.qg_MMscfd, P_psia: o.P_psia, T_F: o.T_F });
        if (d.method === 'nb') {
            warnings.push('Nielsen–Bucklin governs: ' + _fmt(d.W, 1) + ' wt % (Hammerschmidt ' + _fmt(d.W_ham, 1) + ' wt % under-predicts at this strength).');
        }
        if (d.overMax) {
            warnings.push('✗ Required ' + _fmt(d.W, 1) + ' wt % is beyond the method range: the rate is not reliable. Heat or stage the pressure drop.');
        } else if (d.marginal) {
            warnings.push('⚠ Required ' + _fmt(d.W, 1) + ' wt % is high: chemical-only inhibition is marginal. Consider heating or staging the choke.');
        }
        if (m.mode === 'kvalue' && !(o.qg_MMscfd > 0)) {
            warnings.push('No gas rate entered: methanol lost to the gas is not included.');
        }
        if (!m.inRange) {
            warnings.push('Methanol vapour-loss correlation used outside its range (' + _uT(-10, 0) + ' to ' + _uT(100, 0) + ', '
                + _uPa(100) + ' to ' + _uPa(5000) + ', up to 70 wt %).');
        }
        if (!legacy && !d.engine && key === 'methanol') {
            warnings.push('Methanol vapour loss: flat +30 % allowance (the gas rate is not used without the Chemical Injection engine).');
        }
        return {
            wt_pct_needed:    d.W,
            wt_pct_ham:       d.W_ham,
            wt_pct_nb:        d.W_nb,
            method_used:      d.method,
            inhibitor_lb_hr:  m.aq,
            vapour_lb_hr:     m.vap,
            total_lb_hr:      m.total,
            inhibitor_cc_min: _lbhToCc(m.aq, key),
            allowance_factor: m.aq > 0 ? m.total / m.aq : inh.vapAllow,
            total_cc_min:     _lbhToCc(m.total, key),
            marginal:         d.marginal,
            overMax:          d.overMax,
            warnings:         warnings
        };
    }

    // Inverse of WTS_hydrate_injection_rate: the wt % reached in the free
    // water by a total injection of ccMin (after the vapour loss / allowance).
    // Bisection on W (the total mass rate rises monotonically with W).
    function WTS_hydrate_wt_from_rate(ccMin, water_bpd, inhibitor, opts) {
        var key = _key(inhibitor), inh = INHIB[key], o = opts || {};
        // 4.8: on the shared node engine (o.basis set) the wt % reached by a solution rate of ccMin
        // is the inverse of WTS_cheminj.nodeDose (bisection on the rich wt %).
        if (o.basis && !o.legacy && _cjNode()) {
            if (!(ccMin > 0)) return 0;
            var nd = function (W) { var r = _cjNode().nodeDose(_nodeIn(key, water_bpd, o, W)); return r.ok && !r.noRate ? r.inh.mL_min : Infinity; };
            var lo2 = 0, hi2 = Math.min(99.9, _leanOf(key, o.basis) - 1e-6);
            if (!(nd(1e-9) < Infinity) || nd(1e-9) <= 0) return 0;
            if (nd(hi2) <= ccMin) return hi2;
            for (var j = 0; j < 80; j++) { var md = 0.5 * (lo2 + hi2); if (nd(md) < ccMin) lo2 = md; else hi2 = md; }
            return 0.5 * (lo2 + hi2);
        }
        if (!(ccMin > 0) || !(water_bpd > 0) || !(inh.rho > 0)) return 0;
        var legacy = !!o.legacy, engine = !legacy && !!_cj();
        var target = ccMin * 60 / 3785.41 * inh.rho;      // lb/h
        var mo = { legacy: legacy, engine: engine, qg: o.qg_MMscfd, P_psia: o.P_psia, T_F: o.T_F };
        var lo = 0, hi = 99.9;
        if (_massAt(hi, water_bpd, key, mo).total <= target) return hi;
        for (var it = 0; it < 80; it++) {
            var mid = 0.5 * (lo + hi);
            if (_massAt(mid, water_bpd, key, mo).total < target) lo = mid; else hi = mid;
        }
        return 0.5 * (lo + hi);
    }

    // ───────────────────────────────────────────────────────────────
    // Multi-node aggregator.
    //
    //   inputs: {
    //     gasFlowRate_MMscfd, waterRate_bpd, gasSG,
    //     inhibitor: 'methanol' | 'meg' | 'deg' | 'teg',
    //     safetyMargin_F (default 5), method ('legacy' = pre-4.6.2 rule),
    //     nodes: [
    //       { label, P_upstream_psig, T_upstream_F,
    //         P_downstream_psig, T_downstream_F, T_target_F? }
    //     ]
    //   }
    //
    // For each node we evaluate hydrate risk at the DOWNSTREAM
    // condition (the colder side of any choke / Joule-Thomson drop
    // is always more vulnerable). Risk classification (m = margin):
    //
    //   green   T > T_hyd + m  (no inhibitor needed)
    //   yellow  T within m of T_hyd (close — inject as a guard)
    //   red     T ≤ T_hyd      (hydrate WILL form without inhibitor)
    //
    // Required depression puts T_hyd m below the protected temperature
    // T_protect = min(T_op, T_target) (4.6.2; the target alone before),
    // 6.6: the first node is judged at its inlet too (P / T upstream = gas at the
    // wellhead): the end that needs the larger rate sets T_hyd, rate and risk
    // (at_inlet), and a line in warnings names it. Not with 'legacy' / 'v462'.
    // T_target missing = T_op. T of the risk classes is the same protected
    // temperature, so risk and rate never contradict each other.
    // ───────────────────────────────────────────────────────────────
    function WTS_hydrate_compute(inputs) {
        var inp = inputs || {};
        var gasSG = (typeof inp.gasSG === 'number' && isFinite(inp.gasSG)) ? inp.gasSG : 0.65;
        var qw    = (typeof inp.waterRate_bpd === 'number' && isFinite(inp.waterRate_bpd)) ? inp.waterRate_bpd : 0;
        var qg    = (typeof inp.gasFlowRate_MMscfd === 'number' && isFinite(inp.gasFlowRate_MMscfd)) ? inp.gasFlowRate_MMscfd : 0;
        var inhibKey = inp.inhibitor || 'methanol';
        var nodes = Array.isArray(inp.nodes) ? inp.nodes : [];
        var legacy = inp.method === 'legacy';
        // 4.8: the shared node engine unless method 'legacy' (pre-4.6.2) or 'v462' (4.6.2: free water at
        // 350 lb/bbl, page densities, glycol +5 %), or the Chemical Injection engine is not loaded.
        var engine = !legacy && inp.method !== 'v462' && !!_cjNode();
        var basis = _basisOf(inp);
        if (basis.pIn_psia == null && nodes.length && nodes[0] && typeof nodes[0].P_upstream_psig === 'number' && isFinite(nodes[0].P_upstream_psig)
            && typeof nodes[0].T_upstream_F === 'number' && isFinite(nodes[0].T_upstream_F)) {
            basis.pIn_psia = Math.max(nodes[0].P_upstream_psig + 14.696, 14.696); basis.tIn_F = nodes[0].T_upstream_F;
        }

        var safety = (typeof inp.safetyMargin_F === 'number' && isFinite(inp.safetyMargin_F) && inp.safetyMargin_F >= 0)
            ? inp.safetyMargin_F : 5; // °F safety margin

        var warnings = [], errors = [];
        // 5.0 (safety-hydrate-negative-inputs-silent): negative rates and sub-atmospheric node pressures are refused with a message
        // (the numbers below still run with the old clamps so the page keeps its layout; the errors say what was refused)
        if (typeof inp.waterRate_bpd === 'number' && inp.waterRate_bpd < 0) errors.push('The free-water rate cannot be negative: it is taken as 0 until corrected.');
        if (typeof inp.gasFlowRate_MMscfd === 'number' && inp.gasFlowRate_MMscfd < 0) errors.push('The gas rate cannot be negative: it is taken as 0 until corrected.');
        if (qw < 0) qw = 0; if (qg < 0) qg = 0;
        // 6.8: the hydrate temperature can come from outside, thyd(psia) → °F (gas composition, with its allowance), thydSay(psia) → {why, ice, notes}. What is no
        // number there is no temperature: the point is 'unknown', never green, and gets no rate (null > T would count as 0 °F).
        var fromOutside = inp.thyd !== undefined && inp.thyd !== null;
        var hydT = function (P) {
            if (!fromOutside) return WTS_hydrate_temp(P, gasSG);
            var v = NaN; try { v = typeof inp.thyd === 'function' ? inp.thyd(P) : NaN; } catch (e) { v = NaN; } return typeof v === 'number' && isFinite(v) ? v : NaN;
        }, hydSay = function (P) { var s = null; try { s = typeof inp.thydSay === 'function' ? inp.thydSay(P) : null; } catch (e) { s = null; } return s || {}; };
        if (!fromOutside && (gasSG < 0.55 || gasSG > 1.0)) {
            warnings.push('Gas gravity ' + _fmt(gasSG, 3) + ' is outside 0.55–1.0, the range of the gas-gravity hydrate correlation: '
                + 'the hydrate temperature is taken at the nearest limit.');
        }

        var out = [];
        for (var i = 0; i < nodes.length; i++) {
            var n = nodes[i] || {};
            var P_dn_psig = (typeof n.P_downstream_psig === 'number' && isFinite(n.P_downstream_psig))
                ? n.P_downstream_psig
                : (typeof n.P_upstream_psig === 'number' ? n.P_upstream_psig : 0);
            var T_dn = (typeof n.T_downstream_F === 'number' && isFinite(n.T_downstream_F))
                ? n.T_downstream_F
                : (typeof n.T_upstream_F === 'number' ? n.T_upstream_F : 60);

            var P_dn_psia = Math.max(P_dn_psig + 14.696, 14.696);
            if (P_dn_psig < 0 || (typeof n.P_upstream_psig === 'number' && n.P_upstream_psig < 0)) errors.push((n.label || ('Node ' + (i + 1))) + ': a pressure below 0 psig (a vacuum) is outside this screening — enter a gauge pressure of 0 or more.');
            var hasTarget = typeof n.T_target_F === 'number' && isFinite(n.T_target_F);
            var T_target = hasTarget ? n.T_target_F : T_dn;
            var T_prot = legacy ? T_target : Math.min(T_dn, T_target);

            var T_hyd = hydT(P_dn_psia);
            if (fromOutside) {
                var P_first = i === 0 && typeof n.P_upstream_psig === 'number' && isFinite(n.P_upstream_psig) && typeof n.T_upstream_F === 'number' && isFinite(n.T_upstream_F) ? Math.max(n.P_upstream_psig + 14.696, 14.696) : null;
                if (!isFinite(T_hyd) || (P_first != null && !isFinite(hydT(P_first)))) { out.push(_unknownNode(n, i, P_dn_psia, T_dn, T_target, hasTarget, T_prot, safety, hydSay(isFinite(T_hyd) ? P_first : P_dn_psia).why)); continue; }
            }

            // Risk at the design temperature: the outlet, or a typed target colder than it.
            var T_risk = Math.min(T_dn, T_prot);
            var risk;
            if (T_risk > T_hyd + safety) risk = 'green';
            else if (T_risk > T_hyd - 0.001) risk = 'yellow';
            else risk = 'red';

            // Required depression: get T_hyd below T_protect by safety °F.
            var depressionRequired = T_hyd - (T_prot - safety);
            if (depressionRequired < 0) depressionRequired = 0;

            var dose = function (dT, P, T) {
                return engine
                ? _engineNode(dT, qw, inhibKey, { qg_MMscfd: qg, P_psia: P, T_F: T, dT: dT, basis: basis })
                : WTS_hydrate_injection_rate(dT, qw, inhibKey,
                    { legacy: legacy, qg_MMscfd: qg, P_psia: P, T_F: T });
            };
            var inj = dose(depressionRequired, P_dn_psia, T_dn);
            // The gas at the wellhead, before this segment: nobody else judges it.
            var inlet = null, atInlet = false, P_node = P_dn_psia;
            if (i === 0 && !legacy && inp.method !== 'v462' && typeof n.P_upstream_psig === 'number' && isFinite(n.P_upstream_psig)
                && typeof n.T_upstream_F === 'number' && isFinite(n.T_upstream_F)) {
                var P_in = Math.max(n.P_upstream_psig + 14.696, 14.696), T_in = n.T_upstream_F, Th_in = hydT(P_in), dT_in = Th_in - (T_in - safety);
                inlet = { P_psia: P_in, T_F: T_in, T_hyd_F: Th_in, risk: dT_in < 0 ? 'green' : T_in > Th_in - 0.001 ? 'yellow' : 'red' };
                if (inlet.risk !== 'green') {
                    var gap = T_in - Th_in, d1 = _metric() || Math.abs(gap) < 1.5 ? 1 : 0;      // near the limit whole degrees would read "0 °F above"
                    warnings.push('⚠ Wellhead: ' + _uT(T_in, d1) + ' is ' + (inlet.risk === 'red' ? _uDT(-gap, d1) + ' below' : 'only ' + _uDT(Math.max(gap, 0), d1) + ' above')
                        + ' the hydrate temperature ' + _uT(Th_in, d1) + ' at ' + _fmt(_uval(n.P_upstream_psig, 'pressureG'), 0) + ' ' + (_metric() ? 'kPa(g)' : 'psig') + '.');
                    var injIn = dose(dT_in, P_in, T_in), need = function (x) { return x.noRate ? Infinity : x.total_cc_min; }, a = need(injIn), b = need(inj);
                    atInlet = a > b || (a === b && dT_in > depressionRequired + 1e-9);
                    if (atInlet) { inj = injIn; depressionRequired = dT_in; T_hyd = Th_in; P_node = P_in; }
                    if (inlet.risk === 'red' || risk === 'green') risk = inlet.risk;
                }
            }
            var nw = inj.warnings.slice();
            // A typed target is named whenever it is not the outlet temperature the node runs at.
            var byTarget = hasTarget && T_target < T_dn - 1e-6, unusedTarget = hasTarget && T_target > T_dn + 1e-6;
            if (byTarget && depressionRequired > 0 && !atInlet) nw.unshift('The rate is worked out for the target ' + _uT(T_target, 1) + '; the outlet temperature is ' + _uT(T_dn, 1) + '. Clear the target to use the outlet temperature.');
            if (unusedTarget) nw.unshift(legacy
                ? '⚠ The dose is worked out for ' + _uT(T_target, 1) + ', this segment runs at ' + _uT(T_dn, 1) + ': too little inhibitor.'
                : '⚠ The target ' + _uT(T_target, 1) + ' is warmer than the outlet temperature ' + _uT(T_dn, 1) + ' and is not used: the rate is worked out for ' + _uT(T_dn, 1) + '.');
            // 5.0 (safety-improve-hydrate-pressure-range, O12): the gas-gravity fit states no pressure range — above the screening limit say so
            if (fromOutside) { var hs = hydSay(P_node); if (hs.ice) nw.push('Ice below ' + _uT(32, 0) + ': the composition gives no hydrate with liquid water at this pressure; ' + _uT(32, 0) + ' is taken before the allowance.'); (hs.notes || []).forEach(function (x) { nw.push('⚠ ' + x); }); }
            else if (P_node > HYD_P_RANGE_PSIA) nw.push('⚠ The node pressure ' + _uPa(P_node) + ' is above ' + _uPa(HYD_P_RANGE_PSIA) + ', beyond the screening range assumed for the gas-gravity hydrate correlation (provisional — not verified against a published example): use a lab or composition-based hydrate temperature.');
            if (inj.noWater) nw.push('No free water entered and no water condenses at this node: enter the free-water rate (or the gas rate, so condensed water is counted) to get an inhibitor rate.');
            if (!fromOutside && T_hyd < 32) {
                nw.push('Hydrate temperature ' + _uT(T_hyd, 1) + ' is below ' + _uT(32, 0)
                    + ': the gas-gravity correlation is extrapolated into the ice region (screening only).');
            }

            var msg;
            if (risk === 'green' && depressionRequired <= 0.001) {
                msg = 'NO INHIBITOR REQUIRED';
            } else if (inj.noWater) {
                msg = 'NO WATER ENTERED: enter the free-water or gas rate to size the inhibitor';
            } else if (risk === 'red') {
                msg = 'MORE INHIBITOR HAS TO BE ADDED TO PREVENT HYDRATE FORMATION';
            } else if (inj.noRate) {
                msg = 'NO RATE: the required strength is beyond the method range or the lean strength';
            } else {
                msg = 'Inject ' + inj.total_cc_min.toFixed(1) + ' cc/min at this node';
            }

            out.push({
                label:                  n.label || ('Node ' + (i + 1)),
                P_downstream_psia:      P_dn_psia,
                T_downstream_F:         T_dn,
                T_target_F:             T_target,
                target_typed:           hasTarget,
                by_target:              byTarget,       // the typed target (colder than the outlet) sets risk and rate
                target_unused:          unusedTarget && !legacy,   // typed target warmer than the outlet
                T_protect_F:            T_prot,
                T_hyd_no_inhibitor_F:   T_hyd,
                hydrate_risk:           risk,
                inlet:                  inlet,          // first node only: the gas at the wellhead
                at_inlet:               atInlet,        // T_hyd, depression and rate belong to the inlet, not to the outlet
                safety_margin_F:        safety,
                depression_required_F:  depressionRequired,
                wt_pct_needed:          inj.wt_pct_needed,
                wt_pct_ham:             inj.wt_pct_ham,
                wt_pct_nb:              inj.wt_pct_nb,
                method_used:            inj.method_used,
                injection_rate_cc_min:  inj.total_cc_min,
                inhibitor_lb_hr:        inj.inhibitor_lb_hr,
                vapour_lb_hr:           inj.vapour_lb_hr,
                total_lb_hr:            inj.total_lb_hr,
                allowance_factor:       inj.allowance_factor,
                solution_lb_hr:         inj.solution_lb_hr != null ? inj.solution_lb_hr : inj.total_lb_hr,
                water_free_lb_hr:       inj.water_free_lb_hr != null ? inj.water_free_lb_hr : qw * 350 / 24,
                water_cond_lb_hr:       inj.water_cond_lb_hr || 0,
                lean_pct:               inj.lean_pct != null ? inj.lean_pct : 100,
                no_rate:                !!inj.noRate,
                no_water:               !!inj.noWater,
                warnings:               nw,
                message:                msg
            });
        }

        // Total injection summary keyed by typical 4-node names if
        // they appear, otherwise by index.
        var summary = {};
        for (var j = 0; j < out.length; j++) {
            var lbl = out[j].label;
            summary[lbl] = { cc_min: out[j].injection_rate_cc_min };
        }

        return {
            nodes:                    out,
            total_injection_summary:  summary,
            inhibitor:                inhibKey,
            gasSG:                    gasSG,
            waterRate_bpd:            qw,
            gasFlowRate_MMscfd:       inp.gasFlowRate_MMscfd,
            safetyMargin_F:           safety,
            engine:                   engine ? 'cheminj' : (legacy ? 'legacy' : 'v462'),
            basis:                    engine ? { sgw: basis.sgw, cond: basis.cond, leanPct: _leanOf(_key(inhibKey), basis),
                                        glyLossPct: basis.glyLossPct, pIn_psia: basis.pIn_psia, tIn_F: basis.tIn_F } : null,
            warnings:                 warnings,
            errors:                   errors
        };
    }
    // A point without a hydrate temperature: no risk class, no strength, no rate
    function _unknownNode(n, i, P, T, Tt, typed, Tp, safety, why) {
        return { label: n.label || ('Node ' + (i + 1)), P_downstream_psia: P, T_downstream_F: T, T_target_F: Tt, target_typed: typed, by_target: false, target_unused: false, T_protect_F: Tp, T_hyd_no_inhibitor_F: null, hydrate_risk: 'unknown', inlet: null, at_inlet: false,
            safety_margin_F: safety, depression_required_F: 0, wt_pct_needed: 0, wt_pct_ham: 0, wt_pct_nb: null, method_used: null, injection_rate_cc_min: 0, inhibitor_lb_hr: 0, vapour_lb_hr: 0, total_lb_hr: 0, allowance_factor: 1, solution_lb_hr: 0,
            water_free_lb_hr: 0, water_cond_lb_hr: 0, lean_pct: 100, no_rate: true, no_water: false, warnings: ['✗ No hydrate temperature: ' + (why || 'the source gives none at this pressure') + '. No rate given.'], message: 'NO HYDRATE TEMPERATURE: no rate given' };
    }
    // One node on the shared engine, mapped to the WTS_hydrate_injection_rate fields (lb/h, cc/min of
    // the injected solution). total_lb_hr = pure inhibitor injected; solution_lb_hr includes the lean water.
    function _engineNode(dT, qw, inhibKey, o) {
        var key = _key(inhibKey), r = _cjNode().nodeDose(_nodeIn(key, qw, o, null)), w = [];
        if (!r.ok) {
            return { wt_pct_needed: 0, wt_pct_ham: 0, wt_pct_nb: null, method_used: null, inhibitor_lb_hr: 0, vapour_lb_hr: 0, total_lb_hr: 0,
                solution_lb_hr: 0, inhibitor_cc_min: 0, allowance_factor: 1, total_cc_min: 0, marginal: false, overMax: false,
                water_free_lb_hr: 0, water_cond_lb_hr: 0, lean_pct: null, warnings: (r.errors || []).slice() };
        }
        var inh = r.inh, aq = inh.aq / 24, pure = inh.pure_lb_d / 24, lean = r.leanPct;
        if (r.methodUsed === 'nb') w.push('Nielsen–Bucklin governs: ' + _fmt(r.W, 1) + ' wt % (Hammerschmidt ' + _fmt(r.W_ham, 1) + ' wt % under-predicts at this strength).');
        r.warnings.forEach(function (x) { if (!/^(Methanol vapour-loss correlation|Condensed water at)/.test(x)) w.push(x); });
        if (r.water && r.water.cond > 0 && o.T_F < 60) w.push('Condensed water at ' + _uT(o.T_F, 1) + ' is extrapolated below the ' + _uT(60, 0) + ' limit of the Bukacek correlation.');
        if (r.reason === 'beyond_range') w.push('✗ Required ' + _fmt(r.W, 1) + ' wt % is beyond the method range: no rate given. Heat or stage the pressure drop.');
        else if (r.reason === 'lean_too_weak') w.push('✗ Lean strength ' + _fmt(lean, 0) + ' wt % is not above the required ' + _fmt(r.W, 1) + ' wt %: no rate given.');
        else if (r.marginal) w.push('⚠ Required ' + _fmt(r.W, 1) + ' wt % is high: chemical-only inhibition is marginal. Consider heating or staging the choke.');
        if (key === 'methanol' && !(o.qg_MMscfd > 0) && dT > 0) w.push('No gas rate entered: methanol lost to the gas is not included.');
        if (key === 'methanol' && inh.K != null && r.inh.vap > 0) {
            var ml = _cj().methanolLoss(o.P_psia, o.T_F, r.W);
            if (!ml.inRange) w.push('Methanol vapour-loss correlation used outside its range (' + _uT(-10, 0) + ' to ' + _uT(100, 0) + ', '
                + _uPa(100) + ' to ' + _uPa(5000) + ', up to 70 wt %).');
        }
        return {
            wt_pct_needed: dT > 0 ? r.W : 0, wt_pct_ham: dT > 0 ? r.W_ham : 0, wt_pct_nb: dT > 0 ? r.W_nb : null, method_used: dT > 0 ? r.methodUsed : null,
            inhibitor_lb_hr: aq, vapour_lb_hr: inh.vap / 24, total_lb_hr: pure, solution_lb_hr: inh.solution_lb_d / 24,
            inhibitor_cc_min: pure > 0 ? inh.mL_min * aq / pure : 0, allowance_factor: aq > 0 ? pure / aq : 1, total_cc_min: inh.mL_min,
            marginal: !!r.marginal, overMax: !!r.overMax, noRate: !!r.noRate, noWater: r.reason === 'no_water' && dT > 0,   // 5.0 (safety-hydrate-nowater-contradiction)
            water_free_lb_hr: r.water.free / 24, water_cond_lb_hr: r.water.cond / 24, lean_pct: lean, warnings: w
        };
    }
    // ═══════════════════════════════════════════════════════════════
    // UI LAYER — renderHydrateManagement(body)
    // ═══════════════════════════════════════════════════════════════

    // Default 4-segment line-up (matches typical surface test layout).
    var DEFAULT_NODES = [
        { id: 'wh',  label: 'Wellhead → WH Choke',
          P_up: 2000, T_up: 105, P_dn: 2000, T_dn: 105 },
        { id: 'ck',  label: 'WH Choke → Heater Inlet',
          P_up: 2000, T_up: 105, P_dn: 885,  T_dn: 41  },
        { id: 'ho',  label: 'Heater Outlet → Separator',
          P_up: 885,  T_up: 180, P_dn: 426,  T_dn: 100 },
        { id: 'bpv', label: 'Separator BPV',
          P_up: 426,  T_up: 100, P_dn: 197,  T_dn: -13 }
    ];

    // Helper — get a DOM node by id (or null).
    function _byId(id) {
        if (!_hasDoc) return null;
        try { return document.getElementById(id); } catch (e) { return null; }
    }

    // Helper — read a numeric input by id with default.
    function _readNum(id, dflt) {
        var el = _byId(id);
        if (!el) return dflt;
        var v = parseFloat(el.value);
        return (isFinite(v) ? v : dflt);
    }

    // Helper — read a select value or default.
    function _readSel(id, dflt) {
        var el = _byId(id);
        if (!el) return dflt;
        return el.value || dflt;
    }

    // Risk-colour mapping for badge / cell shading.
    function _riskColor(risk) {
        if (risk === 'green')  return 'var(--green)';
        if (risk === 'yellow') return 'var(--yellow)';
        if (risk === 'red' || risk === 'unknown') return 'var(--red)';
        return 'var(--text3)';
    }

    function _riskBg(risk) {
        if (risk === 'green')  return 'rgba(46,160,67,0.12)';
        if (risk === 'yellow') return 'rgba(210,153,34,0.16)';
        if (risk === 'red' || risk === 'unknown') return 'linear-gradient(rgba(248,81,73,0.14), rgba(248,81,73,0.14)), var(--bg0)';      // 6.3: on the darkest ground, so the red words read at more than 4.5 to 1
        return 'rgba(140,150,160,0.10)';
    }

    function _fmt(v, d) {
        if (v == null || !isFinite(v)) return '—';
        var fixed = Number(v).toFixed(typeof d === 'number' ? d : 1);
        return fixed;
    }

    // Display in the active unit system (22-units.js); calcs stay °F / psig.
    function _metric() {
        var U = G.WTS_units;
        return !!(U && U.getSystem && U.getSystem() === 'metric' && U.format);
    }
    function _uval(v, cat) { return _metric() ? G.WTS_units.format(v, cat).value : v; }
    function _tl() { return _metric() ? '°C' : '°F'; }
    function _uT(v, d)  { return _fmt(_uval(v, 'temperature'), d) + ' ' + _tl(); }   // temperature
    function _uDT(v, d) { return _fmt(_uval(v, 'tempDelta'), d) + ' ' + _tl(); }     // temperature difference
    // The 5 °F default margin of this page, in the display system (banner).
    function _cjMarginTxt() { return _uDT(5, _metric() ? 1 : 0); }
    // The Chemical Injection margin with the correlation hydrate temperature (WTS_chemlib.marginF, 10 °F).
    function _cjMarginF() { var L = G.WTS_chemlib, m = L && L.defaults && L.defaults.marginF; return (typeof m === 'number' && isFinite(m)) ? m : 10; }
    function _cjMarginCjTxt() { return _uDT(_cjMarginF(), _metric() ? 1 : 0); }

    // Rate fields filled by the page (true) or typed by the user (false).
    // A blank or zero field always counts as page-filled. After a reload the
    // restore pass marks a field page-filled when it equals the recommendation
    // for the restored inputs (4.6.2).
    var _autoFill = [true, true, true, true];
    var _lastRes = null;

    function _btnSmall(id, label) {
        return '<button type="button" class="btn btn-secondary" id="' + id + '" style="padding:3px 8px;font-size:11px;margin-top:4px">' + label + '</button>';
    }

    // Upstream P / T: an input on the first segment only (the water the gas brings in). The others show the outlet of
    // the segment before, read-only (the host neither saves nor restores read-only fields, so stored values stay as they
    // are). The heater stands before the third segment: its outlet temperature is not known from the segment before and
    // is not needed, so it shows a dash.
    var RO_STYLE = ' readonly tabindex="-1" style="opacity:.6;cursor:not-allowed"';
    var UP_T_FREE = 2;
    function _upField(kind, seg, idx) {
        var id = 'hy_up_' + kind + '_' + idx, v = kind === 'P' ? seg.P_up : seg.T_up;
        if (idx === 0) return '<input type="number" id="' + id + '" value="' + v + '">';
        if (kind === 'T' && idx === UP_T_FREE) {
            return '<input type="number" id="' + id + '" value="" placeholder="—"' + RO_STYLE + ' title="Heater outlet temperature: not needed, the check looks at the outlet of each segment">';
        }
        return '<input type="number" id="' + id + '" value="' + v + '"' + RO_STYLE + ' title="Taken from the segment before (its Downstream ' + kind + ')">';
    }
    function _mirrorUpstream() {
        for (var i = 1; i < DEFAULT_NODES.length; i++) {
            ['P', 'T'].forEach(function (k) {
                if (k === 'T' && i === UP_T_FREE) return;
                var up = _byId('hy_up_' + k + '_' + i), dn = _byId('hy_dn_' + k + '_' + (i - 1));
                if (up && dn && up.value !== dn.value) up.value = dn.value;
            });
        }
    }

    // Build one segment card HTML.
    function _segCardHTML(seg, idx) {
        return ''
            + '<div class="card" style="padding:10px 12px;min-width:0">'
            +   '<div class="card-title" style="font-size:12px;letter-spacing:.05em;text-transform:uppercase">'
            +     seg.label
            +   '</div>'
            +   '<div class="fg hy-seg-fg" style="grid-template-columns:repeat(2,minmax(0,1fr));gap:6px">'
            +     '<div class="fg-item"><label>Upstream P (psig)</label>'
            +       _upField('P', seg, idx) + '</div>'
            +     '<div class="fg-item"><label>Upstream T (&deg;F)</label>'
            +       _upField('T', seg, idx) + '</div>'
            +     '<div class="fg-item"><label>Downstream P (psig)</label>'
            +       '<input type="number" id="hy_dn_P_'  + idx + '" value="' + seg.P_dn + '"></div>'
            +     '<div class="fg-item"><label>Downstream T (&deg;F)</label>'
            +       '<input type="number" id="hy_dn_T_'  + idx + '" value="' + seg.T_dn + '"></div>'
            +     '<div class="fg-item" style="grid-column:1 / span 2"><label>Operating-T target (&deg;F)</label>'
            +       '<input type="number" id="hy_tgt_'   + idx + '" value="" placeholder="= outlet temperature" title="Empty: the outlet temperature (Downstream T) is protected and followed. Type a colder temperature to protect the segment down to it."></div>'
            +   '</div>'
            +   '<div style="margin-top:8px;padding:8px;border-radius:6px;background:rgba(140,150,160,0.06)">'
            +     '<div style="display:flex;justify-content:space-between;align-items:center;font-size:11px">'
            +       '<span>T<sub>hyd</sub> (no inhibitor)</span>'
            +       '<span id="hy_thyd_' + idx + '" style="font-weight:700">— ' + _tl() + '</span>'
            +     '</div>'
            +     '<div id="hy_riskBadge_' + idx + '" '
            +          'style="margin-top:6px;padding:4px 8px;border-radius:4px;font-size:11px;font-weight:600;text-align:center;'
            +          'background:rgba(140,150,160,0.10);color:var(--text3)">'
            +       'Recompute to see status'
            +     '</div>'
            +   '</div>'
            +   '<div class="fg-item" style="margin-top:8px">'
            +     '<label>Local injection rate (cc/min)</label>'
            +     '<input type="number" id="wts_hydrate_inj_' + idx + '" value="0" step="1" min="0">'
            +     _btnSmall('wts_hydrate_set_' + idx, 'Set to recommended')
            +   '</div>'
            +   '<div style="margin-top:6px;padding:8px;border-radius:6px;background:rgba(140,150,160,0.06)">'
            +     '<div style="display:flex;justify-content:space-between;align-items:center;font-size:11px">'
            +       '<span>T<sub>hyd</sub> WITH inhibitor</span>'
            +       '<span id="hy_thydInj_' + idx + '" style="font-weight:700">— ' + _tl() + '</span>'
            +     '</div>'
            +     '<div id="hy_status_' + idx + '" '
            +          'style="margin-top:6px;padding:4px 8px;border-radius:4px;font-size:11px;font-weight:600;text-align:center;'
            +          'background:rgba(140,150,160,0.10);color:var(--text3)">'
            +       '—'
            +     '</div>'
            +   '</div>'
            +   '<div id="hy_warn_' + idx + '" style="margin-top:6px;font-size:10.5px;color:var(--yellow)"></div>'
            + '</div>';
    }

    // Paint the page.
    function renderHydrateManagement(body) {
        if (!body) return;
        // Header.
        var t = _byId('pgTitle');  if (t) t.textContent = 'Hydrate Management';
        var s = _byId('pgSub');    if (s) s.textContent = 'Per-segment hydrate-formation check + inhibitor injection rate';

        var instr = ''
            + '<div class="info-bar" style="margin-bottom:10px">'
            +   'For each segment, raise the local injection rate until the depressed hydrate temperature box turns green '
            +   '(hydrate-free). Add safety margin to your required operating depression. '
            +   'Hydrate temperature uses a sweet-gas screening correlation; inhibitor strength uses the larger of Hammerschmidt and Nielsen–Bucklin.'
            + '</div>';

        // auto-fit: 4 columns on desktop, 1 column at 375 px (fixed repeat(4)
        // squeezed each segment card to ~78 px on phones).
        var segGrid = '<style>.hy-seg-fg .fg-item{min-width:0}.hy-seg-fg .fg-item input{min-width:0;width:100%;box-sizing:border-box}</style><div class="cols-4" style="display:grid;grid-template-columns:repeat(auto-fit, minmax(220px, 1fr));gap:10px">';
        for (var i = 0; i < DEFAULT_NODES.length; i++) {
            segGrid += _segCardHTML(DEFAULT_NODES[i], i);
        }
        segGrid += '</div>';

        var systemCard = ''
            + '<div class="card" style="margin-top:14px">'
            +   '<div class="card-title">System Inputs</div>'
            +   '<div class="fg">'
            +     '<div class="fg-item"><label>Inhibitor</label>'
            +       '<select id="wts_hydrate_inhib">'
            +         '<option value="methanol" selected>Methanol (MeOH)</option>'
            +         '<option value="meg">MEG (mono-ethylene glycol)</option>'
            +         '<option value="deg">DEG (di-ethylene glycol)</option>'
            +         '<option value="teg">TEG (tri-ethylene glycol)</option>'
            +       '</select></div>'
            +     '<div class="fg-item"><label>Gas flow rate (MMSCF/d)</label>'
            +       '<input type="number" id="wts_hydrate_q" value="25" step="0.1"></div>'
            +     '<div class="fg-item"><label>Free-water rate (bbl/d)</label>'
            +       '<input type="number" id="wts_hydrate_qw" value="400" step="1"></div>'
            +     '<div class="fg-item"><label>Gas SG</label>'
            +       '<input type="number" id="wts_hydrate_sg" value="0.78" step="0.01"></div>'
            +     '<div class="fg-item"><label>Safety margin (&deg;F)</label>'
            +       '<input type="number" id="wts_hydrate_safety" value="5" step="1"></div>'
            +     (G.WTS_hydcomp && G.WTS_gascomp ? '<div class="fg-item"><label>Hydrate curve</label><select id="hy_src"><option value="grav" selected>Gas gravity</option><option value="comp">Composition</option></select></div>' : '')
            +   '</div>'
            +   (G.WTS_hydcomp && G.WTS_gascomp ? '<div class="chart-wrap"><canvas id="hy_chart" width="720" height="300"></canvas></div><div id="hy_curves"></div>' : '')
            +   '<div class="btn-row"><button class="btn btn-primary" id="wts_hydrate_run">Recompute all nodes</button>'
            +     '<button type="button" class="btn btn-secondary" id="wts_hydrate_setall">Set all to recommended</button></div>'
            + '</div>';

        var summaryCard = ''
            + '<div class="card" style="margin-top:14px">'
            +   '<div class="card-title">Inhibitor Injection Summary</div>'
            +   '<div id="wts_hydrate_summary"><div style="opacity:.7;font-size:12px">Click <b>Recompute all nodes</b> to compute required injection at each segment.</div></div>'
            + '</div>';

        // v3.2: one-line pointer to the full design on the Chemical Injection page
        // (rp-skip: kept out of reports). 4.6.2: same wt % rule and methanol
        // vapour loss as that page, on the free water only.
        var cjLink = ''
            + '<div class="info-bar rp-skip" id="wts_hydrate_cjlink" style="margin-bottom:10px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between">'
            +   '<span>Same engine as Chemical Injection (free and condensed water, methanol lost to the gas): the same rate for the same node and margin. Default margin <span id="wts_hydrate_cjmargin" style="white-space:nowrap">' + _cjMarginTxt() + '</span> here, <span id="wts_hydrate_cjmargin2" style="white-space:nowrap">' + _cjMarginCjTxt() + '</span> on Chemical Injection. '
            +   'Spread, J-T cooling and pump settings:</span>'
            +   '<button type="button" class="btn btn-secondary" id="wts_hydrate_gocj" style="padding:6px 12px">Chemical Injection &rarr;</button>'
            + '</div>';

        // Not shown: which target fields were typed (the numbers of their ids), saved with the page (see _openOldTargets).
        var marks = '<div class="rp-skip" style="display:none"><input type="text" id="hy_tgt_typed" value="" aria-hidden="true" tabindex="-1"><input type="text" id="hy_example" value="" aria-hidden="true" tabindex="-1"></div>';

        body.innerHTML = '<div id="wts_hydrate_root">' + cjLink + instr + segGrid + systemCard + summaryCard + marks + '</div>';
        _autoFill = [true, true, true, true];
        _frame(_byId('wts_hydrate_root'));

        var goCj = _byId('wts_hydrate_gocj');
        if (goCj) {
            goCj.onclick = function () { if (typeof G.WTS_nav === 'function') G.WTS_nav('cheminj'); };
        }

        // Wire compute button.
        var btn = _byId('wts_hydrate_run');
        if (btn) {
            btn.onclick = function () { _runHydrateUI(); };
        }
        var all = _byId('wts_hydrate_setall');
        if (all) {
            all.onclick = function () {
                for (var a = 0; a < _autoFill.length; a++) { _autoFill[a] = true; var f = _byId('wts_hydrate_inj_' + a); if (f) f.value = '0'; }
                _runHydrateUI();
            };
        }
        for (var k = 0; k < DEFAULT_NODES.length; k++) {
            (function (idx) {
                var sb = _byId('wts_hydrate_set_' + idx);
                if (sb) sb.onclick = function () {
                    _autoFill[idx] = true;
                    var f = _byId('wts_hydrate_inj_' + idx); if (f) f.value = '0';
                    _runHydrateUI();
                };
            })(k);
        }

        // Live recompute (4.6.2). A rate field typed by the user refreshes its
        // card and the summary without refilling; any other input recomputes
        // every node and refills the page-filled rate fields. The host restores
        // the page silently and then calls WTS_pageRecalc.hydrate (one pass).
        var root = _byId('wts_hydrate_root');
        if (root && typeof root.addEventListener === 'function') {
            var onEdit = function (e) {
                if (KIT && e && e.type === 'input' && (e.isTrusted || typeof e.inputType === 'string')) return;      // 6.6: one calculation per finished entry
                var id = (e && e.target && e.target.id) || '';
                var m = /^wts_hydrate_inj_(\d)$/.exec(id);
                if (m) { _autoFill[+m[1]] = false; _runHydrateUI({ fill: false }); return; }
                var g = /^hy_tgt_(\d)$/.exec(id);
                if (g) _markTarget(+g[1], isFinite(_readNum(id, NaN)));
                if (/^hy_(up|dn)_/.test(id)) _markExample(_examples().filter(function (x) { return x !== id; }));      // typed: no example any more
                if (/^(hy_|wts_hydrate_)/.test(id)) _runHydrateUI();
            };
            root.addEventListener('input', onEdit);
            root.addEventListener('change', onEdit);
            // A rate typed with a unit and taken back (Esc in the box of 22-units.js): a rate the page had filled in is still the page's
            var filled = _autoFill.slice();
            var before = function (e) { var m = /^wts_hydrate_inj_(\d)$/.exec((e.target && e.target.id) || ''); return m ? +m[1] : -1; };
            root.addEventListener('focusin', function (e) { var i = before(e); if (i >= 0) filled[i] = _autoFill[i]; });
            root.addEventListener('change', function (e) { var i = before(e); if (i >= 0) filled[i] = _autoFill[i]; });
            root.addEventListener('wts:entry-undone', function (e) { var i = before(e); if (i >= 0 && filled[i] && !_autoFill[i]) { _autoFill[i] = true; _runHydrateUI(); } });
        }

        // Auto-run once so the cards aren't blank.
        try { if (KIT && G.WTS_units && G.WTS_units.runCanonical) G.WTS_units.runCanonical(function () { _runHydrateUI(); }); else _runHydrateUI(); } catch (e) {}      // with the frame the units are on the fields already
    }

    // ── the form of the page (6.6: WTS_pageKit, docs/UI-PLAN.md 5.2): the driving values on top, one row per point with what goes in and what comes out.
    // The fields and the result boxes of the four cards are moved into the rows; the table of the summary stays, closed, for the report.
    var KIT = null, SHORT = ['Wellhead → choke', 'Choke → heater', 'Heater → separator', 'Separator BPV'];
    var HY_CSS = '.main[data-w=s] #wts_hydrate_root .wts-strip{grid-template-columns:repeat(2,minmax(0,1fr))}.hy-ups{position:absolute;width:0;height:0;overflow:hidden;visibility:hidden}.hy-row input[type=number]{-moz-appearance:textfield;appearance:textfield}.hy-row input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}.hy-tab{padding:8px 12px}.hy-row{display:grid;grid-template-columns:minmax(104px,1.2fr) 74px 64px 64px 58px minmax(114px,1.3fr) 38px 78px 108px 60px minmax(106px,1.2fr);gap:0 8px;align-items:center;padding:5px 0;border-bottom:1px solid var(--border);font-size:12.5px;font-variant-numeric:tabular-nums}.hy-row:last-of-type{border-bottom:0}' +
        '.hy-h{font-size:11px;line-height:1.25;font-weight:600;color:var(--text2);align-items:end}.hy-h small{display:block;font-size:11px;font-weight:400;color:var(--text2)}.hy-n{font-weight:600}.hy-n small{display:block;font-size:11px;font-weight:400;color:var(--text2)}.hy-row .fg-item{display:block;margin:0;min-width:0}.hy-row .fg-item>.wts-u,.hy-row .fg-item>.wts-u0{display:none}.hy-row .fg-item input{width:100%;height:28px;padding:2px 6px;font-size:13px;box-sizing:border-box}.hy-row .fg-item input::placeholder{font-size:11px}' +
        '.hy-row [id^=hy_riskBadge],.hy-row [id^=hy_status]{margin:0!important;padding:3px 6px!important;line-height:1.25;border-radius:4px;text-align:left!important}.hy-set{display:flex;gap:4px;align-items:center}.hy-set .fg-item{flex:1}.hy-set .wts-b{flex:none;width:28px;height:28px;min-height:0;padding:0;justify-content:center}.hy-l{font-size:12.5px;line-height:1.4;padding:1px 0 3px;color:var(--text2)}' +
        '@media (pointer:coarse){.hy-row .fg-item input{height:36px;font-size:16px;padding:2px 4px}.hy-set .wts-b{width:36px;height:36px}}' +
        '.main:is([data-w=m],[data-w=s]) .hy-h{display:none}.main:is([data-w=m],[data-w=s]) .hy-row{grid-template-columns:repeat(6,minmax(0,1fr));gap:6px 10px;align-items:end;border:1px solid var(--border);border-radius:8px;padding:8px 10px;margin:0 0 8px}.main:is([data-w=m],[data-w=s]) .hy-row>.hy-n{grid-column:1/-1}.main:is([data-w=m],[data-w=s]) .hy-row>[data-l]::before{content:attr(data-l);display:block;font-size:11px;line-height:14px;font-weight:400;color:var(--text2)}.main:is([data-w=m],[data-w=s]) .hy-row>.hy-e{display:none}.main:is([data-w=m],[data-w=s]) .hy-row>.hy-set{flex-wrap:wrap}.main:is([data-w=m],[data-w=s]) .hy-row>.hy-set::before{flex:1 1 100%;margin-bottom:-4px}.main:is([data-w=m],[data-w=s]) .hy-row>.hy-w{grid-column:span 2}' +
        '.main[data-w=s] .hy-set>.fg-item{min-width:80px}.main[data-w=s] .hy-row{grid-template-columns:repeat(3,minmax(0,1fr))}.main:is([data-w=m],[data-w=s]) .hy-row>:is(.hy-w,.hy-set){grid-column:span 2}.main[data-w=s] .hy-set>.wts-b{width:auto;padding:0 8px}.main[data-w=m] #wts_hydrate_root .wts-strip{grid-template-columns:1.35fr 1.1fr .85fr .85fr 1fr 1.1fr}.main[data-w=s] .hy-set>.wts-b::after{content:"\\00a0recommended";font-size:11.5px}.main:is([data-w=m],[data-w=s]) .hy-row>[data-hy^=wt]{display:none}.main:is([data-w=m],[data-w=s]) .hy-row>[data-hy^=rec]::after{content:attr(data-wt);display:block;font-size:11px;color:var(--text2)}';
    var HY_NAMES = { P: 'pressure', T: 'temperature' };
    function _rule(e) {
        if (String(e.value).trim() === '' && !(e.validity && e.validity.badInput) && /^(hy_|wts_hydrate_inj_)/.test(e.id)) return ['', -Infinity, Infinity, '', { blank: true }];      // emptied: _refill, or no target
        var m = /^hy_(up|dn)_([PT])_(\d)$/.exec(e.id), S = { wts_hydrate_q: 'Gas rate', wts_hydrate_qw: 'Free-water rate', wts_hydrate_safety: 'Safety margin' };
        if (m) return [(m[1] === 'up' ? 'Inflow at the wellhead' : SHORT[+m[3]]) + ': ' + HY_NAMES[m[2]], m[2] === 'P' ? 0 : -459.67, Infinity]; if (/^wts_hydrate_inj_/.test(e.id)) return ['Injection rate', 0, Infinity, 'cc/min'];
        return S[e.id] ? [S[e.id], 0, Infinity] : e.id === 'wts_hydrate_sg' ? ['Gas SG', 0, Infinity, '', { above: true }] : null;
    }
    // An emptied field gets back at once what the calculation takes for it: the typical value of the point, or the recommended rate
    function _refill(e) {
        var t = e.target, m, s, v; if (!t || t.type !== 'number' || !(e.isTrusted || (e.detail && e.detail.user)) || String(t.value).trim() !== '' || (t.validity && t.validity.badInput)) return;
        if ((m = /^wts_hydrate_inj_(\d)$/.exec(t.id))) { e.stopImmediatePropagation(); _byId('wts_hydrate_set_' + m[1]).click(); s = 'Emptied: the recommended rate stands here again'; }
        else if ((m = /^hy_(up|dn)_([PT])_(\d)$/.exec(t.id))) { e.stopImmediatePropagation(); v = DEFAULT_NODES[+m[3]][m[2] + '_' + m[1]]; if (!(G.WTS_units && G.WTS_units.applyCanonical && G.WTS_units.applyCanonical(t, v) !== null)) t.value = v; s = 'Emptied: the typical value stands here again'; }
        if (s && m[2]) t.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { user: true } }));      // a finished entry like any other: the kit knows it as the value before the next one
        if (s && G.WTS_units && G.WTS_units.entryNote) G.WTS_units.entryNote(t, s);
    }
    // Rates set to the recommended ones: said, and Undo brings the typed ones back (6.6)
    function _recommended(set, row) {
        var K = G.WTS_perfkit, ui = G.WTS_ui, ids = [0, 1, 2, 3].map(function (i) { return 'wts_hydrate_inj_' + i; }), was = K.vals(ids), auto = _autoFill.slice(), now, n = 0; set(); now = K.vals(ids);
        ids.forEach(function (i) { if (Math.abs((parseFloat(was[i]) || 0) - (parseFloat(now[i]) || 0)) > 0.051) n++; }); if (!n) { ui.done(row ? row + ': the recommended rate stands there already' : 'The recommended rates stand there already'); return; }
        ui.done(row ? row + ': set to the recommended rate' : n + (n === 1 ? ' rate' : ' rates') + ' set to recommended', { undo: function () { if (!_byId(ids[0])) return; K.put(was); _autoFill = auto; G.WTS_units.runCanonical(function () { _runHydrateUI({ fill: false }); }); } });
    }
    function _rate(v) { return (G.WTS_fmtNum ? G.WTS_fmtNum(v, v >= 100 ? 0 : 1, v >= 100 ? 0 : 1) : _fmt(v, 1)) + ' cc/min'; }
    function _el(cls, html) { var d = document.createElement('div'); d.className = cls; if (html != null) d.innerHTML = html; return d; }
    function _pl() { var U = G.WTS_units; return U && U.label ? U.label('pressureG') : 'psig'; }
    function _heads() {
        if (!KIT) return; var p = _pl(), t = _tl(), H = [['Point', ''], ['P out', p], ['T out', t], ['Target T', t], ['Hydrate T', t], ['Without inhibitor', ''], ['wt %', ''], ['Recommended', 'cc/min'], ['Set', 'cc/min'], ['Hydrate T', 'with, ' + t], ['With inhibitor', '']], h = KIT.root.querySelector('.hy-h');
        [].forEach.call(h.children, function (c, i) { c.innerHTML = H[i][0] + (H[i][1] ? '<small>' + H[i][1] + '</small>' : ''); });
        [].forEach.call(KIT.root.querySelectorAll('.hy-row:not(.hy-h)'), function (r) { [].forEach.call(r.children, function (c, i) { if (i) c.setAttribute('data-l', H[i][0] + (H[i][1] && !/^with,/.test(H[i][1]) ? ' (' + H[i][1] + ')' : i === 9 ? ' with (' + t + ')' : '')); }); });
    }
    function _frame(root) {
        var P = G.WTS_pageKit; KIT = null; if (!P || !P.mount || !root || !root.querySelectorAll) return; var ids = [], i;
        for (i = 0; i < DEFAULT_NODES.length; i++) ids.push('hy_up_P_' + i, 'hy_up_T_' + i, 'hy_dn_P_' + i, 'hy_dn_T_' + i, 'hy_tgt_' + i, 'wts_hydrate_inj_' + i);
        var ends = _sources(), mark = _byId('hy_tgt_typed').parentNode; mark.remove();      // which targets were typed: not a field of the page
        KIT = P.mount('hydrate', root, {
            strip: { title: 'System Inputs', keys: ['wts_hydrate_q', 'wts_hydrate_qw'], cells: [['wts_hydrate_q', 'Gas', 0.5], ['wts_hydrate_qw', 'Free water', 10], ['wts_hydrate_sg', 'Gas SG', 0.01], ['wts_hydrate_safety', 'Margin', 1], ['wts_hydrate_inhib', 'Inhibitor']].concat(_byId('hy_src') ? [['hy_src', 'Curve']] : []) },
            answers: _answers, after: function (F) { if (G.WTS_rowTable) G.WTS_rowTable.titles(F.root); }, rules: _rule, left: [{ ids: ids }], chartMin: 210, chartMax: 380,
            bar: { take: ends.take, send: ends.send, tools: [{ id: 'hy_all', label: 'Set all to recommended', brief: 'Set all', title: 'Every point gets its recommended rate', run: function () { _recommended(function () { _byId('wts_hydrate_setall').click(); }); } }] }
        }); (KIT ? KIT.root : root).appendChild(mark); if (!KIT) return;
        // the fields under the names one reads on the page, for the search box (Ctrl+K), a screen reader and the help: "Choke → heater, P out"
        [].forEach.call(root.querySelectorAll('.fg-item input[id]'), function (e) {
            var m = /^(hy_dn_P|hy_dn_T|hy_tgt|wts_hydrate_inj)_(\d)$/.exec(e.id), w = /^hy_up_([PT])_0$/.exec(e.id), row = m ? SHORT[+m[2]] : 'Inflow at the wellhead', n = m ? { hy_dn_P: 'P out', hy_dn_T: 'T out', hy_tgt: 'Target T', wts_hydrate_inj: 'Set, cc/min' }[m[1]] : w ? HY_NAMES[w[1]] : null;
            if (n) { e.setAttribute('aria-label', row + ', ' + n); e.setAttribute('data-find', n + ' · ' + row); e.setAttribute('data-take', row + ', ' + (w ? w[1] : n.replace(', cc/min', ''))); }
        });
        [].forEach.call(_byId('wts_hydrate_inhib').options, function (o) { o.title = o.textContent; o.setAttribute('label', o.textContent.split(' (')[0]); });      // the whole name stands as title and in the report
        var U = G.WTS_rowTable; if (U) U.css(); if (document.head && !_byId('wts_hy_css')) { var st = document.createElement('style'); st.id = 'wts_hy_css'; st.textContent = HY_CSS; document.head.appendChild(st); }
        _byId('wts_hydrate_safety').closest('.fg-item').style.minWidth = '88px';      // six values on a tablet: the name Margin stays whole
        KIT.root.classList.add('rt-page'); var out = KIT.out, tab = _el('card hy-tab'), closed = _el('rp-skip wts-pane-off'), old = [].filter.call(out.querySelectorAll('.card'), function (c) { return c !== tab; }), fg = function (id) { var f = _byId(id).closest('.fg-item'); f.style.cssText = ''; f.querySelector('label').classList.add('wts-vh'); return f; }, off = function (x) { x.classList.add('wts-pane-off'); x.setAttribute('inert', ''); x.setAttribute('aria-hidden', 'true'); return x; };
        off(closed); out.insertBefore(tab, out.firstChild); tab.setAttribute('data-help', 'points'); var head = _el('hy-row hy-h rp-skip'); for (i = 0; i < 11; i++) head.appendChild(_el('')); tab.appendChild(head);
        var inflow = _el('hy-row'); inflow.appendChild(_el('hy-n rp-skip', 'Inflow at the wellhead<small>water the gas brings in</small>')); inflow.appendChild(fg('hy_up_P_0')); inflow.appendChild(fg('hy_up_T_0')); for (i = 3; i < 11; i++) inflow.appendChild(_el('hy-e rp-skip')); tab.appendChild(inflow);
        var ups = _el('hy-ups'); ups.setAttribute('inert', ''); ups.setAttribute('aria-hidden', 'true');
        DEFAULT_NODES.forEach(function (n, k) {
            var r = _el('hy-row'), box = function (x, c) { var d = _el(c || ''); if (x) d.appendChild(x); return d; }, wrap = _byId('wts_hydrate_inj_' + k).closest('.fg-item'), eq = _byId('wts_hydrate_set_' + k), set = _el('hy-set'); tab.appendChild(r);
            if (k) { ups.appendChild(fg('hy_up_P_' + k)); ups.appendChild(fg('hy_up_T_' + k)); }
            r.appendChild(_el('hy-n rp-skip', _esc(SHORT[k]))); r.appendChild(fg('hy_dn_P_' + k)); r.appendChild(fg('hy_dn_T_' + k)); r.appendChild(fg('hy_tgt_' + k)); _byId('hy_tgt_' + k).placeholder = '= T out';
            r.appendChild(box(_byId('hy_thyd_' + k))); r.appendChild(box(_byId('hy_riskBadge_' + k), 'hy-w')); var wt = _el('rp-skip'), rec = _el('rp-skip'); wt.setAttribute('data-hy', 'wt_' + k); rec.setAttribute('data-hy', 'rec_' + k); r.appendChild(wt); r.appendChild(rec);
            eq.className = 'wts-b'; eq.style.cssText = ''; eq.textContent = '='; eq.title = 'Set to recommended'; eq.setAttribute('aria-label', 'Set to recommended: ' + SHORT[k]); set.appendChild(fg('wts_hydrate_inj_' + k)); set.appendChild(eq); r.appendChild(set); eq.addEventListener('click', function (e) { if (!KIT || !e.isTrusted && !e.detail) return; e.stopImmediatePropagation(); _recommended(function () { eq.click(); }, SHORT[k]); }, true); if (wrap) wrap.classList.add('hy-inj');
            r.appendChild(box(_byId('hy_thydInj_' + k))); r.appendChild(box(_byId('hy_status_' + k), 'hy-w')); closed.appendChild(_byId('hy_warn_' + k));
        });
        tab.appendChild(ups); var box = KIT.inn.querySelector('.pgk-box'); if (box) box.remove();
        // the four old cards are empty now; the summary keeps its place in the report
        old.forEach(function (c) { if (c.querySelector('#wts_hydrate_summary')) off(c); else closed.appendChild(c); }); KIT.lines = _el('rp-skip'); KIT.lines.id = 'hy_lines'; out.insertBefore(KIT.lines, tab.nextSibling);
        var link = KIT.root.querySelector('#wts_hydrate_cjlink'), instr = [].filter.call(KIT.root.querySelectorAll('.info-bar'), function (x) { return x !== link; })[0], fo = document.createElement('section'); fo.className = 'wts-fold';
        fo.innerHTML = '<button type="button" class="wts-fold-b"><span class="wts-fold-t">Method and limits</span><span class="wts-fold-v"></span></button><div class="wts-fold-p"></div>'; out.appendChild(fo); if (instr) fo.lastChild.appendChild(instr); KIT.method = _el('rp-skip hy-l'); fo.lastChild.appendChild(KIT.method); if (link) fo.lastChild.appendChild(link); G.WTS_ui.fold(fo, { key: 'pgk_method' });
        if (_byId('hy_chart')) {      // 6.8: the curves under the table, their numbers in a fold
            var cc = _el('card hy-cv', '<div class="card-title">Hydrate curves</div>'), cf = document.createElement('section'); cc.setAttribute('data-help', 'curves'); cc.appendChild(_byId('hy_chart').closest('.chart-wrap')); cf.className = 'wts-fold'; cf.innerHTML = '<button type="button" class="wts-fold-b"><span class="wts-fold-t">Table of the curves</span><span class="wts-fold-v"></span></button><div class="wts-fold-p"></div>'; cf.lastChild.appendChild(_byId('hy_curves')); cc.appendChild(cf); out.insertBefore(cc, fo); G.WTS_ui.fold(cf, { key: 'hy_curves' });
        }
        KIT.root.appendChild(closed); _heads(); root.addEventListener('change', _refill, true);
    }
    // results → the rows, the lines under them and the answers
    function _rows(r, warn) {
        if (!KIT || KIT.root.isConnected === false) return; var bad = (r.errors || []).map(function (e) { return ['var(--red)', '✗ ' + e]; }), hot = warn.map(function (x) { return ['var(--yellow)', /^[✗⚠]/.test(x) ? x : '⚠ ' + x]; }), more = [];
        _heads();
        r.nodes.forEach(function (n, k) {
            KIT.root.querySelector('[data-hy="wt_' + k + '"]').textContent = n.wt_pct_needed > 0 ? _fmt(n.wt_pct_needed, 1) : '–'; var rec = KIT.root.querySelector('[data-hy="rec_' + k + '"]'); rec.textContent = n.no_rate ? 'no rate' : _fmt(n.injection_rate_cc_min, 1); rec.setAttribute('data-wt', n.wt_pct_needed > 0 ? _fmt(n.wt_pct_needed, 1) + ' wt %' : '');
            var b = _byId('hy_riskBadge_' + k); b.setAttribute('data-risk', n.hydrate_risk);
            n.warnings.forEach(function (w) { var m = /^([✗⚠])/.exec(w), t = SHORT[k] + ': ' + w.replace(/^[✗⚠✓]\s*/, ''); (m && m[1] === '✗' ? bad : m ? hot : more).push([m ? (m[1] === '✗' ? 'var(--red)' : 'var(--yellow)') : 'var(--text2)', (m ? m[1] + ' ' : '') + t]); });
        });
        var one = function (x) { return '<div class="hy-l" style="color:' + x[0] + '">' + _esc(x[1]) + '</div>'; }, h = bad.concat(hot, r.curveSay ? [['var(--text2)', r.curveSay]] : []).map(one).join('') + (more.length ? '<section class="wts-fold"><button type="button" class="wts-fold-b"><span class="wts-fold-t">' + more.length + (more.length === 1 ? ' note' : ' notes') + ' on these rates</span><span class="wts-fold-v"></span></button><div class="wts-fold-p">' + more.map(one).join('') + '</div></section>' : '');
        if (KIT.lines.__h !== h) { KIT.lines.__h = h; KIT.lines.innerHTML = h; var nf = KIT.lines.querySelector('.wts-fold'); if (nf) G.WTS_ui.fold(nf, { key: 'hy_notes' }); }
        var sum = _byId('wts_hydrate_summary'), last = sum && sum.lastElementChild, tot = sum && sum.children[1]; KIT.method.innerHTML = (tot ? tot.innerHTML : '') + '<br>' + (last ? last.innerHTML : ''); KIT.after();
    }
    function _answers() {
        var r = _lastRes, E = '—'; if (!r || !r.nodes.length) return []; var g = null, sum = 0, w = 'ok', st, lost = false, q = function (n) { return n.no_rate ? Infinity : n.injection_rate_cc_min; };      // a point the method gives no rate for governs before any rate
        var ex = r.nodes.filter(function (n) { return n.example; }).length, most = r.nodes.some(function (n) { return !n.example && n.warnings.some(function (x) { return /chemical-only inhibition is marginal/.test(x); }); });
        r.nodes.forEach(function (n, k) {
            if (n.example) return;
            var s = _byId('hy_status_' + k), t = s ? s.textContent : ''; if (!g || q(n) > q(g.n) || (q(n) === q(g.n) && n.T_protect_F - n.T_hyd_no_inhibitor_F < g.n.T_protect_F - g.n.T_hyd_no_inhibitor_F)) g = { n: n, k: k }; sum += _readNum('wts_hydrate_inj_' + k, 0);
            if (/^(MORE|NOT JUDGED)/.test(t)) { w = 'bad'; if (n.hydrate_risk === 'unknown') lost = true; } else if (w !== 'bad' && /^(MARGINAL|NO WATER)/.test(t)) w = /^NO WATER/.test(t) ? 'dry' : w === 'dry' ? w : 'warn';
        });
        st = lost ? 'No hydrate T' : w === 'bad' ? 'Inhibitor missing' : w === 'dry' ? 'No water entered' : w === 'warn' ? 'Within margin' : sum > 0 ? 'Covered' : 'None needed'; if (!g) return [{ label: 'State', value: 'Type your values', st: 'warn' }];
        if (w === 'ok' && ex) { w = 'warn'; st = ex + (ex === 1 ? ' point' : ' points') + ' not taken'; } else if (w === 'ok' && most && sum > 0) { w = 'warn'; st = 'Covered, but marginal'; }      // never green beside "chemical-only inhibition is marginal"
        if (w !== 'bad' && r.errors && r.errors.length) { w = 'bad'; st = 'Check the inputs'; }
        var all = _byId('hy_all'); if (all) all.classList.toggle('wts-b--main', st === 'Inhibitor missing' || st === 'Within margin');      // what people come for is the orange button while a rate is too small
        var row = function (k) { return function () { return _byId('hy_thyd_' + k).closest('.hy-row'); }; }, worst = r.nodes.map(function (n, k) { var t = (_byId('hy_status_' + k) || {}).textContent || ''; if (n.example) return 1; return /^(MORE|NO WATER|NOT JUDGED)/.test(t) ? 2 : /^MARGINAL/.test(t) ? 1 : 0; }), low = worst.indexOf(2) >= 0 ? worst.indexOf(2) : worst.indexOf(1);
        return [{ label: 'Governing point', value: SHORT[g.k], at: row(g.k) }, { label: 'Hydrate T there', at: row(g.k), title: 'Hydrate temperature there, without inhibitor' + (r.allowance_F ? ', ' + _uDT(r.allowance_F, 1) + ' added' : ''), value: g.n.hydrate_risk === 'unknown' ? 'none' : _uT(g.n.T_hyd_no_inhibitor_F, 1) }, { label: 'Recommended', at: row(g.k), title: 'Recommended rate at the governing point', value: g.n.no_rate ? 'no rate' : _rate(g.n.injection_rate_cc_min), st: g.n.no_rate ? 'bad' : null },
            { label: 'Set now, sum', value: _rate(sum), at: function () { return KIT.root.querySelector('.hy-tab,.hy-t') || _byId('hy_thyd_0').closest('.hy-row').parentNode; } }, { label: 'State', at: row(low >= 0 ? low : g.k), title: 'With the rates that are set', value: st || E, st: w === 'dry' ? 'warn' : w }];
    }
    function _sources() {
        var V = function (id) { return function () { var e = _byId(id), v; if (!e) return null; var U = G.WTS_units; (U && U.runCanonical ? U.runCanonical : function (f) { return f(); })(function () { v = e.value; }); return v === '' ? null : v; }; }, S = function (r) { return G.WTS_pageKit.saved(r); };
        var heat = function () { var h = G.WTS_state && G.WTS_state.lineheat, r = h && h.ok ? h.result : null; if (!r) return null; var c = r.segments.filter(function (x) { return x.dpc > 0; })[0], f = S('lineheat'); return { q: f.lh_qg, w: f.lh_qw, sg: f.lh_sgg, p: r.p0, t: r.t0, p2: c ? Number(c.p.toFixed(2)) : null, t2: c ? Number(c.tMin.toFixed(2)) : null }; };
        // 6.6 (p3, n1): after a take from another page, a pressure or temperature of a point which that page did not have is still the number of the example
        var lh, got = {}, before = [], know = function (map) { var o = {}; Object.keys(map).forEach(function (id) { o[id] = function (g) { before = _examples(); return (got[id] = g[map[id]]); };      // the marks of before the box, for Undo
        }); o.done = function (n) {
            if (n < 0) { _markExample(before); _runNow(); return; }
            var l = []; DEFAULT_NODES.forEach(function (d, k) { ['P', 'T'].forEach(function (q) { var id = 'hy_dn_' + q + '_' + k, x = _canonNum(id), v = got[id], tol = 0.002 * Math.max(1, Math.abs(d[q + '_dn']));
                if (Math.abs(x - d[q + '_dn']) < tol && !(v != null && isFinite(+v) && Math.abs(+v - x) < tol)) l.push(id); }); });
            _markExample(l); _runNow(); }; return o; };
        var well = { hy_up_P_0: 'whp', hy_up_T_0: 'wht', hy_dn_P_0: 'whp', hy_dn_T_0: 'wht' };
        return {
            take: { sim: know(Object.assign({ wts_hydrate_q: 'gas', wts_hydrate_qw: 'water', wts_hydrate_sg: 'sg' }, well, { hy_dn_P_1: 'p2', hy_dn_T_1: 't2', hy_dn_P_2: 'psep', hy_dn_T_2: 'tarr', hy_dn_P_3: 'pv', hy_dn_T_3: 'tv' })), sheet: know(Object.assign({ wts_hydrate_q: 'gas', wts_hydrate_qw: 'water' }, well, { hy_dn_P_1: 'p2', hy_dn_P_2: 'psep', hy_dn_T_2: 'tsep' })),
                lineheat: { label: 'Line Heat Loss', hint: 'rates, wellhead, after the choke', why: 'No result there yet', get: heat, done: function (n) { lh.done(n); }, map: (lh = know({ wts_hydrate_q: 'q', wts_hydrate_qw: 'w', wts_hydrate_sg: 'sg', hy_up_P_0: 'p', hy_up_T_0: 't', hy_dn_P_0: 'p', hy_dn_T_0: 't', hy_dn_P_1: 'p2', hy_dn_T_1: 't2' })) }, comp: G.WTS_gascompUi ? Object.assign({ hy_src: function () { return 'comp'; } }, G.WTS_gascompUi.MAP.hydrate) : null },
            send: [{ to: 'cheminj', label: 'Chemical Injection', hint: 'rates, gravity, P and T of the points', map: { cj_qg: V('wts_hydrate_q'), cj_qw: V('wts_hydrate_qw'), cj_sg: V('wts_hydrate_sg'), cj_fwhp: V('hy_up_P_0'), cj_fwht: V('hy_up_T_0'), cj_pck: V('hy_dn_P_1'), cj_psep: V('hy_dn_P_2') } }]
        };
    }

    // Pull DOM state for one segment. A blank target is passed as missing (= the outlet temperature); upstream is an
    // input of the first segment only.
    function _readSegment(idx) {
        var seg = DEFAULT_NODES[idx];
        return {
            label:              seg.label,
            P_upstream_psig:    idx === 0 ? _readNum('hy_up_P_0', seg.P_up) : undefined,
            T_upstream_F:       idx === 0 ? _readNum('hy_up_T_0', seg.T_up) : undefined,
            P_downstream_psig:  _readNum('hy_dn_P_'  + idx, seg.P_dn),
            T_downstream_F:     _readNum('hy_dn_T_'  + idx, seg.T_dn),
            T_target_F:         _readNum('hy_tgt_'   + idx, undefined),
            local_inj_cc_min:   _readNum('wts_hydrate_inj_' + idx, 0)
        };
    }

    // 6.8: where the hydrate temperature comes from. null = the gravity curve; else {t(psia), say(psia), a, name}: the composition of the well with its allowance.
    // Without a composition the choice stays, and every point says that there is no temperature: it never goes back to the gravity curve by itself.
    function _curve() {
        if (_readSel('hy_src', 'grav') !== 'comp') return null; var X = G.WTS_gascompUi, g = G.WTS_gascomp ? G.WTS_gascomp.take() : null;
        if (!g || !G.WTS_hydcomp) return { t: function () { return null; }, say: function () { return { why: X ? X.why() : 'No composition for this well yet' }; }, a: 5, name: '', none: true };
        var s = G.WTS_hydcomp.source(g.r.y); return { t: s.t, say: s.say, a: s.a, sour: s.sour, y: g.r.y, name: g.name };
    }
    // System inputs (canonical field units).
    function _readSystem() {
        var safety = _readNum('wts_hydrate_safety', 5);
        return {
            inhibKey: _key(_readSel('wts_hydrate_inhib', 'methanol')),
            qg:       _readNum('wts_hydrate_q',   0),
            qw:       _readNum('wts_hydrate_qw',  0),
            gasSG:    _readNum('wts_hydrate_sg',  0.65),
            safety:   (isFinite(safety) && safety >= 0) ? safety : 5,
            comp:     _curve()
        };
    }

    // Update the WITH-inhibitor box for ONE segment from its rate field.
    // The wt % reached is the exact inverse of the recommendation (vapour
    // loss included) and the status uses the user safety margin, so a field
    // set to the recommended rate reads "no shortfall" and anything below
    // it does not (4.6.2: the status used a fixed 5 °F margin).
    function _refreshSegmentLocal(idx) {
        if (!_hasDoc) return;
        var seg = _readSegment(idx), sy = _readSystem();

        var P_dn_psia = Math.max(seg.P_downstream_psig + 14.696, 14.696);
        var T_hyd     = sy.comp ? sy.comp.t(P_dn_psia) : WTS_hydrate_temp(P_dn_psia, sy.gasSG);
        var T_prot    = seg.T_target_F == null ? seg.T_downstream_F : Math.min(seg.T_downstream_F, seg.T_target_F);

        var b = (_lastRes && _lastRes.basis) || null;
        var ndRes = _lastRes && _lastRes.nodes ? _lastRes.nodes[idx] : null;
        // one end of the segment with the rate that is set: hydrate temperature with it, and what that means for the gas there
        var end = function (P, T_F, Th, Tp) {
            var W_eff = WTS_hydrate_wt_from_rate(seg.local_inj_cc_min, sy.qw, sy.inhibKey,
                { qg_MMscfd: sy.qg, P_psia: P, T_F: T_F, basis: b });
            var x = { T: Th - (W_eff > 0 ? _designDep(W_eff, sy.inhibKey) : 0) };
            x.risk = x.T <= Tp - sy.safety + 0.05 ? 'green' : x.T < Tp ? 'yellow' : 'red';
            return x;
        };
        var E = end(P_dn_psia, seg.T_downstream_F, T_hyd, T_prot), T_hyd_inj = E.T, depressed_risk = E.risk;
        if (ndRes && ndRes.inlet && ndRes.inlet.risk !== 'green') {      // 6.6: the first segment has to be covered at the wellhead too
            var I = end(ndRes.inlet.P_psia, ndRes.inlet.T_F, ndRes.inlet.T_hyd_F, ndRes.inlet.T_F), rank = { green: 0, yellow: 1, red: 2 };
            if (ndRes.at_inlet) T_hyd_inj = I.T;
            if (rank[I.risk] > rank[depressed_risk]) depressed_risk = I.risk;
        }

        var injBox    = _byId('hy_thydInj_' + idx);
        var statusBox = _byId('hy_status_'  + idx);
        if (ndRes && ndRes.hydrate_risk === 'unknown') {
            if (injBox) injBox.textContent = '–';
            if (statusBox) { statusBox.style.background = _riskBg('red'); statusBox.style.color = _riskColor('red'); statusBox.textContent = 'NOT JUDGED: no hydrate temperature'; }
            return 'unknown';
        }
        if (ndRes && ndRes.example) {
            if (injBox) injBox.textContent = '–';
            if (statusBox) { statusBox.style.background = _riskBg('yellow'); statusBox.style.color = _riskColor('yellow'); statusBox.textContent = 'TYPE YOUR VALUES'; }
            return 'example';
        }
        if (injBox)    injBox.textContent = _uT(T_hyd_inj, 1);
        if (statusBox && ndRes && ndRes.no_water && depressed_risk !== 'green') {   // 5.0: no water entered — not "more inhibitor"
            statusBox.style.background = _riskBg('yellow');
            statusBox.style.color      = _riskColor('yellow');
            statusBox.textContent = 'NO WATER ENTERED — enter the free-water or gas rate';
            return 'nowater';
        }
        if (statusBox) {
            statusBox.style.background = _riskBg(depressed_risk);
            statusBox.style.color      = _riskColor(depressed_risk);
            if (depressed_risk === 'green') {
                statusBox.textContent = 'NO INHIBITOR SHORTFALL';
            } else if (depressed_risk === 'yellow') {
                statusBox.textContent = 'MARGINAL — within the ' + _uDT(sy.safety, _metric() ? 1 : 0) + ' margin';
            } else {
                statusBox.textContent = 'MORE INHIBITOR HAS TO BE ADDED';
            }
        }
        return depressed_risk;
    }

    function _wellheadLine(x) { return /^⚠ (Wellhead: |From the composition |H2S is |CO2 is |[^:]+: example value, not taken)/.test(x); }
    function _warnHTML(list) {
        var h = '';
        for (var i = 0; i < list.length; i++) {
            // Plain notes (no verdict glyph): the cards' status boxes carry the verdicts.
            h += '<div>' + _esc(String(list[i]).replace(/^[✗⚠✓]\s*/, '')) + '</div>';
        }
        return h;
    }
    function _esc(s) {
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }

    // Full recompute: read all inputs, run WTS_hydrate_compute, paint.
    //   o.fill false    keep every rate field as it is (a rate is being typed)
    //   o.restore true  after a reload / project open: a restored rate equal to
    //                   the recommendation (or blank / 0) is page-filled
    function _runHydrateUI(o) {
        if (!_hasDoc) return;
        o = o || {};
        var fill = o.fill !== false;
        var sy = _readSystem();
        var inhibKey = sy.inhibKey, qw = sy.qw, safety = sy.safety;
        _mirrorUpstream();

        // Build node list.
        var nodes = [];
        for (var i = 0; i < DEFAULT_NODES.length; i++) {
            nodes.push(_readSegment(i));
        }

        // a point with a number of the example goes through the calculation without a risk, so nothing is worked out from it, and is marked afterwards
        var left = nodes.map(function (n, k) { return _isExample(k); });
        var results = WTS_hydrate_compute({
            gasFlowRate_MMscfd: sy.qg,
            waterRate_bpd:      qw,
            gasSG:              sy.gasSG,
            inhibitor:          inhibKey,
            safetyMargin_F:     safety,
            thyd:               sy.comp ? sy.comp.t : undefined, thydSay: sy.comp ? sy.comp.say : undefined,
            nodes: nodes.map(function (n, k) {
                if (left[k]) return { label: n.label, P_downstream_psig: 0, T_downstream_F: 300 };
                return {
                    label:             n.label,
                    P_upstream_psig:   n.P_upstream_psig,
                    T_upstream_F:      n.T_upstream_F,
                    P_downstream_psig: n.P_downstream_psig,
                    T_downstream_F:    n.T_downstream_F,
                    T_target_F:        n.T_target_F
                };
            })
        });
        var pBefore = null, uP = function (p) { return _fmt(_uval(p, 'pressureG'), _metric() ? 0 : 1).replace(/\.0$/, '') + ' ' + _pl(); };
        nodes.forEach(function (n, k) {
            var nd = results.nodes[k];
            if (left[k]) {
                nd.example = true; nd.hydrate_risk = 'yellow'; nd.P_downstream_psig = n.P_downstream_psig; nd.T_downstream_F = n.T_downstream_F; nd.warnings = [];
                results.warnings.push('⚠ ' + n.label + ': example value, not taken (' + uP(n.P_downstream_psig) + ', ' + _uT(n.T_downstream_F, 0) + '). It is not judged and gets no rate. Type the values of your well.'); return;
            }
            var pin = k ? pBefore : n.P_upstream_psig, pout = n.P_downstream_psig;
            if (pin != null && pin >= 0 && pout > pin + 0.5) results.errors.push(n.label + ': the pressure out (' + uP(pout) + ') is above the pressure before it (' + uP(pin) + '). Check both.');
            pBefore = pout;
        });
        _lastRes = results; results.curve = sy.comp ? 'composition' : 'gravity'; results.allowance_F = sy.comp && !sy.comp.none ? sy.comp.a : 0;
        _curveWords(results, sy, left);
        G.WTS_state = G.WTS_state || {};
        G.WTS_state.hydrate = results;

        var mTxt = _uDT(safety, _metric() ? 1 : 0);
        for (var c = 0; c < results.nodes.length; c++) {
            var nd = results.nodes[c];
            var thydEl  = _byId('hy_thyd_'  + c);
            var badgeEl = _byId('hy_riskBadge_' + c);
            var injEl   = _byId('wts_hydrate_inj_' + c);
            var warnEl  = _byId('hy_warn_' + c);

            if (thydEl)  thydEl.textContent = nd.hydrate_risk === 'unknown' ? 'no hydrate T' : _uT(nd.T_hyd_no_inhibitor_F, 1);
            if (badgeEl) {
                badgeEl.style.background = _riskBg(nd.hydrate_risk);
                badgeEl.style.color      = _riskColor(nd.hydrate_risk);
                if (nd.hydrate_risk === 'unknown') badgeEl.textContent = 'NOT JUDGED: no hydrate temperature';
                else if (nd.example) { badgeEl.textContent = 'EXAMPLE VALUE, NOT TAKEN'; if (thydEl) thydEl.textContent = '–'; }
                else if (nd.hydrate_risk === 'green') {
                    badgeEl.textContent = 'NO HYDRATE RISK (T_op > T_hyd + ' + mTxt.replace(' ', '') + ')';
                } else if (nd.inlet && nd.inlet.risk === nd.hydrate_risk && (nd.at_inlet || nd.T_downstream_F > nd.T_hyd_no_inhibitor_F + safety)) {      // 6.6: the gas at the wellhead decides
                    badgeEl.textContent = (nd.hydrate_risk === 'yellow' ? 'MARGINAL' : 'HYDRATE RISK') + ' at the wellhead, ' + _uT(nd.inlet.T_F, 1);
                } else if (nd.by_target) {   // the typed target decides, not the temperature the segment runs at
                    badgeEl.textContent = (nd.hydrate_risk === 'yellow' ? 'MARGINAL' : 'HYDRATE RISK') + ' at the target ' + _uT(nd.T_target_F, 1)
                        + ' (outlet ' + _uT(nd.T_downstream_F, 1) + ')';
                } else if (nd.hydrate_risk === 'yellow') {
                    badgeEl.textContent = 'MARGINAL — within ' + mTxt + ' of hydrate locus';
                } else {
                    badgeEl.textContent = 'HYDRATE RISK — T_op below T_hyd';
                }
            }
            if (injEl) {
                var recTxt = nd.injection_rate_cc_min.toFixed(1);
                var cur = parseFloat(injEl.value);
                var blank = !isFinite(cur) || cur <= 0;
                if (o.restore) {
                    _autoFill[c] = blank || Math.abs(cur - nd.injection_rate_cc_min) <= 0.05 + 1e-6 * nd.injection_rate_cc_min;
                }
                if (fill && (blank || _autoFill[c])) {
                    injEl.value = recTxt;
                    _autoFill[c] = true;
                }
            }
            if (warnEl) warnEl.innerHTML = _warnHTML(nd.warnings);
            _refreshSegmentLocal(c);
        }

        // Paint the summary card.
        var sumEl = _byId('wts_hydrate_summary');
        if (sumEl) {
            var totalCcMin = 0, maxRec = 0, maxLbl = '';
            var rows = '';
            for (var k = 0; k < results.nodes.length; k++) {
                var rn2 = results.nodes[k];
                var local = _readNum('wts_hydrate_inj_' + k, 0);
                totalCcMin += local;
                if (!rn2.no_rate && rn2.injection_rate_cc_min > maxRec) { maxRec = rn2.injection_rate_cc_min; maxLbl = rn2.label; }
                rows += ''
                    + '<tr>'
                    +   '<td style="font-weight:600">' + rn2.label + '</td>'
                    +   '<td>' + (rn2.example || rn2.hydrate_risk === 'unknown' ? '–' : _fmt(_uval(rn2.T_hyd_no_inhibitor_F, 'temperature'), 1)) + '</td>'
                    +   '<td>' + _fmt(_uval(rn2.T_downstream_F, 'temperature'), 1)
                    +       (rn2.by_target ? ', target ' + _fmt(_uval(rn2.T_target_F, 'temperature'), 1)
                             : rn2.at_inlet ? ', wellhead ' + _fmt(_uval(rn2.inlet.T_F, 'temperature'), 1)
                             : rn2.target_unused ? ' ⚠ target ' + _fmt(_uval(rn2.T_target_F, 'temperature'), 1) + ' not used' : '') + '</td>'
                    +   '<td>' + _fmt(_uval(rn2.depression_required_F, 'tempDelta'), 1) + '</td>'
                    +   '<td>' + _fmt(rn2.wt_pct_needed, 1)         + '</td>'
                    +   '<td>' + (rn2.no_rate ? 'no rate' : _fmt(rn2.injection_rate_cc_min, 1)) + '</td>'
                    +   '<td>' + _fmt(local, 1)                     + '</td>'
                    +   '<td style="color:' + _riskColor(rn2.hydrate_risk) + ';font-weight:600">' + (rn2.example ? 'EXAMPLE VALUE, NOT TAKEN' : rn2.hydrate_risk === 'unknown' ? 'NOT JUDGED' : rn2.hydrate_risk.toUpperCase()) + '</td>'
                    + '</tr>';
            }
            var rb = results.basis;
            var lossTxt = rb
                ? _fmt(rb.leanPct, 0) + ' wt % solution; free water at SG ' + _fmt(rb.sgw, 2) + (rb.cond === 'buk' && rb.pIn_psia != null ? ' plus water condensed from the inflow' : '')
                  + (inhibKey === 'methanol' ? ', methanol lost to the gas at ' + _fmt(_uval(sy.qg, 'gasRate'), _metric() ? 1 : 2) + ' ' + (_metric() ? '10³ Sm³/d' : 'MMscf/d')
                                             : ', ' + _fmt(rb.glyLossPct, 0) + '% glycol loss') + ': the Chemical Injection engine and defaults'
                : (inhibKey === 'methanol' ? 'incl. 30% vapour-phase allowance' : 'incl. ' + _fmt((INHIB[inhibKey].vapAllow - 1) * 100, 0) + '% loss allowance');
            var allWarn = allWarnOf(results, sy, mTxt);
            var tableHTML = ''
                + '<div style="overflow-x:auto;max-width:100%"><table class="dtable" style="font-size:11px">'
                +   '<tr><th>Segment</th><th>T<sub>hyd</sub> (' + _tl() + ')</th><th>T<sub>op</sub> (' + _tl() + ')</th>'
                +       '<th>&Delta;T req (' + _tl() + ')</th><th>wt% needed</th>'
                +       '<th>Recommended (cc/min)</th><th>Currently set (cc/min)</th><th>Risk</th></tr>'
                +   rows
                + '</table></div>'
                + '<div style="margin-top:10px;padding:8px;border-radius:6px;background:rgba(56,139,253,0.08);font-size:12px">'
                +   '<b>Total currently set:</b> ' + _fmt(totalCcMin, 1) + ' cc/min '
                +   '(' + INHIB[inhibKey].label + ', ' + lossTxt + ')'
                // 5.0 (safety-improve-hydrate-single-point-summary): the largest single recommendation next to the sum
                +   (maxRec > 0 ? '<br><b>Largest single recommendation:</b> ' + _fmt(maxRec, 1) + ' cc/min at ' + _esc(maxLbl) + ' (one upstream injection point at this rate generally protects the system downstream)' : '')
                + '</div>'
                + ((results.errors && results.errors.length) ? '<div style="margin-top:6px;font-size:12px;color:var(--red)">' + results.errors.map(function (e) { return '<div>✗ ' + _esc(e) + '</div>'; }).join('') + '</div>' : '')
                + allWarn.filter(_wellheadLine).map(function (x) { return '<div style="margin-top:6px;font-size:12px;color:var(--yellow)">' + _esc(x) + '</div>'; }).join('')      // 6.6: with its sign, so that the report has it as a warning
                + (allWarn.length ? '<div style="margin-top:6px;font-size:11px;color:var(--yellow)">' + _warnHTML(allWarn.filter(function (x) { return !_wellheadLine(x); })) + '</div>' : '')
                + '<div style="margin-top:6px;font-size:11px;opacity:0.75">'
                +   'Recommended rates target a ' + mTxt + ' safety margin below the hydrate locus at the colder of T_op and the target. '
                +   (inhibKey === 'deg' || inhibKey === 'teg'
                        ? 'wt% needed: Hammerschmidt (no Nielsen–Bucklin constants for ' + inhibKey.toUpperCase() + '). '
                        : 'wt% needed: the larger of Hammerschmidt and Nielsen–Bucklin, as on Chemical Injection. ')
                +   'Inject upstream of the coldest point in each pipework segment. '
                +   'For multi-stage cooling (choke + JT separator), the largest single recommendation generally '
                +   'protects the entire downstream system.'
                + '</div>';
            if (results.curveSay) tableHTML += '<div style="margin-top:6px;font-size:11px"><b>Notes</b> ' + _esc(results.curveSay) + '</div>';      // 6.8: in the report as well
            sumEl.innerHTML = tableHTML;
        }
        _rows(results, allWarnOf(results, sy, mTxt)); _drawCurves(results, sy, left);
    }
    // 6.8: the words about the curve. Composition: what was added; gravity: the stored analysis is warmer, or H2S / CO2 was typed elsewhere and there is no analysis
    function _curveWords(r, sy, left) {
        var X = G.WTS_gascompUi; r.curveSay = '';
        if (sy.comp && !sy.comp.none) r.curveSay = 'Hydrate T from the composition' + (sy.comp.name ? ' (' + sy.comp.name + ')' : '') + ': average error ' + _uDT(sy.comp.sour ? 2 : 1, _metric() ? 1 : 0) + ', ' + _uDT(sy.comp.a, _metric() ? 1 : 0) + ' added. Fresh water: salt makes it colder (safe side).';
        if (sy.comp || !X) return; var P = [], g = []; r.nodes.forEach(function (n, k) { if (left[k]) return; P.push(n.P_downstream_psia); g.push(WTS_hydrate_temp(n.P_downstream_psia, sy.gasSG)); if (n.inlet) { P.push(n.inlet.P_psia); g.push(n.inlet.T_hyd_F); } });
        var w = X.warmer(P, sy.gasSG, g), t = w ? w.text + ' Choose Hydrate curve: Composition.' : X.sourLine(); if (t) r.warnings.unshift(t);
    }
    // Both curves, the one with the inhibitor that is set, and the points of the spread
    function _drawCurves(r, sy, left) {
        var cv = _byId('hy_chart'), box = _byId('hy_curves'), H = G.WTS_hydcomp, C = G.WTS_gascomp, g = C ? C.take() : null, y = g && !H.range(g.r.y).errors.length ? g.r.y : null; if (!cv || !box) return; var o = _byId('hy_src').options[1], none = !C.get(); o.disabled = none; o.textContent = none ? 'Composition (none for this well)' : 'Composition';
        var X = function (t) { return _uval(t, 'temperature'); }, Y = function (p) { return _uval(p - 14.696, 'pressureG'); }, pts = [], top = 0, by = sy.comp ? 'comp' : 'grav', i, p;
        if (r.nodes[0] && !left[0]) { var u = _readNum('hy_up_P_0', NaN), ut = _readNum('hy_up_T_0', NaN); if (isFinite(u) && isFinite(ut)) pts.push({ n: 'Wellhead', p: u, t: ut }); }
        r.nodes.forEach(function (n, k) { if (!k) return; pts.push({ n: ['', 'After the choke', 'Separator', 'After the back-pressure valve'][k], s: ['', 'Choke', 'Separator', 'BPV'][k], p: left[k] ? n.P_downstream_psig : n.P_downstream_psia - 14.696, t: n.T_downstream_F, ex: !!left[k] }); });
        pts.forEach(function (q) { top = Math.max(top, q.p); }); top = Math.max(1000, 1.15 * top) + 14.696; var top10 = Math.min(top, H.P_MAX), sg = Math.max(0.55, Math.min(1, sy.gasSG)), gr = [], co = y ? H.curve({ y: y, pMax: top10, n: 40 }) : [];
        for (i = 0; i <= 60; i++) { p = 20 * Math.pow(top / 20, i / 60); var t = WTS_hydrate_temp(p, sg); if (t >= 32) gr.push({ p: p, t: t }); }
        var D = [], line = function (l, c, a, on) { if (a.length) D.push({ label: l, color: c, data: a.map(function (q) { return { x: X(q.t_F != null ? q.t_F : q.t), y: Y(q.p) }; }), points: false, dash: on ? undefined : [6, 4], width: 2 }); };
        line('Gas gravity', '#58a6ff', gr, by === 'grav'); if (y) line('Composition (+' + _uDT(H.allowance(y), _metric() ? 1 : 0) + ' used for the rate)', '#f0883e', co, by === 'comp');
        // the governing point: the strength its water reaches with the rate that is set moves the chosen curve
        var gv = null; r.nodes.forEach(function (n, k) { if (left[k] || n.hydrate_risk === 'unknown') return; if (!gv || (n.no_rate ? Infinity : n.injection_rate_cc_min) > (gv.n.no_rate ? Infinity : gv.n.injection_rate_cc_min)) gv = { n: n, k: k }; });
        if (gv) { var W = WTS_hydrate_wt_from_rate(_readNum('wts_hydrate_inj_' + gv.k, 0), sy.qw, sy.inhibKey, { qg_MMscfd: sy.qg, P_psia: gv.n.at_inlet ? gv.n.inlet.P_psia : gv.n.P_downstream_psia, T_F: gv.n.at_inlet ? gv.n.inlet.T_F : gv.n.T_downstream_F, basis: r.basis }), d = W > 0 ? _designDep(W, sy.inhibKey) : 0; if (d > 0.05) D.push({ label: 'With ' + _fmt(W, 0) + ' wt % inhibitor', color: '#3fb950', data: (by === 'comp' ? co : gr).map(function (q) { return { x: X((q.t_F != null ? q.t_F : q.t) - d), y: Y(q.p) }; }), points: false, dash: [3, 3], width: 2 }); }
        D.push({ label: 'Points of the spread', color: '#e6edf3', data: pts.map(function (q) { return { x: X(q.t), y: _uval(q.p, 'pressureG') }; }), points: true, width: 0.8 });
        var go = function (c) {
            if (typeof drawLineChart !== 'function') return; drawLineChart(c, D, { xLabel: 'Temperature (' + _tl() + ')', yLabel: 'Pressure (' + _pl() + ')', yMin: 0, xDec: 0, yDec: 0 }); var a = c.__wtsAxes, x = c.getContext('2d'); if (!a || !x) return;
            x.font = '11px sans-serif'; var done = []; pts.forEach(function (q) { var px = a.toX(X(q.t)), py = a.toY(_uval(q.p, 'pressureG')); if (q.ex) { x.fillStyle = '#0d1117'; x.strokeStyle = '#e6edf3'; x.lineWidth = 1.5; x.beginPath(); x.arc(px, py, 3.5, 0, Math.PI * 2); x.fill(); x.stroke(); }
                var nm = c.width < 480 && q.s ? q.s : q.n, w = (x.measureText(nm) || {}).width || 80, left1 = px + 8 + w > c.width - 16, ty = py - 7; while (done.some(function (z) { return Math.abs(z.y - ty) < 13 && Math.abs(z.x - px) < 150; })) ty -= 13; if (ty < a.top + 9) ty = py + 15; done.push({ x: px, y: ty }); x.textAlign = left1 ? 'right' : 'left'; x.fillStyle = '#e6edf3'; x.fillText(nm, left1 ? px - 8 : px + 8, ty); });
        }; try { if (KIT && G.WTS_pageKit.chart) G.WTS_pageKit.chart(cv, go); else go(cv); } catch (e) { _err('hydrate chart', e); }
        var P12 = [100, 200, 300, 500, 750, 1000, 1500, 2000, 3000, 5000, 7500, 10000], rows = P12.map(function (q) { var a = WTS_hydrate_temp(q, sg), h = y ? H.thyd({ y: y, p_psia: q }) : null; return '<tr><td>' + _fmt(_uval(q, 'pressureA'), 0) + '</td><td>' + _fmt(X(a), 1) + '</td>' + (y ? '<td>' + (h.t_F == null ? 'ice' : _fmt(X(h.t_F), 1)) + '</td><td>' + (h.str || '–') + '</td><td>' + (h.t_F == null ? '–' : (h.t_F >= a ? '+' : '') + _fmt(_uval(h.t_F - a, 'tempDelta'), 1)) + '</td>' : '') + '</tr>'; }).join('');
        var html = '<table class="dtable" data-no-stack><tr><th>Pressure (' + (_metric() ? 'kPa(a)' : 'psia') + ')</th><th>Gas gravity (' + _tl() + ')</th>' + (y ? '<th>Composition (' + _tl() + ')</th><th>Structure</th><th>Difference (' + _tl() + ')</th>' : '') + '</tr>' + rows + '</table>'; if (box.__h !== html) { box.__h = html; box.innerHTML = html; }
    }
    // what the summary says besides the notes of the segments: the sentences of the calculation and the margin that Chemical Injection uses
    function allWarnOf(r, sy, mTxt) {
        var a = r.warnings.slice();
        // 4.8: below the Chemical Injection margin with the correlation hydrate temperature.
        if (r.basis && !sy.comp && sy.safety < _cjMarginF() - 1e-9) a.push('⚠ The ' + mTxt + ' margin is below the ' + _cjMarginCjTxt() + ' that Chemical Injection uses with the correlation hydrate temperature: '
            + 'rates here are lower than on that page for the same node. Use ' + _cjMarginCjTxt() + ' unless the hydrate temperature is measured.');
        return a;
    }

    // ───────────────────────────────────────────────────────────────
    // Publish API on window
    // ───────────────────────────────────────────────────────────────
    G.WTS_hydrate_temp              = WTS_hydrate_temp;
    G.WTS_hammerschmidt_depression  = WTS_hammerschmidt_depression;
    G.WTS_hammerschmidt_invert      = WTS_hammerschmidt_invert;
    G.WTS_hydrate_injection_rate    = WTS_hydrate_injection_rate;
    G.WTS_hydrate_compute           = WTS_hydrate_compute;
    G.WTS_hydrate_wt_from_rate      = WTS_hydrate_wt_from_rate;
    G.renderHydrateManagement       = renderHydrateManagement;
    // 5.0 (docs/V5-PLAN.md §4.5, O12): methods register entries (queue pattern, drained when the register is read). The hydrate methods
    // stay provisional until a worked example's outputs are pinned; they name both files — these kernels and the Chemical Injection
    // engine (49-calc-cheminj.js, register only) that the page's design rate uses since 4.8.
    (function () {
        G.WTS_methods = G.WTS_methods || { queue: [] };
        var reg = G.WTS_methods.register || function (e) { G.WTS_methods.queue.push(e); };
        reg({ key: 'hydrate.temp.towlermokhatab', module: 'hydrate', title: 'Hydrate temperature: Towler & Mokhatab gas-gravity fit', status: 'provisional', kind: 'method',
            source: 'Towler & Mokhatab (2005), quick hydrate-temperature prediction fitted to the Katz gas-gravity chart', test: null, usedBy: ['hydrate', 'cheminj', 'wellperf'], isDefault: true,
            note: '25-hydrate.js WTS_hydrate_temp: SG clamped to 0.55–1.0 silently; the fit states no pressure range — the Hydrate page warns above ' + HYD_P_RANGE_PSIA + ' psia (ASSUMED screening limit); sweet gas only' });
        reg({ key: 'hydrate.inhib.hammerschmidt', module: 'hydrate', title: 'Inhibitor depression: Hammerschmidt', status: 'provisional', kind: 'method',
            source: 'Hammerschmidt (1934) depression formula with per-inhibitor constants', test: null, usedBy: ['hydrate', 'cheminj'], isDefault: true,
            note: 'kernels 25-hydrate.js (WTS_hammerschmidt_depression / _invert); design rule 49-calc-cheminj.js WTS_cheminj.requiredWt(key, dT, auto|ham|nb) — page methods default | v462 | legacy' });
        reg({ key: 'hydrate.inhib.nielsenbucklin', module: 'hydrate', title: 'Inhibitor depression: Nielsen-Bucklin (MeOH / MEG, the larger of the two rules)', status: 'provisional', kind: 'method',
            source: 'Nielsen & Bucklin (1983) logarithmic depression for methanol and glycols', test: null, usedBy: ['hydrate', 'cheminj'], isDefault: true,
            note: 'engine 49-calc-cheminj.js (WTS_cheminj.nodeDose / nodeWater / requiredWt / depression; unowned in 5.0, register only); the Hydrate page reads it through 25-hydrate.js' });
        reg({ key: 'hydrate.meoh.loss', module: 'hydrate', title: 'Methanol vapour-phase loss from the gas rate (K-value express)', status: 'provisional', kind: 'method',
            source: 'gas-processing K-value express for methanol loss (no worked example pinned)', test: null, usedBy: ['hydrate', 'cheminj'], isDefault: true,
            note: '49-calc-cheminj.js WTS_cheminj.methanolLoss / waterContent, used by 25-hydrate.js at each node' });
    })();
    // Host page-restore hook (PAGE_HOOKS.hydrate.after, canonical context): one
    // recompute from the restored inputs after a reload / project open (4.6.2).
    // Pages saved up to 6.1.1 hold a target for every segment, because the field opened filled with the outlet temperature.
    // A stored target equal to the stored outlet temperature of its row is opened as empty (= follows the outlet), unless it
    // carries the mark of a typed one: that is a wish to protect down to this temperature and stays when the outlet changes.
    // Any other stored target stays as typed.
    function _typedTargets() { var e = _byId('hy_tgt_typed'); return e ? String(e.value).split(' ').filter(function (x) { return /^\d$/.test(x); }) : []; }
    function _markTarget(i, on) {
        var e = _byId('hy_tgt_typed'), a = _typedTargets().filter(function (x) { return x !== String(i); });
        if (e) e.value = (on ? a.concat(String(i)) : a).sort().join(' ');
    }
    // The fields of the points that still hold the number of the example after a take from another page: such a point is not judged and gets no rate
    function _examples() { var e = _byId('hy_example'); return e ? String(e.value).split(' ').filter(function (x) { return /^hy_dn_[PT]_\d$/.test(x); }) : []; }
    function _markExample(l) { var e = _byId('hy_example'); if (e) e.value = l.join(' '); }
    function _isExample(k) { return _examples().some(function (x) { return x.slice(-1) === String(k); }); }
    function _runNow() { var U = G.WTS_units; if (U && U.runCanonical) U.runCanonical(function () { _runHydrateUI(); }); else _runHydrateUI(); }
    function _canonNum(id) { var v = NaN, U = G.WTS_units; (U && U.runCanonical ? U.runCanonical : function (g) { g(); })(function () { v = _readNum(id, NaN); }); return v; }
    function _openOldTargets() {
        var typed = _typedTargets();
        for (var i = 0; i < DEFAULT_NODES.length; i++) {
            var t = _byId('hy_tgt_' + i), T = _readNum('hy_tgt_' + i, NaN), O = _readNum('hy_dn_T_' + i, NaN);
            if (!t || !isFinite(T) || typed.indexOf(String(i)) !== -1) continue;
            if (isFinite(O) && Math.abs(T - O) <= 1e-6 * Math.max(1, Math.abs(O))) t.value = '';
            else _markTarget(i, true);
        }
    }
    G.WTS_pageRecalc = G.WTS_pageRecalc || {};
    G.WTS_pageRecalc.hydrate = function () { if (_byId('wts_hydrate_root')) { _openOldTargets(); _runHydrateUI({ restore: true }); } };

    // Unit flip / standard-conditions change: repaint the node cards and the
    // summary in the active system (canonical context → inputs read °F / psig).
    if (_hasDoc && typeof document.addEventListener === 'function') {
        // 6.8: another analysis: worked out again on the open page; a kept result that used the composition is marked as old
        document.addEventListener('wts:gascomp-changed', function () {
            if (_byId('wts_hydrate_run') && _byId('hy_src')) { _runNow(); if (G.WTS_snapshotNow && _readSel('hy_src', 'grav') === 'comp') G.WTS_snapshotNow(); return; }
            if (G.WTS_pageKit && G.WTS_pageKit.saved('hydrate').hy_src === 'comp' && G.WTS_shell && G.WTS_shell.markStale) G.WTS_shell.markStale(['hydrate'], 'gas composition');
        });
        document.addEventListener('wts:unit-system-changed', function () {
            var cjm = _byId('wts_hydrate_cjmargin');
            if (cjm) cjm.textContent = _cjMarginTxt();
            var cjm2 = _byId('wts_hydrate_cjmargin2');
            if (cjm2) cjm2.textContent = _cjMarginCjTxt();
            if (!_byId('wts_hydrate_summary') || !_byId('wts_hydrate_run')) return;
            var U = G.WTS_units;
            if (U && U.runCanonical) U.runCanonical(function () { _runHydrateUI(); }); else _runHydrateUI();
        });
    }


    // === SELF-TEST ===
    (function () {
        var checks = [];
        function check(name, ok, info) {
            checks.push({ name: name, ok: !!ok, info: info || null });
        }

        // ── Hammerschmidt direct: 25 wt% MeOH ⇒ ~24 °F depression ───
        var dT_meoh_25 = WTS_hammerschmidt_depression(25, 'methanol');
        check('MeOH 25 wt% gives 22-30 °F depression',
            dT_meoh_25 > 22 && dT_meoh_25 < 30,
            'dT=' + dT_meoh_25.toFixed(2));

        // ── Hammerschmidt at 20, 30, 50 wt% (informational) ─────────
        var dT20 = WTS_hammerschmidt_depression(20, 'methanol');
        var dT30 = WTS_hammerschmidt_depression(30, 'methanol');
        var dT50 = WTS_hammerschmidt_depression(50, 'methanol');
        check('MeOH depression monotonic (20<25<30<50)',
            dT20 < dT_meoh_25 && dT_meoh_25 < dT30 && dT30 < dT50,
            'dT20=' + dT20.toFixed(1) + ', dT30=' + dT30.toFixed(1) + ', dT50=' + dT50.toFixed(1));
        check('MeOH 50 wt% gives > 60 °F depression', dT50 > 60, 'dT50=' + dT50.toFixed(2));

        // ── Inverse: requesting 25 °F with MeOH should ask ~25 wt% ──
        var w = WTS_hammerschmidt_invert(25, 'methanol');
        check('invert MeOH 25 °F ≈ 22-28 wt%',
            w > 22 && w < 28,
            'W=' + w.toFixed(2));

        // ── Round-trip: invert(direct(W)) ≈ W ───────────────────────
        var rt = WTS_hammerschmidt_invert(WTS_hammerschmidt_depression(20, 'methanol'), 'methanol');
        check('invert round-trip on 20 wt% MeOH',
            Math.abs(rt - 20) < 0.5,
            'rt=' + rt.toFixed(3));

        // ── T_hyd at 1000 psia, SG=0.65 in 50-75 °F window ──────────
        var Th = WTS_hydrate_temp(1000, 0.65);
        check('T_hyd at 1000 psia is 50-80 °F',
            Th > 50 && Th < 80,
            'Th=' + Th.toFixed(2));

        // ── T_hyd monotonic in P ────────────────────────────────────
        check('T_hyd(2000) > T_hyd(500)',
            WTS_hydrate_temp(2000, 0.65) > WTS_hydrate_temp(500, 0.65),
            'd=' + (WTS_hydrate_temp(2000, 0.65) - WTS_hydrate_temp(500, 0.65)).toFixed(2));

        // ── T_hyd higher for richer (heavier) gas at same P ─────────
        var Th07 = WTS_hydrate_temp(1000, 0.70);
        var Th06 = WTS_hydrate_temp(1000, 0.60);
        check('Heavier gas (SG=0.7) higher T_hyd than SG=0.6 at 1000 psia (Katz chart)',
            Th07 > Th06,
            'Th07=' + Th07.toFixed(2) + ', Th06=' + Th06.toFixed(2));

        // ── 4-node compute returns array of right length ───────────
        var r = WTS_hydrate_compute({
            gasFlowRate_MMscfd: 25, waterRate_bpd: 400, gasSG: 0.78,
            inhibitor: 'methanol',
            nodes: [
                { label: 'WH→Choke', P_upstream_psig: 2000, T_upstream_F: 105,
                  P_downstream_psig: 885, T_downstream_F: 41 },
                { label: 'Sep BPV',       P_upstream_psig: 197,  T_upstream_F: -13,
                  P_downstream_psig: 31,  T_downstream_F: -30 }
            ]
        });
        check('compute returns nodes array of length 2',
            Array.isArray(r.nodes) && r.nodes.length === 2);

        // ── Sep BPV at -13 °F is high risk ─────────────────────────
        check('Sep BPV at very cold T flagged red',
            r.nodes[1].hydrate_risk === 'red',
            'risk=' + r.nodes[1].hydrate_risk + ', T_hyd=' + r.nodes[1].T_hyd_no_inhibitor_F.toFixed(2));

        // ── Injection rate > 0 for the red-risk node ───────────────
        check('Sep BPV recommends positive injection',
            r.nodes[1].injection_rate_cc_min > 0,
            'cc/min=' + r.nodes[1].injection_rate_cc_min.toFixed(2));

        // ── WTS_hydrate_injection_rate returns expected shape ───────
        var inj = WTS_hydrate_injection_rate(30, 400, 'methanol');
        check('injection_rate has wt_pct_needed > 0', inj.wt_pct_needed > 0);
        check('injection_rate has positive total_cc_min', inj.total_cc_min > 0);
        check('MeOH allowance factor = 1.30', Math.abs(inj.allowance_factor - 1.30) < 1e-6);

        // ── Zero water rate ⇒ zero injection ───────────────────────
        var injZero = WTS_hydrate_injection_rate(30, 0, 'methanol');
        check('zero water rate gives zero injection', injZero.total_cc_min === 0);

        // ── Zero depression ⇒ zero injection ───────────────────────
        var injNoDt = WTS_hydrate_injection_rate(0, 400, 'methanol');
        check('zero depression gives zero injection', injNoDt.total_cc_min === 0);

        // ── MEG depression order: K_MEG > K_MeOH so at same wt%
        //    MEG should give LESS depression per wt% (because M is
        //    bigger). Verify ordering.
        var dM_meoh = WTS_hammerschmidt_depression(20, 'methanol');
        var dM_meg  = WTS_hammerschmidt_depression(20, 'meg');
        check('at 20 wt%, MeOH depression > MEG depression (lower MW)',
            dM_meoh > dM_meg,
            'MeOH=' + dM_meoh.toFixed(1) + ', MEG=' + dM_meg.toFixed(1));

        // ── Public API surface ─────────────────────────────────────
        check('window.WTS_hydrate_temp is fn',                typeof G.WTS_hydrate_temp === 'function');
        check('window.WTS_hammerschmidt_depression is fn',    typeof G.WTS_hammerschmidt_depression === 'function');
        check('window.WTS_hammerschmidt_invert is fn',        typeof G.WTS_hammerschmidt_invert === 'function');
        check('window.WTS_hydrate_injection_rate is fn',      typeof G.WTS_hydrate_injection_rate === 'function');
        check('window.WTS_hydrate_compute is fn',             typeof G.WTS_hydrate_compute === 'function');
        check('window.renderHydrateManagement is fn',         typeof G.renderHydrateManagement === 'function');

        // ── Defensive: bad inputs ──────────────────────────────────
        check('WTS_hydrate_temp(NaN, NaN) returns finite number',
            isFinite(WTS_hydrate_temp(NaN, NaN)));
        check('WTS_hammerschmidt_invert(NaN) returns 0',
            WTS_hammerschmidt_invert(NaN, 'methanol') === 0);
        check('WTS_hydrate_compute({}) returns nodes []',
            Array.isArray(WTS_hydrate_compute({}).nodes) && WTS_hydrate_compute({}).nodes.length === 0);

        var fails = checks.filter(function (c) { return !c.ok; });
        if (fails.length) {
            _err('Hydrate self-test FAILED:', fails.map(function (f) {
                return f.name + (f.info ? ' [' + f.info + ']' : '');
            }));
        } else {
            _log('✓ Hydrate self-test passed (' + checks.length + ' checks).');
        }
    })();

})();
