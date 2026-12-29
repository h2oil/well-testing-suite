// ════════════════════════════════════════════════════════════════════
// WTS — 40-calc-separator.js — shared separator gas-capacity / retention engine (4.8)
//
// Data / engine module (Round 9, no WTS_calcRegistry page of its own): window.WTS_separator,
// the ONE engine behind Separator Rating (seprate) and Separator Handling (sephand) — audit
// process-02 / -03 / -04 / -12 / -13. Before 4.8 the two pages in the Separators hub used
// different K tables, Z correlations (fixed 0.90 → DAK on seprate; Papay clamped to 0.3–1.2 on
// sephand), standard bases (14.7 psia / 520 °R) and retention rules, so they disagreed on the
// same vessel.
//
// capacity(i) — field units (psig, °F, in, ft, BPD, MMscf/d):
//   i = {orient 'H'|'V', ID_in, Len_ft, NLL (fraction of ID height), HHLL (fraction, optional),
//        P_psig, T_F, gasSG, Qg_MMscfd, Qo_BPD (oil), Qw_BPD (water), API, foam / emul
//        'low'|'med'|'high' (emul defaults to foam), mist 'yes'|'no', zManual (blank = DAK),
//        service 2|3, oilFrac (3-phase oil section, fraction of the liquid volume), base
//        {Pb_psia, Tb_R} (default 14.7 psia / 519.67 °R), droplet_um (150), mu_cp (blank = gas engine),
//        patm (6.2: local atmosphere, psia, 4–16; blank = 14.7) — gauge → absolute only, never the standard base}
//   → {ok, Z, zSource, rho_gas, rho_liq (lb/ft³), K, Kbase, mistCredit, V_allow, V_gas (ft/s), gasOK,
//      A_tot, A_gas, A_liq, A_liq_frac (ft²), Qg_acf (ft³/s), Leff_factor, V_liq_ft3, V_liq_bbl,
//      retOil_min, retWat_min, retTargets {oil, water}, oilRetOK, watRetOK, slug_ft3, slug_min,
//      governing {key, ratio, text}, lengthCorr {K, V_allow, ok, verified:false},
//      settling {droplet_um, Vt, t_settle, t_res, ok, verified:false}, warnings[],
//      hhGas (6.6, horizontal with HHLL above NLL) {level, V_gas, ok, maxLevel, Qg_MMscfd}: gas velocity through the space above the
//        high-high level, the level and the gas rate at which it equals V_allow; room / hhRoom (6.6, vertical, at NLL / HHLL)
//        {level, liquid_in, free_in, need_in, least_in, ok, fits, maxLevel}: the height left above the liquid | null}
//   | {ok:false, errors[]}
//
// Basis (one table for both pages):
//   • Souders–Brown K, knock-out (no mist pad): horizontal 0.30 / 0.20 / 0.13, vertical
//     0.18 / 0.13 / 0.08 ft/s for low / medium / high foaming; a mesh pad ×1.5 (GPSA Engineering
//     Data Book Sec. 7 mesh-pad ranges: horizontal 0.40–0.50, vertical 0.18–0.35 ft/s).
//     V_allow = K·√((ρ_L − ρ_G)/ρ_G); gas through the segment above the NLL (horizontal) or the
//     full bore (vertical); actual gas q = q_sc·(P_b/P)·(T/T_b)·Z.
//   • Z from the shared Gas PVT engine (WTS_gaspvt_z: Sutton pseudo-criticals, DAK) at P, T, or typed.
//   • Liquid volume: segment below the NLL × length × 0.85 (internals) × 0.85 / 0.75 / 0.65 for the
//     worse of foaming and emulsion; retention targets oil 3 / 5 / 10 and water 5 / 10 / 20 minutes.
//   • Provisional (D17 — no verified published example in the repo; shown, never in the verdict):
//     the horizontal length correction K·(L/10)^0.56 and a droplet-settling check (150 µm, drag
//     C' = 24/Re + 3/√Re + 0.34): horizontal gas residence L/V_gas against the settling time
//     h_gas/V_t, vertical V_gas ≤ V_t.
//   • Assumption (6.6): the height a vertical vessel usually needs above the liquid, max(ID, 36) + 40 in — 24 in to the inlet, one ID but
//     42 in at least to the mesh pad, 6 in pad, 4 in above it. Common practice, no standard: below it the pages warn; below max(ID, 24 in)
//     there is no room for inlet and mist extractor at all and they say FAIL.
// ════════════════════════════════════════════════════════════════════
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var KBASE = { H: { low: 0.30, med: 0.20, high: 0.13 }, V: { low: 0.18, med: 0.13, high: 0.08 } };
    var MIST = 1.5, OBST = 0.85;
    var DR = { low: 0.85, med: 0.75, high: 0.65 };
    var RET = { low: { oil: 3, water: 5 }, med: { oil: 5, water: 10 }, high: { oil: 10, water: 20 } };
    var SEV = { low: 0, med: 1, high: 2 }, LVL = ['low', 'med', 'high'];
    var RHO_W = 62.4, MW_AIR = 28.97, R_GAS = 10.7316, G_FT = 32.174;

    function _fin(x) { return typeof x === 'number' && isFinite(x); }
    function _n(v, d) { if (v === '' || v === null || v === undefined) return d; var x = Number(v); return isFinite(x) ? x : NaN; }
    // Liquid area fraction of a horizontal circle filled to h (fraction of the diameter).
    function segFrac(h) {
        h = Math.max(0, Math.min(1, h));
        var th = 2 * Math.acos(1 - 2 * h);
        return (th - Math.sin(th)) / (2 * Math.PI);
    }
    // Terminal settling velocity (ft/s) of a liquid droplet in gas: V_t = √(4·g·D_p·(ρ_L − ρ_G)/(3·ρ_G·C'))
    // with C' = 24/Re + 3/√Re + 0.34, Re = 1488·D_p·V_t·ρ_G/μ (D_p ft, ρ lb/ft³, μ cP), by iteration.
    function settlingVelocity(rhoL, rhoG, droplet_um, mu_cp) {
        var dp = droplet_um * 1e-6 / 0.3048, C = 0.34, vt = 0;
        for (var k = 0; k < 100; k++) {
            vt = Math.sqrt(4 * G_FT * dp * (rhoL - rhoG) / (3 * rhoG * C));
            var re = 1488 * dp * vt * rhoG / mu_cp;
            var Cn = 24 / re + 3 / Math.sqrt(re) + 0.34;
            if (Math.abs(Cn - C) < 1e-12 * C) { C = Cn; break; }
            C = Cn;
        }
        return { Vt: Math.sqrt(4 * G_FT * dp * (rhoL - rhoG) / (3 * rhoG * C)), Cd: C };
    }
    // The height left above the liquid of a vertical vessel at a level (fraction of the height), what is usually needed and the highest level that leaves it.
    function headRoom(level, ID_in, Len_ft) {
        var H = 12 * Len_ft, free = H * (1 - level), need = Math.max(ID_in, 36) + 40, least = Math.max(ID_in, 24);
        return { level: level, liquid_in: H * level, free_in: free, need_in: need, least_in: least, ok: free >= need - 1e-6, fits: free >= least - 1e-6, maxLevel: 1 - need / H };
    }
    function _mu(sg, tF, z, p) {
        var f = G.WTS_gaspvt_viscosity;
        if (typeof f !== 'function') return 0.012;
        try {
            var r = f(sg, tF, z, p, 0, 0, 0);
            var v = (r && typeof r === 'object') ? (r.mu != null ? r.mu : r.mu_cp) : r;
            return (_fin(v) && v > 0) ? v : 0.012;
        } catch (e) { return 0.012; }
    }

    function capacity(i) {
        i = i || {};
        var e = [], w = [];
        var orient = i.orient === 'V' ? 'V' : 'H';
        var ID = _n(i.ID_in), L = _n(i.Len_ft), NLL = _n(i.NLL), HH = _n(i.HHLL, NaN);
        var Pg = _n(i.P_psig), T = _n(i.T_F), sg = _n(i.gasSG), Qg = _n(i.Qg_MMscfd, 0), Qo = _n(i.Qo_BPD, 0), Qw = _n(i.Qw_BPD, 0);
        var API = _n(i.API), foam = SEV[i.foam] != null ? i.foam : 'low', emul = SEV[i.emul] != null ? i.emul : foam;
        var service = Number(i.service) >= 3 ? 3 : 2, oilFrac = _n(i.oilFrac, 0.6), dpUm = _n(i.droplet_um, 150);
        if (!(ID > 0)) e.push('Separator ID must be > 0');
        if (!(L > 0)) e.push('Seam-to-seam length must be > 0');
        if (!(NLL > 0 && NLL < 1)) e.push('Normal liquid level must be between 0 and 100 % (exclusive)');
        var noPa = i.patm === '' || i.patm === null || i.patm === undefined, Pa = noPa ? 14.7 : Number(i.patm);
        if (!(Pa >= 4 && Pa <= 16)) e.push('Local atmospheric pressure must be between 4 and 16 psia');
        else if (!(Pg > -Pa)) e.push('Operating pressure must be above vacuum');
        if (!(T > -459.67)) e.push('Temperature must be above absolute zero');
        if (!(sg > 0)) e.push('Gas SG must be > 0');
        if (!(API > 0)) e.push('API gravity must be > 0');
        if (!(Qg >= 0) || !(Qo >= 0) || !(Qw >= 0)) e.push('Rates must be ≥ 0');
        if (service === 3 && !(oilFrac > 0 && oilFrac < 1)) e.push('Oil section must be between 0 and 100 % (exclusive)');
        var zIn = _n(i.zManual, NaN), zUser = _fin(zIn);
        if (zUser && !(zIn >= 0.2 && zIn <= 2)) e.push('Z-factor must be between 0.2 and 2 (or blank to calculate it)');
        if (e.length) return { ok: false, errors: e };
        var P = Pg + Pa, TR = T + 459.67;
        var base = i.base || {}, Pb = _fin(base.Pb_psia) ? base.Pb_psia : 14.7, Tb = _fin(base.Tb_R) ? base.Tb_R : 519.67;
        var Z = zIn, zSource = 'entered';
        if (!zUser) {
            var f = G.WTS_gaspvt_z, zr = typeof f === 'function' ? f({ sg: sg, p: P, t: T }) : null;
            if (zr && zr.ok) { Z = zr.z; zSource = 'Sutton + DAK'; (zr.warnings || []).forEach(function (x) { w.push('Z: ' + x); }); }
            else return { ok: false, errors: ['Z-factor could not be calculated' + (zr && zr.errors && zr.errors.length ? ' (' + zr.errors[0] + ')' : '') + ': enter a Z-factor.'] };
        }
        // Densities (lb/ft³)
        var Ql = Qo + Qw, bsw = Ql > 0 ? Qw / Ql : Math.max(0, Math.min(0.999, _n(i.bsw, 0)));
        var rhoO = 141.5 / (API + 131.5) * RHO_W, rhoL = rhoO * (1 - bsw) + RHO_W * bsw;
        var rhoG = P * sg * MW_AIR / (Z * R_GAS * TR);
        // Gas capacity
        var mist = i.mist === 'yes', Kb = KBASE[orient][foam], K = Kb * (mist ? MIST : 1);
        var Vallow = K * Math.sqrt(Math.max(rhoL - rhoG, 0) / rhoG);
        var D = ID / 12, Atot = Math.PI * D * D / 4;
        var fr = orient === 'H' ? segFrac(NLL) : NLL;
        var Agas = orient === 'H' ? Atot * (1 - fr) : Atot, Aliq = Atot * fr;
        var Qacf = Qg * 1e6 * (Pb / P) * (TR / Tb) * Z / 86400;
        var Vgas = Agas > 0 ? Qacf / Agas : Infinity, gasOK = Vgas <= Vallow;
        // Liquid retention
        var sev = Math.max(SEV[foam], SEV[emul]), lv = LVL[sev];
        var Leff = OBST * DR[lv], Vliq = Aliq * L * Leff, Vbbl = Vliq / 5.614583;
        var tgt = RET[lv], qoF = Qo * 5.614583 / 1440, qwF = Qw * 5.614583 / 1440, qlF = qoF + qwF;   // ft³/min
        var retO, retW;
        if (service >= 3) { retO = qoF > 0 ? Vliq * oilFrac / qoF : Infinity; retW = qwF > 0 ? Vliq * (1 - oilFrac) / qwF : Infinity; }
        else { retO = qlF > 0 ? Vliq / qlF : Infinity; retW = NaN; }
        var oilOK = retO >= tgt.oil, watOK = service < 3 ? true : retW >= tgt.water;
        // Slug volume NLL → HHLL
        var slug = NaN, slugMin = NaN;
        if (_fin(HH) && HH > 0) {
            var frH = orient === 'H' ? segFrac(HH) : HH;
            slug = Math.max(0, frH - fr) * Atot * L * Leff;
            slugMin = qlF > 0 ? slug / qlF : Infinity;
        }
        // 6.6: the gas at the high-high level (horizontal: a smaller space above the liquid), and the height left above the liquid (vertical)
        var hhGas = null, room = orient === 'V' ? headRoom(NLL, ID, L) : null, hhRoom = orient === 'V' && _fin(HH) && HH > NLL ? headRoom(Math.min(HH, 1), ID, L) : null;
        if (orient === 'H' && _fin(HH) && HH > NLL) {
            var gapHH = 1 - segFrac(HH), VHH = Qacf > 0 ? (gapHH > 1e-9 ? Qacf / (Atot * gapHH) : Infinity) : 0, lo = 0, hi = 1, mid;
            for (var kk = 0; kk < 60; kk++) { mid = (lo + hi) / 2; if (Qacf <= Vallow * Atot * (1 - segFrac(mid))) lo = mid; else hi = mid; }
            hhGas = { level: HH, V_gas: VHH, ok: VHH <= Vallow, maxLevel: lo, Qg_MMscfd: Qacf > 0 ? Qg * Vallow * Atot * Math.max(gapHH, 0) / Qacf : Infinity };
        }
        // Governing constraint (largest demand / capacity ratio of the verdict checks)
        var cands = [{ key: 'gas', ratio: Vallow > 0 ? Vgas / Vallow : Infinity, text: 'gas velocity / allowable' },
            { key: 'oil', ratio: retO > 0 ? tgt.oil / retO : Infinity, text: (service >= 3 ? 'oil' : 'liquid') + ' retention target / time' }];
        if (service >= 3) cands.push({ key: 'water', ratio: retW > 0 ? tgt.water / retW : Infinity, text: 'water retention target / time' });
        var gov = cands.reduce(function (a, b) { return b.ratio > a.ratio ? b : a; });
        // Provisional checks (D17: verified:false, outside the verdict)
        var lc = null;
        if (orient === 'H') {
            var KL = K * Math.pow(L / 10, 0.56), VL = KL * Math.sqrt(Math.max(rhoL - rhoG, 0) / rhoG);
            lc = { K: KL, V_allow: VL, factor: Math.pow(L / 10, 0.56), ok: Vgas <= VL, verified: false };
        }
        // 5.0 (audit process-48-I2): slenderness L/D (seam to seam / ID) against the usual design ranges — horizontal 3–5,
        // vertical 2–4 (a rule of thumb for an economical vessel, not a capacity limit): an advisory warning outside them.
        var LD = (L * 12) / ID, ldR = orient === 'H' ? [3, 5] : [2, 4];
        if (LD < ldR[0] || LD > ldR[1]) w.push('Slenderness L/D ' + LD.toFixed(1) + ' is outside the usual ' + ldR[0] + '–' + ldR[1] + ' for a '
            + (orient === 'H' ? 'horizontal' : 'vertical') + ' separator (advisory, provisional — not verified against a published example; check the vessel dimensions).');
        var mu = _fin(_n(i.mu_cp, NaN)) ? Number(i.mu_cp) : _mu(sg, T, Z, P);
        var sv = settlingVelocity(rhoL, rhoG, dpUm, mu), st;
        if (orient === 'H') {
            var hg = D * (1 - NLL), tS = hg / sv.Vt, tR = Vgas > 0 ? L / Vgas : Infinity;
            st = { droplet_um: dpUm, mu_cp: mu, Vt: sv.Vt, Cd: sv.Cd, t_settle: tS, t_res: tR, ok: tR >= tS, verified: false };
        } else st = { droplet_um: dpUm, mu_cp: mu, Vt: sv.Vt, Cd: sv.Cd, t_settle: null, t_res: null, ok: Vgas <= sv.Vt, verified: false };
        return {
            ok: true, orient: orient, Z: Z, zSource: zSource, P_psia: P, T_R: TR, base: { Pb_psia: Pb, Tb_R: Tb },
            rho_gas: rhoG, rho_liq: rhoL, rho_oil: rhoO, bsw: bsw, K: K, Kbase: Kb, mistCredit: mist ? MIST : 1,
            V_allow: Vallow, V_gas: Vgas, gasOK: gasOK, A_tot: Atot, A_gas: Agas, A_liq: Aliq, A_liq_frac: fr, Qg_acf: Qacf,
            Leff_factor: Leff, severity: lv, V_liq_ft3: Vliq, V_liq_bbl: Vbbl, retOil_min: retO, retWat_min: retW, retTargets: tgt,
            oilRetOK: oilOK, watRetOK: watOK, slug_ft3: slug, slug_min: slugMin, governing: gov, lengthCorr: lc, settling: st,
            slenderness: LD, slendernessRange: ldR, warnings: w, hhGas: hhGas, room: room, hhRoom: hhRoom
        };
    }

    G.WTS_separator = { version: 1, K_BASE: KBASE, MIST_CREDIT: MIST, OBSTRUCTION: OBST, LEFF: DR, RET_TARGETS: RET,
        capacity: capacity, settlingVelocity: settlingVelocity, segFrac: segFrac, headRoom: headRoom };
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis, S = G.WTS_separator;
    var r = S.capacity({ orient: 'H', ID_in: 36, Len_ft: 10, NLL: 0.5, P_psig: 500, T_F: 100, gasSG: 0.75, Qg_MMscfd: 5, Qo_BPD: 3000, Qw_BPD: 157.9, API: 35, foam: 'low', zManual: 0.9 });
    if (!(r.ok && Math.abs(r.A_liq_frac - 0.5) < 1e-12 && r.K === 0.30)) { try { console.error('[40-calc-separator] self-test failed'); } catch (e) {} }
})();
