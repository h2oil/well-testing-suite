// Walk the line (49-calc-simview-walk.js): the way keeps clear of everything in every rig-up, the readings are those of the engine, the quiz counts right, nothing is worked by looking.
// What every view keeps is in simview-views.test.js. Expected numbers are worked out here by hand or from the engine's own state, never taken from the view.
'use strict';
const B = require('./_simview-cad-box'), C = require('./_simview-cases'), WP = 'SIMVIEW', SRC = { fromSources: true, console: 'capture' };
const near = (assert, a, b, e, m) => assert.ok(Math.abs(a - b) <= e, (m || '') + ' ' + a + ' for ' + b), list = (a) => Array.from(a), eq = (assert, a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
const btn = (s, t) => list(s.el.querySelectorAll('button')).find((b) => b.textContent.trim() === t), show = (s, k, v) => { s.h.setOption(k, v); }, card = (s, id) => list(s.el.querySelectorAll('.wk-c')).find((g) => g.getAttribute('data-card') === id), txt = (e) => list(e.querySelectorAll('text')).map((t) => t.textContent).filter(Boolean).join(' ');
// where a line in the ground plan comes to a box, both flat; 0 = inside
const toBox = (p, a, b) => Math.hypot(Math.max(a[0] - p[0], 0, p[0] - b[0]), Math.max(a[1] - p[1], 0, p[1] - b[1])), toSeg = (p, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L)) : 0; return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); };
module.exports = [
  {
    name: 'WK1 every rig-up: the eye never comes nearer than 0.6 m to an item or a pipe, the line on the ground touches nothing, every stop is an item that is in, in the order of the flow', wp: WP, opts: SRC,
    run(app, assert) {
      const V = app.win.WTS_simView, W = V.def('walk').lib, L = V.def('cad').lib, R = app.win.WTS_simRig, env = C.open(app); let least = [9, ''], ground = [9, ''], n = 0;
      for (const c of C.CASES.filter((x) => /^R/.test(x.id))) test(R.view(C.play(env, c).getState()), c.id);
      // every combination of the switches on one running test, for each way out of V-101
      ['surge', 'flare', 'line'].forEach((dest) => { const s = C.play(env, { inp: { wts_sepByDest: dest }, rig: {}, go: () => {} }); for (let m = 0; m < 512; m++) { const g = {}; C.RIG9.forEach((k, i) => { g[k] = !!(m >> i & 1); }); s.setRigup(app.toWin(g)); test(R.view(s.getState()), dest + ' ' + C.RIG9.filter((k) => g[k]).join('+')); } });
      function test(v, name) {
        n++; const way = W.wayOf(v), line = W.wayOf(v, W.painted(v)), stops = list(W.stopsOf(v)), order = list(W.ORDER), last = stops[stops.length - 1], items = Object.keys(v.items).filter((k) => v.items[k].draw === 'in' && k !== 'lp');
        eq(assert, stops, order.filter((k) => items.includes(k)), name); assert.ok(stops[0] === 'wellhead', name); for (let i = 1; i < stops.length; i++) assert.ok(way.at[stops[i]] > way.at[stops[i - 1]] + 1, name + ': ' + stops[i] + ' comes after ' + stops[i - 1]);
        const boxes = items.map((k) => { const q = L.corners(k, v); return [k, [q[0][0], q[0][2]], [q[7][0], q[7][2]]]; }), segs = []; list(L.routes(v)).forEach((r) => { for (let i = 1; i < r[1].length; i++) { const a = r[1][i - 1], b = r[1][i]; if (Math.min(a[1], b[1]) < 2.3) segs.push([r[0], [a[0], a[2]], [b[0], b[2]]]); } });
        const look = (w, best) => { for (let s = 0; s <= w.at[last]; s += 0.3) { const p = W.placeAt(w, s); boxes.forEach((q) => { const d = toBox(p, q[1], q[2]); if (d < best[0]) { best[0] = d; best[1] = name + ': ' + q[0] + ' at ' + p.map((x) => x.toFixed(1)); } }); segs.forEach((q) => { const d = toSeg(p, q[1], q[2]) - 0.14; if (d < best[0]) { best[0] = d; best[1] = name + ': ' + q[0] + ' at ' + p.map((x) => x.toFixed(1)); } }); } };
        look(way, least); look(line, ground);
      }
      assert.ok(n > 1500, n + ' spreads'); assert.ok(least[0] >= 0.6, 'eye ' + least.join(' ')); assert.ok(ground[0] >= 0.25, 'line on the ground ' + ground.join(' '));
    }
  },
  {
    name: 'WK2 the model itself: from every place of the way nothing stands within half a metre of the eye, in any direction; every thing with a name is a part of the model and the other way round', wp: WP, opts: SRC,
    async run(app, assert) {
      for (const id of ['R01', 'R07', 'R11', 'R16', 'R30', 'R31']) {
        const s = await B.start(app, id, {}, { pic: 'walk' }), p = s.h.peek(), W = app.win.WTS_simView.def('walk').lib, D = []; for (let i = 0; i < 26; i++) { const y = 1 - 2 * (i + 0.5) / 26, r = Math.sqrt(1 - y * y), a = i * 2.4; D.push([r * Math.cos(a), y, r * Math.sin(a)]); }
        const end = p.way.at[p.stops[p.stops.length - 1]]; for (let m = 0; m <= end; m += 0.8) { const q = W.placeAt(p.way, m), eye = [q[0], W.EYE, q[1]]; D.forEach((d) => assert.ok(p.w.sees(app.toWin({ eye }), app.toWin([eye[0] + d[0] * 0.5, eye[1] + d[1] * 0.5, eye[2] + d[2] * 0.5]), 0.0001), id + ': something at ' + eye.map((x) => x.toFixed(1)))); }
        const have = {}; list(p.w.parts).forEach((q) => { if (q.gone || q.out) return; const k = q.valve || q.inst || (q.role === 'button' ? 'button' : ''); if (k && k !== 'tree') have[k] = 1; }); const names = list(p.things).map((t) => t.id); eq(assert, names.filter((k) => !have[k]), [], id + ': named, but not in the model'); eq(assert, Object.keys(have).filter((k) => !names.includes(k)), [], id + ': in the model without a name');
        list(p.things).forEach((t) => { assert.ok(W.DOES[t.id], t.id + ' has no sentence for the quiz'); assert.ok(t.name && !/undefined|instrument/.test(t.name), t.id); }); s.h.dispose();
      }
    }
  },
  {
    name: 'WK3 worked by hand: a way from (0,0) to (3,4) is 5 m long and its middle (1.5, 2); a look puts its points into the middle of the room; the nearest place on the way', wp: WP, opts: SRC,
    run(app, assert) {
      const V = app.win.WTS_simView, W = V.def('walk').lib, L = V.def('cad').lib, T = (o) => app.toWin(o), w = W.wayOf(null, T([[0, 0, 'a'], [3, 4, 'b']])); near(assert, w.all, 5, 1e-6); near(assert, w.at.b, 5, 1e-6); const m = W.placeAt(w, 2.5); near(assert, m[0], 1.5, 0.02); near(assert, m[1], 2, 0.02); near(assert, W.nearest(w, 9, 9), 5, 1e-6); assert.strictEqual(W.EYE, 1.7, 'the height of a person\'s eye'); near(assert, W.nearest(w, 1.5, 2), 2.5, 0.15);
      // two points 2 m apart, 5 m before the eye at its own height, in a room of 600 of 800 px: the lens is where 2 m fill 600 px: f = 5 / 2 × 600 = 1500 px, height 600 → 2 atan(300 / 1500) = 22.6°
      const pts = T([[-1, 1.7, 0], [1, 1.7, 0]]), c = W.aim(T([0, 1.7, 5]), pts, 800, 600, T({ x0: 100, y0: 100, x1: 700, y1: 500 }), 10, 80); near(assert, c.fov, 22.62, 0.1); near(assert, c.az, 0, 0.05); near(assert, c.el, 0, 0.05); const a = L.seen3(c, 800, 600, pts[0]); near(assert, a.x, 100, 1); near(assert, a.y, 300, 1);
      // the same with the room pushed to the right by 100 px: the look goes to the left by atan(100 / f)
      const d = W.aim(T([0, 1.7, 5]), pts, 800, 600, T({ x0: 200, y0: 100, x1: 800, y1: 500 }), 10, 80), b = L.seen3(d, 800, 600, pts[1]); near(assert, b.x, 800, 2); assert.ok(d.az > 0, 'to the left');
    }
  },
  {
    name: 'WK4 readings are the numbers of the engine at the instrument; a card stands only for what is in sight and never on another one or on a button; an item that is out has no stop', wp: WP, opts: SRC,
    async run(app, assert) {
      const s = await B.start(app, 'R01', { options: { walkStop: 'separator' } }, { pic: 'walk' }); s.run(30); const st = s.sim.getState(), P = Math.round(st.nodes.separator.P), T = Math.round(st.nodes.separator.T); let p = s.h.peek(); assert.strictEqual(p.cur, 'separator'); assert.ok(p.still);
      assert.ok(txt(card(s, 'separator')).includes('V-101 test separator 1 of 9 › ' + P + ' psig ' + T + ' °F'), txt(card(s, 'separator')) + ' for ' + P + ' ' + T);
      assert.ok(/LG-101A liquid level 56 %/.test(txt(card(s, 'lg101a'))), 'case R01: 56.4 % by hand (EXPECT)'); assert.ok(/LG-101B oil-water line 27 %|28 %/.test(txt(card(s, 'lg101b')))); assert.ok(/PSV-101 relief valve SEATED/.test(txt(card(s, 'psv101'))));
      for (const stop of list(p.stops)) {
        show(s, 'walkStop', stop); s.run(90); p = s.h.peek(); assert.strictEqual(p.cur, stop); assert.ok(p.still, stop); const box = list(p.list).filter((q) => q.ok), M = 1; assert.ok(box.length > 0, stop + ': a card'); assert.strictEqual(box.filter((q) => q.isTip).length, 1, stop + ': one with what to look for');
        box.forEach((q, i) => { assert.ok(q.x >= 0 && q.y >= 0 && q.x + q.w <= p.S.w && q.y + q.h <= p.S.h, stop + ' ' + q.key + ' in the picture'); if (!q.isTip) assert.ok(p.w.sees(p.cam, q.at, 0.45), stop + ' ' + q.key + ' in sight'); box.slice(i + 1).forEach((r) => assert.ok(q.x + q.w <= r.x - M || r.x + r.w <= q.x - M || q.y + q.h <= r.y - M || r.y + r.h <= q.y - M, stop + ': ' + q.key + ' on ' + r.key)); list(p.boxes).forEach((r) => assert.ok(q.x + q.w <= r.x0 || r.x1 <= q.x || q.y + q.h <= r.y0 || r.y1 <= q.y, stop + ': ' + q.key + ' on a button')); });
      }
      s.h.dispose(); const o = await B.start(app, 'R31', { options: { walkStop: 'separator' } }, { pic: 'walk' }); o.run(20); eq(assert, list(o.h.peek().stops), ['wellhead', 'esd', 'choke']); assert.strictEqual(o.h.peek().cur, 'choke', 'a kept stop that is not there: the nearest one'); const seen = list(o.el.querySelectorAll('.svk-seg button')).filter((b) => b.style.display !== 'none' && b.getAttribute('data-v')).map((b) => b.textContent); eq(assert, seen.slice(0, 3), ['Wellhead', 'ESD valve', 'Choke']); assert.ok(!seen.includes('Separator')); assert.strictEqual(o.el.querySelector('.svk-say').textContent, 'Stop 3 of 3'); assert.ok(!o.h.focus('separator') && o.h.focus('esd')); o.h.dispose();
    }
  },
  {
    name: 'WK5 what to look for: the first card is the blue one, a press on it brings the next, a press on another one makes that one the blue one; the advice carries no number and no unit', wp: WP, opts: SRC,
    async run(app, assert) {
      const W = app.win.WTS_simView.def('walk').lib, s = await B.start(app, 'R01', { options: { walkStop: 'separator' } }, { pic: 'walk' }); s.run(30); const blue = () => list(s.h.peek().list).find((q) => q.isTip).key; assert.strictEqual(blue(), 'separator'); s.send(card(s, 'separator'), 'click', { detail: 1 }); s.run(8); assert.strictEqual(blue(), 'lg101a'); assert.ok(/have it blown down to a safe place/.test(txt(card(s, 'lg101a'))));
      s.send(card(s, 'psv101'), 'click', { detail: 1 }); s.run(8); assert.strictEqual(blue(), 'psv101'); s.send(card(s, 'psv101'), 'keydown', { key: 'Enter' }); s.run(8); assert.strictEqual(blue(), 'fe101'); assert.strictEqual(s.say.length, 0, 'nothing told to the page'); s.h.dispose();
      const seen = {}; list(W.ORDER).forEach((k) => list(W.CARDS[k]).forEach((c) => { assert.ok(c[5].length > 40 && c[5].length < 190, k + ' ' + c[0] + ': ' + c[5].length); assert.ok(!/\d/.test(c[5].replace(/[A-Z]+-\d+/g, '')), 'a number in the advice: ' + c[5]); assert.ok(!seen[k + c[0]], 'twice ' + k + c[0]); seen[k + c[0]] = 1; }));
    }
  },
  {
    name: 'WK6 walking: Next and Back, the keys, the wheel after a press, the map; a walk takes time and ends at the stop, with less motion it is there at once; looking round and back', wp: WP, opts: SRC,
    async run(app, assert) {
      const kept = {}, s = await B.start(app, 'R01', { store: (a, b) => { kept[a] = b; } }, { pic: 'walk' }), cv = s.el.querySelector('canvas.wts3d-canvas'), P = () => s.h.peek(); s.run(20); assert.strictEqual(P().cur, 'wellhead'); eq(assert, kept, {}); const next = s.el.querySelector('.wk-next'), back = s.el.querySelector('.wk-back'); assert.strictEqual(back.getAttribute('aria-disabled'), 'true'); s.send(back, 'click'); s.run(3); assert.strictEqual(P().cur, 'wellhead');
      s.send(next, 'click'); s.run(3); const mid = P().at; assert.ok(mid > 0 && mid < P().way.at.esd && P().move, 'on its way'); s.run(60); near(assert, P().at, P().way.at.esd, 1e-9); assert.ok(!P().move); assert.strictEqual(kept.walkStop, 'esd'); assert.strictEqual(next.getAttribute('aria-label'), 'Next stop: Choke');
      s.send(cv, 'wheel', { deltaY: -100 }); s.run(2); near(assert, P().at, P().way.at.esd, 1e-9, 'the wheel scrolls the page first'); ['pointerdown', 'pointerup'].forEach((n) => s.send(cv, n, { clientX: 5, clientY: 5, pointerId: 1, pointerType: 'mouse', button: 0 })); s.send(cv, 'wheel', { deltaY: -100 }); s.run(8); near(assert, P().at, P().way.at.esd + 0.8, 1e-6, '100 of the wheel are 0.8 m'); 
      s.send(cv, 'keydown', { key: 'ArrowUp' }); near(assert, P().at, P().way.at.esd + 1.4, 1e-6); s.send(cv, 'keydown', { key: 'ArrowLeft' }); assert.strictEqual(P().yaw, 8); s.run(12); const a = s.el.querySelector('.wk-ahead'); assert.notStrictEqual(a.style.display, 'none'); s.send(a, 'click', { detail: 1 }); s.run(60); assert.strictEqual(P().yaw, 0); near(assert, P().at, P().way.at[P().cur], 1e-9); assert.strictEqual(a.style.display, 'none');
      s.send(cv, 'keydown', { key: 'End' }); s.run(90); assert.strictEqual(P().cur, 'flare'); assert.strictEqual(next.getAttribute('aria-disabled'), 'true'); s.h.setReducedMotion(true); s.send(cv, 'keydown', { key: 'Home' }); assert.strictEqual(P().cur, 'wellhead'); assert.ok(!P().move, 'at once'); s.h.focus('surge'); assert.strictEqual(P().cur, 'surge'); s.h.select('heaterChoke'); assert.strictEqual(P().cur, 'heater'); s.h.select(null); assert.strictEqual(P().cur, 'heater');
      const map = s.el.querySelector('.wk-map svg'); s.send(map, 'keydown', { key: 'ArrowRight' }); assert.strictEqual(P().cur, 'separator'); assert.strictEqual(map.getAttribute('aria-valuetext'), 'Separator'); map.getBoundingClientRect = () => ({ left: 0, top: 0 }); const w = parseFloat(map.getAttribute('width')), k = w / 44.4; s.send(map, 'click', { clientX: (19.5 + 18.8) * k, clientY: (-4.5 + 6.4) * k }); assert.strictEqual(P().cur, 'flare', 'a press on FS-401 at x 19.5, z -4.5');
      // a drag of the whole width turns by the width of the lens: 100 px at the middle = atan(100 / f)
      show(s, 'walkStop', 'choke'); s.run(10); const f = P().S.h / 2 / Math.tan(P().cam.fov * Math.PI / 360); s.send(cv, 'pointerdown', { clientX: 400, clientY: 300, pointerId: 2, pointerType: 'mouse', button: 0 }); s.send(cv, 'pointermove', { clientX: 500, clientY: 300, pointerId: 2 }); s.send(cv, 'pointerup', { clientX: 500, clientY: 300, pointerId: 2 }); near(assert, P().yaw, Math.atan(100 / f) * 180 / Math.PI, 1e-6); s.h.fit(); assert.strictEqual(P().yaw, 0); s.h.dispose(); assert.deepStrictEqual(app.consoleErrors(), []);
    }
  },
  {
    name: 'WK7 a press tells what a part is; the simulator is worked only by the button of the card, with the message of the engine; without the page taking actions there is no button', wp: WP, opts: SRC,
    async run(app, assert) {
      const press = (s, id) => { const p = s.h.peek(), L = app.win.WTS_simView.def('cad').lib, t = list(p.things).find((q) => q.id === id), q = L.seen3(p.cam, p.S.w, p.S.h, t.at), cv = s.el.querySelector('canvas.wts3d-canvas'); app.flush(400); ['pointerdown', 'pointerup'].forEach((n) => s.send(cv, n, { clientX: q.x, clientY: q.y, pointerId: 1, pointerType: 'mouse', button: 0 })); s.run(10); };
      const s = await B.start(app, 'R01', { options: { walkStop: 'surge' } }, { pic: 'walk' }); s.run(30); press(s, 'xv201a'); const c = card(s, 'pick'); assert.ok(/XV-201A inlet of T-201 side A OPEN Lets liquid into side A of T-201 Shut XV-201A Close/.test(txt(c)), txt(c)); assert.strictEqual(s.say.filter((q) => q[0] !== 'error').length, 0, 'the press itself works nothing');
      const b = list(c.querySelectorAll('[role=button]')); assert.strictEqual(b[0].getAttribute('aria-label'), 'Shut XV-201A'); s.send(b[0], 'click', { detail: 1 }); eq(assert, s.say, [['do', { via: 'mouse', type: 'valve', eq: 'surge', idx: 0 }]]); s.send(b[1], 'click', { detail: 1 }); s.run(3); assert.ok(!card(s, 'pick'));
      // the click that a browser sends after a finger, on a button that has just come to stand there, works nothing; a press half a second later does
      { const p = s.h.peek(), L = app.win.WTS_simView.def('cad').lib, t = list(p.things).find((q) => q.id === 'xv201a'), q = L.seen3(p.cam, p.S.w, p.S.h, t.at), cv = s.el.querySelector('canvas.wts3d-canvas'); s.say.length = 0; app.flush(400); ['pointerdown', 'pointerup'].forEach((n) => s.send(cv, n, { clientX: q.x, clientY: q.y, pointerId: 1, pointerType: 'touch', button: 0 })); const g = card(s, 'pick').querySelector('[role=button]'); s.send(g, 'click', { detail: 1 }); eq(assert, s.say, [], 'an echo'); s.run(10); s.send(card(s, 'pick').querySelector('[role=button]'), 'click', { detail: 1 }); assert.strictEqual(s.say.length, 1); }
      show(s, 'walkStop', 'esd'); s.run(90); press(s, 'button'); s.say.length = 0; const t = card(s, 'pick'); assert.ok(/Trip ESD/.test(txt(t)), txt(t)); s.send(t.querySelector('[role=button]'), 'keydown', { key: 'Enter' }); eq(assert, s.say, [['do', { via: 'key', type: 'esd-trip' }]]); s.h.dispose();
      const o = await B.start(app, 'R01', { host: 'wellos', options: { walkStop: 'surge' } }, { pic: 'walk' }); o.run(30); press(o, 'xv201a'); eq(assert, list(card(o, 'pick').querySelectorAll('[role=button]')).map((q) => q.getAttribute('aria-label')), ['Close']); o.h.dispose();
    }
  },
  {
    name: 'WK8 quiz: right and wrong presses are counted, the right one is marked and named, a press on a vessel is no answer, four letters do the same by keyboard, a skipped question does not count, it ends after the last stop', wp: WP, opts: SRC,
    async run(app, assert) {
      const s = await B.start(app, 'R01', { options: { walkStop: 'separator', walkShow: 'quiz' }, reducedMotion: true }, { pic: 'walk' }), Q = () => s.h.peek().quiz, box = () => s.el.querySelector('.wk-quiz'), L = app.win.WTS_simView.def('cad').lib, W = app.win.WTS_simView.def('walk').lib; s.run(30); assert.ok(Q().q, 'a question'); assert.ok(/^Press the (valve|gauge|meter|switch) (that |[A-Z]+-\d+)/.test(box().querySelector('.wk-qt').textContent), box().textContent);
      const cv = s.el.querySelector('canvas.wts3d-canvas'), at = (p, type) => { const k = s.h.peek(), q = L.seen3(k.cam, k.S.w, k.S.h, app.toWin(p)); app.flush(400); ['pointerdown', 'pointerup'].forEach((n) => s.send(cv, n, { clientX: q.x, clientY: q.y, pointerId: 1, pointerType: type || 'mouse', button: 0 })); s.run(8); };
      const seen = (t) => { const k = s.h.peek(); return k.w.sees(k.cam, t.at, 0.42); }, first = Q().q.t; assert.ok(seen(first), 'the answer is in sight');
      at([3.4, 2.0, 1.0]); eq(assert, [Q().n, Q().q.st], [0, 'ask'], 'the vessel is no answer'); assert.ok(/That is V-101 itself/.test(box().textContent)); at(list(first.at)); eq(assert, [Q().n, Q().right, Q().q.st], [1, 1, 'right']); assert.ok(/✓ Right\./.test(box().textContent) && box().textContent.includes('1 right of 1')); assert.ok(list(s.h.peek().signs).some((g) => g.thing.id === first.id));
      at(list(first.at)); assert.strictEqual(Q().n, 1, 'an answered question takes no second press'); s.send(btn(s, 'Next question'), 'click'); s.run(10); const two = Q().q.t; assert.notStrictEqual(two.id, first.id); s.send(btn(s, 'Show choices'), 'click'); s.run(12); const L4 = list(Q().q.letters); assert.strictEqual(L4.length, 4); assert.strictEqual(L4.filter((t) => t.id === two.id).length, 1); assert.strictEqual(list(s.h.peek().signs).filter((g) => g.ok).length, 4, 'four letters in the picture'); assert.strictEqual(app.document.activeElement.textContent, 'A', 'the focus is on the first letter');
      const wrong = L4.findIndex((t) => t.id !== two.id); s.send(btn(s, 'ABCD'[wrong]), 'click'); s.run(10); eq(assert, [Q().n, Q().right, Q().q.st], [2, 1, 'wrong']); assert.ok(box().textContent.includes('No, that is ' + W.fullName(L4[wrong])) && box().textContent.includes('marked green: ' + W.fullName(two)) && box().textContent.includes('It ' + W.DOES[two.id])); assert.strictEqual(s.h.peek().marks[two.id], '#1f8a4c');
      s.send(btn(s, 'Next question'), 'click'); s.run(10); const n = Q().n; s.send(btn(s, 'Skip'), 'click'); s.run(20); assert.strictEqual(Q().n, n, 'skipped is not counted'); let turns = 0; const stops = {}, asked = {}; while (!Q().done && turns++ < 60) { s.run(12); if (Q().q && Q().q.st === 'ask') { assert.ok(!asked[Q().q.t.id], 'asked twice'); asked[Q().q.t.id] = 1; stops[s.h.peek().cur] = (stops[s.h.peek().cur] || 0) + 1; assert.ok(seen(Q().q.t)); at(list(Q().q.t.at), 'touch'); } if (btn(s, 'Next question')) s.send(btn(s, 'Next question'), 'click'); }
      assert.ok(Q().done, 'finished'); assert.strictEqual(s.h.peek().cur, 'flare'); Object.keys(stops).forEach((k) => assert.ok(stops[k] <= 3, k + ' ' + stops[k])); assert.ok(Q().right >= Q().n - 1 && Q().n > 6, Q().right + ' of ' + Q().n); assert.ok(box().textContent.includes('You found ' + Q().right + ' of ' + Q().n)); s.send(btn(s, 'Start again'), 'click'); s.run(20); eq(assert, [Q().n, s.h.peek().cur], [0, 'wellhead']); assert.strictEqual(s.say.length, 0, 'the simulator was not touched'); s.h.dispose(); assert.deepStrictEqual(app.consoleErrors(), []);
    }
  },
  {
    name: 'WK9 alarm, no flow, no data, Modbus data with one link, hand valves: each says what it is and nothing more', wp: WP, opts: SRC,
    async run(app, assert) {
      const s = await B.start(app, 'S09', { options: { walkStop: 'gauge' } }, { pic: 'walk' }); s.run(30); assert.ok(/LSHH-301/.test(txt(s.el))); assert.ok(card(s, 't301b')); s.h.dispose();
      const w = await B.start(app, 'R01', { options: { walkStop: 'wellhead' } }, { pic: 'walk' }); w.run(30); assert.ok(/Open by the line-up, not simulated/.test(txt(card(w, 'tree')))); assert.ok(/Shut by the line-up, not simulated/.test(txt(card(w, 'kill')))); w.h.dispose();
      const l = await B.start(app, null, { host: 'wellos', options: { walkStop: 'separator' } }, { pic: 'walk', live: { at: 1, vars: { sep_p: { v: 151, q: 'good', tag: 'P', ts: 1 } }, alarms: [] } }); l.run(30); assert.ok(/V-101 test separator 1 of 9 › 151 psig/.test(txt(card(l, 'separator')))); eq(assert, list(l.h.peek().list).map((q) => q.key), ['separator'], 'no card for what is not linked'); show(l, 'walkStop', 'surge'); l.run(90); assert.ok(/Not linked/.test(txt(l.el))); assert.ok(!/\d (psig|%|bbl)/.test(txt(l.el))); l.h.dispose();
      const n = await B.start(app, null, { options: { walkStop: 'separator' } }, { pic: 'walk' }); n.run(30); assert.ok(/no data yet/.test(txt(n.el))); assert.ok(!/\d (psig|°F|%|BPD|bbl)/.test(txt(n.el)), txt(n.el)); n.h.dispose(); assert.deepStrictEqual(app.consoleErrors(), []);
    }
  },
  {
    name: 'WK10 the spread changes while one walks: the stop goes with its item, a stop that is not there leaves the row; the kit leaves out only what a view says is not there', wp: WP, opts: SRC,
    async run(app, assert) {
      const s = await B.start(app, 'R01', { options: { walkStop: 'gauge' } }, { pic: 'walk' }); s.run(20); assert.strictEqual(s.h.peek().cur, 'gauge'); s.sim.setRigup(app.toWin({ gauge: false })); await s.more(40); let p = s.h.peek(); eq(assert, [list(p.stops).includes('gauge'), p.cur], [false, 'pump']); near(assert, p.at, p.way.at[p.cur], 1e-9); s.sim.setRigup(app.toWin({ gauge: true, surge2: true, desander: true })); await s.more(60); p = s.h.peek(); assert.strictEqual(p.stops.length, 11); near(assert, p.at, p.way.at[p.cur], 1e-9, 'still at its stop'); assert.strictEqual(s.el.querySelector('.svk-say').textContent, 'Stop 10 of 11'); s.h.dispose();
      const K = app.win.WTS_simView.kit, el = app.document.createElement('div'); app.document.body.appendChild(el); Object.defineProperty(el, 'clientWidth', { get: () => 900 }); Object.defineProperty(el, 'clientHeight', { get: () => 500 }); let out = 'b'; const g = app.toWin([{ key: 'q', label: 'Q', values: [['a', 'Aa'], ['b', 'Bb'], ['c', 'Cc']], def: 'a' }]); g[0].there = (v) => v !== out; const F = K.frame(el, { id: 't', name: 'T', groups: g }), vis = () => list(el.querySelectorAll('.svk-seg button')).filter((b) => b.style.display !== 'none').map((b) => b.textContent); eq(assert, vis(), ['Aa', 'Cc']); out = 'a'; F.show(); eq(assert, vis(), ['Bb', 'Cc']); F.end();
      assert.deepStrictEqual(app.consoleErrors(), []);
    }
  },
  {
    name: 'WK11 an alarm stands at the glass it belongs to and says what it reads; an item that is passed by says so; the pressure at SDV-101 is named as that of the line', wp: WP, opts: SRC,
    async run(app, assert) {
      const W = app.win.WTS_simView.def('walk').lib, R = app.win.WTS_simRig, env = C.open(app), L = app.win.WTS_live, cards = (id, stop) => { const v = R.view(C.play(env, C.CASES.find((c) => c.id === id)).getState()), o = app.toWin({}); o.fmt = L.fmtU; o.fmtParts = L.fmtParts; const out = {}; list(W.cardsOf(v, stop, o)).forEach((q) => { out[q.id] = { st: q.status, words: list(q.words).join('. '), cells: list(q.cells).map((c) => (c.pre ? c.pre + ' ' : '') + c.v + ' ' + c.u).join(', ') }; }); return out; };
      // S05: the oil bucket stands at 55 % over the trip at 52 %; the liquid in V-101 stands at 56 %, far from its own trip at 80 %
      let q = cards('S05', 'separator'); eq(assert, [q.lg101a.st, q.lg101c.st, q.lg101c.cells, q.lg101c.words], ['ok', 'alarm', '55 %', 'LSHH-102 in alarm']); assert.strictEqual(q.separator.words, 'LSHH-102, oil bucket 55 %'); q = cards('S17', 'separator'); assert.ok(/LAHH-101, water 55 %, water over the weir/.test(q.separator.words), q.separator.words); eq(assert, [q.lg101a.st, q.lg101b.st], ['ok', 'alarm']);
      q = cards('R28', 'heater'); assert.ok(/^Bypassed/.test(q.heater.words) && /^Bypassed/.test(q.ck2.words), JSON.stringify(q)); assert.strictEqual(cards('R01', 'heater').heater.words, ''); assert.ok(/^Bypassed/.test(cards('R22', 'desander').desander.words)); assert.ok(/line after it 3000 psig/.test(cards('R01', 'esd').esd.cells));
    }
  },
  {
    name: 'WK12 the quiz with the keyboard alone: the panel is built again only when it says something else, and the focus goes with it', wp: WP, opts: SRC,
    async run(app, assert) {
      const s = await B.start(app, 'R01', { options: { walkStop: 'separator', walkShow: 'quiz' } }, { pic: 'walk' }); s.run(60); const at = () => app.document.activeElement, panel = s.el.querySelector('.wk-quiz'); btn(s, 'Show choices').focus(); at().click(); s.run(60); assert.strictEqual(at().textContent, 'A'); assert.ok(panel.contains(at())); const a = at(); s.run(40); assert.strictEqual(at(), a, 'the same button');
      a.click(); s.run(60); assert.strictEqual(at().textContent, 'Next question'); assert.strictEqual(s.h.peek().quiz.n, 1); at().click(); s.run(60); assert.ok(panel.contains(at()), 'in the panel'); s.h.dispose();
      // a low wide window, as Mini WellOS has it on a small screen: the panel stands beside the scene, and what is asked stands to its right
      const l = await B.start(app, 'R01', { options: { walkStop: 'separator', walkShow: 'quiz' } }, { pic: 'walk', size: [742, 240] }); l.run(60); const p = l.h.peek(); assert.strictEqual(p.cur, 'separator'); assert.ok(p.quiz && p.quiz.q, 'something is asked'); assert.ok(app.win.WTS_simView.def('cad').lib.seen3(p.cam, p.S.w, p.S.h, p.quiz.q.t.at).x > 350); l.h.dispose();
    }
  }
];
