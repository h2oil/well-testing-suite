// Release 6.0 — rule R-CLOSED of the Well Schematic Builder, the forms that the independent runs of round 8 found (docs/WELL-SCHEMATIC-PLAN.md section 17.12).
//   HO1  the end of a string beside something ("tubing to 90 ft below the packer"): the depth that the line says, or a question
//   HO2  the height of the datum above the ground, a size alone, rows or a distance, a move that lands beside another tool
//   HO3  texts: the words "it" and "is", a state or a serial number behind a name, a command behind a rock, a text longer than its field, an empty field
//   HO4  tables with upright lines and an empty first cell, in all four readers
//   HO5  tables: a number of joints under No, two strings listed by length, spare joints, averages, units that disagree
//   HO6  the survey: two blocks, a factor, marked stations, the depth in two units
//   HO7  Send the strings: what is said about the roughness when two rows become one pipe
//   HO8  Well Performance: a station is typed cell by cell, nothing of it is lost
//   HO9  the report drawing: a low shortened interval has a break mark on the axis; the head of a question names no name
'use strict';
const L = require('./_schem-gen-lines.js'), { plain } = require('./_schem-env.js'), WP = 'WSB-CLOSED', FT = 0.3048;
let E = null; const eng = () => E || (E = L.engines());
const run = (well, text, metric) => { const X = eng().of(!!metric), M = plain(X.wells[well]), s = M.strings.filter((x) => x.role === 'tubing')[0]; const R = plain(X.C.plan(M, text, { model: M, metric: !!metric, sid: s ? s.id : null, sel: [], ctx: X.S.ctxOf(M), fmt: X.F, mode: 'fit', pageCmds: ['select'] })); R.D = R.M2 ? plain(X.S.depths(R.M2)) : null; R.M = M; return R; };
const said = (R) => R.lines.map((l) => l.text).join('\n');
const strOf = (R, role, od) => R.M2.strings.filter((s) => s.role === role && (!od || s.pipe.od_in === od))[0];
const bot = (R, role, od) => R.D.byString[strOf(R, role, od).id].bot;
const row = (R, kind) => { const o = []; R.M2.strings.forEach((s) => s.rows.forEach((r) => { if (r.kind === kind) o.push(r); })); return o; };
const C = (m) => eng().of(!!m).C, table = (t, o) => plain(C(o && o.metric).readTable(t, Object.assign({ metric: false }, o || {})));
const T = (...a) => a.join('\n'), keys = (R) => R.doubts.map((d) => d.key);

module.exports = [
  { name: 'HO1 the end of a string beside something stands where the line says, in feet and metres, for the tubing and for a casing', wp: WP, opts: false, run(app, assert) {
    // typ: packer 7,500 to 7,506 ft, tubing end 8,000 ft, 9-5/8" shoe 9,000 ft, Cap shale from 8,000 ft; lin: liner top 8,200 ft
    [['tubing to 300 ft below the packer', 7806], ['run the tubing to 300 ft below the packer', 7806], ['set the tubing at 300 ft below the packer', 7806], ['tubing at 300 ft below the packer', 7806], ['extend the tubing to 100 ft above the 9-5/8" shoe', 8900], ['end of the tubing at 40 ft below the top of Cap shale', 8040],
     ['3-1/2" tubing to 100 ft above the 9-5/8" shoe', 8900], ['tubing to 100 m above the 9-5/8" shoe', 9000 - 100 / FT], ['move the end of the tubing to 300 ft below the packer', 7806]].forEach(([t, z]) => { const R = run('typ', t); assert.ok(R.ok && !R.ask, t + ': ' + said(R)); assert.ok(Math.abs(bot(R, 'tubing') - z) < 0.001, t + ': ' + bot(R, 'tubing') + ' for ' + z); assert.strictEqual(R.M2.strings.length, R.M.strings.length); });
    [['tubing to 20 ft above the liner top', 'tubing', 0, 8180], ['7" liner to 50 ft below the bottom perforation', 'casing', 7, 10610], ['9-5/8" casing shoe at 100 ft below the liner top', 'casing', 9.625, 8300], ['9-5/8" casing to 100 ft below the liner top', 'casing', 9.625, 8300]].forEach(([t, role, od, z]) => { const R = run('lin', t); assert.ok(R.ok, t + ': ' + said(R)); assert.ok(Math.abs(bot(R, role, od) - z) < 0.001, t + ': ' + bot(R, role, od)); });
    { const R = run('typ', 'tubing to 30 ft below the perforation'); assert.ok(R.ok && R.ask && /from the bottom of the interval \(8,340\.00 ft\)\. From its top \(8,300\.00 ft\) it would be 8,330\.00 ft/.test(said(R)) && Math.abs(bot(R, 'tubing') - 8370) < 0.001, said(R)); assert.ok(!run('typ', 'tubing to 30 ft above the perforation').ask); }
    { const R = run('typ', 'tubing to 90 m below the packer', true); assert.ok(R.ok && Math.abs(bot(R, 'tubing') - 7506 - 90 / FT) < 0.001, said(R)); }
    // what cannot be done or is not certain is refused, with the line to write; nothing is said to be done that is not
    [['tubing to 30 ft above the packer', /cut through Production packer/], ['tubing 300 ft below the packer', /tubing to 300 ft below the packer/], ['tubing at 7650 ft', /tubing to 7650 ft/], ['tubing to 7000 ft above the 9-5\/8" shoe'.replace('\\', ''), /the depth, or the distance/], ['add tubing at 5000 ft', /change nothing|end there/], ['run the tubnig to 300 ft below the packer', /Did you mean tubing for "tubnig"/]].forEach(([t, re]) => { const R = run('typ', t); assert.ok(!R.ok && re.test(said(R)), t + ': ' + said(R)); });
    assert.ok(run('typ', 'tubing at 8000 ft, length 31 ft').ok);
  } },
  { name: 'HO2 the datum above the ground; a size alone; rows or a distance; a move that lands beside another tool', wp: WP, opts: false, run(app, assert) {
    let R = run('typ', 'ground level 500 ft; datum rkb 80 ft above ground level'); assert.ok(R.ok && R.M2.ref.elev_ft === 580 && R.M2.ref.gl_ft === 500 && /580\.00 ft above sea level/.test(said(R)), said(R));
    R = run('typ', 'ground level 40 ft; datum kb 24 m above GL'); assert.ok(R.ok && Math.abs(R.M2.ref.elev_ft - 40 - 24 / FT) < 1e-6);
    ['datum rkb 80 ft above ground level', 'datum rkb 80 ft above ground', 'datum rkb 80 ft agl', 'rkb elevation 80 ft above gl'].forEach((t) => { const Q = run('typ', t); assert.ok(!Q.ok && /ground level of this well is not known/.test(said(Q)), t + ': ' + said(Q)); });
    R = run('typ', 'ground level 40 ft; datum gl 80 ft above ground level'); assert.ok(!R.ok && /no height above the ground/.test(said(R)));
    ['datum rkb 80 ft above sea level', 'datum rkb 80 ft above msl', 'datum rkb 80 ft amsl', 'datum rkb 80 ft'].forEach((t) => { const Q = run('typ', t); assert.ok(Q.ok && Q.M2.ref.elev_ft === 80, t + ': ' + said(Q)); });
    [['lin', '7" to 11250 ft', /7" liner shoe at 11250 ft/], ['typ', '9-5/8" 53.5# to 9100 ft', /9-5\/8" casing shoe at 9100 ft/], ['typ', '10-3/4" to 8200 ft', /Which string/]].forEach(([w, t, re]) => { const Q = run(w, t); assert.ok(!Q.ok && re.test(said(Q)), t + ': ' + said(Q)); (said(Q).match(/write: (.*?)\. (?=For|$)|write: (.*)\.$/g) || []).forEach((x) => { const l = x.replace(/^write: /, '').replace(/\.\s*$/, ''); assert.ok(run(w, l).ok, 'the line that is offered goes: ' + l); }); });
    assert.ok(run('typ', '2-7/8" to 8200 ft').ok, 'a tubing size goes on the tubing'); assert.ok(run('empty', '13-3/8" casing to 2000 ft\n9-5/8" to 8000 ft\n3-1/2" tubing to 5000 ft\n2-7/8" to 7000 ft').ok);
    R = run('typ', 'move row 6 up 3'); assert.ok(R.ok && R.ask && /3 rows\? For a distance write: move row 6 up 3 ft/.test(said(R)), said(R)); assert.ok(!run('typ', 'move row 6 up 1').ask && !run('typ', 'move row 6 up 3 rows').ask && run('typ', 'move row 6 up 3 ft').ok);
    R = run('typ', 'move the nipple up 97 ft'); assert.ok(R.ok && R.ask, said(R)); { const z = R.D.byString[strOf(R, 'tubing').id].rows, i = strOf(R, 'tubing').rows.findIndex((r) => r.kind === 'nipple'), d = z[i].top.toLocaleString('en-US', { minimumFractionDigits: 2 }); assert.ok(R.lines.some((l) => l.kind === 'do' && l.text.indexOf('to ' + d + ' ft') !== -1), said(R) + ' / ' + d); }
    R = run('typ', 'packer at 4.201 ft'); assert.ok(R.ok && R.ask && /4201 ft/.test(said(R)), said(R)); assert.ok(!run('typ', 'packer at 4201 ft').ask);
  } },
  { name: 'HO3 texts: it, is, a state, a serial number, a line behind a rock, a text longer than its field, an empty field, inch marks in quote marks', wp: WP, opts: false, run(app, assert) {
    [['swell packer at 7000 ft, name it Alpha', 'Alpha'], ['swell packer at 7000 ft, name is Alpha', 'Alpha'], ['swell packer at 7000 ft, name "it Alpha"', 'it Alpha'], ['swell packer at 7000 ft, name "5-1/2" tool"', '5-1/2" tool'], ['swell packer at 7000 ft, name "S2, closed"', 'S2, closed']].forEach(([t, n]) => { const R = run('typ', t); assert.ok(R.ok, t + ': ' + said(R)); assert.strictEqual(row(R, 'swellpkr')[0].name, n, t); });
    let R = run('typ', 'select the packer; label it HX'); assert.strictEqual(row(R, 'packer')[0].label, 'HX'); R = run('typ', 'select the sleeve; note that it leaks'); assert.strictEqual(row(R, 'sleeve')[0].note, 'it leaks');
    [['sliding sleeve at 7000 ft, name S2, closed', /new command start at "closed"/], ['swell packer at 7000 ft, name S2, unset', /"unset"/], ['flow coupling at 5582 ft, name HB tool, sn A-77', /"sn A-77"/], ['flow coupling at 5582 ft, name HB tool sn A-77', /"sn A-77"/], ['sliding sleeve at 7000 ft, name S2 (closed)', /"closed"/], ['set rock of Cap shale to limestone & control line to row 6', /control line to row 6/], ['set connection of the surface casing to BTC and chemical injection line from row 6 to surface', /chemical injection line/],
     ['move the nipple up 10 ft; note the existing packer leaks', /which item is meant/], ['top Garnet at 4721 ft, rock coal, thickness 40', /thickness 40/], ['top Garnet at 4721 ft, rock coal thickness 40', /holds a number/], ['set connection of the surface casing to BUTTRESS SPECIAL CLEARANCE THREAD', /holds up to/],
     ['set note of the packer to none', /or is the field to be empty/], ['move the nipple up 10 ft; note at 5000 ft: scale', /mark Scale/]].forEach(([t, re]) => { const Q = run('typ', t); assert.ok(!Q.ok && re.test(said(Q)), t + ': ' + said(Q)); });
    R = run('typ', 'top Garnet at 4721 ft, rock shael'); assert.ok(R.ok && R.ask && /rock shale/.test(said(R)), said(R)); assert.ok(!run('typ', 'top Garnet at 4721 ft, rock coal').ask);
    assert.ok(run('typ', 'title ' + 'x'.repeat(130)).lines[0].text.indexOf('130 characters') !== -1);
  } },
  { name: 'HO4 upright lines: an empty first cell is a cell in the tally, the tops, the survey and the joints; a row with other cells is refused', wp: WP, run(app, assert) {
    [T('Item | Length | OD', ' | m | in', 'Tubing | 2100 | 3.5', 'Packer | 2 | 5.9'), T('Item | OD | Length', ' | in | m', 'Tubing | 3.5 | 2100', 'Packer | 5.9 | 2'), T('| Item | Length | OD |', '|---|---|---|', '| | m | in |', '| Tubing | 2100 | 3.5 |', '| Packer | 2 | 5.9 |')].forEach((t) => {
      const R = table(t); assert.ok(R.ok && !R.doubts.length, t + JSON.stringify(R.issues) + JSON.stringify(R.doubts)); assert.ok(Math.abs(R.rows[0].len_ft - 2100 / FT) < 1e-6 && R.rows[0].od_in === 3.5 && R.rows[1].od_in === 5.9, t); });
    let R = table(T('Weight (lb/ft) | OD (in) | Length (ft) | Item', '9.3 | 3.5 | 7000 | Tubing', ' | 5.9 | 6 | Packer')); assert.ok(R.ok && R.rows[1].len_ft === 6 && R.rows[1].wt_ppf === null);
    R = table(T('Item | Length (ft) | OD (in)', 'Tubing | 7000 | 3.5', ' | 6')); assert.ok(!R.ok && /Line 3 .* 2 cells, and the headings have 3/.test(R.issues[0].text), JSON.stringify(R.issues));
    R = plain(C().readTops(T('Rock | Formation | Top (ft)', 'chalk | Chalk | 1200', ' | Marl | 1300'), { metric: false })); assert.deepStrictEqual(R.tops.map((q) => [q.name, q.top_ft]), [['Chalk', 1200], ['Marl', 1300]]);
    R = plain(C().readTops(T('Formation | Top | Base', ' | m | m', 'Chalk | 1200 | 1300'), { metric: false })); assert.ok(Math.abs(R.tops[0].top_ft - 1200 / FT) < 1e-6 && Math.abs(R.tops[0].bot_ft - 1300 / FT) < 1e-6);
    R = plain(C().readJoints(T('Jt | Length (ft)', '1 | 31.02', ' | 31.10', '3 | 31.2'), { metric: false })); assert.deepStrictEqual(R.lens_ft, [31.02, 31.1, 31.2]);
    const rs = app.win.WTS_schem_ext.well.test.readSurvey; R = plain(rs(T('Remark | MD (ft) | Inc | Azi', 'tie-in | 0 | 0 | 0', ' | 1000 | 2 | 45', ' | 1100 | 4 | 46'), { metric: false })); assert.deepStrictEqual(R.rows.map((q) => [q.md, q.inc, q.azi]), [[0, 0, 0], [1000, 2, 45], [1100, 4, 46]]);
    assert.ok(/3 cells/.test(rs(T('MD (ft) | Inc | Azi | Note', '0 | 0 | 0 | a', ' | 1000 | 2'), { metric: false }).issues[0]));
  } },
  { name: 'HO5 tables: joints under No, strings listed by length, lines that are not in the well, averages, units that disagree', wp: WP, opts: false, run(app, assert) {
    const P = 'Tubing 3-1/2" 9.3#';
    ['No', 'No.', 'Number'].forEach((h) => { const R = table(T('Item\t' + h + '\tLength (ft)', P + '\t225\t31.10', 'Packer\t1\t6.2')); assert.ok(keys(R).indexOf('no2') !== -1, h + JSON.stringify(R.doubts)); });
    { const R = table(T('Item\tNo\tLength (ft)', P + '\t225\t31.10', 'Packer\t1\t6.2'), { cols: { 2: { key: 'count' } } }); assert.ok(R.rows[0].count === 225 && keys(R).indexOf('no2') === -1 && !(R.ok && !R.doubts.length), 'as joints the length of one joint is asked about: ' + JSON.stringify([R.issues, R.doubts])); }
    [['1', '2', '3'], ['30', '20', '10'], ['3', '2', '1'], ['1', '3', '4'], ['', '2', '3']].forEach((n) => { const R = table(T('No\tItem\tLength (ft)', n[0] + '\t' + P + '\t7000', n[1] + '\tPacker\t6.2', n[2] + '\tNipple\t2')); assert.deepStrictEqual(R.doubts, [], n.join()); });
    [T('Item\tLength (ft)\tOD (in)', 'Casing\t8000\t9.625', 'Tubing\t7500\t3.5'), T('Item\tLength (ft)', 'Casing 13-3/8" 68#\t2000', 'Casing 9-5/8" 47#\t8000'), T('Item\tLength (ft)', P + '\t7500', 'Casing 9-5/8" 47#\t8000')].forEach((t) => { const R = table(t); assert.ok(!R.ok && R.many === 2 && /holds 2 strings/.test(R.issues[0].text), t); });
    assert.ok(keys(table(T('Item\tLength (ft)', 'Drill pipe 5" 19.5#\t7500', 'Liner hanger 7"\t10', 'Liner 7" 29#\t2000'))).indexOf('join') !== -1);
    [T('Item\tLength (ft)', P + '\t5000', 'Tubing 2-7/8" 6.5#\t2000'), T('Item\tLength (ft)', 'Casing 9-5/8" 47#\t7500', 'Casing 9-5/8" 53.5#\t1000')].forEach((t) => { const R = table(t); assert.ok(R.ok && !R.doubts.length, t + JSON.stringify(R.doubts)); });
    ['spare', 'standby', 'stand-by', 'backup', 'back-up', 'void', 'not needed', 'returned'].forEach((w) => assert.ok(keys(table(T('Item\tOD (in)\tLength (ft)\tRemarks', 'Tubing\t3.5\t7000\t', 'Tubing\t3.5\t31.2\t' + w, 'Packer\t5.9\t6\t'))).indexOf('notrun') !== -1, w));
    assert.ok(keys(table(T('Item\tOD (in)\tLength (m)', 'Tubing\t3.5\t2100', 'Packer\t5.9\t2'), { title: 'All depths and lengths in feet' })).indexOf('ttlU') !== -1); assert.deepStrictEqual(keys(table(T('Item\tOD (in)\tLength (m)', 'Tubing\t3.5\t2100'), { title: 'All depths and lengths in metres' })), []);
    assert.ok(keys(table(T('Item\tLength (m)', 'Tubing\t2100', 'Packer / OD 5.9 in\t2'), { aliases: { 'packer / od 5.9 in': 'packer' } })).indexOf('names') !== -1);
    assert.ok(keys(table(T('Item\tOD (m)\tLength (m)', 'Tubing\t3.5\t2100'))).indexOf('sizeU') !== -1); assert.ok(keys(table(T('Item\tOD (in)\tLength', '\tin\tin', 'Tubing\t3.5\t2100'))).indexOf('lenU') !== -1);
    { const R = plain(C().readJoints(T('Tally length, FT', '30,57', '31,46', '30,10'), { metric: false })); assert.deepStrictEqual([R.lens_ft, R.decimalComma], [[30.57, 31.46, 30.1], true], JSON.stringify(R)); }
    { const R = plain(C().readJoints(T('Length, m', '9.51', '9.42'), { metric: false })); assert.ok(R.ok && Math.abs(R.lens_ft[0] - 9.51 / 0.3048) < 1e-6, JSON.stringify(R)); }
    const J = (t, o) => plain(C().readJoints(t, Object.assign({ metric: false }, o || {})));
    // the unit behind a length is that of its own line
    { const R = J(T('Jt No       Len   Remarks   Serial no.', '    1   9.61 m   ok              40211', '    2   9.07 m   ok              40214')); assert.ok(Math.abs(R.lens_ft[0] - 9.61 / 0.3048) < 1e-6 && keys(R).indexOf('unit') === -1, JSON.stringify(R)); }
    { const R = J('9.61 m\n30.1 ft'); assert.ok(Math.abs(R.lens_ft[0] - 9.61 / 0.3048) < 1e-6 && R.lens_ft[1] === 30.1, JSON.stringify(R)); assert.ok(!J('9.61 m\n30.1 ft\n31.2').ok); assert.strictEqual(J('9.61 m, 9.72 m, 9.5 m').lens_ft.length, 3); }
    // rows above the headings, from a list that came apart at a page break, are no title
    ['Bit             9,222.89 ft     9,224.08 ft     10 in', 'Bit\t9222.89 ft\t10 in', 'DC    8841.49    9196.54    8'].forEach((l) => assert.ok(!C().kit.above(l), l)); ['Well A-1    RKB 82 ft    TD 9,500 ft', 'Rev 2, 14/03/2026', 'Page 1 of 2', 'All depths in ft'].forEach((l) => assert.ok(C().kit.above(l), l));
    // a distance from the lower end is no depth: it says which end is the first line
    ['From bottom (ft)', 'To bottom (ft)', 'Distance from bit (ft)', 'Dist. from bottom (ft)', 'Height above bottom (ft)', 'Distance to bit (ft)'].forEach((h) => { const a = ['DP 5" 19.5#\t7000\t7201', 'Drilling jar\t31\t201', 'Drill collar\t170\t170'];
        [a, a.slice().reverse()].forEach((l, k) => { const R = table(T.apply(null, ['Tool\tLength (ft)\t' + h].concat(l))); assert.ok(/^DP/.test(R.rows[0].name) && R.rows[2].name === 'Drill collar' && keys(R).indexOf('turn') === -1 && R.notes.some((x) => /counts from the lower end/.test(x)) && (k ? R.turned === true : !R.turned), h + k + JSON.stringify([R.rows.map((r) => r.name), R.doubts, R.notes])); }); });
    { const R = table(T('Item\tLength (ft)\tFrom bottom (ft)', 'Bit\t1\t7202', 'Drill collar\t170\t171', 'DP 5" 19.5#\t1\t1')); assert.ok(keys(R).indexOf('turn') !== -1, JSON.stringify(R.doubts)); }
    { const R = table(T('Item\tFrom (ft)\tTo bottom (ft)', P + '\t0\t7000', 'Packer\t7000\t7006')); assert.ok(R.ok && Math.abs(R.rows[1].len_ft - 6) < 1e-9 && !R.turned, JSON.stringify([R.issues, R.rows])); }
    ['All lengths feet', 'Lengths ft', 'feet', 'Joint lengths feet, sizes inches', 'All lengths in feet'].forEach((t) => { const R = J(T(t, 'Length\tAccum.\tNo.', '30.5\t30.5\t1', '31.3\t61.8\t2'), { metric: true }); assert.deepStrictEqual(R.lens_ft, [30.5, 31.3], t); });
    { const R = J(T('All lengths metres', 'Length\tNo.', '9.5\t1', '9.4\t2')); assert.ok(Math.abs(R.lens_ft[0] - 9.5 / 0.3048) < 1e-6, JSON.stringify(R)); }
    ['Avg.', 'Average', 'Max', 'Min', 'Mean'].forEach((w) => { const R = J(T('Jt\tLength (ft)', '1\t31.02', '2\t31.10', w + '\t31.06')); assert.deepStrictEqual(R.lens_ft, [31.02, 31.1], w); assert.ok(R.notes.some((n) => n.indexOf('"' + w + '"') !== -1) && !R.doubts.length, w); });
    ['spare', 'Packer', 'Stick-up'].forEach((w) => assert.ok(J(T('Jt\tLength (ft)', '1\t31.02', '2\t31.10', w + '\t30.10')).doubts.length, w)); ['3', 'Pup', 'A3', 'Jt 3', 'Pup joint'].forEach((w) => assert.deepStrictEqual(J(T('Jt\tLength (ft)', '1\t31.02', '2\t31.10', w + '\t10.10')).doubts, [], w));
    // the same tops in metres and in feet: the unit of the page counts
    const tops = T('Formation\tTop (m)\tTop (ft)', 'Base Chalk\t2880.4\t9450', 'Hugin\t2926\t9600'); assert.deepStrictEqual(plain(C().readTops(tops, { metric: false })).tops.map((q) => q.top_ft), [9450, 9600]); assert.ok(Math.abs(plain(C(1).readTops(tops, { metric: true })).tops[0].top_ft - 2880.4 / FT) < 1e-6);
    assert.ok(plain(C().readTops(tops.replace('9600', '9900'), { metric: false })).doubts.some((d) => /do not say the same depth/.test(d.text)));
  } },
  { name: 'HO6 the survey: two blocks side by side, a factor in a heading, marked stations, the depth in two units', wp: WP, run(app, assert) {
    const rs = (t, o) => plain(app.win.WTS_schem_ext.well.test.readSurvey(t, Object.assign({ metric: false }, o || {})));
    let R = rs(T('MD (ft)\tInc\tAzi\tMD (ft)\tInc\tAzi', '0\t0\t0\t1100\t4\t46', '1000\t2\t45\t1200\t6\t47')); assert.ok(!R.ok && !R.rows.length && /side by side/.test(R.issues[0]));
    R = rs(T('MD (ft)\tInc\tMD (ft)\tInc', '0\t0\t1100\t4', '1000\t2\t1200\t6')); assert.ok(!R.ok && /side by side/.test(R.issues[0]));
    ['MD (x100 ft)', 'MD (x 10 ft)', 'MD (1000s ft)', 'MD (10^3 ft)'].forEach((h) => { const Q = rs(T(h + '\tInc (deg)\tAzi (deg)', '0\t0\t0', '10\t2\t350')); assert.ok(!Q.ok && !Q.rows.length, h + JSON.stringify(Q.rows)); });
    ['rejected', 'BAD', 'void', 'failed check', 'not accepted', 'invalid'].forEach((w) => { const Q = rs(T('MD (ft)\tInc\tAzi\tRemarks', '0\t0\t0\t', '1000\t2\t45\t', '1100\t4\t45\t' + w, '1200\t9\t45\t')); const d = Q.doubts.filter((x) => x.key === 'marked')[0]; assert.ok(d && d.text.indexOf(w) !== -1 && /1100 ft/.test(d.text), w + JSON.stringify(Q.doubts)); });
    assert.deepStrictEqual(rs(T('MD (ft)\tInc\tAzi\tRemarks', '0\t0\t0\ttie-in', '1000\t2\t45\tKOP')).doubts, []);
    const two = T('MD (m)\tMD (ft)\tInc (deg)\tAzi (deg)', '0\t0\t0\t0', '1000\t3280.84\t2\t350'); R = rs(two); assert.ok(R.ok && R.rows[1].md === 3280.84 && !R.doubts.length, JSON.stringify(R)); assert.ok(Math.abs(rs(two, { metric: true }).rows[1].md - 1000 / FT) < 1e-6); assert.ok(!rs(two.replace('3280.84', '3380')).ok);
    assert.ok(rs(T('Depths in feet', 'MD (m)\tInc\tAzi', '0\t0\t0', '1000\t2\t45')).doubts.some((d) => d.key === 'ttlU'));
  } },
  { name: 'HO7 Send the strings: two rows of the well model that become one pipe, with the same roughness and with another one', wp: WP, opts: false, run(app, assert) {
    const X = eng().of(false), M = plain(X.wells.typ), wp = (a, b) => ({ well: { strings: [{ kind: 'tubing', od: 3.5, id: 2.992, rough: a, topMd: 0, botMd: 5000 }, { kind: 'tubing', od: 3.5, id: 2.992, rough: b, topMd: 5000, botMd: 8000 }] } });
    let R = plain(X.S.wp.exportTo(M, { fmt: X.F, wp: wp(0.002, 0.002) })); assert.ok(R.ok && !R.said.some((t) => /roughness/.test(t)), R.said.join('\n')); assert.ok(R.patch.strings.filter((r) => r.kind === 'tubing').every((r) => r.rough === 0.002));
    R = plain(X.S.wp.exportTo(M, { fmt: X.F, wp: wp(0.0006, 0.01) })); const t = R.said.filter((x) => /roughness/.test(x)).join('\n'); assert.ok(/one pipe, with one roughness: 0\.0006 in is kept, and the 0\.0100 in entered there for 5,000\.00 ft to 8,000\.00 ft is not/.test(t) && !/no pipe of that size/.test(t), t);
    R = plain(X.S.wp.exportTo(M, { fmt: X.F, wp: { well: { strings: [{ kind: 'tubing', od: 4.5, id: 3.958, rough: 0.01, topMd: 0, botMd: 5000 }] } } })); assert.ok(R.said.some((x) => /no pipe of that size is sent/.test(x)));
  } },
  { name: 'HO8 Well Performance step 3: a station typed cell by cell stays in the table and goes to the model when it is whole', wp: WP, run(app, assert) {
    const W = app.win; app.click(app.find('#sidebar .nav-btn[data-p="wellperf"]')); app.flush(600);
    const cells = () => Array.from(app.el('wp_tbl_survey').querySelectorAll('input')), vals = () => cells().map((e) => e.value), type = (i, v) => { const e = cells()[i]; e.value = v; app.fire(e, 'change'); app.flush(400); }, model = () => plain(W.WTS_wp_model.read().well.survey), warn = () => app.el('wp_tblw_survey').textContent;
    type(0, '9600'); assert.deepStrictEqual(vals(), ['9600', '', '']); assert.ok(/Row 1: the inclination and the azimuth are missing/.test(warn()), warn()); assert.deepStrictEqual(model(), []);
    type(1, '0'); type(2, '45'); assert.deepStrictEqual(model(), [[9600, 0, 45]]); assert.strictEqual(warn(), '');
    app.click(app.findAll('#wp_root [data-act="add"][data-t="survey"]')[0]); app.flush(20); type(3, '9700'); assert.deepStrictEqual(vals().slice(3), ['9700', '', '']); W.calcWellPerf(); app.flush(50); assert.deepStrictEqual(vals().slice(3), ['9700', '', ''], 'a new solve keeps it');
    type(4, '3'); type(5, '45'); assert.deepStrictEqual(model(), [[9600, 0, 45], [9700, 3, 45]]);
    type(3, '9500'); assert.deepStrictEqual(vals(), ['9600', '0', '45', '9500', '3', '45']); assert.ok(/Row 2: the measured depth must be deeper/.test(warn()), warn()); assert.deepStrictEqual(model(), [[9600, 0, 45]]); type(3, '9800'); assert.deepStrictEqual(model(), [[9600, 0, 45], [9800, 3, 45]]); assert.strictEqual(warn(), '');
    // a survey that comes from elsewhere takes the place of a draft
    type(4, ''); W.WTS_wp_model.write({ survey: [[0, 0, 0], [5000, 0, 0]] }); app.flush(400); assert.deepStrictEqual(vals(), ['0', '0', '0', '5000', '0', '0']);
  } },
  { name: 'HO9 the report drawing marks every jump of the depth axis, also the low ones; the head of a question fits every question', wp: WP, run(app, assert) {
    app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); const P = app.win.WTS_schem_page;
    P.load(null); ['20" casing to 400 ft', '13-3/8" casing to 3000 ft', '9-5/8" casing to 8200 ft', '7" liner from 7900 to 11000 ft', '3-1/2" tubing to 8596 ft', 'sssv at 300 ft', 'gas lift mandrel at 2500 ft', 'gas lift mandrel at 4300 ft', 'gas lift mandrel at 5700 ft', 'gas lift mandrel at 6900 ft', 'sliding sleeve at 8050 ft', 'packer at 8150 ft', 'nipple at 8300 ft'].forEach((c) => { const p = P.run(c); assert.ok(p.ok, c + JSON.stringify(p.errors)); P.commit({ ok: true, M: p.M2, sel: p.sel, notes: [] }, c); app.flush(5); });
    const svg = app.el('wsb_res').querySelector('svg').outerHTML, bg = svg.slice(svg.indexOf('data-break="ruler"')); assert.ok(svg.indexOf('data-break="ruler"') !== -1 && (bg.match(/stroke-width="3\.4"/g) || []).length >= 3, 'small marks on the axis: ' + (bg.match(/stroke-width="3\.4"/g) || []).length);
    const c = app.el('wsb_cmd'); c.value = 'put packer at 8100 ft'; app.fire(c, 'input'); app.key(c, 'Enter'); app.flush(20); const t = app.el('wsb_cmd_pv').textContent; assert.ok(/Please check/.test(t) && !/Check the name/.test(t), t);
  } }
];
