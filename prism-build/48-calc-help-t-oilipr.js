// Help topics (docs/UI-PLAN.md 6.1, 6.2): Oil Well IPR, one topic. Rows: topicOf() in 49-calc-help.js. The page names its topics with data-help.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-oilipr', routes: ['oilipr'], build: function () {
return { guides: { oilipr: { route: 'oilipr', reviewed: 'v6.5', reviewedSrc: '0c6377cf', units: 'dual',
keywords: ['IPR', 'inflow performance', 'Vogel', 'productivity index', 'Fetkovich', 'PI', 'q max', 'AOF', 'drawdown', 'bubble point', 'flow efficiency', 'future IPR'],
purpose: 'Inflow of an oil well from test points: straight line, Vogel or composite, or Fetkovich, today and at a lower reservoir pressure.',
notDocumented: [{ pattern: '^oi_(q|pwf)[2-4]$', why: 'the other rows of the table, explained at row 1' }, { id: 'oi_go', why: 'the page calculates after every entry; the button has no place on the screen' }, { pattern: '^wts_t_', why: 'the tabs' }],
refs: [{ std: 'Vogel (1968)', note: 'solution-gas drive' }, { std: 'Standing (1970)', note: 'flow efficiency' }, { std: 'Fetkovich (1973)', note: 'several test points' }],
related: ['wellperf', 'gaslift', 'gasdeliv', 'buildup'],
shots: [{ id: 'view', view: 'both', alt: 'Oil Well IPR: answers on top, test points at the left, the curve at the right', caption: 'The page as it opens', callouts: [{ sel: '#oi_ans', n: 1 }, { sel: '#oi_method', n: 2 }] },
{ id: 'points', view: 'desktop', padTop: 0, target: '#oi_root .wts-in > .card:nth-child(1)', alt: 'IPR method and test points', caption: 'Test Points' },
{ id: 'res', view: 'desktop', padTop: 0, target: '#oi_res', alt: 'IPR curve and result box', caption: 'Results for the values the page opens with' }],
topics: [{ id: 'page', title: 'Oil well inflow',
quick: ['No test at hand? **More ▾**, **Example** puts a finished one into the fields; Undo brings yours back.', 'Leave the **IPR method** on automatic. It suits a well with one steady test point.', 'Type rate and pwf of that point in row 1, or bring points in with **Import ▾**. All pressures absolute.',
'Type **Average reservoir pressure** and **Bubble-point pressure**. They shape the curve.', 'Read **q max (AOF)** and the two readouts on top. A yellow line over the plot says what to look at.', 'Open **Table** for the rates at eleven pressures. **Send to ▾** puts the inflow into [[wellperf|Nodal Analysis]].'],
inputs: ['IPR method~oi_method~~Vogel / composite (automatic)~Automatic: straight above the bubble point, Vogel below it. Fetkovich: for two or more test rates. Straight-line PI: only above the bubble point, or for a well that makes mostly water.',
'Test point 1 rate q~oi_q1~Q~100~Stable liquid rate at the end of the period, oil and water together. The curve goes up and down with it: 10 % too much rate is 10 % too much q max.',
'Test point 1 flowing pressure pwf, absolute~oi_pwf1~A~1800~At the perforations at that rate, from the downhole gauge, absolute. Without a gauge work it out from the wellhead in [[wellperf|Nodal Analysis]].',
'Average reservoir pressure~oi_pr~A~2400~Of the drainage area today, absolute, from a build-up ([[buildup]]), not the first pressure of the field. {{100|pressure}} too low reads {{282.9|liquidRate|1}} in place of {{250|liquidRate}}.',
'Bubble-point pressure~oi_pb~A~2400~From the PVT report. At or above the reservoir pressure the whole curve is Vogel. With {{1500|pressureA}} the upper part is straight and q max grows to {{288.9|liquidRate|1}}.',
'Flow efficiency FE, Standing~oi_fe~~1.0~From the build-up: below 1 damaged, above 1 stimulated. Only when the whole curve is Vogel. 0.8 gives q max {{282.9|liquidRate|1}}, and {{304.9|liquidRate|1}} once the damage is gone.',
'Flowing pressure for rate readout~oi_pwfd~A~1200~The flowing pressure you plan, for example with a pump. The page gives the rate there. Empty: the answer is left out.',
'Target rate for pressure readout~oi_qt~Q~150~The rate you want. The page gives the flowing pressure it needs. Empty: the answer is left out.',
'Future average reservoir pressure~oi_prf~A~~Empty: today only. A lower pressure draws the second curve. {{2000|pressureA}} takes q max from {{250|liquidRate}} to {{144.7|liquidRate|1}}. Only for a curve that is all Vogel, or for Fetkovich.'],
outputs: ['q max (AOF)~Rate with no pressure at all against the perforations. A yardstick, not a forecast: plan with the rate at a real flowing pressure. Yellow: read the line over the plot.', 'q at, pwf at~Your two readouts. Red “above q max”: the reservoir cannot give the target rate.',
'J~Productivity index of the straight part: rate per unit of drawdown. Use it as PI in [[gaslift]] while you stay above the bubble point.', 'Rate at bubble point q_b~Up to this rate the curve is straight. Beyond it gas comes out in the rock, and every barrel costs more drawdown.',
'qmax at FE = 1~The same well without damage. The step from q max to here is what a stimulation can bring.', 'FE validity limit pwf~Only with FE over 1. Below this pressure the curve means nothing.', 'Fetkovich n~From 0.5 to 1.0. The nearer to 1, the less turbulence.', 'Fetkovich C~Coefficient of the curve. It belongs to this n.',
'Fit R²~From three points on. Close to 1 when they lie on one line.', 'q max, future~The same yardstick at the future reservoir pressure.', 'The plot~Orange: today. Violet, dashed: the future. Green: your test points. They have to lie on the orange line.',
'IPR Table~Eleven steps from the reservoir pressure down to zero. A star marks a rate that is held at q max.'],
verdicts: ['⚠~below the bubble point~A straight line promises too much here. In the example {{400|liquidRate}} in place of {{250|liquidRate}}. Take the automatic method.', '⚠~Future IPR is available~No second curve for this method. It needs the automatic method in a reservoir at its bubble point, or Fetkovich with two rates.',
'⚠~FE > 1 curve~Below the pressure in the line the rate is held at the maximum. Do not plan down there.', '⚠~FE ignored~The well flows partly above the bubble point. Set FE to 1 and check the bubble point.',
'⚠~One point~n is taken as 1.0, the highest usual value. Add a second rate, or take the automatic method.', '⚠~Fetkovich exponent~The points were not steady, or a pressure is wrong. Check the later rates first, then the reservoir pressure.',
'✗~Target rate exceeds~No pump and no lift gets this rate out of the reservoir. Plan below **q max (AOF)**, or think of a stimulation.'],
method: ['Vogel: q ÷ q max = 1 − 0.2 x − 0.8 x², where x = pwf ÷ p̄r. One test point fixes q max.', 'Composite: q = J (p̄r − pwf) above the bubble point. Below it the Vogel curve goes on with the same slope.', 'Flow efficiency: the drawdown is multiplied by FE before Vogel is used (Standing).',
'Fetkovich: q = C (p̄r² − pwf²)ⁿ, a straight line through the points on logarithmic scales.', 'Future: q max falls with the third power of the pressure ratio. For Fetkovich C falls with the ratio itself.',
'Check by hand: 1,800 ÷ 2,400 = 0.75. 1 − 0.2 × 0.75 − 0.8 × 0.75² = 0.4. 100 ÷ 0.4 = 250.'],
limits: ['The bubble point may stay empty with Fetkovich and the straight line.', 'Vogel was made for oil and its own gas. With a high water cut the true curve lies between Vogel and the straight line.', 'Vertical wells in steady flow. A tight or young well gives more at first than the curve says.', 'The reservoir alone: tubing and choke limit the real rate, see [[wellperf|Nodal Analysis]].',
'The page prints rates in BPD, which is STB/d of liquid.'],
example: { title: 'A saturated well with one test point', set: { oi_method: 'vogel', oi_q1: 100, oi_pwf1: 1800, oi_pr: 2400, oi_pb: 2400, oi_fe: 1, oi_pwfd: 1200, oi_qt: 150, oi_prf: '' }, calc: 'calcOilIPR',
setup: ['Reservoir and bubble point {{2400|pressureA}}. The test gave {{100|liquidRate}} at {{1800|pressureA}}.'],
result: ['q max {{250|liquidRate}}, so the test took 40 % of what the well has.', '{{175|liquidRate}} at {{1200|pressureA}}. Half the reservoir pressure already gives 70 % of q max.', '{{1423.4|pressureA|1}} for {{150|liquidRate}}.'],
check: { kind: 'compute', fn: 'WTS_oilipr_compute', tol: 0.001, input: { method: 'vogel', pr: 2400, pb: 2400, fe: 1, pwfDesign: 1200, qTarget: 150, points: [{ q: 100, pwf: 1800 }] }, expect: { ok: true, mode: 'vogel-sat', qmax: 250, qAtPwf: 175, pwfAtQ: 1423.37 } } },
problems: ['My points are in a file or a spreadsheet~Press **Import ▾**, then **From a file** or **Paste a table**. Name the columns q and pwf, with units in brackets. **Import rows** fills the table; Undo gives your points back.',
'My gauge reads gauge pressure~Add the pressure of the site to pwf, reservoir pressure and bubble point alike. An imported column named “pwf (psig)” gets one atmosphere added by itself.', 'Why does a small error in the pressures matter so much?~The curve is drawn from the drawdown. When the test drew the well down little, a small error is a large part of it. Test with a larger choke.', 'The rate at a pressure is higher than the well ever gave~The curve is the reservoir alone. The tubing and the choke take their part: see [[wellperf|Nodal Analysis]].',
'Rows 2 to 4 change nothing~Only Fetkovich uses them. The other methods take row 1.', 'A lower FE gives a higher q max~That is right. Your test point was reached in spite of the damage, so the curve below it is straighter.',
'“Fetkovich needs distinct pressures”~Two rows have the same pwf. Take one of them out.', '“Rates must increase as the flowing pressure falls”~Two readings are swapped, or the well was still cleaning up at the first rate.', '“Below the flow-efficiency validity limit”~FE is too high for this test point. Check the FE from the build-up.',
'What goes over with **Send to ▾**~The kind of curve and the reservoir pressure. With them q max and FE, or J and bubble point, or C and n. The well there becomes an oil well. A box shows now and new; take the tick off what should stay.', 'A new well, but the old points stand there~Press **More ▾**, **Clear the test points**. Undo brings them back.'],
related: [] }] } } };
} });
})();
