// Release 5.4 lane 5.4/L2 — the "Well path plan" card on Well Performance step ③ (prism-build/49-calc-wp-planui.js, WTS_wellperf_ext.plan;
// docs/V5X-PLAN.md section 5.4 §3.3, §8; Wave-0 W0-C2 ids wpv_pl_* + data-no-persist, W0-C3 audit text, W0-C4 M.plan present only with the key).
// The engine and the model side come from the lane contract double tests/_v54-plan-double.js while the 5.4/L1 files are not merged (W0-C7);
// the assertions use only frozen fields and fixture values (PL-F1), so they run unchanged on the L1 engine.
//
//   PG1 mount on step ③ only: without a plan an .rp-skip / data-no-persist card with the summary and the two template buttons and no id'd
//       control; stepHtml(n ≠ 3) null; nothing in #wp_res; with the engine stub (NOT_BUILT) nothing at all
//   PG2 templates: Build-hold / S-well write M.plan (templates.buildHold / sWell legs, target T1, datumAt from the well); the card then shows the
//       wp_pl_* controls, the editors and the views; the rbox "Well path plan" in #wp_res
//   PG3 PL-F1 through the card: TD 9,638 ft MD / 9,000 ft TVD, maximum DLS 3; wp_pl_dlsMax 2.5 → DLS_OVER ⚠ over 2,000–2,816 ft MD; a leg edit
//       (BUR 4) re-designs through the model
//   PG4 a pointXY drag on the plan view re-designs live (the model is not written during the move) and writes the target at the end of the drag
//   PG5 "Use the plan as the survey": confirm with a survey, one write of survey + plan.adopted, audit entry kind 'well' (W0-C3 text), chip
//       "survey = plan", MD · Inc · Azi table re-rendered; Undo restores the rows bit for bit with its own audit entry; an edit → "edited" chip
//   PG6 PLAN_SHORT: a mid-perforation below the plan TD warns in the confirm and the message; a refused confirm changes nothing
//   PG7 Compare survey to plan (0 after adopting; > 0 for a different survey); scan offset wells with injected wells: centre-to-centre 100 ft to
//       a vertical offset with no survey, NO_SLOT exclusion listed, the screening label, the Ladder tab
//   PG8 datum: DATUM_CHANGED ⚠ after wp_datumOff changes, "Keep targets in place" shifts the target TVD and rewrites datumAt; DATUM_MISMATCH ✗
//   PG9 Metric and decimal comma: lengths in m, DLS also in °/30 m; numbers with a decimal comma; a Metric target edit is stored in ft
//   PG10 report and autosave: collectPageReport carries the rbox and the wp_pl_* inputs; wts_page_wellperf keeps wp_pl_* and no wpv_pl_*;
//        marks() EOB ticks and targets() reach the schematic after adopting
//   PG11 a keyboard nudge of a target is written at once (a blur sends no 'end'), and the card stays live (a later scalar edit re-designs)
//   PG12 3D after leaving the page and coming back: the old view is disposed (no stale handle), Show 3D mounts a new one into the new host
//   PG13 Metric: wp_pl_step / wp_pl_od are tagged by the page (UNITS), so after a reload in Metric the canonical 100 ft step stays 100 ft (shown
//        as 30.48 m) and a typed 15 m is stored as 49.21 ft
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-54-shapes.js'));
const Dbl = require(path.join(__dirname, '_v54-plan-double.js'));

const WP = 'V54L2';
const OPTS = (x) => Dbl.opts(Object.assign({ silentBuild: true }, x || {}));
const J = (o) => JSON.parse(JSON.stringify(o));
const open = (app) => { app.hook.nav('home'); app.flush(10); app.hook.nav('wellperf'); app.flush(80); if (!app.el('wp_root')) throw new Error('wellperf did not render'); };
const chg = (app, id, v) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (e.type === 'checkbox') e.checked = !!v; else e.value = String(v); app.fire(e, 'change'); app.flush(40); };
const act = (app, a) => { const b = app.find('[data-act="' + a + '"]'); if (!b) throw new Error('no button ' + a); app.click(b); app.flush(60); };
const F1 = F.PL_F1_buildHold;
const PLAN_F1 = () => ({ v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: F1.input.kopMd }, { type: 'toTarget', target: 'T1', dls: F1.input.bur }],
  targets: [Object.assign({ label: 'T1' }, F1.input.target)], datumAt: null, slot: null, unc: null, adopted: null });
const put = (app, plan) => { if (!plan.datumAt || plan.datumAt.auto) { const w = app.win.WTS_wp_model.read().well; plan.datumAt = { datum: w.datum || 'RKB', datumOffset_ft: Number.isFinite(w.datumOffset_ft) ? w.datumOffset_ft : null }; } const r = app.win.WTS_wp_model.write(app.toWin({ plan })); app.flush(60); if (!r.ok) throw new Error('write ' + JSON.stringify(r)); };
const rbox = (app) => (app.el('wpv_pl_rbox') || { textContent: '' }).textContent;
const M = (app) => app.win.WTS_wp_model.read();

module.exports = [
  {
    name: 'PG1 mount on step ③ only: the no-plan card (rp-skip, data-no-persist, summary + two templates, no id\'d control); nothing in #wp_res; inert with the engine stub',
    wp: WP, opts: OPTS(),
    run(app, assert, ctx) {
      open(app);
      const card = app.el('wpv_pl_card');
      assert.ok(card && card.closest('#wp_step_3'), 'card on step ③');
      assert.ok(card.classList.contains('rp-skip') && card.hasAttribute('data-no-persist'), 'rp-skip + data-no-persist');
      assert.ok(/No plan — start from Build-hold or S-well/.test(card.textContent), 'summary line');
      assert.ok(app.find('#wpv_pl_card [data-act="wpv_pl_tpl_bh"]') && app.find('#wpv_pl_card [data-act="wpv_pl_tpl_s"]'), 'two template buttons');
      assert.strictEqual(app.findAll('#wpv_pl_card [id]').length, 0, 'no id\'d control in the no-plan card');
      assert.strictEqual(app.findAll('#wp_res [id^="wpv_pl"]').length, 0, 'nothing in #wp_res');
      const X = app.win.WTS_wellperf_ext.plan;
      [1, 2, 4, 5, 6, 7].forEach((n) => assert.strictEqual(X.stepHtml(n), null, 'stepHtml(' + n + ')'));
      assert.strictEqual(X.resHtml(), '', 'resHtml "" without a plan');
      // the shipped engine stub (NOT_BUILT): the card renders nothing at all
      const a = ctx.loadApp({ fromSources: true, silentBuild: true, sourceOverrides: { '49-calc-wp-model.js': Dbl.overrides()['49-calc-wp-model.js'] || require('fs').readFileSync(path.join(__dirname, '..', '49-calc-wp-model.js'), 'utf8') } });
      try { open(a); assert.ok(a.win.WTS_wp_plan.NOT_BUILT || !Dbl.engineIsStub(), 'stub engine'); if (a.win.WTS_wp_plan.NOT_BUILT) assert.ok(!a.el('wpv_pl_card'), 'no card with the engine stub'); } finally { if (a.dispose) a.dispose(); }
    },
  },
  {
    name: 'PG2 templates write M.plan (Build-hold / S-well legs, T1, datumAt); the card shows wp_pl_* controls, editors, views; the rbox in #wp_res',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      act(app, 'wpv_pl_tpl_bh');
      let pl = J(M(app).plan);
      assert.ok(pl && pl.v === 1, 'M.plan written');
      assert.deepStrictEqual(pl.legs.map((l) => l.type), ['hold', 'toTarget'], 'build-hold legs');
      assert.strictEqual(pl.legs[1].target, 'T1'); assert.strictEqual(pl.legs[1].dls, 3);
      assert.ok(pl.targets.length === 1 && pl.targets[0].id === 'T1' && pl.targets[0].tvd_ft > 0, 'target T1');
      assert.deepStrictEqual(pl.datumAt, { datum: M(app).well.datum || 'RKB', datumOffset_ft: M(app).well.datumOffset_ft == null ? null : M(app).well.datumOffset_ft }, 'datumAt = the well datum');
      ['wp_pl_step', 'wp_pl_dlsMax', 'wp_pl_dlsEquip', 'wp_pl_vsAzi', 'wp_pl_od', 'wp_pl_unc', 'wp_pl_allWells', 'wp_pl_sfWarn'].forEach((id) => assert.ok(app.el(id), id));
      assert.ok(!app.el('wp_pl_step').closest('[data-no-persist]'), 'wp_pl_* outside data-no-persist');
      assert.ok(app.el('wpv_pl_t0_tvd_ft').closest('[data-no-persist]'), 'the editors inside data-no-persist');
      assert.ok(app.el('wpv_pl_cv') && app.canvasLog('wpv_pl_cv', 'stroke').length > 0, 'plan view drawn');
      assert.ok(app.el('wpv_pl_rbox') && app.el('wpv_pl_rbox').closest('#wp_res'), 'rbox inside #wp_res');
      assert.ok(/Plan TD/.test(rbox(app)) && /Maximum DLS/.test(rbox(app)), 'rbox rows');
      act(app, 'wpv_pl_clear'); assert.ok(!M(app).plan, 'Remove the plan');
      act(app, 'wpv_pl_tpl_s');
      pl = J(M(app).plan);
      assert.deepStrictEqual(pl.legs.map((l) => l.type), ['hold', 'sTarget'], 'S-well legs');
      assert.ok(pl.legs[1].dropDls === 2 && pl.legs[1].incEnd === 0, 'drop 2 °/100 ft to 0°');
      assert.ok(/✓ The plan reaches its targets/.test(rbox(app)), 'the S-well template hits its target: ' + rbox(app).slice(0, 300));
    },
  },
  {
    name: 'PG3 PL-F1 through the card: TD 9,638 ft MD / 9,000 ft TVD, max DLS 3; wp_pl_dlsMax 2.5 → DLS_OVER over 2,000–2,816 ft; a BUR edit re-designs',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app); put(app, PLAN_F1());
      const X = app.win.WTS_wellperf_ext.plan, D = X._test.state().D;
      assert.ok(Math.abs(D.tdMd - F1.td.md) <= F.TOL.closed && Math.abs(D.tdTvd - F1.td.tvd) <= F.TOL.closed, 'design TD ' + D.tdMd + ' / ' + D.tdTvd);
      const t = rbox(app);
      assert.ok(/9,638 ft MD · 9,000 ft TVD below RKB/.test(t), 'TD row: ' + t.slice(0, 200));
      assert.ok(/Maximum DLS3 °\/100 ft/.test(t), 'max DLS 3');
      assert.ok(/✓ The plan reaches its targets/.test(t), 'no check');
      chg(app, 'wp_pl_dlsMax', 2.5);
      assert.strictEqual(app.win.WTS_wellperf_page.ui().ST.M.planOpts.dlsMax, 2.5, 'planOpts.dlsMax from the page scalar');
      const t2 = rbox(app);
      assert.ok(/⚠ DLS_OVER: DLS above the limit — 3 °\/100 ft against 2\.5 between 2,000 ft and 2,816 ft MD/.test(t2), 'DLS_OVER: ' + t2);
      chg(app, 'wpv_pl_l1_dls', 4);
      assert.strictEqual(M(app).plan.legs[1].dls, 4, 'leg edit written to M.plan');
      const D2 = X._test.state().D;
      assert.ok(D2.tdMd < F1.td.md && Math.abs(D2.maxDls - 4) < 1e-9, 're-designed with BUR 4: TD ' + D2.tdMd);
    },
  },
  {
    name: 'PG4 a pointXY drag on the plan view re-designs live without a model write and writes the target at the end of the drag',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app); put(app, PLAN_F1());
      const X = app.win.WTS_wellperf_ext.plan, cv = app.el('wpv_pl_cv');
      const sp = cv._wp.spec, hi = sp.handles.findIndex((h) => h.key === 't:T1'), h = cv._wp.handleHits.find((q) => q.i === hi);
      assert.ok(sp.equalScale === true && sp.handles[hi].kind === 'pointXY', 'equalScale view with a pointXY target handle');
      const A = cv._wpAxes, r = cv.getBoundingClientRect(), sx = (r.width || A.w) / A.w, sy = (r.height || A.h) / A.h;
      const pe = (type, x, y) => cv.dispatchEvent(new app.win.PointerEvent(type, { bubbles: true, clientX: r.left + x * sx, clientY: r.top + y * sy, pointerId: 5 }));
      const td0 = X._test.state().D.tdMd, n0 = J(M(app).plan.targets[0]);
      pe('pointerdown', h.x, h.y); pe('pointermove', h.x + 30, h.y + 20);
      const td1 = X._test.state().D.tdMd;
      assert.ok(Math.abs(td1 - td0) > 1, 'live re-design: TD ' + td0 + ' → ' + td1);
      assert.deepStrictEqual(J(M(app).plan.targets[0]), n0, 'no model write during the move');
      pe('pointerup', h.x + 30, h.y + 20); app.flush(60);
      const T = M(app).plan.targets[0];
      assert.ok(T.e_ft > n0.e_ft && T.n_ft < n0.n_ft, 'target moved east and south: ' + T.n_ft + ' / ' + T.e_ft);
      assert.strictEqual(T.tvd_ft, n0.tvd_ft, 'plan-view drag keeps TVD');
      // the section view: displacement / TVD, the azimuth from the slot kept
      app.click(app.find('[data-act="wpv_pl_tab"][data-tab3="sec"]')); app.flush(20);
      const c2 = app.el('wpv_pl_cv'), sp2 = c2._wp.spec, h2 = c2._wp.handleHits.find((q) => q.i === sp2.handles.findIndex((x) => x.key === 't:T1'));
      assert.ok(sp2.y.invert && sp2.equalScale, 'section: TVD down, equal scale');
      const A2 = c2._wpAxes, r2 = c2.getBoundingClientRect(), s2x = (r2.width || A2.w) / A2.w, s2y = (r2.height || A2.h) / A2.h;
      const pe2 = (type, x, y) => c2.dispatchEvent(new app.win.PointerEvent(type, { bubbles: true, clientX: r2.left + x * s2x, clientY: r2.top + y * s2y, pointerId: 6 }));
      const az0 = Math.atan2(T.e_ft, T.n_ft);
      pe2('pointerdown', h2.x, h2.y); pe2('pointermove', h2.x, h2.y + 25); pe2('pointerup', h2.x, h2.y + 25); app.flush(60);
      const T2 = M(app).plan.targets[0];
      assert.ok(T2.tvd_ft > T.tvd_ft, 'deeper: ' + T2.tvd_ft);
      assert.ok(Math.abs(Math.atan2(T2.e_ft, T2.n_ft) - az0) < 1e-9, 'azimuth from the slot kept');
    },
  },
  {
    name: 'PG5 adopt: confirm, one write, audit kind well (W0-C3), chip, MD·Inc·Azi table; Undo restores the rows with its own entry; an edit → "edited" chip',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      const W = app.win, sv0 = J(M(app).well.survey);
      assert.ok(sv0.length > 0, 'the example has a survey');
      put(app, PLAN_F1());
      const evs = []; W.document.addEventListener('wts:wellperf-model-changed', (e) => evs.push(J(e.detail.keys)));
      const nA = (W.WTS_audit.list() || []).length;
      act(app, 'wpv_pl_adopt');
      assert.ok(app.dialogs.some((d) => d.type === 'confirm' && /Replace the current survey/.test(d.message)), 'confirm with a survey');
      assert.deepStrictEqual(evs, [['survey', 'plan']], 'one write of survey + plan');
      const m1 = M(app), sv1 = J(m1.well.survey), D = W.WTS_wellperf_ext.plan._test.state().D;
      assert.ok(sv1.length > 10 && sv1[0].length === 3, 'MD · Inc · Azi rows: ' + sv1.length);
      assert.ok(Math.abs(sv1[sv1.length - 1][0] - F1.td.md) < F.TOL.roundTrip, 'last row at the plan TD (adopted rows are rounded to 0.001 ft, 5.4/L1 record): ' + sv1[sv1.length - 1][0]);
      assert.ok(m1.plan.adopted && m1.plan.adopted.n === sv1.length && /^[0-9a-f]{16}$/.test(m1.plan.adopted.hash16) && /^[0-9a-f]{16}$/.test(m1.plan.adopted.prevHash16), 'plan.adopted');
      const au = W.WTS_audit.list().slice(nA);
      assert.strictEqual(au.length, 1, 'one journal entry');
      assert.strictEqual(au[0].kind, 'well'); assert.strictEqual(au[0].route, 'wellperf');
      assert.ok(new RegExp("^Well '.+' \\(.+\\): survey replaced by plan " + m1.plan.adopted.hash16.slice(0, 8) + ' \\(' + sv1.length + ' stations\\)$').test(au[0].text), au[0].text);
      assert.strictEqual(app.el('wpv_pl_chip').textContent, 'survey = plan');
      assert.strictEqual(app.findAll('#wp_tbl_survey tbody tr').length, sv1.length, 'survey table re-rendered');
      assert.ok(app.find('#wp_svmode [data-m="mdinc"]').classList.contains('on'), 'MD · Inc · Azi form');
      assert.ok(D && D.ok, 'design ok');
      act(app, 'wpv_pl_undo');
      assert.deepStrictEqual(J(M(app).well.survey), sv0, 'Undo restores the previous rows bit for bit');
      assert.strictEqual(M(app).plan.adopted, null, 'adopted cleared');
      const au2 = W.WTS_audit.list().slice(nA);
      assert.ok(au2.length === 2 && /: survey restored [0-9a-f]{8}$/.test(au2[1].text) && au2[1].kind === 'well', 'undo entry: ' + au2[1].text);
      assert.ok(!app.find('[data-act="wpv_pl_undo"]'), 'Undo used once');
      act(app, 'wpv_pl_adopt');
      const sv2 = J(M(app).well.survey); sv2[3][1] += 0.5;
      W.WTS_wp_model.write(app.toWin({ survey: sv2 })); app.flush(60);
      assert.strictEqual(app.el('wpv_pl_chip').textContent, 'survey edited since the plan was used');
    },
  },
  {
    name: 'PG6 PLAN_SHORT: a mid-perforation below the plan TD warns in the confirm and the message; a refused confirm changes nothing',
    wp: WP, opts: OPTS({ confirm: false }),
    run(app, assert) {
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      put(app, PLAN_F1());
      chg(app, 'wp_midPerf', 9900);
      const sv0 = J(M(app).well.survey);
      act(app, 'wpv_pl_adopt');
      const d = app.dialogs.filter((x) => x.type === 'confirm').pop();
      assert.ok(d && /PLAN_SHORT: the plan ends at 9,638 ft MD, above .*mid-perforation 9,900 ft/.test(d.message), 'confirm names PLAN_SHORT: ' + (d && d.message));
      assert.deepStrictEqual(J(M(app).well.survey), sv0, 'refused → survey unchanged');
      assert.ok(/The survey was not changed/.test(app.el('wpv_pl_msg').textContent), 'message');
    },
  },
  {
    name: 'PG7 compare (0 after adopting, > 0 otherwise); scan with injected wells: 100 ft to a vertical offset, NO_SLOT listed, screening label, Ladder tab',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      put(app, PLAN_F1());
      act(app, 'wpv_pl_cmp');
      const S = app.win.WTS_wellperf_ext.plan._test.state();
      assert.ok(S.cmp && S.cmp.n > 0 && S.cmp.max > 100, 'the example survey differs from the plan: ' + JSON.stringify(S.cmp));
      act(app, 'wpv_pl_adopt'); act(app, 'wpv_pl_cmp');
      assert.ok(S.cmp.max < F.TOL.roundTrip, 'after adopting: ' + S.cmp.max);
      assert.ok(/Survey vs planmaximum distance 0 ft/.test(rbox(app)), 'compare row');
      // a vertical reference plan (hold to 5,000 ft) at slot (0, 0) and two injected wells
      put(app, { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: 5000 }], targets: [], datumAt: { datum: 'RKB', datumOffset_ft: null }, slot: { n_ft: 0, e_ft: 0, datumElev_ft: 80 }, unc: null, adopted: null });
      const off = { v: 1, survey: [], strings: [], restrictions: [], geo: [], flowline: [], plan: { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [], targets: [], datumAt: { datum: 'RKB', datumOffset_ft: null }, slot: { n_ft: 0, e_ft: 100, datumElev_ft: 80 }, unc: null, adopted: null } };
      const keys = (m, pg) => ({ wts_wellperf_model: JSON.stringify(m), wts_page_wellperf: JSON.stringify({ f: pg }) });
      app.win.WTS_wellperf_ext.plan._test.wells(app.toWin([
        { id: 'w1', name: 'This well', active: true, keys: {} },
        { id: 'w2', name: 'Offset A', keys: keys(off, { wp_midPerf: '5000' }) },
        { id: 'w3', name: 'No slot', keys: keys({ v: 1, survey: [] }, { wp_midPerf: '6000' }) }]));
      act(app, 'wpv_pl_scan');
      const t = rbox(app);
      assert.ok(/Offset wells/.test(t) && /Offset A100/.test(t), 'centre-to-centre 100 ft: ' + t.slice(t.indexOf('Offset wells'), t.indexOf('Offset wells') + 200));
      assert.ok(/No slot not scanned: NO_SLOT/.test(t), 'NO_SLOT listed');
      assert.ok(/screening, not an anti-collision approval/.test(t) && /provisional — not verified against a published example/.test(t), 'labels');
      assert.ok(app.find('[data-act="wpv_pl_tab"][data-tab3="ladder"]'), 'Ladder tab after a scan');
      assert.strictEqual(app.el('wpv_pl_cv')._wp.spec.key, 'wpv_pl_ladder', 'the ladder view is shown');
      assert.ok(app.el('wpv_pl_cv')._wp.spec.series.length === 1 && app.el('wpv_pl_cv')._wp.spec.series[0].pts.length > 10, 'one ladder line');
    },
  },
  {
    name: 'PG8 DATUM_CHANGED ⚠ after wp_datumOff changes; "Keep targets in place" shifts the target TVD and rewrites datumAt; DATUM_MISMATCH ✗',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app); put(app, PLAN_F1());
      assert.ok(!/DATUM_/.test(rbox(app)), 'no datum line at first');
      chg(app, 'wp_datumOff', 25);
      assert.ok(/⚠ DATUM_CHANGED: the targets were entered below RKB/.test(rbox(app)), 'DATUM_CHANGED: ' + rbox(app).slice(0, 400));
      assert.strictEqual(M(app).plan.targets[0].tvd_ft, 9000, 'targets not shifted silently');
      act(app, 'wpv_pl_datum_keep');
      const pl = M(app).plan;
      assert.strictEqual(pl.targets[0].tvd_ft, 9025, 'TVD shifted by the entered difference');
      assert.deepStrictEqual(J(pl.datumAt), { datum: 'RKB', datumOffset_ft: 25 }, 'datumAt rewritten');
      assert.ok(!/DATUM_CHANGED/.test(rbox(app)), 'cleared');
      const p2 = J(pl); p2.slot = { n_ft: 0, e_ft: 0, datumElev_ft: 80 }; p2.datumAt = { datum: 'MSL', datumOffset_ft: 25 }; put(app, p2);
      chg(app, 'wp_datum', 'MSL');
      assert.ok(/✗ DATUM_MISMATCH/.test(rbox(app)), 'DATUM_MISMATCH: ' + rbox(app).slice(0, 300));
    },
  },
  {
    name: 'PG9 Metric and decimal comma: TD in m, DLS also in °/30 m, comma decimals; a Metric target edit is stored in ft',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app); put(app, PLAN_F1());
      const W = app.win;
      W.WTS_units.setSystem('metric'); app.flush(80);
      let t = rbox(app);
      assert.ok(/2,938 m MD · 2,743 m TVD below RKB/.test(t), 'TD in m: ' + t.slice(0, 160));
      assert.ok(/3 °\/100 ft \(2\.95 °\/30 m\)/.test(t), 'DLS in °/30 m too: ' + t.slice(0, 260));
      assert.ok(/\(m\)/.test(app.el('wpv_pl_card').textContent), 'm labels on the card');
      // 5.4 integration review: the open card is rebuilt on a unit switch — the editors' length captions follow (none left in ft)
      const tl = app.find('label[for="wpv_pl_slotn"]');
      assert.ok(tl && /\(m\)/.test(tl.textContent) && !/\(ft\)/.test(app.el('wpv_pl_edit').textContent), 'editor captions in m: ' + (tl && tl.textContent));
      chg(app, 'wpv_pl_t0_tvd_ft', 2800);
      assert.ok(Math.abs(M(app).plan.targets[0].tvd_ft - 2800 / 0.3048) < 1e-6, 'stored in ft: ' + M(app).plan.targets[0].tvd_ft);
      W.WTS_units.setSystem('imperial'); app.flush(60);
      W.WTS_a11y.decimalComma(true); app.flush(60);
      t = rbox(app);
      assert.ok(/\d,\d\d \/ 45/.test(t) && /Maximum DLS3 °\/100 ft/.test(t) && !/NaN|undefined/.test(t), 'decimal comma text: ' + t.slice(0, 300));
      W.WTS_a11y.decimalComma(false); app.flush(20);
    },
  },
  {
    name: 'PG10 report + autosave: the rbox and wp_pl_* inputs in collectPageReport; wts_page_wellperf has wp_pl_*, no wpv_pl_*; EOB tick + targets on the schematic',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      put(app, PLAN_F1());
      chg(app, 'wp_pl_step', 50);
      app.win.WTS_wellperf_page.goStep(3); app.flush(20);
      const W = app.win, m = W.collectPageReport(app.el('pgBody'), { charts: false }), s = JSON.stringify(m);
      assert.ok(/Well path plan/.test(s) && /Plan TD/.test(s), 'the rbox in the report');
      assert.ok(/Station spacing of the adopted survey/.test(s), 'the wp_pl_* inputs in the report: ' + s.slice(s.indexOf('Well path plan') - 300, s.indexOf('Well path plan') + 300));
      assert.ok(!/wpv_pl_|No plan — start/.test(s), 'no editor ids in the report');
      if (typeof W.__flushPageState === 'function') W.__flushPageState(false); else app.flush(3000);
      app.hook.nav('home'); app.flush(20);
      const pg = JSON.parse(app.storage.getItem('wts_page_wellperf') || '{}'), f = pg.f || pg;
      assert.ok(Object.keys(f).some((k) => /^wp_pl_/.test(k)), 'wp_pl_* autosaved: ' + Object.keys(f).filter((k) => /pl_/.test(k)));
      assert.ok(!Object.keys(f).some((k) => /^wpv_pl_/.test(k)), 'no wpv_pl_* in the autosave');
      app.hook.nav('wellperf'); app.flush(80);
      assert.strictEqual(String(app.el('wp_pl_step').value), '50', 'restored');
      assert.strictEqual(W.WTS_wellperf_page.ui().ST.M.planOpts.step, 50, 'planOpts.step 50');
      act(app, 'wpv_pl_adopt');
      const svg = app.el('wp_sch').innerHTML;
      assert.ok(/EOB/.test(svg), 'EOB tick on the schematic');
      assert.ok((svg.match(/class="wp-target"/g) || []).length === 2, 'target in both panels');
      assert.deepStrictEqual(J(W.WTS_wellperf_ext.plan.marks().map((x) => [x.kind, x.label])), [['tick', 'EOB']], 'marks: EOB only (KOP from o.deviation): ' + JSON.stringify(W.WTS_wellperf_ext.plan.marks()));
      const csv = W.WTS_wellperf_ext.plan.csv();
      assert.ok(csv.length === 1 && /^Well path plan\nQuantity,Number,Unit\nPlan TD MD,9638\.4/.test(csv[0]), 'csv: ' + csv[0].slice(0, 80));
    },
  },
  {
    name: 'PG11 a keyboard nudge of a target is written at once and the card stays live (a later scalar edit re-designs)',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app); put(app, PLAN_F1());
      const cv = app.el('wpv_pl_cv'), n0 = M(app).plan.targets[0].n_ft;
      app.key(cv, ']'); app.key(cv, 'ArrowUp'); app.flush(60);
      const n1 = M(app).plan.targets[0].n_ft;
      assert.ok(n1 > n0, 'written at once: ' + n0 + ' → ' + n1);
      assert.strictEqual(app.win.WTS_wellperf_ext.plan._test.state().dragging, false, 'not left in a drag');
      app.fire(cv, 'blur'); chg(app, 'wp_pl_dlsMax', 2.5);
      assert.ok(/DLS_OVER/.test(rbox(app)), 'the card re-designs after the nudge: ' + rbox(app).slice(0, 200));
    },
  },
  {
    name: 'PG12 3D after leaving the page and coming back: the old view disposed, Show 3D mounts into the new host',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app); put(app, PLAN_F1());
      const S = app.win.WTS_wellperf_ext.plan._test.state();
      act(app, 'wpv_pl_3d');
      const d1 = S.d3, h1 = app.el('wpv_pl_3dhost');
      assert.ok(d1 && h1.querySelector('canvas'), '3D shown');
      let disposed = false; const dz = d1.dispose; d1.dispose = function () { disposed = true; return dz.apply(this, arguments); };
      app.hook.nav('home'); app.flush(20); app.hook.nav('wellperf'); app.flush(80);
      assert.ok(disposed, 'the old view was disposed by the page render');
      assert.ok(S.d3 !== d1, 'no stale handle');
      const h2 = app.el('wpv_pl_3dhost');
      assert.ok(h2 && h2 !== h1, 'a new host');
      if (!S.d3) act(app, 'wpv_pl_3d');
      assert.ok(S.d3 && h2.querySelector('canvas'), 'Show 3D mounts into the new host');
    },
  },
  {
    name: 'PG13 Metric: wp_pl_step / wp_pl_od tagged by the page; after a reload in Metric 100 ft stays 100 ft (30.48 m shown); 15 m typed → 49.21 ft',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app); put(app, PLAN_F1());
      app.win.WTS_units.setSystem('metric'); app.flush(60);
      if (typeof app.win.__flushPageState === 'function') app.win.__flushPageState(false);
      app.hook.nav('home'); app.flush(3000);
      const b = app.reload(); try {
        b.hook.nav('home'); b.flush(10); b.hook.nav('wellperf'); b.flush(100);
        assert.strictEqual(b.win.WTS_units.getSystem(), 'metric', 'Metric after the reload');
        const e = b.el('wp_pl_step');
        assert.ok(e && (e.getAttribute('data-wts-unit-cat') === 'length' || (e.dataset && e.dataset.wtsUnitCat === 'length')), 'tagged length');
        assert.ok(Math.abs(parseFloat(String(e.value).replace(',', '.')) - 30.48) < 1e-6, 'shown 30.48 m: ' + e.value);
        assert.ok(Math.abs(b.win.WTS_wellperf_page.ui().ST.M.planOpts.step - 100) < 1e-9, 'canonical 100 ft: ' + b.win.WTS_wellperf_page.ui().ST.M.planOpts.step);
        e.value = '15'; b.fire(e, 'change'); b.flush(40);
        assert.ok(Math.abs(b.win.WTS_wellperf_page.ui().ST.M.planOpts.step - 15 / 0.3048) < 1e-6, 'typed 15 m → ft: ' + b.win.WTS_wellperf_page.ui().ST.M.planOpts.step);
      } finally { if (b.dispose) b.dispose(); }
    },
  },
];
