// Help topics of the metering pages (lane M1 of 6.6), read by _help63-keys.js: states, fields and worked examples of aga3, orifice, oilgas, mcfshr, turbmeter, solgor, proving, sepqc.
'use strict';
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const base = (app, r, id) => { const t = app.win.WTS_help.load().guides[r].topics; return Object.assign({}, t[0].example.set, id ? t.filter((x) => x.id === id)[0].example.set : {}); };
const put = (app, o) => { Object.keys(o).forEach((id) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (String(e.value) === String(o[id])) return; if (/select/i.test(e.tagName)) app.select(e, String(o[id])); else { app.input(e, String(o[id])); app.change(e, String(o[id])); } }); app.flush(400); };
// the page with its example values and what this state changes; the first field is the one in use
const st = (r, id, o, tab, field) => (app) => { put(app, Object.assign(base(app, r, id), o)); if (tab) { app.click('wts_t_' + r + '_' + tab); app.flush(60); } if (field) { app.click(field); app.flush(30); } };
const box = (r) => (app) => { app.win.WTS_pageKit.get(r).open('prism'); app.flush(60); };
const folds = (app) => { app.findAll('#pgBody .wts-fold-b').forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') app.click(b); }); app.flush(60); };
const row = (app, box0, l) => { const x = app.findAll('#' + box0 + ' .rrow').filter((e) => T(e.querySelector('.rl')).indexOf(l) === 0)[0]; return x ? T(x.querySelector('.rv')) : 'no row ' + l; };
const is = (app, b, l, v) => { const g = row(app, b, l); if (g.indexOf(v) !== 0) throw new Error(l + ' is ' + g + ', the help says ' + v); };
const menu = ['Take from \u25be', 'Send to \u25be', 'More \u25be', 'Import \u25be', 'PRiSM rate history', 'Undo'];
const one = (r, re, x) => Object.assign({ topics: [r], fields: { [r]: re }, after: folds, menus: menu, old: ['page'] }, x);

const aga3 = one('aga3', /^a_/, {
  states: [['aga3', st('aga3', '', {})], ['aga3', st('aga3', '', { a_Ps: 5, a_dP: 200 })], ['aga3', st('aga3', '', { a_dP: 0.01, a_Ps: 1, a_oD: 0.5 })], ['aga3', st('aga3', '', { a_Z: 0.9 })], ['aga3', st('aga3', '', { a_oD: 3.3 })], ['aga3', st('aga3', '', { a_pD: 1.9, a_oD: 1 })], ['aga3', st('aga3', '', { a_SG: 0.95, a_Ps: 900, a_Tf: 40 })], ['aga3', st('aga3', '', { a_mu: 0.2 })], ['aga3', st('aga3', '', { a_Ps: 11500, a_Tf: 200 })], ['aga3', (app) => { st('aga3', '', {})(app); box('aga3')(app); }]],
  flows: { page(app, say) { st('aga3', '', {})(app); is(app, 'a_res', 'Gas Rate (MSCF/D)', '4,122.54'); is(app, 'a_res', 'Beta Ratio', '0.4968'); is(app, 'a_res', 'Discharge Coeff', '0.6031'); is(app, 'a_res', 'Expansion Factor', '0.99884'); is(app, 'a_res', 'Z-Factor', '0.9153'); put(app, { a_oD: 2.125 }); is(app, 'a_res', 'Gas Rate (MSCF/D)', '4,702.54'); put(app, { a_oD: 2, a_SG: 0.85 }); say('-1.34 % different'); put(app, { a_SG: 0.65 }); } } });
const OP = { op_q: 5000, op_lo: 20, op_hi: 80, op_P: 500, op_urv: 200, op_D: 4.026 }, os = (o) => st('orifice', '', Object.assign({}, OP, o));
const orifice = one('orifice', /^op_/, {
  states: [['orifice', os({})], ['orifice', os({ op_q: 50000 })], ['orifice', os({ op_lo: 49, op_hi: 51 })], ['orifice', os({ op_q: 20 })], ['orifice', os({ op_P: 50 })], ['orifice', os({ op_P: 20, op_urv: 400, op_q: 1500 })], ['orifice', os({ op_P: 10, op_urv: 400 })], ['orifice', os({ op_D: 1.5, op_q: 500 })]],
  flows: { page(app, say) { os({})(app); is(app, 'op_res', 'Orifice bore', '1.875"'); is(app, 'op_res', 'Beta ratio', '0.4657'); is(app, 'op_res', 'Differential at target', '97.2 inH2O \u2014 48.6 %'); is(app, 'op_res', 'Rate at 20 %', '3,213.6'); is(app, 'op_res', 'Rate at 80 %', '6,405.7'); put(app, { op_q: 8000 }); is(app, 'op_res', 'Orifice bore', '2.250"'); put(app, { op_q: 5000 }); } } });
const oilgas = one('oilgas', /^og_/, {
  states: [['oilgas', st('oilgas', '', {})], ['oilgas', st('oilgas', '', { og_sp: 5, og_dp: 200 })], ['oilgas', st('oilgas', '', { og_dp: 0 })], ['oilgas', st('oilgas', '', { og_gt: 700 })], ['oilgas', (app) => { st('oilgas', '', {})(app); box('oilgas')(app); }]],
  flows: { page(app, say) { st('oilgas', '', {})(app); is(app, 'og_res', 'Oil Rate', '97.7'); is(app, 'og_res', 'VCF', '0.9719'); is(app, 'og_res', 'Gas Rate', '3,792.554'); is(app, 'og_res', 'Discharge', '0.60315'); is(app, 'og_res', 'GOR', '38,809'); app.click('og_next'); app.flush(100); if (app.el('og_m0').value !== '1004.5' || app.el('og_m1').value !== '') throw new Error('Next reading: ' + app.el('og_m0').value + ' / ' + app.el('og_m1').value); say('as soon as the current meter reading is typed'); put(app, { og_m1: 1009.1 }); is(app, 'og_res', 'Oil Rate', '99.9'); } } });
const mcfshr = one('mcfshr', /^ms_/, {
  states: [['mcfshr', st('mcfshr', '', {})], ['mcfshr', st('mcfshr', '', { ms_api: 35, ms_tm: 120, ms_tt: 100 })]],
  flows: { page(app, say) { st('mcfshr', '', {})(app); is(app, 'ms_res', 'MCF', '1.052632'); is(app, 'ms_res', 'Shrinkage %', '15 %'); put(app, { ms_api: 35, ms_tm: 120, ms_tt: 100 }); is(app, 'ms_res', 'MCF', '1.063022'); } } });
const TM = { tm_pv: '', tm_mu: 5, tm_qmin: 500, tm_qmax: 8000 }, ts = (o) => st('turbmeter', '', Object.assign({}, TM, o));
const turbmeter = one('turbmeter', /^tm_/, {
  states: [['turbmeter', ts({})], ['turbmeter', ts({ tm_pv: 514.7 })], ['turbmeter', ts({ tm_mu: 1, tm_qmin: 2000 })], ['turbmeter', ts({ tm_qmax: 70000 })]],
  flows: { page(app, say) { st('turbmeter', '', {})(app); say('Selected Meter: 3"'); is(app, 'tm_res', 'Re @', '2,511 LOW'); is(app, 'tm_res', 'Minimum Back Pressure', '653.4 psig'); is(app, 'tm_res', 'Back Pressure Margin', '-153.4 psi'); put(app, { tm_pv: '' }); is(app, 'tm_res', 'Back Pressure Margin', '489.6 psi'); } } });
const solgor = one('solgor', /^sg_/, {
  states: [['solgor', st('solgor', '', {})], ['solgor', st('solgor', '', { sg_psep: 100, sg_tsep: 80 })]],
  flows: { page(app, say) { st('solgor', '', {})(app); is(app, 'sg_res', 'Rs (Standing)', '102.7'); is(app, 'sg_res', 'Rs (Vasquez', '104.8'); is(app, 'sg_res', 'Gas Gravity (V&B', '0.9018'); put(app, { sg_p: 1000 }); is(app, 'sg_res', 'Rs (Standing)', '226.2'); is(app, 'sg_res', 'Rs (Vasquez', '252.5'); put(app, { sg_p: 25, sg_t: 100 }); is(app, 'sg_res', 'Rs (Standing)', '9.1'); is(app, 'sg_res', 'Rs (Vasquez', '4.3'); put(app, { sg_p: 500, sg_t: 150 }); } } });

const pv = (id, o, field) => st('proving', id, Object.assign({ pv_tmf: '', pv_absw: 2, pv_amf: 1, pv_ap: '', pv_agas: '' }, o), id, field);
const LIQ = /^pv_(grp|api|th|pe|round)$/.source;
const proving = {
  topics: ['runs', 'ticket', 'chain', 'unc'],
  states: [['runs', pv('runs', {}, 'pv_iv1')], ['runs', pv('runs', { pv_iv5: '' }, 'pv_iv1')], ['runs', pv('runs', { pv_prev: 1.01 }, 'pv_iv1')], ['runs', pv('runs', { pv_iv3: '', pv_iv4: '', pv_iv5: '' }, 'pv_iv1')],
    ['runs', (app) => { app.click('pgk_proving_imp'); app.flush(30); app.click(app.findAll('#pgk_proving_imp + .wts-p .wts-row, .wts-p .wts-row').filter((x) => /Paste a table/.test(T(x)))[0]); app.flush(60); }, 'read'], ['ticket', (app) => { app.click(app.find('#pv_pastebox [data-gp=x]')); pv('ticket', {}, 'pv_to')(app); }], ['ticket', pv('ticket', { pv_iv3: '', pv_iv4: '', pv_iv5: '' }, 'pv_to')], ['ticket', pv('ticket', { pv_grp: 'gasoline' }, 'pv_to')], ['ticket', (app) => { pv('ticket', {}, 'pv_to')(app); folds(app); app.click('pv_round'); app.flush(100); }], ['ticket', (app) => { folds(app); if (!app.el('pv_round').checked) app.click('pv_round'); pv('ticket', {}, 'pv_to')(app); }],
    ['chain', pv('chain', { pv_ap: 500, pv_agas: 3792.6 }, 'pv_aint')], ['chain', pv('chain', { pv_amf: '', pv_iv3: '', pv_iv4: '', pv_iv5: '' }, 'pv_aint')], ['unc', pv('unc', {}, 'pv_u_iv')], ['unc', pv('unc', { pv_absw: 0 }, 'pv_u_iv')]],
  fields: { runs: new RegExp('^pv_(iv|tp|pp|tm|pm)\\d+$|^pv_(prev|bpv|steel|pid|wall|mft)$|' + LIQ), ticket: new RegExp('^pv_(to|tc|ttm|tpm|tsw|tmf)$|' + LIQ), chain: /^pv_a/, unc: /^pv_u_/ },
  menus: menu, after: folds, old: [],
  flows: {
    runs(app, say) { pv('runs', {})(app); is(app, 'pv_res', 'Meter factor (average data', '1.0012'); say('Repeatability 0.0400 % over 5 runs is within the 0.05 % limit'); say('changed 0.070 %'); put(app, { pv_iv5: '' }); say('over 4 runs exceeds the 0.03 % limit'); put(app, { pv_iv5: 49.96, pv_iv4: 50.02 }); say('Repeatability 0.1401 % over 5 runs exceeds'); put(app, { pv_iv4: 49.97 }); },
    ticket(app, say) { pv('ticket', {})(app); say('CCF = CTL × CPL × MF0.9935'); is(app, 'pv_res', 'Gross standard volume', '6,209.77'); is(app, 'pv_res', 'Net standard volume', '6,188.04'); put(app, { pv_ttm: 88 }); is(app, 'pv_res', 'Net standard volume', '6,160.01'); put(app, { pv_ttm: 78, pv_tpm: 500 }); is(app, 'pv_res', 'Net standard volume', '6,200.49'); put(app, { pv_tpm: 100 }); },
    chain(app, say) { pv('chain', {})(app); is(app, 'pv_res', 'Net oil rate', '97.72'); put(app, { pv_ap: 500 }); say('98.01 BPD'); put(app, { pv_ap: '', pv_amf: '' }); is(app, 'pv_res', 'Net oil rate', '97.84'); put(app, { pv_amf: 1 }); },
    unc(app, say) { pv('unc', {})(app); is(app, 'pv_unc', 'Net oil rate', '97.72 BPD ± 0.54 BPD'); is(app, 'pv_unc', 'Expanded', '0.552 %'); say('82.0'); say('13.7'); put(app, { pv_u_bsw: 50 }); is(app, 'pv_unc', 'Expanded', '1.142 %'); put(app, { pv_u_bsw: 10, pv_u_iv: 1 }); is(app, 'pv_unc', 'Expanded', '1.138 %'); put(app, { pv_u_iv: 0.1 }); }
  }
};

const MP = { sq_mpo: '', sq_mpg: '', sq_mpw: '', sq_sqw: '', sq_mpprev: '', sq_mpdays: '', sq_uoil: 1, sq_ugas: 0.66, sq_bpm: 14.696 };
const sq = (id, o, field) => st('sepqc', id, Object.assign({}, id === 'mpfm' ? { sq_mpprev: '', sq_mpdays: '', sq_bpm: 14.696 } : MP, o), id, field);
const b1 = (o) => ['bottles', sq('bottles', o, 'sq_bid1')], none = {}; [1, 2, 3, 4].forEach((k) => ['bpo', 'bps', 'bsg'].forEach((x) => { none['sq_' + x + k] = ''; }));
const sepqc = {
  topics: ['rates', 'bottles', 'unc', 'mpfm'],
  states: [['rates', sq('rates', {}, 'sq_psep')], ['rates', sq('rates', { sq_sgf: 0.75, sq_shrm: 'user' }, 'sq_psep')], ['rates', sq('rates', { sq_mtype: 'mass' }, 'sq_psep')],
    ['rates', sq('rates', { sq_bpo4: 200 }, 'sq_psep')], b1({}), b1({ sq_bpo4: 200 }), b1({ sq_bpo1: 400, sq_bto1: 120, sq_bps2: 450, sq_bpo2: 560, sq_bsg3: 0.8, sq_bps3: 470 }), b1({ sq_bps1: '', sq_bsg4: '', sq_bps2: 560 }), b1(Object.assign({ sq_sgl: 0.75 }, none)), b1({ sq_sgf: 0.75, sq_bpo1: 540 }), b1({ sq_sgf: 0.75 }),
    ['unc', sq('unc', {}, 'sq_ugas')], ['mpfm', sq('mpfm', { sq_mpprev: -1, sq_mpdays: 30 }, 'sq_mpo')], ['mpfm', sq('mpfm', { sq_mpo: 1800, sq_bpm: 14.73 }, 'sq_mpo')], ['mpfm', sq('mpfm', { sq_mpu: 0, sq_uoil: 0 }, 'sq_mpo')]],
  fields: { rates: /^sq_(psep|tsep|qg|qo|basis|api|mtype|sgf|sgl|shrm|shr|co2|h2s|n2|zf|zl)$/, bottles: /^sq_(b(id|k|po|to|ps|sg)\d|tol[os]|told)$/, unc: /^sq_(ugas|uoil|ua_\w+)$/, mpfm: /^sq_(mp\w+|sqw|uw|bt[ml]|bp[ml])$/ },
  menus: menu, after: folds, old: [],
  flows: {
    rates(app, say) { sq('rates', {})(app); is(app, 'sq_res', 'Corrected gas rate', '4,845.6'); say('-3.09 %'); is(app, 'sq_res', 'Shrinkage factor S', '0.9350'); is(app, 'sq_res', 'Corrected GOR', '2,591.3'); is(app, 'sq_res', 'Recombination GOR', '2,422.8'); put(app, { sq_mtype: 'mass' }); say('-6.67 %'); put(app, { sq_mtype: 'dp', sq_basis: 'st' }); is(app, 'sq_res', 'Recombination GOR', '2,265.3'); put(app, { sq_basis: 'sep' }); },
    bottles(app, say) { sq('bottles', {})(app); say('472.4'); say('agree within 1.36 %'); say('agree within 0.53 %'); say('4 of 4 good'); put(app, { sq_bpo1: 400 }); say('Bottle 1: opening pressure is 19.4 % below'); put(app, { sq_bpo1: 495 }); },
    unc(app, say) { sq('unc', {})(app); is(app, 'sq_unc', 'Stock-tank GOR', '2,591 scf/bbl ± 31 scf/bbl (1.20 %)'); put(app, { sq_ugas: 2 }); say('(2.24 %)'); app.hook.nav('aga3'); app.flush(400); put(app, { a_Ps: 501 }); put(app, { a_Ps: 500 }); app.hook.nav('sepqc'); app.flush(400); app.win.sepqcGasFromAga3(); app.flush(100); say('0.660 %'); },
    mpfm(app, say) { sq('mpfm', {})(app); ['-2.50', '3.33', '3.19', 'Oil: |En| = 0.50', 'Water: |En| = 0.60', 'Gas: |En| = 0.61'].forEach((t) => say(t)); put(app, { sq_mpo: 1800 }); say('|En| = 2.17 > 1'); put(app, { sq_mpo: 1950 }); }
  }
};
module.exports = { aga3, orifice, oilgas, mcfshr, turbmeter, solgor, proving, sepqc };
