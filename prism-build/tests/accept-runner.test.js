// accept-runner.test.js — the acceptance runner's own --workers / --shard options (4.7, lane ci; audit health-02 / health-03).
//   AR1  --shard i/n --list: the n shards of the fixture set are disjoint, each non-empty, and their union is the full list
//   AR2  --shard over the real tests/ directory (4 shards): disjoint, union = the full --integration list
//   AR3  --workers 2: same PASS / FAIL lines in the serial order, same per-WP summary and final count, exit 1 on a failure
//   AR4  --workers 2: a worker that dies (process.exit in a test) fails every unreported test of its file, exit 1
//   AR5  bad --workers / --shard values exit 2; --workers on an all-pass selection exits 0
// The fixtures (tests/_accept-fixtures/*.test.js) never load an app; the runner is started with --tests-dir.
'use strict';
const path = require('path');
const { spawnSync } = require('child_process');

const WP = 'WP0';
const RUNNER = path.join(__dirname, '..', 'accept-test.js');
const FIX = path.join(__dirname, '_accept-fixtures');

function runner(args, env) {
  const r = spawnSync(process.execPath, [RUNNER].concat(args), { encoding: 'utf8', env: Object.assign({}, process.env, env || {}), timeout: 120000 });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}
const fixture = (args, env) => runner(['--html', '--tests-dir', FIX, '--grep', '^FX'].concat(args), env);
const listLines = (out) => out.split('\n').filter((l) => / :: /.test(l));
// PASS / FAIL result lines without the timing suffix
const resultLines = (out) => out.split('\n').filter((l) => /^(PASS|FAIL)  /.test(l)).map((l) => l.replace(/\s+\(\d+ ms\)$/, ''));
const summary = (out) => { const i = out.indexOf('\nPer-WP summary'); return i < 0 ? '' : out.slice(i).replace(/\nSlowest files[\s\S]*?\n\n/, '\n').replace(/\(\d+(\.\d+)? s\)/, '(t)'); };

function checkShards(assert, base, n, what) {
  const full = listLines(base(['--integration', '--list']).out);
  assert.ok(full.length > 0, what + ': full list is empty');
  const seen = new Set();
  for (let i = 1; i <= n; i++) {
    const part = listLines(base(['--integration', '--list', '--shard', i + '/' + n]).out);
    assert.ok(part.length > 0, what + ': shard ' + i + '/' + n + ' is empty');
    for (const l of part) { assert.ok(!seen.has(l), what + ': in two shards: ' + l); seen.add(l); }
  }
  assert.strictEqual(seen.size, full.length, what + ': the shards do not cover the full list');
  for (const l of full) assert.ok(seen.has(l), what + ': missing from every shard: ' + l);
}

module.exports = [
  {
    name: 'AR1 --shard i/n --list: fixture shards are disjoint, non-empty and cover the full list',
    wp: WP, opts: false,
    run(app, assert) { checkShards(assert, fixture, 3, 'fixtures'); checkShards(assert, fixture, 2, 'fixtures'); },
  },
  {
    name: 'AR2 --shard i/4 over the real tests/ directory: disjoint and complete (the CI matrix)',
    wp: WP, opts: false,
    run(app, assert) { checkShards(assert, (a) => runner(['--html'].concat(a)), 4, 'tests/'); },
  },
  {
    name: 'AR3 --workers 2 gives the serial result lines, order and summary; exit 1 on a failing test',
    wp: WP, opts: false,
    run(app, assert) {
      const s = fixture(['--integration']), w = fixture(['--integration', '--workers', '2']);
      assert.strictEqual(s.code, 1, 'serial exit code');
      assert.strictEqual(w.code, 1, 'workers exit code');
      assert.deepStrictEqual(resultLines(w.out), resultLines(s.out), 'result lines and their order');
      assert.strictEqual(resultLines(w.out).length, 8);
      assert.strictEqual(summary(w.out), summary(s.out), 'per-WP summary and final line');
      assert.includes(w.out, '[FAIL] 1 of 8 failed');
      assert.includes(w.out, 'Slowest files');
      assert.includes(w.out, 'deliberate', 'failure detail of FXB2 printed');
    },
  },
  {
    name: 'AR4 --workers 2: a dead worker fails the unreported tests of its file (exit 1)',
    wp: WP, opts: false,
    run(app, assert) {
      const w = fixture(['--workers', '2'], { ACCEPT_FIXTURE_CRASH: '1' });
      assert.strictEqual(w.code, 1);
      assert.match(w.out, /FAIL  WP0   FXC1 exits the process when asked  \(no result: worker exited \(code 7\)/);
      assert.match(w.out, /FAIL  WP0   FXC2 after the crash point  \(no result: worker exited \(code 7\)/);
      assert.includes(w.out, '[FAIL] 3 of 7 failed');
    },
  },
  {
    name: 'AR5 bad --workers / --shard values exit 2; an all-pass selection with --workers exits 0',
    wp: WP, opts: false,
    run(app, assert) {
      for (const a of [['--workers', '0'], ['--workers', '9'], ['--workers', 'x'], ['--shard', '0/4'], ['--shard', '5/4'], ['--shard', '2'], ['--timings-out', 'x.json']]) {
        const r = fixture(a.concat(['--list']));
        assert.strictEqual(r.code, 2, a.join(' ') + ' → exit ' + r.code);
      }
      const ok = fixture(['--workers', '2', '--file', 'a-pass']);
      assert.strictEqual(ok.code, 0, ok.out);
      assert.includes(ok.out, '[ok] all 2 acceptance tests passed');
    },
  },
];
