// The CAD model (49-calc-simview-cad.js): what stands in the flags, where they stand, the cube, the legend. Numbers only from the rig view and only through the page's fmt.
'use strict';
const C = require('./_simview-cases.js'), WP = 'SIMVIEW';
const lib = (app) => app.win.WTS_simView.def('cad').lib, R = (app) => app.win.WTS_simRig;
const at = (app, id, inp) => { const c = C.CASES.find((x) => x.id === id); return R(app).view(C.play(C.open(app), inp ? Object.assign({}, c, { inp: Object.assign({}, c.inp, inp) }) : c).getState()); };
const say = (app, more) => { const o = app.toWin(Object.assign({ select: null, labels: 'all', overlay: 'phase' }, more || {})); o.fmt = app.win.WTS_live.fmtU; o.fmtParts = app.win.WTS_live.fmtParts; return o; };
const text = (f) => (f.tag + ': ' + Array.from(f.cells, (c) => (c.tag ? '[' + c.tag + ']' : [c.pre, c.v, c.u].filter(Boolean).join(' '))).join(' | ') + (f.words ? ' / ' + f.words : ''));
const all = (app, v, w, h, more) => Array.from(lib(app).flags(v, lib(app).tier(w || 1600, h || 1000), say(app, more)));
const wide = (t, s) => String(t).length * s * 0.56, cut = (a, b, g) => a.x0 < b.x1 + g && a.x1 > b.x0 - g && a.y0 < b.y1 + g && a.y1 > b.y0 - g;
function laid(app, v, w, h, az, el, more) {
  const L = lib(app), m = L.build(v), pts = []; m.I.forEach((i) => pts.push(m.P[i * 3], m.P[i * 3 + 1], m.P[i * 3 + 2])); const A = az === undefined ? L.startAngle(app.toWin(pts), w, h, app.toWin({ x0: 8, y0: 12, x1: w - 8, y1: h - 10 })) : { az, el }, cam = L.fitTo(app.toWin(pts), A.az, A.el, w, h, app.toWin({ x0: 8, y0: 12, x1: w - 8, y1: h - 10 }));
  const T = L.tier(w, h), fl = L.flags(v, T, say(app, more)); fl.forEach((f) => { L.shape(f, T, wide); const p = L.project(cam, w, h, f.at); f.px = p.x; f.py = p.y; });
  const room = app.toWin({ x0: 6, y0: 6, x1: w - 6, y1: h - 6, keep: h > 560 ? [{ x0: 10, y0: 8, x1: 175, y1: 205 }, { x0: w - 116, y0: 10, x1: w - 6, y1: 170 }] : [{ x0: w - 80, y0: 6, x1: w - 6, y1: 76 }] }), cov = L.cover(new Float32Array(m.P), new Uint32Array(m.I), cam, w, h); L.place(fl, room, cov); return { fl: Array.from(fl), room, cov, L, cam };
}
module.exports = [
  {
    name: 'CAF1 the flags of the default spread say what the state says, in the words of the page; the meters say average; every item and small flag is there once', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const v = at(app, 'R01'), r = v.reads, F = app.win.WTS_live.fmtU, t = {}; all(app, v).forEach((f) => { assert.ok(!t[f.tag], f.tag + ' once'); t[f.tag] = text(f); });
      assert.strictEqual(Object.keys(t).sort().join(' '), 'CK-101 FE-101 FS-401 FT-201 H-101 LCV-101 LCV-102 LCV-201 P-201 PCV-101 SDV-101 T-201 T-301 V-101 WH-101'); const sq = (s) => s.replace(/\s+/g, '');
      assert.strictEqual(sq(t['WH-101']), sq('WH-101: ' + F(r['wh.p'].v, 'pressureG') + ' | ' + F(r['wh.t'].v, 'temperature'))); assert.strictEqual(sq(t['V-101']), sq('V-101: ' + F(r['sep.p'].v, 'pressureG') + ' | level ' + F(r['lvl.v101'].v, 'percent') + ' / Water ' + F(r['lvl.iface'].v, 'percent') + ', oil bucket ' + F(r['lvl.bucket'].v, 'percent')));
      assert.strictEqual(sq(t['CK-101']), sq('CK-101: 32/64" | in ' + F(r['ck.pin'].v, 'pressureG') + ' | out ' + F(r['ck.pout'].v, 'pressureG') + ' / Adjustable leg, critical, other leg 24/64"')); assert.ok(/^SDV-101: OPEN \| /.test(t['SDV-101']) && !/\//.test(t['SDV-101'].replace(/\d/g, '')), t['SDV-101']);
      assert.strictEqual(sq(t['FE-101']), sq('FE-101: ' + F(r['FE-101'].v, 'gasRate').replace('10.00', '10.0') + ' average')); assert.ok(/^LCV-102: 0 % \| \[FT-102\] \| .*average$/.test(t['LCV-102']), t['LCV-102']); assert.ok(/^FT-201: .*average$/.test(t['FT-201'])); assert.ok(/ \/ Inlet A open, out of side B, auto$/.test(t['T-201']), t['T-201']); assert.ok(/ \/ A filling [\d.]+ bbl, B ready 0\.0 bbl$/.test(t['T-301']), t['T-301']);
      assert.strictEqual(lib(app).sentence(app.toWin(['OUT OF SIDE B', 'TO THE LP TIP', 'AUTO'])), 'Out of side B, to the LP tip, auto');
    }
  },
  {
    name: 'CAF2 no number where there is none: items out name their receiver, no data and not linked are told apart, an alarm item comes first and keeps its flag with labels off', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const v = at(app, 'R05'), f = all(app, v), sep = f.find((x) => x.id === 'separator'); assert.ok(/^V-101: Taken out \| to T-201 \/ More gas than the (tank|relief) valve passes$/.test(text(sep)), text(sep)); assert.ok(!f.some((x) => /^(FE|PCV-101|LCV-10)/.test(x.id)), 'no meter and no valve of a vessel that is out');
      const n = all(app, R(app).view(null)); assert.ok(n.length === 9 && n.every((x) => /^[A-Z]+-\d+: no data yet$/.test(text(x)) && x.off), n.map(text).join('; '));
      const w = R(app).view(null, app.toWin({ live: { at: 1, vars: { sep_p: { v: 148, q: 'stale', tag: 'P', ts: 1 }, whp: { v: 9999, q: 'bad', tag: 'W', ts: 1 } }, alarms: [] } })), t = {}; all(app, w).forEach((x) => { t[x.tag] = text(x); }); assert.strictEqual(t['V-101'], 'V-101: 148 psig (stale) | level not linked'); assert.ok(/^WH-101: — bad/.test(t['WH-101']), t['WH-101']); assert.strictEqual(t['H-101'], 'H-101: not linked'); assert.strictEqual(t['LCV-201'], 'LCV-201: not linked | not linked');
      const a = at(app, 'F01'), o = all(app, a, 1156, 637, { labels: 'off' }); assert.strictEqual(o.map((x) => x.tag).sort().join(), 'SDV-101,V-101'); assert.strictEqual(all(app, a, 364, 480).map((x) => x.id).join(), 'separator', 'a phone shows the item in alarm'); assert.strictEqual(all(app, at(app, 'R01'), 364, 480, { select: 'gauge' }).map((x) => x.id).join(), 'gauge', 'or the selected one'); assert.strictEqual(all(app, at(app, 'R01'), 364, 480).map((x) => x.id).join(), 'separator'); assert.strictEqual(all(app, a, 1156, 637, { labels: 'equip' }).length, 9);
      const L = lib(app), more = at(app, 'R30'), names = (q) => Array.from(L.services(q), (x) => x.label).join(); assert.strictEqual(L.remark(at(app, 'R01')), L.SAYS); const lack = ['desander', 'heaterChoke', 'surge2'].filter((k) => !L.lay(more).place[k]).map((k) => R(app).TABLE.items[k].tag).sort();
      assert.strictEqual(L.remark(more), lack.length ? 'Not in this picture: ' + L.remark(more).split(': ')[1] : L.SAYS); assert.deepStrictEqual(lack.length ? L.remark(more).split(': ')[1].split(', ').sort() : [], lack, 'the picture says itself what it does not draw'); assert.ok(/Sand and water/.test(names(more))); assert.ok(/Well stream,Separator gas/.test(names(more)));
      const s = all(app, at(app, 'S12')).filter((x) => /^seg:/.test(x.id)); assert.strictEqual(s.map((q) => text(q).replace(/\d+ %/, 'n %')).sort().join('; '), 'CK-101 to the heater: n % of the speed limit; Heater to V-101: n % of the speed limit');
    }
  },
  {
    name: 'CAF3 places in six boxes, four sides and four states: all inside, none on another, none under legend or cube, leader straight to its item and through no other flag; always the same places', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const R1 = at(app, 'R01'), F1 = at(app, 'F01'), jobs = [[R1, 1156, 637], [R1, 996, 457], [R1, 1408, 700], [R1, 864, 476], [F1, 1156, 637], [at(app, 'R05'), 1246, 457], [R1, 1156, 637, 30, 20], [R1, 1156, 637, 140, 30], [R1, 1156, 637, 0, 90], [R1, 1156, 637, 0, 0]];
      jobs.forEach((j) => {
        const q = laid(app, ...j), t = j.slice(1).join() + ': ', on = q.fl.filter((f) => f.ok), big = q.fl.filter((f) => f.big), keep = Array.from(q.room.keep); assert.strictEqual(big.filter((f) => !f.ok).length, 0, t + 'every item has its flag, missing ' + big.filter((f) => !f.ok).map((f) => f.tag)); if (j.length === 3) assert.ok(on.length >= q.fl.length - 1, t + on.length + ' of ' + q.fl.length);
        on.forEach((f, i) => { const b = f.b; assert.ok(b.x0 >= 6 && b.y0 >= 6 && b.x1 <= j[1] - 6 && b.y1 <= j[2] - 6, t + f.tag + ' inside'); assert.strictEqual(b.x1 - b.x0, f.w); keep.forEach((k) => assert.ok(!cut(b, k, 0), t + f.tag + ' over the legend or the cube'));
          const l = f.l, v = l.x0 === l.x1; assert.ok(v || l.y0 === l.y1, 'upright or level'); assert.ok([l.x0, l.x1].some((x) => Math.abs(x - f.px) < 1e-6) && [l.y0, l.y1].some((y) => Math.abs(y - f.py) < 1e-6), t + f.tag + ' leads to its item'); assert.ok(v ? f.px >= b.x0 && f.px <= b.x1 : f.py >= b.y0 && f.py <= b.y1, t + f.tag + ' leader starts at the flag');
          on.slice(i + 1).forEach((g) => assert.ok(!cut(b, g.b, 0), t + f.tag + ' on ' + g.tag)); if (j.length === 3) on.forEach((g) => { if (g !== f) assert.ok(!cut(l, g.b, 0), t + 'leader of ' + f.tag + ' through ' + g.tag); }); });
        if (j.length === 3) { const c = on.reduce((s, f) => s + q.L.covered(q.cov, f.b.x0, f.b.y0, f.b.x1, f.b.y1) * 36, 0) / on.reduce((s, f) => s + f.w * f.h, 0); assert.ok(c < 0.12, t + Math.round(c * 100) + ' % of the flags lie over the drawing'); }
      });
      const a = laid(app, R1, 1156, 637), b = laid(app, R1, 1156, 637); assert.strictEqual(a.fl.map((f) => f.x + ',' + f.y).join(' '), b.fl.map((f) => f.x + ',' + f.y).join(' '));
    }
  },
  {
    name: 'CAF4 Metric: no field unit in any flag, legend or limit; long numbers widen their flag', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const v = at(app, 'R01', { wts_Pwh: '14950', wts_Qg: '118', wts_Psep: '1439', wts_bean: '64' }), L = lib(app), T = L.tier(1156, 637), w = (f) => L.shape(f, T, wide).w, before = w(L.flags(at(app, 'R01'), T, say(app)).find((f) => f.id === 'wellhead')); app.win.WTS_units.setSystem('metric');
      const f = all(app, v), t = f.map(text).join('; '); assert.ok(!/psig|°F|BPD|MMSCFD|MSCFD|STB|bbl/.test(t), t); assert.ok(/kPa\(g\)/.test(t) && /°C/.test(t)); assert.ok(w(L.flags(v, T, say(app)).find((q) => q.id === 'wellhead')) > before);
      ['pressure', 'temperature', 'erosion'].forEach((m) => { const l = L.legend(v, say(app, { overlay: m })); assert.strictEqual(l.mode, m); assert.ok(l.stops.length > 2 && l.max > l.min && l.unit && !/psi|°F/.test(l.minText + l.maxText + l.unit), JSON.stringify(l)); }); const p = L.legend(v, say(app, { overlay: 'pressure' })); assert.strictEqual(p.maxText, app.win.WTS_live.fmtU(v.ranges.P[1], 'pressureG')); app.win.WTS_units.setSystem('imperial');
      const l = L.legend(v, say(app)); assert.ok(l.services.some((s) => s.label === 'Well stream') && l.signs.map((s) => s.label).join() === 'Pale: no flow now,Dark valve: shut,Flow direction,Violet edge: valve moving' && /Representative equipment/.test(l.note));
    }
  },
  {
    name: 'CAF5 the cube: one to three faces, the side one looks at, no mirrored word from anywhere; letters of the flags at least 11 px in every box', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const L = lib(app), names = (az, el) => Array.from(L.cube(az, el, 0, 0, 60, false)).filter((d) => d[0] === 'm').map((d) => d[4]).sort().join(' ');
      assert.strictEqual(names(-40, 26), 'FRONT LEFT TOP'); assert.strictEqual(names(40, 26), 'FRONT RIGHT TOP'); assert.strictEqual(names(140, 26), 'BACK RIGHT TOP'); assert.strictEqual(names(0, 0), 'FRONT'); assert.strictEqual(names(0, 90), 'TOP'); assert.strictEqual(names(-90, 0), 'LEFT');
      for (let az = -180; az <= 180; az += 20) for (let el = 0; el <= 90; el += 15) Array.from(L.cube(az, el, 0, 0, 60, true)).forEach((d) => { if (d[0] === 'm') assert.ok(d[1][0] * d[1][3] - d[1][1] * d[1][2] > 0, d[4] + ' is mirrored at ' + az + ', ' + el); });
      [[1600, 1000], [1156, 637], [996, 457], [864, 476], [554, 480], [364, 480], [2400, 1400]].forEach((b) => { const T = L.tier(b[0], b[1]); ['tag', 'val', 'unit', 'word'].forEach((k) => assert.ok(T[k] >= 11, b.join('x') + ' ' + k)); assert.ok(T.items <= 12 && T.small <= 6); }); ['R01', 'R30', 'R07', 'R16'].forEach((id) => assert.ok(all(app, at(app, id), 1156, 637).length <= 16, id + ' has too many flags')); assert.strictEqual(L.tier(364, 480).items, 1); assert.strictEqual(L.tier(864, 476).items, 6);
    }
  },
  {
    name: 'CAF6 what is wrong is named: the instrument with its reading, valves on their way, the booster, a latched tank, the cushion that is left, the run that is too fast, where the bypass ends; a steady number keeps its decimals', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const F = app.win.WTS_live.fmtU, by = (id, w, h) => { const v = at(app, id), t = {}; all(app, v, w, h).forEach((f) => { t[f.tag] = text(f); t['~' + f.tag] = f; }); t.v = v; return t; }, words = (s) => s.split(' / ')[1] || '';
      // (a case with its own page inputs leaves them behind for the next one: those come last)
      const s5 = by('S05'); assert.ok(words(s5['V-101']).indexOf('LSHH-102, oil bucket ' + F(s5.v.reads['lvl.bucket'].v, 'percent')) === 0, s5['V-101']); assert.ok(/^Inlets shut/.test(words(s5['T-201'])), s5['T-201']); assert.ok(/^PAH-201 \d/.test(words(by('R05')['T-201'])) || /^PSHH-201 \d/.test(words(by('R05')['T-201'])));
      const small = by('S05', 996, 457); assert.ok(/LSHH-102, oil bucket \d+ %/.test(small['V-101']), 'in one line too: ' + small['V-101']); const f8 = by('F08'); assert.ok(/^LCV-201: FAILED/.test(f8['LCV-201']) && f8['~LCV-201'].status !== 'ok', f8['LCV-201']);
      const s7 = by('S07'), s8 = by('S08'); assert.strictEqual(words(s7['T-201']), 'XV-201B opening 50 %, auto'); assert.strictEqual(words(s8['T-201']), 'XV-201A held open until B is open, XV-201B opening 50 %, auto'); assert.ok(!s8['XV-201A'] && !s8['XV-201B'], 'no flag that comes and goes with every change of sides');
      assert.strictEqual(words(by('R14')['P-201']), 'Booster'); assert.ok(/^LSHH-301, T-301B \d+ %, latched/.test(words(by('S09')['T-301'])), by('S09')['T-301']); const c = by('S17'); assert.ok(/^Cushion unloading, [\d.]+ bbl left$/.test(words(c['WH-101'])), c['WH-101']);
      const r10 = by('R10'); assert.ok(/^Bypass of V-101: 1\d\d % of the speed limit$/.test(r10['Bypass of V-101']) && /^Heater bypass: 1\d\d %/.test(r10['Heater bypass']) && r10['~Bypass of V-101'].status === 'alarm', Object.keys(r10).join()); const r7 = by('R07'); assert.strictEqual(r7['Production line'], 'Production line: ' + F(300, 'pressureG')); assert.ok(r7['XV-501'] && r7['NRV-501'] && /^PSHH-104: 30\d psig$/.test(r7['PSHH-104'])); assert.ok(/^PCV-201: 9\d %$/.test(by('R04')['PCV-201'])); assert.ok(by('R20')['Export / burner line'] && by('R20').Vent);
      const hh = R(app).view(null, app.toWin({ live: { at: 1, vars: { sep_p: { v: 171, q: 'good', tag: 'SEP_P', ts: 1 } }, alarms: [{ key: 'sep_p', level: 'HIHI', tag: 'SEP_P', msg: '', active: true }] } })); assert.strictEqual(words(text(all(app, hh).find((q) => q.id === 'separator'))), 'SEP_P high-high');
      const f4 = by('R04')['FS-401']; assert.ok(/^FS-401: HP 0\.00 MMSCFD \| header .* \/ HP pilot, LP tip [\d.]+ MSCFD$/.test(f4), f4); assert.ok(/\/ HP and LP pilot$/.test(r7['FS-401']), r7['FS-401']);
      const v = app.toWin(JSON.parse(JSON.stringify(at(app, 'R01')))), one = (x) => { v.reads['FE-101'].v = x; return text(all(app, v).find((q) => q.id === 'FE-101')); }; assert.strictEqual([9.998, 10.003, 9.99, 10.04].map((x) => one(x).split(' ')[1]).join(), '10.0,10.0,9.99,10.0'); const bad = R(app).view(null, app.toWin({ live: { at: 1, vars: { whp: { v: 9, q: 'bad', tag: 'W', ts: 1 } }, alarms: [] } })), wb = all(app, bad).find((q) => q.id === 'wellhead'); assert.ok(wb.cells[0].bad, 'a bad reading is written in red');
    }
  }
];
