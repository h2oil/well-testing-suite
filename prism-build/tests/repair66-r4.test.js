// Release 6.6, repairs after seven people had used the finished app for their own work: test data, metering, chokes. Every name begins with the id of the finding.
// Numbers are worked out here on their own way, never with the function under test. What needs real keys or touch was looked at in Chromium.
'use strict';
const F = require('./_ui63-frame');
const WP = 'V66R4';
const plain = (x) => JSON.parse(JSON.stringify(x));
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const cell = (app, r, k) => app.find('#tl_grid [data-r="' + r + '"][data-k="' + k + '"]');
const stored = (app) => JSON.parse(app.storage.getItem('wts_testlog_rows') || '{"rows":[]}');
const row = (t, c, q, more) => Object.assign({ t, choke_64: c, whp_psig: 1000 + t, oil: { rate_stbd: q }, gas: { rate_mscfd: 10 * q } }, more || {});
const seed = (app, rows, f, view) => { app.storage.setItem('wts_testlog_rows', JSON.stringify(Object.assign({ v: 1, rows }, view ? { view } : {}))); app.storage.setItem('wts_page_testlog', JSON.stringify({ f: Object.assign({ tl_oilmode: 'rate', tl_gasmode: 'rate', tl_watmode: 'rate' }, f || {}) })); };
const sheet = (app) => { app.hook.nav('testlog'); app.flush(60); };
const page = (app) => plain(app.win.WTS_reportModel.page({}));
const sec = (m, re) => m.results.filter((s) => re.test(s.title))[0];
const menu = (app, id, re) => { app.click(id); const b = app.findAll('#' + id + ' + .wts-p .wts-row').filter((x) => re.test(txt(x)))[0]; if (!b) throw new Error('no row ' + re); return b; };
const pasteInto = (app, e, text) => { e.focus(); app.fire(e, 'focusin'); const ev = new app.win.CustomEvent('paste', { bubbles: true, cancelable: true }); ev.clipboardData = { getData: () => text }; e.dispatchEvent(ev); app.flush(20); };
const type = (app, r, k, v) => { app.input(cell(app, r, k), v); app.flush(10); };
const msg = (app) => txt(app.el('tl_msg'));

module.exports = [
  {
    name: 's1 every pasted cell is stored, the first one too: a block over empty and over filled cells, one cell with its line break, a column with a decimal comma', wp: WP,
    run(app, assert) {
      seed(app, [row(0, 24, 100), row(1, 24, 100)]); sheet(app); const S = () => stored(app).rows;
      // the browser says "left" while the sheet is drawn again under the focused cell: what it showed then is old
      const c = cell(app, 0, 'whp_psig'), g = app.el('tl_gridhost'), P = app.win.WTS_testlog_page; pasteInto(app, c, '17000\t52\r\n16900\t53');
      assert.deepStrictEqual(S().map((r) => [r.whp_psig, r.wht_F]), [[17000, 52], [16900, 53]]); assert.match(msg(app), /^Pasted 2 rows into WHP, WHT\./);
      pasteInto(app, cell(app, 1, 'whp_psig'), '16800\r\n'); assert.strictEqual(S()[1].whp_psig, 16800, 'one cell of a spreadsheet'); pasteInto(app, cell(app, 1, 'whp_psig'), '150 bar\r\n'); assert.near(S()[1].whp_psig, 150 * 14.503773773, 1e-3, 'with its unit');
      pasteInto(app, cell(app, 1, 'whp_psig'), 'abc\n'); assert.near(S()[1].whp_psig, 2175.566, 1e-3, 'what is no number is refused'); assert.ok(g && P);
      app.win.WTS_a11y.decimalComma(true); app.flush(10); pasteInto(app, cell(app, 0, 'oil.rate_stbd'), '174,05\r\n179,95\r\n'); assert.deepStrictEqual(S().map((r) => r.oil.rate_stbd), [174.05, 179.95], '174,05 is one number, not two cells'); app.win.WTS_a11y.decimalComma(false);
    },
  },
  {
    name: 's2 the readings are in the report of the page, in both Quick Reports and in the workbook model: the columns of the sheet, the last 60 rows, a tick in More', wp: WP,
    run(app, assert) {
      const n = 63, rows = []; for (let i = 0; i < n; i++) rows.push(row(i, 24, 100 + i, { remark: i === 62 ? 'last' : undefined })); seed(app, rows); sheet(app); const W = app.win;
      const s = sec(page(app), /^Readings$/), T = s.items[0]; assert.strictEqual(T.type, 'table'); assert.deepStrictEqual(T.head, ['Row', 't (h)', 'Choke (/64")', 'WHP (psig)', 'Oil rate (STB/d)', 'Gas rate (Mscf/d)', 'Remark', 'Oil (STB/d)', 'Gas (Mscf/d)', 'GOR (scf/STB)']);
      assert.strictEqual(T.rows.length, 60); assert.deepStrictEqual(T.rows[0].map((c) => c.t).slice(0, 5), ['4', '3', '24', '1003', '103']); assert.strictEqual(T.rows[59][6].t, 'last'); assert.match(JSON.stringify(s.items[1]), /The last 60 of 63 readings/);
      assert.ok(!app.findAll('#tl_res .rbox').some((b) => /^Readings/.test(txt(b)) && !b.classList.contains('wts-pane-off')), 'out of sight on the page');
      W.WTS_snapshotNow(); app.hook.nav('aga3'); app.flush(50);
      const job = (t) => { const p = W.WTS_reportParts.job({ template: t }); return String(p && p.html); }; ['all', 'daily'].forEach((t) => { const h = job(t); assert.match(h, />Readings</, t); assert.ok(h.indexOf('>last<') > 0 && h.indexOf('>1003<') > 0 && h.indexOf('>1002<') < 0, t + ': the last 60 rows'); });
      sheet(app); const b = menu(app, 'tl_bar_more', /^✓? ?Readings in the report/); app.click(b); app.flush(20); assert.strictEqual(stored(app).view.rep, false); assert.match(JSON.stringify(sec(page(app), /^Readings$/).items), /The 63 readings of the sheet are not in this report/);
      W.WTS_ui.closeMenus(); app.hook.nav('aga3'); app.flush(50); const h = job('daily'); assert.match(h, /not in this report: Readings in the report is switched off/); assert.ok(h.indexOf('>last<') < 0);
      const a2 = app.reload(); try { sheet(a2); assert.ok(!/✓/.test(txt(menu(a2, 'tl_bar_more', /Readings in the report/)).slice(0, 1)) && stored(a2).view.rep === false, 'the choice stays'); } finally { a2.dispose && a2.dispose(); }
    },
  },
  {
    name: 's6 a row for the whole test under the periods and what flowed between them, from a meter and from typed rates; nothing after a shut-in', wp: WP,
    run(app, assert) {
      // typed rates: P1 rows 0..2 h at 240 STB/d, P2 opens at 3 h with 480: 2 x 10 = 20 STB; 1 h at 480 = 20 STB in no period; 3 to 4 h = 20 STB. Gas ten times that in Mscf
      seed(app, [row(0, 24, 240), row(1, 24, 240), row(2, 24, 240), row(3, 32, 480, { event: { type: 'choke' }, kind: 'event', water: { rate_bwpd: 48 } }), row(4, 32, 480)]); sheet(app); const T = app.win.WTS_testlog;
      const w = plain(T.wholeTest()); assert.near(w.lost.oil_stb, 20, 1e-9); assert.near(w.lost.gas_mscf, 200, 1e-9); assert.near(w.lost.water_bbl, 2, 1e-9); assert.near(w.cum.oil_stb, 60, 1e-9); assert.near(w.cum.gas_mscf, 600, 1e-9);
      const last = app.findAll('#tl_ptable tbody tr').pop(); assert.strictEqual(txt(last.cells[0]), 'Whole test'); assert.strictEqual(txt(last.cells[8]), '60.0'); assert.strictEqual(txt(last.cells[9]), '0.6000');
      assert.strictEqual(txt(app.find('.tl-lost')), 'In no period: 1.00 h between P1 and P220.0 STB oil · 2.0 bbl water · 0.2000 MMscf gas'); const m = sec(page(app), /Flow periods/); assert.match(JSON.stringify(m), /Whole test/); assert.match(JSON.stringify(m), /In no period: 1\.00 h between P1 and P2/);
      assert.ok(!last.getAttribute('data-p'), 'no period to pick'); assert.strictEqual(app.findAll('#tl_ans .wts-a').length, 7);
      // a meter: 0, 10, 20, 35 (choke), 50 bbl: 20 + 15 = 35 in periods, 15 between them
      const M = [0, 10, 20, 35, 50].map((v, i) => ({ t: i, oil: { m1_bbl: v }, event: i === 3 ? { type: 'choke' } : null })), x = plain(T.wholeTest(app.toWin(M), app.toWin({ setup: { oil: { mode: 'meter' } } }))); assert.near(x.lost.oil_stb, 15, 1e-9); assert.near(x.cum.oil_stb, 50, 1e-9);
      // shut in from 2 h, opened at 6 h with a rate: those hours have no flow
      const Z = [row(0, 24, 240), row(1, 24, 240), { t: 2, event: { type: 'close' }, whp_psig: 2000 }, { t: 5, whp_psig: 2500 }, row(6, 24, 240, { event: { type: 'open' } }), row(7, 24, 240)], z = plain(T.wholeTest(app.toWin(Z), app.toWin({ setup: { oil: { mode: 'rate' }, gas: { mode: 'rate' } } })));
      assert.near(z.cum.oil_stb, 20, 1e-9); assert.strictEqual(z.lost.oil_stb, null); assert.deepStrictEqual(z.gaps.map((g) => g.from + g.to), ['P1P2']);
      app.win.WTS_testlog_store.save([row(0, 24, 240), row(1, 24, 240)]); app.win.calcTestLog(); app.flush(10); assert.ok(!app.find('#tl_ptable .tl-all'), 'one period: no second row that says the same');
    },
  },
  {
    name: 's11 rows without headings go into the columns one sees, a wider table in the order of the whole sheet; the window opens empty', wp: WP,
    run(app, assert) {
      sheet(app); app.click(menu(app, 'tl_bar_imp', /^Paste/)); app.flush(10); assert.match(txt(app.el('tl_order')), /^t \(h\) · Event · Choke \(\/64"\) · WHP \(psig\) · WHT/);
      app.input('tl_paste', '1\tchoke\t32\t900\t120\n2\t\t32\t905\t121'); app.click('tl_paste_go'); app.flush(20); const r = stored(app).rows; assert.deepStrictEqual(r.map((x) => [x.t, x.choke_64, x.whp_psig, x.wht_F]), [[1, 32, 900, 120], [2, 32, 905, 121]]); assert.match(msg(app), /into t, Event, Choke, WHP, WHT/);
      app.click(menu(app, 'tl_bar_imp', /^Paste/)); app.flush(10); app.input('tl_paste', 'left from before'); app.click(app.find('#tl_dlg_paste [data-x]')); app.flush(10); app.click(menu(app, 'tl_bar_imp', /^Paste/)); app.flush(10); assert.strictEqual(app.el('tl_paste').value, '');
    },
  },
  {
    name: 'h4 a blank gas pressure or temperature is called missing, once for all its rows', wp: WP,
    run(app, assert) {
      seed(app, [0, 1, 2, 3].map((t) => ({ t, gas: Object.assign({ hw_inH2O: 50 }, t === 3 ? { ps_psig: 500 } : {}) })), { tl_gasmode: 'orifice' }); sheet(app); const said = txt(app.el('tl_res'));
      assert.match(said, /Rows 1–3: gas static pressure and gas temperature are missing, so there is no gas rate\./); assert.match(said, /Row 4: gas temperature is missing, so there is no gas rate\./); assert.ok(!/vacuum|absolute zero/.test(said));
    },
  },
  {
    name: 'h2 a temperature cell has the keys with a minus sign; a comma that can only be a decimal comma is read as one and said', wp: WP,
    run(app, assert) {
      seed(app, [row(0, 24, 100, { sep_F: 90 })]); sheet(app); assert.strictEqual(cell(app, 0, 'wht_F').getAttribute('inputmode'), 'text'); assert.strictEqual(cell(app, 0, 'sep_F').getAttribute('inputmode'), 'text'); assert.strictEqual(cell(app, 0, 'whp_psig').getAttribute('inputmode'), 'decimal');
      const R = (k, t) => plain(app.win.WTS_testlog_page.read(k, t)); assert.strictEqual(R('t', '0,5').v, 0.5); assert.match(R('t', '0,5').say, /^0,5 is read as 0\.5$/); assert.strictEqual(R('wht_F', '-5').v, -5); assert.strictEqual(R('wht_F', '−5,5').v, -5.5); assert.strictEqual(R('whp_psig', '1500,5').v, 1500.5); assert.strictEqual(R('oil.rate_stbd', '0,500').v, 0.5);
      assert.near(R('whp_psig', '150,5 bar').v, 150.5 * 14.503773773, 1e-3); assert.strictEqual(R('whp_psig', '1,500').v, 1500, 'a thousand as before'); assert.ok(!R('whp_psig', '1,500').say, 'not said at a desk');
      app.win.matchMedia = (q) => ({ matches: /coarse/.test(q), addListener() {}, addEventListener() {} }); assert.match(R('whp_psig', '1,500').say, /^1,500 is read as 1500\. For a decimal comma choose 1234,5 under Numbers/);
    },
  },
  {
    name: 'g7 the closed line of the limits says the stored values when the sheet is opened', wp: WP,
    run(app, assert) {
      seed(app, [row(0, 24, 100)], { tl_gap: 2.18, tl_frozen: 5, tl_dual: 5.45, tl_clockmin: 10.9, tl_mass: 5.45 }); sheet(app); const v = app.findAll('.tl-set .wts-fold').filter((f) => /Limits of the data checks/.test(txt(f)))[0]; assert.strictEqual(txt(v.querySelector('.wts-fold-v')).replace(/ ?(h\b|psi|min|%)/g, ''), '2.18 · 5 · 5.45 · 10.9 · 5.45');
    },
  },
  {
    name: 's14 h16 Test Data Sheet in Metric: sand in g/m³ (set-up, column, criteria, headings), the gauge limit rounded and its exact value kept', wp: WP,
    run(app, assert) {
      seed(app, [row(0, 24, 100, { sand_pptb: 2 }), row(1, 24, 100, { sand_pptb: 2 }), row(2, 24, 100, { sand_pptb: 2 })], { tl_c_sand: 5 }); sheet(app); const U = app.win.WTS_units, k = 453.59237 / 158.987294928, e = app.el('tl_dual');
      U.setSystem('metric'); app.flush(30); assert.strictEqual(e.value, '34.5'); assert.strictEqual(F.stored(app, e), '5'); assert.near(+app.el('tl_c_sand').value, 5 * k, 1e-4); assert.match(txt(app.find('label[for="tl_c_sand"]')), /g\/m³/); assert.near(+cell(app, 0, 'sand_pptb').value, 2 * k, 0.05);
      assert.match(txt(app.el('tl_res')), /Sand on the last 3 rows \(g\/m³\)✓ 5\.71 \(criterion 14\.27\)/); assert.near(plain(app.win.WTS_testlog_page.read('sand_pptb', '10 g/m³')).v, 10 / k, 1e-9); assert.strictEqual(plain(app.win.WTS_testlog_page.read('sand_pptb', '7 pptb')).v, 7);
      U.setSystem('imperial'); app.flush(30); assert.strictEqual(e.value, '5'); assert.strictEqual(app.el('tl_c_sand').value, '5'); assert.strictEqual(stored(app).rows[0].sand_pptb, 2);
    },
  },
  {
    name: 'h14 s15 the answers stand in one line over the readings and are there before the first value; the gas rate in Metric without a decimal', wp: WP,
    run(app, assert) {
      sheet(app); assert.strictEqual(app.findAll('#tl_ans .wts-a').length, 0); app.click('tl_add'); app.flush(10); assert.strictEqual(app.findAll('#tl_ans .wts-a').length, 7, 'they do not come in under the fingers'); assert.ok(app.el('tl_ans').classList.contains('is-line'));
      app.win.WTS_panes.open('testlog', 'setup'); app.flush(10); assert.ok(!app.el('tl_ans').classList.contains('is-line'));
      app.win.WTS_testlog_store.save([row(0, 24, 100), row(1, 24, 500, { gas: { mode: 'rate', rate_mscfd: 5000 } })]); app.win.calcTestLog(); app.win.WTS_units.setSystem('metric'); app.flush(20); const g = app.findAll('#tl_ans .wts-a').filter((b) => /^Gas/.test(txt(b)))[0]; assert.match(txt(g), /^Gas\d{3},\d{3} Sm³\/d$/);
    },
  },
  {
    name: 's4 s10 Take from, Test Data Sheet: bean, measured rate and gravity on the choke pages; AGA-3 and Oil & Gas Rate take the last complete reading with the gas temperature of the run', wp: WP,
    run(app, assert) {
      // readings every 30 min; the last row has no gas temperature, so the gas reading is the one before it. A shut-in first: its highest WHP is the shut-in pressure
      const G = (h) => ({ hw_inH2O: h, ps_psig: 640, tf_F: 93 }), T = [{ t: 0, whp_psig: 3000 }, { t: 0.5, whp_psig: 3300, event: { type: 'close' } }, { t: 1, choke_64: 24, whp_psig: 2700, wht_F: 118, sep_psig: 650, sep_F: 97, oil: { m1_bbl: 100 }, gas: G(80), event: { type: 'open' } },
        { t: 1.5, choke_64: 32, whp_psig: 2600, wht_F: 120, sep_psig: 650, sep_F: 97, oil: { m1_bbl: 130 }, gas: G(110), bsw_pct: 3 }, { t: 2, choke_64: 32, whp_psig: 2590, oil: { m1_bbl: 161 }, gas: { hw_inH2O: 112, ps_psig: 641 }, bsw_pct: 4 }];
      seed(app, T, { tl_oilmode: 'meter', tl_gasmode: 'orifice', tl_watmode: 'bsw', tl_sg: 0.68, tl_co2: 3, tl_api: 38, tl_mf: 1.002, tl_shrink: 0.93, tl_D: 4.026, tl_d: 2.25, tl_thyd: 60, tl_tline: 60 }); const W = app.win, Q = W.WTS_testlog, seen = {}, UI = W.WTS_ui, take = UI.take;
      const rows = (r) => { app.hook.nav(r); app.flush(200); const m = W.WTS_takeFrom.menu(r).filter((x) => x.label === 'Test Data Sheet')[0]; assert.ok(m && !m.why, r + ': ' + (m && m.why)); m.run(); const o = {}; app.findAll('.wts-take-r').forEach((x) => { o[txt(x.children[1])] = txt(x.children[3]); }); return o; };
      const go = () => { app.click(app.find('.wts-take-f .wts-b--main')); app.flush(300); }, val = (id) => +F.stored(app, app.el(id));
      let o = rows('chokeperf'); assert.strictEqual(o['Bean size'], '32'); assert.strictEqual(o['Gas gravity'], '0.68'); assert.ok(/MSCFD|Mscf/i.test(o['Measured gas rate now, optional']), JSON.stringify(o)); assert.match(o['Shut-in wellhead pressure'], /^3,300 psig/); go();
      const per = plain(Q.periods()).filter((p) => p.kind === 'flow').pop(); assert.near(val('ck_qmg'), per.rates.gas_mscfd, 0.05); assert.strictEqual(val('ck_p1'), 2590); assert.strictEqual(val('ck_t'), 120);
      app.el('ck_fluid').value = 'liquid'; app.fire(app.el('ck_fluid'), 'change', { user: true }); app.flush(50); o = rows('chokeperf'); assert.ok(o, 'again');
      app.key(app.find('.wts-take'), 'Escape'); o = rows('chokeflow'); assert.strictEqual(o['Gas Gravity'] || o['Gas gravity'], '0.68'); app.key(app.find('.wts-take'), 'Escape');
      o = rows('aga3'); assert.match(o['Flowing Temp'], /^93 °F/); go(); assert.deepStrictEqual(['a_dP', 'a_Ps', 'a_Tf', 'a_oD', 'a_pD', 'a_SG', 'a_CO2'].map(val), [110, 640, 93, 2.25, 4.026, 0.68, 3]);
      assert.near(W.WTS_state.aga3.gas_mscfd, plain(Q.compute(Q.rows(), Q.setup()).rows[3].gas_mscfd), 1e-6, 'the rate of the sheet');
      o = rows('oilgas'); assert.ok(Object.keys(o).some((k) => /^Not taken: CO2/.test(k)), JSON.stringify(o)); go(); assert.deepStrictEqual(['og_int', 'og_m0', 'og_m1', 'og_bsw', 'og_dp', 'og_sp', 'og_gt', 'og_plate', 'og_run', 'og_gg', 'og_api', 'og_mf', 'og_sf'].map(val), [30, 130, 161, 4, 110, 640, 93, 2.25, 4.026, 0.68, 38, 1.002, 0.93]);
      assert.near(W.WTS_state.oilgas.oil_stbd, plain(Q.compute(Q.rows(), Q.setup()).rows[4].oil_stbd), 1e-6);
      o = rows('orifice'); assert.match(o['Flowing temperature'], /^93 °F/); app.key(app.find('.wts-take'), 'Escape'); assert.ok(take === UI.take && !seen.x);
      sheet(app); assert.ok(!/No complete/.test(txt(menu(app, 'tl_bar_send', /^AGA-3 Gas Metering/)))); W.WTS_ui.closeMenus(); app.click(menu(app, 'tl_bar_send', /^Oil & Gas Rate/)); app.flush(300); assert.ok(app.el('og_int') && W.WTS_ui, 'the page is open');
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 's13 h18 Choke Performance with a measured rate: both rates by name on top, the warning beside the bean table, the same beans in table and chart, a colour for each', wp: WP,
    run(app, assert) {
      app.hook.nav('chokeperf'); app.flush(200); const put = (id, v) => { app.input(id, v); app.flush(50); }; put('ck_size', '32'); put('ck_p1', '2700'); put('ck_pws', '3400'); const A = () => app.findAll('#pgBody .wts-a').map((b) => txt(b.children[0]) + ' | ' + txt(b.children[1])); assert.match(A()[0], /^Gas rate \| /);
      const calc = app.win.WTS_state.chokeperf.qCrit; put('ck_qmg', String(Math.round(calc * 0.4))); assert.match(A()[0], /^Gas rate, calculated \| /); assert.match(A()[1], /^Measured \| /); assert.ok(app.findAll('#pgBody .wts-a')[1].classList.contains('is-warn'));
      const say = app.findAll('#pgBody .pgk-say').filter((s) => s.getAttribute('data-wts-pane') === 'beanup')[0]; assert.match(txt(say), /⚠ Measured rate is -60 % off the bean equation/); assert.strictEqual(JSON.stringify(page(app).results).split('off the bean equation').length - 1, 1, 'once in the report');
      const S = app.el('ck_chart').__wtsSeries, ds = plain(S.datasets || S.series || S), l = ds.map((d) => d.label).filter((x) => /64/.test(x)), t = app.findAll('#ck_btbl tbody tr').map((r) => /^(\d+)\/64/.exec(txt(r.cells[0]))[1]); assert.deepStrictEqual(l.map((x) => /^\d+/.exec(x)[0]), t); assert.strictEqual(new Set(ds.filter((d) => /64/.test(d.label)).map((d) => d.color)).size, l.length);
      put('ck_qmg', ''); assert.ok(!A().some((x) => /^Measured/.test(x))); assert.ok(!/Measured rate/.test(txt(say)));
    },
  },
  {
    name: 'h9 Choke Flow Rates: the line over the fields holds the gas and the liquid rate', wp: WP,
    run(app, assert) {
      app.hook.nav('chokeflow'); app.flush(200); const n = app.find('.pgk-now'); assert.match(txt(n.children[0]), /^Gas [\d,.]+ /); assert.match(txt(n.children[1]), /^Liquid [\d,.]+ /); const was = txt(n.children[1]); app.input('cf_op', '1200'); app.flush(50); assert.notStrictEqual(txt(n.children[1]), was);
      app.input('cf_gor', ''); app.flush(50);
    },
  },
  {
    name: 's3 Meter Proving: the ticket and the oil rate chain of the page are no results beside own runs: grey "example", a line, not in the report, nothing for other pages', wp: WP,
    run(app, assert) {
      app.hook.nav('proving'); app.flush(200); const W = app.win, T = () => page(app).results.map((s) => s.title), I = () => page(app).inputs.map((s) => s.title), A = () => app.findAll('#pgBody .wts-a').map((b) => txt(b.children[0]) + '|' + txt(b.children[1])), put = (o) => { Object.keys(o).forEach((k) => app.input(k, o[k])); app.flush(50); };
      const all = T(); assert.ok(all.includes('Net Standard Volume') && all.includes('Meter Proving'), 'as it opens the report is whole: ' + all); assert.ok(!A().some((x) => /example/.test(x)));
      put({ pv_iv1: '12.571', pv_iv2: '12.573', pv_iv3: '12.572', pv_iv4: '12.571', pv_iv5: '12.572', pv_bpv: '12.6', pv_api: '38' });
      assert.deepStrictEqual(T().filter((x) => /Net Standard|Audit|Uncert/.test(x)), []); assert.ok(T().includes('Meter Proving') && T().includes('Liquid Properties')); assert.ok(!I().some((x) => /Ticket|Audit/.test(x)), I().join()); assert.ok(I().includes('Prover Runs'));
      assert.deepStrictEqual(A().slice(3), ['Net std volume|example', 'Net oil|example']); assert.match(txt(app.el('pv_res')), /This ticket is still the example of the page: not in the report\. Type your own\./); assert.strictEqual(W.WTS_state.proving.nsv, null); assert.strictEqual(W.WTS_state.proving.auditRate, null); assert.ok(W.WTS_state.proving.mf > 0.9); assert.ok(!(W.WTS_state.uncert || {}).proving);
      put({ pv_tc: '131000' }); assert.ok(T().includes('Net Standard Volume')); assert.match(A()[3], /^Net std volume\|[\d,.]+ bbl$/); assert.ok(W.WTS_state.proving.nsv > 0);
      // an own ticket with the factor of the example runs says so; the factor goes to no other page
      app.click(menu(app, 'pgk_proving_more', /^Example/)); app.flush(50); assert.match(A()[0], /example$/); assert.match(txt(app.el('pv_res')), /⚠ The meter factor is that of the example runs, not of your meter/); assert.strictEqual(W.WTS_state.proving.mf, null); put({ pv_tmf: '1.0021' }); assert.ok(!/example runs, not of your meter/.test(txt(app.el('pv_res'))));
    },
  },
  {
    name: 's3 s15 Sampling & GOR QC: example bottles beside own rates count for nothing; own bottles beside the example separator say it; several failed bottles in the plural', wp: WP,
    run(app, assert) {
      app.hook.nav('sepqc'); app.flush(200); const W = app.win, R = () => page(app), T = () => R().results.map((s) => s.title), A = () => app.findAll('#pgBody .wts-a').map((b) => txt(b.children[0]) + '|' + txt(b.children[1])), put = (o) => { Object.keys(o).forEach((k) => app.input(k, o[k])); app.flush(50); };
      assert.ok(T().includes('Sample Validity')); assert.match(A()[4], /4 of 4 good/); put({ sq_psep: '654', sq_tsep: '97', sq_qg: '5267', sq_qo: '855', sq_sgf: '0.68' });
      assert.ok(!T().includes('Sample Validity') && !R().inputs.some((s) => /Bottles/.test(s.title))); assert.strictEqual(A()[4], 'Bottles|example'); assert.strictEqual(A()[1], 'Correction|no lab gravity'); assert.strictEqual(W.WTS_state.sepqc.qGasCorr, 5267, 'no correction by a gravity nobody measured'); const j = JSON.stringify(R().results); assert.ok(!/✗|Resample|0\.7500/.test(j), j.slice(0, 300)); assert.match(j, /this GOR uses the field gravity/);
      put({ sq_sgl: '0.71' }); assert.ok(W.WTS_state.sepqc.qGasCorr < 5267); assert.ok(!/none yet/.test(txt(app.el('sq_res'))));
      put({ sq_sgl: '', sq_bid3: 'G-7', sq_bpo3: '300', sq_bpo4: '310' }); assert.ok(T().includes('Sample Validity')); const said = app.findAll('#pgBody .pgk-l').map(txt).join(' '); assert.match(said, /⚠ Bottles 3 and 4 failed, but their gravities still count/); assert.match(said, /bottles 3 and 4 failed but still count in the mean/); assert.match(txt(app.el('sq_res')), /✗ \d checks failed: resample/); assert.ok(!/\(s\)/.test(txt(app.el('sq_res'))));
      app.hook.nav('home'); app.flush(50); app.storage.removeItem('wts_page_sepqc'); app.hook.nav('sepqc'); app.flush(200); put({ sq_bid1: 'S-1' }); assert.match(A()[0], /example$/); assert.ok(T().includes('Sample Validity') && !T().includes('Shrinkage and GOR')); assert.match(txt(app.el('sq_res')), /checked against the example separator of the page, 500 psig and 100 °F/);
    },
  },
  {
    name: 'g5 Meter Proving: an entry of the oil rate chain that is not right holds back that tab alone; the report says it', wp: WP,
    run(app, assert) {
      app.storage.setItem('wts_page_proving', JSON.stringify({ f: { pv_ashr: '1.0355', pv_iv1: '49.951' } })); app.hook.nav('proving'); app.flush(200); const W = app.win, A = () => app.findAll('#pgBody .wts-a').map((b) => txt(b.children[1])); assert.ok(app.el('pv_ashr').value === '1.0355');
      app.input('pv_api', '33'); app.flush(50); assert.ok(W.WTS_state.proving.ok && W.WTS_state.proving.mf > 0.9); assert.match(A()[0], /^\d\.\d{4}$/); assert.strictEqual(A()[4], '—'); assert.ok(app.el('pv_ashr').classList.contains('input-err')); const e = app.find('#pv_res .val-error'); assert.strictEqual(e.getAttribute('data-wts-pane'), 'chain'); assert.match(txt(e), /shrinkage factor must be above 0\.3 and no more than 1/);
      const r = page(app).results; assert.ok(r.some((s) => s.title === 'Meter Proving')); assert.match(JSON.stringify(r.filter((s) => /Audit Trail/.test(s.title))), /Not worked out.*shrinkage factor/); app.click(e.querySelector('li')); app.flush(20); assert.strictEqual(W.WTS_panes.list()[0].id, 'chain');
      app.input('pv_ashr', '0.95'); app.flush(50); assert.ok(!app.find('#pv_res .val-error')); app.input('pv_iv2', '-1'); app.flush(50); assert.ok(app.el('pv_iv2').value !== '-1' || !W.WTS_state.proving.ok, 'a run that cannot be still stops the proving');
    },
  },
  {
    name: 'n4 Meter Proving: repeatability is judged with the decimals that are shown', wp: WP,
    run(app, assert) {
      const C = (v) => { const r = plain(app.win.WTS_proving_compute(app.toWin({ group: 'crude', apiObs: 32.5, tHyd: 75, bpv: 50, proverId: 15.25, wall: 0.375, runs: v.map((x) => ({ iv: x, tp: 78.2, pp: 95, tm: 78, pm: 100 })), ticket: { open: 0, close: 1, tm: 60, pm: 0, sw: 0 }, audit: { interval: 60, apiObs: 35, tHyd: 60, m0: 0, m1: 1, tLine: 60, bsw: 0, mf: 1, shr: 1 } }))); assert.ok(r.ok, JSON.stringify(r.errors)); return r.prove; };
      const a = C([49.95, 49.96, 49.95]); assert.near(a.rangePct, 100 * (49.96 / 49.95 - 1), 1e-9); assert.strictEqual(a.rangePct.toFixed(4), '0.0200'); assert.strictEqual(a.repeatOk, true); assert.strictEqual(C([49.95, 49.9605, 49.95]).repeatOk, false);
      app.hook.nav('proving'); app.flush(200); app.input('pv_tsw', '0.3'); /* a ticket of one's own */ for (let k = 4; k <= 5; k++) ['iv', 'tp', 'pp', 'tm', 'pm'].forEach((x) => app.input('pv_' + x + k, '')); app.flush(50); const s = txt(app.el('pv_res')); assert.match(s, /✗ Repeatability 0\.02\d\d % over 3 runs exceeds the 0\.02 % limit/); assert.match(s, /The proving failed \(repeatability 0\.02(?!00)\d\d %, limit 0\.02 %\)/);
    },
  },
  {
    name: 's14 AGA-3 and Dual Choke in Metric: the metric value stands first; Field as before', wp: WP,
    run(app, assert) {
      const W = app.win, rows = (id) => app.findAll('#' + id + ' .rrow').map((r) => txt(r)); app.hook.nav('aga3'); app.flush(200); W.calcAGA3(); assert.match(rows('a_res')[0], /^Gas Rate \(SCF\/hr\)/);
      W.WTS_units.setSystem('metric'); app.flush(200); let l = rows('a_res'); assert.match(l[0], /^Gas Rate \(Sm³\/d\)/); assert.match(l[1], /^Gas Rate \(Sm³\/h\)/); assert.match(l[2], /^Gas Rate \(SCF\/hr\)/); const k = l.findIndex((x) => /^Gas Density/.test(x)); assert.match(l[k], /kg\/m³/); assert.match(l[k + 1], /lb\/ft3/);
      const q = W._agaLast.Qmscfd; assert.rel(parseFloat(l[0].replace(/.*d\)/, '').replace(/,/g, '')), q * 28.3168466, 5e-5);
      app.hook.nav('choke'); app.flush(200); W.calcChoke(); l = rows('c_res'); const r = W._chokeLast; assert.match(l[0], /^Intermediate Pressure \(P2\)[\d,]+ kPa\(g\) \([\d,.]+ psig\)$/); assert.rel(parseFloat(l[0].replace(/.*\(P2\)/, '').replace(/,/g, '')), r.P2 * 6.89476, 1e-4);
      assert.ok(l.filter((x) => /psi\b|MSCF|BPD|in2/.test(x)).every((x) => /(kPa|kPa\(g\)|Sm³\/d|m³\/d|Sm³\/Sm³|mm²) \([^)]*(psi|psig|MSCF\/D|BPD|in2|SCF\/STB)\)/.test(x)), l.join(' | '));
      W.WTS_units.setSystem('imperial'); app.flush(200); W.calcChoke(); assert.match(rows('c_res')[0], /^Intermediate Pressure \(P2\)[\d,.]+ psig$/); assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'h6 Turbine Meter: the grey value of an empty field is in the unit of the field and fits it', wp: WP,
    run(app, assert) {
      const W = app.win; app.hook.nav('turbmeter'); app.flush(200); const p = (id) => app.el(id).placeholder; W.calcTurbMeter(); assert.strictEqual(p('tm_dp'), '5'); assert.strictEqual(p('tm_pv'), 'by liquid'); const a = txt(app.el('tm_res')).slice(0, 300);
      W.WTS_units.setSystem('metric'); app.flush(200); assert.strictEqual(p('tm_dp'), '34.5'); assert.ok(/34|assumed/.test(txt(app.el('tm_res')))); W.WTS_units.setSystem('imperial'); app.flush(200); assert.strictEqual(p('tm_dp'), '5'); assert.strictEqual(txt(app.el('tm_res')).slice(0, 300), a);
    },
  },
  {
    name: 's12 prover runs: Enter goes along the run, after the last value to the next run; the line under the table says it', wp: WP,
    run(app, assert) {
      app.hook.nav('proving'); app.flush(200); const at = () => app.document.activeElement.id, e = app.el('pv_iv1'); e.focus(); const seen = []; for (let i = 0; i < 6; i++) { app.key(app.document.activeElement, 'Enter'); app.flush(10); seen.push(at()); }
      assert.deepStrictEqual(seen, ['pv_tp1', 'pv_pp1', 'pv_tm1', 'pv_pm1', 'pv_iv2', 'pv_tp2']); app.el('pv_pm5').focus(); app.key(app.el('pv_pm5'), 'Enter'); app.flush(10); assert.strictEqual(at(), 'pv_addrun'); assert.match(txt(app.find('#pv_root .pgk-hint')), /^Enter: next value of the run/);
    },
  },
];
