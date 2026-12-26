// Release 5.1 lane 5.1/L2 — auto-report on job completion (docs/V5X-PLAN.md §5.1-3 C51-6, §5.1-4 Auto-report; fixture _v5x-51-shapes.js EVENT /
// PREFS / AUTOREPORT_DEFAULT). One 'wts:job-done' per completed job from wellperf _drive (5th argument kind), buildup .then, DFIT done and
// welldyn _pause('end'); one listener in 49-calc-runsnap.js (pref wtspref_autoreport, off by default; mode "keep" → banner). On the Wave-0
// base nothing emits and WTS_runSnap is a stub, so every test fails there.
//
//   AR1  each emitter fires once with the C51-6 detail (wellperf study / screen / wells / job, buildup analyse + refs, DFIT, welldyn wdRun)
//   AR2  never on cancel (async and the synchronous fallback) or on a failed job
//   AR3  the envelope "Bean for …" job (kind null) does not emit; the table export does not emit
//   AR4  pref off (the default) → nothing (no snapshot, no banner); wellperf kind 'job' not in the default kinds
//   AR5  keep mode → the rp-skip banner at the top of the page root (not in the report), the snapshot kept; a new event replaces it
//   AR6  DFIT fixture → a non-empty PRiSM model (PRiSM_reportModel, or the 36 data + the DFIT report blocks until lane 5.1/L1 lands)
//   AR7  off the page after the L6 migrate() → the stored model (WTS_reportModel.stored / WTS_store snap/<route>)
//   AR8  no timer is created by the listener (pending timers unchanged)
'use strict';

const fs = require('fs');
const path = require('path');
const F = require('./_v5x-51-shapes.js');
const { installWellDynMock } = require('./_wd3-mock');
const { settle } = require('./_store-helpers.js');

const WP = 'V51L2';
const OPTS = { hostPatches: ['v51-tpl'] };
const J = (x) => JSON.parse(JSON.stringify(x));
const SRC = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');

function listen(app) { const ev = []; app.win.document.addEventListener('wts:job-done', (e) => ev.push(J(e.detail))); return ev; }
async function flushN(app, n) { for (let i = 0; i < (n || 20); i++) await app.flushAsync(1); }
function okJob(app, res) { return { step: () => app.toWin({ done: true, progress: 1 }), result: () => app.toWin(res || { ok: true, rows: [1] }) }; }   // functions stay (toWin copies data only)
function onAuto(app, p) { app.storage.setItem('wtspref_autoreport', JSON.stringify(Object.assign({ v: 1, on: {}, kinds: { wellperf: ['study', 'screen', 'wells'] }, mode: 'keep', format: 'xlsx', template: null }, p))); }
async function buildupDemo(app) {
  app.hook.nav('buildup'); app.flush(20);
  app.select('bu_src', 'demo'); app.click('bu_demo_load'); app.click('bu_run');
  for (let i = 0; i < 20000; i++) { await app.flushAsync(1); if (!app.win.WTS_buildup.page.isRunning()) break; }
  await flushN(app, 6);
}
async function dfitDemo(app) {
  app.win.PRiSM_dfit_ui.loadDemo('reference');
  let done = false, val;
  Promise.resolve(app.win.PRiSM_dfit_analyse(app.toWin({}))).then((v) => { done = true; val = v; });
  for (let i = 0; i < 2000 && !done; i++) await app.flushAsync(5);
  return val;
}
function welldynEnd(app) {
  const W = app.win;
  installWellDynMock(W);
  const ex = W.WTS_wellperf_page.examples().oil, tb = JSON.parse(JSON.stringify(ex.tables));
  W.WTS_wp_model.write(app.toWin(tb));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: ex.scalars }));
  app.hook.nav('welldyn'); app.flush(30);
  const P = W.WTS_welldyn_page; P.build();
  P.play(); P.frame(1000); P.frame(1050);
  const ST = P.state(); ST.endT = ST.sim.state.t;       // the run reaches its end on the next frame
  P.frame(1100);
  return ST;
}

module.exports = [
  {
    name: 'AR1 each emitter fires once with the C51-6 detail (wellperf kinds, buildup refs, DFIT, welldyn)',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, ev = listen(app), keys = F.EVENT.detail.map((k) => k.replace('?', ''));
      app.hook.nav('wellperf'); app.flush(50);
      const ui = W.WTS_wellperf_page.ui;
      ui.drive(okJob(app), () => {}, 'Studies', 'wpb_msg', 'study'); await flushN(app);
      ui().drive(okJob(app), () => {}, 'Lift screening', 'wpb_scmsg', 'screen'); await flushN(app);
      ui.drive(okJob(app), () => {}, 'All wells', 'wp_wellsjob', 'wells'); await flushN(app);
      ui.drive(okJob(app), () => {}, 'Design'); await flushN(app);
      assert.deepStrictEqual(ev.map((e) => e.kind), ['study', 'screen', 'wells', 'job'], 'one event per job; kind undefined → job');
      ev.forEach((e) => { assert.strictEqual(e.route, 'wellperf'); assert.strictEqual(e.ok, true); keys.filter((k) => k !== 'refs').forEach((k) => assert.ok(k in e, 'detail.' + k)); assert.ok(!isNaN(Date.parse(e.at)), 'at ISO'); });
      assert.strictEqual(ev[0].label, 'Studies'); assert.strictEqual(ev[0].wellId, W.WTS_wells.active());
      // the call sites pass the plan's kinds (fixture EVENT.wellperf.callSites)
      const st = SRC('49-calc-wp-studies.js'), wl = SRC('49-calc-wp-wells.js');
      assert.ok(/p\.drive\(p\.jobOf\(job\), (done|function \(r\) \{ done\(r\);[^}]*\}), label, 'wpb_msg', 'study'\)/.test(st), 'wp-studies _run → study');
      assert.ok(/'Lift screening', 'wpb_scmsg', 'screen'\)/.test(st), 'screening → screen');
      assert.ok(/'wpb_msg', null\);/.test(st), 'envelope bean → null');
      assert.ok(/u\.drive\(job, done, 'All wells', 'wp_wellsjob', 'wells'\)/.test(wl), 'wp-wells → wells');
      ev.length = 0;
      await buildupDemo(app);
      assert.strictEqual(ev.length, 1, 'buildup: once'); const b = ev[0];
      assert.strictEqual(b.route, 'buildup'); assert.strictEqual(b.kind, F.EVENT.buildup);
      const bst = JSON.parse(app.storage.getItem('wts_buildup_state') || '{}'), tests = (bst.analysis && bst.analysis.tests) || [];
      assert.ok(Array.isArray(b.refs) && b.refs.length >= 1 && b.refs.every((r) => r.id && /^[0-9a-f]{16}$/.test(r.inputHash)), 'refs {id, inputHash}: ' + JSON.stringify(b.refs).slice(0, 120));
      assert.ok(tests.length >= 1, 'the stored analysis has tests');
      assert.deepStrictEqual(b.refs.map((r) => r.inputHash), tests.filter((t) => t.inputHash || (t.result && t.result.inputHash)).map((t) => t.inputHash || t.result.inputHash), 'refs = the analysed tests');
      ev.length = 0;
      const run = await dfitDemo(app);
      assert.ok(run && run.ok, 'DFIT ran');
      assert.deepStrictEqual(ev.map((e) => [e.route, e.kind]), [['prism', F.EVENT.prism]], 'DFIT: once, route prism, kind dfit');
      ev.length = 0;
      const ST = welldynEnd(app);
      assert.ok(ST.ended, 'welldyn ended');
      assert.deepStrictEqual(ev.map((e) => [e.route, e.kind]), [['welldyn', F.EVENT.welldyn]], 'welldyn: once at the end');
      W.WTS_welldyn_page.pause();
      assert.strictEqual(ev.length, 1, 'a user pause does not emit');
    },
  },
  {
    name: 'AR2 never on cancel (async drive and the synchronous fallback) or on a failed job',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, ev = listen(app);
      app.hook.nav('wellperf'); app.flush(50);
      const ui = W.WTS_wellperf_page.ui, P = W.WTS_wellperf_page;
      let n = 0;
      const slow = { step: () => { n++; return app.toWin({ done: n > 50, progress: n / 50 }); }, result: () => app.toWin({ ok: true }) };
      ui.drive(slow, () => {}, 'Studies', 'wpb_msg', 'study');
      P.state().job.cancel();
      await flushN(app, 80);
      assert.strictEqual(ev.length, 0, 'async: cancelled → no event');
      // synchronous fallback: the job cancels itself mid-way; fin() still gets the result, the cancelled flag stops the event
      const AI = W.PRiSM_autoInterp, keep = AI.drive;
      AI.drive = undefined;
      try {
        let k = 0;
        const self = { step: () => { k++; if (k === 2) P.state().job.cancel(); return app.toWin({ done: false }); }, result: () => app.toWin({ ok: true }) };
        let doneCalled = false;
        ui.drive(self, () => { doneCalled = true; }, 'Studies', 'wpb_msg', 'study');
        assert.ok(doneCalled, 'the synchronous fallback finished the job');
        assert.strictEqual(ev.length, 0, 'sync fallback: cancelled → no event');
        ui.drive(okJob(app), () => {}, 'Studies', 'wpb_msg', 'study');
        assert.strictEqual(ev.length, 1, 'sync fallback: a completed job emits once');
      } finally { AI.drive = keep; }
      ev.length = 0;
      ui.drive(okJob(app, { ok: false, errors: ['x'] }), () => {}, 'Studies', 'wpb_msg', 'study'); await flushN(app);
      assert.strictEqual(ev.length, 0, 'res.ok === false → no event');
      const thrower = { step: () => { throw new Error('boom'); }, result: () => null };
      ui.drive(thrower, () => {}, 'Studies', 'wpb_msg', 'study'); await flushN(app);
      assert.strictEqual(ev.length, 0, 'a failed job → no event');
      // DFIT: a cancelled analysis does not emit
      W.PRiSM_dfit_ui.loadDemo('reference');
      const p = W.PRiSM_dfit_analyse(app.toWin({})); W.PRiSM_dfit_ui.cancel();
      let done = false; Promise.resolve(p).then(() => { done = true; }, () => { done = true; });
      for (let i = 0; i < 400 && !done; i++) await app.flushAsync(5);
      assert.strictEqual(ev.filter((e) => e.route === 'prism').length, 0, 'DFIT cancelled → no event');
    },
  },
  {
    name: 'AR3 the envelope "Bean for …" job (kind null) and the table export do not emit',
    wp: WP, opts: OPTS,
    async run(app, assert) {
      const W = app.win, ev = listen(app);
      app.hook.nav('wellperf'); app.flush(50);
      W.WTS_wellperf_page.ui.drive(okJob(app), () => {}, 'Bean for 1,000 STB/d', 'wpb_msg', null); await flushN(app);
      W.WTS_wellperf_page.ui().drive(okJob(app), () => {}, 'Bean', 'wpb_msg', null); await flushN(app);
      assert.strictEqual(ev.length, 0, 'kind null → no event');
      W.WTS_wellperf_page.ui.drive(okJob(app), () => {}, 'Studies', 'wpb_msg', 'study'); await flushN(app);
      assert.strictEqual(ev.length, 1, 'control: the same job with a kind emits once');
      const tb = SRC('49-calc-wp-tables.js');
      assert.ok(tb.indexOf('wts:job-done') === -1 && /AI\.drive\(job, \{ shouldCancel/.test(tb), 'the table export drives AI.drive directly and never emits');
      assert.strictEqual(F.EVENT.wellperf.tablesExport, 'no emit');
    },
  },
  {
    name: 'AR4 pref off (the default) → nothing; wellperf kind job is not in the default kinds; a route not ticked → nothing',
    wp: WP, opts: Object.assign({}, OPTS, { idb: 'fake' }),
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      await W.WTS_store.init(); await settle(app, 6);
      assert.strictEqual(app.storage.getItem(F.PREFS.autoreport), null, 'no pref key by default');
      assert.deepStrictEqual(J(R.autoreport.pref()), { v: 1, on: {}, kinds: { wellperf: ['study', 'screen', 'wells'] }, mode: 'keep', format: 'xlsx', template: null }, 'defaults (AUTOREPORT_DEFAULT)');
      assert.deepStrictEqual(J(R.autoreport.pref()).kinds, F.AUTOREPORT_DEFAULT.kinds);
      app.hook.nav('wellperf'); app.flush(50);
      const ui = W.WTS_wellperf_page.ui;
      ui.drive(okJob(app), () => {}, 'Studies', 'wpb_msg', 'study'); await flushN(app); await settle(app, 6);
      assert.strictEqual(app.el('wts_autorep'), null, 'no banner'); assert.strictEqual(J(R.list()).length, 0, 'no snapshot');
      onAuto(app, { on: { welldyn: true } });
      ui.drive(okJob(app), () => {}, 'Studies', 'wpb_msg', 'study'); await flushN(app); await settle(app, 6);
      assert.strictEqual(app.el('wts_autorep'), null, 'wellperf not ticked → nothing');
      onAuto(app, { on: { wellperf: true } });
      ui.drive(okJob(app), () => {}, 'Design'); await flushN(app); await settle(app, 6);
      assert.strictEqual(app.el('wts_autorep'), null, "kind 'job' is not in the default kinds");
      assert.strictEqual(R.autoreport.handle(app.toWin({ route: 'oilgas', kind: 'x' })), null, 'other routes → nothing');
    },
  },
  {
    name: 'AR5 keep mode → the rp-skip banner at the top of the page root (not in the report), snapshot kept; a new event replaces it',
    wp: WP, opts: Object.assign({}, OPTS, { idb: 'fake' }),
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      await W.WTS_store.init(); await settle(app, 6);
      onAuto(app, { on: { wellperf: true } });
      app.hook.nav('wellperf'); app.flush(100);
      const ui = W.WTS_wellperf_page.ui;
      ui.drive(okJob(app), () => {}, 'Studies', 'wpb_msg', 'study'); await flushN(app); await settle(app, 10);
      const b = app.el('wts_autorep'), root = app.el('wp_root');
      assert.ok(b && root.firstChild === b, 'banner is the first child of #wp_root');
      assert.ok(b.classList.contains('rp-skip') && b.hasAttribute('data-rp-nosnap'), 'rp-skip, data-rp-nosnap');
      assert.ok(/Report ready/.test(b.textContent) && b.querySelector('[data-ar="xlsx"]') && b.querySelector('[data-ar="pdf"]') && b.querySelector('[data-ar="dismiss"]'), 'Download workbook / PDF / Dismiss');
      assert.ok(!/position\s*:\s*fixed/.test(b.getAttribute('style') || ''), 'inline, not a fixed overlay (no iOS safe-area rule needed)');
      const m = W.collectPageReport(app.el('pgBody'), app.toWin({ charts: false }));
      assert.ok(JSON.stringify(m).indexOf('Report ready') === -1, 'not in the report');
      const L = J(R.list());
      assert.strictEqual(L.length, 1, 'snapshot kept'); assert.strictEqual(L[0].route, 'wellperf');
      const last = R.autoreport.last();
      assert.strictEqual(last.snap.hashes.run, L[0].run); assert.ok(last.snap.shown.outputs.length >= 1, 'the page model was captured');
      ui.drive(okJob(app), () => {}, 'Lift screening', 'wpb_scmsg', 'screen'); await flushN(app); await settle(app, 10);
      assert.strictEqual(app.findAll('#wts_autorep').length, 1, 'one banner (replaced)');
      assert.ok(/Lift screening/.test(app.el('wts_autorep').textContent), 'the new event');
      assert.strictEqual(J(R.list()).length, 2, 'two snapshots kept');
      app.click(app.el('wts_autorep').querySelector('[data-ar="dismiss"]'));
      assert.strictEqual(app.el('wts_autorep'), null, 'dismissed');
      // the workbook download needs lane 5.1/L1's writer: false (and no throw) while WTS_xlsx is a stub
      const d = await R.autoreport.download();
      if (!W.WTS_xlsx || W.WTS_xlsx.NOT_BUILT) assert.strictEqual(d, false, 'no writer → false');
    },
  },
  {
    name: 'AR6 DFIT fixture → a non-empty PRiSM model with the DFIT report blocks, snapshot route prism',
    wp: WP, opts: Object.assign({}, OPTS, { idb: 'fake' }),
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      await W.WTS_store.init(); await settle(app, 6);
      onAuto(app, { on: { prism: true } });
      const run = await dfitDemo(app); await settle(app, 10);
      assert.ok(run && run.ok, 'DFIT ran');
      const last = R.autoreport.last();
      assert.ok(last && last.route === 'prism' && last.kind === 'dfit', 'auto-report built for the DFIT run');
      const m = J(last.model);
      assert.strictEqual(m.format, 'prism');
      const viaL1 = typeof W.PRiSM_reportModel === 'function';
      if (!viaL1) assert.ok(m.dfit && typeof m.dfit === 'object' && Object.keys(m.dfit).length >= 3, 'the DFIT report model of the run (57 PRiSM_dfit_reportModel): ' + Object.keys(m.dfit || {}).join(','));
      assert.ok(JSON.stringify(m).length > 200, 'non-empty model');
      assert.ok(/^[0-9a-f]{64}$/.test(last.snap.hashes.run) && last.snap.route === 'prism', 'snapshot');
      assert.ok(J(R.list()).some((e) => e.route === 'prism'), 'kept');
    },
  },
  {
    name: 'AR7 off the page after the L6 migrate() → the stored model (snap/<route> through the store)',
    wp: WP, opts: Object.assign({}, OPTS, { idb: 'fake' }),
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      await W.WTS_store.init(); await settle(app, 6);
      await buildupDemo(app);
      app.hook.nav('home'); app.flush(50);
      const mg = await W.WTS_store.migrate(); await settle(app, 10);
      assert.ok(mg && mg.ok !== false, 'migrate ok');
      const st = J(W.WTS_store.getSync('snap/buildup'));
      assert.ok(st && Array.isArray(st.results) && st.results.length, 'snap/buildup in the store');
      // only the store holds it now (the localStorage copy is taken away)
      const all = JSON.parse(app.storage.getItem('wts_report_snapshots') || '{}'); delete all.buildup; app.storage.setItem('wts_report_snapshots', JSON.stringify(all));
      onAuto(app, { on: { buildup: true } });
      app.fire('document', 'wts:job-done', app.toWin({ route: 'buildup', kind: 'analyse', ok: true, label: 'Build-up analysis', wellId: null, at: '2026-12-05T10:00:00Z' }));
      await settle(app, 6);
      const last = R.autoreport.last();
      assert.ok(last && last.route === 'buildup', 'built off the page');
      assert.deepStrictEqual(J(last.model.results).map((s) => s.title), st.results.map((s) => s.title), 'the stored model');
      assert.strictEqual(app.el('wts_autorep'), null, 'no banner off the page');
      assert.strictEqual(J(R.list()).filter((e) => e.route === 'buildup').length, 1, 'kept');
    },
  },
  {
    name: 'AR8 the listener creates no timer (pending timers unchanged), keep and download included',
    wp: WP, opts: Object.assign({}, OPTS, { idb: 'fake' }),
    async run(app, assert) {
      const W = app.win, R = W.WTS_runSnap;
      await W.WTS_store.init(); await settle(app, 6);
      onAuto(app, { on: { wellperf: true }, mode: 'download' });
      app.hook.nav('wellperf'); app.flush(100); app.flushUntilIdle(5000);
      const before = app.pendingTimers();
      const r = R.autoreport.handle(app.toWin({ route: 'wellperf', kind: 'study', ok: true, label: 'Studies' }));
      assert.ok(r && r.snap, 'handled');
      await settle(app, 10);
      // download mode saves through the host's saveBlobWithDialog, whose fallback revokes the object URL with a one-shot 1 s timer (every
      // export does); once that has run nothing is left pending — the listener itself starts no timer (source check below)
      app.flush(1500);
      assert.strictEqual(app.pendingTimers(), before, 'no new timer (' + before + ' → ' + app.pendingTimers() + ')');
      assert.ok(SRC('49-calc-runsnap.js').search(/setTimeout|setInterval|requestAnimationFrame/) === -1, 'no timer API in 49-calc-runsnap.js');
      assert.ok(SRC('49-calc-reptpl.js').search(/setTimeout|setInterval|requestAnimationFrame/) === -1, 'none in 49-calc-reptpl.js');
    },
  },
];
