// Help topics (docs/UI-PLAN.md 6.1, 6.2): Gas Deliverability & AOF, one topic. Rows: topicOf() in 49-calc-help.js. The page names its topics with data-help.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-gasdeliv', routes: ['gasdeliv'], build: function () {
return { guides: { gasdeliv: { route: 'gasdeliv', reviewed: 'v6.5', reviewedSrc: '59d15a96', units: 'dual',
keywords: ['AOF', 'absolute open flow', 'deliverability', 'back-pressure', 'isochronal', 'flow-after-flow', 'LIT', 'C and n'],
purpose: 'Absolute open flow of a gas well from test points, by the back-pressure equation (C and n) and by LIT (a and b).',
notDocumented: [{ pattern: '^gd_(k|q|pwf|pws)[2-6]$', why: 'the other rows of the table, explained at row 1' }, { id: 'gd_go', why: 'the page calculates after every entry; the button has no place on the screen' }, { pattern: '^wts_t_', why: 'the tabs' }],
boldExempt: ['Enter', 'Import rows', 'Paste a table', 'Clear the test points'],
refs: [{ std: 'Rawlins and Schellhardt (1935)', note: 'back-pressure equation' }, { std: 'Houpeurt (1959)', note: 'LIT equation' }],
related: ['testlog', 'wellperf', 'prism', 'gaspvt'],
shots: [{ id: 'view', view: 'both', alt: 'Gas Deliverability & AOF: answers on top, test points at the left, plot at the right', caption: 'The page as it opens', callouts: [{ sel: '#gd_ans', n: 1 }, { sel: '#gd_type', n: 2 }] },
{ id: 'points', view: 'desktop', padTop: 0, target: '#gd_root .wts-in > .card:nth-child(1)', alt: 'Test type and test points', caption: 'Test Points' },
{ id: 'res', view: 'desktop', padTop: 0, target: '#gd_res', alt: 'Plot with both curves and the two equations', caption: 'Results of the default test' }],
topics: [{ id: 'page', title: 'Gas deliverability and AOF',
quick: ['Pick the **Test type** at the left.', 'Type rate and pwf of each point, or bring them in with **Import ▾** or **Take from ▾**.', 'Type the **Average reservoir pressure** and the two readouts below the table.',
'Read **AOF C-n**, **AOF LIT** and **n** on top, and the line over the plot.', 'Open **Table** for rates at eleven pressures. **Send to ▾** puts the inflow into [[wellperf]].'],
inputs: ['Test type~gd_type~~Flow-after-flow (conventional)~How the well was tested. It decides which points draw the slope and which one fixes the curve.',
'Point 1 type~gd_k1~~Stabilised~Transient: the pressure was still falling when the rate changed. An isochronal test needs one stabilised point.',
'Point 1 rate q~gd_q1~q~2624.6~At standard conditions, stable over the period.', 'Point 1 flowing pressure pwf~gd_pwf1~A~1700~At the end of the flow period, at the sandface, absolute.',
'Point 1 shut-in pressure before flow pws~gd_pws1~A~~Only for a modified isochronal test: the pressure just before this flow, absolute.',
'Average reservoir pressure, absolute~gd_pr~A~1952~From the initial shut-in or a build-up. The AOF moves with its square.', 'AOF back-pressure, absolute~gd_pb~~{{14.65|pressureA|2}}~Pressure at which the AOF is read, one atmosphere by custom.',
'Assumed exponent n, single-point only~gd_nass~~0.85~Used when there is only one point. 0.5 is turbulent, 1.0 laminar. Type what the neighbours show.',
'Flowing pressure for rate readout, absolute~gd_pwfd~A~1000~The page gives the rate at this pressure.', 'Target rate for pressure readout~gd_qt~q~5000~The page gives the flowing pressure this rate needs.'],
outputs: ['AOF C-n~From q = C (p̄r² − pwf²)ⁿ.', 'AOF LIT~From p̄r² − pwf² = a·q + b·q². Usually the lower and safer one.', 'n~From 0.5 (turbulent) to 1.0 (laminar).', 'C~Coefficient of the first equation in Field units. Metric adds a second line.',
'Non-Darcy share of drawdown at AOF~The part of the drawdown that turbulence takes.', 'Fit R²~Close to 1 when the points lie on one line.'],
verdicts: ['✓~within the physical range~n is between 0.5 and 1.0.', '⚠~is outside 0.5–1.0~Points not stable, or liquid in the well. Check each reading.', '⚠~LIT coefficient b~No turbulence in these points. Use the C and n result.',
'⚠~LIT coefficient a~Stabilised and transient points do not fit together. Check their types.', '⚠~Points scatter~One reading is off. Look at the plot for the point beside the line.',
'⚠~largest test drawdown~The test drew the well down little, so the AOF is a long guess. Give it as a range.', '⚠~Single-point AOF~It hangs on the assumed n. Confirm it with a test of several rates.', '⚠~More than one stabilised~The last stabilised point fixes the curve.'],
method: ['C and n: a straight line through the points on logarithmic scales. LIT: a straight line of (p̄r² − pwf²)/q against q.', 'Isochronal tests: the transient points give the slope, the stabilised point moves the line.'],
limits: ['Squares of pressure hold below about {{2000|pressureA}}. Above that use the gas analysis of [[prism]].', 'Absolute pressures only. Add the site pressure to a gauge reading.', 'The rates keep the base conditions they were measured at.'],
example: { title: 'A flow-after-flow test with three rates', set: { gd_type: 'faf', gd_k1: 'stab', gd_q1: 2624.6, gd_pwf1: 1700, gd_k2: 'stab', gd_q2: 4154.7, gd_pwf2: 1500, gd_k3: 'stab', gd_q3: 5425.1, gd_pwf3: 1300, gd_pr: 1952, gd_pb: 14.65, gd_nass: 0.85, gd_pwfd: 1000, gd_qt: 5000 }, calc: 'calcGasDeliv',
setup: ['Reservoir {{1952|pressureA}}. {{2624.6|gasRateSmall|1}} at {{1700|pressureA}}, {{4154.7|gasRateSmall|1}} at {{1500|pressureA}}, {{5425.1|gasRateSmall|1}} at {{1300|pressureA}}.'],
result: ['n 0.870. AOF {{9033.5|gasRateSmall|1}} by C and n, {{8682|gasRateSmall}} by LIT; turbulence takes 28.5 %.', '{{6932|gasRateSmall}} at {{1000|pressureA}}; {{1371.1|pressureA|1}} for {{5000|gasRateSmall}}.'],
check: { kind: 'compute', fn: 'WTS_gasdeliv_compute', tol: 0.001,
input: { type: 'faf', pr: 1952, pb: 14.65, nAssumed: 0.85, pwfDesign: 1000, qTarget: 5000, points: [{ row: 1, kind: 'stab', q: 2624.6, pwf: 1700 }, { row: 2, kind: 'stab', q: 4154.7, pwf: 1500 }, { row: 3, kind: 'stab', q: 5425.1, pwf: 1300 }] },
expect: { ok: true, 'cn.n': 0.87, 'cn.aof': 9033.5, 'lit.aof': 8682, 'cn.qAtPwf': 6932, 'cn.pwfAtQ': 1371.1, 'lit.nonDarcyPct': 28.517 } } },
problems: ['Your points are in a file or a spreadsheet~Press **Import ▾**, then **Paste a table**. Name the columns q, pwf and pws, with units in brackets. **Import rows** fills the table.', 'The points are on the Test Data Sheet~Press **Take from ▾**. The last six flow periods with a pressure come over; Undo gives your points back.',
'A new test, but the old points stand there~Press **More ▾**, **Clear the test points**. Undo brings them back.', 'The two AOF values are far apart~The test did not go deep enough. Quote the lower one and plan a higher rate.'] }] } } };
} });
})();
