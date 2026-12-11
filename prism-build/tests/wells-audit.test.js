// Release 5.5 lane L2 — per-event audit of the well registry through the 5.0 journal WTS_audit (docs/V5X-PLAN.md §5.5-3 C55-3,
// §5.5-5 audit fixtures; W0-C3: one job-level journal 'wts_audit_journal' — opts.journal 'job' and 'project' both write it).
//
//   WA1 AUDIT_1: create w2, rename w2, addNode f1, move w2 → 4 'well' entries seq 1–4, verify ok, entry 4 names "field 'Alpha' (f1)";
//       editing entry 3's text → brokenAt 3
//   WA2 AUDIT_1.fold: 520 'well' entries through opts.journal 'project' → 500 kept + one summary ending at seq 20, verify ok
//   WA3 opts.journal: 'job' / 'project' → the one key, any other value → BAD_JOURNAL and nothing stored, no wts_audit_project; list({kind})
//       and list({journal}); kinds batch / estimate accepted (the 5.5/L1 and 5.5/L3 call sites)
//   WA4 a switch adds 0 entries (OD55-4); the journal travels unchanged through a switch and in the project file (Save → New → Open)
//   WA5 every data-changing well action is one entry naming the node kind and name with its id: duplicate, delete, node add / rename /
//       remove, move to a pad, copy inputs, group by Client & Well Info field; 60-character names keep the ids within 200 characters
//   WA6 a 5.0 journal (kinds refused) never fails a well action; a refused registry write appends nothing
//   WA7 the automatic name ("Well N" takes the Client & Well Info name on its autosave) is journalled like a rename
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-55-shapes.js'));
const WP = '55-H';

const plain = (x) => JSON.parse(JSON.stringify(x));
function home(app) { app.hook.nav('home'); app.flush(20); }

module.exports = [
  {
    name: 'WA1 AUDIT_1: create, rename, addNode, move → 4 well entries seq 1–4 that verify, entry 4 names the field; an edited entry 3 → brokenAt 3',
    wp: WP,
    run(app, assert) {
      home(app);
      const W = app.win.WTS_wells, A = app.win.WTS_audit, ls = app.storage;
      assert.strictEqual(A.list().length, 0, 'empty journal at start');
      W.create('B-2'); app.flush(50);
      W.rename('w2', 'B-2 renamed');
      W.addNode('field', 'Alpha');
      W.move('w2', 'f1');
      const L = A.list();
      assert.deepStrictEqual(plain(L.map((e) => e.kind)), F.AUDIT_1.kinds, 'kinds');
      assert.deepStrictEqual(plain(L.map((e) => e.seq)), F.AUDIT_1.seq, 'seq');
      assert.ok(A.verify().ok, 'verifies');
      assert.ok(L[3].text.indexOf(F.AUDIT_1.entry4Names) !== -1, 'entry 4 names ' + F.AUDIT_1.entry4Names + ': ' + L[3].text);
      assert.strictEqual(L[0].text, "Well 'B-2' (w2) created");
      assert.strictEqual(L[1].text, "Well 'B-2' (w2) renamed to 'B-2 renamed'");
      assert.strictEqual(L[2].text, "Field added: field 'Alpha' (f1)");
      assert.strictEqual(L[3].text, "Well 'B-2 renamed' (w2) moved to field 'Alpha' (f1)");
      assert.ok(L.every((e) => e.route === 'wells'), 'route wells');
      assert.strictEqual(ls.getItem(A.KEY) != null && ls.getItem('wts_audit_project'), null, 'no second journal key');
      const j = JSON.parse(ls.getItem(F.AUDIT_1.journalKey)); j.entries[F.AUDIT_1.tamper.edit - 1].text = 'edited'; ls.setItem(A.KEY, JSON.stringify(j));
      assert.strictEqual(A.verify().brokenAt, F.AUDIT_1.tamper.brokenAt, 'brokenAt');
    },
  },
  {
    name: 'WA2 AUDIT_1.fold: 520 well entries (journal project) → 500 kept + one summary to seq 20; the chain still verifies',
    wp: WP,
    run(app, assert) {
      const A = app.win.WTS_audit;
      for (let i = 0; i < F.AUDIT_1.fold.appended; i++) assert.ok(A.append({ kind: 'well', text: "Well 'X' (w" + (i % 9 + 1) + ') moved to field \'F\' (f1)' }, { journal: 'project' }).ok);
      const L = A.list(), s = A.summary();
      assert.strictEqual(L.length, F.AUDIT_1.fold.kept);
      assert.strictEqual(s.fromSeq, 1); assert.strictEqual(s.toSeq, F.AUDIT_1.fold.lastFoldedSeq);
      assert.strictEqual(s.counts.well, 20, 'fold summary counts the well kind');
      assert.strictEqual(s.chainHash, L[0].prev, 'the summary keeps the chain hash');
      assert.ok(A.verify().ok);
      assert.ok(app.storage.getItem(A.KEY).length < 200 * 1024, '≤ 200 kB');
    },
  },
  {
    name: 'WA3 opts.journal job / project → the one job-level key; other values refused; list({kind}) / list({journal}); batch and estimate kinds accepted',
    wp: WP,
    run(app, assert) {
      const A = app.win.WTS_audit, ls = app.storage;
      assert.deepStrictEqual(plain(A.KINDS.slice(0, 6)), ['save', 'open', 'report', 'signoff', 'import', 'note'], 'the 5.0 kinds unchanged, first');
      assert.deepStrictEqual(plain(A.KINDS.slice(6)), ['well', 'batch', 'estimate'], 'the 5.5 kinds appended');
      const r1 = A.append({ kind: 'note', text: 'n' });
      const r2 = A.append({ kind: 'well', text: 'w' }, { journal: 'project' });
      const r3 = A.append({ kind: 'estimate', text: "Concept 'A': P50 cost 187252 cost, P90 200457, P50 time 101.8 h, prog 0123456789abcdef" }, { journal: 'job' });
      const r4 = A.append({ kind: 'batch', text: "Batch run 'cases.json': 3 cases, engines gradient, results 0123456789abcdef" }, { journal: 'project' });
      assert.ok(r1.ok && r2.ok && r3.ok && r4.ok, 'all stored');
      assert.deepStrictEqual([r1.journal, r2.journal, r3.journal, r4.journal], ['job', 'project', 'job', 'project']);
      ['x', '', 'PROJECT', 5].forEach((j) => { const r = A.append({ kind: 'note', text: 'z' }, { journal: j }); assert.ok(!r.ok && r.code === 'BAD_JOURNAL', 'refused journal ' + j); });
      assert.ok(!A.append({ kind: 'wells', text: 'z' }).ok, 'an unknown kind is still refused');
      assert.strictEqual(A.list().length, 4, 'nothing stored by refusals');
      assert.strictEqual(ls.getItem('wts_audit_project'), null, 'wts_audit_project never created (W0-C3)');
      assert.strictEqual(A.JOURNALS.project, F.AUDIT_1.journalKey); assert.strictEqual(A.JOURNALS.job, F.AUDIT_1.journalKey);
      assert.deepStrictEqual(plain(A.list({ kind: 'well' }).map((e) => e.seq)), [2]);
      assert.deepStrictEqual(plain(A.list({ kind: ['batch', 'note'] }).map((e) => e.seq)), [1, 4]);
      assert.strictEqual(A.list({ journal: 'project' }).length, 4, 'one journal: project lists every entry');
      assert.strictEqual(A.list({ journal: 'nope' }).length, 0);
      assert.ok(A.verify().ok);
      assert.ok(A.viewHTML().indexOf('<td>estimate</td>') !== -1, 'the 5.0 view shows the new kinds (one journal, no second tab)');
    },
  },
  {
    name: 'WA4 a switch adds no entry; the journal is unchanged through a switch and travels in the project file',
    wp: WP,
    run(app, assert) {
      home(app);
      const W = app.win.WTS_wells, A = app.win.WTS_audit, ls = app.storage;
      W.create('B-2'); app.flush(50); W.addNode('field', 'Alpha'); W.move('w1', 'f1');
      const before = ls.getItem(A.KEY), n = A.list().length;
      W.switchTo('w1'); app.flush(80); W.switchTo('w2'); app.flush(80);
      assert.strictEqual(A.list().length - n, F.AUDIT_1.switchEntries, 'a switch adds 0 entries');
      assert.strictEqual(ls.getItem(A.KEY), before, 'byte-equal through two switches (job-level key, never parked)');
      assert.ok(!Object.keys(JSON.parse(ls.getItem('wts_well_w1')).keys).includes(A.KEY), 'not in a parked well blob');
      const payload = plain(app.win.WTS_project._buildPayload());
      assert.strictEqual(payload.modules.storage.keys[A.KEY], before, 'in the project file');
      assert.ok(payload.modules.wells.tree && payload.modules.wells.wells[0].parent === 'f1', 'and the tree in the wells module');
      app.win.WTS_project['new'](); app.flush(60);
      app.win.WTS_project.loadFromObject(payload); app.flush(80);
      assert.strictEqual(ls.getItem(A.KEY), before, 'journal back after Open');
      assert.ok(A.verify().ok, 'and verifies');
      assert.deepStrictEqual(plain(W.tree().fields), [{ id: 'f1', name: 'Alpha', pads: [], wells: ['w1'] }], 'tree back after Open');
    },
  },
  {
    name: 'WA5 every data-changing action is one entry naming kind + name + id; long names keep the ids within 200 characters',
    wp: WP,
    run(app, assert) {
      home(app);
      const W = app.win.WTS_wells, A = app.win.WTS_audit;
      app.hook.nav('flareghg'); app.flush(30); app.input('fe_qg', '7.5'); app.flush(1200); home(app);
      W.create('B-2'); app.flush(50);
      W.addNode('field', 'Alpha'); W.addNode('pad', 'Pad 1', 'f1');
      W.move('w2', 'p1');
      W.create('B-2 copy', { duplicate: true }); app.flush(50);
      W.renameNode('p1', 'Pad One');
      app.hook.nav('flareghg'); app.flush(60);
      const cp = W.copyPage('w1', 'flareghg'); app.flush(60);
      assert.ok(cp.ok, 'copy ok');
      home(app);
      W.removeNode('p1');
      W.remove('w3'); app.flush(80);
      W.switchTo('w1'); app.flush(80);
      const t = A.list({ kind: 'well' }).map((e) => e.text);
      assert.deepStrictEqual(plain(t), [
        "Well 'B-2' (w2) created",
        "Field added: field 'Alpha' (f1)",
        "Pad added: pad 'Pad 1' (p1) in field 'Alpha' (f1)",
        "Well 'B-2' (w2) moved to pad 'Pad 1' (p1) in field 'Alpha' (f1)",
        "Well 'B-2 copy' (w3) duplicated from Well 'B-2' (w2) on pad 'Pad 1' (p1) in field 'Alpha' (f1)",
        "Pad 'Pad 1' (p1) renamed to 'Pad One'",
        "Inputs of page 'flareghg' copied from Well 'A-1' (w1) into Well 'B-2 copy' (w3)",
        "Pad removed: pad 'Pad One' (p1) in field 'Alpha' (f1); 2 wells moved up",
        "Well 'B-2 copy' (w3) deleted (was on field 'Alpha' (f1))",
      ].map((x) => x.replace("'A-1'", "'" + W.list()[0].name + "'")), 'one entry per action, none for the switches');
      assert.ok(A.verify().ok);
      // 60-character names: the template shortens names so every id survives the 200-character cap
      const long = 'N'.repeat(60);
      W.addNode('field', long + 'F'); W.addNode('pad', long + 'P', 'f2'); W.rename('w2', long + 'W');
      W.move('w2', 'p2');
      const last = A.list().pop().text;
      assert.ok(last.length <= 200, 'length ' + last.length);
      ['(w2)', '(p2)', '(f2)'].forEach((id) => assert.ok(last.indexOf(id) !== -1, 'keeps ' + id + ': ' + last));
      assert.ok(last.indexOf('<') === -1);
      // grouping by Client & Well Info: one entry per new field and one for the moves
      const n0 = A.list().length;
      const ci = JSON.parse(app.storage.getItem('h2oil_client_info') || '{}'); ci.field = 'North'; app.storage.setItem('h2oil_client_info', JSON.stringify(ci));
      W.move('w1', null); W.move('w2', null);
      const g = W.groupByClientField();
      assert.ok(g.ok && g.moved >= 1);
      const added = A.list().slice(n0 + 1).map((e) => e.text);   // after the one move entry of w2 (w1 was already unassigned)
      assert.ok(added.some((x) => /^Field added: field 'North' \(f\d+\) \(from Client & Well Info\)$/.test(x)), 'field entry');
      assert.ok(added.some((x) => /^Grouped by Client & Well Info field: \d+ wells? moved, 1 new field$/.test(x)), 'summary entry');
    },
  },
  {
    name: 'WA6 a journal that refuses the kind (5.0 build) never fails the action; a refused registry write appends nothing; the wts:well-changed action',
    wp: WP,
    run(app, assert) {
      home(app);
      const W = app.win.WTS_wells, A = app.win.WTS_audit;
      const seen = [];
      app.win.document.addEventListener('wts:well-changed', (e) => seen.push(e.detail.action));
      const real = A.append;
      A.append = () => ({ ok: false, code: 'UNKNOWN_KIND', errors: ['unknown journal kind'] });
      try {
        assert.ok(W.create('B-2').ok); app.flush(50);
        assert.ok(W.addNode('field', 'Alpha').ok);
        assert.ok(W.move('w2', 'f1').ok);
      } finally { A.append = real; }
      assert.strictEqual(A.list().length, 0, 'nothing stored by the refusing journal');
      W.switchTo('w1'); app.flush(80);
      W.rename('w2', 'Bee'); W.renameNode('f1', 'Beta'); W.move('w2', null); W.remove('w2'); app.flush(80);
      assert.deepStrictEqual(plain(seen), ['create', 'tree', 'move', 'switch', 'rename', 'tree', 'move', 'remove'], 'detail.action per event');
      const n = A.list().length;
      const realSet = app.win.WTS_lsSet;
      app.win.WTS_lsSet = (k, v, o) => (k === 'wts_wells' ? false : realSet(k, v, o));
      try { assert.strictEqual(W.addNode('field', 'Gamma').error, 'quota'); } finally { app.win.WTS_lsSet = realSet; }
      assert.strictEqual(A.list().length, n, 'no entry for a refused write');
    },
  },
  {
    name: 'WA7 the automatic "Well N" → Client & Well Info name is journalled like a rename (and only when it happens)',
    wp: WP,
    run(app, assert) {
      home(app);
      const W = app.win.WTS_wells, A = app.win.WTS_audit, ls = app.storage;
      W.create(); app.flush(50);
      const id = W.active();
      assert.ok(/^Well \d+$/.test(W.list().find((w) => w.id === id).name), 'default name');
      const n = A.list().length;
      const ci = JSON.parse(ls.getItem('h2oil_client_info') || '{}'); ci.well = 'Delta-4'; ls.setItem('h2oil_client_info', JSON.stringify(ci));
      app.win.document.dispatchEvent(new app.win.CustomEvent('wts:autosaved', { detail: { page: 'clientinfo' } }));
      assert.strictEqual(W.list().find((w) => w.id === id).name, 'Delta-4');
      const L = A.list();
      assert.strictEqual(L.length, n + 1);
      assert.strictEqual(L[L.length - 1].text, "Well 'Well 2' (" + id + ") renamed to 'Delta-4' from Client & Well Info");
      app.win.document.dispatchEvent(new app.win.CustomEvent('wts:autosaved', { detail: { page: 'clientinfo' } }));
      assert.strictEqual(A.list().length, n + 1, 'no entry when nothing changes');
    },
  },
];
