// prism-build/48-calc-help-start.js — Help content: Getting started, "How do I…" tasks, glossary, FAQ and the keyboard
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'start', routes: [], build: function () {
function L(a) { return { list: a }; }
function O(a) { return { list: a, ordered: true }; }
function S(route, t, carry) { var s = { t: t }; if (route) s.route = route; if (carry) s.carry = carry; return s; }
var start = [
{ id: 'open', title: 'Opening the app', body: [
'Use the web version at {{site}}, or the free iOS app. Both have every module, and every calculation runs on your device.',
'On the web the app works offline after the first visit. When a newer version is found, a bar offers **Reload**.',
'Your inputs stay in this browser’s storage, or in the iOS app on the device. Nothing is sent to a server: see [[privacy]].'] },
{ id: 'screen', title: 'The screen', shots: [
{ id: 'screen', view: 'desktop', alt: 'The app with the sidebar on the left, the header tools at the top and the Dashboard', caption: 'Sidebar, header tools and Dashboard',
callouts: [{ sel: '#sb_search', n: 1 }, { sel: '#wts_well_host', n: 2 }, { sel: '#wts_project_toolbar_host', n: 3 }, { sel: '#wts_unit_toggle_host', n: 4 }, { sel: '#wts_quick_report_host', n: 5 }] },
{ id: 'header', view: 'desktop', target: '.page-actions', alt: 'Header tools: Well menu, File, Units, Std and Quick Report', caption: 'The header tools' }], body: [
{ shot: 'screen' },
L(['**Sidebar**: nine groups. Select a group heading to open it; one group is open at a time. The search box ① finds a page by name.',
'**Hubs**: one sidebar row, such as Chokes or Separators, stands for several pages. Tabs above the page switch between them.',
'**Dashboard**: search, favourites ★, recently used pages and a tile for every module ([[home]]).',
'**Well** ②: the active well and the Well menu ⋯ ([[start#wells|Several wells]]).',
'**File** ③: New, Open…, Save and Save As… for project files ([[start#saving|Saving work]]).',
'**Units** ④: Imperial or Metric, the decimal comma 1,5 and the Std base conditions ([[start#units|Units]]).',
'**Quick Report** ⑤: one PDF of every page you have run ([[start#reports|Reports]]).',
'**Export buttons**: Copy results, PDF, PNG, CSV and JSON for the page on screen.',
'**Why?** next to ? lists the verdicts, notes, checks and provisional methods behind the result, each with its source.']),
{ shot: 'header' }] },
{ id: 'first', title: 'Your first calculation', shots: [
{ id: 'first', view: 'desktop', route: 'oilgas', target: '#og_res', alt: 'Combined Results box of Oil & Gas Rate with the example inputs', caption: 'Oil & Gas Rate: the results for the example inputs',
setup: [{ click: 'button[onclick="calcOilGas()"]' }, { waitFor: '#og_res .rbox' }] }], body: [
O(['Open **Production & Reservoir** in the sidebar and select **Oil & Gas Rate**.',
'The page opens with example inputs: a 60 min interval, meter readings {{1000|volume}} and {{1004.5|volume}}, 35 °API, separator {{500|pressureG}}, {{50|pressureSmall60}} on a {{2|lengthSmall}} plate.',
'Select **Calculate**. **Combined Results** shows Oil Rate {{97.7|liquidRate|1}}, Gas Rate {{3792.554|gasRateSmall|3}} and GOR {{38809|gor|0}} (the page writes the GOR unit as scf/bbl).',
'Change an input and select **Calculate** again. Your inputs are saved as you type.',
'Use the export buttons for a PDF of the page, or **Copy results** for the text.']),
{ shot: 'first' },
'In Metric mode the page shows the same values converted; the calculation is the same.'] },
{ id: 'saving', title: 'Saving work', body: [
L(['**Autosave**: each page keeps its inputs on this device as you type. The header shows Autosave on, then the time of the last save.',
'**Project files** (.h2oilproj): **File → Save** puts every page’s inputs, Client & Well Info, every well, the PRiSM data and the report snapshots in one file. **Open…** loads it on any device with the app. **Save As…** writes a copy under a new name.',
'**File → New** clears every page for a new job. It keeps your device settings and the Report Prepared By fields.',
'Device settings are not in project files: the units system, the decimal comma, favourites and the open sidebar group.']),
'Fill in [[clientinfo]] first: its details go on every report.'] },
{ id: 'wells', title: 'Several wells', body: [
'A project can hold several wells. Each well keeps its own inputs and results; every page shows the active well.',
L(['**Well menu** (⋯ next to the well name): New well…, Duplicate this well…, Rename…, Delete this well….',
'**Copy this page’s inputs from**: copies the page on screen from another well.',
'**Compare wells** opens [[wells]].',
'**Share read-only snapshot**: This page, Job report (this well) or All wells comparison, as a read-only HTML file.']),
'A project always has at least one well. Deleting a well cannot be undone unless you saved a project file.'] },
{ id: 'units', title: 'Units and base conditions', body: [
'Every calculation runs in oilfield (imperial) units. **Metric** converts what you type and what you read; **Imperial** goes back. Labels change with the setting, so the guides quote labels without their unit.',
L(['**Std** sets the base (standard) conditions for gas volumes. “calc default” keeps each page’s own basis; the other choices are 60 °F at 14.696, 14.65 or 14.73 psia, and 15 °C or 0 °C at 101.325 kPa.',
'In Metric mode a select next to it sets the Sm³ basis: “Sm³ = scf base” (1 Sm³ = 35.3147 scf at the Std base) or “Sm³ at 15 °C” (15 °C and 101.325 kPa, referred from the Std base). It is saved with the project.',
'**1,5** turns on the decimal comma: results read 1234,5 (no thousands separator) and 12,5 typed is read as 12.5.',
'**Site atmospheric pressure** (dashboard, Settings) turns gauge into absolute pressure on the metering and choke pages, [[testlog]], [[oilgas]], [[seprate]], [[sephand]] and [[prv]] (gas, steam). Blank: each page’s default.',
'A result on screen is worked out again (on [[orifice]] after you change an input). Captured results of other pages are marked out of date. The base conditions do not follow it.',
'PRiSM works in oilfield units only, and says so at the top of the page in Metric mode.'])] },
{ id: 'reports', title: 'Reports', body: [
L(['**Export buttons** on each calculator page: **Copy results** (text; tables tab-separated), **PDF**, **PNG** (charts), **CSV** and **JSON** of the inputs and results.',
'The PDF opens a print-ready page; use your browser’s print to save it as a PDF file.',
'**Quick Report**: one PDF of every page you have calculated. Its ▾ picks a template: All captured pages, Daily well-test report, Final well-test report, or your own (New template).',
'**Workbook**: an .xlsx workbook of the page, with a sheet per table and per chart (a native chart on its data) and a Run snapshot sheet holding hashes of the inputs, outputs and methods. PRiSM Tab 7 and the Quick Report ▾ templates export one too.',
'A template can keep chosen blocks of a page, be the default for that page’s exports, be kept on this device, or build the report when a run finishes.',
'The client logo is used only when it is ticked in [[clientinfo]].'])] },
{ id: 'jobs', title: 'Jobs that use several pages', body: [
'[[tasks|How do I…]] lists common jobs step by step, with what to carry from one page to the next.',
{ h: 'Live data in one page' },
'Connect the gauges in [[modbus]], watch them in [[wellos]], keep and export the history in [[historian]], then load the exported series in [[prism]] ([[task#live|the steps]]).'] },
{ id: 'keyboard', title: 'Keyboard and accessibility', body: [
{ table: { head: ['Key', 'Where', 'What it does'], rows: [
['F1', 'any page', 'Opens the guide for that page'],
['/', 'Help', 'Moves to the search box'],
['↑ ↓, Enter, Esc', 'Help search', 'Move through the results, open one, clear the search'],
['Tab', 'everywhere', 'Next control; the sidebar is one Tab stop'],
['↑ ↓ Home End, Enter', 'sidebar', 'Move between pages, open one'],
['← → Home End', 'tab strips', 'Move between tabs'],
['Enter, Esc', 'Dashboard search', 'Open the first match, clear the search'],
['?', 'Well Test Simulator', 'Its own key list: Space play or pause, R reset, E trip the ESD, V 2D or 3D, A acknowledge all']] } },
'Tiles and other click-only items take Enter or Space. Screen readers announce new results. The decimal comma is in [[start#units|Units]].'] },
{ id: 'trouble', title: 'Troubleshooting', body: [
L(['**A page keeps odd values**: there is no reset for one page. Change the values back, or use File → New for a clean job (save a project file first). A new well (Well menu → New well…) also starts with empty pages; delete it afterwards if you only needed a clean page.',
'**Clearing site data** in your browser’s site settings removes everything the app stored on this device. Save a project file first.',
'**The 3D view stays blank**: it needs graphics support and, on the web, downloads its engine on first use. Use the 2D view.',
'**Opening a file on iOS**: save the file in the Files app first, then pick it there.',
'**Where your data is**: in this browser’s storage on this device ([[privacy]]); project files and exports go where you save them.',
'**Contact**: {{email}}.']),
'More answers: [[faq|Troubleshooting and FAQ]].'] }];

var tasks = [
{ id: 'spread', title: 'Design a well test spread', purpose: 'Size the surface spread for the expected rates.', steps: [
S('clientinfo', 'Client, well and rig.'),
S('wts', 'Enter the rates, pressures and bean; read velocities and hydrate margins.', 'gas, oil and water rates; wellhead pressure; separator pressure'),
S('choke', 'Check the bean and critical flow.', 'bean size'),
S('sep', 'Retention time at the test rates.', 'separator size'),
S('flare', 'Radiation at the burner for the gas rate.', 'flare radiation'),
S('prv', 'Relief load and orifice.', 'relief load'),
S('', 'Quick Report ▾ → Final well-test report.')] },
{ id: 'cleanup', title: 'Clean up and unload the cushion', purpose: 'Unload the completion fluid to the burner, then go through the separator.', steps: [
S('wts', 'Follow field scenario [[fs#FS-1|FS-1]]: it sets the simulator up for an unload to the burner.', 'unload rate and gas rate'),
S('flare', 'Radiation at the burner for that gas rate.', 'burner back pressure'),
S('dispersion', 'Where the burner gas and the hydrogen sulphide (H2S) in it go downwind.'),
S('hydrate', 'Hydrate risk downstream of the choke.', 'choke outlet pressure and temperature'),
S('cheminj', 'Inhibitor rate and pump setting, if needed.')] },
{ id: 'metergas', title: 'Meter gas', purpose: 'Pick the plate, measure the rate and check the meters.', steps: [
S('orifice', 'The plate that keeps the differential pressure (DP) inside the transmitter range.', 'plate bore and DP range'),
S('aga3', 'Gas rate from the readings.', 'gas rate'),
S('proving', 'Liquid meter factor from the prover runs.', 'meter factor'),
S('sepqc', 'Separator GOR and sample checks.')] },
{ id: 'daily', title: 'Prepare the daily report', purpose: 'One PDF for the day.', steps: [
S('wells', 'Make sure the right well is active.'),
S('clientinfo', 'Check the header details and select Save Information.'),
S('', 'Calculate the day’s pages: each calculation is captured for the report.', 'snapshots'),
S('', 'Quick Report ▾ → Daily well-test report.')] },
{ id: 'workbook', title: 'Export a workbook and check it later', purpose: 'An editable .xlsx with the numbers, charts and a run snapshot.', steps: [
S('', 'Calculate the page, select Workbook in the export bar (phone: ⋯ Tools); for the job, Quick Report ▾, pick a template, select .xlsx workbook.', 'run snapshot'),
S('', 'Later, Quick Report ▾ → Check report… on the file: values unchanged since export, or the first changed cells. It detects edits; it is not a signature.')] },
{ id: 'hydrate', title: 'Check hydrate risk at the choke', purpose: 'Find the cold point and protect it.', steps: [
S('wts', 'Choke outlet pressure and temperature (or [[choke]]).', 'choke outlet P and T'),
S('hydrate', 'Hydrate margin per segment and inhibitor rate.', 'hydrate margin'),
S('cheminj', 'Pump and injection point for the inhibitor.', 'inhibitor rate')] },
{ id: 'buildup', title: 'Interpret a build-up', purpose: 'Get permeability k, skin and the extrapolated pressure p* from a shut-in.', steps: [
S('buildup', 'Find and interpret the shut-ins in gauge data.', 'rate history; producing time'),
S('prism', 'Or step by step: Data, Flow periods, Diagnose, Model & fit, Report.', 'k, skin, p*')] },
{ id: 'dfit', title: 'Analyse a DFIT', purpose: 'Closure, leak-off and p_i.', steps: [
S('prism', 'Test DFIT, load the record, datum TVD and wellbore, ▶ Analyse DFIT, steps ② to ⑤ ([[prism#dfit|DFIT mode]]).', 'closure gradient, p_i, k')] },
{ id: 'dfitcheck', title: 'Check whether a DFIT is interpretable', purpose: 'Before trusting the numbers.', steps: [
S('prism', 'Test triage on step ①: checks, blunder cards, re-pump verdict, grade.', 'grade A–D')] },
{ id: 'erosion', title: 'Size a flowline or check erosion', purpose: 'Pressure drop, velocity and sand erosion.', steps: [
S('flowline', 'Pressure drop and velocities along the line.', 'rates; velocities'),
S('pipesz', 'Pipe size for the velocity limits.', 'velocity against the API RP 14E limit'),
S('pipelife', 'Sand erosion time per segment.')] },
{ id: 'kill', title: 'Plan a well kill', purpose: 'Kill fluid and volumes.', steps: [
S('wellkill', 'Kill weight and bullhead volumes.', 'kill weight; volumes'),
S('complfluids', 'Brine blend for that weight; cement slurry volumes if needed.')] },
{ id: 'live', title: 'Live data from a gauge', purpose: 'From the gauge to an interpretation.', steps: [
S('modbus', 'Connect the device and set up the tags.', 'tags'),
S('wellos', 'Watch the live values and alarms.'),
S('historian', 'Keep the history and export it.', 'exported series'),
S('prism', 'Load the series and interpret it.')] },
{ id: 'surgetank', title: 'Set up a surge tank, gauge tank and low gas skid', purpose: 'Live gauge tank volumes and skid gas rate.', steps: [
S('modbus', 'Templates… → Surge tank with gauge tank and low gas skid: connection (or the demo device), Add to configuration.', 'tags'),
S('wellos', 'Modbus data, Spread: enter the orifice plate and gas SG, Save meter entry.', 'gas rate'),
S('historian', 'The CALC_* values are recorded with the tags.', 'exported series')] },
{ id: 'gasprops', title: 'Gas properties for a calculation', purpose: 'Z and related properties at line conditions.', steps: [
S('gaspvt', 'Z, k, viscosity and J-T coefficient at the line pressure and temperature.', 'Z, k, J-T coefficient'),
S('', 'Enter them on the page that needs them.')] },
{ id: 'beansize', title: 'Size a bean for a target rate', purpose: 'The choke that gives the rate you want.', steps: [
S('wellperf', 'Steps ① to ③: fluid, reservoir, well; check the rate at the present bean.', 'operating point'),
S('wellperf', 'Step ⑤: Solve for → Bean or THP for a target rate, Target rate, Solve the design ([[wellperf#design|Design]]).', 'bean, THP'),
S('choke', 'Critical flow at that bean.'), S('hydrate', 'Hydrate margin downstream of the choke.')] },
{ id: 'loading', title: 'Check a gas well for liquid loading', purpose: 'Will it lift its liquids at this rate?', steps: [
S('wellperf', 'Enter the gas well; read the Loading margin and the check ([[wellperf#loading|Liquid loading]]).', 'critical rate, limiting depth'),
S('wellperf', 'Traverse → Liquid loading: the critical rate along the well. Try a smaller string or a lower wellhead pressure.')] },
{ id: 'artlift', title: 'Design gas-lift valves or size an ESP', purpose: 'Artificial lift for a well that will not flow, or flows too little.', steps: [
S('wellperf', 'Steps ① to ③, then ④ Lift. Gas lift: design inputs, Design the valves, Use this design ([[wellperf#gldesign|Gas-lift design]]).', 'valve depths, port, injection pressure'),
S('wellperf', 'ESP: pump curve and setting depth, Target liquid rate, Size the stages; check the range, gas, motor and cable ([[wellperf#esp|ESP]]).', 'stages, frequency, motor load')] },
{ id: 'wdload', title: 'See when my gas well loads up', purpose: 'In time: when the well loads after a choke-back, and what unloads it.', steps: [
S('wellperf', 'Set up the gas well (or load the Gas example) and check it solves.', 'operating point'),
S('welldyn', 'Preset Gas-well loading, Apply preset, Play at ×1000 (bean halved at 1 h). Watch the state and Rate / critical rate ([[welldyn#loading|loading]]).', 'time to loading, critical rate'),
S('welldyn', 'Bean up on the toolbar, or Foamer ppm On, and watch it unload; Mark the window and export the CSV.')] },
{ id: 'wdgl', title: 'Unload a gas-lift well step by step', purpose: 'Valve by valve from a killed well to lifting.', steps: [
S('wellperf', 'Load the Gas lift example; when its valve design is done, Use this design in step ④ installs the valves.', 'installed valves'),
S('welldyn', 'Preset Gas-lift unloading, Apply preset, Play; the Lift chart shows the casing pressure and the operating valve stepping down ([[welldyn#lift|Gas lift and ESP]]).', 'operating valve, casing pressure'),
S('welldyn', 'Checks gives the distance from the nodal point; it closes as deeper valves take over (run longer to unload fully). Export or save a case.')] },
{ id: 'integ', title: 'Check the casing and tubing for a test', purpose: 'Burst, collapse and triaxial checks for the test pressures.', steps: [
S('wellperf', 'Describe the well in step ③: survey, tubing, casing.', 'strings'),
S('integrity', 'Grades and packer on ①, cases and pressures on ②; read the Integrity summary.', 'governing check')] },
{ id: 'apb', title: 'Space out the seals and check annulus pressure', purpose: 'Tubing movement and trapped-annulus pressure over the test steps.', steps: [
S('testlog', 'Log the periods of the test.', 'periods'),
S('integrity', 'Steps from the Test Data Sheet on ②: seal length on ④; heating steps on ⑤: annulus pressure against MAASP.')] },
{ id: 'dkill', title: 'Find a kill rate for an open flow', purpose: 'Worst-case rate, then the kill density or pump rate.', steps: [
S('wellperf', 'Run worst-case discharge in step ⑤.', 'rate per path'),
S('wellkill', 'Open Dynamic Kill, Take the Well Performance worst case, Calculate.', 'kill density, kill rate')] },
{ id: 'bullhead', title: 'Bullhead a well with a tapered tubing', purpose: 'Volumes by section from the drawing.', steps: [
S('schematic', 'Draw or paste the casing and the tubing; add packer, perforations, PBTD and survey.', 'sections'),
S('wellkill', 'Take from the schematic; answer what it asks. Enter pressures, densities and pump data.', 'volume, strokes, pressure limits')] },
{ id: 'wplan', title: 'Plan a deviated well', purpose: 'Design the path to a target and use it as the survey.', steps: [
S('wellperf', 'In ③ open Well path plan, Build-hold: kick-off, build rate, target; check the doglegs.', 'planned path'),
S('wellperf', 'Use the plan as the survey; the solve and Well Dynamics follow.', 'survey'),
S('integrity', 'Read the load cases: the doglegs add bending.', 'bending stress')] },
{ id: 'drawwell', title: 'Draw a well and issue the drawing', purpose: 'A schematic to depth from a few typed lines.', steps: [
S('clientinfo', 'Well, field, client and rig for the title block.'),
S('schematic', 'Type the casing, tubing and tools with their depths, for example “packer at 2500 m”. Enter twice: preview, then change ([[schematic#typing|typing]]).', 'depths, sizes'),
S('schematic', 'Enter the real lengths, clear the checks, then Sheet: title block, Issue revision, Save PDF ([[schematic#sheet|Sheet]]).', 'drawing, revision')] },
{ id: 'velstring', title: 'Add a velocity string', purpose: 'A small string inside the tubing, on example well I-9.', steps: [
S('schematic', 'File menu, Example wells: load I-9; it has a velocity string. To add your own, type “pull the velocity string” and press Enter twice.'),
S('schematic', 'Type “velocity string 1.9 from 400 to 9080 ft”: the preview says what holds it and where. Enter again ([[schematic#inside|the form]]).', 'size, hang-off, end'),
S('schematic', 'Read the fit, the volumes and the notes under Checks. In your own well enter the bores of the valve and the nipples first.', 'fit, volumes'),
S('schematic', 'Well menu, Well Performance model: Send the strings.', 'both strings'),
S('wellperf', 'Enter the reservoir, survey and perforations, solve, then open Liquid loading. Read the depth of the limit: it may be in the tubing above or below the string.', 'rate, loading margin')] },
{ id: 'pastetally', title: 'Turn a tally into a well drawing', purpose: 'From spreadsheet rows to a string.', steps: [
S('schematic', 'Draw or import the casing first, or paste a casing programme ([[schematic#programme|steps]]).', 'casing'),
S('schematic', 'Tally, Paste a tally…: check the columns and the names, keep New tubing string, make it ([[schematic#tally|steps]]).', 'string tally'),
S('schematic', 'Well menu, Well Performance model: Send the strings.', 'tubing and casing'),
S('wellperf', 'Step ③ now has the strings; enter the survey and the perforations there.')] },
{ id: 'asmrecord', title: 'Record an assembly with a QR code', purpose: 'Serial numbers, lengths, torque, drift and tests on one sheet.', steps: [
S('schematic', 'Select the rows of the assembly, then Assemblies, From selected rows ([[schematic#assemblies|records]]).', 'record number'),
S('schematic', 'Fill in Items, Make-up, Drift and Tests; Release as Rev A; Print sheet.', 'fingerprint, QR code')] }];

var glossary = {
bean: { term: 'bean', variants: ['beans'], def: 'A fixed choke. Its size is the bore in 64ths of an inch: a 32 bean is 32/64 in.' },
bsw: { term: 'BS&W', variants: ['basic sediment and water'], def: 'Basic sediment and water: the water and solids in the oil, in % of volume.' },
cushion: { term: 'cushion', variants: ['cushions', 'water cushion', 'nitrogen cushion'], def: 'A liquid column (water, brine or diesel) or nitrogen placed in the test string above the tester valve. It limits the drawdown and the collapse load when the valve opens. It is unloaded first, usually to the burner.' },
skin: { term: 'skin', variants: ['skin factor', 'mechanical skin'], def: 'A dimensionless number for the extra pressure drop near the wellbore. Positive: damage. Negative: a stimulated well.' },
critical: { term: 'critical (sonic) flow', variants: ['choked flow', 'sonic flow'], def: 'Flow through a choke at sonic speed, below a P2/P1 of about 0.55. The rate then does not depend on the downstream pressure.' },
iarf: { term: 'IARF', variants: ['infinite-acting radial flow', 'radial flow'], def: 'Infinite-acting radial flow: the flat part of the derivative. Permeability and skin come from it.' },
pstar: { term: 'p*', variants: ['p star', 'extrapolated pressure'], def: 'The pressure the semilog straight line of a build-up reaches at infinite shut-in time (Horner time ratio of 1).' },
fwhp: { term: 'FWHP', variants: ['FTHP', 'WHP'], def: 'Flowing wellhead (tubing) pressure, upstream of the choke.' },
sithp: { term: 'SITHP', variants: ['SIWHP'], def: 'Shut-in tubing (wellhead) pressure with the well closed in.' },
gor: { term: 'GOR', def: 'Gas-oil ratio: standard gas volume per stock-tank barrel of oil.' },
psv: { term: 'PSV', def: 'Pressure safety (relief) valve: opens at its set pressure to protect a vessel or line.' },
dfit: { term: 'DFIT', variants: ['minifrac'], def: 'Diagnostic fracture injection test: a small injection that opens a fracture, then a falloff.' },
isip: { term: 'ISIP', def: 'Instantaneous shut-in pressure, without friction.' },
gfunction: { term: 'G-function', def: 'Dimensionless shut-in time for closure plots.' },
closure: { term: 'closure', variants: ['closure stress', 'closure pressure'], def: 'The pressure at which the fracture closes: the minimum stress.' },
netp: { term: 'net pressure', def: 'ISIP minus closure.' },
fluideff: { term: 'fluid efficiency', def: 'Fracture volume over injected volume at shut-in (η).' },
family: { term: 'families', variants: ['closure family'], def: 'Closure methods grouped by what they read, F0 to F4; one vote each.' },
pdl: { term: 'PDL', variants: ['pressure-dependent leak-off'], def: 'Pressure-dependent leak-off: fissures open above their stress.' },
tipext: { term: 'tip extension', def: 'The fracture grows after shut-in.' },
hrecess: { term: 'height recession', def: 'The fracture closes on higher-stress layers first.' },
rvis: { term: 'R_vis', def: 'Closure visibility: the fracture share of the storage.' },
aca: { term: 'after-closure', def: 'The falloff after closure: reservoir flow, for p_i and k.' },
impulse: { term: 'impulse', def: 'After-closure lines that treat the injection as a pulse.' },
afterflow: { term: 'afterflow', def: 'Flow from the formation into the well after the surface shut-in, until the wellbore is compressed.' },
driftflux: { term: 'drift flux', variants: ['drift-flux'], def: 'A two-phase model: the gas moves at the mixture velocity times a profile factor plus a drift velocity.' },
flowheading: { term: 'flow heading', def: 'A slow, self-sustained swing of rate and wellhead pressure in a well near its stability limit.' },
fallback: { term: 'liquid fallback', def: 'Liquid that the gas can no longer carry falls back down the tubing below the critical velocity.' },
intermittent: { term: 'intermittent production', def: 'Producing a weak well in cycles: shut in to build pressure, then open to unload.' },
ballooning: { term: 'ballooning', def: 'Tubing shortens when its inside pressure rises more than the outside (and lengthens the other way).' },
fictitious: { term: 'fictitious force', def: 'Packer bore area times the inside minus outside pressure at the packer; above zero it buckles the tubing.' },
slackoff: { term: 'slack-off', def: 'Tubing weight set down on a landed packer.' },
sealtravel: { term: 'seal travel', variants: ['space-out'], def: 'The seals\' up and down movement over all steps; with a margin, the seal length needed.' },
ecd: { term: 'ECD', variants: ['equivalent circulating density'], def: 'Bottom-hole pressure while circulating, as a mud weight: static column plus annulus friction.' },
yp: { term: 'yield point', variants: ['YP'], def: 'Bingham-plastic stress at zero shear rate, from the dial readings.' },
wcd: { term: 'worst-case discharge', variants: ['WCD'], def: 'The rate an uncontrolled well makes through an open path.' },
dynkill: { term: 'dynamic kill', def: 'Stopping an open flow by pumping: column weight plus friction.' },
tally: { term: 'tally', variants: ['string tally', 'pipe tally'], def: 'The list of everything in a string from the top down, with lengths and the depth of each piece.' },
rkb: { term: 'RKB', variants: ['rotary kelly bushing'], def: 'Rotary kelly bushing: the usual zero of the measured depths. Its elevation is needed to compare wells.' },
makeup: { term: 'make-up torque', def: 'The torque used to screw a connection together, within the range of its data sheet.' } };

var faq = [
{ id: 'pressure', q: 'Which pressure goes where in the Well Test Simulator?', a: [L([
'Flowing wellhead or tubing pressure: **Wellhead Pressure**, never the separator pressure.',
'Production or export line pressure: with V-101 in, the separator **Operating Pressure** plus the line loss to the header; with V-101 out, **Production line pressure** ([[fs#FS-2|FS-2]]).',
'Cushion or clean-up straight to the burner: V-101 out to the **Burner / flare line**, then the cushion scenario ([[fs#FS-1|FS-1]]).']),
'The steps are in FS-1, FS-2 and the [[wts]] guide.'] },
{ id: 'training', q: 'Is there training for the simulator?', a: [
'Help has a self-paced [[course|Well Test Simulator course]]. Each exercise has answers, trainer notes and a worksheet, so a supervisor can run it for a crew. Nodal analysis has the [[wpcourse|Well performance course]].',
'Questions about training: {{email}}.'] },
{ id: 'sand', q: 'Can the simulator train sand handling and a second surge tank?', a: [
'Yes. Switch the optional DS-101 desander and T-202 second surge tank in, in the **Rig-up** card ([[wts]]), then follow [[course#ex9|exercise 9]], [[course#ex10|exercise 10]] and field scenario [[fs#FS-3|FS-3]].'] },
{ id: 'dfitlabel', q: 'Why is the DFIT closure a range, and some labels provisional?', a: ['Methods read different events and can disagree a lot; PRiSM then carries both ends. A closure label shows its synthetic hit rate where it met its target; the rest are provisional rules.'] },
{ id: 'why', q: 'Where does Why? get its text?', a: ['From the app’s own rules and checks on the page, with no network.'] },
{ id: 'saved', q: 'Is my work saved?', a: ['Yes, on this device, as you type. To keep a copy or move it, save a project file ([[start#saving|Saving work]]).'] },
{ id: 'device', q: 'How do I move my work to another device?', a: ['File → Save on the first device, then File → Open… on the other one.'] },
{ id: 'metric', q: 'Why does a value change when I select Metric?', a: ['It is the same value converted. Calculations always run in oilfield units ([[start#units|Units]]).'] },
{ id: 'header', q: 'Why is the client name missing from my report?', a: ['Select **Save Information** in [[clientinfo]]: reports use the saved details.'] },
{ id: 'offline', q: 'Does the app work offline?', a: ['Yes. The web version works offline after the first visit; the iOS app always does. A few optional parts download a code library the first time they are used.'] },
{ id: 'restart', q: 'How do I start again?', a: ['Save a project file, then File → New. A new well also starts with empty pages.'] },
{ id: 'contact', q: 'Who do I contact?', a: ['{{email}}. Please quote the version shown under the logo.'] }];
return { start: start, tasks: tasks, glossary: glossary, faq: faq };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
