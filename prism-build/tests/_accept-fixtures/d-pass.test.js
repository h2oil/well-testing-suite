// Fixture for accept-runner.test.js.
module.exports = [
  { name: 'FXD1 passes', wp: 'WP1', integration: true, opts: false, run(app, assert) { assert.ok(true); } },
  { name: 'FXD2 passes', wp: 'WP1', opts: false, run(app, assert) { console.log('stray line from FXD2'); assert.ok(true); } },
];
