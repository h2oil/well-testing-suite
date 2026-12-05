#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════
// v51-xlsx-host-patch.js — release 5.1 host edits of lane 5.1/L1 (docs/V5X-PLAN.md §5.1-4): the Workbook button in #exportBtns (after the JSON button), window.exportPageXLSX, window.WTS_reportModel {page, job, stored}, the canvas.__wtsSeries stash in drawLineChart (beside its __chartSummary call) and the series:true option of _chartItem / collectPageReport (C51-3), and the OD51-1 redirect of the 5.0 result-table .xlsx (__v5ExportXLSX) to WTS_xlsx.
// WAVE-0 SKELETON: EDITS is empty (the lane fills it). Same contract as help-host-patch.js: every edit is anchored on stable text
// (never a line number), guarded by a done marker (/* v51-xlsx-host-patch:Xn */) so a second run changes nothing, keeps the file's line
// endings, and its anchors are disjoint from every other host patch (tests/v5-patches.test.js applies the five 5.0 patches in the fixed
// order of docs/V5-PLAN.md §5.3, then the two v51 patches in both orders (docs/V5X-PLAN.md X-D8), and compares).
// Edit shape: { id: 'X1', marker: '/* v51-xlsx-host-patch:X1 */', steps: [{ find: 'exact anchor text (once)', replace: 'text incl. the marker' }] }
//
//   node prism-build/v51-xlsx-host-patch.js            dry run (never writes)
//   node prism-build/v51-xlsx-host-patch.js --apply    patch well-testing-app.html in place (integrator only)
// require()-able: { EDITS, patch(html) → html, patchReport(html) → {out, report}, main }.
// ════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const DEFAULT_HTML = path.join(__dirname, '..', 'well-testing-app.html');

const EDITS = [];

const count = (s, sub) => { let n = 0, i = 0; while ((i = s.indexOf(sub, i)) !== -1) { n++; i += sub.length; } return n; };
function patchReport(html) {
  const crlf = html.includes('\r\n');
  const eol = (s) => (crlf ? s.replace(/\r?\n/g, '\r\n') : s);
  let out = html;
  const report = [];
  for (const e of EDITS) {
    if (out.includes(e.marker)) { report.push({ id: e.id, status: 'already' }); continue; }
    const probs = [];
    for (const s of e.steps) { const n = count(out, eol(s.find)); if (n !== 1) probs.push('anchor found ' + n + '× : ' + s.find.split('\n')[0].slice(0, 70)); }
    if (probs.length) { report.push({ id: e.id, status: 'anchor', detail: probs.join(' | ') }); continue; }
    for (const s of e.steps) out = out.replace(eol(s.find), () => eol(s.replace));
    report.push({ id: e.id, status: 'applied' });
  }
  return { out, report };
}
function patch(html) {
  const r = patchReport(html);
  const bad = r.report.filter((x) => x.status === 'anchor');
  if (bad.length) throw new Error('[v51-xlsx-host-patch] ' + bad.map((x) => x.id + ': ' + x.detail).join('; '));
  return r.out;
}
function main(argv) {
  argv = argv || process.argv.slice(2);
  const html = fs.readFileSync(DEFAULT_HTML, 'utf8');
  const { out, report } = patchReport(html);
  console.log('[v51-xlsx-host-patch] ' + (argv.includes('--apply') ? '' : 'CHECK (dry run) ') + DEFAULT_HTML + ' — ' + EDITS.length + ' edit(s)');
  report.forEach((r) => console.log('  ' + r.status.padEnd(9) + r.id + (r.detail ? '  ' + r.detail : '')));
  if (report.some((r) => r.status === 'anchor')) { process.exitCode = 1; return 1; }
  if (argv.includes('--apply') && out !== html) fs.writeFileSync(DEFAULT_HTML, out);
  return 0;
}
if (require.main === module) main();
module.exports = { EDITS, patch, patchReport, main };
