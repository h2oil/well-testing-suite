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
  { route: 'heater', at: /^page\.fields\.\d+$/, text: /^ih_ti \| /, reason: 'the inlet temperature is shown in the unit of the header; stored, calculated and reported in °C as before', section: '5.0 item 5' },
  // engineering check of 6.6, lane E6, point E6.m1: the well line carries the gas that leaves the separator and the gas still in the oil there
  { route: 'flowline', at: /^(model|json)\.results\.0\.items\.([1235]|9|1\d)\.(value|number|text)(@\d+)?$/, reason: 'E6.m1: the well line also carries the gas still in the oil at the separator: pressure after the choke 307.5 → 309.4 psig, line 57.5 → 59.4 psi, erosional ratio 1.04 → 1.06 with the values the page opens with', section: 'E6.m1' },
  { route: 'flowline', at: /^(model|json)\.results\.2\.items\.\d+\.(value|number|text)$/, reason: 'E6.m1: GOR, properties and flow pattern at the inlet for that gas; the GOR row says that the gas in the oil is in it', section: 'E6.m1' },
  { route: 'flowline', at: /^(model|json)\.results\.3\.items\.0\.rows\./, reason: 'E6.m1: the segments of the well line for that gas', section: 'E6.m1' },
  { route: 'flowline', step: /^a long line, more water$/, at: /^(model|json)\.results\.[14]\.items\./, reason: 'E6.m1: with the coupled model the higher drop cools the gas 0.4 °F more, and the flare line starts from it', section: 'E6.m1' },
  { route: 'flowline', at: /^(fingerprint|run\.(outputs|run|shown)|csv(@\d+)?)$/, reason: 'E6.m1: the hashes and the file of the numbers above', section: 'E6.m1' },
  { route: 'project', at: /^project\.wts\.flowline\./, reason: 'E6.m1: the stored result of the page', section: 'E6.m1' },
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
  // engineering check of 6.6, lane E6, points C3 and C8
  { route: 'pipesz', at: /^(model|json)\.results\.0\.(items|title)/, reason: 'C3: every row has the bore of the schedule the page names (they were all SCH 40), so velocity, drop and status move above 300 psig; C8: a liquid cannot lose more than the line pressure, and the 5 cP stand under the table', section: 'C3, C8' },
  { route: 'pipesz', at: /^(fingerprint|run\.(outputs|run|shown)|csv(@\d+)?)$/, reason: 'C3, C8: the hashes and the file of the numbers above', section: 'C3, C8' },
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
  // ── pipelife, pipesz, testlog: corrections of the engineering check (lane E3 of 6.6; the point stands first in the reason) ──
  { route: 'pipelife', at: /^(model|json)\.results\.0\.items\.(1\.(value|number)|3\.rows\.[1-4]\.[3457](\.t|\.sem)?)$/, reason: 'C2: wear in a bend with the impact angle arctan(1/√(2R)): 1.8 to 2 times the old one, so the lives are shorter; A3: the life ends at the wall the typed Design P needs', section: 'check C2, A3' },
  { route: 'pipelife', at: /^(model|json)\.results\.0\.items\.3\.rows\.0\.6(\.t)?$/, reason: 'A4: a hose has no built-in 5000 psig; its MAWP is the Design P the user typed, or a dash', section: 'check A4' },
  { route: 'pipelife', at: /^(model|json)\.results\.0\.items\.([45]|length)$/, reason: 'A1, A3, E3.m1: new lines: flowing above a limit, the wall the Design P needs, a wall thicker than new pipe', section: 'check A1, A3, E3.m1' },
  { route: 'pipelife', at: /^(model|json)\.results\.1\.items\.0\.text@\d+$/, text: /α = arctan\(1\//, reason: 'C2: the notes name the angle that is used', section: 'check C2' },
  { route: 'pipelife', at: /^(csv@\d+|fingerprint|run\.(outputs|shown|run))$/, reason: 'the marks of the report and its table follow the lines above; every value is compared in the model and the JSON', section: 'check C2' },
  { route: 'pipesz', at: /^(model|json)\.results\.[12]\.items\.[78]\.text@\d+$/, text: /α = arctan\(1\//, reason: 'C2: the notes name the angle that is used', section: 'check C2' },
  { route: 'pipesz', step: /^sand$/, at: /^(model|json)\.results\.2\.items\.5\.value$/, reason: 'C2: wear in a bend with the impact angle arctan(1/√(2R))', section: 'check C2' },
  { route: 'pipesz', step: /^sand$/, at: /^(model|json)\.results\.2\.items\.(4\.(value|number)|6\.text)$/, reason: 'E3.m3: the bore that is advised is rounded up, so that it is enough when it is typed in', section: 'check E3.m3' },
  { route: 'pipesz', at: /^(csv@\d+|fingerprint|run\.(outputs|shown|run))$/, reason: 'the marks of the report and its table follow the lines above; every value is compared in the model and the JSON', section: 'check C2' },
  { route: 'testlog', at: /^(model|json)\.results\.0\.items\.(8|9|10)\.(value|number)$/, text: /^[\d.,]+( mm\/y)?$/, reason: 'C2: the sand erosion of the sheet comes from the same bend formula: about 2 times the old one', section: 'check C2' },
  { route: 'testlog', at: /^(csv@\d+|fingerprint|run\.(outputs|shown|run))$/, reason: 'the marks of the report and its table follow the line above; every value is compared in the model and the JSON', section: 'check C2' },
  { route: 'project', at: /^project\.pipelife\.segments\.\d\.(max_allowable_pressure_psig|remaining_service_life_days|erosion_rate_mils_yr|time_to_failure_at_current_days)$/, reason: 'the same results of Pipe Service Life in the saved project', section: 'check C2, A3, A4' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.(pipelife\.results|testlog\.results\.0\.items\.8\.value)/, reason: 'the same lines in the saved results', section: 'check C2, A1, A3, A4' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.pipesz\.results\.0\.items/, reason: 'C8: the line on the viscosity of a liquid, in the page stored for the Quick Report', section: 'C8' },
  // ── end lane E3 ──
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.\w+\.rel$/, reason: 'a stored result names the release it was worked out with, so that the results of older ones can be marked', section: '7.7' },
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
  // ── lane P2 of 6.6: Fluids & Utilities, Vessel, Pump, ARC, Air Compressor ──
  { route: 'fluid', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right, verdicts first', section: '5.5' },
  { route: 'gaspvt', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right, verdicts first', section: '5.5' },
  { route: 'scale', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right, verdicts first', section: '5.5' },
  { route: 'vessel', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right, verdicts first', section: '5.5' },
  { route: 'pumpsz', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right, verdicts first, heads and lengths in the unit of the header', section: '5.5' },
  { route: 'arc', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right, verdicts first', section: '5.5' },
  { route: 'aircomp', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right, verdicts first', section: '5.5' },
  { route: 'gensz', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right, verdicts first', section: '5.5' },
  { route: 'cablesz', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right, verdicts first, heads and lengths in the unit of the header', section: '5.5' },
  { route: 'vdrop', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right, verdicts first, heads and lengths in the unit of the header', section: '5.5' },
  { route: 'elec', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right, verdicts first', section: '5.5' },
  { route: 'units', at: /^page\./, reason: 'the numbers of the reference can be pressed: the row says what a press does', section: '5.5' },
  { route: 'analogsig', at: /^page\./, reason: 'what stands on the page is the new form itself: fields left, result right, verdicts first', section: '5.5' },
  { route: 'gaspvt', at: /^(model\.results\.\d+\.items\.\d+\.(w|h)|run\.shown)$/, reason: 'the chart of the report has the size it has on the page, which is the height left on the screen (it was 600 x 320), and the hash of the text with that size in it', section: '3.10, 5.5' },
  { route: 'scale', at: /^(model\.results\.\d+\.items\.\d+\.(w|h)|run\.shown)$/, reason: 'the chart of the report has the size it has on the page, which is the height left on the screen (it was 600 x 340), and the hash of the text with that size in it', section: '3.10, 5.5' },
  { route: 'pumpsz', at: /^((model|json)\.inputs\.\d+\.items\.\d+\.unit|csv@\d+|run\.(inputs|run|shown))$/, reason: 'heads and lengths: the unit "m" stands in the Unit column of the CSV and JSON files, where one letter in brackets did not count before, and in the hashes over the inputs; label, value and printed report are the same', section: '5.0 item 5' },
  { route: 'cablesz', at: /^((model|json)\.inputs\.\d+\.items\.\d+\.unit|csv@\d+|run\.(inputs|run|shown))$/, reason: 'cable length: the unit "m" stands in the Unit column of the CSV and JSON files, where one letter in brackets did not count before, and in the hashes over the inputs; label, value and printed report are the same', section: '5.0 item 5' },
  { route: 'vdrop', at: /^((model|json)\.inputs\.\d+\.items\.\d+\.unit|csv@\d+|run\.(inputs|run|shown))$/, reason: 'cable length: the unit "m" stands in the Unit column of the CSV and JSON files, where one letter in brackets did not count before, and in the hashes over the inputs; label, value and printed report are the same', section: '5.0 item 5' },
  { route: 'fluid', at: /^state\.(tabs(\.|$)|f\.(bp|sf)_)/, reason: 'the three tabs are four open cards: the page has no open tab to save, and all its fields are saved from the first visit on', section: '5.5' },
  { route: 'project', at: /^project\.storage\.keys\.wts_page_fluid\.tabs/, reason: 'the same in the project file', section: '5.5' },
  { route: 'project', at: /^project\.storage\.keys\.(wts_elec\.el_(v|kw|pf)|wts_vessel\.vs_\w+)$/, reason: 'the small record of a card is written by the calculation that ran last (the second card of the page); every value stands in wts_page_elec and wts_page_vessel, which come first', section: '5.0 item 1' },
  // the engineering corrections of 6.6 on these pages (each with a test in utilities-repair66): new lines of the report, and what follows from them in hashes and files
  { route: 'vessel', at: /^(model\.subtitle|csv@\d+|json\.\w+|fingerprint|run\.\w+)$/, reason: 'the line of the page names no steel any more: the two steels it named have other allowable stresses than the value the page opens with', section: '5.5' },
  { route: 'pumpsz', at: /^model\.results\.\d+\.items(\.length|\.\d+|\.\d+\.label)$/, text: /^(undefined|\[object Object\]|\d+|NPSHa.*)$/, reason: 'vapour pressure of hot water and of oil from a vessel, NPSH available too small, speed in the pipe: lines that say so, and the name of the NPSHa row says what it rests on', section: '5.5' },
  { route: 'pumpsz', at: /^(json\.results\..*|fingerprint|run\.outputs)$/, reason: 'the name of the NPSHa row in the file, and the hashes', section: '5.5' },
  { route: 'arc', at: /^model\.results\.\d+\.items(\.length|\.\d+|\.\d+\.(label|sem))$/, text: /^(undefined|\[object Object\]|null|\d+|red|Recommended Valve|Valve size for the recirculation flow)$/, reason: 'the size is named as that for the recirculation flow; the normal flow through it, a line when it is fast, and a line above the largest size', section: '5.5' },
  { route: 'arc', at: /^(json\.results\..*|csv@\d+|fingerprint|run\.\w+)$/, reason: 'the same in the files and the hashes', section: '5.5' },
  { route: 'gensz', at: /^model\.results\.\d+\.items(\.length|\.\d+|\.\d+\.(label|value))$/, text: /^(undefined|\[object Object\]|\d+|Full Load Current( at .* kVA)?|.* kVA( \(.* kW at pf 0\.8\))?)$/, reason: 'the kW of the set and its rated current; the current row says at which kVA; the running kW have to fit into a set built for power factor 0.8, and a start does not get smaller above it; a line above the largest set', section: '5.5' },
  { route: 'gensz', at: /^(json\.results\..*|csv@\d+|fingerprint|run\.\w+)$/, reason: 'the same in the files and the hashes', section: '5.5' },
  { route: 'cablesz', at: /^model\.results\.\d+\.items(\.length|\.\d+)$/, text: /^(undefined|\[object Object\]|\d+|.*No cable of the list fits.*)$/, reason: 'no cable fits: a line says what the largest one carries and what to do', section: '5.5' },
  { route: 'cablesz', at: /^(json\.results\..*|fingerprint|run\.outputs)$/, reason: 'the same in the file and the hashes', section: '5.5' },
  { route: 'vdrop', at: /^model\.results\.\d+\.items(\.length|\.\d+)$/, text: /^(undefined|\[object Object\]|\d+|.*Voltage drop only.*|.*It would overheat.*)$/, reason: 'a note that only the drop is judged, or a line that the cable cannot carry the current', section: '5.5' },
  { route: 'vdrop', at: /^(json\.results\..*|fingerprint|run\.outputs)$/, reason: 'the same in the file and the hashes', section: '5.5' },
  { route: 'elec', at: /^model\.results\.\d+\.items(\.length|\.\d+)$/, text: /^(undefined|\[object Object\]|\d+|.*is taken as power from the supply.*)$/, reason: 'a note that the kW are taken as power from the supply, not as the shaft power of the plate', section: '5.5' },
  { route: 'elec', at: /^(json\.results\..*|csv@\d+|fingerprint|run\.\w+)$/, reason: 'the same in the files and the hashes', section: '5.5' },
  { route: 'fluid', at: /^(model|json)\.((inputs|results)\.length|inputs\.([01]\.title|1\.items\.(length|2)|[2-9](\..*)?)|results\.(0\.title|[12](\..*)?))$/, reason: 'the report holds the calculators that were used and no others: the old page printed the open tab, or all three when a project was opened. The first two calculators and the first result are compared line by line as before', section: '5.5' },
  { route: 'fluid', at: /^(fingerprint|run\.\w+|csv@\d+)$/, reason: 'the same in the hashes and the file', section: '5.5' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.fluid\.((inputs|results)\.length|inputs\.([01]\.title|[2-9](\..*)?)|results\.(0\.title|[12](\..*)?))$/, reason: 'the same in the stored report', section: '5.5' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.(vessel\.subtitle|(arc|elec|pumpsz|gensz|vdrop|cablesz)\.results\.\d+\.items(\.length|\.\d+|\.\d+\.(label|sem)))$/, reason: 'the new lines and names of the engineering corrections in the stored report', section: '5.5' },
  // a number the units layer wrote for a value entered in the other system stands rounded (13.79 kPa(a) for 2 psia); the stored value is exact
  { route: 'vessel', at: /^(model|json)\.inputs\.\d+\.items\.\d+\.(value|number)$/, text: /^3\.49(25|3)$/, reason: 'corrosion allowance in Metric, rounded: 3.493 mm for 0.1375 in', section: '3.5' },
  { route: 'pumpsz', at: /^(model|json)\.inputs\.\d+\.items\.\d+\.(value|number)$/, text: /^(13\.7895|13\.79|15\.168|15\.169)$/, reason: 'vapour pressure in Metric, rounded: 13.79 kPa(a) for 2 psia, and that number times 1.1', section: '3.5' },
  { route: 'pumpsz', at: /^state\.f\.ps_vp$/, text: /^2\.(19993154221|2000765799)$/, reason: 'the check types 1.1 times the number it reads, which is the rounded one', section: '3.5' },
  { route: 'arc', at: /^(model|json)\.inputs\.\d+\.items\.\d+\.(value|number)$/, text: /^79\.49(35)?$/, reason: 'minimum flow in Metric, rounded: 79.49 m³/d for 500 BPD', section: '3.5' },
  { route: 'project', at: /^project\.storage\.keys\.(wts_page_pumpsz\.f\.ps_vp|wts_pumpsz\.ps_vp|wts_report_snapshots\.pumpsz\.inputs\.\d+\.items\.\d+\.value)$/, text: /^(2\.19993154221|2\.2000765799|15\.168|15\.169)$/, reason: 'the same number in the project file', section: '3.5' },
  // ── end lane P2 ──
  // ── lane E1 of 6.6 (engineering check of Casing & Tubing Integrity) ──
  // New rows move the rows under them, and a state stops after 60 differences, so these results cannot be compared place by place. Compared as sets of rows (report, CSV,
  // JSON, both unit systems, the eight states of the page in _ui63-cases.js) only the boxes named here differ; pipe ratings, casing load cases, movement, seals,
  // annulus temperatures, the page record and the stored well are equal.
  { route: 'integrity', at: /^(model|json)\.results\./, reason: 'B5: the annulus test loads the tubing too, and the case Tubing evacuated says that it leaves annulus pressure out; B6: column Top tension, the test string against its tension, burst and collapse ratings; B2, m1: water by IAPWS-IF97, the collapse limit less the weight of the annulus fluid; B3: test string and annulus as rows of the summary, the worst check first; m3: the injected fluid is named', section: 'check E1' },
  { route: 'integrity', at: /^csv/, reason: 'the same rows in the CSV table', section: 'check E1' },
  { route: 'integrity', at: /^(model|json)\.inputs\./, text: /^(Tubing evacuated.*|Water( \(B_w correlation\))?)$/, reason: 'B5: the name of the case; B2: the water is no longer that of the B_w correlation', section: 'check E1' },
  { route: 'project', at: /^project\.wts\.integrity\.(governing|verdict|says|of)(\.|$)/, reason: 'B3: the verdict that other pages read holds every check of the page, and the well it belongs to', section: 'check E1' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.integrity\.results(\.|$)/, reason: 'the same rows in the page stored for the Quick Report', section: 'check E1' },
  // ── end lane E1 ──
  // ── lane E4 of 6.6 (engineering check of flare, prv, flamearr, dispersion) ──
  { route: 'flare', at: /^(model|json)\.results\.\d+\.items\.\d+\.((head|columns)\.(length|[78])|rows\.\d+\.(length|[78]))$/, reason: 'A2: two columns more at the end of the radiation table, the farthest a level can reach at grade with the flame laid over by the wind (m, ft). The seven columns before them are equal', section: '5.5' },
  { route: 'flare', at: /^(model|json)\.results\.\d+\.items(\.length|\.\d+)$/, reason: 'A2: one note more behind that table: go by the last column for people', section: '5.5' },
  { route: 'flare', at: /^(model|json)\.results\.\d+\.items\.\d+\.text@\d+$/, text: /not reached/, reason: 'A2: "not reached" of the old column says what it means: with the lean the flame is drawn with', section: '5.5' },
  { route: 'flare', at: /^(model|json)\.(inputs\.3\.items\.1\.value|results\.\d+\.items\.\d+\.rows\.\d+\.0(\.t)?)$/, text: /^(Emergency short|Equipment, no people)$/, reason: 'A12: the name of the ready level of 15.77 kW/m², which is one for places without people', section: '5.5' },
  { route: 'prv', at: /^(model|json)\.inputs\.\d+\.items\.7\.label$/, text: /^(Gas Flowrate|Flow with the Valve Wide Open) /, reason: 'A8: the inlet line is judged at what the open valve passes, so the field asks for that', section: '5.5' },
  { route: 'prv', at: /^run\.inputs$/, reason: 'A8: the hash over the inputs with that label in them', section: '5.5' },
  { route: 'project', at: /^project\.storage\.keys\.wts_page_flare\.(f\.fl_clbl|x\.thresholds\.0\.lbl)$/, text: /^(Emergency short|Equipment, no people)$/, reason: 'A12: the same name in the stored page', section: '5.5' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.(flare\.(inputs\.3\.items\.1\.value|results\.0\.items(\.length|\.\d+|\.\d+\.(text@\d+|head\.(length|[78])|rows\.\d+\.(length|[78]|0\.t)))$)|prv\.inputs\.\d+\.items\.7\.label$)/, reason: 'A2, A8, A12: the same columns, note and names in the stored pages of the Quick Report', section: '5.5' },
  // ── end E4 ──
];
