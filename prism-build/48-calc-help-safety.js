// prism-build/48-calc-help-safety.js — Help content: Test System Safety (docs/HELP-GUIDE-PLAN.md §4, WP-C6).
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'safety', routes: ['wellkill', 'complfluids'], build: function () {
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
