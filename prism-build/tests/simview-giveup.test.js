// A picture that is given up while it is still being built (6.7; fast switching between the views). Before, it was built to its end: up to three pictures lay on
// each other for some seconds, each with its own graphics context, and one that failed to build left its sheet in the page until the page was left.
'use strict';
const { library } = require('./_simview-cad-box.js'), { classic3d } = require('./_simview-stand.js');
const WP = 'SIMVIEW', ALL = ['cad', 'pid', 'inside', 'train', 'lineup', 'ratings', 'cams', 'walk'];
// graphics that count: made and thrown away renderers
function graphics(app, log) { const w = app.win; w.WTS_3d = { isSupported: () => true, loadThree: () => w.Promise.resolve(library(log)) }; }
const LOG = () => ({ made: {}, gone: {}, drawn: 0, ink: [] });
function box(app) { const el = app.document.createElement('div'); app.document.body.appendChild(el); [['clientWidth', 1156], ['clientHeight', 637]].forEach(([k, v]) => Object.defineProperty(el, k, { configurable: true, get: () => v })); return el; }
async function wait(app, until, n) { for (let i = 0; i < (n || 120) && !until(); i++) { app.flush(60); await new Promise((r) => setImmediate(r)); } }
module.exports = [
  {
    name: 'SVG1 every picture: given up at any step of its building it stops soon, says so and leaves nothing: no element, no graphics, no style sheet', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      const V = app.win.WTS_simView, sim = app.win.WTS_sim.create(app.win.WTS_sim.SAMPLE_FLOW, { seed: 1 });
      for (const id of ALL) for (const at of [1, 4, 12]) {
        const log = LOG(); graphics(app, log); const el = box(app), o = app.toWin({ host: 'sim' }); let asked = 0, end = null, all = null; o.getState = () => sim.getState(); o.gone = () => ++asked >= at;
        V.mount(id, el, o).then((h) => { end = 'stands'; all = h; }, (e) => { end = e.code; }); await wait(app, () => end);
        if (end === 'stands') { assert.ok(asked < at, id + ' stands although it was given up at question ' + at); all.dispose(); } else assert.strictEqual(end, 'build', id + ' ' + at);
        if (at === 1 && id !== 'train') assert.strictEqual(end, 'build', id + ' asks before it begins');
        assert.deepStrictEqual([id, at, el.children.length, (log.made.renderer || 0) - (log.gone.renderer || 0), app.findAll('#wsv-css').length], [id, at, 0, 0, 0]); el.remove();
      }
      assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVG2 a P&ID that cannot be built takes its sheet away again', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      const V = app.win.WTS_simView, sim = app.win.WTS_sim.create(app.win.WTS_sim.SAMPLE_FLOW, { seed: 1 }), el = box(app), o = app.toWin({ host: 'sim' }); let n = 0, end = null; o.getState = () => { if (n++) throw new Error('no'); return sim.getState(); };
      o.getLive = () => { throw new Error('no'); }; V.mount('pid', el, o).then(() => { end = 'stands'; }, (e) => { end = e.code; }); await wait(app, () => end); assert.deepStrictEqual([end, el.children.length], ['build', 0]);
    }
  },
  {
    name: 'SVG3 the simulator page: sixteen presses one after the other without a wait end in one picture behind 3D and one behind 2D, and one graphics context', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      const log = LOG(); classic3d(app); graphics(app, log); app.storage.setItem('h2viz3d_prefs', JSON.stringify({ mode: '3d', speed: 1 })); app.click(app.find('.nav-btn[data-p="wts"]')); app.flush(300);
      const c = app.win.WTS_live._internals.ctl(), roots = (id) => Array.from(app.el(id).children).filter((e) => e.classList.contains('wsv')).length; ['wtsl_view3d', 'wtsl_sheet'].forEach((id) => { [['clientWidth', 1156], ['clientHeight', 637]].forEach(([k, v]) => Object.defineProperty(app.el(id), k, { configurable: true, get: () => v })); });
      let most = 0; for (let i = 0; i < 16; i++) { c._debug.choose(ALL[(i * 5) % 8]); if (i % 3) { app.flush(40); await new Promise((r) => setImmediate(r)); } most = Math.max(most, (log.made.renderer || 0) - (log.gone.renderer || 0)); }
      c._debug.choose('pid'); app.flush(40); c._debug.choose('cad'); app.flush(20); c._debug.choose('pid'); app.flush(20); c._debug.choose('inside'); await wait(app, () => c._debug.handle() && c._debug.handle2(), 300); await wait(app, () => false, 20);
      assert.deepStrictEqual([roots('wtsl_view3d'), roots('wtsl_sheet'), log.made.renderer - log.gone.renderer, c._debug.pic('3d'), c._debug.pic('2d')], [1, 1, 1, 'inside', 'pid']); assert.ok(most <= 3, most + ' graphics contexts at once');
      app.hook.nav('home'); app.flush(1000); await wait(app, () => false, 5); assert.deepStrictEqual([log.made.renderer - log.gone.renderer, app.findAll('.wsv').length, app.consoleErrors().length], [0, 0, 0]);
    }
  }
];
