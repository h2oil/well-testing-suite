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
  { route: 'welldyn', at: /^page(\.|:)/, section: '4.5', reason: 'the page as it is read is the new form itself: three tabs, the driving values in the strip, short names on the tiles. The values are compared by state, model, csv, json, run hashes and project; label and unit of every field by the report' },
  { route: 'welldyn', at: /^state\.f\.(wd_foam|wd_glq|wd_hz)$/, section: '4.5', reason: 'until 6.4 these boxes held a number that was never set on the well (1000 ppm, 600 Mscf/d, 60 Hz as they opened); the strip shows and stores what the well has: 0 ppm = no foamer, empty on a well without that lift. No result reads them' },
  { route: 'welldyn', at: /^state\.f\.(wd_speed|wd_tabsel)$/, section: '4.5', reason: 'the speed is a switch and the charts are small tabs on every device: both are kept per device (wtspref_wd_speed, wtspref_wd_tab) as before, not in the record of the page' },
  { route: 'project', at: /^project\.storage\.keys\.wts_page_welldyn\.f\.(wd_foam|wd_glq|wd_hz|wd_speed|wd_tabsel)$/, section: '4.5', reason: 'the same five boxes of the page record, in the project file' },
  // ── end welldyn ──
  // ── buildup (lane E2) ──
  // ── end buildup ──
];
