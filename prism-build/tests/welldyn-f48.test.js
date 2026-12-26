// Well Dynamics — 4.8 lane wddfit (audit welldyn-12, welldyn-13), on the real engine and the Well Performance examples.
//
// WF1 a step that fails every halving (oil example, bean 1/64 at 0:12:00 → NEWTON at 0:21:43): the run stops cleanly with the time, the
//     cause and the preceding event in #wd_note; Play no longer requests frames forever at the failure time (4.7: playing stayed true
//     with a frame pending and the time never moved); Continue from here resumes at the last snapshot before the event without it
//     (logged "refused", removed from the scenario) and the run goes on; its replay file does not schedule the event again (re-run = recording)
// WF2 a failure with no operating event before it: no Continue (the deterministic engine would fail again at the same moment), the
//     note says to change the settings and Reset; Play is refused
// WF3 Continue from here at a snapshot taken at an event time does not list that event twice (the recorder dropped the restored
//     engine's not-yet-applied events at that time)
// WF4 Build-up to PRiSM (audit welldyn-13): oil example, transient reservoir (k 50, h 50, φ 0.2, c_t 1.5e-5, μ 1, B 1.2, r_w 0.354,
//     r_e 1500, S 2), the Shut-in preset cut to 4 h: the last shut-in goes to PRiSM through PRiSM_openExternalBuildup — dataset = the
//     recorded BHP vs run time (h), rate history = the prior 720 h at q_op then q = 0 at 2 h, C1 = the reservoir inputs, testType
//     buildup, tShut 2 h. Hand check: the late build-up slope m = Δp / log10(Δt2/Δt1) over the last half gives
//     k = 162.6 q B μ / (m h) ≈ 71.4 md = the recorder's k ≈; PRiSM's Horner line on Δt 1–2.5 h on the handed-over data gives the
//     same k within 3 % (not the entered 50 md: the simulated transient takes its size from the IPR — welldyn-05, said in the note)
// WF5 the hand-off is hidden without a shut-in at the end and refused with the reason for an IPR-reservoir build-up
// WF6 a failure after a toolbar action (bean 24 applied at once through setChoke, never pending; the failure forced once) and with Step: the event is named and refused on
//     Continue; an engine that throws stops the run with "the engine stopped with an error" and Play is refused
// WF7 hand-off without an entered B (the line source does not use it): oil B = f_o·B_o + f_w·B_w of the fluid at p̄r (hand 0.7427 × 1.2788
//     + 0.2573 × 1.0339 = 1.2158); gas: fluid gas with the reservoir temperature (230 °F) and gas gravity (0.65) written to PRiSM C1
'use strict';

const WPK = 'WD48';
const H = 3600;
const plain = (x) => JSON.parse(JSON.stringify(x));
let _shared = null;
function app0(ctx) {
  const key = String(ctx.mode);
  if (_shared && _shared.key === key) return _shared.app;
  _shared = { key, app: ctx.loadApp({}) };
  return _shared.app;
}
function loadWell(app, k) {
  const g = app.win, ex = g.WTS_wellperf_page.examples()[k];
  const tb = plain(ex.tables); if (tb.pump === 'example') tb.pump = plain(g.WTS_wp_esp.example());
  app.storage.removeItem('wts_wellperf_model');
  g.WTS_wp_model.write(app.toWin(tb));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: ex.scalars }));
  return g.WTS_wp_model.read();
}
const P = (app) => app.win.WTS_welldyn_page;
function openPage(app, k) {
  loadWell(app, k);
  ['wts_page_welldyn', 'wtspref_wd_speed', 'wtspref_wd_tab'].forEach((x) => app.storage.removeItem(x));
  app.hook.nav('home'); app.flush(30);
  app.hook.nav('welldyn'); app.flush(30);
  P(app).build();
}
function addEvent(app, tH, type, v) {
  app.el('wd_ev_t').value = String(tH); app.el('wd_ev_type').value = type; app.el('wd_ev_v').value = String(v);
  return P(app).evAdd();
}
// play at ×1000 until the page stops (or tStop simulated seconds)
let TS = 1000;
function playUntil(app, tStop, maxFrames) {
  P(app).speed(1000); P(app).play();
  let n = 0;
  while (P(app).state().playing && n < (maxFrames || 20000)) {
    TS += 100; P(app).frame(TS); n++;
    if (tStop && P(app).sim().state.t >= tStop) { P(app).pause(); break; }
  }
  return n;
}

// 6.5: "Build-up to PRiSM" is a row of the menu Send to ▾ (grey with the reason while there is nothing to send)
const offered = (app) => { const r = app.win.WTS_welldyn_page.rows('send')[0]; return r && r.id === 'toprism' && !r.why; };

module.exports = [
  {
    name: 'WF1 a failed step stops cleanly with time, cause and event; Play does not spin; Continue from here refuses the event and runs on (audit welldyn-12)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      openPage(app, 'oil');
      const e = addEvent(app, 0.2, 'bean', 1);
      assert.ok(e && e.args.bean64 === 1, 'bean 1/64 is in range and listed');
      P(app).build();                                            // the event is now a scenario event of the create options
      assert.ok(P(app).state().createOpts.events.some((x) => x.type === 'bean'));
      playUntil(app);
      const st = P(app).state(), S = P(app).sim().state;
      assert.ok(Math.abs(S.t - 1303.1) < 30, 'the step fails ≈ 0:21:43 on this build: ' + S.t.toFixed(1));
      assert.strictEqual(st.playing, false);
      assert.ok(st.fail && st.fail.ev && st.fail.ev.type === 'bean' && st.fail.ev.t === 720, 'the failure names the preceding bean event');
      const note = String(P(app).state().note || '');
      assert.match(note, /^The run stopped at 0:2\d:\d\d: the time step failed \(/, note);
      assert.match(note, /Bean 1\/64" at 0:12:00/);
      assert.match(note, /Continue from here resumes at 0:12:00/);
      assert.strictEqual(app.el('wd_cont').hidden, false, 'Continue from here is offered');
      // 4.7: Play after the failure set playing = true and requested frames forever with the time stuck
      const tF = S.t;
      const r = P(app).play();
      for (let i = 0; i < 5; i++) { TS += 100; P(app).frame(TS); }
      assert.strictEqual(r, false, 'Play is refused after a failed step');
      assert.strictEqual(P(app).state().playing, false, 'not playing');
      assert.ok(!P(app).state().raf, 'no frame request pending');
      assert.strictEqual(P(app).sim().state.t, tF);
      // Continue from here: restored at the event time without the event
      const c = P(app).cont();
      assert.ok(c.ok && c.t === 720 && c.refused && c.refused.type === 'bean', 'continued at 0:12:00 refusing the bean: ' + JSON.stringify(c));
      assert.strictEqual(P(app).state().events.length, 0, 'the refused event left the scenario');
      assert.strictEqual(P(app).state().fail, null);
      playUntil(app, 1.0 * H);
      const S2 = P(app).sim().state;
      assert.ok(S2.t >= 1.0 * H - 1, 'the run went on past the old failure: ' + S2.t.toFixed(0));
      assert.ok(S2.surface.qL > 800, 'flowing on the previous bean: ' + S2.surface.qL.toFixed(1));
      const log = P(app).rec().events();
      assert.strictEqual(log.length, 1, 'one event row: ' + JSON.stringify(log));
      assert.match(String(log[0].ignored), /^refused: the time step failed 0:09:43 after it/);
      assert.match(app.el('wd_evbody').innerHTML, /refused: the time step failed/);
      // a replay file of the continued run does not schedule the refused event again; its re-run reproduces the recording
      const file = P(app).runFile();
      assert.ok(!file.settings.events.some((x) => x.type === 'bean'), 'not in the file settings');
      const ld = P(app).load(JSON.stringify(file));
      assert.ok(ld && ld.ok !== false, 'file opened');
      const rr = P(app).rerun(60000);
      assert.ok(rr.ok && rr.cmp.ok && rr.complete, 'the re-run equals the recording: ' + rr.msg);
    },
  },
  {
    name: 'WF2 a failure with no preceding operating event: no Continue, the note says change the settings and Reset; Play refused (audit welldyn-12)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      openPage(app, 'oil');
      playUntil(app, 300);
      const sim = P(app).sim(), t0 = sim.state.t;
      // an engine failure with no event in the log (the numerics are deterministic: the same settings fail again)
      sim.run = function () { sim.ended = true; return { ok: false, t: t0, steps: 0, stopped: 'error', code: 'STEP_FAIL', cause: 'DP_LIMIT' }; };
      P(app).play(); TS += 100; P(app).frame(TS); TS += 100; P(app).frame(TS);
      const st = P(app).state();
      assert.ok(st.fail && st.fail.ev === null, 'no event before the failure');
      assert.strictEqual(st.scrubT, null, 'no scrub to a Continue point');
      assert.strictEqual(app.el('wd_cont').hidden, true, 'Continue from here is not offered');
      assert.match(String(P(app).state().note || ''), /pressure change above the limit\)\. No operating event preceded it, so the same settings fail again at the same moment: change the settings and Reset\./);
      assert.strictEqual(P(app).play(), false, 'Play is refused');
      assert.ok(!P(app).state().raf);
      P(app).build();
      assert.strictEqual(P(app).state().fail, null, 'Reset clears the failure');
    },
  },
  {
    name: 'WF3 Continue from a snapshot at an event time lists the event once (the restored engine applies it again)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      openPage(app, 'oil');
      addEvent(app, 0.1, 'bean', 40);
      playUntil(app, 900);
      P(app).scrub(360);
      assert.strictEqual(P(app).state().scrubT, 360);
      const c = P(app).cont();
      assert.ok(c.ok && c.t === 360 && !c.refused, JSON.stringify(c));
      playUntil(app, 600);
      const beans = P(app).rec().events().filter((x) => x.type === 'bean');
      assert.strictEqual(beans.length, 1, 'the bean at 0:06:00 once: ' + JSON.stringify(beans));
      assert.ok(!beans[0].ignored);
    },
  },
  {
    name: 'WF4 Build-up to PRiSM: the simulated shut-in becomes the PRiSM dataset with its rate history; semilog k = hand 162.6 qBμ/(mh) (audit welldyn-13)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx), g = app.win;
      openPage(app, 'oil');
      const set = { wd_resmode: 'transient', wd_k: 50, wd_h: 50, wd_phi: 0.2, wd_ct: 1.5e-5, wd_mu: 1, wd_B: 1.2, wd_rw: 0.354, wd_re: 1500, wd_S: 2 };
      Object.keys(set).forEach((k) => { app.input(k, String(set[k])); app.change(k, String(set[k])); });
      P(app).scenario('shutin');
      app.input('wd_dur', '4'); app.change('wd_dur', '4');
      P(app).build();
      assert.strictEqual(P(app).sim().res.mode, 'transient');
      assert.strictEqual(!!offered(app), false, 'not offered before the shut-in');
      playUntil(app);
      assert.ok(P(app).sim().state.t >= 4 * H - 60, 'ran to the end');
      assert.strictEqual(!!offered(app), true, 'offered after the shut-in');
      const sum = P(app).summary();
      g.confirm = () => true;
      const r = P(app).toPrism();
      assert.ok(r.ok, JSON.stringify(r));
      assert.strictEqual(r.tShut_h, 2);
      const ds = g.PRiSM_dataset, rec = P(app).rec(), T = rec.times(), pw = rec.series('pwf');
      assert.strictEqual(ds.name, 'Well Dynamics build-up (simulated)');
      assert.strictEqual(ds.t.length, T.length, 'every recorded sample (below 3,000 rows)');
      for (const i of [0, 100, T.length - 1]) { assert.ok(Math.abs(ds.t[i] - T[i] / 3600) < 1e-12 && ds.p[i] === pw[i], 'sample ' + i); }
      const mr = g.PRiSM.multiRate;
      assert.strictEqual(mr.length, 2, JSON.stringify(mr));
      assert.ok(mr[0].t === -720 && Math.abs(mr[0].q - P(app).sim().res.prior.qOp) < 1e-9, 'the prior 720 h at q_op');
      assert.ok(mr[1].t === 2 && mr[1].q === 0, 'q = 0 at the shut-in');
      const W = g.PRiSM_getWell();
      assert.strictEqual(W.testType, 'buildup'); assert.strictEqual(W.tShut, 2);
      assert.ok(W.h === 50 && W.phi === 0.2 && W.ct === 1.5e-5 && W.mu === 1 && W.B === 1.2 && W.rw === 0.354, 'C1 = the reservoir inputs');
      assert.match(P(app).state().note, /^Sent to PRiSM: the build-up from 2:00:00 .*Provisional: .*not necessarily the entered 50(\.0)? md\.$/);
      // hand check on the handed-over data: MDH slope over the last half of the build-up
      const n = ds.t.length, tS = 2, dtE = ds.t[n - 1] - tS;
      let i1 = n - 1; for (let j = n - 1; j > 0; j--) { if (ds.t[j] - tS <= 0.5 * dtE) { i1 = j; break; } }
      const m10 = (ds.p[n - 1] - ds.p[i1]) / Math.log10(dtE / (ds.t[i1] - tS));
      const kHand = 162.6 * r.q * 1.2 * 1 / (m10 * 50);
      assert.ok(Math.abs(kHand - 71.4) < 1.5, 'hand k ≈ 71.4 md: ' + kHand.toFixed(2));
      assert.ok(Math.abs(sum.buildup.k_est / kHand - 1) < 0.005, 'the recorder k ≈ ' + sum.buildup.k_est.toFixed(2) + ' = hand ' + kHand.toFixed(2));
      const sl = g.PRiSM_semilogAnalysis(null, W, { tmin: 1, tmax: 2.5 });
      assert.ok(sl.ok && sl.method === 'horner', 'PRiSM Horner on the handed-over rate history');
      assert.ok(Math.abs(sl.k / kHand - 1) < 0.03, 'PRiSM k ' + sl.k.toFixed(2) + ' = hand ' + kHand.toFixed(2) + ' within 3 %');
    },
  },
  {
    name: 'WF5 Build-up to PRiSM is hidden without a shut-in and refused with the reason for an IPR-reservoir build-up',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx), g = app.win;
      openPage(app, 'oil');
      playUntil(app, 600);
      assert.strictEqual(!!offered(app), false, 'no shut-in: not offered');
      assert.strictEqual(P(app).toPrism().code, 'NONE');
      P(app).shut();
      playUntil(app, 1500);
      assert.strictEqual(P(app).sim().res.mode, 'ipr');
      assert.strictEqual(!!offered(app), false, 'a shut-in on the IPR: the row stands there grey with its reason'); assert.match(P(app).rows('send')[0].why, /Transient/);
      const before = g.PRiSM_dataset;
      const r = P(app).toPrism();
      assert.strictEqual(r.code, 'IPR');
      assert.match(String(P(app).state().note || ''), /IPR \(steady inflow\) reservoir: the BHP returns to p̄r without a pressure transient/);
      assert.strictEqual(g.PRiSM_dataset, before, 'PRiSM untouched');
    },
  },
  {
    name: 'WF6 a failure after a toolbar bean (applied at once), reached with Step, is named and refused on Continue; an engine that throws stops cleanly (audit welldyn-12)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      openPage(app, 'oil');
      playUntil(app, 720);
      const tB = P(app).sim().state.t;
      // a toolbar action applies at once (never pending): the same engine call the toolbar's Set makes (_act → setChoke). A bean-1 toolbar
      // change does not fail on this build (the deterministic failure of WF1 needs the scheduled event), so the failure is forced once
      const bPrev = P(app).sim().state.bean64;
      P(app).sim().setChoke(24);
      for (let i = 0; i < 5; i++) assert.ok(P(app).step().ok, 'real steps after the toolbar bean');
      const sim0 = P(app).sim(), orig = sim0.step;
      sim0.step = function () { sim0.step = orig; sim0.ended = true; return { ok: false, t: sim0.state.t, dt: 0, code: 'STEP_FAIL', cause: 'DP_LIMIT', applied: [] }; };
      const r = P(app).step();
      assert.ok(r && r.ok === false && r.code === 'STEP_FAIL', 'the step failed');
      const st = P(app).state();
      assert.ok(st.fail && st.fail.ev && st.fail.ev.type === 'bean' && st.fail.ev.src === 'user' && Math.abs(st.fail.ev.t - tB) < 1e-9, 'the toolbar bean is named');
      assert.ok(st.fail.snapT !== null && st.fail.snapT <= tB, 'Continue point at or before the bean');
      assert.match(String(P(app).state().note || ''), /pressure change above the limit\)\. It followed the event "Bean 24\/64"/);
      assert.strictEqual(P(app).step().code, 'ENDED', 'Step after the failure does nothing');
      const c = P(app).cont();
      assert.ok(c.ok && c.refused && c.refused.src === 'user', 'refused on Continue: ' + JSON.stringify(c));
      assert.strictEqual(P(app).sim().state.bean64, bPrev, 'the bean before the toolbar change');
      playUntil(app, 1800);
      assert.ok(P(app).sim().state.t >= 1799 && !P(app).state().fail, 'runs past the old failure');
      assert.ok(P(app).rec().events().some((e) => e.type === 'bean' && /^refused/.test(String(e.ignored))), 'logged refused');
      // an engine that throws
      const sim = P(app).sim();
      sim.run = function () { throw new Error('boom'); };
      P(app).play(); TS += 100; P(app).frame(TS); TS += 100; P(app).frame(TS);
      assert.strictEqual(P(app).state().playing, false);
      assert.match(String(P(app).state().note || ''), /^The run stopped at \d+:\d\d:\d\d: the engine stopped with an error\./);
      assert.strictEqual(P(app).play(), false, 'Play refused');
      assert.ok(!P(app).state().raf);
    },
  },
  {
    name: 'WF7 Build-up to PRiSM without an entered B: oil B from the fluid at p̄r (hand 1.2158); gas with its temperature and gravity in PRiSM C1',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx), g = app.win;
      g.confirm = () => true;
      const out = {};
      for (const k of ['oil', 'gas']) {
        openPage(app, k);
        const set = { wd_resmode: 'transient', wd_k: 5, wd_h: 50, wd_phi: 0.15, wd_ct: 1e-4, wd_mu: '', wd_B: '', wd_rw: 0.354, wd_re: 1500, wd_S: 0 };
        Object.keys(set).forEach((id) => { app.input(id, String(set[id])); app.change(id, String(set[id])); });
        P(app).scenario('shutin');
        app.input('wd_dur', '2.5'); app.change('wd_dur', '2.5');
        P(app).build();
        assert.strictEqual(P(app).sim().res.params.B, null, k + ': no B in the reservoir inputs');
        playUntil(app);
        const r = P(app).toPrism();
        assert.ok(r.ok, k + ' ' + JSON.stringify(r));
        out[k] = { r, W: g.PRiSM_getWell() };
      }
      const o = out.oil;
      assert.strictEqual(o.r.Bsrc, 'fluid');
      assert.ok(Math.abs(o.r.well.B - (0.7427 * 1.2788 + 0.2573 * 1.0339)) < 2e-4, 'oil B ' + o.r.well.B.toFixed(4) + ' = hand 1.2158');
      assert.ok(Math.abs(o.W.B - o.r.well.B) < 1e-12, 'C1 B');
      const gs = out.gas;
      assert.strictEqual(gs.W.fluid, 'gas');
      assert.strictEqual(gs.r.Bsrc, null, 'no B for gas (m(p) analysis)');
      assert.ok(gs.r.gasIn.T_F === 230 && Math.abs(gs.r.gasIn.sg - 0.65) < 1e-12, JSON.stringify(gs.r.gasIn));
      assert.ok(gs.W.T_F === 230 && Math.abs(gs.W.sg - 0.65) < 1e-12, 'C1 T_F / sg: ' + gs.W.T_F + ' / ' + gs.W.sg);
      assert.ok(g.PRiSM.multiRate.length >= 2 && g.PRiSM.multiRate[g.PRiSM.multiRate.length - 1].q === 0);
    },
  },
];
