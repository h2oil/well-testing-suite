// Release 5.0 — lane L8 (job workbench, installable web app, close-out) — FROZEN contract fixture (docs/V5-PLAN.md §3.8, §4.8).
// tol: ABSOLUTE, in the unit of each expected value (a number applies to every numeric field; an object gives per-field values); codes / lists
// use tol 0. Thresholds marked "target" are set from the lane's own measurement and recorded in docs/V5-PLAN.md §10 before they are frozen.
'use strict';

const VERSION = 'v5-l8-3';   // v5-l8-3 (6.3, docs/UI-PLAN.md 3.2): the commands are those of the header (WTS_header.table), fields of the open page in the palette, units / numbers / site pressure in the Units menu. Before: v5-l8-2 (Wave 0, plan §10.0): settings-key classes pinned, site atmospheric pressure in the Settings view

// Page status (registry flag, optional, read by the job dashboard and the palette). Plug-in entries add status(); host routes get a
// generic status from the report snapshot time (wts_report_snapshots) through the shell patch.
const STATUS_FIELDS = { state: "'empty' | 'inputs' | 'result' | 'stale' | 'warn'", at: 'ISO time of the last result or null', text: 'plain ≤ 80', next: "{route, label} | null (next-step link)" };
// Job dashboard model (renderHome patch): active well (WTS_wells.active()), job phase timeline from WTS_testlog.periods(), page chips.
const DASH_FIELDS = { well: '{id, name}', phases: '[{id, kind, t0, t1, stable}] (testlog periods; empty without L1)', pages: '[{route, title, status: STATUS}]', report: '{lastExport: ISO|null, fingerprint: hex16|null}' };
// Command palette (Ctrl/Cmd+K; a header button on touch). One index with the sidebar search (critic A5): pages, hub members, actions.
const PALETTE_ITEM = { id: 'text', kind: "'page' | 'action' | 'well' | 'field' (a field of the open page: its label without the unit, and its tab or heading)", label: 'text', keywords: '[text]', run: 'fn() — nav(route) or the action' };
const ACTIONS = ['save', 'saveAs', 'open', 'new', 'pdf', 'workbook', 'charts', 'csv', 'json', 'copy', 'quickReport', 'templates', 'switchWell', 'newWell', 'renameWell', 'compareWells', 'fieldUnits', 'metric', 'units', 'standard', 'patm', 'decimalComma', 'menu', 'analyse', 'settings', 'helpPage', 'help'];
const KEY_RULES = ['Ctrl/Cmd+K opens; Esc closes; it never takes Ctrl+Z / Ctrl+Y (PRiSM undo) or Ctrl+S (save)', 'combobox ARIA pattern (role=combobox, listbox, aria-activedescendant)', 'html.ios-app safe-area padding rule in ios-styles.css'];
// Settings view (header overlay, no sidebar row): units, base conditions, decimal comma, storage use (WTS_store.usage()), persist()
// on a button press, consent, cloud on / off (web only, inside ACCT markers), delete all data (two-step confirm).
const SETTINGS_KEYS = { reused: ['wts_unit_system', 'wtspref_decimal_comma', 'wtspref_analytics_consent', 'wtspref_cloud_off', 'wts_base_conditions', 'wts_metric_gas_basis', 'wts_site_patm'], new: ['wtspref_backup_nudge_at (ISO, the last nudge; a nudge only on save / visibility change, never a timer)'] };
// Key classes (frozen at Wave 0, plan §11.3): 'device' = a preference, never in project files, survives New / Open; 'job' = a project key shared
// by every well (29-multiwell JOB_KEYS), replaced by Open, cleared by New; 'well' = a project key swapped per well. The Settings view shows the
// class next to each control ("this device" / "this project").
const KEY_CLASS = {
  wts_unit_system: 'device', wtspref_decimal_comma: 'device', wtspref_analytics_consent: 'device', wtspref_cloud_off: 'device', wtspref_backup_nudge_at: 'device',
  wts_base_conditions: 'job', wts_metric_gas_basis: 'job (was per well up to 4.8.1 — crosscut-48-04; a parked well\'s copy is ignored on switch)', wts_site_patm: 'job (new at Wave 0; WTS_baseConditions.patm)',
  wts_wells_meta: 'job', wts_report_templates: 'job', wts_base_auto: 'well (marks of the auto-filled base fields per page; pages are per well)'
};
// Installable (web only): manifest.webmanifest (name, short_name, start_url './well-testing-app.html', display 'standalone', icons 192 / 512 /
// maskable 512, file_handlers for .h2oilproj and .wdrun where supported), link tag stripped from the iOS bundle by sync-from-main.js,
// allow-listed and served with the right type by publish-site.js. "Offline ready" = sw.js reports the shell cached.
const CASES = [
  { id: 'L8-NAV', what: 'sidebar rows ≤ 8 per group; Well Test & Flowlines 6 → 7 with testlog after wts', input: null, expected: { wellTestRows: 7 }, tol: 0 },
  { id: 'L8-PAL-1', what: 'palette finds a hub member by keyword and navigates', input: { query: 'deliverab' }, expected: { first: 'gasdeliv' }, tol: 0 },
  { id: 'L8-PAL-KEYS', what: 'Ctrl+Z inside PRiSM still undoes with the palette closed and open', input: null, expected: null, note: 'behaviour' },
  { id: 'L8-IOS-STRIP', what: 'www/index.html has no manifest link; acct-ios checks still pass', input: null, expected: null, note: 'sync test' },
  { id: 'L8-PUBLISH', what: 'publish-site.js --check passes with manifest + icons allow-listed', input: null, expected: null },
  { id: 'L8-STALE', what: 'stale chip on a dependant after a Client & Well Info / C1 well / base-condition change (event-driven, never changes an input)', input: 'change PRiSM_setWell q', expected: { state: 'stale' }, tol: 0 },
];
module.exports = { VERSION, STATUS_FIELDS, DASH_FIELDS, PALETTE_ITEM, ACTIONS, KEY_RULES, SETTINGS_KEYS, KEY_CLASS, CASES,
  REGISTRY: "WTS_calcRegistry.<key>.status = function () { return STATUS; } (optional; additive to the plug-in contract)",
  HOST_PATCHES: { 'v5-shell-host-patch.js': 'renderHome, header palette / settings buttons, nav search index, manifest link, page status for host routes', 'v5-calc-host-patch.js': 'host calculator minors B1 / B3 / C41 (calc-g* and metering tests in the gate)' } };
