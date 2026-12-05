// Release 5.1 integration review fixes (PROJECT-NOTES 5.1, review round 2): the workbook / run-snapshot findings of the 5.1 review.
//   R51-1 Verify fails closed: grid.v / charts / blocks and the number format sit in shown.head (hashed); editing any of them, or only
//         the readable top-level copy, with a cell edit reads "changed"; an untouched export still reads "unchanged"
//   R51-2 a job workbook does not re-apply template blocks: the workbook's section column = the job model's section titles (a v2
//         template with pages + allPages-with-blocks, and the Well Integrity Check built-in)
//   R51-3 a job page section is read in the number format it was captured in (captured with the point, exported with 1,5 and back)
//   R51-4 surrogate pairs: snapshot JSON chunks never split a pair; a text cell cut at 32,767 inside a pair; both verify "unchanged"
//   R51-5 a value shown in exponent form keeps the General format (no 0.000 for 1.000e-6)
//   R51-6 PRiSM: no 'Report date' row in the report model; two builds an hour apart give equal outputs / run hashes (transient + DFIT)
//   R51-7 PRiSM history plot carries the rate (Rate series and a Rate column on its C sheet)
//   R51-8 the run snapshot's app version is the release version (not the label text)
//   R51-9 'name<br>unit' table headers read 'name (unit)' in the collected report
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
function sections(rd) {
  const out = [];
  ['Inputs', 'Results'].forEach((n) => (rd.sheets[n] || []).slice(1).forEach((r) => { if (r && r[0] && out.indexOf(r[0]) === -1) out.push(r[0]); }));
  return out;
}
const secTitle = (s) => (s.part && s.title && s.part !== s.title ? s.part + ' — ' + s.title : String(s.title || s.part || ''));
// the section titles of a job model that carry kv / note items (the ones that reach the Inputs / Results sheets)
function modelSecs(jm) {
  const out = [];
  (jm.sections || []).forEach((s) => { if ((s.items || []).some((it) => it && (it.type === 'kv' || it.type === 'note'))) { const t = secTitle(s); if (out.indexOf(t) === -1) out.push(t); } });
  return out;
}
async function withOffset(W, ms, fn) {
  const RD = W.Date;
  class D extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + ms); } static now() { return RD.now() + ms; } }
  W.Date = D;
  try { return await fn(); } finally { W.Date = RD; }
}

module.exports = [
  {
    name: 'R51-1 Verify fails closed: grid / number-format edits (hashed in shown.head, or only the top-level copy) with a cell edit read "changed"',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, X = W.WTS_xlsx, R = W.WTS_runSnap;
      await W.WTS_store.init(); await settle(app, 6);
      show(app, 'oilgas', 'calcOilGas');
      const r = await X.exportPage(app.toWin({ route: 'oilgas', now: '2026-12-05T10:00:00Z' }));
      assert.ok(r && r.ok && r.snapshot, 'exported');
      const s0 = J(r.snapshot);
      assert.deepStrictEqual(s0.shown.head.grid, s0.grid, 'grid copied into shown.head');
      assert.strictEqual(s0.shown.head.dc, s0.decimalComma, 'decimal mark copied into shown.head');
      assert.strictEqual(J(await R.verifyWorkbook(r.bytes)).state, 'unchanged', 'untouched export');
      const m = W.WTS_reportModel.page({ charts: true, units: true, series: true });
      const edited = () => {
        const book = X.fromReportModel(m, app.toWin({ charts: 'native' }));
        const res = book.sheets.find((s) => s.name === 'Results');
        for (let i = 1; i < res.rows.length; i++) { const c = res.rows[i][3]; if (c && typeof c === 'object' && typeof c.v === 'number') { c.v = c.v * 10; res.rows[i][2] = 'edited'; break; } }
        return book;
      };
      const cases = {
        'top-level grid.v': (s) => { s.grid.v = 9; },
        'shown.head.grid.v': (s) => { s.shown.head.grid.v = 9; s.grid.v = 9; },
        'shown.head.grid.blocks': (s) => { s.shown.head.grid.blocks = { include: [], exclude: ['Combined Results'] }; s.grid.blocks = s.shown.head.grid.blocks; },
        'shown.head.grid.charts': (s) => { s.shown.head.grid.charts = 'none'; s.grid.charts = 'none'; },
        'shown.head.dc': (s) => { s.shown.head.dc = !s.shown.head.dc; s.decimalComma = s.shown.head.dc; },
        'shown.head.grid removed': (s) => { delete s.shown.head.grid; },
      };
      for (const k of Object.keys(cases)) {
        const s = J(s0); cases[k](s);
        const b = X.build(edited(), app.toWin({ now: s.at, snapshot: s }));
        const v = J(await R.verifyWorkbook(b.bytes));
        assert.strictEqual(v.state, 'changed', k + ': ' + v.text);
        if (/^shown/.test(k)) assert.ok(v.hashMismatch.indexOf('shown') !== -1, k + ' is covered by hashes.shown');
      }
      // the grid field alone (no cell edit) on the top-level copy: named
      const s1 = J(s0); s1.grid.charts = 'none';
      const v1 = J(await R.verifyWorkbook(X.build(X.fromReportModel(m, app.toWin({ charts: 'native' })), app.toWin({ now: s1.at, snapshot: s1 })).bytes));
      assert.strictEqual(v1.state, 'changed', v1.text);
      assert.ok(v1.changes.some((c) => c.sheet === 'Run snapshot' && c.cell === 'grid'), JSON.stringify(v1.changes));
      // an unknown layout builder: fail closed even with consistent hashes
      const G = X.GRID, keep = G[1];
      try { delete G[1]; assert.strictEqual(J(await R.verifyWorkbook(r.bytes)).state, 'changed', 'no grid builder → changed'); } finally { G[1] = keep; }
    },
  },
  {
    name: 'R51-2 job workbooks keep every section of the job model (pages + allPages-with-blocks template; Well Integrity Check)',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, X = W.WTS_xlsx;
      await W.WTS_store.init(); await settle(app, 6);
      show(app, 'oilgas', 'calcOilGas'); if (W.WTS_snapshotNow) W.WTS_snapshotNow();
      show(app, 'aga3', 'calcAGA3'); if (W.WTS_snapshotNow) W.WTS_snapshotNow();
      show(app, 'oilgas');
      const tpl = { id: 'urv2', name: 'Mixed', title: 'Mixed', v: 2, sections: [{ type: 'client' }, { type: 'pages', pages: ['oilgas'] }, { type: 'allPages', blocks: { include: ['Orifice Meter Results'] } }] };
      W.WTS_reportTemplates.save(app.toWin(tpl));
      const t = W.WTS_reportTpl.resolve('urv2');
      const jm = J(W.WTS_reportModel.job(app.toWin({ template: t })));
      const r = await X.exportJob(app.toWin({ template: t, save: false }));
      assert.ok(r && r.ok, 'exported');
      const rd = await X.read(r.bytes);
      const want = modelSecs(jm), got = sections(rd);
      assert.ok(want.some((x) => /Oil Rate|Gas Rate|Combined Results/.test(x)), 'oilgas sections in the job model: ' + JSON.stringify(want));
      assert.deepStrictEqual(got.slice().sort(), want.slice().sort(), 'workbook sections = job model sections');
      assert.strictEqual(J(await W.WTS_runSnap.verifyWorkbook(r.bytes)).state, 'unchanged');
      // Well Integrity Check with casing and pipe service life captured
      show(app, 'casing', 'calcCasing'); if (W.WTS_snapshotNow) W.WTS_snapshotNow();
      app.hook.nav('pipelife'); app.flush(500); if (W.WTS_snapshotNow) W.WTS_snapshotNow();
      const wi = W.WTS_reportTpl.resolve('wellintegrity');
      const jm2 = J(W.WTS_reportModel.job(app.toWin({ template: wi })));
      const r2 = await X.exportJob(app.toWin({ template: wi, save: false }));
      assert.ok(r2 && r2.ok, 'wellintegrity exported');
      assert.deepStrictEqual(sections(await X.read(r2.bytes)).sort(), modelSecs(jm2).sort(), 'wellintegrity: workbook sections = job model sections');
    },
  },
  {
    name: 'R51-3 job workbook: each captured page is read in its own number format (point capture, 1,5 export and the reverse)',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, X = W.WTS_xlsx;
      await W.WTS_store.init(); await settle(app, 6);
      for (const [capDc, expDc] of [[false, true], [true, false]]) {
        W.WTS_a11y.decimalComma(capDc); app.flush(100);
        show(app, 'oilgas', 'calcOilGas'); await settle(app, 4);
        if (W.WTS_snapshotNow) W.WTS_snapshotNow(); await settle(app, 2);
        app.hook.nav('home'); app.flush(300);
        W.WTS_a11y.decimalComma(expDc); app.flush(100); await settle(app, 4);
        const r = await X.exportJob(app.toWin({ template: 'all', save: false }));
        assert.ok(r && r.ok, 'exported');
        const rd = await X.read(r.bytes);
        const row = (rd.sheets.Results || []).find((x) => x && x[1] === 'GOR');
        assert.ok(row, 'GOR row');
        const shown = String(row[2]), num = /^[\d.,\s  ]+/.exec(shown)[0].trim();
        const want = capDc ? Number(num.replace(/[\s  ]/g, '').replace(',', '.')) : Number(num.replace(/,/g, ''));
        assert.ok(Math.abs(row[3] - want) <= 1e-9 * Math.max(1, Math.abs(want)), 'captured ' + (capDc ? '1,5' : 'point') + ', exported ' + (expDc ? '1,5' : 'point') + ': ' + shown + ' → ' + row[3]);
        assert.strictEqual(J(await W.WTS_runSnap.verifyWorkbook(r.bytes)).state, 'unchanged');
      }
      W.WTS_a11y.decimalComma(false); app.flush(100);
    },
  },
  {
    name: 'R51-4 surrogate pairs: JSON chunks never split a pair; a text cell cut at 32,767 inside a pair; fresh exports read "unchanged"',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, X = W.WTS_xlsx, R = W.WTS_runSnap;
      const mk = (note) => app.toWin({ title: 't', subtitle: '', client: [], inputs: [{ title: 'S', items: [{ type: 'kv', label: 'q', value: '12.5 psi' }] }], results: [{ title: 'R', items: [{ type: 'note', text: note }] }], ctx: { units: 'imperial', decimalComma: false } });
      const notes = [0, 1, 2, 3].map((p) => 'a'.repeat(p) + '\u{1F600}'.repeat(8000)).concat(['a'.repeat(32766) + '\u{1F600}' + 'a'.repeat(100), 'a'.repeat(40000)]);
      for (const note of notes) {
        const m = mk(note), s = R.build(m, app.toWin({ route: 'oilgas', at: '2026-12-05T10:00:00Z' }));
        const ch = R.jsonChunks(s);
        assert.ok(ch.every((c) => { const k = c.charCodeAt(c.length - 1); return !(k >= 0xd800 && k <= 0xdbff); }), 'no chunk ends on a high surrogate');
        assert.strictEqual(ch.join(''), JSON.stringify(s), 'chunks join to the JSON');
        const b = X.build(X.fromReportModel(m, app.toWin({})), app.toWin({ now: s.at, snapshot: s }));
        const v = J(await R.verifyWorkbook(b.bytes));
        assert.strictEqual(v.state, 'unchanged', 'note of ' + note.length + ' units: ' + v.text);
      }
    },
  },
  {
    name: 'R51-5 a value shown in exponent form keeps the General format',
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win, X = W.WTS_xlsx;
      ['1.000e-6', '2.5e-5 md', '1.234e-4', '1.25e+5 scf'].forEach((s) => assert.strictEqual(X._numStyle(s, false), null, s));
      assert.strictEqual(X._numStyle('12.5 psi', false), 'dp1u', 'plain decimals unchanged');
      const m = app.toWin({ title: 't', subtitle: '', client: [], inputs: [], results: [{ title: 'R', items: [{ type: 'kv', label: 'k', value: '3.000e-6 md' }, { type: 'table', head: ['Parameter', 'Value'], rows: [[{ t: 'λ' }, { t: '1.000e-6' }], [{ t: 'ω' }, { t: '2.000e-5' }]] }] }], ctx: { units: 'imperial', decimalComma: false } });
      const b = J(X.fromReportModel(m, app.toWin({})));
      const kv = b.sheets.find((s) => s.name === 'Results').rows[1];
      assert.strictEqual(kv[3], 3e-6, 'kv number stored General: ' + JSON.stringify(kv[3]));
      const t1 = b.sheets.find((s) => /^T1/.test(s.name));
      assert.strictEqual(t1.rows[1][1], 1e-6, 'table cell stored General: ' + JSON.stringify(t1.rows[1]));
    },
  },
  {
    name: 'R51-6 PRiSM report model: no Report date row; builds an hour apart give equal outputs / run hashes (transient demo, DFIT demo)',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      app.openPRiSM(); app.flush(100);
      W.PRiSM_loadDemoData(); app.flush(200);
      const check = async (label) => {
        const m1 = J(W.PRiSM_reportModel());
        assert.ok(!m1.sections.some((s) => (s.items || []).some((it) => it && it.label === 'Report date')), label + ': no Report date row');
        const m2 = J(await withOffset(W, 3600e3, () => W.PRiSM_reportModel()));
        assert.notStrictEqual(m1.date, m2.date, label + ': the clock moved');
        const a = R.build(app.toWin(m1), app.toWin({ route: 'prism' })), b = R.build(app.toWin(m2), app.toWin({ route: 'prism' }));
        assert.strictEqual(a.hashes.outputs, b.hashes.outputs, label + ': outputs');
        assert.strictEqual(a.hashes.run, b.hashes.run, label + ': run');
        assert.strictEqual(a.fingerprint, b.fingerprint, label + ': fingerprint');
      };
      await check('transient');
      W.PRiSM.setMode('dfit'); app.flush(50);
      W.PRiSM_dfit_ui.loadDemo('reference');
      let done = false; Promise.resolve(W.PRiSM_dfit_analyse()).then(() => { done = true; }, () => { done = true; });
      for (let i = 0; i < 4000 && !done; i++) await app.flushAsync(5);
      await check('dfit');
    },
  },
  {
    name: 'R51-7 PRiSM history plot: Rate series in the model and a Rate column on its workbook C sheet; a PRiSM block list still applies',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, X = W.WTS_xlsx;
      app.openPRiSM(); app.flush(100);
      W.PRiSM_loadDemoData(); app.flush(200);
      const m = W.PRiSM_reportModel();
      const p = J(m.plots).find((x) => x.key === 'cartesian');
      assert.ok(p, 'history plot listed');
      const labels = p.series.map((s) => s.label);
      assert.ok(labels.indexOf('Pressure') !== -1 && labels.indexOf('Rate') !== -1, 'Pressure and Rate: ' + JSON.stringify(labels));
      const book = J(X.fromReportModel(m, app.toWin({ charts: 'native' })));
      const c = book.sheets.find((s) => /^C\d+ /.test(s.name) && s.rows[0].some((h) => h && h.v === 'Pressure') && s.rows[0].some((h) => h && h.v === 'Rate'));
      assert.ok(c, 'a C sheet with Pressure and Rate columns: ' + book.sheets.map((s) => s.name).join(' | '));
      // a PRiSM page export (kind 'prism', which also has sections) still applies an explicit block list, and verifies
      const fit = J(m.sections).find((x) => x.title === 'Fit quality') || J(m.sections)[1];
      const r = await X.exportPage(app.toWin({ model: m, route: 'prism', blocks: { include: [], exclude: [String(fit.title).toLowerCase()] } }));
      assert.ok(r && r.ok, 'PRiSM export');
      const rd = await X.read(r.bytes);
      assert.ok(sections(rd).indexOf(fit.title) === -1, 'excluded section dropped: ' + fit.title);
      assert.strictEqual(J(await W.WTS_runSnap.verifyWorkbook(r.bytes)).state, 'unchanged');
    },
  },
  {
    name: 'R51-8 the run snapshot records the release version (WTS_appVersion), not the version label text',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win;
      await W.WTS_store.init(); await settle(app, 6);
      show(app, 'oilgas', 'calcOilGas');
      const r = await W.WTS_xlsx.exportPage(app.toWin({ route: 'oilgas' }));
      assert.strictEqual(r.snapshot.app.ver, W.WTS_appVersion(), 'app.ver = ' + r.snapshot.app.ver);
      assert.ok(/^v?\d+(\.\d+)+$/.test(r.snapshot.app.ver), 'a version number');
      const rd = await W.WTS_xlsx.read(r.bytes);
      const row = rd.sheets['Run snapshot'].find((x) => x && x[0] === 'app');
      assert.strictEqual(row[1], W.WTS_appVersion(), 'Run snapshot sheet app row');
    },
  },
  {
    name: "R51-9 'name<br>unit' table headers are collected as 'name (unit)'",
    wp: WP, opts: OPTS,
    run(app, assert) {
      const W = app.win, d = W.document;
      const root = d.createElement('div');
      root.innerHTML = '<div class="card"><div class="card-title">T</div><table class="dtable"><thead><tr><th>Black-oil family</th><th>pb<br>psia</th><th>Oil<br><span>STB/d</span></th></tr></thead>' +
        '<tbody><tr><td>Standing</td><td>2,100</td><td>1,000</td></tr></tbody></table></div>';
      d.body.appendChild(root);
      const rep = J(W.collectPageReport(root));
      const heads = [];
      const walk = (v) => { if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') { if (v.type === 'table' && Array.isArray(v.head)) heads.push(v.head.map((h) => (h && typeof h === 'object' ? h.t : h))); Object.keys(v).forEach((k) => { if (v[k] && typeof v[k] === 'object') walk(v[k]); }); } };
      walk(rep);
      assert.ok(heads.length, 'a table head collected: ' + JSON.stringify(rep).slice(0, 300));
      assert.deepStrictEqual(heads[0], ['Black-oil family', 'pb (psia)', 'Oil (STB/d)']);
      root.remove();
    },
  },
];
