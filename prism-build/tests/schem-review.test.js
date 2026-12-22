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
'use strict';

const WP = 'WSB-W3';
const FX = require('./_schem-shapes.js');
const { engines, plain, freeze, canon } = require('./_schem-env.js');
const FT = 0.3048;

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
      // a string word that is known: the answer shows forms that work, and they do
      const t = s.no(assert, 'drill pipe 3 1/2 to 9000 m', 'UNKNOWN_VERB', /work string/); s.dry(/say: (work string[^.]*)\./.exec(t)[1]).ok || assert.fail(t);
      s.no(assert, 'casing foo to 200 m', 'UNKNOWN_VERB', /can be written like/);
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
];
