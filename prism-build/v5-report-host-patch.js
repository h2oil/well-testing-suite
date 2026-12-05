#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════
// v5-report-host-patch.js — release 5.0 host edits of lane L7: report model section types (RT_TYPES / RT_BUILTIN), WTS_report.fingerprint / canonicalModel, Check report, snapshot ctx, CSV cell rule (docs/V5-PLAN.md §3.7, §4.7).
// WAVE-0 SKELETON: EDITS is empty (the lane fills it). Same contract as help-host-patch.js: every edit is anchored on stable text
// (never a line number), guarded by a done marker (/* v5-report-host-patch:Rn */) so a second run changes nothing, keeps the file's line
// endings, and its anchors are disjoint from every other host patch (tests/v5-patches.test.js applies the five patches in the fixed
// order of docs/V5-PLAN.md §5.3 and the three v5 patches in reverse, and compares).
// Edit shape: { id: 'R1', marker: '/* v5-report-host-patch:R1 */', steps: [{ find: 'exact anchor text (once)', replace: 'text incl. the marker' }] }
//
//   node prism-build/v5-report-host-patch.js            dry run (never writes)
//   node prism-build/v5-report-host-patch.js --apply    patch well-testing-app.html in place (integrator only)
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
  if (bad.length) throw new Error('[v5-report-host-patch] ' + bad.map((x) => x.id + ': ' + x.detail).join('; '));
  return r.out;
}
function main(argv) {
  argv = argv || process.argv.slice(2);
  const html = fs.readFileSync(DEFAULT_HTML, 'utf8');
  const { out, report } = patchReport(html);
  console.log('[v5-report-host-patch] ' + (argv.includes('--apply') ? '' : 'CHECK (dry run) ') + DEFAULT_HTML + ' — ' + EDITS.length + ' edit(s)');
  report.forEach((r) => console.log('  ' + r.status.padEnd(9) + r.id + (r.detail ? '  ' + r.detail : '')));
  if (report.some((r) => r.status === 'anchor')) { process.exitCode = 1; return 1; }
  if (argv.includes('--apply') && out !== html) fs.writeFileSync(DEFAULT_HTML, out);
  return 0;
}
if (require.main === module) main();
module.exports = { EDITS, patch, patchReport, main };
