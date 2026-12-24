// Well Test Simulator fault fixes after release 6.1.1 (audit of every page; 38-wts-live.js).
//
//   WX1  typing in a page input never disturbs the running test: 2, 20 and 200 psig typed over 150 reach the steady results on the page,
//        the running simulator takes 200 only when the entry is finished (change event); an entry that is put back changes nothing
'use strict';

const WP = 'WX62';
const text = (el) => String(el ? el.textContent : '').trim();
function openWts(app) {
  app.click(app.find('.nav-btn[data-p="wts"]')); app.flush(500);
  const s = app.win.WTS_live && app.win.WTS_live.getSim && app.win.WTS_live.getSim();
  if (!s) throw new Error('live simulator did not start');
  return s;
}
// record what reaches the running simulator, without changing it
function recorder(s) { const log = [], o = s.setFlow; s.setFlow = function (f) { log.push(f.inputs); return o.apply(s, arguments); }; return { take: () => log.splice(0) }; }
const typeIn = (app, el, v) => { app.input(el, v, { change: false }); app.flush(400); };       // one key stroke, then the 250 ms recalculation

module.exports = [
  {
    name: 'WX1 the running simulator takes a typed page value only when the entry is finished; the steady results follow the typing',
    wp: WP, integration: true, opts: { console: 'capture' },
    run(app, assert) {
      const s = openWts(app), R = recorder(s), W = app.win, el = app.el('wts_Psep');
      const page = () => W.WTS_state.flow.inputs.Psep, sp = () => s.getState().sep.SP;
      assert.strictEqual(el.value, '150'); assert.strictEqual(sp(), 150);
      el.focus();
      ['2', '20', '200'].forEach((v) => { typeIn(app, el, v); assert.strictEqual(page(), +v, 'the page shows ' + v); });
      assert.deepStrictEqual(R.take().map((i) => i.Psep), [], 'nothing reaches the running test while typing'); assert.strictEqual(sp(), 150);
      assert.strictEqual(app.findAll('.wtsl-toast').filter((t) => /Press Enter to send the new value to the running simulator/.test(text(t))).length, 1, 'said once');
      app.change(el); app.flush(400);
      let got = R.take().map((i) => i.Psep); assert.ok(got.length >= 1 && got.every((v) => v === 200), 'only the finished value: ' + got); assert.strictEqual(sp(), 200);
      // a value typed and put back before the field is left: no change event, the simulator keeps 200
      typeIn(app, el, '3'); app.input(el, '200', { change: false }); el.blur(); app.flush(400);
      got = R.take().map((i) => i.Psep); assert.ok(got.every((v) => v === 200), 'never 3: ' + got); assert.strictEqual(sp(), 200); assert.strictEqual(page(), 200);
      // a change of another control while nothing is typed goes through at once; so do the buttons of the equipment card
      app.select('wts_bypass', '1'); app.flush(50); assert.strictEqual(R.take().map((i) => i.bypass).pop(), true, 'select');
      app.select('wts_bypass', '0'); app.flush(400); R.take();
      const b0 = W.WTS_state.flow.inputs.bean; W.WTS_live._internals.setHostInput('wts_bean', b0 + 4, null, 'change'); app.flush(50);
      assert.strictEqual(R.take().map((i) => i.bean).pop(), b0 + 4, 'bean +4');
      // a script that writes an input without the user typing in it (a restore) is not held back
      app.input('wts_Pwh', '2900', { change: false }); app.flush(400); assert.strictEqual(R.take().map((i) => i.Pwh).pop(), 2900, 'not typed, not held');
      // the page is left in the middle of an entry: no timer, no error
      el.focus(); typeIn(app, el, '9'); app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(sp(), 200, 'an unfinished entry never reached the test');
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
];
