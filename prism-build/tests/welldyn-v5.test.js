// Release 5.0 lane L5 — Well Dynamics items of the 4.8 re-audit (docs/V5-PLAN.md §11.2 L5 row, §4.5 B6), on the real engine.
//
//   WV1 welldyn48-01 / -13 (partly — the engine robustness is not fixed, plan §10.5): the killed-well start fixture (oilVert killed with
//       water, opened at t = 0) runs 600 s with back-flow off; with back-flow on the page warns at the static start (BHP above p̄r) and a
//       failure note names the heavy column, not the preceding event.
//   WV2 welldyn48-03 / -09 / -10: a lift preset on a well without that lift is refused with the range-check message; the gas-lift
//       unloading preset without designed valves says it runs at the nodal point; the foamer preset says a foamer needs a loading well.
//   WV3 welldyn48-04 / -05 / -15: the toolbar bean select follows the engine (12/64 added when the list lacks it); a successful replay load
//       clears the previous error note; a finished run's Time KPI says "end of run", not "paused".
//   WV4 welldyn48-06 / -08: pwf / pr / pint carry pressureA (CSV header kPa(a) in Metric); an event refusal quotes the display unit; the
//       rate drift has an absolute floor (a shut-in well does not read 100 %) and the THP drift is shown.
//   WV5 welldyn48-07 / -14 (integration): transient reservoir k 50, h 50, r_e 1,500, r_w 0.354, S 2, B 1.2, μ 1 on the oil example
//       (IPR J 2): hand Darcy J = 2,500 / (141.2·1.2·(ln(1,500/0.354) − 0.75 + 2)) = 1.537 STB/d/psi → the ⚠ k·h vs IPR line (−23 %);
//       the build-up summary names "k implied (IPR-sized)" and an IARF window whose k is within 10 % of the late-slope k (≈ 71 md).
'use strict';

const WPK = 'V5L5';
const H = 3600;
const plain = (x) => JSON.parse(JSON.stringify(x));
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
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
let TS = 5000;
function playUntil(app, tStop, maxFrames) {
  P(app).speed(1000); P(app).play();
  let n = 0;
  while (P(app).state().playing && n < (maxFrames || 20000)) {
    TS += 100; P(app).frame(TS); n++;
    if (tStop && P(app).sim().state.t >= tStop) { P(app).pause(); break; }
  }
  return n;
}
function set(app, o) { Object.keys(o).forEach((k) => { app.input(k, String(o[k])); app.change(k, String(o[k])); }); }

module.exports = [
  {
    name: 'WV1 welldyn48-01/-13 (partly): killed-well start runs with back-flow off; with back-flow on a start warning and a failure note that names the column',
    wp: WPK,
    run(_a, assert, ctx) {
      const app = app0(ctx), g = app.win, F = require('./_welldyn-shapes.js');
      // the killed-well start fixture (plan §11.1 asks for it in G1–G7; _welldyn-shapes.js is frozen, so it lives here — §10.5)
      const sim = g.WTS_wd_engine.create(app.toWin(F.FIX.oilVert), app.toWin({ start: 'static', static: { kind: 'liquid', liquid: 'water' }, reservoir: { prior: { kind: 'none' }, backflow: false }, events: [{ t: 0, type: 'open' }] }));
      assert.ok(sim.ok);
      const r = sim.run(600);
      assert.ok(r.ok && r.code !== 'STEP_FAIL', 'back-flow off: 600 s without a failed step: ' + JSON.stringify(r));
      assert.ok(sim.fs.p[0] > sim.C.pr, 'the column stays heavier than the reservoir (no drain without back-flow)');
      // the page: static water kill, back-flow on (the default)
      openPage(app, 'oil');
      set(app, { wd_start: 'static', wd_static: 'liquid', wd_liquid: 'water', wd_prior: 'none' });
      P(app).build();
      playUntil(app, 5, 200);
      const v = P(app).verdicts().map((x) => x.t).join(' | ');
      assert.match(v, /The static column starts at BHP .* above p̄r .*back-flow on it drains into the formation/);
      // a failure after it: the note names the column, not the event
      const st = P(app).state();
      st.fail = { t: 40, code: 'STEP_FAIL', cause: 'NEWTON', ev: { t: 0, type: 'open', args: {} }, snapT: null };
      P(app).play();
      assert.match(st.note, /The run stopped at 0:00:40: the time step failed .*The static column starts at BHP/);
      assert.ok(!/It followed the event/.test(st.note), 'the open event is not blamed');
      st.fail = null; st.ended = false;
    },
  },
  {
    name: 'WV2 welldyn48-03/-09/-10: lift presets refused without that lift; gas-lift preset without valves and foamer preset say what they do',
    wp: WPK,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      openPage(app, 'oil');
      let r = P(app).scenario('espstart');
      assert.ok(r && r.ok === false && r.code === 'RANGE', 'ESP preset refused on a well without an ESP');
      assert.match(P(app).state().note, /^Preset not applied: This well has no ESP/);
      r = P(app).scenario('glunload');
      assert.ok(r && r.ok === false, 'gas-lift preset refused on a natural-flow well');
      assert.match(P(app).state().note, /no gas lift/);
      assert.ok(!P(app).state().events.some((e) => e.type === 'esp' || e.type === 'gl'), 'no lift event scheduled');
      // a gas-lift well without designed valves
      openPage(app, 'oil');
      const g = app.win, M = g.WTS_wp_model.read();
      const pf = JSON.parse(app.storage.getItem('wts_page_wellperf')); pf.f.wp_lift = 'gaslift'; pf.f.wp_gl_qinj = 600; app.storage.setItem('wts_page_wellperf', JSON.stringify(pf));
      g.WTS_wp_model.write({ glValves: [] });
      app.hook.nav('home'); app.flush(20); app.hook.nav('welldyn'); app.flush(30);
      assert.strictEqual(g.WTS_wp_model.read().lift.type, 'gaslift', 'a gas-lift well without valves');
      r = P(app).scenario('glunload');
      assert.ok(r.ok, JSON.stringify(r));
      assert.deepStrictEqual(plain(r.events.map((e) => e.type)), ['open', 'gl'], 'gas-lift unloading: open with the lift gas on (WD4)');
      assert.match(P(app).state().note, /No gas-lift valves are designed/);
      void M;
      // the ESP start preset on an ESP well is applied (open at t = 0, then the ESP command — WD4)
      openPage(app, 'esp');
      r = P(app).scenario('espstart');
      assert.ok(r.ok, JSON.stringify(r));
      assert.deepStrictEqual(plain(r.events.map((e) => e.type)), ['open', 'esp']);
      openPage(app, 'gas');
      r = P(app).scenario('foamer');
      assert.ok(r.ok);
      assert.match(P(app).state().note, /A foamer acts only on a loading well/);
    },
  },
  {
    name: 'WV3 welldyn48-04/-05/-15: bean select follows the engine; a good replay load clears the error note; a finished run says "end of run"',
    wp: WPK,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      openPage(app, 'oil');
      app.el('wd_ev_t').value = '0'; app.el('wd_ev_type').value = 'bean'; app.el('wd_ev_v').value = '12';
      assert.ok(P(app).evAdd(), 'bean 12 event');
      set(app, { wd_dur: '0.05' });
      P(app).build();
      playUntil(app, 0.05 * H);
      const sel = app.el('wd_bean');
      assert.strictEqual(sel.value, '12', 'the select shows the engine bean (12 is not in the model list)');
      sel.value = '24'; P(app).play(); P(app).pause();
      assert.strictEqual(sel.value, '24', 'a bean picked but not yet Set survives Play / Pause');
      playUntil(app);
      const k = P(app).kpis().find((x) => x.l === 'Time');
      assert.ok(P(app).state().ended, 'ended');
      assert.ok(/end of run/.test(k.s) && !/paused/.test(k.s), 'Time KPI: ' + k.s);
      const run = P(app).runFile();
      let r = P(app).load('{"not":"a run"}');
      assert.ok(!r.ok && /could not be opened/.test(P(app).state().note));
      r = P(app).load(JSON.stringify(run));
      assert.ok(r.ok, JSON.stringify(r.errors));
      assert.ok(!/could not be opened/.test(P(app).state().note || ''), 'the old error note is cleared');
    },
  },
  {
    name: 'WV4 welldyn48-06/-08: pressureA channels (CSV kPa(a)); event refusal in display units; drift floor for a shut-in well; THP drift shown',
    wp: WPK,
    run(_a, assert, ctx) {
      const app = app0(ctx), g = app.win, E = g.WTS_wd_engine;
      ['pwf', 'pr', 'pint'].forEach((k) => assert.strictEqual(E.CHANNELS.find((c) => c.key === k).cat, 'pressureA', k));
      assert.strictEqual(E.CHANNELS.length, 36, 'key order / count unchanged');
      openPage(app, 'oil');
      set(app, { wd_dur: '0.02' }); P(app).build(); playUntil(app);
      g.WTS_units.setSystem('metric'); app.flush(60);
      const csv = P(app).csv({ system: 'metric' });
      assert.match(csv.split('\n').slice(0, 3).join('\n'), /BHP \(kPa\(a\)\)/, 'CSV BHP header marks absolute pressure');
      app.el('wd_ev_t').value = '1'; app.el('wd_ev_type').value = 'psep'; app.el('wd_ev_v').value = '30000';
      assert.strictEqual(P(app).evAdd(), null, 'refused');
      assert.match(P(app).state().note, /kPa/, 'the refusal quotes kPa: ' + P(app).state().note);
      g.WTS_units.setSystem('imperial'); app.flush(60);
      // drift floor: a shut-in, zero-rate ring reads 0 % (was 100 %)
      const sim = P(app).sim(), R = sim.steady;
      R.ringT = []; R.ringQ = []; R.ringPwf = []; R.ringThp = [];
      for (let i = 0; i < 400; i++) { R.ringT.push(i * 10); R.ringQ.push(i < 340 ? 0 : 1e-6); R.ringPwf.push(2500); R.ringThp.push(i < 340 ? 300 : 300.5); }   // STEADY_DT 10 s: the last two 600 s windows are 280–339 and 340–399
      const c = sim.steadyCheck(600);
      assert.ok(c.dq < 1e-4, 'rate drift floor (was 100 % on 1e-6 vs 0 Mscf/d): ' + c.dq);
      assert.ok(Math.abs(c.dthp - 0.5) < 1e-9 && !c.steady, 'THP drift 0.5 psi reported (' + c.dthp + ') and not steady');
    },
  },
  {
    name: 'WV5 welldyn48-07/-14: k·h vs IPR J warning (hand J 1.537 vs 2); "k implied (IPR-sized)"; IARF window k within 10 % of the late slope',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      app.win.WTS_units.setSystem('imperial'); app.flush(30);
      openPage(app, 'oil');
      set(app, { wd_resmode: 'transient', wd_k: 50, wd_h: 50, wd_phi: 0.2, wd_ct: 1.5e-5, wd_mu: 1, wd_B: 1.2, wd_rw: 0.354, wd_re: 1500, wd_S: 2 });
      P(app).scenario('shutin');
      set(app, { wd_dur: '4' });
      P(app).build();
      assert.strictEqual(P(app).sim().res.mode, 'transient');
      const Jhand = 50 * 50 / (141.2 * 1.2 * 1 * (Math.log(1500 / 0.354) - 0.75 + 2));
      assert.ok(Math.abs(Jhand - 1.537) < 0.001, 'hand Darcy J ' + Jhand);
      playUntil(app);
      const v = P(app).verdicts().map((x) => x.t).join(' | ');
      assert.match(v, /⚠ The entered k·h gives a Darcy J of 1\.537 STB\/d\/psi against the IPR J 2(\.000)? STB\/d\/psi \(-23 %\)/);
      const sum = P(app).summary(), ia = sum.buildup && sum.buildup.iarf;
      assert.ok(ia && ia.provisional === true && ia.n >= 5, 'IARF window found: ' + JSON.stringify(ia));
      assert.ok(Math.abs(ia.k / sum.buildup.k_est - 1) < 0.10, 'IARF k ' + ia.k.toFixed(1) + ' vs late-slope k ' + sum.buildup.k_est.toFixed(1));
      assert.ok(Number.isFinite(ia.S), 'skin from the window');
      assert.strictEqual(ia.pstar, null, 'no Horner p* after a steady prior (infinite producing time)');
      const rs = txt(app.el('wd_rsum'));
      assert.match(rs, /k implied \(IPR-sized\)/); assert.match(rs, /Build-up IARF window/); assert.match(rs, /provisional — not verified against a published example/);
    },
  },
];
