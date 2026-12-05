// prism-build/tests/_v5x-52-shapes.js — release 5.2 "Test string and well integrity" — FROZEN contract fixture (docs/V5X-PLAN.md §3, section 5.2).
// Plain data only. Written at the 5.2 Wave 0, then frozen: a change goes through the lead (record + hash bump in v5-shapes.test.js).
// Field units inside. Every engineering value is our own arithmetic on the plan's rules (verified:false unless the plan says otherwise);
// expected:null = needs a document the repo does not have. Never edit an earlier _v5x-*-shapes.js file; add a new one.
// Sign rules (frozen): axial force F > 0 = TENSION; length change dL > 0 = ELONGATION; restraint force of an effect
// F_i = −E·A_s·dL_i / L; packer force F_pk > 0 = the packer pulls the tubing down, < 0 = set-down (compression).
// Fictitious force F_f = A_p·(p_i − p_o) from the ACTUAL pressures at the packer. Axial = pressure-area (true) force of the as-landed
// string: F(z) = w_air·(L_shoe − z) − p_ext,shoe·A_s; the buoyancy factor is information only.
// Fluid convention: gradient [psi/ft] = 0.052·ppg; fluid weight per in³ = gradient / 12. Pressures psig unless named psia;
// ΔP = p_i − p_o. Steel E 30e6 psi, ν 0.30, β 6.9e-6 1/°F. tol ABSOLUTE in the unit of each value.
// expected:null = needs a document the repo does not have (O52-2 / O52-5).
'use strict';
const VERSION = 'v5x-52-2';
const PIPES = {
  cas7_26_L80: { key: 'casing-7-26', od_in: 7, id_in: 6.276, wall_in: 0.362, Yp_psi: 80000 },
  tub35_93_L80: { key: 'tubing-3.5-9.3', od_in: 3.5, id_in: 2.992, wall_in: 0.254, Yp_psi: 80000 }
};
// Full fixture well — every lane builds this one (vertical; shoe 10,300 ft, packer 10,000 ft)
const FIXTURE_MODEL = {
  well: { survey: [{ md: 0, inc: 0, azi: 0 }, { md: 10300, inc: 0, azi: 0 }],
          strings: [{ kind: 'tubing', tubKey: null, id: 2.992, od: 3.5, wall: 0.254, rough: 0.0006, topMd: 0, botMd: 10000 },
                    { kind: 'casing', tubKey: null, id: 6.276, od: 7, wall: 0.362, rough: 0.0006, topMd: 0, botMd: 10300 }],
          perfs: [{ topMd: 10100, botMd: 10200 }],
          heat: { mode: 'relax', U_to: 2, tProd_d: 30, ke: 1.4, alpha: 0.04, Ubasis: 'to', dwb_in: 8.5 } },
  res: { pr: 5000 /* psig, taken at the packer datum 10,000 ft TVD for the hand numbers */ },
  integrity: { v52: 1, df: { burst: 1.10, collapse: 1.00, tension: 1.30, triaxial: 1.25 },
    ratings: [{ str: 0, grade: 'L80', Yp_psi: 80000, burst_psi: null, collapse_psi: 10000, source: 'user' },   // tubing collapse: USER example input
              { str: 1, grade: 'L80', Yp_psi: 80000, burst_psi: null, collapse_psi: null, source: 'barlow' }],
    fluids: { packer_ppg: 8.6, mudBehind_ppg: 9.0, backup: 'fluid', backup_psift: 0.465, gas_psift: 0.10, oil_psift: 0.35 },
    packer: { md: 10000, bore_in: 4.00, type: 'free', slackoff_lbf: 0, margin_ft: 2 },
    loads: { use: ['tleak', 'test', 'gts', 'inj', 'shut', 'evac', 'tubEvac'], pTest_psig: 3000, pInj_psig: 5000, sithp_psig: 4000 /* override → sithpSource 'user' */ } }
};
const CASES = [
  // ── I1 ratings ──
  { id: 'R52-BARLOW-C', pipe: 'cas7_26_L80', expected: { burst_psi: 7240.0 }, tol: 0.05, note: '0.875·2·80,000·0.362 / 7' },
  { id: 'R52-BARLOW-T', pipe: 'tub35_93_L80', expected: { burst_psi: 10160.0 }, tol: 0.05, note: '0.875·2·80,000·0.254 / 3.5' },
  { id: 'R52-AXIAL-C', pipe: 'cas7_26_L80', expected: { As_in2: 7.54911, bodyYield_lbf: 603928.7 }, tol: { As_in2: 1e-4, bodyYield_lbf: 1 }, note: 'π/4·9.611824' },
  { id: 'R52-LAME-FIELD', pipe: 'cas7_26_L80', expected: { Dt: 19.33702, lameYield_psi: 7846.39, displayed: false }, tol: { Dt: 1e-5, lameYield_psi: 0.05 },
    note: 'yield-regime formula 2·Yp·(D/t − 1)/(D/t)²; ENGINE FIELD ONLY — overestimates collapse outside the yield regime; never in the ratings table or a report' },
  { id: 'R52-COLLAPSE-NULL', pipe: 'cas7_26_L80', input: { collapse_psi: null }, expected: { collapse_psi: null, evacSf: null, verdict: 'needsRating' },
    note: 'no catalogue collapse rating until the standard is provided (O52-2): collapse checks return sf null and "⚠ collapse rating needed"' },
  { id: 'R52-ELLIPSE', input: { sigmaA_psi: 30653.99, Yp_psi: 80000 }, expected: { YpA_psi: 60139.89 }, tol: 0.05,
    note: 'r = 0.383175; (√(1 − 0.75r²) − r/2)·80,000; information curve only' },
  // ── I1 load cases on FIXTURE_MODEL ──
  { id: 'L52-TLEAK', string: 'casing', expected: { pi: [4000, 8472], po: [0, 4650], dp: [4000, 3822], maxDp: 4000, sf: 1.81, sithpSource: 'user' }, tol: 0.01,
    note: 'p_i = 4,000 + 0.4472·z; p_o = 0.465·z (z ≤ 10,000); SF = 7,240/4,000' },
  { id: 'L52-TEST', string: 'casing', expected: { dp: [3000, 2822], sf: 2.41333 }, tol: 0.01, note: '3,000 + 4,472 − 4,650' },
  { id: 'L52-GTS', string: 'tubing', expected: { pi: [4000, 5000], po: [0, 4472], dp: [4000, 528], sf: 2.54 }, tol: 0.01, note: '10,160/4,000' },
  { id: 'L52-INJ', string: 'tubing+casingBelowPacker', expected: { tubDp: 5000, tubSf: 2.032, casBelowDp: [4822, 4816.66], casBelowGovMd: 10000, casBelowSf: 1.50145 }, tol: 0.01,
    note: 'below the packer 10,000–10,300 ft: p_i 9,472 + 0.4472·(z − 10,000), p_o 0.465·z → 4,822 / 4,816.66; 7,240/4,822' },
  { id: 'L52-SHUT', string: 'tubing', input: { fluidGrad: 0.35, sithp_psig: null, pr: 5000 }, expected: { pi: [1500, 5000], dp: [1500, 528], sithpSource: 'prColumn' }, tol: 0.01,
    note: 'SITHP = 5,000 − 0.35·10,000 (override cleared, no solve → pr-column source)' },
  { id: 'L52-EVAC', string: 'casing', input: { collapse_psi_user: 5000 }, expected: { pc: 4820.4, govMd: 10300, sf: 1.03726 }, tol: 1e-4,
    note: 'full evacuation; load 0.468·10,300 at the shoe; 5,000 is a USER example input, not a catalogue value' },
  { id: 'L52-AXIAL', string: 'casing', expected: { Ftop_lbf: 231410.28, sigmaAtop_psi: 30653.99, sfAxial: 2.60977, Fpk_lbf: -28589.72, sigmaApk_psi: -3787.17,
      BF: 0.86260, FeffTop_lbf: 231003.1 }, tol: { Ftop_lbf: 0.5, sigmaAtop_psi: 0.05, sfAxial: 1e-4, Fpk_lbf: 0.5, sigmaApk_psi: 0.05, BF: 1e-5, FeffTop_lbf: 0.5 },
    note: 'pressure-area: 26·10,300 − 0.468·10,300·7.54911 = 267,800 − 36,389.72; at 10,000: 26·300 − 36,389.72; BF 1 − 9/65.5 and 267,800·BF = effective tension (information)' },
  { id: 'L52-VME-TOP', string: 'casing', input: { sigmaA: 30653.99, pi: 4000, po: 0 }, expected: { sr: -4000, st: 36783.10, vme: 38090.20, sf: 2.10028 }, tol: 0.05,
    note: 'Lamé at r_i; VME = √(½[(σa−σθ)² + (σθ−σr)² + (σr−σa)²]); SF = Yp/VME' },
  { id: 'L52-VME-PACKER', string: 'casing', input: { sigmaA: -3787.17, pi: 8472, po: 4650 }, expected: { st: 30496.25, vme: 36849.87, vmeShifted: 36849.87, sf: 2.17097 }, tol: 0.05,
    note: 'z = 10,000 ft; VME(σa, p_i, p_o) = VME(σa + p_o, p_i − p_o, 0) = VME(862.83, 3,822, 0)' },
  // ── 5.0 L5 MAASP formula on annulus A ──
  { id: 'M52-MAASP-A', input: { G_ann: 0.4472, burstOuter: 7240, DFb: 1.10, G_backOuter: 0.465, collapseInner_user: 10000, DFc: 1.0, G_backInner: 0.10, tvdPk: 10000, wellhead: 10000 },
    expected: { burstSurface: 6581.82, burstPacker: 6759.82, collapsePacker: 6528.0, wellhead: 10000, governing: 'collapse', maasp: 6528.0 }, tol: 0.01,
    note: 'min_i(rating_i/DF_i − (G_ann − G_back,i)·TVD_i)' },
  // ── I2 test-string forces: 3-1/2" 9.3 in 7" 26, seal bore 4.00 in, packer 10,000 ft vertical, 8.6 ppg both sides ──
  { id: 'T52-AREAS', expected: { Ao: 9.62113, Ai: 7.03093, Ap: 12.56637, As: 2.59019, I_in4: 3.43234, rc_in: 1.388, w_lbin: 0.67847 }, tol: 1e-5,
    note: 'w = 0.775 + 0.4472/12·7.03093 − 0.4472/12·9.62113 (fluid weight = gradient/12)' },
  { id: 'T52-STEP1', what: 'tubing +5,000 psi at surface, annulus unchanged, ΔT̄ −30 °F; set state balanced',
    expected: { dL1: -42.7415, dL3: -32.5733, dL4: -24.84, Ff: 62831.85, nFt: 7717.32, dL2: -13.6083, dLfree: -113.7632,
                F1: 27677.18, F3: 21092.80, F4: 16085.10, FpkAnchored: 64855.08, dL2Anchored: 0 },
    tol: { dL1: 1e-3, dL3: 1e-3, dL4: 1e-3, dL2: 1e-3, dLfree: 1e-3, nFt: 0.05, Ff: 0.05, F1: 0.05, F3: 0.05, F4: 0.05, FpkAnchored: 0.5, dL2Anchored: 0 },
    note: 'Lubinski 1962 / Hammerlindl 1977; anchored F_pk solves dL1+dL3+dL4 + L·F_pk/(E A_s) + dL2(F_f − F_pk) = 0' },
  { id: 'T52-STEP1-BOTTOM', expected: { pi: 9472, po: 4472, FbFree: -39260.52, FbAnchored: 25594.56, sigmaA: 9881.33, st: 27672.44, sr: -9472, vme: 32177.51, sf: 2.48621, FpackerToCasing: 156700.23 }, tol: 0.05,
    note: 'F_b = −p_i(A_p − A_i) + p_o(A_p − A_o) + F_pk; packer-to-casing = F_pk + 5,000·18.36903' },
  { id: 'T52-HEAT-FREE', what: 'ΔT̄ +60 °F, no pressure change, free packer', expected: { dL4: 49.68, Ff: 0, dL2: 0, dLfree: 49.68 }, tol: 1e-3,
    note: '6.9e-6·120,000·60; balanced pressures → no buckling' },
  { id: 'T52-HEAT-LANDED', what: 'ΔT̄ +60 °F, no pressure change, landed packer, no slack-off',
    expected: { dL4: 49.68, FpkLanded: -30142.20, dL2: -3.1318, nFt: 3702.22, F4restraint: -32170.20 }, tol: { dL4: 1e-3, FpkLanded: 0.5, dL2: 1e-3, nFt: 0.05, F4restraint: 0.05 },
    note: '49.68 + L·F_pk/(E A_s) + dL2(0 − F_pk) = 0' },
  { id: 'T52-SPACEOUT', input: { steps: ['step1', 'heat+60'], marginFt: 2 },
    expected: { free: { upMax_in: 113.7632, downMax_in: 49.68, travel_in: 163.4432, need_ft: 15.6203, governingSteps: ['step1', 'heat+60'] },
                landedSo20k: { dLsoHooke: -30.8857, dLsoBuck: -1.3788, upMax_in: 81.4986, downMax_in: 0, need_ft: 8.7916, FpkHeat: -47934.31 },
                freeWithSlackoff: { error: 'SLACKOFF_NEEDS_LOCATOR' } },
    tol: { in: 1e-3, ft: 1e-4, lbf: 0.5 },
    note: 'seal travel = envelope over all steps relative to the set state; (113.7632 + 49.68)/12 + 2; landed (locator): step 1 relative to the slacked state = −100.1548 + [dL2(62,831.85) − dL2(20,000)] + 30.8857 = −81.4986, no downward travel; margin 2 ft ASSUMED' },
  { id: 'T52-BUCKLE-CRIT', input: { incDeg: 30 }, expected: { Fsin: 10033.26, Fhel: 14189.17 }, tol: 0.05,
    note: 'sinusoidal 2√(E I w sinθ / r_c) (Dawson-Paslay 1984); helical ×√2 (Chen-Lin-Cheatham 1990) — provisional' },
  { id: 'T52-BEND', input: { od_in: 7, dls: 3 }, expected: { sigmaB: 4581.49, k: 218.166 }, tol: { sigmaB: 0.05, k: 1e-3 }, note: 'E·(OD/2)·DLS·π/180/1200' },
  // ── I4 annulus temperature, one depth (heat inputs from FIXTURE_MODEL.well.heat) ──
  { id: 'A52-NET', input: { Tf: 250, Tei: 200, k_steel: 26, k_ann: 0.36, k_cem: 0.5, ke: 1.4, alpha: 0.04, t_hr: 720, dwb_in: 8.5 },
    expected: { tD: 229.6028, fTD: 3.13264, R: [0.00096, 0.25817, 0.00067, 0.06180, 0.35613], Rtot: 0.67773, q_Btu_hr_ft: 73.776, T: [250, 249.929, 230.882, 230.833, 226.274, 200], TannA: 240.406, Uto: 3.3935, UtoMetric_W_m2K: 19.269 },
    tol: { tD: 1e-3, fTD: 1e-4, R: 1e-5, Rtot: 1e-4, q_Btu_hr_ft: 1e-2, T: 1e-2, TannA: 1e-2, Uto: 1e-3, UtoMetric_W_m2K: 1e-2 },
    note: 'annulus conduction only (ASSUMPTION); T_A = mean of the wall temperatures (ASSUMPTION); U via category heatTransferCoef (×5.678263), never heatTransfer' },
  // ── I3 APB, annulus A, V 200 bbl, ΔT̄ +100 °F, props:'constant' α 2.5e-4 1/°F, c_f 3.125e-6 1/psi ──
  { id: 'P52-RIGID', expected: { dp: 8000 }, tol: 0.01, note: 'α ΔT / c_f' },
  { id: 'P52-BALLOON', expected: { cAnn: 1.0460942e-6, dp: 5993.63 }, tol: { cAnn: 1e-12, dp: 0.01 },
    note: 'c_ann = [D_ci³/t_c + D_to³/t_t]/(E·(D_ci² − D_to²)) = (682.8735 + 168.7992)/(30e6·27.138176)' },
  { id: 'P52-CHAIN', steps: [{ kind: 'heat', dT: 100 }, { kind: 'bleed', to_psig: 1000 }, { kind: 'heat', dT: -100 }],
    expected: { p: [5993.63, 1000, 0], bleed_bbl: 4.16578, unfloored3: -4993.63, vacuum: true, topUp_bbl: 4.16578, vacuumLabel: 'assumption' }, tol: 1e-4,
    note: 'floor at 0 psig is an ASSUMPTION (register integrity.apb.vacuum); void = top-up' },
  { id: 'P52-GASCAP', input: { Vl: 190, Vg: 10, p0_psia: 14.7, T0_F: 100, T1_F: 200 }, expected: { dVl: 4.75, pIdeal_psia: 33.003, pFull_psia: 32.911 }, tol: 1e-3,
    note: '14.7·(10/5.25)·(659.67/559.67), z = 1; with c_f and ballooning by bisection' },
  { id: 'P52-WPROPS', input: { p_psia: 5000, T_F: 150 }, expected: { alphaW: 2.7782e-4, cW: 3.1950e-6, extrapolated: false }, tol: { alphaW: 1e-8, cW: 1e-10 },
    note: 'central differences on 48-calc-wellbore _BwLocal; at the range edge (≤ 5,000 psia) → no warning' },
  { id: 'P52-EXTRAP', input: [{ p_psia: 5001, T_F: 150 }, { p_psia: 3000, T_F: 261 }], expected: { warning: 'PROPS_EXTRAPOLATED' },
    note: 'range T ≤ 260 °F, p ≤ 5,000 psia (owner to confirm, O52-6)' },
  { id: 'P52-MAASP-CHECK', expected: { rigid: 'fail', ballooned: 'ok', margin_psi: 534.37 }, tol: 0.01, note: 'M52-MAASP-A 6,528.0 vs 8,000 and 5,993.63' },
];
module.exports = { VERSION, PIPES, FIXTURE_MODEL, CASES,
  API: {
    'WTS_wp_integrity.ratings(pipe, opts)': '5.2/L1', 'WTS_wp_integrity.sithp(model, opts)': '5.2/L1', 'WTS_wp_integrity.bendingStress(od_in, dls)': '5.2/L1 (218.166·OD·DLS, T52-BEND; also used by 5.4 WTS_wp_plan.bendingAt, XR-2)', 'WTS_wp_integrity.loads(model, opts)': '5.2/L1',
    'WTS_wp_integrity.triaxial(pipe, pts, df)': '5.2/L1', 'WTS_wp_integrity.validateRec(rec)': '5.2/L1 (called by the 5.0 WTS_wp_model.validate, A52-1)',
    'WTS_wp_integrity.stringForces(model, steps, opts)': '5.2/L2', 'WTS_wp_integrity.annulusTemps(model, step, opts)': '5.2/L2',
    'WTS_wp_integrity.apb(model, chain, opts)': '5.2/L3',
    'WTS_integrity_ext[name] = {tabHtml(n), render(ctx), act(a, btn), change(el), notes(), csv(), reset()}': 'page extension hooks'
  },
  STORAGE: { page: 'wts_page_integrity (ig_* scalars)', model: "wts_wellperf_model.integrity (5.0 key, in TABLE_KEYS per A52-1) + additive sub-keys v52, df, ratings, fluids, packer, loads, steps, apb, annT; ≤ 24 kB" },
  UNITS: { k: 'thermalConductivity', U: 'heatTransferCoef', gradient: 'pressureGradient', never: 'heatTransfer' },
  EVENTS: { changed: "document 'wts:integrity-changed' {keys}" },
  ROUTE: { key: 'integrity', group: 'Well Test & Flowlines', hub: "tubulars {title:'Casing & Integrity', members:['casing','integrity']}", visibleRows: ['wts','testlog','bottomsup','hub:tubulars','flowline','lineheat','pipesz'], ids: 'ig_*' } };
