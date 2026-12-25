// ui-check.js --compare: the differences between the old page and the new one that are wanted (docs/UI-PLAN.md 8.1; section 2, R2).
// One line each: { route: 'x' | '*', at: RegExp on "part path" of the difference, reason, section }. An entry without reason or section fails the run.
// One marked block per route (7.4): a lane changes only the blocks of its own routes.
'use strict';
module.exports = [
  // ── shared ──
  { route: 'home', at: /^page\.lines(\.|$)/, reason: 'the Job card is the job line now: it has no heading, a page without results is named in the line', section: '3.14' },
  // ── simulator ── (one text, no number: the pressure drop over LCV-201 follows 1,5 as all other numbers do, 173.4 -> 173,4 kPa)
  { route: 'wts', at: /^(model\.results\.1|json\.results\.0)\.items\.9\.value$/, reason: 'the pressure drop over LCV-201 follows 1,5', section: '4.1' },
  { route: 'wts', at: /^(fingerprint|run\.(outputs|run|shown)|csv@\d+)$/, reason: 'hashes and CSV of that text', section: '4.1' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.wts\.results\.0\.items\.9\.value$/, reason: 'the kept report of the simulator page holds that text', section: '4.1' },
  { route: 'wts', at: /^page\.lines(\.|$)/, reason: 'an empty heading for the new pictures moves the list of lines on the page by one; the values are compared in model, csv and json', section: '4.1' },
  // ── historian ──
  { route: 'historian', at: /^page\.fields\.3$/, reason: 'the list "Values in" says Field like the Units menu, before Imperial', section: '3.9' },
];
