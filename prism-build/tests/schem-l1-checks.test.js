// Release 6.0 Wave 1, lane L1 — Well Schematic Builder checks (49-calc-schem-checks.js; docs/WELL-SCHEMATIC-PLAN.md section 14; frozen
// contract tests/_schem-shapes.js key L1; scenarios tests/_schem-l1.js, written by hand from the rules before the engine ran them).
//
//   CK1  the checks file alone in a smoke-shaped context: loads silently, puts only WTS_schem and the methods queue on window, answers
//        without the model file (checks [], empty stats, refusals); after the build order every name of FX.L1 and the wave-1 names of the
//        API table (WTS_schem, op, rev, wp) exist, the full stats() stays, the constants and code lists equal the fixture
//   CK2  the two fixed wells: no error or warning (checksOpen 0), the notes of FX.L1.checks; every check has the frozen shape, plain text
//        under 300 characters, rows of the model, a key made of its code and ids
//   CK3  every scenario: exactly its errors and warnings, its notes, the severity of FX.L1.sev, the rows concerned, the fix op of
//        FX.L1.fixOps with the arguments worked out by hand; errors before warnings before notes; the input is never changed
//   CK4  every fix offered in every scenario applies and clears its own check; a landing fix takes another distance; applyFix refuses
//        a check without a fix
//   CK5  ignore: ignoreCheck adds and removes a key (refusals), a dismissed check leaves checks() and checksOpen, o.ignored returns it
//   CK6  Metric with the decimal comma: no imperial unit after a number in any text or fix label (nominal size names keep the inch
//        fraction), no NaN / undefined; the landing fix's default distance is 30 m (100 ft in imperial)
//   CK7  with the drawing lane's symbol files and the methods register loaded, the scenarios give the same checks
'use strict';

const WP = 'WSB-L1';
const fs = require('fs');
const path = require('path');
const FX = require('./_schem-shapes.js');
const L1 = require('./_schem-l1.js');
const env = require('./_schem-env.js');
const { errors, plain, freeze, canon } = env;

const X = FX.L1;
const RANK = { error: 0, warn: 1, note: 2 };
const rowIds = (M) => { const s = new Set(); M.strings.forEach((x) => x.rows.forEach((r) => s.add(r.id))); return s; };
const plainText = (assert, t, m) => {
  assert.strictEqual(typeof t, 'string', m + ': text'); assert.ok(t.length > 0 && t.length <= 300, m + ': 1 … 300 characters (' + t.length + ')');
  assert.ok(!/<|>|NaN|undefined|\[object|Infinity|\bnull\b/.test(t), m + ': plain text: ' + t);
};
function shapeOf(assert, c, M, m) {
  const keys = Object.keys(c);
  assert.deepStrictEqual(keys.slice(0, X.check.length), X.check, m + ': check keys');
  keys.slice(X.check.length).forEach((k) => assert.ok(X.checkMore.includes(k), m + ': optional key ' + k));
  assert.deepStrictEqual(Object.keys(c.at), X.checkAt, m + ': at keys');
  assert.ok(FX.CODES.checks.includes(c.code), m + ': a frozen code ' + c.code);
  assert.ok(X.sevs.includes(c.sev), m + ': severity ' + c.sev);
  if (c.code !== 'LINER_LAP') assert.strictEqual(c.sev, X.sev[c.code], m + ': the severity of ' + c.code);
  assert.ok(c.key === c.code || c.key.indexOf(c.code + ':') === 0, m + ': the key starts with the code: ' + c.key); assert.ok(c.key.length <= 120, m + ': key length');
  plainText(assert, c.text, m);
  const ids = rowIds(M);
  assert.ok(Array.isArray(c.rows) && c.rows.every((id) => ids.has(id)), m + ': rows of the model ' + JSON.stringify(c.rows));
  if (c.at.rowId !== null) assert.ok(ids.has(c.at.rowId), m + ': at.rowId');
  [c.fix].concat(c.fixes || []).filter(Boolean).forEach((f) => {
    const fk = Object.keys(f);
    assert.deepStrictEqual(fk.slice(0, X.fix.length), X.fix, m + ': fix keys');
    assert.ok(fk.length === X.fix.length || (fk.length === X.fix.length + 1 && fk[X.fix.length] === 'ask'), m + ': fix keys ' + fk.join());
    if (f.ask) assert.deepStrictEqual(Object.keys(f.ask), X.fixAsk, m + ': ask keys');
    assert.strictEqual(f.op, X.fixOps[c.code], m + ': fix op of ' + c.code);
    plainText(assert, f.label, m + ' fix label');
  });
  if (c.fixes) assert.ok(c.fixes.length >= 2 && c.fixes[0] === c.fix, m + ': fixes lists two or more, the first is fix');
}
function checkScenario(assert, E, sc, m) {
  const S = E.S, M = freeze(L1.build(S, sc)), before = canon(M);
  const n = S.normalize(M);
  assert.deepStrictEqual(plain(n.fixes), [], m + ': the scenario is a normal model');
  const list = plain(S.checks(M));
  assert.strictEqual(canon(M), before, m + ': the input is not changed');
  list.forEach((c) => shapeOf(assert, c, M, m + ' ' + c.key));
  for (let i = 1; i < list.length; i++) assert.ok(RANK[list[i - 1].sev] <= RANK[list[i].sev], m + ': errors, then warnings, then notes');
  const open = list.filter((c) => c.sev !== 'note').map((c) => c.key).sort(), notes = list.filter((c) => c.sev === 'note').map((c) => c.key);
  assert.deepStrictEqual(open, sc.open.slice().sort(), m + ': the errors and warnings — ' + list.map((c) => c.sev + ' ' + c.key).join(', '));
  (sc.notes || []).forEach((k) => assert.ok(notes.includes(k), m + ': note ' + k + ' — ' + notes.join(', ')));
  (sc.none || []).forEach((k) => assert.ok(!list.some((c) => c.code === k || c.key === k), m + ': no ' + k));
  const byKey = {}; list.forEach((c) => { byKey[c.key] = c; });
  Object.keys(sc.sev || {}).forEach((k) => assert.strictEqual(byKey[k] && byKey[k].sev, sc.sev[k], m + ': severity of ' + k));
  Object.keys(sc.rows || {}).forEach((k) => assert.deepStrictEqual(plain(byKey[k].rows), sc.rows[k], m + ': rows of ' + k));
  Object.keys(sc.fix || {}).forEach((k) => {
    const c = byKey[k], want = sc.fix[k];
    if (want === null) { assert.strictEqual(c.fix, null, m + ': ' + k + ' has no fix'); return; }
    assert.strictEqual(c.fix.op, want[0], m + ': fix op of ' + k);
    const got = plain(c.fix.args);
    if (want[0] === 'setBottom') { assert.strictEqual(got[0], want[1][0]); assert.ok(Math.abs(got[1] - want[1][1]) <= 1e-9, m + ': ' + k + ' lands at ' + got[1] + ' vs ' + want[1][1]); }
    else assert.deepStrictEqual(got, want[1], m + ': fix arguments of ' + k);
  });
  Object.keys(sc.ask || {}).forEach((k) => {
    const a = byKey[k].fix.ask;
    assert.strictEqual(a.what, 'distance'); assert.strictEqual(a.cat, 'length'); assert.strictEqual(a.default_ft, X.landDefault.ft, m + ': the default distance');
    assert.ok(Math.abs(a.ref_ft - sc.ask[k]) <= 1e-9, m + ': the reference depth of ' + k); assert.ok(/default/i.test(byKey[k].fix.label), m + ': the default is labelled');
  });
  const st = S.stats(M);
  assert.strictEqual(st.checksOpen, sc.open.length, m + ': stats().checksOpen');
  return { M, list, byKey };
}

module.exports = [
  {
    name: 'CK1 the checks file alone (smoke shape): silent, only WTS_schem and the methods queue, answers without the model; after the build order every L1 name, the full stats(), the constants',
    wp: WP, opts: false,
    run(app, assert) {
      const A = env.engines({ files: ['49-calc-schem-checks.js'], smoke: true });
      assert.deepStrictEqual(errors(A), [], 'no console.error (self-test)');
      assert.deepStrictEqual(Object.keys(A.win).sort(), ['WTS_methods', 'WTS_schem'], 'only WTS_schem and the methods queue on window');
      Object.keys(A.ctx).forEach((k) => assert.ok(['console', 'Math', 'JSON', 'window'].includes(k), 'no global ' + k));
      assert.strictEqual(A.win.WTS_methods.queue.length, X.methods.length + 1, 'the method rows wait in the queue (the fixture lists those of 6.0, schem.inner_inject is new in 6.1)');
      const S0 = A.win.WTS_schem, W = plain(FX.FIX.wellA);
      assert.deepStrictEqual(plain(S0.checks(W)), [], 'checks without the model: nothing');
      const st0 = S0.stats(W);
      assert.deepStrictEqual(Object.keys(st0), FX.SHAPE.stats, 'stats keys without the model');
      assert.strictEqual(st0.checksOpen, null); assert.strictEqual(st0.td, null);
      [S0.applyFix(W, { fix: { op: 'setBottom', args: ['s5', 1] } }), S0.ignoreCheck(W, 'X', true), S0.rev.issue(W, {}), S0.rev.restore(W, 'A'), S0.wp.importFrom(W, {}),
        S0.wp.exportTo(W), S0.op.spaceOut(W, 's5', 8000, [5]), S0.op.setSurface(W, null)].forEach((r, i) => {
        assert.strictEqual(r.ok, false, 'refusal ' + i); assert.strictEqual(r.error.code, 'BAD_KIND', 'refusal ' + i + ' code');
      });
      assert.strictEqual(S0.fitAt(W, 'r17'), null); assert.strictEqual(S0.linePath(W, 'l27'), null); assert.strictEqual(S0.totals(W, 's5'), null);
      // the build order: the checks file before the model, which merges onto the same namespace
      const E = L1.load(), S = E.S;
      assert.deepStrictEqual(errors(E), [], 'no console.error in Round-9 order');
      assert.ok(L1.FILES.indexOf('49-calc-schem-checks.js') < L1.FILES.indexOf('49-calc-schem-model.js') && L1.FILES.slice().sort().join() === L1.FILES.join(), 'checks before model, name order');
      FX.API.WTS_schem.fn.w1.concat(X.fn).forEach((n) => assert.strictEqual(typeof S[n], 'function', 'WTS_schem.' + n));
      FX.API['WTS_schem.op'].fn.w1.concat(X.ops).forEach((n) => assert.strictEqual(typeof S.op[n], 'function', 'op.' + n));
      X.revFn.forEach((n) => assert.strictEqual(typeof S.rev[n], 'function', 'rev.' + n)); X.wpFn.forEach((n) => assert.strictEqual(typeof S.wp[n], 'function', 'wp.' + n));
      FX.API['WTS_schem.rev'].fn.w1.forEach((n) => assert.ok(X.revFn.includes(n))); FX.API['WTS_schem.wp'].fn.w1.forEach((n) => assert.ok(X.wpFn.includes(n)));
      FX.API['WTS_schem.op'].fn.w0.forEach((n) => assert.strictEqual(typeof S.op[n], 'function', 'the model still has op.' + n));
      assert.deepStrictEqual(Object.keys(S.stats(plain(FX.FIX.wellA))), FX.SHAPE.stats, 'the full statistics stay (the model does not replace them)');
      Object.keys(X.consts).forEach((k) => { if (k in S) assert.strictEqual(S[k], X.consts[k], k); });
      assert.strictEqual(S.FIT_TIGHT_IN, X.consts.FIT_TIGHT_IN); assert.strictEqual(S.STEEL_PPG, X.consts.STEEL_PPG); assert.strictEqual(S.rev.SNAP_KEEP, X.consts.SNAP_KEEP);
      assert.deepStrictEqual(plain(S.CHECK_CODES), FX.CODES.checks, 'the 40 codes'); assert.deepStrictEqual(plain(S.CHECK_SEV), X.sev, 'the severities');
      assert.deepStrictEqual(plain(S.VERDICTS), X.verdicts); assert.deepStrictEqual(plain(S.rev.STATUS), X.revStatus);
      assert.deepStrictEqual(Object.keys(S.kindInfo('packer', 'tubing')), X.kindInfo, 'kindInfo keys');
      assert.deepStrictEqual(Object.keys(X.fixOps).filter((k) => !FX.CODES.checks.includes(k)), [], 'fix ops name frozen codes');
      // a blank model: no strings, nothing to check, checksOpen null
      assert.deepStrictEqual(plain(S.checks(S.blank())), []); assert.strictEqual(S.stats(S.blank()).checksOpen, null);
    },
  },
  {
    name: 'CK2 the two fixed wells: no error or warning, the notes of FX.L1.checks, the frozen check shape, plain text, rows of the model',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S;
      ['wellA', 'wellB'].forEach((w) => {
        const M = freeze(plain(FX.FIX[w])), before = canon(M), list = plain(S.checks(M));
        assert.strictEqual(canon(M), before, w + ': input untouched');
        list.forEach((c) => shapeOf(assert, c, M, w + ' ' + c.key));
        assert.deepStrictEqual(list.filter((c) => c.sev !== 'note').map((c) => c.key), X.checks[w].open, w + ': no error or warning');
        const notes = list.map((c) => c.key);
        X.checks[w].notes.forEach((k) => assert.ok(notes.includes(k), w + ': note ' + k));
        assert.strictEqual(S.stats(M).checksOpen, 0, w + ': checksOpen');
        assert.ok(/laps/.test(list.filter((c) => c.key === 'LINER_LAP:s4')[0].text), w + ': the lap is said as a number');
        assert.strictEqual(new Set(list.map((c) => c.key)).size, list.length, w + ': one check per key');
      });
      // the lap in numbers: A-1 laps 8000 − 7700 = 300 ft; B-2 2600 − 2500 = 100 m (shown in ft here: 328.08 ft)
      const A = S.checks(plain(FX.FIX.wellA)).filter((c) => c.key === 'LINER_LAP:s4')[0], B = S.checks(plain(FX.FIX.wellB)).filter((c) => c.key === 'LINER_LAP:s4')[0];
      assert.ok(/300\.00 ft/.test(A.text), A.text); assert.ok(/328\.08 ft/.test(B.text), B.text);
    },
  },
  {
    name: 'CK3 every scenario: exactly its errors and warnings, its notes, severities, rows concerned, fix ops and arguments by hand; sorted by severity; input untouched',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load();
      assert.ok(L1.SCEN.length >= 14, 'scenarios');
      const seen = new Set();
      L1.SCEN.forEach((sc) => {
        const r = checkScenario(assert, E, sc, sc.id);
        r.list.forEach((c) => seen.add(c.code));
        if (sc.linePath) Object.keys(sc.linePath).forEach((id) => assert.deepStrictEqual(plain(E.S.linePath(r.M, id)), sc.linePath[id], sc.id + ': linePath ' + id));
        if (sc.protectors) assert.deepStrictEqual(plain(E.S.protectors(r.M)), sc.protectors, sc.id + ': protectors');
        if (sc.perfNames) assert.deepStrictEqual(plain(E.S.perfNames(r.M)), sc.perfNames, sc.id + ': perforation names');
      });
      // the scenarios and the fixed wells together raise every code but those of a string inside the tubing (plan section 19: schem-inner-checks INC3)
      ['wellA', 'wellB'].forEach((w) => E.S.checks(plain(FX.FIX[w])).forEach((c) => seen.add(c.code)));
      assert.deepStrictEqual(FX.CODES.checks.filter((c) => !seen.has(c) && !(/^INNER_/.test(c) && c !== 'INNER_ASK')), [], 'every check code is raised by a scenario');
      // the pipe table rows the scenarios use
      Object.keys(L1.PIPES).forEach((k) => {
        const P = L1.PIPES[k], t = E.T.find(P.key);
        assert.ok(t && t.od === P.od_in && t.id === P.id_in && t.wt === P.wt_ppf, 'pipe ' + k + ' is the table row ' + P.key);
        if (L1.DRIFT[k] != null) assert.strictEqual(t.drift, L1.DRIFT[k], 'drift of ' + P.key);
      });
    },
  },
  {
    name: 'CK4 every offered fix applies and clears its own check; a landing fix takes another distance; applyFix refuses a check without a fix',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S;
      let n = 0;
      L1.SCEN.forEach((sc) => {
        const M = freeze(L1.build(S, sc));
        S.checks(M).forEach((c) => {
          (c.fixes || (c.fix ? [c.fix] : [])).forEach((f, i) => {
            const r = S.applyFix(M, c, { fix: i });
            assert.strictEqual(r.ok, true, sc.id + ' ' + c.key + ' fix ' + i + ': ' + JSON.stringify(r.error));
            assert.deepStrictEqual(Object.keys(r), FX.SHAPE.opOk, sc.id + ' ' + c.key + ': an op result');
            assert.ok(!S.checks(r.M).some((x) => x.key === c.key), sc.id + ' ' + c.key + ': the fix clears its check');
            n++;
          });
        });
      });
      assert.ok(n >= 10, 'fixes applied: ' + n);
      // the asked distance: 250 ft above the shoe instead of the default 100 ft
      const sc3 = L1.SCEN.filter((s) => s.id === 'SC3')[0], M3 = freeze(L1.build(S, sc3)), c3 = S.checks(M3).filter((c) => c.code === 'STRING_BELOW_SHOE')[0];
      const r3 = S.applyFix(M3, c3, { distance_ft: 250 });
      assert.ok(r3.ok && Math.abs(S.depths(r3.M).byString.s3.bot - 7750) <= 1e-9, 'landed 250 ft above the shoe: ' + (r3.ok && S.depths(r3.M).byString.s3.bot));
      assert.strictEqual(S.applyFix(M3, c3, { distance_ft: -5 }).error.code, 'BAD_DEPTH', 'a negative distance is refused');
      // no fix
      const c2 = S.checks(freeze(L1.build(S, L1.SCEN[1])))[0];
      assert.strictEqual(c2.fix, null); assert.strictEqual(S.applyFix(M3, c2).error.code, 'BAD_KIND', 'a check without a fix');
      assert.strictEqual(S.applyFix(M3, null).error.code, 'BAD_KIND'); assert.strictEqual(S.applyFix(M3, { fix: { op: 'nope', args: [] } }).error.code, 'BAD_KIND');
      assert.strictEqual(S.applyFix(M3, { fix: { op: 'setBottom', args: 'x' } }).error.code, 'BAD_KIND', 'arguments must be a list');
    },
  },
  {
    name: 'CK5 ignore: ignoreCheck adds and removes a key, refusals; a dismissed check leaves checks() and checksOpen; o.ignored returns it marked',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, M = freeze(L1.build(S, L1.SCEN[1]));
      assert.deepStrictEqual(plain(S.checks(M)).map((c) => c.key), ['TOO_WIDE:r5']);
      const r = S.ignoreCheck(M, 'TOO_WIDE:r5', true);
      assert.ok(r.ok, JSON.stringify(r.error)); assert.deepStrictEqual(plain(r.M.ignore), ['TOO_WIDE:r5']); assert.deepStrictEqual(Object.keys(r), FX.SHAPE.opOk);
      assert.deepStrictEqual(plain(S.checks(r.M)).map((c) => c.key), [], 'dismissed: not in checks()');
      assert.strictEqual(S.stats(r.M).checksOpen, 0, 'dismissed: not counted');
      const all = S.checks(r.M, null, { ignored: true });
      assert.ok(all.length === 1 && all[0].key === 'TOO_WIDE:r5' && all[0].ignored === true, 'o.ignored returns it marked');
      assert.deepStrictEqual(plain(S.ignoreCheck(r.M, 'TOO_WIDE:r5', true).M.ignore), ['TOO_WIDE:r5'], 'idempotent');
      const back = S.ignoreCheck(r.M, 'TOO_WIDE:r5', false);
      assert.deepStrictEqual(plain(back.M.ignore), []); assert.strictEqual(S.stats(back.M).checksOpen, 1, 'back again');
      [['', true], [42, true], ['x'.repeat(121), true]].forEach(([k, d], i) => assert.strictEqual(S.ignoreCheck(M, k, d).error.code, 'BAD_KIND', 'refusal ' + i));
      assert.strictEqual(S.ignoreCheck(null, 'A', true).error.code, 'BAD_KIND');
      // the key of a check that no longer exists stays harmless
      assert.ok(S.ignoreCheck(M, 'XOVER_MISSING:r1:r2', true).ok);
    },
  },
  {
    name: 'CK6 Metric with the decimal comma: no imperial unit after a number in any text or fix label, no NaN / undefined; the landing default 30 m (100 ft in imperial)',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load({ metric: true, dc: true }), S = E.S;
      const IMP = /\d\s*(ft|in|psi|lbf?|ppg|bbl|°F)\b/;
      let n = 0;
      L1.SCEN.concat([{ id: 'wellA', fixed: 'wellA' }, { id: 'wellB', fixed: 'wellB' }]).forEach((sc) => {
        const M = sc.fixed ? plain(FX.FIX[sc.fixed]) : L1.build(S, sc);
        S.checks(M).forEach((c) => {
          [c.text].concat([c.fix].concat(c.fixes || []).filter(Boolean).map((f) => f.label)).forEach((t) => {
            assert.ok(!IMP.test(t), sc.id + ' ' + c.key + ': no imperial unit — ' + t); assert.ok(!/NaN|undefined/.test(t), sc.id + ': ' + t); n++;
          });
        });
        const sp = S.stats(M); Object.keys(sp).forEach((k) => assert.ok(!(typeof sp[k] === 'number' && !isFinite(sp[k])), sc.id + ' stats ' + k));
      });
      assert.ok(n >= 60, 'texts read: ' + n);
      const sc3 = L1.SCEN.filter((s) => s.id === 'SC3')[0], c = S.checks(L1.build(S, sc3)).filter((x) => x.code === 'STRING_BELOW_SHOE')[0];
      assert.ok(Math.abs(c.fix.ask.default_ft - X.landDefault.m / 0.3048) <= 1e-9 && /30 m/.test(c.fix.label), 'metric default 30 m: ' + c.fix.label);
      assert.ok(Math.abs(c.fix.args[1] - (8000 - X.landDefault.m / 0.3048)) <= 1e-9, 'landed 30 m above the shoe');
      // a nominal size name keeps its inch fraction in Metric (plan D14): the hole of SC9 against 13-3/8"
      const sc9 = L1.SCEN.filter((s) => s.id === 'SC9')[0], h = S.checks(L1.build(S, sc9)).filter((x) => x.code === 'HOLE_TOO_SMALL')[0];
      assert.ok(/13-3\/8"/.test(h.text), h.text);
      // imperial: 100 ft
      const I = L1.load({ metric: false, dc: false }), ci = I.S.checks(L1.build(I.S, sc3)).filter((x) => x.code === 'STRING_BELOW_SHOE')[0];
      assert.ok(ci.fix.ask.default_ft === X.landDefault.ft && /100 ft/.test(ci.fix.label), ci.fix.label);
    },
  },
  {
    name: 'CK7 with the drawing lane\'s symbol files and the methods register loaded, every scenario gives the same checks (end and top items from the symbol info)',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load({ all: true }), S = E.S;
      assert.deepStrictEqual(errors(E), [], 'no console.error');
      const D = E.win.WTS_schem_draw, info = D && D.symbolInfo;
      if (info && info.guide) {
        assert.strictEqual(info.guide.end, 'bot', 'the guide ends a string (symbol info)'); assert.strictEqual(S.kindInfo('guide', 'tubing').end, 'bot');
        assert.strictEqual(S.kindInfo('guide', 'tubing').endItem, true);
      }
      if (info && info.hanger_tbg) assert.strictEqual(S.kindInfo('hanger_tbg', 'tubing').topItem, true, 'a tubing hanger starts a string (symbol info)');
      L1.SCEN.forEach((sc) => checkScenario(assert, E, sc, sc.id + ' (symbol info)'));
      assert.ok(fs.existsSync(path.join(__dirname, 'schem-l1-checks.test.js')), 'the methods rows name this file');
    },
  },
];
