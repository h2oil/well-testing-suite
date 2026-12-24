// Release 6.1, lane L1 (docs/V61-PLAN.md section 6): typed lines and pasted tables of the Well Schematic Builder
// (prism-build/49-calc-schem-cmd.js, 49-calc-schem-ui-tally.js). Judge of every form: right, asked with the named words, or refused; never silent.
//
//   IN1  1.1  forced joint lists and formation tops of the table generator: nothing is stored wrong in silence
'use strict';

const WP = 'WSB-61L1';

module.exports = [
  { name: 'IN1 forced joint lists and formation tops of the generator: never silent', wp: WP, run(app, assert) {
    const G = require('./_schem-gen-tables.js');
    ['joints', 'tops'].forEach((kind) => { for (let i = 0; i < 80; i++) { const c = G.make(9300001 + i, { kind }), r = G.judge(app, c); assert.ok(c.kind === kind && r.outcome !== 'silent' && r.outcome !== 'dropped' && r.outcome !== 'crash', kind + ' ' + c.seed + ': ' + r.outcome + ' ' + JSON.stringify(r.diffs.slice(0, 2))); } });
  } }
];
