// The live P&ID (49-calc-simview-pid.js): where things stand. The default spread in the box of the approved sheet, the report sheet, the 70 cases, all 594 spreads:
// nothing touches, right angles only, no line through a symbol, every line has a route and lines that share a joint meet there.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const C = require('./_simview-cases.js'), CL = require('./_simview-pid-clash.js'), FILE = path.join(__dirname, '..', '49-calc-simview-pid.js'), BODY = fs.readFileSync(FILE, 'utf8').split('// === SELF-TEST ===')[0], WP = 'SIMVIEW';
const parts = (app) => app.win.WTS_simView.def('pid').parts, say = (app) => ({ fmt: app.win.WTS_live.fmtU, parts: app.win.WTS_live.fmtParts });
function screen(app, v, w, h) { const P = parts(app), n = P.need(v), k = Math.min(1.3, Math.min(w / n.w, h / n.h)), A = P.arrange(v, app.toWin({ w: w / k, h: h / k })), s = P.shapes(v, A, say(app), app.toWin({})); return { layers: s.layers, A, w: w / k, h: h / k, k }; }
function sheet(app, v) { return parts(app).sheet(v, say(app)); }
// lines that start or end at the same joint have a point in common there
function joints(T, v, A, note) {
  const at = {}; Object.keys(v.lines).forEach((l) => { const r = A.route[l]; if (!r || r.length < 2) { note('no route: ' + l); return; } if (r.some((p) => !isFinite(p[0]) || !isFinite(p[1]))) note('broken route: ' + l); [[v.lines[l].from, r[0]], [v.lines[l].to, r[r.length - 1]]].forEach(([n, p]) => { if (T.nodes[n].joint) (at[n] = at[n] || []).push([l, p]); }); });
  const on = (p, r) => r.some((b, i) => i && ((Math.abs(p[0] - b[0]) < 0.2 && Math.abs(p[0] - r[i - 1][0]) < 0.2 && p[1] >= Math.min(b[1], r[i - 1][1]) - 0.2 && p[1] <= Math.max(b[1], r[i - 1][1]) + 0.2) || (Math.abs(p[1] - b[1]) < 0.2 && Math.abs(p[1] - r[i - 1][1]) < 0.2 && p[0] >= Math.min(b[0], r[i - 1][0]) - 0.2 && p[0] <= Math.max(b[0], r[i - 1][0]) + 0.2)));
  Object.keys(at).forEach((n) => at[n].forEach(([l, p]) => { if (at[n].length > 1 && !at[n].some(([m]) => m !== l && on(p, A.route[m]))) note('ends in the air at ' + n + ': ' + l); }));
}
const same = (app, st) => app.win.WTS_simRig.view(st);
module.exports = [
  {
    name: 'PIL1 loading alone: no page, timer, storage, page listener, address or product name; it waits in the queue of the door; letter widths by hand', wp: WP, opts: false,
    run(app, assert) {
      assert.ok(!/localStorage|sessionStorage|setInterval|setTimeout|requestAnimationFrame|window\.addEventListener|document\.addEventListener|https?:\/\/(?!www\.w3\.org)|innerHTML|textContent|data-act|normalize\(|fakeSnapshot|sampleState/.test(BODY)); assert.ok(/WTS_calcRegistry/.test(BODY));
      const c = vm.createContext({ console: { log() {}, warn() {}, error() {} } }); vm.runInContext(BODY, c); const q = c.WTS_simView._q; assert.strictEqual(q.length, 1); assert.strictEqual([q[0].id, q[0].kind, q[0].ready].join(), 'pid,2d,false');
      const tw = q[0].parts.tw; assert.ok(Math.abs(tw('PSHH', 11) - 30.558) < 1e-9, 'P 667 S 667 H 722 H 722'); assert.ok(Math.abs(tw('20 °F', 10, true) - (556 + 556 + 278 + 400 + 611) / 100) < 1e-9, 'bold'); assert.ok(tw('PSHH', 11) < 34.2, 'fits the circle');
      assert.ok(Object.keys(q[0].parts.TYPE).every((k) => q[0].parts.TYPE[k][0] >= 11), 'no letter under 11 units');
    }
  },
  {
    name: 'PIL2 the default spread in 1408 x 656: scale 1, nothing touches, the order of the approved sheet, the main places pinned', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), T = app.win.WTS_simRig.TABLE, v = same(app, C.play(env, C.CASES[0]).getState()), d = screen(app, v, 1408, 656), x = d.A.x, y = d.A.y, P = parts(app);
      const n = P.need(v); assert.strictEqual([n.w, n.h].join(), '1362,656'); assert.strictEqual(d.k, 1); assert.deepEqual(CL.check(P, T, d), []); joints(T, v, d.A, (t) => assert.fail(t));
      const order = [x.wh, x.sdv, x.cki, x.cko, x.h0, x.h1, x.v0, x.v1, x.blk, x.hp, x.fs, x.lp]; assert.ok(order.every((q, i) => !i || q > order[i - 1]), 'from the well to the flare: ' + order.map(Math.round)); assert.ok(x.t201 < x.fill && x.fill < x.gt && x.gt1 < x.pump);
      const down = [y.head, y.bub, y.gas, y.vt, y.my, y.vb, y.lcv, y.hdr, y.blk, y.psv, y.lp, y.tt, y.tb, y.xfer]; assert.ok(down.every((q, i) => !i || q > down[i - 1]), down.map(Math.round).join());
      assert.strictEqual([x.wh, x.wing, y.head, y.bub, y.gas, y.vt, y.vb, y.hdr, y.lp, y.xfer].join(), '54,84,20,84,135,162,274,378,443,632', 'typed from the design note: circles 76 under the top, vessel 112 high, 16 from the bottom');
      const w = CL.texts(P, d).map((t) => t.s); ['WH-101', 'V-101', 'T-201', 'T-301', 'FS-401', 'OPEN', '32/64"', 'Adjustable, in service', 'Positive, shut in', 'HH 180, H 165, L 120 psig', 'opens 45 %, shuts 20 %', '14 %', 'FILLING', 'STANDBY', 'average'].forEach((s) => assert.ok(w.includes(s), s)); assert.ok(w.some((s) => /^Critical flow, drop \d+ psi$/.test(s)));
      // a larger box: letters grow up to 1.3 times, then the gaps
      const e = screen(app, v, 2816, 1312); assert.strictEqual(e.k, 1.3); assert.deepEqual(CL.check(P, T, e), []); assert.deepEqual(CL.check(P, T, screen(app, v, 1500, 900)), []);
    }
  },
  {
    name: 'PIL3 the 70 cases on screen and on the report sheet, field units and Metric: nothing touches, nothing outside, no broken number, no field unit in Metric', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), T = app.win.WTS_simRig.TABLE, P = parts(app), bad = [], U = app.win.WTS_units, sts = C.CASES.map((c) => [c.id, app.win.WTS_simRig.view(C.play(env, c).getState())]);
      ['imperial', 'metric'].forEach((sys) => { U.setSystem(sys); sts.forEach(([id, v]) => { const n = P.need(v), a = screen(app, v, Math.max(1408, n.w), Math.max(656, n.h)), s = sheet(app, v);
        CL.check(P, T, a).forEach((t) => bad.push(sys + ' ' + id + ' ' + t)); CL.check(P, T, s).forEach((t) => bad.push(sys + ' ' + id + ' sheet ' + t));
        if (Math.abs(s.w / s.h - 1.6) > 1e-6) bad.push(id + ' sheet ratio'); if (2400 / s.w * 11 < 13) bad.push(id + ' letters on the report under 13 px');
        if (sys === 'metric') CL.texts(P, s).concat(CL.texts(P, a)).forEach((t) => { if (/psi|°F|BPD|SCFD|STB|MMBtu|ft\/s|\bbbl\b/.test(t.s)) bad.push(id + ' field unit: ' + t.s); }); }); });
      U.setSystem('imperial'); const k = {}; bad.forEach((t) => { k[t] = 1; }); if (process.env.PID_LIST) console.log(Object.keys(k).join('\n')); assert.deepEqual(Object.keys(k).slice(0, 60).join("\n"), "");
    }
  },
  {
    name: 'PIL4 all 594 spreads: every line has a route at right angles, joints meet, nothing touches, what is out shows its tag and receiver and no number', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, T = R.TABLE, P = parts(app), bad = {}, list = C.spreads(env); assert.strictEqual(list.length, 594);
      list.forEach((q) => { const s = C.start(env, { wts_sepByDest: q.dest }, q.rig); s.advance(1); const v = R.view(s.getState()), n = P.need(v), d = screen(app, v, Math.max(1408, n.w), Math.max(656, n.h)), note = (t) => { t = t.replace(/ @.*$/, ''); bad[t] = bad[t] || v.key; };
        joints(T, v, d.A, note); CL.check(P, T, d).forEach(note); const w = CL.texts(P, d).map((t) => t.s);
        ['heater', 'separator', 'surge', 'gauge', 'pump', 'flare'].forEach((id) => { const it = v.items[id]; if (it.draw === 'out' && (!w.includes(it.tag + ' taken out') || (it.to && !w.includes(it.to === 'gravity' ? 'drains by gravity' : 'flow goes to ' + it.to)))) note('no word of the item that is out: ' + id); });
        ['desander', 'surge2', 'heaterChoke'].forEach((id) => { if (v.items[id].draw === 'absent' && w.some((t) => t.indexOf(v.items[id].tag) === 0)) note('trace of an absent item: ' + id); }); });
      if (process.env.PID_LIST) console.log(Object.keys(bad).map((k) => k + '   ' + bad[k]).join('\n'));
      assert.strictEqual(Object.keys(bad).map((k) => k + "   " + bad[k]).slice(0, 60).join("\n"), "");
    }
  }
];
