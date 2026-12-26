// ui-check.js --compare: the differences between the old page and the new one that are wanted (docs/UI-PLAN.md 8.1; section 2, R2).
// One line each: { route: 'x' | '*', at: RegExp on "part path" of the difference, reason, section }. An entry without reason or section fails the run.
// One marked block per route (7.4): a lane changes only the blocks of its own routes.
'use strict';
// `text` (a RegExp, optional) must fit the old and the new text of the difference.
// A part that only the new file has: { added: its first line, until: the first line after it } in place of `at`.
module.exports = [
  // ── wts (lane A) ── the old page is that of release 6.3: only the picture and its heading, and the state of the running test
  { route: 'wts', at: /^model\.results\.0\.items\.0\.(w|h)$/, reason: 'the picture in the report is the P&ID, the standard view of 2D since 6.4 (2400 x 1500), not the drawing of before at the size of its box', section: 'lead, remark 7 on the frame' },
  { route: 'wts', at: /^model\.results\.0\.title$/, reason: 'that picture stands under the heading "Process view" instead of "Charts"', section: '2 (R2), 4.1' },
  { route: 'wts', at: /^run\.(outputs|run|shown)$/, reason: 'the hashes follow that heading and that picture', section: '2 (R2), 4.1' },
  { route: 'project', at: /^project\.wts\.(flow\.seq|sim\.(cum|rates|designVsLive|levels|nodes|sep|t|clock)\b.*)$/, reason: 'the state of the running test at the moment of saving; the number of calculations before it', section: '4.1' },
  { route: 'wts', at: /^page\./, reason: 'what stands on the page is the new form itself: tabs, the ten values on top, other places. The values are compared by state, model, csv, json and project; label and unit of every field by help-topics HT2 and wts-content64 CT6', section: '4.1' },
  // ── wellos ── the page keeps its form in 6.4, its picture is the new one
  { route: 'wellos', at: /^(model\.results\.0\.items\.11\.(w|h)|run\.shown)$/, reason: 'the picture in the report is the P&ID, the standard view of 2D since 6.4', section: '4.1' },
  // ── prism (lanes B1, B2) ──
  { route: 'prism', at: /^exports\.(pdf|copy|json|report)\./, text: /(shows|is consistent with) a |Confidence (in this interpretation )?is /, section: '4.3', reason: 'the interpretation says at most "medium", with the reason in the same sentence, while k and S rest on a typical value that nobody entered or the data do not determine a result; the verb of its first sentence goes with that word. No number changes' },
  { route: 'project', at: /^project\.prism\.interp\.(narrative|confidence)/, section: '4.3', reason: 'the same sentence in the saved interpretation' },
  { route: 'project', at: /^project\.(prism|storage\.keys\.wts_prism_state)\.(tab|step|periodFlags|branches)/, section: '4.3', reason: 'the tool opens every small tab of the new page and none of the old one, which has none: the last one stays open, and looking at Flow periods and Saved fits leaves their empty lists, as in the old page' },
  { route: 'project', at: /^project\.(prism|storage\.keys\.wts_prism_state)\.dfit\.(tests\.\d+\.sandbox|report)$/, section: '4.3', reason: 'the tool opens Leak-off model and Report of a DFIT on the new page only (small tabs of the kit); both write their defaults when they are shown, as in the old page. The volume, the rate and the time of the sandbox are kept with the test since 6.4, with the well before (tests/prism-numbers64.test.js PN18)' },
  // lane N, corrected statements (tests/prism-numbers64.test.js): the report of a decline
  { route: 'prism', at: /^exports\.(pdf|copy|json|report)\./, text: /\d–[\d,]+ h/, section: '4.3', reason: 'the fit window of a decline is given in hours like the strip and the analysed period; until 6.3 the days of the fit stood there with the unit h (1.00–1795 h for 24.0–43070 h)' },
  { route: 'prism', at: /^exports\.(pdf|copy|json|report)\./, text: /Model parameters/, section: '4.3', reason: 'q_i, D_i and b of a decline are in STB/d and 1/day, so the heading no longer calls them dimensionless; for a pressure model it is as before' },
  { route: 'prism', at: /^exports\.(json|report)\./, text: /Time \(days\)|Cumulative production \(STB\)/, section: '4.3', reason: 'the horizontal axis of the rate against cumulative production is barrels; it was named "Time (days)"' },
  // lead, two parts of the DFIT report that had a tick box and never came (tests/prism-dfit64.test.js PF17)
  { route: 'prism', added: /^(<h2>|\s*"title": ")?Leak-off type(<\/h2>|",)?$/, until: /^(<h2>|\s*"title": "|Test triage$)/, section: '4.3', reason: 'the part Leak-off type of the DFIT report (PDF, JSON, copied text): until 6.3 the page and the engine called it by two names, so it never came although its box was ticked. The part Leak-off model comes in the same way, once there is a match' },
  { route: 'prism', at: /^exports\.(pdf|json|copy)\.text\.\d+(@\d+)?$/, text: /[Ff]ingerprint/, section: '4.3', reason: 'the fingerprint of the DFIT report follows its new part; every other line of the report is compared by itself' },
  { route: 'project', at: /^project\.storage\.keys\.wts_audit_journal\.entries\.\d+\.(text|hash|prev)$/, text: /fingerprint [0-9a-f]{16}|^[0-9a-f]{16}$/, section: '4.3', reason: 'the fingerprint of an exported DFIT report follows its new part, and the hash chain of the journal follows the fingerprint' },
  // ── schematic ──
  // the page as it is read (fields and lines in sight), nothing else: report, record, CSV, JSON, run hashes and project file stay equal
  { route: 'schematic', at: /^page(\.|:)/, reason: 'new page: Well data and Report are tabs, the six tiles became the facts line and the checks, tools stand in menus', section: '4.2' },
  // ── end schematic ──
];
