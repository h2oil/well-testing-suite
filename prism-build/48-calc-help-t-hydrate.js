// Help topics (docs/UI-PLAN.md 6.1, 6.3): Hydrate Management (2), Pipe Service Life (3). Rows: topicOf() in 49-calc-help.js. The pages name their topics with data-help.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-hydrate', routes: ['hydrate', 'pipelife'], build: function () {
function mix(a, b) { return Object.assign({}, a, b); }
function page(set, state, x) { return Object.assign({ kind: 'page', set: set, tol: 0.002, expectState: state }, x); }
var V = 'v6.6';
var HY = { wts_hydrate_q: 25, wts_hydrate_qw: 400, wts_hydrate_sg: 0.78, wts_hydrate_safety: 5, wts_hydrate_inhib: 'methanol', hy_up_P_0: 2000, hy_up_T_0: 105, hy_dn_P_0: 2000, hy_dn_T_0: 105, hy_tgt_0: '', hy_dn_P_1: 885, hy_dn_T_1: 41, hy_tgt_1: '',
hy_dn_P_2: 426, hy_dn_T_2: 100, hy_tgt_2: '', hy_dn_P_3: 197, hy_dn_T_3: -13, hy_tgt_3: '' };
var PL = { wts_pl_qg: 10, wts_pl_qo: 1000, wts_pl_qw: 200, wts_pl_sand: 50, wts_pl_sg: 0.65, wts_pl_osg: 0.8, wts_pl_model: 'dnv_bend', wts_pl_dp: 250, wts_pl_rd: 1.5, wts_pl_gf: 1, wts_pl_bypass: 0, wts_pl_seg3_pseg: 500, wts_pl_seg3_tseg: 100, wts_pl_seg3_nps: 3, wts_pl_seg3_sch: 'XXS', wts_pl_seg3_meas: 0.6, wts_pl_seg3_minspec: 0.525,
wts_pl_seg4_pseg: 250, wts_pl_seg4_tseg: 150, wts_pl_seg4_nps: 4, wts_pl_seg4_sch: '80', wts_pl_seg4_meas: 0.337, wts_pl_seg4_minspec: 0.295 };
return { guides: {

hydrate: { route: 'hydrate', reviewed: V, reviewedSrc: 'a073a836', units: 'dual', keywords: ['methanol', 'glycol', 'MEG', 'inhibitor', 'ice', 'freezing', 'choke'],
purpose: 'Hydrate temperature at four points of the test spread, and the methanol or glycol rate that keeps each point free.',
notDocumented: [{ pattern: '^hy_up_[PT]_[1-3]$', why: 'the pressure and temperature of the point before, kept for saved files; not on the screen' }, { id: 'hy_tgt_typed', why: 'marks which targets were typed; not on the screen' }],
boldExempt: ['Enter', 'Undo'], refs: [{ std: 'Hammerschmidt (1934)', note: 'depression by an inhibitor' }, { std: 'Nielsen and Bucklin (1983)', note: 'depression at high strength' }, { std: 'Towler and Mokhatab (2005)', note: 'hydrate temperature from gas gravity' }],
related: ['cheminj', 'lineheat', 'heater', 'wts'],
shots: [{ id: 'view', view: 'both', alt: 'Hydrate Management: driving values, answers and one row per point', caption: 'The page as it opens', callouts: [{ sel: '#wts_hydrate_root .wts-strip', n: 1 }] },
{ id: 'sum', view: 'desktop', target: '.hy-tab', alt: 'The four points with hydrate temperature, recommended rate and state', caption: 'One row per point', callouts: [{ sel: '.hy-tab', n: 2 }] }],
topics: [
{ id: 'points', title: 'Points of the spread', alias: ['hydrate', 'sum'], keywords: ['choke', 'back-pressure valve', 'injection rate', 'risk'],
quick: ['Type the five values on top, or press **Take from ▾**.', 'Type **P out** and **T out** of each point: right behind the choke, at the separator, behind the back-pressure valve.', 'Read **Hydrate T** and **Without inhibitor**. A red point forms hydrates.',
'**Recommended** is the rate for each point. It stands in **Set** by itself.', 'Type the rate of your pump in **Set** and read the state at the right.', 'One line far enough upstream can protect everything after it. Then take the largest rate, not the sum.'],
inputs: ['Inflow at the wellhead, pressure~hy_up_P_0~p~2000~Flowing pressure where the gas leaves the well. With the temperature beside it, it says how much water the gas brings.', 'Inflow at the wellhead, temperature~hy_up_T_0~t~105~Flowing, at the same place. Warmer gas brings more water, so more has to be treated.',
'P out~hy_dn_P_1~p~885~Pressure behind the choke or valve of this point. It sets the hydrate temperature: a higher pressure freezes earlier.', 'T out~hy_dn_T_1~t~41~Temperature there, measured behind the choke, or from [[lineheat]]. The coldest value of the day counts.',
'Target T~hy_tgt_1~t~~Leave it empty: then the outlet is protected. Type a colder one when the line may cool further, in a shut-in or at night.',
'Set~wts_hydrate_inj_1~~~In cc/min. What your pump gives here. **=** beside it puts the recommended rate back. An emptied field does the same.'],
outputs: ['Hydrate T~Below this temperature free water and gas turn to ice at this pressure.', 'Without inhibitor~NO HYDRATE RISK, MARGINAL (inside the margin) or HYDRATE RISK. This is the point with no chemical at all.',
'wt %~Strength of the inhibitor in the water that is needed.', 'Recommended~Rate of the liquid as you buy it: for the water, and with methanol also what the gas takes away. “no rate” means the method ends here.', 'Hydrate T, with~Hydrate temperature at the rate in **Set**.',
'With inhibitor~NO INHIBITOR SHORTFALL is good. MARGINAL: raise the rate. MORE INHIBITOR HAS TO BE ADDED: not protected. NO WATER ENTERED: type the water rate.',
'Governing point~The point with the largest rate, or one the method gives no rate for.', 'Set now, sum~All four pumps together. Larger than needed when one line protects several points.', 'State~The worst of the four, with the rates that are set.'],
verdicts: ['⚠~margin is below the~The margin is smaller than [[cheminj]] takes with this correlation. Use {{10|tempDelta}} unless the hydrate temperature was measured.', '⚠~wt % is high~Chemical alone is at its limit. Heat the gas before the choke, or take the pressure in two steps.',
'✗~is beyond the method range~No rate is given. Heat the gas, stage the choke or lower the pressure.', '✗~is not above the required~The product is too weak for the strength that is needed. Use methanol, or heat.', '⚠~is warmer than the outlet temperature~A target warmer than the outlet protects nothing, so the page ignores it. Clear the field.',
'⚠~beyond the screening range~Above {{4000|pressureA}} the correlation was not checked. Ask for a hydrate curve from the laboratory.', '⚠~is outside 0.55–1.0~The gas gravity is outside the correlation, so the nearest limit is used. Check the analysis.',
'✗~cannot be negative~A rate below zero was read from an old file. Type it again.', '✗~a vacuum~A pressure below zero is not possible here. Type a gauge pressure.'],
method: ['Hydrate temperature: a correlation of gas gravity and pressure. Needed strength: the larger of Hammerschmidt and Nielsen-Bucklin.', 'The water is the free water plus what condenses from the inflow. Methanol lost to the gas is added, for glycol 1 %.', 'It is the engine of [[cheminj]]: the same point with the same margin gives the same rate.'],
limits: ['Sweet gas. H2S and CO2 raise the hydrate temperature: use [[cheminj]], it adds a margin for them.', 'Glycols are taken at the strength of the product: MEG 80, DEG 90, TEG 95 wt %.', 'The four points are fixed. A further valve belongs in a second run.', 'Pumps, tanks and pressures are on [[cheminj]].'],
example: { title: 'The spread the page opens with', set: HY, setup: ['Methanol, {{25|gasRate}} gas and {{400|liquidRate}} water. Behind the choke {{885|pressureG}} at {{41|temperature}}, behind the back-pressure valve {{197|pressureG}} at {{-13|temperature}}.'],
result: ['Behind the choke hydrates form at {{65.6|temperature|1}}: red. It needs 31.3 wt %, that is 27,125 cc/min.', 'The back-pressure valve governs: 52.9 wt % and 66,222 cc/min. That is far too much for a pump, so heat the gas.'],
check: page(HY, { 'hydrate.nodes.1.injection_rate_cc_min': 27125.1, 'hydrate.nodes.3.injection_rate_cc_min': 66222.1, 'hydrate.nodes.1.wt_pct_needed': 31.3 }, { expectIds: { hy_thyd_1: 65.59, hy_status_1: 'NO INHIBITOR SHORTFALL' } }) },
problems: ['The rate is enormous~Look at the free water first: twice the water is twice the rate. Then ask whether a heater is the better answer.', 'The state is green, but the point is red~Red is without chemical, green is with the rate in **Set**. Both are right as long as the pump runs.', 'You changed a value, but Set stayed~A rate you typed is yours and stays. Press **=** or **Set all to recommended**.',
'Rates differ from Chemical Injection~Compare the margin first: it opens with {{5|tempDelta}} here and {{10|tempDelta}} there.'] },
{ id: 'strip', title: 'Driving values of the hydrate check', keywords: ['free water', 'margin', 'inhibitor'],
quick: ['Press a value, type the new one, press **Enter**.', 'Watch **Governing point**, **Recommended** and **State** change.', 'Pick the **Inhibitor** last: methanol for a short test, glycol where it can be recovered.', 'Press **Set all to recommended** when the rates in the rows are not yours.'],
inputs: ['Gas~wts_hydrate_q~~{{25|gasRate}}~It brings the water that condenses and takes methanol away. Without it both are left out.', 'Free water~wts_hydrate_qw~Q~400~Water that flows with the gas. The rate goes almost straight with it, so measure it at the separator.',
'Gas SG~wts_hydrate_sg~s~0.78~Air = 1. From 0.78 to 0.65 the hydrate temperature behind the choke fell by about {{4|tempDelta}}.', 'Margin~wts_hydrate_safety~~{{5|tempDelta}}~Safety on the temperature. The correlation itself is good to about {{5|tempDelta}}, so take {{10|tempDelta}} unless it was measured.',
'Inhibitor~wts_hydrate_inhib~~Methanol (MeOH)~Methanol acts at the lowest strength, but burns and goes with the gas. Glycols need about twice the volume. DEG and TEG are rarely injected.'],
outputs: ['Recommended~Of the governing point.', 'State~Turns red as soon as one rate in **Set** is too small.'], verdicts: [], method: ['Rates the page filled in follow every change. Rates you typed stay.'], limits: ['A value outside its range is refused with a sentence, and the old one stays.'],
example: { title: 'A larger margin', set: mix(HY, { wts_hydrate_safety: 10 }), setup: ['The spread of the page, but a margin of {{10|tempDelta}} in place of {{5|tempDelta}}.'], result: ['Behind the choke 32,334 cc/min in place of 27,125. Behind the back-pressure valve 72,936 cc/min.', 'The yellow line about the margin is gone.'],
check: page(mix(HY, { wts_hydrate_safety: 10 }), { 'hydrate.nodes.1.injection_rate_cc_min': 32333.9, 'hydrate.nodes.3.injection_rate_cc_min': 72935.8 }) },
problems: ['The state says No water entered~Free water and gas rate are zero. Type at least one of them.', 'The values stand on another page already~**Take from ▾** copies them from the simulator, the test sheet or [[lineheat]]. **Send to ▾** brings yours to [[cheminj]].'] }] },

pipelife: { route: 'pipelife', reviewed: V, reviewedSrc: '9936d96d', units: 'dual', keywords: ['erosion', 'sand', 'wall thickness', 'MAWP', 'remaining life', 'elbow'],
purpose: 'How long each pipe between wellhead and flare lasts against sand erosion, and whether its wall still holds the pressure.',
notDocumented: [{ pattern: '^wts_pl_seg[1-5]_(mat|nps|sch|len|pseg|tseg|meas|minspec|fail|dp|dt)$', why: 'the other rows of the table, explained at the first row' }, { id: 'wts_pl_import', why: 'button of the old page: its values come with Take from' }, { pattern: '^wts_t_', why: 'the tabs' }],
boldExempt: ['Enter', 'Undo'], refs: [{ std: 'DNV-RP-O501 (2015)', note: 'sand erosion in bends and straight pipe' }, { std: 'Salama (2000)', note: 'sand erosion in elbows' }, { std: 'ASME B31.3', note: 'allowable pressure' }, { std: 'ASME B36.10M', note: 'schedules and walls' }],
related: ['pipesz', 'flowline', 'wts', 'esdhi'],
shots: [{ id: 'view', view: 'both', alt: 'Pipe Service Life: driving values, answers, one row per segment with its life and status', caption: 'The page as it opens', callouts: [{ sel: '#pgk_pipelife .wts-strip', n: 1 }] },
{ id: 'res', view: 'desktop', target: '#wts_pl_warns', alt: 'Messages of the segments with the button Change Design P', caption: 'Messages', callouts: [] }],
topics: [
{ id: 'life', title: 'Life of each segment', alias: ['pipelife', 'res'], keywords: ['measured wall', 'inspect now', 'mitigate', 'high velocity'],
quick: ['Type gas, oil, water and **Sand** on top. **Take from ▾** brings rates, pressures and pipe sizes from the simulator.', 'Type **Flowing P** and **Flowing T** of each row.', 'Type **Measured WT**: the lowest reading of the last ultrasonic survey, at the outside of the bends.',
'Read **Limiting segment** and **Shortest life** on top.', 'Read the status in each row. The small words under it say which check it is.'],
inputs: ['Flowing P~wts_pl_seg0_pseg~p~3000~Pressure in this piece while it flows. It sets the speed: at a third of the pressure the gas is three times faster and wears about 15 times more.', 'Flowing T~wts_pl_seg0_tseg~t~180~Hot gas takes more room: {{100|tempDelta|0}} more behind the choke cut the life by a third.',
'Measured WT~wts_pl_seg0_meas~L~0.337~Lowest wall measured now. The page opens with new pipe: put your reading in. A new size on the other tab does not change it.'],
outputs: ['Velocity~Of the mixture, at flowing pressure.', 'Erosion~Wear per year at the worst place of a bend.', 'Life~Days until the measured wall is worn to the min-spec wall. This is the number to plan with.', 'To failure~Days until the failure wall. Never plan with this one.',
'MAWP~Pressure the measured wall can hold today. The design pressure stands under it.', 'Status~The worst check of the row. LIFE, WALL, PRESSURE and VELOCITY under it name every check that fails.', 'HOSE~A hose is not judged for sand. Follow the inspection of its maker.', 'Messages~One line per finding, red ones first.'],
verdicts: ['✓~OK~Every check of this piece passes.', '✗~INSPECT NOW~Less than 30 days, a wall at its limit, or a MAWP below the design pressure you entered. Shut in or bypass, and measure the wall.',
'⚠~MITIGATE~Less than 90 days. Cut sand or rate, or change the piece on the next stop.', '⚠~CHECK DESIGN P~The design pressure is still the default of the row. Press **Change Design P** and type the real one.', '⚠~HIGH VELOCITY~Above the API RP 14E speed. It shakes, is loud and wears faster with water. Take a larger pipe.',
'✓~Imported rates~Check the imported rates before you use them.', '⚠~Schedule 180~An old file named a schedule that does not exist. It is loaded as XXS: check the min-spec wall.', '⚠~A saved material~The name is no longer in the list. Check the material of the pieces it names.'],
method: ['Speed comes from the rates and the bore left by the measured wall. The wear goes with about the 2.6th power of the speed and straight with the sand.', 'Life = (measured wall − min-spec wall) ÷ wear per year.', 'MAWP follows ASME B31.3 with a third of the tensile strength or two thirds of the yield.'],
limits: ['Erosion by sand only. Corrosion, H2S cracking and cavitation are not in it.', 'Sand is taken as steady. A burst of sand does more harm than its average.', 'After the separator no sand is counted, unless **Separator Bypass** is Yes.', 'The speed check is advisory and never turns a row red.', 'The flowing gas is taken as ideal, so at high pressure the speed is a little off.'],
example: { title: 'The spread the page opens with', set: PL, setup: ['{{10|gasRate}} gas, {{1000|liquidRate}} oil, {{200|liquidRate}} water and {{50|sandLoading}} sand.'],
result: ['Choke → Heater runs at {{126|velocity|0}} and lasts 9.7 days: INSPECT NOW.', 'Heater → Separator lasts 30.9 days: MITIGATE. The status on top is ATTENTION.'],
check: page(PL, { 'pipelife.overall_min_life_days': 9.671, 'pipelife.segments.4.remaining_service_life_days': 30.93 }, { expectIds: { wts_pl_status: 'ATTENTION' } }) },
problems: ['The life is 0~The measured wall is at or under the min-spec wall. Measure again. If it is right, the piece is worn out.', 'The status on top stays yellow~A row still has the default design pressure. Press **Change Design P** in the message.',
'The flare line shows no wear but a warning~No sand gets there, but the gas is too fast for the pipe. Look at [[flowline]].', 'Life is short although there is little sand~Then the speed does it. Raise the pressure of that piece or take a larger bore.'] },
{ id: 'pipe', title: 'Pipe data and erosion model', alias: ['data'], keywords: ['schedule', 'min-spec', 'design pressure', 'bend radius', 'erosion model'],
quick: ['Open the tab **Pipe data**.', 'Pick **Material**, **NPS** and **Schedule** of each row. The min-spec wall follows by itself.', 'Type the real **Design P** of each piece, from its certificate or band.', 'Leave the **Erosion Model** at the pipe bend.',
'Go back to **Life** and check **Measured WT**: it does not follow the new size.'],
inputs: ['Material~wts_pl_seg0_mat~~Flexible hose~Strength for the MAWP. All steels wear the same here. A hose is left out.', 'NPS~wts_pl_seg0_nps~~4~Nominal size. It gives the outside diameter.', 'Schedule~wts_pl_seg0_sch~~SCH 80~Wall class. A new one sets the min-spec wall to 87.5 % of nominal.',
'Length~wts_pl_seg0_len~l~50~For your record. The life does not depend on it.', 'Min-spec WT~wts_pl_seg0_minspec~L~0.295~Wall at which the piece goes out of service. 87.5 % of nominal is the mill tolerance. If your company has a higher limit, type it.', 'Failure WT~wts_pl_seg0_fail~L~0.08~Wall at which the pipe would burst. Only for **To failure**.',
'Design P~wts_pl_seg0_dp~p~5000~Pressure the piece has to hold, often the class of the spread. The defaults are only a guess, so a row that uses one asks you to check it.', 'Design T~wts_pl_seg0_dt~t~250~Above {{400|temperature}} steel gets weaker and the page says so. The MAWP does not follow by itself.',
'Erosion Model~wts_pl_model~~DNV-RP-O501 pipe bend (default)~The bend is the worst place of a spread. Straight pipe gives a much longer life, so use it only for a piece without bends. The legacy fit is there to repeat old reports.',
'Sand particle size~wts_pl_dp~~250 µm~Fine sand of 100 and coarse sand of 300 wear about the same behind the choke. In dense gas before it small grains do less.', 'Bend radius R/D~wts_pl_rd~~1.5~1.5 is a long-radius elbow, 5 a bent pipe. A bend of 5 lasted about six times longer.',
'Geometry factor~wts_pl_gf~~1~Take 2 when bends or valves follow each other in less than ten diameters. The life halves.', 'Legacy constant c~wts_pl_c~~300~Only for the legacy fit.', 'Separator Bypass~wts_pl_bypass~~No~Yes sends the sand to the flare line. There it is so fast that the pipe lasted one day in the example.'],
outputs: ['Min-spec WT~Follows size and schedule, until you type your own.', 'Life~On the other tab, after every change.'], verdicts: [], method: ['Wear by DNV-RP-O501 with steel constants and sand of density 2650. Salama gives a second opinion with fewer inputs.'],
limits: ['Blind tees and block elbows wear less than bends, valves with a reduced bore wear more. The page does not know them.', 'A wall of a sixth of the diameter or more is outside the formula of B31.3. The page then calls the MAWP a screening.'],
example: { title: 'One size up behind the choke', set: mix(PL, { wts_pl_seg3_nps: 4, wts_pl_seg3_meas: 0.674, wts_pl_seg3_minspec: 0.59 }), setup: ['Row Choke → Heater: NPS 4 in place of 3, still XXS, and **Measured WT** {{0.674|lengthSmall|3}} for the new pipe.'],
result: ['Its life goes from 9.7 to 104.7 days, the speed from {{126|velocity|0}} to {{67|velocity|0}}.', 'Now Heater → Separator is the limit with 30.9 days. Without the new measured wall the row would show 17 days.'],
check: page(mix(PL, { wts_pl_seg3_nps: 4, wts_pl_seg3_meas: 0.674, wts_pl_seg3_minspec: 0.59 }), { 'pipelife.segments.3.remaining_service_life_days': 104.73, 'pipelife.overall_min_life_days': 30.93 }) },
problems: ['A new size gives a strange life~**Measured WT** still holds the old pipe. Type the wall of the new one.', 'A field in the box Operating Conditions is pale~It does not count for the chosen **Erosion Model**.', 'You emptied a field and a number came back~That is the typical value of the row. The page always needs one.'] },
{ id: 'strip', title: 'Driving values of the erosion', keywords: ['sand rate', 'gas rate'],
quick: ['Press a value, type the new one, press **Enter**.', 'Watch **Shortest life**.', 'Try the rate you plan for tomorrow before you open the choke.', '**Take from ▾** copies the rates from the test sheet or the simulator.'],
inputs: ['Gas~wts_pl_qg~~{{10|gasRate}}~The strongest lever: 20 % more gas halves the life. It brings more speed and more sand.', 'Oil~wts_pl_qo~Q~1000~Liquid adds to the speed. Three times the oil took a tenth off the life.', 'Water~wts_pl_qw~Q~200~Water rate at the separator.',
'Sand~wts_pl_sand~~{{50|sandLoading}}~Sand per volume of gas, from the sand trap, the desander or the detector. Life goes straight with it. Above {{100|sandLoading|0}} the page asks you to check the desander.', 'Gas SG~wts_pl_sg~s~0.65~Air = 1, 0.55 to 1.2.', 'Oil SG~wts_pl_osg~s~0.80~Water = 1.'],
outputs: ['Limiting segment~The piece that wears out first.', 'Shortest life~Red under 30 days, yellow under 90.'], verdicts: [], method: ['Sand per day = sand value × gas rate.'], limits: ['A value outside its range is refused with a sentence, and the old one stays.'],
example: { title: 'After the clean-up', set: mix(PL, { wts_pl_sand: 5 }), setup: ['The spread of the page, but {{5|sandLoading}} sand in place of {{50|sandLoading}}.'], result: ['Shortest life 96.7 days in place of 9.7.', 'With {{12|gasRate}} and the old sand it is only 5.1 days.'],
check: page(mix(PL, { wts_pl_sand: 5 }), { 'pipelife.overall_min_life_days': 96.71 }) },
problems: ['You have only pounds of sand per day~Divide it by the gas rate in millions of cubic feet per day.', 'No sand was seen~Type 0. The speed and pressure checks still run.'] }] }
} }; } });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-topics.test.js and tests/help-content.test.js */ })();
