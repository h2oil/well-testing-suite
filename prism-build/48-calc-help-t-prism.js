// Help topics (docs/UI-PLAN.md 6.1): PRiSM. First the strip, the steps and the tools for pressure tests (lane B1), at the end rate data and DFIT (lane B2).
// Rows: topicOf() in 49-calc-help.js. Key of a tab = topic id; tests/help-prism.test.js compares both, field by field, with the page.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-prism', routes: ['prism'], build: function () {
var DEMO = '**Example** on ① Data, Load & check, then **▶ Analyse**.', ASYNC = { kind: 'manual', reason: 'the fit runs asynchronously: tests/help-prism.test.js presses the buttons and reads the numbers' };
function ex(title, setup, result) { return { title: title, setup: setup, result: result, check: ASYNC }; }
function sel(n, s) { return { sel: s, n: n }; }
function df(id, t, c, n, more) { return { id: id, view: 'desktop', target: t, alt: c, caption: c, setup: [{ action: 'prismDfit' }].concat(n ? [{ action: 'prismStep', args: n }, { scroll: t }] : [], more || []) }; }

// ── ① Data ──────────────────────────────────────────────────────────────
var load = { id: 'load', title: 'Load & check', alias: ['step-1', 'prism'], keywords: ['gauge file', 'import', 'CSV', 'LAS', 'workbook', 'columns', 'units'],
quick: ['Press **Choose file…** and take the gauge file, or open **Paste from a spreadsheet**. **Example** shows the page with a finished test.',
'Look at **Columns and units**: which column **Holds** time, pressure and rate, and in which **Unit**. A change counts at once.',
'Compare the picture and **What was read** with your job notes: number of points, hours, lowest and highest pressure.',
'Type the well values in the strip above. A value marked ⚠ typical is not from your well.',
'Press **▶ Analyse**. It picks the shut-in, draws the line, fits a model and opens the result.'],
inputs: ['Choose file…~prism_data_file~~~CSV, TXT, LAS or workbook (.xlsx) from the gauge or the data system. Headings with a unit, such as Pressure (psig), save you work.',
'Example~prism_data_demo~~~Loads a made-up drawdown of 55 points. It replaces your record and your well values, so with a record of your own it asks for a second press. ↶ brings all of it back.',
'Clear~prism_data_clear~~~Takes the loaded record away, after a second press. ↶ brings it back with its rates, periods and well values.',
'Pasted rows~prism_data_paste~~~Paste two or three columns with their headings: time, pressure, rate. Then press Load data.', 'Load data~prism_data_parse~~~Reads the text in the box again.',
'Detect again~prism_map_reset~~~Reads the columns from the headings again and drops your own choices.',
'Holds~prism_mapcol_0~~~What the column is. Set columns you do not need to ignore. Pressure must be the downhole gauge: wellhead pressure is not made into bottom-hole pressure here.',
'Time unit~prism_unit_time~~hours~Minutes read as hours leave k alone, but storage comes out 60 times too large and skin 2 too low. Date and time stamps become hours from the first stamp.',
'Pressure unit~prism_unit_pressure~~psia~Absolute or gauge as the file has it. PRiSM works in psia and adds 14.696 psi to a gauge reading.',
'Rate unit~prism_unit_rate~~STB/d~Unit of the rate column. Gas goes to Mscf/d.'],
outputs: ['The picture~Pressure orange, rate blue, one shade per flow period. The pressure must turn where the rate steps. When it does not, the clocks of the two columns differ.',
'N points, Time (h), Pressure (psia)~Compare with the job notes. A first pressure of zero is a surface reading: trim it.', 'Median Δt~The usual time between two readings.',
'Gaps~Places where the time step is more than ten times the usual one. Normal for a gauge that records faster after a valve moves.', 'Rate periods (auto)~How many flowing and shut-in periods the rates give.',
'Rows~The first and last rows of the whole file, after units and cleaning. A trim does not shorten this list.', 'Trimmed~How many of the points are in use after a trim. The button beside it goes to Clean & trim.'],
verdicts: ['⚠~The rates typed under Rates are in use~They stay for the next file and for the example. Press Clear them when they belong to another test.', '⚠~No rate in the file~Press Enter rates and type when the well was opened and shut, with the rates.', '⚠~Rates but no pressure~This is production data. Analyse as rate-only (decline) changes the module over.',
'⚠~The time unit could not be read~Hours are assumed. Pick the unit when the column is in something else.', '⚠~read as absolute~The heading gives no a or g. Press Read as gauge when the gauge was zeroed at surface.', '⚠~gives no unit that is known here~Pick the unit in the table. Until then the record before this one stays in use.'],
method: ['The columns are read from the headings, a unit in brackets counts. Rows without a number are left out, and rows out of order are sorted by time.'],
limits: ['One pressure record at a time. Keep more of them under Stored data.', 'The site pressure of the Units menu is not used here: gauge readings get 14.696 psi.'],
example: ex('The example of the page', ['**Example**.'], ['55 points, 0.01 to 120 h, 3,089.8 to 3,861.4 psia, one rate period of 850 STB/d.']),
problems: ['The pressure does not turn where the rate does.~Shift one of the two clocks in the spreadsheet, or type the rate changes under Rates.', 'Fewer points than the file has~A filter under Clean & trim is still on. It also works on the next file. Set both lists there back to none.', 'The date is read month first~Write the dates as year-month-day in the spreadsheet and paste again.'],
related: ['prism:well', 'prism:rates', 'prism:clean', 'historian'] };

var strip = { id: 'strip', title: 'Period and well values', keywords: ['pi', 'net pay', 'porosity', 'typical value', 'units'],
quick: ['Pick the **Flow period** you want to analyse, usually the last build-up.', 'Go from cell to cell with Tab and type the values of your well. Another unit goes behind the number: 12.8 m.',
'Replace every value with ⚠ typical. Enter on it without a change means: checked, it is right.', 'Press **▶ Analyse** again after a change. Until then the old model stays grey.'],
inputs: ['Flow period~prism_strip_period~~Automatic~Automatic takes the last shut-in with at least five points, else the last period. The tooltip gives its rate and hours.',
'Initial reservoir pressure p_i~prism_strip_pi~~~Before the test, at gauge depth, absolute. In a drawdown the skin hangs on it: 50 psi too high reads 0.4 more skin in the example. A build-up does not need it.',
'Rate q~prism_strip_q~~~Surface rate, stock-tank barrels or Mscf a day. For a build-up the last rate before shut-in. k goes up and down with it.', '↺ data~prism_strip_qback~~~Takes the rate of the file again after you typed one.',
'Net pay h~prism_strip_h~~~Thickness that flows, true vertical, from the logs. kh stays the same, k is kh divided by h.',
'Porosity φ~prism_strip_phi~~~From the logs, as a fraction: 0.18, not 18. It moves skin a little and the distance seen, not k.', 'Wellbore radius r_w~prism_strip_rw~~0.354 ft~Half the bit size: 0.354 ft is an 8-1/2 inch hole. Typing the diameter reads 0.7 too much skin.',
'Formation volume factor B~prism_strip_B~~~Reservoir barrels per stock-tank barrel, RB/Mscf for gas. From a PVT report, or from Estimate from PVT under Well & fluid.', 'Viscosity μ~prism_strip_mu~~~At reservoir pressure and temperature. k goes up and down with it: use the live-oil value, not dead oil.',
'Total compressibility c_t~prism_strip_ct~~~Oil, water, gas and rock together, about 1e-5 1/psi for oil. It moves skin a little and the distance seen.'],
outputs: ['q data~The rate comes from the file. Typing over it uses yours.', 'q table~The rate comes from the rows typed under ① Data, Rates, not from the file.', 'c_t 1.4e-5~Short for 0.000014.'],
verdicts: ['⚠~typical~A usual value that nobody entered. B, μ and c_t have it too while the PVT estimate rests on usual fluid data. The results name it, and the confidence stays at medium, until you enter or confirm it.'],
method: ['The cells show the same values as the card Well & Test. A change in one is a change in the other.', 'B, μ and c_t fall back to the PVT estimate when you empty them.'],
limits: ['Results stay in field units: psia, STB/d, md, ft.'],
example: ex('How the inputs move the example', ['Example, ▶ Analyse, then one change and ▶ Analyse again.'], ['As loaded: k 45.0 md, S +2.50.', 'h 42 instead of 35 ft: k 37.5 md, kh stays 1,576 md·ft.', 'p_i 4,250 instead of 4,200 psia: S +2.89.']),
problems: ['How do I change one digit?~The first click marks the whole number, the second one puts the cursor into it.', 'The value jumps back~It was refused: the line at the cell says why. Porosity must be below 1, the rate above 0.', 'A cell is missing on the phone~Press All 9 values.'],
related: ['prism:well', 'prism:periods', 'start:units'] };

var well = { id: 'well', title: 'Well & fluid', keywords: ['PVT', 'compressibility', 'viscosity', 'producing time', 'accept defaults'],
quick: ['Look at the first line of **Well & Test**: the kind of test found, and whether a value is missing or still a default.', 'Type **Net pay h**, **Porosity φ** and **Wellbore radius rw** as you have them from logs and hole size.',
'No PVT report? Empty **Formation volume factor B**, μ and c_t: an empty field takes the PVT estimate.', 'Then open **Estimate from PVT…** and type gravities, [[glossary#gor|GOR]] and temperature. The three values follow at once.', 'For a build-up check **Producing time tp** and **Shut-in time**: they come from the rates unless you type them.'],
inputs: ['Test type~prism_well_testType~~Auto-detect~Auto-detect reads it from the rates. Set it when the file has none, or for an injection test: a wrong type turns the sign of Δp.',
'Initial reservoir pressure pi~prism_well_pi~~~Before the test, at gauge depth, absolute. A drawdown needs it for the skin.', 'Rate q~prism_well_q~~~Surface rate of the period, for a build-up the last rate before shut-in.',
'Rate from the data~prism_well_q_fromdata~~on~Off: the rate you type counts for the whole test.', 'Producing time tp~prism_well_tp~~from the data~Hours of flow before the shut-in. When the rate changed: produced volume divided by the last rate. Too long a time makes [[glossary#pstar|p*]] too high, too short too low.',
'Shut-in time~prism_well_tShut~~from the data~On the clock of the record. Half a minute late bends the first minutes of the build-up.', 'pwf at shut-in~prism_well_pwf0~~from the data~The last flowing pressure. Every Δp of the build-up starts here, so an error goes straight into the skin.',
'Net pay h~prism_well_h~~~Thickness that flows, not the perforated length.', 'Porosity φ~prism_well_phi~~~As a fraction.', 'Wellbore radius rw~prism_well_rw~~0.354 ft~Half the bit size.',
'Fluid~prism_well_fluidType~~Oil~Gas works with pseudo-pressure and Mscf/d and needs gas gravity and temperature below.', 'Formation volume factor B~prism_well_B~~~Empty takes the PVT estimate.', 'Viscosity μ~prism_well_mu~~~Empty takes the PVT estimate.',
'Total compressibility ct~prism_well_ct~~~Empty takes the PVT estimate.', 'Accept all~prism_well_accept_all~~~Says that you checked all values marked default. Do it only when you did.', 'Estimate from PVT…~prism_well_pvt_btn~~~Opens the correlations for B, μ and c_t.',
'Reservoir temperature~prism_pvt_T_res~~180 °F~From the gauge at the end of the shut-in.', 'Rock compressibility cf~prism_pvt_cf~~4e-6 1/psi~From core, or from the builder below.', 'Oil gravity~prism_pvt_API~~35 °API~Of the stock-tank oil.',
'Solution-gas SG~prism_pvt_SG_g~~0.65~Air = 1, from the separator gas.', 'Solution GOR Rs~prism_pvt_Rs~~~Total GOR of a well above the bubble point. Blank: 500.', 'Bubble point Pb~prism_pvt_Pb~~~Blank: worked out from GOR, gravities and temperature.', 'Oil compressibility co~prism_pvt_co~~~Blank: worked out.', 'Z-factor~prism_pvt_Z~~~Gas. Blank: worked out from gravity, pressure and temperature.', 'Gas compressibility cg~prism_pvt_cg~~~Gas. Blank: worked out.',
'Water saturation Sw~prism_pvt_Sw~~0.2~From the logs.', 'Water compressibility cw~prism_pvt_cw~~3e-6 1/psi~Leave it unless you have a measured one.', 'Salinity~prism_pvt_salinity_ppm~~50,000 ppm~Of the formation water.',
'Use estimates for B, μ, ct~prism_well_pvt_use~~~Accepts the three estimates, so they no longer count as typical. A value that stands in a field is kept: empty the field first.',
'So~prism_ft_ct_So~~~Saturations of the compressibility builder. Blank ones come from the PVT card. Together they must be 1.', 'Sw~prism_ft_ct_Sw~~~Water saturation.', 'Sg~prism_ft_ct_Sg~~~Free gas in the pores. A few percent of it rule c_t.',
'co~prism_ft_ct_co~~~Blank: from the correlation.', 'cw~prism_ft_ct_cw~~~Blank: from the correlation.', 'cg~prism_ft_ct_cg~~~Blank: from the gas at reservoir pressure.', 'Rock compressibility~prism_ft_ct_method~~Hall (1953)~Which chart gives the rock part. Entered value takes your own.',
'φ~prism_ft_ct_phi~~~For the rock chart. Blank: from Well & Test.', 'cf~prism_ft_ct_cf~~~Only with Entered value.', 'Calculate~prism_ft_ct_calc~~~Fills the table of terms.', 'Write ct to Well & Test~prism_ft_ct_apply~~~Puts the sum into the field above.'],
outputs: ['Term table~What oil, water, gas and rock add. The largest one is worth checking first.', 'Pb, Rs, co~What the correlation gives at your pressure and temperature.'],
verdicts: ['✓~Well inputs complete~Nothing is missing. Values marked default are still to be checked.', '⚠~uses default inputs~The names behind it were never entered. Type them before you use the value.', '⚠~repeated time stamps~Two readings carry the same time. The derivative then runs on plain Δt instead of superposition time. Export the record with seconds.'],
method: ['c_t = So·co + Sw·cw + Sg·cg + cf. B, Rs and bubble point after Standing, viscosity after Beggs and Robinson, c_o after Vasquez and Beggs.'],
limits: ['Correlations are for normal oils. For volatile oil and condensate take the PVT report.', 'Skin and distance need φ, μ, c_t and r_w. k alone does not need φ, c_t and r_w.'],
example: ex('c_t of the example', ['Example, open Total compressibility (ct) builder.'], ['Oil 7.31e-6, water 6.8e-7, rock 3.78e-6: c_t 1.18e-5 1/psi, against 1.20e-5 in the field.']),
problems: ['Which GOR?~The solution GOR of the reservoir oil. Below the bubble point the producing GOR is higher and does not belong here.', 'Skin is not shown~One of φ, c_t and r_w is missing or not a fraction.'],
related: ['prism:strip', 'gaspvt', 'solgor'] };

var rates = { id: 'rates', title: 'Rates', keywords: ['rate history', 'multi-rate', 'choke changes', 'superposition'],
quick: ['Type one row per change: the hour it began, and the new rate. A shut-in is a row with rate 0.', '**Enter** goes to the next row. Or copy two columns, hours and rate, and paste them into the first cell.',
'Look at the chart beside the table: the steps must stand where the pressure turns.', 'Open **② Flow periods** and pick the period to analyse.'],
inputs: ['Time and rate rows~prism_mrate_new_t~~~Hours on the clock of the record, and STB/d or Mscf/d. The first row is the start of flow, usually 0.', 'New rate~prism_mrate_new_q~~~A rate with its unit is taken too, such as 135 m³/d.', '+ Add row~prism_mrate_add~~~Same as Enter in the last cell.'],
outputs: ['The chart~Your steps in blue over the pressure.', 'The line under the table~Says whether the rates of the file or those of the table are in use.'],
method: ['A build-up remembers how the well flowed before. With the steps PRiSM adds the effect of every rate (superposition). With one average rate the late build-up bends and looks like a fault or a boundary.'],
limits: ['A row in the table takes the place of the whole rate column of the file. The table stays when another file is opened: empty it with Clear them on Load & check.', 'With more than 20 changes the page shows one period, and a flowing record runs on plain Δt. Join small choke changes to one step of the same volume.'],
example: ex('A file without rates', ['The pressure drops for 8 hours and then builds up.', 'Rows: 0 and 850, 8 and 0.'], ['② Flow periods shows a drawdown from 0 to 8 h and a build-up after it.']),
problems: ['How exact must the times be?~The shut-in to the second when you want storage and skin. Earlier changes to a tenth of the time since they happened.', 'I have only daily volumes~Use them for the days before. For the last hours before the shut-in take the measured rate.'],
related: ['prism:periods', 'testlog', 'oilgas'] };

var clean = { id: 'clean', title: 'Clean & trim', keywords: ['filter', 'outliers', 'crop', 'tide', 'offshore', 'thin out'],
quick: ['First trim: drag the two marks on the chart to the part you need, then **Trim**. **Whole record** brings everything back.', 'Only when single points jump: set **Filter** to **Hampel (median outlier)** and press **Preview**.',
'A very large file: **Thin out points**, **Log-spaced (target N)**, with 300 to 500 points.', '**Apply** when the count in the preview looks right.', 'Look at the plot on ③ Diagnose before and after: the shape must be the same.'],
inputs: ['Filter~prism_clean_filter~~none~Hampel looks at 7 points and takes single jumps out. MAD looks at the whole record, so it can take a steep start away. The moving average rounds the first minutes: do not use it for storage and skin.',
'Thin out points~prism_clean_decim~~none~Log-spaced keeps the early minutes. Every Nth point throws them away.', 'N: every Nth point, or points to keep~prism_clean_decimN~~5~Its meaning goes with the list above.', 'X: one point per~prism_clean_bin~~5 min~For One point per X minutes.',
'Use from~prism_clean_tstart~~~Hours. Blank: from the start.', 'Use to~prism_clean_tend~~~Hours. Blank: to the end.', 'Preview~prism_clean_preview~~~Counts only, nothing changes.', 'Apply~prism_clean_apply~~~The record in use is made again from the file with these settings.',
'From~prism_crop_tstart~~~Start of the part to keep, or drag the left mark.', 'Row from~prism_crop_istart~~~The same as a row number.', 'To~prism_crop_tend~~~End of the part to keep.', 'Up to row~prism_crop_iend~~~The same as a row number.', 'Trim~prism_crop_apply~~~Uses the part between the marks.', 'Whole record~prism_crop_reset~~~Undoes the trim.',
'Depth~prism_tide_depth~~~Of the reservoir, for the compressibility from the tide.', 'Theoretical M2 amplitude~prism_tide_theom2~~1 psi~From a tide table for the field.', 'Min duration~prism_tide_minDur~~48 h~A shorter record is marked as poorly resolved.',
'Run tide analysis~prism_tide_run~~~Fits the ticked tides to the record.', 'Apply correction~prism_tide_apply~~~Takes the fitted tide off the pressures in use.', 'Reset~prism_tide_reset~~~Puts the pressures of before back.'],
outputs: ['Before and After~Number of points. More than one in twenty gone means the filter is too strong.', 'What stays~Points, hours and the first and last rows after the trim.', 'M2 amplitude~A few tenths of a psi to a few psi are normal. Hundreds of psi are the test itself, not a tide.'],
method: ['Filter and thinning work on the file, the trim on what is left. The tide is a sum of sines with known periods. A straight drift is taken off first.'],
limits: ['Filter, thinning and trim stay set. They work on the next file too, also on the example: set the lists back to none first.', 'Tide only on a long quiet shut-in offshore. On a flowing period it reads the pressure change of the test as a tide.'],
example: ex('Thin the example', ['Example, Log-spaced (target N), 20, Preview.'], ['Before: 55 points → After: 20 points.']),
problems: ['The derivative is noisy~Raise L on ③ Diagnose first. That leaves the data as they are.', 'I trimmed too much~Whole record, then again.'],
related: ['prism:load', 'prism:plot'] };

var gauges = { id: 'gauges', title: 'Gauges & events', keywords: ['gauge resolution', 'serial number', 'calibration', 'sequence of events'],
quick: ['Open **Add a gauge** and type at least **Serial** and **Resolution** from the calibration sheet, then **Add gauge**.', 'The first gauge is the primary one. Its resolution is checked against your data at once.',
'Under **Sequence of events** give each opening, choke change, shut-in and sample with its hour. The form closes after each one.', 'No rates in the file? **Seed flow periods from events** makes the rate steps out of them.'],
inputs: ['Serial~prism_ft_g_serial~~~As stamped on the gauge. It is printed in the report.', 'Type~prism_ft_g_type~~Quartz~For the report.', 'Range~prism_ft_g_range~~~Highest pressure of the calibration. The highest pressure of the job must stay below it.', 'Resolution~prism_ft_g_res~~~Smallest step the gauge can show, not its accuracy: about 0.01 psi for quartz.',
'Accuracy~prism_ft_g_acc~~~From the calibration sheet, for the report.', 'Calibration date~prism_ft_g_cal~~~As year-month-day.', 'Depth~prism_ft_g_depth~~~Measured depth of the gauge.', 'Temperature rating~prism_ft_g_temp~~~Checked by the test programme.', 'Memory~prism_ft_g_mem~~~Number of readings it can hold.',
'Battery life~prism_ft_g_bat~~~At job temperature: heat shortens it.', 'Sample interval~prism_ft_g_smp~~~One second while the well is opened or shut.', 'Add gauge~prism_ft_g_add~~~Puts it into the table.',
'Clock at t = 0~prism_ft_clock~~~Date and time of hour 0 in UTC, not local time.', 'Set clock~prism_ft_clock_set~~~Needed only when you give events by clock time.', 'Event~prism_ft_e_type~~Open~Open, close and choke change can make rate steps.', 't~prism_ft_e_t~~~Hours on the clock of the record.', 'or clock~prism_ft_e_time~~~Instead of hours, after Set clock.',
'Rate~prism_ft_e_q~~~Rate that holds from this event on.', 'Choke~prism_ft_e_choke~~~In 64ths, for the report.', 'Note~prism_ft_e_note~~~What happened, as you would write it in the job log.', 'Add event~prism_ft_e_add~~~Puts it into the table.',
'Seed flow periods from events~prism_ft_seed~~~Writes the steps into the table under Rates and replaces what stood there.', 'Undo~prism_ft_undo~~~Brings the table of before back.', 'Clear events~prism_ft_e_clear~~~Takes all events away.'],
outputs: ['Expected semilog slope~The change per log cycle of your test, against the resolution of the gauge.', 'Marks on the plots~Events stand as marks on the history and the diagnostic plots.'],
verdicts: ['✓~is the pressure change across the derivative window large enough~The gauge resolves the late derivative.', '⚠~below~Late points move less than one step of the gauge. Take their derivative as noise and end the fit window before them.', '⚠~No gauge in the register~Add the gauge whose data you analyse.', '⚠~Enter the clock time at t = 0 first~Type the date and time of hour 0, or give the event in hours.'],
method: ['A derivative point is below resolution when the pressure across its window moves less than one gauge step. Ten steps and more get ✓.'],
limits: ['Seeding needs a rate at every opening.'],
example: ex('A quartz gauge on the example', ['Example, ▶ Analyse. Serial Q-1, resolution 0.01 psi, Add gauge.'], ['✓ The derivative window spans 15.7 psi, 1,570 times the resolution.']),
problems: ['Where do I see the check on the plot?~③ Diagnose, Plot: the line Gauge resolution check under the plot.', 'The events stand at the wrong hour~The clock is UTC. Take the time zone off.'],
related: ['prism:plot', 'prism:rates', 'prism:design'] };

var stored = { id: 'stored', title: 'Stored data', keywords: ['second gauge', 'datasets', 'prism file'],
quick: ['**Save working data as gauge** keeps the record you have now under a name.', 'Load the next gauge on **Load & check** and save it too.', '**+ Sample from gauge** makes a smaller set, with its own hours, filter and thinning.', '**Activate** on a set puts it into use. **Diff vs…** shows two gauges against each other.'],
inputs: ['Save working data as gauge~prism_dsets_add_working~~~Do it before you load another file: ↶ does not bring back a record that a file replaced.', 'Import .prism~prism_dsets_import~~~Opens a PRiSM file with its records and its analysis.', 'Export .prism~prism_dsets_export~~~A file with records and analysis of PRiSM only. Save in the header keeps the whole project.'],
outputs: ['Gauge Data~Records as loaded: points, hours, source.', 'Analysis Data~Sets made from a gauge. Only one is in use.'],
method: ['Two gauges at different depths should differ by the same weight of fluid all the time. A difference that drifts means a gauge problem, or gas and water moving between them.'],
limits: ['Workbook files are loaded on Load & check first, then saved here.', 'A record too large for the storage of the device has to be loaded again next time.'],
example: ex('Keep the example', ['Example, Save working data as gauge.'], ['One gauge with 55 samples, 0.01 to 120 h.']),
problems: ['The dataset of the last session is missing~The device had no room for it. Load the file again, or open the project file.'],
related: ['prism:load', 'prism:compare', 'start:saving'] };

// ── ② Flow periods ──────────────────────────────────────────────────────
var periods = { id: 'periods', title: 'Flow periods', alias: ['step-2'], keywords: ['build-up', 'drawdown', 'shut-in', 'producing time', 'Horner time'],
quick: ['Press the band of the build-up in the picture, or its row under **Analyse**.', 'Compare **Start (h)**, **End (h)** and the rate with the job log.', 'Look at the **Log-log preview**: a clean period has a smooth curve from the first minute on.', 'Tick **On plots** to lay another period over it.', 'Press **▶ Analyse**, or go on to **③ Diagnose**.'],
inputs: ['Shut-in time~prism_fp_tshut~~from the data~Set it when the first seconds of the build-up bend up or down.', 'Producing time tp~prism_fp_tp~~from the data~Only for one flow period before the shut-in. With rate steps leave it blank.',
'Use all data~prism_fp_all~~~Takes the whole record as one period.', 'Crop data…~prism_fp_crop~~~Goes to the trim.', 'Edit rates~prism_fp_rates~~~Goes to the table of rate changes.'],
outputs: ['Rate & pressure history~A band per period, the picked one stronger.', 'The line under the preview~Points, first and last Δt, kind of test and the pressure Δp starts from.'],
method: ['A new period starts wherever the rate changes. For a shut-in Δp is counted from the last flowing pressure, for a drawdown from p_i.', 'The build-up is the period to trust: the rate is zero, so it is known. A drawdown carries every small change of the choke.'],
limits: ['The list shows up to 20 periods. With more, analyse the whole record.'],
example: ex('A drawdown and a build-up', ['Rates with the rows 0 and 850, 8 and 0.'], ['Two rows: #1 Drawdown, 0 to 8 h, and #2 Build-up from 8 h on.']),
problems: ['Only one period~The file has no rates. Enter them with Edit rates.', 'Several periods within a few minutes~The rate column jumps. Type the steps under Rates instead.', 'The build-up starts too early~The valve was closed slowly. Set Shut-in time to the moment the pressure turns.'],
related: ['prism:rates', 'prism:plot'] };

// ── ③ Diagnose ──────────────────────────────────────────────────────────
var plot = { id: 'plot', title: 'Plot', alias: ['step-3'], keywords: ['derivative', 'Bourdet', 'log-log', 'smoothing', 'storage', 'half slope'],
quick: ['Start with **Log-log**. Orange is the pressure change, green its derivative.', 'Read the green curve from left to right: hump, flat part, then what comes after it.', 'The flat part is [[glossary#iarf|radial flow]]. Its height gives kh: the lower, the better the rock.', 'Rough green points? Press **Auto** beside **L**. Stay at 0.3 or below when you can.', 'Turn on **Regimes** for names on the curve and **Model** for the fit.', 'Go on with **Straight line** for k and skin.'],
inputs: ['Log-log, Semilog, Horner, History, √t~~~Log-log~Log-log to see what flows. Semilog and Horner for the line, History for the whole record, √t for a fracture. More of them stand under Options.', 'L~prism_plot_L~~0.15~Width of the smoothing in log cycles. Too much wipes out a dip or a short flat part.',
'Auto~prism_plot_autoL~~~Takes L from the noise: 0.10 for clean data up to 0.50.', 'Model~prism_plot_model~~on~Shows the curve of the last fit.', 'Regimes~prism_plot_regimes~~~Names the parts of the derivative.', 'Reset view~prism_plot_reset~~~After zooming with the wheel, a drag or two fingers.', 'Options~prism_plot_options~~~More plots, the time function, and Align the model with the data.', 'Time function~~~Auto~Under Options, for a build-up or several periods. Auto takes superposition for a build-up after several rates. Elapsed Δt is right for one drawdown only.'],
outputs: ['Slope 1 at the start~Wellbore storage: the gauge sees the well, not the rock. [[glossary#afterflow|Afterflow]] or gas in the well makes it long.', 'Hump~Storage with skin. The higher it stands over the flat part, the more skin.', 'Flat~Radial flow. Only here k and skin can be read.', 'Slope 1/2~Flow along a fracture, a channel or a horizontal well. Slope 1/4: a fracture that is not very open.', 'Slope −1/2~The well is open over a part of the pay only.',
'Rises to twice the height~One fault. Bends to slope 1 at the end of a drawdown: the reservoir is closed.', 'Falls at the end~Pressure support, a better zone, or in a build-up a closed reservoir.', 'Dip~Fissures feeding the well, or two layers.'],
verdicts: ['⚠~repeated time stamps~Two readings with the same time. The derivative runs on plain Δt: late build-up points then lie too low.', '⚠~change by less than the gauge resolution~The late points are noise of the gauge. Do not read a boundary from them.'],
method: ['The derivative is the slope of the pressure against the logarithm of time, taken over L to both sides (Bourdet). For a build-up time is changed so that the flow before the shut-in is taken off.'],
limits: ['A shape at the very end, within the last L of the data, can come from the calculation alone.', 'Several reservoirs give the same shape. Geology decides between them.'],
example: ex('The example', [DEMO], ['Flat from about 0.5 h on at 52.5 psi. One hump, no boundary.']),
problems: ['The flat part is missing~The test was too short, or storage too long. k from this test is an estimate only.', 'The derivative goes down at the start~The shut-in time or the first pressure is wrong. Set it on ② Flow periods.', 'A bump at one hour that no model has~Look at the event list: a valve, a leak or fluid moving in the well.'],
related: ['prism:line', 'prism:pick', 'prism:models'] };

var line = { id: 'line', title: 'Straight line', keywords: ['Horner', 'MDH', 'semilog', 'p*', 'flow efficiency', 'damage ratio'],
quick: ['Open **Straight line**. The page has already taken the longest flat part of the derivative.', 'Check the two marks on the plot: both must stand inside radial flow. Drag one (the other stays), or type **Line from Δt** and **Line to Δt**.', 'Read **k (md)** and **Skin S**.', 'Look for ✓ **Derivative plateau**: line and derivative give the same k.', '**Store in report** when you want this line in the report.'],
inputs: ['Method~prism_sl_method~~Automatic~MDH for a drawdown, Horner for a build-up after one rate, superposition after several.', 'Line from Δt~prism_sl_t0~~found~After the hump: about one and a half log cycles after slope 1 ends.', 'Line to Δt~prism_sl_t1~~found~Before the derivative leaves the flat part.',
'Auto window~prism_sl_auto~~~Goes back to the window the page finds.', 'Work out~prism_sl_run~~~Calculates again with your window.', 'Use as start values~prism_sl_seed~~~Gives k, S and C of the line to the fit.', 'Store in report~prism_sl_report~~~Keeps this result for the report.',
'Net pay h~prism_sl_h~~~This field and those down to Rate q for D·q serve Split the skin only.', 'Perforated interval hp~prism_sl_hp~~~Open length. Less than h gives skin without any damage.', 'Wellbore radius rw~prism_sl_rw~~~From the well values.', 'kv/kh~prism_sl_kvkh~~1~Often 0.1 in layered sand. The lower, the more skin of partial opening.', 'Well deviation θ~prism_sl_theta~~~From vertical. A slant takes skin away.', 'Fracture half-length xf~prism_sl_xf~~~Of a fractured well.', 'Non-Darcy D~prism_sl_D~~~Skin per unit of rate, for gas.', 'Rate q for D·q~prism_sl_q~~~Rate of this period.',
'Split the skin~prism_sl_decomp_run~~~Takes the parts of shape and rate off. What is left is damage.', 'Rate q and apparent skin~prism_sl_dq_0~~~One row per flow period.', 'Add period~prism_sl_drow~~~One more row.', 'Fit S and D~prism_sl_dfit~~~Line through skin against rate.'],
outputs: ['m~Pressure per log cycle on the line. Steeper means less kh.', 'kh, k~Flow capacity, and that divided by h.', 'p at 1 h~On the line, not measured. The skin is worked out from it.', 'Skin S~0 is a clean well, plus is damage or restricted entry, minus is stimulated.', 'p*~Pressure at endless shut-in. In a new well this is the reservoir pressure, in an old field it is above the average.',
'ΔpS~Pressure lost at the well because of skin. It could be won back.', 'FE, DR~Share of the drawdown that works, and its inverse. FE 0.76: the well gives 76 % of what it could.', 'J, J ideal~Rate per psi as it is, and without skin.', 'rw′~Radius of a clean well that would flow the same.', 'r_inv~How far the test has seen.', 'C, unit slope~Storage from the first points. Not seen: the record starts too late.', 'R²~Of the line only. Even a wrong window gives nearly 1.', 'S_pp, S_θ, S_mech~After Split the skin: what partial opening and slant do, and what is left as damage.'],
verdicts: ['✓~Derivative plateau~Line and flat part agree within 5 % in kh and 0.3 in skin. Use the numbers.', '⚠~Straight-line and derivative-plateau results disagree~The window is not in radial flow. Move the marks to the flat green part.', '⚠~No unit-slope~The record starts after storage. C cannot be found, k and skin can.', '⚠~No clear radial-flow~The last log cycle was taken. Write estimate behind these numbers.', '⚠~starts before the end of storage~Move the left mark to the right.', '⚠~are not shown: enter~A value is still typical. Enter it, then ΔpS, FE and J appear.', '⚠~Initial pressure pi not set~Skin is wrong until you type p_i.'],
method: ['Oil: kh = 162.6·q·B·μ / m. Skin from p at 1 h, k and φ·μ·c_t·r_w². Gas uses pseudo-pressure.', 'The window is the longest part where the derivative stays level. Below half a log cycle the result is weak.'],
limits: ['Only for radial flow. A fractured or horizontal well has it late or never.', 'The split of the skin is a screening. Without the open length all skin looks like damage.'],
example: ex('The example, MDH', ['Example, ③ Diagnose, Straight line.'], ['Window 7.42 to 120 h, m 120.8 psi/cycle, kh 1,574 md·ft, k 45.0 md, S 2.49.', 'ΔpS 261 psi, FE 0.765, J 0.766 STB/d/psi, r_inv 1,548 ft.']),
problems: ['Line and model differ~More than 10 % in k is marked yellow at the right. Trust the one whose window or curve lies on the flat part.', 'p* is above the first pressure~The producing time is too long. Check it on ② Flow periods.', 'FE above 1~The skin is negative: the well is stimulated.'],
related: ['prism:plot', 'prism:skin', 'prism:fit'] };

var pick = { id: 'pick', title: 'Pick on plot', keywords: ['line tools', 'fracture', 'fault distance', 'slope'],
quick: ['Choose the plot first. The list shows only the tools that suit it.', 'Press **Pick radial plateau → kh**, then the flat part of the green curve.', 'Read the result under **Results**. The line stays on the plot.', 'A shape before or after the flat part? Press the tool that names it, then that part of the curve.', 'Not sure what a part is? **Measure slope → flow regime** and two presses tell you.'],
outputs: ['Pick radial plateau~kh, k, skin and the distance seen.', 'Unit slope~Storage C. Press an early point.', '½-slope, ¼-slope~Length and opening of a fracture. They need k: pick the plateau first.', '−½ slope~Spherical permeability of a partly opened well.', 'Dip~ω and λ of a fissured reservoir.', 'Boundary doubling, Boundary onset~Distance to a fault. Doubling is surer than onset.', 'Late slope, Second plateau~Kind of boundary, and the angle between two faults.', 'Late unit slope~Size of a closed reservoir. Only on a drawdown.', 'Horizontal tools~Early and late flat parts and the half slope between them.', 'Slope 0, 1/4, 1/2, 1, −1/2~What Measure slope tells: radial, fracture with little opening, linear, storage or closed, spherical.'],
verdicts: ['⚠~The derivative is not flat here~Pick a point further in, or raise L. The tool still gives a number.', '⚠~The data is not on a unit slope here~Storage is over before the first point. C cannot be picked.', '⚠~Needs k~Pick the radial plateau first, or run a fit.', '⚠~Pick a point where the derivative is between~For doubling the point must lie between one and two times the plateau.'],
method: ['Each tool puts the picked point into the textbook formula of that flow, with the well values of the strip. Esc leaves a tool.'],
limits: ['A pick is as good as the point you press. Use it to check the fit, not in its place.', 'One pick reads one part. The fit reads the whole curve.'],
example: ex('Plateau of the example', ['Example, Pick on plot, plateau tool, press the green curve near 30 h.'], ['Δp′ 52.4 psi: kh 1,575 md·ft, k 45.0 md, S 2.50, r_inv 1,548 ft.']),
problems: ['Nothing happens on a press~Press on a curve, not beside it. On the phone zoom in first.', 'The tool I need is not in the list~It belongs to another plot: line tools of Horner, √t or Spherical show with that plot.'],
related: ['prism:plot', 'prism:line'] };

var gas = { id: 'gas', title: 'Gas / deliverability', keywords: ['AOF', 'IPR', 'pseudo-pressure', 'turbulence', 'rate-dependent skin', 'Vogel'],
quick: ['Open the card you need. **Deliverability** makes the inflow curve from the flow periods.', 'Check **p̄r (psia)**: the average reservoir pressure, for a new well p_i.', 'Check the table: one row per flow period, rate and last flowing pressure.', 'Press **Compute IPR**, for gas **Compute AOF**.', 'Gas well: compare the skin of each rate under rate-dependent skin.'],
inputs: ['p̄r~prism_dl_pr~~p_i~Average pressure of the drained area. For an old well take p* less a correction, not p_i.', 'Bubble point pb~prism_dl_pbub~~from PVT~Below it the oil curve bends down.', 'Flow efficiency FE~prism_dl_fe~~1~From the straight line, to see the well without skin.', 'AOF back-pressure~prism_dl_pb~~14.65 psia~Gas: the pressure the open flow is worked out to.', 'Test type~prism_dl_type~~Single point~Gas: the kind of test. One point takes n = 0.85 for granted.', 'pws before~prism_dl_pws0~~~Gas: shut-in pressure before the period.', 'Point~prism_dl_k0~~~Gas: Transient, or Stabilised when the pressure held steady.',
'Rate and flowing pressure~prism_dl_q0~~~Rate and last pwf of each period. The pressure must be nearly steady.', 'Flowing pressure~prism_dl_pwf0~~~Same row.', 'Compute IPR~prism_dl_run~~~Works out the curve.', 'Points from the flow periods~prism_dl_reset~~~Fills the table from the data again.',
'Use normalised pseudo-time~prism_gas_pt~~off~Gas with a large pressure change or long storage.', 'Periods~prism_rs_include~~all~Rate-dependent skin: which periods get a line of their own.', 'Analyse each period~prism_rs_run~~~Draws one line per period and sets skin against rate.'],
outputs: ['Productivity index J~Rate per psi above the bubble point.', 'Maximum rate qmax, AOF~Rate at zero, or at the atmosphere. A number to compare wells, not a rate to produce.', 'C, n~Gas curve on log paper: n from 0.5 (turbulent) to 1.', 'S and D~Skin of the rock, and what turbulence adds per rate. Only the first can be treated.'],
verdicts: ['⚠~No extended~Isochronal gas tests need one stabilised point. Mark it in the table.', '⚠~D < 0~Skin falls with rate: the well cleaned up during the test.', '⚠~No flowing period with pressure samples~Enter rates, or use the page of the inflow curve.'],
method: ['Oil: straight line above the bubble point, Vogel below. Gas: q = C·(p̄r² − pwf²)ⁿ and a·q + b·q². Both are the engines of [[oilipr]] and [[gasdeliv]].', 'Gas tests use pseudo-pressure m(p), so that Z and viscosity change with pressure.'],
limits: ['A short transient test gives a J that is too high: it still falls with time.', 'One oil point gives J only when skin and pressure are right.'],
example: ex('Inflow of the example', ['Example, Gas / deliverability, Compute IPR.'], ['J 0.766 STB/d/psi, bubble point 2,383 psia, highest rate 2,405 STB/d.']),
problems: ['A card is missing~Deliverability needs a flow period with a rate, rate-dependent skin needs two. Type the rates under Rates.', 'The gas gravity is asked for~Type it under Well & fluid, Estimate from PVT.'],
related: ['oilipr', 'gasdeliv', 'prism:line', 'wellperf'] };

var deconv = { id: 'deconv', title: 'Deconvolution', keywords: ['multi-rate', 'constant-rate response', 'initial pressure'],
quick: ['Use it when the test has several rates or build-ups and one build-up alone is too short.', 'Check the line on top: number of rate changes and reference rate.', 'Press **Run deconvolution** and wait for **Converged**.', 'Compare the calculated pressure with the data: **RMSE** should be near the gauge noise.', 'Read the response like a drawdown of the whole test length.'],
inputs: ['Nodes~prism_dec_nNodes~~80~Points of the answer. More of them make it slower, not better.', 'Smoothing λ~prism_dec_lambda~~auto~Higher is smoother. Too smooth hides boundaries, too little makes waves.', 'Δt min~prism_dec_tauMin~~auto~Start of the answer, in hours.', 'Δt max~prism_dec_tauMax~~auto~End, usually the length of the record.', 'Run deconvolution~prism_dec_run~~~Some seconds for a large record.'],
outputs: ['Response~Pressure and derivative as if the well had flowed at one rate all the time.', 'Initial pressure p_i~Worked out from the rate changes. Compare it with your value.', 'RMSE~Misfit of the rebuilt pressure history.', 'Apply estimated pi~Writes the pressure found into the well values.', 'Use response as analysis data~Puts the response in the place of the record. Restore measured data brings the record back.'],
verdicts: ['⚠~Only one flow period~p_i cannot be found here: your value is held.', '⚠~Poor reconstruction~The rates or their times are wrong. Repair them first.'],
method: ['It looks for the one curve that gives the measured pressures when all rate steps are added up. The curve is kept smooth, so the noise stays out. Method of von Schroeter, Hollaender and Gringarten.'],
limits: ['Skin and storage must stay the same during the whole test.', 'Wrong early rates make a false boundary at the end. Nothing in the result shows it.', 'Gas is treated like a liquid.'],
example: ex('The example', ['Example, Deconvolution, Run deconvolution.'], ['Converged, RMSE 0.03 psi. ⚠ one flow period: p_i stays at 4,200 psia.']),
problems: ['The derivative has waves~Raise λ, for example 1e-2, or leave the clean-up period out with Trim.', 'p_i comes out too high~A flow before the record is missing in the rates.'],
related: ['prism:rates', 'prism:plot'] };

var compare = { id: 'compare', title: 'Compare', keywords: ['overlay', 'two gauges', 'copy plot', 'difference'],
quick: ['Open **Plot tools** and pick a period or a model in **Add overlay…**. It is drawn over the data.', 'Lay two build-ups of the same well over each other: the flat parts should have the same height.', 'Compare a second gauge under **Compare two datasets**, A and B, then **Compare**.', '**Copy plot** and **Copy data (TSV)** go straight into a message or a spreadsheet.'],
inputs: ['Show flow-regime markers~prism_ann_show~~on~Names of the flow parts on the plot.', 'Derivative smoothing L~prism_ann_L~~~Smoothing of the derivative, as on Plot.', 'Auto L~prism_ann_autoL~~~Takes L from the noise of the data.'],
outputs: ['Overlays~Curves over the plot, each with a tick and its own colour.', 'Compare two datasets~The difference of both over time.', 'Flow-regime markers~What was found on the derivative, and at which hour.', 'Fit comparison~Shows when you saved more than one fit.', 'Export PNG, PDF report, XML~The picture, the report and the data with results.'],
method: ['Same well, same flat height: the reservoir did not change. A higher hump on the later test means more skin. A shift in time only means other storage.'],
limits: ['The model overlays use the present parameters, they are not fitted.'],
problems: ['The second gauge is not in the list~Save it under ① Data, Stored data.'],
related: ['prism:stored', 'prism:saved'] };

// ── ④ Model & fit ───────────────────────────────────────────────────────
var fit = { id: 'fit', title: 'Fit', alias: ['step-4'], keywords: ['regression', 'match', 'confidence', 'AIC', 'not determined'],
quick: ['**▶ Analyse** ends here. Look at the plot: the dashed lines must lie on the points from the hump to the end.', 'Read **Result ±95 %** in the table. A small ± means the data fix the value.', 'Look at the strip under the plot: a wave in the residual means another model or window.', 'Under **Other models** press **Try** when ΔAIC is below 2: the data cannot tell those models apart.', 'Changed a start value or the window? Press **Run fit**.'],
inputs: ['Δt~prism_reg_tmin~~start~Hours. Leave the first seconds out when the valve moved slowly.', 'to~prism_reg_tmax~~end~Hours. End before points that the gauge cannot resolve.', 'Fit~prism_reg_objective~~Δp and Δp′~Both curves on log scale, as you see them. Δp only follows the pressure and can miss the shape.',
'k~prism_reg_k~~~Start value. Any value within ten times is near enough.', 'C~prism_reg_C~~~Start value of the storage.', 'S~prism_reg_S~~~Start value of the skin.', 'Fix k~prism_reg_freeze_k~~off~Holds the start value. Fix what you know from elsewhere, not what you hope.', 'Fix C~prism_reg_freeze_C~~off~When the record starts after storage.', 'Fix S~prism_reg_freeze_S~~off~Rarely right.',
'Estimate pi~prism_reg_floatpi~~off~Lets the fit find p_i. It needs a long flat part.', 'Run fit~prism_regress_run~~~Fits the model that is named on top.', 'Ranges~prism_regress_boot~~~200 fits on shuffled misfits. Take it when the points scatter.', 'Rank models~prism_regress_auto~~~Tries the models that suit the shape and lists the best.', 'Run again~prism_am_run~~~Ranks the models once more, after a change of window or inputs.', 'Choose models…~prism_am_choose~~~You say which models are tried.', 'Change…~prism_fit_change~~~Another model from the library.', 'Options~~~~Dimensionless parameters and presets.'],
outputs: ['Result ±95 %~The range that the scatter of the data allows. Wrong h, B or μ is not in it.', 'Limits~The fit never leaves them. A result at a limit is no result.', 'ΔAIC~Distance to the best model: under 2 no difference, over 10 clear. A model with more unknowns has to earn it.', 'Details of the fit~R², misfit in psi, kh, C_D, distance seen, and the ranges of Ranges.', 'Ranking of all models~Every model tried, with its own k, S and warnings.', 'Residual~Data less model.'],
verdicts: ['✓~converged~The fit has settled. It does not say that the model is right.', '⚠~not determined~The data leave this value open. Do not report it. Often C, when the record starts late.', '⚠~Fit failed~Nothing was changed. Take the values of the straight line as start, or release a fixed one.', '⚠~poorly determined~The range is wide, or two values pull against each other. Prefer the simpler model.'],
method: ['The page varies k, C, S and the model values until the squared misfits are smallest (Levenberg and Marquardt). For a build-up the flow before it is part of the model.', '▶ Analyse draws the line, tries the models and refines the best. Under ΔAIC 2 it takes the simpler one.'],
limits: ['A perfect fit is no proof: several models can fit one test.', 'Horizontal and layered models take up to some 20 seconds.', 'k is only as good as h, B, μ and the rate.'],
example: ex('The example', [DEMO], ['Homogeneous, k 45.0 ±0.21 md, C 8.47e-4 bbl/psi, S 2.50 ±0.04, R² 1.00000, misfit 0.25 psi.', 'Next models: ΔAIC 2.0. They add a value that the data do not need.', 'With S fixed at 0 the fit fails: R² 0.71.']),
problems: ['The model misses the hump~C or the shut-in time. Fix nothing and check the first pressure.', 'It fits early and misses late~Something is out there: a fault, a boundary, a second zone. Look at Models.', 'The model is grey~An input or the period changed after the fit. The chip says which. Press ▶ Analyse.'],
related: ['prism:models', 'prism:skin', 'prism:rail'] };

var hand = { id: 'hand', title: 'Match by hand', keywords: ['type curve', 'pressure match', 'time match'],
quick: ['Drag the model curve until its flat part lies on the green points.', 'Then move it left or right until the hump fits.', 'Read k, C and S beside the plot (on the phone below it) while you move.', 'Press **Use this match**, then **Run fit** on the tab Fit to refine it.'],
inputs: ['Align by itself~prism_match_auto~~~Puts the curve on the points. The shape stays.', 'Back to the model~prism_match_reset~~~Where the last fit left it.', 'Use this match~prism_match_apply~~~Makes k, C and S of this position the current result.', '▲ ▼ ◀ ▶~prism_match_up~~~One press moves it 0.05 log cycle: up or down is k, left or right is C and S. The arrow keys do the same.', '◀~prism_match_left~~~To the left.', '▼~prism_match_down~~~Down.', '▶~prism_match_right~~~To the right.'],
outputs: ['log PM~How far up the curve stands. It gives kh.', 'log TM~How far to the side. With k it gives C, and through it the skin.', 'S (corrected)~Skin of the curve, corrected for the well values.', 'RMSE log Δp, Δp′~Misfit in log cycles. About 0.01 is as good as the eye can do.'],
method: ['The type curve method of the time before computers. It shows what the fit does, and helps when the fit runs away.'],
limits: ['The shape of the curve does not change here. Storage and skin of the shape come from the parameters of the model.'],
example: ex('Two presses up on the example', [DEMO, '④ Match by hand, ▲ twice.'], ['k goes from 45.0 to 35.8 md. Align by itself brings back 45.0 md.']),
problems: ['S jumps when I move sideways~C and skin share the time match. Set the height first.'],
related: ['prism:fit', 'prism:models'] };

var models = { id: 'models', title: 'Models', keywords: ['model library', 'fault', 'fracture', 'horizontal', 'dual porosity', 'composite', 'recommended'],
quick: ['Look at the derivative first and put its shape into words: dip, half slope, second level.', 'Type that into the search: **fault, fracture, half slope**. Or press a group.', 'Press a picture. Beside it you read what the model means and what it **Looks like**.', 'Press **Fit this model**, then Run fit. Save the fits and compare their ΔAIC under Saved fits.', 'Keep the simpler model unless geology or the completion speaks for the other.'],
inputs: ['Search the models~prism_model_search~~~Words for shape or geology.', 'Rank again~prism_model_findbest~~~Tries the models that suit your derivative and lists the best three.', 'Set parameters~prism_model_to_params~~~Dimensionless values and presets of the model.', 'Model browser~prism_mb_q~~~The same search with a longer description of each model.'],
outputs: ['Recommended for this data~Ranked by ΔAIC. Starting point: only tried, press Use and run the fit.', 'Homogeneous~One flat part. Start here always.', 'Fractured wells~Slope 1/2 or 1/4 before the flat part. Needs a frac job or a fracture.', 'Well geometry~Slant, horizontal or partly opened wells. The completion must fit.', 'Boundaries~Flat first, then up (fault, channel, closed) or down (pressure support).', 'Composite~A second level: other rock or another fluid further out.', 'Multilayer, Reservoir behaviour~A dip between two levels.', 'Interference~Pressure of a well that does not flow itself.'],
method: ['Every model is a type curve with the storage and skin of the well. The fit adds k, C, S and the values of the model, such as a distance or a length.'],
limits: ['A distance beyond r_inv is not measured. A fault at 690,000 ft means: no fault seen.', 'The leaky fault and the partly penetrating fracture are approximations.', 'Water injection runs on days and gives no fit in field units.'],
example: ex('Three models on the example', [DEMO, '④ Models.'], ['Homogeneous ΔAIC 0.0, infinite-conductivity fracture 2.0, single fault 2.0. The simplest wins.']),
problems: ['Two models fit the same~Report the simpler one and name the other. A longer test could tell them apart: see Test programme.', 'A model is missing~In pressure mode the decline models are hidden, and the other way round.'],
related: ['prism:fit', 'prism:usercurves', 'prism:design'] };

var skin = { id: 'skin', title: 'Skin check', keywords: ['confidence', 'IARF window', 'mechanical skin', 'uncertainty', 'line against match'],
quick: ['Read **Confidence** on top: how often k and [[glossary#skin|skin]] were right in calibration tests with this label.', '**Line vs match**: agree means the straight line and the model tell the same.', '**Skin uncertainty S_err** is the ± to write behind the skin.', 'Low? Open **Reasons for the confidence**: each line names what is missing.', 'Open **Mechanical skin** and tick **Completion data** to see how much of the skin is real damage.'],
inputs: ['Use this window for the straight line~prism_skc_usewin~~~Takes the window found here for the line on ③ Diagnose.', 'Completion data~prism_skc_cmp_on~~off~Tick it to split the skin.', 'Open interval h_w~prism_skc_hp~~blank = h~Perforated length.', 'Top of layer to interval~prism_skc_htop~~0 ft~From the top of the pay to the first perforation.', 'Deviation θ~prism_skc_theta~~0°~Through the pay, up to 75°.', 'kv/kh low~prism_skc_kvlo~~0.1~Lowest value you can believe.', 'kv/kh high~prism_skc_kvhi~~1~Highest value. The result is a range between the two.',
'Run C-held refits~prism_skc_cheld~~~Fits again with other storage, to see whether the skin moves.', 'Cancel~prism_skc_cheld_cancel~~~Stops them.'],
outputs: ['Confidence~High or medium: use k and S. Low: write estimate behind them, or test longer.', 'agree, disagree~Disagree: line or model does not read radial flow. Check window and period, then the model.', 'Grade~Good: a log cycle or more of flat derivative, safely after storage. Fair: half a cycle, or a doubt about the start.', 'S_err~From the scatter, the window, the closing time and the difference between line and match.', 'Input sensitivity~What 20 % on h, φ, c_t, r_w, B or μ and 10 % on the rate do. It shows which input to check.', 'Δp skin, Flow efficiency, PI ratio~What the skin costs, from the model.', 'Expected IARF reach~Hours the test needs for a fair and for a good window.', 'Mechanical skin~Total less the parts of opening and slant.'],
verdicts: ['⚠~Drawdown or injection period~The rules were made for build-ups. Take the label as a hint.'],
method: ['The page finds the earliest flat window by itself and draws a line. It compares the line with the model and adds up what can move the skin. The labels were calibrated on made-up build-ups with known answers.'],
limits: ['It knows nothing about a wrong h, B or rate.', 'The skin of the perforations themselves is not split off.', 'Injection and drawdown periods: indicative only.'],
example: ex('The example', [DEMO, '④ Skin check.'], ['Medium. Window 0.459 to 84.7 h, line and match agree: Δk −1.1 %, ΔS −0.10.', 'S_err ±0.20, Δp skin 262 psi, flow efficiency 0.76. A fair window needs 2.4 h, a good one 7.6 h.']),
problems: ['Low although the fit is perfect~The record starts after storage, or the window is short. The reasons name it.', 'All skin is damage?~Not in a partly opened well. Type the open interval.'],
related: ['prism:line', 'prism:fit', 'buildup'] };

var saved = { id: 'saved', title: 'Saved fits', keywords: ['compare fits', 'branches', 'alternatives'],
quick: ['Fit a model, type a name and press **Save fit**.', 'Fit another model and save it too.', 'Tick both: the table under **Comparison** sets k, S, ΔAIC and distances side by side.', '**Use** brings a saved fit back.', 'To try other well values or periods too, press **Duplicate analysis as a branch**.'],
inputs: ['Name of the fit~prism_ws_name~~~Say what is different, such as With fault.', 'Name of the branch~prism_ws_br_name~~~A branch is a copy of everything: model, period, well values and rates.'],
outputs: ['Comparison~Values with their 95 % ranges. When the ranges overlap, the fits say the same.', 'Show the ticked fits on the plots~Solid Δp, dashed derivative.'],
method: ['Fits belong to the record they were made on. ΔAIC in the table counts from the best ticked fit.'],
limits: ['ΔAIC compares fits on the same record, period and window only.'],
example: ex('One saved fit', [DEMO, 'Save fit with the name Homogeneous.'], ['Homogeneous reservoir, k 45.02 (44.8–45.2) md, S 2.5, ΔAIC 0.0.']),
problems: ['A fit is marked old~The record changed after it was saved. Run it again.', 'I switched to a branch by mistake~↶ brings the state before it back.'],
related: ['prism:fit', 'prism:compare', 'prism:report'] };

var interp = { id: 'interp', title: 'Interpretation', keywords: ['summary', 'findings', 'actions', 'damage'],
quick: ['Read the headline, then the text. It is made from the numbers of the fit.', 'Check the word behind the text: high, medium or low, and the reason.', 'Take the **Suggested actions** as a list to discuss, not as an order.', 'Write your own view under **Analyst comments** on ⑤ Report.'],
inputs: ['Compute~prism_plt_compute~~~Layer contributions, see [[prism#plt|its own page]].', 'Export CSV~prism_plt_export~~~Rates per layer as a table.', 'Run~prism_inv_run~~~Rate from pressure, see [[prism#inverse|its own page]].', 'Save as analysis set~prism_inv_save~~~Keeps the record with the rates found.'],
outputs: ['Findings~Storage, skin and flow capacity in words. Skin up to 2 counts as clean, up to 5 as mild damage, up to 10 as moderate.', 'Suggested actions~What the numbers usually lead to.', 'Cautions & fit notes~What makes the result weaker. Read them before you send it.'],
verdicts: ['⚠~Confidence is medium~A typical value is in use, or the data leave a result open. The same line names it.'],
method: ['Fixed rules turn the values into sentences. No text leaves your device.'],
limits: ['It knows only this test. Offset wells, logs and the completion are for you to add.'],
example: ex('The example', [DEMO, '④ Interpretation.'], ['Mildly damaged well, FE 76 %. Without the skin about 31 % more rate.']),
problems: ['It says high, and I doubt it~The word looks at the fit and the inputs. A wrong rate or net pay is not seen.'],
related: ['prism:skin', 'prism:report'] };

// ── ⑤ Report, the results beside the page, the tools ────────────────────
var report = { id: 'report', title: 'Report', alias: ['step-5'], keywords: ['PDF', 'workbook', 'comments', 'Quick Report'],
quick: ['Read the page at the right from top to bottom: it is what will be printed. A line under **In the report** takes you to that part.', 'Write your **Analyst comments**. They are printed with the report.', 'Press **PDF** in the header. ▾ beside it has the report with all plots, the document, the workbook and the table.', 'Client and well names come from Client & Well Info.'],
inputs: ['Analyst comments~prism_report_notes~~~What happened during the test, and why you trust the result or not.', 'In the report~~~~The list of the parts. Press a line to see that part in the preview.', 'Edit inputs~prism_report_goto_inputs~~~Goes back to the well values.'],
outputs: ['Key results~Value, 95 % range, unit, and where it comes from: regression, derived or typed.', 'Inputs and where they came from~Entered, from the file, or default. A reader looks here first.', 'Skin check~Why the confidence is what it is.'],
verdicts: ['⚠~Inputs changed after this fit~The numbers belong to other inputs. Press Analyse before you send it.', '⚠~default — not confirmed~Enter the value or accept it under Well & fluid.', '⚠~not shown: enter~A typical value stands behind this result, so it is held back.'],
method: ['The report reads the last fit and the last line. Quick Report takes one line of it into the job report.'],
limits: ['Pressures, rates and k are printed in field units.', 'Without a fit the report gives the straight line only.'],
example: ex('The example', [DEMO, '⑤ Report.'], ['k 45.0 md, kh 1,576 md·ft, S 2.50, ΔpS 262 psi, FE 0.76, p_i 4,200 psia.']),
problems: ['The logo is missing~Set it on [[clientinfo]] and tick it there.', 'The PDF does not open~Your browser blocked the window. Allow it for this page and press again.'],
related: ['clientinfo', 'start:reports', 'prism:interp'] };

var rail = { id: 'rail', title: 'Results beside the page', keywords: ['line and model', 'checks', 'typical values', 'pin to report'],
quick: ['Compare the two columns: **Line** is the straight line, **Model** the fit. Yellow means more than 10 % apart.', 'Open **⚠ checks** and work through them from the top.', 'Enter the values named under typical values.', 'Grey, with **old** in the heading: an input changed. Press **▶ Analyse**.'],
inputs: ['checks~prism_rail_checks~~~Opens and closes the list. Accept, Re-run and Edit inputs stand at the line they repair.', 'Results use typical values~prism_rail_typical~~~Goes to the first value that nobody entered.', 'Accept~prism_rail_accept~~~Confirms the typical values. Only when you checked them.', 'Use as start values~prism_rail_use_start~~~Gives these results to the next fit.', 'Pin to report~prism_rail_pin~~~Keeps the line in the report.', 'Show results~prism_rail_sheetbar~~~On the phone and a narrow page: opens this list from the bottom.'],
outputs: ['p*, p_i~Pressure of the line and of the model.', 'k, kh, Skin S~Line beside model, with the 95 % range of the model.', 'C, C_D~Wellbore storage.', 'r_inv~How far the test has seen.', 'ΔAIC … vs …~The next best model. Under 2 it could be that one too.'],
verdicts: ['⚠~not determined by the data~The value cannot be read from this record. Leave it out of your message.', '⚠~Defaulted inputs~Enter them in the strip.', '⚠~Missing inputs~Without them there are no field units.', '⚠~Δp is measured from the first sample~Type p_i: the skin is wrong without it.', '⚠~Reference pressure extrapolated~Type p_i or the pressure at shut-in to be sure.', '⚠~md differ by~Line and model do not read the same flow. Check window and model.', '⚠~Fit did not converge~Start again from the values of the straight line.'],
method: ['The line and the model are two ways through the same data. When they agree, k and skin are safe.'],
limits: ['Grey italics and the word indicative: one check of the line has a remark, such as a record that starts after storage.'],
example: ex('The example', [DEMO], ['Line k 45.0 md, S +2.49. Model k 45.0 ±0.21 md, S +2.50 ±0.04.']),
problems: ['Δp_skin, FE and J are missing~A typical value is in use, or the line is only indicative. Enter the value first.'],
related: ['prism:fit', 'prism:line', 'prism:skin'] };

var tools = { id: 'tools', title: 'More tools', keywords: ['drawer', 'find a tool'],
quick: ['Press **More ▾** in the bar.', 'Type what you look for: the search also finds the tools that stand on the steps, and goes there.', 'Press a tool. **‹ Tools** goes back to the list, ✕ closes it.'],
inputs: ['Find a tool~prism_tools_search~~~Such as tide, skin, decline. Enter opens the first find.', 'Tools~prism_tools_back~~~Back to the list.', 'Close tools~prism_tools_close~~~Closes the drawer. Esc does the same.'],
outputs: ['[[prism#design|Test programme]]~How long to flow and to shut in.', '[[prism#inverse|Rate from pressure]]~The rates that belong to a pressure record.', '[[prism#plt|Layer contributions]]~What each layer gives.', '[[prism#usercurves|User-defined type curves]]~Curves from a table.', '[[prism#mb|Material balance]]~Oil or gas in place from pressures and produced volumes.', 'Leak-off sandbox~For a [[glossary#dfit|DFIT]], see [[prism#dfit|its pages]].'],
related: ['prism:load', 'prism:fit'] };

var design = { id: 'design', title: 'Test programme', keywords: ['test design', 'duration', 'how long to shut in', 'radius of investigation', 'flaring'],
quick: ['Type **k (md)**, **Skin S** and **Storage C** as you expect them, from offset wells or logs. Take the lowest k you can believe.', 'Fill the **Schedule**: hours and rate of each flow, hours of each shut-in.', 'Tick what the last period has to show under **Objectives**.', 'Press **Run plan** and read **Met in the last period**.', 'Change hours until every line you need has ✓ at P90, then **Keep for the report**.'],
inputs: ['Run plan~prism_dz_run~~~Runs the schedule, then again with h, φ, c_t and μ varied.', 'Cancel~prism_dz_cancel~~~Stops the run.', 'Keep for the report~prism_dz_keep~~~Prints the programme with the report.', 'Clear~prism_dz_clear~~~Empties the result.', 'Cost this programme~prism_dz_cost~~~Sends the periods to Programme & cost of [[testlog]].',
'Model, k, S, C~~~homogeneous, 10 md, 0, 0.01~Storage of a well shut at surface is about 0.01 bbl/psi, with a downhole valve about 100 times less.', 'x_f or L_h~~~~Half-length of a fracture, or length of a horizontal well.', 'r_inv target, Boundary distance~~~500 ft, blank~How far you want to see. Four times the hours see twice as far.', 'Gauge resolution, Gauge drift~~~0.01 psi~Of the gauge you will run.', 'Uncertainty sweep~~~±20 %, 16 samples~How unsure h, φ, c_t and μ are. The same seed gives the same answer.', 'GOR for flaring~~~~For the gas to burn and its CO2.'],
outputs: ['Base (h), P10, P50, P90~Hours into the last period until the aim is reached. P90 is the careful one.', 'Met in the last period~Whether the base case gets there in the hours you gave.', 'r_inv at end~How far each period sees.', 'Flared gas, oil produced~Volumes of the programme.'],
verdicts: ['✓~yes~Long enough in the base case. Check P90 too.', '✗~no~Too short. Lengthen the period, or use a downhole shut-in to cut the storage.', '⚠~without a GOR~No flared gas is counted. Type the GOR.', '⚠~No gauge in the register~Add the gauge under ① Data, Gauges & events, to check memory, battery and range.'],
method: ['The page runs the model over your schedule. Storage is over when the derivative is within 10 % of a well without storage. Radial flow needs half a log cycle of flat derivative.'],
limits: ['Provisional: not checked against a published example. r_inv is an estimate, not a wall.', 'k rules everything. Run it with your lowest and your highest k.'],
example: ex('The values the tool opens with', ['Example of the page, More ▾, Test programme, Run plan.', '10 md, 24 h of flow, 48 h shut in.'], ['Storage ends after 20.3 h: met. Radial flow after 64 h and 500 ft after 56 h: not met in 48 h.', 'P90 of radial flow is 88.7 h.']),
problems: ['Radial flow is never reached~Storage is too large: shut in downhole, or flow at a higher rate only when the gauge is the limit.', 'Longer flow or longer shut-in?~Both. A build-up sees about as far as the flow before it.'],
related: ['prism:gauges', 'testlog', 'prism:models'] };

var inverse = { id: 'inverse', title: 'Rate from pressure', keywords: ['rate history', 'missing rate', 'inverse simulation'],
quick: ['Fit a model first, on a period whose rate you know.', 'Open **More ▾**, **Rate from pressure**, and press **Run**.', 'Compare the rates found with the ones you measured.', '**Save as analysis set** keeps the record with these rates.'],
inputs: ['Run~prism_inv_run~~~Works out the rate at every reading.', 'Save as analysis set~prism_inv_save~~~Puts a copy with these rates under Stored data.'],
outputs: ['Recovered rates~One per reading, with the middle value.', 'RMSE(p)~Misfit of the pressure made from these rates.'],
method: ['The fitted model is turned round: it looks for the rates that give the measured pressures.'],
limits: ['It is only as good as the fit and p_i. A change of skin or storage reads as a change of rate.', 'Gas is treated like a liquid.'],
example: ex('The example', [DEMO, 'Rate from pressure, Run.'], ['55 samples, middle rate 850 STB/d, as in the data.']),
problems: ['The rates jump~The pressure is noisy. Thin it out log-spaced and run again.', 'Rates without a unit~The fit has no k in md. Complete the well values.'],
related: ['prism:rates', 'prism:fit', 'prism:stored'] };

var plt = { id: 'plt', title: 'Layer contributions', keywords: ['production log', 'layers', 'crossflow'],
quick: ['Pick a layered model on ④ Models, such as **Two layers with crossflow**, press Fit this model and Run fit.', 'Open **More ▾**, **Layer contributions**, and press **Compute**.', 'Compare the shares with a real production log. They must agree before you use them.'],
inputs: ['Compute~prism_plt_compute~~~Works out the share of each layer over time.', 'Export CSV~prism_plt_export~~~The table with time and rate per layer.'],
outputs: ['Share per layer~Part of the well rate. Without crossflow it follows kh of the layer.'],
verdicts: ['⚠~need a fitted multi-layer model~The present model has one layer. Fit a layered one first.'],
method: ['The rate is split by kh of each layer. With crossflow the split moves with time, by the exchange factor λ of the model.'],
limits: ['An estimate from pressure alone. Many layer sets fit one test: a production log decides.', 'Layers without crossflow but with fractures are simplified.'],
example: ex('Two layers on the example', [DEMO, '④ Models, Two layers with crossflow, Fit this model, Run fit. Then Compute.'], ['The top layer gets 95 % of the rate from one start value and 79 % from another. The fit says not determined: this record shows one layer only.']),
related: ['prism:models', 'prism:interp'] };

var usercurves = { id: 'usercurves', title: 'User-defined type curves', keywords: ['own curves', 'type-curve library', 'simulator output'],
quick: ['Copy a table with the columns td and pd, a third one pd_prime when you have it.', 'Type a **Curve name**, paste the table and press **Load**.', 'Check the row in the list: number of points and range of td.'],
inputs: ['Curve name~prism_uc_name~~~How it shows in the list.', 'Table~prism_uc_paste~~~td, pd and pd_prime, one row per time, from small to large times. A heading row is allowed.', 'Load~prism_uc_load~~~Checks the table and stores the curve.'],
outputs: ['Curve list~Name, points and range of td. delete takes it away.'],
method: ['Between two rows the page draws a straight line, with td on a log scale and pd as it is. Without pd_prime it works the derivative out itself.'],
limits: ['td and pd have no unit. Use the usual definitions, or k comes out wrong.', 'The curves are kept and listed. The model User-defined type curve has no field yet to choose one, so it cannot be fitted on the page.', 'Outside the table the last slope is carried on: give at least five log cycles.', 'The curves stay on this device.'],
example: ex('Five rows', ['td 0.01, 0.1, 1, 10, 100 with pd 0.123, 0.567, 2.30, 4.61, 6.91.'], ['The list shows 5 points, td 1.00e-2 to 1.00e+2.']),
related: ['prism:models', 'prism:hand'] };

// ── rate data (lane B2: rta tc mb forecast) ─────────────────────────────
var RATE = [{ id: 'rta', title: 'Rate data (decline)', alias: ['tc', 'mb', 'forecast'], keywords: ['decline', 'EUR', 'Arps', 'forecast', 'rate-transient', 'type curves', 'material balance'],
quick: ['Load time and rate on **① Data**. The page sees that there is no pressure: press **Analyse as rate-only (decline)**.', 'Press **▶ Analyse**. It fits the decline models and takes the best one.', 'Read q_i, D_i, b and EUR beside the page, then ④ Model & fit, **Forecast & EUR**.', 'Type the **Econ. rate** in the strip: the forecast ends there.'],
inputs: ['Fit window from (h)~prism_strip_tmin~~start~Leave clean-up and shut-ins at the start out.', 'Fit window to (h)~prism_strip_tmax~~end~In hours of the record.', 'Economic rate~prism_strip_qab~~1 % of q_i~The lowest rate that still pays.', 'Fluid~prism_strip_fluidType~~Oil~Gas rates are in Mscf/d.'],
outputs: ['EUR~Produced so far and the forecast together. P90 is the low case, P10 the high one.', 'b~0 exponential, 1 harmonic. Above 1 the well still flows from the fracture: a forecast is then too high.', 'Rate-transient, Type curves~Need flowing pressure and rate over time.', 'Material balance~Needs reservoir pressures and produced volumes. It checks the volume in place and is no reserves figure.'],
verdicts: ['⚠~Rates but no pressure~This is production data. Press the button beside it.'],
method: ['Arps, Duong, stretched exponential and Fetkovich, fitted to the rate. The ranges come from 200 fits on shuffled misfits.'],
limits: ['A decline holds only while nothing changes: same choke, same lift, no shut-ins.', 'Half a year of data gives no ten-year forecast.'],
related: ['prism:load', 'prism:fit'] }];

// ── DFIT (lane B2: the topics of 6.2) ───────────────────────────────────
var DFIT = [
{ id: 'dfit-data', title: 'DFIT: data and triage', alias: ['dfit', 'dfit-well', 'dfit-triage', 'dfit-sandbox', 'dfit-replay', 'dfit-notes'], keywords: ['minifrac', 'fracture injection', 'leak-off'],
quick: ['Choose **DFIT (fracture injection)** in the list of test types in the bar.', 'Load the demo, or your record with the rate in bbl/min.', 'Type the datum TVD and the wellbore, and tick the channels that are gauge pressure.', 'Press **▶ Analyse** and read the triage checks, the re-pump verdict and the grade A to D (provisional).', 'A blunder card asks: Apply fix, or It is real. Your answer is logged.'],
shots: ['dfit-tri'],
outputs: ['[[glossary#isip|ISIP]], [[glossary#closure|closure]]~Pressure at the end of pumping, and the pressure at which the fracture shuts.', '[[glossary#netp|net pressure]], η~How hard the fracture was opened, and how much fluid stayed in it ([[glossary#fluideff|fluid efficiency]]).', 'p_i, k~Reservoir pressure and permeability, from the time after closure.'],
method: ['A small fracture is pumped, then the pressure falls off for hours or days. The fall-off gives closure first and the reservoir afterwards.'],
limits: ['Field units only.'],
example: ex('Reference demo', ['The demo of the DFIT mode.'], ['ISIP 7,599 psia; closure 7,003 psia (0.700 psi/ft, high, calibrated); pn 596 psi; η 0.898; p_i 4,496 psia [4,491–4,721] (medium, provisional); grade B, provisional.']),
related: ['prism:dfit-closure', 'prism:dfit-aca'] },
{ id: 'dfit-closure', title: 'DFIT: ISIP, friction and closure', alias: ['dfit-isip', 'dfit-steps', 'dfit-type', 'dfit-size'],
quick: ['② gives the ISIP from water hammer, fall-off and step-down.', '③ shows closure from every method, in [[glossary#family|families]] F0 to F4.', 'Read the label: one value within τ, or a range with both ends carried on.', 'The [[glossary#gfunction|G-function]] plot opens on closure. Reset view shows all of it.', 'Another value needs a reason: Use another value.', 'Then the leak-off type ([[glossary#pdl|PDL]] and others), η, pn, [[glossary#rvis|R_vis]], CL, size and what-if.'],
shots: ['dfit-board'],
outputs: ['Closure label~Calibrated labels show how often they were right. The rest are provisional.', 'Leak-off type~Provisional.'],
limits: ['A pick below the friction limit is refused.', 'Spurt cannot be told apart: η is an upper bound.'],
related: ['prism:dfit-aca'] },
{ id: 'dfit-aca', title: 'DFIT: after closure and leak-off model', alias: ['dfit-leakoff', 'dfit-unc'],
quick: ['Set the origin and read the log-log, F_L, F_R and [[glossary#impulse|impulse]] plots.', '**Leak-off model**: Simulate in the sandbox, or History match, then Fit.', '**Uncertainty**: P10, P50 and P90 of each result.', '**What this test can tell** shows after a fit.'],
shots: ['dfit-aca'],
outputs: ['[[glossary#aca|After-closure]] p_i~With its bracket.', 'kh/μ or k~A value or bounds, with a leak check.'],
related: ['prism:dfit-closure'] },
{ id: 'dfit-report', title: 'DFIT: report and design', alias: ['dfit-designer'],
quick: ['⑤ gives the PDF, the picks and the table for the frac design. [[wells]] shows the closure gradient.', 'Open in PTA (transient) hands over p_i only when its label is high or medium.', 'With a closure range pick the F1 or the F2 chain first.', '**More ▾** has the designer, the sandbox, replay and the method notes.'],
shots: ['dfit-plan'],
outputs: ['Designer shut-in~Long enough for the outcome you expect. Radial flow needs longer.'],
refs: [],
related: ['prism:dfit-data'] }];

return { guides: { prism: { route: 'prism', reviewed: 'v6.4', reviewedSrc: 'efa84b9e', units: 'field', notice: 'PRiSM works in oilfield units: psia, hours, STB/d or Mscf/d, md, ft, cp. The Metric setting does not convert it. A field with a blue unit takes another unit behind the number, such as 12.8 m.',
keywords: ['well test analysis', 'pressure transient', 'PTA', 'derivative', 'skin', 'build-up', 'DFIT'],
purpose: 'Interprets a pressure test: permeability, [[glossary#skin|skin]], reservoir pressure and what lies around the well.',
refs: [{ std: 'Bourdet (1989, 2002)', note: 'derivative and models' }, { std: 'Agarwal, Al-Hussainy and Ramey (1970)', note: 'storage and skin' }, { std: 'Horner (1951)', note: 'semilog lines' }, { std: 'Standing (1947), Vasquez and Beggs (1980)', note: 'oil properties' }],
related: ['buildup', 'oilipr', 'gasdeliv', 'historian'],
shots: [{ id: 'view', view: 'both', alt: 'PRiSM with the example, step ① Data', caption: 'The page as it opens', callouts: [sel(2, '#prism_analyse_btn'), sel(4, '#prism_step_btn_1')] },
{ id: 'load', view: 'desktop', target: '#prism_load_card', alt: 'Load data card', caption: 'Load data', callouts: [sel(1, '#prism_data_demo')] },
{ id: 'rail', view: 'desktop', target: '#prism_rail', alt: 'Results after Analyse: line and model side by side', caption: 'The results beside the page after ▶ Analyse', setup: [{ action: 'prismAnalyse' }], callouts: [sel(3, '#prism_rail')] },
{ id: 'tools', view: 'desktop', target: 'viewport', alt: 'The drawer behind More', caption: 'More tools', setup: [{ click: '#prism_tools_btn' }, { waitFor: '#prism_tools_drawer' }] },
df('dfit-tri', '#prism_panel_1_dfit-triage', 'Test triage', 1), df('dfit-board', '#prism_panel_2_dfit-board', 'Closure consensus', 3), df('dfit-aca', '#prism_dfit_cv_dfitAcaLogLog', 'After-closure log-log, step ④', 4),
df('dfit-plan', '#prism_dfit_design_head', 'DFIT designer (pre-job): the design and its shut-in verdict', 0, [{ click: '#prism_tools_btn' }, { click: '[data-tool="dfit-designer"]' }, { click: '#prism_dfit_design_go' }, { waitFor: '#prism_dfit_design_head' }])],
topics: [load, strip, well, rates, clean, gauges, stored, periods, plot, line, pick, gas, deconv, compare, fit, hand, models, skin, saved, interp, report, rail, tools, design, inverse, plt, usercurves].concat(RATE, DFIT) } } };
} });
})();
