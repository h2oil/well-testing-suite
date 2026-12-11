// Release 5.4 lane 5.4/L2 — the feeds of the well path plan (docs/V5X-PLAN.md section 5.4 §2 items 7–9, §8, §9 wp-plan-feed).
// Engine and model side from the lane double tests/_v54-plan-double.js while the 5.4/L1 files are not merged (W0-C7).
//
//   FD1 "Use the plan as the survey" feeds the solve: the well build of Well Performance reads the adopted rows (survey kind 'mc'), TVD at the
//       plan TD = 9,000 ft and at the end of the build = 2,791.749 ft (PL-F1, ±0.01 ft round trip)
//   FD2 Well Dynamics: an adopt while a recorded run is on the Well Dynamics page raises its "well model changed" banner (no Well Dynamics edit)
//   FD3 DFIT: the survey card has "From the well model (MD / TVD below <datum>)" beside "Apply survey"; a click fills the textarea with the
//       model's MD / TVD rows (point decimals, no grouping), runs the survey action (T.inputs.survey, a log entry 'inputs.survey',
//       prism:dfit-updated) and names the datum in the status; without toDfitSurvey (the shipped 5.3 model) the button is not there
//   FD4 the adopted plan reaches the 5.2 integrity bending term: doglegAt / bendingAt on the model after adopting (DLS 3 in the build) and
//       bendingAt = WTS_wp_integrity.bendingStress(7, 3) = 4,581.49 psi (PL-B1, XR-2)
//   FD5 the multi-well switch keeps each well's plan, clears the in-memory Undo / scan and shows the other well's card
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-54-shapes.js'));
const Dbl = require(path.join(__dirname, '_v54-plan-double.js'));

const WP = 'V54L2';
const OPTS = () => Dbl.opts({ silentBuild: true });
const J = (o) => JSON.parse(JSON.stringify(o));
const F1 = F.PL_F1_buildHold;
const open = (app) => { app.hook.nav('home'); app.flush(10); app.hook.nav('wellperf'); app.flush(80); if (!app.el('wp_root')) throw new Error('wellperf did not render'); };
const PLAN = (W) => ({ v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: F1.input.kopMd }, { type: 'toTarget', target: 'T1', dls: F1.input.bur }],
  targets: [Object.assign({ label: 'T1' }, F1.input.target)], datumAt: { datum: W.well.datum || 'RKB', datumOffset_ft: Number.isFinite(W.well.datumOffset_ft) ? W.well.datumOffset_ft : null }, slot: null, unc: null, adopted: null });
function planAndAdopt(app) {
  const W = app.win;
  W.WTS_wp_model.write(app.toWin({ plan: PLAN(W.WTS_wp_model.read()) })); app.flush(60);
  app.click(app.find('[data-act="wpv_pl_adopt"]')); app.flush(80);
  const pl = W.WTS_wp_model.read().plan;
  if (!pl || !pl.adopted) throw new Error('adopt failed: ' + (app.el('wpv_pl_msg') || {}).textContent);
}

module.exports = [
  {
    name: 'FD1 adopt feeds the solve: survey kind mc, TVD 9,000 ft at the plan TD and 2,791.749 ft at the end of the build (PL-F1 ±0.01 ft)',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      planAndAdopt(app);
      const u = app.win.WTS_wellperf_page.ui();
      assert.strictEqual(u.ST.W && u.ST.W.survey && u.ST.W.survey.kind, 'mc', 'the solve reads a minimum-curvature survey');
      const t1 = u.tvdAt(F1.td.md), t2 = u.tvdAt(F1.eob.md);
      assert.ok(Math.abs(t1 - F1.td.tvd) <= F.TOL.roundTrip, 'TD TVD ' + t1);
      assert.ok(Math.abs(t2 - F1.eob.tvd) <= F.TOL.roundTrip, 'EOB TVD ' + t2);
      assert.ok(Math.abs(u.ST.W.survey.maxDls - 3) < 1e-3, 'max DLS 3: ' + u.ST.W.survey.maxDls);
    },
  },
  {
    name: 'FD2 an adopt while a recorded run is on Well Dynamics raises its "well model changed" banner',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      const W = app.win;
      W.WTS_wp_model.write(app.toWin({ plan: PLAN(W.WTS_wp_model.read()) })); app.flush(60);
      app.hook.nav('welldyn'); app.flush(120);
      assert.ok(app.el('wd_root'), 'Well Dynamics open');
      const ST = W.WTS_welldyn_page.state(); ST.rec = { count: () => 5 };                    // a recorded run (the banner rule, not a run)
      assert.ok(!/well model changed/.test((app.el('wd_banner') || {}).textContent || ''), 'no banner before');
      W.WTS_wellperf_ext.plan.act('wpv_pl_adopt'); app.flush(40);
      assert.ok(W.WTS_wp_model.read().plan.adopted, 'adopted through the extension (the page model in memory)');
      assert.ok(/The well model changed in Well Performance/.test(app.el('wd_banner').textContent), 'banner: ' + app.el('wd_banner').textContent);
    },
  },
  {
    name: 'FD3 DFIT "From the well model (MD / TVD below <datum>)": fills the textarea, runs the survey action (inputs, log, event), names the datum; absent without toDfitSurvey',
    wp: WP, opts: OPTS(),
    run(app, assert, ctx) {
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      planAndAdopt(app);
      const w = app.win, ref = J(w.WTS_wp_model.toDfitSurvey());
      assert.ok(ref.ok && ref.rows.length > 10 && ref.rows.length <= F.DFIT_SURVEY_CAP, 'toDfitSurvey rows ' + ref.rows.length);
      app.openPRiSM(); w.PRiSM.setMode('dfit'); app.flush(50); app.renderTab(1); app.flush(30);
      const b = app.el('prism_dfit_survey_wm'), ap = app.el('prism_dfit_survey_apply');
      assert.ok(b && ap && b.parentNode === ap.parentNode, 'beside Apply survey');
      assert.strictEqual(b.textContent, 'From the well model (MD / TVD below ' + ref.datum.datum + ')');
      const evs = []; w.addEventListener('prism:dfit-updated', (e) => evs.push(e.detail));
      app.click(b); app.flush(30);
      const box = app.el('prism_dfit_survey');
      const lines = String(box ? box.value : '').split('\n');
      const d = w.PRiSM_state.dfit, T = d.tests.filter((t) => t.id === d.active)[0] || d.tests[0];
      assert.ok(T && Array.isArray(T.inputs.survey) && T.inputs.survey.length === ref.rows.length, 'T.inputs.survey: ' + (T && T.inputs.survey && T.inputs.survey.length));
      assert.ok(Math.abs(T.inputs.survey[T.inputs.survey.length - 1][1] - F1.td.tvd) <= F.TOL.roundTrip && Math.abs(T.inputs.survey[T.inputs.survey.length - 1][0] - F1.td.md) <= F.TOL.roundTrip, 'last row MD / TVD below the datum');
      assert.ok(lines.length === ref.rows.length || (app.el('prism_dfit_survey') && T.inputs.survey.length === ref.rows.length), 'textarea rows');
      assert.ok(!/,/.test(lines.join(' ')), 'point decimals, no grouping');
      assert.ok(T.log.some((l) => l.item === 'inputs.survey'), 'log entry inputs.survey');
      assert.ok(evs.length >= 1, 'prism:dfit-updated');
      assert.ok(new RegExp('Survey taken from the well model: ' + ref.rows.length + ' stations, MD / TVD below ' + ref.datum.datum).test(w.document.body.textContent), 'status names the datum');
      // the shipped 5.3 model (no toDfitSurvey): no button
      if (Dbl.modelLacksPlan()) {
        const a = ctx.loadApp({ fromSources: true, silentBuild: true });
        try { a.openPRiSM(); a.win.PRiSM.setMode('dfit'); a.flush(50); a.renderTab(1); a.flush(30); assert.ok(a.el('prism_dfit_survey_apply') && !a.el('prism_dfit_survey_wm'), 'no button without toDfitSurvey'); } finally { if (a.dispose) a.dispose(); }
      }
    },
  },
  {
    name: 'FD4 the adopted plan reaches the bending term: doglegAt DLS 3 in the build, bendingAt(7") = bendingStress(7, 3) = 4,581.49 psi (PL-B1, XR-2)',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      planAndAdopt(app);
      const W = app.win, M = W.WTS_wp_model.read(), P = W.WTS_wp_plan;
      const dl = P.doglegAt(M, 2500), dh = P.doglegAt(M, 5000);
      assert.ok(dl.ok && Math.abs(dl.dls - 3) < 1e-3 && dl.source === 'survey', 'DLS 3 in the build: ' + JSON.stringify(dl));
      assert.ok(dh.ok && dh.dls < 1e-6, 'hold: DLS 0');
      const b = P.bendingAt(M, 2500, 7);
      assert.ok(b.ok && Math.abs(b.sigma_psi - F.PL_B1_bending.casing7in_dls3) < 0.01 && b.provisional === true, 'σ_b ' + b.sigma_psi);
      assert.ok(Math.abs(b.sigma_psi - W.WTS_wp_integrity.bendingStress(7, dl.dls)) < 1e-9, 'one formula (5.2)');
    },
  },
  {
    name: 'FD5 a well switch keeps each well\'s plan, clears the in-memory Undo and scan, and shows the other well\'s card',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      const W = app.win, WS = W.WTS_wells;
      planAndAdopt(app);
      const S = W.WTS_wellperf_ext.plan._test.state(), a1 = WS.active();
      assert.ok(S.undo, 'Undo held for well 1');
      const c = WS.create('Well B'); app.flush(60);
      assert.ok(c && c.ok, 'second well');
      WS.switchTo(c.id); app.flush(120);
      assert.ok(!W.WTS_wp_model.read().plan, 'the new well has no plan');
      assert.ok(!S.undo && !S.scan, 'Undo and scan cleared by the switch');
      assert.ok(app.el('wpv_pl_card') && /No plan — start/.test(app.el('wpv_pl_card').textContent), 'the no-plan card for well B');
      app.click(app.find('[data-act="wpv_pl_tpl_s"]')); app.flush(60);
      assert.deepStrictEqual(J(W.WTS_wp_model.read().plan.legs.map((l) => l.type)), ['hold', 'sTarget'], 'well B: S-well');
      WS.switchTo(a1); app.flush(120);
      const p1 = W.WTS_wp_model.read().plan;
      assert.ok(p1 && p1.adopted && J(p1.legs.map((l) => l.type)).join() === 'hold,toTarget', 'well 1 keeps its adopted build-hold plan');
      WS.switchTo(c.id); app.flush(120);
      assert.deepStrictEqual(J(W.WTS_wp_model.read().plan.legs.map((l) => l.type)), ['hold', 'sTarget'], 'well B keeps its plan');
    },
  },
];
