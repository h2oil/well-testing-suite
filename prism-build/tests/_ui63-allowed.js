// ui-check.js --compare: the differences between the old page and the new one that are wanted (docs/UI-PLAN.md 8.1; section 2, R2).
// One line each: { route: 'x' | '*', at: RegExp on "part path" of the difference, reason, section }. An entry without reason or section fails the run.
// One marked block per route (7.4): a lane changes only the blocks of its own routes.
'use strict';
// `text` (a RegExp, optional) must fit the old and the new text of the difference.
// A part that only the new file has: { added: its first line, until: the first line after it } in place of `at`.
// The old page is that of release 6.4 (807ed40). The entries of 6.4 against 6.3 stand in the history of this file (tag of the commit 807ed40).
module.exports = [
  // ── wellperf (lane C1) ──
  // ── end wellperf ──
  // ── gaslift, gasdeliv, oilipr (lane C2) ──
  // every number, label and unit of the report, the CSV and JSON tables and the project file is equal; only the size of the plot and the page as it is read differ
  { route: 'gaslift', at: /^page\./, reason: 'what stands on the page is the new form itself: strip, answers, small tabs, notes in a fold. The values are compared by model, csv, json and project', section: '4.4' },
  { route: 'gasdeliv', at: /^page\./, reason: 'what stands on the page is the new form itself: answers, test points first, table and notes in a view of their own', section: '4.4' },
  { route: 'oilipr', at: /^page\./, reason: 'what stands on the page is the new form itself: answers, test points first, table and notes in a view of their own', section: '4.4' },
  { route: 'gaslift', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the plot of the report has the size and the sharpness it has on the page, which is the height left on the screen (it was 600 x 420)', section: '3.9, 4.4' },
  { route: 'gasdeliv', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the plot of the report has the size it has on the page, which is the height left on the screen (it was 600 x 340)', section: '3.9, 4.4' },
  { route: 'oilipr', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the plot of the report has the size it has on the page, which is the height left on the screen (it was 600 x 340)', section: '3.9, 4.4' },
  // ── end gaslift, gasdeliv, oilipr ──
  // ── welldyn (lane E1) ──
  // ── end welldyn ──
  // ── buildup (lane E2) ──
  // ── end buildup ──
];
