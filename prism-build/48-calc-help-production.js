// Help content: Production & Reservoir (HELP-GUIDE-PLAN §4). Data only; built on the first Help open.
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
G.WTS_helpContent = G.WTS_helpContent || { guides: {}, factories: [] };
G.WTS_helpContent.factories = G.WTS_helpContent.factories || [];
G.WTS_helpContent.factories.push({ group: 'production', routes: ['welldyn'], build: function () {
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

function Y(l, id, d, t) { return inp(l, 'wd_' + id, d, t); }
function ds(id, view, t, alt, a, sc) { return { id: id, view: view, target: t, alt: alt, caption: alt, setup: [{ action: 'welldynRun', args: a }, { scroll: sc }] }; }
var PV = 'provisional — not verified against a published example';
var welldyn = {
  route: 'welldyn', reviewed: 'v6.5', reviewedSrc: 'fb3e42c1', units: 'dual',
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

return { guides: { welldyn: welldyn } };
} });
})();

// === SELF-TEST ===
(function () { /* content is checked by tests/help-content.test.js */ })();
