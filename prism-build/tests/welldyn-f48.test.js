// Well Dynamics — 4.8 lane wddfit (audit welldyn-12, welldyn-13), on the real engine and the Well Performance examples.
//
// WF1 a step that fails every halving (oil example, bean 1/64 at 0:12:00 → NEWTON at 0:21:43): the run stops cleanly with the time, the
//     cause and the preceding event in #wd_note; Play no longer requests frames forever at the failure time (4.7: playing stayed true
//     with a frame pending and the time never moved); Continue from here resumes at the last snapshot before the event without it
//     (logged "refused", removed from the scenario) and the run goes on to its end
// WF2 a failure with no operating event before it: no Continue (the deterministic engine would fail again at the same moment), the
//     note says to change the settings and Reset; Play is refused
// WF3 Continue from here at a snapshot taken at an event time does not list that event twice (the recorder dropped the restored
//     engine's not-yet-applied events at that time)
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

module.exports = [
  {
    name: 'WF1 a failed step stops cleanly with time, cause and event; Play does not spin; Continue from here refuses the event and runs on (audit welldyn-12)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      openPage(app, 'oil');
      const e = addEvent(app, 0.2, 'bean', 1);
      assert.ok(e && e.args.bean64 === 1, 'bean 1/64 is in range and listed');
      playUntil(app);
      const st = P(app).state(), S = P(app).sim().state;
      assert.ok(Math.abs(S.t - 1303.1) < 30, 'the step fails ≈ 0:21:43 on this build: ' + S.t.toFixed(1));
      assert.strictEqual(st.playing, false);
      assert.ok(st.fail && st.fail.ev && st.fail.ev.type === 'bean' && st.fail.ev.t === 720, 'the failure names the preceding bean event');
      const note = app.el('wd_note').textContent;
      assert.match(note, /^The run stopped at 0:2\d:\d\d: the time step failed \(/, note);
      assert.match(note, /Bean 1\/64" at 0:12:00/);
      assert.match(note, /Continue from here resumes at 0:12:00/);
      assert.strictEqual(app.el('wd_cont').style.display, '', 'Continue from here is offered');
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
      assert.strictEqual(app.el('wd_cont').style.display, 'none', 'Continue from here is not offered');
      assert.match(app.el('wd_note').textContent, /pressure change above the limit\)\. No operating event preceded it, so the same settings fail again at the same moment: change the settings and Reset\./);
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
];
