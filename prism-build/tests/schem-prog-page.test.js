// Release 6.2, lane L3 (docs/V62-PLAN.md section 8.2): a casing programme in the paste dialog of the tally (49-calc-schem-ui-tally.js) and in Describe it
// (49-calc-schem-ui-well.js), through the document: the text goes into the box, the buttons are pressed. The numbers are those of the plan, worked out by hand.
//
//   PP1  the paste dialog: the reading table, the strings, one press, one Undo; the dialog says how a cement top at the surface is read
//   PP2  what is asked stands above the button and on it; the first press stores nothing, the second one the whole programme
//   PP3  a refused table: no button, the reason in red, nothing stored; the meaning, the unit and the decimal mark can be chosen in the dialog
//   PP4  Metric and the decimal comma
//   PP5  a well with strings: a string that is drawn keeps its numbers, the tubing stays, the strings of another size are added
//   PP6  a tally is a tally as before
//   PP7  the table generator through the dialogs: nothing is stored wrong in silence, what has to be refused is refused
//   PP8  Describe it: typed lines as before; an empty sheet replaces what is drawn only after its own press
//   From the review of the lane:
//   PP9  a line of open hole, a hole size and a seabed without its depth, through both dialogs, in every page setting
//   PP10 Describe it: typed lines above the table are never dropped; a table whose first heading is empty; no words about a list that is not there
//   PP11 a casing tally that 6.1 read is stored as in 6.1; a table that looks like a programme can be read as a tally by hand, and back
//   PP12 a top and a shoe in one cell: the reason names the choice that reads it, and that choice is there; a rounded size stands on the button
'use strict';

const env = require('./_schem-env.js');
const { plain } = env;
const WP = 'V62-L3';
const P = (app) => app.win.WTS_schem_page;
const near = (a, b, tol) => typeof a === 'number' && Math.abs(a - b) <= (tol || 1e-6);
const bot = (s) => s.top_ft + s.rows.reduce((a, r) => a + r.len_ft, 0);
const cas = (app) => plain((P(app).model() || { strings: [] }).strings).filter((s) => s.role === 'casing');
const say = (s) => [s.kind, s.pipe.od_in, s.pipe.wt_ppf, s.pipe.grade, s.hole_in, s.top_ft, Math.round(bot(s) * 1e4) / 1e4, s.toc_ft === null ? null : Math.round(s.toc_ft * 1e4) / 1e4];

const T1 = 'String\tOD (in)\tWeight (lb/ft)\tGrade\tHole (in)\tShoe (ft)\tTOC (ft)\nConductor\t20\t94\tK-55\t26\t300\t0\nSurface\t13-3/8\t68\tK-55\t17-1/2\t2,500\t0\nProduction\t9-5/8\t47\tL-80\t12-1/4\t8,000\t2,000';
const W1 = [['conductor', 20, 94, 'K55', 26, 0, 300, 0], ['surface', 13.375, 68, 'K55', 17.5, 0, 2500, 0], ['production', 9.625, 47, 'L80', 12.25, 0, 8000, 2000]];
const T4 = 'String\tOD (in)\tWeight (lb/ft)\tGrade\tHole (in)\tTop (ft)\tShoe (ft)\tTOC (ft)\nSurface\t13-3/8\t68\tK-55\t17-1/2\t0\t2,500\tsurface\nProduction\t9-5/8\t47\tL-80\t12-1/4\t0\t8,000\t2,000\nLiner\t7\t29\tL-80\t8-1/2\t7,800\t10,000\t7,800';

function start(app, lines) {
  if (!app.__open) { app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); app.__open = 1; }
  let M = null; if (lines) { const r = app.win.WTS_schem_cmd.plan(null, lines, { metric: false }); if (!r.ok) throw new Error(JSON.stringify(r.errors)); M = plain(r.M2); }
  P(app).load(M, 'test'); app.flush(10);
}
const dlg = (app) => app.el('wsb_dlg');
const field = (app, k) => Array.from(dlg(app).querySelectorAll('[data-k]')).filter((x) => x.getAttribute('data-k') === k)[0];
const btn = (app, n) => { const b = dlg(app).querySelector('[data-act="' + n + '"]'); return b ? { b, label: b.textContent, off: b.getAttribute('aria-disabled') === 'true' || b.hasAttribute('disabled') } : null; };
const lines = (app, k) => Array.from(dlg(app).querySelectorAll('.wsb-v' + (k ? '.wsb-v-' + k : ''))).map((x) => x.textContent);
const cells = (app) => Array.from(dlg(app).querySelectorAll('.wsb-pg tbody tr')).map((r) => Array.from(r.children).map((c) => c.textContent));
// the two ways in: {open(text), go: the name of the button}
const paste = { go: 'ptgo', open(app, t) { P(app).api().open('tallypaste', {}); app.flush(5); app.input(field(app, 'p.text'), t); app.flush(10); } };
const describe = { go: 'stgo', open(app, t) { P(app).api().open('start', { path: 'describe' }); app.flush(5); const f = field(app, 's.fresh'); if (f && f.checked) { f.checked = false; app.change(f); app.flush(5); } app.input(field(app, 's.text'), t); app.flush(10); } };
const press = (app, w) => { app.click(btn(app, w.go).b); app.flush(10); };
const T = (t) => t.split('\n').map((l) => l.split(' | ').map((c) => (c === '~' ? '' : c.trim())).join('\t')).join('\n');      // a table written with upright lines, for reading
const WAYS = [['paste', paste, 'tally'], ['describe', describe, 'describe']];      // the third word: the route of the table generator

module.exports = [
  { name: 'PP1 the paste dialog reads the programme of the plan: the columns, the strings, one press, one Undo', wp: WP, run(app, assert) {
    start(app, null); paste.open(app, T1);
    assert.strictEqual(field(app, 'p.mode').value, 'prog'); assert.ok(/One string per line/.test(field(app, 'p.mode').textContent)); assert.deepStrictEqual(Array.from(dlg(app).querySelectorAll('.wsb-rd tbody tr')).length, 7);
    assert.deepStrictEqual(cells(app).map((r) => r.slice(0, 6)), [['2', 'Conductor', '20"', '94', 'K55', '26"'], ['3', 'Surface casing', '13-3/8"', '68', 'K55', '17-1/2"'], ['4', 'Production casing', '9-5/8"', '47', 'L80', '12-1/4"']]); assert.deepStrictEqual(cells(app).map((r) => [r[6], r[7], r[8]]), [['0.00not given', '300.00', '0.00'], ['0.00not given', '2,500.00', '0.00'], ['0.00not given', '8,000.00', '2,000.00']]);
    assert.ok(lines(app, 'note').some((t) => /No top is given: every string starts at 0\.00 ft/.test(t))); assert.ok(lines(app, 'ok').some((t) => /3 strings ready/.test(t)), lines(app).join('|')); assert.strictEqual(lines(app, 'warn').length, 0);
    let b = btn(app, 'ptgo'); assert.ok(!b.off && b.label === 'Make the strings', b.label); press(app, paste);
    assert.deepStrictEqual(cas(app).map(say), W1); assert.ok(!dlg(app) || !btn(app, 'ptgo'), 'the dialog closes'); assert.strictEqual(P(app).state().view, 'drawing');
    app.click(app.find('#wsb_root [data-act="undo"]')); app.flush(20); assert.strictEqual(cas(app).length, 0, 'one Undo takes them all out');
    // in a well with a depth reference the word surface is the seabed, and the dialog says so before the press
    start(app, 'datum rkb 80 ft\nwater depth 300 ft'); paste.open(app, T4); assert.strictEqual(lines(app, 'warn').length, 0, lines(app).join('|')); assert.ok(lines(app, 'note').some((t) => /Cement to surface: the seabed, 380\.00 ft/.test(t))); assert.strictEqual(cells(app)[0][8], 'surface380.00');
    press(app, paste); const s = cas(app); assert.deepStrictEqual(s.map((x) => x.kind), ['surface', 'production', 'liner']); assert.ok(near(s[0].toc_ft, 380)); assert.ok(near(s[2].rows[0].len_ft, 2200)); assert.ok(near(P(app).model().ref.water_ft, 300));
  } },
  { name: 'PP2 a question stands above the button and on it; the first press stores nothing, the second one the whole programme, in both ways in', wp: WP, run(app, assert) {
    WAYS.forEach(([w, W]) => {
      start(app, null); W.open(app, T1.replace('12-1/4', '8-1/2')); let b = btn(app, W.go); assert.ok(!b.off && /^The hole and casing sizes are right: correct$/.test(b.label), w + ' ' + b.label); assert.ok(lines(app, 'warn').some((t) => /9-5\/8" casing in a hole of 8-1\/2" \(line 4\)/.test(t)), w);
      press(app, W); assert.strictEqual(cas(app).length, 0, w + ': nothing after the first press'); b = btn(app, W.go); assert.ok(!/: correct$/.test(b.label) && !b.off, b.label); assert.strictEqual(lines(app, 'warn').length, 0); press(app, W); assert.strictEqual(cas(app)[2].hole_in, 8.5, w); assert.strictEqual(cas(app).length, 3);
      // another text after the first press is another question
      start(app, null); W.open(app, T1.replace('12-1/4', '8-1/2')); press(app, W); app.input(field(app, W === paste ? 'p.text' : 's.text'), T1.replace('12-1/4', '9')); app.flush(10); assert.ok(/: correct$/.test(btn(app, W.go).label), w); press(app, W); assert.strictEqual(cas(app).length, 0, w); press(app, W); assert.strictEqual(cas(app)[2].hole_in, 9, w);
      // what the checks of the page call an error in the new well is asked too
      start(app, null); W.open(app, 'String\tOD (in)\tTop (ft)\tShoe (ft)\nSurface\t13-3/8\t0\t2500\nLiner\t7\t7800\t10000'); assert.ok(lines(app, 'warn').some((t) => /gap of 5,300\.00 ft/.test(t)), w); press(app, W); assert.strictEqual(cas(app).length, 0); press(app, W); assert.strictEqual(cas(app).length, 2, w);
    });
  } },
  { name: 'PP3 a refused table has no button and gives its reason; a meaning, a unit and the decimal mark are chosen in the dialog', wp: WP, run(app, assert) {
    WAYS.forEach(([w, W]) => {
      [[T4.replace('7,800\t10,000', '\t10,000'), /Liner 7" \(line 4\): give its top/], [T1.replace('2,500\t0', '2,500\t3,000'), /cement top .* is below the shoe/], [T1 + '\nPacker\t7\t\t\t\t7,900\t', /Line 5 is a tool/]].forEach(([t, re]) => { start(app, null); W.open(app, t); const b = btn(app, W.go); assert.ok(b.off, w + ' ' + b.label); assert.ok(lines(app, 'bad').some((x) => re.test(x)), w + ' ' + lines(app).join('|')); assert.strictEqual(cells(app).length, 0); press(app, W); assert.strictEqual(cas(app).length, 0); });
      // two columns of sizes: Not used, or the right meaning, settles it
      const pre = W === paste ? 'p' : 's'; start(app, null); W.open(app, 'Section\tSize\tCasing\tShoe (ft)\nSurface\t17-1/2"\t13-3/8"\t2500\nProduction\t12-1/4"\t9-5/8"\t8000'); assert.ok(btn(app, W.go).off); app.select(field(app, pre + '.col.2'), 'hole'); app.flush(10); assert.ok(!btn(app, W.go).off, w + ' ' + lines(app).join('|')); while (cas(app).length === 0 && btn(app, W.go)) press(app, W); assert.deepStrictEqual(cas(app).map((s) => [s.pipe.od_in, s.hole_in]), [[13.375, 17.5], [9.625, 12.25]], w);
      // no unit: the unit of the page, asked; metres chosen for the columns
      const u = 'String\tOD (in)\tShoe\nSurface\t13-3/8\t762\nProduction\t9-5/8\t2438.4'; start(app, null); W.open(app, u); assert.ok(/^Depths are in feet: correct$/.test(btn(app, W.go).label), btn(app, W.go).label); app.select(field(app, pre + '.cu.3'), 'm'); app.flush(10); assert.ok(!/: correct$/.test(btn(app, W.go).label)); press(app, W); assert.deepStrictEqual(cas(app).map((s) => Math.round(bot(s) * 1e6) / 1e6), [2500, 8000], w);
    });
    start(app, null); paste.open(app, 'String\tOD (in)\tShoe\nSurface\t13-3/8\t762'); app.select(field(app, 'p.unit'), 'm'); app.flush(10); press(app, paste); assert.ok(near(bot(cas(app)[0]), 2500)); app.win.WTS_schem_ext.tally.test.paste.unit = '';
    start(app, null); paste.open(app, 'String\tOD (in)\tShoe (ft)\nSurface\t13-3/8\t2,500'); app.select(field(app, 'p.dc'), 'comma'); app.flush(10); assert.strictEqual(cells(app)[0][7], '2.50'); app.select(field(app, 'p.dc'), 'auto'); app.flush(10); assert.strictEqual(cells(app)[0][7], '2,500.00');
  } },
  { name: 'PP4 in Metric and with the decimal comma the same programme makes the same well', wp: WP, run(app, assert) {
    const met = T1.replace(/\(ft\)/g, '(m)').replace('\t300\t', '\t91.44\t').replace('2,500', '762').replace('8,000\t2,000', '2438.4\t609.6'), comma = met.replace(/(\d)\.(\d)/g, '$1,$2');
    [[false, false], [true, false], [true, true]].forEach(([m, dc]) => {
      app.win.WTS_a11y.decimalComma(dc); app.win.WTS_units.setSystem(m ? 'metric' : 'imperial'); app.flush(30);
      [T1, met, comma].forEach((t, i) => WAYS.forEach(([w, W]) => { start(app, null); W.open(app, t); const what = [m, dc, i, w].join(' '), ask = dc && !i; assert.deepStrictEqual([lines(app, 'warn').length, lines(app, 'bad').length], [ask ? 1 : 0, 0], what + ' ' + lines(app).join('|')); if (ask) { assert.ok(/mark for the thousands, as 2500/.test(lines(app, 'warn')[0])); press(app, W); assert.strictEqual(cas(app).length, 0, what); } if (m && i) assert.strictEqual(cells(app)[2][7], dc ? '2438,40' : '2,438.40', what); if (m) assert.ok(/9-5\/8" \(244[.,]5 mm\)/.test(cells(app)[2][2]), cells(app)[2][2]); press(app, W); assert.deepStrictEqual(cas(app).map(say), W1, what); }));
    });
    app.win.WTS_a11y.decimalComma(false); app.win.WTS_units.setSystem('imperial'); app.flush(30);
  } },
  { name: 'PP5 a well with strings: what is drawn keeps its numbers, a string of the table that is there already is left out with a question', wp: WP, run(app, assert) {
    const have = '13-3/8" 61 lb/ft J55 surface casing to 2400 ft\ntubing 3-1/2" to 7000 ft\npacker at 6900 ft\nformation Example sand at 5000 ft';
    WAYS.forEach(([w, W]) => {
      start(app, have); const was = plain(P(app).model()); W.open(app, T1); assert.ok(lines(app, 'warn').some((t) => /Surface casing 13-3\/8" \(line 3\) is in the well already: Surface casing, 0\.00 ft to 2,400\.00 ft, and the table gives the shoe at 2,500\.00 ft\. This line is left out/.test(t)), w + ' ' + lines(app).join('|')); assert.strictEqual(cells(app).length, 2);
      press(app, W); assert.deepStrictEqual(plain(P(app).model()), was, w + ': nothing after the first press'); press(app, W);
      const M = plain(P(app).model()); was.strings.forEach((s) => assert.deepStrictEqual(M.strings.filter((x) => x.id === s.id)[0], s, w)); assert.deepStrictEqual(M.forms, was.forms); assert.deepStrictEqual(cas(app).map(say).sort((a, b) => b[1] - a[1]), [W1[0], ['surface', 13.375, 61, 'J55', null, 0, 2400, null], W1[2]], w);
      app.click(app.find('#wsb_root [data-act="undo"]')); app.flush(20); assert.deepStrictEqual(plain(P(app).model()).strings, was.strings, w + ': one Undo');
    });
  } },
  { name: 'PP6 a tally and a casing tally go their old way', wp: WP, run(app, assert) {
    start(app, '9-5/8" 47 lb/ft casing to 8000 ft'); paste.open(app, 'Item\tOD (in)\tLength (ft)\nTubing 3-1/2" 9.3#\t3.5\t6200\nLanding nipple\t4.5\t1.4'); assert.strictEqual(field(app, 'p.mode').value, 'new'); assert.ok(field(app, 'p.order')); assert.strictEqual(btn(app, 'ptgo').label, 'Make the string'); press(app, paste); assert.strictEqual(P(app).state().view, 'tally'); assert.ok(near(bot(plain(P(app).model()).strings.filter((s) => s.role === 'tubing')[0]), 6201.4));
    start(app, null); paste.open(app, 'Item\tOD (in)\tWeight (lb/ft)\tLength (ft)\nCasing\t9.625\t47\t2400\nFloat shoe\t9.625\t\t1.5'); assert.strictEqual(field(app, 'p.mode').value, 'newcas'); press(app, paste); assert.strictEqual(cas(app).length, 1);
  } },
  { name: 'PP7 seeded programmes through both dialogs: stored as the text says, asked or refused; what nobody can read for certain is refused', wp: WP, run(app, assert) {
    const G = require('./_schem-gen-tables.js'), n = {}; let plainN = 0, right = 0;
    [[{}, 60], [{ heads: true }, 15], [{ noTop: true }, 15], [{ lostTop: true }, 20], [{ swap: true }, 20], [{ drawn: true }, 20], [{ ref: 'land' }, 20], [{ ref: 'sea' }, 20]].forEach(([o, k], f) => { for (let s = 0; s < k; s++) {
      const c = G.make(910001 + 1000 * f + s, Object.assign({ kind: 'prog', route: WAYS[s % WAYS.length][2] }, o)), r = G.judge(app, c), what = 'seed ' + c.seed + ' ' + JSON.stringify(o) + ' ' + r.outcome + '\n' + c.text + '\n' + r.lines.map((l) => l.kind + ': ' + l.text).join('\n') + JSON.stringify(r.diffs.slice(0, 3));
      assert.ok(!/silent|dropped|noted|crash/.test(r.outcome), what); if (c.truth.mustRefuse) assert.strictEqual(r.outcome, 'refused', what); if (c.truth.mustAsk && !c.truth.mustRefuse) assert.ok(r.asked.length, what);
      if (!c.truth.mustRefuse && !c.f.foreign && c.page.well !== 'cased' && c.page.well !== 'full' && c.page.well !== 'deviated') { plainN++; if (r.outcome === 'right') right++; } n[r.outcome] = (n[r.outcome] || 0) + 1; } });
    assert.ok(right >= 0.9 * plainN && plainN > 90, right + ' of ' + plainN + ' ' + JSON.stringify(n));
    // the same through the document
    for (let s = 920001; s < 920009; s++) { const o = { kind: 'prog', route: WAYS[s % WAYS.length][2] }, a = G.judge(app, G.make(s, o)), b = G.judge(app, G.make(s, o), { page: true }); assert.deepStrictEqual([b.outcome, b.diffs.map((d) => [d.topic, d.tier, d.stored])], [a.outcome, a.diffs.map((d) => [d.topic, d.tier, d.stored])], 'seed ' + s); }
  } },
  { name: 'PP8 Describe it: typed lines go their old way; with a programme on an empty sheet the drawn well goes only after its own press', wp: WP, run(app, assert) {
    const have = '13-3/8" 61 lb/ft J55 surface casing to 2400 ft\ntubing 3-1/2" to 7000 ft';
    start(app, have); describe.open(app, T1); const f = field(app, 's.fresh'); f.checked = true; app.change(f); app.flush(10); assert.strictEqual(cells(app).length, 3, 'an empty sheet has no string of that size'); assert.strictEqual(btn(app, 'stgo').label, 'Draw this well'); press(app, describe); assert.strictEqual(cas(app).length, 1); assert.ok(/Press again to replace/.test(btn(app, 'stgo').label)); press(app, describe); assert.deepStrictEqual(cas(app).map(say), W1); assert.strictEqual(plain(P(app).model()).strings.length, 3);
    start(app, null); describe.open(app, '9-5/8" casing to 8000 ft\n7" liner from 7700 ft to 10200 ft'); assert.ok(dlg(app).querySelector('.wsb-pv-l') && !dlg(app).querySelector('.wsb-pg')); press(app, describe); assert.deepStrictEqual(cas(app).map((s) => s.kind), ['production', 'liner']);
  } },
  { name: 'PP9 an open hole, the size of a hole and a seabed without its depth: nothing is stored from them in either dialog, whatever the page', wp: WP, run(app, assert) {
    const ft = T('String | Size (in) | Shoe (ft)\nSurface casing | 13-3/8 | 2500\nProduction casing | 9-5/8 | 8000\nProduction open hole | 8-1/2 | 12000'), mm = T('String | Size (in) | Shoe (m)\nSurface casing | 13,375 | 762\nProduction casing | 9,625 | 2.438,4\nProduction open hole | 8,5 | 3.657,6');
    [[false, false, ft, 'open hole 8-1/2" to 12000 ft'], [true, false, ft, 'open hole 8-1/2" to 12000 ft'], [true, true, mm, 'open hole 8-1/2" to 3657.6 m']].forEach(([m, dc, t, line]) => {
      app.win.WTS_a11y.decimalComma(dc); app.win.WTS_units.setSystem(m ? 'metric' : 'imperial'); app.flush(30);
      WAYS.forEach(([w, W]) => { start(app, null); W.open(app, t); assert.ok(btn(app, W.go).off, w); assert.ok(lines(app, 'bad').some((x) => x.includes('Line 4 has a hole and no casing') && x.includes(line)), w + ' ' + lines(app).join('|')); press(app, W); assert.strictEqual(cas(app).length, 0, w); });
    });
    app.win.WTS_a11y.decimalComma(false); app.win.WTS_units.setSystem('imperial'); app.flush(30);
    WAYS.forEach(([w, W]) => {
      start(app, null); W.open(app, T('String | Size (hole) | Shoe (ft)\nSurface | 17-1/2" | 2500')); assert.ok(btn(app, W.go).off && lines(app, 'bad').some((x) => /No column gives the casing sizes/.test(x)), w + ' ' + lines(app).join('|')); app.input(field(app, W === paste ? 'p.text' : 's.text'), T('String | Size (hole) | Size (casing) | Shoe (ft)\nSurface | 17-1/2" | 13-3/8 | 2500')); app.flush(10); assert.strictEqual(lines(app, 'warn').length, 0, lines(app).join('|')); press(app, W); assert.deepStrictEqual(cas(app).map((x) => [x.pipe.od_in, x.hole_in]), [[13.375, 17.5]], w);
      start(app, null); W.open(app, T('String | OD (in) | Shoe (m) | TOC (m)\nSurface | 20 | 600 | Mudline')); assert.ok(/^No cement top on line 2: correct$/.test(btn(app, W.go).label), w + ' ' + btn(app, W.go).label); assert.strictEqual(cells(app)[0][8], '\u2014'); press(app, W); assert.strictEqual(cas(app).length, 0); press(app, W); assert.deepStrictEqual(cas(app).map((x) => x.toc_ft), [null], w);
    });
  } },
  { name: 'PP10 Describe it: typed lines above the table refuse it, with the way out; other lines with a number are asked; the first heading may be empty', wp: WP, run(app, assert) {
    const tab = T('String | OD (in) | Hole (in) | Shoe (ft) | TOC (ft)\nSurface | 13-3/8 | 17-1/2 | 2,500 | surface\nProduction | 9-5/8 | 12-1/4 | 8,000 | 2,000'), b = () => btn(app, 'stgo');
    [['datum rkb 80 ft\nwater depth 300 ft', /^\u2717 Lines 1 and 2 \("datum rkb 80 ft"\) above the table are entries of their own/], ['tubing 3-1/2" to 7900 ft\npacker at 7800 ft', /^\u2717 Lines 1 and 2 /], ['Casing programme\n\ntd 9000 ft', /^\u2717 Line \d \("td 9000 ft"\) above the table is an entry of its own/], ['Water depth: 100 m', /is an entry of its own/]].forEach(([l, re]) => { start(app, null); describe.open(app, l + '\n' + tab); assert.ok(b().off, l); assert.ok(lines(app, 'bad').some((x) => re.test(x) && /Draw the lines above the table first, then the table with "Start from an empty sheet" switched off/.test(x)), l + ' ' + lines(app).join('|')); press(app, describe); assert.strictEqual(P(app).model() && plain(P(app).model()).strings.length || 0, 0, l); });
    // the way out: the two lines first, then the table into that well; the cement of the surface casing ends at the seabed, 80 + 300 ft
    start(app, null); describe.open(app, 'datum rkb 80 ft\nwater depth 300 ft'); press(app, describe); describe.open(app, tab); assert.strictEqual(lines(app, 'bad').length + lines(app, 'warn').length, 0, lines(app).join('|')); press(app, describe); const c = cas(app); assert.deepStrictEqual(c.map((x) => [x.pipe.od_in, Math.round(x.toc_ft * 1e6) / 1e6]), [[13.375, 380], [9.625, 2000]]); assert.ok(near(P(app).model().ref.elev_ft, 80));
    // a title says nothing; a height that no typed line has is named
    ['Casing programme, Example well', 'Well A-12, depths in feet'].forEach((l) => { start(app, null); describe.open(app, l + '\n' + tab); assert.strictEqual(lines(app, 'warn').length, 0, l + ' ' + lines(app).join('|')); assert.ok(!b().off); }); start(app, null); describe.open(app, 'RKB 30 ft above ground level\n' + tab); assert.ok(lines(app, 'warn').some((x) => /The line "RKB 30 ft above ground level" above the table is not read/.test(x)), lines(app).join('|')); press(app, describe); assert.strictEqual(cas(app).length, 0); press(app, describe); assert.strictEqual(cas(app).length, 2);
    // a tab in front is an empty first heading, in both dialogs
    WAYS.forEach(([w, W]) => { start(app, null); W.open(app, '\tOD (in)\tShoe (ft)\tTOC (ft)\nSurface casing\t13-3/8\t2500\t500\nProduction casing\t9-5/8\t8000\t2000\n'); assert.strictEqual(lines(app, 'warn').length + lines(app, 'bad').length, 0, w + ' ' + lines(app).join('|')); press(app, W); assert.deepStrictEqual(cas(app).map((x) => [x.kind, x.pipe.od_in, bot(x), x.toc_ft]), [['surface', 13.375, 2500, 500], ['production', 9.625, 8000, 2000]], w); });
    // Describe it has no list for the decimal mark, and does not speak of one
    app.win.WTS_a11y.decimalComma(true); app.flush(20); WAYS.forEach(([w, W]) => { start(app, null); W.open(app, T('String | OD (in) | Shoe (ft)\nSurface | 13-3/8 | 2,500')); const t = lines(app, 'warn')[0]; assert.ok(/mark for the thousands, as 2500/.test(t), w + ' ' + t); assert.strictEqual(/choose the decimal mark/.test(t), W === paste, w + ' ' + t); }); app.win.WTS_a11y.decimalComma(false); app.flush(20);
  } },
  { name: 'PP10b the paste dialog: a string above the headings is not dropped; the button is off until it is written into the table', wp: WP, run(app, assert) {
    const W = WAYS.filter((w) => w[1] !== describe)[0][1], tab = 'String\tOD (in)\tShoe (ft)\n', two = 'Surface\t13-3/8\t2500\nProduction\t9-5/8\t8000';
    start(app, null); W.open(app, 'conductor 20 in to 300 ft\n' + tab + two); assert.ok(btn(app, W.go) === null || btn(app, W.go).off, 'off'); assert.ok(lines(app, 'bad').some((x) => /Line 1 \("conductor 20 in to 300 ft"\) above the headings is an entry of its own/.test(x)), lines(app).join('|')); press(app, W); assert.strictEqual(cas(app).length, 0);
    start(app, null); W.open(app, tab + 'Conductor\t20\t300\n' + two); press(app, W); assert.deepStrictEqual(cas(app).map((x) => x.pipe.od_in), [20, 13.375, 9.625]);
    // in part read: the first press asks with the words of the line, the second one stores
    start(app, null); W.open(app, 'conductor 20 in set at 300 ft, driven\n' + tab + two); assert.ok(lines(app, 'warn').some((x) => /"conductor 20 in set at 300 ft, driven"/.test(x)), lines(app).join('|')); press(app, W); assert.strictEqual(cas(app).length, 0); press(app, W); assert.strictEqual(cas(app).length, 2);
  } },
  { name: 'PP11 runs of one casing are stored as in 6.1; What to do with it holds the ways of a tally beside One string per line, and switches both ways', wp: WP, run(app, assert) {
    start(app, null); paste.open(app, T('Item | Casing OD (in) | Weight (lb/ft) | Top (ft) | Bottom (ft)\nCasing | 9-5/8 | 47 | 0 | 2000\nCasing | 9-5/8 | 53.5 | 2000 | 8000')); assert.strictEqual(field(app, 'p.mode').value, 'newcas'); assert.ok(!/One string per line/.test(field(app, 'p.mode').textContent)); assert.ok(lines(app, 'ok').some((x) => /2 rows ready\. The string will end at 8,000\.00 ft/.test(x)), lines(app).join('|')); press(app, paste); let c = cas(app); assert.strictEqual(c.length, 1); assert.deepStrictEqual(c[0].rows.map((r) => [r.wt_ppf, r.len_ft]), [[47, 2000], [53.5, 6000]]);
    start(app, null); paste.open(app, T('Item | OD (in) | Hole (in) | Top (ft) | Bottom (ft)\nLiner hanger | 8.3 | 8.5 | 7800 | 7812\nLiner 7" 29# | 7 | 8.5 | 7812 | 9980\nFloat shoe | 7.6 | 8.5 | 9980 | 9982')); assert.strictEqual(field(app, 'p.mode').value, 'newcas'); assert.ok(/^The column "Hole \(in\)" is not needed: correct$/.test(btn(app, 'ptgo').label), btn(app, 'ptgo').label); press(app, paste); press(app, paste); c = cas(app); assert.deepStrictEqual([c.length, c[0].kind, c[0].top_ft, Math.round(bot(c[0]))], [1, 'liner', 7800, 9982]);
    // two lines of one casing under String: read as strings, and refused; by hand they are a tally once String is named Item
    start(app, null); paste.open(app, T('String | OD (in) | Weight (lb/ft) | Top (ft) | Bottom (ft)\nProduction casing | 9-5/8 | 47 | 0 | 2000\nProduction casing | 9-5/8 | 53.5 | 2000 | 8000')); const m = field(app, 'p.mode'); assert.strictEqual(m.value, 'prog'); assert.ok(btn(app, 'ptgo').off); assert.deepStrictEqual(Array.from(m.querySelectorAll('option')).map((o) => o.value), ['prog', 'new', 'newcas']);
    app.select(field(app, 'p.mode'), 'newcas'); app.flush(10); assert.strictEqual(field(app, 'p.mode').value, 'newcas'); assert.ok(lines(app, 'note').some((x) => /choose "One string per line" above/.test(x)), lines(app).join('|')); assert.ok(field(app, 'p.order'), 'the lists of a tally are there'); app.select(field(app, 'p.mode'), 'prog'); app.flush(10); assert.strictEqual(field(app, 'p.mode').value, 'prog'); assert.ok(!field(app, 'p.order'));
    app.select(field(app, 'p.mode'), 'newcas'); app.flush(10); app.input(field(app, 'p.text'), T('Item | Casing size (in) | OD (in) | Weight (lb/ft) | Shoe (ft) | Length (ft)\nCasing | 9-5/8 | 9-5/8 | 47 | 2000 | 2000\nCasing | 9-5/8 | 9-5/8 | 53.5 | 8000 | 6000')); app.flush(10); assert.strictEqual(field(app, 'p.mode').value, 'newcas', 'another text is read afresh, and this is a tally');
    // a programme that is read as a tally by hand: the tally reader says why it cannot, and the way back is offered
    app.input(field(app, 'p.text'), T1); app.flush(10); assert.strictEqual(field(app, 'p.mode').value, 'prog'); app.select(field(app, 'p.mode'), 'new'); app.flush(10); assert.ok(btn(app, 'ptgo') === null || btn(app, 'ptgo').off); assert.ok(lines(app, 'note').some((x) => /choose "One string per line" above/.test(x))); app.select(field(app, 'p.mode'), 'prog'); app.flush(10); press(app, paste); assert.deepStrictEqual(cas(app).map(say), W1);
  } },
  { name: 'PP12 a top and a shoe in one cell are read once Top and shoe is chosen for the column, as the reason says; a rounded casing size is asked on the button', wp: WP, run(app, assert) {
    WAYS.forEach(([w, W]) => {
      const pre = W === paste ? 'p' : 's'; start(app, null); W.open(app, T('Casing | Casing size (in) | Setting depth (ft)\nSurface | 8-5/8 | 0-1900\nProduction liner | 5-1/2 | 1800-9800')); assert.ok(btn(app, W.go).off); assert.ok(lines(app, 'bad').some((x) => /"0-1900" under "Setting depth \(ft\)" is a range\. For a top and a bottom in one cell choose Top and shoe/.test(x)), w + lines(app).join('|'));
      const f = field(app, pre + '.col.3'); assert.ok(Array.from(f.querySelectorAll('option')).some((o) => o.value === 'range' && o.textContent === 'Top and shoe'), w); app.select(f, 'range'); app.flush(10); assert.ok(!btn(app, W.go).off && !/: correct$/.test(btn(app, W.go).label), w + lines(app).join('|')); press(app, W); assert.deepStrictEqual(cas(app).map((s) => [s.kind, s.pipe.od_in, s.top_ft, Math.round(bot(s))]), [['surface', 8.625, 0, 1900], ['liner', 5.5, 1800, 9800]], w);
      start(app, null); W.open(app, T('String | Casing size (in) | Shoe (ft)\nSurface | 13.4 | 2500\nProduction | 9-5/8 | 8000')); assert.strictEqual(btn(app, W.go).label, 'The nearest casing size is meant: correct', w); assert.ok(lines(app, 'warn').some((x) => /"13\.4" \(line 2\) is read as 13-3\/8"/.test(x)), w); press(app, W); assert.strictEqual(cas(app).length, 0, w); press(app, W); assert.deepStrictEqual(cas(app).map((s) => s.pipe.od_in), [13.375, 9.625], w);
    });
  } },
];
