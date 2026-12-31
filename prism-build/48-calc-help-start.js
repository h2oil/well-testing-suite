// Help: Getting started, tasks, glossary, FAQ, keyboard.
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
{ id: 'jobs', title: 'Jobs that use several pages', body: [
'[[tasks|How do I…]] lists common jobs step by step, with what to carry from one page to the next.',
{ h: 'Live data in one page' },
'Connect the gauges in [[modbus]], watch them in [[wellos]], keep and export the history in [[historian]], then load the exported series in [[prism]] ([[task#live|the steps]]).'] },
{ id: 'keyboard', title: 'Keyboard and accessibility', body: [
{ table: { head: ['Key', 'Where', 'What it does'], rows: [
['F1', 'any page', 'Opens the help beside the page, at the part you are in; closes it again'],
['Ctrl+K', 'any page', 'Searches pages, commands and the fields of the page'],
['/', 'Help page', 'Moves to the search box'],
['↓, ↑ ↓, Esc', 'header menus', 'Open a menu, move in it, close it'],
['Esc', 'menu over the page, help', 'Closes it and goes back to where you were'],
['a letter', 'number field', 'Opens the box for a number with its unit'],
['↑ ↓, Enter, Esc', 'Help search', 'Move through the results, open one, clear the search'],
['Tab', 'everywhere', 'Next control; the menu is one Tab stop'],
['↑ ↓ Home End, Enter', 'menu on the left', 'Move between pages, open one'],
['← → Home End', 'tab strips', 'Move between tabs'],
['Enter, Esc', 'Dashboard search', 'Open the first match, clear the search'],
['?', 'Well Test Simulator', 'Its own key list: Space play or pause, R reset, E trip the ESD, V 2D or 3D, A acknowledge all']] } },
'Tiles and other click-only items take Enter or Space. Screen readers announce new results. The decimal comma is in [[start#units|Units]].'] },
{ id: 'trouble', title: 'Troubleshooting', body: [
L(['**A page keeps odd values**: there is no reset for one page. Change the values back, or press Save and then New project in the list beside it for a clean job. A new well (the dots beside the well name, New well…) also starts with empty pages; delete it afterwards if you only needed a clean page.',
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
S('clientinfo', 'Check the names for the report head.'),
S('', 'Calculate the day’s pages: each calculation is captured for the report.', 'snapshots'),
S('', 'Quick Report ▾ → Daily well-test report.')] },
{ id: 'workbook', title: 'Export a workbook and check it later', purpose: 'An editable .xlsx with the numbers, charts and a run snapshot.', steps: [
S('', 'Calculate the page and choose Workbook in the list beside PDF (phone: ⋯ first). For the whole job: the list beside Quick Report, pick a template, .xlsx workbook.', 'run snapshot'),
S('', 'Later, Quick Report ▾ → Check report… on the file: values unchanged since export, or the first changed cells. It detects edits; it is not a signature.')] },
{ id: 'hydrate', title: 'Check hydrate risk at the choke', purpose: 'Find the cold point and protect it.', steps: [
S('wts', 'Choke outlet pressure and temperature (or [[choke]]).', 'choke outlet P and T'),
S('hydrate', 'Hydrate margin per segment and inhibitor rate.', 'hydrate margin'),
S('cheminj', 'Pump and injection point for the inhibitor.', 'inhibitor rate')] },
{ id: 'buildup', title: 'Interpret a build-up', purpose: 'Get permeability k, skin and the extrapolated pressure p* from a shut-in.', steps: [
S('buildup', 'Find and interpret the shut-ins in gauge data.', 'rate history; producing time'),
S('prism', 'Or step by step: Data, Flow periods, Diagnose, Model & fit, Report.', 'k, skin, p*')] },
{ id: 'dfit', title: 'Analyse a DFIT', purpose: 'Closure, leak-off and p_i.', steps: [
S('prism', 'DFIT in the bar, load the record, datum TVD and wellbore, ▶ Analyse, steps ② to ⑤ ([[prism#dfit|DFIT mode]]).', 'closure gradient, p_i, k')] },
{ id: 'dfitcheck', title: 'Check whether a DFIT is interpretable', purpose: 'Before trusting the numbers.', steps: [
S('prism', 'Test triage on step ①: checks, blunder cards, re-pump verdict, grade.', 'grade A–D')] },
{ id: 'pickview', title: 'Change the view of the package', purpose: 'Another picture of the same test, for the question you have.', steps: [
S('wts', 'On Live press the button with the name of the view, over the picture at the right. Choose one of the ten ([[wts#views|Views]]).'),
S('', 'Use the switches on top of the picture. ? explains the view on show.'),
S('wellos', 'The same list stands over the picture there.'),
S('', 'PDF or Quick Report take the view on show.')] },
{ id: 'flameout', title: 'Find out how far gas reaches when the flare goes out', purpose: 'Which engines to stop and which places to clear, before it happens.', steps: [
S('flare', 'Type rate, tip and wind of the test. Send to: Flammable Gas Cloud.'),
S('gascloud', 'Type the gas analysis. Read Can burn out to and At grade ([[gascloud#cloud|how to read it]]).', 'distance of 50 % LFL; at grade'),
S('gascloud', 'Open Weather and look at the night lines.'),
S('dispersion', 'H2S in the gas? Send to: SO2 / H2S Dispersion, cold vent.', 'ppm downwind')] },
{ id: 'checklineup', title: 'Check the valve line-up before opening the well', purpose: 'Every hand valve looked at, and nothing shut in without a word.', steps: [
S('wts', 'Rig-up: put in and take out what your spread has. Then choose the view Valve line-up ([[wts#lineup|how to read it]]).'),
S('', 'Print the check sheet and walk the line with it.', 'open or shut, pressure read'),
S('', 'Enter valves as found: what you saw, who and when. Save.'),
S('', 'Press Difference. Put right on site what is not as planned, and look again.'),
S('', 'Read Parts shut at both ends and the relief way. Then open the well by the procedure of your site.')] },
{ id: 'myratings', title: 'Enter the pressure ratings of my equipment', purpose: 'See which part is too weak for the shut-in pressure.', steps: [
S('wts', 'Choose the view Pressure ratings and press Enter your ratings ([[wts#ratings|what each field means]]).'),
S('', 'Type the highest shut-in wellhead pressure, then the lowest rating of each part from plates and certificates.'),
S('flowline', 'Back pressure of the flare line at full relief.', 'back pressure'),
S('wts', 'Tick the ratings you hold the paper for. Save.'),
S('', 'Look at Worst case. A part in red needs a higher rating, or a relief valve at the right place.')] },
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
S('modbus', '+ Add, From a template…, Surge tank with gauge tank and low gas skid: connection or demo device, Add to configuration.', 'tags'),
S('wellos', 'Modbus data, Meter: enter the orifice plate and gas SG, Save meter entry.', 'gas rate'),
S('historian', 'The CALC_* values are recorded with the tags.', 'exported series')] },
{ id: 'gasprops', title: 'Use the gas analysis on every page', purpose: 'Typed once, taken over in one press.', steps: [
S('gaspvt', 'With an analysis: tab Composition, Paste analysis…, Import. Without one: tab Gravity.', 'Z, k, density, heating value'),
S('', 'On the page that needs them: Take from, Gas composition.', 'gravity, CO2, H2S'),
S('hydrate', 'Hydrate curve: Composition, when the gas has H2S or much CO2.', 'hydrate temperature')] },
{ id: 'beansize', title: 'Size a bean for a target rate', purpose: 'The choke that gives the rate you want.', steps: [
S('wellperf', 'Fill in Fluid, Reservoir and Well; check the rate at the present bean.', 'operating point'),
S('wellperf', 'System, Surface: Solve for, Bean or THP for a target rate. Type the Target rate in the line on top, press the orange button, then Use this bean ([[wellperf#surface|Surface]]).', 'bean, THP'),
S('choke', 'Critical flow at that bean.'), S('hydrate', 'Hydrate margin downstream of the choke.')] },
{ id: 'loading', title: 'Check a gas well for liquid loading', purpose: 'Will it lift its liquids at this rate?', steps: [
S('wellperf', 'Enter the gas well; read the Loading margin in the answers and the line under Checks.', 'critical rate, limiting depth'),
S('wellperf', 'Profile, Liquid loading: the critical rate along the well ([[wellperf#profile|Profile]]). Then Studies, Tubing size for a string that unloads it.')] },
{ id: 'artlift', title: 'Design gas-lift valves or size an ESP', purpose: 'Artificial lift for a well that will not flow, or flows too little.', steps: [
S('wellperf', 'Fluid, Reservoir and Well first, then Lift, Lift type. Gas lift: Quick look, then Valve design: Design the valves, Use this design ([[wellperf#gldesign|Valve design]]).', 'valve depths, port, injection pressure'),
S('wellperf', 'ESP: setting depth, Pump curve, then Target liquid rate and Size the stages; check range, gas, motor and cable ([[wellperf#esp|ESP]]).', 'stages, frequency, motor load')] },
{ id: 'wdload', title: 'See when my gas well loads up', purpose: 'In time: when the well loads after a choke-back, and what unloads it.', steps: [
S('wellperf', 'Set up the gas well, or press Examples ▾, Gas-condensate well. Check that it has a rate.', 'operating point'),
S('welldyn', 'Scenario Gas-well loading, ▶ at ×1000 (bean halved at 1 h). Watch the state and Rate / critical rate ([[welldyn#loading|loading]]).', 'time to loading, critical rate'),
S('welldyn', 'Type a larger Bean in the strip: it unloads. The flag marks the window, PDF ▾ gives the CSV.')] },
{ id: 'wdgl', title: 'Unload a gas-lift well step by step', purpose: 'Valve by valve from a killed well to lifting.', steps: [
S('wellperf', 'Examples ▾, Gas-lift well: the valve design runs by itself. Then press Use this design: the valves are in the well.', 'installed valves'),
S('welldyn', 'Scenario Gas-lift unloading, ▶; the Lift chart shows the casing pressure and the operating valve stepping down ([[welldyn#lift|Gas lift and ESP]]).', 'operating valve, casing pressure'),
S('welldyn', 'Results, Checks gives the distance from the nodal point; it closes as deeper valves take over (run longer). Save a case or replay file.')] },
{ id: 'integ', title: 'Check the casing and tubing for a test', purpose: 'Burst, collapse and triaxial checks for the test pressures.', steps: [
S('wellperf', 'Describe the well under Well: Survey and Strings, perfs.', 'strings'),
S('integrity', 'Grades and packer on Well & pipe, cases and pressures on Load cases; read Summary.', 'governing check')] },
{ id: 'apb', title: 'Space out the seals and check annulus pressure', purpose: 'Tubing movement and trapped-annulus pressure over the test steps.', steps: [
S('testlog', 'Log the periods of the test.', 'periods'),
S('integrity', 'Take from ▾, Test Data Sheet: seal length on Test string. Heating steps on Annulus pressure, against MAASP.')] },
{ id: 'dkill', title: 'Find a kill rate for an open flow', purpose: 'Worst-case rate, then the kill density or pump rate.', steps: [
S('wellperf', 'Studies, Worst case: Run the worst case ([[wellperf#wcd|Worst case]]).', 'rate per path'),
S('wellkill', 'Tab Dynamic kill: Take from ▾, Nodal Analysis; then density or rate.', 'kill density, kill rate')] },
{ id: 'bullhead', title: 'Bullhead a well with a tapered tubing', purpose: 'Volumes by section from the drawing.', steps: [
S('schematic', 'Draw or paste the casing and the tubing; add packer, perforations, PBTD and survey.', 'sections'),
S('wellkill', 'Take from ▾, Well Schematic; answer what it asks. Enter pressures, densities and pump data.', 'volume, strokes, pressure limits')] },
{ id: 'wplan', title: 'Plan a deviated well', purpose: 'Design the path to a target and use it as the survey.', steps: [
S('wellperf', 'Well, Path plan: Build-hold, then target, kick-off and build rate; check the doglegs ([[wellperf#plan|Path plan]]).', 'planned path'),
S('wellperf', 'Use the plan as the survey; the solve and Well Dynamics follow.', 'survey'),
S('integrity', 'Read Load cases: the doglegs add bending.', 'bending stress')] },
{ id: 'drawwell', title: 'Draw a well and issue the drawing', purpose: 'A schematic to depth from a few typed lines.', steps: [
S('clientinfo', 'Well, field, client and rig for the title block.'),
S('schematic', 'Type the casing, tubing and tools with their depths, for example “packer at 2500 m”. Enter twice: preview, then change ([[schematic#typing|typing]]).', 'depths, sizes'),
S('schematic', 'Enter the real lengths, clear the checks, then Sheet: title block, Issue revision, Save the sheet as PDF ([[schematic#sheet|Sheet]]).', 'drawing, revision')] },
{ id: 'velstring', title: 'Add a velocity string', purpose: 'A small string inside the tubing, on example well I-9.', steps: [
S('schematic', 'Save ▾, Start…, Example wells: load I-9; it has a velocity string. To add your own, type “pull the velocity string” and press Enter twice.'),
S('schematic', 'Type “velocity string 1.9 from 400 to 9080 ft”: the preview says what holds it and where. Enter again ([[schematic#inside|the form]]).', 'size, hang-off, end'),
S('schematic', 'Read the fit, the volumes and the notes under Checks. In your own well enter the bores of the valve and the nipples first.', 'fit, volumes'),
S('schematic', 'Send to ▾, Nodal Analysis: Send the strings.', 'both strings'),
S('wellperf', 'Enter reservoir, survey and perforations, then open Profile, Liquid loading. Read the depth of the limit: it may lie above or below the string.', 'rate, loading margin')] },
{ id: 'pastetally', title: 'Turn a tally into a well drawing', purpose: 'From spreadsheet rows to a string.', steps: [
S('schematic', 'Draw or import the casing first, or paste a casing programme ([[schematic#programme|steps]]).', 'casing'),
S('schematic', 'Tally, Paste a tally…: check the columns and the names, keep New tubing string, make it ([[schematic#tally|steps]]).', 'string tally'),
S('schematic', 'Send to ▾, Nodal Analysis: Send the strings. The survey, the grades and the packer depth go along.', 'tubing and casing'),
S('wellperf', 'Well, Strings, perfs now has the strings; enter the perforations there, and the survey when the drawing has none.')] },
{ id: 'asmrecord', title: 'Record an assembly with a QR code', purpose: 'Serial numbers, lengths, torque, drift and tests on one sheet.', steps: [
S('schematic', 'Select the rows of the assembly, then Assemblies, From selected rows ([[schematic#assemblies|records]]).', 'record number'),
S('schematic', 'Fill in Items, Make-up, Drift and Tests; Release as Rev A; Print sheet.', 'fingerprint, QR code')] },
{ id: 'leaktest', title: 'Test a downhole safety valve for leaks', purpose: 'The leak past the closed valve against the limit of your rule.', steps: [
S('leakrate', 'Volume: Take from ▾ brings the pipes above the valve from the Well Schematic; or choose them from the list.', 'closed volume'),
S('leakrate', 'Test: temperature, gauge, limit. Plan the test then says how long it has to last.', 'shortest useful time'),
S('leakrate', 'Bleed down above the closed valve, wait until pressure and temperature change evenly, then type or import the readings.', 'leak rate with its ±'),
S('leakrate', 'Read the line at the top ([[leakrate#test|what the marks mean]]) and print the page with the readings.', 'verdict')] },
{ id: 'tvdatdepth', title: 'Get the TVD at a depth', purpose: 'From measured depth to true vertical depth, and back.', steps: [
S('welldepth', 'Depths: type the survey, or bring it in with Import ▾ or Take from ▾.', 'stations with TVD'),
S('welldepth', 'Look up: type the depth. From TVD back it lists every place where the well passes it.', 'TVD, angle')] }];

var glossary = {
bean: { term: 'bean', variants: ['beans'], def: 'A fixed choke. Its size is the bore in 64ths of an inch: a 32 bean is 32/64 in.' },
bsw: { term: 'BS&W', variants: ['basic sediment and water'], def: 'Basic sediment and water: the water and solids in the oil, in % of volume.' },
closedvol: { term: 'closed volume', variants: ['closed volumes'], def: 'The space between a closed barrier and the next closed valve. Its size turns a pressure change into a leak rate.' },
inflowtest: { term: 'inflow test', variants: ['inflow tests', 'negative test'], def: 'Test of a barrier from the side it has to hold: the pressure on the other side is bled down and watched for a rise.' },
thermalbu: { term: 'thermal build-up', variants: [], def: 'Rise of pressure in a closed volume because it warms, not because something leaks in.' },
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
closure: { term: 'closure', variants: ['closure stress', 'closure pressure'], def: 'DFIT: the pressure at which the fracture closes, the minimum stress. Survey: distance and direction from the wellhead to the end.' },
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
'Yes. Switch the optional DS-101 desander and T-202 second surge tank in, on **Set-up** ([[wts]]), then follow [[course#ex9|exercise 9]], [[course#ex10|exercise 10]] and field scenario [[fs#FS-3|FS-3]].'] },
{ id: 'dfitlabel', q: 'Why is the DFIT closure a range, and some labels provisional?', a: ['Methods read different events and can disagree a lot; PRiSM then carries both ends. A closure label shows its synthetic hit rate where it met its target; the rest are provisional rules.'] },
{ id: 'why', q: 'Where does Why? get its text?', a: ['From the app’s own rules and checks on the page, with no network.'] },
{ id: 'saved', q: 'Is my work saved?', a: ['Yes, on this device, as you type. To keep a copy or move it, save a project file ([[start#saving|Saving work]]).'] },
{ id: 'device', q: 'How do I move my work to another device?', a: ['Save on the first device, then Open… in the list beside Save on the other one.'] },
{ id: 'metric', q: 'Why does a value change when I select Metric?', a: ['It is the same value converted. Calculations always run in oilfield units ([[start#units|Units]]).'] },
{ id: 'header', q: 'Why is the client name missing from my report?', a: ['The report takes the names of the well that is open. See the well in the header, then [[clientinfo]].'] },
{ id: 'offline', q: 'Does the app work offline?', a: ['Yes. The web version works offline after the first visit; the iOS app always does. A few optional parts download a code library the first time they are used.'] },
{ id: 'restart', q: 'How do I start again?', a: ['Press Save, then New project in the list beside it. A new well also starts with empty pages.'] },
{ id: 'contact', q: 'Who do I contact?', a: ['{{email}}. Please quote the version shown under the logo.'] }];
return { start: start, tasks: tasks, glossary: glossary, faq: faq };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
