// Well Test Simulator fault fixes after release 6.1.1 (audit of every page; 38-wts-live.js).
//
//   WX1  typing in a page input never disturbs the running test: 2, 20 and 200 psig typed over 150 reach the steady results on the page,
//        the running simulator takes 200 only when the entry is finished (change event); an entry that is put back changes nothing
//   WX2  the toolbar wraps where its buttons do not fit (nothing cut off), the overlays under it and the 3D insets move down by the row
//   WX3  the Trends button in the 2D view shows and hides the strip under the drawing (kept per device), its highlight says what is on
//        screen, and it is disabled with the reason where the strip has no room; the 3D panel keeps its own setting
//   WX4  a half-typed value stays out of the running test when the window or the tab loses the focus (the browser sends change and focusout
//        then, with the field still the active element); it goes in on Enter, or when the field is really left
//   WX5  2D toolbar: the words go before the bar takes a second row, so the trend strip keeps its place; the More menu says why Trends is off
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
// the page's own ResizeObserver callbacks, called by hand (the harness has no layout); returns the elements observed
function observers(app) { const o = { els: [], cbs: [], fire() { o.cbs.forEach((f) => f([])); app.flush(400); } }; app.win.ResizeObserver = function (cb) { o.cbs.push(cb); this.observe = (e) => o.els.push(e); this.unobserve = () => {}; this.disconnect = () => {}; }; return o; }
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
  {
    name: 'WX2 simulator toolbar: wraps instead of cutting buttons off; the overlays and the 3D view make room for the second row',
    wp: WP, integration: true, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, noop = () => {}, ins = [];
      const handle = { dispose: noop, focus: noop, frame: noop, legend: noop, refreshUnits: noop, resize: noop, select: noop, setAutoOrbit: noop, setInsets: (i) => ins.push(i), setInteraction: noop,
        setLabels: noop, setOverlay: noop, setPaused: noop, setQuality: noop, setReducedMotion: noop, view: noop, stats: {} };
      W.WTS_3d = Object.assign({}, W.WTS_3d, { isSupported: () => true, loadThree: () => Promise.resolve({}), hasLocalCopy: () => Promise.resolve(true), mount: () => Promise.resolve(handle) });
      const ro = observers(app); openWts(app); await app.flushAsync(800);
      const css = Array.from(app.document.querySelectorAll('style')).map((e) => e.textContent).join('\n'), rule = /\n?\.wtsl-tb\{([^}]*)\}/.exec(css)[1];
      assert.match(rule, /flex-wrap:wrap/); assert.match(rule, /(^|;)min-height:40px/); assert.ok(!/(^|;)height:/.test(rule), 'no fixed height: ' + rule);
      ['alarm', 'drawer', 'paused', 'notice', 'icard'].forEach((k) => assert.ok(new RegExp('\\[data-mode="3d"\\]:not\\(\\[data-bp=sm\\]\\) \\.wtsl-' + k + '\\{[^}]*top:calc\\(\\d+px \\+ var\\(--tbx,0px\\)\\)').test(css), k + ' follows the bar'));
      // one row (40 px): as before; two rows (76 px): 36 px more
      const viz = app.el('wts_viz'), tb = app.el('wtsl_tb'), gcs = W.getComputedStyle; let h = 40;
      viz.setAttribute('data-bp', 'lg');
      Object.defineProperty(tb, 'offsetHeight', { configurable: true, get: () => h }); W.getComputedStyle = (e) => (e === tb ? { minHeight: '40px', getPropertyValue: () => '' } : gcs(e));
      assert.ok(ro.els.indexOf(tb) >= 0, 'the bar itself is watched: a longer label can wrap it too');
      const go = () => { ro.fire(); return [viz.style.getPropertyValue('--tbx'), ins[ins.length - 1].top]; };
      const one = go(); assert.strictEqual(one[1], 98, 'one row: the insets of before'); assert.ok(one[0] === '' || one[0] === '0px');
      h = 76; assert.deepStrictEqual(go(), ['36px', 134], 'two rows'); h = 40; assert.deepStrictEqual(go(), ['0px', 98], 'one row again');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'WX3 the Trends button in the 2D view shows and hides the strip; disabled with the reason where it has no room',
    wp: WP, integration: true, opts: { console: 'capture' },
    run(app, assert) {
      app.storage.setItem('h2viz3d_prefs', JSON.stringify({ mode: '2d' }));
      const ro = observers(app); openWts(app);
      const b = () => app.find('#wtsl_tb [data-act="trends"]'), strip = () => app.el('wtsl_trends'), stage = app.el('wtsl_stage'), v2 = app.find('.wtsl-view2d');
      let sh = 560; Object.defineProperty(stage, 'clientHeight', { configurable: true, get: () => sh }); Object.defineProperty(v2, 'offsetHeight', { configurable: true, get: () => 320 });
      const go = () => { ro.fire(); return [!strip().hidden, b().classList.contains('on'), b().getAttribute('aria-pressed'), b().disabled]; };
      assert.deepStrictEqual(go(), [true, true, 'true', false], 'the strip is there and the button says so');
      app.click(b()); app.flush(400); assert.deepStrictEqual(go(), [false, false, 'false', false], 'off');
      const p = JSON.parse(app.storage.getItem('h2viz3d_prefs')); assert.deepStrictEqual([p.trends2d, p.trends], [false, false], 'kept; the 3D panel has its own setting');
      app.click(b()); app.flush(400); assert.deepStrictEqual(go(), [true, true, 'true', false], 'on again');
      sh = 380; assert.deepStrictEqual(go(), [false, false, 'false', true], 'no room'); assert.match(b().getAttribute('title'), /^Trends: no room under the drawing in this window — use Max$/);
      sh = 560; assert.deepStrictEqual(go(), [true, true, 'true', false], 'room again'); assert.strictEqual(b().getAttribute('title'), 'Trends');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'WX4 a half-typed value stays out of the running simulator while another window or tab is in front; in on Enter or when the field is left',
    wp: WP, integration: true, opts: { console: 'capture' },
    run(app, assert) {
      const s = openWts(app), R = recorder(s), W = app.win, D = app.document, el = app.el('wts_Psep'), sp = () => s.getState().sep.SP, got = () => R.take().map((i) => i.Psep);
      let front = true; D.hasFocus = () => front;
      const ev = (t) => { el.dispatchEvent(new W.Event(t, { bubbles: true })); };
      const away = () => { front = false; ev('change'); ev('focusout'); app.flush(400); assert.strictEqual(D.activeElement, el, 'still the active field'); };
      el.focus(); typeIn(app, el, '2'); away();
      assert.deepStrictEqual(got(), [], 'nothing sent when the window is left'); assert.strictEqual(sp(), 150); assert.strictEqual(W.WTS_state.flow.inputs.Psep, 2, 'the steady results follow, as before');
      front = true; typeIn(app, el, '20'); typeIn(app, el, '200'); assert.deepStrictEqual(got(), [], 'back, still typing');
      app.key(el, 'Enter'); app.change(el); app.flush(400); let g = got(); assert.ok(g.length && g.every((v) => v === 200), 'Enter: ' + g); assert.strictEqual(sp(), 200);
      // the browser has sent its change event already: Enter alone, without another one, ends the entry too
      typeIn(app, el, '180'); away(); front = true; assert.deepStrictEqual(got(), []); app.key(el, 'Enter'); app.flush(400); g = got(); assert.ok(g.length && g.every((v) => v === 180), 'Enter after coming back: ' + g); assert.strictEqual(sp(), 180);
      // the same when the field is left (Tab, a click elsewhere) without a change event
      typeIn(app, el, '160'); away(); front = true; el.blur(); app.flush(400); g = got(); assert.ok(g.length && g.every((v) => v === 160), 'field left: ' + g); assert.strictEqual(sp(), 160);
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
  {
    name: 'WX5 2D toolbar: the buttons drop their words before the bar takes a second row and the place of the trends; More menu: Trends disabled with the reason',
    wp: WP, integration: true, opts: { console: 'capture' },
    run(app, assert) {
      app.storage.setItem('h2viz3d_prefs', JSON.stringify({ mode: '2d' }));
      const ro = observers(app); openWts(app); const W = app.win, viz = app.el('wts_viz'), tb = app.el('wtsl_tb'), stage = app.el('wtsl_stage'), v2 = app.find('.wtsl-view2d'), gcs = W.getComputedStyle;
      const css = Array.from(app.document.querySelectorAll('style')).map((e) => e.textContent).join('\n'); assert.match(css, /\.wtsl-viz\[data-tight\] \.wtsl-txt-md\{display:none\}/);
      let wide = true, h = 0; W.getComputedStyle = (e) => (e === tb ? { minHeight: '40px', getPropertyValue: () => '' } : gcs(e));
      // with its words the bar takes 76 px in this window, without them 40 px; the stage is what is left of 490 px, the drawing 330 px
      Object.defineProperty(tb, 'offsetHeight', { configurable: true, get: () => (wide || viz.hasAttribute('data-tight') ? 40 : 76) });
      Object.defineProperty(stage, 'clientHeight', { configurable: true, get: () => 490 - tb.offsetHeight - h }); Object.defineProperty(v2, 'offsetHeight', { configurable: true, get: () => 330 });
      Object.defineProperty(viz, 'clientWidth', { configurable: true, get: () => 1100 });
      const go = () => { ro.fire(); return [viz.hasAttribute('data-tight'), !app.el('wtsl_trends').hidden]; };
      assert.deepStrictEqual(go(), [false, true], 'room for the words'); wide = false; assert.deepStrictEqual(go(), [true, true], 'words dropped, strip kept (76 px of bar would leave no room)'); wide = true; assert.deepStrictEqual(go(), [false, true], 'words back');
      // a phone on its side: no room at all
      const item = () => { const b = app.find('#wtsl_tb [data-act="more"]'); assert.ok(b, 'More button'); app.click(b); app.flush(50); const m = app.findAll('.wtsl-mi').find((e) => e.getAttribute('data-act') === 'trends'), r = [text(m), m.getAttribute('aria-checked'), !!m.disabled, m.getAttribute('title') || '']; app.click(b); app.flush(50); return r; };
      assert.deepStrictEqual(item(), ['Trends', 'true', false, '']); h = 200; assert.deepStrictEqual(go(), [false, false]);
      assert.deepStrictEqual(item(), ['Trends (no room here)', 'false', true, 'Trends: no room under the drawing in this window']);
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0); assert.strictEqual(app.consoleErrors().length, 0);
    },
  },
];
