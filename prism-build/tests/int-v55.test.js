// Release 5.5 integration — the seams between lanes 5.5/L1 (time & cost), 5.5/L2 (hierarchy + per-event audit) and 5.5/L3 (calculation API,
// Batch run card, Explain), which each lane tested against the Wave-0 stub of the others (docs/V5X-PLAN.md §5.5-7, record §5.5-12 "Integration").
//   I55-1 testcost through WTS_calcApi (L3 over L1): the FIX-TC-A programme as a case file runs (no MISSING_ENGINE), ml cost 175,587.5 / 93 h,
//         an expect on ml.cost passes, and the result equals WTS_testcost_compute on the same input
//   I55-2 Batch run (L3) journals through L2's kinds: one {kind:'batch'} entry per finished run, "Recorded in the project journal", the
//         journal chain verifies
//   I55-3 Record estimate (L1) journals through L2's kinds: one {kind:'estimate', route:'testlog'} entry, no "card only" message
//   I55-4 a Fields and pads action (L2) re-renders the wells page: the Batch card (L3) is mounted once again, its last results are still shown,
//         and the tree action itself is one {kind:'well'} entry next to the batch entry (one job-level journal, W0-C3)
//   I55-5 Why? (L3 patch E1 / E2) on the built page: hidden on home, shown on Well Kill (results on render); the Explain dialog of the
//         Test Data Sheet with an estimate opens and closes without writing storage
//   I55-6 gui-sweep findings F001 / F002 fixed: Cancel is not displayed while idle (.btn sets display, so [hidden] alone did not hide it) and
//         Example case file downloads before any run (it needed results)
//   I55-7 review fix: the Batch table shows each case's own key results ("name = value unit", field units) — every example case has outputs
'use strict';

const F = require('./_v5x-55-shapes.js');
const WP = 'V55INT';
const J = (o) => JSON.parse(JSON.stringify(o));
const near = (assert, got, want, m, tol) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want);
const file = (cases) => JSON.stringify({ format: 'wts-cases', v: 1, units: 'field', cases });
const TC_CASE = { id: 'tc1', engine: 'testcost', input: { prog: J(F.FIX_TC_A), opts: { keepSamples: false } }, expect: { 'ml.cost': F.TC_ML_A.cost }, tol: 1e-6 };
const G_CASE = { id: 'g1', engine: 'gradient', input: F.API_GRAD_1.input, expect: { pBot: 4472 } };

function openWells(app) { app.hook.nav('home'); app.flush(10); app.hook.nav('wells'); app.flush(100); }
function openTestlog(app) { app.hook.nav('home'); app.flush(10); app.hook.nav('testlog'); app.flush(50); }
async function runCard(app, text) {
  app.el('bt_text').value = text;
  app.click('bt_run');
  for (let i = 0; i < 400 && app.win.WTS_batchUi.state().running; i++) await app.flushAsync(1);
  await app.flushAsync(1);
}
const kinds = (app) => app.win.WTS_audit.list().map((e) => e.kind);
const shown = (app) => { const b = app.el('pgExplainBtn'); return !!(b && !b.hidden); };

module.exports = [
  {
    name: 'I55-1 testcost through WTS_calcApi: FIX-TC-A runs, ml 93 h / 175,587.5, expect passes, = WTS_testcost_compute',
    wp: WP,
    run(app, assert) {
      const W = app.win, A = W.WTS_calcApi;
      assert.ok(A && !A.NOT_BUILT && W.WTS_testcost && !W.WTS_testcost.NOT_BUILT, 'both lanes built');
      const p = A.parse(file([TC_CASE]));
      assert.ok(p.ok, 'parse ' + JSON.stringify(p.errors || []));
      const r = A.runCase(TC_CASE);
      assert.ok(r.ok, 'runs: ' + JSON.stringify(r.errors));
      assert.ok(!r.errors.some((e) => e.code === 'MISSING_ENGINE'), 'no MISSING_ENGINE');
      near(assert, r.output.ml.cost, F.TC_ML_A.cost, 'ml cost', 1e-6);
      near(assert, r.output.ml.time_h, F.TC_ML_A.time_h, 'ml time', 1e-12);
      assert.ok(r.expect && r.expect.pass, 'expect ml.cost passes ' + JSON.stringify(r.expect));
      const direct = W.WTS_units.runCanonical(() => W.WTS_testcost_compute({ prog: J(F.FIX_TC_A), opts: { keepSamples: false } }));
      near(assert, direct.ml.cost, r.output.ml.cost, 'API = direct', 0);
      if (direct.pct && r.output.pct) assert.strictEqual(JSON.stringify(r.output.pct), JSON.stringify(direct.pct), 'percentiles identical');
    },
  },
  {
    name: 'I55-2 Batch run journals one batch entry through the L2 kinds; "Recorded in the project journal"; chain verifies',
    wp: WP,
    async run(app, assert) {
      const W = app.win;
      openWells(app);
      const n0 = W.WTS_audit.list().length;
      await runCard(app, file([G_CASE, TC_CASE]));
      const st = W.WTS_state.batch;
      assert.ok(st && st.n === 2 && st.ok === 2 && st.failed === 0, 'both cases ok ' + JSON.stringify(st));
      assert.strictEqual(W.WTS_audit.list().length, n0 + 1, 'one journal entry');
      assert.strictEqual(W.WTS_audit.list({ kind: 'batch' }).length, 1, 'kind batch');
      assert.ok(/Recorded in the project journal/.test(app.el('bt_sum').textContent), 'journal note');
      assert.ok(!/card only/.test(app.el('bt_sum').textContent), 'no "card only"');
      const v = W.WTS_audit.verify();
      assert.ok(v && v.ok, 'chain verifies ' + JSON.stringify(v));
    },
  },
  {
    name: 'I55-3 Record estimate journals one estimate entry (route testlog) through the L2 kinds; no "card only"',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      W.localStorage.setItem('wts_testcost', JSON.stringify({ v: 1, concepts: [J(F.FIX_TC_A)], active: 0, ruleSet: null, recorded: [] }));
      openTestlog(app);
      assert.ok(app.el('tc_rec'), 'the cost card is open (a wts_testcost key exists)');
      const n0 = W.WTS_audit.list().length;
      app.click('tc_rec'); app.flush(10);
      const e = W.WTS_audit.list({ kind: 'estimate' });
      assert.strictEqual(W.WTS_audit.list().length, n0 + 1, 'one journal entry');
      assert.strictEqual(e.length, 1, 'kind estimate');
      assert.strictEqual(e[0].route, 'testlog', 'route testlog');
      assert.ok(/project journal/.test(app.el('tc_msg').textContent) && !/card only/.test(app.el('tc_msg').textContent), 'message: ' + app.el('tc_msg').textContent);
    },
  },
  {
    name: 'I55-4 a Fields and pads action re-renders wells: one Batch card, last results kept; well + batch entries in the one journal',
    wp: WP,
    async run(app, assert) {
      const W = app.win;
      openWells(app);
      await runCard(app, file([G_CASE]));
      assert.ok(/Batch run results/.test(app.el('pgBody').textContent), 'results shown');
      const keepPrompt = W.prompt;
      W.prompt = () => 'Alpha';
      try { app.click(app.find('[data-mw-tree="addf"]')); app.flush(50); } finally { W.prompt = keepPrompt; }
      assert.strictEqual(W.WTS_wells.tree().fields.length, 1, 'field added');
      assert.strictEqual(app.findAll('[data-mw-ext="batch"]').length, 1, 'one batch container after the re-render');
      assert.ok(app.el('bt_run') && app.el('bt_text'), 'card controls back');
      assert.ok(/Batch run results/.test(app.el('pgBody').textContent), 'the last results survive the re-render');
      const k = kinds(app);
      assert.ok(k.indexOf('batch') !== -1 && k.indexOf('well') !== -1, 'batch and well entries in one journal: ' + k.join(','));
      assert.ok(W.WTS_audit.verify().ok, 'chain verifies');
    },
  },
  {
    name: 'I55-5 Why? hidden on home, shown on wellkill; the Test Data Sheet Explain dialog opens and closes without writing storage',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      app.hook.nav('home'); app.flush(50);
      assert.ok(app.el('pgExplainBtn'), 'button present (patch E1)');
      assert.strictEqual(shown(app), false, 'hidden on home');
      app.hook.nav('wellkill'); app.flush(100);
      assert.strictEqual(shown(app), true, 'shown on Well Kill');
      const snap = () => { const o = {}; for (let i = 0; i < app.storage.length; i++) { const k = app.storage.key(i); if (k !== 'wts_report_snapshots') o[k] = app.storage.getItem(k); } return JSON.stringify(o); };
      const s0 = snap();
      const b = W.WTS_explain.build('wellkill');
      assert.ok(b && b.ok !== false, 'build ok');
      W.WTS_explain.open('wellkill'); app.flush(10);
      const d = app.el('wts_explain_dlg');
      assert.ok(d && d.open !== false, 'dialog open');
      W.WTS_explain.close && W.WTS_explain.close(); app.flush(10);
      assert.strictEqual(snap(), s0, 'nothing stored by Explain');
    },
  },
  {
    name: 'I55-6 Batch card: Cancel not displayed while idle; Example case file downloads before any run',
    wp: WP,
    run(app, assert) {
      openWells(app);
      const c = app.el('bt_cancel');
      assert.ok(c.hidden && c.style.display === 'none', 'Cancel hidden and display none while idle');
      const n0 = app.downloads.length;
      app.click('bt_example'); app.flush(10);
      const ex = app.downloads.slice(n0).find((d) => d.filename === 'example-cases.json');
      assert.ok(ex && app.win.WTS_calcApi.parse(ex.content).ok, 'example downloaded and parses');
    },
  },
  {
    name: 'I55-7 Batch table (review fix): every case of the example file shows its own key results with field units, the head says field units',
    wp: WP,
    async run(app, assert) {
      openWells(app);
      const A = app.win.WTS_calcApi;
      await runCard(app, JSON.stringify(A.example()));
      const head = app.find('#bt_table thead').textContent;
      assert.ok(/Key results \(field units\)/.test(head), 'head: ' + head);
      const rows = app.findAll('#bt_table tbody tr').map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => td.textContent.trim()));
      assert.ok(rows.length >= 4, 'example cases ran: ' + rows.length);
      rows.forEach((r) => {
        assert.strictEqual(r[2], '✓', r[0] + ' ran');
        assert.ok(/ = /.test(r[4]), r[0] + ' has key results: ' + r[4]);
        const E = A.ENGINES[r[1]];
        assert.ok(E && Array.isArray(E.outUnits) && E.outUnits.length === E.outputs.length, r[1] + ': one field unit per output');
        if (E.outUnits[0]) assert.ok(r[4].indexOf(E.outputs[0] + ' = ') === 0 && r[4].split(';')[0].trim().endsWith(' ' + E.outUnits[0]), r[1] + ' first output carries its unit: ' + r[4]);
      });
    },
  },
];
