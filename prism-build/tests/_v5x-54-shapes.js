// prism-build/tests/_v5x-54-shapes.js — release 5.4 "Well path planning view" — FROZEN contract fixture (docs/V5X-PLAN.md §3, section 5.4).
// Plain data only. Written at the 5.4 Wave 0, then frozen: a change goes through the lead (record + hash bump in v5-shapes.test.js).
// Field units inside. Every engineering value is our own arithmetic on the plan's rules (verified:false unless the plan says otherwise);
// expected:null = needs a document the repo does not have. Never edit an earlier _v5x-*-shapes.js file; add a new one.
// Tolerances: closed form ±0.001 ft / ±0.0001 deg; round trip through WTS_wellbore.surveyMC ±0.01 ft (inputs at full precision).
// R = 18000 / (PI * BUR) ft. All values checked with one node run against the real surveyMC of 48-calc-wellbore.js.
'use strict';
module.exports = Object.freeze({
  VERSION: 'v5x-54-1',
  TOL: { closed: 0.001, deg: 0.0001, roundTrip: 0.01 },
  PL_F1_buildHold: {               // hold to KOP, then toTarget (vertical start): a = 7000, b = 3000
    input: { kopMd: 2000, bur: 3, target: { id: 'T1', n_ft: 2121.320, e_ft: 2121.320, tvd_ft: 9000, r_ft: 50 } },
    R: 1909.859,                   // 18000 / (3 PI)
    L2: 46540844,                  // (3000 - R)^2 + 7000^2 - R^2 = 46,540,844.10
    L: 6822.085,
    gammaDeg: 8.8518,              // atan2(b - R, a)
    thetaDeg: 24.4915,             // gamma + atan2(R, L) = 8.8518 + 15.6397
    eob: { md: 2816.385, tvd: 2791.749, disp: 171.844, n: 121.512, e: 121.512 },
    td: { md: 9638.470, tvd: 9000.000, disp: 3000.000 },
    keyRows: [[0, 0, 45], [2000, 0, 45], [2816.385, 24.4915, 45], [9638.470, 24.4915, 45]],
    roundedRowsResult: { eobTvd: 2791.750, tdTvd: 9000.002, nE: 2121.317, dep: 2999.996, dls: 3.0000 },
    dlsMax25: { code: 'DLS_OVER', md0: 2000, md1: 2816.385, value: 3, limit: 2.5 }
  },
  PL_F2_mcPair: {                  // deltas only (surveyMC prepends a surface tie-in)
    s1: [3000, 10, 45], s2: [3100, 14, 50],
    cosBeta: 0.997404192, doglegDeg: 4.12922, dls: 4.12922, RF: 1.0004330,
    dTvd: 97.7975, dN: 13.9206, dE: 15.4122
  },
  PL_F3_sWell: {                   // KOP 1500, BUR 2.5, drop 2.0, TVD 8000, disp 2500, azi 120, incEnd 0
    R1: 2291.831, R2: 2864.789, v: [-2656.620, 6500.000], v2: 49307631, vAbs: 7021.939,   // |v|^2 = 49,307,630.65
    L: 4766.225, gammaDeg: -22.2304, thetaDeg: 25.0227,
    eob: { md: 2500.907, tvd: 2469.391, disp: 215.110 },
    sod: { md: 7267.131, tvd: 6788.261, disp: 2231.112 },
    td: { md: 8518.265, tvd: 8000.000, disp: 2500.000 }, dls: [2.5, 0, 2.0]
  },
  PL_F4_curveToTarget3D: {         // start inc 30, azi 45 at origin; target (N 800, E 1500, TVD 2000); DLS 4
    t0: [0.353553, 0.353553, 0.866025], a: 2545.224, b: 641.745, n: [-0.155626, 0.935149, -0.318239],
    R: 1432.394, L: 2247.562, gammaDeg: -17.2569, thetaDeg: 15.2529, curveLen: 381.322, toolfaceDeg: 50.470,
    eoc: { inc: 41.2537, azi: 62.9222, n: 125.378, e: 180.416, tvd: 310.290 },
    hit: { n: 800.000, e: 1500.000, tvd: 2000.000 }
  },
  PL_F5_insideTurn: { kopMd: 2000, a: 300, b: 500, bur: 3, code: 'TARGET_INSIDE_TURN', Rmax: 340.000, dlsMin: 16.852 },
  PL_F6_tieInDeviated: {           // rule T1: survey [[0,0,90],[1000,0,90],[2000,30,90]], tie at 2000, plan = hold 1000 ft
    survey: [[0, 0, 90], [1000, 0, 90], [2000, 30, 90]], tie: { fromSurveyMd: 2000 }, legs: [{ type: 'hold', len: 1000 }],
    tieStation: { md: 2000, tvd: 1954.930, n: 0, e: 255.873 },     // 1000 + R sin30, R(1 - cos30), R = 1909.859
    end: { md: 3000, tvd: 2820.955, n: 0, e: 755.873 },            // + 1000 cos30 = 866.025, + 500
    dls: [0, 3.0000, 0],
    naiveWrong: { tvd: 2775.885, e: 1011.745 }                     // plan rows alone, re-tied vertical at surface: must differ
  },
  PL_U1_horizontalHold: {          // rows [[0,90,0],[1000,90,0]]; dm 0.2 deg, dA 0.5 deg, eps 0.001, sigSurf 0, k 2 (user inputs, not paper values)
    sigma: { n: 1.0000, e: 9.3989, v: 3.4907 }, horizSemiE_2sig: 18.7978, provisional: true
  },
  PL_SF: {                         // two vertical wells, slots 100 ft apart east, same datum; dm 0.2, eps 0.001, sigSurf 0, k 2
    at5000: { r: 34.9066, cc: 100, sf: 1.4324, verdict: 'warn' },
    at3000: { r: 20.9440, cc: 100, sf: 2.3873, verdict: 'none' },
    SF3_verticalNoSurveyNoUnc: { offsetKind: 'vertical', uncFrom: 'ref', warning: 'UNC_FROM_REF', at5000: 1.4324, at3000: 2.3873 },
    sfWarn: 1.5, sfFail: 1.0       // ASSUMED bands (owner P-O8)
  },
  PL_B1_bending: {                 // sigma_b = E (OD/2) kappa, E 30e6 psi, kappa = DLS PI / (180 * 1200) per in
    k: 218.166, casing7in_dls3: 4581.49, tubing2875_dls10: 6272.28, provisional: true
  },
  DATUM_V1: { msl: { Zd: 0 }, rkbNoElev: 'NO_DATUM', mslWithElev: 'DATUM_MISMATCH', changed: 'DATUM_CHANGED' },
  METHODS_D17: { planGeometry: 'pinned', posUncertainty: 'pending', separationFactor: 'pending' },
  BENDING: 'no own D17 row: bendingAt delegates to WTS_wp_integrity.bendingStress (5.2 integrity.bending, on from the survey DLS, O52-7); 5.4 edits no 5.2 file (XR-2)',
  AUDIT: "plan adopt / undo append kind 'well' (added by 5.5) to the job journal (XR-11)",
  METHODS_QUEUE: [{ key: 'wp.dlsLimits', module: 'wellperf', status: 'assumption', kind: 'assumption', isDefault: true }],
  REGISTER_RULE: 'status(planGeometry) === status(minCurvature) under R-M1',
  UNC_REFERENCE: 'reference pending (owner item)',   // intended: Wolff and de Wardt, Borehole Position Uncertainty - Analysis of Measuring Methods and Derivation of Systematic Error Model, 1981
  DFIT_SURVEY_CAP: 2000,
  expected_null: ['published error-model coefficient tables', 'industry separation-factor rules']
});
