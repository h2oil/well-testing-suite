// ui-check.js --compare: the differences between the old page and the new one that are wanted (docs/UI-PLAN.md 8.1; section 2, R2).
// One line each: { route: 'x' | '*', at: RegExp on "part path" of the difference, reason, section }. An entry without reason or section fails the run.
// One marked block per route (7.4): a lane changes only the blocks of its own routes.
'use strict';
module.exports = [
  // ── schematic ──
  // the page as it is read (fields and lines in sight), nothing else: report, record, CSV, JSON, run hashes and project file stay equal
  { route: 'schematic', at: /^page(\.|:)/, reason: 'new page: Well data and Report are tabs, the six tiles became the facts line and the checks, tools stand in menus', section: '4.2' },
  // ── end schematic ──
];
