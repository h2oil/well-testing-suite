// The CAD model in use (49-calc-simview-cad.js), through the door and with a stand-in for the graphics library: the opened flag and its buttons, pipes, fingers,
// small boxes, no data, Modbus data, graphics lost, a box of 0 px, less motion, the light step. The same in a real browser: simview-check.js.
'use strict';
const { start } = require('./_simview-cad-box.js'), WP = 'SIMVIEW', O = { fromSources: true };
const good = (o) => { const r = {}; Object.keys(o).forEach((k) => { r[k] = { v: o[k], q: 'good', tag: k.toUpperCase(), ts: 1 }; }); return r; };
const rows = (f) => f.list.rows.map((r) => r[0] + ' ' + r[1]).join('; '), lab = (f) => f.list.acts.map((a) => a.label).join(', '), in1 = (f, p) => f.x >= p.room.x0 - 1 && f.y >= p.room.y0 - 1 && f.x + f.w <= p.room.x1 + 1 && f.y + f.h <= p.room.y1 + 1;
module.exports = [
  {
    name: 'CAU1 the flag of the selected item opens: every reading that no other flag shows, and buttons that say what they do; beside a card of the page it stays small; not in the report; it hides nothing of its item', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R01', { onPick: null }), h = s.h; s.run(40); h.select('separator'); s.run(60); let f = s.flag('separator'); assert.ok(f.ok && f.sel && f.list, 'open'); const t = rows(f), F = app.win.WTS_live.fmtU, v = app.win.WTS_simRig.view(s.st());
      ['Pressure set point ' + F(v.reads['sep.sp'].v, 'pressureG'), 'PSHH-101 trip ' + F(v.trips['PSHH-101'].limit, 'pressureG'), 'PSV-101 SEATED', 'BS&W'].forEach((x) => assert.ok(t.indexOf(x) >= 0, x + ' in: ' + t)); assert.ok(!/FE-101|FT-10|LCV-10|PCV-101|^Pressure \d/.test(t), 'not what stands beside it: ' + t); assert.strictEqual(f.list.acts.filter((a) => a.valve !== 'more').length, 0);
      h.select('surge'); s.run(60); f = s.flag('surge'); assert.ok(!s.flag('separator').list, 'one at a time'); assert.strictEqual(lab(f).replace(', More readings', ''), 'Shut XV-201A, Open SV-201A, Open XV-201B, Shut SV-201B'); const P = h.peek(), L = app.win.WTS_simView.def('cad').lib; assert.ok(in1(f, P), 'inside the box');
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; const c = L.lay(v).place.surge; for (let k = 0; k < 8; k++) { const q = L.project(P.cam, P.w, P.h, app.toWin([c[k & 1][0], c[(k >> 1) & 1][1], c[(k >> 2) & 1][2]])); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); } const lap = Math.max(0, Math.min(x1, f.x + f.w) - Math.max(x0, f.x)) * Math.max(0, Math.min(y1, f.y + f.h) - Math.max(y0, f.y)); assert.ok(lap < 0.15 * (x1 - x0) * (y1 - y0), 'the tank stays in sight');
      P.flags.forEach((q) => { if (q !== f && q.ok) assert.ok(q.x + q.w <= f.x || q.x >= f.x + f.w || q.y + q.h <= f.y || q.y >= f.y + f.h, q.tag + ' under the opened flag'); });
      const more = s.part('act:more'), first = rows(f); assert.ok(more, 'the rest comes with a button'); s.send(more, 'click'); s.run(30); assert.notStrictEqual(rows(s.flag('surge')), first); app.flush(500); s.send(s.part('act:more'), 'click'); s.run(30); assert.strictEqual(rows(s.flag('surge')).split('; ')[0], first.split('; ')[0], 'and round again');
      s.say.length = 0; app.flush(500); s.send(s.part('act:sv201a'), 'click', { pointerType: 'mouse' }); s.send(s.part('act:xv201b'), 'keydown', { key: 'Enter' }); assert.strictEqual(JSON.stringify(s.say), '[["do",{"type":"suction","eq":"surge","idx":0,"via":"mouse"}],["do",{"type":"valve","eq":"surge","idx":1,"via":"key"}]]'); ['role', 'tabindex', 'aria-label'].forEach((a, i) => assert.strictEqual(s.part('act:xv201a').getAttribute(a), ['button', '0', 'Shut XV-201A'][i]));
      s.sim.setValve('surge', 1, true); s.sim.step(0.2); s.run(20); assert.ok(/Shut XV-201B/.test(lab(s.flag('surge'))), 'the button follows the valve'); assert.ok(/XV-201B, inlet of T-201 side B, opening/.test(s.all('.wsv-say')[0].textContent), 'and what was asked for by key is told: ' + s.all('.wsv-say')[0].textContent);
      s.log.ink.length = 0; h.snapshot(); const ink = s.log.ink.join(' | '); assert.ok(/Surface well test spread/.test(ink) && /Simulator · test time 00:0\d:\d\d · (running|paused)/.test(ink) && /T-201/.test(ink) && /Representative equipment/.test(ink), ink.slice(0, 300)); assert.ok(!/More readings|First readings|Shut XV|Trip ESD|PSHH-201 trip/.test(ink), 'no button and no opened flag on paper'); assert.ok(s.flag('surge').list, 'on the screen it stays open');
      h.setInsets(app.toWin({ top: 0, bottom: 0, left: 0, right: 0, card: { x: 820, y: 60, w: 320, h: 540 } })); s.run(60); assert.ok(!s.flag('surge').list && s.flag('surge').sel, 'the card holds the same'); h.setInsets(app.toWin({ top: 0, bottom: 0, left: 0, right: 0, card: null })); s.run(60); assert.ok(s.flag('surge').list); assert.strictEqual(h.setOption('list', false), true); s.run(60); assert.ok(!s.flag('surge').list); h.dispose();
    }
  },
  {
    name: 'CAU2 the ESD button says what it does: Trip ESD, after a trip Reset ESD in another colour and with its own message; the word trip never stands beside OPEN alone', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R01'), C = app.win.WTS_simRig.COLOURS, btn = () => { const g = s.part('flag:esd').querySelectorAll('[data-wsv]').find((e) => e.getAttribute('data-wsv') === 'esd'); return g ? g.querySelector('text').textContent + ' ' + g.querySelector('rect').getAttribute('stroke') : ''; }; s.run(40); assert.strictEqual(btn(), 'Trip ESD ' + C.esdButton.light);
      s.sim.tripESD('manual'); s.sim.step(2); s.run(60); assert.strictEqual(btn(), 'Reset ESD ' + C.selected.light); assert.ok(/by hand/.test(s.text())); s.say.length = 0; app.flush(500); s.send(s.part('flag:esd').querySelectorAll('[data-wsv]').find((e) => e.getAttribute('data-wsv') === 'esd'), 'click', { pointerType: 'mouse' }); assert.strictEqual(JSON.stringify(s.say), '[["do",{"type":"esd-reset","via":"mouse"}]]'); assert.ok(!/ESD trip/.test(s.text())); s.h.dispose();
    }
  },
  {
    name: 'CAU3 a pipe: a click closes the card of the page and marks the pipe with its speed, share of the limit, pressure drop and size, a second click takes the mark away; the name of a run finds its pipe in every spread; P goes from pipe to pipe', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R01'), h = s.h, p = [-13.1, 1.2, 0]; s.run(40); assert.strictEqual(s.press(p), '[[null,{"line":"wh_esd"}]]'); s.run(60); let f = s.flag('seg:wh_esd'); assert.ok(f && f.sel && f.ok); const v = app.win.WTS_simRig.view(s.st()), F = app.win.WTS_live.fmtU, cells = f.cells.map((c) => [c.pre, c.v, c.u].filter(Boolean).join(' ')).join(' | ').replace(/ /g, '');
      assert.strictEqual(cells, [F(v.lines.wh_esd.vel, 'velocity'), F(v.runs.wh_esd.pct, 'percent') + ' of the speed limit', 'drop ' + F(v.runs.wh_esd.dP, 'pressure'), '4" Sch 40'].join('|').replace(/ /g, '')); s.press(p); s.run(60); assert.ok(!s.flag('seg:wh_esd'), 'the second click');
      h.select('seg:sep_flare'); s.run(60); assert.ok(s.flag('seg:sep_flare').ok); h.select(null); const cv = s.el.querySelector('canvas.wts3d-canvas'), e = s.send(cv, 'keydown', { key: 'p' }); assert.ok(e.defaultPrevented); assert.ok(/^Wellhead to SDV-101, well stream, flowing, speed [\d.]+ ft\/s, share of the speed limit \d+ %/.test(s.all('.wsv-say')[0].textContent), s.all('.wsv-say')[0].textContent); s.send(cv, 'keydown', { key: 'p' }); s.run(40); assert.ok(s.flag('seg:esd_choke').sel); s.send(cv, 'keydown', { key: 'Escape' }); s.run(40); assert.ok(!s.flag('seg:esd_choke')); h.dispose();
      const o = await start(app, 'R06'); o.run(40); assert.strictEqual([o.h.focus('seg:heater_sep'), o.h.focus('seg:sep_flare'), o.h.focus('seg:sep_oil'), o.h.focus('seg:nothing')].join(), 'true,true,false,false', 'V-101 out: the runs live on in other pipes'); o.h.select('seg:heater_sep'); o.run(60); assert.ok(o.flag('seg:heater_out'), o.h.peek().flags.map((q) => q.id).join()); o.h.dispose();
    }
  },
  {
    name: 'CAU4 a finger: the nearest valve within 22 px, not one farther away, never the small red button on the panel, always the item in its middle; a finger beside a flag means the flag; two clicks on a valve work it once', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R01'), L = app.win.WTS_simView.def('cad').lib, at = (q) => { const c = s.h.peek(), p = L.project(c.cam, c.w, c.h, app.toWin(q)); return [p.x, p.y]; }; s.run(40); s.h.focus('surge'); s.run(40); const xv = Array.from(L.lay(app.win.WTS_simRig.view(s.st())).valves).find((q) => q[0] === 'xv201a')[3], m = at(xv);
      assert.strictEqual(s.press([m[0] - 14, m[1] - 9], 'touch'), '[[{"type":"valve","eq":"surge","idx":0,"via":"touch"}]]'); assert.ok(!/"type"/.test(s.press([m[0] - 34, m[1] - 24], 'touch')), 'too far'); assert.ok(!/"type"/.test(s.press([m[0] - 14, m[1] - 9], 'mouse')), 'a mouse is exact');
      const c = L.lay(app.win.WTS_simRig.view(s.st())).place.surge; assert.ok(/surge/.test(s.press([0, 1, 2].map((k) => (c[0][k] + c[1][k]) / 2), 'touch')) && !/"type"/.test(JSON.stringify(s.say)), 'the middle of the tank'); assert.strictEqual(s.press(m, 'mouse', true), '[[{"type":"valve","eq":"surge","idx":0,"via":"mouse"}]]', 'a double click does not shut and open');
      s.h.focus('esd'); s.run(40); assert.strictEqual(s.press([-12.6, 1.02, 1.66], 'touch'), '[["esd"]]'); assert.strictEqual(s.press([-12.6, 1.02, 1.66], 'mouse'), '[[{"type":"esd-trip","via":"mouse"}]]'); s.h.view('overview'); s.run(60); const f = s.flag('FE-101'); assert.strictEqual(s.press([f.x + 20, f.y - 9], 'touch'), '[["separator",{"tag":"FE-101"}]]', '21 px high, a target of 44'); assert.strictEqual(s.press([f.x + 20, f.y - 9], 'mouse'), '[[null]]'); s.h.dispose();
    }
  },
  {
    name: 'CAU5 small boxes: a phone shows one flag, the one of the item in alarm, and brings that item into sight; the selected one stands above its opened flag, buttons are 44 px for a finger; a tablet shows at most six', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R01', { onPick: null }, { size: [364, 480] }), h = s.h; s.run(60); const shown = (q) => q.h.peek().flags.filter((f) => f.ok).map((f) => f.id).join(); assert.strictEqual(shown(s), 'separator'); s.send(s.el.querySelector('.wsv'), 'pointerdown', { pointerType: 'touch' }); h.select('surge'); s.run(80); const f = s.flag('surge'), P = h.peek(); assert.strictEqual(shown(s), 'surge'); assert.ok(f.list && in1(f, P) && f.list.bh === 44 && f.list.acts.length >= 4, lab(f)); assert.ok(f.py < f.y, 'the tank above its flag'); s.sim.tripESD('manual'); s.sim.step(3); s.run(80); const k = h.peek().keep[0], q = s.flag('surge'); assert.ok(/◀ SDV-101 (closing \d+ %|shut), by hand/.test(s.text()), s.text().slice(0, 200)); assert.ok(q.ok && (q.y + q.h <= k.y0 || q.y >= k.y1 || q.x >= k.x1 || q.x + q.w <= k.x0), 'the line about SDV-101 stays free'); h.dispose();
      for (const [c, id] of [['F14', 'choke'], ['F06', 'surge'], ['F09', 'desander']]) { const a = await start(app, c, {}, { size: [364, 480] }); a.run(80); assert.strictEqual(shown(a), id, c); const p = a.flag(id); assert.ok(p.status === 'alarm' && in1(p, a.h.peek()) && p.px > 0 && p.px < 364 && p.py > 0 && p.py < 480, c + ': in sight'); a.h.dispose(); }
      for (const z of [[864, 476], [554, 480]]) { const t = await start(app, 'R30', {}, { size: z }); t.run(60); assert.ok(t.h.peek().flags.filter((q) => q.ok).length <= 6); t.h.dispose(); }
    }
  },
  {
    name: 'CAU6 no state yet: every item pale and "no data yet", no small flag, no number, no buttons, and the line at the foot says it; the first state brings the numbers', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R01', {}, {}); s.run(40, null); assert.ok(!/\d (psig|°F|%|BPD|bbl)/.test(s.text()), 'the numbers go at once'); for (let i = 0; i < 80; i++) { s.run(1, null); app.flush(60); await new Promise((g) => setImmediate(g)); } const f = s.h.peek().flags; assert.strictEqual(f.length, 9); f.forEach((q) => assert.strictEqual(q.off + ' ' + q.cells.map((c) => c.v).join(), 'true no data yet', q.tag)); assert.ok(/No data yet\. Representative equipment/.test(s.text()) && !/\d (psig|°F|%|BPD|bbl)/.test(s.text())); assert.strictEqual(s.all('[data-wsv]').filter((e) => e.getAttribute('data-wsv') === 'esd').length, 0); await s.more(80); s.run(60); assert.ok(/3001|3000/.test(s.text()) && !/no data yet/i.test(s.text())); s.h.dispose();
    }
  },
  {
    name: 'CAU7 Modbus data: only what is linked has a number, the rest is pale and "not linked", old and bad readings say so; nothing can be worked; the opened flag says that the others are not linked; from form data to Modbus and back no number of the other source is left', wp: WP, opts: O,
    async run(app, assert) {
      const live = { at: 1, vars: good({ whp: 2403, surge_p: 21, esd_open: 1 }), alarms: [{ key: 'surge_p', level: 'HI', tag: 'STP', msg: '<b>x</b>', active: true, acked: false }] }; live.vars.sep_p = { v: 148, q: 'stale', tag: 'SEP_P', ts: 1 };
      const s = await start(app, 'R01', { host: 'wellos' }, {}), h = s.h, nums = () => (s.text().match(/\d[\d.,]* (psig|°F|%|BPD|bbl|MMSCFD|MSCFD|STB\/d)/g) || []).sort().join('|'); s.run(60); const form = nums(); assert.ok(form.split('|').length > 15); s.live(live); s.run(8); assert.ok(!nums().split('|').some((q) => !/^$|^148 psig$|^21\.0 psig$|^2403 psig$/.test(q)), 'no simulated number from the first moment on: ' + nums()); await s.more(80); s.run(60); assert.strictEqual(nums(), '148 psig|21.0 psig|2403 psig'); assert.ok(/148 ?psig \(stale\)|\(stale\)/.test(s.text())); assert.ok(s.flag('heater').off && s.flag('heater').cells[0].v === 'not linked'); assert.strictEqual(s.flag('surge').status, 'warn'); assert.ok(/STP high/.test(s.text()) && !/<b>/.test(s.text()));
      assert.strictEqual(s.press([-12.6, 1.02, 1.66]), '[]', 'no message at all'); app.flush(500); s.send(s.part('flag:surge'), 'click', { pointerType: 'mouse' }); s.run(60); const f = s.flag('surge'); assert.ok(f.sel && f.list === undefined || !f.list || (f.list.acts.length === 0 && /Other readings not linked/.test(rows(f)))); h.select('wellhead'); s.run(60); assert.ok(s.flag('wellhead').sel); assert.strictEqual(s.all('.cad-open [role=button]').length, 0); assert.strictEqual(s.say.length, 0);
      h.select(null); s.live(null); await s.more(80); s.run(80); assert.strictEqual(nums(), form, 'back to form data'); h.dispose();
    }
  },
  {
    name: 'CAU8 graphics lost: told once with its reason, nothing is drawn after it and there is no report picture; lost while the picture is being built the mount fails with that reason and leaves nothing', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R01'); s.run(30); const cv = s.el.querySelector('canvas.wts3d-canvas'), codes = []; const say = s.say; s.send(cv, 'webglcontextlost'); s.send(cv, 'webglcontextlost'); assert.strictEqual(say.filter((q) => q[0] === 'error').length, 1); assert.strictEqual(say[0][1] + ' ' + say[0][2], 'graphics lost true'); const d = s.log.drawn; s.sim.step(20); s.run(30); assert.strictEqual(s.log.drawn, d); assert.strictEqual(s.h.snapshot(), null); s.h.dispose();
      let e = null; try { await start(app, 'R01', {}, { during: (i, el) => { const c = el.querySelector('canvas.wts3d-canvas'); if (i === 12 && c) { codes.push(1); c.dispatchEvent(new app.win.Event('webglcontextlost', { bubbles: true, cancelable: true })); } } }); } catch (x) { e = x; } assert.ok(codes.length && e, 'lost while building'); assert.strictEqual(e.code, 'context-lost'); assert.strictEqual(e.say.length, 0, 'told by the mount alone'); assert.strictEqual(e.el.children.length, 0); assert.strictEqual(e.log.gone.renderer, 1);
      const b = await start(app, 'R01'); b.run(30); assert.ok(b.log.drawn > 0, 'and the next one stands'); b.h.dispose();
    }
  },
  {
    name: 'CAU9 a box of 0 px keeps view and places, a picture mounted in one comes to life with the first size; less motion: views at once; light step: 1 pixel per px, never above 1.5; pictures a second only while the view moves; five in a row too slow: it goes light by itself', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R01'), h = s.h, P = () => { const p = h.peek(); return JSON.stringify([p.cam, p.flags.map((f) => [f.id, f.x, f.y])]); }; s.run(60); const a = P(); s.set(0, 0); h.resize(); s.run(20); s.set(1156, 637); h.resize(); s.run(40); assert.strictEqual(P(), a);
      h.view('tanks'); const c0 = h.peek().cam.s; s.run(3); assert.ok(h.peek().cam.s !== c0 && h.peek().still === false, 'it glides'); s.run(40); h.setReducedMotion(true); h.view('overview'); const c1 = h.peek().cam.s; s.run(1); assert.strictEqual(h.peek().cam.s, c1, 'there at once'); h.setReducedMotion(false);
      s.run(60); h.setQuality('low'); s.run(4); assert.strictEqual(s.log.ratio, 1); assert.strictEqual(h.stats.quality, 'low'); h.setQuality('medium'); s.run(4); assert.strictEqual(h.stats.quality + s.log.ratio, 'high1.5'); h.setQuality('auto'); s.run(50); assert.ok(s.fps() === undefined, 'at rest no figure: ' + s.fps());
      const cv = s.el.querySelector('canvas.wts3d-canvas'), ev = (n, x) => s.send(cv, n, { pointerId: 1, pointerType: 'mouse', button: 0, clientX: x, clientY: 300 }); ev('pointerdown', 500); for (let i = 0; i < 90; i++) { ev('pointermove', 500 + (i % 2 ? 30 : 60)); app.flush(80); h.frame(s.st(), 0.08, null); } ev('pointerup', 500); assert.ok(s.fps() > 5 && s.fps() < 20, 'while it moves: ' + s.fps()); assert.strictEqual(h.stats.quality + ' ' + h.stats.lowPerf, 'low true'); h.dispose();
      const z = await start(app, 'R01', {}, { size: [0, 0] }); z.run(10); assert.strictEqual(z.h.peek().flags.length, 0); z.set(900, 600); z.h.resize(); z.run(80); assert.ok(z.h.peek().flags.filter((f) => f.ok).length > 6 && z.log.drawn > 0); z.h.dispose();
    }
  },
  {
    name: 'CAU10 with every item in the spread: from the six views the middle of an item is the item, for a mouse and for a finger, and every valve that can be worked is reached from at least one of them', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R30'), L = app.win.WTS_simView.def('cad').lib, v = app.win.WTS_simRig.view(s.st()), m = L.build(v), mesh = { P: new Float32Array(m.P), I: new Uint32Array(m.I), D: m.D, parts: m.parts }, B = L.bounds(m), got = {}, seen = {}, bad = [], all = Object.keys(v.valves).filter((k) => v.valves[k].act && k !== 'sdv101'); s.run(60);
      for (const n of ['overview', 'wellhead', 'separator', 'tanks', 'flare', 'process']) {
        s.h.view(n); s.run(50); const c = s.h.peek(), hit = (x, y) => L.hit(mesh, B, c.cam, c.w, c.h, x, y), inside = (p) => p.x > 5 && p.y > 5 && p.x < c.w - 5 && p.y < c.h - 5;
        Object.keys(L.lay(v).place).forEach((id) => { const q = L.lay(v).place[id]; if (id === 'lp' || !v.items[id]) return; let a = [1e9, -1e9, 1e9, -1e9]; for (let k = 0; k < 8; k++) { const p = L.project(c.cam, c.w, c.h, app.toWin([q[k & 1][0], q[(k >> 1) & 1][1], q[(k >> 2) & 1][2]])); a = [Math.min(a[0], p.x), Math.max(a[1], p.x), Math.min(a[2], p.y), Math.max(a[3], p.y)]; } const x = (a[0] + a[1]) / 2, y = (a[2] + a[3]) / 2, h = inside({ x, y }) && hit(x, y); if (!inside({ x, y }) || (h && h.eq !== id)) return; seen[id] = 1; ['mouse', 'touch'].forEach((t) => { const r = s.press([x, y], t); if (r.indexOf('[["' + id + '"') !== 0) bad.push(n + ' ' + id + ' ' + t + ' ' + r); }); });
        Array.from(L.lay(v).valves).forEach((q) => { if (all.indexOf(q[0]) < 0 || got[q[0]]) return; const o = L.project(c.cam, c.w, c.h, q[3]); let p = null; for (let i = 0; i < 81 && !p; i++) { const u = { x: o.x + ((i % 9) - 4) * 3, y: o.y + (Math.floor(i / 9) - 4) * 3 }, h = inside(u) && hit(u.x, u.y); if (h && h.valve === q[0]) p = u; } if (!p) return; const r = s.press([p.x, p.y], 'mouse'); if (r.indexOf('"type":"' + v.valves[q[0]].act.type + '"') > 0) got[q[0]] = n; else bad.push(n + ' ' + q[0] + ' ' + r); });
      }
      assert.strictEqual(bad.join('\n'), ''); assert.strictEqual(all.filter((k) => !got[k]).join(), '', 'every valve: ' + JSON.stringify(got)); assert.ok(Object.keys(seen).length >= 9, Object.keys(seen).join()); s.h.dispose();
    }
  },
  {
    name: 'CAU11 the legend: by itself only where there is room for it; asked for it stands in a small box too, put away it is gone everywhere; a stored wish is kept at the next start', wp: WP, opts: O,
    async run(app, assert) {
      const got = async (size, options) => { const s = await start(app, 'R01', { options }, { size }); s.run(40); const st = () => { const l = s.h.legend(), t = /Pipe service/.test(s.text()); assert.strictEqual(l.shown, t, 'it says what it shows'); return t; }, a = [st()]; s.h.setOption('legend', true); s.run(40); a.push(st()); s.h.setOption('legend', false); s.run(40); a.push(st()); s.h.dispose(); return a.join(); };
      assert.strictEqual(await got([1156, 637], {}), 'true,true,false'); assert.strictEqual(await got([390, 480], {}), 'false,true,false', 'a phone'); assert.strictEqual(await got([700, 480], { legend: true }), 'true,true,false'); assert.strictEqual(await got([1156, 637], { legend: false }), 'false,true,false');
    }
  },
  {
    name: 'CAU12 a device that draws only every 0.2 s: the flags follow a trip within a second, and the places are found', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R01'), slow = (n) => { for (let i = 0; i < n; i++) { s.sim.step(0.2); app.flush(200); s.h.frame(s.st(), 0.2, null); } }, esd = () => s.flag('esd'), said = () => s.part('flag:esd').textContent; slow(60); assert.ok(s.h.peek().flags.every((f) => f.ok || f.id === 'pump'), 'places'); assert.ok(/OPEN/.test(said()), said());
      s.sim.tripESD('manual'); slow(6); assert.ok(/SHUT|CLOSING/i.test(said()) && !/OPEN/.test(said()), 'after 1.2 s: ' + said()); const p = () => s.part('flag:wellhead').textContent, a = p(); slow(30); assert.notStrictEqual(p(), a, 'and the readings go on'); assert.ok(esd().ok); s.h.dispose();
    }
  },
  {
    name: 'CAU13 a phone: the one flag keeps off the corner of the round full screen button; with Modbus data it is the first item that has a reading, not a V-101 that is not linked', wp: WP, opts: O,
    async run(app, assert) {
      const one = (s) => { const f = s.h.peek().flags.filter((q) => q.ok); assert.strictEqual(f.length, 1); return f[0]; };
      for (const [w, h] of [[364, 480], [390, 440], [334, 420]]) for (const id of ['R01', 'S12', 'S03', 'S17']) { const s = await start(app, id, {}, { size: [w, h] }); s.run(60); const f = one(s); assert.ok(f.x + f.w <= w - 56 || f.y + f.h <= h - 56, w + ' ' + id + ' ' + [f.id, f.x, f.y, f.w, f.h].map((x) => (typeof x === 'number' ? Math.round(x) : x)).join(' ')); s.h.dispose(); }
      for (const [vars, want] of [[{ whp: 849, surge_p: 150 }, 'surge'], [{ whp: 849 }, 'wellhead'], [{ whp: 849, surge_p: 150, sep_p: 151 }, 'separator'], [{}, 'separator']]) { const s = await start(app, null, { host: 'wellos' }, { size: [390, 440], live: { at: 1, vars: good(vars), alarms: [] } }); s.run(60); assert.strictEqual(one(s).id, want, Object.keys(vars).join()); s.h.dispose(); }
    }
  }
];
