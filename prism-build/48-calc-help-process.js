// Help content: Separation & Process (docs/HELP-GUIDE-PLAN.md §4, WP-C7).
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'process', routes: ['vessel', 'tank', 'pumpsz', 'arc', 'aircomp'], build: function () {
function I(l, id, d, t) { var o = { label: l, id: id }, m; if (d) { o.def = d; m = /\{\{[^|]+\|(\w+)/.exec(d); if (m) o.cat = m[1]; } if (t) o.text = t; return o; }
function O(l, t) { return { label: l, text: t }; }
function V(n, cs) { return [{ id: 'view', view: 'both', alt: n + ' page with the default inputs', caption: 'The page as it opens', callouts: cs.map(function (s, i) { return { sel: s, n: i + 1 }; }) }]; }
function S(r, src, kw) { return { route: r, reviewed: 'v3.3.2', reviewedSrc: src, units: 'dual', keywords: kw }; }
function A(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
function P(fn, set, x) { return A({ kind: 'page', calc: fn, set: set || {} }, x); }
function F(t) { return { t: 'Select **' + t + '** in **Separation & Process**.', shot: 'view' }; }
var NU = 'Not used in the calculation.', CALC = 'Select **Calculate**. Read ', DEF = 'The default inputs';
var P610 = { std: 'API 610 / ISO 13709', note: 'centrifugal pumps, minimum flow' };
var g = {};

g.vessel = A(S('vessel', '81e94b34', ['wall thickness', 'shell', 'head']), {
purpose: 'Finds the minimum wall thickness of a cylindrical shell and of a 2:1 elliptical head under internal pressure.',
what: ['Shell t = P·R / (S·E − 0.6·P); head t = P·D / (2·S·E − 0.2·P); both corroded, plus the allowance. The shell also checks its thin-wall limits.'],
when: ['Checking a vessel or spool for a design pressure.', 'Comparing a measured wall with the minimum.'],
steps: [F('Vessel & Pipe'), 'In **Cylindrical Shell — ASME** enter the **Design Pressure** ① and the other fields.', 'Select **Calculate Shell** ②. Read the walls and the validity line.',
'For a head, fill **2:1 Elliptical Head — ASME** and select **Calculate Head**.'],
inputs: [I('Design Pressure', 'vs_p', '{{1440|pressureG}}'), I('Inside Radius', 'vs_r', '{{24|lengthSmall}}'), I('Allowable Stress', 'vs_s', '{{17500|pressure}}', 'From the code table.'),
I('Joint Efficiency', 'vs_e', 0, '0 to 1.'), I('Corrosion Allowance', 'vs_ca', '{{0.125|lengthSmall}}'), I('Design Pressure', 'vh_p', 0, 'Head card.'), I('Inside Diameter', 'vh_d', '{{42|lengthSmall}}'),
I('Allowable Stress', 'vh_s'), I('Joint Efficiency', 'vh_e'), I('Corrosion Allowance', 'vh_ca')],
outputs: [O('Min Wall (with CA)', 'The minimum to accept.')],
verdicts: [{ mark: '✓', match: 'Within limits', text: 'The thin-wall formula applies.' }, { mark: '✗', match: 'Outside thin-wall limits', text: 'Use the thick-wall rules.' }],
verdictCases: [{ set: {}, calc: 'calcVesselShell' }, { set: { vs_s: '3000' }, calc: 'calcVesselShell' }],
example: { title: 'The default shell', setup: ['{{1440|pressure}}, {{24|lengthSmall}} radius, {{17500|pressure}}, allowance {{0.125|lengthSmall}}.'], result: ['✓ {{2.2132|lengthSmall|4}} with the allowance.'],
check: P('calcVesselShell', { vs_s: '17500' }, { expectText: ['2.2132 in', '✓ Within limits'] }) },
tips: ['The allowance is added to the radius too.'], pitfalls: ['Use the code stress, not the yield.'],
refs: [{ std: 'ASME BPVC Section VIII Division 1', note: 'UG-27, UG-32' }], related: ['pipelife', 'pipesz', 'prv'],
shots: V('Vessel and Pipe', ['#vs_p', '#pgBody .btn-primary']) });

g.tank = A(S('tank', '7ead2018', ['strapping', 'gauge tank', 'dip']), {
purpose: 'Tank volumes, fill % and strapping factors, a rate from two tank readings, and the deck loading of a full tank.',
what: ['Five cards, each with its own Calculate. A horizontal tank\'s strapping factor is given at your level and as an average.'],
when: ['Gauging a gauge or surge tank in a test.', 'Checking a meter against the tank.'],
steps: [F('Tank Calculator'), 'Fill the card for the shape ①, for example **Rectangular Tank**, and select **Calculate**.',
'For a rate, fill **Tank Rate Estimation** and select **Calculate Rate**.', 'For the deck, fill **Tank Weight & Deck Loading**.'],
inputs: [I('Height', 'tr_h'), I('Length', 'tr_l'), I('Width', 'tr_w'), I('Fluid Level', 'tr_fl'), I('Diameter', 'tv_d'), I('Height', 'tv_h'), I('Fluid Level', 'tv_fl'),
I('Diameter', 'tc_d'), I('Length', 'tc_l'), I('Fluid Level', 'tc_fl'), I('Initial Volume', 'tk_v1'), I('Final Volume', 'tk_v2'), I('Start Time', 'tk_t1', 0, 'Hours.'), I('End Time', 'tk_t2'),
I('Fluid Weight', 'tw_ppg', '{{8.34|densityLiquid}}'), I('Fluid Volume', 'tw_gal'), I('Tare Weight', 'tw_tare'), I('Tank Footprint', 'tw_area')],
outputs: [O('Strapping Factor', 'Volume per unit of level.'), O('Rate', 'Per hour and per day.'), O('Deck Loading', 'Weight per unit area.')],
example: { title: 'A one-hour tank rate', setup: ['{{0|volume}} at {{0|time}}, {{5.2|volume}} at {{1|time}}.'], result: ['{{124.8|liquidRate|1}}.'],
check: P('calcTankRate', 0, { expectText: ['124.8 BPD'] }) },
tips: ['Leave at least 30 minutes between readings.'], refs: [{ std: 'API MPMS Ch. 2', note: 'tank calibration' }], related: ['sep', 'sepqc', 'proving'],
shots: V('Tank Calculator', ['#tr_h']) });

g.pumpsz = A(S('pumpsz', 'c1d0e8cd', ['transfer pump', 'NPSH']), {
purpose: 'Sizes a transfer pump: total dynamic head, power, NPSH available and pump type for a liquid line.',
what: ['Head is the pressure rise, lift and friction (+30 % fittings), +6 %. NPSHa compares the suction and vapour pressures.', 'Heads and lengths are in metres on both unit settings.'],
when: ['Choosing a transfer pump.', 'Checking that a pump will not cavitate.'],
steps: [F('Pump Sizing'), 'Fill **Process Conditions** ① and **System**.', 'Enter the **Pump Efficiency** and **Vapour Pressure**.', CALC + 'the head, power, NPSHa and pump type.'],
inputs: [I('Flow Rate', 'ps_q', '{{5000|liquidRate}}'), I('Liquid Type', 'ps_liq'), I('API Gravity', 'ps_api', 0, 'Crude oil only.'), I('Viscosity', 'ps_mu', '{{5|viscosity}}'),
I('Temperature', 'ps_t', 0, NU), I('Suction Pressure', 'ps_ps', '{{50|pressureG}}'), I('Discharge Pressure', 'ps_pd', '{{300|pressureG}}'),
I('Static Head - Suction', 'ps_hs'), I('Static Head - Discharge', 'ps_hd'), I('Suction Pipe Length', 'ps_ls'), I('Discharge Pipe Length', 'ps_ld'), I('Pipe Size', 'ps_pipe'),
I('Pump Efficiency', 'ps_eff'), I('Vapour Pressure', 'ps_vp', '{{2|pressureA}}', 'Absolute.')],
outputs: [O('Total Dynamic Head', 'In metres.'), O('NPSHa', 'Suction head available.'), O('Pump Type', 'By viscosity.')],
example: { title: DEF, setup: ['{{5000|liquidRate}}, {{50|pressureG}} to {{300|pressureG}}.'], result: ['238.3 m, 28.09 kW, NPSHa 52.27 m: Centrifugal.'],
check: P('calcPumpSz', 0, { expectText: ['238.3 m', '28.09 kW', '52.27 m', 'Centrifugal'] }) },
pitfalls: ['Live crude is near its bubble point.'], refs: [P610], related: ['arc', 'tank', 'elec'],
shots: V('Pump Sizing', ['#ps_q']) });

g.arc = A(S('arc', 'eb6b7d34', ['recirculation', 'minimum flow']), {
purpose: 'Sizes an automatic recirculation (ARC) valve that keeps a centrifugal pump above its minimum flow.',
what: ['Discharge at the minimum flow is taken 60 % of the way from normal to shut-off. The bypass ΔP sets the severity; the flow sets the size.'],
when: ['A centrifugal pump can run throttled.', 'Choosing a bypass valve.'],
steps: [F('ARC Valve Sizing'), 'Enter the **Normal Process Flow** ① and **Min Process Flow**.', 'Enter the pump curve pressures ② and the **Bypass Return Pressure**.', CALC + 'the ΔP, severity and valve.'],
inputs: [I('Normal Process Flow', 'av_qn', '{{5000|liquidRate}}'), I('Min Process Flow', 'av_qmin', '{{500|liquidRate}}'), I('API Gravity', 'av_api'),
I('Pump Discharge @ Shutoff', 'av_pso', '{{500|pressureG}}'), I('Pump Discharge @ Normal', 'av_pdn', '{{350|pressureG}}'), I('Bypass Return Pressure', 'av_ret', '{{50|pressureG}}')],
outputs: [O('Protection Severity', 'Normal to {{80|pressure}}, Medium to {{150|pressure}}, then High: use a multi-stage bypass.')],
example: { title: DEF, setup: ['{{500|liquidRate}} minimum, return {{50|pressureG}}.'], result: ['ΔP {{390|pressure}}: High, valve “1.5"”.'],
check: P('calcARC', 0, { expectText: ['390 psi', 'High', '1.5"'] }) },
pitfalls: ['Take the minimum flow from the pump data sheet.'], refs: [P610], related: ['pumpsz', 'tank'],
shots: V('ARC Valve Sizing', ['#av_qn', '#av_pso']) });

g.aircomp = A(S('aircomp', 'a7200309', ['instrument air', 'receiver']), {
purpose: 'Picks an air compressor capacity and type, and a receiver volume, for instrument or utility air.',
what: ['Capacity is the demand + 10 %; the receiver 5 US gallons per SCFM. Rotary screw above {{30|airFlow}}, or continuous instrument air above {{15|airFlow}}.'],
when: ['Planning air for controllers and ESD pilots.', 'Checking a rental compressor.'],
steps: [F('Air Compressor'), 'Enter the total **Air Flow** ① and the **Required Pressure**.', 'Choose the **Duty Pattern** ② and the other options.', CALC + 'the capacity, receiver and type.'],
inputs: [I('Air Flow', 'ac_q', '{{150|airFlow}}'), I('Required Pressure', 'ac_p', 0, NU), I('Duty Pattern', 'ac_duty'), I('Application', 'ac_app'), I('Oil-Free Required?', 'ac_of')],
outputs: [O('Selected Capacity', 'Demand + 10 %.'), O('Compressor Type', 'Rotary Screw or Reciprocating.')],
example: { title: DEF, setup: ['{{150|airFlow}} instrument air.'], result: ['{{165|airFlow}}, 825 gal, Rotary Screw.'], check: P('calcAirComp', 0, { expectText: ['165 SCFM', '825 gal'] }) },
tips: ['Instrument air must be dry.'], refs: [{ std: 'ISO 8573-1', note: 'air purity' }], related: ['esdhi', 'gensz'],
shots: V('Air Compressor', ['#ac_q', '#ac_duty']) });

return { guides: g };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
