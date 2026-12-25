// Release 6.0 — rule R-CLOSED of the Well Schematic Builder (docs/WELL-SCHEMATIC-PLAN.md section 17.9): for any typed line or pasted table the stored well is what
// the text says, or the page asks, refuses, or marks the doubtful reading for a confirming press.
//   CL1  typed lines: a fixed slice of the seeded generator (_schem-gen-lines.js): nothing stored wrong in silence, and the clear lines still read in one go
//   CL2  tables: a fixed slice of the seeded generator (_schem-gen-tables.js): nothing wrong or dropped in silence, or with a grey note only
//   CL3  the ledger: lines that are refused because a number, a unit, a word or a name does not agree with the well they would make
//   CL4  the ledger: ordinary lines that go in one go
//   CL5  what the page writes itself is read without a question: the copied tally, the CSV, and the text placeholders with their units
//   CL6  the dialogs: how each column was read, a choice by hand, the assumption on the button, green only without one
//   CL7  the readers: alignment with blank cells, units, sizes in names, checks of the numbers against each other
//   CL8  the judges: a changed well and an assumption that the page does not name are found
//   CL9  the ledger: where a text, a target and a new item come from (a command inside a name, a second item beside one that is there)
//   CL10 the table readers: what is left out, which of two columns counts and the order of the rows are asked
//   CL11 a meaning that is chosen by hand is used or refused, never dropped; the kinds picked by hand decide what string it is
//   CL13 the table generator with a forced kind: no case throws and the kind holds; a case without one is the text it always was
//   CL12 put / set / place / install beside an item that is there, a decimal behind an item name, more headings, feet and inches in one cell (read in the tables since 6.2)
// More cases: node prism-build/tests/_schem-gen-lines-run.js --n 48000 --seed <far away>, node prism-build/tests/_schem-gen-tables-run.js --n 5000 --seed <far away>
'use strict';
const UI = require('./_schem-ui.js');      // where the tools stand since 6.4
const L = require('./_schem-gen-lines.js'), T = require('./_schem-gen-tables.js'), env = require('./_schem-env.js');
const { plain } = env, WP = 'WSB-CLOSED', FT = 0.3048;
let E = null; const eng = () => E || (E = L.engines());
const run = (well, text, metric) => { const X = eng().of(!!metric), M = plain(X.wells[well]), s = M.strings.filter((x) => x.role === 'tubing')[0]; return plain(X.C.plan(M, text, { model: M, metric: !!metric, sid: s ? s.id : null, sel: [], ctx: X.S.ctxOf(M), fmt: X.F, mode: 'fit', pageCmds: [] })); };
const said = (R) => R.lines.map((l) => l.text).join('\n');
const C = (m) => eng().of(!!m).C, table = (t, o) => plain(C(o && o.metric).readTable(t, Object.assign({ metric: false }, o || {})));
const P = (app) => app.win.WTS_schem_page, dlg = UI.dlg;
const open = (app) => { app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); };
const btn = (app, n) => dlg(app).querySelector('[data-act="' + n + '"]'), press = (app, n) => { app.click(btn(app, n)); app.flush(10); };
const field = (app, k) => Array.from(dlg(app).querySelectorAll('[data-k]')).filter((x) => x.getAttribute('data-k') === k)[0];
const put = (app, k, v) => { const e = field(app, k); if (!e) throw new Error('no field ' + k); if (String(e.tagName).toUpperCase() === 'SELECT') app.select(e, v); else app.input(e, v); app.flush(10); };
const green = (app) => dlg(app).querySelectorAll('.wsb-v-ok').length;

module.exports = [
  { name: 'CL13 the table generator: seeds 1 to 300 of every forced kind are made; without a kind the texts are those of 6.0', wp: 'V61-W0', opts: false, run(app, assert) {
    ['tally', 'survey', 'tops', 'joints', 'prog', 'stack'].forEach((k) => { for (let s = 1; s <= 300; s++) { const c = T.make(s, { kind: k }); assert.ok(c.kind === k && c.f.kind === k && c.text.length > 0 && !/undefined|NaN/.test(c.text), k + ' ' + s); } });
    // recorded with the generator of 939d766: seed, line end, text, line end
    const h = require('crypto').createHash('sha256'); [[1, 5000], [5000001, 5000130]].forEach(([a, b]) => { for (let s = a; s <= b; s++) h.update(s + '\n' + T.make(s).text + '\n'); });
    assert.strictEqual(h.digest('hex'), '4d01329a82d3c681985fbd00133220325d32e1aab9cb1b63448307b5804336be');
  } },
  { name: 'CL1 typed lines, seeds 5000001 to 5003200: nothing stored wrong in silence; the clear lines read in one go', wp: WP, opts: false, run(app, assert) {
    const n = { right: 0, refused: 0, asked: 0, warned: 0 }, bad = []; let plainN = 0, plainOk = 0;
    for (let i = 0; i < 3200; i++) { const c = L.make(5000001 + i), J = L.judge(eng(), c); n[J.verdict]++; if (J.verdict === 'silent') bad.push(c.seed + ' ' + JSON.stringify(c.text)); if (c.plain && !c.refuse) { plainN++; if (J.verdict === 'right') plainOk++; } }
    assert.deepStrictEqual(bad, []); assert.ok(n.right > 900, 'lines that read: ' + n.right); assert.ok(plainOk / plainN > 0.85, 'clear lines in one go: ' + plainOk + ' of ' + plainN);
  } },
  { name: 'CL2 tables, seeds 5000001 to 5000130: nothing wrong or dropped without a line that has to be confirmed', wp: WP, run(app, assert) {
    const bad = [], n = {}; for (let i = 0; i < 130; i++) { const c = T.make(5000001 + i), r = T.judge(app, c); n[r.outcome] = (n[r.outcome] || 0) + 1; if (/silent|dropped|noted/.test(r.outcome)) bad.push(c.seed + ' ' + c.kind + ' ' + r.outcome + ' ' + JSON.stringify(r.diffs[0])); if (r.outcome === 'warned') assert.ok(r.asked.length, c.seed + ': a doubtful reading is confirmed by a press'); }
    assert.deepStrictEqual(bad, []); assert.ok(n.right >= 75, 'tables that read: ' + JSON.stringify(n));
  } },
  { name: 'CL3 the ledger refuses a line whose numbers, units, words or names do not agree with the well it would make', wp: WP, opts: false, run(app, assert) {
    [['10229.5ft cement retainer', /as a depth, and nothing would stand there/], ['2638m permanent bridge plug', /as a depth/], ['nipple at 7032.0 ft?', /question mark/], ['profile nipple at 5790.5 feet below the sleeve', /the depth, or the distance/],
     ['Sliding sleeve from 2,256 to 2,390 meters', /one at .* already|item .* long|nothing would stand there/], ['bottom of no-go nipple at 6250 ft', /placed by its top/], ['middle of production packer at 1140 ft', /placed by its top|did not use|is not/i], ['Nipple at 6046 ft called Set 1', /Is the name "Set 1"/],
     ['9-5/8 csaing set at 2735m', /Did you mean casing/], ['packer at 8000 mDRKB', /in metres\?/], ['change the tubing grade to P110 after', /A grade is one word/], ['packer at 7000 ft x9', /did not use|did not understand|not used/i],
     ['top of ret packer at 5270ft', /or the equipment|There is no/], ['top of BP at 8700 ft', /or the equipment/], ['Top of cemment at 340 m', /or the equipment/], ['formation Chalk 1 410-1 481', /more than one number|thousands mark/], ['formation top Chalk 5090. mark DV point at 5921', /holds a depth|more than a name/],
     ['mark Window name Packer 2', /name/], ['mark Packer test depth at 1730 m', /depth/], ['Formation Lower sand beow 6,580 ft', /belong to the depth|Say where the formation starts/], ['formation formation Chalk at 5000 ft', /stands twice/], ['top Cap shale 2490 m', /already/], ['mark Window at 2000 ft', /already/],
     ['formation Chalk at 5000 ft never', /./]].forEach(([t, re]) => { const R = run('typ', t); assert.ok(!R.ok && R.M2 === null && re.test(said(R)), t + ': ' + said(R)); });
    // the depths of one entry in one unit
    let R = run('empty', '9-5/8 casing to 2700\n3-1/2 tubing to 2300\npacker at 2200 m'); assert.ok(!R.ok && /Write the unit behind each depth/.test(said(R)), said(R)); ['packer at 1724, length 2 m', 'packer at 2100 m, length 3', 'fish at 3160\nformation Lower sand at 1873 m'].forEach((t) => { const Q = run('typ', t); assert.ok(!Q.ok && /Write the unit behind each depth/.test(said(Q)), t + ': ' + said(Q)); }); assert.ok(run('empty', '9-5/8 casing to 2700 m\n3-1/2 tubing to 2300 m\npacker at 2200 m').ok);
    R = run('empty', '5-1/2" production casing set at 2570, cemented back to 1650 m'); assert.ok(!R.ok && /"2570" has no unit/.test(said(R)), said(R)); assert.ok(run('empty', '5-1/2" production casing set at 2570 m, cemented back to 1650 m').ok);
    { const S = run('typ', 'packer at 2100 m, id 2.313', true); assert.ok(!S.ok && /in inches or in millimetres/.test(said(S)), said(S)); }
    R = run('typ', 'add permanent packer at 1657 m\ntop of perm packer at 1510 m'); assert.ok(!R.ok && /gives its depth again/.test(said(R)), said(R)); assert.ok(run('typ', 'add permanent packer at 1657 m\nmove the permanent packer to 1510 m').ok);
    // a line that the page offers is one that it would accept: no equipment as a name
    R = run('typ', 'squeezed perforations 8594 to 8634'); assert.ok(R.ok && plain(R.M2.perfs).some((x) => x.top_ft === 8594 && x.bot_ft === 8634 && x.status === 'squeezed'), said(R)); assert.ok(!/formation (?:squeezed|formation)/.test(said(run('typ', 'squeezed perforations from here'))));
    // the message says what it is about, in plain words
    R = run('typ', 'packer at 7000 ft sideways'); assert.ok(!R.ok && /"sideways"/.test(said(R)) && !/NaN|undefined/.test(said(R)), said(R));
  } },
  { name: 'CL4 the ledger lets ordinary lines go in one go, in both unit systems', wp: WP, opts: false, run(app, assert) {
    const F = ['packer at 7000 ft', 'nipple 30 ft above the packer', '- packer at 7000 ft', 'move the packer to 7400 ft', 'move the packer up 10 ft', 'raise the packer 10 ft', 'delete the packer', 'delete 13-3/8" casing', 'tubing to 8200 ft', '20" casing at 300 ft in 26" hole', '9-5/8 casing cemented to 3000 ft', 'perforate 8,570ft-8,627ft', 'perfs 8400 - 8420 ft, 6 spf',
      'formation Lower sand from 5000 ft to 5200 ft', 'mark KOP: 3,130 ft', 'formation Sand 3 at 5000 ft'.replace('Sand 3', '"Sand 3"'), 'packer A at 6000 ft', 'packer #2 at 6100 ft', 'add 3 joints of 31 ft', 'bridge plug at 8600 ft', 'TOC = 5,220 ft', 'set cement plug 8720ft - 8770ft', 'sleeve at 6,970 ftKB', 'ret packer at 6500 ft', 'downhole safety valve at 450 ft',
      'packer at 7000 ft, length 5 ft, id 2.75 in', 'set length of the packer to 8 ft', 'rename the packer to Upper packer', 'change the top of Cap shale to 7900 ft', 'title Well A-12', 'datum rkb 25 m', 'tubing hanger at surface', '10 ft pup joint at 6000 ft', '6 ft pup above the packer'];
    F.forEach((t) => { const R = run('typ', t); assert.ok(R.ok && !R.ask, t + ': ' + said(R)); });
    ['packer at 2100 m', 'nipple 10 m above the packer', 'velocity string 1.9" from 100 m to 2100 m', 'perforate 2560 to 2580 m', 'formation Lower sand at 1500 m', 'packer at 750 mMD', 'packer at 2100 m, rating 34500 kPa'].forEach((t) => { const R = run('typ', t, true); assert.ok(R.ok && !R.ask, t + ': ' + said(R)); });
    // names without a colon or a comma at their end
    assert.strictEqual(run('typ', 'mark End of build: 3,130 ft').M2.marks.slice(-1)[0].name, 'End of build'); assert.ok(run('typ', 'formation Anhydrite, 5050 ft to 5100 ft').M2.forms.some((x) => x.name === 'Anhydrite'));
  } },
  { name: 'CL5 what the page writes is read without a question: the copied tally and the CSV of every sample', wp: WP, run(app, assert) {
    open(app); const W = app.win, S = W.WTS_schem, K = W.WTS_schem_lib.SAMPLES; let n = 0;
    [false, true].forEach((m) => { W.WTS_units.setSystem(m ? 'metric' : 'imperial'); app.flush(20); Object.keys(K).forEach((k) => { const M = K[k].build(), c = S.ctxOf(M); P(app).load(M, 't'); app.flush(5);
      M.strings.forEach((s) => { const a = P(app).api(), F = a.fmt, R = plain(W.WTS_schem_cmd.readTable(W.WTS_schem_ext.tally.test.tsv(a, s.id), { metric: m, fmt: F, start_ft: s.top_ft })); assert.ok(R.ok && !R.doubts.length, k + ' ' + s.name + ': ' + JSON.stringify([R.issues, R.doubts]).slice(0, 500));
        const csv = W.WTS_schem_io.csv(M, c, {}), Q = plain(W.WTS_schem_cmd.readTable(csv, { metric: m, fmt: F, string: s.name, start_ft: s.top_ft })); assert.ok(Q.ok && !Q.doubts.length, k + ' CSV ' + s.name + ': ' + JSON.stringify([Q.issues, Q.doubts]).slice(0, 500)); assert.strictEqual(Q.rows.length, s.rows.length); n++; }); }); });
    W.WTS_units.setSystem('imperial'); app.flush(20); assert.ok(n > 40);
  } },
  { name: 'CL6 the dialogs: how each column was read, a choice by hand, the assumption on the button', wp: WP, run(app, assert) {
    open(app); const pg = P(app), start = () => { pg.load(null, 't'); app.flush(10); pg.api().open('tallypaste', {}); app.flush(5); }, rows = () => Array.from(dlg(app).querySelectorAll('.wsb-rd tbody tr')).map((r) => Array.from(r.querySelectorAll('td')).map((d) => d.textContent));
    // every column with a heading and a unit: green at once, one press
    start(); put(app, 'p.text', 'Item\tOD (in)\tID (in)\tWeight (lb/ft)\tLength (ft)\nTubing hanger\t10.8\t2.992\t\t1.2\nTubing\t3.5\t2.992\t9.3\t7000\nPacker\t5.95\t2.992\t\t6'); assert.strictEqual(green(app), 1); assert.strictEqual(btn(app, 'ptgo').textContent, 'Make the string');
    assert.strictEqual(rows().length, 5); assert.deepStrictEqual([rows()[4][0], rows()[4][3], rows()[4][4], rows()[4][5]], ['Length (ft)', 'the heading', '1.2', '6']); assert.strictEqual(field(app, 'p.col.5').value, 'len'); press(app, 'ptgo'); assert.strictEqual(pg.model().strings.length, 1);
    // no unit: the button says what was taken; the first press only confirms
    start(); put(app, 'p.text', 'Item\tOD\tLength\nTubing\t3.5\t7000\nPacker\t5.95\t6'); assert.strictEqual(green(app), 0); assert.strictEqual(btn(app, 'ptgo').textContent, 'Lengths are in feet; sizes are in inches: correct'); assert.ok(rows()[2][3] === 'not given: assumed'); press(app, 'ptgo'); assert.ok(!pg.model() && green(app) === 1); press(app, 'ptgo'); assert.strictEqual(pg.model().strings[0].rows[0].len_ft, 7000);
    // another text takes the confirmation back
    start(); put(app, 'p.text', 'Item\tLength\nTubing 3-1/2" 9.3#\t7000'); press(app, 'ptgo'); put(app, 'p.text', 'Item\tLength\nTubing 3-1/2" 9.3#\t2100'); assert.ok(/: correct$/.test(btn(app, 'ptgo').textContent));
    // the unit chosen here is no assumption
    put(app, 'p.cu.2', 'm'); assert.strictEqual(green(app), 1); assert.strictEqual(rows()[1][3], 'chosen here'); press(app, 'ptgo'); assert.ok(Math.abs(pg.model().strings[0].rows[0].len_ft - 2100 / FT) < 1e-6);
    // a heading that is not known: named, never dropped in grey; the meaning can be given by hand
    start(); put(app, 'p.text', 'Item\tQuux\tLength (ft)\nTubing 3-1/2" 9.3#\t3.4\t7000'); assert.strictEqual(green(app), 0); assert.ok(/The column .Quux. was left out: its heading is not known here/.test(dlg(app).textContent)); assert.ok(/The column .Quux. is not needed: correct/.test(btn(app, 'ptgo').textContent));
    put(app, 'p.col.2', ''); assert.strictEqual(green(app), 1); put(app, 'p.col.2', 'od'); assert.ok(/says|taken as/.test(dlg(app).textContent)); pg.api().close();
    // the tops and the survey ask in the same way
    pg.load(null, 't'); app.flush(5); pg.api().open('well', { sec: 'forms' }); app.flush(5); if (!field(app, 'fp.text')) press(app, 'ftoggle'); put(app, 'fp.text', 'Formation\tTop\nChalk\t5000\nMarl\t5200'); assert.strictEqual(btn(app, 'ftadd').textContent, 'Depths are in feet: correct'); press(app, 'ftadd'); assert.ok(!pg.model() || !pg.model().forms.length); press(app, 'ftadd'); assert.strictEqual(pg.model().forms.length, 2);
    pg.api().open('well', { sec: 'survey' }); app.flush(5); if (!field(app, 'svp.text')) press(app, 'svpaste'); put(app, 'svp.text', 'MD\tInc\tAzi\n0\t0\t0\n5000\t20\t45'); assert.strictEqual(btn(app, 'svput').textContent, 'Depths are in feet: correct'); put(app, 'svr.cu.1', 'm'); assert.strictEqual(btn(app, 'svput').textContent, 'Put them in the table'); press(app, 'svput'); assert.ok(Math.abs(app.win.WTS_schem_ext.well.test.state.sv.rows[1].md - 5000 / FT) < 1e-6); pg.api().close();
  } },
  { name: 'CL7 the readers: blank cells in an aligned table, units, sizes in names, numbers against each other', wp: WP, opts: false, run(app, assert) {
    const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-3, a + ' vs ' + b), keys = (r) => r.doubts.map((d) => d.key);
    // the cell under a heading belongs to it, also behind a blank one
    let r = table('Item            OD (in)   ID (in)   Weight (lb/ft)   Length (ft)   Cumulative (ft)\nTubing hanger   10.800    3.958                      1.27          1.27\nTubing          4.5       3.958     12.75            200.00        201.27'); assert.ok(r.ok, JSON.stringify(r.issues)); near(r.rows[0].len_ft, 1.27); assert.strictEqual(r.rows[0].wt_ppf, null); near(r.total_ft, 201.27);
    r = table('Item     OD (in)   Length (ft)\nTubing   3.5  100  9'); assert.ok(!r.ok && /under the headings/.test(r.issues[0].text));
    // the size of a pup joint, also in millimetres, with a fraction sign or the other decimal mark; a largest OD is that of its coupling
    [['Pup joint 2-3/8"', 2.375], ['Pup joint 60.3 mm', 2.375], ['Tubing 4\u00bd" 12.75#', 4.5], ['Tubing 114.3 mm 12.75#', 4.5]].forEach(([n, od]) => { r = table('Item\tLength (ft)\n' + n + '\t10'); assert.strictEqual(r.rows[0].row.od_in, od, n); });
    r = table('Item\tLength (m)\nTubing 114,3 mm 12,75#\t1644,68', { metric: true }); assert.strictEqual(r.rows[0].row.od_in, 4.5); near(r.rows[0].row.wt_ppf, 12.75); r = table('Item\tOD (in)\tMax OD (in)\tLength (ft)\nPup joint\t4.5\t5.4\t10'); assert.strictEqual(r.rows[0].row.od_in, 4.5); r = table('Item\tDrift (in)\tLength (ft)\nPacker\t2.316\t6'); assert.strictEqual(r.rows[0].row.od_in, undefined, 'a drift is no OD');
    // weights: the title, else the listed weights as a proposal that is confirmed
    r = table('Item\tOD (in)\tWeight\tLength (ft)\nTubing\t4.5\t12.75\t100', { metric: true }); assert.ok(Math.abs(r.rows[0].wt_ppf - 12.75) < 1e-9); assert.deepStrictEqual(keys(r), ['wt']); r = table('Item\tOD\tWeight\tLength\nTubing\t4.5\t12.75\t100', { metric: true, title: 'Lengths in feet, diameters in inches, weights in lb/ft' }); assert.deepStrictEqual(keys(r), []); near(r.rows[0].len_ft, 100);
    // against each other
    assert.deepStrictEqual(keys(table('Item\tOD (in)\tWeight (kg/m)\tLength (ft)\nTubing\t3.5\t93\t100')), ['saneWt']); assert.deepStrictEqual(keys(table('Item\tJoints\tLength (ft)\nTubing 3-1/2" 9.3#\t10\t3000')), ['saneJt']); assert.deepStrictEqual(keys(table('Item\tLength (ft)\nTubing 3-1/2" 9.3#\t100\nPacker\t6\nTotal\t160')), ['saneSum']);
    assert.ok(keys(table('Item\tLength (ft)\nTubing\t1,863\nTubing\t1,970')).indexOf('dc') !== -1, 'a thousands mark or a decimal comma'); assert.ok(keys(table('Tubing 3-1/2" 9.3#\t100\nPacker\t6')).indexOf('cols') !== -1, 'no headings');
    // one cell with both depths; the headings again after a page break; bottom up
    r = table('Item\tInterval (ft)\nTubing 3-1/2" 9.3#\t0.00 - 5549.47\nItem\tInterval (ft)\nPacker\t5549.47 - 5555.47'); assert.ok(r.ok && r.rows.length === 2); near(r.rows[1].len_ft, 6);
    r = table('Item\tBtm depth (ft)\tLength (ft)\nTubing 3-1/2" 9.3#\t100\t100\nPacker\t106\t6'); assert.ok(r.ok && !r.doubts.length && r.reading[1].means === 'bot', 'a short word for bottom');
    // formation tops and joints
    const tops = (t) => plain(C().readTops(t, { metric: false })), j = (t) => plain(C().readJoints(t, { metric: false }));
    r = j('Length (ft)\tNo.\n30.34\t1\n31.11\t2\n32.11\t3\n93.56\tSum'); assert.ok(r.ok && r.count === 3 && !r.doubts.length, 'the total is no joint');
    assert.deepStrictEqual(keys(tops('Name\tTop (ft)\nBasement\t1.863\nCoal\t1.970')), ['dc']); r = tops('Name\tTop (ft)\nMarl\t5200\nChalk\t5000'); assert.deepStrictEqual(r.tops.map((x) => x.name), ['Chalk', 'Marl']); assert.deepStrictEqual(keys(j('Joint\tLength (ft)\tDrift (in)\n1\t31.2\t2.867\n2\t30.9\t2.867')), []); assert.deepStrictEqual(j('Joint,Length (ft)\n1,30.24\n2,31.02').lens_ft, [30.24, 31.02]); assert.deepStrictEqual(keys(j('9.45\n9.52')), ['unit']);
  } },
  { name: 'CL8 the judges of the generators find a changed well, and an assumption that the page does not name', wp: WP, run(app, assert) {
    const c = T.make(11, { kind: 'tally', str: 'tubing', depths: 'all', dist: [], unitAt: 'brackets', well: 'empty', syn: false, shuf: false, delim: 'tab', dc: false, pageComma: false, thou: '', total: false, blank: false, title: false, singles: false, jtName: false, count: 'none', repeat: false, up: false, start: 0, size: 'both', sizeFmt: 'dash', dia: 'in', wtu: 'lb/ft', sys: 'ft', metric: false });
    assert.strictEqual(T.judge(app, c).outcome, 'right'); c.truth.strings[0].items.filter((x) => x.pipe).forEach((x) => { x.wt *= 1.3; }); assert.strictEqual(T.judge(app, c).outcome, 'silent');
    const u = T.make(11, { kind: 'tally', str: 'tubing', depths: 'len', dist: [], unitAt: 'none', well: 'empty', syn: false, shuf: false, delim: 'tab', dc: false, pageComma: false, thou: '', total: false, blank: false, title: false, singles: false, jtName: false, count: 'none', repeat: false, up: false, start: 0, size: 'both', sizeFmt: 'dash', dia: 'in', wtu: 'lb/ft', sys: 'ft', metric: false });
    u.truth.strings[0].items[0].k = 'packer'; const r = T.judge(app, u); assert.strictEqual(r.outcome, 'silent', 'the press speaks of units, not of the kind of the item'); assert.ok(r.asked.some((x) => /: correct$/.test(x)));
  } },
  { name: 'CL9 the ledger: a command inside a name, a target from the line before, a second item beside one that is there', wp: WP, opts: false, run(app, assert) {
    const no = (w, t, re, m) => { const R = run(w, t, m); assert.ok(!R.ok && R.M2 === null && re.test(said(R)), t + ': ' + said(R)); }, ask = (w, t, re) => { const R = run(w, t); assert.ok(R.ok && R.ask && re.test(said(R)), t + ': ' + said(R)); };
    // a text that goes on with a command
    ['rename the packer to Main packer and delete the nipple', 'rename the packer to Main packer. Delete the nipple.', 'packer at 5000 ft, serial 1234 and delete the nipple', 'title Workover plan, delete the packer', 'drawn by JS, checked by KL', 'rename the packer to Zone 5 - unset the sleeve', 'set name of the packer to Upper & take the nipple out',
      'title Final draawn by JS', 'drawing no 12 sattus Draft'].forEach((t) => no('typ', t, /one text, or does a new command start at/));
    // the same text in quote marks, and names with a joining word
    let R = run('typ', 'rename the packer to "Main and delete the nipple"'); assert.ok(R.ok && /Main and delete the nipple/.test(JSON.stringify(R.M2)), said(R)); ['rename the packer to Upper and lower', 'title Workover plan for well A', 'packer at 7000 ft, note check the seal bore before it is run'].forEach((t) => { const Q = run('typ', t); assert.ok(Q.ok && !Q.ask, t + ': ' + said(Q)); });
    R = run('typ', 'rename the packer to Upper, then delete the nipple'); assert.ok(R.ok && R.M2.strings.some((x) => x.rows.some((r) => r.name === 'Upper')), 'no comma at the end of the name');
    // a field on its own that names another item
    no('typ', 'move the nipple up 10 ft; name packer P1', /say which item is meant/); no('typ', 'move the nipple up 10 ft\nlabel the existing packer P1', /say which item is meant/); assert.ok(run('typ', 'packer at 7000 ft; serial 1234; maker Example Tools').ok);
    // numbers: a plus, a length behind the depth, a small number behind a pup joint, an item of an odd length
    no('typ', 'packer +10 ft', /a distance or a depth/); no('typ', 'packer at 7000 ft, 6 ft', /another depth, or the length/); no('typ', 'pup joint 10 ft', /the depth of the pup joint, or its length/); no('typ', '5427 ft circ sub below the packer', /long/); assert.ok(run('typ', 'sleeve at 6000 ft and 6100 ft').ok);
    // two lines of one entry that do not agree, a name behind a depth that names another item, a depth inside another tool
    no('typ', 'move 13-3/8" casing shoe to 1600 ft\ncrossover at 4500 ft, length 2 ft', /ends the string at/); { const X = plain(eng().of(false).wells.typ), D = eng().of(false).S.depths(X).byString, tb = X.strings.filter((x) => x.role === 'tubing')[0], i = tb.rows.findIndex((x) => x.kind === 'packer' || x.kind === 'sleeve'), d = D[tb.id].rows[i]; ask('typ', 'nipple at ' + ((d.top + d.bot) / 2).toFixed(2) + ' ft', /is inside .*: placed/); no('typ', 'PBTD 9491 ft, name the packer HP one', /the name of this item/); }
    // a list mark changes nothing
    [['- 13-3/8" shoe 1950 ft'], ['* 13-3/8" shoe 1950 ft'], ['- - 13-3/8" shoe 1950 ft'], ['1. 13-3/8" shoe 1950 ft']].forEach(([t]) => { const a = run('typ', '13-3/8" shoe 1950 ft'), b = run('typ', t); assert.deepStrictEqual([b.ok, b.M2 && b.M2.strings], [a.ok, a.M2 && a.M2.strings], t); });
    // one that is there already
    ask('typ', 'put the packer at 3810 ft', /There is .* already/); const M0 = plain(eng().of(false).wells.typ), pf = M0.perfs && M0.perfs[0]; if (pf) ask('typ', 'perforations ' + pf.top_ft + '-' + pf.bot_ft + ' ft squeezed', /There is a perforation at/);
    const fm = M0.forms && M0.forms.filter((x) => /[a-z]{5}/.test(x.name))[0]; if (fm) { const w = fm.name.replace(/([a-z]{2})([a-z])([a-z])(?=[a-z]*$)/, '$1$3$2'), Q = run('typ', 'top ' + w.toLowerCase() + ' ' + (fm.top_ft + 50) + ' ft'); assert.ok(w === fm.name || !Q.ok || Q.ask || Q.M2.forms.length === M0.forms.length, w + ': ' + said(Q)); }
  } },
  { name: 'CL10 the table readers: what is left out, which of two columns counts and the order of the rows are asked', wp: WP, opts: false, run(app, assert) {
    const keys = (r) => r.doubts.map((d) => d.key), od = (r) => r.rows[0].row.od_in, names = (r) => r.rows.map((x) => x.name);
    // a decimal point in a name beside decimal commas in the columns, and the other way round
    [['Tubing 88.9 mm', 3.5], ['Tubing 114.3 mm', 4.5], ['3.5" 9.3# Tubing', 3.5], ['Tubing 2.875"', 2.875]].forEach(([n, v]) => { const r = table('Description\tLength (m)\n' + n + '\t2100,5\nPacker\t2,1'); assert.strictEqual(od(r), v, n); }); assert.strictEqual(od(table('Description\tLength (m)\nTubing 88,9 mm\t2100.5\nPacker\t2.1')), 3.5);
    let r = table('Item\tLength (ft)\nTubing 35"\t7000'); assert.ok(keys(r).indexOf('oddod') !== -1 || !r.ok, 'a pipe size that no pipe has');
    // every column that is left out and holds something: fractions, two sizes, a range, words, no heading
    [['Quux', '9-5/8'], ['OD/ID (in)', '3.5/2.992'], ['Where', '12.73 - 13.08'], ['Quux', 'some words'], ['', '14 abc']].forEach(([h, v]) => { r = table('Item\t' + h + '\tLength (ft)\nTubing 3-1/2" 9.3#\t' + v + '\t7000\nPacker\t' + v + '\t6'); assert.ok(!r.ok || r.doubts.length, h + ' ' + v); });
    // known headings and units, however they are written
    r = table('String component\tNominal OD, ins\tWeight, lbs/ft\tLength, ft\nTubing\t3.5\t9.3\t7000\nPacker\t5.9\t\t6'); assert.ok(r.ok && !r.doubts.length, JSON.stringify([r.issues, r.doubts])); assert.deepStrictEqual([od(r), r.rows[0].row.wt_ppf], [3.5, 9.3]);
    ['lbf/ft', 'lb per ft', 'LBS / FT'].forEach((u) => { r = table('Item\tOD (in)\tWeight (' + u + ')\tLength (ft)\nTubing\t3.5\t9.3\t7000'); assert.ok(r.ok && !r.doubts.length && r.rows[0].row.wt_ppf === 9.3, u); }); r = table('Item\tOD (millimetres)\tWeight (kg / m)\tLength (m)\nTubing\t88.9\t13.84\t2100'); assert.ok(r.ok && !r.doubts.length && Math.abs(r.rows[0].row.wt_ppf - 9.3) < 0.01);
    // two columns of one kind with other values
    r = table('Item\tOD (in)\tMax OD (in)\tLength (ft)\nTubing\t3.5\t4.5\t7000\nPacker\t5.9\t6.1\t6'); assert.deepStrictEqual(keys(r), ['maxod']); assert.strictEqual(r.rows[1].row.od_in, 6.1);
    r = table('Item\tOverall length (ft)\tEff. length (ft)\nTubing 3-1/2" 9.3#\t3919.99\t3919.8'); assert.strictEqual(r.rows[0].row.len_ft, 3919.8); assert.strictEqual(r.doubts.length, 1); assert.ok(/Two columns give the length/.test(r.doubts[0].text));
    // several strings: only the file of the app is read without a word
    r = table('String\tItem\tOD (in)\tLength (ft)\nsurface casing\tCasing\t13.375\t2144.4\ntubing\tTubing\t3.5\t5779.5', { string: 'Tubing' }); assert.deepStrictEqual(keys(r), ['string']);
    // the order of the rows
    const BHA = 'Item\tLength (ft)\tCum. length (ft)\nDrill pipe 5" 19.5#\t9010\t9841.5\nDrill collars 6-1/2"\t830\t831.5\nBit\t1.5\t1.5'; r = table(BHA); assert.ok(r.ok && !r.turned && !r.doubts.length); assert.strictEqual(names(r)[2], 'Bit'); r = table(BHA.replace(/\tLength \(ft\)|\t9010|\t830|(?<=Bit)\t1\.5/g, '')); assert.deepStrictEqual(r.rows.map((x) => +x.len_ft.toFixed(2)), [9010, 830, 1.5]);
    r = table('Item\tLength (ft)\nTest packer\t8.9\nSafety joint\t2.5\nTubing 3-1/2" 9.3#\t6938.8'); assert.deepStrictEqual(keys(r), ['turn']); assert.ok(!r.turned); ['asis', 'turn'].forEach((o) => assert.ok(!table('Item\tLength (ft)\nTest packer\t8.9\nTubing 3-1/2" 9.3#\t6938.8', { order: o }).doubts.length));
    r = table('Item\tLength (ft)\tTVD bottom (ft)\nTest packer\t8.9\t6980.8\nTubing 3-1/2" 9.3#\t6938.8\t6956.1'); assert.ok(r.turned && keys(r).length === 1); r = table('Item\tLength (ft)\nTest packer\t8.9\nTubing 3-1/2" 9.3#\t6938.8', { title: 'Listed from the bottom up' }); assert.ok(r.turned && !r.doubts.length && names(r)[0].indexOf('Tubing') === 0);
    // 3,100 beside 3,5
    r = table('Item\tLength (ft)\tOD (in)\nTubing\t3,100\t3,5\nPacker\t6,5\t5,9'); assert.ok(keys(r).indexOf('dc') !== -1); r = table('Item\tInterval (m)\nTubing 3-1/2" 9.3#\t0,00 - 2133,60'); assert.ok(r.ok && Math.abs(r.rows[0].len_ft * FT - 2133.6) < 1e-6);
    r = table('Tubing 3-1/2"\t7657.09\t0.09\t7657\t0\t7657'); assert.ok(!r.ok && r.issues.length, 'numbers without headings');
    // tops: one cell gives the name; the age is no name
    const tops = (t) => plain(C().readTops(t, { metric: false })), j = (t) => plain(C().readJoints(t, { metric: false }));
    r = tops('Heather\t2095 ft\tLimestone\tCretaceous\nCap rock\t3247 ft\tAnhydrite\tJurassic'); assert.deepStrictEqual([r.tops.map((x) => x.name), keys(r)], [['Heather', 'Cap rock'], ['more']]);
    r = tops('Age\tLithostratigraphic unit\tTop (ft)\nPermian\tBalder\t5000\nTriassic\tDover\t6000'); assert.deepStrictEqual([r.tops.map((x) => x.name), r.doubts.length], [['Balder', 'Dover'], 0]); r = tops('Age\tQuux\tTop (ft)\nPermian\tBalder\t5000\nTriassic\tDover\t6000'); assert.ok(r.tops[0].name === 'Balder' && r.doubts.length); r = tops('Age\tTop (ft)\nPermian\t5000\nTriassic\t6000'); assert.ok(r.doubts.length);
    // joints: words beside a joint
    r = j('Jt\tLength (ft)\tRemarks\n1\t31.02\t\n2\t30.40\tnot run\n3\t31.11\t'); assert.ok(keys(r).indexOf('notrun') !== -1 && /not run/.test(JSON.stringify(r.doubts))); r = j('Jt\tLength (ft)\tQuux\n1\t31.02\tx\n2\t30.40\t\n3\t31.11\t'); assert.ok(r.doubts.length); r = j('Jt\tLength (ft)\tRemarks\n1\t31.02\t\n2\t30.40\t'); assert.ok(!r.doubts.length, 'a blank column');
  } },
  { name: 'CL11 a meaning chosen by hand is used or refused; picked kinds decide the string, also under a title line', wp: WP, run(app, assert) {
    // the unit of the weight is not known: the choice alone is refused, with its unit it is used
    let r = table('Item\tOD (in)\tWeight (qq)\tLength (ft)\nTubing\t3.5\t9.3\t7000', { cols: { 3: { key: 'wt' } } }); assert.ok(!r.ok && /cannot be used as you chose/.test(r.issues[0].text), JSON.stringify(r.issues)); assert.strictEqual(r.reading[2].means, 'wt', 'the choice stays in the list');
    r = table('Item\tOD (in)\tWeight (qq)\tLength (ft)\nTubing\t3.5\t9.3\t7000', { cols: { 3: { key: 'wt', unit: 'lb/ft' } } }); assert.ok(r.ok && r.rows[0].row.wt_ppf === 9.3);
    r = table('Item\tQuux\tLength (ft)\n\tkg\t\nTubing\t3.5\t7000', { cols: { 2: { key: 'od' } } }); assert.ok(!r.ok && /cannot be used as you chose/.test(r.issues[0].text), 'a size in kilograms: ' + JSON.stringify(r.issues));
    // an inch mark alone in a cell is no quote mark
    r = table('Item\tOD\tWeight\tLength\n\t"\tlbf/ft\tft\nTubing\t3.5\t9.3\t7000'); assert.ok(r.ok && !r.doubts.length && r.rows[0].row.od_in === 3.5 && r.rows[0].row.wt_ppf === 9.3, JSON.stringify([r.issues, r.doubts])); r = table('Item,Length (ft)\n"Tubing 3-1/2"" 9.3#, new",7000'); assert.strictEqual(r.rows[0] && r.rows[0].name, 'Tubing 3-1/2" 9.3#, new', JSON.stringify(r.issues));
    // the page: a title line, and a kind that is picked
    open(app); const pg = P(app), T1 = app.win.WTS_schem_ext.tally.test; ['', 'Well H-7 as run\n'].forEach((title) => {
      pg.load(null, 't'); app.flush(10); pg.api().open('tallypaste', {}); app.flush(5); put(app, 'p.text', title + 'Assembly item\tOD (in)\tLength (ft)\nLiner hanger\t8.2\t8\nQuux pipe\t7\t1108\nFloat shoe\t8\t2');
      const k = Array.from(dlg(app).querySelectorAll('[data-k]')).filter((x) => /^p\.kind\./.test(x.getAttribute('data-k')))[0]; if (k) { app.select(k, 'liner'); app.flush(10); } const X = T1.pasteNow(); assert.strictEqual(X.mode, 'newcas', JSON.stringify(title)); assert.ok(X.askTop, 'the liner top is asked for'); pg.api().close(); app.flush(5); });
  } },
  { name: 'CL12 put / set / place / install beside one that is there; a decimal behind an item name; headings of a size; feet and inches in one cell', wp: WP, run(app, assert) {
    const asks = (R) => R.lines.filter((l) => l.kind === 'ask').map((l) => l.text), one = (t, re, m) => { const R = run('typ', t, m), a = asks(R); assert.ok(R.ok && a.length === 1 && re.test(a[0]), t + ': ' + said(R)); return a[0]; }, none = (w, t) => { const R = run(w, t); assert.ok(R.ok && !asks(R).length, t + ': ' + said(R)); return R; };
    ['put', 'set', 'place', 'install', 'put a', 'Set a'].forEach((v) => one(v + ' packer at 3810 ft', /^There is one already: Production packer at 7,500\.00 ft\. Add a second one, or move the one at 7,500\.00 ft\? To move it write: move the packer to 3810 ft\. Press Enter again/)); one('put the packer at 3810 ft', /already/); one('put packer at 1200 m', /To move it write: move the packer to 1200 m/, true); one('put nipples at 2100 ft and 2150 ft', /already/);
    ['add packer at 3810 ft', 'insert a packer at 3810 ft', 'packer at 3810 ft', 'put a new packer at 3810 ft', 'put a second packer at 3810 ft', 'put jar at 1555 ft', 'put jar at 1555 ft; put jar at 1655 ft'].forEach((t) => none('typ', t)); none('empty', '3-1/2 9.3 lb/ft tubing to 9000 ft\nset packer at 8000 ft\nset nipple at 8100 ft\nset nipple at 8200 ft');
    // with two of them the nearest one is named, and the line that is offered moves it
    { const X = eng().of(false), M = run('typ', 'add packer at 3000 ft').M2, s = M.strings.filter((x) => x.role === 'tubing')[0], P2 = (t) => plain(X.C.plan(M, t, { model: M, metric: false, sid: s.id, sel: [], ctx: X.S.ctxOf(M), fmt: X.F, mode: 'fit', pageCmds: [] })), a = asks(P2('put packer at 3810 ft'))[0], mv = /To move it write: (.*?)\. Press/.exec(a)[1]; assert.strictEqual(mv, 'move the packer at 3000 ft to 3810 ft'); const R = P2(mv); assert.ok(R.ok && !asks(R).length, said(R)); assert.strictEqual(R.M2.strings.filter((x) => x.role === 'tubing')[0].rows.filter((r) => r.kind === 'packer').length, 2); }
    assert.ok(/put, set, place and install ask/.test(JSON.stringify(plain(C().HELP))), 'the list of the phrases says so');
    // a number with a decimal behind the name
    ['jar 4.0 at 1555 ft', 'jar 4.5 at 1555 ft', 'put a jar 4.0 at 1555 ft', 'packer 5.5 at 3810 ft', 'jar 4 at 1555 ft'].forEach((t) => one(t, /^Is [\d.]+ the size of the /)); ['jar 4.0" at 1555 ft', 'jar 4-1/2 at 1555 ft', '4.0 jar at 1555 ft'].forEach((t) => none('typ', t));
    // headings of a size
    const od = (h, i, u) => table('Item\t' + h + '\t' + i + '\tLength (ft)' + (u ? '\n\t"\t"\t' : '') + '\nTubing 3-1/2" 9.3#\t3.5\t2.992\t7000\nPacker\t5.9\t2.4\t6.5');
    [['OD body', 'Inner dia'], ['Body OD', 'Inside dia'], ['OD (body)', 'Inner dia.'], ['Body O.D.', 'ID body'], ['Outer diam', 'Internal diameter'], ['OD body (in)', 'Inside dia (in)']].forEach(([h, i]) => [0, 1].forEach((u) => { const r = od(h, i, u); assert.ok(r.ok && r.rows.length === 2 && r.rows[1].row.od_in === 5.9 && r.rows[1].row.id_in === 2.4 && !r.doubts.some((d) => /^col/.test(d.key)), h + ' / ' + i + (u ? ' with a row of inch marks: ' : ': ') + JSON.stringify([r.issues, r.doubts])); }));
    let r = table('Item\tOD body\tMax OD\tLength (ft)\nTubing 3-1/2" 9.3#\t3.5\t4.5\t7000\nPacker\t5.5\t5.9\t6.5'); assert.ok(r.ok && r.rows[0].row.od_in === 3.5 && r.rows[1].row.od_in === 5.9, 'the largest OD is that of the tool');
    // feet and inches in one cell: read in the tables since release 6.2 (docs/V62-PLAN.md 7.2; every form in schem-input62 RF4 to RF9), refused with 12 inches or decimals in the feet. A line whose
    // cells are not parted, typed lines and the survey table stay refused
    const FI = [['30\' 6"', 30.5], ['30\'6"', 30.5], ['30\'-6"', 30.5], ['30 ft 6 in', 30.5], ['30 ft - 6 in', 30.5], ['30 feet 6 inches', 30.5], ["30' 6", 30.5, true], ['30\u2019 6\u201d', 30.5], ['30\u2032 6\u2033', 30.5], ["30' 6''", 30.5], ['30\' 7 1/2"', 30.625], ['30\' 14"', null], ['30.5\' 6"', null]], RE = /^(?:Line \d+: )?Feet and inches in one cell are not read: /, PART = /^Feet and inches are read only in cells that are parted: /;
    FI.forEach(([v, n, one]) => { [[table('Item\tLength\nTubing\t7000\nPacker\t' + v), (x) => x.rows[1].len_ft], [table('Item\tTop (ft)\tBottom (ft)\nTubing\t0\t' + v), (x) => x.rows[0].bot_ft], [plain(C().readTops('Name\tTop\nBalder\t' + v, { metric: false })), (x) => x.tops[0].top_ft], [plain(C().readJoints(v + '\n31', { metric: false })), (x) => x.lens_ft[0]]].forEach(([x, get], q) => {
      if (n === null) assert.ok(!x.ok && x.issues.length === 1 && /inches/.test(x.issues[0].text), q + ' ' + v + ': ' + JSON.stringify(x.issues)); else assert.ok(x.ok && Math.abs(get(x) - n) < 1e-6 && x.doubts.some((d) => d.key === 'ftIn') === !!one, q + ' ' + v + ': ' + JSON.stringify([x.issues, x.doubts])); });
      const l = plain(C().readTops('Balder ' + v, { metric: false })); assert.ok(!l.ok && l.issues.length === 1 && PART.test(l.issues[0].text) && (n === null || l.issues[0].text.indexOf('here ' + n + ' ft') !== -1), v + ': ' + JSON.stringify(l.issues)); });
    assert.ok(PART.test(table('Pup joint 10\' 6"\nPacker 6.5\'').issues[0].text), 'single spaces'); assert.ok(table('Tubing 7000\' 3.5\nPacker 6.5\' 6').ok, 'a size behind the feet'); r = table('Item\tLength (ft)\tNote\nTubing\t7000\t30\' 6"'); assert.ok(r.ok, 'a note'); r = table('Item\tLength\nPup joint\t5-6'); assert.ok(!r.ok && /can be 5 ft 6 in or a depth from and to/.test(r.issues[0].text), '5-6 is refused with both readings'); { const R = run('typ', 'packer at 8000\' 6"'); assert.ok(!R.ok && said(R) === 'Feet and inches are not read in a typed line. Write: packer at 8000.5 ft. If 6" is its size, write: 6" packer at 8000 ft.', said(R)); }
    assert.deepStrictEqual(plain(C().readJoints("31' 10' 9'", { metric: false })).lens_ft, [31, 10, 9]);
    open(app); const S = app.win.WTS_schem_ext.well.test.readSurvey; r = plain(S('MD\tInc\tAzi\n0\t0\t0\n5000\' 6"\t2\t35', { metric: false })); assert.ok(!r.ok && r.issues.length === 1 && RE.test(r.issues[0]), JSON.stringify(r.issues)); assert.ok(plain(S("MD Inc Azi\n0' 0 0\n5000' 2.1 35", { metric: false })).ok || !/Feet and inches/.test(JSON.stringify(plain(S("MD Inc Azi\n0' 0 0\n5000' 2.1 35", { metric: false })).issues)));
  } },
];
