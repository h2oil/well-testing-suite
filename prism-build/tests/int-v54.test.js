// Release 5.4 integration — the seams between lanes 5.4/L1 (engine, model) and 5.4/L2 (page, view, 3D, feeds), which L2 tested against its own
// contract double (tests/_v54-plan-double.js, W0-C7) and L1 tested without the card (docs/V5X-PLAN.md section 5.4 §15, "Integration").
//   I54-1 card → real engine → 5.2 integrity: the Build-hold plan (PL-F1) on the 5.2 fixture well, adopted with the card button, gives
//         σ_b = 4,581.49 psi (PL-B1) on the 7" production casing in the build only through WTS_wp_integrity.loads (XR-2)
//   I54-2 Scan offset wells on the real engine (integration fix of L2-D2: offsets() lists exclusions inline, separation() takes the
//         reference() track): a vertical reference plan with the PL-SF coefficients and uncertainty on, a vertical offset 100 ft east with no
//         uncertainty inputs → SF 1.43 (PL-SF3) marked * UNC_FROM_REF, ⚠ below 1.5 (the active well itself is not listed as "not scanned"); a no-slot well and an MD·TVD-survey well listed with
//         NO_SLOT / TVD_SURVEY; the ladder and the plan view draw the offset
//   I54-3 a plan with a ✗ check (PL-F5 target inside the turn) is refused by "Use the plan as the survey": survey unchanged, no journal entry
//   I54-4 rule V1 through the card on the real datumCheck: an MSL well with a slot datum elevation shows DATUM_MISMATCH ✗; a scan reports
//         an RKB offset with no datum elevation as NO_DATUM
//   I54-5 the card's own editors on the real model cleaner (5.4 integration fixes): a slot north alone keeps the slot (E 0), a curve switched to
//         end angles keeps both (the other from the design), a hold whose length is cleared is not saved (message, leg kept), typed uncertainty
//         coefficients reach plan.unc with L1's keys and give an SF in the scan; uncertainty on without coefficients shows UNC_INPUTS
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-54-shapes.js'));
const F52 = require(path.join(__dirname, '_v5x-52-shapes.js'));

const WP = 'V54INT';
const J = (o) => JSON.parse(JSON.stringify(o));
const F1 = F.PL_F1_buildHold;
const UNC = { sigSurf_ft: 0, misalign_deg: 0.2, azi_deg: 0, depthScale: 0.001, k: 2 };     // the PL-SF user inputs (not paper values)
const open = (app) => { app.hook.nav('home'); app.flush(10); app.hook.nav('wellperf'); app.flush(80); if (!app.el('wp_root')) throw new Error('wellperf did not render'); };
const act = (app, a) => { const b = app.find('[data-act="' + a + '"]'); if (!b) throw new Error('no button ' + a); app.click(b); app.flush(60); };
const rbox = (app) => (app.el('wpv_pl_rbox') || { textContent: '' }).textContent;
const M = (app) => app.win.WTS_wp_model.read();
const datumAt = (app) => { const w = M(app).well; return { datum: w.datum || 'RKB', datumOffset_ft: Number.isFinite(w.datumOffset_ft) ? w.datumOffset_ft : null }; };
const put = (app, plan) => { const r = app.win.WTS_wp_model.write(app.toWin({ plan })); app.flush(60); if (!r.ok) throw new Error('write ' + JSON.stringify(r)); };
const PLAN_F1 = (app) => ({ v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: F1.input.kopMd }, { type: 'toTarget', target: 'T1', dls: F1.input.bur }],
  targets: [Object.assign({ label: 'T1' }, F1.input.target)], datumAt: datumAt(app), slot: null, unc: null, adopted: null });
const built = (W, assert) => assert.ok(W.WTS_wp_plan && !W.WTS_wp_plan.NOT_BUILT && !W.WTS_wp_plan.DOUBLE && typeof W.WTS_wp_plan.reference === 'function', 'the 5.4/L1 engine is built (no stub, no double)');

module.exports = [
  {
    name: 'I54-1 card → engine → 5.2 loads: PL-F1 adopted on the 5.2 fixture well gives σ_b 4,581.49 psi on the 7" casing in the build only',
    wp: WP,
    run(app, assert) {
      const W = app.win; built(W, assert);
      app.storage.setItem('wts_wellperf_model', JSON.stringify(F52.FIXTURE_RECORD));
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F52.FIXTURE_SCALARS }));
      open(app);
      const I = W.WTS_wp_integrity, L0 = I.loads(M(app), { solve: false });
      assert.ok(L0.ok && L0.cases.every((c) => c.pts.every((x) => x.sb === 0)), 'no bending before the plan');
      put(app, PLAN_F1(app));
      assert.ok(app.el('wpv_pl_card') && /Well path plan/.test(app.el('wpv_pl_card').textContent), 'the card is live on step ③');
      act(app, 'wpv_pl_adopt');
      const m = M(app);
      assert.ok(m.plan && m.plan.adopted && m.well.survey.length > 10 && m.well.survey[0].length === 3, 'adopted through the card: ' + (app.el('wpv_pl_msg') || {}).textContent);
      const L = I.loads(m, { solve: false });
      assert.ok(L.ok && L.warnings.some((x) => x.code === 'BENDING_ON'), 'bending on (O52-7)');
      const tl = L.cases.find((c) => c.id === 'tleak' && /^casing/.test(c.string));
      assert.ok(tl, 'tubing-leak case on the production casing');
      const inB = tl.pts.filter((x) => x.md > F1.input.kopMd + 1 && x.md < F1.eob.md - 1), out = tl.pts.filter((x) => x.md < F1.input.kopMd - 1 || x.md > F1.eob.md + 101);
      assert.ok(inB.length >= 1, 'points in the build');
      inB.forEach((x) => assert.ok(Math.abs(x.sb - F.PL_B1_bending.casing7in_dls3) < 0.05, 'σ_b at ' + x.md + ': ' + x.sb));
      out.forEach((x) => assert.ok(x.sb < 1, 'no bending at ' + x.md + ': ' + x.sb));
      const b = W.WTS_wp_plan.bendingAt(m, 2500, 7);
      assert.ok(b.ok && Math.abs(b.sigma_psi - I.bendingStress(7, 3)) < 0.05, 'bendingAt = bendingStress(7, 3): ' + JSON.stringify(b));
    },
  },
  {
    name: 'I54-2 scan on the real engine: SF 1.43 to a vertical offset with UNC_FROM_REF (PL-SF3), NO_SLOT / TVD_SURVEY listed, ladder and plan view draw it',
    wp: WP,
    run(app, assert) {
      const W = app.win; built(W, assert);
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      W.WTS_wp_model.write(app.toWin({ survey: [] })); app.flush(40);
      put(app, { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: 5000 }], targets: [], datumAt: datumAt(app), slot: { n_ft: 0, e_ft: 0, datumElev_ft: 80 }, unc: J(UNC), adopted: null });
      const u = app.el('wp_pl_unc'); assert.ok(u, 'the uncertainty box'); u.checked = true; app.fire(u, 'change'); app.flush(60);
      const offRec = (slot, survey) => ({ v: 1, survey: survey || [], strings: [], restrictions: [], geo: [], flowline: [], plan: { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [], targets: [], datumAt: { datum: 'RKB', datumOffset_ft: null }, slot, unc: null, adopted: null } });
      const keys = (m, pg) => ({ wts_wellperf_model: JSON.stringify(m), wts_page_wellperf: JSON.stringify({ f: pg }) });
      W.WTS_wellperf_ext.plan._test.wells(app.toWin([
        { id: 'w1', name: 'This well', active: true, keys: {} },
        { id: 'w2', name: 'Offset A', keys: keys(offRec({ n_ft: 0, e_ft: 100, datumElev_ft: 80 }), { wp_midPerf: '5000' }) },
        { id: 'w3', name: 'No slot', keys: keys({ v: 1, survey: [] }, { wp_midPerf: '6000' }) },
        { id: 'w4', name: 'TVD only', keys: keys(offRec({ n_ft: 500, e_ft: 0, datumElev_ft: 80 }, [[0, 0], [5000, 4900]]), { wp_midPerf: '5000' }) }]));
      act(app, 'wpv_pl_scan');
      const S = W.WTS_wellperf_ext.plan._test.state(), t = rbox(app);
      assert.ok(S.scan && S.scan.ok, 'scan ok: ' + JSON.stringify(S.scan && S.scan.errors));
      const row = S.scan.sep.rows.find((x) => x.id === 'w2');
      assert.ok(row && Math.abs(row.ccMin_ft - 100) < 0.01, 'centre-to-centre 100 ft: ' + (row && row.ccMin_ft));
      assert.ok(Math.abs(row.sfMin - F.PL_SF.SF3_verticalNoSurveyNoUnc.at5000) < 2e-3 && row.uncFrom === 'ref', 'SF ' + row.sfMin + ' from the reference coefficients');
      const tw = t.slice(t.indexOf('Offset wells'), t.indexOf('Offset wells') + 220);
      assert.ok(/Offset A \*100/.test(tw) && /1\.43⚠ below 1\.5/.test(tw) && !/This well not scanned/.test(t), 'table row: ' + tw);
      assert.ok(/UNC_FROM_REF/.test(t), 'UNC_FROM_REF note');
      assert.ok(/No slot not scanned: NO_SLOT/.test(t) && /TVD only not scanned: TVD_SURVEY/.test(t), 'exclusions listed');
      assert.ok(!S.scan.sep.rows.some((x) => x.excluded), 'no excluded row in the table');
      assert.strictEqual(app.el('wpv_pl_cv')._wp.spec.key, 'wpv_pl_ladder', 'the ladder view');
      assert.ok(app.el('wpv_pl_cv')._wp.spec.series.length === 1 && app.el('wpv_pl_cv')._wp.spec.series[0].pts.length > 10, 'one ladder line');
      app.click(app.find('[data-act="wpv_pl_tab"][data-tab3="plan"]')); app.flush(20);
      const ser = app.el('wpv_pl_cv')._wp.spec.series.find((s) => s.key === 'off0');
      assert.ok(ser && ser.pts.length === 2 && Math.abs(ser.pts[0][0] - 100) < 1e-9 && Math.abs(ser.pts[0][1]) < 1e-9, 'the offset drawn at 100 ft east on the plan view: ' + JSON.stringify(ser && ser.pts));
    },
  },
  {
    name: 'I54-3 a plan with a ✗ check (PL-F5 target inside the turn) is not used as the survey: survey unchanged, no journal entry',
    wp: WP,
    run(app, assert) {
      const W = app.win, f5 = F.PL_F5_insideTurn; built(W, assert);
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      const sv0 = J(M(app).well.survey), nA = (W.WTS_audit.list() || []).length;
      put(app, { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: f5.kopMd }, { type: 'toTarget', target: 'T', dls: f5.bur }],
        targets: [{ id: 'T', label: 'T', n_ft: f5.b, e_ft: 0, tvd_ft: f5.kopMd + f5.a, r_ft: 0 }], datumAt: datumAt(app), slot: null, unc: null, adopted: null });
      assert.ok(/TARGET_INSIDE_TURN/.test(rbox(app)) && /16[.,]85/.test(rbox(app)), 'the ✗ check with the DLS needed: ' + rbox(app).slice(0, 300));
      act(app, 'wpv_pl_adopt');
      assert.deepStrictEqual(J(M(app).well.survey), sv0, 'survey unchanged');
      assert.ok(!M(app).plan.adopted, 'not adopted');
      assert.ok(/✗/.test(app.el('wpv_pl_msg').textContent), 'refusal shown: ' + app.el('wpv_pl_msg').textContent);
      assert.strictEqual((W.WTS_audit.list() || []).length, nA, 'no journal entry');
    },
  },
  {
    name: 'I54-4 rule V1 on the real datumCheck: MSL with a slot datum elevation → DATUM_MISMATCH ✗ in the card; an RKB offset without an elevation → NO_DATUM in the scan',
    wp: WP,
    run(app, assert) {
      const W = app.win; built(W, assert);
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      const p = PLAN_F1(app); p.slot = { n_ft: 0, e_ft: 0, datumElev_ft: 80 }; put(app, p);
      assert.ok(!/DATUM_/.test(rbox(app)), 'no datum line with RKB + elevation');
      const off = { v: 1, survey: [], strings: [], restrictions: [], geo: [], flowline: [], plan: { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [], targets: [], datumAt: { datum: 'RKB', datumOffset_ft: null }, slot: { n_ft: 0, e_ft: 300 }, unc: null, adopted: null } };
      W.WTS_wellperf_ext.plan._test.wells(app.toWin([
        { id: 'w1', name: 'This well', active: true, keys: {} },
        { id: 'w2', name: 'No elevation', keys: { wts_wellperf_model: JSON.stringify(off), wts_page_wellperf: JSON.stringify({ f: { wp_midPerf: '5000' } }) } }]));
      act(app, 'wpv_pl_scan');
      assert.ok(/No elevation not scanned: NO_DATUM/.test(rbox(app)), 'NO_DATUM: ' + rbox(app).slice(rbox(app).indexOf('Offset wells'), rbox(app).indexOf('Offset wells') + 200));
      const d = W.WTS_wp_plan.datumCheck(J(Object.assign({}, M(app), { well: Object.assign({}, M(app).well, { datum: 'MSL' }) })));
      assert.ok(d.codes.some((c) => c.code === 'DATUM_MISMATCH' && c.sev === 'error'), 'datumCheck: DATUM_MISMATCH');
      const e = app.el('wp_datum'); assert.ok(e, 'the datum select'); e.value = 'MSL'; app.fire(e, 'change'); app.flush(80);
      assert.ok(/DATUM_MISMATCH/.test(rbox(app)) && /✗/.test(rbox(app)), 'the card shows DATUM_MISMATCH ✗: ' + rbox(app).slice(0, 300));
    },
  },
  {
    name: 'I54-5 card editors on the real model: slot N alone kept, curve end angles both kept, cleared hold length not saved, typed uncertainty → SF; UNC_INPUTS without coefficients',
    wp: WP,
    run(app, assert) {
      const W = app.win; built(W, assert);
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      W.WTS_wp_model.write(app.toWin({ survey: [] })); app.flush(40);
      act(app, 'wpv_pl_tpl_bh');
      const set = (id, v) => { const e = app.el(id); if (!e) throw new Error('no #' + id); e.value = String(v); app.fire(e, 'change'); app.flush(60); };
      set('wpv_pl_slotn', 10);
      let pl = M(app).plan;
      assert.ok(pl.slot && pl.slot.n_ft === 10 && pl.slot.e_ft === 0, 'slot kept with E 0: ' + JSON.stringify(pl.slot));
      set('wpv_pl_elev', 80);
      assert.strictEqual(M(app).plan.slot.datumElev_ft, 80, 'datum elevation kept');
      const nL = M(app).plan.legs.length;
      app.click(app.find('[data-act="wpv_pl_leg_add"][data-leg="curve"]')); app.flush(60);
      assert.strictEqual(M(app).plan.legs.length, nL + 1, 'curve added');
      set('wpv_pl_l' + nL + '_toInc', 40);
      pl = M(app).plan; const c = pl.legs[nL];
      assert.ok(c && c.type === 'curve' && c.toInc === 40 && Number.isFinite(c.toAzi), 'curve with both end angles: ' + JSON.stringify(c));
      set('wpv_pl_l0_toMd', '');
      assert.strictEqual(M(app).plan.legs.length, nL + 1, 'the hold is kept');
      assert.ok(/Not saved: leg 1 is incomplete/.test(app.el('wpv_pl_msg').textContent), 'message: ' + app.el('wpv_pl_msg').textContent);
      act(app, 'wpv_pl_leg_del');
      const u = app.el('wp_pl_unc'); u.checked = true; app.fire(u, 'change'); app.flush(60);
      W.WTS_wellperf_ext.plan._test.wells(app.toWin([{ id: 'w1', name: 'This well', active: true, keys: {} },
        { id: 'w2', name: 'Offset A', keys: { wts_wellperf_model: JSON.stringify({ v: 1, survey: [], strings: [], restrictions: [], geo: [], flowline: [], plan: { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [], targets: [], datumAt: { datum: 'RKB', datumOffset_ft: null }, slot: { n_ft: 10, e_ft: 100, datumElev_ft: 80 }, unc: null, adopted: null } }), wts_page_wellperf: JSON.stringify({ f: { wp_midPerf: '5000' } }) } }]));
      act(app, 'wpv_pl_scan');
      assert.ok(/UNC_INPUTS/.test(rbox(app)) && /centre-to-centre only/.test(rbox(app)), 'UNC_INPUTS without coefficients: ' + rbox(app).slice(rbox(app).indexOf('Offset wells'), rbox(app).indexOf('Offset wells') + 300));
      [['sigSurf_ft', 0], ['misalign_deg', 0.2], ['azi_deg', 0], ['depthScale', 0.001], ['k', 2]].forEach(([k, v]) => set('wpv_pl_u_' + k, v));
      assert.deepStrictEqual(J(M(app).plan.unc), UNC, 'plan.unc with the engine keys');
      act(app, 'wpv_pl_scan');
      const row = W.WTS_wellperf_ext.plan._test.state().scan.sep.rows.find((x) => x.id === 'w2');
      assert.ok(row && Number.isFinite(row.sfMin) && row.uncFrom === 'ref' && !/UNC_INPUTS/.test(rbox(app)), 'SF from the typed coefficients: ' + (row && row.sfMin));
    },
  },
];
