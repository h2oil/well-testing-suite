// livedata-form67.test.js — Form data of Mini WellOS and the simulator page show the same well (6.7).
// Before: a well without entries ran on the sample flow of the engine with the old laws (69 °F behind the choke against 126 °F on the simulator page), and a
// well with entries whose simulator page had not been opened since the start of the app ran on the same sample instead of its own values.
'use strict';
const WP = 'LIVE';
// every number of two states that differs by more than `rel`; the time stamp and the CK-102 leg, which is out of the spread, left out
function diff(a, b, rel) {
  const out = []; (function go(x, y, p) {
    new Set(Object.keys(x || {}).concat(Object.keys(y || {}))).forEach((k) => {
      const u = x && x[k], v = y && y[k], at = p + '.' + k; if (/^\.(flowTs|inputs\.bean2|inputs\.ck2Pos|nodes\.heaterChoke\.bean)$/.test(at)) return;
      if ((u && typeof u === 'object') || (v && typeof v === 'object')) go(u, v, at); else if (u !== v && !(typeof u === 'number' && typeof v === 'number' && Math.abs(u - v) <= rel * Math.max(1, Math.abs(u)))) out.push(at + ' ' + u + ' / ' + v);
    });
  })(a, b, ''); return out;
}
const state = (app) => app.win.WTS_modbus.makeFormModel({ seed: 5 }).state();
module.exports = [
  {
    name: 'LF67a a well without entries: Form data has the numbers the simulator page works out from its start values', wp: WP, opts: { fromSources: true, console: 'capture' },
    run(app, assert) {
      app.hook.nav('wellos'); app.flush(2000); assert.ok(!app.win.WTS_lastCalc, 'nothing worked out yet'); const before = state(app);
      app.hook.nav('wts'); app.flush(3000); assert.ok(app.win.WTS_lastCalc.flow.choke.jtG > 0.03, 'today\'s laws'); const after = state(app);
      assert.deepEqual(diff(before, after, 2e-4), []); assert.ok(Math.abs(before.nodes.choke.T - 126.3) < 0.1, 'behind the choke ' + before.nodes.choke.T);
      assert.ok(!app.win.WTS_sim.SAMPLE_FLOW.choke.jtG, 'the sample of the engine stays as the frozen engines need it');
    }
  },
  {
    name: 'LF67b a well with entries: Form data runs on them although the simulator page was not opened since the start of the app', wp: WP, opts: { fromSources: true, console: 'capture' },
    run(app, assert) {
      app.hook.nav('wts'); app.flush(3000); const e = app.win.document.getElementById('wts_Pwh'); e.value = '5000'; e.dispatchEvent(new app.win.Event('input', { bubbles: true })); app.win.calcWTS(); app.flush(5000); const want = state(app);
      assert.ok(Math.abs(want.nodes.wellhead.P - 5000) < 5, 'page ' + want.nodes.wellhead.P); app.hook.nav('home'); app.flush(2000);
      const again = app.reload(); let asked = 0; const W = again.win, own = W.WTS_workOut; W.WTS_workOut = function (p) { asked++; return own(p); };
      again.hook.nav('wellos'); again.flush(4000); assert.deepEqual(diff(state(again), want, 1e-6), []); assert.equal(asked, 1, 'worked out once'); assert.equal(again.consoleErrors().length, 0);
      assert.equal(again.win.document.getElementById('wts_Pwh'), null, 'the page that is open stays'); W.WTS_project.clearAll(); again.flush(3000); assert.ok(Math.abs(state(again).nodes.wellhead.P - 3000) < 5, 'a new project: the start values');
    }
  }
];
