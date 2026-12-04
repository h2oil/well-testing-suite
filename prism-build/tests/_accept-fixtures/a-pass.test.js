// Fixture for accept-runner.test.js (the runner's own --workers / --shard checks); not an app test.
module.exports = [
  { name: 'FXA1 passes', wp: 'WP0', opts: false, run(app, assert) { assert.strictEqual(1 + 1, 2); } },
  { name: 'FXA2 passes', wp: 'WP0', opts: false, run(app, assert) { assert.near(0.1 + 0.2, 0.3, 1e-12); } },
];
