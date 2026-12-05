// Release 5.1 integration — the seams between lanes 5.1/L1 (WTS_xlsx, the v51-xlsx host patch) and 5.1/L2 (WTS_runSnap, WTS_reportTpl,
// the v51-tpl host patch) that each lane tested only against a stand-in of the other (docs/V5X-PLAN.md §5.1-8, record §5.1-12).
// The built HTML carries both patches; hostPatches makes the source build match it. Found here: a fresh export read back as "changed"
// (the snapshot's shown model lacked the Summary fields and the page's number / unit data); fixed in 49-calc-runsnap.js _shown / modelOf.
//   I51-1 the real Workbook export on oilgas carries a Run snapshot sheet, and the real verify reads the real bytes: "unchanged"; one edited
//         Results number → "changed" with the cell named
//   I51-2 the same on wellperf (the oil example, an as-shown route) in Metric with the decimal comma on
//   I51-3 the Quick Report template path: WTS_xlsx.exportJob({template:'all'}) → a job workbook with a Run snapshot sheet that verifies
//   I51-4 the picker lists the ".xlsx workbook" row and the Well Integrity Check built-in; the auto-report ("keep") uses the real
//         PRiSM_reportModel on route prism (not the lane fallback)
'use strict';

const WP = 'V51INT';
const OPTS = { hostPatches: ['v51-xlsx', 'v51-tpl'], blob: 'binary', idb: 'fake' };
const J = (v) => JSON.parse(JSON.stringify(v));
const tick = () => new Promise((r) => setImmediate(r));
async function settle(app, n) { for (let i = 0; i < (n || 6); i++) { app.flush(50); await tick(); } }
function show(app, route, calc) {
  app.hook.nav(route); app.flush(300);
  if (calc && typeof app.win[calc] === 'function') { app.win[calc](); app.flush(100); }
}
async function exportNow(app) {
  const n0 = app.downloads.length;
  const r = await app.win.exportPageXLSX();
  await settle(app, 4);
  return { r: r, d: app.downloads[n0] };
}

module.exports = [
  {
    name: 'I51-1 oilgas: real Workbook export → Run snapshot sheet → real verify "unchanged"; an edited number → changed',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win;
      assert.ok(W.WTS_xlsx && !W.WTS_xlsx.NOT_BUILT && W.WTS_runSnap && !W.WTS_runSnap.NOT_BUILT, 'both lanes built');
      // 5.2 Wave 0 (docs/V5X-PLAN.md §5.2.14): scoped to the 5.1 namespaces — the release-wide "no stub left" gate is int-v5 IV1
      assert.strictEqual((W.__V5_STUBS || []).filter((n) => ['WTS_zip', 'WTS_xlsx', 'WTS_reportTpl', 'WTS_runSnap'].indexOf(n) !== -1).join(','), '', 'no 5.1 stub left');
      await W.WTS_store.init(); await settle(app, 6);
      show(app, 'oilgas', 'calcOilGas');
      const { r, d } = await exportNow(app);
      assert.ok(r && r.ok && d && d.bytes, 'exported');
      assert.ok(r.snapshot && r.snapshot.format && r.snapshot.route === 'oilgas', 'the export built a run snapshot through WTS_runSnap');
      const rd = await W.WTS_xlsx.read(d.bytes);
      assert.ok(rd.ok && Array.isArray(rd.sheets['Run snapshot']), 'Run snapshot sheet');
      const v = J(await W.WTS_runSnap.verifyWorkbook(d.bytes));
      assert.strictEqual(v.state, 'unchanged', v.text);
      // one Results number changed in the workbook (book edited before build, the same bytes path as the export)
      const m = W.WTS_reportModel.page({ charts: true, units: true, series: true });
      const book = W.WTS_xlsx.fromReportModel(m, app.toWin({ charts: 'native' }));
      const res = book.sheets.find((s) => s.name === 'Results');
      let hit = null;
      for (let i = 1; i < res.rows.length && !hit; i++) { const c = res.rows[i][3]; if (c && typeof c === 'object' && typeof c.v === 'number') { hit = i; c.v = c.v + 1; } }
      assert.ok(hit, 'a Results number cell');
      const b2 = W.WTS_xlsx.build(book, app.toWin({ now: r.snapshot.at, snapshot: r.snapshot }));
      const v2 = J(await W.WTS_runSnap.verifyWorkbook(b2.bytes));
      assert.strictEqual(v2.state, 'changed', v2.text);
      assert.ok(v2.changes.length === 1 && v2.changes[0].sheet === 'Results' && v2.changes[0].cell === 'D' + (hit + 1), 'only that cell is named: ' + JSON.stringify(v2.changes));
    },
  },
  {
    name: 'I51-2 wellperf in Metric with the decimal comma: real export verifies "unchanged"',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win;
      await W.WTS_store.init(); await settle(app, 6);
      W.WTS_units.setSystem('metric'); W.WTS_a11y.decimalComma(true); app.flush(100);
      show(app, 'wellperf', null); app.flushUntilIdle(8000); await settle(app, 4);
      const { r, d } = await exportNow(app);
      assert.ok(r && r.ok && d && d.bytes, 'exported: ' + JSON.stringify(r && r.errors));
      assert.strictEqual(r.snapshot.unitSystem, 'metric', 'snapshot records the unit system');
      assert.strictEqual(r.snapshot.decimalComma, true, 'and the number format');
      const v = J(await W.WTS_runSnap.verifyWorkbook(d.bytes));
      assert.strictEqual(v.state, 'unchanged', v.text);
      W.WTS_a11y.decimalComma(false); W.WTS_units.setSystem('imperial'); app.flush(100);
    },
  },
  {
    name: 'I51-3 Quick Report template → WTS_xlsx.exportJob → job workbook with a Run snapshot sheet that verifies',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win;
      await W.WTS_store.init(); await settle(app, 6);
      show(app, 'oilgas', 'calcOilGas'); show(app, 'aga3', 'calcAGA3');
      if (typeof W.WTS_snapshotNow === 'function') W.WTS_snapshotNow();
      const n0 = app.downloads.length;
      const r = await W.WTS_xlsx.exportJob(app.toWin({ template: 'all' }));
      await settle(app, 4);
      assert.ok(r && r.ok, 'job workbook: ' + JSON.stringify(r && r.errors));
      const d = app.downloads[n0];
      assert.ok(d && d.bytes && /\.xlsx$/.test(d.filename), 'saved through WTS_reportModel.save: ' + (d && d.filename));
      const rd = await W.WTS_xlsx.read(d.bytes);
      assert.ok(Array.isArray(rd.sheets['Run snapshot']), 'Run snapshot sheet');
      const v = J(await W.WTS_runSnap.verifyWorkbook(d.bytes));
      assert.strictEqual(v.state, 'unchanged', v.text);
    },
  },
  {
    name: 'I51-4 picker .xlsx workbook row (template all) → verified job workbook; Well Integrity Check listed; prism auto-report uses the real PRiSM_reportModel',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win;
      assert.ok(W.WTS_rtBuiltin.some((t) => t.id === 'wellintegrity' && t.name === 'Well Integrity Check'), 'built-in pushed into RT_BUILTIN');
      await W.WTS_store.init(); await settle(app, 6);
      show(app, 'oilgas', 'calcOilGas');
      if (typeof W.WTS_snapshotNow === 'function') W.WTS_snapshotNow();
      W.WTS_reportTemplates.openPicker();
      const box = app.el('wts_rt_box');
      assert.ok(/Well Integrity Check/.test(box.innerHTML), 'the picker lists Well Integrity Check');
      const all = Array.from(box.querySelectorAll('input[name="wts_rt_pick"]')).find((x) => x.value === 'all');
      all.checked = true; app.change(all, 'all');
      const n0 = app.downloads.length;
      app.click(app.el('wts_rt_box').querySelector('[data-rt="v51xlsx"]'));
      await settle(app, 8);
      const d = app.downloads[n0];
      assert.ok(d && d.bytes && /\.xlsx$/.test(d.filename), 'the .xlsx workbook row downloads a workbook: ' + (d && d.filename));
      const rd = await W.WTS_xlsx.read(d.bytes);
      assert.ok(Array.isArray(rd.sheets['Run snapshot']), 'with a Run snapshot sheet');
      assert.strictEqual(J(await W.WTS_runSnap.verifyWorkbook(d.bytes)).state, 'unchanged', 'that verifies');
      assert.strictEqual(typeof W.PRiSM_reportModel, 'function', 'lane 5.1/L1 PRiSM_reportModel built');
      let called = 0; const orig = W.PRiSM_reportModel;
      // count calls through a property swap for this test only (restored below; not a wrapper in app code)
      W.PRiSM_reportModel = function () { called++; return orig.apply(this, arguments); };
      try {
        W.WTS_runSnap.autoreport.setPref(app.toWin({ on: { prism: true }, mode: 'keep' }));
        app.openPRiSM && app.openPRiSM(); app.flush(200);
        const h = W.WTS_runSnap.autoreport.handle(app.toWin({ route: 'prism', kind: 'dfit', ok: true, label: 'DFIT analysis' }));
        assert.ok(called >= 1, 'PRiSM_reportModel called');
        assert.ok(h && h.snap && h.snap.route === 'prism', 'snapshot route prism');
      } finally { W.PRiSM_reportModel = orig; }
    },
  },
  {
    name: 'I51-5 PRiSM Tab-7 workbook (DFIT reference demo, ext plots as pictures) verifies "unchanged"; no picture data in the snapshot JSON',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win;
      app.openPRiSM();
      W.PRiSM.setMode('dfit'); app.flush(50);
      assert.ok(W.PRiSM_dfit_ui.loadDemo('reference'), 'reference demo loaded');
      let done = false, run = null;
      Promise.resolve(W.PRiSM_dfit_analyse()).then((v) => { done = true; run = v; }, (e) => { done = true; run = e; });
      for (let i = 0; i < 4000 && !done; i++) await app.flushAsync(5);
      assert.ok(run && run.ok === true, 'analysed');
      const r = await W.PRiSM_exportWorkbook(app.toWin({ save: false }));
      assert.ok(r && r.ok && r.snapshot && r.snapshot.route === 'prism', 'Tab-7 workbook with a prism snapshot: ' + JSON.stringify(r && r.errors));
      const js = JSON.stringify(r.snapshot);
      assert.ok(!/data:image\//.test(js), 'no picture data URL in the snapshot (' + js.length + ' chars)');
      const v = J(await W.WTS_runSnap.verifyWorkbook(r.bytes));
      assert.strictEqual(v.state, 'unchanged', v.text);
      W.PRiSM.setMode('transient'); app.flush(50);
    },
  },
  {
    name: 'I51-6 auto-report download (plain, and with a template of chart mode image + blocks) verifies "unchanged"',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      await W.WTS_store.init(); await settle(app, 6);
      show(app, 'wellperf', null); app.flushUntilIdle(8000); await settle(app, 4);
      const m0 = W.WTS_reportModel.page({ charts: true, units: true, series: true });
      const keep = m0.results.map((x) => x.title).filter(Boolean).slice(0, 2);
      assert.ok(keep.length, 'results blocks to keep');
      W.WTS_reportTemplates.save(app.toWin({ id: 'ui516', name: 'Blocks', title: 'Blocks', v: 2, charts: 'image',
        sections: [{ type: 'pages', heading: 'Well', pages: ['wellperf'], blocks: { include: keep } }] }));
      for (const tpl of [null, 'ui516']) {
        R.autoreport.setPref(app.toWin({ on: { wellperf: true }, kinds: { wellperf: ['study', 'screen', 'wells'] }, mode: 'keep', template: tpl }));
        const h = R.autoreport.handle(app.toWin({ route: 'wellperf', kind: 'study', ok: true, label: 'Studies' }));
        assert.ok(h && h.snap, (tpl || 'plain') + ': handled');
        const n0 = app.downloads.length;
        await R.autoreport.download(); await settle(app, 4);
        const d = app.downloads[n0];
        assert.ok(d && d.bytes, (tpl || 'plain') + ': downloaded');
        const v = J(await R.verifyWorkbook(d.bytes));
        assert.strictEqual(v.state, 'unchanged', (tpl || 'plain') + ': ' + v.text);
      }
    },
  },
  {
    name: 'I51-7 a page default template with blocks: the Workbook export verifies "unchanged"',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win;
      await W.WTS_store.init(); await settle(app, 6);
      show(app, 'oilgas', 'calcOilGas');
      const m0 = W.WTS_reportModel.page({ charts: true, units: true, series: true });
      const keep = m0.results.map((x) => x.title).filter(Boolean).slice(0, 1);
      W.WTS_reportTemplates.save(app.toWin({ id: 'ui517', name: 'Page', title: 'Page', v: 2, scope: 'page', route: 'oilgas',
        sections: [{ type: 'pages', heading: 'Rates', pages: ['oilgas'], blocks: { include: keep } }] }));
      W.WTS_reportTpl.setPageDefault('oilgas', 'ui517');
      const pt = W.WTS_reportTpl.pageTemplate('oilgas');
      assert.ok(pt && pt.id === 'ui517', 'page default set');
      const { r, d } = await exportNow(app);
      assert.ok(r && r.ok && d && d.bytes, 'exported');
      const rd = await W.WTS_xlsx.read(d.bytes);
      assert.ok(rd.sheets.Results.slice(1).every((row) => row[0] === keep[0]), 'only the kept block on Results');
      const v = J(await W.WTS_runSnap.verifyWorkbook(d.bytes));
      assert.strictEqual(v.state, 'unchanged', v.text);
    },
  },
];
