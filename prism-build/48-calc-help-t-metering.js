// Help topics (docs/UI-PLAN.md 6.1): the choke pages of daily work. Rows: topicOf() in 49-calc-help.js.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-metering', routes: ['choke', 'chokeflow', 'chokecnv'], build: function () {
var BTN = '#pgBody .btn-primary';
function C(l) { return l.map(function (s, i) { return { sel: s, n: i + 1 }; }); }
function view(alt, l, x) { return Object.assign({ id: 'view', view: 'both', alt: alt, caption: 'The page as it opens', callouts: C(l) }, x); }
function res(t, sel, alt, n, x) { return Object.assign({ id: 'res', view: 'desktop', target: t, alt: alt, caption: 'Results for the values the page opens with', setup: [{ click: BTN }, { waitFor: sel }] }, n ? { callouts: [n] } : {}, x); }
var V = 'v6.3', ATM = 'Air pressure at the site. It turns gauge into absolute pressure: it matters at low line pressure and at altitude.';
return { guides: {

chokeflow: { route: 'chokeflow', reviewed: V, reviewedSrc: '23ae0dfc', units: 'dual', keywords: ['bean', 'gas rate', 'Gilbert', 'Ros', 'choke coefficient'],
purpose: 'What a fixed choke passes: dry gas from the pressures on both sides, oil by two published [[glossary#bean|bean]] formulas.',
topics: [{ id: 'page', title: 'Rate through a choke',
quick: ['For gas type **Choke Size**, **Wellhead Pressure**, **Downstream Pressure**, temperature and gravity.', 'Press **Calculate Gas Rate**. Read the rate and whether the flow is critical.',
'For oil type **Upstream Pressure**, **Choke Size** and [[glossary#gor|GOR]] in the lower card.', 'Press **Calculate Oil Rate** and compare the two formulas.', 'Use the result to check a meter or to pick a bean, not as the reported rate.'],
inputs: ['Choke Size~cf_cs~n~32~Gas: bore in 64ths of an inch, 2 to 128. The rate goes with its square: from 32 to 34 it rises 13 %.',
'Wellhead Pressure~cf_whp~p~3000~Flowing pressure upstream of the choke. In critical flow the rate goes in step with it.', 'Downstream Pressure~cf_p2~p~100~Behind the choke. It counts only when the flow is sub-critical.',
'Wellhead Temp~cf_wht~t~120~Flowing temperature upstream of the choke.', 'Gas Gravity~cf_sg~s~0.7~Air = 1.', 'Choke Cd~cf_cd~x~0.85~Discharge coefficient of the bean. The rate goes in step with it. Tune it against a separator rate, then keep it.',
'Local Atmospheric Pressure~cf_patm~A~14.696~' + ATM, 'Upstream Pressure~cf_op~p~1500~Oil: flowing wellhead pressure.', 'Choke Size~cf_ocs~n~32~Oil: bore in 64ths of an inch.',
'GOR~cf_gor~g~500~The formulas want gas over all liquid. With water in the stream type the GOR × (1 − water cut).'],
outputs: ['Gas Rate~At the standard conditions named under the result.', 'Flow Regime, Pressure Ratio~Critical: a change behind the choke does not reach the well. Sub-critical: it does.', 'Coefficient Table Cross-Check~The old table method. It knows no Z and no downstream pressure: it only shows that nothing was mistyped.',
'Gilbert Equation, Ros Equation~All liquid, oil and water together. The two often differ by 10 % or more.'],
verdicts: ['⚠~Sub-critical flow~The pressure behind the choke counts now. Check that you typed the real one, and do not use the table rate.', '⚠~Above 40/64~Take the rate on top; the table is not made for large beans.', '⚠~The coefficient table differs~Take the rate on top: the table leaves Z out.', '⚠~Z: ~Pressure or temperature is outside the range of Z. Take the rate as approximate.'],
method: ['Gas: the nozzle equation of [[chokeperf]] with Cd, and Z and k from Gas PVT.', 'Oil: Gilbert (1954) and Ros (1960). Rate = pressure × bean to a power ÷ gas-liquid ratio to a power.'],
limits: ['The oil formulas hold in critical flow only: downstream pressure at most about 0.6 of the upstream one.', 'Dry gas. Liquid in the gas makes the real rate lower.'],
example: { title: 'Gas through a 32/64 bean', set: { cf_cs: 32, cf_whp: 3000, cf_p2: 100, cf_wht: 120, cf_sg: 0.7, cf_cd: 0.85, cf_patm: 14.696 }, calc: 'calcChokeGas',
setup: ['{{3000|pressureG}} to {{100|pressureG}}, {{120|temperature}}, gravity 0.7, Cd 0.85.'], result: ['{{16044.5|gasRateSmall|1}}, critical. The table reads 5.1 % more.'],
check: { kind: 'page', calc: 'calcChokeGas', set: { cf_cs: '32', cf_p2: '100' }, expectText: ['Gas Rate16,044.5 MSCF/D'] } },
problems: ['The meter shows less than the choke page~A worn or partly plugged bean, liquid in the gas, or a wrong Cd. Tune the Cd on one good separator reading.', 'Which bean do I need?~Go up or down in size until the rate fits, or use [[wellperf]] for the well with its choke.'] }],
verdictCases: [{ set: { cf_p2: '2000' }, calc: 'calcChokeGas' }, { set: { cf_cs: '48' }, calc: 'calcChokeGas' }, { set: { cf_cs: '4' }, calc: 'calcChokeGas' }],
refs: [{ std: 'Gilbert (1954), Ros (1960)', note: 'bean formulas' }], related: ['chokeperf', 'choke', 'chokecnv'],
shots: [view('Choke Flow Rates page', ['#cf_cs', '#pgBody button[onclick^="calcChokeGas"]'], { setup: [{ scroll: '#cf_cs' }] })] },

choke: { route: 'choke', reviewed: V, reviewedSrc: 'abf30bd2', units: 'dual', keywords: ['two chokes', 'heater choke', 'intermediate pressure', 'equivalent bean'],
boldExempt: ['Controlling Choke'],
purpose: 'Two chokes in line: the pressure between them, which one controls the well, and the rate they pass.',
topics: [{ id: 'page', title: 'Dual choke',
quick: ['Type **Upstream Pressure** and **Downstream Pressure** of the pair, and the temperature.', 'Choose the **Fluid Type**. For oil wells choose Multiphase and type [[glossary#gor|GOR]] and **Water Cut**.',
'Type **Choke 1 Size** (first in the flow) and **Choke 2 Size** in 64ths of an inch.', 'Press **Calculate**.', 'Read the pressure between the chokes and the **Controlling Choke**. It has the larger effect on the rate; the other one has a smaller one.'],
inputs: ['Upstream Pressure~c_P1~p~1500~Before the first choke.', 'Downstream Pressure~c_P3~p~500~Behind the second choke. It must be below the first.', 'Local Atmospheric Pressure~c_patm~A~14.696~' + ATM,
'Fluid Type~c_ft~~Gas Only~Gas Only for dry gas. Multiphase for oil with its gas and water: another formula is used.', 'Flowing Temp~c_T~t~150~Upstream of the first choke. Used for gas.',
'Choke 1 Size~c_s1~n~32~Bore of the first choke in 64ths of an inch.', 'Choke 1 Cd~c_cd1~x~0.85~Discharge coefficient, up to 1. Counts for gas only.', 'Choke 2 Size~c_s2~n~24~Bore of the second choke. The smaller one takes most of the pressure drop.', 'Choke 2 Cd~c_cd2~x~0.85~As above. Gas only.',
'Gas Specific Gravity~c_SG~s~0.65~Air = 1. Used for gas.', 'Oil Gravity~c_API~a~35~For the record only: no result depends on it.', 'GOR~c_GOR~g~800~Multiphase only. The page takes the water off to get gas over liquid.', 'Water Cut~c_WC~%~10~Multiphase only, 0 to 99 %.'],
outputs: ['Intermediate Pressure (P2)~Between the chokes. Compare it with the rating of the pipe and the equipment there.', 'Equivalent Choke Size~The one [[glossary#bean|bean]] that would do what the two do together.', 'Choke 1 Critical?, Choke 2 Critical?~YES: what happens behind that choke does not reach the well.',
'Controlling Choke~The one with the larger effect on the rate. A change on the other one moves P2, and through it the rate, but less.', 'Gas Rate~Through both, at the standard conditions named under the result.', 'Liquid Rate, Oil Rate (Gilbert)~Multiphase: all liquid, and the oil in it.'],
verdicts: ['⚠~Z upstream of~Pressure or temperature is outside the range of Z. Take P2 and the rate as approximate.'],
method: ['Gas: the nozzle equation on both chokes; P2 is moved until both pass the same rate. Z comes from Gas PVT.', 'Multiphase: Gilbert on both chokes in the same way. Above a pressure ratio of 0.588 an extension is used that is provisional: not checked against a published example.'],
limits: ['The multiphase rate is an estimate for the choice of a bean, not a measurement.', 'No pressure loss in the pipe between the chokes.'],
example: { title: 'Gas, 32/64 then 24/64', set: { c_P1: 1500, c_P3: 500, c_patm: 14.696, c_ft: 'gas', c_T: 150, c_s1: 32, c_cd1: 0.85, c_s2: 24, c_cd2: 0.85, c_SG: 0.65 }, calc: 'calcChoke',
setup: ['{{1500|pressureG}} to {{500|pressureG}}, {{150|temperature}}, gravity 0.65.'], result: ['P2 {{1400.8|pressureG|1}}. The 24/64 choke takes 90 % of the drop, is critical and controls the well.', 'Equivalent bean 22.4/64, {{4155.3|gasRateSmall|1}}.'],
check: { kind: 'page', calc: 'calcChoke', set: { c_P1: '1500', c_P3: '500' }, expectText: ['Intermediate Pressure (P2)1,400.8 psig', 'Equivalent Choke Size22.4/64', 'Gas Rate4,155.3 MSCF/D'] } },
problems: ['I changed the other choke and the rate moved too~It does: it moves P2. In the example choke 1 from 32/64 to 40/64 gives 4 % more, to 28/64 gives 5 % less, to 22/64 gives 20 % less.', 'When does choke 1 control?~When it is critical, not when it is the smaller one. With 22/64 before 24/64 choke 2 still controls. As long as neither is critical, the one that takes the larger share of the drop controls.', 'The line between the chokes is not rated for P2~Take more drop on the first choke: make it smaller or the second one larger.'] }],
verdictCases: [{ set: { c_P1: '14000', c_P3: '8000' }, calc: 'calcChoke' }],
refs: [{ std: 'API 14B', note: 'gas choke equation' }, { std: 'Gilbert (1954)', note: 'bean formula' }], related: ['chokeperf', 'chokeflow', 'chokecnv', 'wts'],
shots: [view('Dual Choke page', ['#c_P1', '#c_P3']), res('#c_res > .cols-2', '#c_res .rbox', 'Choke Results and Flow Estimate', { sel: '#c_res .rbox:nth-child(1) .rrow:nth-child(2)', n: 3 })] },

chokecnv: { route: 'chokecnv', reviewed: V, reviewedSrc: '5fd92255', units: 'none', keywords: ['64ths', 'mm', 'inches', 'bean size'],
purpose: 'A choke size in 64ths of an inch, decimal inches and millimetres.',
topics: [{ id: 'page', title: 'Choke size',
quick: ['Type the size you know in one of the three boxes under **Enter Any One Value**.', 'Read the other two. They change as you type; clearing one box clears all three.', 'Look in **Common Sizes** for the [[glossary#bean|beans]] that are usually in the box.'],
inputs: ['Size~cc_64~~~The number stamped on most beans: 32 means 32/64, half an inch.', 'Decimal Inches~cc_in~~~As measured with a caliper.', 'Millimeters~cc_mm~~~For a bean stamped in mm. 1 mm is about 2.5 sixty-fourths.'],
outputs: ['Common Sizes~8/64 to 64/64 in inches and mm.'],
limits: ['Only the bore. A worn bean flows like a larger one: measure it, or tune the Cd on [[chokeperf]].', 'The units setting of the app does not change this page.'],
example: { title: 'A 32/64 bean', set: { cc_64: 32 }, setup: ['Type 32 in Size.'], result: ['0.5000 in, 12.70 mm.'], check: { kind: 'page', set: { cc_64: '32' }, expectValues: { cc_in: '0.5000', cc_mm: '12.70' } } },
problems: ['A bean of 12 mm in 64ths?~30.24: there is no such bean. Type the real bore, not the nearest size, into the rate pages.'] }],
noRefs: 'A unit conversion.', related: ['chokeflow', 'chokeperf'],
shots: [view('Choke Size Conversions page', ['#cc_64', '#pgBody .dtable'])] }
} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
