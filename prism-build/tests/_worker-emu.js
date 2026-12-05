// prism-build/tests/_worker-emu.js — runs the PRiSM_runAsync worker source (49-calc-worker.js workerSource) in a FRESH Node vm
// context that has only what a dedicated worker has (self, postMessage, EventTarget, timers, console — no DOM, no window,
// no localStorage), so a test can compare the worker's answer with the page's synchronous call (rule A1). Messages are
// passed through structuredClone, as postMessage does.
'use strict';
const vm = require('vm');

function createWorkerEmu(source) {
  const posted = [];
  const et = new EventTarget();
  try { require('events').setMaxListeners(0, et); } catch (e) { /* older node */ }
  const ctx = {
    console: { log() {}, warn() {}, error() {}, info() {} },
    setTimeout, clearTimeout, performance, structuredClone, TextEncoder, TextDecoder,
    EventTarget, Event, CustomEvent: (typeof CustomEvent === 'function') ? CustomEvent : class extends Event { constructor(t, o) { super(t); this.detail = o && o.detail; } },
    addEventListener: et.addEventListener.bind(et), removeEventListener: et.removeEventListener.bind(et), dispatchEvent: et.dispatchEvent.bind(et),
    postMessage: (m) => posted.push(structuredClone(m)),
  };
  ctx.self = ctx;
  vm.createContext(ctx);
  const t0 = Date.now();
  vm.runInContext(source, ctx, { filename: 'prism-worker.js' });
  const startMs = Date.now() - t0;
  return {
    ctx, posted, startMs,
    run(msg) {
      const before = posted.length;
      ctx.onmessage({ data: structuredClone(msg) });
      const out = posted.slice(before).filter((m) => !m.progress && !m.ready);
      return out[out.length - 1];
    },
  };
}
module.exports = { createWorkerEmu };

// installFakeWorker(app): a Worker class on the app's window backed by createWorkerEmu (messages delivered one macrotask later,
// like a real worker), plus URL.createObjectURL / revokeObjectURL for the Blob source. Returns {log} (created / terminated /
// messages) for the A3 / A4 checks.
function installFakeWorker(app) {
  const W = app.win;
  const blobs = new Map();
  let n = 0;
  const log = { created: 0, terminated: 0, startMs: [] };
  const URLo = W.URL || {};
  URLo.createObjectURL = (b) => { const u = 'blob:fake/' + (++n); blobs.set(u, b._text != null ? b._text : String(b)); return u; };
  URLo.revokeObjectURL = (u) => { blobs.delete(u); };
  W.URL = URLo;
  class FakeWorker {
    constructor(url) {
      log.created++;
      this._dead = false;
      const src = blobs.get(url);
      this._emu = createWorkerEmu(src);
      log.startMs.push(this._emu.startMs);
      const ready = this._emu.posted.filter((m) => m.ready);
      setImmediate(() => { if (!this._dead && this.onmessage) ready.forEach((m) => this.onmessage({ data: m })); });
    }
    postMessage(msg) {
      const m = structuredClone(msg);
      setImmediate(() => {
        if (this._dead) return;
        const before = this._emu.posted.length;
        this._emu.ctx.onmessage({ data: m });
        const out = this._emu.posted.slice(before);
        const deliver = (i) => {
          if (i >= out.length || this._dead) return;
          if (this.onmessage) this.onmessage({ data: out[i] });
          setImmediate(() => deliver(i + 1));
        };
        deliver(0);
      });
    }
    terminate() { if (!this._dead) { this._dead = true; log.terminated++; } }
  }
  W.Worker = FakeWorker;
  return log;
}
module.exports.installFakeWorker = installFakeWorker;
