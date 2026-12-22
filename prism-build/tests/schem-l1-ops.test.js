// Release 6.0 Wave 1, lane L1 — Well Schematic Builder operations beyond the placement rule: space-out, assemblies and groups, casing layouts
// and string templates in the catalogue's function form, the Well Performance hand-off, the depth context of a survey, and speed
// (49-calc-schem-model.js, 49-calc-schem-checks.js; docs/WELL-SCHEMATIC-PLAN.md sections 4.2 and 14). Expected values by hand.
//
//   OP1  spaceOut: the pup combination with the largest sum not past the depth (fewest pups on a tie), below the hanger at the string top,
//        one group, the rows below named; the remainder it cannot make up (SNAPPED); nothing short enough; refusals; exact against a
//        brute force over every subset of 12 pups (seeded), 24 pups under 5 ms
//   OP2  insertAssembly: one result, one group tag, the rows in order, placeholder lengths said; group / ungroup
//   OP3  applyLayout and applyTemplate with the catalogue's function form (a layout build(o), a template plan(M, sid, o) with lines): the
//        strings and rows as given, a 30 in conductor keeps its OD and a blank bore, a slotted liner of its own pipe kind, the template's
//        lines to its tools, refusals passed through (TOO_SHORT → BAD_LEN); a pipe run of another kind takes nothing of the string's pipe;
//        the template's string kind adopted with a KIND_SET note (review L1-V4)
//   OP4  wp.exportTo / wp.importFrom through the real well model: A-1's five intervals as the model's cleaner keeps them, a round trip with
//        the same depths and sizes, the perforations and datum; the Well Performance fixtures oilWell / gasWell (casing listed from the tubing
//        shoe = casing from the surface, a tapered tubing string); LOCKED while the model holds integrity ratings, the 10-row limit
//   OP5  ctxFromSurvey through WTS_wellbore.surveyMC: a 90° build over 1,000 ft by hand, [md, tvd] rows, no survey (vertical); depths(M, ctx)
//   OP6  speed on a 300-row string: depths under 1 ms, every operation under 5 ms (medians; the fail lines are twice the plan's budgets so a
//        loaded runner does not flake); checks and stats measured
//   OP7  rule 2 and setBottom on a casing shoe track (fixture L1.SHOETRACK, by hand): the float collar, shoe-track joints and shoe stay last
//        and move with the bottom; the kind-word fallback, a floatEq entry and a floatEq:false entry (review L1-V1)
'use strict';

const WP = 'WSB-L1';
const FX = require('./_schem-shapes.js');
const L1 = require('./_schem-l1.js');
const env = require('./_schem-env.js');
const { errors, plain, freeze } = env;

const X = FX.L1;
const near = (assert, a, b, m, tol) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= (tol || 1e-9), m + ': ' + a + ' vs ' + b);
const codes = (notes) => plain(notes).map((n) => n.code).sort();
// a seeded generator (the tests are deterministic)
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

module.exports = [
  {
    name: 'OP1 spaceOut: the best pup combination below the hanger, one group, moved rows named; the remainder; nothing short enough; refusals; exact against a brute force',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, op = S.op, A = freeze(plain(FX.FIX.wellA));
      assert.deepStrictEqual(errors(E), []);
      // A-1 tubing ends at 7,594 ft. To 7,612 ft: 18 ft from pups of 2, 4, 6, 8, 10 → 10 + 8 (two pups; 2 + 6 + 10 and 4 + 6 + 8 need three)
      let r = op.spaceOut(A, 's5', 7612, [2, 4, 6, 8, 10]);
      assert.ok(r.ok, JSON.stringify(r.error)); assert.deepStrictEqual(Object.keys(r), FX.SHAPE.opOk);
      let M = plain(r.M), s = M.strings.filter((x) => x.id === 's5')[0], D = plain(S.depths(M)).byString.s5;
      assert.strictEqual(D.bot, 7612, 'the bottom lands on 7,612 ft');
      assert.deepStrictEqual(s.rows.slice(0, 2).map((x) => [x.kind, x.len_ft, x.grp]), [['pup', 10, 'Space-out'], ['pup', 8, 'Space-out']], 'longest first, at the top (no hanger), one group');
      assert.deepStrictEqual(plain(r.sel), s.rows.slice(0, 2).map((x) => x.id));
      assert.ok(codes(r.notes).includes('EXTENDED') && codes(r.notes).includes('PUSHED'), codes(r.notes).join());
      const ext = plain(r.notes).filter((n) => n.code === 'EXTENDED')[0]; assert.strictEqual(ext.by_ft, 18);
      const pushed = [].concat(...plain(r.notes).filter((n) => n.code === 'PUSHED').map((n) => n.ids));
      assert.deepStrictEqual(pushed, ['r12', 'r13', 'r14', 'r15', 'r16', 'r17', 'r18', 'r19', 'r20', 'r21'], 'every row below is named');
      // the pups take the string's pipe size, never a length of their own
      assert.deepStrictEqual([s.rows[0].od_in, s.rows[0].id_in, s.rows[0].wt_ppf], [3.5, 2.992, 9.3]);
      // to 7,601.30 ft: 7.30 ft missing, the best is one 6 ft pup; 1.30 ft remain (SNAPPED, achieved − asked)
      r = op.spaceOut(A, 's5', 7601.3, [2, 4, 6, 8, 10]);
      near(assert, plain(S.depths(r.M)).byString.s5.bot, 7600, 'lands at 7,600 ft');
      const sn = plain(r.notes).filter((n) => n.code === 'SNAPPED')[0]; near(assert, sn.by_ft, -1.3, 'the remainder', 1e-6); assert.ok(/cannot be made up/.test(sn.text), sn.text);
      // 1 ft missing and the shortest pup is 2 ft: nothing goes in, the model is unchanged, said
      r = op.spaceOut(A, 's5', 7595, [2, 4]);
      assert.ok(r.ok); assert.deepStrictEqual(plain(r.sel), []); assert.deepStrictEqual(codes(r.notes), ['SNAPPED']); assert.strictEqual(plain(S.depths(r.M)).byString.s5.bot, 7594);
      // exactly at the bottom: nothing to do
      r = op.spaceOut(A, 's5', 7594, [2]); assert.ok(r.ok); assert.deepStrictEqual(plain(r.notes), []);
      // a hanger at the string top: the pups go in below it; {len_ft, n} pups
      const H = L1.build(S, { id: 'H', strings: [{ id: 's1', role: 'tubing', kind: 'tubing', name: 'Tubing', top: 0, pipe: 't35', rows: [['r2', 'hanger_tbg', 1], ['r3', 'pipe', 3000]] }] });
      r = op.spaceOut(freeze(H), 's1', 3013, [{ len_ft: 4, n: 3 }, { len_ft: 6, n: 2 }]);
      s = plain(r.M).strings[0];
      // 12 ft missing: 6 + 6 (two pups) rather than 4 + 4 + 4 (three); 1 ft remains
      assert.deepStrictEqual(s.rows.map((x) => [x.kind, x.len_ft]), [['hanger_tbg', 1], ['pup', 6], ['pup', 6], ['tubing', 3000]]);
      // refusals
      assert.strictEqual(op.spaceOut(A, 's5', 7000, [2]).error.code, 'BAD_DEPTH', 'above the bottom: lay down a joint first');
      assert.strictEqual(op.spaceOut(A, 's5', 7612, []).error.code, 'BAD_LEN'); assert.strictEqual(op.spaceOut(A, 's5', NaN, [2]).error.code, 'BAD_DEPTH');
      assert.strictEqual(op.spaceOut(A, 's9', 7612, [2]).error.code, 'NO_STRING');
      assert.strictEqual(op.spaceOut(A, 's5', 7612, new Array(X.consts.MAX_PUPS + 1).fill(2)).error.code, 'TOO_BIG');
      // exact: the best sum against every subset of 12 pups (seeded), and the fewest pups on a tie
      const R = rng(7);
      for (let t = 0; t < 40; t++) {
        const pups = Array.from({ length: 12 }, () => Math.round((2 + R() * 18) * 2) / 2), need = Math.round(R() * 80 * 2) / 2 + 1;
        let best = 0, fewest = 0;
        for (let m = 0; m < 4096; m++) {
          let sum = 0, n = 0; for (let i = 0; i < 12; i++) if (m & (1 << i)) { sum += pups[i]; n++; }
          if (sum <= need + 1e-9 && (sum > best + 1e-9 || (Math.abs(sum - best) <= 1e-9 && n < fewest))) { best = sum; fewest = n; }
        }
        const q = op.spaceOut(A, 's5', 7594 + need, pups);
        assert.ok(q.ok, JSON.stringify(q.error));
        near(assert, plain(S.depths(q.M)).byString.s5.bot, 7594 + best, 'case ' + t + ' best sum', 1e-6);
        assert.strictEqual(plain(q.sel).length, fewest, 'case ' + t + ' fewest pups');
      }
      // 24 pups: well under 5 ms
      const many = Array.from({ length: 24 }, (v, i) => 2 + (i % 7) * 1.5), t0 = process.hrtime.bigint();
      for (let k = 0; k < 10; k++) op.spaceOut(A, 's5', 7650.25, many);
      const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 10;
      assert.ok(ms < 10, 'spaceOut with 24 pups: ' + ms.toFixed(2) + ' ms (plan: under 5 ms; fail line twice that for a loaded runner)');
    },
  },
  {
    name: 'OP2 insertAssembly: one result, one group tag, rows in order, placeholder lengths said; group and ungroup',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, op = S.op, A = freeze(plain(FX.FIX.wellA));
      // above the packer r17 (index 5): a nipple 2 ft (placeholder) and a sleeve 4 ft (entered), tally mode → the rows below move 6 ft
      let r = op.insertAssembly(A, 's5', 5, [{ kind: 'nipple' }, { kind: 'sleeve', len_ft: 4 }], 'Upper assembly', { mode: 'push' });
      assert.ok(r.ok, JSON.stringify(r.error));
      let s = plain(r.M).strings.filter((x) => x.id === 's5')[0];
      assert.deepStrictEqual(s.rows.slice(5, 8).map((x) => [x.kind, x.grp || '']), [['nipple', 'Upper assembly'], ['sleeve', 'Upper assembly'], ['packer', '']]);
      assert.deepStrictEqual(plain(r.sel), [s.rows[5].id, s.rows[6].id]);
      assert.ok(codes(r.notes).includes('NOMINAL_LEN'), 'the nipple has a placeholder length: ' + codes(r.notes).join());
      assert.strictEqual(s.rows[5].lenNom, true); assert.ok(!s.rows[6].lenNom);
      const nl = s.rows[5].len_ft; assert.strictEqual(plain(S.depths(r.M)).byString.s5.bot, 7594 + nl + 4);
      // Keep depths: the run below (r16, 7,450 … 7,512 ft) gives the length and the bottom stays
      r = op.insertAssembly(A, 's5', 5, [{ kind: 'sleeve', len_ft: 4 }], '', { mode: 'fit' });
      assert.strictEqual(plain(S.depths(r.M)).byString.s5.bot, 7594); assert.ok(codes(r.notes).includes('TOOK'));
      assert.ok(/^g\d+$/.test(plain(r.M).strings.filter((x) => x.id === 's5')[0].rows[5].grp), 'a tag is made when none is given');
      // group and ungroup
      r = op.group(A, 's5', ['r17', 'r19'], 'Tail'); assert.ok(r.ok);
      s = plain(r.M).strings.filter((x) => x.id === 's5')[0];
      assert.deepStrictEqual(s.rows.filter((x) => x.grp === 'Tail').map((x) => x.id), ['r17', 'r19']);
      const u = op.ungroup(freeze(plain(r.M)), 's5', 'Tail'); assert.deepStrictEqual(plain(u.sel), ['r17', 'r19']);
      assert.ok(!plain(u.M).strings.filter((x) => x.id === 's5')[0].rows.some((x) => x.grp), 'no group left');
      assert.strictEqual(op.ungroup(A, 's5', 'None').error.code, 'NO_ROW'); assert.strictEqual(op.group(A, 's5', ['r99'], 'x').error.code, 'NO_ROW');
      assert.strictEqual(op.insertAssembly(A, 's5', 99, [{ kind: 'nipple' }], 'x').error.code, 'BAD_ORDER'); assert.strictEqual(op.insertAssembly(A, 's5', 0, [], 'x').error.code, 'BAD_KIND');
    },
  },
  {
    name: 'OP3 applyLayout / applyTemplate in the catalogue\'s function form: strings and rows as given, a conductor outside the table, a slotted liner, template lines, refusals passed through',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, op = S.op, L = E.L;
      // doubles in the wave-1 catalogue's shape (plan section 14, L2): a slotted pipe kind and drill collars, a layout build(o), a template plan()
      L.ENTRIES.slotpipe = { key: 'slotpipe', cat: 'sand', name: 'Slotted liner', abbr: 'SL', syn: ['slotted liner'], sym: 'slotted', pipe: true, role: 'casing', roles: ['casing'], fields: [] };
      L.ENTRIES.collars = { key: 'collars', cat: 'drilling', name: 'Drill collars', abbr: 'DC', syn: ['drill collars'], sym: 'collars', pipe: true, role: 'tubing', roles: ['tubing'], fields: [] };
      L.LAYOUTS.dbl = { key: 'dbl', name: 'Double', build(o) {
        const prod = (o && o.prod_ft) || 9000;
        if (prod < 1000) return { ok: false, error: { code: 'BAD_ORDER', text: 'The production shoe must be below the conductor.' } };
        return { ok: true, strings: [
          { kind: 'conductor', name: 'Conductor', type: 'casing', od_in: 30, wt_ppf: null, top_ft: 0, shoe_ft: 300, hole_in: 36, toc_ft: 0 },
          { kind: 'production', name: 'Production casing', type: 'casing', od_in: 7, wt_ppf: 26, grade: 'L80', jt_ft: 40, top_ft: 0, shoe_ft: prod, hole_in: 8.5, toc_ft: prod - 2000 },
          { kind: 'slotted', name: 'Slotted liner', type: 'liner', pipe: 'slotpipe', od_in: 4.5, wt_ppf: 11.6, jt_ft: 40, top_ft: prod - 100, shoe_ft: prod + 500, hole_in: 6, toc_ft: null }],
        openHole: { dia_in: 6, td_ft: prod + 500 }, notes: ['example'] };
      } };
      let r = op.applyLayout(freeze(plain(FX.FIX.wellA)), 'dbl', { prod_ft: 8000 });
      assert.ok(r.ok, JSON.stringify(r.error));
      const cas = plain(r.M).strings.filter((x) => x.role === 'casing');
      assert.deepStrictEqual(cas.map((x) => [x.kind, x.pipe.kind, x.pipe.od_in, x.pipe.id_in, x.top_ft]), [['conductor', 'casing', 30, null, 0], ['production', 'casing', 7, 6.276, 0], ['slotted', 'slotpipe', 4.5, 4, 7900]],
        'a 30 in conductor keeps its OD with a blank bore; 7 in 26 lb/ft bore from the table; the slotted liner of its own pipe kind');
      const D = plain(S.depths(r.M));
      assert.deepStrictEqual(cas.map((x) => D.byString[x.id].bot), [300, 8000, 8500]); assert.deepStrictEqual(plain(r.M).openHole, { dia_in: 6, td_ft: 8500 });
      assert.deepStrictEqual(cas.map((x) => x.rows[0].kind), ['casing', 'casing', 'slotpipe']);
      assert.ok(codes(r.notes).includes('LINE_REMOVED') === false && plain(r.M).strings.some((x) => x.id === 's5'), 'the tubing stays');
      r = op.applyLayout(freeze(plain(FX.FIX.wellA)), 'dbl', { prod_ft: 500 });
      assert.deepStrictEqual([r.error.code, r.error.text], ['BAD_ORDER', 'The production shoe must be below the conductor.'], 'the catalogue\'s refusal');
      // a template plan(M, sid, o): rows top-down fitted to o.bottom_ft, a control line to the valve (row 2), drill collars of their own size
      L.TEMPLATES.dbl = { key: 'dbl', name: 'Double', role: 'tubing', plan(M, sid, o) {
        const b = o.bottom_ft;
        if (b < 400) return { ok: false, error: { code: 'TOO_SHORT', text: 'The string is too short for its tools.' } };
        return { ok: true, rows: [{ kind: 'pup', len_ft: 10, lenNom: true }, { kind: 'tubing', len_ft: 290 }, { kind: 'sssv', len_ft: 6, lenNom: true }, { kind: 'tubing', len_ft: b - 300 - 6 - 62 - 6 - 2 },
          { kind: 'collars', len_ft: 62, jt_ft: 31 }, { kind: 'packer', len_ft: 6, lenNom: true }, { kind: 'guide', len_ft: 2, lenNom: true }],
          lines: [{ kind: 'hyd', name: 'Control line', row: 2, side: 'L', ch: 1 }], notes: ['example'] };
      } };
      const T = freeze(plain(op.removeLine(freeze(plain(FX.FIX.wellA)), 'l27').M));
      r = op.applyTemplate(T, 's5', 'dbl', { bottom_ft: 8000 });
      assert.ok(r.ok, JSON.stringify(r.error));
      const s = plain(r.M).strings.filter((x) => x.id === 's5')[0], d = plain(S.depths(r.M)).byString.s5;
      assert.deepStrictEqual(s.rows.map((x) => [x.kind, x.len_ft]), [['pup', 10], ['tubing', 290], ['sssv', 6], ['tubing', 7624], ['collars', 62], ['packer', 6], ['guide', 2]]);
      assert.strictEqual(d.bot, 8000, 'the bottom as asked');
      assert.deepStrictEqual([s.rows[1].od_in, s.rows[1].wt_ppf], [3.5, 9.3], 'a run of the string\'s pipe takes S.pipe');
      assert.ok(s.rows[4].od_in === undefined && s.rows[4].wt_ppf === undefined && s.rows[4].jt_ft === 31, 'drill collars take nothing of the tubing: ' + JSON.stringify(s.rows[4]));
      const ln = plain(r.M).lines; assert.strictEqual(ln.length, 1);
      assert.deepStrictEqual([ln[0].kind, ln[0].sid, ln[0].toRow, ln[0].name], ['hyd', 's5', s.rows[2].id, 'Control line'], 'the template\'s line ends at its valve');
      assert.ok(plain(r.sel).includes(ln[0].id), 'the line is selected with the rows');
      assert.deepStrictEqual(plain(S.checks(r.M)).filter((c) => c.code === 'VALVE_NO_LINE'), [], 'the valve has its line');
      r = op.applyTemplate(T, 's5', 'dbl', { bottom_ft: 300 });
      assert.deepStrictEqual([r.error.code, r.error.text], ['BAD_LEN', 'The string is too short for its tools.'], 'TOO_SHORT reads as BAD_LEN with the catalogue\'s words');
      // a template answering only rows() (no plan) still works; one that throws is refused, never thrown
      L.TEMPLATES.rowsOnly = { key: 'rowsOnly', role: 'tubing', rows(M, sid, o) { return [{ kind: 'tubing', len_ft: o.bottom_ft - 2 }, { kind: 'guide', len_ft: 2 }]; } };
      r = op.applyTemplate(T, 's5', 'rowsOnly', { bottom_ft: 5000 }); assert.ok(r.ok); assert.strictEqual(plain(S.depths(r.M)).byString.s5.bot, 5000);
      L.TEMPLATES.bad = { key: 'bad', role: 'tubing', plan() { throw new Error('boom'); } };
      assert.strictEqual(op.applyTemplate(T, 's5', 'bad', { bottom_ft: 5000 }).error.code, 'BAD_KIND');
      // the template's string kind (review L1-V4): a work-string template on production tubing makes it a work string, said (KIND_SET);
      // a production template on a work string makes it tubing; a long string stays long; casing kinds are never touched
      L.TEMPLATES.wk = { key: 'wk', name: 'Landing string', role: 'tubing', kind: 'work', rows(M, sid, o) { return [{ kind: 'tubing', len_ft: o.bottom_ft - 2 }, { kind: 'guide', len_ft: 2 }]; } };
      L.TEMPLATES.pr = { key: 'pr', name: 'Production', role: 'tubing', kind: 'tubing', rows(M, sid, o) { return [{ kind: 'tubing', len_ft: o.bottom_ft - 2 }, { kind: 'guide', len_ft: 2 }]; } };
      const kindOf = (res) => plain(res.M).strings.filter((x) => x.id === 's5')[0].kind;
      assert.strictEqual(plain(T).strings.filter((x) => x.id === 's5')[0].kind, 'tubing');
      r = op.applyTemplate(T, 's5', 'wk', { bottom_ft: 5000 });
      assert.ok(r.ok); assert.strictEqual(kindOf(r), 'work'); assert.ok(X.opNotes.includes('KIND_SET'));
      const ks = plain(r.notes).filter((n) => n.code === 'KIND_SET');
      assert.strictEqual(ks.length, 1); assert.deepStrictEqual(Object.keys(ks[0]), ['code', 'text'].concat(X.noteKeys.KIND_SET)); assert.deepStrictEqual(ks[0].ids, ['s5']);
      assert.ok(/Work string/.test(ks[0].text) && /Landing string/.test(ks[0].text) && ks[0].text.length < 300, ks[0].text);
      assert.deepStrictEqual(plain(S.normalize(plain(r.M)).fixes), [], 'the result stays normal');
      const Wk = freeze(plain(r.M));
      r = op.applyTemplate(Wk, 's5', 'wk', { bottom_ft: 5000 }); assert.ok(r.ok && !codes(r.notes).includes('KIND_SET'), 'already a work string');
      r = op.applyTemplate(Wk, 's5', 'pr', { bottom_ft: 5000 }); assert.strictEqual(kindOf(r), 'tubing'); assert.ok(codes(r.notes).includes('KIND_SET'));
      const Lg = plain(T); Lg.strings.filter((x) => x.id === 's5')[0].kind = 'long';
      r = op.applyTemplate(freeze(Lg), 's5', 'pr', { bottom_ft: 5000 }); assert.strictEqual(kindOf(r), 'long', 'a long string stays long'); assert.ok(!codes(r.notes).includes('KIND_SET'));
      r = op.applyTemplate(freeze(Lg), 's5', 'wk', { bottom_ft: 5000 }); assert.strictEqual(kindOf(r), 'work');
    },
  },
  {
    name: 'OP4 wp.exportTo / importFrom through the real well model: A-1 intervals, a round trip with the same depths, perforations and datum, LOCKED, the 10-row limit',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load({ all: true }), S = E.S, Mm = E.win.WTS_wp_model, A = freeze(plain(FX.FIX.wellA));
      assert.ok(Mm && typeof Mm.validate === 'function', 'the real well model is loaded');
      const x = plain(S.wp.exportTo(A));
      assert.deepStrictEqual(Object.keys(x), X.wpExport); assert.strictEqual(x.ok, true); assert.deepStrictEqual(x.said, []);
      // inner strings first, then the casing from the inside out; one interval of one size each (the tools between belong to them)
      const rows = x.patch.strings;
      assert.ok(rows.length <= X.wpMax);
      rows.forEach((r) => assert.deepStrictEqual(Object.keys(r), X.wpRow, 'row keys'));
      assert.deepStrictEqual(rows.map((r) => [r.kind, r.tubKey, r.od, r.id, r.topMd, r.botMd]), [
        ['tubing', 'tubing-3.5-9.3', 3.5, 2.992, 0, 7594], ['liner', 'liner-7-29', 7, 6.184, 7700, 10180], ['casing', 'casing-9.625-47', 9.625, 8.681, 0, 8000],
        ['casing', 'casing-13.375-68', 13.375, 12.415, 0, 2000], ['casing', 'casing-20-94', 20, 19.124, 0, 320]]);
      rows.forEach((r) => near(assert, r.wall, (r.od - r.id) / 2, r.tubKey + ' wall'));
      // the well model's own cleaner keeps every row as it is
      const v = plain(Mm.validate({ strings: rows })); assert.deepStrictEqual(v.warnings, []); assert.deepStrictEqual(v.rec.strings, rows);
      // a round trip: the same strings at the same depths and sizes, the perforations and the datum
      const im = S.wp.importFrom(freeze(plain(S.blank())), { well: { strings: rows, perfTopMd: 9850, perfBotMd: 9910, datum: 'GL' } });
      assert.ok(im.ok, JSON.stringify(im.error));
      const IM = plain(im.M), D = plain(S.depths(IM));
      assert.deepStrictEqual(codes(im.notes), ['IMPORTED']); assert.deepStrictEqual(plain(im.notes)[0].ids, plain(im.sel));
      assert.deepStrictEqual(IM.strings.map((s) => [s.role, s.kind, s.pipe.od_in, s.pipe.id_in, s.pipe.wt_ppf, D.byString[s.id].top, D.byString[s.id].bot]), [
        ['casing', 'conductor', 20, 19.124, 94, 0, 320], ['casing', 'surface', 13.375, 12.415, 68, 0, 2000], ['casing', 'production', 9.625, 8.681, 47, 0, 8000],
        ['casing', 'liner', 7, 6.184, 29, 7700, 10180], ['tubing', 'tubing', 3.5, 2.992, 9.3, 0, 7594]]);
      assert.deepStrictEqual(IM.perfs.map((p) => [p.top_ft, p.bot_ft, p.status]), [[9850, 9910, 'open']]); assert.strictEqual(IM.ref.datum, 'GL');
      assert.deepStrictEqual(plain(S.wp.exportTo(IM)).patch.strings, rows, 'exported again: the same rows');
      // a model authored in Well Performance lists the flow path: tubing from the surface, then the 7 in casing only below the tubing shoe.
      // That row is read as casing from the surface (else it would be a liner with nothing around its top and the tubing outside any casing)
      const WF = require('./_wellperf-shapes.js'), xo = E.L.entry('xover').len_ft;
      [['oilWell', [['production', 7, 0, 8100]], [['tubing', 7950, 2.875]], 7950], ['gasWell', [['production', 7, 0, 10100]], [['tubing', 5000, 3.5], ['xover', xo, undefined], ['tubing', 4850 - xo, 2.875]], 9850]].forEach(([k, cas, tub, bot]) => {
        const q = S.wp.importFrom(freeze(plain(S.blank())), plain(WF.FIX[k]));
        assert.ok(q.ok, k + ': ' + JSON.stringify(q.error));
        const Q = plain(q.M), DQ = plain(S.depths(Q));
        assert.deepStrictEqual(Q.strings.filter((x) => x.role === 'casing').map((x) => [x.kind, x.pipe.od_in, DQ.byString[x.id].top, DQ.byString[x.id].bot]), cas, k + ': casing from the surface');
        const t = Q.strings.filter((x) => x.role === 'tubing')[0];
        assert.deepStrictEqual(t.rows.map((x) => [x.kind, x.len_ft, x.od_in]), tub, k + ': the tubing (tapered with a crossover in gasWell)'); assert.strictEqual(DQ.byString[t.id].bot, bot);
        assert.ok(/read as casing from the surface/.test(plain(q.notes)[0].text), plain(q.notes)[0].text);
        assert.deepStrictEqual(plain(S.checks(Q)).filter((c) => c.sev !== 'note').map((c) => c.code), ['REF_MISSING'], k + ': nothing else open (a blank model has no datum elevation)');
      });
      // LOCKED while the well model holds integrity ratings (plan D9); nothing to import; not a model
      assert.strictEqual(S.wp.exportTo(A, { wp: { integrity: { ratings: [{ str: 0, grade: 'L80' }] } } }).error.code, 'LOCKED');
      assert.strictEqual(S.wp.importFrom(A, { well: { strings: [] } }).error.code, 'NO_STRING'); assert.strictEqual(S.wp.importFrom(null, {}).error.code, 'BAD_KIND');
      // a tool string with no sizes is left out and said; over 10 rows the outermost casing is left out and said
      const B = plain(FX.FIX.wellA);
      for (let i = 0; i < 6; i++) B.strings.splice(1, 0, Object.assign(plain(B.strings[1]), { id: 's' + (60 + i), name: 'Extra ' + i, rows: [{ id: 'r' + (70 + i), kind: 'casing', name: 'Casing', len_ft: 2000, od_in: 13.375, id_in: 12.415, wt_ppf: 68, grade: 'L80', jt_ft: 40, count: 50 }] }));
      B.next = 90;
      const big = plain(S.wp.exportTo(freeze(B)));
      assert.strictEqual(big.patch.strings.length, 10); assert.ok(big.said.some((t) => /up to 10 rows/.test(t) && /Conductor/.test(t)), big.said.join(' | '));
    },
  },
  {
    name: 'OP5 ctxFromSurvey through WTS_wellbore.surveyMC: a 90° build over 1,000 ft by hand, [md, tvd] rows, no survey; depths(M, ctx) carry TVD',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S;
      // vertical to 1,000 ft, then 0° → 90° over 1,000 ft: radius 1000 / (π / 2) = 636.6198 ft; TVD at 2,000 ft = 1000 + R; at 1,500 ft the
      // hole is at 45°: TVD = 1000 + R sin 45°
      const R = 1000 / (Math.PI / 2), c = S.ctxFromSurvey([[0, 0, 0], [1000, 0, 0], [2000, 90, 0]]);
      assert.deepStrictEqual(Object.keys(c), X.ctx.concat(X.ctxMc)); assert.strictEqual(c.kind, 'mc'); assert.ok(X.ctxKinds.includes(c.kind));
      near(assert, c.tvdAt(500), 500, 'vertical part', 1e-9); near(assert, c.tvdAt(2000), 1000 + R, 'end of the build', 1e-6);
      near(assert, c.tvdAt(1500), 1000 + R * Math.sin(Math.PI / 4), 'half way', 1e-6); near(assert, c.incAt(1500), 45, 'inclination half way', 1e-6);
      assert.strictEqual(c.tdMd, 2000);
      // [md, tvd] rows: straight lines between stations; inclination from ΔTVD / ΔMD
      const t = S.ctxFromSurvey([[0, 0], [5000, 4800]]);
      assert.strictEqual(t.kind, 'tvd'); near(assert, t.tvdAt(2500), 2400, 'linear'); near(assert, t.incAt(100), Math.acos(4800 / 5000) * 180 / Math.PI, 'inclination');
      // no survey: vertical, said
      const v = plain(S.ctxFromSurvey([]));
      assert.deepStrictEqual([v.kind, v.tvdAt, v.incAt], ['vertical', null, null]); assert.deepStrictEqual(v.warnings.map((w) => w.code), ['NO_SURVEY']);
      assert.strictEqual(S.ctxFromSurvey(null).kind, 'vertical');
      // the context feeds depths(): TVD of every row
      const D = plain(S.depths(plain(FX.FIX.wellA), c)).byString.s5.rows;
      near(assert, D[0].tvdTop, 0, 'surface'); near(assert, D[0].tvdBot, 310, 'vertical row');
    },
  },
  {
    name: 'OP7 rule 2 and setBottom on a casing shoe track (plan 17.2 (9), D-v as corrected): the float collar, the shoe-track joints and the shoe stay last; with and without the catalogue flag floatEq',
    wp: WP, opts: false,
    run(app, assert) {
      const ST = X.SHOETRACK, NAMES = { casing: 'Casing', collar: 'Float collar', shoe: 'Float shoe', sleeve: 'Sliding sleeve' };
      const model = (S, base) => {
        const M = plain(S.blank()); let n = 2;
        const rows = ST.BASE[base].map(([kind, len]) => {
          const r = { id: 'r' + (n++), kind, name: NAMES[kind], len_ft: len };
          if (kind === 'casing') Object.assign(r, { od_in: ST.PIPE.od_in, id_in: ST.PIPE.id_in, wt_ppf: ST.PIPE.wt_ppf, grade: ST.PIPE.grade, jt_ft: ST.PIPE.jt_ft, count: Math.max(1, Math.round(len / ST.PIPE.jt_ft)) });
          return r;
        });
        M.strings.push({ id: 's1', role: 'casing', kind: 'production', name: 'Production casing', top_ft: 0, pipe: Object.assign({}, ST.PIPE), hole_in: null, toc_ft: null, rows });
        M.next = n; return M;
      };
      const run = (S, c) => {
        const M = freeze(model(S, c.base));
        assert.deepStrictEqual(plain(S.normalize(M).fixes), [], c.base + ' is a normal model');
        return c.op === 'placeAt' ? S.op.placeAt(M, 's1', c.item, c.md, { mode: c.mode }) : S.op.setBottom(M, 's1', c.md);
      };
      const check = (S, c, w) => {
        const r = run(S, c); assert.ok(r.ok, w + ': ' + JSON.stringify(r.error));
        const s = plain(r.M).strings[0];
        assert.deepStrictEqual(s.rows.map((x) => [x.kind, x.len_ft]), c.rows, w + ' rows');
        assert.strictEqual(plain(S.depths(r.M)).byString.s1.bot, c.bot, w + ' bottom');
        assert.deepStrictEqual(codes(r.notes), c.notes.slice().sort(), w + ' notes');
        const pushed = [].concat(...plain(r.notes).filter((n) => n.code === 'PUSHED').map((n) => n.ids)).sort();
        assert.deepStrictEqual(pushed, c.pushed.map((i) => s.rows[i].id).sort(), w + ' PUSHED names the shoe track');
        return r;
      };
      // 1 the wave-0 catalogue: no collar entry, the float collar is known by its kind word (fallback)
      let E = L1.load(), S = E.S;
      // (wave-1 merge: the full catalogue has the float collar; it is taken out here to test the kind-word fallback)
      assert.strictEqual(E.L.entry('collar').floatEq, true, 'the real entry carries the flag'); delete E.L.ENTRIES.collar;
      assert.strictEqual(E.L.entry('collar'), null, 'no collar entry in this catalogue');
      assert.strictEqual(S.kindInfo('collar', 'casing').endItem, false, 'a float collar is no END_NOT_LAST end item');
      assert.ok(ST.CASES.length >= 6);
      ST.CASES.forEach((c) => {
        const r = check(S, c, c.id + ' (kind word)');
        // (T3 has no shoe: its float collar keeps the FLOAT_POS warning it had before the call)
        const bad = plain(S.checks(r.M)).filter((k) => k.code === 'END_NOT_LAST' || (k.code === 'FLOAT_POS' && c.base !== 'T3')).map((k) => k.key);
        assert.deepStrictEqual(bad, [], c.id + ': no end-item check on the result');
      });
      // 2 with the catalogue as it is (floatEq:true, the collar symbol): the same rows
      E = L1.load(); S = E.S;
      ST.CASES.forEach((c) => check(S, c, c.id + ' (floatEq)'));
      // 3 an entry that says it is no float equipment: D-b as before (the last free run above the shoe is the shoe-track joint)
      E = L1.load(); S = E.S;
      E.L.ENTRIES.collar = { key: 'collar', cat: 'casingacc', name: 'Stop collar', abbr: 'SC', syn: ['stop collar'], sym: 'generic', len_ft: 2, roles: ['casing'], fields: [], floatEq: false };
      const r = run(S, ST.CASES[0]);
      assert.deepStrictEqual(plain(r.M).strings[0].rows.map((x) => [x.kind, x.len_ft]), [['casing', 5000], ['collar', 2], ['casing', 998], ['sleeve', 5], ['shoe', 2]], 'floatEq:false: 80 + (6000 − 5082)');
      // a tubing string never has a shoe track: the end items alone (PL cases)
    },
  },
  {
    name: 'OP6 speed on a 300-row string: depths under 1 ms, every operation under 5 ms (medians); checks and stats measured',
    wp: WP, opts: false,
    run(app, assert) {
      const E = L1.load(), S = E.S, op = S.op;
      const M = plain(S.blank()), rows = [];
      for (let i = 0; i < 300; i++) rows.push(i % 3 ? { id: 'r' + (i + 2), kind: 'tubing', name: 'Tubing', len_ft: 93, od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', jt_ft: 31, count: 3, note: 'n' + i } : { id: 'r' + (i + 2), kind: 'nipple', name: 'Landing nipple', len_ft: 2 });
      M.strings.push({ id: 's1', role: 'casing', kind: 'production', name: 'Casing', top_ft: 0, pipe: { kind: 'casing', od_in: 9.625, id_in: 8.681, wt_ppf: 47, grade: 'L80', conn: '', jt_ft: 40 }, hole_in: 12.25, toc_ft: null,
        rows: [{ id: 'r900', kind: 'casing', name: 'Casing', len_ft: 30000, od_in: 9.625, id_in: 8.681, wt_ppf: 47, grade: 'L80', jt_ft: 40, count: 750 }] });
      M.strings.push({ id: 's2', role: 'tubing', kind: 'tubing', name: 'Tubing', top_ft: 0, pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3, grade: 'L80', conn: '', jt_ft: 31 }, hole_in: null, toc_ft: null, rows });
      M.next = 1000; freeze(M);
      assert.deepStrictEqual(plain(S.normalize(M).fixes), [], 'a normal 300-row string');
      function median(fn, n) { const t = []; fn(); for (let i = 0; i < n; i++) { const a = process.hrtime.bigint(); fn(); t.push(Number(process.hrtime.bigint() - a) / 1e6); } t.sort((x, y) => x - y); return t[n >> 1]; }
      const dep = median(() => S.depths(M), 201);
      // the plan's budgets are 1 ms (depths) and 5 ms (an operation); the fail lines are twice that, so a loaded runner does not flake
      assert.ok(dep < 2, 'depths on 300 rows: ' + dep.toFixed(3) + ' ms (plan: under 1 ms)');
      const OPS = {
        placeAt: () => op.placeAt(M, 's2', { kind: 'packer', len_ft: 6 }, 15000), placeAtPush: () => op.placeAt(M, 's2', { kind: 'packer', len_ft: 6 }, 15000, { mode: 'push' }),
        insertRow: () => op.insertRow(M, 's2', 150, { kind: 'nipple', len_ft: 2 }), deleteRows: () => op.deleteRows(M, 's2', ['r152']), updateRow: () => op.updateRow(M, 's2', 'r152', { len_ft: 5 }),
        moveTo: () => op.moveTo(M, 's2', 'r152', 2000), moveBy: () => op.moveBy(M, 's2', ['r152'], 3), duplicate: () => op.duplicate(M, 's2', ['r152']),
        setBottom: () => op.setBottom(M, 's2', 29000), addJoints: () => op.addJoints(M, 's2', 'r152', 'below', 3), group: () => op.group(M, 's2', ['r152', 'r153'], 'G'),
        insertAssembly: () => op.insertAssembly(M, 's2', 10, [{ kind: 'nipple', len_ft: 2 }, { kind: 'packer', len_ft: 6 }], 'A'), spaceOut: () => op.spaceOut(M, 's2', 28000, [2, 4, 6, 8, 10, 12, 20]),
        updateString: () => op.updateString(M, 's2', { pipe: { grade: 'P110' } }), addPerf: () => op.addPerf(M, { top_ft: 9000, bot_ft: 9050 }), issue: () => S.rev.issue(M, { rev: 'A' }),
      };
      const out = [];
      Object.keys(OPS).forEach((k) => { const t = median(OPS[k], 15); out.push(k + ' ' + t.toFixed(2)); assert.ok(t < 10, k + ' on 300 rows: ' + t.toFixed(2) + ' ms (plan: under 5 ms)'); });
      const ck = median(() => S.checks(M), 15), st = median(() => S.stats(M), 15);
      assert.ok(ck < 20 && st < 20, 'checks ' + ck.toFixed(2) + ' ms, stats ' + st.toFixed(2) + ' ms; ' + out.join(', '));
    },
  },
];
