// prism-build/48-calc-help-safety.js — Help content: Test System Safety (docs/HELP-GUIDE-PLAN.md §4, WP-C6).
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'safety', routes: ['hydrate', 'cheminj', 'pipelife', 'wellkill', 'complfluids'], build: function () {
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
