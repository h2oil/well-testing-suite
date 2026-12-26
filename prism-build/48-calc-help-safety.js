// prism-build/48-calc-help-safety.js — Help content: Test System Safety (docs/HELP-GUIDE-PLAN.md §4, WP-C6).
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'safety', routes: ['esdhi', 'esdlo', 'liquidline', 'h2sroe', 'wellkill', 'complfluids'], build: function () {
var K = { p: 'pressureG', P: 'pressure', t: 'temperature', D: 'tempDelta', V: 'volumeFt3', G: 'gasRate', Q: 'liquidRate', s: 'sg', '%': 'percent', L: 'length',
l: 'lengthSmall', d: 'densityLiquid', v: 'volume', n: 'count', W: 'windSpeed', S: 'sandLoading', C: 'concentration', y: 'volPerMass', b: 'volumeSmall', m: 'mass',
h: 'chemRateHr', k: 'volPerStroke', u: 'lbPerBbl', c: 'viscosity' }, PX = '';
function sp(s) { return s.split('~'); }
function I(s) { var a = sp(s), c = K[a[2]], o = { label: a[0] }; if (a[1]) o.id = PX + a[1]; if (c) o.cat = c; if (a[3]) o.def = c ? '{{' + a[3] + '|' + c + '}}' : a[3]; if (a[4]) o.text = a[4]; return o; }
function O(s) { var a = sp(s); return { label: a[0], text: a[1] }; }
function V(s) { var a = sp(s); return { mark: a[0], match: a[1], text: a[2] }; }
function N(s) { var a = sp(s); return a[0].charAt(0) === '^' ? { pattern: a[0], why: a[1] } : { id: PX + a[0], why: a[1] }; }
function C(s) { var a = sp(s); return { sel: a[0], n: +a[1] }; }
function Sh(id, view, alt, cap, co, x) { return Object.assign({ id: id, view: view, alt: alt, caption: cap || 'The page as it opens', callouts: co.map(C) }, x); }
function Gd(r, src, px, g) {
  PX = px; g.route = r; g.reviewed = 'v3.3.2'; g.reviewedSrc = src; g.units = 'dual';
  ['inputs', 'outputs', 'verdicts', 'notDocumented'].forEach(function (k, i) { if (g[k]) g[k] = g[k].map([I, O, V, N][i]); });
  g.steps = g.steps.map(function (x) { return typeof x === 'string' ? { t: x } : x; });
  if (g.verdictCases) g.verdictCases = g.verdictCases.map(function (x) { return { set: x }; });
  return g;
}
var TS = ' in **Test System Safety**.', HUB = 'Select **ESD Pilots** in **Test System Safety**, then **', DEF = 'The default inputs', RES = 'Results for the default inputs',
CALC = 'Select **Calculate** ', ST = 'Calculate, step ';
function CL(b, w) { return [{ click: b }, { waitFor: w }]; }
function T(q) { return { target: q, setup: [{ scroll: q }] }; }
function PG(st, x) { return Object.assign({ kind: 'page', tol: 0.002, expectState: st }, x); }
return { guides: {
esdhi: Gd('esdhi', '7a126aaf', 'wts_esdhi_', {
keywords: ['PSH', 'backflow'],
notDocumented: ['calc~' + ST + '5', 'reset~step 6'],
purpose: 'Checks that the hi-pilot (PSH) shuts the well in before backflow lifts the relief device of a trapped section.',
what: ['The gas held between the hi-pilot and the relief setting, divided by the backflow rate, is the time to relief. It must exceed the ESD response. Real gas (Z).'],
when: ['Setting a hi-pilot on the choke manifold, heater or separator inlet.', 'After a change of section, relief device or ESD system.'],
steps: [{ t: HUB + 'ESD Hi-Pilot**.', shot: 'view' }, 'Choose the **Pre-set Location** ①; every value stays editable.',
'Enter the **Gas Backflow Rate** and check the **Hi-Pilot Setting**, relief setting and **Section MAWP**.', 'Enter the **ESD Response Time**: pilot trip to valve closed.',
{ t: CALC + 'and read the verdict, the tables, the rationale and the notes.', shot: 'res' }, '**Reset to Preset** puts back the location values.'],
inputs: ['Pre-set Location~loc~~Direct Steam Heater Shell', 'Section Volume~volume~V~292', 'Section Gas Temp~temp~t~23',
'Gas Backflow Rate~q~G~39.28~Worst case. If [[wts]] ran first: its rate, temperature and SG.', 'Gas Specific Gravity~sg~s~0.78~Sets Z.', 'Hi-Pilot Setting~hp~p~112~At least 10 % below the MAWP.',
'Rupture Disc / RV Setting~rd~p~125~At or below the MAWP.', 'Section MAWP~mawp~p~125', 'ESD Response Time~tresp~~5 s'],
outputs: ['Computed Results~Time to relief, gas vented, margin.', 'Rationale~What would pass.', 'Notes~Cautions on the set points and inputs.'],
verdicts: ['✓~PASS — t_fill~The ESD closes before the relief setting is reached. Keep the set points and response time.',
'✗~FAIL — Hi-pilot would NOT~The relief device lifts first. Lower the hi-pilot to the value in the rationale, or shorten the ESD response.'],
example: { title: DEF, setup: ['Heater shell: {{292|volumeFt3}} at {{23|temperature}}, backflow {{39.28|gasRate}}, hi-pilot {{112|pressureG}}, RV and MAWP {{125|pressureG}}, ESD 5 s.'],
result: ['✗ FAIL: relief in 0.66 s, {{1971|gasVolumeStd}} vented. A pass needs {{24|pressureG}} or less.'],
check: { kind: 'compute', fn: 'WTS_esdHiPilot_compute', tol: 0.002, input: { sectionVolume_ft3: 292, sectionGasTemp_F: 23, gasFlowRate_MMscfd: 39.28, gasSG: 0.78, esdResponseTime_s: 5, hiPilotSetting_psig: 112, rdSetting_psig: 125, mawp_psig: 125, gasModel: 'real' },
expect: { pass: false, timeToReachRV_s: 0.6637 } } },
pitfalls: ['Treat a small margin as a fail.', 'Act on each caution in the notes: a hi-pilot less than 10 % below the MAWP or within {{5|pressure}} of the RV. Also an RV above the MAWP, gas below {{-40|temperature}}, a gas SG outside 0.55–1.20.'],
refs: [{ std: 'ASME BPVC VIII-1 UG-134; API 520 Part I', note: 'relief set pressure' }, { std: 'API RP 14C', note: 'safety devices' }],
related: ['esdlo', 'prv', 'liquidline'],
shots: [Sh('view', 'both', 'ESD Hi-Pilot inputs', '', ['#wts_esdhi_loc~1']),
Sh('res', 'desktop', 'Computed Results table', RES, [], { target: '#wts_esdhi_results .dtable:nth-child(3)', setup: CL('#wts_esdhi_calc', '#wts_esdhi_results .dtable') })]
}),
esdlo: Gd('esdlo', '42ae9727', 'wts_esdlo_', {
keywords: ['PSL', 'leak'],
notDocumented: ['calc_btn~' + ST + '5', 'reset_btn~step 6'],
purpose: 'Checks that the lo-pilot (PSL) set point trips the ESD on a target leak in time, without false trips.',
what: ['A leak lowers the section pressure steadily. The PSL must sit the false-trip margin below the flowing pressure and be reached in time.'],
when: ['Setting a lo-pilot.', 'Checking that a small leak is seen.'],
steps: [{ t: HUB + 'ESD Lo-Pilot**.', shot: 'view' }, 'Choose the **Lo-Pilot Location** ①. **Custom…** keeps what you type.', 'Enter the **Detectable Leak Rate** ② and the **Required Detection Time**.',
'Set the **False-Trip Margin below P_flow**. Leave **PSL Set Point to Check** blank for the recommended value.', { t: CALC + 'and read the **Status** card.', shot: 'res' },
'**Reset Defaults** puts every field back.'],
inputs: ['Lo-Pilot Location~location~~Upstream of Heater Choke', 'Section Volume~volume~V~662', 'Section Flowing Pressure~pflow~p~662', 'Detectable Leak Rate~qleak~G~25',
'Section Gas Temperature~temp~t~60', 'Gas SG~sg~s~0.78~Sets Z.', 'WHSIP~whsip~p~2100~Reference only.', 'Required Detection Time~tresp~~5 s', 'False-Trip Margin below P_flow~margin~P~5',
'PSL Set Point to Check~psl~p~~Blank: flowing pressure less the margin.'],
outputs: ['PSL Setting~Recommended set point and trip window.'],
verdicts: ['✓~PASS — PSL trips~The PSL trips in time. Use the recommended set point.', '⚠~PASS, but the drawdown~The drop is under {{2|pressure}}, close to gauge noise. Check that the pilot can resolve it.',
'✗~inside the false-trip margin~Normal swings would trip the ESD. Lower the set point to the value shown.', '✗~at or below atmospheric~This PSL never trips. Raise it above {{0|pressureG}}.',
'✗~FAIL — the leak takes~The leak is seen too late. Put the PSL nearer the leak, reduce the margin or detect the rate of change.'],
example: { title: DEF, setup: ['Heater choke: {{662|volumeFt3}} at {{662|pressureG}}, leak {{25|gasRate}}, 5 s, margin {{5|pressure}}, PSL blank.'],
result: ['A drop of {{22.5|pressure|1}} in 5 s. ✓ PASS: the PSL of {{657|pressureG}} trips after 1.12 s.'],
check: { kind: 'compute', fn: 'WTS_esdLoPilot_compute', tol: 0.002, input: { sectionVolume_ft3: 662, sectionFlowingPressure_psig: 662, detectableLeakRate_MMscfd: 25, esdResponseTime_s: 5, gasSG: 0.78, gasModel: 'real' },
expect: { pass: true, timeToTrip_s: 1.1176, psl_target_psig: 657 } } },
pitfalls: ['A real drawdown is slower: allow margin on the time.'],
refs: [{ std: 'API RP 14C', note: 'PSL set points' }, { std: 'API RP 521', note: 'depressuring' }],
related: ['esdhi', 'pipelife'],
shots: [Sh('view', 'both', 'ESD Lo-Pilot inputs', '', ['#wts_esdlo_location~1', '#wts_esdlo_qleak~2']),
Sh('res', 'desktop', 'Status card', RES, [], { target: '#wts_esdlo_status', setup: CL('#wts_esdlo_calc_btn', '#wts_esdlo_results .dtable') })]
}),
liquidline: Gd('liquidline', '4c317b1c', 'wts_ll_', {
keywords: ['blowby', 'LCV'],
notDocumented: ['calc_btn~' + ST + '4', 'gor~read-only, gas rate ÷ oil rate'],
purpose: 'Gas blowby through a failed-open separator dump valve: is a restrictive orifice needed, and does it protect the tank?',
what: ['If the level control valve (LCV) fails open, gas blows by to the tank. The page compares it with the vent capacity and checks the restrictive orifice (RO).'],
when: ['Rigging a separator to an atmospheric tank.', 'Choosing or checking the RO bore.'],
steps: [{ t: 'Select **Liquid Line / RO**' + TS, shot: 'view' }, 'In **Gas Blowby** ①, enter the **Separator Press**, rates, gravities and **LCV Size**.',
'Enter the **RO Size** in 64ths, the **Tank Max Design** and the **Vent Line** data.', { t: CALC + 'and read **RO Required?** and **RO Adequacy** ②.', shot: 'res' },
'Keep ignition out of the **Lean Flammability Footprint**.'],
inputs: ['Separator Press~sep_p~p~1440~Relief or design pressure.', 'Oil Rate~qoil~Q~2500', 'Oil Temp~t_oil~t~100~Also the gas temperature.', 'Oil SG~sg_oil~s~0.85',
'Gas SG~sg_gas~s~0.78', 'Gas Flow Rate~q_gas~G~25', 'LCV Size~lcv~~“4"”~Sets the Cv.', 'LCV Type~lcvtype~~FULL PORT EQUAL %', 'RO Size~ro_size~~58', 'RO Discharge Coefficient Cd~ro_cd~~1~1 = upper bound.',
'Tank Max Design~tank_p~p~50', 'Tank Type~tank_type~~Atmospheric', 'NPS~vent_nps~~“6"”~Vent size.', 'Schedule~vent_sch~~40', 'Length~vent_len~L~100', 'Wind Velocity~wind~W~20'],
outputs: ['Installed RO Throughput~Adequate below the vent capacity. If not, fit a smaller RO.'],
example: { title: DEF, setup: ['{{1440|pressureG}}, LCV “4"”, 58/64 RO, vent “6"” of {{100|length}}.'],
result: ['Blowby {{313.6|gasRate|1}}, vent {{29.5|gasRate|1}}: RO needed. The RO passes {{26.2|gasRate|1}}: adequate.'],
check: { kind: 'compute', fn: 'WTS_liquidline_compute', tol: 0.002, input: { ro_size_64ths: 58 },
expect: { vent_max_capacity_MMscfd: 29.508, ro_max_throughput_MMscfd: 26.154 } } },
pitfalls: ['An RO bigger than the required bore leaves the tank unprotected.'],
refs: [{ std: 'API 520 Part I', note: 'critical gas flow' }],
related: ['sep', 'tank', 'esdhi'],
shots: [Sh('view', 'both', 'Liquid Line / RO inputs', '', ['#wts_ll_sep_p~1']), Sh('res', 'desktop', 'Results', RES, ['#wts_ll_results table~2'], T('#wts_ll_results table'))]
}),
h2sroe: Gd('h2sroe', 'a71dc14d', 'hs_', {
keywords: ['sour', 'triazine'],
notDocumented: ['^hs_calc~step 5', 'useaof~step 3'],
purpose: 'Radius of exposure for 100 and 500 ppm H2S, SO2 from flaring sour gas, and triazine-type scavenger dosing.',
what: ['The radius uses the Texas Statewide Rule 36 formula; the scavenger rate is the H2S removed times the product use.'],
when: ['Planning distances for a sour test.', 'Treating gas to an H2S limit.'],
steps: [{ t: 'Select **H2S Exposure & Scavenger**' + TS, shot: 'view' }, 'In **Radius of Exposure** ①, enter the **Maximum escape rate** and **H2S in gas**.',
'Or select **Use AOF from Gas Deliverability** ([[gasdeliv]]).', 'Fill in **SO2 from Flaring Sour Gas** and **H2S Scavenger Dosing**.', { t: CALC + 'or change a value; read the verdicts ②.', shot: 'res' }],
inputs: ['Maximum escape rate~q~G~10~Producing well: the open-flow rate.', 'H2S in gas~ppm~C~10000', 'Gas to flare~fq~G~5', 'H2S in flared gas~fppm~C~10000', 'Combustion efficiency~fce~%~98',
'Gas to treat~sq~G~5', 'Inlet H2S~sin~C~50', 'Target outlet H2S~sout~C~4', 'Product consumption per H2S removed~ratio~y~1.5'],
outputs: ['Radius of Exposure~100 and 500 ppm radii.', 'SO2 Generation~SO2 per hour and per day, and the unburned H2S.', 'Scavenger Requirement~H2S removed and the product rate.'],
verdicts: ['✓~radius of exposure is under~Keep the normal sour-test precautions.', '⚠~check for public areas~A contingency plan may be needed.',
'⚠~radius of exposure exceeds~The radius is very large: reduce the escape rate or plan with the authority.', '⚠~check for public roads~Plan to close the roads inside the 500 ppm radius.',
'✓~Outlet target meets~The target meets a {{4|concentration}} limit.', '⚠~Outlet target is above~Lower the target to {{4|concentration}} for sales gas.', '⚠~Open Gas Deliverability~Calculate on [[gasdeliv]] first.'],
verdictCases: [{ hs_q: '0.01' }, { hs_q: '50' }, { hs_sout: '10' }],
example: { title: DEF, setup: ['{{10|gasRate}} at {{10000|concentration}}; {{5|gasRate}} flared at 98 %; scavenger {{50|concentration}} to {{4|concentration}}.'],
result: ['Radii {{1798|length}} (100 ppm) and {{822|length}} (500 ppm). Scavenger {{31|chemRate}}.'],
check: PG({ 'h2sroe.x100_ft': 1798.3, 'h2sroe.scav_gal_d': 30.984 }) },
pitfalls: ['Local rules and dispersion studies come first.'],
refs: [{ std: '16 TAC §3.36 (Texas Statewide Rule 36)', note: 'radius of exposure' }, { std: 'API RP 55', note: 'H2S operations' }],
related: ['dispersion', 'flareghg', 'cheminj'],
shots: [Sh('view', 'both', 'H2S Exposure & Scavenger cards', '', ['#hs_q~1']), Sh('res', 'desktop', 'Radius of exposure', RES, ['#hs_roe_res .rbox~2'], { target: '#hs_roe_res' })]
}),
wellkill: Gd('wellkill', '4dac2cfe', 'wk_', {
keywords: ['bullhead', 'brine', 'tapered tubing', 'schematic'],
notDocumented: ['calc~' + ST + '4', 'gcalc~step 6', '^wk_(ptvd|bmd|pbtd)$~depths for the volumes, set like the packer and top perforation', '^wk_g(len|mix|hl|rho|sg|t|z)$~column make-up', '^wk_(dk_\\w+|rh_fluid)$~Dynamic Kill card (the steps); the project fluid', '^wk_(path|take\\w*|src_clear|again|clear)$~the take from the schematic (the step) and its record'],
purpose: 'Kill-weight fluid, bullhead volume and strokes, surface pressure limits, U-tube check, brines, and column pressures.',
what: ['Kill weight, bullhead volume and surface limits against fracture; and a column pressure.'],
when: ['A bullhead kill.', 'A column pressure.'],
steps: [{ t: 'Select **Well Kill & Bullhead**' + TS, shot: 'view' }, 'In **Well & Kill Fluid** ①, enter the reservoir pressure, depth, **Overbalance** and fracture gradient.',
'In **Completion & Pumping**, choose the **Tubing**, then the depths and pump data.',
'Or press **Take from the schematic**: [[schematic]] gives every tubing size, tailpipe, casing sizes, packer, perforations, PBTD and survey. It asks what the drawing leaves open. Pressures, densities, pump and casing shoe stay yours: check them.',
'While these sections are in use, the two size lists are not used. A depth typed over a taken one is refused: take them again, or clear them. A value that is still the example of the page is named.', { t: CALC + 'and read **Kill Fluid** and **Surface Pressure Limits**.', shot: 'res' },
'Pump to the **Static Pumping Schedule**.', 'For a column, use **Liquid / Mixed Gradient**.',
'[[glossary#dynkill|Dynamic kill]] of an open flow: open **Dynamic Kill**: kill density, or the rate of a lighter fluid; pump and fracture checks. **Take the Well Performance worst case** pulls the path from [[wellperf]]. Provisional.',
'That path is kept only while the page is open: take it again when you come back, or use the manual conduit. With several tubing sizes, type the diameters and depths on this card. Lists: put spaces or ; between the numbers.'],
inputs: ['Reservoir pressure at top perforation~pres~P~5400', 'Top perforation TVD~tvd~L~10000', 'Overbalance~ob~P~200', 'Kill fluid density to use, blank = calculated~kwo~d',
'Fracture gradient at top perforation, EMW~fg~d~15', 'Well fluid density before the kill, EMW~wf~d~1.9', 'Annulus / packer fluid density~ann~d~8.6',
'Casing shoe TVD, optional~stvd~L~~With its gradient, the shoe limit is checked too.', 'Fracture gradient at shoe, EMW~sfg~d', 'Tubing~tub~~“2-7/8" 6.50 lb/ft”',
'Casing / liner below packer~cas~~“7" 29.00 lb/ft”', 'Packer MD~pmd~L~9800', 'Top perforation MD~tmd~L~10150', 'Tailpipe end (WLEG) MD below the packer, blank = none~tpmd~L~~Adds the tailpipe volume.',
'Displace to~to~~Top perforation', 'Over-displacement~od~%~10', 'Pump output per stroke~pump~v~0.1', 'Pump speed, strokes per minute~spm~n~40',
'Kill fluid viscosity, Newtonian~mu~c~2~Sets the friction.', 'Kill fluid rheology for friction~rheo~~Newtonian~Or a [[complfluids]] fluid (provisional).', 'Pipe roughness~rough~l~0.0018',
'Pressure given at~gdir~~Surface, find bottomhole', 'Known pressure~gp~p~1500', 'Column TVD~gtvd~L~10000'],
outputs: ['Bullhead Volume~Total and strokes.', 'Surface Pressure Limits~Start and end; pump pressure with friction.'],
verdicts: ['✓~overbalance at the top~It kills the well.', '✗~below the balance density~It will not kill: use a heavier fluid.',
'⚠~below the calculated kill~Low overbalance: use the kill weight.', '⚠~tailpipe annulus~Gas stays below the packer: circulate it out.',
'✗~at or above the fracture~Losses: use a lighter fluid with back-pressure.', '✗~at or above the maximum~It would fracture: do not bullhead.',
'⚠~Narrow bullhead window~Pump slowly; watch the pressure.', '✓~Bullhead window at~Room to bullhead.', '✗~reaches zero~No limit left: change the fluid or method.',
'⚠~exceeds the static~Slow the pump near the end.', '✓~stays below the static~Within the limit.',
'⚠~heavier than the annulus~A leak U-tubes the tubing: watch the annulus.', '⚠~Annulus fluid is heavier~A leak U-tubes the annulus: watch both.',
'✓~balance at the packer~No U-tube.', '⚠~go on vacuum~The level drops on losses: keep the hole full.', '✓~stays full~No vacuum.',
'⚠~is taken as closed~Check the sleeve or valve.', '⚠~grows more than the measured~Check packer and perforation depths; the page example does this.', '⚠~straight line~The front lies on straight lines: with a survey in [[schematic]], take it from there.', '⚠~climbs through its perforations~Check the kill weight and the limits at the shallowest perforation.', '⚠~is the example value~Enter the value of your well, or confirm it.',
'✗~no longer fit~Take the sections again, or clear them.', '✗~No clear brine~Use a weighted fluid.', '✓~Clear brines that~Choose one on [[complfluids]].', '⚠~below atmospheric~The column falls: check the inputs.'],
verdictCases: [{ wk_kwo: '10' }, { wk_kwo: '10.5' }, { wk_fg: '10.6' }, { wk_tpmd: '9950' }],
example: { title: DEF, setup: ['{{5400|pressure}} at {{10000|length}}, overbalance {{200|pressure}}, the default tubing and casing.'],
result: ['Kill weight {{10.77|densityLiquid|2}}, {{10.8|densityLiquid|1}} used; {{76.7|volume|1}} pumped, 767 strokes; maximum surface pressure {{6812|pressure}} at the start.'],
check: PG({ 'wellkill.kwf': 10.769, 'wellkill.strokes': 767, 'wellkill.maspStart': 6812 }) },
pitfalls: ['Static pressures: no gas migration.', 'An open sleeve above the packer, a plug in the way or a missing packer is refused. A plug below the perforations: the hole is taken to end there, once you confirm it.',
'No pump pressure is worked out down the path that is flowing: nothing is pumped down it.', 'A path of Dynamic Kill saved before 6.2 does not show that it was lost: take it again.', 'A rheology fluid in turbulent flow reads lower friction than the Newtonian rule.'],
refs: [{ std: 'API RP 59', note: 'well control' }, { std: 'API RP 13J', note: 'brines' }],
related: ['complfluids', 'casing', 'schematic'],
shots: [Sh('view', 'both', 'Well Kill input cards', '', ['#wk_pres~1']), Sh('res', 'desktop', 'Kill Fluid box', RES, [], { target: '#wk_res .rbox' })]
}),
complfluids: Gd('complfluids', '00a0555f', 'cmf_', {
keywords: ['cement', 'slurry'],
notDocumented: ['calc~step 3', 'bcalc~step 5', '^cmf_rh_\\w+$~Fluid Rheology card (the step)'],
purpose: 'Neat cement slurry water, yield, sacks and volumes, and the density of a blend of two clear brines.',
what: ['Water, yield and volume of a neat slurry from its density; the blend of two brines and the volumes for a target density.'],
when: ['A cement plug or casing job.', 'Making a brine from two stock brines.'],
steps: [{ t: 'Select **Cement & Brines**' + TS, shot: 'view' }, 'In **Cement Slurry** ①, enter the sizes, depths and **Open-hole excess**.',
{ t: 'Enter the **Slurry density**, select **Calculate** and read **Slurry Design**.', shot: 'res' }, 'In **Brine Blending**, choose **Brine A** and **Brine B**.', 'Enter a **Target density**; read the cautions.',
'Open **Fluid Rheology**: rotational-viscometer dial readings θ600 … θ3, **Fit** (Newtonian, Bingham, power law, Herschel-Bulkley; provisional), **Save as fluid**: the project list (8) for [[bottomsup]] and [[wellkill]].'],
inputs: ['Hole diameter~dh~l~8.5', 'Casing OD~od~l~7', 'Casing ID~cid~l~6.276', 'Casing shoe depth, MD~shoe~L~10000', 'Top of cement, MD~toc~L~8000', 'Shoe track length~track~L~80',
'Open-hole excess~ex~%~20', 'Slurry density~rho~d~15.8', 'Cement specific gravity~sgc~s~3.14', 'Sack weight~sack~m~94', 'Brine A~a~~CaBr2', 'Brine A density~ra~d~14.2',
'Brine A volume~va~v~100', 'Brine B~b~~CaCl2', 'Brine B density~rb~d~11.6', 'Brine B volume~vb~v~100', 'Target density, optional~tgt~d~13.0', 'Final blend volume for the target~vt~v~300'],
outputs: ['Slurry Volume & Sacks~Slurry, sacks, mix water, displacement.', 'Brine Blend~Density and target volumes.'],
verdicts: ['✓~normal neat-slurry~Normal for neat cement.', '⚠~below about 0.35~Too little water to pump: add a dispersant or lower the density.',
'⚠~above about 0.60~Free water can separate: raise the density or add an extender.', '✗~above the usual maximum~The brine cannot be made: choose a heavier salt.',
'⚠~within 3 %~It crystallises easily: check the crystallisation temperature.', '⚠~Two different salts~Confirm the blend crystallisation temperature (TCT) with the supplier.',
'⚠~Calcium brine with~Test compatibility before you mix.', '✓~No crystallisation~No flags on the blend.'],
verdictCases: [{ cmf_rho: '13' }, { cmf_rho: '17.5' }, { cmf_ra: '15' }, { cmf_a: '5', cmf_ra: '10', cmf_rb: '9', cmf_tgt: '' }, { cmf_b: '4', cmf_rb: '10' }],
example: { title: DEF, setup: ['{{8.5|lengthSmall}} hole, {{7|lengthSmall}} casing, cement {{15.8|densityLiquid}} from {{10000|length}} to {{8000|length}}, 20 % excess.', 'Brines: {{100|volume}} of CaBr2 at {{14.2|densityLiquid}} and {{100|volume}} of CaCl2 at {{11.6|densityLiquid}}.'],
result: ['Yield {{1.146|volumeFt3|3}} per sack; {{57.3|volume|1}} slurry, 281 sacks. Blend {{12.9|densityLiquid|1}}.'],
check: PG({ 'complfluids.yieldFt3': 1.1465, 'complfluids.sacks': 280.46, 'complfluids.blendPpg': 12.9 }) },
pitfalls: ['Neat cement only: use the laboratory yield with additives.'],
refs: [{ std: 'API RP 10B-2', note: 'slurry yield' }, { std: 'API RP 13J', note: 'brines' }],
related: ['wellkill', 'casing'],
shots: [Sh('view', 'both', 'Cement and brine cards', '', ['#cmf_dh~1']), Sh('res', 'desktop', 'Slurry Design box', RES, [], { target: '#cmf_cres .rbox' })]
})
} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
