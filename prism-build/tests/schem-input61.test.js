// Release 6.1, lane L1 (docs/V61-PLAN.md section 6): typed lines and pasted tables of the Well Schematic Builder
// (prism-build/49-calc-schem-cmd.js, 49-calc-schem-ui-tally.js). Judge of every form: right, asked with the named words, or refused; never silent.
//
//   IN1  1.1  forced joint lists and formation tops of the table generator: nothing is stored wrong in silence
//   IN2  1.2  "Fill in numbers": a serial number goes to the row its depth or its length points to; asked where nothing points; no replaced number without a word
//   IN3  1.2  what is no serial number; one serial number on several lines
'use strict';

const FX = require('./_schem-shapes.js');
const env = require('./_schem-env.js');
const { plain } = env;
const WP = 'WSB-61L1';

// ── the paste dialog of the tally ──
const P = (app) => app.win.WTS_schem_page;
const tub = (m) => m.strings.filter((s) => s.role === 'tubing')[0];
const T35 = { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', conn: '', jt_ft: 31 };
// Tubing 0 to 7,000; upper nipple 7,000 to 7,002; pipe; packer 7,100 to 7,106; pipe; lower nipple 7,200 to 7,203; guide
function two(S, more) {
  const M = plain(S.blank()), t = (n, len) => ({ id: 'r' + n, kind: 'tubing', name: 'Tubing', len_ft: len, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3 });
  const x = (n, kind, name, len, o) => Object.assign({ id: 'r' + n, kind, name, len_ft: len }, o || {});
  M.strings = [{ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: T35, hole_in: null, toc_ft: null,
    rows: [t(1, 7000), x(2, 'nipple', 'Landing nipple', 2, more && more.up), t(3, 98), x(4, 'packer', 'Production packer', 6), t(5, 94), x(6, 'nipple', 'Landing nipple', 3), t(7, 95), x(8, 'guide', 'Wireline entry guide', 2)] }];
  M.next = 20; return S.normalize(M).M;
}
function start(app, more) {
  app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300);
  P(app).load(two(app.win.WTS_schem, more), 'test'); P(app).view('tally'); app.flush(10);
}
function paste(app, text, mode) {
  P(app).api().open('tallypaste', { mode: mode || 'fill' }); app.flush(5);
  const d = app.el('wsb_dlg'), f = Array.from(d.querySelectorAll('[data-k]')).filter((x) => x.getAttribute('data-k') === 'p.text')[0]; app.input(f, text); app.flush(10);
  const X = app.win.WTS_schem_ext.tally.test.pasteNow(), b = d.querySelector('[data-act="ptgo"]');
  return { X, d, b, off: b.getAttribute('aria-disabled') === 'true', text: d.textContent, doubts: Array.from(X.doubts, (q) => q.text), to: Array.from(X.rows, (y) => (y.to ? y.to.id : null)) };
}
const serials = (app) => { const o = {}; tub(P(app).model()).rows.forEach((r) => { if (r.serial) o[r.id] = r.serial; }); return o; };
const press = (app, q) => { app.click(q.d.querySelector('[data-act="ptgo"]')); app.flush(10); };
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|ft|bbls?|lbm|lb)(?![A-Za-z0-9_])/;

module.exports = [
  { name: 'IN1 forced joint lists and formation tops of the generator: never silent', wp: WP, run(app, assert) {
    const G = require('./_schem-gen-tables.js');
    ['joints', 'tops'].forEach((kind) => { for (let i = 0; i < 80; i++) { const c = G.make(9300001 + i, { kind }), r = G.judge(app, c); assert.ok(c.kind === kind && r.outcome !== 'silent' && r.outcome !== 'dropped' && r.outcome !== 'crash', kind + ' ' + c.seed + ': ' + r.outcome + ' ' + JSON.stringify(r.diffs.slice(0, 2))); } });
  } },
  { name: 'IN2 fill in numbers: the row a depth or a length points to; asked where nothing points; a replaced number is named', wp: WP, run(app, assert) {
    start(app);
    // the depth of the lower nipple: its serial number lands there
    [['Item\tTop (ft)\tSerial no\nLanding nipple\t7200.4\tSN 123', 'top'], ['Item\tBottom (ft)\tSerial no\nLanding nipple\t7203\tSN 123', 'bottom'], ['Item\tDepth (ft)\tSerial no\nLanding nipple\t7200\tSN 123', 'depth'],
      ['Item\tDepth (m)\tSerial no\nLanding nipple\t2194.56\tSN 123', 'metres'], ['Item\tLength (ft)\tSerial no\nLanding nipple\t3.02\tSN 123', 'length'], ['Tally of 3 May, all depths in metres\nItem\tDepth\tSerial no\nLanding nipple\t2194.56\tSN 123', 'title']].forEach(([t, w]) => {
      const q = paste(app, t); assert.deepStrictEqual(q.to, ['r6'], w); assert.deepStrictEqual(q.doubts, [], w); assert.ok(!q.off, w);
    });
    press(app, paste(app, 'Item\tTop (ft)\tSerial no\nLanding nipple\t7200\tSN 123')); assert.deepStrictEqual(serials(app), { r6: 'SN 123' }, 'stored on the lower one');
    // two rows, one line, nothing that points: asked, and only the second press stores
    start(app); let q = paste(app, 'Item\tSerial no\nLanding nipple\t123');
    assert.strictEqual(q.doubts.length, 1); assert.ok(/2 landing nipples in the string, 1 in the table: row 2 gets SN 123/.test(q.doubts[0]), q.doubts[0]);
    assert.ok(/: correct$/.test(q.b.textContent) && q.text.includes(q.doubts[0]), q.b.textContent); press(app, q); assert.deepStrictEqual(serials(app), {}, 'not on the first press');
    press(app, q); assert.deepStrictEqual(serials(app), { r2: '123' });
    // as many rows as lines in the same order: certain
    start(app); q = paste(app, 'Item\tSerial no\nLanding nipple\tA1\nProduction packer\tB1\nLanding nipple\tC1'); assert.deepStrictEqual(q.doubts, []); press(app, q); assert.deepStrictEqual(serials(app), { r2: 'A1', r4: 'B1', r6: 'C1' });
    // a depth that points to one row only decides for a part of the lines too
    start(app); q = paste(app, 'Item\tTop (ft)\tSerial no\nLanding nipple\t7200\tC1\nLanding nipple\t7000\tA1', 'fill'); assert.deepStrictEqual(q.to.slice().sort(), ['r2', 'r6']);
    q = paste(app, 'No\tItem\tTop (ft)\tSerial no\n1\tLanding nipple\t7200\tC1\n2\tProduction packer\t7100\tB1\n3\tLanding nipple\t7199\tA1'); assert.ok(q.off && /point to row 6/.test(q.text), q.text);
    // the depth of one line and the order point to different rows
    q = paste(app, 'Item\tLength (ft)\tSerial no\nLanding nipple\t3\tC1\nLanding nipple\t2\tA1'); assert.deepStrictEqual(q.to, ['r6', 'r2']); assert.ok(q.doubts.some((t) => /order/.test(t) && /row 6/.test(t)), JSON.stringify(q.doubts));
    // a depth that fits no row of that name is said, never dropped
    q = paste(app, 'Item\tTop (ft)\tSerial no\nProduction packer\t7300\tB1'); assert.ok(q.doubts.some((t) => /7,300/.test(t) && /7,100/.test(t) && /row 4/.test(t)), JSON.stringify(q.doubts));
    // more lines than rows: refused
    q = paste(app, 'Item\tSerial no\nProduction packer\tB1\nProduction packer\tB2'); assert.ok(q.off && /No row of Tubing is left/.test(q.text), q.text);
    // a number that is replaced: old and new are named
    start(app, { up: { serial: 'OLD-7', maker: 'Own stock' } }); q = paste(app, 'Item\tTop (ft)\tSerial no\tMaker\nLanding nipple\t7000\tNEW-8\tOwn stock');
    assert.strictEqual(q.doubts.length, 1, JSON.stringify(q.doubts)); assert.ok(/row 2/i.test(q.doubts[0]) && q.doubts[0].includes('OLD-7') && q.doubts[0].includes('NEW-8') && !/Own stock/.test(q.doubts[0]), q.doubts[0]);
    assert.deepStrictEqual(paste(app, 'Item\tTop (ft)\tSerial no\nLanding nipple\t7000\tOLD-7').doubts, [], 'the same number again');
    // what the reader takes for granted stays a question here: which end is first, which string, columns without headings
    q = paste(app, 'Item\tSerial no\nWireline entry guide\tG1\nLanding nipple\tC1\nProduction packer\tB1\nLanding nipple\tA1'); assert.deepStrictEqual(q.to, ['r2', 'r4', 'r6', 'r8']); assert.ok(q.doubts.some((t) => /bottom up/.test(t)), JSON.stringify(q.doubts));
    q = paste(app, 'String\tItem\tSerial no\nUpper\tProduction packer\tB1\nLower\tLanding nipple\tC1'); assert.ok(q.doubts.some((t) => /holds 2 strings/.test(t)), JSON.stringify(q.doubts));
    // Metric: no imperial unit in the words
    app.win.WTS_units.setSystem('metric'); app.flush(20); q = paste(app, 'Item\tTop (m)\tSerial no\nProduction packer\t2225\tB1'); assert.ok(q.doubts.length === 1 && !UA10.test(q.doubts[0]), JSON.stringify(q.doubts));
  } },
  { name: 'IN3 blank, dash, n/a, various and see list are no serial number; one serial number on several lines is asked', wp: WP, run(app, assert) {
    const E = env.engines({ metric: false }), R = plain(E.C.readTable('Item\tLength (ft)\tSerial no\nPacker\t6\tvarious\nLanding nipple\t2\tsee list\nSliding sleeve\t4\t-\nPup joint\t6\tn/a\nTubing anchor\t3\tV-1', {}));
    assert.deepStrictEqual(R.rows.map((r) => r.serial), ['', '', '', '', 'V-1']); assert.ok(R.notes.some((t) => /various/.test(t) && /see list/.test(t)), JSON.stringify(R.notes));
    start(app); let q = paste(app, 'Item\tLength (ft)\tSerial no\nPacker\t6\tS1\nLanding nipple\t2\tS2\nSliding sleeve\t4\tS1', 'new');
    let t = q.doubts.filter((x) => /S1/.test(x)); assert.strictEqual(t.length, 1, JSON.stringify(q.doubts)); assert.ok(/lines 2 and 4/.test(t[0]), t[0]);
    q = paste(app, 'Tally A-12\nItem\tLength (ft)\tSerial no\nPacker\t6\tS1\nLanding nipple\t2\tS2\nSliding sleeve\t4\tS1', 'new'); assert.ok(q.doubts.some((x) => /lines 3 and 5/.test(x)), JSON.stringify(q.doubts));
    q = paste(app, 'Item\tLength (ft)\tSerial no\nPacker\t6\tvarious\nLanding nipple\t2\tvarious', 'new'); assert.ok(!q.doubts.some((x) => /various/.test(x)));
    q = paste(app, 'Item\tTop (ft)\tSerial no\nProduction packer\t7100\tS1\nLanding nipple\t7200\tS1'); assert.ok(q.doubts.some((x) => /S1/.test(x) && /lines 2 and 3/.test(x)), JSON.stringify(q.doubts));
  } }
];
