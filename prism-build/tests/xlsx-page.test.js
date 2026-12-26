// Release 5.1 lane 5.1/L1 — the Workbook export on every page, the job workbook and the PRiSM Tab-7 workbook (docs/V5X-PLAN.md §5.1-1 U1 / U2,
// §5.1-4 "Exports"; host patch v51-xlsx applied in memory; byte-exact Blobs).
//
//   XP1 the panel beside PDF carries the Workbook button as its first row (exportPageXLSX; 6.3); a click on a calculator page downloads an .xlsx whose
//       first part is [Content_Types].xml, named like the CSV / JSON files
//   XP2 aga3 / oilgas / gasdeliv / casing / wellperf: the Inputs / Results sheets hold exactly WTS_pageResults() (section, item, value as shown,
//       number, unit), the tables become T sheets
//   XP3 collectPageReport without the series option is deep-equal to the 5.0 host (charts off and on), WTS_pageResults unchanged, and the
//       report-snapshot pins of report-snapshots.test.js are not moved by the patch (the aga3 / oilgas page models)
//   XP4 PRiSM Tab 7: PRiSM_reportModel() (sections + plots with series), the ".xlsx workbook" button, log-log and semilog plots as native charts
//   XP5 Metric + decimal comma: numbers stay numbers (the shown "1234,5" parsed with the model's decimal comma, ungrouped style)
//   XP6 job workbooks for the built-in daily and final templates (WTS_xlsx.exportJob, the 5.0 job model); the template's name on Summary
//   XP7 PRiSM_reportModel in a mode extension (DFIT reference demo): non-empty, the mode's header and key rows, its block sections, its plots as
//       ext pictures (picture sheets), and the workbook builds
'use strict';

const crypto = require('crypto');

const WP = '51-W';
const OPTS = { hostPatches: ['v51-xlsx'], blob: 'binary' };
const plain = (v) => JSON.parse(JSON.stringify(v));
const trim = (rows) => { const out = rows.map((r) => { const a = r.slice(); while (a.length && a[a.length - 1] == null) a.pop(); return a; }); while (out.length && !out[out.length - 1].length) out.pop(); return out; };
const h16 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const CALC = { aga3: 'calcAGA3', oilgas: 'calcOilGas', casing: 'calcCasing', gasdeliv: null, wellperf: null };
function show(app, route) {
  const W = app.win;
  app.hook.nav(route); app.flush(300);
  if (CALC[route] && typeof W[CALC[route]] === 'function') { W[CALC[route]](); app.flush(100); }
}
async function exportNow(app) {
  const n0 = app.downloads.length;
  const r = await app.win.exportPageXLSX();
  app.flush(50);
  const d = app.downloads[n0];
  return { r, d };
}
// WTS_pageResults() → the rows the Inputs / Results sheets must hold
function expectRows(list) {
  const rows = [['Section', 'Item', 'Value (as shown)', 'Number', 'Unit']];
  list.forEach((s) => s.items.forEach((it) => {
    if (it.type === 'value') rows.push([s.title, it.label, String(it.value), it.number == null ? null : it.number, it.unit || null]);
    else if (it.type === 'note' || it.type === 'verdict') rows.push([s.title, it.title || (it.type === 'verdict' ? 'Verdict' : 'Note'), it.text]);
  }));
  return trim(rows);
}

module.exports = [
  {
    name: 'XP1 Workbook is the first row beside PDF; a click downloads an .xlsx',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const bar = app.el('exportBtns'), btns = [...bar.querySelectorAll('button')];
      const i = btns.findIndex((b) => /exportPageXLSX\(\)/.test(b.getAttribute('onclick') || ''));
      assert.ok(i !== -1, 'Workbook button');
      assert.strictEqual(btns[i], app.find('#pgExportPanel [data-role=common] .wts-row'), 'first row of the panel beside PDF (6.3)');
      assert.ok(/Workbook/.test(btns[i].textContent) && /\.xlsx workbook/.test(btns[i].getAttribute('title')), 'label / title');
      assert.strictEqual(typeof app.win.exportPageXLSX, 'function');
      show(app, 'oilgas');
      app.click(btns[i]); app.flush(50);
      await new Promise((r) => setImmediate(r)); app.flush(50); await new Promise((r) => setImmediate(r));
      const d = app.downloads[app.downloads.length - 1];
      assert.ok(d && /^Oil_Gas[A-Za-z_]*_\d{4}-\d{2}-\d{2}\.xlsx$/.test(d.filename), 'file name like the CSV / JSON exports: ' + (d && d.filename));
      assert.ok(d.bytes && d.bytes[0] === 0x50 && d.bytes[1] === 0x4b && Buffer.from(d.bytes.slice(30, 49)).toString() === '[Content_Types].xml', 'a ZIP starting with [Content_Types].xml');
      const rd = await app.win.WTS_xlsx.read(d.bytes);
      assert.ok(rd.ok && rd.sheets.Summary && rd.sheets.Inputs && rd.sheets.Results, 'Summary / Inputs / Results');
    },
  },
  {
    name: 'XP2 Inputs / Results = WTS_pageResults() on aga3, oilgas, gasdeliv, casing, wellperf; tables → T sheets',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      for (const route of Object.keys(CALC)) {
        show(app, route);
        const want = app.win.WTS_pageResults();
        assert.ok(want.inputs.length + want.results.length > 0, route + ' has a model');
        const { r, d } = await exportNow(app);
        assert.ok(r && r.ok && d && d.bytes, route + ' exported');
        const rd = await app.win.WTS_xlsx.read(d.bytes);
        assert.deepStrictEqual(plain(rd.sheets.Inputs), expectRows(want.inputs), route + ' Inputs = WTS_pageResults().inputs');
        assert.deepStrictEqual(plain(rd.sheets.Results), expectRows(want.results), route + ' Results = WTS_pageResults().results');
        const nT = want.inputs.concat(want.results).reduce((n, s) => n + s.items.filter((it) => it.type === 'table' && it.rows.length).length, 0);
        assert.strictEqual(Object.keys(rd.sheets).filter((n) => /^T\d+ /.test(n)).length, nT, route + ' one T sheet per table (' + nT + ')');
        // number cells keep the shown decimals: a grouped value gets a grouped style
        if (route === 'oilgas') assert.ok(rd.sheets.Results.slice(1).some((row) => typeof row[3] === 'number'), 'numbers are numbers');
      }
    },
  },
  {
    name: 'XP3 without series the page model equals the 5.0 host; WTS_pageResults and the report-snapshot pins unchanged',
    wp: WP, opts: OPTS,
    run(app, assert, ctx) {
      const PINS = { aga3: 'abaf9924810ca406', oilgas: 'e7719e71fdbe59a3' };   // report-snapshots.test.js (5.0 Wave 0)
      assert.ok(typeof app.win.exportPageXLSX === 'function' && typeof app.win.WTS_reportModel === 'object', 'the v51-xlsx patch is applied (this test compares the patched host with the 5.0 host)');
      const b = ctx.loadApp({ html: ctx.harness.unpatchedHtml(['v51-xlsx'], ctx.mode) });   // the 5.0 host (the built HTML is patched since 5.1)
      try {
        ['aga3', 'oilgas', 'gasdeliv'].forEach((route) => {
          show(app, route); show(b, route);
          const strip = (m) => { const x = plain(m); delete x.date; return x; };
          [{ charts: false }, { charts: false, units: true }, { charts: true }].forEach((o) => {
            assert.deepStrictEqual(strip(app.win.collectPageReport(app.el('pgBody'), app.toWin(o))), strip(b.win.collectPageReport(b.el('pgBody'), b.toWin(o))), route + ' ' + JSON.stringify(o));
          });
          const p1 = plain(app.win.WTS_pageResults()), p0 = plain(b.win.WTS_pageResults()); delete p1.exported; delete p0.exported;
          assert.deepStrictEqual(p1, p0, route + ' WTS_pageResults unchanged');
          if (PINS[route]) {
            const m = app.win.collectPageReport(app.el('pgBody'), { charts: false });
            assert.strictEqual(h16(JSON.stringify({ title: m.title, subtitle: m.subtitle, inputs: m.inputs, results: m.results, notes: m.notes })), PINS[route], route + ' report-snapshot pin');
          }
        });
      } finally { b.dispose && b.dispose(); }
    },
  },
  {
    name: 'XP4 PRiSM Tab 7: PRiSM_reportModel, the .xlsx workbook button, log-log and semilog native charts',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win;
      app.openPRiSM();
      app.seedSample();
      W.PRiSM_setWell(app.toWin({ pi: 4200, testType: 'drawdown', q: 850, Bo: 1.25, mu_o: 1.1, ct: 1.2e-5, h: 35, phi: 0.18, rw: 0.354, fluidType: 'oil' }), app.toWin({ source: 'sample' }));
      const fit = { modelKey: 'homogeneous', kind: 'pressure', source: 'regression', params: { Cd: 80, S: 2.5 }, phys: { k: 45.0, kh: 1575, C: 8.48e-4, Cd: 80, S: 2.5 },
        r2: 0.99999, rmse: 0.31, aic: -120.4, iterations: 7, converged: true, scales: { A: 104.78, B: 39854 }, pRef: 4200, pRefSource: 'pi' };
      W.PRiSM_state.model = 'homogeneous'; W.PRiSM_state.params = app.toWin(fit.params); W.PRiSM_setLastFit(app.toWin(fit));
      const m = W.PRiSM_reportModel();
      assert.ok(m && m.format === 'prism' && !m.empty && Array.isArray(m.sections) && m.sections.length >= 3, 'report model');
      assert.ok(m.sections.some((s) => s.title === 'Key results (field units)' && s.items[0].type === 'table' && s.items[0].rows.some((r) => /^Permeability k$/.test(r[0].t))), 'key results table');
      const keys = m.plots.map((p) => p.key);
      assert.ok(keys.indexOf('bourdet') !== -1 && keys.indexOf('mdh') !== -1, 'log-log and semilog plots: ' + keys.join(','));
      const bd = m.plots.find((p) => p.key === 'bourdet');
      assert.ok(bd.series.length >= 2 && bd.series[0].label === 'Δp' && bd.series[1].label === 'Derivative' && bd.series[0].data.length > 10, 'Δp and derivative series');
      const a = W.PRiSM_getAnalysisData(W.PRiSM_dataset);
      assert.strictEqual(bd.series[0].data.length, a.t.length, 'one point per analysed sample');
      assert.ok(Math.abs(bd.series[0].data[3].x - a.t[3]) < 1e-12 && Math.abs(bd.series[0].data[3].y - a.dp[3]) < 1e-12, 'series = the analysis data (C2)');
      assert.ok(bd.series.some((s) => s.label === 'Model Δp'), 'the model overlay of the fit');
      // 6.4: the workbook stands under PDF ▾ of the header (was a button of step ⑤)
      const btn = W.PRiSM_headerRows().find((r) => r.id === 'xlsx');
      assert.ok(btn && btn.label === 'Workbook' && btn.hint === '.xlsx', 'row "Workbook .xlsx"');
      const n0 = app.downloads.length;
      btn.run();
      for (let i = 0; i < 5; i++) { await new Promise((r) => setImmediate(r)); app.flush(20); }
      const d = app.downloads[n0];
      assert.ok(d && /^PRiSM_.*\.xlsx$/.test(d.filename) && d.bytes, 'downloaded ' + (d && d.filename));
      assert.ok(/Workbook ready/.test(app.el('prism_status').textContent), 'message');
      const rd = await W.WTS_xlsx.read(d.bytes);
      const cs = Object.keys(rd.sheets).filter((n) => /^C\d /.test(n));
      assert.ok(cs.some((n) => /Log-log/.test(n)) && cs.some((n) => /Semilog|MDH/.test(n)), 'chart sheets ' + cs.join(' | '));
      const r = await W.PRiSM_exportWorkbook({ save: false, now: '2026-12-04T10:15:00Z' });
      const txt = Buffer.from(r.bytes).toString('utf8');
      const charts = txt.split('<c:chartSpace').slice(1);
      assert.ok(charts.length >= 2, 'native chart parts');
      assert.ok(/<c:valAx><c:axId val="50010"\/><c:scaling><c:logBase val="10"\/>[\s\S]*?<c:valAx><c:axId val="50020"\/><c:scaling><c:logBase val="10"\/>/.test(charts[0]), 'log-log axes on the Bourdet plot');
      assert.ok(/<c:valAx><c:axId val="50010"\/><c:scaling><c:logBase val="10"\/>[\s\S]*?<c:valAx><c:axId val="50020"\/><c:scaling><c:orientation/.test(charts[1]), 'semilog x on the MDH plot');
      assert.ok(rd.sheets.Results.some((row) => row[1] === 'R²'), 'fit quality on Results');
    },
  },
  {
    name: 'XP5 Metric + decimal comma: numbers stay numbers',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win;
      show(app, 'oilgas');
      W.WTS_units.setSystem('metric'); app.flush(50);
      W.WTS_a11y.decimalComma(true); app.flush(50);
      show(app, 'oilgas');
      const want = W.WTS_pageResults();
      const { d } = await exportNow(app);
      const rd = await W.WTS_xlsx.read(d.bytes);
      const rows = rd.sheets.Results.slice(1).filter((r) => typeof r[2] === 'string' && /^\d+,\d+(\s[^\d]*)?$/.test(r[2]));   // single values (a composite "a / b" keeps Number empty, the host rule)
      assert.ok(rows.length > 0, 'decimal-comma values present (' + rd.sheets.Results.slice(1, 6).map((r) => r[2]).join(' | ') + ')');
      rows.forEach((r) => assert.ok(typeof r[3] === 'number' && Math.abs(r[3] - parseFloat(r[2].replace(/\s.*$/, '').replace(',', '.'))) < 1e-9, r[2] + ' → ' + r[3]));
      assert.deepStrictEqual(plain(rd.sheets.Results), expectRows(want.results), 'Results = WTS_pageResults() in Metric + 1,5');
      const sum = rd.sheets.Summary.find((r) => r[0] === 'Unit system');
      assert.ok(sum && /metric/.test(sum[1]) && /decimal comma/.test(sum[1]), 'Summary names the context');
      const xml = Buffer.from(d.bytes).toString('utf8');
      assert.ok(/<c r="D\d+" s="1[0-6]"><v>/.test(xml), 'ungrouped styles (no group mark with 1,5 on)');
      W.WTS_a11y.decimalComma(false); W.WTS_units.setSystem('imperial'); app.flush(50);
    },
  },
  {
    name: 'XP6 job workbooks: daily and final (WTS_xlsx.exportJob on the 5.0 job model)',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win;
      ['aga3', 'oilgas'].forEach((r) => { show(app, r); if (typeof W.WTS_snapshotNow === 'function') W.WTS_snapshotNow(); });
      app.hook.nav('home'); app.flush(50);
      for (const t of ['daily', 'final']) {
        const jm = W.WTS_report.jobModel(app.toWin({ template: t }));
        assert.ok(jm && !jm.empty, t + ' job model');
        const r = await W.WTS_xlsx.exportJob(app.toWin({ template: t, save: false, now: '2026-12-04T10:15:00Z' }));
        assert.ok(r && r.ok, t + ' built: ' + (r && r.errors && r.errors.join('; ')));
        const rd = await W.WTS_xlsx.read(r.bytes);
        const tplRow = rd.sheets.Summary.find((x) => x[0] === 'Template');
        assert.ok(tplRow && tplRow[1] === jm.template.name, t + ' template name on Summary');
        const nKV = jm.sections.reduce((n, s) => n + s.items.filter((i) => i.type === 'kv').length, 0);
        assert.strictEqual(rd.sheets.Inputs.length - 1 + rd.sheets.Results.length - 1 - jm.sections.reduce((n, s) => n + s.items.filter((i) => i.type === 'note').length, 0), nKV, t + ' every value row of the job model');
        if (t === 'daily') assert.ok(rd.sheets.Results.concat(rd.sheets.Inputs).some((x) => / — /.test(String(x[0]))), t + ' page sections named "part — title": ' + [...new Set(rd.sheets.Results.concat(rd.sheets.Inputs).map((x) => x[0]))].join(' | '));
      }
      const n0 = app.downloads.length;
      await W.WTS_xlsx.exportJob(app.toWin({ template: 'final' }));
      app.flush(50);
      assert.ok(app.downloads.length === n0 + 1 && /\.xlsx$/.test(app.downloads[n0].filename), 'saved through WTS_reportModel.save');
    },
  },
  {
    name: 'XP7 PRiSM_reportModel in DFIT mode (reference demo): header, key rows, block sections, ext plots as pictures; workbook builds',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win;
      app.openPRiSM();
      W.PRiSM.setMode('dfit'); app.flush(50);
      assert.strictEqual(W.PRiSM.mode, 'dfit', 'DFIT mode');
      assert.ok(W.PRiSM_dfit_ui.loadDemo('reference'), 'reference demo loaded');
      let done = false, run = null;
      Promise.resolve(W.PRiSM_dfit_analyse()).then((v) => { done = true; run = v; }, (e) => { done = true; run = e; });
      for (let i = 0; i < 4000 && !done; i++) await app.flushAsync(5);
      assert.ok(run && run.ok === true, 'analysed');
      const X = W.PRiSM_modeExt.dfit, hx = X.reportHeader(W.PRiSM_reportData());
      const m = W.PRiSM_reportModel();
      assert.ok(m && !m.empty && m.mode === 'dfit', 'non-empty DFIT model');
      assert.strictEqual(m.title, hx.title, 'the mode header title: ' + hx.title);
      const key = m.sections.find((s) => s.title === 'Key results (field units)');
      assert.ok(key && hx.keyRows.length && hx.keyRows.every((r) => key.items.some((it) => it.type === 'kv' && it.label === r[0] && it.value === String(r[1]))), 'key rows');
      ['DFIT headline', 'Closure board', 'After-closure analysis'].forEach((t) => assert.ok(m.sections.some((s) => s.title === t && s.items.length > 0), 'block section ' + t));
      assert.ok(!m.sections.some((s) => /Semilog|Horner/.test(s.title)), 'no PTA-only sections');
      assert.ok(m.plots.length > 0 && m.plots.every((p) => p.ext === true && !p.series), 'mode plots are ext pictures (' + m.plots.length + ')');
      const r = await W.WTS_xlsx.exportPage(app.toWin({ model: JSON.parse(JSON.stringify(m)), route: 'prism', now: '2026-12-04T10:15:00Z' }));
      assert.ok(r && r.ok, 'workbook built: ' + (r && r.errors && r.errors.join('; ')));
      assert.strictEqual(r.sheets.filter((n) => /^C\d+ /.test(n)).length, m.plots.length, 'one picture sheet per mode plot');
      const rd = await W.WTS_xlsx.read(r.bytes);
      assert.ok(rd.sheets.Results.some((row) => /^DFIT headline/.test(String(row[0]))), 'DFIT rows on Results');
      W.PRiSM.setMode('transient'); app.flush(50);
    },
  },
];
