// Help topics (docs/UI-PLAN.md 6.1, 6.3): Flare Simulation (two tabs and the picture), PRV / Relief Sizing (four tabs), Flame Arrestor. Rows: topicOf() in 49-calc-help.js.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-flare', routes: ['flare', 'prv', 'flamearr'], build: function () {
var V = 'v6.6';
function flow(n) { return { kind: 'flow', name: n }; }
function set(d, o) { return Object.assign({}, d, o); }
// lengths in m, speeds in m/s, °C: as the page stores them
var FL = { fl_flow: 10, fl_nhv: 1000, fl_mw: 20, fl_eff: 98, fl_H: 30, fl_D: 0.5, fl_W: 5, fl_Wd: 0, fl_Ta: 25, fl_F: 0.2, fl_tau: 1, fl_eta: 0, fl_ambN: 60 };
var PG = { pg_ps: 250, pg_op: '10', pg_pb: 30, pg_t: 300, pg_mw: 28.97, pg_k: 1.4, pg_z: 1, pg_w: 50000, pg_vtype: 'conv', pg_rd: 'no' };
var PS = { ps_ps: 500, ps_op: '10', ps_pb: 50, ps_type: 'sat', ps_t: 500, ps_w: 10000, ps_vtype: 'conv', ps_rd: 'no' };
var PL = { pl_ps: 300, pl_op: '10', pl_pb: 30, pl_q: 200, pl_sg: 0.85, pl_mu: 1, pl_vtype: 'conv', pl_cert: 'yes', pl_rd: 'no' };
var PI = { pi_ps: 250, pi_id: 3.068, pi_len: 15, pi_f: 0.018, pi_el: 2, pi_gv: 1, pi_rd: 'no', pi_w: 50000, pi_rho: 1.2 };
var KC = 'A disk before the valve takes some capacity: 5 % with a certified pair, 10 % without.';
return { guides: {

flare: { route: 'flare', reviewed: V, reviewedSrc: '24d51a0c', units: 'dual', keywords: ['radiation', 'exclusion zone', 'noise', 'burner', 'flame length', 'dBA', 'heat', 'stack'],
purpose: 'How far heat and noise of a flare reach: the distances for people at grade, and a picture of the zones.',
notDocumented: [{ id: 'fl_bgdel', why: 'the button Remove Image' }], refs: [{ std: 'API Standard 521', note: 'flame and radiation' }], related: ['flareghg', 'dispersion', 'prv'],
topics: [
{ id: 'rad', title: 'Radiation: where people may stand', alias: ['flare'],
quick: ['Type **Gas Flow Rate**: the highest rate that can go to the flare, not the average.', 'Type **Net heating value** and **Molecular weight** of the gas analysis, or press **Take from ▾**.', 'Type **Height** and **Diameter** of the tip, then the strongest wind you work in.',
'Read **500 Btu at grade**: inside this distance nobody stays without protection.', 'The table has the other levels. **3D**, **Side** and **Plan** draw them.'],
inputs: ['Gas Flow Rate~fl_flow~~{{10|gasRate}}~All gas to this flare. Four times the gas sends every level twice as far from the flame.', 'Net heating value~fl_nhv~~{{1000|heatingValue}}~The lower heating value of the analysis. The heat goes in step with it.',
'Molecular weight~fl_mw~~20~Of the flared gas. It counts for the noise, not for the heat.', 'Combustion efficiency~fl_eff~~98 %~Share of the gas that burns. 98 % is usual for a steady flame.',
'Height~fl_H~~{{98.4|length|1}}~Tip above the ground on which people stand. A burner near the ground: the height of its head. 0 is a tip at grade, where the heat reaches farthest.', 'Diameter~fl_D~~{{19.7|lengthSmall|1}}~Inside of the tip. A narrow tip gives a fast flame that stands upright, and much more noise.',
'Exit vel.~fl_V~~{{56.7|velocity|1}}~Worked out from the gas rate and the tip. It cannot be typed.', 'Speed~fl_W~~{{11.2|windSpeed|1}}~Wind leans the flame over and carries the heat downwind. 0 is calm.',
'From~fl_Wd~~0~Where the wind comes from, in degrees: 0 north, 90 east, 180 south, 270 west. It turns the picture, not the distances.', 'Air~fl_Ta~~{{77|temperature}}~Air temperature. It moves the exit velocity a little.',
'Fraction radiated F~fl_F~~0.2~Share of the heat that leaves as radiation. Rich gas and smoky flames have more. 0.3 in place of 0.2 sends each level 22 % further.', 'Transmissivity~fl_tau~~1.0~Share of it that the air lets through. 1 is the safe choice.',
'Level~fl_cl~~{{5000|radiation|2}}~A level of your own. Press **+ Add**: it stands in the table and the picture at once.', 'Label~fl_clbl~~Emergency short~Its name in the table, the picture and the report.'],
outputs: ['Heat release~Heat of the whole flame.', 'Flame~Its length, and its lean from the vertical.', '500 Btu at grade~Distance downwind of the stack. In Metric the tile says 1.58 kW/m². “Not reached”: this level never comes down to the ground.', '85 dBA out to, Exit Mach~Explained in [[flare#noise|Noise]].',
'At grade, from stack~For people on flat ground.', 'From flame centre~The same in all directions around the middle of the flame. Use it for a platform, a crane or a tank top.', '3,000, 2,000, 1,500, 500~In a hurry only; up to 30 s; 2 to 3 min; staying with normal work clothes. In Btu/hr/ft².'],
verdicts: [], method: ['A point source after API 521: distance = √(τ × F × heat ÷ (4π × level)), from the middle of the flame.', 'Flame length follows the heat by the curve of API 521. The lean follows from wind over exit velocity.', 'At grade the height of the flame is taken off.'],
limits: ['One steady flame on flat ground. No sunshine, no walls or water screens, no burning liquid that rains down.', 'A first figure for planning. The flare study of the site goes first.'],
example: { title: 'A clean-up at full rate on a low stack', set: set(FL, { fl_flow: 25, fl_H: 12 }), setup: ['**Gas Flow Rate** {{25|gasRate}}, **Height** {{39.4|length|1}}, all else as the page opens.'],
result: ['Heat {{1021|powerLarge|0}}, flame {{120|length}} long with a lean of 7°.', '500 Btu/hr/ft² reaches {{157|length}} from the stack, 1,500 reaches {{39|length}}. With {{98.4|length|1}} of stack the 500 falls to {{93|length}}.'], check: flow('rad') },
problems: ['Everything is “not reached”. Is the pad safe?~From the heat at grade yes, for this rate and wind. Try the highest rate and the strongest wind, then judge high places with the last column.', 'The picture has no rings on the ground~No level comes down to grade. The names on the domes say so.', 'An oil burner in place of gas~A spray flame radiates more: raise **Fraction radiated F** to 0.3 or above, and ask the burner supplier.'] },
{ id: 'noise', title: 'Noise: who needs ear protection',
quick: ['Open **Noise**.', 'Check **Gas Flow Rate**, **Diameter** and **Molecular weight**: they set the speed at the tip.', 'Steam at the tip? Type 5 to 10 under **Adjustment**. An enclosed flare: −15 to −25.', 'Read **85 dBA out to**: inside it everybody wears ear protection.', 'Press **Plan** and point at a place to read its dBA. A click pins it.'],
inputs: ['Gas Flow Rate~fl_flow~~{{10|gasRate}}~Twice the gas is 9 dB more: it burns more and leaves faster.', 'Molecular weight~fl_mw~~20~Sound is slower in a heavy gas, so the tip is louder: 28 in place of 20 gives 1.5 dB more.', 'Diameter~fl_D~~{{19.7|lengthSmall|1}}~The strongest input here. {{11.8|lengthSmall|1}} sends 85 dBA from {{330|length}} to {{838|length}}.',
'Adjustment~fl_eta~~0 dB~Added to the sound power. +8 for steam sends 85 dBA to {{767|length}}.', 'Background~fl_ambN~~60 dBA~Noise of the site without the flare. The last line of the table says where the flare falls to it: {{3413|length}} here.'],
outputs: ['85 dBA out to~Action level for a working day.', 'Exit Mach~Speed at the tip over the speed of sound of the gas. Above about 0.5 the flame may lift off: ask the flare supplier.', 'From the flare~Distance for each level, from 115 dBA to 65 dBA, then to your background noise.', 'dBA~Level at four fixed distances.', 'Sound power~Of the source. Compare it with the data sheet of the flare.'],
verdicts: [], method: ['Sound power = heat × a small share that grows with the square of the Mach number.', 'It spreads as a half sphere over the ground. The air takes 5 dB more for each {{3281|length}}.'],
limits: ['No wind, walls, hills or other machines in it.', 'A reading beside the running flare is worth more than this figure.'],
example: { title: 'A narrower tip', set: set(FL, { fl_D: 0.3 }), setup: ['**Diameter** {{11.8|lengthSmall|1}} in place of {{19.7|lengthSmall|1}}.'], result: ['Exit Mach 0.12 in place of 0.043, 85 dBA out to {{838|length}}.', 'At {{328|length}} it is 93.9 dBA in place of 85. The heat stays the same.'], check: flow('noise') },
problems: ['The camp hears the flare at night~Look at 65 and 75 dBA in the table. A wider tip or a lower rate brings most.', 'The measured level is higher~Pumps, the choke and the separator valves add to it. This page knows the flare only.'] },
{ id: 'drawing', title: 'The picture and the site drawing',
quick: ['**3D**, **Side** and **Plan** change the picture on both tabs.', 'Drag to turn or to move. After a press in the picture the wheel zooms; the buttons **+**, **−** and **⟲** do the same.', 'Press **Site drawing…**, then **Choose a picture…** for a plan or photo of the site.', 'Type its real width and height, then move it until the stack stands at 0, 0.', 'Press **Close**. The picture stays under **Side** and **Plan**.'],
inputs: ['Image Width~fl_bgW~~{{393.7|length|0}}~Real width of the whole picture on the ground. Take it from a distance you know.', 'Image Height~fl_bgH~~{{328.1|length|0}}~Real height of the whole picture. Keep the proportions, else the circles do not fit the plan.',
'Offset X~fl_bgOX~~{{-32.8|length|1}}~Left edge of the picture, east of the stack. Negative is west.', 'Offset Y~fl_bgOY~~{{-164|length|0}}~Lower edge of the picture, north of the stack. In **Side** it is the height above ground.', 'Opacity~fl_bgOp~~45 %~More shows the site better, less shows the zones better.'],
outputs: ['Circles~In **Side** the distance from the flame centre; a dot on the ground line marks where a level comes down. In **Plan** and **3D** a ring lies where the level is met on the ground. Its number is the distance from the stack. Dashed: a level of your own.', 'Compass~N is up in **Plan**. The arrow shows where the wind goes.', 'Pins~On the noise plan a click marks a place with its dBA. A double click clears all pins.'], verdicts: [],
method: ['The picture has the units of the header. **⟲** brings the whole flame and every zone into view again.', '**More ▾** copies the distances, writes them as a CSV file, or resets the view.'],
limits: ['The site picture is not stored with the project. Choose it again after a restart or another well, before you make the report.'],
example: { title: 'Turn the picture with the wind', set: set(FL, { fl_Wd: 270 }), setup: ['**From** 270: the wind comes from the west.'], result: ['In **Plan** the flame lies to the east of the stack.', 'The distances stay: 500 Btu/hr/ft² reaches {{114|length}} from the flame centre.'], check: flow('drawing') },
problems: ['The page scrolls and the picture does not zoom~Press once in the picture, then turn the wheel.', 'The zones cover the site plan~Lower levels are larger. Zoom out, or raise **Opacity**.'] }],
shots: [{ id: 'view', view: 'both', alt: 'Flare Simulation: inputs, the 3D picture and the table of distances', caption: 'The page as it opens', callouts: [{ sel: '#fl_flow', n: 1 }, { sel: '#fl_stage', n: 2 }] },
{ id: 'res', view: 'desktop', alt: 'Distances of the radiation levels', caption: 'Radiation distances', target: '#fl_rad_s' }] },

prv: { route: 'prv', reviewed: V, reviewedSrc: 'ab9ad4a0', units: 'dual', keywords: ['PSV', 'relief', 'orifice', 'chatter', 'back pressure', 'fire case', 'bellows', 'inlet loss'],
purpose: 'Orifice of a relief valve for gas, steam or liquid, and the pressure loss of the pipe in front of it.',
refs: [{ std: 'API 520 Part I', note: 'sizing' }, { std: 'API 526', note: 'orifice letters' }], related: ['sephand', 'flare', 'vessel', 'liquidline'],
topics: [
{ id: 'gas', title: 'Gas or vapour', alias: ['prv'],
quick: ['Open **Gas / vapour**. Type **Set Pressure** from the tag of the valve.', 'Choose the **Overpressure**: 10 % for one valve, 21 % for fire.', 'Type **Relieving temperature**, **Molecular Weight**, k and Z of the gas.', 'Type **Mass flow to relieve**: the worst case, such as a failed choke or a shut outlet.',
'Read the large letter: the smallest standard orifice that is enough. Its line in the table is marked.', 'Check the pipe to the valve on **Inlet line**.'],
inputs: ['Set Pressure~pg_ps~p~250~Pressure at which the valve opens, not higher than the design pressure of the vessel.', 'Overpressure~pg_op~~10 %~Rise above the set pressure while it blows. 16 %: several valves together.',
'Back Pressure~pg_pb~p~30~At the outlet of the valve while it blows, with the flare line running. Not the pressure of a quiet line.', 'Relieving temperature~pg_t~t~300~Of the gas at the valve while it blows. {{300|temperature}} in place of {{100|temperature}} needs 16 % more area.',
'Molecular Weight~pg_mw~~28.97~The field opens with air. Type that of your gas: 20 in place of 28.97 needs 20 % more area.', 'Heat ratio k~pg_k~~1.4~Cp over Cv: air 1.4, natural gas about 1.27. A lower value needs a little more area.', 'Z-factor~pg_z~~1.0~1 is the safe choice below about {{1000|pressureG}}: a smaller Z needs less area. Value from [[gaspvt]].',
'Mass flow to relieve~pg_w~~{{50000|massRate}}~All gas that can reach the vessel in the worst case. {{1|gasRate}} of gas with a weight of 20 is {{2196|massRate}}.', 'Valve Type~pg_vtype~~Conventional~Balanced bellows and pilot valves stand a high back pressure. Above 30 % of the set pressure the page lowers the capacity of a bellows valve.', 'Rupture disk upstream~pg_rd~~No~' + KC],
outputs: ['Large letter~The orifice after API 526, with its area and the area you need.', 'Flow Regime~Critical: the back pressure does not hold the gas. Subcritical, in yellow: it does, and more area is needed.', 'Relieving Pressure~Set pressure and overpressure, as absolute pressure.', 'Kb, Kc~Loss by back pressure and by the rupture disk.', 'Required Area A~Before it is rounded up to a letter.'],
verdicts: ['✗~Required area exceeds largest standard T orifice~No single standard valve is large enough. Use several valves or a special size, and check the load.', '⚠~Back pressure is~Above the overpressure a conventional valve does not open fully: take a bellows or a pilot valve. Bellows above 50 % of the set pressure: ask the maker for the factor.'], method: ['The gas equations of API 520 Part I for critical and subcritical flow, with a discharge coefficient of 0.975.', 'Gauge pressures get the [[start#units|site atmospheric pressure]].'],
limits: ['Kb comes from a straight line, and 0.95 for a certified disk is a placeholder. Use the figures of the valve maker.', 'No two-phase flow. No figure for the relief load itself.'],
example: { title: 'The gas case the page opens with', set: PG, setup: ['Air at {{300|temperature}}, **Set Pressure** {{250|pressureG}}, {{50000|massRate}}.'], result: ['L: “2.853 in²”, required “2.546 in²”. The flow is critical.', 'With {{60000|massRate}} it needs “3.056 in²”, so the letter is M.'], check: flow('gas') },
problems: ['Which load do I take?~The largest single failure: choke stuck open, outlet shut, fire. Not two at once.', 'The back pressure is refused~It is as high as the relieving pressure, so nothing flows. Check the flare line on [[flowline]].'] },
{ id: 'steam', title: 'Steam',
quick: ['Open **Steam**.', 'Type **Set Pressure**, **Overpressure** and **Back Pressure**.', 'Choose the **Steam Type**. Superheated? Type its temperature too.', 'Type **Mass flow to relieve**: all steam the boiler can make.', 'Read the large letter.'],
inputs: ['Set Pressure~ps_ps~p~500~From the tag of the valve.', 'Overpressure~ps_op~~10 %~21 % only for fire.', 'Back Pressure~ps_pb~p~50~Up to the critical flow pressure it changes nothing for a conventional or pilot valve. Above it the page refuses: size that case on **Gas / vapour** with a weight of 18.02 and k 1.135, superheated 1.3.', 'Steam Type~ps_type~~Saturated~Saturated steam is as hot as its pressure asks. Behind a superheater choose Superheated.',
'Superheat temperature~ps_t~t~500~Pale with saturated steam. {{700|temperature}} needs 16 % more area than saturated.', 'Mass flow to relieve~ps_w~~{{10000|massRate}}~Full output of the steam generator.', 'Valve Type~ps_vtype~~Conventional~As for gas.', 'Rupture disk upstream~ps_rd~~No~' + KC],
outputs: ['Large letter~Orifice, its area and the area you need.', 'Critical Flow Pressure~The highest back pressure the steam equation holds for: 58 % of the relieving pressure, superheated 55 %.', 'KSH~Correction for superheat, 1 for saturated steam.', 'KN~Correction above {{1500|pressureA}}.'],
verdicts: ['✗~Required area exceeds largest standard T orifice~As for gas.', '⚠~Back pressure is~As for gas.', '⚠~Outside the table of KSH~Ask the maker for the factor.', '⚠~this is not superheated steam~The temperature is below the boiling point at the relieving pressure. Check it, or choose Saturated.'],
method: ['The steam equation of API 520 Part I, with the superheat table read between its lines.'], limits: ['Dry steam only. Wet steam and hot water need another method.'],
example: { title: 'The steam case the page opens with', set: PS, setup: ['Saturated steam, **Set Pressure** {{500|pressureG}}, {{10000|massRate}}.'], result: ['G: required “0.353 in²”.', '{{15000|massRate}} needs “0.529 in²”: H.'], check: flow('steam') },
problems: ['The superheat temperature cannot be used~Choose Superheated under **Steam Type** first.'] },
{ id: 'liquid', title: 'Liquid',
quick: ['Open **Liquid**.', 'Type **Set Pressure**, **Overpressure** and **Back Pressure**.', 'Type **Flow rate**, **Specific gravity** and the viscosity when it flows.', 'Look at the data plate: is the valve certified for liquid? Choose it under **ASME certified**.', 'Read the large letter.'],
inputs: ['Set Pressure~pl_ps~p~300~From the tag of the valve.', 'Overpressure~pl_op~~10 %~25 % for older valves without certificate.', 'Back Pressure~pl_pb~p~30~At the outlet while it blows. It counts fully with liquid: {{100|pressureG}} needs 14 % more area.',
'Flow rate~pl_q~~{{200|liquidRateSmall}}~All the pump or the well can push in with the outlet shut.', 'Specific gravity~pl_sg~s~0.85~Water = 1, at flowing temperature.', 'Viscosity, flowing~pl_mu~u~1.0~Up to {{50|viscosity}} it changes little. {{500|viscosity}} needs 8 % more area.', 'Valve Type~pl_vtype~~Conventional~A bellows valve loses capacity above 15 % back pressure.',
'ASME certified~pl_cert~~Yes~No is the old type: at 10 % overpressure it gives only 60 % and needs much more area.', 'Rupture disk upstream~pl_rd~~No~' + KC],
outputs: ['Large letter~Orifice, its area and the area you need.', 'Equation Used~For a certified or an uncertified valve.', 'Kv~Correction for viscosity, found step by step.'],
verdicts: ['✗~Required area exceeds largest standard T orifice~As for gas.', '⚠~Back pressure is~As for gas.'], method: ['The liquid equations of API 520 Part I. Without certificate the pressure basis is 1.25 × set pressure, with the factor Kp.'], limits: ['Oil that gives off gas in the valve needs a two-phase method: this one is too small for it.'],
example: { title: 'The liquid case the page opens with', set: PL, setup: ['**Set Pressure** {{300|pressureG}}, {{200|liquidRateSmall}} of oil.'], result: ['G: required “0.43 in²”.', 'The same valve without certificate needs “0.7 in²”: H.'], check: flow('liquid') },
problems: ['The back pressure is refused~It has to be below the relieving pressure. Type both as gauge pressures.', 'Is a thermal relief valve this large?~No, it passes very little. Take its rate from [[liquidline]].'] },
{ id: 'inlet', title: 'Inlet line',
quick: ['Open **Inlet line**.', 'Type the pipe between vessel and valve: **Pipe ID**, **Pipe Length**, **90° elbows** and **Gate valves**.', 'Type the **Gas flow rate** the chosen valve passes when it is wide open.', 'Type the density at relieving pressure.', 'The loss has to stay below 3 % of the set pressure.'],
inputs: ['Set Pressure~pi_ps~p~250~The same as for the valve. It sets the limit.', 'Pipe ID~pi_id~L~3.068~Inside diameter. The strongest input: {{4.026|lengthSmall|3}} in place of {{3.068|lengthSmall|3}} cuts the loss to a third.', 'Pipe Length~pi_len~l~15~From the vessel to the valve flange.', 'Friction factor f~pi_f~~0.018~After Darcy, for clean steel. A chart after Fanning shows a quarter of it.',
'90° elbows~pi_el~~2~Standard elbows. Long ones lose half as much.', 'Gate valves~pi_gv~~1~Full bore and locked open.', 'Rupture disk in the line~pi_rd~~No~Adds almost as much as three elbows.', 'Gas flow rate~pi_w~~{{50000|massRate}}~The rated flow of the valve, not your load: it opens fully.', 'Gas density at inlet~pi_rho~~{{1.2|density|1}}~At relieving pressure and temperature, not at standard conditions. Half the density doubles the loss.'],
outputs: ['Large figure~Loss in % of the set pressure.', 'K Total~Sum of pipe, entrance and fittings.', 'Loss factors K~Table for fittings that have no field: add their loss by hand.'],
verdicts: ['✓~PASS~The loss is within 3 %.', '✗~FAIL~The valve can chatter and break. Take a wider or shorter pipe, fewer elbows, or a pilot valve that senses at the vessel.'],
method: ['Loss = K × density × speed² ÷ 2. K = f × length ÷ diameter + entrance + fittings.'], limits: ['Gas of one density: good for the small losses that are allowed.', 'The outlet line is not judged here.'],
example: { title: 'A pipe that is too narrow', set: PI, setup: ['{{15|length}} of 3-inch pipe, 2 elbows, 1 gate valve, {{50000|massRate}}.'], result: ['Loss {{18.3|pressure|1}} or 7.32 %: ✗.', 'With 4-inch pipe, **Pipe ID** {{4.026|lengthSmall|3}}, it is 2.25 %: ✓.'], check: flow('inlet') },
problems: ['It fails and the pipe cannot be changed~Take a valve that is not larger than needed, or a pilot valve with remote sensing.', 'Where do I find the density?~Take [[gaspvt]] at relieving pressure and temperature.'] }],
shots: [{ id: 'view', view: 'both', alt: 'Relief valve sizing for gas: the letter large over its results', caption: 'The page as it opens', callouts: [{ sel: '#pg_ps', n: 1 }, { sel: '#pg_w', n: 2 }] },
{ id: 'load', view: 'desktop', alt: 'Fields of the gas case', caption: 'The gas case', target: '#prv_body [data-wts-pane=gas] .wts-in' },
{ id: 'res', view: 'desktop', alt: 'Results with the orifice letter', caption: 'The orifice', target: '#pg_res .rbox' },
{ id: 'inlet', view: 'desktop', alt: 'Inlet line over the limit of 3 %', caption: 'Inlet line', target: '#pi_res .rbox', setup: [{ click: '#wts_t_prv_inlet' }] }] },

flamearr: { route: 'flamearr', reviewed: V, reviewedSrc: 'e3613185', units: 'dual', keywords: ['arrestor', 'flashback', 'vent', 'crimped ribbon', 'detonation'],
purpose: 'The smallest flame arrestor that passes your vent gas within the pressure drop you allow.',
refs: [{ std: 'ISO 16852', note: 'test and flow curve' }], related: ['tank', 'flare', 'prv'],
topics: [{ id: 'flamearr', title: 'Choose the size', alias: ['page'],
quick: ['Type **Gas flow**: the highest vent rate, also while the tank fills.', 'Type **Molecular weight**, **Operating pressure** and **Temperature** of the vent gas.', 'Choose **Place** and **Element** from the data sheet of the arrestor.', 'Type **Pressure drop allowed**: what the tank can stand less what the line takes.', 'Read the size. In the table every size with OK is enough.'],
inputs: ['Gas flow~fa_q~q~500~At standard conditions. Twice the flow gives four times the pressure drop.', 'Molecular weight~fa_mw~~18~Of the vent gas. Tank vapours are heavier: 29 in place of 18 takes the example from NPS 3 to NPS 4.', 'Operating pressure~fa_p~p~0~At the arrestor. 0 for an open vent.', 'Temperature~fa_t~t~86~Of the gas in the arrestor.',
'Place~fa_type~~End-of-Line~At the open end of the vent, or in the pipe. End of line adds the loss at the exit.', 'Element~fa_elem~~Crimped ribbon~What stops the flame. Sintered metal has nine times the loss of a ribbon.', 'Pressure drop allowed~fa_dp~P~1~An atmospheric tank stands far less than {{1|pressure}}: look at its design pressure.', 'Own loss factor K~fa_k~~~From the flow curve of the maker. A value here counts in place of the element.'],
outputs: ['Recommended~The smallest size within the limit.', 'ACFM~Gas volume per minute at the arrestor.', 'Element K used~Loss factor in the calculation, and where it comes from.', 'Table~Speed and pressure drop of NPS 2 to NPS 12.'],
verdicts: ['✗~No size up to~Put two in parallel, allow more pressure drop, or choose an element with a lower loss.'],
method: ['Pressure drop = K × density × speed² ÷ 2, with the speed in the pipe of that size.', 'The K of each element is a figure for a clean one. The fold under the results says how it was found.'],
limits: ['The flow curve of the maker goes first. ISO 16852 asks for it.', 'A dirty or wet element takes much more. Leave room and clean it.', 'Not a choice between deflagration and detonation type: that follows from the pipe run.'],
example: { title: 'The vent the page opens with', set: { fa_q: 500, fa_mw: 18, fa_p: 0, fa_t: 30, fa_type: 'eol', fa_elem: 'crimped', fa_dp: 1, fa_k: '' }, setup: ['{{500|gasRateSmall}} at the open end, {{1|pressure}} allowed.'], result: ['NPS 3 with {{0.751|pressure|2}}. NPS 2 would take {{3.645|pressure|2}}.', 'If only {{0.1|pressure|1}} is allowed it takes NPS 6.'], check: flow('page') },
problems: ['The speeds are above {{500|velocity|0}}~The size is far too small. Only the lines with OK have a meaning.', 'Own K is chosen and no result comes~Type the number under **Own loss factor K**.'] }],
shots: [{ id: 'view', view: 'both', alt: 'Flame arrestor: gas and arrestor at the left, sizes at the right', caption: 'The page as it opens', callouts: [{ sel: '#fa_q', n: 1 }, { sel: '#fa_dp', n: 2 }] },
{ id: 'res', view: 'desktop', alt: 'Recommended size and the table of sizes', caption: 'The size', target: '#fa_res .rbox' }] }
} };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-topics.test.js and tests/help-content.test.js */ })();
