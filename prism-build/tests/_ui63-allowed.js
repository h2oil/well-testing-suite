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
];
