// ui-check.js --compare: the differences between the old page and the new one that are wanted (docs/UI-PLAN.md 8.1; section 2, R2).
// One line each: { route: 'x' | '*', at: RegExp on "part path" of the difference, reason, section }. An entry without reason or section fails the run.
// One marked block per route (7.4): a lane changes only the blocks of its own routes.
'use strict';
// `text` (a RegExp, optional) must fit the old and the new text of the difference.
module.exports = [
  // ── prism (lanes B1, B2) ──
  { route: 'prism', at: /^exports\.(pdf|copy|json|report)\./, text: /(shows|is consistent with) a |Confidence (in this interpretation )?is /, section: '4.3', reason: 'the interpretation says at most "medium", with the reason in the same sentence, while k and S rest on a typical value that nobody entered or the data do not determine a result; the verb of its first sentence goes with that word. No number changes' },
  { route: 'project', at: /^project\.prism\.interp\.(narrative|confidence)/, section: '4.3', reason: 'the same sentence in the saved interpretation' },
  { route: 'project', at: /^project\.(prism|storage\.keys\.wts_prism_state)\.(tab|step|periodFlags|branches)/, section: '4.3', reason: 'the tool opens every small tab of the new page and none of the old one, which has none: the last one stays open, and looking at Flow periods and Saved fits leaves their empty lists, as in the old page' },
  { route: 'project', at: /^project\.(prism|storage\.keys\.wts_prism_state)\.dfit\.(sandbox|report)$/, section: '4.3', reason: 'the tool opens Leak-off model and Report of a DFIT on the new page only (small tabs of the kit); both write their defaults when they are shown, as in the old page' },
  // ── shared ──
  { route: 'home', at: /^page\.lines(\.|$)/, reason: 'the Job card is the job line now: it has no heading, a page without results is named in the line', section: '3.14' },
];
