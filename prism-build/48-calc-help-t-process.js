// Help topics (docs/UI-PLAN.md 6.1): Separator Retention and Unit Conversions. Rows: topicOf() in 49-calc-help.js.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-process', routes: ['sep', 'units'], build: function () {
return { guides: {
sep: { route: 'sep', reviewed: 'v6.6', reviewedSrc: 'ff18edcf', units: 'dual', keywords: ['retention', 'residence time', 'foam', 'level'],
purpose: 'How long the liquid stays in the separator at this rate and level, and whether that is enough.',
topics: [{ id: 'sep', title: 'Retention time', alias: ['page'],
quick: ['Type the **Separator capacity**: the whole inside volume of the vessel.', 'Type the **Fluid level** and choose under **The level is a** what your gauge reads.', 'Type the **Flow rate**: oil and water together.', 'Compare the **Retention Time** with the **Guidelines** beside it. It follows every entry.'],
inputs: ['Separator capacity~sp_cap~v~17.4~Inside volume of the empty vessel, from its data plate or drawing. Not the working volume.', 'Fluid level~sp_lvl~~50 %~As the gauge or the level controller reads it.',
'The level is a~sp_basis~~% of the volume~A gauge on a horizontal vessel reads height: choose the height. 25 % of the height holds only 19.6 % of the volume. The time falls from 0.95 to 0.74 min.', 'Flow rate~sp_q~Q~6600~All liquid through the vessel at the highest rate you expect. Twice the rate halves the time.'],
outputs: ['Fluid Volume in Sep.~The liquid that is held at this level.', 'Retention Time~In minutes and seconds, and in minutes.', 'Status~ADEQUATE from 3 minutes, LOW from 1 to 3, CRITICALLY LOW below 1.'],
method: ['Liquid held ÷ liquid rate. For a height the share of the volume is that of a horizontal cylinder with flat ends.'],
limits: ['The status knows only the 3 minute rule. Water in the oil needs 3 to 5 minutes, three phases 5 to 10, foaming oil 10 to 20: see the Guidelines.', 'A vessel with a weir or an oil bucket holds less oil than its level says.', 'No foam and no internals are taken off. [[seprate]] and [[sephand]] do that.'],
example: { title: 'The values the page opens with', set: { sp_cap: 17.4, sp_lvl: 50, sp_basis: 'vol', sp_q: 6600 }, setup: ['{{17.4|volume}} at 50 %, {{6600|liquidRate}}.'], result: ['{{8.7|volume|1}} held, 1.9 minutes: LOW — May be insufficient.', 'At half the rate it is 3.8 minutes: ADEQUATE.'],
check: { kind: 'flow', name: 'page' } },
problems: ['The time is too short~Raise the level, cut the rate or put a second vessel in line. More level leaves less room for gas: check it on [[seprate]].', 'Foam in the vessel~Go by the last line of the Guidelines and think of a defoamer.', 'I only know the size of the vessel~Then take [[seprate]]: it works from diameter and length.'] }],
refs: [{ std: 'API Spec 12J', note: 'oil and gas separators' }], related: ['seprate', 'sephand', 'sepqc'],
shots: [{ id: 'view', view: 'both', alt: 'Separator Retention page', caption: 'The page as it opens', callouts: [{ sel: '#sp_cap', n: 1 }, { sel: '#sp_lvl', n: 2 }, { sel: '#sp_basis', n: 3 }, { sel: '#sp_q', n: 4 }] }] },

units: { route: 'units', reviewed: 'v6.3', reviewedSrc: '6aacf35f', units: 'none', keywords: ['convert', 'psi to bar', 'Sm3', 'MMSCF'],
notDocumented: [{ pattern: '^uc_(from|to)$', why: 'the unlabelled unit lists beside From and To' }],
purpose: 'Turns a value into every other unit of its kind: rates, pressure, temperature, length, density and more.',
topics: [{ id: 'page', title: 'Convert a value',
quick: ['Pick the kind of value on top, for example **Pressure**.', 'Type the number in **From** and choose its unit beside it. You can also type both: 150 bar, then Enter.', 'Choose the unit you want beside **To**, or read all of them in **Quick Reference**.', 'The button ⇄ swaps the two units.'],
inputs: ['From~uc_val~~~A number, or a number with its unit. A unit of another kind opens that kind.', '⇄~uc_swap~~~Swaps the two units and takes the result as the new value.', 'To~uc_res~~~The result. It cannot be typed.'],
outputs: ['Quick Reference~The value in every other unit of the kind. A dash means that the value makes no sense there, for example below absolute zero.'],
method: ['Fixed factors. Under the table stands the basis where one is needed, for example of standard gas volumes.'],
limits: ['Pressure is converted as a number: gauge stays gauge and absolute stays absolute. The atmosphere is not added.', 'The units setting of the app does not change this page.'],
example: { title: 'A gas rate', noLoad: 'the unit lists beside the field belong to the open kind: on Pressure 1000 would be psi', setup: ['1000 SCF/D.'], result: ['28.316847 Sm3/d.'], check: { kind: 'page', set: { uc_val: '1000' }, expectText: ['Sm3/d28.316847'] } },
problems: ['Do I need this page at all?~In most number fields you can type another unit at once, for example 150 bar in a psig field: see [[start#units|Units]].'] }],
noRefs: 'Fixed factors.', related: ['analogsig', 'gaspvt', 'chokecnv'],
shots: [{ id: 'view', view: 'both', alt: 'Unit Conversions', caption: 'The page as it opens', callouts: [{ sel: '#pgBody .tabs', n: 1 }, { sel: '#uc_val', n: 2 }] }] }
} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
