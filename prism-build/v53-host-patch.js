#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════
// v53-host-patch.js — release 5.3 host edit of lane 5.3/L1 (docs/V5X-PLAN.md §5.3.6): B1 mounts the "Circulation hydraulics" card on the
// host Bottoms Up page. Planned edit (the lane fills EDITS): anchor = the line `loadInputs('bottomsup',['bu_q','bu_vol']);` inside
// renderBottomsUp (it occurs once in the fully patched host — v53-patch.test.js V53P1), marker /* v53-host-patch:B1 */, appended text
// `if (window.WTS_circUi && window.WTS_circUi.mount) window.WTS_circUi.mount(body);`. Nothing else in the host changes
// (__UNIT_RECALC.bottomsup keeps calcBottomsUp only).
// Lane 5.3/L1 filled EDITS with B1 (one step, anchored on ANCHOR_B1). Same contract as help-host-patch.js: every edit is anchored on stable text
// (never a line number), guarded by a done marker (/* v53-host-patch:B1 */) so a second run changes nothing, keeps the file's line
// endings, and its anchor is disjoint from every other host patch (tests/v53-patch.test.js applies the two existing patches and the three
// 5.0 scripts in their fixed order (docs/V5X-PLAN.md X-D8), then the v51 pair in either order, then v53 (XR-5), and compares).
// Edit shape: { id: 'B1', marker: '/* v53-host-patch:B1 */', steps: [{ find: 'exact anchor text (once)', replace: 'text incl. the marker' }] }
//
//   node prism-build/v53-host-patch.js            dry run (never writes)
//   node prism-build/v53-host-patch.js --apply    patch well-testing-app.html in place (integrator only)
// require()-able: { EDITS, ANCHOR_B1, patch(html) → html, patchReport(html) → {out, report}, main }.
// ════════════════════════════════════════════════════════════════════
'use strict';
const fs = require('fs');
const path = require('path');
const DEFAULT_HTML = path.join(__dirname, '..', 'well-testing-app.html');

// The planned B1 anchor (frozen in the plan; tests check it occurs once and is disjoint from every other host patch's anchors).
const ANCHOR_B1 = "loadInputs('bottomsup',['bu_q','bu_vol']);";
const MARK_B1 = '/* v53-host-patch:B1 */';
const LINE_B1 = 'if (window.WTS_circUi && window.WTS_circUi.mount) window.WTS_circUi.mount(body);';
const EDITS = [
  // B1 (lane 5.3/L1): mount the Circulation hydraulics card (49-calc-circ.js) after the legacy Bottoms Up grid, once the legacy inputs are loaded.
  { id: 'B1', marker: MARK_B1, steps: [{ find: ANCHOR_B1, replace: ANCHOR_B1 + ' ' + MARK_B1 + ' ' + LINE_B1 }] },
];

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
  if (bad.length) throw new Error('[v53-host-patch] ' + bad.map((x) => x.id + ': ' + x.detail).join('; '));
  return r.out;
}
function main(argv) {
  argv = argv || process.argv.slice(2);
  const html = fs.readFileSync(DEFAULT_HTML, 'utf8');
  const { out, report } = patchReport(html);
  console.log('[v53-host-patch] ' + (argv.includes('--apply') ? '' : 'CHECK (dry run) ') + DEFAULT_HTML + ' — ' + EDITS.length + ' edit(s)');
  report.forEach((r) => console.log('  ' + r.status.padEnd(9) + r.id + (r.detail ? '  ' + r.detail : '')));
  if (report.some((r) => r.status === 'anchor')) { process.exitCode = 1; return 1; }
  if (argv.includes('--apply') && out !== html) fs.writeFileSync(DEFAULT_HTML, out);
  return 0;
}
if (require.main === module) main();
module.exports = { EDITS, ANCHOR_B1, patch, patchReport, main };
