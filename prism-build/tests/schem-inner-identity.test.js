// Section 19 of docs/WELL-SCHEMATIC-PLAN.md — a string inside the tubing: the gate for wells without one.
//
//   INN9  on every example well and every fixture model without a string inside another one: the drawing in both views and themes, the layout,
//         the depth probe, the codes, the statistics, the checks and the normal form are byte-identical to the hashes recorded from the sources
//         before the first edit of section 19 (tests/_schem-inner-base.js / .json). The strings sent to Well Performance are compared too; a model
//         listed in EXP_CHANGED sends another string on purpose (section 19.9: a work string is the path only when there is no other string)
'use strict';

const B = require('./_schem-inner-base.js');
const EXP_CHANGED = [];

module.exports = [
  {
    name: 'INN9 wells without a string inside the tubing: drawings, layout, probe, codes, statistics, checks, normal form and hand-off as before section 19',
    wp: 'WSB-INNER', opts: false,
    run(app, assert) {
      const E = B.load(), base = B.read(), names = Object.keys(base);
      assert.ok(names.length >= 60 && names.filter((k) => /^sample /.test(k)).length === 8, 'the eight examples and the fixture models (' + names.length + ')');
      const d = B.differences(E), exp = d.filter((x) => /: exp$/.test(x)).map((x) => x.replace(/: exp$/, ''));
      assert.deepStrictEqual(d.filter((x) => !/: exp$/.test(x)), [], 'no difference');
      assert.deepStrictEqual(exp, EXP_CHANGED, 'the hand-off changed exactly where it is meant to');
    },
  },
];
