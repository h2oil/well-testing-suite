// Release 5.5 lane L2 — compatibility of the field / pad hierarchy (docs/V5X-PLAN.md C55-2 H1 / H6, §5.5-6 wells-compat, 55-D5 / 55-D11).
// The reference is the frozen copy tests/_v55-frozen/29-multiwell-v53.js (29-multiwell.js of the 5.3 tag, never edited), loaded through
// sourceOverrides; the harness clock starts at the same instant in every app, so the same operations give the same timestamps.
//   WC1 H1: one well and three wells without a node — wts_wells, the `wells` project module, the header switcher and the `wells`
//       page report model are byte-equal to 5.3 after create / rename / switch / delete
//   WC2 a 4.7 file (no wells module) and a 5.0 multi-well file (no tree, no parent) open flat, byte-equal to the 5.3 code opening them
//   WC3 H6: a 5.5 registry with a tree, read and then switched by the frozen 5.3 code, keeps every well and its data and loses only
//       tree / parent; a 5.5 project file opened by the 5.3 code opens flat with every well; the 5.5 code reads the result flat again
//   WC4 cloud history: a flat multi-well project has the same cloud vhash under the 5.5 code as under the 5.3 code (same content);
//       recorded limitation: the 5.0 cloud split drops tree / parent, so a grouped project has that same vhash and its cloud version opens flat
'use strict';

const fs = require('fs');
const path = require('path');
const F = require(path.join(__dirname, '_v5x-55-shapes.js'));
const WP = '55-H';
const T = require('./_acct-app');
const frozen29 = () => fs.readFileSync(path.join(__dirname, '_v55-frozen', '29-multiwell-v53.js'), 'utf8');

function mk(ctx, old, extra) {
  const o = Object.assign({ silentBuild: true }, extra || {});
  if (old) o.sourceOverrides = { '29-multiwell.js': frozen29() }; else o.fromSources = true;
  return ctx.loadApp(o);
}
function home(a) { a.hook.nav('home'); a.flush(20); }
function flare(a, v) { a.hook.nav('flareghg'); a.flush(60); a.input('fe_qg', v); a.flush(1200); home(a); }
function state(a) {
  const payload = JSON.parse(JSON.stringify(a.win.WTS_project._buildPayload()));
  const sel = a.el('wts_well_select');
  a.hook.nav('wells'); a.flush(100);
  const m = a.win.collectPageReport(a.el('pgBody'), { charts: false });
  const out = {
    reg: a.storage.getItem('wts_wells'),
    wellsModule: JSON.stringify(payload.modules.wells === undefined ? '(absent)' : payload.modules.wells),
    switcher: sel ? sel.innerHTML : null,
    report: JSON.stringify({ t: m.title, i: m.inputs, r: m.results, n: m.notes }),
    list: JSON.stringify(a.win.WTS_wells.list()),
  };
  home(a);
  return out;
}
const SCRIPT = [
  ['one well', (a) => { a.storage.setItem('h2oil_client_info', JSON.stringify({ well: 'A-1', field: 'Block 12' })); flare(a, '7.5'); }],
  ['create B-2', (a) => { a.win.WTS_wells.create('B-2'); a.flush(60); flare(a, '3.2'); }],
  ['create C-3', (a) => { a.win.WTS_wells.create('C-3'); a.flush(60); }],
  ['rename w2', (a) => { a.win.WTS_wells.rename('w2', 'B-22'); }],
  ['switch w1', (a) => { a.win.WTS_wells.switchTo('w1'); a.flush(80); }],
  ['duplicate', (a) => { a.win.WTS_wells.create('A-1 copy', { duplicate: true }); a.flush(60); }],
  ['delete w3', (a) => { a.win.WTS_wells.remove('w3'); a.flush(80); }],
];

module.exports = [
  {
    name: 'WC1 H1: without a node, wts_wells, the wells module, the switcher and the wells page report are byte-equal to 5.3 (one and three wells)',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const a = mk(ctx, false), b = mk(ctx, true);
      try {
        assert.strictEqual(typeof a.win.WTS_wells.tree, 'function'); assert.strictEqual(typeof b.win.WTS_wells.tree, 'undefined', 'reference is the 5.3 module');
        home(a); home(b);
        SCRIPT.forEach(([label, fn]) => {
          fn(a); fn(b);
          const x = state(a), y = state(b);
          Object.keys(x).forEach((k) => assert.strictEqual(x[k], y[k], label + ': ' + k + ' equal to 5.3'));
          if (x.reg) { const R = JSON.parse(x.reg); assert.ok(!('tree' in R) && R.wells.every((w) => !('parent' in w)), label + ': no tree / parent written'); }
        });
        assert.strictEqual(a.storage.getItem('wts_wells') === null, false, 'multi-well registry exists');
        assert.ok(a.win.WTS_audit.list({ kind: 'well' }).length > 0 && b.win.WTS_audit.list().length === 0, 'only the 5.5 code journals (job key, not compared)');
      } finally { a.dispose && a.dispose(); b.dispose && b.dispose(); }
    },
  },
  {
    name: 'WC2 a 4.7 single-well file and a 5.0 multi-well file (no tree, no parent) open flat, byte-equal to the 5.3 code',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const f47 = { format: 'h2oilproj', version: '1.0', generator: 'H2Oil Well Testing Suite', savedAt: '2026-10-01T12:00:00.000Z',
        modules: { storage: { keys: { wts_page_flareghg: JSON.stringify({ v: 1, t: 1, f: { fe_qg: '4.4' }, tabs: [] }), h2oil_client_info: JSON.stringify({ client: 'Operator Energy Ltd', well: 'Old-7', field: 'Block 12' }) }, skipped: [] } } };
      const blob = (v) => ({ v: 1, savedAt: '2026-12-01T00:00:00.000Z', keys: { wts_page_flareghg: JSON.stringify({ v: 1, t: 1, f: { fe_qg: v }, tabs: [] }), h2oil_client_info: JSON.stringify({ well: 'X', field: 'Block 12' }) }, modules: {} });
      const f50 = JSON.parse(JSON.stringify(f47));
      f50.modules.wells = { v: 1, active: 'w2', wells: [
        { id: 'w1', name: 'Old-1', created: '2026-12-01T00:00:00.000Z', modified: '2026-12-01T00:00:00.000Z', data: blob('1.1') },
        { id: 'w2', name: 'Old-7', created: '2026-12-01T00:00:00.000Z', modified: null, data: null },
        { id: 'w3', name: 'Old-3', created: '2026-12-02T00:00:00.000Z', modified: null, data: blob('3.3') }] };
      [['4.7 file', f47], ['5.0 file', f50]].forEach(([label, file]) => {
        const a = mk(ctx, false), b = mk(ctx, true);
        try {
          home(a); home(b);
          a.win.WTS_wells.create('Tmp'); a.flush(60); b.win.WTS_wells.create('Tmp'); b.flush(60);
          a.win.WTS_project.loadFromObject(JSON.parse(JSON.stringify(file))); a.flush(80);
          b.win.WTS_project.loadFromObject(JSON.parse(JSON.stringify(file))); b.flush(80);
          const x = state(a), y = state(b);
          Object.keys(x).forEach((k) => assert.strictEqual(x[k], y[k], label + ': ' + k + ' equal to 5.3'));
          const t = a.win.WTS_wells.tree();
          assert.strictEqual(t.empty, true, label + ' opens flat');
          assert.strictEqual(t.unassigned.length, file.modules.wells ? 3 : 1);
          assert.deepStrictEqual(JSON.parse(JSON.stringify(a.win.WTS_wells.loadWarnings())), [], 'no warnings');
          if (file.modules.wells) { a.win.WTS_wells.switchTo('w3'); a.flush(80); a.hook.nav('flareghg'); a.flush(60); assert.strictEqual(a.el('fe_qg').value, '3.3', 'well data intact'); }
        } finally { a.dispose && a.dispose(); b.dispose && b.dispose(); }
      });
    },
  },
  {
    name: 'WC3 H6: the frozen 5.3 code reads a 5.5 registry and switches → every well and blob kept, only tree / parent lost; a 5.5 file opens flat in 5.3',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const a = mk(ctx, false);
      let payload;
      try {
        home(a);
        a.storage.setItem('h2oil_client_info', JSON.stringify({ well: 'A-1' }));
        flare(a, '1.5');
        a.win.WTS_wells.create('B-2'); a.flush(60); flare(a, '2.5');
        a.win.WTS_wells.create('C-3'); a.flush(60); flare(a, '3.5');
        const W = a.win.WTS_wells;
        W.addNode('field', 'Alpha'); W.addNode('pad', 'Pad 1', 'f1'); W.move('w1', 'p1'); W.move('w2', 'p1');
        payload = JSON.parse(JSON.stringify(a.win.WTS_project._buildPayload()));
        assert.ok(payload.modules.wells.tree && payload.modules.wells.wells[0].parent === 'p1', 'the 5.5 file carries the hierarchy');
        const b = mk(ctx, true, { storage: a.storage });
        try {
          home(b);
          const blobs = () => Object.keys(b.storage.__snapshot()).filter((k) => /^wts_well_w\d+$/.test(k)).sort();
          const nb = blobs();
          assert.deepStrictEqual(b.win.WTS_wells.list().map((w) => w.name).join(','), 'A-1,B-2,C-3', 'the 5.3 code lists every well');
          b.win.WTS_wells.switchTo('w1'); b.flush(80);
          const R = JSON.parse(b.storage.getItem('wts_wells'));
          assert.strictEqual(R.wells.length, F.HIER_1.h6OldBuildAfterSwitch.wellsKept, 'every well kept');
          assert.strictEqual('tree' in R, F.HIER_1.h6OldBuildAfterSwitch.treeKept, 'tree lost on the first write by the older code');
          assert.ok(R.wells.every((w) => !('parent' in w)), 'parent lost');
          assert.strictEqual(blobs().length, nb.length, 'parked blobs kept (one swapped for the active well)');
          [['w1', '1.5'], ['w2', '2.5'], ['w3', '3.5']].forEach(([id, v]) => {
            b.win.WTS_wells.switchTo(id); b.flush(80); b.hook.nav('flareghg'); b.flush(60);
            assert.strictEqual(b.el('fe_qg').value, v, id + ' data kept'); home(b);
          });
          // a 5.5 project file opened by the 5.3 code: flat, every well
          b.win.WTS_project.loadFromObject(JSON.parse(JSON.stringify(payload))); b.flush(80);
          const R2 = JSON.parse(b.storage.getItem('wts_wells'));
          assert.deepStrictEqual(R2.wells.map((w) => w.name).join(','), 'A-1,B-2,C-3');
          assert.ok(!('tree' in R2) && R2.wells.every((w) => !('parent' in w)), '5.5 file opens flat in 5.3');
        } finally { b.dispose && b.dispose(); }
        // back in the 5.5 code (same storage): the registry the older code wrote reads flat; the file opens grouped again
        assert.strictEqual(W.tree().empty, true, 'flat after the older version wrote the list');
        a.win.WTS_project.loadFromObject(JSON.parse(JSON.stringify(payload))); a.flush(80);
        assert.deepStrictEqual(JSON.parse(JSON.stringify(W.tree())).fields, [{ id: 'f1', name: 'Alpha', pads: [{ id: 'p1', name: 'Pad 1', wells: ['w1', 'w2'] }], wells: [] }], 'the 5.5 file keeps its grouping in 5.5');
      } finally { a.dispose && a.dispose(); }
    },
  },
  {
    name: 'WC4 cloud vhash: a flat 3-well project gives the same vhash under the 5.5 and the 5.3 code; the cloud split carries no grouping (recorded limitation)',
    wp: WP,
    opts: false,
    timeoutMs: 60000,
    async run(app, assert, ctx) {
      const seed = {
        wts_wells: JSON.stringify({ v: 1, active: 'w1', wells: [{ id: 'w1', name: 'Example-1', created: '2026-11-01T00:00:00.000Z', modified: null },
          { id: 'w2', name: 'Example-2', created: '2026-11-02T00:00:00.000Z', modified: null }, { id: 'w3', name: 'Example-3', created: '2026-11-03T00:00:00.000Z', modified: null }] }),
        wts_well_w2: JSON.stringify({ v: 1, savedAt: '2026-11-02T00:00:00.000Z', keys: { wts_page_choke: JSON.stringify({ v: 1, t: 5, f: { bean: '32' } }) }, modules: {} }),
        wts_well_w3: JSON.stringify({ v: 1, savedAt: '2026-11-03T00:00:00.000Z', keys: {}, modules: {} }),
        wts_page_hydrate: JSON.stringify({ v: 1, t: 7, f: { hy_T: '40' } }),
      };
      const vh = async (old, mutate) => {
        const storage = T.createStorage({});
        Object.keys(seed).forEach((k) => storage.setItem(k, seed[k]));
        const lo = ctx.loadApp;
        const c2 = Object.assign({}, ctx, { loadApp: (o) => lo(Object.assign({}, o, { silentBuild: true }, old ? { sourceOverrides: { '29-multiwell.js': frozen29() } } : { fromSources: true })) });
        const t = T.boot(c2, { storage });
        try {
          if (old) assert.strictEqual(typeof t.w.WTS_wells.tree, 'undefined', '5.3 reference'); else assert.strictEqual(typeof t.w.WTS_wells.tree, 'function');
          if (mutate) mutate(t.w);
          const snap = await t.sync().snapshot();
          return mutate ? snap : snap.vhash;
        } finally { t.a.dispose(); }
      };
      const vNew = await vh(false), vOld = await vh(true);
      assert.ok(typeof vNew === 'string' && vNew.length >= 16, 'a vhash');
      assert.strictEqual(vNew, vOld, 'same content → same vhash under 5.5 and 5.3');
      // Recorded limitation (V5X-PLAN §5.5-12, lane L2): the 5.0 cloud split (67-cloud-sync, an accounts file outside this lane) keeps
      // {id, name, created} per well and rebuilds the wells module without tree / parent, so a cloud version carries no grouping and
      // opens flat (like H6). The local registry and the project file keep it (WA4, WC3). Fix later in an accounts release.
      let grouped = null;
      const snap = await vh(false, (W) => {
        W.WTS_wells.addNode('field', 'Alpha'); W.WTS_wells.move('w2', 'f1');
        const pl = W.WTS_project._buildPayload();
        grouped = { empty: W.WTS_wells.tree().empty, fileTree: !!(pl.modules.wells && pl.modules.wells.tree), fileParent: pl.modules.wells.wells[1].parent };
      });
      assert.deepStrictEqual(grouped, { empty: false, fileTree: true, fileParent: 'f1' }, 'the project file carries the grouping');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(snap.core.wells)).map((w) => Object.keys(w).join(',')), ['id,name,created', 'id,name,created', 'id,name,created'], 'every well kept, as id / name / created');
      const all = snap.coreText + (snap.parts || []).map((p) => p.text).join('');
      assert.ok(all.indexOf('"nodes"') === -1 && all.indexOf('"parent"') === -1, 'known limitation: no tree / parent in the cloud version');
      assert.ok(all.indexOf("field 'Alpha' (f1)") !== -1, 'the journal entries do travel (a wts_* key)');
    },
  },
];
