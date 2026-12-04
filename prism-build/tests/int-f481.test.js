// 4.8.1 integration fix (found by the full acceptance gate): Well Performance case ids (49-calc-wp-cases.js _id) were the time in
// ms + a random number below 1,296, so cases made in the same millisecond could share an id and remove() then dropped both
// (wellperf-cases WCA1 failed about once in seven runs). IF1 makes 400 cases in a tight loop and needs 400 distinct ids
// (≈ 100 % collision on f1b386d, where most of them fall in a few milliseconds).
'use strict';

const S = require('./_wellperf-shapes');

module.exports = [
  {
    name: 'IF1 Well Performance case ids stay unique when many cases are made in the same millisecond; remove() drops exactly one',
    wp: 'WPINT481', opts: false,
    run(_a, assert, ctx) {
      const C = S.sharedApp(ctx).win.WTS_wp_cases;
      const ids = [];
      for (let i = 0; i < 400; i++) ids.push(C.make({ name: 'k' + i, scalars: { wp_pr: 1000 + i } }).case.id);
      assert.strictEqual(new Set(ids).size, 400, 'distinct ids: ' + new Set(ids).size + ' of 400');
      assert.ok(ids.every((id) => /^[A-Za-z0-9_-]{1,24}$/.test(id)), 'ids keep the stored id pattern');
      let L = [];
      for (let i = 0; i < 20; i++) L = C.add(L, C.make({ name: 'c' + i, scalars: { wp_pr: 1000 + i } }).case).list;
      assert.strictEqual(L.length, 20);
      assert.strictEqual(C.remove(L, L[0].id).list.length, 19, 'remove drops one case');
    },
  },
  {
    name: 'IF2 case ids: 1,000 cases with the clock held at one millisecond are all distinct (fixed-width sequence)',
    wp: 'WPINT481', opts: false,
    run(_a, assert, ctx) {
      const win = S.sharedApp(ctx).win, C = win.WTS_wp_cases, D = win.Date, keep = D.now;
      D.now = () => 1765000000000;
      try {
        const ids = [];
        for (let i = 0; i < 1000; i++) ids.push(C.make({ name: 'k' + i, scalars: { wp_pr: 1000 + i } }).case.id);
        assert.strictEqual(new Set(ids).size, 1000, 'distinct ids: ' + new Set(ids).size + ' of 1000');
        assert.ok(ids.every((id) => /^[A-Za-z0-9_-]{1,24}$/.test(id) && id.length <= 14), 'ids keep the stored id pattern, <= 14 chars');
      } finally { D.now = keep; }
    },
  },
];
