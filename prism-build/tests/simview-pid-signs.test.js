// The live P&ID (49-calc-simview-pid.js): signs, words and scales that must not mislead, each with its known answer. From the third independent look (P3-1 to P3-12).
'use strict';
const C = require('./_simview-cases.js'), CL = require('./_simview-pid-clash.js'), start = require('./_simview-pid-start.js'), WP = 'SIMVIEW', opts = { fromSources: true };
const parts = (app) => app.win.WTS_simView.def('pid').parts, say = (app) => ({ fmt: app.win.WTS_live.fmtU, parts: app.win.WTS_live.fmtParts, units: { conv: (x, c) => { const p = app.win.WTS_units.getSystem() === 'metric' && c === 'pressureG' ? 6.894757 : 1; return { value: x * p, unit: '' }; } } });
const at = (app, id) => app.win.WTS_simRig.view(C.play(C.open(app), C.CASES.find((c) => c.id === id)).getState()), copy = (app, v, f) => { const w = app.toWin(JSON.parse(JSON.stringify(v))); f(w); return w; };
const draw = (app, v, w, h) => { const P = parts(app), b = P.openBox(v, w, h), A = P.arrange(v, b); return { layers: P.shapes(v, A, say(app), app.toWin({})).layers, A, w: b.w, h: b.h, f: b.f }; };
const all = (d) => [].concat.apply([], Array.from(d.layers, (l) => Array.from(l, (q) => Array.from(q)))), T = (d, x) => all(d).filter((q) => q[0] === 't' && (x instanceof RegExp ? x.test(q[5]) : q[5] === x)).map((q) => q[1]).join(), words = (d) => all(d).filter((q) => q[0] === 't' && q[5]).map((q) => q[5]);
module.exports = [
  {
    name: 'PIF1 the alarm that is active stands at the item, in every step of detail: PAH-202 with its red reading while PSHH-202 is only the first cause; high-high before high; the list names the first cause', wp: WP, opts,
    async run(app, assert) {
      const v = at(app, 'F16'); assert.strictEqual([v.tags['PAH-202'], v.tags['PSHH-202'] || 'ok', v.trips['PSHH-202'].cause].join(), 'alarm,ok,true', 'the case'); const d = draw(app, v, 1408, 656), i = d.A.insts.filter((q) => /-202$/.test(q.tag) && /^P/.test(q.tag)).map((q) => q.tag).join(); assert.strictEqual(i, 'PAH-202'); assert.ok(all(d).some((q) => q[1] === 'bu-alarm' && q[2]) && all(d).some((q) => q[1] === 'rb-alarm' && q[2])); assert.ok(/r-alarm/.test(T(d, app.win.WTS_live.fmtU(v.reads['t202.p'].v, 'pressureTank'))));
      [[1248, 476], [844, 390]].forEach((b) => { const w = words(draw(app, v, b[0], b[1])); assert.ok(w.includes('PAH-202') && !w.includes('PSHH-202'), b.join('x') + ' ' + w.filter((t) => /202/.test(t))); });
      const s = await start(app, 'F16', 1408, 656), q = s.h.plan.insts.find((x) => x.tag === 'PAH-202'), p = s.px(q.x + 20, q.y + 20); s.move(p); s.tick(200); assert.ok(s.pop() && s.pop()[2].some((r) => r[0] === 'PSHH-202' && r[1] === 'shut the well in'), JSON.stringify(s.pop()));
      const f = at(app, 'F14'); assert.ok(f.tags['LAHH-103'] && f.tags['LAH-103']); [[1248, 476], [844, 390]].forEach((b) => { const w = words(draw(app, f, b[0], b[1])); assert.ok(w.includes('LAHH-103') && !w.includes('LAH-103'), b.join('x')); });
    }
  },
  {
    name: 'PIF2 a held valve is drawn as it stands, white open or dark shut, and the word says which in the middle step', wp: WP, opts,
    run(app, assert) {
      const fill = (d, id) => { const b = d.A.boxes.find((q) => q.id === id), x = b.x + b.w / 2, y = b.y + b.h / 2; return all(d).filter((q) => q[0] === 'p' && /^v[os]$/.test(q[1]) && q[2]).filter((q) => { const n = q[2].match(/-?[\d.]+/g).map(Number), X = n.filter((e, i) => !(i % 2)), Y = n.filter((e, i) => i % 2); return Math.abs((Math.min(...X) + Math.max(...X)) / 2 - x) < 6 && Math.abs((Math.min(...Y) + Math.max(...Y)) / 2 - y) < 6; }).map((q) => q[1]).join(); };
      const a = at(app, 'S08'), b = at(app, 'S19'); assert.strictEqual([a.valves.xv201a.st, a.valves.xv201a.x, b.valves.xv103.st, b.valves.xv103.x].join(), 'held,1,held,0'); [[1408, 656], [1248, 476]].forEach((s) => { assert.strictEqual(fill(draw(app, a, s[0], s[1]), 'xv201a'), 'vo', s.join('x')); assert.strictEqual(fill(draw(app, b, s[0], s[1]), 'xv103'), 'vs', s.join('x')); assert.ok(words(draw(app, a, s[0], s[1])).includes('HELD OPEN')); assert.ok(words(draw(app, b, s[0], s[1])).includes('HELD SHUT')); });
    }
  },
  {
    name: 'PIF3 the key of the pressures says that its scale is logarithmic and prints round values at their places, also in Metric and on the report sheet; the place is the one a line of that pressure gets', wp: WP, opts,
    run(app, assert) {
      const P = parts(app), R = app.win.WTS_simRig, v = at(app, 'R01'), U = app.win.WTS_units, marks = (q) => { const l = Array.from(q.draw(0, 0)).filter((e) => e[0] === 't' && e[2] === 'm' && e[5]); return l.map((e) => [e[5].replace(/[^\d]/g, ''), e[3] / q.w]); };
      const place = (p) => R.scaleAt(copy(app, v, (w) => { w.lines.sep_flare.P = p; }), 'sep_flare', 'pressure'); let q = P.keyBox(v, 'pressure', say(app)), m = marks(q); assert.strictEqual(m.map((e) => e[0]).join(), '10,100'); m.forEach((e) => assert.ok(Math.abs(e[1] - place(+e[0])) < 0.002, e.join(' at ') + ' / ' + place(+e[0]))); assert.ok(m[1][1] > 0.55, '100 psig stands right of the middle');
      U.setSystem('metric'); q = P.keyBox(v, 'pressure', say(app)); m = marks(q); assert.ok(m.length >= 2 && m.every((e) => /^10+$/.test(e[0])), JSON.stringify(m)); m.forEach((e) => assert.ok(Math.abs(e[1] - place(+e[0] / 6.894757)) < 0.002)); U.setSystem('imperial');
      const t = []; Array.from(P.sheet(v, say(app), app.toWin({ mode: 'pressure' })).layers, (l) => Array.from(l, (e) => e[0] === 't' && t.push(e[5]))); assert.ok(t.includes('Pressure, logarithmic scale') && t.includes('10') && t.includes('100')); assert.strictEqual(marks(P.keyBox(v, 'temperature', say(app))).length, 0);
    }
  },
  {
    name: 'PIF4 the smallest step keeps what must be told: the share of the speed limit at the pipe, where the flow goes when an item is out, LIMITED and, as a warning, PAH-102 at CK-102', wp: WP, opts,
    run(app, assert) {
      const r = at(app, 'R06'), w = words(draw(app, r, 844, 390)), F = app.win.WTS_live.fmtU; ['choke_heater', 'heater_sep', 'sep_flare'].forEach((id) => assert.ok(w.includes(F(r.runs[id].pct, 'percent')), id + ' ' + r.runs[id].pct + ' in ' + w.join(' | '))); assert.ok(w.includes('flow goes to') && w.includes(r.items.separator.to), r.items.separator.to); const e = at(app, 'R05'); assert.ok(words(draw(app, e, 844, 390)).includes(e.items.separator.to));
      const s = words(draw(app, at(app, 'S14'), 844, 390)); assert.ok(s.includes('LIMITED') && s.includes('▲ PAH-102'), s.join(' | '));
    }
  },
  {
    name: 'PIF5 amber is a warning and red an alarm: water over the weir in the colour of its own alarm, an amber word at a valve with a triangle before it', wp: WP, opts,
    run(app, assert) {
      const f = at(app, 'F05'); assert.strictEqual(f.alarms.filter((a) => /^(CARRYOVER|ISHH_SEP)$/.test(a.id)).map((a) => a.id + ' ' + a.st).sort().join(), 'CARRYOVER warn,ISHH_SEP alarm'); [[1156, 637], [1248, 476], [844, 390]].forEach((b) => assert.strictEqual(T(draw(app, f, b[0], b[1]), 'water over the weir'), 'vw', b.join('x')));
      const r = at(app, 'R05'), d = draw(app, r, 1408, 656), amber = all(d).filter((q) => q[0] === 't' && q[1] === 'vw' && /SEATED|^\D*\d+ %/.test(q[5])).map((q) => q[5]); assert.ok(amber.includes('▲ SEATED') && amber.includes('▲ 100 %'), amber.join(' | ')); ['R01', 'R30'].forEach((id) => assert.strictEqual(T(draw(app, at(app, id), 1408, 656), /▲/), '', id + ': no triangle where all is normal'));
    }
  },
  {
    name: 'PIF5b Modbus data: level and tag of an alarm at V-101 touch nothing, in every step of detail', wp: WP, opts,
    run(app, assert) {
      const P = parts(app), v = app.win.WTS_simRig.view(null, app.toWin({ live: { at: 1, vars: { sep_p: { v: 171, q: 'good', tag: 'SEP_P', ts: 1 } }, alarms: [{ key: 'sep_p', level: 'HIHI', tag: 'SEP_P_LONGNAME', msg: 'x', active: true }] } })); [[1408, 656], [1158, 656], [1130, 642], [1248, 476], [844, 390], [364, 480]].forEach((b) => { const d = draw(app, v, b[0], b[1]); assert.ok(words(d).some((t) => /^HIHI SEP_P/.test(t)), b.join('x')); assert.deepEqual(CL.check(P, app.win.WTS_simRig.TABLE, d), [], b.join('x')); });
    }
  },
  {
    name: 'PIF6 the well stream shows its way before CK-101 and before V-101 (in the smallest step before H-101), filled only while it flows', wp: WP, opts,
    run(app, assert) {
      const seen = (d, id, cls) => { const r = Array.from(d.A.route[id]), y = r[0][1]; return all(d).some((q) => { if (q[0] !== 'p' || q[1] !== cls || !q[2]) return false; const n = q[2].match(/-?[\d.]+/g).map(Number); return n.length === 6 && Math.abs(n[1] - y) < 0.2 && n[0] > r[0][0] - 1 && n[0] < Math.max(...r.map((p) => p[0])) + 70 && n[2] < n[0]; }); };
      [['R01', 'solid'], ['R30', 'solid'], ['S03', 'way'], ['R06', 'solid']].forEach(([id, cls]) => { const v = at(app, id); [[1408, 656], [1156, 637], [1248, 476], [844, 390], [364, 480]].forEach((b) => { const d = draw(app, v, b[0], b[1]), end = b[1] < 400 || b[0] < 400 ? 'choke_heater' : v.lines.heater_sep ? 'heater_sep' : 'sep_bypass'; assert.ok(seen(d, 'esd_choke', cls), id + ' ' + b.join('x') + ' before CK-101'); assert.ok(seen(d, end, cls), id + ' ' + b.join('x') + ' ' + end); }); });
    }
  },
  {
    name: 'PIF7 on a phone "go to an item" shows it with its tag and numbers; a list opened by key leaves when another item is selected or gone to', wp: WP, opts,
    async run(app, assert) {
      for (const id of ['flare', 'wellhead', 'esd', 'separator', 'surge', 'gauge', 'pump', 'heater', 'choke']) { const s = await start(app, 'R01', 390, 480); assert.strictEqual(s.h.focus(id), true); s.h.select(id); const h = s.h.plan.heads[id], p = s.h.plan.picks.find((q) => q.id === id), b = s.h.window.box, x0 = Math.min(h.x, p.x), y0 = Math.min(h.y, p.y), x1 = Math.max(h.x + h.w, p.x + p.w), y1 = Math.max(h.y + h.h, p.y + p.h); assert.ok(x0 >= b[0] - 0.5 && y0 >= b[1] - 0.5 && x1 <= b[0] + b[2] + 0.5 && y1 <= b[1] + b[3] + 0.5, id + ' ' + [x0, y0, x1, y1].map(Math.round) + ' in ' + b.map(Math.round)); }
      const s = await start(app, 'R01', 390, 480); s.h.select('gauge'); s.key('ArrowRight'); assert.strictEqual(s.pop()[0], 'T-301'); s.h.select('esd'); assert.strictEqual(s.pop(), null, 'select'); s.h.select('gauge'); s.root.dispatchEvent(new app.win.Event('blur')); s.key('ArrowRight'); assert.ok(s.pop()); s.h.focus('flare'); assert.strictEqual(s.pop(), null, 'focus');
    }
  },
  {
    name: 'PIF8 a phone: after a swipe the sheet settles on a whole page, a short push goes back, a tap on the line at the foot goes to that page; reduced motion goes there at once', wp: WP, opts,
    async run(app, assert) {
      for (const calm of [false, true]) {
        const s = await start(app, 'R01', 390, 480, { reducedMotion: calm }), n = s.h.plan.page.n, U = s.h.plan.w / n, at = () => Math.round(s.h.window.box[0] / U * 100) / 100, T = { pointerType: 'touch' }; assert.ok(n >= 2, n + ' pages'); assert.strictEqual(at(), 0);
        const swipe = (dx) => { s.ev('pointerdown', [200, 300], T); for (let i = 1; i <= 5; i++) s.ev('pointermove', [200 + dx * i / 5, 300], T); const mid = at(); s.ev('pointerup', [200 + dx, 300], T); return mid; }, rest = () => { for (let i = 0; i < 30; i++) s.tick(16); return at(); };
        const mid = swipe(-170); assert.ok(mid > 0.2 && mid < 0.8, 'the finger moves the sheet: ' + mid); if (calm) assert.strictEqual(at(), 1, 'at once'); assert.strictEqual(rest(), 1, 'the next page'); swipe(30); assert.strictEqual(rest(), 1, 'a short push goes back'); swipe(120); assert.strictEqual(rest(), 0);
        const q = s.h.plan.page.feet[0]; assert.strictEqual(q.to, 1); assert.deepEqual(s.click(s.px(q.x + 60, q.y + 10), T), [], 'nothing is picked'); assert.strictEqual(rest(), 1); s.h.dispose();
      }
    }
  }
];
