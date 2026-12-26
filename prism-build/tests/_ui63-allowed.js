// ui-check.js --compare: the differences between the old page and the new one that are wanted (docs/UI-PLAN.md 8.1; section 2, R2).
// One line each: { route: 'x' | '*', at: RegExp on "part path" of the difference, reason, section }. An entry without reason or section fails the run.
// One marked block per route (7.4): a lane changes only the blocks of its own routes.
'use strict';
// `text` (a RegExp, optional) must fit the old and the new text of the difference, `step` (a RegExp, optional) the state it was found in.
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
  // ── wellperf (lane C1) ──
  // The report holds the inputs of the whole well since 6.5 and no longer only those of the step that was open: tests/_ui63-cases.js reads the old page step by
  // step and compares every heading with all its lines. What is left:
  { route: 'wellperf', at: /^exports\.report\.charts\.results: Results$/, reason: 'the sensitivity and the bean schedule have plots of their own; in 6.4 they took the place of the traverse', section: '4.4' },
  { route: 'wellperf', at: /^exports\.report\.(charts\.)?(inputs|results): Temperature$/, reason: 'the picture of the heat loss is a result and stands with the results', section: '4.4' },
  { route: 'wellperf', at: /^exports\.report\.(inputs|results): Surface and solve(\.length|\.\d+)?$/, text: /^(undefined|\d+|note \| [✓⚠ℹ] .*)$/, reason: 'the sentence of a design is a result and stands with the results', section: '4.4' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.wellperf\./, reason: 'the page stored for the Quick Report is the same report: the inputs of the whole well', section: '4.4' },
  { route: 'wellperf', at: /^exports\.report\.order of the results(\.length|\.\d+)$/, text: /^(undefined|\d+|results: (Surface and solve|Temperature))$/, reason: 'the two headings above stand after the others', section: '4.4' },
  { route: 'wellperf', at: /^exports\.report\.(inputs|results): Annul(us pressure limits \(screening\)|us limits at surface — screening — not a design certification)$/, reason: 'the annulus limits are part of the report from the first value on; 6.4 printed the empty table and the note without a limit', section: '4.4' },
  { route: 'wellperf', at: /^exports\.report\.(charts\.)?results: Studies — envelope, forecast, tornado, matrix and cases$/, reason: 'nobody ran a study here: 6.4 printed the empty plot', section: '4.4' },
  { route: 'wellperf', step: /^open$/, at: /^exports\.report\.(charts\.)?results: (System — inflow and outflow|Traverse|Inflow performance)$/, reason: 'a page without a well: 6.4 printed three empty plots', section: '4.4' },
  { route: 'wellperf', at: /^state\.f\.wp_tq$/, text: /^(6000)?$/, reason: 'an example is a well of its own: the target rate typed for the well before goes, Undo brings it back', section: '4.4' },
  { route: 'project', at: /^project\.storage\.keys\.wts_page_wellperf\.f\.wp_tq$/, text: /^(6000)?$/, reason: 'the same field in the saved file', section: '4.4' },
  { route: 'wellperf', at: /^state\.f\.wpv_mx[123]$/, text: /^(wc|pr|bean|wgr)?$/, reason: 'the matrix offers what the well has: water-gas ratio in place of water cut for gas, nothing for an injector', section: '4.4' },
  { route: 'wellperf', step: /^injector$/, at: /^state\.f\.wplt_(wfr|gfr|alq)v$/, text: /^([\d. ]*)$/, reason: 'the lists of the lift-curve table are suggested again for the well of an example; an injector has no water, gas or lift axis', section: '4.4' },
  { route: 'wellperf', step: /^file opened$/, at: /^exports\.(tables@\d+$|report\.((charts\.)?results: VLP tuning|results: (Results|Studies and tuning|Case summary)(\.|$)|inputs: Correlations and numerics\.\d|order of the results\.\d))/, reason: 'a file opened from another page: 6.4 kept the sensitivity, the bean schedule and the tuning of the session before in the report (opened on the page itself they went); a result goes with its well', section: '4.4' },
  // ── end wellperf ──
  // ── gaslift, gasdeliv, oilipr (lane C2) ──
  // every number, label and unit of the report, the CSV and JSON tables and the project file is equal; only the size of the plot and the page as it is read differ
  { route: 'gaslift', at: /^page\./, reason: 'what stands on the page is the new form itself: strip, answers, small tabs, notes in a fold. The values are compared by model, csv, json and project', section: '4.4' },
  { route: 'gasdeliv', at: /^page\./, reason: 'what stands on the page is the new form itself: answers, test points first, table and notes in a view of their own', section: '4.4' },
  { route: 'oilipr', at: /^page\./, reason: 'what stands on the page is the new form itself: answers, test points first, table and notes in a view of their own', section: '4.4' },
  { route: 'gaslift', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the plot of the report has the size and the sharpness it has on the page, which is the height left on the screen (it was 600 x 420)', section: '3.9, 4.4' },
  { route: 'gasdeliv', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the plot of the report has the size it has on the page, which is the height left on the screen (it was 600 x 340); its legend stands in rows over the plot and the axes end at the next whole step over the data (the pressure axis went to twice the data to make room)', section: '3.9, 4.4' },
  { route: 'oilipr', at: /^model\.results\.\d+\.items\.\d+\.(w|h)$/, reason: 'the plot of the report has the size it has on the page, which is the height left on the screen (it was 600 x 340); its legend stands in rows over the plot and the axes end at the next whole step over the data (the pressure axis went to twice the data to make room)', section: '3.9, 4.4' },
  { route: 'gaslift', at: /./, text: /does not lift the target rate/, reason: 'the advice "Use at least the minimum GLR" is left out where no GLR lifts the rate: there is no minimum to use', section: '4.4' },
  { route: 'gaslift', at: /./, text: /No total GLR up to|The point of balance|The well flows naturally|Target total GLR is not above/, reason: 'the numbers inside these sentences stand in the units of the screen; in Metric they were in Field units', section: '4.4' },
  { route: 'gaslift', at: /^csv@\d+$/, text: /the \S+ \S+ the well can support\./, reason: 'the same two sentences in the CSV table; every other line of the results is compared in the model', section: '4.4' },
  { route: 'gaslift', at: /^(fingerprint|run\.(outputs|run|shown))$/, reason: 'fingerprint and hashes follow the two sentences above (only the case without a minimum GLR); every number is compared in the model', section: '4.4' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.gaslift\.results\.\d+\.items\.\d+\.text$/, text: /does not lift the target rate|No total GLR up to/, reason: 'the page stored for the Quick Report holds the same two sentences', section: '4.4' },
  // ── end gaslift, gasdeliv, oilipr ──
  // ── welldyn (lane E1) ──
  { route: 'welldyn', at: /^page(\.|:)/, section: '4.5', reason: 'the page as it is read is the new form itself: three tabs, the driving values in the strip, short names on the tiles. The values are compared by state, model, csv, json, run hashes and project; label and unit of every field by the report' },
  { route: 'welldyn', at: /^state\.f\.(wd_foam|wd_glq|wd_hz)$/, section: '4.5', reason: 'until 6.4 these boxes held a number that was never set on the well (1000 ppm, 600 Mscf/d, 60 Hz as they opened); the strip shows and stores what the well has: 0 ppm = no foamer, empty on a well without that lift. No result reads them' },
  { route: 'welldyn', at: /^state\.f\.(wd_speed|wd_tabsel)$/, section: '4.5', reason: 'the speed is a switch and the charts are small tabs on every device: both are kept per device (wtspref_wd_speed, wtspref_wd_tab) as before, not in the record of the page' },
  { route: 'project', at: /^project\.storage\.keys\.wts_page_welldyn\.f\.(wd_foam|wd_glq|wd_hz|wd_speed|wd_tabsel)$/, section: '4.5', reason: 'the same five boxes of the page record, in the project file' },
  { route: 'welldyn', at: /^(model|json)\.results\.\d+\.items\.\d+\.(text|value)$/, text: /^(✗ Set up this well in (Well Performance|Nodal Analysis) first: .+|natural flow — add foamer or an intermittent programme (below|\(Set-up, Events\)))$/, section: '4.5', reason: 'two sentences of the report: the page is called Nodal Analysis since 6.4, and "below" was the place of the fields on the old long page' },
  { route: 'welldyn', at: /^(fingerprint|run\.(outputs|shown|run))$/, section: '4.5', reason: 'the marks of the report over all its words: they move with the two sentences above. Every line and number of the report is compared by model, the inputs and methods by run.inputs and run.methods; against a 6.4 page with these two sentences changed all marks are equal' },
  { route: 'welldyn', at: /^csv@\d+$/, text: /in (Well Performance|Nodal Analysis) first: |an intermittent programme (below|\(Set-up, Events\))/, section: '4.5', reason: 'the same two sentences in the table of the report' },
  { route: 'project', at: /^project\.storage\.keys\.wts_report_snapshots\.welldyn\.results\.\d+\.items\.\d+\.value$/, text: /^natural flow — add foamer or an intermittent programme (below|\(Set-up, Events\))$/, section: '4.5', reason: 'the same sentence in the page stored for the Quick Report' },
  { route: 'project', at: /^project\.storage\.keys\.wts_wellperf_model\.dyn\.cases\.\d+\.settings\.controls\.wd_level$/, section: '4.5', reason: 'a case keeps its depth in ft whoever saves it. The check calls the function in Metric without a press, and there release 6.4 wrote the number of the screen (741 m); with a press on Save case both write ft' },
  { route: 'welldyn', at: /^(model|json)\.results\.\d+\.items\.\d+\.text$/, text: /^✗ No stable operating point for this well at these settings: start from a static well \((Scenario → Start|Set-up, Start)\)\.$/, section: '4.5', reason: 'the place of the field Start: it stood in the card Scenario, it stands on the tab Set-up now' },
  { route: 'welldyn', at: /^csv@\d+$/, text: /start from a static well \(S/, section: '4.5', reason: 'the same sentence in the table of the report' },
  // ── end welldyn ──
  // ── buildup (lane E2) ──
  { route: 'buildup', at: /^page\./, reason: 'the page itself: six tabs, short names of the fields, one tab at a time. Report, tables, files and stored values are compared above', section: '4.6' },
  { route: 'buildup', at: /^(model|json)\.results\.\d+\.items\.\d+\.text$/, text: /^(✓ (Delta|Absolute) skin alert.*: none \(threshold |⚠ (Delta|Absolute) skin alert.*: not judged, |Skin is near the baseline: baseline —|There is no baseline yet: )/, reason: 'corrected: nothing could be judged here (a rate table, no baseline), and 6.4 said "none" with a green tick', section: '4.6' },
  { route: 'buildup', step: /^(own table analysed|its results)$/, at: /^(model|json)\.results\.\d+\.items\.\d+\.value$/, text: /^(none( on total skin \(may include geometric pseudo-skin\))?; raised at —, confirmed at —; threshold |not judged, )/, reason: 'the rows of these two alerts say the same', section: '4.6' },
  { route: 'buildup', step: /^(own table analysed|its results)$/, at: /^(model|json)\.results\.\d+\.items\.\d+\.(sem|level)$/, text: /^(green|amber|ok|warn)$/, reason: 'the colour of these lines', section: '4.6' },
  { route: 'buildup', at: /^csv@\d+$/, text: /skin alert/, reason: 'the same lines in the table of the report', section: '4.6' },
  { route: 'buildup', step: /^(own table analysed|its results)$/, at: /^(fingerprint|run\.(outputs|shown|run))$/, reason: 'the marks of the report over all its words, in the states with these lines', section: '4.6' },
  { route: 'buildup', at: /^model\.(results|inputs)\..*\.(w|h)$/, reason: 'the charts have the size of their box on the screen; until 6.4 every one was 720 x 300, stretched', section: '4.6' },
  { route: 'project', at: /wts_buildup_state\.(uiSel\.demo|touched\.bu_(pb|rs))|wts_page_buildup\.f\.bu_(pb|rs)/, reason: 'what an example has set is remembered, so that own data (or the next example) takes it out again', section: '4.6' },
  // ── end buildup ──
  // ── integrity (lead): the annulus limits moved from step ① to the tab Annuli of Nodal Analysis ──
  { route: 'integrity', at: /^(model\.results\.\d+\.items\.\d+\.text|json\.results\..*\.text|csv@\d+)$/, text: /annulus limit \(MAASP/, reason: 'the note names the place where the limits stand now (Nodal Analysis, Annuli; until 6.4 Well Performance, step 1)', section: '4.4' },
  { route: 'integrity', at: /^(model|json)\.results\.\d+\.items\.\d+\.(label|text)$/, text: /MAASP \((Well Performance ①|Nodal Analysis, Annuli)\)|\(MAASP\) entered on (Well Performance ①|Nodal Analysis, Annuli)/, reason: 'the same place, in the name of the row and in the warning when no limit is entered', section: '4.4' },
  { route: 'integrity', at: /^csv@\d+$/, text: /MAASP \((Well Performance ①|Nodal Analysis, Annuli)\)/, reason: 'the same row in the table of the report', section: '4.4' },
  { route: 'integrity', at: /^page\.lines\.\d+$/, text: /MAASP.*(Well Performance ①|Nodal Analysis, Annuli)/, reason: 'the same words on the page', section: '4.4' },
  { route: 'integrity', at: /^(fingerprint|run\.(outputs|shown|run)|project\..*integrity.*)$/, reason: 'the print of the page over the sentence above', section: '4.4' },
  // ── end integrity ──
  // ── historian: the storage this device uses at the moment of the reading (the whole app, not a number of the page) ──
  { route: 'historian', at: /^((model|json)\.results\.\d+\.items\.\d+\.value|page\.lines\.\d+)$/, text: /^(Site storage used \/ quota)?[\d.,]+ [kM]?B \/ [\d.,]+ GB$/, reason: 'storage used by all pages together: the saved pages of 6.5 are a few kB larger', section: '5.4' },
  { route: 'historian', at: /^csv@\d+$/, text: /Site storage used/, reason: 'the same row in the table of the report', section: '5.4' },
  { route: 'historian', at: /^(fingerprint|run\.(outputs|shown|run))$/, reason: 'the marks of the report over all its words move with that row; every row is compared by model', section: '5.4' },
  // ── end historian ──
];
