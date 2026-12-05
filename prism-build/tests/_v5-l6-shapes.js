// Release 5.0 — lane L6 (platform core: project store + compute workers) — FROZEN contract fixture (docs/V5-PLAN.md §3.6, §4.6).
// tol: ABSOLUTE, in the unit of each expected value (a number applies to every numeric field; an object gives per-field values); codes / lists
// use tol 0. Thresholds marked "target" are set from the lane's own measurement and recorded in docs/V5-PLAN.md §10 before they are frozen.
'use strict';

const VERSION = 'v5-l6-2';   // v5-l6-2 (Wave 0, plan §10.0): wall-clock budgets pinned (A6), Open-written keys in L6-ST-RT, Well Dynamics failure path, PRiSM dataset meta

// WTS_store (40-calc-store.js, Round 9, sorts before the other calculators): an async key → value store for large per-well data.
// Engines: 'idb' (IndexedDB database 'wts_store', object store 'kv') → 'memory' (smoke stub, harness without the IDB fake, failure).
// Values are JSON-safe objects or strings; keys match /^[a-z][a-z0-9_]{1,31}\/[A-Za-z0-9_.-]{1,64}$/ ('<area>/<id>').
const STORE_API = {
  'init() → Promise<{engine, persisted:boolean|null}>': 'idempotent; never asks persist() itself (L8 settings does, on a user action)',
  'get(key) → Promise<value|null>': '', 'put(key, value) → Promise<{ok, bytes}>': 'writes the in-memory mirror first, then IndexedDB',
  'list(prefix) → Promise<[{key, bytes, ts}]>': '', 'remove(key) → Promise<{ok}>': '',
  'usage() → Promise<{engine, bytes, quota|null, byArea:{area: bytes}}>': 'for the L8 storage meter',
  'getSync(key) → value|undefined': 'mirror only (project Save / reports are synchronous)',
  'migrate() → Promise<MIGRATION>': 'one-time: moves the AREAS below out of localStorage; idempotent; never deletes a source key before the copy re-reads equal'
};
const AREAS = [
  { area: 'well', from: 'wts_well_<id> (29-multiwell parked wells)', to: 'well/<id>' },
  { area: 'snap', from: 'wts_report_snapshots', to: 'snap/<route>' },
  { area: 'prism', from: "the 'wts_prism' dataset record inside parked wells' wts_well_<id> blobs", to: 'prism/<wellId>' },
  { area: 'testlog', from: 'wts_testlog_rows (L1)', to: 'testlog/<wellId>' }
];
const MIGRATION_FIELDS = { ok: 'boolean', moved: '[{from, to, bytes}]', kept: '[{key, reason}]', marker: "'wts_store_m1' = ISO date (written last)", errors: '[]' };
const STORE_CASES = [
  { id: 'L6-ST-RT', what: 'project round trip byte-equal at the wts_* key level before and after migrate()', input: 'the 4.8 multi-well project fixture (3 wells, PRiSM dataset, snapshots)', expected: null,
    note: 'WTS_project.payload() (NEW, L6: synchronous public wrapper of the internal _buildPayload of 29) deep-equal before / after; Save → Open → payload deep-equal; cloud-sync vhash unchanged for the same content. Opening a file writes keys that are not in it — wts_buildup_punit_m1, wts_sepByDest_m1, default wts_prism_pvt / wts_prism_state, and the store marker wts_store_m1: the comparison expects exactly these (OPEN_WRITES) and nothing else. The stored Well Dynamics event schedule (x.events inside wts_page_welldyn) survives the migration and a round trip byte-equal' },
  { id: 'L6-ST-PRISM', what: 'the committed PRiSM dataset AND its meta (demo, tpMin, hfWindows, psigConverted) survive reload / switch / project round trip through WTS_store; a dataset that was not restored shows a "not restored" banner (prism-08, dfit_buildup-15)', input: 'committed dataset of 20k rows', expected: null, note: 'identity of PRiSM_dataset + meta' },
  { id: 'L6-ST-SWITCH', what: 'multi-well switch reads parked wells from the store (getSync mirror)', input: '3 wells', expected: null, note: 'identity with the 4.8 switch tests' },
  { id: 'L6-ST-MEM', what: 'no IndexedDB → memory engine, app works, nothing lost in the session', input: 'harness without the fake', expected: { engine: 'memory' }, tol: 0 },
  { id: 'L6-ST-FAIL', what: 'quota error on put → {ok:false} + one visible notice; localStorage source kept', input: 'fake quota', expected: { ok: false }, tol: 0 },
];

// Async compute: PRiSM_runAsync(job) → Promise<result>, result deep-equal (bit-identical numbers) to the synchronous call.
const JOB_FIELDS = {
  kind: "'lm' | 'automatch' | 'deconv' | 'wdRun' | 'study'", input: 'exactly the arguments of the sync function (structured-clone safe)',
  onProgress: 'optional fn({done, total}) — called on the main thread', signal: '{aborted:boolean} checked between slices; abort rejects with {code:"ABORTED"}'
};
const SYNC_OF = { lm: 'PRiSM_lm / fitPhysical (05)', automatch: 'PRiSM_autoMatch (13)', deconv: 'PRiSM_deconvolve (17)', wdRun: 'WTS_wd_engine.create(M, opts).run(seconds)', study: 'the Studies job runners of WTS_wellperf_ext.studies (49-calc-wp-studies.js)' };
const ASYNC_RULES = [
  'A1 same code path: the worker evaluates the same source text as the main thread (no second implementation)',
  'A2 fallback without Worker / CSP refusal / harness: sliced on the main thread through PRiSM_autoInterp.drive (yields between slices; no setInterval, no polling)',
  'A3 one job per kind at a time; a new job of the same kind aborts the previous one',
  'A4 the smoke no-pending-timer check passes after a job settles; a worker is terminated when its job settles',
  'A5 CSP: publish-site.js already sends worker-src \'self\' blob: — no CSP change is needed (checked at f47/int)',
  'A6 no wall-clock budget inside an identity case: 05 PRiSM_fitPhysical stops on opts.timeBudgetMs (deadline t0 + budget, and the race default 4,000 ms) and 37 passes REFINE_BUDGET_MS 15,000 — results then depend on machine speed (plan §11.3: harness and page differed on lowk5). Identity tests and worker-vs-main comparisons run with timeBudgetMs unset and race:false, or with a count budget (evalBudget, as 53 uses); a job forwards the caller\'s budget options unchanged, never adds a clock'
];
const ASYNC_CASES = [
  { id: 'L6-AS-LM', what: 'LM fit worker vs main thread', input: 'tests/_accept-fixtures homogeneous build-up + the horizontal fit fixture', expected: null, note: 'deepStrictEqual on params, ci95, r2, iterations' },
  { id: 'L6-AS-WD', what: 'Well Dynamics runner through the adapter', input: '_welldyn-shapes.js gate fixtures G1–G7 (read-only)', expected: null, note: 'time-means identical to the direct engine run, bit for bit' },
  { id: 'L6-AS-WDFAIL', what: 'the 4.8 failure path through the adapter: a refused step (engine refuse()), run() returning the last cause, ST.fail and the Continue-from-here snapshot rule are carried unchanged', input: 'the welldyn-f48 failing bean case', expected: null, note: 'same cause text, same snapshot, same resume result as the direct engine' },
  { id: 'L6-AS-ABORT', what: 'abort mid-job', input: 'automatch', expected: { code: 'ABORTED' }, tol: 0 },
];
const OPEN_WRITES = ['wts_buildup_punit_m1', 'wts_sepByDest_m1', 'wts_prism_pvt', 'wts_prism_state', 'wts_store_m1'];
const BUDGET_KNOBS = { '05 PRiSM_fitPhysical': 'opts.timeBudgetMs (wall clock + estimated eval cost); opts.race → 4000 ms default', '37 refine': 'REFINE_BUDGET_MS = 15000', '53 drive': 'opts.evalBudget (count only, machine-independent)' };
module.exports = { VERSION, STORE_API, AREAS, MIGRATION_FIELDS, STORE_CASES, JOB_FIELDS, SYNC_OF, ASYNC_RULES, ASYNC_CASES, OPEN_WRITES, BUDGET_KNOBS,
  HARNESS_HOOKS_WAVE0: ['loadApp({idb:"fake"|"none"}) reuses tests/_idb-mock.js', 'loadApp({worker:"shim"}) runs PRiSM_runAsync jobs synchronously in the same vm context', 'loadApp({hostPatches:["v5-report","v5-shell","v5-calc"]}) applies named host patches in memory in the fixed order of plan §5.3'] };
