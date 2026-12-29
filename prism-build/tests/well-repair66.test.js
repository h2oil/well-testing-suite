// Release 6.6, lane T2, repair after the check of the six well pages. One test per finding (T2-1 … T2-16) and per remark of the lead.
//   WR1  Bottoms Up: an entry that is not right takes the old numbers out of the answers, also after leaving the page; the tab is marked
//   WR2  Bottoms Up: an emptied field with a default gives the value before back; what may be empty says in itself what it stands for
//   WR3  Integrity: a density, packer depth or seal bore that cannot be is refused with its limit; a stored one is named on Well & pipe
//   WR4  Well Kill: every take and the end of it come back with Undo, exact, also in Metric
//   WR5  Chemical & Dosage: Enter after the name goes to the dosage, one product is one row; two removed products come back together
//   WR6  an error stands on the tab of its fields only, that tab is marked; the line of the phone follows the open tab
//   WR7  Integrity: removed steps come back; units behind the two entries of Annulus pressure; the search box finds the columns; a failed check comes first in the tile
//   WR8  Integrity: Undo of a take leaves no line about it; pipes by their names
//   WR9  Well Kill: no green window beside a kill fluid that fractures; one shoe value alone is said
//   WR10 Integrity: a temperature beside a rate counts for nothing and the page says so
'use strict';
const F52 = require('./_v5x-52-shapes.js'), { type } = require('./_ui63-frame.js');
const go = (app, r) => { app.hook.nav('home'); app.flush(10); app.hook.nav(r); app.flush(300); return app.win.WTS_pageKit.get(r); };
const enter = (app, id, v) => { const e = typeof id === 'string' ? app.el(id) : id; type(app, e, v); e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(50); };
const text = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : ''), off = (e) => !e || !!e.closest('.wts-pane-off');
const tile = (app, n) => { const t = app.findAll('.wts-ans > *').find((x) => text(x.firstElementChild || x).indexOf(n) === 0 || text(x).indexOf(n) === 0); if (!t) throw new Error('no tile ' + n + ': ' + app.findAll('.wts-ans > *').map(text).join(' | ')); return text(t.lastElementChild); };
const said = (app) => text(app.win.document.body), undo = (app) => { const b = app.findAll('.wts-msg button').find((x) => text(x) === 'Undo'); if (!b) throw new Error('no Undo: ' + app.findAll('.wts-msg').map(text)); app.click(b); app.flush(50); };
const well = (app, more) => { const r = JSON.parse(JSON.stringify(F52.FIXTURE_RECORD)); if (more) more(r); app.storage.setItem('wts_wellperf_model', JSON.stringify(r)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F52.FIXTURE_SCALARS })); };
const marks = (app, r) => { const P = app.win.WTS_panes.list().find((x) => x.key === r); return Array.from(P.ids).filter((id, i) => { const t = app.findAll('#pgBody .wts-tabs [role=tab]')[i]; return t && t.querySelector('.wts-mk.is-bad'); }).join(' '); };
const val = (app, ids) => ids.map((id) => app.el(id).value).join(' ');
const key = (app, e, k) => { e.dispatchEvent(new app.win.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); app.flush(30); };

module.exports = [
  { name: 'WR1 Bottoms Up: no old number beside an error, on the page and after coming back', wp: 'V66T2R', run(app, assert) {
    const F = go(app, 'bottomsup'); F.tab('circ'); app.flush(20); F.tab('trip'); app.flush(20); F.tab('circ'); app.flush(20); assert.strictEqual(tile(app, 'Pump pressure'), '122.5 psi'); assert.notStrictEqual(tile(app, 'Trip EMW'), '—');
    const four = ['Pump pressure', 'BHP', 'ECD', 'Bottoms-up', 'Trip EMW'];
    enter(app, 'circ_s1_id', '3.6'); assert.ok(/ID must be above 0 and below the OD/.test(text(app.el('circ_res')))); four.forEach((n) => assert.strictEqual(tile(app, n), '—', n)); assert.strictEqual(marks(app, 'bottomsup'), 'circ trip'); assert.throws(() => tile(app, 'Quick time'), /no tile/, '6.6 (w14): Quick time has a volume of its own, its answer stands on its own tab'); F.tab('quick'); app.flush(20); assert.strictEqual(tile(app, 'Quick time'), '7.2 min'); F.tab('circ'); app.flush(20);
    app.flush(1000); go(app, 'bottomsup'); four.forEach((n) => assert.strictEqual(tile(app, n), '—', n + ' after coming back'));
    enter(app, 'circ_s1_id', '2.992'); assert.strictEqual(tile(app, 'Pump pressure'), '122.5 psi'); assert.strictEqual(marks(app, 'bottomsup'), '');
    enter(app, 'circ_s2_md', '12000'); assert.strictEqual(tile(app, 'BHP'), '—', 'a second section that is not complete');
  } },
  { name: 'WR2 Bottoms Up: emptied fields give the value back or say what empty stands for', wp: 'V66T2R', run(app, assert) {
    const F = go(app, 'bottomsup'); F.tab('circ'); app.flush(20);
    [['circ_q', '84', /Circulation rate needs a number/], ['circ_rho', '10', /Fluid density needs a number/], ['circ_mu', '1.5', /Viscosity needs a number/], ['circ_back', '0', /Back pressure needs a number/]].forEach(([id, was, say]) => { enter(app, id, ''); assert.strictEqual(app.el(id).value, was, id); assert.ok(say.test(said(app)), id); });
    enter(app, 'circ_q', '0'); assert.strictEqual(app.el('circ_q').value, '84'); assert.ok(/Circulation rate has to be above 0/.test(said(app)));
    F.tab('trip'); app.flush(20); enter(app, 'circ_vp', ''); assert.strictEqual(app.el('circ_vp').value, '90'); enter(app, 'circ_kc', ''); assert.strictEqual(app.el('circ_kc').value, '0.45'); enter(app, 'circ_kc', '1.4'); assert.strictEqual(app.el('circ_kc').value, '0.45'); assert.ok(/K_c goes from 0 to 1/.test(said(app)));
    F.tab('circ'); app.flush(20); enter(app, 'circ_s1_rough', ''); assert.strictEqual(app.el('circ_s1_rough').value, ''); assert.strictEqual(app.el('circ_s1_rough').placeholder, '0.0018'); assert.ok(/Empty: 0\.0018 in is taken/.test(app.el('circ_s1_rough').title)); assert.strictEqual(tile(app, 'Pump pressure'), '122.5 psi', 'the same as with 0.0018 typed');
    enter(app, 'circ_tvd', ''); assert.strictEqual(app.el('circ_tvd').placeholder, 'as MD'); assert.ok(/vertical/.test(app.el('circ_tvd').title)); assert.ok(app.el('circ_h1_md').title, 'why more hole changes nothing');
  } },
  { name: 'WR3 Integrity: impossible fluids, packer depth and seal bore are refused; a stored one is named', wp: 'V66T2R', run(app, assert) {
    well(app); go(app, 'integrity'); const M = () => app.win.WTS_wp_model.read().integrity;
    [['ig_fl_pk', '99', /99 ppg packer fluid is heavier than any well fluid: check the entry/], ['ig_fl_mud', '60', /60 ppg behind the casing is heavier than any well fluid/], ['ig_pk_md', '20000', /packer at 20,000 ft is below the end of the tubing \([\d,]+ ft\)/], ['ig_pk_bore', '90', /Seal bore 90 in is wider than the inside diameter of the casing there, [\d.]+ in/]].forEach(([id, v, say]) => { const was = app.el(id).value; enter(app, id, v); assert.strictEqual(app.el(id).value, was, id); assert.ok(say.test(said(app)), id + ' says ' + say + ', not: ' + said(app).slice(-300)); });
    enter(app, 'ig_fl_pk', '10'); assert.strictEqual(M().fluids.packer_ppg, 10); assert.strictEqual(text(app.el('ig_out')), '');
    well(app, (r) => { r.integrity.fluids = Object.assign({}, r.integrity.fluids, { packer_ppg: 99 }); }); go(app, 'integrity'); assert.ok(/99 ppg packer fluid is heavier than any well fluid: check the entry\. Worked out with 8\.6 ppg\./.test(text(app.el('ig_res'))), text(app.el('ig_res'))); assert.strictEqual(marks(app, 'integrity').split(' ')[0], '1');
    app.click('ig_tab_6'); app.flush(20); assert.ok(off(app.el('ig_out')), 'on its own tab only'); assert.ok(!/packer_ppg/.test(text(app.el('ig_res'))), 'no key of the program');
  } },
  { name: 'WR4 Well Kill: takes from the drawing and from Nodal Analysis, and their end, come back with Undo', wp: 'V66T2R', run(app, assert) {
    const IDS = ['wk_tvd', 'wk_pmd', 'wk_ptvd', 'wk_tmd', 'wk_bmd', 'wk_pbtd', 'wk_tpmd', 'wk_tub', 'wk_cas', 'wk_path'], W = app.win; well(app); W.WTS_schem.store.write(W.WTS_schem_lib.SAMPLES.a1.build());
    ['imperial', 'metric'].forEach((sys) => {
      go(app, 'wellkill'); W.WTS_units.setSystem('imperial'); app.flush(50); [['wk_tvd', '9955'], ['wk_pmd', '9700'], ['wk_ptvd', '9500'], ['wk_tmd', '10111']].forEach(([i, v]) => enter(app, i, v)); W.WTS_units.setSystem(sys); app.flush(50);
      const was = val(app, IDS), kill = JSON.stringify(W.WTS_state.wellkill.result), S = W.WTS_takeFrom.menu('wellkill'); S.find((x) => x.label === 'Well Schematic').run(); app.flush(50); assert.strictEqual(val(app, IDS), was, 'nothing before the answer'); assert.ok(app.el('wk_take_yes'));
      app.click('wk_take_yes'); app.flush(50); assert.ok(app.el('wk_path').value !== '' && val(app, IDS) !== was, sys + ' taken'); undo(app); assert.strictEqual(val(app, IDS), was, sys + ' back'); assert.strictEqual(JSON.stringify(W.WTS_state.wellkill.result), kill, 'and the numbers'); assert.ok(!/Taken from/.test(text(app.el('wk_take_box'))));
      S.find((x) => x.label === 'Well Schematic').run(); app.click('wk_take_yes'); app.flush(50); const taken = val(app, IDS); app.click('wk_src_clear'); app.flush(50); assert.notStrictEqual(val(app, IDS), taken); undo(app); assert.strictEqual(val(app, IDS), taken, 'the end of the take too'); app.click('wk_src_clear'); app.flush(50);
    });
    W.WTS_units.setSystem('imperial'); app.flush(50); const D = ['wk_dk_pres', 'wk_dk_md', 'wk_dk_tvd', 'wk_dk_d2', 'wk_dk_src'], F = W.WTS_pageKit.get('wellkill'); F.tab('dynamic'); app.check('wk_dk_on', true); app.flush(50); enter(app, 'wk_dk_md', '8800'); enter(app, 'wk_dk_d2', '6'); const d0 = val(app, D);
    W.WTS_takeFrom.menu('wellkill').find((x) => x.label === 'Nodal Analysis').run(); app.flush(50); assert.notStrictEqual(val(app, D), d0); assert.ok(/Path taken from Nodal Analysis/.test(text(app.el('wk_dk_pullmsg')))); undo(app); assert.strictEqual(val(app, D), d0); assert.strictEqual(text(app.el('wk_dk_pullmsg')), ''); assert.strictEqual(app.consoleErrors().length, 0);
  } },
  { name: 'WR5 Chemical & Dosage: one product, one row; two removed products come back with one Undo', wp: 'V66T2R', run(app, assert) {
    go(app, 'chem'); const names = () => app.findAll('#ch_edit [data-k=prod]').map((x) => x.value), p = app.el('ch_prod'), d = app.el('ch_ppm');
    type(app, p, 'Biocide'); key(app, p, 'Enter'); assert.strictEqual(names().length, 3, 'nothing added yet'); assert.strictEqual(app.win.document.activeElement, d, 'on to the dosage'); type(app, d, '200'); key(app, d, 'Enter'); app.flush(50); assert.deepStrictEqual(names(), ['Antifoam', 'Demulsifier', 'Scale Inhibitor', 'Biocide']); assert.strictEqual(app.find('#ch_edit [data-i="3"][data-k="ppm"]').value, '200'); assert.strictEqual(app.win.document.activeElement, p);
    app.win.removeChem(0); app.flush(20); app.win.removeChem(0); app.flush(20); assert.ok(/2 products removed/.test(app.findAll('.wts-msg').map(text).join())); undo(app); assert.deepStrictEqual(names(), ['Antifoam', 'Demulsifier', 'Scale Inhibitor', 'Biocide']);
  } },
  { name: 'WR6 an error stands on the tab of its fields, that tab is marked, the others show their own results', wp: 'V66T2R', run(app, assert) {
    let F = go(app, 'complfluids'); enter(app, 'cmf_cid', '8'); const e = () => app.find('#cmf_cres .val-error'); assert.ok(e() && !off(e())); assert.strictEqual(marks(app, 'complfluids'), 'cement'); F.tab('brine'); app.flush(20); assert.ok(off(e())); assert.ok(!off(app.find('#cmf_bres .rbox')));
    const now = () => app.find('.pgk-now'); assert.ok(/Blend density/.test(text(now())) && /12\.90/.test(text(now())), text(now())); F.tab('rheo'); app.flush(20); assert.ok(off(e()) && /Plastic viscosity/.test(text(now()))); F.tab('cement'); app.flush(20); assert.ok(!off(e()) && /1 entry is not right/.test(text(now()))); enter(app, 'cmf_cid', '6.276'); assert.strictEqual(marks(app, 'complfluids'), ''); assert.ok(/Total slurry/.test(text(now()))); F.tab('brine'); app.flush(20); assert.ok(/Blend density/.test(text(now())), 'the line follows the tab');
    F = go(app, 'wellkill'); enter(app, 'wk_pmd', '12000'); const w = () => app.find('#wk_res .val-error'); assert.ok(w() && !off(w())); assert.ok(/(^| )sheet( |$)/.test(marks(app, 'wellkill')) && !/gradient|brines|dynamic/.test(marks(app, 'wellkill')), marks(app, 'wellkill')); F.tab('gradient'); app.flush(20); assert.ok(off(w())); assert.ok(!off(app.find('#wk_gres .rbox')));
    enter(app, 'wk_glen', '9900'); assert.ok(app.find('#wk_gres .val-error') && !off(app.find('#wk_gres .val-error')) && / ?gradient/.test(marks(app, 'wellkill'))); F.tab('sheet'); app.flush(20); assert.ok(off(app.find('#wk_gres .val-error')) && !off(w()));
  } },
  { name: 'WR7 Integrity: removed steps, units of Annulus pressure, columns in the search box, the failed check first', wp: 'V66T2R', run(app, assert) {
    well(app, (r) => { r.integrity.fluids = Object.assign({}, r.integrity.fluids, { packer_ppg: 25 }); }); go(app, 'integrity'); const W = app.win, S = () => JSON.stringify(W.WTS_wp_model.read().integrity.steps || []), act = (a, i) => { app.click(app.findAll('#ig_root [data-act=' + a + ']')[i || 0]); app.flush(50); };
    const fails = W.WTS_state.integrity.governing.filter((g) => g.verdict === 'fail').sort((a, b) => a.sf / a.df - b.sf / b.df); assert.ok(fails.length > 0, 'the case has a failed check'); const L = { tubEvac: 'Tubing evacuated', evac: 'Full evacuation', test: 'Annulus pressure test', tleak: 'Tubing leak', gts: 'Gas to surface', inj: 'Injection', shut: 'Shut-in on oil' }; assert.strictEqual(tile(app, 'Governing'), L[fails[0].case]);
    app.click('ig_tab_4'); app.flush(20); if (S() === '[]') act('tsf-defaults'); act('tsf-add'); const n = JSON.parse(S()).length; app.change('ig_tsf_s' + (n - 1) + '_thp_psig', '2750'); app.change('ig_tsf_s' + (n - 1) + '_csg_psig', '810'); app.flush(50); const was = S();
    act('tsf-del', n - 1); act('tsf-del', 0); assert.strictEqual(JSON.parse(S()).length, n - 2); undo(app); assert.strictEqual(S(), was, 'both steps, with their values'); assert.strictEqual(app.el('ig_tsf_s' + (n - 1) + '_thp_psig').value, '2750');
    const ct = () => JSON.stringify(W.WTS_wp_model.read().integrity.ct || null); act('wct-open'); app.change('ig_ct_bot', '9000'); app.flush(50); const c1 = ct(); assert.notStrictEqual(c1, 'null'); act('wct-del'); assert.strictEqual(ct(), 'null'); undo(app); assert.strictEqual(ct(), c1, 'the coiled tubing check too');
    app.click('ig_tab_5'); app.flush(20); assert.strictEqual(text(app.el('ig_apb_p0').nextElementSibling), 'psig'); assert.strictEqual(text(app.el('ig_apb_t0').nextElementSibling), '°F'); const C = () => JSON.stringify(W.WTS_wp_model.read().integrity.apb.chain); act('apb-add'); app.change(app.findAll('#ig_apb_chain [id^=ig_apb_v_]').pop().id, '55'); app.flush(50); const c0 = C(); act('apb-del', JSON.parse(c0).length - 1); assert.notStrictEqual(C(), c0); undo(app); assert.strictEqual(C(), c0);
    W.WTS_units.setSystem('metric'); app.flush(50); assert.strictEqual(text(app.el('ig_apb_p0').nextElementSibling), 'kPag'.replace('kPag', W.WTS_units.label('pressureG'))); W.WTS_units.setSystem('imperial'); app.flush(50);
    const names = W.WTS_calcRegistry.integrity.find().reduce((a, x) => a.concat(Array.from(x.names)), []); ['Casing head', 'Tubing head', 'Grade', 'Collapse rating', 'Volume', 'Gas cap volume'].forEach((x) => assert.ok(names.includes(x), x)); W.WTS_calcRegistry.integrity.find().find((x) => x.id === 'ig_r_0_grade').run(); app.flush(30); assert.ok(!off(app.el('ig_r_0_grade')) && app.el('ig_pn_1').style.display !== 'none');
  } },
  { name: 'WR8 Integrity: after Undo of a take nothing is left of it on the page; pipes by their names', wp: 'V66T2R', run(app, assert) {
    well(app); go(app, 'casing'); app.select('ct_tub', app.el('ct_tub').value); app.flush(1000); go(app, 'integrity'); const strings = () => JSON.stringify(app.win.WTS_wp_model.read().well.strings.map((s) => [s.kind, s.od, s.id])), was = strings();
    app.win.WTS_takeFrom.menu('integrity').find((x) => x.label === 'Casing & Tubing').run(); app.flush(50); const m = app.findAll('.wts-msg').map(text).join(); assert.ok(/Strings set from Casing & Tubing: [\d.]+" [\d.]+ lb\/ft, [\d.]+" [\d.]+ lb\/ft/.test(m), m); undo(app); assert.strictEqual(strings(), was); assert.strictEqual(text(app.el('ig_msg')), ''); enter(app, 'ig_fl_pk', '9'); assert.strictEqual(text(app.el('ig_msg')), '');
  } },
  { name: 'WR9 Well Kill: no green window beside a fluid that fractures; one shoe value alone is said', wp: 'V66T2R', run(app, assert) {
    go(app, 'wellkill'); const R = () => text(app.el('wk_res')); assert.ok(/Bullhead window at the start is/.test(R())); enter(app, 'wk_kwo', '20'); assert.ok(/at or above the fracture gradient/.test(R()) && !/Bullhead window at the start is/.test(R())); enter(app, 'wk_kwo', '');
    const say = () => app.findAll('.pgk-say').map(text).join(' '); assert.ok(!/casing shoe is not checked/.test(say())); enter(app, 'wk_sfg', '14'); assert.ok(/The casing shoe is not checked: enter its TVD too/.test(say())); enter(app, 'wk_stvd', '7000'); assert.ok(!/casing shoe is not checked/.test(say())); enter(app, 'wk_sfg', ''); assert.ok(/Shoe fracture gradient must be between/.test(R()), 'the other one alone is an error of the calculation');
  } },
  { name: 'WR10 Integrity: a temperature typed beside a rate counts for nothing and the page says so', wp: 'V66T2R', run(app, assert) {
    well(app, (r) => { r.integrity.steps = [{ id: 'set', kind: 'set', thp_psig: 0, csg_psig: 0 }, { id: 'prod', kind: 'flow', thp_psig: 300, csg_psig: 0, q: 1000 }]; }); go(app, 'integrity'); app.click('ig_tab_4'); app.flush(50); const n = () => text(app.el('ig_tsf_note')), r0 = text(app.el('ig_res_tsf')); assert.strictEqual(n(), '');
    app.change('ig_tsf_s1_tht_F', '140'); app.flush(50); assert.strictEqual(text(app.el('ig_res_tsf')), r0, 'it moves no number'); assert.ok(/^THT is not used in step prod: with a rate/.test(n()), n()); assert.ok(/^Not used/.test(app.el('ig_tsf_s1_tht_F').title)); app.change('ig_tsf_s1_q', ''); app.flush(50); assert.strictEqual(n(), '', 'without a rate it counts'); assert.notStrictEqual(text(app.el('ig_res_tsf')), r0);
  } },
];
