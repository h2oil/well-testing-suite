// Release 5.0 — lane L2 (metering confidence + unified import) — FROZEN contract fixture (docs/V5-PLAN.md §3.2, §4.2).
// Plain data only; frozen from Wave 0 on. Uncertainties are expanded (k = 2, ≈ 95 %) and in percent of the value.
// Sources are cited by publication only: AGA Report No. 3 / API MPMS 14.3 Part 1 (1990) §1.12.5, Tables 1-6 and 1-7.
// tol: ABSOLUTE, in the unit of each expected value (a number applies to every numeric field; an object gives per-field values); codes / lists
// use tol 0. Thresholds marked "target" are set from the lane's own measurement and recorded in docs/V5-PLAN.md §10 before they are frozen.
'use strict';

const VERSION = 'v5-l2-3';   // v5-l2-2 (Wave 0, plan §10.0): perturbation guards, one unit table, gauge rule, gas base, atmospheric pressure, export → import identity

// WTS_uncert.budget(spec) / WTS_uncert.combine(rows) result (the uncertainty contract consumed by L1, L7).
const BUDGET_FIELDS = {
  ok: 'boolean', errors: '[string]', warnings: '[{code, msg}]',
  U95_pct: 'expanded relative uncertainty, % (k = 2)', k: '2 (fixed)',
  rows: '[{name, u_pct (input U95 %), S (relative sensitivity, dimensionless), contrib (= (S·u_pct)², %²), share (contrib / Σ contrib)}]',
  verified: 'false in 5.0 for every budget (O10 default); true only after the owner rule in plan §6 O10',
  basis: "'orifice-liquid' | 'orifice-gas' | 'liquid-meter' | 'gor' | 'perturb'", label: "always 'screening estimate — input uncertainties are your judgement'"
};
// WTS_uncert.perturb(fn, x0, u_pct, opts) — numerical sensitivity S_i = (∂f/f)/(∂x_i/x_i) by central differences, h = 1e-4 relative
// (opts.h); fn is any pure compute returning a number; never edits inputs.
// Perturbation rules (frozen, plan §11.3 / audit metering-r03):
//   P1 a central difference that crosses an engine clamp is not a sensitivity: WTS_aga3_compute floors Re_D at 4,000 and clamps Cd; when
//      either side of the step hits a floor / clamp (Re_D ≤ 4,000 or Cd at its bound), the row carries S = null and warning PERTURB_CLAMP.
//   P2 Orifice Plate Selection probes Z once and reuses it as an override for every bore: a P or T perturbation must re-probe Z (no Z override
//      in the perturbed call), else S(P) / S(T) miss the Z term.
//   P3 the engines' one-entry base cache (_agaBaseCache) recomputes on SG / base perturbations — correct, only slower; budgets ≤ 50 ms per budget.
// WTS_uncert.reconcile({mpfm, sep}) — per phase normalised error En = (x_m − x_s) / √(U_m² + U_s²), U absolute (k = 2).

const ROWS_LIQ = [ // Table 1-6 (propylene, 4 in, β 0.5, 800 psia, 60 °F, 50 inH2O); S as the table's own formulas with β⁴ = 0.0625
  { name: 'Cd', u_pct: 0.45, S: 1 }, { name: 'd', u_pct: 0.05, S: 2.133333 }, { name: 'D', u_pct: 0.25, S: -0.133333 },
  { name: 'dP', u_pct: 0.50, S: 0.5 }, { name: 'rho', u_pct: 0.45, S: 0.5 } ];
const ROWS_GAS = [ // Table 1-7 (natural gas, 4 in, β 0.5, 250 psia, 50 inH2O)
  { name: 'Cd', u_pct: 0.44, S: 1 }, { name: 'Y', u_pct: 0.03, S: 1 }, { name: 'd', u_pct: 0.05, S: 2.133333 }, { name: 'D', u_pct: 0.25, S: -0.133333 },
  { name: 'dP', u_pct: 0.50, S: 0.5 }, { name: 'P', u_pct: 0.50, S: 0.5 }, { name: 'Z', u_pct: 0.1, S: -0.5 }, { name: 'T', u_pct: 0.25, S: -0.5 },
  { name: 'G', u_pct: 0.60, S: 0.5 } ];

const CASES = [
  { id: 'L2-AGA-LIQ', what: 'WTS_uncert.combine on Table 1-6 rows', input: { rows: ROWS_LIQ },
    expected: { contrib: [0.2025, 0.011378, 0.001111, 0.0625, 0.050625], sum: 0.328114, U95_pct: 0.5728, share: [0.6172, 0.0347, 0.0034, 0.1905, 0.1543] },
    tol: 1e-4, published: { sum: 0.3281, U95_pct: 0.57 },
    note: 'reproduces the printed table to its 4 decimals; verifies the RSS combination, not a liquid-meter budget (critic F2); badge stays provisional (O10)' },
  { id: 'L2-AGA-GAS', what: 'WTS_uncert.combine on Table 1-7 rows', input: { rows: ROWS_GAS },
    expected: { contrib: [0.1936, 0.0009, 0.011378, 0.001111, 0.0625, 0.0625, 0.0025, 0.015625, 0.09], sum: 0.440114, U95_pct: 0.6634 },
    tol: 1e-4, published: { D_row_printed: 0.0110, sum_printed: 0.4500, U95_pct_printed: 0.67 },
    note: 'the printed D row 0.0110 is (S·u)² = 0.0011 misprinted; the printed rows sum to 0.4500 → 0.6708; the formula rows give 0.6634 (−0.04 points). Pin the formula rows; record the discrepancy in the method note; provisional (O10)' },
  { id: 'L2-PERT-1', what: 'perturb on f = C·x^0.5·y^−0.5 (exact S = 0.5, −0.5)', input: { fn: 'x => 7 * Math.sqrt(x.a) / Math.sqrt(x.b)', x0: { a: 50, b: 0.7 }, u_pct: { a: 1, b: 2 } },
    expected: { S: { a: 0.5, b: -0.5 }, U95_pct: 1.118034 }, tol: 1e-6, note: 'hand: √((0.5·1)² + (0.5·2)²)' },
  { id: 'L2-GOR-1', what: 'GOR budget = RSS of the gas and oil budgets (independent inputs)', input: { gas_pct: 0.6634, oil_pct: 1.0 }, expected: { U95_pct: 1.2000 }, tol: 1e-4,
    note: 'hand: √(0.6634² + 1²) = 1.2000; correlated inputs (shared separator T / P) are not modelled — say so (provisional)' },
  { id: 'L2-REC-1', what: 'MPFM vs separator normalised error', input: { mpfm: { oil_stbd: 1050, U95_pct: 5 }, sep: { oil_stbd: 1000, U95_pct: 2 } },
    expected: { En: 0.8900, verdict: 'consistent' }, tol: 1e-4, note: 'hand: 50 / √(52.5² + 20²); |En| ≤ 1 consistent (normalised-error rule; provisional)' },
];

// WTS_import.map(table, template) — unified import (consumed by L1, 07, buildup-data, historian).
const IMPORT_RESULT_FIELDS = {
  ok: 'boolean', errors: '[string]', warnings: "[{code:'UNIT_ASSUMED'|'DATE_AMBIGUOUS'|'TZ_DEFAULT'|'DECIMAL_COMMA'|'ROW_SKIPPED', col?, row?, msg}]",
  columns: "[{src: header text, key: target key, unit: detected unit text, cat: WTS_units category, factor, offset}]",
  t_ms: 'Float64Array|number[] — UTC epoch ms per row', rows: 'array of {key: canonical field-unit value}', tz: "IANA-free fixed offset text '+04:00' (per-well site zone)",
  template: 'the template actually used (after detection)'
};
const TEMPLATE_FIELDS = { id: "'u…' user template id", name: 'text', dayFirst: 'boolean|null (null = detect)', decimalComma: 'boolean|null', tz: "'+hh:mm' | null (null = the well site zone WTS_wells.meta(id).tz (Wave 0), else UTC with TZ_DEFAULT)",
  gasBasis: "'scf' | '15C' | null — what an Sm³ in the file means (null = the job setting wts_metric_gas_basis, Wave 0 job key)",
  columns: "[{match: header text or /regex/ source, key, unit}]", skipRows: 'integer', sheet: 'name|null' };
// Unit rules (frozen, Wave 0): U1 one SPELLING table — a header unit is classified (category, absolute / gauge) through WTS_units.unitTable()
// (22-units, Wave 0), never a private spelling list (61-modbus-station keeps its own until L2 moves it); spellings the table lacks (bar,
// barg, bara, MPa, Sm3/d written without the superscript, …) are added to 22-units through the lead, not to an importer. A spelling shared by
// two categories ('m3/d' = liquid and standard gas) is resolved by the target key's category. Conversion FACTORS are the exact definitions
// (EXACT below), not the 6-digit display factors of CATEGORIES (units-48-08 deferred; measured on 7e658e3: 100 m³/d through convertCategory
// = 628.98224 bbl/d against the exact 628.98108 — outside L2-IMP-1's 1e-4). U2 the gauge rule: a bare 'psi' / 'kPa' / 'bar' / 'MPa' is GAUGE (the
// 4.6.2 build-up and Live Data rule); 'psia', 'kPa(a)', 'bara' absolute; 'psig', 'barg', 'kPa(g)' gauge. Gauge → absolute adds the site
// atmospheric pressure WTS_baseConditions.patm.resolve(14.696).psia. U3 gas base: an Sm³ with gasBasis 'scf' is 35.31466672 scf (pure
// volume, 1 m³ = 35.31466672 ft³); with '15C' it is 35.31466672 × WTS_units.gasBasis.k() scf at the Std base. U4 app-units export →
// import identity: a CSV the app wrote (Number / Unit columns, either unit system, either decimal mark) re-imports to the canonical values
// within 5e-6 relative while CATEGORIES keep the 6-digit factors (they differ from EXACT by ≤ 1.9e-6: bbl 0.158987, Mscf 28.3168; audit
// livedata-25 measured 3.3 ppm after two round trips), and within 1e-9 once the integrator switches 22-units to EXACT (units-48-08).
const EXACT = { kPa_per_psi: 6.894757293168, kPa_per_bar: 100, kPa_per_MPa: 1000, m3_per_bbl: 0.158987294928, m3_per_ft3: 0.028316846592, kPa_atm: 101.325 };
const IMPORT_CASES = [
  { id: 'L2-IMP-1', what: 'day-first date, bar gauge, m³/d, site zone +04:00',
    input: { table: [['Date', 'Time', 'WHP (bar)', 'Oil (m3/d)'], ['03/04/2026', '06:00', '10', '100']], template: { dayFirst: true, tz: '+04:00' } },
    expected: { t_ms: [1775181600000], whp_psig: 145.037738, oil_stbd: 628.9811 }, tol: 1e-4,
    note: 'hand: 2026-04-03T06:00+04:00 = 02:00Z; 10 bar(g) × 14.503773773 = 145.037738 psig (gauge kept gauge); 100 m³ / 0.158987294928 = 628.9811 bbl' },
  { id: 'L2-IMP-2', what: 'decimal comma', input: { table: [['WHP (bar)'], ['12,5']], template: { decimalComma: true } }, expected: { whp_psig: 181.297172 }, tol: 1e-5 },
  { id: 'L2-IMP-3', what: 'spreadsheet serial date', input: { table: [['Date/time', 'p (psia)'], [46115.25, 2400]], template: { tz: '+04:00' } },
    expected: { t_ms: [1775181600000], p_psia: 2400 }, tol: 0, note: 'hand: serial 46115.25 = 2026-04-03 06:00 local (1899-12-30 epoch) → 02:00Z at +04:00' },
  { id: 'L2-IMP-4', what: 'ambiguous date with no template choice', input: { table: [['Date'], ['03/04/2026']], template: { dayFirst: null } },
    expected: { warningCodes: ['DATE_AMBIGUOUS'] }, tol: 0 },
  { id: 'L2-LAS-1', what: 'LAS 2.0 write → read round trip of a small 3-curve table (own sample, not a third-party file)', input: 'curves TIME.H / PRES.PSIA / TEMP.DEGF, 4 rows', expected: null,
    note: 'round trip equality to 6 significant digits; ~VERSION 2.0, WRAP NO; null value -999.25' },
  { id: 'L2-IMP-GAUGE', what: 'bare psi is gauge; to absolute with the site atmospheric pressure', input: { table: [['p (psi)'], ['500']], target: 'p_psia', patm_psia: 13.9 },
    expected: { p_psia: 513.9 }, tol: 1e-9, note: 'rule U2; no site setting → + 14.696' },
  { id: 'L2-IMP-SM3', what: 'gas rate in Sm³/d with the scf basis', input: { table: [['Gas (Sm3/d)'], ['28316.846592']], template: { gasBasis: 'scf' } },
    expected: { gas_mscfd: 1000 }, tol: 1e-9, note: 'rule U3: 28,316.846592 m³ = 1,000,000 ft³' },
  { id: 'L2-IMP-RT', what: 'app-units export → import identity (rule U4)', input: 'testlog / historian CSV in Metric with the decimal comma', expected: null, note: 'relative 1e-9 on every canonical value' },
  { id: 'L2-ID-PRISM', what: 'existing PRiSM column mappings unchanged (identity on the current sample files)', input: 'tests/_accept-fixtures sample files', expected: null, note: 'identity vs the 4.8 parser output' },
];

module.exports = { VERSION, BUDGET_FIELDS, ROWS_LIQ, ROWS_GAS, CASES, IMPORT_RESULT_FIELDS, TEMPLATE_FIELDS, IMPORT_CASES, EXACT,
  STORAGE: { templates: 'wtspref_import_templates (device pref, ≤ 30 templates, through WTS_lsSet)' },
  API: {
    'WTS_uncert.combine(rows)': 'BUDGET',
    'WTS_uncert.budget({basis, inputs, u_pct})': 'BUDGET (orifice-gas uses WTS_aga3_compute through perturb; liquid-meter uses WTS_proving_compute)',
    'WTS_uncert.perturb(fn, x0, u_pct, opts)': '{ok, S:{}, rows, U95_pct}',
    'WTS_uncert.reconcile({mpfm, sep})': '{ok, phases:[{phase, En, verdict}], drift?}',
    'WTS_import.map(table, template)': 'IMPORT_RESULT', 'WTS_import.detect(table)': 'template guess', 'WTS_import.las.read(text) / .write(obj)': 'LAS 2.0 (3.0 test section read only)'
  } };
