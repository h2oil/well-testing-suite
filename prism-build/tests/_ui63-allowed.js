// ui-check.js --compare: the differences between the old page and the new one that are wanted (docs/UI-PLAN.md 8.1; section 2, R2).
// One line each: { route: 'x' | '*', at: RegExp on "part path" of the difference, reason, section }. An entry without reason or section fails the run.
// One marked block per route (7.4): a lane changes only the blocks of its own routes.
'use strict';
module.exports = [
  // ── shared ──
  { route: 'home', at: /^page\.lines(\.|$)/, reason: 'the Job card is the job line now: it has no heading, a page without results is named in the line', section: '3.14' },
];
