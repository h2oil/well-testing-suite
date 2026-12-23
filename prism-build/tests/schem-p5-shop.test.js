// Release 6.0 lane P5 — the assembly-record engine WTS_schem_shop (prism-build/49-calc-schem-shop.js; docs/WELL-SCHEMATIC-PLAN.md section 11).
//   SR1  records: numbers never issued twice (also after a delete and with a counter behind), copy leaves out what belongs to the parts, limits,
//        the input is never changed, a hostile stored record is read safely
//   SR2  items: the row operations on the record's own rows, two equal joints stay two items, torque goes with its connection, measured lengths
//   SR3  typed text: a list of items, counts, lengths with units, a near miss asked, refusals; the row commands; nothing but rows can change
//   SR4  torque marks, range copy, drift (table drift, special drift, smallest bore), pressure drop and limit, steps by hand
//   SR5  release: who / role / date, letter, lock, fingerprint; revise; the kept release and its verification after an edit; A to Z and on
//   SR6  into a string: at a depth and below the last row, one place only, differs / resync with depths kept and a control line kept,
//        no SERIAL_DUP; a record from string rows
//   SR8  a re-sync names every moved row by its net move, in both modes, and says nothing when nothing moved
//   SR9  deleting a record gives the serial numbers back to the rows; the ones without a row are named
//   SR7  sheet and workbook: every value in the display unit, hostile text escaped, Metric without imperial tokens, the drawing's balloons
'use strict';
const { engines, plain, freeze } = require('./_schem-env');
const crypto = require('crypto');
const FILES = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-schem-qr.js', '40-calc-tubulars.js', '49-calc-schem-checks.js', '49-calc-schem-cmd.js', '49-calc-schem-draw.js', '49-calc-schem-model.js', '49-calc-schem-shop.js', '49-calc-schem-sym.js', '49-calc-schem-sym2.js'];
const FT = 0.3048, BAD = '<img src=x onerror=alert(1)>';
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|°F|ft|bbls?|lbm|lb|in²)(?![A-Za-z0-9_])/;
function env(o) { const E = engines(Object.assign({ files: FILES, store: true, metric: false, dc: false }, o || {})); E.win.WTS_report = { sha256: (t) => crypto.createHash('sha256').update(t, 'utf8').digest('hex') }; E.N = E.win.WTS_schem_shop; return E; }
const P35 = { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80' };
function rec(E, rows) { const r = E.N.create(E.S.blank(), { name: 'Flow control', pipe: P35, rows: rows || [{ kind: 'pup', len_ft: 10, id_in: 2.992 }, { kind: 'nipple', len_ft: 1.5, id_in: 2.75 }, { kind: 'pup', len_ft: 4, id_in: 2.992 }] }); if (!r.ok) throw new Error(r.error.text); return { M: freeze(plain(r.M)), id: r.id }; }
const T = (name, run) => ({ name, wp: 'WSB-P5', opts: false, run: (app, assert) => run(assert) });
const kinds = (E, M, id) => E.N.get(M, id).rows.map((r) => r.kind).join(' ');
module.exports = [
  T('SR1 records: numbers, copy, delete, limits, hostile content', (assert) => {
    const E = env(), N = E.N; let { M, id } = rec(E);
    assert.deepStrictEqual(E.logs, []); assert.strictEqual(N.code(N.get(M, id)), 'A-001');
    assert.ok(E.S.FEATURES.shop && E.S.FEATURES.qr && E.S.FEATURES.pictures);
    let r = N.setRow(M, id, 'r1', { serial: 'S1', meas_ft: 9.9, dft: 'pass', partNo: 'P1' }); r = N.setConn(r.M, id, 'r1', { min: 10, app: 12 }); r = N.update(r.M, id, { mk: { by: 'X', date: '2026-01-02', compound: 'C' } }); r = N.addTest(r.M, id, { name: 'T', p_psi: 100, end_psi: 99, hold_min: 5 });
    const c = N.copy(freeze(plain(r.M)), id), k = N.get(c.M, c.id);
    assert.strictEqual(N.code(k), 'A-002'); assert.deepStrictEqual([k.rows[0].serial, k.rows[0].meas_ft, k.rows[0].dft, k.rows[0].tqApp, k.mk.by, k.mk.date, k.tests[0].end_psi], [undefined, undefined, undefined, undefined, '', '', null]);
    assert.deepStrictEqual([k.rows[0].partNo, k.rows[0].tqMin, k.mk.compound, k.tests[0].p_psi], ['P1', 10, 'C', 100]);
    r = N.remove(c.M, c.id); assert.strictEqual(N.list(r.M).length, 1); r = N.create(r.M, {}); assert.strictEqual(N.code(N.get(r.M, r.id)), 'A-003', 'the number of a deleted record is not used again');
    const back = plain(r.M); back.asmNext = 1; assert.strictEqual(N.code(N.get(N.create(back, {}).M, N.create(back, {}).id)), 'A-004', 'a counter behind the records');
    const f = E.S.normalize(plain(r.M)); assert.deepStrictEqual(plain(f.fixes), []); assert.deepStrictEqual(plain(N.list(f.M)), plain(N.list(r.M)), 'the store keeps a record as it is');
    assert.strictEqual(N.create(E.S.blank(), { rows: Array(61).fill({ kind: 'pup', len_ft: 1 }) }).error.code, 'TOO_BIG');
    assert.strictEqual(N.update(M, 'a99', { name: 'x' }).error.code, 'NO_ROW');
    const H = plain(E.S.blank()); H.asm = [null, 3, { id: 'a1', no: 'x', name: { a: 1 }, rows: [{ id: '__proto__', kind: 'pup', len_ft: 'NaN', tqApp: 'z', serial: {} }, 7, { kind: '<b>' }], tests: 'no', rels: [{ rev: '<i>', fp: 'zz' }], pics: [{ id: 'x/../y' }], state: 'released', pipe: 5, sign: [1], drift: [], next: -4 }, { id: '"><x', rows: [] }];
    const L = N.list(H); assert.strictEqual(L.length, 1); assert.deepStrictEqual([L[0].no, L[0].rows.length, L[0].pics.length, L[0].rels[0].fp], [0, 1, 0, '']); N.steps(L[0]); assert.ok(N.sheet(H, 'a1', {}).html);
    assert.deepStrictEqual(plain(N.clean(L[0])), plain(L[0]), 'reading twice gives the same');
  }),
  T('SR2 items: order, equal joints, torque with its connection, measured lengths', (assert) => {
    const E = env(), N = E.N; let r, { M, id } = rec(E, [{ kind: 'tubing', len_ft: 31 }, { kind: 'tubing', len_ft: 31 }, { kind: 'nipple' }]);
    assert.strictEqual(kinds(E, M, id), 'tubing tubing nipple', 'two equal joints side by side are two items'); assert.strictEqual(N.get(M, id).rows[2].lenNom, true);
    const ids = N.get(M, id).rows.map((x) => x.id); r = N.setConn(M, id, ids[1], { min: 100, opt: 150, max: 200, app: 160 }); r = N.setRow(r.M, id, ids[0], { serial: 'A', meas_ft: 31.12 });
    const up = N.rowOp(r.M, id, 'moveBy', [[ids[2]], -1]); assert.strictEqual(kinds(E, up.M, id), 'tubing nipple tubing'); assert.ok(N.conns(N.get(up.M, id)).every((c) => c.app === null)); assert.ok(/torque of 1 connection was removed/.test(up.notes[0].text));
    const mv = N.addItem(r.M, id, { kind: 'pup', len_ft: 2 }, 0); assert.strictEqual(N.conns(N.get(mv.M, id))[2].app, 160, 'a connection that stays keeps its torque');
    const d = N.rowOp(r.M, id, 'duplicate', [[ids[0]]]), dr = N.get(d.M, id).rows; assert.strictEqual(dr.length, 4); assert.deepStrictEqual([dr[0].serial, dr[1].serial, dr[1].meas_ft], ['A', undefined, undefined]);
    const m = N.useMeasured(r.M, id); assert.strictEqual(N.get(m.M, id).rows[0].len_ft, 31.12); assert.strictEqual(N.useMeasured(m.M, id).ok, false);
    assert.strictEqual(N.setRow(M, id, ids[0], { meas_ft: -1 }).error.code, 'BAD_LEN'); assert.strictEqual(N.setRow(M, id, ids[0], { len_ft: -1 }).error.code, 'BAD_LEN'); assert.strictEqual(N.rowOp(M, id, 'placeAt', []).ok, false);
    r = N.rowOp(r.M, id, 'deleteRows', [ids]); assert.strictEqual(N.get(r.M, id).rows.length, 0); r = N.addItem(r.M, id, { kind: 'pup', len_ft: 1 }); assert.ok(!ids.includes(N.get(r.M, id).rows[0].id), 'an item id is not used again');
  }),
  T('SR3 typed text', (assert) => {
    const E = env(), N = E.N, r0 = N.create(E.S.blank(), { pipe: P35 }), id = r0.id; let M = r0.M, r;
    r = N.say(M, id, 'pup joint 10 ft; landing nipple, 2 pup joint 4 ft\nsliding sleeve 1.2 m', {}); assert.ok(r.ok, JSON.stringify(r.error)); M = r.M;
    assert.strictEqual(kinds(E, M, id), 'pup nipple pup pup sleeve'); const R = N.get(M, id).rows; assert.deepStrictEqual([R[0].len_ft, R[1].lenNom, R[3].len_ft], [10, true, 4]); assert.ok(Math.abs(R[4].len_ft - 1.2 / FT) < 1e-12);
    assert.strictEqual(r.lines.filter((l) => l.kind === 'do').length, 4);
    assert.strictEqual(N.say(M, id, 'niple', {}).lines[0].kind, 'ask');
    [['packer at 20 ft', /without depths/], ['frobnicator', /no item called/], ['', /Type the items/], ['pup joint 0 ft', /not a length/], ['delete row 99', /./], ['move it', /Try for example/], ['swap row 1 and row 1', /two different/], ['move row 1 above row 2', /already item 1/], ['move row 9 above row 1', /no item 9/], ['move row 1 to 30 ft', /without depths/], ['pup joint 99999999 m', /between 0 and 60,000/], ['set length of row 1 to 99999999 m', /between 0 and 60,000/], ['move everything', /./]].forEach(([t, re]) => { const x = N.say(M, id, t, {}); assert.strictEqual(x.ok, false, t); assert.ok(re.test(x.lines[0].text), t + ': ' + x.lines[0].text); assert.strictEqual(x.M, null); });
    r = N.say(M, id, 'delete row 2', {}); assert.strictEqual(kinds(E, r.M, id), 'pup pup pup sleeve'); r = N.say(M, id, 'move row 5 up', {}); assert.strictEqual(kinds(E, r.M, id), 'pup nipple pup sleeve pup');
    r = N.say(M, id, 'set length of row 1 to 9.8 ft', {}); assert.strictEqual(N.get(r.M, id).rows[0].len_ft, 9.8);
    const nm = (t) => { const x = N.say(M, id, t, {}); assert.ok(x.ok, t + ': ' + x.lines[0].text); assert.ok(x.label && x.lines[0].kind === 'do'); return kinds(E, x.M, id); };
    assert.strictEqual(nm('move row 5 above row 1'), 'sleeve pup nipple pup pup'); assert.strictEqual(nm('move row 1 below row 2'), 'nipple pup pup pup sleeve'); assert.strictEqual(nm('move item 2 to above item 1'), 'nipple pup pup pup sleeve'); assert.strictEqual(nm('set length of item 1 to 3 ft'), 'pup nipple pup pup sleeve'); assert.strictEqual(nm('move item 2 to the bottom'), 'pup pup pup sleeve nipple'); assert.strictEqual(nm('swap rows 2 and 5'), 'pup sleeve pup pup nipple');
    assert.strictEqual(N.get(N.say(M, id, 'rename row 2 to Top nipple', {}).M, id).rows[1].name, 'Top nipple'); assert.strictEqual(N.get(N.say(M, id, 'rename item 2 to Item 7', {}).M, id).rows[1].name, 'Item 7');
    ['delete tubing casing', 'set datum to GL', 'change title to x'].forEach((t) => { const x = N.say(M, id, t, {}); if (x.ok) { const a = plain(x.M), b = plain(M); a.asm = b.asm = 0; assert.deepStrictEqual(a, b, t); } });
    const m = env({ metric: true }), q = m.N.create(m.S.blank(), {}); assert.ok(Math.abs(m.N.get(m.N.say(q.M, q.id, 'pup joint 3 m', {}).M, q.id).rows[0].len_ft - 3 / FT) < 1e-12); assert.strictEqual(m.N.say(q.M, q.id, 'pup joint 3', {}).ok, false, 'a number without a unit is not guessed');
  }),
  T('SR4 torque, drift, tests and the steps by hand', (assert) => {
    const E = env(), N = E.N; let { M, id } = rec(E), r = N.setConn(M, id, 'r1', { min: 100, opt: 150, max: 200, app: 99 });
    const mark = (x) => N.conns(N.get(x.M, id))[0].mark; assert.strictEqual(mark(r), 'low'); assert.strictEqual(mark(N.setConn(r.M, id, 'r1', { app: 200 })), 'ok'); assert.strictEqual(mark(N.setConn(r.M, id, 'r1', { app: 201 })), 'high');
    assert.strictEqual(N.conns(N.get(N.setConn(r.M, id, 'r1', { opt: 250 }).M, id))[0].bad, true); assert.strictEqual(N.setConn(M, id, 'r3', { app: 5 }).ok, false, 'below the last item there is no connection');
    r = N.copyRange(r.M, id, 'r1'); let C = N.conns(N.get(r.M, id)); assert.deepStrictEqual([C[1].min, C[1].opt, C[1].max, C[1].app], [100, 150, 200, null]); assert.strictEqual(N.copyRange(r.M, id, 'r1').ok, false);
    let D = N.drift(N.get(M, id)); const tab = E.L.pipeSpec(3.5, 9.3, 'tubing').drift_in; assert.strictEqual(D.std_in, tab); assert.deepStrictEqual([D.min_in, D.fits], [2.75, false]);
    r = N.update(r.M, id, { drift: { special_in: 2.7, result: 'pass' } }); D = N.drift(N.get(r.M, id)); assert.deepStrictEqual([D.size_in, D.special, D.fits], [2.7, true, true]);
    assert.strictEqual(N.drift(N.clean({ rows: [{ kind: 'nipple', len_ft: 1 }] })).size_in, null);
    assert.deepStrictEqual(plain(N.test({ p_psi: 5000, end_psi: 4900 }, 2)), { drop_psi: 100, drop_pct: 2, verdict: 'pass' }); assert.strictEqual(N.test({ p_psi: 5000, end_psi: 4899 }, 2).verdict, 'fail'); assert.strictEqual(N.test({ p_psi: 500, end_psi: 5000 }, 1).verdict, 'rise'); assert.strictEqual(N.test({ p_psi: 5000, end_psi: 5050 }, 1).verdict, 'pass'); assert.strictEqual(N.test({ p_psi: 5000, end_psi: 5051 }, 1).verdict, 'rise'); assert.strictEqual(N.test({ p_psi: 5000, end_psi: 4899 }, null).verdict, null); assert.strictEqual(N.test({ p_psi: 5000, end_psi: null }, 2).verdict, null);
    assert.strictEqual(N.update(M, id, { lim_pct: 101 }).ok, false);
    ['r1', 'r2', 'r3'].forEach((k, i) => { r = N.setRow(r.M, id, k, { serial: 'S' + i, meas_ft: 5, dft: 'pass', od_in: 4.5, id_in: 2.992 }); }); r = N.setConn(r.M, id, 'r1', { app: 150 }); r = N.setConn(r.M, id, 'r2', { app: 150 }); r = N.update(r.M, id, { mk: { by: 'X', date: '2026-01-02' }, drift: { result: 'pass' } });
    let st = N.steps(N.get(r.M, id)); assert.deepStrictEqual(plain(st).map((s) => s.done), [true, true, true, false, false], JSON.stringify(st)); assert.strictEqual(N.stage(N.get(r.M, id)), 'drifted');
    r = N.addTest(r.M, id, { p_psi: 5000, hold_min: 10, end_psi: 4990 }); assert.strictEqual(N.stage(N.get(r.M, id)), 'tested'); r = N.addFunc(r.M, id, { name: 'F', result: 'fail' }); assert.strictEqual(N.stage(N.get(r.M, id)), 'drifted');
    const s = N.setRow(r.M, id, 'r2', { serial: 's0' }); assert.deepStrictEqual(plain(N.serials(s.M, id)), { r1: 'Also on item 2', r2: 'Also on item 1' });
    const dup = { dup: N.serials(s.M, id) }, sa = N.get(s.M, id); assert.deepStrictEqual(plain(N.steps(sa, dup)[0].open), ['2 items have a serial number that is used twice.']); assert.strictEqual(N.stage(sa, dup), ''); assert.ok(N.get(N.release(s.M, id, { by: 'a', role: 'b', date: '2026-01-02' }).M, id).rels[0].open.includes('Items: 2 items have a serial number that is used twice.'));
    const y = N.setTest(N.update(r.M, id, { lim_pct: 1 }).M, id, N.get(r.M, id).tests[0].id, { end_psi: 50000 }); assert.ok(N.steps(N.get(y.M, id))[3].open.includes('1 pressure test ends above the test pressure by more than the accepted limit.')); assert.ok(/Check: rise/.test(N.sheet(y.M, id, {}).html)); assert.ok(/Check: rise/.test(JSON.stringify(N.book(y.M, id, {}))));
    assert.ok(N.steps(N.get(N.setRow(M, id, 'r1', { od_in: 2.9 }).M, id))[0].open.includes('1 item has an inside diameter that is not smaller than the outside diameter.')); assert.strictEqual(N.setRow(M, id, 'r1', { meas_ft: 60001 }).ok, false); assert.strictEqual(N.setRow(M, id, 'r1', { len_ft: 60001 }).ok, false);
  }),
  T('SR5 release, lock, fingerprint, revise', (assert) => {
    const E = env(), N = E.N, { M, id } = rec(E), W = { by: 'K. Brown', role: 'Supervisor', date: '2026-12-22' };
    assert.strictEqual(N.release(M, id, { by: 'x', role: '', date: W.date }).ok, false); assert.strictEqual(N.release(M, id, { by: 'x', role: 'y' }).ok, false);
    let r = N.release(M, id, W); assert.ok(r.ok); let a = N.get(r.M, id); assert.deepStrictEqual([a.state, a.rev, a.rels.length], ['released', 'A', 1]); assert.ok(/^[0-9a-f]{16}$/.test(a.rels[0].fp)); assert.ok(a.rels[0].open.length > 3);
    assert.strictEqual(N.verify(a, 0), true); assert.strictEqual(N.qrText(a), 'ASSEMBLY A-001 REV A FP ' + a.rels[0].fp.toUpperCase());
    [N.update(r.M, id, { name: 'x' }), N.setRow(r.M, id, 'r1', { serial: 'x' }), N.rowOp(r.M, id, 'deleteRows', [['r1']]), N.addTest(r.M, id, {}), N.release(r.M, id, W), N.setSign(r.M, id, 'Made up by', { name: 'x' })].forEach((x) => assert.strictEqual(x.error.code, 'LOCKED'));
    assert.strictEqual(N.say(r.M, id, 'nipple', {}).ok, false); assert.strictEqual(N.revise(M, id).ok, false);
    const kept = E.S.normalize(JSON.parse(JSON.stringify(r.M))).M; assert.strictEqual(N.verify(N.get(kept, id), 0), true, 'through the store'); assert.deepStrictEqual([N.altered(r.M, id), N.altered(kept, id), N.altered(M, id)], ['', '', ''], 'no false alarm');
    const live = plain(r.M); live.asm[0].rows[0].serial = 'TAMPERED'; assert.strictEqual(N.get(live, id).rows[0].serial, undefined, 'a released record is read from its release'); assert.strictEqual(N.list(live)[0].rows[0].serial, undefined); assert.ok(/outside this page/.test(N.altered(live, id)));
    const rv = N.revise(live, id); assert.strictEqual(N.get(rv.M, id).state, 'draft'); assert.ok(!JSON.stringify(plain(rv.M)).includes('TAMPERED'), 'the next revision starts from the release'); assert.strictEqual(N.verify(N.get(rv.M, id), 0), true);
    const ed = plain(r.M); ed.asm[0].rels[0].snap.rows[0].serial = 'FORGED'; assert.ok(/does not match its fingerprint/.test(N.altered(ed, id))); assert.ok(/does not match the fingerprint/.test(N.sheet(ed, id, {}).html)); assert.ok(!/does not match the fingerprint/.test(N.sheet(r.M, id, {}).html)); assert.strictEqual(N.verify(N.get(ed, id), 0), false); const e2 = plain(r.M); e2.asm[0].rels[0].by = 'Y'; assert.strictEqual(N.verify(N.get(e2, id), 0), false);
    r = N.revise(r.M, id); r = N.setRow(r.M, id, 'r1', { len_ft: 12 }); a = N.get(r.M, id); assert.strictEqual(N.nextRev(a), 'B'); assert.strictEqual(N.released(a, 0).rows[0].len_ft, 10, 'the release keeps its own content'); assert.strictEqual(N.verify(a, 0), true); assert.strictEqual(N.qrText(a), 'ASSEMBLY A-001 DRAFT');
    r = N.release(r.M, id, W); a = N.get(r.M, id); assert.strictEqual(a.rev, 'B'); assert.notStrictEqual(a.rels[0].fp, a.rels[1].fp);
    assert.deepStrictEqual(['', 'A', 'Y', 'Z', 'AZ'].map((v) => N.nextRev({ rev: v })), ['A', 'B', 'Z', 'AA', 'BA']);
    delete E.win.WTS_report; assert.strictEqual(N.release(M, id, W).ok, false, 'no release without a fingerprint'); assert.strictEqual(N.verify(a, 0), null);
  }),
  T('SR6 into a string and back', (assert) => {
    const E = env(), N = E.N, S = E.S; let M = E.L.SAMPLES.a1.build(), sid = M.strings.filter((s) => s.role === 'tubing')[0].id, r = N.create(M, { name: 'X', pipe: P35, rows: [{ kind: 'pup', len_ft: 10 }, { kind: 'sleeve', len_ft: 4 }, { kind: 'pup', len_ft: 6 }] }), id = r.id;
    N.get(r.M, id).rows.forEach((x, i) => { r = N.setRow(r.M, id, x.id, { serial: 'S' + i, meas_ft: 5 }); }); M = freeze(plain(r.M)); const bot0 = S.depths(M).byString[sid].bot;
    r = N.insert(M, id, sid, 5000, { mode: 'fit' }); assert.ok(r.ok, JSON.stringify(r.error)); let w = N.where(r.M, id); assert.strictEqual(w.length, 1); assert.ok(Math.abs(w[0].top_ft - 5000) < 1e-6 && Math.abs(w[0].bot_ft - 5020) < 1e-6 && w[0].whole);
    assert.ok(Math.abs(S.depths(r.M).byString[sid].bot - bot0) < 1e-6, 'Keep depths'); assert.deepStrictEqual(plain(N.differs(r.M, id, sid)), []); assert.ok(!S.checks(r.M).some((c) => c.code === 'SERIAL_DUP')); assert.ok(!JSON.stringify(S.find(r.M, sid).obj).includes('meas_ft'));
    assert.strictEqual(N.insert(r.M, id, sid, 6000, {}).ok, false, 'one record is in one place'); assert.strictEqual(S.normalize(plain(r.M)).fixes.length, 0);
    const e = N.insert(M, id, sid, null, {}); assert.ok(e.ok && Math.abs(N.where(e.M, id)[0].top_ft - bot0) < 1e-6); assert.strictEqual(N.insert(M, id, 'zz', 1, {}).ok, false);
    const sl = S.find(r.M, w[0].ids[1]).obj, l = S.op.addLine(r.M, { kind: 'hyd', sid, toRow: sl.id }); let X = N.setRow(l.M, id, N.get(l.M, id).rows[0].id, { len_ft: 12.5 }).M;
    assert.deepStrictEqual(plain(N.differs(X, id, sid)), ['Item 1 (Pup joint): length.']); const lines0 = X.lines.length; r = N.resync(X, id, sid, { mode: 'fit' }); assert.ok(r.ok); w = N.where(r.M, id)[0];
    assert.ok(Math.abs(w.top_ft - 5000) < 1e-6 && Math.abs(w.bot_ft - 5022.5) < 1e-6); assert.ok(Math.abs(S.depths(r.M).byString[sid].bot - bot0) < 1e-6); assert.deepStrictEqual(plain(N.differs(r.M, id, sid)), []); assert.strictEqual(r.M.lines.length, lines0, 'the control line ends on the sleeve again'); assert.strictEqual(r.M.lines[lines0 - 1].toRow, w.ids[1]);
    X = N.addItem(r.M, id, { kind: 'nipple', len_ft: 2 }, 0).M; assert.ok(/4/.test(N.differs(X, id, sid)[0])); r = N.resync(X, id, sid, { mode: 'fit' }); assert.strictEqual(N.where(r.M, id)[0].ids.length, 4);
    // from rows of a string
    const M2 = E.L.SAMPLES.a1.build(), s2 = M2.strings.filter((s) => s.role === 'tubing')[0], k = s2.rows.findIndex((x) => x.kind === 'packer'), M3 = S.op.updateRow(M2, s2.id, s2.rows[k].id, { serial: 'PK' }).M, pick = [s2.rows[k].id, s2.rows[k + 1].id];
    r = N.fromRows(M3, s2.id, pick, {}); assert.ok(r.ok, JSON.stringify(r.error)); assert.strictEqual(N.get(r.M, r.id).rows[0].serial, 'PK'); assert.strictEqual(N.get(r.M, r.id).pipe.od_in, 3.5); assert.deepStrictEqual(plain(N.differs(r.M, r.id, s2.id)), []); assert.ok(!S.checks(r.M).some((c) => c.code === 'SERIAL_DUP'));
    assert.strictEqual(N.fromRows(r.M, s2.id, pick, {}).ok, false, 'already a group'); assert.strictEqual(N.fromRows(M3, s2.id, [s2.rows[0].id, s2.rows[k].id], {}).error.code, 'BAD_ORDER'); assert.strictEqual(N.fromRows(M3, s2.id, [], {}).ok, false);
    const t = N.saveTemplate(N.get(r.M, r.id), 'Tail'); assert.ok(t.ok); assert.ok(!JSON.stringify(t.item).includes('PK')); assert.strictEqual(N.saveTemplate(N.get(r.M, r.id), 'Tail').error.code, 'CONFLICT');
  }),
  T('SR8 re-sync names every row that moved, by its net move', (assert) => {
    const E = env(), N = E.N, S = E.S, run = (id, len) => Object.assign({ id, len_ft: len }, P35);
    const start = (rows, md) => { const M = plain(S.blank()); M.strings = [{ id: 's1', role: 'tubing', kind: 'production', name: 'Tubing', top_ft: 0, pipe: P35, rows }]; M.next = 50; let r = N.create(S.normalize(M).M, { pipe: P35, rows: [{ kind: 'packer', len_ft: 5 }] }); const id = r.id; r = N.insert(r.M, id, 's1', md, { mode: 'fit' }); assert.ok(r.ok); return { M: r.M, id }; };
    const go = (b, len, mode) => { const X = N.setRow(b.M, b.id, N.get(b.M, b.id).rows[0].id, { len_ft: len }).M, r = N.resync(X, b.id, 's1', { mode }), top = (Z) => { const o = {}, s = Z.strings[0]; S.depths(Z).byString.s1.rows.forEach((d, i) => { o[s.rows[i].id] = d.top; }); return o; }; assert.ok(r.ok); return { t: r.notes.map((n) => n.text), a: top(X), b: top(r.M) }; };
    const T1 = start([run('r1', 3000), { id: 'r2', kind: 'nipple', len_ft: 2 }, { id: 'r3', kind: 'sleeve', len_ft: 3 }, run('r4', 3000), { id: 'r5', kind: 'nipple', len_ft: 1 }], 3002);
    let q = go(T1, 12, 'fit'); assert.deepStrictEqual([q.a.r3, q.b.r3, q.a.r5, q.b.r5], [3007, 3014, 6005, 6005]); assert.ok(q.t.includes('1 row moved down by 7.00 ft: Sliding sleeve (row 4) now at 3,014.00 ft.'), q.t.join('|')); assert.ok(q.t.includes('Tubing (row 5) is now 2,988.00 ft long; it was 2,995.00 ft.')); assert.strictEqual(q.t.length, 3);
    q = go(T1, 2, 'fit'); assert.ok(q.t.includes('1 row moved up by 3.00 ft: Sliding sleeve (row 4) now at 3,004.00 ft.'));
    q = go(T1, 0.5, 'push'); assert.ok(q.t.some((x) => /^3 rows moved up by 4\.50 ft: Sliding sleeve \(row 4\) now at 3,002\.50 ft/.test(x)), q.t.join('|')); assert.ok(q.t.includes('The string bottom moved up by 4.50 ft to 6,001.50 ft.')); assert.ok(!q.t.some((x) => /down/.test(x)));
    q = go(T1, 20, 'push'); assert.ok(q.t.some((x) => /^3 rows moved down by 15\.00 ft/.test(x)));
    // inside a pipe run: the run is joined and parted again under a new id; the same length again tells of nothing
    const T2 = start([run('r1', 3000), { id: 'r5', kind: 'nipple', len_ft: 1 }], 1000); q = go(T2, 5.5, 'fit'); assert.strictEqual(q.t.length, 2, q.t.join('|')); assert.ok(/Tubing \(row 3\) is now 1,994\.50 ft long; it was 1,995\.00 ft/.test(q.t[1]));
    q = go(T2, 5, 'fit'); assert.strictEqual(q.t.length, 1); q = go(T2, 5, 'push'); assert.strictEqual(q.t.length, 1);
    const m = env({ metric: true }); let z = m.N.resync(N.setRow(T1.M, T1.id, N.get(T1.M, T1.id).rows[0].id, { len_ft: 12 }).M, T1.id, 's1', { mode: 'push' }); z = z.notes.concat(m.N.remove(z.M, T1.id).notes, [m.N.setRow(T1.M, T1.id, 'r1', { meas_ft: 1e6 }).error]).map((n) => n.text).join(' '); assert.ok(/2\.13 m/.test(z), z); assert.ok(!UA10.test(z), z);
    // forty rows below: each one is named and no note is cut
    const many = [run('r1', 100)].concat(Array.from({ length: 40 }, (_, i) => ({ id: 'r' + (i + 2), kind: 'nipple', name: 'Nipple ' + (i + 1), len_ft: 1 }))); q = go(start(many, 50), 8, 'push'); for (let i = 1; i <= 40; i++) assert.ok(q.t.some((x) => x.includes('Nipple ' + i + ' (row ')), 'row ' + i); assert.ok(q.t.every((x) => x.length < 299 && !x.includes('\u2026')));
  }),
  T('SR9 deleting a record gives the serial numbers back', (assert) => {
    const E = env(), N = E.N, S = E.S, M0 = E.L.SAMPLES.a1.build(), s = M0.strings.filter((x) => x.role === 'tubing')[0], k = s.rows.findIndex((x) => x.kind === 'packer'), M = S.op.updateRow(M0, s.id, s.rows[k].id, { serial: 'PK-9' }).M, pick = [s.rows[k].id, s.rows[k + 1].id];
    let r = N.fromRows(M, s.id, pick, {}); assert.strictEqual(S.find(r.M, pick[0]).obj.serial, undefined); let d = N.remove(freeze(plain(r.M)), r.id); assert.ok(d.ok); assert.deepStrictEqual([d.back, plain(d.lost), plain(d.at)], [1, [], [s.name]]);
    const row = S.find(d.M, pick[0]).obj; assert.deepStrictEqual([row.serial, row.grp], ['PK-9', undefined]); assert.ok(/1 serial number is back/.test(d.notes[0].text)); assert.ok(N.fromRows(d.M, s.id, pick, {}).ok, 'a new record can be made of them'); assert.ok(!S.checks(d.M).some((c) => c.code === 'SERIAL_DUP'));
    // two joints of the record are one run in the string: their numbers have no row of their own, and that is said
    r = N.create(M0, { pipe: P35, rows: [Object.assign({ len_ft: 30 }, P35), Object.assign({ len_ft: 30 }, P35), { kind: 'sleeve', len_ft: 3 }] }); const id = r.id; N.get(r.M, id).rows.forEach((x, i) => { r = N.setRow(r.M, id, x.id, { serial: 'J' + i }); });
    r = N.insert(r.M, id, s.id, 5000, { mode: 'fit' }); assert.ok(r.ok); d = N.remove(r.M, id); assert.deepStrictEqual(plain(d.lost), ['J0', 'J1']); assert.strictEqual(d.back, 1); assert.ok(d.notes.some((n) => /J0, J1/.test(n.text)));
    // a number typed on the row since then stays
    const w = N.where(r.M, id)[0], u = S.op.updateRow(r.M, s.id, w.ids[w.ids.length - 1], { serial: 'OWN' }).M; d = N.remove(u, id); assert.deepStrictEqual(plain(d.lost), ['J0', 'J1', 'J2']); assert.strictEqual(d.back, 0); assert.strictEqual(S.find(d.M, w.ids[w.ids.length - 1]).obj.serial, 'OWN');
    const o = S.op.updateRow(r.M, s.id, S.find(r.M, s.id).obj.rows.filter((x) => !w.ids.includes(x.id) && x.kind === 'packer')[0].id, { serial: 'J0' }).M; d = N.remove(o, id); assert.deepStrictEqual([d.back, plain(d.lost)], [1, ['J0', 'J1']], 'the same number on a row beside the assembly is not one given back');
    d = N.remove(N.create(M0, { rows: [{ kind: 'pup', len_ft: 3, serial: 'Z' }] }).M, N.create(M0, {}).id); assert.ok(d.ok); assert.strictEqual(d.notes.length, 0, 'a record that is in no string');
  }),
  T('SR7 sheet, workbook, drawing', (assert) => {
    [false, true].forEach((metric) => {
      const E = env({ metric }), N = E.N; let { M, id } = rec(E), r = N.update(M, id, { name: BAD, note: BAD, mk: { by: BAD }, lim_pct: 1 });
      r = N.setRow(r.M, id, 'r1', { serial: BAD, tag: BAD, meas_ft: 9.5, material: BAD, name: BAD, od_in: 3.5 }); r = N.setConn(r.M, id, 'r1', { min: 1000, max: 2000, app: 1500 }); r = N.addTest(r.M, id, { name: BAD, p_psi: 5000, hold_min: 10, end_psi: 4990 }); r = N.release(r.M, id, { by: BAD, role: 'r', date: '2026-01-02' });
      const s = N.sheet(r.M, id, { well: BAD }), text = s.html.replace(/<style>[\s\S]*?<\/style>/, '').replace(/<[^>]*>/g, ' ');
      assert.ok(!/<img src=x/.test(s.html)); assert.ok(!/undefined|NaN|null|Infinity/.test(text), text.match(/.{30}(undefined|NaN|null|Infinity)/)); assert.strictEqual((s.html.match(/<circle /g) || []).length, 3); assert.ok(s.html.includes('REV A FP'));
      if (metric) { assert.ok(!UA10.test(text), (text.match(UA10) || [])[0]); assert.ok(text.includes('34,474') || text.includes('34474'), 'test pressure in kPa'); assert.ok(/N·m/.test(text)); } else assert.ok(text.includes('5,000') && text.includes('1,500'));
      const b = N.book(r.M, id, {}), flat = JSON.stringify(b); assert.deepStrictEqual(plain(b.sheets.map((x) => x.name)), ['Record', 'Items']); assert.ok(!/NaN|undefined/.test(flat)); const c = b.sheets[1].rows[1][5].v; assert.ok(Math.abs(c - (metric ? 10 * FT : 10)) < 1e-9); if (metric) assert.ok(!UA10.test(flat));
      assert.ok(!/<\/script/i.test(s.html)); assert.strictEqual(N.sheet(r.M, 'a77', {}), null);
      const d = N.drawing(N.get(r.M, id), { height: 240 }); assert.ok(d.height > 60 && d.height < 400 && d.width < 200); assert.strictEqual(N.drawing(N.clean({}), {}), null);
      const big = N.create(E.S.blank(), { rows: Array.from({ length: 40 }, () => ({ kind: 'nipple', len_ft: 1 })) }), y = []; N.drawing(N.get(big.M, big.id), { height: 520 }).svg.replace(/cy="([\d.]+)" r="9"/g, (a, v) => { y.push(+v); return a; }); assert.strictEqual(y.length, 40); y.slice(1).forEach((v, i) => assert.ok(v - y[i] >= 19.9, 'balloons stay apart ' + y[i] + ' ' + v));
    });
  })
];
