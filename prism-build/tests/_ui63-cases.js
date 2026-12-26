// ui-check.js --compare: what is entered on each page besides its defaults (docs/UI-PLAN.md 8.1).
// Every page gets the same steps without an entry here:
//   open      as it opens                                  calc    its Calculate buttons pressed
//   example   its own "Load example / demo" button         second  every number x 1.1, one entry (input + change) each, then Calculate
//   edge      the first number of the page empty, the first list on its last choice, then Calculate
// An entry of a route: skip: [steps left out], free: [ids that `second` and `edge` leave alone], wait: ms of page time after a step,
//   demo: a selector for the example button, own: [[name, function body run in the page], …] extra steps after `calc`;
//   lists: selector of steps that are no [role=tablist] and no .tabs, tabs: how many tabs the page draws itself besides the open one (ui-check-tabs.js
//   opens them all; fewer = the run fails), tabWait: ms after a tab,
//   tabsFrom: the window width from which the tabs are there (Well Dynamics has a list in their place on the phone).
// One marked block per route (7.4): a lane changes only the blocks of its own routes.
'use strict';
const BUILDUP = `var o = ["Time (h),Pressure (psia),Oil rate (STB/d)", "0,4350,1450"], T = [], M = 162.6 * 1450 * 1.28 * 0.9 / 3570;
  var dp = function (t) { return M * (Math.log10(t * 85 / (0.19 * 0.9 * 1.4e-5 * 0.354 * 0.354)) - 3.23 + 0.8686 * 6); };
  for (var t = 0.01; t < 36; t *= 1.12) T.push(t); T.push(36); for (var d = 0.005; d < 72; d *= 1.08) T.push(36 + d);
  T.forEach(function (t) { o.push(t.toPrecision(12) + "," + (4350 - dp(t) + (t > 36 ? dp(t - 36) : 0)).toFixed(4) + "," + (t > 36 ? 0 : 1450)); });
  window.PRiSM_gotoStep(1); var e = document.getElementById("prism_data_paste"); e.value = o.join("\\n"); e.dispatchEvent(new Event("input", { bubbles: true })); document.getElementById("prism_data_parse").click();
  window.PRiSM_setWell({ q: 1450, pi: 4350, h: 42, phi: 0.19, B: 1.28, mu: 0.9, ct: 1.4e-5 }, { source: "user" });`;
const MODE = (m) => `var s = document.getElementById("prism_testtype"); s.value = "${m}"; s.dispatchEvent(new Event("input", { bubbles: true })); s.dispatchEvent(new Event("change", { bubbles: true }));`;
const RATES = `var o = ["Time (d),Oil rate (STB/d)"]; for (var i = 0; i < 60; i++) { var t = 1 + i * 30.4; o.push(t + "," + (1200 / Math.pow(1 + 0.0024 * t, 1.25)).toFixed(3)); }
  window.PRiSM_gotoStep(1); var e = document.getElementById("prism_data_paste"); e.value = o.join("\\n"); e.dispatchEvent(new Event("input", { bubbles: true })); document.getElementById("prism_data_parse").click(); ${MODE('rate')}`;
const DFIT = (d) => `${MODE('dfit')} window.PRiSM_dfit_ui.loadDemo("${d}"); window.PRiSM_dfit_analyse();`;
// PRiSM: --compare goes through all three modes one after the other; the parts that look at one state of the page take the pressure test, or UI_PRISM=rate | dfit
const RATE_STEPS = [['rates only', RATES], ['decline', 'window.PRiSM_analyse();'], ['its last steps too', 'void 0;']],
  DFIT_STEPS = [['dfit', DFIT('reference')], ['dfit worked out', 'void 0;']].concat(process.argv.includes('--compare') ? [['dfit with a range', DFIT('contact')], ['range worked out', 'void 0;']] : []);
// Well Dynamics: an example of Nodal Analysis as the well of the page, then a run through the page's own hook, the same seconds on both pages
const WD = (ex) => `var e = window.WTS_wellperf_page.examples()["${ex}"], t = JSON.parse(JSON.stringify(e.tables)); if (t.pump === "example") t.pump = JSON.parse(JSON.stringify(window.WTS_wp_esp.example()));
  localStorage.removeItem("wts_wellperf_model"); window.WTS_wp_model.write(t); localStorage.setItem("wts_page_wellperf", JSON.stringify({ f: e.scalars })); window.WTS_welldyn_page.build();`;
const WDRUN = (s) => `var P = window.WTS_welldyn_page; P.sim().run(${s}); P.step(); P.step();`;
const WDSET = (o) => `var o = ${JSON.stringify(o)}; Object.keys(o).forEach(function (k) { var e = document.getElementById(k); if (e.type === "checkbox") e.checked = o[k]; else e.value = o[k]; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); });`;
module.exports = {
  // ── shared ──
  home: { skip: ['calc', 'example', 'second', 'edge'] },
  help: { skip: ['calc', 'example', 'second', 'edge'] },
  releasenotes: { skip: ['calc', 'example', 'second', 'edge'] },
  privacy: { skip: ['calc', 'example', 'second', 'edge'] },
  gaevents: { skip: ['calc', 'example', 'second', 'edge'] },
  wells: { skip: ['example', 'second', 'edge'] },
  // efficiency and transmissivity x 1.1 are refused; the page then draws a picture with that sentence only, and whether the report takes such a
  // nearly empty picture hangs on its width (in 6.2.1 too)
  flare: { free: ['fl_eff', 'fl_tau'], tabs: 3 },
  // ── wts (lane A) ──
  // the lists stand in another order since 6.4: `edge` takes the leg in service on both pages, `lists` sets the others by name
  wts: { wait: 1500, free: ['wts_dsRating'], own: [['lists', '[["wts_dsRating","15000"],["wts_ck2Pos","midcoil"],["wts_bypass","1"],["wts_sepByDest","line"],["wts_lpNps","4"],["wts_nps3","4"],["wts_sch3","80"],["wts_lineLaw","bb"],["wts_ckLaw","sachdeva"]].forEach(function (x) { var e = document.getElementById(x[0]); e.value = x[1]; if (e.selectedIndex < 0) throw new Error(x[0]); e.dispatchEvent(new Event("change", { bubbles: true })); });']] },
  // ── prism (lanes B1, B2): its report does not read the page; the sample data give it a fit ──
  prism: { kit: true, skip: ['calc', 'example', 'second', 'edge'], wait: 1500, exports: ['pdf', 'csv', 'json', 'copy', { name: 'report', js: 'window.PRiSM_reportModel ? window.PRiSM_reportModel() : null' }], own: [['data', 'window.PRiSM_loadDemoData ? window.PRiSM_loadDemoData() : (document.querySelector("#prism_load_demo, [data-act=demo]") || {click:function(){}}).click();'], ['fit', 'if (window.PRiSM_analyse) window.PRiSM_analyse();'],
    // a build-up of the closed form (k 85 md, S 6) with the wellbore radius left at its typical value
    ['build-up', BUILDUP], ['fit of the build-up', 'window.PRiSM_analyse();'], ['its last steps', 'void 0;'], ['net pay changed after the fit', 'window.PRiSM_setWell({ h: 84 }, { source: "user" });']].concat(process.argv.includes('--compare') ? RATE_STEPS.concat(DFIT_STEPS) : { rate: RATE_STEPS, dfit: DFIT_STEPS }[process.env.UI_PRISM] || []) },
  // ── schematic (lane D): its own examples; the report of the well, once in the True view and once with a comma as the decimal mark ──
  schematic: { kit: true, skip: ['calc', 'example', 'second', 'edge'], own: [
    ['three strings and tubing', 'window.WTS_schem_page.load(window.WTS_schem_lib.SAMPLES.a1.build(), "t");'],
    ['test string', 'window.WTS_schem_page.load(window.WTS_schem_lib.SAMPLES.h8.build(), "t");'],
    ['string inside', 'window.WTS_schem_page.load(window.WTS_schem_lib.SAMPLES.i9.build(), "t");'],
    ['deviated well', 'window.WTS_schem_page.load(window.WTS_schem_lib.SAMPLES.d4.build(), "t");'],
    ['deviated well, along its path', 'var P = window.WTS_schem_page, S = window.WTS_schem; P.commit(S.op.setView(P.model(), { mode: "true" }), "True view");'],
    ['string landed deeper', 'var P = window.WTS_schem_page, S = window.WTS_schem, M = P.model(), s = M.strings.filter(function (x) { return x.role === "tubing" || x.role === "work"; })[0], d = S.depths(M, P.api().ctx()).byString[s.id].bot; P.commit(S.op.setBottom(M, s.id, d - 13.5, { fmt: window.WTS_schem_fmt }), "Land");'],
    ['comma as the decimal mark', 'localStorage.setItem("wtspref_decimal_comma", "1"); var P = window.WTS_schem_page; P.load(window.WTS_schem_lib.SAMPLES.a1.build(), "t");'],
  ] },
  // ── welldyn (lane E1): the fields of the strip act on the well at once since 6.5, so `second` leaves them alone; the steps enter them the same way on both pages ──
  welldyn: { kit: true, skip: ['calc', 'example', 'second', 'edge'], wait: 1200, own: [
    ['gas lift', `${WD('gl')} window.WTS_welldyn_page.scenario("glunload"); ${WDRUN(1200)}`], ['pump', `${WD('esp')} window.WTS_welldyn_page.scenario("steady"); ${WDRUN(600)}`],
    ['gas well', WD('gas')], ['it loads up', `window.WTS_welldyn_page.scenario("gasload"); ${WDRUN(7200)}`], ['shut in', `window.WTS_welldyn_page.shut(); ${WDRUN(1800)}`],
    ['a case', `${WDSET({ wd_case_name: 'Loading A', wd_notes: 'Checked against the test of May' })} window.WTS_welldyn_page.caseSave();`],
  ].concat(process.argv.includes('--compare') ? [      // the other parts look at the well that loaded up
    ['own reservoir, static start', `${WDSET({ wd_resmode: 'transient', wd_k: 12, wd_h: 60, wd_phi: 0.14, wd_ct: 0.00012, wd_mu: 0.022, wd_rw: 0.354, wd_re: 1800, wd_S: 3, wd_cells: 40, wd_dur: 6, wd_temp: 'relax', wd_belfroid: true })} window.WTS_welldyn_page.build(); ${WDRUN(1200)}`],
    ['a replay file, comma as the decimal mark', 'window.WTS_a11y.decimalComma(true); var P = window.WTS_welldyn_page; P.load(JSON.stringify(P.runFile())); window.calcWellDyn();'],
  ] : []) },
  // ── buildup (lane E2) ──
  buildup: { wait: 4000 },
  // ── wellperf (lane C1) ──
  wellperf: { wait: 1500, lists: '#wp_steps', tabs: 20, own: [['well', 'var b = document.querySelector(".wp-exs button"); if (b) b.click();']] },
  // ── pages with tabs of their own ──
  prv: { tabs: 3 }, fluid: { tabs: 2 }, units: { tabs: 9 }, integrity: { tabs: 5 },
  bottomsup: { tabs: 1 },
  // ── live data: nothing is entered, no device is asked ──
  modbus: { skip: ['example', 'second', 'edge'] },
  historian: { skip: ['example', 'second', 'edge'] },
  wellos: { skip: ['example', 'second', 'edge'] },
};
