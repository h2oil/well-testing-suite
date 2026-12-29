// ui-check.js --compare: the differences between the old page and the new one that are wanted (docs/UI-PLAN.md 8.1; section 2, R2).
// One line each: { route: 'x' | '*', at: RegExp on "part path" of the difference, reason, section }. An entry without reason or section fails the run.
// One marked block per route (7.4): a lane changes only the blocks of its own routes.
'use strict';
// `text` (a RegExp, optional) must fit the old and the new text of the difference, `step` (a RegExp, optional) the state it was found in.
// A part that only the new file has: { added: its first line, until: the first line after it } in place of `at`.
// The old page is that of release 6.5 (5811daa). The entries of 6.5 against 6.4 stand in the history of this file (commit 5811daa).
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
  // ── testlog, clientinfo, wells (lane T1 of 6.6) ──
  { route: 'clientinfo', at: /^page\./, reason: 'what stands on the page is the new form itself: one line per field, the two old help cards stand in the help', section: '5.3' },
  { route: 'testlog', at: /^page\./, reason: 'what stands on the page is the new form itself: four tabs, answers, the sheet with the columns in use, checks by their name', section: '5.3' },
  { route: 'testlog', step: /^open$/, at: /^(model\.results|fingerprint|run\.|csv|json\.results)/, reason: 'a sheet without a reading has nothing to check: the report no longer says "No data-check findings" with a green mark. Every sheet with a reading is equal', section: '5.3' },
  { route: 'testlog', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the cost chart has the size and the sharpness it has on the page (it was drawn 300 x 150 and stretched out of its frame)', section: '3.10, 5.3' },
  { route: 'testlog', step: /^(programme and its cost|second|edge|file opened|tab |menu hidden|help open)/, at: /^run\.shown$/, reason: 'the hash of the embedded text holds the size of that chart', section: '3.10, 5.3' },
  { route: 'wells', at: /^page\./, reason: 'what stands on the page is the new form itself: three tabs, a well is opened by its name in the head of the table, results without a value behind a line', section: '5.3' },
  // ── end testlog, clientinfo, wells ──
  // ── lineheat, pipesz, pipelife, hydrate, cheminj (lane F1 of 6.6) ──
  { route: 'lineheat', at: /^page\./, reason: 'what stands on the page is the new form itself: two tabs, strip, answers, the segment table over the width', section: '5.2' },
  { route: 'lineheat', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the chart of the report has the size it has on the page, which is the height left on the screen (it was 600 x 320)', section: '3.10, 5.2' },
  { route: 'lineheat', at: /^run\.shown$/, reason: 'the hash of the exported text, which holds the size of the chart above (the comparison leaves it out by itself only when one size stays within 12 %)', section: '3.10' },
  { route: 'pipesz', at: /^page\./, reason: 'what stands on the page is the new form itself: two calculators, fields left and result right in each', section: '5.5' },
  { route: 'pipelife', at: /^page\./, reason: 'what stands on the page is the new form itself: two tabs over one table, results of a segment in its row', section: '5.2' },
  { route: 'hydrate', at: /^page\./, reason: 'what stands on the page is the new form itself: one row per point, driving values and answers on top', section: '5.2' },
  { route: 'cheminj', at: /^page\./, reason: 'what stands on the page is the new form itself: five tabs, driving values and one tile per line on top', section: '5.2' },
  { route: 'cheminj', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the charts of the report have the size they have on the page, which is the height left on the screen (they were 720 x 300)', section: '3.10, 5.2' },
  { route: 'cheminj', at: /^run\.shown$/, reason: 'the hash of the exported text, which holds the size of the charts above', section: '3.10' },
  { route: 'cheminj', at: /./, text: /blocked-in ([MDT]EG|[mdt]eg) rises/, reason: 'the name of the glycol inside the sentence about thermal relief is written MEG, DEG, TEG; 6.4 wrote meg, deg, teg', section: '3.17' },
  { route: 'cheminj', at: /^(fingerprint|run\.(outputs|run))$/, reason: 'fingerprint and hashes follow that sentence; every number and every other text is compared in the model, the tables and the JSON', section: '3.17' },
  { route: 'project', at: /^project\./, text: /blocked-in ([MDT]EG|[mdt]eg) rises/, reason: 'the same sentence in the saved results', section: '3.17' },
  // ── end lane F1 ──
  // ── orifice, mcfshr, solgor, oilgas, proving, sepqc (lane M1 of 6.6) ──
  { route: 'orifice', at: /^page\./, reason: 'what stands on the page is the new form itself: groups of fields, short plate table beside the chart, a button per plate', section: '5.1' },
  { route: 'orifice', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the chart of the report has the size it has on the page, which is the height left on the screen (it was 600 x 320)', section: '3.10, 5.1' },
  { route: 'orifice', at: /^run\.shown$/, reason: 'the hash of the text with the size of the chart in it (line above); inputs, results and methods have equal hashes', section: '3.10, 5.1' },
  { route: 'solgor', at: /^page\./, reason: 'what stands on the page is the new form itself: three groups of fields, the correlations as a fold', section: '5.1' },
  { route: 'oilgas', at: /^page\./, reason: 'what stands on the page is the new form itself: the readings first, the values set once per test last', section: '5.1' },
  { route: 'mcfshr', at: /^page\./, reason: 'what stands on the page is the new form itself: MCF and shrinkage first, the definitions as a fold', section: '5.1' },
  { route: 'proving', at: /^page\./, reason: 'what stands on the page is the new form itself: four tabs, the runs that are used, six columns of the run table first', section: '5.1' },
  { route: 'sepqc', at: /^page\./, reason: 'what stands on the page is the new form itself: four tabs, seven columns of the bottle checks first, the uncertainty and the multiphase meter apart', section: '5.1' },
  // ── end M1 ──
  // ── hand-overs (lead, 6.6) ──
  { route: 'wellperf', at: /^state\.f\.wpv_fc_steps$/, reason: 'corrected: the six pressure steps of the depletion forecast follow the reservoir pressure until somebody types others; the old page kept the steps of the first pressure', section: '7.7' },
  // ── end hand-overs ──
  // ── historian: the storage this device uses at the moment of the reading (the whole app, not a number of the page) ──
  { route: 'historian', at: /^((model|json)\.results\.\d+\.items\.\d+\.value|page\.lines\.\d+)$/, text: /^(Site storage used \/ quota)?[\d.,]+ [kM]?B \/ [\d.,]+ GB$/, reason: 'storage used by all pages together: the saved pages of 6.5 are a few kB larger', section: '5.4' },
  { route: 'historian', at: /^csv@\d+$/, text: /Site storage used/, reason: 'the same row in the table of the report', section: '5.4' },
  { route: 'historian', at: /^(fingerprint|run\.(outputs|shown|run))$/, reason: 'the marks of the report over all its words move with that row; every row is compared by model', section: '5.4' },
  // ── end historian ──
  // ── historian, modbus, wellos (lane V of 6.6) ──
  { route: 'historian', at: /^page\./, reason: 'what stands on the page is the new form itself: one bar, four panes, the tags in a panel', section: '5.4' },
  { route: 'historian', at: /^model\.\w+\.\d+\.items\.\d+\.(w|h)$/, reason: 'the trend of the report has the height it has on the page, which is what is left of the screen (it was 340)', section: '3.10, 5.4' },
  { route: 'modbus', at: /^page\./, reason: 'what stands on the page is the new form itself: one bar, seven panes, sets of columns', section: '5.4' },
  { route: 'wellos', at: /^page\./, reason: 'what stands on the page is the new form itself: one bar, six panes, one picture', section: '5.4' },
  { route: 'wellos', at: /^model\.\w+\.\d+\.items\.\d+\.(w|h)$/, reason: 'the trend of the report has the size it has on the page (it was 1100 x 300, drawn stretched)', section: '5.4' },
  { route: 'wellos', at: /^run\.shown$/, reason: 'the hash of what is shown holds the size of the trend picture', section: '5.4' },
  // ── end historian, modbus, wellos ──
  // ── choke, chokeflow, chokeperf, chokecnv (lane M2) ──
  // every number, label and unit of the report, the tables and the files is equal
  { route: 'choke', at: /^page\./, reason: 'what stands on the page is the new form itself: groups of fields, the rate and the controlling choke as answers', section: '5.1' },
  { route: 'chokeflow', at: /^page\./, reason: 'what stands on the page is the new form itself: gas and oil as two groups, the coefficient table in its own box', section: '5.1' },
  { route: 'chokeperf', at: /^page\./, reason: 'what stands on the page is the new form itself: two tabs, the four repeated inputs in one line', section: '5.1' },
  { route: 'chokeperf', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the plot of the report has the size it has on the page, which is the height left on the screen (it was 600 x 340)', section: '3.10, 5.1' },
  { route: 'chokeperf', at: /^run\.shown$/, reason: 'the hash of the page as shown holds the width and height of the plot (line above); hashes of inputs, outputs and methods and the fingerprint are equal', section: '3.10, 5.1' },
  { route: 'chokecnv', at: /^page\./, reason: 'what stands on the page is the new form itself: a press on a size puts it into the fields', section: '5.1' },
  // ── end choke pages ──
  // ── esdhi, esdlo, liquidline, h2sroe (lane M2) ──
  { route: 'esdhi', at: /^page\./, reason: 'what stands on the page is the new form itself: groups of fields, the verdict and its four numbers first, the repeated inputs closed', section: '5.2' },
  { route: 'esdlo', at: /^page\./, reason: 'what stands on the page is the new form itself: verdict and set point first, three rows that repeat an input closed', section: '5.2' },
  { route: 'liquidline', at: /^page\./, reason: 'what stands on the page is the new form itself: the verdict sentence first, fields without effect in a fold', section: '5.2' },
  { route: 'h2sroe', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left and result right in each card', section: '5.2' },
  { route: 'esdhi', at: /^model\.results\.\d\.items\.0\.(w|h)$/, reason: 'the drawing of the report has the size it has on the page (it lay over the whole width under the page); same drawing, same shape', section: '3.10, 5.2' },
  { route: 'esdlo', at: /^model\.results\.\d\.items\.0\.(w|h)$/, reason: 'the drawing of the report has the size it has on the page; same drawing, same shape', section: '3.10, 5.2' },
  { route: 'esdhi', at: /^run\.shown$/, reason: 'the hash of the page as shown holds the size of the drawing (line above); hashes of inputs, outputs and methods and the fingerprint are equal', section: '3.10, 5.2' },
  { route: 'esdlo', at: /^run\.shown$/, reason: 'the hash of the page as shown holds the size of the drawing (line above); hashes of inputs, outputs and methods and the fingerprint are equal', section: '3.10, 5.2' },
  { route: 'esdhi', at: /^(model|csv|json|tables)\b/, text: /(to pass|pass: |≤|≥|raising the RV|trips too late|response time|105 % of MAWP)/i, reason: 'a limit is rounded to the safe side, so that the number passes when it is typed: hi-pilot, 90 and 105 % of the MAWP and response time down, relief setting up', section: '5.2' },
  { route: 'esdhi', at: /^(fingerprint|run\.(outputs|run|shown))$/, reason: 'the hashes of that text (line above); the hashes of inputs and methods are equal', section: '5.1, 5.2' },
  { route: 'esdlo', at: /^(model|csv|json|tables)\b/, text: /(kPa\(g\)|psig|^—|^none|^\d+$)/, reason: 'recommended set point and upper end of the trip window rounded down, lower end up, so that each passes when it is typed; no set point below zero', section: '5.2' },
  { route: 'esdlo', at: /^(fingerprint|run\.(outputs|run|shown))$/, reason: 'the hashes of those numbers (line above); the hashes of inputs and methods are equal', section: '5.1, 5.2' },
  { route: 'liquidline', at: /^(model|csv|json|tables)\b/, text: /(RO undersized|RO too large|undersized: |too large: |RO [Bb]ore|bore ≈|bore of|no RO needed|no bore|^[\d.]+\/64"$)/, reason: 'an orifice protects when its bore is small enough: a bore above the limit is too large, not undersized; the bore allowed is rounded down, a bore with a decimal is shown as typed', section: '5.2' },
  { route: 'liquidline', at: /^(fingerprint|run\.(outputs|run|shown))$/, reason: 'the hashes of those words (line above); the hashes of inputs and methods are equal', section: '5.1, 5.2' },
  // ── end safety pages of M2 ──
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
];
