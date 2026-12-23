// prism-build/tests/schem-review.test.js — Well Schematic Builder: the integration review (docs/WELL-SCHEMATIC-PLAN.md section 17.6).
// One test per finding (or per cause), named after it. Typed commands run the way the page runs them: one entry after another, the active
// string and the selection following the result.
//   RW1  words-01, -08   a casing shoe and a liner top are the ends of a casing string, never a float shoe or a liner top packer elsewhere
//   RW2  words-02, -03   an item goes on a string its catalogue roles fit, or the line is a question; a cement top lies inside its string
//   RW3  words-04        a bare number after up / down is a question; the preview says the old and the new depth
//   RW4  words-05, -09   the unit is shared by the two depths of a string; size first, "at", "set at", D1-D2, csg, tbg, fraction characters
//   RW5  words-06        the decimal comma: 2.500 and 2550,2560 are questions; describe still reads back
//   RW6  words-07, -11   name / rename a row; a string by size and kind
//   RW7  words-10, -12   joints with their length; a run without a size continues the pipe next to it; every help line runs on a typed well
//   RW8  desktop-01      a pasted tally: the size in a tool's name is its nominal size, never its OD
//   RW29 to RW33  chk-1 to chk-6: the check of the first two rounds (plan section 17.6, last table)
'use strict';

const WP = 'WSB-W3';
const FX = require('./_schem-shapes.js');
const { engines, plain, freeze, canon } = require('./_schem-env.js');
const FT = 0.3048;
const ALL = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '49-calc-schem-checks.js', '49-calc-schem-cmd.js', '49-calc-schem-draw.js', '49-calc-schem-io.js', '49-calc-schem-model.js', '49-calc-schem-sheet.js', '49-calc-schem-shop.js'];

// a typed session on the engines: say(t) applies and returns the plan; no(t, code) must be refused
function session(E, metric, M0) {
  const s = { M: M0 || E.S.blank(), sel: [], sid: null };
  const plan = (t) => plain(E.C.plan(freeze(plain(s.M)), t, { metric, sel: s.sel, sid: s.sid, mode: 'fit' }));
  s.dry = plan;
  s.say = (t) => {
    const r = plan(t); if (!r.ok) throw new Error(t + ': ' + r.lines.map((l) => l.text).join(' | '));
    s.M = r.M2; s.sel = r.sel; const f = s.sel.length ? E.S.find(s.M, s.sel[0]) : null;
    if (f) s.sid = f.type === 'string' ? f.obj.id : f.sid || s.sid;
    r.text = r.lines.map((l) => l.text).join('\n'); return r;
  };
  s.no = (assert, t, code, re) => {
    const before = canon(plain(s.M)), r = plan(t), txt = r.lines.map((l) => l.text).join('\n');
    assert.ok(!r.ok && r.errors[0].code === code, t + ': expected ' + code + ', got ' + (r.ok ? 'ok' : r.errors[0].code) + ': ' + txt);
    if (re) assert.ok(re.test(txt), t + ': ' + txt);
    assert.strictEqual(canon(plain(s.M)), before); return txt;
  };
  s.str = (q) => s.M.strings.filter((x) => (typeof q === 'number' ? Math.abs((x.pipe.od_in || 0) - q) < 0.002 : x.role === q || x.kind === q || x.name === q))[0];
  s.kinds = (q) => s.str(q).rows.map((r) => r.kind).join(' ');
  s.at = (q, i) => { const x = s.str(q), d = E.S.depths(s.M).byString[x.id]; return i === 'top' || i === 'bot' ? d[i] * (metric ? FT : 1) : d.rows[i].top * (metric ? FT : 1); };
  return s;
}
const near = (assert, a, b, w) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= 1e-6 * Math.max(1, Math.abs(b)), w + ': ' + a + ' vs ' + b);

module.exports = [
  {
    name: 'RW1 "13 3/8 casing shoe at 650 m" draws or moves that casing; "liner top at" moves the liner top; neither puts a tool on another string',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), s = session(E, true);
      s.say('20" conductor to 60 m'); s.say('13 3/8 casing shoe at 650 m'); s.say('9 5/8 casing shoe at 2100m');
      assert.strictEqual(s.M.strings.length, 3); assert.strictEqual(s.kinds(20), 'casing'); near(assert, s.at(20, 'bot'), 60, 'the conductor keeps its shoe');
      near(assert, s.at(13.375, 'bot'), 650, '13-3/8"'); near(assert, s.at(9.625, 'bot'), 2100, '9-5/8"');
      s.say('tubing 3 1/2 to 3000 m');
      s.say('9 5/8 shoe at 2150 m'); near(assert, s.at(9.625, 'bot'), 2150, 'the shoe moved with the tubing active'); assert.strictEqual(s.kinds('tubing'), 'tubing');
      s.no(assert, 'casing shoe at 2150 m', 'AMBIGUOUS', /Say its size/);
      s.say('7" liner from 1950 to 3300 m'); s.say('tubing to 3000 m');
      s.say('liner top at 1900 m'); near(assert, s.at('liner', 'top'), 1900, 'liner top'); near(assert, s.at('liner', 'bot'), 3300, 'its shoe stays'); assert.strictEqual(s.kinds('tubing'), 'tubing');
      s.say('move the liner top to 1920 m'); near(assert, s.at('liner', 'top'), 1920, 'moved'); near(assert, s.at('liner', 'bot'), 3300, 'its shoe stays');
      s.say('move the 9-5/8 shoe down 10 m'); near(assert, s.at(9.625, 'bot'), 2160, 'moved down');
      // the items themselves still go in by name, on a casing string; a stated size that is not drawn is refused
      s.say('add float shoe 9-5/8" at 2159 m'); assert.ok(/shoe/.test(s.kinds(9.625))); s.no(assert, 'float shoe 5" at 100 m', 'NO_TARGET', /no 5" casing/);
      s.say('liner top packer at 1950 m on liner'); assert.ok(/ltp/.test(s.kinds('liner')));
      const b = session(E, true); b.no(assert, 'casing shoe at 650 m', 'NO_TARGET', /Say its size/); b.no(assert, 'liner top at 1900 m', 'NO_TARGET', /no liner/);
      b.say('tubing 3-1/2 to 1000 m'); b.no(assert, 'float shoe at 900 m', 'NO_TARGET', /no casing string/);
    },
  },
  {
    name: 'RW2 a tool goes on the string its roles fit after any casing line; a question when several or none fit; a cement top stays inside its string',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), s = session(E, true);
      s.say('9 5/8 casing to 2100 m'); s.no(assert, 'packer at 2000 m', 'NO_TARGET', /no tubing string for the production packer/);
      s.say('tubing 3 1/2 to 3200 m'); s.say('7in liner from 1950 to 3300 m');
      let r = s.say('packer at 2500 m'); assert.ok(/packer/.test(s.kinds('tubing')) && !/packer/.test(s.kinds('liner'))); assert.ok(!/as asked/.test(r.text), r.text);
      s.say('set hole of the liner to 8-1/2"');
      r = s.say('cement top 900 m'); near(assert, s.str(9.625).toc_ft * FT, 900, 'on the 9-5/8" casing'); assert.strictEqual(s.str('liner').toc_ft, null);
      s.say('sssv at 45 m'); assert.ok(/sssv/.test(s.kinds('tubing'))); s.say('plug at 3100 m'); near(assert, s.at(9.625, 'bot'), 2100, 'the casing keeps its shoe');
      s.no(assert, 'cement top 900 m on liner', 'OUT_OF_RANGE', /above the top of Liner/); s.no(assert, 'cement top 2200 m on 9 5/8 casing', 'OUT_OF_RANGE', /below the shoe/);
      s.no(assert, 'set cement top of the liner to 900 m', 'OUT_OF_RANGE');
      r = s.say('packer at 2600 m on the liner'); assert.ok(/as asked/.test(r.text) && /packer/.test(s.kinds('liner')), 'a named string is obeyed');
      // the described well with a tool on such a string rebuilds the same rows
      const d = plain(E.C.describe(s.M, { metric: true })), b = plain(E.C.plan(E.S.blank(), d.text, { metric: true })); assert.ok(b.ok, d.text);
      assert.deepStrictEqual(b.M2.strings.map((x) => x.rows.map((q) => q.kind)), s.M.strings.map((x) => x.rows.map((q) => q.kind)));
      const w = session(engines({ metric: false }), false);
      w.say('work string 3 1/2 to 9000 ft'); w.say('casing 9 5/8 47 L80 to 9500 ft'); w.say('retrievable packer at 8500 ft'); w.say('tester valve 30 ft above the packer');
      assert.ok(/tester .*retpkr/.test(w.kinds('work')), w.kinds('work')); assert.strictEqual(w.kinds('production'), 'casing');
      w.say('new tubing string 2-3/8 to 5000 ft'); w.say('casing to 9600 ft'); w.no(assert, 'nipple at 4000 ft', 'AMBIGUOUS', /Which string/);
    },
  },
  {
    name: 'RW3 "move the packer up 20" asks metres or rows; with the word it moves; rows of "row N" keep the short form and never run past the end',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), s = session(E, true);
      s.say('tubing 3 1/2 to 3200 m'); s.say('packer at 2500 m');
      s.no(assert, 'move the packer up 20', 'BAD_UNIT', /20 m or 20 rows/); s.no(assert, 'move packer down 5', 'BAD_UNIT', /5 m or 5 rows/);
      let r = s.say('move the packer up 20 m'); near(assert, s.at('tubing', 1), 2480, 'moved'); assert.ok(/2,500\.00 m/.test(r.text) && /2,480\.00 m/.test(r.text), r.text);
      r = s.say('move the packer down 1 row'); assert.ok(/from 2,480\.00 m to 3,198\.17 m/.test(r.text), r.text);
      s.no(assert, 'move row 2 up 5', 'OUT_OF_RANGE', /1 row up at most/);
    },
  },
  {
    name: 'RW4 the two depths of a string share their unit; the common ways to write a string all read',
    wp: WP, opts: false,
    run(app, assert) {
      const Ef = engines({ metric: false }), f = session(Ef, false);
      f.say('7in liner from 1950 to 3300 m'); near(assert, f.at('liner', 'top') * FT, 1950, 'top in metres'); near(assert, f.at('liner', 'bot') * FT, 3300, 'shoe in metres');
      f.say('tubing from 10 to 3000 m'); near(assert, f.at('tubing', 'top') * FT, 10, 'tubing top');
      const E = engines({ metric: true, dc: false });
      [['9 5/8 casing set at 2100 m', 9.625, 0, 2100], ['20" conductor at 60 m', 20, 0, 60], ['13 3/8 csg to 650 m', 13.375, 0, 650], ['9 5/8 casing 0 - 2100 m', 9.625, 0, 2100], ['7" liner 1950-3300 m', 7, 1950, 3300],
        ['7in liner at 1950 to 3300 m', 7, 1950, 3300], ['casing 7 from 10 to 10800 ft', 7, 10 * FT, 10800 * FT], ['2 7/8 tubing to 3300 m', 2.875, 0, 3300], ['3-1/2" 9.3 lb/ft L80 tubing to 3200 m', 3.5, 0, 3200], ['tbg 2 7/8 to 980', 2.875, 0, 980],
        ['tubing 3\u00bd to 3200 m', 3.5, 0, 3200], ['3 1/2 tubing set at 3200 m', 3.5, 0, 3200], ['3-1/2" work string to 2700 m', 3.5, 0, 2700], ['tubing 2-7/8" to 9-5/8', 0]].forEach((c) => {
        const s = session(E, true); if (!c[1]) { assert.ok(!s.dry(c[0]).ok, c[0]); return; }
        s.say(c[0]); assert.strictEqual(s.M.strings.length, 1, c[0]); near(assert, s.at(c[1], 'top'), c[2], c[0] + ' top'); near(assert, s.at(c[1], 'bot'), c[3], c[0] + ' bottom');
      });
      let s = session(E, true); s.say('9 5/8 casing to 2000 m'); s.say('9 5/8 casing at 2100 m'); near(assert, s.at(9.625, 'bot'), 2100, 'drawn already'); assert.strictEqual(s.M.strings.length, 1);
      s = session(E, true); s.say('13 3/8" casing in 17-1/2" hole to 1250 m'); assert.strictEqual(s.M.strings[0].hole_in, 17.5); near(assert, s.at(13.375, 'bot'), 1250, 'hole in the middle');
      s.say('8 1/2 hole to 3500 m'); assert.deepStrictEqual([s.M.openHole.dia_in, Math.round(s.M.openHole.td_ft * FT)], [8.5, 3500]); s.say('8 1/2" open hole to 3600 m'); near(assert, s.M.openHole.td_ft * FT, 3600, 'open hole');
      // drill pipe is a work string of drill pipe (plan section 17.8, flow1-3); a string word that is known: the answer names what it did not understand, or shows forms that work
      assert.ok(s.dry('drill pipe 3 1/2 to 3000 m').ok); const t = s.no(assert, 'drill pipe of some kind', 'UNKNOWN_VERB', /say: drill pipe/); s.dry(/say: (drill pipe[^.]*)\./.exec(t)[1]).ok || assert.fail(t);
      s.no(assert, 'casing foo to 200 m', 'UNKNOWN_VERB', /did not understand "foo"/);
    },
  },
  {
    name: 'RW5 with the decimal comma, 2.500 m and 2550,2560 m are questions, 2.500,5 and 2550,25 read; a description reads back',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: true }), s = session(E, true);
      s.say('tubing 3 1/2 to 3200 m'); s.no(assert, 'packer at 2.500 m', 'BAD_NUMBER', /2500 or 2,5\./); s.no(assert, 'perf 3.250-3.260 m', 'BAD_NUMBER', /two ways/); s.no(assert, 'nipple at 2550,2560 m', 'BAD_NUMBER', /space after the comma/);
      s.say('packer at 2.500,5 m'); near(assert, s.at('tubing', 1), 2500.5, 'thousands point with a decimal comma'); s.say('nipple at 2550,25 m'); near(assert, s.at('tubing', 3), 2550.25, 'decimal comma'); s.say('nipple at 2600, 2610 m'); assert.strictEqual(s.kinds('tubing').match(/nipple/g).length, 3);
      s.say('add 9.1440 m of tubing'); const d = plain(E.C.describe(s.M, { metric: true })), b = plain(E.C.plan(E.S.blank(), d.text, { metric: true })); assert.ok(b.ok, d.text + b.lines.map((l) => l.text).join('|'));
      const P = session(engines({ metric: true, dc: false }), true); P.say('tubing 3 1/2 to 3200 m'); P.say('packer at 2,500 m'); near(assert, P.at('tubing', 1), 2500, 'the point format is unchanged'); P.say('nipple at 2.500 m');
    },
  },
  {
    name: 'RW6 a row is renamed by its name, a name that starts with a row is a question; a string is found by size and kind',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false }), s = session(E, false), names = () => s.str('tubing').rows.filter((r) => r.kind !== 'tubing').map((r) => r.name).join(', ');
      s.say('tubing 3 1/2 to 9000 ft'); s.say('packer at 8000'); s.say('nipple 50 ft below the packer'); s.sel = [s.str('tubing').rows[1].id];
      s.no(assert, 'name the nipple Seat nipple', 'AMBIGUOUS', /set name of the nipple to Seat nipple/); s.say('set name of the nipple to Seat nipple'); assert.strictEqual(names(), 'Production packer, Seat nipple');
      s.say('rename the packer to Test packer'); assert.strictEqual(names(), 'Test packer, Seat nipple'); s.no(assert, 'rename the packer', 'NO_TARGET', /with "to"/);
      s.sel = [s.str('tubing').rows[1].id]; s.say('name Upper packer'); s.say('name "the nipple one"'); assert.strictEqual(names(), 'the nipple one, Seat nipple');
      s.say('7" liner from 6000 to 10000 ft'); s.say('set grade of 7" liner to P110'); s.say('set hole of the 7" liner to 8 1/2'); assert.deepStrictEqual([s.str('liner').pipe.grade, s.str('liner').hole_in], ['P110', 8.5]);
      s.no(assert, 'delete the 5" liner', 'NO_TARGET'); ['delete the 7" liner', 'delete the 7 liner', 'delete the 7 in liner'].forEach((t) => { const r = s.dry(t); assert.ok(r.ok && !r.M2.strings.some((x) => x.kind === 'liner'), t); });
    },
  },
  {
    name: 'RW7 joints take their length on the line; a run without a size continues the pipe above it and says so; the help lines run on a typed well',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), s = session(E, true);
      s.say('tubing 3 1/2 to 3200 m'); const t = s.no(assert, 'add 3 joints', 'NO_PIPE', /add 3 joints of 9\.6 m/);
      assert.ok(s.dry(/say it here: (.*?), or once/i.exec(t)[1]).ok && s.dry(/for the string: (.*)\.$/i.exec(t)[1]).ok, 'both phrases of the message work: ' + t);
      ['add 3 joints of 9.6 m', 'add 3 joints, length 9.6 m', 'add 3 joints, joint length 9.6 m'].forEach((x, i) => { s.say(x); near(assert, s.at('tubing', 'bot'), 3200 + 28.8 * (i + 1), x); });
      s.say('tubing 2 7/8 to 3400 m'); const r = s.say('add 100 m of tubing'); assert.ok(/of 2-7\/8" tubing/.test(r.text), r.text); assert.strictEqual(s.str('tubing').rows[s.str('tubing').rows.length - 1].od_in, 2.875);
      const h = session(E, true);
      ['13-3/8" casing to 600 m', '9-5/8" casing to 2600 m', '7" liner from 2500 m to 3200 m', 'tubing 3-1/2" to 3000 m', 'packer at 2480 m', 'nipple at 2520 m', 'sliding sleeve at 2400 m'].forEach((x) => h.say(x));
      ['Pipe below the bottom: '].forEach((p) => { const l = [].concat(...E.C.HELP.map((g) => plain(g.lines))).filter((x) => x.indexOf(p) === 0)[0]; assert.ok(l); ['add 3 joints of 9.6 m', 'add 30 m of tubing', 'add joints 9.45, 9.52 m'].forEach((x) => { assert.ok(l.indexOf(x) > 0, x); assert.ok(h.dry(x).ok, x); }); });
    },
  },
  {
    name: 'RW8 a pasted 9-5/8" packer and a 2.81" valve keep their size as the nominal size; pipe takes it as OD; a kind picked by the user follows the same rule',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false }), txt = 'Item\tLength ft\nTubing 3-1/2" 9.3#\t7000\n9-5/8" packer\t6\nTubing 3-1/2" 9.3#\t100\nSafety valve 2.81"\t5\nMystery 4-1/2"\t3';
      const R = plain(E.C.readTable(txt, { metric: false, aliases: { 'mystery 4-1/2"': 'sleeve' } })), rows = R.rows.map((r) => r.row);
      assert.deepStrictEqual(rows.map((r) => [r.kind === 'tubing', r.od_in || null, r.opts ? r.opts.size_in : null]), [[true, 3.5, null], [false, null, 9.625], [true, 3.5, null], [false, null, 2.81], [false, null, 4.5]]);
      const Q = plain(E.C.readTable('Item\tOD in\tLength ft\n9-5/8" packer\t8.25\t6', { metric: false })).rows[0].row; assert.strictEqual(Q.od_in, 8.25, 'an OD column is the OD');
    },
  },
  {
    name: 'RW9 a pipe run replaced by another size is a change since the revision; a tool put in or a run split is not one for the pipe',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ALL }), S = E.S, op = S.op, ok = (r) => { assert.ok(r.ok, JSON.stringify(r.error)); return r.M; };
      let M = E.L.SAMPLES.g7.build(); M = ok(S.rev.issue(M, { desc: 'first' })); M = ok(op.setView(M, { keep: false }));
      const t = () => M.strings.filter((x) => x.role === 'tubing')[0], i = t().rows.findIndex((r) => r.kind === 'tubing' && r.len_ft > 500), row = t().rows[i], A = M;
      M = ok(op.deleteRows(M, t().id, [row.id])); const cut = M;
      M = ok(op.insertRow(M, t().id, i, { kind: 'tubing', len_ft: row.len_ft, od_in: 2.875, id_in: 2.441, wt_ppf: 6.5, grade: 'L80' }));
      const d = plain(S.rev.diff(M)), ch = plain(E.win.WTS_schem_sheet.changes(M)); assert.deepStrictEqual([d.added.length, d.removed.length], [1, 1], JSON.stringify(d.items)); assert.ok(ch.n >= 2);
      // the same pipe back: no change of a row; a nipple in a run is one change
      M = ok(op.insertRow(cut, t().id, i, JSON.parse(JSON.stringify(row)))); assert.deepStrictEqual(plain(S.rev.diff(M)).items.filter((x) => x.type === 'row'), []);
      M = ok(op.placeAt(A, t().id, 'nipple', row.len_ft / 2 + 510, { mode: 'fit' })); assert.strictEqual(plain(S.rev.diff(M)).items.filter((x) => x.type === 'row').length, 1);
    },
  },
  {
    name: 'RW10 a casing row given another size: the string, the programme on the sheet, the workbook, the checks and the typed size all follow',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ALL }), S = E.S, op = S.op, cas = (M, k) => M.strings.filter((x) => x.role === 'casing')[k], ok = (r) => { assert.ok(r.ok, JSON.stringify(r.error)); return r.M; };
      const M0 = E.L.SAMPLES.g7.build(), n = M0.strings.filter((x) => x.role === 'casing').length, c = cas(M0, n - 1), pipe = c.rows.filter((r) => r.kind === 'casing' || r.kind === 'liner');
      const prog = (M) => plain(E.win.WTS_schem_sheet.build(M, S.ctxOf(M), { fmt: E.F })).sheets.map((s) => s.svg).join('').replace(/<[^>]+>/g, '|').replace(/&quot;/g, '"');
      const book = (M) => plain(E.win.WTS_schem_io.book(M, S.ctxOf(M), { fmt: E.F })).sheets.filter((s) => s.name === 'Casing')[0].rows.map((r) => JSON.stringify(r)).filter((r) => r.indexOf(c.name) >= 0)[0];
      let M = ok(op.updateRow(M0, c.id, pipe[0].id, { od_in: 7, id_in: 6.538, wt_ppf: 17 })); const s = M.strings.filter((x) => x.id === c.id)[0];
      assert.deepStrictEqual([s.pipe.od_in, s.pipe.id_in, s.pipe.wt_ppf], [7, 6.538, 17]); assert.ok(JSON.parse(book(M))[1] === '7"', book(M));
      const p = prog(M), k = p.indexOf('Casing programme'); assert.ok(k > 0 && p.slice(k).split(c.name)[1].indexOf('7"') >= 0 && p.slice(k).split(c.name)[1].slice(0, 60).indexOf('9-5/8') < 0);
      const typed = plain(E.C.plan(M, '7" casing to 9400 ft', { metric: false })); assert.ok(typed.ok && typed.M2.strings.length === M.strings.length && Math.abs(S.depths(typed.M2).byString[c.id].bot - 9400) < 1e-6, 'the typed size finds the string');
      // 13-3/8" inside the 13-3/8" surface casing is said
      M = ok(op.updateRow(M0, c.id, pipe[0].id, { od_in: 13.375, id_in: 12.415, wt_ppf: 68 })); assert.ok(plain(S.checks(M, null, {})).some((x) => x.code === 'CASING_ORDER' || x.code === 'CASING_TOO_BIG'), 'a check says it');
      // two sizes: the main one leads, the wider one is what must fit the hole
      M = ok(op.addString(E.S.blank(), { role: 'casing', kind: 'production', pipe: { kind: 'casing', od_in: 9.625, id_in: 8.681, wt_ppf: 47, grade: 'L80' }, bot_ft: 8000, hole_in: 12.25 })); const id = M.strings[0].id;
      M = ok(op.appendRow(M, id, { kind: 'casing', len_ft: 100, od_in: 13.375, id_in: 12.415, wt_ppf: 68 })); assert.strictEqual(S.mainPipe(M.strings[0]).od_in, 9.625); assert.ok(plain(S.checks(M, null, {})).some((x) => x.code === 'HOLE_TOO_SMALL'));
      // the last run of the old size taken out: the string is the other size; a size typed for the string stays as typed
      M = ok(op.deleteRows(M, id, [M.strings[0].rows[0].id], { mode: 'push' })); assert.strictEqual(M.strings[0].pipe.od_in, 13.375);
      M = ok(op.updateString(M, id, { pipe: { grade: 'P110' } })); assert.strictEqual(M.strings[0].pipe.grade, 'P110');
      // tubing: the only run given another size, then lengthened, is one pipe
      M = ok(op.addString(E.S.blank(), { role: 'tubing', kind: 'tubing', pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3 }, bot_ft: 3000 })); const t = M.strings[0];
      M = ok(op.updateRow(M, t.id, t.rows[0].id, { od_in: 4.5, id_in: 3.958, wt_ppf: 12.6 })); M = ok(op.placeAt(M, t.id, 'nipple', 3500, {})); assert.strictEqual(M.strings[0].rows.filter((r) => r.kind === 'tubing').map((r) => r.od_in).join(), '4.5');
    },
  },
  {
    name: 'RW11 a formation inside another one: the outer one goes on below it and the preview says so; a row over 60,000 ft is refused by the model',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false }), S = E.S, s = session(E, false); s.say('formation Shale A at 1000 to 4000 ft, rock shale');
      const r = s.say('formation Sand B from 2000 ft to 2500 ft'); assert.ok(/Shale A goes on below it, from 2,500\.00 ft to 4,000\.00 ft/.test(r.text), r.text);
      assert.deepStrictEqual(s.M.forms.map((f) => [f.name, f.top_ft, f.bot_ft]).sort((a, b) => a[1] - b[1]), [['Shale A', 1000, 2000], ['Sand B', 2000, 2500], ['Shale A', 2500, 4000]]);
      assert.strictEqual(new Set(s.M.forms.map((f) => f.id)).size, 3);
      const M = S.op.addString(S.blank(), { role: 'tubing', kind: 'tubing', pipe: { kind: 'tubing', od_in: 3.5 }, bot_ft: 3000 }).M, t = M.strings[0], no = (x, w) => { assert.ok(!x.ok && x.error.code === 'BAD_LEN', w + ': ' + JSON.stringify(x.error || 'ok')); };
      no(S.op.updateRow(M, t.id, t.rows[0].id, { len_ft: 3e8 }), 'updateRow'); no(S.op.insertRow(M, t.id, 0, { kind: 'packer', len_ft: 60001 }), 'insertRow'); no(S.op.setBottom(M, t.id, 70000), 'setBottom'); no(S.op.placeAt(M, t.id, 'packer', 1e6, {}), 'placeAt');
      assert.ok(S.op.setBottom(M, t.id, 60000).ok); const N = S.normalize(Object.assign({}, plain(M), { strings: [Object.assign({}, plain(t), { rows: [Object.assign({}, plain(t.rows[0]), { len_ft: 3e8 })] })] })); assert.strictEqual(N.M.strings[0].rows[0].len_ft, 60000); assert.ok(N.fixes.length);
    },
  },
  {
    name: 'RW12 (L-1) a revision keeps the client and well details it was issued with; a later change of them is a change since that revision',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ALL }), S = E.S, SH = E.win.WTS_schem_sheet, M0 = E.L.SAMPLES.a1.build(), C = { well: 'Example A-1', client: 'Operator Energy Ltd', logo: 'data:image/png;base64,AAAA' };
      const M = S.normalize(S.rev.issue(M0, { desc: 'x', client: C }).M), R = M.M; assert.deepStrictEqual(plain(M.fixes), []); assert.strictEqual(R.revs[0].client.well, 'Example A-1'); assert.ok(R.revs[0].client.logo.length < 20, 'the logo is a fingerprint, not a picture');
      assert.strictEqual(SH.changes(R, C).n, 0); assert.strictEqual(SH.changes(R).n, 0, 'asked without the details: the schematic only');
      const d = plain(SH.changes(R, Object.assign({}, C, { rig: 'Rig 7', logo: 'data:image/png;base64,BBBB' }))); assert.strictEqual(d.n, 1); assert.strictEqual(d.items[0].name, 'rig, logo');
      const svg = plain(SH.build(R, S.ctxOf(R), { fmt: E.F, client: Object.assign({}, C, { well: 'Example A-2' }) })).sheets[0].svg; assert.ok(/1 change since/.test(svg.replace(/<[^>]+>/g, '')), 'on the sheet');
      const old = S.rev.issue(M0, { desc: 'x' }).M; assert.strictEqual(SH.changes(old, C).n, 0, 'a revision without the details says nothing about them');
    },
  },
  {
    name: 'RW13 (L-5) an item changed after a drift or a pressure test marks the result; entering it again or confirming it clears the mark; completing the record does not mark',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ALL }), N = E.win.WTS_schem_shop, ok = (r) => { assert.ok(r.ok, JSON.stringify(r.error)); return r; };
      let M = E.L.SAMPLES.a1.build(), r = ok(N.create(M, { name: 'Tail', pipe: { kind: 'tubing', od_in: 3.5, id_in: 2.992, wt_ppf: 9.3 }, rows: [{ kind: 'packer', len_ft: 6, id_in: 2.9 }, { kind: 'nipple', len_ft: 2, id_in: 2.75 }] })); M = r.M; const id = r.id, get = () => plain(N.get(M, id)), rid = get().rows[0].id;
      M = ok(N.update(M, id, { drift: { result: 'pass', date: '2026-12-01' } })).M; M = ok(N.addTest(M, id, { p_psi: 5000, hold_min: 15, end_psi: 4950 })).M; const tid = get().tests[0].id;
      M = ok(N.setRow(M, id, rid, { serial: 'S-1', note: 'x', meas_ft: 6.1, dft: 'pass' }, {})).M; M = ok(N.useMeasured(M, id)).M; assert.ok(!get().drift.stale && !get().tests[0].stale, 'completing the record');
      r = ok(N.setRow(M, id, rid, { serial: 'S-2' }, {})); M = r.M; assert.ok(get().drift.stale && get().tests[0].stale, 'another part'); assert.ok(r.notes.some((n) => /Entered before this change/.test(n.text)));
      const st = plain(N.steps(get(), {})); assert.ok(st.some((x) => x.key === 'drifted' && /before the last change/.test(x.open.join(' '))) && st.some((x) => x.key === 'tested' && /before the last change/.test(x.open.join(' '))));
      assert.ok(/entered before the last change/.test(N.sheet(M, id, {}).html || JSON.stringify(N.sheet(M, id, {}))));
      M = ok(N.update(M, id, { drift: { date: '2026-12-02' } })).M; M = ok(N.confirm(M, id, tid)).M; assert.ok(!('stale' in get().drift) && !('stale' in get().tests[0]));
      M = ok(N.setRow(M, id, rid, { id_in: 2.5 }, {})).M; assert.ok(get().drift.stale, 'another bore'); M = ok(N.confirm(M, id, 'drift')).M; assert.ok(!get().drift.stale);
      M = ok(N.rowOp(M, id, 'moveBy', [[rid], 1], {})).M; assert.ok(get().drift.stale, 'another order');
    },
  },
  {
    name: 'RW15 (desktop-02) on a drawing of limited height the steps of the casing programme stay apart: every sample at the sheet and report sizes',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ files: ALL.concat(['49-calc-schem-sym.js', '49-calc-schem-sym2.js']) }), S = E.S;
      Object.keys(E.L.SAMPLES).forEach((k) => {
        const M = E.L.SAMPLES[k].build(), ctx = S.ctxOf(M), D = S.depths(M), at = {};
        M.strings.filter((s) => s.role === 'casing').forEach((s) => { at[D.byString[s.id].bot] = 1; }); if (M.ref.offshore ? false : M.ref.elev_ft != null && M.ref.gl_ft != null && M.ref.elev_ft > M.ref.gl_ft) at[M.ref.elev_ft - M.ref.gl_ft] = 1;
        const md = Object.keys(at).map(Number).sort((a, b) => a - b);
        [[520, 760], [640, 680], [480, 624]].forEach(([width, height]) => {
          const r = E.D.svg(M, ctx, { width, height, theme: 'paper', scale: 'fit', compact: true, fmt: E.F }), y = md.map((d) => r.map.yOf(d));
          assert.ok(r.height <= height + 1, k + ': keeps to the height, ' + r.height);
          for (let i = 1; i < y.length; i++) assert.ok(y[i] - y[i - 1] >= 14, k + ' at ' + width + ' x ' + height + ': ' + md[i - 1] + ' and ' + md[i] + ' ft are ' + (y[i] - y[i - 1]).toFixed(1) + ' px apart');
        });
      });
    },
  },
  {
    name: 'RW16 (system-1) perforations, plugs, marks, open hole, casing tools and lines are results with their depths: moving one changes the report fingerprint and the run hash',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_schem_page; app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(30); P.load(W.WTS_schem_lib.SAMPLES.a1.build(), 'test'); app.flush(30);
      const S = W.WTS_schem, fp = () => { app.flush(30); const m = W.WTS_reportModel.page('schematic'); return W.WTS_report.fingerprintSync(m).hex16; }, table = () => app.find('#wsb_depths').textContent;
      const go = (r, w) => { const a = fp(); assert.ok(P.commit(r, w), w); app.flush(30); assert.notStrictEqual(fp(), a, w + ' changes the fingerprint'); };
      assert.ok(/Zone 1/.test(table()) && /9,850\.00/.test(table()) && /10,150\.00/.test(table()) && /PBTD/.test(table()) && /Float shoe/.test(table()), table());
      let M = P.model(); go(S.op.updatePerf(M, M.perfs[0].id, { top_ft: 9860, bot_ft: 9900 }), 'perforation'); assert.ok(/9,860\.00/.test(table()));
      M = P.model(); go(S.op.updatePlug(M, M.plugs[0].id, { top_ft: 10100 }), 'plug'); M = P.model(); go(S.op.addMark(M, { name: 'Gauge', md_ft: 5000 }), 'mark');
      M = P.model(); go(S.op.updatePerf(M, M.perfs[0].id, { status: 'squeezed' }), 'status');
    },
  },
  {
    name: 'RW17 (L-7) depth and length fields show at most two decimals; the stored value keeps its digits until the field is edited; a placeholder is confirmed as it is',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_schem_page, F = W.WTS_schem_fmt; app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); W.WTS_units.setSystem('metric'); app.flush(30);
      const M = W.WTS_schem_lib.SAMPLES.a1.build(); P.load(M, 'test'); app.flush(30);
      const s = () => P.model().strings.filter((x) => x.role === 'tubing')[0], row = s().rows.filter((r) => r.kind === 'tubing' && !r.lenNom)[0], pk = s().rows.filter((r) => r.lenNom)[0], f = (k) => app.find('#wsb_side [data-k="' + k + '"]'), len = (id) => s().rows.filter((r) => r.id === id)[0];
      P.select([row.id]); app.flush(10); assert.match(f('len_ft').value, /^\d+(\.\d{1,2})?$/); assert.notStrictEqual(F.fromDisp(Number(f('len_ft').value), 'length'), row.len_ft, 'a rounded text');
      const raw = app.storage.getItem('wts_schematic'); app.fire(f('len_ft'), 'change'); app.flush(10); assert.strictEqual(app.storage.getItem('wts_schematic'), raw, 'an untouched field stores nothing');
      app.findAll('#wsb_fit [data-k="bottom"]').forEach((e) => assert.match(e.value, /^\d+(\.\d{1,2})?$/));
      if (pk) { P.select([pk.id]); app.flush(10); const l0 = pk.len_ft; app.fire(f('len_ft'), 'change'); app.flush(10); assert.strictEqual(len(pk.id).len_ft, l0); assert.ok(!len(pk.id).lenNom, 'confirmed'); }
      assert.strictEqual(F.cellDepth(100 / FT), '100'); assert.strictEqual(F.cellDepth(0.001), F.cellText(0.001, 'length'), 'a tiny length never reads 0');
    },
  },
  {
    name: 'RW18 (L-8, desktop-03 / -04, phone-01 … -04) the rules of the layout: a short top on a wide window, a low window without a stuck toolbar, menus that keep to the window, the tally first with its depths, one scroll box in the app',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_schem_page, fs = require('fs'), path = require('path'); app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(30); P.load(W.WTS_schem_lib.SAMPLES.a1.build(), 'test'); app.flush(30);
      const css = app.el('wsb_css').textContent, rule = (q) => { const i = css.indexOf(q); assert.ok(i >= 0, q); return css.slice(i, i + 4200); };
      // (the measured positions are in the plan, section 17.6; here the rules and the controls they need)
      assert.ok(/#wsb_root \.wsb-cmd:focus-within \.wsb-cmdx\{display:block\}/.test(rule('@media (min-width:761px) and (min-height:521px)')), 'the examples show while the box is used');
      const low = rule('@media (max-height:520px){'); assert.ok(/\.wsb-tb,[^{]*\{position:static\}/.test(low), 'a low window: the toolbar scrolls with the page');
      assert.ok(/:is\(\[data-view="tally"\],\.wsb-tv\):not\(\.wsb-rail-on\) \.wsb-rail\{display:none!important\}/.test(css), 'the library folds in the tally');
      assert.ok(app.find('.wsb-cmdx #wsb_chips') && app.find('.wsb-cmdx #wsb_cmd_on') && app.find('.wsb-bar2 #wsb_kpis') && app.find('.wsb-bar2 #wsb_fit')); const full = app.find('[data-act="full"]'); assert.ok(full && !full.closest('.wsb-more'), 'full screen is always in the bar');
      const ios = fs.readFileSync(path.join(__dirname, '..', '..', 'ios-app', 'ios-additions', 'ios-styles.css'), 'utf8'); assert.match(ios, /html\.ios-app #pgBody #wsb_root \.wsb-tw > table \{ display: table; max-width: none; overflow: visible; \}/);
      P.view('tally'); app.flush(20); const heads = app.findAll('table.wsb-grid thead th').map((t) => t.textContent.replace(/ \(.*/, '')); assert.strictEqual(heads.slice(0, 7).join(), '#,Code,Item,Length,Top,Bottom,Joints');
      const tw = app.find('table.wsb-grid').closest('.wsb-tw'); Object.defineProperty(tw, 'scrollWidth', { value: 937, configurable: true }); Object.defineProperty(tw, 'clientWidth', { value: 600, configurable: true }); tw.dispatchEvent(new W.Event('scroll')); assert.ok(tw.classList.contains('wsb-cut'), 'more columns to the right are shown to be there');
      // Equipment pressed with the page scrolled down brings the library into sight
      P.view('drawing'); app.flush(20); const rail = app.el('wsb_rail'); let asked = 0; rail.scrollIntoView = () => { asked++; }; rail.getBoundingClientRect = () => ({ top: -400, bottom: -138, left: 0, right: 300, width: 300, height: 262 });
      if (P.state().rail) app.click(app.el('wsb_railb')); app.click(app.el('wsb_railb')); app.flush(20); if (!asked) app.click(app.el('wsb_railb')); assert.strictEqual(asked, 1, 'brought into sight');
      // the example phrases fit the active string and run, on tubing and on casing
      P.model().strings.forEach((s) => { P.api().setSid(s.id); app.flush(10); app.findAll('#wsb_chips [data-v]').map((c) => c.getAttribute('data-v')).filter((t) => t !== 'undo').forEach((t) => { const r = P.run(t); assert.ok(r.ok, s.name + ': ' + t + ' — ' + r.lines.map((l) => l.text).join(' | ')); }); P.run(''); });
    },
  },
  {
    name: 'RW14 (L-4) a Save made while the picture store loads waits for it; without pictures nothing waits',
    wp: WP,
    async run(app, assert) {
      const W = app.win, P = W.WTS_project, SH = W.WTS_schem_shop, st = W.WTS_store, was = [st.ready, st.init], D = 'data:image/jpeg;base64,/9j/' + 'A'.repeat(200), pid = SH.pics.id(D); let busy = true, calls = 0;
      await st.init(); assert.ok((await SH.pics.put(D)).ok);
      try {
        st.ready = () => !busy; st.init = () => { calls++; return Promise.resolve().then(() => { busy = false; return {}; }); };
        await P.save('x'); assert.strictEqual(calls, 0, 'no picture on any record: nothing to wait for');
        const M = W.WTS_schem_lib.SAMPLES.a1.build(), r = SH.create(M, { name: 'Tail' }), q = SH.addPic(r.M, r.id, { id: pid, name: 'Photo', kind: 'photo', w: 4, h: 3 }); assert.ok(q.ok, JSON.stringify(q.error)); assert.ok(W.WTS_schem.store.write(q.M, {}).ok);
        busy = true; assert.throws(() => P.payload(), (e) => e.code === 'STORE_LOADING');
        const f = await P.save('x'); assert.strictEqual(calls, 1); const m = f.payload.modules.schem_pics; assert.ok(m && m.pics[pid] === D && m.missing.length === 0, 'the picture is in the file');
        busy = true; st.init = () => Promise.reject(new Error('no storage')); await assert.rejects(() => Promise.resolve(P.save('x')), (e) => e.code === 'STORE_LOADING', 'a storage that fails gives the reason');
        st.init = () => new Promise(() => {}); const w = P.save('x'); app.flush(9000); await assert.rejects(() => Promise.resolve(w), (e) => e.code === 'STORE_LOADING', 'a storage that never answers does not hold the Save for ever');
      } finally { st.ready = was[0]; st.init = was[1]; }
    },
  },
  // ── the minor findings (plan section 17.7) ─────────────────────────────────────────────────────────────────
  {
    name: 'RW19 everyday corrections: raise, lower, "up to", "from D to D", "to D below REF", "deeper", "set the packer depth", plugs and intervals move, replace',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), s = session(E, true);
      ['9-5/8" casing to 2650 m', '7" liner from 2400 to 3300 m', 'tubing 3-1/2" to 3000 m', 'packer at 2500 m', 'nipple at 2520 m', 'bridge plug at 3260 m', 'perforate 3210 to 3240 m', 'perforate 3250 to 3255 m'].forEach(s.say);
      const pk = () => { const t = s.str('tubing'), i = t.rows.findIndex((r) => /packer/i.test(r.name)); return s.at('tubing', i); }, go = (t, d) => { s.say(t); near(assert, pk(), d, t); };
      go('move the packer up to 2450 m', 2450); go('move the packer to 20 m below the liner top', 2420); go('raise the packer 10 m', 2410); go('lower the packer 10 m', 2420); go('move the packer from 2420 to 2450 m', 2450);
      go('raise the packer to 2440 m', 2440); go('packer 5 m deeper', 2445); go('set the packer depth to 2480', 2480);
      s.say('make the packer 8 ft long'); near(assert, s.str('tubing').rows.filter((r) => r.kind === 'packer')[0].len_ft, 8, 'length'); near(assert, pk(), 2480, 'its top stays');
      s.no(assert, 'packer is at 2450 m', 'UNKNOWN_VERB', /To add one write "packer at 2450 m"; to move .* "move the packer to 2450 m"/);
      s.no(assert, 'move the packer and the nipple up 10 m', 'NO_TARGET', /semicolon/);
      s.say('move the bridge plug to 3265'); near(assert, s.M.plugs[0].top_ft * FT, 3265, 'plug'); s.say('move the second perforation to 3245 to 3258 m'); near(assert, s.M.perfs[1].bot_ft * FT, 3258, 'interval');
      s.no(assert, 'change the perfs to 3215-3245', 'AMBIGUOUS', /say which/); s.say('change perforation 1 to 3205-3230'); near(assert, s.M.perfs[0].top_ft * FT, 3205, 'interval 1');
      s.say('replace the packer with a retrievable packer'); near(assert, pk(), 2480, 'replaced in place'); assert.ok(s.str('tubing').rows.some((r) => /retrievable/i.test(r.name)) && !s.str('tubing').rows.some((r) => /production/i.test(r.name)));
      s.no(assert, 'delete the retrievable packer at 2700 m', 'NO_TARGET', /is at 2,480\.00 m/); s.say('delete the retrievable packer at 2480 m'); assert.ok(!s.str('tubing').rows.some((r) => /packer/i.test(r.name)));
    }
  },
  {
    name: 'RW20 an interval by its ordinal or its depths; perforation, plug, formation and string lines in the forms people type; several items on one line get the way to part them',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), s = session(E, true);
      s.say('perfs 3210-3240 m, 3250-3255 m, 3260-3264 m, 12 spf'); assert.deepStrictEqual(s.M.perfs.map((p) => p.spf), [12, 12, 12]);
      s.say('delete the second perforation'); assert.strictEqual(s.M.perfs.length, 2); near(assert, s.M.perfs[1].top_ft * FT, 3260, 'the third one stays');
      s.no(assert, 'delete the third perforation', 'OUT_OF_RANGE'); s.no(assert, 'delete perforation 3100-3110', 'NO_TARGET', /3,210\.00/); s.say('delete perforation 3260-3264'); s.say('delete the perforation at 3212 m'); assert.strictEqual(s.M.perfs.length, 0);
      s.say('perfs at 3210 to 3240'); near(assert, s.M.perfs[0].bot_ft * FT, 3240, 'at D to D');
      s.say('cement plug 3250-3280'); near(assert, s.M.plugs[0].bot_ft * FT, 3280, 'plug D-D'); s.say('formation Main sand 3040-3150 m'); assert.strictEqual(s.M.forms[0].name, 'Main sand'); near(assert, s.M.forms[0].bot_ft * FT, 3150, 'formation D-D');
      s.say('9 5/8" casing to 2743.2 m 47# L80'); assert.strictEqual(s.str(9.625).pipe.wt_ppf, 47); s.say('liner 7 in from 1950 m to 3300 m, 29# L80'); assert.deepStrictEqual([s.str('liner').pipe.wt_ppf, s.str('liner').pipe.grade], [29, 'L80']); near(assert, s.at('liner', 'top'), 1950, 'liner top');
      ['packer at 2500, nipple at 2510', 'tubing to 2850 m, packer at 2300 m', '9 5/8 casing shoe at 2100m, 7in liner from 1950 to 3300, perfs 3210-3240'].forEach((t) => s.no(assert, t, 'UNKNOWN_VERB', /^One item per line, or a semicolon between them: .*; /));
    }
  },
  {
    name: 'RW21 places: the end of the string, the surface, the shoe, "in the casing"; no built-in word is taken for filler, an unknown [key] is said',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: true, dc: false }), s = session(E, true);
      ['9-5/8" casing to 2650 m', 'tubing 3-1/2" to 2500 m'].forEach(s.say);
      s.say('wireline entry guide at the end of the tubing'); near(assert, s.at('tubing', s.str('tubing').rows.length - 1), 2500, 'guide at the end');
      s.say('tubing hanger at surface'); near(assert, s.at('tubing', 0), 0, 'hanger'); s.say('cement top at surface'); assert.strictEqual(s.str(9.625).toc_ft, 0);
      const by = (k) => { const t = s.str('tubing'); return s.at('tubing', t.rows.findIndex((r) => r.kind === k)); };
      s.say('packer at 200 m above the shoe'); near(assert, by('packer'), 2650 - 200 - 6 * FT, 'the bottom of the packer 200 m above the shoe, as without "at"');
      const j = s.say('safety joint right above the packer').sel[0], f = E.S.find(s.M, j), D = E.S.depths(s.M).byString[f.sid].rows[f.i]; near(assert, D.bot * FT, by('packer'), 'right above');
      s.no(assert, 'packer in the 9 5/8 casing at 1800 m', 'NO_TARGET', /part of the tubing/); s.say('float collar in the 9 5/8 casing at 1800 m'); assert.ok(/collar/.test(s.kinds(9.625)));
      ['constructor packer at 2600 m', 'delete the constructor', 'toString at 100 m'].forEach((t) => assert.ok(!s.dry(t).ok, t));
      assert.ok(/\[zzz\] is not in the catalogue/.test(s.say('[zzz] at 100 m').text)); assert.ok(!/not in the catalogue/.test(s.dry('packer at 90 m').lines.map((l) => l.text).join()));
    }
  },
  {
    name: 'RW22 a pasted tally: millimetres give the listed inch sizes; the tally CSV of every example reads back, string by string',
    wp: WP, opts: false,
    run(app, assert) {
      for (const metric of [true, false]) for (const dc of [false, true]) {
        const E = engines({ metric, dc, files: ALL });
        if (metric && !dc) {
          // casing and tubing by length in one table are strings of their own and are refused (plan section 17.12), so each size stands in a table that can be one string
          const ods = (rows) => { const R = plain(E.C.readTable('Item\tOD (mm)\tID (mm)\tLength (m)\n' + rows, { metric })); assert.ok(R.ok, JSON.stringify(R.issues)); return R.rows.map((r) => r.od_in); };
          assert.deepStrictEqual(ods('Tubing\t73.0\t62.0\t2000\nPacker\t150\t-\t2\nTubing\t60.3\t\t10').filter((x, i) => i !== 1), [2.875, 2.375]); assert.deepStrictEqual(ods('Casing\t244.5\t\t10'), [9.625]); assert.deepStrictEqual(ods('Casing\t339.7\t\t10'), [13.375]);
        }
        Object.keys(E.L.SAMPLES).forEach((k) => {
          const M = E.S.normalize(plain(E.L.SAMPLES[k].build())).M, csv = E.win.WTS_schem_io.csv(M, E.S.ctxOf(M), { fmt: E.F });
          M.strings.forEach((x) => {
            const R = plain(E.C.readTable(csv, { metric, string: x.name, start_ft: x.top_ft })), w = [k, x.name, metric, dc].join(' ');
            assert.deepStrictEqual(R.rows.map((r) => (r.row ? r.row.kind : r.issues[0].text)), plain(x.rows).map((r) => r.kind), w); assert.strictEqual(R.check.length, 0, w + ': ' + JSON.stringify(R.check[0]));
            R.rows.forEach((r, i) => { assert.ok(Math.abs(r.row.len_ft - x.rows[i].len_ft) < 0.02, w); assert.strictEqual(!!r.row.lenNom, !!x.rows[i].lenNom, w); if (x.rows[i].count && x.rows[i].jt_ft) assert.strictEqual(r.count, x.rows[i].count, w + ' joints'); });
          });
        });
      }
    }
  },
  {
    name: 'RW23 sheet and workbook: rows left out of the weight and the volume, the annulus of a string without a packer, joints as numbers, the top of the open hole',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false, dc: false, files: ALL }), S = E.S, X = E.win.WTS_schem_io, mod = (k) => S.normalize(plain(E.L.SAMPLES[k].build())).M;
      const h8 = mod('h8'), lo = S.leftOut(h8), t = h8.strings.filter((x) => x.role === 'tubing'), sum = t.reduce((a, x) => a + S.totals(h8, x.id, null).noWeight, 0);
      assert.ok(lo.wt > 0 && lo.wt === sum && lo.id > 0); const info = (k) => plain(X.book(mod(k), null, { fmt: E.F })).sheets.filter((q) => q.name === 'Information')[0].rows.map((r) => (r[0] && r[0].v) || r[0]).join('|');
      assert.ok(/Rows left out of that weight/.test(info('h8')) && /Rows left out of that volume/.test(info('h8')));
      assert.ok(/Annulus volume down to the string bottom/.test(info('f6')) && !/above the packer/.test(info('f6'))); assert.ok(/Annulus volume above the packer/.test(info('a1')));
      const c3 = mod('c3'), first = E.win.WTS_schem_sheet.build(c3, null, { fmt: E.F, paper: 'A4', land: true, views: 'simple', client: {} }).sheets[0].svg;
      assert.ok(/\(12 rows left out\)/.test(first) && !/>[^<]*\u2026</.test(first), 'the values of the well data fit in the narrow column');
      const a1 = mod('a1'), B = plain(X.book(a1, null, { fmt: E.F })), T = B.sheets[0].rows, c = T[0].findIndex((q) => q.v === 'Joints');
      T.slice(1).forEach((r) => assert.ok(r[c] == null || typeof r[c].v === 'number', JSON.stringify(r[c]))); assert.ok(T.some((r) => r[c + 1] === 'estimated'));
      const oh = B.sheets[1].rows.filter((r) => r[0] === 'Open hole')[0]; near(assert, oh[8].v, S.openHoleTop(a1), 'top of the open hole');
    }
  },
  {
    name: 'RW24 every offered fix for tools side by side clears that check; no fix is offered where another tool stands',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false, dc: false, files: ALL }), S = E.S; let M = S.normalize(plain(E.L.SAMPLES.e5.build())).M, ok = (r) => { assert.ok(r.ok, JSON.stringify(r.error)); return r.M; };
      const L = M.strings.filter((x) => x.kind === 'long')[0], K = M.strings.filter((x) => x.kind === 'short')[0], o = { mode: 'fit' };
      M = ok(S.op.placeAt(M, L.id, { kind: 'blast', len_ft: 40 }, 5000, o)); M = ok(S.op.placeAt(M, K.id, { kind: 'nipple', len_ft: 2 }, 5005, o));
      const st = (m) => S.checks(m, null, {}).filter((c) => c.code === 'DUAL_STAGGER' && /Landing nipple/.test(c.text) && /Blast/.test(c.text)), c = st(M)[0];
      assert.ok(c && /2 joints down \(6\d\.\d\d ft\)/.test(c.fix.label), JSON.stringify(c)); assert.strictEqual(st(ok(S.applyFix(M, c))).length, 0);
      const M2 = ok(S.op.placeAt(M, L.id, { kind: 'nipple', len_ft: 2 }, c.fix.args[2] + 0.5, o)); assert.ok(!st(M2)[0].fix, 'the place is taken: no fix');
    }
  },
  {
    name: 'RW25 a damaged assembly record is repaired and named, and never hides the others',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false, dc: false, files: ALL }), H = E.win.WTS_schem_shop, S = E.S, bad = { toString: 1 };
      const M = plain(S.blank()); M.asm = [{ id: bad, no: 1, name: 'First tool', rows: [{ id: bad, kind: 'nipple', name: 'Nipple', len_ft: 2 }] }, { id: 'a7', no: 2, name: 'Second tool', rows: [] }]; M.asmNext = 3;
      assert.deepStrictEqual(plain(H.list(M)).map((a) => a.name), ['Second tool'], 'as stored: the good one is shown');
      const N = S.normalize(M); assert.ok(N.fixes.some((f) => /"First tool" had an unusable id/.test(f.text))); assert.deepStrictEqual(plain(H.list(N.M)).map((a) => [a.id, a.name]), [['a8', 'First tool'], ['a7', 'Second tool']]);
      const r = E.win.WTS_schem_io.fromFile(JSON.stringify({ format: 'wts-schematic', version: 1, model: M })); assert.ok(r.ok && plain(r.warnings).some((w) => /First tool/.test(w)));
    }
  },
  {
    name: 'RW26 the page: Esc closes a menu and the help, no open check opens the notes, the examples are folded, the True view folds the library, a file without its pictures says so, the handle and hints of a phone',
    wp: WP,
    async run(app, assert) {
      const W = app.win, P = W.WTS_schem_page, d = W.document; app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(30); P.load(W.WTS_schem_lib.SAMPLES.d4.build(), 'test'); app.flush(30);
      const file = app.find('.wsb-menu[data-wsb-menu="file"]'), key = (el, k) => { el.dispatchEvent(new W.KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); app.flush(5); };
      file.setAttribute('open', ''); key(file.querySelector('summary'), 'Escape'); assert.ok(!file.hasAttribute('open') && d.activeElement === file.querySelector('summary'), 'the menu closes, the focus is on its button');
      app.click(app.find('[data-act="cmdhelp"]')); app.flush(5); assert.notStrictEqual(app.el('wsb_help').style.display, 'none'); key(app.el('wsb_cmd'), 'Escape'); assert.strictEqual(app.el('wsb_help').style.display, 'none', 'the help closes');
      app.click(app.find('[data-act="cmdhelp"]')); P.view('tally'); app.flush(10); assert.strictEqual(app.el('wsb_help').style.display, 'none', 'and on a change of view'); P.view('drawing'); app.flush(10);
      assert.ok(file.querySelector('details.wsb-exw [data-act="sample"]') && !file.querySelector('details.wsb-exw').hasAttribute('open'));
      assert.ok(!app.find('.wsb-ed.wsb-tv')); app.click(app.find('[data-act="mode"][data-v="true"]')); app.flush(20); assert.ok(app.find('.wsb-ed.wsb-tv'), 'the well along its path has the width'); app.click(app.find('[data-act="mode"][data-v="simple"]')); app.flush(20);
      if (!(P.api().checks().some((c) => !c.ignored && c.sev !== 'note'))) { app.click(app.find('[data-act="gochecks"]')); app.flush(20); assert.ok(app.find('[data-wsb-det="notes"]').open || app.find('[data-wsb-det="notes"]').hasAttribute('open'), 'the notes open'); }
      const css = app.el('wsb_css').textContent; assert.ok(/@media \(pointer:coarse\)\{[^@]*min-height:40px/.test(css) && /\.wsb-g1\{display:none!important\}/.test(css));
      assert.ok(!/total depth/.test(app.find('#wsb_res .rrow').textContent) && /The drawing is in the page PDF/.test(app.el('wsb_res').textContent)); assert.ok(('Notes ' + P.test.notesTrue).length <= 600 && ('Notes ' + P.test.notes).length <= 600);
      const M = JSON.parse(JSON.stringify(P.model())); M.asm = [{ id: 'a900', no: 1, name: 'Tool', rows: [], pics: [{ id: W.WTS_schem_shop.pics.id('data:image/jpeg;base64,/9j/' + 'A'.repeat(200)), name: 'Photo', kind: 'photo', w: 4, h: 3 }] }];
      const text = W.WTS_schem_io.toFile(M, {}); W.WTS_schem_ext.sheet.openText(text, P.api()); app.flush(20); assert.ok(/picture of an assembly record is not in a schematic file/.test(P.state().message.text), JSON.stringify(P.state().message));
    }
  },
  {
    name: 'RW27 fields are short in the display unit and keep the stored value; a dual well numbers on through its strings',
    wp: WP, opts: false,
    run(app, assert) {
      const M = engines({ metric: true, dc: false }).F, I = engines({ metric: false, dc: true }).F;
      assert.deepStrictEqual([M.cellNum(2.992, 'lengthSmall'), M.cellNum(75.25 / 25.4, 'lengthSmall'), M.cellNum(9.3, 'linearMass'), M.cellNum(7, 'lengthSmall')], ['76', '75.25', '13.84', '177.8']);
      assert.deepStrictEqual([I.cellNum(2.992, 'lengthSmall'), I.cellNum(88.9 / 25.4, 'lengthSmall'), I.cellNum(100 / 25.4, 'lengthSmall')], ['2,992', '3,5', '3,937']);
      const E = engines({ metric: false, dc: false, files: ALL }), S = E.S, e5 = S.normalize(plain(E.L.SAMPLES.e5.build())).M, c = S.codes(e5), all = [];
      e5.strings.filter((x) => x.role === 'tubing').forEach((x) => x.rows.forEach((r) => all.push(c[r.id]))); assert.strictEqual(new Set(all).size, all.length, all.join());
    }
  },
  {
    name: 'RW28 the drawing: perforations of three shots in a low drawing, a tool as wide as the casing wall leaves the walls as they are, a long name goes on in a second line; the default sheet of the example has no page for one line',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false, dc: false, files: ALL.concat(['48-calc-wellbore.js', '49-calc-schem-sym.js', '49-calc-schem-sym2.js', '49-calc-schem-true.js']) }), S = E.S, mod = (k) => S.normalize(plain(E.L.SAMPLES[k].build())).M;
      ['d4', 'e5', 'c3', 'a1'].forEach((k) => {
        const L = E.D.layout(mod(k), null, { width: 400, height: 520 }); L.items.filter((x) => x.type === 'perf').forEach((x) => assert.ok(x.y1 - x.y0 >= 15.5, k + ' perforation ' + (x.y1 - x.y0)));
        L.labels.filter((l) => l.type === 'row').forEach((l) => assert.ok(!/\u2026/.test(l.text), k + ': ' + l.text));
      });
      const M = mod('d4'), t = M.strings.filter((x) => x.role === 'tubing')[0], pk = t.rows.filter((r) => /packer/i.test(r.name))[0], wall = (m) => { const r = E.D.radial(m, { width: 230 }); return r.rOf(9.625) - r.rOf(8.681); };
      const w0 = wall(M), r = S.op.updateRow(M, t.id, pk.id, { od_in: 9 }, {}); assert.ok(r.ok); assert.ok(wall(r.M) <= w0 + 1.5, 'wall ' + wall(r.M) + ' was ' + w0);
      const a1 = mod('a1'), R = E.win.WTS_schem_sheet.build(a1, S.ctxOf(a1), { fmt: E.F, paper: 'A4', land: false, client: {} }); assert.strictEqual(R.N, 2); assert.ok(/Open checks: none\./.test(R.sheets[1].svg));
    }
  },
  {
    name: 'RW29 (chk-1) the base and the top of a formation move alone, a touching neighbour follows and is named; "the formation X" moves as a whole; an edge never crosses the other one',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false, dc: false }), mk = (...l) => { const s = session(E, false); l.forEach((t) => s.say(t)); s.f = () => s.M.forms.slice().sort((a, b) => a.top_ft - b.top_ft).map((x) => x.name.slice(-1) + ' ' + x.top_ft + '-' + x.bot_ft).join(', '); return s; };
      let s = mk('formation Shale A from 5000 to 9000 ft', 'formation Sand B from 6000 to 6500 ft'), r = s.say('move the base of Sand B to 6600 ft');
      assert.strictEqual(s.f(), 'A 5000-6000, B 6000-6600, A 6600-9000'); assert.ok(/the base of Sand B \(6,500\.00 ft\) to 6,600\.00 ft\. Its top stays at 6,000\.00 ft/.test(r.text) && /Shale A below it now starts at 6,600/.test(r.text), r.text);
      r = s.say('move the top of Sand B to 5900 ft'); assert.strictEqual(s.f(), 'A 5000-5900, B 5900-6600, A 6600-9000'); assert.ok(/Its base stays at 6,600/.test(r.text) && /Shale A above it now ends at 5,900/.test(r.text), r.text);
      s = mk('formation Sand A from 9000 to 9200 ft'); s.say('move the base of Sand A down 50 ft'); assert.strictEqual(s.f(), 'A 9000-9250'); s.say('raise the base of Sand A by 20 ft'); assert.strictEqual(s.f(), 'A 9000-9230'); s.say('move the top of Sand A to 9050 ft'); assert.strictEqual(s.f(), 'A 9050-9230');
      s.no(assert, 'move the base of Sand A to 9000 ft', 'BAD_ORDER', /below its top/); s.no(assert, 'move the top of Sand A to 9300 ft', 'BAD_ORDER', /move the formation Sand A to 9300/);
      r = s.say('move the formation Sand A to 9300 ft'); assert.strictEqual(s.f(), 'A 9300-9480'); assert.ok(/Move the formation Sand A \(9,050\.00 ft to 9,230\.00 ft\) to 9,300\.00 ft to 9,480\.00 ft/.test(r.text), r.text);
      s.say('move the Sand A formation up 100 ft'); assert.strictEqual(s.f(), 'A 9200-9380'); s.no(assert, 'move the formation Sand Z to 9000 ft', 'NO_TARGET');
      s.say('set depth of the base of Sand A to 9400 ft'); assert.strictEqual(s.f(), 'A 9200-9400');
      // a base that is the next top: both keep sharing it
      s = mk('formation Cap A at 5000 ft', 'formation Sand B at 6000 ft'); r = s.say('move the base of Cap A to 6100 ft'); assert.strictEqual(s.f(), 'A 5000-6100, B 6100-null'); assert.ok(/Sand B below it now starts at 6,100/.test(r.text), r.text);
      r = s.say('move the base of Sand B to 7000 ft'); assert.strictEqual(s.M.forms.filter((f) => f.name === 'Sand B')[0].bot_ft, 7000, 'a base that was not known is set (flow2-1)');
      s.no(assert, 'move the base of Sand B to 6000 ft', 'BAD_ORDER', /below its top/);
      // the catalogue item of that name is still the row
      s = mk('tubing 3 1/2 9.3# to 9000 ft', 'formation isolation valve at 8000 ft'); s.say('move the formation isolation valve to 8100 ft'); near(assert, s.at('tubing', 1), 8100, 'the valve');
      s.say('formation isolation valve at 8500 ft'); s.say('move formation isolation valve 2 to 8600 ft'); const v = () => { const x = s.str('tubing'), d = E.S.depths(s.M).byString[x.id]; return x.rows.map((r, i) => (r.kind === 'tubing' ? null : Math.round(d.rows[i].top))).filter((y) => y !== null).join(); }; assert.strictEqual(v(), '8100,8600');
      s.say('move the formation isolation valve 1 on the tubing to 8000 ft'); assert.strictEqual(v(), '8000,8600'); s.say('rename row 2 to Formation tester X'); s.say('move the formation tester X to 7900 ft'); assert.strictEqual(v(), '7900,8600'); s.say('rename row 2 to Formation isolation valve');
      s.say('delete the formation isolation valves on the tubing'); assert.strictEqual(v(), ''); s.no(assert, 'delete the formation Nowhere', 'NO_TARGET', /no formation called/);
    }
  },
  {
    name: 'RW30 (chk-2) added joints, counted or measured, continue the pipe beside them, and the preview names size and weight',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false, dc: false }), mk = (...l) => { const s = session(E, false); ['tubing 3 1/2 9.3# to 9000 ft', 'tubing 2 7/8 6.5# to 9500 ft'].concat(l).forEach((t) => s.say(t)); return s; }, ends = (s) => { const r = s.str('tubing').rows; return [r[0].od_in, r[r.length - 1].od_in, r[r.length - 1].wt_ppf, r[r.length - 1].id_in]; };
      const id = E.L.pipeSpec(2.875, 6.5, 'tubing').id_in;
      // above the last run with Keep depths on: that run gives the length and the string ends where it did
      [['add 3 joints of 31.5 ft', 94.5], ['add 5 joints above the bottom', 0, 'j'], ['add 3 joints', 94.5, 'j'], ['add joints 31.2, 31.4 ft', 62.6]].forEach((x) => {
        const s = x[2] ? mk('set joint length of tubing to 31.5 ft') : mk(), r = s.say(x[0]);
        assert.deepStrictEqual(ends(s), [3.5, 2.875, 6.5, id], x[0]); near(assert, s.at('tubing', 'bot'), 9500 + x[1], x[0]); assert.ok(/of 2-7\/8" 6\.5 lb\/ft/.test(r.text), r.text);
      });
      let s = mk(), r = s.say('add 2 joints of 30 ft at the top'); assert.strictEqual(ends(s)[0], 3.5); assert.ok(/3-1\/2" 9\.3 lb\/ft/.test(r.text), r.text);
      s = mk(); r = s.say('add 2 joints of 30 ft above row 2'); assert.ok(/of 2-7\/8"/.test(r.text), r.text); near(assert, s.str('tubing').rows.filter((x) => x.od_in === 2.875).reduce((t, x) => t + x.len_ft, 0), 500, 'that run gives the length (Keep depths on)');
      s = mk(); r = s.say('add 3 joints of 3 1/2 9.3#, joint length 31.5 ft'); assert.strictEqual(ends(s)[1], 3.5, 'a typed size wins'); assert.ok(/of 3-1\/2" 9\.3/.test(r.text), r.text);
      s = mk(); s.say('add 100 ft of 8.7# tubing'); assert.deepStrictEqual(ends(s), [3.5, 2.875, 8.7, E.L.pipeSpec(2.875, 8.7, 'tubing').id_in || undefined], 'a weight alone is a weight of that size');
      // a tool between: the pipe above it; a string with no rows yet: the pipe of the string is named
      s = mk('nipple at 9400 ft'); s.say('add 3 joints of 31.5 ft below the nipple'); assert.ok(s.str('tubing').rows.slice(1).every((x) => x.kind !== 'tubing' || x.od_in === 2.875));
      s = session(E, false); s.say('tubing 3 1/2 9.3#'); r = s.say('add 3 joints of 31.5 ft'); assert.ok(/3 joints of 3-1\/2" 9\.3 lb\/ft/.test(r.text), r.text);
    }
  },
  {
    name: 'RW31 (chk-4, -6) "casing shoe 7000 ft" is the shoe as with "at"; an unchanged shoe offers no float shoe; an intermediate casing',
    wp: WP, opts: false,
    run(app, assert) {
      const E = engines({ metric: false, dc: false }), s = session(E, false); s.say('9-5/8 47# L80 casing to 9000 ft');
      s.say('casing shoe 7000 ft'); near(assert, s.at(9.625, 'bot'), 7000, 'casing shoe'); s.say('9-5/8 casing shoe 9150 ft'); near(assert, s.at(9.625, 'bot'), 9150, 'with its size'); s.say('9-5/8 shoe 9160'); near(assert, s.at(9.625, 'bot'), 9160, 'size only');
      assert.strictEqual(s.kinds(9.625), 'casing'); s.say('7" liner from 8800 to 10600 ft'); s.say('liner shoe 10700 ft'); near(assert, s.at('liner', 'bot'), 10700, 'liner shoe'); s.say('liner top 8700 ft'); near(assert, s.at('liner', 'top'), 8700, 'liner top'); assert.ok(!/shoe|liner_?top/i.test(s.kinds('liner')));
      const r = s.say('the 7" shoe at 10700 ft'); assert.ok(/nothing to change/.test(r.text) && !/add /i.test(r.text), r.text);
      s.no(assert, 'casing shoe 7000 ft', 'AMBIGUOUS', /Say its size/); assert.ok(!s.dry('shoe 7000 ft').ok || !/Set the shoe/.test(s.dry('shoe 7000 ft').lines.map((l) => l.text).join()), 'a bare word is not a casing');
      s.say('float shoe at 9100 ft on the 9-5/8" casing'); assert.ok(/shoe/i.test(s.kinds(9.625)), 'the item by its own name');
      const m = session(engines({ metric: true, dc: false }), true), q = m.say('intermediate casing at 1500 m'); assert.ok(/Add an intermediate casing from/.test(q.text), q.text); assert.ok(/Add a surface casing/.test(m.say('surface casing at 500 m').text));
    }
  },
  {
    name: 'RW32 (chk-3) the survey, the base of a formation and the shots per foot are results: each change gives another fingerprint and run hash, in both views',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_schem_page, S = W.WTS_schem; app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(30); P.load(W.WTS_schem_lib.SAMPLES.d4.build(), 'test'); app.flush(30);
      const text = () => app.el('wsb_res').textContent, get = () => { app.flush(30); const m = W.WTS_reportModel.page('schematic'); return [W.WTS_report.fingerprintSync(m).hex16, W.WTS_runSnap.build(m, { route: 'schematic', canonModel: m }).hashes.run]; };
      const go = (r, w) => { const a = get(); assert.ok(P.commit(r, w), w); const b = get(); assert.ok(a[0] !== b[0] && a[1] !== b[1], w + ' changes both'); };
      const sv = (inc, azi) => S.op.setSurvey(P.model(), { rows: [{ md_ft: 0, inc_deg: 0, azi_deg: 0 }, { md_ft: 4000, inc_deg: inc, azi_deg: azi }, { md_ft: 12000, inc_deg: inc, azi_deg: azi }] });
      P.commit(S.op.setSurvey(P.model(), null), 'none'); app.flush(30); assert.ok(!/Well path/.test(app.findAll('#wsb_res .rbox-title').map((x) => x.textContent).join()));
      ['simple', 'true'].forEach((mode) => {
        P.commit(S.op.setView(P.model(), { mode }), 'view'); go(sv(20, 90), mode + ' survey'); assert.ok(/True vertical depth at total depth11,259\.2/.test(text()) && /Largest inclination20° at 4,000/.test(text()) && /direction 90°/.test(text()), text().slice(0, 1500));
        go(sv(60, 90), mode + ' inclination'); assert.ok(/7,213\.5|7,213\.49/.test(text())); go(sv(60, 120), mode + ' azimuth only'); assert.ok(/direction 120°/.test(text())); go(sv(60, null), mode + ' no azimuth'); assert.ok(/no azimuth/.test(text()));
      });
      P.load(W.WTS_schem_lib.SAMPLES.a1.build(), 'test'); app.flush(30); P.commit(S.op.addForm(P.model(), { name: 'Inner', top_ft: 9500, bot_ft: 9600, rock: 'shale' }), 'form');
      const id = P.model().forms.find((x) => x.name === 'Inner').id; go(S.op.updateForm(P.model(), id, { bot_ft: 9550 }), 'base'); assert.ok(/Inner9,500\.009,550\.00Shale/.test(app.el('wsb_depths').textContent), app.el('wsb_depths').textContent); go(S.op.updateForm(P.model(), id, { rock: 'lime' }), 'rock');
      const pid = P.model().perfs[0].id; go(S.op.updatePerf(P.model(), pid, { spf: 12 }), 'spf'); assert.ok(/12 shots per ft/.test(app.el('wsb_depths').textContent)); go(S.op.updatePerf(P.model(), pid, { phase: 45 }), 'phasing');
      P.load(W.WTS_schem_lib.SAMPLES.d4.build(), 'test'); app.flush(30); go(S.op.updateLine(P.model(), P.model().lines[0].id, { clamp: 'none' }), 'protectors');
      const t = P.model().strings.find((x) => x.role === 'tubing'), sv0 = t.rows.find((r) => /valve/i.test(r.name)); go(S.op.updateRow(P.model(), t.id, sv0.id, { state: sv0.state === 'closed' ? 'open' : 'closed' }, {}), 'a valve drawn closed');
    }
  },
  {
    name: 'RW33 (chk-5) in the Tally view the packer lines are folded and stay as they are left; the row panel stands below the tally between 761 and 1100 px',
    wp: WP,
    run(app, assert) {
      const W = app.win, P = W.WTS_schem_page; app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(30); P.load(W.WTS_schem_lib.SAMPLES.d4.build(), 'test'); app.flush(30);
      assert.ok(app.find('#wsb_fit > ul.wsb-fits') && !app.find('#wsb_fit details')); P.view('tally'); app.flush(20);
      const d = () => app.find('#wsb_fit details.wsb-fold'); assert.ok(d() && !d().hasAttribute('open') && /2 packers: how they sit/.test(d().querySelector('summary').textContent) && d().querySelectorAll('li [data-act="goto"]').length === 2);
      d().open = true; d().setAttribute('open', ''); d().dispatchEvent(new W.Event('toggle')); P.select([P.model().strings.filter((x) => x.role === 'tubing')[0].rows[0].id]); app.flush(20); assert.ok(d().hasAttribute('open'), 'it stays open');
      P.view('drawing'); app.flush(20); assert.ok(app.find('#wsb_fit > ul.wsb-fits'));
      assert.ok(app.el('wsb_css').textContent.indexOf('@media (min-width:761px) and (max-width:1100px){#wsb_root .wsb-ed[data-view="tally"] .wsb-main{grid-template-columns:minmax(0,1fr)!important}}') !== -1);
    }
  },
];
