// Release 6.0 Wave 0 — Well Schematic Builder model engine, WTS_schem (docs/WELL-SCHEMATIC-PLAN.md sections 4.1 – 4.3, D2 – D4, D6, D7;
// fixture _schem-shapes.js FIX / EXPECT / PLACE / SHAPE / STORE).
//
// Expected values come from the fixture (written by hand from the plan's rules) or are hand values written here; none is engine output.
// Every model handed to an operation is deep-frozen, so a mutation of the input throws.
//   EN1  the model file alone in a smoke-shaped context: loads, self-test silent, every wave-0 name of the fixture's API table, the
//        constants, FEATURES all false; blank() has the plan's keys and defaults; the engine also runs without the catalogue
//   EN2  the namespace is merged, never replaced: members a file loaded earlier put on WTS_schem (wave 1: checks, stats, op.spaceOut)
//        are still there, and stats is not overwritten
//   EN3  the two fixed wells: normalize finds nothing to fix and is idempotent, validate is ok, depths = EXPECT (rows to 1e-9 ft, strings,
//        order), the six statistics, casingAt, at() on boundaries, the tally with and without joints
//   EN4  every PLACE case of the fixture: the whole row list, the string bottom, the note codes as a set, the error code; input untouched;
//        the result is a normal model; the selection is the placed / moved row; message text is plain and under 300 characters
//   EN5  placement beyond the frozen cases: SNAPPED only when the depth moved (D-d), the freed length without a pipe neighbour (D-f),
//        EPS at both edges, a zero-length item, text built with the caller's number format, moveTo refusals
//   EN6  2500 m exact: a depth typed in metres goes through placeAt, the depth roll-up and back to display text without residue; a
//        string built on round metres keeps every tool on its round metre after ten further placements
//   EN7  row operations: insertRow / appendRow / moveBy / duplicate / updateRow / addJoints / group / ungroup / insertAssembly
//   EN8  strings and lists: addString keeps casing outer → inner, updateString, removeString drops its lines, open hole, perforations,
//        plugs, formations, marks, lines and the four settings blocks, each with its refusals
//   EN9  normalize: repairs (ids, lengths, order, dangling lines, garbage types) are reported, never thrown; unknown kinds and plain
//        unknown fields are kept; idempotent; validate sorts the repairs into errors and warnings
//   EN10 store: read is null for nothing / bad text / another version and never writes; write stores the normal model, answers
//        {ok, bytes} and fires one wts:schematic-changed; TOO_BIG above the cap, STORAGE when the device refuses, LOCKED on a newer
//        record, write(null) removes
//   EN12 the wave-0 review fixes: limits refuse with TOO_BIG (never a silent cut; store.read answers null for a record it would cut), a line
//        follows a merge and a removed one is named (LINE_REMOVED), D-f never takes length from a run further above, a consistent casing
//        order with a blank size, a split keeps a serial number on one half, a run of pipe is not moved to a depth (BAD_KIND), moved rows
//        are named in one PUSHED note (setBottom, updateRow, deleteRows, duplicate), pipe added below the end tool is said
//   EN13 plan v2 (schem-3, 2026-12-21): surface / asmNext / view.keep · numbers · tvd (defaults, an older record reads without a repair,
//        wrong values reported), the mode from view.keep, deleteRows keepDepths, every moved row named in notes under 300 characters,
//        codes(M) (abbreviation or initials, an ordinal per code within the string)
//   EN14 wave 1 (lane L1, plan 17.2 (9)): the rule-2 PLACE cases with the symbol files loaded (the end items read from the drawing
//        module's symbolInfo, not the fixed list) give the same rows, bottom and note codes
//   EN11 (app) the engine in the app build: the store through the real WTS_lsSet and document event, the key is well-scoped and in
//        project files, both samples build, nothing pending, no console error
//   (schem-3: EN4 runs every operation of the give-and-take rule and pins the rows each TOOK / SLID / PUSHED note names; pins of the
//   wave-0 rules that plan v2 changed carry a dated comment)
'use strict';

const WP = 'WSB-W0';
const FX = require('./_schem-shapes.js');
const env = require('./_schem-env.js');
const { engines, errors, plain, freeze, canon, BLANK_PIPE } = env;

const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want);
const codes = (notes) => Array.from(new Set(notes.map((n) => n.code))).sort();
const rowsOf = (M, sid) => M.strings.filter((s) => s.id === (sid || 's1'))[0].rows;
const lens = (M, sid) => rowsOf(M, sid).map((r) => r.len_ft);
const kinds = (M, sid) => rowsOf(M, sid).map((r) => r.kind);
const baseModel = (E, name) => env.baseModel(E.S, E.L, FX, name);   // a one-string model from a PLACE base
// schem-3 (2026-12-21, plan v2): every operation the give-and-take rule covers; `mode` passed when the case gives one (a case without
// one runs on the model's own view.keep = fit), deleteRows also with the keepDepths synonym (D-r)
function runCase(E, c) {
  const M = freeze(baseModel(E, c.base)), before = canon(M), ids = rowsOf(M).map((r) => r.id), sid = c.sid || 's1', op = E.S.op;
  const item = c.item ? freeze(JSON.parse(JSON.stringify(c.item))) : null, o = c.mode ? { mode: c.mode } : undefined, pick = (a) => a.map((i) => ids[i]);
  let r;
  if (c.op === 'placeAt') r = op.placeAt(M, sid, item, c.md, o);
  else if (c.op === 'moveTo') r = op.moveTo(M, sid, c.rowId || ids[c.row], c.md, o);
  else if (c.op === 'setBottom') r = op.setBottom(M, sid, c.md);
  else if (c.op === 'deleteRows') r = op.deleteRows(M, sid, pick(c.rowsDel), c.keepDepths != null ? { keepDepths: c.keepDepths } : o);
  else if (c.op === 'insertRow') r = op.insertRow(M, sid, c.at, item, o);
  else if (c.op === 'appendRow') r = op.appendRow(M, sid, item, o);
  else if (c.op === 'insertAssembly') r = op.insertAssembly(M, sid, c.at, freeze(JSON.parse(JSON.stringify(c.items))), c.tag, o);
  else if (c.op === 'duplicate') r = op.duplicate(M, sid, pick(c.rowsDup), o);
  else if (c.op === 'addJoints') r = op.addJoints(M, sid, c.ref == null ? null : ids[c.ref], c.where, c.n, c.spec ? freeze(JSON.parse(JSON.stringify(c.spec))) : undefined, o);
  else if (c.op === 'updateRow') r = op.updateRow(M, sid, ids[c.row], freeze(JSON.parse(JSON.stringify(c.patch))), o);
  else if (c.op === 'moveBy') r = op.moveBy(M, sid, pick(c.rowsMove), c.n);
  else throw new Error('unknown op ' + c.op);
  return { M, r: plain(r), ids, unchanged: canon(M) === before };
}
// the top of every row of the one string, by id
const topsById = (M) => { const t = {}; let d = M.strings[0].top_ft; M.strings[0].rows.forEach((r) => { t[r.id] = d; d += r.len_ft; }); return t; };
function plainText(assert, t, what) {
  assert.ok(typeof t === 'string' && t.length > 0 && t.length < 300, what + ': text under 300 characters');
  assert.ok(!/NaN|undefined|\[object|null/.test(t) && !/[<>]/.test(t), what + ': plain text (' + t + ')');
}
function isNormal(assert, E, M, what) {
  const n = plain(E.S.normalize(M));
  assert.deepStrictEqual(n.fixes, [], what + ': the result needs no repair');
  assert.strictEqual(canon(n.M), canon(M), what + ': the result is in normal form');
  const ids = []; M.strings.forEach((s) => { ids.push(s.id); s.rows.forEach((r) => ids.push(r.id)); });
  ['perfs', 'plugs', 'forms', 'marks', 'lines'].forEach((k) => M[k].forEach((x) => ids.push(x.id)));
  assert.strictEqual(new Set(ids).size, ids.length, what + ': ids unique');
  ids.forEach((id) => assert.ok(+id.slice(1) < M.next, what + ': the id counter is ahead of ' + id));
}
function well(name) { return freeze(JSON.parse(JSON.stringify(FX.FIX[name]))); }

module.exports = [
  {
    name: 'EN1 the model file alone in a smoke-shaped context: API table, constants, FEATURES, blank(); the engine runs without the catalogue',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ['49-calc-schem-model.js'], smoke: true }), S = E.S;
      assert.deepStrictEqual(errors(E), [], 'no console.error at load (self-test)');
      assert.ok(S && E.ctx.WTS_schem === undefined, 'on window only');
      const chk = (ns, obj) => {
        FX.API[ns].fn.w0.forEach((n) => assert.strictEqual(typeof obj[n], 'function', ns + '.' + n));
        Object.keys(FX.API[ns].val.w0).forEach((n) => { const t = FX.API[ns].val.w0[n]; assert.ok(t === 'array' ? Array.isArray(obj[n]) : typeof obj[n] === t, ns + '.' + n + ' is ' + t); });
      };
      chk('WTS_schem', S); chk('WTS_schem.op', S.op); chk('WTS_schem.store', S.store);
      assert.strictEqual(Object.keys(S.op).length, FX.API['WTS_schem.op'].fn.w0.length + 3, 'no op beyond the table, setSurvey, addInner and setEnd (plan section 19; spaceOut and setSurface come with the checks file)'); assert.strictEqual(typeof S.op.setSurvey, 'function');
      assert.strictEqual(S.VERSION, FX.CONST.VERSION); assert.strictEqual(S.CAP_BYTES, FX.CONST.CAP_BYTES); assert.strictEqual(S.EPS, FX.CONST.EPS); assert.strictEqual(S.store.KEY, FX.STORE.KEY);
      assert.deepStrictEqual(Object.keys(S.FEATURES).sort(), FX.FEATURES.slice().sort()); FX.FEATURES.forEach((k) => assert.strictEqual(S.FEATURES[k], k === 'velocityTemplate', 'feature ' + k));      // the page files switch the others on; a string inside the tubing is on (plan 19.13)
      const B = plain(S.blank());
      assert.deepStrictEqual(Object.keys(B), FX.SHAPE.model, 'model keys in the plan order');
      assert.strictEqual(B.v, 1); assert.strictEqual(B.next, 1); assert.strictEqual(B.openHole, null);
      ['ref', 'doc', 'sheet', 'view'].forEach((k) => assert.deepStrictEqual(B[k], FX.SHAPE.defaults[k], 'default ' + k));
      ['strings', 'perfs', 'plugs', 'forms', 'marks', 'lines', 'revs', 'asm', 'ignore'].forEach((k) => assert.deepStrictEqual(B[k], []));
      assert.deepStrictEqual(plain(S.blank({ doc: { title: 'T' }, ref: { datum: 'GL', elev_ft: 12 }, view: { labels: 'all', theme: 'nope' } })).view.labels, 'all');
      assert.strictEqual(plain(S.blank({ ref: { datum: 'GL' } })).ref.datum, 'GL'); assert.strictEqual(plain(S.blank({ view: { theme: 'nope' } })).view.theme, 'auto', 'a bad option falls back to the default');
      // without the catalogue: tubing / casing / liner are pipe runs, a tool needs its length, names fall back to the kind
      let r = S.op.addString(S.blank(), { role: 'tubing', pipe: { kind: 'tubing', od_in: 3.5, jt_ft: 30 }, bot_ft: 900 }); assert.ok(r.ok);
      r = S.op.placeAt(r.M, r.sel[0], { kind: 'packer', len_ft: 8 }, 300); assert.ok(r.ok, 'placeAt without the catalogue');
      assert.deepStrictEqual(lens(plain(r.M), r.M.strings[0].id), [300, 8, 592]); assert.deepStrictEqual(kinds(plain(r.M), r.M.strings[0].id), ['tubing', 'packer', 'tubing']);
      assert.strictEqual(r.M.strings[0].rows[1].name, 'packer'); assert.strictEqual(r.M.strings[0].rows[0].count, 10, '300 ft of 30 ft joints');
      assert.strictEqual(S.stats(r.M).checksOpen, null, 'no checks yet: null, not a stand-in number'); assert.strictEqual(S.stats(r.M).tools, 1);
      assert.strictEqual(S.store.read(), null); assert.strictEqual(S.store.write(r.M).error.code, 'STORAGE', 'no host: the write is refused, never done raw');
    },
  },
  {
    name: 'EN2 the namespace is merged, never replaced: earlier members (checks, stats, op.spaceOut, a feature flag) survive the model file',
    wp: WP, opts: false,
    run(app, assert) {
      const fs = require('fs'), path = require('path'), vm = require('vm');
      const ctx = { console: { log() {}, warn() {}, error() {} }, Math, JSON }; ctx.window = ctx; vm.createContext(ctx);
      vm.runInContext('window.WTS_schem = { checks: function () { return [{ key: "a", sev: "warn" }, { key: "b", sev: "note" }, { key: "c", sev: "error" }]; }, stats: function () { return "wave 1"; },' +
        ' op: { spaceOut: function () { return "w1"; } }, FEATURES: { sheet: true }, rev: {} };', ctx);
      const before = ctx.WTS_schem;
      vm.runInContext(fs.readFileSync(path.join(__dirname, '..', '49-calc-schem-model.js'), 'utf8'), ctx, { filename: '49-calc-schem-model.js' });
      const S = ctx.WTS_schem;
      assert.strictEqual(S, before, 'the same object'); assert.strictEqual(S.stats(), 'wave 1', 'stats of the later wave is not overwritten');
      assert.strictEqual(S.op.spaceOut(), 'w1'); assert.ok(S.rev); assert.strictEqual(S.FEATURES.sheet, true, 'a flag already set is kept'); assert.strictEqual(S.FEATURES.qr, false);
      assert.strictEqual(typeof S.op.placeAt, 'function'); assert.strictEqual(typeof S.blank, 'function');
      // with checks present the wave-0 statistics count the open ones (not notes, not dismissed ones)
      const E = engines({ files: ['49-calc-schem-model.js'] });
      E.S.checks = () => [{ key: 'a', sev: 'warn' }, { key: 'b', sev: 'note' }, { key: 'c', sev: 'error' }];
      const M = plain(E.S.blank()); assert.strictEqual(E.S.stats(M).checksOpen, 2); M.ignore = ['c']; assert.strictEqual(E.S.stats(M).checksOpen, 1);
    },
  },
  {
    name: 'EN3 the two fixed wells: normal form, validate ok, depths = EXPECT to 1e-9 ft, the six statistics, casingAt, at() on boundaries, the tally',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), S = E.S;
      assert.deepStrictEqual(errors(E), [], 'the six files load together without a console.error');
      ['wellA', 'wellB'].forEach((w) => {
        const M = well(w), X = FX.EXPECT[w], k = X.unit === 'm' ? 1 / 0.3048 : 1, u = (x) => (X.unit === 'm' ? x / 0.3048 : x);
        assert.deepStrictEqual(Object.keys(M), FX.SHAPE.model, w + ' keys');
        isNormal(assert, E, M, w);
        const v = plain(S.validate(M)); assert.deepStrictEqual(v, { ok: true, errors: [], warnings: [] }, w + ' validates');
        const D = plain(S.depths(M));
        assert.deepStrictEqual(Object.keys(D), FX.SHAPE.depths); assert.deepStrictEqual(D.order, X.order);
        X.strings.forEach(([sid, top, bot]) => { assert.deepStrictEqual(Object.keys(D.byString[sid]), FX.SHAPE.depthsString); near(assert, D.byString[sid].top, u(top), 1e-9, w + ' ' + sid + ' top'); near(assert, D.byString[sid].bot, u(bot), 1e-9, w + ' ' + sid + ' bottom'); });
        let seen = 0;
        X.rows.forEach(([sid, id, top, bot]) => {
          const row = D.byString[sid].rows.filter((r) => r.id === id)[0]; assert.ok(row, w + ' row ' + id); seen++;
          assert.deepStrictEqual(Object.keys(row), FX.SHAPE.depthsRow);
          near(assert, row.top, u(top), FX.EXPECT.tol_ft, w + ' ' + id + ' top'); near(assert, row.bot, u(bot), FX.EXPECT.tol_ft, w + ' ' + id + ' bottom'); near(assert, row.len, u(bot - top), 1e-9, w + ' ' + id + ' length');
          assert.strictEqual(row.tvdTop, row.top, 'no survey: vertical, tvd = md'); assert.strictEqual(row.tvdBot, row.bot);
        });
        assert.strictEqual(seen, M.strings.reduce((n, s) => n + s.rows.length, 0), w + ': every row is pinned');
        const st = plain(S.stats(M));
        assert.deepStrictEqual(Object.keys(st), FX.SHAPE.stats0);
        near(assert, st.td, u(X.stats.td), 1e-9, w + ' td'); near(assert, st.stringBot, u(X.stats.stringBot), 1e-9, w + ' stringBot'); near(assert, st.deepestShoe, u(X.stats.deepestShoe), 1e-9, w + ' deepestShoe');
        assert.strictEqual(st.tools, X.stats.tools, w + ' tools'); assert.strictEqual(st.lines, X.stats.lines); assert.strictEqual(st.checksOpen, X.stats.checksOpen);
        assert.strictEqual(k > 0, true);
      });
      const A = well('wellA');
      FX.EXPECT.casingAt.forEach(([md, want]) => {
        const c = plain(S.casingAt(A, md));
        if (want === null) assert.strictEqual(c, null, 'casingAt ' + md);
        else if (want === 'open') assert.deepStrictEqual(c, { open: true, dia_in: 6 }, 'casingAt ' + md + ' is the open hole');
        else assert.strictEqual(c.sid, want, 'casingAt ' + md);
      });
      assert.deepStrictEqual(plain(S.casingAt(A, 5000)), { sid: 's3', od_in: 9.625, id_in: 8.681, drift_in: 8.525 }, 'the pipe table gives the drift');
      assert.deepStrictEqual(plain(S.casingAt(A, 9000)), { sid: 's4', od_in: 7, id_in: 6.184, drift_in: 6.059 });
      assert.strictEqual(S.casingAt(A, -1), null); assert.strictEqual(S.casingAt(A, NaN), null); assert.strictEqual(S.casingAt(null, 100), null);
      // with a survey the depth roll-up carries TVD
      const Dt = plain(S.depths(A, { tvdAt: (md) => md * 0.9 })); near(assert, Dt.byString.s5.rows[5].tvdTop, 7512 * 0.9, 1e-9, 'tvd through ctx.tvdAt');
      // at(): inside, on a boundary (the row below, edge top), the string bottom (the last row, edge bot), outside
      assert.deepStrictEqual(Object.keys(plain(S.at(A, 's5', 5000))), FX.SHAPE.at);
      assert.deepStrictEqual(plain(S.at(A, 's5', 5000)), { i: 2, id: 'r14', top: 316, bot: 7446, pipe: true, edge: null });
      assert.deepStrictEqual(plain(S.at(A, 's5', 7512)), { i: 5, id: 'r17', top: 7512, bot: 7518, pipe: false, edge: 'top' });
      assert.deepStrictEqual(plain(S.at(A, 's5', 7594)), { i: 9, id: 'r21', top: 7592, bot: 7594, pipe: false, edge: 'bot' });
      assert.deepStrictEqual(plain(S.at(A, 's5', 0)), { i: 0, id: 'r12', top: 0, bot: 310, pipe: true, edge: 'top' });
      [[7594.01], [-0.01], [NaN]].forEach(([md]) => assert.strictEqual(S.at(A, 's5', md), null)); assert.strictEqual(S.at(A, 's99', 100), null); assert.strictEqual(S.at(A, 's4', 7000), null, 'above the liner top');
      // find
      assert.deepStrictEqual(Object.keys(plain(S.find(A, 'r17'))), FX.SHAPE.find);
      [['s5', 'string', 's5', 4], ['r17', 'row', 's5', 5], ['p22', 'perf', null, 0], ['k23', 'plug', null, 0], ['f25', 'form', null, 1], ['m26', 'mark', null, 0], ['l27', 'line', 's5', 0]]
        .forEach(([id, type, sid, i]) => { const f = S.find(A, id); assert.strictEqual(f.type, type, id); assert.strictEqual(f.sid, sid, id + ' sid'); assert.strictEqual(f.i, i, id + ' index'); assert.strictEqual(f.obj.id, id); });
      assert.strictEqual(S.find(A, 'r999'), null); assert.strictEqual(S.find(A, null), null); assert.strictEqual(S.find(null, 'r17'), null);
      // tally
      const T = plain(S.tally(A, 's5'));
      assert.strictEqual(T.length, 10); assert.deepStrictEqual(Object.keys(T[0]), FX.SHAPE.tally);
      assert.deepStrictEqual(T[0], { n: 1, id: 'r12', kind: 'tubing', name: 'Tubing', top: 0, bot: 310, len: 310, od: 3.5, id_in: 2.992, cum: 310, jointsText: '10 jts', grp: '', lenNom: false });
      assert.deepStrictEqual(T[1], { n: 2, id: 'r13', kind: 'sssv', name: 'Subsurface valve', top: 310, bot: 316, len: 6, od: null, id_in: null, cum: 316, jointsText: '', grp: '', lenNom: true });
      assert.strictEqual(T[9].cum, 7594); assert.strictEqual(T[2].jointsText, '230 jts'); assert.strictEqual(T[4].jointsText, '2 jts');
      assert.strictEqual(plain(S.tally(A, 's4'))[0].top, 7700, 'a liner tally starts at its top'); assert.strictEqual(plain(S.tally(A, 's4'))[1].cum, 2480);
      const J = plain(S.tally(A, 's5', { joints: true }));
      assert.strictEqual(J.length, 10 + 230 + 2 + 2 + 6, 'joints expanded: 244 joints and 6 tools'); assert.strictEqual(J[0].j, 1); assert.strictEqual(J[9].j, 10); near(assert, J[9].bot, 310, 1e-9, 'tenth joint'); assert.strictEqual(J[10].id, 'r13');
      assert.deepStrictEqual(plain(S.tally(A, 's99')), []);
    },
  },
  {
    name: 'EN4 every PLACE case of the fixture: row list, string bottom, note codes and the rows TOOK / SLID / PUSHED name, error code; frozen input untouched; normal result; plain text',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), S = E.S, C = FX.PLACE.CASES;
      assert.ok(C.length >= 16, 'at least 16 cases'); assert.strictEqual(new Set(C.map((c) => c.id)).size, C.length, 'unique case ids');
      // schem-3 (2026-12-21, plan v2): the length edits of section 4.3 joined the placement rules
      [1, 2, 3, 4, 5, 6, 7, 8, 'move', 'bottom', 'delete', 'insert', 'update', 'order', 'error'].forEach((r) => assert.ok(C.some((c) => c.rule === r), 'a case for rule ' + r));
      ['fit', 'push'].forEach((m) => [1, 2, 3, 4, 5, 6].forEach((r) => assert.ok(C.some((c) => c.rule === r && c.mode === m), 'rule ' + r + ' in mode ' + m)));
      Object.keys(FX.PLACE.BASE).forEach((b) => { const M = baseModel(E, b); assert.deepStrictEqual(plain(S.normalize(M).fixes), [], 'base ' + b + ' is a normal model'); assert.strictEqual(canon(plain(S.normalize(M).M)), canon(M), 'base ' + b); });
      C.forEach((c) => {
        const { M, r, ids, unchanged } = runCase(E, c), w = c.id;
        assert.ok(unchanged, w + ': the input model is not changed');
        if (c.error) {
          assert.strictEqual(r.ok, false, w + ' is refused'); assert.strictEqual(r.error.code, c.error, w + ' code'); assert.ok(FX.CODES.opErrors.includes(r.error.code));
          plainText(assert, r.error.text, w); assert.strictEqual(r.M, undefined, w + ': no model on a refusal');
          if (c.cut) assert.deepStrictEqual(r.error.rows, c.cut.map((i) => ids[i]), w + ': the rows in the way');
          return;
        }
        assert.strictEqual(r.ok, true, w + ' succeeds: ' + JSON.stringify(r.error)); assert.deepStrictEqual(Object.keys(r), FX.SHAPE.opOk, w + ' result keys');
        const rows = rowsOf(r.M);
        assert.deepStrictEqual(rows.map((x) => x.kind), c.rows.map((x) => x[0]), w + ' row kinds');
        c.rows.forEach((x, i) => {
          if (x[1] !== null) near(assert, rows[i].len_ft, x[1], 1e-9, w + ' row ' + (i + 1) + ' length');
          assert.deepStrictEqual(rows[i].lens_ft, x[2], w + ' row ' + (i + 1) + ' measured joints');
          if (x[2]) assert.strictEqual(rows[i].count, x[2].length, w + ' joint count');
        });
        near(assert, S.depths(r.M).byString.s1.bot, c.bot, 1e-9, w + ' string bottom');
        assert.deepStrictEqual(codes(r.notes), c.notes.slice().sort(), w + ' note codes');
        // schem-3 (2026-12-21, plan v2 / D-p): a note is {code, text, ids, by_ft} with the keys of its code; ids are rows of the result
        const t0 = topsById(M), t1 = topsById(r.M);
        r.notes.forEach((n) => {
          assert.ok(FX.CODES.opNotes.includes(n.code), w + ' note code ' + n.code); plainText(assert, n.text, w + ' ' + n.code);
          assert.deepStrictEqual(Object.keys(n), ['code', 'text'].concat(FX.SHAPE.noteKeys[n.code]), w + ' ' + n.code + ' keys');
          (n.ids || []).forEach((id) => assert.ok(rows.some((x) => x.id === id), w + ' ' + n.code + ' names ' + id + ', a row of the result'));
          if ('by_ft' in n) assert.ok(Number.isFinite(n.by_ft), w + ' ' + n.code + ' by_ft');
          // the move a SLID / PUSHED note states is the move of every row it names that was there before
          if (n.code === 'SLID' || n.code === 'PUSHED') n.ids.forEach((id) => { if (id in t0) near(assert, t1[id] - t0[id], n.by_ft, 1e-9, w + ' ' + n.code + ' ' + id + ' moved by by_ft'); });
          if (n.code === 'TOOK') assert.ok(n.by_ft < 0 && n.ids.length === 1, w + ': TOOK names the one run that gave, by_ft < 0');
          if (n.code === 'SNAPPED' || n.code === 'OCCUPIED') { near(assert, t1[n.ids[0]] - c.md, n.by_ft, 1e-9, w + ' ' + n.code + ': achieved − asked'); assert.strictEqual(n.ids[0], r.sel[0], w + ': the placed row'); }
        });
        [['TOOK', 'took'], ['SLID', 'slid'], ['PUSHED', 'pushed']].forEach(([code, k]) => {
          const idx = new Set(); r.notes.filter((n) => n.code === code).forEach((n) => n.ids.forEach((id) => idx.add(rows.findIndex((x) => x.id === id))));
          if (c[k]) assert.deepStrictEqual(Array.from(idx).sort((a, b) => a - b), c[k], w + ': the rows ' + code + ' names');
          else assert.strictEqual(idx.size, 0, w + ': no ' + code);
        });
        isNormal(assert, E, r.M, w);
        if (c.op === 'placeAt' || c.op === 'moveTo') {
          assert.strictEqual(r.sel.length, 1, w + ' selects one row');
          const sel = rows.filter((x) => x.id === r.sel[0])[0]; assert.ok(sel, w + ': the selected row exists');
          assert.strictEqual(sel.kind, c.op === 'placeAt' ? c.item.kind : M.strings[0].rows[c.row].kind, w + ': it is the placed row');
          if (c.op === 'moveTo') assert.strictEqual(sel.id, ids[c.row], w + ': a moved row keeps its id');
        }
        if (c.placed) {
          const p = rows[c.placed.i];
          if (c.placed.lenNom) { assert.strictEqual(p.lenNom, true, w + ': a placeholder length is marked'); assert.ok(p.len_ft > 0 && p.len_ft === E.L.entry(p.kind).len_ft, w + ': the catalogue placeholder'); }
          (c.placed.blank || []).forEach((f) => assert.ok(!(f in p), w + ': ' + f + ' is not invented'));
          Object.keys(c.placed.has || {}).forEach((f) => assert.strictEqual(p[f], c.placed.has[f], w + ': ' + f + ' taken from S.pipe'));
        }
        // rows that were not touched keep their ids
        const keptIds = rows.map((x) => x.id).filter((id) => ids.includes(id)); assert.ok(keptIds.length >= Math.min(1, ids.length) || c.rows.length === 0, w + ': existing rows keep their ids');
      });
    },
  },
  {
    name: 'EN5 placement beyond the frozen cases: SNAPPED only when moved, freed length without a pipe neighbour, EPS, zero length, caller number format',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), S = E.S, nip = { kind: 'nipple', len_ft: 4 };
      // D-d: a depth exactly on a joint boundary inside a measured run splits there; nothing snapped
      // (schem-3, 2026-12-21: plan v2 — the general rule from there, so the run below the packer gives and the measured lower part slides)
      let r = plain(S.op.placeAt(freeze(baseModel(E, 'P5')), 's1', nip, 61));
      assert.deepStrictEqual(codes(r.notes), ['SLID', 'TOOK']); assert.deepStrictEqual(rowsOf(r.M).map((x) => x.lens_ft), [[30, 31], undefined, [29, 30.5], undefined, undefined]);
      // EPS: just inside the edge of a tool is the boundary, just beyond EPS is inside (rule 6)
      r = plain(S.op.placeAt(freeze(baseModel(E, 'P1')), 's1', nip, 1000 + 5e-7)); assert.deepStrictEqual(kinds(r.M), ['tubing', 'nipple', 'packer', 'tubing'], 'within EPS of the packer top: above it');
      // (schem-3, 2026-12-21: plan v2 — Keep depths, the run below gives the 4 ft: TOOK)
      r = plain(S.op.placeAt(freeze(baseModel(E, 'P1')), 's1', nip, 1000 + 1e-5)); assert.deepStrictEqual(kinds(r.M), ['tubing', 'packer', 'nipple', 'tubing'], 'beyond EPS: inside the packer, so below it'); assert.deepStrictEqual(codes(r.notes), ['OCCUPIED', 'TOOK']);
      // asked and achieved depth are both in the OCCUPIED text (plan v2 section 4.3)
      assert.ok(/1,000\.00 ft/.test(r.notes[0].text) && /1,010\.00 ft/.test(r.notes[0].text), 'both depths: ' + r.notes[0].text);
      r = plain(S.op.placeAt(freeze(baseModel(E, 'P1')), 's1', nip, 1500 + 5e-7)); assert.deepStrictEqual(codes(r.notes), ['PUSHED'], 'within EPS of the bottom is the bottom, not an extension');
      r = plain(S.op.placeAt(freeze(baseModel(E, 'P1')), 's1', nip, 1500 + 1e-5)); assert.deepStrictEqual(codes(r.notes), ['EXTENDED']);
      // a zero-length item moves nothing and says nothing
      r = plain(S.op.placeAt(freeze(baseModel(E, 'P1')), 's1', { kind: 'nipple', len_ft: 0 }, 1000)); assert.deepStrictEqual(r.notes, []); assert.deepStrictEqual(lens(r.M), [1000, 0, 10, 490]);
      // D-f: the freed length with no pipe next to the row goes to the nearest pipe run below, then above; with no pipe at all the gap closes
      const stack = baseModel(E, 'P7'); stack.strings[0].rows.splice(1, 0, { id: 'r9', kind: 'xover', name: 'Crossover', len_ft: 2 }); stack.next = 10; freeze(stack);   // tubing 100, xover 2, packer 10, nipple 4, tubing 86
      r = plain(S.op.deleteRows(stack, 's1', ['r3'], { keepDepths: true }));
      assert.deepStrictEqual(lens(r.M), [100, 2, 4, 96], 'the run below takes the 10; the nipple between moves up'); near(assert, S.depths(r.M).byString.s1.bot, 202, 1e-9, 'the string bottom stays');
      r = plain(S.op.moveTo(stack, 's1', 'r3', 160)); assert.deepStrictEqual(kinds(r.M), ['tubing', 'xover', 'nipple', 'tubing', 'packer', 'tubing']); near(assert, S.depths(r.M).byString.s1.bot, 202, 1e-9, 'a move keeps the string length');
      near(assert, S.depths(r.M).byString.s1.rows[4].top, 160, 1e-9, 'the packer top is at the asked depth');
      const tools = plain(S.blank()); tools.strings.push({ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: Object.assign({}, BLANK_PIPE), hole_in: null, toc_ft: null,
        rows: [{ id: 'r2', kind: 'xover', name: 'Crossover', len_ft: 2 }, { id: 'r3', kind: 'packer', name: 'Production packer', len_ft: 10 }, { id: 'r4', kind: 'nipple', name: 'Landing nipple', len_ft: 4 }] }); tools.next = 5; freeze(tools);
      r = plain(S.op.deleteRows(tools, 's1', ['r3'], { keepDepths: true })); assert.deepStrictEqual(lens(r.M), [2, 4], 'no pipe run anywhere: the gap closes');
      r = plain(S.op.moveTo(tools, 's1', 'r2', 14)); assert.ok(r.ok); assert.deepStrictEqual(kinds(r.M), ['packer', 'nipple', 'xover']);
      // moveTo refusals leave nothing half done
      // 2026-12-21 wave-0 review: a run of pipe is not moved to a depth (BAD_KIND, EN12), so OUT_ABOVE is shown with a tool on P8
      const p8 = plain(S.op.placeAt(freeze(baseModel(E, 'P8')), 's1', nip, 5500)); assert.strictEqual(S.op.moveTo(freeze(p8.M), 's1', p8.sel[0], 100).error.code, 'OUT_ABOVE');
      assert.strictEqual(S.op.moveTo(stack, 's1', 'r3', NaN).error.code, 'BAD_DEPTH');
      assert.strictEqual(S.op.moveTo(stack, 's9', 'r3', 10).error.code, 'NO_STRING');
      // (schem-3, 2026-12-21: plan v2 section 4.3 — moveTo is deleteRows (fit) then placeAt (fit) whatever the mode, D-r; was [400, 10, 1100] PUSHED)
      r = plain(S.op.moveTo(freeze(baseModel(E, 'P1')), 's1', 'r3', 400, { mode: 'push' })); assert.deepStrictEqual(lens(r.M), [400, 10, 1090]); assert.ok(!codes(r.notes).includes('PUSHED'), 'a move keeps the string length');
      // message numbers go through the caller's format (opts.fmt), so the page prints them in display units
      const fmt = { depth: (v) => 'D[' + v + ']', len: (v) => 'L[' + v + ']' };
      r = plain(S.op.placeAt(freeze(baseModel(E, 'P1')), 's1', nip, 1600, { fmt })); assert.ok(/L\[100\]/.test(r.notes[0].text) && /D\[1600\]/.test(r.notes[0].text), r.notes[0].text);
      r = plain(S.op.placeAt(freeze(baseModel(E, 'P8')), 's1', nip, 4000, { fmt })); assert.ok(/D\[4000\]/.test(r.error.text) && /D\[5000\]/.test(r.error.text), r.error.text);
      r = plain(S.op.setBottom(freeze(baseModel(E, 'P1')), 's1', 900, { fmt })); assert.ok(/D\[900\]/.test(r.error.text) && /Production packer/.test(r.error.text), r.error.text);
      // setBottom: an empty string gets its first run; above the top is refused
      // (schem-3, 2026-12-21: plan v2 / D-g — measured joints never give length, so a bottom inside the only, measured run is WOULD_CUT;
      // the wave-0 engine snapped it to a joint end)
      r = plain(S.op.setBottom(freeze(baseModel(E, 'P9')), 's1', 40)); assert.strictEqual(r.error.code, 'WOULD_CUT'); assert.deepStrictEqual(r.error.rows, ['r2'], 'the measured run is in the way');
      r = plain(S.op.setBottom(freeze(baseModel(E, 'P9')), 's1', 100)); assert.deepStrictEqual(lens(r.M), [61, 39], 'lengthening adds a run after a measured one'); assert.deepStrictEqual(r.notes, []);
      r = plain(S.op.setBottom(freeze(baseModel(E, 'P3')), 's1', 3000)); assert.deepStrictEqual(lens(r.M), [3000]); assert.strictEqual(rowsOf(r.M)[0].count, 100);
      assert.strictEqual(S.op.setBottom(freeze(baseModel(E, 'P8')), 's1', 4000).error.code, 'BAD_DEPTH'); assert.strictEqual(S.op.setBottom(freeze(baseModel(E, 'P4')), 's1', 500).error.code, 'NO_PIPE');
      r = plain(S.op.setBottom(freeze(baseModel(E, 'P1')), 's1', 1500)); assert.ok(r.ok && r.notes.length === 0); assert.deepStrictEqual(lens(r.M), [1000, 10, 490], 'the same bottom changes nothing');
      r = plain(S.op.setBottom(freeze(baseModel(E, 'P4')), 's1', 4)); assert.strictEqual(r.error.code, 'WOULD_CUT', 'a string of tools only cannot be trimmed');
    },
  },
  {
    name: 'EN6 2500 m exact: typed metres → placeAt → depth roll-up → display text without residue; tools stay on their round metres after ten placements',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), S = E.S, F = E.F;
      let r = S.op.addString(S.blank(), { role: 'tubing', pipe: { kind: 'tubing', od_in: 2.875, id_in: 2.441, wt_ppf: 6.5, jt_ft: 9.5 / 0.3048 } }); const sid = r.sel[0];
      r = S.op.setBottom(r.M, sid, F.qty('3000 m', 'length').v);
      const md = F.qty('2500 m', 'length').v; assert.strictEqual(md, 2500 / 0.3048, 'stored as 2500 / 0.3048 ft');
      r = S.op.placeAt(r.M, sid, { kind: 'packer' }, md);
      const top = S.depths(r.M).byString[sid].rows.filter((x) => x.id === r.sel[0])[0].top;
      assert.strictEqual(top, 2500 / 0.3048, 'the roll-up gives the same double back'); assert.strictEqual(F.depth(top), '2,500.00 m'); assert.strictEqual(F.cellText(top, 'length'), '2500');
      assert.ok(/2,500\.00 m/.test(r.notes.filter((n) => n.code === 'SPLIT')[0].text), 'the note prints the depth in metres'); assert.ok(!/\bft\b/.test(r.notes.map((n) => n.text).join(' ')), 'no feet in Metric text');
      near(assert, S.depths(r.M).stringBot, 3000 / 0.3048, 1e-9, 'fit: the bottom stays at 3000 m');
      // ten more tools on round metres, in any order: each one lands exactly, every earlier one keeps its metre
      let M = r.M; const want = { 2500: r.sel[0] };
      [100, 2900, 1250, 2000, 50, 2750, 1500, 600, 2250, 2990].forEach((m, k) => {
        const x = S.op.placeAt(M, sid, { kind: k % 2 ? 'nipple' : 'sleeve' }, F.fromDisp(m, 'length')); assert.ok(x.ok, 'place at ' + m + ' m'); M = x.M; want[m] = x.sel[0];
      });
      const rows = S.depths(M).byString[sid].rows;
      Object.keys(want).forEach((m) => { const row = rows.filter((x) => x.id === want[m])[0]; near(assert, row.top, +m / 0.3048, 1e-9, m + ' m'); assert.strictEqual(F.depth(row.top), F.fmt(+m, 2, 2) + ' m', m + ' m shows back as typed'); });
      near(assert, S.depths(M).stringBot, 3000 / 0.3048, 1e-9, 'the string bottom after eleven fit placements');
      // the fixed metric well: every tool top prints as a round number of metres
      const B = well('wellB'), DB = S.depths(B).byString.s5.rows;
      assert.deepStrictEqual([1, 3, 5, 7, 9].map((i) => F.depth(DB[i].top)), ['50.00 m', '2,400.00 m', '2,440.00 m', '2,470.00 m', '2,480.00 m']);
    },
  },
  {
    name: 'EN7 row operations: insertRow / appendRow / moveBy / duplicate / updateRow / addJoints / group / ungroup / insertAssembly and their refusals',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), S = E.S, op = S.op, P1 = freeze(baseModel(E, 'P1'));
      // (schem-3, 2026-12-21: plan v2 — insertRow follows the rule in the given mode: push = a tally edit, fit = the run below gives)
      let r = plain(op.insertRow(P1, 's1', 1, { kind: 'sleeve', len_ft: 5 }, { mode: 'push' })); assert.deepStrictEqual(kinds(r.M), ['tubing', 'sleeve', 'packer', 'tubing']); assert.deepStrictEqual(lens(r.M), [1000, 5, 10, 490], 'a tally edit: lengths are the truth');
      // 2026-12-21 wave-0 review: the rows below moved, and that is said in one PUSHED note (fixture D-a)
      assert.deepStrictEqual(codes(r.notes), ['PUSHED']); assert.strictEqual(rowsOf(r.M)[1].id, r.sel[0]); isNormal(assert, E, r.M, 'insertRow');
      r = plain(op.insertRow(P1, 's1', 1, { kind: 'sleeve', len_ft: 5 })); assert.deepStrictEqual(lens(r.M), [1000, 5, 10, 485], 'Keep depths by default (view.keep)'); assert.deepStrictEqual(codes(r.notes), ['SLID', 'TOOK']);
      // (schem-3: the string gets longer at its end, said in a PUSHED note without rows, D-a)
      r = plain(op.appendRow(P1, 's1', { kind: 'guide' })); assert.deepStrictEqual(kinds(r.M), ['tubing', 'packer', 'tubing', 'guide']); assert.deepStrictEqual(codes(r.notes), ['NOMINAL_LEN', 'PUSHED']); assert.strictEqual(rowsOf(r.M)[3].lenNom, true);
      assert.deepStrictEqual(r.notes.filter((n) => n.code === 'NOMINAL_LEN')[0].ids, [r.sel[0]], 'the placeholder note names its row');
      r = plain(op.appendRow(P1, 's1', 'nipple')); assert.strictEqual(rowsOf(r.M)[3].kind, 'nipple', 'an item may be just a kind');
      assert.strictEqual(op.insertRow(P1, 's1', 9, { kind: 'sleeve' }).error.code, 'BAD_ORDER'); assert.strictEqual(op.insertRow(P1, 's1', 1.5, { kind: 'sleeve' }).error.code, 'BAD_ORDER');
      assert.strictEqual(op.insertRow(P1, 's1', 0, { kind: 'no kind!' }).error.code, 'BAD_KIND'); assert.strictEqual(op.appendRow(P1, 's7', { kind: 'sleeve' }).error.code, 'NO_STRING');
      assert.strictEqual(op.appendRow(P1, 's1', { kind: 'sleeve', od_in: -3 }).error.code, 'BAD_LEN'); assert.strictEqual(op.appendRow(P1, 's1', { kind: 'tubing', lens_ft: [30, 0] }).error.code, 'BAD_LEN');
      r = plain(op.appendRow(P1, 's1', { kind: 'gizmo', len_ft: 3, name: 'Special tool' })); assert.strictEqual(rowsOf(r.M)[3].kind, 'gizmo', 'an unknown kind is kept'); assert.strictEqual(S.stats(r.M).tools, 2);
      // moveBy: one place at a time, stops at the ends, equal runs that meet merge
      r = plain(op.moveBy(P1, 's1', ['r3'], 1)); assert.deepStrictEqual(kinds(r.M), ['tubing', 'packer']); assert.deepStrictEqual(lens(r.M), [1490, 10]); assert.deepStrictEqual(codes(r.notes), ['MERGED']); assert.deepStrictEqual(r.sel, ['r3']);
      r = plain(op.moveBy(P1, 's1', ['r3'], -5)); assert.deepStrictEqual(kinds(r.M), ['packer', 'tubing']); assert.deepStrictEqual(lens(r.M), [10, 1490]);
      const P7 = freeze(baseModel(E, 'P7')); r = plain(op.moveBy(P7, 's1', ['r3', 'r4'], 1)); assert.deepStrictEqual(kinds(r.M), ['tubing', 'packer', 'nipple'], 'a block of two moves together below the last run, which then merges'); assert.deepStrictEqual(lens(r.M), [186, 10, 4]);
      assert.strictEqual(op.moveBy(P1, 's1', ['r9'], 1).error.code, 'NO_ROW'); assert.strictEqual(op.moveBy(P1, 's1', [], 1).error.code, 'NO_ROW'); assert.strictEqual(op.moveBy(P1, 's1', ['r3'], 0.5).error.code, 'BAD_ORDER');
      // duplicate: copies after the last picked row with new ids; a serial number is not copied
      let M = plain(op.updateRow(P1, 's1', 'r3', { serial: 'SN-1', partNo: 'P-7', note: 'tested' }).M); freeze(M);
      r = plain(op.duplicate(M, 's1', ['r3'])); assert.deepStrictEqual(kinds(r.M), ['tubing', 'packer', 'packer', 'tubing']); const cp = rowsOf(r.M)[2];
      assert.strictEqual(cp.id, r.sel[0]); assert.notStrictEqual(cp.id, 'r3'); assert.strictEqual(cp.partNo, 'P-7'); assert.strictEqual(cp.note, 'tested'); assert.ok(!('serial' in cp), 'a serial number is unique'); assert.strictEqual(rowsOf(r.M)[1].serial, 'SN-1');
      // (schem-3, 2026-12-21: nothing below the copy can give, so the string gets longer: PUSHED without rows, D-a)
      r = plain(op.duplicate(P1, 's1', ['r4'])); assert.deepStrictEqual(lens(r.M), [1000, 10, 980], 'a copied pipe run merges with its twin (rule 8)'); assert.deepStrictEqual(codes(r.notes), ['MERGED', 'PUSHED']); assert.deepStrictEqual(r.sel, ['r4']);
      assert.strictEqual(op.duplicate(P1, 's1', ['zz']).error.code, 'NO_ROW');
      // updateRow: fields set and cleared, a real length clears the placeholder mark, joints and lengths follow each other
      r = plain(op.updateRow(P1, 's1', 'r3', { len_ft: 12.5, rating_psi: 5000, od_in: 8.25, name: 'Packer A', barrier: 'P', state: 'set' }));
      // (schem-3, 2026-12-21: plan v2 — Keep depths: the run below gives the 2.5 ft; was [1000, 12.5, 490])
      assert.deepStrictEqual(rowsOf(r.M)[1], { id: 'r3', kind: 'packer', name: 'Packer A', len_ft: 12.5, od_in: 8.25, rating_psi: 5000, state: 'set', barrier: 'P' }); assert.deepStrictEqual(lens(r.M), [1000, 12.5, 487.5]);
      r = plain(op.updateRow(freeze(r.M), 's1', 'r3', { rating_psi: null, od_in: '', state: null, barrier: '', name: '' })); assert.deepStrictEqual(rowsOf(r.M)[1], { id: 'r3', kind: 'packer', name: 'Production packer', len_ft: 12.5 }, 'empty fields are omitted; an empty name falls back');
      const nom = freeze(plain(op.appendRow(P1, 's1', { kind: 'guide' }).M)), gid = rowsOf(nom)[3].id;
      assert.ok(!('lenNom' in rowsOf(plain(op.updateRow(nom, 's1', gid, { len_ft: 1.8 }).M))[3]), 'an entered length is no placeholder'); assert.strictEqual(rowsOf(plain(op.updateRow(nom, 's1', gid, { note: 'x' }).M))[3].lenNom, true);
      r = plain(op.updateRow(P1, 's1', 'r4', { count: 20 })); assert.deepStrictEqual(lens(r.M), [1000, 10, 600], '20 joints of 30 ft'); assert.strictEqual(rowsOf(r.M)[2].count, 20);
      r = plain(op.updateRow(P1, 's1', 'r4', { len_ft: 95 })); assert.strictEqual(rowsOf(r.M)[2].count, 3, 'the joint count follows the length (95 / 30)');
      r = plain(op.updateRow(P1, 's1', 'r4', { lens_ft: [31, 30.5, 29] })); assert.deepStrictEqual(lens(r.M), [1000, 10, 90.5]); assert.strictEqual(rowsOf(r.M)[2].count, 3);
      assert.strictEqual(op.updateRow(freeze(r.M), 's1', 'r4', { len_ft: 100 }).error.code, 'BAD_LEN', 'measured joints define the length');
      r = plain(op.updateRow(freeze(r.M), 's1', 'r4', { lens_ft: [] })); assert.ok(!('lens_ft' in rowsOf(r.M)[2]) && lens(r.M)[2] === 90.5, 'clearing the joints keeps the length');
      r = plain(op.updateRow(P1, 's1', 'r4', { grade: 'P110' })); assert.deepStrictEqual(lens(r.M), [1000, 10, 490]); r = plain(op.updateRow(freeze(r.M), 's1', 'r4', { grade: 'L80' })); assert.deepStrictEqual(lens(r.M), [1000, 10, 490], 'not adjacent: no merge');
      [[{ len_ft: -1 }, 'BAD_LEN'], [{ len_ft: 'x' }, 'BAD_LEN'], [{ count: 2.5 }, 'BAD_LEN'], [{ id_in: 0 }, 'BAD_LEN'], [{ kind: '' }, 'BAD_KIND'], [null, 'BAD_KIND']].forEach(([p, code]) => assert.strictEqual(op.updateRow(P1, 's1', 'r3', p).error.code, code, JSON.stringify(p)));
      assert.strictEqual(op.updateRow(P1, 's1', 'r99', { note: 'x' }).error.code, 'NO_ROW'); assert.strictEqual(plain(op.updateRow(P1, 's1', 'r3', { id: 'r77' }).M).strings[0].rows[1].id, 'r3', 'an id never changes');
      // addJoints: n joints of S.pipe (or measured ones) below / above a row; equal runs merge
      // (schem-3, 2026-12-21: plan v2 — addJoints follows the rule: in push the joints are added, in fit the run below gives them, so the
      // same pipe next to the same pipe changes nothing (PL-81, PL-82); was [1000, 10, 580] / [1000, 60, 10, 490] / [1030, 10, 490] by default)
      r = plain(op.addJoints(P1, 's1', 'r3', 'below', 3, undefined, { mode: 'push' })); assert.deepStrictEqual(lens(r.M), [1000, 10, 580], '3 × 30 ft joined the run below'); assert.deepStrictEqual(codes(r.notes), ['MERGED', 'PUSHED']);
      r = plain(op.addJoints(P1, 's1', 'r3', 'above', 2, { grade: 'P110' })); assert.deepStrictEqual(lens(r.M), [1000, 60, 10, 430]); assert.strictEqual(rowsOf(r.M)[1].grade, 'P110'); assert.strictEqual(rowsOf(r.M)[1].count, 2);
      r = plain(op.addJoints(P1, 's1', null, 'below', 1, { lens_ft: [31.2, 30.8] })); assert.deepStrictEqual(rowsOf(r.M)[3].lens_ft, [31.2, 30.8]); assert.strictEqual(lens(r.M)[3], 62);
      r = plain(op.addJoints(P1, 's1', null, 'above', 1)); assert.deepStrictEqual(lens(r.M), [1000, 10, 490], 'fit: the 30 ft come out of the run below and the two merge');
      r = plain(op.addJoints(P1, 's1', null, 'above', 1, undefined, { mode: 'push' })); assert.deepStrictEqual(lens(r.M), [1030, 10, 490]);
      r = plain(op.appendRow(P1, 's1', { kind: 'tubing', len_ft: 300, od_in: 2.875 }));
      assert.deepStrictEqual(rowsOf(r.M)[3], { id: rowsOf(r.M)[3].id, kind: 'tubing', name: 'Tubing', len_ft: 300, od_in: 2.875, jt_ft: 30, grade: 'L80', count: 10 }, 'a run of another size takes the grade and joint length of S.pipe, never its bore or weight (rule 7)');
      assert.strictEqual(op.addJoints(P1, 's1', 'r3', 'below', 0).error.code, 'BAD_LEN'); assert.strictEqual(op.addJoints(P1, 's1', 'r8', 'below', 2).error.code, 'NO_ROW');
      assert.strictEqual(op.addJoints(freeze(baseModel(E, 'P4')), 's1', null, 'below', 2).error.code, 'NO_PIPE');
      // groups
      r = plain(op.group(P1, 's1', ['r3', 'r4'], 'lower')); assert.deepStrictEqual(rowsOf(r.M).map((x) => x.grp), [undefined, 'lower', 'lower']);
      const G = freeze(r.M); r = plain(op.ungroup(G, 's1', 'lower')); assert.deepStrictEqual(rowsOf(r.M).map((x) => x.grp), [undefined, undefined, undefined]); assert.deepStrictEqual(r.sel, ['r3', 'r4']);
      r = plain(op.group(P1, 's1', ['r3'])); assert.ok(/^g\d+$/.test(rowsOf(r.M)[1].grp), 'a tag is made when none is given'); assert.strictEqual(op.ungroup(P1, 's1', 'nope').error.code, 'NO_ROW');
      assert.strictEqual(plain(op.deleteRows(G, 's1', ['r3'], { keepDepths: true }).M).strings[0].rows.length, 2, 'a grouped run does not merge with an ungrouped one (D-e)');
      // insertAssembly: rows in order as one group, one placeholder note
      r = plain(op.insertAssembly(P1, 's1', 2, [{ kind: 'nipple' }, { kind: 'pup', len_ft: 6 }, { kind: 'guide' }], 'tail'));
      assert.deepStrictEqual(kinds(r.M), ['tubing', 'packer', 'nipple', 'pup', 'guide', 'tubing']); assert.deepStrictEqual(rowsOf(r.M).slice(2, 5).map((x) => x.grp), ['tail', 'tail', 'tail']); assert.strictEqual(r.sel.length, 3);
      assert.strictEqual(r.notes.filter((n) => n.code === 'NOMINAL_LEN').length, 1); assert.strictEqual(op.insertAssembly(P1, 's1', 2, [], 'x').error.code, 'BAD_KIND'); assert.strictEqual(op.insertAssembly(P1, 's1', 7, [{ kind: 'pup' }], 'x').error.code, 'BAD_ORDER');
      // deleteRows refusals
      assert.strictEqual(op.deleteRows(P1, 's1', ['r3', 'nope']).error.code, 'NO_ROW'); assert.strictEqual(op.deleteRows(P1, 's1', []).error.code, 'NO_ROW');
      r = plain(op.deleteRows(P1, 's1', ['r2', 'r3', 'r4'])); assert.deepStrictEqual(rowsOf(r.M), [], 'every row can go');
      assert.strictEqual(canon(P1), canon(baseModel(E, 'P1')), 'the frozen input was never changed');
    },
  },
  {
    name: 'EN8 strings and lists: casing stays outer → inner, string edits, open hole, perforations, plugs, formations, marks, lines, settings and refusals',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), S = E.S, op = S.op;
      const csg = (od, id, wt, kind, bot, extra) => Object.assign({ role: 'casing', kind, pipe: { kind: 'casing', od_in: od, id_in: id, wt_ppf: wt, jt_ft: 40 }, bot_ft: bot }, extra || {});
      let r = op.addString(S.blank(), csg(9.625, 8.681, 47, 'production', 8000)), M = r.M; assert.ok(r.ok); const prod = r.sel[0];
      r = op.addString(M, { role: 'tubing', pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, jt_ft: 31 }, bot_ft: 7500 }); M = r.M; const tub = r.sel[0];
      r = op.addString(M, csg(20, 19.124, 94, 'conductor', 320, { hole_in: 26, toc_ft: 0 })); M = r.M; const cond = r.sel[0];
      r = op.addString(M, csg(13.375, 12.415, 68, 'surface', 2000)); M = r.M; const surf = r.sel[0];
      assert.deepStrictEqual(plain(M).strings.map((s) => s.id), [cond, surf, prod, tub], 'casing outer → inner, then the tubing, whatever the order they were added in');
      assert.deepStrictEqual(plain(M).strings.map((s) => s.name), ['Conductor', 'Surface casing', 'Production casing', 'Tubing'], 'default names');
      assert.deepStrictEqual(Object.keys(plain(M).strings[0]), FX.SHAPE.string); assert.deepStrictEqual(Object.keys(plain(M).strings[0].pipe), FX.SHAPE.pipe);
      assert.strictEqual(plain(M).strings[0].hole_in, 26); assert.strictEqual(plain(M).strings[3].hole_in, null, 'hole and cement are casing fields');
      assert.deepStrictEqual(plain(M).strings[2].rows.map((x) => [x.len_ft, x.count]), [[8000, 200]]);
      r = op.addString(M, { role: 'casing', kind: 'liner', name: 'Liner', top_ft: 7700, pipe: { kind: 'liner', od_in: 7, id_in: 6.184, wt_ppf: 29, jt_ft: 40 }, bot_ft: 10200, toc_ft: 7700, hole_in: 8.5 }); M = r.M; const liner = r.sel[0];
      assert.deepStrictEqual(plain(M).strings.map((s) => s.id), [cond, surf, prod, liner, tub]); near(assert, S.depths(M).deepestShoe, 10200, 1e-9, 'deepest shoe');
      [[{ role: 'riser' }, 'BAD_KIND'], [{ role: 'casing', kind: 'tubing' }, 'BAD_KIND'], [{ role: 'tubing', top_ft: -5 }, 'BAD_DEPTH'], [{ role: 'tubing', pipe: { kind: 'tubing', od_in: -1 } }, 'BAD_LEN'],
        [{ role: 'tubing', pipe: { kind: 'tubing' }, top_ft: 500, bot_ft: 400 }, 'BAD_ORDER'], [{ role: 'tubing', bot_ft: 400 }, 'NO_PIPE'], [null, 'BAD_KIND']].forEach(([spec, code]) => assert.strictEqual(op.addString(M, spec).error.code, code, JSON.stringify(spec)));
      freeze(M = plain(M));
      // updateString / removeString
      r = plain(op.updateString(M, tub, { name: 'Test string', kind: 'work', pipe: { grade: 'L80' } })); let s = r.M.strings[4];
      assert.strictEqual(s.name, 'Test string'); assert.strictEqual(s.kind, 'work'); assert.strictEqual(s.pipe.grade, 'L80'); assert.strictEqual(s.pipe.od_in, 3.5, 'a pipe patch merges');
      assert.strictEqual(op.updateString(M, tub, { role: 'casing' }).error.code, 'BAD_KIND'); assert.strictEqual(op.updateString(M, tub, { kind: 'liner' }).error.code, 'BAD_KIND'); assert.strictEqual(op.updateString(M, 'sX', { name: 'x' }).error.code, 'NO_STRING');
      assert.strictEqual(op.updateString(M, prod, { toc_ft: -1 }).error.code, 'BAD_DEPTH'); assert.strictEqual(plain(op.updateString(M, prod, { toc_ft: 5500, hole_in: 12.25 }).M).strings[2].toc_ft, 5500);
      r = plain(op.updateString(M, liner, { pipe: { od_in: 16 } })); assert.deepStrictEqual(r.M.strings.map((x) => x.id), [cond, liner, surf, prod, tub], 'a changed OD re-sorts the casing');
      // lines follow their string
      const pk = plain(op.placeAt(M, tub, { kind: 'sssv' }, 300)); let L1 = op.addLine(freeze(pk.M), { kind: 'hyd', sid: tub, toRow: pk.sel[0], name: 'Control line' }); assert.ok(L1.ok);
      assert.deepStrictEqual(Object.keys(plain(L1.M).lines[0]), FX.SHAPE.line); assert.deepStrictEqual(plain(L1.M).lines[0], { id: L1.sel[0], kind: 'hyd', name: 'Control line', sid: tub, toRow: pk.sel[0], side: 'L', clamp: 'cross', ch: 1 });
      const WL = freeze(plain(L1.M));
      [[{ kind: 'rope', sid: tub, toRow: pk.sel[0] }, 'BAD_KIND'], [{ kind: 'hyd', sid: 'sX', toRow: pk.sel[0] }, 'NO_STRING'], [{ kind: 'hyd', sid: tub, toRow: 'rX' }, 'NO_ROW'], [{ kind: 'hyd', sid: tub, toRow: pk.sel[0], side: 'X' }, 'BAD_KIND'],
        [{ kind: 'hyd', sid: tub, toRow: pk.sel[0], ch: 0 }, 'BAD_LEN']].forEach(([spec, code]) => assert.strictEqual(op.addLine(WL, spec).error.code, code, JSON.stringify(spec)));
      assert.strictEqual(plain(op.updateLine(WL, L1.sel[0], { side: 'R', clamp: 'mid', ch: 2 }).M).lines[0].side, 'R'); assert.strictEqual(op.updateLine(WL, 'l99', { side: 'R' }).error.code, 'NO_ROW');
      assert.deepStrictEqual(plain(op.removeLine(WL, L1.sel[0]).M).lines, []); assert.strictEqual(op.removeLine(WL, 'l99').error.code, 'NO_ROW');
      assert.deepStrictEqual(plain(op.deleteRows(WL, tub, [pk.sel[0]]).M).lines, [], 'a line whose row is deleted goes with it');
      r = plain(op.removeString(WL, tub)); assert.deepStrictEqual(r.M.strings.map((x) => x.id), [cond, surf, prod, liner]); assert.deepStrictEqual(r.M.lines, [], 'the lines of a removed string go with it'); assert.strictEqual(op.removeString(WL, 'sX').error.code, 'NO_STRING');
      // open hole
      r = plain(op.setOpenHole(M, { dia_in: 6, td_ft: 10400 })); assert.deepStrictEqual(r.M.openHole, { dia_in: 6, td_ft: 10400 }); near(assert, S.depths(r.M).td, 10400, 0, 'td');
      assert.strictEqual(plain(op.setOpenHole(freeze(r.M), null).M).openHole, null); assert.strictEqual(op.setOpenHole(M, { dia_in: 6 }).error.code, 'BAD_DEPTH'); assert.strictEqual(op.setOpenHole(M, { dia_in: -6, td_ft: 100 }).error.code, 'BAD_LEN');
      assert.deepStrictEqual(plain(op.setOpenHole(M, { td_ft: 9000 }).M).openHole, { dia_in: null, td_ft: 9000 }, 'the hole size may stay blank');
      // perforations: sorted by depth, same-status overlap refused, a squeezed and an open interval may share depths
      r = op.addPerf(M, { top_ft: 9900, bot_ft: 9950 }); let W = r.M; const p1 = r.sel[0];
      r = op.addPerf(W, { top_ft: 9800, bot_ft: 9850, spf: 6, phase: 60, name: 'Upper' }); W = r.M; const p2 = r.sel[0];
      assert.deepStrictEqual(plain(W).perfs.map((p) => p.id), [p2, p1], 'sorted by top'); assert.deepStrictEqual(Object.keys(plain(W).perfs[0]), FX.SHAPE.perf);
      assert.deepStrictEqual(plain(W).perfs[1], { id: p1, top_ft: 9900, bot_ft: 9950, spf: null, phase: null, status: 'open', name: '' });
      W = freeze(plain(W));
      [[{ top_ft: 9840, bot_ft: 9870 }, 'OVERLAP'], [{ top_ft: 9900, bot_ft: 9900 }, 'BAD_ORDER'], [{ top_ft: 9960, bot_ft: 9950 }, 'BAD_ORDER'], [{ top_ft: -1, bot_ft: 5 }, 'BAD_DEPTH'], [{ top_ft: 1, bot_ft: 'x' }, 'BAD_DEPTH'],
        [{ top_ft: 1, bot_ft: 2, status: 'shot' }, 'BAD_KIND']].forEach(([spec, code]) => assert.strictEqual(op.addPerf(W, spec).error.code, code, JSON.stringify(spec)));
      assert.ok(op.addPerf(W, { top_ft: 9840, bot_ft: 9870, status: 'squeezed' }).ok, 'a squeezed interval may overlap an open one'); assert.ok(op.addPerf(W, { top_ft: 9850, bot_ft: 9900 }).ok, 'touching is not overlapping');
      assert.strictEqual(plain(op.updatePerf(W, p1, { status: 'squeezed', bot_ft: 9960 }).M).perfs[1].bot_ft, 9960); assert.strictEqual(op.updatePerf(W, p1, { top_ft: 9820 }).error.code, 'OVERLAP'); assert.strictEqual(op.updatePerf(W, 'p0', {}).error.code, 'NO_ROW');
      assert.deepStrictEqual(plain(op.removePerf(W, p2).M).perfs.map((p) => p.id), [p1]); assert.strictEqual(op.removePerf(W, 'p0').error.code, 'NO_ROW');
      // plugs, formations, marks
      r = op.addPlug(M, { kind: 'cement', top_ft: 10000, bot_ft: 10100, name: 'Plug 1' }); assert.deepStrictEqual(plain(r.M).plugs[0], { id: r.sel[0], kind: 'cement', top_ft: 10000, bot_ft: 10100, name: 'Plug 1', note: '' });
      assert.deepStrictEqual(Object.keys(plain(r.M).plugs[0]), FX.SHAPE.plug); assert.ok(/^k\d+$/.test(r.sel[0]), 'plug ids start with k');
      assert.strictEqual(plain(op.addPlug(M, { kind: 'pbtd', top_ft: 10150 }).M).plugs[0].bot_ft, null); assert.strictEqual(op.addPlug(M, { kind: 'cork', top_ft: 1 }).error.code, 'BAD_KIND'); assert.strictEqual(op.addPlug(M, { kind: 'bridge', top_ft: 5, bot_ft: 4 }).error.code, 'BAD_ORDER');
      assert.strictEqual(plain(op.updatePlug(freeze(plain(r.M)), r.sel[0], { kind: 'bridge', bot_ft: null }).M).plugs[0].kind, 'bridge'); assert.deepStrictEqual(plain(op.removePlug(freeze(plain(r.M)), r.sel[0]).M).plugs, []);
      r = op.addForm(M, { name: 'Example sand', top_ft: 9820, rock: 'sand' }); W = op.addForm(r.M, { name: 'Cap shale', top_ft: 9400, rock: 'shale' }).M;
      assert.deepStrictEqual(plain(W).forms.map((f) => f.name), ['Cap shale', 'Example sand']); assert.deepStrictEqual(Object.keys(plain(W).forms[0]), FX.SHAPE.form); assert.ok(/^f\d+$/.test(plain(W).forms[0].id));
      assert.strictEqual(op.addForm(freeze(plain(W)), { name: 'Twin', top_ft: 9400 }).error.code, 'OVERLAP'); assert.strictEqual(op.addForm(M, { name: 'x', top_ft: NaN }).error.code, 'BAD_DEPTH'); assert.strictEqual(plain(op.addForm(M, { top_ft: 5 }).M).forms[0].name, 'Formation');
      assert.strictEqual(plain(op.updateForm(freeze(plain(W)), plain(W).forms[0].id, { bot_ft: 9600 }).M).forms[0].bot_ft, 9600); assert.strictEqual(plain(op.removeForm(freeze(plain(W)), plain(W).forms[0].id).M).forms.length, 1);
      r = op.addMark(M, { name: 'Liner top', md_ft: 7700 }); assert.deepStrictEqual(plain(r.M).marks[0], { id: r.sel[0], name: 'Liner top', md_ft: 7700 }); assert.ok(/^m\d+$/.test(r.sel[0]), 'mark ids start with m');
      assert.strictEqual(op.addMark(M, { name: 'x' }).error.code, 'BAD_DEPTH'); assert.strictEqual(plain(op.updateMark(freeze(plain(r.M)), r.sel[0], { md_ft: 7710 }).M).marks[0].md_ft, 7710); assert.deepStrictEqual(plain(op.removeMark(freeze(plain(r.M)), r.sel[0]).M).marks, []);
      // the four settings blocks: a patch merges; a value normalize would have to repair is refused
      assert.deepStrictEqual(plain(op.setRef(M, { datum: 'GL', elev_ft: 25, offshore: true }).M).ref, { datum: 'GL', name: '', elev_ft: 25, gl_ft: null, water_ft: null, offshore: true });
      assert.strictEqual(op.setRef(M, { datum: 'ZZ' }).error.code, 'BAD_KIND'); assert.strictEqual(op.setRef(M, { elev_ft: 'high' }).error.code, 'BAD_DEPTH'); assert.strictEqual(op.setRef(M, 5).error.code, 'BAD_KIND');
      assert.deepStrictEqual(plain(op.setDoc(M, { title: 'Example well A-1', by: 'AB', notes: ['one', '', 'two'] }).M).doc, { title: 'Example well A-1', no: '', by: 'AB', chk: '', app: '', status: '', notes: ['one', 'two'] });
      assert.strictEqual(op.setDoc(M, { notes: 'text' }).error.code, 'BAD_KIND');
      // (schem-3, 2026-12-21: plan v2 view keys keep / numbers / tvd)
      assert.deepStrictEqual(plain(op.setView(M, { labels: 'all', line2: 'size', shoes: false, theme: 'paper' }).M).view, { labels: 'all', line2: 'size', shoes: false, marks: true, rock: true, scale: 'fit', barriers: false, theme: 'paper', keep: true, numbers: true, tvd: false, mode: 'simple', planInset: true, exag: null });
      assert.strictEqual(op.setView(M, { scale: 'huge' }).error.code, 'BAD_KIND'); assert.strictEqual(op.setView(M, { keep: 'no' }).error.code, 'BAD_KIND', 'a switch is on or off');
      assert.strictEqual(plain(op.setView(M, { keep: false }).M).view.keep, false, 'Keep depths off (tally mode)');
      assert.deepStrictEqual(plain(op.setSheet(M, { paper: 'A3', land: true, parts: { rock: false } }).M).sheet, { paper: 'A3', land: true, parts: { rows: true, casing: true, lines: true, rock: false, notes: true, checks: true }, views: '', survey: true });
      // schem-6: the diameter factor, the drawing on the sheet, the survey table; a wrong value is refused with nothing changed
      assert.strictEqual(plain(op.setView(M, { exag: 50 }).M).view.exag, 50); assert.strictEqual(op.setView(M, { exag: -2 }).error.code, 'BAD_KIND'); assert.strictEqual(plain(op.setView(op.setView(M, { exag: 50 }).M, { exag: null }).M).view.exag, null);
      assert.deepStrictEqual([plain(op.setSheet(M, { views: 'both', survey: false }).M).sheet.views, plain(op.setSheet(M, { views: 'both', survey: false }).M).sheet.survey, op.setSheet(M, { views: 'plan' }).error.code], ['both', false, 'BAD_KIND']);
      assert.strictEqual(op.setSheet(M, { paper: 'A9' }).error.code, 'BAD_KIND');
      [op.setRef, op.setDoc, op.setView, op.setSheet, op.setOpenHole, op.addPerf, op.addString].forEach((f) => assert.strictEqual(f(null, {}).error.code, 'BAD_KIND', 'no model'));
    },
  },
  {
    name: 'EN9 normalize: repairs are reported and never thrown; unknown kinds and plain unknown fields are kept; idempotent; validate sorts them',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), S = E.S;
      [null, undefined, 5, 'x', [], true].forEach((g) => { const n = plain(S.normalize(g)); assert.strictEqual(n.fixes.length, 1); assert.strictEqual(n.fixes[0].code, 'BAD_KIND'); assert.strictEqual(canon(n.M), canon(plain(S.blank())), 'garbage gives a blank model'); });
      [{}, { strings: 5 }, { strings: [null, 7, 'x', {}, { role: 'casing', rows: 9 }] }, { v: 1, strings: [{ role: 'tubing', rows: [null, { kind: 5 }, { kind: 'packer', len_ft: 'long' }] }], perfs: 'x', lines: [{}], openHole: 4, ref: [], doc: 'd', view: 3, sheet: null, revs: 'r', asm: [1, {}], ignore: [1, 'a', 'a'] }]
        .forEach((g) => { const n = plain(S.normalize(g)); isNormal(assert, E, n.M, 'normalize of garbage'); assert.deepStrictEqual(Object.keys(n.M), FX.SHAPE.model); n.fixes.forEach((f) => plainText(assert, f.text, 'fix')); });
      // a damaged copy of the fixed well: every repair is named
      const A = JSON.parse(JSON.stringify(FX.FIX.wellA));
      A.strings.push(A.strings.shift());                                   // the conductor after the tubing
      A.strings[3].rows[1].id = 'r12';                                     // a repeated id (the valve)
      A.strings[3].rows[3].id = 'bad id<';                                 // a malformed id (the sleeve)
      A.strings[3].rows[5].len_ft = -6;                                    // a negative length (the packer)
      A.strings[3].rows[7].od_in = 'wide';                                 // a size that is not a number (the nipple)
      A.strings[3].rows[8].kind = 'gizmo'; A.strings[3].rows[8].vendorRef = 'X-1'; A.strings[3].rows[8].__proto__x = 1;   // an unknown kind and a plain unknown field are kept
      A.strings[3].rows.push({ kind: 'tubing', name: 'Tubing', len_ft: 0, od_in: 3.5 });   // a zero-length run
      A.lines[0].toRow = 'r999'; A.perfs.push({ top_ft: 9000, bot_ft: 8990 }); A.plugs.push({ kind: 'cork', top_ft: 5 }); A.marks.push({ name: 'x', md_ft: 'deep' }); A.next = 3;
      A.ref.datum = 'XX'; A.view.scale = 'huge'; A.strings[0].kind = 'tubing';                                        // a casing string (the surface casing) with a tubing kind
      A.strings[1].toc_ft = 'shallow';                                                                                 // a cement top that is not a depth
      const before = JSON.stringify(A), n = plain(S.normalize(freeze(A)));
      assert.strictEqual(JSON.stringify(A), before, 'normalize does not change its input');
      const got = n.fixes.map((f) => f.code); ['BAD_ORDER', 'BAD_KIND', 'BAD_LEN', 'NO_ROW', 'BAD_DEPTH'].forEach((c) => assert.ok(got.includes(c), 'a ' + c + ' repair is reported: ' + got.join(' ')));
      isNormal(assert, E, n.M, 'the repaired well'); assert.deepStrictEqual(plain(S.normalize(n.M)).fixes, [], 'idempotent');
      assert.deepStrictEqual(n.M.strings.map((s) => s.id + ':' + s.role + ':' + s.kind), ['s1:casing:conductor', 's2:casing:production', 's3:casing:production', 's4:casing:liner', 's5:tubing:tubing'],
        'outer to inner again; the bad kind fell back to the default'); assert.strictEqual(n.M.strings[2].toc_ft, null);
      const t = n.M.strings[4].rows;
      assert.strictEqual(t.length, 10, 'the zero-length run is gone'); assert.strictEqual(new Set(t.map((r) => r.id)).size, 10); assert.ok(t.every((r) => /^r\d+$/.test(r.id)), 'every id is well-formed');
      assert.strictEqual(t[0].id, 'r12', 'the first holder of a repeated id keeps it'); assert.notStrictEqual(t[1].id, 'r12'); assert.strictEqual(t[5].len_ft, 0); assert.ok(!('od_in' in t[7]));
      assert.strictEqual(t[8].kind, 'gizmo'); assert.strictEqual(t[8].vendorRef, 'X-1'); assert.ok(!Object.keys(t[8]).some((k) => /proto/.test(k)), 'a key that is not a plain field name is dropped');
      assert.deepStrictEqual(n.M.lines, []); assert.strictEqual(n.M.perfs.length, 2, 'a swapped interval is put right'); assert.deepStrictEqual([n.M.perfs[0].top_ft, n.M.perfs[0].bot_ft], [8990, 9000]);
      // (review fix 2026-12-21, finding F2: an interval with a negative end is dropped in the first pass, reported, and never swapped into a
      // negative top that a second pass would drop without a word; validate reports it and store.read hands out the repaired model)
      [[9850, -10], [-5, 9850], [-20, -10]].forEach(([t, b]) => {
        const neg = plain(FX.FIX.wellA); neg.perfs = [{ id: 'p22', top_ft: t, bot_ft: b, spf: 6, phase: 60, status: 'open', name: 'Zone 1' }];
        const n1 = plain(S.normalize(freeze(neg))), w = 'perforation ' + t + ' to ' + b;
        assert.deepStrictEqual(n1.M.perfs, [], w + ': dropped in the first pass'); assert.deepStrictEqual(n1.fixes.map((f) => f.code), ['BAD_KIND'], w + ': one reported repair');
        assert.deepStrictEqual(plain(S.normalize(n1.M)).fixes, [], w + ': idempotent'); assert.strictEqual(S.validate(neg).ok, false, w + ': validate reports it');
      });
      assert.strictEqual(n.M.plugs.length, 1); assert.strictEqual(n.M.marks.length, 1); assert.strictEqual(n.M.ref.datum, 'RKB'); assert.strictEqual(n.M.view.scale, 'fit');
      const v = plain(S.validate(A)); assert.strictEqual(v.ok, false); assert.ok(v.errors.length >= 8 && v.warnings.some((w) => w.code === 'BAD_ORDER'), 'errors and warnings are told apart');
      // equal neighbouring runs in stored data merge on read and say so
      const twin = JSON.parse(JSON.stringify(FX.FIX.wellA)); twin.strings[0].rows.push(Object.assign({}, twin.strings[0].rows[0], { id: 'r90', len_ft: 80, count: 2 })); twin.next = 91;
      const tn = plain(S.normalize(twin)); assert.deepStrictEqual(tn.fixes.map((f) => f.code), ['MERGED']); assert.deepStrictEqual(tn.M.strings[0].rows.map((r) => [r.len_ft, r.count]), [[400, 10]]);
      assert.deepStrictEqual(plain(S.validate(twin)), { ok: true, errors: [], warnings: tn.fixes }, 'a merge is a warning, not an error');
      // measured joints define length and count; a count without a joint length is kept
      const mj = plain(S.blank()); mj.strings.push({ id: 's1', role: 'tubing', kind: 'tubing', name: 'T', top_ft: 0, pipe: Object.assign({}, BLANK_PIPE, { kind: 'tubing' }), hole_in: null, toc_ft: null,
        rows: [{ id: 'r2', kind: 'tubing', name: 'Tubing', len_ft: 50, lens_ft: [30, 31.5], count: 9 }, { id: 'r3', kind: 'tubing', name: 'Tubing B', len_ft: 100, count: 4 }] }); mj.next = 4;
      const mn = plain(S.normalize(mj)); assert.deepStrictEqual(mn.M.strings[0].rows.map((r) => [r.len_ft, r.count]), [[61.5, 2], [100, 4]]); assert.deepStrictEqual(mn.fixes.map((f) => f.code), ['BAD_LEN']);
      // hostile text stays text (the page escapes it); control characters go
      const h = plain(S.blank()); h.doc.title = '<img src=x onerror=1>'; h.doc.by = 'a\u0000b\u0007c'; const hn = plain(S.normalize(h));
      assert.strictEqual(hn.M.doc.title, '<img src=x onerror=1>'); assert.strictEqual(hn.M.doc.by, 'a b c');
      assert.strictEqual(plain(S.clone(FX.FIX.wellB)).strings.length, 5); assert.notStrictEqual(S.clone(FX.FIX.wellB), FX.FIX.wellB);
    },
  },
  {
    name: 'EN10 store: read never writes; write stores the normal model and fires one event; TOO_BIG, STORAGE, LOCKED, write(null), BAD_KIND',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ store: true }), S = E.S, st = E.state, KEY = FX.STORE.KEY, A = well('wellA');
      assert.strictEqual(S.store.read(), null, 'nothing stored'); assert.deepStrictEqual(st.writes, [], 'reading writes nothing (no default record, no marker)');
      let r = plain(S.store.write(A, { reason: 'edit' }));
      assert.deepStrictEqual(Object.keys(r), FX.SHAPE.storeOk); assert.strictEqual(r.ok, true); assert.strictEqual(r.bytes, st.ls[KEY].length, 'bytes = the characters stored');
      assert.deepStrictEqual(st.writes, [KEY], 'one write, through WTS_lsSet'); assert.deepStrictEqual(plain(st.events), [{ type: FX.STORE.EVENT, detail: { reason: 'edit' } }], 'one event with the reason');
      assert.strictEqual(canon(JSON.parse(st.ls[KEY])), canon(A), 'the normal model is what is stored'); assert.strictEqual(canon(plain(S.store.read())), canon(A), 'and it reads back equal');
      assert.deepStrictEqual(st.writes, [KEY], 'a read after a write still writes nothing');
      // a damaged record is repaired in memory only
      const bad = JSON.parse(st.ls[KEY]); bad.strings[4].rows[1].len_ft = -3; st.ls[KEY] = JSON.stringify(bad); const txt = st.ls[KEY];
      assert.strictEqual(plain(S.store.read()).strings[4].rows[1].len_ft, 0); assert.strictEqual(st.ls[KEY], txt, 'the stored text is not rewritten on read'); assert.strictEqual(st.writes.length, 1);
      ['', '{', 'null', '[]', '5', '"x"', '{"v":1}', '{"v":2,"strings":[]}', '{"strings":[]}'].forEach((t) => { st.ls[KEY] = t; assert.strictEqual(S.store.read(), null, 'read of ' + t); });
      // refusals: nothing is written, no event
      st.ls[KEY] = txt; st.events.length = 0; st.writes.length = 0;
      // (wave 1, lane L1: revision entries are cleaned now — a description holds up to 300 characters — so the padding sits in assembly
      // records, which stay plain data until wave 2; was big.revs with 9,900-character descriptions)
      const big = JSON.parse(JSON.stringify(FX.FIX.wellA)); big.doc.notes = []; for (let i = 0; i < 60; i++) big.doc.notes.push('n' + i + ' ' + 'x'.repeat(290));
      big.asm = []; for (let i = 0; i < 40; i++) big.asm.push({ n: i + 1, note: 'y'.repeat(9900) });
      r = plain(S.store.write(big)); assert.strictEqual(r.ok, false); assert.strictEqual(r.error.code, 'TOO_BIG'); plainText(assert, r.error.text, 'TOO_BIG'); assert.ok(JSON.stringify(big).length > FX.STORE.CAP_BYTES);
      st.failWrites = true; r = plain(S.store.write(A)); assert.strictEqual(r.error.code, 'STORAGE', 'the device refused'); st.failWrites = false;
      [{}, { v: 2, strings: [] }, 'x', 7, undefined].forEach((m) => assert.strictEqual(S.store.write(m).error.code, 'BAD_KIND', 'not a model: ' + JSON.stringify(m)));
      assert.strictEqual(st.ls[KEY], txt); assert.deepStrictEqual(st.writes, []); assert.deepStrictEqual(st.events, [], 'a refused write fires nothing');
      // exactly at the cap is accepted; one character more is not
      const pad = (n) => { const m = JSON.parse(JSON.stringify(FX.FIX.wellA)); m.asm = [{ n: 1, note: '' }]; const base = JSON.stringify(plain(S.normalize(m).M)).length; m.asm[0].note = 'z'.repeat(n - base); return m; };
      assert.strictEqual(plain(S.store.write(pad(FX.STORE.CAP_BYTES))).bytes, FX.STORE.CAP_BYTES); assert.strictEqual(S.store.write(pad(FX.STORE.CAP_BYTES + 1)).error.code, 'TOO_BIG');
      // a record of a newer model version is never overwritten
      st.ls[KEY] = '{"v":2,"strings":[],"future":true}'; st.writes.length = 0;
      assert.strictEqual(S.store.read(), null); assert.strictEqual(S.store.write(A).error.code, 'LOCKED'); assert.strictEqual(S.store.write(null).error.code, 'LOCKED'); assert.deepStrictEqual(st.writes, []);
      // write(null) removes the record through WTS_lsRemove
      st.ls[KEY] = txt; st.events.length = 0; r = plain(S.store.write(null, { reason: 'clear' }));
      assert.deepStrictEqual(r, { ok: true, bytes: 0 }); assert.deepStrictEqual(st.writes, ['-' + KEY]); assert.ok(!(KEY in st.ls)); assert.deepStrictEqual(plain(st.events), [{ type: FX.STORE.EVENT, detail: { reason: 'clear' } }]);
      FX.STORE.errors.forEach((c) => assert.ok(typeof c === 'string'));
    },
  },
  {
    name: 'EN12 wave-0 review: limits refuse (TOO_BIG), lines follow a merge or are named when removed, D-f never takes from above, casing order with a blank size, serial on one half, pipe runs are not moved, moved rows are named',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ store: true }), S = E.S, op = S.op, st = E.state, KEY = FX.STORE.KEY, nip = { kind: 'nipple', len_ft: 4 };
      // ── B1 / D-m: a string at the row limit (2,000 rows: runs of 30 ft and pup joints of 10 ft, which never merge)
      const big = (n) => {
        const M = plain(S.blank()), rows = [];
        for (let i = 0; i < n; i++) rows.push(i % 2 ? { id: 'r' + (i + 2), kind: 'pup', name: 'Pup joint', len_ft: 10 } : { id: 'r' + (i + 2), kind: 'tubing', name: 'Tubing', len_ft: 30, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 30, count: 1 });
        M.strings.push({ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: Object.assign({}, FX.PLACE.PIPE), hole_in: null, toc_ft: null, rows });
        M.next = n + 2; return M;
      };
      const B2000 = freeze(big(2000)), before = canon(B2000);
      assert.deepStrictEqual(plain(S.normalize(B2000).fixes), [], '2,000 rows is within the limit');
      [['insertRow', () => op.insertRow(B2000, 's1', 0, nip)], ['appendRow', () => op.appendRow(B2000, 's1', nip)], ['placeAt inside a run (a split adds two rows)', () => op.placeAt(B2000, 's1', nip, 15)],
        ['placeAt on a boundary', () => op.placeAt(B2000, 's1', nip, 30)], ['duplicate', () => op.duplicate(B2000, 's1', ['r3'])], ['addJoints (another grade: no merge)', () => op.addJoints(B2000, 's1', 'r3', 'below', 1, { grade: 'P110' })],
        ['insertAssembly', () => op.insertAssembly(B2000, 's1', 1, [nip], 'g')]].forEach(([what, f]) => {
        const r = plain(f()); assert.strictEqual(r.ok, false, what + ' is refused'); assert.strictEqual(r.error.code, 'TOO_BIG', what + ': TOO_BIG'); plainText(assert, r.error.text, what);
      });
      assert.strictEqual(canon(B2000), before, 'nothing was changed');
      let r = plain(op.insertRow(freeze(big(1999)), 's1', 0, nip)); assert.ok(r.ok && rowsOf(r.M).length === 2000, '1,999 + 1 rows is allowed');
      assert.ok(plain(op.deleteRows(B2000, 's1', ['r3'])).ok, 'a string at the limit can still lose rows');
      const B2001 = big(2001), n2001 = plain(S.normalize(B2001));
      assert.ok(n2001.fixes.some((f) => f.code === 'TOO_BIG'), 'normalize reports the cut: ' + n2001.fixes.map((f) => f.code).join());
      assert.deepStrictEqual(plain(S.validate(B2001)).errors.map((f) => f.code), ['TOO_BIG'], 'validate: an error');
      st.ls[KEY] = JSON.stringify(B2001); st.writes.length = 0;
      assert.strictEqual(S.store.read(), null, 'a record that would have to be cut is not handed out'); assert.deepStrictEqual(st.writes, [], 'and reading writes nothing');
      st.ls = {}; assert.strictEqual(S.store.write(B2001).error.code, 'TOO_BIG', 'write refuses it'); assert.deepStrictEqual(st.writes, []);
      const notes = (n) => { const a = []; for (let i = 0; i < n; i++) a.push('note ' + i); return a; };
      assert.strictEqual(op.setDoc(S.blank(), { notes: notes(61) }).error.code, 'TOO_BIG', '61 notes'); assert.strictEqual(plain(op.setDoc(S.blank(), { notes: notes(60) }).M).doc.notes.length, 60);
      const joints = []; for (let i = 0; i < 2001; i++) joints.push(30);
      assert.strictEqual(op.appendRow(freeze(baseModel(E, 'P1')), 's1', { kind: 'tubing', lens_ft: joints }).error.code, 'TOO_BIG', '2,001 measured joints');
      assert.strictEqual(op.updateRow(freeze(baseModel(E, 'P1')), 's1', 'r4', { lens_ft: joints }).error.code, 'TOO_BIG');
      const L500 = plain(FX.FIX.wellA); L500.lines = []; for (let i = 0; i < 500; i++) L500.lines.push({ id: 'l' + (100 + i), kind: 'hyd', name: '', sid: 's5', toRow: 'r13', side: 'L', clamp: 'cross', ch: 1 }); L500.next = 600;
      assert.strictEqual(op.addLine(freeze(L500), { kind: 'hyd', sid: 's5', toRow: 'r13' }).error.code, 'TOO_BIG', 'the 501st line');
      // ── B2 / D-l: a line on a run that merges follows it; a line whose row goes is named
      const A = well('wellA'), withChem = freeze(plain(op.addLine(A, { kind: 'chem', name: 'Chemical line', sid: 's5', toRow: 'r16' }).M));
      r = plain(op.deleteRows(withChem, 's5', ['r15']));                  // the sleeve goes: r16 (below it) merges into r14 (above it)
      // (schem-3, 2026-12-21: plan v2 Keep depths — r16 takes up the sleeve's 4 ft, so nothing moves; was MERGED + PUSHED)
      assert.deepStrictEqual(codes(r.notes), ['MERGED']); assert.strictEqual(r.M.lines.length, 2, 'no line lost');
      assert.strictEqual(r.M.lines.filter((l) => l.kind === 'chem')[0].toRow, 'r14', 'the line ends on the run r16 merged into'); isNormal(assert, E, r.M, 'merge with a line');
      r = plain(op.deleteRows(A, 's5', ['r13']));                         // the valve the control line feeds
      assert.deepStrictEqual(r.M.lines, []); assert.ok(codes(r.notes).includes('LINE_REMOVED'), 'the removed line is named: ' + codes(r.notes).join());
      assert.ok(/Control line/.test(r.notes.filter((n) => n.code === 'LINE_REMOVED')[0].text), 'by its name');
      r = plain(op.removeString(A, 's5')); assert.deepStrictEqual(codes(r.notes), ['LINE_REMOVED'], 'removeString names the lines it takes along');
      r = plain(op.applyTemplate(A, 's5', 'natflow', { bottom_ft: 7600 })); assert.ok(r.ok && codes(r.notes).includes('LINE_REMOVED'), 'applyTemplate names the lines of the rows it replaced');
      r = plain(op.updateRow(withChem, 's5', 'r16', { grade: 'P110' })); assert.strictEqual(r.M.lines.length, 2, 'an edit keeps the lines');
      const twin = plain(FX.FIX.wellA); twin.strings[0].rows.push(Object.assign({}, twin.strings[0].rows[0], { id: 'r90', len_ft: 80, count: 2 }));
      twin.lines.push({ id: 'l91', kind: 'fibre', name: 'Fibre', sid: 's1', toRow: 'r90', side: 'R', clamp: 'none', ch: 1 }); twin.next = 92;
      const tn = plain(S.normalize(twin));
      assert.deepStrictEqual(tn.fixes.map((f) => f.code), ['MERGED'], 'normalize: a merge, no line lost'); assert.strictEqual(tn.M.lines.filter((l) => l.id === 'l91')[0].toRow, 'r6', 'the line follows the merge');
      assert.deepStrictEqual(plain(S.normalize(tn.M)).fixes, [], 'idempotent');
      // ── M1 / D-f: never a run further above; with no free run below the gap closes
      const T = (rows) => { const M = plain(S.blank()), id = { n: 2 }; M.strings.push({ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: Object.assign({}, FX.PLACE.PIPE), hole_in: null, toc_ft: null,
        rows: rows.map(([k, len]) => Object.assign({ id: 'r' + (id.n++), kind: k, name: E.L.entry(k).name, len_ft: len }, E.L.entry(k).pipe ? { od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 30, count: Math.max(1, Math.round(len / 30)) } : {})) }); M.next = id.n; return freeze(M); };
      r = plain(op.deleteRows(T([['tubing', 100], ['xover', 2], ['packer', 10], ['nipple', 4]]), 's1', ['r4'], { keepDepths: true }));
      assert.deepStrictEqual(lens(r.M), [100, 2, 4], 'the run above the crossover does not take the length (the crossover would move)'); assert.deepStrictEqual(codes(r.notes), ['PUSHED'], 'the nipple moved up: said');
      r = plain(op.deleteRows(T([['tubing', 100], ['packer', 10], ['nipple', 4]]), 's1', ['r3'], { keepDepths: true }));
      assert.deepStrictEqual(lens(r.M), [110, 4], 'the adjacent run above takes it: the nipple stays at 110'); assert.deepStrictEqual(r.notes, []);
      // ── M3: casing order with a blank size, consistent and idempotent
      let M = S.blank();
      [{ kind: 'surface', od: 13.375 }, { kind: 'intermediate', od: null }, { kind: 'conductor', od: 20 }, { kind: 'production', od: 9.625 }].forEach((c) => {
        M = op.addString(M, Object.assign({ role: 'casing', kind: c.kind }, c.od ? { pipe: { kind: 'casing', od_in: c.od, jt_ft: 40 } } : {})).M;
      });
      assert.deepStrictEqual(plain(M).strings.map((s) => s.kind), ['conductor', 'surface', 'intermediate', 'production'], 'a string without a size stays after the one it followed');
      const ods = [13.375, null, 7, null, 9.625, 20], mix = plain(S.blank());
      ods.forEach((od, i) => mix.strings.push({ id: 's' + (i + 1), role: 'casing', kind: 'production', name: 'C' + (i + 1), top_ft: 0, pipe: Object.assign({}, env.BLANK_PIPE, { kind: 'casing', od_in: od }), hole_in: null, toc_ft: null, rows: [] }));
      mix.next = 7; const mn = plain(S.normalize(mix));
      assert.deepStrictEqual(mn.M.strings.map((s) => s.name), ['C6', 'C1', 'C2', 'C5', 'C3', 'C4'], 'sized by OD, each blank after the sized string it followed');
      assert.deepStrictEqual(plain(S.normalize(mn.M)).fixes, [], 'idempotent');
      mix.strings.unshift(Object.assign(plain(mix.strings[1]), { id: 's9', name: 'C0' })); mix.next = 10;
      assert.strictEqual(plain(S.normalize(mix)).M.strings[0].name, 'C0', 'a blank one in front of every sized one stays in front');
      // ── m5: a split keeps a serial number on one half only
      const sn = plain(FX.FIX.wellA); sn.strings[4].rows[2].serial = 'SN-1';
      r = plain(op.placeAt(freeze(sn), 's5', nip, 3000)); assert.deepStrictEqual(r.M.strings[4].rows.filter((x) => x.serial === 'SN-1').map((x) => x.id), ['r14'], 'the upper part keeps it');
      // ── WSB-B1 / D-n (test-file decision): a run of pipe has no depth of its own to move to
      [['r2', 200], ['r4', 200]].forEach(([id, md]) => { const x = plain(op.moveTo(freeze(baseModel(E, 'P1')), 's1', id, md)); assert.strictEqual(x.error.code, 'BAD_KIND', 'moveTo of the run ' + id); plainText(assert, x.error.text, id); });
      assert.ok(op.moveTo(freeze(baseModel(E, 'P1')), 's1', 'r3', 200).ok, 'a tool still moves');
      // ── WSB-B2 / WSB-M3 / WSB-M4: rows moved without being asked are named; pipe added below the end tool is said
      // (wave 1, lane L1 — plan section 17.2 (9): the guide stays last; the pipe goes in below the pup joint and above the guide, which moves
      // down with the new bottom; was EXTENDED "below Wireline entry guide")
      r = plain(op.placeAt(A, 's5', { kind: 'packer', len_ft: 6 }, 8000));
      assert.deepStrictEqual(codes(r.notes), ['EXTENDED', 'PUSHED']); assert.ok(/below Pup joint above Wireline entry guide/.test(r.notes.filter((n) => n.code === 'EXTENDED')[0].text), 'pipe added above the guide: ' + r.notes[0].text);
      assert.deepStrictEqual(kinds(r.M, 's5').slice(-4), ['pup', 'tubing', 'packer', 'guide'], 'the end assembly stays last');
      assert.deepStrictEqual(r.notes.filter((n) => n.code === 'PUSHED')[0].ids, ['r21'], 'the guide is named');
      const pk = r.sel[0]; r = plain(op.setBottom(freeze(r.M), 's5', 9000));
      near(assert, S.depths(r.M).byString.s5.rows.filter((x) => x.id === pk)[0].top, 9000 - 6 - 2, 1e-9, 'the packer and the guide below the last run move with the bottom (D-g)');
      // (schem-3, 2026-12-21: every moved row is named with its row number, D-p)
      assert.deepStrictEqual(codes(r.notes), ['PUSHED']); assert.ok(/Production packer \(row \d+\) now at/.test(r.notes[0].text), 'and is named: ' + r.notes[0].text);
      // (schem-3, 2026-12-21: plan v2 — Keep depths: the run below the packer gives the 1.5 ft (TOOK); in tally mode the rows below move)
      r = plain(op.updateRow(A, 's5', 'r17', { len_ft: 7.5 }));
      assert.deepStrictEqual(codes(r.notes), ['TOOK'], 'Keep depths: the run below gives'); assert.deepStrictEqual(r.notes[0].ids, ['r18']);
      r = plain(op.updateRow(A, 's5', 'r17', { len_ft: 7.5 }, { mode: 'push' }));
      assert.deepStrictEqual(codes(r.notes), ['PUSHED'], 'a longer packer moves the rows below'); assert.ok(/Landing nipple \(row \d+\) now at/.test(r.notes[0].text), r.notes[0].text);
      r = plain(op.deleteRows(A, 's5', ['r17'], { mode: 'push' })); assert.deepStrictEqual(codes(r.notes), ['MERGED', 'PUSHED'], 'a delete in tally mode closes the gap and says what moved up');
      r = plain(op.deleteRows(A, 's5', ['r17'])); assert.deepStrictEqual(codes(r.notes), ['MERGED'], 'Keep depths: the run below takes it up, nothing moves');
      r = plain(op.duplicate(A, 's5', ['r19'])); assert.deepStrictEqual(codes(r.notes), ['PUSHED'], 'a copy pushes the rows below');
      r = plain(op.updateRow(A, 's5', 'r17', { name: 'Upper packer' })); assert.deepStrictEqual(r.notes, [], 'nothing moved, nothing said');
      assert.deepStrictEqual(errors(E), [], 'no console error');
    },
  },
  {
    name: 'EN13 plan v2 (schem-3): surface / asmNext / view.keep · numbers · tvd, the mode from view.keep, keepDepths, every moved row named, codes(M)',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines(), S = E.S, op = S.op, nip = { kind: 'nipple', len_ft: 4 };
      // the model additions (D-t): defaults, a record written before plan v2 reads without a repair, a wrong value is reported
      const B = plain(S.blank());
      assert.strictEqual(B.surface, null); assert.strictEqual(B.asmNext, 1); assert.deepStrictEqual([B.view.keep, B.view.numbers, B.view.tvd], [true, true, false]);
      const old = plain(FX.FIX.wellA); delete old.surface; delete old.asmNext; delete old.view.keep; delete old.view.numbers; delete old.view.tvd;
      const on = plain(S.normalize(old));
      assert.deepStrictEqual(on.fixes, [], 'an older record: no repair'); assert.strictEqual(canon(on.M), canon(FX.FIX.wellA), 'and the defaults are the fixed well\'s'); assert.ok(S.validate(old).ok);
      const fixOf = (patch) => { const m = plain(FX.FIX.wellA); Object.assign(m, patch.top || {}); Object.assign(m.view, patch.view || {}); return plain(S.normalize(m)); };
      [[{ top: { surface: 'x' } }, 'BAD_KIND', null], [{ top: { surface: { kind: 'rig' } } }, 'BAD_KIND', 'tree'], [{ top: { surface: { kind: 'bop', rating_psi: -5 } } }, 'BAD_LEN', 'bop'],
        [{ top: { asmNext: 0 } }, 'BAD_KIND', null], [{ top: { asmNext: 2.5 } }, 'BAD_KIND', null], [{ view: { keep: 'yes' } }, 'BAD_KIND', null]].forEach(([p, code, kind]) => {
        const n = fixOf(p); assert.deepStrictEqual(n.fixes.map((f) => f.code), [code], JSON.stringify(p));
        if (p.top && 'surface' in p.top) assert.strictEqual(n.M.surface ? n.M.surface.kind : null, kind, JSON.stringify(p) + ': the surface kind');
        isNormal(assert, E, n.M, JSON.stringify(p));
      });
      const good = fixOf({ top: { surface: { kind: 'flowhead', size: '3-1/16"', rating_psi: 10000, note: 'test' }, asmNext: 7 } });
      assert.deepStrictEqual(good.fixes, []); assert.deepStrictEqual(good.M.surface, { kind: 'flowhead', size: '3-1/16"', rating_psi: 10000, note: 'test' }); assert.strictEqual(good.M.asmNext, 7);
      assert.deepStrictEqual(Object.keys(good.M.surface), FX.SHAPE.surface); assert.deepStrictEqual(Object.keys(good.M.view), FX.SHAPE.view);
      // the mode: opts.mode, else view.keep (D-r)
      const P1 = baseModel(E, 'P1'), tally = freeze(plain(op.setView(P1, { keep: false }).M));
      let r = plain(op.placeAt(tally, 's1', nip, 1010)); assert.deepStrictEqual(lens(r.M), [1000, 10, 4, 490], 'view.keep false = push'); assert.deepStrictEqual(codes(r.notes), ['PUSHED']);
      r = plain(op.placeAt(tally, 's1', nip, 1010, { mode: 'fit' })); assert.deepStrictEqual(lens(r.M), [1000, 10, 4, 486], 'opts.mode wins');
      r = plain(op.deleteRows(tally, 's1', ['r3'])); assert.deepStrictEqual(lens(r.M), [1490], 'deleteRows follows view.keep');
      r = plain(op.deleteRows(freeze(P1), 's1', ['r3'], { mode: 'push', keepDepths: true })); assert.deepStrictEqual(lens(r.M), [1490], 'mode before keepDepths');
      r = plain(op.updateRow(tally, 's1', 'r3', { len_ft: 14 })); assert.deepStrictEqual(lens(r.M), [1000, 14, 490]);
      r = plain(op.moveTo(tally, 's1', 'r3', 400)); assert.deepStrictEqual(lens(r.M), [400, 10, 1090], 'a move keeps the depths in tally mode too');
      // every moved row is named, in notes under 300 characters (D-p): 150 tools below the change, no free run to give
      const many = plain(S.blank()), rows = [{ id: 'r2', kind: 'tubing', name: 'Tubing', len_ft: 100, od_in: 3.5, jt_ft: 30, count: 3 }];
      for (let i = 0; i < 150; i++) rows.push({ id: 'r' + (i + 3), kind: i % 2 ? 'nipple' : 'sleeve', name: i % 2 ? 'Landing nipple ' + i : 'Sliding sleeve ' + i, len_ft: 4 });
      many.strings.push({ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: Object.assign({}, FX.PLACE.PIPE), hole_in: null, toc_ft: null, rows }); many.next = 200; freeze(many);
      r = plain(op.placeAt(many, 's1', nip, 100));
      const pushed = r.notes.filter((n) => n.code === 'PUSHED'), named = new Set();
      assert.ok(pushed.length > 1, 'a long list goes on in more notes (' + pushed.length + ')');
      pushed.forEach((n) => { plainText(assert, n.text, 'PUSHED'); assert.strictEqual(n.by_ft, 4); n.ids.forEach((id) => { named.add(id); assert.ok(n.text.indexOf(rowsOf(r.M).filter((x) => x.id === id)[0].name + ' (row ') !== -1, id + ' is named in the text of its note'); }); });
      assert.strictEqual(named.size, 150, 'every one of the 150 rows is named');
      // codes(M) (D-u): the catalogue abbr, else the initials of the entry name; an ordinal per code within the string
      const A = well('wellA');
      let C = plain(S.codes(A));
      assert.deepStrictEqual(Object.keys(C).sort(), A.strings.reduce((a, s) => a.concat(s.rows.map((x) => x.id)), []).sort(), 'a code for every row');
      assert.deepStrictEqual(['r12', 'r13', 'r14', 'r17', 'r19', 'r21', 'r6', 'r7', 'r9', 'r11'].map((id) => C[id]), ['T1', 'SVTR1', 'T2', 'PP1', 'LN1', 'WEG1', 'C1', 'C2', 'FS1', 'FS2'],
        'initials of the entry names while the wave-0 catalogue has no abbreviations; the casing strings count on from one to the next (plan 17.8)');
      A.strings.forEach((s) => { const cs = s.rows.map((x) => C[x.id]); assert.strictEqual(new Set(cs).size, cs.length, s.id + ': unique within the string'); });
      const E2 = engines(); E2.L.ENTRIES.packer.abbr = 'PKR'; E2.L.ENTRIES.tubing.abbr = 'TBG'; E2.L.ENTRIES.sleeve.abbr = 'PKR'; E2.L.ENTRIES.nipple.abbr = 'X2';
      C = plain(E2.S.codes(A));
      assert.deepStrictEqual(['r12', 'r14', 'r16', 'r18', 'r15', 'r17', 'r19'].map((id) => C[id]), ['TBG1', 'TBG2', 'TBG3', 'TBG4', 'PKR1', 'PKR2', 'X2-1'],
        'an abbreviation is used; two entries with one abbreviation share its count; a hyphen after a final digit');
      const g = plain(op.appendRow(freeze(baseModel(E, 'P1')), 's1', { kind: 'gizmo', len_ft: 3 }).M);
      assert.strictEqual(S.codes(g)[g.strings[0].rows[3].id], 'G1', 'an unknown kind: the initials of the kind');
      const bare = engines({ files: ['49-calc-schem-model.js'] });
      assert.deepStrictEqual(['r12', 'r17'].map((id) => bare.S.codes(A)[id]), ['T1', 'P1'], 'without the catalogue: the initials of the kind');
      [null, undefined, 5, {}, { strings: 'x' }, { strings: [{ rows: [null, 7, { id: 5 }] }] }].forEach((m) => assert.deepStrictEqual(plain(S.codes(m)), {}, 'codes of ' + JSON.stringify(m)));
      assert.deepStrictEqual(errors(E), [], 'no console error');
    },
  },
  {
    name: 'EN14 wave 1 (plan 17.2 (9)): the rule-2 cases with the drawing lane\'s symbol info loaded (end items from symbolInfo end:\'bot\') give the same rows, bottom and notes',
    wp: WP, opts: false,
    run(app, assert) {
      const files = env.FILES.concat(['49-calc-schem-sym.js', '49-calc-schem-sym2.js']), E = engines({ files }), S = E.S;
      assert.deepStrictEqual(errors(E), []);
      const I = E.win.WTS_schem_draw && E.win.WTS_schem_draw.symbolInfo;
      if (!I || !I.guide) { assert.ok(true, 'no symbol info in this build: the fixed list applies (EN4)'); return; }
      assert.strictEqual(I.guide.end, 'bot'); assert.strictEqual(I.shoe.end, 'bot');
      const C = FX.PLACE.CASES.filter((c) => c.rule === 2 || /^PL-10[1-8]$/.test(c.id));
      assert.ok(C.length >= 12, 'rule-2 cases: ' + C.length);
      C.forEach((c) => {
        const { r } = runCase(E, c), w = c.id + ' (symbol info)';
        if (c.error) { assert.strictEqual(r.error.code, c.error, w); return; }
        assert.ok(r.ok, w + ': ' + JSON.stringify(r.error));
        assert.deepStrictEqual(rowsOf(r.M).map((x) => x.kind), c.rows.map((x) => x[0]), w + ' rows');
        near(assert, S.depths(r.M).byString.s1.bot, c.bot, 1e-9, w + ' bottom'); assert.deepStrictEqual(codes(r.notes), c.notes.slice().sort(), w + ' notes');
      });
    },
  },
  {
    name: 'EN11 (app) the engine in the app build: store through the real WTS_lsSet and document event, a well-scoped key in project files, samples',
    wp: WP,
    run(app, assert) {
      const W = app.win, S = W.WTS_schem, KEY = FX.STORE.KEY, A = app.toWin(JSON.parse(JSON.stringify(FX.FIX.wellA)));
      assert.ok(S && S.op && S.store && W.WTS_schem_lib && W.WTS_schem_fmt, 'the engines are in the app build');
      assert.strictEqual(app.storage.getItem(KEY), null, 'nothing is written at load'); assert.strictEqual(S.store.read(), null);
      const seen = []; W.document.addEventListener(FX.STORE.EVENT, (e) => seen.push(e.detail && e.detail.reason));
      const r = S.store.write(A, { reason: 'test' });
      assert.strictEqual(r.ok, true); assert.strictEqual(r.bytes, app.storage.getItem(KEY).length); assert.deepStrictEqual(seen, ['test']);
      assert.strictEqual(canon(plain(S.store.read())), canon(FX.FIX.wellA), 'reads back equal through the real storage');
      // the key follows the well and travels in project files; it is not a device preference
      if (W.WTS_wells && typeof W.WTS_wells._isWellKey === 'function') assert.strictEqual(W.WTS_wells._isWellKey(KEY), true, 'well-scoped key');
      const I = W.WTS_project && W.WTS_project._internals; if (I && typeof I.isPrefKey === 'function') assert.strictEqual(I.isPrefKey(KEY), false, 'not a preference key');
      assert.ok(!/^wts_well_/.test(KEY) && !/^wtspref_/.test(KEY));
      if (W.WTS_project && typeof W.WTS_project._buildPayload === 'function') assert.ok(JSON.stringify(W.WTS_project._buildPayload()).indexOf('Example well A-1') !== -1, 'the schematic is in the project payload');
      assert.strictEqual(S.store.write(null).ok, true); assert.strictEqual(app.storage.getItem(KEY), null);
      // the samples build in the app from the shipped pipe table
      Object.keys(W.WTS_schem_lib.SAMPLES).forEach((k) => { const M = W.WTS_schem_lib.SAMPLES[k].build(); assert.ok(M && S.validate(M).ok, 'sample ' + k); assert.strictEqual(S.normalize(M).fixes.length, 0); });
      const open = S.stats(W.WTS_schem_lib.SAMPLES.a1.build()).checksOpen;      // null until the checks module (wave 1) is in the build, then a count
      assert.ok(typeof S.checks === 'function' ? Number.isInteger(open) && open >= 0 : open === null, 'checksOpen: ' + open);
      app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left by the engines'); assert.deepStrictEqual(app.consoleErrors(), [], 'no console error');
    },
  },
];
