// Help topics (docs/UI-PLAN.md 6.1, 6.3): Flammable Gas Cloud, one topic per tab (release 6.8). Rows: topicOf() in 49-calc-help.js. The topic of the oil burner stands in 48-calc-help-t-flare.js.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-gascloud', routes: ['gascloud'], build: function () {
var V = 'v6.8';
function flow(n) { return { kind: 'flow', name: n }; }
function set(d, o) { return Object.assign({}, d, o); }
var GC = { gc_src: 'flare', gc_q: 10, gc_d: 19.7, gc_h: 100, gc_dir: 'up', gc_t: 60, gc_gas: 'comp', gc_set: 'low', gc_c1: 85, gc_c2: 6, gc_c3: 3, gc_ic4: 0.6, gc_nc4: 0.8, gc_ic5: 0.3, gc_nc5: 0.3, gc_c6: 0.2, gc_c7: 0.2, gc_co2: 2, gc_n2: 1.5, gc_h2s: 0.1, gc_u: 11, gc_cls: 'D', gc_ta: 68, gc_x: '', gc_xh: 6 };
var LK = set(GC, { gc_src: 'leak', gc_p: 1000, gc_hole: 0.375, gc_cd: 0.85, gc_block: false, gc_h: 3.3, gc_dir: 'level' });
return { guides: {

gascloud: { route: 'gascloud', reviewed: V, reviewedSrc: '449c5d07', units: 'dual', keywords: ['LFL', 'LEL', 'flammable', 'explosive', 'cold vent', 'flame out', 'unlit flare', 'gas leak', 'hazardous area', 'ignition', 'relief valve', 'plume', 'flash fire'],
purpose: 'How far gas that comes out and does not burn can still catch fire: cold vent, flare without a flame, relief valve or leak.',
notDocumented: [{ pattern: '^gc_(ic4|nc4|ic5|nc5)$', why: 'rows of the analysis like C1' }],
refs: [{ std: 'API Standard 521', note: 'curve for relief valves, as a comparison' }, { std: 'IEC 60079-20', note: 'flammable limits' }], related: ['flare', 'dispersion', 'prv', 'h2sroe'],
topics: [
{ id: 'cloud', title: 'How far can the gas catch fire?', alias: ['gascloud', 'page'],
quick: ['Choose the **Source**: cold vent, flare without a flame, relief valve or leak.', 'Type the rate, the **Inside diameter** of the tip and its height. **Take from ▾** brings them from [[flare]] or [[prv]].', 'Open **Composition, mol %** and type the analysis. A heavier gas burns leaner and reaches farther.',
'Type the wind and the **Stability class** of today.', 'Read **Can burn out to**: no flame, engine or hot work inside this distance. It is the worst of nine weathers.', 'Read **At grade**. Red means that people and vehicles stand in gas that can burn.'],
inputs: ['Source~gc_src~~Flare without a flame~What lets the gas out. It decides which fields are there. A leak is taken as level and low until you type something else.', 'Gas rate~gc_q~~{{10|gasRate}}~For a flare that went out: the full rate of the test. Twice the gas moves {{132|length}} to {{151|length}}, because it also leaves faster.', 'Relief rate~gc_w~~{{20000|massRate}}~What the valve passes when it is wide open, from [[prv]].',
'Inside diameter~gc_d~~{{19.7|lengthSmall|1}}~Of the tip or the tail pipe. A narrow tip mixes the gas faster: {{6|lengthSmall}} in place of {{19.7|lengthSmall|1}} gives {{44|length}} in place of {{132|length}}.', 'Leak pressure~gc_p~p~1000~Inside the pipe at the leak. {{2000|pressureG}} sends the gas half as far again as {{1000|pressureG}}.',
'Hole size~gc_hole~~{{0.375|lengthSmall|3}}~Diameter of a round hole of the same area. The strongest input of a leak: twice the size, twice the distance.', 'Discharge coefficient~gc_cd~~0.85~0.61 for a sharp edge, 0.85 for a rounded or torn hole, 1 as the safe choice.',
'It hits something~gc_block~~off~Tick it when a beam, a deck or a pipe stands in front of the leak. The gas loses its speed and creeps away as a long cloud.', 'Outlet above grade~gc_h~l~100~Above the ground of the people. For a leak its own height.', 'Outlet points~gc_dir~~Up~Up is best. A level or bent outlet throws the gas sideways: {{215|length}} in place of {{132|length}}.',
'Gas temperature~gc_t~t~60~At the outlet. Cold gas is heavier and rises less: at {{-40|temperature}} it reaches {{189|length}}.',
'Gas~gc_gas~~Composition typed here~Or the composition of this well from [[gascalc]], or gravity and LFL when nothing else is known.', 'LFL values~gc_set~~Lower set~Two tables of limits. The lower set gives the longer distance and is the safe one.', 'Gas gravity~gc_sg~s~0.68~Only for the choice Gravity and LFL.', 'LFL, vol %~gc_lfl~~3.9~Lower flammable limit from the laboratory. Lean natural gas about 4.4 to 5, rich gas less.',
'Wind at 10 m~gc_u~~{{11|windSpeed}}~From the site mast or the forecast. The worst weather is worked out besides it.', 'Stability class~gc_cls~~D, neutral~How the air mixes. A to C: sun. D: clouds or wind. E and F: a clear night with little wind.', 'Air temperature~gc_ta~t~68~Hot air is lighter, so the gas rises less in it.',
'C1~gc_c1~~85~Methane, mol % of the analysis. The fields after it are ethane, propane and so on. A blank field counts as 0.', 'H2S~gc_h2s~~0.1~It burns, and it is a poison: the page says how many ppm are left at the edge of the cloud.', 'CO2~gc_co2~~2~It does not burn and raises the LFL.', 'N2~gc_n2~~1.5~As CO2.',
'Distance~gc_x~~empty~A place you ask about: a cabin, a crane, an engine. The page then says how much gas is there.', 'Height~gc_xh~l~6~Of that place above grade. {{6|length}} is a standing person, a crane cab is higher.'],
outputs: ['Can burn out to~Distance of 50 % LFL in the worst weather. Keep every flame out of it.', 'In the wind entered~The same in the wind you typed.', 'At grade~How far 50 % LFL touches the ground. “Not reached”: it stays above the people.', 'Top of the cloud~Highest place of 50 % LFL. For a crane or a helicopter. In still air it rises higher.', 'LFL of the gas~The leanest mix with air that burns.',
'100 % LFL~A mean value. Gas comes in puffs, so it can burn beyond this line.', '50 % LFL~The line to work with.', '20 %, 10 % LFL~Where a fixed or a personal gas detector starts to sound.', 'Lowest point~How near the cloud comes to the ground at any place.', 'Gas above this level~Mass of gas in the cloud: a figure for the study of an explosion.', 'Side View~The four levels at true scale. **Worst** draws the worst weather.'],
verdicts: ['✓~does not come down to grade~People at grade stay out of gas that can burn, in all nine weathers. High places are not covered by this line.', '✗~Gas that can burn reaches grade~Clear the stretch, stop engines and hot work. Better: a higher outlet, or a lower rate.', '⚠~above grade: people and vehicles~The lower edge is close. Treat it as if it reached the ground.',
'✗~heavier than air~The page gives no distance. Keep away from low places, measure, and ask for a study for heavy gas.', '✗~In calm air~Without wind the cloud stays and grows. Wait for wind, or stop the release.', '✗~not thin enough~The cloud goes on beyond the end of the calculation. Ask for a study.',
'✗~At the edge of the flammable cloud there is still~The H2S reaches farther than the fire. Work it out on [[dispersion]] and use that distance.', '⚠~ppm of H2S. Check it~A short check on [[dispersion]] with **Send to ▾**.', '⚠~The outlet is choked~Compare the pressure with the rating of the pipe and with the back pressure the valve stands.', '⚠~Slow outlet~A smaller tip throws the gas higher and mixes it sooner. Mind the pressure in the pipe.',
'⚠~the formula for the rate~Take a larger hole, 10 % or so, and use the longer distance.', '⚠~The components add up~Look for the typing error first.', '⚠~With this much inert gas~Ask the laboratory for the LFL and type it.', '⚠~The curve of API 521~The longer of the two distances stands on the tile.', '✗~At ~The place you asked about can lie in gas that burns.', '⚠~At ~A gas detector will sound at this place.', '✓~At ~Under 10 % LFL in every weather, or no gas at all.'],
method: ['The LFL of the mix by the rule of Le Chatelier.', 'The gas leaves as a jet and draws in air. The wind bends it, then carries it as a plume.', 'Each result is the farther one of the jet and, for a relief valve, of a quarter of its rate.'],
limits: ['Screening only. Flat open ground, steady wind, gas without liquid.', 'Nothing about buildings, walls, pits or rooms: gas collects there.', 'The cross wind part has no published example behind it here. A permit needs a study.'],
example: { title: 'The flare went out at full rate', set: GC, setup: ['{{10|gasRate}} through {{19.7|lengthSmall|1}}, {{100|length}} high, wind {{11|windSpeed}}, class D.'],
result: ['50 % LFL reaches {{102|length}} in this wind and {{132|length}} in the worst weather. Nothing at grade.', '10 % LFL, the first alarm of a detector, is {{286|length}} away.'], check: flow('cloud') },
problems: ['A larger rate gives a shorter distance~That can be right: more gas through the same tip leaves faster and mixes better.', 'The tile says “not judged”~The red line under the drawing says why. It never means safe.', 'No smell of gas, so is it clear?~No. Use a gas detector: people get used to the smell, and gas without H2S has none.', 'A leak with oil or droplets~Much farther than this page says. Use a study.'] },

{ id: 'weather', title: 'Worst weather',
quick: ['Open **Weather**. Your wind stands first, then eight standard weathers.', 'The line in colour is the farthest. Its 50 % LFL stands on the tile **Can burn out to**.', 'Working tonight? Look at the lines with class F.', 'Look at the column for 50 % LFL at grade before the one for the distance.'],
inputs: [], outputs: ['100 %, 50 %, 10 % LFL~Distance from the source in this weather.', '50 % LFL at grade~How far it touches the ground. “None”: it stays above.', 'Highest point of 50 %~Height above grade in this weather.', 'farthest~The weather of the tile.'], verdicts: [],
method: ['The eight weathers are fixed: class F with two light winds, E, and D from a breeze to a gale.', 'For a leak that points level, the wind is tried from every side. The farthest counts.'],
limits: ['Calm air is not in the table. The cloud then stays where it is and grows.'],
example: { title: 'A leak against a beam on a still night', set: set(LK, { gc_block: true }), setup: ['Leak of {{0.375|lengthSmall|3}} at {{1000|pressureG}}, {{3.3|length|1}} high, **It hits something** ticked.'],
result: ['The worst weather is class F with a light wind: {{930|length}}, all of it at grade.', 'The same leak blowing free reaches {{84|length}}.'], check: flow('weather') },
problems: ['Which line do I use for the permit?~The coloured one, unless the job is stopped in that weather.', 'Class F by day?~No. F needs a clear night. By day A to D are possible.'] },

{ id: 'method', title: 'Outlet, comparison and method',
quick: ['Open **Method**.', 'Compare **LFL of the gas** and **Mass rate** with your own figures.', 'Look at **Speed at the outlet** and **Pressure needed in the pipe**: can the pipe stand it?', 'Read the last box: the curve of API 521 beside this page.'],
inputs: [], outputs: ['Concentration on the Centre Line~Gas in the middle of the cloud, along its way. Where it crosses a dashed line, that level ends.', 'Molar mass, Gas gravity~Of the gas that comes out. Above 1 it is heavier than air.', 'Cp/Cv at the outlet~Used for the speed of sound.', 'Speed at the outlet~Mach 1 is choked. Below about {{100|velocity}} the jet is slow.', 'H2S at the 50 % LFL edge~ppm at the line where the fire danger ends.', 'Compared With API 521~A curve for relief valves that blow up with speed. It covers a part of the cases only.'], verdicts: [],
method: ['The straight jet was checked against measured jets, the bent path against measured plumes.', 'Every other part is provisional. The register under Settings lists them.'],
limits: ['The comparison is empty for a choked, slow or level outlet.'],
example: { title: 'Read the outlet of the flare', set: GC, setup: ['The values the page opens with.'], result: ['LFL 3.91 vol %, {{21650|massRate}}, {{55|velocity}} at the outlet, Mach 0.04.', '20 ppm of H2S are left at the 50 % LFL edge.'], check: flow('method') },
problems: ['The LFL is not the one of my laboratory~Choose **Gravity and LFL** and type it. The laboratory goes first.', 'What is the Bureau of Mines set?~Older measured values, mostly higher. The same case then gives {{117|length}} in place of {{132|length}}.'] }],
shots: [{ id: 'view', view: 'both', alt: 'Flammable Gas Cloud: release, gas and weather at the left, the cloud from the side and the distances at the right', caption: 'The page as it opens: a flare that went out', callouts: [{ sel: '#gc_src', n: 1 }, { sel: '#pgBody .wts-a', n: 2 }] }] }
} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-topics.test.js and tests/help-content.test.js */ })();
