// Release 5.0 — lane L7 (Reports 2.0) — FROZEN contract fixture (docs/V5-PLAN.md §3.7, §4.7).
// tol: ABSOLUTE, in the unit of each expected value (a number applies to every numeric field; an object gives per-field values); codes / lists
// use tol 0. Thresholds marked "target" are set from the lane's own measurement and recorded in docs/V5-PLAN.md §10 before they are frozen.
'use strict';

const VERSION = 'v5-l7-1';

// New report section types (host RT_TYPES / RT_BUILTIN through prism-build/v5-report-host-patch.js; each renders into the
// existing report model of collectPageReport: sections [{title, items:[{type:'kv'|'note'|'table'|'img', …, kind}]}]).
const SECTION_TYPES = {
  readings: { label: 'Test data sheet (readings)', source: 'WTS_testlog.reportModel(opts) → {head:[…], rows:[[…]], units:[…]}', options: '{every: n rows | "period-ends"}' },
  periods: { label: 'Flow periods and stabilised rates', source: 'WTS_testlog.periods() (PERIOD of _v5-l1-shapes.js)', columns: 'Period, kind, start, end, oil, gas, water, GOR, cum oil, cum gas, stable, ±U95 oil, ±U95 gas' },
  uncert: { label: 'Rate uncertainty', source: 'WTS_state.uncert (BUDGET rows of _v5-l2-shapes.js)' },
  objectives: { label: 'Objectives and results', source: 'PRiSM_design plan objectives (L3) vs achieved (testlog periods, PRiSM fit)' },
  samples: { label: 'Samples', source: 'testlog sampling events {id, kind, t, sepAtSample}' },
  quality: { label: 'Data quality', source: 'WTS_testlog.validate() findings + PRiSM data checks' },
  signoff: { label: 'Prepared / checked / approved', source: 'WTS_audit sign-off record' },
  prismExtra: { label: 'PRiSM additions', source: 'PRiSM_reportSectionsExtra (hook added to 36 at Wave 0; L3 / L4 register design, matbal, rtaMatch)' }
};
const DOC_FIELDS = { docNo: 'text ≤ 40', rev: 'text ≤ 8', company: 'text ≤ 80', logo: 'data:image/png|jpeg ≤ 200 kB (existing _safeImgSrc)', pageSize: "'A4' | 'Letter'", toc: 'boolean', numbered: 'boolean' };
const SIGNOFF_FIELDS = { role: "'prepared' | 'checked' | 'approved'", initials: 'text ≤ 8 (O7 default: no full names)', at: 'ISO time', fingerprint: 'report fingerprint at signing', note: 'text ≤ 200' };
// Journal entry (WTS_audit, project-wide, chain-hashed like WTS_buildup.store audit; key wts_audit_journal; ≤ 500 entries / 200 kB, fold oldest).
const JOURNAL_FIELDS = { seq: 'integer', at: 'ISO time', kind: "'save'|'open'|'report'|'signoff'|'import'|'note'", route: 'route|null', text: '≤ 200', prev: 'previous entry hash', hash: 'hash16(prev + canon(entry without hash))' };
// Fingerprint (R-FP, frozen): SHA-256 (crypto.subtle) over canon(model) where model = the report model with every numeric value taken in
// canonical imperial units (WTS_units.runCanonical) and number text through WTS_numFormat with the option off — so the unit system and
// the decimal comma never change it. Shown as 16 hex characters in the footer; "Check report" says "unchanged since export" or
// "changed since export" — edit detection, never a tamper-proof or e-record claim. Without crypto.subtle: hash16 fallback, labelled.
const CASES = [
  { id: 'L7-FP-UNITS', what: 'same report in Imperial and Metric → same fingerprint', input: 'aga3 page defaults', expected: null, note: 'equality, not a value' },
  { id: 'L7-FP-COMMA', what: 'decimal comma on / off → same fingerprint', input: 'aga3 page defaults', expected: null, note: 'equality' },
  { id: 'L7-FP-EDIT', what: 'one changed digit → different fingerprint and "changed since export"', input: 'aga3 result 116189 → 116188', expected: null, note: 'inequality' },
  { id: 'L7-J-CHAIN', what: 'journal edit detection: change one entry text → verify() reports brokenAt = that seq', input: '5 entries', expected: { brokenAt: 3 }, tol: 0 },
  { id: 'L7-DOCX', what: '.docx unzips and parses: [Content_Types].xml, word/document.xml with the numbered headings, a table per period table, footer with the fingerprint', input: 'final template on the L1 fixture job', expected: null, note: 'structure test; stored ZIP via WTS_modbusBridgeSetup.zip / crc32 looked up at call time' },
  { id: 'L7-XLSX', what: '.xlsx of result tables uses the existing lazy, hash-pinned spreadsheet library path (PRiSM_loadXLSX) — one writer only (critic A3)', input: 'periods table', expected: null, note: 'harness: library stub; the historian path unchanged' },
  { id: 'L7-SNAP-ID', what: 'existing report snapshots unchanged for every page without the new sections', input: 'Quick Report all / daily / final templates on the 4.8 tree', expected: null, note: 'identity of collectPageReport models (snapshot tests first, before any edit)' },
];
module.exports = { VERSION, SECTION_TYPES, DOC_FIELDS, SIGNOFF_FIELDS, JOURNAL_FIELDS, CASES,
  API: {
    'WTS_docx.build(model, docOpts) → Uint8Array': '49-calc-docx.js (data module, no page)',
    'WTS_audit.append(entry) / list() / verify() / chainHash()': '49-calc-audit.js; generalises the Build-up recipe, reads PRiSM_autoInterp.canon / hash16 at call time',
    'WTS_report.fingerprint(model) → Promise<{hex16, full, algo:"sha256"|"hash16"}>': 'host patch',
    'PRiSM_reportSectionsExtra (array)': '{id, title, order, when(), blocks() → report-model items}'
  },
  STORAGE: { doc: 'wtspref_report_doc (device: company, logo, page size)', job: 'wts_report_job (docNo, rev, objectives — travels in project files)', journal: 'wts_audit_journal' } };
