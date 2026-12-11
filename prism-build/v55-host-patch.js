#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════
// v55-host-patch.js — release 5.5 host edits of lane 5.5/L3 (docs/V5X-PLAN.md 55-D10, §5.5-6 lane 5.5/L3): the page-header button
// #pgExplainBtn ("Why?", aria-label "Explain this result") right after #pgHelpBtn plus its CSS (E1), and one line next to the help-host-patch
// H3 call WTS_help.syncHeader(page) in render() that calls WTS_explain.syncHeader(page) (E2). Nothing else in the host changes.
// Lane 5.5/L3: EDITS = PLANNED (the text as planned at Wave 0; the anchors are frozen). The button stays hidden until WTS_explain.syncHeader
// (49-calc-explain.js) finds something to explain on the page (rule X-HAS); F1 stays Help. tests/v55-patch.test.js V55P3 and explain.test.js.
// Anchors (re-check R55-C9, recorded in the plan's 5.5 Wave-0 record): all three are text that help-host-patch.js H3 itself writes (the button
// tag, the .pg-help[hidden] CSS line, the syncHeader line); each occurs once in the fully patched host and no later patch (wts, v5-report,
// v5-shell, v5-calc, v51-xlsx, v51-tpl, v53) touches it. Consequence: once v55 is applied, help H3 can be reversed only after v55
// (harness unpatchedHtml reverses in reverse order, so unpatchedHtml(['help', 'v55']) works and unpatchedHtml(['help']) alone does not).
// Same contract as help-host-patch.js: every edit is anchored on stable text (never a line number), guarded by a done marker so a second run
// changes nothing, keeps the file's line endings. Applied last in the fixed order (docs/V5X-PLAN.md X-D8, XR-5).
// Edit shape: { id: 'E1', marker: '<!--v55-host-patch:E1-->', steps: [{ find: 'exact anchor text (once)', replace: 'text incl. the marker' }] }
//
//   node prism-build/v55-host-patch.js            dry run (never writes)
//   node prism-build/v55-host-patch.js --apply    patch well-testing-app.html in place (integrator only)
// require()-able: { EDITS, PLANNED, ANCHOR_E1, ANCHOR_E1_CSS, ANCHOR_E2, patch(html) → html, patchReport(html) → {out, report}, main }.
// ════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const DEFAULT_HTML = path.join(__dirname, '..', 'well-testing-app.html');

// Frozen anchors (tests check each occurs once in the fully patched host and that no other patch after help writes or replaces it).
const ANCHOR_E1 = '<button type="button" id="pgHelpBtn" class="pg-help" aria-label="Help for this page" title="Help for this page (F1)" hidden>?</button>';
const ANCHOR_E1_CSS = '        .pg-help[hidden] { display: none; }\n';
const ANCHOR_E2 = "    try { if(window.WTS_help && typeof window.WTS_help.syncHeader === 'function') window.WTS_help.syncHeader(page); } catch(e) {}   /* help-host-patch:H3 */\n";

// The planned edits (55-D10). The lane copies them into EDITS; the button stays hidden until WTS_explain.syncHeader shows it.
const MARK_E1 = '<!--v55-host-patch:E1-->', MARK_E2 = '/* v55-host-patch:E2 */';
const PLANNED = [
  { id: 'E1', marker: MARK_E1, steps: [
    { find: ANCHOR_E1, replace: ANCHOR_E1 + MARK_E1 + '<button type="button" id="pgExplainBtn" class="pg-help pg-explain" aria-label="Explain this result" title="Explain this result" hidden>Why?</button>' },
    { find: ANCHOR_E1_CSS, replace: ANCHOR_E1_CSS + '        .pg-help.pg-explain { width: auto; border-radius: 14px; padding: 0 8px; font-size: 12px; }   /* v55-host-patch:E1 */\n' },
  ] },
  { id: 'E2', marker: MARK_E2, steps: [
    { find: ANCHOR_E2, replace: ANCHOR_E2 + "    try { if (window.WTS_explain && typeof window.WTS_explain.syncHeader === 'function') window.WTS_explain.syncHeader(page); } catch (e) {}   " + MARK_E2 + '\n' },
  ] },
];
const EDITS = PLANNED;

const count = (s, sub) => { let n = 0, i = 0; while ((i = s.indexOf(sub, i)) !== -1) { n++; i += sub.length; } return n; };
function patchReport(html, edits) {
  const crlf = html.includes('\r\n');
  const eol = (s) => (crlf ? s.replace(/\r?\n/g, '\r\n') : s);
  let out = html;
  const report = [];
  for (const e of (edits || EDITS)) {
    if (out.includes(e.marker)) { report.push({ id: e.id, status: 'already' }); continue; }
    const probs = [];
    for (const s of e.steps) { const n = count(out, eol(s.find)); if (n !== 1) probs.push('anchor found ' + n + '× : ' + s.find.split('\n')[0].slice(0, 70)); }
    if (probs.length) { report.push({ id: e.id, status: 'anchor', detail: probs.join(' | ') }); continue; }
    for (const s of e.steps) out = out.replace(eol(s.find), () => eol(s.replace));
    report.push({ id: e.id, status: 'applied' });
  }
  return { out, report };
}
function patch(html, edits) {
  const r = patchReport(html, edits);
  const bad = r.report.filter((x) => x.status === 'anchor');
  if (bad.length) throw new Error('[v55-host-patch] ' + bad.map((x) => x.id + ': ' + x.detail).join('; '));
  return r.out;
}
function main(argv) {
  argv = argv || process.argv.slice(2);
  const html = fs.readFileSync(DEFAULT_HTML, 'utf8');
  const { out, report } = patchReport(html);
  console.log('[v55-host-patch] ' + (argv.includes('--apply') ? '' : 'CHECK (dry run) ') + DEFAULT_HTML + ' — ' + EDITS.length + ' edit(s)');
  report.forEach((r) => console.log('  ' + r.status.padEnd(9) + r.id + (r.detail ? '  ' + r.detail : '')));
  if (report.some((r) => r.status === 'anchor')) { process.exitCode = 1; return 1; }
  if (argv.includes('--apply') && out !== html) fs.writeFileSync(DEFAULT_HTML, out);
  return 0;
}
if (require.main === module) main();
module.exports = { EDITS, PLANNED, ANCHOR_E1, ANCHOR_E1_CSS, ANCHOR_E2, patch, patchReport, main };
