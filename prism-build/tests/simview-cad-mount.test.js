// The CAD model in its box (49-calc-simview-cad.js) through the door, with a stand-in for the graphics library that counts: the handle, drawing only on change,
// what a click, a key and a finger send, an open card, a new spread while running, the report picture, a clean end.
'use strict';
const { start } = require('./_simview-cad-box.js'), WP = 'SIMVIEW';
module.exports = [
  {
    name: 'CAM1 through the door: the whole handle, six views with their keys, one canvas and one report canvas; rest = no drawing, paused = no drawing, a change = a drawing', wp: WP, opts: { fromSources: true },
    async run(app, assert) {
      const s = await start(app, 'R01'), h = s.h, c = h.caps; assert.strictEqual(app.win.WTS_simView.check(h).length, 0); assert.strictEqual(Array.from(c.views, (v) => v[2] + v[0]).join(), '0overview,1wellhead,2separator,3tanks,4flare,5process'); assert.strictEqual(Array.from(c.shows).length, 0);
      assert.strictEqual(s.el.querySelectorAll('canvas.wts3d-canvas').length, 1); assert.strictEqual(s.el.querySelectorAll('.wsv-carrier').length, 1); assert.ok(s.el.querySelector('.wsv.rp-skip canvas.wts3d-canvas'), 'not taken by the report collector'); assert.strictEqual(s.el.querySelectorAll('[data-act]').length, 0);
      s.run(80); let d = s.log.drawn; s.run(60); assert.strictEqual(s.log.drawn, d, 'at rest nothing is drawn'); assert.ok(s.log.ratio <= 1.5); s.sim.setValve('surge', 0, false); s.sim.step(1); s.run(6); assert.ok(s.log.drawn > d, 'a valve that moves is drawn');
      h.setPaused(true); d = s.log.drawn; s.sim.step(5); s.run(20); assert.strictEqual(s.log.drawn, d, 'not on show'); h.setPaused(false); s.run(4); assert.ok(s.log.drawn > d); assert.strictEqual(s.say.length, 0, JSON.stringify(s.say)); h.dispose();
    }
  },
  {
    name: 'CAM2 flags are buttons with a spoken text; a click opens the card of the item, the ESD button asks for the trip, Enter does the same; keys turn, zoom and go to views without reaching the page', wp: WP, opts: { fromSources: true },
    async run(app, assert) {
      const s = await start(app, 'R01'); s.run(40); const f = (id) => s.el.querySelectorAll('[data-wsv]').find((e) => e.getAttribute('data-wsv') === 'flag:' + id), W = app.win, ev = (t, n, x) => { const e = new W.Event(n, { bubbles: true, cancelable: true }); Object.assign(e, x || {}); t.dispatchEvent(e); return e; };
      const v = f('separator'); assert.strictEqual(v.getAttribute('role'), 'button'); assert.ok(/^V-101, Test Separator, pressure \d+ psig, .*level.* 56 %/.test(v.getAttribute('aria-label')), v.getAttribute('aria-label')); assert.strictEqual(s.el.querySelectorAll('[tabindex="0"]').filter((e) => /^flag/.test(e.getAttribute('data-wsv') || '')).length, 1, 'one stop for all flags');
      ev(v, 'click'); ev(f('LCV-201'), 'click'); assert.strictEqual(JSON.stringify(s.say), '[["pick","separator",null],["pick","surge",{"tag":"LCV-201"}]]'.replace('null', JSON.stringify(undefined) || 'null')); s.say.length = 0;
      ev(f('esd').querySelectorAll('[data-wsv]').find((e) => e.getAttribute('data-wsv') === 'esd'), 'click', { pointerType: 'touch' }); assert.strictEqual(JSON.stringify(s.say), '[["do",{"type":"esd-trip","via":"touch"}]]'); s.say.length = 0; ev(v, 'keydown', { key: 'Enter' }); assert.strictEqual(s.say[0][1], 'separator');
      const cv = s.el.querySelector('canvas.wts3d-canvas'), cam = () => s.h.peek().cam, a = cam(); let e = ev(cv, 'keydown', { key: 'ArrowRight' }); assert.ok(e.defaultPrevented); assert.strictEqual(cam().az, a.az - 10); ev(cv, 'keydown', { key: '+' }); assert.ok(cam().s > a.s); ev(cv, 'keydown', { key: '3' }); s.run(30); assert.strictEqual(cam().az, -30); ev(cv, 'keydown', { key: '0' }); s.run(30); assert.ok(Math.abs(cam().s - a.s) < 1e-6 && cam().az === a.az, 'back to the start'); assert.ok(!ev(cv, 'keydown', { key: 'q' }).defaultPrevented, 'other keys belong to the page'); s.h.dispose();
    }
  },
  {
    name: 'CAM3 the card of the page: the picture marks what select() names and brings it beside the card; a view the user turned stays when the box or the card changes; focus says no to what is not there', wp: WP, opts: { fromSources: true },
    async run(app, assert) {
      const s = await start(app, 'R01'), h = s.h, P = () => h.peek(), mid = (id) => { const L = app.win.WTS_simView.def('cad').lib, q = L.PLACE[id], p = P(); return L.project(p.cam, p.w, p.h, app.toWin([0, 1, 2].map((k) => (q[0][k] + q[1][k]) / 2))); };
      s.run(40); h.setInsets(app.toWin({ top: 0, bottom: 0, left: 0, right: 0, card: { x: 820, y: 60, w: 320, h: 540 } })); h.select('gauge'); s.run(60); assert.ok(mid('gauge').x < 812, 'T-301 left of the card: ' + mid('gauge').x); const f = P().flags.find((q) => q.id === 'gauge'); assert.ok(f.ok && f.sel && f.x + f.w < 818); P().flags.forEach((q) => { if (q.ok) assert.ok(q.x + q.w < 820 || q.y + q.h < 60 || q.y > 600, q.tag + ' under the card'); });
      h.setInsets(app.toWin({ top: 0, bottom: 0, left: 0, right: 0, card: null })); s.run(60); h.zoomBy(1.6); s.run(20); const c = JSON.stringify(P().cam.s); s.set(1000, 600); h.resize(); s.run(30); assert.strictEqual(JSON.stringify(P().cam.s), c, 'the user has zoomed: size kept'); assert.strictEqual(P().w, 1000); h.fit(); s.run(30); assert.ok(P().cam.s < +c);
      assert.strictEqual([h.focus('surge2'), h.focus('desander'), h.focus('nothing'), h.focus('surge'), h.focus('seg:sep_flare'), h.focus('seg:sep_bypass'), h.setOption('section', true), h.setAutoOrbit(true)].join(), 'false,false,false,true,true,false,true,false'); await s.more(60); assert.ok(P().parts.some((q) => q.name === 'plate between A and B'), 'the section is built'); assert.ok(Array.from(h.caps.options, (q) => q[0]).indexOf('section') >= 0); h.setOption('section', false); await s.more(60); assert.ok(!P().parts.some((q) => q.name === 'plate between A and B')); s.set(0, 0); h.resize(); assert.strictEqual(P().w, 1000, 'a hidden box keeps the last size'); h.setReducedMotion(true); h.view('tanks'); const now = P().cam.az; assert.strictEqual(now, -30, 'no flight with reduced motion'); h.dispose();
    }
  },
  {
    name: 'CAM4 the spread changes while running: built again beside the old one, nothing left over; no state at all draws the default spread without a number', wp: WP, opts: { fromSources: true },
    async run(app, assert) {
      const s = await start(app, 'R01'), h = s.h; s.run(40); s.sim.setRigup({ surge: false }); s.sim.step(1); await s.more(60); s.run(60); const eq = () => { const o = {}; h.peek().parts.forEach((q) => { if (q.line) q.line.split(' ').forEach((l) => { o[l] = 1; }); }); return Object.keys(o); }; assert.ok(eq().indexOf('surge_gauge') < 0 && eq().indexOf('lp_flare') < 0, eq().join()); const f = h.peek().flags, t = f.find((q) => q.id === 'surge'); assert.strictEqual(Array.from(t.cells, (c) => c.v).join(), 'Taken out,T-301'); assert.ok(!f.some((q) => q.id === 'LCV-201' || q.id === 'FT-201'));
      s.sim.setRigup({ surge: true }); s.sim.step(1); await s.more(60); assert.ok(eq().indexOf('surge_gauge') >= 0); assert.strictEqual(s.say.length, 0, JSON.stringify(s.say)); const g = s.log.gone.geo, m = s.log.made.geo; assert.ok(m - g < 12, 'old shapes are thrown away: ' + m + ' made, ' + g + ' gone'); h.dispose();
      const n = await start(app, null); n.run(30, null); const txt = n.el.querySelectorAll('text').map((e) => e.textContent).join(' '); assert.ok(/WH-101/.test(txt) && !/\d (psig|°F|%|BPD|bbl)/.test(txt), txt); n.h.dispose();
    }
  },
  {
    name: 'CAM5 the report picture is of the moment of the call; after the end there is no element, style, shape or listener left and every method is quiet; 25 times in and out', wp: WP, opts: { fromSources: true },
    async run(app, assert) {
      const s = await start(app, 'R01'), h = s.h; s.run(20); h.setPaused(true); s.sim.step(3); assert.strictEqual(h.snapshot(), 'data:image/png;base64,AAAA'); assert.strictEqual(s.log.size, '1156x637', 'the screen has its size back'); const car = s.el.querySelector('.wsv-carrier'); h.dispose(); h.dispose(); assert.strictEqual(h.snapshot(), null); assert.strictEqual(car.__h2oilSnapshot, undefined);
      assert.strictEqual(s.el.children.length, 0); assert.strictEqual(app.findAll('style').filter((e) => e.id === 'wsv-css').length, 0); ['geo', 'mat', 'tex', 'target', 'renderer'].forEach((k) => assert.strictEqual(s.log.gone[k], s.log.made[k], k + ' thrown away')); assert.ok(s.log.lost); app.win.WTS_simView.METHODS.forEach((m) => { h[m](null); }); assert.strictEqual(h.disposed, true);
      for (let i = 0; i < 25; i++) { const q = await start(app, null); assert.ok(q.h); q.h.dispose(); assert.strictEqual(q.log.gone.geo, q.log.made.geo); } assert.strictEqual(app.document.body.querySelectorAll('.wsv').length, 0);
    }
  },
  {
    name: 'CAM6 the bench counts shapes and outline pieces apart: faces as triangles, a small rectangle drawn many times at once as that many pieces, few copies of a shape still as triangles', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const { glCounter } = require('../simview-bench.js'), names = 'drawElements drawArrays drawElementsInstanced drawArraysInstanced drawRangeElements clear readPixels'.split(' '); let sent = 0;
      const GL = function () {}; names.forEach((n) => { GL.prototype[n] = () => { sent++; }; }); const window = { WebGL2RenderingContext: GL }; require('vm').runInNewContext('(' + glCounter + ')()', { window, WebGL2RenderingContext: GL });
      const g = new GL(), c = window.__gl, took = (f) => { const a = [c.calls, c.tris, c.lines]; f(); return [c.calls - a[0], c.tris - a[1], c.lines - a[2]].join(); };
      assert.strictEqual(took(() => g.drawElements(4, 300, 0, 0)), '1,100,0', '300 corners are 100 triangles'); assert.strictEqual(took(() => g.drawElementsInstanced(4, 6, 0, 0, 17000)), '1,0,17000', 'outline pieces'); assert.strictEqual(took(() => g.drawElementsInstanced(4, 36, 0, 0, 17000)), '1,204000,0', 'copies of a solid shape'); assert.strictEqual(took(() => g.drawElementsInstanced(4, 6, 0, 0, 4)), '1,8,0', 'four small faces'); assert.strictEqual(took(() => g.drawArrays(1, 0, 50)), '1,0,25', 'plain graphics lines');
      assert.strictEqual(sent, 5); c.off = true; g.clear(1); assert.strictEqual(sent, 5, 'counted, not drawn');
    }
  },
  {
    name: 'CAM7 only the red button asks for the trip: a click on the valve, its actuator or the panel opens the card; the pointer on an item brings its longer list and takes it away again', wp: WP, opts: { fromSources: true },
    async run(app, assert) {
      const s = await start(app, 'R01'), W = app.win, cv = s.el.querySelector('canvas.wts3d-canvas'), L = W.WTS_simView.def('cad').lib; s.run(40); s.h.focus('esd'); s.run(30);
      const click = (p) => { const c = s.h.peek(), q = L.project(c.cam, c.w, c.h, app.toWin(p)); s.say.length = 0; app.advance ? null : null; ['pointerdown', 'pointerup'].forEach((n) => { const e = new W.Event(n, { bubbles: true, cancelable: true }); Object.assign(e, { clientX: q.x, clientY: q.y, pointerId: 1, pointerType: 'mouse', button: 0 }); cv.dispatchEvent(e); }); app.flush(400); s.run(2); return JSON.stringify(s.say); };
      assert.strictEqual(click([-11.6, 1.2, 0.17]), '[["pick","esd",null]]'.replace('null', JSON.stringify([undefined]).slice(1, -1)), 'valve body'); assert.ok(/pick","esd/.test(click([-11.6, 2.1, 0.12])), 'actuator'); assert.ok(/pick","esd/.test(click([-12.75, 1.3, 1.6])), 'panel'); assert.strictEqual(click([-12.6, 1.02, 1.66]), '[["do",{"type":"esd-trip","via":"mouse"}]]', 'the red button');
      const tip = () => s.el.querySelectorAll('.cad-tip text').map((e) => e.textContent), over = (id) => { const f = s.el.querySelectorAll('[data-wsv]').find((e) => e.getAttribute('data-wsv') === 'flag:' + id), e = new W.Event('pointermove', { bubbles: true }); Object.assign(e, { clientX: 1, clientY: 1, pointerId: 2, pointerType: 'mouse' }); f.dispatchEvent(e); };
      s.h.view('overview'); s.run(40); app.flush(200); over('separator'); s.run(2); assert.strictEqual(tip().length, 0, 'not at once'); s.run(12); const t = tip(); assert.ok(t.indexOf('Pressure set point') === 0 && t.indexOf('Residence time') >= 0 && t.indexOf('Pressure') < 0 && t.length === 26 && /^\d+ more with a click$/.test(t[24]), t.join()); const e = new W.Event('pointerleave', {}); s.el.querySelector('.wsv').dispatchEvent(e); s.run(2); assert.strictEqual(tip().length, 0); s.h.dispose();
    }
  },
  {
    name: 'CAM9 Fit and Overview show the whole spread also in a box that is higher than wide, and zooming out goes at least that far; a tablet opens so, a phone opens on the separator and says what lies outside', wp: WP, opts: { fromSources: true },
    async run(app, assert) {
      for (const [W, H, phone] of [[786, 750, false], [364, 400, true]]) {
        const s = await start(app, 'R01', {}, { size: [W, H] }), h = s.h, L = app.win.WTS_simView.def('cad').lib, P = () => h.peek(); s.run(40);
        // an item is in sight when the middle of its place is inside the box
        const out = () => ['wellhead', 'esd', 'choke', 'heater', 'separator', 'surge', 'gauge', 'pump', 'flare'].filter((id) => { const q = L.PLACE[id], p = P(), m = L.project(p.cam, p.w, p.h, app.toWin([0, 1, 2].map((k) => (q[0][k] + q[1][k]) / 2))); return m.x < 0 || m.x > W || m.y < 0 || m.y > H; });
        const words = () => Array.from(s.el.querySelectorAll('.cad-say text')).map((t) => t.textContent).filter((t) => /^Outside/.test(t)).join();
        const a = out(), s0 = P().cam.s; if (phone) { assert.ok(a.length >= 3, 'the start view of a phone: ' + a); assert.match(words(), /^Outside: WH-101, SDV-101/); } else { assert.deepStrictEqual(a, [], 'a tablet opens on the whole spread'); assert.strictEqual(words(), ''); }
        assert.ok(h.fit()); s.run(60); assert.deepStrictEqual(out(), [], W + ': Fit'); assert.strictEqual(words(), ''); const s1 = P().cam.s; assert.ok(!phone || s1 < 0.8 * s0);
        h.view('separator'); s.run(60); for (let i = 0; i < 18; i++) h.zoomBy(0.8); s.run(20); assert.ok(P().cam.s <= s1 * 1.0001, 'zoomed out: ' + P().cam.s + ' against ' + s1); h.view('overview'); s.run(60); assert.deepStrictEqual(out(), [], 'Overview');
        s.set(W - 20, H - 20); h.resize(); s.run(30); assert.deepStrictEqual(out(), [], 'and it stays so when the box changes'); h.dispose();
      }
    }
  },
];
