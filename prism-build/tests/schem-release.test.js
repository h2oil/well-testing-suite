// Release 6.0 — the findings of the user review of the Well Schematic Builder (docs/WELL-SCHEMATIC-PLAN.md section 17.8, user-1 to user-18).
//   RU1   no typed noun stores a depth, a number with a length unit, at, to or from in a name without a question; quote marks keep the name; descriptions read back
//   RU2   a formation from its top to its base, in every way of saying it, in both unit systems
//   RU3   tally paste: a new tubing string by default on a casing or liner, a second press that says so before a casing goes, the joint length
//   RU4   names of a tally: joint counts in brackets, a second size, suggestions that are never taken by themselves
//   RU5   every largest, smallest and total says when a size or a weight is missing; the drift is not "ok" with a blank bore
//   RU6   a second press before anything drawn is replaced
//   RU7   one wording of a changed revision: sheet, results, workbook; a moved item says from where to where
//   RU8   cement to surface: ground level or seabed; the examples start at the wellhead; the drawing has no cement above it
//   RU9   the phrases of the release notes work in the order printed, in feet and in metres
//   RU10  the smaller ones: total depth at the shoe, a hanger in the wellhead, a test string without casing, True view legs, a tree, example names
'use strict';
const UI = require('./_schem-ui.js');      // where the tools stand since 6.4
const fs = require('fs'), path = require('path');
const B = require('./_schem-inner-base.js'), env = require('./_schem-env.js');
const { plain, canon } = env, WP = 'WSB-REL', FT = 0.3048;
const E = {}, eng = (m) => { const k = String(!!m); if (!E[k]) { E[k] = B.load({ metric: !!m, files: B.FILES.concat(['49-calc-schem-sheet.js', '49-calc-schem-io.js', '49-calc-schem-shop.js']) }); E[k].S.FEATURES.velocityTemplate = true; } return E[k]; };
const run = (M, t, m) => { const X = eng(m), s = M ? M.strings.filter((x) => x.role === 'tubing')[0] : null; return plain(X.C.plan(M, t, { metric: !!m, sid: s ? s.id : undefined })); };
const well = (k) => plain(eng().L.SAMPLES[k || 'a1'].build());
const said = (R) => R.lines.map((l) => l.text).join('\n');
const names = (M) => [].concat(...M.strings.map((s) => [s.name].concat(...s.rows.map((r) => [r.name, r.label, r.grp]))), ...['forms', 'marks', 'lines', 'perfs', 'plugs'].map((k) => M[k].map((x) => x.name)), M.forms.map((f) => f.rock), [M.doc.title, M.doc.by, M.doc.chk, M.doc.app, M.doc.no, M.doc.status, M.ref.name]).filter(Boolean);
const near = (assert, a, b, what, t) => assert.ok(Math.abs(a - b) <= (t || 1e-6), what + ': ' + a + ' vs ' + b);
const P = (app) => app.win.WTS_schem_page, dlg = UI.dlg;
const open = (app) => { app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); };
const press = (app, root, name, v) => { const b = root.querySelector('[data-act="' + name + '"]' + (v != null ? '[data-v="' + v + '"]' : '')); if (!b) throw new Error('no button ' + name); app.click(b); app.flush(10); };
const put = (app, k, v) => { const el = Array.from(dlg(app).querySelectorAll('[data-k]')).filter((x) => x.getAttribute('data-k') === k)[0]; if (String(el.tagName).toUpperCase() === 'SELECT') app.select(el, v); else app.input(el, v); app.flush(10); };
const TALLY = 'Item\tLength ft\nTubing hanger\t1\nTubing 3-1/2" 9.3 lb/ft\t7000\nPacker\t6\nMule shoe\t1';

module.exports = [
  { name: 'RU1 a name never holds a depth, a length unit, at, to or from without a question', wp: WP, opts: false, run(app, assert) {
    const BAD = ['Buckeye 3190 to', 'Buckeye 3190 m', 'Buckeye 10466 ft', "Buckeye 3190'", 'Buckeye at 3190', 'Buckeye to 3190 m', 'Buckeye from 3190', 'Buckeye to', 'Buckeye at', 'Buckeye from', 'Buckeye between 3190 and', 'Buckeye 3190 through', 'Buckeye top 3190 base', 'Buckeye below'];
    const NOUN = [(n) => 'formation ' + n + ' at 3250 m', (n) => 'mark ' + n + ' at 3250 m', (n) => 'packer at 2200 m, name ' + n, (n) => 'packer at 2200 m, label ' + n, (n) => 'packer at 2200 m, group ' + n, (n) => 'packer at 2200 m called ' + n, (n) => 'packer at 2200 m named ' + n,
      (n) => 'rename the packer to ' + n, (n) => 'set name of row 2 to ' + n, (n) => 'rename tubing to ' + n, (n) => 'group rows 2-4 as ' + n, (n) => 'control line to row 2, name ' + n, (n) => 'perforate 3050 to 3080 m, name ' + n, (n) => 'cement plug 3080 to 3090 m, name ' + n,
      (n) => '13-3/8 casing to 700 m, name ' + n, (n) => 'new tubing string to 2000 m, name ' + n, (n) => 'velocity string 1.9 from 330 ft to 7000 ft, name ' + n, (n) => 'velocity string 1.9 from 330 ft to 7000 ft called ' + n,
      (n) => 'title ' + n, (n) => 'drawing no ' + n, (n) => 'drawn by ' + n, (n) => 'checked by ' + n, (n) => 'approved by ' + n, (n) => 'status ' + n, (n) => 'datum name ' + n];
    let asked = 0;
    [0, 1].forEach((m) => NOUN.forEach((f) => { const M = well(), had = names(M); BAD.forEach((n) => {
      const t = f(n), R = run(M, t, m);
      if (R.ok) { const now = names(R.M2).filter((x) => !had.includes(x)); assert.ok(!now.some((x) => /\d\s*(?:m|ft|')?$|\b(?:at|to|from)\b/.test(x)), t + ' stored ' + now); if (/^(?:formation|mark|packer|rename|group|control|perforate|cement)/.test(t)) assert.ok(!now.some((x) => /3190|\b(?:between|below|through)\b/.test(x)), t + ' stored ' + now); return; }      // read as a depth, which is right too
      asked++; const e = R.errors[0]; assert.ok(!R.M2);
      if (/whole name/.test(e.text)) { assert.strictEqual(e.code, 'AMBIGUOUS', t); const q = /put it in quote marks: (.+)\.$/.exec(e.text); assert.ok(q, e.text); const Q = run(M, q[1], m); assert.ok(Q.ok, 'the line offered reads: ' + q[1] + ' / ' + said(Q)); assert.ok(names(Q.M2).concat(JSON.stringify(Q.M2)).some((x) => x.includes(n.replace(/"/g, '""'))), q[1]); }
    }); }));
    assert.ok(asked > 400, 'asked ' + asked);
    // what is a name stays one
    [['packer at 2200 m, name Upper packer', 'Upper packer'], ['rename the packer to 7" test packer', '7" test packer'], ['formation Lower Brent at 3250 m', 'Lower Brent'], ['mark Window at 2100 m', 'Window'], ['title Completion proposal', 'Completion proposal'], ['drawing no 4711', '4711'], ['formation "Sand 3" at 3250 m', 'Sand 3']]
      .forEach(([t, n]) => { const R = run(well(), t); assert.ok(R.ok, t + ': ' + said(R)); assert.ok(names(R.M2).includes(n), t); });
    assert.strictEqual(run(well(), 'formation Sand 3 at 3250 m').errors[0].code, 'AMBIGUOUS', 'a number at the end of a layer name');
    assert.strictEqual(run(well(), 'formation Brent at 3190 m rock sandstone to 3250 m').ok, false, 'the rock too');
    // a well that holds such names is described so that it reads back
    const M = well(); M.forms[0].name = 'Sand 3 to 4'; M.marks[0].name = 'Tag at 500 m'; M.doc.title = 'DST 3210 to 3240 m'; M.strings[0].name = 'Pipe to 320 ft'; M.forms[1].name = 'Shale below'; M.perfs[0].name = 'Unit 200 base';
    const D = plain(eng().C.describe(M, {})), R = run(null, D.text); assert.ok(R.ok, said(R)); ['Sand 3 to 4', 'Tag at 500 m', 'DST 3210 to 3240 m', 'Pipe to 320 ft', 'Shale below', 'Unit 200 base'].forEach((n) => assert.ok(names(R.M2).includes(n), n));
    // pasted tops: the words between the depths are no part of the name
    const T = plain(eng(1).C.readTops('Buckeye 3190 to 3250 m\nHaz at 3300 m\nLower Brent from 3400 m', { metric: true })); assert.ok(T.ok, JSON.stringify(T.issues)); assert.deepStrictEqual(T.tops.map((x) => x.name), ['Buckeye', 'Haz', 'Lower Brent']);
  } },
  { name: 'RU2 a formation from its top to its base', wp: WP, opts: false, run(app, assert) {
    const top = 3190 / FT, bot = 3250 / FT;
    [0, 1].forEach((m) => ['formation Buckeye 3190 to 3250 m', 'formation Buckeye 3190 m to 3250 m', 'formation Buckeye from 3190 to 3250 m', 'formation Buckeye from 3190 m to 3250 m', 'formation Buckeye at 3190 to 3250 m', 'formation Buckeye 3190-3250 m', 'formation Buckeye 3190 - 3250 m', 'Formation Buckeye 3190 to 3250 metres', 'formation Buckeye top 3190 base 3250 m', 'formation Buckeye, top at 3190 m, base at 3250 m', 'formation Buckeye between 3190 and 3250 m', 'formation Buckeye 3190 through 3250 m', 'formation Buckeye from 3190 down to 3250 m'].forEach((t) => {
      const R = run(null, t, m); assert.ok(R.ok, t + ': ' + said(R)); const f = R.M2.forms[0]; assert.strictEqual(f.name, 'Buckeye', t); near(assert, f.top_ft, top, t, 1e-3); near(assert, f.bot_ft, bot, t, 1e-3); }));
    let f = run(null, 'formation Lower sand 9000 ft to 9100 ft').M2.forms[0]; assert.deepStrictEqual([f.name, f.top_ft, f.bot_ft], ['Lower sand', 9000, 9100]);
    f = run(null, 'formation Buckeye 3190 to 3250 m sandstone').M2.forms[0]; assert.deepStrictEqual([f.name, f.rock], ['Buckeye', 'sand']);
    const q = run(null, 'formation Buckeye 3190 to at 3250 m'); assert.ok(/write: formation Buckeye from 3190 to 3250 m\./.test(said(q)), said(q));
    assert.strictEqual(run(null, 'formation Buckeye 3190 3250 m').errors[0].code, 'AMBIGUOUS');
  } },
  { name: 'RU3 tally paste: a new tubing string on a casing, two presses before a casing goes, joint length of single joints only', wp: WP, run(app, assert) {
    open(app); const S = app.win.WTS_schem, C = app.win.WTS_schem_cmd, pg = P(app), T = app.win.WTS_schem_ext.tally.test;
    const start = (t) => { pg.load(plain(C.plan(null, t, {}).M2), 't'); app.flush(10); const c = pg.model().strings; pg.api().setSid(c[c.length - 1].id); app.flush(5); };
    const paste = (t) => { pg.api().open('tallypaste', {}); app.flush(5); put(app, 'p.text', t); };
    ['9-5/8 47 lb/ft casing to 8500 ft', '9-5/8 47 lb/ft casing to 8500 ft\n7 29 lb/ft liner from 8300 ft to 10200 ft'].forEach((t) => {
      start(t); const cas = canon(pg.model().strings); paste(TALLY); assert.strictEqual(T.pasteNow().mode, 'new', 'the default on a casing or liner'); assert.ok(/New tubing string/.test(dlg(app).textContent));
      press(app, dlg(app), 'ptgo'); const M = plain(pg.model()), s = M.strings[M.strings.length - 1]; assert.strictEqual(canon(M.strings.slice(0, -1)), cas, 'the casing is as it was'); assert.deepStrictEqual([s.role, s.top_ft, s.rows.map((r) => r.kind).join(' ')], ['tubing', 0, 'thanger tubing packer muleshoe']); });
    // chosen by hand: the first press asks and says what goes, a change of the text takes the question back
    start('9-5/8 47 lb/ft casing to 8500 ft'); const cas = canon(pg.model().strings); paste(TALLY); put(app, 'p.mode', 'replace'); assert.ok(/tubing items and 9-5\/8" casing is a casing string\. Replacing takes 9-5\/8" casing out of the well/.test(dlg(app).textContent), dlg(app).textContent.slice(-600));
    press(app, dlg(app), 'ptgo'); assert.strictEqual(canon(pg.model().strings), cas); assert.ok(/Press again to replace 9-5\/8" casing/.test(dlg(app).textContent)); put(app, 'p.text', TALLY + '\nMule shoe\t1'); press(app, dlg(app), 'ptgo'); assert.strictEqual(canon(pg.model().strings), cas, 'asked again'); press(app, dlg(app), 'ptgo'); assert.notStrictEqual(canon(pg.model().strings), cas);
    // casing rows on a casing, and tubing rows on a tubing, go on as before
    start('9-5/8 47 lb/ft casing to 8500 ft'); paste('Item\tLength ft\nCasing 9-5/8" 47 lb/ft\t8400\nFloat shoe\t2'); assert.strictEqual(T.pasteNow().mode, 'replace'); assert.strictEqual(T.pasteNow().wrong, ''); pg.api().close();
    // joint length
    const J = (rows) => { pg.load(null, 't'); app.flush(5); paste('Item\tLength ft\n' + rows); press(app, dlg(app), 'ptgo'); return plain(pg.model()).strings[0]; };
    let s = J('Tubing 3-1/2" 9.3 lb/ft\t31.02\nTubing 3-1/2" 9.3 lb/ft\t30.88\nTubing 3-1/2" 9.3 lb/ft\t2400\nPacker\t6\nMule shoe\t1');
    near(assert, s.pipe.jt_ft, (31.02 + 30.88) / 2, 'the average of the two joints'); const long = s.rows.filter((r) => r.len_ft > 2000)[0]; assert.ok(long.count === undefined || long.count === Math.round(2400 / 30.95), 'the run: ' + long.count); assert.ok(s.rows.every((r) => !(r.jt_ft > 55)));
    s = J('Tubing 3-1/2" 9.3 lb/ft\t2400\nPacker\t6'); assert.ok(!(s.pipe.jt_ft > 0), 'a run alone says nothing about the joints'); assert.ok(s.rows[0].count === undefined);
    s = J('Tubing 3-1/2" 9.3 lb/ft (80 jts)\t2480\nPacker\t6'); near(assert, s.pipe.jt_ft, 31, 'from the count'); assert.strictEqual(s.rows[0].count, 80);
  } },
  { name: 'RU4 common tally names', wp: WP, opts: false, run(app, assert) {
    const R = plain(eng().C.readTable('Item\tLength ft\nTubing 3-1/2" 9.3 ppf L80 (245 jts)\t7595\nTubing 3-1/2" (3 jts)\t93\n7" Hydraulic set packer\t6\nTubing hanger 11" x 3-1/2"\t1\nQuite unknown thing\t2', {})), r = R.rows;
    assert.deepStrictEqual(r.map((x) => x.kind), ['tubing', 'tubing', null, 'thanger', null]); assert.deepStrictEqual([r[0].count, r[1].count, r[0].od_in, r[0].wt_ppf], [245, 3, 3.5, 9.3]);
    assert.ok(r[2].candidates.length > 2 && r[2].candidates.every((k) => /packer/i.test(eng().L.entry(k).name)), 'the packers are offered'); assert.ok(/Closest: /.test(r[2].issues[0].text)); assert.deepStrictEqual(r[4].candidates, []); assert.strictEqual(R.ok, false, 'nothing is guessed');
  } },
  { name: 'RU5 largest, smallest and total say what is missing', wp: WP, opts: false, run(app, assert) {
    const X = eng(), N = X.win.WTS_schem_shop, M = well(), t = M.strings.filter((s) => s.role === 'tubing')[0], i = t.rows.findIndex((r) => r.kind === 'packer');
    let r = N.fromRows(M, t.id, t.rows.slice(i, i + 3).map((x) => x.id), {}); assert.ok(r.ok, JSON.stringify(r.error)); const id = r.id || N.list(r.M)[0].id, a = N.get(r.M, id);
    const h = N.sheet(r.M, id, {}).html.replace(/<[^>]+>/g, ' '); assert.ok(/Largest OD\s+Not known: 2 items have no OD \(3\.5 in of the sizes entered\)/.test(h), h.slice(0, 700)); assert.strictEqual((h.match(/Smallest bore\s+Not known: 2 items have no ID/g) || []).length, 2, 'the head and the drift block');
    assert.ok(N.steps(a)[0].open.some((x) => /^2 items have no OD or no ID/.test(x))); assert.ok(/of the sizes entered: 2 items have no OD/.test(JSON.stringify(N.book(r.M, id, {}))));
    assert.strictEqual(N.drift(a).fits, null, 'no green tick with a blank bore'); assert.ok(N.steps(a)[2].open.some((x) => /not compared with 2 items without a bore/.test(x)));
    a.rows.forEach((q) => { r = N.setRow(r.M, id, q.id, { od_in: 4.5, id_in: 2.992 }); }); const full = N.sheet(r.M, id, {}).html.replace(/<[^>]+>/g, ' '); assert.ok(/Largest OD\s+4\.5 in/.test(full) && !/Not known/.test(full)); assert.strictEqual(N.drift(N.get(r.M, id)).fits, true);
    const lo = plain(X.S.leftOut(M)); assert.deepStrictEqual([lo.noId, lo.noOd, lo.nom], [5, 5, 5]);
    const wb = JSON.stringify(plain(X.win.WTS_schem_io.book(M, X.S.ctxOf(M), {}))); ['Smallest entered ID', 'Rows without an ID, not in that comparison', 'Rows without an OD, counted as pipe there', 'Rows left out of that weight'].forEach((w) => assert.ok(wb.includes(w), 'the workbook: ' + w));
    const sh = X.win.WTS_schem_sheet.build(M, X.S.ctxOf(M), { views: 'simple', client: {}, date: '2026-01-01' }); assert.ok(sh.ok && /Smallest entered ID \(5 blank\)/.test(JSON.stringify(sh.sheets)), 'the sheet');
  } },
  { name: 'RU6 a second press before what is drawn is replaced', wp: WP, run(app, assert) {
    open(app); const pg = P(app), L = app.win.WTS_schem_lib, W = app.win.WTS_wp_model; pg.load(L.SAMPLES.a1.build(), 't'); app.flush(10); const was = () => canon(plain(pg.model()));
    W.write({ strings: [{ kind: 'tubing', id: 2.992, od: 3.5, wall: 0.254, rough: 0.0006, topMd: 0, botMd: 9000 }, { kind: 'casing', id: 6.276, od: 7, wall: 0.362, rough: 0.0006, topMd: 0, botMd: 9500 }] });
    const twice = (o, name, v) => { const a = was(); pg.api().open(o[0], o[1]); app.flush(10); press(app, dlg(app), name, v); assert.strictEqual(was(), a, name + ': the first press asks'); assert.ok(/Press again/.test(dlg(app).textContent), name); press(app, dlg(app), name, v); assert.notStrictEqual(was(), a, name + ': the second does it'); pg.undo(); app.flush(10); assert.strictEqual(was(), a, name + ': undo'); };
    twice(['well', { sec: 'wp' }], 'wpin'); twice(['start', { path: 'wp' }], 'wpin'); twice(['start', { path: 'examples' }], 'exload', 'c3'); twice(['start', { path: 'casing' }], 'stgo');
    // a schematic file: the picker opens at the second press, at once when nothing or only an untouched example is drawn
    const bt = () => UI.rows(app, 'file').filter((r) => /^Open a schematic file|^Press again to replace/.test(r.label))[0], pick = () => app.document.querySelectorAll('input[data-wsh-file]').length;
    pg.commit(app.win.WTS_schem.op.setDoc(pg.model(), { title: 'Mine' }), 'Title'); app.flush(10); const label = bt().label; bt().run(); app.flush(5); let b2 = bt(); assert.ok(/^Press again to replace/.test(b2.label) && pick() === 0, 'asked: ' + b2.label); b2.run(); app.flush(5); assert.strictEqual(pick(), 1); assert.strictEqual(bt().label, label);
    // another press in between takes the question back
    const a = was(); pg.api().open('start', { path: 'examples' }); app.flush(5); press(app, dlg(app), 'exload', 'c3'); press(app, dlg(app), 'exload', 'd4'); assert.strictEqual(was(), a);
  } },
  { name: 'RU7 one wording of a changed revision, and moves with both depths', wp: WP, run(app, assert) {
    open(app); const pg = P(app), S = app.win.WTS_schem, H = app.win.WTS_schem_sheet, F = app.win.WTS_schem_fmt; pg.load(app.win.WTS_schem_lib.SAMPLES.a1.build(), 't'); app.flush(10);
    const res = () => app.el('wsb_res').textContent, cl = app.win.WTS_schem_ext.sheet.client(); pg.commit(S.rev.issue(pg.model(), { rev: 'A', status: 'For review', date: '2026-01-01', client: cl }), 'A'); app.flush(20);
    assert.strictEqual(plain(H.revText(pg.model(), cl)).text, 'A'); assert.ok(/RevisionA(?!\s*\+)/.test(res().replace(/\s+/g, ' ').replace('Revision A', 'RevisionA')), 'as issued');
    const t = pg.model().strings.filter((s) => s.role === 'tubing')[0], pk = t.rows.filter((r) => r.kind === 'packer')[0]; pg.commit(S.op.moveTo(pg.model(), t.id, pk.id, 7505, { mode: 'fit' }), 'm'); app.flush(20);
    const c = plain(H.changes(pg.model(), cl)); assert.deepStrictEqual(c.items.map((i) => H.changeText(i, F.view ? F.view() : F)), ['Production packer moved from 7,510.00 ft to 7,505.00 ft'], JSON.stringify(c.items)); assert.strictEqual(c.n, 1);
    assert.ok(res().includes('A + changes, not issued'), 'the results, and every report made of them'); assert.strictEqual(plain(H.revText(pg.model(), cl)).short, 'A + changes');
    const sh = H.build(pg.model(), S.ctxOf(pg.model()), { views: 'simple', client: cl, date: '2026-01-01' }); assert.ok(JSON.stringify(sh.sheets).includes('A + changes'));
    const wb = JSON.stringify(plain(app.win.WTS_schem_io.book(pg.model(), S.ctxOf(pg.model()), { client: cl }))); assert.ok(wb.includes('A + changes, not issued'));
    // the distance of a packer is to the next perforations, not to the top ones (user-10)
    pg.load(app.win.WTS_schem_lib.SAMPLES.d4.build(), 't'); app.flush(10); const fits = app.el('wsb_pkl').textContent; assert.ok(/ above the next perforations/.test(fits) && !/top perforation/.test(fits), fits); pg.load(plain(app.win.WTS_schem_lib.SAMPLES.a1.build()), 't'); app.flush(10); pg.commit(S.rev.issue(pg.model(), { rev: 'A', status: 'For review', date: '2026-01-01', client: cl }), 'A'); app.flush(10);
    // another size is a change of its own, never folded away
    const q = plain(pg.model()), run0 = q.strings.filter((s) => s.id === t.id)[0].rows.filter((r) => r.kind === 'tubing')[0]; run0.grade = 'P110'; assert.ok(plain(H.changes(q, cl)).items.some((i) => i.type === 'row' && i.name === 'Tubing'));
  } },
  { name: 'RU8 cement to surface ends at ground level or the seabed; the examples start at the wellhead', wp: WP, opts: false, run(app, assert) {
    const X = eng(), toc = (R, k) => R.M2.strings.filter((s) => s.kind === k)[0].toc_ft;
    [['datum rkb 100 ft\nground level 82 ft\n', 18], ['datum rkb 100 ft\noffshore\nwater depth 250 ft\n', 350], ['', 0]].forEach(([ref, d]) => ['cemented to surface', 'cement to surface', 'TOC surface', 'TOC at surface', 'cement top at surface', 'cemented back to surface'].forEach((w) => ['13-3/8 surface casing 68 lb/ft to 2000 ft, ' + w, '13-3/8 surface casing 68 lb/ft to 2000 ft\n' + w].forEach((t) => { const R = run(null, ref + t); assert.ok(R.ok, t + ': ' + said(R)); near(assert, toc(R, 'surface'), d, t); })));
    near(assert, toc(run(null, '13 3/8 surface casing 68 lb/ft to 650 m, cemented to 200 m'), 'surface'), 200 / FT, 'a depth', 1e-3); near(assert, toc(run(null, '13 3/8 surface casing 68 lb/ft to 650 m cemented to surface'), 'surface'), 0, 'without the comma');
    const e = run(null, '13 3/8 casing 68 lb/ft to 650 m, cemented to nowhere'); assert.ok(!e.ok && /"nowhere"/.test(said(e)) && !/0 ft/.test(said(e)), 'the words typed: ' + said(e));
    ['c3', 'd4', 'e5', 'f6', 'g7', 'i9'].forEach((k) => { const M = well(k), g = M.ref.elev_ft - M.ref.gl_ft; assert.ok(g > 10, k); M.strings.forEach((s) => { if (s.kind !== 'liner' && !s.in) near(assert, s.top_ft, g, k + ' ' + s.name, 1e-6); if (s.toc_ft !== null && s.role === 'casing') assert.ok(s.toc_ft >= g - 1e-6, k + ' cement'); });
      assert.deepStrictEqual(plain(X.S.checks(M, X.S.ctxOf(M))).filter((c) => c.sev !== 'note').map((c) => c.text), [], k + ': no open check');
      // the tree and the wellhead stand on the casing, between the reference line and the ground
      const L = X.D.layout(M, X.S.ctxOf(M), { width: 900, height: 700 }), sv = X.D.svg(M, X.S.ctxOf(M), { width: 900, height: 700 }).svg; assert.ok(L.map.yOf(g) - L.map.yOf(0) > 60, k + ': room for the tree'); assert.ok(/>Wellhead</.test(sv) && />Tree</.test(sv), k); });
    const h = well('h8'), sb = h.ref.elev_ft + h.ref.water_ft; h.strings.filter((s) => s.kind === 'conductor' || s.kind === 'surface').forEach((s) => assert.strictEqual(s.toc_ft, sb, s.name));
    // whatever depth is typed or stored (0 ft, or the ground level entered after the cement), the drawing and the probe have no cement in the air or in the sea
    const cem = (M, g, off) => { const o = { width: 900, height: 700 }, c = X.S.ctxOf(M), y = X.D.layout(M, c, o).map.yOf(g), sv = X.D.svg(M, c, o).svg, ys = [...sv.matchAll(/<rect x="[^"]*" y="([-\d.]+)"[^>]*url\(#[^)]*p-cement\)/g)].map((q) => +q[1]); assert.ok(ys.length > 3); if (!off) assert.ok(Math.min(...ys) >= y - 1.01, 'cement at ' + Math.min(...ys) + ' above ' + y);
      const tv = X.D.trueView(M, c, o), bands = [...tv.svg.matchAll(/<path d="M[-\d.]+ ([-\d.]+)[^>]*stroke-width="([\d.]+)"[^>]*data-part="cement"/g)].map((q) => [+q[1], +q[2]]), wide = Math.max(...bands.map((q) => q[1])); assert.ok(bands.length > 2, 'True view: ' + bands.length);
      bands.filter((q) => !off || q[1] === wide).forEach((q) => assert.ok(q[0] >= tv.map.yOf(g) - 0.2, 'True view: cement at ' + q[0] + ' above ' + tv.map.yOf(g)));
      const pc = (md) => plain(X.D.probe(M, c, md)).casing.filter((q) => q.cement).map((q) => q.name); assert.ok(pc(g + 5).length); return pc(g - 5); };
    const T0 = run(null, '20 conductor 94 lb/ft to 150 ft, TOC 0\n13-3/8 surface casing 68 lb/ft to 2000 ft, TOC 0\ndatum rkb 100 ft\nground level 82 ft'); assert.ok(T0.ok, said(T0)); assert.deepStrictEqual(T0.M2.strings.map((s) => s.toc_ft), [0, 0], 'the depth stays as typed'); assert.deepStrictEqual(cem(T0.M2, 18), []);
    const old = JSON.parse(fs.readFileSync(path.join(__dirname, '_schem-samples-60a.json'), 'utf8')); ['c3', 'g7'].forEach((k) => assert.deepStrictEqual(cem(old[k], old[k].ref.elev_ft - old[k].ref.gl_ft), [], k));
    assert.deepStrictEqual(cem(old.h8, 370, true), ['Surface casing'], 'offshore: between two casings it may stand above the seabed, round the conductor not');
  } },
  { name: 'RU9 the phrases of the release notes, in the order printed', wp: WP, opts: false, run(app, assert) {
    const html = fs.readFileSync(path.join(__dirname, '..', '..', 'well-testing-app.html'), 'utf8'), at = html.indexOf("ver:'v6.0'"), item = /'Build it by typing', '([^\n]*)'\]/.exec(html.slice(at, at + 9000))[1], ph = [...item.matchAll(/&ldquo;(.*?)&rdquo;/g)].map((m) => m[1]);
    assert.ok(ph.length >= 5, ph.join(' | '));
    [0, 1].forEach((m) => { let M = null; ph.forEach((t) => { const R = run(M, t, m); assert.ok(R.ok && !R.ask, t + ': ' + said(R)); assert.ok(!/read in|below the total depth/.test(said(R).replace(/was read as/g, '')), t + ': ' + said(R)); M = R.M2; });
      assert.deepStrictEqual(M.strings.map((s) => s.role), ['casing', 'casing', 'tubing']); assert.ok(M.perfs.length === 1 && M.perfs[0].top_ft > 10000); assert.deepStrictEqual(plain(eng(m).S.checks(M, null)).filter((c) => c.sev === 'error').map((c) => c.text), []); });
    assert.ok(/No size was given/.test(said(run(null, 'tubing to 3200 m')))); assert.ok(/No size was given/.test(said(run(null, 'casing to 2000 m'))));
  } },
  { name: 'RU10 total depth at the shoe, hanger in the wellhead, test string without casing, True view legs, surface equipment, example names', wp: WP, opts: false, run(app, assert) {
    const X = eng(), ck = (M) => plain(X.S.checks(M, X.S.ctxOf(M)));
    const W = run(null, '9-5/8 47 lb/ft casing to 2100 m\n7 liner 29 lb/ft from 2000 m to 3300 m\nTD 3300 m').M2; assert.ok(!ck(W).some((c) => c.code === 'OPENHOLE_IN_CASING'));
    const H = run(null, '9-5/8 47 lb/ft casing to 8500 ft\n3-1/2 9.3 lb/ft tubing to 8000 ft\ntubing hanger at 0 ft, od 10.9 in\npacker at 7000 ft, od 10.9 in').M2, bad = ck(H).filter((c) => /too wide/.test(c.text)).map((c) => c.text); assert.strictEqual(bad.length, 1, bad.join('; ')); assert.ok(/packer/i.test(bad[0]));
    const hg = H.strings[1].rows.filter((r) => r.kind === 'thanger')[0]; assert.ok(/sits in the wellhead/.test(plain(X.S.fitAt(H, hg.id)).text));
    const k = plain(X.L.fits(Object.keys(X.L.TEMPLATES).filter((q) => (X.L.TEMPLATES[q].needs || {}).cased)[0], null, { bottom_ft: 9800 })); assert.strictEqual(k.text, 'Draw the casing first: this test string is for a cased hole.');
    const D = well('d4'), sv = X.D.trueView(D, X.S.ctxOf(D), { width: 1000, height: 760 }).svg; assert.ok(/Hold 48\.0\u00b0/.test(sv) && /48\.0\u00b0 to 55\.0\u00b0/.test(sv) && /slow build/.test(sv) && !/51\.5\u00b0/.test(sv)); assert.strictEqual((sv.match(/<text[^>]*>Kick-off point</g) || []).length, 1);
    Object.keys(X.L.SAMPLES).forEach((q) => { const c = Object.values(plain(X.S.codes(well(q)))); assert.strictEqual(new Set(c).size, c.length, q + ': no code twice in a well'); });
    ['add christmas tree', 'christmas tree at 2500 m', 'add blowout preventer'].forEach((t) => { const R = run(well(), t); assert.ok(!R.ok && /Surface equipment/.test(said(R)) && !/for example/.test(said(R)), said(R)); });
    assert.strictEqual(new Set(Object.values(X.L.SAMPLES).map((s) => s.what)).size >= 8, true); assert.ok(Object.values(X.L.SAMPLES).every((s) => s.what && s.what.length <= 24));
  } },
];
