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
  // ── end aga3, tank, flowline ──
  // ── lane P1 of 6.6 (separation, flare and relief) ──
  { route: 'sephand', at: /^page\./, reason: 'what stands on the page is the new form itself: three tabs, strip, answers, tables in the unit of the header', section: '5.5' },
  { route: 'sephand', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the picture of the vessel has the size it has on the page (it was 320 x 220)', section: '3.10, 5.5' },
  { route: 'sephand', at: /^run\.shown$/, reason: 'the hash of the text with the size of the picture in it (line above); inputs, results and methods have equal hashes', section: '3.10, 5.5' },
  { route: 'flare', at: /^page\./, reason: 'what stands on the page is the new form itself: two tabs, one drawing at a time, one table with the distances in the unit of the header', section: '5.5' },
  { route: 'flare', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the two drawings have the size they have on the page, which is the height left on the screen (they were 560 and 460 px high)', section: '3.10, 5.5' },
  { route: 'flare', at: /^((model|json)\.inputs\.1\.items\.[01]\.unit|csv@\d+)$/, reason: 'stack tip height and tip diameter carry the unit "m" they are stored in as unit of the row (Unit column of the CSV and JSON files); label, value and printed report are the same (the host reads the unit of a field with a stored unit from the field, of all others from the label, where one letter alone does not count)', section: '5.5' },
  { route: 'flare', at: /^run\.(inputs|run)$/, reason: 'the hashes over the inputs with that unit in them; the hashes of results and methods are equal', section: '5.5' },
  { route: 'flare', at: /^run\.shown$/, reason: 'the hash of the text with the size of the drawings in it (line above); inputs, results and methods have equal hashes', section: '3.10, 5.5' },
  // corrections of 6.6 in flare and relief valve (safety), asked by the lead on 26 Dec 2026
  { route: 'flare', at: /^(model|json)\.results\.\d+\.items\.\d+\.rows\.(length|6)$/, reason: 'one line more at the end of the noise table: where the flare falls to the background noise, which was asked for and used by nothing. Every other line, value and label is equal', section: '5.5' },
  { route: 'flare', at: /^(fingerprint|run\.outputs)$/, reason: 'the hashes over the results with that line in them; the drawings are not compared: they now draw rings on the ground only where a level is met there (they had the distance from the flame centre), from above and in the unit of the header', section: '5.5' },
  { route: 'prv', at: /^(model|json)\.results\.\d+\.items(\.length|\.\d+|\.\d+\.(value|label|number|unit))$/, reason: 'lines that were missing: ⚠ back pressure above the overpressure on a conventional valve or outside the chart of a bellows valve, ⚠ steam below its boiling point or outside the KSH table, ✗ larger than T on Steam and Liquid as on Gas ("larger than T" in place of "T"), back pressure and critical flow pressure as rows for steam (the rows after them move down). calc-f62-patm holds that the result without these lines is letter for letter the old one', section: '5.5' },
  { route: 'prv', at: /^(fingerprint|run\.(outputs|shown|run)|csv@\d+)$/, reason: 'the hashes and the CSV file with those lines in them', section: '5.5' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.(prv\.results\.\d+\.items|flare\.results\.\d+\.items\.\d+\.rows\.(length|6)$)/, reason: 'the same lines in the stored pages of the Quick Report', section: '5.5' },
  { route: 'dispersion', at: /^page\./, reason: 'what stands on the page is the new form itself: answers, the limits side by side, the chart before its table', section: '5.5' },
  { route: 'dispersion', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the chart of the report has the size it has on the page (it was 600 x 340)', section: '3.10, 5.5' },
  { route: 'project', at: /^project\.storage\.keys\.wts_page_prv\.tabs\.0$/, reason: 'the tab that is open when the page is left; this check opens every tab of the new page and not those of the old one', section: '5.5' },
  { route: 'dispersion', at: /^run\.shown$/, reason: 'the hash of the text with the size of the chart in it (line above); inputs, results and methods have equal hashes', section: '3.10, 5.5' },
  { route: 'prv', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, the letter first in the result, its line marked in the table', section: '5.5' },
  { route: 'seprate', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, the reason of the verdict as a line', section: '5.5' },
  { route: 'sep', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right', section: '5.5' },
  { route: 'flamearr', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right; the temperature in the unit of the header', section: '5.5' },
  { route: 'heater', at: /^page\./, reason: 'what stands on the page is the new form itself: three groups of fields, result right; both temperatures in the unit of the header', section: '5.5' },
  { route: 'flareghg', at: /^page\./, reason: 'what stands on the page is the new form itself: four components on a line, the total in the heading, the basis as a fold', section: '5.5' },
  // ── end P1 ──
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
