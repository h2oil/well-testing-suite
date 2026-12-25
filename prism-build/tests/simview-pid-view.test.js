// The live P&ID (49-calc-simview-pid.js): what it shows and how it behaves. The look of every state of contract 2.5, honest texts, Modbus data and no data,
// one list for both painters, writing only what differs, the handle, a clean end.
'use strict';
const C = require('./_simview-cases.js'), CL = require('./_simview-pid-clash.js'), WP = 'SIMVIEW', S7 = [1408, 656];
const parts = (app) => app.win.WTS_simView.def('pid').parts, say = (app) => ({ fmt: app.win.WTS_live.fmtU, parts: app.win.WTS_live.fmtParts });
const draw = (app, v) => { const P = parts(app), n = P.need(v), k = Math.min(1408 / n.w, 656 / n.h), A = P.arrange(v, app.toWin({ w: 1408 / k, h: 656 / k })); return { layers: P.shapes(v, A, say(app), app.toWin({})).layers, A, w: 1408 / k, h: 656 / k }; };
const flat = (d) => [].concat.apply([], Array.from(d.layers, (l) => Array.from(l, (q) => Array.from(q))));
const words = (app, d) => CL.texts(parts(app), d).map((t) => t.s);
// what a change of the view changes on the sheet: [class before, class after] of paths and [text before, text after]
function change(app, v, f) {
  const a = flat(draw(app, v)), w = app.toWin(JSON.parse(JSON.stringify(v))); f(w); const b = flat(draw(app, w)), cls = [], txt = []; if (a.length !== b.length) return { cls: ['LENGTH ' + a.length + ' ' + b.length], txt };
  a.forEach((q, i) => { const r = b[i]; if (q[0] === 'p') { if (q[1] !== r[1]) cls.push(q[1] + '>' + r[1]); else if (!q[2] !== !r[2]) cls.push((r[2] ? '+' : '-') + q[1]); } else if (q[5] !== r[5]) txt.push(q[5] + '>' + r[5]); else if (q[1] !== r[1] && q[5]) txt.push(q[5] + ' ' + q[1] + '>' + r[1]); }); return { cls, txt };
}
const at = (app, id) => app.win.WTS_simRig.view(C.play(C.open(app), C.CASES.find((c) => c.id === id)).getState());
function canvas(app) {                                                    // a stand-in canvas that writes down what is painted
  const log = [], ctx = { setTransform() {}, fillRect() {}, setLineDash() {}, stroke() { log.push('s'); }, fill() { log.push('f'); }, strokeText() {}, fillText(t, x, y) { log.push([t, x, y]); } }; const make = app.document.createElement.bind(app.document);
  app.document.createElement = (n) => { const e = make(n); if (n === 'canvas') { e.getContext = () => ctx; e.toDataURL = () => 'data:image/png;base64,AAAA'; } return e; }; app.win.Path2D = function (d) { this.d = d; }; return log;
}
module.exports = [
  {
    name: 'PIV1 every state of a valve has its own look and word: colour is never the only difference', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const v = at(app, 'R01'), t = (f) => change(app, v, f), has = (r, c, w) => { assert.ok(!/LENGTH/.test(r.cls.join()), r.cls.join()); c.forEach((x) => assert.ok(r.cls.includes(x), x + ' in ' + r.cls.join(' '))); w.forEach((x) => assert.ok(r.txt.includes(x), x + ' in ' + r.txt.join(' | '))); };
      has(t((q) => { q.valves.sdv101.st = 'closing'; q.valves.sdv101.x = 0.4; q.valves.sdv101.why = 'by hand'; }), ['+vs'], ['OPEN>CLOSING 40 %', '>by hand']);
      has(t((q) => { q.valves.sdv101.st = 'shut'; q.valves.sdv101.x = 0; q.valves.sdv101.why = 'tripped'; q.valves.sdv101.cause = 'PSHH-101'; }), ['vo>vs'], ['OPEN>SHUT', '>by PSHH-101']);
      has(t((q) => { q.valves.xv201a.st = 'held'; q.valves.xv201a.x = 1; }), [], ['OPEN>HELD OPEN']); has(t((q) => { q.valves.xv201a.st = 'held'; q.valves.xv201a.x = 0; }), ['vo>vs'], ['OPEN>HELD SHUT']); has(t((q) => { q.valves.xv201a.st = 'held'; q.valves.xv201a.x = 0.5; }), ['+vs'], []);
      has(t((q) => { q.valves.xv201b.st = 'opening'; q.valves.xv201b.x = 0.5; }), ['vs>vo', '+vs'], ['SHUT>OPENING 50 %']);
      has(t((q) => { q.valves.lcv201.st = 'tripped'; q.valves.lcv201.x = 0; q.valves.lcv201.why = 'LSHH-301'; }), ['vo>vt'], ['100 %>TRIPPED by LSHH-301']);
      has(t((q) => { q.valves.lcv201.st = 'failed'; q.valves.lcv201.x = 0; }), ['vo>vt', '+cross'], ['100 %>FAILED']); has(t((q) => { q.valves.lcv201.st = 'blocked'; q.valves.lcv201.x = 0; }), ['vo>vs'], ['100 %>BLOCKED']); has(t((q) => { q.valves.lcv201.st = 'lowdp'; }), [], ['100 %>100 %, too little pressure']);
      has(t((q) => { q.valves.pcv202.x = 0.004; }), [], ['14 %><1 %']); has(t((q) => { q.valves.pcv202.x = 0; q.valves.pcv202.st = 'shut'; }), ['vo>vs'], ['14 %>0 %']);
      has(t((q) => { q.valves.psv101.st = 'lifting'; }), ['vs>vo'], ['SEATED>LIFTING']); has(t((q) => { q.valves.p201.st = 'running'; }), ['med>solid'], []); has(t((q) => { q.valves.p201.st = 'failed'; q.items.pump.words = ['FAILED']; }), ['+cross'], ['STANDBY>FAILED', 'STANDBY>FAILED'].slice(0, 1));
      has(t((q) => { q.valves.lcv102.st = 'unknown'; q.valves.lcv102.x = null; }), ['vs>vu'], ['0 %>—']);
      // lines: heavy with an arrow, thin without, dashes when not known; the speed warning lies under the line and is told in words
      has(t((q) => { q.lines.sep_flare.st = 'still'; }), ['+still', '-flow'], []); has(t((q) => { q.lines.sep_flare.st = 'unknown'; }), ['still>unk', '-flow'], []); has(t((q) => { q.lines.choke_heater.status = 'warn'; q.runs.choke_heater.status = 'warn'; q.runs.choke_heater.pct = 97; }), ['+pw-warn'], ['>97 %']);
      // marks: at the item, at the instrument of the tag
      has(t((q) => { q.tags['PAH-101'] = 'alarm'; q.items.separator.status = 'alarm'; }), ['bu>bu-alarm', 'rb>rb-alarm'], []); has(t((q) => { q.items.choke.status = 'hyd'; }), ['+s-w'], []);
      assert.strictEqual(flat(draw(app, v)).filter((q) => (q[1] === 'vno' || q[1] === 'vns') && q[2]).length, 9, 'not simulated = grey: five valves of the tree, the bar of the three open ones, the check valve after P-201');
    }
  },
  {
    name: 'PIV2 one spread, one number of shapes: every state and fault of the default spread gives the same list in the same order', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, by = {}; C.CASES.forEach((c) => { const v = R.view(C.play(env, c).getState()), f = flat(draw(app, v)), s = f.map((q) => q[0]).join(''); (by[v.key + '|' + (v.items.heaterChoke.draw === 'in' ? v.items.heaterChoke.name : '')] = by[v.key + '|' + (v.items.heaterChoke.draw === 'in' ? v.items.heaterChoke.name : '')] || {})[s] = 1; assert.ok(f.length <= 1300, c.id + ' ' + f.length); });
      Object.keys(by).forEach((k) => assert.strictEqual(Object.keys(by[k]).length, 1, k)); assert.ok(flat(draw(app, R.view(null))).length <= 1000, 'default spread under 1,000 shapes');
    }
  },
  {
    name: 'PIV3 no data and Modbus data: no number that nobody measured, no limit or set point of the simulator, not linked is said', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const R = app.win.WTS_simRig, none = words(app, draw(app, R.view(null))); assert.ok(none.includes('No data yet')); assert.deepEqual(none.filter((t) => /\d (psig|psi|°F|%|bbl|BPD|MMSCFD|STB)/.test(t)), []);
      const live = (vars) => R.view(null, app.toWin({ live: { at: 1, vars, alarms: [] } })), w = words(app, draw(app, live({ sep_p: { v: 148, q: 'stale', tag: 'A', ts: 1 }, whp: { v: 2403, q: 'good', tag: 'B', ts: 1 }, wht: { v: 1, q: 'bad', tag: 'C', ts: 1 } })));
      assert.ok(w.includes('2403 psig') && w.includes('148 psig') && w.includes('not linked')); assert.deepEqual(w.filter((t) => /\d (psig|psi|°F|%|bbl|BPD|MMSCFD|STB)/.test(t) && !/^(2403|148) psig$/.test(t)), []);
      // the word stands with every place that shows the reading, in amber or red: three places of V-101, one of the well
      const q3 = flat(draw(app, live({ sep_p: { v: 148, q: 'stale', tag: 'A', ts: 1 }, whp: { v: 1, q: 'bad', tag: 'B', ts: 1 }, gas_rate: { v: 1, q: 'init', tag: 'C', ts: 1 } }))), n = (c, t) => q3.filter((q) => q[0] === 't' && q[1] === c && q[5] === t).length; assert.strictEqual([n('r-warn', '148 psig'), n('r-warn', '(stale)'), n('r', '148 psig'), n('r-alarm', 'bad'), n('r', '— waiting'), q3.filter((q) => q[1] === 'rb-old').length, q3.filter((q) => q[1] === 'rb-bad').length].join(), '3,3,0,1,1,3,1');
      assert.ok(!w.some((t) => /^(HH|set|opens|Design)/.test(t)), 'limits are the simulator\'s');
      assert.ok(flat(draw(app, live({}))).some((q) => q[1] === 'unk' && q[2]), 'lines nobody proves are dashed');
    }
  },
  {
    name: 'PIV4 the handle: complete, draws on change only, writes text through the text node, jumps after a pause, report picture of the moment, clean end', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), V = app.win.WTS_simView, sim = C.start(env, {}, {}), log = canvas(app), el = app.document.createElement('div'); app.document.body.appendChild(el); Object.defineProperty(el, 'clientWidth', { get: () => S7[0] }); Object.defineProperty(el, 'clientHeight', { get: () => S7[1] }); sim.advance(5);
      const L = app.win.WTS_live, picks = []; let h = null, err = null, clock = 1000; app.win.performance.now = () => clock; V.mount('pid', el, { host: 'sim', fmt: L.fmtU, fmtParts: L.fmtParts, getState: () => sim.getState(), onPick: (id) => picks.push(id) }).then((x) => { h = x; }, (e) => { err = e; });
      const wait = (n) => new Promise((r) => { const go = () => { app.flush(100); if (h || err || !n--) r(); else setImmediate(go); }; go(); });
      return wait(200).then(() => {
        assert.ok(h, 'mounted: ' + (err && err.message)); assert.deepEqual(Array.from(V.check(h)), []); const svg = el.querySelector('svg'), txt = () => el.querySelectorAll('text'); assert.ok(svg && txt().length > 200); assert.ok(el.querySelector('.wsv').className.indexOf('rp-skip') >= 0);
        const first = Array.from(txt()); clock += 1000; h.frame(sim.getState(), 0.1, null); h.stats.writes = -1; clock += 1000; h.frame(sim.getState(), 0.1, null); assert.strictEqual(h.stats.writes, -1, 'nothing changed, nothing drawn');
        for (let i = 0; i < 20; i++) sim.advance(1); clock += 1000; h.frame(sim.getState(), 0.1, null); assert.ok(h.stats.writes > 0 && h.stats.writes < 120, 'writes ' + h.stats.writes); const now = Array.from(txt()); assert.strictEqual(now.length, first.length); assert.strictEqual(now.findIndex((e, i) => e !== first[i]), -1, 'the same elements');
        h.setPaused(true); sim.tripESD('manual'); for (let i = 0; i < 60; i++) sim.advance(1); clock += 1000; h.stats.writes = -1; h.frame(sim.getState(), 0.1, null); assert.strictEqual(h.stats.writes, -1, 'not on show'); const png = h.snapshot(); assert.ok(/^data:image\/png/.test(png)); const said = log.filter((q) => q instanceof Array).map((q) => q[0]);
        ['SHUT', 'by hand', 'Lines', 'Interlocks', 'Production', 'Surface well test spread', 'Test time', 'diagram, simulator', app.win.WTS_simRig.view(sim.getState()).page.clock].forEach((t) => assert.ok(said.includes(t), 'on the report: ' + t)); h.setPaused(false); h.frame(sim.getState(), 0.1, null); assert.ok(Array.from(txt()).some((e) => e.firstChild.nodeValue === 'by hand'));
        assert.strictEqual(h.focus('surge2'), false, 'not in the spread'); assert.strictEqual(h.focus('surge'), true); assert.strictEqual(h.fit(), true); h.select('surge'); assert.ok(el.querySelector('.q-sel').getAttribute('d')); h.select(null); assert.strictEqual(h.setOption('sheet', true), true); assert.ok(Array.from(txt()).some((e) => e.firstChild.nodeValue === 'Interlocks'), 'the full sheet on screen');
        h.dispose(); assert.strictEqual(el.childNodes.length, 0); assert.strictEqual(h.snapshot(), null); h.frame(sim.getState(), 0.1, null); h.resize(); assert.strictEqual(app.document.getElementById('wsv-css'), null);
      });
    }
  }
];
