// Help topics (docs/UI-PLAN.md 6.1, 6.3): Vessel & Pipe, Tank Calculator, Pump Sizing, ARC Valve Sizing, Air Compressor, one topic each. Rows: topicOf() in 49-calc-help.js.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-sizing', routes: ['vessel', 'tank', 'pumpsz', 'arc', 'aircomp'], build: function () {
var V = 'v6.6', FLOW = { kind: 'flow', name: 'page' }, P610 = { std: 'API 610 / ISO 13709', note: 'centrifugal pumps, minimum flow' };
var VS = { vs_p: 1440, vs_r: 24, vs_s: 17500, vs_e: 0.85, vs_ca: 0.125 };
var TK = { tr_h: 48, tr_l: 120, tr_w: 60, tr_fl: 30, tk_v1: 17.811, tk_v2: 22.263, tk_t1: 0, tk_t2: 1 };
var PS = { ps_q: 5000, ps_liq: 'oil', ps_api: 35, ps_mu: 5, ps_t: 40, ps_vp: 2, ps_ps: 0, ps_hs: 2, ps_ls: 20, ps_pd: 300, ps_hd: 10, ps_ld: 100, ps_pipe: '3', ps_eff: 65 };
var AV = { av_qn: 5000, av_qmin: 500, av_pso: 500, av_pdn: 350, av_ret: 50 };
var AC = { ac_q: 20, ac_p: 100, ac_duty: 'int', ac_app: 'ia', ac_of: 'no' };
function shot(alt, l) { return { id: 'view', view: 'both', alt: alt, caption: 'The page as it opens', callouts: l.map(function (s, i) { return { sel: s, n: i + 1 }; }) }; }
return { guides: {
vessel: { route: 'vessel', reviewed: V, reviewedSrc: 'f71b13de', units: 'dual', keywords: ['wall thickness', 'shell', 'head', 'ASME', 'UG-27', 'corrosion allowance', 'joint efficiency'],
purpose: 'Least wall thickness of a cylindrical shell and of a 2:1 elliptical head under internal pressure.',
refs: [{ std: 'ASME BPVC Section VIII Division 1', note: 'UG-27, UG-32' }], related: ['pipelife', 'pipesz', 'prv', 'seprate'],
shots: [shot('Vessel and Pipe: shell and head beside each other', ['#vs_p', '#vh_p'])],
topics: [{ id: 'vessel', title: 'Wall of a vessel', alias: ['page', 'shell', 'head'],
quick: ['Take pressure, inside size, steel and weld from the data plate or the drawing.', 'Shell: type **Design Pressure**, **Inside Radius**, **Allowable Stress** and **Joint Efficiency**.', 'Type **Corrosion Allowance**: the steel you accept to lose in service.', 'Read **Min Wall (with CA)**: no plate may be thinner. **Validity** has to be green.',
'Head: the same, but it asks for the **Inside Diameter**.', 'A vessel in service: compare the measured wall with **Min Wall (without CA)**.'],
inputs: ['Design Pressure~vs_p~p~1440~Of the data plate, not the pressure of today. Half of it needs about half the wall.', 'Inside Radius~vs_r~L~24~Half of the inside diameter. A diameter typed here doubles the wall.',
'Allowable Stress~vs_s~P~17500~From the code table for this steel at design temperature. Never the yield strength. The start value is a low one for a common plate steel.',
'Joint Efficiency~vs_e~~1~1 for welds with full X-ray, 0.85 with spots, 0.70 without. 0.85 in place of 1 needs 19 % more wall.', 'Corrosion Allowance~vs_ca~L~0.125~It is added to the wall, and to the radius as the code asks.',
'Design Pressure~vh_p~p~1440~Head: the same pressure as the shell.', 'Inside Diameter~vh_d~L~42~The whole diameter here, not the radius. {{48|lengthSmall}} in place of {{42|lengthSmall}} needs 14 % more wall.', 'Allowable Stress~vh_s~P~17500~Of the head steel, at design temperature.', 'Joint Efficiency~vh_e~~1~Of welds inside the head. A head pressed from one plate has 1.', 'Corrosion Allowance~vh_ca~L~0.125~As for the shell.'],
outputs: ['Min Wall (without CA)~What the pressure alone needs. A vessel worn down to it is at its end.', 'Min Wall (with CA)~What a new plate must have at its thinnest place. Plate mills roll a little thin: order the next size up.', 'Validity (UG-27(c)(1) thin wall)~Whether this formula may be used at all.'],
verdicts: ['✓~Within limits~The formula holds. Use the wall.', '✗~Outside thin-wall limits~Do not use this wall. The thick-wall rules of the code count, see its Appendix 1-2.'],
method: ['Shell: t = P R ÷ (S E − 0.6 P). Head: t = P D ÷ (2 S E − 0.2 P). Both with the size after corrosion, plus the allowance.'],
limits: ['Pressure from inside only: no vacuum, wind, weight, supports or nozzles.', 'The head is a 2:1 ellipse. Other heads need other formulas.', 'A check for the field, not a code calculation. For line pipe see [[pipelife]].'],
example: { title: 'A shell with spot X-ray', set: VS, calc: 'calcVesselShell', setup: ['{{1440|pressureG}}, inside radius {{24|lengthSmall}}, stress {{17500|pressure}}, efficiency 0.85.'], result: ['{{2.4795|lengthSmall|2}} for the pressure, {{2.6045|lengthSmall|2}} with the allowance, ✓.', 'With full X-ray, efficiency 1, it is {{2.2132|lengthSmall|2}}.'], check: FLOW },
problems: ['“Pressure exceeds material limits”~No wall of this steel holds the pressure. Check the unit of the pressure and of the stress.', 'The wall is far more than the vessel has~Mostly the diameter stands in the field of the radius, or the stress is too low.', 'A value comes back~It was outside the range. The line at the field names the range.'] }] },

tank: { route: 'tank', reviewed: V, reviewedSrc: 'fc429e13', units: 'dual', keywords: ['strapping', 'gauge tank', 'dip', 'tank rate', 'deck loading', 'tank volume', 'ullage'],
purpose: 'Volume and strapping of a tank from its size and level, a rate from two readings, and the load of the tank on the deck.', boldExempt: ['Undo'],
refs: [{ std: 'API MPMS Ch. 2', note: 'tank calibration' }], related: ['sepqc', 'proving', 'mcfshr', 'testlog'],
shots: [shot('Tank Calculator: three shapes, rate and deck loading', ['#tr_h', '#tk_v1'])],
topics: [{ id: 'tank', title: 'Tank volume and rate', alias: ['page'],
quick: ['Take the card with the shape of your tank and type its inside size.', 'Type **Fluid Level**, from the bottom up. Read **Fluid Volume** and the **Strapping Factor**.', 'Rate: press **start** under **Fluid Volume**. The volume goes into **Initial Volume**.',
'Some time later type the new **Fluid Level** and press **end**.', 'Type **Start Time** and **End Time** in hours and read **Rate**.', 'Deck: press **weigh**, type **Fluid Weight**, **Tare Weight** and **Tank Footprint**, read **Deck Loading**.'],
inputs: ['Height~tr_h~L~48~Rectangular tank: inside, up to the overflow.', 'Length~tr_l~L~120~Inside. Take off what stands in the tank, for example a heating coil.', 'Width~tr_w~L~60~Inside.', 'Fluid Level~tr_fl~L~24~The dip, from the bottom. With an ullage reading: height less ullage.',
'Diameter~tv_d~L~120~Upright round tank: inside. It counts twice: 5 % more diameter is 10 % more volume.', 'Height~tv_h~L~180~To the overflow, not to the roof.', 'Fluid Level~tv_fl~L~60~The dip, from the bottom.',
'Diameter~tc_d~L~42~Lying round tank: inside.', 'Length~tc_l~l~10~Of the straight part. The ends are taken as flat.', 'Fluid Level~tc_fl~L~21~The dip at the deepest line. A quarter of the height holds only 19.6 % of the volume.',
'Initial Volume~tk_v1~r~0~At the first reading. The button **start** under a volume fills it.', 'Final Volume~tk_v2~r~5.2~At the second reading. The button **end** fills it.', 'Start Time~tk_t1~~0 hours~As a decimal: half past two in the afternoon is 14.5.', 'End Time~tk_t2~~1 hour~After midnight go on counting: one o’clock is 25.',
'Fluid Weight~tw_ppg~D~8.34~Weight of the liquid. The start value is fresh water; mud and brine are heavier.', 'Fluid Volume~tw_gal~~{{1000|volumeSmall}}~Take the full tank for the worst case. The button **weigh** fills it.', 'Tare Weight~tw_tare~~{{4|massTon}}~Of the empty tank with its skid, from its plate. Short tons in Field units.', 'Tank Footprint~tw_area~~{{50|area}}~The ground that carries: the area of the skid, not of the tank.'],
outputs: ['Total Capacity~The full tank.', 'Fluid Volume~The liquid at this level.', 'Fill %~Share of the capacity.', 'Strapping Factor~Volume per unit of level. Write it in the log: change of level × factor is the volume.', 'Strapping Factor at~Lying tank: it holds only near this level. For a larger step take two volumes.', 'Volume Change~Below 0 the tank was drained.', 'Rate~Per hour and per day.',
'Total Weight~Tank and liquid. For a lift this is the number for the crane.', 'Deck Loading~Compare it with the load the deck or the ground may carry.'],
verdicts: [],
method: ['Volume from the inside size. The lying tank is a cylinder with flat ends, its level cuts a segment off the circle.', 'Rate: difference of the two volumes over the time between them, taken to 24 hours.'],
limits: ['A tank that does not stand level reads wrong. Dip it at both ends and take the mean.', 'A level above the height counts as a full tank, without a word.', 'The volume is as it lies in the tank. For stock-tank volume go to [[mcfshr]].'],
example: { title: 'A rate from two dips', set: TK, calc: 'calcTankRate', setup: ['The rectangular tank of the page, {{24|lengthSmall}} deep, and {{30|lengthSmall}} deep one hour later.'], result: ['{{17.811|volume|2}} and {{22.263|volume|2}}: {{4.45|volume|2}} in one hour.', 'Rate {{106.8|liquidRate|1}}.'], check: FLOW },
problems: ['The rate jumps from reading to reading~The time is too short. In the tank of the page {{0.25|lengthSmall}} of misreading in one hour is {{4.5|liquidRate|1}}; in half an hour it is twice that.', '“End time must be after start time”~The test went over midnight: add 24 to the end time.', 'Tank and meter do not agree~Look for a valve open to another tank, then for gas in the oil. [[proving]] gives the meter factor.'] }] },

pumpsz: { route: 'pumpsz', reviewed: V, reviewedSrc: '9d6f4254', units: 'dual', keywords: ['transfer pump', 'NPSH', 'total dynamic head', 'pump power', 'friction', 'cavitation'],
purpose: 'A transfer pump for a liquid line: total head, power, suction head available and the kind of pump.',
refs: [P610], related: ['arc', 'tank', 'pipesz', 'elec'],
shots: [shot('Pump Sizing: liquid, suction, discharge and pipe at the left, results at the right', ['#ps_q', '#ps_ps'])],
topics: [{ id: 'pumpsz', title: 'Size a transfer pump', alias: ['page'],
quick: ['**Liquid**: type **Flow Rate**, pick **Liquid Type**, type **Viscosity** and **Vapour Pressure** at pumping temperature.', '**Suction** and **Discharge**: type both pressures, static heads and pipe lengths.', 'Pick **Pipe Size** and type **Pump Efficiency**. 65 % will do for a first look.',
'Read **Total Dynamic Head** and **Power Required**. With the flow they are the order for a supplier.', 'Compare **NPSHa** with the NPSH the pump asks for. Keep {{3.28|length|0}} or more in hand.'],
inputs: ['Flow Rate~ps_q~Q~5000~The highest rate you want to move. Half as much again doubles the friction.', 'Liquid Type~ps_liq~~Crude Oil~Sets the density. Crude takes it from the API gravity.', 'API Gravity~ps_api~a~35~For crude oil. With the other liquids it is pale and does not count.',
'Viscosity~ps_mu~u~5~At pumping temperature: cold oil can be ten times thicker. {{50|viscosity}} adds 4 % to the head here.', 'Temperature~ps_t~t~104~Pale: it goes into the report only. Take viscosity and vapour pressure at this temperature.',
'Vapour Pressure~ps_vp~A~2~Absolute. Oil straight from a separator is about to boil: type the separator pressure, absolute.', 'Suction Pressure~ps_ps~p~50~On the liquid in the tank or vessel. An open tank is 0.', 'Static Head - Suction~ps_hs~~{{6.56|length|2}}~Liquid level above the pump. A pump that has to lift: type a number below 0.',
'Suction Pipe Length~ps_ls~~{{65.6|length|1}}~Keep it short: friction here takes away NPSH.', 'Discharge Pressure~ps_pd~p~300~At the end of the line, not at the pump: the page adds the friction.', 'Static Head - Discharge~ps_hd~~{{32.8|length|1}}~Height of the end of the line above the pump.', 'Discharge Pipe Length~ps_ld~~{{328|length|0}}~To the end point.',
'Pipe Size~ps_pipe~~3~Schedule 40, for both sides. Size 2 in place of 3 gives seven times the friction.', 'Pump Efficiency~ps_eff~~65 %~1 to 100 %, from the pump curve. 50 % in place of 65 % needs 30 % more power.'],
outputs: ['Flow Rate~The same rate per hour, as pump curves show it.', 'Fluid Density~Used for all heads.', 'Pipe Velocity~Between {{3|velocity|0}} and {{15|velocity|0}} is usual. Faster lines wear and eat head.', 'Reynolds Number~Below 2,300 the flow is smooth, and thick oil costs much more head.', 'Total Dynamic Head~Pressure, height and friction, with 6 % on top. The first number of the order.',
'Suction Losses, Discharge Losses~Friction with 30 % for bends and valves.', 'Power Required~At the shaft. Take the next larger motor.', 'NPSHa~Head above boiling at the pump inlet. Less than the pump asks for means noise, lost flow and a broken impeller.', 'Pump Type~Centrifugal up to {{100|viscosity}}, positive displacement above {{200|viscosity}}.', 'Est. Stages~One stage for each {{164|length|0}} of head.'],
verdicts: [],
method: ['Friction after Darcy with the Swamee-Jain factor for steel pipe. Head = pressure + height + friction, × 1.06.', 'Power = weight per second × head ÷ efficiency.'],
limits: ['One pipe size for suction and discharge. Work out a larger suction line in a second run.', 'NPSHa takes the air at sea level. On a high site the pump has less.', 'Thick liquid makes a centrifugal pump weaker than its curve. The page does not count that.'],
example: { title: 'Out of an open tank', set: PS, setup: ['The pump of the page, but **Suction** pressure {{0|pressureG}} in place of {{50|pressureG}}.'], result: ['Head {{925.7|length|1}} in place of {{781.7|length|1}}.', 'Power 33.26 kW in place of 28.09 kW.', 'NPSHa falls from {{171.5|length|1}} to {{35.7|length|1}}.'], check: FLOW },
problems: ['“… so no pump is needed”~The liquid flows by itself: suction pressure and height are enough. Check that the two pressures are not swapped.', 'The pump rattles on the job~NPSH is short. Shorten or widen the suction line, raise the tank level or lower the rate.', 'The rate goes down to little at times~The pump needs a bypass: see [[arc]].'] }] },

arc: { route: 'arc', reviewed: V, reviewedSrc: '4007e6f8', units: 'dual', keywords: ['recirculation', 'minimum flow', 'bypass', 'pump protection'],
purpose: 'A bypass valve that keeps a centrifugal pump above its minimum flow: size, pressure drop and how hard its duty is.', boldExempt: ['High', 'Medium', 'Normal'],
refs: [P610], related: ['pumpsz', 'tank'],
shots: [shot('ARC Valve Sizing: flow and pressures at the left, valve at the right', ['#av_qn', '#av_pso'])],
topics: [{ id: 'arc', title: 'Size a bypass valve', alias: ['page'],
quick: ['Take the curve of the pump: minimum flow, pressure at no flow, pressure at normal flow.', 'Type **Normal process flow** and **Minimum process flow**.', 'Type **Discharge at shutoff** and **Discharge at normal flow**. The first one is the higher.', 'Type **Bypass return**: the pressure where the bypass ends, mostly the suction tank.',
'Read **Recommended Valve** and **Protection Severity**. **High** asks for a valve that drops the pressure in steps.'],
inputs: ['Normal process flow~av_qn~Q~5000~The usual rate. It only has to be above the minimum; it does not change the valve.', 'Minimum process flow~av_qmin~Q~500~From the data sheet of the pump, often 20 to 30 % of its best flow. It sets the size: {{1000|liquidRate}} needs the next one.',
'API Gravity~av_api~a~35~Pale: it goes into the report only.', 'Discharge at shutoff~av_pso~p~500~Pump running against a closed valve. {{400|pressureG}} in place of {{500|pressureG}} takes {{60|pressure}} off the bypass.', 'Discharge at normal flow~av_pdn~p~350~From the curve at the normal rate.',
'Bypass return~av_ret~p~50~A return into a vessel under pressure is easier on the valve: at {{300|pressureG}} the duty is Medium, at {{380|pressureG}} Normal.'],
outputs: ['Recirc Flow~The minimum flow, all of it through the bypass.', 'Bypass ΔP~Discharge pressure at minimum flow less the return pressure.', 'P discharge @ Q min~Estimated: 60 % of the way from normal to shutoff. Check it on your curve.', 'Protection Severity~Normal up to {{80|pressure}}, Medium up to {{150|pressure}}, High above. High wears a simple valve out.', 'Recommended Valve~The smallest size that passes the flow. “Exceeds range” means more than {{19624|liquidRate|0}}.'],
verdicts: [],
method: ['The size comes from a table of usual capacities by the bypass flow alone. The severity comes from the pressure drop.'],
limits: ['Not the table of a maker: ask him with these numbers.', 'Liquid that boils when the pressure drops needs a special trim. The page does not look at that.', 'A pump of the displacement type needs a relief valve, not this one.'],
example: { title: 'The pump the page opens with', set: AV, setup: ['Minimum {{500|liquidRate}}, {{500|pressureG}} at shutoff, {{350|pressureG}} at normal flow, return {{50|pressureG}}.'], result: ['{{440|pressureG}} at minimum flow, so {{390|pressure}} over the bypass: High.', 'Recommended valve “1.5"”.'], check: FLOW },
problems: ['“Shutoff discharge pressure must be ≥ …”~The two pressures of the pump are swapped.', '“Min process flow cannot exceed normal flow”~The two flows are swapped, or the pump is too large for this rate.', 'No curve at hand~Ask the maker with the number on the plate of the pump. The minimum flow cannot be guessed safely.'] }] },

aircomp: { route: 'aircomp', reviewed: V, reviewedSrc: 'bbd63608', units: 'dual', keywords: ['instrument air', 'receiver', 'compressor', 'SCFM', 'utility air'],
purpose: 'Capacity, type and receiver of an air compressor for instruments and tools on a well test.',
refs: [{ std: 'ISO 8573-1', note: 'air purity' }], related: ['esdhi', 'cheminj', 'gensz'],
shots: [shot('Air Compressor: demand and duty at the left, compressor at the right', ['#ac_q', '#ac_duty'])],
topics: [{ id: 'aircomp', title: 'Size an air compressor', alias: ['page'],
quick: ['Add up the air of all that runs at the same time: controllers, valves, pilots, pumps, tools.', 'Type the sum into **Air Flow**.', 'Pick **Duty Pattern** and **Application**. Controllers and shutdown panels are **Instrument Air**.', 'Read **Selected Capacity**, **Receiver Volume** and **Compressor Type**.', 'Look at the plate of the compressor: it must give this rate at your pressure.'],
inputs: ['Air Flow~ac_q~~{{150|airFlow}}~All users together at standard conditions. An air-driven pump or a tool takes more than all controllers.', 'Required Pressure~ac_p~p~100~Pale: it goes into the report only. Compare it with the plate yourself.',
'Duty Pattern~ac_duty~~Continuous~It counts only between {{15|airFlow}} and {{30|airFlow}}: there continuous instrument air gets a screw compressor.', 'Application~ac_app~~Instrument Air~Instrument air has to be dry and clean: add a dryer and a filter.', 'Oil-free~ac_of~~No~Yes adds “Oil-Free” to the type. Air to breathe needs its own approved compressor.'],
outputs: ['Selected Capacity~Your demand and 10 % more, rounded up.', 'Daily Capacity~The same over 24 hours.', 'Receiver Volume~5 US gallons for each SCFM of capacity. It smooths the pressure.', 'Compressor Type~Screw above {{30|airFlow}}, or above {{15|airFlow}} for continuous instrument air. Else a piston machine.'],
verdicts: [],
method: ['Capacity = demand × 1.1. Receiver and type are rules of thumb, shown beside the result.'],
limits: ['The page does not check pressure, power or cooling.', 'Heat and height cost capacity: ask for the rate at your site.', 'The receiver is not a reserve for the shutdown system. That one needs its own bottles or tank.'],
example: { title: 'A small set of controllers', set: AC, setup: ['{{20|airFlow}} of instrument air, intermittent.'], result: ['Capacity {{22|airFlow}}, receiver 110 US gallons (416 L), Reciprocating.', 'Continuous in place of intermittent: Rotary Screw.'], check: FLOW },
problems: ['The pressure drops when a pump starts~Put a second receiver close to the pump, or take more capacity.', 'You do not know the demand~Take it from the data sheets. An air pump has a curve: read the air at its rate and pressure.', 'Water in the lines~Drain the receiver every shift and check the dryer.'] }] }
} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js and tests/help-topics.test.js */ })();
