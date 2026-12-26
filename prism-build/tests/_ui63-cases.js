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
  prism: { skip: ['calc', 'example', 'second', 'edge'], wait: 1500, lists: '#prism_steps', tabs: 7, own: [['data', 'window.PRiSM_loadDemoData ? window.PRiSM_loadDemoData() : (document.querySelector("#prism_load_demo, [data-act=demo]") || {click:function(){}}).click();'], ['fit', 'if (window.PRiSM_analyse) window.PRiSM_analyse();']] },
  // ── schematic (lane D): its own examples; the report of the well, once in the True view and once with a comma as the decimal mark ──
  schematic: { skip: ['calc', 'example', 'second', 'edge'], own: [
    ['three strings and tubing', 'window.WTS_schem_page.load(window.WTS_schem_lib.SAMPLES.a1.build(), "t");'],
    ['test string', 'window.WTS_schem_page.load(window.WTS_schem_lib.SAMPLES.h8.build(), "t");'],
    ['string inside', 'window.WTS_schem_page.load(window.WTS_schem_lib.SAMPLES.i9.build(), "t");'],
    ['deviated well', 'window.WTS_schem_page.load(window.WTS_schem_lib.SAMPLES.d4.build(), "t");'],
    ['deviated well, along its path', 'var P = window.WTS_schem_page, S = window.WTS_schem; P.commit(S.op.setView(P.model(), { mode: "true" }), "True view");'],
    ['string landed deeper', 'var P = window.WTS_schem_page, S = window.WTS_schem, M = P.model(), s = M.strings.filter(function (x) { return x.role === "tubing" || x.role === "work"; })[0], d = S.depths(M, P.api().ctx()).byString[s.id].bot; P.commit(S.op.setBottom(M, s.id, d - 13.5, { fmt: window.WTS_schem_fmt }), "Land");'],
    ['comma as the decimal mark', 'localStorage.setItem("wtspref_decimal_comma", "1"); var P = window.WTS_schem_page; P.load(window.WTS_schem_lib.SAMPLES.a1.build(), "t");'],
  ] },
  // ── buildup (lane E2) ──
  buildup: { wait: 4000 },
  // ── wellperf (lane C1) ──
  wellperf: { wait: 1500, lists: '#wp_steps', tabs: 20, own: [['well', 'var b = document.querySelector(".wp-exs button"); if (b) b.click();']] },
  // ── pages with tabs of their own ──
  prv: { tabs: 3 }, fluid: { tabs: 2 }, units: { tabs: 9 }, integrity: { tabs: 5 }, welldyn: { tabs: 6, tabsFrom: 601 },
  bottomsup: { tabs: 1 },
  // ── live data: nothing is entered, no device is asked ──
  modbus: { skip: ['example', 'second', 'edge'] },
  historian: { skip: ['example', 'second', 'edge'] },
  wellos: { skip: ['example', 'second', 'edge'] },
};
