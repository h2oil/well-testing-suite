// Help content: Separation & Process (docs/HELP-GUIDE-PLAN.md §4, WP-C7).
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'process', routes: ['seprate', 'sephand', 'heater'], build: function () {
function I(l, id, d, t) { var o = { label: l, id: id }, m; if (d) { o.def = d; m = /\{\{[^|]+\|(\w+)/.exec(d); if (m) o.cat = m[1]; } if (t) o.text = t; return o; }
function O(l, t) { return { label: l, text: t }; }
function V(n, cs) { return [{ id: 'view', view: 'both', alt: n + ' page with the default inputs', caption: 'The page as it opens', callouts: cs.map(function (s, i) { return { sel: s, n: i + 1 }; }) }]; }
function S(r, src, kw) { return { route: r, reviewed: 'v3.3.2', reviewedSrc: src, units: 'dual', keywords: kw }; }
function A(a, b) { var o = {}, k; for (k in a) o[k] = a[k]; for (k in b) o[k] = b[k]; return o; }
function P(fn, set, x) { return A({ kind: 'page', calc: fn, set: set || {} }, x); }
function F(t) { return { t: 'Select **' + t + '** in **Separation & Process**.', shot: 'view' }; }
function H(t) { return { t: 'Select **Separators** in **Separation & Process**, then **' + t + '**.', shot: 'view' }; }
function C(set) { return { set: set, calc: 'calcSepHandling' }; }
var NU = 'Not used in the calculation.', CALC = 'Select **Calculate**. Read ', DC = 'Degrees Celsius.', DEF = 'The default inputs';
var J12 = { std: 'API Spec 12J', note: 'oil and gas separators' };
var g = {};

g.seprate = A(S('seprate', '3164a67f', ['Souders-Brown', 'gas capacity']), {
purpose: 'Rates a separator: Souders-Brown gas capacity and liquid retention against a target, with one PASS or FAIL.',
what: ['One engine with [[sephand]]: K by orientation, foaming and mist pad; gas above the liquid (horizontal) or the full bore (vertical); water from the [[glossary#bsw|BS&W]]; target 3, 5 or 10 minutes by foaming. Z: [[gaspvt]], or typed.'],
when: ['Before a test, at the expected gas and oil rates.', 'When the rates rise or the fluid foams.'],
steps: [H('Separator Rating'), 'Enter **Separator Details** ① and **Fluid Data**.', 'Set the **Foaming Tendency**: it sets K and the target.', CALC + 'PASS or FAIL, then any red row.'],
inputs: [I('Orientation', 'sr_orient'), I('Separator ID', 'sr_id', '{{36|lengthSmall}}'), I('Seam-to-Seam Length', 'sr_len', '{{10|length}}'), I('Normal Liquid Level', 'sr_nll', '50 %', '% of the ID height.'), I('Mist Eliminator', 'sr_mist'),
I('Operating Pressure', 'sr_p', '{{500|pressureG}}'), I('Temperature', 'sr_t', '{{100|temperature}}'), I('Oil Rate', 'sr_qo', '{{3000|liquidRate}}'),
I('Gas Rate', 'sr_qg', '{{5|gasRate}}'), I('Oil API Gravity', 'sr_api'), I('Gas SG', 'sr_gsg'), I('Z-factor', 'sr_z'), I('BS&W', 'sr_bsw'), I('Foaming Tendency', 'sr_foam')],
outputs: [O('Actual Gas Velocity', 'EXCEEDS LIMIT: larger ID or less gas.'), O('Retention Time', 'Short: a longer vessel or less liquid.')],
example: { title: 'Defaults, then a longer vessel', setup: ['{{36|lengthSmall}} × {{10|length}}, {{500|pressureG}}, {{3000|liquidRate}}, {{5|gasRate}}; then {{15|length}}.'],
result: ['Gas OK, but retention short of 3 minutes: FAIL.', 'At {{15|length}}: 3.11 minutes, PASS.'],
check: P('calcSepRate', { sr_len: '15' }, { expectText: ['Separator Rating — PASS', '3.11 min'] }) },
tips: ['Low pressure tends to fail the gas check; high liquid rates fail retention.'], pitfalls: ['For the outlets, use [[sephand]].', 'A low pressure at a high site: set the [[start#units|site atmospheric pressure]]; the gas moves faster than at sea level.'],
refs: [J12], related: ['sep', 'sephand', 'gascalc'],
shots: V('Separator Rating', ['#sr_orient']) });

g.sephand = A(S('sephand', '9b527e61', ['outlet velocity', 'Cv', 'slug', 'PCV']), {
purpose: 'Screens a separator and its outlets: gas capacity, retention, slug volume, outlet velocities and valve Cv.',
what: ['K is ×1.5 with a mesh pad; retention is split between oil and water by the [[glossary#bsw|BS&W]]. Each outlet valve, line and bore is checked against your limit and the API RP 14E erosional velocity.',
'Temperature is in degrees Celsius and the limits in m/s on both unit settings.'],
when: ['Before rig-up: check the vessel, valve and line sizes.', 'After a FAIL on [[seprate]].'],
steps: [H('Separator Handling'), 'Fill **Configuration** ①, **Operating Conditions** and **Fluids**.', 'Enter the outlet sizes; 0 = no orifice fitting or turbine.',
'Check **Velocity & Cv Limits**, then select **Calculate**.', { t: 'Read the verdict ② and each ✗ and ⚠ line; apply the Recommendation lines.', shot: 'res' }],
inputs: [I('Service', 'sh_service'), I('Orientation', 'sh_orient'), I('Internals Type', 'sh_internals', 0, NU), I('Mist Eliminator', 'sh_mist'),
I('Separator ID', 'sh_id', '{{42|lengthSmall}}'), I('Seam-to-Seam Length', 'sh_len', '{{12.5|length}}'), I('Normal Liquid Level', 'sh_nll'), I('High-High Level', 'sh_hhll'),
I('Oil Section', 'sh_oilfrac'), I('Operating Pressure', 'sh_p', '{{500|pressureG}}'), I('Downstream Pressure', 'sh_pd', '{{100|pressureG}}', 'After the PCV.'),
I('Temperature', 'sh_t', '40', DC), I('Z-factor', 'sh_zmode'), I('Z', 'sh_zman', 0, 'Manual override only.'), I('Liquid Rate Basis', 'sh_qbasis'),
I('Liquid Rate', 'sh_qo', '{{3000|liquidRate}}'), I('Gas Rate', 'sh_qg', '{{5|gasRate}}'), I('Gas SG', 'sh_gsg'), I('Oil API', 'sh_api'), I('BS&W', 'sh_bsw'),
I('Foaming Tendency', 'sh_foam'), I('Emulsion Tendency', 'sh_emul'), I('PCV size', 'sh_gpcv', '{{2|lengthSmall}}'), I('Line size', 'sh_gline', '{{3|lengthSmall}}'),
I('Gas line/PCV limit', 'sh_vlimg', '20 m/s'), I('Liquid line/LCV limit', 'sh_vliml', '3 m/s'), I('Turbine bore warn', 'sh_vlimt', '6 m/s'), I('Orifice fitting limit', 'sh_vlimd', '20 m/s'),
I('LCV ΔP design', 'sh_dplcv', '{{25|pressure}}'), I('Target valve travel', 'sh_travel')],
notDocumented: [{ pattern: '^sh_[gow](qty|pcv|lcv|line|turb|dan)$', why: 'other outlet sizes, alike' }],
outputs: [O('Verdict', 'PASS, PASS WITH WARNINGS or FAIL.'), O('Outlet Velocity Checks', 'Each outlet against both limits.'), O('Required Cv', 'Pick a valve with at least this Cv.'), O('Sensitivity', 'At ±20 % rates.')],
verdicts: [{ mark: '✗', match: 'exceeds Souders-Brown', text: 'Gas too fast: larger ID, mesh pad or less gas.' }, { mark: '✗', match: 'retention', text: 'Retention short: longer vessel or less liquid.' },
{ mark: '✗', match: ' > limit ', text: 'Outlet too fast: upsize it or add a line.' }, { mark: '⚠', match: 'erosional', text: 'Above erosional: upsize the line or split the flow.' },
{ mark: '⚠', match: 'turbine warn', text: 'Use a larger meter bore.' }, { mark: '⚠', match: '4-phase service', text: 'Screened as 3-phase: check solids separately.' }, { mark: '⚠', match: 'slug capacity is zero', text: 'Raise the HHLL above the NLL.' }],
verdictCases: [C({}), C({ sh_qg: '60' }), C({ sh_qg: '5', sh_qo: '6000', sh_bsw: '60', sh_service: '4', sh_hhll: '50', sh_vlimt: '2' }), C({ sh_service: '2' }), C({ sh_vlimg: '60', sh_gpcv: '4' })],
example: { title: 'Fixing the defaults', setup: ['{{500|pressureG}} to {{100|pressureG}}, {{3000|liquidRate}}, {{5|gasRate}}; then PCV and Line size {{6|lengthSmall}}, length {{17|length}}.'],
result: ['Defaults: FAIL: oil retention, gas PCV and line.', 'Then: PASS.'],
check: P('calcSepHandling', { sh_service: '3', sh_qo: '3000', sh_bsw: '20', sh_hhll: '80', sh_vlimt: '6', sh_vlimg: '20', sh_gpcv: '6', sh_gline: '6', sh_len: '17' }, { expectText: ['Verdict — PASS'], absentText: ['PASS WITH WARNINGS'] }) },
tips: ['A PASS that fails at +20 % has little margin.'], pitfalls: ['A screening check: confirm the design with the supplier.', 'Vessel and downstream side follow the [[start#units|site atmospheric pressure]].'],
refs: [J12, { std: 'API RP 14E', note: 'erosional velocity' }], related: ['seprate', 'sep', 'turbmeter'],
shots: V('Separator Handling', ['#sh_service']).concat([{ id: 'res', view: 'desktop', target: '#sh_res > .rbox:first-child', setup: [{ click: '#pgBody .btn-primary' }],
alt: 'Verdict box for the default inputs', caption: 'The verdict', callouts: [{ sel: '#sh_res .rbox-title', n: 2 }] }]) });

g.heater = A(S('heater', 'aed0a3e0', ['line heater', 'water bath', 'diesel']), {
purpose: 'Estimates the heat duty, fired duty and diesel use of a water bath (indirect) heater.',
what: ['Fired duty is the duty divided by the efficiency; diesel is 138,000 Btu per US gallon.'],
when: ['Before a test: size the heater.', 'To estimate the diesel for the test.'],
steps: [F('Indirect Heater'), 'Enter the **Liquid Rate** ①, oil plus water, and its **Water Cut**.', 'Enter the **Inlet Temperature** and **Outlet Temperature** ②.', CALC + 'the fired duty, diesel and category.'],
inputs: [I('Liquid Rate', 'ih_q', '{{5000|liquidRate}}'), I('API Gravity', 'ih_api'), I('Inlet Temperature', 'ih_ti', '20', DC), I('Outlet Temperature', 'ih_to', '65', DC),
I('Water Cut', 'ih_wc'), I('Heater Efficiency', 'ih_eff'), I('Burners', 'ih_burn', 0, 'Dual adds a Per Burner row (half each).'),
I('Gas Rate', 'ih_qg'), I('Gas SG', 'ih_gsg'), I('Coil Pressure', 'ih_p'), I('Downstream Pressure', 'ih_pdn', 0, 'Blank: no J-T target.')],
outputs: [O('Fired Duty', 'Duty divided by the efficiency.'), O('Diesel Consumption', 'Per hour.'), O('Category', 'By fired duty.')],
example: { title: DEF, setup: ['{{5000|liquidRate}}, 30 % water, 20 to 65 degrees Celsius.'], result: ['Fired 4.376 MMBtu/hr, diesel 31.71 gal/hr: Large.'],
check: P('calcHeater', 0, { expectText: ['4.376 MMBtu/hr', '31.71 gal/hr', 'Large'] }) },
pitfalls: ['The temperatures stay in degrees Celsius with Field units chosen.'],
refs: [{ std: 'API Spec 12K', note: 'indirect heaters' }], related: ['hydrate', 'lineheat', 'fluid'],
shots: V('Indirect Heater', ['#ih_q', '#ih_ti']) });

return { guides: g };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
