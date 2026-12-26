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
  // ── end gaslift, gasdeliv, oilipr ──
  // ── welldyn (lane E1) ──
  // ── end welldyn ──
  // ── buildup (lane E2) ──
  { route: 'buildup', at: /^page\./, reason: 'the page itself: six tabs, short names of the fields, one tab at a time. Report, tables, files and stored values are compared above', section: '4.6' },
  { route: 'buildup', at: /^model\.(results|inputs)\..*\.(w|h)$/, reason: 'the charts have the size of their box on the screen; until 6.4 every one was 720 x 300, stretched', section: '4.6' },
  { route: 'project', at: /wts_buildup_state\.(uiSel\.demo|touched\.bu_(pb|rs))|wts_page_buildup\.f\.bu_(pb|rs)/, reason: 'what an example has set is remembered, so that own data (or the next example) takes it out again', section: '4.6' },
  // ── end buildup ──
];
