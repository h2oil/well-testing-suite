// prism-build/48-calc-help-safety.js — Help content: Test System Safety (docs/HELP-GUIDE-PLAN.md §4, WP-C6).
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'safety', routes: ['esdhi', 'esdlo', 'hydrate', 'cheminj', 'liquidline', 'pipelife', 'h2sroe'], build: function () {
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
hydrate: Gd('hydrate', '7a1ffab3', '', {
keywords: ['methanol', 'glycol'],
notDocumented: ['wts_hydrate_run~step 4', 'wts_hydrate_gocj~opens [[cheminj]]', '^wts_hydrate_set(all|_[0-3])$~refill', '^(hy_(up|dn|tgt)|wts_hydrate_inj)_~as listed'],
purpose: 'Hydrate temperature at four points of the spread, and the methanol or glycol rate that keeps each out of hydrates.',
what: ['Each card finds the hydrate temperature at its downstream pressure, then the inhibitor rate (Hammerschmidt or Nielsen–Bucklin) that puts it a margin below the target.'],
when: ['Will the choke form hydrates?', 'A quick inhibitor rate.'],
steps: [{ t: 'Select **Hydrate Management**' + TS, shot: 'view' }, 'In **System Inputs**, choose the **Inhibitor**, enter the **Free-water rate** and **Gas SG**.',
'On each segment card, enter the downstream pressure and temperature; **Operating-T target** only if colder.', 'Select **Recompute all nodes**. Each card shows a risk badge.',
'A **Local injection rate** you type is kept; **Set all to recommended** refills it.', { t: 'Read the **Inhibitor Injection Summary** ①.', shot: 'sum' }],
inputs: ['Upstream P~hy_up_P_0~p~2000~First card only.', 'Upstream T~hy_up_T_0~t~105', 'Downstream P~hy_dn_P_1~p~885~Sets the hydrate temperature.', 'Downstream T~hy_dn_T_1~t~41',
'Operating-T target~hy_tgt_1~t~~Blank: the outlet temperature. A colder one is protected.', 'Local injection rate~wts_hydrate_inj_1~~0~cc/min.', 'Inhibitor~wts_hydrate_inhib~~Methanol (MeOH)',
'Gas flow rate~wts_hydrate_q~G~25', 'Free-water rate~wts_hydrate_qw~Q~400', 'Gas SG~wts_hydrate_sg~s~0.78', 'Safety margin~wts_hydrate_safety~D~5'],
outputs: ['Risk badge~NO HYDRATE RISK, MARGINAL (within {{5|tempDelta}}) or HYDRATE RISK, without inhibitor.',
'Thyd WITH inhibitor~At the local rate. NO INHIBITOR SHORTFALL is clear. MARGINAL is within the margin: raise the rate. MORE INHIBITOR HAS TO BE ADDED: raise the rate or heat.',
'Inhibitor Injection Summary~Depression, wt %, rates.'],
example: { title: DEF, setup: ['Methanol, {{25|gasRate}}, {{400|liquidRate}} water, gas SG 0.78; after the choke {{885|pressureG}} at {{41|temperature}}.'],
result: ['After the choke: hydrates at {{65.6|temperature|1}}, HYDRATE RISK; 31.3 wt % methanol. At the recommended rate the card shows NO INHIBITOR SHORTFALL.'],
check: { kind: 'page', tol: 0.002, expectIds: { hy_thyd_1: 65.59, hy_status_1: 'NO INHIBITOR SHORTFALL' }, expectText: ['HYDRATE RISK — T_op below T_hyd'] } },
pitfalls: ['Sweet gas only; the engine of [[cheminj]].'],
refs: [{ std: 'Hammerschmidt equation', note: 'depression' }, { std: 'Towler and Mokhatab (2005)', note: 'hydrate temperature' }],
related: ['cheminj', 'wts', 'gaspvt'],
shots: [Sh('view', 'both', 'Hydrate segment cards', '', []),
Sh('sum', 'desktop', 'Summary table', RES, ['#wts_hydrate_summary .dtable~1'], T('#wts_hydrate_summary .dtable'))]
}),
cheminj: Gd('cheminj', '0e663284', 'cj_', {
keywords: ['MEG', 'pump', 'dosing', 'downhole injection', 'capillary'],
notDocumented: ['^cj_[a-z0-9]+_[2-6]$~lines 2 to 6 repeat line 1', '^cj_(fc|glyloss|sour|band_[ga]|minf|(act|wat|peak|ve|spmmax|actd|rod|dpq|o2)_1)$~advanced fields; each has an ⓘ note', 'cal_pd~see Air pressure during the test', '^cj_dh[a-z]+_1$~downhole point: the two steps'],
purpose: 'Plans hydrate inhibitor, H2S scavenger and treating-chemical injection per point, with pump settings and checks.',
what: ['The page checks the spread for hydrates and designs the inhibitor for the coldest point each line protects; other chemicals use ppm doses. Each line gets a rate, pump setting and pressure.'],
when: ['Hydrates, H2S or treating chemicals.', 'Setting injection pumps.'],
steps: [{ t: 'Select **Chemical Injection**' + TS, shot: 'view' }, 'Fill in **Well stream** ① and **Spread conditions**, with the [[glossary#sithp|SITHP]] and [[glossary#fwhp|FWHP]].',
'Check the hydrate margin and J-T factor in **Design basis**.', 'Choose the **Number of injection lines**; on each card choose the **Injection point**, **Chemical** and **Pump type**.',
{ t: 'Read the headline ②, then the **Spread hydrate check**.', shot: 'res' }, 'Read **Pump setting** and **Discharge pressure**; compare **Pump options**. Act on each ⚠ and ✗ line.',
'Downhole point: enter column height (TVD), line length and bore, valve setting, tubing pressures, temperature and shut-in fluid. The page gives the pump pressure, flowing and shut-in, and a free-fall check of the valve. With a field blank you get the simple surface figure: too high or too low.',
'**Take from the well schematic** fills height, length, bore and valve setting of an injection string or strapped line. It names a typed value before it replaces it; without a survey it asks if the well is vertical.',
'Calibrate in **Field calibration check**.', 'Select an ⓘ or a topic in **Background and standards** for cautions and standards.'],
inputs: ['Gas rate~qg~G~10', 'Gas gravity~sg~~0.65', 'H2S in gas~h2s~~0 ppm', 'CO2~co2~~0 mol %', 'N2~n2~~0 mol %', 'Oil / condensate rate~qo~Q~0', 'Oil / condensate gravity~api~~50 °API',
'Water rate~qw~Q~2', 'Water SG~sgw~~1.05', 'Water rate is~wbasis~~Free (formation) water at the wellhead', 'H2S dissolved in oil~h2so~~0 ppm', 'H2S dissolved in water~h2sw~~0 ppm',
'Shut-in tubing head pressure, SITHP~sithp~p~3500', 'Flowing wellhead pressure, FWHP~fwhp~p~3000', 'Flowing wellhead temperature~fwht~t~110', 'Ambient / cold-tree temperature~tamb~t~60',
'Pressure downstream of choke~pck~p~1000', 'Choke outlet temperature from~jt~~Real-gas isenthalpic × J-T factor', 'Choke outlet temperature, user~tck~t~~Used when chosen above.',
'Heater on the spread~htr~~Yes', 'Heater outlet temperature~thtr~t~90', 'Separator pressure~psep~p~1000', 'Separator temperature, blank = heater or choke outlet~tsep~t',
'Separator relief-valve set pressure~psvsep~p~1440', 'Flowhead / data-header pressure class~whclass~~{{5000|pressure}}', 'Chemical pumps in a classified (hazardous) area~haz~~Yes~Yes rules out uncertified electric pumps.',
'Pneumatic / air-pump drive gas~supgas~~Instrument air', 'Flare line downstream of the back-pressure valve, blank = 0~pbpv~p', 'Hydrate design margin~margin~D~10', 'J-T cooling design factor~fjt~~1.1',
'Hydrate temperature from~thsrc~~Gas-gravity correlation (Towler–Mokhatab)~Or a user value at a stated pressure, below.', 'User hydrate temperature~thuser~t', 'Pressure of the user hydrate temperature~thuserp~p',
'Depression method~method~~Larger of Hammerschmidt and Nielsen–Bucklin', 'Condensed water~cond~~Bukacek water content', 'H2S outlet target for scavenger lines~h2scus~~4 ppm',
'Pump pressure margin, percent~pmpct~~10', 'Pump pressure margin, absolute~pmabs~P~100~The pump rating adds the larger margin.', 'Discharge-circuit rating basis~ratebasis~~Maximum credible back-pressure',
'Test duration~days~~5 days', 'Drive-gas (air) pressure available~psup~p~100', 'Advanced design basis~adv_basis~~off~Shows six more fields; the defaults suit most tests. Each has an ⓘ note.',
'Number of injection lines~nlines~~1', 'Injection point~pt_1~~Flowhead / upstream of choke', 'Chemical~chem_1~~Methanol', 'Dose basis~basis_1~~wt % in the aqueous phase',
'Rich wt % override, blank = hydrate design~dose_1', 'Lean (as-injected) strength~lean_1~~100 %', 'Product SG~sgc_1~~0.796', 'Scavenger utilisation (0–1), blank = point default~eff_1',
'Pump type~pump_1~~Air-driven liquid pump~The fields below follow the pump type.', 'Plunger diameter~plg_1~~{{0.875|lengthSmall|3}}', 'Stroke length~stk_1~~{{1|lengthSmall}}', 'Heads~heads_1~~1 head', 'Rated capacity~qrated_1~h',
'Maximum discharge pressure~pmax_1~p', 'Free-flow rate at full air~q0_1~h~30', 'Pressure ratio, outlet : air~ratio_1~~100', 'Displacement per cycle~vcyc_1~k~1',
'Chemical tank usable volume~tank_1~b~275', 'Advanced settings~adv_1~~off~Shows ten more, such as peak factor; each has an ⓘ note.', 'Lowest MAWP in the discharge circuit, blank = pump rating~mawp_1~p~~Advanced: enter the weakest rating.', 'Line tested~cal_line~~Line 1', 'Measured volume drawn down~cal_ml~~~mL.', 'Measured time~cal_s~~~s.', 'Setting during the test~cal_set', 'Air pressure during the test~cal_air~p~~A blank discharge pressure = the flowing line pressure plus the allowance.', 'Pump chart for line~chart_line~~Line 1'],
outputs: ['Rate~Per line.', 'Pump setting~SPM, stroke or air pressure.', 'Supply~Drive gas, tank days.'],
verdicts: ['⚠~Line 1:~Line 1 has a warning: read its card and act on it.', '✗~Line 1:~Line 1 fails: change the pump, setting or point.', '⚠~Planning estimate~Confirm the doses and calibrate every pump before you rely on it.',
'✓~no risk~The node is clear of hydrates with the margin.', '⚠~within margin~The node is close to hydrates: raise the inhibitor rate or the heater outlet.', '✗~hydrate region~The node forms hydrates without inhibitor: inject upstream of it.',
'⚠~below 5 °F~The margin is small: use {{10|tempDelta}} unless the hydrate temperature is measured.', '✓~is protected by line~A line protects the node: keep that line running.', '✗~is not protected~The node is not covered: fix the line named or add one upstream.',
'⚠~Shut-in:~Trapped water needs this strength: inject before a shut-in.', '⚠~Start-up:~A cold start-up needs more: heat, stage the choke or start on a small choke.', '⚠~extrapolated below~Outside the water-content range: treat the rate as an estimate.',
'✓~feasible~The pump can deliver the rate at this pressure.', '✗~rate~The current pump cannot: choose a feasible option above it.', '✗~below turndown~The current pump cannot: choose a feasible option above it.',
'✓~Recommended point~The point suits this chemical.', '⚠~Air-driven pump: set~Set the air, then verify the rate with a drawdown cylinder.', '⚠~Electric pump in a classified~Use a pump certified for the zone, or an air-driven pump.',
'✗~SPM is above~The pump is too small: choose a larger plunger or pump.', '✗~Pump cannot reach~Choose a pump from the message.', '✗~of the pump maximum~No headroom: choose a larger pump or head.',
'⚠~coarse transfer pump~Not for metering: choose a metering pump.', '✗~too low to inject~Raise the drive gas or choose a higher-ratio pump.', '✗~Discharge circuit rated~Rate every part of the discharge circuit above the value shown.',
'✗~Relief valve band is empty~No relief setting fits: raise the circuit MAWP.', '⚠~Tank lasts~Plan the tote changes or a larger tank.', '⚠~Backflow:~Fit the block valve, two checks and a bleed at the tie-in.',
'⚠~Thermal relief~Relieve or lock open any blocked liquid-full section.', '⚠~Enter the measured volume~Enter the drawdown test values to check the line.', '⚠~Calibration reads~Reset to the setting shown and test again.',
'✓~Calibration within~The pump is calibrated.'],
verdictCases: [{ cj_margin: '3' }, { cj_pump_1: 'pneu_plunger' }, { cj_pump_1: 'elec_plunger' }, { cj_pump_1: 'air_diaph' }, { cj_pump_1: 'elec_solenoid' }, { cj_cal_ml: '100', cj_cal_s: '60' }],
example: { title: DEF, setup: ['Methanol at the flowhead by an air-driven liquid pump; {{10|gasRate}}, {{2|liquidRate}} water, SITHP {{3500|pressureG}}, {{1000|pressureG}} after the choke.'],
result: ['{{38.6|tempDelta|1}} depression; {{160|chemRate}} at air {{45.6|pressureG|1}}.'],
check: PG({ 'cheminj.total_gal_d': 159.95, 'cheminj.hydrate.dT': 38.566 }, { expectText: ['air 45.6 psig'] }) },
pitfalls: ['Calibrate each pump at line pressure.', 'Release 6.0 and older do not know the downhole fields: there the pressure and the pump rating read too low.'],
refs: [{ std: 'Hammerschmidt; Nielsen–Bucklin', note: 'hydrate depression' }, { std: 'Towler and Mokhatab (2005)', note: 'hydrate temperature' }, { std: 'API RP 500 / 505', note: 'classified areas' }],
related: ['hydrate', 'h2sroe', 'chem'],
shots: [Sh('view', 'both', 'Chemical Injection input cards', '', ['#cj_qg~1']), Sh('res', 'desktop', 'Headline verdict and the boxes below it', RES, [], { target: '#cj_res', callouts: [{ sel: '#cj_res .cj-v', n: 2, at: 'right' }] })]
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
pipelife: Gd('pipelife', 'e7695eb7', 'wts_pl_', {
keywords: ['erosion', 'sand'],
notDocumented: ['import~step 2', '^wts_pl_seg\\d_~segment table cells: the Pipe Segments row'],
purpose: 'Sand-erosion rate and remaining service life of each pipe segment from the wellhead to the flare.',
what: ['From each segment velocity: the erosion rate, the life to the minimum-spec wall and the MAWP. Hoses are not assessed.'],
when: ['A sandy clean-up.', 'After a wall survey.'],
steps: [{ t: 'Select **Pipe Service Life**' + TS, shot: 'view' }, 'Select **Use Well Test Simulator conditions** ① to import from [[wts]], or type the rates.',
'Enter the **Sand Production** ② and choose the **Erosion Model**.', 'In **Pipe Segments — Inputs** set each pipe and wall.',
{ t: 'Read **Limiting segment**, **Overall min RSL** and **Status** ③.', shot: 'res' }],
inputs: ['Sand Production~sand~S~50', 'Erosion Model~model~~DNV-RP-O501 pipe bend (default)', 'Sand Particle Size~dp~~250 µm', 'Bend Radius R/D~rd~~1.5',
'Geometry Factor GF~gf~~1', 'Legacy Fit Constant "c"~c~~300', 'Gas Rate~qg~G~10', 'Oil / Condensate Rate~qo~Q~1000', 'Water Rate~qw~Q~200',
'Gas SG~sg~s~0.65', 'Oil / Condensate SG~osg~s~0.80', 'Separator Bypass~bypass~~No',
'Pipe Segments~~~~Per segment: Material, NPS, Schedule, Length, Flowing P and T, Measured, Min-spec and Failure WT, Design P and T. A new NPS or schedule fills the min-spec WT at 87.5 % of nominal.'],
outputs: ['Remaining life~To the minimum-spec wall.', 'Segment status~OK; MITIGATE under 90 days; INSPECT NOW under 30 days, at a wall limit, or with the MAWP below the design pressure entered; CHECK DESIGN P: below the default one. HOSE: not assessed.',
'Status~ATTENTION when a segment shows INSPECT NOW: inspect it, cut the rate or sand, or re-rate the pipe. CHECK DESIGN P: enter the design pressure.'],
verdicts: ['✓~Imported rates~Check the imported rates before you use them.', '⚠~Schedule 180~Loaded as XXS: check the schedule.', '⚠~saved material~Check the material of that segment.'],
example: { title: DEF, setup: ['{{10|gasRate}}, {{1000|liquidRate}} oil, {{50|sandLoading}}, DNV bend model, the six default segments.'],
result: ['Choke → Heater: 9.7 days, INSPECT NOW; Status ATTENTION.'],
check: PG({ 'pipelife.overall_min_life_days': 9.671 }, { expectIds: { wts_pl_status: 'ATTENTION' } }) },
tips: ['Velocity counts most.'],
refs: [{ std: 'DNV-RP-O501; Salama (2000)', note: 'sand erosion' }, { std: 'ASME B31.3', note: 'MAWP' }],
related: ['flowline', 'pipesz', 'wts'],
shots: [Sh('view', 'both', 'Operating Conditions and segments', '', ['#wts_pl_import~1', '#wts_pl_sand~2']), Sh('res', 'desktop', 'Summary figures', RES, ['#wts_pl_status~3'], T('#wts_pl_res > div:nth-child(2)'))]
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
})
} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
