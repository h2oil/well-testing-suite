// ui-check.js --compare: the differences between the old page and the new one that are wanted (docs/UI-PLAN.md 8.1; section 2, R2).
// One line each: { route: 'x' | '*', at: RegExp on "part path" of the difference, reason, section }. An entry without reason or section fails the run.
// One marked block per route (7.4): a lane changes only the blocks of its own routes.
'use strict';
// `text` (a RegExp, optional) must fit the old and the new text of the difference.
// A part that only the new file has: { added: its first line, until: the first line after it } in place of `at`.
// The old page is that of release 6.4 (807ed40). The entries of 6.4 against 6.3 stand in the history of this file (tag of the commit 807ed40).
module.exports = [
  // ── aga3, tank, flowline (W0 of 6.6) ──
  // every number, label and unit of the report, the tables and the files is equal; `page` is the page as it is read
  { route: 'aga3', at: /^page\./, reason: 'what stands on the page is the new form itself: one card of fields with short lines, folds, the verdicts first', section: '5.1' },
  { route: 'tank', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left and result right in each card, its heading once', section: '5.5' },
  { route: 'gascalc', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left and result right in each card', section: '5.5' },
  { route: 'turbmeter', at: /^page\./, reason: 'what stands on the page is the new form itself: groups of fields, the hard stops as check lines', section: '5.1' },
  { route: 'flowline', at: /^page\./, reason: 'what stands on the page is the new form itself: three tabs, strip, answers, short tables', section: '5.2' },
  { route: 'flowline', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the charts of the report have the size they have on the page, which is the height left on the screen (they were 600 x 320 and 600 x 260)', section: '3.10, 5.2' },
  { route: 'heater', at: /^page\.fields\.\d+$/, text: /^ih_ti \| /, reason: 'the inlet temperature is shown in the unit of the header; stored, calculated and reported in °C as before', section: '5.0 item 5' },
  // ── end aga3, tank, flowline ──
  // ── lane T2 of 6.6 ──
  { route: 'wellkill', at: /^page\./, reason: 'what stands on the page is the new form itself: five tabs, strip, answers, friction as a fold, brines that reach the kill fluid', section: '5.3' },
  { route: 'bottomsup', at: /^page\./, reason: 'what stands on the page is the new form itself: three tabs, sections as lines of two tables, answers, results without a press', section: '5.3' },
  { route: 'bottomsup', at: /^state\.tabs/, reason: 'the tab Circulate or Trip is a tab of the page now and is kept as such on the device; the saved page has no list of tabs of its own any more', section: '3.6, 5.3' },
  { route: 'project', at: /^project\.storage\.keys\.wts_page_bottomsup\.tabs/, reason: 'the same in the project file; 6.5 opens such a file on Circulate', section: '3.6, 5.3' },
  { route: 'casing', at: /^page\./, reason: 'what stands on the page is the new form itself: results at the right without a press, the reference as a fold', section: '5.3' },
  { route: 'complfluids', at: /^page\./, reason: 'what stands on the page is the new form itself: three tabs, verdicts first, notes as folds', section: '5.3' },
  { route: 'complfluids', at: /^run\.shown$/, reason: 'the hash of the embedded text, which holds the size of the chart (line above)', section: '3.10, 5.3' },
  { route: 'chem', at: /^page\./, reason: 'what stands on the page is the new form itself: the products in a table to work in, results without a press', section: '5.3' },
  { route: 'project', at: /^project\.wts\.hydraulics\.(circulate|surge)$/, reason: 'an entry that is not right takes the old result away (T2-1): 6.5 kept the pump pressure and the EMW of the entries before beside the error, on the page and in the file', section: '3.11, 5.3' },
  { route: 'bottomsup', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the chart of the report has the size it has on the page, which is the height left on the screen', section: '3.10, 5.3' },
  { route: 'complfluids', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the chart of the report has the size it has on the page, which is the height left on the screen', section: '3.10, 5.3' },
  { route: 'integrity', at: /^page\./, reason: 'what stands on the page is the new form itself: every tab shows its own results, one line per load case, folds', section: '5.3' },
  { route: 'integrity', at: /^(model\.inputs|csv|json)/, text: /(static|set) — Set \(packer set\)|S\d+ — /, reason: 'the list "Step" of the annulus temperatures follows the table of the steps: the report now names the step its result is worked out for; the old page printed the set step over the numbers of the flow step', section: '6.3' },
  { route: 'integrity', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the limit plot of the report has the size it has on the page, which is the height left on the screen', section: '3.10, 5.3' },
  { route: 'integrity', at: /^(model|csv|json|page)/, text: /Well Performance [①③]|Nodal Analysis, (Annuli|Well)/, reason: 'release 6.5 names the tab of Nodal Analysis in place of its step number (R2, named exception)', section: '2, 4.4' },
  { route: 'integrity', at: /^(fingerprint|run(\.|$))/, reason: 'the hash follows the wording above; every heading, row and number is compared by model, csv and json', section: '2, 4.4' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.integrity\.results\./, text: /Well Performance [①③]|Nodal Analysis, (Annuli|Well)/, reason: 'the same wording in the page stored for the Quick Report', section: '2, 4.4' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.integrity\.inputs/, reason: 'the page stored for the Quick Report is taken after an entry and no longer by looking at another tab: it holds the inputs of the tab where the last entry was made', section: '3.15' },
  { route: 'wellkill', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the margin chart of the report has the size it has on the page (it was 560 x 220)', section: '3.10, 5.3' },
  // ── wellperf (lane C1) ──
  // The report holds the inputs of the whole well since 6.5 and no longer only those of the step that was open: tests/_ui63-cases.js reads the old page step by
  // step and compares every heading with all its lines. What is left:
  { route: 'wellperf', at: /^exports\.report\.charts\.results: Results$/, reason: 'the sensitivity and the bean schedule have plots of their own; in 6.4 they took the place of the traverse', section: '4.4' },
  { route: 'wellperf', at: /^exports\.report\.(charts\.)?(inputs|results): Temperature$/, reason: 'the picture of the heat loss is a result and stands with the results', section: '4.4' },
  { route: 'wellperf', at: /^exports\.report\.(inputs|results): Surface and solve(\.length|\.\d+)?$/, text: /^(undefined|\d+|note \| [✓⚠ℹ] .*)$/, reason: 'the sentence of a design is a result and stands with the results', section: '4.4' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.wellperf\./, reason: 'the page stored for the Quick Report is the same report: the inputs of the whole well', section: '4.4' },
  { route: 'wellperf', at: /^exports\.report\.order of the results(\.length|\.\d+)$/, text: /^(undefined|\d+|results: (Surface and solve|Temperature))$/, reason: 'the two headings above stand after the others', section: '4.4' },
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
  { route: 'welldyn', at: /^page(\.|:)/, section: '4.5', reason: 'the page as it is read is the new form itself: three tabs, the driving values in the strip, short names on the tiles. The values are compared by state, model, csv, json, run hashes and project; label and unit of every field by the report' },
  { route: 'welldyn', at: /^state\.f\.(wd_foam|wd_glq|wd_hz)$/, section: '4.5', reason: 'until 6.4 these boxes held a number that was never set on the well (1000 ppm, 600 Mscf/d, 60 Hz as they opened); the strip shows and stores what the well has: 0 ppm = no foamer, empty on a well without that lift. No result reads them' },
  { route: 'welldyn', at: /^state\.f\.(wd_speed|wd_tabsel)$/, section: '4.5', reason: 'the speed is a switch and the charts are small tabs on every device: both are kept per device (wtspref_wd_speed, wtspref_wd_tab) as before, not in the record of the page' },
  { route: 'project', at: /^project\.storage\.keys\.wts_page_welldyn\.f\.(wd_foam|wd_glq|wd_hz|wd_speed|wd_tabsel)$/, section: '4.5', reason: 'the same five boxes of the page record, in the project file' },
  // ── end welldyn ──
  // ── buildup (lane E2) ──
  { route: 'buildup', at: /^page\./, reason: 'the page itself: six tabs, short names of the fields, one tab at a time. Report, tables, files and stored values are compared above', section: '4.6' },
  { route: 'buildup', at: /^model\.(results|inputs)\..*\.(w|h)$/, reason: 'the charts have the size of their box on the screen; until 6.4 every one was 720 x 300, stretched', section: '4.6' },
  { route: 'project', at: /wts_buildup_state\.(uiSel\.demo|touched\.bu_(pb|rs))|wts_page_buildup\.f\.bu_(pb|rs)/, reason: 'what an example has set is remembered, so that own data (or the next example) takes it out again', section: '4.6' },
  // ── end buildup ──
];
