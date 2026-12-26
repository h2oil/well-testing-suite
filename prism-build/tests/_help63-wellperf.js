// Nodal Analysis for tests/help-topics.test.js: every step, small tab, study and view with its topic, and the worked examples done on the page.
// The runs of the page go in slices; here a run is done in one go, so a flow can look at its result at once.
'use strict';
const P = (app) => app.win.WTS_wellperf_page, txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
function sync(app) {
  const AI = app.win.PRiSM_autoInterp; if (AI.__sync) return; AI.__sync = AI.drive;
  AI.drive = (job, o) => { let s, n = 0; do { s = job.step(); n++; } while (!s.done && n < 200000); if (o && o.onProgress) o.onProgress(1, ''); const r = job.result(); return { then: (ok) => { if (ok) ok(r); return { then() {}, catch() {} }; }, catch() {} }; };
}
const put = (app, id, v) => { const e = app.el(id); if (!e) throw new Error('no field ' + id); if (e.type === 'checkbox') { if (e.checked !== v) { e.checked = v; app.fire(e, 'change'); } } else { e.value = String(v); if (e.tagName === 'INPUT') app.fire(e, 'input'); app.fire(e, 'change'); } app.flush(80); return e; };
const example = (app, k) => { const b = app.find('[data-act="example"][data-ex="' + k + '"]'); app.click(b); app.flush(60); if (/again/.test(txt(b))) app.click(b); app.flush(3000); };
// a state starts from its example as it is loaded. Values a state changed go back one by one; after a table, a plan or a button the example is loaded again
const now = new WeakMap();
function ex(app, k) {
  sync(app); const n = now.get(app), root = app.el('wp_root'), same = n && n.k === k && root && root.__help63 === n && P(app).state().M;
  if (same && !n.all) { Object.keys(n.was).forEach((id) => put(app, id, n.was[id])); n.was = {}; return; }
  P(app).resetJobs(); P(app).budget(1e9); example(app, k); const m = { k, was: {}, all: false }; app.el('wp_root').__help63 = m; now.set(app, m);
}
const open = (app, n, sub, view) => { P(app).goStep(n); app.flush(30); const t = app.find(n === 8 ? '#wp_stl [data-st="' + sub + '"]' : '#wts_t_wellperf_s' + n + '_' + sub); if (!t) throw new Error('no tab ' + n + ':' + sub); app.click(t); app.flush(60); if (view) { app.click(app.find('#wp_vrow [data-wts-tab="' + view + '"]')); app.flush(60); } };
const tab = (k, n, sub, set, view) => Object.assign((app) => { ex(app, k); if (set) dirty(app, set); open(app, n, sub, view); }, { k });
function dirty(app, set) {
  const n = now.get(app) || {}; if (typeof set === 'function') { n.all = true; set(app); app.flush(100); return; }
  Object.keys(set).forEach((id) => { const e = app.el(id); if (!e) throw new Error('no field ' + id); if (!(id in n.was)) n.was[id] = e.type === 'checkbox' ? e.checked : e.value; put(app, id, set[id]); });
}
const press = (app, sel) => { const b = typeof sel === 'string' ? app.find(sel) : sel; if (!b) throw new Error('not on the page: ' + sel); app.click(b); app.flush(300); return b; };
const run = (app) => { press(app, '#wp_solve'); app.flush(300); };
const btn = (app, re, root) => { const b = app.findAll((root || '#wp_root') + ' button').filter((x) => re.test(txt(x)) && !x.closest('.wp-off,.wts-pane-off'))[0]; if (!b) throw new Error('no button ' + re); app.click(b); app.flush(300); return b; };
const study = (k, id, set) => (app) => { ex(app, k); if (set) dirty(app, set); open(app, 8, id); run(app); };
const prof = (k, t, set) => Object.assign((app) => { tab(k, 5, 'surface', set, 'prof')(app); press(app, '#wp_trtabs [data-tab="' + t + '"]'); press(app, '#wp_vrow [data-wts-tab="prof"]'); }, { k });
const ipr = (model, set) => tab('oil', 2, 'inflow', Object.assign({ wp_ipr: model }, set || {}));
const cell = (app, t, r, k, v) => { const e = app.find('#wp_tbl_' + t + ' [data-c="' + k + '"]' + (r ? '[data-r="' + r + '"]' : '')) || app.findAll('#wp_tbl_' + t + ' tbody tr')[r || 0].querySelector('[data-c="' + k + '"]'); e.value = String(v); app.fire(e, 'input'); app.fire(e, 'change'); app.flush(80); };
const strip = (id) => (app) => { ex(app, 'oil'); open(app, 1, 'fluid'); app.click(id); app.flush(50); };
const DARCY = { wp_ipr: 'darcyOil', wp_ip_k: 80, wp_ip_h: 30, wp_ip_rw: 0.354, wp_ip_re: 1490, wp_ip_S: 0 };
const ANN = { G_ann_psi_ft: 0.45, outer_burst_psi: 5380, inner_collapse_psi: 4750, wellhead_psi: 5000, shoe_tvd_ft: 5000, FG_psi_ft: 0.7 };
const annuli = (app) => { tab('oil', 3, 'annuli')(app); dirty(app, (a) => Object.keys(ANN).forEach((k) => put(a, 'wpv_int_B_' + k, ANN[k]))); };
const planned = (app) => { tab('oil', 3, 'plan')(app); dirty(app, (a) => btn(a, /^Build-hold/)); };
// the example of a state: states of one example follow each other, so it is loaded once
const kOf = (f) => f.k || (/(?:ex\(app, |study\(|tab\(|prof\()'(\w+)'/.exec(String(f)) || [0, 'oil'])[1], byExample = (l) => ['oil', 'gas', 'gl', 'esp', 'hz', 'ml', 'inj'].reduce((o, k) => o.concat(l.filter((x) => kOf(x[1]) === k)), []);
const TOPICS = ['fluid', 'strip', 'pvt', 'labmatch', 'emulsion', 'condensate', 'inflow', 'layers', 'survey', 'strings', 'temp', 'annuli', 'plan', 'gaslift', 'gldesign', 'gldiag', 'esp', 'espfreq', 'screen', 'system', 'surface', 'corr', 'numerics', 'tests', 'match', 'tune',
  'studies', 'sens', 'beans', 'tubing', 'envelope', 'forecast', 'tornado', 'matrix', 'cases', 'wcd', 'allwells', 'profile', 'checks', 'tables'];
const again = (id) => (app) => press(app, id);      // the tab is pressed last, so the ? of the header belongs to it
module.exports = {
  topics: TOPICS,
  states: byExample([
    ['fluid', tab('oil', 1, 'fluid')], ['fluid', tab('gas', 1, 'fluid')], ['strip', strip('wp_pr')], ['strip', (app) => { ex(app, 'gl'); app.click('wp_gl_qinj'); app.flush(50); }], ['strip', (app) => { ex(app, 'esp'); app.click('wp_esp_freq'); app.flush(50); }], ['strip', (app) => { ex(app, 'gas'); app.click('wp_cgr'); app.flush(50); }],
    ['strip', (app) => { ex(app, 'oil'); dirty(app, { wp_mode: 'design', wp_tq: 700 }); app.click('wp_tq'); app.flush(50); }],
    ['pvt', tab('oil', 1, 'pvt')], ['pvt', (app) => { ex(app, 'oil'); open(app, 1, 'pvt', 'pvtt'); }], ['labmatch', (app) => { ex(app, 'oil'); open(app, 1, 'labmatch'); dirty(app, (a) => press(a, '[data-act="labex"]')); run(app); }], ['labmatch', (app) => { btn(app, /^Apply the match/); press(app, '#wts_t_wellperf_s1_labmatch'); }],
    ['emulsion', tab('oil', 1, 'emulsion', { wp_emul: 'woelflin' })], ['emulsion', (app) => { tab('oil', 1, 'emulsion', { wp_emul: 'table' })(app); press(app, '[data-act="emulex"]'); press(app, '#wts_t_wellperf_s1_emulsion'); }], ['condensate', (app) => { tab('gas', 1, 'condensate', { wp_rvmode: 'table' })(app); press(app, '[data-act="rvex"]'); press(app, '#wts_t_wellperf_s1_condensate'); }],
    ['inflow', tab('oil', 2, 'inflow')], ['inflow', tab('gas', 2, 'inflow')], ['inflow', tab('hz', 2, 'inflow')], ['inflow', tab('inj', 2, 'inflow')], ['inflow', ipr('vogel', { wp_ip_qmax: 3500 })], ['inflow', ipr('fetkovich', { wp_ip_C: 0.001, wp_ip_n: 0.9 })], ['inflow', ipr('jbgOil', { wp_ip_A: 0.5, wp_ip_B: 0.0001 })], ['inflow', ipr('babuOdeh')], ['inflow', ipr('furui')], ['inflow', ipr('frac')], ['inflow', ipr('transient', Object.assign({}, DARCY, { wp_ipr: 'transient', wp_ip_phi: 0.2, wp_ip_ct: 1.5e-5, wp_ip_tFlow: 2000 }))], ['inflow', ipr('pi', { wp_pr: 2300 })],
    ['layers', tab('ml', 2, 'layers')], ['layers', tab('ml', 2, 'layers', { wp_bean: 48 })],
    ['survey', tab('gas', 3, 'survey')], ['strings', tab('gas', 3, 'strings', null, 'well')], ['temp', tab('oil', 3, 'temp')], ['temp', (app) => { tab('oil', 3, 'temp', { wp_heat: 'relax' })(app); btn(app, /^Fit U/); press(app, '#wts_t_wellperf_s3_temp'); }], ['temp', tab('oil', 3, 'temp', { wp_heat: 'enthalpy' })], ['annuli', annuli], ['plan', tab('oil', 3, 'plan')], ['plan', planned], ['plan', (app) => { tab('oil', 3, 'plan')(app); dirty(app, (a) => { btn(a, /^S-well/); put(a, 'wp_pl_unc', true); }); press(app, '#wts_t_wellperf_s3_plan'); }],
    ['gaslift', tab('oil', 4, 'natural')], ['gaslift', (app) => { tab('gl', 4, 'gaslift')(app); run(app); }], ['gldesign', tab('gl', 4, 'gldesign')], ['gldesign', (app) => { tab('gl', 4, 'gldesign')(app); dirty(app, (a) => btn(a, /^Use this design/)); press(app, '#wts_t_wellperf_s4_gldesign'); }], ['gldiag', tab('gl', 4, 'gldiag')],
    ['esp', tab('esp', 4, 'esp')], ['esp', tab('esp', 4, 'curve')], ['esp', tab('esp', 4, 'esp', null, 'espd')], ['espfreq', (app) => { tab('esp', 4, 'espfreq')(app); run(app); }], ['screen', (app) => { tab('oil', 4, 'screen')(app); run(app); }],
    ['system', (app) => { ex(app, 'oil'); open(app, 5, 'surface', 'sys'); }], ['system', (app) => { ex(app, 'oil'); open(app, 1, 'fluid'); press(app, '#wp_steps [data-step="5"]'); }], ['surface', tab('oil', 5, 'surface')], ['surface', tab('oil', 5, 'surface', { wp_ckcorr: 'sachdeva' })], ['surface', (app) => { tab('oil', 5, 'surface', { wp_mode: 'design', wp_tq: 700 })(app); run(app); press(app, '#wts_t_wellperf_s5_surface'); }], ['surface', (app) => { tab('oil', 5, 'surface', { wp_mode: 'design', wp_tq: 3000 })(app); run(app); press(app, '#wts_t_wellperf_s5_surface'); }],
    ['corr', tab('oil', 5, 'corr')], ['numerics', tab('oil', 5, 'numerics')], ['tests', (app) => { ex(app, 'oil'); open(app, 6, 'match'); run(app); app.click(app.find('#wp_tbl_tests input')); app.flush(50); }], ['match', (app) => { ex(app, 'oil'); open(app, 6, 'match'); run(app); press(app, '#wts_t_wellperf_s6_match'); }], ['tune', (app) => { ex(app, 'oil'); open(app, 6, 'tune'); run(app); press(app, '#wts_t_wellperf_s6_tune'); }],
    ['studies', (app) => { ex(app, 'oil'); open(app, 8, 'sens'); press(app, '#wp_steps [data-step="8"]'); }], ['sens', (app) => { study('oil', 'sens', { wpv_svar2: 'bean', wpv_svals2: '24 32' })(app); again('#wp_stl [data-st="sens"]')(app); }], ['beans', (app) => { study('oil', 'beans')(app); again('#wp_stl [data-st="beans"]')(app); }], ['tubing', (app) => { study('oil', 'tub', { wp_tq: 700 })(app); again('#wp_stl [data-st="tub"]')(app); }], ['envelope', (app) => { study('oil', 'env')(app); again('#wp_stl [data-st="env"]')(app); }],
    ['forecast', (app) => { study('oil', 'fcst')(app); again('#wp_stl [data-st="fcst"]')(app); }], ['forecast', (app) => { tab('oil', 8, 'fcst')(app); dirty(app, { wpv_fc_mode: 'tank' }); again('#wp_stl [data-st="fcst"]')(app); }], ['forecast', (app) => { tab('gas', 8, 'fcst')(app); dirty(app, { wpv_fc_mode: 'tank' }); again('#wp_stl [data-st="fcst"]')(app); }], ['tornado', (app) => { study('oil', 'torn')(app); again('#wp_stl [data-st="torn"]')(app); }], ['matrix', (app) => { study('oil', 'mat', { wpv_mxv1: '0 30', wpv_mxv2: '2700 3000', wpv_mxv3: '24 32' })(app); again('#wp_stl [data-st="mat"]')(app); }], ['cases', (app) => { tab('oil', 8, 'cases')(app); dirty(app, (a) => btn(a, /^Save the current/)); again('#wp_stl [data-st="cases"]')(app); }], ['wcd', (app) => { study('oil', 'wcd', { wpv_wcd_on_openhole: true, wpv_wcd_w_openhole: 0.5, wpv_wcd_w_tubing: 0.5, wpv_wcd_hole: 8.5, wpv_wcd_shoe: 7500, wpv_wcd_n: 20 })(app); again('#wp_stl [data-st="wcd"]')(app); }], ['allwells', (app) => { study('oil', 'wells')(app); again('#wp_stl [data-st="wells"]')(app); }],
    ['gaslift', (app) => { study('gl', 'glpc')(app); again('#wp_stl [data-st="glpc"]')(app); }], ['espfreq', (app) => { study('esp', 'espf')(app); again('#wp_stl [data-st="espf"]')(app); }],
    ['profile', prof('gas', 'loading')], ['profile', prof('oil', 'corr')], ['profile', prof('oil', 'map')], ...['oil', 'gas', 'hz', 'ml', 'inj', 'esp', 'gl'].map((k) => ['checks', tab(k, 5, 'surface', null, 'checks')]), ['checks', (app) => { ex(app, 'gas'); dirty(app, { wp_pr: 2500 }); open(app, 5, 'surface', 'checks'); }],
    ['tables', tab('oil', 7, 'notes')], ['tables', (app) => { tab('oil', 7, 'tables')(app); run(app); press(app, '#wts_t_wellperf_s7_tables'); }], ['tables', tab('oil', 7, 'pvttab')], ['tables', (app) => { ex(app, 'oil'); open(app, 5, 'surface', 'det'); }]]),
  fields: {
    fluid: /^wp_(ftype|api|sgg|sggBasis|fpsep|ftsep|sgw|sal|n2|co2|h2s|pbUser|bc)$/, strip: /^wp_(pr|tht|gor|wc|cgr|wgr|bean|thp|gl_qinj|esp_freq|psep|tq)$/, pvt: /^wp_corr_(?!well$|line$)/, labmatch: /^wpl_/, emulsion: /^wp_emul/, condensate: /^wp_(rvmode|pdew)$/,
    inflow: /^wp_(ipr|tres|respb|ip_.*)$/, layers: /^x$/, survey: /^wpv_dfit$/, strings: /^wp(_(path|datum|datumOff|perfTop|perfBot|midPerf)|v_prop)$/, temp: /^wp_(heat|surfT|thtMeas|Uto|Ubasis|tprod|ke|alpha|dwb)$/, annuli: /^wpv_int_/, plan: /^wpv?_pl_/,
    gaslift: /^wp_(lift|gl_(?!qinj).*)$/, gldesign: /^wp_gld_/, gldiag: /^wpv_gl/, esp: /^wp(_lift|_esp_(?!freq$).*|v_esp_tq|em?_.*)$/, espfreq: /^wp(_lift|v_esp_flist)$/, screen: /^wp(_lift|v_sc_.*)$/,
    surface: /^wp(_(mode|tkind|node|choke|ckcorr|cksub|ckcd|ckrf|tamb)|v_ckfit)$/, corr: /^wp_(corr_(well|line)|mult_(hl|f))$/, numerics: /^wp(_(eroC|stepFt|refine)|t_rate_.*)$/, match: /^wp(v_mtest|_m_solve)$/, tune: /^wpv_t(corr|free)$/,
    sens: /^wpv_sv/, beans: /^wpt_beans$/, envelope: /^wpv_env_/, forecast: /^wpv_fc_/, tornado: /^wpv_tn_/, matrix: /^wpv_mx/, cases: /^wpv_case_/, wcd: /^wpv_wcd_/, allwells: /^wpw_/, tables: /^wp(_notes$|lt)/ },
  menus: ['Examples \u25be', 'More \u25be', 'Take from \u25be', 'Send to \u25be', 'PDF \u25be', 'Oil well', 'Gas-condensate well', 'Two layers', 'ESP well', 'Gas-lift well', 'Undo', 'Enter', 'Esc', 'Cancel', 'Download CSV', 'Example'],
  said: '.wp-stl', old: ['stability', 'loading', 'match', 'design', 'pvt', 'labmatch', 'rv', 'corr', 'temp', 'inflow', 'choke', 'gaslift', 'study', 'tune', 'studies', 'tables', 'gldesign', 'esp', 'plan', 'wcd', 'screen'],
  after: () => {}, reset: (app) => { now.delete(app); },
  flows: {
    fluid(app, say) { ex(app, 'oil'); say('914 STB/d'); say('320 psig'); say('72.6'); open(app, 1, 'fluid'); dirty(app, { wp_sgg: 0.8 }); say('827 STB/d'); say('290 psig'); say('68.8'); },
    strip(app, say) { ex(app, 'oil'); dirty(app, { wp_bean: 40 }); say('1,139 STB/d'); say('262 psig'); },
    pvt(app, say) { ex(app, 'oil'); say('2,486'); dirty(app, { wp_corr_pb: 'glaso' }); say('924 STB/d'); say('2,815'); },
    labmatch(app, say) { ex(app, 'oil'); open(app, 1, 'labmatch'); dirty(app, (a) => press(a, '[data-act="labex"]')); run(app); say('2,796'); say('-11.1 %'); say('1.300'); say('Best familyVasquez-Beggs'); btn(app, /^Apply the match/); say('961 STB/d'); },
    emulsion(app, say) { ex(app, 'oil'); dirty(app, { wp_emul: 'woelflin' }); say('12.2 cp'); say('4.53'); say('895 STB/d'); },
    condensate(app, say) { ex(app, 'gas'); say('7.49 MMscf/d'); open(app, 1, 'condensate'); dirty(app, { wp_rvmode: 'table' }); press(app, '[data-act="rvex"]'); say('4,200 psia'); say('9,360 ft MD'); say('7.4 STB/MMscf'); say('of 20 STB/MMscf'); say('7.68 MMscf/d'); },
    inflow(app, say) { ex(app, 'oil'); dirty(app, DARCY); say('1,040 STB/d'); say('354 psi'); put(app, 'wp_ip_S', 5); say('872 STB/d'); say('492 psi'); },
    layers(app, say) { ex(app, 'ml'); open(app, 2, 'layers'); say('866 STB/d'); say('-30 STB/d'); say('401 STB/d'); dirty(app, { wp_bean: 48 }); say('1,143 STB/d'); say('1,054 STB/d'); say('89 STB/d'); },
    survey(app, say) { ex(app, 'gas'); open(app, 3, 'survey'); say('9,529.9'); say('2,017.6'); },
    strings(app, say) { ex(app, 'oil'); dirty(app, { wp_midPerf: 7500 }); say('1,052 STB/d'); },
    temp(app, say) { ex(app, 'oil'); dirty(app, { wp_heat: 'relax' }); say('154.5'); say('979 STB/d'); put(app, 'wp_Uto', 5); say('136 \u00b0F'); },
    annuli(app, say) { annuli(app); say('MAASP annulus B1,250 psi'); say('4,890.9'); },
    plan(app, say) { planned(app); say('24.6'); btn(app, /^Use the plan/); say('7,486 ft TVD'); say('1,046 STB/d'); },
    gaslift(app, say) { ex(app, 'gl'); open(app, 4, 'gaslift'); run(app); say('1,181 STB/d'); say('does not flow'); say('1,313 STB/d at 1,652'); say('815 Mscf/d'); },
    gldesign(app, say) { ex(app, 'gl'); open(app, 4, 'gldesign'); say('6,270 MD'); say('5,617 TVD'); say('passes 563'); say('use 5/16'); },
    gldiag(app, say) { ex(app, 'gl'); open(app, 4, 'gldiag'); dirty(app, (a) => put(a, 'wpv_gls_text', '2700 571 144\n5200 989 166\n6700 1266 180\n8546 1861 196')); btn(app, /^Match the survey/); say('The model follows the survey'); },
    esp(app, say) { ex(app, 'esp'); open(app, 4, 'esp'); say('1,853'); put(app, 'wpv_esp_tq', 1500); btn(app, /^Size the stages/); say('Stages needed162'); say('3,341 ft'); btn(app, /^Frequency for/); say('53.2 Hz'); },
    espfreq(app, say) { ex(app, 'esp'); open(app, 4, 'espfreq'); run(app); say('65 Hz'); say('2,105'); say('84 %'); say('2,350'); say('96 %'); },
    screen(app, say) { ex(app, 'oil'); open(app, 4, 'screen'); run(app); say('#1'); say('5,400 STB/d'); say('Best screened liftElectrical'); say('Jet pump#2'); say('Gas lift (continuous)#3'); },
    system(app, say) { ex(app, 'oil'); open(app, 5, 'surface', 'det'); say('914 STB/d'); say('2,543 psia'); say('457 psi'); say('2,162.6'); say('Tubing friction45'); say('Surface choke199.1'); },
    surface(app, say) { ex(app, 'oil'); open(app, 5, 'surface'); dirty(app, { wp_mode: 'design', wp_tq: 700 }); run(app); say('Bean 25.5/64'); btn(app, /^Use this bean/); if (app.el('wp_bean').value !== '26') throw new Error('bean ' + app.el('wp_bean').value); say('716 STB/d'); say('372 psig'); },
    corr(app, say) { ex(app, 'oil'); dirty(app, { wp_corr_well: 'hb' }); say('1,014 STB/d'); put(app, 'wp_corr_well', 'dr'); say('825 STB/d'); },
    numerics(app, say) { ex(app, 'oil'); open(app, 5, 'numerics', 'checks'); dirty(app, { wpt_rate_wh: 2000 }); say('exceeds the wellhead rating by 445 psi'); say('2,445 psig'); put(app, 'wpt_rate_wh', 3000); say('within the wellhead rating by 555 psi'); },
    tests(app, say) { ex(app, 'oil'); open(app, 6, 'match'); run(app); say('90'); say('713 STB/d, \u221229 %'); },
    match(app, say) { ex(app, 'oil'); open(app, 6, 'match'); run(app); say('2,353'); say('-5.9'); say('1Mukherjee & Brill'); say('-1.1'); say('3,035 psia'); dirty(app, { wp_m_solve: 'J' }); run(app); say('2.149'); },
    tune(app, say) { ex(app, 'oil'); open(app, 6, 'tune'); run(app); say('1.064'); say('147 psi to 0.0 psi'); dirty(app, (a) => btn(a, /^Apply to the model/)); say('808 STB/d'); },
    studies(app, say) { ex(app, 'oil'); open(app, 8, 'beans'); put(app, 'wpt_beans', '24 32 40'); run(app); say('24645'); say('32914'); say('401,139'); },
    sens(app, say) { ex(app, 'oil'); open(app, 8, 'sens'); run(app); say('2,700695'); say('3 of 5 cases flow'); },
    beans(app, say) { ex(app, 'oil'); open(app, 8, 'beans'); run(app); say('16351'); say('401,139'); say('481,220'); say('1,521 STB/d'); },
    tubing(app, say) { ex(app, 'oil'); open(app, 8, 'tub'); dirty(app, { wp_tq: 700 }); run(app); say('smallest catalogue tubing that gives the target rate (723 STB/d'); say('0.54'); say('928'); },
    envelope(app, say) { ex(app, 'oil'); open(app, 8, 'env'); run(app); say('431\u20131,520 STB/d'); say('THP 151\u2013434 psig'); },
    forecast(app, say) { ex(app, 'oil'); open(app, 8, 'fcst'); run(app); say('13,000914'); say('22,700695'); say('Lift neededp\u0304r 2,400 psia'); },
    tornado(app, say) { ex(app, 'oil'); open(app, 8, 'torn'); run(app); say('#1 Choke bean'); say('#2 Reservoir pressure'); say('#3 Producing GOR'); say('645'); say('1,139'); },
    matrix(app, say) { ex(app, 'oil'); open(app, 8, 'mat'); run(app); say('Cases96'); say('44 do not flow'); say('1,844 STB/d'); },
    cases(app, say) { ex(app, 'oil'); open(app, 8, 'cases'); btn(app, /^Save the current/); dirty(app, { wp_bean: 40 }); btn(app, /^Save the current/); run(app); say('+24.6 %'); say('Choke bean'); },
    wcd(app, say) { ex(app, 'oil'); open(app, 8, 'wcd'); run(app); say('1,816 STB/d'); say('10 psig'); say('6,000 STB/d'); },
    allwells(app, say) { ex(app, 'oil'); open(app, 8, 'wells'); run(app); say('1 / 1'); say('640 STB/d'); say('274 BWPD'); say('2.87'); },
    profile(app, say) { ex(app, 'gas'); say('+100 %'); dirty(app, { wp_pr: 2500 }); say('-5 %'); say('2.54 MMscf/d'); say('2.66 MMscf/d'); say('limiting at 5,000 ft MD'); },
    checks(app, say) { ex(app, 'gas'); open(app, 5, 'surface', 'checks'); say('downstream of the choke only 6'); dirty(app, { wp_cgr: 60 }); say('Hydrate risk downstream of the choke: 4'); },
    tables(app, say) { ex(app, 'oil'); open(app, 7, 'tables'); btn(app, /^Fill from the model/); run(app); say('800 points'); say('869\u20137,846 psia'); say('Every point computed'); say('BHP rises with THP'); say('Every rate row'); }
  }
};
Object.assign(module.exports, { P, txt, put, ex, open, tab, dirty, press, run, sync });
