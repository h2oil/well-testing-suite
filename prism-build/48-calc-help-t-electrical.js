// Help topics (docs/UI-PLAN.md 6.1, 6.3): Generator Sizing, Cable Sizing, Voltage Drop, Electrical & Pumps, Unit Conversions, Analog Signal, one topic each. Rows: topicOf() in 49-calc-help.js.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-electrical', routes: ['gensz', 'cablesz', 'vdrop', 'elec', 'units', 'analogsig'], build: function () {
var V = 'v6.6', FLOW = { kind: 'flow', name: 'page' };
var GS = { gs_nm: 50, gs_pf: 0.8, gs_v: 480, gs_mode: 'norm' };
var CS = { cs_sys: '3', cs_v: 415, cs_i: 50, cs_pf: 0.85, cs_l: 100, cs_lay: '0.75', cs_amb: 40 };
var VD = { vd_lt: 'motor', vd_sys: '3', vd_v: 415, vd_i: 80, vd_pf: 0.85, vd_l: 150, vd_mm: '16', vd_con: 'cu', vd_ins: 'xlpe' };
var EL = { el_v: 440, el_kw: 100, el_pf: 0.875, mp_d: 6.25, mp_sl: 12, mp_eff: 96, mp_spm: 54, mp_n: 2 };
var AS = { as_type: 'mA', as_val: 9.6, as_lo: 0, as_hi: 5000 };
function shot(alt, l) { return { id: 'view', view: 'both', alt: alt, caption: 'The page as it opens', callouts: l.map(function (s, i) { return { sel: s, n: i + 1 }; }) }; }
return { guides: {
gensz: { route: 'gensz', reviewed: V, reviewedSrc: 'a15d892e', units: 'none', keywords: ['generator', 'kVA', 'motor starting', 'star-delta', 'soft starter', 'VFD'],
purpose: 'The size of a generator set from the running loads and the hardest start of its motors.',
noRefs: 'Rule-of-thumb factors, shown on the page.', related: ['cablesz', 'vdrop', 'elec'],
shots: [shot('Generator Sizing: loads and motors at the left, set at the right', ['#gs_nm', '#gs_motors'])],
topics: [{ id: 'gensz', title: 'Size a generator', alias: ['page', 'motors'],
quick: ['**Loads without a motor**: the kW of lights, cabins and heaters that run together.', '**Motors**: a row for each kind with kW, start method and number. **+ Add motor** makes a row, × takes one out.', 'Type **Power Factor** and **Voltage** of the set.', 'Read **Standard Size**: this set is the one to ask for.', 'Too large? Give the biggest motor a softer start and look again.'],
inputs: ['Loads without a motor~gs_nm~~50 kW~Everything that only glows, heats or feeds electronics.', 'Power Factor~gs_pf~~0.8~Of all loads together, 0.8 with many motors. 0.9 here gives a set of 300 in place of 350 kVA.', 'Voltage~gs_v~~480 V~Between phases. It changes the current, not the size.',
'Starting Mode~gs_mode~~Normal (1.10x)~Extra on the hardest start. Conservative when starts can fall together, Aggressive when somebody controls the order.',
'Motors~~~~kW, start method and number. The plate shows the power at the shaft: divide it by the efficiency, about 0.9, to get what the set has to give. “75 hp” can be typed too.'],
outputs: ['Running Load~All loads and motors together, once they run.', 'Worst-Case Starting~The three starts that add most to the running load, at once, while the rest runs.', 'Starting-Limited Rating~A set can give 1.6 times its size for the seconds of a start.', 'Recommended~The larger of the two needs, with 20 % for growth and 10 % margin.', 'Full Load Current~At the recommended kVA, not that of the set.', 'Standard Size~The next size that is built, with its kW. Sets are built for a power factor of 0.8.', 'Rated current of the~What the set can give: for the main breaker and the cable, see [[cablesz]].', 'Starting Factors~How many times its kW a motor takes at the start.'],
verdicts: ['✗~above the largest set of the list~Run two or more sets side by side, or ask for a special build.'],
method: ['Start = kW × factor: 5 straight on the line, 2.2 star-delta, 2.5 soft starter, 1.2 with a frequency drive.', 'The hardest starts are those that add most over the running load of the motor. A large drive adds little.', 'Set = the larger of running load and start ÷ 1.6, × 1.32. The running kW × 1.32 has to fit into the kW of the set as well.'],
limits: ['An estimate. The supplier checks how far the voltage dips when the largest motor starts.', 'Hot air and height take power from the engine: ask for the size at your site.', 'No harmonics: many frequency drives need a larger set.', 'One motor row counts up to 200 alike motors.'],
example: { title: 'What a softer start saves', noLoad: 'the motors are rows of a list and would stay as they are', setup: ['50 kW, one motor of 30 kW straight on the line (DOL), two of 15 kW star-delta: the page as it opens.'], result: ['Start 365.8 kVA, recommended 301.7 kVA: a set of 350 kVA.', 'The 30 kW motor on a frequency drive (VFD): a set of 200 kVA.'], check: FLOW },
problems: ['The set is far larger than the running load~The start decides. A diesel that runs below a third of its size soots up: use soft starts.', 'A motor was taken out by mistake~Press **Undo** in the line that comes up. The motor returns to its place.', 'The lights blink when a pump starts~The set is short for the start. Start the large motors first, one after the other.'] }], boldExempt: ['Undo'] },

cablesz: { route: 'cablesz', reviewed: V, reviewedSrc: 'd0fa469d', units: 'dual', keywords: ['cable', 'ampacity', 'derating', 'copper'],
purpose: 'The smallest copper cable that carries the current in the heat of the site and loses at most 5 % of the voltage.',
refs: [{ std: 'IEC 60364-5-52; IEC 60228', note: 'derating, resistance' }], related: ['vdrop', 'elec', 'gensz'],
shots: [shot('Cable Sizing: load and run at the left, the size and its neighbours at the right', ['#cs_i', '#cs_l'])],
topics: [{ id: 'cablesz', title: 'Pick a cable', alias: ['page'],
quick: ['**Load**: pick **System** and type **Voltage**, **Load Current** and **Power Factor**. No current? Take it from [[elec]].', '**Run**: type **One-Way Length** and pick **Laying Method**.', 'Type **Ambient Temp**: the hottest hour of the day, in the sun.', 'Read **Recommended**. In the table ✗ stands at the number that rules a smaller size out.', '**All 16 sizes** shows the whole table.'],
inputs: ['System~cs_sys~~3-Phase~Motors mostly have three phases, cabins one.', 'Voltage~cs_v~~415 V~Between phases for three phases, to neutral for one.', 'Load Current~cs_i~~50 A~At full load, not the start. 80 A here needs size 35.', 'Power Factor~cs_pf~~0.85~From the plate, above 0 up to 1. It moves only the voltage drop.',
'One-Way Length~cs_l~~{{328|length|0}}~From the set to the load. The way back is already counted.', 'Laying Method~cs_lay~~Open/Ladder (1.0)~A closed duct holds the heat: Enclosed asks for size 25 in place of 16 here. In the ground: Enclosed, the temperature of the ground, and one size more, a rule of thumb.', 'Cables together~cs_grp~~1 or apart~Loaded cables that touch: with two each carries 0.80 of its current, with three 0.70. Load Current is then that of one cable.', 'Ambient Temp~cs_amb~t~104~Air around the cable. At {{122|temperature}} it takes size 25, at {{77|temperature}} size 10. Above {{140|temperature}} no size is given.'],
outputs: ['Recommended~The first size that passes both rules. “None fit”: the line under the table says how many cables do it.', 'Ampacity (A)~Current the cable may carry with this laying and heat.', 'ΔV, ΔV %~Volts lost on the way, and as a share of the voltage.', 'Status~OK, or FAIL when one of the two rules is broken.'],
verdicts: ['✗~No cable of the list fits~Set **Cables together** and type the current the line names. Or shorten the run, or raise the voltage.'],
method: ['Ampacity of PVC copper cable × factor of the laying × factor of the heat. It has to reach the load current.', 'Voltage drop with the resistance of a hot conductor and its reactance. It has to stay at 5 % or less.'],
limits: ['Copper with PVC only. For aluminium or XLPE check the drop on [[vdrop]].', 'More than three loaded cables in one bundle: lay them apart, or take the group table of the code.', 'Fuse, breaker and short circuit are not checked. An electrician signs the final choice.'],
example: { title: 'The same load in a closed duct', set: CS, setup: ['Three phases, 415 V, 50 A, {{328|length|0}}, {{104|temperature}}, Laying Method Enclosed.'], result: ['Recommended: size 25, 59 A and 1.73 % drop.', 'Open on a ladder: size 16, 61 A and 2.7 %.'], check: FLOW },
problems: ['“Ambient above 60 °C (140 °F) …”~PVC cable must not lie there. Move it out of the heat or take a cable for high temperature.', 'The motor hums and does not start~The drop at the start is too large. Check it on [[vdrop]] with the start current.', 'You have another size on the shelf~Look it up in the table: OK means that it will do.'] }] },

vdrop: { route: 'vdrop', reviewed: V, reviewedSrc: '4a3a6d6a', units: 'dual', keywords: ['voltage drop', 'XLPE', 'aluminium cable', 'long cable'],
purpose: 'Checks the voltage that a cable you already have loses on its way to the load.',
refs: [{ std: 'IEC 60228', note: 'resistance' }], related: ['cablesz', 'elec', 'gensz'],
shots: [shot('Voltage Drop: load and cable at the left, drop and limit at the right', ['#vd_lt', '#vd_mm'])],
topics: [{ id: 'vdrop', title: 'Check a cable', alias: ['page'],
quick: ['Pick **Load Type**: a motor may lose 5 %, instruments and computers 3 %.', 'Pick **System** and type **Voltage**, **Load Current** and **Power Factor**.', 'Type **One-Way Length** and pick **Cable Size**, **Conductor** and **Insulation** as printed on the cable.', 'Read **Status** and **Receiving End Voltage**.', 'Motor? Type its start current too, about 7 times the full load, and look at the end voltage.'],
inputs: ['Load Type~vd_lt~~Motor / Power~Sets the limit, nothing else.', 'System~vd_sys~~3-Phase~The same current loses 15 % more volts on one phase.', 'Voltage~vd_v~~415 V~At the start of the cable. At 230 V the same loss is 4.17 % in place of 2.31 %.', 'Load Current~vd_i~~80 A~The drop goes with it: twice the current, twice the loss.', 'Power Factor~vd_pf~~0.85~Above 0 up to 1. In thin cable a higher one loses more volts.',
'One-Way Length~vd_l~~{{492|length|0}}~To the load; the way back is counted. Twice the length, twice the loss. Count the cable left on the drum too.', 'Cable Size~vd_mm~~50~Copper cross-section per conductor, printed on the sheath. Size 25 here loses 4.16 %, size 16 6.48 %.', 'Conductor~vd_con~~Copper~Aluminium of this size loses 3.71 %. It starts at size 10.', 'Insulation~vd_ins~~XLPE~It sets how hot the conductor may run: PVC is cooler, so it loses a little less, 2.18 %.'],
outputs: ['Voltage Drop~Volts lost on the way.', 'Drop %~Against the limit of the load type.', 'Receiving End Voltage~What the load gets. Compare it with its plate.', 'Status~Of the voltage drop: OK up to the limit, WARNING up to a quarter over it, NOT OK above.'],
verdicts: ['⚠~Cable overloaded~The drop may be fine, but the cable gets too hot. Pick the size on [[cablesz]].', '✓~is inside the limit~The cable will do for the voltage. Its current is checked on [[cablesz]].', '⚠~just over the limit~Take the next larger cable. For a short job watch the end voltage under load.', '✗~is over the limit~Take a larger cable, a shorter way or a higher voltage.', '⚠~cable carries even in free air~The cable would overheat, whatever the drop is. Pick the size on [[cablesz]]. A start current lasts seconds: there the line does not count.'],
method: ['Drop = current × length × (resistance × power factor + reactance × sine). Times √3 for three phases, times 2 for one.', 'Resistance of the standard conductor, taken up to the temperature the insulation allows.'],
limits: ['Only a current far above the cable is named. Whether it carries your current in its heat and laying is checked on [[cablesz]].', 'The load is taken at the end of the cable, nothing in between.', 'The conductor is taken as hot as it may be. A cool cable loses a little less.'],
example: { title: 'A cable that is too thin', set: VD, setup: ['The page as it opens, but size 16 in place of 50.'], result: ['26.89 V or 6.48 %: ✗ over the limit of 5 %.', 'Size 25: 4.16 %, ✓.', 'Size 50 with a start current of 560 A: 16.18 %, 347.8 V are left.'], check: FLOW },
problems: ['“Aluminium conductors are not tabulated below 10 …”~There is no such cable for power. Pick copper or a larger size.', 'The motor gets hot although the drop is inside the limit~Measure the voltage at the motor under load, and the current in all three phases.', 'Two cables lie side by side~Type half the current.'] }] },

elec: { route: 'elec', reviewed: V, reviewedSrc: 'ca0fe369', units: 'dual', keywords: ['motor current', 'HP', 'kW', 'mud pump', 'triplex', 'strokes per barrel', 'BPM'],
purpose: 'Current of a three-phase motor, kW and horsepower, and the output of a triplex mud pump per stroke and per minute.',
noRefs: 'Standard formulas.', related: ['cablesz', 'vdrop', 'gensz', 'bottomsup'],
shots: [shot('Electrical and Pumps: motor current, kW and HP, mud pump', ['#el_v', '#mp_d'])],
topics: [{ id: 'elec', title: 'Motor and mud pump', alias: ['page', 'motor', 'kwhp', 'mudpump'],
quick: ['Motor: type **Supply Voltage**, **Power Rating** and **Power Factor** of the plate, read **Full Load Current**.', 'Take the current to [[cablesz]] for the cable.', '**Kilowatts** or **Horsepower**: type one, the other follows.', 'Mud pump: type **Liner Diameter**, **Stroke Length** and **Volumetric efficiency**.',
'Type **Strokes Per Minute** and **Number of Pumps**, read **Flow Rate (BPM)**.', '**Strokes per Barrel** tells the strokes for any volume you want to pump. The report holds the calculators you used.'],
inputs: ['Supply Voltage~el_v~~440 V~Between phases. 220 V doubles the current.', 'Power Rating~el_kw~~100 kW~The plate shows the power at the shaft. Divide it by the efficiency, about 0.93, to get the true current.', 'Power Factor~el_pf~~0.875~From the plate, above 0 up to 1. 0.8 adds 9 % to the current.',
'Kilowatts~el_kw2~~100~An entry writes the horsepower under it.', 'Horsepower~el_hp~~134~An entry writes the kilowatts. 1 HP is 0.7457 kW; the metric horsepower is a little smaller. “50 kW” can be typed too.', 'Liner Diameter~mp_d~L~6.25~Of the liner that is in the pump today. {{6|lengthSmall}} in place of {{6.25|lengthSmall}} pumps 8 % less.', 'Stroke Length~mp_sl~L~12~From the plate of the pump.',
'Volumetric efficiency~mp_eff~~96 %~1 to 100 %. Measure it: pump into a tank and count the strokes.', 'Strokes Per Minute~mp_spm~~54~Of one pump.', 'Number of Pumps~mp_n~~2~1 to 6 alike pumps at the same strokes.'],
outputs: ['Full Load Current~For cable and overload relay. The line under it reminds you that a plate shows shaft power.', 'Startup Current~About seven times that, for some seconds. For fuses, breaker and generator.', 'Displacement/Stroke~Of one pump, all three cylinders.', 'Strokes per Barrel~Volume to pump × this number = strokes on the counter. In Metric per cubic metre.', 'Flow Rate~All pumps together, in two units.'],
verdicts: [],
method: ['Current = kW × 1000 ÷ (√3 × volts × power factor).', 'Pump: three times the area of the liner × stroke × efficiency.'],
limits: ['The motor has three phases.', 'The pump is a triplex that pumps with one side of the piston. A duplex needs another formula.', 'Seven times at the start is a usual value; the plate or data sheet has the true one.'],
example: { title: 'The motor and the pumps of the page', set: EL, calc: 'calcMudPump', setup: ['100 kW at 440 V and 0.875. Two pumps, liner {{6.25|lengthSmall}}, stroke {{12|lengthSmall}}, 96 %, 54 strokes a minute.'], result: ['150 A, and about 1,050 A at the start.', '4.59 US gallons a stroke, 9.2 strokes per barrel, together 11.8 barrels a minute.'], check: FLOW },
problems: ['The clamp meter shows more than the page~The plate shows shaft power: divide by the efficiency. Then check the voltage under load.', 'The strokes do not match the volume in the tank~The efficiency is too high, or a valve in the pump leaks.', 'For the time of a circulation~Take the rate to [[bottomsup]].'] }] },

units: { route: 'units', reviewed: V, reviewedSrc: '16d4fc9c', units: 'none', keywords: ['convert', 'psi to bar', 'Sm3', 'MMSCF', 'API to SG'],
notDocumented: [{ pattern: '^uc_(from|to)$', why: 'the unlabelled unit lists beside From and To' }],
purpose: 'Turns a value into every other unit of its kind: rates, pressure, temperature, length, density and more.',
noRefs: 'Fixed factors.', related: ['analogsig', 'gaspvt', 'chokecnv'],
shots: [shot('Unit Conversions: kinds on top, value and unit, the reference table', ['#pgBody .tabs', '#uc_val'])],
topics: [{ id: 'units', title: 'Convert a value', alias: ['page'],
quick: ['Pick the kind of value on top, for example **Pressure**.', 'Type the number in **From** and choose its unit beside it. Or type both, “150 bar”, and press Enter.', 'Choose the unit you want beside **To**, or read all of them in **Quick Reference**.', 'Press a line of **Quick Reference** to copy its number.', 'The button ⇄ swaps the two units.'],
inputs: ['From~uc_val~~~A number, or a number with its unit. A unit of another kind opens that kind. An emptied field gets its number back.', '⇄~~~~Swaps the two units and takes the result as the new value.', 'To~uc_res~~~The result. It cannot be typed.'],
outputs: ['Quick Reference~The value in every other unit of the kind. A dash means that it makes no sense there, for example below absolute zero.', 'Basis~Under the table, where the unit needs one: the temperature and pressure of a standard volume, or of a water column.'],
verdicts: [],
method: ['Fixed factors, shown with six decimals. Temperature and density go through their formulas.'],
limits: ['Pressure is converted as a number: gauge stays gauge and absolute stays absolute. The atmosphere is not added.', 'The gas volumes are for an ideal gas between their base conditions.', 'The Field and Metric button does not change this page.'],
example: { title: 'A gas rate', noLoad: 'the unit lists beside the field belong to the open kind: on Pressure 1000 would be psi', setup: ['1000 SCF/D.'], result: ['28.316847 Sm3/d, but 26.791218 Nm3/d: the normal cubic metre is counted at zero degrees.'], check: FLOW },
problems: ['Do I need this page at all?~In most number fields you can type another unit at once, for example “150 bar” in a psig field: see [[start#units|Units]].', 'Two reports have different gas volumes for one meter~Compare the base conditions in the line under the table first.', '“The clipboard is not open to this page”~Your browser does not let the page copy. Mark the number and copy it by hand.'] }] },

analogsig: { route: 'analogsig', reviewed: V, reviewedSrc: 'cabbba65', units: 'none', keywords: ['4-20 mA', '0-10 V', 'NAMUR', 'transmitter', 'loop', 'scaling'],
purpose: 'Turns a loop current or a voltage into the process value, and back, for the range of a transmitter.',
refs: [{ std: 'NAMUR NE 43', note: 'signal levels' }], related: ['modbus', 'units'],
shots: [shot('Analog Signal: signal and range at the left, all four values at the right', ['#as_type', '#as_lo'])],
topics: [{ id: 'analogsig', title: 'Check a loop', alias: ['page'],
quick: ['Pick **Input Type**: what you have, a current, a voltage or a process value.', 'Type it into **Input Value**.', 'Type **Low end** and **High end**: the range set in the transmitter, in its own unit.', 'Read **Process Value**, or with a process value the **Current (mA)** the loop has to carry.', 'Compare with the screen of the data system. If they differ, one of the two has another range.'],
inputs: ['Input Type~as_type~~mA (4-20)~Take mA for a reading in the loop. Take Process Value to know what a calibrator has to send.', 'Input Value~as_val~~12~In mA, in volts, or in the unit of the transmitter. “12 mA” can be typed as well.', 'Low end~as_lo~~0~The value at 4 mA or 0 V. It is not always 0: a temperature transmitter may start below it.', 'High end~as_hi~~100~The value at 20 mA or 10 V, from the label or the set-up of the transmitter.'],
outputs: ['Current (mA)~In the loop.', 'Voltage~On an output of 0 to 10 V.', 'Process Value~In the unit of the range.', 'Percentage~Place in the range: 0 at the low end, 100 at the high end.'],
verdicts: ['✗~failure band~The transmitter reports a fault, or the loop is broken or shorted. Check supply, wires and sensor.', '✗~outside the NAMUR NE 43 measuring range~The value is not a measurement any more. Check range and sensor.', '⚠~outside the calibrated~The process is beyond the range. Take a transmitter with a wider one, or set it again.'],
method: ['A straight line: 4 mA or 0 V is the low end, 20 mA or 10 V the high end.', 'By NAMUR NE 43 a live transmitter stays between 3.8 and 20.5 mA. It says fault at 3.6 or less and at 21 or more.'],
limits: ['Linear signals only. A flow transmitter without its own root needs the square root first.', 'A signal of 1 to 5 V is a loop over 250 ohm: divide the volts by 0.25 and type mA.', 'The fault levels are judged for mA only.'],
example: { title: 'A pressure transmitter', set: AS, setup: ['9.6 mA in the loop, transmitter set from 0 to 5000.'], result: ['Process value 1,750, that is 35 % of the range. On a voltage output 3.5 V.', 'Back: Process Value 1750 gives 9.6 mA.'], check: FLOW },
problems: ['“Hi range must differ from Lo range”~The two ends are the same. Look them up on the label of the transmitter.', 'The screen of the data system shows another value~Its scaling is not the range of the transmitter. For our own live data see [[modbus]].', 'The reading stands still at 4 mA~The process is at the low end, or the valve to the transmitter is shut.'] }] }
} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js and tests/help-topics.test.js */ })();
