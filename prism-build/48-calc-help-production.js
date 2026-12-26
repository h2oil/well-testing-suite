// Help content: Production & Reservoir (HELP-GUIDE-PLAN §4). Data only; built on the first Help open.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'production', routes: ['wellperf', 'welldyn', 'buildup'], build: function () {
var V = 'v3.3.2', NC = 'the Calculate button';
function sel(n, s) { return { sel: s, n: n }; }
function inp(label, id, def, text) { var o = { label: label }; if (id) o.id = id; if (def) o.def = def; if (text) o.text = text; return o; }
function vd(mark, match, text) { return { mark: mark, match: match, text: text }; }
function o(l, t) { return { label: l, text: t }; }
function rf(s, n) { var r = { std: s }; if (n) r.note = n; return r; }
function pre(p) { return function (l, id, d, t) { return inp(l, p + id, d, t); }; }
var B = pre('bu_');
function view(alt, co) { return { id: 'view', view: 'both', alt: alt, caption: 'The page as it opens', callouts: co }; }
function res(target, alt, caption, co, setup) { var o = { id: 'res', view: 'desktop', target: target, alt: alt, caption: caption }; if (co) o.callouts = co; if (setup) o.setup = setup; return o; }
function crop(id, target, alt, caption, co) { return { id: id, view: 'desktop', target: target, alt: alt, caption: caption, callouts: co }; }
function open(t) { return { t: 'Select **' + t + '** in **Production & Reservoir**.', shot: 'view' }; }
function hub(t) { return { t: 'Open the **Well Performance** hub in **Production & Reservoir**, then the **' + t + '** tab.', shot: 'view' }; }

function W(l, id, d, t) { return inp(l, 'wp_' + id, d, t); }
function ws(id, t, alt, ex, more) { return { id: id, view: 'desktop', target: t, alt: alt, caption: alt, setup: [{ click: '#wp_exp [data-ex=' + ex + ']' }].concat(more || []) }; }
function wj(id, t, alt, ex, n, click, done, pre, view, sc) {
  var j = { done: done }; if (click) j.click = click;
  var o = ws(id, t, alt, ex, [{ action: 'wpView', args: n }].concat(pre || [], [{ action: 'wpJob', args: j }], sc ? [{ scroll: sc }] : []));
  o.mask = ['#wp_steps']; o.padTop = 0; if (view) o.view = view; return o;
}
var wellperf = {
  route: 'wellperf', reviewed: 'v6.1', reviewedSrc: 'c2e61828', units: 'dual',
  keywords: ['nodal analysis', 'VLP', 'IPR', 'operating point', 'liquid loading', 'deviation survey', 'ESP pump', 'gas-lift design', 'lift curve tables', 'heat-transfer U layers', 'lift screening'],
  purpose: 'Nodal analysis: the rate where the inflow meets the lift through the tubing, choke and flowline to the separator.',
  what: ['The crossing of the inflow (IPR) and the outflow is the operating point. The lift marches on the inclination of each segment: gravity on TVD, friction on MD.',
  'The top block updates on every solve and goes into the report.'],
  when: ['Before a test: the rate and wellhead pressure at a choke.', 'After a test: do the rate, THP and gauge agree?', 'Gas wells: does it load up, and where?'],
  steps: ['**Examples ▾** loads a sample well. The line on top holds the values you change most: press one, type, Enter.',
  '① **Fluid**: type, gravity, [[glossary#gor|GOR]] and water cut (CGR and WGR for gas).',
  '② **Reservoir**: inflow model (horizontal, fractured, layers, injector: provisional), p̄r (never defaulted), or **Take from ▾**: PRiSM, Build-up Surveillance.',
  '③ **Well**: survey, strings, restrictions, perforations, temperature (**Paste…** reads a spreadsheet), or a [[glossary#dfit|DFIT]] test (**Take from ▾**); **Annuli**: the pressure limits.',
  '④ **Lift**: natural flow, gas lift or ESP.',
  { t: '⑤ **System**: node, surface [[glossary#bean|bean]] or fixed wellhead pressure, separator, flowline.', shot: 'sys' },
  'Drag a handle (p̄r, THP, bean, WC) on the **System plot**. The orange button at the top right runs the open tab.',
  'Read **Checks** and **Profile** (**TVD** or **MD**); gas: **Liquid loading** in Profile.',
  '⑥ **Match**: tests, then **Compare and QC**. **Tune to the tests** fits lift multipliers to the gauges.',
  { t: '⑦ **Studies**: choose one, run it. **All wells** solves every well of the project from its own saved inputs; no well is changed.', shot: 'wells' }, '⑧ **Report**: **Notes**, **Lift-curve tables**, **PVT table** ([[wellperf#tables|Tables]]). **CSV bundle** is in PDF ▾.'],
  inputs: [W('Fluid type', 'ftype', 'Oil'), W('Oil / condensate gravity', 'api', '35'), W('Gas specific gravity', 'sgg', '0.65'), W('Producing GOR', 'gor', '{{500|gor}}'),
  W('Water cut', 'wc', '0 %'), W('Inflow model', 'ipr', 'PI'), W('Average reservoir pressure p̄r', 'pr', null, 'Absolute; never defaulted.'),
  W('Productivity index J', 'ip_J', null, 'Each model shows its own parameters.'), inp('Survey stations', null, null, 'MD, inclination, azimuth (or MD, TVD); minimum curvature. Empty azimuth: as above. No inclination: marked, not used, lost on reload. Paste: the header names columns and unit; an unclear paste is refused.'),
  inp('Tubing, casing and liners', null, null, 'OD, ID, top and bottom MD; tapered allowed.'), W('Mid-perforation (MD) — the bottom node', 'midPerf'),
  W('Flowing wellhead temperature', 'tht', null, 'Estimated unless measured.'), W('Overall heat-transfer coefficient U', 'Uto', '2'), W('Solve for', 'mode', 'Rate at these settings'), W('Solution node', 'node', 'Bottom hole (mid-perf)'),
  W('Surface choke in line', 'choke', 'On'), W('Choke bean', 'bean', '32'), W('Wellhead pressure (fixed)', 'thp', null, 'No choke in line.'),
  W('Separator pressure', 'psep', '{{100|pressureG}}'), W('Target rate', 'tq', null, 'For Solve the design.'), W('Well', 'corr_well', 'Default for the fluid', 'Vertical lift correlation.'),
  inp('Wellhead rating', 'wpt_rate_wh', null, 'Checks the shut-in pressure.')],
  notDocumented: [{ pattern: '^wpv?_pl_', why: 'Well path plan card (part plan)' }, { pattern: '^wts_t_|^wp_(takeb|sendb|exb|solve|how)$', why: 'tabs, tools' }, { pattern: '^wpls_sys$|^wpl_|^wp_(sggBasis|fpsep|ftsep|sgw|sal|n2|co2|h2s|pbUser|bc|cgr|wgr|tres|respb|ip_[A-Za-z]+|rvmode|pdew|emul\\w*)$|^wp_corr_(?!well$|line$)[a-z]+$|^wplt|^wp_gld_', why: 'details, export' },
  { pattern: '^wp_pastet_|^wpv_|^wpe_|^wpt_(rate_tht|beans)$|^wp_(go_welldyn(_k)?|path|datum|datumOff|perfTop|perfBot|surfT|thtMeas|heat|Ubasis|tprod|ke|alpha|dwb|lift|tamb|ckcorr|tkind|corr_line|mult_hl|mult_f|eroC|stepFt|refine|m_solve|notes|cksub|ckcd|ckrf|(gl|esp)_[a-z]+)$', why: 'defaults, options, studies' }],
  outputs: [o('Answers', 'Rate, BHP, THP, THT, drawdown, GOR, WC, loading, erosion and hydrate margins.'), o('Well', 'Section and plan view coloured by a property; hover for MD, TVD, p, T; click to edit.'),
  o('System — inflow and outflow', 'Curves, operating point, q_s, drag handles.'), o('Pressure-loss breakdown', 'Adds up to p̄r minus the separator pressure.'),
  o('Profile', 'P and T against depth; Correlations, Flow map, Liquid loading, Choke.')],
  verdicts: [vd('⚠', 'correlations differ', 'Enter pb.'), vd('✓', 'Stable operating point', 'It holds.'), vd('✗', 'Unstable operating point', 'It cannot hold.'), vd('✓', 'above the static stability limit', 'Clear of q_s.'), vd('⚠', 'within 10 % of the static', 'May head or load up.'), vd('✓', ', complete', 'The step has its values.'), vd('✗', 'No operating point', 'Read the reason.'), vd('✗', 'p̄r needed', 'Enter it in ②.'), vd('✗', 'Liquid loading', 'Smaller string or lower THP.'), vd('⚠', 'Close to loading', 'Small margin.'), vd('✓', 'above the critical rate', 'Unloads.'), vd('✓', 'erosional velocity', 'Below 80 %.'), vd('⚠', 'erosional velocity', '80–100 %.'), vd('✗', 'erosional velocity', 'Too fast.'), vd('✓', 'Hydrate margin', 'Ample.'), vd('⚠', 'Hydrate margin only', 'Plan inhibition ([[cheminj]]).'), vd('✗', 'Hydrate risk', 'Inhibit or heat.'), vd('✓', 'Shut-in wellhead', 'Within the rating.'), vd('⚠', 'Shut-in wellhead', 'Near the rating.'), vd('✗', 'Shut-in wellhead', 'Over the rating.'), vd('✓', 'Flowing wellhead temperature', 'Within the rating.'), vd('✗', 'Flowing wellhead temperature', 'Over the rating.'), vd('✓', 'inside the published data range', 'No extrapolation.'), vd('⚠', 'outside the data range', 'Extrapolation.'), vd('✓', 'any inclination', 'Flowline.'), vd('✓', 'not used', 'Wet gas.'), vd('⚠', 'provisional', 'Not verified against a published example; never a default.'), vd('⚠', 'below the bubble point', 'Use Vogel or composite.'), vd('✓', 'gives the target rate', 'Adopt it.')],
  example: { title: 'The Oil example', setup: ['Vertical, mid-perf {{8000|length}}, tubing ID {{2.441|lengthSmall|3}}, WC 30 %, p̄r {{3000|pressure}}, J {{2|productivityIndex}}, bean 32, separator {{100|pressureG}}.'],
  result: ['{{914|liquidRate}} at {{2543|pressure}}; THP {{320|pressureG}}; q_s {{319|liquidRate}}, tubing-curve minimum {{561|liquidRate}}.'],
  check: { kind: 'compute', fn: 'WTS_wp_system.solve', input: { fluid: { type: 'oil', api: 35, sgg: 0.65, gor: 500, wc: 0.3, sgw: 1.07, psep_psig: 100, tsep_F: 80 },
    res: { model: 'pi', pr: 3000, T_F: 200, params: { J: 2 } }, well: { survey: [[0, 0], [8000, 8000]], midPerfMd: 8000, strings: [{ kind: 'tubing', id: 2.441, od: 2.875, topMd: 0, botMd: 8000 }],
    geo: { points: [[0, 60], [8000, 200]] }, heat: { tht_F: 120 } },
    surface: { choke: { present: true, bean64: 32 }, psep_psig: 100, flowline: [{ len: 2000, id: 3, dz: 0 }] } },
    expect: { ok: true, 'op.q': 913.9, 'op.p': 2543.1, 'qs.q': 318.6, 'vlpMin.q': 560.9, 'surface.thp_psig': 320.4 } } },
  parts: [{ id: 'stability', title: 'Stability', what: ['q_s is the lowest stable rate: below it the well dies or heads. The tubing-curve minimum is an older, stricter rule; a point between them is stable.'] }, { id: 'loading', title: 'Liquid loading', what: ['Gas wells: the critical rate (Turner, Coleman or Li, provisional) is checked at every node, wellhead to shoe; the worst depth is shown. A wider casing below the shoe is information.'] },
  { id: 'match', title: 'Comparison and QC', what: ['Tests with a gauge rank the correlations by their error there (All used tests: RMS; pick a test for traverses); QC codes flag bad tests. A test can back-calculate p̄r, J or [[glossary#skin|skin]].'] }, { id: 'design', title: 'Design', steps: ['**Solve for**: **Bean or THP for a target rate**; enter the **Target rate**.', 'Select the main button (**Solve for** and your rate), then **Use this bean**.', '⑦ **Bean schedule** solves each bean of the **Bean list**.'] },
  { id: 'pvt', title: 'PVT correlations', what: ['**Properties** in ① overlays each black-oil correlation; drag the pb handle. Provisional ones are dashed.'] },
  { id: 'labmatch', title: 'PVT lab match', what: ['**Lab match** in ①: lab temperature, basis (flash or differential), lab bubble point and a table of pressure with Rs, Bo and μo. **Match to the lab data** fits pb by a one-point factor, then Rs below pb, Bo and μo each as a·y + b (least squares on relative errors). Every black-oil correlation and viscosity pair is ranked against the points.',
  'The Rs shift tapers as b·min(1, p / pb), so Rs at stock-tank and separator pressures stays the correlation\'s. Differential data with a separator test are adjusted to flash (provisional). Apply sends the matched set into every solve.'] },
  { id: 'rv', title: 'Condensate and emulsion', what: ['Gas-condensate, **Condensate model**: wet gas with no mass transfer (default), or a modified black oil with an Rv table (provisional): the condensate still in the gas against pressure, from a lab constant-volume depletion (Rv ≤ CGR). Above the dew point all of it is vaporised; blank dew point = where Rv reaches the CGR.',
  'Oil with water, **Liquid viscosity**: the volume-weighted oil + water mixture (default); for a stable water-in-oil emulsion the Woelflin curves (loose, medium, tight), Brinkman (both provisional) or a table of μ_em / μo against water cut.'] },
  { id: 'corr', title: 'Correlations and flow regimes', what: ['**Correlations** (Profile): each one marched from the solved THP (BHP spread, **Use**). **Flow map**: four maps.',
  'Five more lift correlations, all provisional: Orkiszewski (1967); Aziz, Govier and Fogarasi (1972); Mukherjee and Brill (1985, by inclination, also for flowlines); Ansari et al. (1994, mechanistic); Hasan and Kabir (1988, [[glossary#driftflux|drift flux]]). Orkiszewski and Hasan-Kabir jump at their published pattern boundaries; the traverse warns.',
  '**Per-section correlations** in ⑤: rows by MD interval or inclination band (degrees from vertical). The first row covering a part of the path sets its correlation; the well correlation applies elsewhere. Drag a boundary on the Profile plot, or use **Deviated → Mukherjee-Brill** or **Mechanistic by inclination**.'] },
  { id: 'temp', title: 'Flowing temperature', what: ['**Heat-transfer relaxation (Ramey / Hasan-Kabir)** on the true inclination against the TVD geotherm. **Fit U to the test THT**.',
  '**Heat-transfer layers (U by depth)**, for the relaxation and the enthalpy balance: MD ranges with their own U and k_e (an insulated or riser section); the overall U (③) applies elsewhere.',
  '**Enthalpy balance** (provisional) marches the energy along the well; the energy budget shows the heat to the earth, Joule-Thomson, gravity and kinetic parts. With gas lift or an ESP it falls back to the relaxation.'] },
  { id: 'inflow', title: 'More inflow models', what: ['Each model in ② shows its own parameters. All are provisional and never a default.'],
  inputs: [inp('Water-cut composite', null, null, 'Oil by Vogel plus water by a straight-line PI, by the water cut.'), inp('Horizontal well — Joshi, Babu-Odeh, Furui', null, null, 'k, h, lateral length L (blank = the perforated MD), kv/kh, rw, skin; Joshi a drainage radius, Babu-Odeh a box and the well position in it, Furui the half-width.'),
  inp('Fractured well (oil, gas)', null, null, 'Half-length xf and conductivity F_cD as a skin (Prats / Cinco-Ley); gas adds the non-Darcy coefficient D.'), inp('Transient', null, null, 'Line source at a flowing time: k, h, φ, ct, rw, time, skin; J falls with time.'),
  inp('Multilayer commingled', null, null, 'A row per layer: depth, p̄r and J (or the gas a and b, or k·h and skin); crossflow and thief layers reported.'), inp('Injector', null, null, 'Injectivity index (or k, h, skin) with a fracture-pressure limit; the rate at the limit is the maximum.'),
  inp('Build-up Surveillance', null, null, 'Takes k, h and skin and the [[glossary#pstar|extrapolated pressure]] of the stored build-up, moved to mid-perforations. Check p̄r: p* is higher in a bounded reservoir.')] },
  { id: 'choke', title: 'Choke', what: ['A critical correlation (Gilbert, Ros, Baxendell, Achong) or Sachdeva. **Sub-critical flow**: conservative bound (default) or continuous Sachdeva (provisional). **Choke** in Profile: rate against downstream pressure; **Fit** matches Sachdeva to a critical correlation.'] },
  { id: 'gaslift', title: 'Gas lift (quick look)', what: ['Lift gas enters at the deepest point the casing pressure reaches above the packer. **Run the curve**: rate against lift-gas rate, optimum and economic points; drag the injection-rate or packer handle.'] }, { id: 'study', title: 'Two variables and tubing size', what: ['A **Second variable** gives a rate line per value and a heat-map table: select a cell, then **Use these values**. ⑦ **Tubing size**, **Compare the tubing sizes** lists each size with rate, stability, loading margin and erosion ([[course#wp2|course exercise 2]]).'] },
  { id: 'tune', title: 'VLP tuning', what: ['**Tune to the tests** fits the holdup multiplier m_h (0.8–1.25) to the gauges, and the friction multiplier m_f (0.7–1.5) only when the test rates span 2:1. Tuned and untuned traverses are drawn against the gauges; **Apply to the model** uses them in every solve. See the [[wpcourse|Well performance course]].'] }, { id: 'studies', title: 'Studies', what: ['Step ⑦: runs on the current model. Each study keeps its result, and the report carries every study that has one.'],
  steps: [{ t: '**Operating envelope**: enter the limits (drawdown, minimum pwf, facility rate, erosional ratio, pwf above pb). Select **Run the envelope**, then drag the point along the curve; release for the bean.', shot: 'env' },
  '**Depletion forecast**: p̄r per step (water cut and GOR optional), or **Tank material balance (provisional)**. **Run the forecast**, then move the time slider.',
  '**Tornado**: **Run the tornado**: the rate at the low and high value of each variable, largest swing first.',
  '**Matrix**: values per variable; every combination is solved and the best case is labelled.',
  '**Cases**: **Save the current inputs as a case** (up to 20 per well), then **Compare the cases**: IPR and outflow on one plot, the rate change and the inputs that differ.'] },
  { id: 'tables', title: 'Lift-curve and PVT tables', what: ['**Lift-curve tables**: BHP at the datum for every combination of rate, THP, water fraction, gas fraction and lift quantity (lift-gas rate or ESP frequency). Each point is one top-down traverse on the model\'s path; the THP is the boundary (no choke, flowline or separator).',
  'Axis values are in the table\'s field units. **PVT table**: Rs, Bo, μo, co, Z, Bg, μg, Bw, μw and densities against pressure at the reservoir temperature, the bubble point always a row; CSV in the page units, the black-oil PVT text in field units.'],
  steps: ['Open ⑧ **Report**, **Lift-curve tables** and choose the table number, datum and the five axes.', '**Fill from the model** suggests values around the operating point; the point count and time show below.',
  { t: '**Run lift table** (a Job) fills every point; then **Download table (text)** (lift-curve table text, producer or injector) or **Download CSV**.', shot: 'ltab' }] },
  { id: 'gldesign', title: 'Gas-lift design', what: ['Unloading valves spaced on the deviated path (MD with TVD) with the model\'s inflow, correlation and flowing temperatures. The design, the Thornhill-Craver port throughput and the stability screening are provisional.',
  'Screening after Asheim (1988): static stability F1 (stable above 1) and injection loop gain F2 (stable below 1); casing heading from the annulus volume is not assessed.',
  'Limits: the operating solve injects at its own point of balance, not at the installed valves (the KPI and schematic say so); the design traverses use a mixed lift-gas gravity.'],
  steps: ['Load the gas-lift example, or set gas lift in ④ with the injection pressure, rate and packer.', { t: 'Enter the design inputs and select **Design the valves**. Drag a valve along the hole: MD and TVD show.', shot: 'gld' },
  'If the operating port passes too little gas, **Use the recommended port**. **Use this design** installs the valves.', '**Diagnosis**: a test with its CHP and lift gas (⑥) finds the operating valve.', 'Paste a flowing gradient survey and **Match the survey**.'],
  inputs: [W('Kickoff pressure (surface)', 'gld_pko', null, 'Casing pressure for the top valve; blank = injection pressure + {{100|pressure}}.'), W('Kill-fluid gradient', 'gld_gs', '{{0.465|pressureGradient|3}}', 'The fluid in the well at kickoff; sets the top valve depth.'),
  W('Design tubing effect', 'gld_ftub', '20 %', 'Surface design line, share of p_so − p_wh.'), W('Pressure drop per valve', 'gld_dpdrop', '{{25|pressure}}', 'Each lower valve opens at this much less casing pressure.'),
  W('Minimum spacing (MD)', 'gld_minsp', '{{250|length}}'), W('Port size', 'gld_port', 'from the design ({{0.25|lengthSmall|2}})', 'The throughput check recommends one.'), W('Port / bellows R', 'gld_R', null, 'Port area over bellows area; blank = from the port.'),
  W('Design liquid rate', 'gld_qL', null, 'Blank = the operating point.'), W('Deepest mandrel MD', 'gld_dmax', null, 'Blank = packer − {{30|length}}.')] },
  { id: 'esp', title: 'ESP', what: ['The pump is a node in the solve. Pump curve: rate against head, efficiency and power per stage at the base frequency (example pump, pasted CSV or the device pump library); affinity laws scale it with frequency (q ∝ f, H ∝ f², P ∝ f³).',
  'Checks: operating range (down- or upthrust), gas at the intake (Turpin), motor load, cable voltage drop, velocity past the motor. The gas criterion, motor and cable basics, natural separation and viscosity correction (both off unless ticked) are provisional.',
  'Not modelled: pump heating, thrust, casing gas, gas-well ESP.'],
  steps: [{ t: 'Load the ESP example, or set ESP in ④: **Pump setting depth MD**, frequency, stages and the pump curve.', shot: 'esp' }, 'Drag the frequency or stages rail on the plot; the well re-solves.',
  'Enter the **Target liquid rate**, then **Size the stages** or **Frequency for this rate**.', '**Frequency**, **Run the frequencies**: one solve per frequency (a Job); green inside the range, amber in down- or upthrust.'],
  inputs: [W('Gas separator efficiency', 'esp_sep', null, '0 = no rotary separator.'), W('Pump and motor OD', 'esp_od', '{{4|lengthSmall}}', 'The casing gap for the velocity past the motor.'), W('Motor power (base frequency)', 'esp_hp'),
  W('Motor voltage', 'esp_volt', null, 'Nameplate, for the motor-load check.'), W('Motor current', 'esp_amp', null, 'Nameplate.'), W('Cable', 'esp_awg', '#2', 'Copper; size for the voltage-drop check.'), W('Cable length', 'esp_clen', null, 'Blank = pump MD + {{100|length}}.')] },
  { id: 'plan', title: 'Well path plan', what: ['**Path plan** in ③ designs the path of this well: **Build-hold** or **S-well** starts a plan from a kick-off depth, a build rate and a target (north, east and TVD from the slot, below the well\'s depth datum). Legs: hold, curve, build to a target, S-curve. Drag a target on the plan view or the vertical section and the plan is designed again.', 'Checks: dogleg severity above the DLS limit (default 10; a second limit at the valves, pump and packer when entered), target missed, target inside the turn (with the smallest build rate that reaches it), not in the plane, tie-in below the survey. Tied to a survey station, the plan keeps the survey above it as it is. A plan with a ✗ is not used as the survey.', '**Use the plan as the survey** writes the planned stations into the survey table after a check against the strings, perforations and equipment depths; **Undo** brings the old survey back. Both are noted in the job journal. The adopted doglegs reach the bending term of [[integrity]] with no extra switch. **Compare survey to plan** shows the distance of each station. Targets keep the datum they were entered on: after a datum change **Keep targets in place** moves them. **Scan offset wells** gives the centre-to-centre distance to the other wells on the pad that have a slot (all wells with the box); with position uncertainty on (your coefficients) a separation factor — provisional screening, not an anti-collision approval. **Show 3D** draws the paths in 3D, or a flat view where 3D is not available.'] },
  { id: 'wcd', title: 'Open-flow rate', what: ['[[glossary#wcd|Worst-case discharge]]: **Worst case** in ⑦, **Run the worst case**, flows each path (tubing, annulus, open hole) with no choke or flowline, from the lowest stable exit pressure, sonic-checked for gas. Monte Carlo on the uncertain inputs: P90 / P50 / P10, a weighted rate, the sandface AOF as a bound. Provisional screening, not a regulatory figure; [[wellkill]] takes it for a [[glossary#dynkill|dynamic kill]].'] },
  { id: 'screen', title: 'Lift screening', what: ['**Screening** in ④ (provisional: indicative ranges after Brown (1982) and Clegg, Bucaram and Hein (1993)). One matrix per solve: natural flow, gas lift, ESP, rod pump, progressing-cavity pump, jet pump and plunger lift against the well, deviation, dogleg and depth first. The pump-setting window (MD and TVD) is bracketed on the schematic.',
  '**Compare the lift rates**: natural flow, optimum gas lift at the ④ injection pressure (else the **Screening injection pressure**, empty = {{1000|pressureG}}) and ESP, with the **Pump potential at pwf**.'] }],
  boldExempt: ['Use this bean'],
  tips: ['Enter the survey even for a near-vertical well.', 'An estimated THT bounds the hydrate check.'], pitfalls: ['p̄r and the gauge are absolute; THP and separator gauge.'],
  refs: [rf('Beggs and Brill (1973)'), rf('Gilbert (1954)', 'choke'), rf('Turner, Hubbard and Dukler (1969)', 'loading'), rf('Asheim (1988)', 'gas-lift stability'), rf('Turpin, Lea and Bearden (1986)', 'pump gas')],
  related: ['oilipr', 'gasdeliv', 'gaslift', 'prism', 'flowline', 'buildup'],
  shots: [ws('sys', '#wp_cv_sys', 'Oil example: inflow, outflow, the operating point and the drag handles', 'oil', [{ action: 'wpView', args: '5:surface:sys' }]),
  wj('wells', '#wp_cv_wells', 'Run all wells: the operating point of each well of the project on one map', 'oil', '8:wells', '#wp_solve', '#wp_cv_wells',
  [{ action: 'wellAdd', args: { name: 'Example-2' } }, { set: { '#wp_pr': '3400', '#wp_wc': '10', '#wp_ip_J': '1.2' } }, { action: 'wpView', args: '8:wells' }]),
  wj('ltab', '#wplt_res .chart-wrap', 'Lift-curve table: BHP at the datum against rate, one curve per THP', 'oil', '7:tables', '#wp_solve', '#wplt_cv', [{ set: { '#wplt_thpv': '150, 300, 600', '#wplt_wfrv': '0.3', '#wplt_gfrv': '0.5' } }]),
  wj('env', '#wpb_cvw', 'Operating envelope of the Oil example: deliverability, limits and the draggable point', 'oil', '8:env', '#wp_solve', '#wpb_kpi .kpi-v'),
  wj('gld', '#wp_cv_glv', 'Gas lift example: unloading valves on the deviated path, design lines and the point of injection', 'gl', '4:gldesign', null, '#wpg_tbl table'),
  wj('esp', '#wp_cv_esp', 'ESP example: pump head across frequency, the head the well needs and the frequency and stages rails', 'esp', '4:esp:esp', null, '#wpe_kpi .kpi-v', null, 'both')]
};

function Y(l, id, d, t) { return inp(l, 'wd_' + id, d, t); }
function ds(id, view, t, alt, a, sc) { return { id: id, view: view, target: t, alt: alt, caption: alt, setup: [{ action: 'welldynRun', args: a }, { scroll: sc }] }; }
var PV = 'provisional — not verified against a published example';
var welldyn = {
  route: 'welldyn', reviewed: 'v6.5', reviewedSrc: '6d978aeb', units: 'dual',
  keywords: ['transient', 'liquid loading', 'unloading', 'shut-in', 'start-up', 'gas lift', 'ESP', 'replay'],
  purpose: 'Plays the well of Nodal Analysis in time: start-up, choke changes, shut-in and build-up, loading and unloading, foamer, cycles, gas lift and ESP.',
  what: ['A 1-D transient model of the well on the same model as [[wellperf]]: no re-entry. Mass of gas, oil and water per cell along MD; pressure from the gradient correlation of the well, and a [[glossary#driftflux|drift flux]] model at low velocity. A steady run settles on the nodal operating point.',
  'The reservoir is the steady IPR, or a transient radial model with superposition for shut-ins and [[glossary#afterflow|afterflow]]. Methods without a verified published example are labelled ' + PV + ' and are never a default.'],
  when: ['How does the well start up, and where does it settle?', 'Does a gas well load up after a [[glossary#bean|bean]] change, with [[glossary#fallback|liquid fallback]], and does it recover?', 'Shut-in: afterflow, phase segregation and the build-up.', 'Foamer, [[glossary#intermittent|intermittent production]], gas-lift unloading valve by valve, ESP start-up.'],
  steps: ['Set the well up in [[wellperf]] or load an example there. Then select Send to ▾, Well Dynamics there, or **Well Dynamics** in the menu. The bar names the well with ✓.',
  { t: 'In the strip pick a **Scenario** and press Enter. **Set-up** holds the start, the reservoir in time and the events.', shot: 'gl' },
  { t: '**▶**, **Step** or Space; speed ×1 to ×1000. The tab **Live** shows the values, the wellbore and the charts while the run plays.', shot: 'run' },
  { t: 'On a phone a switch shows the **Wellbore** or the **Charts**.', shot: 'wb' },
  'Change the well while it runs: type **Bean**, **Sep P**, **Foamer**, **Lift gas** or **Pump** in the strip and press Enter; **Shut in** closes the well. Each change is an event on the time line.',
  'Press a moment on the time line to look back; **Continue from here** goes on from it. The flag (or M) twice marks a window.',
  'The tab **Results** holds the summary and the **Checks**. Save ▾ keeps the run as a replay file, PDF ▾ gives the CSV, **Save case** keeps the scenario.'],
  inputs: [Y('Preset', 'preset', 'Steady flow'), Y('Start', 'start', 'Steady flow (nodal point)', 'In the strip and Set-up. Or a static well: full of liquid, gas-filled or a liquid level.'), Y('Liquid top (MD)', 'level', null, 'For a liquid level start.'),
  Y('Duration', 'dur', '4 h'), Y('Cells', 'cells', '60', '20–200 along MD.'), Y('Inflow in time', 'resmode', 'Steady inflow (IPR, default)', 'Transient radial needs k, h, φ, c_t, r_w, r_e (or Take from PRiSM).'),
  Y('Prior history', 'prior', 'From the start'), Y('Temperature', 'temp', 'Frozen (default)', 'Relaxation: provisional.'), Y('Liquid fallback', 'fallback', 'Off', 'Provisional; on in the gas-well presets.'),
  Y('Belfroid correction', 'belfroid', 'Off', 'Provisional.'), Y('Back-flow to the formation', 'backflow', 'On', 'Provisional.'), Y('Bean', 'bean', null, 'Strokes the choke in time.'),
  Y('Foamer concentration', 'foam', '0', 'ppm; 0 = no foamer.'), Y('Lift-gas rate', 'glq', '{{600|gasRateSmall}}'), Y('ESP frequency', 'hz', '60'), Y('Trigger', 'cyc_mode', 'Timer (open / shut times)', 'Intermittent production.')],
  notDocumented: [{ pattern: '^wd_(play|step|shut|bean_go|psep_go|foam_on|lift_go|esp_go|mark|file|reset|cont|back|marksb|take|send|more|scrub|go_wellperf|tab_\\w+|layer|csv_\\w+|ev_\\w+|case_name|notes)$', why: 'bar, time line, exports, events, cases (the steps)' },
  { pattern: '^wts_t_welldyn_\\w+$', why: 'the tabs (the steps)' },
  { pattern: '^wd_(psep|static|liquid|closure|prior_h|k|h|phi|ct|mu|B|rw|re|S|ramp|cyc_\\w+)$', why: 'details of the scenario, reservoir and lift cards' }],
  outputs: [o('Tiles', 'State of the well, rate, wellhead and bottom-hole pressure, p̄r, rate over critical rate (gas), casing pressure (gas lift), pump intake (ESP), liquid in the well, time. A press opens the chart of the value.'),
  o('Wellbore', 'The well on its true trajectory, cells coloured by phase, regime, pressure, holdup or velocity; liquid film, droplets and slugs move at the local velocity. Hover for a cell; Close-up for one cell.'),
  o('Charts', 'Rates and pressures, IPR / VLP with the nodal point and the live point, THP against rate, Depth log, Lift, Close-up.'),
  o('Run summary', 'Rates, pressures, cumulative volumes, time loading, the build-up, the distance from the nodal point, the state timeline.')],
  verdicts: [vd('✗', 'set up in Nodal Analysis', 'Open Nodal Analysis and enter the well.'), vd('✗', 'Set up this well', 'The missing items are listed.'), vd('✓', 'from Nodal Analysis', 'The model is complete.'),
  vd('✓', 'None active so far', 'Only verified methods so far.'), vd('⚠', 'provisional — not verified', 'Listed methods are provisional.'),
  vd('✓', 'Distance from the nodal operating point', 'Within 2 % rate, 1 % BHP.'), vd('⚠', 'Distance from the nodal operating point', 'Outside 2 % / 1 %, or the run changed the well.'),
  vd('✓', 'Mass balance error', 'Round-off.'), vd('⚠', 'Mass balance error', 'Report it.'), vd('✓', 'Well state at the end', 'Stable, lifting or running.'), vd('⚠', 'Well state at the end', 'Marginal, loading, heading, dying.'),
  vd('✗', 'Well state at the end', 'Dead, tripped or stopped.'), vd('✗', 'The run stopped at', 'A time step failed or the engine stopped: the results end there. If an event came just before, **Continue from here** resumes before it without that event; otherwise change the settings and Reset.'),
  vd('⚠', 'The entered k·h gives', 'The transient reservoir takes its size from the IPR.'), vd('⚠', 'The well model changed', 'Start again with the new one.')],
  example: { title: 'The Oil example of Nodal Analysis', setup: ['Load **Oil** in Nodal Analysis (bean 32, p̄r {{3000|pressure}}), open Well Dynamics, press **▶** and run to 2 h.'],
  result: ['Start-up for about 0.2 h, then Stable at {{916|liquidRate}}, BHP {{2542|pressure}}; the nodal point is {{914|liquidRate}} at {{2543|pressure}}: ✓ distance 0.2 % / 0.04 %.'],
  check: { kind: 'compute', fn: 'WTS_wd_engine.create', input: { fluid: { type: 'oil', api: 35, sgg: 0.65, gor: 500, wc: 0.3, sgw: 1.07, psep_psig: 100, tsep_F: 80 },
    res: { model: 'pi', pr: 3000, T_F: 200, params: { J: 2 } }, well: { survey: [[0, 0], [8000, 8000]], midPerfMd: 8000, strings: [{ kind: 'tubing', id: 2.441, od: 2.875, topMd: 0, botMd: 8000 }],
    geo: { points: [[0, 60], [8000, 200]] }, heat: { tht_F: 120 } }, surface: { choke: { present: true, bean64: 32 }, psep_psig: 100, flowline: [{ len: 2000, id: 3, dz: 0 }] } },
    expect: { ok: true, n: 60, 'R0.op.q': 914.0, 'R0.pwf': 2543.0, 'state.surface.qL': 914.0, 'state.surface.regime': 'critical' } } },
  parts: [{ id: 'loading', title: 'Gas-well loading and unloading', what: ['Critical velocity per cell, Turner or Coleman by the nodal rule (provisional), with the Belfroid inclination correction as an option. States: stable, unloading, marginal, loading up, dead. With liquid fallback on, the liquid below the critical velocity falls back and builds up; a bean-up or foamer unloads it. See [[task#wdload|the task]].'] },
  { id: 'shutin', title: 'Shut-in and build-up', what: ['**Shut in** or bean 0 closes the choke or wing valve and stops ESP or lift gas; afterflow, gas rises and liquid settles. With **Transient radial (superposition)** the BHP builds up; Send to ▾ hands it to [[prism]].'] },
  { id: 'oil', title: 'Start-up and heading', what: ['From a static well (**Start with**: static) the well unloads its column and settles, or dies. A detector flags [[glossary#flowheading|flow heading]] when the wellhead pressure swings with a sustained amplitude (provisional; not seen on the example wells, which settle or die).'] },
  { id: 'lift', title: 'Gas lift and ESP', what: ['Gas lift: the casing and the installed valves of the design in Nodal Analysis; valves open and close on their pressures and the operating valve steps down (provisional). ESP: the pump curve of the model at the drive frequency, ramp, pump-off, gas lock and underload (provisional). See [[task#wdgl|the task]].'] },
  { id: 'cycles', title: 'Foamer and cycles', what: ['**Foamer** lowers the surface tension and so the critical rate (provisional). Intermittent production: a timer or pressure programme of shut-ins and reopenings (provisional controller).'] },
  { id: 'record', title: 'Recorder, files and cases', what: ['Every run is recorded. The CSV has its columns, window and units. A replay file reopens the run with its events; **Save case** keeps the scenario in the well model and the project file.'] }],
  boldExempt: ['Oil', 'Well Dynamics', '▶', 'Sep P'],
  tips: ['Start with the steady preset: the run should settle on the nodal point; if not, check the well in Nodal Analysis.'],
  pitfalls: ['p̄r and BHP are absolute, the wellhead pressure gauge.', 'Provisional methods give trends, not verified numbers.'],
  refs: [rf('Turner, Hubbard and Dukler (1969)', 'loading'), rf('Coleman et al. (1991)', 'loading'), rf('Belfroid et al. (2008)', 'inclination'), rf('Shi et al. (2005)', 'drift flux'), rf('Thornhill-Craver', 'lift valves')],
  related: ['wellperf', 'prism', 'gaslift', 'oilipr', 'gasdeliv'],
  shots: [ds('run', 'desktop', 'viewport', 'Gas example after a choke-back: the strip, the tiles, the wellbore loading up and the rate chart', { ex: 'gas', preset: 'gasload', h: 3, tab: 'rates' }, '#wd_toolbar'),
  ds('wb', 'phone', '#wd_cv_well', 'On a phone: the wellbore of the same run on its trajectory, with the regime labels and the liquid top', { ex: 'gas', preset: 'gasload', h: 3, tab: 'rates' }, '#wd_cv_well'),
  ds('gl', 'desktop', 'viewport', 'Gas lift example after 4 h: the unloading strip, casing pressure on the Lift chart and the valves on the wellbore', { ex: 'gl', preset: 'glunload', h: 4, tab: 'lift' }, '#wd_timeline')]
};

var buildup = {
  route: 'buildup', reviewed: 'v5.1', reviewedSrc: '8338f9c8', units: 'dual',
  keywords: ['build-up', 'shut-in', 'permanent gauge', 'skin trend', 'sign-off'],
  purpose: 'Finds the shut-ins in permanent-gauge data, interprets each build-up and trends [[glossary#skin|skin]], k, [[glossary#pstar|p*]] and PI.',
  what: ['Each build-up gets an [[glossary#iarf|IARF]] window, semilog line, model match, S_err and confidence label. Alerts flag a skin change.',
  'Partial rate cuts are listed, not interpreted; **Open this build-up in PRiSM** to deconvolve.'],
  when: ['When new permanent-gauge data arrive.', 'To decide on a stimulation from the skin trend.'],
  steps: [open('Build-up Surveillance'), 'Enter your name in **Engineer**. Pick the **Gauge data source** ① and load it (or **Demo data**, **Load demo**).',
  'In **Rates**, load the daily allocation or a rate table.', { t: 'Fill **Well and fluid** ② (gas: gravity, temperature, impurities).', shot: 'well' },
  { t: 'Select **Analyse**; read the Summary, tests, trend and review.', shot: 'res' }, 'Decide the findings (Actions…), then sign off under **Sign-off**.'],
  inputs: [B('Engineer', 'eng', null, 'For overrides and sign-off.'), B('Gauge data source', 'src', 'File (CSV or text)'), B('Demo', 'demo_kind', 'Oil producer'),
  B('Gauge file', 'g_file', null, 'Time (or date, time) and pressure. .xlsx: first sheet with time and pressure.'), B('Historian tag', 'h_tag', null, 'From [[historian]].'), B('Time format', 'g_tfmt', 'Detect automatically'),
  B('Gauge time zone', 'g_tz'), B('Pressure unit in the file', 'g_punit', 'From the header'), B('Rate source', 'rate_mode', 'Daily allocation'),
  B('Allocation file', 'a_file', null, 'Date, oil, gas, water, hours.'), B('History before the data', 'hist_mode', 'Unknown', 'Unknown: p* range.'), B('Well type', 'fluid', 'Oil producer'),
  B('Net pay h', 'h', '{{50|length}}'), B('Porosity', 'phi', '0.15'), B('Viscosity', 'mu', '{{1|viscosity}}'), B('Formation volume factor', 'B', '1.2'),
  B('Total compressibility', 'ct', '{{12|compressibilityMicro}}'), B('Wellbore radius rw', 'rw', '{{0.3|length}}'), inp('Drainage radius', null, null, 'Blank: r_inv, a lower bound.'),
  B('Bubble point, blank = not checked', 'pb'), B('Gas specific gravity', 'sg', null, 'Gas: sets Z and m(p).'), B('Reservoir temperature', 'tres'),
  B('CO2', 'co2', null, 'mol %, as H2S and N2.'), B('H2S', 'h2s'), B('N2', 'n2'), B('Use pseudo-time for the build-up', 'ptime'), B('Dew point, blank = none', 'pdew'),
  B('Depth correction', 'dep_on', null, 'p* at the datum.'), B('Gauge depth TVD', 'dep_g'), B('Datum depth TVD', 'dep_d'), B('Static gradient', 'dep_grad'),
  B('Flowing gradient, blank = static', 'dep_gradf'), B('Workover / stimulation dates', 'wo', null, 'Each starts a new baseline.'),
  B('Delta skin alert', 't_delta', '2', 'Rise above the baseline.'), B('Absolute skin alert', 't_abs', '5'), B('Add a missed shut-in…', 'ev_add', null, 'The next Analyse interprets it.'),
  B('Action', 'dlg_act', null, 'Actions… by a test or finding: exclude, window, model, closing time, accept.'),
  B('IARF window start, shut-in time', 'dlg_t0'), B('IARF window end, shut-in time', 'dlg_t1'), B('Reason', 'dlg_reason', null, 'Kept in the audit trail.'),
  B('Signed by', 'so_name'), B('Open this build-up in PRiSM', 'open_prism'), B('Copy for your AI assistant', 'ai_copy')],
  notDocumented: [{ pattern: '^bu_(demo_load|g_(paste|load)|a_load|run|so_sign)$', why: 'buttons named in the steps' },
  { pattern: '^bu_(patm|tz_reset|p_load|h_(from|to|load)|g_(t0|tzoff|tzname|ct|cp|cT|cq))$', why: 'gauge loader details' },
  { pattern: '^bu_(a_(paste|gunit|dayfirst|wcond|cd|co|cg|cw|ch)|pd_.*|hist_(date|cumo|cumg))$', why: 'allocation options' },
  { pattern: '^bu_(re|rs|api|mo|bw|muw|alloc_acc|drift|well_prism)$|^bu_cmp_', why: 'Drainage radius (row above); optional data' },
  { pattern: '^bu_(adv|rep_detail|t_(enabled|base|basevar|confirm|price))$|^bu_[dis]_|^bu_sr_', why: 'Settings: calibrated defaults' },
  { pattern: '^bu_(cancel|test_sel|val_run)$|^bu_qa_|^bu_dlg_(x|model|time|cancel|ok)$|^bu_so_(role|ok|unsign|ack)$|^bu_ai_(deid|free|dl)$', why: 'result tools, rest of the dialog' }],
  outputs: [o('Summary', 'Latest and baseline skin, change, k, labels, onset.'), o('Build-up tests', 'Per test: IARF grade, k, S, S_err, C, model.'),
  o('Trend and alerts', 'Skin, k, p* and PI against time.'), o('Automated rule-based review', 'Findings and an evidence check.')],
  verdicts: [vd('✓', 'samples from', 'Gauge data read.'), vd('✓', 'days of allocation', 'Allocation read.'), vd('⚠', 'lines skipped', 'Check those lines.'),
  vd('✓', 'Demo allocation', 'Demo rates loaded.'), vd('⚠', 'Inputs changed', 'Select Analyse again.'), vd('✓', 'Analysis complete:', 'Read the Summary.'),
  vd('✗', 'Delta skin alert confirmed', 'Confirmed rise: check for damage.'), vd('✗', 'Absolute skin alert on', 'Confirmed: consider a stimulation.'),
  vd('⚠', 'provisional', 'Confirm with the next build-up.'), vd('⚠', 'possible', 'Check the low-confidence tests.'), vd('✓', ': none (threshold', 'No alert.'),
  vd('⚠', 'no trend available', 'Too few tests to trend.'), vd('⚠', 'Gauge noise is correlated', 'S_err and labels may be optimistic.'), vd('⚠', 'data gap', 'Check the record there.'),
  vd('⚠', 'Gauge resolution', 'σ is limited by the gauge.'), vd('✓', 'Data quality checks passed', 'Data adequate.'),
  vd('✓', 'Automated rule-based review', 'Read the minor findings.'), vd('⚠', 'Automated rule-based review', 'Decide the major findings.'),
  vd('✗', 'Automated rule-based review', 'Decide each critical finding.'), vd('⚠', 'review has not been run', 'Select Analyse.'),
  vd('✓', 'Evidence check', 'Quoted values agree.'), vd('✗', 'Evidence check', 'Analyse again; sign-off is blocked.'),
  vd('⚠', 'DRAFT — not signed off', 'Decide the findings, sign off.'), vd('⚠', 'DRAFT — changed', 'Review, sign off again.'),
  vd('✓', 'Signed off by', 'The hash identifies the result.'), vd('⚠', 'Audit trail does not verify', 'Analyse, then sign off again.')],
  example: { title: 'What Analyse needs', setup: ['Select Analyse with no gauge data.'],
  result: ['Analyse stops: load gauge data first.'], check: { kind: 'compute', fn: 'WTS_buildup_compute', input: {}, expect: { ok: false, code: 'NO_DATA' } } },
  tips: ['Load the allocation: rates set Δq and superposition time.'], pitfalls: ['No build-up shorter than 10 h is labelled high.'],
  refs: [rf('Bourdet (1989)', 'derivative'), rf('Papatzacos (1987)', 'geometric skin')],
  related: ['prism', 'historian', 'oilipr'],
  shots: [view('Build-up Surveillance with Data sources', [sel(1, '#bu_src')]),
  crop('well', '#bu_card_well', 'Well and fluid card', 'Well and fluid', [sel(2, '#bu_fluid')]),
  res('#bu_s_S1', 'Summary of the oil demo: skin, baseline, alerts', 'The oil demo after Analyse', null, [{ action: 'buildupDemo', args: 'oil' }, { click: '#bu_run' }, { waitFor: '#bu_res[data-done="1"]' }])]
};

return { guides: { wellperf: wellperf, welldyn: welldyn, buildup: buildup } };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
