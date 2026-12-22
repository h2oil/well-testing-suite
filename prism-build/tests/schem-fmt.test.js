// Release 6.0 Wave 0 — Well Schematic Builder display helpers, WTS_schem_fmt (docs/WELL-SCHEMATIC-PLAN.md section 7, D2, D14;
// fixture _schem-shapes.js SIZES / SIZE_NAMES / QTY / FMT_CATS).
//
// Expected values are hand values written here or fixture rows; none is engine output.
//   FM1  alone in a bare context shaped like the smoke-test stub (window = a separate plain object, nothing else defined): the file loads,
//        its self-test is silent, the plan's API is there; the module's own printer and strict reader in point mode
//   FM2  the own printer and reader with the decimal comma on (1234,5; '2,500' = 2.5; '2500,5' read; groups refused)
//   FM3  sizes: every fixture SIZES row in its decimal mode, SIZE_NAMES, round trip parse → name → parse, sizes that are not sizes
//   FM4  unit words: every alias of the task list, the category each one answers, exact conversions (m, mm, cm, bar, MPa, kg/m, joints)
//   FM5  qty: every fixture QTY row; the unit decides the category; unknown unit / no number → null; assumed unit follows the display system
//   FM6  display text with a units double: depth / len / dia / lab / dv / fromDisp / cellText in both systems; 2500 m and 3000 m are exact
//        through cellText → num → fromDisp; no imperial unit token in Metric text; empty is an em dash
//   FM7  the linear-mass category is added only when the units layer is first seen, never at load, and never replaces an existing one
//   FM8  (app) the real units layer and number format: fallback factors = the live categories; 350 bar shows 35,000.00 kPa; the fixture
//        QTY and SIZES rows; depth text in Imperial, Metric and with the 1,5 option; F.num = WTS_numFormat.parse on a table of texts
//   FM9  esc: the five characters, null, numbers
//   FM10 (lane L5) the words and number forms the typed commands lean on: unit spellings in any case, the feet mark, glued and spaced
//        numbers, groups in both number formats, a unit the category does not take (null), sizes with a space before the inch mark
'use strict';

const WP = 'WSB-W0';
const FX = require('./_schem-shapes.js');
const { engines, errors, plain } = require('./_schem-env.js');
const ONLY = ['40-calc-schem-fmt.js'];
const IMPERIAL_TOKEN = /(^|[^A-Za-z0-9_])(psig|psia|psi|\u00b0F|ft|bbl|lb|lbm|inH2O)(?![A-Za-z0-9_])/;   // the metric sweep gate's tokens that could show here
const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want);

function sizesTable(assert, mk) {
  FX.SIZES.forEach((r) => {
    const F = mk(r[1]), got = F.parseSize(r[0]);
    if (r[2] === null) return assert.strictEqual(got, null, 'parseSize(' + JSON.stringify(r[0]) + ') is not a size');
    assert.ok(got, 'parseSize(' + JSON.stringify(r[0]) + ') answers');
    assert.strictEqual(got.in, r[2], 'parseSize(' + JSON.stringify(r[0]) + ').in');
    assert.strictEqual(got.how, r[3], 'parseSize(' + JSON.stringify(r[0]) + ').how');
  });
}
function qtyTable(assert, mk) {
  FX.QTY.forEach((r) => {
    const F = mk(r[2], r[3]), q = F.qty(r[0], r[1]);
    assert.ok(q, 'qty(' + JSON.stringify(r[0]) + ') answers');
    near(assert, q.v, r[4], Math.abs(r[4]) * 1e-13, 'qty(' + JSON.stringify(r[0]) + ').v');
    assert.strictEqual(q.cat, r[5], r[0] + ' cat'); assert.strictEqual(q.unit, r[6], r[0] + ' unit'); assert.strictEqual(q.assumed, r[7], r[0] + ' assumed');
  });
}

module.exports = [
  {
    name: 'FM1 fmt alone in a smoke-shaped context: loads, self-test silent, the plan API; own printer and strict reader in point mode',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ONLY, smoke: true }), F = E.F;
      assert.deepStrictEqual(errors(E), [], 'no console.error at load (self-test)');
      assert.ok(F && E.ctx.WTS_schem_fmt === undefined, 'the namespace sits on window, not on the global');
      FX.API.WTS_schem_fmt.fn.w0.forEach((n) => assert.strictEqual(typeof F[n], 'function', 'WTS_schem_fmt.' + n));
      assert.deepStrictEqual(plain(F.CATS), FX.FMT_CATS, 'CATS');
      assert.strictEqual(F.metric(), false); assert.strictEqual(F.dc(), false);
      // printer: en-US pattern with groups, fixed / trimmed decimals, no '-0', em dash for anything that is not a finite number
      assert.strictEqual(F.fmt(1234.5, 0, 2), '1,234.5'); assert.strictEqual(F.fmt(2500, 2, 2), '2,500.00'); assert.strictEqual(F.fmt(2500, 0, 2), '2,500');
      assert.strictEqual(F.fmt(8202.099737532808, 2), '8,202.10'); assert.strictEqual(F.fmt(0.125), '0.13'); assert.strictEqual(F.fmt(1234567.891, 1, 1), '1,234,567.9');
      assert.strictEqual(F.fmt(-0.001, 0, 2), '0'); assert.strictEqual(F.fmt(-1234.5, 1, 1), '-1,234.5'); assert.strictEqual(F.fmt(7, 0, 3), '7');
      [NaN, Infinity, null, undefined, '12', {}].forEach((v) => assert.strictEqual(F.fmt(v, 0, 2), '\u2014', 'fmt(' + String(v) + ')'));
      // strict reader, point mode: '' → null, one number → number, anything else → NaN (never a silent parseFloat)
      const T = [['2500', 2500], ['2,500', 2500], ['1,234.5', 1234.5], ['1.234,5', 1234.5], ['2 500', 2500], ['10 000.5', 10000.5], ['-3.5', -3.5], ['\u22123.5', -3.5],
        ['1e3', 1000], ['.5', 0.5], ['9.625', 9.625], ['  42  ', 42]];
      T.forEach((r) => assert.strictEqual(F.num(r[0]), r[1], 'num(' + JSON.stringify(r[0]) + ')'));
      ['2500,5', '12,5', '9-5/8', '9 5/8', '2500m', '2,500 m', 'abc', '8\'', '7"', '1,23', '1 23'].forEach((t) => assert.ok(Number.isNaN(F.num(t)), 'num(' + JSON.stringify(t) + ') is NaN'));
      assert.strictEqual(F.num(''), null); assert.strictEqual(F.num('   '), null); assert.strictEqual(F.num(null), null);
      assert.strictEqual(F.cellText(8202.099737532808, 'length'), '8202.099738', '10 significant digits, no groups');
      assert.strictEqual(F.cellText(NaN, 'length'), ''); assert.strictEqual(F.cellText(null, 'length'), '');
    },
  },
  {
    name: 'FM2 own printer and reader with the decimal comma on: 1234,5 without groups; 2,500 = 2.5; 2500,5 read; point text still read',
    wp: WP, opts: false,
    run(app, assert) {
      const F = engines({ files: ONLY, dc: true }).F;
      assert.strictEqual(F.dc(), true);
      assert.strictEqual(F.fmt(1234.5, 0, 2), '1234,5'); assert.strictEqual(F.fmt(2500, 2, 2), '2500,00'); assert.strictEqual(F.fmt(-0.004, 2, 2), '0,00');
      [['2,500', 2.5], ['2500,5', 2500.5], ['12,5', 12.5], ['9,625', 9.625], ['9.625', 9.625], ['1 234,5', 1234.5], ['1.234,5', 1234.5], ['2500', 2500], [',5', 0.5]]
        .forEach((r) => assert.strictEqual(F.num(r[0]), r[1], 'num(' + JSON.stringify(r[0]) + ') with the comma on'));
      assert.strictEqual(F.cellText(12.5, null), '12,5'); assert.strictEqual(F.sizeName(1.9), '1,9"', 'a size that is not a 64th prints as a decimal in the app format');
      assert.strictEqual(F.num(F.cellText(8202.099737532808, 'length')), 8202.099738, 'cell text reads back in the same mode');
    },
  },
  {
    name: 'FM3 sizes: the fixture SIZES rows in their decimal mode, SIZE_NAMES, parse → name → parse, texts that are not sizes',
    wp: WP, opts: false,
    run(app, assert) {
      const P = engines({ files: ONLY, dc: false }).F, C = engines({ files: ONLY, dc: true }).F;
      sizesTable(assert, (dc) => (dc ? C : P));
      FX.SIZE_NAMES.forEach((r) => {
        assert.strictEqual(P.sizeName(r[0]), r[1], 'sizeName(' + r[0] + ')'); assert.strictEqual(C.sizeName(r[0]), r[1], 'the same name with the comma on');
        const back = P.parseSize(r[1]); assert.ok(back && back.in === r[0], 'parseSize(sizeName(' + r[0] + ')) = ' + r[0]);
      });
      assert.strictEqual(P.sizeName(1.9), '1.9"'); assert.strictEqual(P.sizeName(8.681), '8.681"');
      [0, -1, NaN, null, undefined, '7'].forEach((v) => assert.strictEqual(P.sizeName(v), '\u2014', 'sizeName(' + String(v) + ')'));
      // not sizes: other units, improper fractions, absurd values; '9,625' is 9625 in point mode (the app's own rule) and so is no size
      ['9,625', '9-9/8', '9-0/8', '3000 ft', '2500 m', '350 bar', '0', '61', '-7', '9 5 8', '9-5/8 x 7', 'x'].forEach((t) => assert.strictEqual(P.parseSize(t), null, 'parseSize(' + JSON.stringify(t) + ') is null'));
      // an ID such as 4.892 in is not pulled to a 64th: only a metric size snaps
      assert.strictEqual(P.parseSize('4.892').in, 4.892); assert.strictEqual(P.parseSize('4.892 in').in, 4.892);
      assert.strictEqual(P.parseSize('139.7 mm').in, 5.5, '139.7 mm is 5-1/2'); assert.strictEqual(P.parseSize('24.45 cm').in, 9.625, 'cm goes through mm');
      assert.strictEqual(P.parseSize('60.3 mm').in, 2.375); assert.strictEqual(P.parseSize('73.0 mm').in, 2.875); assert.strictEqual(P.parseSize('88.9mm').in, 3.5);
      near(assert, P.parseSize('101 mm').in, 101 / 25.4, 1e-12, '101 mm (3.976 in) is 0.0076 in from the nearest 64th: kept as it is');
      assert.strictEqual(P.parseSize('100 mm').in, 3.9375, '100 mm (3.93701 in) is within 0.002 in of 3-15/16');
    },
  },
  {
    name: 'FM4 unit words: every alias, its category, exact factors into the metric display unit (m, mm, cm, bar, MPa, kg/m), joints as a count',
    wp: WP, opts: false,
    run(app, assert) {
      const F = engines({ files: ONLY }).F;
      const A = { length: ['m', 'meter', 'meters', 'metre', 'metres', 'mtr', 'ft', 'foot', 'feet', "'", '\u2032', 'M', 'Ft.', 'FEET'],
        lengthSmall: ['in', 'inch', 'inches', '"', '\u2033', 'mm', 'cm', 'MM', "''"],
        pressure: ['psi', 'kpa', 'kPa', 'bar', 'mpa', 'MPa', 'PSI'],
        linearMass: ['lb/ft', 'ppf', '#', 'kg/m', 'LB/FT', 'kg / m'],
        count: ['jt', 'jts', 'joint', 'joints', 'Jts.'] };
      Object.keys(A).forEach((cat) => A[cat].forEach((w) => { const u = F.unitWord(w); assert.ok(u, 'unitWord(' + JSON.stringify(w) + ')'); assert.strictEqual(u.cat, cat, w + ' category'); }));
      ['', 'x', 'furlong', 'psia', 'a', 'ins', 'ms', null, undefined].forEach((w) => assert.strictEqual(F.unitWord(w), null, 'unitWord(' + JSON.stringify(w) + ') is null'));
      assert.strictEqual(F.unitWord('m').toCanon(2500), 2500 / 0.3048, '2500 m is stored as 2500 / 0.3048 ft');
      assert.strictEqual(F.unitWord('feet').toCanon(8200), 8200); assert.strictEqual(F.unitWord('"').toCanon(7), 7);
      assert.strictEqual(F.unitWord('mm').toCanon(244.475), 244.475 / 25.4); assert.strictEqual(F.unitWord('cm').toCanon(24.4475), (24.4475 * 10) / 25.4);
      assert.strictEqual(F.unitWord('bar').toCanon(350), 35000 / 6.89476, 'bar × 100 → kPa → the app pressure factor');
      assert.strictEqual(F.unitWord('MPa').toCanon(35), 35000 / 6.89476); assert.strictEqual(F.unitWord('kPa').toCanon(35000), 35000 / 6.89476);
      assert.strictEqual(F.unitWord('kg/m').toCanon(69.94), 69.94 / (0.45359237 / 0.3048)); assert.strictEqual(F.unitWord('ppf').toCanon(47), 47);
      assert.strictEqual(F.unitWord('jts').toCanon(12), 12);
      assert.strictEqual(F.unitWord('m').unit, 'm'); assert.strictEqual(F.unitWord('metres').metric, true); assert.strictEqual(F.unitWord('foot').unit, 'ft');
      assert.strictEqual(F.unitWord('#').unit, 'lb/ft'); assert.strictEqual(F.unitWord('mpa').unit, 'MPa'); assert.strictEqual(F.unitWord('inches').unit, 'in');
      assert.ok(Number.isNaN(F.unitWord('m').toCanon('2500')), 'toCanon takes numbers only');
      // the labels of the other categories resolve too
      [['lbf\u00b7ft', 'torque'], ['N\u00b7m', 'torque'], ['bbl/ft', 'capacity'], ['m\u00b3/m', 'capacity'], ['bbl', 'volume'], ['m3', 'volume'], ['kg', 'mass'], ['ppg', 'densityLiquid'],
        ['\u00b0C', 'temperature'], ['degF', 'temperature']].forEach((r) => assert.strictEqual((F.unitWord(r[0]) || {}).cat, r[1], r[0]));
      near(assert, F.unitWord('\u00b0C').toCanon(100), 212, 1e-9, '100 °C');
    },
  },
  {
    name: 'FM5 qty: the fixture rows; the unit decides the category; no unit = the display unit, assumed; unknown unit or no number → null',
    wp: WP, opts: false,
    run(app, assert) {
      const mk = (metric, dc) => engines({ files: ONLY, metric, dc }).F;
      qtyTable(assert, mk);
      const I = mk(false, false), M = mk(true, false);
      assert.deepStrictEqual(plain(I.qty('350 bar', 'length')), { v: 35000 / 6.89476, cat: 'pressure', unit: 'bar', assumed: false }, 'a pressure typed into a length slot says pressure');
      assert.deepStrictEqual(plain(M.qty('5.5 in', 'length')), { v: 5.5, cat: 'lengthSmall', unit: 'in', assumed: false });
      assert.deepStrictEqual(plain(I.qty('12 jts', 'count')), { v: 12, cat: 'count', unit: 'jt', assumed: false });
      assert.deepStrictEqual(plain(M.qty('244.5', 'lengthSmall')), { v: 244.5 / 25.4, cat: 'lengthSmall', unit: 'mm', assumed: true });
      assert.deepStrictEqual(plain(I.qty('5000', 'pressure')), { v: 5000, cat: 'pressure', unit: 'psi', assumed: true });
      assert.deepStrictEqual(plain(M.qty('35000', 'pressure')), { v: 35000 / 6.89476, cat: 'pressure', unit: 'kPa', assumed: true });
      assert.deepStrictEqual(plain(I.qty('42')), { v: 42, cat: null, unit: '', assumed: true }, 'no unit and no default category');
      assert.strictEqual(plain(M.qty("8200'", 'length')).v, 8200); assert.strictEqual(M.qty('2500m.', 'length').v, 2500 / 0.3048, 'a trailing full stop');
      assert.strictEqual(M.qty('2500 M', 'length').v, 2500 / 0.3048); assert.strictEqual(M.qty('\u2212 5 m', 'length'), null, 'a sign is glued to its number');
      ['', 'packer', 'm 2500', '2500 furlongs', '9-5/8', '3 1/2 in', '2500 m md', '1,23 m', '--5 m'].forEach((t) => assert.strictEqual(I.qty(t, 'length'), null, 'qty(' + JSON.stringify(t) + ') is null'));
      // point mode: '2,500 m' is 2500 m; comma mode: the comma is the decimal mark, so it is 2.5 m (the preview is the protection)
      assert.strictEqual(mk(true, false).qty('2,500 m', 'length').v, 2500 / 0.3048); assert.strictEqual(mk(true, true).qty('2,500 m', 'length').v, 2.5 / 0.3048);
      assert.strictEqual(mk(true, false).qty('2500,5 m', 'length'), null, 'a decimal comma is not read in point mode');
    },
  },
  {
    name: 'FM6 display text in both systems: depth / len / dia / lab / dv / fromDisp / cellText; 2500 m and 3000 m exact; no imperial token in Metric',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ONLY, metric: true, dc: false }), F = E.F, d2500 = 2500 / 0.3048, d3000 = 3000 / 0.3048;
      assert.strictEqual(F.metric(), true);
      assert.strictEqual(F.depth(d2500), '2,500.00 m'); assert.strictEqual(F.depth(d3000), '3,000.00 m'); assert.strictEqual(F.len(9.6 / 0.3048), '9.60 m');
      assert.strictEqual(F.dia(8.681), '220.5 mm'); assert.strictEqual(F.dia(9.625), '244.5 mm'); assert.strictEqual(F.dia(7), '177.8 mm');
      assert.strictEqual(F.sizeName(9.625), '9-5/8"', 'the size NAME stays an inch fraction in Metric');
      assert.strictEqual(F.lab('length', 'ft'), 'm'); assert.strictEqual(F.lab('lengthSmall', 'in'), 'mm'); assert.strictEqual(F.lab('pressure', 'psi'), 'kPa');
      assert.strictEqual(F.lab('linearMass', 'lb/ft'), 'kg/m'); assert.strictEqual(F.lab('torque', 'lbf\u00b7ft'), 'N\u00b7m'); assert.strictEqual(F.lab('volume', 'bbl'), 'm\u00b3');
      assert.strictEqual(F.dv(d2500, 'length'), 2500, 'dv is exact on round metres'); assert.strictEqual(F.fromDisp(2500, 'length'), d2500);
      [2500, 3000, 2480.25, 0.35, 1234.56, 3198].forEach((m) => {   // typed metres → canonical → cell text → typed again: the same double
        const c = F.fromDisp(m, 'length'), t = F.cellText(c, 'length');
        assert.strictEqual(t, String(m), 'cell text of ' + m + ' m'); assert.strictEqual(F.fromDisp(F.num(t), 'length'), c, m + ' m is stable through a cell edit');
      });
      assert.strictEqual(F.fmt(F.dv(47, 'linearMass'), 2, 2), '69.94', '47 lb/ft in kg/m'); assert.strictEqual(F.fmt(F.dv(5000, 'pressure'), 0, 0), '34,474');
      [F.depth(d2500), F.len(31.5), F.dia(3.5), F.lab('length', 'ft'), F.lab('pressure', 'psi'), F.lab('linearMass', 'lb/ft'), F.lab('mass', 'lb'), F.lab('capacity', 'bbl/ft'),
        F.lab('temperature', '\u00b0F'), F.lab('densityLiquid', 'ppg')].forEach((t) => assert.ok(!IMPERIAL_TOKEN.test(t), 'no imperial unit token in Metric text: ' + t));
      [NaN, null, undefined, Infinity, 'x'].forEach((v) => { assert.strictEqual(F.depth(v), '\u2014'); assert.strictEqual(F.len(v), '\u2014'); assert.strictEqual(F.dia(v), '\u2014'); assert.ok(Number.isNaN(F.dv(v, 'length'))); });
      // Imperial: nothing is converted, labels are the imperial ones
      E.state.metric = false;
      assert.strictEqual(F.depth(d2500), '8,202.10 ft'); assert.strictEqual(F.len(31.5), '31.50 ft'); assert.strictEqual(F.dia(8.681), '8.681 in'); assert.strictEqual(F.dia(7), '7 in');
      assert.strictEqual(F.lab('length', 'ft'), 'ft'); assert.strictEqual(F.lab('linearMass'), 'lb/ft'); assert.strictEqual(F.lab('linearMass', 'ppf'), 'ppf', 'the caller\'s imperial label wins');
      assert.strictEqual(F.dv(d2500, 'length'), d2500); assert.strictEqual(F.cellText(9.625, 'lengthSmall'), '9.625');
      // with the comma on the same texts carry a decimal comma and no groups
      E.state.metric = true; E.state.dc = true; E.win.WTS_numFormat = { decimalComma: () => E.state.dc };
      assert.strictEqual(F.depth(d2500), '2500,00 m'); assert.strictEqual(F.dia(8.681), '220,5 mm'); assert.strictEqual(F.cellText(F.fromDisp(2480.25, 'length'), 'length'), '2480,25');
    },
  },
  {
    name: 'FM7 the linear-mass category: added when the units layer is first seen, not at load; an existing one is left alone',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ONLY, metric: false, strip: true }), C = E.win.WTS_units.CATEGORIES;   // as built: the self-test is not in the app
      assert.ok(!('linearMass' in C), 'nothing is added at load');
      E.F.fmt(1, 0, 0); E.F.num('1'); E.F.sizeName(7);
      assert.ok(!('linearMass' in C), 'helpers that do not convert do not touch the layer');
      E.F.metric();
      assert.deepStrictEqual(plain(C.linearMass), { imperial: { unit: 'lb/ft', label: 'lb/ft', factor: 0.45359237 / 0.3048, offset: 0 }, metric: { unit: 'kg/m', label: 'kg/m', factor: 1, offset: 0 } });
      near(assert, C.linearMass.imperial.factor, 1.4881639435695537, 1e-15, 'lb/ft → kg/m');
      const E2 = engines({ files: ONLY, metric: true, strip: true }), own = { imperial: { unit: 'x', label: 'x', factor: 2, offset: 0 }, metric: { unit: 'y', label: 'y', factor: 1, offset: 0 } };
      E2.win.WTS_units.CATEGORIES.linearMass = own; E2.F.metric();
      assert.strictEqual(E2.win.WTS_units.CATEGORIES.linearMass, own, 'add-if-absent: an existing category is never replaced');
    },
  },
  {
    name: 'FM8 (app) the real units layer and number format: live factors = the fallback ones, 350 bar = 35,000.00 kPa, fixture rows, the 1,5 option',
    wp: WP,
    run(app, assert) {
      const W = app.win, F = W.WTS_schem_fmt, U = W.WTS_units, bare = engines({ files: ONLY }).F;
      assert.ok(F && typeof F.qty === 'function', 'WTS_schem_fmt is in the app build');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console error at load');
      assert.ok(!('linearMass' in U.CATEGORIES), 'no category added at load');
      assert.strictEqual(F.metric(), false);
      assert.strictEqual(U.CATEGORIES.linearMass.imperial.factor, 0.45359237 / 0.3048, 'added on first use');
      // the fallback factors of the module are the live display factors (so a number means the same with and without the host)
      const METRIC_UNIT = { length: 'm', lengthSmall: 'mm', pressure: 'kPa', torque: 'N\u00b7m', capacity: 'm3/m', volume: 'm3', mass: 'kg', densityLiquid: 'kg/L', temperature: '\u00b0C', linearMass: 'kg/m' };
      FX.FMT_CATS.forEach((cat) => {
        assert.ok(U.CATEGORIES[cat], 'the units layer has ' + cat);
        const live = U.convertCategory(1000, cat, 'imperial', 'metric'), back = bare.unitWord(METRIC_UNIT[cat]).toCanon(live);
        assert.ok(Math.abs(back - 1000) <= 1e-6, cat + ': fallback factor = live factor (' + back + ')');
      });
      // Imperial, point mode
      assert.strictEqual(F.depth(2500 / 0.3048), '8,202.10 ft'); assert.strictEqual(F.dia(8.681), '8.681 in'); assert.strictEqual(F.fmt(-0.0001, 0, 2), '0');
      const TEXTS = ['2500', '2,500', '2500,5', '1 234,5', '1,234.5', '1.234,5', '9,625', '9.625', '12,5', '10 000', '9-5/8', '2500m', '', 'abc', '1e3', '\u22125'];
      const same = (t) => { const a = F.num(t), b = t.trim() === '' ? null : W.WTS_numFormat.parse(t); return a === b || (Number.isNaN(a) && Number.isNaN(b)); };
      TEXTS.forEach((t) => assert.ok(same(t), 'F.num(' + JSON.stringify(t) + ') = the app parser, point mode'));
      // Metric
      U.setSystem('metric');
      assert.strictEqual(F.metric(), true);
      assert.strictEqual(F.depth(2500 / 0.3048), '2,500.00 m'); assert.strictEqual(F.len(9.6 / 0.3048), '9.60 m'); assert.strictEqual(F.dia(8.681), '220.5 mm');
      assert.strictEqual(F.lab('linearMass', 'lb/ft'), 'kg/m'); assert.strictEqual(F.lab('pressure', 'psi'), 'kPa'); assert.strictEqual(F.lab('torque', 'lbf\u00b7ft'), 'N\u00b7m');
      const bar = F.qty('350 bar', 'pressure');
      assert.strictEqual(F.fmt(F.dv(bar.v, 'pressure'), 2, 2), '35,000.00', '350 bar shows back as 35,000.00 kPa (no residue)');
      assert.strictEqual(F.fmt(F.dv(F.qty('35 MPa', 'pressure').v, 'pressure'), 2, 2), '35,000.00');
      assert.strictEqual(F.fmt(F.dv(F.qty('69.94 kg/m', 'linearMass').v, 'linearMass'), 2, 2), '69.94');
      [2500, 3000, 2480.25].forEach((m) => { const c = F.qty(m + ' m', 'length').v; assert.strictEqual(c, m / 0.3048); assert.strictEqual(F.cellText(c, 'length'), String(m)); });
      assert.strictEqual(F.qty('3000', 'length').v, 3000 / 0.3048); assert.strictEqual(F.qty('3000', 'length').unit, 'm');
      sizesTable(assert, (dc) => { W.WTS_a11y.decimalComma(!!dc); return F; });
      qtyTable(assert, (metric, dc) => { U.setSystem(metric ? 'metric' : 'imperial'); W.WTS_a11y.decimalComma(!!dc); return F; });
      // the 1,5 option
      U.setSystem('metric'); W.WTS_a11y.decimalComma(true);
      assert.strictEqual(F.dc(), true);
      assert.strictEqual(F.depth(2500 / 0.3048), '2500,00 m'); assert.strictEqual(F.dia(8.681), '220,5 mm'); assert.strictEqual(F.cellText(2480.25 / 0.3048, 'length'), '2480,25');
      assert.strictEqual(F.qty('2500,5 m', 'length').v, 2500.5 / 0.3048); assert.strictEqual(F.qty('2,500 m', 'length').v, 2.5 / 0.3048);
      TEXTS.forEach((t) => assert.ok(same(t), 'F.num(' + JSON.stringify(t) + ') = the app parser, comma mode'));
      W.WTS_a11y.decimalComma(false); U.setSystem('imperial');
      assert.strictEqual(F.depth(2500 / 0.3048), '8,202.10 ft');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console error');
    },
  },
  {
    name: 'FM10 (lane L5) unit spellings, the feet mark, glued and spaced numbers and groups as the typed commands read them',
    wp: WP, opts: false,
    run(app, assert) {
      [['metres', 'length'], ['METERS', 'length'], ['Feet', 'length'], ['foot', 'length'], ["'", 'length'], ['M', 'length'], ['FT', 'length'], ['mm', 'lengthSmall'],
        ['inches', 'lengthSmall'], ['"', 'lengthSmall'], ['bar', 'pressure'], ['MPa', 'pressure'], ['KPA', 'pressure'], ['psi', 'pressure'], ['lb/ft', 'linearMass'],
        ['#', 'linearMass'], ['kg/m', 'linearMass']].forEach(([w, cat]) => {
        const F = engines({ files: ONLY, metric: true, dc: false }).F, u = F.unitWord(w);
        assert.ok(u && u.cat === cat, 'unitWord(' + JSON.stringify(w) + ') → ' + cat + ' (' + JSON.stringify(u && u.cat) + ')');
      });
      ['furlongs', 'm/s', 'kg', ''].forEach((w) => { const F = engines({ files: ONLY, metric: true, dc: false }).F; const u = F.unitWord(w); assert.ok(!u || u.cat !== 'length', JSON.stringify(w) + ' is no length unit'); });
      const P = engines({ files: ONLY, metric: true, dc: false }).F, C = engines({ files: ONLY, metric: true, dc: true }).F;
      [['2500m', 2500 / 0.3048], ['2 500 m', 2500 / 0.3048], ['2,500 m', 2500 / 0.3048], ["8200'", 8200], ['8,200 ft', 8200], ['2500.5 M', 2500.5 / 0.3048]].forEach(([t, v]) => {
        const q = P.qty(t, 'length'); assert.ok(q && Math.abs(q.v - v) <= 1e-9 * v && q.assumed === false, 'point mode ' + JSON.stringify(t) + ' → ' + (q && q.v));
      });
      [['2500,5 m', 2500.5 / 0.3048], ['2 500,5 m', 2500.5 / 0.3048], ['2,5 m', 2.5 / 0.3048], ['2.500,5 m', 2500.5 / 0.3048]].forEach(([t, v]) => {
        const q = C.qty(t, 'length'); assert.ok(q && Math.abs(q.v - v) <= 1e-9 * v, '1,5 mode ' + JSON.stringify(t) + ' → ' + (q && q.v));
      });
      assert.strictEqual(P.qty('2500,5 m', 'length'), null, 'point mode: 2500,5 is not a number');
      assert.strictEqual(P.qty('350 bar', 'length') && P.qty('350 bar', 'length').cat, 'pressure', 'the unit decides the category');
      const a = P.qty('3000', 'length'); assert.ok(a.assumed === true && a.unit === 'm', 'no unit: the display unit, said');
      [['9 5/8"', 9.625], ['9-5/8 "', 9.625], ['3 1/2', 3.5], ['88.9 mm', 3.5]].forEach(([t, v]) => { const z = P.parseSize(t); assert.ok(z && Math.abs(z.in - v) < 1e-9, 'size ' + JSON.stringify(t) + ' → ' + JSON.stringify(z)); });
    },
  },
  {
    name: 'FM9 esc: the five characters; null and numbers; a hostile name stays text',
    wp: WP, opts: false,
    run(app, assert) {
      const F = engines({ files: ONLY }).F;
      assert.strictEqual(F.esc('<img src=x onerror=1>'), '&lt;img src=x onerror=1&gt;');
      assert.strictEqual(F.esc('a & b "c" \'d\''), 'a &amp; b &quot;c&quot; &#39;d&#39;');
      assert.strictEqual(F.esc(null), ''); assert.strictEqual(F.esc(undefined), ''); assert.strictEqual(F.esc(9.625), '9.625');
    },
  },
];
