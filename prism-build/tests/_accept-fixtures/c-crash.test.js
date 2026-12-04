// Fixture for accept-runner.test.js; FXC1 kills its process when ACCEPT_FIXTURE_CRASH=1 (a dead worker).
module.exports = [
  { name: 'FXC1 exits the process when asked', wp: 'WP0', opts: false, run(app, assert) { if (process.env.ACCEPT_FIXTURE_CRASH === '1') process.exit(7); assert.ok(true); } },
  { name: 'FXC2 after the crash point', wp: 'WP0', opts: false, run(app, assert) { assert.ok(true); } },
];
