// Release 5.0 — lane L5 (methods register, verification sprint, well integrity) — FROZEN contract fixture (docs/V5-PLAN.md §3.5, §4.5).
// tol: ABSOLUTE, in the unit of each expected value (a number applies to every numeric field; an object gives per-field values); codes / lists
// use tol 0. Thresholds marked "target" are set from the lane's own measurement and recorded in docs/V5-PLAN.md §10 before they are frozen.
'use strict';

const VERSION = 'v5-l5-2';   // v5-l5-2 (Wave 0, plan §10.0): amendment A52-1 (integrity key in WTS_wp_model), hydrate files named, validateRec

// Methods register. Any file may queue entries at load; the collector drains the queue when the register is read (never at load),
// so Round 10 files (which load after 49-calc-methods.js) and late registrations are included.
//   var G = typeof window !== 'undefined' ? window : globalThis;
//   G.WTS_methods = G.WTS_methods || { queue: [] };
//   (G.WTS_methods.register || function (e) { G.WTS_methods.queue.push(e); })({ key: 'wp.vlp.hb', … });
const ENTRY_FIELDS = {
  key: "'<module>.<area>.<method>' lower case, dots, ≤ 64 chars, unique", module: 'route or engine name (wellperf, welldyn, prism, dfit, buildup, hydrate, uncert, …)',
  title: 'plain text ≤ 80', status: "'verified' | 'provisional' | 'assumption'", kind: "'method' | 'assumption' (O4: label split only when approved; 5.0 default shows one label + this column)",
  source: 'publication citation only: author(s), title, year, example (no web address, no site name)', test: "'<file>.test.js <id>' that pins it, or null",
  usedBy: '[route]', isDefault: 'boolean', from: "'register' | 'wellperf-gate' | 'welldyn-gate' | 'pvt-corrInfo' | 'dfit-cal' (collected tables are read, never restated)"
};
const COLLECT_RULES = [
  'R-M1 the register collects the D17 tables of wellperf-validate / welldyn-validate (method tables exported by the engines), PRiSM_pvt_corrInfo and PRiSM_dfit_cal at read time; it never copies them into source',
  'R-M2 every verified:false key in those tables appears in WTS_methods.list() (completeness test)',
  'R-M3 status verified needs test != null; a default (isDefault) never has status provisional where an alternative with status verified exists (D17 test)',
  'R-M4 duplicate keys: first registration wins, a warning is listed'
];
const METHOD_CASES = [
  { id: 'L5-REG-1', what: 'queue before the collector, drain on list()', input: [{ key: 'demo.a', module: 'demo', title: 'A', status: 'provisional', kind: 'method', source: 'Author A (1999)', test: null }],
    expected: { listed: ['demo.a'], warnings: [] }, tol: 0 },
  { id: 'L5-REG-2', what: 'duplicate key', input: [{ key: 'demo.a', status: 'verified', test: 'x.test.js X1' }, { key: 'demo.a', status: 'provisional' }], expected: { status: 'verified', warnings: ['DUP demo.a'] }, tol: 0 },
  { id: 'L5-REG-3', what: 'verified without a test is refused', input: [{ key: 'demo.b', status: 'verified', test: null }], expected: { status: 'provisional', warnings: ['NO_TEST demo.b'] }, tol: 0 },
];

// Well integrity (49-calc-wp-integrity.js, card on wellperf step ① through WTS_wellperf_ext.integrity). Screening only; provisional.
// Limit at surface for annulus X: min over limits L_i of (rating_i / DF_i − (G_ann − G_back,i)·TVD_i), with the shoe limit
// (FG − G_ann)·TVD_shoe and the wellhead rating; every limit shown, the governing one named.
const TUBULAR_RATING_FIELDS = { key: 'WTS_tubulars key (additive fields only)', grade: "API grade text (e.g. 'L80')", Yp_psi: 'minimum yield', burst_psi: 'API TR 5C3 table value or null', collapse_psi: 'API TR 5C3 table value or null', source: "'table' | 'barlow' (computed, provisional)" };
const INTEGRITY_CASES = [
  { id: 'L5-BURST-1', what: 'Barlow 87.5 % wall on 13-3/8 in 68 lb/ft (wall 0.480 in from WTS_tubulars) at Yp 80,000 psi',
    input: { od_in: 13.375, wall_in: 0.48, Yp_psi: 80000 }, expected: { burst_psi: 5024.3, burst_round10_psi: 5020 }, tol: 0.1,
    note: 'hand: 0.875·2·80,000·0.480 / 13.375; reproduces the formula only — the API TR 5C3 table value is expected:null until the standard is read (O2)' },
  { id: 'L5-BURST-TABLE', what: 'API TR 5C3 burst table value for the same pipe', input: 'standard table', expected: null, note: 'needs the standard (O2); until then source:"barlow", provisional' },
  { id: 'L5-COLLAPSE', what: 'collapse rating', input: 'standard formulas', expected: null, note: 'coefficients from API TR 5C3 text only (O2); provisional' },
  { id: 'L5-MAASP-1', what: 'annulus B screening limit: shoe vs outer burst vs wellhead',
    input: { G_ann_psi_ft: 0.468, shoe_tvd_ft: 5000, FG_psi_ft: 0.75, outer_burst_psi: 5020, DF_burst: 1.1, wellhead_psi: 5000 },
    expected: { limits: { shoe: 1410, burst: 4563.64, wellhead: 5000 }, governing: 'shoe', maasp_psi: 1410 }, tol: 0.01,
    note: 'hand: 9.0 ppg × 0.052 = 0.468 psi/ft; (0.75 − 0.468)·5000 = 1410; 5020 / 1.1 = 4563.64 (burst limit at surface, TVD 0). Screening, provisional, never a design certification' },
];

// Verification sprint (no default changes in 5.0 — hard rule, critic B5). BENCH rows stay verified:false unless a published worked
// example is reproduced and pinned; excerpt or re-implementation values are never pinned.
const BENCH_STATUS = [
  { key: 'single (Darcy-Weisbach + Colebrook)', state: 'startable — textbook example to retrieve', expected: null },
  { key: 'Hall-Yarborough Z vs Standing-Katz tabulation', state: 'startable', expected: null },
  { key: 'line-source Ei drawdown (transient / res_ls)', state: 'startable — classic textbook example to confirm', expected: null },
  { key: 'Karakas-Tariq 0° row', state: 'partial — a 0.250, a1 −2.091 match an open reproduction; full table needs the paper', expected: { a: 0.250, a1: -2.091 }, note: 'row pinned only after the paper is read; perforation split stays hidden' },
  { key: 'Hammerschmidt / Nielsen-Bucklin (Hydrate page, shared with Chemical Injection)', state: 'inputs of a gas-processing textbook example retrieved, outputs not', expected: null,
    note: 'O12 default: provisional label + register entry. The entries name BOTH files (plan §11.1): engine 49-calc-cheminj.js (WTS_cheminj.nodeDose / nodeWater / requiredWt(key, dT, auto|ham|nb) / depression / methanolLoss / waterContent; unowned in 5.0 — register only, never edited) and kernels 25-hydrate.js (WTS_hydrate_temp — SG clamped 0.55–1.0 silently, no pressure-range note: register text says so; WTS_hammerschmidt_depression / _invert). Page methods default | v462 | legacy' },
  { key: 'Hagedorn & Brown, Gray, average T-Z, Cullender-Smith, Turner / Coleman, Babu-Odeh', state: 'book-dependent (O2)', expected: null },
];
module.exports = { VERSION, ENTRY_FIELDS, COLLECT_RULES, METHOD_CASES, TUBULAR_RATING_FIELDS, INTEGRITY_CASES, BENCH_STATUS,
  API: {
    'WTS_methods.register(entry)': 'queue or add', 'WTS_methods.list({module?, status?}) → entry[]': 'drains the queue + collects R-M1 tables',
    'WTS_methods.badge(key) → {status, label}': 'one badge text for every module', 'WTS_methods.render(el)': 'the register view (Help page link + dashboard link)',
    'WTS_wp_integrity.compute(model, opts) → {ok, errors, warnings, annuli:[{name, limits:[{kind, psi, basis}], governing, maasp_psi}], verified:false}': 'pure',
    'WTS_wp_integrity.sustained(log) → {ok, bleed:[…], buildUp:[…]}': 'SCP log arithmetic',
    'WTS_wp_integrity.validateRec(rec) → {ok, rec, warnings}': 'A52-1 delegate called by WTS_wp_model.validate for the integrity key: 5.0 keeps a plain JSON object ≤ 24 kB; 5.2/L1 extends it (merge, never replace the namespace)'
  },
  // Amendment A52-1 (docs/V5X-PLAN.md XR-7 / XR-8; owned by L5 — §2.2 row amended at Wave 0): 49-calc-wp-model.js TABLE_KEYS gains 'integrity'
  // APPENDED after 'dyn' (never reordered: later 'wcd' (5.3), 'plan' (5.4)); validate() hands rec.integrity to WTS_wp_integrity.validateRec when
  // that is a function, else keeps a plain object; over 24 kB (JSON) the key is dropped with warning INTEGRITY_TOO_BIG (the 'dyn' precedent).
  // Prerequisite (plan §11.3 L5): the model write surfaces ROWS_DROPPED before the integrity card adds its key.
  A52_1: { tableKeysAppend: 'integrity', after: 'dyn', capBytes: 24576, dropCode: 'INTEGRITY_TOO_BIG',
    cases: [ { id: 'L5-A52-ID', what: 'a record without integrity validates and reads byte-identically (JSON of read() equal to 4.8.1)', expected: null },
             { id: 'L5-A52-RT', what: 'write → read → project file → read keeps integrity (incl. an unknown sub-key such as v52)', expected: null } ] },
  STORAGE: { integrity: "wts_wellperf_model additive key 'integrity' (per well, project files; A52-1); no new localStorage key" },
  // Well Dynamics channels pwf / pr / pint re-tagged pressureA (metadata only, key order unchanged): tests/welldyn-view.test.js pins cat:'pressure'
  // for them today — L5 updates that assertion in the same commit (not a frozen fixture).
  WD_CHANNEL_RETAG: ['pwf', 'pr', 'pint'] };
