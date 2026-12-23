// Release 6.0 wave 1, lane L2 — the nine sample wells of WTS_schem_lib (docs/WELL-SCHEMATIC-PLAN.md sections 5 and 14 L2; lane fixture
// _schem-l2.js SAMPLES: keys, titles, units and hand-picked depths).
//
//   SW1  nine samples (the wave-0 keys first): each builds a normal, valid model with the plan's mix — four on round metres, one deviated
//        with its survey, one dual, one well-test string
//   SW2  D7 in every sample: pipe rows are rows of WTS_tubulars (an OD-only conductor above 20"), tools are placeholders unless a length
//        was entered, no tool carries a size or a rating; grades from the grade table; rocks from ROCKS
//   SW3  round metres in the metric samples (shoes, string bottoms, anchored tools, perforations, plugs, formation tops, marks) and the
//        hand-picked depths of the fixture
//   SW4  lines end at a tool of their kind; the dual, the gas-lift, the pump and the test string read as a completion engineer expects
//   SW5  the deviated sample: the survey is carried in feet, ctx() reads TVD and inclination by minimum curvature (checked here by a
//        second, independent calculation at every station), null without the survey engine
//   SW7  I-9, a velocity string inside the tubing (plan section 19.12): rows and depths by hand, what the engine says of it with volumes worked out here, notes only,
//        sent to Well Performance without a question; the template and fits() on that well
//   SW6  every sample draws in both themes without a NaN, an undefined or an Infinity
'use strict';

const WP = 'WSB-L2';
const FX = require('./_schem-shapes.js');
const L2 = require('./_schem-l2.js');
const { engines, FILES, plain } = require('./_schem-env.js');

const FT = 0.3048;
const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want);
const ALL = FILES.concat(['49-calc-schem-sym.js', '49-calc-schem-sym2.js', '49-calc-wp-integrity.js', '48-calc-wellbore.js']);
const isPipe = (L, k) => !!(L.entry(k) && L.entry(k).pipe);
const roundM = (ft) => Math.abs(ft * FT - Math.round(ft * FT)) <= 1e-6;
function rowTops(S, M) {
  const D = plain(S.depths(M)), out = {};
  M.strings.forEach((s) => { out[s.id] = s.rows.map((r, i) => ({ r, top: D.byString[s.id].rows[i].top, bot: D.byString[s.id].rows[i].bot })); });
  return { D, out };
}
// minimum curvature, written again here: TVD at each station of [md, inc, azi]
function mcTvd(rows) {
  const rad = Math.PI / 180, out = [0];
  for (let i = 1; i < rows.length; i++) {
    const [m1, i1, a1] = rows[i - 1], [m2, i2, a2] = rows[i];
    const c = Math.cos((i2 - i1) * rad) - Math.sin(i1 * rad) * Math.sin(i2 * rad) * (1 - Math.cos((a2 - a1) * rad));
    const b = Math.acos(Math.max(-1, Math.min(1, c))), rf = b < 1e-9 ? 1 : 2 / b * Math.tan(b / 2);
    out.push(out[i - 1] + (m2 - m1) / 2 * (Math.cos(i1 * rad) + Math.cos(i2 * rad)) * rf);
  }
  return out;
}

module.exports = [
  {
    name: 'SW1 nine samples, the wave-0 keys first: normal valid models; four on round metres, one deviated, one dual, one well-test string',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ALL }), L = E.L, S = E.S, ks = Object.keys(L.SAMPLES);
      assert.deepStrictEqual(ks, Object.keys(L2.SAMPLES), 'the nine sample keys, in order');
      ks.forEach((k) => {
        const smp = L.SAMPLES[k], fx = L2.SAMPLES[k];
        assert.strictEqual(smp.key, k); assert.strictEqual(smp.name, fx.title); assert.strictEqual(smp.units, fx.units); assert.ok(smp.desc && smp.desc.length <= 120, k + ' desc');
        const M = plain(smp.build()); assert.ok(M, k + ' builds');
        assert.deepStrictEqual(plain(S.normalize(M).fixes), [], k + ': a normal model'); const v = plain(S.validate(M)); assert.strictEqual(v.ok, true, k + ': ' + JSON.stringify(v));
        assert.strictEqual(M.doc.title, fx.title); assert.strictEqual(JSON.stringify(plain(smp.build())), JSON.stringify(M), k + ': the same model every time');
        assert.ok(M.strings.filter((s) => s.role === 'casing').length >= 3 && M.strings.some((s) => s.role === 'tubing'), k + ': casing and an inner string');
        if (!['a1', 'b2'].includes(k)) { assert.ok(M.doc.notes.some((n) => /^Example well:/.test(n)), k + ': says it is an example (D8)'); assert.ok(M.surface && FX.SHAPE.enums.surfaceKind.includes(M.surface.kind), k + ' surface'); }
      });
      assert.deepStrictEqual(ks.filter((k) => L.SAMPLES[k].units === 'm'), L2.METRIC_SAMPLES, 'four samples authored on round metres');
      assert.deepStrictEqual(ks.filter((k) => L.SAMPLES[k].survey), ['d4'], 'one deviated sample with its survey');
      const kindsOf = (k) => plain(L.SAMPLES[k].build()).strings.filter((s) => s.role === 'tubing').map((s) => s.kind);
      assert.deepStrictEqual(kindsOf('e5'), L2.SAMPLES.e5.kinds, 'one dual'); assert.deepStrictEqual(kindsOf('h8'), L2.SAMPLES.h8.kinds, 'one well-test string');
      // the first two samples are the wave-0 wells, built by the engine's own operations (the page tests read them)
      assert.deepStrictEqual(ks.slice(0, 2), ['a1', 'b2']);
    },
  },
  {
    name: 'SW2 D7 in every sample: pipe rows from WTS_tubulars (OD-only conductor above 20"), tools are placeholders unless entered, no tool size or rating; grades and rocks from their tables',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ALL }), L = E.L, T = E.T, G = E.win.WTS_wp_integrity.GRADES, rocks = new Set(L.ROCKS.map((r) => r.key));
      const TYPE = { tubing: 'tubing', casing: 'casing', liner: 'liner', slotliner: 'liner', dp: 'drillpipe' };
      Object.keys(L.SAMPLES).forEach((k) => {
        const M = plain(L.SAMPLES[k].build());
        M.strings.forEach((s) => {
          const tag = k + ' ' + s.name, p = s.pipe;
          if (p.od_in > 20) assert.deepStrictEqual([p.id_in, p.wt_ppf, p.grade], [null, null, ''], tag + ': OD only above 20"');
          else {
            const sp = plain(L.pipeSpec(p.od_in, p.wt_ppf, TYPE[p.kind])), row = sp && T.find(sp.key);
            assert.ok(row, tag + ': the string pipe is a table row'); assert.deepStrictEqual([p.od_in, p.id_in, p.wt_ppf], [row.od, row.id, row.wt], tag);
            if (p.grade) assert.ok(Object.prototype.hasOwnProperty.call(G, p.grade), tag + ': grade ' + p.grade);
          }
          s.rows.forEach((r) => {
            const e = L.entry(r.kind); assert.ok(e && e.roles.includes(s.role), tag + ': ' + r.kind + ' belongs in a ' + s.role + ' string');
            if (isPipe(L, r.kind)) {
              const nil = (v) => (v === undefined ? null : v);
              if (r.kind === p.kind) assert.deepStrictEqual([r.od_in, nil(r.id_in), nil(r.wt_ppf)], [p.od_in, p.id_in, p.wt_ppf], tag + ': a run of the string pipe');
              else assert.ok(!('od_in' in r) && !('id_in' in r), tag + ': ' + r.kind + ' has no table row: blank size (D7)');
              return;
            }
            assert.ok(r.lenNom === true || ['tcp'].includes(r.kind), tag + ': ' + r.kind + ' is a placeholder unless its length was entered');
            if (r.lenNom) assert.strictEqual(r.len_ft, e.len_ft, tag + ': ' + r.kind + ' placeholder length');
            // I-9 only: the bores of the tools of its Tubing, each said to be an example value in the note of the row (the pup joint has the bore of the tubing)
            const ex = k === 'i9' && s.name === 'Tubing' && r.kind !== 'guide';
            if (ex) { assert.strictEqual(r.id_in, r.kind === 'pup' ? L2.SAMPLES.i9.pupId : L2.SAMPLES.i9.bore, tag + ': ' + r.kind + ' bore'); assert.strictEqual(r.note, r.kind === 'pup' ? undefined : 'Example value', tag + ': ' + r.kind + ' note'); }
            ['od_in', 'id_in', 'wt_ppf', 'rating_psi', 'sealBore_in'].forEach((f) => assert.ok((ex && f === 'id_in') || !(f in r), tag + ': ' + r.kind + ' has no ' + f));
            if (r.state) assert.ok((e.states || []).includes(r.state), tag + ': state ' + r.state);
          });
        });
        M.forms.forEach((f) => assert.ok(rocks.has(f.rock), k + ': rock ' + f.rock));
        if (M.openHole) assert.ok(M.openHole.dia_in > 0 && M.openHole.td_ft > 0, k + ' open hole');
      });
      const H = plain(L.SAMPLES.h8.build()), g = H.strings.filter((s) => s.role === 'tubing')[0].rows.filter((r) => r.kind === 'tcp')[0];
      assert.deepStrictEqual([g.len_ft, !!g.lenNom], [60, false], 'the gun length is entered from the planned interval');
    },
  },
  {
    name: 'SW3 round metres in the metric samples and the hand-picked depths of the fixture',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ALL }), L = E.L, S = E.S;
      L2.METRIC_SAMPLES.forEach((k) => {
        const M = plain(L.SAMPLES[k].build()), { D } = rowTops(S, M);
        M.strings.forEach((s) => {
          // the pump string ends at the sensor below the motor: its bottom follows from the tool lengths (the pump top is on 1,500 m)
          const ends = k === 'f6' && s.role === 'tubing';
          assert.ok(roundM(s.top_ft) && (ends || roundM(D.byString[s.id].bot)), k + ' ' + s.name + ': top and bottom on round metres');
          if (s.toc_ft !== null) assert.ok(roundM(s.toc_ft), k + ' ' + s.name + ' cement top');
        });
        M.perfs.forEach((p) => assert.ok(roundM(p.top_ft) && roundM(p.bot_ft), k + ' perforation'));
        M.plugs.forEach((p) => assert.ok(roundM(p.top_ft), k + ' plug')); M.forms.forEach((f) => assert.ok(roundM(f.top_ft), k + ' formation ' + f.name));
        M.marks.forEach((m) => assert.ok(roundM(m.md_ft), k + ' mark')); if (M.ref.elev_ft !== null) assert.ok(roundM(M.ref.elev_ft), k + ' datum elevation');
      });
      // the hand-picked depths: tool tops, perforations, string bottoms
      ['c3', 'd4', 'f6'].forEach((k) => {
        const fx = L2.SAMPLES[k], M = plain(L.SAMPLES[k].build()), { D, out } = rowTops(S, M), tub = M.strings.filter((s) => s.role === 'tubing')[0], at = {};
        out[tub.id].forEach(({ r, top }) => { if (!(r.kind in at)) at[r.kind] = top; });
        Object.keys(fx.tools).forEach((t) => near(assert, at[t], fx.tools[t], 1e-6, k + ' ' + t + ' top'));
        if (fx.perfs) assert.deepStrictEqual(M.perfs.map((p) => [Math.round(p.top_ft * 1e6), Math.round(p.bot_ft * 1e6)]), fx.perfs.map((p) => p.map((x) => Math.round(x * 1e6))), k + ' perforations');
        if (fx.tubingBot) near(assert, D.byString[tub.id].bot, fx.tubingBot, 1e-6, k + ' tubing bottom');
      });
      const G7 = plain(L.SAMPLES.g7.build()), { out } = rowTops(S, G7), t7 = G7.strings.filter((s) => s.role === 'tubing')[0];
      assert.deepStrictEqual(out[t7.id].filter(({ r }) => r.kind === 'spm').map(({ top }) => top), L2.SAMPLES.g7.mandrels, 'g7 mandrel depths');
      assert.strictEqual(out[t7.id].filter(({ r }) => r.kind === 'packer')[0].top, L2.SAMPLES.g7.packer);
    },
  },
  {
    name: 'SW4 lines end at a tool of their kind; the dual, gas-lift, pump and test strings read as a completion engineer expects',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ALL }), L = E.L, S = E.S;
      Object.keys(L.SAMPLES).forEach((k) => {
        const M = plain(L.SAMPLES[k].build());
        M.lines.forEach((l) => {
          const f = S.find(M, l.toRow), r = f && f.obj;
          assert.ok(r && L.entry(r.kind).endOfLine === l.kind, k + ': the ' + l.kind + ' line "' + l.name + '" ends at ' + (r && r.kind));
          assert.ok(FX.SHAPE.enums.lineSide.includes(l.side) && l.ch >= 1, k + ' line side');
          const owner = M.strings.filter((s) => s.rows.some((x) => x.id === l.toRow))[0]; assert.strictEqual(l.sid, owner.id, k + ': the line runs on the string of its tool');
        });
      });
      // the dual: the short string lands in the dual packer of the long string; both strings have their own valve and line
      const E5 = plain(L.SAMPLES.e5.build()), { out } = rowTops(S, E5), [lg, sh] = E5.strings.filter((s) => s.role === 'tubing');
      const top = (sid, kind) => out[sid].filter(({ r }) => r.kind === kind).map(({ top }) => top);
      assert.deepStrictEqual(top(lg.id, 'dualpkr'), [L2.SAMPLES.e5.dualPacker]); assert.strictEqual(plain(S.depths(E5)).byString[sh.id].bot, L2.SAMPLES.e5.shortBot);
      assert.strictEqual(out[sh.id].slice(-1)[0].r.kind, 'latch', 'the short string ends in its latch');
      assert.strictEqual(top(lg.id, 'blast').length, 4); const p1 = E5.perfs[0]; assert.ok(top(lg.id, 'blast')[0] <= p1.top_ft && top(lg.id, 'blast')[3] + 30 >= p1.bot_ft, 'blast joints across the upper perforations');
      assert.strictEqual(E5.lines.length, 2); assert.notStrictEqual(E5.lines[0].side, E5.lines[1].side, 'the two control lines on either side');
      // gas lift: mandrels shallow to deep, live down to the operating valve, the deepest a dummy kept for later
      const G7 = plain(L.SAMPLES.g7.build()), spm = G7.strings.filter((s) => s.role === 'tubing')[0].rows.filter((r) => r.kind === 'spm');
      assert.deepStrictEqual(spm.map((r) => r.state), ['live', 'live', 'live', 'live', 'live', 'live', 'dummy']); assert.ok(/Operating/.test(spm[5].note) && /Spare/.test(spm[6].note));
      assert.ok(G7.doc.notes.some((n) => /illustrative/.test(n)), 'the mandrel spacing is said to be illustrative');
      // in every sample: a float shoe only in the string with the deepest shoe (a shoe track above a liner is drilled out), perforations
      // named apart from the formations, and a two-zone string closed below its lower valve
      Object.keys(L.SAMPLES).filter((k) => k !== 'a1').forEach((k) => {
        const M = plain(L.SAMPLES[k].build()), D = plain(S.depths(M)), cs = M.strings.filter((s) => s.role === 'casing');
        const deep = Math.max(...cs.map((s) => D.byString[s.id].bot));
        cs.forEach((s) => { if (s.rows.some((r) => r.kind === 'shoe')) assert.strictEqual(D.byString[s.id].bot, deep, k + ' ' + s.name + ': float shoe only in the deepest string'); });
        const fn = new Set(M.forms.map((f) => f.name.toLowerCase())); M.perfs.forEach((p) => assert.ok(!fn.has(p.name.toLowerCase()), k + ': perforation "' + p.name + '" named apart from its formation'));
      });
      const D4 = plain(L.SAMPLES.d4.build()), dk = D4.strings.filter((s) => s.role === 'tubing')[0].rows.map((r) => r.kind);
      assert.ok(dk.lastIndexOf('icv') < dk.length - 1 && dk[dk.length - 1] === 'bullplug', 'd4: the tail below the lower valve is closed');
      // the pump: check valve above the pump, then intake, seal and motor, the cable to the motor, the sensor last
      const F6 = plain(L.SAMPLES.f6.build()), fk = F6.strings.filter((s) => s.role === 'tubing')[0].rows.map((r) => r.kind).filter((x) => !isPipe(L, x));
      assert.deepStrictEqual(fk, ['thanger', 'pup', 'checkv', 'espump', 'espgas', 'espseal', 'espmotor', 'espsensor']);
      // the test string: tools above the test packer, guns across the planned interval, bull plug last; offshore, flowhead at surface
      const H8 = plain(L.SAMPLES.h8.build()), { out: ho } = rowTops(S, H8), ts = H8.strings.filter((s) => s.role === 'tubing')[0], hk = ho[ts.id];
      assert.ok(H8.ref.offshore === true && H8.ref.water_ft === 250 && H8.surface.kind === 'flowhead', 'offshore test with a surface test tree');
      assert.strictEqual(hk.filter(({ r }) => r.kind === 'testpkr')[0].top, L2.SAMPLES.h8.packer);
      const gun = hk.filter(({ r }) => r.kind === 'tcp')[0]; assert.deepStrictEqual([gun.top, gun.bot], L2.SAMPLES.h8.guns, 'the guns across the planned interval');
      assert.deepStrictEqual([H8.perfs[0].status, H8.perfs[0].top_ft, H8.perfs[0].bot_ft], ['planned', 11300, 11360]);
      assert.strictEqual(hk.slice(-1)[0].r.kind, 'bullplug'); assert.strictEqual(H8.strings[0].pipe.od_in, L2.SAMPLES.h8.conductorOd);
      const order = hk.map(({ r }) => r.kind).filter((x) => !isPipe(L, x));
      ['revval', 'circval', 'tester', 'jar', 'safetyjt', 'testpkr', 'firinghead', 'tcp'].reduce((prev, k) => { const i = order.indexOf(k); assert.ok(i > prev, 'test string order: ' + k); return i; }, -1);
    },
  },
  {
    name: 'SW5 the deviated sample: the survey in feet, TVD and inclination by minimum curvature (a second calculation here), null without the survey engine',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ALL }), L = E.L, d4 = L.SAMPLES.d4, sv = plain(d4.survey), cx = d4.ctx();
      assert.ok(sv.length >= 8 && sv[0][0] === 0, 'the survey from the datum'); sv.forEach((r) => assert.ok(roundM(r[0]), 'stations on round metres'));
      for (let i = 1; i < sv.length; i++) assert.ok(sv[i][0] > sv[i - 1][0] && sv[i][1] >= 0 && sv[i][1] < 90, 'stations in order');
      assert.ok(cx && typeof cx.tvdAt === 'function' && typeof cx.incAt === 'function');
      const tv = mcTvd(sv); sv.forEach((r, i) => near(assert, cx.tvdAt(r[0]), tv[i], 1e-6, 'TVD at ' + Math.round(r[0] * FT) + ' m'));
      sv.forEach((r) => near(assert, cx.incAt(r[0]), r[1], 1e-9, 'inclination at a station'));
      near(assert, cx.tvdAt(500 / FT), 500 / FT, 1e-9, 'vertical down to the kick-off point');
      const M = plain(d4.build()); assert.ok(M.marks.some((m) => /Kick-off/.test(m.name) && Math.abs(m.md_ft - 500 / FT) < 1e-9), 'the kick-off point is marked');
      const td = Math.max(...M.strings.map((s) => plain(E.S.depths(M)).byString[s.id].bot)); assert.ok(cx.tvdAt(td) < td - 1500, 'a deviated well: TVD well short of MD at TD');
      // the engine is read at call time: without it there is no TVD (the drawing then reads MD)
      assert.strictEqual(engines({ files: FILES }).L.SAMPLES.d4.ctx(), null);
      ['a1', 'b2', 'c3', 'e5', 'f6', 'g7', 'h8', 'i9'].forEach((k) => assert.ok(!L.SAMPLES[k].survey && !L.SAMPLES[k].ctx, k + ' is vertical'));
    },
  },
  {
    name: 'SW6 every sample draws in both themes without NaN / undefined / Infinity, in Imperial and in Metric',
    wp: WP, opts: false,
    run(app, assert) {
      [false, true].forEach((metric) => {
        const E = engines({ files: ALL, metric }), L = E.L, D = E.D;
        Object.keys(L.SAMPLES).forEach((k) => {
          const M = plain(L.SAMPLES[k].build()), ctx = L.SAMPLES[k].ctx ? L.SAMPLES[k].ctx() : null;
          ['light', 'dark'].forEach((theme) => {
            const r = D.svg(M, ctx, { theme }), s = r && r.svg;
            assert.ok(typeof s === 'string' && s.length > 2000, k + ' ' + theme + ' draws');
            assert.ok(!/NaN|undefined|Infinity|\[object/.test(s), k + ' ' + theme + (metric ? ' metric' : '') + ': clean numbers');
          });
        });
      });
    },
  },
  {
    name: 'SW7 I-9, a velocity string inside the tubing: rows and depths, the fit, the liquid volumes and the clearances by hand, notes only, sent without a question; fits() on that well',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ALL.concat(['49-calc-schem-checks.js', '49-calc-wp-model.js']) }), L = E.L, S = E.S, fx = L2.SAMPLES.i9, M = plain(L.SAMPLES.i9.build());
      const [tb, vs] = M.strings.filter((s) => s.role === 'tubing'), { D, out } = rowTops(S, M), at = {};
      assert.deepStrictEqual([tb.name, vs.in, vs.name, tb.in], [fx.inside.host, tb.id, 'Velocity string', undefined]);
      out[tb.id].forEach(({ r, top }) => { at[r.kind] = at[r.kind] === undefined ? top : at[r.kind]; });
      Object.keys(fx.tools).forEach((k) => assert.strictEqual(at[k], fx.tools[k], k + ' top')); assert.strictEqual(D.byString[tb.id].bot, fx.tubingBot);
      assert.deepStrictEqual(fx.boreRows.map((k) => tb.rows.filter((r) => r.kind === k)[0].id_in), [2.75, 2.75, 2.75, 2.75]);
      // hang-off 6 ft at 400; from the end 9,080: mule shoe 2, one joint 31, nipple 2
      assert.deepStrictEqual(out[vs.id].map(({ r, top }) => [r.kind, top]), [['hangpack', 400], ['tubing', 406], ['nipple', 9045], ['tubing', 9047], ['muleshoe', 9078]]); assert.strictEqual(D.byString[vs.id].bot, fx.inside.bot);
      assert.deepStrictEqual([M.perfs.map((p) => [p.top_ft, p.bot_ft]), M.plugs[0].top_ft], [fx.perfs, fx.pbtd]);
      const q = plain(S.innerOf(M, vs.id)), cap = (d) => 0.000971426 * d * d, L0 = 9080 - 400, V = q.vol;
      assert.deepStrictEqual([q.hang.how, q.toTopPerf_ft, q.belowHost_ft, q.valves, q.fit.verdict, q.fit.unknown, q.fit.noOd.length], ['sealed', 9200 - 9080, 0, [], 'noSize', [], 3]);
      [[V.in_bbl, cap(1.61) * L0, 21.857], [V.ann_bbl, (cap(2.992) - cap(1.9)) * L0, 45.044], [V.above_bbl, cap(2.992) * (400 - 18), 3.322], [V.below_bbl, cap(2.992) * 40, 0.348], [V.metal_bbl, (cap(1.9) - cap(1.61)) * L0, 8.583], [V.host_bbl, cap(2.992) * (9120 - 18), 79.154]]
        .forEach(([got, want, printed], i) => { near(assert, got, want, 2e-4, 'volume ' + i); near(assert, got, printed, 6e-4, 'as in the plan ' + i); });
      near(assert, V.liquid_bbl, V.host_bbl - V.metal_bbl, 1e-9, 'liquid'); near(assert, V.liquid_bbl, 70.571, 6e-4, 'liquid as in the plan (17.8: the tubing hangs at ground level, 18 ft)');
      const f = plain(S.fitAt(M, vs.rows[1].id)); assert.strictEqual(f.verdict, 'passes'); near(assert, f.clearId_in, 2.75 - 1.9, 1e-9, 'pipe clearance');
      const ck = plain(S.checks(M, S.ctxOf(M))); assert.deepStrictEqual(ck.filter((c) => c.sev !== 'note'), [], 'notes only'); assert.deepStrictEqual(ck.filter((c) => /^INNER/.test(c.code)).map((c) => c.code), ['INNER_END']);
      const w = plain(S.wp.exportTo(M)); assert.ok(w.ok, JSON.stringify(w.error)); assert.ok(w.said.some((t) => /^The flow is up Velocity string/.test(t)), w.said.join(' '));
      // fits(): the string that is there, a new one named by its host, one that is too wide, and a well with two hosts
      const fit = (o) => plain(L.fits('velocity', M, o));
      assert.ok(fit({ sid: vs.id }).ok); assert.strictEqual(fit({ sid: tb.id, od_in: 1.9, bottom_ft: 9080, top_ft: 400 }).code, 'OVERLAP', 'a second one at the same depths');
      const M0 = plain(S.op.removeString(M, vs.id).M); assert.ok(plain(L.fits('velocity', M0, { sid: tb.id, od_in: 1.9, bottom_ft: 9080, top_ft: 400 })).ok, 'a new one in the tubing named');
      assert.ok(fit({ sid: vs.id }).notes.some((t) => /0\.85/.test(t) && !/not checked through/.test(t)), 'the clearance, every bore known: ' + fit({ sid: vs.id }).notes);
      assert.strictEqual(plain(L.fits('velocity', M0, { host: tb.id, od_in: 2.875, bottom_ft: 9080 })).code, 'TOO_WIDE'); assert.strictEqual(plain(L.fits('velocity', plain(L.SAMPLES.e5.build()), { od_in: 1.9 })).code, 'NO_TUBING', 'the dual well: say which string');
    },
  },
];
