// Help topics (docs/UI-PLAN.md 6.1, 6.3): Meter Proving & NSV, one topic per tab. Rows: topicOf() in 49-calc-help.js.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 't-proving', routes: ['proving'], build: function () {
var RUNS = [[49.95, 78.2, 95, 78, 100], [49.96, 78.2, 95, 78, 100], [49.95, 78.3, 95, 78.1, 100], [49.97, 78.3, 95, 78.1, 100], [49.96, 78.2, 95, 78, 100]];
function set(o) { var s = { pv_grp: 'crude', pv_api: 32.5, pv_th: 75, pv_pe: 0, pv_bpv: 50, pv_steel: 'cs', pv_pid: 15.25, pv_wall: 0.375, pv_prev: 1.0005, pv_mft: 0.25 };
  RUNS.forEach(function (r, k) { ['iv', 'tp', 'pp', 'tm', 'pm'].forEach(function (x, c) { s['pv_' + x + (k + 1)] = r[c]; }); }); return Object.assign(s, o); }
var CHAIN = { pv_aint: 60, pv_aapi: 35, pv_aht: 80, pv_am0: 1000, pv_am1: 1004.5, pv_at: 120, pv_absw: 2, pv_amf: 1, pv_ashr: 0.95, pv_ap: '', pv_agas: '' };
var LIQ = ['Commodity~pv_grp~~Crude oil~The table the liquid belongs to. The wrong one gives a warning under Liquid Properties on **Ticket volume**.',
'Observed gravity~pv_api~a~32.5~As read on the hydrometer. Do not correct it: the page does.', 'Hydrometer temperature~pv_th~t~75~Of the oil in the hydrometer jar, not of the line.',
'Equilibrium vapour pressure~pv_pe~p~0~Zero for oil that does not boil at {{0|pressureG}}. For live oil the pressure at which it starts to give gas.',
'Round per MPMS 12.2~pv_round~~On~Rounds factors and volumes as the standard asks for a ticket. Leave it on.'];
return { guides: { proving: { route: 'proving', reviewed: 'v6.6', reviewedSrc: '26d180a0', units: 'dual',
keywords: ['meter factor', 'prover', 'repeatability', 'CTL', 'CPL', 'NSV', 'ticket', 'net standard volume', 'S&W', 'meter pulses'],
purpose: 'Meter factor from prover runs, the volume of a ticket, the oil rate factor by factor, and its uncertainty.',
notDocumented: [{ id: 'pv_calc', why: 'the page calculates after every entry; the button has no place on the screen' }, { id: 'pv_copy', why: 'stands in Take from now' }, { id: 'pv_addrun', why: 'button, described in the quick start' }], boldExempt: ['Enter', 'Tab'],
refs: [{ std: 'API MPMS Ch. 4.8', note: 'repeatability of the runs' }, { std: 'API MPMS Ch. 11.1, 11.2.1', note: 'CTL and CPL' }, { std: 'API MPMS Ch. 12.2', note: 'meter factor, ticket, rounding' }],
related: ['oilgas', 'mcfshr', 'turbmeter', 'sepqc'],
shots: [{ id: 'view', view: 'both', alt: 'Meter Proving: five answers, the prover runs at the left, checks and factors at the right', caption: 'The page as it opens', callouts: [{ sel: '#pv_iv1', n: 1 }] },
{ id: 'res', view: 'desktop', padTop: 0, target: '#pv_res', alt: 'The ticket: from the indicated volume to the net standard volume', caption: 'Ticket volume', setup: [{ click: '#wts_t_proving_ticket' }] }],
topics: [
{ id: 'runs', title: 'Prover runs', alias: ['proving'],
quick: ['Type one line per run: **Meter volume**, then temperature and pressure of prover and meter. **Enter** goes along the run, then to the next one.', 'Or press **Import ▾** and paste the runs from your sheet. The heading may name columns and units.',
'Type **Observed gravity** and **Hydrometer temperature** of the oil.', 'Open **Prover and limit of the change** once and copy the volume from the prover certificate.', 'Read **Meter factor**, **Repeatability** and **Change** on top. Red: do more runs before you use the factor.',
'Press **Send to ▾** to put the factor into [[oilgas]]. After a failed proving it is closed.'],
inputs: ['Run 1 meter volume~pv_iv1~~{{49.95|volume|3}}~Pulses over the nominal K-factor, not a corrected volume. A run counts as soon as this cell is filled in.', 'Run 1 prover temperature~pv_tp1~t~78.2~Average of prover inlet and outlet during the run.',
'Run 1 prover pressure~pv_pp1~p~95~Average at the prover. It also stretches the pipe of the prover.', 'Run 1 meter temperature~pv_tm1~t~78.0~At the meter during the run. {{1|tempDelta}} too high on every run lifts the factor by 0.04 %.', 'Run 1 meter pressure~pv_pm1~p~100~At the meter during the run.'].concat(LIQ, [
'Previous meter factor~pv_prev~~1.0005~From the last proving of this meter with this oil. Empty: no comparison.', 'Prover base volume~pv_bpv~~{{50|volume|2}}~From the calibration certificate, at {{60|temperature}} and no pressure. The factor goes in step with it.',
'Prover steel~pv_steel~~Carbon steel~From the certificate. Stainless grows more with heat: in the example 304 lifts the factor by 0.02 %.', 'Prover inside diameter~pv_pid~L~15.25~Of the prover pipe. Only for the small stretch with pressure.', 'Prover wall thickness~pv_wall~L~0.375~Of the prover pipe, less than half the diameter.',
'Limit of the change~pv_mft~%~0.25~How far the factor may move from the last proving before the page warns. It is your rule or that of the contract.']),
outputs: ['Meter factor~True volume over metered volume. Above 1 the meter reads low.', 'Repeatability~Largest less smallest run factor, over the smallest. The limit depends on the number of runs.',
'Change~How far the factor moved since the last proving.', 'Run MF~The factor of each run. One run far from the others is the one to look at. **All 14 columns** shows its correction factors.',
'Averages and factors~The steps from prover and meter volume to the factor, to compare with a hand calculation.', 'Range of meter volumes~The same check on the plain meter volumes.'],
verdicts: ['✓~is within the~The runs repeat well enough. Use the factor.', '✗~exceeds the~Do more runs: the limit is wider with more of them. If one run stands out, look for its cause and do not just delete it.', '✓~Meter factor changed~Inside your limit.',
'⚠~Meter factor changed~The meter moved more than your limit. Check it for wear or dirt, and check the oil: another viscosity moves the factor too.', '✗~At least three prover runs~Fill in more runs. The standard asks for three, five is usual.',
'✗~The vapour pressure is above~The liquid boils in the meter or the prover, so no volume is right. Raise the back pressure and prove again. Check **Equilibrium vapour pressure** too.'],
method: ['Factor of a run = prover volume × its corrections, over meter volume × its corrections. The corrections bring both to {{60|temperature}} and no pressure.', 'The final factor uses the averages of all runs (average data method).',
'Limit by number of runs: 3 runs 0.02 %, 4 runs 0.03 %, 5 runs 0.05 %, 6 runs 0.06 %, 10 runs 0.12 %.'],
limits: ['Up to 10 runs, pipe prover free to grow.', 'Temperatures {{-40|temperature}} to {{300|temperature}}, pressures up to {{3000|pressureG}}.', 'The factor holds for this oil, this rate and this temperature. Prove again when one of them changes.'],
example: { title: 'Five runs on a {{50|volume}} prover', set: set({}), calc: 'calcProving', setup: ['Crude of 32.5 °API at {{75|temperature}}. Five runs near {{78|temperature}} and {{100|pressureG}}.'],
result: ['Meter factor 1.0012, repeatability 0.0400 %, limit 0.05 %.', 'Change 0.070 % from 1.0005.', 'Without the fifth run the limit is 0.03 % and the same runs fail.', 'With {{50.02|volume|3}} in run 4 the repeatability is 0.1401 % and red.'], check: { kind: 'flow', name: 'runs' } },
problems: ['A result is missing~One field is wrong, perhaps on another tab. Press the red line: it opens the tab and marks the field. A fault in the oil rate chain stops only that rate.', 'A pasted table lands in the wrong column~Paste it with **Import ▾** and keep its heading. Without one the order is that of the table.',
'An answer on top reads “example”~That tab still holds the numbers the page opens with, so it is not in the report. Type your own ones there.', 'You cleared the runs by mistake~Press **Undo** in the message.', 'The runs drift in one direction~The temperature has not settled. Circulate longer, then start again.'] },

{ id: 'ticket', title: 'Ticket volume',
quick: ['Open **Ticket volume**.', 'Type **Opening meter reading** and **Closing meter reading** of the ticket.', 'Type **Average meter temperature** and **Average meter pressure** over the ticket, and **S&W** of the sample.',
'Leave **Meter factor** empty to use the one of the prover runs.', 'Read **Net std volume** on top. The table shows every step to it.'],
inputs: ['Opening meter reading~pv_to~~{{125000|volume|2}}~Meter total at the start.', 'Closing meter reading~pv_tc~~{{131250.4|volume|2}}~Meter total at the end. It has to be above the first.',
'Average meter temperature~pv_ttm~t~78~Weighted with the flow over the whole ticket. {{10|tempDelta}} more gives 0.45 % less volume.', 'Average meter pressure~pv_tpm~p~100~At the meter over the whole ticket. {{400|pressure}} more gives 0.2 % more volume.',
'S&W~pv_tsw~%~0.35~Sediment and water in % of volume, from the sample. It is taken off at the end.', 'Meter factor~pv_tmf~~~Empty takes the proven factor. Type one only when this meter was proved elsewhere.'].concat(LIQ),
outputs: ['Net standard volume~Oil at {{60|temperature}} and no pressure, without sediment and water. This number goes on the ticket.', 'Gross standard volume~The same with sediment and water.', 'S&W volume~The difference of the two.',
'CTL, CPL~Factors for temperature and pressure of the liquid.', 'CCF~The product of all factors.', 'Liquid Properties~Gravity and density at {{60|temperature}}. Compare them with the laboratory.'],
verdicts: ['✓~rounded to the API MPMS 12.2~Every step is rounded as the standard asks.', '⚠~rounding is off~The volume may differ from a ticket in the last digits. Tick **Round per MPMS 12.2** for a ticket.',
'⚠~is that of the example runs~Type the factor of your meter, or your own runs.', '✗~No meter factor~Prove the meter on **Prover runs**, or type a factor.', '✗~The proving failed~The volume stands on a factor that is not proven. Prove again, or type the factor of the last good proving.',
'✗~The vapour pressure is above~The liquid boils at the pressure of the ticket. Do not use this volume.', '⚠~is outside the~The density does not fit the chosen table. Check **Commodity** and **Observed gravity**.'],
method: ['Indicated volume × CTL × CPL × meter factor = gross standard volume.', 'Gross volume × (1 − S&W) = net standard volume.'],
limits: ['One ticket with one average temperature and pressure.', 'Volumes are rounded to two decimals of a barrel, factors to four.', 'Not a custody-transfer document. Sign the ticket of your own system.'],
example: { title: 'A ticket with the proven factor', set: set({ pv_to: 125000, pv_tc: 131250.4, pv_ttm: 78, pv_tpm: 100, pv_tsw: 0.35, pv_tmf: '' }), calc: 'calcProving', setup: ['{{125000|volume}} to {{131250.4|volume|1}} at {{78|temperature}} and {{100|pressureG}}, S&W 0.35 %.'],
result: ['Factor of all corrections 0.9935, gross {{6209.77|volume|2}}.', 'Net standard volume {{6188.04|volume|2}}.', 'At {{88|temperature}} it would be {{6160.01|volume|2}}.'], check: { kind: 'flow', name: 'ticket' } },
problems: ['The volume differs from the flow computer~Compare gravity at {{60|temperature}} first, then CTL, then the meter factor. The table shows them line by line.', 'The meter passed its highest number~Add one full turn of the counter to the closing reading.'] },

{ id: 'chain', title: 'Oil rate chain',
quick: ['Open **Oil rate chain**.', 'Press **Take from ▾** to copy the readings of [[oilgas]], or type them.', 'Read the table from top to bottom: meter factor, temperature, [[glossary#bsw|BS&W]], shrinkage. Each line shows the volume after it.', 'Compare it with your own sheet: the first line that differs is the error.', 'Read **Net oil** on top: the same rate as on [[oilgas]]. With a gas rate the [[glossary#gor|GOR]] stands under the table.'],
inputs: ['Calc interval~pv_aint~m~60~Minutes between the two meter readings.', 'API gravity~pv_aapi~a~35~As read on the hydrometer. It is another field than the gravity of the prover runs.', 'Hydrometer temperature~pv_aht~t~80~Of the oil in the jar.',
'Previous meter~pv_am0~~{{1000|volume|2}}~Reading at the start of the interval.', 'Current meter~pv_am1~~{{1004.5|volume|2}}~Reading at the end. Not below the first.', 'Oil line temperature~pv_at~t~120~At the meter.', 'BS&W~pv_absw~%~2~Water and solids in the metered oil.',
'Meter factor~pv_amf~~1.0~Empty takes the proven factor of this page. In the example that is 0.12 % more oil.', 'Shrinkage factor~pv_ashr~~0.95~Stock-tank volume over metered volume, above 0.3 and at most 1. 15 % shrinkage is 0.85.',
'Line pressure for CPL~pv_ap~p~~Gauge pressure at the meter. Fill it in to see the rate with the pressure correction too.', 'Gas rate for GOR~pv_agas~q~~Fill it in to get the gas-oil ratio under the table.'],
outputs: ['Net oil rate~Stock-tank barrels per day after every factor.', 'GOR~Only with a gas rate.', 'The table~Volume after meter factor, temperature, BS&W and shrinkage, then the rate per day. With a line pressure one more line stands at the end.'],
verdicts: ['✓~Same chain and factors~The calculation of Oil & Gas Rate, line by line.', '⚠~is that of the example runs~Type the factor of your meter, or your own runs.', '✗~No meter factor for the audit~Prove the meter on **Prover runs**, or type a factor.', '✗~The proving failed~The rate uses a factor that is not proven. Type the factor of the last good proving.'],
method: ['Meter difference × meter factor × temperature factor × (1 − BS&W) × shrinkage × 1440 over the minutes.', 'The temperature factor is table 6A, the corrected gravity table 5A.'],
limits: ['Oil & Gas Rate does not correct for line pressure. The line with it is for information.', 'Crude oil only, whatever **Commodity** says on the other tabs.'],
example: { title: 'One hour at the separator', set: set(CHAIN), calc: 'calcProving', setup: ['{{1000|volume}} to {{1004.5|volume|2}} in 60 minutes at {{120|temperature}}. BS&W 2 %, shrinkage 0.95.'],
result: ['{{97.72|liquidRate|2}} net oil.', 'With {{500|pressureG}} line pressure the last line says {{98.01|liquidRate|2}}.', 'With the meter factor empty it is {{97.84|liquidRate|2}}.'], check: { kind: 'flow', name: 'chain' } },
problems: ['The rate differs from Oil & Gas Rate~Press **Take from ▾** again. The fields here are a copy and do not follow that page.', 'The gas-oil ratio is missing~Type the gas rate in **Gas rate for GOR**.'] },

{ id: 'unc', title: 'Uncertainty of the oil rate',
quick: ['Open **Uncertainty**. It belongs to the rate of **Oil rate chain**.', 'Type for each reading how far it may be off, in %. The values that stand there are a start, not a rule.', 'Read **Expanded uncertainty U95** and the rate with its ±.', 'Read the column **Share**: the largest one is the reading to improve.'],
inputs: ['Indicated volume U95~pv_u_iv~~0.1 %~Meter and reading together. On a short interval take the smallest step of the counter over the volume.', 'Meter factor U95~pv_u_mf~~0.05 %~From the proving. A meter that was not proved: 1 % or more.',
'Line temperature U95~pv_u_tl~~0.1 %~Of the absolute temperature: 0.1 % is about {{0.6|tempDelta|1}}.', 'Observed API U95~pv_u_api~~0.5 %~Of the reading. It counts very little.', 'BS&W U95~pv_u_bsw~~10 %~Of the BS&W itself: 10 % of 2 % is 0.2 % of volume. 50 % here doubles the total in the example.',
'Shrinkage U95~pv_u_shr~~0.5 %~A shrinkage from a correlation is less certain than one that was measured.', 'Line pressure U95~pv_u_pl~~1 %~Counts only when the chain has a line pressure.'],
outputs: ['Net oil rate~The rate with its ± in the same unit.', 'Expanded uncertainty U95~95 of 100 rates lie inside this ±, if your entries are right.', 'Sensitivity S~How much the rate moves per 1 % of the reading. The minus of BS&W: more water, less oil.', 'Share~Part of the total that comes from this reading.'],
verdicts: ['⚠~Screening estimate~This line always stands here. The entries are your judgement and the method was not checked against a published example.', '⚠~adds nothing~The value itself is zero, so a share of it is zero too. Type the smallest BS&W you could see.'],
method: ['Each reading is moved by its uncertainty and the chain is worked out again. The changes are added as squares, coverage factor 2.'],
limits: ['Random and constant errors are not told apart.', 'The readings are taken as independent of each other.', 'It says nothing about a wrong plate, a leaking valve or gas in the oil.'],
example: { title: 'Where the uncertainty comes from', set: set(Object.assign({ pv_u_iv: 0.1, pv_u_mf: 0.05, pv_u_tl: 0.1, pv_u_api: 0.5, pv_u_bsw: 10, pv_u_shr: 0.5, pv_u_pl: 1 }, CHAIN)), calc: 'calcProving', setup: ['The hour of **Oil rate chain** with the values that stand in the fields.'],
result: ['{{97.72|liquidRate|2}} ± {{0.54|liquidRate|2}}, 0.552 %.', 'Shrinkage alone is 82 % of it, BS&W 13.7 %.', 'With 1 % on the indicated volume the total is 1.138 %.'], check: { kind: 'flow', name: 'unc' } },
problems: ['There is no budget~The oil rate chain has no result. Open **Oil rate chain** and correct the red line.', 'Which number goes to the client?~The rate with its ±, and the sentence that the entries are a judgement.', 'You want it for the gas-oil ratio~Take it over on [[sepqc]]: its tab Uncertainty adds the gas.'] }] } } };
} });
})();
