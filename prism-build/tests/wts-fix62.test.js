// Well Test Simulator fault fixes after release 6.1.1 (audit of every page; 38-wts-live.js).
//
//   WX1  typing on the page never disturbs the running test. Set-up field: 2, 20, 200 typed reach the steady results, the running simulator takes the
//        value when the entry is finished; an entry that is put back changes nothing. Strip (6.4): nothing at all happens before Enter
//   WX2  the picture has no bar over it any more (6.4): its insets are 0 and the open card's box
//   WX3  View ▾ Trends under the drawing shows and hides the strip under the 2D drawing (kept per device), its tick says what is on screen, and it is
//        greyed with the reason where the strip has no room
//   WX4  a half-typed value stays out of the running test when the window or the tab loses the focus (the browser sends change and focusout
//        then, with the field still the active element); it goes in on Enter, or when the field is really left
'use strict';

const K = require('./_wts-frame');

const WP = 'WX62';
const text = (el) => String(el ? el.textContent : '').trim();
function openWts(app) {
  require('./_harness.js').classicPictures(app);   // the classic pictures are the subject here
  app.click(app.find('.nav-btn[data-p="wts"]')); app.flush(500);
  const s = app.win.WTS_live && app.win.WTS_live.getSim && app.win.WTS_live.getSim();
  if (!s) throw new Error('live simulator did not start');
  return s;
}
// record what reaches the running simulator, without changing it
function recorder(s) { const log = [], o = s.setFlow; s.setFlow = function (f) { log.push(f.inputs); return o.apply(s, arguments); }; return { take: () => log.splice(0) }; }
// the page's own ResizeObserver callbacks, called by hand (the harness has no layout); returns the elements observed
function observers(app) { const o = { els: [], cbs: [], fire() { o.cbs.forEach((f) => f([])); app.flush(400); } }; app.win.ResizeObserver = function (cb) { o.cbs.push(cb); this.observe = (e) => o.els.push(e); this.unobserve = () => {}; this.disconnect = () => {}; }; return o; }
const typeIn = (app, el, v) => { app.input(el, v, { change: false }); app.flush(400); };       // one key stroke, then the 250 ms recalculation

module.exports = [
  {
    name: 'WX1 the running simulator takes a typed page value only when the entry is finished: a Set-up field at once in the steady results, a strip value nowhere before Enter',
    wp: WP, integration: true, opts: { console: 'capture' },
    run(app, assert) {
      const s = openWts(app), R = recorder(s), W = app.win, sp = () => s.getState().sep.SP; let el = app.el('wts_SGg');
      const page = () => W.WTS_state.flow.inputs.SGg;
      app.el('wts_live').__frame.panes.open('setup'); app.flush(50);
      assert.strictEqual(el.value, '0.65');
      el.focus();
      ['0.7', '0.75', '0.758'].forEach((v) => { typeIn(app, el, v); assert.strictEqual(page(), +v, 'the page shows ' + v); });
      assert.deepStrictEqual(R.take().map((i) => i.SGg), [], 'nothing reaches the running test while typing');
      assert.match(app.document.body.textContent, /Press Enter to send the new value to the running simulator/, 'said');
      app.change(el); app.flush(400);
      let got = R.take().map((i) => i.SGg); assert.ok(got.length >= 1 && got.every((v) => v === 0.758), 'only the finished value: ' + got);
      // a value typed and put back before the field is left: no change event, the simulator keeps 0.758
      typeIn(app, el, '0.8'); app.input(el, '0.758', { change: false }); el.blur(); app.flush(400);
      got = R.take().map((i) => i.SGg); assert.ok(got.every((v) => v === 0.758), 'never 0.8: ' + got); assert.strictEqual(page(), 0.758);
      // the strip: neither the page nor the test takes a value before Enter
      app.el('wts_live').__frame.panes.open('live'); app.flush(50);
      el = app.el('wts_Psep'); assert.strictEqual(sp(), 150); el.focus();
      ['2', '20', '200'].forEach((v) => { typeIn(app, el, v); assert.strictEqual(W.WTS_state.flow.inputs.Psep, 150, 'waits: ' + v); });
      assert.deepStrictEqual(R.take(), []); app.key(el, 'Enter'); app.flush(400);
      assert.deepStrictEqual(R.take().map((i) => i.Psep), [200], 'one Enter, one change'); assert.strictEqual(sp(), 200);
      // a change of another control while nothing is typed goes through at once; so do the buttons of the equipment card
      app.select('wts_bypass', '1'); app.flush(50); assert.strictEqual(R.take().map((i) => i.bypass).pop(), true, 'select');
      app.select('wts_bypass', '0'); app.flush(400); R.take();
      const b0 = W.WTS_state.flow.inputs.bean; W.WTS_live._internals.setHostInput('wts_bean', b0 + 4, null, 'change'); app.flush(50);
      assert.strictEqual(R.take().map((i) => i.bean).pop(), b0 + 4, 'bean +4');
      // a script that writes an input without the user typing in it (a restore) is not held back
      app.input('wts_Pwh', '2900'); app.flush(400); assert.strictEqual(R.take().map((i) => i.Pwh).pop(), 2900, 'not typed, not held');
      // the page is left in the middle of an entry: no timer, no error
      app.el('wts_live').__frame.panes.open('live'); el.focus(); typeIn(app, el, '9'); app.hook.nav('home'); app.flush(5000);
      assert.strictEqual(sp(), 200, 'an unfinished entry never reached the test');
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'WX2 nothing lies over the picture: the insets are 0; an open card gives its box, so the picture moves aside',
    wp: WP, integration: true, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, noop = () => {}, ins = [];
      const handle = { dispose: noop, focus: noop, frame: noop, legend: noop, refreshUnits: noop, resize: noop, select: noop, setAutoOrbit: noop, setInsets: (i) => ins.push(i), setInteraction: noop,
        setLabels: noop, setOverlay: noop, setPaused: noop, setQuality: noop, setReducedMotion: noop, view: noop, stats: {} };
      W.WTS_3d = Object.assign({}, W.WTS_3d, { isSupported: () => true, loadThree: () => Promise.resolve({}), hasLocalCopy: () => Promise.resolve(true), mount: () => Promise.resolve(handle) });
      const ro = observers(app); openWts(app); await app.flushAsync(800);
      const J = (o) => JSON.parse(JSON.stringify(o)), last = () => { ro.fire(); return J(ins[ins.length - 1]); };
      assert.deepStrictEqual(last(), { top: 0, bottom: 0, left: 0, right: 0, card: null });
      const card = app.el('wtsl_card'), v3 = app.el('wtsl_view3d');
      v3.getBoundingClientRect = () => ({ left: 200, top: 160, width: 1156, height: 643, right: 1356, bottom: 803 });
      card.getBoundingClientRect = () => ({ left: 996, top: 170, width: 350, height: 500, right: 1346, bottom: 670 });
      W.WTS_live._internals.ctl()._debug.openCard('separator'); app.flush(300);
      assert.deepStrictEqual(last().card, { x: 796, y: 10, w: 350, h: 500 }, 'the card in the coordinates of the picture');
      app.click(card.querySelector('[data-act="close-card"],[data-act="card-close"],.x')); app.flush(300);
      assert.strictEqual(last().card, null, 'closed');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'WX3 View ▾ Trends under the drawing shows and hides the strip; greyed with the reason where it has no room',
    wp: WP, integration: true, opts: { console: 'capture' },
    run(app, assert) {
      app.storage.setItem('h2viz3d_prefs', JSON.stringify({ mode: '2d' }));
      const ro = observers(app); openWts(app);
      const b = () => { K.open(app, 'view'); app.click(K.btn(app, 'view')); K.open(app, 'view'); return K.row(app, 'view', 'trends'); }, strip = () => app.el('wtsl_trends'), stage = app.el('wtsl_stage'), v2 = app.find('.wtsl-view2d');
      let sh = 560; Object.defineProperty(stage, 'clientHeight', { configurable: true, get: () => sh }); Object.defineProperty(v2, 'offsetHeight', { configurable: true, get: () => 320 });
      const go = () => { ro.fire(); const x = b(); return [!strip().hidden, x.getAttribute('aria-checked'), K.off(x)]; };
      assert.deepStrictEqual(go(), [true, 'true', false], 'the strip is there and the row says so');
      app.click(b()); app.flush(400); assert.deepStrictEqual(go(), [false, 'false', false], 'off');
      const p = JSON.parse(app.storage.getItem('h2viz3d_prefs')); assert.deepStrictEqual([p.trends2d, p.trends], [false, false], 'kept; the 3D panel has its own setting');
      app.click(b()); app.flush(400); assert.deepStrictEqual(go(), [true, 'true', false], 'on again');
      sh = 380; assert.deepStrictEqual(go(), [false, 'false', true], 'no room'); assert.strictEqual(text(b().querySelector('small')), 'Trends: no room under the drawing in this window');
      sh = 560; assert.deepStrictEqual(go(), [true, 'true', false], 'room again');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'WX4 a half-typed value stays out of the running simulator while another window or tab is in front; in on Enter or when the field is left',
    wp: WP, integration: true, opts: { console: 'capture' },
    run(app, assert) {
      const s = openWts(app), R = recorder(s), W = app.win, D = app.document, el = app.el('wts_SGg'), got = () => R.take().map((i) => i.SGg);
      app.el('wts_live').__frame.panes.open('setup'); app.flush(50);
      let front = true; D.hasFocus = () => front;
      const ev = (t) => { el.dispatchEvent(new W.Event(t, { bubbles: true })); };
      const away = () => { front = false; ev('change'); ev('focusout'); app.flush(400); assert.strictEqual(D.activeElement, el, 'still the active field'); };
      el.focus(); typeIn(app, el, '0.7'); away();
      assert.deepStrictEqual(got(), [], 'nothing sent when the window is left'); assert.strictEqual(W.WTS_state.flow.inputs.SGg, 0.7, 'the steady results follow, as before');
      front = true; typeIn(app, el, '0.72'); typeIn(app, el, '0.725'); assert.deepStrictEqual(got(), [], 'back, still typing');
      app.key(el, 'Enter'); app.change(el); app.flush(400); let g = got(); assert.ok(g.length && g.every((v) => v === 0.725), 'Enter: ' + g);
      // the browser has sent its change event already: Enter alone, without another one, ends the entry too
      typeIn(app, el, '0.68'); away(); front = true; assert.deepStrictEqual(got(), []); app.key(el, 'Enter'); app.flush(400); g = got(); assert.ok(g.length && g.every((v) => v === 0.68), 'Enter after coming back: ' + g);
      // the same when the field is left (Tab, a click elsewhere) without a change event
      typeIn(app, el, '0.66'); away(); front = true; el.blur(); app.flush(400); g = got(); assert.ok(g.length && g.every((v) => v === 0.66), 'field left: ' + g);
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
];
