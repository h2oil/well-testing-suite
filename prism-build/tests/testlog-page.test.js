// Release 5.0 lane L1 — Test Data Sheet page (route testlog, prism-build/49-calc-testlog.js; docs/V5-PLAN.md §4.1 Tests).
//   TP1 render from the sidebar, built (no Wave-0 stub), set-up autosave, readings typed through the grid cells, periods table,
//       WTS_state.testlog, 'wts:testlog-changed' {wellId, periods, rows}
//   TP2 rows persist in wts_testlog_rows (canonical) and come back after a reload; grid cells are not page scalars
//   TP3 Metric + decimal comma round trip: typed "6894,76" kPa(g) → 1000 psig; the other cells unchanged bit for bit
//   TP4 400-row paste: 400 grid rows, report snapshot ≤ 60 kB (grid out of reports), the 400 kB cap with a notice
//   TP5 phone 390 px: the grid scrolls inside its own wrapper; Fill from historian on a button press (fake historian)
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
      // 850 psi × 6.89476 kPa/psi = 5860,546 (22-units factor), shown with the decimal comma
      assert.strictEqual(c.value, String(Number((850 * 6.89476).toPrecision(10))).replace('.', ','), 'WHP shown in kPa with the decimal comma: ' + c.value);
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
      app.click('tl_add'); app.flush(10);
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
];
