// Pressure ratings (49-calc-simview-ratings.js): what it says of the plant against figures worked out by hand from the state of the engine, never against its own output.
//   R01: the page's default flow, WHP 3,000 psig, no shut-in pressure entered → the simulator takes 1.2 × 3,000 = 3,600 psig. V-101 design 1,440 = PSV-101, T-201 design 50 = PSV-201.
'use strict';
const B = require('./_simview-cad-box'), C = require('./_simview-cases'), WP = 'SIMVIEW', SRC = { fromSources: true, console: 'capture' };
const eq = (a, x, y, m) => a.strictEqual(JSON.stringify(x), JSON.stringify(y), m), lib = (app) => app.win.WTS_simView.def('ratings').lib;
const near = (a, x, y, t, m) => a.ok(typeof x === 'number' && Math.abs(x - y) <= t, (m || '') + ' ' + x + ' instead of ' + y);
function state(app, id) { return C.play(C.open(app), C.CASES.find((c) => c.id === id)).getState(); }
function look(app, st, rec, live) { const L = lib(app), v = app.win.WTS_simRig.view(live ? null : st, live ? app.toWin({ live }) : undefined); return { v, A: L.study(v, live ? null : st, L.clean(app.toWin(rec || null))) }; }
const G = (app, vars) => { const o = {}; for (const k in vars) o[k] = { v: vars[k], q: 'good', tag: k.toUpperCase(), ts: 1 }; return { vars: o, alarms: [], at: 1 }; };
const store = (app, r) => app.storage.setItem('wts_simviews', JSON.stringify({ v: 1, ratings: r })), kept = (app) => { const t = app.storage.getItem('wts_simviews'); return t ? JSON.parse(t).ratings : null; };
const js1 = (x) => JSON.parse(JSON.stringify(x));
const NUM = (p) => [p.id, p.rating, p.src, p.worst === null ? null : Math.round(p.worst * 10) / 10];
module.exports = [
  {
    name: 'RAT1 the default spread: ratings with their source, the worst case and its cause, the shares by hand, one part above its rating', wp: WP, opts: SRC,
    run(app, assert) {
      const L = lib(app), st = state(app, 'R01'), { v, A } = look(app, st);
      eq(assert, Array.from(A.list).map(NUM), [['tree', 10000, 'example', 3600], ['line', 1440, 'example', 3600], ['sep', 1440, 'example', 1440], ['flare', 285, 'example', null], ['t201', 50, 'example', 50], ['gauge', null, '', null]]);
      eq(assert, [A.sithp.v, A.sithp.from], [3600, 'estimate']); eq(assert, Array.from(A.list).map((p) => p.why), ['Well shut in (estimate)', 'H-101 blocked, no relief there', 'Outlets shut, PSV-101 opens', 'Open end, not worked out', 'Gas from V-101, PSV-201 opens', 'Open to the air, not built for pressure']);
      near(assert, L.share(A.of.tree, 'worst'), 36, 1e-6); near(assert, L.share(A.of.line, 'worst'), 250, 1e-6); near(assert, L.share(A.of.tree, 'now'), 30, 0.05, '3,001 of 10,000'); near(assert, L.share(A.of.sep, 'now'), 149.3 / 14.40, 0.2); near(assert, L.share(A.of.t201, 'now'), 2 * v.reads['t201.p'].v, 1e-6);
      // shut in at SDV-101: the tree side builds up, behind it nothing rises above now
      eq(assert, ['line', 'sep', 't201'].map((k) => A.of[k].shut === A.of[k].now), [true, true, true]); assert.strictEqual(A.of.tree.shut, 3600);
      eq(assert, Array.from(A.list).filter((p) => p.bad.length).map((p) => [p.id, p.bad[0].k, p.bad[0].v, p.bad[0].than]), [['line', 'worst', 3600, 1440]]);
      eq(assert, Array.from(L.ends(v, A)).map((e) => [e.id, e.a.rating, e.b.rating]), [['choke', 10000, 1440], ['gas', 1440, 285], ['t201', 1440, 50], ['t301', 50, null]]);
      eq(assert, ['sep', 't201'].map((k) => [A.of[k].relief.tag, A.of[k].relief.set, A.of[k].relief.from].concat(Array.from(A.of[k].warns), Array.from(A.of[k].trips))), [['PSV-101', 1440, 'sim', 'PAH-101', 'PSHH-101'], ['PSV-201', 50, 'sim', 'PAH-201', 'PSHH-201']]); assert.strictEqual(A.of.line.relief, null, 'nothing relieves the line before V-101');
    }
  },
  {
    name: 'RAT2 other spreads: two chokes, V-101 out to the tank, the flare and the line, FS-401 out, tanks out; what feeds a tank counts, and the 5,000 psi desander', wp: WP, opts: SRC,
    run(app, assert) {
      const ids = (A) => Array.from(A.list).map((p) => p.id).join(' '); let q = look(app, state(app, 'R30')).A;
      assert.strictEqual(ids(q), 'tree mid line sep flare t201 t202 gauge'); eq(assert, [q.of.mid.worst, q.of.mid.rating, q.of.mid.at, q.of.line.at], [3600, 1440, 'ck.pout', 'ck2.pout'], 'the higher of the two readings of the line'); near(assert, q.of.mid.now, 854.4, 3); assert.ok(/no relief/.test(q.of.mid.why)); eq(assert, Array.from(q.of.mid.warns), ['PAH-102']);
      q = look(app, state(app, 'R28')).A; assert.strictEqual(q.of.mid.at, 'ck.pout', 'heater and CK-102 bypassed: the outlet of CK-101');
      q = look(app, state(app, 'R05')).A; assert.strictEqual(ids(q), 'tree bypass lp t201 gauge'); eq(assert, [q.of.t201.worst, q.of.t201.why, q.of.bypass.why], [3600, 'PSV-201 too small for it', 'Tank inlet shut, no relief there'], 'the simulator itself says that PSV-201 does not pass 10 MMscf/d'); near(assert, q.of.tree.worst, 3600, 1e-6);
      q = look(app, state(app, 'R06')).A; eq(assert, [q.of.t201.worst === q.of.t201.now, q.of.t201.why], [true, 'Nothing feeds it'], 'V-101 out, not to the tanks');
      q = look(app, state(app, 'R07')).A; eq(assert, [q.of.bypass.name, q.of.bypass.why], ['Choke to the line', 'XV-501 shut, no relief there']); near(assert, q.of.bypass.now, 308.1, 2);
      q = look(app, state(app, 'R20')).A; eq(assert, NUM(q.of.export), ['export', 285, 'example', 1440]); assert.strictEqual(q.of.export.now, null, 'no gauge on the export line'); eq(assert, [q.of.lp.name, q.of.lp.worst], ['LP vent line', null], 'the vent is open: the export line shut in does not reach it'); near(assert, lib(app).share(q.of.export, 'worst'), 505.26, 0.01);
      const r = look(app, state(app, 'R18')); eq(assert, Array.from(lib(app).ends(r.v, r.A)).map((e) => e.id), ['choke', 'gas'], 'no tank, no end there'); const s = look(app, state(app, 'R11')); eq(assert, Array.from(lib(app).ends(s.v, s.A)).map((e) => [e.id, e.a.id]), [['choke', 'tree'], ['gas', 'sep'], ['t301', 'sep']]);
      const st = JSON.parse(JSON.stringify(state(app, 'R21'))); st.desander.rating_psi = 5000; q = look(app, app.toWin(st), { z: { tree: { p: 15000, ok: true } } }).A; eq(assert, [q.of.tree.rating, q.of.tree.bad[0].k, q.of.tree.bad[0].than], [5000, 'ds', 15000], 'the weakest item counts');
    }
  },
  {
    name: 'RAT3 the figures of the user: worst case below and above the relief setting, a relief valve and a trip above the rating, a test below the rating, the reading above the entry', wp: WP, opts: SRC,
    run(app, assert) {
      const st = state(app, 'R01'), bad = (p) => Array.from(p.bad).map((b) => b.k).join(' '); let q = look(app, st, { sithp: 3300, z: { line: { p: 5000, ok: true }, sep: { p: 1200, psv: 1100, test: 1800, ok: true } } }).A;
      eq(assert, [q.of.tree.worst, q.of.line.worst, bad(q.of.line), q.of.sep.worst, bad(q.of.sep), q.of.sep.src, q.sithp.from], [3300, 3300, '', 1100, '', 'yours', 'yours']); assert.strictEqual(q.of.line.src, 'yours');
      q = look(app, st, { z: { sep: { p: 1000, test: 900 } } }).A; eq(assert, [bad(q.of.sep), q.of.sep.src, q.of.sep.bad[0].tag, q.of.sep.bad[0].v], ['relief worst test', 'entered', 'PSV-101', 1440]);
      q = look(app, st, { z: { sep: { p: 170, psv: 160 } } }).A; assert.ok(/trip/.test(bad(q.of.sep)), 'PSHH-101 at 180 above 170'); assert.ok(!/relief/.test(bad(q.of.sep)));
      q = look(app, st, { sithp: 2000, z: {} }).A; eq(assert, [q.sithp.from, Math.round(q.of.tree.worst)], ['reading', Math.round(q.of.tree.now)], 'the well shows more than was entered');
      const S3 = state(app, 'S03'); near(assert, look(app, S3, { sithp: 9000 }).A.of.tree.worst, 9000, 0); const low = JSON.parse(JSON.stringify(st)); low.desander.sithp_psi = 1200; ['wellhead', 'esd', 'choke'].forEach((k) => { if (low.nodes[k].P > 1000) low.nodes[k].P = 1000; if (low.nodes[k].Pin > 1000) low.nodes[k].Pin = 1000; });
      q = look(app, app.toWin(low)).A; eq(assert, [q.of.sep.worst, q.of.sep.why], [1200, 'Outlets shut, below PSV-101'], 'a weak well never opens the relief valve'); q = look(app, st, { z: { flare: { max: 96 } } }).A; eq(assert, [q.of.flare.worst, q.of.flare.why, q.of.flare.rating, q.of.flare.src], [96, 'Full relief, your figure', 285, 'example']);
    }
  },
  {
    name: 'RAT4 Modbus data: no setting and no shut-in pressure is made up; with the entries of the user it works out the same way', wp: WP, opts: SRC,
    run(app, assert) {
      const live = G(app, { whp: 2990, sep_p: 151, surge_p: 24 }); let q = look(app, null, null, live).A; eq(assert, [q.sithp.from, q.of.tree.now, q.of.sep.now, q.of.t201.now], ['none', 2990, 151, 24]); eq(assert, Array.from(q.list).map((p) => p.worst), [null, null, null, null, null, null]); eq(assert, [q.of.sep.relief.set, q.of.sep.why, q.of.line.why], [null, 'Setting of PSV-101 not known', 'Shut-in pressure not known']); assert.strictEqual(q.list.some((p) => p.bad.length), false);
      const o = app.toWin({ units: { conv: null } }); o.fmt = (v) => v + ' psig'; o.units = null; const t = lib(app).findings(o, q)[0]; assert.ok(/Enter the shut-in wellhead pressure and the settings of PSV-101 and PSV-201/.test(t.text) && !t.red, t.text);
      q = look(app, null, { sithp: 4000, z: { sep: { psv: 1400 }, t201: { psv: 45 } } }, live).A; eq(assert, Array.from(q.list).map((p) => p.worst), [4000, 4000, 1400, null, 45, null]);
      const none = look(app, null, null, { vars: {}, alarms: [] }).A; assert.ok(none.list.every((p) => p.now === null && p.worst === null)); const v = app.win.WTS_simRig.view(null), n = lib(app).study(v, null, lib(app).clean(null)); assert.ok(n.list.length === 6 && n.list.every((p) => p.now === null && p.worst === null), 'no data yet');
      const b = look(app, null, null, { vars: app.toWin({ whp: { v: 9999, q: 'bad' } }), alarms: [] }).A; assert.strictEqual(b.of.tree.now, null, 'a bad reading is none');
    }
  },
  {
    name: 'RAT5 what stood in the storage and what is typed: hostile records, units, limits, both number formats', wp: WP, opts: SRC,
    run(app, assert) {
      const L = lib(app), c = (r) => L.clean(app.toWin(r)); eq(assert, [c(null), c({ sithp: '3000', z: 7 }), c({ sithp: 1e9, z: { sep: null, gauge: { p: 1 }, constructor: { p: 5 } } })], [{ sithp: null, z: {} }, { sithp: null, z: {} }, { sithp: null, z: {} }]);
      const z = c({ z: { tree: { p: 5000, psv: 9, max: 9, ok: 1, test: -4, note: 'x'.repeat(500) }, lp: { max: 12 }, t201: { ok: true } } }).z; eq(assert, [z.tree.p, z.tree.psv, z.tree.max, z.tree.ok, z.tree.test, z.tree.note.length, z.lp.max, z.t201 === undefined], [5000, null, null, false, null, 120, 12, true]);
      const w = app.win, o = app.toWin({}); o.fmt = w.WTS_live.fmtU; o.fmtParts = w.WTS_live.fmtParts; o.units = { conv: w.WTS_live.unitsConv }; const rd = (t) => L.readEntry(o, t, 'Rating');
      eq(assert, [rd('').v, rd(' 5000 ').v, rd('1,440').v], [null, 5000, 1440]); near(assert, rd('100 bar').v, 1450.38, 0.02); near(assert, rd('10000 kPa').v, 1450.38, 0.02);
      ['abc', '-5', '0', '1e9', '40000', '12 14', '100 ft', '<b>5</b>', '9'.repeat(60)].forEach((t) => { const r = rd(t); assert.ok(typeof r.error === 'string' && /^Rating: /.test(r.error) && r.v === undefined, t + ' → ' + JSON.stringify(r)); });
      w.WTS_units.setSystem('metric'); near(assert, rd('9928').v, 1439.94, 0.05, 'a bare number is in the unit of the page'); w.WTS_a11y.decimalComma(true); near(assert, rd('344,7').v, 49.99, 0.02);
    }
  },
  {
    name: 'RAT6 the box: entries kept for the well and shown, a figure nobody touched stays an example, a wrong one is refused with a sentence, back to the examples; a note is only text', wp: WP, opts: SRC,
    async run(app, assert) {
      const s = await B.start(app, 'R01', { units: { conv: app.win.WTS_live.unitsConv }, fmt: app.win.WTS_live.fmtU, fmtParts: app.win.WTS_live.fmtParts }, { pic: 'ratings' }); s.run(20); assert.ok(/All ratings are examples or not confirmed/.test(s.text()), s.text()); assert.ok(/Choke to V-101 can see 3600 psig, above its rating of 1440 psig \(example rating\)/.test(s.text()));
      const open = () => { s.send(s.part('edit'), 'click'); return s.el.querySelector('.svk-box'); }, F = (n) => Array.from(s.el.querySelectorAll('.svk-box input')).find((e) => e.getAttribute('aria-label') === n), go = (n) => s.send(Array.from(s.el.querySelectorAll('.svk-box button')).find((b) => b.textContent === n), 'click'), said = () => s.el.querySelector('.svk-box [role=alert]').textContent;
      assert.ok(open()); go('Save'); assert.strictEqual(s.el.querySelector('.svk-box'), null); eq(assert, kept(app), { sithp: null, z: {} }, 'nothing touched: nothing but examples');
      open(); F('V-101 and its lines, rating').value = 'lots'; go('Save'); assert.ok(/^V-101 and its lines, rating: /.test(said()), said()); F('V-101 and its lines, rating').value = ''; const ok = F('V-101 and its lines: this is the rating of my equipment'); ok.checked = true; go('Save'); assert.ok(/enter the rating before you confirm it/.test(said()), said());
      F('V-101 and its lines, rating').value = '1200'; F('V-101 and its lines, test pressure').value = '1000'; F('V-101 and its lines, where the figures come from').value = '<img src=x onerror=alert(1)>'; F('Highest shut-in wellhead pressure').value = '4,650'; F('Choke to V-101, rating').value = '5000'; F('Tree to choke: this is the rating of my equipment').checked = true; go('Save'); assert.strictEqual(s.el.querySelector('.svk-box'), null);
      const k = kept(app); eq(assert, [k.sithp, k.z.sep.p, k.z.sep.test, k.z.sep.ok, k.z.line.p, k.z.line.ok, k.z.tree.p, k.z.tree.ok, k.z.t201], [4650, 1200, 1000, true, 5000, false, 10000, true, undefined]); await s.more(6); const t = s.text(); assert.ok(/PSV-101 is set to 1440 psig, above the rating of V-101 and its lines, 1200 psig/.test(t), t); assert.ok(/3 of 5 ratings are examples or not confirmed/.test(t)); assert.ok(/confirmed/.test(t) && /entered/.test(t));
      open(); assert.strictEqual(F('V-101 and its lines, where the figures come from').value, '<img src=x onerror=alert(1)>'); assert.strictEqual(s.el.querySelectorAll('img').length, 0); go('Back to the examples'); assert.strictEqual(kept(app), null); await s.more(4); assert.ok(/All ratings are examples/.test(s.text())); s.send(s.part('how'), 'click'); const b = s.el.querySelector('.svk-box'); assert.ok(/Alarms and trips can fail and are not counted on/.test(b.textContent) && /1\.2 times the flowing pressure/.test(b.textContent)); s.h.dispose();
    }
  },
  {
    name: 'RAT7 the picture: the gas line changes its colour at PCV-101, signs and flags follow the switches, red only above the rating, a pressed flag lights its part; no tick in any switch', wp: WP, opts: SRC,
    async run(app, assert) {
      const s = await B.start(app, 'R01', {}, { pic: 'ratings' }); await s.more(20); const L = lib(app), P = () => Array.from(s.h.peek().parts).filter((q) => !q.out), gas = P().filter((q) => q.role === 'pipe' && q.line === 'sep_flare' && q.name === 'piece'); eq(assert, gas.map((q) => q.zone), ['sep', 'gas'], 'two pieces'); const psv = P().filter((q) => q.role === 'pipe' && q.line === 'psv_sep' && q.name === 'piece').map((q) => q.zone); assert.ok(psv.length >= 2 && psv[0] === 'sep' && psv.slice(1).every((z) => z === 'vent'), 'before PSV-101 the pressure of V-101, after it the flare: ' + psv); assert.ok(!P().some((q) => q.role === 'pipe' && q.line === 'sep_flare' && q.name !== 'piece' && q.name !== 'tee'), 'the one of the model is gone');
      const cut = L.cutPipe(app.toWin([[8.1, 3.02, 0], [8.1, 3.6, 0], [18.6, 3.6, 0]]), app.toWin([10.9, 3.6, 0])); eq(assert, [cut[0].length, cut[1].length, Math.round(cut[0][2][0] * 1000)], [3, 2, 10900]); const flags = () => Array.from(s.h.peek().flags).map((f) => f.id).join(' '), marks = () => Array.from(s.h.peek().marks).filter((m) => /^guard/.test(m.id)).map((m) => m.say).join(' | ');
      assert.strictEqual(flags(), 'end:choke end:gas end:t201 end:t301'); assert.ok(/PSHH-101 180.*shuts the well.*PSV-101 opens at 1440/.test(marks()), marks()); s.h.setOption('ratingsSigns', 'alarms'); await s.more(6); assert.strictEqual(flags(), ''); assert.ok(!/PSV/.test(marks()) && /PAH-101/.test(marks())); s.h.setOption('ratingsSigns', 'none'); await s.more(6); assert.strictEqual(marks(), ''); s.h.setOption('ratingsSigns', 'ends alarms relief'); await s.more(6);
      const f = Array.from(s.h.peek().flags).find((q) => q.id === 'end:t201'); s.send(s.part('flag:end:t201'), 'click'); await s.more(3); assert.ok(f && Array.from(s.el.querySelectorAll('.svk-foot rect')).some((e) => e.getAttribute('fill') === '#dfeaf4'), 'its row is lit'); assert.strictEqual(s.log.say, undefined); assert.strictEqual(s.say.filter((q) => q[0] === 'do').length, 0, 'nothing of the simulator is worked');
      for (const a of ['rating', 'share', 'test']) for (const b of ['now', 'shut', 'worst']) { s.h.setOption('ratingsShow', a); s.h.setOption('ratingsAt', b); await s.more(3); assert.ok(!/[✓✔✅]/.test(s.el.textContent), 'no tick'); assert.ok(/no proof that the spread is fit/.test(s.text())); if (a === 'share' && b === 'worst') assert.ok(/250/.test(s.text())); }
      s.h.setOption('ratingsShow', 'rating'); s.h.setOption('ratingsAt', 'now'); await s.more(3); const col = s.h.base.api.parts().length; assert.ok(col > 100); store(app, { z: { line: { p: 5000, ok: true }, sep: { p: 1440, ok: true } } }); s.h.dispose();
      const n = await B.start(app, 'R01', {}, { pic: 'ratings' }); await n.more(12); eq(assert, Array.from(n.h.peek().flags).map((q) => q.id), ['end:choke', 'end:vessel', 'end:gas', 'end:t201', 'end:t301'], 'the line before V-101 is stronger now: its end is shown'); assert.ok(!/can see/.test(n.text()), 'nothing above its rating'); n.h.dispose();
    }
  },
  {
    name: 'RAT8 what the CAD model got for this view: a sign may stand above its point, the leader of a flag keeps off a sign that asks for it, the filler of the bath is no pressure part; without them all is as it was', wp: WP, opts: SRC,
    async run(app, assert) {
      const L = app.win.WTS_simView.def('cad').lib, room = app.toWin({ x0: 0, y0: 0, x1: 400, y1: 300 }), one = (more) => { const q = app.toWin([Object.assign({ px: 200, py: 150, w: 40, h: 16, on: true }, more)]); L.spots(q, room, app.toWin({})); return [q[0].x, q[0].y, q[0].lead]; }; eq(assert, [one({}), one({ up: 10 })], [[180, 142, null], [180, 132, null]]);
      const s = await B.start(app, 'R01', {}, { pic: 'ratings' }); await s.more(20); const p = s.h.peek(), F = Array.from(p.flags).filter((f) => f.ok && f.l), M = Array.from(p.marks).filter((m) => m.ok); assert.ok(F.length === 4 && M.length > 8, F.length + ' flags, ' + M.length + ' signs'); F.forEach((f) => M.forEach((m) => assert.ok(f.l.x1 <= m.x || f.l.x0 >= m.x + m.w || f.l.y1 <= m.y || f.l.y0 >= m.y + m.h, f.id + ' runs through ' + m.id)));
      const bare = Array.from(p.parts).filter((q) => q.filler); assert.ok(bare.length === 2 && bare.every((q) => q.eq === 'heater' && lib(app).zoneOf(q, null) === 'air')); s.h.dispose();
    }
  },
  {
    name: 'RAT9 the flag of PCV-101 never points at the tank in front of it; an old reading says so; with the panel shut the flags say "example"; the box goes with its well and does not mix units', wp: WP, opts: SRC,
    async run(app, assert) {
      const s = await B.start(app, 'R01', { units: { conv: app.win.WTS_live.unitsConv }, fmt: app.win.WTS_live.fmtU, fmtParts: app.win.WTS_live.fmtParts }, { pic: 'ratings' }); await s.more(20); const F = (h) => Array.from(h.peek().flags), gas = F(s.h).find((f) => f.id === 'end:gas'), pcv = app.win.WTS_simView.def('cad').lib.lay(s.h.api ? s.h.api.view() : s.h.base.api.view()).at.pcv101[3], api = s.h.api || s.h.base.api;
      assert.ok(!api.sees(pcv), 'PCV-101 stands behind T-201 in the start view'); assert.ok(api.sees(gas.at) && gas.at[0] > pcv[0] && Math.abs(gas.at[1] - pcv[1]) < 3, JSON.stringify(gas.at)); assert.ok(!/example/.test(JSON.stringify(gas.draw)), 'the panel says it');
      s.send(s.part('edit'), 'click'); const box = () => s.el.querySelector('.svk-box'), but = (n) => Array.from(box().querySelectorAll('button')).find((b) => b.textContent === n); assert.ok(box()); Array.from(box().querySelectorAll('input'))[0].value = '5000'; app.win.WTS_units.setSystem('metric'); s.send(but('Save'), 'click'); assert.ok(box() && /The page changed to kPa/.test(box().textContent), 'refused'); assert.strictEqual(kept(app), null); app.win.WTS_units.setSystem('imperial');
      app.document.dispatchEvent(new app.win.CustomEvent('wts:well-changed')); s.run(3); assert.ok(!box(), 'figures of one well are never saved into another'); s.h.dispose();
      const p = await B.start(app, 'R01', {}, { pic: 'ratings', size: [364, 400] }); await p.more(20); const fl = F(p.h); assert.ok(fl.length && fl.filter((f) => f.draw).every((f) => /example/.test(JSON.stringify(f.draw))), 'phone: ' + fl.length); p.h.dispose();
      const q = look(app, null, null, { at: 9, alarms: [], vars: { sep_p: { v: 151, q: 'stale', tag: 'a', ts: 1 }, whp: { v: 2990, q: 'good', tag: 'b', ts: 1 } } }).A; eq(assert, [q.of.sep.now, q.of.sep.old, q.of.tree.old], [151, true, false]);
    }
  },
  {
    name: 'RAT10 no cause that this line-up cannot have, and no trust in a relief valve that the simulator calls too small', wp: WP, opts: SRC,
    run(app, assert) {
      let q = look(app, state(app, 'R02')).A; assert.strictEqual(q.of.line.why, 'Line blocked, no relief there', 'heater bypassed'); q = look(app, state(app, 'R28')).A; eq(assert, [q.of.mid.why, q.of.line.why], ['Line blocked, no relief', 'Line blocked, no relief there']);
      q = look(app, app.toWin(Object.assign(js1(state(app, 'R05')), { alarms: [] }))).A; eq(assert, [q.of.t201.worst, q.of.t201.why], [50, 'Well stream, if PSV-201 passes it'], 'tripped, nothing flows: its size is not claimed');
      const st = state(app, 'R04'), L = lib(app), v = app.win.WTS_simRig.view(st), al = v.alarms, study = () => L.study(v, st, L.clean(null)); q = study(); eq(assert, [q.of.t201.worst, q.of.t201.bad.length], [50, 0]); v.alarms = app.toWin(Array.from(al).concat([{ id: 'SEPBY_PSV_CAP', tag: 'PSV-201', st: 'warn', item: 'separator' }]));
      q = study(); eq(assert, [q.of.t201.why, Array.from(q.of.t201.bad).map((b) => b.k)], ['PSV-201 too small for it', ['small', 'worst']]); near(assert, q.of.t201.worst, 3600, 1e-6); const o = app.toWin({}); o.fmt = (x) => x + ' psig'; o.units = null; assert.ok(Array.from(L.findings(o, q)).some((f) => f.red && /PSV-201 does not pass the whole well stream in the simulator/.test(f.text)));
    }
  }
];
