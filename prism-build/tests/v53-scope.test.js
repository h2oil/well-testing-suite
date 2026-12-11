// Release 5.3 Wave 0 — scope of the project fluid list wts_rheo_fluids (docs/V5X-PLAN.md §5.3.2 "Fluid list scope", §5.3.9 item 3, XR-4).
//
//   VS1 wts_rheo_fluids is a JOB key (29-multiwell JOB_KEYS): a new well and a well switch keep the list where every page reads it; the
//       5.2 tip (29-multiwell.js at c77ca82) would park it with the first well (the check bites).
//   VS2 project save / open: the list travels once, at the job level of the payload (never inside a parked well), and comes back on open.
//   VS3 a pre-5.3 project (no wts_rheo_fluids key) opens into exactly the storage the 5.2 tip gives for the same file (identity).
'use strict';

const path = require('path');
const fs = require('fs');

const WP = 'V53W0';
const KEY = 'wts_rheo_fluids';
const J = (o) => JSON.parse(JSON.stringify(o));
const LIST = [{ id: 'f1', name: 'Mud A', model: 'hb', readings: { r600: 56, r300: 34, r200: 26, r100: 17, r6: 4, r3: 3 }, ppg: 10, t_F: 120, at: 1 }];
// The 5.2 tip copies (c77ca82) are frozen in tests/_v53-frozen/ (never edit) so a shallow CI checkout runs this file too.
const at52 = (f) => fs.readFileSync(path.join(__dirname, '_v53-frozen', f.replace(/\.js$/, '-v52.js')), 'utf8');
function dump(st) { const o = {}; for (let i = 0; i < st.length; i++) { const k = st.key(i); o[k] = st.getItem(k); } return o; }

module.exports = [
  {
    name: 'VS1 wts_rheo_fluids is project-wide: a new well and a well switch keep it (the 5.2 tip would park it per well)',
    wp: WP,
    run(app, assert, ctx) {
      const W = app.win;
      assert.ok(!W.WTS_wells._isWellKey(KEY), 'not a well key');
      app.storage.setItem(KEY, JSON.stringify(LIST));
      const c = W.WTS_wells.create('B'); app.flush(100);
      assert.ok(c.ok, 'well B created');
      assert.deepStrictEqual(JSON.parse(app.storage.getItem(KEY)), LIST, 'the new well sees the list');
      W.WTS_wells.switchTo(W.WTS_wells.list()[0].id); app.flush(100);
      assert.deepStrictEqual(JSON.parse(app.storage.getItem(KEY)), LIST, 'a switch back keeps it');
      // the check bites: with the 5.2 JOB_KEYS the key is a well key and a new well starts without it
      const b = ctx.loadApp({ sourceOverrides: { '29-multiwell.js': at52('29-multiwell.js') }, silentBuild: true });
      try {
        assert.ok(b.win.WTS_wells._isWellKey(KEY), '5.2 tip: a well key');
        b.storage.setItem(KEY, JSON.stringify(LIST));
        b.win.WTS_wells.create('B'); b.flush(100);
        assert.strictEqual(b.storage.getItem(KEY), null, '5.2 tip: the new well starts without it');
      } finally { if (b.dispose) b.dispose(); }
    },
  },
  {
    name: 'VS2 project save / open: the list travels once at the job level and comes back',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      app.storage.setItem(KEY, JSON.stringify(LIST));
      W.WTS_wells.create('B'); app.flush(100);
      const pay = J(W.WTS_project._buildPayload());
      assert.strictEqual(JSON.stringify(pay).split(KEY).length - 1, 1, 'one copy in the project file');
      assert.ok(pay.modules && pay.modules.storage && pay.modules.storage.keys && KEY in pay.modules.storage.keys, 'at modules.storage.keys (job level)');
      app.storage.removeItem(KEY);
      W.WTS_project.loadFromObject(app.toWin(pay)); app.flush(100);
      assert.deepStrictEqual(JSON.parse(app.storage.getItem(KEY)), LIST, 'restored on open');
      W.WTS_wells.switchTo(W.WTS_wells.list()[0].id); app.flush(100);
      assert.deepStrictEqual(JSON.parse(app.storage.getItem(KEY)), LIST, 'and kept on a switch after the open');
    },
  },
  {
    name: 'VS3 a pre-5.3 project without the key opens into the same storage as on the 5.2 tip (identity)',
    wp: WP,
    run(app, assert, ctx) {
      const W = app.win;
      app.hook.nav('wellkill'); app.flush(100); app.hook.nav('complfluids'); app.flush(100); app.hook.nav('home'); app.flush(20);
      W.WTS_wells.create('B'); app.flush(100);
      const pay = J(W.WTS_project._buildPayload());
      assert.ok(JSON.stringify(pay).indexOf(KEY) === -1, 'the project has no fluid list');
      const open = (a) => { try { a.win.WTS_project.loadFromObject(a.toWin(pay)); a.flush(200); return dump(a.storage); } finally { if (a.dispose) a.dispose(); } };
      const now = open(ctx.loadApp({ fromSources: true }));
      const tip = open(ctx.loadApp({ sourceOverrides: { '29-multiwell.js': at52('29-multiwell.js'), '22-units.js': at52('22-units.js') }, silentBuild: true }));
      assert.ok(!(KEY in now), 'no key appears');
      assert.deepStrictEqual(Object.keys(now).sort(), Object.keys(tip).sort(), 'same keys');
      Object.keys(tip).forEach((k) => assert.strictEqual(now[k], tip[k], 'same value: ' + k));
    },
  },
];
