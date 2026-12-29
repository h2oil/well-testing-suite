// Help topics (docs/UI-PLAN.md 6.1, 6.3): H2S Safety, one topic per card. Rows: topicOf() in 49-calc-help.js. The cards name their topics with data-help (44-calc-h2sroe.js).
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-h2sroe', routes: ['h2sroe'], build: function () {
return { guides: { h2sroe: { route: 'h2sroe', reviewed: 'v6.6', reviewedSrc: '5cccaf60', units: 'dual', keywords: ['sour gas', 'ROE', 'triazine', 'SO2', 'evacuation', 'contingency plan', 'sweetening'],
purpose: 'Radius of exposure for 100 and 500 ppm H2S, SO2 from flaring sour gas, and the dose of a triazine-type scavenger.', boldExempt: ['Undo'],
notDocumented: [{ pattern: '^hs_calc', why: 'the page calculates after every entry; the buttons have no place on the screen' }, { id: 'hs_useaof', why: 'stands in Take from as Gas Deliverability & AOF' }],
topics: [{ id: 'roe', title: 'Radius of exposure', alias: ['page', 'h2sroe'],
quick: ['Type **Max. escape rate**: all the gas that could leave, for a producing well its open flow.', 'Or press **Take from ▾** and **Gas Deliverability & AOF** to bring the open flow in.', 'Type **H2S in gas** from the last sample, in ppm.',
'Read the two radii: 100 ppm for people, 500 ppm for roads.', 'Draw both circles on the site plan. Look for houses, camps and roads inside them.'],
inputs: ['Max. escape rate~hs_q~~{{10|gasRate}}~Worst case, not the test rate. The absolute open flow of [[gasdeliv]] is the usual choice for a well. Twice the rate gives 54 % more radius.',
'H2S in gas~hs_ppm~~{{10000|concentration}}~Of the gas that escapes, from tubes or the laboratory. 1 % is 10,000 ppm: typing 1 for 1 % makes the circle vanish.'],
outputs: ['100 ppm radius of exposure~The larger circle. At this level people have to leave at once.', '500 ppm radius of exposure~The smaller circle. People collapse here within minutes and can die.', 'H2S release~Pure H2S per day in the escaping gas. **Send to ▾** takes it to [[dispersion]] as a cold vent.', 'H2S mole fraction~The ppm divided by a million. Check it when you typed a per cent value.'],
verdicts: ['✓~radius of exposure is under~The circle is smaller than {{50|length}}. Keep the normal precautions for sour gas.', '✓~cannot give~Air only thins the gas, so there is no such circle. Limits for people at work are lower: keep the detectors on.', '⚠~check for public areas~Look for people inside this circle. A contingency plan may be required: ask the authority before the test.',
'⚠~radius of exposure exceeds~The circle is larger than {{3000|length}}. Plan it with the authority, or lower the rate that can escape.', '⚠~check for public roads~Plan how to close the roads inside this circle.'],
method: ['Radius = (factor × H2S share × rate) to the power 0.6258. The factor is 1.589 for 100 ppm and 0.4546 for 500 ppm.', 'The formula of Texas Statewide Rule 36. It is also used in federal rules for wells on land.'],
limits: ['A screening for flat ground and usual weather. Gas can lie in a valley or against a wall and stay strong much farther out.', 'Local rules and a dispersion study of the site come first.', 'It knows no wind direction: the circle counts on all sides.'],
example: { title: 'A well with 1 % H2S', set: { hs_q: 10, hs_ppm: 10000 }, calc: 'calcH2S', setup: ['Escape rate {{10|gasRate}}, {{10000|concentration}} H2S.'],
result: ['100 ppm: {{1798.3|length|1}}. 500 ppm: {{821.8|length|1}}.', 'With {{1000|concentration}} the first one is {{425.7|length|1}}.', 'With {{50|gasRate}} it is {{4923.6|length|1}}, above the {{3000|length}} mark.'], check: { kind: 'flow', name: 'roe' } },
problems: ['I have no open flow~Work it out from the test on [[gasdeliv]], or take the highest rate the well ever gave plus a margin.', 'The gas is measured in per cent~Multiply by 10,000 to get ppm.', 'The list shows Gas Deliverability in grey~That page has no result yet. Open it, check its test points, and come back.'] },
{ id: 'so2', title: 'SO2 from the flare',
quick: ['Type **Gas to flare** and **H2S in flared gas**.', 'Leave **Combustion eff.** at 98 % for a steady flame.', 'Read **SO2** per hour and **Unburned H2S**.', 'Press **Send to ▾** and **SO2 / H2S Dispersion, flare** to see where it comes down.'],
inputs: ['Gas to flare~hs_fq~~{{5|gasRate}}~The rate that burns now, up to {{500|gasRate}}. **Take from ▾** brings it from the simulator or the test sheet.',
'H2S in flared gas~hs_fppm~~{{10000|concentration}}~Of the gas at the flare. Separator gas can hold another share than the gas of the well.',
'Combustion eff.~hs_fce~%~98~Share of the gas that burns, 50 to 100 %. Wind, water and a smoky flame lower it. At 90 % five times as much H2S stays unburned.'],
outputs: ['SO2~Weight per hour. One part of H2S makes about 1.9 parts of SO2.', 'SO2 per day~In tonnes, for the permit and the daily report.', 'Unburned H2S~What leaves the flame as H2S. It is the more dangerous part when the flame is poor or out.'],
verdicts: [], method: ['Each molecule of H2S that burns gives one of SO2. The rest leaves unburned.'],
limits: ['It says how much is made, not how much reaches the ground. That is the work of [[dispersion]].', 'When the flame goes out all H2S leaves as it is: check that case with the escape rate in the card **Radius of Exposure**.', 'For the report over the whole test use [[flareghg]].'],
example: { title: 'Sour gas to the flare', set: { hs_fq: 5, hs_fppm: 10000, hs_fce: 98 }, calc: 'calcH2S', setup: ['{{5|gasRate}} with {{10000|concentration}} H2S, 98 % burned.'],
result: ['SO2 {{344.7|massRate|1}} or 3.752 tonnes a day. Unburned H2S {{3.742|massRate|3}}.', 'At 90 % the unburned H2S is {{18.71|massRate|2}}.'], check: { kind: 'flow', name: 'so2' } },
problems: ['The SO2 is above my permit~Flare less at a time, or treat the gas first. See the card with the scavenger.', 'What combustion efficiency should I take?~98 % for a clean, steady flame. Take 90 % as a second case for strong wind or a wet gas.'] },
{ id: 'scav', title: 'H2S scavenger',
quick: ['Type **Gas to treat** and **Inlet H2S**.', 'Type **Target outlet H2S**: 4 ppm is the common limit for sales gas.', 'Type **Product per H2S removed** from the data sheet of the supplier.', 'Read **Injection rate** and set the pump to it.', 'Measure the outlet after a while and correct the pump.'],
inputs: ['Gas to treat~hs_sq~~{{5|gasRate}}~The rate through the treated line, up to {{500|gasRate}}. The dose goes in step with it.', 'Inlet H2S~hs_sin~~{{50|concentration}}~Before the injection point. Sample again when the choke or the zone changes.',
'Target outlet H2S~hs_sout~~{{4|concentration}}~What may be left, below the inlet. A lower target costs more: 0 in place of 4 takes 9 % more product.',
'Product per H2S removed~hs_ratio~~{{1.931|volPerMass}}~From the supplier, for this product and this temperature. It opens with the ratio of [[cheminj]]. Field trials report about {{1.2|volPerMass|1}} to {{1.9|volPerMass|1}}.'],
outputs: ['H2S removed~Weight per day that the product has to take out.', 'Product~Volume per day. Multiply by the days of the test for the order.', 'Injection rate~Setting of the dosing pump, per hour.', 'Inlet H2S, Outlet H2S~The same shares in grains per 100 scf, as sales contracts write them.'],
verdicts: ['✓~Outlet target meets~The target is within the common limit of 4 ppm. Prove it with a sample.', '⚠~Outlet target is above~The common limit is 4 ppm. Lower the target, or make sure that your buyer or permit takes more.'],
method: ['H2S to remove = gas rate × (inlet less outlet). Product = that weight × the use of the supplier.'],
limits: ['It takes for granted that gas and product have enough contact. Too short a line needs more product.', 'Meant for low shares of H2S. At high shares the amount of product gets out of hand: see [[cheminj]].', 'Spent product can drop solids. Watch the pressure over filters and strainers.'],
example: { title: 'From 50 to 4 ppm', set: { hs_sq: 5, hs_sin: 50, hs_sout: 4, hs_ratio: 1.5 }, calc: 'calcH2S', setup: ['{{5|gasRate}}, {{1.5|volPerMass}}.'],
result: ['Remove {{20.66|mass|2}} a day with {{30.98|chemRate|2}} of product: 4.887 litres an hour.', 'At {{1.9|volPerMass|1}} it is {{39.25|chemRate|2}}.'], check: { kind: 'flow', name: 'scav' } },
problems: ['The outlet is still too high~Check the pump, the stroke and the tank first. Then raise the rate in steps, and sample after each.', 'The page refuses my outlet value~The target has to be below the inlet H2S. Correct the inlet first.'] }],
refs: [{ std: '16 TAC §3.36 (Texas Statewide Rule 36)', note: 'radius of exposure' }, { std: 'API RP 55', note: 'work with H2S' }], related: ['dispersion', 'gasdeliv', 'flareghg', 'cheminj'],
shots: [{ id: 'view', view: 'both', alt: 'H2S Exposure & Scavenger: three cards with fields left and result right', caption: 'The page as it opens', callouts: [{ sel: '#hs_q', n: 1 }] },
{ id: 'res', view: 'desktop', target: '#hs_roe_res', alt: 'Radius of exposure for 100 and 500 ppm', caption: 'Radius for the values the page opens with', callouts: [{ sel: '#hs_roe_res .rbox', n: 2 }] }] } } };
} });
})();
