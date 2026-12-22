// prism-build/tests/schem-l5-review.test.js — Well Schematic Builder, lane L5 (wave 1): the fixes of the lane review (L5V-1 … L5V-8).
// docs/WELL-SCHEMATIC-PLAN.md sections 8 and 14 L5. The phrase cases of the fixes are in tests/_schem-l5.js (L5-M44 … M56, L5-C16 …,
// L5-R27 / R28, L5-P33, L5-F34 … F37, L5-T20 / T21); these are the checks that need a set-up of their own.
//   L5R1  grades come from WTS_wp_integrity.GRADES when it is loaded (plan D7): a typed grade outside it is kept as text with a note; the
//         tally reader takes a grade from an item name only when it is in the table ("Nipple X25" keeps X25 in its name)
//   L5R2  describe round trip to 1e-10: every sample, described in Imperial and in Metric (both 1,5 settings), rebuilds every length,
//         depth and size to 1e-10 relative (a well built in metres and described in feet keeps its digits)
//   L5R3  a singular name with several matches asks for every verb that takes rows; the question offers the plural; a plural acts on all
'use strict';

const WP = 'WSB-L5';
const FX = require('./_schem-shapes.js');
const L5 = require('./_schem-l5.js');
const env = require('./_schem-env.js');
const { engines, plain, freeze, canon, errors } = env;

const near = (a, b, tol) => typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= tol * Math.max(1, Math.abs(b));
function nums(M, path, out) {
  if (typeof M === 'number') { out.push([path, M]); return out; }
  if (Array.isArray(M)) { M.forEach((x, i) => nums(x, path + '.' + i, out)); return out; }
  if (M && typeof M === 'object') Object.keys(M).sort().forEach((k) => { if (k !== 'id' && k !== 'next') nums(M[k], path + '.' + k, out); });
  return out;
}

module.exports = [
  {
    name: 'L5R1 grades from the grade table when it is loaded: a typed grade outside it is text with a note; the tally reader takes only table grades from a name',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), B = freeze(plain(FX.FIX.wellB));
      E.win.WTS_wp_integrity = { GRADES: { H40: 40000, J55: 55000, K55: 55000, N80: 80000, L80: 80000, C90: 90000, T95: 95000, C110: 110000, P110: 110000, Q125: 125000 } };
      try {
        let R = plain(E.C.plan(B, 'set grade of row 1 to Q999', { metric: true }));
        assert.ok(R.ok && R.lines.some((l) => l.kind === 'note' && /not in the grade table/.test(l.text)), 'Q999: kept, with a note: ' + R.lines.map((l) => l.text).join(' | '));
        assert.strictEqual(R.M2.strings[4].rows[0].grade, 'Q999', 'stored as typed');
        R = plain(E.C.plan(B, 'set grade of row 1 to L80', { metric: true }));
        assert.ok(R.ok && !R.lines.some((l) => /not in the grade table/.test(l.text)), 'L80: no note');
        let T = plain(E.C.readTable('Item;Length\nNipple X25;0.5\nTubing 3-1/2" 9.3# L80;100\nTubing J-55;10', { metric: true }));
        assert.ok(T.rows[0].row && T.rows[0].row.kind === 'nipple' && T.rows[0].row.grade === undefined && T.rows[0].row.name === 'Nipple X25', 'X25 is no grade, the name keeps it: ' + JSON.stringify(T.rows[0].row));
        assert.strictEqual(T.rows[1].row.grade, 'L80', 'L80 from the name');
        assert.strictEqual(T.rows[2].row.grade, 'J55', 'J-55 is J55');
        // a pipe spec: a grade of the table reads, a letter-and-digits word that is not one does not become a grade
        R = plain(E.C.plan(B, 'tubing to 2600 m, grade P110', { metric: true }));
        assert.ok(R.ok, 'P110 section');
      } finally { delete E.win.WTS_wp_integrity; }
      // without the table: the pattern, as before
      const R0 = plain(E.C.plan(B, 'set grade of row 1 to Q999', { metric: true }));
      assert.ok(R0.ok && !R0.lines.some((l) => /not in the grade table/.test(l.text)), 'no table: no note');
      assert.deepStrictEqual(errors(E), []);
    },
  },
  {
    name: 'L5R2 describe round trip to 1e-10: every sample, described in Imperial and in Metric (both 1,5 settings), rebuilds its numbers',
    wp: WP, opts: false,
    run(app, assert) {
      let n = 0;
      [false, true].forEach((m) => [false, true].forEach((dc) => {
        const E = engines({ metric: m, dc });
        Object.keys(E.L.SAMPLES || {}).forEach((k) => {
          const M0 = E.L.SAMPLES[k].build ? E.L.SAMPLES[k].build() : null;
          if (!M0) return;
          const M = freeze(plain(M0)), before = canon(M), what = k + (m ? ' metric' : ' imperial') + (dc ? ' 1,5' : '');
          const d = plain(E.C.describe(M, { metric: m }));
          assert.strictEqual(canon(M), before, what + ': unchanged');
          const R = plain(E.C.plan(freeze(plain(E.S.blank())), d.text, { metric: m }));
          assert.ok(R.ok && !R.ask, what + ': rebuilds');
          const a = nums(E.S.normalize(plain(M)).M.strings, 'strings', []), b = nums(R.M2.strings, 'strings', []);
          assert.strictEqual(a.length, b.length, what + ': the same numbers');
          a.forEach(([p, v], i) => assert.ok(near(b[i][1], v, 1e-10), what + ' ' + p + ': ' + v + ' vs ' + b[i][1]));
          ['perfs', 'plugs', 'forms', 'marks'].forEach((L) => {
            const x = nums(E.S.normalize(plain(M)).M[L], L, []), y = nums(R.M2[L], L, []);
            x.forEach(([p, v], i) => assert.ok(y[i] && near(y[i][1], v, 1e-10), what + ' ' + p + ': ' + v + ' vs ' + (y[i] && y[i][1])));
          });
          n++;
        });
      }));
      assert.ok(n >= 8, 'samples described: ' + n);
    },
  },
  {
    name: 'L5R3 a singular name with several matches asks for every verb that takes rows (the question offers the plural); a plural or "all" acts on all',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false, dc: false }), TWO = freeze(plain(L5.MODELS.TWO(E.S))), before = canon(TWO);
      ['delete the packer', 'remove packer', 'duplicate the packer', 'set od of the packer to 5.5 in', 'group the packer as tail', 'move the packer up',
       'close the packer', 'select the packer', 'move the packer to 6400 ft', 'control line to the packer', 'nipple 100 ft above the packer',
       'delete the packer and row 1', 'set note of the packer to x'].forEach((t) => {
        const R = plain(E.C.plan(TWO, t, { metric: false, pageCmds: ['select'] }));
        assert.ok(!R.ok && R.M2 === null && R.errors.some((e) => e.code === 'AMBIGUOUS'), t + ': a question: ' + R.lines.map((l) => l.text).join(' | '));
      });
      const R = plain(E.C.plan(TWO, 'delete the packer', { metric: false }));
      assert.ok(/all packers/.test(R.lines[0].text) && /row 2/.test(R.lines[0].text) && /row 6/.test(R.lines[0].text), 'the candidates and the plural: ' + R.lines[0].text);
      [['delete the packers', 0], ['delete all packers', 0], ['delete every packer', 0], ['delete all of the packers', 0], ['delete the second packer', 1], ['delete packer 1', 1]].forEach(([t, left]) => {
        const Q = plain(E.C.plan(TWO, t, { metric: false }));
        assert.ok(Q.ok, t + ': ok');
        assert.strictEqual(Q.M2.strings[0].rows.filter((r) => r.kind === 'packer').length, left, t + ': packers left');
      });
      // one match: the singular acts at once
      const one = plain(E.C.plan(TWO, 'delete the sleeve', { metric: false }));
      assert.ok(one.ok && !one.M2.strings[0].rows.some((r) => r.kind === 'sleeve'), 'one sleeve: deleted');
      assert.strictEqual(canon(TWO), before, 'the model given never changes');
      assert.deepStrictEqual(errors(E), []);
    },
  },
];
