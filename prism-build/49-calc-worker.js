// prism-build/49-calc-worker.js — PRiSM_runAsync: long computations off the main thread (release 5.0, lane L6; docs/V5-PLAN.md §3.6 /
// §4.6, V5-D9, frozen fixture tests/_v5-l6-shapes.js v5-l6-2, Wave-0 spike W0-S1 = option (a)). Round 9 data module (no page).
//
//   PRiSM_runAsync({kind, input, onProgress?, signal?}) → Promise<result>
//     kind 'lm'        input {modelKey, adata, well, opts}   → PRiSM_fitPhysical(modelKey, adata, well, opts)        (worker)
//          'automatch' input = the options of PRiSM_autoMatchSync (dataset optional)                                (worker)
//          'deconv'    input {t, p, q, opts}                  → PRiSM_deconvolve(t, p, q, opts)                       (worker)
//          'wdRun'     input {M, opts, seconds, engine?, sliceSteps?} → WTS_wd_engine.create(M, opts).run(seconds),
//                      sliced on the main thread on ONE engine instance (result.engine is that instance, so refuse(),
//                      snapshot() and "Continue from here" act on it exactly as on a direct run)
//          'study'     input = any Job {step() → {done, progress?, label?}, result(), cancel?()} (the Studies runners of
//                      WTS_wellperf_ext.studies and later Jobs, e.g. 5.3's) — driven on the main thread
//   The result is the object the synchronous call returns (bit-identical numbers; the clock fields elapsedMs / elapsed / wallMs /
//   timestamp are the only ones that differ between two runs of the same call — they are wall-clock readings).
//
// Rules (fixture ASYNC_RULES):
//   A1 the worker evaluates the SAME source text as the main thread: the PRiSM Phase 1+2, Phase 3+4, Round-2 and Round-3 blocks
//      cut from the page's own main script between their injection sentinels, plus file 33 (C1–C3: getWell, analysis data,
//      physical models) cut by its concat markers, plus _runSync below (the one job runner, used by both sides). The main
//      thread's PRiSM_dataset, PRiSM_pvt, PRiSM_state and PRiSM (mode, multi-rate) travel with the job, so the worker resolves
//      the well and the analysis data exactly as the page does. No second implementation.
//   A2 no Worker / no sentinels (a minified build) / a worker that fails to start / the test harness: the job runs on the main
//      thread through PRiSM_autoInterp.drive (one-shot setTimeout(0) yields between slices; the race of 'automatch' yields
//      between candidates; 'lm' and 'deconv' are one slice). window.__V5_WORKER === 'shim' (harness) runs every job
//      synchronously in the same realm.
//   A3 one job per kind: a new job of a kind aborts the running one (it rejects {code:'ABORTED'}).
//   A4 a worker is terminated when its job settles; no timer is left (drive's chain ends; the smoke no-pending-timer check).
//   A5 CSP: publish-site.js already sends worker-src 'self' blob: — no change.
//   A6 no wall-clock budget is added: the caller's options travel unchanged (identity tests pass race:false / no timeBudgetMs).
//   abort: signal {aborted:true} (or an AbortSignal) — checked between slices and on every progress message; a worker is
//   terminated at once when the signal can notify (AbortSignal 'abort'); the promise rejects {code:'ABORTED'}.
//
// No polling, no setInterval, no function wrapping. Nothing runs at load except the namespace assignment.
(function () {
    'use strict';
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var KINDS = { lm: 1, automatch: 1, deconv: 1, wdRun: 1, study: 1 };
    var WORKER_KINDS = { lm: 1, automatch: 1, deconv: 1 };
    // the markers are assembled at run time so this file (part of the same main script) never contains them literally — a
    // missing block can then never be "found" in this file's own text
    var SP = '// ── PRiSM ', IJ = ' injection ', SF = ' ──';
    var BLOCKS = [
        [SP + 'Phase 1+2' + IJ + 'START' + SF, SP + 'Phase 1+2' + IJ + 'END' + SF],
        [SP + 'Phase 3+4' + IJ + 'START' + SF, SP + 'Phase 3+4' + IJ + 'END' + SF],
        [SP + 'Round-2' + IJ + 'START' + SF, SP + 'Round-2' + IJ + 'END' + SF],
        [SP + 'Round-3' + IJ + 'START' + SF, SP + 'Round-3' + IJ + 'END' + SF],
        ['// ─── ' + 'BEGIN 33-pta-core', '// ─── ' + 'END 33-pta-core']
    ];
    var STATE_SKIP = { autoMatch: 1, autoMatchStatus: 1 };   // large results the job never reads

    // ── the one job runner (A1): evaluated on the main thread AND, as text, in the worker ─────────────────────────────────
    function _runSync(kind, input, G, progress) {
        input = input || {};
        if (kind === 'lm') {
            if (typeof G.PRiSM_fitPhysical !== 'function') return { ok: false, code: 'MISSING_ENGINE', errors: ['PRiSM_fitPhysical'] };
            return G.PRiSM_fitPhysical(input.modelKey, input.adata, input.well, input.opts || {});
        }
        if (kind === 'automatch') {
            if (typeof G.PRiSM_autoMatchSync !== 'function') return { ok: false, code: 'MISSING_ENGINE', errors: ['PRiSM_autoMatchSync'] };
            var o = {};
            for (var k in input) if (Object.prototype.hasOwnProperty.call(input, k)) o[k] = input[k];
            if (progress) o.onProgress = function (i, n) { progress({ done: i, total: n }); };
            return G.PRiSM_autoMatchSync(o);
        }
        if (kind === 'deconv') {
            if (typeof G.PRiSM_deconvolve !== 'function') return { ok: false, code: 'MISSING_ENGINE', errors: ['PRiSM_deconvolve'] };
            var d = {}, src = input.opts || {};
            for (var j in src) if (Object.prototype.hasOwnProperty.call(src, j)) d[j] = src[j];
            if (progress) d.onProgress = function (it) { progress({ done: it, total: d.maxIter || null }); };
            return G.PRiSM_deconvolve(input.t, input.p, input.q, d);
        }
        return { ok: false, code: 'BAD_KIND', errors: ['unknown job kind ' + kind] };
    }

    function _P() { return G.Promise || Promise; }
    function _err(code, msg) { var e = new Error(msg || code); e.code = code; return e; }
    function _aborted(sig) { return !!(sig && sig.aborted); }
    function _isFn(f) { return typeof f === 'function'; }
    // a structured-clone-safe copy of the job input (functions dropped one level down, as postMessage would refuse them)
    function _cloneSafe(v) {
        if (!v || typeof v !== 'object' || Array.isArray(v) || ArrayBuffer.isView(v)) return v;
        var o = {};
        for (var k in v) {
            if (!Object.prototype.hasOwnProperty.call(v, k) || _isFn(v[k])) continue;
            var x = v[k];
            if (x && typeof x === 'object' && !Array.isArray(x) && !ArrayBuffer.isView(x)) {
                var y = {};
                for (var kk in x) if (Object.prototype.hasOwnProperty.call(x, kk) && !_isFn(x[kk])) y[kk] = x[kk];
                x = y;
            }
            o[k] = x;
        }
        return o;
    }
    function _plainState() {
        var st = G.PRiSM_state, out = null;
        if (st && typeof st === 'object') {
            out = {};
            for (var k in st) if (Object.prototype.hasOwnProperty.call(st, k) && !STATE_SKIP[k] && !_isFn(st[k])) out[k] = st[k];
        }
        return out;
    }
    function _context() {
        var pvt = G.PRiSM_pvt, P = G.PRiSM;
        return {
            dataset: G.PRiSM_dataset || null,
            pvt: (pvt && typeof pvt === 'object') ? _cloneSafe(pvt) : null,
            state: _plainState(),
            prism: (P && typeof P === 'object') ? _cloneSafe(P) : null
        };
    }

    // ── worker source (W0-S1 option (a)) ─────────────────────────────────────────────────────────────────────────────────
    var _srcCache = null, _srcFrom = null;
    // workerSource(scriptText) → the worker's source text, or null when a block is missing (a minified build, a page without PRiSM)
    function workerSource(text) {
        text = String(text || '');
        var parts = [];
        for (var i = 0; i < BLOCKS.length; i++) {
            var a = text.indexOf(BLOCKS[i][0]);
            if (a < 0) return null;
            var b = text.indexOf(BLOCKS[i][1], a);
            if (b < 0) return null;
            var e = text.indexOf('\n', b);
            parts.push(text.slice(a, e < 0 ? text.length : e + 1));
        }
        var prelude = [
            '"use strict";',
            'var window = self; self.window = self;',
            'var localStorage = (function () { var m = {}; return { getItem: function (k) { return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : null; },',
            '  setItem: function (k, v) { m[k] = String(v); }, removeItem: function (k) { delete m[k]; }, key: function (i) { return Object.keys(m)[i] || null; },',
            '  get length() { return Object.keys(m).length; } }; })();',
            'self.localStorage = localStorage;',
            'self.__V5_IN_WORKER = true;'
        ].join('\n');
        var main = [
            'var __runSync = ' + _runSync.toString() + ';',
            'self.onmessage = function (ev) {',
            '  var m = ev.data || {}, out;',
            '  try {',
            '    var c = m.ctx || {};',
            '    self.PRiSM_dataset = c.dataset || null;',
            '    if (c.pvt) { if (self.PRiSM_pvt && typeof self.PRiSM_pvt === "object") { for (var k in self.PRiSM_pvt) delete self.PRiSM_pvt[k]; for (var k2 in c.pvt) self.PRiSM_pvt[k2] = c.pvt[k2]; } else self.PRiSM_pvt = c.pvt; }',
            '    if (c.state) { var st = self.PRiSM_state || (self.PRiSM_state = {}); for (var s in st) delete st[s]; for (var s2 in c.state) st[s2] = c.state[s2]; }',
            '    if (c.prism) self.PRiSM = c.prism;',
            '    var inp = m.input || {}; if (m.kind === "automatch") inp.__inWorker = true;',
            '    var prog = function (p) { try { self.postMessage({ id: m.id, progress: p }); } catch (e) {} };',
            '    out = { id: m.id, ok: true, result: __runSync(m.kind, inp, self, prog) };',
            '  } catch (e) { out = { id: m.id, ok: false, error: { message: String((e && e.message) || e), code: (e && e.code) || null } }; }',
            '  try { self.postMessage(out); } catch (e2) { self.postMessage({ id: m.id, ok: false, error: { message: "result not cloneable: " + e2.message, code: "CLONE" } }); }',
            '};',
            'self.postMessage({ ready: true });'
        ].join('\n');
        return prelude + '\n(function () {\n' + parts.join('\n') + '\n})();\n' + main + '\n';
    }
    function _pageScriptText() {
        try {
            var d = G.document;
            if (!d) return null;
            var list = d.scripts || (d.getElementsByTagName ? d.getElementsByTagName('script') : []);
            for (var i = 0; i < list.length; i++) {
                var t = list[i] && list[i].textContent;
                if (t && t.length > 100000 && t.indexOf(BLOCKS[0][0]) !== -1) return t;
            }
        } catch (e) { /* none */ }
        return null;
    }
    function _cachedSource() {
        if (_srcCache !== null || _srcFrom === 'none') return _srcCache;
        var t = _pageScriptText();
        _srcCache = t ? workerSource(t) : null;
        _srcFrom = _srcCache ? 'page' : 'none';
        return _srcCache;
    }
    function _workerAvailable() {
        if (G.__V5_WORKER === 'shim' || G.__V5_WORKER === 'off' || _workerBroken) return false;
        try { return typeof G.Worker === 'function' && typeof G.Blob === 'function' && !!(G.URL && G.URL.createObjectURL); } catch (e) { return false; }
    }

    // ── state per kind (A3) ──────────────────────────────────────────────────────────────────────────────────────────────
    var _running = {};   // kind → {abort()}
    var _seq = 0;
    var _stats = { worker: 0, sliced: 0, shim: 0, fallbacks: 0, lastStartMs: null };

    function _drive(job, opts) {
        var AI = G.PRiSM_autoInterp;
        if (AI && typeof AI.drive === 'function') return AI.drive(job, opts);
        var P = _P();
        return new P(function (resolve, reject) {
            function tick() {
                var s;
                try {
                    if (opts.shouldCancel && opts.shouldCancel()) { if (job.cancel) job.cancel(); reject({ code: 'CANCELLED' }); return; }
                    s = job.step();
                    if (opts.onProgress) { try { opts.onProgress(s.progress, s.label); } catch (e0) { /* listener */ } }
                } catch (e) { reject(e); return; }
                if (s.done) { resolve(job.result()); return; }
                setTimeout(tick, 0);
            }
            tick();
        });
    }

    // ── main-thread jobs ─────────────────────────────────────────────────────────────────────────────────────────────────
    function _wdJob(input) {
        var E = G.WTS_wd_engine;
        if (!E || typeof E.create !== 'function') throw _err('MISSING_ENGINE', 'WTS_wd_engine');
        var eng = input.engine || E.create(input.M, input.opts || {});
        var slice = Math.max(1, Math.floor(+input.sliceSteps || 200));
        var target = eng.state.t + Math.max(0, +input.seconds || 0);
        var acc = { steps: 0, wallMs: 0 }, last = null, done = false;
        return {
            step: function () {
                var r = eng.run(Math.max(0, target - eng.state.t), { maxSteps: slice });
                acc.steps += r.steps; acc.wallMs += (r.wallMs || 0); last = r;
                done = r.stopped !== 'steps' || !(eng.state.t < target - 1e-9);
                return { done: done, progress: Math.min(1, 1 - (target - eng.state.t) / Math.max(1e-9, +input.seconds || 1)), label: 't = ' + Math.round(eng.state.t) + ' s' };
            },
            result: function () {
                var out = { ok: last ? last.ok : true, t: eng.state.t, steps: acc.steps, wallMs: acc.wallMs, stopped: last ? (last.stopped === 'steps' ? 'target' : last.stopped) : 'target' };
                if (last && last.code) out.code = last.code;
                if (last && last.cause) out.cause = last.cause;
                Object.defineProperty(out, 'engine', { value: eng, enumerable: false });   // the instance (not part of the deep-equal result)
                return out;
            },
            cancel: function () { /* the engine stays where the last slice left it */ }
        };
    }
    function _syncLoop(job) {
        var guard = 0, s;
        do { s = job.step(); if (++guard > 1e7) throw _err('RUNAWAY', 'job never finished'); } while (!s.done);
        return job.result();
    }
    function _mainJob(kind, input, onProgress) {
        if (kind === 'wdRun') return _wdJob(input);
        if (kind === 'study') {
            if (!input || typeof input.step !== 'function' || typeof input.result !== 'function') throw _err('BAD_INPUT', 'a study job needs step() and result()');
            return input;
        }
        // lm / automatch / deconv on the main thread: one slice each, except the race (between candidates)
        var res = null, started = false;
        if (kind === 'automatch' && typeof G.PRiSM_autoMatch === 'function') {
            return null;   // handled by _raceSliced
        }
        return {
            step: function () {
                if (!started) { started = true; res = _runSync(kind, input, G, onProgress); }
                return { done: true, progress: 1 };
            },
            result: function () { return res; }
        };
    }
    // the race on the main thread: PRiSM_autoMatch yields between candidates (setTimeout 0) — the same rows and ranking
    function _raceSliced(input, onProgress, signal) {
        var o = {};
        for (var k in input) if (Object.prototype.hasOwnProperty.call(input, k)) o[k] = input[k];
        o.shouldCancel = function () { return _aborted(signal); };
        if (onProgress) o.onProgress = function (i, n) { try { onProgress({ done: i, total: n }); } catch (e) { /* listener */ } };
        return G.PRiSM_autoMatch(o).then(function (r) {
            if (_aborted(signal)) throw _err('ABORTED', 'job aborted');
            return r;
        });
    }

    // ── worker jobs ──────────────────────────────────────────────────────────────────────────────────────────────────────
    var _workerBroken = false;   // a worker that failed to start (CSP, a refused blob URL): the session uses A2 from then on
    function _viaWorker(kind, input, onProgress, signal, reg, fallback) {
        var src = _cachedSource();
        if (!src) return null;
        var P = _P(), w, url;
        try {
            url = G.URL.createObjectURL(new G.Blob([src], { type: 'text/javascript' }));
            w = new G.Worker(url);
        } catch (e) { _stats.fallbacks++; return null; }
        var id = ++_seq, t0 = Date.now(), settled = false, ready = false;
        return new P(function (resolve, reject) {
            function end() { settled = true; try { w.terminate(); } catch (e) { /* gone */ } try { G.URL.revokeObjectURL(url); } catch (e) { /* none */ } }
            reg.abort = function () { if (settled) return; end(); reject(_err('ABORTED', 'job aborted')); };
            if (signal && typeof signal.addEventListener === 'function') { try { signal.addEventListener('abort', reg.abort); } catch (e) { /* plain object */ } }
            w.onerror = function (ev) {
                if (settled) return;
                end();
                if (!ready && typeof fallback === 'function') {   // never started: run the same job on the main thread (A2)
                    _workerBroken = true; _stats.fallbacks++;
                    try { fallback().then(resolve, reject); } catch (e) { reject(e); }
                    return;
                }
                reject(_err('WORKER', 'compute worker error: ' + ((ev && ev.message) || 'unknown')));
            };
            w.onmessage = function (ev) {
                var m = ev.data || {};
                if (settled) return;
                if (m.ready) { ready = true; _stats.lastStartMs = Date.now() - t0; return; }
                if (m.id !== id) return;
                if (m.progress) {
                    if (_aborted(signal)) { reg.abort(); return; }
                    if (onProgress) { try { onProgress(m.progress); } catch (e) { /* listener */ } }
                    return;
                }
                end();
                if (_aborted(signal)) { reject(_err('ABORTED', 'job aborted')); return; }
                if (!m.ok) { reject(_err((m.error && m.error.code) || 'WORKER', (m.error && m.error.message) || 'worker job failed')); return; }
                var r = m.result;
                if (kind === 'automatch' && typeof G.PRiSM_autoMatchSettle === 'function') { try { G.PRiSM_autoMatchSettle(r, input); } catch (e) { /* side effects only */ } }
                resolve(r);
            };
            try {
                var inp = _cloneSafe(input);
                if (kind === 'lm' || kind === 'deconv') { inp = {}; for (var k in input) if (Object.prototype.hasOwnProperty.call(input, k)) inp[k] = (k === 'opts') ? _cloneSafe(input[k]) : input[k]; }
                w.postMessage({ id: id, kind: kind, input: inp, ctx: _context() });
                _stats.worker++;
            } catch (e) { end(); reject(_err('CLONE', 'job input not cloneable: ' + e.message)); }
        });
    }

    // ── public entry ─────────────────────────────────────────────────────────────────────────────────────────────────────
    function runAsync(job) {
        var P = _P();
        job = job || {};
        var kind = job.kind, input = job.input, onProgress = _isFn(job.onProgress) ? job.onProgress : null, signal = job.signal || null;
        if (!KINDS[kind]) return P.reject(_err('BAD_KIND', 'unknown job kind ' + kind));
        if (_aborted(signal)) return P.reject(_err('ABORTED', 'job aborted'));
        if (_running[kind] && _running[kind].abort) { try { _running[kind].abort(); } catch (e) { /* none */ } }   // A3
        var reg = { abort: null };
        _running[kind] = reg;
        function clear(v) { if (_running[kind] === reg) delete _running[kind]; return v; }
        function clearErr(e) { if (_running[kind] === reg) delete _running[kind]; throw e; }

        // harness shim: synchronous, same realm
        if (G.__V5_WORKER === 'shim') {
            _stats.shim++;
            try {
                var r0 = (kind === 'wdRun' || kind === 'study') ? _syncLoop(_mainJob(kind, input, onProgress)) : _runSync(kind, input, G, onProgress);
                clear();
                return P.resolve(r0);
            } catch (e) { clear(); return P.reject(e); }
        }
        // A2: sliced on the main thread
        function sliced() {
            _stats.sliced++;
            if (kind === 'automatch' && typeof G.PRiSM_autoMatch === 'function') {
                var cancelled = { aborted: false };
                var sig2 = { get aborted() { return cancelled.aborted || _aborted(signal); } };
                reg.abort = function () { cancelled.aborted = true; };
                return _raceSliced(input, onProgress, sig2);
            }
            var mj;
            try { mj = _mainJob(kind, input, onProgress); } catch (e) { return P.reject(e); }
            var stop = { v: false };
            reg.abort = function () { stop.v = true; };
            return _drive(mj, {
                shouldCancel: function () { return stop.v || _aborted(signal); },
                onProgress: onProgress ? function (p, label) { onProgress({ done: p, total: 1, label: label }); } : null
            }).then(null, function (e) {
                if (e && e.code === 'CANCELLED') e = _err('ABORTED', 'job aborted');
                throw e;
            });
        }
        if (WORKER_KINDS[kind] && _workerAvailable()) {
            var wp = _viaWorker(kind, input, onProgress, signal, reg, sliced);
            if (wp) return wp.then(clear, clearErr);
        }
        return sliced().then(clear, clearErr);
    }
    runAsync.workerSource = workerSource;
    // useScriptText(text): build the worker source from this text instead of the page's <script> (tests; a host that keeps the
    // main script elsewhere). null = back to the page script.
    runAsync.useScriptText = function (text) { if (text == null) { _srcCache = null; _srcFrom = null; return true; } _srcCache = workerSource(text); _srcFrom = _srcCache ? 'given' : 'none'; return !!_srcCache; };
    runAsync.runSync = function (kind, input) { return _runSync(kind, input, G, null); };
    runAsync.abort = function (kind) { var r = _running[kind]; if (r && r.abort) { r.abort(); return true; } return false; };
    runAsync.running = function () { return Object.keys(_running); };
    runAsync.stats = function () { return JSON.parse(JSON.stringify(_stats)); };
    runAsync.mode = function () { return G.__V5_WORKER === 'shim' ? 'shim' : (_workerAvailable() && _cachedSource() ? 'worker' : 'sliced'); };
    runAsync.KINDS = Object.keys(KINDS);
    runAsync.VERSION = 'L6-1';
    G.PRiSM_runAsync = runAsync;
    if (Array.isArray(G.__V5_STUBS)) { var ix = G.__V5_STUBS.indexOf('PRiSM_runAsync'); if (ix !== -1) G.__V5_STUBS.splice(ix, 1); }
})();
// === SELF-TEST ===
(function () {
    var G = (typeof window !== 'undefined') ? window : globalThis;
    var R = G.PRiSM_runAsync; if (!R) return;
    // the worker source is cut from the page script by its block markers: a text without them gives null (never a partial worker)
    var ok = typeof R.workerSource === 'function' && R.workerSource('no markers here') === null && Array.isArray(R.KINDS) && R.KINDS.length > 0;
    if (!ok && typeof console !== 'undefined') console.error('[worker self-test] source builder or kinds failed');
})();
