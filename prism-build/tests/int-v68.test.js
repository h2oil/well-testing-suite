// Release 6.8, the seams between the groups: what goes from page to page among Leak Rate, Well Depths, Flammable Gas Cloud, the oil burner, Noise and Pipe Vibration and the gas
// composition, and between them and the older pages. Every source holds values of its own, never the start values of the other page, so that a row that brings nothing is seen.
//   XG1  values and units of every hand-over between the groups, in Field with a point and in Metric with 1,5
//   XG2  an oil burner on Flare Simulation is no gas flare for the pages that read it, and the composition fills only its heating value
//   XG3  an open relief valve is the same flow for the gas cloud and for the noise: what its orifice passes
//   XG4  Send to of Gas PVT brings the same values as Take from on the other page; noise takes a source that is free
//   XG5  leak → vent → gas cloud: at most, in the standard volume of the app; the gas of the well comes with a rate only while nobody chose another gas
//   XG6  Well Depths → Leak Rate: the height of the gas column of the pipes that are entered, or a reason
//   XG7  "Inputs changed" after another composition or another site pressure, on every page that used it, also when it is closed
//   XG8  change of well, New, save and open: the new keys belong to their well, no result of one well is offered in another
//   XG9  Quick Report: the new pages in the order of the menu, in "All" and in "Final" (there without a word when they were not used); the title of the oil burner
'use strict';
const WP = 'WPV68I';
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const go = (app, r) => { app.hook.nav(r); app.flush(400); };
const put = (app, id, v) => { const e = app.el(id), U = app.win.WTS_units; if (e.tagName === 'SELECT') { app.select(e, String(v)); app.flush(120); return; } if (!(e.getAttribute('data-wts-unit-cat') && U.applyCanonical(e, v) !== null)) e.value = String(v); ['input', 'change'].forEach((t) => e.dispatchEvent(new app.win.CustomEvent(t, { bubbles: true, detail: { user: true } }))); app.flush(120); };
const set = (app, r, o) => { go(app, r); Object.keys(o || {}).forEach((k) => put(app, k, o[k])); app.flush(500); };
const canon = (app, id) => app.win.WTS_units.runCanonical(() => app.el(id).value);
const near = (assert, a, b, m, tol) => assert.ok(Math.abs(+a - b) <= (tol || 1e-4) * Math.max(1e-3, Math.abs(b)), m + ': ' + a + ' for ' + b);
const row = (app, r, id) => app.win.WTS_takeFrom.menu(r).find((x) => x.id === id);
const box = (app) => app.findAll('.wts-take-ov').find((o) => !o.hidden && o.querySelector('.wts-take-r'));
const names = (app) => Array.from(box(app).querySelectorAll('.wts-take-r')).map((x) => txt(x.children[1]));
const use = (app) => { app.click(box(app).querySelector('.wts-take-f .wts-b--main')); app.flush(300); };
const take = (app, r, id) => { const m = row(app, r, id); if (!m || m.why) throw new Error(r + ' ' + id + ': ' + (m ? m.why : 'no such row')); m.run(); app.flush(120); if (!box(app)) throw new Error(r + ' ' + id + ': no box'); const n = names(app); use(app); return n; };
const undo = (app) => { const u = app.findAll('.wts-msg button').filter((x) => /Undo/.test(txt(x))).pop(); app.click(u); app.flush(300); };
const send = (app, id, label) => { const b = app.$(id), menu = () => Array.from(b.nextElementSibling.querySelectorAll('.wts-row')); app.click(b); app.flush(60); const r = menu().find((x) => txt(x).indexOf(label) === 0); if (!r) throw new Error('Send to has no ' + label + ': ' + menu().map(txt).join(' | ')); app.click(r); app.flush(400); };
const GAS = { n2: 1, co2: 2.5, h2s: 1.5, c1: 76, c2: 9, c3: 5, ic4: 1, nc4: 1.8, ic5: 0.6, nc5: 0.6, c6: 0.6, c7: 0.4 }, SOUR = { c1: 75, h2s: 10, co2: 8, c2: 5, c3: 2 };
const LEAK = { lr_what: 'sssv', lr_fill: 'gas', lr_leak: 'gas', lr_psrc: 2500, lr_T: 80, lr_dT: 0.5, lr_s_id_1: 2.441, lr_s_top_1: 0, lr_s_bot_1: 5000, lr_t_1: 0, lr_p_1: 500, lr_t_2: 15, lr_p_2: 520, lr_t_3: 30, lr_p_3: 540, lr_sg: 0.66 };
const SURVEY = { wdp_md_1: 0, wdp_inc_1: 0, wdp_azi_1: 0, wdp_md_2: 2000, wdp_inc_2: 0, wdp_azi_2: 0, wdp_md_3: 4000, wdp_inc_3: 40, wdp_azi_3: 90, wdp_md_4: 9000, wdp_inc_4: 40, wdp_azi_4: 90 };
const FLARE = { fl_flow: 12.3, fl_nhv: 1111, fl_mw: 22.5, fl_eff: 97, fl_H: 41, fl_D: 0.4, fl_W: 7, fl_Ta: 31 };
const PRV = { pg_ps: 400, pg_pb: 20, pg_t: 180, pg_mw: 21, pg_k: 1.25, pg_z: 0.93, pg_w: 33000 };
const prv = (app) => { set(app, 'prv', PRV); app.win.WTS_units.runCanonical(() => app.win.calcPRVgas()); app.flush(300); return app.win._prvBy.gas; };
const clean = (app, assert) => { assert.deepEqual(app.errors.map((e) => String(e.message || e)), []); assert.deepEqual(app.consoleErrors(), []); };
const pages = (app, t) => { const d = app.win.document.createElement('div'); d.innerHTML = app.win.WTS_reportParts.job({ template: t }).html; return txt(d); };

const values = (sys, comma) => ({
  name: 'XG1 every hand-over between the groups brings the value, the unit and the basis that left (' + sys + (comma ? ', 1,5' : '') + ')', wp: WP, timeout: 180000,
  run(app, assert) {
    app.flush(5); const W = app.win; W.WTS_units.setSystem(sys); app.flush(100); W.WTS_a11y.decimalComma(comma); app.flush(50); W.WTS_gascomp.set({ x: GAS, name: 'S' });
    const G1 = W.WTS_gascomp.take(), T = sys === 'metric' ? 3e-4 : 1e-4, is = (r, id, want) => { go(app, r); const n = take(app, r, id); Object.keys(want).forEach((k) => (typeof want[k] === 'number' ? near(assert, canon(app, k), want[k], id + ' ' + k, T) : assert.strictEqual(canon(app, k), want[k], id + ' ' + k))); assert.strictEqual(new Set(n).size, n.length, id + ': two rows of one name'); };
    set(app, 'flare', FLARE); set(app, 'flareghg', { fe_qg: 6.6, fe_c1: 80, fe_h2s: 2.1 }); set(app, 'h2sroe', { hs_q: 17, hs_ppm: 12000 }); set(app, 'dispersion', { ds_hs: 63, ds_u10: 9, ds_cls: 'E', ds_ta: 77 }); set(app, 'sephand', { sh_qg: 8.4 }); set(app, 'flowline', { fl_qg: 4.4 }); set(app, 'wts', { wts_Qg: 7.3, wts_SGg: 0.71 }); prv(app); const PWL = (go(app, 'flare'), W._flKeep.PWL);
    is('gascloud', 'gascloud_flare', { gc_src: 'flare', gc_dir: 'up', gc_q: 12.3, gc_d: 0.4 / 0.0254, gc_h: 41 / 0.3048, gc_u: 7 / 0.44704, gc_ta: 87.8, gc_gas: 'well' }); is('gascloud', 'gascloud_flareghg', { gc_q: 6.6, gc_c1: 80, gc_h2s: 2.1, gc_gas: 'comp' }); is('gascloud', 'gascloud_sim', { gc_q: 7.3 });
    is('gascloud', 'gascloud_h2sroe', { gc_q: 17 }); is('gascloud', 'gascloud_dispersion', { gc_h: 63, gc_u: 9, gc_cls: 'E', gc_ta: 77 }); is('gascloud', 'gascloud_gascomp', { gc_gas: 'well' });
    is('noise', 'noise_sephand', { ns_s1_q: 8.4, ns_s1_sg: 0.75, ns_s1_p2: 100, ns_s1_t1: 104 }); is('noise', 'noise_flpcv', { ns_s1_q: 4.4, ns_s1_p1: 250, ns_s1_t1: 100, ns_s1_id: 3.826 }); is('noise', 'noise_simchoke', { ns_s1_q: 7.3, ns_s1_p1: 3000, ns_s1_t1: 180, ns_s1_liq: 1200 }); is('noise', 'noise_comp', { ns_s1_sg: G1.sg }); is('noise', 'noise_flare', { ns_s1_kind: 'flare', ns_s1_pwl: PWL });
    is('leakrate', 'leakrate_comp', { lr_sg: G1.sg, lr_co2: G1.co2, lr_h2s: G1.h2s, lr_n2: G1.n2 }); is('h2sroe', 'h2sroe_comp', { hs_ppm: 15000, hs_fppm: 15000, hs_sin: 15000 }); is('flareghg', 'flareghg_flare', { fe_qg: 12.3, fe_ce: 97 }); is('flare', 'flare_comp', { fl_mw: G1.M, fl_nhv: G1.lhv });
    const E = W.WTS_state.flareghg; is('dispersion', 'dispersion_flareghg', { ds_so2: E.so2_t * 1000 / 0.45359237 / E.hrs }); is('dispersion', 'dispersion_flare', { ds_heat: 12.3 * G1.lhv * 0.97 / 24, ds_hs: 41 / 0.3048, ds_u10: 7 / 0.44704 }); clean(app, assert);
  },
});

module.exports = [
  values('imperial', false), values('metric', true),
  {
    name: 'XG2 an oil burner on Flare Simulation: gas cloud and noise say why nothing comes, Flare Emissions gets oil, Dispersion the heat of the burner, the composition only the heating value of its gas', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; W.WTS_gascomp.set({ x: GAS }); set(app, 'flare', Object.assign({}, FLARE, { fl_fuel: 'oil', fb_q: 3210, fb_api: 28, fb_h: 17, fb_deck: 15 })); const Q = W._flKeep.burner.Q_BTU_hr / 1e6; assert.ok(Q > 600 && Q < 900, 'heat ' + Q);
      const n = take(app, 'flare', 'flare_comp'); assert.ok(n.every((x) => /heating value/i.test(x)), n.join()); near(assert, canon(app, 'fb_nhv'), W.WTS_gascomp.take().lhv, 'heating value of the gas burned with it'); near(assert, canon(app, 'fl_nhv'), 1111, 'the gas flare keeps its own'); undo(app); near(assert, canon(app, 'fb_nhv'), 1000, 'Undo');
      go(app, 'gascloud'); assert.match(row(app, 'gascloud', 'gascloud_flare').why, /An oil burner stands there/); go(app, 'noise'); assert.match(row(app, 'noise', 'noise_flare').why, /An oil burner stands there: its noise is not worked out/);
      const g0 = (go(app, 'flareghg'), canon(app, 'fe_qg')); take(app, 'flareghg', 'flareghg_flare'); near(assert, canon(app, 'fe_qo'), 3210, 'oil'); near(assert, canon(app, 'fe_api'), 28, 'gravity'); assert.strictEqual(canon(app, 'fe_qg'), g0, 'the rate of the gas flare does not come'); go(app, 'dispersion'); take(app, 'dispersion', 'dispersion_flare'); near(assert, canon(app, 'ds_heat'), Q, 'heat', 2e-4); near(assert, canon(app, 'ds_hs'), 17 / 0.3048, 'height of the burner head'); clean(app, assert);
    },
  },
  {
    name: 'XG3 the relief valve that opens is one flow for the gas cloud and the noise: what the chosen orifice passes, the noise at the temperature before the valve, the cloud after it; without a large enough orifice nothing comes', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, g = prv(app), pass = g.W * g.orifice.area_in2 / g.A_in2; assert.ok(pass > 1.05 * 33000, 'the orifice passes more than the load: ' + pass); go(app, 'gascloud'); take(app, 'gascloud', 'gascloud_prv'); assert.strictEqual(canon(app, 'gc_src'), 'prv'); near(assert, canon(app, 'gc_w'), pass, 'cloud', 1e-3); const cold = W.WTS_gaspvt_isenthalpic({ sg: 21 / 28.9647, p1: 440 + 14.696, t1: 180, p2: 14.696 }).cooling; assert.ok(cold > 5 && cold < 40, 'cooling ' + cold); near(assert, canon(app, 'gc_t'), 180 - cold, 'after the valve', 2e-3);
      go(app, 'noise'); take(app, 'noise', 'noise_prv'); near(assert, canon(app, 'ns_s1_q') * 1e6 / 24 / 379.48 * 21, pass, 'noise', 1e-3); assert.strictEqual(+canon(app, 'ns_s1_t1'), 180);
      set(app, 'prv', { pg_w: 9e6 }); W.WTS_units.runCanonical(() => W.calcPRVgas()); go(app, 'gascloud'); assert.match(row(app, 'gascloud', 'gascloud_prv').why, /no valve with an orifice large enough/); go(app, 'noise'); assert.match(row(app, 'noise', 'noise_prv').why, /no valve with an orifice large enough/); clean(app, assert);
    },
  },
  {
    name: 'XG4 Send to of Gas PVT brings what Take from on the other page brings, also values that need the pressure there; the sound power of a flare goes to a source that is free', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; W.WTS_gascomp.set({ x: SOUR, name: 'Sour' }); const from = (l) => { go(app, 'gaspvt'); W.WTS_pageKit.get('gaspvt').tab('comp'); app.flush(150); send(app, 'gp_send', l); };
      [['AGA-3', 'aga3', ['a_SG', 'a_CO2', 'a_H2S', 'a_mu', 'a_k']], ['Relief valve', 'prv', ['pg_mw', 'pg_k', 'pg_z']], ['Hydrate', 'hydrate', ['wts_hydrate_sg', 'hy_src']], ['Chemical', 'cheminj', ['cj_sg', 'cj_h2s', 'cj_thsrc']], ['Flammable', 'gascloud', ['gc_gas']], ['H2S Safety', 'h2sroe', ['hs_ppm']]].forEach(([l, r, ids]) => {
        from(l); assert.ok(box(app), l + ': no box'); use(app); const sent = ids.map((i) => canon(app, i)); undo(app); const was = ids.map((i) => canon(app, i)); take(app, r, r === 'gascloud' ? 'gascloud_gascomp' : r + '_comp'); assert.deepEqual(ids.map((i) => canon(app, i)), sent, l); assert.notDeepEqual(sent, was, l + ' brought nothing'); undo(app); });
      go(app, 'prv'); assert.match(row(app, 'prv', 'prv_mass').why, /No rate worked out/); go(app, 'gaspvt'); W.WTS_pageKit.get('gaspvt').tab('mass'); app.flush(150); put(app, 'gm_q', 5); const lb = W.WTS_state.gasmass.lbh; near(assert, lb, 5e6 / 24 / 379.48 * W.WTS_gascomp.take().M, 'mass', 1e-3); send(app, 'gp_send', 'Relief valve'); use(app); near(assert, canon(app, 'pg_w'), lb, 'sent'); undo(app); take(app, 'prv', 'prv_mass'); near(assert, canon(app, 'pg_w'), lb, 'taken');
      set(app, 'flare', FLARE); const p = W._flKeep.PWL; send(app, 'pgk_flare_send', 'Noise'); use(app); assert.strictEqual(canon(app, 'ns_s1_kind'), 'valve', 'the first source stays'); assert.strictEqual(canon(app, 'ns_s2_kind'), 'flare'); near(assert, canon(app, 'ns_s2_pwl'), p, 'sound power');
      go(app, 'flare'); put(app, 'fl_flow', 20); app.flush(400); send(app, 'pgk_flare_send', 'Noise'); use(app); near(assert, canon(app, 'ns_s2_pwl'), W._flKeep.PWL, 'again: the same source'); assert.strictEqual(canon(app, 'ns_s3_kind'), 'off'); clean(app, assert);
    },
  },
  {
    name: 'XG5 a gas leak out of a vent goes to the gas cloud as the most it can be; the gas of the well comes with a rate only while the start composition stands there', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, MW = (s) => (s.q + s.U) * 1440 / 1e6; go(app, 'gascloud'); assert.match(row(app, 'gascloud', 'gascloud_leakrate').why, /No gas leak worked out there yet/); set(app, 'leakrate', LEAK); const s = W.WTS_state.leakrate; assert.ok(s.ok && s.gas && s.U > 0); go(app, 'gascloud'); take(app, 'gascloud', 'gascloud_leakrate'); assert.strictEqual(canon(app, 'gc_src'), 'vent'); near(assert, canon(app, 'gc_q'), MW(s), 'leak', 3e-4); assert.strictEqual(canon(app, 'gc_gas'), 'comp', 'no analysis: the gas stays'); assert.strictEqual(W.WTS_state.gascloud.ok, true);
      const lb = W.WTS_state.gascloud.m_lbhr; undo(app); W.WTS_baseConditions.set('60F_14.73'); app.flush(200); const q0 = W.WTS_state.leakrate ? MW(W.WTS_state.leakrate) : MW(s); take(app, 'gascloud', 'gascloud_leakrate'); near(assert, canon(app, 'gc_q'), q0 * 14.696 / 14.73, 'another standard volume', 5e-4); near(assert, W.WTS_state.gascloud.m_lbhr, lb, 'the same mass', 1e-3); undo(app);
      W.WTS_gascomp.set({ x: GAS }); app.flush(100); take(app, 'gascloud', 'gascloud_leakrate'); assert.strictEqual(canon(app, 'gc_gas'), 'well'); undo(app); assert.strictEqual(canon(app, 'gc_gas'), 'comp'); put(app, 'gc_c1', 84); take(app, 'gascloud', 'gascloud_leakrate'); assert.strictEqual(canon(app, 'gc_gas'), 'comp', 'a composition somebody typed stays'); clean(app, assert);
    },
  },
  {
    name: 'XG6 Well Depths gives Leak Rate the true vertical height of the gas column, down to the end of the pipes or to the liquid level; otherwise a reason', wp: WP,
    run(app, assert) {
      app.flush(5); const why = () => row(app, 'leakrate', 'leakrate_depths').why, R = 2000 / (40 * Math.PI / 180), H = (md) => 2000 + R * Math.sin(40 * Math.PI / 180) + (md - 4000) * Math.cos(40 * Math.PI / 180);
      go(app, 'leakrate'); assert.match(why(), /No depths worked out there yet/); set(app, 'welldepth', SURVEY); go(app, 'leakrate'); assert.match(why(), /Enter the pipes of the volume first/); set(app, 'leakrate', LEAK); const q0 = app.win.WTS_state.leakrate.q; take(app, 'leakrate', 'leakrate_depths'); near(assert, canon(app, 'lr_H'), H(5000), 'height'); assert.ok(app.win.WTS_state.leakrate.q > q0, 'the weight of the gas counts'); undo(app); assert.strictEqual(canon(app, 'lr_H'), '');
      // the same height by the other way: the survey is sent to Nodal Analysis, the volume is taken from there
      app.win.WTS_wp_model.write(app.toWin({ strings: [{ kind: 'tubing', topMd: 0, botMd: 5000, od: 2.875, id: 2.441 }] })); go(app, 'welldepth'); send(app, 'wdp_send', 'Nodal Analysis'); use(app); assert.strictEqual(app.win.WTS_wp_model.read().well.survey.length, 4); go(app, 'leakrate'); row(app, 'leakrate', 'leakrate_nodal').run(); app.flush(100); app.click(app.findAll('.wts-take-ov [data-go]').pop()); app.flush(300); near(assert, canon(app, 'lr_H'), H(5000), 'by Nodal Analysis'); assert.strictEqual(+canon(app, 'lr_s_id_1'), 2.441); undo(app); assert.strictEqual(canon(app, 'lr_H'), '');
      put(app, 'lr_fill', 'cap'); assert.match(why(), /depth of the liquid level/); put(app, 'lr_capmd', 4500); take(app, 'leakrate', 'leakrate_depths'); near(assert, canon(app, 'lr_H'), H(4500), 'to the liquid'); put(app, 'lr_fill', 'liquid'); assert.match(why(), /no gas column/); put(app, 'lr_fill', 'gas'); put(app, 'lr_s_bot_1', 12000); assert.match(why(), /does not cover this volume/); clean(app, assert);
    },
  },
  {
    name: 'XG7 another composition or another site pressure: every page that used it says "Inputs changed", also when it was chosen by hand on the gas cloud page', wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, chip = (r) => { go(app, 'home'); const s = W.WTS_shell.stale(); return s[r] ? s[r].why : ''; }; W.WTS_gascomp.set({ x: GAS }); set(app, 'leakrate', LEAK); ['leakrate', 'noise', 'h2sroe'].forEach((r) => { go(app, r); take(app, r, r + '_comp'); }); set(app, 'gascloud', { gc_gas: 'well' }); go(app, 'home');
      W.WTS_gascomp.set({ x: SOUR }); app.flush(200); ['leakrate', 'noise', 'h2sroe', 'gascloud'].forEach((r) => assert.match(chip(r), /composition/, r)); go(app, 'gascloud'); app.flush(300); assert.strictEqual(chip('gascloud'), '', 'opened: worked out with the new gas');
      go(app, 'noise'); go(app, 'leakrate'); go(app, 'home'); W.WTS_baseConditions.patm.set(12.5); app.flush(200); ['leakrate', 'gascloud', 'noise'].forEach((r) => assert.match(chip(r), /site atmospheric pressure/, r)); clean(app, assert);
    },
  },
  {
    name: 'XG8 change of well, New, save and open: composition, oil burner, noise, fittings, leak and depths belong to their well; nothing of one well is offered in another', wp: WP, timeout: 120000,
    async run(app, assert) {
      app.flush(5); const W = app.win, ws = W.WTS_wells, P = W.WTS_project, a = ws.list().find((x) => x.active).id, KEEP = { flare: { fl_fuel: 'oil', fb_q: 3210 }, gascloud: { gc_src: 'vent', gc_q: 3.3 }, noise: { ns_s2_kind: 'vent', ns_s2_q: 2.2 }, leakrate: LEAK, welldepth: SURVEY, flowline: { fl_qg: 4.4 } };
      const FIT = 'fl_w1_fit', fit = () => String(W.WTS_pageKit.saved('flowline')[FIT] || ''); W.WTS_gascomp.set({ x: SOUR, name: 'Sour' }); Object.keys(KEEP).forEach((r) => set(app, r, KEEP[r])); set(app, 'flowline', {}); app.el(FIT).value = 'el90l:2;gate:1'; app.el(FIT).dispatchEvent(new W.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(200); W.WTS_pageAutosave.flush(); go(app, 'home'); const f0 = fit(); assert.ok(f0.length > 2, 'fittings are stored: ' + f0);
      const has = (at) => { Object.keys(KEEP).forEach((r) => { go(app, r); Object.keys(KEEP[r]).forEach((k) => assert.strictEqual(String(canon(app, k)), String(KEEP[r][k]), at + ', ' + r + ' ' + k)); }); assert.strictEqual(fit(), f0, at); assert.strictEqual(W.WTS_gascomp.get().name, 'Sour', at); go(app, 'home'); };
      const none = (at) => { assert.strictEqual(W.WTS_gascomp.get(), null, at); [['gascloud', 'gascloud_leakrate'], ['gascloud', 'gascloud_flare'], ['gascloud', 'gascloud_prv'], ['leakrate', 'leakrate_depths'], ['leakrate', 'leakrate_comp'], ['noise', 'noise_flare'], ['noise', 'noise_lines']].forEach(([r, id]) => { go(app, r); assert.ok(row(app, r, id).why, at + ': ' + id + ' is offered'); }); go(app, 'flare'); assert.strictEqual(app.el('fl_fuel').value, 'gas', at); assert.strictEqual(W.WTS_state.leakrate, undefined, at); go(app, 'home'); };
      has('as entered'); ws.create('W2'); app.flush(1000); none('another well'); ws.switchTo(a); app.flush(1000); has('back'); go(app, 'leakrate'); take(app, 'leakrate', 'leakrate_depths'); const h1 = +canon(app, 'lr_H'); undo(app); assert.ok(h1 > 4000 && h1 < 5000, 'height ' + h1);
      ws.create('W3'); app.flush(1000); set(app, 'welldepth', { wdp_md_1: 0, wdp_inc_1: 0, wdp_azi_1: 0, wdp_md_2: 9000, wdp_inc_2: 0, wdp_azi_2: 0 }); set(app, 'leakrate', LEAK); take(app, 'leakrate', 'leakrate_depths'); near(assert, canon(app, 'lr_H'), 5000, 'the survey of this well'); ws.switchTo(a); app.flush(1000); go(app, 'leakrate'); take(app, 'leakrate', 'leakrate_depths'); near(assert, canon(app, 'lr_H'), h1, 'and of the other'); undo(app);
      go(app, 'gascloud'); assert.ok(!row(app, 'gascloud', 'gascloud_leakrate').why, 'worked out from what is stored'); go(app, 'home'); const saved = JSON.parse(JSON.stringify(P.payload({}))); P.new(); app.flush(1500); none('New'); const o = P.loadFromObject(saved, {}); app.flush(1500); if (o && o.then) await o; app.flush(1500); has('Open'); clean(app, assert);
    },
  },
  {
    name: 'XG9 Quick Report: the new pages in the order of the menu; "Final" has them when they were used and says nothing when not; the oil burner under its own title', wp: WP,
    run(app, assert) {
      app.flush(5); const after = (s, l) => { let p = -1; l.forEach((x) => { const i = s.indexOf(x, p + 1); assert.ok(i > p, x + ' in ' + s.slice(0, 700)); p = i; }); }; set(app, 'flareghg', { fe_qg: 6 }); go(app, 'home'); assert.ok(!/Leak Rate|Gas Cloud|gas cloud|Noise and Pipe/.test(pages(app, 'final')), 'not used: not a word');
      set(app, 'noise', { ns_s1_q: 9 }); set(app, 'gascloud', { gc_q: 9 }); set(app, 'flare', { fl_fuel: 'oil' }); set(app, 'welldepth', SURVEY); set(app, 'leakrate', LEAK); go(app, 'home'); after(pages(app, 'all'), ['Leak Rate (Inflow Test)', 'Well Depths', 'Flare Simulation: Oil Burner', 'Flammable Gas Cloud', 'Noise and Pipe Vibration']);
      const f = pages(app, 'final'); after(f, ['Leak test, gas cloud and noise', 'Leak Rate (Inflow Test)', 'Flammable Gas Cloud', 'Noise and Pipe Vibration']); const l = f.match(/Not captured yet: [^.]*/g) || []; assert.ok(!/Leak|Cloud|Noise/.test(l.join())); const m = JSON.stringify(app.win.WTS_reportModel.job({ template: 'final' })); assert.ok(m.indexOf('Flammable Gas Cloud') > 0 && !/Not captured yet: [^"]*(Leak|Cloud|Noise)/.test(m)); clean(app, assert);
    },
  },
];
