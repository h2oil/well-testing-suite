// ════════════════════════════════════════════════════════════════════
// WTS — Layer 27 — Pipe Remaining Service Life (Sand-Erosion)
//
// PURPOSE
//   Sand-erosion screening calculator (DNV-RP-O501 / Salama 2000) for the H2Oil Well
//   Testing Suite. For each pipe segment between the wellhead and the
//   flare tip the layer estimates:
//
//     1. Erosion rate              (mils/year)
//     2. Remaining Service Life    (days, measured WT -> minimum-spec WT, or the
//                                   wall a typed Design P needs when that is thicker, 6.6)
//     3. Time-to-failure           (days, measured WT -> failure WT)
//     4. Maximum allowable working pressure (ASME B31.3 Eq. 3a, measured WT)
//        and whether the segment flows above it or above its own Design P (6.6)
//
//   Flexible hoses are tagged "NOT APPLICABLE" because their wall
//   architecture does not erode in the same way as rigid line pipe.
//
// PUBLIC API (all on window.*)
//
//   renderPipeLife(body)
//        — paints the calculator into the supplied container.
//
//   WTS_sandErosion_compute(input)
//        — sand erosion rate (mm/y and mpy): DNV-RP-O501 pipe bend (default),
//          DNV-RP-O501 straight pipe, Salama (2000) elbow, or the legacy
//          calibrated fit. See "SAND-EROSION MODELS" below.
//   WTS_erosion_rate_legacy(W_sand_lbMMscf, v_fps, D_in, c)
//        — the v1.8 calibrated fit in mils/year (WTS_erosion_rate_salama is
//          a deprecated alias with the same numbers).
//
//   WTS_pipelife_segment(input)
//        — single-segment compute:
//            input  = { material, schedule_in, nps_in, erosion_model,
//                       gas_rate_MMscfd | sand_lb_d, rho_m_lbft3, mu_m_cp,
//                       particle_um, bend_RD, GF,
//                       measured_WT_in, min_spec_WT_in, failure_WT_in,
//                       design_pressure_psig, design_temp_F, flowing_pressure_psig,
//                       sand_rate_lbMMscf, c_constant,
//                       mixture_velocity_fps }
//            output = { erosion_rate_mils_yr,
//                       remaining_service_life_days,
//                       time_to_failure_at_current_days,
//                       max_allowable_pressure_psig,
//                       warnings, messages [{st, text}], ok_to_operate }
//
//   WTS_pipelife_compute(inputs)
//        — full system compute, returns { segments, overall_min_life_days,
//          limiting_segment, sand_rate_lbMMscf, c_constant }.
//
//   WTS_PIPELIFE_MATERIALS, WTS_PIPELIFE_SCHEDULES
//        — read-only reference data (materials + ASME B36.10M wall table).
//
// IMPORTANT NOTES (also surfaced in UI)
//   * Estimations assume Cushion Tees and/or Machined Block Elbows are
//     used and all valves are Full Port. Regular long/short-radius
//     elbows concentrate sand to the outer radius; reduced-port valves
//     accelerate local velocity.
//   * Residual sand fines are assumed to drop out in the separator, so
//     downstream of the separator changes to sand poundage / filter
//     efficiency have no effect unless the separator is bypassed.
//
// CONVENTIONS
//   - Single outer IIFE, 'use strict'.
//   - Pure vanilla JS, no external deps.
//   - Defensive: every input is sanity-clamped before arithmetic.
//   - Field units throughout (psig, °F, ft/s, inches, lbs/MMscf, days).
// ════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    var _hasWin = (typeof window !== 'undefined');
    var G       = _hasWin ? window : (typeof globalThis !== 'undefined' ? globalThis : {});

    // ───────────────────────────────────────────────────────────────
    // Tiny env helpers
    // ───────────────────────────────────────────────────────────────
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
    function _num(v, dflt) {
        var n = (typeof v === 'number') ? v : parseFloat(v);
        if (!isFinite(n)) return (dflt === undefined ? 0 : dflt);
        return n;
    }
    function _fmt(n, p) {
        if (!isFinite(n)) return '—';
        var d = (p === undefined) ? 2 : p;
        if (Math.abs(n) >= 10000) return n.toFixed(0);
        if (Math.abs(n) >= 100)   return n.toFixed(Math.min(d, 1));
        return n.toFixed(d);
    }
    // Display in the active unit system (22-units.js); calcs stay imperial.
    function _metric() {
        var U = G.WTS_units;
        return !!(U && U.getSystem && U.getSystem() === 'metric' && U.format);
    }
    function _uval(v, cat) { return _metric() ? G.WTS_units.format(v, cat).value : v; }
    function _ulab(cat, impLabel) { return _metric() ? G.WTS_units.format(0, cat).label : impLabel; }
    function _u(v, cat, dp, impLabel, dpMet) {
        if (!isFinite(v)) return '—';
        return _fmt(_uval(v, cat), _metric() && dpMet != null ? dpMet : dp) + ' ' + _ulab(cat, impLabel);
    }
    // A limit in a message is rounded to the safe side: the number said, typed in, cures the fault (up: a lower limit, else an upper one).
    function _lim(v, cat, dp, impLabel, dpMet, up) {
        var d = _metric() && dpMet != null ? dpMet : dp, f = Math.pow(10, d), x = _uval(v, cat) * f;
        return ((up ? Math.ceil(x - 1e-6) : Math.floor(x + 1e-6)) / f).toFixed(d) + ' ' + _ulab(cat, impLabel);
    }
    // the decimal mark of the header in a finished sentence
    function _comma(t) { var N = G.WTS_numFormat; return N && N.decimalComma && N.decimalComma() ? t.replace(/(\d)\.(?=\d)/g, '$1,') : t; }
    function _canon(fn) { var U = G.WTS_units; return (U && U.runCanonical) ? U.runCanonical(fn) : fn(); }
    // Standard conditions of the gas rate: the standard-conditions setting
    // when one is chosen, else 14.696 psia / 60 °F.
    function _basis() {
        var B = G.WTS_baseConditions;
        if (B && B.resolve) return B.resolve(60, 14.696);
        return { Tb_F: 60, Tb_R: 519.67, Pb_psia: 14.696, label: '60 °F / 14.696 psia', fromSetting: false };
    }
    function _esc(s) {
        return String(s == null ? '' : s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }
    function _$(id) {
        if (typeof document === 'undefined') return null;
        return document.getElementById(id);
    }

    // ───────────────────────────────────────────────────────────────
    // Reference data
    // ───────────────────────────────────────────────────────────────
    // Material database — typical test-pipework grades.
    //   density_lbft3   — for mass / specific-weight calcs (informational)
    //   tensile_psi     — UTS  } B31.3 allowable S = min(UTS/3, 2·Sy/3)
    //   yield_psi       — Sy   }
    //   erodes          — false for hose / non-metallic
    //   notes           — short note for tooltip / UI
    var MATERIALS = {
        '5L-X52':   { label: 'API 5L X52',  density_lbft3: 490, tensile_psi: 66700,  yield_psi: 52000, erodes: true,  notes: 'standard line pipe' },
        '5L-X60':   { label: 'API 5L X60',  density_lbft3: 490, tensile_psi: 75000,  yield_psi: 60000, erodes: true,  notes: 'higher-grade line pipe' },
        '5L-X65':   { label: 'API 5L X65',  density_lbft3: 490, tensile_psi: 77100,  yield_psi: 65300, erodes: true,  notes: 'sour-service compatible' },
        'A106-B':   { label: 'A106 Gr B',   density_lbft3: 490, tensile_psi: 60000,  yield_psi: 35000, erodes: true,  notes: 'mild carbon, ambient service' },
        'A333gr6':  { label: 'A333 Gr 6',   density_lbft3: 490, tensile_psi: 60000,  yield_psi: 35000, erodes: true,  notes: 'low-temperature service' },
        '316SS':    { label: '316 SS',      density_lbft3: 501, tensile_psi: 75000,  yield_psi: 30000, erodes: true,  notes: 'sour-service stainless' },
        'alloy625': { label: 'Alloy 625 (UNS N06625)', density_lbft3: 525, tensile_psi: 120000, yield_psi: 60000, erodes: true,  notes: 'premium sour / CRA' },
        'flexHose': { label: 'Flexible hose', density_lbft3: 96,  tensile_psi: 50000,  yield_psi: 30000, erodes: false, notes: 'flexible — no erosion calc' }
    };

    // ASME B36.10M — wall thickness in inches by NPS + schedule / weight class
    // for the common test-pipework sizes (2" through 12"; 10" and 12" since 6.6): Sch 40, 80, 160 and
    // XXS (double extra strong, the heavy wall used on choke manifolds).
    // "Schedule 180" is NOT a B36.10M designation. v1.0-v1.8 listed it with
    // 2"/4"/6" walls equal to XXS and two values that are in no table
    // (3" 0.552 in, 8" 1.000 in); saved "180" (and the old "XXH" label)
    // now load as XXS — see normSchedule() and the page note.
    var SCHEDULES = {
        '2': { '40': 0.154, '80': 0.218, '160': 0.344, 'XXS': 0.436 },
        '3': { '40': 0.216, '80': 0.300, '160': 0.438, 'XXS': 0.600 },
        '4': { '40': 0.237, '80': 0.337, '160': 0.531, 'XXS': 0.674 },
        '6': { '40': 0.280, '80': 0.432, '160': 0.719, 'XXS': 0.864 },
        '8': { '40': 0.322, '80': 0.500, '160': 0.906, 'XXS': 0.875 },
        '10': { '40': 0.365, '80': 0.594, '160': 1.125, 'XXS': 1.000 },
        '12': { '40': 0.406, '80': 0.688, '160': 1.312, 'XXS': 1.000 }
    };
    var SCHEDULE_KEYS = ['40', '80', '160', 'XXS'];
    // Saved / imported schedule → a B36.10M key. Returns { sch, migrated }.
    function normSchedule(s) {
        var k = String(s == null ? '' : s).trim().toUpperCase().replace(/^SCH\s*/, '');
        if (k === '180' || k === 'XXH') return { sch: 'XXS', migrated: k === '180' ? '180' : null };
        return { sch: k, migrated: null };
    }
    G.WTS_pipelife_normSchedule = normSchedule;

    // Outside diameter (NPS -> OD inches), ANSI B36.10.
    var ODS = { '2': 2.375, '3': 3.500, '4': 4.500, '6': 6.625, '8': 8.625, '10': 10.75, '12': 12.75 };

    // Default segments for the test-string layout (wellhead -> flare).
    // p_seg_psig / t_seg_F are TYPICAL flowing values along the path —
    // upstream of choke ~3000 psig, downstream of choke ~500 psig,
    // separator ~150 psig, flare line ~50 psig — used as the velocity proxy.
    var DEFAULT_SEGMENTS = [
        { key: 'wh_hose',   label: 'Wellhead -> Flexible Hose', material: 'flexHose', nps_in: 4, sch: 80,
          length_ft: 50,  measured_WT_in: 0.337, min_spec_WT_in: 0.295, failure_WT_in: 0.080,
          design_p_psig: 5000, design_T_F: 250, p_seg_psig: 3000, t_seg_F: 180 },
        { key: 'hose_ssv',  label: 'Hose -> SSV',             material: 'A333gr6', nps_in: 4, sch: 80,
          length_ft: 30,  measured_WT_in: 0.337, min_spec_WT_in: 0.295, failure_WT_in: 0.067,
          design_p_psig: 5000, design_T_F: 250, p_seg_psig: 2950, t_seg_F: 175 },
        { key: 'ssv_choke', label: 'SSV -> Choke',            material: '5L-X52',  nps_in: 4, sch: 'XXS',
          length_ft: 50,  measured_WT_in: 0.674, min_spec_WT_in: 0.590, failure_WT_in: 0.067,
          design_p_psig: 10000,design_T_F: 250, p_seg_psig: 2900, t_seg_F: 170 },
        // Was "SCH 180" 0.552 / 0.483 in (not a B36.10M wall): 3" XXS = 0.600 in,
        // min-spec 87.5 % = 0.525 in.
        { key: 'choke_htr', label: 'Choke -> Heater',         material: 'A333gr6', nps_in: 3, sch: 'XXS',
          length_ft: 100, measured_WT_in: 0.600, min_spec_WT_in: 0.525, failure_WT_in: 0.067,
          design_p_psig: 5000, design_T_F: 250, p_seg_psig: 500, t_seg_F: 100 },
        { key: 'htr_sep',   label: 'Heater -> Separator',     material: 'A333gr6', nps_in: 4, sch: 80,
          length_ft: 100, measured_WT_in: 0.337, min_spec_WT_in: 0.295, failure_WT_in: 0.067,
          design_p_psig: 1440, design_T_F: 250, p_seg_psig: 250, t_seg_F: 150 },
        { key: 'sep_flare', label: 'Separator -> Flare Tip',  material: 'A333gr6', nps_in: 4, sch: 40,
          length_ft: 300, measured_WT_in: 0.237, min_spec_WT_in: 0.207, failure_WT_in: 0.067,
          design_p_psig: 285,  design_T_F: 250, p_seg_psig: 50,  t_seg_F: 100 }
    ];

    // ───────────────────────────────────────────────────────────────
    // Helpers — pipe geometry
    // ───────────────────────────────────────────────────────────────
    function getOD(nps_in) {
        var key = String(nps_in);
        return ODS[key] || (Math.max(0.5, _num(nps_in, 4)) + 0.5);
    }
    function getNominalWT(nps_in, sch) {
        var nKey = String(nps_in), sKey = normSchedule(sch).sch;
        if (SCHEDULES[nKey] && SCHEDULES[nKey][sKey] != null) {
            return SCHEDULES[nKey][sKey];
        }
        // Fallback: SCH 40 of next-larger NPS
        if (SCHEDULES[nKey] && SCHEDULES[nKey]['40'] != null) return SCHEDULES[nKey]['40'];
        return 0.237;
    }
    function getInnerDiameter(nps_in, sch, wt_override) {
        var od = getOD(nps_in);
        var wt = (wt_override != null && isFinite(wt_override) && wt_override > 0)
            ? wt_override : getNominalWT(nps_in, sch);
        return Math.max(od - 2 * wt, 0.25);
    }

    // ───────────────────────────────────────────────────────────────
    // SAND-EROSION MODELS
    //
    // Default: DNV-RP-O501 (DNVGL-RP-O501, Aug 2015, §4.7 "Pipe bends";
    // the same steps are DNV-RP-O501 Rev 4.2 (2007) §8.4, eqs 8.15-8.21):
    //
    //   α   = arctan( 1 / √(2·R) )           R = bend radius / pipe ID   (4.28)   (6.6: the root was missing up to 6.5.1, bends read 2 to 7 times too low)
    //   A   = ρm²·tan α·Up·D / (ρp·μm)                                      (4.29)
    //   γc  = ρm / (ρp·[1.88·ln A − 6.04])   if 0 < γc < 0.1, else 0.1      (4.30)
    //   G   = γ/γc if γ < γc, else 1         γ = dp / D                     (4.31)
    //   F(α)= 0.6·[sin α + 7.2(sin α − sin²α)]^0.6·[1 − exp(−20α)]  ductile (3.3)
    //   EL  = K·F(α)·Up^n·sin α·G·C1·GF·ṁp·Cunit / (ρt·Apipe)   [mm/year]
    //   K = 2.0e-9 (m/s)^-n, n = 2.6, ρt = 7800 kg/m³ (steel grades: 2015
    //   Table 3-1, 2007 Table 7-2), C1 = 2.5, Cunit = 3.15e10 (m/s → mm/y),
    //   ρp = 2650 kg/m³ (quartz sand), GF = 1 (≥ 10 D of straight pipe
    //   upstream) or 2 (components < 10 D apart, 2015 §4.3 example).
    //
    // Straight pipe (2015 eq 4.22 / 2007 eq 8.9):  EL = 2.5e-5·Up^2.6·D^-2·ṁp
    //   [mm/y, D in m, ṁp in kg/s]; the 2015 relative form 8.0e-10·Up^2.6·D^-2
    //   [mm/ton] is the same law (1 t/y = 3.171e-5 kg/s).
    //
    // Salama (2000), "An alternative to API 14E erosional velocity limits for
    //   sand-laden fluids", J. Energy Resour. Technol. 122(2):71-77:
    //   ER = W·V²·d / (Sm·D²·ρm)   [mm/y]; W kg/day, V m/s, d µm, D mm,
    //   ρm kg/m³, Sm = 5.5 (elbows).
    //
    // All three scale LINEARLY with the sand mass rate, and as V^2.6 (DNV) or
    // V² (Salama). Up = mixture velocity (2015 eq 4.6). The DNV constants are
    // for steel grades (carbon steel and CRAs agree within ~10-20 %, 2007 §7);
    // the page applies them to every rigid segment.
    //
    // Legacy calibrated fit (the v1.0-v1.8 default, kept selectable so saved
    // projects reproduce): E [mpy] = 2.8·(c/300)·W·v²/D², W lb/MMscf, v ft/s,
    // D in. It was calibrated to a "~15 day" reference life, not to a
    // published model, and reads two to three orders of magnitude above DNV.
    // ───────────────────────────────────────────────────────────────
    var DNV = { K: 2.0e-9, n: 2.6, rhoT: 7800, C1: 2.5, Cunit: 3.15e10, rhoP: 2650 };
    var EROSION_MODELS = {
        dnv_bend:     'DNV-RP-O501 pipe bend',
        dnv_straight: 'DNV-RP-O501 straight pipe',
        salama:       'Salama (2000) elbow',
        legacy:       'Legacy calibrated fit (v1.8)'
    };
    var LB_TO_KG = 0.45359237, FT_TO_M = 0.3048, IN_TO_M = 0.0254, LBFT3_TO_KGM3 = 16.018463;

    var SALAMA_K_AT_C300 = 2.8;
    function erosion_rate_legacy(W_sand_lbMMscf, v_fps, D_in, c) {
        var W = Math.max(_num(W_sand_lbMMscf, 0), 0);
        var v = Math.max(_num(v_fps, 0), 0);
        var D = Math.max(_num(D_in, 0.5), 0.1);
        var cc = _num(c, 300);
        if (W === 0 || v === 0) return 0;
        var K_eff = (cc / 300) * SALAMA_K_AT_C300;
        return K_eff * W * v * v / (D * D);
    }
    G.WTS_erosion_rate_legacy = erosion_rate_legacy;
    // Deprecated alias: the v1.8 name of the calibrated fit (same numbers, same
    // signature). New code calls WTS_sandErosion_compute.
    G.WTS_erosion_rate_salama = erosion_rate_legacy;

    // DNV ductile impact-angle function (2015 eq 3.3), α in radians.
    function dnvF(alpha) {
        var s = Math.sin(alpha);
        var b = s + 7.2 * (s - s * s);
        if (!(b > 0)) return 0;
        return 0.6 * Math.pow(b, 0.6) * (1 - Math.exp(-20 * alpha));
    }
    G.WTS_dnv_F = dnvF;

    // input (field units): { model, sand_lb_d | sand_kg_s, v_fps, D_in,
    //   rho_m_lbft3, mu_m_cp, particle_um, bend_RD, GF,
    //   sand_lbMMscf + c (legacy only) }
    // → { model, label, E_mm_y, E_mpy, …intermediates }
    function sandErosion_compute(input) {
        input = input || {};
        var model = Object.prototype.hasOwnProperty.call(EROSION_MODELS, input.model) ? input.model : 'dnv_bend';
        var out = { model: model, label: EROSION_MODELS[model], E_mm_y: 0, E_mpy: 0 };
        var v = Math.max(_num(input.v_fps, 0), 0), Up = v * FT_TO_M;
        var Din = Math.max(_num(input.D_in, 0), 0), D = Din * IN_TO_M;
        if (model === 'legacy') {
            out.E_mpy = erosion_rate_legacy(input.sand_lbMMscf, v, Din, input.c);
            out.E_mm_y = out.E_mpy * 0.0254;
            return out;
        }
        var mp = (input.sand_kg_s != null && isFinite(input.sand_kg_s)) ? Math.max(+input.sand_kg_s, 0)
               : Math.max(_num(input.sand_lb_d, 0), 0) * LB_TO_KG / 86400;        // kg/s
        out.sand_kg_s = mp;
        if (!(mp > 0) || !(Up > 0) || !(D > 0)) return out;
        var E;
        if (model === 'dnv_straight') {
            E = 2.5e-5 * Math.pow(Up, 2.6) * Math.pow(D, -2) * mp;
        } else {
            var rhoM = Math.max(_num(input.rho_m_lbft3, 0), 1e-6) * LBFT3_TO_KGM3;   // kg/m³
            var dp_um = Math.max(_num(input.particle_um, 250), 0);
            out.rho_m_kgm3 = rhoM;
            if (model === 'salama') {
                out.Sm = 5.5;
                E = (mp * 86400) * Up * Up * dp_um / (out.Sm * Math.pow(D * 1000, 2) * rhoM);
            } else {
                var R = Math.max(_num(input.bend_RD, 1.5), 0.5);
                var GF = Math.max(_num(input.GF, 1), 1);
                var muM = Math.max(_num(input.mu_m_cp, 0.012), 1e-6) * 1e-3;          // Pa·s
                var alpha = Math.atan(1 / Math.sqrt(2 * R));
                var A = rhoM * rhoM * Math.tan(alpha) * Up * D / (DNV.rhoP * muM);
                var den = 1.88 * Math.log(A) - 6.04;
                var gc = den > 0 ? rhoM / (DNV.rhoP * den) : 0.1;
                if (!(gc > 0 && gc < 0.1)) gc = 0.1;
                var gam = dp_um * 1e-6 / D;
                var Gc = gam < gc ? gam / gc : 1;
                var F = dnvF(alpha);
                var Apipe = Math.PI / 4 * D * D;
                E = DNV.K * F * Math.pow(Up, DNV.n) * Math.sin(alpha) * Gc * DNV.C1 * GF * mp * DNV.Cunit / (DNV.rhoT * Apipe);
                out.alpha_deg = alpha * 180 / Math.PI; out.A = A; out.gammaC = gc; out.gamma = gam;
                out.G = Gc; out.F = F; out.GF = GF; out.R = R; out.mu_m_Pas = muM;
            }
        }
        out.E_mm_y = E;
        out.E_mpy = E / 0.0254;
        return out;
    }
    G.WTS_sandErosion_compute = sandErosion_compute;
    G.WTS_EROSION_MODELS = EROSION_MODELS;

    // ───────────────────────────────────────────────────────────────
    // Maximum allowable working pressure — ASME B31.3 §304.1.2 Eq. (3a)
    // solved for P with the MEASURED wall (no mill tolerance / corrosion
    // allowance — the UT reading is the actual wall):
    //
    //   P = 2·S·E·W·t / (D − 2·Y·t),   E = W = 1, Y = 0.4
    //   S = min(UTS/3, 2·Sy/3)   (B31.3 §302.3.2 basis; e.g. A106-B /
    //                             A333-6 → 20 ksi, X52 → 22.2 ksi)
    //
    // The previous form (2·Sy·0.875·t/OD) used the full YIELD stress with no
    // design factor — a yield-onset pressure, ~1.5× higher than an allowable.
    // Temperature derating above ~400 °F is not applied (screening).
    //   * A flexible hose has no built-in rating (null): its MAWP is the Design P
    //     the user typed (6.6; 6.5.1 and before showed 5000 psi for every hose).
    // ───────────────────────────────────────────────────────────────
    function allowableStress(m) { return Math.min(m.tensile_psi / 3, 2 * m.yield_psi / 3); }
    // The same equation solved for the wall a pressure needs: t = P·D / (2·(S + Y·P)).
    function wallForPressure(material_key, P, nps_in) {
        return P * getOD(nps_in) / (2 * (allowableStress(MATERIALS[material_key] || MATERIALS['A333gr6']) + 0.4 * P));
    }
    function maxAllowablePressure(material_key, measured_WT_in, nps_in) {
        var m = MATERIALS[material_key] || MATERIALS['A333gr6'];
        if (!m.erodes) return null;
        var od = getOD(nps_in);
        var S = allowableStress(m);
        var t = Math.max(_num(measured_WT_in, 0), 0);
        var den = od - 2 * 0.4 * t;
        if (!(den > 0)) return 0;
        return 2 * S * t / den;
    }
    // new pipe of a size: { psi, grade }, for the steady results of the simulator (a screening line there)
    G.WTS_pipelife_holds = function (material_key, nps_in, sch) { return { psi: maxAllowablePressure(material_key, getNominalWT(nps_in, sch), nps_in), grade: (MATERIALS[material_key] || {}).label }; };

    // ───────────────────────────────────────────────────────────────
    // Mixture velocity for a segment given pressure / temperature
    //
    //   v_mix [ft/s] = ( Q_gas_actual + Q_liq ) / cross-section
    //   Q_gas_actual = Qg_MMscfd * 1e6 / 86400 * (P_atm / P_seg) * (T_seg / T_std)
    //   Q_liq        = (Qo_bpd + Qw_bpd) * 5.615 / 86400
    //
    // Conservative — neglects compressibility Z (~0.85-1.0 in field range,
    // small relative to other approximations in this screening).
    // ───────────────────────────────────────────────────────────────
    function mixtureVelocity(seg, sys) {
        var Qg = _num(sys.gas_rate_MMscfd, 0);
        var Qo = _num(sys.oil_rate_bpd, 0);
        var Qw = _num(sys.water_rate_bpd, 0);
        var Pseg = Math.max(_num(seg.p_seg_psig, 100), 0);
        var Tseg = _num(seg.t_seg_F, 70);
        var P_abs = Pseg + 14.696;
        var T_abs = Tseg + 459.67;
        var bc = _basis();                      // standard conditions of Qg
        var Qg_acfs = Qg * 1e6 / 86400 * (bc.Pb_psia / Math.max(P_abs, 14.696)) * (T_abs / bc.Tb_R);
        var Qliq_cfs = (Qo + Qw) * 5.615 / 86400;
        var ID = getInnerDiameter(seg.nps_in, seg.sch, seg.measured_WT_in);
        var Dft = ID / 12;
        var A = Math.PI / 4 * Dft * Dft;
        if (A <= 0) return 0;
        return (Qg_acfs + Qliq_cfs) / A;
    }
    G.WTS_pipelife_mixture_velocity = mixtureVelocity;

    // In-situ mixture density / viscosity for the erosion models, weighted by
    // superficial velocity (DNVGL-RP-O501 2015 eqs 4.9-4.10). Same ideal-gas
    // in-situ volume as mixtureVelocity (Z = 1): ρg = P·28.9647·SG/(10.7316·T).
    // Liquids: water 62.37 lb/ft³ × SG (oil SG input, water SG 1.0).
    // Screening viscosities (the page has no viscosity inputs): gas 0.012 cP,
    // oil 1 cP, water 1 cP — low values are conservative in the DNV bend model
    // (a larger A gives a smaller critical particle size, so G → 1).
    var MU_GAS_CP = 0.012, MU_OIL_CP = 1.0, MU_WATER_CP = 1.0;
    function mixtureProps(seg, sys) {
        var Qg = _num(sys.gas_rate_MMscfd, 0), Qo = _num(sys.oil_rate_bpd, 0), Qw = _num(sys.water_rate_bpd, 0);
        var SGg = _num(sys.gasSG, 0.65), SGo = _num(sys.oilSG, 0.80);
        var P_abs = Math.max(Math.max(_num(seg.p_seg_psig, 100), 0) + 14.696, 14.696);
        var T_R = _num(seg.t_seg_F, 70) + 459.67;
        var bc = _basis();
        var qg = Qg * 1e6 / 86400 * (bc.Pb_psia / P_abs) * (T_R / bc.Tb_R);    // acf/s
        var qo = Qo * 5.615 / 86400, qw = Qw * 5.615 / 86400;                   // ft³/s
        var q = qg + qo + qw;
        var rhoG = P_abs * 28.9647 * SGg / (10.7316 * T_R);
        var rhoO = 62.37 * SGo, rhoW = 62.37;
        var out = { qg_acfs: qg, ql_cfs: qo + qw, rho_g_lbft3: rhoG, rho_m_lbft3: 0, mu_m_cp: 0 };
        if (q > 0) {
            out.rho_m_lbft3 = (rhoG * qg + rhoO * qo + rhoW * qw) / q;
            out.mu_m_cp = (MU_GAS_CP * qg + MU_OIL_CP * qo + MU_WATER_CP * qw) / q;
        }
        return out;
    }
    G.WTS_pipelife_mixture_props = mixtureProps;
    // Speed of sound of the gas in the line, ft/s: the PVT engine of the Gas PVT page (DAK, real k); without it an ideal gas with k 1.27.
    function soundSpeed(p_psig, t_F, sg) {
        var s = null; try { s = typeof G.WTS_gaspvt_state === 'function' ? G.WTS_gaspvt_state(sg, p_psig + 14.696, t_F, 0, 0, 0) : null; } catch (e) { s = null; }
        return s && s.c > 0 ? s.c : Math.sqrt(1.27 * 32.174 * 1545.35 * (t_F + 459.67) / (28.9647 * sg));
    }

    // ───────────────────────────────────────────────────────────────
    // Single-segment compute
    // ───────────────────────────────────────────────────────────────
    function pipelife_segment(input) {
        input = input || {};
        var matKey = input.material || 'A333gr6';
        var mat = MATERIALS[matKey] || MATERIALS['A333gr6'];
        var nps  = _num(input.nps_in, 4);
        var schN = normSchedule(input.schedule_in || input.sch || 80);
        var sch  = schN.sch;
        var measured = Math.max(_num(input.measured_WT_in, getNominalWT(nps, sch)), 0);
        var minspec  = Math.max(_num(input.min_spec_WT_in, getNominalWT(nps, sch) * 0.875), 0);
        var failWT   = Math.max(_num(input.failure_WT_in, Math.max(measured - 0.05, 0.024)), 0);
        var design_p = _num(input.design_pressure_psig, 5000);
        var design_T = _num(input.design_temp_F, 250);
        var W_sand   = Math.max(_num(input.sand_rate_lbMMscf, 0), 0);
        var c        = Math.max(_num(input.c_constant, 300), 0);
        var v_fps    = Math.max(_num(input.mixture_velocity_fps, 0), 0);
        var model    = Object.prototype.hasOwnProperty.call(EROSION_MODELS, input.erosion_model) ? input.erosion_model : 'dnv_bend';
        var Qg       = Math.max(_num(input.gas_rate_MMscfd, 0), 0);
        var sand_lb_d = (input.sand_lb_d != null && isFinite(input.sand_lb_d)) ? Math.max(+input.sand_lb_d, 0) : W_sand * Qg;

        // Pressure of the segment while it flows; without it (a direct engine call) it is not compared with the limits.
        var p_flow   = input.flowing_pressure_psig == null ? NaN : _num(input.flowing_pressure_psig, NaN);
        var dpGiven  = input.design_p_entered !== false && input.design_pressure_psig != null;      // typed (or stored by 6.1.1 and before), not the default of the row

        var warnings = [], messages = [];      // messages (6.6): lines with their own sign, ✗ (st 'bad') or ⚠ ('warn'); they go to the report too
        var above = function (limit) { return p_flow > limit + 0.5; };      // half of the last digit shown: a MAWP read from its column and typed in is not above itself, nor is a value of the other unit system
        var flowTxt = function () { return 'flowing at ' + _lim(p_flow, 'pressureG', 0, 'psig', 0, true); };
        var ID = getInnerDiameter(nps, sch, measured);

        var out = {
            material: matKey,
            material_label: mat.label,
            erodes: mat.erodes,
            nps_in: nps, sch: sch, OD_in: getOD(nps), ID_in: ID,
            measured_WT_in: measured, min_spec_WT_in: minspec, failure_WT_in: failWT,
            mixture_velocity_fps: v_fps,
            sand_rate_lbMMscf: W_sand, c_constant: c, sand_lb_d: sand_lb_d,
            erosion_model: model, erosion_model_label: EROSION_MODELS[model], erosion: null,
            schedule_migrated_from: schN.migrated,
            design_pressure_psig: design_p, design_temp_F: design_T,
            erosion_rate_mils_yr: 0,
            remaining_service_life_days: Infinity,
            time_to_failure_at_current_days: Infinity,
            max_allowable_pressure_psig: maxAllowablePressure(matKey, measured, nps),
            warnings: warnings, messages: messages,
            flowing_pressure_psig: isFinite(p_flow) ? p_flow : null, flowing_above_limit: false,
            ok_to_operate: true,
            applicable: mat.erodes
        };

        // Hose: erosion calc not applicable.
        if (!mat.erodes) {
            warnings.push('Flexible hose — sand-erosion service-life calc not applicable.');
            out.note = 'NOT APPLICABLE TO HOSE';
            if (dpGiven && !input.design_p_unsure) out.max_allowable_pressure_psig = design_p;
            // 6.6 (p1): the default of the row is no rating. Until somebody types one the hose, the weakest item of the spread, is not judged.
            out.check_rating = input.design_p_entered === false || !!input.design_p_unsure;
            if (out.check_rating && !(dpGiven && above(design_p))) messages.push({ st: 'warn', text: 'type the rating of this hose in Design P. ' + (isFinite(p_flow) ? 'Nothing else says that it can hold ' + _lim(p_flow, 'pressureG', 0, 'psig', 0, true) + '.' : 'No rating is known.') });
            if (dpGiven && above(design_p)) {
                messages.push({ st: 'bad', text: flowTxt() + ', above the ' + (input.design_p_unsure ? 'Design P ' + _lim(design_p, 'pressureG', 0, 'psig', 0) + ' of this row.'
                    : _lim(design_p, 'pressureG', 0, 'psig', 0) + ' you typed for the hose (Design P).') });
                out.ok_to_operate = false; out.flowing_above_limit = true;
            }
            return out;
        }

        // 4.8 (audit safety-pipelife-thickwall): B31.3 Eq. (3a) holds only for t < D/6 (§304.1.2(b));
        // a thicker wall needs a special design (Lamé or equivalent): flag it, the MAWP is screening only.
        var odTW = getOD(nps);
        out.thick_wall = measured >= odTW / 6;
        if (out.thick_wall) {
            warnings.push('Wall ' + _u(measured, 'lengthSmall', 3, 'in') + ' is at least D/6 of the ' + _u(odTW, 'lengthSmall', 3, 'in') + ' OD: B31.3 Eq. 3a is outside its range (§304.1.2(b)); the MAWP is screening only (special design: Lamé).');
        }
        // 5.0 (B2, Pipe Service Life derating note): the MAWP uses the ambient allowable stress min(UTS/3, 2·Sy/3); there is no
        // temperature derating, so above 400 °F (where the B31.3 allowable stresses of carbon steels start to fall) it reads high.
        if (design_T > 400) {
            warnings.push('Design temperature ' + _u(design_T, 'temperature', 0, '°F') + ': the MAWP uses the ambient allowable stress (no temperature derating) — above '
                + _u(400, 'temperature', 0, '°F') + ' check the allowable stress at temperature.');
        }
        // 6.6 (E3.m1): a wall well over that of new pipe is the reading of another pipe, and MAWP and life then belong to that one.
        var nominal = SCHEDULES[String(nps)] && SCHEDULES[String(nps)][sch];
        out.check_wall = nominal > 0 && measured > 1.15 * nominal;
        if (out.check_wall) {
            messages.push({ st: 'warn', text: 'Measured WT ' + _u(measured, 'lengthSmall', 3, 'in', 2) + ' is thicker than new ' + nps + '" ' + (sch === 'XXS' ? 'XXS' : 'SCH ' + sch) + ' pipe (' + _u(nominal, 'lengthSmall', 3, 'in', 2) + '). Type the wall of this pipe.' });
        }
        // Sanity warnings.
        if (failWT >= measured) {
            warnings.push('Failure wall thickness >= measured WT — segment is already at/below failure.');
            out.ok_to_operate = false;
        }
        if (minspec > measured) {
            warnings.push('Measured WT is below minimum-spec — segment is below allowable.');
            out.ok_to_operate = false;
        }
        // After 6.1.1 (UI audit): the message names the design pressure and where it comes from, and a design pressure
        // nobody entered (the default of its row) is a ⚠ "check the design pressure", not a ✗ INSPECT NOW — the two
        // defaults of the page (5,000 and 10,000 psig) put two red lines on the page as it opened. design_p_entered false
        // = nobody entered it (the page passes it; a direct engine call without it counts as entered). design_p_unsure =
        // stored by 6.1.1 or before with the default of its row: not known whether it was entered, so it counts as entered.
        out.design_p_entered = input.design_p_entered !== false;
        out.design_p_default = !out.design_p_entered;
        out.pressure_below_design = out.max_allowable_pressure_psig < design_p;
        out.check_design_pressure = false;
        if (out.pressure_below_design) {
            var pTxt = _u(out.max_allowable_pressure_psig, 'pressureG', 0, 'psig'), dTxt = _u(design_p, 'pressureG', 0, 'psig');
            if (out.design_p_entered) {
                warnings.push('Max allowable pressure (' + pTxt + ') is below the design pressure ' + dTxt + (input.design_p_unsure
                    ? ' in the column Design P. This is also the default of the row: check that it is the design pressure of this segment.'
                    : ' entered in the column Design P.'));
                out.ok_to_operate = false;
            } else {
                warnings.push('⚠ Max allowable pressure (' + pTxt + ') is below design pressure ' + dTxt + ', the default of this row: column Design P. Enter the design pressure of this segment.');
                out.check_design_pressure = true;
            }
        }

        // 6.6 (A1): the pressure it flows at against what the wall holds, and against the Design P when that was typed (a default does not count).
        if (above(out.max_allowable_pressure_psig)) {
            messages.push({ st: 'bad', text: flowTxt() + ', above the ' + _u(out.max_allowable_pressure_psig, 'pressureG', 0, 'psig', 0) + ' this wall can hold.' });
        } else if (dpGiven && above(design_p)) {
            messages.push({ st: 'bad', text: flowTxt() + ', above the Design P ' + _lim(design_p, 'pressureG', 0, 'psig', 0) + ' of this row.' });
        }
        if (messages.some(function (m) { return m.st === 'bad'; })) { out.ok_to_operate = false; out.flowing_above_limit = true; }

        // 6.6 (p4): gas cannot go faster than its own sound in a line of one size: the rate does not pass, and a life worked out at that speed means nothing.
        out.above_sound = input.sound_fps > 0 && v_fps > input.sound_fps;
        if (out.above_sound) {
            messages.push({ st: 'bad', text: 'this line cannot pass the rate at ' + _u(p_flow, 'pressureG', 0, 'psig') + ': the gas would have to be faster than sound (' + _u(input.sound_fps, 'velocity', 0, 'ft/s') + '). Take a larger line, or check the flowing pressure.' });
            out.ok_to_operate = false;
        }

        // Erosion rate.
        var ero = sandErosion_compute({
            model: model, v_fps: v_fps, D_in: ID,
            sand_lb_d: sand_lb_d, sand_lbMMscf: W_sand, c: c,
            rho_m_lbft3: input.rho_m_lbft3, mu_m_cp: input.mu_m_cp,
            particle_um: input.particle_um, bend_RD: input.bend_RD, GF: input.GF
        });
        out.erosion = ero;
        var E_mpy = ero.E_mpy;
        out.erosion_rate_mils_yr = E_mpy;
        out.erosion_rate_mm_yr = ero.E_mm_y;

        // 6.6 (A3): the wall a typed Design P needs ends the life when it is thicker than the min-spec wall. With the MAWP already under the
        // Design P the wall is under it today: that is the pressure message above.
        var need = dpGiven && !out.pressure_below_design ? wallForPressure(matKey, design_p, nps) : 0;
        out.life_wall_in = Math.max(minspec, need);
        out.life_wall_by_design_p = false;
        // 6.6 (E3.m4): sand per volume of gas and no gas: there is no sand rate, so no wear and no life can be worked out. (The legacy fit takes
        // the sand per volume of gas as it is and keeps its number.)
        out.no_gas = W_sand > 0 && !(Qg > 0) && input.sand_lb_d == null && model !== 'legacy';

        // Remaining service life: measured -> minspec (conservative).
        if (out.no_gas || out.above_sound) {
            out.erosion_rate_mils_yr = out.erosion_rate_mm_yr = null;
            out.remaining_service_life_days = out.time_to_failure_at_current_days = null;
        } else if (E_mpy > 0) {
            var allow_RSL_in = Math.max(measured - out.life_wall_in, 0);
            var allow_RSL_mils = allow_RSL_in * 1000;
            var rsl_yr = allow_RSL_mils / E_mpy;
            out.remaining_service_life_days = rsl_yr * 365.25;

            // Time to failure at current flow: measured -> failure WT (less conservative).
            var allow_TTF_in = Math.max(measured - failWT, 0);
            var allow_TTF_mils = allow_TTF_in * 1000;
            var ttf_yr = allow_TTF_mils / E_mpy;
            out.time_to_failure_at_current_days = ttf_yr * 365.25;
            if (need > minspec && out.remaining_service_life_days < 50 * 365.25) {
                out.life_wall_by_design_p = true;
                // the cell of the life names the wall in every case; the line stands from ten years down
                if (out.remaining_service_life_days < 10 * 365.25) messages.push({ st: 'warn', text: 'the Design P ' + _u(design_p, 'pressureG', 0, 'psig') + ' needs ' + _lim(need, 'lengthSmall', 3, 'in', 2, true) + '. The wall gets there in ' + _formatDays(out.remaining_service_life_days) +
                    ', before the min-spec ' + _u(minspec, 'lengthSmall', 3, 'in', 2) + ' (' + _formatDays(Math.max(measured - minspec, 0) * 1000 / E_mpy * 365.25) + ').' });
            }
        } else {
            // No erosion -> infinite life. Cap at 50 years for display sanity.
            out.remaining_service_life_days = 50 * 365.25;
            out.time_to_failure_at_current_days = 50 * 365.25;
        }

        if (out.no_gas || out.above_sound) { /* no life: said once for the spread, or in the line on the speed */
        } else if (out.remaining_service_life_days < 30) {
            warnings.push('Remaining service life < 30 days — recommend immediate inspection / shutdown.');
            out.ok_to_operate = false;
        } else if (out.remaining_service_life_days < 90) {
            warnings.push('Remaining service life < 90 days — schedule mitigation.');
        }
        if (W_sand > 100) {
            warnings.push('Sand poundage > ' + _u(100, 'sandLoading', 0, 'lb/MMscf') + ' — verify desander efficiency.');
        }
        // 5.0 (audit safety-improve-pipelife-velocity-check): an advisory velocity screen that works with no sand — the API RP 14E
        // erosional velocity V_e = C/√ρ_m (C = 100, continuous service, ft/s with ρ_m in lb/ft³; the same screening as the flowline
        // page). A 321 ft/s clean-gas flare segment was rated "OK". Advisory only: it never sets ok_to_operate (no erosion life
        // rests on it) — the status column shows "HIGH VELOCITY" and a warning says why.
        var rhoM = _num(input.rho_m_lbft3, 0);
        out.erosional_velocity_fps = (rhoM > 0) ? 100 / Math.sqrt(rhoM) : null;
        out.erosional_ratio = (out.erosional_velocity_fps > 0 && v_fps > 0) ? v_fps / out.erosional_velocity_fps : null;
        out.velocity_advisory = out.erosional_ratio != null && out.erosional_ratio > 1;
        out.velocity_advisory_verified = false;   // D17: a screening rule, not a verified method
        if (out.velocity_advisory && !out.above_sound) {
            warnings.push('Mixture velocity ' + _u(v_fps, 'velocity', 0, 'ft/s') + ' is ' + Math.round(100 * out.erosional_ratio) + ' % of the API RP 14E erosional velocity ('
                + _u(out.erosional_velocity_fps, 'velocity', 0, 'ft/s') + ', C = 100) — advisory screen (provisional — not verified against a published example): noise, vibration and erosion-corrosion even without sand; consider a larger line.');
        }

        return out;
    }
    G.WTS_pipelife_segment = pipelife_segment;

    // ───────────────────────────────────────────────────────────────
    // Whole-system compute
    //
    // Notes on separator-bypass behaviour:
    //   * Default operating mode assumes the separator is in service.
    //   * Sand drops out in the separator, so any segment after the
    //     separator (typically Sep -> Flare Tip) sees zero sand load.
    //   * Caller can override by setting seg.bypass_separator = true to
    //     force sand all the way to flare for sensitivity studies.
    // ───────────────────────────────────────────────────────────────
    function pipelife_compute(inputs) {
        inputs = inputs || {};
        var W_sand = _num(inputs.sand_production_lbMMscf, 50);
        var c = _num(inputs.c_constant, 300);
        var bypassSep = !!inputs.bypass_separator;
        var segments = (inputs.segments && inputs.segments.length) ? inputs.segments : DEFAULT_SEGMENTS.slice();
        var sysQ = {
            gas_rate_MMscfd: _num(inputs.gas_rate_MMscfd, 0),
            oil_rate_bpd:    _num(inputs.oil_rate_bpd, 0),
            water_rate_bpd:  _num(inputs.water_rate_bpd, 0),
            gasSG:           _num(inputs.gasSG, 0.65),
            oilSG:           _num(inputs.oilSG, 0.80)
        };
        var model = Object.prototype.hasOwnProperty.call(EROSION_MODELS, inputs.erosion_model) ? inputs.erosion_model : 'dnv_bend';
        var ero = {
            particle_um: _num(inputs.particle_um, 250),
            bend_RD:     _num(inputs.bend_RD, 1.5),
            GF:          _num(inputs.GF, 1)
        };

        // Find the index of the FIRST segment that starts AFTER the separator —
        // i.e. a label whose left-hand side is "Separator" (e.g. "Separator -> Flare Tip"),
        // or any segment explicitly flagged with is_after_separator.
        var sepIdx = -1;
        for (var i = 0; i < segments.length; i++) {
            var lbl = (segments[i].label || segments[i].key || '').toLowerCase().trim();
            var lhs = lbl.split('->')[0].trim();
            if (lhs.indexOf('separator') === 0 || lhs === 'sep') { sepIdx = i; break; }
            if (segments[i].is_after_separator) { sepIdx = i; break; }
        }

        var results = [];
        var minLife = Infinity;
        var minSeg  = null, noGas = false;

        for (var j = 0; j < segments.length; j++) {
            var s = segments[j];
            var afterSep = (sepIdx >= 0 && j >= sepIdx) || !!s.is_after_separator;
            var W_eff = (afterSep && !bypassSep) ? 0 : W_sand;

            var v = (s.mixture_velocity_fps != null && isFinite(s.mixture_velocity_fps))
                ? _num(s.mixture_velocity_fps, 0) : mixtureVelocity(s, sysQ);

            var mix = mixtureProps(s, sysQ);
            var r = pipelife_segment({
                material: s.material,
                schedule_in: s.sch || s.schedule_in,
                nps_in: s.nps_in,
                measured_WT_in: s.measured_WT_in,
                min_spec_WT_in: s.min_spec_WT_in,
                failure_WT_in: s.failure_WT_in,
                design_pressure_psig: s.design_p_psig || s.design_pressure_psig,
                design_p_entered: s.design_p_entered, design_p_unsure: s.design_p_unsure,
                design_temp_F: s.design_T_F || s.design_temp_F,
                flowing_pressure_psig: s.p_seg_psig,
                sand_rate_lbMMscf: W_eff,
                c_constant: c,
                mixture_velocity_fps: v, sound_fps: sysQ.gas_rate_MMscfd > 0 && s.mixture_velocity_fps == null ? soundSpeed(Math.max(_num(s.p_seg_psig, 100), 0), _num(s.t_seg_F, 70), sysQ.gasSG) : null,
                erosion_model: model,
                gas_rate_MMscfd: sysQ.gas_rate_MMscfd,
                rho_m_lbft3: mix.rho_m_lbft3, mu_m_cp: mix.mu_m_cp,
                particle_um: ero.particle_um, bend_RD: ero.bend_RD, GF: ero.GF
            });
            r.rho_m_lbft3 = mix.rho_m_lbft3; r.mu_m_cp = mix.mu_m_cp;

            r.label = s.label || s.key || ('Segment ' + (j + 1));
            r.key = s.key || ('seg_' + j);
            r.length_ft = _num(s.length_ft, 0);
            r.is_after_separator = afterSep;
            r.sand_rate_applied_lbMMscf = W_eff;

            if (r.no_gas) noGas = true;
            if (r.applicable && r.remaining_service_life_days != null && r.remaining_service_life_days < minLife) {
                minLife = r.remaining_service_life_days;
                minSeg = { key: r.key, label: r.label, days: r.remaining_service_life_days };
            }
            results.push(r);
        }

        if (noGas) minSeg = null;      // the segments that carry the sand have no life: another one is not the shortest
        // 6.6 (p6): the limiting segment is the one in the worst state (✗, then ⚠), and among those the one with the shortest life
        var worst = null; results.forEach(function (r) {
            r.look = !r.ok_to_operate ? 2 : r.check_rating || r.check_design_pressure || r.check_wall || r.velocity_advisory || r.no_gas || (r.applicable && r.remaining_service_life_days != null && r.remaining_service_life_days < 90) ? 1 : 0;
            var d = r.applicable && r.remaining_service_life_days != null ? r.remaining_service_life_days : Infinity, w = worst && worst.remaining_service_life_days != null && worst.applicable ? worst.remaining_service_life_days : Infinity;
            if (!worst || r.look > worst.look || (r.look === worst.look && d < w)) worst = r;
        });
        return {
            segments: results, no_gas: noGas, worst_segment: worst ? { key: worst.key, label: worst.label } : null,
            overall_min_life_days: noGas ? null : isFinite(minLife) ? minLife : 0,
            limiting_segment: minSeg,
            sand_rate_lbMMscf: W_sand,
            c_constant: c,
            erosion_model: model,
            erosion_model_label: EROSION_MODELS[model],
            particle_um: ero.particle_um, bend_RD: ero.bend_RD, GF: ero.GF,
            separator_bypassed: bypassSep
        };
    }
    G.WTS_pipelife_compute = pipelife_compute;

    // Expose reference data on window for downstream consumers.
    G.WTS_PIPELIFE_MATERIALS = MATERIALS;
    G.WTS_PIPELIFE_SCHEDULES = SCHEDULES;
    G.WTS_PIPELIFE_DEFAULT_SEGMENTS = DEFAULT_SEGMENTS;

    // ───────────────────────────────────────────────────────────────
    // UI rendering
    //
    // Layout (top-to-bottom):
    //   1. Geometry-assumption banner
    //   2. Operating-conditions card (+ "use Well Test Simulator" import)
    //   3. Pipe-segment INPUT table — one row per segment, including the
    //      flowing P/T that drives the mixture-velocity calc
    //   4. RESULTS table — velocity, erosion, RSL, TTF, MAWP, status
    //   5. System summary + warnings
    // Inputs persist to localStorage ('wts_pipelife') and WTS_state.pipelife
    // so they survive navigation and are captured by project Save.
    // ───────────────────────────────────────────────────────────────
    var PL_LS_KEY = 'wts_pipelife';
    var PL_OP_IDS = ['wts_pl_sand','wts_pl_c','wts_pl_qg','wts_pl_qo','wts_pl_qw','wts_pl_sg','wts_pl_bypass',
                     'wts_pl_model','wts_pl_dp','wts_pl_rd','wts_pl_gf','wts_pl_osg'];
    var PL_SEG_FIELDS = ['mat','nps','sch','len','pseg','tseg','meas','minspec','fail','dp','dt'];
    // Where the Design P of each row comes from: 'default' = the built-in value, touched by nobody; 'typed' = entered on this page, also
    // when it is the same number; 'stored' = from a record of 6.1.1 or before, which does not say. In the record under PL_SRC_KEY.
    var PL_SRC_KEY = 'wts_pl_dp_src', _dpSrc = [];

    function _allInputIds() {
        var ids = PL_OP_IDS.slice();
        for (var i = 0; i < DEFAULT_SEGMENTS.length; i++) {
            for (var f = 0; f < PL_SEG_FIELDS.length; f++) ids.push('wts_pl_seg' + i + '_' + PL_SEG_FIELDS[f]);
        }
        return ids;
    }

    function _formatDays(days) {
        if (days == null || !isFinite(days)) return '—';
        if (days >= 50 * 365.25 - 1) return '> 50 yr';
        if (days >= 365.25 * 10) return _fmt(days / 365.25, 1) + ' yr';
        if (days >= 365.25)      return _fmt(days, 0) + ' d (' + _fmt(days / 365.25, 1) + ' yr)';
        if (days >= 1)           return _fmt(days, 1) + ' days';
        var hrs = days * 24;
        if (hrs >= 1)            return _fmt(hrs, 1) + ' hours';
        return _fmt(hrs * 60, 0) + ' min';
    }

    function _lifeColor(days) {
        return days == null ? 'var(--text3)'
             : days < 30 ? 'var(--red, #f85149)'
             : days < 90 ? 'var(--yellow, #d29922)'
             : 'var(--green, #3fb950)';
    }

    function _materialOptions(selected) {
        var keys = Object.keys(MATERIALS);
        var html = '';
        for (var i = 0; i < keys.length; i++) {
            var k = keys[i], m = MATERIALS[k];
            html += '<option value="' + _esc(k) + '"' +
                    (k === selected ? ' selected' : '') + '>' +
                    _esc(m.label) + '</option>';
        }
        return html;
    }

    function _scheduleOptions(selected) {
        var schs = SCHEDULE_KEYS, sel = normSchedule(selected).sch;
        var html = '';
        for (var i = 0; i < schs.length; i++) {
            html += '<option value="' + schs[i] + '"' +
                    (schs[i] === sel ? ' selected' : '') + '>' + (schs[i] === 'XXS' ? 'XXS' : 'SCH ' + schs[i]) + '</option>';
        }
        // Hidden legacy values so a restored v1.8 value ('180', 'XXH') still
        // lands in the select; _migrateSchedules() then maps it to XXS.
        html += '<option value="180" hidden>SCH 180 (legacy)</option><option value="XXH" hidden>XXH (legacy)</option>';
        return html;
    }

    function _npsOptions(selected) {
        var ns = ['2', '3', '4', '6', '8', '10', '12'];
        var html = '';
        for (var i = 0; i < ns.length; i++) {
            html += '<option value="' + ns[i] + '"' +
                    (String(ns[i]) === String(selected) ? ' selected' : '') + '>' + ns[i] + '"</option>';
        }
        return html;
    }

    // Number cells of the segment table. ch = the longest number of the column in both unit systems, in digit widths of the
    // field's own font (a decimal point is half a digit): a number is never shown with its last digits cut off, 34473.8 kPa(g)
    // must not read 3447. The rest is padding, border and the step arrows. The lists hold "Flexible hose" and "SCH 160". Below
    // the width where all twelve columns fit the table scrolls sideways.
    var CH = { len: 6.5, p: 7.5, t: 5.5, wt: 6.5 };       // 30.7848 m · 103421.4 kPa(g) = 15,000 psig · 121.11 °C · 17.1196 mm
    function _numCell(id, val, step, min, ch, title) {
        return '<td><input type="number" id="' + id + '" step="' + step + '"' + (title ? ' title="' + title + '"' : '') +
               (min != null ? ' min="' + min + '"' : '') + ' value="' + val + '"' +
               ' style="width:100%;min-width:calc(' + ch + 'ch + 28px)"></td>';
    }

    function _segmentInputRow(seg, idx) {
        var p = 'wts_pl_seg' + idx + '_';
        return '<tr data-seg-idx="' + idx + '">' +
            '<td style="font-weight:600;color:var(--text)">' + _esc(seg.label.replace('->', '→')) + '</td>' +
            '<td><select id="' + p + 'mat" style="width:100%;min-width:calc(6.3em + 33px)">' + _materialOptions(seg.material) + '</select></td>' +
            '<td><select id="' + p + 'nps" style="width:100%;min-width:calc(1.2em + 33px)">' + _npsOptions(seg.nps_in) + '</select></td>' +
            '<td><select id="' + p + 'sch" style="width:100%;min-width:calc(4.1em + 33px)">' + _scheduleOptions(seg.sch) + '</select></td>' +
            _numCell(p + 'len', seg.length_ft, 1, 0, CH.len, 'For your record: the life does not depend on the length') +
            _numCell(p + 'pseg', seg.p_seg_psig, 10, 0, CH.p) +
            _numCell(p + 'tseg', seg.t_seg_F, 5, -50, CH.t) +
            _numCell(p + 'meas', seg.measured_WT_in, 0.001, 0, CH.wt) +
            _numCell(p + 'minspec', seg.min_spec_WT_in, 0.001, 0, CH.wt) +
            _numCell(p + 'fail', seg.failure_WT_in, 0.001, 0, CH.wt) +
            _numCell(p + 'dp', seg.design_p_psig, 50, 0, CH.p) +
            _numCell(p + 'dt', seg.design_T_F, 5, -50, CH.t) +
        '</tr>';
    }

    function _segmentResultRow(seg, idx) {
        var p = 'wts_pl_seg' + idx + '_';
        return '<tr>' +
            '<td style="font-weight:600;white-space:nowrap;color:var(--text)">' + _esc(seg.label.replace('->', '→')) + '</td>' +
            '<td id="' + p + 'pipe" style="white-space:nowrap">—</td>' +
            '<td id="' + p + 'vel">—</td>' +
            '<td id="' + p + 'ero">—</td>' +
            '<td id="' + p + 'rsl" style="font-weight:700;white-space:nowrap">—</td>' +
            '<td id="' + p + 'ttf" style="white-space:nowrap">—</td>' +
            '<td id="' + p + 'mawp">—</td>' +
            '<td id="' + p + 'stat" style="font-weight:700;white-space:nowrap">—</td>' +
        '</tr>';
    }

    function _kpi(label, id) {
        return '<div class="kpi" style="background:var(--bg1, #0d1117);border:1px solid var(--border, #30363d);border-radius:8px;padding:10px 12px">' +
                   '<div class="kpi-l" style="font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:.5px;font-weight:700">' + label + '</div>' +
                   '<div class="kpi-v" id="' + id + '" style="font-size:18px;font-weight:700;margin-top:4px;color:var(--text)">—</div>' +
               '</div>';
    }

    function renderPipeLife(body) {
        if (!body) return;
        var titleEl = (typeof document !== 'undefined') ? document.getElementById('pgTitle') : null;
        var subEl   = (typeof document !== 'undefined') ? document.getElementById('pgSub')   : null;
        if (titleEl) titleEl.textContent = 'Pipe Remaining Service Life';
        if (subEl)   subEl.textContent   = 'Sand-erosion remaining life per pipe segment (DNV-RP-O501 / Salama 2000).';

        var inRows = '', resRows = '';
        for (var i = 0; i < DEFAULT_SEGMENTS.length; i++) {
            inRows  += _segmentInputRow(DEFAULT_SEGMENTS[i], i);
            resRows += _segmentResultRow(DEFAULT_SEGMENTS[i], i);
        }
        // sub = [imperial caption, units category] → shown in the active system
        // (re-labelled on a unit flip via data-pl-unit).
        var th = function (t, sub) {
            var cap = sub, attr = '';
            if (sub && typeof sub === 'object') { cap = _ulab(sub[1], sub[0]); attr = ' data-pl-unit="' + sub[1] + '" data-pl-imp="' + _esc(sub[0]) + '"'; }
            return '<th style="white-space:nowrap">' + t + (cap ? '<div' + attr + ' style="font-weight:500;text-transform:none;letter-spacing:0;color:var(--text3)">' + cap + '</div>' : '') + '</th>';
        };

        body.innerHTML = '' +
        // Tighter cells in the segment input table: its twelve columns are in view at 1440 px (they were 1,268 px in 1,084). Not on
        // the phone, where each row is a card.
        '<style>@media (min-width:601px){#pgBody .pl-tbl td,#pgBody .pl-tbl th{padding-left:4px;padding-right:4px}' +
        '#pgBody .pl-tbl :where(input,select){padding-left:5px;padding-right:5px}' +
        '#pgBody .pl-tbl td:first-child,#pgBody .pl-tbl th:first-child{padding-left:10px;min-width:94px}}</style>' +
        '<div style="display:flex;flex-direction:column;gap:14px">' +
            '<div class="card" style="padding:10px 14px;border-left:3px solid var(--yellow, #d29922)">' +
                '<div style="font-size:12px;color:var(--text2);line-height:1.55">' +
                    '<strong style="color:var(--text)">Geometry assumption:</strong> the default model is the DNV-RP-O501 <em>pipe bend</em> ' +
                    '(the most erosion-prone component of a spread) at the bend radius entered below, applied to every rigid segment. ' +
                    'Cushion (blind) tees and machined block elbows erode less than bends; reduced-port valves and closely spaced bends ' +
                    '(&lt; 10 D apart: geometry factor 2) erode more. <strong style="color:var(--text)">v3.0:</strong> the default changed from the ' +
                    'v1.8 calibrated fit to DNV-RP-O501, which gives erosion rates about two orders of magnitude lower on the default case; ' +
                    'select "Legacy calibrated fit" to reproduce v1.8 results.' +
                '</div>' +
            '</div>' +

            '<div class="card">' +
                '<div class="card-title" style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap">' +
                    '<span>Operating Conditions</span>' +
                    '<button type="button" class="btn btn-secondary" id="wts_pl_import" style="padding:5px 12px;font-size:12px">' +
                        '&#8635; Use Well Test Simulator conditions</button>' +
                '</div>' +
                '<div class="fg">' +
                    '<div class="fg-item"><label>Sand Production (lb/MMscf)</label>' +
                        '<input type="number" id="wts_pl_sand" step="1" min="0" value="50"></div>' +
                    '<div class="fg-item"><label>Erosion Model</label>' +
                        '<select id="wts_pl_model">' +
                            '<option value="dnv_bend" selected>DNV-RP-O501 pipe bend (default)</option>' +
                            '<option value="dnv_straight">DNV-RP-O501 straight pipe</option>' +
                            '<option value="salama">Salama (2000) elbow</option>' +
                            '<option value="legacy">Legacy calibrated fit (v1.8)</option>' +
                        '</select></div>' +
                    // the unit keeps its own letters: .fg-item label is shown in capitals, which turned (µm) into MM (UI audit after 6.1.1)
                    '<div class="fg-item"><label>Sand Particle Size <span class="u" style="text-transform:none">(µm)</span></label>' +
                        '<input type="number" id="wts_pl_dp" step="10" min="1" value="250"></div>' +
                    '<div class="fg-item"><label>Bend Radius R/D (pipe diameters)</label>' +
                        '<input type="number" id="wts_pl_rd" step="0.5" min="0.5" value="1.5"></div>' +
                    '<div class="fg-item"><label>Geometry Factor GF</label>' +
                        '<select id="wts_pl_gf"><option value="1" selected>1 — ≥ 10 D straight pipe upstream</option>' +
                        '<option value="2">2 — bends / components &lt; 10 D apart</option></select></div>' +
                    '<div class="fg-item"><label>Legacy Fit Constant "c" (legacy model only)</label>' +
                        '<input type="number" id="wts_pl_c" step="10" min="50" max="2000" value="300"></div>' +
                    '<div class="fg-item"><label>Gas Rate (MMscfd)</label>' +
                        '<input type="number" id="wts_pl_qg" step="0.5" min="0" value="10"></div>' +
                    '<div class="fg-item"><label>Oil / Condensate Rate (bpd)</label>' +
                        '<input type="number" id="wts_pl_qo" step="50" min="0" value="1000"></div>' +
                    '<div class="fg-item"><label>Water Rate (bpd)</label>' +
                        '<input type="number" id="wts_pl_qw" step="50" min="0" value="200"></div>' +
                    '<div class="fg-item"><label>Gas SG (air = 1)</label>' +
                        '<input type="number" id="wts_pl_sg" step="0.01" min="0.55" max="1.20" value="0.65"></div>' +
                    '<div class="fg-item"><label>Oil / Condensate SG (water = 1)</label>' +
                        '<input type="number" id="wts_pl_osg" step="0.01" min="0.5" max="1.1" value="0.80"></div>' +
                    '<div class="fg-item"><label>Separator Bypass</label>' +
                        '<select id="wts_pl_bypass"><option value="0" selected>No</option><option value="1">Yes (sand to flare)</option></select></div>' +
                '</div>' +
                '<div id="wts_pl_import_msg" style="font-size:11px;color:var(--text3);margin-top:6px"></div>' +
                '<div id="wts_pl_schnote" style="font-size:11px;color:var(--yellow, #d29922);margin-top:6px"></div>' +
                '<div id="wts_pl_matnote" style="font-size:11px;color:var(--yellow, #d29922);margin-top:6px"></div>' +
            '</div>' +

            '<div class="card">' +
                '<div class="card-title">Pipe Segments — Inputs</div>' +
                '<div style="overflow-x:auto;-webkit-overflow-scrolling:touch">' +
                    '<table class="dtable pl-tbl" style="min-width:1040px">' +
                        '<thead><tr>' + th('Segment') + th('Material') + th('NPS') + th('Schedule') + th('Length', ['ft', 'length']) +
                            th('Flowing P', ['psig', 'pressureG']) + th('Flowing T', ['°F', 'temperature']) + th('Measured WT', ['in', 'lengthSmall']) +
                            th('Min-spec WT', ['in', 'lengthSmall']) +
                            th('Failure WT', ['in', 'lengthSmall']) + th('Design P', ['psig', 'pressureG']) + th('Design T', ['°F', 'temperature']) + '</tr></thead>' +
                        '<tbody>' + inRows + '</tbody>' +
                    '</table>' +
                '</div>' +
                '<div style="font-size:11px;color:var(--text3);margin-top:8px">Flowing P/T set the in-situ gas volume and therefore mixture velocity — ' +
                    'the dominant term in erosion (∝ v²). Changing NPS / schedule sets measured WT to the wall of new pipe and min-spec WT to 87.5 % of it: type your reading again.</div>' +
            '</div>' +

            '<div class="card" id="wts_pl_res">' +
                '<div class="card-title">Results — Remaining Service Life</div>' +
                '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:10px;margin-bottom:12px">' +
                    _kpi('Limiting segment', 'wts_pl_lim') + _kpi('Overall min RSL', 'wts_pl_minlife') + _kpi('Status', 'wts_pl_status') +
                '</div>' +
                '<div style="overflow-x:auto;-webkit-overflow-scrolling:touch">' +
                    '<table class="dtable" style="min-width:820px">' +
                        '<thead><tr>' + th('Segment') + th('Pipe', 'NPS / SCH · ID') + th('Velocity', ['ft/s', 'velocity']) + th('Erosion', ['mpy', 'erosionRate']) +
                            th('Remaining life', 'to min-spec WT') + th('Time to failure', 'to failure WT') + th('MAWP', ['psig', 'pressureG']) + th('Status') + '</tr></thead>' +
                        '<tbody>' + resRows + '</tbody>' +
                    '</table>' +
                '</div>' +
                '<div id="wts_pl_model_line" style="font-size:11px;color:var(--text3);margin-top:8px"></div>' +
                '<div id="wts_pl_warns" style="margin-top:10px"></div>' +
            '</div>' +

            '<div class="card" style="padding:10px 14px;border-left:3px solid var(--blue, #58a6ff)">' +
                '<div style="font-size:12px;color:var(--text2);line-height:1.55">' +
                    '<strong style="color:var(--text)">Separator note:</strong> residual sand fines are assumed to drop out in the separator, ' +
                    'so sand rate has no effect on the Separator → Flare line unless the separator is bypassed. ' +
                    'MAWP is per ASME B31.3. Gas rates are standard volumes at <span id="wts_pl_basis">' + _esc(_basis().label) + '</span>.' +
                '</div>' +
                '<div style="font-size:12px;color:var(--text2);line-height:1.55;margin-top:6px"><b>Notes</b> ' +
                    'DNV-RP-O501 (2015) bend: E = K·F(α)·U<sup>2.6</sup>·sin α·G·C1·GF·ṁ<sub>p</sub>·3.15e10/(ρ<sub>t</sub>·A<sub>pipe</sub>) mm/y, ' +
                    'α = arctan(1/√(2R)), K = 2.0e-9, ρ<sub>t</sub> = 7800 kg/m³ (steel), C1 = 2.5, sand 2650 kg/m³, G from the critical particle size. ' +
                    'Straight pipe: E = 2.5e-5·U<sup>2.6</sup>·D<sup>−2</sup>·ṁ<sub>p</sub>. Salama (2000): E = W·V²·d/(5.5·D²·ρ<sub>m</sub>). ' +
                    'Sand mass rate = sand production × gas rate; U = mixture velocity; ρ<sub>m</sub>, μ<sub>m</sub> are velocity-weighted ' +
                    '(screening viscosities gas 0.012 cP, liquids 1 cP). Schedules and walls per ASME B36.10M (Sch 40 / 80 / 160, XXS); ' +
                    '"Sch 180" is not a B36.10M schedule and loads as XXS.' +
                '</div>' +
            '</div>' +
        '</div>';

        _dpSrc = DEFAULT_SEGMENTS.map(function () { return 'default'; });
        _loadPipeLifeState();
        _frame(body);
        _wirePipeLife();
        if (KIT) _canon(_calcPipeLife); else _calcPipeLife();      // with the frame the units are on the fields already
    }
    G.renderPipeLife = renderPipeLife;

    // ───────────────────────────────────────────────────────────────
    // The form of the page (6.6: WTS_pageKit, docs/UI-PLAN.md 5.2): two tabs over one table. Life = flowing conditions, measured wall and the
    // results of a segment in one row; Pipe data = its pipe, limits and design values. The results in the row are a second copy (rp-skip); the
    // table under Results stays, closed, for the report.
    // ───────────────────────────────────────────────────────────────
    var KIT = null, MIRROR = ['vel', 'ero', 'rsl', 'ttf', 'mawp', 'stat'];
    var PL_CSS = '.main:is([data-w=xl],[data-w=l]) .pgk .pl-tbl :is(td,th):first-child{white-space:nowrap}.main:is([data-w=xl],[data-w=l]) .pgk .pl-tbl input[data-p]{width:88px}.main:is([data-w=xl],[data-w=l]) .pgk .pl-tbl input[data-w]{width:76px}.main[data-w=l] .pgk .pl-tbl input[data-p]{width:78px}.main[data-w=l] .pgk .pl-tbl input[data-w]{width:66px}.pgk .pl-tbl thead+tbody>tr:first-child>td{padding-top:4px}' +
        '#pgBody .pgk .pl-tbl{min-width:0!important}.pl-tbl td:first-child{font-size:12px}.pgk .pl-tbl input[data-p]{min-width:78px}.pgk .pl-tbl input[data-w]{min-width:66px}.pl-tbl .pl-2{display:block;font-size:11px;font-weight:400;color:var(--text2);white-space:nowrap}.pl-tbl td.pl-m{font-variant-numeric:tabular-nums;white-space:nowrap}' +
        '.pl-say{font-size:12.5px;line-height:1.4;color:var(--yellow);margin:0 0 6px}.pl-say:empty{display:none}.pl-res{padding:0!important;border:0!important;background:none!important}#wts_pl_warns>div{padding:3px 10px!important;margin-bottom:3px!important;line-height:1.4;max-width:none}#wts_pl_warns a[data-label]::after{content:attr(data-label)}#wts_pl_warns .wts-b{height:24px;min-height:0;padding:0 8px;font-size:11.5px;margin-left:8px}' +
        '#wts_pl_warns,.pl-res{display:flex;flex-direction:column}#wts_pl_warns{order:1;margin:0!important}#wts_pl_model_line{order:2;margin:4px 0 8px!important}.pgk .pl-tbl select[id$=_nps]{min-width:58px}.pgk .pl-tbl select[id$=_sch]{min-width:92px}.pgk .pl-tbl select[id$=_mat]{min-width:118px}#pgk_pipelife .pgk-cols{grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))}.pl-ti{font-size:0!important}.pl-ti::before{content:"Pipe segments";font-size:12.5px}' +
        '.main[data-w=s] .pgk .pl-tbl :is(select,input){min-width:0!important}.main[data-w=s] .pgk .pl-tbl select[id$=_sch]{padding-left:3px!important;padding-right:0!important}.main[data-w=m] .pl-tbl th{white-space:normal!important}.main[data-w=m] .pl-tbl :is(td,th){padding-left:2px!important;padding-right:2px!important}.main[data-w=m] .pl-tbl td:first-child{min-width:78px!important;padding-left:4px!important;font-size:11.5px}.main[data-w=m] .pl-tbl td.pl-m{font-size:11.5px}.main[data-w=m] .pgk .pl-tbl input{padding:2px 3px!important}.main[data-w=m] .pgk .pl-tbl input[data-p]{min-width:73px}.main[data-w=m] .pgk .pl-tbl input[data-w]{min-width:62px}.main[data-w=m] .pgk .pl-tbl select[id$=_sch]{min-width:102px;padding-left:4px}' +
        '@media (pointer:coarse){#wts_pl_warns .wts-b{height:36px}}@media (max-width:359px){.main[data-w=s] .pl-tbl tbody tr{grid-template-columns:repeat(2,minmax(0,1fr))!important}}.main[data-w=s] .pl-tbl [data-pl-m$=_stat] .pl-2{display:inline;margin-left:6px}.main[data-w=m] .pgk .pl-tbl [data-pl-m$=_stat]{white-space:normal}'+
        '.main[data-w=s] #pgk_pipelife .wts-line>.pgk-long{grid-template-columns:minmax(0,1fr);row-gap:1px}.main[data-w=s] #pgk_pipelife .wts-line>.pgk-long>*{grid-column:1/-1}.main[data-w=s] #pgk_pipelife .wts-strip{grid-template-columns:repeat(2,minmax(0,1fr))}';
    var PL_RULES = { wts_pl_sand: ['Sand production', 0, Infinity], wts_pl_dp: ['Sand particle size', 1, Infinity, 'µm'], wts_pl_rd: ['Bend radius R/D', 0.5, Infinity], wts_pl_c: ['Legacy fit constant', 50, 2000],
        wts_pl_qg: ['Gas rate', 0, Infinity], wts_pl_qo: ['Oil / condensate rate', 0, Infinity], wts_pl_qw: ['Water rate', 0, Infinity], wts_pl_sg: ['Gas SG', 0.55, 1.2], wts_pl_osg: ['Oil / condensate SG', 0.5, 1.1] };
    var PL_NAMES = { len: 'length', pseg: 'flowing pressure', tseg: 'flowing temperature', meas: 'measured wall', minspec: 'min-spec wall', fail: 'failure wall', dp: 'design pressure', dt: 'design temperature' };
    function _segName(i) { return DEFAULT_SEGMENTS[i].label.replace('->', '→'); }
    function _rule(e) {
        if (String(e.value).trim() === '' && !(e.validity && e.validity.badInput) && PL_TYP[e.id] !== undefined) return ['', -Infinity, Infinity, '', { blank: true }];      // an emptied field: _refill
        var m = /^wts_pl_seg(\d+)_(\w+)$/.exec(e.id); return m && PL_NAMES[m[2]] ? [_segName(+m[1]) + ': ' + PL_NAMES[m[2]], /^(tseg|dt)$/.test(m[2]) ? -50 : 0, Infinity, '', { above: /^(meas|minspec|fail|dp)$/.test(m[2]) }] : PL_RULES[e.id];
    }
    // An emptied field gets its typical value back at once: that is what the calculation takes for it. The min-spec wall follows the pipe size of the row. A
    // measured wall has no typical value: it is refused, and the one before stands again (review of 6.6, F1-3). A design pressure given back counts as entered by nobody.
    var PL_TYP = {};
    function _refill(e) {
        var t = e.target, m, v, said = 'Emptied: the typical value stands here again'; if (!t || t.type !== 'number' || !(e.isTrusted || (e.detail && e.detail.user)) || String(t.value).trim() !== '' || (t.validity && t.validity.badInput) || PL_TYP[t.id] === undefined) return;
        m = /^wts_pl_seg(\d+)_minspec$/.exec(t.id); if (m) said = 'Emptied: 87.5 % of the wall of this pipe size stands here again';
        e.stopImmediatePropagation(); v = m ? (getNominalWT(_$('wts_pl_seg' + m[1] + '_nps').value, _$('wts_pl_seg' + m[1] + '_sch').value) * 0.875).toFixed(3) : PL_TYP[t.id]; if (!(G.WTS_units && G.WTS_units.applyCanonical && G.WTS_units.applyCanonical(t, +v) !== null)) t.value = v;
        t.dispatchEvent(new CustomEvent('change', { bubbles: true, detail: { user: true } }));      // a finished entry like any other: the kit knows it as the value before the next one
        m = /^wts_pl_seg(\d+)_dp$/.exec(t.id); if (m) setTimeout(function () { _dpSrc[+m[1]] = 'default'; _canon(_calcPipeLife); }, 0);
        if (G.WTS_units && G.WTS_units.entryNote) G.WTS_units.entryNote(t, said);
    }
    function _answers() {
        var t = function (id) { var e = _$(id); return e ? e.textContent : '—'; }, r = G.WTS_pipelife_lastReport, d = r && r.limiting_segment ? r.overall_min_life_days : null, s = t('wts_pl_status'), seg = r ? r.segments : [], at = function (i) { return i < 0 ? null : function () { return KIT.root.querySelector('[data-pl-m="' + i + '_stat"]').closest('tr'); }; }, lim = seg.map(function (x) { return x.applicable && x.remaining_service_life_days != null ? x.remaining_service_life_days : Infinity; }), first = lim.indexOf(Math.min.apply(null, lim)), stop = r && r.worst_segment ? seg.map(function (x) { return x.key; }).indexOf(r.worst_segment.key) : -1;
        return [{ label: 'Limiting segment', title: 'The segment in the worst state; among equals the one with the shortest life', value: t('wts_pl_lim'), at: at(stop), open: 'life' }, { label: 'Shortest life', title: 'Shortest remaining life, to the min-spec wall or the wall your Design P needs', value: t('wts_pl_minlife'), at: at(first), st: d == null ? null : d < 30 ? 'bad' : d < 90 ? 'warn' : s === 'ATTENTION' || seg.some(function (x) { return x.check_wall; }) ? null : 'ok', open: 'life' },      // never green over a red line, or with the wall of another pipe
            { label: 'Status', value: s, at: at(stop >= 0 ? stop : first), st: s === 'ATTENTION' ? 'bad' : s === 'OK' ? 'ok' : s === '—' ? null : 'warn', open: 'life' }];
    }
    // MAWP of a row; a hose has the pressure the user typed, or none
    function _mawpTxt(r) { return r.max_allowable_pressure_psig == null ? '—' : _fmt(_uval(r.max_allowable_pressure_psig, 'pressureG'), 0); }
    function _wallTxt(r) { return 'to ' + _lim(r.life_wall_in, 'lengthSmall', 3, 'in', 2, true) + ' for Design P'; }
    // results → the row of the segment. The status says which check it is.
    function _mirror() {
        var rep = G.WTS_pipelife_lastReport; if (!KIT || !rep) return; var esc = _esc;
        rep.segments.forEach(function (r, i) {
            var q = function (k) { return KIT.root.querySelector('[data-pl-m="' + i + '_' + k + '"]'); }, src = function (k) { return _$('wts_pl_seg' + i + '_' + k); };
            var pipe = src('pipe').textContent.split(' · '); q('pipe').innerHTML = esc(pipe[0]) + '<span class="pl-2">ID ' + esc(pipe[1] || '') + '</span>';
            MIRROR.forEach(function (k) { var a = q(k), b = src(k); a.textContent = b.textContent; a.style.color = b.style.color || ''; });
            q('mawp').innerHTML = esc(_mawpTxt(r)) + (r.applicable ? '<span class="pl-2">design ' + esc(_fmt(_uval(r.design_pressure_psig, 'pressureG'), 0)) + '</span>' : r.max_allowable_pressure_psig != null ? '<span class="pl-2" style="white-space:normal">your Design P</span>' : ''); q('mawp').style.color = r.flowing_above_limit ? 'var(--red)' : r.applicable && r.pressure_below_design ? (r.design_p_entered ? 'var(--red)' : 'var(--yellow)') : '';
            if (r.life_wall_by_design_p) q('rsl').innerHTML = esc(_formatDays(r.remaining_service_life_days)) + '<span class="pl-2" style="white-space:normal">' + esc(_wallTxt(r)) + '</span>';
            if (!r.applicable && r.ok_to_operate && !r.check_rating) return; var c = [], life = r.remaining_service_life_days;
            if (r.applicable && (r.failure_WT_in >= r.measured_WT_in || r.min_spec_WT_in > r.measured_WT_in || r.check_wall)) c.push('WALL'); if (r.no_gas) c.push('SAND'); if (r.applicable && life != null && life < 90) c.push('LIFE'); if (r.pressure_below_design || r.flowing_above_limit) c.push('PRESSURE'); if (r.check_rating && r.ok_to_operate) c.push('DESIGN P'); if (r.velocity_advisory || r.above_sound) c.push('VELOCITY');
            q('stat').innerHTML = (!r.ok_to_operate ? '✗ ' : c.length ? '⚠ ' : '✓ ') + esc(src('stat').textContent) + (c.length ? '<span class="pl-2">' + c.join(', ') + '</span>' : '');
        });
        ['wts_pl_schnote', 'wts_pl_matnote'].forEach(function (id) { var a = KIT.root.querySelector('[data-pl-say="' + id + '"]'), b = _$(id); if (a && b) a.textContent = b.textContent; });
        // a message about the design pressure leads to its field on the other tab
        [].forEach.call(_$('wts_pl_warns').children, function (l) { var n = +l.getAttribute('data-seg'), b; l.style.order = /--red/.test(l.style.borderLeft || l.getAttribute('style')) ? '-1' : '0'; if (!/design pressure|in Design P/.test(l.textContent) || l.querySelector('button,a')) return; b = document.createElement(/^[✗⚠]/.test(l.textContent) ? 'a' : 'button');      // a link in a line with its sign: the report leaves out a line that holds a button
            if (b.tagName === 'A') { b.href = '#'; b.style.textDecoration = 'none'; b.setAttribute('role', 'button'); } else b.type = 'button'; b.className = 'wts-b rp-skip'; b.setAttribute('data-rp-nosnap', ''); if (b.tagName === 'A') b.setAttribute('data-label', 'Change Design P'); b.setAttribute('data-pl-go', 'wts_pl_seg' + n + '_dp'); if (b.tagName === 'A') b.setAttribute('aria-label', 'Change Design P'); else b.textContent = 'Change Design P'; l.appendChild(b); });
        KIT.after();
    }
    function _frame(body) {
        var P = G.WTS_pageKit, root = body.firstElementChild && body.querySelector('.pl-tbl') ? body : null; KIT = null; PL_TYP = {}; if (!P || !P.mount || !root || !root.querySelectorAll) return;
        DEFAULT_SEGMENTS.forEach(function (d, i) { var p = 'wts_pl_seg' + i + '_'; PL_TYP[p + 'len'] = d.length_ft; PL_TYP[p + 'pseg'] = d.p_seg_psig; PL_TYP[p + 'tseg'] = d.t_seg_F; PL_TYP[p + 'minspec'] = d.min_spec_WT_in; PL_TYP[p + 'fail'] = d.failure_WT_in; PL_TYP[p + 'dp'] = d.design_p_psig; PL_TYP[p + 'dt'] = d.design_T_F; });
        [].forEach.call(root.querySelectorAll('.fg-item input[type=number]'), function (e) { PL_TYP[e.id] = e.getAttribute('value'); });
        var tb = root.querySelector('.pl-tbl'), src = _$('wts_pl_res').querySelector('table'), LIFE = [5, 6, 7], cell = function (t, h) { var c = document.createElement(t); c.className = 'rp-skip pl-m'; c.setAttribute('data-wts-pane', 'life'); if (h) c.innerHTML = h; return c; };
        tb.classList.add('rt'); if (G.WTS_rowTable) G.WTS_rowTable.names(tb, function (r, i) { return _segName(i); }); [].forEach.call(tb.rows, function (r, k) {
            [].forEach.call(r.cells, function (c, n) { if (n) c.setAttribute('data-wts-pane', LIFE.indexOf(n) >= 0 ? 'life' : 'pipe'); });
            var head = k === 0, i = +r.getAttribute('data-seg-idx'), add = function (key, n) { var c = cell(head ? 'th' : 'td', head ? src.rows[0].cells[n].innerHTML : ''); if (!head) c.setAttribute('data-pl-m', i + '_' + key); return c; };
            var seg = r.cells[0]; MIRROR.forEach(function (key, n) { r.appendChild(add(key, n + 2)); }); r.insertBefore(add('pipe', 1), seg.nextSibling); if (head) { r.cells[1].innerHTML = 'Pipe'; var hn = r.cells.length; r.cells[hn - 4].innerHTML = 'Life<div>to min-spec</div>'; r.cells[hn - 3].innerHTML = 'To failure<div>to failure WT</div>'; r.cells[hn - 1].innerHTML = 'Status'; } else { r.cells[0].classList.add('rt-1'); r.cells[r.cells.length - 1].classList.add('rt-2'); r.querySelector('select[id$=_mat]').closest('td').classList.add('rt-2'); }
            if (!head) [].forEach.call(r.querySelectorAll('input'), function (e) { e.setAttribute(/_(pseg|dp)$/.test(e.id) ? 'data-p' : 'data-w', ''); });
        });
        if (G.WTS_rowTable) G.WTS_rowTable.css(); if (document.head && !_$('wts_pl_css')) { var st = document.createElement('style'); st.id = 'wts_pl_css'; st.textContent = PL_CSS; document.head.appendChild(st); }
        var cards = root.querySelectorAll('.card'), geo = cards[0], sep = cards[cards.length - 1], res = _$('wts_pl_res'); _source();
        KIT = P.mount('pipelife', root, {
            tabs: [{ id: 'life', label: 'Life' }, { id: 'pipe', label: 'Pipe data' }],
            strip: { title: 'Operating Conditions', keys: ['wts_pl_qg', 'wts_pl_sand'], cells: [['wts_pl_qg', 'Gas', 0.5], ['wts_pl_qo', 'Oil', 50], ['wts_pl_qw', 'Water', 50], ['wts_pl_sand', 'Sand', 5], ['wts_pl_sg', 'Gas SG', 0.01], ['wts_pl_osg', 'Oil SG', 0.01]] },
            answers: _answers, rules: _rule,
            left: [{ card: 'Pipe Segments', side: 'right' }, { card: 'Operating Conditions', side: 'right', tab: 'pipe', cols: 2 }],
            short: { wts_pl_dp: 'Sand particle size (µm)', wts_pl_rd: 'Bend radius R/D', wts_pl_gf: 'Geometry factor', wts_pl_c: 'Legacy constant c' },
            gate: [{ ids: ['wts_pl_c'], on: function () { return _$('wts_pl_model').value === 'legacy'; }, why: 'Counts only with the legacy calibrated fit' }, { ids: ['wts_pl_rd', 'wts_pl_gf'], on: function () { return _$('wts_pl_model').value === 'dnv_bend'; }, why: 'Counts only with the DNV pipe bend' },
                { ids: ['wts_pl_dp'], on: function () { return /^(dnv_bend|salama)$/.test(_$('wts_pl_model').value); }, why: 'Counts only with the DNV pipe bend and Salama' }],
            after: function (F) { if (G.WTS_rowTable) G.WTS_rowTable.titles(F.root); var r = G.WTS_pipelife_lastReport, s = _$('wts_pl_status'); if (F.panes && r && s) F.panes.mark('life', s.textContent === 'ATTENTION' ? 'bad' : s.textContent === 'OK' ? null : 'warn'); },
            bar: { take: { sheet: { wts_pl_qg: 'gas', wts_pl_qo: 'oil', wts_pl_qw: 'water' } } }
        }); if (!KIT) return;
        tb.closest('.card').querySelector('.card-title').classList.add('pl-ti'); KIT.root.classList.add('rt-page'); var out = KIT.out, say = document.createElement('div'); say.className = 'rp-skip'; say.innerHTML = '<div class="pl-say" data-pl-say="wts_pl_schnote"></div><div class="pl-say" data-pl-say="wts_pl_matnote"></div>'; out.insertBefore(say, out.firstChild);
        // the result card keeps model line and messages in sight; tiles and table are closed: they stand in the answers and in the rows
        res.querySelector('.card-title').classList.add('wts-vh'); res.classList.add('pl-res'); res.setAttribute('data-wts-pane', 'life'); [res.children[1], res.children[2]].forEach(function (x) { x.classList.add('wts-pane-off'); x.setAttribute('inert', ''); x.setAttribute('aria-hidden', 'true'); });
        [geo, sep].forEach(function (c) { c.style.cssText = 'padding:0;margin:0 0 6px;border:0;background:none'; }); var fo = document.createElement('section'); fo.className = 'wts-fold'; fo.innerHTML = '<button type="button" class="wts-fold-b"><span class="wts-fold-t">Method and limits</span><span class="wts-fold-v"></span></button><div class="wts-fold-p"></div>'; out.appendChild(fo); var about = tb.closest('.card').lastElementChild; if (about && !about.querySelector('table')) fo.lastChild.appendChild(about); fo.lastChild.appendChild(geo); fo.lastChild.appendChild(sep); G.WTS_ui.fold(fo, { key: 'pgk_method' });
        var imp = _$('wts_pl_import'), gone = document.createElement('div'); gone.className = 'rp-skip wts-pane-off'; gone.setAttribute('inert', ''); gone.setAttribute('aria-hidden', 'true'); if (imp) { imp.parentNode.insertBefore(gone, imp); gone.appendChild(imp); }
        KIT.root.addEventListener('change', _refill, true);
        KIT.root.addEventListener('click', function (e) { var b = e.target && e.target.closest ? e.target.closest('[data-pl-go]') : null; if (b) e.preventDefault(); if (b) G.WTS_panes.reveal(_$(b.getAttribute('data-pl-go')), { focus: true, ring: true }); });
        KIT.panes.refresh();
    }
    // Take from ▾, Well Test Simulator: rates, flowing P and T of every segment, and the pipe where its size exists here (as the old button took them)
    function _simValues() {
        // the gas segment of the simulator ends at the gas valve PCV-101; the flare line behind it has its own pressure (flow.flareLine), close to that of the tip: with the separator pressure its gas would be about six times too slow
        var lc = G.WTS_lastCalc; if (!lc || !lc.segs || !lc.inputs) return null; var s = lc.segs, o = {}, inp = lc.inputs, FL = lc.flow && lc.flow.flareLine && isFinite(lc.flow.flareLine.Pin_psig) ? lc.flow.flareLine : null, put = function (id, v, dp) { if (isFinite(v)) o[id] = dp != null ? Number(Number(v).toFixed(dp)) : +v; };
        put('wts_pl_qg', inp.Qg); put('wts_pl_qo', inp.Qo); put('wts_pl_qw', inp.Qw); put('wts_pl_sg', inp.SGg);
        // sand in the gas and sand in the liquid, as one figure per volume of gas; a simulator without sand says nothing about this well
        var sand = lc.flow && lc.flow.sim, lb = sand && inp.Qg > 0 ? (+sand.sand_lbmmscf || 0) + (+sand.sand_pptb || 0) * ((+inp.Qo || 0) + (+inp.Qw || 0)) / 1000 / inp.Qg : 0; o.stays = [];
        if (lb > 0) { put('wts_pl_sand', lb, 2); put('wts_pl_dp', sand.sand_d50_um, 0); } else o.stays.push(['wts_pl_sand', 'Sand production', 'no sand there, this value stays']);
        [[0, s[0], false], [1, s[0], true], [2, s[1], false], [3, s[2], false], [4, s[3], false], [5, s[4], false]].forEach(function (m) {
            var i = m[0], g = m[1], p = 'wts_pl_seg' + i + '_', a = _$(p + 'nps'), b = _$(p + 'sch'), has = function (l, v) { return !!l && [].some.call(l.options, function (x) { return x.value === String(v); }); }; if (!g) return;
            if (i === 5 && FL) { put(p + 'pseg', FL.Pin_psig, 1); put(p + 'tseg', FL.T, 0); } else { put(p + 'pseg', m[2] ? g.Pout : g.P0, 0); put(p + 'tseg', m[2] ? g.Tout : g.T0, 0); }
            if (i >= 1 && has(a, g.nps) && has(b, g.sch) && (a.value !== String(g.nps) || b.value !== String(g.sch))) { o[p + 'nps'] = String(g.nps); o[p + 'sch'] = String(g.sch); put(p + 'meas', getNominalWT(g.nps, g.sch), 3); put(p + 'minspec', getNominalWT(g.nps, g.sch) * 0.875, 3); }
            // a pipe that cannot come along is named
            else if (i >= 1 && !(has(a, g.nps) && has(b, g.sch))) o.stays.push([p + 'nps', _segName(i) + ': pipe', g.nps + '" SCH ' + g.sch + ' is not in the list']);
        }); return o;
    }
    function _source() {
        if (!G.WTS_takeFrom) return; var U = G.WTS_units, WORD = { nps: 'NPS', sch: 'schedule' }, OP = { wts_pl_qg: 'Gas rate', wts_pl_qo: 'Oil / condensate rate', wts_pl_qw: 'Water rate', wts_pl_sg: 'Gas SG', wts_pl_sand: 'Sand production', wts_pl_dp: 'Sand particle size' };
        G.WTS_takeFrom.register({ id: 'pipelife_wts', page: 'wts', label: 'Well Test Simulator', hint: 'rates, sand, flowing P and T, pipe sizes', to: ['pipelife'], ready: function () { return _simValues() ? { ok: true } : { ok: false, why: 'Open the simulator once: it has no result yet' }; },
            rows: function () {
                var o = _simValues() || {}, stays = o.stays || [], txt = function (e, v) { var c = e.getAttribute('data-wts-unit-cat'), f = c && U ? U.format(+v, c) : { value: +v, label: '' }; return e.tagName === 'SELECT' ? String(v) : (G.WTS_perfkit ? G.WTS_perfkit.fmt(+f.value) : String(+Number(f.value).toPrecision(6))) + (f.label ? ' ' + f.label : ''); };
                delete o.stays; return Object.keys(o).map(function (id) { var e = _$(id), m = /^wts_pl_seg(\d+)_(\w+)$/.exec(id), now; _canon(function () { now = e.value; }); return { id: id, label: m ? _segName(+m[1]) + ': ' + (WORD[m[2]] || PL_NAMES[m[2]]) : OP[id], now: txt(e, now), next: txt(e, o[id]), value: o[id] }; }).concat(stays.map(function (x) {
                    var e = _$(x[0]), p = x[0].replace(/nps$/, ''), now; _canon(function () { now = e.value; }); return { id: x[0], label: x[1], now: /_nps$/.test(x[0]) ? now + '" ' + (_$(p + 'sch').value === 'XXS' ? 'XXS' : 'SCH ' + _$(p + 'sch').value) : txt(e, now), next: '', value: null, why: x[2] }; }));
            } });
    }

    // ───────────────────────────────────────────────────────────────
    // Persistence — localStorage + WTS_state.pipelife (project Save)
    // ───────────────────────────────────────────────────────────────
    function _savePipeLifeState() {
        if (typeof document === 'undefined') return;
        var ids = _allInputIds(), vals = {};
        for (var i = 0; i < ids.length; i++) {
            var el = _$(ids[i]);
            if (el) vals[ids[i]] = el.value;
        }
        vals[PL_SRC_KEY] = _dpSrc.join(',');
        try { (typeof WTS_lsSet === 'function' ? WTS_lsSet(PL_LS_KEY, JSON.stringify(vals), { raw: true }) : localStorage.setItem(PL_LS_KEY, JSON.stringify(vals))); } catch (e) {}   /* ls-raw: fallback */
        if (!G.WTS_state || typeof G.WTS_state !== 'object') G.WTS_state = {};
        G.WTS_state.pipelife = { values: vals };
    }

    function _loadPipeLifeState() {
        if (typeof document === 'undefined') return;
        var vals = null;
        try { vals = JSON.parse(localStorage.getItem(PL_LS_KEY) || 'null'); } catch (e) { vals = null; }
        if (!vals && G.WTS_state && G.WTS_state.pipelife && G.WTS_state.pipelife.values) vals = G.WTS_state.pipelife.values;
        if (!vals || typeof vals !== 'object') return;
        var src = String(vals[PL_SRC_KEY] || '').split(',');
        _dpSrc = DEFAULT_SEGMENTS.map(function (d, n) { return (src[n] === 'default' || src[n] === 'typed') ? src[n] : 'stored'; });
        var matNotes = [];
        for (var id in vals) {
            if (!Object.prototype.hasOwnProperty.call(vals, id)) continue;
            var el = _$(id);
            if (!el || vals[id] == null) continue;
            // A saved material key that is no longer in the list (v3.3 renamed two keys to generic names)
            // loads as the segment's default material, with a visible note, never as an unknown key that the
            // compute would treat as eroding carbon steel.
            var mm = /^wts_pl_seg(\d+)_mat$/.exec(id);
            if (mm && DEFAULT_SEGMENTS[+mm[1]] && !Object.prototype.hasOwnProperty.call(MATERIALS, String(vals[id]))) {
                var d = DEFAULT_SEGMENTS[+mm[1]];
                el.value = d.material;
                matNotes.push(d.label.replace('->', '→') + ' → ' + MATERIALS[d.material].label);
                continue;
            }
            el.value = vals[id];
        }
        var mbox = _$('wts_pl_matnote');
        if (mbox) mbox.textContent = matNotes.length ? '⚠ A saved material is not in the current list (materials now use generic names): loaded as the segment default on ' +
            matNotes.join('; ') + '. Check the material of these segments.' : '';
    }

    // Pull solved conditions from the Well Test Simulator (window.WTS_lastCalc,
    // published by calcWTS). WTS segment order: WH→SSV, SSV→Choke,
    // Choke→Heater, Heater→Sep, Sep→Flare, Surge→Atm Tank.
    function _importFromWTS() {
        var msg = _$('wts_pl_import_msg');
        var lc = G.WTS_lastCalc;
        if (!lc || !lc.segs || !lc.inputs) {
            if (msg) { msg.style.color = 'var(--yellow, #d29922)'; msg.textContent = 'Open the Well Test Simulator once so it can solve the flow path, then import.'; }
            return;
        }
        var s = lc.segs, inp = lc.inputs;
        var setV = function (id, v, dp) { var el = _$(id); if (el && isFinite(v)) el.value = (dp != null) ? Number(v).toFixed(dp) : v; };
        setV('wts_pl_qg', inp.Qg); setV('wts_pl_qo', inp.Qo); setV('wts_pl_qw', inp.Qw); setV('wts_pl_sg', inp.SGg);
        // [pipe-life segment idx, WTS segment, use outlet?]
        var map = [[0, s[0], false], [1, s[0], true], [2, s[1], false], [3, s[2], false], [4, s[3], false], [5, s[4], false]];
        for (var i = 0; i < map.length; i++) {
            var idx = map[i][0], sg = map[i][1], out = map[i][2];
            if (!sg) continue;
            // the gas segment of the simulator ends at the gas valve PCV-101; the flare line behind it has its own pressure (flow.flareLine), close to that of
            // the tip: with the separator pressure its gas was about six times too slow (6.5.1)
            var FL = idx === 5 && lc.flow && lc.flow.flareLine && isFinite(lc.flow.flareLine.Pin_psig) ? lc.flow.flareLine : null;
            setV('wts_pl_seg' + idx + '_pseg', FL ? FL.Pin_psig : out ? sg.Pout : sg.P0, FL ? 1 : 0);
            setV('wts_pl_seg' + idx + '_tseg', FL && isFinite(FL.T) ? FL.T : out ? sg.Tout : sg.T0, 0);
            // Only carry pipe size across for rigid segments whose NPS/SCH exist here.
            if (idx >= 2) {
                var npsEl = _$('wts_pl_seg' + idx + '_nps'), schEl = _$('wts_pl_seg' + idx + '_sch');
                var hasOpt = function (sel, v) { if (!sel) return false; for (var k = 0; k < sel.options.length; k++) if (sel.options[k].value === String(v)) return true; return false; };
                if (hasOpt(npsEl, sg.nps) && hasOpt(schEl, sg.sch) &&
                    (npsEl.value !== String(sg.nps) || schEl.value !== String(sg.sch))) {
                    npsEl.value = String(sg.nps); schEl.value = String(sg.sch);
                    // A different pipe makes the old UT reading meaningless —
                    // start from nominal wall for the new size.
                    var measEl = _$('wts_pl_seg' + idx + '_meas');
                    if (measEl) measEl.value = getNominalWT(sg.nps, sg.sch).toFixed(3);
                    _autoFillMinSpec({ target: schEl });
                }
            }
        }
        if (msg) { msg.style.color = 'var(--green, #3fb950)'; msg.textContent = '✓ Imported rates, flowing P/T and pipe sizes from the Well Test Simulator.'; }
        _calcPipeLife();
    }

    // ───────────────────────────────────────────────────────────────
    // Wire all inputs to recompute on change.
    // ───────────────────────────────────────────────────────────────
    function _wirePipeLife() {
        if (typeof document === 'undefined') return;
        var ids = _allInputIds();
        var t = null;
        var fire = function (e) {
            if (KIT && e && e.type === 'input' && (e.isTrusted || typeof e.inputType === 'string')) return;      // 6.6: one calculation per finished entry
            if (t) clearTimeout(t);
            if (KIT && e && e.type === 'change' && (e.isTrusted || (e.detail && e.detail.user))) { t = null; _canon(_calcPipeLife); return; }      // a finished entry: at once, a report made right after it holds its result
            // Timer callbacks run outside any canonical context — open one so
            // tagged inputs read (and _savePipeLifeState stores) imperial values.
            t = setTimeout(function () { t = null; _canon(_calcPipeLife); }, 150);
        };
        for (var k = 0; k < ids.length; k++) {
            var el = _$(ids[k]);
            if (!el) continue;
            // Auto-update min-spec when nps/sch change.
            if (/_sch$/.test(ids[k]) || /_nps$/.test(ids[k])) {
                el.addEventListener('change', _autoFillMinSpec);
            }
            var dpm = /^wts_pl_seg(\d+)_dp$/.exec(ids[k]);
            if (dpm) {
                // was = the source before the edit that is going on: a value typed with a unit and taken back (Esc in the box of
                // 22-units.js) leaves the default a number nobody entered
                (function (n) {
                    var was = _dpSrc[n], bad = false, mark = function (e) {
                        if (e.type === 'change' && !(parseFloat(e.target.value) > 0)) { bad = true; _dpSrc[n] = was; return; }      // refused (0, empty): the value before comes back, and with it where it was from
                        if (bad) { _dpSrc[n] = was; bad = e.type !== 'change'; return; }
                        _dpSrc[n] = 'typed'; if (e.type === 'change') was = 'typed';
                    };
                    el.addEventListener('focus',  function () { was = _dpSrc[n]; });
                    el.addEventListener('input',  mark);
                    el.addEventListener('change', mark);
                    el.addEventListener('wts:entry-undone', function () { _dpSrc[n] = was; fire(); });
                }(+dpm[1]));
            }
            el.addEventListener('input',  fire);
            el.addEventListener('change', fire);
        }
        var imp = _$('wts_pl_import');
        if (imp) imp.addEventListener('click', _importFromWTS);
    }

    function _autoFillMinSpec(ev) {
        var src = ev && ev.target ? ev.target.id : '';
        var m = src.match(/^wts_pl_seg(\d+)_/);
        if (!m) return;
        var idx = parseInt(m[1], 10);
        var npsEl  = _$('wts_pl_seg' + idx + '_nps');
        var schEl  = _$('wts_pl_seg' + idx + '_sch');
        var msEl   = _$('wts_pl_seg' + idx + '_minspec');
        if (!npsEl || !schEl || !msEl) return;
        var nominal = getNominalWT(npsEl.value, schEl.value);
        msEl.value = (nominal * 0.875).toFixed(3);
        // 6.6 (E3.m1): the reading of the old pipe says nothing about the new one, so a size changed by hand starts from the wall of new pipe and says
        // so, with Undo. Stored values and taken ones (which bring their wall) are not touched; the check of the wall in pipelife_segment looks at them.
        var P = G.WTS_perfkit, meas = _$('wts_pl_seg' + idx + '_meas'), mat = _$('wts_pl_seg' + idx + '_mat'), was = NaN;
        if (!meas || !(ev.isTrusted || (ev.detail && ev.detail.user)) || (mat && MATERIALS[mat.value] && !MATERIALS[mat.value].erodes)) return;
        _canon(function () { was = parseFloat(meas.value); });
        if (Math.abs(was - nominal) < 5e-4) return;
        var next = {}; next[meas.id] = nominal.toFixed(3);
        if (P && P.change) P.change(_segName(idx) + ': Measured WT is now ' + _comma(_u(nominal, 'lengthSmall', 3, 'in', 2)) + ', the wall of new pipe. Type your reading.', next, '');
        else meas.value = next[meas.id];
    }

    // ───────────────────────────────────────────────────────────────
    // Read DOM -> compute -> paint results
    // ───────────────────────────────────────────────────────────────
    // v1.8 saves may hold schedule '180' (not an ASME B36.10M schedule) or the
    // old 'XXH' label: map both to XXS and say so on the page (measured and
    // min-spec walls are the user's values and are left as entered).
    function _migrateSchedules() {
        var notes = [];
        for (var i = 0; i < DEFAULT_SEGMENTS.length; i++) {
            var el = _$('wts_pl_seg' + i + '_sch');
            if (!el) continue;
            var n = normSchedule(el.value);
            if (n.sch !== el.value && SCHEDULES['4'][n.sch] != null) {
                el.value = n.sch;
                if (n.migrated === '180') {
                    var npsEl = _$('wts_pl_seg' + i + '_nps');
                    var nom = getNominalWT(npsEl ? npsEl.value : 4, 'XXS');
                    notes.push(DEFAULT_SEGMENTS[i].label.replace('->', '→') + ' (XXS nominal ' +
                        _u(nom, 'lengthSmall', 3, 'in', 2) + ', 87.5 % = ' + _u(nom * 0.875, 'lengthSmall', 3, 'in', 2) + ')');
                }
            }
        }
        if (notes.length) {
            var box = _$('wts_pl_schnote');
            if (box) box.textContent = '⚠ Schedule 180 is not an ASME B36.10M schedule: loaded as XXS on ' + notes.join('; ') +
                '. Check the min-spec wall against the XXS nominal.';
        }
        return notes.length;
    }

    function _readSegmentInputs() {
        var segs = [];
        for (var i = 0; i < DEFAULT_SEGMENTS.length; i++) {
            var d = DEFAULT_SEGMENTS[i];
            var v = function (f) { var el = _$('wts_pl_seg' + i + '_' + f); return el ? el.value : undefined; };
            var dpv = _num(v('dp'), 0);     // blank, 0 or less: no design pressure entered, the default of the row is used
            segs.push({
                key: d.key,
                label: d.label,
                material: v('mat') || d.material,
                nps_in: _num(v('nps'), d.nps_in),
                sch:    v('sch') || d.sch,
                length_ft: _num(v('len'), d.length_ft),
                measured_WT_in: _num(v('meas'), d.measured_WT_in),
                min_spec_WT_in: _num(v('minspec'), d.min_spec_WT_in),
                failure_WT_in:  _num(v('fail'), d.failure_WT_in),
                design_p_psig:  dpv > 0 ? dpv : d.design_p_psig,
                design_T_F:     _num(v('dt'), d.design_T_F),
                design_p_entered: dpv > 0 && (_dpSrc[i] !== 'default' || dpv !== d.design_p_psig),
                design_p_unsure: _dpSrc[i] === 'stored' && dpv === d.design_p_psig,
                // Flowing conditions drive the in-situ gas volume (velocity).
                p_seg_psig:     _num(v('pseg'), d.p_seg_psig),
                t_seg_F:        _num(v('tseg'), d.t_seg_F)
            });
        }
        return segs;
    }

    // A line with its sign in front: the frame shows it over the rows, ✗ first, and the report prints it
    function _sayLine(st, label, text, i) {
        return '<div' + (i == null ? '' : ' data-seg="' + i + '"') + ' style="padding:6px 12px;border-left:3px solid var(--' + (st === 'bad' ? 'red, #f85149' : 'yellow, #d29922') + ');background:rgba(248,81,73,.06);border-radius:4px;margin-bottom:4px;font-size:12px;color:var(--text)">' + (st === 'bad' ? '✗ ' : '⚠ ') +
            (label ? _esc(label.replace('->', '→')) + ': ' : '') + _esc(_comma(text)) + '</div>';
    }

    function _calcPipeLife() {
        if (typeof document === 'undefined') return;
        if (!_$('wts_pl_sand')) return;
        var sand   = _num((_$('wts_pl_sand') || {}).value, 50);
        var c      = _num((_$('wts_pl_c') || {}).value, 300);
        var qg     = _num((_$('wts_pl_qg') || {}).value, 10);
        var qo     = _num((_$('wts_pl_qo') || {}).value, 1000);
        var qw     = _num((_$('wts_pl_qw') || {}).value, 200);
        var sg     = _num((_$('wts_pl_sg') || {}).value, 0.65);
        var osg    = _num((_$('wts_pl_osg') || {}).value, 0.80);
        var model  = ((_$('wts_pl_model') || {}).value) || 'dnv_bend';
        var dpum   = _num((_$('wts_pl_dp') || {}).value, 250);
        var rd     = _num((_$('wts_pl_rd') || {}).value, 1.5);
        var gf     = _num((_$('wts_pl_gf') || {}).value, 1);
        _migrateSchedules();
        var bypEl  = _$('wts_pl_bypass');
        var bypass = bypEl ? (bypEl.value === '1' || bypEl.value === 'true') : false;

        var segIn = _readSegmentInputs();
        var report = pipelife_compute({
            sand_production_lbMMscf: sand,
            c_constant: c,
            gas_rate_MMscfd: qg,
            oil_rate_bpd: qo,
            water_rate_bpd: qw,
            gasSG: sg,
            oilSG: osg,
            erosion_model: model,
            particle_um: dpum, bend_RD: rd, GF: gf,
            bypass_separator: bypass,
            segments: segIn
        });
        G.WTS_pipelife_lastReport = report;
        _savePipeLifeState();
        // Result summary for the Quick Report / project file (values stay the inputs).
        if (G.WTS_state && G.WTS_state.pipelife) {
            var st = G.WTS_state.pipelife, limSeg = null;
            for (var q = 0; q < report.segments.length; q++) if (report.limiting_segment && report.segments[q].key === report.limiting_segment.key) limSeg = report.segments[q];
            st.erosion_model = report.erosion_model; st.erosion_model_label = report.erosion_model_label;
            st.overall_min_life_days = report.overall_min_life_days; st.sand_rate_lbMMscf = report.sand_rate_lbMMscf;
            st.c_constant = report.c_constant;
            st.limiting_segment = limSeg ? { key: limSeg.key, label: limSeg.label, erosion_rate_mils_yr: limSeg.erosion_rate_mils_yr,
                time_to_failure_at_current_days: limSeg.time_to_failure_at_current_days } : null;
            st.segments = report.segments.map(function (x) { return { label: x.label, erosion_rate_mils_yr: x.applicable ? x.erosion_rate_mils_yr : null,
                remaining_service_life_days: x.applicable ? x.remaining_service_life_days : null,
                time_to_failure_at_current_days: x.applicable ? x.time_to_failure_at_current_days : null,
                max_allowable_pressure_psig: x.max_allowable_pressure_psig }; });
        }

        var warnHtml = [], sayHtml = [];
        if (report.no_gas) sayHtml.push(_sayLine('warn', '', 'Sand is entered per volume of gas (' + _ulab('sandLoading', 'lb/MMscf') + ') and there is no gas, so no erosion and no life are worked out. Enter a gas rate above 0.'));
        var set = function (id, txt, color) { var el = _$(id); if (!el) return; el.textContent = txt; if (color !== undefined) el.style.color = color; };
        for (var i = 0; i < report.segments.length; i++) {
            var r = report.segments[i], p = 'wts_pl_seg' + i + '_';
            set(p + 'pipe', r.nps_in + '" ' + (r.sch === 'XXS' ? 'XXS' : 'SCH ' + r.sch) + ' · ' + (_metric() ? _fmt(_uval(r.ID_in, 'lengthSmall'), 1) + ' mm' : _fmt(r.ID_in, 3) + '"'));
            set(p + 'mawp', _mawpTxt(r) + (!r.applicable && r.max_allowable_pressure_psig != null ? ' (your Design P)' : ''));
            for (var g = 0; g < r.messages.length; g++) sayHtml.push(_sayLine(r.messages[g].st, r.label, r.messages[g].text, i));
            if (!r.applicable) {
                set(p + 'vel', '—'); set(p + 'ero', '—');
                set(p + 'rsl', 'N/A (hose)', 'var(--text3)'); set(p + 'ttf', '—');
                if (r.ok_to_operate) set(p + 'stat', r.check_rating ? 'TYPE THE RATING' : 'HOSE', r.check_rating ? 'var(--yellow, #d29922)' : 'var(--text3)'); else set(p + 'stat', 'INSPECT NOW', 'var(--red, #f85149)');
                continue;
            }
            set(p + 'vel', _fmt(_uval(r.mixture_velocity_fps, 'velocity'), 1));
            var eShown = _uval(r.erosion_rate_mils_yr, 'erosionRate');
            set(p + 'ero', r.no_gas || r.above_sound ? '—' : r.erosion_rate_mils_yr > 0 ? (eShown < 0.001 ? eShown.toExponential(2) : _fmt(eShown, eShown < 1 ? 3 : (_metric() ? 3 : 1))) : '0');
            set(p + 'rsl', _formatDays(r.remaining_service_life_days) + (r.life_wall_by_design_p ? ', ' + _wallTxt(r) : ''), r.check_wall && r.remaining_service_life_days >= 90 ? 'var(--yellow, #d29922)' : _lifeColor(r.remaining_service_life_days));      // not green with the wall of another pipe
            set(p + 'ttf', _formatDays(r.time_to_failure_at_current_days), _lifeColor(r.time_to_failure_at_current_days));
            var st = !r.ok_to_operate ? ['INSPECT NOW', 'var(--red, #f85149)']
                   : r.no_gas ? ['ENTER GAS RATE', 'var(--yellow, #d29922)']
                   : r.remaining_service_life_days < 90 ? ['MITIGATE', 'var(--yellow, #d29922)']
                   : r.check_design_pressure ? ['CHECK DESIGN P', 'var(--yellow, #d29922)']
                   : r.check_wall ? ['CHECK WALL', 'var(--yellow, #d29922)']
                   : r.velocity_advisory ? ['HIGH VELOCITY', 'var(--yellow, #d29922)']
                   : ['OK', 'var(--green, #3fb950)'];
            set(p + 'stat', st[0], st[1]);
            if (r.warnings && r.warnings.length) {
                for (var w = 0; w < r.warnings.length; w++) {
                    warnHtml.push('<div data-seg="' + i + '" style="padding:6px 12px;border-left:3px solid ' + (r.ok_to_operate ? 'var(--yellow, #d29922)' : 'var(--red, #f85149)') +
                        ';background:rgba(248,81,73,.06);border-radius:4px;margin-bottom:4px;font-size:12px;color:var(--text2)">' +
                        '<strong style="color:var(--text)">' + _esc(r.label.replace('->', '→')) + ':</strong> ' + _esc(r.warnings[w]) + '</div>');
                }
            }
        }
        var ml = _$('wts_pl_model_line');
        if (ml) ml.textContent = 'Erosion model: ' + report.erosion_model_label +
            (report.erosion_model === 'dnv_bend' ? ' — R/D ' + _fmt(report.bend_RD, 1) + ', GF ' + _fmt(report.GF, 0) + ', particles ' + _fmt(report.particle_um, 0) + ' µm'
             : report.erosion_model === 'salama' ? ' — particles ' + _fmt(report.particle_um, 0) + ' µm, Sm 5.5'
             : report.erosion_model === 'legacy' ? ' — c = ' + _fmt(report.c_constant, 0) + ' (v1.8 screening fit, not a published model)' : '') +
            '; sand ' + _u(sand, 'sandLoading', 1, 'lb/MMscf') + ' × gas rate.';
        var wEl = _$('wts_pl_warns');
        if (wEl) wEl.innerHTML = sayHtml.join('') + warnHtml.join('');

        // Summary KPIs.
        set('wts_pl_lim', report.worst_segment && !report.no_gas ? report.worst_segment.label.replace('->', '→') : '—');
        set('wts_pl_minlife', report.limiting_segment ? _formatDays(report.overall_min_life_days) : '—',
            report.limiting_segment ? _lifeColor(report.overall_min_life_days) : undefined);
        // Never OK while a row has something to look at: ✗ on one row = ATTENTION, else the number of rows with a ⚠ (6.6, p6).
        var bad = report.segments.filter(function (x) { return x.look === 2; }).length, look = report.segments.filter(function (x) { return x.look === 1; }).length;
        set('wts_pl_status', bad ? 'ATTENTION' : report.no_gas ? 'ENTER GAS RATE' : look ? look + ' to look at' : 'OK',
            bad ? 'var(--red, #f85149)' : look ? 'var(--yellow, #d29922)' : 'var(--green, #3fb950)');
        _mirror();
    }

    // Unit flip / standard-conditions change: re-label the unit captions and
    // repaint the results (canonical context → tagged inputs read imperial).
    function _onUnitsOrBasis() {
        if (typeof document === 'undefined' || !_$('wts_pl_sand')) return;
        var caps = document.querySelectorAll ? document.querySelectorAll('[data-pl-unit]') : [];
        for (var i = 0; i < caps.length; i++) {
            caps[i].textContent = _ulab(caps[i].getAttribute('data-pl-unit'), caps[i].getAttribute('data-pl-imp'));
        }
        var b = _$('wts_pl_basis');
        if (b) b.textContent = _basis().label;
        _canon(_calcPipeLife);
    }
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('wts:unit-system-changed', _onUnitsOrBasis);
        document.addEventListener('wts:base-conditions-changed', _onUnitsOrBasis);
    }

    // === SELF-TEST ===

    (function () {
        try {
            var checks = [];
            // DNV bend: linear in sand rate, ∝ U^2.6 (G = 1 for 250 µm in 4")
            var dnv = function (lbd, v) { return G.WTS_sandErosion_compute({ model: 'dnv_bend', sand_lb_d: lbd, v_fps: v, D_in: 4,
                rho_m_lbft3: 3, mu_m_cp: 0.02, particle_um: 250, bend_RD: 1.5, GF: 1 }).E_mm_y; };
            checks.push({ n: 'DNV bend linear in sand', ok: Math.abs(dnv(200, 60) / dnv(100, 60) - 2) < 1e-9 });
            checks.push({ n: 'DNV bend ∝ U^2.6', ok: Math.abs(dnv(100, 120) / dnv(100, 60) - Math.pow(2, 2.6)) < 1e-9 });
            checks.push({ n: 'schedule 180 → XXS', ok: G.WTS_pipelife_normSchedule('180').sch === 'XXS' });
            var rate = G.WTS_erosion_rate_legacy(50, 30, 4, 300);
            checks.push({ n: 'erosion rate > 0', ok: rate > 0 });
            checks.push({ n: 'erosion rate scales with v^2',
                          ok: G.WTS_erosion_rate_legacy(50, 60, 4, 300) > 3 * rate });
            checks.push({ n: 'erosion rate scales with sand load',
                          ok: G.WTS_erosion_rate_legacy(100, 30, 4, 300) > rate * 1.99 &&
                              G.WTS_erosion_rate_legacy(100, 30, 4, 300) < rate * 2.01 });
            checks.push({ n: 'erosion rate inverse-square with D',
                          ok: G.WTS_erosion_rate_legacy(50, 30, 2, 300) > rate * 3.99 &&
                              G.WTS_erosion_rate_legacy(50, 30, 2, 300) < rate * 4.01 });

            var seg = G.WTS_pipelife_segment({
                material: 'A333gr6', schedule_in: 80, nps_in: 4,
                measured_WT_in: 0.39, min_spec_WT_in: 0.34, failure_WT_in: 0.067,
                design_pressure_psig: 5000, design_temp_F: 250,
                sand_rate_lbMMscf: 50, c_constant: 300, mixture_velocity_fps: 30, erosion_model: 'legacy'
            });
            checks.push({ n: 'remaining_life_days > 0',
                          ok: seg.remaining_service_life_days > 0 });
            checks.push({ n: 'time_to_failure > remaining_life',
                          ok: seg.time_to_failure_at_current_days > seg.remaining_service_life_days });
            checks.push({ n: 'erosion rate > 0', ok: seg.erosion_rate_mils_yr > 0 });
            checks.push({ n: 'MAWP > 0', ok: seg.max_allowable_pressure_psig > 0 });

            var hose = G.WTS_pipelife_segment({
                material: 'flexHose', schedule_in: 80, nps_in: 4,
                measured_WT_in: 0.337, min_spec_WT_in: 0.295, failure_WT_in: 0.080,
                design_pressure_psig: 5000, design_temp_F: 250,
                sand_rate_lbMMscf: 50, c_constant: 300, mixture_velocity_fps: 30
            });
            checks.push({ n: 'hose marked not-applicable', ok: hose.applicable === false });

            var full = G.WTS_pipelife_compute({
                sand_production_lbMMscf: 50, c_constant: 300,
                gas_rate_MMscfd: 25, oil_rate_bpd: 2500, water_rate_bpd: 400, gasSG: 0.78,
                segments: [
                    { label: 'SSV->Choke', material: '5L-X52', nps_in: 4, sch: 'XXS', length_ft: 50,
                      measured_WT_in: 0.5, min_spec_WT_in: 0.337, failure_WT_in: 0.024,
                      design_p_psig: 5000, design_T_F: 250, p_seg_psig: 1971, t_seg_F: 100 },
                    { label: 'Choke->Heater', material: 'A333gr6', nps_in: 3, sch: '180', length_ft: 25,
                      measured_WT_in: 0.6, min_spec_WT_in: 0.438, failure_WT_in: 0.024,
                      design_p_psig: 5000, design_T_F: 250, p_seg_psig: 885, t_seg_F: 41 }
                ]
            });
            checks.push({ n: 'overall_min_life is finite', ok: isFinite(full.overall_min_life_days) });
            checks.push({ n: 'limiting_segment populated',
                          ok: !!(full.limiting_segment && full.limiting_segment.label) });
            checks.push({ n: 'segments returned', ok: full.segments.length === 2 });

            // Default-segment + sep dropout test.
            var dflt = G.WTS_pipelife_compute({
                sand_production_lbMMscf: 50, c_constant: 300,
                gas_rate_MMscfd: 25, oil_rate_bpd: 2500, water_rate_bpd: 400, gasSG: 0.78
            });
            // Sep -> Flare segment should see zero sand, so erosion == 0.
            var sepFlare = null;
            for (var i = 0; i < dflt.segments.length; i++) {
                if ((dflt.segments[i].label || '').indexOf('Separator') === 0) sepFlare = dflt.segments[i];
            }
            checks.push({ n: 'sep dropout zeroes sand on Sep->Flare',
                          ok: !sepFlare || sepFlare.sand_rate_applied_lbMMscf === 0 });

            // Stash numbers for the build script to echo.
            G.WTS_pipelife_selfTestResults = {
                checks: checks,
                rate_default: rate,
                seg_default_RSL_days: seg.remaining_service_life_days,
                seg_default_TTF_days: seg.time_to_failure_at_current_days
            };

            var fails = checks.filter(function (c) { return !c.ok; });
            if (fails.length) _err('Pipe Service Life self-test FAILED:', fails);
            else _log('✓ Pipe Service Life self-test passed (' + checks.length + ' checks).');
        } catch (e) {
            _err('Pipe Service Life self-test threw:', e && e.message ? e.message : e);
        }
    })();

})();
