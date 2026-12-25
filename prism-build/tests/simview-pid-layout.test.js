// The live P&ID (49-calc-simview-pid.js): where things stand. The default spread in the box of the approved sheet, the report sheet, the 70 cases, all 594 spreads:
// nothing touches, right angles only, no line through a symbol, every line has a route and lines that share a joint meet there.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const C = require('./_simview-cases.js'), CL = require('./_simview-pid-clash.js'), FILE = path.join(__dirname, '..', '49-calc-simview-pid.js'), BODY = fs.readFileSync(FILE, 'utf8').split('// === SELF-TEST ===')[0], WP = 'SIMVIEW';
const parts = (app) => app.win.WTS_simView.def('pid').parts, say = (app) => ({ fmt: app.win.WTS_live.fmtU, parts: app.win.WTS_live.fmtParts });
function screen(app, v, w, h) { const P = parts(app), b = P.openBox(v, w, h), A = P.arrange(v, b), s = P.shapes(v, A, say(app), app.toWin({})); return { layers: s.layers, A, w: b.w, h: b.h, k: b.k, f: b.f, step: b.small ? 2 : b.mid ? 3 : b.few ? 1 : 0 }; }
function sheet(app, v) { return parts(app).sheet(v, say(app), app.toWin({ at: ['28 May 2026', '20:44:58'] })); }
// lines that start or end at the same joint have a point in common there
function joints(T, v, A, note) {
  const at = {}; Object.keys(v.lines).forEach((l) => { const r = A.route[l]; if (!r || r.length < 2) { note('no route: ' + l); return; } if (r.some((p) => !isFinite(p[0]) || !isFinite(p[1]))) note('broken route: ' + l); [[v.lines[l].from, r[0]], [v.lines[l].to, r[r.length - 1]]].forEach(([n, p]) => { if (T.nodes[n].joint) (at[n] = at[n] || []).push([l, p]); }); });
  const on = (p, r) => r.some((b, i) => i && ((Math.abs(p[0] - b[0]) < 0.2 && Math.abs(p[0] - r[i - 1][0]) < 0.2 && p[1] >= Math.min(b[1], r[i - 1][1]) - 0.2 && p[1] <= Math.max(b[1], r[i - 1][1]) + 0.2) || (Math.abs(p[1] - b[1]) < 0.2 && Math.abs(p[1] - r[i - 1][1]) < 0.2 && p[0] >= Math.min(b[0], r[i - 1][0]) - 0.2 && p[0] <= Math.max(b[0], r[i - 1][0]) + 0.2)));
  Object.keys(at).forEach((n) => at[n].forEach(([l, p]) => { if (at[n].length > 1 && !at[n].some(([m]) => m !== l && on(p, A.route[m]))) note('ends in the air at ' + n + ': ' + l); }));
}
// a phone: no text and no sign over the edge of a page, the lower right corner of every page free for the round button of the page (56 x 56 px; the lines may pass there), letters of 11 px
function phone(P, d) {
  const out = [], n = d.A.page && d.A.page.n; if (!n) return ['no pages']; const U = d.w / n, c = 55 / d.k, on = (b, t) => { const i = Math.floor((b.x + b.w / 2) / U); if (b.x < i * U + 1 || b.x + b.w > (i + 1) * U - 1) out.push('EDGE ' + t); if (b.x + b.w > (i + 1) * U - c && b.y + b.h > d.h - c) out.push('CORNER ' + t); };
  CL.texts(P, d).forEach((t) => on(t, '"' + t.s + '"')); d.A.boxes.forEach((b) => on(b, b.id)); if (d.k < 0.995) out.push('small letters ' + d.k); return out;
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
      const n = P.need(v); assert.strictEqual([n.w, n.h].join(), '1404,654'); assert.strictEqual(d.step, 0, 'all texts'); assert.ok(d.k >= 1 && d.k < 1.04, 'scale ' + d.k); assert.deepEqual(CL.check(P, T, d), []); joints(T, v, d.A, (t) => assert.fail(t));
      const order = [x.wh, x.sdv, x.cki, x.cko, x.h0, x.h1, x.v0, x.v1, x.blk, x.hp, x.fs, x.lp]; assert.ok(order.every((q, i) => !i || q > order[i - 1]), 'from the well to the flare: ' + order.map(Math.round)); assert.ok(x.t201 < x.fill && x.fill < x.gt && x.gt1 < x.pump);
      const down = [y.head, y.bub, y.gas, y.vt, y.my, y.vb, y.lcv, y.hdr, y.blk, y.psv, y.lp, y.tt, y.tb, y.xfer]; assert.ok(down.every((q, i) => !i || q > down[i - 1]), down.map(Math.round).join());
      const m = P.arrange(v, app.toWin({ w: 1404, h: 654 })), my = m.y; assert.strictEqual([m.x.wh, m.x.wing, my.head, my.bub, my.gas, my.vt, my.vb, my.hdr, my.lp, my.xfer].join(), '54,84,20,84,135,162,274,389,454,629', 'at the natural size, typed from the design note: circles 76 under the top, vessel 112 high, level valves 74 under it, dump header 41 under them, transfer lane 17 from the bottom');
      const w = CL.texts(P, d).map((t) => t.s); ['WH-101', 'V-101', 'T-201', 'T-301', 'FS-401', 'OPEN', '32/64"', 'Adjustable, in service', 'Positive, shut in', 'HH 180, H 165, L 120 psig', 'B 50 %', 'opens 45 %, shuts 20 %', '14 %', 'FILLING', 'STANDBY', 'average'].forEach((s) => assert.ok(w.includes(s), s)); assert.ok(w.some((s) => /^Critical flow, drop \d+ psi$/.test(s)));
      // a larger box: letters grow up to 1.3 times, then the gaps
      const e = screen(app, v, 2816, 1312); assert.strictEqual(e.k, 1.3); assert.deepEqual(CL.check(P, T, e), []); assert.deepEqual(CL.check(P, T, screen(app, v, 1500, 900)), []);
    }
  },
  {
    name: 'PIL3 the 70 cases on screen and on the report sheet, field units and Metric: nothing touches, nothing outside, no broken number, no field unit in Metric', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), T = app.win.WTS_simRig.TABLE, P = parts(app), bad = [], U = app.win.WTS_units, sts = C.CASES.map((c) => [c.id, app.win.WTS_simRig.view(C.play(env, c).getState())]);
      ['imperial', 'metric'].forEach((sys) => { U.setSystem(sys); sts.forEach(([id, v]) => { const n = P.need(v), a = screen(app, v, Math.max(1408, n.w), Math.max(656, n.h)), s = sheet(app, v); [[1156, 637], [1408, 656], [1246, 457], [1124, 558], [844, 390], [554, 480], [390, 600], [390, 480], [364, 480]].forEach((b) => { const d = screen(app, v, b[0], b[1]); CL.check(P, T, d).concat(b[0] < 400 ? phone(P, d) : []).forEach((t) => bad.push(sys + ' ' + id + ' ' + b.join('x') + ' ' + t)); });
        CL.check(P, T, a).forEach((t) => bad.push(sys + ' ' + id + ' ' + t)); CL.check(P, T, s).forEach((t) => bad.push(sys + ' ' + id + ' sheet ' + t));
        if (Math.abs(s.w / s.h - 1.6) > 1e-6) bad.push(id + ' sheet ratio'); if (2400 / s.w * 11 < 13) bad.push(id + ' letters on the report under 13 px');
        if (sys === 'metric') CL.texts(P, s).concat(CL.texts(P, a)).forEach((t) => { if (/psi|°F|BPD|SCFD|STB|MMBtu|ft\/s|\bbbl\b/.test(t.s)) bad.push(id + ' field unit: ' + t.s); }); }); });
      U.setSystem('imperial'); const k = {}; bad.forEach((t) => { k[t] = 1; }); if (process.env.PID_LIST) console.log(Object.keys(k).join('\n')); assert.deepEqual(Object.keys(k).slice(0, 60).join("\n"), "");
    }
  },
  {
    name: 'PIL5 the boxes of contract 4.5: which step of detail, and how large the letters are; the small step keeps every main reading', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, P = parts(app), v = R.view(C.play(env, C.CASES[0]).getState()), px = (w, h, x) => { const d = screen(app, x || v, w, h); return d.step + ':' + (d.k * d.f >= 0.999 ? 'ok' : (d.k * d.f * 11).toFixed(1)); };
      assert.strictEqual([[1156, 637], [1406, 637], [996, 457], [1246, 457], [1408, 700], [864, 476], [554, 480], [1124, 384]].map((b) => px(b[0], b[1])).join(' '), '1:ok 1:ok 3:ok 3:ok 0:ok 3:ok 2:ok 2:ok');
      const all = R.view(C.play(env, C.CASES.find((c) => c.id === 'R30')).getState()), few = P.need(all, true); assert.strictEqual(px(1408, 656, all), '1:ok', 'all three optional items in: ' + few.w + ' x ' + few.h); assert.strictEqual([[1156, 637], [1246, 457], [996, 457], [864, 476], [554, 480]].map((b) => px(b[0], b[1], all)).join(' '), '3:ok 3:ok 2:ok 2:ok 2:ok', 'the whole spread with all three stays in sight in every box but the phone');
      // a phone: letters of 11 px, two pages of whole items (PIL3 and PIL4 look at their edges)
      const ph = P.openBox(v, 364, 480), J = (x) => Array.from(x, (q) => Array.from(q).join(' ')).join(' | '); assert.ok(ph.k >= 0.999 && ph.k <= 1.3 && ph.ax === 2, 'phone ' + ph.k + ' ' + ph.ax); assert.strictEqual(J(ph.page.top), 'wellhead esd choke heater | separator flare'); assert.strictEqual(J(ph.page.low), 'surge | gauge'); const pa = P.openBox(all, 364, 480); assert.ok(pa.k >= 0.999 && pa.ax === 2, 'every optional item in: ' + pa.k + ' ' + pa.ax); assert.deepEqual(phone(P, screen(app, all, 364, 480)), []);
      const w = CL.texts(P, screen(app, v, 554, 480)).map((t) => t.s); [R.readText(v.reads['wh.p'], app.win.WTS_live.fmtU), 'OPEN', '32/64"', R.readText(v.reads['ck.pout'], app.win.WTS_live.fmtU), R.readText(v.reads['sep.p'], app.win.WTS_live.fmtU), R.readText(v.reads['FE-101'], app.win.WTS_live.fmtU), R.readText(v.reads['FT-101'], app.win.WTS_live.fmtU), R.readText(v.reads['FT-102'], app.win.WTS_live.fmtU), R.readText(v.reads['FT-201'], app.win.WTS_live.fmtU), 'STANDBY', 'A filling', 'T-301'].forEach((t) => assert.ok(w.some((x) => x.replace(/^(water |oil )?(avg )?/, '') === t || x === t), t + ' in ' + w.join(' | ')));
    }
  },
  {
    name: 'PIL6 Modbus data: all 37 variables good, stale, bad or waiting, each one alone and in 80 mixtures, field units and Metric: nothing touches, on screen and on the sheet', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const R = app.win.WTS_simRig, T = R.TABLE, P = parts(app), U = app.win.WTS_units, Q = ['good', 'stale', 'bad', 'init'], bad = {}, V = { whp: 3000, wht: 180, ann_p: 100, bhp: 5200, bht: 240, esd_open: 1, esd_tripped: 0, choke_bean: 32, choke_dn_p: 158, heater_t: 150, heater_bypass: 0, sep_p: 151, sep_t: 149, sep_liq_lvl: 56, sep_int_lvl: 27, sep_oil_lvl: 34, lcv_oil: 100, lcv_water: 0, pcv_sep: 49, gas_rate: 9.9, oil_rate: 1010, water_rate: 260, flare_rate: 9.8, flare_p: 5, surge_p: 24, surge_t: 140, surge_dp: 12, surge_lvl_a: 38, surge_lvl_b: 50, xv201a: 1, xv201b: 0, pump_running: 1, gauge_lvl_a: 35, gauge_lvl_b: 0, xv301a: 1, xv301b: 0, p201_running: 0 }, K = Object.keys(V);
      assert.strictEqual(K.length, 37); assert.deepEqual(K.filter((k) => !T.vars[k]), []); let x = 7, most = 0; const rnd = () => { x = x * 16807 % 2147483647; return x / 2147483647; };
      const look = (what, f, boxes) => { const vars = {}; K.forEach((k) => { vars[k] = { v: V[k], q: f(k), tag: k, ts: 1 }; }); const v = R.view(null, app.toWin({ live: { at: 1, vars, alarms: [] } })), note = (b) => (t) => { t = b + ' ' + t.replace(/ @.*$/, ''); bad[t] = bad[t] || what; };
        boxes.forEach((b) => { if (b === 'sheet') CL.check(P, T, sheet(app, v)).forEach(note(b)); else { const d = screen(app, v, b[0], b[1]); most = Math.max(most, d.layers.reduce((a, l) => a + l.length, 0)); CL.check(P, T, d).concat(b[0] === 364 ? phone(P, d) : []).forEach(note(b.join('x'))); } }); }, all = [[1408, 656], [1156, 637], [1404, 654], [1130, 642], [1000, 450], [554, 480], [364, 480], [560, 352], 'sheet'];
      ['imperial', 'metric'].forEach((sys) => { U.setSystem(sys); Q.forEach((q) => look(sys + ' all ' + q, () => q, all)); K.forEach((k) => Q.slice(1).forEach((q) => look(sys + ' ' + k + ' ' + q, (g) => (g === k ? q : 'good'), [[1408, 656], [1156, 637], [1000, 450], [560, 352]]))); for (let i = 0; i < 40; i++) look(sys + ' mixture ' + i, () => Q[Math.floor(rnd() * 4)], all); });
      U.setSystem('imperial'); const l = Object.keys(bad).map((k) => k + '   ' + bad[k]); if (process.env.PID_LIST) console.log(l.join('\n')); assert.strictEqual(l.slice(0, 60).join('\n'), ''); assert.ok(most <= 1000, 'shapes ' + most);
    }
  },
  {
    name: 'PIL4 all 594 spreads at the four steps of detail, on a phone and as the full sheet: every line has a route at right angles, joints meet, nothing touches, what is out shows its tag and receiver and no number', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const env = C.open(app), R = app.win.WTS_simRig, T = R.TABLE, P = parts(app), bad = {}, list = C.spreads(env); assert.strictEqual(list.length, 594);
      list.forEach((q) => { const s = C.start(env, { wts_sepByDest: q.dest }, q.rig); s.advance(1); const v = R.view(s.getState()), n = P.need(v), d = screen(app, v, Math.max(1408, n.w), Math.max(656, n.h)), note = (t) => { t = t.replace(/ @.*$/, ''); bad[t] = bad[t] || v.key; };
        joints(T, v, d.A, note); CL.check(P, T, d).forEach(note); const f = P.need(v, true); [[f.w, f.h, 1], [P.midNeed(v).w, P.midNeed(v).h, 3], [P.tiny(v).w, P.tiny(v).h, 2]].forEach((b) => { const e = screen(app, v, b[0], b[1]); if (e.step !== b[2]) note('step ' + e.step + ' for ' + b[2]); CL.check(P, T, e).forEach((t) => note('step ' + b[2] + ': ' + t)); }); const ph = screen(app, v, 364, 480); CL.check(P, T, ph).concat(phone(P, ph)).forEach((t) => note('phone: ' + t)); CL.check(P, T, sheet(app, v)).forEach((t) => note('sheet: ' + t)); const w = CL.texts(P, d).map((t) => t.s);
        ['heater', 'separator', 'surge', 'gauge', 'pump', 'flare'].forEach((id) => { const it = v.items[id]; if (it.draw === 'out' && (!w.includes(it.tag + ' taken out') || (it.to && !w.includes(it.to === 'gravity' ? 'drains by gravity' : 'flow goes to ' + it.to)))) note('no word of the item that is out: ' + id); });
        ['desander', 'surge2', 'heaterChoke'].forEach((id) => { if (v.items[id].draw === 'absent' && w.some((t) => t.indexOf(v.items[id].tag) === 0)) note('trace of an absent item: ' + id); }); });
      if (process.env.PID_LIST) console.log(Object.keys(bad).map((k) => k + '   ' + bad[k]).join('\n'));
      assert.strictEqual(Object.keys(bad).map((k) => k + "   " + bad[k]).slice(0, 60).join("\n"), "");
    }
  }
];
