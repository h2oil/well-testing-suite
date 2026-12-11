// Release 5.0 lane L7 — the project journal WTS_audit (docs/V5-PLAN.md §3.7, §4.7; fixture _v5-l7-shapes.js JOURNAL_FIELDS, L7-J-CHAIN).
//
//   AJ1  append → entries with exactly the JOURNAL_FIELDS (+ sign on sign-offs), seq 1…n, first prev = GENESIS, chain verifies
//   AJ2  L7-J-CHAIN: change one entry's text in storage → verify() reports brokenAt = that seq (3 of 5)
//   AJ3  unknown kinds and bad sign-offs are refused (5.5 R55-C5); initials ≤ 8; latest sign-off per role
//   AJ4  folding: > 500 entries fold the oldest into a summary that keeps the chain hash; verify() still passes; ≤ 200 kB
//   AJ5  project round trip: the journal is a wts_* key, so Save → New → Open restores it byte-equal and it still verifies
//   AJ6  wording: no tamper-proof / electronic-record claim in the L7 files
'use strict';

const fs = require('fs');
const path = require('path');
const L7 = require('./_v5-l7-shapes.js');

const WP = 'V5L7';

module.exports = [
  {
    name: 'AJ1 journal append: JOURNAL_FIELDS, seq, GENESIS link, chain verifies',
    wp: WP,
    run(app, assert) {
      const A = app.win.WTS_audit;
      assert.ok(A && !A.NOT_BUILT && typeof A.append === 'function', 'WTS_audit built');
      const kinds = ['save', 'open', 'report', 'import', 'note'];
      kinds.forEach((k, i) => { const r = A.append({ kind: k, route: i ? 'aga3' : null, text: 'entry ' + (i + 1) }); assert.ok(r.ok, k + ' appended'); });
      const L = A.list();
      assert.strictEqual(L.length, 5);
      const fields = Object.keys(L7.JOURNAL_FIELDS).sort();
      L.forEach((e, i) => {
        assert.deepStrictEqual(Object.keys(e).sort(), fields, 'entry fields = JOURNAL_FIELDS');
        assert.strictEqual(e.seq, i + 1);
        assert.strictEqual(e.prev, i ? L[i - 1].hash : A.GENESIS);
        assert.match(e.hash, /^[0-9a-f]{16}$/);
      });
      const v = A.verify();
      assert.ok(v.ok && v.brokenAt === null && v.n === 5 && v.chainHash === L[4].hash && A.chainHash() === L[4].hash, JSON.stringify(v));
      const raw = app.win.localStorage.getItem('wts_audit_journal');
      assert.ok(raw && JSON.parse(raw).entries.length === 5, 'stored on wts_audit_journal');
    },
  },
  {
    name: 'AJ2 L7-J-CHAIN: one edited entry text → verify().brokenAt = that seq',
    wp: WP,
    run(app, assert) {
      const A = app.win.WTS_audit, ls = app.win.localStorage;
      for (let i = 1; i <= 5; i++) A.append({ kind: 'note', text: 'n' + i });
      const c = L7.CASES.find((x) => x.id === 'L7-J-CHAIN');
      const o = JSON.parse(ls.getItem('wts_audit_journal'));
      o.entries[2].text = 'n3 edited';
      ls.setItem('wts_audit_journal', JSON.stringify(o));
      const v = A.verify();
      assert.strictEqual(v.ok, false);
      assert.strictEqual(v.brokenAt, c.expected.brokenAt, 'brokenAt');
      // an edited hash breaks it at the same entry too; a rebuilt hash on that entry breaks the next link
      o.entries[2].text = 'n3'; ls.setItem('wts_audit_journal', JSON.stringify(o));
      assert.ok(A.verify().ok, 'restored text verifies again');
      o.entries[2].text = 'other'; o.entries[2].hash = A.entryHash(o.entries[2].prev, o.entries[2]); ls.setItem('wts_audit_journal', JSON.stringify(o));
      assert.strictEqual(A.verify().brokenAt, 4, 'a re-hashed edit breaks the next link');
      assert.ok(/brokenAt|changed after/i.test(A.viewHTML()) || /does not match/.test(A.viewHTML()), 'the view says the journal changed');
    },
  },
  {
    name: 'AJ3 unknown kinds / bad sign-offs refused; sign-off record = SIGNOFF_FIELDS; latest per role',
    wp: WP,
    run(app, assert) {
      const A = app.win.WTS_audit;
      // 5.5 lane L2 (docs/V5X-PLAN.md C55-3 / R55-C5) adds the kinds well / batch / estimate (accepted: tests/wells-audit.test.js WA3);
      // any other kind is still refused
      ['wells', 'batches', 'cost', '', 'SAVE'].forEach((k) => { const r = A.append({ kind: k, text: 'x' }); assert.ok(!r.ok && r.code === 'UNKNOWN_KIND', 'refused ' + k); });
      assert.strictEqual(A.append({ kind: 'signoff', sign: { role: 'boss', initials: 'AB' } }).code, 'BAD_SIGNOFF');
      assert.strictEqual(A.append({ kind: 'signoff', sign: { role: 'checked', initials: '' } }).code, 'BAD_SIGNOFF');
      assert.strictEqual(A.list().length, 0, 'nothing stored by refusals');
      const r = A.append({ kind: 'signoff', sign: { role: 'prepared', initials: 'ABCDEFGHIJK', fingerprint: '0123456789abcdef', note: 'n' } });
      assert.ok(r.ok && r.entry.sign.initials === 'ABCDEFGH', 'initials cut to 8');
      A.append({ kind: 'signoff', sign: { role: 'prepared', initials: 'XY', fingerprint: 'fedcba9876543210' } });
      A.append({ kind: 'signoff', sign: { role: 'checked', initials: 'CD' } });
      const S = A.signoffs();
      assert.deepStrictEqual(Object.keys(S).sort(), ['checked', 'prepared']);
      assert.strictEqual(S.prepared.initials, 'XY');
      Object.keys(L7.SIGNOFF_FIELDS).forEach((f) => assert.ok(f in S.prepared, 'sign-off record has ' + f));
      assert.ok(A.verify().ok);
    },
  },
  {
    name: 'AJ4 folding: 520 entries keep ≤ 500, a summary with the chain hash, verify() passes, ≤ 200 kB',
    wp: WP,
    run(app, assert) {
      const A = app.win.WTS_audit;
      for (let i = 1; i <= 520; i++) assert.ok(A.append({ kind: i % 2 ? 'note' : 'report', text: 'entry ' + i + ' ' + 'x'.repeat(150) }).ok);
      const L = A.list(), S = A.summary();
      assert.ok(L.length <= 500 && S && S.n === 520 - L.length, 'folded ' + (S && S.n));
      assert.strictEqual(S.toSeq + 1, L[0].seq, 'summary ends right before the first kept entry');
      assert.strictEqual(L[0].prev, S.chainHash, 'the first kept entry links to the summary chain hash');
      assert.ok(A.verify().ok, 'chain verifies after folding');
      assert.ok(Buffer.byteLength(app.win.localStorage.getItem('wts_audit_journal')) <= 200 * 1024, 'byte cap');
      assert.strictEqual(L[L.length - 1].seq, 520);
    },
  },
  {
    name: 'AJ5 project round trip: the journal travels in the project file and still verifies',
    wp: WP,
    async run(app, assert) {
      const W = app.win, A = W.WTS_audit, P = W.WTS_project;
      A.append({ kind: 'note', text: 'before save' });
      A.append({ kind: 'signoff', sign: { role: 'approved', initials: 'QA' } });
      const before = W.localStorage.getItem('wts_audit_journal');
      const pay = JSON.parse(JSON.stringify(P._buildPayload()));
      assert.ok(JSON.stringify(pay).indexOf('wts_audit_journal') !== -1, 'journal key in the project payload');
      W.localStorage.removeItem('wts_audit_journal');
      assert.strictEqual(A.list().length, 0);
      await P.loadFromObject(app.toWin(pay));
      app.flush(50);
      assert.strictEqual(W.localStorage.getItem('wts_audit_journal'), before, 'byte-equal after the round trip');
      assert.ok(A.verify().ok && A.signoffs().approved.initials === 'QA');
    },
  },
  {
    name: 'AJ6 wording: the L7 files never call the fingerprint / journal tamper-proof or an electronic record or signature',
    wp: WP,
    opts: false,
    run(app, assert) {
      const B = path.join(__dirname, '..');
      const files = ['49-calc-audit.js', '49-calc-docx.js', 'v5-report-host-patch.js', '36-report.js', '30-quick-report.js'];
      const bad = [];
      files.forEach((f) => {
        const p = path.join(B, f);
        if (!fs.existsSync(p)) return;
        fs.readFileSync(p, 'utf8').split('\n').forEach((ln, i) => {
          if (/\b(never|not|nor|no)\b/i.test(ln)) return;   // disclaimers ("never a tamper-proof …") are the point
          if (/tamper[- ]?(proof|evident|resistant)|electronic[- ](record|signature)|e-record|21 CFR|Part 11|digitally signed|legally binding/i.test(ln)) bad.push(f + ':' + (i + 1) + ' ' + ln.trim().slice(0, 120));
        });
      });
      assert.deepStrictEqual(bad, [], 'claims found');
    },
  },
];
