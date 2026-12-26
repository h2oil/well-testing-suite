// Release 5.5 lane L2 — field / pad / well hierarchy in the one well registry (docs/V5X-PLAN.md §5.5-3 C55-2, §5.5-5 hierarchy
// fixtures, §5.5-6 5.5/L2; corrections W0-C2: `parent` and `tree` live in wts_wells, kept by _readReg / _writeReg / module wells).
//
// Expected values come from the frozen fixture tests/_v5x-55-shapes.js (HIER_1, HIER_STORE) and from the rules H3–H8 written out
// by hand below (the ids are counter arithmetic: f1, p1, then p2 after p1 was removed because next.p only grows).
//   WT1  HIER_1: tree(), siblings, removeNode p1 → moved 2 / parent f1, list() row, next pad p2 and tree.next.p 3 (H5)
//   WT2  H3: a loaded parent that names no node reads as unassigned, gets a loadWarnings entry, stays stored until the next user change
//   WT3  H4: removing a field leaves its pads field-less and its direct wells unassigned; no well is ever removed; H5 repair of next
//   WT4  H7: a duplicate keeps the source's place; a new well goes to the active well's pad only (a field alone → unassigned)
//   WT5  H8: Client & Well Info "Field / Block" follows a move for the active and a parked well (empty or the previous field's name only)
//   WT6  header switcher: one <optgroup> per field / pad + "Other wells" when a tree exists; none without one
//   WT7  groupByClientField: three wells, two distinct field names → 2 fields, 3 wells moved; a second call changes nothing
//   WT8  refusals: bad name / kind / parent, 50 fields, a refused registry write leaves the registry unchanged with the quota message
//   WT9  the Fields and pads card on `wells` (add / move / remove through the UI) and the Field / pad header row of the comparison table
//   WT10 budget: tree operations (measured wall time per call in the vm harness, recorded; bound 5 ms median)
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-55-shapes.js'));
const WP = '55-H';

const reg = (app) => JSON.parse(app.storage.getItem('wts_wells') || 'null');
// Start on the dashboard: the first page shown is Client & Well Info, whose autosave would rewrite h2oil_client_info from its form.
function home(app) { app.hook.nav('home'); app.flush(20); }
function three(app) {
  home(app);
  app.storage.setItem('h2oil_client_info', JSON.stringify({ well: 'A-1' }));
  const W = app.win.WTS_wells;
  W.create('B-2'); app.flush(50);
  W.create('C-3'); app.flush(50);
  return W;
}
const plain = (x) => JSON.parse(JSON.stringify(x));

module.exports = [
  {
    name: 'WT1 HIER_1: tree(), siblings, removeNode(p1) moves 2 wells to f1, list() row, the next pad is p2 and tree.next.p = 3 (H5)',
    wp: WP,
    run(app, assert) {
      const W = three(app);
      assert.deepStrictEqual(plain(W.list().map((w) => w.id + ':' + w.name)), ['w1:A-1', 'w2:B-2', 'w3:C-3']);
      assert.strictEqual(W.tree().empty, true, 'no node yet');
      assert.deepStrictEqual(plain(W.addNode('field', 'Alpha')), { ok: true, id: 'f1' });
      assert.deepStrictEqual(plain(W.addNode('pad', 'Pad 1', 'f1')), { ok: true, id: 'p1' });
      assert.ok(W.move('w1', 'p1').ok && W.move('w2', 'p1').ok, 'moves');
      assert.deepStrictEqual(plain(W.tree()), F.HIER_1.tree, 'HIER_1.tree');
      assert.deepStrictEqual(plain(W.siblings('w1')), F.HIER_1.siblings_w1, 'siblings');
      assert.deepStrictEqual(plain(W.siblings('w3')), [], 'an unassigned well has no siblings');
      const r = W.removeNode('p1');
      assert.strictEqual(r.ok, true);
      assert.strictEqual(r.moved, F.HIER_1.removeNode_p1.moved, 'moved');
      const R = reg(app);
      assert.strictEqual(R.wells[0].parent, F.HIER_1.removeNode_p1.parentAfter);
      assert.strictEqual(R.wells[1].parent, F.HIER_1.removeNode_p1.parentAfter);
      assert.ok(!('parent' in R.wells[2]), 'w3 stays unassigned');
      const l0 = W.list()[0];
      assert.strictEqual(l0.parent, 'f1'); assert.strictEqual(l0.field, 'Alpha'); assert.ok(!('pad' in l0), 'no pad');
      assert.ok(!('parent' in W.list()[2]), 'list rows carry parent only when set');
      assert.deepStrictEqual(plain(W.siblings('w1')), ['w2'], 'same field');
      assert.strictEqual(W.addNode('pad', 'Pad 2', 'f1').id, F.HIER_1.nextPadAfterRemove, 'p2, never p1 again');
      assert.strictEqual(reg(app).tree.next.p, F.HIER_1.treeNextP, 'tree.next.p');
      // stored shape (HIER_STORE): parent on the entry, tree on the registry, nothing in wts_wells_meta
      assert.strictEqual(F.HIER_STORE.parent, 'wts_wells.wells[i].parent');
      assert.deepStrictEqual(Object.keys(reg(app)), ['v', 'active', 'wells', 'tree']);
      assert.strictEqual(app.storage.getItem('wts_wells_meta'), null, 'meta() not used for the hierarchy');
      // H2: a switch keeps parent and tree (the 5.3 code dropped them, X55-5)
      W.switchTo('w2'); app.flush(80);
      assert.deepStrictEqual(reg(app).tree.nodes.map((n) => n.id), ['f1', 'p2']);   // JSON from storage: a plain array
      assert.strictEqual(reg(app).wells[0].parent, 'f1', 'parent kept through a switch');
    },
  },
  {
    name: 'WT2 H3: a loaded parent naming no node reads as unassigned, is reported in loadWarnings and is kept until the next user change',
    wp: WP,
    run(app, assert) {
      const W = three(app);
      W.addNode('field', 'Alpha'); W.move('w2', 'f1');
      const payload = plain(app.win.WTS_project._buildPayload());
      payload.modules.wells.wells[2].parent = 'p9';   // C-3 on a pad that does not exist
      app.win.WTS_project.loadFromObject(payload); app.flush(80);
      assert.ok(W.loadWarnings().some((x) => /C-3/.test(x) && /p9/.test(x)), 'loadWarnings names the well and the missing node');
      assert.deepStrictEqual(plain(W.tree().unassigned), ['w1', 'w3'], 'shown as unassigned');
      assert.ok(!('parent' in W.list()[2]), 'list() treats it as unassigned');
      assert.strictEqual(reg(app).wells[2].parent, 'p9', 'nothing rewritten on open');
      W.switchTo('w3'); app.flush(80);
      assert.strictEqual(reg(app).wells[2].parent, 'p9', 'a switch is not a hierarchy change');
      W.move('w1', 'f1');
      assert.ok(!('parent' in reg(app).wells[2]), 'the next user change of the hierarchy drops it');
    },
  },
  {
    name: 'WT3 H4 / H5: removing a field keeps every well (pads field-less, direct wells unassigned); a tree without next is repaired',
    wp: WP,
    run(app, assert) {
      const W = three(app);
      W.addNode('field', 'Alpha'); W.addNode('pad', 'Pad 1', 'f1'); W.addNode('pad', 'Loose');
      W.move('w1', 'p1'); W.move('w2', 'f1'); W.move('w3', 'p2');
      const r = W.removeNode('f1');
      assert.deepStrictEqual([r.ok, r.moved], [true, 1], 'one direct well moved');
      const t = W.tree();
      assert.deepStrictEqual(plain(t.fields), []);
      assert.deepStrictEqual(plain(t.pads), [{ id: 'p1', name: 'Pad 1', wells: ['w1'] }, { id: 'p2', name: 'Loose', wells: ['w3'] }], 'pads now field-less');
      assert.deepStrictEqual(plain(t.unassigned), ['w2']);
      assert.strictEqual(W.list().length, 3, 'no well removed');
      assert.strictEqual(W.removeNode('p2').moved, 1); assert.strictEqual(W.removeNode('p1').moved, 1);
      assert.strictEqual(W.tree().empty, true, 'no nodes left');
      assert.deepStrictEqual(reg(app).tree, { next: { f: 2, p: 3 }, nodes: [] }, 'next survives the last removal (no id reuse)');
      assert.strictEqual(W.addNode('field', 'Beta').id, 'f2');
      // hand-edited tree without next (and one below the ids in use) → max existing number + 1 on the next write
      const R = reg(app); R.tree = { nodes: [{ id: 'f7', kind: 'field', name: 'Hand', parent: null }, { id: 'p3', kind: 'pad', name: 'Q', parent: 'f7' }] };
      app.storage.setItem('wts_wells', JSON.stringify(R));
      assert.strictEqual(W.addNode('pad', 'Next', 'f7').id, 'p4');
      assert.deepStrictEqual(reg(app).tree.next, { f: 8, p: 5 });
      R.tree = { next: { f: 1, p: 1 }, nodes: [{ id: 'f4', kind: 'field', name: 'X', parent: null }] };
      app.storage.setItem('wts_wells', JSON.stringify(R));
      assert.strictEqual(W.addNode('field', 'Y').id, 'f5', 'a next below the ids in use is raised');
    },
  },
  {
    name: 'WT4 H7: a duplicate keeps the source\'s place; a new well goes to the active well\'s pad, and is unassigned when the active well is only in a field',
    wp: WP,
    run(app, assert) {
      const W = three(app);
      W.addNode('field', 'Alpha'); W.addNode('pad', 'Pad 1', 'f1');
      W.move('w3', 'p1'); W.move('w2', 'f1');
      W.switchTo('w3'); app.flush(80);
      let r = W.create('D-4'); app.flush(50);
      assert.strictEqual(reg(app).wells.find((w) => w.id === r.id).parent, 'p1', 'new well on the active pad');
      W.switchTo('w2'); app.flush(80);
      r = W.create('E-5'); app.flush(50);
      assert.ok(!('parent' in reg(app).wells.find((w) => w.id === r.id)), 'active well in a field only → unassigned');
      W.switchTo('w2'); app.flush(80);
      r = W.create('B-2 copy', { duplicate: true }); app.flush(50);
      assert.strictEqual(reg(app).wells.find((w) => w.id === r.id).parent, 'f1', 'a duplicate keeps the field');
      W.switchTo('w3'); app.flush(80);
      r = W.create('C-3 copy', { duplicate: true }); app.flush(50);
      assert.strictEqual(reg(app).wells.find((w) => w.id === r.id).parent, 'p1', 'a duplicate keeps the pad');
      // a project without a tree: a new well gets no parent (H1)
    },
  },
  {
    name: 'WT5 H8: Client & Well Info field follows a move (active and parked well) only when empty or equal to the previous field\'s name',
    wp: WP,
    run(app, assert) {
      const W = three(app);   // active w3; the new wells inherit A-1's (empty) field
      const ciOf = (id) => {
        if (W.active() === id) return JSON.parse(app.storage.getItem('h2oil_client_info') || '{}');
        const b = JSON.parse(app.storage.getItem('wts_well_' + id)); return JSON.parse(b.keys.h2oil_client_info || '{}');
      };
      // w3 (active) types 'Block 12'
      const ci3 = ciOf('w3'); ci3.field = 'Block 12'; app.storage.setItem('h2oil_client_info', JSON.stringify(ci3));
      W.addNode('field', 'Alpha'); W.addNode('pad', 'Pad 1', 'f1'); W.addNode('field', 'Beta');
      assert.strictEqual(ciOf('w1').field || '', '', 'w1 field empty before');
      W.move('w1', 'p1');   // parked well
      assert.strictEqual(ciOf('w1').field, 'Alpha', "parked w1: '' → 'Alpha'");
      W.move('w3', 'f1');   // active well
      assert.strictEqual(ciOf('w3').field, 'Block 12', "w3 keeps 'Block 12' (not empty, not the previous field's name)");
      W.move('w1', 'f2');
      assert.strictEqual(ciOf('w1').field, 'Beta', 'w1 still showed the previous field → follows');
      W.move('w1', null);
      assert.strictEqual(ciOf('w1').field, 'Beta', 'a move to unassigned leaves the text alone');
      W.switchTo('w1'); app.flush(80);
      W.move('w1', 'f1');
      assert.strictEqual(ciOf('w1').field, 'Beta', 'unassigned → Alpha: previous field none and the text is not empty → unchanged');
      const ci = ciOf('w1'); ci.field = ''; app.storage.setItem('h2oil_client_info', JSON.stringify(ci));
      W.move('w1', 'f2');
      assert.strictEqual(ciOf('w1').field, 'Beta', 'active well, empty → follows');
    },
  },
  {
    name: 'WT6 header switcher: optgroups per field / pad plus "Other wells" when a tree exists; a flat list without one',
    wp: WP,
    run(app, assert) {
      const W = three(app); app.flush(20);
      const sel = () => app.el('wts_well_select');
      assert.ok(sel(), 'switcher mounted');
      assert.ok(sel().innerHTML.indexOf('<optgroup') === -1, 'no groups without a tree');
      W.addNode('field', 'Alpha'); W.addNode('pad', 'Pad 1', 'f1'); W.addNode('pad', 'Solo');
      W.move('w1', 'p1'); W.move('w2', 'f1'); app.flush(20);
      const labels = []; const re = /<optgroup label="([^"]*)">/g; let m; while ((m = re.exec(sel().innerHTML))) labels.push(m[1]);
      assert.deepStrictEqual(labels, ['Alpha', 'Alpha · Pad 1', 'Other wells'], 'empty groups (Solo) are left out');
      assert.strictEqual(sel().value, W.active(), 'the active well stays selected');
      assert.strictEqual(sel().options.length, 3, 'every well listed once');
      sel().value = 'w1'; sel().dispatchEvent(new app.win.Event('change')); app.flush(80);
      assert.strictEqual(W.active(), 'w1', 'switching from a grouped option works');
      W.removeNode('p1'); W.removeNode('p2'); W.removeNode('f1'); app.flush(20);
      assert.ok(sel().innerHTML.indexOf('<optgroup') === -1, 'flat again once every node is gone');
    },
  },
  {
    name: 'WT7 groupByClientField: three wells with two distinct Client & Well Info fields → two fields, three wells moved; idempotent',
    wp: WP,
    run(app, assert) {
      home(app);
      app.storage.setItem('h2oil_client_info', JSON.stringify({ well: 'A-1', field: 'North' }));
      const W = app.win.WTS_wells;
      W.create('B-2'); app.flush(50);   // inherits North
      const ci = JSON.parse(app.storage.getItem('h2oil_client_info')); assert.strictEqual(ci.field, 'North', 'a new well inherits the field text');
      W.create('C-3'); app.flush(50);
      const c3 = JSON.parse(app.storage.getItem('h2oil_client_info')); c3.field = ' south  '; app.storage.setItem('h2oil_client_info', JSON.stringify(c3));
      W.addNode('field', 'South');   // an existing field of the same name (ignoring case) is reused
      const r = W.groupByClientField();
      assert.deepStrictEqual(plain(r), { ok: true, created: ['f2'], moved: 3 });
      const t = W.tree();
      assert.deepStrictEqual(plain(t.fields.map((f) => f.name + ':' + f.wells.join(','))), ['South:w3', 'North:w1,w2']);
      assert.deepStrictEqual(plain(W.groupByClientField()), { ok: true, created: [], moved: 0 }, 'a second call changes nothing');
      const fresh = reg(app); fresh.wells.forEach((w) => delete w.parent); delete fresh.tree; app.storage.setItem('wts_wells', JSON.stringify(fresh));
      const r2 = W.groupByClientField();
      assert.deepStrictEqual([r2.created.length, r2.moved], [2, 3], 'two distinct fields from scratch');
    },
  },
  {
    name: 'WT8 refusals: name / kind / parent / 50 fields / 200 pads; a refused registry write changes nothing and says so',
    wp: WP,
    run(app, assert) {
      const W = three(app);
      assert.strictEqual(W.addNode('field', '  ').error, 'name');
      assert.strictEqual(W.addNode('well', 'X').error, 'kind');
      assert.strictEqual(W.addNode('pad', 'P', 'f9').error, 'parent');
      assert.strictEqual(W.addNode('field', 'F', null).ok, true);
      assert.strictEqual(W.addNode('pad', 'P', 'w1').error, 'parent');
      assert.strictEqual(W.addNode('field', 'G', 'f1').error, 'parent', 'a field has no parent');
      for (let i = 2; i <= 50; i++) assert.ok(W.addNode('field', 'F' + i).ok);
      assert.strictEqual(W.addNode('field', 'F51').error, 'too many', '≤ 50 fields');
      for (let i = 1; i <= 200; i++) W.addNode('pad', 'P' + i, i % 2 ? 'f1' : null);
      assert.strictEqual(W.addNode('pad', 'P201').error, 'too many', '≤ 200 pads');
      assert.strictEqual(W.move('w1', 'x7').error, 'no such node');
      assert.strictEqual(W.move('w9', 'f1').error, 'no such well');
      assert.strictEqual(W.renameNode('f1', '').error, 'name');
      // refused write: the host quota-safe writer says no
      const before = app.storage.getItem('wts_wells'), A = app.win.WTS_audit, n0 = A.list().length;
      const real = app.win.WTS_lsSet;
      app.win.WTS_lsSet = (k, v, o) => (k === 'wts_wells' ? false : real(k, v, o));
      try {
        const r = W.move('w1', 'f2');
        assert.deepStrictEqual([r.ok, r.error], [false, 'quota']); assert.ok(/storage is full/i.test(r.message));
        assert.strictEqual(W.removeNode('f3').error, 'quota');
      } finally { app.win.WTS_lsSet = real; }
      assert.strictEqual(app.storage.getItem('wts_wells'), before, 'registry unchanged');
      assert.strictEqual(A.list().length, n0, 'no journal entry for a refused change');
    },
  },
  {
    name: 'WT9 the Fields and pads card on `wells` (add field / pad, move select, remove) and the Field / pad header row of the comparison table',
    wp: WP,
    opts: { prompt: 'Alpha' },
    run(app, assert) {
      const W = three(app);
      app.hook.nav('wells'); app.flush(80);
      const card = () => app.el('mw_tree_card');
      assert.ok(card(), 'card shown');
      assert.ok(/No fields or pads yet/.test(card().textContent), 'empty hint');
      assert.ok(app.el('mw_table').innerHTML.indexOf('data-row="group"') === -1, 'no header row without a tree');
      const btn = (act) => card().querySelector('[data-mw-tree="' + act + '"]');
      btn('addf').click(); app.flush(20);
      assert.deepStrictEqual(plain(W.tree().fields.map((f) => f.name)), ['Alpha']);
      card().querySelector('[data-mw-pad-field]').value = 'f1';
      btn('addp').click(); app.flush(20);
      assert.deepStrictEqual(plain(W.tree().fields[0].pads), [{ id: 'p1', name: 'Alpha', wells: [] }]);
      // review fix: the node heading is the bare name with the kind as a muted tag (a pad named "Pad A-12" never reads "Pad Pad A-12")
      assert.strictEqual(W.renameNode('p1', 'Pad A-12').ok, true, 'renamed');
      {
        app.hook.nav('home'); app.flush(10); app.hook.nav('wells'); app.flush(100);
        const pn = card().querySelector('[data-node-id="p1"]'), fn = card().querySelector('[data-node-id="f1"]');
        assert.strictEqual(pn.querySelector('b').textContent, 'Pad A-12', 'pad heading = the name');
        assert.strictEqual(pn.querySelector('span.muted').textContent, 'pad', 'kind as a muted tag'); assert.strictEqual(pn.querySelector('span.muted').getAttribute('title'), 'p1', 'its number of the journal as the hint (6.6)');
        assert.strictEqual(fn.querySelector('b').textContent, 'Alpha', 'field heading = the name');
        assert.ok(!/Pad Pad/.test(card().textContent), 'no doubled kind word');
        W.renameNode('p1', 'Alpha'); app.hook.nav('home'); app.flush(10); app.hook.nav('wells'); app.flush(100);
      }
      const s1 = card().querySelector('[data-mw-move="w1"]');
      s1.value = 'p1'; s1.dispatchEvent(new app.win.Event('change', { bubbles: true })); app.flush(20);
      assert.deepStrictEqual(plain(W.tree().fields[0].pads[0].wells), ['w1']);
      const hdr = app.el('mw_table').querySelector('[data-row="group"]');
      assert.ok(hdr, 'header row when a tree exists');
      assert.deepStrictEqual(plain(Array.from(hdr.querySelectorAll('td')).map((td) => td.textContent)), ['Field / pad', 'Alpha · Alpha', '—', '—']);
      // the page report (PDF / PNG / Quick Report / workbook model) keeps the well names as column heads and carries the group row
      const m = app.win.collectPageReport(app.el('pgBody'), { charts: false });
      const txt = JSON.stringify(m);
      ['A-1', 'B-2', 'C-3', 'Field / pad', 'Alpha · Alpha'].forEach((x) => assert.ok(txt.indexOf(x) !== -1, 'report model has ' + x));
      assert.ok(/"head":\["Result","A-1[^"]*","B-2","C-3/.test(txt), 'column heads are the well names');
      assert.deepStrictEqual(plain(W.table().groups), ['Alpha · Alpha', '—', '—']);
      const snap = app.win.WTS_snapshot.build('wells');
      assert.ok(snap.html.indexOf('Field / pad') !== -1, 'the snapshot table carries the row');
      card().querySelector('[data-mw-tree="del"][data-node="p1"]').click(); app.flush(20);
      assert.strictEqual(W.tree().fields[0].pads.length, 0);
      assert.ok(/1 well moved up/.test(app.el('mw_tree_msg').textContent), 'message');
      assert.ok(card().classList.contains('rp-skip'), 'management card is left out of reports');
      assert.ok(card().innerHTML.indexOf('<script') === -1);
    },
  },
  {
    name: 'WT10 budget: tree operations (addNode / move / tree / siblings) measured in the vm harness — median ≤ 5 ms',
    wp: WP,
    run(app, assert) {
      const W = three(app);
      for (let i = 4; i <= 12; i++) { W.create('W-' + i); app.flush(30); }
      W.addNode('field', 'Alpha');
      const ms = [];
      for (let i = 0; i < 30; i++) {
        const t0 = process.hrtime.bigint();
        const p = W.addNode('pad', 'P' + i, 'f1');
        W.move('w' + (1 + (i % 12)), p.id);
        W.tree(); W.siblings('w1');
        ms.push(Number(process.hrtime.bigint() - t0) / 1e6 / 4);
      }
      ms.sort((a, b) => a - b);
      const med = ms[15];
      assert.ok(med <= 5, 'median per tree operation ' + med.toFixed(3) + ' ms (budget 5 ms)');
    },
  },
];
