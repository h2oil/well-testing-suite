// Help topics (docs/UI-PLAN.md 6.1): Separator Retention. Rows: topicOf() in 49-calc-help.js.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-process', routes: ['sep'], build: function () {
return { guides: {
sep: { route: 'sep', reviewed: 'v6.3', reviewedSrc: 'a8436816', units: 'dual', keywords: ['retention', 'residence time', 'foam', 'level'],
purpose: 'How long the liquid stays in the separator at this rate and level, and whether that is enough.',
topics: [{ id: 'page', title: 'Retention time',
quick: ['Type the **Separator Capacity**: the whole inside volume of the vessel.', 'Type the **Fluid Level** and choose under **Level Basis** what your gauge reads.', 'Type the **Flow Rate**: oil and water together.', 'Press **Calculate** and compare the time with the **Guidelines** beside it.'],
inputs: ['Separator Capacity~sp_cap~v~17.4~Inside volume of the empty vessel, from its data plate or drawing. Not the working volume.', 'Fluid Level~sp_lvl~~50 %~As the gauge or the level controller reads it.',
'Level Basis~sp_basis~~% of vessel volume~A gauge on a horizontal vessel reads height: choose % of ID height. A level of 25 % of the height holds only 19.6 % of the volume.', 'Flow Rate~sp_q~Q~6600~All liquid through the vessel at the highest rate you expect. Twice the rate halves the time.'],
outputs: ['Fluid Volume in Sep.~The liquid that is held at this level.', 'Retention Time~In minutes and seconds, and in minutes.', 'Status~ADEQUATE from 3 minutes, LOW from 1 to 3, CRITICALLY LOW below 1.'],
method: ['Liquid held ÷ liquid rate. For % of ID height the share of the volume is that of a horizontal cylinder with flat ends.'],
limits: ['The status knows only the 3 minute rule. Water in the oil needs 3 to 5 minutes, three phases 5 to 10, foaming oil 10 to 20: see the Guidelines.', 'A vessel with a weir or an oil bucket holds less oil than its level says.'],
example: { title: 'The values the page opens with', set: { sp_cap: 17.4, sp_lvl: 50, sp_basis: 'vol', sp_q: 6600 }, calc: 'calcSepRetention', setup: ['{{17.4|volume}} at 50 %, {{6600|liquidRate}}.'], result: ['{{8.7|volume|1}} held, 1.9 minutes: LOW — May be insufficient.'],
check: { kind: 'page', calc: 'calcSepRetention', set: {}, expectIds: { sp_res: 8.7 }, expectText: ['1.9 minutes', 'LOW — May be insufficient'] } },
problems: ['The time is too short~Raise the level, cut the rate or put a second vessel in line. More level leaves less room for gas: check it on [[seprate]].', 'Foam in the vessel~Go by the last line of the Guidelines and think of a defoamer.'] }],
refs: [{ std: 'API Spec 12J', note: 'oil and gas separators' }], related: ['seprate', 'sephand', 'sepqc'],
shots: [{ id: 'view', view: 'both', alt: 'Separator Retention page', caption: 'The page as it opens', callouts: [{ sel: '#sp_cap', n: 1 }, { sel: '#sp_lvl', n: 2 }, { sel: '#sp_basis', n: 3 }, { sel: '#sp_q', n: 4 }] }] }
} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
