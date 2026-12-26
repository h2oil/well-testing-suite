// Release 5.5 lane 5.5/L3 — the "Batch run from a case file" card on the Wells page (docs/V5X-PLAN.md §5.5-6; 49-calc-batch-ui.js over WTS_calcApi;
// mounted through the 5.5 Wave-0 hook WTS_wellsPageExt).
//
//   CB1 the card renders on wells (one data-mw-ext="batch" container after the built-in cards, the Format view = WTS_calcApi.formatDoc()), and
//       the wells page report model is the same with the idle card as without it (its controls are .rp-skip); nothing of it is autosaved.
//   CB2 Validate lists parse errors with the frozen codes by case id; Run (a Job through PRiSM_autoInterp.drive) fills the summary, the table
//       (API-GRAD-1 4,472 / API-UNIT-1 4,617.04 psig, an engine refusal ✗, an expect miss ✗) and WTS_state.batch {n, ok, failed, hash16, ts};
//       the results enter the page report; a run stores nothing in localStorage.
//   CB3 Job slicing: one case per step, every step ≤ 50 ms (60 gradient cases); Cancel after the first slice stops the run with fewer cases.
//   CB4 downloads: .json (RESULTS file) and .csv; the .xlsx button only with the 5.1 writer (PK bytes), hidden without it; the example file.
//   CB5 journal: on this branch the 5.0 journal refuses kind 'batch' → "Recorded in the card only"; with a journal that takes it, exactly one
//       entry {kind:'batch', route:'wells'} with {journal:'project'} and "Recorded in the project journal".
'use strict';

const crypto = require('crypto');

const WP = 'V55L3';
const F = require('./_v5x-55-shapes.js');
const h16 = (s) => crypto.createHash('sha256').update(s).digest('hex').slice(0, 16);
const file = (cases) => JSON.stringify({ format: 'wts-cases', v: 1, units: 'field', cases });
const G1 = F.API_GRAD_1.input;
const CASES = [
  { id: 'g1', engine: 'gradient', input: G1, expect: { pBot: 4472 } },
  { id: 'g2', engine: 'gradient', input: Object.assign({}, G1, { p: { value: 1000, unit: 'kPa' } }), expect: { pBot: F.API_UNIT_1.pBot }, tol: 1e-6 },
  { id: 'g3', engine: 'gradient', input: Object.assign({}, G1, { tvd: -1 }) },
  { id: 'g4', engine: 'gradient', input: G1, expect: { pBot: 4472.5 }, tol: 0.1 },
];

function openWells(app) { app.hook.nav('home'); app.flush(10); app.hook.nav('wells'); app.flush(100); }
function model(app) { const m = app.win.collectPageReport(app.el('pgBody'), { charts: false }); return JSON.stringify({ t: m.title, i: m.inputs, r: m.results, n: m.notes }); }
// 5.5 integration: the run's one journal entry (kind 'batch', 5.5/L2 merged) is the only planned write, so the journal key is left out of the
// 'stores nothing' snapshots and checked on its own (one batch entry per run).
function snap(app) { const o = {}; for (let i = 0; i < app.storage.length; i++) { const k = app.storage.key(i); if (k !== 'wts_audit_journal') o[k] = app.storage.getItem(k); } return o; }
async function runCard(app, text) {
  app.el('bt_text').value = text;
  app.click('bt_run');
  for (let i = 0; i < 400 && app.win.WTS_batchUi.state().running; i++) await app.flushAsync(1);
  await app.flushAsync(1);
}
function built(app, assert) {
  const B = app.win.WTS_batchUi;
  assert.ok(B && !B.NOT_BUILT && typeof B.run === 'function', 'WTS_batchUi built (not the Wave-0 stub)');
  return B;
}

module.exports = [
  {
    name: 'CB1 the card renders on wells after the built-in cards with the Format view; the wells report model is unchanged with the idle card; nothing autosaved',
    wp: WP,
    run(app, assert, ctx) {
      built(app, assert);
      const W = app.win;
      assert.strictEqual(W.WTS_wellsPageExt.filter((x) => x && x.id === 'batch').length, 1, 'one batch entry in WTS_wellsPageExt');
      assert.strictEqual(W.WTS_wellsPageExt.find((x) => x.id === 'batch').order, 20, 'order 20');
      openWells(app);
      const body = app.el('pgBody');
      assert.strictEqual(app.findAll('[data-mw-ext="batch"]').length, 1, 'one container');
      assert.ok(app.el('bt_card') && app.el('bt_text') && app.el('bt_run') && app.el('bt_validate') && app.el('bt_file'), 'controls');
      assert.ok(body.innerHTML.indexOf('data-mw-ext="batch"') > body.innerHTML.lastIndexOf('<b>Notes</b>'), 'after the built-in cards');
      assert.strictEqual(app.el('bt_fmt_txt').textContent, W.WTS_calcApi.formatDoc(), 'Format view = formatDoc()');
      assert.ok(app.el('bt_in').classList.contains('rp-skip'), 'the idle controls are .rp-skip');
      assert.ok(app.el('bt_card').closest('[data-no-persist]'), 'inside #mw_root (data-no-persist)');
      const withCard = model(app);
      const a = ctx.loadApp({ fromSources: ctx.mode !== 'html' });
      try {
        const i = a.win.WTS_wellsPageExt.findIndex((x) => x.id === 'batch'); if (i !== -1) a.win.WTS_wellsPageExt.splice(i, 1);
        openWells(a);
        assert.ok(!a.el('bt_card'), 'card removed in the comparison app');
        assert.strictEqual(h16(withCard), h16(model(a)), 'the wells report model with the idle card = without it');
      } finally { a.dispose(); }
      const s0 = JSON.stringify(snap(app));
      app.el('bt_text').value = file(CASES); app.fire && app.fire('bt_text', 'input'); app.flush(1000);
      assert.strictEqual(JSON.stringify(snap(app)), s0, 'typing in the card stores nothing');
    },
  },
  {
    name: 'CB2 Validate lists frozen codes by case; Run fills summary, table, WTS_state.batch; results enter the report; nothing stored',
    wp: WP,
    async run(app, assert) {
      const B = built(app, assert), W = app.win;
      openWells(app);
      const m0 = model(app);
      app.el('bt_text').value = file([{ id: 'ok', engine: 'gradient', input: G1 }, { id: 'ok', engine: 'gradient', input: G1 }, { id: 'bad id', engine: 'gradient', input: G1 }]);
      app.click('bt_validate'); app.flush(10);
      const msg = app.el('bt_msg').textContent;
      assert.ok(/Case ok: [^(]*\(DUP_ID\)/.test(msg) && /Case bad id: .*?\(BAD_ID\)/.test(msg), 'codes by case id: ' + msg);
      app.el('bt_text').value = '{oops'; app.click('bt_validate'); app.flush(10);
      assert.ok(/BAD_JSON/.test(app.el('bt_msg').textContent), 'BAD_JSON listed');
      const s0 = JSON.stringify(snap(app));
      await runCard(app, file(CASES));
      const r = B.state().results;
      assert.ok(r && r.summary.n === 4, 'four cases ran');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(r.summary)), { n: 4, ok: 3, failed: 1, expectPass: 2, expectFail: 1 }, 'summary');
      const rows = app.findAll('#bt_table tbody tr').map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => td.textContent.trim()));
      assert.strictEqual(rows.length, 4, 'four rows');
      assert.deepStrictEqual(rows[0].slice(0, 4), ['g1', 'gradient', '✓', '✓ met'], 'g1 row');
      assert.ok(/(^|; )pBot = 4472 psig(;|$)/.test(rows[0][4]), 'pBot 4472 shown with its field unit: ' + rows[0].join(' | '));
      assert.ok(/(^|; )pBot = 4617\.038 psig(;|$)/.test(rows[1][4]), 'API-UNIT-1 4,617.04 shown (7 significant figures): ' + rows[1].join(' | '));
      assert.strictEqual(rows[2][4], '', 'no results for a refused case');
      assert.ok(/Key results \(field units\)/.test(app.find('#bt_table thead').textContent), 'column head names the field units');
      assert.ok(/^✗ ENGINE/.test(rows[2][2]), 'engine refusal ✗: ' + rows[2][2]);
      assert.strictEqual(rows[3][3], '✗ pBot', 'expect miss');
      const st = W.WTS_state.batch;
      assert.ok(st && st.n === 4 && st.ok === 3 && st.failed === 1 && /^[0-9a-f]{16}$/.test(st.hash16) && st.ts > 0, 'WTS_state.batch');
      assert.strictEqual(st.hash16, r.hashes.outputs.slice(0, 16), 'hash16 = the outputs hash');
      const m1 = model(app);
      assert.notStrictEqual(m1, m0, 'results enter the wells report');
      assert.ok(/Batch run results/.test(m1) && /Expected values met \/ missed/.test(m1), 'summary rbox in the report');
      assert.strictEqual(JSON.stringify(snap(app)), s0, 'a run stores nothing but its journal entry');
      if (W.WTS_audit && W.WTS_audit.KINDS && W.WTS_audit.KINDS.indexOf('batch') !== -1) assert.strictEqual(W.WTS_audit.list({ kind: 'batch' }).length, 1, 'one batch journal entry');
      app.flush(1000);   // the host's own report-snapshot debounce: the Wells Quick Report snapshot then carries the results (as any page's results)
      const s1 = snap(app), s0o = JSON.parse(s0), changed = Object.keys(Object.assign({}, s0o, s1)).filter((k) => s0o[k] !== s1[k]);
      assert.ok(changed.every((k) => k === 'wts_report_snapshots'), 'only the host report snapshot changes: ' + changed.join(', '));
      if (changed.length) assert.ok(/Batch run results/.test(s1.wts_report_snapshots), 'the Wells snapshot carries the batch results');
      assert.strictEqual(app.el('bt_cancel').hidden, true, 'Cancel hidden after the run');
      app.flush(1000);   // the host's 900 ms report-snapshot debounce after a click in #pgBody (not the card)
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left (the card starts none of its own)');
    },
  },
  {
    name: 'CB3 Job slicing: one case per step, each ≤ 50 ms; Cancel after the first slice stops the run',
    wp: WP,
    async run(app, assert) {
      const B = built(app, assert), A = app.win.WTS_calcApi;
      const many = []; for (let i = 0; i < 60; i++) many.push({ id: 'c' + i, engine: 'gradient', input: Object.assign({}, G1, { tvd: 1000 + i * 100 }) });
      const job = A.job(A.parse(file(many)).cases);
      // best of 5 per step: a fresh job each time, the minimum per step index, worst = the max of those minima (noise only adds time, budgets unchanged)
      let steps = 0;
      const best = [];
      while (!job.done) { const t0 = process.hrtime.bigint(); const s = job.step(); best[steps] = Number(process.hrtime.bigint() - t0) / 1e6; steps++; assert.ok(s && typeof s.progress === 'number', 'step shape'); }
      for (let k = 1; k < 5; k++) {
        const jk = A.job(A.parse(file(many)).cases);
        for (let n = 0; !jk.done; n++) { const t0 = process.hrtime.bigint(); jk.step(); best[n] = Math.min(best[n], Number(process.hrtime.bigint() - t0) / 1e6); }
      }
      const worst = Math.max(0, ...best);
      assert.strictEqual(steps, 60, 'one case per step');
      assert.ok(worst <= 50, 'every slice ≤ 50 ms (worst ' + worst.toFixed(2) + ' ms)');
      assert.strictEqual(job.result().summary.n, 60, 'all ran');
      openWells(app);
      app.el('bt_text').value = file(many);
      app.click('bt_run');
      assert.strictEqual(app.el('bt_cancel').hidden, false, 'Cancel shown while running');
      app.click('bt_cancel');   // the first slice ran synchronously; the next tick sees the request
      for (let i = 0; i < 200 && B.state().running; i++) await app.flushAsync(1);
      const r = B.state().results;
      assert.ok(r && r.cancelled === true && r.summary.n < 60 && r.planned === 60, 'cancelled with fewer cases: ' + (r && r.summary.n));
      assert.ok(/Cancelled after/.test(app.el('bt_prog').textContent), 'progress line says cancelled');
      assert.ok(/of 60 \(cancelled\)/.test(app.el('bt_sum').textContent), 'summary says cancelled');
    },
  },
  {
    name: 'CB4 downloads: .json RESULTS and .csv; .xlsx only with the 5.1 writer; the example case file',
    wp: WP,
    opts: { blob: 'binary' },
    async run(app, assert, ctx) {
      built(app, assert);
      openWells(app);
      await runCard(app, file(CASES.slice(0, 2)));
      app.click('bt_dl_json'); app.click('bt_dl_csv'); app.click('bt_dl_xlsx'); app.click('bt_example');
      for (let i = 0; i < 10; i++) await app.flushAsync(1);
      const dl = app.downloads.map((d) => d.filename);
      assert.ok(dl.some((n) => /^batch-results-\d{4}-\d{2}-\d{2}\.json$/.test(n)), 'json: ' + dl.join(', '));
      const js = app.downloads.find((d) => /\.json$/.test(d.filename) && /batch-results/.test(d.filename));
      const R = JSON.parse(js.content);
      assert.strictEqual(R.format, 'wts-results'); assert.strictEqual(R.summary.n, 2); assert.strictEqual(R.cases[0].output.pBot, 4472);
      const csv = app.downloads.find((d) => /\.csv$/.test(d.filename));
      assert.ok(csv && /^id,engine,ok,expect,errors,ms,gradient:pSurf,gradient:pBot/.test(csv.content), 'csv');
      const x = app.downloads.find((d) => /\.xlsx$/.test(d.filename));
      assert.ok(x && x.bytes && x.bytes[0] === 0x50 && x.bytes[1] === 0x4b, '.xlsx workbook bytes (PK)');
      const ex = app.downloads.find((d) => d.filename === 'example-cases.json');
      assert.ok(ex && JSON.parse(ex.content).format === 'wts-cases' && app.win.WTS_calcApi.parse(ex.content).ok, 'example case file parses');
      const b = ctx.loadApp({ fromSources: ctx.mode !== 'html' });
      try {
        b.win.WTS_xlsx = undefined;
        openWells(b);
        await runCard(b, file(CASES.slice(0, 1)));
        assert.ok(b.el('bt_dl_json') && !b.el('bt_dl_xlsx'), 'no workbook writer → no .xlsx button');
      } finally { b.dispose(); }
    },
  },
  {
    name: 'CB5 journal: kind batch refused by the 5.0 journal → "card only"; a journal that takes it gets one {kind:batch, route:wells} entry with {journal:project}',
    wp: WP,
    async run(app, assert) {
      built(app, assert);
      const W = app.win, AU = W.WTS_audit;
      openWells(app);
      const n0 = AU.list ? AU.list().length : 0;
      await runCard(app, file(CASES.slice(0, 1)));
      if (AU.KINDS.indexOf('batch') === -1) {
        assert.ok(/Recorded in the card only/.test(app.el('bt_sum').textContent), 'card-only note while the kind is unknown');
        assert.strictEqual(AU.list().length, n0, 'no journal entry');
      } else {
        assert.ok(/Recorded in the project journal/.test(app.el('bt_sum').textContent), 'journal note (5.5/L2 merged)');
        assert.strictEqual(AU.list().length, n0 + 1, 'one entry');
      }
      const calls = [], keep = AU.append;
      AU.append = function (e, o) { calls.push([JSON.parse(JSON.stringify(e)), o ? JSON.parse(JSON.stringify(o)) : null]); return { ok: true, entry: { seq: 1 } }; };
      try {
        await runCard(app, file(CASES));
        assert.strictEqual(calls.length, 1, 'one append per run');
        assert.strictEqual(calls[0][0].kind, 'batch'); assert.strictEqual(calls[0][0].route, 'wells');
        assert.deepStrictEqual(calls[0][1], { journal: 'project' }, '{journal:project}');
        assert.ok(/^Batch run "pasted case file": 4 case\(s\), 3 ran, 1 failed, expected values 2 met \/ 1 missed; outputs [0-9a-f]{8}$/.test(calls[0][0].text) && calls[0][0].text.length <= 200, 'entry text: ' + calls[0][0].text);
        assert.ok(/Recorded in the project journal/.test(app.el('bt_sum').textContent), 'journal note');
      } finally { AU.append = keep; }
    },
  },
];
