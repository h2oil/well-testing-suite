// ════════════════════════════════════════════════════════════════════
// WTS — Round-9 plug-in calculator — Separator Sampling & GOR QC (sepqc)
//
// PURPOSE (docs/ROADMAP.md §1.2 #8, method notes §1.3)
//   Quality control of separator samples and of the GOR handed to the PVT
//   laboratory for recombination, following API RP 44 (Sampling Petroleum
//   Reservoir Fluids) practice:
//     • separator vs stock-tank GOR through the separator oil shrinkage
//       (Standing Bo at separator conditions, or a user / laboratory value);
//     • gas rate re-computed with the laboratory gas gravity and Z:
//         q_corr = q_field · √(SG_field / SG_lab) · (Fpv,lab / Fpv,field),
//         Fpv = 1/√Z at the meter (separator) conditions  — AGA-3 /
//         API MPMS 14.3 flow equation, q ∝ Fgr·Fpv with Fgr = 1/√G;
//       4.6.2 (audit metering-12): that form holds for a DIFFERENTIAL meter only. A linear
//       volumetric meter (turbine, ultrasonic) measures actual volume, so the standard volume
//       ∝ 1/Z and q_corr = q_field·Z_field/Z_lab (no gravity term); a mass meter (Coriolis)
//       divides mass by the standard density ∝ SG, so q_corr = q_field·SG_field/SG_lab (no Z);
//       input meter 'dp' (default) | 'linear' | 'mass';
//     • the recombination GOR for the laboratory (scf of separator gas per
//       barrel of separator liquid at separator conditions);
//     • sample validity checks per bottle: opening pressure vs separator
//       pressure, laboratory saturation pressure vs separator conditions,
//       and duplicate-sample agreement, each with ✓ / ⚠ / ✗ verdicts.
//
// SHRINKAGE AND GOR
//   Shrinkage S = stock-tank barrels per barrel of separator oil at
//   separator conditions (S = 1/Bo,sep ≤ 1). The separator volume factor
//   Bsep = 1/S (separator bbl per STB).
//     GOR_ST  [scf sep gas/STB]      = GOR_sep · Bsep = GOR_sep / S
//     GOR_sep [scf sep gas/sep bbl]  = GOR_ST · S
//   (the ROADMAP note writes "GOR_ST = GOR_sep × shrinkage" with the shrinkage
//   taken as the separator volume factor Bsep; with S ≤ 1 defined as above the
//   same relation reads GOR_ST = GOR_sep / S.)
//   Standing (1947), separator oil at its bubble point (as the host Fluid
//   Properties → Shrinkage tab):
//     Rs = γg·[(p/18.2 + 1.4)·10^(0.0125·API − 0.00091·T)]^1.2048   (p psia, T °F)
//     F  = Rs·(γg/γo)^0.5 + 1.25·T ;  Bo = 0.9759 + 0.00012·F^1.2 ;  S = 1/Bo
//   Standing, M.B., "A Pressure-Volume-Temperature Correlation for Mixtures of
//   California Oils and Gases", API Drilling & Production Practice (1947).
//
// Z-FACTOR
//   WTS_gaspvt_compute (46-calc-gaspvt.js: Sutton pseudo-criticals, Kay mixing
//   of N2/CO2/H2S, Wichert–Aziz, Dranchuk–Abou-Kassem Z) at separator
//   pressure and temperature; falls back to the host WTS_aga3_compute Z
//   (Standing pseudo-criticals + DAK) when 46 is not loaded. Either Z can be
//   typed instead (e.g. the Z the field flow computer used).
//
// UNITS
//   Field units inside: psig / psia, °F, MSCFD, bbl/d, scf/bbl. Tagged inputs
//   read imperial inside calcSepQC(); results use the active unit system.
//
// PUBLIC API (window.*)
//   renderSepQC(body), calcSepQC()
//   WTS_sepqc_compute(input) → {ok, …} | {ok:false, errors[], bad[]}
//   WTS_sepqc_standing(psepPsig, tsepF, api, sgGas) → {Rs, F, Bo, S}
// STATE
//   WTS_state.sepqc = {ok, S, Bsep, qGasCorr, gorSepCorr, gorSTCorr, fails, warns, ts}
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';

    var G = (typeof window !== 'undefined') ? window : globalThis;

    var RANKINE = 459.67;
    // site atmospheric pressure (5.0 Wave 0 setting) or an explicit input; null = none (legacy constants)
    function _patmOf(i) {
        var v = i && i.patm !== undefined && i.patm !== null && i.patm !== '' ? Number(i.patm) : NaN;
        if (_fin(v) && v >= 4 && v <= 16) return v;
        var B = G.WTS_baseConditions;
        try { if (B && B.patm && typeof B.patm.get === 'function') { var g = B.patm.get(); if (_fin(g)) return g; } } catch (e) {}
        return null;
    }
    var NB = 6;                           // bottle rows in the sample table

    // ── Helpers ──────────────────────────────────────────────────────
    function _byId(id) { return (typeof document !== 'undefined') ? document.getElementById(id) : null; }
    function _str(id) { var e = _byId(id); return e ? String(e.value) : ''; }
    function _num(id) { var e = _byId(id); if (!e) return NaN; var s = String(e.value).trim(); return s === '' ? NaN : parseFloat(s); }
    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _blank(x) { return x === '' || x == null || (typeof x === 'number' && isNaN(x)); }
    function _fmt(v, d) {
        if (v == null || !isFinite(v)) return '—';
        return (G.WTS_fmtNum ? G.WTS_fmtNum(v, (d == null ? 2 : d), (d == null ? 2 : d)) : Number(v).toLocaleString(undefined, { minimumFractionDigits: (d == null ? 2 : d), maximumFractionDigits: (d == null ? 2 : d) }));
    }
    function _esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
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

    // ── Pure compute ─────────────────────────────────────────────────

    // Standing (1947) separator oil: Rs, Bo and shrinkage at separator p (psig), T (°F).
    function standing(psepPsig, tF, api, sg, patm) {
        var go = 141.5 / (api + 131.5);
        var Rs = sg * Math.pow(((psepPsig + (_fin(patm) ? patm : 14.7)) / 18.2 + 1.4) * Math.pow(10, 0.0125 * api - 0.00091 * tF), 1.2048);
        var F = Rs * Math.sqrt(sg / go) + 1.25 * tF;
        var Bo = 0.9759 + 0.00012 * Math.pow(Math.max(F, 0), 1.2);
        return { Rs: Rs, F: F, Bo: Bo, S: 1 / Bo, go: go };
    }

    // Z at separator conditions: 46-calc-gaspvt (Sutton + DAK) or host AGA-3 (Standing + DAK).
    function zAt(sg, pPsia, tF, co2, h2s, n2, patm) {
        var P_ATM = _fin(patm) ? patm : 14.696;
        if (typeof G.WTS_gaspvt_compute === 'function') {
            var r = G.WTS_gaspvt_compute({ sg: sg, p: pPsia, t: tF, co2: co2, h2s: h2s, n2: n2 });
            if (r && r.ok) return { z: r.z, src: 'Sutton + DAK (Gas PVT)' };
            if (r && r.errors) return { z: NaN, err: r.errors[0] };
        }
        if (typeof G.WTS_aga3_compute === 'function') {
            // Only Z is used; the orifice geometry is a placeholder the Z does not depend on.
            // sgBasis 'ideal': the gravity here is the same M/M_air gravity Gas PVT takes.
            var a = G.WTS_aga3_compute({ D: 4, d: 2, hw: 50, Ps: pPsia - P_ATM, TfF: tF, SG: sg, sgBasis: 'ideal', co2: co2, h2s: h2s, n2: n2, Patm: P_ATM });
            if (a && a.ok) return { z: a.Z, src: 'Standing + DAK (AGA-3)' };
        }
        return { z: NaN, err: 'No Z-factor engine is loaded; type the Z-factors.' };
    }

    function compute(input) {
        var i = input || {};
        var n = function (x) { return _blank(x) ? NaN : Number(x); };
        var psep = n(i.psep), tsep = n(i.tsep), api = n(i.api), sgF = n(i.sgField), sgL = n(i.sgLab);
        var co2 = _blank(i.co2) ? 0 : Number(i.co2), h2s = _blank(i.h2s) ? 0 : Number(i.h2s), n2 = _blank(i.n2) ? 0 : Number(i.n2);
        var zF = n(i.zField), zL = n(i.zLab), qg = n(i.qGas), qo = n(i.qOil);
        var basis = i.oilBasis === 'st' ? 'st' : 'sep';
        var meter = i.meter === 'linear' || i.meter === 'mass' ? i.meter : 'dp';
        var shrM = i.shrMethod === 'user' ? 'user' : 'standing', shrU = n(i.shrUser);
        var tolOpen = _blank(i.tolOpen) ? 5 : Number(i.tolOpen), tolSat = _blank(i.tolSat) ? 5 : Number(i.tolSat), tolDup = _blank(i.tolDup) ? 2 : Number(i.tolDup);
        var bottlesIn = Array.isArray(i.bottles) ? i.bottles : [];
        var errors = [], bad = [], keys = [];
        function err(k, m) { errors.push(m); keys.push(k); if (bad.indexOf(k) === -1) bad.push(k); }

        if (!(_fin(psep) && psep >= 0 && psep <= 15000)) err('psep', 'Separator pressure must be between 0 and 15,000 psig.');
        if (!(_fin(tsep) && tsep >= -20 && tsep <= 350)) err('tsep', 'Separator temperature must be between -20 and 350 °F.');
        if (!(_fin(api) && api >= 5 && api <= 90)) err('api', 'Stock-tank oil gravity must be between 5 and 90 °API.');
        if (!(_fin(sgF) && sgF >= 0.55 && sgF <= 2)) err('sgField', 'Field (meter) gas gravity must be between 0.55 and 2.0.');
        if (!(_fin(qg) && qg > 0)) err('qGas', 'Field gas rate must be greater than zero.');
        if (!(_fin(qo) && qo > 0)) err('qOil', 'Oil rate must be greater than zero.');
        if (!(_fin(co2) && co2 >= 0 && co2 < 100 && _fin(h2s) && h2s >= 0 && h2s < 100 && _fin(n2) && n2 >= 0 && n2 < 100 && co2 + h2s + n2 < 95)) err('co2', 'Laboratory CO2, H2S and N2 must each be 0–100 mol % and total below 95 %.');
        if (!_blank(i.zField) && !(_fin(zF) && zF > 0.2 && zF < 2)) err('zField', 'Field Z-factor must be between 0.2 and 2, or blank.');
        if (!_blank(i.zLab) && !(_fin(zL) && zL > 0.2 && zL < 2)) err('zLab', 'Laboratory Z-factor must be between 0.2 and 2, or blank.');
        if (shrM === 'user' && !(_fin(shrU) && shrU > 0.3 && shrU <= 1)) err('shrUser', 'Shrinkage factor must be above 0.3 and no more than 1 (stock-tank volume per separator volume).');
        if (!(_fin(tolOpen) && tolOpen > 0 && tolOpen <= 50)) err('tolOpen', 'Opening-pressure tolerance must be between 0 and 50 %.');
        if (!(_fin(tolSat) && tolSat > 0 && tolSat <= 50)) err('tolSat', 'Saturation-pressure tolerance must be between 0 and 50 %.');
        if (!(_fin(tolDup) && tolDup > 0 && tolDup <= 50)) err('tolDup', 'Duplicate-agreement tolerance must be between 0 and 50 %.');

        // Bottles: a row is used when it has an opening pressure, a saturation pressure or a gravity.
        var bottles = [];
        bottlesIn.forEach(function (b, k) {
            if (!b) return;
            var po = n(b.pOpen), to = n(b.tOpen), ps = n(b.psat), sg = n(b.sg);
            if (!_fin(po) && !_fin(ps) && !_fin(sg)) return;
            var kind = b.kind === 'gas' ? 'gas' : 'oil', row = k + 1;
            if (!_blank(b.pOpen) && !(_fin(po) && po >= 0 && po <= 15000)) err('b' + row, 'Bottle ' + row + ': opening pressure must be between 0 and 15,000 psig.');
            if (!_blank(b.tOpen) && !(_fin(to) && to >= -20 && to <= 350)) err('b' + row, 'Bottle ' + row + ': opening temperature must be between -20 and 350 °F.');
            if (!_blank(b.psat) && !(_fin(ps) && ps >= 0 && ps <= 15000)) err('b' + row, 'Bottle ' + row + ': saturation pressure must be between 0 and 15,000 psig.');
            if (!_blank(b.sg) && !(_fin(sg) && sg >= 0.55 && sg <= 2)) err('b' + row, 'Bottle ' + row + ': gas gravity must be between 0.55 and 2.0.');
            bottles.push({ row: row, id: String(b.id == null ? '' : b.id).slice(0, 40), kind: kind, pOpen: po, tOpen: to, psat: ps, sg: sg });
        });
        // Laboratory gas gravity: typed, else the mean of the gas bottles' gravities.
        var sgLabSrc = 'input';
        if (!_fin(sgL) && _blank(i.sgLab)) {
            var gs = bottles.filter(function (b) { return b.kind === 'gas' && _fin(b.sg) && b.sg >= 0.55 && b.sg <= 2; });
            if (gs.length) { sgL = gs.reduce(function (s, b) { return s + b.sg; }, 0) / gs.length; sgLabSrc = 'bottles'; }
        }
        if (!(_fin(sgL) && sgL >= 0.55 && sgL <= 2)) err('sgLab', 'Laboratory gas gravity must be between 0.55 and 2.0 (or blank with gas bottle gravities entered).');
        if (errors.length) return { ok: false, errors: errors, bad: bad, keys: keys };

        // 5.0 (L2, metering-i05): the site atmospheric pressure (WTS_baseConditions.patm, job key wts_site_patm) when it is set, or
        // i.patm; no setting = the 4.8 constants (14.696 psia here, 14.7 in the Standing correlation) — results unchanged
        var PA = _patmOf(i), siteP = PA !== null, P_ATM = siteP ? PA : 14.696;
        var psepA = psep + P_ATM, tsepR = tsep + RANKINE;

        // Z-factors at the meter (separator) conditions.
        var zFsrc = 'input', zLsrc = 'input';
        if (!_fin(zF)) { var a = zAt(sgF, psepA, tsep, 0, 0, 0, P_ATM); zF = a.z; zFsrc = a.src; if (!_fin(zF)) { err('zField', 'Field Z could not be computed: ' + (a.err || '') + ' Type the Z-factor.'); } }
        if (!_fin(zL)) { var b2 = zAt(sgL, psepA, tsep, co2, h2s, n2, P_ATM); zL = b2.z; zLsrc = b2.src; if (!_fin(zL)) { err('zLab', 'Laboratory Z could not be computed: ' + (b2.err || '') + ' Type the Z-factor.'); } }
        if (errors.length) return { ok: false, errors: errors, bad: bad, keys: keys };

        // Shrinkage.
        var st = standing(psep, tsep, api, sgL, siteP ? P_ATM : undefined);
        var S = shrM === 'user' ? shrU : st.S, Bsep = 1 / S;

        // Gas-rate correction (AGA-3: q ∝ Fgr·Fpv; Fgr = 1/√G, Fpv = 1/√Z).
        // Linear meter: Z ratio only; mass meter: gravity ratio only (header).
        var fgrRatio = meter === 'dp' ? Math.sqrt(sgF / sgL) : meter === 'mass' ? sgF / sgL : 1;
        var fpvF = 1 / Math.sqrt(zF), fpvL = 1 / Math.sqrt(zL);
        var fpvRatio = meter === 'dp' ? fpvL / fpvF : meter === 'linear' ? zF / zL : 1;
        var corr = fgrRatio * fpvRatio, qgc = qg * corr;

        // Oil rates on both bases.
        var qoSep = basis === 'sep' ? qo : qo / S, qoST = basis === 'st' ? qo : qo * S;
        var gorSepF = 1000 * qg / qoSep, gorSTF = 1000 * qg / qoST;
        var gorSepC = 1000 * qgc / qoSep, gorSTC = 1000 * qgc / qoST;
        // Total producing GOR estimate: separator gas + stock-tank flash gas (Standing Rs at separator).
        var gorTot = gorSTC + st.Rs;

        // ── Sample checks ───────────────────────────────────────────
        var checks = [];
        function chk(level, text, row) { checks.push({ level: level, text: text, row: row || 0 }); }
        bottles.forEach(function (b) {
            b.checks = [];
            var add = function (level, text) { b.checks.push(level); chk(level, text, b.row); };
            var label = 'Bottle ' + b.row;
            if (_fin(b.pOpen)) {
                var tO = _fin(b.tOpen) ? b.tOpen : tsep, poA = b.pOpen + P_ATM, exp;
                if (b.kind === 'gas') {
                    // Constant-volume gas bottle: p/T constant (ideal gas; Z ratio neglected).
                    exp = psepA * (tO + RANKINE) / tsepR;
                } else {
                    exp = psepA;
                }
                b.pOpenExpG = exp - P_ATM;
                b.openDev = 100 * (poA - exp) / exp;
                if (b.kind === 'oil' && Math.abs(tO - tsep) > 5) {
                    add('warn', label + ' (oil): opened at ' + _fmt(tO, 0) + ' °F, not at separator temperature; the opening-pressure check is indicative only.');
                }
                if (b.openDev < -tolOpen) add('bad', label + ': opening pressure is ' + _fmt(-b.openDev, 1) + ' % below the expected value: possible leak or lost gas.');
                else if (b.openDev > tolOpen) add('warn', label + ': opening pressure is ' + _fmt(b.openDev, 1) + ' % above the expected value: check the bottle temperature and filling.');
                else add('ok', label + ': opening pressure within ' + _fmt(tolOpen, 1) + ' % of the expected value.');
            }
            if (b.kind === 'oil' && _fin(b.psat)) {
                var psA = b.psat + P_ATM;
                b.satDev = 100 * (psA - psepA) / psepA;
                if (b.satDev < -tolSat) add('bad', label + ': saturation pressure is ' + _fmt(-b.satDev, 1) + ' % below separator pressure: gas lost from the sample (leak or poor transfer).');
                else if (b.satDev > tolSat) add('bad', label + ': saturation pressure is ' + _fmt(b.satDev, 1) + ' % above separator pressure: free gas in the sample (carry-under) or separator not at equilibrium.');
                else add('ok', label + ': saturation pressure within ' + _fmt(tolSat, 1) + ' % of separator pressure.');
            } else if (b.kind === 'oil') {
                add('warn', label + ' (oil): no laboratory saturation pressure entered.');
            }
            if (b.kind === 'gas' && _fin(b.psat)) add('warn', label + ': a saturation pressure is only checked for oil bottles.');
            b.verdict = b.checks.indexOf('bad') !== -1 ? 'bad' : b.checks.indexOf('warn') !== -1 ? 'warn' : 'ok';
        });
        function spread(vals) {
            var mx = Math.max.apply(null, vals), mn = Math.min.apply(null, vals), mean = vals.reduce(function (s, v) { return s + v; }, 0) / vals.length;
            return { max: mx, min: mn, mean: mean, pct: 100 * (mx - mn) / mean };
        }
        var dup = {};
        var oilPs = bottles.filter(function (b) { return b.kind === 'oil' && _fin(b.psat); }).map(function (b) { return b.psat + P_ATM; });
        if (oilPs.length >= 2) {
            dup.oil = spread(oilPs);
            if (dup.oil.pct <= tolDup) chk('ok', 'Duplicate oil samples: saturation pressures agree within ' + _fmt(dup.oil.pct, 2) + ' % (limit ' + _fmt(tolDup, 1) + ' %).');
            else chk('bad', 'Duplicate oil samples: saturation pressures differ by ' + _fmt(dup.oil.pct, 2) + ' % (limit ' + _fmt(tolDup, 1) + ' %).');
        } else chk('warn', 'Fewer than two oil samples with a saturation pressure: no duplicate check (API RP 44 recommends duplicates).');
        var gasSg = bottles.filter(function (b) { return b.kind === 'gas' && _fin(b.sg); }).map(function (b) { return b.sg; });
        if (gasSg.length >= 2) {
            dup.gas = spread(gasSg);
            if (dup.gas.pct <= tolDup) chk('ok', 'Duplicate gas samples: gas gravities agree within ' + _fmt(dup.gas.pct, 2) + ' % (limit ' + _fmt(tolDup, 1) + ' %).');
            else chk('bad', 'Duplicate gas samples: gas gravities differ by ' + _fmt(dup.gas.pct, 2) + ' % (limit ' + _fmt(tolDup, 1) + ' %).');
        } else chk('warn', 'Fewer than two gas samples with a laboratory gravity: no duplicate check.');
        var gasCorrPct = 100 * (corr - 1);
        if (Math.abs(gasCorrPct) > 2) chk('warn', 'Laboratory gravity and Z change the gas rate by ' + _fmt(gasCorrPct, 2) + ' %: report the corrected GOR to the laboratory.');

        var fails = checks.filter(function (c) { return c.level === 'bad'; }).length;
        var warns = checks.filter(function (c) { return c.level === 'warn'; }).length;
        return {
            ok: true, meter: meter, psep: psep, psepA: psepA, patm: P_ATM, patmFromSite: siteP, tsep: tsep, api: api, sgField: sgF, sgLab: sgL, sgLabSrc: sgLabSrc,
            co2: co2, h2s: h2s, n2: n2, zField: zF, zLab: zL, zFieldSrc: zFsrc, zLabSrc: zLsrc,
            fpvField: fpvF, fpvLab: fpvL, fgrRatio: fgrRatio, fpvRatio: fpvRatio, corr: corr, gasCorrPct: gasCorrPct,
            qGas: qg, qGasCorr: qgc, qOil: qo, oilBasis: basis, qOilSep: qoSep, qOilST: qoST,
            shrMethod: shrM, S: S, Bsep: Bsep, standing: st,
            gorSepField: gorSepF, gorSTField: gorSTF, gorSepCorr: gorSepC, gorSTCorr: gorSTC, gorTotal: gorTot,
            tolOpen: tolOpen, tolSat: tolSat, tolDup: tolDup,
            bottles: bottles, dup: dup, checks: checks, fails: fails, warns: warns
        };
    }

    G.WTS_sepqc_compute = compute;
    G.WTS_sepqc_standing = standing;

    // ── Page ─────────────────────────────────────────────────────────
    var TITLE = 'Separator Sampling & GOR QC';
    var SUB = 'Separator vs stock-tank GOR, gas rate re-computed with laboratory gravity and Z, recombination GOR and sample validity checks (API RP 44)';
    var UNITS = {
        sq_psep: 'pressureG', sq_tsep: 'temperature', sq_api: 'api', sq_sgf: 'sg', sq_sgl: 'sg',
        sq_co2: 'percent', sq_h2s: 'percent', sq_n2: 'percent',
        sq_qg: 'gasRateSmall', sq_qo: 'liquidRate',
        sq_tolo: 'percent', sq_tols: 'percent', sq_told: 'percent',
        sq_mpo: 'liquidRate', sq_mpw: 'liquidRate', sq_sqw: 'liquidRate', sq_mpg: 'gasRateSmall', sq_btm: 'temperature', sq_btl: 'temperature', sq_bpm: 'pressureBase', sq_bpl: 'pressureBase'
    };
    for (var bi = 1; bi <= NB; bi++) { UNITS['sq_bpo' + bi] = 'pressureG'; UNITS['sq_bto' + bi] = 'temperature'; UNITS['sq_bps' + bi] = 'pressureG'; UNITS['sq_bsg' + bi] = 'sg'; }
    var IDS = {
        psep: 'sq_psep', tsep: 'sq_tsep', api: 'sq_api', sgField: 'sq_sgf', sgLab: 'sq_sgl', co2: 'sq_co2',
        zField: 'sq_zf', zLab: 'sq_zl', qGas: 'sq_qg', qOil: 'sq_qo', shrUser: 'sq_shr',
        tolOpen: 'sq_tolo', tolSat: 'sq_tols', tolDup: 'sq_told'
    };
    var MSG = {
        psep: function () { return 'Separator pressure must be between ' + _u(0, 'pressureG', 0, 'psig') + ' and ' + _u(15000, 'pressureG', 0, 'psig') + '.'; },
        tsep: function () { return 'Separator temperature must be between ' + _u(-20, 'temperature', 0, '°F') + ' and ' + _u(350, 'temperature', 0, '°F') + '.'; }
    };
    // [id, kind, pOpen, tOpen, psat, sg]
    var DEF_B = [
        ['A-101', 'oil', '495', '100', '505', ''],
        ['A-102', 'oil', '490', '100', '498', ''],
        ['G-201', 'gas', '470', '70', '', '0.752'],
        ['G-202', 'gas', '468', '70', '', '0.748']
    ];

    function _fg(id, label, val, extra) {
        return '<div class="fg-item"><label for="' + id + '">' + label + '</label>' +
            '<input type="number" id="' + id + '" value="' + val + '" step="any"' + (extra || '') + '></div>';
    }
    function _selHtml(id, opts, val, aria) {
        var h = '<select id="' + id + '"' + (aria ? ' aria-label="' + aria + '"' : '') + '>';
        opts.forEach(function (o) { h += '<option value="' + o[0] + '"' + (o[0] === val ? ' selected' : '') + '>' + o[1] + '</option>'; });
        return h + '</select>';
    }
    function _row(l, v) { return '<div class="rrow"><span class="rl">' + l + '</span><span class="rv">' + v + '</span></div>'; }
    function _ok(t) { return '<div style="color:var(--green)">✓ ' + t + '</div>'; }
    function _warn(t) { return '<div style="color:var(--yellow)">⚠ ' + t + '</div>'; }
    function _bad(t) { return '<div style="color:var(--red)">✗ ' + t + '</div>'; }
    function _v(c) { return c.level === 'bad' ? _bad(c.text) : c.level === 'warn' ? _warn(c.text) : _ok(c.text); }
    function _tbl(head, rows) {
        return '<div style="overflow-x:auto"><table class="dtable"><thead><tr>' + head.map(function (h) { return '<th>' + h + '</th>'; }).join('') +
            '</tr></thead><tbody>' + rows.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + c + '</td>'; }).join('') + '</tr>'; }).join('') +
            '</tbody></table></div>';
    }
    function _gor(v, basis) {   // basis: 'st' (per STB) or 'sep' (per separator bbl)
        if (!_fin(v)) return '—';
        if (_metric()) { var f = G.WTS_units.format(v, 'gor'); return _fmt(f.value, 2) + ' ' + f.label + (basis === 'sep' ? ' (separator liquid)' : ' (stock tank)'); }
        return _fmt(v, 1) + (basis === 'sep' ? ' scf/sep bbl' : ' scf/STB');
    }

    function _resultsHtml(r, own) {
        own = own || {}; var h = '';
        var Q = function (v) { return _u(v, 'gasRateSmall', 1, 'MSCFD', 1); };
        var L = function (v) { return _u(v, 'liquidRate', 1, 'BPD', 2); };
        // 1 — gas-rate re-computation
        h += '<div class="rbox"><div class="rbox-title">Gas Rate Re-computation</div>' +
            _row('Field gas gravity (meter)', _fmt(r.sgField, 4)) +
            _row('Laboratory gas gravity', _fmt(r.sgLab, 4) + (own.noLab ? ' (none yet: the field gravity is used)' : r.sgLabSrc === 'bottles' ? ' (mean of gas bottles)' : '')) +
            _row('Z, field gravity', _fmt(r.zField, 4) + ' (' + (r.zFieldSrc === 'input' ? 'typed' : r.zFieldSrc) + ')') +
            _row('Z, laboratory gas', _fmt(r.zLab, 4) + ' (' + (r.zLabSrc === 'input' ? 'typed' : r.zLabSrc) + ')') +
            _row(r.meter === 'dp' ? 'Gravity factor ratio √(SG field / SG lab)' : r.meter === 'mass' ? 'Gravity ratio SG field / SG lab' : 'Gravity factor (linear meter: none)', _fmt(r.fgrRatio, 5)) +
            _row(r.meter === 'dp' ? 'Supercompressibility ratio Fpv,lab / Fpv,field' : r.meter === 'linear' ? 'Z ratio Z field / Z lab' : 'Z factor (mass meter: none)', _fmt(r.fpvRatio, 5)) +
            _row('Combined correction', _fmt(r.corr, 5) + ' (' + (r.gasCorrPct >= 0 ? '+' : '') + _fmt(r.gasCorrPct, 2) + ' %)') +
            _row('Field gas rate', Q(r.qGas)) +
            _row('Corrected gas rate', Q(r.qGasCorr)) +
            '</div>';
        // 2 — shrinkage and GOR
        var st = r.standing;
        h += '<div class="rbox"><div class="rbox-title">Shrinkage and GOR</div>' +
            (r.shrMethod === 'standing' ?
                _row('Solution GOR of separator oil (Standing)', _gor(st.Rs, 'st')) +
                _row('Bo of separator oil (Standing)', _fmt(st.Bo, 4)) : '') +
            _row('Shrinkage factor S (' + (_metric() ? 'stock-tank m³ per separator m³' : 'STB per separator bbl') + ')', _fmt(r.S, 4) + (r.shrMethod === 'user' ? ' (typed)' : ' (Standing)')) +
            _row('Separator volume factor 1/S (' + (_metric() ? 'separator m³ per stock-tank m³' : 'separator bbl per STB') + ')', _fmt(r.Bsep, 4)) +
            _row('Oil rate, separator conditions', L(r.qOilSep) + (r.oilBasis === 'sep' ? ' (entered)' : '')) +
            _row('Oil rate, stock tank', L(r.qOilST) + (r.oilBasis === 'st' ? ' (entered)' : '')) +
            _row('Field GOR, separator basis', _gor(r.gorSepField, 'sep')) +
            _row('Field GOR, stock-tank basis', _gor(r.gorSTField, 'st')) +
            _row('Corrected GOR, stock-tank basis', _gor(r.gorSTCorr, 'st')) +
            _row('Total producing GOR estimate (+ stock-tank gas)', _gor(r.gorTotal, 'st')) +
            '</div>';
        // 3 — recombination
        h += '<div class="rbox"><div class="rbox-title">Recombination GOR for the Laboratory</div>' +
            _row('Recombination GOR (separator gas / separator liquid)', _gor(r.gorSepCorr, 'sep')) +
            _row('Separator pressure', _u(r.psep, 'pressureG', 1, 'psig', 0)) +
            _row('Separator temperature', _u(r.tsep, 'temperature', 1, '°F')) +
            (r.fails ? _bad('Do not recombine yet: ' + (r.fails === 1 ? '1 check' : r.fails + ' checks') + ' failed. Resample. Leave a failed bottle out only when a good one of the same kind is left.') : own.bottles ? _warn('No sample bottles are entered yet' + (own.noLab ? ', and no laboratory gravity: this GOR uses the field gravity.' : ': nothing is checked before the recombination.')) : _ok('Recombine the separator gas and liquid samples at ' + _fmt(_metric() ? G.WTS_units.format(r.gorSepCorr, 'gor').value : r.gorSepCorr, _metric() ? 2 : 1) +
                ' ' + (_metric() ? 'Sm³/m³' : 'scf/bbl') + ' of separator liquid at separator conditions.')) +
            '</div>';
        // 4 — samples
        var ex = function (v) { return v == null || !_fin(v) ? '—' : _fmt(_dv(v, 'pressureG'), _metric() ? 0 : 1); };
        var pc = function (v) { return _fin(v) ? (v >= 0 ? '+' : '') + _fmt(v, 2) + ' %' : '—'; };
        var mark = { ok: '✓', warn: '⚠', bad: '✗' };
        var rows = r.bottles.map(function (b) {
            return [String(b.row), b.id ? _esc(b.id) : '—', b.kind === 'gas' ? 'Gas' : 'Oil',
                ex(b.pOpen), ex(b.pOpenExpG), pc(b.openDev), ex(b.psat), pc(b.satDev), _fin(b.sg) ? _fmt(b.sg, 3) : '—', mark[b.verdict]];
        });
        var pl = _lab('pressureG', 'psig');
        if (own.bottles) h += '<div class="rbox rp-skip"><div class="rbox-title">Sample Validity</div><div style="font-size:12.5px;color:var(--text2)">' + EX_B + '</div></div>';
        else h += '<div class="rbox"><div class="rbox-title">Sample Validity</div>' + (own.rates ? _warn('The bottles are checked against the example separator of the page, ' + _u(r.psep, 'pressureG', 0, 'psig') + ' and ' + _u(r.tsep, 'temperature', 0, '°F') + ': type your own under Rates and GOR.') : '') +
            (rows.length ? _tbl(['#', 'Bottle', 'Type', 'Opening p (' + pl + ')', 'Expected (' + pl + ')', 'Deviation',
                'Saturation p (' + pl + ')', 'vs separator', 'Gas gravity', 'Verdict'], rows) : _warn('No sample bottles entered.')) +
            (r.dup.oil ? _row('Oil duplicates: saturation pressure spread', _fmt(r.dup.oil.pct, 2) + ' %') : '') +
            (r.dup.gas ? _row('Gas duplicates: gravity spread', _fmt(r.dup.gas.pct, 2) + ' %') : '') +
            r.checks.map(_v).join('') +
            (r.fails ? _bad((r.fails === 1 ? '1 check' : r.fails + ' checks') + ' failed: resample or reject the flagged bottles before recombination.') :
                r.warns ? _warn('No check failed; review the ' + (r.warns === 1 ? '1 warning' : r.warns + ' warnings') + '.') : _ok('All sample checks passed.')) +
            '</div>';
        h += '<div><b>Notes</b> API RP 44 practice. Gas rate, differential meter: AGA-3 / API MPMS 14.3 flow is proportional to Fgr·Fpv, so ' +
            'q_corr = q_field·√(SG_field/SG_lab)·(Fpv,lab/Fpv,field) with Fpv = 1/√Z at separator conditions. Linear meter (actual volume ' +
            'converted to standard with Z): q_corr = q_field·Z_field/Z_lab. Mass meter: q_corr = q_field·SG_field/SG_lab. The field Z uses ' +
            'the field gravity with no impurities, the laboratory Z the laboratory gravity and composition. The correction ' +
            'does not depend on the base conditions. Shrinkage S = 1/Bo of the separator oil (Standing 1947) unless typed ' +
            '(use the laboratory separator test when available). GOR per STB = GOR per separator bbl / S. The total GOR ' +
            'adds Standing Rs at separator conditions as the stock-tank flash gas and is an estimate. Opening pressure: oil ' +
            'bottles are compared with separator pressure (open at separator temperature); gas bottles with separator ' +
            'pressure scaled by absolute temperature (ideal gas, Z ratio neglected). Duplicate spread = (max − min)/mean. ' +
            'Tolerances are user choices; RP 44 gives no fixed values.</div>';
        return h;
    }

    function _readInputs() {
        var bottles = [];
        for (var k = 1; k <= NB; k++) {
            bottles.push({ id: _str('sq_bid' + k), kind: _str('sq_bk' + k), pOpen: _num('sq_bpo' + k), tOpen: _num('sq_bto' + k), psat: _num('sq_bps' + k), sg: _num('sq_bsg' + k) });
        }
        return {
            psep: _num('sq_psep'), tsep: _num('sq_tsep'), api: _num('sq_api'), sgField: _num('sq_sgf'), sgLab: _num('sq_sgl'),
            co2: _num('sq_co2'), h2s: _num('sq_h2s'), n2: _num('sq_n2'), zField: _num('sq_zf'), zLab: _num('sq_zl'),
            qGas: _num('sq_qg'), qOil: _num('sq_qo'), oilBasis: _str('sq_basis'), meter: _str('sq_mtype'), shrMethod: _str('sq_shrm'), shrUser: _num('sq_shr'),
            tolOpen: _num('sq_tolo'), tolSat: _num('sq_tols'), tolDup: _num('sq_told'), bottles: bottles
        };
    }

    var _last = null;      // the result on the page: answers and error list read it
    // 6.6: the example bottles beside values of the user are no samples: they count for nothing, stay out of the report and their answer says "example". Without a gravity
    // of the laboratory the gas rate is not corrected then. The other way round, own bottles beside the example separator: its rates are not in the report
    var RATES = ['sq_psep', 'sq_tsep', 'sq_api', 'sq_qg', 'sq_qo', 'sq_sgf', 'sq_sgl', 'sq_co2', 'sq_h2s', 'sq_n2', 'sq_zf', 'sq_zl', 'sq_shrm', 'sq_shr'], _ex = {};      // the numbers: another kind of meter or oil basis is no measurement
    function _examples() {
        var P = G.WTS_gridPaste, b = []; if (!P || !P.opening) return {}; for (var k = 1; k <= NB; k++) B_K.forEach(function (x) { b.push('sq_' + x + k); });
        var o = { bottles: P.opening(b), rates: P.opening(RATES) }; return o.bottles && o.rates ? {} : o;
    }
    // the inputs as they count
    function _counted(i) {
        _ex = _examples(); if (!_ex.bottles) return i; i.bottles = [];
        if (_blank(i.sgLab)) { _ex.noLab = true; i.sgLab = i.sgField; i.co2 = i.h2s = i.n2 = 0; if (_blank(i.zLab)) i.zLab = i.zField; }
        return i;
    }
    var EX_B = 'These bottles are still the example of the page: they do not count and are not in the report. Type or paste your own, or clear them in More.', EX_R = 'The separator and its rates are still the example of the page: not in the report. Type your own.';
    function _markEx(res, unc) {
        var P = G.WTS_gridPaste, card = function (id) { var e = _byId(id); return e && e.closest ? e.closest('.card') : null; }, B = [].slice.call(res.querySelectorAll ? res.querySelectorAll('.rbox') : []), t = function (b) { var x = b.querySelector('.rbox-title'); return x ? x.textContent.trim() : ''; }; if (!P || !P.example) return;
        P.example([card('sq_bpo1')], !!_ex.bottles); var R = B.filter(function (b) { return /^(Gas Rate Re|Shrinkage and GOR|Recombination)/.test(t(b)); }); P.example(R.concat([card('sq_psep'), unc]), !!_ex.rates); if (!_ex.rates || !R[0]) return;
        var d = document.createElement('div'); d.className = 'rp-skip'; d.style.cssText = 'font-size:12.5px;color:var(--text2);margin:0 0 6px'; d.textContent = EX_R; R[0].insertBefore(d, R[0].children[1] || null);
    }
    function _calcImpl() {
        var root = _byId('sq_root'), res = _byId('sq_res');
        if (!root) return null;
        var ins = root.querySelectorAll ? root.querySelectorAll('input,select') : [];
        for (var i = 0; i < ins.length; i++) if (ins[i].classList) ins[i].classList.remove('input-err');
        var r = compute(_counted(_readInputs())); _last = r;
        G.WTS_state = G.WTS_state || {};
        if (!r.ok) {
            G.WTS_state.sepqc = { ok: false, errors: r.errors.slice(), ts: Date.now() };
            var items = '';
            for (var j = 0; j < r.errors.length; j++) items += '<li>' + (MSG[r.keys[j]] ? MSG[r.keys[j]]() : _esc(r.errors[j])) + '</li>';
            for (var b = 0; b < r.bad.length; b++) {
                var k = r.bad[b], m = /^b(\d+)$/.exec(k);
                var ids = m ? ['sq_bpo' + m[1], 'sq_bto' + m[1], 'sq_bps' + m[1], 'sq_bsg' + m[1]] : [IDS[k]];
                ids.forEach(function (id) { var el = _byId(id); if (el && el.classList && (!m || String(el.value).trim() !== '')) el.classList.add('input-err'); });
            }
            if (res) { res.innerHTML = '<div class="val-error"><strong>Please fix the following:</strong><ul>' + items + '</ul></div>'; res.setAttribute('data-done', '1'); } var unc0 = _byId('sq_unc'); if (unc0) unc0.innerHTML = ''; if (res) _markEx(res, unc0);
            return r;
        }
        G.WTS_state.sepqc = {
            ok: true, S: r.S, Bsep: r.Bsep, zField: r.zField, zLab: r.zLab, corr: r.corr, qGasCorr: r.qGasCorr,
            qOilSep: r.qOilSep, qOilST: r.qOilST, gorSepField: r.gorSepField, gorSTField: r.gorSTField,
            gorSepCorr: r.gorSepCorr, gorSTCorr: r.gorSTCorr, gorTotal: r.gorTotal,
            fails: r.fails, warns: r.warns, ts: Date.now()
        };
        if (_ex.rates) G.WTS_state.sepqc = { ok: false, example: true, errors: [], ts: Date.now() };      // nothing for other pages
        if (res) { res.innerHTML = _resultsHtml(r, _ex); res.setAttribute('data-done', '1'); }
        // 5.0 (L2): the rate-uncertainty box sits beside the results (#sq_unc), so the result tables above are unchanged
        var unc = _byId('sq_unc'); if (unc) unc.innerHTML = _uncHtml(r); if (res) { _markEx(res, unc); _onTabs(r, res, unc); }
        return r;
    }
    G.calcSepQC = function () { return _canon(_calcImpl); };

    // ── 5.0 (L2, docs/V5-PLAN.md §4.2): rate uncertainty, GOR ±U95, multiphase meter reconciliation, standard conditions, drift ──
    // Screening estimates (WTS_uncert, looked up at call time; provisional, display only — no result above depends on them).
    var _agaBudget = null;      // last orifice budget from the saved AGA-3 page inputs (button "From the AGA-3 page")
    var AGA_IDS = { D: 'a_pD', d: 'a_oD', hw: 'a_dP', Ps: 'a_Ps', TfF: 'a_Tf', SG: 'a_SG', sgBasis: 'a_sgb', co2: 'a_CO2', h2s: 'a_H2S', n2: 'a_N2', Z: 'a_Z',
        TbF: 'a_Tb', Pb: 'a_Pb', tap: 'a_tap', Patm: 'a_Patm', mu: 'a_mu', k: 'a_k', pc: 'a_pc' };
    var AGA_U = { Cd: 'sq_ua_cd', Y: 'sq_ua_y', d: 'sq_ua_d', D: 'sq_ua_dd', dP: 'sq_ua_dp', P: 'sq_ua_p', T: 'sq_ua_t', G: 'sq_ua_g', Z: 'sq_ua_z' };
    function _uncCardHtml() {
        var D = (G.WTS_uncert && G.WTS_uncert.DEFAULT_U && G.WTS_uncert.DEFAULT_U.gas) || { Cd: 0.44, Y: 0.03, d: 0.05, D: 0.25, dP: 0.5, P: 0.5, T: 0.25, G: 0.6, Z: 0.1 };
        var h = '<div class="card"><div class="card-title">Rate Uncertainty and Meter Reconciliation</div><div class="fg">' +
            _fg('sq_ugas', 'Gas rate uncertainty U95 (%)', '0.66') +
            _fg('sq_uoil', 'Oil rate uncertainty U95 (%)', '1.0') +
            _fg('sq_mpo', 'Multiphase meter oil rate (BPD, optional)', '', ' placeholder="blank = skip"') +
            _fg('sq_mpw', 'Multiphase meter water rate (BPD, optional)', '', ' placeholder="blank = skip"') +
            _fg('sq_mpg', 'Multiphase meter gas rate (MSCFD, optional)', '', ' placeholder="blank = skip"') +
            _fg('sq_mpu', 'Multiphase meter uncertainty U95 (%)', '5') +
            _fg('sq_sqw', 'Separator water rate (BPD, optional)', '', ' placeholder="blank = skip"') +
            _fg('sq_uw', 'Separator water rate uncertainty U95 (%)', '2') +
            _fg('sq_mpprev', 'Oil bias at the previous verification (%, optional)', '', ' placeholder="blank = skip"') +
            _fg('sq_mpdays', 'Days since that verification', '', ' placeholder="blank = skip"') +
            _fg('sq_btm', 'Meter base temperature (°F)', '60') +
            _fg('sq_bpm', 'Meter base pressure (psia)', '14.696') +
            _fg('sq_btl', 'Laboratory (PVT report) standard temperature (°F)', '60') +
            _fg('sq_bpl', 'Laboratory standard pressure (psia)', '14.696') +
            '</div><div class="card-title" style="margin-top:8px">Orifice gas budget inputs (U95 %, your judgement)</div><div class="fg">' +
            _fg('sq_ua_cd', 'Cd', String(D.Cd)) + _fg('sq_ua_y', 'Y (expansion factor)', String(D.Y)) + _fg('sq_ua_d', 'd (bore)', String(D.d)) +
            _fg('sq_ua_dd', 'D (pipe ID)', String(D.D)) + _fg('sq_ua_dp', 'ΔP (differential)', String(D.dP)) + _fg('sq_ua_p', 'P (static, absolute)', String(D.P)) +
            _fg('sq_ua_t', 'T (flowing, absolute)', String(D.T)) + _fg('sq_ua_g', 'G (gas gravity)', String(D.G)) + _fg('sq_ua_z', 'Z (flowing)', String(D.Z)) +
            '</div><div class="btn-row"><button class="btn btn-secondary" id="sq_uaga" type="button">Gas from the AGA-3 page</button>' +
            '<button class="btn btn-secondary" id="sq_upv" type="button">Oil from Meter Proving</button></div>' +
            '<div class="info-bar" id="sq_umsg" style="margin-top:8px">Screening estimate: the input uncertainties are your judgement. The orifice budget perturbs the AGA-3 calculation of the saved AGA-3 page inputs.</div></div>';
        return h;
    }
    function _uncInputs() {
        return { ugas: _num('sq_ugas'), uoil: _num('sq_uoil'), mpo: _num('sq_mpo'), mpw: _num('sq_mpw'), mpg: _num('sq_mpg'), mpu: _num('sq_mpu'),
            sqw: _num('sq_sqw'), uw: _num('sq_uw'), prev: _num('sq_mpprev'), days: _num('sq_mpdays'),
            btm: _num('sq_btm'), bpm: _num('sq_bpm'), btl: _num('sq_btl'), bpl: _num('sq_bpl') };
    }
    function _uncHtml(r) {
        var U = G.WTS_uncert;
        if (!U || U.NOT_BUILT || typeof U.budget !== 'function') return '';
        var x = _uncInputs(), st = { label: U.LABEL, verified: false };
        var gor = U.budget({ basis: 'gor', inputs: { gas_pct: x.ugas, oil_pct: x.uoil } });
        st.gor = gor;
        var Q = function (v) { return _u(v, 'gasRateSmall', 1, 'MSCFD', 1); }, L = function (v) { return _u(v, 'liquidRate', 1, 'BPD', 2); };
        var pm = function (v, pct, f) { return _fin(v) && _fin(pct) ? f(v) + ' ± ' + f(Math.abs(v) * pct / 100) + ' (' + _fmt(pct, 2) + ' %)' : '—'; };
        var h = '<div class="rbox"><div class="rbox-title">Rate Uncertainty (screening estimate)</div>';
        if (!gor.ok) h += _bad(_esc(gor.errors[0] || 'Uncertainty inputs are not valid.'));
        else {
            var gorV = r.gorSTCorr;
            h += _row('Gas rate (laboratory-corrected)', pm(r.qGasCorr, x.ugas, Q)) +
                _row('Oil rate (' + (r.oilBasis === 'st' ? 'stock tank' : 'separator') + ')', pm(r.oilBasis === 'st' ? r.qOilST : r.qOilSep, x.uoil, L)) +
                _row('Stock-tank GOR (laboratory-corrected)', pm(gorV, gor.U95_pct, function (v) { return _u(v, 'gor', 0, 'scf/bbl', 1); })) +
                U.tableHtml(gor);
            if (_agaBudget && _agaBudget.ok) {
                st.gas = _agaBudget;
                h += _row('Orifice gas budget (AGA-3 page inputs)', _fmt(_agaBudget.U95_pct, 3) + ' % at ' + Q(_agaBudget.Qmscfd)) + U.tableHtml(_agaBudget) +
                    (_agaBudget.warnings || []).filter(function (w) { return w.code === 'PERTURB_CLAMP'; }).slice(0, 1).map(function (w) { return _warn(_esc(w.msg)); }).join('');
            }
            h += _warn('Screening estimate — input uncertainties are your judgement; gas and oil combined as independent (shared separator P / T not modelled); provisional — not verified against a published example.');
        }
        // multiphase meter vs separator
        var mp = {}, sp = {};
        if (_fin(x.mpo)) { mp.oil_stbd = x.mpo; sp.oil_stbd = r.oilBasis === 'st' ? r.qOilST : r.qOilSep; }
        if (_fin(x.mpg)) { mp.gas_mscfd = x.mpg; sp.gas_mscfd = r.qGasCorr; }
        if (_fin(x.mpw) && _fin(x.sqw)) { mp.water_bwpd = x.mpw; sp.water_bwpd = x.sqw; }
        if (Object.keys(mp).length) {
            mp.U95_pct = x.mpu; sp.u = { oil: x.uoil, gas: x.ugas, water: x.uw };
            var rc = U.reconcile({ mpfm: mp, sep: sp, previous: _fin(x.prev) && _fin(x.days) ? { phase: 'oil', bias_pct: x.prev, days: x.days } : null });
            st.reconcile = rc;
            h += '<div class="rbox-title" style="margin-top:8px">Multiphase Meter vs Separator</div>';
            if (!rc.ok) h += _bad(_esc(rc.errors[0]));
            else {
                h += _tbl(['Phase', 'Multiphase meter', 'Separator', 'Bias (%)', 'En', 'Verdict'], rc.phases.map(function (p) {
                    var f = p.phase === 'gas' ? Q : L;
                    return [p.phase, f(p.mpfm), f(p.sep), _fin(p.bias_pct) ? _fmt(p.bias_pct, 2) : '—', _fmt(p.En, 3), p.verdict];
                }));
                rc.phases.forEach(function (p) { h += (p.verdict === 'consistent' ? _ok : _warn)(p.phase.charAt(0).toUpperCase() + p.phase.slice(1) + ': |En| = ' + _fmt(Math.abs(p.En), 2) + (p.verdict === 'consistent' ? ' ≤ 1, consistent within the stated uncertainties.' : ' > 1, the meters disagree beyond their stated uncertainties.')); });
                if (rc.drift) h += _row('Oil bias drift since the previous verification', _fmt(rc.drift.per_day_pct, 3) + ' %/day (' + _fmt(rc.drift.from_pct, 2) + ' → ' + _fmt(rc.drift.to_pct, 2) + ' % in ' + _fmt(rc.drift.days, 0) + ' days)');
            }
        }
        // standard conditions: meter base vs PVT report
        var bc = U.baseCheck({ meter: { TbF: x.btm, Pb: x.bpm }, lab: { TbF: x.btl, Pb: x.bpl } });
        st.base = bc;
        if (bc.ok) h += _row('Meter → laboratory standard volume factor', _fmt(bc.factor, 5) + ' (' + (bc.pct >= 0 ? '+' : '') + _fmt(bc.pct, 3) + ' %)') +
            (bc.level === 'ok' ? _ok('Meter and laboratory standard conditions agree within 0.1 %.') : _warn('Meter and laboratory standard conditions differ by ' + _fmt(Math.abs(bc.pct), 2) + ' %: refer the gas volumes to one base before recombination.'));
        h += '</div>';
        G.WTS_state.uncert = G.WTS_state.uncert || {};
        G.WTS_state.uncert.sepqc = st;
        return h;
    }
    // "Gas from the AGA-3 page": orifice budget of the saved AGA-3 page inputs (canonical imperial in the autosave record)
    G.sepqcGasFromAga3 = function () {
        var U = G.WTS_uncert, msg = _byId('sq_umsg'), src = null;
        try { var rec = G.localStorage ? JSON.parse(G.localStorage.getItem('wts_page_aga3') || 'null') : null; if (rec && rec.f) src = rec.f; } catch (e) { src = null; }
        if (!U || U.NOT_BUILT || typeof U.budget !== 'function') { if (msg) msg.textContent = 'The uncertainty engine is not loaded.'; return false; }
        if (!src) { if (msg) msg.textContent = 'No saved AGA-3 inputs found: open the AGA-3 Orifice Gas page and calculate first.'; return false; }
        var inp = {};
        Object.keys(AGA_IDS).forEach(function (k) { var v = src[AGA_IDS[k]]; if (v !== undefined && v !== null && String(v).trim() !== '') inp[k] = /^(sgBasis|tap|pc)$/.test(k) ? String(v) : Number(v); });
        var u = {};
        _canon(function () { Object.keys(AGA_U).forEach(function (k) { var v = _num(AGA_U[k]); if (_fin(v)) u[k] = v; }); });
        var b = U.budget({ basis: 'orifice-gas', inputs: inp, u_pct: u });
        _agaBudget = b;
        if (!b.ok) { if (msg) msg.textContent = 'The AGA-3 budget failed: ' + (b.errors[0] || 'check the AGA-3 page inputs') + '.'; return false; }
        var el = _byId('sq_ugas'); if (el) el.value = String(Math.round(b.U95_pct * 1000) / 1000);
        if (msg) msg.textContent = 'Gas U95 ' + _fmt(b.U95_pct, 3) + ' % from the orifice budget of the saved AGA-3 inputs (' + _fmt(b.Qmscfd, 1) + ' MSCFD).';
        G.calcSepQC();
        return true;
    };
    // "Oil from Meter Proving": the liquid-meter budget of the Meter Proving page (WTS_state.uncert.proving, when calculated)
    G.sepqcOilFromProving = function () {
        var s = G.WTS_state && G.WTS_state.uncert && G.WTS_state.uncert.proving, msg = _byId('sq_umsg');
        if (!s || !s.ok) { if (msg) msg.textContent = 'No Meter Proving budget yet: open Meter Proving & NSV and calculate first.'; return false; }
        var el = _byId('sq_uoil'); if (el) el.value = String(Math.round(s.U95_pct * 1000) / 1000);
        if (msg) msg.textContent = 'Oil U95 ' + _fmt(s.U95_pct, 3) + ' % from the Meter Proving liquid-meter budget.';
        G.calcSepQC();
        return true;
    };

    function _pageHtml() {
        var h = '<div id="sq_root"><div class="cols-2"><div style="min-width:0">';
        h += '<div class="card"><div class="card-title">Separator and Rates</div><div class="fg">' +
            _fg('sq_psep', 'Separator pressure (psig)', '500') +
            _fg('sq_tsep', 'Separator temperature (°F)', '100') +
            _fg('sq_api', 'Stock-tank oil gravity (°API)', '40') +
            _fg('sq_qg', 'Field gas rate (MSCFD)', '5000', ' min="0"') +
            _fg('sq_qo', 'Oil rate (BPD)', '2000', ' min="0"') +
            '<div class="fg-item"><label for="sq_basis">Oil rate basis</label>' +
            _selHtml('sq_basis', [['sep', 'Separator conditions (metered)'], ['st', 'Stock tank']], 'sep') + '</div>' +
            '</div></div>';
        h += '<div class="card"><div class="card-title">Gas Gravity and Z</div><div class="fg">' +
            '<div class="fg-item"><label for="sq_mtype">Gas meter type</label>' +
            _selHtml('sq_mtype', [['dp', 'Differential (orifice, cone)'], ['linear', 'Linear (turbine, ultrasonic)'], ['mass', 'Mass (Coriolis)']], 'dp') + '</div>' +
            _fg('sq_sgf', 'Field gas gravity used by the meter (air = 1)', '0.70') +
            _fg('sq_sgl', 'Laboratory gas gravity (blank = mean of gas bottles)', '', ' placeholder="blank = bottles"') +
            _fg('sq_co2', 'Laboratory CO2 (mol %)', '2') +
            _fg('sq_h2s', 'Laboratory H2S (mol %)', '0') +
            _fg('sq_n2', 'Laboratory N2 (mol %)', '0.5') +
            _fg('sq_zf', 'Field Z-factor (blank = calculate)', '', ' placeholder="blank = calculate"') +
            _fg('sq_zl', 'Laboratory Z-factor (blank = calculate)', '', ' placeholder="blank = calculate"') +
            '</div></div>';
        h += '<div class="card"><div class="card-title">Shrinkage and Tolerances</div><div class="fg">' +
            '<div class="fg-item"><label for="sq_shrm">Shrinkage source</label>' +
            _selHtml('sq_shrm', [['standing', 'Standing Bo at separator conditions'], ['user', 'Typed value (laboratory / meter)']], 'standing') + '</div>' +
            _fg('sq_shr', 'Shrinkage factor, typed (stock-tank / separator volume)', '0.90') +
            _fg('sq_tolo', 'Opening-pressure tolerance (%)', '5') +
            _fg('sq_tols', 'Saturation-pressure tolerance (%)', '5') +
            _fg('sq_told', 'Duplicate-agreement tolerance (%)', '2') +
            '</div></div>';
        // Sample table
        var pl = 'psig', tl = '°F';
        h += '<div class="card"><div class="card-title">Sample Bottles</div>' +
            '<div style="overflow-x:auto"><table class="dtable" id="sq_bottles"><thead><tr><th>#</th><th>Bottle ID</th><th>Type</th>' +
            '<th data-wts-unit-label="pressureG">Opening p (' + pl + ')</th>' +
            '<th data-wts-unit-label="temperature">Opening T (' + tl + ')</th>' +
            '<th data-wts-unit-label="pressureG">Lab saturation p at sep. T (' + pl + ')</th>' +
            '<th>Lab gas gravity</th></tr></thead><tbody>';
        for (var k = 1; k <= NB; k++) {
            var d = DEF_B[k - 1] || ['', k <= 2 ? 'oil' : 'gas', '', '', '', ''];
            var cell = function (id, val, aria) {
                return '<td><input type="number" step="any" id="' + id + '" value="' + val + '" aria-label="' + aria + '" style="width:100%;min-width:64px"></td>';
            };
            h += '<tr><td>' + k + '</td>' +
                '<td><input type="text" id="sq_bid' + k + '" value="' + d[0] + '" aria-label="Bottle ' + k + ' ID" maxlength="40" style="width:100%;min-width:64px"></td>' +
                '<td>' + _selHtml('sq_bk' + k, [['oil', 'Oil'], ['gas', 'Gas']], d[1], 'Bottle ' + k + ' type') + '</td>' +
                cell('sq_bpo' + k, d[2], 'Bottle ' + k + ' opening pressure') +
                cell('sq_bto' + k, d[3], 'Bottle ' + k + ' opening temperature') +
                cell('sq_bps' + k, d[4], 'Bottle ' + k + ' saturation pressure') +
                cell('sq_bsg' + k, d[5], 'Bottle ' + k + ' gas gravity') + '</tr>';
        }
        h += '</tbody></table></div>' +
            '<div class="info-bar" style="margin-top:12px">A row is used when it has an opening pressure, a saturation pressure or a gas gravity. ' +
            'Oil bottles: opening and saturation pressures at separator temperature. Gas bottles: opening pressure at the stated temperature.</div>' +
            '<div class="btn-row"><button class="btn btn-primary" id="sq_calc" onclick="calcSepQC()">Calculate</button></div></div>';
        h += _uncCardHtml();
        h += '</div><div style="min-width:0"><div id="sq_res"></div><div id="sq_unc"></div></div></div></div>';
        return h;
    }

    function render(body) {
        if (!body) return;
        var t = _byId('pgTitle'), s = _byId('pgSub');
        if (t) t.textContent = TITLE;
        if (s) s.textContent = SUB;
        body.innerHTML = _pageHtml();
        _tag(UNITS);
        var root = _byId('sq_root');
        if (root && root.addEventListener) {
            root.addEventListener('change', function (e) {
                if (e && e.target && /^sq_/.test(e.target.id || '')) G.calcSepQC();
            });
            root.addEventListener('click', function (e) {
                var id = e && e.target && e.target.id;
                if (id === 'sq_uaga') G.sepqcGasFromAga3(); else if (id === 'sq_upv') G.sepqcOilFromProving();
            });
        }
        _mount(root);
        G.calcSepQC();
    }
    G.renderSepQC = render;

    // ── the form of the page (6.6: WTS_pageKit, docs/UI-PLAN.md 5.6) ──
    // the orifice budget is worked out from the AGA-3 page of the open well: with another well or project it goes
    if (typeof document !== 'undefined' && document.addEventListener) ['wts:well-changed', 'wts:project-loaded', 'wts:project-new'].forEach(function (n) { document.addEventListener(n, function () { _agaBudget = null; }); });
    var B_COLS = [{ name: 'Bottle ID', text: true, names: ['id', 'bottle', 'bottle no', 'sample', 'sample id', 'cylinder', 'serial', 'serial no'] }, { name: 'Type', list: { oil: /^((sep(arator|\.)?|stock[ -]?tank)[ -]+)?(o$|oil|liq|cond|crude)/i, gas: /^(sep(arator|\.)?[ -]+)?(g$|gas|vapou?r)/i }, names: ['kind', 'phase', 'fluid', 'sample type'], guess: function (r, x) { return x ? (x[4] != null && x[5] == null ? 'oil' : x[5] != null && x[4] == null ? 'gas' : null) : r < 2 ? 'oil' : 'gas'; } },
        { name: 'Opening pressure', cat: 'pressureG', names: ['opening p', 'open p', 'p open', 'opening press', 'pressure opening'] }, { name: 'Opening temperature', cat: 'temperature', names: ['opening t', 'open t', 't open', 'opening temp'] },
        { name: 'Saturation pressure', cat: 'pressureG', names: ['sat p', 'saturation p', 'psat', 'lab saturation p at sep t', 'bubble point', 'bubble point pressure', 'pb'] }, { name: 'Gas gravity', cat: 'sg', names: ['sg', 'gravity', 'lab gas gravity', 'gas sg'] }];
    var B_K = ['bid', 'bk', 'bpo', 'bto', 'bps', 'bsg'], PASTE = null;
    function _frame() { return G.WTS_pageKit && G.WTS_pageKit.get ? G.WTS_pageKit.get('sepqc') : null; }
    function _tab(t) { var F = _frame(); if (F) F.tab(t); }
    var RULES = { sq_psep: ['Separator pressure', 0, 15000], sq_tsep: ['Separator temperature', -20, 350], sq_api: ['Oil gravity', 5, 90], sq_qg: ['Field gas rate', 0, Infinity, '', { above: true }], sq_qo: ['Oil rate', 0, Infinity, '', { above: true }], sq_sgf: ['Field gas gravity', 0.55, 2], sq_sgl: ['Laboratory gas gravity', 0.55, 2, '', { blank: true }],
        sq_co2: ['Laboratory CO2', 0, 99.99, 'mol %'], sq_h2s: ['Laboratory H2S', 0, 99.99, 'mol %'], sq_n2: ['Laboratory N2', 0, 99.99, 'mol %'], sq_zf: ['Field Z-factor', 0.2, 2, '', { above: true, blank: true }], sq_zl: ['Laboratory Z-factor', 0.2, 2, '', { above: true, blank: true }], sq_shr: ['Shrinkage factor', 0.3, 1, '', { above: true }],
        sq_tolo: ['Opening-pressure limit', 0, 50, '%', { above: true }], sq_tols: ['Saturation-pressure limit', 0, 50, '%', { above: true }], sq_told: ['Limit for duplicates', 0, 50, '%', { above: true }], sq_mpprev: ['Oil bias', -Infinity, Infinity, '%', { blank: true }], sq_mpdays: ['Days since that verification', 0, Infinity, '', { above: true, blank: true }],
        sq_btm: ['Meter base temperature', -459.67, Infinity], sq_btl: ['Laboratory standard temperature', -459.67, Infinity], sq_bpm: ['Meter base pressure', 0, Infinity, '', { above: true }], sq_bpl: ['Laboratory standard pressure', 0, Infinity, '', { above: true }] };
    var NAMES = { sq_ugas: 'Gas rate U95', sq_uoil: 'Oil rate U95', sq_uw: 'U95 of the separator water rate', sq_mpu: 'U95 of the multiphase meter', sq_mpo: 'Oil rate of the multiphase meter', sq_mpg: 'Gas rate of the multiphase meter', sq_mpw: 'Water rate of the multiphase meter', sq_sqw: 'Water rate of the separator' };
    function _rules(e) {
        var m = /^sq_b(po|to|ps|sg)(\d)$/.exec(e.id); if (m) return [{ po: 'Opening pressure', to: 'Opening temperature', ps: 'Saturation pressure', sg: 'Gas gravity' }[m[1]] + ' of bottle ' + m[2]].concat(m[1] === 'to' ? [-20, 350] : m[1] === 'sg' ? [0.55, 2] : [0, 15000], ['', { blank: true }]);
        if (/^sq_(ugas|uoil|uw|mpu|ua_)/.test(e.id)) return [NAMES[e.id] || 'U95 of ' + e.closest('.fg-item').querySelector('label').textContent.replace(/\s*\(.*$/, ''), 0, Infinity, '%']; if (NAMES[e.id]) return [NAMES[e.id], 0, Infinity, '', { blank: true }]; return RULES[e.id];
    }
    function _answers() {
        var r = _last && _last.ok ? _last : null, n = r ? r.bottles.length : 0, ok = r ? r.bottles.filter(function (b) { return b.verdict === 'ok'; }).length : 0;
        var ex = function (part, x) { if (_ex[part]) { x.value = 'example'; x.st = 'ex'; x.title = x.label + ': this tab still holds the example of the page. Not in the report'; } return x; }, no = _ex.noLab ? 'No laboratory gravity yet: the field gravity is used' : '';
        return [ex('rates', { label: 'Gas rate, corrected', value: r ? _u(r.qGasCorr, 'gasRateSmall', 1, 'MSCFD', 0) : '—', open: 'rates', title: no || 'Gas rate with the gravity and Z of the laboratory' }),
            ex('rates', { label: 'Correction', value: no && r ? 'no lab gravity' : r ? (r.gasCorrPct >= 0 ? '+' : '') + _fmt(r.gasCorrPct, 2) + ' %' : '—', st: r && Math.abs(r.gasCorrPct) > 2 ? 'warn' : null, open: 'rates', title: no || 'Corrected gas rate against the field rate' }),
            ex('rates', { label: 'GOR, corrected', value: r ? _u(r.gorSTCorr, 'gor', 0, 'scf/STB', 1) : '—', open: 'rates', title: no || 'Stock-tank GOR with the corrected gas rate' }),
            ex('rates', { label: 'Recombine at', value: r ? _u(r.gorSepCorr, 'gor', 0, 'scf/sep bbl', 1) : '—', st: r && r.fails ? 'bad' : r && _ex.bottles ? 'warn' : null, open: 'rates', title: r && r.fails ? 'Do not recombine yet: a check failed' : 'Recombination GOR for the laboratory: separator gas per volume of separator liquid' }),
            ex('bottles', { label: 'Bottles', value: r ? (n ? ok + ' of ' + n + ' good' : 'none entered') : '—', st: r && n ? _bottleState(r) : null, open: 'bottles', title: 'Sample bottles that pass every check' })];
    }
    // Which tab a line belongs to, said before the frame sorts the lines. The gas rate has one check among those of the bottles, and the box of the
    // uncertainties holds two subjects: each line stands on its own tab, in the report they stay where they were.
    function _bottleState(r) { var l = r.checks.filter(function (c) { return !GASRATE.test(c.text); }).map(function (c) { return c.level; }); return l.indexOf('bad') >= 0 ? 'bad' : l.indexOf('warn') >= 0 ? 'warn' : 'ok'; }
    var GASRATE = /^Laboratory gravity and Z change/;
    function _onTabs(r, res, unc) {
        if (!_frame() || !res.querySelectorAll) return; var MK = /^[✓⚠✗]\s*/, P = G.WTS_gridPaste;
        if (P && unc) [].forEach.call(unc.querySelectorAll('.rbox>div'), function (d) { if (/^⚠ Screening estimate/.test(d.textContent)) P.aside(d, 'Screening estimate, provisional'); });      // a note that always stands there is no warning
        [].forEach.call(res.querySelectorAll('.rbox>div'), function (d) { var t = d.textContent.replace(MK, ''); if (GASRATE.test(t) || (/^No check failed; review/.test(t) && _bottleState(r) === 'ok')) d.__tab = 'rates'; if (P && /^No check failed; review/.test(t)) P.aside(d); });      // the lines it speaks of stand there
        var b = unc && unc.querySelector('.rbox'), mp = false, h = null, first = null; if (!b) return;
        [].slice.call(b.children).forEach(function (x, i) {
            var t = x.textContent; if (i && x.classList.contains('rbox-title')) { mp = true; h = x; } if (/^Meter → laboratory/.test(t) || /^[✓⚠✗] Meter and laboratory standard conditions/.test(t)) mp = true; if (mp && !first) first = x;
            if (MK.test(t)) x.__tab = mp ? 'mpfm' : 'unc'; else x.setAttribute('data-wts-pane', mp ? 'mpfm' : 'unc');
        });
        if (h) return; [['rbox-title', 'Multiphase Meter vs Separator'], ['pgk-wait', 'No rate of the multiphase meter is entered. With one, its bias and |En| against the separator stand here.']].forEach(function (x) { var d = document.createElement('div'); d.className = x[0] + ' rp-skip'; d.textContent = x[1]; d.setAttribute('data-wts-pane', 'mpfm'); b.insertBefore(d, first); });
    }
    // a gas bottle that failed: its gravity still counts in the mean
    function _failedGas() { var r = _last && _last.ok ? _last : null; return r && r.sgLabSrc === 'bottles' ? r.bottles.filter(function (b) { return b.kind === 'gas' && b.verdict === 'bad' && _fin(b.sg); }) : []; }
    var STILL = 'its gravity still counts in the mean of the gas bottles. Empty the cell, or type the gravity under Rates and GOR.';
    function _more() {
        var l = _failedGas(), n = l.map(function (b) { return b.row; }).join(' and '); if (!l.length) return [];
        return [{ st: 'warn', tab: 'bottles', text: (l.length > 1 ? 'Bottles ' : 'Bottle ') + n + ' failed, but ' + (l.length > 1 ? STILL.replace('its gravity still counts', 'their gravities still count').replace('the cell', 'the cells') : STILL) }, { st: 'warn', tab: 'rates', text: 'Laboratory gravity: ' + (l.length > 1 ? 'bottles ' + n + ' failed but still count' : 'bottle ' + n + ' failed but still counts') + ' in the mean. Type the gravity here, or empty ' + (l.length > 1 ? 'the cells' : 'the cell') + ' on Sample bottles.' }];
    }
    function _after(F) {
        var bad = _failedGas().map(function (b) { return String(b.row); }), P = G.WTS_gridPaste; if (P) { P.lists(F.root, LISTS); P.wrong(F); }
        [].forEach.call(_byId('sq_res').querySelectorAll('table.dtable tr'), function (tr) { [].forEach.call(tr.cells, function (c, i) { c.style.paddingLeft = c.style.paddingRight = '5px'; if (i === 1 && c.textContent.length <= 12) c.style.whiteSpace = 'nowrap'; if (c.textContent === '✗' && tr.cells.length === 10) c.title = 'Do not send this bottle.' + (bad.indexOf(tr.cells[0].textContent) >= 0 ? ' Its' + STILL.slice(3) : ''); }); });
        [].forEach.call(_byId('sq_res').querySelectorAll('.val-error li'), function (l, k) { l.setAttribute('data-k', (_last && _last.keys && _last.keys[k]) || ''); });
    }
    // the two uncertainties of other pages: worked out by the functions the old buttons called; Undo brings the number and the budget of before back
    function _fromPage(fn, id) {
        var K = G.WTS_perfkit, was = K.vals([id]), b = _agaBudget, ok = G[fn](), m = _byId('sq_umsg'), t = m ? m.textContent : ''; if (!ok) { G.WTS_ui.done(t); return; }
        _tab('unc'); var back = function () { _agaBudget = b; K.put(was); }; if (G.WTS_gridPaste) G.WTS_gridPaste.offer(t, back); else G.WTS_ui.done(t, { undo: back });
    }
    var LISTS = { sq_basis: 76, sq_mtype: 70, sq_shrm: 48 };
    var IN = { rates: '356px', bottles: '560px', unc: '380px', mpfm: '420px' };
    function _wide(t, F) { var io = F.out && F.out.parentNode; if (io && io.style) { io.style.setProperty('--wts-in', IN[t] || IN.rates); if (G.WTS_ui && G.WTS_ui.refit) G.WTS_ui.refit(); } }
    function _mount(root) {
        var K = G.WTS_pageKit, P = G.WTS_gridPaste, T = G.WTS_takeFrom; if (!K || !root || !root.querySelector) return; var t = _byId('sq_bottles'); if (t) t.setAttribute('data-no-stack', '');      // one line per bottle on the phone too: it slides in its box
        K.pasteGrid(t, { what: 'bottles', down: true }); if (P) root.insertAdjacentHTML('beforeend', P.box('sq', 'Sample bottles from a table', 'One row per bottle: ID, type (oil or gas), opening pressure, opening temperature, saturation pressure, gas gravity. A heading may name the columns in any order and give their units (<b>Opening pressure (bar)</b>); without units the numbers are read in the units of the table. Up to ' + NB + ' bottles; they take the place of those that stand there.'));
        var bx = _byId('sq_pastebox'), F = K.mount('sepqc', root, FORM); if (!F) { if (bx) bx.remove(); return; } if (bx) { bx.firstChild.setAttribute('data-help', 'bottles'); root.appendChild(bx); } _wide(F.panes ? F.panes.id() : 'rates', F);
        PASTE = P ? P.mount({ id: 'sq', table: t, cols: B_COLS, max: NB, what: ['bottle', 'bottles'], ids: function (r, c) { return 'sq_' + B_K[c] + (r + 1); }, done: function () { _tab('bottles'); } }) : null;
        F.rows[0].b.style.display = 'none';                         // "+ Bottle" stands in the bar
        [].forEach.call(t.querySelectorAll('.pgk-name'), function (c) { c.classList.remove('pgk-name'); c.style.width = '92px'; }); for (var k = 1; k <= NB; k++) { var y = _byId('sq_bid' + k), z = _byId('sq_bk' + k); if (y) y.style.minWidth = '84px'; if (z) z.style.minWidth = '66px'; ['bpo', 'bps'].forEach(function (n) { var e = _byId('sq_' + n + k); if (e) e.style.minWidth = '80px'; }); }
        for (k = 1; k <= NB; k++) { var g = _byId('sq_bsg' + k); if (g) g.title = 'Counts in the mean of the gas bottles as long as it stands here, also when the bottle is ✗'; }
        var x = _byId('sq_umsg'), w = x && x.closest('.wts-fold'); if (w) { w.setAttribute('data-wts-pane', 'unc'); if (F.panes) F.panes.refresh(); }
        if (T) {
            var aga = function () { return K.saved('aga3').a_pD != null; }, pv = function () { var q = G.WTS_state && G.WTS_state.uncert && G.WTS_state.uncert.proving; return !!(q && q.ok); };
            T.register({ id: 'sepqc_agaU', page: 'aga3', label: 'AGA-3 Gas Metering, uncertainty', hint: 'for Gas rate U95', to: ['sepqc'], ready: function () { return aga() ? { ok: true } : { ok: false, why: 'Nothing entered there yet' }; }, run: function () { _fromPage('sepqcGasFromAga3', 'sq_ugas'); } });
            T.register({ id: 'sepqc_pvU', page: 'proving', label: 'Meter Proving & NSV, uncertainty', hint: 'for Oil rate U95', to: ['sepqc'], ready: function () { return pv() ? { ok: true } : { ok: false, why: 'Open that page once: it has no budget yet' }; }, run: function () { _fromPage('sepqcOilFromProving', 'sq_uoil'); } });
        }
        root.addEventListener('click', function (e) {              // a line of the error list leads to its own field, also on another tab
            var l = e.target && e.target.closest ? e.target.closest('.val-error li') : null, k = l && l.getAttribute('data-k'); if (!k) return; var q = /^b(\d+)$/.exec(k), y = q ? ['bpo', 'bto', 'bps', 'bsg'].map(function (z) { return _byId('sq_' + z + q[1]); }).filter(function (z) { return z && z.classList.contains('input-err'); })[0] || _byId('sq_bpo' + q[1]) : _byId(IDS[k]); if (!y) return;
            e.stopPropagation(); G.WTS_panes.reveal(y, { focus: true, ring: true });
        }, true);
    }
    var _saved = function (r, has, more) { return function () { var f = G.WTS_pageKit.saved(r), s = G.WTS_state && G.WTS_state[r]; return f[has] == null ? null : Object.assign({}, f, s && s.ok ? more(s) : {}); }; };
    var FORM = {
        res: ['sq_res', 'sq_unc'], width: IN.rates, out: '420px', start: 'rates', onTab: function (t, F) { _wide(t, F); },
        tabs: [{ id: 'rates', label: 'Rates and GOR' }, { id: 'bottles', label: 'Sample bottles' }, { id: 'unc', label: 'Uncertainty' }, { id: 'mpfm', label: 'Multiphase meter' }],
        answers: _answers, rules: _rules, checks: _more, after: _after,
        left: [{ tab: 'rates', head: 'Separator', cols: 2, ids: ['sq_psep', 'sq_tsep', 'sq_qg', 'sq_qo', 'sq_basis', 'sq_api'] }, { tab: 'rates', head: 'Gas gravity', cols: 2, ids: ['sq_mtype', 'sq_sgf', 'sq_sgl'] }, { tab: 'rates', head: 'Shrinkage', cols: 2, ids: ['sq_shrm', 'sq_shr'] },
            { tab: 'rates', fold: 'Laboratory gas and Z', key: 'lab', cols: 2, ids: ['sq_co2', 'sq_h2s', 'sq_n2', 'sq_zf', 'sq_zl'], mark: ['sq_zf', 'sq_zl'] },
            { tab: 'bottles', card: 'Sample Bottles', add: 'Bottle', note: 'What a bottle needs' }, { tab: 'bottles', head: 'Limits', cols: 2, ids: ['sq_tolo', 'sq_tols', 'sq_told'], box: true },
            { tab: 'unc', head: 'Rates', cols: 2, ids: ['sq_ugas', 'sq_uoil'], box: true }, { tab: 'unc', head: 'Inputs of the orifice budget (U95 %)', cols: 2, ids: ['sq_ua_cd', 'sq_ua_y', 'sq_ua_d', 'sq_ua_dd', 'sq_ua_dp', 'sq_ua_p', 'sq_ua_t', 'sq_ua_g', 'sq_ua_z'] },
            { tab: 'mpfm', head: 'Multiphase meter', cols: 2, ids: ['sq_mpo', 'sq_mpg', 'sq_mpw', 'sq_mpu'], box: true }, { tab: 'mpfm', head: 'Water of the separator', cols: 2, ids: ['sq_sqw', 'sq_uw'] }, { tab: 'mpfm', head: 'Previous verification', cols: 2, ids: ['sq_mpprev', 'sq_mpdays'] },
            { tab: 'mpfm', head: 'Standard conditions', cols: 2, ids: ['sq_btm', 'sq_bpm', 'sq_btl', 'sq_bpl'] }],
        short: { sq_api: 'Oil gravity', sq_basis: 'Oil rate at', sq_sgf: 'Field gravity of the meter', sq_sgl: 'Laboratory gravity', sq_mtype: 'Gas meter', sq_co2: 'CO2 (mol %)', sq_h2s: 'H2S (mol %)', sq_n2: 'N2 (mol %)', sq_zf: 'Field Z-factor', sq_zl: 'Laboratory Z-factor', sq_shrm: 'Source', sq_shr: 'Typed shrinkage factor',
            sq_tolo: 'Opening pressure', sq_tols: 'Saturation pressure', sq_told: 'Between duplicates', sq_ugas: 'Gas rate U95', sq_uoil: 'Oil rate U95', sq_mpo: 'Oil rate', sq_mpg: 'Gas rate', sq_mpw: 'Water rate', sq_mpu: 'Its U95', sq_sqw: 'Water rate', sq_uw: 'Its U95', sq_mpprev: 'Oil bias then', sq_mpdays: 'Days since then',
            sq_btm: 'Meter: base temperature', sq_bpm: 'Meter: base pressure', sq_btl: 'Laboratory: temperature', sq_bpl: 'Laboratory: pressure' },
        gate: [{ ids: ['sq_shr'], on: function () { return _str('sq_shrm') === 'user'; }, why: 'Counts only with the source “Typed value”' }, { ids: ['sq_sqw', 'sq_uw'], on: function () { return isFinite(_num('sq_mpw')); }, why: 'Counts only with a water rate of the multiphase meter' }, { ids: ['sq_mpdays'], on: function () { return isFinite(_num('sq_mpprev')); }, why: 'Counts only with the oil bias of the previous verification' }],
        right: { rates: ['Gas Rate Re', 'Shrinkage and GOR', { box: 'Recombination', wide: true }, { box: 'Method and limits', wide: true }], bottles: [{ box: 'Sample Validity', wide: true }, '-', '-', { box: 'Method and limits', wide: true }], unc: [{ box: 'Rate Uncertainty', wide: true }], mpfm: [{ box: 'Rate Uncertainty', wide: true }] },
        tables: [{ box: 'Sample Validity', cols: [1, 2, 3, 5, 6, 7, 9] }],
        fold: [['About these uncertainties', 'Rate Uncertainty and Meter']],
        bar: {
            tools: [{ id: 'sq_addb', label: '+ Bottle', title: 'One more row for a sample bottle', run: function (F) { _tab('bottles'); if (F.rows[0].b.disabled) { G.WTS_ui.done('The table is full: ' + NB + ' bottles'); return; } F.rows[0].b.click(); } }],
            imp: function () { return [{ label: 'Paste a table…', hint: 'sample bottles', run: function () { if (PASTE) PASTE.open(); } }, { label: 'From a file…', hint: 'sample bottles, .csv', run: function () { if (PASTE) PASTE.open(true); } }]; },
            take: {
                aga3: { label: 'AGA-3 Gas Metering', hint: 'gas rate, gravity, separator', why: 'Nothing entered there yet', done: function () { _tab('rates'); }, get: _saved('aga3', 'a_pD', function (s) { return { q: s.gas_mscfd }; }), map: { sq_qg: 'q', sq_psep: 'a_Ps', sq_tsep: 'a_Tf', sq_sgf: 'a_SG' } },
                oilgas: { label: 'Oil & Gas Rate', hint: 'rates, gravity, separator', why: 'Nothing entered there yet', done: function () { _tab('rates'); }, get: _saved('oilgas', 'og_int', function (s) { return { qg: s.gas_mscfd, qo: s.oil_stbd, st: 'st' }; }), map: { sq_qg: 'qg', sq_qo: 'qo', sq_basis: 'st', sq_psep: 'og_sp', sq_tsep: 'og_gt', sq_sgf: 'og_gg' } },
                sheet: { sq_qg: 'gasM', sq_qo: 'oil', sq_basis: function (g) { return g.oil == null ? null : 'st'; }, sq_psep: 'psep', sq_tsep: 'tsep' }
            },
            send: [{ label: 'Nodal Analysis', hint: 'total GOR', why: function () { return _last && _last.ok ? '' : 'No result yet'; }, run: function () { G.WTS_perfkit.nodal(TITLE, 1, [{ id: 'wp_gor', label: 'Producing GOR', value: +_last.gorTotal.toPrecision(5) }]); } }],
            more: function () {
                var any = false; for (var k = 1; k <= NB; k++) ['bid', 'bpo', 'bto', 'bps', 'bsg'].forEach(function (x) { var e = _byId('sq_' + x + k); if (e && e.value !== '') any = true; });
                return [{ label: 'Example', hint: 'four bottles', run: _example }, { label: 'Clear the bottles', why: any ? null : 'No bottle is entered', run: function () { _write('The bottles are cleared.', _bottleVals([]), 'There is no bottle to clear'); _tab('bottles'); } }];
            }
        }
    };
    function _bottleVals(l) { var v = {}; for (var k = 1; k <= NB; k++) { var d = l[k - 1] || ['', k <= 2 ? 'oil' : 'gas', '', '', '', '']; B_K.forEach(function (x, c) { v['sq_' + x + k] = d[c]; }); } return v; }
    function _write(t, v, none) { return (G.WTS_gridPaste ? G.WTS_gridPaste.write : G.WTS_perfkit.change)(t, v, none); }
    function _example() {
        _write('Example: a separator with four bottles. Your values came out of the fields.', Object.assign({ sq_psep: 500, sq_tsep: 100, sq_api: 40, sq_qg: 5000, sq_qo: 2000, sq_basis: 'sep', sq_mtype: 'dp', sq_sgf: 0.7, sq_sgl: '', sq_co2: 2, sq_h2s: 0, sq_n2: 0.5, sq_zf: '', sq_zl: '', sq_shrm: 'standing', sq_shr: 0.9, sq_tolo: 5, sq_tols: 5, sq_told: 2 }, _bottleVals(DEF_B)), 'The example stands there already');
    }

    G.WTS_calcRegistry = G.WTS_calcRegistry || {};
    G.WTS_calcRegistry.sepqc = {
        key: 'sepqc',
        title: TITLE,
        navTitle: 'Sampling & GOR QC',
        sub: SUB,
        group: 'Metering & Chokes',
        icon: '&#9878;',
        badge: 'Sampling',
        bc: 'dc-b-blue',
        desc: 'Separator and stock-tank GOR through shrinkage, gas rate with laboratory gravity and Z, recombination GOR and bottle checks (API RP 44).',
        render: function (body) { return G.renderSepQC(body); }
    };

    if (typeof document !== 'undefined' && document.addEventListener) {
        document.addEventListener('wts:unit-system-changed', function () {
            var r = _byId('sq_res');
            if (r && r.getAttribute && r.getAttribute('data-done') === '1') G.calcSepQC();
        });
    }
})();

// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var F = G.WTS_sepqc_compute;
    if (typeof F !== 'function') return;
    var fails = [], n = 0;
    function rel(a, b, tol, what) { n++; if (!(isFinite(a) && Math.abs(a - b) <= tol * Math.abs(b))) fails.push(what + ': got ' + a + ', want ' + b); }
    // Standing shrinkage, host Shrinkage-tab defaults (710 psig, 121 °F, 0.751, 52 °API)
    var s = G.WTS_sepqc_standing(710, 121, 52, 0.751);
    rel(s.S, 1 / s.Bo, 1e-12, 'S = 1/Bo');
    // Typed Z and shrinkage: correction = √(0.70/0.80)·√(0.90/0.85)
    var r = F({ psep: 500, tsep: 100, api: 40, sgField: 0.7, sgLab: 0.8, zField: 0.90, zLab: 0.85, qGas: 1000, qOil: 500, oilBasis: 'sep', shrMethod: 'user', shrUser: 0.8 });
    rel(r.corr, Math.sqrt(0.7 / 0.8) * Math.sqrt(0.9 / 0.85), 1e-12, 'correction');
    rel(r.gorSepCorr, 2000 * r.corr, 1e-12, 'recombination GOR');
    rel(r.gorSTCorr, 2000 * r.corr / 0.8, 1e-12, 'stock-tank GOR');
    if (fails.length) {
        if (typeof console !== 'undefined') console.error('[sepqc self-test] ' + fails.length + '/' + n + ' FAILED:\n  ' + fails.join('\n  '));
        if (typeof window === 'undefined' && typeof process !== 'undefined') process.exitCode = 1;
    } else if (typeof console !== 'undefined' && typeof window === 'undefined') console.log('[sepqc self-test] ' + n + '/' + n + ' checks passed');
})();
