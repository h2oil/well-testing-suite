#!/usr/bin/env node
// PRiSM acceptance-test runner (WP0).
//
//   node prism-build/accept-test.js [--sources | --html] [--wp WP5[,WP1]] [--integration]
//                                   [--file substr] [--grep regex] [--verbose] [--list]
//
// Runs every prism-build/tests/*.test.js. Each test file exports
//   module.exports = [{ name, wp, integration?, opts?, timeoutMs?, run(app, assert, ctx) }, ...]
// For each test a FRESH app is loaded with the harness (tests/_harness.js):
//   app  = loadApp(Object.assign({fromSources: <mode>}, test.opts))   (test.opts may set timers,
//          viewport, storage, seed, ...). Set `opts: false` to get no app (app === null).
//   ctx  = { loadApp, createStorage, harness, mode }  — e.g. for two-session reload tests.
//   run may be async. assert = node:assert + near/rel/within/finite/includes/match helpers.
//
// Flags:
//   --sources      (default) rebuild the main script in memory from prism-build/ sources
//                  (syntax-broken sources fall back to git HEAD with a warning)
//   --html         load well-testing-app.html exactly as it is on disk
//   --wp WPn       only tests whose wp matches (comma list; 'WP4a', 'wp5', '5' all work)
//   --integration  also run tests flagged integration:true (reported in their own section)
//   --file s       only test files whose name contains s
//   --grep re      only tests whose name matches re
//   --verbose      echo the app console for every test (else only for failures)
//   --list         list the selected tests and exit
//   --workers N    run the test files in N child processes (1-8; one file per child, each test still gets a
//                  fresh app). Output is buffered and printed in the serial order, then the same summary plus
//                  the slowest files. Files matching HEAVY (help-*) run alone (memory). Without
//                  --workers the runner is the serial one, unchanged.
//   --shard i/n    only the i-th of n deterministic slices of the selected test files (1 <= i <= n; CI matrix).
//                  Files are spread by weight (tests/_accept-timings.json seconds, else the test count) with a
//                  greedy largest-first rule, ties by name; every file is in exactly one shard. Works with --list.
//   --timings-out f  (with --workers) write the measured seconds per file as JSON (source of _accept-timings.json)
// Exit code: 0 when every selected test passed, 1 otherwise (also when a worker died), 2 on a bad flag or a
// runner crash.

'use strict';

const fs = require('fs');
const path = require('path');
const nodeAssert = require('assert');
const harness = require('./tests/_harness');

const argv = process.argv.slice(2);
if (argv.includes('--help') || argv.includes('-h')) {
  const src = fs.readFileSync(__filename, 'utf8').split('\n');
  console.log(src.slice(1, src.findIndex((l) => l.startsWith("'use strict'"))).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
  process.exit(0);
}
const flag = (f) => argv.includes(f);
const val = (f) => { const i = argv.indexOf(f); return i !== -1 ? argv[i + 1] : null; };
const mode = flag('--html') ? 'html' : 'sources';
const includeIntegration = flag('--integration');
const verbose = flag('--verbose');
const normWp = (w) => String(w || '').toUpperCase().replace(/^(WP)?/, 'WP');
const wpFilter = val('--wp') ? val('--wp').split(',').map(normWp) : null;
const fileFilter = val('--file');
const grep = val('--grep') ? new RegExp(val('--grep'), 'i') : null;
// --workers / --shard / --child (internal) / --tests-dir (internal, for the runner's own tests)
const badFlag = (m) => { console.error('[accept] ' + m); process.exit(2); };
const HEAVY = /^help-/;                           // --workers: help-* files open many pages in one process (1 to 2 GB each since 6.3): they run alone
const childFile = val('--child');                 // internal: run exactly this file and report over IPC
let workers = 0;
if (argv.includes('--workers')) {
  const w = val('--workers');
  if (!/^\d+$/.test(w || '') || +w < 1 || +w > 8) badFlag('--workers needs an integer 1-8, got ' + JSON.stringify(w));
  workers = +w;
}
let shard = null;
if (argv.includes('--shard')) {
  const m = /^(\d+)\/(\d+)$/.exec(val('--shard') || '');
  if (!m || +m[2] < 1 || +m[1] < 1 || +m[1] > +m[2]) badFlag('--shard needs i/n with 1 <= i <= n, got ' + JSON.stringify(val('--shard')));
  shard = { i: +m[1], n: +m[2] };
}
if (argv.includes('--timings-out') && !workers) badFlag('--timings-out needs --workers');

// ── assert with numeric helpers ──
function makeAssert() {
  const a = (v, msg) => nodeAssert.ok(v, msg);
  Object.assign(a, nodeAssert);
  a.near = (actual, expected, tol, msg) => {
    const t = tol == null ? 1e-9 : tol;
    if (!(Math.abs(actual - expected) <= t)) {
      throw new nodeAssert.AssertionError({ message: (msg ? msg + ': ' : '') + 'expected ' + expected + ' ± ' + t + ', got ' + actual, actual, expected, operator: 'near' });
    }
  };
  a.rel = (actual, expected, relTol, msg) => {
    const r = relTol == null ? 1e-6 : relTol;
    const ok = expected === 0 ? Math.abs(actual) <= r : Math.abs(actual - expected) / Math.abs(expected) <= r;
    if (!ok) throw new nodeAssert.AssertionError({ message: (msg ? msg + ': ' : '') + 'expected ' + expected + ' (rel ±' + r + '), got ' + actual, actual, expected, operator: 'rel' });
  };
  a.within = (actual, lo, hi, msg) => {
    if (!(actual >= lo && actual <= hi)) throw new nodeAssert.AssertionError({ message: (msg ? msg + ': ' : '') + 'expected within [' + lo + ', ' + hi + '], got ' + actual, actual, expected: [lo, hi], operator: 'within' });
  };
  a.finite = (v, msg) => { if (typeof v !== 'number' || !isFinite(v)) throw new nodeAssert.AssertionError({ message: (msg ? msg + ': ' : '') + 'expected a finite number, got ' + v, actual: v, operator: 'finite' }); };
  a.includes = (hay, needle, msg) => { if (!hay || hay.indexOf(needle) === -1) throw new nodeAssert.AssertionError({ message: (msg ? msg + ': ' : '') + 'expected to include ' + JSON.stringify(needle), actual: typeof hay === 'string' ? hay.slice(0, 300) : hay, operator: 'includes' }); };
  a.fn = (v, msg) => { if (typeof v !== 'function') throw new nodeAssert.AssertionError({ message: (msg ? msg + ': ' : '') + 'expected a function, got ' + typeof v, actual: typeof v, operator: 'fn' }); };
  return a;
}

// ── collect tests ──
const TEST_DIR = val('--tests-dir') ? path.resolve(val('--tests-dir')) : path.join(__dirname, 'tests');
let files = fs.readdirSync(TEST_DIR).filter((f) => f.endsWith('.test.js') && !f.startsWith('_'))
  .filter((f) => !fileFilter || f.indexOf(fileFilter) !== -1).sort();
if (childFile) files = files.filter((f) => f === childFile);
const tests = [];
const loadFailures = [];
for (const f of files) {
  let mod;
  try { mod = require(path.join(TEST_DIR, f)); }
  catch (e) {
    const m = /^(wp\d+[a-z]?)/i.exec(f);
    loadFailures.push({ file: f, wp: m ? normWp(m[1]) : 'WP?', error: e });
    continue;
  }
  const list = Array.isArray(mod) ? mod : (mod && Array.isArray(mod.tests) ? mod.tests : []);
  list.forEach((t, i) => tests.push(Object.assign({ file: f, idx: i }, t, { wp: normWp(t.wp || (/^(wp\d+[a-z]?)/i.exec(f) || [])[1] || '?') })));
}
if (shard) {
  const keep = shardFiles(files, tests, shard);
  files = files.filter((f) => keep.has(f));
  for (let i = tests.length - 1; i >= 0; i--) if (!keep.has(tests[i].file)) tests.splice(i, 1);
  for (let i = loadFailures.length - 1; i >= 0; i--) if (!keep.has(loadFailures[i].file)) loadFailures.splice(i, 1);
}
const selected = tests.filter((t) => (!wpFilter || wpFilter.includes(t.wp)) && (!grep || grep.test(t.name || '')));
const regular = selected.filter((t) => !t.integration);
const integ = selected.filter((t) => t.integration);
const run = regular.concat(includeIntegration ? integ : []);
const loadFail = loadFailures.filter((f) => !wpFilter || wpFilter.includes(f.wp));

if (flag('--list')) {
  for (const t of run) console.log(t.wp.padEnd(6) + (t.integration ? '[integ] ' : '') + t.file + ' :: ' + t.name);
  if (!includeIntegration && integ.length) console.log('(' + integ.length + ' integration test(s) hidden — add --integration)');
  exitFlushed(0);
}


// ── shards: deterministic greedy largest-first over the file list ──
function shardFiles(fileList, testList, sh) {
  let timings = {};
  try { timings = JSON.parse(fs.readFileSync(path.join(TEST_DIR, '_accept-timings.json'), 'utf8')) || {}; } catch (_) { timings = {}; }
  const count = {};
  for (const t of testList) count[t.file] = (count[t.file] || 0) + 1;
  const w = (f) => (typeof timings[f] === 'number' && timings[f] > 0 ? timings[f] : Math.max(1, count[f] || 0));
  const order = fileList.slice().sort((a, b) => (w(b) - w(a)) || (a < b ? -1 : a > b ? 1 : 0));
  const load = new Array(sh.n).fill(0), mine = new Set();
  for (const f of order) {
    let k = 0;
    for (let j = 1; j < sh.n; j++) if (load[j] < load[k]) k = j;
    load[k] += w(f);
    if (k === sh.i - 1) mine.add(f);
  }
  return mine;
}

// exit once stdout has drained (a pipe, e.g. CI or a spawned runner, would otherwise lose the tail)
function exitFlushed(code) { process.stdout.write('', () => process.exit(code)); }

// ── run ──
function withTimeout(p, ms, name) {
  let h;
  const to = new Promise((_, rej) => { h = setTimeout(() => rej(new Error('timeout after ' + ms + ' ms: ' + name)), ms); });
  return Promise.race([p, to]).finally(() => clearTimeout(h));
}

if (!flag('--list')) (async function main() {
  const t0 = Date.now();
  if (childFile) return childMain();
  console.log('[accept] mode: ' + mode + (wpFilter ? '  wp: ' + wpFilter.join(',') : '') +
              (includeIntegration ? '  (+integration)' : '') + '  files: ' + files.length);
  if (mode === 'sources') {
    const b = harness.buildFromSources({});
    const incl = (b.html.match(/\/\/ ─── BEGIN 3[3-7]-[\w-]+/g) || []).map((s) => s.replace('// ─── BEGIN ', ''));
    console.log('[accept] built from sources — round 8 files present: ' + (incl.length ? incl.join(', ') : 'none') +
                (b.fallbacks.length ? '  HEAD fallbacks: ' + b.fallbacks.map((f) => f.file).join(', ') : '') +
                (b.skipped.filter((s) => s.error !== 'missing').length ? '  SKIPPED: ' + b.skipped.filter((s) => s.error !== 'missing').map((s) => s.file).join(', ') : ''));
  }
  if (workers) return runParallel(t0);
  const results = [];
  for (const lf of loadFail) {
    results.push({ t: { name: '(load ' + lf.file + ')', wp: lf.wp, file: lf.file }, ok: false, err: lf.error, ms: 0 });
    console.log('FAIL  ' + lf.wp.padEnd(5) + ' ' + lf.file + ' — test file failed to load: ' + lf.error.message);
  }
  for (const t of run) results.push(await runOne(t, (line) => console.log(line)));
  finish(results, t0, null);
})().catch((e) => { console.error('[accept] runner crashed:', e && e.stack || e); process.exit(2); });

async function runOne(t, log) {
    const s = Date.now();
    let app = null, ok = true, err = null;
    try {
      if (t.opts !== false) app = harness.loadApp(Object.assign({ fromSources: mode === 'sources', console: verbose ? 'inherit' : 'capture' }, t.opts || {}));
      const ctx = {
        mode, harness,
        loadApp: (o) => harness.loadApp(Object.assign({ fromSources: mode === 'sources', console: verbose ? 'inherit' : 'capture' }, o || {})),
        createStorage: harness.createStorage,
      };
      await withTimeout(Promise.resolve().then(() => t.run(app, makeAssert(), ctx)), t.timeoutMs || 120000, t.name);
    } catch (e) { ok = false; err = e; }
    finally { if (app && app.dispose) try { app.dispose(); } catch (_) { /* ignore */ } }
    const ms = Date.now() - s;
    await new Promise((r) => setImmediate(r));       // a page gives its memory back only after the event loop has turned (6.3)
    log((ok ? 'PASS  ' : 'FAIL  ') + t.wp.padEnd(5) + ' ' + (t.integration ? '[integ] ' : '') + t.name + '  (' + ms + ' ms)');
    if (!ok) {
      // the whole message (a list of findings may be long), then the first lines of the stack
      const st = String((err && err.stack) || err).split('\n'), at = st.findIndex((l) => /^\s+at /.test(l)), said = at < 0 ? st : st.slice(0, at);
      log('      ' + said.slice(0, 60).concat(said.length > 60 ? ['… ' + (said.length - 60) + ' more lines'] : [], at < 0 ? [] : st.slice(at, at + 4)).join('\n      '));
      const cons = (err && err.app ? err.app : app);
      if (cons && cons.logs && !verbose) {
        const errs = cons.logs.filter((l) => l.level === 'error').slice(-5);
        if (errs.length) log('      app console.error (last ' + errs.length + '):\n        ' + errs.map((l) => l.text.split('\n')[0].slice(0, 240)).join('\n        '));
      }
    }
    return { t, ok, err, ms };
}

function finish(results, t0, extra) {

  // ── summary ──
  const summarise = (label, rs) => {
    if (!rs.length) return;
    const by = new Map();
    for (const r of rs) { const k = r.t.wp; if (!by.has(k)) by.set(k, { pass: 0, fail: 0 }); by.get(k)[r.ok ? 'pass' : 'fail']++; }
    console.log('\n' + label);
    for (const [wp, c] of Array.from(by.entries()).sort((a, b) => a[0].localeCompare(b[0], 'en', { numeric: true }))) {
      console.log('  ' + wp.padEnd(6) + String(c.pass).padStart(4) + ' pass ' + String(c.fail).padStart(4) + ' fail' + (c.fail ? '   ✗' : '   ✓'));
    }
  };
  summarise('Per-WP summary (unit):', results.filter((r) => !r.t.integration));
  summarise('Per-WP summary (integration):', results.filter((r) => r.t.integration));
  const fails = results.filter((r) => !r.ok).length;
  if (!includeIntegration && integ.length) console.log('\n(' + integ.length + ' integration test(s) not run — add --integration)');
  if (extra) extra();
  console.log('\n' + (fails ? '[FAIL] ' + fails + ' of ' + results.length + ' failed' : '[ok] all ' + results.length + ' acceptance tests passed') +
              '  (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
  exitFlushed(fails ? 1 : 0);
}


// ── --workers: child side (internal --child <exact file>) ──
async function childMain() {
  const send = (m) => new Promise((res) => process.send(m, () => res()));
  for (const lf of loadFail) await send({ type: 'load', file: lf.file, msg: lf.error && lf.error.message });
  for (const t of run) {
    const lines = [];
    const r = await runOne(t, (l) => lines.push(l));
    await send({ type: 'test', file: t.file, idx: t.idx, ok: r.ok, ms: r.ms, lines });
  }
  await send({ type: 'done' });
  process.exit(0);
}

// ── --workers: parent side ──
function runParallel(t0) {
  const { fork } = require('child_process');
  const drop = { '--workers': 1, '--shard': 1, '--timings-out': 1, '--file': 1 };
  const childArgs = [];
  for (let i = 0; i < argv.length; i++) { if (drop[argv[i]]) { i++; continue; } childArgs.push(argv[i]); }
  const loadFailed = new Set(loadFail.map((l) => l.file));
  const byFile = new Map();
  for (const t of run) { if (!byFile.has(t.file)) byFile.set(t.file, []); byFile.get(t.file).push(t); }
  const queue = files.filter((f) => byFile.has(f) && !loadFailed.has(f));
  const total = queue.length;
  const got = new Map();          // file#idx → message
  const stray = new Map();        // file → stray stdout / stderr text
  const fileSec = {};
  const died = new Map();         // file → reason
  let running = 0, heavyRunning = 0, finished = 0;
  console.log('[accept] workers: ' + workers + '  files to run: ' + total + (shard ? '  shard ' + shard.i + '/' + shard.n : ''));
  return new Promise((resolve) => {
    const pick = () => {
      for (let i = 0; i < queue.length; i++) {
        if (heavyRunning) return null;                       // a heavy file runs alone
        if (HEAVY.test(queue[i]) && running) continue;       // … and waits for the others to finish
        return queue.splice(i, 1)[0];
      }
      return null;
    };
    const pump = () => {
      while (running < workers && queue.length) {
        const f = pick();
        if (!f) break;
        start(f);
      }
      if (!running && !queue.length) resolve();
    };
    const start = (f) => {
      running++; const heavy = HEAVY.test(f); if (heavy) heavyRunning++;
      const s0 = Date.now();
      let done = false, out = '';
      const cp = fork(__filename, childArgs.concat(['--child', f]), { stdio: ['ignore', 'pipe', 'pipe', 'ipc'], execArgv: process.execArgv });
      cp.stdout.on('data', (d) => { out += d; });
      cp.stderr.on('data', (d) => { out += d; });
      cp.on('message', (m) => {
        if (!m) return;
        if (m.type === 'test') got.set(m.file + '#' + m.idx, m);
        else if (m.type === 'load') died.set(f, 'test file failed to load in the worker: ' + m.msg);
        else if (m.type === 'done') done = true;
      });
      cp.on('exit', (code, sig) => {
        running--; if (heavy) heavyRunning--; finished++;
        fileSec[f] = Math.round((Date.now() - s0) / 100) / 10;
        if (out.trim()) stray.set(f, out);
        if (!done || code !== 0) died.set(f, died.get(f) || ('worker exited (code ' + code + (sig ? ', signal ' + sig : '') + ') before the file finished'));
        const ts = byFile.get(f), nPass = ts.filter((t) => (got.get(f + '#' + t.idx) || {}).ok).length;
        console.log('[accept] ' + String(finished).padStart(String(total).length) + '/' + total + '  ' + f + '  ' + nPass + ' pass ' +
                    (ts.length - nPass) + ' fail  (' + fileSec[f].toFixed(1) + ' s)' + (died.has(f) ? '  ✗ ' + died.get(f) : ''));
        pump();
      });
    };
    pump();
  }).then(() => {
    console.log('');
    const results = [];
    for (const lf of loadFail) {
      results.push({ t: { name: '(load ' + lf.file + ')', wp: lf.wp, file: lf.file }, ok: false, err: lf.error, ms: 0 });
      console.log('FAIL  ' + lf.wp.padEnd(5) + ' ' + lf.file + ' — test file failed to load: ' + lf.error.message);
    }
    const lastOf = new Map();
    run.forEach((t, k) => lastOf.set(t.file, k));
    run.forEach((t, k) => {
      const m = got.get(t.file + '#' + t.idx);
      if (m) { for (const l of m.lines) console.log(l); results.push({ t, ok: m.ok, ms: m.ms }); }
      else {
        console.log('FAIL  ' + t.wp.padEnd(5) + ' ' + (t.integration ? '[integ] ' : '') + t.name + '  (no result: ' + (died.get(t.file) || 'not run') + ')');
        results.push({ t, ok: false, ms: 0 });
      }
      if (lastOf.get(t.file) === k && stray.has(t.file)) {
        const lines = stray.get(t.file).replace(/\s+$/, '').split('\n');
        console.log('      worker output (' + t.file + ', last ' + Math.min(30, lines.length) + ' line(s)):\n      | ' + lines.slice(-30).join('\n      | '));
      }
    });
    for (const [f, why] of died) {           // a worker that died after its last result still fails the run
      if (byFile.get(f).every((t) => got.has(f + '#' + t.idx))) {
        console.log('FAIL  WP?   (worker ' + f + ') ' + why);
        results.push({ t: { name: '(worker ' + f + ')', wp: 'WP?', file: f }, ok: false, ms: 0 });
      }
    }
    const tOut = val('--timings-out');
    finish(results, t0, () => {
      const slow = Object.keys(fileSec).sort((a, b) => (fileSec[b] - fileSec[a]) || (a < b ? -1 : 1)).slice(0, 10);
      if (slow.length) console.log('\nSlowest files (wall s per worker):\n' + slow.map((f) => '  ' + fileSec[f].toFixed(1).padStart(7) + '  ' + f).join('\n'));
      if (tOut) {
        const o = {}; Object.keys(fileSec).sort().forEach((f) => { o[f] = fileSec[f]; });
        fs.writeFileSync(tOut, JSON.stringify(o, null, 1) + '\n');
        console.log('[accept] timings written: ' + tOut);
      }
    });
  });
}
