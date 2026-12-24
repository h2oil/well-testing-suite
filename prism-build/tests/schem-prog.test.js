// Release 6.2, lane L3 (docs/V62-PLAN.md section 8.1): a casing programme pasted as a table, one string per line (prism-build/49-calc-schem-prog.js, WTS_schem_prog).
// Known answers by hand from the plan. Judge of every table: stored as it says, asked with the named words, or refused whole with nothing to store.
//
//   PG1  the shape of the fixture (_v62-shapes PROG); nothing given is changed
//   PG2  the table of the plan: three strings, in feet, in metres, with the decimal comma, in every page setting
//   PG3  a liner needs its top: refused whole without it, four strings with it, the liner 2,200 ft long
//   PG4  cement: "surface" is the ground level or the seabed of the well without a question, 0 and a depth above it are asked, a cement top outside its string is refused
//   PG5  what is asked, one question each, with the lines named
//   PG6  what is refused, with the way out; nothing is left to store
//   PG7  is(): every programme that the tally reader turns away, and no tally, survey or list
//   PG8  build(): one step, the strings that are drawn untouched; any difference from the table refuses the paste
//   PG9  names, grades, weights and sizes as they are stored; ditto marks and strings that may not be in the well
//   PG10 the choices of the reading table: another meaning, another unit, another decimal mark
'use strict';

const fs = require('fs'), path = require('path');
const FX = require('./_v62-shapes.js').PROG;
const env = require('./_schem-env.js');
const { plain } = env;
const WP = 'V62-L3';
const FILES = ['40-calc-schem-fmt.js', '40-calc-schem-lib.js', '40-calc-tubulars.js', '49-calc-schem-cmd.js', '49-calc-schem-draw.js', '49-calc-schem-model.js', '49-calc-schem-checks.js', '49-calc-schem-prog.js'];
const eng = (metric, dc) => { const E = env.engines({ files: FILES, metric: !!metric, dc: !!dc }); E.P = E.win.WTS_schem_prog; E.m = !!metric; return E; };
const near = (a, b, tol) => typeof a === 'number' && Math.abs(a - b) <= (tol || 1e-9);
const well = (E, t) => { const r = E.C.plan(null, t, { metric: false }); if (!r.ok) throw new Error(JSON.stringify(r.errors)); return r.M2; };
const bot = (s) => s.top_ft + s.rows.reduce((a, r) => a + r.len_ft, 0);
// read and make: R = what the reader says, S = the new strings, widest first
function go(E, t, o) {
  const e = Object.assign({ metric: E.m }, o || {}), is = E.P.is(t, e), raw = E.P.read(t, e), R = plain(raw), B = raw.ok ? E.P.build(e.W || null, raw, e) : null;
  return { is, R, B, S: B && B.ok ? plain(B.M.strings.filter((s) => B.sel.includes(s.id))) : null, asked: R.doubts.map((d) => d.key), text: R.doubts.concat(R.issues).map((d) => d.text).join(' | ') };
}
const refused = (assert, q, re, what) => { assert.ok(q.is, what + ': is a programme'); assert.ok(!q.R.ok && q.R.lines.length === 0 && q.R.issues.length > 0, what + ' ' + q.text); assert.ok(q.R.issues.some((x) => re.test(x.text)), what + ': ' + q.text); q.R.issues.forEach((x) => assert.ok(x.text.length < 300, x.text)); };

const H = ['String', 'OD (in)', 'Weight (lb/ft)', 'Grade', 'Hole (in)', 'Shoe (ft)', 'TOC (ft)'];
const ROWS = [['Conductor', '20', '94', 'K-55', '26', '300', '0'], ['Surface', '13-3/8', '68', 'K-55', '17-1/2', '2,500', '0'], ['Production', '9-5/8', '47', 'L-80', '12-1/4', '8,000', '2,000']];
const tab = (h, rows) => [h].concat(rows).map((r) => r.join('\t')).join('\n');
const T1 = tab(H, ROWS);
// what the plan gives for it: kind, OD, weight, grade, hole, top, shoe, cement top
const W1 = [['conductor', 20, 94, 'K55', 26, 0, 300, 0], ['surface', 13.375, 68, 'K55', 17.5, 0, 2500, 0], ['production', 9.625, 47, 'L80', 12.25, 0, 8000, 2000]];
const same = (assert, S, want, what) => { assert.strictEqual(S.length, want.length, what); S.forEach((s, i) => { const w = want[i]; assert.deepStrictEqual([s.role, s.kind, s.pipe.od_in, s.pipe.wt_ppf, s.pipe.grade], ['casing', w[0], w[1], w[2], w[3]], what); [[s.hole_in, w[4]], [s.top_ft, w[5]], [bot(s), w[6]], [s.toc_ft, w[7]]].forEach((p, k) => assert.ok(p[1] === null ? p[0] === null : near(p[0], p[1], 1e-6), what + ' ' + w[0] + ' ' + ['hole', 'top', 'shoe', 'cement top'][k] + ' ' + p)); }); };
const SEA = 'datum rkb 80 ft\nwater depth 300 ft', LAND = 'ground level 0 ft\ndatum rkb 30 ft';

module.exports = [
  { name: 'PG1 the shape of the contract; the drawing and the choices given are not changed', wp: WP, opts: false, run(app, assert) {
    const E = eng(false, false), W = env.freeze(well(E, SEA)), cols = env.freeze({}), R = E.P.read(T1, env.freeze({ W, cols, metric: false }));
    FX.fn.forEach((f) => assert.strictEqual(typeof E.win[FX.ns][f], 'function', f)); assert.ok(fs.existsSync(path.join(__dirname, '..', FX.file)));
    assert.deepStrictEqual(Object.keys(R), FX.read.slice()); assert.strictEqual(R.rows.length, 0 + E.P.read(T1, {}).rows.length - 1, 'the conductor ends above the seabed');
    const Q = E.P.read(T1, {}); Q.rows.forEach((r) => assert.deepStrictEqual(Object.keys(r), FX.row.slice())); assert.strictEqual(Q.lines.length, 3); assert.deepStrictEqual([E.P.TOL.ft, E.P.TOL.in], [FX.tol.ft, FX.tol.in]);
    const D = E.P.read(T1.replace(/ \(ft\)/g, ''), {}); D.doubts.forEach((d) => assert.deepStrictEqual(Object.keys(d), FX.doubt.slice())); assert.ok(D.doubts.length); const X = E.P.read(T1.replace('8,000', 'TBC'), {}); X.issues.forEach((d) => assert.deepStrictEqual(Object.keys(d), FX.issue.slice())); assert.ok(X.issues.length);
    ['', '   ', null, undefined, 'x', 'packer at 2500 m', '9-5/8" casing to 8000 ft\n7" liner from 7700 ft to 10200 ft'].forEach((t) => { assert.strictEqual(E.P.is(t, {}), false, String(t)); assert.strictEqual(E.P.read(t, {}).ok, false); });
    assert.deepStrictEqual(env.errors(E), []);
  } },
  { name: 'PG2 the table of the plan: conductor, surface and production casing with these numbers, whatever the unit, the page or the decimal mark', wp: WP, opts: false, run(app, assert) {
    const m = (x) => x.map((r) => r.slice(0, 5).concat(r.slice(5).map((v) => ({ 300: '91.44', '2,500': '762', '8,000': '2,438.4', '2,000': '609.6', 0: '0' })[v])));
    const HM = H.map((h) => h.replace('(ft)', '(m)')), comma = (t) => t.replace(/2,438\.4/g, '2.438,4').replace(/91\.44/g, '91,44').replace(/609\.6/g, '609,6');
    const HK = ['String', 'OD (mm)', 'Weight (kg/m)', 'Grade', 'Hole (mm)', 'Shoe (m)', 'TOC (m)'], K = [['Conductor', '508', '139.89', 'K-55', '660.4', '91.44', '0'], ['Surface', '339.7', '101.2', 'K-55', '444.5', '762', '0'], ['Production', '244.5', '69.94', 'L-80', '311.1', '2438.4', '609.6']];
    [[false, false], [true, false], [false, true], [true, true]].forEach(([met, dc]) => {
      const E = eng(met, dc);
      [['feet', T1], ['metres', tab(HM, m(ROWS))], ['metres, decimal comma', comma(tab(HM, m(ROWS)))], ['mm and kg/m', tab(HK, K)], ['from the deepest up', tab(H, ROWS.slice().reverse())], ['parted by semicolons', T1.replace(/\t/g, ';')], ['upright lines', T1.split('\n').map((l) => '| ' + l.replace(/\t/g, ' | ') + ' |').join('\n')]].forEach(([w, t]) => {
        const q = go(E, t), what = w + ', page ' + met + dc; assert.ok(q.is && q.R.ok, what + ' ' + q.text); assert.deepStrictEqual(q.asked, dc && /2,500/.test(t) ? ['dc'] : [], what);      // "2,500" against the decimal comma of the app: asked, and read as 2500 assert.ok(q.B.ok, what + JSON.stringify(q.B.error)); same(assert, q.S, W1, what); assert.strictEqual(q.B.doubts.length, 0, what);
        assert.deepStrictEqual(q.R.rows.map((r) => r.od_in), [20, 13.375, 9.625], 'widest first'); assert.ok(q.R.rows.every((r) => !r.topStated && !r.tocSurface));
      });
      // no Top column, or "surface" under Top: said, not asked
      const q = go(E, tab(H.concat('Top (ft)'), ROWS.map((r) => r.concat('surface')))); assert.deepStrictEqual(q.asked, dc ? ['dc'] : []); same(assert, q.S, W1, 'surface under Top'); assert.ok(plain(E.P.says(q.R, { metric: met })).some((x) => /typed casing line without "from"/.test(x)));
    });
  } },
  { name: 'PG3 a liner without its top is refused with the whole table; with it the liner is 2,200 ft long', wp: WP, opts: false, run(app, assert) {
    const L = ['Liner', '7', '29', 'L-80', '8-1/2', '10,000', '7,800'];
    [false, true].forEach((met) => {
      const E = eng(met, false); refused(assert, go(E, tab(H, ROWS.concat([L]))), /^Liner 7" \(line 5\): give its top/, 'no Top column');
      const HT = H.slice(0, 5).concat('Top (ft)', H.slice(5)), top = (r, t) => r.slice(0, 5).concat(t, r.slice(5)), all = (t) => tab(HT, ROWS.map((r) => top(r, '0')).concat([top(L, t)]));
      ['', '-', 'surface'].forEach((t) => refused(assert, go(E, all(t)), /^Liner 7" \(line 5\): give its top/, 'top ' + JSON.stringify(t)));
      const q = go(E, all('7,800')); assert.deepStrictEqual(q.asked, []); same(assert, q.S, W1.concat([['liner', 7, 29, 'L80', 8.5, 7800, 10000, 7800]]), 'with the top'); assert.ok(near(q.S[3].rows[0].len_ft, 2200, 1e-6));
      // a 0 that fills the cell is no top of a liner: asked
      const z = go(E, tab(HT.slice(0, 7), [top(ROWS[2], '0').slice(0, 7), top(L, '0').slice(0, 7)])); assert.ok(z.R.ok && z.asked.includes('liner'), z.text);
      // the order of the strings: the liner before its casing, and one that hangs in nothing
      assert.ok(go(E, tab(HT, [top(L, '7,800')].concat(ROWS.map((r) => top(r, '0'))))).B.ok); const g = go(E, tab(HT, [top(ROWS[1], '0'), top(L, '7,800')])); assert.ok(g.B.ok && g.B.doubts.some((d) => /gap of/.test(d.text)), JSON.stringify(plain(g.B.doubts)));
    });
  } },
  { name: 'PG4 cement to surface is the ground level or the seabed of the well; 0 there is asked; a cement top outside its string is refused', wp: WP, opts: false, run(app, assert) {
    const t = (toc) => tab(H, [ROWS[1].slice(0, 6).concat(toc), ROWS[2]]);
    [false, true].forEach((met) => {
      const E = eng(met, false);
      [[SEA, 380, /seabed/], [LAND, 30, /ground level/], [null, 0, /./]].forEach(([w, at, say]) => {
        const W = w ? well(E, w) : null;
        ['surface', 'Surface', 'to surface', 'SURFACE', 'surf.', 'ground level', 'seabed', 'mudline'].forEach((x) => { const q = go(E, t(x), { W }); assert.deepStrictEqual(q.asked, [], x + ' ' + q.text); assert.ok(near(q.S[0].toc_ft, at), x + ' ' + q.S[0].toc_ft); assert.strictEqual(q.R.rows[0].toc_ft, null); assert.strictEqual(q.R.rows[0].tocSurface, true); assert.ok(/, cemented to surface$/.test(q.R.lines[0]), q.R.lines[0]); assert.ok(plain(E.P.says(q.R, { W, metric: met })).some((l) => /^Cement to surface: /.test(l) && say.test(l))); });
        const q = go(E, t('0'), { W }); assert.deepStrictEqual(q.asked, at ? ['toc'] : [], '0 at ' + at); assert.ok(near(q.S[0].toc_ft, at)); assert.ok(!at || (say.test(q.text) && /line 2/.test(q.text)), q.text);
      });
      const W = well(E, SEA), q = go(E, t('200'), { W }); assert.deepStrictEqual(q.asked, ['toc']); assert.ok(near(q.S[0].toc_ft, 380) && near(q.S[1].toc_ft, 2000)); assert.deepStrictEqual(go(E, t('400'), { W }).asked, []);
      // a conductor that ends above the seabed has no cement there
      refused(assert, go(E, tab(H, [ROWS[0].slice(0, 6).concat('surface'), ROWS[1]]), { W }), /ends at .* above the seabed/, 'conductor above the seabed');
      refused(assert, go(E, t('3,000')), /^Surface casing 13-3\/8" \(line 2\): the cement top .* is below the shoe/, 'below the shoe'); refused(assert, go(E, t('-10')), /above the depth reference/, 'a negative depth');
      const HT = ['String', 'OD (in)', 'Top (ft)', 'Shoe (ft)', 'TOC (ft)'], lin = (toc) => tab(HT, [['Production', '9-5/8', '0', '8000', '2000'], ['Liner', '7', '7800', '10000', toc]]);
      refused(assert, go(E, lin('7000')), /is above the top of the string/, 'above the liner'); refused(assert, go(E, lin('0'), { W: well(E, LAND) }), /is above the top of the string/, 'no surface for a liner');
      let l = go(E, lin('surface')); assert.deepStrictEqual(l.asked, ['tocLiner']); assert.ok(near(l.S[1].toc_ft, 7800)); l = go(E, lin('TOL')); assert.deepStrictEqual(l.asked, []); assert.ok(near(l.S[1].toc_ft, 7800)); l = go(E, lin('')); assert.strictEqual(l.S[1].toc_ft, null); l = go(E, lin('none')); assert.deepStrictEqual(l.asked, ['tocWord']); assert.strictEqual(l.S[1].toc_ft, null);
    });
  } },
  { name: 'PG5 one question for each thing that was taken for granted, with the lines named', wp: WP, opts: false, run(app, assert) {
    const E = eng(false, false), M = eng(true, false), ask = (q, keys, re) => { assert.ok(q.is && q.R.ok && q.B.ok, q.text); assert.deepStrictEqual(q.asked, keys, q.text); assert.ok(re.test(q.text), q.text); return q; };
    let q = ask(go(E, T1.replace('12-1/4', '8-1/2')), ['hole'], /9-5\/8" casing in a hole of 8-1\/2" \(line 4\)/); assert.strictEqual(q.S[2].hole_in, 8.5, 'stored as the table says');
    q = ask(go(E, T1.replace(/ \(ft\)/g, '')), ['unit'], /No unit was given for the depths and the cement tops: they are read in feet/); assert.ok(near(bot(q.S[2]), 8000)); q = ask(go(M, T1.replace(/ \(ft\)/g, '')), ['unit'], /read in metres/); assert.ok(near(bot(q.S[2]), 8000 / 0.3048, 1e-6));
    ask(go(E, T1.replace(/ \(in\)/g, '')), ['size'], /sizes of the casing and the hole: they are read in inches/); ask(go(E, T1.replace(' (lb/ft)', '')), ['wt'], /weights: they are read in lb\/ft/); [['Weight (lb/ft)', 'ppf'], ['Weight (lb/ft)', 'lb/ft']].forEach(([a, b]) => { const x = go(E, T1.replace(a, b)); assert.deepStrictEqual([x.asked, x.S.map((s) => s.pipe.wt_ppf)], [[], [94, 68, 47]], b); }); ask(go(E, T1.replace('TOC (ft)', 'TOC')), ['unit2'], /"TOC": read in feet, as the other depths are/);
    // sizes in millimetres and no unit at the depths: the feet of the page are put in question
    q = ask(go(E, 'String\tOD (mm)\tShoe\nSurface\t339.7\t762\nProduction\t244.5\t2438'), ['unit'], /sizes are in millimetres: are the depths in metres\?/);
    q = ask(go(E, 'Casing size (in)\tSetting depth (ft)\n13-3/8\t2500\n9-5/8\t8000'), ['kind'], /lines 2 and 3 are \(13-3\/8", 9-5\/8"\): read as production casing/); assert.deepStrictEqual(q.S.map((s) => [s.kind, s.name]), [['production', '13-3/8" casing'], ['production', '9-5/8" casing']]);
    ask(go(E, 'String\tOD (in)\tDepth (ft)\nSurface casing\t13-3/8\t2500\nProduction casing\t9-5/8\t8000'), ['depth'], /says neither shoe nor setting depth/);
    q = ask(go(E, 'String\tOD (in)\tShoe (ft)\nSurface\t9-5/8\t2500\nProduction\t13-3/8\t8000'), ['order'], /Production casing 13-3\/8" \(line 3\) is not smaller than Surface casing 9-5\/8" \(line 2\)/);
    q = ask(go(E, tab(H.concat('Remarks', 'Burst (psi)'), ROWS.map((r, i) => r.concat(i ? 'tested' : '', '3000')))), ['left'], /^Left out: Remarks, Burst \(psi\)\./); assert.strictEqual(q.B.lines.filter((l) => l.kind === 'ask').length, 0);
    ask(go(E, 'Section\tOD (in)\tShoe (ft)\n17-1/2\t13-3/8\t2500\n12-1/4\t9-5/8\t8000'), ['cols', 'kind'], /"Section" stands over sizes: read as hole size/); ask(go(E, 'Name\tDiameter (in)\tCasing seat (ft)\nSurface casing\t13-3/8\t2500\nProduction casing\t9-5/8\t8000'), ['cols'], /"Diameter \(in\)" is read as casing size/); ask(go(E, T1.replace('Shoe (ft)', 'Shoe (planned) (ft)')), ['cols'], /is read as shoe/);
    // a column that can hold sacks: asked as a depth, left out with its unit; "above shoe" is no depth
    const cem = (h, v) => go(E, tab(['String', 'OD (in)', 'Shoe (ft)', h], [['Surface', '13-3/8', '2500', v]])); assert.deepStrictEqual(cem('Cement', '1200').asked, ['unit2', 'cols']); assert.deepStrictEqual(cem('Cement', 'surface').asked, []); ['Cement (sx)', 'TOC (ft above shoe)', 'Shoe (ft TVD)'].forEach((h) => { const x = cem(h, '1200'); assert.deepStrictEqual(x.asked, ['left'], h); assert.strictEqual(x.S[0].toc_ft, null, h); });
    ask(go(E, T1.replace('\t47\t', '\t290\t')), ['saneWt'], /290 lb\/ft for 9-5\/8" casing \(line 4\)/); ask(go(E, 'String\tOD (in)\tTop (ft)\tShoe (ft)\nSurface\t13-3/8\t\t2500\nProduction\t9-5/8\t0\t8000'), ['top'], /No top is given on line 2/);
    ask(go(E, 'String\tOD (in)\tTop (ft)\tShoe (ft)\nProduction\t9-5/8\t0\t8000\nProduction\t7\t7800\t10000'), ['deep'], /7" casing \(line 3\) starts at 7,800\.00 ft/);
    // the strings that are drawn: the same kind and size is left out, another kind is another string
    let W = well(E, '13-3/8" 68 lb/ft surface casing to 2500 ft\ntubing 3-1/2" to 7000 ft'); const was = JSON.stringify(W);
    q = ask(go(E, T1, { W }), ['drawn3'], /Surface casing 13-3\/8" \(line 3\) is in the well already/); assert.deepStrictEqual(q.S.map((s) => s.kind), ['conductor', 'production']); assert.strictEqual(JSON.stringify(W), was); assert.strictEqual(JSON.stringify(q.B.M.strings.filter((s) => !q.B.sel.includes(s.id))), JSON.stringify(W.strings));
    W = well(E, '13-3/8" 68 lb/ft casing to 2500 ft'); q = ask(go(E, T1, { W }), ['size3'], /A string of 13-3\/8" is in the well already/); assert.strictEqual(q.S.length, 3);
    refused(assert, go(E, T1, { W: well(E, '20" conductor to 300 ft\n13-3/8" surface casing to 2500 ft\n9-5/8" production casing to 8000 ft') }), /nothing to add/, 'all drawn');
    // the words of a doubt are short enough for the button
    [T1.replace(/ \((?:ft|in|lb\/ft)\)/g, ''), 'Casing size\tDepth\tRemarks\n13-3/8\t2500\tx\n9-5/8\t8000\ty'].forEach((t) => plain(E.P.read(t, {})).doubts.forEach((d) => { assert.ok(d.say.length < 60 && !/undefined|NaN|null/.test(d.text + d.say), d.say); }));
  } },
  { name: 'PG6 refused whole, with the way out in the words', wp: WP, opts: false, run(app, assert) {
    [false, true].forEach((met) => {
      const E = eng(met, false), R = (rows, h) => go(E, tab(h || ['String', 'OD (in)', 'Shoe (ft)'], rows)), A = ['Surface casing', '13-3/8', '2500'];
      [[[A, ['Production casing', '9-5/8', '']], /Production casing 9-5\/8" \(line 3\) has no shoe depth/], [[A, ['Production casing', '', '8000']], /line 3 .*has no casing size/i], [[A, ['Float collar', '13-3/8', '2460']], /Line 3 is a tool \("Float collar"\)/], [[A, ['Casing hanger', '13-3/8', '20']], /Line 3 is a tool/], [[A, ['DV tool', '9-5/8', '5000']], /Line 3 is a tool \("DV tool"\)/], [[A, ['TD', '', '12000']], /has no casing size\. For the total depth .* td 12000 ft\./],
        [[A, ['Production tubing', '3-1/2', '9500']], /is no casing.*tubing 3-1\/2" to/], [[A, ['Production casing', '9-5/8', '70000']], /deeper than/], [[A, ['Production casing', '9-5/8', '-8000']], /a depth is 0 or more/], [[A, ['Production casing', '9-5/8', '8000/7900']], /"8000\/7900" under "Shoe \(ft\)" is not a depth/],
        [[A, ['Production casing', '9-5/8', '8000 (7900 TVD)']], /true vertical depth/], [[A, ['Production casing', '9-5/8', "8000' 6\""]], /Feet and inches in one cell/], [[A, ['Production casing', '9-5/8 x 7', '8000']], /Line 3 .*names two sizes/], [[A, ['Production casing', '9-5/8" 47', '8000']], /Line 3: "47" in .* is not understood/], [[['13-3/8" x 9-5/8" casing', '', '5000']], /names two sizes/],
        [[A, ['Surface / production casing', '9-5/8', '8000']], /names two kinds of string/], [[A, ['7" production casing', '9-5/8', '8000']], /the name says 7" and the column "OD \(in\)" says 9-5\/8"/], [[A, ['Production casing', '244.5', '8000']], /cannot be the diameter of a casing in inches/],
        [[['Production casing', '9-5/8', '5000'], ['Production casing', '9-5/8', '8000']], /Lines 2 and 3 are both production casing of 9-5\/8"/]].forEach(([rows, re]) => refused(assert, R(rows), re, JSON.stringify(rows[rows.length - 1])));
      const HO = ['String', 'Hole (in)', 'OD (in)', 'Top (ft)', 'Shoe (ft)'];
      refused(assert, R([['Surface', '17-1/2', '13-3/8', '0', '2500'], ['Open hole', '8-1/2', '', '', '12000']], HO), /has a hole and no casing.*open hole 8-1\/2" to 12000 ft/, 'open hole'); refused(assert, R([['Surface', '17-1/2', '13-3/8', '0', '2500'], ['', '8-1/2', '', '', '12000']], HO), /open hole 8-1\/2" to 12000 ft/, 'a hole row without a name');
      assert.ok(E.C.plan(well(E, '13-3/8" casing to 2500 ft'), 'open hole 8-1/2" to 12000 ft', { metric: met }).ok, 'the offered line reads');
      refused(assert, R([['Surface', '17-1/2', '13-3/8', '2500', '2500']], HO), /is not below the top/, 'shoe at the top');
      refused(assert, R([['Surface casing', '13-3/8', '2500'], ['Production casing', '9-5/8', '7900']], ['String', 'OD (in)', 'Shoe TVD (ft)']), /true vertical depths only/, 'TVD only'); refused(assert, R([['Surface casing', '13-3/8', '2500/2480']], ['String', 'OD (in)', 'Shoe (ft MD/TVD)']), /holds two depths in one cell/, 'MD and TVD in one cell'); refused(assert, R([['Surface casing', '17-1/2', '13-3/8', '68']], ['String', 'Hole (in)', 'OD (in)', 'Weight (lb/ft)']), /No column gives the shoe depths/, 'no shoe');
      const two = ['String', 'OD (in)', 'Setting depth (ft)', 'Shoe (m)']; refused(assert, R([['Surface', '13-3/8', '2500', '762'], ['Production', '9-5/8', '8000', '2500']], two), /do not agree: on line 3/, 'two depths'); const ok = R([['Surface', '13-3/8', '2500', '762'], ['Production', '9-5/8', '8000', '2438']], two); assert.ok(ok.R.ok && ok.asked.length === 0, ok.text); assert.ok(ok.S.every((s, i) => near(bot(s), [2500, 8000][i], 2.2)));
      refused(assert, R([['Surface', '13-3/8', '2500 ft', '0'], ['Production', '9-5/8', '2438 m', '609']], ['String', 'OD (in)', 'Shoe', 'TOC']), /no unit is given for "609" under "TOC"/, 'two units and a bare number'); refused(assert, R([['Surface', '13-3/8', '2.5']], ['String', 'OD (in)', 'Shoe (x1000 ft)']), /holds a factor/, 'a factor'); refused(assert, R([['Surface', '13-3/8', '2500']], ['String', 'OD (in)', 'Shoe (yd)']), /not one of a depth/, 'yards');
      // depths that count from the ground or the seabed, in a well whose reference stands above it: refused; without a reference asked
      const WR = well(E, 'datum rkb 80 ft\nwater depth 300 ft'), D3 = (t) => [t.replace('Shoe (ft)', 'Shoe (ft BML)'), t.replace('Shoe (ft)', 'Shoe below seabed (ft)'), 'All depths below mudline\n' + t], P3 = 'String\tOD (in)\tShoe (ft)\nSurface\t13-3/8\t2500';
      D3(P3).forEach((t) => { refused(assert, go(E, t, { W: WR }), /do not count from the depth reference of this well/, t); const q = go(E, t); assert.deepStrictEqual(q.asked, ['datum'], t + q.text); assert.ok(near(bot(q.S[0]), 2500)); });
      refused(assert, go(E, 'Casing programme (m TVD)\n' + P3), /says true vertical depths/, 'TVD above the headings'); ['Casing programme, Example well\n', 'RKB 30 ft above ground level, depths in ft MDRT\n', 'Water depth 300 ft\n'].forEach((h) => { const q = go(E, h + P3); assert.deepStrictEqual([q.asked, q.S.length], [[], 1], h + q.text); assert.ok(/^One line above the headings was left out/.test(plain(E.P.says(q.R, {}, h + P3))[0]), h); });
      refused(assert, go(E, 'All depths in metres, tops in feet\nString\tOD (in)\tShoe\nSurface\t13-3/8\t2500'), /name metres and feet/, 'two units above');
    });
  } },
  { name: 'PG7 is(): the programmes that the tally reader turns away; never a tally, a survey, a list of tops or typed lines', wp: WP, opts: false, run(app, assert) {
    const G = require('./_schem-gen-tables.js');
    [false, true].forEach((m) => { const E = eng(m, false), u = m ? 'm' : 'ft', e = { metric: m };
      ['Casing size\tWeight\tSetting depth (' + u + ')\n13-3/8\t68\t2000\n9-5/8\t47\t2500', 'Size\tWeight\tGrade\tSetting depth (' + u + ')\n13-3/8\t68\tK55\t2000\n9-5/8\t47\tL80\t2500', 'String\tSize\tShoe (' + u + ')\nSurface casing\t13-3/8\t2000\nProduction casing\t9-5/8\t2500', 'Casing\tSize\tSet depth (' + u + ')\nSurface\t13-3/8\t2000\nProduction\t9-5/8\t2500',
        'Casing size (in)\tTop (' + u + ')\tBottom (' + u + ')\n13-3/8\t0\t2000\n9-5/8\t0\t2500', 'Hole\tSize\tTOC (' + u + ')\tSetting depth (' + u + ')\n17-1/2\t13-3/8\t0\t2000\n12-1/4\t9-5/8\t1500\t2500', 'String\tOD (in)\tTop (' + u + ')\tBottom (' + u + ')\nSurface casing\t13-3/8\t0\t2000\nProduction casing\t9-5/8\t0\t2500',
        'Item\tOD (in)\tTop (' + u + ')\tBottom (' + u + ')\nSurface casing\t13-3/8\t0\t2000\nProduction casing\t9-5/8\t2000\t2500', 'String\tOD (in)\tFrom (' + u + ')\tTo (' + u + ')\nIntermediate casing\t13-3/8\t0\t2000\nIntermediate casing\t9-5/8\t2000\t2500'].forEach((t) => { assert.ok(!E.C.readTable(t, e).ok, t); assert.strictEqual(E.P.is(t, e), true, t); const q = go(E, t); assert.ok(q.R.ok && q.B.ok && q.S.length === 2, t + ' ' + q.text); assert.ok(near(bot(q.S[1]), m ? 2500 / 0.3048 : 2500, 1e-6)); });
      ['Item\tOD (in)\tDepth (' + u + ')\nPacker\t5.9\t2100\nLanding nipple\t4\t2150', 'Item\tOD (in)\tSetting depth (' + u + ')\nPacker\t5.9\t2100\nLanding nipple\t4\t2150', 'Item\tLength (' + u + ')\nCasing string\t\nCasing 9-5/8 47#\t2500\nTubing string\t\nTubing 3-1/2 9.3#\t2100',
        'Item\tOD (in)\tWeight (lb/ft)\tLength (' + u + ')\tSetting depth (' + u + ')\nCasing\t9.625\t47\t2400\t2400\nFloat shoe\t9.625\t\t0.5\t2400.5', 'Item\tOD (in)\tTop (' + u + ')\tBottom (' + u + ')\nCasing\t9-5/8\t0\t1500\nCasing\t9-5/8\t1500\t2500', 'Item\tOD (in)\tTop (' + u + ')\tBottom (' + u + ')\nProduction casing\t9-5/8\t0\t2500', 'Item\tSerial no\nPacker\tSN-1', 'MD (' + u + ')\tIncl\tHole\tTool\tTop\n0\t0\t0\tMWD\t25\n1700\t0.14\t206.8\tMWD\t-1675', 'Conductor 20" to 300 ft, cemented to surface\n13-3/8" casing to 2500 ft, cemented to surface'].forEach((t) => assert.strictEqual(E.P.is(t, e), false, t)); });
    const E = [eng(false, false), eng(true, false)], n = {}; ['tally', 'survey', 'tops', 'joints', 'stack', 'prog'].forEach((kind) => { for (let s = 88001; s < 88001 + (kind === 'tally' ? 400 : 120); s++) { const c = G.make(s, { kind }); if (c.page.comma) continue; const y = E[c.page.metric ? 1 : 0].P.is(c.text, { metric: c.page.metric }); assert.strictEqual(y, kind === 'prog', 'seed ' + s + ' ' + kind + '\n' + c.text); n[kind] = (n[kind] || 0) + 1; } }); assert.ok(n.tally > 300 && n.prog > 90);
  } },
  { name: 'PG8 build(): what would be stored is held against the table, value by value; nothing is stored when it differs', wp: WP, opts: false, run(app, assert) {
    const E = eng(false, false), plan = E.C.plan, R = E.P.read(T1, {}), W = env.freeze(well(E, 'tubing 3-1/2" to 7000 ft\npacker at 6900 ft'));
    const B = E.P.build(W, R, {}); assert.ok(B.ok && B.n === 3 && B.label === 'Casing programme: 3 strings' && B.M === B.M2); assert.strictEqual(plain(B.M.strings).filter((s) => s.role === 'tubing').length, 1); assert.strictEqual(E.C.plan(W, R.lines.join('\n'), { metric: false }).M2.strings.length, 4, 'the lines are typed lines');
    // each value in turn, changed on its way to the drawing
    const say = { 'pipe.od_in': 'would not be stored', 'pipe.wt_ppf': 'weight', 'pipe.grade': 'grade', top_ft: 'top', hole_in: 'hole', toc_ft: 'cement top', name: 'name', len: 'shoe', kind: 'would not be stored', gone: 'would be stored', old: 'is never changed from here' };
    Object.keys(say).forEach((k) => {
      E.C.plan = (a, b, c) => { const P = plan(a, b, c), s = P.M2.strings.filter((x) => x.role === 'casing')[2]; if (k === 'gone') P.M2.strings.splice(P.M2.strings.indexOf(s), 1); else if (k === 'old') P.M2.strings.filter((x) => x.role === 'tubing')[0].rows[0].len_ft += 1; else if (k === 'len') s.rows[0].len_ft += 0.02; else if (k === 'name') s.name = 'X'; else if (k === 'kind') s.kind = 'liner'; else if (k === 'pipe.grade') s.pipe.grade = 'L81'; else if (k === 'pipe.wt_ppf') s.pipe.wt_ppf = 47.5; else if (k === 'pipe.od_in') s.pipe.od_in = 9.63; else s[k] = (s[k] || 0) + 0.02; return P; };
      const x = E.P.build(W, R, {}); assert.ok(!x.ok && x.error.text.includes(say[k]) && /Nothing was stored/.test(x.error.text), k + ' ' + JSON.stringify(plain(x)));
    });
    // inside the tolerances of the contract
    E.C.plan = (a, b, c) => { const P = plan(a, b, c), s = P.M2.strings.filter((x) => x.role === 'casing')[2]; s.rows[0].len_ft += 0.9 * FX.tol.ft; s.hole_in += 0.9 * FX.tol.in; return P; }; assert.ok(E.P.build(W, R, {}).ok); E.C.plan = plan;
    assert.strictEqual(E.P.build(W, E.P.read(T1.replace('8,000', ''), {}), {}).ok, false); assert.ok(/no shoe depth/.test(E.P.build(W, E.P.read(T1.replace('8,000', ''), {}), {}).error.text));
  } },
  { name: 'PG9 names, grades, weights and sizes as they are stored; ditto marks refused, a string that may not be in the well asked', wp: WP, opts: false, run(app, assert) {
    const E = eng(false, false), h = ['String', 'OD (in)', 'Weight (lb/ft)', 'Grade', 'Shoe (ft)'], one = (r, hh) => go(E, tab(hh || h, [r]));
    [['Production liner', 'production'], ['Intermediate casing 1', null], ['PRODUCTION CASING', null], ['Surface; casing "A"', null], ['9-5/8" 47# L-80 production casing', null], ['Tie-back', null]].forEach(([nm]) => { const q = go(E, tab(['String', 'OD (in)', 'Top (ft)', 'Shoe (ft)'], [[nm, '9-5/8', '500', '8000']])); assert.ok(q.R.ok && q.B.ok, nm + ' ' + q.text + JSON.stringify(q.B && q.B.error)); assert.strictEqual(q.S[0].name, { 'Production liner': 'Production liner', 'Intermediate casing 1': 'Intermediate casing 1', 'PRODUCTION CASING': 'Production casing', 'Surface; casing "A"': 'Surface; casing "A"', '9-5/8" 47# L-80 production casing': 'Production casing', 'Tie-back': 'Tie-back' }[nm], nm); });
    let q = go(E, 'Casing\tShoe (ft)\n9 5/8" 47# L-80 production casing\t8000'); assert.deepStrictEqual([q.S[0].kind, q.S[0].pipe.od_in, q.S[0].pipe.wt_ppf, q.S[0].pipe.grade], ['production', 9.625, 47, 'L80']); assert.deepStrictEqual(q.asked, []); q = go(E, 'Casing\tShoe (ft)\n9 5/8" 47# L-80 BTC production casing\t8000'); assert.deepStrictEqual(q.asked, ['left']); assert.ok(/"BTC" beside the size/.test(q.text)); q = go(E, 'Casing\tShoe (ft)\nProduction csg 9 5/8 in 47 ppf L-80 premium thread\t8000'); assert.deepStrictEqual([q.asked, q.S[0].name, q.S[0].pipe.wt_ppf], [['left'], 'Production casing', 47], q.text);
    // a name that is too long is cut after a question; quote marks a typed line cannot hold are named
    q = one(['Production casing to be run after logging and conditioning of the open hole section number four', '9-5/8', '47', 'L80', '8000']); assert.deepStrictEqual(q.asked, ['long']); assert.strictEqual(q.S[0].name.length, 80);
    q = one(['Surface "A" casing', '13-3/8', '68', 'K55', '2500']); assert.ok(q.B && (q.B.ok ? q.S[0].name === 'Surface "A" casing' : /^Line 2: .* holds quote marks that cannot be read here/.test(q.B.error.text)), JSON.stringify(q.B && q.B.error));
    // weight and grade in one cell; a second grade that says another one
    q = go(E, 'Casing size\tWeight/Grade\tShoe (ft)\n9-5/8\t47# L-80\t8000\n13-3/8\t68 lb/ft K55, BTC\t2500'); assert.deepStrictEqual(q.S.map((s) => [s.pipe.wt_ppf, s.pipe.grade]), [[68, 'K55'], [47, 'L80']], q.text); assert.deepStrictEqual(q.asked, ['kind', 'left']); assert.ok(/"BTC" beside the size/.test(q.text)); refused(assert, go(E, 'Casing\tGrade\tShoe (ft)\n9-5/8" 47# L-80 production\tP110\t8000'), /gives two grades: "L-80" and "P110"/, 'two grades');
    // two intermediate strings are told apart by their size
    q = go(E, tab(h, [['Intermediate', '13-3/8', '68', 'K55', '5000'], ['Intermediate', '9-5/8', '47', 'L80', '8000']])); assert.deepStrictEqual(q.S.map((s) => s.name), ['13-3/8" intermediate casing', '9-5/8" intermediate casing']);
    [['L-80', 'L80', 0], ['l80', 'L80', 0], ['P-110', 'P110', 0], ['13Cr80', '13Cr80', 0], ['L80 13Cr', 'L80-13Cr', 1], ['K55/J55', 'K55-J55', 1], ['', '', 0], ['-', '', 0]].forEach(([g, w, a]) => { const x = one(['Production', '9-5/8', '47', g, '8000']); assert.strictEqual(x.S[0].pipe.grade, w, g); assert.strictEqual(x.asked.includes('grade'), !!a, g + ' ' + x.text); });
    [['47.04', 47], ['46', 46], ['53.5#', 53.5], ['69.94 kg/m', 47], ['70 kg/m', 47], ['72 kg/m', 72 / 1.4881639435695537]].forEach(([w, v]) => assert.ok(near(one(['Production', '9-5/8', w, 'L80', '8000']).S[0].pipe.wt_ppf, v, 1e-6), w));
    [['244.5 mm', 9.625], ['245 mm', 245 / 25.4], ['9.625', 9.625], ['9⅝', 9.625], ['9 5/8"', 9.625], ['18-5/8', 18.625], ['30', 30]].forEach(([z, v]) => assert.ok(near(one(['Production', z, '', '', '8000']).S[0].pipe.od_in, v, 1e-9), z));
    ['"', 'ditto', '-do-'].forEach((d) => refused(assert, go(E, tab(h, [['Surface', '13-3/8', '68', 'K55', '2500'], ['Production', '9-5/8', '47', d, '8000']])), /Line 3 has a ditto mark under "Grade"/, d));
    q = go(E, tab(h.concat('Remarks'), [['Production', '9-5/8', '47', 'L80', '8000', 'contingency']])); assert.deepStrictEqual(q.asked, ['notrun', 'left']);
    q = go(E, tab(h, [['Production', '9-5/8', '47', 'L80', '8000'], ['Total', '', '', '', '8000']])); assert.ok(q.R.ok && q.asked.includes('left') && /line 3 \(Total\)/.test(q.text), q.text);
    // cells with a comma for the decimals and a comma for the thousands in one table: the depth is put in question
    q = go(E, 'String;OD;Shoe\nSurface;13,375\u201d;1\u00a0931 ft\nProduction;9,625\u201d;7\u00a0994 ft'); assert.deepStrictEqual([q.asked, q.S.map((s) => [s.pipe.od_in, Math.round(bot(s) * 1e6) / 1e6])], [[], [[13.375, 1931], [9.625, 7994]]], q.text);
    // a mark for the thousands against the setting of the app is asked, with it it is not
    q = go(E, tab(h, [['Surface', '13-3/8', '68', 'K55', '2.500']])); assert.deepStrictEqual(q.asked, ['dc']); assert.ok(/"2\.500" were read with a mark for the thousands, as 2500/.test(q.text), q.text); assert.ok(near(bot(q.S[0]), 2500));
    // a bare weight beside weights with their unit; a cell that is no weight refuses its line, not the column
    q = go(eng(true, false), tab(['String', 'OD (in)', 'Weight', 'Shoe (ft)'], [['Surface', '13-3/8', '68 lb/ft', '2500'], ['Production', '9-5/8', '47', '8000']])); assert.deepStrictEqual(q.asked, ['wt']); assert.strictEqual(q.S[1].pipe.wt_ppf, 47); refused(assert, go(E, T1.replace('\t68\t', '\t1200 m\t')), /Line 3: "1200 m" under "Weight \(lb\/ft\)" is not a weight per length/, 'one bad weight');
    const dc = eng(false, true); q = go(dc, tab(h, [['Surface', '13,375', '68', 'K55', '2,500']])); assert.ok(!q.R.ok || q.asked.includes('dc'), q.text); q = go(dc, tab(h, [['Surface', '13,375', '68', 'K55', '2.500'], ['Production', '9,625', '47', 'L80', '8.000']])); assert.deepStrictEqual(q.asked, []); assert.ok(near(bot(q.S[1]), 8000));
  } },
  { name: 'PG10 the choices of the reading table: a meaning, a unit, the decimal mark; a choice settles the question', wp: WP, opts: false, run(app, assert) {
    const E = eng(false, false); let q = go(E, 'String\tOD (in)\tDepth (ft)\nSurface casing\t13-3/8\t2500', { cols: { 3: { key: 'shoe' } } }); assert.deepStrictEqual(q.asked, []); assert.deepStrictEqual(q.R.reading.map((c) => c.means), ['name', 'od', 'shoe']);
    q = go(E, T1.replace(/ \(ft\)/g, ''), { cols: { 6: { unit: 'm' }, 7: { unit: 'm' } } }); assert.deepStrictEqual(q.asked, []); assert.ok(near(bot(q.S[2]), 8000 / 0.3048, 1e-6)); q = go(E, T1.replace(/ \(ft\)/g, ''), { metric: true, unitSet: true }); assert.deepStrictEqual(q.asked, []); assert.ok(near(bot(q.S[2]), 8000 / 0.3048, 1e-6));
    // "Size" is the hole here: two columns of sizes do not agree until one of them gets its meaning
    const t = 'Section\tSize\tCasing\tShoe (ft)\nSurface\t17-1/2"\t13-3/8"\t2500\nProduction\t12-1/4"\t9-5/8"\t8000'; refused(assert, go(E, t), /Two columns give the casing size and do not agree/, 'two sizes'); q = go(E, t, { cols: { 2: { key: 'hole' } } }); assert.ok(q.R.ok, q.text); assert.deepStrictEqual(q.S.map((s) => [s.pipe.od_in, s.hole_in]), [[13.375, 17.5], [9.625, 12.25]]);
    q = go(E, tab(H.concat('Remarks'), ROWS.map((r) => r.concat('x'))), { cols: { 8: { key: '' } } }); assert.deepStrictEqual(q.asked, [], 'Not used, chosen'); q = go(E, 'String\tOD (in)\tShoe (ft)\nSurface\t13-3/8\t2,500', { dc: true }); assert.ok(near(bot(q.S[0]), 2.5)); assert.strictEqual(q.R.cols[2].unit, 'ft');
    assert.ok(E.P.KEYS.every((k) => k.length === 2) && E.P.unitsOf('shoe').length === 2 && E.P.unitsOf('grade') === null);
  } },
];
