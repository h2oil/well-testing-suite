// Help topics (docs/UI-PLAN.md 6.1): Bottoms Up Time. Rows: topicOf() in 49-calc-help.js.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-wells', routes: ['bottomsup'], build: function () {
return { guides: {
bottomsup: { route: 'bottomsup', reviewed: 'v6.3', reviewedSrc: 'b65cf945', units: 'dual', keywords: ['lag time', 'returns', 'sample arrival'],
notDocumented: [{ pattern: '^circ_(s|h)[1-5]_(tub|cas|md|id|od|rough)$', why: 'the rows of the string and hole tables: explained as String and Hole rows' }, { pattern: '^circ_(inner|schem|open|go|calc|take|use|scalc|flow|pv|yp|tab|geom)\\w*$', why: 'tabs, buttons and fields that show only when they apply (quick start)' }],
purpose: 'When fluid from the bottom of the tubing reaches the surface, and what circulating it takes.',
topics: [
{ id: 'time', title: 'Bottoms up time', alias: ['page'],
quick: ['Type the **Flow Rate** up the tubing.', 'Type the **Tubing Volume** from the bottom to the surface. [[casing]] gives it for a size and a length.', 'Press **Calculate**: minutes, and hours, minutes and seconds.', 'Add the time through the surface lines before you take the sample.'],
inputs: ['Flow Rate~bu_q~Q~5000~What moves up the tubing, at tubing conditions. Half the rate takes twice the time.', 'Tubing Volume~bu_vol~v~25~Inside volume from the perforations or the pump-in point to the surface.'],
outputs: ['Flow Rate~The same rate per minute, to compare with a pump.', 'Bottoms Up Time~Minutes, and below it hours, minutes and seconds.'],
method: ['Volume ÷ rate. It is the time for a sample, the tail of a [[glossary#cushion|cushion]] or a pill to reach the surface.'],
limits: ['One fluid at a steady rate. Gas that comes out of the oil on the way up makes the stream faster: the real arrival is sooner.'],
example: { title: '2-7/8 tubing, about {{10000|length}}', set: { bu_q: 2400, bu_vol: 58 }, calc: 'calcBottomsUp', setup: ['Flow rate {{2400|liquidRate}}, tubing volume {{58|volume}}.'], result: ['34.8 minutes, 0:34:48.'],
check: { kind: 'page', calc: 'calcBottomsUp', set: { bu_q: '2400', bu_vol: '58' }, expectText: ['34.8 minutes', '0:34:48'] } },
problems: ['Where do I get the volume?~[[casing]] for one size. The card Circulation hydraulics below works it out for several sizes and can write it into the field.', 'The sample came earlier~Gas in the tubing, or a rate above the one you typed.'] },
{ id: 'circ', title: 'Circulation hydraulics', keywords: ['pump pressure', 'ECD', 'reverse circulation', 'surge', 'swab', 'trip speed'],
quick: ['Tick **Open** in the title of **Circulation hydraulics**.', 'Fill in the string and the hole, or press **Take the strings from the schematic**.', 'Choose the fluid and type its density, the string bottom TVD and the back pressure at the outlet.',
'On **① Circulate** choose the direction and the rate, and calculate.', '**② Trip (surge / swab)** gives the pressure while the string moves, and the fastest safe trip.'],
inputs: ['Open~circ_on~~off~Opens the card. While it is closed it is not in the report.', 'Fluid~circ_fluid~~Newtonian~Newtonian for water and brine. PV / [[glossary#yp|YP]] or a fluid saved on [[complfluids]] for mud.', 'Fluid density~circ_rho~D~10~At surface conditions.', 'Viscosity~circ_mu~u~1.5~For Newtonian: about 1 cp for water, more for a heavy brine.', 'MD to TVD~circ_tvdsrc~~Linear~Take a survey when the well is deviated, or the hydrostatic pressure is too high.',
'String bottom TVD~circ_tvd~l~10000~Leave it blank with a survey. Without one the page asks whether the well is vertical.', 'Back pressure at the outlet~circ_back~P~0~On the choke at the return side. It adds to the pressure on the formation.',
'Direction~circ_mode~~Forward~Forward: down the string, up the annulus. Reverse: the other way.', 'Circulation rate~circ_q~w~84~Of the pump.', 'Surface-line Δp~circ_surf~P~0~Loss in the lines between pump and well, at this rate.', 'Tool Δp~circ_tools~P~0~Loss through tools in the string, from their data sheet.',
'Fracture EMW at bottom, optional~circ_frac~~~Type it to get a verdict on losses.', 'Trip speed~circ_vp~S~90~Speed of the string while running in or pulling.', 'String end~circ_end~~Closed end~Closed pushes all the fluid up the annulus: the worse case.',
'Clinging constant K_c~circ_kc~~0.45~How much fluid moves with the pipe. The value is assumed.', 'Pore-pressure EMW, optional~circ_pore~~~To get a verdict on swabbing the well in.', 'Fracture EMW, optional~circ_tfrac~~~To get a verdict on surging.',
'String and Hole rows~~~~From the top down: size, bottom depth, inside and outside diameter, roughness. Rows you leave blank do not count.'],
outputs: ['Pump pressure, BHP~What the pump and the formation see at this rate.', '[[glossary#ecd|ECD]]~The bottom-hole pressure of the column and the annulus friction as a density. EMW at bottom also holds the back pressure.', 'Volumes and bottoms-up~Both ways. The string volume can be written into Tubing Volume above.'],
verdicts: ['✗~above the fracture EMW~Losses are likely: pump or trip slower, take back pressure off, or lighten the fluid.', '✗~below the pore-pressure EMW~Pulling this fast can swab the well in. Trip slower.', '⚠~has no survey~Type the TVD, or say that the well is vertical.'],
method: ['Friction in the pipe and in the annulus for the fluid you choose, section by section. Surge and swab with the clinging constant.'],
limits: ['Provisional: not checked against a published example.', 'No tool joints, bit nozzles, cuttings or heave. The annulus is taken as concentric.', 'Down an inner string and back up around it is not worked out. An injection string is named, not taken.'],
problems: ['Do I have to type the strings?~No. One button takes them from the schematic, another takes strings and survey from [[wellperf]].', 'A string stands inside the tubing~The page asks which way the flow goes: through it, or in the tubing alone.', 'The verdict line is missing~Type the fracture or the pore-pressure value: they are optional.'], related: ['wellkill', 'schematic'] }],
boldExempt: ['Open'],
noRefs: 'Volume ÷ rate. The circulation card is provisional.', related: ['casing', 'wts', 'complfluids'],
shots: [{ id: 'view', view: 'both', alt: 'Bottoms Up Time page', caption: 'The page as it opens', callouts: [{ sel: '#bu_q', n: 1 }, { sel: '#bu_vol', n: 2 }, { sel: '#pgBody .btn-primary', n: 3 }] }] }
} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
