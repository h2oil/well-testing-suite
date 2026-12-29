// Release 6.1, lane L4 (docs/V61-PLAN.md section 10, item 4.1): the card "Coiled tubing or velocity string" on tab ④ of Well Integrity and its result.
'use strict';
const F = require('./_v5x-52-shapes.js');
const WP = 'V61-L4', J = (x) => JSON.parse(JSON.stringify(x));
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const seed = (app, mut) => { const r = J(F.FIXTURE_RECORD); if (mut) mut(r); app.storage.setItem('wts_wellperf_model', JSON.stringify(r)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS })); };
const open = (app) => { app.hook.nav('integrity'); app.flush(300); app.click('ig_tab_4'); };
const titles = (app) => app.findAll('#ig_res .rbox-title').map((e) => e.textContent.replace(/Every depth$/, ''));      // 6.6: without the switch of the load-case tables
const act = (app, a, i) => app.click(app.findAll('#ig_ct_card [data-act="' + a + '"]')[i || 0]);
const set = (app, o) => Object.keys(o).forEach((k) => { const id = 'ig_ct_' + k; if (app.el(id).tagName === 'SELECT') app.select(id, String(o[k])); else app.input(id, String(o[k])); });
const row = (app, l) => { const r = app.findAll('#ig_ct_box .rrow').find((x) => txt(x.querySelector('.rl')).indexOf(l) === 0); return r ? txt(r.querySelector('.rv')) : null; };
const rec = (app) => { const m = app.win.WTS_wp_model.read(); return m.integrity.ct ? J(m.integrity.ct) : null; };
const sum = (app) => txt(app.findAll('#ig_res .rbox').find((b) => txt(b.querySelector('.rbox-title')) === 'Integrity summary'));
const FULL = { s0_od: 1.5, s0_wall: 0.125, grade: 'CT80', bot: 10000, host: 2.992, inppg: 8.6, outppg: 8.6, pin: 3000, whp: 3000, end: 'open' };

module.exports = [
  { name: 'CTU1 without a record: a closed card outside the report, no result box, no state, no row', wp: WP, run(app, assert) {
    seed(app); open(app); const c = app.el('ig_ct_card'); assert.ok(c.classList.contains('rp-skip')); assert.strictEqual(app.findAll('#ig_ct_card input, #ig_ct_card select').length, 0);
    assert.ok(!app.el('ig_ct_box') && !/Coiled/.test(txt(app.el('ig_res'))) && !('ct' in app.win.WTS_state.integrity));
    act(app, 'wct-open'); assert.ok(app.el('ig_ct_s0_od') && c.classList.contains('rp-skip')); assert.strictEqual(rec(app), null, 'opening writes nothing'); assert.ok(!app.el('ig_ct_box'));
  } },
  { name: 'CTU2 typed in: what is missing is named, then the known answer; one row in the summary, the state, the report and its template; removed again', wp: WP, run(app, assert) {
    seed(app); open(app); const t0 = titles(app); act(app, 'wct-open'); set(app, { s0_od: 1.5 });
    assert.ok(!app.el('ig_ct_card').classList.contains('rp-skip')); assert.match(txt(app.el('ig_ct_box')), /Still to enter: wall, end depth, yield strength/); assert.strictEqual(app.win.WTS_state.integrity.ct.verdict, 'incomplete'); assert.match(sum(app), /Coiled tubing check⚠ not worked out — see its own box/);
    set(app, FULL); assert.strictEqual(app.el('ig_ct_yp').value, '80000', 'the grade fills a blank yield');
    assert.strictEqual(row(app, 'Weight at the injector'), '10,640 lbf'); assert.match(row(app, 'Balance depth'), /^3,32[56] ft MD$/); assert.strictEqual(row(app, 'Collapse'), '⚠ collapse rating needed'); assert.match(sum(app), /⚠ rating needed — see its own box/);
    assert.strictEqual(app.win.WTS_state.integrity.ct.verdict, 'needsRating'); assert.strictEqual(app.win.WTS_state.integrity.ct.governing.kind, 'collapse'); assert.ok(!/✓ Every/.test(txt(app.el('ig_ct_box'))));
    set(app, { coll: 8000 }); assert.match(txt(app.el('ig_ct_box')), /✓ Every check is within/); assert.match(sum(app), /Coiled tubing check✓ pass — see its own box/);
    assert.deepStrictEqual(titles(app).filter((t) => t !== 'Coiled tubing check'), t0, 'the other boxes stay in their order');
    const m = app.win.collectPageReport(app.el('pgBody'), { charts: false }), T = app.win.WTS_reportTpl, tpl = T.resolve('wellintegrity'), bl = T.blocksFor(tpl && tpl.template ? tpl.template : tpl, 'integrity');
    assert.ok(m.results.some((s) => s.title === 'Coiled tubing check')); assert.ok(/Coiled tubing check/.test(JSON.stringify(T.applyBlocks(m.results, bl).filter((s) => s.title === 'Integrity summary'))), 'the row is in the template');
    assert.ok(app.findAll('#ig_res .ig-notes').every((d) => txt(d).length <= 600)); assert.ok(app.findAll('#ig_res .ig-notes').some((d) => /reel and the guide arch/.test(txt(d)))); assert.ok(JSON.stringify(rec(app)).length < 1500);
    assert.deepStrictEqual([rec(app).use, rec(app).src, rec(app).sec, rec(app).whp_psig], ['job', 'user', [{ od_in: 1.5, wall_in: 0.125, len_ft: null }], 3000]);
    act(app, 'wct-del'); assert.strictEqual(rec(app), null); assert.ok(!app.el('ig_ct_box') && !/Coiled/.test(txt(app.el('ig_res')))); assert.deepStrictEqual(titles(app), t0); assert.ok(app.win.WTS_wp_model.read().integrity.packer.md === 10000, 'the other keys stay');
  } },
  { name: 'CTU3 a value that cannot be used is stored and refused; a yield typed against the grade is asked; sections added and removed; no well needed', wp: WP, run(app, assert) {
    seed(app); open(app); act(app, 'wct-open'); set(app, FULL); set(app, { coll: 8000, bot: 10400 }); assert.match(txt(app.el('ig_ct_box')), /✗ The end depth is below the last survey station/); assert.strictEqual(rec(app).botMd, 10400); assert.strictEqual(app.win.WTS_state.integrity.ct.verdict, 'refused');
    set(app, { bot: 10000, yp: 75000 }); assert.match(txt(app.el('ig_ct_box')), /The grade CT80 has 80,000 psi, but 75,000 psi is typed/); set(app, { grade: 'CT90' }); assert.strictEqual(rec(app).Yp_psi, 75000, 'a typed yield stays'); set(app, { grade: '' }); assert.ok(row(app, 'Weight at the injector'));
    act(app, 'wct-add'); set(app, { s0_len: 4000, s1_od: 1.5, s1_wall: 0.109 }); assert.match(row(app, 'String'), /4,000 ft \+ .*6,000 ft/); act(app, 'wct-cut'); assert.strictEqual(rec(app).sec.length, 1); assert.match(txt(app.el('ig_ct_box')), /do not add up/);
    // a well model without strings: the box and the row still show
    const ct = rec(app); ct.sec[0].len_ft = null; seed(app, (r) => { r.strings = []; r.integrity = { v: 1, ct }; }); app.storage.setItem('wts_page_wellperf', '{"f":{}}'); app.hook.nav('home'); app.flush(50); open(app);
    assert.strictEqual(app.win.WTS_state.integrity.ok, false); assert.ok(row(app, 'Weight at the injector')); assert.match(sum(app), /Coiled tubing check/);
  } },
  { name: 'CTU4 Metric shows and reads metric, stores field units; the result is the same', wp: WP, run(app, assert) {
    seed(app); open(app); act(app, 'wct-open'); set(app, FULL); const a = app.win.WTS_wp_integrity.ct(rec(app), {}).injector_lbf;
    app.win.WTS_units.setSystem('metric'); app.flush(50); assert.strictEqual(app.el('ig_ct_s0_od').value, '38.1'); assert.match(txt(app.el('ig_ct_s0_od').closest('.fg-item')), /\(mm\)/); assert.near(Number(app.el('ig_ct_bot').value), 3048, 0.01);
    assert.ok(!/\d (psi|psig|ft|lbf|in|ppg|lb\/ft)\b/.test(app.findAll('#ig_ct_box .rrow').map(txt).join(' ')), 'no field unit left'); assert.match(row(app, 'Weight at the injector'), /^47,331 N$/);
    app.input('ig_ct_s0_wall', '3.175'); assert.near(rec(app).sec[0].wall_in, 0.125, 1e-9); assert.near(app.win.WTS_wp_integrity.ct(rec(app), {}).injector_lbf, a, 0.01); app.win.WTS_units.setSystem('imperial'); app.flush(50); assert.strictEqual(app.el('ig_ct_s0_wall').value, '0.125');
  } },
  { name: 'CTU7 the smallest bore of a copy: seal bore and ID, the smaller; a tool without either, or a no-go nipple with a seal bore only, is named and the bore stays blank', wp: WP, run(app, assert) {
    const S = app.win.WTS_schem, copy = (mut) => {
      const M = J(app.win.WTS_schem_lib.SAMPLES.a1.build()), T = M.strings.find((s) => s.role === 'tubing');
      T.rows.forEach((r) => { const k = S.kindInfo(r.kind, 'tubing'); if (!k.pipe) r.id_in = 2.9; }); mut(T.rows.find((r) => r.kind === 'nipple'), T);
      const r = S.op.addInner(M, { in: T.id, kind: 'work', pipe: { kind: 'ct', od_in: 1.5, id_in: 1.25 }, top_ft: 0, bot_ft: 7590, name: 'CT job' }); if (!r.ok) throw new Error(JSON.stringify(r.error));
      S.store.write(r.M, { reason: 'test' }); act(app, 'wct-del'); act(app, 'wct-open'); act(app, 'wct-schem'); return rec(app).hostId_in;
    };
    seed(app); open(app); act(app, 'wct-open'); set(app, { bot: 100 });
    assert.strictEqual(copy((n) => { n.id_in = null; n.sealBore_in = 2.75; }), 2.75); assert.ok(!/smallest bore/.test(txt(app.el('ig_ct_msg'))));
    assert.strictEqual(copy((n) => { n.id_in = 2.65; n.sealBore_in = 2.75; }), 2.65); assert.strictEqual(copy(() => {}), 2.9);
    assert.strictEqual(copy((n) => { n.id_in = null; n.name = 'LN 2'; }), null); assert.match(txt(app.el('ig_ct_msg')), /no ID in the schematic for LN 2\)/);
    assert.strictEqual(copy((n) => { n.kind = 'nogo'; n.id_in = null; n.sealBore_in = 2.75; }), null, 'the no-go is smaller than its seal bore');
    // the engine refuses a string that does not pass the nipple
    assert.match(app.win.WTS_wp_integrity.ct({ use: 'job', topMd: 0, botMd: 7590, sec: [{ od_in: 2.875, wall_in: 0.156, len_ft: null }], Yp_psi: 80000, collapse_psi: 8000, hostId_in: 2.75, end: 'open', inPpg: 8.6, outPpg: 8.6, pIn_psig: 0, whp_psig: 0 }, {}).errors[0], /does not pass/);
  } },
  { name: 'CTU8 a copy of another pipe takes the collapse rating away, a lost bore and a changed use are named before; the same pipe keeps its rating; every drawn weight is compared', wp: WP, run(app, assert) {
    const S = app.win.WTS_schem, M = J(app.win.WTS_schem_lib.SAMPLES.a1.build()), T = M.strings.find((s) => s.role === 'tubing').id, msg = () => txt(app.el('ig_ct_msg'));
    const put = (pipe, mut) => { const r = S.op.addInner(J(M), { in: T, kind: 'work', pipe: Object.assign({ kind: 'ct', grade: 'CT80' }, pipe), top_ft: 0, bot_ft: 7000, name: 'CT job' }); if (!r.ok) throw new Error(JSON.stringify(r.error)); const N = J(r.M); if (mut) mut(N.strings.find((s) => s.in === T), N); const w = S.store.write(N, { reason: 'test' }); if (!w.ok) throw new Error(JSON.stringify(w)); };
    seed(app); open(app); act(app, 'wct-open'); set(app, Object.assign({}, FULL, { bot: 7000, host: 2.75, end: 'closed', coll: 8000 })); assert.match(txt(app.el('ig_ct_box')), /✓ Every check/);
    put({ od_in: 2, id_in: 1.782 }); act(app, 'wct-schem');
    assert.match(msg(), /smallest bore 2\.75 in by blank/); assert.match(msg(), /collapse rating 8,000 psi by blank/); assert.match(msg(), /size 1\.5 in × 0\.125 in by 2 in × 0\.109 in/); assert.strictEqual(rec(app).collapse_psi, 8000, 'nothing changed yet');
    act(app, 'wct-fill'); assert.strictEqual(rec(app).collapse_psi, null); assert.match(msg(), /enter it: .*collapse rating of this pipe/); set(app, { host: 2.75 }); assert.strictEqual(row(app, 'Collapse'), '⚠ collapse rating needed'); assert.ok(!/✓ Every/.test(txt(app.el('ig_ct_box'))));
    // the same pipe again: the rating typed for it stays
    set(app, { coll: 6000 }); act(app, 'wct-schem'); assert.ok(!/collapse rating 6/.test(msg())); act(app, 'wct-fill'); assert.strictEqual(rec(app).collapse_psi, 6000);
    // hung on the card, a job in the drawing
    set(app, { use: 'hung', top: 0 }); act(app, 'wct-schem'); assert.match(msg(), /used as hung string by job string/); assert.strictEqual(rec(app).use, 'hung'); act(app, 'wct-fill'); assert.strictEqual(rec(app).use, 'job');
    // two sizes: the second one is drawn with a weight that its size does not give
    put({ od_in: 1.5, id_in: 1.25 }, (c, N) => { const a = c.rows[0]; a.len_ft = 4000; a.wt_ppf = 1.836; a.od_in = 1.5; a.id_in = 1.25; delete a.jt_ft; delete a.count; delete a.lens_ft; c.rows.splice(1, c.rows.length, Object.assign(J(a), { id: 'r' + N.next, len_ft: 3000, id_in: 1.282, wt_ppf: 3 })); N.next++; });
    act(app, 'wct-del'); act(app, 'wct-open'); act(app, 'wct-schem'); assert.deepStrictEqual(rec(app).sec, [{ od_in: 1.5, wall_in: 0.125, len_ft: 4000 }, { od_in: 1.5, wall_in: 0.109, len_ft: null }]);
    assert.match(msg(), /says 3 lb\/ft for 1\.5 in × 0\.109 in, the size gives 1\.6\d* lb\/ft/); assert.ok(!/1\.836/.test(msg()), 'the first section agrees');
  } },
  { name: 'CTU9 a job string above the stripper: the box says where; a unit slip of the density is refused; a damaged record keeps its card', wp: WP, run(app, assert) {
    seed(app); open(app); act(app, 'wct-open'); set(app, Object.assign({}, FULL, { end: 'closed', coll: 8000, pin: 11000, whp: 5000 }));
    assert.match(row(app, 'Burst'), /^✗ SF 1\.06 against 1\.10? at 0 ft MD, above the stripper with the atmosphere outside$/); assert.match(txt(app.el('ig_ct_box')), /✗ At least one/); assert.ok(!/undefined/.test(txt(app.el('ig_ct_box')))); assert.match(txt(app.el('ig_res')), /also above the stripper/);
    app.win.WTS_units.setSystem('metric'); app.flush(50); app.input('ig_ct_inppg', '1030.5'); assert.match(txt(app.el('ig_ct_box')), /✗ The fluid density inside is out of range/); assert.ok(rec(app).inPpg > 8000, 'the entry is kept'); assert.strictEqual(row(app, 'Weight at the injector'), null); app.win.WTS_units.setSystem('imperial'); app.flush(50);
    for (const ct of [{}, { sec: 'x' }, { use: 'job', sec: [null] }, { use: 7, sec: [{ od_in: '1.5' }], test: 3, grade: {} }]) {
      app.hook.nav('home'); app.flush(50); seed(app, (r) => { r.integrity = Object.assign({}, r.integrity, { ct }); }); open(app); const w = JSON.stringify(ct);
      assert.ok(app.el('ig_ct_card') && app.el('ig_ct_s0_od'), w); assert.match(txt(app.el('ig_ct_box')), /Still to enter/, w); act(app, 'wct-del'); assert.strictEqual(rec(app), null, w); assert.ok(!app.el('ig_ct_box'), w);
    }
  } },
  { name: 'CTU5 copies: from the schematic with the drawn weight compared, a list when there are several, no injection string; from the well model; a typed value named first', wp: WP, run(app, assert) {
    const S = app.win.WTS_schem, M = J(app.win.WTS_schem_lib.SAMPLES.a1.build()), T = M.strings.find((s) => s.role === 'tubing').id;
    const inner = (B, o) => { const r = S.op.addInner(B, Object.assign({ in: T, kind: 'work', pipe: { kind: 'ct', od_in: 1.5, id_in: 1.25, wt_ppf: 2.2, grade: 'CT80' }, top_ft: 0, bot_ft: 6000, name: 'CT job' }, o)); if (!r.ok) throw new Error(JSON.stringify(r.error)); return J(r.M); };
    seed(app); open(app); act(app, 'wct-open'); act(app, 'wct-schem'); assert.match(txt(app.el('ig_ct_msg')), /no coiled tubing/); assert.strictEqual(rec(app), null);
    S.store.write(inner(M, { inject: { set_psi: 900 } }), { reason: 'test' }); act(app, 'wct-schem'); assert.match(txt(app.el('ig_ct_msg')), /no coiled tubing/, 'an injection string is not offered');
    const one = inner(M); S.store.write(one, { reason: 'test' }); act(app, 'wct-schem'); let r = rec(app);
    assert.deepStrictEqual([r.use, r.topMd, r.botMd, r.sec, r.grade, r.Yp_psi], ['job', 0, 6000, [{ od_in: 1.5, wall_in: 0.125, len_ft: null }], 'CT80', 80000]); assert.match(r.src, /^schematic:/); assert.strictEqual(r.hostId_in, null, 'tools without an ID: not known'); assert.match(txt(app.el('ig_ct_msg')), /enter it: smallest bore \(no ID in the schematic for /);
    assert.strictEqual(r.end, null); assert.strictEqual(r.inPpg, null); assert.match(txt(app.el('ig_ct_msg')), /schematic says 2\.2 lb\/ft, the size gives 1\.836 lb\/ft/);
    // typed values: named, and replaced on the second press only
    set(app, { bot: 7000 }); act(app, 'wct-schem'); assert.match(txt(app.el('ig_ct_msg')), /replaces what is typed: end depth 7,000 ft by 6,000 ft/); assert.strictEqual(rec(app).botMd, 7000); act(app, 'wct-fill'); assert.strictEqual(rec(app).botMd, 6000);
    S.store.write(inner(inner(M, { bot_ft: 3000 }), { top_ft: 4000, bot_ft: 6000, hang: 'sealed', kind: 'tubing', name: 'VS' }), { reason: 'test' }); set(app, { bot: 5000 }); act(app, 'wct-schem'); assert.strictEqual(app.findAll('#ig_ct_card [data-act="wct-pick"]').length, 2); assert.strictEqual(rec(app).botMd, 5000, 'nothing picked');
    act(app, 'wct-del'); act(app, 'wct-open'); act(app, 'wct-model'); r = rec(app); assert.deepStrictEqual([r.use, r.topMd, r.botMd, r.sec[0].od_in, r.sec[0].wall_in, r.hostId_in, r.grade, r.src], ['hung', 0, 10000, 3.5, 0.254, 6.276, null, 'model:0']);
  } },
  { name: 'CTU6 stretch and pull test on the card', wp: WP, run(app, assert) {
    seed(app); open(app); act(app, 'wct-open'); set(app, FULL); set(app, { pin: 0, whp: 0 }); assert.strictEqual(row(app, 'Stretch against'), '55.5 in'); assert.strictEqual(row(app, 'Free length'), null);
    set(app, { f1: 16000 }); assert.match(row(app, 'Free length'), /^no number\. Still to enter: second pull, measured stretch/); set(app, { f2: 21000, st: 30 }); assert.match(row(app, 'Free length'), /^8,099 ft$/); assert.ok(row(app, 'Weight at the injector'));
    set(app, { f1: '', f2: '', st: '' }); assert.strictEqual(rec(app).test, null); assert.ok(!/NaN|undefined|null/.test(txt(app.el('ig_ct_box'))));
  } },
  { name: 'CTU10 a factor that is just missed is not shown as the design factor (review of 6.1, N3)', wp: WP, run(app, assert) {
    seed(app); open(app); act(app, 'wct-open'); set(app, Object.assign({}, FULL, { grade: '', yp: 34470 })); assert.match(row(app, 'Tension on the pipe body'), /^✗ SF 1\.299 against 1\.3 /);
  } }
];
