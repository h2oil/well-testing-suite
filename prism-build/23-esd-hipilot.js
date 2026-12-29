// ════════════════════════════════════════════════════════════════════
// WTS — Layer 23 — ESD Hi-Pilot Analysis
//
// PURPOSE
//   Sizes the high-pressure pilot (PSH) setpoint that protects a section
//   between the wellhead and the flare from over-pressuring during the
//   ESD (Emergency Shutdown) response window.
//
//   A test system is split into sections separated by valves
//   (wellhead → SSV → choke → heater → separator → flare). Each section
//   has a rupture disc / relief valve set at or below MAWP (ASME VIII-1
//   UG-134; 110 % of MAWP is the allowable accumulation) AND a hi-pilot
//   set BELOW the RV that fires the ESD when section pressure rises
//   toward the RV setting. When a downstream block fails or the choke
//   plugs (catastrophic backflow), gas accumulates inside the section.
//   The hi-pilot must trigger ESD soon enough that the section never
//   reaches the RV during the ESD response time (typically 5 sec to
//   close all SSVs).
//
// PUBLIC API (all on window.*)
//
//   window.renderESDHiPilot(body)
//       → paints the ESD Hi-Pilot calculator into a host body element
//
//   window.WTS_esdHiPilot_compute(inputs) → result
//       inputs:  {
//           sectionVolume_ft3,  sectionGasTemp_F,
//           gasFlowRate_MMscfd, gasSG, esdResponseTime_s,
//           hiPilotSetting_psig, rdSetting_psig, mawp_psig
//       }
//       result:  {
//           inventoryAtHiPilot_scf, inventoryAtRD_scf,
//           timeToReachRV_s, gasReleasedToAtmosphere_scf,
//           pass:bool, marginSeconds, rationale,
//           notes, error
//       }
//
//   window.WTS_state.esdHiPilot                 — last result, set on Calc
//   window.WTS_esdHiPilot_LOCATIONS             — preset table reference
//
// CONVENTIONS
//   • Single outer IIFE, 'use strict'.
//   • All public symbols on window.WTS_* / window.renderESDHiPilot.
//   • No external dependencies — pure vanilla JS, Math.*.
//   • Defensive against missing inputs — returns a result object with
//     `error` populated rather than throwing.
//   • Field units throughout: psi(g), °F, ft, ft³, sec, MMscfd, scf.
//   • Idempotent — render-> change inputs -> Calculate is a no-op the
//     second time you press Calculate with the same inputs (just rewrites
//     the same result panel).
//
// MODEL (screening-grade)
//
//   Section volume V          (ft³, user input or sum of pipe segments)
//   Inventory at pressure P:
//      V_inv(P) = V · (P + 14.7)/14.7 · 519.67/(T_section + 459.67)   [scf]
//      (ideal gas, Z = 1, at the uniform section temperature, referred to
//       the scf standard of 14.7 psia / 60 °F.)
//   4.8: gasModel 'real' (the page): V_inv(P) = V_std·(P_abs/Z)/P_std with Z
//   from the shared DAK engine (WTS_gaspvt_z) at the section T and gas SG;
//   the Hi-Pilot / RV suggestions are inverted on P/Z. The ideal fill time
//   is reported alongside. It is NOT always the conservative bound: below
//   ≈ 2,000 psia Z < 1 makes the real-gas fill longer than the ideal one,
//   above ≈ 2,500 psia Z > 1 makes it SHORTER (1.8–4.7× at 4,500–9,000 psig).
//   5.0 (audit safety-esd-ideal-default-nonconservative-hp): no gasModel key =
//   'governing' — both are evaluated and the SHORTER fill time (the
//   conservative one) is used, so API callers that omit the key no longer
//   get a non-conservative ideal-gas time at high pressure. 'ideal' and
//   'real' are explicit choices (the page passes 'real').
//
//   Time to fill from HiPilot setting up to RD setting at backflow Q:
//      t_fill = [V_inv(RD) − V_inv(HP)] / (Q · 1e6 / 86400)        [s]
//
//   Gas entering the section during the ESD response:
//      V_in = Q · 1e6 / 86400 · t_response                         [scf]
//   Gas vented through the RV (4.6.2: zero on a PASS — the RV is never
//   reached; before, V_in was reported as vented on a PASS too):
//      V_released = Q · 1e6 / 86400 · max(0, t_response − t_fill)   [scf]
//
//   6.6: the gas in the section warms while it is pressed together, so the
//   pressure rises faster than at constant temperature. Second time
//   (ASSUMPTION: no heat goes to the steel; upper bound of the effect):
//      t_warm = t_fill / k,  k = Cp/Cv of the real gas at the RV pressure
//   (WTS_gaspvt_state; the ideal-gas inventory takes the ideal-gas k).
//
//   Verdict (result.verdict), by the shorter of the two times:
//      'pass'         t_warm > t_response
//      'unsure'       t_fill > t_response ≥ t_warm
//      'fail'         t_fill ≤ t_response
//      'unprotected'  before all these: RV above 105 % of the MAWP, or the
//                     Hi-Pilot above the MAWP. No time can make up for it.
//   result.pass is true for 'pass' only. timeToReachRV_s stays the time at
//   constant temperature; margin and vented gas go by the shorter time.
//
// ════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    var _hasDoc = (typeof document !== 'undefined');
    var _hasWin = (typeof window !== 'undefined');
    var G = _hasWin ? window : (typeof globalThis !== 'undefined' ? globalThis : {});

    // ───────────────────────────────────────────────────────────────
    // Tiny env / formatting helpers
    // ───────────────────────────────────────────────────────────────
    function _isNum(v) { return (typeof v === 'number') && isFinite(v); }
    function _esc(s) {
        if (s == null) return '';
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }
    function _fmt(v, dp) {
        if (!_isNum(v)) return '—';
        var d = (dp == null) ? 2 : dp;
        if (Math.abs(v) >= 1e6) return v.toExponential(3);
        return v.toFixed(d);
    }
    function _fmtInt(v) {
        if (!_isNum(v)) return '—';
        return ((typeof (typeof window !== 'undefined' ? window : globalThis).WTS_fmtNum === 'function') ? (typeof window !== 'undefined' ? window : globalThis).WTS_fmtNum(Math.round(v), 0, 0) : Math.round(v).toLocaleString('en-US'));   // 4.7: the app number format
    }
    // Display in the active unit system (22-units.js). Calcs stay imperial;
    // _u(v, cat, dp, impLabel) formats a canonical value for the screen.
    function _metric() {
        var U = G.WTS_units;
        return !!(U && U.getSystem && U.getSystem() === 'metric' && U.format);
    }
    function _u(v, cat, dp, impLabel, dpMet) {
        if (!_isNum(v)) return '—';
        if (_metric()) { var f = G.WTS_units.format(v, cat); return _fmt(f.value, dpMet == null ? dp : dpMet) + ' ' + f.label; }
        return _fmt(v, dp) + ' ' + impLabel;
    }
    // A limit in the unit on the screen that holds when it is typed back into the field: at most (up = false) is rounded down, at least (up = true) is
    // rounded up. beyond: the exact value itself does not pass yet (t_fill has to be longer than the response time, not equal to it).
    function _lim(v, cat, dp, impLabel, up, beyond) {
        var m = _metric(), x = m ? G.WTS_units.convertCategory(v, cat, 'imperial', 'metric') : v, k = Math.pow(10, dp), e = 1e-7 * Math.max(1, Math.abs(x)) * (beyond ? -1 : 0.01);
        var n = (up ? Math.ceil(x * k - e * k) : Math.floor(x * k + e * k)) / k;
        return { n: n + 0, text: _fmt(n + 0, dp) + ' ' + (m ? G.WTS_units.format(0, cat).label : impLabel) };
    }
    function _uInt(v, cat, impLabel) {
        if (!_isNum(v)) return '—';
        if (_metric()) { var f = G.WTS_units.format(v, cat); return _fmtInt(f.value) + ' ' + f.label; }
        return _fmtInt(v) + ' ' + impLabel;
    }
    function _ulab(cat, impLabel) { return _metric() ? G.WTS_units.format(0, cat).label : impLabel; }
    // Standard (base) conditions of the scf inventory: the app setting, or
    // this page's own 60 °F / 14.7 psia when the setting is "calculator default".
    function _basis() {
        var B = G.WTS_baseConditions;
        if (B && B.resolve) return B.resolve(60, 14.7);
        return { Tb_F: 60, Tb_R: 519.67, Pb_psia: 14.7, label: '60 °F / 14.7 psia', fromSetting: false };
    }
    function _log() {
        if (typeof console !== 'undefined' && console.log) {
            try { console.log.apply(console, arguments); } catch (e) { /* noop */ }
        }
    }
    function _warn() {
        if (typeof console !== 'undefined' && console.warn) {
            try { console.warn.apply(console, arguments); } catch (e) { /* noop */ }
        }
    }

    // Standard atmospheric reference for scf definition.
    var P_ATM = 14.7; // psia
    var T_STD_R = 519.67; // 60 °F in °R — standard temperature of the scf

    // ───────────────────────────────────────────────────────────────
    // Preset locations (section volumes of a typical worksheet; Hi-Pilot at
    // 90 % of MAWP — at least 10 % below it — and the RV at MAWP, ASME VIII-1 UG-134)
    //
    // Each preset only OVERRIDES defaults; user can edit any field
    // afterward in the UI.
    // ───────────────────────────────────────────────────────────────
    var LOCATIONS = {
        choke_us: {
            label: 'Choke US (between SSV and choke)',
            volume_ft3: 0.23,
            temp_F: 23,
            hp_psig: 112,
            rd_psig: 125,
            mawp_psig: 125
        },
        choke_ds: {
            label: 'Choke DS (between choke and heater)',
            volume_ft3: 0.23,
            temp_F: 23,
            hp_psig: 112,
            rd_psig: 125,
            mawp_psig: 125
        },
        heater_tubes: {
            label: 'Heater Tube Bundle',
            volume_ft3: 9.63,
            temp_F: 23,
            hp_psig: 112,
            rd_psig: 125,
            mawp_psig: 125
        },
        heater_shell: {
            label: 'Direct Steam Heater Shell',
            volume_ft3: 292,
            temp_F: 23,
            hp_psig: 112,
            rd_psig: 125,
            mawp_psig: 125
        },
        separator_inlet: {
            label: 'Separator Inlet (gas-phase volume)',
            volume_ft3: 77,
            temp_F: 100,
            hp_psig: 1296,
            rd_psig: 1440,
            mawp_psig: 1440
        },
        custom: {
            label: 'Custom...',
            volume_ft3: 100,
            temp_F: 60,
            hp_psig: 112,
            rd_psig: 125,
            mawp_psig: 125
        }
    };

    // ───────────────────────────────────────────────────────────────
    // Pure compute function — separable for testing + reuse.
    //
    //   Inputs unit-of-measure:
    //     sectionVolume_ft3       ft³
    //     sectionGasTemp_F        °F  (converts section ft³ to scf;
    //                                  60 °F assumed when blank)
    //     gasFlowRate_MMscfd      MMSCFD  (backflow rate)
    //     gasSG                   air = 1 (informational)
    //     esdResponseTime_s       s
    //     hiPilotSetting_psig     psig
    //     rdSetting_psig          psig
    //     mawp_psig               psig
    // ───────────────────────────────────────────────────────────────
    // Inventory function m(P) = P/Z (psia) for the gas model, its inverse and Z itself.
    // 'real': WTS_gaspvt_z (DAK) at the section temperature; ideal gas (Z = 1) when the model is
    // not 'real', the engine is missing or Z cannot be evaluated (a note says so).
    function _zModel(model, sg, tF) {
        var ideal = { model: 'ideal', note: null, z: function () { return 1; }, m: function (p) { return p; }, inv: function (m) { return m; } };
        if (model !== 'real') return ideal;
        var f = G.WTS_gaspvt_z, g = (_isNum(sg) && sg > 0) ? sg : 0.65;
        var zf = function (p) { var r = (typeof f === 'function') ? f({ sg: g, p: Math.max(p, 0.5), t: tF }) : null; return (r && r.ok && r.z > 0) ? r.z : NaN; };
        if (!_isNum(zf(1000)) || !_isNum(zf(14.7))) {
            ideal.note = 'Real-gas Z could not be evaluated here (Gas PVT engine missing or the temperature below its range): ideal gas (Z = 1) used.';
            return ideal;
        }
        var m = function (p) { return p / zf(p); };
        return {
            model: 'real', note: null, z: zf, m: m,
            inv: function (target) {           // m(P) rises monotonically with P for natural gas
                if (!(target > 0)) return 0;
                var lo = 0.5, hi = 30000;
                if (m(hi) < target) return hi;
                for (var k = 0; k < 100; k++) { var mid = 0.5 * (lo + hi); if (m(mid) < target) lo = mid; else hi = mid; }
                return 0.5 * (lo + hi);
            }
        };
    }
    // Cp/Cv for the time with the gas warming up (6.6, ASSUMPTION: no heat to the steel). Real-gas value at the RV pressure from the Gas PVT engine;
    // never below the ideal-gas one (next to the critical point the correlation is not to be trusted downwards). 1.4 where the engine has no answer.
    function _kWarm(real, sg, pAbs, tF) {
        var g = (_isNum(sg) && sg >= 0.55) ? sg : 0.65, st = (typeof G.WTS_gaspvt_state === 'function') ? G.WTS_gaspvt_state(g, pAbs, tF) : null;
        if (!st || !(st.k > 1)) return 1.4;
        return real && st.kReal > st.k ? st.kReal : st.k;
    }
    function compute(inputs) {
        var result = {
            inventoryAtHiPilot_scf: NaN,
            inventoryAtRD_scf: NaN,
            timeToReachRV_s: NaN,
            gasReleasedToAtmosphere_scf: NaN,
            gasEnteringDuringESD_scf: NaN,
            pass: false,
            marginSeconds: NaN,
            rationale: '',
            notes: [],
            error: null
        };

        if (!inputs || typeof inputs !== 'object') {
            result.error = 'No inputs supplied.';
            result.rationale = 'Provide section volume, pressures, and ESD response time.';
            return result;
        }

        var V       = +inputs.sectionVolume_ft3;
        var T_F     = +inputs.sectionGasTemp_F;     // °F → scf conversion
        var Q_MMscf = +inputs.gasFlowRate_MMscfd;
        var SG      = +inputs.gasSG;                 // informational
        var tResp   = +inputs.esdResponseTime_s;
        var HP      = +inputs.hiPilotSetting_psig;
        var RD      = +inputs.rdSetting_psig;
        var MAWP    = +inputs.mawp_psig;

        var problems = [];
        if (!_isNum(V)       || V       <= 0) problems.push('Section volume must be > 0 ' + _ulab('volumeFt3', 'ft³') + '.');
        if (!_isNum(Q_MMscf) || Q_MMscf <= 0) problems.push('Gas backflow rate must be > 0 ' + _ulab('gasRate', 'MMSCFD') + '.');
        if (!_isNum(tResp)   || tResp   <= 0) problems.push('ESD response time must be > 0 s.');
        if (!_isNum(HP)) problems.push('Hi-pilot setting required (' + _ulab('pressureG', 'psig') + ').');
        if (!_isNum(RD)) problems.push('Rupture disc / RV setting required (' + _ulab('pressureG', 'psig') + ').');
        if (_isNum(HP) && _isNum(RD) && HP >= RD) {
            problems.push('Hi-pilot must be set BELOW the RV/RD (currently HP ≥ RD).');
        }
        if (problems.length) {
            result.error = problems.join(' ');
            result.rationale = 'Cannot evaluate — inputs incomplete. ' + result.error;
            return result;
        }

        // Inventory model (ideal gas, Z = 1): standard volume of gas held in
        // V ft³ at P psig and T °F, referred to 14.7 psia / 60 °F (the scf
        // definition):  V_inv(P) = V · (P + 14.7)/14.7 · 519.67/(T + 459.67).
        // The temperature ratio was previously omitted, overstating fill time
        // by ~7 % at 100 °F (non-conservative) and understating it when cold.
        // Base conditions: the standard-conditions setting when chosen (the
        // backflow rate is entered on that basis), else 14.7 psia / 60 °F.
        var bc = _basis(), P_STD = bc.Pb_psia;
        var T_use = (_isNum(T_F) && T_F > -459.67) ? T_F : 60;
        var V_std = V * bc.Tb_R / (T_use + 459.67);   // ft³ at section T → scf basis
        // 4.8 (audit safety-improve-esd-real-gas-and-blowdown): inputs.gasModel 'real' holds the
        // inventory as P/Z with Z from the shared DAK engine (WTS_gaspvt_z, Sutton pseudo-criticals) at
        // the section temperature: V_inv(P) = V_std·(P_abs/Z)/P_std. Absent or 'ideal' = Z = 1 (as before).
        // Z < 1 puts more gas between the Hi-Pilot and the RV, so the real-gas fill time is longer than the
        // ideal one at low pressure but SHORTER above ≈ 2,500 psia (Z > 1); the ideal time is reported
        // alongside. 5.0: no gasModel key = 'governing' — the shorter (conservative) of the two.
        var gmIn = inputs.gasModel, governing = (gmIn !== 'real' && gmIn !== 'ideal');
        var zm = _zModel(governing ? 'real' : gmIn, SG, T_use);
        var tFillIdeal = (V_std * (RD - HP) / P_STD) / (Q_MMscf * 1e6 / 86400);
        var tFillReal = (zm.model === 'real') ? (V_std * (zm.m(RD + P_ATM) - zm.m(HP + P_ATM)) / P_STD) / (Q_MMscf * 1e6 / 86400) : null;
        if (zm.model === 'real' && !isFinite(tFillReal)) {   // 5.0 integration (GUI sweep): Z outside the DAK range → ideal gas, said so
            zm = _zModel('ideal', SG, T_use);
            zm.note = 'Real-gas Z could not be evaluated at these pressures (outside the correlation range): the ideal-gas inventory is used.';
        } else if (governing) {
            if (zm.model === 'real' && !(tFillReal < tFillIdeal)) zm = _zModel('ideal', SG, T_use);
            else if (zm.model !== 'real') zm.note = null;          // engine missing: ideal, as before (no note without a request)
        }
        if (zm.note) result.notes.push(zm.note);
        var inv_HP = V_std * zm.m(HP + P_ATM) / P_STD;
        var inv_RD = V_std * zm.m(RD + P_ATM) / P_STD;

        // Backflow in scf/s (1 MMSCFD = 1e6 scf / 86400 s).
        var qScfS = Q_MMscf * 1e6 / 86400;

        // Time to fill from hi-pilot to RV during catastrophic backflow.
        var tFill = (inv_RD - inv_HP) / qScfS;

        // Gas that flows into the section during the ESD response, and the
        // part of it vented through the RV: only what arrives after the RV
        // setting is reached (t_fill) and before the ESD closes (t_resp).
        var Vin = qScfS * tResp;
        // 6.6: the time with the gas warming up, per inventory model. Without the gasModel key both models are worked out and the shorter time counts.
        var models = [zm], kOf = function (z, rd) { return _kWarm(z.model === 'real', SG, rd + P_ATM, T_use); };
        if (governing && tFillReal != null && isFinite(tFillReal)) models = [_zModel('real', SG, T_use), _zModel('ideal', SG, T_use)];
        var warm = function (hp, rd) { return Math.min.apply(null, models.map(function (z) { return V_std * (z.m(rd + P_ATM) - z.m(hp + P_ATM)) / P_STD / qScfS / kOf(z, rd); })); };
        var tWarm = Math.min(tFill, warm(HP, RD));
        var margin = tWarm - tResp, hasMawp = _isNum(MAWP) && MAWP > 0;
        var rvHigh = hasMawp && RD > MAWP * 1.05 + 0.5, hpHigh = hasMawp && HP > MAWP + 0.5;      // 0.5 psi: a setting typed in whole kPa may equal the MAWP on the screen
        var pass = !rvHigh && !hpHigh && tWarm > tResp;
        var verdict = rvHigh || hpHigh ? 'unprotected' : pass ? 'pass' : tFill > tResp ? 'unsure' : 'fail';
        var Vrel = tWarm > tResp ? 0 : qScfS * (tResp - tWarm);

        result.inventoryAtHiPilot_scf       = inv_HP;
        result.inventoryAtRD_scf            = inv_RD;
        result.timeToReachRV_s              = tFill;
        result.timeToReachRV_warm_s         = tWarm;
        result.verdict                      = verdict;
        result.gasReleasedToAtmosphere_scf  = Vrel;
        result.gasEnteringDuringESD_scf     = Vin;
        result.pass                         = pass;
        result.marginSeconds                = margin;
        result.basis                        = bc;
        result.gasModel                     = zm.model;
        result.gasModelBasis                = governing ? 'governing' : zm.model;   // 5.0: how the model was chosen
        result.timeToReachRV_real_s         = tFillReal;
        result.zAtHiPilot                   = zm.z(HP + P_ATM);
        result.zAtRD                        = zm.z(RD + P_ATM);
        result.timeToReachRV_ideal_s        = tFillIdeal;
        if (governing && zm.model === 'real') {
            result.notes.push('Real-gas Z governs: above ≈ 2,500 psia Z > 1 makes the fill (' + tFill.toFixed(2)
                + ' s) shorter than the ideal-gas time (' + tFillIdeal.toFixed(2) + ' s), so the shorter real-gas time is used.');
        }
        if (zm.model === 'real' && pass && !(tFillIdeal > tResp)) {
            result.notes.push('⚠ The pass rests on real-gas Z: with ideal gas (Z = 1) the RV is reached in '
                + tFillIdeal.toFixed(2) + ' s, within the ' + tResp.toFixed(1) + ' s ESD response. Keep a margin or lower the Hi-Pilot.');
        }

        // Build rationale narrative.
        // The highest Hi-Pilot whose fill time is still longer than the response time (V_std·(m(RV) − m(HP))/P_std = q·t_resp), and the
        // lowest RV that does it at this Hi-Pilot. 6.6: they are said rounded to the safe side, in the unit on the screen (_lim).
        // Both by the time with the gas warming up: that one is the shorter.
        var dM = (qScfS * tResp * P_STD) / V_std;
        var HPstar = Math.min.apply(null, models.map(function (z) { var m = z.m(RD + P_ATM) - dM * kOf(z, RD); return m > 0 ? z.inv(m) - P_ATM : -P_ATM; }));
        var RDstar = HP + 1; while (RDstar < 30000 && !(warm(HP, RDstar) > tResp)) RDstar = HP + 2 * (RDstar - HP);
        for (var lo = HP, it = 0; it < 60; it++) { var mid = 0.5 * (lo + RDstar); if (warm(HP, mid) > tResp) RDstar = mid; else lo = mid; }
        var rvHelps = RDstar <= 15000 && warm(HP, RDstar) > tResp;      // a set pressure beyond every equipment is no advice
        result.hiPilotMaxPass_psig = HPstar;
        var hpLim = _lim(HPstar, 'pressureG', 0, 'psig', false, true), hpMawp = hasMawp ? _lim(0.9 * MAWP, 'pressureG', 0, 'psig', false) : null;
        if (hpMawp && hpMawp.n < hpLim.n) hpLim = hpMawp;
        // the setting to go to: '' when even a pilot at 0 psig trips too late
        // (with the RV above 105 % of the MAWP no pilot setting helps: '' too)
        result.hiPilotAdvice = hpLim.n >= 0 && !rvHigh ? hpLim.text : '';
        var rationale = '';
        if (verdict === 'unprotected') {
            var P = function (v) { return _u(v, 'pressureG', 0, 'psig'); };
            result.unprotected = [];
            if (rvHigh) result.unprotected.push('the RV opens at ' + P(RD) + ', above the section MAWP ' + P(MAWP) + '. The section passes its MAWP before the RV opens.');
            if (hpHigh) result.unprotected.push('the Hi-Pilot trips at ' + P(HP) + ', above the section MAWP ' + P(MAWP) + '.');
            rationale = 'NOT PROTECTED — ' + result.unprotected.join(' Also ') + ' The time to the RV does not count then. '
                + 'Set the RV at or below the MAWP and the Hi-Pilot at ' + _lim(0.9 * MAWP, 'pressureG', 0, 'psig', false).text
                + ' or below (90 % of the MAWP), or correct the MAWP.'
                + (tWarm > tResp ? '' : ' The RV setting would also be reached in ' + tWarm.toFixed(2) + ' s, inside the ' + tResp.toFixed(1) + ' s ESD response.');
        } else if (pass) {
            rationale = 'PASS — at the chosen Hi-Pilot of ' + _u(HP, 'pressureG', 0, 'psig') + ', '
                + 'the section reaches the RV setting in ' + tWarm.toFixed(2)
                + ' s with the gas warming up (' + tFill.toFixed(2) + ' s at constant temperature), leaving a margin of ' + margin.toFixed(2) + ' s above the ESD '
                + 'response time of ' + tResp.toFixed(1) + ' s. '
                + _uInt(Vin, 'gasVolumeStd', 'scf') + ' enters the section during the ESD '
                + 'response; the RV is not reached, so nothing vents.';
        } else {
            // Suggest by how much HP must drop, OR how much tResp must shrink.
            // Solve for HP* such that t_fill_at_HPstar == tResp:
            //   V·(RD+14.7)/14.7 − V·(HPstar+14.7)/14.7 == qScfS · tResp
            //   HPstar = RD − qScfS·tResp·14.7 / V
            // (real gas: the same balance on P/Z, inverted for P)
            // Also solve for RD* such that t_fill at the existing HP gives tResp (both above).

            // v3.1: relief set pressure per ASME VIII-1 UG-134(a) / API 520 Part I §5 — a single
            // relief device is set at or below MAWP; 110 % of MAWP is the allowable
            // ACCUMULATION while relieving, not a set pressure (only a supplemental device of a
            // multiple-device installation may be set up to 105 % of MAWP). The old text
            // suggested raising the RV up to MAWP + 10 %, which is non-conservative.
            var rd_relief = (hasMawp && RD < MAWP - 0.5) ? (' Note also that the RV setting (' + _u(RD, 'pressureG', 0, 'psig')
                + ') is below the section MAWP (' + _u(MAWP, 'pressureG', 0, 'psig')
                + '); raising a single RV up to MAWP is permissible (ASME VIII-1 UG-134).') : '';
            var rdUp = _lim(RDstar, 'pressureG', 0, 'psig', true, true), rdOk = rvHelps && (!hasMawp || rdUp.n <= _lim(MAWP, 'pressureG', 6, 'psig', false).n);
            var rdRaise = rdOk
                ? ', OR raise the RV to ≥ ' + rdUp.text + (hasMawp ? ' (at or below MAWP)' : ' (only if MAWP allows)')
                : !rvHelps ? ' (no RV setting helps)'
                : ' (raising the RV to ' + rdUp.text + ' would put its set pressure above MAWP — not permitted for a single relief device)';

            rationale = (verdict === 'unsure'
                ? 'NOT SURE — at the chosen Hi-Pilot of ' + _u(HP, 'pressureG', 0, 'psig') + ', the section reaches the RV in ' + tFill.toFixed(2)
                    + ' s at constant temperature, but in ' + tWarm.toFixed(2) + ' s when the gas warms up and no heat goes to the steel (assumption). That is'
                : 'FAIL — at the chosen Hi-Pilot of ' + _u(HP, 'pressureG', 0, 'psig') + ', the section reaches the RV in only ' + tFill.toFixed(2)
                    + ' s, or ' + tWarm.toFixed(2) + ' s with the gas warming up, which is')
                + ' shorter than the ' + tResp.toFixed(1) + ' s ESD response: ' + (verdict === 'unsure' ? 'up to ' : 'about ')
                + _uInt(Vrel, 'gasVolumeStd', 'scf') + ' vents through the RV before the ESD closes. '
                + (result.hiPilotAdvice ? 'To pass: drop the Hi-Pilot to ≤ ' + result.hiPilotAdvice + rdRaise + ', '
                    : 'No Hi-Pilot setting is low enough here: even ' + _u(0, 'pressureG', 0, 'psig') + ' trips too late' + (rdOk ? '' : rdRaise) + '. To pass: '
                        + (rdOk ? 'raise the RV to ≥ ' + rdUp.text + (hasMawp ? ' (at or below MAWP)' : ' (only if MAWP allows)') + ', OR ' : ''))
                + (result.hiPilotAdvice ? 'OR ' : '') + 'reduce the ESD response time below ' + (Math.floor(tWarm * (tWarm < 0.1 ? 1e4 : 100) + 1e-9) / (tWarm < 0.1 ? 1e4 : 100)).toFixed(tWarm < 0.1 ? 4 : 2) + ' s.'
                + rd_relief;
        }
        result.rationale = rationale;

        // Engineering notes.
        if (rvHigh) {
            result.notes.push('Caution — RV set pressure (' + _u(RD, 'pressureG', 0, 'psig')
                + ') is above 105 % of MAWP (' + _lim(MAWP * 1.05, 'pressureG', 0, 'psig', false).text
                + '), the highest set pressure ASME VIII-1 UG-134 allows even for a supplemental device. '
                + 'Set a single RV at or below MAWP (110 % of MAWP is the allowable accumulation while relieving, not a set pressure).');
        } else if (_isNum(MAWP) && MAWP > 0 && RD > MAWP + 0.5) {
            result.notes.push('Caution — RV set pressure (' + _u(RD, 'pressureG', 0, 'psig')
                + ') is above MAWP (' + _u(MAWP, 'pressureG', 0, 'psig')
                + '). ASME VIII-1 UG-134 allows this only for a supplemental device of a multiple-device installation '
                + '(up to 105 % of MAWP); a single relief device must be set at or below MAWP.');
        }
        // Hi-Pilot practice: set at least 10 % below MAWP (≤ 90 % of MAWP), so the pilot
        // shuts the well in well before the relief device is challenged.
        result.hiPilotMax_psig = (_isNum(MAWP) && MAWP > 0) ? 0.9 * MAWP : null;
        if (hpHigh) {
            result.notes.push('Caution — Hi-Pilot setting is ABOVE MAWP. Set the Hi-Pilot at least 10 % below MAWP (≤ '
                + _lim(0.9 * MAWP, 'pressureG', 0, 'psig', false).text + ') or re-rate the section.');
        } else if (_isNum(HP) && _isNum(MAWP) && MAWP > 0 && HP > 0.9 * MAWP + 0.5) {
            result.notes.push('Caution — Hi-Pilot (' + _u(HP, 'pressureG', 0, 'psig') + ') is less than 10 % below MAWP ('
                + _u(MAWP, 'pressureG', 0, 'psig') + '). Set it at or below 90 % of MAWP (≤ '
                + _lim(0.9 * MAWP, 'pressureG', 0, 'psig', false).text + ').');
        }
        if (Math.abs(RD - HP) < 5) {
            result.notes.push('Hi-Pilot is within ' + _u(5, 'pressure', 0, 'psi') + ' of the RV setting; small instrument '
                + 'drift could trigger spurious RV lifts. Increase the gap.');
        }
        if (_isNum(T_F) && T_F < -40) {
            result.notes.push('Section temperature below ' + (_metric() ? '−40 °C' : '−40 °F') + ' — verify metallurgy and PSV trim.');
        }
        if (_isNum(SG) && (SG < 0.55 || SG > 1.20)) {
            result.notes.push('Gas specific gravity ' + SG.toFixed(2)
                + ' is outside 0.55–1.20, the range of the gas-gravity pseudo-critical correlation'
                + (zm.model === 'real' ? ' used for Z' : '') + ': verify Z with a composition for atypical gases.');
        }

        return result;
    }
    G.WTS_esdHiPilot_compute = compute;
    G.WTS_esdHiPilot_LOCATIONS = LOCATIONS;
    G.WTS_methods = G.WTS_methods || { queue: [] };
    (G.WTS_methods.register || function (e) { (G.WTS_methods.queue = G.WTS_methods.queue || []).push(e); })({
        key: 'esdhi.fill.warm', module: 'esdhi', title: 'Fill time of a closed section with the gas warming up (time at constant temperature ÷ Cp/Cv)', status: 'assumption', kind: 'assumption',
        source: 'real-gas Cp/Cv at the relief setting (Gas PVT engine); no heat to the steel', test: null, usedBy: ['esdhi'], isDefault: true,
        note: '23-esd-hipilot.js: PASS needs both times longer than the ESD response, NOT SURE when only the one at constant temperature is' });

    // ───────────────────────────────────────────────────────────────
    // Helper — read shared WTS_state to pre-fill SG / Q / temp
    // ───────────────────────────────────────────────────────────────
    // the gas in the chosen section, out of the steady results of the simulator: the same place for the fields as the page opens and for Take from (6.6, p17)
    function _simTemp(loc, wellhead) {
        var L = G.WTS_lastCalc, s = L && L.segs; if (!s || !s.length || !loc) return wellhead; var v = loc === 'choke_ds' ? s[2] && s[2].T0 : /^heater_/.test(loc) ? L.heater && L.heater.Tout : loc === 'separator_inlet' ? s[3] && s[3].Tout : wellhead; return _isNum(+v) && v != null ? Math.round(+v * 10) / 10 : wellhead;
    }
    function _sharedDefaults(loc) {
        var s = (G.WTS_state && typeof G.WTS_state === 'object') ? G.WTS_state : null;
        var out = {};
        if (s) {
            if (_isNum(+s.gasSG))     out.gasSG     = +s.gasSG;
            if (_isNum(+s.gasRate))   out.gasRate   = +s.gasRate;
            if (_isNum(+s.gasTemp_F)) out.gasTemp_F = _simTemp(loc, +s.gasTemp_F);
        }
        return out;
    }

    // ───────────────────────────────────────────────────────────────
    // SVG schematic — wellhead → ESD valve → sand filter → choke
    //   → heater → separator → flare. The selected location is
    //   highlighted in accent colour, with a Hi-Pilot badge.
    //
    //   Returns a complete <svg> string suitable for innerHTML.
    // ───────────────────────────────────────────────────────────────
    function _schematicSVG(activeKey, hpPsig, rdPsig, pass) {
        // 7 stages, evenly spaced.
        var stages = [
            { key: 'wellhead',        label: 'Wellhead' },
            { key: 'choke_us',        label: 'ESD/SSV' },
            { key: 'sand_filter',     label: 'Sand Filter' },
            { key: 'choke_ds',        label: 'Choke' },
            { key: 'heater_shell',    label: 'Heater' },
            { key: 'separator_inlet', label: 'Separator' },
            { key: 'flare',           label: 'Flare' }
        ];
        // Map "heater_tubes" to the heater stage too:
        var activeStage = activeKey;
        if (activeKey === 'heater_tubes') activeStage = 'heater_shell';
        if (activeKey === 'custom')        activeStage = '';

        var W  = 920, H  = 200;
        // pad leaves room for the outer boxes (76 wide) plus the flow arrow
        // beyond the last one — at 40 the arrow was drawn over "Flare".
        var pad = 64;
        var n   = stages.length;
        var step = (W - 2 * pad) / (n - 1);

        var lines = [];
        // Pipe line connecting all stages (runs on to the flow arrow).
        lines.push('<line x1="' + pad + '" y1="100" x2="' + (W - pad + 44) + '" y2="100" '
            + 'stroke="#3d444d" stroke-width="6" stroke-linecap="round"/>');

        // Each stage as a labelled box.
        for (var i = 0; i < n; i++) {
            var cx = pad + i * step;
            var st = stages[i];
            var isActive = (activeStage && st.key === activeStage);
            var fill = isActive ? '#f0883e' : '#21262d';
            var stroke = isActive ? '#d17a2f' : '#3d444d';
            var txtFill = isActive ? '#fff' : '#e6edf3';
            var bw = 76, bh = 36;
            var bx = cx - bw / 2, by = 100 - bh / 2;
            lines.push('<rect x="' + bx + '" y="' + by + '" width="' + bw
                + '" height="' + bh + '" rx="6" fill="' + fill
                + '" stroke="' + stroke + '" stroke-width="2"/>');
            lines.push('<text x="' + cx + '" y="' + (100 + 5)
                + '" font-size="11" font-weight="700" font-family="Segoe UI, sans-serif" '
                + 'text-anchor="middle" fill="' + txtFill + '">' + _esc(st.label) + '</text>');
            // Label below
            lines.push('<text x="' + cx + '" y="' + (100 + bh / 2 + 16)
                + '" font-size="9" fill="#6e7681" text-anchor="middle" '
                + 'font-family="Segoe UI, sans-serif">'
                + _esc(_stageSubLabel(st.key)) + '</text>');
        }

        // Hi-pilot badge floating above the active stage.
        if (activeStage && _isNum(hpPsig)) {
            var idxA = -1;
            for (var k = 0; k < n; k++) if (stages[k].key === activeStage) { idxA = k; break; }
            if (idxA >= 0) {
                var bcx = pad + idxA * step;
                var badgeColor = (pass === true) ? '#3fb950' :
                    (pass === false) ? '#f85149' : '#58a6ff';
                lines.push('<line x1="' + bcx + '" y1="78" x2="' + bcx
                    + '" y2="48" stroke="' + badgeColor + '" stroke-width="2" '
                    + 'stroke-dasharray="3,3"/>');
                var hpTxt = _u(hpPsig, 'pressureG', 0, 'psig');
                if (_isNum(rdPsig)) hpTxt += '  /  RV ' + (_metric() ? _fmt(G.WTS_units.format(rdPsig, 'pressureG').value, 0) : rdPsig.toFixed(0));
                var bw2 = Math.max(110, hpTxt.replace(/ +/g, ' ').length * 6.7 + 16), bh2 = 36;      // both pressures inside their frame
                var bx2 = bcx - bw2 / 2, by2 = 12;
                lines.push('<rect x="' + bx2 + '" y="' + by2 + '" width="' + bw2
                    + '" height="' + bh2 + '" rx="6" fill="#0d1117" stroke="' + badgeColor
                    + '" stroke-width="2"/>');
                lines.push('<text x="' + bcx + '" y="28" font-size="9" font-weight="700" '
                    + 'fill="#8b949e" text-anchor="middle" '
                    + 'font-family="Segoe UI, sans-serif" '
                    + 'text-transform="uppercase">Hi-Pilot</text>');
                lines.push('<text x="' + bcx + '" y="42" font-size="11" font-weight="700" '
                    + 'fill="' + badgeColor + '" text-anchor="middle" '
                    + 'font-family="Courier New, monospace">' + _esc(hpTxt) + '</text>');
            }
        }

        // Flow direction arrow at the right.
        lines.push('<polygon points="' + (W - pad + 42) + ',92 ' + (W - pad + 56) + ',100 '
            + (W - pad + 42) + ',108" fill="#6e7681"/>');

        // Title strip.
        lines.push('<text x="' + (W / 2) + '" y="180" font-size="11" fill="#6e7681" '
            + 'text-anchor="middle" font-family="Segoe UI, sans-serif">'
            + 'Test System Layout — selected section highlighted in orange, '
            + 'Hi-Pilot setpoint shown above</text>');

        return '<svg viewBox="0 0 ' + W + ' ' + H + '" xmlns="http://www.w3.org/2000/svg" '
            + 'style="width:auto;max-width:100%;height:auto;display:block;margin:0 auto">'
            + lines.join('')
            + '</svg>';
    }
    function _stageSubLabel(key) {
        switch (key) {
            case 'wellhead':        return 'WHCV';
            case 'choke_us':        return 'SSV';
            case 'sand_filter':     return 'Filter';
            case 'choke_ds':        return 'Bean';
            case 'heater_shell':    return 'Shell + tubes';
            case 'separator_inlet': return '3-phase sep.';
            case 'flare':           return 'Flare tip';
            default:                return '';
        }
    }

    // ───────────────────────────────────────────────────────────────
    // RENDERER — paints the calculator into the host body element.
    // The SPA's router calls this with body = #pgBody div.
    // ───────────────────────────────────────────────────────────────
    function renderESDHiPilot(body) {
        if (!_hasDoc) return;
        // Guard on the element, not its content — the router clears
        // body.innerHTML to '' before calling us, so a falsy-innerHTML check
        // made this page render blank every time it was opened.
        if (!body || typeof body.innerHTML !== 'string') return;

        // Set page title / sub if the host header exists.
        var pgT = document.getElementById('pgTitle');
        var pgS = document.getElementById('pgSub');
        if (pgT) pgT.textContent = 'ESD Hi-Pilot Analysis';
        if (pgS) pgS.textContent = 'Sizes the hi-pilot setpoint to limit atmospheric gas '
            + 'release during ESD response.';

        var shared = _sharedDefaults('heater_shell');
        var defaultPreset = LOCATIONS.heater_shell;
        var sgDefault    = _isNum(shared.gasSG)     ? shared.gasSG     : SHEET.sg;
        var qDefault     = _isNum(shared.gasRate)   ? shared.gasRate   : SHEET.q;
        var tempDefault  = _isNum(shared.gasTemp_F) ? shared.gasTemp_F : defaultPreset.temp_F;

        // Build location <option> tags.
        var locKeys = ['choke_us', 'choke_ds', 'heater_tubes', 'heater_shell',
                       'separator_inlet', 'custom'];
        var locOpts = '';
        for (var i = 0; i < locKeys.length; i++) {
            var k = locKeys[i];
            var lbl = LOCATIONS[k].label;
            var sel = (k === 'heater_shell') ? ' selected' : '';
            locOpts += '<option value="' + _esc(k) + '"' + sel + '>' + _esc(lbl) + '</option>';
        }

        body.innerHTML =
            '<div id="wts_esdhi_root" style="display:flex;flex-direction:column;gap:14px">'
          + '  <div class="info-bar">'
          + '    Hi-Pilot (PSH) sizing for ESD protection. Computes the time the section '
          + '    takes to reach the RV setting under catastrophic backflow, and compares '
          + '    that against the ESD response window. Two times are worked out: at constant '
          + '    section temperature, and with the gas warming up while it is pressed together '
          + '    (assumption: no heat to the steel). PASS needs both to be long enough. '
          + '    Screening calc: the time shown is for real gas (Z by DAK), with the ideal-gas '
          + '    time beside it.'
          + '  </div>'
          + '  <div class="cols-2">'
          + '    <div>'
          + '      <div class="card">'
          + '        <div class="card-title">Inputs</div>'
          + '        <div class="fg">'
          + '          <div class="fg-item" style="grid-column:1/-1">'
          + '            <label>Pre-set Location</label>'
          + '            <select id="wts_esdhi_loc">' + locOpts + '</select>'
          + '            <span style="font-size:10px;color:var(--text3);margin-top:4px">'
          + '              Picks typical worksheet values — every field is editable below.'
          + '            </span>'
          + '          </div>'
          + '          <div class="fg-item">'
          + '            <label>Section Volume (ft³)</label>'
          + '            <input type="number" id="wts_esdhi_volume" value="'
          +              defaultPreset.volume_ft3 + '" step="0.01" min="0">'
          + '          </div>'
          + '          <div class="fg-item">'
          + '            <label>Section Gas Temp (°F)</label>'
          + '            <input type="number" id="wts_esdhi_temp" value="'
          +              tempDefault + '" step="1">'
          + '          </div>'
          + '          <div class="fg-item">'
          + '            <label>Gas Backflow Rate (MMscfd)</label>'
          + '            <input type="number" id="wts_esdhi_q" value="'
          +              qDefault + '" step="0.1" min="0">'
          + '          </div>'
          + '          <div class="fg-item">'
          + '            <label>Gas Specific Gravity</label>'
          + '            <input type="number" id="wts_esdhi_sg" value="'
          +              sgDefault + '" step="0.01" min="0.5" max="1.5">'
          + '          </div>'
          + '          <div class="fg-item">'
          + '            <label for="wts_esdhi_hp">Hi-Pilot Setting (psig)</label>'
          + '            <input type="number" id="wts_esdhi_hp" title="Set at least 10 % below MAWP (≤ 90 % of MAWP)" value="'
          +              defaultPreset.hp_psig + '" step="1" min="0">'
          + '          </div>'
          + '          <div class="fg-item">'
          + '            <label>Rupture Disc / RV Setting (psig)</label>'
          + '            <input type="number" id="wts_esdhi_rd" value="'
          +              defaultPreset.rd_psig + '" step="1" min="0">'
          + '          </div>'
          + '          <div class="fg-item">'
          + '            <label>Section MAWP (psig)</label>'
          + '            <input type="number" id="wts_esdhi_mawp" value="'
          +              defaultPreset.mawp_psig + '" step="1" min="0">'
          + '          </div>'
          + '          <div class="fg-item">'
          + '            <label>ESD Response Time (s)</label>'
          + '            <input type="number" id="wts_esdhi_tresp" value="5" '
          +              'step="0.1" min="0.1">'
          + '          </div>'
          + '        </div>'
          + '        <div id="wts_esdhi_src" style="font-size:11px;color:var(--text3);margin-top:6px"></div>'
          + '        <div class="btn-row">'
          + '          <button class="btn btn-primary" id="wts_esdhi_calc">'
          + '            ▶ Calculate'
          + '          </button>'
          + '          <button class="btn btn-secondary" id="wts_esdhi_reset">'
          + '            ↺ Reset to Preset'
          + '          </button>'
          + '        </div>'
          + '      </div>'
          + '    </div>'
          + '    <div>'
          + '      <div class="card">'
          + '        <div class="card-title">Results</div>'
          + '        <div id="wts_esdhi_results">'
          + '          <p style="color:var(--text3);font-size:12px">'
          + '            Press <strong>Calculate</strong> to evaluate the Hi-Pilot setpoint.'
          + '          </p>'
          + '        </div>'
          + '      </div>'
          + '    </div>'
          + '  </div>'
          + '  <div class="card">'
          + '    <div class="card-title">System Layout</div>'
          + '    <div id="wts_esdhi_svg">' + _schematicSVG('heater_shell',
                       defaultPreset.hp_psig, defaultPreset.rd_psig, null) + '</div>'
          + '  </div>'
          + '</div>';

        // ── Wire up location dropdown ──
        var elLoc = document.getElementById('wts_esdhi_loc');
        if (elLoc) {
            elLoc.addEventListener('change', function (e) {
                _preset(elLoc.value, e && (e.isTrusted || (e.detail && e.detail.user)) ? _loc : null);
                _redrawSVG();
            });
        }

        // Reset button — re-applies the currently-selected preset.
        var elReset = document.getElementById('wts_esdhi_reset');
        if (elReset) {
            elReset.addEventListener('click', function () {
                var k = elLoc ? elLoc.value : 'heater_shell';
                _preset(k, k);
                _onCalculate();
            });
        }

        // Re-draw schematic on relevant input changes.
        var redrawIds = ['wts_esdhi_hp', 'wts_esdhi_rd', 'wts_esdhi_loc'];
        for (var ri = 0; ri < redrawIds.length; ri++) {
            var elR = document.getElementById(redrawIds[ri]);
            if (elR) {
                elR.addEventListener('input', _redrawSVG);
                elR.addEventListener('change', _redrawSVG);
            }
        }

        // Calculate button.
        var elCalc = document.getElementById('wts_esdhi_calc');
        if (elCalc) {
            elCalc.addEventListener('click', _onCalculate);
        }

        // 4.6.2: results follow the inputs — recalculated on every edit and (host
        // PAGE_HOOKS.esdhi → WTS_pageRecalc.esdhi) after a reload or a project
        // open; they used to stay blank there until Calculate was pressed. A
        // first open with nothing saved still waits for Calculate.
        var root = document.getElementById('wts_esdhi_root');
        if (_mountKit(root)) { _srcLine(); return; }
        if (root && typeof root.addEventListener === 'function') {
            var onEdit = function (e) {
                var id = (e && e.target && e.target.id) || '';
                if (id.indexOf('wts_esdhi_') === 0) { _srcLine(); _onCalculate(); }
            };
            root.addEventListener('input', onEdit);
            root.addEventListener('change', onEdit);
        }
        _srcLine();
    }
    G.renderESDHiPilot = renderESDHiPilot;
    // ── the line of equipment on the screen (6.6; also ESD Lo-Pilot and Liquid Line / RO): boxes that go to a second row on a narrow page, letters
    //    of 11 px everywhere. The drawing of the report stays what it was, out of sight. items: [{name, sub, on, st, top: [lines], tap: {name, on}}] ──
    var FLOW_CSS = '.fs{display:grid;grid-template-columns:repeat(auto-fit,minmax(70px,1fr));align-items:end;gap:8px 0;padding:2px 14px 4px;overflow:hidden}.fs-i{display:flex;flex-direction:column;min-width:0;padding:0 5px;font-size:11px;line-height:14px;text-align:center}' +
        '.fs-b{position:relative;display:block}.fs-b::before{content:"";position:absolute;left:-5px;right:-5px;top:12px;height:3px;background:var(--text3)}.fs-i:first-child .fs-b::before{left:50%}.fs-i:last-child .fs-b::before{right:50%}.fs-i+.fs-i .fs-b::after{content:"";position:absolute;left:-6px;top:9px;border:5px solid transparent;border-left:6px solid var(--text2);border-right:0}' +
        '.fs-b>b{position:relative;display:block;padding:6px 1px;border:1px solid var(--border);border-radius:5px;background:var(--bg3);color:var(--text);font-weight:600;white-space:nowrap}.fs-i.is-on b{background:var(--accent);border-color:var(--accent);color:#0d1117}.fs-i.is-ok b{border-color:var(--green)}.fs-i.is-bad b{border-color:var(--red);color:var(--red)}.fs-s{color:var(--text2);margin-top:3px;white-space:nowrap;min-height:14px}' +
        '.fs-t{align-self:center;width:max-content;margin-bottom:9px;padding:3px 6px;border:1px solid var(--blue);border-radius:5px;color:var(--text);position:relative;font-weight:600}.fs-t::after{content:"";position:absolute;left:50%;top:100%;height:9px;border-left:2px dashed var(--blue)}.fs-t.is-ok,.fs-t.is-ok::after{border-color:var(--green)}.fs-t.is-bad,.fs-t.is-bad::after{border-color:var(--red)}' +
        '.fs-p{align-self:flex-start;margin:0 0 -14px -6px;padding:0 0 16px 4px;border-left:2px solid var(--text2);color:var(--text2);position:relative;z-index:1}.fs-p.is-on{border-color:var(--accent);color:var(--accent);font-weight:700}.fs-c{font-size:12px;line-height:16px;color:var(--text2);margin:2px 14px 0;text-align:left}.fs-from{font-size:12.5px;line-height:17px;color:var(--text2);margin:0 0 8px}.fs-from:empty{display:none}';
    function _flow(items, say, min) {
        if (_hasDoc && document.head && !document.getElementById('wts_flow_css')) { var s = document.createElement('style'); s.id = 'wts_flow_css'; s.textContent = FLOW_CSS; document.head.appendChild(s); }
        var cls = function (x) { return x ? ' is-' + x : ''; }, subs = items.some(function (x) { return x.sub; });
        return '<div class="fs"' + (min ? ' style="grid-template-columns:repeat(auto-fit,minmax(' + min + 'px,1fr))"' : '') + ' role="img" aria-label="' + _esc(items.map(function (x) { return x.name + (x.sub ? ' ' + x.sub : '') + (x.tap && x.tap.on ? ', ' + x.tap.name + ' chosen' : '') + (x.top ? ', ' + x.top.join(', ') : ''); }).join(' → ')) + '">' + items.map(function (x) {
            return '<div class="fs-i' + (x.on ? ' is-on' : '') + cls(x.st) + '">' + (x.top ? '<div class="fs-t' + cls(x.topSt) + '">' + x.top.map(_esc).join('<br>') + '</div>' : '') + (x.tap ? '<div class="fs-p' + (x.tap.on ? ' is-on' : '') + '">' + _esc(x.tap.name) + '</div>' : '') +
                '<div class="fs-b"><b>' + _esc(x.name) + '</b></div>' + (subs ? '<div class="fs-s">' + _esc(x.sub || '') + '</div>' : '') + '</div>'; }).join('') + '</div>' + (say ? '<div class="fs-c">' + _esc(say) + '</div>' : '');
    }
    // the drawing for the report goes out of sight, the line of equipment takes its place
    function _flowHost(svgBox) {
        svgBox.classList.add('wts-pane-off'); svgBox.setAttribute('inert', ''); svgBox.setAttribute('aria-hidden', 'true');
        var d = document.createElement('div'); d.className = 'fs-host rp-skip'; d.setAttribute('data-rp-nosnap', ''); svgBox.parentNode.insertBefore(d, svgBox.nextSibling); return d;
    }
    // do a location of this page and one of ESD Lo-Pilot mean the same trapped section? (own locations: only the user knows, so the value is offered)
    function _sameSection(hi, lo) { return hi === 'custom' || lo === 'custom' ? true : hi === 'choke_us' ? lo === 'downstreamSSV' || lo === 'upstreamChoke' : hi === 'choke_ds' && lo === 'upstreamHeaterChoke'; }
    if (_hasWin) G.WTS_flowLine = { html: _flow, host: _flowHost, sameSection: _sameSection };
    var _strip = null, _from = null;
    function _drawStrip(key, hp, rd, pass) {
        if (!_strip) return; var at = key === 'heater_tubes' ? 'heater_shell' : key, P = function (v) { return _u(v, 'pressureG', 0, 'psig'); };
        _strip.innerHTML = _flow([['wellhead', 'Wellhead'], ['choke_us', 'ESD/SSV'], ['sand_filter', 'Sand filter'], ['choke_ds', 'Choke'], ['heater_shell', 'Heater'], ['separator_inlet', 'Separator'], ['flare', 'Flare']].map(function (x) {
            var on = x[0] === at, it = { name: x[1], sub: _stageSubLabel(x[0]).replace(' sep.', '').replace(' + ', '/'), on: on }; if (on && _isNum(hp)) { it.top = ['Hi-pilot ' + P(hp)].concat(_isNum(rd) ? ['RV ' + P(rd)] : []); it.topSt = pass === true ? 'ok' : pass === false ? 'bad' : ''; } return it; }));
    }
    // whose numbers these are, as long as nobody typed one: the verdict of a preset is not that of the own well
    function _sayFrom(i) {
        if (!_from) return; var l = document.getElementById('wts_esdhi_loc'), p = l && LOCATIONS[l.value], near = function (a, b) { return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)); };
        var own = !p || l.value === 'custom' || !near(i.sectionVolume_ft3, p.volume_ft3) || !near(i.hiPilotSetting_psig, p.hp_psig) || !near(i.rdSetting_psig, p.rd_psig) || !near(i.mawp_psig, p.mawp_psig) || !near(i.gasFlowRate_MMscfd, SHEET.q) || !near(i.gasSG, SHEET.sg) || !near(i.esdResponseTime_s, 5);
        _from.textContent = own ? '' : 'Values of the preset "' + p.label.replace(/ *\(.*$/, '') + '", not of your well. Type your own.';
    }

    // ── the form of the page (6.6: WTS_pageKit, docs/UI-PLAN.md chapter 5) ──
    var _loc = 'heater_shell';                         // the location before a choice in the list, for Undo
    var _res = null;                                   // the result on the page
    var _way = null;                                   // {was: the own values, now: those of the preset over them}
    var PRESET_IDS = ['wts_esdhi_loc', 'wts_esdhi_volume', 'wts_esdhi_temp', 'wts_esdhi_hp', 'wts_esdhi_rd', 'wts_esdhi_mawp'];
    // the values of a preset go into the fields; a person gets all that stood there back with Undo (before = the location of that moment)
    function _preset(key, before) {
        var K = G.WTS_perfkit, ui = G.WTS_ui, was = before !== null && K && ui ? K.vals(PRESET_IDS) : null;
        if (was) { was.wts_esdhi_loc = before; if (_way && PRESET_IDS.every(function (id) { return was[id] === _way.now[id]; })) was = _way.was; }      // one preset after the other: Undo leads back to the own values
        _applyPresetToInputs(key); _loc = key; if (!was) return;
        var now = K.vals(PRESET_IDS); _way = { was: was, now: now }; var same = PRESET_IDS.every(function (id) { return String(now[id]) === String(was[id]); }), name = LOCATIONS[key] ? LOCATIONS[key].label.replace(/ *\(.*$|\.+$/g, '') : key;
        if (same) { ui.done('The fields hold the values of the preset'); return; }
        ui.done('Preset ' + name + ' is in the fields', { undo: function () { _way = null; K.put(was); _loc = was.wts_esdhi_loc; _srcLine(); _redrawSVG(); } });
    }
    G.calcESDHiPilot = function () { if (document.getElementById('wts_esdhi_root')) { _srcLine(); _onCalculate(); } };
    var CSS = '.main:is([data-w=xl],[data-w=l],[data-w=m]) #wts_esdhi_results{columns:2 270px;column-gap:10px}.main[data-w] #wts_esdhi_results>*{break-inside:avoid}.main[data-w] #wts_esdhi_results>:first-child:not(.val-error){column-span:all}' +
        '#wts_esdhi_root .pgk-say ul{margin:0 0 0 16px;padding:0}#wts_esdhi_root .pgk-scroll>table{margin:0 0 8px!important}#wts_esdhi_root #wts_esdhi_src{line-height:1.35}#wts_esdhi_root #wts_esdhi_src:empty{display:none}#wts_esdhi_results{margin-bottom:8px}#wts_esdhi_root .dtable{display:table;width:100%}#wts_esdhi_root .dtable :is(td,th){padding:3px 8px}#wts_esdhi_root .dtable td:last-child{text-align:right}#wts_esdhi_root .wts-out>.card{padding:6px 12px 4px}#wts_esdhi_root .wts-out>.card>.card-title{margin-bottom:2px;padding-bottom:4px}#wts_esdhi_root .wts-line>.fg-item.pgk-long{grid-template-columns:52px minmax(0,1fr)}';
    function _css() { if (!_hasDoc || !document.head || !document.createElement || document.getElementById('wts_esdhi_css')) return; var s = document.createElement('style'); s.id = 'wts_esdhi_css'; s.textContent = CSS; document.head.appendChild(s); }
    function _mountKit(root) {
        var P = G.WTS_pageKit; _strip = _from = null; if (!P || !root || !root.querySelectorAll) return false; _way = null;
        root.removeAttribute('style'); _css(); _strip = _flowHost(document.getElementById('wts_esdhi_svg')); _from = document.createElement('div'); _from.className = 'fs-from rp-skip'; _from.setAttribute('data-rp-nosnap', '');
        _res = null; var st = function () { return _res && !_res.error ? _res : null; }, _why = function () { return [].slice.call(document.querySelectorAll('#wts_esdhi_results strong')).filter(function (x) { return x.textContent === 'Rationale'; }).map(function (x) { return x.parentNode; })[0]; };
        var _noMawp = function () { var v; G.WTS_units && G.WTS_units.runCanonical ? G.WTS_units.runCanonical(function () { v = _readNum('wts_esdhi_mawp'); }) : (v = _readNum('wts_esdhi_mawp')); return !(v > 0); };
        // the temperature of the gas in the chosen section, out of the steady results of the simulator (6.6): never that of the wellhead behind the choke
        // The row of the box names the place the value is from (data-take)
        var at = function () { var l = document.getElementById('wts_esdhi_loc'); return l ? l.value : ''; }, tOf = function (place, v) { document.getElementById('wts_esdhi_temp').setAttribute('data-take', 'Section gas temperature' + (place ? ' (' + place + ')' : '')); return v; };
        var simT = function (g) { var k = at(), L = G.WTS_lastCalc, h = L && L.heater; return k === 'choke_ds' ? tOf('behind the choke', g.t2) : /^heater_/.test(k) ? tOf('heater outlet', h && _isNum(+h.Tout) ? Math.round(+h.Tout * 10) / 10 : null) : k === 'separator_inlet' ? tOf('at the separator', g.tarr) : tOf('wellhead', g.wht); };
        var F = P.mount('esdhi', root, {
            live: [['calcESDHiPilot', 'wts_esdhi_results']], columns: false,
            left: [{ ids: ['wts_esdhi_loc'] }, { head: 'Section and gas', ids: ['wts_esdhi_volume', 'wts_esdhi_temp', 'wts_esdhi_q', 'wts_esdhi_sg'] },
                { head: 'Settings', ids: ['wts_esdhi_hp', 'wts_esdhi_rd', 'wts_esdhi_mawp', 'wts_esdhi_tresp'], el: '#wts_esdhi_src' }],
            short: { wts_esdhi_loc: 'Location', wts_esdhi_rd: 'RV / rupture disc setting' },
            rules: { wts_esdhi_volume: ['Section volume', 0, Infinity, '', { above: true }], wts_esdhi_temp: ['Section gas temperature', -459.6, Infinity], wts_esdhi_q: ['Gas backflow rate', 0, Infinity, '', { above: true }], wts_esdhi_sg: ['Gas gravity', 0.5, 1.5],
                wts_esdhi_hp: ['Hi-pilot setting', 0, Infinity], wts_esdhi_rd: ['RV setting', 0, Infinity], wts_esdhi_mawp: ['Section MAWP', 0, Infinity, '', { blank: true }], wts_esdhi_tresp: ['ESD response time', 0, Infinity, 's', { above: true }] },
            fold: [['Method and limits', '.info-bar']],
            answers: function () {
                var r = st(); if (!r) return [{ label: 'Hi-pilot', value: '—' }, { label: 'Highest setting', value: '—' }, { label: 'Time to reach RV, warm', value: '—' }, { label: 'Margin', value: '—' }, { label: 'Gas through the RV', value: '—' }];
                // a pass is green only when nothing is left to look at: every note except the plain information on Z, and settings nobody compared with a MAWP
                var V = { pass: ['PASS', 'ok'], unsure: ['NOT SURE', 'warn'], fail: ['FAIL', 'bad'], unprotected: ['NOT PROTECTED', 'bad'] }[r.verdict], s = V[1], sT = r.pass ? 'ok' : r.marginSeconds > 0 ? null : r.verdict === 'unsure' ? 'warn' : 'bad', look = _noMawp() || r.notes.some(function (x) { return !/^Real-gas Z governs/.test(x); });
                return [{ label: 'Hi-pilot', value: V[0], st: r.pass && look ? 'warn' : s, title: r.pass && look ? 'It passes, with something to look at: see the notes' : '', at: '#wts_esdhi_results>:first-child' },
                    { label: 'Highest setting', value: r.hiPilotAdvice || 'none passes', st: r.hiPilotAdvice ? null : 'bad', title: 'The highest hi-pilot that still passes with these values' + (_noMawp() ? '; no MAWP given' : ', and at most 90 % of the MAWP'), at: _why }, { label: 'Time to reach RV, warm', value: _fmt(r.timeToReachRV_warm_s, 2) + ' s', st: sT, title: 'With the gas warming up; ' + _fmt(r.timeToReachRV_s, 2) + ' s at constant temperature' }, { label: 'Margin', value: _fmt(r.marginSeconds, 2) + ' s', st: sT },
                    { label: 'Gas through the RV', value: _uInt(r.gasReleasedToAtmosphere_scf, 'gasVolumeStd', 'scf'), st: r.gasReleasedToAtmosphere_scf > 0 ? 'bad' : null }]; },
            checks: function () { return st() && _noMawp() ? [{ st: 'warn', text: 'MAWP not given: the settings are not checked against it.' }] : []; },
            bar: {
                take: { sim: { wts_esdhi_q: 'gas', wts_esdhi_temp: simT, wts_esdhi_sg: 'sg' }, sheet: { wts_esdhi_q: 'gas' },
                    flowline: { label: 'Flowline Pressure Drop', hint: 'gas rate, gravity, temperature', why: 'Nothing was entered there yet', get: function () { var f = P.saved('flowline'); return f.fl_qg == null ? null : f; }, map: { wts_esdhi_q: 'fl_qg', wts_esdhi_sg: 'fl_sgg', wts_esdhi_temp: function (f) { return at() === 'choke_ds' || at() === 'custom' ? tOf('behind the choke', f.fl_t0) : tOf('', null); } } },      // that page has the temperature behind the choke
                    esdlo: { label: 'ESD Lo-Pilot', hint: 'gas gravity and temperature', why: 'Nothing was entered there yet', get: function () { var f = P.saved('esdlo'); return f.wts_esdlo_sg == null ? null : f; }, map: { wts_esdhi_sg: 'wts_esdlo_sg', wts_esdhi_temp: function (f) { return tOf('section of the lo-pilot', _sameSection(at(), f.wts_esdlo_location) ? f.wts_esdlo_temp : null); } } } },
                tools: [{ id: 'wts_esdhi_preset', label: 'Reset to preset', title: 'Puts the values of the chosen location back into volume, temperature and pressures', run: function () { document.getElementById('wts_esdhi_reset').click(); } }]
            },
            // the table "Inputs" repeats the eight fields beside it: closed, in the report
            after: function (F) { var t = F.res[0].querySelector('table'); if (t && /^Inputs/.test(t.textContent.trim())) { t = t.closest('.pgk-scroll') || t; t.classList.add('wts-pane-off'); t.setAttribute('inert', ''); t.setAttribute('aria-hidden', 'true'); } }
        });
        if (F && F.out) F.out.insertBefore(_from, F.out.firstChild);
        return !!F;
    }

    G.WTS_pageRecalc = G.WTS_pageRecalc || {};
    G.WTS_pageRecalc.esdhi = function () { var l = document.getElementById('wts_esdhi_loc'); if (l) _loc = l.value; if (document.getElementById('wts_esdhi_root')) { _srcLine(); _onCalculate(); } };

    // Where the gas rate, temperature and gravity come from (after 6.1.1, UI audit): the page opens with those of the Well Test
    // Simulator when it has run, else with those of a typical worksheet. The line is made from what is in the three fields now — a
    // saved record is put back after the page is painted — and stands only while all three are of one source.
    var SHEET = { q: 39.28, tF: LOCATIONS.heater_shell.temp_F, sg: 0.78 };
    function _srcLine() {
        var box = document.getElementById('wts_esdhi_src');
        if (!box) return;
        var q = _readNum('wts_esdhi_q'), t = _readNum('wts_esdhi_temp'), sg = _readNum('wts_esdhi_sg'), s = _sharedDefaults((document.getElementById('wts_esdhi_loc') || {}).value);
        var is = function (a, b, c) {
            return [[q, a], [t, b], [sg, c]].every(function (x) { return _isNum(x[0]) && _isNum(x[1]) && Math.abs(x[0] - x[1]) <= 1e-6 * Math.max(1, Math.abs(x[1])); });
        };
        var vals = _u(q, 'gasRate', 2, 'MMscfd') + ', ' + _u(t, 'temperature', 0, '°F') + ', SG ' + _fmt(sg, 2) + '. Type your own values if they differ.';
        box.textContent = is(s.gasRate, s.gasTemp_F, s.gasSG) ? 'Gas rate, temperature and gravity taken from the Well Test Simulator: ' + vals
            : is(SHEET.q, SHEET.tF, SHEET.sg) ? 'Gas rate, temperature and gravity are the values of a typical worksheet: ' + vals
            : '';
    }

    // Unit flip / standard-conditions change: repaint in the active system
    // (canonical context → tagged inputs read imperial).
    function _rerun() {
        if (!_hasDoc) return;
        var box = document.getElementById('wts_esdhi_results');
        if (!box) return;
        var U = G.WTS_units;
        var fn = (box.querySelector && box.querySelector('table, .val-error')) ? _onCalculate : _redrawSVG;
        var all = function () { _srcLine(); fn(); };
        if (U && U.runCanonical) U.runCanonical(all); else all();
    }
    if (_hasDoc && typeof document.addEventListener === 'function') {
        document.addEventListener('wts:unit-system-changed', _rerun);
        document.addEventListener('wts:base-conditions-changed', _rerun);
    }


    // ───────────────────────────────────────────────────────────────
    // Helpers — DOM read/write
    // ───────────────────────────────────────────────────────────────
    function _readNum(id) {
        if (!_hasDoc) return NaN;
        var el = document.getElementById(id);
        if (!el) return NaN;
        var v = parseFloat(el.value);
        return isFinite(v) ? v : NaN;
    }
    function _writeNum(id, v) {
        if (!_hasDoc) return;
        var el = document.getElementById(id);
        if (el) el.value = String(v);
    }

    function _applyPresetToInputs(key) {
        var P = LOCATIONS[key];
        if (!P) return;
        _writeNum('wts_esdhi_volume', P.volume_ft3);
        _writeNum('wts_esdhi_temp',   P.temp_F);
        _writeNum('wts_esdhi_hp',     P.hp_psig);
        _writeNum('wts_esdhi_rd',     P.rd_psig);
        _writeNum('wts_esdhi_mawp',   P.mawp_psig);
        _srcLine();      // a preset brings its own temperature
    }

    function _redrawSVG() {
        if (!_hasDoc) return;
        var elLoc = document.getElementById('wts_esdhi_loc');
        var key   = elLoc ? elLoc.value : 'heater_shell';
        var hp    = _readNum('wts_esdhi_hp');
        var rd    = _readNum('wts_esdhi_rd');
        // Pass status — pull from last calc if any.
        var last = _res || (G.WTS_state && G.WTS_state.esdHiPilot) || null;
        var passNow = !last || last.verdict === 'unsure' ? null : last.pass;
        var box = document.getElementById('wts_esdhi_svg');
        if (box) box.innerHTML = _schematicSVG(key, hp, rd, passNow);
        _drawStrip(key, hp, rd, passNow);
    }

    // ───────────────────────────────────────────────────────────────
    // CALCULATE — wire up the compute function to the UI.
    // ───────────────────────────────────────────────────────────────
    function _onCalculate() {
        if (!_hasDoc) return;
        var inputs = {
            sectionVolume_ft3:   _readNum('wts_esdhi_volume'),
            sectionGasTemp_F:    _readNum('wts_esdhi_temp'),
            gasFlowRate_MMscfd:  _readNum('wts_esdhi_q'),
            gasSG:               _readNum('wts_esdhi_sg'),
            esdResponseTime_s:   _readNum('wts_esdhi_tresp'),
            hiPilotSetting_psig: _readNum('wts_esdhi_hp'),
            rdSetting_psig:      _readNum('wts_esdhi_rd'),
            mawp_psig:           _readNum('wts_esdhi_mawp'),
            gasModel:            'real'
        };

        var result = compute(inputs);

        // Persist to shared state.
        _res = result;
        if (!(G.WTS_pageKit && G.WTS_pageKit.first && G.WTS_pageKit.first())) { G.WTS_state = G.WTS_state || {}; G.WTS_state.esdHiPilot = result; }      // 6.6: the result a page shows on opening is nobody's calculation: not for reports or the project file

        // Render result block.
        var resBox = document.getElementById('wts_esdhi_results');
        if (!resBox) return;
        resBox.innerHTML = _renderResultHTML(inputs, result); _sayFrom(inputs);
        _redrawSVG();
    }

    function _renderResultHTML(inputs, r) {
        if (r.error) {
            return '<div class="val-error">'
                + '<strong>Cannot compute:</strong> ' + _esc(r.error)
                + '</div>'
                + '<p style="font-size:12px;color:var(--text3);margin-top:8px">'
                + _esc(r.rationale) + '</p>';
        }

        var unsure = r.verdict === 'unsure';
        var passColor = r.pass ? '#3fb950' : unsure ? 'var(--yellow)' : '#f85149';
        var passBg    = r.pass ? 'rgba(63,185,80,.10)' : unsure ? 'rgba(210,153,34,.10)' : 'rgba(248,81,73,.10)';
        var passBdr   = r.pass ? 'rgba(63,185,80,.30)' : unsure ? 'rgba(210,153,34,.30)' : 'rgba(248,81,73,.30)';
        var tw = _fmt(r.timeToReachRV_warm_s, 1), tr = _fmt(inputs.esdResponseTime_s, 1);
        if (tw === tr) tw = _fmt(r.timeToReachRV_warm_s, 2);
        var passLabel = r.verdict === 'unprotected' ? '✗ NOT PROTECTED — ' + r.unprotected.join(' Also ')
            : unsure ? '⚠ NOT SURE — the gas warms up while it is pressed together. Then the RV is reached in about ' + tw + ' s, inside the ' + tr + ' s response. '
                + (r.hiPilotAdvice ? 'Lower the Hi-Pilot or make the ESD faster.' : 'No Hi-Pilot is low enough: make the ESD faster.')
            : r.pass
            ? '✓ PASS — t_fill > t_response by ' + r.marginSeconds.toFixed(2) + ' s'
            : '✗ FAIL — Hi-pilot would NOT prevent overpressure (t_fill = '
                + r.timeToReachRV_s.toFixed(2) + ' s, ESD = '
                + inputs.esdResponseTime_s.toFixed(1) + ' s)';

        var notesHTML = '';
        if (r.notes && r.notes.length) {
            var liItems = '';
            for (var i = 0; i < r.notes.length; i++) {
                liItems += '<li>' + _esc(r.notes[i]) + '</li>';
            }
            notesHTML = '<div style="margin-top:10px;padding:10px 12px;'
                + 'background:rgba(210,153,34,.06);border:1px solid rgba(210,153,34,.20);'
                + 'border-radius:6px;font-size:11px;color:var(--yellow)">'
                + '<strong style="display:block;margin-bottom:4px">Notes</strong>'
                + '<ul style="margin-left:18px;color:var(--text2)">' + liItems + '</ul></div>';
        }

        // Inputs + results table — picked up by host PDF/PNG export.
        var inputsRows = ''
            + '<tr><td>Section Volume</td><td>'
            + _u(inputs.sectionVolume_ft3, 'volumeFt3', 2, 'ft³', 3) + '</td></tr>'
            + '<tr><td>Section Gas Temp</td><td>'
            + _u(inputs.sectionGasTemp_F, 'temperature', 0, '°F', 1) + '</td></tr>'
            + '<tr><td>Gas Backflow Rate</td><td>'
            + _u(inputs.gasFlowRate_MMscfd, 'gasRate', 2, 'MMSCFD', 1) + '</td></tr>'
            + '<tr><td>Gas SG</td><td>' + _fmt(inputs.gasSG, 2) + '</td></tr>'
            + '<tr><td>Hi-Pilot Setting</td><td>'
            + _u(inputs.hiPilotSetting_psig, 'pressureG', 0, 'psig') + '</td></tr>'
            + '<tr><td>RV / RD Setting</td><td>'
            + _u(inputs.rdSetting_psig, 'pressureG', 0, 'psig') + '</td></tr>'
            + '<tr><td>Section MAWP</td><td>'
            + _u(inputs.mawp_psig, 'pressureG', 0, 'psig') + '</td></tr>'
            + '<tr><td>ESD Response Time</td><td>'
            + _fmt(inputs.esdResponseTime_s, 1) + ' s</td></tr>';

        var resultsRows = ''
            + '<tr><td>Inventory @ Hi-Pilot</td><td>'
            + _uInt(r.inventoryAtHiPilot_scf, 'gasVolumeStd', 'scf') + '</td></tr>'
            + '<tr><td>Inventory @ RD/RV</td><td>'
            + _uInt(r.inventoryAtRD_scf, 'gasVolumeStd', 'scf') + '</td></tr>'
            + '<tr><td>Time to reach RV</td><td>'
            + _fmt(r.timeToReachRV_s, 2) + ' s</td></tr>'
            + '<tr><td>Time to reach RV, gas warming up</td><td>'
            + _fmt(r.timeToReachRV_warm_s, 2) + ' s</td></tr>'
            + '<tr><td>Gas entering section during ESD</td><td>'
            + _uInt(r.gasEnteringDuringESD_scf, 'gasVolumeStd', 'scf') + '</td></tr>'
            + '<tr><td>Gas released to atmos. through the RV</td><td>'
            + _uInt(r.gasReleasedToAtmosphere_scf, 'gasVolumeStd', 'scf') + '</td></tr>'
            + '<tr><td>Margin (shorter time − t_resp)</td><td>'
            + _fmt(r.marginSeconds, 2) + ' s</td></tr>'
            + '<tr><td>Standard-volume basis</td><td>'
            + _esc(r.basis ? r.basis.label + (r.basis.fromSetting ? ' (app setting)' : ' (calculator default)') : '—') + '</td></tr>';


        return ''
            + '<div style="padding:10px 14px;border-radius:6px;font-weight:700;'
            + 'background:' + passBg + ';border:1px solid ' + passBdr
            + ';color:' + passColor + ';font-size:13px;margin-bottom:12px">'
            + _esc(passLabel.charAt(0)) + ' <div style="display:inline">' + _esc(passLabel.slice(2)) + '</div>'
            + '</div>'
            + '<table class="dtable" style="margin-bottom:10px">'
            + '<thead><tr><th colspan="2">Inputs</th></tr></thead>'
            + '<tbody>' + inputsRows + '</tbody></table>'
            + '<table class="dtable">'
            + '<thead><tr><th colspan="2">Computed Results</th></tr></thead>'
            + '<tbody>' + resultsRows + '</tbody></table>'
            + (r.gasModel === 'real' ? '<table class="dtable" style="margin-top:10px"><thead><tr><th colspan="2">Real gas (Z by DAK)</th></tr></thead><tbody>'
                + '<tr><td>Z at Hi-Pilot / RV</td><td>' + _fmt(r.zAtHiPilot, 3) + ' / ' + _fmt(r.zAtRD, 3) + '</td></tr>'
                + '<tr><td>Time to reach RV, ideal gas (Z = 1)</td><td>' + _fmt(r.timeToReachRV_ideal_s, 2) + ' s</td></tr></tbody></table>' : '')
            + '<div style="margin-top:12px;padding:10px 12px;'
            + 'background:rgba(88,166,255,.06);border:1px solid rgba(88,166,255,.18);'
            + 'border-radius:6px;font-size:12px;color:var(--text)">'
            + '<strong style="display:block;margin-bottom:4px;color:var(--blue)">Rationale</strong>'
            + _esc(r.rationale)
            + '</div>'
            + (r.verdict !== 'fail' && r.verdict !== 'unsure' ? '' : '<div style="margin-top:8px;font-size:12px;color:var(--yellow)">⚠ No valve closes that fast? Then take a relief device sized for the full gas rate (PRV / Relief Sizing), a larger section or less gas.</div>')      // 6.6 (p17): a cure one can build
            + notesHTML;
    }

// === SELF-TEST ===
(function () {
    var checks = [];
    function _check(name, ok, detail) {
        checks.push({ n: name, ok: !!ok, detail: detail || '' });
    }

    // Test 1 — default Heater Shell case (volume 292, Q=39.28, hp=130, rd=135, ESD=5)
    var r1 = G.WTS_esdHiPilot_compute({
        sectionVolume_ft3:  292,
        sectionGasTemp_F:   23,
        gasFlowRate_MMscfd: 39.28,
        gasSG:              0.78,
        esdResponseTime_s:  5,
        hiPilotSetting_psig: 130,
        rdSetting_psig:      135,
        mawp_psig:           125
    });
    _check('inventory @ HP > 0',                r1.inventoryAtHiPilot_scf > 0,
        'inv_HP=' + r1.inventoryAtHiPilot_scf);
    _check('inventory @ RD > inventory @ HP',   r1.inventoryAtRD_scf > r1.inventoryAtHiPilot_scf,
        'inv_RD=' + r1.inventoryAtRD_scf);
    _check('t_fill is finite',                  isFinite(r1.timeToReachRV_s),
        't_fill=' + r1.timeToReachRV_s);
    _check('gas released = Q · t_response',
        Math.abs(r1.gasReleasedToAtmosphere_scf - 39.28e6 / 86400 * 5) < 1,
        'released=' + r1.gasReleasedToAtmosphere_scf);

    // Test 2 — degenerate small-volume / huge backflow → must FAIL.
    var r2 = G.WTS_esdHiPilot_compute({
        sectionVolume_ft3:  0.23,
        sectionGasTemp_F:   23,
        gasFlowRate_MMscfd: 100,
        gasSG:              0.78,
        esdResponseTime_s:  5,
        hiPilotSetting_psig: 130,
        rdSetting_psig:      135,
        mawp_psig:           125
    });
    _check('small volume + high Q → FAIL',      r2.pass === false,
        't_fill=' + r2.timeToReachRV_s);

    // Test 3 — defensive: missing inputs → returns error, no throw.
    var r3 = G.WTS_esdHiPilot_compute(null);
    _check('null inputs return error, no throw', !!r3.error);

    var r4 = G.WTS_esdHiPilot_compute({
        sectionVolume_ft3: -10,
        gasFlowRate_MMscfd: 10,
        esdResponseTime_s: 5,
        hiPilotSetting_psig: 130,
        rdSetting_psig: 135,
        mawp_psig: 125
    });
    _check('negative volume produces error',     !!r4.error);

    var r5 = G.WTS_esdHiPilot_compute({
        sectionVolume_ft3: 100,
        gasFlowRate_MMscfd: 10,
        esdResponseTime_s: 5,
        hiPilotSetting_psig: 140,    // HP >= RD invalid
        rdSetting_psig: 135,
        mawp_psig: 125
    });
    _check('HP >= RD produces error',            !!r5.error);

    // Test 4 — analytic check: t_fill = V/14.7 · (RD−HP) / (Q·1e6/86400).
    // For V=292, RD=135, HP=130, Q=39.28:
    //   numerator   = 292 · 5 / 14.7 = 99.31972789... scf
    //   denominator = 39.28·1e6/86400 = 454.6296296... scf/s
    //   t_fill      = 0.21849...     s
    //   (× 519.67/(23+459.67) = 1.0767 for the 23 °F section temperature)
    var expected = (292 * (135 - 130) / 14.7 * 519.67 / (23 + 459.67)) / (39.28e6 / 86400);
    _check('analytic t_fill matches default case',
        Math.abs(r1.timeToReachRV_s - expected) < 1e-6,
        'expected=' + expected.toFixed(6) + ', got=' + r1.timeToReachRV_s.toFixed(6));

    // Test 5 — pass case — generous margin.
    var r6 = G.WTS_esdHiPilot_compute({
        sectionVolume_ft3: 292,
        sectionGasTemp_F:  23,
        gasFlowRate_MMscfd: 1.0,    // tiny backflow → easy pass
        gasSG: 0.78,
        esdResponseTime_s:   5,
        hiPilotSetting_psig: 130,
        rdSetting_psig:      135,
        mawp_psig:           150
    });
    _check('low-Q case passes',           r6.pass === true);
    _check('rationale string is non-empty', r6.rationale && r6.rationale.length > 10);

    // Test 6 — high Q case fails AND rationale suggests dropping HP.
    _check('FAIL rationale mentions Hi-Pilot lowering or RV raising',
        /Hi-Pilot|RV/i.test(r2.rationale),
        r2.rationale.slice(0, 100));

    // Test 7 — preset tables present.
    _check('LOCATIONS exposed on window',
        !!(G.WTS_esdHiPilot_LOCATIONS && G.WTS_esdHiPilot_LOCATIONS.heater_shell));
    _check('renderESDHiPilot exposed on window',
        typeof G.renderESDHiPilot === 'function');

    // Summary.
    var fails = checks.filter(function (c) { return !c.ok; });
    if (fails.length) {
        if (typeof console !== 'undefined' && console.error) {
            console.error('ESD Hi-Pilot self-test FAILED:', fails);
        }
    } else {
        _log('✓ ESD Hi-Pilot self-test passed (' + checks.length + ' checks).');
    }
    if (typeof G !== 'undefined') {
        G.__WTS_23_selftest = {
            pass: checks.length - fails.length,
            fail: fails.length,
            checks: checks
        };
    }
})();

})();
