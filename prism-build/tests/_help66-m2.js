// Help topics of lane M2 of 6.6, read by _help63-keys.js: states, fields and worked examples of choke, chokeflow, chokeperf, chokecnv, esdhi, esdlo, liquidline, h2sroe.
// The worked examples also do the quick starts as they are written, and check every number the texts give for "one value changed".
'use strict';
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const put = (app, o) => { Object.keys(o).forEach((id) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (String(e.value) === String(o[id])) return; if (/select/i.test(e.tagName)) app.select(e, String(o[id])); else { app.input(e, String(o[id])); app.change(e, String(o[id])); } }); app.flush(400); };
// opens the folds, then goes back to the field the state is about: the ? opens the help of the card that was used last
let used = null;
const folds = (app) => { app.findAll('#pgBody .wts-fold-b').forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') app.click(b); }); if (used && app.el(used)) app.click(used); app.flush(60); };
// a line of the results: a row, or a line of a table; the first one whose name begins so
const row = (app, box, l) => { const r = app.findAll('#' + box + ' .rrow').filter((e) => T(e.querySelector('.rl')).indexOf(l) === 0)[0]; if (r) return T(r.querySelector('.rv')); const t = app.findAll('#' + box + ' tr').filter((e) => T(e.cells[0]).indexOf(l) === 0)[0]; return t ? Array.from(t.cells).slice(1).map(T).join(' | ') : 'no line ' + l; };
const is = (app, box, l, v) => { const g = row(app, box, l); if (g.indexOf(v) !== 0) throw new Error(l + ' is ' + g + ', the help says ' + v); };
// one value changed, read, and back
const one = (app, all, o, box, l, v) => { put(app, Object.assign({}, all, o)); is(app, box, l, v); put(app, all); };
const pct = (app, all, o, box, l, want) => { const n = () => parseFloat(row(app, box, l).replace(/,/g, '')); put(app, all); const a = n(); put(app, Object.assign({}, all, o)); const p = Math.round((n() / a - 1) * 100); put(app, all); if (p !== want) throw new Error(l + ' with ' + JSON.stringify(o) + ' moves by ' + p + ' %, the help says ' + want); };
const tile = (app, n, l, v) => { const t = T(app.findAll('#pgBody .wts-ans > *')[n]); if (t.indexOf(l + v) !== 0) throw new Error('the answer is ' + t + ', the help says ' + l + ' ' + v); };
const at = (all, o, id, tab) => (app) => { put(app, Object.assign({}, all, o)); if (tab) { app.click('wts_t_' + tab); app.flush(60); } used = id || null; if (id) { app.click(id); app.flush(30); } };
const menu = ['Take from \u25be', 'Send to \u25be', 'Undo', 'Gas Deliverability & AOF', 'SO2 / H2S Dispersion, flare'];
const page = (r, all, states, fields, flow, x) => Object.assign({ topics: [r], states: states.map((o) => [r, at(all, o)]), fields: { [r]: fields }, menus: menu, after: folds, old: ['page'], flows: { [x && x.name || r]: flow } }, x);

const C = { c_P1: 1500, c_P3: 500, c_T: 150, c_s1: 32, c_cd1: 0.85, c_s2: 24, c_cd2: 0.85, c_ft: 'gas', c_SG: 0.65, c_GOR: 800, c_WC: 10, c_patm: 14.696 };
const choke = page('choke', C, [{}, { c_ft: 'multi' }, { c_ft: 'multi', c_P3: 1200 }, { c_ft: 'multi', c_WC: 95 }, { c_P1: 14000, c_P3: 8000 }], /^c_/, (app, say) => {
  const G = 'Gas Rate', M = { c_ft: 'multi' }, m = Object.assign({}, C, M); put(app, C); is(app, 'c_res', G, '4,155.3 MSCF/D'); is(app, 'c_res', 'Intermediate Pressure (P2)', '1,400.8 psig'); is(app, 'c_res', 'Controlling Choke', 'Choke 2 (24/64") \u2014 critical'); say('900.8 psi (90.1%)');
  [[{ c_s1: 40 }, 4], [{ c_s1: 28 }, -5], [{ c_s1: 22 }, -20], [{ c_T: 60 }, 16], [{ c_s2: 26 }, 14], [{ c_cd2: 0.8 }, -5], [{ c_SG: 0.75 }, -5], [{ c_patm: 12 }, 0], [{ c_P1: 3000 }, 101], [{ c_P3: 760 }, 0], [{ c_P3: 100 }, 0]].forEach(([o, p]) => pct(app, C, o, 'c_res', G, p));
  one(app, C, { c_s1: 22 }, 'c_res', 'Controlling Choke', 'Choke 2'); one(app, C, { c_s1: 16 }, 'c_res', 'Controlling Choke', 'Choke 1'); one(app, C, { c_P3: 800 }, 'c_res', 'Choke 2 Critical?', 'No');
  one(app, C, M, 'c_res', 'Oil Rate (Gilbert)', '1,363.6 BPD'); one(app, C, M, 'c_res', 'Liquid Rate', '1,515.2 BPD'); pct(app, m, { c_GOR: 1000 }, 'c_res', 'Oil Rate (Gilbert)', -11); ['c_cd1', 'c_cd2', 'c_SG', 'c_T'].forEach((id) => pct(app, m, { [id]: id === 'c_T' ? 60 : 0.7 }, 'c_res', 'Oil Rate (Gilbert)', 0)); put(app, C);
}, { name: 'page' });

const F = { cf_cs: 32, cf_whp: 3000, cf_p2: 100, cf_wht: 120, cf_sg: 0.7, cf_cd: 0.85, cf_ocs: 32, cf_op: 1500, cf_gor: 500, cf_patm: 14.696 };
const chokeflow = page('chokeflow', F, [{}, { cf_p2: 2000 }, { cf_cs: 48 }, { cf_cd: 0.8 }, { cf_gor: 25 }, { cf_whp: 20000 }], /^cf_/, (app, say) => {
  put(app, F); is(app, 'cf_gres', 'Gas Rate', '16,044.5'); is(app, 'cf_gres', 'Flow Regime', 'Critical'); is(app, 'cf_gres', 'Table / Nozzle', '1.051'); is(app, 'cf_ores', 'Gilbert', '3,521.3'); is(app, 'cf_ores', 'Ros', '3,947.8');
  one(app, F, { cf_p2: 2000 }, 'cf_gres', 'Gas Rate', '15,553.3'); one(app, F, { cf_p2: 2000 }, 'cf_gres', 'Flow Regime', 'Sub-critical'); one(app, F, { cf_p2: 1660 }, 'cf_gres', 'Flow Regime', 'Critical'); one(app, F, { cf_p2: 1670 }, 'cf_gres', 'Flow Regime', 'Sub-critical');
  [[{ cf_cs: 34 }, 13], [{ cf_whp: 3300 }, 9], [{ cf_wht: 80 }, 7], [{ cf_sg: 0.65 }, 3], [{ cf_p2: 1660 }, 0], [{ cf_patm: 12 }, 0]].forEach(([o, p]) => pct(app, F, o, 'cf_gres', 'Gas Rate', p)); pct(app, F, { cf_gor: 1000 }, 'cf_ores', 'Gilbert', -32); pct(app, F, { cf_gor: 1000 }, 'cf_ores', 'Ros', -29);
  if (app.findAll('#cf_tbl .is-bean').length !== 1) throw new Error('the row of the bean is not marked'); put(app, { cf_cs: 45 }); if (app.findAll('#cf_tbl .is-bean').length !== 2) throw new Error('two rows around the bean'); put(app, F);
}, { name: 'page' });

const K = { ck_fluid: 'gas', ck_size: 24, ck_sunit: '64', ck_p1: 1500, ck_p2: 400, ck_t: 120, ck_sg: 0.7, ck_glr: 800, ck_wc: 0, ck_corr: 'gilbert', ck_cd: 0.85, ck_k: '', ck_z: '', ck_co2: 0, ck_h2s: 0, ck_n2: 0, ck_patm: '', ck_pws: 2500, ck_qmg: '', ck_qml: '', ck_n: 1 };
const L = { ck_fluid: 'liquid' }, kr = (o) => ['rate', at(K, o, 'ck_p1', 'chokeperf_rate')], kb = (o) => ['beanup', at(K, o, 'ck_pws', 'chokeperf_beanup')];
const chokeperf = {
  topics: ['rate', 'beanup'], states: [kr({}), kr({ ck_p2: 1000 }), kr(L), kr({ ck_fluid: 'liquid', ck_p2: '' }), kr({ ck_fluid: 'liquid', ck_p2: 1000 }), kr({ ck_fluid: 'liquid', ck_glr: 50 }), kr({ ck_qmg: 9000 }), kr({ ck_pws: '' }), kr({ ck_size: 128 }), kb({}), kb(L), kb({ ck_fluid: 'liquid', ck_glr: 50 }), kb({ ck_p2: 800 }), kb({ ck_fluid: 'liquid', ck_p2: 850 })],
  fields: { rate: /^ck_(?!(pws|qmg|qml|n)$)/, beanup: /^ck_(pws|qmg|qml|n)$/ }, menus: menu, after: folds, old: ['page', 'chokeperf'],
  flows: {
    rate(app, say) {
      const R = 'Gas rate'; at(K, {}, 'ck_p1', 'chokeperf_rate')(app); is(app, 'ck_res', R, '4,496 MSCF/D'); is(app, 'ck_res', 'Actual ratio', '0.2738'); is(app, 'ck_res', 'Critical pressure ratio', '0.5564'); is(app, 'ck_res', 'Highest downstream pressure', '828 psig'); say('p2/p1 = 0.274 \u2264 0.556'); one(app, K, { ck_p2: 1000 }, 'ck_res', R, '4,354 MSCF/D');
      [[{ ck_size: 28 }, 36], [{ ck_t: 60 }, 13], [{ ck_sg: 0.8 }, -4], [{ ck_k: 1.3 }, 2], [{ ck_co2: 10 }, -1], [{ ck_h2s: 10 }, 0], [{ ck_n2: 10 }, -2]].forEach(([o, p]) => pct(app, K, o, 'ck_res', R, p));
      const l = Object.assign({}, K, L); one(app, K, L, 'ck_res', 'Liquid rate', '1,582 BPD'); put(app, l); say('Achong (1961)3.821.880.6502,0042,004'); pct(app, l, { ck_glr: 400 }, 'ck_res', 'Liquid rate', 46); pct(app, l, { ck_wc: 30 }, 'ck_res', 'Liquid rate', 0); put(app, K);
    },
    beanup(app, say) {
      const at26 = () => row(app, 'ck_btbl', '26/64'), at32 = () => row(app, 'ck_btbl', '32/64'), want = (g, v) => { if (g.indexOf(v) !== 0) throw new Error('the row is ' + g + ', the help says ' + v); }; at(K, {}, 'ck_pws', 'chokeperf_beanup')(app);
      want(at26(), '4,860 | 1,388 | +8.1 %'); want(at32(), '5,696 | 1,089 | +26.7 %'); put(app, { ck_pws: '' }); want(at32(), '7,993 | (held)'); put(app, { ck_pws: 2500, ck_qmg: 4000 }); want(at26(), '4,324'); is(app, 'ck_res', 'Tuning factor', '0.890'); put(app, { ck_qmg: '', ck_n: 0.5 }); want(at32(), '5,162 | 992 | +14.8 %'); put(app, K); if (app.findAll('#ck_btbl tbody tr').length !== 5) throw new Error('the bean of now and four more');
    }
  }
};

const chokecnv = page('chokecnv', { cc_64: 32 }, [{}], /^cc_/, (app) => {
  const v = () => ['cc_64', 'cc_in', 'cc_mm'].map((id) => app.el(id).value).join(' '), want = (x) => { if (v() !== x) throw new Error(v() + ', the help says ' + x); }, press = (n) => { app.click(app.findAll('#cc_tbl tr').filter((r) => T(r.cells[0]) === n + '/64')[0]); app.flush(30); };
  put(app, { cc_64: 32 }); want('32 0.5000 12.70'); put(app, { cc_mm: 12 }); want('30.24 0.4724 12'); press(24); want('24 0.3750 9.52'); const u = Array.from(app.win.document.querySelectorAll('button')).filter((b) => T(b) === 'Undo').pop(); app.click(u); app.flush(30); want('30.24 0.4724 12'); put(app, { cc_64: '' }); want('  '); put(app, { cc_64: 32 });
}, { name: 'page' });

const pre = (p, o) => { const r = {}; Object.keys(o).forEach((k) => { r[p + k] = o[k]; }); return r; }, h = (o) => pre('wts_esdhi_', o), l = (o) => pre('wts_esdlo_', o), q = (o) => pre('wts_ll_', o);
const H = h({ loc: 'heater_shell', volume: 292, temp: 23, q: 39.28, sg: 0.78, hp: 112, rd: 125, mawp: 125, tresp: 5 });
const esdhi = page('esdhi', H, [{}, h({ q: 3.8 }), h({ q: 5 }), h({ volume: 77, temp: 60, q: 28, sg: 0.9, hp: 700, rd: 1000, mawp: 1000 }), h({ hp: 121, rd: 130 }), h({ hp: 126, rd: 140, temp: -60, sg: 1.3 })], /^wts_esdhi_/, (app, say) => {
  const t = 'Time to reach RV', w = 'Time to reach RV, gas warming up', B = 'wts_esdhi_results'; put(app, H); is(app, B, t, '0.66 s'); is(app, B, w, '0.51 s'); is(app, B, 'Gas released', '2,041 scf'); tile(app, 0, 'Hi-pilot', 'FAIL'); say('No Hi-Pilot setting is low enough here'); tile(app, 1, 'Highest setting', 'none passes'); tile(app, 2, 'Time to reach RV, warm', '0.51 s'); say('Values of the preset "Direct Steam Heater Shell"'); one(app, H, h({ hp: 0 }), B, w, '4.74 s'); one(app, H, h({ temp: 100 }), B, w, '0.44 s'); one(app, H, h({ q: 3.8 }), B, w, '5.28 s'); one(app, H, h({ q: 19.64 }), B, w, '1.02 s'); one(app, H, h({ sg: 0.65 }), B, w, '0.49 s');
  put(app, h({ hp: 9000, rd: 10000, mawp: 10000 })); is(app, B, t, '5.48 s'); is(app, B, 'Time to reach RV, ideal', '47.04 s'); put(app, h({ hp: 2700, rd: 3000, mawp: 3000, volume: 77, temp: 100 })); is(app, B, t, '3.22 s'); is(app, B, 'Time to reach RV, ideal', '3.21 s'); const s = Object.assign({}, H, h({ volume: 77, temp: 100, hp: 1296, rd: 1440, mawp: 1440 })); put(app, s); is(app, B, w, '1.48 s'); put(app, h({ sg: 0.65 })); is(app, B, w, '1.33 s'); put(app, H); put(app, h({ q: 3.8 })); tile(app, 0, 'Hi-pilot', 'PASS'); put(app, h({ q: 4.2 })); tile(app, 0, 'Hi-pilot', 'NOT SURE'); say('drop the Hi-Pilot to \u2264 111 psig'); put(app, h({ hp: 111 })); tile(app, 0, 'Hi-pilot', 'PASS'); put(app, H);
});
const O = l({ location: 'upstreamHeaterChoke', volume: 662, pflow: 662, whsip: 2100, temp: 60, sg: 0.78, qleak: 25, tresp: 5, margin: 5, psl: '' });
const esdlo = page('esdlo', O, [{}, l({ volume: 9000 }), l({ volume: 9000, margin: 1 }), l({ psl: 660 }), l({ psl: 0 }), l({ location: 'upstreamChoke', volume: 2.71, pflow: 1971 }), l({ temp: -250 })], /^wts_esdlo_/, (app, say) => {
  const t = 'Time to reach PSL', B = 'wts_esdlo_results'; put(app, O); is(app, B, t, '1.12 s'); is(app, B, 'Recommended PSL', '657 psig'); is(app, B, 'Pressure drop', '22.49 psi'); is(app, B, 'Trip window', '639.6 psig \u2026 657.0 psig'); tile(app, 0, 'Lo-pilot', 'PASS'); one(app, O, l({ temp: 120 }), B, t, '0.88 s'); one(app, O, l({ sg: 0.65 }), B, t, '1.00 s'); one(app, O, l({ whsip: '' }), B, t, '1.12 s');
  const v = (o, x) => { put(app, Object.assign({}, O, o)); tile(app, 0, 'Lo-pilot', x); }; v(l({ qleak: 5 }), 'FAIL'); say('takes 5.6 s to reach'); is(app, B, 'Trip window', '657.6 psig \u2026 657.0 psig'); v(l({ margin: 20 }), 'PASS'); v(l({ margin: 30 }), 'FAIL'); v(l({ psl: 645 }), 'PASS'); v(l({ psl: 600 }), 'FAIL'); put(app, O);
});
const Q = q({ sep_p: 1440, t_oil: 100, sg_gas: 0.78, lcv: 4, ro_size: 58, ro_cd: 1, tank_p: 50, vent_nps: 6, vent_sch: 40, vent_len: 100, wind: 20 });
const liquidline = page('liquidline', Q, [{}, q({ ro_size: 62 }), q({ lcv: 1 })], /^wts_ll_/, (app) => {
  const B = 'wts_ll_results', v = 'Vent Line Max Capacity', p = 'Installed RO Throughput', b = 'Required RO Bore'; put(app, Q); is(app, B, 'Max Gas Rate', '313.61'); is(app, B, v, '29.51'); is(app, B, p, '30.13'); is(app, B, b, '57.4/64'); tile(app, 0, 'Tank', 'NOT PROTECTED'); one(app, Q, q({ ro_size: 57 }), B, p, '29.10'); one(app, Q, q({ ro_size: 57 }), B, 'RO Adequacy', 'RO adequate'); one(app, Q, q({ ro_size: 62 }), B, 'RO Adequacy', 'RO too large: 62/64 above the 57.4/64 allowed'); one(app, Q, q({ tank_p: 1 }), B, v, '3.13'); one(app, Q, q({ vent_nps: 8 }), B, b, '78.3/64');
  pct(app, Q, q({ vent_nps: 4 }), B, v, -61); pct(app, Q, q({ vent_len: 200 }), B, v, -17); pct(app, Q, q({ wind: 40 }), B, v, 0); one(app, Q, q({ sep_p: 1000 }), B, b, '7'); one(app, Q, q({ sg_gas: 0.65 }), B, b, '58.7/64'); one(app, Q, q({ t_oil: 150 }), B, b, '58.7/64'); put(app, q({ ro_size: 62 })); tile(app, 0, 'Tank', 'NOT PROTECTED'); put(app, q({ ro_size: 0 })); tile(app, 0, 'Tank', 'NOT PROTECTED'); put(app, q({ lcv: 1 })); tile(app, 0, 'Tank', 'Protected'); tile(app, 4, 'RO bore, at most', 'no RO needed'); put(app, Q);
});

const S = { hs_q: 10, hs_ppm: 10000, hs_fq: 5, hs_fppm: 10000, hs_fce: 98, hs_sq: 5, hs_sin: 50, hs_sout: 4, hs_ratio: 1.5 }, s = (id, f, o) => [id, at(S, o || {}, f)];
const h2sroe = {
  topics: ['roe', 'so2', 'scav'], states: [s('roe', 'hs_q'), s('roe', 'hs_q', { hs_q: 0.01 }), s('roe', 'hs_q', { hs_q: 50 }), s('roe', 'hs_q', { hs_ppm: 50 }), s('roe', 'hs_q', { hs_ppm: 300 }), s('so2', 'hs_fq'), s('scav', 'hs_sq'), s('scav', 'hs_sq', { hs_sout: 10 })],
  fields: { roe: /^hs_(q|ppm)$/, so2: /^hs_f/, scav: /^hs_(s(q|in|out)|ratio)$/ }, menus: menu, after: folds, old: ['page', 'h2sroe'],
  flows: {
    roe(app) { const B = 'hs_roe_res', r = '100 ppm radius'; at(S, {}, 'hs_q')(app); is(app, B, r, '1,798.3 ft'); is(app, B, '500 ppm radius', '821.8 ft'); one(app, S, { hs_ppm: 1000 }, B, r, '425.7 ft'); one(app, S, { hs_q: 50 }, B, r, '4,923.6 ft'); pct(app, S, { hs_q: 20 }, B, r, 54); one(app, S, { hs_ppm: 1 }, B, r, 'none: less than 100 ppm'); },
    so2(app) { const B = 'hs_so2_res', u = 'Unburned H2S'; at(S, {}, 'hs_fq')(app); is(app, B, 'SO2', '344.7 lb/hr'); is(app, B, 'SO2 per day', '3.752 t/d'); is(app, B, u, '3.742 lb/hr'); one(app, S, { hs_fce: 90 }, B, u, '18.71 lb/hr'); },
    scav(app) { const B = 'hs_scv_res'; at(S, {}, 'hs_sq')(app); is(app, B, 'H2S removed', '20.66 lb/d'); is(app, B, 'Product', '30.98 US gal/d'); is(app, B, 'Injection rate', '4.887 L/hr'); one(app, S, { hs_ratio: 1.9 }, B, 'Product', '39.25 US gal/d'); pct(app, S, { hs_sout: 0 }, B, 'Product', 9); }
  }
};
module.exports = { choke, chokeflow, chokeperf, chokecnv, esdhi, esdlo, liquidline, h2sroe };
