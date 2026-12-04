// Fixture for accept-runner.test.js; FXB2 fails on purpose.
module.exports = [
  { name: 'FXB1 passes', wp: 'WP0', opts: false, run(app, assert) { assert.ok(true); } },
  { name: 'FXB2 fails on purpose', wp: 'WP0', opts: false, run(app, assert) { assert.strictEqual(1, 2, 'deliberate'); } },
];
