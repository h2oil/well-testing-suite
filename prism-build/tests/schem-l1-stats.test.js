// Release 6.0 Wave 1, lane L1 — Well Schematic Builder statistics, tally totals, fit verdicts, the tally joint by joint and the methods rows
// (49-calc-schem-checks.js and 49-calc-schem-model.js; docs/WELL-SCHEMATIC-PLAN.md section 14; frozen contract tests/_schem-shapes.js key L1).
// Every expected number is written by hand from the fixed wells of the fixture (FX.L1.stats: sums of weight × length and the terms of the
// capacities) or worked out below in a comment; capacities are evaluated through WTS_tubulars itself (never a copy of its constant).
//
//   ST1  the full statistics of the two fixed wells (plan section 4.2) at 8.6 ppg: keys, depths, counts, weights in air and buoyed
//        (steel 65.5 ppg), the smallest bore, tubing and annulus capacities, the lowest rating, the fit of the deepest packer; without a
//        fluid the buoyed weight is blank; a blank model; no NaN anywhere
//   ST2  totals per string: rows, joints, pups, tools, length, weights, rows without a weight, measured joints; refusals
//   ST3  fitAt: the five verdicts at the clearances worked out by hand (FIT_TIGHT_IN 0.125 in, the setting range), the casing it sits in,
//        plain words; Metric text has no imperial unit
//   ST4  the tally joint by joint: whole joints, the remainder flagged, measured joints as measured, an even share without a joint length,
//        one line for a single joint and for a tool; the cumulative length runs on
//   ST5  the WTS_methods rows: the three keys, status assumption, kind assumption, never a default, no register warning
'use strict';

const WP = 'WSB-L1';
const FX = require('./_schem-shapes.js');
const L1 = require('./_schem-l1.js');
const env = require('./_schem-env.js');
const { errors, plain, freeze } = env;

const X = FX.L1;
const FT = 0.3048;
const near = (assert, a, b, m) => {
  if (a === null || b === null) { assert.strictEqual(a, b, m); return; }
  assert.ok(typeof a === 'number' && Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(b)), m + ': ' + a + ' vs ' + b);
};

module.exports = [
  {
    name: 'ST1 the full statistics of the two fixed wells at 8.6 ppg: depths, counts, weights in air and buoyed, bore, capacities, rating, the fit of the deepest packer',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load({ all: true }), S = E.S, T = E.T;
      assert.deepStrictEqual(errors(E), []);
      const SX = X.stats;
      ['wellA', 'wellB'].forEach((w) => {
        const W = SX[w], u = W.unit === 'm' ? 1 / FT : 1, M = freeze(plain(FX.FIX[w]));
        const st = plain(S.stats(M, { fluid_ppg: SX.fluid_ppg }));
        assert.deepStrictEqual(Object.keys(st), FX.SHAPE.stats, w + ': the keys of plan section 4.2');
        near(assert, st.td, W.td * u, w + ' td'); near(assert, st.stringBot, W.stringBot * u, w + ' stringBot'); near(assert, st.deepestShoe, W.deepestShoe * u, w + ' deepestShoe');
        assert.strictEqual(st.tools, W.tools, w + ' tools'); assert.strictEqual(st.lines, W.lines); assert.strictEqual(st.checksOpen, W.checksOpen, w + ' checksOpen');
        assert.strictEqual(st.joints, W.joints, w + ' joints'); assert.strictEqual(st.pups, W.pups, w + ' pups'); near(assert, st.len_ft, W.len * u, w + ' length');
        const air = W.wt.reduce((a, [ppf, len]) => a + ppf * len * u, 0);
        near(assert, st.wtAir_lb, air, w + ' weight in air'); near(assert, st.wtBuoy_lb, air * (1 - SX.fluid_ppg / X.consts.STEEL_PPG), w + ' buoyed weight');
        assert.deepStrictEqual(Object.keys(st.minId), FX.SHAPE.statsMinId); near(assert, st.minId.in, W.minId[0], w + ' min ID'); assert.strictEqual(st.minId.rowId, W.minId[1]);
        near(assert, st.capTbg_bbl, W.capTbg.reduce((a, [id, len]) => a + T.capacity(id) * len * u, 0), w + ' tubing capacity');
        near(assert, st.capAnn_bbl, W.capAnn.reduce((a, [cid, od, len]) => a + T.annularCapacity(cid, od) * len * u, 0), w + ' annulus capacity');
        assert.deepStrictEqual(Object.keys(st.ratingMin), FX.SHAPE.statsRatingMin); assert.strictEqual(st.ratingMin.psi, W.ratingMin[0]); assert.strictEqual(st.ratingMin.rowId, W.ratingMin[1]);
        // the fit: the deepest packer; the same keys again for each packer in list
        assert.deepStrictEqual(Object.keys(st.fit), X.statsFit, w + ': fit keys');
        const F = W.fit;
        ['rowId', 'sid', 'casingSid', 'verdict'].forEach((k) => assert.strictEqual(st.fit[k], F[k], w + ' fit.' + k));
        ['setId_in', 'drift_in', 'od_in', 'clearDrift_in'].forEach((k) => near(assert, st.fit[k], F[k], w + ' fit.' + k));
        near(assert, st.fit.aboveShoe_ft, F.aboveShoe * u, w + ' above the shoe'); near(assert, st.fit.aboveTopPerf_ft, F.aboveTopPerf * u, w + ' above the top perforation');
        assert.strictEqual(st.fit.list.length, F.n, w + ': one entry per packer');
        assert.deepStrictEqual(Object.keys(st.fit.list[0]), X.statsFit.filter((k) => k !== 'list'));
        // the first keys of the fit are those of the wave-0 fixture (plan section 4.2)
        assert.deepStrictEqual(X.statsFit.slice(0, FX.SHAPE.statsFit.length), FX.SHAPE.statsFit);
        // no fluid: no buoyed weight; everything else the same
        const s0 = plain(S.stats(M));
        assert.strictEqual(s0.wtBuoy_lb, null, w + ': no fluid, no buoyed weight'); near(assert, s0.wtAir_lb, air, w + ' air without a fluid');
        Object.keys(st).forEach((k) => assert.ok(!(typeof st[k] === 'number' && !isFinite(st[k])), w + ' ' + k + ' is finite'));
        assert.ok(!/NaN|undefined/.test(JSON.stringify(st)), w + ': no NaN');
      });
      // a blank model: no depths, no counts that pretend; a model with no strings has nothing to check
      const b = plain(S.stats(S.blank()));
      assert.deepStrictEqual(Object.keys(b), FX.SHAPE.stats);
      assert.deepStrictEqual([b.td, b.stringBot, b.deepestShoe, b.checksOpen, b.wtAir_lb, b.wtBuoy_lb, b.capTbg_bbl, b.capAnn_bbl], [null, null, null, null, null, null, null, null]);
      assert.deepStrictEqual([b.tools, b.lines, b.joints, b.pups], [0, 0, 0, 0]);
      assert.deepStrictEqual(b.minId, { in: null, rowId: null }); assert.deepStrictEqual(b.ratingMin, { psi: null, rowId: null }); assert.strictEqual(b.fit.verdict, null);
      // a negative or non-number fluid is not used
      [-1, 'x', NaN].forEach((f) => assert.strictEqual(S.stats(plain(FX.FIX.wellA), { fluid_ppg: f }).wtBuoy_lb, null, 'fluid ' + f));
    },
  },
  {
    name: 'ST2 totals per string: rows, joints, pups, tools, length, weights in air and buoyed, rows without a weight, measured joints; refusals',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, M = freeze(plain(FX.FIX.wellA));
      // A-1 tubing s5: r12 tubing 310 (10 jts), r13 valve, r14 tubing 7130 (230), r15 sleeve, r16 tubing 62 (2), r17 packer, r18 tubing 62 (2),
      // r19 nipple, r20 pup, r21 guide → 10 rows, 4 runs = 244 joints, 1 pup, 5 tools; 9.3 lb/ft on the 7,564 ft of runs; 6 rows without a weight
      const t = plain(S.totals(M, 's5', { fluid_ppg: 8.6 }));
      assert.deepStrictEqual(Object.keys(t), X.totals);
      assert.deepStrictEqual([t.sid, t.rows, t.joints, t.pups, t.tools, t.noWeight, t.measured], ['s5', 10, 244, 1, 5, 6, 0]);
      near(assert, t.len_ft, 7594, 'length'); near(assert, t.wtAir_lb, 9.3 * 7564, 'air'); near(assert, t.wtBuoy_lb, 9.3 * 7564 * (1 - 8.6 / 65.5), 'buoyed');
      assert.strictEqual(t.fluid_ppg, 8.6); assert.strictEqual(t.steel_ppg, 65.5);
      // the production casing s3: a run of 7,998 ft at 47 lb/ft (200 joints) over a 2 ft float shoe without a weight
      const c = plain(S.totals(M, 's3'));
      assert.deepStrictEqual([c.rows, c.joints, c.pups, c.tools, c.noWeight], [2, 200, 0, 1, 1]); near(assert, c.wtAir_lb, 47 * 7998, 'casing in air'); assert.strictEqual(c.wtBuoy_lb, null, 'no fluid');
      // measured joints are counted; a string with no weight at all has no weight (never 0)
      const L = L1.load(), W = L1.build(L.S, { id: 'T', strings: [{ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35',
        rows: [['r2', 'pipe', 61, { lens_ft: [30, 31], count: 2 }], ['r3', 'packer', 6]] }] });
      W.strings[0].rows[0].wt_ppf = undefined; delete W.strings[0].rows[0].wt_ppf;
      const m = plain(L.S.totals(freeze(W), 's1'));
      assert.deepStrictEqual([m.rows, m.joints, m.measured, m.noWeight, m.wtAir_lb], [2, 2, 2, 2, null]);
      assert.strictEqual(S.totals(M, 's99'), null, 'an unknown string'); assert.strictEqual(S.totals(null, 's5'), null);
    },
  },
  {
    name: 'ST3 fitAt: the five verdicts at the clearances worked out by hand, the setting range, the casing it sits in, plain words; Metric text without imperial units',
    wp: WP, opts: false,
    run(app, assert) {
      const sc2 = L1.SCEN.filter((s) => s.id === 'SC2')[0];
      [L1.load({ metric: false, dc: false }), L1.load({ metric: true, dc: true })].forEach((E, mi) => {
        const S = E.S, metric = mi === 1;
        L1.FITS.forEach((f, i) => {
          const sc = JSON.parse(JSON.stringify(sc2)), row = sc.strings[1].rows[1];
          row[3] = {}; if (f.od !== null) row[3].od_in = f.od; if (f.opts) Object.assign(row[3], f.opts);
          const M = freeze(L1.build(S, sc)), r = plain(S.fitAt(M, 'r5'));
          const m = 'FITS[' + i + '] od ' + f.od + (metric ? ' (metric)' : '');
          assert.deepStrictEqual(Object.keys(r), X.fitAt, m + ': keys');
          assert.strictEqual(r.verdict, f.verdict, m + ': verdict'); assert.ok(X.verdicts.includes(r.verdict));
          if (f.clear === null) assert.strictEqual(r.clearDrift_in, null, m); else near(assert, r.clearDrift_in, f.clear, m + ' clearance against the drift');
          if (f.od !== null) near(assert, r.clearId_in, 8.681 - f.od, m + ' clearance against the ID');
          assert.strictEqual(r.rowId, 'r5'); assert.strictEqual(r.sid, 's3'); near(assert, r.setId_in, 8.681, m + ' set in 8.681 in');
          assert.ok(r.casing && r.casing.sid === 's1', m + ': in the production casing ' + JSON.stringify(r.casing));
          // the packer from 3,000 to 3,006 ft; the shoe at 8,000 ft: its bottom 4,994 ft above it (as A-1: 8,000 − 7,518 = 482); no perforation
          near(assert, r.aboveShoe_ft, 4994, m + ' above the shoe'); assert.strictEqual(r.aboveTopPerf_ft, null);
          // pass = the tightest bore on the way down to it (here the same casing; the open hole or a liner above would be named instead)
          assert.deepStrictEqual(r.pass, r.casing, m + ': the bore it has to pass');
          near(assert, r.casing.drift_in, 8.525, m + ' drift'); near(assert, r.casing.id_in, 8.681, m + ' ID'); assert.strictEqual(r.casing.open, false);
          assert.ok(typeof r.words === 'string' && r.words.length > 0 && typeof r.text === 'string' && r.text.length <= 300, m + ': words and text');
          assert.ok(!/NaN|undefined|null/.test(r.text), m + ': ' + r.text);
          if (metric) assert.ok(!/\d\s*(ft|in|psi)\b/.test(r.text), m + ': no imperial unit — ' + r.text);
          if (r.verdict !== 'noSize') assert.ok(/screening/i.test(r.text), m + ': a screening value says so — ' + r.text);
          if (f.opts) assert.deepStrictEqual(r.range, { min: f.opts.setMin_in, max: f.opts.setMax_in }, m + ': the range'); else assert.strictEqual(r.range, null);
        });
        // fitAt answers for a row that is not in a casing, and null for an unknown row
        assert.strictEqual(S.fitAt(L1.build(S, sc2), 'r99'), null);
        const bare = L1.build(S, { id: 'B', strings: [{ id: 's3', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35', rows: [['r4', 'pipe', 3000], ['r5', 'packer', 6, { od_in: 8 }]] }] });
        const r = plain(S.fitAt(bare, 'r5'));
        assert.strictEqual(r.casing, null, 'no casing around it'); assert.strictEqual(r.setId_in, null);
      });
    },
  },
  {
    name: 'ST4 the tally joint by joint: whole joints, the remainder flagged, measured joints, an even share without a joint length, one line for one joint and for a tool',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S;
      // one tubing string from the top: A 100 ft at 31 ft joints (3 joints: 31, 31, 38 — the last is the remainder), B measured 30 + 32,
      // C 93 ft = 3 whole joints, a packer 6 ft, D 50 ft in 2 joints without a joint length (25 + 25), E 20 ft = 1 short joint (≈ 1 jt)
      const M = L1.build(S, { id: 'J', strings: [{ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35',
        rows: [['r2', 'pipe', 100], ['r3', 'pipe', 62, { lens_ft: [30, 32], count: 2, grade: 'P110' }], ['r4', 'pipe', 93, { grade: 'N80' }], ['r5', 'packer', 6],
          ['r6', 'pipe', 50, { jt_ft: undefined, count: 2, grade: 'J55' }], ['r7', 'pipe', 20, { grade: 'C95' }]] }] });
      delete M.strings[0].rows[4].jt_ft;
      freeze(M);
      assert.deepStrictEqual(plain(S.normalize(M).fixes), [], 'a normal model');
      const T = plain(S.tally(M, 's1', { joints: true }));
      const want = [['r2', 1, 0, 31], ['r2', 2, 31, 31], ['r2', 3, 62, 38, true], ['r3', 1, 100, 30], ['r3', 2, 130, 32], ['r4', 1, 162, 31], ['r4', 2, 193, 31], ['r4', 3, 224, 31],
        ['r5', 0, 255, 6], ['r6', 1, 261, 25], ['r6', 2, 286, 25], ['r7', 0, 311, 20]];
      assert.strictEqual(T.length, want.length, 'lines: ' + T.map((x) => x.id + '.' + (x.j || 0)).join(' '));
      want.forEach(([id, j, top, len, rem], i) => {
        const x = T[i], m = id + ' joint ' + j;
        assert.strictEqual(x.id, id, m); assert.strictEqual(x.j || 0, j, m + ' number');
        near(assert, x.top, top, m + ' top'); near(assert, x.len, len, m + ' length'); near(assert, x.bot, top + len, m + ' bottom'); near(assert, x.cum, top + len, m + ' cumulative');
        assert.strictEqual(x.rem === true, !!rem, m + ' remainder flag');
      });
      // the joint text of a run: "≈" when the joints do not make up the length, "measured" for measured joints
      const R = plain(S.tally(M, 's1'));
      assert.deepStrictEqual(R.map((x) => x.jointsText), ['\u2248 3 jts', '2 jts measured', '3 jts', '', '2 jts', '\u2248 1 jt']);
      assert.strictEqual(R.length, 6, 'without joints: one line per row');
      assert.deepStrictEqual(plain(S.tally(M, 's9')), [], 'an unknown string');
    },
  },
  {
    name: 'ST5 the WTS_methods rows: three keys, status and kind assumption, never a default, no register warning (plan D8)',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load({ all: true }), Mt = E.win.WTS_methods;
      assert.ok(Mt && typeof Mt.list === 'function', 'the real register is loaded');
      const rows = plain(Mt.list()).filter((e) => /^schem\./.test(e.key));
      assert.deepStrictEqual(rows.map((e) => e.key).sort(), X.methods.concat('schem.inner_inject').sort());
      rows.forEach((e) => {
        assert.strictEqual(e.status, 'assumption', e.key); assert.strictEqual(e.kind, 'assumption', e.key); assert.strictEqual(e.isDefault, false, e.key);
        assert.strictEqual(e.module, 'schematic'); assert.ok(e.title.length <= 80 && /^Well schematic/.test(e.title), e.title);
        assert.ok(e.source && /screening/.test(e.note), e.key + ': says screening');
        assert.ok(require('fs').existsSync(require('path').join(__dirname, e.test)), e.key + ': its test file exists');
      });
      assert.deepStrictEqual(plain(Mt.warnings()).filter((w) => /schem/.test(w)), [], 'no warning for our rows');
    },
  },
];
