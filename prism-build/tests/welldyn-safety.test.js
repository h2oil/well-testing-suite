// Well Dynamics — 4.6.2 calculation and safety fixes (audit welldyn-01 … welldyn-04), on the real engine and the Well Performance examples.
//
// WSF1 shut in an ESP well with no surface choke (the esp example): the wellhead closes (no surface flow), the pump stops with the well,
//      the BHP builds up to p̄r (IPR reservoir: q = J(p̄r − pwf) = 0 ⇒ pwf = p̄r); Open restarts the pump and the well returns to its rate
// WSF2 shut in a gas-lift well with no surface choke (the gl example): no surface flow, the surface lift gas stops, the BHP builds to p̄r;
//      the intermittent (timer) programme stops the flow in each shut period and restores it after
// WSF3 bean 0 is a shut-in at the choke: no STEP_FAIL, the run equals the Shut in event bit for bit; a later bean > 0 reopens the well
// WSF4 a separator pressure above the flowing THP: no STEP_FAIL — the well dies, is held blocked in (flag BLOCKED_IN) and the run goes on
// WSF5 an ESP turned down to 30 Hz under a column it cannot lift: no STEP_FAIL — the underload protection trips the pump as at 40 Hz
// WSF6 events editor and toolbar range checks: bean −5 / 999, separator −500 / above p̄r, ESP 500 Hz, lift values on the wrong lift are refused
//      with the reason in #wd_note and never listed; the engine logs an event it ignored as 'ignored', not 'applied'
// WSF8 the KPI strip says 'choke closed' for bean 0 on a choked well and 'wellhead closed' for a shut-in well without a choke
// WSF7 the scenario schedule (preset and user events) is kept in the page record (x.events) and comes back after a reload; a 4.6.1
//      record without it gets the selected preset's events, so the Preset selector and the events agree
'use strict';

const WPK = 'WD462';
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
function sim(app, k, events, extra) {
  const g = app.win, M = loadWell(app, k);
  const s = g.WTS_wd_engine.create(M, app.toWin(Object.assign({ start: 'steady', events }, extra || {})));
  if (!s.ok) throw new Error('create ' + k + ': ' + s.code);
  return s;
}
// run to t and return a copy of the readouts
function at(s, t) {
  const r = s.run(t - s.state.t);
  const S = s.state;
  return { ok: r.stopped !== 'error' && !s.ended && S.flags.every((f) => f.code !== 'STEP_FAIL'), stopped: r.stopped, code: r.code, t: S.t, qL: S.surface.qL, qg: S.surface.qg, qinj: S.surface.qinj, thp: S.surface.thp, pwf: S.bottom.pwf,
    open: S.open, state: S.well.state, reason: S.well.reason, esp: S.lift.esp ? plain(S.lift.esp) : null, flags: S.flags.map((f) => f.code) };
}
const P = (app) => app.win.WTS_welldyn_page;
function openPage(app, k) {
  loadWell(app, k);
  ['wts_page_welldyn', 'wtspref_wd_speed', 'wtspref_wd_tab'].forEach((x) => app.storage.removeItem(x));
  app.hook.nav('home'); app.flush(30);
  app.hook.nav('welldyn'); app.flush(30);
  P(app).build();
}

module.exports = [
  {
    name: 'WSF1 ESP well without a surface choke: Shut in closes the wellhead, the pump stops, the BHP builds to p̄r; Open restarts it (audit welldyn-01)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx), s = sim(app, 'esp', [{ t: 0.25 * H, type: 'shutin' }, { t: 0.5 * H, type: 'open' }]);
      assert.strictEqual(s.C.choke.present, false, 'the esp example has no surface choke');
      const f0 = at(s, 0.24 * H);
      assert.ok(f0.qL > 1000 && f0.esp.freq > 59, 'flowing on the pump before the shut-in: ' + f0.qL.toFixed(1));
      const a = at(s, 0.49 * H), pr = s.C.pr;
      assert.ok(a.ok, 'no STEP_FAIL');
      assert.strictEqual(a.open, 0); assert.strictEqual(a.state, 'shutin');
      assert.strictEqual(a.qL, 0, 'no surface liquid after the shut-in (4.6.1: 1,806.6 STB/d)');
      assert.strictEqual(a.qg, 0, 'no surface gas');
      assert.strictEqual(a.esp.freq, 0, 'the pump stopped with the well');
      // hand check: the IPR reservoir with no flow at the sandface gives pwf = p̄r
      assert.ok(Math.abs(a.pwf - pr) < 2, 'BHP built up to p̄r: ' + a.pwf.toFixed(1) + ' vs ' + pr);
      assert.ok(a.thp > f0.thp + 50, 'the closed-in THP rose: ' + f0.thp.toFixed(1) + ' → ' + a.thp.toFixed(1));
      const b = at(s, 1.25 * H);
      assert.ok(b.ok && b.open === 1 && b.esp.freq > 59, 'reopened, pump back at speed');
      assert.ok(Math.abs(b.qL / f0.qL - 1) < 0.01, 'back to the rate before the shut-in: ' + b.qL.toFixed(1) + ' vs ' + f0.qL.toFixed(1));
    },
  },
  {
    name: 'WSF2 gas-lift well without a surface choke: Shut in stops the flow and the surface lift gas, BHP → p̄r; the intermittent programme cycles the flow (audit welldyn-01)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx), s = sim(app, 'gl', [{ t: 0.25 * H, type: 'shutin' }]);
      assert.strictEqual(s.C.choke.present, false, 'the gl example has no surface choke');
      const f0 = at(s, 0.24 * H);
      assert.ok(f0.qL > 500 && f0.qinj > 0, 'lifted before the shut-in');
      const a = at(s, 0.75 * H), pr = s.C.pr;
      assert.ok(a.ok && a.open === 0 && a.state === 'shutin');
      assert.strictEqual(a.qL, 0, 'no surface liquid (4.6.1: ≈ 1,219 STB/d)');
      assert.strictEqual(a.qinj, 0, 'the surface lift gas stops with the well');
      assert.ok(Math.abs(a.pwf - pr) < 2, 'BHP built up to p̄r: ' + a.pwf.toFixed(1) + ' vs ' + pr);
      // intermittent: 0.25 h open / 0.25 h shut × 1 from t = 0
      const c = sim(app, 'gl', [{ t: 0, type: 'cycle', args: { mode: 'timer', open_h: 0.25, shut_h: 0.25, cycles: 1 } }]);
      const c1 = at(c, 0.45 * H), c2 = at(c, 1.0 * H);
      assert.ok(c1.ok && c1.open === 0 && c1.qL === 0, 'no flow in the shut period: ' + c1.qL);
      assert.ok(c2.ok && c2.open === 1 && c2.qL > 500, 'flowing again after it: ' + c2.qL.toFixed(1));
    },
  },
  {
    name: 'WSF3 bean 0 is a shut-in at the choke: no STEP_FAIL, bit-identical to Shut in; a later bean > 0 reopens (audit welldyn-02)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      const a = sim(app, 'oil', [{ t: 0.25 * H, type: 'bean', args: { bean64: 0 } }, { t: 0.75 * H, type: 'bean', args: { bean64: 32 } }]);
      const b = sim(app, 'oil', [{ t: 0.25 * H, type: 'shutin' }]);
      const f0 = at(a, 0.2 * H);
      const ra = at(a, 0.7 * H), rb = at(b, 0.7 * H);
      assert.ok(ra.ok, 'no STEP_FAIL (4.6.1: STEP_FAIL at 0:35:13)');
      assert.strictEqual(ra.state, 'shutin'); assert.strictEqual(ra.open, 0);
      assert.strictEqual(ra.pwf, rb.pwf, 'the same build-up as Shut in (BHP)');
      assert.strictEqual(ra.thp, rb.thp, 'the same build-up as Shut in (THP)');
      const rc = at(a, 1.75 * H);
      assert.ok(rc.ok && rc.open === 1, 'bean 32 reopened the well');
      assert.ok(Math.abs(rc.qL / f0.qL - 1) < 0.02, 'back on the bean-32 rate: ' + rc.qL.toFixed(1) + ' vs ' + f0.qL.toFixed(1));
    },
  },
  {
    name: 'WSF4 separator above the flowing THP: the well dies and is held blocked in, no STEP_FAIL (audit welldyn-02)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx), s = sim(app, 'oil', [{ t: 0.25 * H, type: 'psep', args: { psig: 600 } }, { t: 1.25 * H, type: 'psep', args: { psig: 100 } }]);
      let tog = 0, prev = false;
      s.on('step', () => { const b = !!s.state.ctl.blocked; if (b !== prev) { tog++; prev = b; } });
      const f0 = at(s, 0.24 * H);
      assert.ok(f0.thp - 14.696 < 600, 'the flowing THP is below the new separator pressure: ' + (f0.thp - 14.696).toFixed(1) + ' psig');
      const a = at(s, 1.25 * H);
      assert.ok(a.ok, 'no STEP_FAIL (4.6.1: STEP_FAIL at 0:39:13): ' + a.stopped + ' ' + a.code);
      assert.strictEqual(a.state, 'dead', a.state + ' — ' + a.reason);
      assert.ok(a.flags.indexOf('BLOCKED_IN') !== -1, 'BLOCKED_IN flagged: ' + a.flags.join(','));
      assert.ok(a.qL < 1, 'no flow at the surface: ' + a.qL);
      assert.ok(a.pwf > f0.pwf + 100, 'the bottom builds up: ' + f0.pwf.toFixed(1) + ' → ' + a.pwf.toFixed(1));
      // the hold has a band (blocked below p_dn + 5 psi, reopened above p_dn + 25 psi): a dead well does not toggle at every step
      assert.ok(tog >= 1 && tog < 20, 'blocked / reopened ' + tog + ' times in 1 h');
      // not a trap: the separator back to 100 psig and the well flows again on its own
      const b = at(s, 2.25 * H);
      assert.ok(b.ok && b.open === 1 && !s.state.ctl.blocked, 'reopened');
      assert.ok(Math.abs(b.qL / f0.qL - 1) < 0.05, 'flowing again at the 100 psig rate: ' + b.qL.toFixed(1) + ' vs ' + f0.qL.toFixed(1));
    },
  },
  {
    name: 'WSF5 ESP turned down to 30 Hz under a column it cannot lift: an underload trip, no STEP_FAIL (audit welldyn-02)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx), s = sim(app, 'esp', [{ t: 0.25 * H, type: 'esp', args: { on: true, freq: 30 } }]);
      const a = at(s, 0.75 * H);
      assert.ok(a.ok, 'no STEP_FAIL (4.6.1: STEP_FAIL at 0:31:16)');
      assert.strictEqual(a.state, 'esp_tripped', a.state + ' — ' + a.reason);
      assert.ok(a.qL < 1, 'no surface flow');
    },
  },
  {
    name: 'WSF6 events editor and toolbar: out-of-range values are refused with the reason, never listed; an ignored engine event is not "applied" (audit welldyn-03)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      openPage(app, 'oil');
      const add = (t, type, v) => { app.el('wd_ev_t').value = String(t); app.el('wd_ev_type').value = type; app.el('wd_ev_v').value = String(v); return P(app).evAdd(); };
      const n0 = P(app).state().events.length;
      [['bean', -5, /between 0 and/], ['bean', 999, /between 0 and 128\/64/], ['psep', -500, /at least 0 psig/], ['psep', 5000, /below p̄r/], ['esp', 50, /no ESP/], ['gl', 300, /no gas lift/]].forEach(([ty, v, re]) => {
        const r = add(1, ty, v);
        assert.strictEqual(r, null, ty + ' ' + v + ' refused');
        assert.match(String(P(app).state().note || ''), re, ty + ' ' + v + ': ' + String(P(app).state().note || ''));
      });
      assert.strictEqual(P(app).state().events.length, n0, 'nothing listed');
      assert.ok(add(1, 'bean', 0) && add(1.5, 'bean', 24) && add(2, 'psep', 150), 'in-range values are added');
      assert.strictEqual(P(app).state().events.length, n0 + 3);
      // toolbar: the separator field goes through the same check
      app.input('wd_psep', '-500');
      app.click('wd_psep_go');
      assert.match(String(P(app).state().note || ''), /at least 0 psig/, 'toolbar separator refused');
      // ESP well: 500 Hz refused, 45 Hz accepted
      openPage(app, 'esp');
      assert.strictEqual(add(1, 'esp', 500), null, 'ESP 500 Hz refused');
      assert.match(String(P(app).state().note || ''), /between 30 and 90 Hz/);
      assert.ok(add(1, 'esp', 45), 'ESP 45 Hz added');
      assert.strictEqual(add(1, 'bean', 32), null, 'no choke on the esp example');
      assert.match(String(P(app).state().note || ''), /no surface choke/);
      // the engine marks an event it did not act on, and the table says so
      const s = P(app).sim();
      s.setChoke(-5);
      const last = s.log[s.log.length - 1];
      assert.ok(last.type === 'bean' && /0 or more|no surface choke/.test(last.ignored || ''), 'logged as ignored: ' + JSON.stringify(last));
    },
  },
  {
    name: 'WSF7 the scenario schedule is saved with the page and restored after a reload; a 4.6.1 record gets the preset events (audit welldyn-04)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      openPage(app, 'oil');
      P(app).scenario('beanup');
      app.el('wd_ev_t').value = '3.5'; app.el('wd_ev_type').value = 'bean'; app.el('wd_ev_v').value = '20';
      app.click(app.find('#wd_root [data-act="evadd"]'));
      app.flush(1000);
      const ev0 = plain(P(app).state().events);
      assert.strictEqual(ev0.length, 4, 'three preset events and one user event');
      const rec = JSON.parse(app.storage.getItem('wts_page_welldyn') || '{}');
      assert.ok(rec.x && Array.isArray(rec.x.events) && rec.x.events.length === 4, 'x.events in the page record');
      // reload: leave, forget the in-memory schedule, open again
      app.hook.nav('home'); app.flush(30);
      P(app).state().events = [];
      app.hook.nav('welldyn'); app.flush(30);
      assert.strictEqual(app.el('wd_preset').value, 'beanup');
      assert.deepStrictEqual(plain(P(app).state().events).map((e) => [e.t, e.type, e.args.bean64]), ev0.map((e) => [e.t, e.type, e.args.bean64]), 'the schedule came back');
      assert.deepStrictEqual(plain(P(app).sim().opts.events || []).length, 4, 'the simulator was built with it');
      // a record written by 4.6.1 (no x): the preset's events, never an empty table under a non-steady preset
      app.hook.nav('home'); app.flush(30);
      const r2 = JSON.parse(app.storage.getItem('wts_page_welldyn')); delete r2.x; app.storage.setItem('wts_page_welldyn', JSON.stringify(r2));
      P(app).state().events = [];
      app.hook.nav('welldyn'); app.flush(30);
      assert.strictEqual(P(app).state().events.length, 3, 'the bean-up preset events: ' + JSON.stringify(plain(P(app).state().events)));
      // stored text is data: a bad record entry is dropped
      app.hook.nav('home'); app.flush(30);
      const r3 = JSON.parse(app.storage.getItem('wts_page_welldyn')); r3.x = { events: [{ t: 'x', type: 'bean' }, { t: 60, type: '<img>', args: {} }, { t: 120, type: 'shutin', args: {} }] };
      app.storage.setItem('wts_page_welldyn', JSON.stringify(r3));
      P(app).state().events = [];
      app.hook.nav('welldyn'); app.flush(30);
      assert.deepStrictEqual(plain(P(app).state().events).map((e) => e.type), ['shutin'], 'only the valid entry is kept');
      app.hook.nav('home'); app.flush(30);
    },
  },
  {
    name: 'WSF8 KPI strip: bean 0 on a choked well reads "choke closed" (4.6.1: "no choke"); a shut-in well without a choke reads "wellhead closed" (audit welldyn-01 / -02)',
    wp: WPK, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      openPage(app, 'oil');
      P(app).step();
      P(app).sim().setChoke(0);
      for (let i = 0; i < 5; i++) P(app).step();
      const k1 = P(app).kpis()[0];
      assert.strictEqual(k1.s, 'choke closed', JSON.stringify(k1));
      openPage(app, 'esp');
      P(app).step();
      P(app).shut();
      for (let i = 0; i < 5; i++) P(app).step();
      const k2 = P(app).kpis()[0];
      assert.strictEqual(k2.s, 'wellhead closed', JSON.stringify(k2));
      assert.strictEqual(P(app).sim().state.surface.qL, 0, 'no surface flow');
      app.hook.nav('home'); app.flush(30);
    },
  },
];
