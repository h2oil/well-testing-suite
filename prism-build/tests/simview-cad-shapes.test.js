// The CAD model (49-calc-simview-cad.js), the pure part: shapes with known answers, pipes that end somewhere, outlines, the view, what stands under a point,
// levels and needles from the rig view, colours of every state. No browser needed.
'use strict';
const C = require('./_simview-cases.js'), LIM = require('./_simview-limits.js')['3d'], WP = 'SIMVIEW';
const lib = (app) => app.win.WTS_simView.def('cad').lib, R = (app) => app.win.WTS_simRig, sample = (app) => R(app).view(R(app).sampleState());
const at = (app, id) => R(app).view(C.play(C.open(app), C.CASES.find((c) => c.id === id)).getState());
const near = (assert, a, b, e, t) => assert.ok(Math.abs(a - b) <= e, (t || '') + ' ' + a + ' against ' + b), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const out = (n) => new Float32Array(n * 7), P = '#20262b';
const rig = (app, off, more) => { const s = R(app).sampleState(); off.forEach((k) => { s.rigup[k] = false; }); Object.assign(s, more || {}); return R(app).view(s); };
module.exports = [
  {
    name: 'CAD1 outlines with known answers: a box shows 9 of its 12 edges, a cylinder two sides and the rims that face the viewer', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const L = lib(app), n = (f, az, el, s) => { const m = new L.Mesh(); m.part({ role: 'x' }); f(m); return L.edges(new Float32Array(m.E), L.basis(az, el).z, out(m.E.length), 0, s === undefined ? 50 : s); };
      const box = (m) => m.box([0, 0, 0], [1, 2, 3]); assert.strictEqual(n(box, -40, 26), 9, 'three faces to the viewer'); assert.strictEqual(n(box, 140, 26), 9); assert.strictEqual(n(box, 0, 0), 4, 'one face'); assert.strictEqual(n(box, 45, 0), 7, 'two faces');
      const cyl = (m) => m.cyl([0, 0, 0], [0, 2, 0], 0.5, 16);
      // from the side: 2 sides, and of each rim the 8 pieces whose side face turns to the viewer; from above 45°: the whole top rim and the near half of the lower one
      assert.strictEqual(n(cyl, 3, 0), 2 + 8 + 8); assert.strictEqual(n(cyl, 3, 45), 2 + 16 + 8); assert.strictEqual(n(cyl, 0, 90), 16, 'from above only the top rim');
      const m = new L.Mesh(); m.part({}); m.sweep([[0, 0, 0], [2, 0, 0], [2, 2, 0]], 0.1, 12, 3); m.end(); m.N.forEach((v) => assert.ok(isFinite(v))); assert.ok(m.P.every((v, i) => i % 3 !== 0 || (v > -0.11 && v < 2.11)), 'the bend stays inside its corner');
      const g = new L.Mesh(); g.part({ role: 'fine' }).edge([0, 0, 0], [1, 0, 0], [0, 0, 1], [0, 0, 1], 10 + 60); const E = new Float32Array(g.E); assert.strictEqual(L.edges(E, [0, 0, 1], out(4), 0, 50), 0, 'a fine ring is left out when small'); assert.strictEqual(L.edges(E, [0, 0, 1], out(4), 0, 70), 1);
    }
  },
  {
    name: 'CAD2 the core spread: within the limits of triangles and outline pieces from every side, every number finite, every face a clean direction, all twelve kinds of parts numbered', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const L = lib(app), m = L.build(sample(app)), E = new Float32Array(m.E), o = out(m.E.length / 14);
      assert.ok(m.I.length / 3 <= LIM.triangles, m.I.length / 3 + ' triangles'); for (let az = -180; az < 180; az += 45) for (const el of [0, 26, 60, 90]) { const n = L.edges(E, L.basis(az, el).z, o, 0, 30); assert.ok(n > 5000 && n <= LIM.lines, n + ' outline pieces at ' + az + ', ' + el); }
      assert.ok(m.P.every(isFinite) && E.every(isFinite)); for (let i = 0; i < m.N.length; i += 3) near(assert, Math.hypot(m.N[i], m.N[i + 1], m.N[i + 2]), 1, 1e-6, 'direction');
      assert.ok(m.parts.length < 1024 - 80); m.parts.forEach((q, i) => { assert.strictEqual(q.id, i); assert.ok(q.i1 >= q.i0); }); m.D.forEach((d) => assert.ok(d >= 0 && d < m.parts.length));
      ['wellhead', 'esd', 'choke', 'heater', 'separator', 'surge', 'gauge', 'pump', 'flare'].forEach((e) => assert.ok(m.parts.some((q) => q.eq === e && q.i1 > q.i0), e)); const f = L.build(sample(app), true); assert.ok(f.I.length > m.I.length * 1.3 && f.parts.length === m.parts.length, 'finer close by, the same parts');
      const V = R(app).TABLE.valves; m.parts.forEach((q) => { if (q.valve && q.valve !== 'tree') assert.ok(V[q.valve], q.valve); }); Object.keys(sample(app).valves).forEach((v) => assert.ok(m.parts.some((q) => q.valve === v), v + ' is drawn'));
    }
  },
  {
    name: 'CAD3 every pipe ends at a nozzle, a tee, a valve or the end of the spread, and every line of the default spread is drawn', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const L = lib(app), ends = [], ok = [].concat(L.NOZZLES.map((q) => q[1]), L.TEES.map((q) => q[0]), L.VALVES.map((q) => q[3]), [[-14.14, 1.2, 0], [22.3, 0.35, 6.3], [19.05, 7.35, -4.05], [-7.8, 1.2, 0.75], [-6.3, 1.2, -0.75], [-10.2, 1.2, 0], [-7.62, 0.72, -2.55]]);
      L.PIPES.forEach((q) => { [q[1][0], q[1][q[1].length - 1]].forEach((p) => { if (Math.min.apply(null, ok.map((o) => dist(o, p))) > 0.32) ends.push(q[0] + ' at ' + p.join()); }); for (let i = 1; i < q[1].length; i++) { const d = [0, 1, 2].filter((k) => Math.abs(q[1][i][k] - q[1][i - 1][k]) > 1e-9).length; assert.ok(d === 1 || q[0] === 'ds_run' || q[0] === 'choke_heater', q[0] + ' runs along the axes'); } });
      assert.strictEqual(ends.join('; '), ''); const have = {}; L.PIPES.forEach((q) => q[0].split(' ').forEach((l) => { have[l] = 1; })); assert.strictEqual(Object.keys(sample(app).lines).filter((l) => !have[l]).join(), 'gauge_vent', 'the vents of T-301 are part of the tank');
      const on = (p, line) => L.PIPES.some((q) => line.split(' ').indexOf(q[0]) + 1 + (q[0] === line) > 0 && q[1].some((b, i) => { if (!i) return false; const a = q[1][i - 1]; return Math.abs(dist(a, p) + dist(p, b) - dist(a, b)) < 0.02; })); L.VALVES.forEach((q) => { if (q[1] !== 'choke' && q[1] !== 'relief') assert.ok(on(q[3], q[2]), q[0] + ' sits on ' + q[2]); }); L.ARROWS.forEach((q) => assert.ok(on(q[1], q[0]), 'arrow of ' + q[0]));
    }
  },
  {
    name: 'CAD4 items out: their pipes, valves and instruments are gone with them, the body stays; an optional item that is out leaves no part; no broken number in any single change', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const L = lib(app);
      ['heater', 'separator', 'surge', 'gauge', 'pump', 'flare'].forEach((k) => {
        const v = rig(app, [k]), m = L.build(v); assert.ok(m.P.every(isFinite), k); assert.ok(m.parts.some((q) => q.eq === k && /shell|wall|stack|valveBody/.test(q.role)), k + ' stays visible'); m.parts.forEach((q) => { if (q.line) assert.ok(q.line.split(' ').some((l) => v.lines[l]), k + ': pipe ' + q.line); assert.ok(!q.eq || v.items[q.eq].draw !== 'absent'); });
        const lv = L.liveParts(v, 30, {}); if (k === 'separator') assert.ok(!lv.some((q) => /lg101|pi_sep/.test(q[1])), 'no level and no needle on a vessel that is out'); if (k === 'flare') assert.ok(!lv.some((q) => q[0] === 'flame'), 'no flame without the stack');
      });
      assert.ok(!L.build(sample(app)).parts.some((q) => /desander|surge2|heaterChoke/.test(q.eq || '')));
    }
  },
  {
    name: 'CAD4b the ways of the other spreads, with DS-101, CK-102 and T-202 too: every pipe the rig view names is drawn, starts and ends at something, and carries its arrow where it flows; every valve of the state stands there', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const L = lib(app), bad = [], ids = 'R01 R02 R03 R04 R05 R06 R07 R08 R09 R10 R11 R12 R13 R14 R15 R16 R17 R18 R19 R20 R21 R22 R24 R26 R27 R30 R31'.split(' '), T = app.toWin; let flows = 0;
      ids.forEach((id) => {
        const v = at(app, id), Y = L.lay(v), way = Array.from(L.routes(v)), have = {}, end = (l) => /^(export|line|vent|skip)$/.test(l.to); way.forEach((q) => q[0].split(' ').forEach((l) => { have[l] = 1; })); Object.keys(v.lines).forEach((l) => { if (!have[l] && l !== 'gauge_vent') bad.push(id + ' ' + l + ' is not drawn'); });
        way.forEach((q, n) => { [q[1][0], q[1][q[1].length - 1]].forEach((p, last) => {
          const l = v.lines[q[0].split(' ').find((x) => v.lines[x])]; if (last === 0 && l.blind) return; if (last === 1 && end(l)) return; if (dist(p, [-14.14, 1.2, 0]) < 0.01 || dist(p, [19.05 + Y.D, 7.35, -4.05]) < 0.01) return;
          const to = way.some((w, m) => m !== n && L.near(w[1], p, 0.06)) || Y.nozzles.some((z) => dist(z[1], p) < 0.08) || Y.valves.some((z) => (z[1] === 'choke' || z[1] === 'relief' || z[1] === 'esd') && dist(z[3], p) < 0.32) || [[-7.8, 1.2, 0.75], [-6.3, 1.2, -0.75]].some((z) => dist(z, p) < 0.3); if (!to) bad.push(id + ' ' + q[0] + (last ? ' ends' : ' starts') + ' in the air at ' + p.map((x) => x.toFixed(2)).join()); }); });
        const A = Array.from(L.arrows(v)); A.forEach((q) => { if (!way.some((w) => L.near(w[1], q[1], 0.05))) bad.push(id + ' arrow of ' + q[0] + ' beside no pipe'); }); Object.keys(v.lines).forEach((l) => { if (v.lines[l].st === 'flow' && !/^(gauge_vent|ck_|in_|out_|heater_sep|esd_choke|psv|surge_vent|surge2_vent|drain_301b)/.test(l)) { flows++; if (!A.some((q) => q[0].split(' ').indexOf(l) >= 0)) bad.push(id + ' no arrow for ' + l); } });
        const m = L.build(v); if (!m.P.every(isFinite) || m.I.length / 3 > 60000 || m.parts.length > 940) bad.push(id + ' shapes ' + m.I.length / 3); Object.keys(v.valves).forEach((k) => { if (!m.parts.some((q) => q.valve === k)) bad.push(id + ' ' + k + ' is not drawn'); });
      });
      assert.strictEqual(bad.join('\n'), ''); assert.ok(flows > 180, flows + ' flowing pipes looked at');
    }
  },
  {
    name: 'CAD5 the view: directions at right angles, a point there and back, a fit that fills the rectangle, the approved angle unless a flatter one is clearly larger', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const L = lib(app), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      for (const [az, el] of [[-40, 26], [0, 90], [170, 5], [90, 0]]) { const b = L.basis(az, el); near(assert, dot(b.x, b.y), 0, 1e-12); near(assert, dot(b.x, b.z), 0, 1e-12); near(assert, dot(b.y, b.y), 1, 1e-12); }
      const F = L.basis(0, 0); assert.deepStrictEqual([F.x, F.y, F.z].map((q) => Array.from(q, (v) => Math.round(v) + 0).join()), ['1,0,0', '0,1,0', '0,0,1'], 'from the front: east to the right, up is up'); const T = L.basis(0, 90); assert.strictEqual(Array.from(T.y, (v) => Math.round(v) + 0).join(), '0,0,-1', 'from above: north is up');
      const cam = { az: -40, el: 26, s: 30, c: app.toWin([3, 1, 2]) }, p = L.project(cam, 800, 600, app.toWin([3, 1, 2])); near(assert, p.x, 400, 1e-9); near(assert, p.y, 300, 1e-9); const q = L.unproject(cam, 800, 600, 123, 456), r = L.project(cam, 800, 600, q); near(assert, r.x, 123, 1e-9); near(assert, r.y, 456, 1e-9);
      const pts = app.toWin([0, 0, 0, 4, 2, 0]), f = L.fitTo(pts, 0, 0, 1000, 500, app.toWin({ x0: 100, y0: 50, x1: 900, y1: 450 })); near(assert, f.s, 200, 1e-9, 'px per metre'); near(assert, L.project(f, 1000, 500, app.toWin([0, 0, 0])).x, 100, 1e-6); near(assert, L.project(f, 1000, 500, app.toWin([4, 2, 0])).y, 50, 1e-6);
      const m = L.build(sample(app)), all = []; m.I.forEach((i) => all.push(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2])); const A = (w, h) => L.startAngle(app.toWin(all), w, h, app.toWin({ x0: 8, y0: 12, x1: w - 8, y1: h - 10 }));
      assert.deepStrictEqual([A(1600, 1000).az, A(1600, 1000).el], [-40, 26], 'the approved picture'); assert.deepStrictEqual([A(1156, 637).az, A(1156, 637).el], [-40, 26]); const w = A(1246, 457); assert.ok(w.az > -40 && w.az <= -31 && w.el < 26 && w.el >= 20, 'a wide box: flatter, from the same side');
    }
  },
  {
    name: 'CAD6 under a point: the middle of each item, seen in its own view and in the start view where it is free, belongs to that item', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const L = lib(app), m = L.build(sample(app)), B = L.bounds(m), W = 1156, H = 637, box = app.toWin({ x0: 60, y0: 60, x1: 1096, y1: 577 });
      const look = (id, view) => { const V = L.VIEWS[view], pts = []; (V.of || Object.keys(L.PLACE)).filter((k) => k !== 'desander' && L.PLACE[k]).forEach((k) => { const q = L.PLACE[k]; for (let i = 0; i < 8; i++) pts.push(q[i & 1][0], q[(i >> 1) & 1][1], q[(i >> 2) & 1][2]); }); return L.fitTo(app.toWin(pts), V.az, V.el, W, H, box); };
      const MID = { heater: [-1.4, 2, 0.6], separator: [5.6, 2, 0.6], surge: [10.2, 3.2, 5.1], gauge: [16.4, 1.6, 5.3], pump: [20.3, 0.45, 6.2], flare: [19.5, 4, -4.4], choke: [-7.05, 0.21, 0.2], esd: [-11.6, 2.1, 0.1], wellhead: [-15, 1.2, 0.1] };
      [['wellhead', 'wellhead'], ['wellhead', 'esd'], ['wellhead', 'choke'], ['separator', 'heater'], ['separator', 'separator'], ['tanks', 'surge'], ['tanks', 'gauge'], ['tanks', 'pump'], ['flare', 'flare'], ['process', 'separator'], ['process', 'surge'], ['iso', 'heater'], ['iso', 'separator'], ['iso', 'gauge'], ['iso', 'esd']].forEach((q) => { const c = look(q[1], q[0]), p = L.project(c, W, H, app.toWin(MID[q[1]])), h = L.hit(m, B, c, W, H, p.x, p.y); assert.ok(h, q.join() + ' hits nothing'); assert.strictEqual(h.eq, q[1], q.join()); });
      const c = look('separator', 'iso'); assert.strictEqual(L.hit(m, B, c, W, H, 3, 3), null, 'the empty sky');
    }
  },
  {
    name: 'CAD7 levels stand at their true height in the glass, water below oil; needles, stems and flames follow their value; nothing is written again for a change nobody can see', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const L = lib(app), v = sample(app), T = app.toWin({}), top = (m, f) => { const q = m.parts.filter(f); let a = 1e9, b = -1e9; q.forEach((p) => { for (let i = p.i0; i < p.i1; i++) { const y = m.P[m.I[i] * 3 + 1]; a = Math.min(a, y); b = Math.max(b, y); } }); return [a, b]; };
      const m = L.live(L.liveParts(v, 1000, T), 500, v), oil = top(m, (q) => q.inst === 'lg101a' && q.role === 'oil'), wat = top(m, (q) => q.inst === 'lg101a' && q.role === 'water');
      near(assert, oil[1], 1.165 + 0.56 * 1.67, 0.002, '56 % in V-101'); near(assert, oil[0], 1.165 + 0.27 * 1.67, 0.002, 'oil stands on the water, 27 %'); near(assert, wat[1], oil[0], 1e-9); near(assert, wat[0], 1.25, 1e-9, 'the glass begins above the bottom');
      near(assert, top(m, (q) => q.inst === 'lg201a' && q.role === 'oil')[1], 0.915 + 0.38 * 4.77, 0.003, '38 % in T-201A'); near(assert, top(m, (q) => q.inst === 'lg201b' && q.role === 'oil')[1], 0.915 + 0.5 * 4.77, 0.003, '50 % in T-201B');
      const w = app.toWin(JSON.parse(JSON.stringify(v))); w.reads['sep.p'].v = 100; const n = L.liveParts(w, 30, app.toWin({ pi_sep: 200 })).find((q) => q[1] === 'pi_sep'); near(assert, n[2], 0.5, 1e-9, 'half of 200 psig: the needle points up'); const up = L.live(app.toWin([['needle', 'pi_sep', 0.5]]), 0, w), y = top(up, () => true); assert.ok(y[1] > 3.14 + 0.05 && Math.abs((y[0] + y[1]) / 2 - 3.162) < 0.002, 'upright ' + y);
      assert.strictEqual([3000, 3001, 3400, 149, 23.7, 1439].map((x) => L.dialTop(x)).join(), '5000,5000,5000,200,30,2000'); assert.strictEqual(L.dialTop(150, 200), 200, 'the scale stays'); assert.strictEqual(L.dialTop(199, 200), 300);
      const k = (q) => JSON.stringify(L.liveParts(q, 30, app.toWin({}))), z = app.toWin(JSON.parse(JSON.stringify(v))); z.levels.v101.liquid = 0.5603; assert.strictEqual(k(z), k(v), 'less than a pixel'); z.levels.v101.liquid = 0.6; assert.notStrictEqual(k(z), k(v));
      const fl = (q) => L.liveParts(q, 30, app.toWin({})).filter((x) => x[0] === 'flame').map((x) => x[1] + (x[2] ? ' flame' : ' pilot')).join(); assert.strictEqual(fl(v), 'hp flame,lp pilot'); assert.strictEqual(fl(R(app).view(null)), '', 'no data, no flame'); assert.strictEqual(L.liveParts(R(app).view(null), 30, app.toWin({})).filter((q) => /glass|needle|pointer/.test(q[0])).length, 0, 'no data, no level');
    }
  },
  {
    name: 'CAD8 colours: a still pipe is pale, a shut valve dark, a hand valve without a state grey, what is out pale, an alarm red in its outline and nothing else red but the ESD button', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const L = lib(app), size = 1024, table = (v, o) => { const m = L.build(v), T = new Uint8Array(size * 8); L.paint(m.parts, v, app.toWin(Object.assign({ select: null, hover: null, overlay: 'phase' }, o || {})), T, size); const face = (f) => { const q = m.parts.find(f), i = q.id * 4; return [T[i], T[i + 1], T[i + 2]]; }, line = (f) => { const i = (m.parts.find(f).id + size) * 4; return [T[i], T[i + 1], T[i + 2], T[i + 3] / 60]; }; return { m, T, face, line }; };
      const hex = (a) => '#' + a.slice(0, 3).map((x) => ('0' + x.toString(16)).slice(-2)).join(''), C1 = R(app).COLOURS, v = sample(app), t = table(v), pipe = (l) => (q) => q.role === 'pipe' && q.line === l, light = (a) => a[0] + a[1] + a[2];
      assert.strictEqual(hex(t.face(pipe('sep_flare'))), C1.services.gas.light); assert.strictEqual(hex(t.face(pipe('ds_run'))), C1.services.well.light); assert.ok(light(t.face(pipe('heater_bypass'))) > light(t.face(pipe('heater_in'))) + 180, 'still against flowing'); assert.ok(light(t.face(pipe('sep_oil'))) > 500, 'LCV-102 is shut: its pipe is pale');
      const body = (id) => (q) => q.valve === id && q.role === 'valveBody'; assert.strictEqual(hex(t.face(body('ck_g3'))), C1.valve.shut.light); assert.strictEqual(hex(t.face(body('lcv102'))), C1.valve.shut.light); assert.ok(light(t.face(body('ck_g1'))) > 450, 'open'); assert.strictEqual(hex(t.face(body('killwing'))), C1.valve.notSimulated.light); assert.strictEqual(hex(t.face(body('lmv'))), C1.valve.notSimulated.light, 'open or shut, the same grey');
      t.m.parts.forEach((q) => { const i = q.id * 4, r = t.T[i], g = t.T[i + 1], b = t.T[i + 2], red = r > 150 && g < 70 && b < 70; assert.strictEqual(red, q.role === 'button', q.role + ' ' + hex([r, g, b])); });
      const f = at(app, 'F01'), a = table(f), shell = (q) => q.eq === 'separator' && q.role === 'shell'; assert.strictEqual(hex(a.line(shell)), C1.states.alarm.light.line); assert.ok(a.line(shell)[3] > 1.5); assert.strictEqual(hex(t.line(shell)), '#20262b'); assert.strictEqual(hex(a.face(body('sdv101'))), C1.valve.shut.light);
      const s = table(v, { select: 'separator' }); assert.strictEqual(hex(s.line(shell)), C1.selected.light); assert.strictEqual(hex(s.line((q) => q.eq === 'heater' && q.role === 'shell')), '#20262b');
      const o = table(rig(app, ['surge'])), sh = (q) => q.eq === 'surge' && q.role === 'shell'; assert.ok(light(o.face(sh)) > light(t.face(sh)) + 60, 'taken out is pale'); const p = table(v, { overlay: 'pressure' }); assert.strictEqual(hex(p.face(pipe('wh_esd'))), R(app).scaleColour('pressure', R(app).scaleAt(v, 'wh_esd', 'pressure')));
      const way = table(at(app, 'R07')); assert.strictEqual(hex(way.face(body('xv501'))), C1.valve.notSimulated.light, 'the valve of the production line stands there while V-101 is out'); assert.ok(light(way.face((q) => q.eq === 'separator' && q.role === 'shell')) > light(t.face(shell)) + 60, 'V-101 itself is pale'); const by = table(at(app, 'R31')), eq = (q) => q.eq === 'heater' && q.role === 'shell'; assert.strictEqual(hex(by.face((q) => q.valve && q.eq === 'heater' && q.role === 'valveFlange')), hex(t.face((q) => q.valve === 'ck_g1' && q.role === 'valveFlange')), 'the bypass valve of a heater that is out'); assert.ok(light(by.face(eq)) > light(t.face(eq)) + 60);
      const none = table(R(app).view(null)); assert.strictEqual(hex(none.face(pipe('sep_flare'))), hex(none.face(pipe('wh_esd'))), 'not measured: one grey for all');
    }
  },
  {
    name: 'CAD9 all 594 spreads: every line has its pipe, none ends in the air, no two items stand in each other, T-202 beside T-201 and what follows moved along; the fullest one stays within the triangles', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const L = lib(app), R1 = R(app), bad = []; let n = 0; const K = ['heater', 'separator', 'surge', 'gauge', 'pump', 'flare', 'desander', 'surge2', 'heaterChoke'], seen = {};
      for (let b = 0; b < 512; b++) for (const dest of ['flare', 'line', 'surge']) {
        const s = R1.sampleState(); K.forEach((k, i) => { s.rigup[k] = !!(b & (1 << i)); }); if (!s.rigup.heater) s.rigup.heaterChoke = false; if (!s.rigup.gauge && !s.rigup.surge && !s.rigup.surge2) s.rigup.pump = false; if (s.rigup.separator && dest !== 'flare') continue; if (!s.rigup.separator && dest === 'surge' && !s.rigup.surge && !s.rigup.surge2) continue;
        s.sepBy = { dest, active: true, recv: s.rigup.surge ? 'surge' : 'surge2', P0_psig: 5 }; if (!s.rigup.flare) { s.lp.to = 'vent'; if (!s.rigup.separator && dest === 'flare') continue; } s.lp.on = s.rigup.surge || s.rigup.surge2; const v = R1.view(s); if (seen[v.key]) continue; seen[v.key] = 1; n++;
        const Y = L.lay(v), way = Array.from(L.routes(v)), have = {}; way.forEach((q) => q[0].split(' ').forEach((l) => { have[l] = 1; })); Object.keys(v.lines).forEach((l) => { if (!have[l] && l !== 'gauge_vent') bad.push(v.key + ' ' + l + ' has no pipe'); });
        way.forEach((q, i) => { const id = q[0].split(' ').find((x) => v.lines[x]), l = v.lines[id], p = q[1][q[1].length - 1]; if (/^(export|line|vent|skip)$/.test(l.to) || dist(p, [19.05 + Y.D, 7.35, -4.05]) < 0.01) return; const to = way.some((w, m) => m !== i && L.near(w[1], p, 0.06)) || Y.nozzles.some((z) => dist(z[1], p) < 0.08) || Y.valves.some((z) => /^(choke|relief|esd)$/.test(z[1]) && dist(z[3], p) < 0.32) || [[-7.8, 1.2, 0.75], [-6.3, 1.2, -0.75]].some((z) => dist(z, p) < 0.3); if (!to) bad.push(v.key + ' ' + q[0] + ' ends in the air at ' + p.join()); });
        const on = Object.keys(Y.place).filter((k) => v.items[k].draw !== 'absent' && k !== 'lp' && k !== 'heaterChoke' && k !== 'esd'); on.forEach((a, i) => on.slice(i + 1).forEach((c) => { const x = Y.place[a], y = Y.place[c]; if ([0, 1, 2].every((k) => x[0][k] < y[1][k] - 0.01 && x[1][k] > y[0][k] + 0.01)) bad.push(v.key + ' ' + a + ' stands in ' + c); }));
      }
      assert.strictEqual(bad.slice(0, 12).join('\n'), ''); assert.ok(n > 400, n + ' spreads'); const full = at(app, 'R30'), m = L.build(full); assert.ok(m.I.length / 3 <= LIM.triangles, m.I.length / 3 + ' triangles with all twelve items'); const Y = L.lay(full); assert.ok(Y.place.surge2[0][0] > Y.place.surge[1][0] && Y.place.gauge[0][0] > Y.place.surge2[1][0]); assert.strictEqual(L.lay(sample(app)).place.gauge[0][0], L.PLACE.gauge[0][0]);
    }
  },
  {
    name: 'CAD10 the section: the front half of V-101, T-201 and T-301 is gone, liquid and water stand at their height on each side, the weir and the trip levels where the state has them; a tank that is out stays closed', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const L = lib(app), v = sample(app), m = L.build(v, false, true), T = app.toWin({}), lv = L.live(L.liveParts(v, 1000, T, true), 0, v), P = L.build(v);
      const span = (M, f, k) => { let a = 1e9, b = -1e9; M.parts.filter(f).forEach((q) => { for (let i = q.i0; i < q.i1; i++) { const x = M.P[M.I[i] * 3 + k]; a = Math.min(a, x); b = Math.max(b, x); } }); return [a, b]; };
      const shell = (e) => (q) => q.eq === e && /^(shell|head)$/.test(q.role); near(assert, span(P, shell('separator'), 2)[1], 0.85, 0.01); near(assert, span(m, shell('separator'), 2)[1], 0, 1e-6, 'V-101 is cut at its axis'); near(assert, span(m, shell('surge'), 2)[1], 4, 1e-6, 'T-201 too'); assert.ok(m.parts.some((q) => q.name === 'plate between A and B')); assert.ok(!m.parts.some((q) => q.role === 'glass' && q.eq !== 'desander'), 'no gauge glass in front of the section');
      const top = (id, role) => span(lv, (q) => q.inst === id && q.role === role, 1); near(assert, top('v101', 'oil')[1], 1.165 + 0.56 * 1.67, 0.002); near(assert, top('v101', 'water')[1], 1.165 + 0.27 * 1.67, 0.002); near(assert, top('v101', 'oil')[0], top('v101', 'water')[1], 1e-6, 'oil on water'); near(assert, top('t201a', 'oil')[1], 0.915 + 0.38 * 4.77, 0.003); near(assert, top('t201b', 'oil')[1], 0.915 + 0.5 * 4.77, 0.003);
      const xa = span(lv, (q) => q.inst === 't201a' && q.role === 'oil', 0), xb = span(lv, (q) => q.inst === 't201b' && q.role === 'oil', 0); assert.ok(xa[1] < 10.2 && xb[0] > 10.2 && xa[0] > 9, 'A on the left, B on the right of the plate'); if (v.levels.v101.weir) near(assert, span(lv, (q) => q.inst === 'weir', 1)[1], 1.165 + v.levels.v101.weir * 1.67, 0.002, 'weir');
      const E = (id) => lv.parts.filter((q) => q.role === 'limit' && q.inst === id).map((q) => { for (let i = 0; i < lv.E.length; i += 14) if (lv.E[i + 13] === q.id) return Math.round(lv.E[i + 1] * 1000) / 1000; }), hh = v.levels.t201a.marks.filter((q) => q.does === 'trip').map((q) => Math.round((0.915 + 4.77 * q.at) * 1000) / 1000); E('t201a').sort().forEach((y, i) => near(assert, y, Array.from(hh).sort()[i], 0.0011, 'trip level of T-201A')); assert.strictEqual(E('t201a').length, 2);
      const out = rig(app, ['surge']), o = L.build(out, false, true); near(assert, span(o, shell('surge'), 2)[1], 5.2, 0.01, 'taken out: closed'); assert.ok(!L.liveParts(out, 30, app.toWin({}), true).some((q) => /t201/.test(q[1]))); assert.ok(m.I.length / 3 <= LIM.triangles);
    }
  }
];
