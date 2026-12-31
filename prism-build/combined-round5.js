
// ═══════════════════════════════════════════════════════════════════════
// Test System Safety (Round-5 expansion) — auto-injected
//   • 23-esd-hipilot   (gas release during ESD response window)
//   • 24-esd-lopilot   (leak-detection drawdown sizing)
//   • 25-hydrate       (per-segment hydrate temp + inhibitor injection)
//   • 26-liquidline    (gas blowby + RO sizing + flammability radii)
//   • 27-pipelife      (Salama sand-erosion service life per segment)
// ═══════════════════════════════════════════════════════════════════════

// ═══════════════════════════════════════════════════════════════════════
// ─── BEGIN 23-esd-hipilot ───────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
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
                var r = st(); if (!r) return [{ label: 'Hi-pilot', value: '—' }, { label: 'Highest setting', value: '—' }, { label: 'Time to RV, warm', value: '—' }, { label: 'Margin', value: '—' }, { label: 'Gas through the RV', value: '—' }];
                // a pass is green only when nothing is left to look at: every note except the plain information on Z, and settings nobody compared with a MAWP
                var V = { pass: ['PASS', 'ok'], unsure: ['NOT SURE', 'warn'], fail: ['FAIL', 'bad'], unprotected: ['NOT PROTECTED', 'bad'] }[r.verdict], s = V[1], sT = r.pass ? 'ok' : r.marginSeconds > 0 ? null : r.verdict === 'unsure' ? 'warn' : 'bad', look = _noMawp() || r.notes.some(function (x) { return !/^Real-gas Z governs/.test(x); });
                return [{ label: 'Hi-pilot', value: V[0], st: r.pass && look ? 'warn' : s, title: r.pass && look ? 'It passes, with something to look at: see the notes' : '', at: '#wts_esdhi_results>:first-child' },
                    { label: 'Highest setting', value: r.hiPilotAdvice || 'none passes', st: r.hiPilotAdvice ? null : 'bad', title: 'The highest hi-pilot that still passes with these values' + (_noMawp() ? '; no MAWP given' : ', and at most 90 % of the MAWP'), at: _why }, { label: 'Time to RV, warm', value: _fmt(r.timeToReachRV_warm_s, 2) + ' s', st: sT, title: 'With the gas warming up; ' + _fmt(r.timeToReachRV_s, 2) + ' s at constant temperature' }, { label: 'Margin', value: _fmt(r.marginSeconds, 2) + ' s', st: sT },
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

})();

// ─── END 23-esd-hipilot ─────────────────────────────────────────────


// ═══════════════════════════════════════════════════════════════════════
// ─── BEGIN 24-esd-lopilot ───────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════════
// WTS — Layer 24 — ESD Lo-Pilot (Leak Detection) Analysis
//
// PURPOSE
//   Checks the LOW-pressure pilot (PSL) that fires the Emergency Shut-Down
//   (ESD) valve when a gas leak depressures the section the pilot senses.
//   The PSL set point must sit a false-trip margin below the flowing
//   pressure P_flow (so normal swings do not trip it) and must be crossed by
//   the target leak within the required detection time.
//
// ENGINEERING MODEL  (isothermal ideal gas, single section, v3.0)
//   dP/dt    = (Q_leak·1e6/86400)·Pb/V · T/Tb             [psi/s]
//   ΔP       = dP/dt · t_req                               [psi in t_req]
//   P_after  = P_flow − ΔP                                  [psig]
//   PSL_rec  = P_flow − margin                              [psig]
//   t_trip   = (P_flow − PSL)/(dP/dt)                       [s]
//   PASS  ⇔  PSL ≤ P_flow − margin  ∧  PSL > 0 psig  ∧  t_trip ≤ t_req
//   T = section gas temperature (input, default 60 °F); Pb/Tb = the scf
//   basis of Q_leak. WHSIP is shown for reference only (v1.0-v1.8 failed the
//   case when P_after < WHSIP — true for every flowing well).
//
//   4.8: gasModel 'real' (the page) balances P/Z instead of P, Z from the
//   shared DAK engine (WTS_gaspvt_z) at the section T and gas SG:
//     M(p) = (p + 14.7)/Z − 14.7/Z_atm,  dM/dt = the ideal dP/dt above,
//     t_trip = (M(P_flow) − M(PSL))/(dM/dt),  P_after = M⁻¹(M(P_flow) − dM).
//   With Z < 1 the pressure falls more slowly, so the ideal model (reported
//   alongside) trips early, which is optimistic.
//   5.0 (audit safety-esd-ideal-default-nonconservative-hp): without the key
//   the engine still answers ideal gas (pinned by the v3.0–4.8 tests), but it
//   now evaluates real gas too and, when the real-gas drawdown is SLOWER (the
//   ideal answer optimistic — Z < 1, below ≈ 2,500 psia), says so in a
//   note (realGasNote) with the real-gas trip time (realGasTimeToTrip_s). Above
//   ≈ 2,500 psia the ideal answer is the slower (conservative) one.
//
//   APPROXIMATIONS:
//     • Ideal gas (no Z) unless gasModel 'real': the leak's moles are a fixed standard volume.
//     • Constant leak rate; well inflow and downstream outflow held at their
//       pre-leak rates (both change to slow a real drawdown).
//     • Isothermal — small ΔP over a short window.
//
// PUBLIC API (window.*)
//   window.renderESDLoPilot(body)            paints the calculator into body
//   window.WTS_esdLoPilot_compute(inputs)    pure compute → result object
//
// CONVENTIONS (per CLAUDE.md)
//   • Single outer IIFE, 'use strict'.
//   • Public symbols on window.WTS_* / window.renderESDLoPilot.
//   • No external runtime dependencies.
//   • Field units throughout: psig/psia, ft³, sec, MMscfd, scf.
//   • Defensive against missing inputs / DOM elements.
//   • <table class="dtable"> for results so PDF export picks them up.
//
// REFERENCES
//   • API RP 14C (Recommended Practice for Analysis, Design,
//     Installation, and Testing of Basic Surface Safety Systems for
//     Offshore Production Platforms) — PSL sizing guidance.
//   • API RP 521 — Pressure-relieving and depressuring systems.
//
// ════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    // ───────────────────────────────────────────────────────────────
    // Tiny env shims so the module can load in node smoke-tests too.
    // ───────────────────────────────────────────────────────────────
    var _hasDoc = (typeof document !== 'undefined');
    var _hasWin = (typeof window !== 'undefined');
    var G       = _hasWin ? window
                          : (typeof globalThis !== 'undefined' ? globalThis : {});

    // ───────────────────────────────────────────────────────────────
    // Formatting helpers (mirror the look used elsewhere in WTS).
    // ───────────────────────────────────────────────────────────────
    function _isNum(v) { return (typeof v === 'number') && isFinite(v); }
    function _num(id, fallback) {
        if (!_hasDoc) return fallback;
        var el = document.getElementById(id);
        if (!el) return fallback;
        var v = parseFloat(el.value);
        return _isNum(v) ? v : fallback;
    }
    function _val(id, fallback) {
        if (!_hasDoc) return fallback;
        var el = document.getElementById(id);
        return el ? el.value : fallback;
    }
    function _fmt(v, dp) {
        if (!_isNum(v)) return '—';
        var d = (dp == null) ? 2 : dp;
        return Number(v).toFixed(d);
    }
    function _fmtSig(v, sig) {
        if (!_isNum(v)) return '—';
        if (v === 0) return '0';
        sig = sig || 4;
        var a = Math.abs(v);
        if (a >= 1e6 || a < 1e-3) return Number(v).toExponential(sig - 1);
        return Number(v).toPrecision(sig)
                       .replace(/(\.\d*?)0+$/, '$1')
                       .replace(/\.$/, '');
    }
    // Display in the active unit system (22-units.js); calcs stay imperial.
    function _metric() {
        var U = G.WTS_units;
        return !!(U && U.getSystem && U.getSystem() === 'metric' && U.format);
    }
    function _u(v, cat, dp, impLabel, dpMet) {
        if (!_isNum(v)) return '—';
        if (_metric()) { var f = G.WTS_units.format(v, cat); return _fmt(f.value, dpMet == null ? dp : dpMet) + ' ' + f.label; }
        return _fmt(v, dp) + ' ' + impLabel;
    }
    // a limit rounded to the safe side in the unit on the screen, so that the number shown holds when it is typed (up = false: at most, true: at least)
    function _lim(v, cat, dp, impLabel, up) {
        var m = _metric(), x = m ? G.WTS_units.convertCategory(v, cat, 'imperial', 'metric') : v, k = Math.pow(10, dp), e = 1e-10 * Math.max(1, Math.abs(x));
        return _fmt((up ? Math.ceil(x * k - e * k) : Math.floor(x * k + e * k)) / k + 0, dp) + ' ' + (m ? G.WTS_units.format(0, cat).label : impLabel);
    }
    // the recommended set point, one number for the tile, the results and the report: whole units, with decimals only where the window is that narrow
    function _rec(r) {
        for (var dp = 0; dp < 3; dp++) { var t = _lim(r.psl_target_psig, 'pressureG', dp, 'psig', false), n = parseFloat(t), lo = _metric() ? G.WTS_units.convertCategory(r.leakDrawdownPressure_psig, 'pressureG', 'imperial', 'metric') : r.leakDrawdownPressure_psig; if (n >= lo || !(r.leakDrawdownPressure_psig < r.psl_target_psig)) break; }
        return t;
    }
    function _ulab(cat, impLabel) { return _metric() ? G.WTS_units.format(0, cat).label : impLabel; }
    // Standard pressure of the scf: the standard-conditions setting when one
    // is chosen (the leak rate is entered on that basis), else 14.7 psia.
    function _basis() {
        var B = G.WTS_baseConditions;
        if (B && B.resolve) return B.resolve(60, 14.7);
        return { Tb_F: 60, Tb_R: 519.67, Pb_psia: 14.7, label: '60 °F / 14.7 psia', fromSetting: false };
    }
    function _esc(s) {
        if (s == null) return '';
        return String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;');
    }

    // ───────────────────────────────────────────────────────────────
    // Default cases per location.
    // ───────────────────────────────────────────────────────────────
    var DEFAULTS = {
        upstreamHeaterChoke: {
            label: 'Upstream of Heater Choke',
            volume: 662, pflow: 662, whsip: 2100
        },
        downstreamSSV: {
            label: 'Downstream of SSV',
            volume: 4.36, pflow: 1971, whsip: 2100
        },
        upstreamChoke: {
            label: 'Upstream of Choke',
            volume: 2.71, pflow: 1971, whsip: 2100
        },
        custom: {
            label: 'Custom...',
            volume: 100, pflow: 1500, whsip: 2100
        }
    };

    // ───────────────────────────────────────────────────────────────
    // PURE COMPUTE — independent of DOM, used by self-test.
    // ───────────────────────────────────────────────────────────────
    // Inventory measured as a gauge-equivalent pressure M(p) (psig in, psi out): ideal gas M = p;
    // real gas M(p) = 14.7·(m(p + 14.7) − m(14.7))/14.7 with m = P/Z, so a leak removes M at the
    // ideal-gas rate. Minv inverts M (bisection; M rises monotonically with p); dMdP = dM/dp.
    var P_ATM = 14.7;
    function _zModel(model, sg, tF) {
        var id = function (p) { return p; };
        var ideal = { model: 'ideal', note: null, M: id, Minv: id, dMdP: function () { return 1; }, z: function () { return 1; } };
        if (model !== 'real') return ideal;
        var f = G.WTS_gaspvt_z, g = (_isNum(+sg) && +sg > 0) ? +sg : 0.65;
        var zf = function (pa) { var r = (typeof f === 'function') ? f({ sg: g, p: Math.max(pa, 0.5), t: tF }) : null; return (r && r.ok && r.z > 0) ? r.z : NaN; };
        if (!_isNum(zf(1000)) || !_isNum(zf(P_ATM))) {
            ideal.note = 'Real-gas Z could not be evaluated here (Gas PVT engine missing or the temperature below its range): ideal gas (Z = 1) used.';
            return ideal;
        }
        var z0 = zf(P_ATM);
        var Mf = function (pg) { var pa = Math.max(pg, -P_ATM + 0.5) + P_ATM; return pa / zf(pa) - P_ATM / z0; };
        return {
            model: 'real', note: null, M: Mf, z: function (pg) { return zf(pg + P_ATM); },
            Minv: function (target) {
                if (!(target > 0)) return 0;
                var lo = 0, hi = 30000;
                if (Mf(hi) < target) return hi;
                for (var k = 0; k < 100; k++) { var mid = 0.5 * (lo + hi); if (Mf(mid) < target) lo = mid; else hi = mid; }
                return 0.5 * (lo + hi);
            },
            dMdP: function (pg) { var h = Math.max(0.5, 1e-3 * (pg + P_ATM)); return (Mf(pg + h) - Mf(pg - h)) / (2 * h); }
        };
    }
    G.WTS_esdLoPilot_compute = function (inputs) {
        inputs = inputs || {};
        var V          = +inputs.sectionVolume_ft3;
        var Pflow      = +inputs.sectionFlowingPressure_psig;
        var Qleak_mmscfd = +inputs.detectableLeakRate_MMscfd;
        var WHSIP      = (inputs.whsip_psig == null || inputs.whsip_psig === '') ? NaN : +inputs.whsip_psig;
        var tresp      = +inputs.esdResponseTime_s;
        var margin     = (inputs.safetyMargin_psig != null && inputs.safetyMargin_psig !== '')
                       ? +inputs.safetyMargin_psig : 5;
        var T_F        = (inputs.sectionTemp_F != null && inputs.sectionTemp_F !== '')
                       ? +inputs.sectionTemp_F : 60;
        var pslIn      = (inputs.pslSetpoint_psig != null && inputs.pslSetpoint_psig !== '' && isFinite(+inputs.pslSetpoint_psig))
                       ? +inputs.pslSetpoint_psig : null;

        // Input validation — report problems instead of silently computing
        // with substitutes (a blank volume used to be replaced by 1 ft³).
        var problems = [];
        if (!_isNum(V) || V <= 0) problems.push('Section volume must be > 0 ' + _ulab('volumeFt3', 'ft³') + '.');
        if (!_isNum(Pflow) || Pflow <= 0) problems.push('Section flowing pressure must be > 0 ' + _ulab('pressureG', 'psig') + '.');
        if (!_isNum(Qleak_mmscfd) || Qleak_mmscfd <= 0) problems.push('Detectable leak rate must be > 0 ' + _ulab('gasRate', 'MMscfd') + '.');
        if (!_isNum(tresp) || tresp <= 0) problems.push('Required detection time must be > 0 s.');
        if (!(T_F > -459.67 && T_F <= 1000)) problems.push('Section temperature must be above absolute zero and no more than ' + _u(1000, 'temperature', 0, '°F') + '.');
        if (!_isNum(margin) || margin < 0) problems.push('False-trip margin must be ≥ 0.');

        // Defensive defaults (keep the numeric outputs finite)
        if (!_isNum(V) || V <= 0)               V = 1;
        if (!_isNum(Pflow))                      Pflow = 0;
        if (!_isNum(Qleak_mmscfd) || Qleak_mmscfd < 0) Qleak_mmscfd = 0;
        if (!_isNum(tresp) || tresp < 0)         tresp = 0;
        if (!_isNum(margin) || margin < 0)       margin = 0;
        if (!(T_F > -459.67 && T_F <= 1000))     T_F = 60;


        // Isothermal ideal-gas mole balance on the section (pV = nRT):
        //   n_leak = Pb·V_std/(R·Tb)   →   ΔP = n_leak·R·T/V = V_std·Pb/V · T/Tb,
        // with T the section gas temperature (input, default 60 °F) and Pb/Tb the
        // standard conditions of the leak rate (14.7 psia / 60 °F, or the
        // standard-conditions setting). On the default basis at 60 °F, T/Tb = 1.
        // The well inflow and the downstream outflow are taken to stay at their
        // pre-leak values, so the section loses gas at the leak rate
        // (dP/dt constant — valid while ΔP is small relative to P_flow).
        var bc = _basis();
        var T_R = T_F + 459.67;
        var rate_psi_s = (Qleak_mmscfd * 1e6 / 86400) * bc.Pb_psia / V * (T_R / bc.Tb_R);
        // 4.8 (audit safety-improve-esd-real-gas-and-blowdown): inputs.gasModel 'real' holds the section
        // inventory as P/Z (Z from the shared DAK engine WTS_gaspvt_z at the section temperature and
        // inputs.gasSG). The leak removes P/Z at the constant rate above, so with Z < 1 the pressure falls
        // more slowly than the ideal-gas line (by ≈ Z·(1 − (P/Z)·dZ/dP) near P_flow): the ideal model trips
        // early, which is optimistic. Absent or 'ideal' = Z = 1 (as before); 5.0: absent also checks real gas (below).
        var gmIn = inputs.gasModel, unset = (gmIn !== 'real' && gmIn !== 'ideal');
        var zm = _zModel(gmIn, inputs.gasSG, T_F);
        var zr = unset ? _zModel('real', inputs.gasSG, T_F) : null, realCheck = null;
        if (zr && zr.model === 'real') {
            var dLin0 = rate_psi_s * tresp, Mp0 = zr.M(Pflow);
            var dReal0 = (Pflow > 0 && dLin0 > Mp0) ? Pflow : Pflow - zr.Minv(Mp0 - dLin0);
            var dIdeal0 = (Pflow > 0 && dLin0 > Pflow) ? Pflow : dLin0;
            realCheck = { pressureDrop_psi: dReal0, slower: dReal0 < dIdeal0 - 1e-9, zr: zr, rate: rate_psi_s };
        }
        var M = zm.M, Minv = zm.Minv, MPflow = M(Pflow);
        // 4.6.2: a leak to atmosphere cannot take the section below 0 psig. When
        // the linear drawdown would pass it within the window, the section is
        // empty (to atmospheric) after t_atm = P_flow/(dP/dt): ΔP, P_after and the
        // gas released stop there (they were extrapolated to −21,217 psig).
        var dP_lin = rate_psi_s * tresp;
        var reachesAtm = Pflow > 0 && dP_lin > MPflow;
        var tAtm_s = reachesAtm ? MPflow / rate_psi_s : null;
        var dP_psi = zm.model === 'ideal' ? (reachesAtm ? Pflow : dP_lin) : (reachesAtm ? Pflow : Pflow - Minv(MPflow - dP_lin));
        if (zm.model === 'real') rate_psi_s = rate_psi_s / zm.dMdP(Pflow);   // initial dP/dt (psi/s) for the report

        // Section pressure at the end of the required detection time  (psig)
        var Pafter_psig = Pflow - dP_psi;

        // Gas released during the required detection window  (scf)
        var gasReleased_scf = (Qleak_mmscfd * 1e6 / 86400) * (reachesAtm ? tAtm_s : tresp);

        // Trip criterion (v3.0). A PSL detects the leak when the section pressure
        // falls THROUGH its set point, so the set point must lie in the window
        //   P_after ≤ PSL ≤ P_flow − false-trip margin:
        //   • a margin below P_flow, so normal pressure swings do not trip it
        //     (API RP 14C sets PSLs a margin below the lowest operating pressure);
        //   • at or above P_after, so the leak takes the pressure through it
        //     within the required time: t_trip = (P_flow − PSL)/(dP/dt) ≤ t_req;
        //   • above 0 psig — a leak to atmosphere cannot take the section lower.
        // Recommended PSL = P_flow − margin (the highest non-nuisance setting,
        // fastest trip). v1.0-v1.8 recommended P_after − margin — a setting the
        // leak does NOT reach within the window — and failed the case when
        // P_after < WHSIP, which holds for every flowing well (P_flow < WHSIP),
        // so the check essentially never passed. WHSIP is now reference only.
        var psl_rec = Pflow - margin;
        var psl = (pslIn != null) ? pslIn : psl_rec;
        var t_trip_s = zm.model === 'ideal'
            ? (rate_psi_s > 0 ? Math.max(Pflow - psl, 0) / rate_psi_s : Infinity)
            : (dP_lin > 0 ? Math.max(MPflow - M(Math.max(psl, 0)), 0) / (dP_lin / tresp) : Infinity);
        var tTripIdeal = (Qleak_mmscfd > 0) ? Math.max(Pflow - psl, 0) / ((Qleak_mmscfd * 1e6 / 86400) * bc.Pb_psia / V * (T_R / bc.Tb_R)) : Infinity;
        var nuisanceOk = psl <= psl_rec + 1e-9;
        var aboveAtm = psl > 0;
        var inTime = t_trip_s <= tresp + 1e-9;
        var pass = nuisanceOk && aboveAtm && inTime && problems.length === 0;
        var lowSensitivity = dP_psi < 2.0;

        // Validity of the constant-rate (linear) drawdown: a real leak through a
        // fixed opening falls with the absolute pressure, so beyond ~30 % of the
        // absolute flowing pressure the times here are optimistic.
        var Pabs = Pflow + bc.Pb_psia;
        var dPcheck = Math.max(dP_psi, Math.max(Pflow - psl, 0));
        var linearValid = !(dPcheck > 0.3 * Pabs);
        var warnings = [];
        if (zm.note) warnings.push(zm.note);
        if (reachesAtm) {
            warnings.push('The leak empties the section to atmospheric pressure in ' + _fmt(tAtm_s, 2) + ' s, inside the detection time: '
                + 'the pressure is shown at ' + _u(0, 'pressureG', 0, 'psig') + ' from then on.');
        }
        if (!linearValid && problems.length === 0) {
            warnings.push('Drawdown of ' + _u(dPcheck, 'pressure', 1, 'psi') + ' is more than 30 % of the absolute flowing pressure: the '
                + 'constant-leak (linear) model is outside its range. A real leak slows as the pressure falls, so the times are optimistic.');
        }

        var rationale;
        if (!nuisanceOk) {
            rationale = 'The PSL set point (' + _u(psl, 'pressureG', 1, 'psig') + ') is inside the ' + _u(margin, 'pressure', 1, 'psi') +
                ' false-trip margin below the flowing pressure (' + _u(Pflow, 'pressureG', 0, 'psig') + '): normal pressure swings would trip the ESD. ' +
                (psl_rec > 0 ? 'Set it at or below ' + _lim(psl_rec, 'pressureG', 1, 'psig', false) + '.' : 'The margin is larger than the flowing pressure, so no set point fits: enter a smaller one.');
        } else if (!aboveAtm) {
            rationale = 'A PSL at or below 0 ' + _ulab('pressureG', 'psig') + ' can never trip: a leak to atmosphere cannot take the section below atmospheric pressure.';
        } else if (!inTime) {
            rationale = 'A ' + _u(Qleak_mmscfd, 'gasRate', 2, 'MMscfd', 1) + ' leak depressures the ' + _u(V, 'volumeFt3', 2, 'ft³', 3) +
                ' section by only ' + _u(dP_psi, 'pressure', 2, 'psi') + ' in ' + _fmt(tresp, 1) +
                ' s; it takes ' + _fmt(t_trip_s, 1) + ' s to fall to the PSL. Detect this leak with a smaller trapped volume (a PSL closer to the leak), ' +
                'a smaller false-trip margin (if the operating pressure is steady), a larger detectable leak rate, or rate-of-change detection.';
        } else {
            rationale = 'A ' + _u(Qleak_mmscfd, 'gasRate', 2, 'MMscfd', 1) + ' leak releases ' + _u(gasReleased_scf, 'gasVolumeStd', 0, 'scf', 1) +
                (reachesAtm
                    ? ' and empties the ' + _u(V, 'volumeFt3', 2, 'ft³', 3) + ' section to atmospheric pressure in ' + _fmt(tAtm_s, 2) + ' s. A PSL at '
                    : ' in ' + _fmt(tresp, 1) + ' s and depressures the ' + _u(V, 'volumeFt3', 2, 'ft³', 3) + ' section by ' + _u(dP_psi, 'pressure', 1, 'psi') +
                      ' (to ' + _u(Pafter_psig, 'pressureG', 1, 'psig') + '). A PSL at ')
                + (pslIn != null ? _u(psl, 'pressureG', 1, 'psig') : _lim(psl, 'pressureG', 1, 'psig', false)) + ' trips after ' + _fmt(t_trip_s, 2) +
                ' s, within the required ' + _fmt(tresp, 1) + ' s, and sits ' + _u(Pflow - psl, 'pressure', 1, 'psi') + ' below the flowing pressure.';
        }

        var tTripReal = realCheck ? (realCheck.rate > 0 ? Math.max(realCheck.zr.M(Pflow) - realCheck.zr.M(Math.max(psl, 0)), 0) / realCheck.rate : Infinity) : null;
        var realGasNote = null;   // a separate field (the warnings list of the ideal answer is pinned by the 4.6.2 tests)
        if (realCheck && realCheck.slower) {
            realGasNote = ('⚠ Ideal gas (Z = 1) is optimistic here: with real-gas Z the section falls more slowly ('
                + _u(realCheck.pressureDrop_psi, 'pressure', 1, 'psi') + ' in ' + _fmt(tresp, 1) + ' s) and the PSL trips after '
                + (isFinite(tTripReal) ? _fmt(tTripReal, 2) + ' s' : 'never') + '. Use the real-gas model (gasModel \'real\', as the page does).');
        }
        var result = {
            gasReleasedDuringResponse_scf: gasReleased_scf,
            pressureDrop_psi: dP_psi,
            depressurisationRate_psi_s: rate_psi_s,
            psl_target_psig: psl_rec,
            psl_used_psig: psl,
            psl_from_input: pslIn != null,
            timeToTrip_s: t_trip_s,
            leakDrawdownPressure_psig: Pafter_psig,
            sectionTemp_F: T_F,
            whsip_psig: _isNum(WHSIP) ? WHSIP : null,
            nuisanceOk: nuisanceOk, inTime: inTime, aboveAtm: aboveAtm,
            reachable: pass,
            pass: pass,
            lowSensitivity: lowSensitivity,
            reachesAtmosphere: reachesAtm,
            timeToAtmosphere_s: tAtm_s,
            linearValid: linearValid,
            gasModel: zm.model,
            gasModelBasis: unset ? 'unset' : zm.model,
            realGasPressureDrop_psi: realCheck ? realCheck.pressureDrop_psi : null,
            realGasTimeToTrip_s: tTripReal,
            realGasNote: realGasNote,
            zAtFlowing: zm.z(Pflow),
            timeToTrip_ideal_s: tTripIdeal,
            warnings: warnings,
            rationale: rationale,
            basis: bc,
            error: problems.length ? problems.join(' ') : null
        };

        // Persist into shared state for downstream tools / PDF export.
        if (_hasWin) {
            G.WTS_state = G.WTS_state || {};
            G.WTS_state.esdLoPilot = result;
        }
        return result;
    };

    // ───────────────────────────────────────────────────────────────
    // Schematic SVG. Highlights the selected lo-pilot location.
    //   locationKey ∈ { 'upstreamHeaterChoke', 'downstreamSSV',
    //                   'upstreamChoke', 'custom' }
    // ───────────────────────────────────────────────────────────────
    function _schematicSVG(locationKey) {
        var hL = (locationKey === 'downstreamSSV')      ? 'A'
               : (locationKey === 'upstreamChoke')      ? 'B'
               : (locationKey === 'upstreamHeaterChoke')? 'C'
               : 'X';

        function box(x, y, w, h, label, hi) {
            var fill   = hi ? '#f0883e' : '#21262d';
            var stroke = hi ? '#ffffff' : '#30363d';
            var color  = hi ? '#0d1117' : '#c9d1d9';
            var weight = hi ? 700 : 500;
            return '' +
                '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h +
                '" rx="4" fill="' + fill + '" stroke="' + stroke + '" stroke-width="1.4"/>' +
                '<text x="' + (x + w / 2) + '" y="' + (y + h / 2 + 4) +
                '" fill="' + color + '" font-size="11" font-weight="' + weight +
                '" text-anchor="middle" font-family="-apple-system,Segoe UI,sans-serif">' +
                _esc(label) + '</text>';
        }
        function pip(x, y, label, hi) {
            // PSL pilot marker, dropped from the line.
            var ringFill   = hi ? '#f0883e' : 'none';
            var ringStroke = hi ? '#ffffff' : '#6e7681';
            var pulse = hi
                ? '<circle cx="' + x + '" cy="' + y + '" r="11" fill="none" ' +
                  'stroke="#f0883e" stroke-width="1" opacity=".45"/>'
                : '';
            var lblColor = hi ? '#f0883e' : '#8b949e';
            return '' +
                '<line x1="' + x + '" y1="' + (y - 18) + '" x2="' + x + '" y2="' + (y - 4) +
                '" stroke="' + (hi ? '#f0883e' : '#6e7681') + '" stroke-width="1.5"/>' +
                pulse +
                '<circle cx="' + x + '" cy="' + y + '" r="6" fill="' + ringFill +
                '" stroke="' + ringStroke + '" stroke-width="1.6"/>' +
                // above the tap, not in the band of the equipment names (UI audit after 6.1.1)
                '<text x="' + x + '" y="' + (y - 24) + '" fill="' + lblColor +
                '" font-size="9" font-weight="700" text-anchor="middle" ' +
                'font-family="-apple-system,Segoe UI,sans-serif">' + _esc(label) + '</text>';
        }
        function arrow(x1, y1, x2, y2) {
            return '' +
                '<line x1="' + x1 + '" y1="' + y1 + '" x2="' + x2 + '" y2="' + y2 +
                '" stroke="#6e7681" stroke-width="1.4" marker-end="url(#wts_esd_arr)"/>';
        }

        var s = [];
        s.push('<svg viewBox="0 0 700 240" xmlns="http://www.w3.org/2000/svg" ' +
               'style="width:auto;max-width:100%;height:auto;display:block;margin:0 auto;background:#0d1117;' +
               'border-radius:8px;border:1px solid #30363d">');
        s.push('<defs>' +
               '<marker id="wts_esd_arr" viewBox="0 0 10 10" refX="9" refY="5" ' +
               'markerWidth="7" markerHeight="7" orient="auto-start-reverse">' +
               '<path d="M0,0 L10,5 L0,10 z" fill="#6e7681"/></marker>' +
               '</defs>');

        // Title
        s.push('<text x="20" y="22" fill="#8b949e" font-size="11" font-weight="700" ' +
               'font-family="-apple-system,Segoe UI,sans-serif" letter-spacing=".5">' +
               'WELLHEAD &#8594; ESD &#8594; SAND FILTER &#8594; CHOKE &#8594; HEATER &#8594; SEPARATOR &#8594; FLARE</text>');

        // Pipeline equipment row
        var y = 110, h = 40;
        var items = [
            { x:  18, w: 70, lbl: 'Wellhead' },
            { x: 100, w: 70, lbl: 'ESD/SSV'  },
            { x: 182, w: 70, lbl: 'Sand Filter' },
            { x: 264, w: 70, lbl: 'Choke'    },
            { x: 346, w: 70, lbl: 'Heater'   },
            { x: 428, w: 70, lbl: 'Separator' },
            { x: 510, w: 70, lbl: 'Flare KO' },
            { x: 592, w: 60, lbl: 'Flare'    }
        ];
        // Connecting line (drawn first)
        s.push('<line x1="88" y1="' + (y + h / 2) + '" x2="592" y2="' + (y + h / 2) +
               '" stroke="#30363d" stroke-width="1.6"/>');

        items.forEach(function (it) { s.push(box(it.x, y, it.w, h, it.lbl, false)); });

        // Lo-pilot pip locations (taps off the pipeline)
        // A — Downstream of SSV  (between SSV and Sand Filter, x ≈ 178)
        s.push(pip(178, y - 4,  'PSL — A', hL === 'A'));
        // B — Upstream of Choke (between Sand Filter and Choke, x ≈ 260)
        s.push(pip(260, y - 4,  'PSL — B', hL === 'B'));
        // C — Upstream of Heater Choke (between Choke and Heater, x ≈ 342)
        s.push(pip(342, y - 4,  'PSL — C', hL === 'C'));

        // Caption
        var capColor = (hL === 'X') ? '#8b949e' : '#f0883e';
        var capText  = (hL === 'A') ? 'Selected: Downstream of SSV (small trapped volume → highest sensitivity)'
                     : (hL === 'B') ? 'Selected: Upstream of Choke (small trapped volume → high sensitivity)'
                     : (hL === 'C') ? 'Selected: Upstream of Heater Choke (large trapped volume → lower sensitivity)'
                     : 'Custom location — enter section parameters manually';
        s.push('<text x="20" y="200" fill="' + capColor +
               '" font-size="11" font-weight="600" ' +
               'font-family="-apple-system,Segoe UI,sans-serif">' +
               _esc(capText) + '</text>');
        s.push('<text x="20" y="220" fill="#6e7681" font-size="10" ' +
               'font-family="-apple-system,Segoe UI,sans-serif">' +
               'Lo-pilot detects depressuring of the trapped section that follows a downstream gas leak.</text>');

        s.push('</svg>');
        return s.join('');
    }

    // ───────────────────────────────────────────────────────────────
    // RENDERER — paints the full calculator into a host body element.
    // ───────────────────────────────────────────────────────────────
    G.renderESDLoPilot = function (body) {
        if (!body) return;
        // Page header text (host app sets these from a slot if present).
        if (_hasDoc) {
            var t  = document.getElementById('pgTitle');
            var sb = document.getElementById('pgSub');
            if (t)  t.textContent  = 'ESD Lo-Pilot (Leak Detection) Analysis';
            if (sb) sb.textContent =
                'Sizes the PSL setpoint that fires ESD on a target detectable leak rate.';
        }

        var d = DEFAULTS.upstreamHeaterChoke;

        body.innerHTML = '<div id="wts_esdlo_root">' +
            '<div class="cols-2">' +

              // ── LEFT — input form ──
              '<div>' +
                '<div class="card">' +
                  '<div class="card-title">Inputs — Trapped Section &amp; Leak Target</div>' +
                  '<div class="info-bar">A leak depressures the section the lo-pilot senses. The PSL set point must sit a false-trip margin ' +
                    'below the flowing pressure and be reached by the leak within the required detection time.</div>' +

                  '<div class="fg-grid" style="grid-template-columns:1fr;">' +
                    '<div class="fg-item">' +
                      '<label>Lo-Pilot Location</label>' +
                      '<select id="wts_esdlo_location">' +
                        '<option value="upstreamHeaterChoke" selected>Upstream of Heater Choke</option>' +
                        '<option value="downstreamSSV">Downstream of SSV</option>' +
                        '<option value="upstreamChoke">Upstream of Choke</option>' +
                        '<option value="custom">Custom…</option>' +
                      '</select>' +
                    '</div>' +
                  '</div>' +

                  '<div class="fg" style="margin-top:14px;">' +
                    '<div class="fg-item">' +
                      '<label>Section Volume (ft³)</label>' +
                      '<input type="number" id="wts_esdlo_volume" step="0.01" value="' + d.volume + '">' +
                    '</div>' +
                    '<div class="fg-item">' +
                      '<label>Section Flowing Pressure (psig)</label>' +
                      '<input type="number" id="wts_esdlo_pflow" step="1" value="' + d.pflow + '">' +
                    '</div>' +
                    '<div class="fg-item">' +
                      '<label>Detectable Leak Rate (MMscfd)</label>' +
                      '<input type="number" id="wts_esdlo_qleak" step="0.5" value="25">' +
                    '</div>' +
                    '<div class="fg-item">' +
                      '<label>Section Gas Temperature (°F)</label>' +
                      '<input type="number" id="wts_esdlo_temp" step="1" value="60">' +
                    '</div>' +
                    '<div class="fg-item">' +
                      '<label>Gas SG (air = 1)</label>' +
                      '<input type="number" id="wts_esdlo_sg" step="0.01" value="0.78">' +
                    '</div>' +
                    '<div class="fg-item">' +
                      '<label>WHSIP (psig, reference)</label>' +
                      '<input type="number" id="wts_esdlo_whsip" step="1" value="' + d.whsip + '">' +
                    '</div>' +
                    '<div class="fg-item">' +
                      '<label>Required Detection Time (sec)</label>' +
                      '<input type="number" id="wts_esdlo_tresp" step="0.1" value="5">' +
                    '</div>' +
                    '<div class="fg-item">' +
                      '<label>False-Trip Margin below P_flow (psi)</label>' +
                      '<input type="number" id="wts_esdlo_margin" step="1" value="5">' +
                    '</div>' +
                    '<div class="fg-item">' +
                      '<label>PSL Set Point to Check (psig, blank = recommended)</label>' +
                      '<input type="number" id="wts_esdlo_psl" step="1" value="" placeholder="default">' +
                    '</div>' +
                  '</div>' +

                  '<div class="btn-row">' +
                    '<button class="btn btn-primary" id="wts_esdlo_calc_btn" type="button">Calculate</button>' +
                    '<button class="btn btn-secondary" id="wts_esdlo_reset_btn" type="button">Reset Defaults</button>' +
                  '</div>' +
                '</div>' +

                // Results card lives under the inputs on narrow viewports
                '<div class="card" id="wts_esdlo_resultcard" style="display:none">' +
                  '<div class="card-title">Results</div>' +
                  '<div id="wts_esdlo_results"></div>' +
                '</div>' +
              '</div>' +

              // ── RIGHT — schematic + status ──
              '<div>' +
                '<div class="card">' +
                  '<div class="card-title">Schematic — Lo-Pilot Location</div>' +
                  '<div id="wts_esdlo_schematic">' + _schematicSVG('upstreamHeaterChoke') + '</div>' +
                '</div>' +
                '<div class="card">' +
                  '<div class="card-title">Status</div>' +
                  '<div id="wts_esdlo_status">' +
                    '<div style="color:#8b949e;font-size:12px;">Press <b>Calculate</b> to size the PSL setpoint for the selected location.</div>' +
                  '</div>' +
                '</div>' +
              '</div>' +

            '</div>' +
            '</div>';

        // Wire interactivity
        if (!_hasDoc) return;

        function _applyLocationDefaults(all) {
            var sel = document.getElementById('wts_esdlo_location');
            if (!sel) return;
            var key = sel.value;
            var d2 = DEFAULTS[key] || DEFAULTS.custom;
            // Don't overwrite custom — let user type freely.
            if (key !== 'custom') {
                var v = document.getElementById('wts_esdlo_volume');
                var p = document.getElementById('wts_esdlo_pflow');
                var w = document.getElementById('wts_esdlo_whsip');
                if (v) v.value = d2.volume;
                if (p) p.value = d2.pflow;
                if (w && (all || String(w.value).trim() === '')) w.value = d2.whsip;      // the shut-in pressure belongs to the well, not to the place of the pilot (6.6, p13)
            }
            var sch = document.getElementById('wts_esdlo_schematic');
            if (sch) sch.innerHTML = _schematicSVG(key); _drawStrip(key);
        }

        var locSel = document.getElementById('wts_esdlo_location');
        if (locSel) locSel.addEventListener('change', function (e) {
            var K = G.WTS_perfkit, ui = G.WTS_ui, was = e && (e.isTrusted || (e.detail && e.detail.user)) && K && ui ? K.vals(LOC_IDS) : null, from = _loc;
            if (was) { was.wts_esdlo_location = from; if (_way && LOC_IDS.every(function (id) { return was[id] === _way.now[id]; })) was = _way.was; }      // one location after the other: Undo leads back to the own values
            _applyLocationDefaults(); _loc = locSel.value; if (!was || _loc === 'custom') return;
            from = was.wts_esdlo_location; var now = K.vals(LOC_IDS); _way = { was: was, now: now }; if (LOC_IDS.every(function (id) { return now[id] === was[id] || id === 'wts_esdlo_location'; })) return;
            ui.done('Volume and flowing pressure of this location are in the fields', { undo: function () { _way = null; K.put(was); _loc = from; _drawLoc(); } });
        });

        var resetBtn = document.getElementById('wts_esdlo_reset_btn');
        if (resetBtn) resetBtn.addEventListener('click', function () {
            var K = G.WTS_perfkit, ui = G.WTS_ui, was = K && ui ? K.vals(ALL_IDS) : null;
            var loc = _keepLoc && locSel ? locSel.value : 'upstreamHeaterChoke'; if (locSel) locSel.value = loc;      // 6.6: the button in the bar keeps the location, as on ESD Hi-Pilot
            var ql = document.getElementById('wts_esdlo_qleak');
            var tr = document.getElementById('wts_esdlo_tresp');
            var mg = document.getElementById('wts_esdlo_margin');
            if (ql) ql.value = 25;
            if (tr) tr.value = 5;
            if (mg) mg.value = 5;
            var tt = document.getElementById('wts_esdlo_temp');
            var ps = document.getElementById('wts_esdlo_psl');
            if (tt) tt.value = 60;
            if (ps) ps.value = '';
            var sgEl = document.getElementById('wts_esdlo_sg');
            if (sgEl) sgEl.value = 0.78;
            _applyLocationDefaults(true); _loc = loc; if (loc === 'custom') [['volume', 'volume'], ['pflow', 'pflow'], ['whsip', 'whsip']].forEach(function (x) { var e = document.getElementById('wts_esdlo_' + x[0]); if (e) e.value = DEFAULTS.custom[x[1]]; });
            _runCalc();
            if (!was) return; var now = K.vals(ALL_IDS), same = ALL_IDS.every(function (id) { return now[id] === was[id]; });
            ui.done(same ? 'The fields hold the values of the preset' : 'Preset ' + (DEFAULTS[loc] || {}).label.replace(/\.+$/, '') + ' is in the fields', same ? {} : { undo: function () { K.put(was); _loc = was.wts_esdlo_location; _drawLoc(); } });
        });

        var calcBtn = document.getElementById('wts_esdlo_calc_btn');
        if (calcBtn) calcBtn.addEventListener('click', _runCalc);

        if (_mountKit(document.getElementById('wts_esdlo_root'))) return;      // 6.6: one calculation per finished entry
        // 4.6.2: results follow the inputs — recalculated on every edit and (host
        // PAGE_HOOKS.esdlo → WTS_pageRecalc.esdlo) after a reload or a project
        // open; they used to stay hidden there until Calculate was pressed. A
        // first open with nothing saved still waits for Calculate.
        var root = document.getElementById('wts_esdlo_root');
        if (root && typeof root.addEventListener === 'function') {
            var onEdit = function (e) {
                var id = (e && e.target && e.target.id) || '';
                if (id.indexOf('wts_esdlo_') === 0) _runCalc();
            };
            root.addEventListener('input', onEdit);
            root.addEventListener('change', onEdit);
        }
    };
    // ── the form of the page (6.6: WTS_pageKit, docs/UI-PLAN.md chapter 5) ──
    var _loc = 'upstreamHeaterChoke';                  // the location before a choice in the list, for Undo
    var _res = null;                                   // the result on the page
    var _way = null;                                   // {was: the own values, now: those of the location over them}
    var LOC_IDS = ['wts_esdlo_location', 'wts_esdlo_volume', 'wts_esdlo_pflow', 'wts_esdlo_whsip'];
    var ALL_IDS = LOC_IDS.concat(['wts_esdlo_qleak', 'wts_esdlo_temp', 'wts_esdlo_sg', 'wts_esdlo_tresp', 'wts_esdlo_margin', 'wts_esdlo_psl']);
    var _strip = null, _from = null, _keepLoc = false;
    // why it fails stands under the FAIL tile (6.6, h7): on a phone the results are a screen further down
    function _sayWhy(F) {
        if (!F.ans) return; var e = F.whyBox, t = _res && !_res.error && !_res.pass ? '✗ ' + _res.rationale : ''; if (!e) { e = F.whyBox = document.createElement('div'); e.className = 'rp-skip pgk-l'; e.style.cssText = 'color:var(--red);padding:2px 2px 0'; e.setAttribute('data-rp-nosnap', ''); F.ans.parentNode.insertBefore(e, F.ans.nextSibling); }
        if (e.textContent !== t) e.textContent = t; e.hidden = !t;
    }
    function _drawLoc() { var sel = document.getElementById('wts_esdlo_location'), sch = document.getElementById('wts_esdlo_schematic'); if (sel && sch) { sch.innerHTML = _schematicSVG(sel.value); _drawStrip(sel.value); } }
    // the line of equipment with the three taps of a lo-pilot (23-esd-hipilot.js); the drawing itself stays for the report
    function _drawStrip(key) {
        if (!_strip) return; var tap = { 'Sand filter': ['PSL A', 'downstreamSSV'], Choke: ['PSL B', 'upstreamChoke'], Heater: ['PSL C', 'upstreamHeaterChoke'] };
        _strip.innerHTML = G.WTS_flowLine.html(['Wellhead', 'ESD/SSV', 'Sand filter', 'Choke', 'Heater', 'Separator', 'Flare KO', 'Flare'].map(function (n) { var t = tap[n]; return t ? { name: n, tap: { name: t[0], on: t[1] === key } } : { name: n }; }),
            { downstreamSSV: 'PSL A, downstream of the SSV: small trapped volume, highest sensitivity.', upstreamChoke: 'PSL B, upstream of the choke: small trapped volume, high sensitivity.', upstreamHeaterChoke: 'PSL C, upstream of the heater choke: large trapped volume, lower sensitivity.' }[key] || 'Own location: enter the values of the section by hand.');
    }
    // whose numbers these are, as long as nobody typed one
    function _sayFrom(i) {
        if (!_from) return; var l = document.getElementById('wts_esdlo_location'), d = l && l.value !== 'custom' && DEFAULTS[l.value], near = function (a, b) { return Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)); };
        _from.textContent = d && near(i.sectionVolume_ft3, d.volume) && near(i.sectionFlowingPressure_psig, d.pflow) && near(i.detectableLeakRate_MMscfd, 25) && near(i.esdResponseTime_s, 5) && near(i.gasSG, 0.78) && near(i.safetyMargin_psig, 5) && near(i.sectionTemp_F, 60) && near(i.whsip_psig, DEFAULTS.upstreamChoke.whsip) && i.pslSetpoint_psig === '' ? 'Values this page starts with for the location, not those of your well. Type your own.' : '';
    }
    var CSS = '.main:is([data-w=xl],[data-w=l]) #wts_esdlo_root .wts-out{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:auto auto 1fr;gap:0 8px;align-items:start}.main:is([data-w=xl],[data-w=l]) #wts_esdlo_results{display:contents}.main:is([data-w=xl],[data-w=l]) #wts_esdlo_root .wts-out>*,.main:is([data-w=xl],[data-w=l]) #wts_esdlo_results>*{grid-column:1/-1;margin-bottom:8px;order:5}' +
        '.main:is([data-w=xl],[data-w=l]) #wts_esdlo_root .wts-out>.lo-status{grid-area:1/1/2/2}.main:is([data-w=xl],[data-w=l]) #wts_esdlo_results>.rbox{grid-area:2/1/3/2}.main:is([data-w=xl],[data-w=l]) #wts_esdlo_results>.pgk-scroll{grid-area:1/2/4/3}.main:is([data-w=xl],[data-w=l]) #wts_esdlo_results>.val-error{grid-area:1/2/2/3}.main:is([data-w=xl],[data-w=l]) #wts_esdlo_root .wts-out>.lo-draw{order:4}' +
        '.main:is([data-w=m],[data-w=s]) #wts_esdlo_root .wts-out{display:flex;flex-direction:column}.main:is([data-w=m],[data-w=s]) #wts_esdlo_root .wts-out>*{order:2}.main:is([data-w=m],[data-w=s]) #wts_esdlo_root .wts-out>.lo-status{order:1}.main:is([data-w=m],[data-w=s]) #wts_esdlo_root .wts-out>.lo-draw{order:3}.main:is([data-w=m],[data-w=s]) #wts_esdlo_results{display:flex;flex-direction:column;gap:8px}.main:is([data-w=m],[data-w=s]) #wts_esdlo_results>.rbox{order:-1}' +
        '#wts_esdlo_root .lo-sec>.wts-u0{font-size:0}#wts_esdlo_root .lo-sec>.wts-u0::after{content:"s";font-size:11px}#wts_esdlo_root .lo-status{padding:8px 12px}#wts_esdlo_root .pgk-box>.info-bar{margin:8px 0 0;padding:0;border:0;background:none;color:var(--text2);font-size:11.5px;line-height:1.4}#wts_esdlo_root .wts-line>.fg-item.pgk-long{grid-template-columns:72px minmax(0,1fr)}#wts_esdlo_root .dtable td{padding:3px 0}#wts_esdlo_root .dtable td:last-child{padding-left:8px;font-family:inherit!important;font-variant-numeric:tabular-nums;white-space:nowrap}#wts_esdlo_root .dtable tr:last-child td{white-space:normal}';
    function _css() { if (!_hasDoc || !document.head || !document.createElement || document.getElementById('wts_esdlo_css')) return; var s = document.createElement('style'); s.id = 'wts_esdlo_css'; s.textContent = CSS; document.head.appendChild(s); }
    G.calcESDLoPilot = function () { if (document.getElementById('wts_esdlo_root')) _runCalc(); };
    function _mountKit(root) {
        var P = G.WTS_pageKit; if (!P || !root || !root.querySelectorAll) return false; _way = null; _css();
        var rc = document.getElementById('wts_esdlo_resultcard'), st = document.getElementById('wts_esdlo_status').closest('.card'), dr = document.getElementById('wts_esdlo_schematic').closest('.card'); rc.style.display = ''; st.classList.add('lo-status'); dr.classList.add('lo-draw'); [st, dr].forEach(function (c) { c.querySelector('.card-title').classList.add('wts-vh'); });
        var sec = document.getElementById('wts_esdlo_tresp').closest('.fg-item'); _strip = G.WTS_flowLine ? G.WTS_flowLine.host(document.getElementById('wts_esdlo_schematic')) : null; _from = document.createElement('div'); _from.className = 'fs-from rp-skip'; _from.setAttribute('data-rp-nosnap', '');
        _res = null; var last = function () { return _res && !_res.error ? _res : null; };
        var at = function () { var l = document.getElementById('wts_esdlo_location'); return l ? l.value : ''; }, name = function (id, w, place, v) { document.getElementById('wts_esdlo_' + id).setAttribute('data-take', w + ' (' + place + ')'); return v; };
        var pOf = function (g) { return at() === 'upstreamHeaterChoke' ? name('pflow', 'Section flowing pressure', 'behind the choke', g.p2) : name('pflow', 'Section flowing pressure', 'wellhead', g.whp); }, tOf = function (g) { return at() === 'upstreamHeaterChoke' ? name('temp', 'Section gas temperature', 'behind the choke', g.t2) : name('temp', 'Section gas temperature', 'wellhead', g.wht); };
        var same = function (f) { var L = G.WTS_flowLine; return !!L && L.sameSection(f.wts_esdhi_loc, at()); };      // the volume of another section is no volume of this one
        var F = P.mount('esdlo', root, {
            live: [['calcESDLoPilot', 'wts_esdlo_results']], columns: false,
            left: [{ ids: ['wts_esdlo_location'] }, { head: 'Trapped section', ids: ['wts_esdlo_volume', 'wts_esdlo_pflow', 'wts_esdlo_whsip', 'wts_esdlo_temp', 'wts_esdlo_sg'] }, { head: 'Leak and pilot', ids: ['wts_esdlo_qleak', 'wts_esdlo_tresp', 'wts_esdlo_margin', 'wts_esdlo_psl'], el: '.info-bar' }],
            short: { wts_esdlo_location: 'Location', wts_esdlo_pflow: 'Flowing pressure', wts_esdlo_temp: 'Gas temperature', wts_esdlo_whsip: 'WHSIP (reference)', wts_esdlo_tresp: 'Detection time', wts_esdlo_margin: 'False-trip margin', wts_esdlo_psl: 'PSL to check' },
            rules: { wts_esdlo_volume: ['Section volume', 0, Infinity, '', { above: true }], wts_esdlo_pflow: ['Flowing pressure', 0, Infinity, '', { above: true }], wts_esdlo_qleak: ['Leak rate', 0, Infinity, '', { above: true }], wts_esdlo_temp: ['Gas temperature', -459.6, 1000], wts_esdlo_sg: ['Gas gravity', 0.5, 1.5],
                wts_esdlo_whsip: ['WHSIP', 0, Infinity, '', { blank: true }], wts_esdlo_tresp: ['Detection time', 0, Infinity, 's', { above: true }], wts_esdlo_margin: ['False-trip margin', 0, Infinity], wts_esdlo_psl: ['PSL to check', 0, Infinity, '', { blank: true }] },
            answers: function () {
                var r = last(); if (!r) return [{ label: 'Lo-pilot', value: '—' }, { label: 'Recommended PSL', value: '—' }, { label: 'Trips after', value: '—' }, { label: 'Pressure drop', value: '—' }];
                var s = !r.pass ? 'bad' : r.lowSensitivity || (r.warnings || []).length ? 'warn' : 'ok';
                var none = !(r.psl_target_psig > 0), never = !r.aboveAtm || !isFinite(r.timeToTrip_s);
                return [{ label: 'Lo-pilot', value: r.pass ? 'PASS' : 'FAIL', st: s, at: '#wts_esdlo_status' }, { label: 'Recommended PSL', value: none ? '—' : _rec(r), st: none ? 'bad' : null, title: none ? 'None: the false-trip margin is larger than the flowing pressure' : 'Flowing pressure less the false-trip margin', at: '#wts_esdlo_results .rbox' },
                    { label: 'Trips after', value: never ? 'never' : _fmt(r.timeToTrip_s, 2) + ' s', st: never || !r.inTime ? 'bad' : null, title: r.aboveAtm ? '' : 'A leak cannot take the section below atmospheric pressure', at: '#wts_esdlo_status' }, { label: 'Pressure drop', value: _u(r.pressureDrop_psi, 'pressure', 1, 'psi') }]; },
            // three rows only repeat an input: out of sight, in the report. So does a time to a set point that is never reached
            after: function (F) { [].forEach.call(F.res[0].querySelectorAll('table tr'), function (t) { if (/^(Section gas temperature|False-trip margin|WHSIP)/.test(t.textContent.trim()) || (_res && !_res.error && !_res.aboveAtm && /^Time to reach PSL/.test(t.textContent.trim()))) [].forEach.call(t.cells, function (c) { c.classList.add('pgk-x'); }); }); _sayWhy(F); },
            bar: {
                // pressure and temperature belong to the tap: wellhead for PSL A and B, behind the production choke for PSL C. The row names the place (data-take)
                take: { sim: { wts_esdlo_pflow: pOf, wts_esdlo_whsip: 'sithp', wts_esdlo_temp: tOf, wts_esdlo_sg: 'sg' }, sheet: { wts_esdlo_pflow: pOf, wts_esdlo_temp: tOf },
                    esdhi: { label: 'ESD Hi-Pilot', hint: 'volume, gas gravity, temperature', why: 'Nothing was entered there yet', get: function () { var f = P.saved('esdhi'); return f.wts_esdhi_sg == null ? null : f; },
                        map: { wts_esdlo_volume: function (f) { return same(f) ? f.wts_esdhi_volume : null; }, wts_esdlo_sg: 'wts_esdhi_sg', wts_esdlo_temp: function (f) { return name('temp', 'Section gas temperature', 'section of the hi-pilot', same(f) ? f.wts_esdhi_temp : null); } } } },
                tools: [{ id: 'wts_esdlo_preset', label: 'Reset to preset', title: 'Puts the values of the chosen location and the usual leak, time and margin back into the fields', run: function () { _keepLoc = true; try { document.getElementById('wts_esdlo_reset_btn').click(); } finally { _keepLoc = false; } } }]
            }
        });
        if (F) { var s0 = document.getElementById('wts_esdlo_status'); if (sec) sec.classList.add('lo-sec'); s0.parentNode.insertBefore(_from, s0); _drawLoc(); }
        return !!F;
    }
    G.WTS_pageRecalc = G.WTS_pageRecalc || {};
    G.WTS_pageRecalc.esdlo = function () {
        if (!_hasDoc || !document.getElementById('wts_esdlo_root')) return;
        var l = document.getElementById('wts_esdlo_location'); if (l) _loc = l.value;
        // The silent restore does not fire the location change: redraw the
        // schematic for the restored location (without re-applying its defaults).
        var sel = document.getElementById('wts_esdlo_location'), sch = document.getElementById('wts_esdlo_schematic');
        if (sel && sch) sch.innerHTML = _schematicSVG(sel.value);
        _runCalc();
    };

    // ───────────────────────────────────────────────────────────────
    // CALCULATE handler — reads DOM, runs compute, paints results.
    // ───────────────────────────────────────────────────────────────
    function _runCalc() {
        if (!_hasDoc) return;
        var inputs = {
            // Blank required fields → NaN so compute() reports them (no silent defaults).
            sectionVolume_ft3:           _num('wts_esdlo_volume', NaN),
            sectionFlowingPressure_psig: _num('wts_esdlo_pflow',  NaN),
            detectableLeakRate_MMscfd:   _num('wts_esdlo_qleak',  NaN),
            whsip_psig:                  _num('wts_esdlo_whsip',  NaN),
            esdResponseTime_s:           _num('wts_esdlo_tresp',  NaN),
            safetyMargin_psig:           _num('wts_esdlo_margin', 5),
            sectionTemp_F:               _num('wts_esdlo_temp',   60),
            pslSetpoint_psig:            _num('wts_esdlo_psl',    ''),
            gasSG:                       _num('wts_esdlo_sg',     0.78),
            gasModel:                    'real'
        };

        var S = G.WTS_state, had = S ? S.esdLoPilot : undefined, r = _res = G.WTS_esdLoPilot_compute(inputs);
        if (G.WTS_pageKit && G.WTS_pageKit.first && G.WTS_pageKit.first()) { if (had === undefined) delete G.WTS_state.esdLoPilot; else G.WTS_state.esdLoPilot = had; }      // 6.6: the result a page shows on opening is nobody's calculation: not for reports or the project file

        _sayFrom(inputs);
        if (r.error) {
            var rcE = document.getElementById('wts_esdlo_resultcard');
            var rdE = document.getElementById('wts_esdlo_results');
            if (rdE) rdE.innerHTML = '<div class="val-error"><strong>Please fix the following:</strong> ' + _esc(r.error) + '</div>';
            if (rcE) rcE.style.display = '';
            var stE = document.getElementById('wts_esdlo_status');
            if (stE) stE.innerHTML = '<div style="color:#8b949e;font-size:12px;">Cannot evaluate — inputs incomplete.</div>';
            return;
        }

        // ── Results table ──
        var td = function (v, dim) {
            return '<td style="text-align:right;font-family:Courier New,monospace;' + (dim ? 'color:#8b949e;' : '') + '">' + v + '</td>';
        };
        var tbl = '' +
            '<table class="dtable">' +
              '<tbody>' +
                '<tr><td>Gas released during detection time</td>' + td(_u(r.gasReleasedDuringResponse_scf, 'gasVolumeStd', 1, 'scf', 2)) + '</tr>' +
                '<tr><td>Pressure drop during detection time</td>' + td(_u(r.pressureDrop_psi, 'pressure', 2, 'psi')) + '</tr>' +
                '<tr><td>Depressurisation rate</td>' + td(_u(r.depressurisationRate_psi_s, 'pressure', 3, 'psi', 3) + '/s') + '</tr>' +
                '<tr><td>Section pressure at end of detection time</td>' + td(_u(r.leakDrawdownPressure_psig, 'pressureG', 1, 'psig')) + '</tr>' +
                '<tr><td>Time to reach PSL</td>' + td(isFinite(r.timeToTrip_s) ? _fmt(r.timeToTrip_s, 2) + ' s' : '—') + '</tr>' +
                (r.gasModel === 'real' ? '<tr><td>Z at the flowing pressure (DAK)</td>' + td(_fmt(r.zAtFlowing, 3), true) + '</tr>' +
                '<tr><td>Time to reach PSL, ideal gas (Z = 1)</td>' + td(isFinite(r.timeToTrip_ideal_s) ? _fmt(r.timeToTrip_ideal_s, 2) + ' s' : '—', true) + '</tr>' : '') +
                '<tr><td>Section gas temperature</td>' + td(_u(r.sectionTemp_F, 'temperature', 0, '°F'), true) + '</tr>' +
                '<tr><td>False-trip margin</td>' + td(_u(inputs.safetyMargin_psig, 'pressure', 0, 'psi'), true) + '</tr>' +
                '<tr><td>WHSIP (reference)</td>' + td(r.whsip_psig == null ? '—' : _u(r.whsip_psig, 'pressureG', 0, 'psig'), true) + '</tr>' +
                '<tr><td>Standard-volume basis</td>' +
                    '<td style="text-align:right;color:#8b949e;">' +
                    _esc(r.basis.label + (r.basis.fromSetting ? ' (app setting)' : ' (calculator default)')) + '</td></tr>' +
              '</tbody>' +
            '</table>' +
            // Headline: PSL target
            '<div class="rbox" style="margin-top:14px;">' +
              '<div class="rbox-title">PSL Setting</div>' +
              '<div class="rrow">' +
                '<span class="rl">Recommended PSL setpoint</span>' +
                '<span class="rv" style="font-size:20px;">' + (r.psl_target_psig > 0 ? _rec(r) : '—') + '</span>' +
              '</div>' +
              (r.psl_from_input ?
              '<div class="rrow"><span class="rl">PSL set point checked</span><span class="rv">' + _u(r.psl_used_psig, 'pressureG', 1, 'psig') + '</span></div>' : '') +
              '<div class="rrow">' +
                '<span class="rl">Trip window (reached in time … clear of false trips)</span>' +
                '<span class="rv">' + (r.psl_target_psig > 0 ? _lim(r.leakDrawdownPressure_psig, 'pressureG', 1, 'psig', true) + ' … ' + _lim(r.psl_target_psig, 'pressureG', 1, 'psig', false) : 'none') + '</span>' +
              '</div>' +
              '<div class="rrow">' +
                '<span class="rl">Drawdown from P_flow</span>' +
                '<span class="rv">' + _u(inputs.sectionFlowingPressure_psig - r.psl_used_psig, 'pressure', 1, 'psi') + '</span>' +
              '</div>' +
            '</div>' +
            '<div style="font-size:11px;color:#8b949e;margin-top:8px;line-height:1.5"><b>Notes</b> ' +
              'Real-gas mole balance (Z by DAK): d(P/Z)/dt = q<sub>leak</sub>·P<sub>b</sub>·T/(T<sub>b</sub>·V). Pass when the set point is at least the false-trip margin ' +
              'below P_flow, above 0 psig, and reached within the required detection time. ' +
              'Well inflow and choke outflow are held at their pre-leak rates; both rise/fall to slow a real drawdown, so allow margin on the time. ' +
              'v3.0: the check was "drawdown pressure ≥ WHSIP", which a flowing well (P_flow &lt; WHSIP) can never meet, and the old PSL ' +
              '(end-of-window pressure less the margin) was not reached within the window.</div>';

        var rc = document.getElementById('wts_esdlo_resultcard');
        var rd = document.getElementById('wts_esdlo_results');
        if (rd) rd.innerHTML = tbl;
        if (rc) rc.style.display = '';

        // ── Status badge + rationale ──
        var badgeBg, badgeBorder, badgeColor, badgeIcon, badgeText;
        if (!r.pass) {
            badgeBg     = 'rgba(248,81,73,.10)';
            badgeBorder = 'rgba(248,81,73,.45)';
            badgeColor  = '#f85149';
            badgeIcon   = '✗';
            badgeText   = !r.nuisanceOk ? 'FAIL — PSL set point is inside the false-trip margin.'
                        : !r.aboveAtm  ? 'FAIL — PSL at or below atmospheric pressure never trips.'
                        : 'FAIL — the leak takes ' + _fmt(r.timeToTrip_s, 1) + ' s to reach the PSL (required ' + _fmt(inputs.esdResponseTime_s, 1) + ' s).';
        } else if (r.lowSensitivity) {
            badgeBg     = 'rgba(210,153,34,.10)';
            badgeBorder = 'rgba(210,153,34,.45)';
            badgeColor  = '#d29922';
            badgeIcon   = '⚠';
            badgeText   = 'PASS, but the drawdown in the detection time is under ' + _u(2, 'pressure', 0, 'psi') +
                          ' — comparable to gauge noise; confirm the pilot can resolve it.';
        } else {
            badgeBg     = 'rgba(63,185,80,.10)';
            badgeBorder = 'rgba(63,185,80,.45)';
            badgeColor  = '#3fb950';
            badgeIcon   = '✓';
            badgeText   = 'PASS — PSL trips ' + _fmt(r.timeToTrip_s, 2) + ' s after the leak starts (required ' +
                          _fmt(inputs.esdResponseTime_s, 1) + ' s).';
        }

        var statusHTML = '' +
            '<div class="lo-badge" style="background:' + badgeBg + ';border:1px solid ' + badgeBorder +
            ';border-radius:8px;padding:8px 12px;margin-bottom:8px;">' +
              '<div style="font-size:14px;font-weight:700;color:' + badgeColor +
              ';display:flex;align-items:center;gap:8px;margin-bottom:6px;">' +
                '<span style="font-size:16px;">' + badgeIcon + '</span>' +
                '<span>' + _esc(badgeText) + '</span>' +
              '</div>' +
            '</div>' +
            '<div style="font-size:12px;color:#c9d1d9;line-height:1.55;">' +
              _esc(r.rationale) +
            '</div>' +
            (r.warnings || []).map(function (w) {
                return '<div style="margin-top:8px;font-size:12px;color:#d29922;line-height:1.5">' + _esc('⚠ ' + w) + '</div>';
            }).join('');

        var st = document.getElementById('wts_esdlo_status');
        if (st) st.innerHTML = statusHTML;
    }

    // ───────────────────────────────────────────────────────────────
    // Module-level export marker so smoke-test can detect this layer.
    // ───────────────────────────────────────────────────────────────
    G.WTS_esdLoPilot_DEFAULTS = DEFAULTS;

    // Unit flip / standard-conditions change: repaint shown results in the
    // active system (canonical context → tagged inputs read imperial).
    function _rerun() {
        if (!_hasDoc) return;
        var rc = document.getElementById('wts_esdlo_resultcard');
        if (!rc || rc.style.display === 'none') return;
        var U = G.WTS_units;
        if (U && U.runCanonical) U.runCanonical(_runCalc); else _runCalc();
    }
    if (_hasDoc && typeof document.addEventListener === 'function') {
        document.addEventListener('wts:unit-system-changed', _rerun);
        document.addEventListener('wts:base-conditions-changed', _rerun);
    }


})();

// ─── END 24-esd-lopilot ─────────────────────────────────────────────


// ═══════════════════════════════════════════════════════════════════════
// ─── BEGIN 25-hydrate ───────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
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

        var curves = G.WTS_hydcomp && G.WTS_gascomp ? '<div class="card hy-cv"><div class="card-title">Hydrate curves</div><div class="chart-wrap"><canvas id="hy_chart" width="720" height="300"></canvas></div><div id="hy_curves"></div></div>' : '';
        body.innerHTML = '<div id="wts_hydrate_root">' + cjLink + instr + segGrid + systemCard + summaryCard + curves + marks + '</div>';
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
        '.main[data-w=s] .hy-set>.fg-item{min-width:80px}.main[data-w=s] .hy-row{grid-template-columns:repeat(3,minmax(0,1fr))}.main:is([data-w=m],[data-w=s]) .hy-row>:is(.hy-w,.hy-set){grid-column:span 2}.main[data-w=s] .hy-set>.wts-b{width:auto;padding:0 8px}.main[data-w=s] .hy-set>.wts-b::after{content:"\\00a0recommended";font-size:11.5px}.main:is([data-w=m],[data-w=s]) .hy-row>[data-hy^=wt]{display:none}.main:is([data-w=m],[data-w=s]) .hy-row>[data-hy^=rec]::after{content:attr(data-wt);display:block;font-size:11px;color:var(--text2)}';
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
            var cc = _el('card hy-cv', '<div class="card-title">Hydrate curves</div>'), cf = document.createElement('section'), was = _byId('hy_chart').closest('.card'); cc.setAttribute('data-help', 'curves'); cc.appendChild(_byId('hy_chart').closest('.chart-wrap')); cf.className = 'wts-fold'; cf.innerHTML = '<button type="button" class="wts-fold-b"><span class="wts-fold-t">Table of the curves</span><span class="wts-fold-v"></span></button><div class="wts-fold-p"></div>'; cf.lastChild.appendChild(_byId('hy_curves')); cc.appendChild(cf); if (was) was.remove(); out.insertBefore(cc, fo); G.WTS_ui.fold(cf, { key: 'hy_curves' });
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
        if (sy.comp && !sy.comp.none && r.nodes.some(function (n) { return n.hydrate_risk !== 'unknown'; })) r.curveSay = 'Hydrate T from the composition' + (sy.comp.name ? ' (' + sy.comp.name + ')' : '') + ': average error ' + _uDT(sy.comp.sour ? 2 : 1, _metric() ? 1 : 0) + ', ' + _uDT(sy.comp.a, _metric() ? 1 : 0) + ' added. Fresh water: salt makes it colder (safe side).';
        if (sy.comp || !X) return; var P = [], g = []; r.nodes.forEach(function (n, k) { if (left[k]) return; P.push(n.P_downstream_psia); g.push(WTS_hydrate_temp(n.P_downstream_psia, sy.gasSG)); if (n.inlet) { P.push(n.inlet.P_psia); g.push(n.inlet.T_hyd_F); } });
        var w = X.warmer(P, sy.gasSG, g), t = w ? w.text + ' Choose Hydrate curve: Composition.' : X.sourLine('', P); if (t) r.warnings.unshift(t);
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

})();

// ─── END 25-hydrate ─────────────────────────────────────────────


// ═══════════════════════════════════════════════════════════════════════
// ─── BEGIN 26-liquidline ───────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
// ════════════════════════════════════════════════════════════════════
// WTS ─ Layer 26 — Liquid Line / Restrictive Orifice (RO) Sizing
//
// PURPOSE
//   Analyses the gas-blowby risk through a separator's liquid control
//   valve (LCV) toward an atmospheric storage tank, and sizes a
//   restrictive orifice (RO) to throttle the gas flow such that the
//   tank's vent line can vent it without exceeding the tank pressure
//   rating.
//
//   In a typical surface test system, the separator drains oil + water
//   to an atmospheric storage tank via an LCV regulating liquid level.
//   If the LCV fails open or the separator runs dry while gas pressure
//   is at design, gas blows by through the LCV at a much higher mass
//   rate than liquid would, potentially over-pressuring the tank. An
//   RO is installed downstream of the LCV to throttle this gas flow.
//
// PUBLIC API (all on window.*)
//
//   window.renderLiquidLine(body)            — paints the calculator UI
//                                              into the host body div
//
//   window.WTS_lcv_blowby(Cv, P1_psia, gasSG, T_R)
//       → Q_gas_MMscfd  (choked-flow gas rate through an LCV with given
//                        Cv at P1 upstream, gas SG, T in °R)
//
//   window.WTS_ro_size(Q_target_MMscfd, P1_psia, gasSG, T_R)
//       → { d_64ths, d_inch, regime }
//                       (RO bore diameter — in 64ths and inches — that
//                        passes Q_target at choked conditions; regime is
//                        always 'critical' for screening purposes)
//
//   window.WTS_vent_capacity(line_NPS, line_sch, line_length_ft,
//                            tank_max_psig, gasSG, T_F)
//       → Q_max_MMscfd  (maximum gas rate the tank vent line can pass
//                        without lifting tank pressure above its rating —
//                        simplified K-method short-pipe form)
//
//   window.WTS_flammability_radii(Q_vent_MMscfd, wind_mph)
//       → { x_ft, y_ft, s_ft }
//                       (lean-flammability footprint — vertical, downwind
//                        horizontal, axial — at the RO/vent exit)
//
//   window.WTS_liquidline_compute(inputs)    — full screening calc
//       → { max_gas_through_lcv_MMscfd, ro_required, ro_max_throughput_MMscfd,
//           vent_max_capacity_MMscfd, ro_required_size_64ths,
//           protection_status, flammability, rationale, p_downstream_ro_psig }
//
// CONVENTIONS
//   • Single outer IIFE, 'use strict'.
//   • All public symbols on window.WTS_* / window.renderLiquidLine.
//   • No external runtime dependencies — pure vanilla JS, Math.*.
//   • Field units throughout (psi, °F, °R, bbl/d, MMscf/d, ft, in).
//   • Defensive against missing inputs / DOM elements.
//   • Self-test at end of file (stripped during concat by sentinel).
//
// APPROXIMATIONS
//   • LCV gas blowby uses a simplified critical-flow Cv form
//       Q [SCFH] = 816·Cv·P1 / sqrt(SG·T_R)   (critical-flow Cv form)
//     adequate for screening at critical pressure ratio (~0.5).
//   • RO sizing assumes critical flow:
//       Q [MMscfd] = 1.12e-4·d²·P1 / sqrt(SG·T_R)   d in 64ths (Cd = 1)
//   • Vent capacity is a simplified incompressible-equivalent
//       K-method w = 0.525·Y·d²·sqrt(ΔP·ρ1/K), K = f_T·L/D + 1.5,
//     the standard expansion-factor (Y) chart and sonic ΔP/P1 limit for k = 1.3.
//   • Flammability radii are scaled from a baseline footprint
//       y0=20, x0=36, s0=45 ft   at Q=25 MMscfd, wind=20 mph
//     using sqrt(Q) and small wind-tilt correction. The baseline has no
//     published source: the page labels it illustrative (4.8) and points to
//     the Dispersion page for a screening estimate.
//   • 4.8: RO discharge coefficient Cd input (default 1, conservative upper
//     bound); critical pressure behind the RO r_c·P1 (r_c 0.551, k 1.27, was
//     0.5·P1) and a choked / sub-critical note at the tank rating.
// ════════════════════════════════════════════════════════════════════

(function () {
    'use strict';

    var _hasWin = (typeof window !== 'undefined');
    var G = _hasWin ? window : (typeof globalThis !== 'undefined' ? globalThis : {});

    // ────────────────────────────────────────────────────────────
    // 1. Constants & lookup tables
    // ────────────────────────────────────────────────────────────

    // Typical Cv values for full-port equal-percentage trim LCVs.
    // Represent fully-open Cv at line size — screening defaults only.
    var LCV_CV_TABLE = {
        1: 17,
        2: 60,
        3: 130,
        4: 230,
        6: 500
    };

    // Inside-diameter (inches) lookup for common NPS / Schedule combos.
    // Schedule 40 / 80 / 160 standard wall thickness from ASME B36.10.
    var PIPE_ID_TABLE = {
        '2-40':  2.067,  '2-80':  1.939,  '2-160': 1.687,
        '3-40':  3.068,  '3-80':  2.900,  '3-160': 2.624,
        '4-40':  4.026,  '4-80':  3.826,  '4-160': 3.438,
        '6-40':  6.065,  '6-80':  5.761,  '6-160': 5.187,
        '8-40':  7.981,  '8-80':  7.625,  '8-160': 6.813,
        '10-40': 10.020, '10-80': 9.562,  '10-160': 8.500,
        '12-40': 11.938, '12-80': 11.374, '12-160': 10.126
    };

    // Choked (critical) flow of an ideal gas through a round bore of d/64 in,
    // discharge coefficient 1 (ideal nozzle — an upper bound on RO throughput,
    // hence conservative for tank protection). API 520 Eq. 2 with Kd = 1:
    //   W [lb/h] = C·A·P1·sqrt(M/T),  C = 520·sqrt(k·(2/(k+1))^((k+1)/(k−1)))
    //   Q [scf/d] = 24·379.49·W/M,    M = 28.9647·SG,  k = 1.27 (natural gas)
    // → Q [MMscfd] = RO_K · d² · P1 / sqrt(SG·T_R),  RO_K ≈ 1.12e-4.
    // (The old constant 1.875e-4 implied a discharge coefficient of ~1.7.)
    var RO_K = (function () {
        var k = 1.27;
        var C = 520 * Math.sqrt(k * Math.pow(2 / (k + 1), (k + 1) / (k - 1)));
        var A_per_d2 = Math.PI / 4 / (64 * 64);          // in² per (64ths)²
        return 24 * 379.49 * C * A_per_d2 / Math.sqrt(28.9647) * 1e-6;
    })();

    function _pipeID(nps, sch) {
        var key = String(nps) + '-' + String(sch);
        if (PIPE_ID_TABLE[key]) return PIPE_ID_TABLE[key];
        // Fallback: use NPS as nominal ID (conservative)
        var n = Number(nps);
        return isFinite(n) && n > 0 ? n : 4;
    }

    // ────────────────────────────────────────────────────────────
    // 2. Engineering primitives (pure functions)
    // ────────────────────────────────────────────────────────────

    /**
     * Gas blowby through a control valve at choked conditions.
     * Uses a simplified critical-flow Cv form.
     *
     *   Q [SCFH] = 816·Cv·P1 / sqrt(SG·T_R)
     *   Q [MMscfd] = Q[SCFD] · 1e-6
     *
     * @param {number} Cv      valve flow coefficient (gpm @ 1 psi for liquid)
     * @param {number} P1_psia upstream absolute pressure (psia)
     * @param {number} gasSG   gas specific gravity (air = 1)
     * @param {number} T_R     gas temperature (°Rankine)
     * @returns {number} Q_gas in MMscfd
     */
    function WTS_lcv_blowby(Cv, P1_psia, gasSG, T_R) {
        Cv      = Number(Cv);
        P1_psia = Number(P1_psia);
        gasSG   = Number(gasSG);
        T_R     = Number(T_R);
        if (!(Cv > 0) || !(P1_psia > 0) || !(gasSG > 0) || !(T_R > 0)) return 0;
        // Critical-flow Cv gas equation (P2 ≤ ~0.5·P1):
        //   Q [SCFH] = 816·Cv·P1 / sqrt(SG·T_R)
        // 4.8 (audit safety-lcv-blowby-constant-comment): this is NOT equal to the ISA
        // choked form 1360·Cv·P1·Fk·xT·Y·sqrt(x/(G·T)) with Y = 0.667, x = xT = 0.72
        // (1360·0.667·√0.72 = 769.7): 816 is 6 % above it for Fk = 1 and 11 % above it
        // for natural gas (k 1.27, Fk 0.907). Kept as a conservative upper bound on the
        // blowby (a larger blowby is the safe side for tank protection).
        // The old code used 1360·Cv·P1/sqrt(SG·T) as SCF/DAY, understating blowby ~14×.
        var Q_scfh = 816 * Cv * P1_psia / Math.sqrt(gasSG * T_R);
        return Q_scfh * 24 * 1e-6; // MMscfd
    }

    /**
     * Restrictive Orifice sizing — find bore diameter that passes Q_target
     * at choked flow.
     *
     *   Q [MMscfd] = RO_K · d² · P1 / sqrt(SG·T_R)    (d in 64ths, RO_K ≈ 1.12e-4)
     *
     * @param {number} Q_target_MMscfd  target gas rate
     * @param {number} P1_psia          upstream absolute pressure
     * @param {number} gasSG            gas specific gravity
     * @param {number} T_R              gas temperature (°Rankine)
     * @returns {{d_64ths:number, d_inch:number, regime:string}}
     */
    // 4.8 (audit safety-improve-liquidline-method): discharge coefficient Cd on the RO (default 1 =
    // the ideal-nozzle upper bound, conservative for tank protection: the largest flow per bore, so the
    // smallest required bore). A sharp-edged plate in choked gas flow runs below 1; a lower Cd enlarges
    // the bore needed for the same vent capacity.
    var K_GAS = 1.27, R_CRIT = Math.pow(2 / (K_GAS + 1), K_GAS / (K_GAS - 1));   // 0.5512
    function _cd(cd) { cd = Number(cd); return (isFinite(cd) && cd > 0 && cd <= 1) ? cd : 1; }
    // 6.6 (review p12): real gas in front of the bore, Q ∝ 1/√Z (API 520 Eq. 2 with its Z). Z of the shared engine (Sutton + DAK), at most 1, so a bore never
    // passes less than with the ideal gas of before. Provisional: the vent and the blowby through the LCV keep their own simple laws.
    function _z(z) { z = Number(z); return isFinite(z) && z > 0.2 && z < 1 ? z : 1; }
    function _gasZ(P1_psia, gasSG, T_F) { try { var r = typeof G.WTS_gaspvt_z === 'function' ? G.WTS_gaspvt_z({ sg: gasSG, p: P1_psia, t: T_F }) : null; return r && r.ok ? _z(r.z) : 1; } catch (e) { return 1; } }
    function WTS_ro_size(Q_target_MMscfd, P1_psia, gasSG, T_R, Cd, Z) {
        Cd = _cd(Cd);
        Q_target_MMscfd = Number(Q_target_MMscfd);
        P1_psia = Number(P1_psia);
        gasSG   = Number(gasSG);
        T_R     = Number(T_R);
        if (!(Q_target_MMscfd > 0) || !(P1_psia > 0) || !(gasSG > 0) || !(T_R > 0)) {
            return { d_64ths: 0, d_inch: 0, regime: 'critical' };
        }
        var d_sq = Q_target_MMscfd * Math.sqrt(gasSG * T_R * _z(Z)) / (Cd * RO_K * P1_psia);
        var d_64 = Math.sqrt(Math.max(0, d_sq));
        return {
            d_64ths: d_64,
            d_inch:  d_64 / 64,
            regime:  'critical'
        };
    }

    /**
     * Inverse of WTS_ro_size — given bore (64ths), what flow does it pass.
     */
    function WTS_ro_flow(d_64ths, P1_psia, gasSG, T_R, Cd, Z) {
        Cd = _cd(Cd);
        d_64ths = Number(d_64ths);
        P1_psia = Number(P1_psia);
        gasSG   = Number(gasSG);
        T_R     = Number(T_R);
        if (!(d_64ths > 0) || !(P1_psia > 0) || !(gasSG > 0) || !(T_R > 0)) return 0;
        return Cd * RO_K * d_64ths * d_64ths * P1_psia / Math.sqrt(gasSG * T_R * _z(Z));
    }

    /**
     * Vent line max allowable capacity — simplified screening.
     *
     *   K method: w = 0.525·Y·d²·sqrt(ΔP·ρ1/K)  (see body)
     *
     * with ΔP = tank rating (psig) to atmosphere, ρ1 at tank conditions.
     *
     * @param {number} line_NPS       nominal pipe size (in)
     * @param {number} line_sch       schedule (40, 80, 160)
     * @param {number} line_length_ft total run length (ft)  — informational
     * @param {number} tank_max_psig  tank max design pressure (psig)
     * @param {number} gasSG          gas specific gravity
     * @param {number} T_F            tank/gas temperature (°F)
     */
    function WTS_vent_capacity(line_NPS, line_sch, line_length_ft, tank_max_psig, gasSG, T_F) {
        line_NPS      = Number(line_NPS);
        line_sch      = Number(line_sch);
        tank_max_psig = Number(tank_max_psig);
        gasSG         = Number(gasSG);
        T_F           = Number(T_F);
        if (!(line_NPS > 0) || !(tank_max_psig > 0) || !(gasSG > 0)) return 0;

        // K-method compressible discharge through a line to atmosphere
        // (with the net expansion factor Y from the standard chart, k ≈ 1.3):
        //   w [lb/s] = 0.525 · Y · d² · sqrt(ΔP · ρ1 / K)
        //   K = f_T·L/D + 0.5 (entrance) + 1.0 (exit),  f_T fully-turbulent
        //   Darcy factor for commercial steel (ε = 0.0018 in).
        //   ΔP/P1 is capped at the sonic limit for that K (choked line).
        // Replaces the earlier ad-hoc form (K = 0.6 × 1.10 "margin", density at
        // mean pressure, 5 %/100 ft length penalty), which over-predicted
        // capacity ~1.7× for the default 6" × 100 ft line — non-conservative.
        var ID_in = _pipeID(line_NPS, line_sch || 40);
        var L_ft  = (isFinite(line_length_ft) && line_length_ft > 0) ? Number(line_length_ft) : 0;
        var T_R   = (isFinite(T_F) ? T_F : 100) + 459.67;
        var MW    = gasSG * 28.9647;
        var P1    = tank_max_psig + 14.7;                 // tank at its rating, psia
        var rho1  = P1 * MW / (10.732 * T_R);             // lb/ft³ at tank
        if (!(rho1 > 0)) return 0;

        var relRough = 0.0018 / (3.7 * ID_in);
        var fT = 0.25 / Math.pow(Math.log10(relRough), 2);
        var K  = fT * L_ft / (ID_in / 12) + 1.5;

        // Standard-chart limiting ΔP/P1 and Y at sonic velocity, k = 1.3.
        var KT = [1.2, 1.5, 2, 3, 4, 6, 8, 10, 15, 20, 40, 100];
        var XT = [0.525, 0.550, 0.593, 0.642, 0.678, 0.722, 0.750, 0.773, 0.807, 0.831, 0.877, 0.920];
        var YT = [0.612, 0.631, 0.635, 0.658, 0.670, 0.685, 0.698, 0.705, 0.718, 0.718, 0.718, 0.718];
        var xLim, yLim;
        if (K <= KT[0]) { xLim = XT[0]; yLim = YT[0]; }
        else if (K >= KT[KT.length - 1]) { xLim = XT[XT.length - 1]; yLim = YT[YT.length - 1]; }
        else {
            for (var i = 0; i < KT.length - 1; i++) {
                if (K >= KT[i] && K <= KT[i + 1]) {
                    var fr = (Math.log(K) - Math.log(KT[i])) / (Math.log(KT[i + 1]) - Math.log(KT[i]));
                    xLim = XT[i] + fr * (XT[i + 1] - XT[i]);
                    yLim = YT[i] + fr * (YT[i + 1] - YT[i]);
                    break;
                }
            }
        }
        var x = tank_max_psig / P1;
        var Y;
        if (x >= xLim) { x = xLim; Y = yLim; }
        else Y = 1 - (1 - yLim) * x / xLim;                // Fig. A-22 lines ≈ straight
        var dP = x * P1;

        var w_lbs = 0.525 * Y * ID_in * ID_in * Math.sqrt(dP * rho1 / K);
        return w_lbs * 86400 / MW * 379.49 * 1e-6;         // MMscfd (60 °F, 14.696 psia)
    }

    /**
     * Lean flammability radii — simplified jet-flame footprint for the gas
     * exiting the RO/vent stack.
     *
     * Baseline at Q=25 MMscfd, wind=20 mph:
     *   y₀=20 ft, x₀=36 ft, s₀=45 ft
     * Scaling: length_scale = sqrt(Q/25);  wind_tilt = 1 + 0.01·(W − 20).
     *
     * @param {number} Q_vent_MMscfd  flow at the vent/RO exit
     * @param {number} wind_mph       wind speed
     * @returns {{x_ft:number, y_ft:number, s_ft:number}}
     */
    function WTS_flammability_radii(Q_vent_MMscfd, wind_mph) {
        Q_vent_MMscfd = Number(Q_vent_MMscfd);
        wind_mph      = Number(wind_mph);
        if (!isFinite(Q_vent_MMscfd) || Q_vent_MMscfd < 0) Q_vent_MMscfd = 0;
        if (!isFinite(wind_mph)) wind_mph = 20;

        var Q_ref = 25;
        var scale = Math.sqrt(Math.max(Q_vent_MMscfd, 0.01) / Q_ref);
        var wind_tilt = 1 + 0.01 * (wind_mph - 20);
        if (wind_tilt < 0.6) wind_tilt = 0.6;
        if (wind_tilt > 1.6) wind_tilt = 1.6;

        return {
            y_ft: 20 * scale,
            x_ft: 36 * scale * wind_tilt,
            s_ft: 45 * scale
        };
    }

    /**
     * Full liquid-line / RO compute — the workhorse.
     *
     * @param {Object} inputs see UI doc / file header
     * @returns {Object}      composite result with status & rationale
     */
    function WTS_liquidline_compute(inputs) {
        inputs = inputs || {};
        var sepP_psig   = Number(inputs.sepDesignPressure_psig);
        var oilRate_bpd = Number(inputs.oilRate_bpd);
        var gasSG       = Number(inputs.gasSG);
        var qGas_MMscfd = Number(inputs.gasFlowRate_MMscfd);
        var T_F         = Number(inputs.gasTemp_F);
        var lcv_size    = Number(inputs.lcv_size_in);
        var ro_cd       = _cd(inputs.ro_cd);
        var ro_size_64  = Number(inputs.ro_size_64ths);
        var vent_NPS    = Number(inputs.vent_NPS);
        var vent_sch    = Number(inputs.vent_sch);
        var vent_len    = Number(inputs.vent_length_ft);
        var tankP_psig  = Number(inputs.tank_design_pressure_psig);
        var wind        = Number(inputs.wind_mph);

        if (!isFinite(sepP_psig)) sepP_psig = 1440;
        if (!isFinite(gasSG))     gasSG = 0.78;
        if (!isFinite(qGas_MMscfd)) qGas_MMscfd = 25;
        if (!isFinite(T_F))       T_F = 100;
        if (!isFinite(tankP_psig)) tankP_psig = 50;
        if (!isFinite(wind))      wind = 20;
        if (!isFinite(vent_NPS))  vent_NPS = 6;
        if (!isFinite(vent_sch))  vent_sch = 40;
        if (!isFinite(vent_len))  vent_len = 100;
        if (!isFinite(lcv_size))  lcv_size = 4;

        var T_R = T_F + 459.67;
        var P1_psia = sepP_psig + 14.7;
        var Z1 = _gasZ(P1_psia, gasSG, T_F);

        // Cv from LCV size table
        var Cv = LCV_CV_TABLE[lcv_size] || LCV_CV_TABLE[4];

        // 1. Max gas blowby through LCV at design separator pressure
        var Q_lcv = WTS_lcv_blowby(Cv, P1_psia, gasSG, T_R);

        // 2. Vent line max capacity
        var Q_vent = WTS_vent_capacity(vent_NPS, vent_sch, vent_len, tankP_psig, gasSG, T_F);

        // 3. RO required if blowby > vent capacity
        var ro_required = (Q_lcv > Q_vent);

        // 4. Required RO bore size to drop Q_lcv → Q_vent at separator pressure
        var ro_target_size = NaN;
        if (ro_required && Q_vent > 0) {
            ro_target_size = WTS_ro_size(Q_vent, P1_psia, gasSG, T_R, ro_cd, Z1).d_64ths;
        }

        // 5. Throughput of installed RO at the design pressure
        var Q_ro_installed = isFinite(ro_size_64) && ro_size_64 > 0
            ? WTS_ro_flow(ro_size_64, P1_psia, gasSG, T_R, ro_cd, Z1)
            : NaN;

        // 6. Critical (choked-flow) pressure behind the RO: r_c·P1 with
        //    r_c = (2/(k+1))^(k/(k−1)) = 0.551 for k = 1.27 (was 0.5·P1).
        //    The RO stays choked while the tank pressure is below it; at a
        //    higher tank pressure the RO is sub-critical and passes less than
        //    the choked rate used above (conservative), so only a note.
        var p_down_ro_psig = R_CRIT * P1_psia - 14.7;
        if (p_down_ro_psig < 0) p_down_ro_psig = 0;
        var ro_choked_at_tank = (tankP_psig + 14.7) <= R_CRIT * P1_psia;

        // 7. Protection status
        var protection_status = 'green';
        var rationale = '';
        var q_ = function (v) { return _u(v, 'gasRate', 2, 'MMscfd', 1); };
        var none = 'No bore protects a tank with a max design pressure of ' + _u(Math.max(0, tankP_psig), 'pressureG', 0, 'psig') + ': its vent takes no gas (LCV blowby ' + q_(Q_lcv) + '). Enter the design pressure of the tank.';
        if (Q_lcv <= Q_vent) {
            rationale = 'LCV blowby (' + q_(Q_lcv) +
                ') is below vent capacity (' + q_(Q_vent) +
                '). No RO required for tank protection.';
        } else if (isFinite(Q_ro_installed) && Q_ro_installed <= Q_vent) {
            rationale = 'LCV blowby (' + q_(Q_lcv) +
                ') exceeds vent capacity but the installed ' +
                _in64(ro_size_64) + '" RO throttles flow to ' +
                q_(Q_ro_installed) + ', below the ' +
                q_(Q_vent) + ' vent limit. Adequate.';
        } else if (isFinite(Q_ro_installed) && Q_ro_installed > Q_vent) {
            protection_status = 'red';
            // 6.6: a restriction orifice protects when its bore is small enough, so a bore above the limit is too large (it was called undersized)
            rationale = isFinite(ro_target_size) ? 'RO is too large: ' + _in64(ro_size_64) +
                '" passes ' + q_(Q_ro_installed) +
                ' > vent ' + q_(Q_vent) +
                '. Reduce RO bore to ' + _bore(ro_target_size) + '" or smaller.' : none;
        } else {
            protection_status = 'red';
            rationale = isFinite(ro_target_size) ? 'LCV blowby (' + q_(Q_lcv) +
                ') exceeds vent capacity (' + q_(Q_vent) +
                '). Install RO with a bore of ' + _bore(ro_target_size) + '" or smaller to protect tank.' : none;
        }

        // 8. Flammability footprint at vent exit (post-RO Q ≈ Q_vent target)
        var Q_at_vent = isFinite(Q_ro_installed) && Q_ro_installed > 0
            ? Math.min(Q_ro_installed, Q_lcv)
            : Q_lcv;
        var flammability = WTS_flammability_radii(Q_at_vent, wind);

        return {
            max_gas_through_lcv_MMscfd: Q_lcv,
            ro_required: ro_required,
            ro_max_throughput_MMscfd: isFinite(Q_ro_installed) ? Q_ro_installed : null,
            vent_max_capacity_MMscfd: Q_vent,
            ro_required_size_64ths: isFinite(ro_target_size) ? ro_target_size : null,
            protection_status: protection_status,
            p_downstream_ro_psig: p_down_ro_psig,
            p_critical_ro_psig: p_down_ro_psig,
            ro_choked_at_tank_rating: ro_choked_at_tank,
            ro_cd: ro_cd, ro_z: Z1,
            flammability_basis: 'illustrative',
            flammability: flammability,
            rationale: rationale
        };
    }

    // ────────────────────────────────────────────────────────────
    // 3. UI rendering
    // ────────────────────────────────────────────────────────────

    function _$(id) {
        return (typeof document !== 'undefined') ? document.getElementById(id) : null;
    }
    function _val(id, fallback) {
        var el = _$(id);
        if (!el) return fallback;
        var v = parseFloat(el.value);
        return isFinite(v) ? v : fallback;
    }
    function _selVal(id, fallback) {
        var el = _$(id);
        if (!el) return fallback;
        return el.value;
    }
    // Display in the active unit system (22-units.js); calcs stay imperial.
    function _metric() {
        var U = G.WTS_units;
        return !!(U && U.getSystem && U.getSystem() === 'metric' && U.format);
    }
    function _u(v, cat, dp, impLabel, dpMet) {
        if (v == null || !isFinite(v)) return 'n/a';
        if (_metric()) { var f = G.WTS_units.format(v, cat); return Number(f.value).toFixed(dpMet == null ? dp : dpMet) + ' ' + f.label; }
        return Number(v).toFixed(dp) + ' ' + impLabel;
    }
    // the largest bore that still protects, rounded down to a tenth: that number typed into RO Size has to pass (6.6). A bore as it was typed.
    function _bore(d) { return (Math.floor(d * 10 * (1 - 1e-9)) / 10).toFixed(1) + '/64'; }
    function _in64(d) { return String(+Number(d).toFixed(2)) + '/64'; }
    function _setText(id, txt) {
        var el = _$(id);
        if (el) el.textContent = txt;
    }

    // Inline SVG schematic — separator ▶ LCV ▶ RO ▶ vent ▶ atmospheric tank
    var SCHEMATIC_SVG = ''
        + '<svg viewBox="0 0 760 200" xmlns="http://www.w3.org/2000/svg" '
        + 'style="width:100%;max-width:760px;height:auto;background:#0d1117;'
        + 'border-radius:6px;border:1px solid rgba(88,166,255,0.18)">'
        // separator
        + '<rect x="20" y="60" width="120" height="100" rx="8" '
        +   'fill="#161b22" stroke="#58a6ff" stroke-width="1.5"/>'
        + '<text x="80" y="56" fill="#c9d1d9" font-size="11" '
        +   'text-anchor="middle" font-family="monospace">SEPARATOR</text>'
        + '<line x1="40" y1="105" x2="120" y2="105" stroke="#58a6ff" '
        +   'stroke-width="0.7" stroke-dasharray="3 3"/>'
        + '<text x="80" y="100" fill="#58a6ff" font-size="9" '
        +   'text-anchor="middle">gas</text>'
        + '<text x="80" y="125" fill="#79c0ff" font-size="9" '
        +   'text-anchor="middle">oil + water</text>'
        // liquid line out
        + '<line x1="140" y1="135" x2="220" y2="135" stroke="#79c0ff" '
        +   'stroke-width="2"/>'
        // LCV
        + '<polygon points="220,125 240,135 220,145 240,145 260,135 240,125" '
        +   'fill="#21262d" stroke="#f0883e" stroke-width="1.5"/>'
        + '<text x="240" y="115" fill="#f0883e" font-size="10" '
        +   'text-anchor="middle" font-family="monospace">LCV</text>'
        + '<text x="240" y="161" fill="#8b949e" font-size="9" '
        +   'text-anchor="middle">level ctl</text>'
        // line LCV → RO
        + '<line x1="260" y1="135" x2="370" y2="135" stroke="#79c0ff" '
        +   'stroke-width="2"/>'
        // RO (yellow flag)
        + '<rect x="370" y="120" width="40" height="30" '
        +   'fill="#f8e3a1" stroke="#d4a017" stroke-width="1.5"/>'
        + '<line x1="380" y1="120" x2="400" y2="150" stroke="#d4a017" '
        +   'stroke-width="1"/>'
        + '<line x1="400" y1="120" x2="380" y2="150" stroke="#d4a017" '
        +   'stroke-width="1"/>'
        + '<text x="390" y="115" fill="#d4a017" font-size="10" '
        +   'text-anchor="middle" font-family="monospace">RO</text>'
        // line RO → tank
        + '<line x1="410" y1="135" x2="540" y2="135" stroke="#79c0ff" '
        +   'stroke-width="2"/>'
        // tank
        + '<rect x="540" y="60" width="180" height="120" rx="6" '
        +   'fill="#161b22" stroke="#3fb950" stroke-width="1.5"/>'
        // the label sits left of the vent stack (x 615-645): over the tank it was hidden behind the stack (UI audit after 6.1.1)
        + '<text x="578" y="56" fill="#c9d1d9" font-size="11" '
        +   'text-anchor="middle" font-family="monospace">ATM TANK</text>'
        // vent stack
        + '<rect x="615" y="20" width="30" height="40" '
        +   'fill="#161b22" stroke="#3fb950" stroke-width="1.5"/>'
        + '<text x="630" y="14" fill="#3fb950" font-size="9" '
        +   'text-anchor="middle" font-family="monospace">VENT</text>'
        // labels
        + '<text x="200" y="180" fill="#8b949e" font-size="9">P₁ at sep</text>'
        + '<text x="425" y="180" fill="#8b949e" font-size="9">P₂ ≤ 0.55·P₁ (choked)</text>'
        + '</svg>';

    function renderLiquidLine(body) {
        if (!body) return;

        // Page header (matches the rest of the suite)
        _setText('pgTitle', 'Liquid Line / RO Sizing');
        _setText('pgSub',   'Gas blowby protection from separator → atmospheric storage tank.');

        body.innerHTML = '<div id="wts_ll_root">'
        + '<div class="ll-draw" style="margin-bottom:14px">' + SCHEMATIC_SVG + '</div>'

        + '<div class="cols-2">'
        + '  <div>'
        // GAS BLOWBY card
        + '    <div class="card"><div class="card-title">Gas Blowby</div>'
        + '      <div class="fg">'
        + '        <div class="fg-item"><label>Separator Press (psig)</label>'
        + '          <input type="number" id="wts_ll_sep_p" value="1440" step="10"></div>'
        + '        <div class="fg-item"><label>Oil Rate (bbl/d)</label>'
        + '          <input type="number" id="wts_ll_qoil" value="2500" step="50"></div>'
        + '        <div class="fg-item"><label>Oil Temp (°F)</label>'
        + '          <input type="number" id="wts_ll_t_oil" value="100" step="5"></div>'
        + '        <div class="fg-item"><label>Oil SG</label>'
        + '          <input type="number" id="wts_ll_sg_oil" value="0.85" step="0.01"></div>'
        + '        <div class="fg-item"><label>Gas SG</label>'
        + '          <input type="number" id="wts_ll_sg_gas" value="0.78" step="0.01"></div>'
        + '        <div class="fg-item"><label>Gas Flow Rate (MMscf/d)</label>'
        + '          <input type="number" id="wts_ll_q_gas" value="25" step="1"></div>'
        + '        <div class="fg-item"><label>Cond. GOR (scf/bbl)</label>'
        + '          <input type="number" id="wts_ll_gor" value="" readonly '
        +             'style="background:rgba(88,166,255,0.06);cursor:not-allowed;color:var(--text2)"></div>'
        + '        <div class="fg-item"><label>LCV Size (in)</label>'
        + '          <select id="wts_ll_lcv">'
        + '            <option value="1">1"</option>'
        + '            <option value="2">2"</option>'
        + '            <option value="3">3"</option>'
        + '            <option value="4" selected>4"</option>'
        + '            <option value="6">6"</option>'
        + '          </select></div>'
        + '        <div class="fg-item"><label>LCV Type</label>'
        + '          <select id="wts_ll_lcvtype">'
        + '            <option value="full_eq">FULL PORT EQUAL %</option>'
        + '          </select></div>'
        + '      </div>'
        + '    </div>'
        // RO card
        + '    <div class="card"><div class="card-title">Restrictive Orifice</div>'
        + '      <div class="fg">'
        + '        <div class="fg-item"><label>RO Size (64ths in)</label>'
        + '          <input type="number" id="wts_ll_ro_size" value="58" step="1"></div>'
        + '        <div class="fg-item"><label>RO Discharge Coefficient Cd</label>'
        + '          <input type="number" id="wts_ll_ro_cd" value="1" step="0.01" min="0.5" max="1"></div>'
        + '        <div class="fg-item"><label>Tank Max Design (psig)</label>'
        + '          <input type="number" id="wts_ll_tank_p" value="50" step="5"></div>'
        + '        <div class="fg-item"><label>Tank Type</label>'
        + '          <select id="wts_ll_tank_type">'
        + '            <option value="atm" selected>Atmospheric</option>'
        + '            <option value="pressure">Pressure</option>'
        + '          </select></div>'
        + '      </div>'
        + '    </div>'
        + '  </div>'

        + '  <div>'
        // VENT LINE card
        + '    <div class="card"><div class="card-title">Vent Line</div>'
        + '      <div class="fg">'
        + '        <div class="fg-item"><label>NPS (in)</label>'
        + '          <select id="wts_ll_vent_nps">'
        + '            <option value="2">2"</option>'
        + '            <option value="3">3"</option>'
        + '            <option value="4">4"</option>'
        + '            <option value="6" selected>6"</option>'
        + '            <option value="8">8"</option>'
        + '            <option value="10">10"</option>'
        + '            <option value="12">12"</option>'
        + '          </select></div>'
        + '        <div class="fg-item"><label>Schedule</label>'
        + '          <select id="wts_ll_vent_sch">'
        + '            <option value="40" selected>40</option>'
        + '            <option value="80">80</option>'
        + '            <option value="160">160</option>'
        + '          </select></div>'
        + '        <div class="fg-item"><label>Length (ft)</label>'
        + '          <input type="number" id="wts_ll_vent_len" value="100" step="10"></div>'
        + '        <div class="fg-item"><label>Wind Velocity (mph)</label>'
        + '          <input type="number" id="wts_ll_wind" value="20" step="1"></div>'
        + '      </div>'
        + '      <div class="ll-note" style="font-size:10px;color:var(--text3,#8b949e);margin-top:6px">'
        +        'Flammability footprint scales with √Q at the vent exit.'
        + '      </div>'
        + '    </div>'
        // Calculate
        + '    <div class="btn-row" style="flex-wrap:wrap">'
        + '      <button class="btn btn-primary" id="wts_ll_calc_btn">▶ Calculate</button>'
        + '    </div>'
        + '    <div id="wts_ll_results" style="margin-top:12px"></div>'
        + '  </div>'
        + '</div>'
        + '</div>';

        // Wire condition-GOR auto-update
        function _refreshGOR() {
            var q  = _val('wts_ll_q_gas', 25);
            var qo = _val('wts_ll_qoil', 2500);
            var el = _$('wts_ll_gor');
            if (el && qo > 0) {
                el.value = (q * 1e6 / qo).toFixed(0);
            }
        }
        _refreshGOR();

        var btn = _$('wts_ll_calc_btn');
        if (btn) btn.onclick = function () { _renderResults(); };

        G.WTS_pageRecalc = G.WTS_pageRecalc || {};
        G.WTS_pageRecalc.liquidline = G.calcLiquidLine = function () {
            if (!_$('wts_ll_root')) return;
            _refreshGOR();
            _renderResults();
        };
        if (_mountKit(_$('wts_ll_root'))) { _renderResults(); return; }      // 6.6: one calculation per finished entry
        // 4.6.2: results follow the inputs — recalculated on every edit and
        // (host PAGE_HOOKS.liquidline → WTS_pageRecalc.liquidline) after a reload
        // or a project open; they used to show the 1440 psig defaults until
        // Calculate was pressed.
        var root = _$('wts_ll_root');
        if (root && typeof root.addEventListener === 'function') {
            var onEdit = function (e) {
                var id = (e && e.target && e.target.id) || '';
                if (id.indexOf('wts_ll_') !== 0 || id === 'wts_ll_gor') return;
                _refreshGOR();
                _renderResults();
            };
            root.addEventListener('input', onEdit);
            root.addEventListener('change', onEdit);
        }
        // First render
        _renderResults();
    }

    // ── the form of the page (6.6: WTS_pageKit, docs/UI-PLAN.md chapter 5) ──
    var _last = null;                                  // the last result, for the answers
    var _strip = null;                                 // the line of equipment on the screen (23-esd-hipilot.js); the drawing itself stays for the report
    function _drawStrip(i, r) {
        if (!_strip) return; var bad = r.protection_status === 'red' ? 'bad' : 'ok', ro = isFinite(i.ro_size_64ths) && i.ro_size_64ths > 0;
        _strip.innerHTML = G.WTS_flowLine.html([{ name: 'Separator', sub: _u(i.sepDesignPressure_psig, 'pressureG', 0, 'psig') }, { name: 'LCV', sub: i.lcv_size_in + ' in' }, { name: 'RO', sub: ro ? _in64(i.ro_size_64ths) + ' in' : 'none', st: r.ro_required ? bad : null }, { name: 'Tank', sub: _u(i.tank_design_pressure_psig, 'pressureG', 0, 'psig'), st: bad }, { name: 'Vent', sub: i.vent_NPS + ' in' }],
            'Gas that blows by the LCV goes through the RO into the tank and leaves through the vent.', 60);
    }
    var CSS = '.main:is([data-w=xl],[data-w=l],[data-w=m]) #wts_ll_results{display:flex;flex-wrap:wrap;gap:0 8px;align-items:flex-start}.main:is([data-w=xl],[data-w=l],[data-w=m]) #wts_ll_results>.card{flex:1 1 250px;min-width:0}.main:is([data-w=xl],[data-w=l],[data-w=m]) #wts_ll_results>.card:first-child{flex:1.7 1 330px}#wts_ll_root .wts-out{display:flex;flex-direction:column}#wts_ll_root .wts-out>.ll-draw{order:3;margin:0!important}#wts_ll_root .ll-draw svg{display:block;margin:0 auto}' +
        '#wts_ll_results .card{display:flex;flex-direction:column;padding:8px 12px}#wts_ll_results .card>*{order:2}#wts_ll_results .card>.card-title{order:0}#wts_ll_results .card>.ll-why{order:1;margin:0 0 6px!important;font-size:12.5px!important;line-height:1.4;border-left:3px solid var(--green)!important}#wts_ll_results .card>.ll-why.ll-red{border-left-color:var(--red)!important;color:var(--red)!important}#wts_ll_results td{padding:3px 0 3px 6px!important}#wts_ll_results td:first-child{padding-left:0!important}.main:is([data-w=xl],[data-w=l],[data-w=m]) #wts_ll_results .card:first-child table:first-of-type td:first-child{white-space:nowrap}#wts_ll_results .card>.ll-why{color:var(--text)!important}' +
        '#wts_ll_root .fs-host{order:3;padding:8px 0;border:1px solid var(--border);border-radius:8px;background:var(--bg2)}';
    function _css() { if (typeof document === 'undefined' || !document.head || !document.createElement || _$('wts_ll_css')) return; var s = document.createElement('style'); s.id = 'wts_ll_css'; s.textContent = CSS; document.head.appendChild(s); }
    function _mountKit(root) {
        var P = G.WTS_pageKit; if (!P || !root || !root.querySelectorAll) return false; _css();
        var rec = ['wts_ll_q_gas', 'wts_ll_qoil', 'wts_ll_gor', 'wts_ll_sg_oil', 'wts_ll_lcvtype', 'wts_ll_tank_type'], draw = root.querySelector('.ll-draw'), say = document.createElement('div'); say.className = 'll-note ll-rec rp-skip'; say.style.cssText = 'font-size:11.5px;color:var(--text2);margin-top:4px'; say.textContent = 'For the record: no result on this page depends on these fields.'; root.appendChild(say);
        var F = P.mount('liquidline', root, {
            live: [['calcLiquidLine', 'wts_ll_results']], columns: false,
            left: [{ head: 'Gas blowby', ids: ['wts_ll_sep_p', 'wts_ll_t_oil', 'wts_ll_sg_gas', 'wts_ll_lcv'] }, { head: 'Restriction orifice and tank', ids: ['wts_ll_ro_size', 'wts_ll_ro_cd', 'wts_ll_tank_p'] },
                { head: 'Vent line', ids: ['wts_ll_vent_nps', 'wts_ll_vent_sch', 'wts_ll_vent_len', 'wts_ll_wind'], el: '.ll-note:not(.ll-rec)' },
                { fold: 'Recorded only', key: 'rec', ids: rec, el: '.ll-rec' }],
            short: { wts_ll_ro_cd: 'RO discharge coefficient', wts_ll_vent_nps: 'Vent size, NPS', wts_ll_vent_len: 'Vent length', wts_ll_vent_sch: 'Vent schedule', wts_ll_tank_p: 'Tank design pressure' },
            rules: { wts_ll_sep_p: ['Separator pressure', 0, Infinity, '', { above: true }], wts_ll_t_oil: ['Oil temperature', -459.6, Infinity], wts_ll_sg_gas: ['Gas gravity', 0, Infinity, '', { above: true }], wts_ll_ro_size: ['RO size in 64ths', 0, Infinity], wts_ll_ro_cd: ['RO discharge coefficient', 0.5, 1],
                wts_ll_tank_p: ['Tank design pressure', 0, Infinity], wts_ll_vent_len: ['Vent length', 0, Infinity, '', { above: true }], wts_ll_wind: ['Wind velocity', 0, Infinity], wts_ll_q_gas: ['Gas flow rate', 0, Infinity], wts_ll_qoil: ['Oil rate', 0, Infinity, '', { above: true }], wts_ll_sg_oil: ['Oil gravity', 0, Infinity, '', { above: true }] },
            answers: function () {
                var r = _last, q = function (v) { return v == null || !isFinite(v) ? '—' : _u(v, 'gasRate', 2, 'MMscfd', 0); }; if (!r) return [{ label: 'Tank', value: '—' }];
                var bad = r.protection_status === 'red'; return [{ label: 'Tank', value: bad ? 'NOT PROTECTED' : 'Protected', st: bad ? 'bad' : 'ok', at: '.ll-why' }, { label: 'LCV blowby', value: q(r.max_gas_through_lcv_MMscfd), st: bad ? 'bad' : null }, { label: 'Vent capacity', value: q(r.vent_max_capacity_MMscfd) },
                    { label: 'RO passes', value: q(r.ro_max_throughput_MMscfd), st: r.ro_required && !(r.ro_max_throughput_MMscfd <= r.vent_max_capacity_MMscfd) ? 'bad' : null }, { label: 'RO bore, at most', value: !r.ro_required ? 'no RO needed' : r.ro_required_size_64ths == null ? 'none protects' : _bore(r.ro_required_size_64ths) + ' in', st: r.ro_required && r.ro_required_size_64ths == null ? 'bad' : null, title: 'The largest bore that still protects the tank' }]; },
            // one row only repeats an input: out of sight, in the report
            after: function (F) { [].forEach.call(F.res[0].querySelectorAll('table tr'), function (t) { if (/^Installed RO Bore/.test(t.textContent.trim())) [].forEach.call(t.cells, function (c) { c.classList.add('pgk-x'); }); }); },
            // the separator pressure is no operating pressure here (design or trip pressure): it is not taken over
            bar: { take: { sim: { wts_ll_sg_gas: 'sg', wts_ll_t_oil: 'tarr', wts_ll_q_gas: 'gas', wts_ll_qoil: 'oil' }, sheet: { wts_ll_t_oil: 'tsep', wts_ll_q_gas: 'gas', wts_ll_qoil: 'oil' },
                esdhi: { label: 'ESD Hi-Pilot', hint: 'gas gravity and rate', why: 'Nothing was entered there yet', get: function () { var f = P.saved('esdhi'); return f.wts_esdhi_sg == null ? null : f; }, map: { wts_ll_sg_gas: 'wts_esdhi_sg', wts_ll_q_gas: 'wts_esdhi_q' } } } }
        });
        if (!F) return false; rec.length = 2; F.folds.forEach(function (f) { if (f.api) f.api.sum(); });      // the closed line has room for the two rates only
        F.res[0].style.marginTop = ''; if (draw && F.out) F.out.insertBefore(draw, F.res[0]);      // the drawing stands first in the report; the screen has the line of equipment, last
        _strip = G.WTS_flowLine && draw ? G.WTS_flowLine.host(draw) : null;
        return true;
    }

    function _renderResults() {
        var inputs = {
            sepDesignPressure_psig:    _val('wts_ll_sep_p',  1440),
            oilRate_bpd:               _val('wts_ll_qoil',   2500),
            oilSG:                     _val('wts_ll_sg_oil', 0.85),
            gasSG:                     _val('wts_ll_sg_gas', 0.78),
            gasFlowRate_MMscfd:        _val('wts_ll_q_gas',  25),
            gasTemp_F:                 _val('wts_ll_t_oil',  100),
            lcv_size_in:               _val('wts_ll_lcv',    4),
            ro_size_64ths:             _val('wts_ll_ro_size', 58),
            ro_cd:                     _val('wts_ll_ro_cd', 1),
            vent_NPS:                  _val('wts_ll_vent_nps', 6),
            vent_sch:                  _val('wts_ll_vent_sch', 40),
            vent_length_ft:            _val('wts_ll_vent_len', 100),
            tank_design_pressure_psig: _val('wts_ll_tank_p',  50),
            wind_mph:                  _val('wts_ll_wind',    20)
        };
        var r = _last = WTS_liquidline_compute(inputs);

        // Format rows
        var statusBg   = (r.protection_status === 'red')
            ? 'background:#3a1d20;color:#ff7b72;border:1px solid #f85149'
            : 'background:#0e2a17;color:#3fb950;border:1px solid #238636';
        var roLabel = r.ro_required ? 'YES' : 'NO';
        var roPill  = r.ro_required
            ? '<span style="' + statusBg + ';padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700">' + roLabel + '</span>'
            : '<span style="background:#0e2a17;color:#3fb950;border:1px solid #238636;padding:2px 8px;border-radius:10px;font-size:11px;font-weight:700">' + roLabel + '</span>';

        var lcvHi = (r.max_gas_through_lcv_MMscfd > r.vent_max_capacity_MMscfd)
            ? 'color:#ff7b72;font-weight:700' : 'color:#3fb950;font-weight:700';

        var roSize_target = (r.ro_required_size_64ths != null && isFinite(r.ro_required_size_64ths))
            ? _bore(r.ro_required_size_64ths) + '"'
            : 'n/a';
        var roSize_inst = isFinite(inputs.ro_size_64ths) && inputs.ro_size_64ths > 0
            ? _in64(inputs.ro_size_64ths) + '"'
            : 'n/a';
        var roTPut = (r.ro_max_throughput_MMscfd != null)
            ? _u(r.ro_max_throughput_MMscfd, 'gasRate', 2, 'MMscfd', 1)
            : 'n/a';
        var lenU = function (ft) { return _u(ft, 'length', 1, 'ft'); };
        var roOk = (r.ro_max_throughput_MMscfd != null && r.ro_max_throughput_MMscfd <= r.vent_max_capacity_MMscfd)
            ? '<span style="color:#3fb950;font-weight:700">RO adequate</span>'
            : (r.ro_max_throughput_MMscfd != null
                ? (!r.ro_required ? '<span style="color:#8b949e">no RO needed</span>' : '<span style="color:#ff7b72;font-weight:700">' + (r.ro_required_size_64ths == null ? 'no bore protects this tank' : 'RO too large: ' + _in64(inputs.ro_size_64ths) + ' above the ' + _bore(r.ro_required_size_64ths) + ' allowed') + '</span>')
                : '<span style="color:#8b949e">—</span>');

        var fl = r.flammability;
        var flSvg = ''
            + '<svg viewBox="0 0 280 140" xmlns="http://www.w3.org/2000/svg" '
            +   'style="width:100%;max-width:280px;height:auto;background:#0d1117;'
            +   'border-radius:6px;border:1px solid rgba(88,166,255,0.18)">'
            + '<line x1="40" y1="120" x2="270" y2="120" stroke="#8b949e" stroke-width="0.5"/>'
            + '<line x1="40" y1="120" x2="40"  y2="20"  stroke="#8b949e" stroke-width="0.5"/>'
            // vent stack
            + '<rect x="35" y="100" width="10" height="20" fill="#3fb950"/>'
            // jet shape
            + '<polygon points="45,110 ' + (45 + Math.min(220, fl.x_ft * 4)) + ',' + (120 - Math.min(80, fl.y_ft * 3)) + ' '
            +    (45 + Math.min(220, fl.x_ft * 4)) + ',' + (120 - Math.min(80, fl.y_ft * 3) + 20) + ' 45,118" '
            +    'fill="rgba(248,81,73,0.25)" stroke="#f85149" stroke-width="1"/>'
            + '<text x="60"  y="134" fill="#8b949e" font-size="12">x = '  + lenU(fl.x_ft) + '</text>'
            + '<text x="170" y="18"  fill="#8b949e" font-size="12">y = '  + lenU(fl.y_ft) + '</text>'
            + '<text x="170" y="34"  fill="#8b949e" font-size="12">s = '  + lenU(fl.s_ft) + '</text>'
            + '</svg>';

        var html = ''
        + '<div class="card"><div class="card-title">Results</div>'
        + '<table style="width:100%;font-size:12px;border-collapse:collapse">'
        + '  <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">Max Gas Rate Through LCV</td>'
        + '      <td style="padding:4px 6px;text-align:right;' + lcvHi + '">'
        +         _u(r.max_gas_through_lcv_MMscfd, 'gasRate', 2, 'MMscfd', 1) + '</td></tr>'
        + '  <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">Vent Line Max Capacity</td>'
        + '      <td style="padding:4px 6px;text-align:right;color:#3fb950;font-weight:700">'
        +         _u(r.vent_max_capacity_MMscfd, 'gasRate', 2, 'MMscfd', 1) + '</td></tr>'
        + '  <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">RO Required?</td>'
        + '      <td style="padding:4px 6px;text-align:right">' + roPill + '</td></tr>'
        + '  <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">Required RO Bore</td>'
        + '      <td style="padding:4px 6px;text-align:right;font-weight:700">' + roSize_target + '</td></tr>'
        + '  <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">Installed RO Bore</td>'
        + '      <td style="padding:4px 6px;text-align:right">' + roSize_inst + '</td></tr>'
        + '  <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">Installed RO Throughput</td>'
        + '      <td style="padding:4px 6px;text-align:right">' + roTPut + '</td></tr>'
        + '  <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">RO Adequacy</td>'
        + '      <td style="padding:4px 6px;text-align:right">' + roOk + '</td></tr>'

        + '  <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">Standard-volume basis</td>'
        + '      <td style="padding:4px 6px;text-align:right">' + (_metric() ? '15.6 °C / 101.35 kPa' : '60 °F / 14.7 psia') + ' (Cv and orifice equations)</td></tr>'
        + '</table>'
        + '<table style="width:100%;font-size:12px;border-collapse:collapse;margin-top:6px">'
        + '  <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">Critical pressure behind the RO (choked, Cd ' + r.ro_cd.toFixed(2) + ')</td>'
        + '      <td style="padding:4px 6px;text-align:right">' + _u(r.p_downstream_ro_psig, 'pressureG', 0, 'psig') + '</td></tr>'
        + '  <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">RO at the tank rating</td>'
        + '      <td style="padding:4px 6px;text-align:right">' + (r.ro_choked_at_tank_rating ? 'choked' : 'sub-critical (passes less: the choked sizing is conservative)') + '</td></tr>'
        + '  <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">Gas Z in front of the RO</td>'
        + '      <td style="padding:4px 6px;text-align:right">' + (r.ro_z < 1 ? r.ro_z.toFixed(3) + ' (real gas, provisional)' : '1 (ideal gas)') + '</td></tr>'
        + '</table>'
        + '<div class="ll-why ll-' + r.protection_status + '" style="margin-top:8px;padding:8px;border-radius:4px;font-size:11px;'
        +   'background:rgba(88,166,255,0.06);border:1px solid rgba(88,166,255,0.18);color:var(--text2,#c9d1d9)">'
        +   r.rationale + '</div>'
        + '</div>'

        + '<div class="card"><div class="card-title">Lean Flammability Footprint</div>'
        + '<div style="display:flex;gap:12px;flex-wrap:wrap;align-items:center">'
        + '  <div style="flex:1;min-width:240px">' + flSvg + '</div>'
        + '  <div style="flex:1;min-width:200px;font-size:12px">'
        + '    <table style="width:100%;border-collapse:collapse">'
        + '      <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">Vertical (y)</td>'
        + '          <td style="padding:4px 6px;text-align:right;font-weight:700">' + lenU(fl.y_ft) + '</td></tr>'
        + '      <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">Horizontal (x, downwind)</td>'
        + '          <td style="padding:4px 6px;text-align:right;font-weight:700">' + lenU(fl.x_ft) + '</td></tr>'
        + '      <tr><td style="padding:4px 6px;color:var(--text2,#8b949e)">Axial (s)</td>'
        + '          <td style="padding:4px 6px;text-align:right;font-weight:700">' + lenU(fl.s_ft) + '</td></tr>'
        + '    </table>'
        + '    <div style="margin-top:8px;font-size:10px;color:var(--text3,#8b949e)">'
        + '      Illustrative only: a fixed baseline footprint at a reference rate and wind, scaled by √Q '
        + '      with a wind tilt, not a published dispersion method. For a screening estimate use the Dispersion page.'
        + '    </div>'
        + '  </div>'
        + '</div>'
        + '</div>';

        var out = _$('wts_ll_results');
        if (out) out.innerHTML = html;
        _drawStrip(inputs, r);
    }

    // ────────────────────────────────────────────────────────────
    // 4. Public API exposure
    // ────────────────────────────────────────────────────────────

    G.WTS_lcv_blowby           = WTS_lcv_blowby;
    G.WTS_ro_size              = WTS_ro_size;
    G.WTS_ro_flow              = WTS_ro_flow;
    G.WTS_vent_capacity        = WTS_vent_capacity;
    G.WTS_flammability_radii   = WTS_flammability_radii;
    G.WTS_liquidline_compute   = WTS_liquidline_compute;
    G.renderLiquidLine         = renderLiquidLine;

    // Unit flip: repaint results in the active system (canonical context →
    // tagged inputs read imperial).
    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('wts:unit-system-changed', function () {
            if (!_$('wts_ll_results') || !_$('wts_ll_calc_btn')) return;
            var U = G.WTS_units;
            if (U && U.runCanonical) U.runCanonical(_renderResults); else _renderResults();
        });
    }


})();

// ─── END 26-liquidline ─────────────────────────────────────────────


// ═══════════════════════════════════════════════════════════════════════
// ─── BEGIN 27-pipelife ───────────────────────────────────────────
// ═══════════════════════════════════════════════════════════════════════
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

})();

// ─── END 27-pipelife ─────────────────────────────────────────────

