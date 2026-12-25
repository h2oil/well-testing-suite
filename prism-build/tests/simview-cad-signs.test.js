// The CAD model: what a user could read wrongly. The opened flag belongs to the selected item in every box, arrows belong to their own pipe and to the source that is shown,
// a valve says what a click does before it is clicked, no alarm goes without its flag, signs are explained.
'use strict';
const { start } = require('./_simview-cad-box.js'), C = require('./_simview-cases.js'), WP = 'SIMVIEW', O = { fromSources: true };
const bad = (f) => f.status === 'alarm' || f.status === 'warn', words = (f) => f.cells.map((c) => [c.tag, c.pre, c.v, c.u].filter(Boolean).join(' ')).join(' | ') + (f.words ? ' / ' + f.words : '');
const rows = (f) => (f.list ? f.list.rows.map((r) => r[0] + ' ' + r[1]).join('; ') : ''), errors = (s) => s.say.filter((q) => q[0] === 'error').length;
module.exports = [
  {
    name: 'CAS1 in six boxes, one item after the other: the open flag is that of the selected item, only one is open, no error, and the numbers go on with the test', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R01', { onPick: null }, { size: [1248, 476] }), h = s.h, F = app.win.WTS_live.fmtU; s.run(20);
      for (const [w, z] of [[1248, 476], [996, 457], [1156, 637], [1408, 656], [864, 476], [364, 480]]) {
        s.set(w, z); h.resize(); h.select(null); s.run(30); let n = 0;
        for (const id of ['surge', 'separator', 'gauge', 'heater', 'choke', 'esd', 'wellhead', 'flare', 'pump', 'lp']) {
          h.select(id); s.run(30); const f = h.peek().flags, me = f.filter((q) => q.sel), open = f.filter((q) => q.list); assert.strictEqual(me.length + ' ' + me[0].item + ' ' + me[0].ok, '1 ' + id + ' true', w + 'x' + z + ' ' + id); assert.ok(open.length <= 1 && (!open.length || open[0] === me[0]), 'one open flag, its own'); if (id !== 'pump') { assert.strictEqual(open.length, 1, id + ' opens'); n++; }
        }
        assert.strictEqual(n, 9); h.select('gauge'); s.run(20); s.sim.setSpeed && s.sim.setSpeed(1); for (let i = 0; i < 60; i++) s.sim.step(2); s.run(40); const v = app.win.WTS_simRig.view(s.st()); assert.ok(words(s.flag('gauge')).indexOf('A ' + F(v.reads['lvl.t301a'].v, 'percent')) === 0, words(s.flag('gauge'))); assert.strictEqual(errors(s), 0);
      } h.dispose();
    }
  },
  {
    name: 'CAS2 from the simulator to Modbus data: no arrow is left on a line that nothing measures, and back again they return', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R01', { host: 'wellos' }, {}), h = s.h; s.run(20); const n = h.peek().arrows; assert.ok(n >= 8, n + ' arrows'); s.live({ at: 1, vars: { whp: { v: 2403, q: 'good', tag: 'WHP', ts: 1 } }, alarms: [] }); s.run(8); await s.more(60); s.run(20); assert.strictEqual(h.peek().arrows, 0, 'nothing linked that shows a flow');
      s.live(null); await s.more(60); s.run(20); assert.strictEqual(h.peek().arrows, n); h.dispose();
    }
  },
  {      // surge_vent and psv_surge: three thin pipes lie beside each other on top of T-201 (and T-202), less than 10 px apart on the screen; no place along them is free
    name: 'CAS3 every arrow stands nearer to its own pipe than to any that does not meet it, in the start view and the approved one; the arrow of the blanket gas is not at the dump line', wp: WP, opts: O,
    run(app, assert) {
      const L = app.win.WTS_simView.def('cad').lib, W = app.toWin, wrong = []; let n = 0;
      ['R01', 'R06', 'R10', 'R20', 'R25', 'R30'].forEach((id) => {
        const v = app.win.WTS_simRig.view(C.play(C.open(app), C.CASES.find((c) => c.id === id)).getState()), meet = (a, b) => a.some((x) => b.some((y) => { const p = v.lines[x], q = v.lines[y]; return x === y || (p && q && (p.from === q.from || p.to === q.to || p.from === q.to || p.to === q.from)); }));
        [[-40, 26], [-31, 20]].forEach(([az, el]) => { const cam = W({ az, el, s: 38, c: [0, 0, 0] }); L.arrows(v).forEach((a) => {
          const p = L.arrowSpot(v, a, cam, 1400, 700), my = a[0].split(' '); if (!p) return; let own = 1e9, other = 1e9, who = ''; n++;
          L.routes(v).forEach((q) => { const ids = q[0].split(' '), mine = ids.some((k) => my.includes(k)); if (!ids.some((k) => v.lines[k])) return; for (let i = 1; i < q[1].length; i++) { const A = L.project(cam, 1400, 700, q[1][i - 1]), B = L.project(cam, 1400, 700, q[1][i]), dx = B.x - A.x, dy = B.y - A.y, t = Math.max(0, Math.min(1, ((p.x - A.x) * dx + (p.y - A.y) * dy) / (dx * dx + dy * dy || 1))), d = Math.hypot(A.x + t * dx - p.x, A.y + t * dy - p.y) - L.pipeR(L.wideOf(v, q[0])) * cam.s; if (mine) own = Math.min(own, d); else if (!meet(my, ids) && d < other) { other = d; who = q[0]; } } });
          if (other <= own && !/^(surge_vent|psv_surge|in_202b|surge2_vent|psv_surge2)$/.test(a[0])) wrong.push(id + ' ' + az + ': ' + a[0] + ' ' + own.toFixed(1) + ' px, ' + who + ' ' + other.toFixed(1)); }); });
        if (id === 'R01') { const b = L.arrows(v).filter((a) => a[0] === 'blanket'); assert.strictEqual(b.length, 1); assert.ok(b[0][1][2] < 2, 'at V-101, not at the header'); }
      }); assert.ok(n > 200, String(n)); assert.strictEqual(wrong.join('\n'), '');
    }
  },
  {
    name: 'CAS4 the pointer on a valve that a click would work: the valve is marked, not the tank, and a note says which one, how it stands and what the click does; on a valve that cannot be worked it is the item; with Modbus data there is no such note', wp: WP, opts: O,
    async run(app, assert) {
      const s = await start(app, 'R01', {}, { size: [1408, 656] }), h = s.h, L = app.win.WTS_simView.def('cad').lib, R = app.win.WTS_simRig, blue = R.COLOURS.selected.light; s.run(30); const root = s.el.querySelector('.wsv'), cv = s.el.querySelector('canvas.wts3d-canvas'), tip = () => s.all('.cad-tip text').map((e) => e.textContent).join(' | ');
      const hover = (p) => { const c = h.peek(), q = L.project(c.cam, c.w, c.h, app.toWin(p)); app.flush(100); s.send(cv, 'pointermove', { clientX: q.x, clientY: q.y, pointerId: 1, pointerType: 'mouse' }); s.run(6); }, spot = (k) => Array.from(L.lay(R.view(s.st())).valves).find((q) => q[0] === k)[3];
      h.view('tanks'); s.run(40); for (const [k, t] of [['xv201a', 'XV-201A, open | Click shuts it'], ['xv301b', 'XV-301B, shut | Click opens it']]) { hover(spot(k)); assert.strictEqual(tip(), t); s.say.length = 0; hover(spot(k)); assert.strictEqual(s.say.length, 0, 'a note works nothing'); }
      s.press(spot('xv301b')); s.sim.step(0.5); s.run(4); assert.strictEqual(tip(), '', 'gone with the click'); hover([4.7, 1.9, 0.9]); assert.ok(!/Click/.test(tip()));
      h.view('wellhead'); s.run(40); hover([-12.6, 1.02, 1.66]); assert.strictEqual(tip(), 'SDV-101, open | Click: Trip ESD'); hover(spot('ck_pos')); assert.ok(/ \| Click: change to the positive leg$/.test(tip()), tip()); hover(spot('ck_adj')); assert.ok(!/Click/.test(tip()), 'the leg in service: nothing to do');
      const v = R.view(s.st()), parts = h.peek().parts, T = new Uint8Array(1024 * 8), edge = (f) => new Set(parts.filter(f).map((q) => { const j = q.id * 4 + 4096; return '#' + [T[j], T[j + 1], T[j + 2]].map((x) => x.toString(16).padStart(2, '0')).join(''); })); L.paint(parts, v, app.toWin({ select: null, hover: 'v:xv201a', overlay: 'phase' }), T, 1024); assert.ok(edge((q) => q.valve === 'xv201a').has(blue)); assert.ok(!edge((q) => q.eq === 'surge' && !q.valve).has(blue), 'not the tank'); assert.ok(!edge((q) => q.valve === 'xv201b').has(blue));
      L.paint(parts, v, app.toWin({ select: 'lp', hover: null, overlay: 'phase' }), T, 1024); assert.ok(edge((q) => q.line === 'lp_flare' && q.role === 'pipe').has(blue), 'the tank gas line is marked like a pipe'); assert.ok(root); h.dispose();
    }
  },
  {
    name: 'CAS5 no alarm without its flag: every flag of an alarm or a warning has a place in the start view, also the short outlet of H-101; the meter FE-101 and the valve that passes flow come before a valve that is shut', wp: WP, opts: O,
    async run(app, assert) {
      const lost = []; let n = 0; for (const [c, w, z] of [['R06', 1408, 656], ['R06', 1248, 476], ['R10', 1156, 637], ['F02', 1156, 637], ['F06', 1408, 656], ['F16', 1248, 476], ['S14', 1408, 656], ['S12', 864, 476], ['R30', 1408, 656]]) {
        const s = await start(app, c, {}, { size: [w, z] }); s.run(30); s.h.peek().flags.filter(bad).forEach((f) => { n++; if (!f.ok) lost.push(c + ' ' + w + 'x' + z + ' ' + f.id); }); const f = s.h.peek().flags;
        if (c === 'R06' && w > 1300) assert.ok(/^113 % of the speed limit/.test(words(s.flag('seg:heater_out')))); if (c === 'F16') assert.ok(s.flag('PCV-203'), 'the valve behind the trip'); if (c === 'F02') assert.ok(s.flag('PCV-101').ok);
        if (c === 'R30') { ['FE-101', 'LCV-201'].forEach((i) => assert.ok(s.flag(i) && s.flag(i).ok, i)); assert.ok(f.filter((q) => q.tag).length <= 16); }
        if (c === 'S14') { assert.ok(/PAH-102 3001 psig/.test(s.flag('heaterChoke').words), s.flag('heaterChoke').words); assert.ok(/CK-102/.test(s.flag('heaterChoke').tag)); } s.h.dispose();
      } assert.ok(n >= 15, n); assert.strictEqual(lost.join('; '), '');
    }
  },
  {
    name: 'CAS6 a selected tank gas line: the pipe is marked and FT-201 opens with the flow now, the line pressure and the share of the limit, on a phone too', wp: WP, opts: O,
    async run(app, assert) {
      for (const z of [[1408, 656], [364, 480]]) { const s = await start(app, 'R01', { onPick: null }, { size: z }), h = s.h; s.run(20); if (z[0] > 1000) { const f0 = s.part('flag:FT-201'); app.flush(500); s.send(f0, 'click', { pointerType: 'mouse' }); assert.strictEqual(JSON.stringify(s.say), '[["pick","lp",{"tag":"FT-201"}]]'); s.say.length = 0; } h.select('lp'); s.run(50); const f = s.flag('FT-201'); assert.ok(f && f.ok && f.sel && f.list, z.join('x')); assert.ok(/Tank gas to the tip/.test(rows(f)) && /Line pressure [\d.]+ psig/.test(rows(f)) && !/^Tank gas, FT-201/.test(rows(f)), rows(f)); h.select(null); s.run(40); assert.ok(!(s.flag('FT-201') || {}).list); h.dispose(); }
    }
  },
  {
    name: 'CAS7 signs are explained where they can be seen: hydrates only while they can form, moving valves only in the simulator; the legend keeps out of the flame; its numbers are numbers, not read back from text', wp: WP, opts: O,
    async run(app, assert) {
      const L = app.win.WTS_simView.def('cad').lib, R = app.win.WTS_simRig, at = (c) => R.view(C.play(C.open(app), C.CASES.find((x) => x.id === c)).getState()), sig = (v) => L.signsOf(v).map((s) => s.sign).join(), v = at('R01'); assert.strictEqual(sig(v), '▣'); assert.strictEqual(sig(at('S11')), '▣,❄'); assert.strictEqual(sig(R.view(null, app.toWin({ live: { at: 1, vars: {}, alarms: [] } }))), '');
      const lv = app.win.WTS_live, o = (e) => { const q = app.toWin({ overlay: 'pressure' }); q.fmt = lv.fmtU; q.fmtParts = (x, c) => ({ v: e, u: lv.fmtParts(x, c).u }); q.units = { conv: lv.unitsConv }; return q; }; const a = L.legend(v, o('3,001')); assert.strictEqual(a.max, v.ranges.P[1]); assert.strictEqual(a.min, v.ranges.P[0]); app.win.WTS_units.setSystem('metric'); const m = L.legend(v, o('x')); assert.strictEqual(m.max, lv.unitsConv(v.ranges.P[1], 'pressureG').value); assert.ok(m.max > 10000); app.win.WTS_units.setSystem('imperial');
      const s = await start(app, 'R01', {}, { size: [1408, 656] }), h = s.h; assert.strictEqual(JSON.stringify(h.caps.options[1]), '["legend","Legend in the picture",true]'); for (const n of ['back', 'left', 'overview']) { h.view(n); s.run(40); const p = h.peek(), b = p.legend.box, k = p.keep.concat(); assert.ok(b, n); const f = L.project(p.cam, p.w, p.h, app.toWin([19.9, 8.6, -4.5])); assert.ok(f.x < b.x0 || f.x > b.x1 || f.y < b.y0 || f.y > b.y1, n + ': the flame stands clear of the legend'); assert.ok(k.length); } h.dispose();
    }
  },
  {
    name: 'CAS8 while the view turns the flags are out of sight until they have their new places; an opened flag at the edge has a line to its item; phone: the line about SDV-101 only while its flag is out of sight; a pump that is out drains by gravity; a held dump has no time left', wp: WP, opts: O,
    async run(app, assert) {
      let s = await start(app, 'R01', { onPick: null }, { size: [1408, 656] }); s.run(40); const c = () => s.el.querySelector('svg').getAttribute('class'); assert.strictEqual(c(), 'cad-ov'); s.h.zoomBy(1.1); s.run(1); assert.strictEqual(c(), 'cad-ov', 'a zoom keeps them'); s.run(20); s.send(s.el.querySelector('canvas.wts3d-canvas'), 'keydown', { key: 'ArrowLeft' }); s.run(1); assert.strictEqual(c(), 'cad-ov cad-turn'); s.run(30); assert.strictEqual(c(), 'cad-ov'); s.h.dispose();
      const L = app.win.WTS_simView.def('cad').lib, d = (px, py) => L.leaders(app.toWin([{ ok: true, way: 'n', sel: true, x: 100, y: 100, w: 200, h: 150, px, py, l: { x0: px, x1: px, y0: py, y1: py } }]))[1][1].split('M')[1]; assert.strictEqual(d(500, 40), '500 40V112H300H500V40'); assert.strictEqual(d(20, 130), '20 130V130H100H20V130'); assert.strictEqual(d(150, 300), '150 300V250'); assert.strictEqual(d(150, 150), '150 150');
      s = await start(app, 'F03', {}, { size: [390, 480] }); s.run(60); assert.ok(s.flag('esd').ok && !/◀ SDV-101/.test(s.text()), 'its flag is in sight'); s.h.focus('gauge'); s.run(40); assert.ok(/◀ SDV-101/.test(s.text())); s.h.dispose();
      s = await start(app, 'R19'); s.run(30); assert.ok(/Taken out \| drains by gravity/.test(words(s.flag('pump'))), words(s.flag('pump'))); s.h.dispose(); s = await start(app, 'S19'); s.run(30); assert.ok(/Dump held/i.test(words(s.flag('desander')) + s.flag('desander').words) && !/0 s/.test(words(s.flag('desander'))), words(s.flag('desander'))); s.h.dispose();
    }
  },
  {
    name: 'CAS9 the canvas of the report picture hangs beside the picture and takes no room: its style does not depend on the box', wp: WP, opts: O,
    async run(app, assert) { const s = await start(app, 'R01'); const e = app.document.getElementById('wsv-css') || Array.from(app.document.querySelectorAll('style')).find((q) => /wsv/.test(q.textContent)), t = e.textContent; assert.ok(/\n\.wsv-carrier\{position:absolute;left:0;bottom:0;width:1px;height:1px/.test(t)); assert.ok(!/\.wsv \.wsv-carrier/.test(t)); s.h.dispose(); }
  }
];
