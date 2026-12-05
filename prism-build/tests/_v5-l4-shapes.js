// Release 5.0 — lane L4 (RTA completion + PRiSM large-record speed in 34) — FROZEN contract fixture (docs/V5-PLAN.md §3.4, §4.4).
// tol: ABSOLUTE, in the unit of each expected value (a number applies to every numeric field; an object gives per-field values); codes / lists
// use tol 0. Thresholds marked "target" are set from the lane's own measurement and recorded in docs/V5-PLAN.md §10 before they are frozen.
'use strict';

const VERSION = 'v5-l4-1';

// PRiSM_rtaTC (35-rta-tc.js): decline type-curve stems and matching.
const STEM_FIELDS = {
  family: "'fetkovich' | 'blasingame' | 'agarwalGardner' | 'npi'", reD: 'number (radial stems; null for the Arps depletion stems)',
  b: 'Arps exponent for the depletion stems (0…1)', tDd: 'Float64Array', qDd: 'Float64Array', qDdi: 'Float64Array|null (rate integral)', qDdid: 'Float64Array|null (integral derivative)',
  convention: 'text naming the dimensionless definitions used (one per plot, plan §4.4)', verified: 'false'
};
const MATCH_FIELDS = { ok: 'boolean', family: 'string', reD: 'number', b: 'number', match: '{logTM, logRM}', k_md: 'number', S: 'number', re_ft: 'number', N_mstb: 'number|null', G_mmscf: 'number|null', label: "'provisional — not verified against a published example'" };
const CASES = [
  { id: 'L4-ARPS-EXP', what: 'Fetkovich depletion stem b = 0 equals the exponential: qDd = exp(−tDd)', input: { family: 'fetkovich', b: 0, tDd: 1 }, expected: { qDd: 0.367879 }, tol: 1e-6, note: 'definition' },
  { id: 'L4-ARPS-HYP', what: 'depletion stem b = 0.5: qDd = (1 + b·tDd)^(−1/b)', input: { family: 'fetkovich', b: 0.5, tDd: 1 }, expected: { qDd: 0.444444 }, tol: 1e-6, note: 'definition' },
  { id: 'L4-BLAS-EXP', what: 'rate integral of the exponential: qDdi = (1 − e^−t)/t', input: { family: 'blasingame', b: 0, tDd: 1 }, expected: { qDdi: 0.632121 }, tol: 1e-6, note: 'hand' },
  { id: 'L4-BLAS-HYP', what: 'rate integral, b = 0.5 at tDd = 1: [(1 + bt)^(1 − 1/b) − 1] / ((b − 1)·t)', input: { family: 'blasingame', b: 0.5, tDd: 1 }, expected: { qDdi: 0.666667 }, tol: 1e-6, note: 'hand' },
  { id: 'L4-STEM-LAPLACE', what: 'transient stems from the Laplace kernels with the constant-pressure inner condition: late time joins the b = 0 stem', input: { reD: [10, 100, 1000] }, expected: null,
    note: 'self-consistency only (no published example found): late-time departure from exp(−tDd) below a target (proposed 2 % for tDd ≥ 0.3; target, set from the lane measurement)' },
  { id: 'L4-TA-CONST', what: 'material-balance pseudo-time equals real time when μ·ct is constant', input: { t_d: [1, 2, 5], q: [1, 1, 1], muCt: 'constant' }, expected: { ta_d: [1, 2, 5] }, tol: 1e-9, note: 'hand' },
  { id: 'L4-ARPS-DEFAULT', what: 'Arps stays the default decline; every new stem / match / gas form is provisional', input: null, expected: { defaultDecline: 'arps' }, tol: 0 },
  { id: 'L4-34-ID', what: 'O(n) Bourdet derivative and bounded IARF search in 34 give identical results on the existing fixtures', input: 'prism-* fixtures + a 20k-row record', expected: null,
    note: 'bit-identical derivative on every existing test record (precedent dfit-hooks H1); IARF window identical on records ≤ N_thin points; above that the search runs on ≤ N_thin log-thinned points (proposed 2,000; target) and the 20k-row load drops from ≈ 10 s (proposed ≤ 1 s, Chromium; target)' },
];
module.exports = { VERSION, STEM_FIELDS, MATCH_FIELDS, CASES,
  API: {
    'PRiSM_rtaTC.stems(family, opts) → STEM[]': 'pure; cached by (family, reD, b, n)',
    'PRiSM_rtaTC.match(rtaData, {family, reD?, b?}) → MATCH': 'C5-style overlay match; stores into st.rtaMatch (33 STATE_FIELDS, Wave 0)',
    'PRiSM_rtaTC.qc(ds) → {ok, findings:[{code, rows, text}]}': 'production-data QC (rate vs pressure consistency, allocation sanity)',
    'PRiSM_gas_pseudoTime(ds, well) → {ok, ta_h, pAvg_psia, iterations}': '52-prism-gas.js; replaces the two "not available yet" branches in 35'
  } };
