// Release 5.1 lane 5.1/L2 — run snapshots WTS_runSnap (docs/V5X-PLAN.md §5.1-3 C51-5, §5.1-4; fixture _v5x-51-shapes.js SHA256 / RUNSNAP_TOY /
// CANON_CASES / STORE). On the Wave-0 base WTS_runSnap is a stub (NOT_BUILT), so every test fails there.
//
//   RS1  SHA-256 F1 vectors; equal to crypto.subtle and to the 5.0 WTS_report.sha256; bytes input
//   RS2  canon through the shipped 53 (CANON_CASES); the F8 toy hashes reproduced through build() (methods filtered by usedBy, R0-C5)
//   RS3  Imperial ↔ Metric and decimal comma on / off → equal inputs / outputs / run (oilgas, and h2sroe with ⚠ verdicts); shown differs
//   RS4  the envelope is not hashed (at / well / template / unit system; grid only through shown.head, 5.1 review); one changed digit changes outputs and run
//   RS5  fingerprint = WTS_report.fingerprint(model).hex16 (crypto.subtle) for a page and a job model
//   RS6  device caps: a 21st snapshot drops the oldest; a snapshot over 60 kB is stored without shown (warning SHOWN_DROPPED)
//   RS7  project module runs: absent when empty (payload byte-equal); last 5 per well; ≤ 150 kB; L6 round trip into a fresh device
//   RS8  cleared on wts:project-new and for a deleted well (a missing list clears nothing)
//   RS9  a project with full snapshots stays under the 512 kB cloud body cap (server/core/http.js) with every well at its cap
//   RS10 Build-up refs are hashed into run (present only when non-empty; F8 unchanged without them)
//   RS11 check() names every hash that no longer matches; the 5.0 journal gets one 'report' line per export (no names)
//   RS12 hashes.shown is over the exact JSON text: a 6-significant-figure-invisible edit (116189.4567 → 116189.4) changes shown only
'use strict';

const crypto = require('crypto');
const F = require('./_v5x-51-shapes.js');
const { settle } = require('./_store-helpers.js');

const WP = 'V51L2';
const OPTS = { hostPatches: ['v51-tpl'], idb: 'fake' };
const J = (x) => JSON.parse(JSON.stringify(x));
const sha = (s) => crypto.createHash('sha256').update(s, 'utf8').digest('hex');
const T8 = F.RUNSNAP_TOY;
// the F8 toy model: items without a type, exactly as the fixture canon shows them
const TOY = () => ({ title: '', inputs: [{ title: 'Inputs', items: [{ label: 'Gas rate', value: '116189 Mscf/d' }] }], results: [{ title: 'Results', items: [{ label: 'Net oil rate', value: '1117.2 STB/d', number: 1117.2, unit: 'STB/d' }] }] });
function mockMethods(app) {
  const W = app.win;
  W.WTS_methods = app.toWin({ VERSION: 'mock' });
  W.WTS_methods.list = () => app.toWin([{ key: 'zz.other', status: 'verified', source: 'X', usedBy: ['aga3'] },
    { key: 'aga3.c', status: 'provisional', source: 'Author A (1999)', usedBy: ['oilgas', 'aga3'], label: 'ignored' }]);
  W.WTS_methods.badge = (k) => app.toWin({ key: k, status: 'provisional', label: 'provisional — not verified against a published example' });
}
async function ready(app) { await app.win.WTS_store.init(); await settle(app, 10); }
function page(app, r, calc) {
  app.hook.nav(r); app.flush(200);
  if (calc && typeof app.win[calc] === 'function') { app.win[calc](); app.flush(50); }
}
function bigSnap(app, n, wid, kb) {
  const R = app.win.WTS_runSnap;
  const m = TOY(); m.results[0].items.push({ label: 'pad', value: 'x'.repeat((kb || 1) * 1000) });
  const s = R.build(app.toWin(m), app.toWin({ route: 'oilgas', at: new Date(Date.UTC(2026, 11, 4, 10, 15, n)).toISOString(), well: { id: wid || 'w1', name: 'W' } }));
  return s;
}

module.exports = [
  {
    name: 'RS1 SHA-256 F1 vectors; equal to crypto.subtle and to WTS_report.sha256; bytes input',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      assert.ok(R && !R.NOT_BUILT, 'WTS_runSnap built');
      assert.strictEqual(R.sha256(''), F.SHA256.empty);
      assert.strictEqual(R.sha256('abc'), F.SHA256.abc);
      const t0 = Date.now(), big = R.sha256('a'.repeat(1000000)), ms = Date.now() - t0;
      assert.strictEqual(big, F.SHA256.a_x1e6, '1,000,000 × a');
      console.log('      SHA-256 of 1 MB: ' + ms + ' ms (' + (1 / Math.max(ms, 1) * 1000).toFixed(0) + ' MB/s, vm harness; budget ≥ 20 MB/s in Chromium)');
      for (const s of ['', 'abc', 'Gas rate 116189 Mscf/d — ±1,5 °C', 'x'.repeat(55), 'y'.repeat(56), 'z'.repeat(64), '\u{1F600} surrogate']) {
        const buf = await W.crypto.subtle.digest('SHA-256', new W.TextEncoder().encode(s));
        const hex = Array.from(new Uint8Array(buf), (x) => ('0' + x.toString(16)).slice(-2)).join('');
        assert.strictEqual(R.sha256(s), hex, 'crypto.subtle: ' + s.slice(0, 20));
        assert.strictEqual(R.sha256(s), W.WTS_report.sha256(s), '= WTS_report.sha256: ' + s.slice(0, 20));
        assert.strictEqual(R.sha256(s), sha(s), 'node crypto');
      }
      const bytes = new W.Uint8Array([0, 1, 2, 250, 251, 252, 253, 254, 255]);
      assert.strictEqual(R.sha256(bytes), crypto.createHash('sha256').update(Buffer.from([0, 1, 2, 250, 251, 252, 253, 254, 255])).digest('hex'), 'bytes');
    },
  },
  {
    name: 'RS2 canon through the shipped 53 (CANON_CASES); the F8 toy hashes through build() with methods filtered by usedBy',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win, R = W.WTS_runSnap, C = F.CANON_CASES;
      assert.strictEqual(R.canon(app.toWin({ route: 'aga3', b: [1.5, 'x'], a: -0, z: NaN })), C[0].canon);
      assert.strictEqual(R.sha256(C[0].canon), C[0].sha256);
      assert.strictEqual(R.canon(app.toWin({ x: 1.23456789 })), C[1].canon);
      assert.strictEqual(R.canon(app.toWin({ number: 116189.4567 })), C[2].canon);
      assert.strictEqual(R.canon(app.toWin({ x: 1 })), W.PRiSM_autoInterp.canon(app.toWin({ x: 1 }), 'inputs'), 'the one canonicaliser');
      mockMethods(app);
      const s = R.build(app.toWin(TOY()), app.toWin({ route: 'oilgas' }));
      assert.strictEqual(R.canon(s.canon.inputs), T8.inputsCanon, 'inputs canon (F8)');
      assert.strictEqual(R.canon(s.canon.outputs), T8.outputsCanon, 'outputs canon (F8)');
      assert.strictEqual(R.canon(s.methods), T8.methodsCanon, 'methods (usedBy filter, badge label, source)');
      assert.strictEqual(s.hashes.inputs, T8.inputs); assert.strictEqual(s.hashes.outputs, T8.outputs);
      assert.strictEqual(s.hashes.methods, T8.methods); assert.strictEqual(s.hashes.run, T8.run, 'run (F8)');
      assert.deepStrictEqual(J(s.warnings), [], 'no warnings'); assert.ok(!('refs' in s), 'no refs');
      assert.strictEqual(s.format, 'wts-run-snapshot'); assert.strictEqual(s.v, 1); assert.strictEqual(s.note, 'Edit detection only: shows whether the values changed since export. Not a signature.', 'note text (plan §5.1-4)');
      ['format', 'v', 'app', 'at', 'route', 'title', 'well', 'unitSystem', 'decimalComma', 'template', 'grid', 'canon', 'shown', 'methods', 'warnings', 'hashes', 'fingerprint', 'note']
        .forEach((k) => assert.ok(k in s, 'C51-5 field ' + k));
      assert.strictEqual(s.hashes.shown, sha(JSON.stringify(s.shown)), 'shown = SHA-256 of the exact JSON text');
    },
  },
  {
    name: 'RS3 Imperial ↔ Metric and comma on / off → equal inputs / outputs / run on oilgas and h2sroe (⚠ verdicts); shown differs',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win, R = W.WTS_runSnap, U = W.WTS_units, A = W.WTS_a11y;
      for (const [r, calc] of [['oilgas', 'calcOilGas'], ['h2sroe', null]]) {
        page(app, r, calc);
        const a = R.fromPage({ route: r });
        assert.ok(a && a.hashes, r + ' snapshot');
        if (r === 'h2sroe') assert.ok(a.warnings.length >= 1, 'h2sroe has ⚠ warnings in the canonical capture: ' + a.warnings.length);
        U.setSystem('metric'); app.flush(100); if (calc) { W[calc](); app.flush(50); }
        const b = R.fromPage({ route: r });
        A.decimalComma(true); app.flush(100); if (calc) { W[calc](); app.flush(50); }
        const c = R.fromPage({ route: r });
        A.decimalComma(false); U.setSystem('imperial'); app.flush(100);
        ['inputs', 'outputs', 'methods', 'run'].forEach((k) => { assert.strictEqual(b.hashes[k], a.hashes[k], r + ' Metric = Imperial: ' + k); assert.strictEqual(c.hashes[k], a.hashes[k], r + ' 1,5 = Imperial: ' + k); });
        assert.strictEqual(b.fingerprint, a.fingerprint, r + ' fingerprint unit-independent');
        assert.notStrictEqual(b.hashes.shown, a.hashes.shown, r + ' shown differs (display units)');
        assert.strictEqual(b.unitSystem, 'metric'); assert.strictEqual(c.decimalComma, true);
        assert.deepStrictEqual(J(b.warnings), J(a.warnings), r + ' warnings from the canonical capture');
      }
    },
  },
  {
    name: 'RS4 envelope not hashed (at / well / template / grid / unit system); one changed digit changes outputs and run only',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const R = app.win.WTS_runSnap;
      const a = R.build(app.toWin(TOY()), app.toWin({ route: 'oilgas', at: '2026-01-01T00:00:00Z', well: { id: 'w1', name: 'A' } }));
      const b = R.build(app.toWin(TOY()), app.toWin({ route: 'oilgas', at: '2027-05-05T05:05:05Z', well: { id: 'w9', name: 'B' }, template: { id: 'final', v: 1 }, grid: { v: 3, charts: 'image', blocks: { include: ['x'] } } }));
      // 5.1 review: the grid Verify rebuilds from (v / charts / blocks) and the number format are copied into shown.head, so hashes.shown
      // covers them (Verify fails closed); inputs / outputs / methods / run and the fingerprint stay envelope-free
      ['algo', 'inputs', 'outputs', 'methods', 'run'].forEach((k) => assert.strictEqual(b.hashes[k], a.hashes[k], 'same ' + k));
      assert.notStrictEqual(b.hashes.shown, a.hashes.shown, 'shown covers the grid record');
      const b2 = R.build(app.toWin(TOY()), app.toWin({ route: 'oilgas', at: '2027-05-05T05:05:05Z', well: { id: 'w9', name: 'B' }, template: { id: 'final', v: 1 } }));
      assert.deepStrictEqual(J(b2.hashes), J(a.hashes), 'same hashes with the same grid');
      assert.strictEqual(b.fingerprint, a.fingerprint);
      assert.notStrictEqual(a.at, b.at); assert.strictEqual(b.grid.v, 3); assert.deepStrictEqual(J(b.template), { id: 'final', v: 1 });
      const m = TOY(); m.results[0].items[0].value = '1117.3 STB/d';
      const c = R.build(app.toWin(m), app.toWin({ route: 'oilgas' }));
      assert.strictEqual(c.hashes.inputs, a.hashes.inputs, 'inputs unchanged');
      assert.notStrictEqual(c.hashes.outputs, a.hashes.outputs, 'outputs changed');
      assert.notStrictEqual(c.hashes.run, a.hashes.run, 'run changed');
      assert.notStrictEqual(c.fingerprint, a.fingerprint, 'fingerprint changed');
      const d = R.build(app.toWin(TOY()), app.toWin({ route: 'aga3' }));
      assert.notStrictEqual(d.hashes.run, a.hashes.run, 'the route is in run');
    },
  },
  {
    name: 'RS5 fingerprint = WTS_report.fingerprint(model).hex16 (crypto.subtle) for a page and a job model',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      page(app, 'oilgas', 'calcOilGas'); W.WTS_snapshotNow();
      const pm = W.WTS_report.canonicalModel();
      const s = R.build(pm, app.toWin({ route: 'oilgas' }));
      const fp = await W.WTS_report.fingerprint(pm);
      assert.strictEqual(fp.algo, 'sha256'); assert.strictEqual(s.fingerprint, fp.hex16, 'page');
      assert.strictEqual(s.fingerprint, W.WTS_report.fingerprintSync(pm).hex16);
      const p2 = R.fromPage({ route: 'oilgas' });
      assert.strictEqual(p2.fingerprint, fp.hex16, 'fromPage uses the canonical page model');
      app.hook.nav('home'); app.flush(50);
      const js = R.fromJob('daily');
      const jm = W.WTS_report.jobModel({ template: 'daily', canonical: true });
      assert.strictEqual(js.fingerprint, (await W.WTS_report.fingerprint(jm)).hex16, 'job');
      assert.strictEqual(js.route, 'job'); assert.deepStrictEqual(J(js.template), { id: 'daily', v: 1 });
      // a job snapshot lists the methods of every page it reports (the real register: hydrate has entries, oilgas none)
      page(app, 'hydrate', null); W.WTS_snapshotNow(); app.hook.nav('home'); app.flush(50);
      const tpl = app.toWin({ id: 'urs5', name: 'H', title: 'H', sections: [{ type: 'pages', heading: 'Pages', pages: ['hydrate', 'oilgas'] }] });
      const jh = R.fromJob(tpl), want = J(W.WTS_methods.list()).filter((e) => e.usedBy.indexOf('hydrate') !== -1).map((e) => e.key).sort();
      assert.ok(want.length >= 1, 'the register has hydrate entries');
      assert.deepStrictEqual(J(jh.methods).map((m) => m.key), want, 'job methods = the union of its pages\' entries');
      assert.ok(J(jh.methods).every((m) => m.label && m.status && m.source !== undefined), 'label / status / source');
    },
  },
  {
    name: 'RS6 device caps: a 21st snapshot drops the oldest; > 60 kB is stored without shown (SHOWN_DROPPED); keys per F10',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      await ready(app);
      const keys = [];
      for (let i = 0; i < 21; i++) { const r = await R.keep(bigSnap(app, i, 'w1', 1)); await settle(app, 4); assert.ok(r.ok, 'kept ' + i); keys.push(r.key); }
      assert.strictEqual(keys[0], 'run/w1.20261204T101500Z.oilgas', 'F10 key');
      assert.strictEqual(F.STORE.key, keys[0]);
      const L = J(R.list('w1'));
      assert.strictEqual(L.length, 20, '≤ 20 per well');
      assert.ok(L.every((e) => e.key !== keys[0]), 'the oldest was dropped');
      assert.strictEqual(L[0].key, keys[20], 'newest first');
      assert.strictEqual(W.WTS_store.getSync(keys[0]), undefined, 'oldest removed from the store');
      const big = bigSnap(app, 30, 'w2', 40);           // ≈ 80 kB: shown and canon both carry the 40 kB text
      assert.ok(Buffer.byteLength(JSON.stringify(J(big))) > 60000, 'the snapshot is over 60 kB');
      const r = J(await R.keep(big)); await settle(app, 4);
      assert.ok(r.ok && r.warnings.some((w) => w.code === 'SHOWN_DROPPED') && !r.warnings.some((w) => w.code === 'CANON_DROPPED'), 'warning SHOWN_DROPPED');
      const stored = J(R.get(r.key));
      assert.ok(!('shown' in stored) && stored.shownDropped === true && stored.hashes.run === big.hashes.run && stored.canon, 'canon + hashes kept, shown dropped');
      assert.ok(Buffer.byteLength(JSON.stringify(stored)) <= F.STORE.storedEachMaxBytes, '≤ 60 kB stored');
      const huge = J(await R.keep(bigSnap(app, 31, 'w2', 70))); await settle(app, 4);
      const st2 = J(R.get(huge.key));
      assert.ok(huge.warnings.some((w) => w.code === 'CANON_DROPPED') && !st2.canon && st2.hashes && Buffer.byteLength(JSON.stringify(st2)) <= 60000, 'canonical values over 60 kB: hashes only');
      const tot = J(R.list('w1')).reduce((s, e) => s + e.bytes, 0);
      assert.ok(tot <= F.STORE.devicePerWellMaxBytes, '≤ 400 kB per well (' + tot + ')');
      // 400 kB rule: nine 55 kB snapshots → oldest drop until ≤ 400 kB
      for (let i = 0; i < 9; i++) { await R.keep(bigSnap(app, 40 + i, 'w3', 50)); await settle(app, 4); }
      const L3 = J(R.list('w3')), t3 = L3.reduce((s, e) => s + e.bytes, 0);
      assert.ok(t3 <= 400000 && L3.length < 9, '≤ 400 kB per well: ' + L3.length + ' kept, ' + t3 + ' bytes');
    },
  },
  {
    name: 'RS7 project module runs: absent when empty (payload byte-equal), last 5 per well, ≤ 150 kB, round trip into a fresh device',
    wp: WP, opts: OPTS,
    async run(app, assert, ctx) {
      const W = app.win, R = W.WTS_runSnap;
      await ready(app);
      const p0 = J(W.WTS_project.payload());
      assert.ok(!('runs' in p0.modules), 'no runs module without snapshots');
      assert.strictEqual(R.project.read(), null, 'read() → null');
      const base = ctx.loadApp({ idb: 'fake' });
      try { await base.win.WTS_store.init(); await settle(base, 10); const b0 = J(base.win.WTS_project.payload());
        delete b0.savedAt; const m0 = Object.assign({}, p0); delete m0.savedAt;
        assert.deepStrictEqual(Object.keys(m0.modules).sort(), Object.keys(b0.modules).sort(), 'same modules as the 5.0 host (no runs)'); } finally { base.dispose(); }
      for (let i = 0; i < 8; i++) { await R.keep(bigSnap(app, i, 'w1', 1)); await settle(app, 4); }
      for (let i = 0; i < 3; i++) { await R.keep(bigSnap(app, 20 + i, 'w2', 1)); await settle(app, 4); }
      const pl = J(W.WTS_project.payload()), runs = pl.modules.runs;
      assert.ok(runs && runs.v === 1, 'runs module');
      assert.strictEqual(runs.wells.w1.length, 5, 'last 5 of w1'); assert.strictEqual(runs.wells.w2.length, 3, 'all 3 of w2');
      assert.deepStrictEqual(runs.wells.w1.map((s) => s.at), J(R.list('w1')).slice(0, 5).map((e) => e.at).reverse(), 'the newest five, oldest first');
      assert.ok(Buffer.byteLength(JSON.stringify(runs)) <= F.STORE.projectMaxBytes, '≤ 150 kB');
      // fresh device: Open writes the module
      const b = ctx.loadApp({ idb: 'fake', hostPatches: ['v51-tpl'] });
      try {
        await b.win.WTS_store.init(); await settle(b, 10);
        const r = b.win.WTS_project.loadFromObject(b.toWin(pl));
        await Promise.all((r && r._waits) || []); await settle(b, 20);
        const L = J(b.win.WTS_runSnap.list('w1'));
        assert.strictEqual(L.length, 5, 'five w1 snapshots on the new device');
        assert.deepStrictEqual(J(b.win.WTS_runSnap.project.read()), runs, 'module round trip (L6)');
        assert.strictEqual(J(b.win.WTS_runSnap.get(L[0].key)).hashes.run, runs.wells.w1[4].hashes.run, 'content kept');
      } finally { b.dispose(); }
      // a project opened without a runs module does not inherit this device's snapshots (well ids repeat across projects)
      const other = J(pl); delete other.modules.runs;
      const c = ctx.loadApp({ idb: 'fake', hostPatches: ['v51-tpl'] });
      try {
        await c.win.WTS_store.init(); await settle(c, 10);
        for (let i = 0; i < 2; i++) { await c.win.WTS_runSnap.keep(bigSnap(c, i, 'w1', 1)); await settle(c, 4); }
        assert.strictEqual(J(c.win.WTS_runSnap.list('w1')).length, 2, 'two local snapshots');
        const r2 = c.win.WTS_project.loadFromObject(c.toWin(other)); await Promise.all((r2 && r2._waits) || []); await settle(c, 20);
        assert.strictEqual(J(c.win.WTS_runSnap.list()).length, 0, 'cleared by the Open of a project without runs');
        assert.ok(!('runs' in J(c.win.WTS_project.payload()).modules), 'and not written into its file');
        // a well switch (source 'well') keeps them
        await c.win.WTS_runSnap.keep(bigSnap(c, 9, 'w1', 1)); await settle(c, 6);
        c.fire('document', 'wts:project-loaded', c.toWin({ loaded: ['wts'], skipped: [], source: 'well' })); await settle(c, 6);
        assert.strictEqual(J(c.win.WTS_runSnap.list()).length, 1, 'a well switch keeps them');
        // after a reload: still listed, still in the payload
        const d = c.reload({ idb: c.idb, hostPatches: ['v51-tpl'] });
        try {
          await d.win.WTS_store.init(); await settle(d, 20);
          assert.strictEqual(J(d.win.WTS_runSnap.list('w1')).length, 1, 'listed after a reload');
          assert.ok(J(d.win.WTS_project.payload()).modules.runs, 'in the payload after a reload');
        } finally { d.dispose(); }
      } finally { c.dispose(); }
      // over 150 kB: oldest dropped
      for (let i = 0; i < 5; i++) { await R.keep(bigSnap(app, 40 + i, 'w4', 45)); await settle(app, 4); }
      const runs2 = J(W.WTS_project.payload()).modules.runs;
      assert.ok(Buffer.byteLength(JSON.stringify(runs2)) <= 150000, '≤ 150 kB with large snapshots: ' + Buffer.byteLength(JSON.stringify(runs2)));
    },
  },
  {
    name: 'RS8 run/* cleared on wts:project-new and for a deleted well; a missing well list clears nothing',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      await ready(app);
      await R.keep(bigSnap(app, 1, 'w1')); await R.keep(bigSnap(app, 2, 'w2')); await settle(app, 10);
      assert.strictEqual(J(R.list()).length, 2);
      app.fire('document', 'wts:well-changed', app.toWin({ id: 'w1' }));            // no list: nothing cleared
      await settle(app, 10);
      assert.strictEqual(J(R.list()).length, 2, 'a missing list never reads as "every well gone"');
      app.fire('document', 'wts:well-changed', app.toWin({ id: 'w1', list: [{ id: 'w1', name: 'A' }] }));   // w2 deleted
      await settle(app, 10);
      assert.deepStrictEqual(J(R.list()).map((e) => e.well), ['w1'], 'w2 cleared');
      // after a reload the known wells come back from the store (run/index.*): a deleted well is still cleared
      await R.keep(bigSnap(app, 3, 'w7')); await settle(app, 10);
      const b2 = app.reload({ idb: app.idb, hostPatches: ['v51-tpl'] });
      try {
        await b2.win.WTS_store.init(); await settle(b2, 20);
        assert.deepStrictEqual(J(b2.win.WTS_runSnap.list()).map((e) => e.well).sort(), ['w1', 'w7'], 'known after a reload');
        b2.fire('document', 'wts:well-changed', b2.toWin({ id: 'w1', list: [{ id: 'w1', name: 'A' }] })); await settle(b2, 10);
        assert.deepStrictEqual(J(b2.win.WTS_runSnap.list()).map((e) => e.well), ['w1'], 'w7 cleared after a reload');
      } finally { b2.dispose(); }
      W.WTS_project['new'](); await settle(app, 20);
      assert.strictEqual(J(R.list()).length, 0, 'cleared on New');
      const u = await W.WTS_store.usage();
      assert.ok(!(u.byArea && u.byArea.run), 'no run/* left: ' + JSON.stringify(J(u.byArea || {})));
    },
  },
  {
    name: 'RS9 a project with every well at its cap stays under the 512 kB cloud body cap (server/core/http.js l. 17)',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      await ready(app);
      for (const w of ['w1', 'w2', 'w3', 'w4']) for (let i = 0; i < 6; i++) { const r = await R.keep(bigSnap(app, i, w, 55)); await settle(app, 3); assert.ok(r && r.ok, 'kept ' + w + ' ' + i); }
      assert.strictEqual(J(R.list()).length >= 4, true, 'snapshots on the device');
      const body = JSON.stringify(J(W.WTS_project.payload()));
      const runs = JSON.stringify(J(W.WTS_project.payload()).modules.runs || null);
      assert.ok(runs !== 'null' && JSON.parse(runs).v === 1, 'the runs module is in the project');
      assert.ok(Buffer.byteLength(runs) <= F.STORE.projectMaxBytes, 'runs ≤ 150 kB: ' + Buffer.byteLength(runs));
      assert.ok(Buffer.byteLength(body) < F.STORE.cloudBodyCap, 'project body < 512 kB: ' + Buffer.byteLength(body));
      const cap = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'server', 'core', 'http.js'), 'utf8');
      assert.ok(/512\s*\*\s*1024|524288/.test(cap), 'the server cap is still 512 kB');
    },
  },
  {
    name: 'RS10 Build-up refs are hashed into run (present only when non-empty)',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const R = app.win.WTS_runSnap;
      mockMethods(app);
      const refs = [{ id: 'bu-2026-01', inputHash: '0123456789abcdef' }, { id: 'bu-2026-02', inputHash: 'fedcba9876543210' }];
      const a = R.build(app.toWin(TOY()), app.toWin({ route: 'oilgas', refs }));
      const b = R.build(app.toWin(TOY()), app.toWin({ route: 'oilgas', refs: [] }));
      assert.deepStrictEqual(J(a.refs), refs, 'refs kept');
      assert.ok(!('refs' in b), 'empty refs not written');
      assert.strictEqual(b.hashes.run, T8.run, 'F8 unchanged without refs');
      assert.notStrictEqual(a.hashes.run, b.hashes.run, 'refs change run');
      assert.strictEqual(a.hashes.run, sha(R.canon(app.toWin({ hashes: { inputs: a.hashes.inputs, methods: a.hashes.methods, outputs: a.hashes.outputs }, route: 'oilgas', warnings: [], refs }))), 'run = sha256(canon({hashes, route, warnings, refs}))');
      assert.ok(R.check(a).ok, 'check ok with refs');
    },
  },
  {
    name: 'RS11 check() names each hash that no longer matches; journal(): one report line, no names',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      const s = J(R.build(app.toWin(TOY()), app.toWin({ route: 'oilgas', well: { id: 'w1', name: 'Secret Well' } })));
      assert.deepStrictEqual(J(R.check(app.toWin(s))), { ok: true, bad: [] });
      const a = J(s); a.canon.inputs.sections[0].items[0].value = '116190 Mscf/d';
      assert.deepStrictEqual(J(R.check(app.toWin(a))).bad, ['inputs', 'run'], 'canon edit → inputs + run');
      const b = J(s); b.shown.outputs[0].items[0].value = '1118 STB/d';
      assert.deepStrictEqual(J(R.check(app.toWin(b))).bad, ['shown'], 'shown edit → shown only');
      const c = J(s); c.warnings.push({ code: 'X', text: 'y' });
      assert.deepStrictEqual(J(R.check(app.toWin(c))).bad, ['run'], 'warning added → run');
      const d = J(s); d.hashes.methods = '0'.repeat(64);
      assert.deepStrictEqual(J(R.check(app.toWin(d))).bad, ['methods'], 'a forged hash → that hash (run is recomputed from the content)');
      assert.deepStrictEqual(J(R.check(app.toWin({ format: 'x' }))).bad, ['format']);
      const n0 = W.WTS_audit.list().length;
      R.journal(app.toWin(s), '.xlsx');
      const e = J(W.WTS_audit.list()).pop();
      assert.strictEqual(W.WTS_audit.list().length, n0 + 1);
      assert.strictEqual(e.kind, 'report'); assert.strictEqual(e.route, 'oilgas');
      assert.strictEqual(e.text, '.xlsx exported, run ' + s.hashes.run.slice(0, 8));
      assert.ok(e.text.indexOf('Secret') === -1, 'no names');
    },
  },
  {
    name: 'RS12 hashes.shown over the exact JSON text: 116189.4567 → 116189.4 leaves the canonical hashes and changes shown',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const R = app.win.WTS_runSnap;
      const m = (n) => ({ title: 'T', inputs: [{ title: 'Inputs', items: [{ type: 'kv', label: 'Gas rate', value: n + ' Mscf/d', num: n }] }], results: [] });
      const a = R.build(app.toWin(m(116189.4567)), app.toWin({ route: 'oilgas' })), b = R.build(app.toWin(m(116189.4)), app.toWin({ route: 'oilgas' }));
      assert.notStrictEqual(a.hashes.inputs, b.hashes.inputs, 'the value text differs, so canon differs here');
      const c = R.build(app.toWin({ title: 'T', inputs: [{ title: 'Inputs', items: [{ type: 'kv', label: 'Gas rate', num: 116189.4567 }] }], results: [] }), app.toWin({ route: 'oilgas' }));
      const d = R.build(app.toWin({ title: 'T', inputs: [{ title: 'Inputs', items: [{ type: 'kv', label: 'Gas rate', num: 116189.4 }] }], results: [] }), app.toWin({ route: 'oilgas' }));
      assert.strictEqual(c.hashes.inputs, d.hashes.inputs, 'numbers alone: canon rounds to 6 s.f. → equal (V-PREC)');
      assert.strictEqual(c.hashes.run, d.hashes.run, 'run equal');
      assert.notStrictEqual(c.hashes.shown, d.hashes.shown, 'shown catches it');
      assert.ok(JSON.stringify(J(c.shown)).indexOf('116189.4567') !== -1, 'shown keeps full precision');
    },
  },
];
