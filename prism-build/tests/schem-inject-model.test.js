// Release 6.1, Wave 0 (docs/V61-PLAN.md sections 3.1 to 3.3 and 5): the injection string inside the tubing and the size of a strapped line, data layer only.
// Every expected number is worked out here by hand, never read back from the engine. The frozen 6.0 files (tests/_v61-frozen) are the measure for "as before".
//
//   IJ1  a well without the new keys: normal form, hand-off and checks are those of 6.0, byte for byte, on every example and fixture model
//   IJ2  normalize: `inject` and the three line keys stay; bad values are cleaned and said; a second pass repairs nothing; what 6.0 does with such a record
//   IJ3  addInner, addString, updateString: made, changed, taken off; every refusal; the mark is never lost without a word
//   IJ4  the lines: added, changed, a key taken off, refusals
//   IJ5  injection(): from the wellhead, 330 to 7,000 ft, an empty well, a missing size, the valves on the way
//   IJ6  injection(): no survey, a survey of [md, inc, azi], a survey of the caller, a wellhead below the reference
//   IJ7  injection(): strapped lines, on the tubing, on a hung string, on a lower completion, on a casing string
//   IJ8  the hand-off never sends an injection string, never offers it and refuses it as the way of the flow
'use strict';

const fs = require('fs'), path = require('path');
const B = require('./_schem-inner-base.js'), I = require('./_schem-inner.js');
const { plain, canon, freeze } = require('./_schem-env.js');
const WP = 'V61-W0', T = I.TBG, V = 's100';
const FROZEN = {}; ['49-calc-schem-model.js', '49-calc-schem-checks.js'].forEach((f) => { FROZEN[f] = () => fs.readFileSync(path.join(__dirname, '_v61-frozen', f), 'utf8'); });
const near = (assert, a, b, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= 1e-6, m + ': ' + a + ' vs ' + b);
const must = (assert, r, m) => { assert.ok(r.ok, (m || '') + ' ' + JSON.stringify(r.error)); return r; };
const no = (assert, r, code, re, m) => { assert.ok(!r.ok && r.error.code === code && (!re || re.test(r.error.text)), m + ': ' + JSON.stringify(r.error || 'accepted')); };
const str = (M, id) => plain(M).strings.filter((s) => s.id === id)[0];
const CAP = { kind: 'ct', od_in: 0.25, id_in: 0.152 };
const a1 = (E) => plain(E.L.SAMPLES.a1.build());
const spec = (o) => Object.assign({ in: T, kind: 'work', inject: { set_psi: 1500 }, pipe: CAP, top_ft: 0, bot_ft: 7000, name: 'DHCI' }, o);

module.exports = [
  { name: 'IJ1 a well without the new keys: normal form, hand-off, checks and statistics are those of the frozen 6.0 engine', wp: WP, opts: false, run(app, assert) {
    const N = B.load(), O = B.load({ edit: FROZEN }), ms = B.models(N), im = I.models(N);
    Object.keys(N.L.SAMPLES).forEach((k) => { ms['now ' + k] = plain(N.L.SAMPLES[k].build()); }); Object.keys(im).forEach((k) => { ms['inner ' + k] = im[k]; });
    assert.ok(Object.keys(ms).length >= 80); assert.strictEqual(O.S.INJECT, undefined, 'the frozen copy is 6.0'); assert.strictEqual(N.S.INJECT, 1);
    Object.keys(ms).forEach((k) => {
      const M = ms[k], c = (E) => [E.S.normalize(M), E.S.wp.exportTo(M), E.S.wp.exportTo(M, { flow: 'host' }), E.S.wp.exportTo(M, { wp: { well: { path: 'annulus' } } }), E.S.checks(M, E.S.ctxOf(M)), E.S.stats(M, { fluid_ppg: 8.6 })];
      assert.strictEqual(JSON.stringify(c(N)), JSON.stringify(c(O)), k); assert.deepStrictEqual(plain(N.S.injection(M)).filter((x) => x.how === 'inside'), [], k + ': no injection string');
    });
  } },
  { name: 'IJ2 normalize keeps the mark and the line keys, cleans bad values with a text, and is stable; 6.0 drops them', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), S = E.S, O = B.load({ edit: FROZEN }).S, base = I.models(E).IN5;                 // coiled tubing job from the wellhead
    const set = (inject, f) => { const M = plain(base), s = M.strings.filter((x) => x.id === V)[0]; s.inject = inject; if (f) f(s, M); return plain(S.normalize(M)); };
    [[{ set_psi: 1500 }, { set_psi: 1500 }], [{ set_psi: null }, { set_psi: null }]].forEach(([x, y]) => { const n = set(x); assert.deepStrictEqual(n.fixes, []); assert.deepStrictEqual(str(n.M, V).inject, y); });
    [[{}, null], [{ set_psi: '' }, null]].forEach(([x]) => { const n = set(x); assert.deepStrictEqual(n.fixes, []); assert.deepStrictEqual(str(n.M, V).inject, { set_psi: null }); });
    [-5, 0, 'x', '1500'].forEach((v) => { const n = set({ set_psi: v }); assert.deepStrictEqual(str(n.M, V).inject, { set_psi: null }); assert.ok(n.fixes.length === 1 && /valve setting/.test(n.fixes[0].text), String(v)); });
    [[true, null, /not readable/], [{ set_psi: 9 }, (s) => { s.kind = 'tubing'; }, /job string/], [{ set_psi: 9 }, (s) => { delete s.in; }, /job string/], [{ set_psi: 9 }, (s) => { s.in = 's999'; }, /job string/]].forEach(([x, f, re]) => {
      const n = set(x, f); assert.ok(!('inject' in str(n.M, V))); assert.ok(n.fixes.some((q) => q.code === 'BAD_KIND' && re.test(q.text)), JSON.stringify(n.fixes)); assert.deepStrictEqual(plain(S.normalize(n.M)).fixes, []);
    });
    const c = plain(base); c.strings[0].inject = { set_psi: 9 }; const nc = plain(S.normalize(c)); assert.ok(!('inject' in nc.M.strings[0]) && nc.fixes.length === 1, 'a casing string'); assert.ok(!('inject' in str(set(null).M, V)), 'null is no mark');
    // the line keys
    const line = (x) => { const M = a1(E); M.lines = [Object.assign({ id: 'l' + M.next, kind: 'chem', name: 'CI', sid: T, toRow: 'r17', side: 'L', clamp: 'cross', ch: 1 }, x)]; M.next++; return M; };
    let n = plain(S.normalize(line({ od_in: 0.375, id_in: 0.277, set_psi: 1500 }))); assert.deepStrictEqual(n.fixes, []); assert.deepStrictEqual([n.M.lines[0].od_in, n.M.lines[0].id_in, n.M.lines[0].set_psi], [0.375, 0.277, 1500]);
    n = plain(S.normalize(line({}))); assert.deepStrictEqual(Object.keys(n.M.lines[0]), ['id', 'kind', 'name', 'sid', 'toRow', 'side', 'clamp', 'ch'], 'written only when given');
    n = plain(S.normalize(line({ od_in: -1, id_in: 'x', set_psi: 0 }))); assert.strictEqual(n.fixes.length, 3); assert.ok(!('od_in' in n.M.lines[0]) && !('id_in' in n.M.lines[0]) && !('set_psi' in n.M.lines[0]));
    n = plain(S.normalize(line({ od_in: 0.25, id_in: 0.25 }))); assert.ok(n.fixes.length === 1 && !('id_in' in n.M.lines[0]) && n.M.lines[0].od_in === 0.25, JSON.stringify(n)); assert.deepStrictEqual(plain(S.normalize(n.M)).fixes, []);
    // the older app: the marks go, the string stays a job string inside its host and is no way for the flow
    const M61 = must(assert, S.op.updateLine(must(assert, S.op.addInner(line({}), spec())).M, line({}).lines[0].id, { od_in: 0.25, id_in: 0.152, set_psi: 900 })).M, o = plain(O.normalize(M61)).M, os = o.strings.filter((s) => s.name === 'DHCI')[0];
    assert.ok(os.kind === 'work' && os.in === T && !('inject' in os) && !('od_in' in o.lines[0]) && !('set_psi' in o.lines[0]));
    assert.strictEqual(canon(S.normalize(M61).M), canon(M61), 'an operation gives a normal model');
  } },
  { name: 'IJ3 addInner, addString and updateString take the mark; the refusals; a change never loses it without a word', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), S = E.S, O = S.op, M = freeze(a1(E));
    let r = must(assert, O.addInner(M, spec())), id = r.sel[0], s = str(r.M, id);
    assert.deepStrictEqual([s.kind, s.in, s.name, s.inject, s.top_ft, s.rows.length, s.rows[0].len_ft, s.rows[0].od_in, s.rows[0].id_in], ['work', T, 'DHCI', { set_psi: 1500 }, 0, 1, 7000, 0.25, 0.152]); assert.deepStrictEqual(plain(r.notes), []);
    assert.strictEqual(str(must(assert, O.addInner(M, spec({ name: '', inject: { set_psi: null } }))).M, id).name, 'Injection string'); assert.deepStrictEqual(str(O.addInner(M, spec({ inject: {} })).M, id).inject, { set_psi: null });
    s = str(must(assert, O.addInner(M, spec({ top_ft: 330, hang: 'sealed' }))).M, id); assert.deepStrictEqual([s.rows[0].kind, s.inject.set_psi], ['hangpack', 1500]);
    [[{ kind: 'tubing' }, 'BAD_KIND'], [{ kind: undefined }, 'BAD_KIND'], [{ inject: true }, 'BAD_KIND'], [{ inject: { set_psi: 0 } }, 'BAD_LEN'], [{ inject: { set_psi: 'x' } }, 'BAD_LEN'], [{ in: 's999' }, 'NO_STRING'], [{ in: 's1' }, 'BAD_KIND']].forEach(([p, code]) => no(assert, O.addInner(M, spec(p)), code, null, JSON.stringify(p)));
    must(assert, O.addString(M, { role: 'tubing', kind: 'work', in: T, inject: { set_psi: 5 }, pipe: CAP, bot_ft: 100 }));
    [{ role: 'tubing', kind: 'work' }, { role: 'casing', kind: 'liner' }, { role: 'tubing', kind: 'tubing', in: T }].forEach((p) => no(assert, O.addString(M, Object.assign({ inject: { set_psi: 5 }, pipe: CAP, bot_ft: 100 }, p)), 'BAD_KIND', null, JSON.stringify(p)));
    const J = freeze(plain(r.M)), up = (p) => O.updateString(J, id, p);
    assert.deepStrictEqual(str(must(assert, up({ inject: { set_psi: 2000 } })).M, id).inject, { set_psi: 2000 }); assert.deepStrictEqual(str(up({ name: 'X', bot_ft: 6000, pipe: { id_in: 0.18 } }).M, id).inject, { set_psi: 1500 });
    assert.ok(!('inject' in str(must(assert, up({ inject: null })).M, id))); assert.strictEqual(str(must(assert, up({ inject: null, kind: 'tubing' })).M, id).kind, 'tubing'); assert.ok(!('in' in str(must(assert, up({ inject: null, in: null })).M, id)));
    [[{ kind: 'tubing' }, 'BAD_KIND'], [{ in: null }, 'BAD_KIND'], [{ inject: 5 }, 'BAD_KIND'], [{ inject: { set_psi: -1 } }, 'BAD_LEN']].forEach(([p, code]) => no(assert, up(p), code, null, JSON.stringify(p)));
    no(assert, O.updateString(J, T, { inject: { set_psi: 5 } }), 'BAD_KIND', null, 'the tubing itself'); no(assert, O.updateString(J, 's1', { inject: { set_psi: 5 } }), 'BAD_KIND', null, 'a casing string');
    must(assert, O.updateString(I.models(E).IN5, V, { inject: { set_psi: 5 } }), 'a job string that is there'); no(assert, O.updateString(I.models(E).IN1, V, { inject: { set_psi: 5 } }), 'BAD_KIND', null, 'a velocity string'); must(assert, O.updateString(I.models(E).IN1, V, { inject: { set_psi: 5 }, kind: 'work' }));
    no(assert, O.applyTemplate(J, id, 'velocity', { bottom_ft: 7000 }), 'BAD_KIND', /injection string/, 'a template of another kind');
    r = must(assert, O.removeString(J, T)); assert.ok(!('inject' in str(r.M, id)) && r.notes.some((n) => n.code === 'HOST_GONE' && /no injection string any more/.test(n.text)), JSON.stringify(plain(r.notes)));
    r = must(assert, O.removeString(I.models(E).IN5, T)); assert.ok(/: it now stands on its own\. Remove it too/.test(r.notes.filter((n) => n.code === 'HOST_GONE')[0].text), 'the text of 6.0 for every other string');
    no(assert, O.addInner(J, spec({ name: 'two' })), 'OVERLAP', null, 'a second string at its depths');
    r = must(assert, S.rev.issue(J, { rev: 'A' })); assert.ok(S.rev.diff(O.updateString(r.M, id, { inject: { set_psi: 9 } }).M).changed.indexOf(id) !== -1, 'a new setting is a change of the string');
    assert.deepStrictEqual(str(must(assert, S.rev.restore(O.updateString(r.M, id, { inject: null }).M, 'A')).M, id).inject, { set_psi: 1500 }, 'a revision brings it back');
  } },
  { name: 'IJ4 the size and the valve setting of a line: added, changed, taken off, refused', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), O = E.S.op, M = freeze(a1(E)), x = { kind: 'chem', name: 'CI', sid: T, toRow: 'r17' }; let r = must(assert, O.addLine(M, Object.assign({ od_in: 0.375, id_in: 0.277, set_psi: 1500 }, x))); const id = r.sel[0], get = (q) => plain(q.M).lines.filter((l) => l.id === id)[0];
    assert.deepStrictEqual([get(r).od_in, get(r).id_in, get(r).set_psi], [0.375, 0.277, 1500]); const L = freeze(plain(r.M));
    assert.deepStrictEqual(Object.keys(get(must(assert, O.addLine(M, x)))), ['id', 'kind', 'name', 'sid', 'toRow', 'side', 'clamp', 'ch']);
    assert.strictEqual(get(must(assert, O.updateLine(L, id, { name: 'Y' }))).id_in, 0.277); r = get(must(assert, O.updateLine(L, id, { set_psi: null, id_in: '' }))); assert.ok(!('set_psi' in r) && !('id_in' in r) && r.od_in === 0.375);
    [{ od_in: 0 }, { id_in: 'x' }, { set_psi: -1 }, { od_in: 0.25 }, { id_in: 0.375 }].forEach((p) => no(assert, O.updateLine(L, id, p), 'BAD_LEN', null, JSON.stringify(p)));
  } },
  { name: 'IJ5 injection(): the string from the wellhead and the one from 330 ft; sizes; the safety valve on the way', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), S = E.S, M = freeze(a1(E)), one = (p) => { const r = must(assert, S.op.addInner(M, spec(p))), a = plain(S.injection(r.M)).filter((x) => x.how === 'inside'); assert.strictEqual(a.length, 1); return a[0]; };
    assert.deepStrictEqual(plain(S.injection(S.blank())), []); assert.deepStrictEqual(plain(S.injection(null)), []); assert.deepStrictEqual(plain(S.injection(I.models(E).IN5)), plain(S.injection(M)), 'a job string without the mark is not one');
    const x = one({}), valve = str(M, T).rows.filter((r) => r.id === 'r15')[0].name, datum = M.ref.datum;       // the valve stands from 310 to 316 ft; 7,000 ft is in a pipe run of the tubing
    assert.deepStrictEqual(x, { id: x.id, how: 'inside', name: 'DHCI', od_in: 0.25, id_in: 0.152, top_ft: 0, md_ft: 7000, head_ft: 0, tvd_ft: null, column_ft: null, tvdBasis: 'none', run_ft: 7000, runWhy: null, set_psi: 1500, through: [valve], end: 'Tubing', datum });
    const h = one({ top_ft: 330, inject: { set_psi: null } }); assert.deepStrictEqual([h.top_ft, h.md_ft, h.head_ft, h.run_ft, h.runWhy, h.set_psi, h.through], [330, 7000, 0, null, 'hung', null, []]);
    assert.strictEqual(one({ bot_ft: 7571 }).end, str(M, T).rows.filter((r) => r.kind === 'nipple')[0].name, 'in the nipple from 7,570 to 7,572 ft'); assert.ok(one({ bot_ft: 7650 }).end, 'below the tubing: the casing there is named');
    const b = one({ pipe: { kind: 'ct', od_in: 0.25 } }); assert.deepStrictEqual([b.od_in, b.id_in], [0.25, null], 'a missing size stays unknown'); const m0 = JSON.stringify(M); S.injection(M); assert.strictEqual(JSON.stringify(M), m0);
  } },
  { name: 'IJ6 injection(): TVD only from a survey; the column starts at the wellhead, not at the reference', wp: WP, opts: false, run(app, assert) {
    const E = B.load({ files: B.FILES.concat('48-calc-wellbore.js') }), S = E.S, M = must(assert, S.op.addInner(a1(E), spec())).M, first = (X, c) => plain(S.injection(X, c))[0];
    // the well of the plan: straight lines between MD / TVD pairs, 2,000 / 2,000 and 8,500 / 6,000: at 7,000 ft 2,000 + 5,000 x 4,000 / 6,500 = 5,076.923 ft
    let x = first(M, S.ctxFromSurvey([[2000, 2000], [8500, 6000]])); near(assert, x.tvd_ft, 2000 + 5000 * 4000 / 6500, 'tvd'); near(assert, x.column_ft, x.tvd_ft, 'the wellhead at 0'); assert.strictEqual(x.tvdBasis, 'survey'); assert.strictEqual(x.run_ft, 7000);
    // a hold of 60 degrees from the surface, stored in the well: TVD = half of MD
    const D = must(assert, S.op.setSurvey(M, [[0, 60, 10], [9000, 60, 10]])).M; x = first(D); near(assert, x.tvd_ft, 3500, 'the survey of the well'); near(assert, x.column_ft, 3500, 'column'); assert.strictEqual(x.tvdBasis, 'survey');
    // the wellhead 30 ft below the reference: a column of 7,000 - 30 ft in a vertical hole that has a survey
    const W = plain(M); W.strings.forEach((s) => { if (s.id === T) { s.top_ft = 30; s.rows[0].len_ft -= 30; } if (s.name === 'DHCI') { s.top_ft = 30; s.rows[0].len_ft -= 30; } });
    x = first(W, { tvdAt: (md) => md }); assert.deepStrictEqual([x.head_ft, x.md_ft, x.tvd_ft, x.column_ft, x.run_ft, x.runWhy], [30, 7000, 7000, 6970, 6970, null]);
    x = first(W, { tvdAt: () => NaN }); assert.deepStrictEqual([x.tvd_ft, x.column_ft, x.tvdBasis], [null, null, 'none']); x = first(W, {}); assert.strictEqual(x.tvdBasis, 'none');
  } },
  { name: 'IJ7 injection(): a strapped line ends at the top of its row; on a hung string and on a lower completion the way above it is not drawn', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), S = E.S, O = S.op, line = (M, sid, row, p) => { const r = must(assert, O.addLine(Object.assign(plain(M), { lines: [] }), Object.assign({ kind: 'chem', sid, toRow: row }, p))); return plain(S.injection(r.M)); };
    const A = a1(E); let a = line(A, T, 'r17', { name: 'CI', od_in: 0.375, id_in: 0.277, set_psi: 900 });               // r17 = the sleeve from 7,440 ft
    assert.deepStrictEqual(a, [{ id: a[0].id, how: 'strapped', name: 'CI', od_in: 0.375, id_in: 0.277, top_ft: 0, md_ft: 7440, head_ft: 0, tvd_ft: null, column_ft: null, tvdBasis: 'none', run_ft: 7440, runWhy: null, set_psi: 900, through: [], end: str(A, T).rows.filter((r) => r.id === 'r17')[0].name, datum: A.ref.datum }]);
    a = line(A, T, 'r17')[0]; assert.deepStrictEqual([a.name, a.od_in, a.id_in, a.set_psi], ['Chemical injection line', null, null, null]); assert.deepStrictEqual(line(A, T, 'r17', { kind: 'hyd' }), [], 'only chemical lines');
    a = line(I.models(E).IN1, V, 'r103')[0]; assert.deepStrictEqual([a.top_ft, a.md_ft, a.head_ft, a.run_ft, a.runWhy], [330, 330 + 6 + 6629, 0, null, 'hung'], 'on the velocity string from 330 ft');
    // a lower completion that stands on its own from 7,650 ft: its own top is not the wellhead
    const L = must(assert, O.addString(A, { role: 'tubing', name: 'Lower', top_ft: 7650, pipe: { kind: 'tubing', od_in: 2.875, id_in: 2.441 }, bot_ft: 9000 })), lo = str(L.M, L.sel[0]); const N = must(assert, O.placeAt(L.M, lo.id, { kind: 'nipple', len_ft: 2 }, 8800)); a = line(N.M, lo.id, N.sel[0])[0];
    assert.deepStrictEqual([a.top_ft, a.md_ft, a.head_ft, a.run_ft, a.runWhy], [7650, 8800, 0, null, 'hung']);
    const lin = A.strings.filter((s) => s.kind === 'liner')[0]; a = line(A, lin.id, lin.rows[lin.rows.length - 1].id)[0]; assert.strictEqual(a.runWhy, 'hung', 'on a liner'); const cas = A.strings.filter((s) => s.kind === 'production' || s.kind === 'intermediate')[0]; a = line(A, cas.id, cas.rows[cas.rows.length - 1].id)[0]; assert.deepStrictEqual([a.runWhy, a.run_ft], [null, a.md_ft - a.head_ft]);
  } },
  { name: 'IJ8 the hand-off leaves an injection string out, never offers it, and refuses it as the way of the flow', wp: WP, opts: false, run(app, assert) {
    const E = B.load(), S = E.S, A = a1(E), was = JSON.stringify(plain(S.wp.exportTo(A)).patch);
    [0, 330].forEach((top) => ['none', top ? 'sealed' : 'wellhead'].forEach((hang) => {
      const r = must(assert, S.op.addInner(A, spec({ top_ft: top, hang: hang }))), M = r.M, id = r.sel[0];
      [undefined, { flow: 'host' }, { wp: { well: { path: 'annulus' } } }].forEach((o) => { const x = plain(S.wp.exportTo(M, o)); assert.ok(x.ok, JSON.stringify(x)); assert.strictEqual(JSON.stringify(x.patch), was); assert.ok(x.said.some((t) => /DHCI/.test(t) && /left out/.test(t)), JSON.stringify(x.said)); });
      const n = plain(S.wp.exportTo(M, { flow: id })); assert.ok(!n.ok && n.error.code === 'NO_STRING' && /injection string/.test(n.error.text) && !n.error.choices, JSON.stringify(n));
      const f = plain(S.flowRuns(M)); assert.deepStrictEqual(f, plain(S.flowRuns(A))); assert.ok(!plain(S.flowRuns(M, { flow: id })).ok);
    }));
    // beside a velocity string above it: the question names the velocity string and the tubing only
    const two = must(assert, S.op.addInner(must(assert, S.op.addInner(A, { in: T, kind: 'tubing', pipe: { kind: 'tubing', od_in: 1.9, id_in: 1.61 }, top_ft: 330, bot_ft: 5000, hang: 'open', equip: false })).M, spec({ top_ft: 5000 }))), q = plain(S.wp.exportTo(two.M));
    assert.strictEqual(q.error.code, 'ASK_FLOW'); assert.strictEqual(q.error.choices.length, 2); assert.ok(!q.error.choices.some((c) => c.flow === two.sel[0]));
  } },
];
