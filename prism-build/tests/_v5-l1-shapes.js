// Release 5.0 — lane L1 (Operations: test data sheet) — FROZEN contract fixture (docs/V5-PLAN.md §3.1, §4.1).
// Plain data only. Frozen from Wave 0 on: a change goes through the lead (plan §10 record + hash bump in v5-shapes.test.js).
// Units: field units inside (psig at surface where named *_psig, psia where named *_psia, °F, STB/d, Mscf/d, bbl, Mscf, h).
// expected:null = no hand calculation or published value; the note says what the test checks instead.
// tol is ABSOLUTE in the unit of the expected value unless a case says tolRel (relative). Integer / code / list expectations use tol 0.
'use strict';

const VERSION = 'v5-l1-1';

// One readings row (WTS_testlog row). Every field optional except t; null = not read.
// Oil & Gas page field map (calcOilGas, host): og_int = oil.interval_min, og_api = oil.api_obs, og_ht = oil.t_hyd_F, og_m0 / og_m1 = oil.m0_bbl /
// m1_bbl, og_olt = oil.t_line_F, og_bsw = bsw_pct, og_mf = oil.mf, og_sf = oil.shrink, og_run = gas.D_in, og_plate = gas.d_in, og_sp = gas.ps_psig,
// og_dp = gas.hw_inH2O, og_gg = gas.sg, og_gt = gas.tf_F. The page calls WTS_aga3_compute with sgBasis 'real', tap 'flange', co2 = h2s = 0 and
// the Std-conditions setting else 60 °F / 14.73 psia (WTS_baseConditions); the testlog uses the same unless the set-up says otherwise.
const ROW_FIELDS = {
  t: 'h since the job clock zero (number)', clock: 'ISO 8601 local text as typed (string|null)', period: 'period id (string|null)',
  kind: "'reading' | 'event'", event: "null | {type: one of PRiSM_EVENT_TYPES keys ('open','close','choke','rate','sampling','gauge-in','gauge-out','note'), text}",
  choke_64: 'choke bean, 1/64 in', ck_leg: "'adj' | 'fixed' | null",
  whp_psig: 'psig', wht_F: '°F', csg_psig: 'psig', dsc_psig: 'downstream of choke, psig', dsc_F: '°F',
  sep_psig: 'psig', sep_F: '°F',
  oil: "{mode:'meter'|'rate'|'tank', m0_bbl, m1_bbl, interval_min, rate_stbd, tank_dip_in, mf, api_obs, t_hyd_F (hydrometer T), t_line_F (oil line / meter T), shrink}",
  gas: "{mode:'orifice'|'rate', D_in, d_in, hw_inH2O, ps_psig, tf_F, sg, co2_pct, h2s_pct, n2_pct, rate_mscfd}",
  water: "{mode:'meter'|'rate', m0_bbl, m1_bbl, interval_min, rate_bwpd}",
  bsw_pct: '% vol', sand_pptb: 'lb/1000 bbl', sand_lbd: 'lb/d (either)', h2s_ppm: 'ppm v', co2_pct: '% mol', cl_ppm: 'mg/l',
  gauge: '{whp: gauge id, csg: gauge id, bh: gauge id} (39 gauge register ids)', sample: '{id: bottle id, kind:"oil"|"gas"|"water"} on a sampling event',
  remark: 'free text ≤ 300 chars'
};
// Set-up (WTS_testlog.compute(rows, setup)); per-row values override the set-up.
const SETUP_FIELDS = {
  oil: '{mode, mf, shrink, api_obs, t_hyd_F, t_line_F, group: WTS_proving group key (default crude)}',
  gas: "{mode, D_in, d_in, sg, sgBasis:'real'|'ideal', co2_pct, h2s_pct, n2_pct, tap:'flange'|'pipe', TbF, Pb_psia (default: Std-conditions setting else 60 / 14.73), mu_cp?, k?}",
  water: '{mode}', patm_psia: 'local atmospheric pressure (4.8 metering input; default 14.696)', wellId: 'WTS_wells id'
};
// Tolerances (WTS_testlog.validate(rows, tol)) and clean-up criteria (WTS_testlog.cleanup(rows, criteria)) — user values, not a standard.
const TOL_FIELDS = { window_rows: 'integer ≥ 2 (default 3)', tol_pct: '% (default 5)', gapMax_h: 'h (default 2)', frozenN: 'integer ≥ 3 (default 4)', dual_psi: 'psi (default 5)', clock_min: 'min (default 10)', mass_pct: '% (default 5)' };
const CRITERIA_FIELDS = { bsw_pct_max: '%', sand_pptb_max: 'lb/1000 bbl', cl_ppm_trend: "'falling'|'flat'", loadRecovered_pct_min: '% of the load fluid volume', load_bbl: 'bbl pumped', whp_trend_tol_pct: '%', rows: 'integer: criteria hold on the last n rows' };
// Period (output of WTS_testlog.periods).
const PERIOD_FIELDS = {
  id: 'string', kind: "'cleanup' | 'flow' | 'shutin'", t0: 'h', t1: 'h', rows: '[row index]',
  rates: '{oil_stbd, gas_mscfd, water_bwpd} — mean of the last window_rows rated rows of the period EXCLUDING the period-opening row (rule R-MEAN); fewer rows → mean of all non-opening rows', gor_scf_stb: 'number|null',
  wgr_bbl_mmscf: 'number|null', cgr_bbl_mmscf: 'number|null',
  cum: '{oil_stb, gas_mscf, water_bbl} — Σ q_i·(t_i − t_{i−1})/24 over the period rows after the first (rule R-CUM)',
  stable: 'boolean|null', stability: '{window_rows, tol_pct, worst_pct, channel}', u95: 'null | {oil_pct, gas_pct, gor_pct, basis} from WTS_uncert (L2)',
  sepAtSample: 'null | {sep_psig, sep_F, gor_scf_stb, stable} — at the last sampling event in the period (E8)'
};
// Validation finding.
const FINDING_FIELDS = { code: "'TIME_GAP'|'FROZEN'|'DUAL_GAUGE'|'CLOCK'|'MASS'|'CHOKE_RATE'|'RANGE'", severity: "'info'|'warn'", rows: '[index]', text: 'plain ≤ 200 chars', provisional: 'true for CHOKE_RATE (inherits the choke correlation status)' };

// Rule R-CUM (frozen): a rate on row i applies to the interval (t_{i−1}, t_i]; the first row of a period opens the period and adds no volume.
// Rule R-STAB (frozen): stable when the last `window_rows` rated rows of the period (the period-opening row never counts) all lie within
// ±tol_pct of their mean, per channel; fewer than window_rows such rows → stable = null.
// Rule R-MEAN (frozen): the period rate is the mean of the same rows R-STAB uses.
// Rule R-NET (frozen, = Oil & Gas page / WTS_proving audit chain): oil = (m1 − m0)·MF·CTL(Table 6A, api_obs, t_obs)·(1 − BS&W/100)·shrink·1440/interval_min.

const CASES = [
  { id: 'L1-NET-1', what: 'net oil from a meter difference at 60 °F (CTL = 1 exactly)',
    input: { oil: { mode: 'meter', m0_bbl: 1000, m1_bbl: 1050, interval_min: 60, mf: 1.0, api_obs: 35, t_hyd_F: 60, t_line_F: 60, shrink: 0.95 }, bsw_pct: 2 },
    expected: { oil_stbd: 1117.2 }, tol: 1e-9, note: 'hand: 50 × 1 × 1 × 0.98 × 0.95 × 24' },
  { id: 'L1-GOR-1', what: 'GOR from a gas rate row and L1-NET-1',
    input: { gas: { mode: 'rate', rate_mscfd: 1500 }, oil_stbd: 1117.2 }, expected: { gor_scf_stb: 1342.642 }, tol: 1e-3, note: 'hand: 1,500,000 / 1,117.2' },
  { id: 'L1-CUM-1', what: 'cumulative by R-CUM over one flow period',
    input: { rows: [ { t: 0, oil: { mode: 'rate', rate_stbd: 1000 } }, { t: 1, oil: { mode: 'rate', rate_stbd: 1200 } }, { t: 2, oil: { mode: 'rate', rate_stbd: 1200 } },
      { t: 3, oil: { mode: 'rate', rate_stbd: 1200 } }, { t: 4, oil: { mode: 'rate', rate_stbd: 1200 } } ], period: { id: 'F1', kind: 'flow', t0: 0, t1: 4 } },
    expected: { cum_oil_stb: 200, rate_oil_stbd: 1200, stable: true }, tol: 1e-9, note: 'hand: 1200 × 4 / 24; the row at t = 0 opens the period (no volume, not in the mean); window 3 (default) = rows t 2, 3, 4 → 1200' },
  { id: 'L1-STAB-1', what: 'R-STAB: window 3, tolerance 5 %',
    input: { rates: [1000, 1180, 1200, 1215], window_rows: 3, tol_pct: 5, firstRowOpensPeriod: true }, expected: { stable: true, worst_pct: 1.5299 }, tol: 1e-3,
    note: 'hand: mean 1198.333; worst 18.333 / 1198.333 = 1.5299 % ≤ 5 %' },
  { id: 'L1-STAB-2', what: 'R-STAB fails', input: { rates: [1000, 1100, 1200, 1300], window_rows: 3, tol_pct: 5, firstRowOpensPeriod: true }, expected: { stable: false, worst_pct: 8.3333 }, tol: 1e-3,
    note: 'mean 1200; worst 100 / 1200 = 8.333 %' },
  { id: 'L1-VAL-TIMEGAP', what: 'gap longer than gapMax_h', input: { t: [0, 1, 2, 5], gapMax_h: 2 }, expected: { codes: ['TIME_GAP'], rows: [3] }, tol: 0 },
  { id: 'L1-VAL-FROZEN', what: 'frozen value: frozenN = 4 identical consecutive WHP readings',
    input: { whp_psig: [850, 850, 850, 850, 842], frozenN: 4 }, expected: { codes: ['FROZEN'], rows: [0, 1, 2, 3] }, tol: 0 },
  { id: 'L1-VAL-DUAL', what: 'dual-gauge disagreement above tol_psi', input: { a_psig: [850, 851], b_psig: [849, 858], tol_psi: 5 }, expected: { codes: ['DUAL_GAUGE'], rows: [1] }, tol: 0 },
  { id: 'L1-GAS-ID', what: 'orifice gas row = WTS_aga3_compute with the same inputs (identity)',
    input: { gas: { mode: 'orifice', D_in: 4.026, d_in: 2.0, hw_inH2O: 50, ps_psig: 500, tf_F: 80, sg: 0.65 } }, expected: null,
    note: 'no hand value: testlog gas_mscfd === WTS_aga3_compute({D:4.026, d:2.0, hw:50, Ps:500 (psig), TfF:80, SG:0.65, sgBasis:"real", tap:"flange", co2:0, h2s:0, TbF, Pb}).Qmscfd (field names as on f47/int; re-check W0-C3 after 4.8)' },
  { id: 'L1-OILGAS-ID', what: 'one testlog row = Oil & Gas page result for the same inputs (critic A9)', input: 'L1-NET-1 with og_ht 75 °F and og_olt 90 °F (CTL ≠ 1) and the L1-GAS-ID gas row', expected: null,
    note: 'identity: testlog oil_stbd / gas_mscfd === WTS_state.oilgas.oil_stbd / gas_mscfd after calcOilGas() with the mapped og_* inputs' },
];

module.exports = { VERSION, ROW_FIELDS, SETUP_FIELDS, TOL_FIELDS, CRITERIA_FIELDS, PERIOD_FIELDS, FINDING_FIELDS, CASES,
  STORAGE: { page: 'wts_page_testlog (scalars, autosave)', rows: "wts_testlog_rows (≤ 400 kB through WTS_lsSet; moves to WTS_store key 'testlog/<wellId>' when L6 lands)" },
  EVENTS: { changed: "document 'wts:testlog-changed' detail {wellId, periods:n, rows:n}" },
  ROUTE: { key: 'testlog', group: 'Well Test & Flowlines', after: 'wts', ids: 'tl_*' } };
