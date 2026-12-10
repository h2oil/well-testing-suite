// prism-build/tests/_v5x-55-shapes.js — release 5.5 "Test programme time & cost, well hierarchy, calculation API, explain panel" — FROZEN contract fixture (docs/V5X-PLAN.md §3, section 5.5).
// Plain data only. Written at the 5.5 Wave 0, then frozen: a change goes through the lead (record + hash bump in v5-shapes.test.js).
// Field units inside. Every engineering value is our own arithmetic on the plan's rules (verified:false unless the plan says otherwise);
// expected:null = needs a document the repo does not have. Never edit an earlier _v5x-*-shapes.js file; add a new one.
// v5x-55-1 → v5x-55-2 (5.5 Wave 0, 2026-12-10; docs/V5X-PLAN.md §5.5-12 W0-C1 … W0-C4, each proven on the shipped 5.3 tree 42d1cb5): TC_ACT gains the
// period shape the shipped WTS_testlog.periods() gives and the done / open rule on it (W0-C1); HIER_STORE (W0-C2: parent and tree live in wts_wells,
// never in WTS_wells.meta); AUDIT_1.journalKey (W0-C3: R55-C1 resolved, one job-level journal); EXPLAIN_1.listeners (W0-C4: R55-C11 needs the job and PRiSM
// events too). Every number of v5x-55-1 was recomputed independently (v55-shapes X55-2) and holds; none changed.
'use strict';
module.exports = Object.freeze({
  VERSION: 'v5x-55-2',
  // FIX-TC-A: example rule-set durations + fixture-only rates (no money ships in the app, OD55-2)
  FIX_TC_A: {
    steps: [
      { id: 's1', kind: 'rigup',    dur: { lo: 10,   ml: 12, hi: 18 }, src: 'rule' },
      { id: 's2', kind: 'cleanup',  dur: { lo: 6,    ml: 8,  hi: 14 }, src: 'rule', perHour: 150 },
      { id: 's3', kind: 'flow',     dur: { lo: 18,   ml: 24, hi: 36 }, src: 'plan', fixed: 4000 },  // 24*15/20, 24, 24*30/20
      { id: 's4', kind: 'shutin',   dur: { lo: 28.8, ml: 36, hi: 54 }, src: 'plan' },               // 36*24/30, 36, 36*45/30
      { id: 's5', kind: 'sampling', dur: { lo: 2,    ml: 3,  hi: 5 },  src: 'rule', fixed: 8000 },
      { id: 's6', kind: 'rigdown',  dur: { lo: 8,    ml: 10, hi: 14 }, src: 'rule' } ],
    resources: [
      { id: 'r1', name: 'well-test package', rate_day: 18000, from: 's1', to: 's6', mob: 25000, demob: 15000 },
      { id: 'r2', name: 'crew', rate_day: 9600, from: 's1', to: 's6' },
      { id: 'r3', name: 'downhole gauge service', rate_day: 6000, from: 's3', to: 's4' },
      { id: 'r4', name: 'sampling service', rate_day: 3500, from: 's5', to: 's5' } ],
    sim: { n: 4000, seed: 1, corr: 'independent' }
  },
  TC_RATES_A: { c: [1150, 1300, 1400, 1400, 1295.8333333333333, 1150], F: 52000 },   // base 750 + 400 per h
  TC_ML_A: { time_h: 93, cost: 175587.5 },
  TC_MEAN_A: { time_h: 102.26666666666667, cost: 187892.78 },  // tol 0.01
  TC_SD_A: { time_h: 7.0571, cost: 9689.68 },                  // tol 1e-3 / 0.01; var_T = 49.8022
  TC_TRI_1: { lo: 10, ml: 12, hi: 18, u: 0.5, d: 13.101020514433644 },  // 18 - sqrt(24)
  // corr:'full' — two different paths
  TC_CORR_A_ANALYTIC: { P10: { time_h: 84.5189, cost: 164244.50 }, P50: { time_h: 100.5537, cost: 185615.44 },
                        P90: { time_h: 122.9119, cost: 215390.58 } },   // sum of tri() step quantiles + R-TC-COST
  TC_CORR_A_MC: { time_h: { P10: 84.3291, P50: 100.4743, P90: 122.3797 },
                  cost: { P10: 163991.35, P50: 185509.64, P90: 214681.84 }, meanCost: 187575.11 },  // estimate(A,{corr:'full'}), n 4000, seed 1, tol 0.01
  TC_S1: { u: [0.62707394, 0.00273572, 0.52744704, 0.98105097, 0.96837790, 0.28110350],
           d: [13.7691, 6.2092, 25.8970, 51.0682, 4.5644, 9.8366], time_h: 111.3446, cost: 200884.58 },  // tol 1e-4 / 0.01
  TC_N5_A: { opts: { allowSmallN: true }, costs: [200884.58, 205654.39, 171075.08, 176784.50, 180655.75], P10: 173358.85, P50: 180655.75, P90: 203746.47,
             times: [111.3446, 115.0481, 89.5544, 94.1581, 97.2735], tP10: 91.3959, tP50: 97.2735, tP90: 113.5667 },  // without allowSmallN -> n 100 + N_SMALL
  TC_PCT_5: { data: [1, 2, 3, 4, 5], P10: 1.4, P50: 3, P90: 4.6 },   // = PRiSM_percentile (05 _percentile)
  TC_MC_A: { time_h: { P10: 93.571, P50: 101.763, P90: 111.358 }, cost: { P10: 176043.17, P50: 187252.09, P90: 200456.60 }, meanCost: 187761.13 },  // tol 0.01
  // FIX-TC-B: A + downhole shut-in tool (s4 plan dur 24, objective 16/20/30 h; r5 5,000/day s3-s4, s3 fixed +6,000)
  TC_RATES_B: { c: [1150, 1300, 1608.3333333333333, 1608.3333333333333, 1295.8333333333333, 1150], F: 58000, s4: { lo: 19.2, ml: 24, hi: 36 } },
  TC_ML_B: { time_h: 81, cost: 174787.5 },
  TC_MEAN_B: { time_h: 89.06666666666666, cost: 186329.44 },
  TC_MC_B: { time_h: { P10: 81.668, P50: 88.778, P90: 96.657 }, cost: { P10: 175090.26, P50: 185817.65, P90: 197868.62 }, meanCost: 186218.32 },
  // pCheaper[i][j] = fraction of samples in which concept j is cheaper than concept i; diagonal null
  TC_CMP: { M: 6, rankFirst: 'B', dP50_B: -1434.44, pCheaper: [[null, 0.77675], [0.22325, null]], countCheaper: 3107,
            firstPair: { A: 200884.58, B: 195540.75, s4B: 34.0455 } },
  // FIX-TC-C = A without s5 and r4 (5 steps); compare([A, C]) draws M = 6 per sample, C's 5th step (s6) uses u_4, u_5 unused
  TC_CMP_UNEQ: { M: 6, warning: 'STEPS_DIFFER', C_F: 44000, C_c: [1150, 1300, 1400, 1400, 1150], C_ml: { time_h: 90, cost: 163700 },
                 C_meanCost: 175573.33, firstC: { s6: 13.12883, cost: 190755.88 },
                 C_MC: { time_h: { P10: 90.1341, P50: 98.5395, P90: 107.9520 }, cost: { P10: 163613.19, P50: 174921.75, P90: 188014.45 }, meanCost: 175442.76 },
                 A_unchanged: 'TC_MC_A', pCheaper: [[null, 1], [0, null]], rankFirst: 'C' },
  // Actuals: s1 typed 14 h; C1 cleanup 0-9, F1 flow 9-33 closed; B1 shut-in open from 33; asOf_h 45; mob only once from-step started
  TC_ACT: { elapsed_h: 12, toDate: 107200, eacML: 179187.5, eacMean: 185426.11,
            // W0-C1: the shipped WTS_testlog.periods(rows, opts) (= WTS_state.testlog.periods on the page) segments hourly readings into periods whose
            // t1 is the time of the period's LAST READING (never null, also for the last period), so "t1 set and t1 ≤ asOf_h" cannot mark a period
            // done or open. Rule R-TC-ACT (W0): period i is done when a later period j = i+1 exists with t0_j ≤ asOf_h, and d = t0_j − t0_i; the
            // period with t0 ≤ asOf_h that is not done is open, e = asOf_h − t0; t0 > asOf_h → future; t1 is never used as an end. asOf_h defaults to
            // the last reading's t. A typed actual_h still wins. Readings 0…45 h hourly, open at 9, close at 33, rows 0-8 tagged period C1 (cleanup):
            asOf_h: 45, s1Typed_h: 14, links: { s2: 'C1', s3: 'F1', s4: 'B1' },
            periods: [{ id: 'C1', kind: 'cleanup', t0: 0, t1: 8 }, { id: 'F1', kind: 'flow', t0: 9, t1: 32 }, { id: 'B1', kind: 'shutin', t0: 33, t1: 45 }],
            periodsExplicit: [{ id: 'C1', kind: 'cleanup', t0: 0, t1: 9 }, { id: 'F1', kind: 'flow', t0: 9, t1: 33 }, { id: 'B1', kind: 'shutin', t0: 33, t1: null }],
            states: { s1: { state: 'done', actual_h: 14 }, s2: { state: 'done', actual_h: 9 }, s3: { state: 'done', actual_h: 24 }, s4: { state: 'open', elapsed_h: 12 },
                      s5: { state: 'future' }, s6: { state: 'future' } } },   // both period lists give these states
  TC_ACT_MOB: { r4mob: 2000, toDate: 107200, eacML: 181187.5 },   // r4 (s5) not started -> its mob not in cost to date
  TC_PLAN_1: { governing: ['radial', 'rinv'], s3: { lo: 18, ml: 24, hi: 36 }, s4: { lo: 28.8, ml: 36, hi: 54 },
               noObjective10h: { lo: 9, ml: 10, hi: 13 }, sameKindPeriod2_12h: { lo: 9, ml: 12, hi: 18 } },
  // Calculation API (tol at case level)
  API_GRAD_1: { engine: 'gradient', input: { dir: 's2b', p: 0, tvd: 10000, gasLen: 0, mixLen: 0, hl: 100, rho: 8.6, sg: 0.65, t: 150, z: 0.9 },
                pBot: 4472 },                                    // 0.052 * 8.6 * 10000, tol 1e-9
  API_UNIT_1: { p_kPa: 1000, p_psig: 145.0376807894691, pBot: 4617.037680789469 },  // 1000 / 6.89476, tol 1e-6
  API_BAD_UNIT: { p: { value: 10, unit: 'atm' }, code: 'BAD_UNIT' },
  API_GAS_BASIS: { engine: 'flareghg', qg: { value: 1, unit: 'Mm3/d' }, code: 'GAS_BASIS_UNIT',
                   categoriesFrom: 'WTS_units.gasBasis.CATEGORIES + CATEGORIES[cat].gasStd at call time' },
  API_OBJ_1: { engine: 'flareghg', flatC1: 'BAD_FIELD', badSub: { path: 'y.c1', code: 'BAD_FIELD' }, example: 'deep-equal direct call' },
  API_EXPECT_1: { expect: { pBot: 4472.5 }, tol: 0.1, pass: false, fail: { path: 'pBot', want: 4472.5, got: 4472, tol: 0.1 } },
  API_PARSE_CODES: ['BAD_JSON', 'BAD_FORMAT', 'BAD_VERSION', 'TOO_BIG', 'TOO_MANY', 'BAD_ID', 'DUP_ID', 'BAD_TOL'],
  API_HASH_SF: 6,   // canon(x,'inputs'): SF_INPUTS = 6 (53 l. 96), *_ms keys to the second
  // Hierarchy (monotonic node ids)
  HIER_1: { tree: { fields: [{ id: 'f1', name: 'Alpha', pads: [{ id: 'p1', name: 'Pad 1', wells: ['w1', 'w2'] }], wells: [] }], pads: [], unassigned: ['w3'], empty: false },
            siblings_w1: ['w2'], removeNode_p1: { moved: 2, parentAfter: 'f1' }, nextPadAfterRemove: 'p2', treeNextP: 3,
            h6OldBuildAfterSwitch: { wellsKept: 3, treeKept: false } },
  // W0-C2 (R55-C2 failed on the 5.3 tree): WTS_wells.meta(id, patch) writes the job key wts_wells_meta, and _readReg / _writeReg / module wells
  // read / write rebuild each entry as {id, name, created, modified} (a switch drops parent and tree). So `parent` and `tree` are kept by those
  // four functions themselves (lane 5.5/L2) and are never written through meta(); H1 / H6 as frozen (an older build drops them on its next write).
  HIER_STORE: { parent: 'wts_wells.wells[i].parent', tree: 'wts_wells.tree', meta: 'not used for the hierarchy (wts_wells_meta is the 5.0 tz table)',
                keptBy: ['_readReg', '_writeReg', 'module wells read', 'module wells write'] },
  // Audit
  AUDIT_1: { events: ['create w2', 'rename w2', 'addNode f1', 'move w2'], kinds: ['well', 'well', 'well', 'well'], seq: [1, 2, 3, 4],
             entry4Names: "field 'Alpha' (f1)",
             journalKey: 'wts_audit_journal',   // W0-C3 (R55-C1): the 5.0 key is in 29-multiwell JOB_KEYS (job-level), so opts.journal 'job' and 'project'
                                                // both write it — one journal; 'wts_audit_project' would be a well key on the 5.3 tree and is never created
             tamper: { edit: 3, brokenAt: 3 }, fold: { appended: 520, kept: 500, foldSummaries: 1, lastFoldedSeq: 20 }, switchEntries: 0 },
  // Explain
  EXPLAIN_1: { unitsHas: false, unitsHasWithSnapshot: false,
               // W0-C4 (R55-C11): syncHeader at the H3 point sees results computed on render / restore. Later results arrive with document
               // 'wts:autosaved' (host Calculate buttons and edits, the Build-up result flush — measured), document 'wts:job-done' (5.1 C51-6: Well
               // Performance jobs, Well Dynamics runs, DFIT analyse, Build-up analyse), window 'prism:fit-updated' (a PRiSM Analyse autosaves nothing;
               // measured: the fit event only, on window) and window 'prism:dfit-updated' (DFIT picks / overrides). 49-calc-explain.js adds these four
               // listeners, each calling syncHeader(current page), and no other.
               listeners: [['document', 'wts:autosaved'], ['document', 'wts:job-done'], ['window', 'prism:fit-updated'], ['window', 'prism:dfit-updated']],
               buildupWithheldText: 'This answer failed its evidence check; the numbers are withheld.' }
});
