// Help topics of the separator, flare and relief pages (lane P1 of 6.6), read by _help63-keys.js: states, fields and worked examples of sephand, seprate, sep, heater, flare, prv,
// flamearr, dispersion, flareghg. A state starts from the values of the example of its topic (in the units the page stores) and types only what it changes.
'use strict';
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const topic = (app, r, id) => { const t = app.win.WTS_help.load().guides[r].topics; return (t.filter((x) => x.id === id)[0] || t[0]).example.set; };
const canon = (app, e) => { let v; app.win.WTS_units.runCanonical(() => { v = e.type === 'checkbox' ? e.checked : e.value; }); return v; };
// what the page does after a calculation in a browser (MutationObserver) is called here
const PAGES = ['sephand', 'seprate', 'sep', 'heater', 'flare', 'flamearr', 'dispersion', 'flareghg'];
const dress = (app) => PAGES.forEach((r) => { const F = app.win.WTS_pageKit.get(r); if (F && app.el('pgBody').contains(F.root)) F.after(); });
const put = (app, o) => { Object.keys(o).forEach((id) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (e.type === 'checkbox') { if (e.checked !== !!o[id]) app.click(e); return; } const c = canon(app, e); if (String(c) === String(o[id]) || (o[id] !== '' && c !== '' && +c === +o[id])) return;
  if (/select/i.test(e.tagName)) { app.select(e, String(o[id])); return; } if (o[id] === '' || app.win.WTS_units.applyCanonical(e, +o[id]) === null) e.value = String(o[id]); app.fire(e, 'input'); app.fire(e, 'change'); }); app.flush(300); dress(app); };
const tab = (app, r, t) => { app.click('wts_t_' + r + '_' + t); app.flush(100); app.win.WTS_a11y.apply(app.el('pgBody')); };
const st = (r, id, o, t, field) => (app) => { if (r === 'prv') tab(app, r, t); put(app, Object.assign({}, topic(app, r, id), o)); if (t && r !== 'prv') tab(app, r, t); dress(app); if (field) { app.click(field); app.flush(30); } };
const folds = (app) => { dress(app); app.findAll('#pgBody .wts-fold-b').forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') app.click(b); }); app.flush(60); };
const row = (app, box, l) => { const x = app.findAll('#' + box + ' .rrow').filter((e) => T(e.querySelector('.rl')).indexOf(l) === 0)[0]; return x ? T(x.querySelector('.rv')) : 'no row ' + l; };
const is = (app, box, l, v) => { const g = row(app, box, l); if (g.indexOf(v) !== 0) throw new Error(l + ' is ' + g + ', the help says ' + v); };
const tiles = (app) => app.findAll('.wts-a').map(T).join(' | ');
const tile = (app, v) => { const t = tiles(app); if (t.indexOf(v) < 0) throw new Error('the tiles say ' + t + ', the help says ' + v); };
const menus = ['Take from \u25be', 'Send to \u25be', 'More \u25be'];
const one = (r, re, x) => Object.assign({ topics: [r], fields: { [r]: re }, after: folds, menus, old: ['page'] }, x);

const sh = (id, o, t, f) => st('sephand', id, o, t || id, f);
const sephand = {
  topics: ['vessel', 'outlets', 'sens', 'strip'], after: folds, menus, old: ['sephand', 'strip'],
  states: [['vessel', sh('vessel', {}, '', 'sh_id')], ['vessel', sh('vessel', { sh_qg: 60 }, '', 'sh_id')], ['vessel', sh('vessel', { sh_service: '4', sh_hhll: 50, sh_bsw: 60, sh_foam: 'med' }, '', 'sh_id')], ['vessel', sh('vessel', { sh_service: '2', sh_zmode: 'manual' }, '', 'sh_id')], ['vessel', sh('vessel', { sh_len: 17, sh_gpcv: 5, sh_gline: 5 }, '', 'sh_id')],
    ['outlets', sh('outlets', { sh_gpcv: 2, sh_gline: 3 }, '', 'sh_gpcv')], ['outlets', sh('outlets', { sh_vlimg: 60, sh_gpcv: 4, sh_gline: 3 }, '', 'sh_gpcv')], ['sens', sh('sens', {})], ['strip', sh('strip', {}, 'vessel', 'sh_qg')]],
  fields: { vessel: /^sh_(service|orient|id|len|internals|mist|nll|hhll|oilfrac|qbasis|gsg|api|foam|emul|zmode|zman)$/, outlets: /^sh_([gow](qty|pcv|lcv|line|dan|turb)|dplcv|travel|vlim[gltd])$/, sens: /^$/, strip: /^sh_(qg|qo|bsw|p|pd|t)$/ },
  flows: {
    vessel(app, say) { sh('vessel', {})(app); tile(app, 'VerdictFAIL, 3'); tile(app, '2.22 / 3 min'); tile(app, '5.94 / 5 min'); tile(app, '0.34 / 2.3 ft/s'); put(app, { sh_len: 17 }); tile(app, '3.03 / 3 min'); tile(app, 'FAIL, 2'); tile(app, '2 of 9 too fast'); put(app, { sh_len: 12.5, sh_nll: 60 }); tile(app, '2.79 / 3 min'); put(app, { sh_nll: 50, sh_foam: 'med' }); tile(app, '1.96 / 5 min'); put(app, { sh_foam: 'low', sh_id: 48 }); tile(app, '2.91 / 3 min'); put(app, { sh_id: 42, sh_orient: 'V' }); tile(app, '/ 1.4 ft/s'); put(app, { sh_orient: 'H', sh_qbasis: 'blpd' }); tile(app, '2.78 / 3 min'); put(app, { sh_qbasis: 'bopd' }); say('Extend seam-to-seam from 12.5 ft'); },
    outlets(app, say) { sh('outlets', {})(app); say('5"57.9'); tile(app, '9 within limits'); put(app, { sh_gpcv: 2, sh_gline: 3 }); say('361.6'); say('4.7"'); say('65.6'); put(app, { sh_gqty: '2', sh_gpcv: 4, sh_gline: 4 }); say('45.2'); put(app, { sh_gqty: '1', sh_gpcv: 2, sh_gline: 3, sh_pd: 200 }); say('189.8'); put(app, { sh_pd: 100, sh_dplcv: 50 }); say('22.8'); put(app, { sh_dplcv: 25 }); say('32.3'); put(app, { sh_qo: 4000 }); tile(app, '4 of 9 too fast'); put(app, { sh_qo: 3000 }); },
    sens(app, say) { sh('sens', {})(app); say('3.03 \u2713'); say('2.52 \u2717'); put(app, { sh_len: 20.5 }); if (/2\.\d\d \u2717/.test(T(app.el('sh_sens_s')))) throw new Error('20.5 ft does not pass'); say('3.05 \u2713'); put(app, { sh_len: 12.5 }); },
    strip(app, say) { sh('strip', {}, 'vessel')(app); tile(app, '2.38 / 2.3 ft/s'); say('42.7"'); put(app, { sh_qg: 30 }); tile(app, '2.04 / 2.3 ft/s'); tile(app, '3 of 9 too fast'); put(app, { sh_qg: 5, sh_bsw: 40 }); tile(app, '2.22 / 5 min'); put(app, { sh_bsw: 20, sh_p: 250 }); tile(app, '0.69 / 3.3 ft/s'); put(app, { sh_p: 500 }); }
  }
};
const sr = (o) => st('seprate', '', o, '', 'sr_id'), SR0 = { sr_len: 10 };
const seprate = one('seprate', /^sr_/, {
  states: [['seprate', sr(SR0)], ['seprate', sr({})], ['seprate', sr({ sr_qg: 20, sr_len: 30 })], ['seprate', sr({ sr_qo: 0, sr_t: -60 })]],
  flows: { page(app, say) { const v = (l, x) => is(app, 'sr_res', l, x); sr({})(app); v('Retention Time', '3.11 min'); say('Separator Rating \u2014 PASS'); put(app, SR0); v('Retention Time', '2.07 min'); v('Actual Gas', '0.46 ft/s'); v('Allowable Gas', '1.51 ft/s'); say('Separator Rating \u2014 FAIL'); put(app, { sr_id: 42 }); v('Retention Time', '2.82'); put(app, { sr_id: 36, sr_mist: 'yes' }); v('Allowable Gas', '2.26'); put(app, { sr_mist: 'no', sr_p: 100 }); v('Actual Gas', '2.22');
    put(app, { sr_p: 500, sr_qg: 15 }); v('Actual Gas', '1.38 ft/s \u2014 OK'); put(app, { sr_qg: 17 }); v('Actual Gas', '1.56 ft/s \u2014 EXCEEDS'); put(app, { sr_qg: 5, sr_bsw: 30 }); v('Retention Time', '1.52'); put(app, { sr_bsw: 5, sr_qo: 2000 }); v('Retention Time', '3.11'); put(app, { sr_qo: 3000 }); } } });
const sep = one('sep', /^sp_/, {
  states: [['sep', st('sep', '', {}, '', 'sp_cap')], ['sep', st('sep', '', { sp_basis: 'hh', sp_lvl: 25 }, '', 'sp_cap')]],
  flows: { page(app, say) { st('sep', '', {})(app); say('8.7 bbls'); say('1.9 minutes'); say('LOW \u2014 May be insufficient'); put(app, { sp_q: 3300 }); say('3.8 minutes'); say('ADEQUATE'); put(app, { sp_q: 6600, sp_lvl: 25 }); say('0.95 minutes'); put(app, { sp_basis: 'hh' }); say('0.74 minutes'); say('19.6 %'); put(app, { sp_lvl: 50, sp_basis: 'vol' }); } } });
const ih = (o) => st('heater', '', o, '', 'ih_q'), IH0 = { ih_to: 65, ih_qg: 0, ih_pdn: '' };
const heater = one('heater', /^ih_/, {
  states: [['heater', ih(IH0)], ['heater', ih({})], ['heater', ih({ ih_to: 65, ih_burn: '2' })], ['heater', ih({ ih_qg: 0 })]],
  flows: { page(app, say) { const v = (l, x) => is(app, 'ih_res', l, x); ih({})(app); v('Fired Duty', '1.121 MMBtu/hr'); say('raise it to 94 \u00b0F'); put(app, IH0); v('Fired Duty', '4.376 MMBtu/hr'); v('Diesel', '31.71 gal/hr'); v('Category', 'Large'); put(app, { ih_wc: 60 }); v('Fired Duty', '5.661'); put(app, { ih_wc: 30, ih_to: 50 }); v('Fired Duty', '2.917'); put(app, { ih_to: 65, ih_qg: 5 }); v('Fired Duty', '5.031'); put(app, { ih_qg: 0, ih_eff: 70 }); v('Fired Duty', '5.001'); put(app, { ih_eff: 80 }); } } });

const fl = (id, o, t, f) => st('flare', id, o, t || id, f);
const site = (app) => { app.click('fl_site'); app.flush(50); app.el('fl_bgfields').style.display = ''; app.click('fl_bgW'); app.flush(30); };      // the fields stand there once a picture is chosen; the harness loads none
const own = (app) => { app.win.addFlareThreshold(); app.flush(300); dress(app); };
const oil = (o, f) => fl('oil', o, 'rad', f);      // the oil burner uses the first tab
const flare = {
  topics: ['rad', 'oil', 'noise', 'drawing'], after: folds, menus, old: ['flare'],
  states: [['oil', oil({}, 'fb_q')], ['oil', (app) => { oil({ fb_ws: 50, fb_F: 0.3, fb_boom: 60 })(app); own(app); app.click('fb_q'); }], ['oil', (app) => { app.win.removeFlareThreshold(0); app.flush(300); oil({ fb_q: 200, fb_g: 10 }, 'fb_q')(app); }], ['rad', fl('rad', {}, '', 'fl_flow')], ['rad', (app) => { fl('rad', {})(app); own(app); app.click('fl_flow'); }], ['rad', (app) => { app.win.removeFlareThreshold(0); app.flush(300); fl('rad', {}, '', 'fl_flow')(app); }], ['rad', fl('rad', { fl_D: 0.05 }, '', 'fl_flow')], ['noise', fl('noise', { fl_D: 0.05 }, '', 'fl_eta')], ['noise', fl('noise', {}, '', 'fl_eta')], ['drawing', (app) => { fl('drawing', {}, 'rad')(app); site(app); }], ['drawing', (app) => { fl('drawing', {}, 'noise')(app); app.click('fl_canvas2'); app.flush(30); }]],
  fields: { oil: /^(fb_|fl_(fuel|tau|W|Wd|Ta|cl|clbl)$)/, rad: /^fl_(fuel|flow|nhv|mw|eff|H|D|V|W|Wd|Ta|F|tau|cl|clbl)$/, noise: /^fl_(flow|mw|D|eta|ambN)$/, drawing: /^fl_bg/ },
  flows: {
    oil(app, say) { oil({})(app); tile(app, 'release1,140 MMBtu/hr'); tile(app, 'rail127 ft'); tile(app, 'along4,754 Btu'); tile(app, 'at most371 ft'); put(app, { fb_q: 2500 }); tile(app, 'along2,686 Btu'); tile(app, 'at most263 ft'); put(app, { fb_q: 5000, fb_F: 0.3 }); tile(app, 'at most305 ft'); put(app, { fb_F: 0.5, fb_boom: 39.93 }); tile(app, 'along2,33'); put(app, { fb_boom: 26 }); },
    rad(app, say) { fl('rad', {})(app); tile(app, '1,021 MMBtu/hr'); tile(app, '120 ft, 7\u00b0'); tile(app, 'at gradeup to 236 ft'); say('157 ft'); put(app, { fl_H: 30 }); tile(app, 'at gradeup to 211 ft'); put(app, { fl_flow: 10, fl_F: 0.3 }); say('140 ft'); put(app, { fl_F: 0.2 }); say('114 ft'); say('not reached'); },
    noise(app, say) { fl('noise', {})(app); tile(app, 'out to838 ft'); tile(app, 'Mach0.12'); say('93.9'); put(app, { fl_D: 0.5 }); tile(app, 'out to330 ft'); tile(app, 'Mach0.043'); say('133.5 dB'); put(app, { fl_mw: 28 }); say('135 dB'); put(app, { fl_mw: 20, fl_flow: 20 }); say('142.6 dB'); put(app, { fl_flow: 10, fl_eta: 8 }); tile(app, 'out to767 ft'); put(app, { fl_eta: 0 }); },
    drawing(app, say) { fl('drawing', {}, 'rad')(app); say('114 ft'); app.click(app.find('.wts-seg [data-v="plan"]')); app.flush(50); if (!/active/.test(app.el('fl_hp').className)) throw new Error('Plan does not open'); put(app, { fl_Wd: 0 }); say('114 ft'); app.click(app.find('.wts-seg [data-v="3d"]')); app.flush(50); }
  }
};
const pv = (id, o, f) => st('prv', id, o, id, f);
const big = (app, k, v) => { const t = T(app.find('#' + k + '_res .pk-big')); if (t.indexOf(v) < 0) throw new Error(k + ' says ' + t + ', the help says ' + v); };
const prv = {
  topics: ['gas', 'steam', 'liquid', 'inlet'], menus, old: ['prv'], open: (app, id) => tab(app, 'prv', id),
  after: (app) => { app.findAll('#pgBody .wts-fold-b').filter((b) => !b.closest('.wts-pane-off')).forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') app.click(b); }); app.flush(60); },
  states: [['gas', pv('gas', {}, 'pg_ps')], ['gas', pv('gas', { pg_w: 1e6, pg_vtype: 'balanced' }, 'pg_ps')], ['gas', pv('gas', { pg_ps: 10, pg_pb: 0 }, 'pg_ps')], ['steam', pv('steam', { ps_ps: 4250 }, 'ps_ps')], ['liquid', pv('liquid', { pl_mu: 15000 }, 'pl_ps')], ['steam', pv('steam', {}, 'ps_ps')], ['steam', pv('steam', { ps_type: 'sup' }, 'ps_ps')], ['liquid', pv('liquid', {}, 'pl_ps')], ['liquid', pv('liquid', { pl_cert: 'no' }, 'pl_ps')], ['inlet', pv('inlet', {}, 'pi_ps')], ['inlet', pv('inlet', { pi_id: 4.026 }, 'pi_ps')]],
  fields: { gas: /^pg_/, steam: /^ps_/, liquid: /^pl_/, inlet: /^pi_/ },
  flows: {
    gas(app, say) { const v = (x) => is(app, 'pg_res', 'Required Area A', x); pv('gas', {})(app); v('2.5464'); is(app, 'pg_res', 'Orifice L passes', '56,020'); big(app, 'pg', 'L2.853 in\u00b2'); say('Critical (choked)'); put(app, { pg_w: 60000 }); v('3.0557'); big(app, 'pg', 'M3.6'); put(app, { pg_w: 50000, pg_t: 100 }); v('2.1858'); put(app, { pg_t: 300, pg_mw: 20 }); v('3.0647'); put(app, { pg_mw: 28.97, pg_w: 1e6 }); big(app, 'pg', '> T'); put(app, { pg_w: 50000 }); },
    steam(app, say) { const v = (x) => is(app, 'ps_res', 'Required Area A', x); pv('steam', {})(app); v('0.3527'); big(app, 'ps', 'G0.503'); put(app, { ps_w: 15000 }); v('0.529'); big(app, 'ps', 'H0.785'); put(app, { ps_w: 10000, ps_type: 'sup', ps_t: 700 }); v('0.4101'); put(app, { ps_type: 'sat', ps_t: 500 }); },
    liquid(app, say) { const v = (x) => is(app, 'pl_res', 'Required Area A', x); pv('liquid', {})(app); v('0.4297'); big(app, 'pl', 'G0.503'); put(app, { pl_cert: 'no' }); v('0.7004'); big(app, 'pl', 'H0.785'); put(app, { pl_cert: 'yes', pl_pb: 100 }); v('0.4908'); put(app, { pl_pb: 30, pl_mu: 500 }); v('0.4642'); put(app, { pl_mu: 1 }); },
    inlet(app, say) { const v = (x) => is(app, 'pi_res', 'Inlet \u0394P', x); pv('inlet', {})(app); v('18.3 psi (7.32%'); put(app, { pi_id: 4.026 }); v('5.61 psi (2.25%'); say('Within 3 %'); put(app, { pi_id: 3.068, pi_rho: 0.6 }); v('36.6 psi'); put(app, { pi_rho: 1.2 }); }
  }
};
const fa = (o) => st('flamearr', '', o, '', 'fa_q');
const flamearr = one('flamearr', /^fa_/, {
  states: [['flamearr', fa({})], ['flamearr', fa({ fa_q: 20000 })], ['flamearr', fa({ fa_p: 50 })], ['flamearr', fa({ fa_elem: 'user', fa_k: 15 })]],
  flows: { page(app, say) { fa({})(app); say('Recommended: 3"'); say('0.751'); say('3.645'); put(app, { fa_dp: 0.1 }); say('Recommended: 6"'); put(app, { fa_dp: 1, fa_mw: 29 }); say('Recommended: 4"'); put(app, { fa_mw: 18 }); } } });
const ds = (o) => st('dispersion', '', o, '', 'ds_u10'), DS0 = { ds_src: 'flare', ds_so2: 400, ds_h2s: 4, ds_heat: 200, ds_hs: 30, ds_u10: 20 };
const dispersion = one('dispersion', /^ds_/, {
  states: [['dispersion', ds(DS0)], ['dispersion', ds({})], ['dispersion', ds({ ds_h2s: 1000 })], ['dispersion', ds({ ds_h2s: 0.05, ds_hs: 0 })], ['dispersion', ds(Object.assign({}, DS0, { ds_heat: 5000, ds_u10: 2 }))], ['dispersion', ds(Object.assign({}, DS0, { ds_heat: 5000, ds_u10: 20, ds_cls: 'E' }))], ['dispersion', ds(Object.assign({}, DS0, { ds_u10: 20, ds_cls: 'A' }))], ['dispersion', ds({ ds_h2s: 1, ds_u10: 3 })]],
  flows: { page(app, say) { ds({})(app); tile(app, 'max at 120 ft74.6 ppm'); tile(app, 'STEL to 555 ft'); say('from 56 ft to 555 ft'); say('IDLH not reached'); put(app, { ds_h2s: 200 }); tile(app, '149.1 ppm'); tile(app, 'IDLH to 206 ft'); put(app, DS0); tile(app, '0.0118 ppm'); put(app, { ds_heat: 20 }); tile(app, '0.24 ppm'); put(app, { ds_heat: 200, ds_u10: 5 }); tile(app, '0.002 ppm'); put(app, { ds_u10: 20 }); } } });
const fe = (o) => st('flareghg', '', o, '', 'fe_qg');
const flareghg = one('flareghg', /^fe_/, {
  states: [['flareghg', fe({})], ['flareghg', fe({ fe_c1: 80 })], ['flareghg', fe({ fe_c1: 5, fe_c2: 0, fe_c3: 0, fe_n2: 90.5, fe_qo: 1000 })], ['flareghg', (app) => { fe({})(app); app.click('fe_ox1'); app.flush(100); dress(app); app.click('fe_qg'); }], ['flareghg', (app) => { app.click('fe_ox1'); fe({})(app); }]],
  flows: { page(app, say) { const v = (l, x) => is(app, 'fe_res', l, x); fe({})(app); v('CO2 from gas', '307.36 t'); v('CH4', '1.63 t'); v('SO2', '0.3752 t'); v('Total CO2e', '353.15 t'); put(app, { fe_qo: 1000 }); v('CO2 from liquid', '399.98 t'); put(app, { fe_qo: 0, fe_ce: 95 }); v('Total CO2e', '412.36 t'); put(app, { fe_ce: 98, fe_gwp: 'ar6' }); v('Total CO2e', '356.09'); put(app, { fe_gwp: 'ar4' }); v('Total CO2e', '348.28'); put(app, { fe_gwp: 'ar5' }); } } });

module.exports = { sephand, seprate, sep, heater, flare, prv, flamearr, dispersion, flareghg };
