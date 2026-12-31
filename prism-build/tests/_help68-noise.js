// Help topics of Noise and Pipe Vibration (group C of 6.8), read by _help63-keys.js: states, fields and worked examples.
'use strict';
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const example = (app, id) => app.win.WTS_help.load().guides.noise.topics.filter((x) => x.id === id)[0].example.set;
const put = (app, o) => { Object.keys(o).forEach((id) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (/select/i.test(e.tagName)) { if (e.value !== String(o[id])) app.select(e, String(o[id])); return; } if (e.value === String(o[id]) && app.win.WTS_units.getSystem() !== 'metric') return; if (o[id] === '' || app.win.WTS_units.applyCanonical(e, +o[id]) === null) e.value = String(o[id]); app.fire(e, 'input'); app.fire(e, 'change'); }); app.flush(100); const F = app.win.WTS_pageKit.get('noise'); if (F) F.after(); };
const PANE = { sources: 'src', people: 'people', walls: 'walls', shaking: 'shake', liquid: 'liq' };
const CLEAR = {}; for (let n = 2; n <= 6; n++) CLEAR['ns_s' + n + '_kind'] = 'off'; for (let k = 1; k <= 8; k++) ['name', 'od', 'wt', 'rv2', 'rho', 'mu', 'span', 'f'].forEach((x) => { CLEAR['ns_l' + k + '_' + x] = ''; }); for (let k = 1; k <= 3; k++) ['name', 'p1', 'p2', 't', 'cv', 'pv', 'pc'].forEach((x) => { CLEAR['ns_v' + k + '_' + x] = ''; });
const at = (id, o, field, src) => (app) => { put(app, Object.assign({}, CLEAR, example(app, 'people'), { ns_p1_d2: '', ns_p2_d2: '', ns_p3_d2: '', ns_hd_on: 'no' })); put(app, Object.assign({}, example(app, id), o)); app.click('wts_t_noise_' + PANE[id]); app.flush(100); app.click('wts_t_noise_src_' + (src || 1)); app.findAll('#pgBody .wts-fold-b').forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') app.click(b); }); app.flush(60); app.win.WTS_a11y.apply(app.el('pgBody')); if (field) { app.click(field); app.flush(30); } };
const s1 = (o, f) => at('sources', o, f || 'ns_s1_kind'), pp = (o) => at('people', o, 'ns_p1_name'), sh = (o) => at('shaking', o, 'ns_l1_od'), lq = (o) => at('liquid', o, 'ns_v1_p1'), wl = (o) => at('walls', o, 'ns_hd_on');
const vent = { ns_s2_kind: 'vent', ns_s2_q: 10, ns_s2_sg: 0.7, ns_s2_p1: 1584, ns_s2_t1: 95 };
const noise = {
  topics: ['sources', 'people', 'walls', 'shaking', 'liquid'], said: '#ns_res td',
  states: [['sources', s1({})], ['sources', s1({ ns_s1_kind: 'choke', ns_s1_bean: 120, ns_s1_liq: 500 }, 'ns_s1_bean')], ['sources', s1({ ns_s1_id: 2, ns_s1_wt: 0.08, ns_s1_q: 12 })], ['sources', s1({ ns_s1_id: 3, ns_s1_q: 14 })], ['sources', s1({ ns_s1_t1: -45, ns_s1_p1: 5000 })], ['sources', s1({ ns_s1_kind: 'flare', ns_s1_pwl: 158.7 }, 'ns_s1_pwl')], ['sources', s1({ ns_s1_kind: 'level', ns_s1_lv: 95, ns_s1_lr: 3.28 }, 'ns_s1_lv')], ['sources', s1(vent)], ['sources', s1(Object.assign({}, vent, { ns_s2_p1: 3 }))],
    ['people', pp({})], ['people', pp({ ns_p2_h: 6, ns_rule: '90/5' })], ['people', pp({ ns_rule: 'eu', ns_p2_h: 8, ns_p1_h: 8 })], ['people', pp({ ns_rule: 'eu', ns_p3_h: 8, ns_p1_h: '', ns_p2_h: '' })], ['people', pp({ ns_rule: 'eu', ns_p1_d1: 200, ns_p1_h: 8 })], ['people', pp(Object.assign({}, vent, { ns_p1_d2: 20, ns_p2_d2: 300, ns_p1_d1: '', ns_p3_d1: '' }))], ['people', pp({ ns_s1_liq: 100, ns_p2_h: 0.5 })],
    ['people', pp({ ns_s2_kind: 'flare', ns_s2_pwl: 165, ns_p1_d2: 60, ns_p2_d2: 200 })], ['people', pp({ ns_p1_h: 0.5, ns_p2_h: 0.25, ns_p3_h: 1 })], ['people', pp({ ns_p2_h: 9 })],
    ['walls', wl({ ns_hd_on: 'yes' })], ['walls', wl({ ns_s2_p1: 5000, ns_s2_q: 120, ns_s2_wt: 0.1 })], ['walls', wl({ ns_s2_q: 72 })],
    ['shaking', sh({})], ['shaking', sh({ ns_l1_span: 13 })], ['shaking', sh({ ns_l1_span: 20 })], ['shaking', sh({ ns_l1_span: 100 })], ['shaking', sh({ ns_l1_span: 20, ns_l1_rv2: 9000 })], ['shaking', sh({ ns_l1_rho: 40, ns_l1_mu: 0.011 })], ['shaking', sh({ ns_l1_span: '' })], ['shaking', sh({ ns_l1_span: 13, ns_l1_rv2: 14000 })], ['shaking', sh({ ns_l1_span: 13, ns_l1_rv2: 4000 })], ['shaking', sh({ ns_marks: 'g1,s1' })],
    ['liquid', lq({})], ['liquid', lq({ ns_v1_liquid: 'water', ns_v1_p2: 450 })], ['liquid', lq({ ns_v1_liquid: 'water', ns_v1_p2: 300 })], ['liquid', lq({ ns_v1_liquid: 'water', ns_v1_t: 330 })], ['liquid', lq({ ns_v1_liquid: 'oil' })], ['liquid', lq({ ns_v1_liquid: 'oil', ns_v1_pv: 30 })]],
  fields: { sources: /^ns_s\d_(?!hl$)/, people: /^ns_(p\d_|bg$|rule$|margin$)/, walls: /^ns_(hd_|s\d_hl$)/, shaking: /^ns_l\d_/, liquid: /^ns_v\d_/ },
  menus: ['Take from \u25be', 'More \u25be', 'The walls are right'], old: ['noise', 'aiv', 'fiv'],
  flows: {
    sources(app, say) { s1({})(app); say('99.1'); say('84.3'); say('7.5 kHz'); put(app, { ns_s1_p2: 430 }); say('77.2'); put(app, { ns_s1_p2: 90 }); },
    people(app, say) { pp({})(app); say('Longest stay57 min'); say('89.2'); say('78.8'); put(app, { ns_margin: 0 }); say('Longest stay3.0 h'); put(app, { ns_margin: 5 }); },
    walls(app, say) { wl({})(app); say('162.8 dB'); say('168.8 dB'); say('170.2 dB'); say('145.7 dB'); say('check branches'); },
    shaking(app, say) { sh({})(app); say('10.9 Hz'); say('medium stiff'); say('1.26'); say('will shake'); say('13.2 ft'); put(app, { ns_l1_span: 13.2 }); say('0.65'); },
    liquid(app, say) { lq({})(app); say('0.879'); say('0.36'); say('415 psi'); say('full cavitation'); }
  }
};
module.exports = { noise };
void T;
