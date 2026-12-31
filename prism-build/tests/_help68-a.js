// Help topics of Leak Rate and Well Depths (release 6.8, group A), read by _help63-keys.js: states, fields and worked examples.
'use strict';
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const set = (app, r, id) => { const t = app.win.WTS_help.load().guides[r].topics; return Object.assign({}, t.filter((x) => x.id === id)[0].example.set); };
const put = (app, o) => { Object.keys(o).forEach((id) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (String(e.value) === String(o[id])) return; if (/select/i.test(e.tagName)) app.select(e, String(o[id])); else { app.input(e, String(o[id])); app.change(e, String(o[id])); } }); app.flush(400); };
const none = (app, re) => { const o = {}; app.findAll('#pgBody input').forEach((e) => { if (re.test(e.id) && e.value !== '') o[e.id] = ''; }); put(app, o); };
const folds = (app) => { app.findAll('#pgBody .wts-fold-b').forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') app.click(b); }); app.flush(60); };
const row = (app, box, l) => { const x = app.findAll('#' + box + ' .rrow').filter((e) => T(e.querySelector('.rl')).indexOf(l) === 0)[0]; return x ? T(x.querySelector('.rv')) : 'no row ' + l; };
const is = (app, b, l, v) => { const g = row(app, b, l); if (g.indexOf(v) !== 0) throw new Error(l + ' is ' + g + ', the help says ' + v); };
const st = (r, ex, tab, o, field) => (app) => { if (r === 'leakrate') none(app, /^lr_(t|p|f|vg|vl|s_od|s_id|s_top|s_bot)_\d+$|^lr_(H|cap|capmd|dVp|dpp|dp0|pl_p|pl_T|det|from|to|b[a-z])$/); else none(app, /^wdp_(md|inc|azi|tvd|q)_\d+$|^wdp_(elev|digit)$/); put(app, Object.assign(set(app, r, ex), o || {})); app.click('wts_t_' + r + '_' + tab); app.flush(60); if (field && app.el(field)) { app.click(field); app.flush(30); } };
const L = (ex, tab, o, field) => [tab, st('leakrate', ex, tab, o, field)], menus = ['Take from ▾', 'Send to ▾', 'More ▾', 'Import ▾', 'Undo'];
const GAS = { lr_t_1: 0, lr_vg_1: 0, lr_t_2: 2, lr_vg_2: 9.8, lr_t_3: 4, lr_vg_3: 20.4, lr_t_4: 6, lr_vg_4: 30.1 }, clear = {}; for (let k = 1; k <= 7; k++) { clear['lr_p_' + k] = ''; clear['lr_t_' + k] = ''; }
const leakrate = {
  topics: ['test', 'volume', 'plan'], menus, after: folds, old: [],
  states: [L('test', 'test', {}, 'lr_psrc'), L('test', 'test', { lr_psrc: 560 }), L('test', 'test', { lr_dT: '' }), L('test', 'test', { lr_lim: 'zero', lr_det: 1, lr_lim_u: 'scf/min' }), L('test', 'test', { lr_lim: 'zero', lr_det: '' }), L('test', 'test', { lr_lim: 'own', lr_lim_v: 6, lr_lim_u: 'scf/min', lr_lim_src: 'Procedure 12' }), L('test', 'test', { lr_lim: 'own', lr_lim_v: 6.5, lr_lim_u: 'scf/min', lr_lim_src: 'Procedure 12' }), L('test', 'test', { lr_H: '' }), L('test', 'test', { lr_psrc: 300 }),
    L('test', 'test', { lr_f_1: 80, lr_f_7: 81 }), L('test', 'test', { lr_dir: 'out', lr_psrc: 100 }), L('test', 'test', { lr_fill: 'cap', lr_cap: 20 }), L('test', 'test', Object.assign({}, clear, GAS, { lr_mode: 'flow' })), L('test', 'test', Object.assign({}, clear, { lr_mode: 'flow', lr_leak: 'liquid', lr_t_1: 0, lr_vl_1: 0, lr_t_2: 10, lr_vl_2: 0.5 })), L('test', 'test', Object.assign({}, clear, { lr_mode: 'bubble', lr_bn: 30, lr_bt: 1, lr_bh: 0.25 })), L('volume', 'test', {}), L('volume', 'test', { lr_dVp: '', lr_dpp: '', lr_dp0: '' }),
    L('volume', 'volume', {}), L('test', 'volume', { lr_fill: 'cap', lr_cap: 20 }), L('test', 'volume', { lr_vm: 'typed', lr_V: 75 }), L('volume', 'volume', { lr_liq: 'other', lr_c: 5e-6, lr_al: 4e-4, lr_s_k_1: 'ann', lr_s_id_1: 6.184, lr_s_od_1: 3.5 }),
    L('plan', 'plan', {}, 'lr_pl_p'), L('plan', 'plan', { lr_vm: 'typed', lr_V: 0.28, lr_dT: '' }), L('plan', 'plan', { lr_step: 100, lr_psrc: 900, lr_dT: 20 }), L('plan', 'plan', { lr_psrc: 400 })],
  fields: { test: /^lr_(what|name|mode|dir|fill|leak|psrc|T|dT|step|pm|tm|mstepl?|um|b[a-z]|lim|lim_\w+|det|sg|co2|h2s|n2|uV|ucap|fp1|fp2|from|to|(t|p|f|vg|vl)_\d+)$/, volume: /^lr_(vm|V|Vx|H|cap|capmd|liq|c|al|dVp|dpp|dp0|s_\w+)$/, plan: /^lr_pl_/ },
  flows: {
    test(app, say) { L('test', 'test', {})[1](app); is(app, 'lr_res', 'Leak rate', '6.39 ± 0.41 scf/min'); is(app, 'lr_res', 'At most, 95 %', '6.81 scf/min'); is(app, 'lr_res', 'Temperature that alone does it', '107.5 °F'); say('✓ Below the limit you chose'); put(app, { lr_psrc: 560 }); say('no pass yet'); },
    volume(app, say) { L('volume', 'volume', {})[1](app); say('292.5 ft³'); is(app, 'lr_res', 'Leak rate', '94.'); say('3.4 times softer'); say('about 0.9 % of the volume'); put(app, { lr_dVp: '', lr_dpp: '', lr_dp0: '' }); is(app, 'lr_res', 'Leak rate', '27.7'); },
    plan(app, say) { L('plan', 'plan', {})[1](app); is(app, 'lr_res', 'Change at the limit', '2.53 psi a minute'); is(app, 'lr_res', 'Shortest useful time', '2.4 min'); is(app, 'lr_res', 'Pressure after 30 min at the limit', '575 psig'); }
  }
};
const W = (ex, tab, o, field) => [tab, st('welldepth', ex, tab, o, field)], tvd = { wdp_mode: 'tvd' }; [[0, 0], [1000, 1000], [1500, 1497.5], [2000, 1979.8], [2500, 2432.4]].forEach((r, k) => { tvd['wdp_md_' + (k + 1)] = r[0]; tvd['wdp_tvd_' + (k + 1)] = r[1]; });
const welldepth = {
  topics: ['depths', 'lookup'], menus, after: folds, old: [],
  states: [W('depths', 'depths', {}, 'wdp_elev'), W('depths', 'depths', { wdp_md_1: 200, wdp_inc_1: 8 }), W('depths', 'depths', { wdp_azi_3: '' }), W('depths', 'depths', { wdp_inc_2: 60, wdp_md_2: 100 }), W('depths', 'depths', tvd), W('depths', 'depths', Object.assign({}, tvd, { wdp_tvd_2: 1000.1 })), W('depths', 'depths', Object.assign({}, tvd, { wdp_tvd_3: 1300 })), W('lookup', 'lookup', {}, 'wdp_dir'), W('depths', 'lookup', { wdp_q_1: 8350 })],
  fields: { depths: /^wdp_(mode|elev|digit|(md|inc|azi|tvd)_\d+)$/, lookup: /^wdp_(dir|q_\d+)$/ },
  flows: {
    depths(app) { W('depths', 'depths', {})[1](app); is(app, 'wdp_out_res', 'Deepest point', '7,909.86 ft TVD'); is(app, 'wdp_out_res', 'Last station', '10,000.0 ft MD, 7,883.69 ft TVD'); },
    lookup(app, say) { W('lookup', 'lookup', {})[1](app); say('8,724.34'); say('9,536.60'); say('this TVD is passed twice'); }
  }
};
module.exports = { leakrate, welldepth };
