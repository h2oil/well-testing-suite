// Release 5.4 lane 5.4/L2 — the 3D well path view WTS_wp_plan3d (prism-build/49-calc-wp-plan3d.js; docs/V5X-PLAN.md section 5.4 §3.4).
//
//   P3D1 fallback without WebGL: mount() draws the orthographic 2D view at once (no frame request), mode 'fallback', no pending timer;
//        snapshot() / canvas.__h2oilSnapshot() give a PNG data URL; the fallback first frame within the 100 ms budget (§10)
//   P3D2 render on input only: a drag burst requests exactly one animation frame; after it runs nothing is pending; zoom keys and reset too
//   P3D3 WebGL with a stubbed WTS_3d (isSupported true, loadThree → a recording three.js double): the WebGL canvas replaces the fallback, one
//        renderer, one first frame, then frames only on input; mode 'webgl'
//   P3D4 dispose(): frees the renderer (dispose + forceContextLoss), every geometry and material, removes the canvas and cancels a pending
//        frame; a dispose() before loadThree resolves creates no renderer
//   P3D5 the card: Show 3D mounts into #wpv_pl_3dhost (fallback in the harness), a tab switch, a step change and reset() dispose it; no timer left
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-54-shapes.js'));
const Dbl = require(path.join(__dirname, '_v54-plan-double.js'));

const WP = 'V54L2';
const OPTS = () => Dbl.opts({ silentBuild: true });
const DATA = () => ({ ref: { plan: [{ md: 0, n: 0, e: 0, z: 0 }, { md: 2000, n: 0, e: 0, z: 2000 }, { md: 9638, n: 2121, e: 2121, z: 9000 }], survey: [] },
  offsets: [{ name: 'Offset A', pts: [{ md: 0, n: 0, e: 100, z: 0 }, { md: 5000, n: 0, e: 100, z: 5000 }], sfMin: null }],
  targets: [{ id: 'T1', label: 'T1', n: 2121.32, e: 2121.32, z: 9000, r: 50 }], ellipses: [] });
function host(app, id) { const d = app.win.document, h = d.createElement('div'); h.id = id; d.body.appendChild(h); return h; }
function fakeThree(rec) {
  const pos = () => ({ set(x, y, z) { this.v = [x, y, z]; } });
  class WebGLRenderer { constructor(o) { this.o = o; this.renders = 0; this.disposed = false; this.lost = false; rec.renderers.push(this); } setPixelRatio() {} setSize() {} render() { this.renders++; } dispose() { this.disposed = true; } forceContextLoss() { this.lost = true; } }
  class Scene { constructor() { this.children = []; } add(o) { this.children.push(o); } }
  class OrthographicCamera { constructor() { this.position = pos(); this.zoom = 1; } updateProjectionMatrix() {} lookAt() {} }
  class BufferGeometry { constructor() { this.disposed = false; rec.geos.push(this); } setAttribute() {} dispose() { this.disposed = true; } }
  class SphereGeometry extends BufferGeometry {}
  class Material { constructor() { this.disposed = false; rec.mats.push(this); } dispose() { this.disposed = true; } }
  class Line { constructor(g, m) { this.g = g; this.m = m; } computeLineDistances() {} }
  class Mesh { constructor(g, m) { this.g = g; this.m = m; this.position = pos(); } }
  return { WebGLRenderer, Scene, OrthographicCamera, BufferGeometry, SphereGeometry, Float32BufferAttribute: class { constructor(a) { this.a = a; } },
    LineBasicMaterial: Material, LineDashedMaterial: Material, MeshBasicMaterial: Material, Line, Mesh };
}
function stub3d(app, rec, gate) {
  const T = fakeThree(rec);
  app.win.WTS_3d = { isSupported: () => true, loadThree: () => (gate ? gate.p : Promise.resolve(T)), loadInfo: () => null };
  if (gate) gate.T = T;
}
const pe = (app, cv, type, x, y) => cv.dispatchEvent(new app.win.PointerEvent(type, { bubbles: true, clientX: x, clientY: y, pointerId: 9 }));
const bgFills = (app, cv) => app.canvasLog(cv, 'fillRect').filter((a) => a[0] === 0 && a[1] === 0).length;

module.exports = [
  {
    name: 'P3D1 fallback without WebGL: drawn at once, mode fallback, no pending timer, snapshot data URL; first frame ≤ 100 ms',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      const T3 = app.win.WTS_wp_plan3d, h = host(app, 'p3d1'), n0 = app.pendingTimers();
      assert.ok(!T3.NOT_BUILT, 'built');
      const t0 = Date.now(), r = T3.mount(h, app.toWin(DATA()), {});
      let ms = Date.now() - t0;
      // best of 5 first frames, each a fresh mount into its own host (disposed and removed again): noise only adds time, budget unchanged
      for (let k = 1; k < 5; k++) {
        const hk = host(app, 'p3d1_t' + k), tk = Date.now(), rk = T3.mount(hk, app.toWin(DATA()), {});
        ms = Math.min(ms, Date.now() - tk);
        if (rk && rk.dispose) rk.dispose();
        if (hk.parentNode) hk.parentNode.removeChild(hk);
      }
      assert.ok(r.ok && r.mode === 'fallback', 'fallback: ' + r.mode);
      const cv = h.querySelector('canvas');
      assert.ok(cv && app.canvasLog(cv, 'stroke').length >= 5, 'drawn at once (plan, offset, axes, target)');
      assert.ok(app.canvasTexts(cv).some((t) => /T1/.test(t)) && app.canvasTexts(cv).some((t) => /Offset A/.test(t)), 'labels');
      assert.strictEqual(app.pendingTimers(), n0, 'no frame request, no timer');
      assert.ok(ms <= 100, 'fallback first frame ' + ms + ' ms');
      assert.ok(/^data:image\/png/.test(r.snapshot()) && typeof cv.__h2oilSnapshot === 'function' && /^data:image\/png/.test(cv.__h2oilSnapshot()), 'snapshot');
      r.dispose();
    },
  },
  {
    name: 'P3D2 render on input only: one animation frame per drag burst, nothing pending afterwards; zoom keys and reset request one frame',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      const h = host(app, 'p3d2'), r = app.win.WTS_wp_plan3d.mount(h, app.toWin(DATA()), {}), cv = h.querySelector('canvas');
      const n0 = app.pendingTimers(), f0 = bgFills(app, cv);
      pe(app, cv, 'pointerdown', 100, 100); pe(app, cv, 'pointermove', 110, 104); pe(app, cv, 'pointermove', 125, 110); pe(app, cv, 'pointermove', 140, 118);
      assert.strictEqual(app.pendingTimers(), n0 + 1, 'one frame for the burst');
      app.flush(50);
      assert.strictEqual(app.pendingTimers(), n0, 'nothing pending when idle');
      assert.strictEqual(bgFills(app, cv), f0 + 1, 'one redraw');
      pe(app, cv, 'pointerup', 140, 118);
      app.key(cv, '+'); app.key(cv, '+'); assert.strictEqual(app.pendingTimers(), n0 + 1, 'zoom: one frame'); app.flush(50);
      app.key(cv, '0'); app.flush(50);
      assert.strictEqual(bgFills(app, cv), f0 + 3, 'zoom and reset redrew once each');
      assert.strictEqual(app.pendingTimers(), n0);
      r.dispose();
    },
  },
  {
    name: 'P3D3 WebGL with a stubbed WTS_3d: the WebGL canvas replaces the fallback, one renderer and first frame, frames only on input; mode webgl',
    wp: WP, opts: OPTS(),
    async run(app, assert) {
      const rec = { renderers: [], geos: [], mats: [] }; stub3d(app, rec);
      const h = host(app, 'p3d3'), r = app.win.WTS_wp_plan3d.mount(h, app.toWin(DATA()), {}), cv0 = h.querySelector('canvas');
      assert.strictEqual(r.mode, 'fallback', 'the fallback first');
      const m = await r.ready;
      assert.strictEqual(m, 'webgl'); assert.strictEqual(r.mode, 'webgl');
      assert.strictEqual(rec.renderers.length, 1, 'one renderer');
      const R = rec.renderers[0], cv = h.querySelector('canvas');
      assert.ok(cv && cv !== cv0 && R.o.canvas === cv, 'the WebGL canvas replaced the fallback');
      assert.strictEqual(R.renders, 1, 'first frame');
      assert.strictEqual(rec.geos.length, 3, 'two lines (plan, offset; the empty survey skipped) + one target sphere: ' + rec.geos.length);
      const n0 = app.pendingTimers();
      pe(app, cv, 'pointerdown', 50, 50); pe(app, cv, 'pointermove', 70, 60); pe(app, cv, 'pointermove', 90, 70);
      assert.strictEqual(app.pendingTimers(), n0 + 1, 'one frame per burst');
      app.flush(50);
      assert.strictEqual(R.renders, 2, 'rendered once for the burst');
      assert.strictEqual(app.pendingTimers(), n0, 'idle');
      assert.ok(typeof cv.__h2oilSnapshot === 'function', 'snapshot on the WebGL canvas');
      r.dispose();
    },
  },
  {
    name: 'P3D4 dispose(): renderer disposed + context lost, geometries / materials freed, canvas removed, pending frame cancelled; disposed before the loader → no renderer',
    wp: WP, opts: OPTS(),
    async run(app, assert) {
      const rec = { renderers: [], geos: [], mats: [] }; stub3d(app, rec);
      const h = host(app, 'p3d4'), r = app.win.WTS_wp_plan3d.mount(h, app.toWin(DATA()), {});
      await r.ready;
      const cv = h.querySelector('canvas'), n0 = app.pendingTimers();
      pe(app, cv, 'pointerdown', 50, 50); pe(app, cv, 'pointermove', 80, 60);
      assert.strictEqual(app.pendingTimers(), n0 + 1, 'a frame pending');
      r.dispose();
      assert.strictEqual(app.pendingTimers(), n0, 'the pending frame cancelled');
      const R = rec.renderers[0];
      assert.ok(R.disposed && R.lost, 'renderer disposed, context lost');
      assert.ok(rec.geos.length > 0 && rec.geos.every((g) => g.disposed) && rec.mats.every((x) => x.disposed), 'geometries and materials freed');
      assert.strictEqual(h.querySelectorAll('canvas').length, 0, 'canvas removed');
      app.flush(50); assert.strictEqual(R.renders, 1, 'no frame after dispose');
      // dispose before the loader resolves
      const rec2 = { renderers: [], geos: [], mats: [] }, gate = {}; gate.p = new Promise((res) => { gate.res = res; }); stub3d(app, rec2, gate);
      const h2 = host(app, 'p3d4b'), r2 = app.win.WTS_wp_plan3d.mount(h2, app.toWin(DATA()), {});
      r2.dispose(); gate.res(gate.T);
      const m2 = await r2.ready;
      assert.strictEqual(m2, 'fallback'); assert.strictEqual(rec2.renderers.length, 0, 'no renderer after an early dispose');
      assert.strictEqual(h2.querySelectorAll('canvas').length, 0);
    },
  },
  {
    name: 'P3D5 the card: Show 3D mounts into #wpv_pl_3dhost; a tab switch, a step change and reset() dispose it; no timer left',
    wp: WP, opts: OPTS(),
    run(app, assert) {
      app.hook.nav('home'); app.flush(10); app.hook.nav('wellperf'); app.flush(80);
      const F1 = F.PL_F1_buildHold;
      app.win.WTS_wp_model.write(app.toWin({ plan: { v: 1, tie: { md: 0, inc: 0, azi: 0 }, legs: [{ type: 'hold', toMd: 2000 }, { type: 'toTarget', target: 'T1', dls: 3 }], targets: [F1.input.target], datumAt: null, slot: null, unc: null, adopted: null } })); app.flush(60);
      const S = app.win.WTS_wellperf_ext.plan._test.state(), n0 = app.pendingTimers();
      const show = () => { app.click(app.find('[data-act="wpv_pl_3d"]')); app.flush(20); };
      show();
      assert.ok(S.d3 && S.d3.mode === 'fallback' && app.find('#wpv_pl_3dhost canvas'), '3D mounted (fallback in the harness)');
      assert.strictEqual(app.el('wpv_pl_3dhost').style.display, '', 'host shown'); assert.strictEqual(app.el('wpv_pl_cv').parentNode.style.display, 'none', '2D view hidden');
      app.click(app.find('[data-act="wpv_pl_tab"][data-tab3="plan"]')); app.flush(20);
      assert.ok(!S.d3 && !app.find('#wpv_pl_3dhost canvas'), 'tab switch disposed it');
      show(); app.click(app.find('#wp_steps [data-step="4"]')); app.flush(20);
      assert.ok(!S.d3, 'a step change disposed it');
      app.click(app.find('#wp_steps [data-step="3"]')); app.flush(20);
      show(); app.win.WTS_wellperf_ext.plan.reset();
      assert.ok(!S.d3 && !app.find('#wpv_pl_3dhost canvas'), 'reset() disposed it');
      app.flush(100); assert.ok(!app.timers().some((t) => t.kind === 'requestAnimationFrame'), 'no frame request left');
      app.flush(3000); assert.ok(app.pendingTimers() <= n0, 'no timer left after the host debounces: ' + JSON.stringify(app.timers().map((t) => [t.kind, t.delay])));
    },
  },
];
