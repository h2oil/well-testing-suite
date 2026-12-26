// Release 6.0 — the findings of the second user pass of the Well Schematic Builder (docs/WELL-SCHEMATIC-PLAN.md section 17.8: type1-*, flow1-*, model1-*).
//   RX1   pasted tops: every heading word with every unit in every column order gives the right measured depth, or a refusal
//   RX2   pasted tops without headings: row numbers, numbers at the end of a name, two depths, one formation per line
//   RX3   pasted tally: length units, total weights, a unit column, joint lengths, two columns of one kind
//   RX4   pasted tally: written from the bottom up; one unit for the OD and ID columns; drawing options of the catalogue
//   RX5   survey: no measured depth column, radians, other units
//   RX6   commands: "ITEM of LENGTH above REF"; a casing line and a liner of the same size; the size behind the word shoe; two shoes
//   RX7   commands: two layers on one line, words that belong to the depth, drill pipe, whole millimetres, everyday lines, end items
//   RX8   the page: casing tallies, another size, tops dialog, assembly of the selection, the change list
//   RX9   Well Performance: a joint overlap is one tapered tubing; back and forth gives the same well
//   RX11  no imperial word in a text of the readers in Metric
//   RX10  True view: formation names in the order of their depths; notes of Casing & Integrity with an inner string
'use strict';
const UI = require('./_schem-ui.js');      // where the tools stand since 6.4
const B = require('./_schem-inner-base.js'), env = require('./_schem-env.js');
const { plain, canon } = env, WP = 'WSB-REL2', FT = 0.3048;
const E = {}, eng = (m) => { const k = String(!!m); if (!E[k]) { E[k] = B.load({ metric: !!m, files: B.FILES.concat(['49-calc-schem-sheet.js', '49-calc-schem-io.js', '49-calc-schem-shop.js']) }); E[k].S.FEATURES.velocityTemplate = true; } return E[k]; };
const run = (M, t, m) => { const X = eng(m), s = M ? M.strings.filter((x) => x.role === 'tubing')[0] : null; return plain(X.C.plan(M, t, { metric: !!m, sid: s ? s.id : undefined })); };
const said = (R) => R.lines.map((l) => l.text).join('\n');
const seq = (assert, list, m) => list.reduce((M, t) => { const R = run(M, t, m); assert.ok(R.ok, t + ': ' + said(R)); return R.M2; }, null);
const near = (assert, a, b, what, t) => assert.ok(Math.abs(a - b) <= (t || 1e-6), what + ': ' + a + ' vs ' + b);
const depths = (M, i) => { const s = M.strings[i]; let d = s.top_ft; return s.rows.map((r) => { const t = d; d += r.len_ft; return [r.kind, Math.round(t * 100) / 100, Math.round(d * 100) / 100]; }); };
const tops = (t, o) => plain(eng(o && o.metric).C.readTops(t, Object.assign({ metric: false }, o || {})));
const table = (t, o) => plain(eng(o && o.metric).C.readTable(t, Object.assign({ metric: false }, o || {})));
const P = (app) => app.win.WTS_schem_page, dlg = UI.dlg;
const open = (app) => { app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); };
const press = (app, root, name, v) => { const b = root.querySelector('[data-act="' + name + '"]' + (v != null ? '[data-v="' + v + '"]' : '')); if (!b) throw new Error('no button ' + name); app.click(b); app.flush(10); };
const put = (app, k, v) => { const el = Array.from(dlg(app).querySelectorAll('[data-k]')).filter((x) => x.getAttribute('data-k') === k)[0]; if (!el) throw new Error('no field ' + k); if (String(el.tagName).toUpperCase() === 'SELECT') app.select(el, v); else app.input(el, v); app.flush(10); };
const perms = (a) => a.length < 2 ? [a] : [].concat(...a.map((x, i) => perms(a.slice(0, i).concat(a.slice(i + 1))).map((p) => [x].concat(p))));

const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|\u00b0F|ft|feet|bbls?|lbf|lb|in\u00b2)(?![A-Za-z0-9_])/;

module.exports = [
  { name: 'RX1 pasted tops: heading words x units x column orders', wp: WP, opts: false, run(app, assert) {
    const U = { ft: 1, feet: 1, m: 1 / FT, metres: 1 / FT, km: 1000 / FT }, NO = ['No', 'No.', '#', 'Nr', 'Item no'], TOP = ['Top', 'Top depth', 'Depth', 'MD', 'Top MD', 'MD top', 'From', 'Formation top', 'Actual', 'Actual top', 'Measured depth'], BOT = ['Base', 'Bottom', 'Btm', 'To', 'Base MD'];
    const OUT = ['TVD', 'Top TVD', 'TVDSS', 'True vertical depth', 'Planned', 'Planned top', 'Prognosed', 'Thickness', 'Isopach', 'Remarks'];
    let n = 0;
    const cell = { name: ['Base Chalk', 'Hugin 2'], no: ['1', '2'], out: ['91', '94'] };
    const check = (cols, unit, sep) => {      // cols: [[kind, heading]]
      const f = U[unit], v = { top: [9450, 9600], bot: [9500, 9700] }, line = (i) => cols.map(([k]) => k === 'top' || k === 'bot' ? String(Number((v[k][i] / f).toFixed(4))) : cell[k][i]).join(sep);
      const t = cols.map(([k, h]) => k === 'top' || k === 'bot' || (k === 'out' && h !== 'Remarks') ? h + ' (' + unit + ')' : h).join(sep) + '\n' + line(0) + '\n' + line(1), r = tops(t); n++;
      assert.ok(r.ok, t + ' ' + JSON.stringify(r.issues)); assert.deepStrictEqual(r.tops.map((x) => x.name), cell.name, t);
      r.tops.forEach((x, i) => { near(assert, x.top_ft, v.top[i], t, 0.2); if (cols.some((c) => c[0] === 'bot')) near(assert, x.bot_ft, v.bot[i], t, 0.2); else assert.strictEqual(x.bot_ft, null, t); });
      cols.filter((c) => c[0] === 'out').forEach((c) => assert.ok(r.notes.some((q) => q.includes('left out') && q.includes(c[1])), t + ': says that it is left out ' + r.notes)); assert.ok(!r.notes.some((q) => /No unit/.test(q)), t);
    };
    Object.keys(U).forEach((u) => TOP.forEach((h, i) => { perms([['no', NO[i % NO.length]], ['name', 'Formation'], ['top', h], ['bot', BOT[i % BOT.length]]]).forEach((c) => check(c, u, '\t')); OUT.forEach((o) => perms([['name', 'Name'], ['top', h], ['out', o]]).forEach((c) => check(c, u, '\t'))); }));
    ['; ', ',', '  '].forEach((sep) => TOP.forEach((h) => check([['name', 'Formation'], ['top', h], ['bot', 'Base']], 'ft', sep)));
    assert.ok(n > 4000, 'cases ' + n);
    // the words of the findings
    let r = tops('Formation\tTop (m)\tTop (ft)\nBase Chalk\t2880.4\t9450\nHugin\t2926\t9600'); assert.ok(r.ok && r.tops.every((x) => x.bot_ft === null)); near(assert, r.tops[0].top_ft, 9450, 'one top in two units', 0.2);
    r = tops('Formation\tTop\tUnit\nBase Chalk\t2880\tm\nHugin\t9600\tft'); assert.ok(r.ok); assert.deepStrictEqual(r.tops.map((x) => x.name), ['Base Chalk', 'Hugin']); near(assert, r.tops[0].top_ft, 2880 / FT, 'the unit column'); assert.strictEqual(r.tops[1].top_ft, 9600);
    r = tops('No Formation Top (ft)\n1 Base Chalk 9450\n2 Hugin 9600'); assert.deepStrictEqual([r.ok, r.tops.map((x) => [x.name, x.top_ft, x.bot_ft])], [true, [['Base Chalk', 9450, null], ['Hugin', 9600, null]]]);
    // what is not clear, or cannot be placed, is refused and names the column
    [['Formation\tBase (ft)\nA\t9450', /Base \(ft\).*bottoms/], ['Formation\tTop TVD (ft)\nA\t9450', /true vertical.*no survey/], ['Formation\tTVDSS (ft)\nA\t9450', /below sea level/], ['Formation\tThickness (ft)\nA\t150', /No heading names the top/], ['Name\tDepth (yd)\nA\t9450', /Depth \(yd\).*not one of a depth/], ['Name\tDepth (furlong)\nA\t9450', /No heading names the top/],
     ['Formation\tTop (ft)\tTop (ft)\nA\t9450\t9500', /Two columns/], ['Formation\tTop (ft)\tUnit\nA\t9450\tm', /different units/], ['Formation\tTop\tUnit\nA\t9450\tbar', /not a depth unit/], ['Formation Top Base\nMain sand 2 9450', /part of the name/], ['Formation\tTop (ft)\nA\tabout 9000', /not a depth/]].forEach(([t, re]) => { r = tops(t); assert.ok(!r.ok && re.test(r.issues.map((x) => x.text).join()), t + ' ' + JSON.stringify(r)); });
    // a column of units without a heading of its own kind; a table with upright lines
    r = tops('Formation\tTop depth\tu/m\nA\t2880\tm'); assert.ok(r.ok); near(assert, r.tops[0].top_ft, 2880 / FT, 'units'); r = tops('| Formation | Top (ft) |\n|---|---|\n| Dover 2 | 9450 |'); assert.deepStrictEqual([r.tops[0].name, r.tops[0].top_ft], ['Dover 2', 9450]); assert.strictEqual(tops('Dover ........ 9450').tops[0].name, 'Dover');
    // a true vertical depth goes through the survey
    r = tops('Formation\tTVD (ft)\nA\t5000\nB\t6000', { ctx: { tvdAt: (md) => md / 2 } }); assert.ok(r.ok && r.notes.some((x) => /with the survey/.test(x))); near(assert, r.tops[0].top_ft, 10000, 'through the survey', 1e-3);
  } },
  { name: 'RX2 pasted tops without headings', wp: WP, opts: false, run(app, assert) {
    const good = (t, want, o) => { const r = tops(t, o); assert.ok(r.ok, t + ' ' + JSON.stringify(r.issues)); assert.deepStrictEqual(r.tops.map((x) => [x.name, Math.round(x.top_ft * 100) / 100, x.bot_ft === null ? null : Math.round(x.bot_ft * 100) / 100]), want, t); return r; };
    ['1 Base Chalk 9450\n2 Hugin 9600', '1\tBase Chalk\t9450\n2\tHugin\t9600', '1. Base Chalk 9450\n2. Hugin 9600', '- Base Chalk 9450\n- Hugin 9600', 'Base Chalk 9450\nHugin 9600', 'Base Chalk, 9450\nHugin, 9600', 'Tops of the well\nBase Chalk 9450 ft\nHugin 9600 ft MD'].forEach((t) => good(t, [['Base Chalk', 9450, null], ['Hugin', 9600, null]]));
    assert.ok(good('1 Base Chalk 9450\n2 Hugin 9600', [['Base Chalk', 9450, null], ['Hugin', 9600, null]]).notes.some((x) => /number the lines/.test(x)));
    good('"Main sand 2" 9450\n"Lower sand 3" 9600', [['Main sand 2', 9450, null], ['Lower sand 3', 9600, null]]); good('Main sand 2\t9450\nLower sand 3\t9600', [['Main sand 2', 9450, null], ['Lower sand 3', 9600, null]]); good('B2 sand 9450 ft\n3rd shale 9600 ft', [['B2 sand', 9450, null], ['3rd shale', 9600, null]]);
    good('Dover 9000 to 9100 ft\nCalais 9500-9600', [['Dover', 9000, 9100], ['Calais', 9500, 9600]]); good('Upper\t3900\nMain\t4300\t4435\tsandstone', [['Upper', 3900, null], ['Main', 4300, 4435]]); good('Topsoil 0\nDover 900', [['Topsoil', 0, null], ['Dover', 900, null]]);
    ['Main sand 2 9450', 'Main sand 2 9450\nLower sand 3 9600', 'Main sand 2 at 9450 ft', 'Main sand 2', 'Main sand\t2\t9450', '7 Base Chalk 9450', 'Dover 9000 9100', 'Dover 9000 ft, Calais 9500 ft', 'Dover 9000/Calais 9500', 'Base Chalk\t9100\t9450\nHugin\t9240\t9600', 'Dover 9450 ft TVD', 'Dover 9000\t9500', 'Dover 9000 yd'].forEach((t) => { const r = tops(t); assert.ok(!r.ok && r.issues.length, t + ' ' + JSON.stringify(r)); assert.ok(r.issues.every((x) => x.text.length < 300 && !/undefined|NaN/.test(x.text)), JSON.stringify(r.issues)); });
    // the way to write it that the question offers reads
    const q = /quote marks: ("Main sand 2" 9450)\./.exec(tops('Main sand 2 9450').issues[0].text); assert.ok(q); good(q[1], [['Main sand 2', 9450, null]]);
  } },
  { name: 'RX3 pasted tally: units of the lengths, total weights, unit column, twins', wp: WP, opts: false, run(app, assert) {
    const U = { ft: 1, feet: 1, m: 1 / FT, mm: 0.001 / FT, cm: 0.01 / FT, 'in': 1 / 12, inches: 1 / 12, km: 1000 / FT }, T = '3-1/2" 9.3#';
    let n = 0; Object.keys(U).forEach((u) => ['Length (@)', 'Length [@]', 'Length @', 'Len_@', 'Length in @', 'Measured length (@)'].forEach((h) => [0, 1].forEach((m) => perms(['Item', h.replace('@', u), 'Grade']).forEach((cols) => {
      const row = (a, l) => cols.map((c) => c === 'Item' ? a : (c === 'Grade' ? '' : l)).join('\t'), t = cols.join('\t') + '\n' + row('Tubing', '24000') + '\n' + row('Packer', '74'), r = table(t, { metric: !!m }); n++;
      assert.ok(r.ok, t + ' ' + JSON.stringify(r.issues)); near(assert, r.rows[0].len_ft, 24000 * U[u], t, 1e-6 * 24000 * U[u]); assert.ok(!r.notes.some((x) => /No unit/.test(x)), t + r.notes);
    })))); assert.ok(n > 500);
    ['yd', 'yards', 'miles', 'psi', 'lb'].forEach((u) => { const r = table('Item\tLength (' + u + ')\nTubing\t2400'); assert.ok(!r.ok && !r.rows.length && r.issues[0].text.includes('Length (' + u + ')'), u + JSON.stringify(r.issues)); });
    // weights: the total of the row is never a weight per foot
    ['Weight (lb)', 'Wt (lbs)', 'Weight', 'Weight (kg)', 'Weight (klb)', 'Weight (t)', 'Total weight (lb)', 'Weight lb'].forEach((h) => [0, 1].forEach((m) => { const r = table('Item\tLength (ft)\t' + h + '\nTubing ' + T + '\t2016.45\t18753\nPacker\t7.2\t350', { metric: !!m }); assert.ok(r.ok, h + JSON.stringify(r.issues)); near(assert, r.rows[0].wt_ppf, 9.3, h, 0.01); assert.strictEqual(r.rows[1].wt_ppf, null, h); assert.ok(r.notes.some((x) => x.includes(h) && /left out/.test(x)), h); }));
    let r = table('Item\tLength (ft)\tWeight (lb/ft)\tWeight (lb)\nTubing 3-1/2"\t2016.45\t9.3\t18753'); assert.strictEqual(r.rows[0].wt_ppf, 9.3); r = table('Item\tLength (ft)\tWeight (lb)\tWeight (lb/ft)\nTubing 3-1/2"\t2016.45\t18753\t9.3'); assert.strictEqual(r.rows[0].wt_ppf, 9.3);
    r = table('Item\tLength (ft)\tWeight\nTubing ' + T + '\t2016.45\t9.3'); assert.ok(r.ok && r.rows[0].wt_ppf === 9.3 && !r.notes.some((x) => /left out/.test(x))); r = table('Item\tOD\tLength (ft)\tWeight\nTubing\t3.5\t2000\t9.3\nTubing\t3.5\t30\t280'); assert.strictEqual(r.rows[1].wt_ppf, null, 'far above the listed weights'); r = table('Item\tLength (ft)\tWeight\nPacker\t7\t350'); assert.strictEqual(r.rows[0].wt_ppf, null, 'nothing says that it is per foot');
    // a unit column
    r = table('Item\tLength\tUnit\nTubing\t609.6\tm\nPacker\t6.5\tft'); assert.ok(r.ok); near(assert, r.rows[0].len_ft, 2000, 'metres'); assert.strictEqual(r.rows[1].len_ft, 6.5); assert.ok(!r.notes.some((x) => /No unit|left out/.test(x)));
    assert.ok(table('Item\tQty\tUnit\tLength (ft)\nTubing\t70\tjts\t2170').ok); ['Item\tLength (ft)\tUnit\nTubing\t609.6\tm', 'Item\tLength\tUnit\nTubing\t609.6\tkg'].forEach((t) => assert.ok(!table(t).ok, t));
    // one joint, or all of them; two columns of one kind
    r = table('Item\tJoints\tJoint length (ft)\nTubing\t70\t31.02'); near(assert, r.rows[0].len_ft, 70 * 31.02, 'joints'); assert.ok(r.notes.some((x) => /length of one joint/.test(x))); assert.ok(!table('Item\tJoints\tLength (ft)\nTubing\t70\t31.02').ok);
    r = table('Item\tLength (ft)\tLength (m)\nTubing\t100\t30.48'); assert.strictEqual(r.rows[0].len_ft, 100); assert.ok(!table('Item\tLength\tLength\nTubing\t31.1\t31.2').ok); assert.ok(!table('Item\tFoo\nTubing\t70').ok, 'numbers under a heading that is not known');
    // measured joints with a heading in another unit
    const J = (t) => plain(eng().C.readJoints(t, { metric: false })); near(assert, J('Length (in)\n372\n373').lens_ft[0], 31, 'inches'); assert.ok(!J('Length (lb)\n31\n32').ok);
  } },
  { name: 'RX4 pasted tally: from the bottom up; one unit for the sizes; drawing options', wp: WP, opts: false, run(app, assert) {
    const want = ['thanger', 'tubing', 'packer', 'guide'], len = [1.2, 8199.3, 6.5, 1];
    const ROWS = [['WEG', 8207, 8208], ['Packer', 8200.5, 8207], ['Tubing', 1.2, 8200.5], ['Tubing hanger', 0, 1.2]];
    [['Item\tTop\tBottom', (r) => [r[1], r[2]]], ['Item\tLength\tTop', (r) => [r[2] - r[1], r[1]]], ['Item\tBottom depth\tLength', (r) => [r[2], r[2] - r[1]]], ['Item\tCum (ft)', (r) => [r[2]]], ['Item\tLength (ft)', (r) => [r[2] - r[1]]]].forEach(([h, f]) => [ROWS, ROWS.slice().reverse()].forEach((list, up) => {
      const r = table(h + '\n' + list.map((x) => [x[0]].concat(f(x).map((v) => Number(v.toFixed(4)))).join('\t')).join('\n')); assert.ok(r.ok, h + JSON.stringify(r.issues)); assert.deepStrictEqual(r.rows.map((x) => x.kind), want, h + up); r.rows.forEach((x, i) => near(assert, x.len_ft, len[i], h, 1e-3));
      assert.strictEqual(r.check.length, 0, h + JSON.stringify(r.check)); assert.strictEqual(r.notes.some((x) => /from the bottom up/.test(x)), !up, h);
    }));
    let r = table('Item\tLength (ft)\nTubing\t100\nPacker\t6\nTubing\t30'); assert.ok(!r.turned); r = table('Item\tLength (ft)\nWEG\t1\nTubing\t100', { order: 'asis' }); assert.strictEqual(r.rows[0].kind, 'guide'); r = table('Item\tLength (ft)\nPacker\t6\nTubing\t100', { order: 'turn' }); assert.strictEqual(r.rows[0].kind, 'tubing');
    // the pipe rows say the unit of the bare sizes, for the whole table
    [[1, '3.5\t2.992', '8.25\t3', [3.5, 2.992, 8.25, 3]], [0, '3.5\t2.992', '8.25\t3', [3.5, 2.992, 8.25, 3]], [0, '88.9\t76', '209.55\t76.2', [3.5, 2.992, 8.25, 3]], [1, '88.9\t76', '209.55\t76.2', [3.5, 2.992, 8.25, 3]], [1, '3-1/2\t2.992', '8.25\t3', [3.5, 2.992, 8.25, 3]]].forEach(([m, a, b, w]) => {
      r = table('Item\tOD\tID\tLength (m)\nTubing\t' + a + '\t2000\nPacker\t' + b + '\t2', { metric: !!m }); assert.ok(r.ok, a + JSON.stringify(r.issues)); [r.rows[0].od_in, r.rows[0].id_in, r.rows[1].od_in, r.rows[1].id_in].forEach((v, i) => near(assert, v, w[i], a + ' ' + m, 0.003)); });
    [[1, 'Item\tOD\tLength (m)\nPacker\t8.25\t2'], [0, 'Item\tOD\tLength (ft)\nPacker\t209.55\t2'], [1, 'Item\tOD\tLength (m)\nTubing\t3.5\t20\nTubing\t88.9\t2']].forEach(([m, t]) => { r = table(t, { metric: !!m }); assert.ok(!r.ok && /OD/.test(r.issues[0].text), t + JSON.stringify(r)); });
    r = table('Item\tOD (mm)\tLength (m)\nCasing\t178\t20\nPacker\t178\t2', { metric: true }); near(assert, r.rows[0].od_in, 7, 'whole millimetres of a pipe'); near(assert, r.rows[1].od_in, 178 / 25.4, 'of a tool as entered', 1e-3);
    assert.deepStrictEqual(table('Item\tLength (ft)\nTubing\t700\nMule shoe\t2').rows[1].row.opts, { style: 'mule' }, 'the slanted cut, as for a typed one');
  } },
  { name: 'RX11 no imperial word in a note or a question of the readers in Metric', wp: WP, run(app, assert) {
    let n = 0; const clean = (what, texts) => { assert.ok(texts.length, what); texts.forEach((t) => { n++; assert.ok(!UA10.test(t) && t.length < 300 && !/undefined|NaN/.test(t), what + ': ' + t); }); }, all = (r) => r.issues.map((x) => x.text || x).concat(r.notes);
    ['Name\tFoo\nA\t9', 'Name\tBase\nA\t9450', 'Name\tTVD\nA\t9450', 'Name\tTVDSS\nA\t9450', 'Name\tDepth (yd)\nA\t9', 'Name\tTop\tTop\nA\t9\t8', 'Name\tTop\nA\t2880', 'Name\tTop\tUnit\nA\t2880\tbar', 'A 2 2880', 'A 2', '7 A 2880', 'A 2880 2900', 'A 2880 yd', 'A 2880, B 2900', 'A', 'A\t2880\t2950\nB\t2900\t2990', 'A 99999 m', 'A 2880 m tvd'].forEach((t) => clean(t, all(tops(t, { metric: true }))));
    ['Item\tLength (yd)\nTubing\t9', 'Item\tLength\tWeight\nTubing\t9\t9999', 'Item\tOD\tLength\nPacker\t8.25\t2', 'Item\tOD\tLength\nTubing\t3.5\t20\nTubing\t88.9\t2', 'Item\tFoo\nTubing\t9', 'Item\tLength\tLength\nTubing\t9\t9', 'Item\tJoints\tLength\nTubing\t70\t9', 'Item\tLength\nWEG\t1\nTubing\t9', 'Item\tLength\tUnit\nTubing\t9\tkg', 'Item\tOD (kg)\tLength\nTubing\t9\t9', 'Item\tTop\tLength\nTubing\t9\t9\nTubing\t1\t8'].forEach((t) => clean(t, all(table(t, { metric: true }))));
    clean('joints', plain(eng(1).C.readJoints('Length (kg)\n9\n8', { metric: true })).issues.map((x) => x.text));
    open(app); ['TVD\tInc\tAzi\n0\t0\t0\n9\t1\t2', 'MD (km)\tInc\tAzi\n0\t0\t0', 'MD\tInc (grad)\tAzi\n0\t0\t0', 'MD\tInc\tAzi\nkm\tdeg\tdeg\n0\t0\t0', 'MD\tInc (rad)\tAzi\n0\t0\t0'].forEach((t) => clean(t, all(plain(app.win.WTS_schem_ext.well.test.readSurvey(t, { metric: true })))));
    const M = seq(assert, ['7 liner from 2500 to 3200 m', 'tubing 3-1/2" to 3000 m', 'packer at 2500 m', 'float shoe at 3199 m on the liner'], 1); ['7 casing to 2600 m', 'pup of 6 above the packer', 'float shoe at 3100 m', 'formation A 2880, B 2900', 'formation A base 2880', 'add a tubing hanger', 'add a sleeve', 'drill pipe of some kind', 'tubing 3-1/2 EUE to 3000 m', 'move packer and tubing 10 m down', 'work string 3-1/2" to 2900 m', '178 mm casing 43 kg/m to 2000 m', 'packer'].forEach((t) => clean(t, run(M, t, 1).lines.map((l) => l.text)));
    assert.ok(n > 60);
  } },
  { name: 'RX5 survey: what is no measured depth is refused; angles in radians', wp: WP, run(app, assert) {
    open(app); const R = (t) => plain(app.win.WTS_schem_ext.well.test.readSurvey(t, { metric: false }));
    ['\t', ', ', ' '].forEach((s) => ['TVD (ft)', 'TVD', 'Course length (ft)', 'Vertical depth', 'North', 'Depth (TVD)', 'Depth (ft TVD)'].forEach((h) => { const r = R([h, 'Inc', 'Azi'].join(s) + '\n' + [0, 0, 0].join(s) + '\n' + [3000, 10, 45].join(s)); assert.ok(!r.ok && !r.rows.length, h + JSON.stringify(r)); assert.ok(/measured depth/.test(r.issues.join()) || /cannot be told apart/.test(r.issues.join()), h + r.issues); }));
    let r = R('MD (ft)\tInc (rad)\tAzi (rad)\n0\t0\t0\n3000\t0.52\t1'); assert.ok(r.ok && /radians/.test(r.notes.join())); near(assert, r.rows[1].inc, 0.52 * 180 / Math.PI, 'radians'); near(assert, r.rows[1].azi, 180 / Math.PI, 'radians');
    r = R('MD\tInc\tAzi\nft\trad\tdeg\n0\t0\t0\n3000\t0.52\t45'); near(assert, r.rows[1].inc, 0.52 * 180 / Math.PI, 'a row of units'); assert.strictEqual(r.rows[1].azi, 45);
    ['MD (km)\tInc\tAzi\n0\t0\t0\n3\t1\t2', 'MD (ft)\tInc (grad)\tAzi\n0\t0\t0\n9\t1\t2', 'MD\tInc\tAzi\nkm\tdeg\tdeg\n0\t0\t0\n3\t1\t2'].forEach((t) => assert.ok(!R(t).ok, t)); assert.ok(R('Definitive survey\n0\t0\t0\n3000\t10\t45').ok, 'a title is no heading');
  } },
  { name: 'RX6 commands: lengths, casing and liner of one size, shoes', wp: WP, opts: false, run(app, assert) {
    const M = seq(assert, ['3-1/2" 9.3 lb/ft tubing to 9000 ft', 'packer at 8400 ft']);
    [['pup', 6, 'pup'], ['one pup', 6, 'pup'], ['blast joint', 20, 'blast'], ['sleeve', 5, 'sleeve'], ['nipple', 2, 'nipple'], ['perforated joint', 10, 'perfpup']].forEach(([w, L, kind]) => ['above', 'below'].forEach((side) => ['of', 'with a length of', 'with length'].forEach((of) => {
      const t = w + ' ' + of + ' ' + L + ' ft ' + side + ' the packer', R = run(M, t); assert.ok(R.ok, t + said(R)); const d = depths(R.M2, 0), k = d.findIndex((x) => x[0] === kind), p = d.filter((x) => x[0] === 'packer')[0]; near(assert, d[k][2] - d[k][1], L, t); assert.strictEqual(side === 'above' ? d[k][2] : d[k][1], side === 'above' ? p[1] : p[2], t); assert.ok(!R.M2.strings[0].rows[k].lenNom, t);
    })));
    assert.deepStrictEqual(depths(run(M, 'pup of 6 ft at 8000 ft').M2, 0)[1], ['pup', 8000, 8006]); assert.strictEqual(run(M, 'pup of 6 above the packer').ok, false, 'a length or a size: asked'); assert.strictEqual(run(M, 'pup 6 ft above the packer').ok, false, 'type2-11: a length or a distance: asked'); assert.deepStrictEqual(depths(run(M, 'pup 6 ft above the packer, length 10 ft').M2, 0).filter((x) => x[0] === 'pup')[0][2], 8394, 'a distance stays a distance');
    // casing and liner of one size
    [['9-5/8"', '7"', 8500, 11000], ['13-3/8"', '9-5/8"', 2800, 9000]].forEach(([host, z, a, b]) => {
      const W = seq(assert, [host + ' casing to ' + (a + 300) + ' ft', z + ' liner from ' + a + ' to ' + b + ' ft']), li = canon(W.strings[1]);
      [z + ' casing from surface to ' + a + ' ft', z + ' casing to ' + a + ' ft', z + ' casing to ' + (a - 500) + ' ft', z + ' casing from 0 to ' + b + ' ft'].forEach((t) => { const R = run(W, t); assert.ok(R.ok, t + said(R)); assert.strictEqual(R.M2.strings.length, 3, t); assert.strictEqual(canon(R.M2.strings[1]), li, t + ': the liner is as it was'); assert.strictEqual(R.M2.strings[2].top_ft, 0); });
      [z + ' casing to ' + (a + 550) + ' ft', z + ' casing from ' + (a - 100) + ' ft', z + ' casing shoe at ' + (b + 100) + ' ft'].forEach((t) => { const R = run(W, t); assert.strictEqual(R.ok, false, t); assert.strictEqual(R.errors[0].code, 'AMBIGUOUS'); const q = /To change it write: (.+?)\. For another string write: (.+)\.$/.exec(R.errors[0].text); assert.ok(q, R.errors[0].text); assert.strictEqual(run(W, q[1]).ok, true, q[1]); assert.strictEqual(run(W, q[2]).M2.strings.length, 3, q[2]); });
      assert.ok(run(W, z + ' liner to ' + (b + 200) + ' ft').ok); const both = run(W, z + ' casing to ' + a + ' ft').M2, R = run(both, z + ' casing to ' + (a - 100) + ' ft'); assert.ok(R.ok && canon(R.M2.strings[1]) === li && R.M2.strings.length === 3, 'with both there it is the casing');
    });
    const all = run(null, '9-5/8" 47 lb/ft casing to 9000 ft\n7" 29 lb/ft liner from 8500 to 11000 ft\n7" casing from surface to 8500 ft'); assert.ok(all.ok && all.M2.strings.length === 3, said(all));
    // shoes
    const S = seq(assert, ['9-5/8" 47 lb/ft casing to 8000 ft', 'float shoe at 7998 ft on 9-5/8 casing', '3-1/2" tubing to 7500 ft']), ref = canon(run(S, '9-5/8 shoe at 8100 ft').M2);
    ['casing shoe 9-5/8 at 8100 ft', 'shoe 9-5/8 at 8100 ft', 'casing shoe 9 5/8 at 8100 ft', 'casing shoe 244.5 mm at 8100 ft', 'production casing shoe 9-5/8 at 8100 ft', 'shoe of the 9-5/8 at 8100 ft', 'casing shoe 9-5/8 8100 ft'].forEach((t) => { const R = run(S, t); assert.ok(R.ok, t + said(R)); assert.strictEqual(canon(R.M2), ref, t); });
    ['float shoe at 8100 ft', 'guide shoe at 7900 ft on 9-5/8 casing'].forEach((t) => { const R = run(S, t); assert.ok(!R.ok && /has a shoe already/.test(said(R)), t + said(R)); const q = /To move it write: (.+?)\. To put another kind in its place write: (.+)\.$/.exec(R.errors[0].text); assert.ok(q); assert.ok(run(S, q[1]).ok, q[1] + said(run(S, q[1]))); assert.ok(run(S, q[2]).ok, q[2]); });
    const two = plain(S); two.strings[0].rows.push(Object.assign({}, two.strings[0].rows[1], { id: 'zz9' })); assert.ok(plain(eng().S.checks(two, null)).some((c) => c.code === 'FLOAT_POS' && /another shoe/.test(c.text)));
  } },
  { name: 'RX7 commands: names, drill pipe, millimetres, everyday lines, end items', wp: WP, opts: false, run(app, assert) {
    const A = seq(assert, ['9-5/8" 47 lb/ft casing to 8000 ft', 'tubing 3-1/2" 9.3 lb/ft to 7500 ft', 'packer at 7000 ft', 'nipple at 7100 ft']);
    // two layers on one line: asked, and the two lines offered read
    [0, 1].forEach((m) => ['formation Dover 9000, Calais 9500', 'formation tops: Dover 9000, Calais 9500', 'formation Dover 9000/Calais 9500', 'formation Dover (9000), Calais 9500 ft', 'formation Dover 9000 and Calais 9500 ft', 'formation Dover 9000 ft, Calais 9500 ft', 'mark Dover 9000 Calais 9500', 'formation Dover 9000 Calais at 9500'].forEach((t) => { const R = run(A, t, m); assert.ok(!R.ok && R.errors[0].code === 'AMBIGUOUS', t + said(R)); const q = /For two \w+ write: (.+?)\.(?: If|$)/.exec(R.errors[0].text); assert.ok(q, R.errors[0].text); const Q = run(A, q[1], m), L = /^mark/.test(t) ? Q.M2.marks : Q.M2.forms; assert.deepStrictEqual(L.map((x) => x.name), ['Dover', 'Calais'], q[1]); }));
    const lg = said(run(A, 'formation Upper Dover sandstone member 9000 ft, Lower Calais limestone and shale member 9500 ft')), lq = /For two formations write: (.+)\.$/.exec(lg); assert.ok(lq && lg.length < 299, lg); assert.strictEqual(run(A, lq[1]).M2.forms.length, 2, 'long names: the lines offered are whole');
    ['formation Tuff base at 9500 ft', 'formation Tuff extends from 9450 to 9500 ft', 'formation Tuff about 9450 ft', 'formation Tuff starting at 9450 ft', 'mark Contact near 9450 ft'].forEach((t) => assert.strictEqual(run(A, t).errors[0].code, 'AMBIGUOUS', t));
    [['formation Tuff top at 9450 ft', 'Tuff'], ['formation Tuff: 9450 ft', 'Tuff'], ['formation tops: Sand A 9450 ft', 'Sand A'], ['formation top Dover 9000 ft', 'Dover'], ['formation Dover sand top 2990 m', 'Dover sand'], ['formation Top shale at 3000 ft', 'Top shale'], ['formation "Dover top" at 3000 ft', 'Dover top']].forEach(([t, n]) => { const R = run(A, t); assert.ok(R.ok, t + said(R)); assert.strictEqual(R.M2.forms[0].name, n, t); });
    // such names, stored before or typed in quote marks, are described so that they read back
    ['top Dover', 'tops: A', 'Dover top', 'Tuff:', 'Dover base', 'Top shale', 'Dover 9000, Calais'].forEach((n) => { const S = eng().S, M = plain(S.op.addMark(S.op.addForm(S.blank(), { name: n, top_ft: 3000 }).M, { name: n, md_ft: 3100 }).M), R = run(null, plain(eng().C.describe(M, {})).text); assert.ok(R.ok, n + said(R)); assert.deepStrictEqual([R.M2.forms[0].name, R.M2.marks[0].name], [n, n]); });
    // drill pipe
    ['drill pipe 3-1/2 13.3 lb/ft to 7500 ft', 'work string 3-1/2 13.3 lb/ft drill pipe to 7500 ft', '3-1/2" 13.3 lb/ft drill pipe to 7500 ft', 'work string 3-1/2 13.3 lb/ft to 7500 ft', 'run drill pipe 3-1/2" 13.3 lb/ft to 7500 ft'].forEach((t) => { const R = run(null, t); assert.ok(R.ok, t + said(R)); const s = R.M2.strings[0]; assert.deepStrictEqual([s.kind, s.pipe.kind, s.rows[0].kind, s.rows[0].od_in], ['work', 'dp', 'dp', 3.5], t); assert.ok(s.rows[0].id_in > 0, t + ': its bore from the drill pipe table'); });
    const hint = /To draw a string of drill pipe say: (.+?)\. To add/.exec(said(run(null, 'drill pipe of some kind')))[1]; assert.strictEqual(run(null, hint).M2.strings[0].rows[0].kind, 'dp', hint);
    // whole millimetres and kg/m
    [['178 mm casing 43 kg/m to 2500 m', 7, 29], ['89 mm tubing 13.8 kg/m to 2000 m', 3.5, 9.3], ['340 mm casing to 600 m', 13.375, null], ['244.5 mm casing 69.9 kg/m to 2000 m', 9.625, 47]].forEach(([t, od, wt]) => { const R = run(null, t, 1), p = R.M2.strings[0].pipe; near(assert, p.od_in, od, t); if (wt) { near(assert, p.wt_ppf, wt, t); assert.ok(p.id_in > 0, t); } if (od !== 9.625) assert.ok(/was read as/.test(said(R)), t); });
    // everyday lines
    const same = (a, b) => { const R = run(A, a), Q = run(A, b); assert.ok(R.ok, a + ': ' + said(R)); assert.ok(Q.ok, b + said(Q)); assert.strictEqual(canon(R.M2), canon(Q.M2), a); };
    [['delete nipple at 7,100 ft', 'delete nipple at 7100 ft'], ['set the toc of the 9 5/8 casing to 6000 ft', 'cement top 6000 ft on 9-5/8 casing'], ['delete the 9 5/8 casing', 'delete the 9-5/8 casing'], ['13-3/8" casing: 0 - 2000 ft', '13-3/8" casing from 0 to 2000 ft'], ['packer at 7210 ft RKB', 'packer at 7210 ft'], ['sleeve from 6010 to 6018 ft', 'sleeve at 6010 ft, length 8 ft'], ['9-5/8 casing cemented to surface', 'cement top surface on 9-5/8 casing'], ['- nipple at 6100 ft', 'nipple at 6100 ft'], ['1. nipple at 6100 ft', 'nipple at 6100 ft'], ['add a mule shoe', 'mule shoe at the end'], ['bull plug', 'bull plug at the end']].forEach((x) => same(x[0], x[1]));
    assert.ok(/"EUE".*connection EUE/.test(said(run(A, 'tubing 3 1/2" 9.3# L80 EUE to 10,450 ft')))); assert.ok(/nipple at 8300 ft; sleeve at 8350 ft/.test(said(run(A, 'nipple at 8300 ft and sleeve at 8350 ft'))));
    const mv = /between: (.+?)\. Rows/.exec(said(run(A, 'move packer and nipple 10 ft down')))[1]; assert.strictEqual(mv, 'move the packer down 10 ft; move the nipple down 10 ft'); assert.ok(run(A, mv).ok, mv);
    assert.ok(/at 0"/.test(said(run(A, 'add a tubing hanger')))); [0, 1].forEach((m) => { const t = said(run(A, 'add a sleeve', m)); assert.ok(m ? / at 2500 m"/.test(t) : / at 8000 ft"/.test(t), t); });
    assert.ok(/RKB/.test(said(run(Object.assign({}, A, { ref: Object.assign({}, A.ref, { datum: 'GL' }) }), 'packer at 7210 ft RKB'))), 'another datum: asked');
  } },
  { name: 'RX8 the page: casing tallies, another size, tops, assembly, change list', wp: WP, run(app, assert) {
    open(app); const C = app.win.WTS_schem_cmd, pg = P(app), T = app.win.WTS_schem_ext.tally.test, L = 'Item\tLength ft\n', CAS = L + 'Casing 9-5/8" 47# L80\t39.8\nCasing 9-5/8" 47# L80\t40.1\nFloat collar\t1.5\nCasing 9-5/8" 47# L80\t5040\nFloat shoe\t1.8';
    const start = (t, i) => { pg.load(t ? plain(C.plan(null, t, {}).M2) : null, 't'); app.flush(10); const c = pg.model() ? pg.model().strings : []; if (c.length) pg.api().setSid(c[i || 0].id); app.flush(5); }, paste = (t) => { pg.api().open('tallypaste', {}); app.flush(5); put(app, 'p.text', t); };
    [['13-3/8" 68 lb/ft casing to 2000 ft', 0], ['', 0], ['3-1/2" tubing to 5000 ft', 0]].forEach(([t]) => { start(t); const had = t ? canon(pg.model().strings) : '[]'; paste(CAS); assert.strictEqual(T.pasteNow().mode, 'newcas', t); press(app, dlg(app), 'ptgo'); const M = plain(pg.model()), s = M.strings.filter((x) => x.name === '9-5/8" casing')[0]; assert.strictEqual(canon(M.strings.filter((x) => x !== s)), had, t + ': what was there is as it was'); assert.deepStrictEqual([s.role, s.kind, s.name, s.pipe.od_in, s.rows[s.rows.length - 1].kind], ['casing', 'production', '9-5/8" casing', 9.625, 'shoe'], t); });
    // the same size: its rows are replaced; another size chosen by hand: two presses
    start('9-5/8" 47 lb/ft casing to 5000 ft'); paste(CAS); assert.strictEqual(T.pasteNow().mode, 'replace'); assert.strictEqual(T.pasteNow().size, false); pg.api().close();
    start('13-3/8" 68 lb/ft casing to 2000 ft'); const had = canon(pg.model().strings); paste(CAS); put(app, 'p.mode', 'replace'); assert.ok(/pasted pipe is 9-5\/8" and 13-3\/8" casing is 13-3\/8"/.test(dlg(app).textContent), dlg(app).textContent.slice(-700)); press(app, dlg(app), 'ptgo'); assert.strictEqual(canon(pg.model().strings), had); assert.ok(/Press again to replace/.test(dlg(app).textContent)); pg.api().close();
    // a liner starts at the depth its tally gives; the same size twice is said
    start('9-5/8" 47 lb/ft casing to 9000 ft'); paste('Item\tTop\tBottom\nLiner 7" 29#\t8500\t11000\nFloat shoe\t11000\t11002'); assert.strictEqual(dlg(app).querySelectorAll('.wsb-v-ok').length, 0); assert.ok(/Lengths are in feet.*: correct/.test(dlg(app).querySelector('[data-act="ptgo"]').textContent)); press(app, dlg(app), 'ptgo'); press(app, dlg(app), 'ptgo'); let s = plain(pg.model()).strings[1]; assert.deepStrictEqual([s.kind, s.top_ft, s.role], ['liner', 8500, 'casing']);
    start('9-5/8" casing to 5000 ft\n3-1/2" tubing to 4900 ft', 1); paste(CAS); assert.ok(/is in the well already with this size/.test(dlg(app).textContent)); pg.api().close();
    // depths that do not fit the lengths: no green line
    start(''); paste('Item\tLength\tBottom\nTubing\t1000\t1000\nPacker\t6\t3006\nTubing\t30\t3036'); assert.ok(/do not fit the lengths/.test(dlg(app).textContent)); assert.strictEqual(dlg(app).querySelectorAll('.wsb-v-ok').length, 0); pg.api().close();
    // the tops dialog says what each column was read as, with the line of a problem
    start('9-5/8" casing to 5000 ft'); const W = app.win.WTS_schem_ext.well.test; pg.api().open('well', { sec: 'forms' }); app.flush(5); if (!dlg(app).querySelector('[data-k="fp.text"]')) press(app, dlg(app), 'ftoggle');
    put(app, 'fp.text', 'No.\tName\tTVD (ft)\tMD (ft)\n1\tBase Chalk\t4100\t4450'); let t = dlg(app).textContent; assert.ok(/Name as the name, MD \(ft\) as the top/.test(t), t.slice(0, 900)); assert.ok(/TVD \(ft\)" was left out|TVD \(ft\)\u2033? ?.? was left out/.test(t) || /was left out/.test(t)); press(app, dlg(app), 'ftadd'); assert.deepStrictEqual(plain(pg.model().forms).map((f) => [f.name, f.top_ft, f.bot_ft]), [['Base Chalk', 4450, null]]); assert.ok(W.state);
    // true vertical depths alone: refused without a survey, turned into measured depths on a well that has one
    pg.api().open('well', { sec: 'forms' }); app.flush(5); if (!dlg(app).querySelector('[data-k="fp.text"]')) press(app, dlg(app), 'ftoggle'); put(app, 'fp.text', 'Formation\tTop TVD (ft)\nDeep\t7000'); t = dlg(app).textContent; assert.ok(/has no survey/.test(t) && !/with the survey of this well/.test(t), t.slice(-600)); assert.ok(/disabled/.test(dlg(app).querySelector('[data-act="ftadd"]').outerHTML.split(">")[0]));
    const D4 = plain(app.win.WTS_schem_lib.SAMPLES.d4.build()); D4.forms = []; pg.load(D4, 't'); app.flush(10); pg.api().open('well', { sec: 'forms' }); app.flush(5); if (!dlg(app).querySelector('[data-k="fp.text"]')) press(app, dlg(app), 'ftoggle'); put(app, 'fp.text', 'Formation\tTop TVD (ft)\nDeep\t7000'); assert.ok(/with the survey of this well/.test(dlg(app).textContent), dlg(app).textContent.slice(-600)); press(app, dlg(app), 'ftadd'); const dp = pg.model().forms[0]; assert.ok(dp.top_ft > 7001, 'deeper along the hole: ' + dp.top_ft); near(assert, app.win.WTS_schem.ctxOf(pg.model()).tvdAt(dp.top_ft), 7000, 'its true vertical depth', 0.01);
    // an assembly is the rows that are selected now, and has no gap
    start('9-5/8" casing to 8000 ft\n3-1/2" tubing to 7500 ft\nnipple at 4000 ft\npacker at 7000 ft\nnipple at 7100 ft', 1); const tub = () => pg.model().strings[1], id = (k) => tub().rows[k].id, kinds = tub().rows.map((r) => r.kind).join(' '); assert.strictEqual(kinds, 'tubing nipple tubing packer tubing nipple tubing');
    pg.api().select([id(1), id(3), id(4), id(5)]); app.flush(5); assert.ok(app.win.WTS_schem_ext.row.actions(pg.api(), 'rowasm')); app.flush(5); assert.ok(/must follow each other/.test(dlg(app).textContent), dlg(app).textContent); put(app, 'asmname', 'Tail'); press(app, dlg(app), 'asmkeep'); assert.ok(/without a gap/.test(dlg(app).textContent) && pg.state().dialog, 'nothing is kept');
    pg.api().select([id(3), id(4), id(5)]); app.flush(5); assert.ok(/3 rows/.test(dlg(app).textContent) && !/must follow/.test(dlg(app).textContent), dlg(app).textContent); assert.strictEqual(dlg(app).querySelector('[data-k="asmname"]').value, 'Tail', 'the name typed stays'); press(app, dlg(app), 'asmkeep'); assert.strictEqual(pg.state().dialog, null); assert.ok(/is kept/.test(pg.state().message.text));
    // the change list: depth reference and total depth first, with both values; a new string is one line; nothing is hidden for good
    const S = app.win.WTS_schem, H = app.win.WTS_schem_sheet, F = app.win.WTS_schem_fmt; let M = S.rev.issue(plain(app.win.WTS_schem_lib.SAMPLES.a1.build()), { date: '2026-12-01' }).M;
    for (let i = 0; i < 14; i++) M = S.op.addMark(M, { name: 'M' + i, md_ft: 1000 + i }).M; for (let i = 0; i < 14; i++) M = S.op.addForm(M, { name: 'F' + i, top_ft: 1000 + 10 * i }).M; M = S.op.setRef(M, { elev_ft: 90 }).M; M = S.op.setOpenHole(M, { dia_in: M.openHole ? M.openHole.dia_in : null, td_ft: 19000 }).M; M = plain(C.plan(M, 'velocity string 1.9 from 500 ft to 6000 ft', {}).M2 || M);
    const c = plain(H.changes(M)), txt = c.items.map((i) => H.changeText(i, F)); assert.ok(txt.slice(0, 2).some((x) => /^Depth reference changed from .+ to .+90\.00 ft/.test(x)), txt.slice(0, 3)); assert.ok(txt.slice(0, 2).some((x) => /^(?:Total depth changed from .+ to 19,000\.00 ft|Added open hole to 19,000\.00 ft)/.test(x)), txt.slice(0, 3)); assert.strictEqual(txt.filter((x) => /string/i.test(x)).length, 1, txt.join('\n')); assert.ok(/with \d+ rows?$/.test(txt.filter((x) => /string/i.test(x))[0]));
    const wb = JSON.stringify(plain(app.win.WTS_schem_io.book(M, S.ctxOf(M), {}))); txt.forEach((x) => assert.ok(wb.includes(JSON.stringify(x).slice(1, -1)), x));
    pg.load(M, 't'); app.flush(10); pg.api().setView('sheet'); app.flush(20); const V = app.el('wsb_root').textContent; assert.ok(/Show all: \d+ more/.test(V)); txt.forEach((x) => assert.ok(V.includes(x), x));
  } },
  { name: 'RX9 Well Performance: a joint overlap is one tapered tubing, there and back', wp: WP, run(app, assert) {
    const S = app.win.WTS_schem, W = app.win.WTS_wp_model, tb = (od, id, a, b) => ({ kind: 'tubing', od, id, topMd: a, botMd: b }), cas = { kind: 'casing', od: 9.625, id: 8.681, topMd: 0, botMd: 12000 };
    const imp = (rows) => { W.write({ strings: rows }); const r = S.wp.importFrom(S.blank(), W.read()); assert.ok(r.ok, JSON.stringify(plain(r.error))); return plain(r); }, tubs = (M) => M.strings.filter((s) => s.role === 'tubing');
    [0, 0.4, 1, 10, 30, 60].forEach((lap) => {
      let r = imp([cas, tb(3.5, 2.992, 0, 5000 + lap), tb(2.875, 2.441, 5000, 9850)]), t = tubs(r.M); assert.strictEqual(t.length, 1, 'lap ' + lap); assert.deepStrictEqual(t[0].rows.filter((x) => x.od_in).map((x) => x.od_in), [3.5, 2.875]); near(assert, t[0].rows[0].len_ft, 5000 + lap, 'lap ' + lap, 1.01); near(assert, S.depths(r.M).byString[t[0].id].bot, 9850, 'its end'); assert.strictEqual(/overlap of two tubing sections was taken out/.test(r.notes[0].text), lap > 0.5, 'said');
      assert.ok(!t.some((s) => s.in));
      const back = plain(S.wp.exportTo(r.M)); assert.ok(back.ok, JSON.stringify(back)); const rows = back.patch.strings.filter((x) => x.kind === 'tubing').map((x) => [x.od, x.topMd, x.botMd]); assert.strictEqual(rows.length, 2); near(assert, rows[1][1], rows[0][2], 'no overlap any more'); near(assert, rows[0][2], 5000 + lap, 'the same well', 0.5); assert.strictEqual(rows[1][2], 9850);
      assert.deepStrictEqual(plain(app.win.WTS_wp_well.innerTubing(back.patch.strings)), []); W.write({ strings: back.patch.strings }); const again = plain(S.wp.importFrom(S.blank(), W.read())); assert.ok(again.ok); assert.strictEqual(canon(tubs(again.M).map((s) => s.rows.map((x) => [x.kind, x.od_in, Math.round(x.len_ft * 100)]))), canon(t.map((s) => s.rows.map((x) => [x.kind, x.od_in, Math.round(x.len_ft * 100)]))), 'there and back, lap ' + lap);
    });
    let t = tubs(imp([cas, tb(4.5, 3.958, 0, 3010), tb(3.5, 2.992, 3000, 7030), tb(2.875, 2.441, 7000, 9850)]).M); assert.deepStrictEqual(t.map((s) => s.rows.filter((x) => x.od_in).map((x) => x.od_in)), [[4.5, 3.5, 2.875]], 'three sizes');
    t = tubs(imp([cas, tb(3.5, 2.992, 0, 9850), tb(1.9, 1.61, 0, 5001), tb(1.66, 1.38, 5000, 9800)]).M); assert.strictEqual(t.length, 2); assert.strictEqual(t[1].in, t[0].id, 'inside the tubing'); assert.deepStrictEqual(t[1].rows.filter((x) => x.od_in).map((x) => x.od_in), [1.9, 1.66], 'a tapered inner string is one');
    t = tubs(imp([cas, tb(3.5, 2.992, 0, 9850), tb(1.9, 1.61, 400, 9800)]).M); assert.strictEqual(t[1].in, t[0].id, 'a velocity string stays one');
  } },
  { name: 'RX10 True view names in depth order; the notes of Casing & Integrity', wp: WP, run(app, assert) {
    const D = app.win.WTS_schem_draw, S = app.win.WTS_schem, L = app.win.WTS_schem_lib; let seen = 0;
    Object.keys(L.SAMPLES).forEach((k) => { const M = plain(L.SAMPLES[k].build()), forms = M.forms.slice().sort((a, b) => a.top_ft - b.top_ft); [[1100, 620], [1100, 1250], [900, 560], [760, 700], [1500, 850], [390, 640]].forEach(([w, h]) => {
      const r = D.trueView(M, S.ctxOf(M), { width: w, height: h, theme: 'dark' }), ys = forms.map((f) => { const m = new RegExp('<text x="[^"]+" y="([\\d.]+)"[^>]*font-style="italic"[^>]*>' + f.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '<').exec(r.svg); return m ? +m[1] : null; }).filter((y) => y !== null); seen += ys.length; ys.forEach((y, i) => { if (i) assert.ok(y >= ys[i - 1] - 0.11, k + ' ' + w + 'x' + h + ': ' + ys); }); }); });
    assert.ok(seen > 40, 'names seen ' + seen);
    // an inner string does not push the line about the outer casing out of the notes: the gas example, without and with a velocity string
    const W = app.win.WTS_wp_model, go = (p) => { const b = app.find('.nav-btn[data-p="' + p + '"]'); app.click(b); app.flush(400); }, OUTER = 'Outer casing strings are rated, not loaded', text = () => { go('integrity'); const e = app.el('ig_res'); return e.textContent; };
    go('wellperf'); app.click(app.win.document.querySelector('[data-act="example"][data-ex="gas"]')); app.flush(600); assert.ok(text().includes(OUTER), 'the line is there without the inner string');
    const strs = plain(W.read().well ? W.read().well.strings : W.read().strings); W.write({ strings: strs.concat([{ kind: 'tubing', od: 1.9, id: 1.61, topMd: 400, botMd: 9800 }]) }); go('schematic'); const b = text(); assert.ok(b.includes('The inner string is not load-checked') && b.includes(OUTER), b.slice(-1500));
  } },
];
