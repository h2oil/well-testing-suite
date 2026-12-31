// ui-check.js --compare: what is entered on each page besides its defaults (docs/UI-PLAN.md 8.1).
// Every page gets the same steps without an entry here:
//   open      as it opens                                  calc    its Calculate buttons pressed
//   example   its own "Load example / demo" button         second  every number x 1.1, one entry (input + change) each, then Calculate
//   edge      the first number of the page empty, the first list on its last choice, then Calculate
// An entry of a route: skip: [steps left out], free: [ids that `second` and `edge` leave alone], wait: ms of page time after a step, press: a Calculate button without a function name (pages that work out by themselves are read after a press on both sides),
//   demo: a selector for the example button, own: [[name, function body run in the page], …] extra steps after `calc`;
//   lists: selector of steps that are no [role=tablist] and no .tabs, tabs: how many tabs the page draws itself besides the open one (ui-check-tabs.js
//   opens them all; fewer = the run fails), tabWait: ms after a tab,
//   oldTabs: beginning of the ids of the old page's own tabs, or {tab here: id there}, when the report follows the open tab (Integrity, Bottoms Up),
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
const WP_SET = (l) => JSON.stringify(l) + '.forEach(function (x) { var e = document.getElementById(x[0]); if (!e) throw new Error(x[0]); if (e.type === "checkbox") e.checked = x[1]; else e.value = x[1]; e.dispatchEvent(new Event("change", { bubbles: true })); });';      // one after the other in one turn: only 'change', the unit layer lets go of an 'input' that stops in the strip in the next one
const WP_EX = (k) => 'for (var i = 0; i < 2; i++) { var b = document.querySelector("[data-act=example][data-ex=' + k + ']"); if (i === 0 || /Press again/.test(b.textContent)) b.click(); }';      // a changed well asks first since 6.5
const WP_ACT = (n, act) => 'WTS_wellperf_page.goStep(' + n + '); var b = document.querySelector("[data-act=' + act + ']"); if (!b) throw new Error("' + act + '"); b.click();';
const WP_REPORT = `(function () {
  var P = window.WTS_wellperf_page, neu = typeof P.frame === 'function', was = localStorage.getItem('wtspref_wp_step'), out = {}, order = [], charts = {};
  function line(it) { if (it.type === 'chart') return 'chart'; if (it.type === 'table') return (it.head || []).join(' | ') + ' // ' + (it.rows || []).map(function (r) { return r.map(function (c) { return c && typeof c === 'object' ? c.t : c; }).join(' | '); }).join(' / ');
    return [it.type, it.label, it.value, it.unit, it.text].filter(function (x) { return x !== undefined && x !== null && x !== ''; }).join(' | '); }
  (neu ? [0] : [1, 2, 3, 4, 5, 6, 7]).forEach(function (n) {
    if (n) P.goStep(n); var m = window.WTS_reportModel.page({});
    ['inputs', 'results'].forEach(function (k) { (m[k] || []).forEach(function (s) { var h = k + ': ' + s.title, seen = {}; if (!out[h]) { out[h] = []; order.push(h); }
      var had = out[h].concat(Array(charts[h] || 0).fill('chart')); (s.items || []).forEach(function (it) { var t = line(it), i = had.indexOf(t); if (i >= 0) had.splice(i, 1); else if (/^chart$/.test(t)) charts[h] = (charts[h] || 0) + 1; else out[h].push(t); }); }); });
  });
  var part = /: (Annulus pressure limits|Annulus limits at surface|Studies — envelope)/; order = order.filter(function (h) { return !part.test(h) && out[h].length; });      // since 6.5 these three are in the report only when they were used, and no empty plot is: named in _ui63-allowed.js, not once more in the order
  if (!neu) { P.goStep(+was || 1); if (was === null) localStorage.removeItem('wtspref_wp_step'); }
  out['order of the inputs'] = order.filter(function (h) { return /^inputs/.test(h); }); out['order of the results'] = order.filter(function (h) { return /^results/.test(h); }); out.charts = charts; return out;
})()`;
// resetJobs before every example: 6.4 left studies, designs and comparisons of the well before on the page (the page of 6.5 clears them)
const WP_NEW = (k) => 'WTS_wellperf_page.resetJobs(); ["wp_design", "wp_matchres", "wp_tuneres"].forEach(function (id) { var e = document.getElementById(id); if (e) e.innerHTML = ""; });' + WP_EX(k);
const WP_STEPS = [['gas well', WP_NEW('gas')], ['bean for a rate', WP_SET([['wp_mode', 'design'], ['wp_tq', '6000']]) + WP_ACT(5, 'design')], ['rate again', WP_SET([['wp_mode', 'rate']])],
  ['horizontal well', WP_NEW('hz')], ['two layers', WP_NEW('ml')], ['injector', WP_NEW('inj')], ['pump', WP_NEW('esp')], ['pump at 55 Hz', WP_SET([['wp_esp_freq', '55']])], ['gas lift', WP_NEW('gl')], ['lift curve', WP_ACT(4, 'glpc')],
  ['oil well', WP_NEW('oil')], ['no choke', WP_SET([['wp_choke', false], ['wp_thp', '210']])], ['heat transfer', WP_SET([['wp_choke', true], ['wp_heat', 'relax']])], ['bean and water cut', WP_SET([['wp_heat', 'linear'], ['wp_bean', '44'], ['wp_wc', '45'], ['wp_pr', '2900']])],
  ['studies', WP_ACT(5, 'sens')], ['bean schedule', WP_ACT(5, 'beans')], ['comparison', WP_ACT(6, 'match')], ['tuning', WP_ACT(6, 'tune')], ['tuning used', 'var b = document.querySelector("[data-act=tuneapply]"); if (b) b.click();']];
// gaslift, gasdeliv, oilipr: values by name in Field units ('' = empty, a word = the choice of a list), one event each, then the calculation; the fields stand in another order
// since 6.5, so what `edge` does by position (first number empty, last choice) is done here by name
// a leak test and a survey (6.8)
const LEAK = (o) => { const v = { lr_what: 'sssv', lr_mode: 'press', lr_dir: 'in', lr_fill: 'gas', lr_leak: 'gas', lr_psrc: 2400, lr_T: 80, lr_dT: 1, lr_lim: 'us_sssv', lr_Vx: 2, lr_H: 1480, lr_s_k_1: 'in', lr_s_tub_1: 'tubing-3.5-9.3', lr_s_top_1: 0, lr_s_bot_1: 1500 }; [500, 505, 511, 516, 521, 527, 532].forEach((p, k) => { v['lr_t_' + (k + 1)] = 5 * k; v['lr_p_' + (k + 1)] = p; }); return PERF('calcLeakRate', Object.assign(v, o)); };
const PATH = (o, l, c) => { l.forEach((r, k) => r.forEach((x, j) => { o['wdp_' + c[j] + '_' + (k + 1)] = x; })); return PERF('calcWellDepth', o); };
const PERF = (calc, o) => `var v = ${JSON.stringify(o)}; Object.keys(v).forEach(function (id) { var e = document.getElementById(id), x = v[id]; if (!e) throw new Error(id); if (typeof x !== "number" || window.WTS_units.applyCanonical(e, x) === null) e.value = String(x); e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); }); window.${calc}();`;
// the pilots and Liquid Line: their Calculate button has no function name of its own; the press reads the fields in Field units on both sides
const PRESS = (id, o) => PERF('__press', o || {}).replace('window.__press()', `document.getElementById("${id}").click()`);
const TAB = (id) => `var b = document.getElementById("${id}"); if (b) b.click(); `;      // a tab only the old page has
const COMMA = (calc) => ['comma as the decimal mark', `localStorage.setItem("wtspref_decimal_comma", "1"); window.${calc}();`], POINT = (st) => [st[0], 'localStorage.removeItem("wtspref_decimal_comma"); ' + st[1]];
// Well Dynamics: an example of Nodal Analysis as the well of the page, then a run through the page's own hook, the same seconds on both pages
const WD = (ex) => `var e = window.WTS_wellperf_page.examples()["${ex}"], t = JSON.parse(JSON.stringify(e.tables)); if (t.pump === "example") t.pump = JSON.parse(JSON.stringify(window.WTS_wp_esp.example()));
  localStorage.removeItem("wts_wellperf_model"); window.WTS_wp_model.write(t); localStorage.setItem("wts_page_wellperf", JSON.stringify({ f: e.scalars })); window.WTS_welldyn_page.build();`;
const WDRUN = (s) => `var P = window.WTS_welldyn_page; P.sim().run(${s}); P.step(); P.step();`;
const WDSET = (o) => `var o = ${JSON.stringify(o)}; Object.keys(o).forEach(function (k) { var e = document.getElementById(k); if (e.type === "checkbox") e.checked = o[k]; else e.value = o[k]; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); });`;
const BU_SET = `var set = function (id, v) { var e = document.getElementById(id); if (e.type === "checkbox") e.checked = v; else e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); };`;      // buildup
// testlog: ten readings with every column that has a check behind it; the store of the page takes them, the page works them out
const TL_ROWS = (ev, rate) => `var R = []; for (var i = 0; i < 10; i++) { var c = i < 3 ? 16 : i < 6 ? 24 : 32, r = { t: i, clock: '2026-12-01T' + ('0' + (8 + i)).slice(-2) + ':' + (i === 8 ? '20' : '00'), choke_64: c, whp_psig: 2450 - i * 70, whp2_psig: 2449 - i * 71, wht_F: 95 + i, sep_psig: 250, sep_F: 90,
  bsw_pct: 12 - i, sand_pptb: 9 - i * 0.5, cl_ppm: 9000 - 300 * i, h2s_ppm: 12, co2_pct: 1.2, remark: i === 2 ? '=a <b> "c"' : '' };
  ${rate ? 'r.oil = { rate_stbd: 1500 + 30 * i }; r.gas = { rate_mscfd: 2000 + 20 * i }; r.water = { rate_bwpd: 90 + i }; if (i > 7) { r.choke_64 = 0; r.oil.rate_stbd = r.gas.rate_mscfd = r.water.rate_bwpd = 0; }' : 'r.oil = { m1_bbl: 1000 + i * 95 + i * i * 3 }; r.water = { m1_bbl: 50 + 9 * i }; r.gas = { hw_inH2O: 30 + i * 2, ps_psig: 248, tf_F: 88 };'}
  if (${ev}) { r.event = { type: 'choke' }; r.kind = 'event'; } if (${!!rate} && i === 8) { r.event = { type: 'close' }; r.kind = 'event'; } if (i === 5) r.sample = { id: 'S1', kind: 'oil' }; R.push(r); }
  window.WTS_testlog_store.save(R); window.calcTestLog();`;
const TL_SET = (l) => `var l = ${JSON.stringify(l)}; Object.keys(l).forEach(function (k) { var e = document.getElementById(k); if (e.type === "checkbox") e.checked = l[k]; else if (e.type !== "number" || window.WTS_units.applyCanonical(e, +l[k]) === null) e.value = l[k]; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); });`;
// Integrity reads the well of Nodal Analysis: the well of its fixture, stored on both sides
const IG_F = require('./_v5x-52-shapes.js'), IG_SEED = `localStorage.setItem("wts_wellperf_model", ${JSON.stringify(JSON.stringify(IG_F.FIXTURE_RECORD))}); localStorage.setItem("wts_page_wellperf", ${JSON.stringify(JSON.stringify({ f: IG_F.FIXTURE_SCALARS }))}); `;
module.exports = {
  // ── shared ──
  home: { skip: ['calc', 'example', 'second', 'edge'] },
  help: { skip: ['calc', 'example', 'second', 'edge'] },
  releasenotes: { skip: ['calc', 'example', 'second', 'edge'] },
  privacy: { skip: ['calc', 'example', 'second', 'edge'] },
  gaevents: { skip: ['calc', 'example', 'second', 'edge'] },
  // wells (lane T1 of 6.6): three wells with results, a field and a pad; then a file of cases
  wells: { kit: true, skip: ['example', 'second', 'edge'], own: [
    ['three wells', `var W = window.WTS_wells, put = function (r) { localStorage.setItem('wts_mw_results', JSON.stringify({ v: 1, r: r })); };
      put({ oilgas: { oil: 1820.4, gas: 2410, gor: 1324 }, h2sroe: { x100: 812, x500: 391 }, buildup: { S: 4.2, dS: 1.1, alertCode: 'possible', k: 38 } }); W.rename(W.active(), 'Alpha-7H'); W.create('Beta-2');
      put({ gasdeliv: { aof: 45210 }, wellkill: { kwf: 10.42 } }); W.create('Gamma-11 re-entry'); var f = W.addNode('field', 'Alpha').id || 'f1', p = W.addNode('pad', 'Pad 1', f).id || 'p1'; W.move('w1', p); W.move('w2', f); window.WTS_nav('home'); window.WTS_nav('wells');`],
    ['cases run', `document.getElementById('bt_text').value = JSON.stringify(window.WTS_calcApi.example()); document.getElementById('bt_run').click();`]] },
  // efficiency and transmissivity x 1.1 are refused; the page then draws a picture with that sentence only, and whether the report takes such a
  // nearly empty picture hangs on its width (in 6.2.1 too)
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
  // ── gaslift, gasdeliv, oilipr (lane C2) ──
  // the strip holds back every 'input' of its fields, so the units layer leaves its Field-units reading only a moment later: `second`, which goes through all fields in one go, leaves the strip alone
  gaslift: { kit: true, free: ['gl_pwh', 'gl_qo', 'gl_qw', 'gl_gor', 'gl_pso', 'gl_glr'], skip: ['example', 'edge'], own: [
    COMMA('calcGasLift'), POINT(['no valve depth reached', PERF('calcGasLift', { gl_pr: 1200, gl_pi: 0.4, gl_qo: 300 })]),
    ['mistake', PERF('calcGasLift', { gl_pr: '', gl_dmax: 9000 })],
    ['deep well, high water', PERF('calcGasLift', { gl_pr: 4100, gl_pi: 3.5, gl_dperf: 11800, gl_dmax: 11400, gl_qo: 500, gl_qw: 1500, gl_gor: 450, gl_pso: 1500, gl_pko: 1600, gl_glr: 700, gl_pwh: 180 })]] },
  gasdeliv: { kit: true, skip: ['example', 'edge'], own: [
    COMMA('calcGasDeliv'), POINT(['one point', PERF('calcGasDeliv', { gd_type: 'single', gd_nass: 0.9 })]),
    ['mistake', PERF('calcGasDeliv', { gd_pr: '' })],
    ['isochronal', PERF('calcGasDeliv', { gd_type: 'iso', gd_pr: 1952, gd_k1: 'trans', gd_k2: 'trans', gd_k3: 'stab', gd_qt: 12000 })],
    ['modified isochronal', PERF('calcGasDeliv', { gd_type: 'miso', gd_pr: 1952, gd_qt: 5000, gd_k1: 'trans', gd_q1: 2600, gd_pwf1: 1761, gd_pws1: 1952, gd_k2: 'trans', gd_q2: 3300, gd_pwf2: 1694, gd_pws2: 1948.6, gd_k3: 'trans', gd_q3: 5000, gd_pwf3: 1510, gd_pws3: 1941, gd_k4: 'stab', gd_q4: 5500, gd_pwf4: 1180, gd_pws4: 1930 })]] },
  oilipr: { kit: true, skip: ['example', 'edge'], own: [
    COMMA('calcOilIPR'), POINT(['straight line', PERF('calcOilIPR', { oi_method: 'pi' })]),
    ['mistake', PERF('calcOilIPR', { oi_pr: '' })],
    ['two-part curve', PERF('calcOilIPR', { oi_method: 'vogel', oi_pr: 4000, oi_pb: 3000, oi_q1: 1000, oi_pwf1: 3500, oi_pwfd: 2000, oi_qt: 4000 })],
    ['flow efficiency over 1', PERF('calcOilIPR', { oi_pr: 2400, oi_pb: 2400, oi_q1: 100, oi_pwf1: 1800, oi_fe: 1.3, oi_pwfd: 1200, oi_qt: 150 })],
    ['four points, future pressure', PERF('calcOilIPR', { oi_method: 'fetk', oi_fe: 1, oi_pr: 2000, oi_pwfd: 1000, oi_qt: 1000, oi_prf: 1800, oi_q1: 500, oi_pwf1: 1800, oi_q2: 900, oi_pwf2: 1600, oi_q3: 1200, oi_pwf3: 1400, oi_q4: 1480, oi_pwf4: 1200 })]] },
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
  // An older build-up is not picked here: until 6.4 its charts stood beside the numbers of the latest one (buildup-views.test.js looks at it).
  // The clock stands still (the audit trail writes the time of each entry); a table of the user's, the oil example, all build-ups in the report, an input changed after the analysis, the gas example
  buildup: { kit: true, wait: 4000, skip: ['example'], own: [
    ['own table', `var R = Date, T0 = R.now() - R.now() % 6e5; window.Date = class extends R { constructor() { if (arguments.length) super(...arguments); else super(T0); } static now() { return T0; } }; ${BU_SET} set("bu_src", "paste"); set("bu_g_tz", "utc"); var o = ["time,pressure (psig),rate"]; for (var i = 0; i < 900; i++) o.push(new Date(Date.UTC(2026, 0, 1) + i * 6e5).toISOString().slice(0, 19) + "," + (i < 500 ? 3200 - 40 * Math.log(1 + i) : 2951 + 95 * Math.log(1 + (i - 500) * 3)).toFixed(2) + "," + (i < 500 ? 900 : 0)); set("bu_g_paste", o.join("\\n")); document.getElementById("bu_g_load").click();`],
    ['own table analysed', 'document.getElementById("bu_run").click();'], ['its results', 'void 0;'],
    ['oil example analysed', `${BU_SET} document.getElementById("bu_demo_load").click(); document.getElementById("bu_run").click();`], ['its last steps', 'void 0;'],
    ['engineer', `${BU_SET} set("bu_eng", "A. Tester");`], ['all build-ups', `${BU_SET} set("bu_rep_detail", "all"); set("bu_adv", true);`],
    ['net pay changed', `${BU_SET} set("bu_h", "84"); set("bu_t_delta", "3");`], ['analysed again', 'document.getElementById("bu_run").click();'], ['its last steps too', 'void 0;'],
    ['gas example', `${BU_SET} set("bu_rep_detail", "selected"); set("bu_test_sel", ""); set("bu_demo_kind", "gas"); document.getElementById("bu_demo_load").click(); document.getElementById("bu_run").click();`], ['gas, its last steps', 'void 0;'],
  ] },
  // ── wellperf (lane C1) ──
  // the report of 6.4 held the inputs and results of the step that was open; since 6.5 it holds those of the whole well from every step (R2, named exception).
  // Both sides are therefore read as one list: heading → its lines, on the old page from its seven steps one after the other (WP_REPORT), and every state is
  // reached through the fields by name, because another part of the page is open.
  wellperf: { kit: true, wait: 1500, skip: ['calc', 'example', 'second', 'edge'], exports: [{ name: 'report', js: WP_REPORT }, { name: 'tables', js: 'window.WTS_wellperf_page.csv()' }], own: WP_STEPS },
  // ── the frame of WTS_pageKit (6.6): aga3, tank, flowline (W0). `second` types with one entry each and `edge` empties the first field of the page, which is another one since the
  // fields stand in another order: what `edge` does is done here by name
  // ── testlog (lane T1 of 6.6): sheets written through the store of the page, then the set-up by name ──
  testlog: { kit: true, skip: ['example'], own: [['ten readings, three beans', TL_ROWS('i === 3 || i === 6')], ['clean-up criteria', TL_SET({ tl_cleanup: 'P1', tl_c_bsw: '10', tl_c_sand: '5', tl_c_cl: 'falling', tl_c_whp: '3', tl_api: '35', tl_shrink: '0.93', tl_c_load: '40', tl_c_loadbbl: '300' })],
    ['sand check, gross liquid', TL_SET({ tl_sand_id: '4', tl_gross: true, tl_patm: '13.2' })], ['beans without an event', TL_ROWS('false')], ['rates typed, a shut-in', TL_SET({ tl_oilmode: 'rate', tl_gasmode: 'rate', tl_watmode: 'rate' }) + TL_ROWS('i === 3', true)],
    ['meters again, wide limits', TL_SET({ tl_oilmode: 'meter', tl_gasmode: 'orifice', tl_watmode: 'meter', tl_gap: '0.5', tl_frozen: '3', tl_dual: '1', tl_clockmin: '1', tl_mass: '0', tl_win: '4', tl_tol: '1' })], ['one reading', 'window.WTS_testlog_store.save(window.WTS_testlog.rows().slice(0, 1)); window.calcTestLog();'], ['all of them again', TL_ROWS('i === 3 || i === 6')],
    ['programme and its cost', `document.getElementById('tc_open').click(); document.getElementById('tc_fromrules').click(); [].forEach.call(document.querySelectorAll('#tc_rtab input[data-k=rate_day]'), function (e, i) { e.value = String(1000 * (i + 1)); e.dispatchEvent(new Event('change', { bubbles: true })); }); document.getElementById('tc_est').click();`]] },
  clientinfo: { kit: true, skip: ['example'], own: [['filled', 'document.getElementById("ci_showlogo").checked = true;' + TL_SET({ ci_client: 'Operator Energy Ltd', ci_contact: 'A. Tester', ci_email: 'name@company.example', ci_well: 'Alpha-7H', ci_field: 'Alpha Field', ci_rig: 'Rig A', ci_engineer: 'B. Engineer', ci_notes: 'Night <b> shift' })]] },
  // ── end testlog ──
  aga3: { kit: true, skip: ['example', 'edge'], own: [['a field empty', 'var e = document.getElementById("a_SG"); e.value = ""; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true }));'],
    ['pipe taps, ideal gravity, Z typed', '[["a_SG","0.82"],["a_tap","pipe"],["a_sgb","ideal"],["a_Z","0.9"]].forEach(function (x) { var e = document.getElementById(x[0]); e.value = x[1]; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); });']] },
  orifice: { kit: true, skip: ['example', 'edge'], own: [['a small plate range, ideal gravity', PERF('calcOrificeSelect', { op_q: 1200, op_sgb: 'ideal', op_urv: 100, op_lo: 30, op_hi: 70 })], ['no plate fits', PERF('calcOrificeSelect', { op_q: 60000 })], ['a field empty', PERF('calcOrificeSelect', { op_q: 5000, op_SG: '' })]] },
  solgor: { kit: true, skip: ['example', 'edge'], own: [['gravity from another separator', PERF('calcSolGOR', { sg_psep: 100, sg_tsep: 75, sg_api: 28 })], ['a field empty', PERF('calcSolGOR', { sg_gg: '' })]] },
  oilgas: { kit: true, skip: ['example', 'edge'], own: [['no oil', PERF('calcOilGas', { og_m1: 1000, og_m0: 1000, og_sp: 1400 })], ['no gas', PERF('calcOilGas', { og_m1: 1012.35, og_dp: 0 })], ['a field empty', PERF('calcOilGas', { og_api: '' })]] },
  mcfshr: { kit: true, skip: ['example', 'edge'], own: [['temperature correction', PERF('calcMCFShr', { ms_api: 38, ms_tm: 120, ms_tt: 75 })], ['one temperature missing', PERF('calcMCFShr', { ms_tt: '' })], ['level out of order', PERF('calcMCFShr', { ms_api: '', ms_tm: '', ms_ss: 70 })]] },
  proving: { kit: true, skip: ['example', 'edge'], own: [['seven runs, unrounded', PERF('calcProving', { pv_iv6: 49.955, pv_tp6: 78.4, pv_pp6: 96, pv_tm6: 78.2, pv_pm6: 101, pv_iv7: 49.965, pv_tp7: 78.4, pv_pp7: 96, pv_tm7: 78.2, pv_pm7: 101, pv_ap: 250, pv_agas: 3200, pv_amf: '' }) + 'var c = document.getElementById("pv_round"); c.checked = false; c.dispatchEvent(new Event("change", { bubbles: true }));'],
    ['two runs, a typed factor', PERF('calcProving', { pv_iv3: '', pv_iv4: '', pv_iv5: '', pv_iv6: '', pv_iv7: '', pv_tmf: 1.002, pv_amf: '' })], ['mistakes', PERF('calcProving', { pv_iv3: 49.9, pv_pm2: '', pv_bpv: '' })]] },
  sepqc: { kit: true, skip: ['example', 'edge'], own: [['six bottles, two bad', PERF('calcSepQC', { sq_mtype: 'linear', sq_basis: 'st', sq_shrm: 'user', sq_shr: 0.88, sq_bid5: 'O-9', sq_bk5: 'oil', sq_bpo5: 300, sq_bps5: 640, sq_bid6: 'G-9', sq_bk6: 'gas', sq_bpo6: 200, sq_bto6: 60, sq_bsg6: 0.9 })],
    ['multiphase meter', PERF('calcSepQC', { sq_mpo: 1050, sq_mpg: 5400, sq_mpw: 210, sq_sqw: 200, sq_mpprev: 2, sq_mpdays: 30, sq_bpm: 14.65 })], ['mistakes', PERF('calcSepQC', { sq_api: '', sq_bpo2: 20000 })]] },
  tank: { kit: true, skip: ['example'] }, gascalc: { kit: true, skip: ['example'] },
  turbmeter: { kit: true, skip: ['example', 'edge'], own: [['water, a field empty', PERF('calcTurbMeter', { tm_liq: 'water', tm_mu: '' })], ['too thick', PERF('calcTurbMeter', { tm_mu: 45 })], ['wide range, low pressure', PERF('calcTurbMeter', { tm_liq: 'oil', tm_mu: 12, tm_qmin: 100, tm_p: 4, tm_dp: 6, tm_pv: 9 })]] },
  // ── noise (group C of 6.8) ──
  noise: { kit: true, skip: ['example', 'edge'], own: [['mistakes', PERF('calcNoise', { ns_s1_q: '', ns_p1_d1: 1, ns_v1_p2: 900 })], ['four sources, two lines, a valve', PERF('calcNoise', { ns_s1_q: 10, ns_p1_d1: 60, ns_s2_kind: 'choke', ns_s2_q: 10, ns_s2_liq: 2200, ns_s2_sg: 0.7, ns_s2_p1: 2500, ns_s2_p2: 620, ns_s2_t1: 140, ns_s2_bean: 32, ns_s2_vd: 3, ns_s2_id: 2.9, ns_s2_wt: 0.3, ns_s3_kind: 'flare', ns_s3_pwl: 158.739, ns_s4_kind: 'psvline', ns_s4_q: 50, ns_s4_sg: 0.7, ns_s4_p1: 1584, ns_s4_p2: 50, ns_s4_t1: 120, ns_s4_vd: 6, ns_s4_id: 10.02, ns_s4_wt: 0.365, ns_p1_d2: 12, ns_p1_d3: 400, ns_p2_d2: 120, ns_p2_d3: 330, ns_p2_d4: 40, ns_p3_d3: 600, ns_p1_d4: 80, ns_l1_name: 'Choke to heater', ns_l1_od: 3.5, ns_l1_wt: 0.3, ns_l1_rv2: 22657, ns_l1_rho: 5.011, ns_l1_span: 15, ns_l2_name: 'Flare line', ns_l2_od: 4.5, ns_l2_wt: 0.337, ns_l2_rv2: 83214, ns_l2_rho: 0.374, ns_l2_mu: 0.0107, ns_l2_span: 20, ns_v1_name: 'Water LCV', ns_v1_p1: 500, ns_v1_p2: 50, ns_v1_t: 140, ns_v1_cv: 5})]] },
  flowline: { kit: true, skip: ['example', 'edge'], free: ['fl_pwh', 'fl_qo', 'fl_qg', 'fl_qw', 'fl_t0', 'fl_t1', 'fl_psep'], own: [      // the strip leaves the Field-units reading a moment later: its fields one by one, by name
    ['coupled, a mistake', PERF('calcFlowline', { fl_tmode: 'heat', fl_api: '' })], ['a long line, more water', PERF('calcFlowline', { fl_api: 32, fl_qw: 2500, fl_pwh: 900, fl_w4_len: 900, fl_w4_id: 2.9, fl_w4_dz: 10 })],
    ['too little pressure', PERF('calcFlowline', { fl_tmode: 'linear', fl_pwh: 260 })]] },
  // ── lineheat, pipesz, pipelife, hydrate, cheminj (lane F1 of 6.6) ──
  lineheat: { kit: true, skip: ['example', 'edge'], free: ['lh_p0', 'lh_t0', 'lh_qg', 'lh_qo', 'lh_qw', 'lh_tair', 'lh_wind'], own: [
    ['no drop, warm', PERF('calcLineHeat', { lh_s2_dpc: 300, lh_t0: 180 })], ['buried and insulated, five segments', PERF('calcLineHeat', { lh_s1_type: 'buried', lh_s1_ins: 1, lh_s1_depth: 3, lh_s2_type: 'ins', lh_s2_ins: 2, lh_s4_name: 'Riser', lh_s4_len: 40, lh_s4_od: 4.5, lh_s4_wall: 0.3, lh_s5_len: 10, lh_s5_od: 4.5, lh_s5_wall: 0.3, lh_hi: 80 })], ['little wind', PERF('calcLineHeat', { lh_wind: 3 })],
    ['a mistake', PERF('calcLineHeat', { lh_s5_wall: '', lh_s2_dpc: 900 })]] },
  pipesz: { kit: true, skip: ['example', 'edge'], own: [['gas', PERF('calcPipeSz', { pp_fluid: 'gas', pp_sg: 0.7 })], ['gas, warm and dense', PERF('calcPipeSz', { pp_t: 140, pp_p: 1800, pp_qg: 40 })], ['gravity 8', PERF('calcPipeSz', { pp_fluid: 'liquid', pp_sg: 8 })],
    ['too much for every size', PERF('calcPipeSz', { pp_sg: 0.86, pp_ql: 400000 })], ['sand', PERF('calcPipeErosion', { ev_sol: 'sand', ev_sand: 40, ev_ql: 7000 })], ['a field empty', PERF('calcPipeErosion', { ev_z: '' })]] },
  pipelife: { kit: true, skip: ['example', 'edge'], wait: 400, free: ['wts_pl_qg', 'wts_pl_qo', 'wts_pl_qw', 'wts_pl_sand', 'wts_pl_sg', 'wts_pl_osg'], own: [
    ['thin wall, straight pipe', PERF('WTS_pipelife_compute', { wts_pl_seg4_meas: 0.28, wts_pl_model: 'dnv_straight' })], ['legacy fit, bypass', PERF('WTS_pipelife_compute', { wts_pl_model: 'legacy', wts_pl_c: 400, wts_pl_bypass: '1' })], ['a design pressure and a size', PERF('WTS_pipelife_compute', { wts_pl_seg1_dp: 5000, wts_pl_seg3_nps: '4', wts_pl_seg3_sch: '160' })],
    ['much gas', PERF('WTS_pipelife_compute', { wts_pl_qg: 40 })]] },
  hydrate: { kit: true, skip: ['example', 'edge'], free: ['wts_hydrate_q', 'wts_hydrate_qw', 'wts_hydrate_sg', 'wts_hydrate_safety'], own: [
    ['glycol, a target', PERF('WTS_hydrate_temp', { wts_hydrate_inhib: 'meg', hy_tgt_1: 30 })], ['a rate too small', PERF('WTS_hydrate_temp', { wts_hydrate_inj_1: 500 })], ['cold and high', PERF('WTS_hydrate_temp', { wts_hydrate_inhib: 'methanol', hy_dn_P_1: 4500, hy_dn_T_1: -10 })],
    ['no free water', PERF('WTS_hydrate_temp', { wts_hydrate_qw: 0 })], ['little gas', PERF('WTS_hydrate_temp', { wts_hydrate_q: 5 })]] },
  cheminj: { kit: true, skip: ['example', 'edge'], free: ['cj_sithp', 'cj_fwhp', 'cj_fwht', 'cj_qg', 'cj_qw', 'cj_pck', 'cj_psep', 'cj_tamb'], own: [
    ['three lines, glycol, downhole', PERF('calcChemInj', { cj_nlines: '3', cj_chem_1: 'meg', cj_pt_3: 'dh', cj_dhcol_3: 6000, cj_dhlen_3: 6200, cj_dhid_3: 0.18, cj_dhpf_3: 3300, cj_chart_line: '2' })],
    ['another pump, a calibration', PERF('calcChemInj', { cj_pump_1: 'pneu_plunger', cj_cal_ml: 120, cj_cal_s: 60, cj_cal_set: 20 })], ['user temperatures, advanced', PERF('calcChemInj', { cj_jt: 'user', cj_tck: 38, cj_h2s: 40, cj_lean_1: 85, cj_tank_1: 500 })],
    ['a mistake', PERF('calcChemInj', { cj_sg: 9 })], ['put right, one line', PERF('calcChemInj', { cj_sg: 0.7, cj_nlines: '1', cj_qo: 300 })]] },
  // ── end lane F1 ──
  // ── lane T2 (6.6): well kill, casing, integrity, bottoms up, cement and fluids, chemical ──
  wellkill: { kit: true, skip: ['example', 'edge'], free: ['wk_pres', 'wk_kwo', 'wk_spm'], own: [
    ['strip values', PERF('calcWellKill', { wk_pres: 5900, wk_kwo: 11.6, wk_spm: 55 })], ['shoe, tailpipe, bottom perforation', PERF('calcWellKill', { wk_tpmd: 9950, wk_stvd: 7000, wk_sfg: 14, wk_to: 'bot', wk_kwo: '' })],
    ['dynamic kill with lists', 'var c = document.getElementById("wk_dk_on"); c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true }));' + PERF('calcWellKill', { wk_dk_curve: '200 5000\n400 4500\n600 3500\n800 2500', wk_dk_gppg: '9 9.5 10', wk_dk_ggpm: '300 600 900', wk_dk_hhp: 900 })],
    ['too light, no speed', PERF('calcWellKill', { wk_kwo: 9, wk_spm: '' })], ['a mistake', PERF('calcWellKill', { wk_kwo: '', wk_fg: '' })]] },
  bottomsup: { kit: true, oldTabs: { circ: 'circ_tab1', trip: 'circ_tab2' }, skip: ['edge'], own: [['a mistake', PERF('calcBottomsUp', { bu_vol: 0 })], ['Quick time', PERF('calcBottomsUp', { bu_q: 7200, bu_vol: 212.5 })],
    ['circulation in the report', 'document.getElementById("circ_on").click(); window.calcCirc();'],
    ['two strings, reverse, PV and YP', PERF('calcCirc', { circ_s1_md: 9000, circ_s2_md: 10200, circ_s2_id: 1.995, circ_s2_od: 2.375, circ_h1_md: 9400, circ_h2_md: 10200, circ_h2_id: 4.09, circ_tvd: 9800, circ_mode: 'reverse', circ_fluid: 'pvyp', circ_back: 150, circ_frac: 12.5, circ_q: 126 })],
    ['trip', 'window.calcCircSurge();' + PERF('calcCircSurge', { circ_vp: 120, circ_end: 'open', circ_pore: 9.6, circ_tfrac: 12.5 })], ['a section without a size', PERF('calcCirc', { circ_h2_id: '' })]] },
  casing: { kit: true, own: [['other pipes', PERF('calcCasing', { ct_cas: '9', ct_tub: '6', ct_cl: 12000, ct_tl: 11500 })]] },
  complfluids: { kit: true, skip: ['edge'], own: [['no target, much water', PERF('calcComplFluids', { cmf_tgt: '', cmf_vt: '', cmf_rho: 13.5, cmf_ra: 13 })], ['a mistake', PERF('calcComplFluids', { cmf_cid: 7.5, cmf_tgt: 18 })],
    ['rheology in the report', PERF('calcComplFluids', { cmf_cid: 6.276, cmf_tgt: 12.5, cmf_vt: 300 }) + 'document.getElementById("cmf_rh_on").click(); window.calcRheology();'], ['other readings, a saved fluid', PERF('calcRheology', { cmf_rh_r600: 70, cmf_rh_r3: '', cmf_rh_ppg: 11 }) + 'document.getElementById("cmf_rh_name").value = "Mud A"; document.getElementById("cmf_rh_save").click();']] },
  chem: { kit: true, skip: ['edge'], own: [['a product more, one less', 'document.getElementById("ch_prod").value = "Corrosion inhibitor"; document.getElementById("ch_ppm").value = "25"; addChem(); removeChem(0); calcChem();'], ['a mistake', PERF('calcChloride', { cl_d: 0 })], ['another sample', PERF('calcChloride', { cl_a: 12.4, cl_b: 0.3, cl_d: 5 })]] },
  integrity: { kit: true, oldTabs: 'ig_tab_', skip: ['example', 'second', 'edge'], own: [
    ['a well', IG_SEED + 'document.dispatchEvent(new CustomEvent("wts:wellperf-model-changed", { detail: {} }));'],
    ['fields', PERF('calcIntegrity', { ig_ld_ptest: 4000, ig_ld_evac: 8000, ig_df_burst: 1.2, ig_r_1_coll: 5400, ig_fl_pk: 9.2, ig_pk_so: 12000, ig_pk_type: 'landed' })],
    ['steps and annuli', 'document.querySelector("[data-act=tsf-defaults]").click(); document.querySelector("[data-act=tsf-add]").click(); document.querySelector("[data-act=apb-add]").click();' + PERF('calcIntegrity', { ig_tsf_s2_thp_psig: 1500, ig_tsf_s2_kind: 'flow', ig_apb_v_0: '60', ig_apb_p0: '100' }) + 'document.getElementById("ig_apb_on_B").click();'],
    ...[2, 3, 4, 5, 6].map((n) => ['tab ' + n, 'document.getElementById("ig_tab_' + n + '").click();' + (n === 3 ? PERF('calcIntegrity', { ig_plotStr: '0' }) : '')])] },
  // ── choke, chokeflow, chokeperf, chokecnv (lane M2) ──
  choke: { kit: true, skip: ['example', 'edge'], own: [['multiphase', PERF('calcChoke', { c_ft: 'multi' })], ['choke 1 critical', PERF('calcChoke', { c_P3: 100, c_s1: 24, c_s2: 40, c_WC: 30, c_patm: 12.2 })], ['a mistake', PERF('calcChoke', { c_P3: 1600 })], ['gas, small pressure drop', PERF('calcChoke', { c_ft: 'gas', c_P3: 1400, c_SG: 0.8 })], ['a field empty', PERF('calcChoke', { c_SG: '' })]] },
  chokeflow: { kit: true, skip: ['example', 'edge'], own: [['sub-critical, between two beans', PERF('calcChokeGas', { cf_cs: 45, cf_p2: 2400, cf_patm: 12.5 })], ['the gas is wrong, the oil is not', PERF('calcChokeGas', { cf_p2: 3100, cf_op: 900 }) + 'window.calcChokeOil();'], ['a field empty', PERF('calcChokeOil', { cf_p2: 200, cf_gor: '' }) + 'window.calcChokeGas();']] },
  chokeperf: { kit: true, skip: ['example', 'edge'], own: [['sub-critical', PERF('calcChokePerf', { ck_p2: 1100, ck_cd: 0.84, ck_co2: 2, ck_patm: 12.2 })], ['measured rate, k and Z typed', PERF('calcChokePerf', { ck_p2: 300, ck_qmg: 4200, ck_k: 1.28, ck_z: 0.85, ck_n: 0.8, ck_pws: '' })], ['a mistake', PERF('calcChokePerf', { ck_sg: '' })],
    ['oil well', PERF('calcChokePerf', { ck_sg: 0.7, ck_fluid: 'liquid', ck_wc: 30, ck_corr: 'ros', ck_pws: 2500, ck_qml: 900 })], ['oil well, not critical', PERF('calcChokePerf', { ck_p2: 1100, ck_qml: '' })], ['oil well without a downstream pressure, inches', PERF('calcChokePerf', { ck_p2: '', ck_sunit: 'in', ck_size: 0.375 })]] },
  chokecnv: { kit: true, skip: ['example', 'edge'] },
  // ── end choke pages ──
  // ── esdhi, esdlo, liquidline, h2sroe (lane M2) ──
  // the two pilots work out their result on opening since 6.6, the old page only after a press of Calculate: `press`
  esdhi: { kit: true, press: '#wts_esdhi_calc', skip: ['example', 'edge'], own: [['separator inlet', PRESS('wts_esdhi_calc', { wts_esdhi_loc: 'separator_inlet' })], ['passes on real gas only', PRESS('wts_esdhi_calc', { wts_esdhi_q: 4, wts_esdhi_tresp: 5, wts_esdhi_hp: 1200 })], ['above MAWP', PRESS('wts_esdhi_calc', { wts_esdhi_rd: 1560, wts_esdhi_hp: 1500 })], ['a field empty', PRESS('wts_esdhi_calc', { wts_esdhi_volume: '' })], ['hi-pilot over the RV', PRESS('wts_esdhi_calc', { wts_esdhi_volume: 80, wts_esdhi_hp: 1700 })]] },
  esdlo: { kit: true, press: '#wts_esdlo_calc_btn', skip: ['example', 'edge'], own: [['upstream of the choke', PRESS('wts_esdlo_calc_btn', { wts_esdlo_location: 'upstreamChoke' })], ['own set point, too slow', PRESS('wts_esdlo_calc_btn', { wts_esdlo_location: 'custom', wts_esdlo_volume: 900, wts_esdlo_qleak: 5, wts_esdlo_psl: 500 })], ['inside the margin', PRESS('wts_esdlo_calc_btn', { wts_esdlo_psl: 1968, wts_esdlo_margin: 20 })], ['a field empty', PRESS('wts_esdlo_calc_btn', { wts_esdlo_qleak: '' })]] },
  liquidline: { kit: true, skip: ['example', 'edge'], own: [['orifice too large', PRESS('wts_ll_calc_btn', { wts_ll_ro_size: 90, wts_ll_q_gas: 12 })], ['no orifice', PRESS('wts_ll_calc_btn', { wts_ll_ro_size: '', wts_ll_vent_nps: '4' })], ['none needed', PRESS('wts_ll_calc_btn', { wts_ll_lcv: '1', wts_ll_vent_nps: '12', wts_ll_sep_p: 300, wts_ll_ro_size: 58, wts_ll_ro_cd: 0.85 })]] },
  h2sroe: { kit: true, skip: ['example', 'edge'], own: [['small, clean gas', PERF('calcH2S', { hs_q: 0.5, hs_ppm: 100, hs_sout: 10 })], ['large and sour', PERF('calcH2S', { hs_q: 25, hs_ppm: 50000, hs_fce: 90 })], ['a field empty', PERF('calcH2S', { hs_fppm: '', hs_sin: 2 })]] },
  // ── end safety pages of M2 ──
  // ── leakrate, welldepth (release 6.8, group A) ──
  leakrate: { kit: true, skip: ['example', 'edge'], own: [['a valve with gas above it', LEAK({})], ['the temperature not said', LEAK({ lr_dT: '' })], ['full of water', LEAK({ lr_fill: 'liquid', lr_leak: 'liquid', lr_dVp: 5, lr_dpp: 200, lr_dp0: 500 })], ['bubbles', LEAK({ lr_mode: 'bubble', lr_bn: 30, lr_bt: 1, lr_bh: 0.25 })], ['plan', LEAK({ lr_pl_p: 500 })]] },
  welldepth: { kit: true, skip: ['example', 'edge'], own: [['a horizontal well', PATH({ wdp_mode: 'inc' }, [[0, 0, ''], [6000, 0, 45], [9000, 90, 45], [9500, 94, 45], [10100, 88, 45]], ['md', 'inc', 'azi'])], ['one depth', PERF('calcWellDepth', { wdp_dir: 'tvd', wdp_q_1: 7890 })], ['two columns of depth', PATH({ wdp_mode: 'tvd' }, [[0, 0], [1000, 1000], [1500, 1497.5], [2000, 1979.8], [2500, 2432.4]], ['md', 'tvd'])]] },
  // ── pages with tabs of their own ──
  // ── lane P1 of 6.6 (separation, flare and relief) ──
  sephand: { kit: true, skip: ['example', 'edge'], free: ['sh_t', 'sh_vlimg', 'sh_vliml', 'sh_vlimt', 'sh_vlimd', 'sh_qg', 'sh_qo', 'sh_bsw', 'sh_p', 'sh_pd'], own: [['vertical, two phases, total liquid', PERF('calcSepHandling', { sh_service: '2', sh_orient: 'V', sh_mist: 'no', sh_qbasis: 'blpd', sh_qo: 1500, sh_qg: 22, sh_foam: 'med' })],
    ['passes with a warning', PERF('calcSepHandling', { sh_service: '4', sh_orient: 'H', sh_mist: 'yes', sh_foam: 'low', sh_qbasis: 'bopd', sh_qo: 900, sh_qg: 2, sh_gpcv: 4, sh_gline: 4, sh_gqty: '2', sh_zmode: 'manual', sh_zman: 0.88, sh_t: 25, sh_vlimg: 25 })]] },
  flare: { kit: true, skip: ['example', 'edge'], free: ['fl_flow', 'fl_nhv', 'fl_eff', 'fl_tau', 'fl_H', 'fl_D', 'fl_V', 'fl_W', 'fl_Ta', 'fl_cl'], own: [['25 MMscfd, 20 m, 10 m/s from 270', PERF('calcFlare', { fl_flow: 25, fl_H: 20, fl_W: 10, fl_Wd: 270 })], ['a level of its own', 'var e = document.getElementById("fl_cl"); if (window.WTS_units.applyCanonical(e, 15.77) === null) e.value = "15.77"; window.addFlareThreshold();'],
    ['heavy gas, wide tip', PERF('calcFlare', { fl_flow: 60, fl_nhv: 1350, fl_mw: 26, fl_D: 0.6, fl_F: 0.3, fl_Ta: 38, fl_eta: 5 })], ['side view', 'document.getElementById("fl_t2").click();'], ['3D again', 'document.getElementById("fl_t1").click();']] },
  // gascloud (group B of 6.8): not in a release before it
  gascloud: { kit: true, skip: ['example', 'edge'], own: [['a leak against a beam', PERF('calcGasCloud', { gc_src: 'leak', gc_h: 3.3, gc_dir: 'level' }) + 'var e = document.getElementById("gc_block"); e.checked = true; e.dispatchEvent(new Event("change", { bubbles: true }));'], ['heavy gas, not judged', PERF('calcGasCloud', { gc_src: 'vent', gc_gas: 'typed', gc_sg: 1.8, gc_lfl: 1.6, gc_h: 5, gc_q: 1, gc_d: 12 })], ['a field empty', PERF('calcGasCloud', { gc_h: '' })]] },
  prv: { kit: true, skip: ['example', 'edge'], own: [['balanced, fire case', PERF('calcPRVgas', { pg_vtype: 'balanced', pg_op: '21', pg_pb: 90, pg_rd: 'yes_cert' })], ['too large', PERF('calcPRVgas', { pg_w: 900000 })], ['steam', 'document.getElementById("prvt2").click();' + PERF('calcPRVsteam', { ps_type: 'sup', ps_t: 620, ps_w: 22000 })],
    ['liquid, not certified', 'document.getElementById("prvt3").click();' + PERF('calcPRVliquid', { pl_cert: 'no', pl_mu: 80 })], ['inlet line', 'document.getElementById("prvt4").click();' + PERF('calcPRVinlet', { pi_id: 4.026, pi_rd: 'yes' })], ['gas again', 'document.getElementById("prvt1").click();' + PERF('calcPRVgas', { pg_w: 42000 })]] },
  seprate: { kit: true, skip: ['example', 'edge'], own: [['vertical with a pad, Z typed', PERF('calcSepRate', { sr_orient: 'V', sr_mist: 'yes', sr_z: 0.9, sr_foam: 'med', sr_qg: 14 })], ['a field empty', PERF('calcSepRate', { sr_qo: '' })], ['long enough', PERF('calcSepRate', { sr_qo: 1500, sr_orient: 'H', sr_len: 15, sr_foam: 'low', sr_qg: 5, sr_z: '' })]] },
  sep: { kit: true, skip: ['example', 'edge'], own: [['by height', PERF('calcSepRetention', { sp_basis: 'hh', sp_lvl: 25 })], ['a field empty', PERF('calcSepRetention', { sp_q: '' })]] },
  flamearr: { kit: true, skip: ['example', 'edge'], free: ['fa_t'], own: [['in line, mesh, warm', PERF('calcFlameArr', { fa_type: 'il', fa_elem: 'mesh', fa_t: 45, fa_q: 2500 })], ['nothing fits', PERF('calcFlameArr', { fa_q: 90000, fa_dp: 0.1 })], ['own K', PERF('calcFlameArr', { fa_q: 800, fa_dp: 1, fa_elem: 'user', fa_k: 14 })]] },
  heater: { kit: true, skip: ['example', 'edge'], free: ['ih_ti', 'ih_to'], own: [['inlet 24 °C', PERF('calcHeater', { ih_ti: 24 })], ['gas and a choke behind it', PERF('calcHeater', { ih_qg: 8, ih_pdn: 300, ih_p: 1400, ih_burn: '2' })], ['hot enough', PERF('calcHeater', { ih_to: 90, ih_gsg: 0.7 })], ['outlet below inlet', PERF('calcHeater', { ih_to: 20 })]] },
  dispersion: { kit: true, skip: ['example', 'edge'], own: [['over the limits', PERF('calcDispersion', { ds_so2: 6000, ds_h2s: 60, ds_heat: 60, ds_cls: 'C' })], ['calm', PERF('calcDispersion', { ds_u10: 3, ds_cls: 'A' })], ['cold vent', PERF('calcDispersion', { ds_src: 'vent', ds_so2: 0, ds_h2s: 90, ds_u10: 8, ds_cls: 'F', ds_hs: 12 })], ['own limits', PERF('calcDispersion', { ds_lht: 5, ds_lhi: 50 })]] },
  flareghg: { kit: true, skip: ['example', 'edge'], own: [['sour gas, liquid too', PERF('calcFlareGHG', { fe_h2s: 4, fe_c1: 78, fe_qo: 300, fe_gwp: 'ar6' })], ['total off', PERF('calcFlareGHG', { fe_co2: 12 })], ['all carbon', 'var e = document.getElementById("fe_ox1"); e.checked = true; e.dispatchEvent(new Event("change", { bubbles: true })); window.calcFlareGHG();'], ['a field empty', PERF('calcFlareGHG', { fe_hrs: '' })]] },
  // ── end P1 ──
  // ── fluid, gaspvt, scale, vessel, pumpsz, arc, aircomp, gensz, cablesz, vdrop, elec, analogsig, units (lane P2 of 6.6) ──
  // fluid: the old page has three tabs, the new one four open cards; the report holds the calculators that were used, so the old tab is opened when its values are entered. The last
  // step gives the second and the third their typical values back: after a project is opened the old page prints the first tab only, the new one every calculator with own values
  fluid: { kit: true, press: 'sgToAPI', skip: ['example', 'second', 'edge'], own: [['heavy oil, hot', PERF('calcAPIcorr', { fp_api: 22.4, fp_t: 148 })], ['SG to API', PERF('sgToAPI', { fp_sg: 0.86 })], ['bubble point', TAB('flt2') + PERF('calcBubblePoint', { bp_api: 38, bp_gor: 620, bp_rt: 210 })],
    ['GOR too low', PERF('calcBubblePoint', { bp_gor: 2 })], ['shrinkage', TAB('flt3') + PERF('calcShrinkage', { sf_sp: 320, sf_api: 41 })], ['a mistake', PERF('calcShrinkage', { sf_gg: '' })],
    ['typical values again', TAB('flt2') + PERF('calcBubblePoint', { bp_api: 45, bp_gor: 300, bp_rt: 200 }) + TAB('flt3') + PERF('calcShrinkage', { sf_sp: 710, sf_api: 52, sf_gg: 0.751 }) + TAB('flt1')]] },
  // 6.8: the fields of the tabs Composition and Mass and volume are new; what is compared is the present page, so they stay as they are
  gaspvt: { kit: true, skip: ['example'], free: ['gk_p', 'gk_t', 'gm_q', 'gm_u', 'gm_src', 'gm_sg', 'gm_vol'], own: [['sour, with a separator', PERF('calcGasPVT', { gp_h2s: 6, gp_co2: 4, gp_psep: 614.7, gp_tsep: 95 })], ['too cold', PERF('calcGasPVT', { gp_t: -60 })], ['near the critical point', PERF('calcGasPVT', { gp_t: -20, gp_p: 900 })]] },
  scale: { kit: true, skip: ['example', 'edge'], own: [['fresh water', PERF('calcScale', { sc_na: 200, sc_cl: 250, sc_ca: 90, sc_ba: 0, sc_tds: 900 })], ['a field empty', PERF('calcScale', { sc_ph: '' })], ['hot', PERF('calcScale', { sc_ph: 7.4, sc_t: 260, sc_so4: 900, sc_ba: 40 })]] },
  vessel: { kit: true, skip: ['example'], own: [['thick wall', PERF('calcVesselShell', { vs_p: 9000 })], ['over the limits', PERF('calcVesselHead', { vh_p: 9000, vh_s: 800 })]] },
  // the heads, lengths and temperatures stand in the unit of the header since 6.6 and are stored in m and °C as before: they are entered by their stored value on both sides
  pumpsz: { kit: true, skip: ['example'], free: ['ps_t', 'ps_hs', 'ps_hd', 'ps_ls', 'ps_ld'], own: [['water, longer lines', PERF('calcPumpSz', { ps_liq: 'water', ps_t: 55, ps_hs: -1.5, ps_hd: 18, ps_ls: 35, ps_ld: 240 })], ['no pump needed', PERF('calcPumpSz', { ps_ps: 400, ps_pd: 300 })], ['thick oil', PERF('calcPumpSz', { ps_liq: 'oil', ps_mu: 260, ps_ps: 50 })]] },
  arc: { kit: true, skip: ['example'], own: [['two mistakes', PERF('calcARC', { av_qmin: 9000, av_pso: 100 })], ['too big for the list', PERF('calcARC', { av_qn: 90000, av_qmin: 30000, av_pso: 420 })]] },
  aircomp: { kit: true, skip: ['example'], own: [['small and oil-free', PERF('calcAirComp', { ac_q: 14, ac_of: 'yes', ac_duty: 'int' })]] },
  gensz: { kit: true, skip: ['example'], own: [['one motor more', 'window.addGenMotor(); window.calcGenSz();'], ['a motor of 90 kW', 'window._genMotors[0].kw = 90; window.renderGenMotors(); window.calcGenSz();'], ['too large', PERF('calcGenSz', { gs_nm: 2400 })]] },
  cablesz: { kit: true, skip: ['example'], free: ['cs_l', 'cs_amb'], own: [['a long run, hot', PERF('calcCableSz', { cs_l: 260, cs_amb: 52 })], ['none fits', PERF('calcCableSz', { cs_i: 600 })], ['too hot', PERF('calcCableSz', { cs_i: 50, cs_amb: 65 })], ['the largest', PERF('calcCableSz', { cs_i: 330, cs_amb: 30, cs_l: 40 })]] },
  vdrop: { kit: true, skip: ['example'], free: ['vd_l'], own: [['just over', PERF('calcVDrop', { vd_l: 360 })], ['far over', PERF('calcVDrop', { vd_l: 900 })], ['small aluminium', PERF('calcVDrop', { vd_l: 90, vd_con: 'al', vd_mm: '4' })]] },
  elec: { kit: true, press: 'kwToHP', skip: ['example'], free: ['el_kw2', 'el_hp'], own: [['kW to HP', PERF('kwToHP', { el_kw2: 75 })], ['a mistake', PERF('calcMudPump', { mp_eff: 140 })]] },
  analogsig: { kit: true, skip: ['example'], own: [['a broken loop', PERF('calcAnalogSig', { as_type: 'mA', as_val: 3.5 })], ['a little low', PERF('calcAnalogSig', { as_val: 3.7 })], ['over the range', PERF('calcAnalogSig', { as_type: 'PV', as_val: 130 })], ['no range', PERF('calcAnalogSig', { as_hi: 0 })]] },
  // ── end lane P2 ──
  // ── pages with tabs of their own ──
  units: { tabs: 9, skip: ['edge'] },
  // ── live data: nothing is entered, no device is asked ──
  modbus: { skip: ['example', 'second', 'edge'], own: [['the demo device', 'window.confirm = function () { return true; }; document.querySelector("#mbc_root [data-act=demo]").click(); var m = document.getElementById("mbc_imsg"); if (m) m.innerHTML = "";'], ['alarm limits, scaling, a gas base', 'var C = window.WTS_modbus.page.controller(), c = C.config(); c.tags.forEach(function (t, i) { if (t.type !== "bool") { t.alarm = { lolo: i, lo: 2 * i + 1, hi: 900 + i, hihi: 1000 + i }; t.deadband = 0.5; t.flatS = i % 3 ? 0 : 60; } if (i === 4) t.scale = { mode: "linear", rawMin: 0, rawMax: 4095, engMin: 0, engMax: 100, gain: 1, offset: 0 }; t.desc = "point " + i; }); C.save({ dev: 1, tag: 1, slave: 1 });']] },
  historian: { skip: ['example', 'second', 'edge'], wait: 16000, own: [['a store without a disk', 'window.confirm = function () { return true; }; window.WTS_historian.switchEngine("memory");'], ['an hour of samples', `var H = window.WTS_historian, t0 = Date.UTC(2026, 10, 1, 6), b = [];
    for (var i = 0; i < 300; i++) [['WHP', 848 + 8 * Math.sin(i / 40), 'psig'], ['WHT', 142 + 2 * Math.sin(i / 90), 'degF'], ['PT-9', 145 + Math.sin(i / 15), 'psig']].forEach(function (x) { b.push({ tag: x[0], device: 'modbus-1', unit: x[2], t: t0 + i * 12000, v: x[1], q: i % 97 === 0 ? 'stale' : 'good' }); });
    H.setRetention({ days: 0, maxRows: 0, downsampleAfterDays: 0 }); H._internal.V.tags = ['WHP', 'WHT', 'PT-9']; H.record(b); H._internal.setView(t0, t0 + 3600000, false); H.flush().then(window.calcHistorian);`], ['the samples on show', 'window.calcHistorian();']] },
  wellos: { wait: 9000, skip: ['example', 'second', 'edge'], own: [['the demo device of the surge tank template', 'var r = Math.random, n = 7; Math.random = function () { n = (n * 9301 + 49297) % 233280; return n / 233280; }; window.WTS_liveSpread.apply({ mode: "new", transport: "sim", bore_in: 1.5, pipeId_in: 3.068, sg: 0.65 }); Math.random = r; document.querySelector("#wos_root [data-act=src][data-src=modbus]").click();'], ['the P&ID with it', 'document.querySelector("#wos_root [data-act=view][data-view=\\"2d\\"]").click();']] },
};
