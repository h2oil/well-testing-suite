// ui-check.js --layout, --keys, --tasks, --access, --app: limits of the pages as they are in release 6.3 (docs/UI-PLAN.md 8.2 to 8.4).
//   screens     length of a page with its results, in screens (1 = no scroll), menu shown; 0.1 more is let through. Source: Appendix B of the plan, or the measured
//               length where the page is longer than that. A lane that gives a page its new form puts the numbers of its tabs here ('wts/live': {…}).
//               'route/*' = the tabs a page still draws itself, when they are longer than the page as it opens. No limit with all folds open.
//   known       findings a page may still have until it gets its new form, by kind, with their number: one more fails, and a lane takes the lines of its page out.
//               Not listed here and never let through: a page too wide, a control outside its card, a number that does not fit its field, a title that is cut.
//   firstField  presses of Tab from ? to the first field of a page
//   tasks       clicks on the way to a thing
'use strict';
module.exports = {
  firstField: 14,      // two more on a page with a bar of its own (8.3: at most 16 with bar and strip)
  screens: {
    home: { '1440x900': 1, '1280x720': 1.5, '1366x768': 1.5, '1366x633': 1.7 },
    help: { '1440x900': 6, '1280x720': 8.3, '1366x768': 8.3, '1366x633': 4.3 },      // 6.8: four more tasks; 6.7: three more tasks in the list of the help page
    clientinfo: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6, lane T1
    ...Object.fromEntries(['wells', 'wells/compare', 'wells/tree', 'wells/batch'].map((k) => [k, { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 }])),      // 6.6, lane T1
    privacy: { '1440x900': 1.7, '1280x720': 2.2, '1366x768': 2.2, '1366x633': 2.5 },
    aga3: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6: the frame of WTS_pageKit; results that do not fit slide in their own column (said by --layout)
    orifice: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    choke: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6 (lane M2): the choke pages in the frame of WTS_pageKit
    chokeflow: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    chokecnv: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    chokeperf: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    mcfshr: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    turbmeter: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    proving: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.2 },      // 6.6: each of the four tabs
    sepqc: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.2 },      // 6.6: each of the four tabs
    wts: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 }, 'wts/live': { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 }, 'wts/setup': { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.1 }, 'wts/results': { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.1 }, 'wts/trends': { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.4: one screen per tab (4.1); results at 1366x633 1 → 1.1 in 6.6: the two lines of the pipes that cannot hold the shut-in pressure (p5), with nine options changed, in Metric with its question about the gas basis
    ...Object.fromEntries(['testlog', 'testlog/setup', 'testlog/readings', 'testlog/checks', 'testlog/cost'].map((k) => [k, { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.1 }])),      // 6.6, lane T1: each tab; the sheet slides in its own box
    bottomsup: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    'bottomsup/*': { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.3 },
    casing: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    ...Object.fromEntries(['leakrate', 'leakrate/test', 'leakrate/volume', 'leakrate/plan', 'welldepth', 'welldepth/depths', 'welldepth/lookup'].map((k) => [k, { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 }])),      // 6.8: the readings and the results slide in their own boxes
    integrity: { '1440x900': 1, '1280x720': 1.2, '1366x768': 1.1, '1366x633': 1.4 },      // 6.6
    'integrity/*': { '1440x900': 1.4, '1280x720': 1.95, '1366x768': 1.8, '1366x633': 2 },      // ④ with three steps: its result tables under the steps; 1280x720 1.8 → 1.95 (user test n12, n2: headings on two lines so that the unit can be read, and the line on the profile in use; measured 1.92)
    noise: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 }, 'noise/*': { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.8: five tabs; long results scroll in their own box
    flowline: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6: each of the three tabs
    lineheat: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    pipesz: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    prism: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.1 },      // 6.4: every small tab of a pressure test
    'prism/*': { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.1 },
    oilgas: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.2 },
    solgor: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    wellperf: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.1 },      // 6.5: every step and every small tab; long results scroll in their own box
    'wellperf/*': { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.1 },
    oilipr: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    gasdeliv: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.05 },
    gaslift: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.05 },
    // welldyn, lane E1 (6.5): three tabs on one screen; at 1366x633 Results is longer with a long run on the page
    ...Object.fromEntries(['welldyn', 'welldyn/live', 'welldyn/setup', 'welldyn/results', 'welldyn/*'].map((k) => [k, { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.2 }])),
    buildup: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 }, 'buildup/data': { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 }, 'buildup/well': { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 }, 'buildup/tests': { '1440x900': 1, '1280x720': 1.1, '1366x768': 1, '1366x633': 1.2 },
    'buildup/trend': { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 }, 'buildup/review': { '1440x900': 1, '1280x720': 1.1, '1366x768': 1, '1366x633': 1.1 }, 'buildup/report': { '1440x900': 1, '1280x720': 1.3, '1366x768': 1.2, '1366x633': 1.4 },
    schematic: { '1440x900': 1.1, '1280x720': 1.2, '1366x768': 1.2, '1366x633': 1.2 },
    // schematic, lane D: the tab Report scrolls (4.2). The small tabs (row, checks, the sections of Well data) are opened after the last big one, so they are looked at
    // with Report in front: the same length, and nothing is said about them here. Their own size is in prism-build/tests/schem-content.test.js and in the hand-over of 6.4
    ...Object.fromEntries(['report', 'row', 'checks', 'ref', 'casing', 'perfs', 'plugs', 'forms', 'marks', 'lines', 'survey', 'surface', 'wp'].map((k) => ['schematic/' + k, { '1440x900': 2.6, '1280x720': 3.3, '1366x768': 3.1, '1366x633': 3.7 }])),
    wellos: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.1 },      // 6.6: six panes, one picture
    modbus: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6: seven panes; the tag table slides in its own box
    'modbus/bridge': { '1440x900': 1, '1280x720': 1.4, '1366x768': 1.3, '1366x633': 1.7 },      // a guide to read
    historian: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6: one bar, four panes
    'historian/storage': { '1440x900': 1, '1280x720': 1.1, '1366x768': 1, '1366x633': 1.2 },      // not a daily tab: retention, engine and purge under each other
    hydrate: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    cheminj: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    pipelife: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    esdhi: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6 (lane M2): the safety pages in the frame of WTS_pageKit
    esdlo: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    liquidline: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    h2sroe: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    sep: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6: fields left, results right
    seprate: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6: fields left, results right
    sephand: { '1440x900': 1, '1280x720': 1.1, '1366x768': 1.1, '1366x633': 1.2 },      // 6.6: each of the three tabs
    heater: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6: fields left, results right
    wellkill: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.1 },      // 6.6: each of the five tabs
    complfluids: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    'complfluids/*': { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.2 },
    vessel: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    tank: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1.1 },      // 6.6: five cards
    pumpsz: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    arc: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    aircomp: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    gascloud: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.8: fields left, drawing and distances right
    flare: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6: each of its tabs
    flareghg: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6: fields left, results right
    dispersion: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6: fields left, results right
    prv: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6: each of its tabs
    flamearr: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },      // 6.6: fields left, results right
    gascalc: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    fluid: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    gaspvt: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    chem: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    scale: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    gensz: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    cablesz: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    vdrop: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    elec: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    units: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
    analogsig: { '1440x900': 1, '1280x720': 1, '1366x768': 1, '1366x633': 1 },
  },
  known: {
    layout: {                      // measured with the help panel shut and open (6.3, step "Together"): beside the open panel a page is narrower, so a few more small controls count
      cablesz: { small: 4 },
      bottomsup: { small: 1 },
      casing: { small: 2 },
      chem: { small: 1 },
      cheminj: { small: 25 },
      choke: { small: 10 },
      chokecnv: { small: 4 },
      chokeflow: { small: 4 },
      chokeperf: { small: 4 },
      clientinfo: { small: 3 },
      elec: { small: 4 },
      complfluids: { small: 1 },
      flare: { small: 6 },
      flareghg: { small: 1 },
      esdhi: { small: 2 },
      esdlo: { small: 2 },
      gasdeliv: { small: 4 },      // the four tabs of the hub: 27 px high on touch, a matter of the kit
      gaslift: { small: 4 },
      help: { small: 203 },      // 6.8: four more tasks; 6.7: three more tasks, one small link each
      home: { small: 8 },
      integrity: { small: 146 },      // 6.4 looks once more, at 844x390 with the help open: this page, modbus and proving have a few more findings by that, in release 6.3 the same number
      hydrate: { small: 48 },
      modbus: { small: 166 },
      oilipr: { small: 4 },
      prism: { small: 5 },      // the buttons of the plot switch: 34 px in their box of 36 px
      prv: { small: 3 },
      proving: { small: 18 },
      schematic: { small: 2 },      // Undo and × in the status line: 34 px in a line of 36 px
      units: { small: 1 },
      vdrop: { small: 4 },
      sep: { small: 3 },
      sephand: { small: 3 },
      seprate: { small: 3 },
      wellos: { small: 11 },
      wellperf: { small: 4 },      // the four tabs of the hub on touch: 27 px, drawn by the header of the page as on the other hubs
    },
    keys: {
      cheminj: { 'far first field': 1 },
      help: { covered: 20 },      // 6.8: four more tasks; 6.7: the same links of the list of tasks, three more of them
      gascloud: { 'far first field': 1 },      // 6.8: three tabs, the weather of the drawing, three menus, five answers and the lines under them stand before the fields
      choke: { 'far first field': 1 },      // hub tabs, Take from and the answers stand before the fields, as on the next ones
      chokeperf: { 'far first field': 1 },
      esdhi: { 'far first field': 1 },
      esdlo: { 'far first field': 1 },
      liquidline: { 'far first field': 1 },
      elec: { 'far first field': 1 },      // 6.6: "take out of the report" beside the title of the first card, only while a calculator with typical values was put into the report
      gaspvt: { 'far first field': 1 },      // 6.8: three tabs, three menus and the answers stand before the fields
      flowline: { 'far first field': 1 },      // 6.6: three tabs, three menus and four answers stand before the strip, as on the next three
      noise: { 'far first field': 1 },      // 6.8: five tabs, two menus, six answers and the row of sources stand before the first field
      lineheat: { 'far first field': 1 },      // as flowline: two tabs, three menus and four answers
      gasdeliv: { 'far first field': 1 },      // gasdeliv, gaslift, oilipr: hub tabs, tool row (3 or 4 menus) and answers stand before the fields
      bottomsup: { 'far first field': 1 },      // 6.6: tabs, two menus and six answers stand before the first field
      gaslift: { 'far first field': 1 },
      oilgas: { 'far first field': 1 },      // 6.6: tool row and four answers stand before the readings, as on flowline
      modbus: { 'far first field': 1 },      // the bar of a running page: add, import, live values, more, Mini WellOS
      oilipr: { 'far first field': 1 },
      testlog: { 'far first field': 1 },      // 6.6: four tabs, five buttons and seven answers stand before the fields; "+ Reading" and Enter lead into the sheet
      sepqc: { 'far first field': 1 },
      proving: { 'far first field': 1 },      // four tabs, five buttons and five answers stand before the runs
      leakrate: { 'far first field': 1 }, welldepth: { 'far first field': 1 },      // 6.8: four hub tabs, tabs, two or three menus and four answers stand before the first field
      welldyn: { 'far first field': 1 },      // as for wts: the bar of a running model stands before the values
      wells: { 'far first field': 1 },
      wts: { 'far first field': 1 },      // the bar of a running test stands before the values
    },
    access: {
      integrity: { contrast: 6 },
      wellos: { contrast: 14 },
      testlog: { contrast: 14 },
    },
    app: {},
  },
  // ── the ways of the shared parts (3.2, 3.9, 3.14): clicks at most. The tasks of the modules come with them. ──
  tasks: [
    // group C of 6.8
    { name: 'Noise: how long at 20 ft from the valve', route: 'noise', clicks: 2, do: [{ click: '#wts_t_noise_people' }, { click: '#ns_p2_d1' }, { type: '20' }, { key: 'Enter', wait: 200 }], check: 'WTS_state.noise.result.ppl.ok && document.getElementById("ns_p2_d1").value === "20" && /At 20 ft|, at 20 ft/.test(document.getElementById("ns_res").textContent)' },
    // lane P2 of 6.6
    { name: 'Generator: one motor more', route: 'gensz', clicks: 1,      // the filled page has three motors
      do: [{ click: '.pk-mot .pgk-add', wait: 200 }], check: 'document.querySelectorAll("#gs_motors .fg-grid").length === 4 && !document.querySelector("#gs_res .wts-stale")' },
    { name: 'Cable for 120 A over 250 m, all sizes', route: 'cablesz', clicks: 3, do: [{ click: '#cs_i' }, { type: '120' }, { key: 'Enter' }, { click: '#cs_l' }, { type: '820.21' }, { key: 'Enter', wait: 200 }, { click: '#cs_res .pgk-col', wait: 100 }], check: '/Recommended: 70 mm²/.test(document.getElementById("cs_res").textContent) && document.querySelectorAll("#cs_res td:not(.pgk-x)").length === 80' },
    { name: 'Pump: a pipe length in metres on a Field page', route: 'pumpsz', clicks: 1, do: [{ click: '#ps_ld + .wts-u' }, { type: '200 m' }, { key: 'Enter', wait: 200 }], check: 'Math.abs(+WTS_units.storedNow(document.getElementById("ps_ld")) - 200) < 1e-6' },
    { name: '150 bar in psi', route: 'units', clicks: 2, do: [{ click: '#pgBody .tab-btn:nth-child(3)', wait: 100 }, { click: '#uc_val' }, { type: '150 bar' }, { key: 'Enter', wait: 200 }], check: '/2,175\\.56/.test(document.getElementById("uc_res").value)' },
    // end lane P2
    { name: 'Nodal Analysis: the rate at another bean', route: 'wellperf', clicks: 1, do: [{ click: '#wp_bean' }, { type: '44' }, { key: 'Enter', wait: 900 }], check: 'WTS_wellperf_page.state().M.surface.choke.bean64 === 44' },
    { name: 'Nodal Analysis: tubing sizes for a rate', route: 'wellperf', clicks: 4, do: [{ click: '#wp_steps [data-step="8"]' }, { click: '#wp_stl [data-st=tub]' }, { click: '#wp_tq' }, { type: '700' }, { key: 'Enter' }, { click: '#wp_solve', wait: 5000 }], check: 'document.querySelectorAll("#wp_tubres tr").length > 6' },
    { name: 'Nodal Analysis: compare, tune, apply', route: 'wellperf', clicks: 5, do: [{ click: '#wp_steps [data-step="6"]' }, { click: '#wp_solve', wait: 2500 }, { click: '#wts_t_wellperf_s6_tune' }, { click: '#wp_solve', wait: 4000 }, { click: '[data-act=tuneapply]', wait: 800 }], check: 'Math.abs(WTS_wellperf_page.state().M.system.mult.hl - 1.064) < 0.001' },
    { name: 'Save the project', route: 'aga3', clicks: 1, do: [{ click: '[data-act=save]', wait: 400 }], check: '__out.some((x) => /\\.h2oilproj$/.test(x))' },
    { name: 'New project', route: 'aga3', clicks: 2, do: [{ click: '[data-role=filebtn]' }, { click: '[data-act=new]', wait: 300 }], check: '!localStorage.getItem("wts_aga3")' },
    { name: 'Metric', route: 'aga3', clicks: 2, do: [{ click: '#pgUnitsBtn' }, { click: '#wts_units_metric' }], check: 'WTS_units.getSystem() === "metric"' },
    { name: 'Standard conditions at 15 °C', route: 'aga3', clicks: 2, do: [{ click: '#pgUnitsBtn' }, { pick: ['#wts_base_select', '15C_101.325'] }], check: 'WTS_baseConditions.isSet()' },
    { name: 'Site atmospheric pressure', route: 'aga3', clicks: 2, do: [{ click: '#pgUnitsBtn' }, { click: '#wtsSetPatm' }, { type: '12.2' }, { key: 'Enter' }], check: 'WTS_baseConditions.patm.get() === 12.2' },
    { name: 'Report as PDF', route: 'aga3', clicks: 1, do: [{ click: '[data-pdf]', wait: 500 }], check: '__out.length === 1' },
    { name: 'CSV table', route: 'aga3', clicks: 2, do: [{ click: '#pgExportBtn' }, { click: '#pgExportPanel [onclick^=exportPageCSV]', wait: 300 }], check: '__out.some((x) => /\\.csv$/.test(x))' },
    { name: 'Workbook', route: 'aga3', clicks: 2, do: [{ click: '#pgExportBtn' }, { click: '#pgExportPanel [onclick^=exportPageXLSX]', wait: 1200 }], check: '__out.some((x) => /\\.xlsx$/.test(x))' },
    { name: 'Quick Report', route: 'aga3', clicks: 1, do: [{ wait: 2500, key: 'Shift' }, { click: '#wts_quick_report_host button', wait: 600 }], check: '__out.length === 1' },
    { name: 'Hide the menu', route: 'aga3', clicks: 1, do: [{ click: '#navHideBtn' }], check: 'document.body.classList.contains("nav-off")' },
    { name: 'Another page while the menu is hidden', route: 'aga3', clicks: 2, seed: { wts_ui_nav_hidden: '1' }, do: [{ click: '#navOpenBtn' }, { click: '#sidebar .nav-btn[data-p=orifice]', wait: 200 }], check: 'document.getElementById("pgTitle").textContent.indexOf("Orifice Plate") === 0 && !document.body.classList.contains("nav-pop")' },
    { name: 'A pressure in bar', route: 'aga3', clicks: 1, do: [{ click: '#a_Ps + .wts-u' }, { type: '150 bar' }, { key: 'Enter' }], check: 'Math.abs(parseFloat(WTS_units.displayValue(document.getElementById("a_Ps"))) - 2175.6) < 0.1' },
    { name: 'A field by its name', route: 'aga3', clicks: 0, do: [{ key: 'Control+k' }, { type: 'flowing temp' }, { key: 'Enter' }], check: 'document.activeElement.id === "a_Tf"' },
    { name: 'A page from the dashboard', route: 'home', clicks: 1, do: [{ click: '.dash-card[data-id=choke]', wait: 200 }], check: 'document.getElementById("pgTitle").textContent.indexOf("Dual Choke") === 0' },
    { name: 'Save the project on the phone', route: 'aga3', size: '390x844', touch: 1, clicks: 2, do: [{ click: '#pgMoreBtn' }, { click: '[data-act=save]', wait: 400 }], check: '__out.some((x) => /\\.h2oilproj$/.test(x))' },
    { name: 'Metric on the phone', route: 'aga3', size: '390x844', touch: 1, clicks: 2, do: [{ click: '#pgMoreBtn' }, { click: '#wts_units_metric' }], check: 'WTS_units.getSystem() === "metric"' },
    { name: 'A page from the dashboard of the phone', route: 'home', size: '390x844', touch: 1, clicks: 2, do: [{ click: '.dash-sec[data-group^=Metering] .dash-group-b' }, { click: '.dash-card[data-id=choke]', wait: 200 }], check: 'document.getElementById("pgTitle").textContent.indexOf("Dual Choke") === 0' },
    // gaslift, gasdeliv, oilipr (lane C2, 6.5)
    { name: 'Gas lift: another wellhead pressure, read the injection point', route: 'gaslift', size: '1280x720', clicks: 1, do: [{ click: '#gl_pwh' }, { type: '200' }, { key: 'Enter' }], check: 'Math.abs(+WTS_units.runCanonical(() => document.getElementById("gl_pwh").value) - 200) < 1e-6 && WTS_state.gaslift.ok && document.getElementById("pgBody").scrollTop === 0' },
    { name: 'Gas lift: a refused value, then the right one', route: 'gaslift', size: '1280x720', clicks: 2, do: [{ click: '#gl_pwh' }, { type: '5000' }, { key: 'Enter', wait: 200 }, { click: '#gl_pwh', wait: 200 }, { type: '150' }, { key: 'Enter' }], check: '+WTS_units.runCanonical(() => document.getElementById("gl_pwh").value) === 150' },
    { name: 'Oil IPR: a refused value in a row, then the right one', route: 'oilipr', size: '1280x720', clicks: 2, do: [{ click: '#oi_fe' }, { type: '9' }, { key: 'Enter', wait: 200 }, { click: '#oi_fe', wait: 200 }, { type: '1.2' }, { key: 'Enter' }], check: '+document.getElementById("oi_fe").value === 1.2' },
    { name: 'Gas lift: a value by its short name', route: 'gaslift', clicks: 0, do: [{ key: 'Control+k' }, { type: 'total glr' }, { key: 'Enter' }], check: 'document.activeElement.id === "gl_glr"' },
    { name: 'Gas lift: the valves into Nodal Analysis', route: 'gaslift', clicks: 2, do: [{ click: '#gl_send' }, { click: '#gl_send + .wts-p button:nth-of-type(2)', wait: 500 }], check: 'document.getElementById("wp_lift").value === "gaslift" && WTS_wp_model.readRaw().rec.glValves.length > 0' },
    { name: 'Gas deliverability: test points from a table', route: 'gasdeliv', size: '1280x720', clicks: 3, do: [{ click: '#gd_imp' }, { click: '#gd_imp + .wts-p button:nth-of-type(2)', wait: 200 }, { type: 'q (MSCFD),pwf (psia)\n2000,1750\n4000,1500' }, { click: '#gd_impbox [data-csv=import]', wait: 200 }], check: 'document.getElementById("gd_impbox").hidden && +WTS_units.runCanonical(() => document.getElementById("gd_q2").value) === 4000 && document.getElementById("pgBody").scrollTop === 0' },
    { name: 'Gas deliverability: the inflow into Nodal Analysis', route: 'gasdeliv', clicks: 3, do: [{ click: '#gd_send' }, { click: '#gd_send + .wts-p button:nth-of-type(1)', wait: 500 }, { click: '.wts-take-f button:last-child', wait: 300 }], check: 'document.getElementById("wp_ipr").value === "backPressure" && document.getElementById("wp_ip_C").getClientRects().length > 0' },
    { name: 'Oil IPR: the rate at another pressure', route: 'oilipr', size: '1280x720', clicks: 1, do: [{ click: '#oi_pwfd' }, { type: '800' }, { key: 'Enter' }], check: '+WTS_units.runCanonical(() => document.getElementById("oi_pwfd").value) === 800 && WTS_state.oilipr.ok && document.getElementById("pgBody").scrollTop === 0' },
    { name: 'Gas deliverability on the phone: the example', route: 'gasdeliv', size: '390x844', touch: 1, clicks: 2, do: [{ click: '#gd_more' }, { click: '#gd_more + .wts-p button:nth-of-type(1)', wait: 200 }], check: 'Math.abs(WTS_state.gasdeliv.aofCn - 9033.5) < 1' },
    // ── testlog, clientinfo, wells (lane T1 of 6.6): the pages as _ui63-cases.js leaves them ──
    { name: 'Test Data Sheet: one more reading, typed', route: 'testlog', size: '1280x720', clicks: 2, do: [{ click: '#wts_t_testlog_readings' }, { click: '#tl_add' }, { type: '1800' }, { key: 'Enter' }, { type: '1798' }, { key: 'Enter', wait: 200 }], check: 'WTS_testlog.rows().length === 11 && WTS_testlog.rows()[10].t === 10 && WTS_testlog.rows()[10].whp_psig === 1800 && WTS_testlog.rows()[10].whp2_psig === 1798 && document.getElementById("pgBody").scrollTop === 0' },
    { name: 'Test Data Sheet: a pressure in bar', route: 'testlog', clicks: 2, do: [{ click: '#wts_t_testlog_readings' }, { click: '#tl_grid [data-r="0"][data-k="whp_psig"]' }, { type: '150 bar' }, { key: 'Enter', wait: 200 }], check: 'Math.abs(WTS_testlog.rows()[0].whp_psig - 2175.57) < 0.01' },
    { name: 'Test Data Sheet on the phone: one more reading', route: 'testlog', size: '390x844', touch: 1, clicks: 2, do: [{ click: '#wts_t_testlog_readings' }, { click: '#tl_add' }, { type: '1800' }, { key: 'Enter', wait: 200 }], check: 'WTS_testlog.rows().length === 11 && WTS_testlog.rows()[10].whp_psig === 1800' },
    { name: 'Client & Well Info: the name of the well', route: 'clientinfo', clicks: 1, do: [{ click: '#ci_well' }, { key: 'Control+a' }, { type: 'Beta-2' }, { key: 'Enter', wait: 1500 }], check: 'JSON.parse(localStorage.h2oil_client_info).well === "Beta-2"' },
    { name: 'Well Comparison: open another well', route: 'wells', clicks: 1, do: [{ click: '#mw_table [data-mw-open=w2]', wait: 500 }], check: 'WTS_wells.active() === "w2" && !!document.getElementById("mw_table")' },
    // orifice (lane M1, 6.6): in Metric the short plate table shows every number whole, its buttons too
    { name: 'Orifice in Metric: the plate table is not cut', route: 'orifice', size: '1280x720', seed: { wts_unit_system: 'metric' }, clicks: 1, do: [{ click: '#op_SG' }, { type: '0.65' }, { key: 'Enter', wait: 300 }], check: '(() => { const b = document.querySelector("#op_res table").parentNode; return WTS_units.getSystem() === "metric" && document.querySelectorAll("#op_res .op-go").length === 7 && b.scrollWidth <= b.clientWidth + 1 && [...document.querySelectorAll(".pgk .wts-fold-v")].every((e) => e.scrollWidth <= e.clientWidth + 1); })()' },
    // ── welldyn (lane E1): the page as _ui63-cases.js leaves it: the gas well has loaded up and stands shut in at 2 h 30 ──
    { name: 'Open the well again', route: 'welldyn', clicks: 1, do: [{ click: '#wd_shut', wait: 200 }], check: 'WTS_welldyn_page.sim().state.t > 0 && document.getElementById("wd_shut").textContent.trim() === "Shut in"' },
    { name: 'Separator pressure', route: 'welldyn', clicks: 1, do: [{ click: '#wd_psep' }, { type: '750' }, { key: 'Enter', wait: 200 }], check: 'WTS_welldyn_page.sim().state.psep_psig === 750' },
    { name: 'A new run, played', route: 'welldyn', clicks: 3, do: [{ pick: ['#wd_preset', 'foamer'], wait: 200 }, { click: '[data-act=askyes]', wait: 300 }, { click: '#wd_play', wait: 700 }], check: 'WTS_welldyn_page.state().playing && WTS_welldyn_page.sim().state.t < 1800' },
    { name: 'A bean at a later time', route: 'welldyn', clicks: 4, do: [{ click: '[data-wts-tab=setup]', wait: 200 }, { click: '#wd_ev_t' }, { type: '3' }, { click: '#wd_ev_v' }, { type: '24' }, { click: '[data-act=evadd]', wait: 200 }], check: 'WTS_welldyn_page.state().events.some((e) => e.t === 10800 && e.args.bean64 === 24)' },
    { name: 'Read the checks of a run', route: 'welldyn', clicks: 1, do: [{ click: '[data-wts-tab=results]', wait: 200 }], check: 'document.getElementById("wd_rverd").getBoundingClientRect().bottom < innerHeight && /Mass balance/.test(document.getElementById("wd_rverd").textContent)' },
    { name: 'The wellbore and then the charts on the phone', route: 'welldyn', size: '390x844', touch: 1, clicks: 1, do: [{ click: '#wd_showh button:has-text("Charts")', wait: 200 }], check: 'document.getElementById("wd_cv_rates").getClientRects().length > 0' },
  ],
};
