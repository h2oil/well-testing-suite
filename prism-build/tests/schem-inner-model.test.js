// A string inside the tubing: the model (docs/WELL-SCHEMATIC-PLAN.md sections 19.3, 19.4 and 19.6; base models tests/_schem-inner.js; contract
// tests/_schem-shapes.js key INNER). Expected depths and lengths are worked out here, never read back from the engine.
//
//   INM1  `in` is a normal field: every operation, clone, a stored record, restore keep it; rev.diff lists a string whose host changed as "changed"
//   INM2  normalize: `in` never written when absent; a host that gets a new id is followed; missing host, self, casing, chain and loop dropped, each said;
//         strings with `in` last; a second normalize repairs nothing
//   INM3  every refusal of 19.3 with its code and text; the model is not changed; a string that breaks a rule already can still be renamed
//   INM4  op.addInner: the four hang-offs with the template and with bare pipe, the pipe kinds, names, an empty string for the described form
//   INM5  op.removeString of the host: keep (HOST_GONE, INNER_HANG afterwards) and remove
//   INM6  codes count on from the host; no code twice in the pair; A-1 and E-5 keep theirs
//   INM7  the velocity template is refused on a string that hangs in nothing, and hidden while its flag is off
//   INM8  S.nest: `in` wins whatever the sizes say; the size rule by hand (pipe rows only, 0.02 in, long and short strings, the widest host, one level)
'use strict';

const B = require('./_schem-inner-base.js');
const I = require('./_schem-inner.js');
const FX = require('./_schem-shapes.js');
const { plain, canon, freeze } = require('./_schem-env.js');

const X = FX.INNER, WP = 'WSB-INNER';
const near = (assert, a, b, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= 1e-9, m + ': ' + a + ' vs ' + b);
const inner = (M) => plain(M).strings.filter((s) => s.in);
const kinds = (s) => s.rows.map((r) => r.kind).join(' ');
const bot = (s) => s.rows.reduce((d, r) => d + r.len_ft, s.top_ft);
const must = (assert, r, m) => { assert.ok(r.ok, m + ': ' + JSON.stringify(r.error)); return r; };

module.exports = [
  {
    name: 'INM1 the field `in` stays through every operation, a clone, the store and a restore; a changed host is a changed string in rev.diff',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load({ store: true }), S = E.S, MS = I.models(E);
      Object.keys(MS).forEach((k) => {
        const n = plain(S.normalize(MS[k]));
        assert.deepStrictEqual(n.fixes, [], k + ' is a normal model'); assert.strictEqual(canon(n.M), canon(MS[k]), k + ' comes back as it is');
      });
      const M = freeze(MS.IN1), T = I.TBG, V = 's100', O = S.op;
      const ops = {
        placeAt: O.placeAt(M, V, { kind: 'nipple', len_ft: 2 }, 5000), 'placeAt host': O.placeAt(M, T, { kind: 'nipple', len_ft: 2 }, 5000), insertRow: O.insertRow(M, V, 1, { kind: 'pup', len_ft: 10 }),
        appendRow: O.appendRow(M, T, { kind: 'pup', len_ft: 10 }), moveTo: O.moveTo(M, V, 'r103', 6900), moveBy: O.moveBy(M, T, ['r21'], -1), deleteRows: O.deleteRows(M, V, ['r103']), duplicate: O.duplicate(M, V, ['r103']),
        updateRow: O.updateRow(M, V, 'r103', { sealBore_in: 1.5 }), setBottom: O.setBottom(M, V, 6990), addJoints: O.addJoints(M, V, 'r102', 'below', 2), group: O.group(M, V, ['r103', 'r104'], 'tail'),
        updateString: O.updateString(M, V, { name: 'Siphon', top_ft: 400, bot_ft: 7100, pipe: { grade: 'L80' } }), 'updateString host': O.updateString(M, T, { grade: 'X', bot_ft: 7800 }),
        addString: O.addString(M, { role: 'casing', kind: 'conductor', pipe: { kind: 'casing', od_in: 30 }, bot_ft: 100 }), 'remove casing': O.removeString(M, 's3'), setRef: O.setRef(M, { elev_ft: 90 }), setView: O.setView(M, { mode: 'true' }),
        addPerf: O.addPerf(M, { top_ft: 9950, bot_ft: 9960 }), addForm: O.addForm(M, { name: 'Marl', top_ft: 3000 }), addMark: O.addMark(M, { name: 'Dogleg', md_ft: 3100 }), addPlug: O.addPlug(M, { kind: 'bridge', top_ft: 10000 }),
        addLine: O.addLine(M, { kind: 'chem', sid: T, toRow: 'r17' }), setSurvey: O.setSurvey(M, [[0, 0, 0], [3000, 20, 10]]), setOpenHole: O.setOpenHole(M, { td_ft: 10500, dia_in: 6 }), setSurface: O.setSurface(M, { kind: 'bop' }),
        ignoreCheck: S.ignoreCheck(M, 'X', true), insertAssembly: O.insertAssembly(M, V, 1, [{ kind: 'pup', len_ft: 5 }], 'a'), spaceOut: O.spaceOut(M, V, 7010, [10])
      };
      Object.keys(ops).forEach((k) => {
        const r = ops[k]; must(assert, r, k);
        const s = I.string(r.M, V); assert.strictEqual(s.in, T, k + ' keeps in'); assert.strictEqual(r.M.strings[r.M.strings.length - 1].id, V, k + ': the string inside stays last');
        assert.deepStrictEqual(plain(S.normalize(r.M)).fixes, [], k + ': a normal model');
      });
      assert.strictEqual(I.string(S.clone(M), V).in, T, 'clone');
      assert.ok(S.store.write(M).ok); assert.strictEqual(canon(plain(S.store.read())), canon(M), 'written and read again');
      // a revision, then another host field: listed as changed; restore brings it back
      const R = must(assert, S.rev.issue(M, { rev: 'A' }), 'issue').M, out = must(assert, O.updateString(R, V, { in: null }), 'in cleared').M;
      assert.ok(!('in' in I.string(out, V)), 'cleared: no key');
      const d = plain(S.rev.diff(out)); assert.deepStrictEqual([d.changed, d.added, d.removed], [[V], [], []], 'rev.diff');
      assert.strictEqual(I.string(must(assert, S.rev.restore(out, 'A'), 'restore').M, V).in, T, 'restore');
      const back = must(assert, O.updateString(out, V, { in: T }), 'set again').M; assert.strictEqual(plain(S.rev.diff(back)).n, 0, 'set again: no change');
    },
  },
  {
    name: 'INM2 normalize: absent stays absent, a new host id is followed, missing / self / casing / chain / loop dropped with a repair entry, order, idempotent',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, base = () => I.models(E).IN1;
      const N = (M) => plain(S.normalize(M));
      Object.keys(E.L.SAMPLES).filter((k) => k !== 'i9').forEach((k) => assert.ok(!/"in":/.test(JSON.stringify(N(E.L.SAMPLES[k].build()).M.strings)), k + ': no `in` is written'));
      ['', null, undefined].forEach((v) => { const M = base(); I.string(M, 's100').in = v; const n = N(M); assert.ok(!('in' in I.string(n.M, 's100')) && n.fixes.every((f) => f.code !== 'BAD_KIND'), 'a blank is absent'); });
      // a host with an unusable or a repeated id gets a new one, and the string follows it
      let M = base(); I.string(M, I.TBG).id = 'tub-1'; I.string(M, 's100').in = 'tub-1'; M.lines = [];
      let n = N(M), h = n.M.strings.filter((s) => s.name === 'Tubing')[0]; assert.ok(/^s\d+$/.test(h.id)); assert.strictEqual(I.string(n.M, 's100').in, h.id, 'the new id of the host');
      M = base(); M.strings.push(Object.assign(plain(I.string(M, I.TBG)), { name: 'Twin', top_ft: 8000, rows: [] })); n = N(M);
      assert.strictEqual(n.M.strings.filter((s) => s.id === I.string(n.M, 's100').in)[0].name, 'Tubing', 'a repeated id means the first one');
      // dropped, each said with the name of the string
      const add = (M0, id, name, host) => { M0.strings.push({ id, role: 'tubing', kind: 'tubing', name, top_ft: 0, pipe: plain(I.P19), hole_in: null, toc_ft: null, rows: [], in: host }); M0.next = 200; return M0; };
      const gone = (M0, names, what) => {
        const r = N(M0), said = r.fixes.filter((f) => f.code === 'BAD_KIND' && !f.soft).map((f) => f.text);
        names.forEach((nm) => { assert.ok(!('in' in r.M.strings.filter((s) => s.name === nm)[0]), what + ': ' + nm + ' stands on its own'); assert.ok(said.some((t) => t.indexOf('"' + nm + '"') === 0), what + ': said for ' + nm + ' — ' + said.join(' | ')); });
        assert.strictEqual(said.length, names.length, what + ': one entry each'); assert.deepStrictEqual(N(r.M).fixes, [], what + ': the second pass repairs nothing'); return r.M;
      };
      M = base(); I.string(M, 's100').in = 's99'; gone(M, ['Velocity string'], 'no such string');
      M = base(); I.string(M, 's100').in = 's100'; gone(M, ['Velocity string'], 'itself');
      M = base(); I.string(M, 's100').in = 's5'; gone(M, ['Velocity string'], 'a casing');
      const chain = gone(add(base(), 's102', 'Third', 's100'), ['Third'], 'a chain'); assert.strictEqual(I.string(chain, 's100').in, I.TBG, 'the first level stays');
      M = base(); I.string(M, I.TBG).in = 's100'; gone(M, ['Tubing', 'Velocity string'], 'a loop of two');
      M = add(add(add(base(), 's110', 'A', 's111'), 's111', 'B', 's112'), 's112', 'C', 's110'); gone(M, ['A', 'B', 'C'], 'a loop of three');
      M = base(); I.string(M, 's5').in = I.TBG; gone(M, ['Production casing'], '`in` on a casing');
      // order: casing, the strings on their own, then those inside another one; stable in each group; depths and sizes are not judged
      M = base(); const v = M.strings.pop(); M.strings.splice(4, 0, v); add(M, 's120', 'Other', null); delete I.string(M, 's120').in;
      n = N(M); assert.deepStrictEqual(n.M.strings.slice(4).map((s) => s.id), [I.TBG, 's120', 's100']); assert.deepStrictEqual(n.fixes.map((f) => f.code), ['BAD_ORDER']); assert.deepStrictEqual(N(n.M).fixes, []);
      M = base(); I.string(M, 's100').top_ft = 9000; I.string(M, 's100').pipe.od_in = 5; n = N(M); assert.strictEqual(I.string(n.M, 's100').in, I.TBG, 'too deep and too wide: still inside');
    },
  },
  {
    name: 'INM3 the refusals of addInner, addString and updateString: code and text, nothing changed; a string that breaks a rule already can be renamed',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, O = S.op, MS = I.models(E), M = freeze(MS.IN1), A = freeze(plain(E.L.SAMPLES.a1.build())), D = freeze(plain(E.L.SAMPLES.e5.build())), T = I.TBG, before = canon(M);
      const no = (r, code, text, m) => { assert.strictEqual(r.ok, false, m + ': refused'); assert.strictEqual(r.error.code, code, m + ': ' + JSON.stringify(r.error)); assert.ok(X.refusals.includes(code)); if (text) assert.ok(r.error.text.indexOf(text) !== -1, m + ': ' + r.error.text); };
      const P = { od_in: 1.9, id_in: 1.61 }, sp = (o) => Object.assign({ in: T, pipe: P, top_ft: 330, bot_ft: 7000, equip: false }, o);
      no(O.addInner(A, sp({ in: 's99' })), 'NO_STRING', 'There is no string', 'no host'); no(O.addInner(A, sp({ in: undefined })), 'NO_STRING', '', 'no host given');
      no(O.addInner(A, sp({ in: 's5' })), 'BAD_KIND', 'can hang inside a tubing or work string that is not inside another one.', 'casing');
      no(O.addInner(M, sp({ in: 's100' })), 'BAD_KIND', 'not inside another one', 'a host that is inside another string');
      no(O.updateString(M, T, { in: T }), 'BAD_KIND', 'Tubing can hang inside', 'itself'); no(O.updateString(MS.SZ1, T, { in: 's99' }), 'NO_STRING', '', 'update: no host');
      const two = must(assert, O.addString(M, { role: 'tubing', name: 'Big', pipe: { kind: 'tubing', od_in: 4.5, id_in: 3.958 }, bot_ft: 7700 }), 'another string'); no(O.updateString(two.M, T, { in: two.sel[0] }), 'BAD_KIND', 'Tubing can hang inside', 'a string that holds one');
      no(O.updateString(M, 's5', { in: T }), 'BAD_KIND', 'A string inside another one is a tubing or a work string.', 'casing inside');
      no(O.addString(M, { role: 'casing', kind: 'liner', in: T, pipe: { kind: 'liner', od_in: 1.9 }, bot_ft: 100 }), 'BAD_KIND', 'is a tubing or a work string', 'addString: a casing');
      const low = must(assert, O.updateString(A, T, { top_ft: 100 }), 'host from 100 ft').M;
      no(O.addInner(low, sp({ top_ft: 50, hang: 'none' })), 'BAD_DEPTH', 'Velocity string cannot start above Tubing, which starts at 100', 'above the host');
      no(O.addInner(A, sp({ top_ft: 7600, bot_ft: 7700 })), 'BAD_DEPTH', 'Velocity string has to start above the end of Tubing (7,600.00 ft).', 'below the host');
      no(O.updateString(D, 's28', { in: 's8' }), 'BAD_KIND', 'A string inside another one is a tubing or a work string.', 'a short string'); no(O.updateString(M, 's100', { kind: 'long' }), 'BAD_KIND', 'is a tubing or a work string', 'a kind change');
      no(O.addInner(M, sp({ top_ft: 5000, bot_ft: 7100 })), 'OVERLAP', 'Velocity string is already inside Tubing from 330', 'overlap');
      no(O.addInner(M, { in: T, top_ft: 5000, hang: 'none', equip: false }), 'OVERLAP', '', 'an empty string by its top'); no(O.addInner(M, { in: T, top_ft: 330, hang: 'none', equip: false }), 'OVERLAP', '', 'an empty string at the top of the other');
      const at = 'Give the depth it hangs at, or hang it from the wellhead.';
      no(O.addInner(A, sp({ hang: 'wellhead' })), 'BAD_DEPTH', at, 'wellhead at 330'); no(O.addInner(A, sp({ hang: 'sealed', top_ft: 0 })), 'BAD_DEPTH', at, 'sealed at the top'); no(O.addInner(A, sp({ hang: 'open', top_ft: null })), 'BAD_DEPTH', at, 'open without a depth');
      no(O.addInner(A, sp({ kind: 'short' })), 'BAD_KIND', '', 'kind short'); no(O.addInner(A, sp({ hang: 'glued' })), 'BAD_KIND', '', 'an unknown hang-off'); no(O.addInner(A, sp({ pipe: { kind: 'packer' } })), 'BAD_KIND', '', 'not a pipe');
      no(O.addInner(A, sp({ bot_ft: null, equip: true })), 'BAD_DEPTH', 'string bottom', 'the template needs an end'); no(O.addInner(A, sp({ bot_ft: null, hang: 'sealed' })), 'BAD_DEPTH', 'string bottom', 'a hang-off item needs an end');
      // the string inside, moved: top and end against the host and the string beside it
      const t2 = must(assert, O.addInner(M, sp({ name: 'Lower', top_ft: 7100, bot_ft: 7500 })), 'a second one below the first: not at one depth').M;
      no(O.updateString(t2, 's100', { bot_ft: 7200 }), 'OVERLAP', 'Lower is already inside Tubing from 7', 'the end moved into it'); no(O.updateString(M, 's100', { top_ft: 7700, bot_ft: 7800 }), 'BAD_DEPTH', '', 'the top moved below the host');
      assert.strictEqual(canon(M), before, 'the model given is not changed');
      // a record that breaks a rule (the host was cut short): a rename is no question, a new top is
      const old = plain(M); I.string(old, 's100').top_ft = 7650;
      must(assert, O.updateString(old, 's100', { name: 'Old string', pipe: { grade: 'L80' } }), 'renamed'); no(O.updateString(old, 's100', { top_ft: 7700 }), 'BAD_DEPTH', '', 'a new top below the end');
      must(assert, O.updateString(old, 's100', { top_ft: 400 }), 'a good top'); must(assert, O.updateString(old, 's100', { in: null }), 'taken out');
      // a size that does not fit is not refused (INNER_FIT says it)
      must(assert, O.addInner(A, sp({ pipe: { od_in: 3.5, id_in: 2.992 } })), 'a size that does not fit');
    },
  },
  {
    name: 'INM4 op.addInner: the four hang-offs with the template and with bare pipe, pipe kinds, names, the empty string; one result, the flag of the template plays no part',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, O = S.op, A = freeze(plain(E.L.SAMPLES.a1.build())), T = I.TBG, P = { od_in: 1.9, id_in: 1.61, wt_ppf: 2.9, jt_ft: 31 };
      assert.strictEqual(S.FEATURES.velocityTemplate, true, 'the flag is on'); S.FEATURES.velocityTemplate = false;
      const TAIL = 'tubing nipple tubing muleshoe';
      [['wellhead', undefined, 0, 'thanger'], ['sealed', 330, 330, 'hangpack'], ['open', 330, 330, 'hangslip'], ['none', 330, 330, null], [undefined, undefined, 0, 'thanger'], [undefined, 330, 330, 'hangpack']].forEach(([hang, top, want, item]) => {
        const m = 'hang ' + hang + ' at ' + top, r = must(assert, O.addInner(A, { in: T, pipe: P, top_ft: top, bot_ft: 7000, hang, equip: true }), m), s = inner(r.M)[0];
        assert.deepStrictEqual(plain(r.sel), [s.id], m + ': the new string is selected'); assert.strictEqual(inner(r.M).length, 1);
        assert.deepStrictEqual([s.in, s.name, s.kind, s.pipe.kind, s.top_ft], [T, 'Velocity string', 'tubing', 'tubing', want], m); near(assert, bot(s), 7000, m + ': end');
        assert.strictEqual(kinds(s), (item ? item + ' ' : '') + TAIL, m); assert.strictEqual(s.rows.filter((x) => x.kind === 'tubing').every((x) => x.od_in === 1.9 && x.id_in === 1.61), true);
        assert.ok(r.notes.every((x) => x.code === 'NOMINAL_LEN'), m + ': only placeholder lengths are noted'); assert.deepStrictEqual(plain(S.normalize(r.M)).fixes, []);
        // the same string as the model written by hand, when it is one
        const hand = I.models(E)[hang === 'wellhead' ? 'IN2' : (hang === 'sealed' ? 'IN1' : 'IN3')];
        if (hang === 'wellhead' || hang === 'sealed') assert.deepStrictEqual(plain(s.rows).map((x) => [x.kind, Math.round(x.len_ft * 1e6) / 1e6]), I.string(hand, 's100').rows.map((x) => [x.kind, x.len_ft]), m + ': rows as written by hand');
      });
      // bare pipe: under the item for sealed and open, nothing for wellhead and none
      [['wellhead', 0, 'ct'], ['sealed', 330, 'hangpack ct'], ['open', 330, 'hangslip ct'], ['none', 330, 'ct']].forEach(([hang, top, want]) => {
        const r = must(assert, O.addInner(A, { in: T, kind: 'work', pipe: { od_in: 50 / 25.4 }, top_ft: top, bot_ft: 6500, hang }), 'bare ' + hang), s = inner(r.M)[0];
        assert.deepStrictEqual([kinds(s), s.kind, s.pipe.kind, s.name], [want, 'work', 'ct', 'Coiled tubing']); near(assert, bot(s), 6500, 'bare ' + hang + ': end');
      });
      assert.strictEqual(S.stats(O.addInner(A, { in: T, kind: 'work', pipe: {}, top_ft: 400, bot_ft: 6500 }).M).inner[0].hang.how, 'none', 'a job string at a depth: nothing is said for it');
      // a permanent string of coiled tubing with the template; a job string with it stays a job string; no size: the pipe kind only
      let s = inner(must(assert, O.addInner(A, { in: T, pipe: { kind: 'ct', od_in: 2 }, top_ft: 330, bot_ft: 7000 }), 'ct').M)[0]; assert.strictEqual(kinds(s), 'hangpack ct nipple ct muleshoe');
      s = inner(must(assert, O.addInner(A, { in: T, kind: 'work', pipe: {}, top_ft: 330, bot_ft: 7000, hang: 'open', equip: true }), 'job').M)[0]; assert.strictEqual(s.kind, 'work'); assert.strictEqual(kinds(s), 'hangslip ct nipple ct muleshoe');
      s = inner(must(assert, O.addInner(A, { in: T, top_ft: 330, bot_ft: 7000 }), 'no size').M)[0]; assert.deepStrictEqual([s.pipe.kind, s.pipe.od_in, s.pipe.id_in], ['tubing', null, null]); assert.ok(s.rows.every((x) => !('od_in' in x)), 'no size is invented');
      // names: a second and a third string at other depths
      let r = must(assert, O.addInner(A, { in: T, top_ft: 330, bot_ft: 2000 }), '1'); r = must(assert, O.addInner(r.M, { in: T, top_ft: 2100, bot_ft: 4000 }), '2'); r = must(assert, O.addInner(r.M, { in: T, top_ft: 4100, bot_ft: 6000 }), '3');
      assert.deepStrictEqual(inner(r.M).map((x) => x.name), ['Velocity string', 'Velocity string 2', 'Velocity string 3']);
      // the empty string of the described form: rows follow through the ordinary operations
      r = must(assert, O.addInner(A, { in: T, name: 'Velocity string', pipe: Object.assign({ kind: 'tubing' }, P), top_ft: 330, hang: 'none', equip: false }), 'empty'); assert.strictEqual(inner(r.M)[0].rows.length, 0);
      assert.deepStrictEqual(inner(must(assert, O.addInner(A, { in: T, hang: 'wellhead', equip: false }), 'empty from the wellhead').M).map((x) => [x.top_ft, x.rows.length]), [[0, 0]]);
      r = must(assert, O.setBottom(r.M, r.sel[0], 7000), 'its end'); near(assert, bot(inner(r.M)[0]), 7000, 'its end'); assert.strictEqual(inner(r.M)[0].in, T);
      // too short for the hang-off item or the template
      assert.strictEqual(O.addInner(A, { in: T, pipe: P, top_ft: 330, bot_ft: 333, hang: 'sealed', equip: false }).error.code, 'BAD_LEN'); assert.strictEqual(O.addInner(A, { in: T, pipe: P, top_ft: 330, bot_ft: 340 }).error.code, 'BAD_LEN');
      // moving the hang-off keeps the end
      r = must(assert, O.updateString(I.models(E).IN1, 's100', { top_ft: 400 }, { mode: 'fit' }), 'top'); s = I.string(r.M, 's100'); assert.strictEqual(s.top_ft, 400); near(assert, bot(s), 7000, 'the end stays'); assert.strictEqual(s.rows[0].kind, 'hangpack'); near(assert, s.rows[1].len_ft, 6629 - 70, 'the pipe gives');
    },
  },
  {
    name: 'INM5 removing the host: the string stays on its own with HOST_GONE, and a check goes on asking; or both go',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, MS = I.models(E), T = I.TBG;
      ['default', 'keep'].forEach((w) => {
        const r = must(assert, S.op.removeString(freeze(MS.IN1), T, w === 'keep' ? { inner: 'keep' } : undefined), w), s = I.string(r.M, 's100');
        assert.ok(s && !('in' in s) && !I.string(r.M, T), w + ': the string stays, without `in`');
        const g = r.notes.filter((n) => n.code === 'HOST_GONE'); assert.strictEqual(g.length, 1); assert.deepStrictEqual(plain(g[0].ids), ['s100']);
        assert.strictEqual(g[0].text, 'Velocity string was inside Tubing, which is gone: it now stands on its own. Remove it too, or choose what it hangs in.');
        assert.ok(r.notes.some((n) => n.code === 'LINE_REMOVED'), 'the control line of the tubing goes, said');
        const c = S.checks(r.M).filter((x) => x.code === 'INNER_HANG'); assert.strictEqual(c.length, 1); assert.strictEqual(c[0].sev, 'warn'); assert.ok(/^Velocity string hangs at 330.* but nothing is said about what it hangs in\.$/.test(c[0].text), c[0].text);
      });
      const r = must(assert, S.op.removeString(MS.IN1, T, { inner: 'remove' }), 'remove'); assert.ok(!I.string(r.M, 's100') && !I.string(r.M, T)); assert.ok(!r.notes.some((n) => n.code === 'HOST_GONE'));
      const one = must(assert, S.op.removeString(MS.IN1, 's100'), 'the string itself'); assert.ok(I.string(one.M, T) && !I.string(one.M, 's100')); assert.strictEqual(one.notes.length, 0);
      assert.ok(FX.L1.opNotes.includes('HOST_GONE'));
    },
  },
  {
    name: 'INM6 codes: LN1 in the tubing, LN2 in the string inside it, no code twice in the pair; A-1 and E-5 keep their codes',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, MS = I.models(E), M = MS.IN1, c = S.codes(M), A = plain(S.codes(E.L.SAMPLES.a1.build()));
      assert.deepStrictEqual([c.r21, c.r103], ['LN1', 'LN2']);
      // the tubing of A-1 has the pipe runs T1 to T5; the first run of the string goes on
      assert.deepStrictEqual([c.r14, c.r22, c.r102, c.r104], ['T1', 'T5', 'T6', 'T7']); assert.strictEqual(c.r101, 'HOP1'); assert.strictEqual(c.r19, 'PP1');
      Object.keys(A).forEach((id) => assert.strictEqual(c[id], A[id], 'A-1 keeps ' + A[id]));
      Object.keys(MS).forEach((k) => { const x = S.codes(MS[k]), ids = [].concat(...MS[k].strings.filter((s) => s.role === 'tubing').map((s) => s.rows.map((r) => x[r.id]))); assert.strictEqual(new Set(ids).size, ids.length, k + ': unique'); });
      const e5 = plain(S.codes(E.L.SAMPLES.e5.build())), d = S.codes(MS.IN7); Object.keys(e5).forEach((id) => assert.strictEqual(d[id], e5[id], 'E-5 keeps ' + e5[id]));
    },
  },
  {
    name: 'INM7 the velocity template is refused on a string that hangs in nothing and hidden while its flag is off; on a hosted string it takes the hang-off of its place',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, L = E.L, M = freeze(I.models(E).IN1);
      assert.ok(L.templateKeys().includes('velocity')); S.FEATURES.velocityTemplate = false;
      assert.ok(!L.templateKeys().includes('velocity')); assert.ok(/not available/.test(S.op.applyTemplate(M, 's100', 'velocity', {}).error.text), 'flag off');
      S.FEATURES.velocityTemplate = true;
      const r = S.op.applyTemplate(M, I.TBG, 'velocity', { bottom_ft: 7000 }); assert.deepStrictEqual([r.ok, r.error.code, r.error.text], [false, 'BAD_KIND', 'The template Velocity string makes a string inside Tubing: add it as a new string.']);
      let s = I.string(must(assert, S.op.applyTemplate(M, 's100', 'velocity', { bottom_ft: 7100 }), 'hosted').M, 's100'); assert.strictEqual(kinds(s), 'hangpack tubing nipple tubing muleshoe'); near(assert, bot(s), 7100, 'end'); assert.strictEqual(s.in, I.TBG);
      s = I.string(must(assert, S.op.applyTemplate(I.models(E).IN2, 's100', 'velocity', {}), 'from the wellhead').M, 's100'); assert.strictEqual(s.rows[0].kind, 'thanger');
      s = I.string(must(assert, S.op.applyTemplate(M, 's100', 'velocity', { hang: 'none' }), 'none').M, 's100'); assert.strictEqual(s.rows[0].kind, 'tubing');
      assert.strictEqual(L.TEMPLATES.velocity.makes, 'inner');
      // the entries of the catalogue as the contract has them
      Object.keys(X.entries).forEach((k) => { const e = plain(L.ENTRIES[k]), w = X.entries[k]; Object.keys(w).forEach((f) => assert.deepStrictEqual(e[f], w[f], k + '.' + f)); assert.ok(e.len_ft > 0 && !('od_in' in e)); });
      // fits(): the string named that hangs in nothing is the host; all its rows count, and its end
      const f = (o) => plain(L.fits('velocity', E.L.SAMPLES.a1.build(), o)), A = plain(E.L.SAMPLES.a1.build());
      assert.ok(f({ sid: I.TBG, od_in: 1.9, bottom_ft: 7000 }).notes.some((n) => /^Inside Tubing: .*not checked through 1 tool/.test(n)), JSON.stringify(f({ sid: I.TBG, od_in: 1.9, bottom_ft: 7000 })));
      I.rowOf(A, 'r15').id_in = 1.8; assert.strictEqual(plain(L.fits('velocity', A, { sid: I.TBG, od_in: 1.9, bottom_ft: 7000 })).code, 'TOO_WIDE', 'a valve bore of 1.8 in'); assert.ok(f({ od_in: 1.9, bottom_ft: 7700 }).notes.some((n) => /^It ends 100.* below Tubing\.$/.test(n)));
      assert.strictEqual(plain(L.fits('velocity', M, { sid: 's100', od_in: 1.9 })).ok, true, 'the string itself, set in its host');
    },
  },
  {
    name: 'INM8 S.nest: `in` always wins; by size only pipe rows count, more than 0.02 in, never a long or short string inside, nothing in a short one, the widest host, one level',
    wp: WP, opts: false,
    run(app, assert) {
      const E = B.load(), S = E.S, MS = I.models(E), n = (M) => plain(S.nest(M));
      ['IN1', 'IN3', 'IN4', 'IN5', 'IN6', 'IN9', 'IN10'].forEach((k) => assert.deepStrictEqual(n(MS[k]), { s100: { host: I.TBG, how: 'in' } }, k)); assert.deepStrictEqual(n(MS.IN7), { s100: { host: 's28', how: 'in' } });
      assert.deepStrictEqual(n(MS.SZ1), { s100: { host: I.TBG, how: 'size' } });
      Object.keys(E.L.SAMPLES).filter((k) => k !== 'i9').forEach((k) => assert.deepStrictEqual(n(E.L.SAMPLES[k].build()), {}, k + ' has none'));
      const T = (id, od, idIn, top, end, more) => ({ id, role: 'tubing', kind: (more || {}).kind || 'tubing', name: id, top_ft: top, pipe: { kind: 'tubing', od_in: od, id_in: idIn, wt_ppf: null, grade: '', conn: '', jt_ft: null }, hole_in: null, toc_ft: null,
        rows: [{ id: 'r' + id, kind: 'tubing', name: 'Tubing', len_ft: end - top }].concat((more || {}).rows || []) });
      const of = (...a) => n(Object.assign(plain(S.blank()), { strings: a }));
      const H = T('s1', 3.5, 2.992, 0, 7000), sz = (h) => ({ s2: { host: h, how: 'size' } });
      assert.deepStrictEqual(of(H, T('s2', 1.9, 1.61, 0, 5000)), sz('s1')); assert.deepStrictEqual(of(T('s2', 1.9, 1.61, 0, 5000), H), sz('s1'), 'the list order plays no part');
      assert.deepStrictEqual(of(H, T('s2', 2.971, 2.5, 0, 5000)), sz('s1'), '2.992 − 2.971 = 0.021 in'); assert.deepStrictEqual(of(H, T('s2', 2.973, 2.5, 0, 5000)), {}, '0.019 in');
      assert.deepStrictEqual(of(H, T('s2', 1.9, 1.61, 0, 5000, { rows: [{ id: 'r9', kind: 'packer', name: 'P', len_ft: 5, od_in: 5 }] })), sz('s1'), 'a wide tool moves nothing');
      assert.deepStrictEqual(of(Object.assign(T('s1', 3.5, 2.992, 0, 7000, { rows: [{ id: 'r9', kind: 'sssv', name: 'V', len_ft: 5, id_in: 1 }] })), T('s2', 1.9, 1.61, 0, 5000)), sz('s1'), 'nor does a narrow one');
      assert.deepStrictEqual(of(H, T('s2', null, null, 0, 5000)), {}, 'no size'); assert.deepStrictEqual(of(T('s1', 3.5, null, 0, 7000), T('s2', 1.9, 1.61, 0, 5000)), {}, 'a host without a bore');
      assert.deepStrictEqual(of(T('s1', 3.5, 2.992, 100, 7000), T('s2', 1.9, 1.61, 0, 5000)), {}, 'starts above the host'); assert.deepStrictEqual(of(H, T('s2', 1.9, 1.61, 7000, 8000)), {}, 'no depth in common');
      ['long', 'short'].forEach((k) => assert.deepStrictEqual(of(H, T('s2', 1.9, 1.61, 0, 5000, { kind: k })), {}, 'a ' + k + ' string is never inside by its size'));
      assert.deepStrictEqual(of(T('s1', 3.5, 2.992, 0, 7000, { kind: 'short' }), T('s2', 1.9, 1.61, 0, 5000)), {}, 'nothing in a short string'); assert.deepStrictEqual(of(T('s1', 3.5, 2.992, 0, 7000, { kind: 'long' }), T('s2', 1.9, 1.61, 0, 5000)), sz('s1'), 'a long string can hold one');
      assert.deepStrictEqual(of(H, T('s3', 4.5, 3.958, 0, 7000), T('s2', 1.9, 1.61, 0, 5000)), { s1: { host: 's3', how: 'size' }, s2: { host: 's3', how: 'size' } }, 'the widest host, one level');
      // explicit `in` counts, a string that holds one is not nested by its size
      const V = Object.assign(T('s2', 1.9, 1.61, 0, 5000), { in: 's1' }); assert.deepStrictEqual(of(H, T('s3', 4.5, 3.958, 0, 7000), V), { s2: { host: 's1', how: 'in' } });
      assert.deepStrictEqual(n({}), {}); assert.deepStrictEqual(n(null), {});
      Object.keys(S.nest(MS.IN1).s100).forEach((k, i) => assert.strictEqual(k, X.nest[i]));
    },
  },
];
