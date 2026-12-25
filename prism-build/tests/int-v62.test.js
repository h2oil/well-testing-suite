// Release 6.2, integration (docs/V62-PLAN.md section 12, step 2): the seams between the lanes, on the real pages and engines (no doubles).
//
//   IV1  casing programme (L3) and tapered tally in feet and inches (L2), pasted → schematic → Take from the schematic on Well Kill (L1), volumes by hand → report, workbook
//   IV2  the same well: Dynamic Kill refuses, works with typed sizes; Circulation hydraulics takes it, the hash as in 6.1
//   IV3  the sleeve drawn open: refused
//   IV4  site pressure: Oil & Gas Rate (L5) = Test Data Sheet for one orifice row; the sand check (L4) with the real erosion engine (L5) at 12.2 psia
//   IV5  sheet with rows between readings → periods → PRiSM
//   IV6  older app: the project through the frozen files and back
'use strict';
const fs = require('fs'), path = require('path');
const F = require('./_v62-shapes.js');
const WP = 'V62-INT';
const old = (f) => fs.readFileSync(path.join(__dirname, f), 'utf8');
const plain = (x) => JSON.parse(JSON.stringify(x)), cap = (d) => Math.PI / 4 * d * d * 12 / 9702;
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, (m || '') + ': ' + a + ' against ' + b);
const nav = (app, p) => { app.hook.nav('home'); app.flush(20); app.hook.nav(p); app.flush(100); };
const set = (app, id, v) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (e.type === 'checkbox') app.check(id, !!v); else if (e.tagName === 'SELECT') app.select(id, String(v)); else app.change(id, String(v)); };
const P = (app) => app.win.WTS_schem_page, dlg = (app) => app.el('wsb_dlg');
const field = (app, k) => Array.from(dlg(app).querySelectorAll('[data-k]')).filter((x) => x.getAttribute('data-k') === k)[0], btn = (app) => dlg(app) && dlg(app).querySelector('[data-act="ptgo"]');
const type = (app, t) => { const c = app.el('wsb_cmd'); c.value = t; app.fire(c, 'input'); app.key(c, 'Enter'); app.flush(20); if (c.value) { app.key(c, 'Enter'); app.flush(20); } };
const PROG = 'String\tOD (in)\tWeight (lb/ft)\tGrade\tHole (in)\tTop (ft)\tShoe (ft)\tTOC (ft)\nSurface\t13-3/8\t68\tK-55\t17-1/2\t0\t2,500\tsurface\nProduction\t9-5/8\t47\tL-80\t12-1/4\t0\t8,000\t2,000\nLiner\t7\t29\tL-80\t8-1/2\t7,800\t10,300\t7,800';
const TALLY = 'Item\tOD (in)\tWeight (lb/ft)\tJoints\tLength\nTubing\t3-1/2\t9.3\t200\t6200\' 6"\nSliding sleeve\t4.28\t\t\t3\' 6"\nTubing\t2-7/8\t6.5\t58\t1796\' 9"\nProduction packer\t5.8\t\t\t5\' 0"\nTubing\t2-3/8\t4.7\t10\t310\' 0"';
function paste(app, t) { P(app).api().open('tallypaste', {}); app.flush(5); app.input(field(app, 'p.text'), t); app.flush(10); const said = []; for (let i = 0; i < 4 && btn(app); i++) { said.push(btn(app).textContent); app.click(btn(app)); app.flush(20); } return said; }

const HASH = '480f681bbd19a241';      // WTS_schem_take.path of this well in release 6.1 (a040e6b), run there on the stored model
const box = (app) => app.el('wk_take_box').textContent, res = (app) => app.el('wk_res').textContent, KILL = (app) => app.win.WTS_state.wellkill, DYN = (app) => app.win.WTS_state.wkdyn;
const store = (app) => plain(app.win.WTS_schem.store.read());
// the well of the plan's step 2, made on the page: the programme and the tally go through the paste dialog, the rest through the command line
function well(app, assert) {
  nav(app, 'schematic'); P(app).load(null, 'test'); app.flush(10);
  assert.deepStrictEqual(paste(app, PROG), ['Make the strings']); assert.deepStrictEqual(paste(app, TALLY), ['Make the string']);
  type(app, 'perforations 9900-9950 ft'); type(app, 'pbtd 10200 ft'); app.flush(2000); return store(app);
}
const take = (app) => { app.click('wk_take'); app.flush(10); if (app.el('wk_take_yes')) { app.click('wk_take_yes'); app.flush(10); } };
// hand: bore length × ID² / 1029.42 (bbl), tubing to the sleeve and below it, tailpipe, liner to the top perforation
const PARTS = [[6200.5, 2.992], [1800.25, 2.441], [315, 1.995], [1584.25, 6.184]], VOL = 124.41;
const site = (app, v) => { app.win.WTS_baseConditions.patm.set(v); app.flush(10); };

module.exports = [
  { name: 'IV1 a casing programme and a tapered tally in feet and inches, both pasted, give a well that Well Kill takes: volumes by hand, report and workbook', wp: WP, run(app, assert) {
    const W = app.win, M = well(app, assert), cas = M.strings.filter((s) => s.role === 'casing').map((s) => [s.kind, s.pipe.od_in, s.pipe.wt_ppf, s.pipe.grade, s.hole_in, s.top_ft, s.toc_ft]), tub = M.strings.filter((s) => s.role === 'tubing')[0];
    assert.deepStrictEqual(cas, [['surface', 13.375, 68, 'K55', 17.5, 0, 0], ['production', 9.625, 47, 'L80', 12.25, 0, 2000], ['liner', 7, 29, 'L80', 8.5, 7800, 7800]]);
    assert.deepStrictEqual(tub.rows.map((r) => [r.kind, r.len_ft]), [['tubing', 6200.5], ['sleeve', 3.5], ['tubing', 1796.75], ['packer', 5], ['tubing', 310]], 'feet and inches');
    nav(app, 'wellkill'); app.click('wk_take'); app.flush(10); assert.ok(/Sliding sleeve at 6,200\.5 ft is open or closed\. It is taken as closed\./.test(box(app)) && /Is the well vertical to 9,900 ft\?/.test(box(app)), box(app)); assert.strictEqual(app.el('wk_path').value, '', 'nothing before the answer');
    app.click('wk_take_yes'); app.flush(10); const r = plain(KILL(app).result), hand = PARTS.map(([l, d]) => l * cap(d)); assert.ok(r.ok, JSON.stringify(r.errors));
    near(assert, hand.reduce((a, b) => a + b, 0), VOL, 0.005, 'the sum by hand'); near(assert, r.bullhead.vol, VOL, 0.005, 'bullhead'); r.bullhead.sections.filter((s) => s.included).forEach((s, i) => near(assert, s.vol, hand[i], 1e-9, s.name)); assert.strictEqual(r.bullhead.sections.filter((s) => s.included).length, 4);
    // the report and the workbook carry the source, the sections and the volume
    const m = W.WTS_reportModel.page({ charts: false, units: true, series: true }), text = JSON.stringify(plain(m)); ['Well schematic', 'Below the packer: Tubing', 'Sliding sleeve at 6,200.5 ft is taken as closed: the drawing does not say.', 'vertical well, confirmed'].forEach((t) => assert.ok(text.includes(t), t));
    const book = plain(W.WTS_xlsx.fromReportModel(m)), R = book.sheets.find((s) => s.name === 'Results').rows, v = R.find((x) => x[1] === 'Bullhead volume to top perforation'); assert.ok(v && v[2] === '124.4 bbl' && v[3].v === 124.4 && v[4] === 'bbl', JSON.stringify(v));
    const S2 = book.sheets.find((s) => s.rows.some((x) => x.some((c) => c && (c.v || c) === 'Below the packer: Tubing'))); assert.ok(S2 && S2.rows.some((x) => JSON.stringify(x).includes('Rathole')), 'the section table is a sheet');
    assert.deepStrictEqual(app.consoleErrors(), []);
  } },
  { name: 'IV2 the same well: Dynamic Kill refuses until the sizes are typed; Circulation hydraulics takes it with the hash of 6.1', wp: WP, run(app, assert) {
    const W = app.win, M = well(app, assert); assert.strictEqual(plain(W.WTS_schem_take.path(M)).hash, HASH, 'the hash that saved circulation cards hold');
    nav(app, 'wellkill'); take(app); set(app, 'wk_dk_on', true); set(app, 'wk_dk_ppg', 9); set(app, 'wk_dk_pres', 5200); const dk = () => app.el('wk_dkres').textContent;
    assert.strictEqual(DYN(app).result.ok, false); assert.ok(/Enter the diameters and the depth here: the tubing has several sizes\. Missing: casing ID, tubing OD, path MD, path TVD/.test(dk()), dk()); assert.ok(!/Minimum kill rate/.test(dk()));
    set(app, 'wk_dk_d2', 6.184); set(app, 'wk_dk_d1', 2.875); set(app, 'wk_dk_md', 9900); set(app, 'wk_dk_tvd', 9900); set(app, 'wk_dk_injd', 2.441); const d = plain(DYN(app)); assert.ok(d.result.ok && d.result.minRate, dk()); assert.deepStrictEqual([d.input.path.d2_in, d.input.path.d1_in], [6.184, 2.875], 'the typed sizes');
    near(assert, KILL(app).result.bullhead.vol, VOL, 0.005, 'the bullhead stands beside it');
    nav(app, 'bottomsup'); set(app, 'circ_on', true); app.flush(20); app.click('circ_take_schem'); app.flush(700); const rec = JSON.parse(app.el('circ_schem').value); assert.strictEqual(rec.h, HASH);
    const row = (i) => ['md', 'id', 'od'].map((k) => +W.WTS_units.runCanonical(() => app.el('circ_s' + i + '_' + k).value)); assert.deepStrictEqual([1, 2, 3].map(row), [[6200.5, 2.992, 3.5], [8000.75, 2.441, 2.875], [8315.75, 1.995, 2.375]]);
  } },
  { name: 'IV3 the sleeve is drawn open: Well Kill refuses it by name, on a new take and on the one in use', wp: WP, run(app, assert) {
    const M = well(app, assert); nav(app, 'wellkill'); take(app); const v = KILL(app).bullheadVol; M.strings.forEach((s) => s.rows.forEach((r) => { if (r.kind === 'sleeve') r.state = 'open'; })); const w = app.win.WTS_schem.store.write(app.toWin(M)); assert.ok(w.ok, JSON.stringify(w));
    nav(app, 'wellkill'); near(assert, KILL(app).bullheadVol, v, 1e-9, 'a copy: the numbers stay'); assert.ok(/schematic has changed|changed since/i.test(box(app) + res(app)), box(app));
    app.click('wk_src_clear'); app.flush(10); app.click('wk_take'); app.flush(10); assert.ok(!app.el('wk_take_yes') && /Sliding sleeve at 6,200\.5 ft/.test(box(app)) && /open/.test(box(app)), box(app)); assert.strictEqual(app.el('wk_path').value, '');
  } },
  { name: 'IV4 the site pressure: Oil & Gas Rate and the Test Data Sheet give one gas rate for one orifice row, and the sand check follows (real engine)', wp: WP, run(app, assert) {
    const W = app.win, H = F.HOST.oilgas, og = { og_run: 4.026, og_plate: 2, og_sp: H.ps_psig, og_dp: 50, og_gg: 0.65, og_gt: 80 }, rows = [0, 1].map((t) => ({ t, sep_psig: 10, sep_F: 100, oil: { mode: 'rate', rate_stbd: 3000 }, gas: { mode: 'orifice', D_in: 4.026, d_in: 2, hw_inH2O: 50, ps_psig: H.ps_psig, tf_F: 80, sg: 0.65 }, sand_lbd: 5 }));
    W.WTS_testlog_store.save(app.toWin(rows)); nav(app, 'testlog'); app.input('tl_sand_id', '4'); W.calcTestLog();
    const sheet = () => plain(W.WTS_state.testlog), gas = () => sheet().periods[0].rates.gas_mscfd, ero = () => plain(W.WTS_testlog.compute(app.toWin(rows), app.toWin({ sand: { id_in: 4 } }))).rows[1].erosion, shown = () => app.findAll('#tl_res .rrow').filter((r) => /erosion/i.test(r.querySelector('.rl').textContent)).map((r) => r.textContent).join('|');
    const page = () => { nav(app, 'oilgas'); Object.keys(og).forEach((k) => app.input(k, String(og[k]))); W.calcOilGas(); const q = W.WTS_state.oilgas.gas_mscfd, t = app.el('og_res').textContent; nav(app, 'testlog'); return [q, t]; };
    const g0 = gas(), e0 = ero(), s0 = shown(), p0 = page(); assert.ok(e0.ok && s0, s0); near(assert, p0[0] / g0, 1, 1e-12, 'no site pressure'); assert.ok(!/site setting/.test(p0[1]));
    site(app, H.patm); const g1 = gas(), e1 = ero(), p1 = page(); near(assert, p1[0] / g1, 1, 1e-12, 'at 12.2 psia'); assert.ok(p1[1].includes('12.200 psia (site setting)')); near(assert, g1 / g0, H.factor, 0.005, 'the factor of the plan, before the change of Z');
    // hand: gas volume in the mixture goes with 1 / P (RP 14E term Z·R·T / (21.25·P)), at 10 psig: 24.696 → 22.2 psia
    assert.strictEqual(e1.input.patm, 12.2); const vm = (P) => 3 * (9.35 + e0.input.z * e1.input.glr * (460 + 99.67) / (21.25 * P)) / (Math.PI / 4 * 16); assert.ok(e1.E_mm_y !== e0.E_mm_y && e1.Vm !== e0.Vm, 'the sand check follows'); near(assert, e1.Vm, vm(22.2), 1e-6 * e1.Vm, 'velocity at 12.2 psia'); assert.notStrictEqual(shown(), s0, 'on the page too');
    site(app, null); assert.strictEqual(gas(), g0); assert.strictEqual(shown(), s0, 'cleared: as before');
  } },
  { name: 'IV5 a sheet with rows between its meter readings: whole cumulatives in the periods, the same rates to PRiSM as 6.1', wp: WP, run(app, assert, ctx) {
    const m = (t, b, x) => Object.assign({ t }, b === null ? {} : { oil: { mode: 'meter', m1_bbl: b } }, x), rows = [m(0, 1000, { event: { type: 'open', text: '' }, choke_64: 32 }), m(0.5, null), m(1, 1050), m(1.5, null), m(2, 1100), m(2.5, null), m(3, 1150), m(4, null, { event: { type: 'close', text: '' } }), m(5, null)];
    const run = (a) => { const W = a.win, T = W.WTS_testlog; a.openPRiSM(); const t = [], p = []; for (let i = 1; i <= 140; i++) { t.push(i * 0.04); p.push(3000 - i); } W.PRiSM_dataset = a.toWin({ t, p }); W.PRiSM.multiRate = a.toWin([]); const per = plain(T.periods(a.toWin(rows), {})), s = plain(T.sendToPrism(null, a.toWin({ rows, fluid: 'oil' }))); assert.ok(s.ok, JSON.stringify(s)); return { per, ev: plain(W.PRiSM_listEvents()).map((e) => [e.type, e.t, e.q]), hist: plain(W.PRiSM_rateHistory()).periods.map((x) => [x.t0, x.q]) }; };
    const now = run(app), o = ctx.loadApp({ fromSources: true, sourceOverrides: { '49-calc-testlog-engine.js': old('_v62-frozen/49-calc-testlog-engine.js'), '49-calc-testlog.js': old('_v62-frozen/49-calc-testlog.js') } }); let was; try { was = run(o); } finally { o.dispose(); }
    // hand: 1,000 to 1,150 bbl in 3 h = 150 STB, 1,200 STB/d
    near(assert, now.per[0].cum.oil_stb, 150, 1e-9, 'every barrel of the meter'); near(assert, was.per[0].cum.oil_stb, 75, 1e-9, '6.1 lost half'); assert.strictEqual(now.per[0].rates.oil_stbd, was.per[0].rates.oil_stbd);
    assert.deepStrictEqual(now.ev, was.ev, 'the events of 6.1'); assert.deepStrictEqual(now.hist, was.hist); near(assert, now.ev.find((e) => e[0] === 'open')[2], 1200, 1e-6, 'rate of the flow period');
  } },
  { name: 'IV6 older app: a 6.2 project with a kill path and such a sheet, opened and saved with the frozen files and opened again: refusals as planned, no error, no wrong number', wp: WP, integration: true, run(app, assert, ctx) {
    const OLD = { fromSources: true, sourceOverrides: { '48-calc-wellkill.js': old('_v61-frozen/48-calc-wellkill.js'), '49-calc-testlog-engine.js': old('_v62-frozen/49-calc-testlog-engine.js'), '49-calc-testlog.js': old('_v62-frozen/49-calc-testlog.js') } };
    const out = (a) => { a.win.WTS_pageAutosave.flush(); a.flush(1200); return plain(a.win.WTS_project._buildPayload()); }, into = (a, p) => { const r = a.win.WTS_project.loadFromObject(a.toWin(p)); a.flush(300); return r; };
    const rows = [0, 1, 2, 3, 4].map((i) => (i % 2 ? { t: i / 2 } : { t: i / 2, oil: { mode: 'meter', m1_bbl: 1000 + 25 * i } })), cum = (a) => { nav(a, 'testlog'); return a.win.WTS_state.testlog.periods[0].cum.oil_stb; };
    well(app, assert); app.win.WTS_testlog_store.save(app.toWin(rows)); nav(app, 'wellkill'); take(app); set(app, 'wk_dk_on', true); set(app, 'wk_dk_ppg', 9); const k = app.el('wk_path').value, vol = KILL(app).result.bullhead.vol; near(assert, cum(app), 100, 1e-9, '6.2'); const p1 = out(app);
    const o = ctx.loadApp(OLD); let p2; try {
      into(o, p1); nav(o, 'wellkill'); assert.strictEqual(o.el('wk_path'), null); assert.strictEqual(KILL(o).result.ok, false); assert.ok(/Packer MD must be above 0/.test(res(o)), res(o)); assert.strictEqual(DYN(o).result.ok, false); assert.ok(!DYN(o).result.minRate);
      near(assert, cum(o), 50, 1e-9, 'its own rule, as named in the release note'); nav(o, 'wellkill'); set(o, 'wk_pump', 0.2); p2 = out(o); assert.strictEqual(o.errors.length, 0, o.errors.map((e) => e.message).join('; ')); } finally { o.dispose(); }
    const n = ctx.loadApp({ fromSources: ctx.mode !== 'html' }); try {
      into(n, p2); nav(n, 'wellkill'); assert.strictEqual(n.el('wk_path').value, k, 'the record is there'); assert.strictEqual(n.el('wk_pump').value, '0.2', 'and the change made in 6.1'); near(assert, KILL(n).result.bullhead.vol, vol, 1e-9, 'the same volume'); assert.strictEqual(DYN(n).result.ok, false, 'no sizes typed: refused');
      assert.ok(!/schematic has changed/.test(res(n) + box(n))); near(assert, cum(n), 100, 1e-9, 'the sheet'); assert.strictEqual(n.errors.length, 0); } finally { n.dispose(); }
  } },
];
