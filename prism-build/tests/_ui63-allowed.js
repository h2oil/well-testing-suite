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
