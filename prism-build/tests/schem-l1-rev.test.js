// Release 6.0 Wave 1, lane L1 — Well Schematic Builder revisions (49-calc-schem-checks.js; docs/WELL-SCHEMATIC-PLAN.md section 14 "Revisions",
// D15; frozen contract tests/_schem-shapes.js key L1: rev, revStatus, revNext, diff, diffItem, diffTypes, journal).
//
//   RV1  rev.next: the fixture's table (A … Z, AA …, a label with digits counts on) and a blank model
//   RV2  rev.issue: the entry keys, Draft by default, the four statuses and a refusal, a label used before is refused (any letter case),
//        the compact snapshot (no revisions or assembly records inside it), snapshots kept for the last 3 issues, the input untouched,
//        texts cut to their limits, no snapshot that would pass the cap
//   RV3  rev.diff against the last snapshot, worked out by hand on A-1: a tool put in a free pipe run (the split pipe is no change), a
//        renamed packer, a deleted sleeve (the run below takes its length: no change), a perforation added, the production shoe moved
//        (the string, its run and its shoe changed), a line removed, a formation changed; nothing issued → nothing to compare
//   RV4  rev.restore: the snapshot becomes the model (revisions and records kept, ids never given twice), refusals; journal() for D15
'use strict';

const WP = 'WSB-L1';
const FX = require('./_schem-shapes.js');
const L1 = require('./_schem-l1.js');
const env = require('./_schem-env.js');
const { errors, plain, freeze, canon } = env;

const X = FX.L1;
const sorted = (a) => a.slice().sort();

module.exports = [
  {
    name: 'RV1 rev.next: A … Z, AA …, labels with digits count on; a model with no revision starts at A',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S;
      assert.deepStrictEqual(errors(E), []);
      X.revNext.forEach(([labels, want]) => {
        const M = plain(FX.FIX.wellA); M.revs = labels.map((rev) => ({ rev, status: 'Approved', desc: '', by: '', date: '', snap: null }));
        assert.strictEqual(S.rev.next(freeze(M)), want, JSON.stringify(labels) + ' → ' + want);
      });
      assert.strictEqual(S.rev.next(S.blank()), 'A'); assert.strictEqual(S.rev.next(null), 'A');
      // the next label follows the LAST issue, whatever came before
      const M = plain(FX.FIX.wellA); M.revs = ['A', 'B', 'C'].map((rev) => ({ rev, status: 'Draft', desc: '', by: '', date: '', snap: null }));
      assert.strictEqual(S.rev.next(M), 'D');
    },
  },
  {
    name: 'RV2 rev.issue: entry keys, Draft by default, statuses, a label used once, the compact snapshot, the last 3 snapshots kept, input untouched',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, A = freeze(plain(FX.FIX.wellA)), before = canon(A);
      let r = S.rev.issue(A, { desc: 'First issue', by: 'Engineer 1', date: '2026-12-01' });
      assert.ok(r.ok, JSON.stringify(r.error)); assert.deepStrictEqual(Object.keys(r), FX.SHAPE.opOk);
      assert.strictEqual(canon(A), before, 'the input is not changed');
      let M = plain(r.M);
      assert.strictEqual(M.revs.length, 1); assert.deepStrictEqual(Object.keys(M.revs[0]), X.rev, 'entry keys');
      assert.deepStrictEqual([M.revs[0].rev, M.revs[0].status, M.revs[0].desc, M.revs[0].by, M.revs[0].date], ['A', 'Draft', 'First issue', 'Engineer 1', '2026-12-01'], 'the next label and Draft');
      // the snapshot: the model as it was issued, without revisions, records or the record counter
      const snap = M.revs[0].snap;
      assert.ok(snap && Array.isArray(snap.strings), 'a snapshot');
      assert.ok(!('revs' in snap) && !('asm' in snap) && !('asmNext' in snap), 'compact: ' + Object.keys(snap).join());
      assert.strictEqual(canon(snap.strings), canon(A.strings)); assert.strictEqual(canon(snap.perfs), canon(A.perfs));
      // every status; anything else is refused
      X.revStatus.forEach((st, i) => {
        const q = S.rev.issue(freeze(plain(M)), { rev: 'S' + i, status: st }); assert.ok(q.ok, st); assert.strictEqual(plain(q.M).revs[1].status, st);
      });
      ['draft', 'Final', 7].forEach((st) => assert.strictEqual(S.rev.issue(freeze(plain(M)), { status: st }).error.code, 'BAD_KIND', 'status ' + st));
      // a label is used once, in any letter case
      ['A', 'a'].forEach((L) => { const q = S.rev.issue(freeze(plain(M)), { rev: L }); assert.strictEqual(q.error.code, 'OVERLAP', 'label ' + L); assert.ok(/once/.test(q.error.text)); });
      // four issues: only the last 3 keep a snapshot
      ['B', 'C', 'D'].forEach((L, i) => { r = S.rev.issue(freeze(M), { status: X.revStatus[Math.min(i + 1, 3)] }); assert.ok(r.ok); M = plain(r.M); });
      assert.deepStrictEqual(M.revs.map((x) => x.rev), ['A', 'B', 'C', 'D']);
      assert.deepStrictEqual(M.revs.map((x) => !!x.snap), [false, true, true, true], 'snapshots for the last ' + X.consts.SNAP_KEEP);
      assert.strictEqual(S.rev.SNAP_KEEP, X.consts.SNAP_KEEP); assert.deepStrictEqual(plain(S.rev.STATUS), X.revStatus);
      // texts are plain and cut: description 300, by 40, date 24; a label of up to 12 characters
      r = S.rev.issue(freeze(plain(M)), { rev: 'E', desc: 'd'.repeat(400), by: 'b'.repeat(60), date: '2'.repeat(30) });
      const e = plain(r.M).revs[4]; assert.deepStrictEqual([e.desc.length, e.by.length, e.date.length], [300, 40, 24]);
      // the cap: a snapshot that would take the record over CAP_BYTES issues nothing
      // (the record itself is 1 kB under the cap; the snapshot adds the strings and lists again, several kB)
      const big = plain(FX.FIX.wellA); big.asm = [{ n: 1, note: 'y'.repeat(FX.STORE.CAP_BYTES - JSON.stringify(big).length - 1000) }];
      assert.ok(S.store === undefined || JSON.stringify(plain(S.normalize(big).M)).length < FX.STORE.CAP_BYTES, 'the record fits without the snapshot');
      r = S.rev.issue(freeze(big), { rev: 'A' });
      assert.strictEqual(r.ok, false); assert.strictEqual(r.error.code, 'TOO_BIG', 'never truncated'); assert.ok(r.error.text.length <= 300);
      // not a model
      assert.strictEqual(S.rev.issue(null, {}).error.code, 'BAD_KIND');
    },
  },
  {
    name: 'RV3 rev.diff against the last snapshot on A-1: tool added (split pipe not counted), packer renamed, sleeve deleted, perforation added, shoe moved, line removed, formation changed',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, op = S.op;
      const A = freeze(plain(FX.FIX.wellA));
      const none = plain(S.rev.diff(A));
      assert.deepStrictEqual(Object.keys(none), X.diff); assert.deepStrictEqual(none, { since: null, added: [], changed: [], removed: [], n: 0, items: [] }, 'nothing issued');
      let M = plain(S.rev.issue(A, { rev: 'A' }).M);
      assert.deepStrictEqual(plain(S.rev.diff(M)).n, 0, 'just issued: no change');
      const step = (r, what) => { assert.ok(r.ok, what + ': ' + JSON.stringify(r.error)); M = plain(r.M); return r; };
      // 1 a nipple at 5,000 ft inside r14 (316 … 7,446 ft): the run splits round it — the pipe still covers its old depths: no change
      const nip = step(op.placeAt(freeze(M), 's5', { kind: 'nipple', len_ft: 2 }, 5000, { mode: 'fit' }), 'nipple').sel[0];
      // 2 the packer r17 renamed
      step(op.updateRow(freeze(M), 's5', 'r17', { name: 'Packer A' }), 'rename');
      // 3 the sleeve r15 (7,446 … 7,450 ft) deleted: the run r16 directly below takes its 4 ft (7,446 … 7,512 ft) — pipe over old pipe and
      // the gap: no change for r16
      step(op.deleteRows(freeze(M), 's5', ['r15'], { mode: 'fit' }), 'delete');
      // 4 a perforation touching p22 (9,850 … 9,910 ft)
      const pf = step(op.addPerf(freeze(M), { top_ft: 9910, bot_ft: 9950, spf: 6 }), 'perf').sel[0];
      // 5 the production shoe moved 50 ft down: the string (its bottom), its run r8 (now 0 … 8,048 ft, longer than its old pipe) and the
      // shoe r9 (now 8,048 … 8,050 ft) changed
      step(op.updateString(freeze(M), 's3', { bot_ft: 8050 }), 'shoe');
      // 6 the control line removed (its valve stays)   7 the cap shale's rock changed
      step(op.removeLine(freeze(M), 'l27'), 'line'); step(op.updateForm(freeze(M), 'f24', { rock: 'mudstone' }), 'form');
      const D = plain(S.rev.diff(freeze(M)));
      assert.strictEqual(D.since, 'A');
      assert.deepStrictEqual(sorted(D.added), sorted([nip, pf]), 'added: ' + JSON.stringify(D.items));
      assert.deepStrictEqual(sorted(D.changed), sorted(['r17', 's3', 'r8', 'r9', 'f24']), 'changed');
      assert.deepStrictEqual(sorted(D.removed), sorted(['r15', 'l27']), 'removed');
      assert.strictEqual(D.n, 9); assert.strictEqual(D.items.length, 9);
      D.items.forEach((it) => {
        assert.deepStrictEqual(Object.keys(it).slice(0, X.diffItem.length), X.diffItem, 'item keys');
        assert.ok(X.diffTypes.includes(it.type) && ['added', 'changed', 'removed'].includes(it.change), JSON.stringify(it));
      });
      const by = {}; D.items.forEach((it) => { by[it.id] = it; });
      assert.deepStrictEqual([by[nip].type, by[nip].sid, by[nip].top_ft, by[nip].bot_ft], ['row', 's5', 5000, 5002], 'the nipple and its depths');
      assert.deepStrictEqual([by.r15.top_ft, by.r15.bot_ft, by.r15.name], [7446, 7450, 'Sliding sleeve'], 'a removed row keeps its old depths (for the drawing)');
      assert.deepStrictEqual([by.s3.type, by.s3.bot_ft], ['string', 8050]); assert.deepStrictEqual([by.r9.top_ft, by.r9.bot_ft], [8048, 8050]);
      assert.deepStrictEqual([by.l27.type, by[pf].type, by.f24.type], ['line', 'perf', 'form']);
      // a new string and a removed one: the string and every one of its rows
      let r = op.addString(freeze(M), { role: 'tubing', kind: 'work', name: 'Work string', pipe: { kind: 'tubing', od_in: 2.875, id_in: 2.441, wt_ppf: 6.5, jt_ft: 31 }, bot_ft: 3000 });
      const D2 = plain(S.rev.diff(r.M)), ns = r.sel[0], nrow = plain(r.M).strings.filter((s) => s.id === ns)[0].rows[0].id;
      assert.ok(D2.added.includes(ns) && D2.added.includes(nrow) && D2.n === 11, 'a new string and its run: ' + JSON.stringify(D2.added));
      r = op.removeString(freeze(M), 's4');
      const D3 = plain(S.rev.diff(r.M));
      assert.ok(D3.removed.includes('s4') && D3.removed.includes('r10') && D3.removed.includes('r11'), 'the liner and its rows removed: ' + JSON.stringify(D3.removed));
      // the diff follows the LAST snapshot: issued again, nothing has changed
      assert.strictEqual(plain(S.rev.diff(S.rev.issue(freeze(M), { rev: 'B' }).M)).n, 0, 'against B');
    },
  },
  {
    name: 'RV4 rev.restore: the snapshot becomes the model (revisions and records stay, ids never given twice), refusals; rev.journal for the project journal (D15)',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, op = S.op, A = freeze(plain(FX.FIX.wellA));
      let M = plain(S.rev.issue(A, { rev: 'A', status: 'Approved', desc: 'As designed', by: 'E1' }).M);
      M = plain(op.placeAt(freeze(M), 's5', { kind: 'nipple', len_ft: 2 }, 5000).M);
      M.asm = [{ n: 1, name: 'Packer assembly' }]; M.asmNext = 2;
      M = plain(S.rev.issue(freeze(M), { rev: 'B', status: 'For review' }).M);
      const nextBefore = M.next;
      const r = S.rev.restore(freeze(M), 'a');
      assert.ok(r.ok, JSON.stringify(r.error)); assert.deepStrictEqual(Object.keys(r), FX.SHAPE.opOk);
      const R = plain(r.M);
      assert.strictEqual(canon(R.strings), canon(A.strings), 'the strings of revision A');
      assert.deepStrictEqual(R.revs.map((x) => x.rev), ['A', 'B'], 'the revisions stay'); assert.deepStrictEqual(R.asm, [{ n: 1, name: 'Packer assembly' }]); assert.strictEqual(R.asmNext, 2);
      assert.ok(R.next >= nextBefore, 'an id is never given twice: ' + R.next + ' ≥ ' + nextBefore);
      assert.deepStrictEqual(plain(S.normalize(R).fixes), [], 'a normal model');
      assert.strictEqual(plain(S.rev.diff(R)).since, 'B', 'the diff is still against the last issue');
      assert.strictEqual(S.rev.restore(M, 'Z').error.code, 'NO_ROW'); assert.strictEqual(S.rev.restore(null, 'A').error.code, 'BAD_KIND');
      // an old issue without a snapshot
      let W = freeze(plain(M)); ['C', 'D'].forEach((L) => { W = S.rev.issue(W, { rev: L }).M; });
      const old = S.rev.restore(W, 'A'); assert.strictEqual(old.error.code, 'NO_ROW'); assert.ok(/last 3/.test(old.error.text), old.error.text);
      // the journal entry of an issue: the existing kind 'well' (the kind list is pinned), the route, the label and status in the text
      const j = plain(S.rev.journal(M, 'A'));
      assert.deepStrictEqual(Object.keys(j), X.journal); assert.strictEqual(j.kind, 'well'); assert.strictEqual(j.route, 'schematic');
      assert.ok(/revision A/.test(j.text) && /Approved/.test(j.text) && /As designed/.test(j.text) && /Example well A-1/.test(j.text) && j.text.length <= 200, j.text);
      assert.strictEqual(S.rev.journal(M, 'Q'), null);
    },
  },
];
