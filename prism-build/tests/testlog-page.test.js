// Release 5.0 lane L1 — Test Data Sheet page (route testlog, prism-build/49-calc-testlog.js; docs/V5-PLAN.md §4.1 Tests).
//   TP1 render from the sidebar, built (no Wave-0 stub), set-up autosave, readings typed through the grid cells, periods table,
//       WTS_state.testlog, 'wts:testlog-changed' {wellId, periods, rows}
//   TP2 rows persist in wts_testlog_rows (canonical) and come back after a reload; grid cells are not page scalars
//   TP3 Metric + decimal comma round trip: typed "6894,76" kPa(g) → 1000 psig; the other cells unchanged bit for bit
//   TP4 400-row paste: 400 grid rows, report snapshot ≤ 60 kB (grid out of reports), the 400 kB cap with a notice
//   TP5 phone 390 px: the grid scrolls inside its own wrapper; Fill from historian on a button press (fake historian)
//   TP6 Import… with a WTS_import result (fake engine): time from t_ms
//   TP7 per-well rows (switch wells) and the project file round trip
//   TP8 registry status() (L8 STATUS fields)
//   TP9 the no-argument engine calls off the page = the page result (non-default Metric set-up); status cleared on a well switch
//   TP10 one wall-time rule (typed clocks + historian fill, site zone)
//   TP11 readings CSV export (cell rule, separators, units)
// Grid tests type through app.input on the text cells or paste a block (fixture rule: a programmatic '44,81' on a type=number
// field reads '' — the grid cells are text inputs read with the app number format).
'use strict';

const WP = 'V5L1';
const eq = (assert, a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);
function open(app) {
  const b = app.find('.nav-btn[data-p="testlog"]');
  if (!b) throw new Error('no testlog nav button');
  app.click(b); app.flush(50);
  if (!app.el('tl_root')) throw new Error('testlog page did not render');
}
const cell = (app, r, k) => app.find('#tl_grid input[data-r="' + r + '"][data-k="' + k + '"], #tl_grid select[data-r="' + r + '"][data-k="' + k + '"]');
const stored = (app) => JSON.parse(app.win.localStorage.getItem('wts_testlog_rows') || '{"rows":[]}').rows;
// four hourly readings with a cumulative oil meter (50 bbl/h) and a gas rate — set-up oil meter, gas rate, water from BS&W
function typeRows(app) {
  app.select('tl_gasmode', 'rate'); app.flush(10);
  app.input('tl_shrink', '0.95'); app.input('tl_api', '35');
  for (let i = 0; i < 4; i++) {
    app.click('tl_add'); app.flush(5);
    app.input(cell(app, i, 't'), String(i));
    app.input(cell(app, i, 'whp_psig'), String(850 + i));
    app.input(cell(app, i, 'oil.m1_bbl'), String(1000 + 50 * i));
    app.input(cell(app, i, 'bsw_pct'), '2');
    app.input(cell(app, i, 'gas.rate_mscfd'), '1500');
  }
  app.flush(50);
}

module.exports = [
  {
    name: 'TP1 render, built (no stub), readings typed in the grid → periods, WTS_state.testlog and wts:testlog-changed',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const e = W.WTS_calcRegistry.testlog;
      assert.ok(e && !e.NOT_BUILT && e.group === 'Well Test & Flowlines' && e.title === 'Test Data Sheet', 'registry entry built');
      assert.ok(!W.WTS_testlog.NOT_BUILT, 'engine built');
      const stubs = W.__V5_STUBS || [];
      assert.ok(stubs.indexOf('testlog page') === -1 && stubs.indexOf('WTS_testlog') === -1, 'no L1 stub listed');
      let ev = null;
      W.document.addEventListener('wts:testlog-changed', (x) => { ev = x.detail; });
      open(app);
      typeRows(app);
      const s = W.WTS_state.testlog;
      assert.ok(s && s.periods.length === 1, 'one period');
      const p = s.periods[0];
      // rows 2–4 each 50 bbl in 60 min: 50 × 1 × CTL(35 API, 60 °F) = 1 × 0.98 × 0.95 × 24 = 1117.2 STB/d (L1-NET-1)
      assert.ok(Math.abs(p.rates.oil_stbd - 1117.2) < 1e-9, 'oil 1117.2: ' + p.rates.oil_stbd);
      assert.ok(Math.abs(p.gor_scf_stb - 1500000 / 1117.2) < 1e-9, 'GOR');
      assert.strictEqual(p.stable, true);
      assert.ok(ev && ev.periods === 1 && ev.rows === 4, 'event detail counts: ' + JSON.stringify(ev));
      assert.ok(app.el('tl_ptable'), 'periods table'); assert.ok(app.find('#tl_res .rbox .rrow'), 'result rows');
      assert.ok(/Notes/.test(app.el('tl_res').textContent), 'Notes box');
      assert.ok(/✓ P1 is stable/.test(app.el('tl_res').textContent), 'stability verdict');
      // computed cell of row 2 shows the oil rate
      assert.ok(/1[,.]?117\.2/.test(app.find('#tl_grid tr[data-r="1"] .tl-c[data-c="oil"]').textContent), 'computed cell');
      assert.ok(!/NaN|undefined|Infinity/.test(app.el('pgBody').textContent), 'no NaN / undefined');
      assert.strictEqual(app.errors.length, 0, 'no page errors: ' + app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'TP2 rows persist canonical in wts_testlog_rows and survive a reload; the grid cells are not autosaved scalars',
    wp: WP,
    run(app, assert) {
      open(app); typeRows(app);
      app.input('tl_tol', '4'); app.flush(2000);
      const rows = stored(app);
      assert.strictEqual(rows.length, 4);
      eq(assert, rows[3], { t: 3, whp_psig: 853, oil: { m1_bbl: 1150 }, gas: { rate_mscfd: 1500 }, bsw_pct: 2 }, 'row stored as typed, input fields only');
      const pg = JSON.parse(app.win.localStorage.getItem('wts_page_testlog'));
      assert.strictEqual(pg.f.tl_tol, '4', 'set-up scalar autosaved');
      assert.ok(Object.keys(pg.f).every((k) => /^tl_/.test(k)), 'only tl_* scalars, no grid cells: ' + Object.keys(pg.f).length);
      const app2 = app.reload();
      try {
        // the engine's no-argument calls read the stored sheet without the page open (L7 / L8 use them)
        const P0 = app2.win.WTS_testlog.periods();
        assert.ok(P0.length === 1 && Math.abs(P0[0].rates.oil_stbd - 1117.2) < 1e-9, 'periods() from storage before the page opens');
        open(app2); app2.flush(100);
        assert.strictEqual(app2.el('tl_tol').value, '4', 'scalar restored');
        assert.strictEqual(cell(app2, 3, 'whp_psig').value, '853', 'row restored in the grid');
        assert.strictEqual(app2.win.WTS_state.testlog.periods[0].stability.tol_pct, 4, 'restored tolerance used');
      } finally { app2.dispose(); }
    },
  },
  {
    name: 'TP3 Metric + decimal comma round trip: a typed "6894,76" kPa(g) is 1000 psig; untouched cells keep their canonical values',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app); typeRows(app);
      const before = JSON.stringify(stored(app));
      W.WTS_units.setSystem('metric'); W.WTS_a11y.decimalComma(true); app.flush(50);
      const c = cell(app, 0, 'whp_psig');
      // 850 psi × 6.89476 kPa/psi = 5860,546 (22-units factor), shown with the decimal comma; 6.6: one decimal while nobody is in the cell, the exact value with the focus
      assert.strictEqual(c.value, '5860,5', 'WHP shown in kPa with the decimal comma: ' + c.value);
      app.fire(c, 'focusin'); assert.strictEqual(c.value, String(Number((850 * 6.89476).toPrecision(10))).replace('.', ','), 'exact with the focus: ' + c.value); app.fire(c, 'focusout'); assert.strictEqual(c.value, '5860,5');
      assert.ok(/kPa/.test(app.find('#tl_grid thead').textContent), 'kPa header');
      app.input(cell(app, 1, 'whp_psig'), '6894,76');
      app.flush(20);
      const r1 = stored(app)[1].whp_psig;
      assert.ok(Math.abs(r1 - 6894.76 / 6.89476) < 1e-9, 'typed metric cell stored in psig: ' + r1);
      W.WTS_units.setSystem('imperial'); W.WTS_a11y.decimalComma(false); app.flush(50);
      const after = stored(app);
      const b = JSON.parse(before);
      b[1].whp_psig = r1;
      eq(assert, after, b, 'every other stored value unchanged by the round trip');
      assert.strictEqual(cell(app, 0, 'whp_psig').value, '850', 'imperial again');
      assert.strictEqual(cell(app, 1, 'whp_psig').value, '1000', 'the edited cell reads 1000 psig');
    },
  },
  {
    name: 'TP4 400-row paste, report snapshot ≤ 60 kB, the 400 kB storage cap with a notice',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app);
      app.select('tl_gasmode', 'rate'); app.flush(10);
      const cols = W.WTS_testlog_page.cols().map((c) => c.k);
      const iT = cols.indexOf('t'), iO = cols.indexOf('oil.m1_bbl'), iG = cols.indexOf('gas.rate_mscfd'), iW = cols.indexOf('whp_psig');
      const lines = [];
      for (let i = 0; i < 400; i++) { const a = new Array(cols.length).fill(''); a[iT] = String(i * 0.5); a[iO] = String(1000 + 25 * i); a[iG] = '1500'; a[iW] = String(850 + (i % 3)); lines.push(a.join('\t')); }
      app.input('tl_paste', lines.join('\n'));
      app.click('tl_paste_go'); app.flush(50);
      assert.strictEqual(stored(app).length, 400, '400 rows stored');
      assert.strictEqual(app.findAll('#tl_grid tbody tr').length, 400, '400 grid rows rendered');
      const s = W.WTS_state.testlog;
      assert.ok(Math.abs(s.periods[0].rates.oil_stbd - 25 * 1440 / 30) < 1e-9, '25 bbl per 30 min = 1200 bbl/d (CTL 1, no BS&W, MF 1, shrink 1)');
      const m = W.collectPageReport(app.el('pgBody'), { charts: false });
      const n = JSON.stringify(m).length;
      assert.ok(n <= 60000, 'report snapshot ' + n + ' B ≤ 60 kB');
      assert.ok(!/tl-cell|data-k/.test(JSON.stringify(m)), 'grid not in the report');
      assert.ok(m.results.length > 0, 'results in the report');
      assert.ok(W.localStorage.getItem('wts_testlog_rows').length <= 400000, 'rows ≤ 400 kB');
      // the cap: a sheet over 400 kB is not saved and the page says so
      const big = []; for (let i = 0; i < 2000; i++) big.push({ t: i, remark: 'x'.repeat(250) });
      assert.strictEqual(W.WTS_testlog_store.save(big), false, 'over-cap save refused');
      assert.strictEqual(stored(app).length, 400, 'stored sheet untouched');
      W.calcTestLog();
      assert.ok(/NOT saved/.test(app.el('tl_msg').textContent), 'notice: ' + app.el('tl_msg').textContent);
    },
  },
  {
    name: 'TP5 phone 390 px: the grid scrolls in its own wrapper; Fill from historian runs on a button press',
    wp: WP,
    opts: { viewport: { width: 390, height: 844 } },
    async run(app, assert) {
      const W = app.win;
      open(app);
      app.click('tl_add'); app.flush(10); app.input(cell(app, 0, 'wht_F'), '100');      // 6.6: a row with nothing but its time is not on the sheet yet
      const wrap = app.find('.tl-gridwrap');
      assert.ok(wrap && /overflow-x:\s*auto/.test(wrap.getAttribute('style')) && /max-width:\s*100%/.test(wrap.getAttribute('style')), 'grid wrapper scrolls horizontally inside the page');
      const pt = app.el('tl_ptable');
      assert.ok(pt && /overflow-x:\s*auto/.test(pt.parentNode.getAttribute('style') || ''), 'periods table scrolls in its own wrapper');
      // fake historian: two hourly time-weighted buckets of WHP in kPa (converted to psig through the spelling table) and WHT in °F
      const t0 = Date.parse('2026-12-01T08:00:00Z');
      let q = null;
      W.WTS_historian = { query: (o) => { q = o; return Promise.resolve({ series: [
        { tag: 'WHP', unit: 'kPa', t: [t0, t0 + 3600000], v: [6894.76, 6205.284] }, { tag: 'WHT', unit: '°F', t: [t0, t0 + 3600000], v: [120, 121] }] }); } };
      app.input('tl_h_from', '2026-12-01T08:00'); app.input('tl_h_to', '2026-12-01T10:00'); app.input('tl_h_whp', 'WHP'); app.input('tl_h_wht', 'WHT');
      assert.strictEqual(q, null, 'nothing read before the button');
      app.click('tl_h_go');
      await app.flushAsync(0); await app.flushAsync(0); app.flush(20);
      assert.ok(q && q.agg === 'twa' && q.bucketMs === 3600000, 'twa buckets of 60 min: ' + JSON.stringify(q));
      const rows = stored(app);
      assert.strictEqual(rows.length, 3, 'one typed row + two historian rows');
      assert.ok(Math.abs(rows[1].whp_psig - 6894.76 / 6.89476) < 1e-9 && rows[1].wht_F === 120, 'kPa → psig: ' + JSON.stringify(rows[1]));
      assert.ok(Math.abs(rows[2].t - rows[1].t - 1) < 1e-9, 'hourly t');
      assert.strictEqual(app.errors.length, 0, 'no page errors: ' + app.errors.map((x) => x.message).join('; '));
    },
  },
  {
    name: 'TP6 Import… maps a WTS_import result (fake engine): canonical values kept, time from t_ms (UTC epoch ms) → t (h) and clock',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app);
      app.select('tl_gasmode', 'rate'); app.flush(10);
      // stub engine (installed here): Import… says so and adds nothing
      W.WTS_import = app.toWin({ NOT_BUILT: true });
      app.click('tl_import'); app.flush(5);
      assert.ok(/not available/.test(app.el('tl_msg').textContent), 'stub importer → notice');
      assert.strictEqual(stored(app).length, 0);
      const t0 = Date.parse('2026-12-01T06:00:00Z');
      const res = { ok: true, errors: [], warnings: [], columns: [], tz: '+00:00', template: {}, t_ms: [t0, t0 + 1800000, t0 + 3600000],
        rows: [{ whp_psig: 900, 'gas.rate_mscfd': 1500, junk: 5 }, { whp_psig: 901, 'gas.rate_mscfd': 1510 }, { whp_psig: 902, 'gas.rate_mscfd': 1520 }] };
      const n = W.WTS_testlog_page.imported(app.toWin(res)); app.flush(10);
      assert.strictEqual(n, 3, 'three rows added');
      const rows = stored(app);
      assert.deepStrictEqual(rows.map((r) => r.t), [0, 0.5, 1], 't from t_ms (h from the first row)');
      assert.strictEqual(rows[1].clock, '2026-12-01T06:30', 'clock from t_ms (ISO, UTC)');
      assert.strictEqual(rows[2].gas.rate_mscfd, 1520); assert.strictEqual(rows[0].whp_psig, 900);
      assert.ok(!('junk' in rows[0]), 'keys outside the grid are dropped');
      // a second import continues after the last row (one step later)
      W.WTS_testlog_page.imported(app.toWin({ ok: true, rows: [{ whp_psig: 903 }], t_ms: [t0 + 7200000], tz: '+00:00' })); app.flush(5);
      assert.strictEqual(stored(app)[3].t, 2, 'continues from the last row\'s clock (06:00 → 08:00 = t 2 h)');
      // site zone +04:00: the clock is the site wall time
      W.WTS_testlog_page.imported(app.toWin({ ok: true, rows: [{ whp_psig: 904 }], t_ms: [t0 + 3 * 3600000], tz: '+04:00' })); app.flush(5);
      assert.strictEqual(stored(app)[4].clock, '2026-12-01T13:00', 'site wall time with the +04:00 zone');
      assert.strictEqual(W.WTS_state.testlog.periods[0].rows.length, 5, 'all rows in the period (none lost for want of a time)');
      assert.strictEqual(app.errors.length, 0, 'no page errors');
    },
  },
  {
    name: 'TP7 rows are per well (switching wells swaps the sheet) and travel in project files (save → new → open)',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app);
      typeRows(app);
      const a = JSON.stringify(stored(app));
      assert.strictEqual(stored(app).length, 4);
      const w1 = W.WTS_wells.active();
      const c = W.WTS_wells.create('Second well');
      const w2 = (c && (c.id || (c.well && c.well.id))) || null;
      assert.ok(w2, 'second well: ' + JSON.stringify(c));
      const sw = W.WTS_wells.switchTo(w2); app.flush(20);
      assert.ok(sw && sw.ok !== false, 'switched');
      assert.strictEqual(stored(app).length, 0, 'the new well has its own (empty) sheet');
      W.__WTS_TEST__.nav('testlog'); app.flush(20);
      assert.strictEqual(W.WTS_testlog.rows().length, 0, 'engine store reads the active well');
      W.WTS_wells.switchTo(w1); app.flush(20);
      assert.strictEqual(JSON.stringify(stored(app)), a, 'switching back restores the first well\'s rows');
      // project file round trip
      const payload = JSON.parse(JSON.stringify(W.WTS_project._buildPayload()));
      W.WTS_project['new'](); app.flush(20);
      assert.strictEqual(W.localStorage.getItem('wts_testlog_rows'), null, 'New clears the sheet');
      W.WTS_project.loadFromObject(app.toWin(payload)); app.flush(20);
      assert.strictEqual(JSON.stringify(stored(app)), a, 'Open brings the rows back');
      W.__WTS_TEST__.nav('testlog'); app.flush(20);
      assert.ok(Math.abs(W.WTS_state.testlog.periods[0].rates.oil_stbd - 1117.2) < 1e-9, 'and the periods recompute');
    },
  },
  {
    name: 'TP8 registry status(): empty → result → warn (L8 STATUS_FIELDS)',
    wp: WP,
    run(app, assert) {
      const W = app.win, e = W.WTS_calcRegistry.testlog;
      assert.strictEqual(typeof e.status, 'function', 'status() present');
      open(app);
      let s = e.status();
      assert.strictEqual(s.state, 'empty');
      typeRows(app);
      s = e.status();
      assert.strictEqual(s.state, 'result', JSON.stringify(s));
      assert.ok(typeof s.text === 'string' && s.text.length <= 80 && /1 period, 4 readings/.test(s.text), s.text);
      assert.ok(s.at && !isNaN(Date.parse(s.at)), 'ISO time');
      assert.deepStrictEqual(Object.keys(s).sort(), ['at', 'next', 'state', 'text'], 'STATUS fields');
      // a frozen WHP (4 identical rows) → warn
      for (let i = 0; i < 4; i++) app.input(cell(app, i, 'whp_psig'), '850');
      app.flush(20);
      assert.strictEqual(e.status().state, 'warn', 'data checks to review');
    },
  },
  {
    name: 'TP9 the no-argument engine calls off the page (L7 / L8 path) equal the page result with a non-default Metric set-up; status cleared on a well switch',
    wp: WP,
    run(app, assert) {
      const W = app.win, T = W.WTS_testlog;
      open(app);
      // non-default set-up typed in Metric: orifice run 102.2604 mm (4.026 in), bore 50.8 mm (2 in), patm 95.83 kPa(a), gross liquid meter,
      // water meter readings, tolerance 3 %
      W.WTS_units.setSystem('metric'); app.flush(20);
      app.select('tl_watmode', 'meter'); app.flush(5);
      app.input('tl_D', '102.2604'); app.input('tl_d', '50.8'); app.input('tl_patm', '95.83'); app.input('tl_tol', '3'); app.input('tl_api', '35');
      const g = app.el('tl_gross'); g.checked = true; g.dispatchEvent(new W.Event('change', { bubbles: true }));
      W.WTS_units.setSystem('imperial'); app.flush(20);
      const rows = [];
      for (let i = 0; i < 4; i++) rows.push({ t: i, whp_psig: 900 + i, sep_psig: 150, oil: { m1_bbl: 1000 + 52 * i }, bsw_pct: 10, water: { m1_bbl: 200 + 5 * i }, gas: { hw_inH2O: 50 + i, ps_psig: 150, tf_F: 90 } });
      W.WTS_testlog_store.save(app.toWin(rows));
      W.calcTestLog(); app.flush(20);
      const onPage = JSON.stringify(W.WTS_state.testlog.periods);
      const su = W.WTS_testlog_store.load().setup;
      assert.ok(Math.abs(su.gas.D_in - 4.026) < 1e-6 && Math.abs(su.gas.d_in - 2) < 1e-9 && su.oil.gross === true && su.water.mode === 'meter' && su.tol.tol_pct === 3, 'page set-up canonical: ' + JSON.stringify(su));
      W.WTS_pageAutosave.flush();
      W.__WTS_TEST__.nav('aga3'); app.flush(20);
      assert.ok(!app.el('tl_root'), 'off the page');
      const off = W.WTS_testlog_store.load().setup;
      assert.strictEqual(JSON.stringify(off), JSON.stringify(su), 'the saved scalars give the same set-up (canonical values, checkbox, selects)');
      assert.strictEqual(JSON.stringify(T.periods()), onPage, 'WTS_testlog.periods() off the page = the page result');
      assert.ok(Array.isArray(T.validate()) && T.reportModel().sections.length === 4, 'validate() / reportModel() without arguments');
      // a well switch clears the last result (status no longer reports the previous well)
      const c = W.WTS_wells.create('W2'); const id2 = (c && (c.id || (c.well && c.well.id)));
      W.WTS_wells.switchTo(id2); app.flush(20);
      assert.strictEqual(W.WTS_state.testlog, null, 'WTS_state.testlog cleared');
      assert.strictEqual(W.WTS_calcRegistry.testlog.status().state, 'empty', 'status of the new (empty) well');
    },
  },
  {
    name: 'TP10 one wall-time rule: typed clock rows then a historian fill give no CLOCK finding (also in a non-UTC zone); site zone respected',
    wp: WP,
    async run(app, assert) {
      const W = app.win;
      open(app);
      app.click('tl_add'); app.flush(5);
      app.click('tl_bar_col'); app.click(app.findAll('#tl_root .wts-row').filter((b) => /^Clock/.test(b.textContent))[0]); app.flush(5);      // 6.6: a column without any value is ticked first
      app.input(cell(app, 0, 't'), '0'); app.input(cell(app, 0, 'clock'), '2026-12-01T08:00'); app.input(cell(app, 0, 'whp_psig'), '900');
      const at = (txt) => new Date(txt).getTime();   // wall text in the browser zone (no site zone set)
      W.WTS_historian = { query: () => Promise.resolve({ series: [{ tag: 'WHP', unit: 'psig', t: [at('2026-12-01T09:00'), at('2026-12-01T10:00')], v: [905, 910] }] }) };
      app.input('tl_h_from', '2026-12-01T08:30'); app.input('tl_h_to', '2026-12-01T10:30'); app.input('tl_h_whp', 'WHP');
      app.click('tl_h_go'); await app.flushAsync(0); await app.flushAsync(0); app.flush(20);
      let rows = stored(app);
      assert.strictEqual(rows.length, 3);
      assert.strictEqual(rows[1].clock, '2026-12-01T09:00', 'clock = wall time: ' + rows[1].clock);
      assert.strictEqual(rows[1].t, 1, 't from the clock difference'); assert.strictEqual(rows[2].t, 2);
      assert.strictEqual(W.WTS_state.testlog.findings.filter((f) => f.code === 'CLOCK').length, 0, 'no CLOCK finding');
      // with a site zone +04:00 the historian clock is the site wall time
      const wid = W.WTS_wells.active();
      assert.ok(W.WTS_wells.meta(wid, app.toWin({ tz: '+04:00' })).ok, 'site zone set');
      W.WTS_historian = { query: () => Promise.resolve({ series: [{ tag: 'WHP', unit: 'psig', t: [Date.parse('2026-12-01T07:00:00Z')], v: [915] }] }) };
      app.click('tl_h_go'); await app.flushAsync(0); await app.flushAsync(0); app.flush(20);
      rows = stored(app);
      assert.strictEqual(rows[3].clock, '2026-12-01T11:00', '07:00 UTC = 11:00 at +04:00');
    },
  },
  {
    name: 'TP11 readings CSV: unit headers, the host cell rule (formula guard, quoting), ";" and the decimal comma with 1,5; Metric values converted',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      open(app);
      app.select('tl_gasmode', 'rate'); app.flush(5);
      W.WTS_testlog_store.save(app.toWin([{ t: 0.5, whp_psig: 1000, oil: { m1_bbl: 1234.5 }, gas: { rate_mscfd: 1500 }, remark: '=SUM(A1:A2)' }, { t: 1, remark: 'a, "b"' }]));
      W.calcTestLog(); app.flush(5);
      let csv = W.WTS_testlog_page.csv().split('\r\n');
      const head = csv[0].split(',');
      assert.ok(head.indexOf('WHP (psig)') !== -1 && head.indexOf('Oil meter (bbl)') !== -1 && head.indexOf('Gas rate (Mscf/d)') !== -1, 'unit headers: ' + csv[0]);
      const r1 = csv[1].split(',');
      assert.strictEqual(r1[head.indexOf('WHP (psig)')], '1000'); assert.strictEqual(r1[0], '0.5');
      assert.ok(csv[1].indexOf("'=SUM(A1:A2)") !== -1, 'formula guarded with a leading apostrophe: ' + csv[1]);
      assert.ok(csv[2].indexOf('"a, ""b"""') !== -1, 'quotes / separator quoted: ' + csv[2]);
      // decimal comma: ";" separator and "0,5"; Metric: WHP in kPa(g)
      W.WTS_a11y.decimalComma(true); W.WTS_units.setSystem('metric'); app.flush(10);
      csv = W.WTS_testlog_page.csv().split('\r\n');
      const h2 = csv[0].split(';'), v2 = csv[1].split(';');
      // a value with a decimal comma is quoted (the host cell rule quotes a comma), so a ";" file reads back unambiguously
      assert.strictEqual(v2[0], '"0,5"', 'decimal comma: ' + csv.slice(0, 2).join(' / '));
      const iw = h2.findIndex((x) => /^WHP \(/.test(x));
      assert.ok(/kPa/.test(h2[iw]), 'metric unit in the header: ' + h2[iw]);
      assert.ok(Math.abs(parseFloat(v2[iw].replace(/"/g, '').replace(',', '.')) - 6894.757) < 0.01, 'WHP 1000 psig in kPa(g): ' + v2[iw]);
      assert.strictEqual(h2.length, v2.length, 'no stray separator');
      W.WTS_a11y.decimalComma(false); W.WTS_units.setSystem('imperial');
    },
  },
];
