// Help topics (docs/UI-PLAN.md 6.1, 6.2): Oil Well IPR, one topic. Rows: topicOf() in 49-calc-help.js. The page names its topics with data-help.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-oilipr', routes: ['oilipr'], build: function () {
return { guides: { oilipr: { route: 'oilipr', reviewed: 'v6.5', reviewedSrc: '8f02487f', units: 'dual',
keywords: ['IPR', 'inflow performance', 'Vogel', 'productivity index', 'Fetkovich', 'q max', 'flow efficiency', 'future IPR'],
purpose: 'Inflow of an oil well from test points: straight line, Vogel or composite, or Fetkovich, today and at a lower reservoir pressure.',
notDocumented: [{ pattern: '^oi_(q|pwf)[2-4]$', why: 'the other rows of the table, explained at row 1' }, { id: 'oi_go', why: 'the page calculates after every entry; the button has no place on the screen' }, { pattern: '^wts_t_', why: 'the tabs' }],
boldExempt: ['Enter', 'Import rows', 'Paste a table', 'Clear the test points', 'J'],
refs: [{ std: 'Vogel (1968)', note: 'solution-gas drive' }, { std: 'Standing (1970)', note: 'flow efficiency' }, { std: 'Fetkovich (1973)', note: 'several test points' }],
related: ['wellperf', 'gaslift', 'gasdeliv', 'buildup'],
shots: [{ id: 'view', view: 'both', alt: 'Oil Well IPR: answers on top, test points at the left, the curve at the right', caption: 'The page as it opens', callouts: [{ sel: '#oi_ans', n: 1 }, { sel: '#oi_method', n: 2 }] },
{ id: 'points', view: 'desktop', padTop: 0, target: '#oi_root .wts-in > .card:nth-child(1)', alt: 'IPR method and test points', caption: 'Test Points' },
{ id: 'res', view: 'desktop', padTop: 0, target: '#oi_res', alt: 'IPR curve and result box', caption: 'Results for the values the page opens with' }],
topics: [{ id: 'page', title: 'Oil well inflow',
quick: ['Pick the **IPR method** at the left. The automatic choice suits most wells.', 'Type rate and pwf of the test in row 1, or bring points in with **Import ▾**.', 'Type **Average reservoir pressure** and **Bubble-point pressure**.',
'Read **q max (AOF)** and the two readouts on top; the plot shows the curve.', 'Open **Table** for the rates at eleven pressures. **Send to ▾** puts the inflow into [[wellperf]].'],
inputs: ['IPR method~oi_method~~Vogel / composite (automatic)~Automatic: a straight line above the bubble point, Vogel below. Fetkovich needs two or more points at different rates.',
'Test point 1 rate q~oi_q1~Q~100~Stable liquid rate of the test.', 'Test point 1 flowing pressure pwf, absolute~oi_pwf1~A~1800~At the perforations at that rate, absolute.',
'Average reservoir pressure~oi_pr~A~2400~Of the drainage area today, absolute. From a build-up.', 'Bubble-point pressure~oi_pb~A~2400~At or above the reservoir pressure the whole curve is Vogel. Below it the upper part is straight.',
'Flow efficiency FE, Standing~oi_fe~~1.0~1 is an undamaged well. Below 1 is damage, above 1 a stimulated well. It counts only when the whole curve is Vogel.',
'Flowing pressure for rate readout~oi_pwfd~A~1200~The page gives the rate at this pressure.', 'Target rate for pressure readout~oi_qt~Q~150~The page gives the flowing pressure this rate needs.',
'Future average reservoir pressure~oi_prf~A~~Leave it empty for today only. A lower pressure draws the second curve.'],
outputs: ['q max (AOF)~Rate at zero flowing pressure. The well never gives this much.', 'J~Productivity index, where the curve is straight.', 'n~Exponent of the Fetkovich line, 0.5 to 1.0.', 'q max, future~The same at the future reservoir pressure.'],
verdicts: ['⚠~below the bubble point~A straight line promises too much here. Take the automatic method.', '⚠~Future IPR is available~Take the automatic method with a bubble point at the reservoir pressure, or Fetkovich.',
'⚠~FE > 1 curve~Below that pressure the rate is held at the maximum of an undamaged well.', '⚠~FE ignored~The efficiency counts only when the whole curve is Vogel.', '⚠~One point~n is taken as 1.0. Add a second point.',
'⚠~Fetkovich exponent~Points not stable, or a wrong pressure. Check each reading.', '✗~Target rate exceeds~The reservoir cannot give this rate. Read **q max (AOF)**.'],
method: ['Vogel: q / q max = 1 − 0.2 x − 0.8 x², with x = pwf / p̄r. Composite: q = J (p̄r − pwf) above the bubble point and Vogel below it.', 'Fetkovich: q = C (p̄r² − pwf²)ⁿ. The future curve takes q max down with the cube of the pressure ratio, or C with the ratio.'],
limits: ['Liquid rate with little water: Vogel was made for oil and its gas.', 'The page prints rates in BPD, which is STB/d of liquid.'],
example: { title: 'A saturated well with one test point', set: { oi_method: 'vogel', oi_q1: 100, oi_pwf1: 1800, oi_pr: 2400, oi_pb: 2400, oi_fe: 1, oi_pwfd: 1200, oi_qt: 150, oi_prf: '' }, calc: 'calcOilIPR',
setup: ['Reservoir and bubble point {{2400|pressureA}}. The test gave {{100|liquidRate}} at {{1800|pressureA}}.'],
result: ['q max {{250|liquidRate}}. {{175|liquidRate}} at {{1200|pressureA}}; {{1423.4|pressureA|1}} for {{150|liquidRate}}.'],
check: { kind: 'compute', fn: 'WTS_oilipr_compute', tol: 0.001, input: { method: 'vogel', pr: 2400, pb: 2400, fe: 1, pwfDesign: 1200, qTarget: 150, points: [{ q: 100, pwf: 1800 }] }, expect: { ok: true, mode: 'vogel-sat', qmax: 250, qAtPwf: 175, pwfAtQ: 1423.37 } } },
problems: ['Your points are in a file or a spreadsheet~Press **Import ▾**, then **Paste a table**. Name the columns q and pwf, with units in brackets. **Import rows** fills the table.', 'The rate at a pressure is higher than the well ever gave~The curve is the reservoir alone. The tubing limits the real rate: see [[wellperf]].',
'Rows 2 to 4 change nothing~Only Fetkovich uses them. The other methods take row 1.'] }] } } };
} });
})();
