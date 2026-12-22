// Release 6.0 wave 1, lane L2 — string templates, fits() and casing layouts of WTS_schem_lib (docs/WELL-SCHEMATIC-PLAN.md sections 5 and
// 14 L2; lane fixture _schem-l2.js: the natural-flow string worked by hand, the land4 defaults, the wave-0 layout).
//
//   TL1  the template list: the thirteen of the plan and the rest, well-formed (role, kind, pipe entry, lines, needs, the dual pair)
//   TL2  natural flow worked by hand: Imperial rows and lengths, the valve on 500 ft; Metric on round metres (valve top on 150 m, 9.5 m
//        joints, the guide ending on 2,400 m); tools are placeholders, pipe takes the string's pipe or stays blank
//   TL3  every template in both systems at three depths: rows fill the string exactly, tools keep their lengths, rows are a normal model,
//        lines end at a tool of their kind; the wave-0 placement list agrees with the plan
//   TL4  options and refusals: mandrel count, zone length, guns from the planned interval, the mudline from the well's water depth,
//        TOO_SHORT / BAD_DEPTH / NO_STRING, rows() and plan() agree
//   TL5  fits(): the size against the innermost casing drift (screening by pipe body), two strings side by side, open hole, a tubing to
//        hang in, cased hole for guns, the depth, notes
//   TL6  casing layouts: at least six, defaults on round feet and round metres, outer → inner, pipe only from WTS_tubulars (an OD-only
//        conductor above 20"), grades from WTS_wp_integrity.GRADES, the order of depths checked
'use strict';

const WP = 'WSB-L2';
const FX = require('./_schem-shapes.js');
const L2 = require('./_schem-l2.js');
const { engines, FILES, plain } = require('./_schem-env.js');

const FT = 0.3048;
const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want);
const isPipe = (L, k) => !!(L.entry(k) && L.entry(k).pipe);
const sum = (rows) => rows.reduce((a, r) => a + r.len_ft, 0);
const tops = (rows, top) => { let d = top || 0; return rows.map((r) => { const t = d; d += r.len_ft; return t; }); };
// a model with one tubing string holding these rows (ids given), to see that the engine takes them as they are
function modelWith(S, rows, kind, pipe) {
  const M = plain(S.blank());
  let n = 2;
  M.strings.push({ id: 's1', role: 'tubing', kind: kind || 'tubing', name: 'String', top_ft: 0, pipe: pipe || { kind: '', od_in: null, id_in: null, wt_ppf: null, grade: '', conn: '', jt_ft: null },
    hole_in: null, toc_ft: null, rows: rows.map((r) => Object.assign({ id: 'r' + (n++) }, r)) });
  M.next = n;
  return M;
}
const P35 = { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', conn: '', jt_ft: 31 };

module.exports = [
  {
    name: 'TL1 the template list: the thirteen of the plan and the rest, each well-formed; the dual pair',
    wp: WP, opts: false,
    run(app, assert) {
      {
        // templateKeys(): a template behind a feature flag (the velocity string, plan D12) only while the flag is true, read at call time
        const E0 = engines(), L0 = E0.L, all0 = Object.keys(L0.TEMPLATES);
        assert.strictEqual(L0.TEMPLATES.velocity.feature, 'velocityTemplate');
        E0.win.WTS_schem = E0.win.WTS_schem || {}; const S0 = E0.win.WTS_schem, F0 = S0.FEATURES; S0.FEATURES = {};
        assert.deepStrictEqual(plain(L0.templateKeys()), all0.filter((k) => k !== 'velocity'), 'the velocity string hidden without its flag');
        S0.FEATURES = { velocityTemplate: true }; assert.deepStrictEqual(plain(L0.templateKeys()), all0, 'shown with the flag');
        S0.FEATURES = F0;
      }
      const L = engines({ files: ['40-calc-schem-lib.js'] }).L, T = L.TEMPLATES, ks = Object.keys(T);
      L2.TEMPLATES13.forEach((k) => assert.ok(T[k], 'template ' + k));
      assert.ok(ks.length >= 13 && ks.length <= 24, ks.length + ' templates');
      ks.forEach((k) => {
        const t = T[k];
        assert.strictEqual(t.key, k); assert.ok(t.name && t.desc && t.name.length <= 60, k + ' name');
        assert.strictEqual(t.role, 'tubing', k + ' is an inner string'); assert.ok(FX.SHAPE.enums.tubingKinds.includes(t.kind), k + ' kind ' + t.kind);
        assert.ok(['completion', 'lift', 'test', 'work'].includes(t.fam), k + ' family');
        assert.ok(isPipe(L, t.pipe), k + ': its pipe ' + t.pipe + ' is a pipe entry');
        assert.ok(typeof t.plan === 'function' && typeof t.rows === 'function' && t.needs && typeof t.needs === 'object' && Array.isArray(t.lines), k);
        t.lines.forEach((l) => assert.ok(FX.SHAPE.enums.lineKinds.includes(l.kind) && FX.SHAPE.enums.lineSide.includes(l.side) && l.ch >= 1 && l.name, k + ' line'));
        assert.ok(Array.isArray(t.items) && t.items.length >= 2, k + ': the wave-0 placement list');
        t.items.forEach((it) => assert.ok(L.entry(it.key) && !isPipe(L, it.key) && ['top', 'bottom'].includes(it.from) && it.at_ft >= 0, k + ' item ' + it.key));
      });
      assert.strictEqual(T.dual.pair, 'dualshort'); assert.strictEqual(T.dualshort.pair, 'dual');
      assert.deepStrictEqual([T.dual.kind, T.dualshort.kind], ['long', 'short']);
      ['tcp', 'ohtest', 'sro'].forEach((k) => assert.ok(T[k].kind === 'work' && T[k].fam === 'test', k + ' is a test string'));
      assert.strictEqual(T.velocity.pipe, 'ct', 'a velocity string is coiled tubing'); assert.strictEqual(T.velocity.needs.inTubing, true);
      assert.strictEqual(T.ohtest.needs.open, true); assert.strictEqual(T.tcp.needs.cased, true); assert.strictEqual(T.esp.needs.pump, true);
    },
  },
  {
    name: 'TL2 natural flow worked by hand: Imperial rows on 31 ft joints, the valve on 500 ft; Metric on round metres; placeholders and the string pipe',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), L = E.L, S = E.S, t = L.TEMPLATES.natflow;
      // no string: the example joint, blank pipe
      let p = plain(t.plan(null, null, { bottom_ft: L2.NATFLOW_FT.bottom, metric: false }));
      assert.ok(p.ok); assert.strictEqual(p.top_ft, 0); assert.strictEqual(p.bottom_ft, 8000);
      assert.deepStrictEqual(p.rows.map((r) => [r.kind, Math.round(r.len_ft * 1e9) / 1e9]), L2.NATFLOW_FT.rows, 'the rows worked by hand');
      const tp = tops(p.rows); p.rows.forEach((r, i) => { if (L2.NATFLOW_FT.tops[r.kind] !== undefined) near(assert, tp[i], L2.NATFLOW_FT.tops[r.kind], 1e-9, r.kind + ' top'); });
      p.rows.forEach((r) => {
        if (isPipe(L, r.kind)) { assert.strictEqual(r.kind, 'tubing'); ['od_in', 'id_in', 'wt_ppf', 'jt_ft', 'count'].forEach((f) => assert.ok(!(f in r), 'blank pipe: no ' + f)); return; }
        assert.strictEqual(r.lenNom, true, r.kind + ' is a placeholder'); assert.strictEqual(r.len_ft, L.entry(r.kind).len_ft); assert.strictEqual(r.name, L.entry(r.kind).name);
        ['od_in', 'id_in', 'rating_psi', 'sealBore_in'].forEach((f) => assert.ok(!(f in r), r.kind + ' has no ' + f + ' (D7)'));
      });
      assert.deepStrictEqual(p.lines, [{ kind: 'hyd', name: 'Control line', row: 3, side: 'L', ch: 1 }], 'the control line ends at the valve row');
      assert.ok(p.notes.some((n) => /no pipe size/.test(n)), 'says the pipe is blank');
      // on a string with its pipe: the pipe rows carry it, joints counted
      const M = modelWith(S, [Object.assign({ kind: 'tubing', name: 'Tubing', len_ft: 6000, count: 194 }, { od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 31 })], 'tubing', P35);
      p = plain(t.plan(M, 's1', { bottom_ft: 8000 }));
      assert.deepStrictEqual(p.rows.map((r) => [r.kind, Math.round(r.len_ft * 1e9) / 1e9]), L2.NATFLOW_FT.rows, 'the same rows with the string\u2019s 31 ft joint');
      p.rows.filter((r) => r.kind === 'tubing').forEach((r) => { assert.deepStrictEqual([r.od_in, r.id_in, r.wt_ppf, r.grade, r.jt_ft], [3.5, 2.992, 9.3, 'L80', 31]); assert.strictEqual(r.count, Math.max(1, Math.round(r.len_ft / 31))); });
      assert.ok(!p.notes.some((n) => /no pipe size/.test(n)));
      p = plain(t.plan(M, 's1', {})); near(assert, p.bottom_ft, 6000, 1e-9, 'no depth: the string\u2019s own bottom');
      // Metric: the valve top on 150 m, joints of 9.5 m, the guide ending on 2,400 m (no string: the metric example joint)
      p = plain(t.plan(null, null, { bottom_ft: L2.NATFLOW_M.bottom, metric: true }));
      assert.ok(p.ok); const tm = tops(p.rows), iv = p.rows.findIndex((r) => r.kind === 'sssv');
      near(assert, tm[iv], L2.NATFLOW_M.sssvTop, 1e-9, 'valve top on 150 m'); near(assert, sum(p.rows), L2.NATFLOW_M.bottom, 1e-9, 'the string ends on 2,400 m');
      const below = p.rows.slice(p.rows.findIndex((r) => r.kind === 'sleeve')).filter((r) => isPipe(L, r.kind));
      assert.strictEqual(below.length, 3); below.forEach((r) => near(assert, r.len_ft, L2.NATFLOW_M.joint, 1e-9, 'one 9.5 m joint'));
      p.rows.filter((r) => !isPipe(L, r.kind)).forEach((r) => assert.strictEqual(r.len_ft, L.entry(r.kind).len_ft, r.kind + ': tool lengths do not change with the units'));
      // the display system decides when o.metric is not given: the fmt module's metric()
      const Em = engines({ metric: true }); p = plain(Em.L.TEMPLATES.natflow.plan(null, null, { bottom_ft: L2.NATFLOW_M.bottom }));
      near(assert, tops(p.rows)[3], L2.NATFLOW_M.sssvTop, 1e-9, 'Metric display: metres');
    },
  },
  {
    name: 'TL3 every template in both systems at three depths: rows fill the string, tools keep their lengths, rows are normal, lines end at a tool of their kind',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), L = E.L, S = E.S;
      Object.keys(L.TEMPLATES).forEach((k) => {
        const t = L.TEMPLATES[k];
        [[false, [3000, 9000, 15000]], [true, [900 / FT, 2750 / FT, 4500 / FT]]].forEach(([metric, bots]) => bots.forEach((b) => {
          const tag = k + ' ' + (metric ? 'm' : 'ft') + ' ' + Math.round(b), p = plain(t.plan(null, null, { bottom_ft: b, metric }));
          assert.ok(p.ok, tag + ': ' + JSON.stringify(p.error));
          near(assert, sum(p.rows), b - p.top_ft, 1e-6, tag + ': rows fill the string');
          assert.strictEqual(p.bottom_ft, b);
          p.rows.forEach((r) => {
            assert.ok(L.entry(r.kind), tag + ': ' + r.kind + ' is an entry'); assert.ok(r.len_ft >= 1 - 1e-9, tag + ': ' + r.kind + ' length ' + r.len_ft);
            if (!isPipe(L, r.kind) && r.lenNom) assert.strictEqual(r.len_ft, L.entry(r.kind).len_ft, tag + ': ' + r.kind);
            assert.ok(!('id' in r), tag + ': rows carry no ids (the engine gives them)');
          });
          // the engine takes the rows as they are
          const M = modelWith(S, p.rows, t.kind), N = S.normalize(M);
          assert.deepStrictEqual(plain(N.fixes).map((f) => f.code), [], tag + ': a normal model');
          p.lines.forEach((l) => { const r = p.rows[l.row]; assert.ok(r && !isPipe(L, r.kind) && L.entry(r.kind).endOfLine === l.kind, tag + ': a ' + l.kind + ' line ends at ' + (r && r.kind)); });
        }));
        // the wave-0 placement list: from the top = the item's top; from the bottom = the gap below the item, at a 10,000 ft reference
        const p = plain(t.plan(null, null, { bottom_ft: 10000, metric: false })), tp = tops(p.rows), tools = p.rows.map((r, i) => [r, tp[i]]).filter(([r]) => !isPipe(L, r.kind));
        assert.strictEqual(t.items.length, tools.length, k + ': one item per tool');
        t.items.forEach((it, i) => {
          const [r, top] = tools[i]; assert.strictEqual(it.key, r.kind);
          near(assert, it.from === 'top' ? it.at_ft : 10000 - it.at_ft - r.len_ft, top, 1e-6, k + ' item ' + it.key);
        });
      });
    },
  },
  {
    name: 'TL4 options and refusals: mandrels, zone length, guns from the planned interval, mudline from the water depth; TOO_SHORT, BAD_DEPTH, NO_STRING',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), L = E.L, S = E.S, T = L.TEMPLATES, kinds = (p) => p.rows.map((r) => r.kind);
      const count = (p, k) => p.rows.filter((r) => r.kind === k).length;
      [[undefined, 6], [3, 3], [12, 12], [40, 12], [0, 1]].forEach(([n, want]) => assert.strictEqual(count(plain(T.gaslift.plan(null, null, { bottom_ft: 9000, mandrels: n })), 'spm'), want, 'mandrels ' + n));
      let p = plain(T.gaslift.plan(null, null, { bottom_ft: 9000 })), tp = tops(p.rows), m = p.rows.map((r, i) => r.kind === 'spm' ? tp[i] : null).filter((x) => x !== null);
      for (let i = 2; i < m.length; i++) assert.ok(m[i] - m[i - 1] < m[i - 1] - m[i - 2] + 1e-9, 'mandrel gaps close up with depth');
      assert.ok(p.notes.some((n) => /illustrative/.test(n)), 'the spacing is said to be illustrative (D8)');
      // two zones: the zone length between the upper valve and the lower packer
      p = plain(T.twozone.plan(null, null, { bottom_ft: 9000, zone_ft: 200 })); const ku = kinds(p), iu = ku.indexOf('icv');
      assert.strictEqual(p.rows[iu + 1].len_ft, 200); assert.strictEqual(ku[iu + 2], 'retpkr'); assert.strictEqual(ku[ku.length - 1], 'bullplug', 'the tail is closed below the lower valve'); assert.deepStrictEqual(p.lines.map((l) => l.kind), ['hyd', 'elec', 'hyd', 'hyd']);
      assert.strictEqual(plain(T.twozone.plan(null, null, { bottom_ft: 2750 / FT, metric: true })).rows[iu + 1].len_ft, 90 / FT, 'Metric default: 90 m');
      // guns: the planned interval of the well (else the deepest), the gun length from it, the bull plug below
      const W = plain(S.blank()); W.perfs.push({ id: 'p1', top_ft: 9100, bot_ft: 9140, spf: null, phase: null, status: 'open', name: '' }, { id: 'p2', top_ft: 9000, bot_ft: 9060, spf: null, phase: null, status: 'planned', name: '' });
      p = plain(T.tcp.plan(W, null, {})); const ig = kinds(p).indexOf('tcp'), gt = tops(p.rows)[ig];
      assert.deepStrictEqual([gt, p.rows[ig].len_ft, !!p.rows[ig].lenNom], [9000, 60, false], 'guns across the planned interval, length entered');
      assert.strictEqual(p.bottom_ft, 9060 + L.entry('bullplug').len_ft); assert.strictEqual(kinds(p).slice(-1)[0], 'bullplug');
      p = plain(T.tcp.plan(null, null, { gunTop_ft: 7000, gunBot_ft: 7025 })); assert.deepStrictEqual([tops(p.rows)[kinds(p).indexOf('tcp')], p.bottom_ft], [7000, 7026]);
      p = plain(T.tcp.plan(null, null, { bottom_ft: 9000 })); assert.strictEqual(p.rows[kinds(p).indexOf('tcp')].lenNom, true, 'no interval: a placeholder gun');
      assert.strictEqual(T.tcp.plan(null, null, {}).error.code, 'BAD_DEPTH', 'no interval and no depth');
      // subsea: the fluted hanger at the mudline = water depth + the datum elevation
      const O = plain(S.blank()); O.ref.water_ft = 1000; O.ref.elev_ft = 85;
      p = plain(T.subsea.plan(O, null, { bottom_ft: 9000 })); assert.strictEqual(tops(p.rows)[kinds(p).indexOf('fluted')], 1085, 'the fluted hanger lands at the mudline');
      assert.deepStrictEqual(kinds(p).slice(0, 6).filter((k) => !isPipe(L, k)), ['lubval', 'retval', 'sstt', 'fluted'], 'the landing string: lubricator, retainer, test tree, hanger');
      assert.strictEqual(tops(plain(T.subsea.plan(null, null, { bottom_ft: 9000, mudline_ft: 1500 })).rows)[5], 1500);
      // the pump strings: the cable ends at the motor; the rod pump says where the rods are
      p = plain(T.esp.plan(null, null, { bottom_ft: 6000 })); assert.strictEqual(p.rows[p.lines[0].row].kind, 'espmotor'); assert.strictEqual(p.lines[0].kind, 'elec');
      assert.ok(plain(T.rodpump.plan(null, null, { bottom_ft: 6000 })).notes.some((n) => /rods/.test(n)));
      assert.strictEqual(kinds(plain(T.velocity.plan(null, null, { bottom_ft: 9000 }))).filter((k) => isPipe(L, k))[0], 'ct');
      // dual: the short string's valve is staggered below the long string's
      const sv = (k) => tops(plain(T[k].plan(null, null, { bottom_ft: 9000 })).rows)[3];
      assert.ok(sv('dualshort') > sv('dual') + 6, 'the two valves are staggered');
      // refusals
      let r = plain(T.natflow.plan(null, null, { bottom_ft: 400 })); assert.strictEqual(r.ok, false); assert.strictEqual(r.error.code, 'TOO_SHORT');
      r = plain(T.natflow.plan(null, null, { bottom_ft: 560 })); assert.strictEqual(r.error.code, 'TOO_SHORT'); assert.ok(r.needed_ft > 560, 'says how long it needs');
      r = plain(T.esp.plan(null, null, { bottom_ft: 20 })); assert.strictEqual(r.error.code, 'TOO_SHORT');
      assert.strictEqual(T.natflow.plan(null, null, {}).error.code, 'BAD_DEPTH'); assert.strictEqual(T.natflow.plan(null, null, { bottom_ft: -5 }).error.code, 'BAD_DEPTH');
      assert.strictEqual(T.natflow.plan(W, 's9', { bottom_ft: 9000 }).error.code, 'NO_STRING');
      assert.strictEqual(T.natflow.rows(null, null, { bottom_ft: 400 }), null); assert.deepStrictEqual(plain(T.natflow.rows(null, null, { bottom_ft: 8000 })), plain(T.natflow.plan(null, null, { bottom_ft: 8000 })).rows);
      // a string top below the datum: the rows fill from that top
      const Mt = modelWith(S, [{ kind: 'tubing', name: 'Tubing', len_ft: 100 }]); Mt.strings[0].top_ft = 500;
      p = plain(T.natflow.plan(Mt, 's1', { bottom_ft: 9000 })); near(assert, sum(p.rows), 8500, 1e-9, 'from the string top'); assert.strictEqual(tops(p.rows, 500)[3], 1000, 'the valve 500 ft below the string top');
    },
  },
  {
    name: 'TL5 fits(): size against the innermost casing (pipe body, screening), side by side, open hole, a tubing to hang in, cased hole for guns, depth',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), L = E.L, S = E.S, A = plain(L.SAMPLES.a1.build()), B = plain(L.SAMPLES.b2.build());
      const f = (t, M, o) => plain(L.fits(t, M, o));
      let r = f('natflow', A); assert.strictEqual(r.ok, true); assert.ok(r.notes.some((n) => /leaves .* drift of Production casing/.test(n) && /screening/.test(n)), JSON.stringify(r.notes));
      r = f('natflow', A, { od_in: 9 }); assert.deepStrictEqual([r.ok, r.code], [false, 'TOO_WIDE']); assert.ok(/drift of Production casing/.test(r.text) && /couplings are not checked/.test(r.text), r.text);
      r = f('natflow', A, { od_in: 5.5, bottom_ft: 9000 }); assert.deepStrictEqual([r.ok, r.code], [true, ''], 'below the liner top the liner is the casing: 5-1/2 passes its 6.059 in drift');
      r = f('natflow', A, { od_in: 6.5, bottom_ft: 9000 }); assert.strictEqual(r.code, 'TOO_WIDE'); assert.ok(/Liner/.test(r.text), 'the liner is the innermost casing there');
      r = f(L.TEMPLATES.natflow, A); assert.strictEqual(r.ok, true, 'a template object works too');
      // two strings side by side: the long and the short string's pipe bodies
      r = f('dual', A); assert.strictEqual(r.ok, true); assert.ok(r.notes.some((n) => /Two strings side by side/.test(n)));
      r = f('dual', A, { od2_in: 5.5 }); assert.strictEqual(r.code, 'TOO_WIDE', '3-1/2 + 5-1/2 is wider than the 8.525 in drift');
      // open hole
      assert.strictEqual(f('ohtest', B).code, 'NO_OPEN_HOLE'); assert.strictEqual(f('ohtest', A).code, 'NOT_OPEN', 'the tubing ends inside the casing');
      r = f('ohtest', A, { bottom_ft: 10300 }); assert.strictEqual(r.ok, true); assert.ok(r.notes.some((n) => /below the casing/.test(n)));
      // a velocity string needs a tubing to hang in; its body against that tubing's drift
      const C = plain(S.blank()); C.strings = A.strings.filter((s) => s.role === 'casing');
      assert.strictEqual(f('velocity', C).code, 'NO_TUBING');
      r = f('velocity', A); assert.strictEqual(r.ok, true); assert.ok(r.notes.some((n) => /No size for the velocity string/.test(n)));
      r = f('velocity', A, { od_in: 1.5 }); assert.strictEqual(r.ok, true); assert.ok(r.notes.some((n) => /Inside Tubing/.test(n)));
      assert.strictEqual(f('velocity', A, { od_in: 3 }).code, 'TOO_WIDE', '3 in does not pass a 3-1/2 tubing');
      // guns in a cased hole only
      assert.strictEqual(f('tcp', A, { bottom_ft: 10300 }).code, 'NOT_CASED'); assert.strictEqual(f('tcp', A, { bottom_ft: 9950 }).ok, true);
      // a subsea test string: refused on a land well (verify V-L2-7), a note when offshore without a water depth, fine with a mudline
      r = f('subsea', A); assert.deepStrictEqual([r.ok, r.code], [false, 'NOT_OFFSHORE']);
      assert.strictEqual(f('subsea', A, { mudline_ft: 400 }).ok, true, 'a mudline given');
      const Ao = plain(A); Ao.ref.offshore = true; Ao.ref.water_ft = null; r = f('subsea', Ao); assert.strictEqual(r.ok, true); assert.ok(r.notes.some((n) => /No water depth/.test(n)));
      // a string bottom below the well (the deepest shoe or the open hole): TOO_DEEP (verify V-L2-7)
      r = f('natflow', A, { bottom_ft: 20000 }); assert.deepStrictEqual([r.ok, r.code], [false, 'TOO_DEEP']); assert.ok(/below the well/.test(r.text), r.text);
      assert.strictEqual(f('ohtest', A, { bottom_ft: 10401 }).code, 'TOO_DEEP', 'below the open hole TD');
      // notes: the pump OD, no casing yet
      assert.ok(f('esp', A).notes.some((n) => /pump OD is not entered/.test(n)));
      r = f('natflow', plain(S.blank())); assert.strictEqual(r.ok, true); assert.ok(r.notes.some((n) => /No casing yet/.test(n)));
      // the depth: the template must fit the string
      assert.strictEqual(f('natflow', A, { bottom_ft: 300 }).code, 'TOO_SHORT');
      assert.strictEqual(f('nope', A).code, 'BAD_KIND'); assert.strictEqual(f('toString', A).code, 'BAD_KIND'); assert.strictEqual(f(null, A).code, 'BAD_KIND');
      // fits never changes the model
      const before = JSON.stringify(A); f('natflow', A, { od_in: 9 }); f('tcp', A, { bottom_ft: 9950 }); assert.strictEqual(JSON.stringify(A), before);
    },
  },
  {
    name: 'TL6 casing layouts: at least six, round defaults in both systems, outer → inner, pipe from WTS_tubulars only, grades from the grade table, depth order checked',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: FILES.concat(['49-calc-wp-integrity.js']) }), L = E.L, S = E.S, T = E.T, G = E.win.WTS_wp_integrity.GRADES, ks = Object.keys(L.LAYOUTS);
      assert.ok(ks.length >= 6, ks.length + ' layouts'); assert.ok(L.LAYOUTS.land4 && L.LAYOUTS.land3, 'the wave-0 layout key stays');
      ks.forEach((k) => {
        const lay = L.LAYOUTS[k];
        assert.strictEqual(lay.key, k); assert.ok(lay.name && lay.desc, k);
        lay.inputs.forEach((i) => { assert.ok(/_ft$/.test(i.k) && i.label, k + ' input ' + i.k); assert.strictEqual(i.ft % 10, 0, k + ' ' + i.k + ': round feet'); assert.strictEqual(i.m % 5, 0, k + ' ' + i.k + ': round metres'); });
        [false, true].forEach((metric) => {
          const b = plain(lay.build({ metric })), tag = k + (metric ? ' metric' : ' imperial');
          assert.ok(b.ok, tag + ': ' + JSON.stringify(b.error)); assert.ok(b.notes.some((n) => /example input/.test(n)), tag + ': says the depths are example input (D8)');
          // a float shoe only in the deepest string and never above an open hole (that shoe track is drilled out)
          const deep = Math.max(...b.strings.map((s) => s.shoe_ft));
          b.strings.forEach((s) => { if (s.float) assert.ok(s.shoe_ft === deep && !b.openHole, tag + ' ' + s.name + ': float shoe only in the deepest string, none above an open hole'); });
          b.strings.forEach((s, i) => {
            const st = tag + ' ' + s.name;
            if (metric) [s.top_ft, s.shoe_ft, s.toc_ft].forEach((v) => { if (v !== null) near(assert, Math.round(v * FT), v * FT, 1e-6, st + ': on round metres'); });
            else [s.top_ft, s.shoe_ft, s.toc_ft].forEach((v) => { if (v !== null) assert.strictEqual(v % 10, 0, st + ': on round feet'); });
            near(assert, s.jt_ft, metric ? 12 / FT : 40, 1e-9, st + ' joint');
            assert.ok(s.top_ft < s.shoe_ft, st + ': top above shoe'); if (s.toc_ft !== null) assert.ok(s.toc_ft >= 0 && s.toc_ft < s.shoe_ft, st + ' cement top');
            if (s.hole_in !== null) assert.ok(s.hole_in > s.od_in, st + ': the hole is larger than the pipe');
            if (i > 0 && s.kind !== 'tieback') assert.ok(s.od_in < b.strings[i - 1].od_in, st + ': inside the string before it');
            assert.ok(FX.SHAPE.enums.casingKinds.includes(s.kind), st + ' kind');
            if (s.od_in > 20) {
              assert.deepStrictEqual([s.wt_ppf, s.id_in, s.drift_in, s.grade], [null, null, null, ''], st + ': an OD-only conductor');
              assert.ok(b.notes.some((n) => /larger than 20/.test(n)), st + ' note');
            } else {
              const sp = plain(L.pipeSpec(s.od_in, s.wt_ppf, s.type)); assert.ok(sp && sp.key, st + ': a pipe-table row');
              const row = T.find(sp.key); assert.deepStrictEqual([s.id_in, s.drift_in], [row.id, row.drift], st + ': bore and drift from the table');
              assert.ok(Object.prototype.hasOwnProperty.call(G, s.grade), st + ': grade ' + s.grade);
            }
          });
        });
        // the depths must stand in order
        const first = lay.inputs[0].k, last = lay.inputs[lay.inputs.length - 1].k;
        assert.strictEqual(lay.build({ metric: false, [first]: lay.inputs[1].ft + 10 }).error.code, 'BAD_ORDER', k + ': a shoe below the next one');
        assert.strictEqual(lay.build({ metric: false, [last]: 0 }).error.code, 'BAD_DEPTH', k + ': a zero depth');
        assert.strictEqual(lay.build({ metric: false, [first]: NaN }).error.code, 'BAD_DEPTH');
      });
      // land4: the wave-0 defaults, given depths, the Metric defaults
      const d = L2.LAYOUT_DEFAULTS.land4;
      let b = plain(L.LAYOUTS.land4.build({ metric: false }));
      assert.deepStrictEqual(b.strings.map((s) => s.shoe_ft), [d.imperial.cond_ft, d.imperial.surf_ft, d.imperial.prod_ft, d.imperial.lshoe_ft]); assert.strictEqual(b.strings[3].top_ft, d.imperial.ltop_ft);
      assert.deepStrictEqual(b.strings.map((s) => [s.od_in, s.id_in, s.top_ft, s.shoe_ft, s.hole_in, s.toc_ft]), L2.LAND4_W0, 'the wave-0 layout');
      b = plain(L.LAYOUTS.land4.build({ metric: true }));
      assert.deepStrictEqual(b.strings.map((s) => Math.round(s.shoe_ft * FT * 1e6) / 1e6), [d.metric_m.cond_ft, d.metric_m.surf_ft, d.metric_m.prod_ft, d.metric_m.lshoe_ft]);
      b = plain(L.LAYOUTS.land4.build({ metric: false, prod_ft: 9000, lshoe_ft: 11000 })); assert.deepStrictEqual([b.strings[2].shoe_ft, b.strings[2].toc_ft, b.strings[3].shoe_ft], [9000, 6500, 11000]);
      // open-hole layouts carry the hole below the last shoe; the slotted liner is its own pipe entry
      assert.deepStrictEqual(plain(L.LAYOUTS.barefoot.build({ metric: false })).openHole, { dia_in: 8.5, td_ft: 8500 });
      const sl = plain(L.LAYOUTS.slotted.build({ metric: false })); assert.strictEqual(sl.strings[3].pipe, 'slotliner'); assert.ok(sl.openHole.td_ft > sl.strings[2].shoe_ft);
      // the engine takes every layout whose pipe has table rows (an OD-only conductor needs the wave-1 engine)
      ks.filter((k) => !plain(L.LAYOUTS[k].build({ metric: false })).strings.some((s) => s.od_in > 20)).forEach((k) => {
        const r = plain(S.op.applyLayout(plain(S.blank()), k)); assert.ok(r.ok, k + ': ' + JSON.stringify(r.error));
      });
      // a units layer in Metric: the defaults follow the display
      const Em = engines({ metric: true }); near(assert, plain(Em.L.LAYOUTS.land4.build({})).strings[2].shoe_ft * FT, 2450, 1e-9, 'Metric display: round metres');
      // the default strings read the pipe table when read, not at load: the library loads before the pipe table in Round 9 (verify V-L2-4)
      const Eo = engines({ files: ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js'] }), s13 = plain(Eo.L.LAYOUTS.land4.strings)[1];
      assert.ok(s13.id_in > 0 && s13.drift_in > 0, 'the default strings carry the bore and drift: ' + JSON.stringify(s13));
      assert.deepStrictEqual(plain(Eo.L.LAYOUTS.land4.strings), plain(Eo.L.LAYOUTS.land4.build({ metric: false }).strings));
    },
  },
];
