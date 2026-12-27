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
  // ── choke, chokeflow, chokeperf, chokecnv (lane M2) ──
  // every number, label and unit of the report, the tables and the files is equal
  { route: 'choke', at: /^page\./, reason: 'what stands on the page is the new form itself: groups of fields, the rate and the controlling choke as answers', section: '5.1' },
  { route: 'chokeflow', at: /^page\./, reason: 'what stands on the page is the new form itself: gas and oil as two groups, the coefficient table in its own box', section: '5.1' },
  { route: 'chokeperf', at: /^page\./, reason: 'what stands on the page is the new form itself: two tabs, the four repeated inputs in one line', section: '5.1' },
  { route: 'chokeperf', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the plot of the report has the size it has on the page, which is the height left on the screen (it was 600 x 340)', section: '3.10, 5.1' },
  { route: 'chokeperf', at: /^run\.shown$/, reason: 'the hash of the page as shown holds the width and height of the plot (line above); hashes of inputs, outputs and methods and the fingerprint are equal', section: '3.10, 5.1' },
  { route: 'chokecnv', at: /^page\./, reason: 'what stands on the page is the new form itself: a press on a size puts it into the fields', section: '5.1' },
  // the words and roundings the lead asked for in the repair of 6.6 (safety texts)
  { route: 'choke', at: /^(model|csv|json|tables)\b/, text: /Equivalent Choke Size/, reason: 'the row names the Cd it is worked out with: with two different Cd the size can rise while the rate falls; the number is the same', section: '5.1' },
  { route: 'choke', at: /^(fingerprint|run\.(outputs|run|shown))$/, reason: 'the hashes of that row (line above); the hashes of inputs and methods are equal', section: '5.1, 5.2' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.choke\.results\.0\.items\.1\.label$/, reason: 'the same row in the page stored for the Quick Report', section: '5.1' },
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
