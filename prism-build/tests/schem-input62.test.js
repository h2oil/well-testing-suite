// Release 6.2, lane L2 (docs/V62-PLAN.md section 7): the readers of pasted lists of the Well Schematic Builder (prism-build/49-calc-schem-cmd.js).
// Known answers by hand; 1 m = 1 / 0.3048 ft. Whatever a person cannot read for certain is asked or refused, never stored in silence.
//
//   RF1  7.1  joints of 9.48 ft under a heading in feet are asked: metres? Never converted; picked as metres they are 31.1 ft
//   RF2  7.1  the paste dialog and the joint list of a row: the question stands on the button, metres in the unit list, m behind the numbers
//   RF3  7.1  the generator form wrongHead: a question that names both units in every case that is stored; right tables with pup joints are not asked
'use strict';
const env = require('./_schem-env.js'), G = require('./_schem-gen-tables.js');
const { plain } = env, WP = 'V62-L2', FT = 0.3048;
const ENG = {}, eng = (dc) => ENG[!!dc] || (ENG[!!dc] = env.engines({ metric: false, dc: !!dc }));
const table = (t, o) => plain(eng(o && o.comma).C.readTable(t, Object.assign({ metric: false }, o || {})));
const tops = (t, o) => plain(eng(o && o.comma).C.readTops(t, Object.assign({ metric: false }, o || {})));
const joints = (t, o) => plain(eng(o && o.comma).C.readJoints(t, Object.assign({ metric: false }, o || {})));
const keys = (r) => r.doubts.map((d) => d.key), doubt = (r, k) => r.doubts.filter((d) => d.key === k)[0], say = (r) => JSON.stringify([r.issues, r.doubts]);
const lens = (r) => r.rows.map((x) => x.len_ft), near = (a, b, t) => typeof a === 'number' && Math.abs(a - b) <= (t || 1e-6);
const all = (a, b, t) => a.length === b.length && a.every((x, i) => near(x, b[i], t));
// the page
const P = (app) => app.win.WTS_schem_page, dlg = (app) => app.el('wsb_dlg');
const open = (app) => { app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); };
const btn = (app, n) => dlg(app).querySelector('[data-act="' + n + '"]'), press = (app, n) => { app.click(btn(app, n)); app.flush(10); };
const field = (app, k) => Array.from(dlg(app).querySelectorAll('[data-k]')).filter((x) => x.getAttribute('data-k') === k)[0];
const put = (app, k, v) => { const e = field(app, k); if (!e) throw new Error('no field ' + k); if (String(e.tagName).toUpperCase() === 'SELECT') app.select(e, v); else app.input(e, v); app.flush(10); };
// a slice of the table generator: what is stored wrong without a question that names it
const slice = (app, from, n, over) => { const c = {}, bad = []; for (let i = 0; i < n; i++) { const q = G.make(from + i, over), r = G.judge(app, q); c[r.outcome] = (c[r.outcome] || 0) + 1; if (r.asked.length) c.withQuestion = (c.withQuestion || 0) + 1; if (/silent|dropped|noted|crash/.test(r.outcome)) bad.push(q.seed + ' ' + q.kind + ' ' + r.outcome + ' ' + JSON.stringify(r.diffs[0])); } return { c, bad }; };

const T3 = 'Item\tOD (in)\tWeight (lb/ft)\tLength (ft)\nTubing\t3.5\t9.3\t9.45\nTubing\t3.5\t9.3\t9.51\nTubing\t3.5\t9.3\t9.48\nPacker\t5.9\t\t2.1';

module.exports = [
  { name: 'RF1 joints shorter than any full joint under a heading in feet: are they metres? Asked, never converted', wp: WP, opts: false, run(app, assert) {
    let r = table(T3); assert.ok(r.ok, say(r)); assert.deepStrictEqual(keys(r), ['metreFt']); assert.deepStrictEqual(lens(r), [9.45, 9.51, 9.48, 2.1], 'nothing is converted');
    assert.strictEqual(r.doubts[0].text, 'The joints are about 9.48 ft long under "Length (ft)", and no full joint is that short. Are the lengths in metres? As metres a joint is 31.1 ft. If they are, choose Metres for that column above.');
    assert.strictEqual(r.doubts[0].say, 'the lengths are in feet, as the heading says');
    // metres picked in the unit list of the column: 9.45 / 9.51 / 9.48 m; feet picked there is an answer, and no question is left
    r = table(T3, { cols: { 4: { unit: 'm' } } }); assert.ok(r.ok && !r.doubts.length && all(lens(r), [9.45 / FT, 9.51 / FT, 9.48 / FT, 2.1 / FT]), say(r)); assert.deepStrictEqual(lens(r).slice(0, 3).map((x) => x.toFixed(2)), ['31.00', '31.20', '31.10']);
    r = table(T3, { cols: { 4: { unit: 'ft' } } }); assert.ok(r.ok && !r.doubts.length && all(lens(r), [9.45, 9.51, 9.48, 2.1]), say(r));
    // a run with its joint count: 2,270 ft for 240 joints is 9.46 ft a joint; as metres the run is 7,447.5 ft long
    const J = 'Item\tJoints\tLength (ft)\nTubing 3-1/2" 9.3#\t240\t2270'; r = table(J); assert.deepStrictEqual(keys(r), ['metreFt']); assert.ok(/about 9\.46 ft long/.test(r.doubts[0].text)); r = table(J, { cols: { 3: { unit: 'm' } } }); assert.ok(!r.doubts.length && near(lens(r)[0], 7447.5, 0.05), say(r));
    // the depths of the joints, casing and drill pipe, and a unit that stands in the lines above, in a row of units or in the cells. Without any unit the assumed one is the question
    r = table('Item\tTop (ft)\tBottom (ft)\nTubing 3-1/2" 9.3#\t0\t9.45\nTubing 3-1/2" 9.3#\t9.45\t18.96'); assert.ok(/under "Top \(ft\)" and "Bottom \(ft\)"/.test(doubt(r, 'metreFt').text), say(r));
    ['Casing 9-5/8" 47#', 'Liner 7" 29#', 'Drill pipe 5" 19.5#'].forEach((n) => assert.deepStrictEqual(keys(table('Item\tLength (ft)\n' + n + '\t9.45\n' + n + '\t9.51')), ['metreFt'], n));
    const two = '\nTubing 3-1/2" 9.3#\t9.45\nTubing 3-1/2" 9.3#\t9.51'; r = table('Item\tLength' + two, { title: 'All lengths in feet' }); assert.deepStrictEqual(keys(r), ['metreFt']); assert.ok(/under "Length", read in feet, and/.test(r.doubts[0].text)); assert.strictEqual(r.doubts[0].say, 'the joints are about 9.48 ft long');
    assert.deepStrictEqual(keys(table('Item\tLength' + two)), ['len']); assert.ok(doubt(table('Item\tLength\n\tft' + two), 'metreFt')); assert.ok(doubt(table('Item\tLength\nTubing\t9.45 ft\nTubing\t9.51 ft'), 'metreFt'));
    // no question: joints in feet, pup joints and drill collars, metres, one joint alone, and (a known limit) one long run without a joint count
    ['Item\tLength (ft)\nTubing\t31.2\nTubing\t30.9', 'Item\tLength (ft)\nPup joint\t10.1\nPup joint\t9.9', 'Item\tLength (ft)\nDrill collars 6-1/2"\t9.4\nDrill collars 6-1/2"\t9.5', 'Item\tLength (m)\nTubing\t9.45\nTubing\t9.51', 'Item\tLength (ft)\nTubing\t9.45\nPacker\t6', 'Item\tLength (ft)\nTubing\t2270\nPacker\t2.1', 'Item\tLength (ft)\nTubing\t7000\nTubing\t31.2\nTubing\t30.9\nTubing\t10.2'].forEach((t) => { r = table(t); assert.ok(r.ok && !doubt(r, 'metreFt'), t + say(r)); });
    // the joint list: no unit list there, so the words say where to write m
    r = joints('Length (ft)\n9.45\n9.51\n9.48'); assert.ok(r.ok && all(r.lens_ft, [9.45, 9.51, 9.48])); assert.deepStrictEqual(keys(r), ['metreFt']); assert.strictEqual(r.doubts[0].text, 'The joints are about 9.48 ft long under "Length (ft)", and no full joint is that short. Are the lengths in metres? As metres a joint is 31.1 ft. If they are, write m in the heading, or behind the numbers.');
    assert.deepStrictEqual([keys(joints('9.45, 9.51, 9.48 ft')), keys(joints('9.45, 9.51, 9.48')), keys(joints('9.45, 9.51, 9.48 m')), keys(joints('Length (ft)\n31.2\n30.9')), keys(joints('Length (m)\n9.45\n9.51'))], [['metreFt'], ['unit'], [], [], []]);
    // in Metric, and with the decimal comma, the numbers of the text follow the page
    assert.ok(/about 9\.48 ft \(2\.89 m\) long .* As metres a joint is 9\.48 m\./.test(doubt(table(T3, { metric: true }), 'metreFt').text)); r = table(T3.replace(/(\d)\.(\d)/g, '$1,$2'), { comma: true }); assert.ok(/about 9,48 ft long .* a joint is 31,1 ft\./.test(doubt(r, 'metreFt').text), say(r));
  } },
  { name: 'RF2 the paste dialog and the joint list ask it: one press keeps feet, Metres in the unit list or m behind the numbers gives 31.1 ft', wp: WP, run(app, assert) {
    open(app); const pg = P(app), rows = () => pg.model().strings[0].rows, X = () => app.win.WTS_schem_ext.tally.test.pasteNow();
    pg.load(null, 't'); app.flush(10); pg.api().open('tallypaste', {}); app.flush(5); put(app, 'p.text', T3);
    assert.strictEqual(btn(app, 'ptgo').textContent, 'The lengths are in feet, as the heading says: correct'); assert.ok(/Are the lengths in metres\?/.test(dlg(app).textContent) && !dlg(app).querySelectorAll('.wsb-v-ok').length);
    press(app, 'ptgo'); assert.ok(!pg.model() || !pg.model().strings.length, 'the first press stores nothing');
    put(app, 'p.cu.4', 'm'); assert.ok(!X().doubts.length && btn(app, 'ptgo').textContent === 'Make the string', btn(app, 'ptgo').textContent); press(app, 'ptgo');
    assert.ok(all(rows()[0].lens_ft, [9.45 / FT, 9.51 / FT, 9.48 / FT]), JSON.stringify(rows()));
    // the measured joints of a row
    pg.load(null, 't'); app.flush(10); const M = plain(app.win.WTS_schem_cmd.plan(null, 'tubing 3-1/2" 9.3 lb/ft to 7000 ft', { metric: false })).M2; pg.load(M, 't'); app.flush(10);
    const c = (t) => G.judge(app, { seed: 1, kind: 'joints', f: {}, page: { metric: false, comma: false, well: 'full' }, text: t, truth: { joints: [9.45, 9.51, 9.48] } }), q = c('Length (ft)\n9.45\n9.51\n9.48');
    assert.deepStrictEqual([q.outcome, q.asked], ['right', ['The lengths are in feet, as the heading says: correct']]); assert.ok(/write m in the heading/.test(JSON.stringify(q.lines)));
  } },
  { name: 'RF3 the generator with metres under a heading in feet: tallies and joint lists are asked, right tables with pup joints are not', wp: WP, run(app, assert) {
    [['tally', 24], ['joints', 14]].forEach(([kind, n]) => { const s = slice(app, 62100001, n, { kind, wrongHead: 'ft' }); assert.deepStrictEqual(s.bad, [], kind); assert.strictEqual((s.c.warned || 0) + (s.c.refused || 0), n, kind + ' ' + JSON.stringify(s.c)); assert.ok(s.c.warned > 0.7 * n, kind + ' ' + JSON.stringify(s.c)); });
    let asked = 0; for (let i = 0; i < 16; i++) { const c = G.make(62110001 + i, { kind: 'tally', pups: true }), r = G.judge(app, c); assert.ok(!/silent|dropped|noted/.test(r.outcome), c.seed + ' ' + r.outcome); if (r.lines.some((l) => /Are the lengths in metres\?/.test(l.text))) asked++; } assert.strictEqual(asked, 0, 'a needless question');
  } },
];
