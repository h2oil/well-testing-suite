// ui-check.js --compare: the differences between the old page and the new one that are wanted (docs/UI-PLAN.md 8.1; section 2, R2).
// One line each: { route: 'x' | '*', at: RegExp on "part path" of the difference, reason, section }. An entry without reason or section fails the run.
// One marked block per route (7.4): a lane changes only the blocks of its own routes.
'use strict';
// `text` (a RegExp, optional) must fit the old and the new text of the difference.
module.exports = [
  // ── wts (lane A) ── against the page of 6.2.2. The first two came with the new pictures; the next four are the same two words seen by hashes and by the
  // CSV. So the page is compared with the page before the frame (8a9a539) as well: there only the state of the running test may differ
  { route: 'wts', at: /^model\.results\.0\.items\.0\.(w|h)$/, reason: 'the picture in the report is the P&ID, the standard view of 2D since 6.4 (2400 x 1500), not the drawing of before at the size of its box', section: 'lead, remark 7 on the frame' },
  { route: 'wts', at: /^model\.results\.0\.title$/, reason: 'the picture stands under the heading "Process view" instead of "Charts"', section: '2 (R2), 4.1' },
  { route: 'wts', at: /^(model\.results\.1|json\.results\.0)\.items\.2\.label$/, reason: 'H-101 is a line heater, the words "(steam exchanger)" are gone', section: 'decision 8 of the picture lane' },
  { route: 'wts', at: /^(fingerprint|run\.outputs|run\.run|run\.shown|csv@\d+)$/, reason: 'follows from the two words above', section: '2 (R2), 4.1' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.wts\.results\.0\.items\.2\.label$/, reason: 'the same word in the stored report', section: 'decision 8 of the picture lane' },
  { route: 'wts', at: /^(model\.results\.1|json\.results\.0)\.items\.9\.value$/, reason: 'with 1,5 on the line T-201 to T-301 of the Rig-up card has a decimal comma like every other number (it had a point); the number is the same', section: '2 (R2)' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.wts\.results\.0\.items\.9\.value$/, reason: 'the same line in the stored report', section: '2 (R2)' },
  { route: 'project', at: /^project\.wts\.(flow\.seq|sim\.(cum|rates|designVsLive|levels|nodes|sep|t|clock)\b.*)$/, reason: 'the state of the running test at the moment of saving; the number of calculations before it', section: '4.1' },
  { route: 'wts', at: /^page\./, reason: 'what stands on the page is the new form itself: tabs, the ten values on top, other places. The values are compared by state, model, csv, json and project; label and unit of every field by help-topics HT2 and wts-content64 CT6', section: '4.1' },
  // ── prism (lanes B1, B2) ──
  { route: 'prism', at: /^exports\.(pdf|copy|json|report)\./, text: /(shows|is consistent with) a |Confidence (in this interpretation )?is /, section: '4.3', reason: 'the interpretation says at most "medium", with the reason in the same sentence, while k and S rest on a typical value that nobody entered or the data do not determine a result; the verb of its first sentence goes with that word. No number changes' },
  { route: 'project', at: /^project\.prism\.interp\.(narrative|confidence)/, section: '4.3', reason: 'the same sentence in the saved interpretation' },
  { route: 'project', at: /^project\.(prism|storage\.keys\.wts_prism_state)\.(tab|step|periodFlags|branches)/, section: '4.3', reason: 'the tool opens every small tab of the new page and none of the old one, which has none: the last one stays open, and looking at Flow periods and Saved fits leaves their empty lists, as in the old page' },
  { route: 'project', at: /^project\.(prism|storage\.keys\.wts_prism_state)\.dfit\.(sandbox|report)$/, section: '4.3', reason: 'the tool opens Leak-off model and Report of a DFIT on the new page only (small tabs of the kit); both write their defaults when they are shown, as in the old page' },
  // ── shared ──
  { route: 'home', at: /^page\.lines(\.|$)/, reason: 'the Job card is the job line now: it has no heading, a page without results is named in the line', section: '3.14' },
  // ── simulator ── (one text, no number: the pressure drop over LCV-201 follows 1,5 as all other numbers do, 173.4 -> 173,4 kPa)
  { route: 'wts', at: /^(model\.results\.1|json\.results\.0)\.items\.9\.value$/, reason: 'the pressure drop over LCV-201 follows 1,5', section: '4.1' },
  { route: 'wts', at: /^(fingerprint|run\.(outputs|run|shown)|csv@\d+)$/, reason: 'hashes and CSV of that text', section: '4.1' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.wts\.results\.0\.items\.9\.value$/, reason: 'the kept report of the simulator page holds that text', section: '4.1' },
  { route: 'wts', at: /^page\.lines(\.|$)/, reason: 'an empty heading for the new pictures moves the list of lines on the page by one; the values are compared in model, csv and json', section: '4.1' },
  // ── historian ──
  { route: 'historian', at: /^page\.fields\.3$/, reason: 'the list "Values in" says Field like the Units menu, before Imperial', section: '3.9' },
  // ── schematic ──
  // the page as it is read (fields and lines in sight), nothing else: report, record, CSV, JSON, run hashes and project file stay equal
  { route: 'schematic', at: /^page(\.|:)/, reason: 'new page: Well data and Report are tabs, the six tiles became the facts line and the checks, tools stand in menus', section: '4.2' },
  // ── end schematic ──
];
