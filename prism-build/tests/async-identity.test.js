// 5.0 lane L6 — PRiSM_runAsync (prism-build/49-calc-worker.js; docs/V5-PLAN.md §3.6 / §4.6, V5-D9; fixture ASYNC_CASES / ASYNC_RULES).
//
// The worker cases run the REAL worker source (the PRiSM blocks cut from this build's main script + the job runner) in a fresh
// Node vm context with only what a dedicated worker has (tests/_worker-emu.js), installed as the app's Worker class, so the
// whole path — job input, context transfer, structured clone, result, main-thread side effects, terminate — is exercised.
// Clock fields (elapsedMs, elapsed, wallMs, timestamp) are wall-clock readings and the only fields excluded (rule A6: no
// wall-clock budget in any identity case — race:false, no timeBudgetMs).
//
//   AS1  L6-AS-LM: PRiSM_fitPhysical in the worker = on the main thread, bit for bit (homogeneous with a seeded bootstrap,
//        horizontal), through PRiSM_fitPhysicalAsync
//   AS2  auto-match in the worker = PRiSM_autoMatchSync; the main-thread side effects (PRiSM_state.autoMatch, the event) happen
//        once; one worker per job, terminated when it settles (A4)
//   AS3  deconvolution in the worker = PRiSM_deconvolve
//   AS4  harness shim (worker:'shim'): every kind answers synchronously with the synchronous result
//   AS5  A2 sliced fallback without a Worker: the race equals the synchronous one, no timer is left; L6-AS-ABORT: abort mid-race
//        rejects {code:'ABORTED'}; A3: a second job of the same kind aborts the first
//   AS6  L6-AS-WD: Well Dynamics G1–G7 fixtures through the adapter (sliced, one engine) = the direct engine run: result, the
//        steadyCheck time-means of the last 600 s and the snapshot, bit for bit
//   AS7  L6-AS-WDFAIL: the 4.8 failure path through the adapter (oil example, bean 1/64 at 0:12:00): same STEP_FAIL time and
//        cause, the same snapshot before the event, refuse() + continue gives the same result as the direct engine
//   AS8  kind 'study' drives any {step, result, cancel} Job (5.3 W53-C8), progress reported, result = the synchronous loop
//   AS9  worker source: every block present, starts in ≤ 1.5 s here, runner text identical on both sides; no setInterval
'use strict';

const util = require('util');
const fs = require('fs');
const path = require('path');
const FX = require('./_v5-l6-shapes');
const WD = require('./_welldyn-shapes');
const { createWorkerEmu, installFakeWorker } = require('./_worker-emu');

const WP = 'L6AS';
const VOL = new Set(['elapsedMs', 'elapsed', 'wallMs', 'timestamp']);
function strip(v) {
  if (Array.isArray(v)) return v.map(strip);
  if (v && typeof v === 'object') { const o = {}; Object.keys(v).forEach((k) => { if (!VOL.has(k)) o[k] = strip(v[k]); }); return o; }
  return v;
}
// realm-neutral, NaN-preserving copy (structured clone keeps NaN, typed arrays and -0 like postMessage)
const sc = (v) => strip(structuredClone(v === undefined ? null : JSON.parse(JSON.stringify(v, (k, x) => (typeof x === 'number' && !isFinite(x)) ? { $num: String(x) } : x))));
function same(assert, a, b, what) {
  const x = sc(a), y = sc(b);
  if (!util.isDeepStrictEqual(x, y)) {
    const s1 = JSON.stringify(x), s2 = JSON.stringify(y);
    let i = 0; while (i < s1.length && s1[i] === s2[i]) i++;
    assert.fail(what + ' differs at ' + i + ': …' + s1.slice(Math.max(0, i - 80), i + 60) + ' vs …' + s2.slice(Math.max(0, i - 80), i + 60));
  }
}
async function pump(app, done, max) {
  for (let i = 0; i < (max || 20000); i++) { if (done()) return true; await new Promise((r) => setImmediate(r)); app.flush(0); }
  return done();
}
function settleP(app, p) {
  let st = null;
  p.then((v) => { st = { ok: true, v }; }, (e) => { st = { ok: false, e }; });
  return pump(app, () => st !== null).then(() => st);
}
function workerApp(ctx) {
  const app = ctx.loadApp({});
  const log = installFakeWorker(app);
  app.win.PRiSM_runAsync.useScriptText(app.mainScript);
  return { app, log };
}

module.exports = [
  {
    name: 'AS1 L6-AS-LM: PRiSM_fitPhysical in the worker equals the main thread bit for bit (homogeneous + seeded bootstrap, horizontal)',
    wp: WP, opts: false, timeoutMs: 300000,
    async run(_a, assert, ctx) {
      const { app, log } = workerApp(ctx);
      try {
        const W = app.win;
        assert.strictEqual(W.PRiSM_runAsync.mode(), 'worker');
        app.seedSample(); app.flush(100);
        const ad = W.PRiSM_getAnalysisData(W.PRiSM_dataset), well = W.PRiSM_getWell(W.PRiSM_dataset);
        const cases = [
          ['homogeneous', { maxIter: 25, bootstrap: 12, seed: 7 }],
          ['horizontal', { maxIter: 2 }],
        ];
        for (const [key, opts] of cases) {
          const sync = W.PRiSM_fitPhysical(key, ad, well, app.toWin(opts));
          const st = await settleP(app, W.PRiSM_fitPhysicalAsync(key, ad, well, app.toWin(opts)));
          assert.ok(st.ok, key + ' worker job: ' + (st.e && st.e.message));
          same(assert, st.v, sync, key + ' fit');
          assert.ok(sync && sync.params, key + ' fit has params');
        }
        assert.strictEqual(log.created, 2); assert.strictEqual(log.terminated, 2, 'each worker terminated when its job settled');
      } finally { app.dispose(); }
    },
  },
  {
    name: 'AS2 auto-match in the worker equals PRiSM_autoMatchSync; side effects once on the main thread; worker terminated',
    wp: WP, opts: false, timeoutMs: 300000,
    async run(_a, assert, ctx) {
      const { app, log } = workerApp(ctx);
      try {
        const W = app.win;
        app.seedSample(); app.flush(100);
        const o = { race: false, maxIter: 15 };
        const sync = W.PRiSM_autoMatchSync(app.toWin(o));
        W.PRiSM_state.autoMatch = null;
        let events = 0;
        W.addEventListener('prism:automatch-updated', () => { events++; });
        const st = await settleP(app, W.PRiSM_autoMatchAsync(app.toWin(o)));
        assert.ok(st.ok, 'worker race: ' + (st.e && st.e.message));
        same(assert, st.v, sync, 'auto-match result');
        assert.ok(sync.ranked.length >= 2, 'a real race (' + sync.ranked.length + ' rows)');
        assert.strictEqual(events, 1, 'one prism:automatch-updated on the main thread');
        assert.strictEqual(W.PRiSM_state.autoMatch, st.v, 'PRiSM_state.autoMatch set on the main thread');
        assert.strictEqual(log.created, 1); assert.strictEqual(log.terminated, 1);
        app.flushUntilIdle(10000);
        assert.strictEqual(app.pendingTimers(), 0, 'A4: no timer left');
      } finally { app.dispose(); }
    },
  },
  {
    name: 'AS3 deconvolution in the worker equals PRiSM_deconvolve',
    wp: WP, opts: false, timeoutMs: 300000,
    async run(_a, assert, ctx) {
      const { app } = workerApp(ctx);
      try {
        const W = app.win;
        app.seedSample(); app.flush(100);
        const ds = W.PRiSM_dataset, n = ds.t.length;
        const t = Array.from(ds.t), p = Array.from(ds.p), q = t.map((x, i) => (i < n / 2 ? 1000 : 500));
        const sync = W.PRiSM_deconvolve(app.toWin(t), app.toWin(p), app.toWin(q), app.toWin({ maxIter: 30 }));
        const st = await settleP(app, W.PRiSM_deconvolveAsync(app.toWin(t), app.toWin(p), app.toWin(q), app.toWin({ maxIter: 30 })));
        assert.ok(st.ok, 'worker deconvolution: ' + (st.e && st.e.message));
        same(assert, st.v, sync, 'deconvolution');
      } finally { app.dispose(); }
    },
  },
  {
    name: 'AS4 harness shim: lm / automatch / deconv answer synchronously with the synchronous result',
    wp: WP, opts: { worker: 'shim' }, timeoutMs: 300000,
    async run(app, assert) {
      const W = app.win;
      assert.strictEqual(W.PRiSM_runAsync.mode(), 'shim');
      app.seedSample(); app.flush(100);
      const ad = W.PRiSM_getAnalysisData(W.PRiSM_dataset), well = W.PRiSM_getWell(W.PRiSM_dataset);
      const a = W.PRiSM_fitPhysical('homogeneous', ad, well, app.toWin({ maxIter: 20 }));
      const b = await W.PRiSM_runAsync(app.toWin({ kind: 'lm', input: { modelKey: 'homogeneous', adata: ad, well, opts: { maxIter: 20 } } }));
      same(assert, b, a, 'lm');
      const m1 = W.PRiSM_autoMatchSync(app.toWin({ race: false, maxIter: 10, topN: 3 }));
      const m2 = await W.PRiSM_runAsync(app.toWin({ kind: 'automatch', input: { race: false, maxIter: 10, topN: 3 } }));
      same(assert, m2, m1, 'automatch');
      const bad = await W.PRiSM_runAsync({ kind: 'nope' }).then(() => null, (e) => e.code);
      assert.strictEqual(bad, 'BAD_KIND');
    },
  },
  {
    name: 'AS5 A2 sliced (no Worker): race = sync, no timer left; L6-AS-ABORT rejects ABORTED; A3 a second job aborts the first',
    wp: WP, timeoutMs: 300000,
    async run(app, assert) {
      const W = app.win;
      assert.strictEqual(W.PRiSM_runAsync.mode(), 'sliced');
      app.seedSample(); app.flush(100);
      const o = { race: false, maxIter: 10 };
      const sync = W.PRiSM_autoMatchSync(app.toWin(o));
      const st = await settleP(app, W.PRiSM_runAsync(app.toWin({ kind: 'automatch', input: o })));
      assert.ok(st.ok); same(assert, st.v, sync, 'sliced race');
      app.flushUntilIdle(10000);
      assert.strictEqual(app.pendingTimers(), 0, 'A4: no timer left after the sliced job');
      // abort mid-job
      const sig = { aborted: false };
      let seen = 0;
      const p = W.PRiSM_runAsync({ kind: 'automatch', input: app.toWin(o), signal: sig, onProgress: () => { if (++seen === 2) sig.aborted = true; } });
      const r = await settleP(app, p);
      assert.deepStrictEqual({ code: r.ok ? null : r.e.code }, FX.ASYNC_CASES.find((c) => c.id === 'L6-AS-ABORT').expected);
      // A3
      const p1 = W.PRiSM_runAsync({ kind: 'automatch', input: app.toWin(o) });
      const p2 = W.PRiSM_runAsync({ kind: 'automatch', input: app.toWin(o) });
      const r1 = await settleP(app, p1), r2 = await settleP(app, p2);
      assert.strictEqual(r1.ok ? null : r1.e.code, 'ABORTED', 'the first job of the kind is aborted');
      assert.ok(r2.ok, 'the second runs'); same(assert, r2.v, sync, 'second race');
      app.flushUntilIdle(10000);
      assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'AS6 L6-AS-WD: Well Dynamics G1–G7 fixtures through the adapter equal the direct engine run (result, 600 s time-means, snapshot)',
    wp: WP, opts: false, timeoutMs: 600000,
    async run(_a, assert, ctx) {
      const app = ctx.loadApp({ worker: 'shim' });
      try {
        const g = app.win, T = 1500;
        const keys = WD.GATE.concat(Object.keys(WD.GATE4));
        assert.strictEqual(keys.length, 7, 'G1–G7');
        for (const key of keys) {
          const opts = Object.assign({}, WD.GATE_OPTS, WD.GATE4[key] || {});
          const M = WD.FIX[key];
          const d = g.WTS_wd_engine.create(app.toWin(M), app.toWin(opts));
          assert.ok(d.ok, key + ' create');
          const rd = d.run(T);
          const ra = await g.PRiSM_runAsync(app.toWin({ kind: 'wdRun', input: { M, opts, seconds: T, sliceSteps: 37 } }));
          same(assert, ra, rd, key + ' run result');
          assert.ok(ra.engine && ra.engine !== d, key + ' the adapter returns its engine instance');
          same(assert, ra.engine.steadyCheck(600), d.steadyCheck(600), key + ' time-means of the last 600 s');
          same(assert, ra.engine.snapshot(), d.snapshot(), key + ' snapshot');
        }
      } finally { app.dispose(); }
    },
  },
  {
    name: 'AS7 L6-AS-WDFAIL: the 4.8 failure path through the adapter (bean 1/64 at 0:12:00): same cause, snapshot and continued run',
    wp: WP, opts: false, timeoutMs: 600000, integration: true,
    async run(_a, assert, ctx) {
      const app = ctx.loadApp({ worker: 'shim' });
      try {
        const g = app.win, plain = (x) => JSON.parse(JSON.stringify(x));
        const ex = g.WTS_wellperf_page.examples().oil;
        const tb = plain(ex.tables); if (tb.pump === 'example') tb.pump = plain(g.WTS_wp_esp.example());
        app.storage.removeItem('wts_wellperf_model');
        g.WTS_wp_model.write(app.toWin(tb));
        app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: ex.scalars }));
        ['wts_page_welldyn', 'wtspref_wd_speed', 'wtspref_wd_tab'].forEach((x) => app.storage.removeItem(x));
        app.hook.nav('home'); app.flush(30); app.hook.nav('welldyn'); app.flush(30);
        const P = g.WTS_welldyn_page; P.build();
        app.el('wd_ev_t').value = '0.2'; app.el('wd_ev_type').value = 'bean'; app.el('wd_ev_v').value = '1';
        assert.ok(P.evAdd(), 'bean event added'); P.build();
        const M = plain(P.state().M), opts = plain(P.state().createOpts);
        assert.ok(opts.events.some((e) => e.type === 'bean' && e.t === 720));
        const d = g.WTS_wd_engine.create(app.toWin(M), app.toWin(opts));
        const d1 = d.run(700); const snapD = d.snapshot();
        const a1 = await g.PRiSM_runAsync(app.toWin({ kind: 'wdRun', input: { M, opts, seconds: 700, sliceSteps: 23 } }));
        same(assert, a1, d1, 'run to 700 s');
        const e = a1.engine;
        same(assert, e.snapshot(), snapD, 'snapshot before the event');
        const d2 = d.run(1800);
        const a2 = await g.PRiSM_runAsync({ kind: 'wdRun', input: { engine: e, seconds: 1800, sliceSteps: 23 } });
        assert.strictEqual(d2.ok, false); assert.strictEqual(d2.code, 'STEP_FAIL');
        assert.ok(Math.abs(d2.t - 1303.1) < 30, 'fails ≈ 0:21:43: ' + d2.t);
        same(assert, a2, d2, 'the failed run (time, code, cause)');
        assert.strictEqual(a2.cause, d2.cause, 'same last cause');
        // Continue from here: restore the snapshot before the event, refuse it, run on
        const ev = opts.events.find((x) => x.type === 'bean');
        d.restore(snapD); e.restore(snapD);
        same(assert, d.refuse(app.toWin(ev), 'refused: test'), e.refuse(app.toWin(ev), 'refused: test'), 'refuse()');
        const d3 = d.run(1200);
        const a3 = await g.PRiSM_runAsync({ kind: 'wdRun', input: { engine: e, seconds: 1200, sliceSteps: 23 } });
        assert.ok(d3.ok, 'runs on after the refused event');
        same(assert, a3, d3, 'continued run');
        same(assert, e.snapshot(), d.snapshot(), 'state after the continued run');
      } finally { app.dispose(); }
    },
  },
  {
    name: 'AS8 kind study drives any {step, result, cancel} Job: progress reported, result = the synchronous loop',
    wp: WP,
    async run(app, assert) {
      const W = app.win;
      const mk = () => { let i = 0; const acc = []; return { step() { acc.push(i * i); i++; return { done: i >= 25, progress: i / 25, label: 'case ' + i }; }, result() { return { ok: true, sum: acc.reduce((s, x) => s + x, 0), n: acc.length }; }, cancel() {} }; };
      const j0 = mk(); let s; do { s = j0.step(); } while (!s.done);
      const sync = j0.result();
      const prog = [];
      const st = await settleP(app, W.PRiSM_runAsync({ kind: 'study', input: mk(), onProgress: (p) => prog.push(p.done) }));
      assert.ok(st.ok); same(assert, st.v, sync, 'study result');
      assert.strictEqual(prog.length, 25, 'progress per step');
      app.flushUntilIdle(10000);
      assert.strictEqual(app.pendingTimers(), 0);
      const bad = await settleP(app, W.PRiSM_runAsync({ kind: 'study', input: {} }));
      assert.strictEqual(bad.ok ? null : bad.e.code, 'BAD_INPUT');
    },
  },
  {
    name: 'AS9 worker source: every block present, start ≤ 1.5 s here, the runner text the same on both sides; no setInterval in the file',
    wp: WP,
    run(app, assert) {
      const R = app.win.PRiSM_runAsync;
      assert.ok(R && !R.NOT_BUILT && !(app.win.__V5_STUBS || []).includes('PRiSM_runAsync'), 'built, not a stub');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(R.KINDS)).sort(), Object.keys(FX.SYNC_OF).sort(), 'the fixture kinds');
      const src = R.workerSource(app.mainScript);
      assert.ok(src && src.length > 100000, 'source built from this script');
      assert.strictEqual(R.workerSource(app.mainScript.replace('// ── PRiSM Round-2 injection START ──', '')), null, 'a missing block → no worker (sliced fallback)');
      const emu = createWorkerEmu(src);
      assert.ok(emu.startMs <= 1500, 'worker start ' + emu.startMs + ' ms');
      assert.ok(emu.posted.some((m) => m.ready), 'ready message');
      ['PRiSM_fitPhysical', 'PRiSM_autoMatchSync', 'PRiSM_deconvolve', 'PRiSM_getWell', 'PRiSM_physicalModel'].forEach((f) => assert.strictEqual(typeof emu.ctx[f], 'function', f + ' in the worker'));
      const file = fs.readFileSync(path.join(__dirname, '..', '49-calc-worker.js'), 'utf8');
      const runner = /function _runSync\(kind, input, G, progress\) \{[\s\S]*?\n    \}\n/.exec(file);
      assert.ok(runner && src.indexOf('var __runSync = function _runSync(kind, input, G, progress)') !== -1, 'the worker evaluates the same runner');
      assert.ok(!/setInterval\s*\(/.test(file), 'no setInterval');
    },
  },
];
