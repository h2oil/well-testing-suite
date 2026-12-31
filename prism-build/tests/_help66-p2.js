// Help topics of lane P2 of 6.6, read by _help63-keys.js: states, fields and worked examples of gascalc, fluid, gaspvt, scale, vessel, tank, pumpsz, arc, aircomp,
// gensz, cablesz, vdrop, elec, units, analogsig. The worked examples also do the quick starts as they are written, and check every number the texts give for one value changed.
'use strict';
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const put = (app, o) => { Object.keys(o).forEach((id) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (String(e.value) === String(o[id])) return; if (/select/i.test(e.tagName)) app.select(e, String(o[id])); else { app.input(e, String(o[id])); app.change(e, String(o[id])); } }); app.flush(400); };
const folds = (app) => { app.findAll('#pgBody .wts-fold-b').forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') app.click(b); }); app.flush(60); };
const press = (app, t, n) => { const b = app.findAll('#pgBody button').filter((x) => T(x) === t && !x.closest('.wts-pane-off'))[n || 0]; if (!b) throw new Error('no button ' + t); app.click(b); app.flush(200); };
// the line of a result on the screen, the first or the n-th whose name begins so
const row = (app, box, l, n) => { const r = app.findAll('#' + box + ' .rrow').filter((e) => !e.classList.contains('wts-pane-off') && T(e.querySelector('.rl')).indexOf(l) === 0)[n || 0]; return r ? T(r.querySelector('.rv')) : 'no line ' + l; };
const is = (app, box, l, v, n) => { const g = row(app, box, l, n); if (g.indexOf(v) !== 0) throw new Error(l + ' is ' + g + ', the help says ' + v); };
const val = (app, id, v) => { const g = String(app.el(id).value); if (g !== v) throw new Error('#' + id + ' is ' + g + ', the help says ' + v); };
const num = (app, box, l, n) => parseFloat(row(app, box, l, n).replace(/,/g, ''));
// one value changed, read, and back
const one = (app, all, o, box, l, v, n) => { put(app, Object.assign({}, all, o)); is(app, box, l, v, n); put(app, all); };
const pct = (app, all, o, box, l, want) => { put(app, all); const a = num(app, box, l); put(app, Object.assign({}, all, o)); const p = Math.round((num(app, box, l) / a - 1) * 100); put(app, all); if (p !== want) throw new Error(l + ' with ' + JSON.stringify(o) + ' moves by ' + p + ' %, the help says ' + want); };
const page = (r, all, states, fields, flow, x) => Object.assign({ topics: [r], states: states.map((o) => [r, (app) => { put(app, Object.assign({}, all, o)); if (x && x.first) app.click(x.first); app.flush(30); }]), fields: { [r]: fields }, menus: [], after: folds, old: ['page'], flows: { page: flow } }, x);

const GC = { gv_z: 0.9727, gv_t: 80, gv_p: 4000, gv_q: 40000, gv_d: 2.85, gv_sg: 0.65, gq_p: 3000, gq_d: 32, gg_pwh: 2500, gg_sg: 0.7, gg_d: 13650, gg_t: 600, gg_z: 0.831, gs_p: 3731, gs_sg: 0.7, gs_t: 600, gs_z: 0.91 };
const gascalc = page('gascalc', GC, [{}], /^g[vqgs]_/, (app) => {
  const v = 'Gas Velocity', b = 'BHP (exponential)'; put(app, GC); is(app, 'gv_res', v, '38.88 ft/sec'); is(app, 'gq_res', 'Gas Volume', '18,000'); is(app, 'gg_res', b, '3,580.9 psia'); is(app, 'gg_res', 'BHP (rule-of-thumb)', '3,353.1'); is(app, 'gs_res', 'Gas Gradient', '0.0897');
  [[{ gv_t: 120 }, 7], [{ gv_p: 2000 }, 100], [{ gv_q: 80000 }, 100], [{ gv_d: 2.5 }, 30]].forEach(([o, p]) => pct(app, GC, o, 'gv_res', v, p)); pct(app, GC, { gq_p: 3300 }, 'gq_res', 'Gas Volume', 10); pct(app, GC, { gq_d: 16 }, 'gq_res', 'Gas Volume', -75); one(app, GC, { gg_sg: 0.75 }, 'gg_res', b, '3,674 psia');
  press(app, 'Use calculated Z', 0); val(app, 'gv_z', '0.8521'); is(app, 'gv_res', v, '34.06 ft/sec'); is(app, 'gv_res', 'Z used', '0.8521 at 4,000 psia'); press(app, 'Use calculated Z', 1); val(app, 'gg_z', '0.8319'); press(app, 'Use calculated Z', 2); val(app, 'gs_z', '0.8701'); is(app, 'gs_res', 'Gas Gradient', '0.0938');
  put(app, { gg_t: 140 }); press(app, 'Use calculated Z', 1); if (T(app.el('gg_res')).indexOf('This temperature is in °R') < 0) throw new Error('no word about the temperature'); put(app, GC);
}, { old: ['page', 'gascalc'] });

const FL = { fp_api: 42.8, fp_t: 76, fp_sg: 0.816, bp_api: 45, bp_gor: 300, bp_gg: 0.7, bp_st: 110, bp_sp: 500, bp_rt: 200, sf_sp: 710, sf_st: 121, sf_gg: 0.751, sf_api: 52 };
const fluid = page('fluid', FL, [{}, { bp_rt: 440 }], /^(fp|bp|sf)_/, (app) => {
  const a = 'API @ 60', p = 'Bubble Point Pressure', s = 'Volume Shrinkage'; put(app, FL); is(app, 'fp_res', a, '41.4'); is(app, 'fp_res', 'Volume Correction Factor', '0.991815'); is(app, 'bp_res', p, '977.3 psia'); is(app, 'sf_res', 'Shrinkage Factor', '0.865'); is(app, 'sf_res', s, '13.5');
  one(app, FL, { fp_t: 90 }, 'fp_res', a, '40.2'); pct(app, FL, { bp_api: 40 }, 'bp_res', p, 18); pct(app, FL, { bp_gor: 600 }, 'bp_res', p, 80); pct(app, FL, { bp_gg: 0.8 }, 'bp_res', p, -11); one(app, FL, { bp_sp: 100 }, 'bp_res', 'Corrected Gas Gravity', '0.7'); pct(app, FL, { bp_rt: 250 }, 'bp_res', p, 11); one(app, FL, { bp_gor: 450, bp_rt: 180 }, 'bp_res', p, '1,320.9 psia');
  one(app, FL, { sf_sp: 100 }, 'sf_res', s, '3.94'); one(app, FL, { sf_st: 80 }, 'sf_res', s, '12.8'); one(app, FL, { sf_gg: 0.65 }, 'sf_res', s, '11.4'); one(app, FL, { sf_api: 35 }, 'sf_res', s, '8.36'); put(app, { fp_sg: 0.85 }); val(app, 'fp_api2', '35.0'); put(app, { fp_api2: 40 }); val(app, 'fp_sg', '0.8251'); put(app, FL);
}, { old: ['page', 'api', 'sg', 'bp', 'shrink'], after: (app) => { folds(app); app.click('pgBody'); app.flush(30); } });      // the folds of the methods stand in the cards: a press beside them, so that ? opens the page and not the card

const GP = { gp_sg: 0.7, gp_co2: 0, gp_h2s: 0, gp_n2: 0, gp_p: 3000, gp_t: 200, gp_psep: '', gp_tsep: '' };
const gpGrav = page('gaspvt', GP, [{}, { gp_psep: 500, gp_tsep: 90 }, { gp_h2s: 10 }, { gp_p: 10500 }, { gp_t: 690 }, { gp_sg: 0.55 }, { gp_sg: 1.3, gp_co2: 60 }, { gp_t: -30, gp_p: 1200 }], /^gp_/, (app) => {
  const z = 'Z, Dranchuk', B = 'gp_res'; put(app, GP); is(app, B, z, '0.8880'); is(app, B, 'Z, Hall', '0.8856'); is(app, B, 'Difference', '-0.0024 (-0.27 %)'); is(app, B, 'Gas density', '9.676'); is(app, B, 'Viscosity', '0.02000'); is(app, B, 'Speed of sound', '1,564.0');
  one(app, GP, { gp_sg: 0.65 }, B, z, '0.9048'); one(app, GP, { gp_co2: 10 }, B, z, '0.9070'); one(app, GP, { gp_h2s: 10 }, B, z, '0.8829'); one(app, GP, { gp_n2: 10 }, B, z, '0.9197'); one(app, GP, { gp_psep: 500, gp_tsep: 90 }, B, 'Supercompressibility Fpv', '1.0420');
});
// 6.8: the tabs Composition and Mass and volume
const GK = { gk_n2: 1, gk_co2: 2, gk_c1: 78, gk_c2: 9, gk_c3: 5, gk_ic4: 1, gk_nc4: 1.8, gk_ic5: 0.6, gk_nc5: 0.6, gk_c6: 0.6, gk_c7: 0.4, gk_h2s: '', gk_m7: '', gk_sg7: '', gk_p: 1000, gk_t: 100 }, GM = { gm_q: 5, gm_u: 'MMscf/d', gm_src: 'grav', gm_sg: 0.7594, gm_vol: 'ideal' };
const gpTab = (app, t) => { app.win.WTS_pageKit.get('gaspvt').tab(t); app.flush(60); }, gp = (t, all, o) => [t, (app) => { gpTab(app, t); if (all) put(app, Object.assign({}, all, o)); else app.win.WTS_gascomp.clear(); app.flush(60); }];
const mixOf = (app, x) => { const g = app.win.WTS_gascomp, h = app.win.WTS_hydcomp, r = g.compute({ x, p: 1000, t: 100 }); return { lhv: r.atBase.lhv, t: h.thyd({ y: r.y, p_psia: 1000 }).t_F }; };
const gpFlow = gpGrav.flows.page, gaspvt = Object.assign(gpGrav, { topics: ['gaspvt', 'comp', 'mass'], old: ['page', 'gaspvt', 'comp', 'mass'],
  states: gpGrav.states.map(([t, f]) => [t, (app) => { gpTab(app, 'gravity'); f(app); }]).concat([gp('comp'), gp('comp', GK), gp('comp', GK, { gk_c1: 50 }), gp('comp', GK, { gk_c1: 95 }), gp('comp', GK, { gk_c1: 75 }), gp('comp', GK, { gk_m7: 150 }), gp('comp', GK, { gk_c1: 70, gk_h2s: 8 }), gp('comp', GK, { gk_c1: 38, gk_h2s: 40 }), gp('comp', GK, { gk_t: -39, gk_c1: 48, gk_c7: 30.4 }), gp('comp', GK), gp('mass', GM), gp('mass', GM, { gm_src: 'comp' }), ['mass', (app) => { gpTab(app, 'mass'); app.win.WTS_gascomp.clear(); put(app, { gm_src: 'comp' }); }]]),
  fields: { gaspvt: /^gp_/, comp: /^gk_/, mass: /^gm_/ }, menus: ['Paste analysis\u2026', 'Import', 'Set to 100 %', 'Take from \u25be', 'Send to \u25be', 'More \u25be', 'Gas composition', 'Clear the composition', 'All 6 columns'], open: (app, t) => gpTab(app, t === 'gaspvt' ? 'gravity' : t),
  flows: { page: (app) => { gpTab(app, 'gravity'); gpFlow(app); }, comp: (app) => {
    const B = 'gk_res'; gpTab(app, 'comp'); put(app, GK); is(app, B, 'Z from the composition', '0.8136'); is(app, B, 'Z from the gravity', '0.8382 (+3.0 %)'); is(app, B, 'Gravity, ideal gas', '0.7594'); is(app, B, 'Net heating value, ideal gas', '1,146.2 Btu/scf'); is(app, B, 'Lower flammable limit', '3.50'); is(app, B, 'Hydrates form at', '65.5'); is(app, B, 'Gravity curve', '66.5');
    const m = mixOf(app, { c1: 100 }), d = (x) => { const q = mixOf(app, x); return [Math.round((q.lhv / m.lhv - 1) * 100), Math.round(q.t - m.t)]; }, eq = (a, b, w) => { if (a !== b) throw new Error(w + ' is ' + a + ', the help says ' + b); }; eq(d({ c1: 90, c2: 10 })[0], 8, 'ethane'); eq(d({ c1: 99, c3: 1 })[1], 7, 'propane'); eq(d({ c1: 90, co2: 10 })[0], -10, 'CO2'); eq(d({ c1: 99, h2s: 1 })[1], 3, 'H2S');
  }, mass: (app) => { gpTab(app, 'mass'); put(app, GM); const v = (u) => T(app.findAll('#gm_res tr').find((x) => T(x.firstChild) === u).lastChild); [['lb/h', '12,07'], ['kg/h', '5,477'], ['t/d', '131.4'], ['kmol/h', '249.0']].forEach(([u, x]) => { if (v(u).indexOf(x) !== 0) throw new Error(u + ' is ' + v(u)); }); } } });

const SC = { sc_t: 180, sc_p: 2000, sc_ph: 6.8, sc_tds: '', sc_na: 30000, sc_k: 400, sc_ca: 2500, sc_mg: 400, sc_ba: 50, sc_sr: 300, sc_fe: 10, sc_cl: 52000, sc_so4: 20, sc_hco3: 600, sc_co3: 0 };
const scale = page('scale', SC, [{}, { sc_na: 34600 }, { sc_na: 40000 }, { sc_ba: 70 }, { sc_t: 250 }, { sc_na: 1000, sc_k: 0, sc_ca: 200, sc_mg: 0, sc_ba: 0, sc_sr: 0, sc_fe: 0, sc_cl: 1900, sc_t: 230 }], /^sc_/, (app) => {
  const c = 'Calcite', b = 'Barite', B = 'sc_res'; put(app, SC); is(app, B, 'Charge balance', '0.13 %'); is(app, B, c, '0.83'); is(app, B, b, '-0.02');
  one(app, SC, { sc_t: 120 }, B, c, '0.23'); one(app, SC, { sc_t: 120 }, B, b, '0.22'); one(app, SC, { sc_t: 200 }, B, c, '1.04'); one(app, SC, { sc_p: 5000 }, B, c, '0.74'); one(app, SC, { sc_ph: 6.5 }, B, c, '0.53'); one(app, SC, { sc_ca: 5000 }, B, c, '1.12'); one(app, SC, { sc_ba: 100 }, B, b, '0.29'); one(app, SC, { sc_so4: 200 }, B, b, '0.98'); one(app, SC, { sc_hco3: 300 }, B, c, '0.53'); one(app, SC, { sc_ba: 0 }, B, b, '\u2014');
});

const VS = { vs_p: 1440, vs_r: 24, vs_s: 17500, vs_e: 1, vs_ca: 0.125, vs_tm: '', vh_tm: '', vh_p: 1440, vh_d: 42, vh_s: 17500, vh_e: 1, vh_ca: 0.125 };
const vessel = page('vessel', VS, [{}, { vs_s: 3000 }, { vs_s: 70000 }, { vh_p: 9000 }, { vs_tm: 2.5, vh_tm: 1.8 }, { vs_tm: 1, vs_p: 9000, vh_tm: 1, vh_p: 9000 }, { vs_tm: 1 }], /^v[sh]_/, (app) => {
  const w = 'Min Wall (without CA)', a = 'Min Wall (with CA)'; put(app, VS); is(app, 'vs_res', a, '2.2132 in'); one(app, VS, { vs_e: 0.85 }, 'vs_res', w, '2.4795 in'); one(app, VS, { vs_e: 0.85 }, 'vs_res', a, '2.6045 in'); pct(app, VS, { vs_e: 0.85 }, 'vs_res', w, 19); pct(app, VS, { vs_p: 720 }, 'vs_res', w, -51); pct(app, VS, { vs_r: 48 }, 'vs_res', w, 99); pct(app, VS, { vh_d: 48 }, 'vh_res', w, 14);
  put(app, { vs_p: 40000 }); if (T(app.el('vs_res')).indexOf('Pressure exceeds material limits') < 0) throw new Error('no word about the pressure'); put(app, VS);
}, { old: ['page', 'shell', 'head'], after: (app) => { folds(app); app.click('pgBody'); app.flush(30); } });

const TK = { tr_h: 48, tr_l: 120, tr_w: 60, tr_fl: 24, tv_d: 120, tv_h: 180, tv_fl: 60, tc_d: 42, tc_l: 10, tc_fl: 21, tk_v1: 0, tk_v2: 5.2, tk_t1: 0, tk_t2: 1, tw_ppg: 8.34, tw_gal: 1000, tw_tare: 4, tw_area: 50 };
const tank = page('tank', TK, [{}], /^t[rvckw]_/, (app) => {
  put(app, TK); is(app, 'tr_res', 'Fluid Volume', '17.811 bbls'); is(app, 'tr_res', 'Strapping Factor', '0.7421 bbl/in'); is(app, 'tk_res', 'Rate', '124.8 BPD', 1); pct(app, TK, { tv_d: 126 }, 'tv_res', 'Fluid Volume', 10); one(app, TK, { tc_fl: 10.5 }, 'tc_res', 'Fill', '19.6%'); one(app, TK, { tr_fl: 60 }, 'tr_res', 'Fill', '100%');
  press(app, 'Rate: start', 0); if (Math.abs(app.el('tk_v1').value - 17.811) > 0.001) throw new Error('start gives ' + app.el('tk_v1').value); put(app, { tr_fl: 30 }); press(app, 'Rate: end', 0); if (Math.abs(app.el('tk_v2').value - 22.263) > 0.001) throw new Error('end gives ' + app.el('tk_v2').value); is(app, 'tk_res', 'Volume Change', '4.45'); put(app, { tk_v1: 17.811, tk_v2: 22.263 }); is(app, 'tk_res', 'Rate', '106.8 BPD', 1);
  put(app, { tr_fl: 24.25 }); press(app, 'Rate: end', 0); put(app, { tr_fl: 24 }); press(app, 'Rate: start', 0); is(app, 'tk_res', 'Rate', '4.5 BPD', 1); put(app, { tk_t2: 0.5 }); is(app, 'tk_res', 'Rate', '8.9 BPD', 1); press(app, 'Weight', 0); is(app, 'tw_res', 'Fluid Weight', '6,239 lbs'); put(app, TK);
});

const PS = { ps_q: 5000, ps_liq: 'oil', ps_api: 35, ps_mu: 5, ps_ps: 50, ps_pd: 300, ps_pipe: '3', ps_eff: 65, ps_vp: 2 };
const pumpsz = page('pumpsz', PS, [{}, { ps_liq: 'water', ps_t: 203 }, { ps_vp: 64.7 }, { ps_ps: 0, ps_vp: 25 }], /^ps_/, (app) => {
  const B = 'ps_res', H = 'Total Dynamic Head', W = 'Power Required', N = 'NPSHa', D = 'Discharge Losses'; put(app, PS); is(app, B, H, '781.7 ft'); is(app, B, W, '28.09 kW'); is(app, B, N, '171.48 ft');
  one(app, PS, { ps_ps: 0 }, B, H, '925.7 ft'); one(app, PS, { ps_ps: 0 }, B, W, '33.26 kW'); one(app, PS, { ps_ps: 0 }, B, N, '35.68 ft'); pct(app, PS, { ps_q: 7500 }, B, D, 108); pct(app, PS, { ps_mu: 50 }, B, H, 4); pct(app, PS, { ps_pipe: '2' }, B, D, 590); pct(app, PS, { ps_eff: 50 }, B, W, 30); one(app, PS, { ps_mu: 250 }, B, 'Pump Type', 'Positive Displacement'); one(app, PS, { ps_mu: 100 }, B, 'Pump Type', 'Centrifugal');
  if (!app.el('ps_t').closest('.fg-item')) throw new Error('no temperature'); put(app, { ps_pd: 0 }); if (T(app.el('ps_res')).indexOf('so no pump is needed') < 0) throw new Error('no word that no pump is needed'); put(app, PS);
});

const AV = { av_qn: 5000, av_qmin: 500, av_pso: 500, av_pdn: 350, av_ret: 50 };
const arc = page('arc', AV, [{}, { av_ret: 500 }, { av_qn: 90000, av_qmin: 30000 }], /^av_/, (app) => {
  const B = 'av_res', d = 'Bypass', s = 'Protection Severity', v = 'Valve size for the recirculation flow'; put(app, AV); is(app, B, d, '390 psi'); is(app, B, s, 'High'); is(app, B, v, '1.5"'); is(app, B, 'Normal flow through', '33.1 m\u00b3/h, 23 ft/s'); is(app, B, 'Pdischarge', '440 psig'); one(app, AV, { av_qmin: 1000 }, B, v, '2"'); one(app, AV, { av_pso: 400 }, B, d, '330 psi'); one(app, AV, { av_ret: 300 }, B, s, 'Medium'); one(app, AV, { av_ret: 380 }, B, s, 'Normal'); one(app, AV, { av_qn: 8000 }, B, v, '1.5"');
  one(app, AV, { av_qn: 40000, av_qmin: 19600 }, B, v, '12"'); one(app, AV, { av_qn: 40000, av_qmin: 19700 }, B, v, 'Exceeds range'); one(app, AV, { av_ret: 360 }, B, s, 'Normal'); one(app, AV, { av_ret: 359 }, B, s, 'Medium'); one(app, AV, { av_ret: 290 }, B, s, 'Medium'); one(app, AV, { av_ret: 289 }, B, s, 'High');
});

const AC = { ac_q: 150, ac_p: 100, ac_duty: 'cont', ac_app: 'ia', ac_of: 'no' };
const aircomp = page('aircomp', AC, [{}, { ac_p: 3000 }, { ac_of: 'yes' }, { ac_q: 20, ac_duty: 'int' }], /^ac_/, (app) => {
  const B = 'ac_res', t = 'Compressor Type'; put(app, AC); is(app, B, 'Selected Capacity', '165 SCFM'); const o = { ac_q: 20, ac_duty: 'int' }; one(app, AC, o, B, 'Selected Capacity', '22 SCFM'); one(app, AC, o, B, 'Receiver Volume', '416 L (110 gal)'); one(app, AC, o, B, t, 'Reciprocating'); one(app, AC, { ac_q: 20 }, B, t, 'Rotary Screw'); one(app, AC, { ac_q: 31, ac_duty: 'int' }, B, t, 'Rotary Screw'); one(app, AC, { ac_q: 15 }, B, t, 'Reciprocating'); one(app, AC, { ac_of: 'yes' }, B, t, 'Rotary Screw (Oil-Free)'); one(app, AC, { ac_p: 150 }, B, t, 'Rotary Screw'); one(app, AC, { ac_p: 351 }, B, t, 'Multi-stage');
});

const GS = { gs_nm: 50, gs_pf: 0.8, gs_v: 480, gs_mode: 'norm' };
const motors = (app) => { app.win._genMotors.splice(0, 99, app.toWin({ kw: 30, method: 'dol', qty: 1 }), app.toWin({ kw: 15, method: 'sd', qty: 2 })); app.hook.nav('home'); app.hook.nav('gensz'); app.flush(300); };
const gensz = page('gensz', GS, [{}, { gs_nm: 2400 }], /^gs_/, (app) => {
  const B = 'gs_res', z = 'Standard Size'; motors(app); put(app, GS); is(app, B, 'Worst-Case Starting', '365.8 kVA'); is(app, B, 'Recommended', '301.7 kVA'); is(app, B, z, '350 kVA'); one(app, GS, { gs_pf: 0.9 }, B, z, '300 kVA'); one(app, GS, { gs_v: 415 }, B, z, '350 kVA'); one(app, GS, { gs_mode: 'cons' }, B, 'Worst-Case Starting', '399'); one(app, GS, { gs_mode: 'agg' }, B, z, '300 kVA');
  const m = () => app.findAll('#gs_motors .fg-grid'), s = m()[0].querySelector('select'); app.select(s, 'vfd'); app.flush(200); is(app, B, z, '200 kVA'); app.select(m()[0].querySelector('select'), 'dol'); press(app, '+ Add motor'); if (m().length !== 3) throw new Error('no new row'); press(app, '\u00d7', 2); if (m().length !== 2) throw new Error('the row is still there'); is(app, B, z, '350 kVA'); motors(app);
}, { old: ['page', 'motors'] });

const CS = { cs_sys: '3', cs_v: 415, cs_i: 50, cs_pf: 0.85, cs_lay: '1.0', cs_grp: '1', cs_amb: 104 };
const cablesz = page('cablesz', CS, [{}, { cs_i: 500 }], /^cs_/, (app) => {
  const rec = (o, v) => { put(app, Object.assign({}, CS, o)); const t = T(app.find('#cs_res .rbox-title')); if (t.indexOf('Recommended: ' + v) !== 0) throw new Error(t + ', the help says ' + v); }, line = (n) => app.findAll('#cs_res tr').map((r) => Array.from(r.cells).map(T).join(' ')).filter((x) => x.indexOf(n + ' ') === 0)[0];
  rec({}, '16'); if (line(16).indexOf('16 61 ') !== 0 || line(16).indexOf('2.7% OK') < 0) throw new Error(line(16)); rec({ cs_lay: '0.75' }, '25'); if (line(25).indexOf('25 59 ') !== 0 || line(25).indexOf('1.73% OK') < 0) throw new Error(line(25)); rec({ cs_i: 80 }, '35'); rec({ cs_amb: 122 }, '25'); rec({ cs_amb: 77 }, '10'); rec({ cs_i: 500 }, 'None fit'); rec({ cs_i: 80, cs_grp: '2' }, '50'); put(app, Object.assign({}, CS, { cs_amb: 141 })); if (T(app.el('cs_res')).indexOf('Ambient above 60') < 0) throw new Error('no word about the heat'); put(app, CS); press(app, 'All 16 sizes');
});

const VD = { vd_lt: 'motor', vd_sys: '3', vd_v: 415, vd_i: 80, vd_pf: 0.85, vd_mm: '50', vd_con: 'cu', vd_ins: 'xlpe' };
const vdrop = page('vdrop', VD, [{}, { vd_mm: '16' }, { vd_lt: 'sensitive', vd_mm: '35' }, { vd_mm: '10' }], /^vd_/, (app, say) => {
  const B = 'vd_res', d = 'Drop %', s = 'Status'; put(app, VD); is(app, B, d, '2.31 % (limit: 5%)'); is(app, B, s, 'Voltage drop: OK'); one(app, VD, { vd_mm: '16' }, B, d, '6.48'); one(app, VD, { vd_mm: '16' }, B, 'Voltage Drop', '26.89 V'); one(app, VD, { vd_mm: '16' }, B, s, 'Voltage drop: NOT OK'); one(app, VD, { vd_mm: '25' }, B, d, '4.16'); one(app, VD, { vd_con: 'al' }, B, d, '3.71'); one(app, VD, { vd_ins: 'pvc' }, B, d, '2.18'); one(app, VD, { vd_v: 230 }, B, d, '4.17'); pct(app, VD, { vd_sys: '1' }, B, 'Voltage Drop', 16); one(app, VD, { vd_i: 560 }, B, d, '16.18'); one(app, VD, { vd_i: 560 }, B, 'Receiving End Voltage', '347.8 V');
  put(app, { vd_con: 'al', vd_mm: '6' }); if (T(app.el(B)).indexOf('Aluminium conductors are not tabulated below 10') < 0) throw new Error('no word about thin aluminium'); put(app, VD); put(app, { vd_mm: '16' }); say('is over the limit of 5%'); put(app, VD);
});

const EL = { el_v: 440, el_kw: 100, el_pf: 0.875, mp_d: 6.25, mp_sl: 12, mp_eff: 96, mp_spm: 54, mp_n: 2 };
const elec = page('elec', EL, [{}], /^(el|mp)_/, (app) => {
  const f = 'Full Load Current'; put(app, EL); is(app, 'el_res', f, '150 Amps'); is(app, 'el_res', 'Startup', '1,050'); is(app, 'mp_res', 'Displacement', '1,060.29 in\u00b3 (4.59 gal)'); is(app, 'mp_res', 'Strokes per Barrel', '9.2'); is(app, 'mp_res', 'Flow Rate (BPM)', '11.8'); pct(app, EL, { el_v: 220 }, 'el_res', f, 100); pct(app, EL, { el_pf: 0.8 }, 'el_res', f, 9); pct(app, EL, { mp_d: 6 }, 'mp_res', 'Flow Rate (GPM)', -8); put(app, { el_kw2: 75 }); val(app, 'el_hp', '100.6'); put(app, { el_hp: 50 }); val(app, 'el_kw2', '37.3');
}, { old: ['page', 'motor', 'kwhp', 'mudpump'], after: (app) => { folds(app); app.click('pgBody'); app.flush(30); } });      // as on fluid

const kind = (n) => (app) => { app.click(app.findAll('#pgBody .tab-btn').filter((b) => T(b) === n)[0]); app.flush(60); };
const units = { topics: ['units'], states: [['units', kind('Gas Flow Rate')], ['units', kind('Pressure')], ['units', kind('Temperature')]], fields: { units: /^uc_/ }, menus: [], old: ['page'], flows: { page(app, say) {
  kind('Gas Flow Rate')(app); app.select('uc_from', 'SCF/D'); put(app, { uc_val: 1000 }); say('Sm3/d28.316847'); say('Nm3/d26.791218'); kind('Pressure')(app); app.select('uc_from', 'bar'); put(app, { uc_val: 150 }); app.select('uc_to', 'psi'); val(app, 'uc_res', '2,175.566066'); app.click('uc_swap'); app.flush(60); val(app, 'uc_from', 'psi'); val(app, 'uc_val', '2175.566066'); app.input('uc_val', ''); app.change('uc_val'); app.flush(60); val(app, 'uc_val', '2175.566066'); kind('Temperature')(app); app.select('uc_from', 'F'); put(app, { uc_val: -500 }); say('K\u2014'); put(app, { uc_val: 1 });
} } };

const AS = { as_type: 'mA', as_val: 12, as_lo: 0, as_hi: 100 };
const analogsig = page('analogsig', AS, [{}, { as_val: 21 }, { as_val: 20.8 }, { as_val: 3.9 }, { as_type: 'PV', as_val: 50 }], /^as_/, (app, say) => {
  const B = 'as_res', p = 'Process Value'; put(app, AS); is(app, B, p, '50'); put(app, { as_val: 9.6, as_hi: 5000 }); is(app, B, p, '1,750'); is(app, B, 'Percentage', '35 %'); is(app, B, 'Voltage', '3.5 V'); put(app, { as_type: 'PV', as_val: 1750 }); is(app, B, 'Current (mA)', '9.6 mA'); put(app, AS); put(app, { as_val: 21 }); say('failure band'); put(app, { as_val: 3.6 }); say('failure band'); put(app, { as_val: 3.7 }); say('outside the NAMUR NE 43 measuring range'); put(app, { as_val: 3.8 }); say('outside the calibrated'); put(app, { as_type: 'PV', as_val: 110 }); say('outside the calibrated'); put(app, AS);
});

module.exports = { gascalc, fluid, gaspvt, scale, vessel, tank, pumpsz, arc, aircomp, gensz, cablesz, vdrop, elec, units, analogsig };
