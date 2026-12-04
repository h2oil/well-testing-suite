// Release 5.0 — lane L3 (PRiSM test programme designer + material balance) — FROZEN contract fixture (docs/V5-PLAN.md §3.3, §4.3).
// Field units: psia, h, STB/d, md, ft, cp, 1/psi, bbl/STB, MSTB.
// tol: ABSOLUTE, in the unit of each expected value (a number applies to every numeric field; an object gives per-field values); codes / lists
// use tol 0. Thresholds marked "target" are set from the lane's own measurement and recorded in docs/V5-PLAN.md §10 before they are frozen.
'use strict';

const VERSION = 'v5-l3-1';

// PRiSM_design.plan(spec) → PLAN. Forward runs only of shipped PRiSM_MODELS entries (each keeps its own D17 status).
const SPEC_FIELDS = {
  model: 'PRiSM_MODELS key (default homogeneous)', well: 'PRiSM_getWell() shape (q, B, mu, ct, h, phi, rw, …) — read, never written',
  params: '{k, S, C, …} physical (C3)', objectives: "[{kind:'wbsEnd'|'radial'|'rinv'|'dpResolve'|'boundary', target_ft?, resolution_psi?, drift_psi_per_day?}]",
  schedule: "[{kind:'flow'|'shutin', dur_h, q?}]", sweep: '{h_pct, phi_pct, ct_pct, mu_pct, n (≤ 64), seed} — PRiSM_rng', gauges: '[39 gauge register ids]'
};
const PLAN_FIELDS = {
  ok: 'boolean', errors: '[]', warnings: '[]', periods: '[{kind, dur_h, objectivesMet:[kind], t_rinv_h, rinv_ft}]',
  objectives: '[{kind, t_h (time when met in the last period), met:boolean, P10_h, P50_h, P90_h, method, verified}]',
  flaring: '{gas_mscf, oil_stb, co2e_t} via WTS_flareghg_compute (null when no flowing period)',
  gaugeAdvice: "[{gauge, code:'RANGE'|'TEMP'|'MEMORY'|'BATTERY'|'RESOLUTION', ok, text}]", shortcuts: 'off by default; each {name, value, verified:false}',
  label: 'r_inv is an estimate, not a hard limit'
};
const DESIGN_CASES = [
  { id: 'L3-RINV-1', what: 'radius of investigation (existing 948 form, 34-semilog-skin)', input: { k: 10, t_h: 10, phi: 0.2, mu: 1, ct: 1e-5 }, expected: { rinv_ft: 229.658 }, tol: 1e-3,
    note: 'hand: √(10·10 / (948·0.2·1·1e-5))' },
  { id: 'L3-RINV-2', what: 'time for r_inv to reach a 500 ft boundary', input: { k: 10, target_ft: 500, phi: 0.2, mu: 1, ct: 1e-5 }, expected: { t_h: 47.4 }, tol: 1e-6,
    note: 'hand: 948·0.2·1·1e-5·500² / 10' },
  { id: 'L3-DPRES-1', what: 'late-time semilog Δp rate vs gauge resolution', input: { q: 1000, B: 1.2, mu: 1, k: 10, h: 50, t_h: 47.4, resolution_psi: 0.01 },
    expected: { m_psi_cycle: 390.24, dpdt_psi_h: 3.5755, resolvable: true }, tol: 1e-3, note: 'hand: m = 162.6 q B μ / (k h); dp/dt = m / (ln 10 · t)' },
  { id: 'L3-FLARE-1', what: 'flared gas of a 12 h flow period at 5,000 Mscf/d', input: { gas_mscfd: 5000, dur_h: 12 }, expected: { gas_mscf: 2500 }, tol: 1e-9,
    note: 'hand volume; co2e from WTS_flareghg_compute (identity, no hand number)' },
  { id: 'L3-SWEEP-1', what: 'sweep is deterministic for a seed', input: { seed: 7, n: 16 }, expected: null, note: 'two runs bit-identical; P10 ≤ P50 ≤ P90' },
];

// Material balance (52-prism-matbal.js): PRiSM_matbal.oil / .gas / .aquifer.
const MB_FIELDS = {
  input: "{fluid:'oil'|'gas', pi_psia, rows:[{p_psia, Np_mstb, Gp_mmscf?, Wp_mstb, Winj_mstb?, Bo, Rs?, Bg?, Bw, z?}], Boi, Rsi?, Bgi?, cw, cf, Swi, m? (gas cap), aquifer?: {model:'fetkovich'|'veh'|'carterTracy', …}}",
  output: "{ok, errors, warnings, rows:[{p_psia, F_mstb, Eo, Efw, Eg?, We_mstb?}], fit:{form:'F_vs_Et_origin'|'F_over_Et_vs_We_over_Et'|'p_over_z', N_mmstb|G_bscf, intercept, r2, n}, driveIndices?, verified:false, label}"
};
const MB_CASES = [
  { id: 'L3-MB-F', what: 'undersaturated oil, last step of the course-notes example (field unnamed): F = Np·Bo + Wp·Bw',
    input: { pi_psia: 3685, Boi: 1.3102, row: { p_psia: 3188, Np_mstb: 2575.33, Wp_mstb: 8, Bo: 1.317, Bw: 1.0 } },
    expected: { F_mstb: 3399.7096, Eo: 0.0068 }, tol: 1e-4,
    note: 'hand. The published F 3,399.71 MSTB confirms Bw = 1.0. Undersaturated: Rs = Rsi, so Eo = Bo − Boi' },
  { id: 'L3-MB-EFW', what: 'Efw at the last step from the published Eo + Efw = 0.011786', input: { EoPlusEfw: 0.011786, Eo: 0.0068, Boi: 1.3102, dp: 497 },
    expected: { Efw: 0.004986, lumped_per_psi: 7.657e-6, N_lastPoint_mmstb: 288.453 }, tol: { Efw: 1e-6, lumped_per_psi: 1e-9, N_lastPoint_mmstb: 1e-3 },
    note: 'hand: Efw = Boi·(cw·Swi + cf)/(1 − Swi)·Δp → lumped (cw·Swi + cf)/(1 − Swi) = 7.657e-6 1/psi; F/(Eo+Efw) at the last point = 288.45 MMSTB (not the answer)' },
  { id: 'L3-MB-N', what: 'best straight line through the origin over all 13 steps', input: '13 rows of the course notes (not all extracted)', expected: null, published: { N_mmstb: 257 },
    note: 'expected:null — cw / cf / Swi and the regression form (origin-constrained least squares vs free intercept) not yet sourced (O2 / O11); provisional until then' },
  { id: 'L3-MB-PZ', what: 'volumetric dry gas p/z straight line on synthetic exact data', input: { pi_psia: 3000, zi: 0.85, G_bscf: 10, rows: 'p/z = (pi/zi)·(1 − Gp/G) at Gp = 0, 2.5, 5 bscf' },
    expected: { G_bscf: 10, intercept_psia: 3529.4118 }, tol: 1e-6, note: 'hand: pi/zi = 3000/0.85; a synthetic self-consistency case (no published example → provisional)' },
];

module.exports = { VERSION, SPEC_FIELDS, PLAN_FIELDS, DESIGN_CASES, MB_FIELDS, MB_CASES,
  REGISTRATION: {
    tools: "PRiSM_toolCatalogueExtra.push({id:'design', fn:'PRiSM_renderDesignTool', group:'Plan', title:'Test programme', sub:'Durations from objectives', modes:'*'}) and {id:'matbal', fn:'PRiSM_renderMatbalTool', group:'Analysis', title:'Material balance', sub:'In-place volume check', modes:'*'} (shape of 37: {id, fn, group, title, sub, modes})",
    panel: "PRiSM_registerTabPanel(2, {id:'prism_mb', title:'Material balance', order:60, when, render})",
    report: "PRiSM_reportSectionsExtra (frozen hook in 36, L7): {id:'design'|'matbal', title, order, when(), blocks()}",
    storage: "33 STATE_FIELDS gains 'design' and 'matbal' (lead, Wave 0); 29 PRISM_KEYS unchanged (they travel inside wts_prism_state)"
  } };
