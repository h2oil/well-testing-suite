// Release 5.5 lane 5.5/L3 — the calculation API WTS_calcApi (docs/V5X-PLAN.md §5.5-3 C55-4, §5.5-5 batch fixtures; fixture _v5x-55-shapes.js;
// format docs/CASE-FORMAT.md).
//
//   CA1  API-SCHEMA: for every shipped engine the top-level keys its compute function reads (inp.<k> / i.<k> / input.<k>, from the function's
//        own source text) equal the schema keys both ways; the flareghg y sub-schema equals the engine's COMP keys (43-calc-flareghg.js);
//        wellkill's 5.3 rheology key (i.rheo, not in the plan's table) is in the schema as an engine-checked object.
//   CA2  API-GRAD-1 (pBot 4,472 psig, tol 1e-9) through parse + runCase; API-EXPECT-1 (4,472.5 ± 0.1 → pass false, fails[0] frozen).
//   CA3  A3 units: API-UNIT-1 (1,000 kPa → 145.03768 psig → pBot 4,617.03768, tol 1e-6); 'atm' → BAD_UNIT; flareghg qg in 'Mm3/d' →
//        GAS_BASIS_UNIT (and 'MMSCFD' passes); sandLoading / heatingValue and a category added at run time with gasStd −1 → GAS_BASIS_UNIT
//        (call-time read); a unit object with a third key → BAD_FIELD.
//   CA4  API-OBJ-1: flareghg y flat → BAD_FIELD; y.c1 'x' → BAD_FIELD on y.c1; the page example → ok and deep-equal the direct call.
//   CA5  API-PARSE-1: one file per frozen parse code gives exactly that code.
//   CA6  A1 / A2: UNKNOWN_ENGINE, MISSING_ENGINE (function removed at run time; testcost until 5.5/L1), BAD_FIELD for an unknown input, a
//        missing required one and a wrong type; an engine refusal is ok:false with the engine's errors and the run continues (A7).
//   CA7  API-ID-1: for every engine the runCase output deep-equals the direct call; gradient and wellkill also equal the page result on the
//        page defaults (WTS_state.gradient / wellkill .result), flareghg / h2sroe the page state values.
//   CA8  API-HASH-1: the same file in Imperial / decimal point and in Metric / decimal comma gives equal hashes, while a message text of the
//        outputs differs between the two runs (so the test bites).
//   CA9  A6 / A5: an output path named "tol" is checked with the case-level tol; -0 → 0, non-finite → null, functions removed; hashOutput
//        drops messages and keeps numbers / enum strings.
//   CA10 A4 purity: a whole run leaves localStorage equal, starts no timer and writes no DOM.
//   CA11 exports and docs: toJson round trip, toCsv header and rows, formatDoc covers every engine and the gas-basis rule, list() flags,
//        example() runs; toWorkbook returns .xlsx bytes (PK) with WTS_xlsx and null without it.
'use strict';

const fs = require('fs');
const path = require('path');

const WP = 'V55L3';
const F = require('./_v5x-55-shapes.js');
const DIR = path.join(__dirname, '..');
const near = (assert, got, want, m, tol) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want + ' (tol ' + tol + ')');
const file = (cases) => JSON.stringify({ format: 'wts-cases', v: 1, units: 'field', cases });
const J = (o) => JSON.parse(JSON.stringify(o));
function api(app, assert) {
  const A = app.win.WTS_calcApi;
  assert.ok(A && !A.NOT_BUILT && typeof A.runCase === 'function', 'WTS_calcApi built (not the Wave-0 stub)');
  return A;
}
function run1(A, c) { const p = A.parse(file([c])); if (!p.ok) throw new Error('parse: ' + JSON.stringify(p.errors)); return A.runCase(p.cases[0]); }
const codes = (r) => J(r.errors.map((e) => e.code));
// keys a compute function reads at the top level: <var>.<key> for the engine's own input variable
function readKeys(fnSrc, v) {
  const re = new RegExp('\\b' + v + '\\.([A-Za-z_$][\\w$]*)', 'g'), out = new Set(); let m;
  while ((m = re.exec(fnSrc))) out.add(m[1]);
  return out;
}
function cleanDirect(o) { return J(o); }   // the same cleaning as A5 for plain finite results

module.exports = [
  {
    name: 'CA1 API-SCHEMA: schema keys = the keys each engine reads (both ways); flareghg y = COMP; wellkill rheo in the schema',
    wp: WP,
    run(app, assert) {
      const A = api(app, assert), W = app.win;
      const VAR = { gradient: 'i', wellkill: 'i', flareghg: 'inp', h2sroe: 'i', testcost: 'input' };
      ['gradient', 'wellkill', 'flareghg', 'h2sroe'].forEach((k) => {
        const E = A.ENGINES[k]; assert.ok(E, k + ' listed');
        assert.strictEqual(typeof W[E.fn], 'function', k + ': ' + E.fn + ' loaded');
        const read = readKeys(W[E.fn].toString(), VAR[k]), schema = Object.keys(E.inputs);
        schema.forEach((s) => assert.ok(read.has(s), k + ': schema key ' + s + ' is read by the engine'));
        read.forEach((s) => assert.ok(schema.indexOf(s) !== -1, k + ': engine key ' + s + ' is in the schema'));
        assert.strictEqual(E.pure, true, k + ' pure');
        assert.ok(Array.isArray(E.outputs) && E.outputs.length > 0 && E.outputs.length <= 6 + 1, k + ' outputs');
      });
      assert.ok(A.ENGINES.wellkill.inputs.rheo && A.ENGINES.wellkill.inputs.rheo.type === 'object' && A.ENGINES.wellkill.inputs.rheo.schema === 'RHEO' && !A.ENGINES.wellkill.inputs.rheo.req, 'wellkill rheo: optional engine-checked object');
      const src = fs.readFileSync(path.join(DIR, '43-calc-flareghg.js'), 'utf8');
      const comp = src.slice(src.indexOf('var COMP = ['), src.indexOf('];', src.indexOf('var COMP = [')));
      const keys = []; const re = /\{\s*k:\s*'([a-z0-9]+)'/g; let m; while ((m = re.exec(comp))) keys.push(m[1]);
      assert.strictEqual(keys.length, 12, 'COMP has 12 components');
      assert.deepStrictEqual(Object.keys(A.ENGINES.flareghg.inputs.y.fields), keys, 'flareghg y sub-schema = COMP keys, in order');
      Object.keys(A.ENGINES.flareghg.inputs.y.fields).forEach((k) => { const f = A.ENGINES.flareghg.inputs.y.fields[k]; assert.ok(f.type === 'number' && f.cat === null, 'y.' + k + ' number, no category'); });
      assert.ok(A.ENGINES.testcost && A.ENGINES.testcost.inputs.prog.schema === 'PROG' && A.ENGINES.testcost.fn === 'WTS_testcost_compute', 'testcost listed with the PROG schema');
      assert.deepStrictEqual(Object.keys(A.ENGINES.testcost.inputs.opts.fields).sort(), ['asOf_h', 'keepSamples'], 'testcost opts: keepSamples, asOf_h only (no allowSmallN / actuals from files)');
      if (typeof W.WTS_testcost_compute === 'function') {   // 5.5/L1 merged: its wrapper reads input.prog / input.opts only
        const read = readKeys(W.WTS_testcost_compute.toString(), 'input');
        assert.deepStrictEqual(Array.from(read).sort(), ['opts', 'prog'], 'testcost wrapper reads input.prog / input.opts');
      }
    },
  },
  {
    name: 'CA2 API-GRAD-1 pBot 4,472 psig (tol 1e-9); API-EXPECT-1 4,472.5 ± 0.1 → pass false with the frozen fail row',
    wp: WP,
    run(app, assert) {
      const A = api(app, assert), G1 = F.API_GRAD_1;
      const r = run1(A, { id: 'g1', engine: G1.engine, input: G1.input, expect: { pBot: G1.pBot }, tol: 1e-9 });
      assert.ok(r.ok, 'ok'); near(assert, r.output.pBot, G1.pBot, 'pBot', 1e-9);
      assert.deepStrictEqual(J(r.expect), { pass: true, fails: [] }, 'expect met');
      const E = F.API_EXPECT_1;
      const r2 = run1(A, { id: 'g2', engine: G1.engine, input: G1.input, expect: E.expect, tol: E.tol });
      assert.strictEqual(r2.expect.pass, E.pass, 'pass false');
      assert.deepStrictEqual(J(r2.expect.fails[0]), E.fail, 'fails[0] = {path pBot, want 4472.5, got 4472, tol 0.1}');
      const r3 = run1(A, { id: 'g3', engine: G1.engine, input: G1.input, expect: { pBot: 4472.05 }, tol: 0.1 });
      assert.strictEqual(r3.expect.pass, true, 'inside tol passes');
      const r4 = run1(A, { id: 'g4', engine: G1.engine, input: G1.input, expect: { dir: 's2b', ok: true, 'sections.2.key': 'liquid' } });
      assert.strictEqual(r4.expect.pass, true, 'text / bool / array-index paths compare strictly');
    },
  },
  {
    name: 'CA3 A3 units: kPa → psig (API-UNIT-1), atm → BAD_UNIT, gas basis imperial only (gasRate, sandLoading, heatingValue, a run-time gasStd category)',
    wp: WP,
    run(app, assert) {
      const A = api(app, assert), W = app.win, U = W.WTS_units, G1 = F.API_GRAD_1;
      const r = run1(A, { id: 'u1', engine: 'gradient', input: Object.assign({}, G1.input, { p: { value: F.API_UNIT_1.p_kPa, unit: 'kPa' } }) });
      assert.ok(r.ok, 'ok'); near(assert, r.output.pBot, F.API_UNIT_1.pBot, 'API-UNIT-1 pBot', 1e-6);
      const cv = A.convert('gradient', app.toWin(Object.assign({}, G1.input, { p: { value: 1000, unit: 'kPa' } })));
      near(assert, cv.input.p, F.API_UNIT_1.p_psig, 'converted p', 1e-9);
      assert.strictEqual(run1(A, { id: 'u0', engine: 'gradient', input: Object.assign({}, G1.input, { p: { value: 0, unit: 'psig' } }) }).output.pBot, 4472, 'the imperial id passes unchanged');
      const bu = run1(A, { id: 'u2', engine: 'gradient', input: Object.assign({}, G1.input, F.API_BAD_UNIT.p ? { p: F.API_BAD_UNIT.p } : {}) });
      assert.deepStrictEqual(codes(bu), [F.API_BAD_UNIT.code], 'atm → BAD_UNIT');
      const ex = J(A.ENGINES.flareghg.example);
      const gb = run1(A, { id: 'u3', engine: 'flareghg', input: Object.assign({}, ex, { qg: F.API_GAS_BASIS.qg }) });
      assert.deepStrictEqual(codes(gb), [F.API_GAS_BASIS.code], 'Mm3/d → GAS_BASIS_UNIT');
      assert.strictEqual(gb.errors[0].path, 'qg', 'on qg');
      assert.ok(run1(A, { id: 'u4', engine: 'flareghg', input: Object.assign({}, ex, { qg: { value: 5, unit: 'MMSCFD' } }) }).ok, 'MMSCFD passes');
      // the gas-basis sign is read at call time: point a field at sandLoading / heatingValue / a new category in this app
      const z = A.ENGINES.gradient.inputs.z, keep = z.cat;
      try {
        ['sandLoading', 'heatingValue'].forEach((cat) => {
          z.cat = cat; const met = U.CATEGORIES[cat].metric.unit, imp = U.CATEGORIES[cat].imperial.unit;
          assert.ok(met !== imp, cat + ' has two unit ids');
          assert.deepStrictEqual(codes(run1(A, { id: 'u5', engine: 'gradient', input: Object.assign({}, G1.input, { z: { value: 0.9, unit: met } }) })), ['GAS_BASIS_UNIT'], cat + ' metric → GAS_BASIS_UNIT');
          assert.ok(run1(A, { id: 'u6', engine: 'gradient', input: Object.assign({}, G1.input, { z: { value: 0.9, unit: imp } }) }).ok, cat + ' imperial passes');
        });
        U.CATEGORIES.zzCase55 = app.toWin({ imperial: { unit: 'zi', factor: 1 }, metric: { unit: 'zm', factor: 2 } });
        z.cat = 'zzCase55';
        assert.ok(run1(A, { id: 'u7', engine: 'gradient', input: Object.assign({}, G1.input, { z: { value: 1.8, unit: 'zm' } }) }).errors.every((e) => e.code !== 'GAS_BASIS_UNIT'), 'without gasStd: no gas-basis refusal');
        U.CATEGORIES.zzCase55.gasStd = -1;
        assert.deepStrictEqual(codes(run1(A, { id: 'u8', engine: 'gradient', input: Object.assign({}, G1.input, { z: { value: 1.8, unit: 'zm' } }) })), ['GAS_BASIS_UNIT'], 'gasStd −1 set at run time → GAS_BASIS_UNIT');
      } finally { z.cat = keep; delete U.CATEGORIES.zzCase55; }
      assert.deepStrictEqual(codes(run1(A, { id: 'u9', engine: 'gradient', input: Object.assign({}, G1.input, { p: { value: 1, unit: 'kPa', x: 1 } }) })), ['BAD_FIELD'], 'a unit object with a third key → BAD_FIELD');
      assert.deepStrictEqual(codes(run1(A, { id: 'u10', engine: 'flareghg', input: Object.assign({}, ex, { c7n: { value: 7, unit: 'x' } }) })), ['BAD_UNIT'], 'a field without a category takes plain numbers');
    },
  },
  {
    name: 'CA4 API-OBJ-1: flareghg y flat → BAD_FIELD, y.c1 text → BAD_FIELD on y.c1, the page example deep-equals the direct call',
    wp: WP,
    run(app, assert) {
      const A = api(app, assert), W = app.win, ex = J(A.ENGINES.flareghg.example);
      const flat = Object.assign({}, ex); delete flat.y; flat.c1 = 85;
      const r1 = run1(A, { id: 'o1', engine: 'flareghg', input: flat });
      assert.ok(!r1.ok && codes(r1).every((c) => c === F.API_OBJ_1.flatC1) && r1.errors.some((e) => e.path === 'c1') && r1.errors.some((e) => e.path === 'y'), 'flat c1 → BAD_FIELD (unknown c1, missing y)');
      const r2 = run1(A, { id: 'o2', engine: 'flareghg', input: Object.assign({}, ex, { y: Object.assign({}, ex.y, { c1: 'x' }) }) });
      assert.deepStrictEqual(J(r2.errors.map((e) => ({ path: e.path, code: e.code }))), [F.API_OBJ_1.badSub], 'y.c1 → BAD_FIELD');
      const r2b = run1(A, { id: 'o2b', engine: 'flareghg', input: Object.assign({}, ex, { y: Object.assign({}, ex.y, { c99: 1 }) }) });
      assert.deepStrictEqual(J(r2b.errors.map((e) => e.path)), ['y.c99'], 'an unknown sub-field is refused, not dropped');
      const r3 = run1(A, { id: 'o3', engine: 'flareghg', input: ex });
      assert.ok(r3.ok, 'example ok');
      assert.deepStrictEqual(J(r3.output), cleanDirect(W.WTS_flareghg_compute(app.toWin(ex))), 'deep-equal the direct call');
      const half = Object.assign({}, ex, { y: { c1: 100 } });
      const r4 = run1(A, { id: 'o4', engine: 'flareghg', input: half });
      assert.ok(r4.ok && Math.abs(r4.output.sumIn - 100) < 1e-12, 'missing sub-fields are optional (the engine counts a blank component as 0)');
    },
  },
  {
    name: 'CA5 API-PARSE-1: each frozen parse code from its own file',
    wp: WP,
    run(app, assert) {
      const A = api(app, assert), g = { engine: 'gradient', input: F.API_GRAD_1.input };
      const head = '{"format":"wts-cases","v":1,"cases":[],"pad":"', big = head + 'x'.repeat(2 * 1024 * 1024 + 1 - head.length - 2) + '"}';
      assert.strictEqual(big.length, 2 * 1024 * 1024 + 1, '2 MB + 1 B');
      const many = []; for (let i = 0; i < 501; i++) many.push(Object.assign({ id: 'c' + i }, g));
      const files = {
        BAD_JSON: '{"format":"wts-cases",', BAD_FORMAT: JSON.stringify({ format: 'other', v: 1, cases: [] }),
        BAD_VERSION: JSON.stringify({ format: 'wts-cases', v: 2, cases: [] }), TOO_BIG: big, TOO_MANY: file(many),
        BAD_ID: file([Object.assign({ id: 'bad id!' }, g)]), DUP_ID: file([Object.assign({ id: 'a' }, g), Object.assign({ id: 'a' }, g)]),
        BAD_TOL: file([Object.assign({ id: 't', tol: -1 }, g)])
      };
      assert.deepStrictEqual(Object.keys(files), F.API_PARSE_CODES, 'one file per frozen code');
      F.API_PARSE_CODES.forEach((code) => {
        const p = A.parse(files[code]);
        assert.strictEqual(p.ok, false, code + ' not ok');
        assert.deepStrictEqual(J(p.errors.map((e) => e.code)), [code], code + ' gives exactly that code');
      });
      assert.deepStrictEqual(J(A.parse(JSON.stringify({ format: 'wts-cases', cases: [] })).errors.map((e) => e.code)), ['BAD_VERSION'], 'v missing → BAD_VERSION');
      const ok = A.parse(file(many.slice(0, 500)));
      assert.ok(ok.ok && ok.cases.length === 500, '500 cases accepted');
      assert.ok(A.parse('\uFEFF' + file([Object.assign({ id: 'b' }, g)])).ok, 'a byte-order mark is ignored');
      assert.strictEqual(A.parse(file([Object.assign({ id: 'z' }, g)])).cases[0].tol, 1e-9, 'tol defaults to 1e-9');
    },
  },
  {
    name: 'CA6 A1 / A2 / A7: UNKNOWN_ENGINE, MISSING_ENGINE, BAD_FIELD (unknown, missing, wrong type), engine refusal → ok false and the run continues',
    wp: WP,
    run(app, assert) {
      const A = api(app, assert), W = app.win, g = F.API_GRAD_1.input;
      assert.deepStrictEqual(codes(run1(A, { id: 'e1', engine: 'nosuch', input: {} })), ['UNKNOWN_ENGINE'], 'unknown key');
      assert.deepStrictEqual(codes(run1(A, { id: 'e1b', engine: 'toString', input: {} })), ['UNKNOWN_ENGINE'], 'a prototype name is not an engine');
      const keep = W.WTS_gradient_compute;
      try { W.WTS_gradient_compute = undefined; assert.deepStrictEqual(codes(run1(A, { id: 'e2', engine: 'gradient', input: g })), ['MISSING_ENGINE'], 'function resolved at call time'); }
      finally { W.WTS_gradient_compute = keep; }
      if (typeof W.WTS_testcost_compute !== 'function') assert.deepStrictEqual(codes(run1(A, { id: 'e3', engine: 'testcost', input: A.ENGINES.testcost.example })), ['MISSING_ENGINE'], 'testcost before 5.5/L1 → MISSING_ENGINE');
      else assert.ok(run1(A, { id: 'e3', engine: 'testcost', input: A.ENGINES.testcost.example }).ok, 'testcost example runs (5.5/L1 merged)');
      const u = run1(A, { id: 'e4', engine: 'gradient', input: Object.assign({}, g, { extra: 1 }) });
      assert.strictEqual(u.errors.map((e) => e.code + ':' + e.path).join('|'), 'BAD_FIELD:extra', 'unknown input');
      const m = Object.assign({}, g); delete m.rho;
      assert.strictEqual(run1(A, { id: 'e5', engine: 'gradient', input: m }).errors.map((e) => e.code + ':' + e.path).join('|'), 'BAD_FIELD:rho', 'missing required');
      assert.strictEqual(run1(A, { id: 'e6', engine: 'gradient', input: Object.assign({}, g, { rho: '8.6' }) }).errors.map((e) => e.code + ':' + e.path).join('|'), 'BAD_FIELD:rho', 'text for a number');
      assert.strictEqual(run1(A, { id: 'e7', engine: 'gradient', input: Object.assign({}, g, { dir: 'up' }) }).errors.map((e) => e.code + ':' + e.path).join('|'), 'BAD_FIELD:dir', 'enum value');
      assert.strictEqual(run1(A, { id: 'e8', engine: 'flareghg', input: Object.assign({}, J(A.ENGINES.flareghg.example), { ox1: 1 }) }).errors.map((e) => e.code + ':' + e.path).join('|'), 'BAD_FIELD:ox1', 'bool');
      assert.strictEqual(run1(A, { id: 'e9', engine: 'wellkill', input: Object.assign({}, J(A.ENGINES.wellkill.example), { tub: 'tubing-9-9' }) }).errors.map((e) => e.code + ':' + e.path).join('|'), 'BAD_FIELD:tub', 'tubular key from the table');
      const p = A.parse(file([{ id: 'r1', engine: 'gradient', input: Object.assign({}, g, { tvd: -5 }) }, { id: 'r2', engine: 'gradient', input: g }]));
      const res = A.runAll(p.cases);
      assert.ok(!res.cases[0].ok && res.cases[0].errors.length && res.cases[0].errors.every((e) => e.code === 'ENGINE'), 'engine refusal: ok false with its errors');
      assert.ok(/TVD/.test(res.cases[0].errors[0].msg), 'the engine message: ' + res.cases[0].errors[0].msg);
      assert.ok(res.cases[1].ok && res.summary.n === 2 && res.summary.ok === 1 && res.summary.failed === 1, 'the run continues');
    },
  },
  {
    name: 'CA7 API-ID-1: runCase(example) = the direct call for every engine; gradient / wellkill = the page result on the page defaults; flareghg / h2sroe = the page state',
    wp: WP,
    run(app, assert) {
      const A = api(app, assert), W = app.win;
      Object.keys(A.ENGINES).forEach((k) => {
        const E = A.ENGINES[k];
        if (typeof W[E.fn] !== 'function') { assert.ok(k === 'testcost', k + ' only testcost may be absent'); return; }
        const r = run1(A, { id: 'id-' + k, engine: k, input: E.example });
        assert.ok(r.ok, k + ' example ok: ' + JSON.stringify(r.errors));
        assert.deepStrictEqual(J(r.output), J(W[E.fn](A.convert(k, app.toWin(E.example)).input)), k + ': deep-equal the direct call');
      });
      app.hook.nav('wellkill'); app.flush(100);
      const S = W.WTS_state;
      assert.ok(S.gradient && S.gradient.result && S.wellkill && S.wellkill.result, 'page results');
      assert.deepStrictEqual(J(run1(A, { id: 'pg', engine: 'gradient', input: A.ENGINES.gradient.example }).output), J(S.gradient.result), 'gradient example = the page default result');
      assert.deepStrictEqual(J(run1(A, { id: 'pk', engine: 'wellkill', input: A.ENGINES.wellkill.example }).output), J(S.wellkill.result), 'wellkill example = the page default result');
      app.hook.nav('flareghg'); app.flush(100); app.click(app.findAll('#pgBody button').find((b) => /Calculate/i.test(b.textContent)) || 'fe_calc'); app.flush(50);
      const fr = run1(A, { id: 'pf', engine: 'flareghg', input: A.ENGINES.flareghg.example }).output;
      assert.ok(S.flareghg && typeof S.flareghg.co2_t === 'number', 'flareghg page state');
      ['co2_t', 'ch4_t', 'n2o_kg', 'E_MMBtu'].forEach((k) => assert.strictEqual(fr[k], S.flareghg[k], 'flareghg ' + k + ' = the page'));
      app.hook.nav('h2sroe'); app.flush(100); app.click(app.findAll('#pgBody button').find((b) => /Calculate/i.test(b.textContent)));  app.flush(50);
      const hr = run1(A, { id: 'ph', engine: 'h2sroe', input: A.ENGINES.h2sroe.example }).output;
      assert.ok(S.h2sroe, 'h2sroe page state');
      assert.strictEqual(hr.roe.x100_ft, S.h2sroe.x100_ft, 'h2sroe ROE 100 ppm = the page'); assert.strictEqual(hr.so2.so2_lbhr, S.h2sroe.so2_lbhr, 'SO2 = the page'); assert.strictEqual(hr.scav.gal_d, S.h2sroe.scav_gal_d, 'scavenger = the page');
    },
  },
  {
    name: 'CA8 API-HASH-1: equal hashes in Imperial / decimal point and Metric / decimal comma, though message text differs',
    wp: WP,
    run(app, assert) {
      const A = api(app, assert), W = app.win, ex = J(A.ENGINES.flareghg.example);
      const lean = Object.assign({}, ex, { y: { c1: 20, co2: 40, n2: 40 } });   // heating value below 300 Btu/scf → a warning in display units
      const txt = file([{ id: 'h1', engine: 'flareghg', input: lean }, { id: 'h2', engine: 'h2sroe', input: A.ENGINES.h2sroe.example },
        { id: 'h3', engine: 'gradient', input: Object.assign({}, F.API_GRAD_1.input, { tvd: 50000 }) }, { id: 'h4', engine: 'wellkill', input: A.ENGINES.wellkill.example },
        { id: 'h5', engine: 'gradient', input: Object.assign({}, F.API_GRAD_1.input, { p: { value: 1000, unit: 'kPa' } }) }]);
      const go = () => { const p = A.parse(txt); return A.runAll(p.cases, { source: { name: 'h.json', text: txt } }); };
      const a = go();
      W.WTS_units.setSystem('metric'); if (W.WTS_a11y && W.WTS_a11y.decimalComma) W.WTS_a11y.decimalComma(true); app.flush(50);
      const b = go();
      W.WTS_units.setSystem('imperial'); if (W.WTS_a11y && W.WTS_a11y.decimalComma) W.WTS_a11y.decimalComma(false); app.flush(50);
      assert.ok(/^[0-9a-f]{64}$/.test(a.hashes.inputs) && /^[0-9a-f]{64}$/.test(a.hashes.outputs), 'SHA-256 hex hashes');
      assert.strictEqual(b.hashes.inputs, a.hashes.inputs, 'inputs hash equal');
      assert.strictEqual(b.hashes.outputs, a.hashes.outputs, 'outputs hash equal');
      assert.strictEqual(b.source.sha256, a.source.sha256, 'source hash equal');
      const msgs = (r) => JSON.stringify(r.cases.map((c) => [c.errors.map((e) => e.msg), c.warnings.map((w) => w.msg), c.output && c.output.verdicts]));
      assert.notStrictEqual(msgs(b), msgs(a), 'message text follows the display units (so the hash equality bites): ' + msgs(a).slice(0, 160));
      const c = go();
      const t = JSON.parse(JSON.stringify(c)); t.cases[0].output.co2_t *= 1.001;
      assert.notStrictEqual(A.results(t.cases).hashes.outputs, c.hashes.outputs, 'a change at the 3rd significant figure changes the outputs hash');
    },
  },
  {
    name: 'CA9 A5 / A6: output path "tol" checked with the case tol; -0 → 0, non-finite → null, functions removed; hashOutput keeps numbers and enum strings',
    wp: WP,
    run(app, assert) {
      const A = api(app, assert), W = app.win;
      W.__case55 = function () { return { ok: true, tol: 5, neg: -0, inf: Infinity, nan: NaN, f: function () {}, arr: [1, NaN], label: 'Text with 5 psi', kind: 'turbulent', warnings: ['w'] }; };
      A.ENGINES.zz55 = { fn: '__case55', module: 'test', title: 'probe', version: '1', inputs: {}, outputs: ['tol'], example: {}, pure: true };
      try {
        const r = run1(A, { id: 't1', engine: 'zz55', input: {}, expect: { tol: 5.04 }, tol: 0.05 });
        assert.ok(r.ok && r.expect.pass, 'output "tol" checked with the case tol');
        assert.strictEqual(run1(A, { id: 't2', engine: 'zz55', input: {}, expect: { tol: 5.1 }, tol: 0.05 }).expect.pass, false, 'outside the case tol');
        assert.ok(Object.is(r.output.neg, 0) && r.output.inf === null && r.output.nan === null && !('f' in r.output) && r.output.arr[1] === null, '-0 → 0, non-finite → null, functions removed');
        assert.deepStrictEqual(J(A.hashOutput(r.output)), { ok: true, tol: 5, neg: 0, inf: null, nan: null, arr: [1, null], kind: 'turbulent' }, 'hashOutput: messages and warnings left out, enum string kept');
        assert.deepStrictEqual(J(r.warnings), [{ code: 'ENGINE_WARNING', msg: 'w' }], 'engine warnings carried');
      } finally { delete A.ENGINES.zz55; delete W.__case55; }
    },
  },
  {
    name: 'CA10 A4 purity: a whole run leaves localStorage equal, starts no timer and writes no DOM',
    wp: WP,
    run(app, assert) {
      const A = api(app, assert), W = app.win, D = app.document;
      app.hook.nav('wellkill'); app.flush(500);
      const snap = () => { const o = {}; for (let i = 0; i < app.storage.length; i++) { const k = app.storage.key(i); o[k] = app.storage.getItem(k); } return JSON.stringify(o); };
      const s0 = snap(), t0 = app.pendingTimers(), d0 = D.body.innerHTML, h0 = D.head ? D.head.innerHTML : '';
      const ex = A.example(), cases = ex.cases.concat([{ id: 'bad', engine: 'gradient', input: { p: 'x' } }, { id: 'neg', engine: 'gradient', input: Object.assign({}, F.API_GRAD_1.input, { tvd: -1 }) }]);
      const p = A.parse(JSON.stringify(Object.assign(ex, { cases })));
      const r = A.runAll(p.cases);
      A.toCsv(r); A.toJson(r); A.formatDoc(); A.list();
      assert.ok(r.summary.n === cases.length, 'all cases ran');
      assert.strictEqual(snap(), s0, 'localStorage unchanged');
      assert.strictEqual(app.pendingTimers(), t0, 'no timer started');
      assert.strictEqual(D.body.innerHTML, d0, 'no DOM write (body)'); assert.strictEqual(D.head ? D.head.innerHTML : '', h0, 'no DOM write (head)');
      assert.strictEqual(typeof W.calcCalcApi, 'undefined', 'no calc* global'); assert.ok(!W.WTS_calcRegistry.calcapi, 'no registry page');
    },
  },
  {
    name: 'CA11 exports and docs: toJson round trip, toCsv, formatDoc, list(), example(); toWorkbook .xlsx bytes with WTS_xlsx, null without',
    wp: WP,
    run(app, assert) {
      const A = api(app, assert), W = app.win;
      const txt = file([{ id: 'a1', engine: 'gradient', input: F.API_GRAD_1.input, expect: { pBot: 4472 } }, { id: 'a2', engine: 'h2sroe', input: A.ENGINES.h2sroe.example }]);
      const r = A.runAll(A.parse(txt).cases, { source: { name: 'cases.json', text: txt } });
      const back = JSON.parse(A.toJson(r));
      assert.strictEqual(back.format, 'wts-results'); assert.strictEqual(back.v, 1);
      assert.deepStrictEqual(Object.keys(back).sort(), ['app', 'at', 'cases', 'format', 'hashes', 'source', 'summary', 'v'], 'RESULTS FILE keys');
      assert.deepStrictEqual(back.summary, { n: 2, ok: 2, failed: 0, expectPass: 1, expectFail: 0 }, 'summary');
      assert.strictEqual(back.source.name, 'cases.json'); assert.ok(/^[0-9a-f]{64}$/.test(back.source.sha256), 'source sha256');
      ['id', 'engine', 'ok', 'errors', 'warnings', 'output', 'expect', 'ms'].forEach((k) => assert.ok(k in back.cases[0], 'case key ' + k));
      const csv = A.toCsv(r).split('\r\n');
      assert.ok(csv[0].indexOf('id,engine,ok,expect,errors,ms,gradient:pSurf,gradient:pBot') === 0, 'CSV header: ' + csv[0].slice(0, 90));
      assert.ok(csv[1].indexOf('a1,gradient,true,pass,,') === 0 && csv[1].split(',').indexOf('4472') !== -1, 'CSV row with pBot 4472: ' + csv[1]);
      const doc = A.formatDoc();
      Object.keys(A.ENGINES).forEach((k) => assert.ok(doc.indexOf('\n' + k + ' — ') !== -1 || doc.indexOf(k + ' — ') === 0, 'Format lists ' + k));
      assert.ok(/qg \(required\): number, unit "MMSCFD" only \(standard gas quantity\)/.test(doc), 'Format states the gas-basis rule');
      assert.ok(/p \(required\): number, unit "psig" or "kPa"/.test(doc), 'Format states the units');
      assert.ok(A.formatDoc('gradient').indexOf('Case file:') === -1 && A.formatDoc('gradient').indexOf('gradient —') === 0, 'one engine');
      const L = A.list();
      assert.deepStrictEqual(J(L.map((x) => x.key)), ['gradient', 'wellkill', 'flareghg', 'h2sroe', 'testcost'], 'five listed engines');
      assert.strictEqual(L.find((x) => x.key === 'testcost').available, typeof W.WTS_testcost_compute === 'function', 'available flag');
      const exr = A.runAll(A.parse(JSON.stringify(A.example())).cases);
      assert.ok(exr.summary.n >= 4 && exr.summary.failed === 0, 'the example file runs');
      const wb = A.toWorkbook(r);
      assert.ok(wb && wb.length > 500 && wb[0] === 0x50 && wb[1] === 0x4b, '.xlsx bytes (PK)');
      const X = W.WTS_xlsx; W.WTS_xlsx = undefined;
      try { assert.strictEqual(A.toWorkbook(r), null, 'no writer → null'); } finally { W.WTS_xlsx = X; }
    },
  },
];
