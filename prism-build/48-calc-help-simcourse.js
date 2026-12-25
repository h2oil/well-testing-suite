// Help: simulator course + field scenarios; checked by tests/help-course.test.js. EQ: sim-equip only.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
    G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
    G.WTS_helpContent.factories.push({ group: 'simcourse', routes: [], build: function () {
    var BASE = 'Base set-up: **Restore full rig-up** on **Set-up**, default values, **Start ▾**, **At steady flow**, then **Alarms and events ▸**, **Ack all**.';
    var DEF = { wts_Pwh: 3000, wts_Twh: 180, wts_Qg: 10, wts_Qo: 1000, wts_Qw: 200, wts_bean: 32, wts_bypass: '0', wts_Psep: 150, wts_Psurge: 25 };
    var course = [
        { id: 'ex1', title: 'Normal test: line up, stabilise and read the spread', keywords: ['critical flow', 'set point', 'reading'],
            goal: 'Find every reading of a normal test and explain why the choke is in critical flow.',
            setup: [BASE, 'Select **2D**: the P&ID is the clearest view on a projector.'],
            steps: ['Check that the test runs at **×10**: the line under the picture says **RUNNING**.', 'Read the live values under the ten values on top: **WHP**, **Bean** (in and out), **Sep P**, then **Gas**, **Oil**, **Water**, **GOR** and **Water cut**. The surge tank stands in the line under the picture.',
            'Open the CK-101 card: **Regime**, **Downstream P**, **Capacity**, **J-T ΔT**.',
            'On the V-101 card select **+** twice next to **PCV-101 SP** ({{160|pressureG}}); watch **Setpoint** ramp.',
            'Follow **Trends & log** for 10 minutes of test time, then set the SP back to {{150|pressureG}}.'],
            observe: ['Choke outlet about {{158|pressureG}} against {{2999|pressureG}} at the inlet: P2/P1 0.057, far below 0.55: **Critical**.',
            'Capacity {{15.14|gasRate}} for {{10|gasRate}} asked: the bean is not limiting.', 'J-T cooling about {{54|tempDelta}}: choke outlet about {{126|temperature}}, heater outlet {{150|temperature}}.',
            'The set point ramps at about {{2|pressure}} per second and the separator pressure follows it.'],
            questions: ['Why does a separator set point of {{160|pressureG}} not change the gas rate?', 'What is the choke ΔP, and where does most of the cooling happen?', 'Which reading warns you that the bean is near its limit?'],
            answers: ['In critical flow the rate does not depend on the back pressure (P2/P1 stays below about 0.55).', 'About {{2842|pressure}}. Most of the cooling is J-T across the choke.',
            '**Capacity** on the CK-101 card, and the choke capacity bar, against the gas rate.'],
            blocks: [{ h: 'How the simulator works' },
            'A dynamic replay around a steady calculation: wellhead to choke, the choke outlet worked back from the separator pressure, **Sep P**.',
            'The rates are inputs. The bean is checked against the gas only; too small, and all rates are cut alike. Values typed on top wait, yellow, until **Enter**. On **Set-up** a value counts when you leave its field.',
            'Practise line-ups, levels, alarms, ESD, gauging, upsets, hydrates; it does not predict a well.',
            'On a phone, Start, Rig-up, Upsets and View are in the **More** menu, and seven of the ten values behind **All 10 values ▾**.',
            { details: { summary: 'Using this course with a crew', body: ['Self-paced, or run by a trainer (2D on a projector) with the trainer notes and worksheets. Questions: {{email}}.'] } }],
            form: DEF, trainer: { duration: '20–30 minutes.', fault: 'None. Ask the crew to call out each reading as on a real job.',
            good: 'Reads WHP, choke in and out, separator pressure against SP, levels and rates unaided; explains critical flow.',
            mistakes: ['Expecting the rate to change with the separator pressure.', 'Taking the choke upstream pressure for the wellhead pressure.'],
            debrief: ['What would make this choke go subcritical?', 'Which readings would you log every 15 minutes?', 'Where would you look first if GOR jumped?'] } },
        { id: 'ex2', title: 'Choke capacity and bean selection', keywords: ['bean', 'CHOKE_LIMIT', 'capacity', 'flow-limited'],
            goal: 'See what happens when the bean is too small for the gas rate, and size it back.', setup: [BASE],
            steps: ['Type {{14|gasRate}} under **Gas** and press **Enter**; open the CK-101 card.', 'Select **−** once: the bean goes to 30/64.', 'Open **Alarms and events ▸**. Watch CHOKE_LIMIT and the readings of **Gas**, **Oil** and **Water** on top.',
            'Select **−** again (28/64) and read **Capacity**.', 'Select **+** until the alarm clears (32/64), then once more (34/64): it stays clear.'],
            observe: ['On 30/64 the capacity is {{13.3|gasRate}}: CK-101 raises CHOKE_LIMIT and gas, oil and water are all cut by about 5 %.',
            'Capacity follows the bean area: 15.14 × (30/32)² ≈ 13.3.', 'The design warnings under the alarms say “Choke is flow-limited — bean 30/64”.'],
            questions: ['What capacity do you expect on 28/64?', 'Why does the oil rate fall when only the gas capacity is short?', 'Can this check limit a liquid-only flow?'],
            answers: ['15.14 × (28/32)² ≈ {{11.59|gasRate}}.', 'The model scales the whole stream to the gas capacity.', 'No. The check compares the gas rate only, so the bean never limits a liquid rate.'],
            form: DEF, trainer: { duration: '15–20 minutes.', fault: 'Variant: type 28 under **Bean** beforehand; the trainee finds CHOKE_LIMIT and diagnoses it.',
            good: 'Reads Capacity against the gas rate and clears the alarm with the smallest bean that passes it.',
            mistakes: ['Raising the bean far past the need.', 'Thinking the liquid rate sets the bean.'],
            debrief: ['How do you size a bean before the test?', 'What does a flow-limited choke do to the test data?', 'What else changes on a larger bean?'] } },
        { id: 'ex3', title: 'Clean-up: unload the cushion to the burner (V-101 out)', keywords: ['cushion', 'burner', 'clean-up', 'unload', 'bypass'],
            goal: 'Unload the completion cushion straight to the burner boom, then go through the separator.',
            setup: ['Base set-up as in exercise 1.'],
            steps: ['Follow [[fs#FS-1|FS-1]]: V-101 out to the **Burner / flare line**, then **Start ▾**, **With a cushion…**, **×60**.',
            'Variant: V-101 in, start the cushion again. Variant 2: **Surge tank T-201** ([[fs#FS-5|FS-5]]).'],
            observe: ['WHP rises by itself as the column unloads; the choke outlet stays near {{5|pressureG}}.', 'CUSH_BURNER while cushion liquid goes to the burner.',
            'Breakthrough about 41 minutes after the start, then the tail; done after about 3.2 hours with {{50|volume}} recovered.', 'Variant: CUSH_DUMP, LAHH-101 and carry-over within 5 minutes. Variant 2: the water goes on to T-301; PSHH-201 after breakthrough.'],
            questions: ['Where do the flowing wellhead pressure and the production-line pressure go?', 'Why does WHP rise while the cushion unloads?', 'Why warm the heater before breakthrough?', 'Why does V-101 flood in the variant?'],
            answers: ['FWHP under **WHP**; line pressure in **Line P** (V-101 out) or **Sep P** (V-101 in).', 'The cushion column in the tubing gets shorter, so less of the shut-in pressure is lost to its head.',
            'At breakthrough the gas flows again and cools across the choke: a cold heater gives hydrate alarms.', 'Its water dump passes about {{790|liquidRate}}, less than the {{1500|liquidRate}} unload rate.'],
            form: DEF, trainer: { duration: '30–40 minutes.', fault: 'None at first. Variant: bean 12/64 and a low gas rate, and let the trainee find CUSH_LIMIT.',
            good: 'Sets the destination first, warns the burner crew (CUSH_BURNER), warms the heater before breakthrough, goes through V-101 only on clean returns.',
            mistakes: ['Putting the production or flowing pressure in Sep P.', 'Unloading through V-101 faster than its water dump.', 'Sending an oil or diesel cushion to the burner without a plan.'],
            debrief: ['What is the real back pressure of your burner line?', 'What tells you the cushion is out?', 'When is it time to go through the separator?'] } },
        { id: 'ex4', title: 'Separator upset: dump valve failure', keywords: ['LCV-102', 'LSHH', 'dump valve', 'upset', 'trip'],
            goal: 'Recognise a dump valve that does not open, act before the trip, and restart after it.', setup: [BASE],
            steps: ['Run at **×10** for about 10 minutes of test time.', 'The trainer sets **Upsets → LCV-102 stuck closed**.', 'Watch the V-101 card: **Oil bucket** rises, **Oil dump** stays at 0.',
            'At LAH-102 decide: cut the rate or shut in with **ESD** before LSHH-102.', 'After the trip select **Reset ESD**. It is refused while LSHH-102 is active.',
            'Clear the fault (select it again), wait for the bucket to fall, **Ack all**, then **Reset ESD**.'],
            observe: ['LAH-102 about 3 minutes after the fault; LSHH-102 trips the ESD less than a minute later.', 'The ESD button tooltip lists the active trips that block the reset.', 'The record on **Trends & log** has the fault, the alarms, the trip and the reset.'],
            questions: ['Which reading showed the cause before any alarm?', 'Why is the reset refused?', 'What would a stuck-closed LCV-101 look like?'],
            answers: ['Oil dump at 0 while the bucket level rises.', 'A trip alarm is still active; the ESD resets only when every trip has cleared.', 'The interface rises to LAHH-101 and water carries over the weir; it does not trip the ESD.'],
            form: DEF, trainer: { duration: '20 minutes.', fault: 'At about 10 minutes of test time: **Upsets → LCV-102 stuck closed**, with the projector blanked.',
            good: 'Spots Oil dump at 0, names LCV-102, shuts in under control and resets in the right order.',
            mistakes: ['Acknowledging alarms without reading them.', 'Trying Reset ESD again and again.'],
            debrief: ['What would you check on a real LCV-102?', 'How long did you have between LAH and LSHH?', 'What does a trip cost the test?'] } },
        { id: 'ex5', title: 'ESD and restart', keywords: ['ESD', 'SDV-101', 'shut-in', 'restart', 'build-up'],
            goal: 'Shut in with the ESD, watch the wellhead pressure build and bring the well back.', setup: [BASE],
            steps: ['At steady flow press **ESD** in the tool row and confirm.', 'Open the SDV-101 card and watch **Travel**.', 'Watch the reading of **WHP** for 5 minutes of test time.',
            'Select **Reset ESD**.', 'Watch the flow return and the alarms during the start-up.'],
            observe: ['SDV-101 closes in 5 seconds and opens in 15 seconds.', 'WHP builds toward 1.2 × the flowing WHP (time constant 300 seconds): about {{3300|pressureG}} after 5 minutes.',
            'After the reset, low alarms are held off for a 180-second start-up grace.'],
            questions: ['Why does WHP rise after the shut-in?', 'Why are low-pressure and low-level alarms held off after the reset?', 'What do you check before you reopen a real well?'],
            answers: ['The well keeps feeding the tubing, so pressure builds toward the shut-in pressure.', 'Levels and pressures need time to come back; without the grace they would alarm at every start.',
            'The cause is cleared, the line-up is right and the downstream pressure is ready.'],
            form: DEF, trainer: { duration: '15 minutes.', fault: 'None, or trip the ESD yourself at an unexpected time and ask for the restart.',
            good: 'Confirms SDV-101 is shut, logs the shut-in pressure and restarts in order.',
            mistakes: ['Resetting before reading the cause.', 'Expecting full flow at once after the reset.'],
            debrief: ['What would the build-up tell a reservoir engineer?', 'Which trips should never be reset from the panel?', 'What is the order of a restart on your spread?'] } },
        { id: 'ex6', title: 'Tank gauging and batch rates', keywords: ['gauge tank', 'batch', 'shrinkage', 'T-301', 'P-201'],
            goal: 'Read a gauge tank batch and compare it with the separator meter.',
            setup: [BASE],
            steps: ['Run at **×60** for about 2 hours of test time.', 'Open the T-301 card. Watch T-301A fill to 90 %, then the inlet change to B.',
            'Watch A go to SETTLING, then DRAINING through P-201.', 'Read **Last batch**, **BS&W** and **Shrinkage**, and the batch entry in **Alarms and events ▸**, **Events**.',
            'Variant: the trainer sets **Upsets → P-201 failed (gauge tank pump)**; run on to LAH-301 and LSHH-301.'],
            observe: ['The first batch closes after about 1.1 hours at the default rates and settles for 10 minutes.', 'Gas flashes off in the tanks (shrinkage), but LCV-201 transfers in bursts: a batch can read above the meter.',
            'LSHH-301 shuts the LCV-201 transfer but does not trip the ESD.'],
            questions: ['Why do the tank and the meter disagree?', 'Why wait before you gauge?', 'What happens to the separator when T-301 is full?'],
            answers: ['The meter reads live oil at separator conditions; the tank holds stock-tank oil after flash.', 'Gas and water need time to separate before a dip or a strap is taken.',
            'LCV-201 stops; the surge tank then fills, so watch its level.'],
            form: DEF, trainer: { duration: '30 minutes.', fault: 'Variant: after the first batch, **Upsets → P-201 failed (gauge tank pump)**.',
            good: 'Reads the batch and explains shrinkage; with P-201 failed, plans the next tank before LSHH-301.',
            mistakes: ['Gauging a tank that is still settling.', 'Reporting the meter rate as the tank rate.'],
            debrief: ['How do you correct a tank batch to standard conditions?', 'What makes the meter factor drift?', 'What do you do with no pump?'] } },
        { id: 'ex7', title: 'Surge tank operation', keywords: ['surge tank', 'T-201', 'LCV-201', 'divert', 'low ΔP'],
            goal: 'Run the surge tank transfer, change compartments safely and spot a transfer problem.',
            setup: [BASE],
            steps: ['Open the T-201 card. Read **Level (A+B)**, **Pressure**, **Transfer** and **Transfer ΔP**.',
            'Under **Inlet** A fills while LCV-201 draws B down; auto-divert swaps at 80 %. By hand select B, then A at once: A stays open until B is open (open new, then close old).',
            'The trainer sets **Upsets → LCV-201 stuck closed (surge transfer)**; watch the level and **Time to HH**.', 'Clear the fault before LSHH-201, or watch it trip the ESD.',
            'Hold the test, on **Set-up** type **Pressure** {{2|pressureG||imp}} for T-201, **Start ▾**, **At steady flow**, let it run, watch **Transfer ΔP** (lowering it by {{23|pressure||imp}} while running trips PSHH-201).'],
            observe: ['LCV-201 has no pump: it transfers on the surge tank pressure plus the liquid head.', 'With LCV-201 stuck closed, LSHH-201 trips the ESD about an hour later at the default rates.',
            'At {{2|pressureG||imp}} the transfer ΔP falls to about {{1|pressure}} and LCV-201 raises a low ΔP warning.'],
            questions: ['Why open the new inlet before closing the old one?', 'What drives the transfer to the gauge tank?', 'What would you change for a low-pressure surge tank?'],
            answers: ['So the separator dumps are never blocked during the change.', 'The surge tank pressure and the liquid head, against the lift to the gauge tank inlet.', 'Keep enough pressure for the lift, or plan for a slower transfer.'],
            form: DEF, trainer: { duration: '25 minutes.', fault: 'At about 10 minutes of test time: **Upsets → LCV-201 stuck closed (surge transfer)**.',
            good: 'Reads Time to HH, reacts before LSHH-201 and changes compartments in the right order.',
            mistakes: ['Shutting both inlets.', 'Ignoring the low ΔP warning.'],
            debrief: ['What protects the surge tank from overpressure?', 'How long can you run with no transfer?', 'Where does the flash gas go?'] } },
        { id: 'ex8', title: 'Hydrates and the heater', keywords: ['hydrate', 'J-T', 'heater', 'bypass', 'cold'],
            goal: 'See where hydrates can form, and what the heater does about it.',
            setup: [BASE],
            steps: ['Type {{60|temperature}} under **WHT** and press **Enter**. The test goes on.', 'Watch the choke outlet temperature on the CK-101 card and the hydrate alarms in **Alarms and events ▸**.',
            'Open the H-101 card and select **Bypass** (ON). See how far the hydrate risk spreads.', 'Select **Bypass** again (OFF). Watch the heater outlet warm back up.',
            'In **3D** open **View ▾** and pick **Temperature** under Colour by.'],
            observe: ['J-T cooling of at least {{78|tempDelta}} takes the choke outlet below {{-18|temperature}}; hydrate point about {{38|temperature}}.',
            'Even upstream of the choke, {{60|temperature}} is below the {{79|temperature}} hydrate point at {{3000|pressureG}}.', 'With the heater in, the risk ends at the heater; bypassed, it reaches the separator and the flare line.',
            'At {{180|temperature}} wellhead temperature the outlet is about {{126|temperature}}: about {{88|tempDelta}} of margin.'],
            questions: ['Why is the heater downstream of the choke not enough here?', 'What else could protect the choke?', 'Why does the margin grow as the well warms up?'],
            answers: ['The coldest point is the choke outlet, before the heater.', 'Inhibitor injection upstream of the choke: see [[hydrate]] and [[cheminj]].', 'A hotter stream leaves the choke above the hydrate point.'],
            form: DEF, trainer: { duration: '20 minutes.', fault: 'None. Variant: start with the heater bypassed and ask for a safe start-up plan.',
            good: 'Finds the coldest point, puts the heater in and asks for inhibitor at the choke.',
            mistakes: ['Looking only at the separator temperature.', 'Bypassing the heater to save fuel on a cold well.'],
            debrief: ['Where would you inject inhibitor on your spread?', 'How does the choke outlet temperature change with the bean?', 'What is your hydrate margin rule?'] } }
    ];
    var PRESS = { table: { head: ['The pressure you have', 'Where it goes', 'Rig-up', 'Scenario'], rows: [
        ['Flowing wellhead or tubing pressure (FWHP, FTHP, flowing pressure)', '**WHP**, never the separator pressure', 'any', 'all'],
        ['Production or export line pressure (the header the well flows into)', 'V-101 in: **Sep P**, line pressure plus the line loss. V-101 out: **Line P** on Set-up, destination **Production line**', 'V-101 in or out', '[[fs#FS-2|FS-2]]'],
        ['Burner boom (cushion or clean-up straight to the burner)', 'Nothing to enter: destination **Burner / flare line** ({{5|pressureG}} header)', 'V-101 out', '[[fs#FS-1|FS-1]]'],
        ['Flow-back to the tanks', 'Destination **Surge tank T-201**, at the pressure of T-201', 'V-101 out', '[[fs#FS-5|FS-5]]'],
        ['Surge tank back pressure', '**Pressure** of T-201 on Set-up, at most {{30|pressureG||imp}}; {{10|pressure||imp}} below Sep P with V-101 in', 'any', 'all']] } };
    var CTRL = { table: { head: ['What Sep P controls', 'V-101 in', 'V-101 out'], rows: [
        ['Live model: PCV-101 set point and separator pressure', 'yes', 'no (PCV-101 held shut)'],
        ['Live model: separator alarms and relief (PAH, PSHH, PAL, PSV)', 'set from it', 'live on the trapped vessel: lowering it trips PSHH-101'],
        ['Choke outlet: steady check and live model', 'separator pressure + line losses', 'no: the destination pressure + the whole-stream line loss'],
        ['Limit of the T-201 pressure (Sep P − {{10|pressure||imp}})', 'yes', 'no (at most {{30|pressureG||imp}} only)']] } };
    var scenarios = [
        { id: 'FS-1', title: 'Unloading the completion cushion straight to the burner boom', feature: 'bypassDest',
            keywords: ['cushion', 'burner', 'boom', 'clean-up', 'unload', 'production pressure', 'separator pressure', 'bypass'],
            intro: [{ h: 'Which pressure goes where' }, 'Well testers use “production pressure” for two different things, so check which one you have.', PRESS, CTRL],
            today: ['Without the bypass destination (an older simulator): with V-101 in lower the **Pressure** of T-201 in steps of {{10|pressure||imp}} at most, then **Sep P** to about {{15|pressureG}}; then switch V-101 out (lowering it after that trips PSHH-101). Raise both before V-101 goes back in.'],
            afterSim: [{ list: ['On **Set-up** press **If out** in the row of V-101 and set **With V-101 out, well stream to** → **Burner / flare line**. Then switch V-101 (**Test separator**) out. Leave **Sep P** and the T-201 pressure.',
            'On top: the flowing pressure under **WHP**, the expected rates, then **Enter**. Keep H-101 in and warm.',
            '**Start ▾**, **With a cushion…** opens **Cushion unload (clean-up)**: **Cushion volume**, **Cushion SG**, **Unload rate**, **Tubing**, **Tubing depth** ({{50|volume}}, SG 1.03, {{1500|liquidRate}}, 3-1/2″ to {{10000|length}}), **Start**.',
            'Run at **×60**. The WHP target drops to about {{1700|pressureG}} (the gauge bottoms near {{1840|pressureG}} after about 3 minutes) and rises as the column unloads; the choke outlet stays near {{5|pressureG}}.',
            'CUSH_BURNER: cushion liquid at the burner (water or brine: flame-out; oil or diesel: burning fallout).',
            'Breakthrough about 41 minutes after the start: gas returns, WHP peaks near {{3460|pressureG}}, then settles while the tail comes out. Done after about 3.2 hours, {{50|volume}} recovered.',
            'At the full gas rate the choke outlet rises to about {{35|pressureG}} and the velocity alarms (Choke→Heater, Heater→Sep, Sep→Flare) show the burner line is too small: cut the bean, or go through the separator once returns are clean.'], ordered: true },
            'The bean can limit the liquid: CUSH_LIMIT (12/64 at {{1|gasRate}}: about {{1200|liquidRate}}). A well that cannot lift the cushion: CUSH_NOLIFT. H-101 at its limit: HTR_FULL.',
            'Through V-101 the water dump passes about {{790|liquidRate}}: **Start** warns, CUSH_DUMP stays up, LAHH-101 within 5 minutes.',
            { h: 'Limits' }, 'Liquid orifice law for the bean; flare-line geometry, no riser for the line loss; burning liquid is warned about only.'] },
        { id: 'FS-2', title: 'Flowing straight to a production line', feature: 'bypassDest',
            keywords: ['production line', 'export line', 'header', 'production pressure', 'line pressure', 'back pressure'],
            intro: [{ h: 'Which pressure goes where' }, 'The flowing pressure goes under **WHP**; the production-line pressure under **Sep P** with V-101 in.', PRESS],
            today: ['Without the bypass destination (an older simulator): V-101 in, **Sep P** = the line pressure plus the header line loss.'],
            afterSim: [{ list: ['On **Set-up**: **If out** in the row of V-101, **With V-101 out, well stream to** → **Production line**, **Line P** = the tie-in pressure (0 to {{1440|pressureG}}).',
            'Switch V-101 out there too. FS-401 may be out as well: tank relief then goes to vent (FS-401 card, **To vent**).',
            'At {{300|pressureG}} the choke outlet is about {{308|pressureG}}, P2/P1 0.107, **Critical**; totals in **To production line**.',
            'Tie-in NRV-501 / XV-501; shut in, NRV-501 holds the spread at line pressure. PSHH-104 (H-101 outlet) trips SDV-101 at 90 % of the {{1440|pressureG}} bypass-path rating: a line above about {{1290|pressureG}} shuts the well in (the page warns), the ESD resets only below it. SEPBY_RATING: choke outlet above the rating.',
            'A line pressure near the choke inlet makes CK-101 subcritical (WHP {{1000|pressureG}} into {{600|pressureG}}: P2/P1 0.61); a real rate would then follow the line.'], ordered: true },
            { h: 'What it gets wrong' }, { list: ['The line pressure is constant; a real header varies.', 'No blocked-outlet dynamics.', 'No metering by design: V-101 is out.'] }] },
        { id: 'FS-4', title: 'Cold start-up and hydrates', keywords: ['cold', 'start-up', 'hydrate', 'heater', 'inhibitor'],
            intro: ['A shut-in well arrives cold and J-T cooling takes the choke outlet far below the hydrate point: plan heater and inhibitor first.'],
            today: [{ list: ['Start with {{60|temperature}} under **WHT**, and on **Set-up** H-101 **Bypass** “Yes — Full Bypass” (heater not lit).',
            '**Steady results** shows hydrate risk from the wellhead to the flare line: choke outlet below {{-18|temperature}}, hydrate point about {{38|temperature}}.',
            'Put the heater in (**Bypass** No): the risk clears downstream of it, but WH→ESD, ESD→Choke and Choke→Heater still warn.',
            'Protect the choke with inhibitor upstream of it: work out the margin on [[hydrate]] and the injection rate on [[cheminj]].',
            'As the well warms to {{180|temperature}}, the choke outlet rises to about {{126|temperature}} and the warnings clear.'], ordered: true },
            'The H-101 card shows the heater warming up over minutes ([[course#ex8|exercise 8]]).',
            { h: 'Limits' }, 'The simulator raises hydrate alarms; it does not model a hydrate plug building up or the inhibitor itself.'] }
    ];
    var S = G.WTS_sim, O = (S && S.RIG_OPTIONAL) || [], EQ = O.indexOf('desander') >= 0 && O.indexOf('surge2') >= 0;
    scenarios.push({ id: 'FS-5', title: 'Clean-up to the tanks: V-101 out to the surge tank', keywords: ['clean-up', 'flow-back', 'surge tank', 'tanks', 'cushion', 'PSHH-201'],
        intro: ['A low-gas clean-up can skip the separator: T-201 takes the whole stream, PCV-201 vents its gas to the LP flare line, LCV-201 sends the liquid on to T-301.'],
        today: [{ list: ['On **Set-up** keep the V-101-out destination **Surge tank T-201**. Type {{1|gasRate}} under **Gas**, then **Enter**.',
            '**Start ▾**, **With a cushion…**, then at once switch V-101 (**Test separator**) out: the column holds the gas back (before the start PSHH-201 trips in seconds).',
            'SEPBY_SURGE_CAP: PCV-201 takes about {{0.15|gasRate|2}} below PSHH-201; the steady result warns: PSHH-201 TRIP. At **×60** about {{26|volume}} of water reaches T-301 by breakthrough.',
            'Breakthrough after about 41 minutes: the gas returns at the well rate, PAH-201, then PSHH-201 shuts the well in 4 minutes later, unless V-101 went back in first.'], ordered: true },
            { h: 'Limits' }, 'PCV-201 is not resized; no foam or slugs.'] });
    if (!EQ) return { guides: {}, course: course, scenarios: scenarios };
    var DS = '**Upsets → Sand / proppant flow-back (clean-up)**', OUT = function (n) { return 'Finally switch **' + n + '** out again: **Restore full rig-up** does not do it.'; };
    course.push({ id: 'ex9', title: 'Sand and the desander DS-101', keywords: ['sand', 'desander', 'DS-101', 'proppant', 'dump', 'erosion'],
        goal: 'Catch flow-back sand upstream of the choke, dump the accumulator safely and see what a bypass does to the bean.',
        setup: [BASE, 'On **Set-up** switch **Cyclonic desander (upstream of the choke)** in. DS-101 sits between SDV-101 and CK-101.'],
        steps: ['Open the DS-101 card. Read **ΔP**, **Cut size**, **Capture** and **Rating**.', 'Start ' + DS + ' and run at **×60**. Watch **Accumulator** and the sand in the line under the picture.',
            'At LAH-103 select **Dump sand** and confirm. Follow **Dump**: ISOLATING, BLEEDING, FLUSHING, EQUALISING, REOPENING.',
            'After the dump set **Bypass** ON for 2 minutes and watch **To choke** and **Choke erosion**. Then set it OFF.', 'Variant: select **ESD** during a dump: it is HELD. After **Reset ESD** select **Resume dump** or **Abort dump**.', OUT('Cyclonic desander (upstream of the choke)')],
        observe: ['Clean ΔP about {{3.9|pressure|1}}, cut size about 40 µm, about 95 % of the formation sand caught; the choke inlet is lower by the ΔP.',
            'LAH-103 about 3.5 hours after the flow-back starts, at 80 % of the {{663|mass}} accumulator (about {{530|mass}}).',
            'The dump takes about 17 minutes; the well keeps flowing. XV-103 opens below {{50|pressureG}} in the accumulator; the isolation reopens within {{75|pressure}} of the desander.',
            'Bypassed, all the sand reaches the bean: a CK-101 sand alarm, **Choke erosion** HIGH. In line again: OK.'],
        questions: ['Why is the desander upstream of the choke?', 'Why bleed the accumulator before XV-103 opens?', 'What rating does DS-101 need, and why?', 'When may you bypass it?'],
        answers: ['Sand erodes the bean fastest (highest velocity); catching it upstream protects it.', 'XV-103 dumps to an open skip: at wellhead pressure the sand and gas would blow out.',
            'At least the maximum shut-in WHP: SDV-101 is its only shut-in and it has no relief valve; PSHH-103 trips the ESD at the rating.', 'For maintenance, or once the well is sand-free.'],
        form: DEF, trainer: { duration: '30–40 minutes.', fault: 'After the first dump: **Upsets → XV-103 stuck closed (desander dump)**, then ask for another dump.',
            good: 'Dumps at LAH-103, reads the dump-fail alarm and does not bypass to get rid of it.', mistakes: ['Bypassing DS-101 during the flow-back.', 'Expecting a shut-in for every dump.'],
            debrief: ['How would you spot a washed-out liner?', 'What would a passing upper isolation do to the dump?', 'How often would you dump on this well?'] } });
    course.push({ id: 'ex10', title: 'Second surge tank T-202', keywords: ['T-202', 'second surge tank', 'XV-202', 'LCV-202', 'route'],
        goal: 'Route the separator dumps to the two compartments of T-202 and learn which T-202 trips shut the well in.',
        setup: [BASE, 'On **Set-up** switch **Second surge tank** in. T-202 starts empty, XV-202A / B shut: A to fill, B to transfer.'],
        steps: ['Open the T-202 card: level, line-up, T-202A, T-202B, **Route**, LCV-202.', 'Under **Route** select **Both**. Watch **Share of dumps** and both tank pressures.',
            'Select **T-202**: XV-202A opens, then XV-201A closes (open new, then close old). Run at **×60**.', 'The trainer sets **Upsets → LCV-202 stuck closed (T-202 transfer)**: run to LSHH-202 on T-202 only, then on **Both**.',
            '**Start ▾**, **At steady flow**, route to T-202 and let the trainer set **Upsets → PCV-203 stuck closed (T-202 back-pressure)**.', OUT('Second surge tank')],
        observe: ['At equal pressures the dumps split evenly.', 'T-202 only: A reaches 80 % about 46 minutes after the route; auto-divert to B, LCV-202 empties A to 25 % in about 11 minutes (tank pressure, no pump).',
            'LCV-202 stuck, T-202 only: XFER2_FAIL at the divert, LAH-202 both high (about 93 minutes), LSHH-202 shuts B (about 100), then LSHH-102 trips the ESD within a minute. On **Both** the dumps go on into T-201: no trip.',
            'PCV-203 stuck closed: PAH-202 after about 5 minutes; PSHH-202 shuts the inlets and PCV-204 and trips the ESD about 14 minutes after the fault.'],
        questions: ['Why does the lower-pressure tank take the dumps?', 'Why does LSHH-202 not trip the ESD itself?', 'What protects T-202 from overpressure?'],
        answers: ['Each branch is check-valved into its own gas space: liquid goes only where the header is above the tank pressure.', 'Shutting the inlet protects the tank; the well is shut in only if the dumps then have nowhere to go.',
            'PCV-203, then PSHH-202 (inlets and the blanket PCV-204 shut, then ESD), then PSV-202.'],
        form: DEF, trainer: { duration: '30 minutes.', fault: 'At about 10 minutes on T-202 only: **Upsets → LCV-202 stuck closed (T-202 transfer)**.',
            good: 'Watches Time to HH, routes to **Both** or T-201 before LSHH-202 and keeps the dumps open.', mistakes: ['Routing to T-202 only and walking away.', 'Shutting every inlet.'],
            debrief: ['When would you run two surge tanks?', 'What does a blocked back-pressure valve look like?', 'Why keep separate gas spaces?'] } });
    scenarios.splice(2, 0, { id: 'FS-3', title: 'Clean-up with sand: the desander upstream of the choke', keywords: ['sand', 'desander', 'proppant', 'flow-back', 'clean-up', 'erosion'],
        intro: ['A clean-up after a frac or gravel pack brings back proppant; DS-101 catches it upstream of the choke ([[course#ex9|exercise 9]]).'],
        today: [{ list: ['On **Set-up** switch **Cyclonic desander (upstream of the choke)** in; keep your clean-up line-up (through V-101, or to the burner as in [[fs#FS-1|FS-1]]).',
            'Set its **Rating** and, below, **Highest SITHP** (blank: 1.2 × WHP, {{3600|pressureG}} here). A rating below it is ✗ on the DS-101 card: no relief valve, not fit for this well.',
            'Sand (field units): fill **In the liquid** and **Median size**, or start ' + DS + ' (LAH-103 about 3.5 hours later).',
            'Dump at LAH-103 (**Dump sand**, about 17 minutes; the well keeps flowing). Rising ΔP: plugged liner or packed accumulator (PDAH-103). Low ΔP: washed-out liner (PDAL-103).',
            'Keep DS-101 in line while sand comes back: at 10 lb per 1,000 bbl it cuts the choke erosion rate about 68 times (WARN without, OK with).'], ordered: true },
            { h: 'Limits' }, '**Choke erosion** is a steel-equivalent screening figure for comparing cases. Sand at V-101 is counted, not settled. The steady results leave out the desander ΔP.'] });
    var F0 = function (id) { return scenarios.filter(function (x) { return x.id === id; })[0]; };
    var HC = O.indexOf('heaterChoke') >= 0;   // 31 v1.5.0: CK-102 (exercise 11, FS-4 staging and their shots)
    if (HC) {
    course.push({ id: 'ex11', title: 'Staging the drop with the heater choke CK-102', keywords: ['CK-102', 'heater choke', 'staging', 'CHOKE2_LIMIT', 'CK1_SUBCRIT'],
        goal: 'Split the pressure drop between CK-101 and CK-102 and find which choke limits the rate.',
        setup: [BASE, 'On **Set-up** switch **Heater inlet choke** in (it needs H-101). CK-102 starts on 48/64, **On the heater inlet**.'],
        steps: ['Open the CK-102 card. Read **Upstream P** (between the chokes), **Regime**, **Pair capacity** and **Limiter**.', 'Open the CK-101 card and read its regime.',
            'On **Set-up** type 26 as **Bean** of CK-102. Watch the alarms and both cards.', 'Set it to 64, then back to 48.', 'On the H-101 card select **Bypass**: CK-102 goes out of line with it. Select it again.', OUT('Heater inlet choke')],
        observe: ['On 48/64 about {{850|pressureG}} between the chokes: CK-101 P2/P1 0.29, **Critical**, and CK-101 limits the pair ({{15.14|gasRate}}).',
            'On 26/64 CK-102 limits: {{9.16|gasRate}} for {{10|gasRate}} asked (CHOKE2_LIMIT), CK-101 subcritical (CK1_SUBCRIT); about {{2730|pressureG}} between the chokes at that rate.',
            'On 64/64 about {{475|pressureG}} between the chokes.', 'Expected: **Steady results** warns that SITHP ({{3600|pressureG}}, estimated) is above the assumed {{1440|pressureG}} rating between the chokes; PAH-102 from 38/64 down ({{1296|pressureG}}).'],
        questions: ['Why does CK-101 go subcritical on 26/64?', 'Which choke sets the rate on 48/64?', 'What protects the line between the chokes?'],
        answers: ['CK-102 holds the pressure between the chokes above about 0.55 of the CK-101 inlet.', 'CK-101: it is still critical and the pair passes its capacity.', 'Its design pressure, PAH-102 at 90 % and the blocked-in check; no relief valve is modelled between the chokes.'],
        form: DEF, trainer: { duration: '20 minutes.', fault: 'None. Variant: start on 26/64 and ask why the rate is short.',
            good: 'Reads the pressure between the chokes and the limiter, and opens CK-102 until CK-101 is critical again.', mistakes: ['Pinching CK-102 below the CK-101 bean.', 'Forgetting that the heater bypass takes CK-102 out of line.'],
            debrief: ['Where would a second choke sit on your spread?', 'Why stage the drop?', 'What if CK-102 plugged with hydrate?'] } });
        var T4 = F0('FS-4').today; T4.splice(T4.length - 2, 0, { h: 'Staging with CK-102' }, 'Switch **Heater inlet choke** in; pinch CK-102 as you open CK-101 so each takes part of the drop, both outlets {{10|tempDelta}} above the hydrate point (CK-102 card **Hydrate T / margin**). **Between the coil passes** heats before the second drop. Between the chokes ({{1440|pressureG}}): PAH-102, blocked-in warning ([[course#ex11|exercise 11]]).');
    }
    var A = function (a, x) { return { action: a, args: x }; }, R0 = A('simReset', 'steady'), V2 = A('simView', '2d'), V3 = A('simView', '3d'), RUN = function (sp, s) { return A('simRun', { speed: sp, simSeconds: s }); };
    var add = function (x, id, alt, cap, ops, tgt, view) {
        var s = { id: id, view: view || 'desktop', alt: alt, caption: cap, setup: [R0, V2].concat(ops) };
        if (tgt) s.target = tgt;
        x.shots = (x.shots || []).concat([s]); x.blocks = (x.blocks || []).concat([{ shot: id }]);
    };
    var C = function (n) { return course[n - 1]; }, F = function (id) { return scenarios.filter(function (s) { return s.id === id; })[0]; }, K = '.wtsl-icard', MN = '#wtsl_tb .wts-p:not([hidden])';
    add(C(1), 'view', 'The 2D view at steady flow: ten values on top, P&ID, line with tanks and totals', 'The simulator at steady flow (2D view)', [RUN(10, 60)], '', 'both');
    add(C(2), 'ck101', 'CK-101 card on a 30/64 bean with the choke limit alarm', 'CK-101 on 30/64: capacity below the gas rate', [{ set: { '#wts_Qg': '14', '#wts_bean': '30' } }, A('simEnter'), RUN(10, 60), A('simCard', 'choke')], K);
    add(C(4), 'scen', 'Upsets menu open with the fault list', 'The Upsets menu', [A('simMenu', 'scen')], MN);
    add(C(4), 'v101', 'V-101 card with LCV-102 stuck closed', 'V-101 after LCV-102 sticks closed', [A('simFault', 'oilDumpStuckClosed'), RUN(10, 180), A('simCard', 'separator')], K);
    add(C(4), 'alarms', 'Alarm drawer: alarms and events', 'Alarms and Events', [A('simFault', 'oilDumpStuckClosed'), RUN(10, 300), A('simMenu', 'alarms')], '.wtsl-drawer');
    add(C(5), 'reset', 'Start menu open', 'The Start menu', [A('simMenu', 'resetmenu')], MN);
    add(C(5), 'more', 'Phone tool row with the More menu open', 'The More menu on a phone', [A('simMenu', 'more')], '', 'phone');
    add(C(5), 'viewmenu', '3D view with the View menu open: views, colour, labels, picture', 'The View menu', [V3, A('simMenu', 'viewmenu')], MN);
    add(C(5), 'trends', 'Tab Trends and log: charts of pressures, rates and levels, and the record', 'Trends & log', [RUN(60, 600), A('simTab', 'trends')], '#wts_pane_trends');
    add(C(6), 't301', 'T-301 card after the first batch', 'T-301 and its last batch', [RUN(600, 5400), A('simCard', 'gauge')], K);
    add(C(7), 't201', 'T-201 card: levels, pressure, LCV-201', 'The T-201 surge tank card', [RUN(10, 120), A('simCard', 'surge')], K);
    add(C(8), 'temp3d', '3D view coloured by temperature', 'The 3D view, colour by temperature', [V3, A('simMenu', 'viewmenu'), { click: MN + ' [data-act="overlay"][data-v="temperature"]' }], '#wtsl_stage');
    add(C(6), 'events', 'Events tab with the first batch entry', 'The batch entry in Events', [RUN(600, 5400), A('simMenu', 'alarms'), { click: '.wtsl-dtabs [data-v="events"]' }], '.wtsl-drawer');
    add(C(9), 'ds101', 'DS-101 card during sand flow-back', 'DS-101: ΔP, capture, accumulator and Dump sand', [A('simRigup', { desander: 'on' }), A('simFault', 'sandFlowback'), RUN(600, 3600), A('simCard', 'desander')], K);
    add(C(10), 't202', 'T-202 card: level, pressure, inlet, route', 'T-202: route, XV-202 and LCV-202', [A('simRigup', { surge2: 'on' }), RUN(10, 60), A('simCard', 'surge2')], K);
    var FL = { set: { '#wts_sepByDest': 'flare' } };
    add(F('FS-1'), 'rigup', 'Rig-up card with V-101 out and its note', 'Rig-up: V-101 out for the burner', [FL, A('simRigup', { separator: 'off' }), A('simTab', 'setup')], '#wtsl_rigup');
    if (G.WTS_3d && +String(G.WTS_3d.version).split('.')[1] >= 5) add(C(2), 'ck3d', '3D Wellhead & Choke view: the CK-101 square manifold, adjustable leg in service', 'The CK-101 manifold in 3D', [V3, A('simMenu', 'viewmenu'), { click: MN + ' [data-act="view"][data-v="wellhead"]' }, A('simMenu', 'viewmenu'), { click: MN + ' [data-act="labelset"][data-v="off"]' }, RUN(1, 2)], '#wtsl_stage');
    if (HC) add(C(11), 'ck102', 'CK-102 card on 48/64: pressure between the chokes, pair capacity, limiter', 'The CK-102 heater inlet choke card', [A('simRigup', { heaterChoke: 'on' }), RUN(10, 60), A('simCard', 'heaterChoke')], K);
    if (HC) add(C(11), 'ck2d', '2D view with CK-101 and CK-102 in series, CK-102 on 26/64', 'Two chokes in series in the live 2D view', [A('simRigup', { heaterChoke: 'on' }), { set: { '#wts_bean2': '26' } }, RUN(10, 60)], '#wtsl_stage');
    add(F('FS-1'), 'cushion', 'Live view while the cushion unloads to the burner: WHP rising, CUSH_BURNER', 'Cushion unload to the burner line', [FL, A('simRigup', { separator: 'off' }), A('simMenu', 'resetmenu'),
        { click: MN + ' [data-act="cush-open"]' }, { click: '#wtsl_cush_start' }, { click: '#wtsl_cush_x' }, RUN(60, 1200)], '#wtsl_stage');
    add(F('FS-3'), 'rigup', 'Rig-up card with DS-101 in', 'Rig-up with DS-101 in', [A('simRigup', { desander: 'on' }), A('simTab', 'setup')], '#wtsl_rigup');
    return { guides: {}, course: course, scenarios: scenarios };
    } });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-course.test.js and tests/help-content.test.js */ })();
