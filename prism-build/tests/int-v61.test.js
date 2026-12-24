// Release 6.1, integration (docs/V61-PLAN.md section 14.2): the seams between the lanes, on the real pages and engines (no doubles).
//
//   IV1  typed on the page: an injection string, a strapped line and a nipple behind it; both read back by injection(); taken into a Chemical Injection line, the
//        numbers of the known case D1 (section 10) with the depth and the bore of the drawing
//   IV2  schematic -> Circulation hydraulics -> Use the string volume, with an injection string in the tubing: 66.09 bbl, the string is only named
//   IV3  coiled tubing picked from the real OD and wall lists in the form -> Casing & Integrity -> the row of the report template; the no-go nipple is known to neither
//   IV4  two revisions with an injection string compared: one added string, before without it and after with it
//   IV5  the two users of flowRuns: on every example and the four drawings of 3.4 take.path covers the depths and bores that exportTo sends
//   IV6  the older app: a 6.1 well opened and saved by the frozen 6.0 engine and opened again: a job string, never the flow path, a line of unknown size
'use strict';
const fs = require('fs'), path = require('path');
const B = require('./_schem-inner-base.js'), I = require('./_schem-inner.js');
const { plain } = require('./_schem-env.js');
const WP = 'V61-INT', T = I.TBG, P53 = { hostPatches: ['v53'] };
const FROZEN = {}; ['49-calc-schem-model.js', '49-calc-schem-checks.js'].forEach((f) => { FROZEN[f] = () => fs.readFileSync(path.join(__dirname, '_v61-frozen', f), 'utf8'); });
const near = (assert, a, b, t, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= t, (m || '') + ' ' + a + ' vs ' + b);
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const go = (app, r) => { app.hook.nav('home'); app.flush(300); app.hook.nav(r); app.flush(300); };
const page = (app) => app.win.WTS_schem_page;
const q = (app, s) => app.win.document.querySelector(s);
const press = (app, sel) => { const e = q(app, sel); if (!e) throw new Error('no control ' + sel); app.click(e); app.flush(20); };
const type = (app, t) => { const c = app.el('wsb_cmd'); c.value = t; app.fire(c, 'input'); app.key(c, 'Enter'); app.flush(20); const pv = txt(app.el('wsb_cmd_pv')); app.key(c, 'Enter'); app.flush(20); return pv; };
const example = (app) => { const M = plain(app.win.WTS_schem_lib.SAMPLES.a1.build()); delete M.survey; return M; };
const strs = (app) => plain(page(app).model()).strings, tub = (app) => strs(app).filter((s) => s.id === T)[0];
const CAP = 'capillary string 1/4 x 0.049 in inside the tubing to 7000 ft, valve 1500 psi, name DHCI';
const stored = (app) => plain(app.win.WTS_schem.store.read());

module.exports = [
  { name: 'IV1 a typed injection string and a typed strapped line go into a Chemical Injection line', wp: WP, run(app, assert) {
    go(app, 'schematic'); page(app).load(example(app), 't'); app.flush(20);
    const lines0 = plain(page(app).model()).lines.length, rows0 = tub(app).rows.length;
    type(app, CAP); const s = strs(app).filter((x) => x.name === 'DHCI')[0]; assert.ok(s, txt(app.el('wsb_cmd_pv'))); assert.deepStrictEqual([s.in, s.kind, s.inject], [T, 'work', { set_psi: 1500 }]);
    // behind it, whatever string is the current one: the line and the nipple go on the tubing
    const pv = type(app, 'capillary line 1/4 x 0.049 in to row 5, valve 900 psi'); const ls = plain(page(app).model()).lines, l = ls[ls.length - 1]; assert.strictEqual(ls.length, lines0 + 1, pv); assert.strictEqual(l.sid, T); assert.strictEqual(l.toRow, tub(app).rows[4].id);
    near(assert, l.od_in, 0.25, 1e-9); near(assert, l.id_in, 0.152, 1e-9); assert.strictEqual(l.set_psi, 900);
    const pn = type(app, 'landing nipple at 6000 ft'); assert.ok(tub(app).rows.length > rows0, pn); assert.strictEqual(strs(app).filter((x) => x.name === 'DHCI')[0].rows.length, s.rows.length, 'nothing on the injection string');
    app.flush(3000); const J = plain(app.win.WTS_schem.injection(app.win.WTS_schem.store.read())), a = J.filter((x) => x.name === 'DHCI')[0], b = J.filter((x) => x.how === 'strapped' && x.set_psi === 900)[0];
    assert.deepStrictEqual([a.how, a.md_ft, a.run_ft, a.set_psi, a.tvd_ft, a.column_ft, a.tvdBasis], ['inside', 7000, 7000, 1500, null, null, 'none']); near(assert, a.id_in, 0.152, 1e-9); assert.ok(b && b.md_ft > 0 && b.md_ft <= 7600, JSON.stringify(J));
    // the line of the Chemical Injection page: the drawing gives length, bore and valve, the vertical well is asked, the rest is typed
    go(app, 'cheminj'); const v = (k) => app.el('cj_' + k + '_1').value, set = (o) => Object.keys(o).forEach((k) => { const id = 'cj_' + k + '_1'; if (app.el(id).tagName === 'SELECT') app.select(id, String(o[k])); else app.input(id, String(o[k])); });
    const cj = (act, re) => { const e = app.findAll('#cj_line_1 [data-cj-take="' + act + '"]').filter((x) => !re || re.test(txt(x)))[0]; if (!e) throw new Error('no ' + act); app.click(e); };
    set({ pt: 'dh' }); cj('list'); assert.strictEqual(v('dhlen') + v('dhid'), '', 'two candidates: nothing picked'); cj('pick', /DHCI/);
    assert.deepStrictEqual(['dhlen', 'dhid', 'dhcv', 'dhcol'].map(v), ['7000', '0.152', '1500', '']); cj('vertical'); assert.strictEqual(v('dhcol'), '7000');
    // D1 of section 10 with the 7,000 ft of the drawing, by hand: 3,500 + 0.35 x 7,000 + valve 1,500 + friction 36.0 x 7/8.5 = 29.6 - column 2,651.4 x 7/8 = 2,320.0 + allowance 50
    set({ basis: 'gal_mmscf', dose: 3, dhpf: 2800, dhpm: 1500, dhtc: 180, dhsi: 'grad', dhsg: 0.35 }); near(assert, plain(app.win.WTS_state.cheminj.lines[0]).pReq_psig, 5209.7, 1);
    const r = app.findAll('#cj_rb_line_1 .rrow').map(txt).filter((t) => /^Required discharge pressure, downhole point/.test(t))[0]; assert.ok(/5,2(09|10) psig/.test(r), r);
    assert.deepStrictEqual(app.consoleErrors(), []);
  } },
  { name: 'IV2 the schematic into Circulation hydraulics and into the tubing volume, an injection string only named', wp: WP, opts: P53, run(app, assert) {
    go(app, 'schematic'); page(app).load(example(app), 't'); type(app, CAP); app.flush(3000); const K = app.win.WTS_schem.store.KEY, was = app.storage.getItem(K); assert.ok(/"inject"/.test(was));
    go(app, 'bottomsup'); app.check('circ_on', true); app.flush(20); app.click('circ_take_schem'); app.flush(700); assert.strictEqual(app.el('circ_flow_box').style.display, 'none', 'an injection string is no way for the flow'); app.click('circ_vert'); app.flush(700);
    const res = txt(app.el('circ_res')); near(assert, plain(app.win.WTS_state.hydraulics.circulate).bottomsUp.string_bbl, 66.09, 0.01); assert.ok(/injection string DHCI/.test(res), res.slice(0, 600));
    app.click('circ_usevol'); app.flush(50); assert.strictEqual(app.el('bu_vol').value, '66.09'); assert.strictEqual(app.storage.getItem(K), was, 'the schematic is only read'); assert.deepStrictEqual(app.consoleErrors(), []);
  } },
  { name: 'IV3 coiled tubing from the size lists of the form to the integrity card and the report template', wp: WP, run(app, assert) {
    const F = require('./_v5x-52-shapes.js'), W = app.win, D = '#wsb_dlg ', pick = (k, v) => { const e = q(app, D + '[data-k="' + k + '"]'); e.value = v; assert.strictEqual(e.value, v, k); app.fire(e, 'change'); app.flush(5); }, put = (k, v) => { const e = q(app, D + '[data-k="' + k + '"]'); e.value = v; app.fire(e, 'input'); app.flush(5); };
    app.storage.setItem('wts_wellperf_model', JSON.stringify(F.FIXTURE_RECORD)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
    // every tool gets a bore; one no-go nipple has a seal bore only
    const M = example(app), t = M.strings.filter((s) => s.id === T)[0]; t.rows.forEach((r) => { if (!W.WTS_schem.kindInfo(r.kind, 'tubing').pipe) r.id_in = 2.9; }); const n = t.rows.filter((r) => r.kind === 'nipple')[0]; n.kind = 'nogo'; n.sealBore_in = 2.75; delete n.id_in;
    go(app, 'schematic'); page(app).load(M, 't'); app.flush(20); press(app, '#wsb_root [data-act="addstr"][data-v="inner"]'); pick('what', 'ct'); pick('cod', '1.5'); pick('cwl', '0.125'); put('bot', '7590');
    assert.ok(/ID 1\.25 in/.test(txt(q(app, D + '[data-wsb-live]'))), txt(q(app, D + '[data-wsb-live]'))); press(app, D + '[data-act="addgo"]'); const s = strs(app).filter((x) => x.in === T)[0]; assert.ok(s, txt(q(app, D))); assert.deepStrictEqual([s.pipe.od_in, s.pipe.id_in, s.kind], [1.5, 1.25, 'work']); near(assert, s.pipe.wt_ppf, 1.836, 0.005);
    const mb = plain(W.WTS_schem.stats(page(app).model(), {})).minId; app.flush(3000);
    go(app, 'integrity'); app.click('ig_tab_4'); const act = (a) => app.click(app.findAll('#ig_ct_card [data-act="' + a + '"]')[0]); act('wct-open'); act('wct-schem'); const rec = () => plain(W.WTS_wp_model.read()).integrity.ct;
    assert.deepStrictEqual([rec().use, rec().botMd, rec().sec, rec().hostId_in], ['job', 7590, [{ od_in: 1.5, wall_in: 0.125, len_ft: null }], null], 'the no-go bore is not known here'); assert.ok(mb && mb.nogo_in !== undefined, 'nor in the schematic: ' + JSON.stringify(mb)); assert.ok(!/undefined|NaN/.test(txt(app.el('ig_ct_msg'))));
    const set = (o) => Object.keys(o).forEach((k) => { const id = 'ig_ct_' + k; if (app.el(id).tagName === 'SELECT') app.select(id, String(o[k])); else app.input(id, String(o[k])); }); set({ grade: 'CT80', host: 2.65, inppg: 8.6, outppg: 8.6, pin: 0, whp: 0, end: 'open', coll: 8000 });
    assert.strictEqual(W.WTS_state.integrity.ct.verdict, 'ok', txt(app.el('ig_ct_box')).slice(0, 500));
    // on the vertical well of the fixture: 7,590 ft of 1.5942 lb/ft (buoyed, section 10)
    const w = app.findAll('#ig_ct_box .rrow').filter((r) => /^Weight at the injector/.test(txt(r)))[0]; assert.ok(/12,1(00|0\d) lbf/.test(txt(w)), txt(w));
    const m = W.collectPageReport(app.el('pgBody'), { charts: false }), R = W.WTS_reportTpl, tpl = R.resolve('wellintegrity'), bl = R.blocksFor(tpl && tpl.template ? tpl.template : tpl, 'integrity'), box = R.applyBlocks(m.results, bl).filter((x) => x.title === 'Integrity summary'); assert.ok(/Coiled tubing check/.test(JSON.stringify(box)), 'the row is in the template'); assert.deepStrictEqual(app.consoleErrors(), []);
  } },
  { name: 'IV4 two revisions, an injection string added between them', wp: WP, run(app, assert) {
    go(app, 'schematic'); const W = app.win, X = W.WTS_schem_compare; page(app).load(example(app), 't'); app.flush(20); const iss = (rev) => { const r = W.WTS_schem.rev.issue(page(app).model(), app.toWin({ rev, date: '2026-12-01', by: 'AB', client: { well: 'W-1' } })); assert.ok(r.ok); page(app).commit(r, 'rev'); };
    iss('A'); type(app, CAP); assert.ok(strs(app).some((s) => s.inject)); iss('B'); const M = page(app).model(), o = app.toWin({ from: 'A', to: 'B' }), d = plain(X.diff(M, o)); assert.ok(d.ok, d.text); assert.ok(d.n >= 1 && d.items.every((i) => i.change === 'added') && d.items.some((i) => /DHCI/.test(JSON.stringify(i))), JSON.stringify(d.items).slice(0, 400));
    const back = plain(X.diff(M, app.toWin({ from: 'B', to: 'A' }))); assert.ok(back.items.length === d.items.length && back.items.every((i) => i.change === 'removed'));
    const V = '[data-wsb-ext="sheet"] '; page(app).view('sheet'); app.flush(20); const sel = (k, v) => { const e = q(app, V + '[data-k="' + k + '"]'); e.value = v; app.fire(e, 'change'); }; sel('cmp-from', 'A'); sel('cmp-to', 'B'); press(app, V + '[data-act="sh-compare"]');
    const list = txt(q(app, V + '.wsh-cmpl')); assert.ok(/Revision A compared with revision B/.test(list) && /DHCI/.test(list), list); assert.ok(!/NaN|undefined/.test(txt(q(app, V + '.wsh-pages')))); assert.deepStrictEqual(app.consoleErrors(), []);
  } },
  { name: 'IV5 take.path and exportTo cover the same depths with the same bores, on every example and the four drawings', wp: WP, run(app, assert) {
    const W = app.win, S = W.WTS_schem, T27 = [2.875, 2.441], T35 = [3.5, 2.992], T45 = [4.5, 3.958], T23 = [2.375, 1.995]; let n = 0;
    const well = (list) => { const M = plain(S.blank()); let k = 1; M.strings = list.map(([name, top, rows]) => ({ id: 's' + (k++), role: 'tubing', kind: 'tubing', name, top_ft: top, pipe: { kind: 'tubing', od_in: rows[0][0][0], id_in: rows[0][0][1], wt_ppf: null, grade: '', conn: '', jt_ft: null }, hole_in: null, toc_ft: null, rows: rows.map((r) => ({ id: 'r' + (k++), kind: 'tubing', name: 'Tubing', len_ft: r[1], od_in: r[0][0], id_in: r[0][1] })) })); M.next = k; return M; };
    // the bore and OD at a depth, in either list; neighbours of one size are one pipe
    const join = (a) => a.reduce((o, g) => { const p = o[o.length - 1]; if (p && Math.abs(p[1] - g[0]) < 0.01 && p[2] === g[2] && p[3] === g[3]) p[1] = g[1]; else o.push(g.slice()); return o; }, []).map((g) => [+g[0].toFixed(3), +g[1].toFixed(3), g[2], g[3]]);
    const tie = (name, M, flow) => {
      const m = app.toWin(M), e = plain(S.wp.exportTo(m, app.toWin({ flow: 'host' }))), p = plain(W.WTS_schem_take.path(m, app.toWin({ flow: flow || null }))); assert.ok(e.ok, name + ' ' + JSON.stringify(e.error)); assert.ok(p.ok, name + ' ' + p.text);
      const x = join(e.patch.strings.filter((s) => s.kind === 'tubing').sort((a, b) => a.topMd - b.topMd).map((s) => [s.topMd, s.botMd, s.id, 0])), y = join(p.tubing.map((g) => [g.from, g.to, g.id_in, 0]));      // the OD of a shared length differs on purpose: schem-take ST3
      assert.deepStrictEqual(y, x, name); assert.ok(x.length && x[0][0] === 0); n++; return p;
    };
    const L = W.WTS_schem_lib.SAMPLES; Object.keys(L).forEach((k) => {
      const M = plain(L[k].build()); if (k !== 'e5') { tie(k, M, k === 'i9' ? 'host' : null); return; }
      // two strings side by side: the send takes one and names the other, the circulation refuses (3.5)
      const p = plain(W.WTS_schem_take.path(app.toWin(M))), e = plain(S.wp.exportTo(app.toWin(M))); assert.strictEqual(p.code, 'BESIDE'); assert.ok(e.ok && e.said.some((t) => /runs beside/.test(t)));
    });
    assert.strictEqual(n, 8);
    [[['Upper', 0, [[T27, 7005]]], ['Lower', 7000, [[T45, 600]]]], [['Upper', 0, [[T35, 7000], [T23, 140]]], ['Lower', 7010, [[T45, 590]]]], [['Upper', 0, [[T45, 7005]]], ['Lower', 7000, [[T27, 600]]]], [['Upper', 0, [[T27, 7200]]], ['Lower', 7000, [[T45, 600]]]]].forEach((w, i) => {
      const M = well(w), p = tie('drawing ' + (i + 1), M); assert.ok(p.tubing.length >= 2);
      const r = S.op.addInner(app.toWin(M), app.toWin({ in: M.strings[0].id, kind: 'work', inject: { set_psi: 1500 }, pipe: { kind: 'ct', od_in: 0.25, id_in: 0.152 }, top_ft: 0, bot_ft: 6000, name: 'DHCI' })); assert.ok(r.ok, JSON.stringify(r.error)); const z = tie('drawing ' + (i + 1) + ' with an injection string', plain(r.M)); assert.deepStrictEqual(z.tubing, p.tubing);
    });
  } },
  { name: 'IV6 the older app: opened and saved by 6.0, opened again in 6.1', wp: WP, run(app, assert) {
    const O = B.load({ edit: FROZEN }), W = app.win, S = W.WTS_schem; assert.strictEqual(O.S.INJECT, undefined, 'the frozen copy is 6.0');
    go(app, 'schematic'); page(app).load(example(app), 't'); type(app, CAP); type(app, 'capillary line 1/4 x 0.049 in to row 5, valve 900 psi'); app.flush(3000); const now = stored(app), nl = now.lines.length; assert.ok(now.lines[nl - 1].od_in && now.strings.some((s) => s.inject));
    // 6.0 reads the record and stores its normal form
    const old = O.S.normalize(now); assert.ok(old && old.M && !old.error); const M0 = plain(old.M), j = M0.strings.filter((s) => s.name === 'DHCI')[0]; assert.ok(j.kind === 'work' && j.in === T && !('inject' in j));
    const e0 = plain(O.S.wp.exportTo(M0)); assert.ok(e0.ok, JSON.stringify(e0.error)); assert.ok(e0.patch.strings.every((s) => s.od !== 0.25), '6.0 does not send it'); assert.ok(Array.isArray(plain(O.S.checks(M0, O.S.ctxOf(M0)))));
    // back in 6.1
    const w = S.store.write(app.toWin(JSON.parse(JSON.stringify(M0))), { reason: 'test' }); assert.ok(w.ok); go(app, 'schematic'); const M = plain(page(app).model()); assert.deepStrictEqual(plain(S.normalize(app.toWin(M))).fixes, []);
    assert.strictEqual(M.strings.filter((s) => s.name === 'DHCI')[0].kind, 'work'); assert.strictEqual(M.lines.length, nl); assert.ok(!('od_in' in M.lines[nl - 1]) && !('id_in' in M.lines[nl - 1]) && !('set_psi' in M.lines[nl - 1]), 'the size is not known');
    const e = plain(S.wp.exportTo(app.toWin(M))); assert.ok(e.ok && e.patch.strings.every((s) => s.od !== 0.25) && e.said.some((t) => /DHCI is a job string and is left out/.test(t)), JSON.stringify(e.said)); const J = plain(S.injection(app.toWin(M))); assert.ok(J.every((x) => x.how === 'strapped')); assert.ok(J.some((x) => x.id_in === null && x.set_psi === null));
    const p = plain(W.WTS_schem_take.path(app.toWin(M))); assert.strictEqual(p.code, 'ASK_FLOW', 'a string inside the tubing whose purpose is not known is asked about'); assert.ok(plain(W.WTS_schem_take.path(app.toWin(M), app.toWin({ flow: 'host' }))).ok); assert.deepStrictEqual(app.consoleErrors(), []);
  } },
];
