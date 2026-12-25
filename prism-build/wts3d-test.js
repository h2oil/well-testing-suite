#!/usr/bin/env node
// =============================================================================
// wts3d-test.js — Node runner for the Round-7 live 3D Well Test Simulator files
// -----------------------------------------------------------------------------
//   node prism-build/wts3d-test.js            # every Round-7 file that exists
//   node prism-build/wts3d-test.js 31 38      # only the listed prefixes
//   WTS_VERBOSE=1 node prism-build/wts3d-test.js   # echo every self-test line
//
// Data-driven: SUITES lists the Round-7 sources in injection order. A file that is
// not on disk yet is reported as "skipped" (never a failure), so each owner can land
// their file independently. For every present file the runner:
//   1. runs the file AS-IS (module + its own `// === SELF-TEST ===` block) in a fresh
//      vm context (real timers/Promise; asynchronous self-tests are awaited up to 20 s)
//      and parses "[label] self-test N/M passed" from its console output;
//   2. applies the source rules shared by all Round-7 files (§2 of the spec);
//   3. loads the STRIPPED module (what concat-round7 injects) into ONE shared vm
//      context, in order, with a host-like stub (no CustomEvent / performance /
//      structuredClone / queueMicrotask / fetch — same gaps as smoke-test.js) and
//      checks the load-time rule (no DOM, timers, storage or listeners touched);
//   4. runs the owner's integration checks against that shared context.
// The fixture (calcWTS defaults after H8 = WTS_sim.SAMPLE_FLOW, spec Appendix A) is
// published into the shared context as `WTS_TEST_FIXTURE` once 31 has loaded.
//
// Owners: add checks ONLY inside your own section below (SECTION A = 31, B = 32,
// C = 38). Each check is ['name', () => boolean | string] — a string is a failure
// message; a thrown error is a failure. Do not put this file in prism-build/tests/.
// =============================================================================
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = __dirname;
const VERBOSE = !!process.env.WTS_VERBOSE;
const ONLY = process.argv.slice(2).filter(a => /^\d+$/.test(a));

const SUITES = [
  { file: '31-wts-sim.js',  ns: 'WTS_sim',  label: '31-wts-sim',  owner: 'A' },
  { file: '32-wts-3d.js',   ns: 'WTS_3d',   label: '32-wts-3d',   owner: 'B' },
  { file: '38-wts-live.js', ns: 'WTS_live', label: '38-wts-live', owner: 'C' },
];

// ─── helpers ──────────────────────────────────────────────────────────────────
function stripSelfTest(src) {                    // mirrors concat-round7.js (marker at column 0, last occurrence)
  const lines = src.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    if (/^\/\/\s*(?:=*|SECTION\s+\d+\s*[—-]?)\s*SELF[-_ ]?TEST\s*=*\s*$/i.test(lines[i].trim())) return lines.slice(0, i).join('\n');
  }
  return null;
}
function stripComments(src) {                    // rough: drop // and /* */ comments outside strings (good enough for rule greps)
  let out = '', i = 0, q = null;
  while (i < src.length) {
    const c = src[i], d = src[i + 1];
    if (q) { out += c; if (c === '\\') { out += d || ''; i += 2; continue; } if (c === q) q = null; i++; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; out += c; i++; continue; }
    if (c === '/' && d === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && d === '*') { i += 2; while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i++; i += 2; continue; }
    out += c; i++;
  }
  return out;
}
function capture() {
  const lines = [];
  const push = (...a) => lines.push(a.map(x => (typeof x === 'string' ? x : (x && x.stack) || JSON.stringify(x))).join(' '));
  return { lines, console: { log: push, info: push, warn: push, error: push, debug: push } };
}
function makeHostStub(spy) {                     // browser-ish global; every side-effecting entry point is recorded
  const noop = () => {};
  const rec = name => (...a) => { spy.push(name); return undefined; };
  const el = () => ({ style: {}, dataset: {}, classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    appendChild: rec('dom.appendChild'), addEventListener: rec('dom.addEventListener'), setAttribute: rec('dom.setAttribute'),
    getContext: () => null, querySelector: () => null, querySelectorAll: () => [] });
  const document = {
    getElementById: (...a) => { spy.push('document.getElementById'); return el(); },
    createElement: (...a) => { spy.push('document.createElement'); return el(); },
    createElementNS: (...a) => { spy.push('document.createElementNS'); return el(); },
    querySelector: (...a) => { spy.push('document.querySelector'); return null; },
    querySelectorAll: (...a) => { spy.push('document.querySelectorAll'); return []; },
    addEventListener: rec('document.addEventListener'), removeEventListener: noop, dispatchEvent: rec('document.dispatchEvent'),
    head: el(), body: el(), documentElement: el(), visibilityState: 'visible', hidden: false, readyState: 'complete',
  };
  const store = () => ({ _: {}, getItem(k) { spy.push('storage.getItem'); return null; }, setItem() { spy.push('storage.setItem'); }, removeItem() { spy.push('storage.removeItem'); } });
  return {
    document, navigator: { userAgent: 'node', onLine: true }, location: { hash: '', pathname: '/', search: '' },
    localStorage: store(), sessionStorage: store(),
    setTimeout: rec('setTimeout'), clearTimeout: noop, setInterval: rec('setInterval'), clearInterval: noop,
    requestAnimationFrame: rec('requestAnimationFrame'), cancelAnimationFrame: noop,
    addEventListener: rec('window.addEventListener'), removeEventListener: noop,
    devicePixelRatio: 1, innerWidth: 1380, innerHeight: 900,
  };
}
function newContext(extra) {
  const cap = capture();
  const sb = Object.assign({ console: cap.console }, extra || {});
  vm.createContext(sb);
  sb.window = sb;                                // window === the context global (window.X defines global X)
  return { sb, cap };
}
function parseSelfTest(lines, label) {
  const re = new RegExp('\\[' + label.replace(/[-]/g, '\\-') + '\\]\\s*self-test\\s+(\\d+)\\s*/\\s*(\\d+)\\s+passed', 'i');
  for (const l of lines) { const m = re.exec(l); if (m) return { pass: +m[1], total: +m[2] }; }
  return null;
}
const deepFrozen = o => !o || typeof o !== 'object' || (Object.isFrozen(o) && Object.keys(o).every(k => deepFrozen(o[k])));

// ─── generic source rules (every Round-7 file) ─────────────────────────────────
function sourceRules(src, suite) {
  const mod = stripSelfTest(src);
  const code = stripComments(mod || src);
  return [
    ['self-test marker (// === SELF-TEST ===) present', () => mod !== null],
    ['outer IIFE opens at column 0', () => /^\(function\s*\(\)\s*\{/m.test(mod || '')],
    ["'use strict' in the module", () => /['"]use strict['"]/.test(mod || '')],
    ['no literal dynamic-import call in the file', () => !/\bimport\s*\(/.test(src) || 'found a dynamic import call'],
    ['no import.meta', () => !/import\.meta/.test(code)],
    ['no literal </script> in the file', () => !/<\/script>/i.test(src)],
    ['no top-level await / structuredClone / queueMicrotask in the module', () => !/\bstructuredClone\b|\bqueueMicrotask\b/.test(code) || 'found'],
    ['assigns window.' + suite.ns, () => new RegExp('\\.' + suite.ns + '\\s*=').test(code)],
  ];
}

// ─── SECTION A — 31-wts-sim (Engineer A) ───────────────────────────────────────
const SECTION_A = (G, src) => {
  const S = G.WTS_sim;
  const code = stripComments(stripSelfTest(src) || '');
  const F = G.WTS_TEST_FIXTURE;
  const finiteWalk = (o, p, bad) => {
    if (o === null) { if (S.NULLABLE.indexOf(p.replace(/\[\d+\]/g, '[*]')) < 0) bad.push(p); return; }
    if (typeof o === 'number') { if (!isFinite(o)) bad.push(p); return; }
    if (Array.isArray(o)) return o.forEach((v, i) => finiteWalk(v, p + '[' + i + ']', bad));
    if (typeof o === 'object') for (const k in o) finiteWalk(o[k], p ? p + '.' + k : k, bad);
  };
  return [
    ['31: DOM-free module (no document/window DOM APIs, timers, Date, performance)', () => {
      const hits = code.match(/\bdocument\b|\bsetTimeout\b|\bsetInterval\b|\brequestAnimationFrame\b|\bDate\b|\bperformance\b|\blocalStorage\b|\bsessionStorage\b|\baddEventListener\b/g);
      return !hits || 'found ' + [...new Set(hits)].join(',');
    }],
    ['31: contract surface', () => ['VERSION', 'TAGS', 'NAMES', 'NULLABLE', 'DEFAULTS', 'SAMPLE_FLOW', 'create', 'flowFromInputs', 'deepClone', 'deepMerge', 'geom', 'pvt', 'valve', 'fmtClock']
      .filter(k => !(k in S)).join(',') || true],
    ['31: DEFAULTS, SAMPLE_FLOW, TAGS, NAMES, NULLABLE deep-frozen', () => ['DEFAULTS', 'SAMPLE_FLOW', 'TAGS', 'NAMES', 'NULLABLE'].every(k => deepFrozen(S[k]))],
    ['31: fixture = Appendix A (Critical choke 157.66 psig, heater 2.103 MMBtu/hr, 6" segs 3–4)', () =>
      F && F.v === 1 && F.choke.regime === 'Critical' && Math.abs(F.choke.Pout - 157.66) < 0.01 && Math.abs(F.heater.dutyMMBtuHr - 2.103) < 0.001 &&
      F.segs[2].nps === '6' && F.segs[3].nps === '6' && F.nodes.length === 8 && F.segs.length === 6 && F.warnings.length === 0],
    ['31: smoke-style 1 h steady (frozen SAMPLE_FLOW) finite + balanced', () => {
      const s = S.create(S.SAMPLE_FLOW, { seed: 7 });
      for (let i = 0; i < 360; i++) s.advance(10);
      const st = s.getState();
      return isFinite(st.sep.P) && Math.abs(st.sep.P - 150) < 15 && Math.abs(st.health.massErr.oil) < 1e-6 && Math.abs(st.health.massErr.gas) < 1e-6;
    }],
    ['31: every numeric snapshot path finite (NULLABLE honoured) after 2 h + manual ESD', () => {
      const s = S.create(F, { seed: 3 }); for (let i = 0; i < 720; i++) s.advance(10);
      s.tripESD('manual'); s.advance(60);
      const bad = []; finiteWalk(s.getState(), '', bad); return bad.length === 0 || bad.slice(0, 5).join(',');
    }],
    ['31: getState() returns the same live object; mutators apply while paused (D37)', () => {
      const s = S.create(F, { seed: 1 }); const st = s.getState(); s.pause();
      s.setFlow(S.flowFromInputs({ bean: 44 }));
      return st === s.getState() && st.inputs.bean === 44 && st.running === false && st.t === 0;
    }],
    ['31: step() = advance(min(dt, realDtCap)·speed) when running', () => {
      const s = S.create(F, { seed: 1, speed: 60 }); s.play(); s.step(0.05); const a = s.getState().t; s.step(5); const b = s.getState().t;
      return Math.abs(a - 3) < 1e-9 && Math.abs(b - a - 6) < 1e-9;
    }],
    ['31: getHistory keys + decimation', () => {
      const s = S.create(F, { seed: 1 }); for (let i = 0; i < 120; i++) s.advance(10);
      const keys = ['Psep', 'PsepSP', 'bucketFrac', 'ifaceFrac', 'c1Frac', 'surgeFrac', 'surgeP', 'gaugeFracA', 'gaugeFracB', 'qgFlare', 'qoMeter', 'Pwh', 'Pchoke', 'Twh'];
      const ok = keys.every(k => { const h = s.getHistory(k); return h.t.length === h.y.length && h.t.length >= 200; });
      const d = s.getHistory('Psep', 50);
      return ok && d.t.length === 50 && d.t[0] === 0 && d.t[49] === s.getHistory('Psep').t.slice(-1)[0];
    }],
    ['31: dispose() is idempotent; methods become no-ops; getState() keeps the last snapshot', () => {
      const s = S.create(F, { seed: 1 }); s.advance(10); const st = s.getState(); const t = st.t;
      s.dispose(); s.dispose(); s.advance(100); s.setFault('slugging', true); s.tripESD('x');
      return s.getState() === st && st.t === t && st.faults.slugging === false && s.disposed === true;
    }],
    ['31: divert valves / suction / auto-divert API + snapshot (twin surge compartments, gauge inlets)', () => {
      const s = S.create(F, { seed: 5, config: { noise: { on: false } } }); const st = s.getState(), bad = [];
      if (!['setValve', 'setSuction', 'setAutoDivert', 'getControls', 'setControls'].every(k => typeof s[k] === 'function')) return 'api';
      const c0 = JSON.stringify(s.getControls());
      // v3.0: the lineup also carries the divert valve stroke (s) and the gauge 'allow interrupting batches' option
      // v1.4.0: + T-202 inlet / auto route (surge2) and DS-101 bypass / auto-dump (desander), exact key order
      // v1.6.0 (WTS_sim): default T-201 line-up XV-201A open, XV-201B shut, LCV-201 suction B, auto-divert on
      if (c0 !== JSON.stringify({ surge: { inlet: [true, false], suction: 'B', auto: true, sp: 0.8, hyst: 0.1, strokeS: 6 }, gauge: { inlet: [true, false], auto: false, sp: 0.9, hyst: 0.1, strokeS: 6, allowInterrupt: false },
        // v1.7.0 (WTS_sim 1.5.0, 4.1): + surge2.comp (T-202 compartments; dual default = CONTROLS_SURGE2_COMP_DUAL: empty, both inlets shut)
        surge2: { inlet: false, auto: false, sp: 0.8, hyst: 0.1, strokeS: 6, comp: { inlet: [false, false], fill: [true, false], suction: 'B', auto: true, sp: 0.8, hyst: 0.1 } },
        desander: { bypass: false, auto: false, sp: 0.8 }, v: 1 })) bad.push('defaults ' + c0);
      if (st.surge.comps.length !== 2 || st.surge.comps[0].tag !== 'T-201A' || st.gauge.tanks[1].valveTag !== 'XV-301B' || st.surge.auto.on !== true) bad.push('snapshot');
      s.setValve('gauge', 1, true); s.setValve('gauge', 0, false); s.setValve('surge', 1, false); s.setSuction('B'); s.setAutoDivert('surge', true, { sp: 0.85 });
      for (let i = 0; i < 60; i++) s.advance(10);
      const c1 = s.getControls(), st1 = s.getState();
      if (st1.gauge.active !== 1 || st1.gauge.tanks[0].inlet || !st1.gauge.tanks[1].inlet || st1.surge.comps[1].fill_bpd !== 0 || st1.surge.suction !== 'B') bad.push('lineup');
      const s2 = S.create(F, { seed: 5 }); s2.setControls(JSON.parse(JSON.stringify(c1)), { initial: true });
      if (JSON.stringify(s2.getControls()) !== JSON.stringify(c1)) bad.push('round-trip');
      if (s.setSuction('X') !== false || s.setValve('tank', 0, true) !== false) bad.push('validation');
      const m = st1.health.massErr; if (Math.abs(m.oil) > 1e-9 || Math.abs(m.water) > 1e-9) bad.push('mass');
      return bad.length === 0 || bad.join('; ');
    }],
    ['31: invalid flow keeps the old flow and flags health.flowInvalid', () => {
      const s = S.create(F, { seed: 1 }); const seq = s.getState().flowSeq;
      s.setFlow({ inputs: { Qg: NaN } }); const a = s.getState().health.flowInvalid && s.getState().flowSeq === seq;
      s.setFlow(F); return a && !s.getState().health.flowInvalid && s.getState().flowSeq === seq + 1;
    }],
    // ── v3.0.2 rig-up + pressure-driven surge → gauge transfer ──
    ['31: rig-up API + snapshot (setRigup / getRigup, rigup notes, RIGUP / normRigup exports; default = full rig-up)', () => {
      const bad = [];
      // v1.5.0: 11 items (DS-101 / T-202 / CK-102 optional, out by default); the RIGUP key set = RIG_KEYS; sig appends desander,
      // surge2, heaterChoke
      if (typeof S.normRigup !== 'function' || !Array.isArray(S.RIGUP) || S.RIGUP.length !== 11 || !deepFrozen(S.RIGUP)) bad.push('exports');
      if (S.RIGUP.map((it) => it.key).sort().join() !== S.RIG_KEYS.slice().sort().join()) bad.push('RIGUP keys = RIG_KEYS');
      if (!deepFrozen(S.RIG_DEFAULTS) || !deepFrozen(S.RIG_OPTIONAL) || S.RIG_OPTIONAL.join() !== 'desander,surge2,heaterChoke' || S.VERSION !== '1.5.0') bad.push('v1.5.0 exports');
      const s = S.create(F, { seed: 2 }); let st = s.getState();
      if (!(st.rigup.full && st.rigup.sig === S.RIG_KEYS.map((k) => S.RIG_DEFAULTS[k] ? '1' : '0').join('') && st.rigup.sig.length === S.RIG_KEYS.length && st.rigup.notes.length === 0 && Array.isArray(st.rigup.extras) && st.rigup.extras.length === 0)) bad.push('default ' + st.rigup.sig);
      // step numbers (D17): the four combinations; the default is the v3.3 STEP table
      const STEPS = [[{}, { wellhead: '①', esd: '②', choke: '③', heater: '④', separator: '⑤', flare: '⑥', surge: '⑦', gauge: '⑧', pump: '⑨' }],
        [{ desander: true }, { wellhead: '①', esd: '②', desander: '③', choke: '④', heater: '⑤', separator: '⑥', flare: '⑦', surge: '⑧', gauge: '⑨', pump: '⑩' }],
        [{ surge2: true }, { wellhead: '①', esd: '②', choke: '③', heater: '④', separator: '⑤', flare: '⑥', surge: '⑦', surge2: '⑧', gauge: '⑨', pump: '⑩' }],
        [{ desander: true, surge2: true }, { wellhead: '①', esd: '②', desander: '③', choke: '④', heater: '⑤', separator: '⑥', flare: '⑦', surge: '⑧', surge2: '⑨', gauge: '⑩', pump: '⑪' }]];
      if (typeof S.stepFor !== 'function' || !STEPS.every((p) => JSON.stringify(S.stepFor(p[0])) === JSON.stringify(p[1]))) bad.push('stepFor');
      if (typeof s.setRigup !== 'function' || typeof s.getRigup !== 'function') return 'api';
      const ev = []; s.on('rigup', (p) => ev.push(p));
      if (s.setRigup({ separator: false, flare: false }) !== true) bad.push('set');
      st = s.getState();
      if (st.rigup.separator !== false || st.rigup.flare !== true || !st.rigup.notes.some((n) => /nowhere to go/.test(n))) bad.push('rules');
      if (ev.length !== 1 || ev[0].sig !== st.rigup.sig) bad.push('event');
      if (JSON.stringify(s.getRigup()) !== JSON.stringify({ esd: true, choke: true, heater: true, separator: false, surge: true, gauge: true, pump: true, flare: false, desander: false, surge2: false, heaterChoke: false })) bad.push('request ' + JSON.stringify(s.getRigup()));
      s.advance(600); const fw = []; finiteWalk(s.getState(), '', fw); if (fw.length) bad.push('finite ' + fw.slice(0, 3));
      const m = s.getState().health.massErr; if (Math.abs(m.oil) > 1e-9 || Math.abs(m.gas) > 1e-9) bad.push('mass');
      return bad.length === 0 || bad.join('; ');
    }],
    ['31: surge → gauge transfer has no pump — LCV-201 q = Cv·√(ΔP/SG) on the surge pressure; P-201 is downstream of the gauge tank', () => {
      const s = S.create(F, { seed: 3, config: { noise: { on: false } } }); let p = null;
      for (let i = 0; i < 720 && !p; i++) { s.advance(5); const x = s.getState().surge.transfer; if (x.q_bpd > 0) p = x; }
      if (!p) return 'transfer never opened';
      const st = s.getState(), q = p.Cv * Math.sqrt(p.dP_psi / p.sg) * 34.2857;
      return (p === st.surge.pump && p.tag === 'LCV-201' && p.mode === 'pressure' && Math.abs(q - p.q_bpd) < 1e-6 * p.q_bpd &&
        st.gauge.pump.tag === 'P-201' && st.gauge.pump.dest === 'export' && S.TAGS.xfer === 'LCV-201' && /LCV-201/.test(code)) || 'transfer ' + JSON.stringify(p);
    }],
  ];
};

// ─── SECTION B — 32-wts-3d (Engineer B) ────────────────────────────────────────
// Engineer B: append checks here. G.WTS_3d._internals (fakeSnapshot, fitRadius, …) and
// G.WTS_TEST_FIXTURE / G.WTS_sim are available when their files are present.
const SECTION_B = (G /*, src */) => {
  const W = G.WTS_3d, I = W._internals, S = G.WTS_sim, F = G.WTS_TEST_FIXTURE;
  const get = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
  // every snapshot path that 32's normalize() reads (§3.3 contract as consumed by the scene)
  const READS = ['t', 'running', 'flowSeq', 'alarmVersion', 'f', 'fInst', 'clock', 'inputs.Qg', 'inputs.Qo', 'inputs.Qw', 'inputs.bean', 'inputs.bypass',
    'fluid.API', 'esd.travel', 'esd.tripped', 'esd.manual', 'esd.moving', 'esd.causeMsg',
    'nodes.wellhead.P', 'nodes.esd.P', 'nodes.choke.P', 'nodes.choke.Pin', 'nodes.choke.regime', 'nodes.choke.bean', 'nodes.choke.flowLimited', 'nodes.choke.dTjt', 'nodes.choke.hyd',
    'nodes.heater.P', 'nodes.heater.T', 'nodes.heater.Tin', 'nodes.heater.firing', 'nodes.heater.bypass', 'nodes.heater.dutyMMBtuHr',
    'nodes.separator.P', 'nodes.flare.P', 'nodes.flare.Pline', 'nodes.flare.qMMscfd', 'nodes.surge.P', 'nodes.gauge.P',
    'segs.0.nps', 'segs.2.vel', 'segs.2.P0', 'segs.2.Pout', 'segs.2.T0', 'segs.2.hydR', 'segs.4.vPct', 'segs.5.vel', 'segs.5.vSt',
    'lines.wh_esd.active', 'lines.choke_heater.vel', 'lines.sep_flare.active', 'lines.sep_oil.vel', 'lines.sep_water.q', 'lines.surge_gauge.tank',
    'lines.surge_gauge.active', 'lines.blanket.vel', 'lines.surge_vent.vel', 'lines.gauge_drain.tank', 'lines.gauge_drain.vel',
    'sep.P', 'sep.SP', 'sep.SPeff', 'sep.T', 'sep.psh', 'sep.pshh', 'sep.xWeirFrac', 'sep.hWeirFrac', 'sep.lahhTotal', 'sep.c1.fracW', 'sep.c1.fracL',
    'sep.bucket.frac', 'sep.bucket.fracW', 'sep.overWeir_bpd', 'sep.carryOver', 'sep.oilDump.x', 'sep.oilDump.q_bpd', 'sep.oilDump.lsh', 'sep.waterDump.x',
    'sep.waterDump.lshh', 'sep.pcv.u', 'sep.gasOut_mmscfd', 'sep.tRes_min',
    'surge.P', 'surge.frac', 'surge.fracW', 'surge.pshh', 'surge.cap_bbl', 'surge.Vo_bbl', 'surge.Vw_bbl', 'surge.pump.on', 'surge.pump.q_bpd', 'surge.pump.design_bpd',
    'gauge.active', 'gauge.tanks.0.frac', 'gauge.tanks.0.fracW', 'gauge.tanks.1.state', 'gauge.tanks.0.cap_bbl', 'gauge.batches',
    'surge.transfer.on', 'surge.transfer.q_bpd', 'surge.transfer.lowDP', 'gauge.pump.on', 'gauge.pump.q_bpd', 'gauge.pump.mode', 'rigup.separator', 'rigup.gauge',
    'rates.gas_mmscfd', 'cum.flare_mmscf', 'alarms',
    // v1.2.0 (WP-3D): DS-101 / sand / T-202 paths the scene reads (§6.4; static values while the item is out)
    'rigup.desander', 'rigup.surge2', 'nodes.desander.P', 'nodes.desander.Pin', 'nodes.surge2.P', 'nodes.surge2.T',
    'desander.bypass', 'desander.Pin', 'desander.Pout', 'desander.dP_psi', 'desander.rate', 'desander.eff', 'desander.d50c_um', 'desander.ratingOK',
    'desander.sand.acc_frac', 'desander.sand.buf_frac', 'desander.sand.acc_lb', 'desander.sand.cap_lb', 'desander.sand.capt_lbd', 'desander.sand.in_lbd',
    'desander.sand.out_lbd', 'desander.sand.lah', 'desander.sand.lahh', 'desander.dump.phase', 'desander.dump.heldFrom', 'desander.dump.open',
    'desander.dump.count', 'desander.dump.left_s', 'desander.dump.Pacc', 'desander.dump.failed', 'desander.auto.on', 'desander.auto.sp', 'desander.auto.blocked',
    'sand.on', 'sand.toChoke_lbd', 'sand.choke.band', 'sand.choke.erosion_mild', 'sand.flowback.on', 'sand.cum.dumped_lb',
    'surge2.P', 'surge2.SP', 'surge2.T', 'surge2.psh', 'surge2.pshh', 'surge2.frac', 'surge2.fracW', 'surge2.cap_bbl', 'surge2.Vo_bbl', 'surge2.Vw_bbl',
    'surge2.inlet', 'surge2.pos', 'surge2.moving', 'surge2.route', 'surge2.share', 'surge2.fill_bpd', 'surge2.lsh', 'surge2.lshh',
    'surge2.transfer.on', 'surge2.transfer.tripped', 'surge2.transfer.failed', 'surge2.transfer.blocked', 'surge2.transfer.q_bpd', 'surge2.transfer.lowDP',
    'surge2.psv.lifting', 'surge2.bpv.u', 'surge2.blanket.u',
    'lines.sep_surge2.active', 'lines.sep_surge2.vel', 'lines.surge2_gauge.active', 'lines.surge2_vent.vel', 'lines.blanket2.active', 'lines.psv_surge2.active',
    'lines.ds_dump.active', 'lines.ds_dump.vel',
    // v1.3.0 (WP-3D): CK-102 / bypass destination / cushion paths the scene reads (WTS_sim 1.5.0; static values while out / off)
    'rigup.heaterChoke', 'nodes.heaterChoke.P', 'nodes.heaterChoke.Pin', 'nodes.heaterChoke.T', 'nodes.heaterChoke.hyd', 'nodes.heaterChoke.dTjt',
    'nodes.heaterChoke.regime', 'nodes.heaterChoke.bean', 'nodes.heaterChoke.flowLimited', 'nodes.heaterChoke.active', 'nodes.heaterChoke.bypassed',
    'nodes.heaterChoke.pos', 'nodes.heaterChoke.limiter', 'nodes.heaterChoke.designP_psig', 'nodes.heaterChoke.note',
    'sepBy.dest', 'sepBy.P_psig', 'sepBy.P0_psig', 'cushion.on', 'cushion.phase', 'cushion.q_bpd', 'cushion.V_bbl', 'cushion.recovered_bbl', 'cushion.tBreak'];
  const finite = (o, bad, p) => { for (const k in o) { const v = o[k], q = p ? p + '.' + k : k; if (typeof v === 'number' && !isFinite(v)) bad.push(q); else if (v && typeof v === 'object') finite(v, bad, q); } return bad; };
  return [
    ['32: WTS_3d.isSupported() is false in Node (no WebGL)', () => typeof W.isSupported !== 'function' || W.isSupported() === false],
    ['32: contract surface (§3.4)', () => ['version', 'THREE_URLS', 'THREE_SHA384', 'isSupported', 'loadThree', 'hasLocalCopy', 'mount', 'palette', 'oilColor', 'STATUS_MAP', '_internals']
      .filter(k => !(k in W)).join(',') || true],
    ['32: three r170 URLs + pinned SHA-384', () => W.THREE_URLS.length === 2 && W.THREE_URLS.every(u => /three@0\.170\.0\/build\/three\.module\.min\.js$/.test(u)) &&
      typeof W.THREE_SHA384 === 'string' && W.THREE_SHA384.length === 64],
    ['32: STATUS_MAP = D38 mapping', () => JSON.stringify(W.STATUS_MAP) === JSON.stringify({ trip:'alarm', alarm:'alarm', warn:'warn', hyd:'hyd', info:'evt' })],
    ['32: mount() returns a promise (rejects no-webgl without WebGL2)', () => { const p = W.mount({ appendChild() {} }, {}); p.catch(() => {}); return !!p && typeof p.then === 'function'; }],
    ['32: every snapshot path the scene reads exists in the real WTS_sim snapshot', () => {
      if (!S || !F) return true;
      const st = S.create(F, { seed: 5 }).getState(); const miss = READS.filter(p => get(st, p) === undefined); return miss.length === 0 || 'missing ' + miss.join(',');
    }],
    ['32: fakeSnapshot carries the same paths (harness fidelity)', () => { const fk = I.fakeSnapshot(100); const miss = READS.filter(p => get(fk, p) === undefined); return miss.length === 0 || 'missing ' + miss.join(','); }],
    ['32: normalize(real snapshot over 2 h incl. ESD trip) is finite, in place, and maps levels', () => {
      if (!S || !F) return true;
      const s = S.create(F, { seed: 9 }), out = I.makeNorm(); let r = null, bad = [];
      for (let i = 0; i < 720; i++) { s.advance(10); if (i % 60 === 0) { r = I.normalize(s.getState(), out); finite(r, bad, ''); } }
      s.tripESD('manual'); s.advance(30); r = I.normalize(s.getState(), out); finite(r, bad, '');
      const st = s.getState();
      return (r === out && !bad.length && r.sep.c1fracL === st.sep.c1.fracL && r.gauge.tanks[0].frac === st.gauge.tanks[0].frac && r.esd.tripped === true && r.esd.manual === true) || 'bad ' + bad.slice(0, 5).join(',');
    }],
    ['32: default overview frame meets the §5.2 pixel gates (1380×700, insets 98/76; portrait 375×471)', () => {
      const size = (box, fv, w, h) => { const d = I.camDir(fv.az, fv.el), cam = { target:fv.target, pos:fv.target.map((t, i) => t + d[i] * fv.radius), fov:36 };
        let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; I.boxCorners(box).forEach(c => { const p = I.project(c, cam, w, h); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
        return { w:x1 - x0, h:y1 - y0 }; };
      const a = size(I.V101_BOX, I.fitView(I.FIT_PTS, -18, 22, 36, 1380, 700, { top:98, bottom:76, left:0, right:0 }), 1380, 700);
      const b = size(I.V101_BOX, I.fitView(I.PROCESS_BOX, -10, 30, 36, 375, 471, {}), 375, 471);
      return (a.h >= 55 && a.w >= 170 && b.h >= 22) || JSON.stringify({ a, b });
    }],
    ['32 v1.4.0: CK-101 legs — normalize reads nodes.choke.leg / beanAdj / beanFix (older snapshot = adjustable at the bean); tracers and jet follow the in-service leg', () => {
      const bad = [], out = I.makeNorm(), code = stripComments(stripSelfTest(fs.readFileSync(path.join(ROOT, '32-wts-3d.js'), 'utf8')) || '');
      let r = I.normalize(I.fakeSnapshot(100, { bean: 40 }), out);
      if (!(r.nodes.choke.leg === 'adj' && r.nodes.choke.beanAdj === 40 && r.nodes.choke.beanFix === null)) bad.push('legacy ' + JSON.stringify([r.nodes.choke.leg, r.nodes.choke.beanAdj, r.nodes.choke.beanFix]));
      r = I.normalize(I.fakeSnapshot(100, { bean: 24, leg: 'fixed' }), out);
      if (!(r.nodes.choke.leg === 'fixed' && r.nodes.choke.beanAdj === 32 && r.nodes.choke.beanFix === 24 && r.nodes.choke.bean === 24)) bad.push('fixed');
      r = I.normalize(I.fakeSnapshot(100, { bean: 36, leg: 'adj', beanFix: 20 }), out);
      if (!(r.nodes.choke.leg === 'adj' && r.nodes.choke.beanAdj === 36 && r.nodes.choke.beanFix === 20)) bad.push('adj');
      if (!/tr\.nextE\[I\.E2\] = ckB \? I\.E2b : I\.E2a/.test(code) || !/case 'E2b': act = L\.esd_choke\.active && ckB/.test(code) ||
        !/tb = tabs\[N\.nodes\.choke\.leg === 'fixed' \? ROUTE_IDX\.E3f : ROUTE_IDX\.E3\]/.test(code) || !/'ADJ ' \+ Math\.round\(c\.bean\)|\(cFix \? 'POS ' : 'ADJ '\)/.test(code)) bad.push('source');
      return bad.length === 0 || bad.join('; ');
    }],
    ['32 v1.4.0: CK-101 legs have their own shader slots (E2a 14 / E2b 15 upstream, E3 16 / E3f 17 downstream); the inlet run and the outlet tee run stay shared; the standby leg\'s slots are isolated (slot 12 look, no alert / frost / chevron motion)', () => {
      const bad = [], aS = id => (I.ROUTES.find(r => r.id === id) || {}).aSeg, code = stripComments(stripSelfTest(fs.readFileSync(path.join(ROOT, '32-wts-3d.js'), 'utf8')) || '');
      if (!(aS('E2a') === 14 && aS('E2b') === 15 && aS('E3') === 16 && aS('E3f') === 17)) bad.push('leg slots ' + ['E2a', 'E2b', 'E3', 'E3f'].map(aS).join());
      if (!(aS('E2') === 1 && aS('E3o') === 2)) bad.push('shared runs');
      // v1.5.0: slot 18 = the LP flare line (SEG_SLOTS 19), fed from the snapshot lp, not a CK-101 leg slot
      if (I.SEG_SLOTS !== 19 || I.ROUTES.some(r => !(r.aSeg >= 0 && r.aSeg < I.SEG_SLOTS)) || I.ROUTES.filter(r => r.aSeg === 18).map(r => r.id).join() !== 'LP') bad.push('slot range');
      // every leg slot is used only by its own leg's route, and its source segment equals that route's seg
      const legOf = { E2a:'adj', E3:'adj', E2b:'fixed', E3f:'fixed' };
      I.ROUTES.filter(r => r.aSeg >= 14 && r.aSeg < 18).forEach(r => { const d = I.CK_LEG_SLOTS[r.aSeg]; if (!d || d.leg !== legOf[r.id] || d.src !== r.seg) bad.push('slot ' + r.id); });
      [['adj', [14, 16], [15, 17]], ['fixed', [15, 17], [14, 16]], [undefined, [14, 16], [15, 17]]].forEach(([leg, live, stby]) => {
        live.forEach(sl => { const c = I.ckLegSlot(sl, leg); if (!(c && c.live && c.look === c.src && c.src === (sl < 16 ? 1 : 2))) bad.push('live ' + leg + ' ' + sl); });
        stby.forEach(sl => { const c = I.ckLegSlot(sl, leg); if (!(c && !c.live && c.look === 12)) bad.push('standby ' + leg + ' ' + sl); });
      });
      if (I.ckLegSlot(2, 'adj') !== null || I.ckLegSlot(12, 'fixed') !== null) bad.push('non-leg slot');
      // the shader arrays are SEG_SLOTS long; the standby branch copies slot 12 and zeroes alert / frost without advancing the phase
      if (!/uSegCol\[' \+ SEG_SLOTS \+ '\]/.test(code) || /uSeg\w+\[14\]/.test(code)) bad.push('shader arrays');
      if (!/else \{ su\.col\.value\[sl\]\.copy\(K\.phaseSeg\[12\]\); su\.alert\.value\[sl\] = 0; \}/.test(code) || !/su\.frost\.value\[sl\] = c\.live \? su\.frost\.value\[c\.src\] : 0/.test(code)) bad.push('standby branch');
      if (!/updateCkLegSlots\(su, N\.nodes\.choke\.leg, 'look'\)/.test(code) || !/updateCkLegSlots\(S\.segU, n\.nodes\.choke\.leg, 'frost'\)/.test(code)) bad.push('per-frame feed');
      return bad.length === 0 || bad.join('; ');
    }],
    ['32: fixture physics shows in the visual mapping (flame ≈ 5.1 m at 10 MMSCFD; stream whitens downstream of CK-101)', () => {
      if (!F) return true;
      const up = I.phaseFractions(F.inputs.Qg, F.inputs.Qo, F.inputs.Qw, F.segs[0].P0, F.segs[0].T0), dn = I.phaseFractions(F.inputs.Qg, F.inputs.Qo, F.inputs.Qw, F.segs[2].P0, F.segs[2].T0);
      return Math.abs(I.flameLength(F.inputs.Qg) - 5.08) < 0.02 && dn.g > up.g && I.velToScene(F.segs[2].vel) > 2 * I.velToScene(F.segs[0].vel);
    }],
    ['32: normalize maps twin surge compartments + inlet valves; six operable valve proxies (tap targets)', () => {
      const VP = I.VALVE_PROXIES || [];
      const ids = VP.map(v => v[0]).sort().join(',');
      // v1.2.0: + XV-202 (valve:surge2:0), XV-103 (dump:desander), HV-104 (bypass:desander); the six v3.3 targets are tappable with both items out
      // v1.4.0: + the CK-101 legs (ckleg:adj / ckleg:fixed, always tappable); v1.5.0: two boxes per leg (one per side of its L)
      // v1.5.0 (T-202 twin): + XV-202B (valve:surge2:1), SV-202A / SV-202B (suction:surge2:0 / 1)
      if (ids !== 'bypass:desander,ckleg:adj,ckleg:adj,ckleg:fixed,ckleg:fixed,dump:desander,suction:surge2:0,suction:surge2:1,suction:surge:0,suction:surge:1,valve:gauge:0,valve:gauge:1,valve:surge2:0,valve:surge2:1,valve:surge:0,valve:surge:1') return 'proxies ' + ids;
      const def = I.rigValveProxies({}).map(v => v[0]).sort().join(',');
      if (def !== 'ckleg:adj,ckleg:adj,ckleg:fixed,ckleg:fixed,suction:surge:0,suction:surge:1,valve:gauge:0,valve:gauge:1,valve:surge:0,valve:surge:1') return 'default rig proxies ' + def;
      // XV-201B (v1.4.0) sits on B's side nozzle (+X side, same height as XV-201A on A's −X nozzle)
      const vB = VP.filter(v => v[0] === 'valve:surge:1')[0], vA = VP.filter(v => v[0] === 'valve:surge:0')[0];
      if (!(vB[1][0] > 11.4 && vA[1][0] < 9.0 && vB[1][1] === vA[1][1])) return 'XV-201B not on the +X side nozzle';
      if (!S || !F) return true;
      // v3.3.1 T-201 line-up pinned (WTS_sim 1.6.0 starts with XV-201B shut, suction B, auto-divert on)
      const s = S.create(F, { seed: 6, config: { surge: { lineup: { inlet: [true, true], suction: 'both', auto: false, initFrac: [0.55, 0.55] } } } }); s.setValve('surge', 0, false); s.setValve('gauge', 1, true); s.setSuction('A');
      for (let i = 0; i < 30; i++) s.advance(10);
      const st = s.getState(), n = I.normalize(st, I.makeNorm());
      const old = I.normalize({ sep: {}, surge: { frac: 0.4, fracW: 0.1 }, gauge: { active: 1, tanks: [{}, {}] } }, I.makeNorm());   // pre-divert snapshot shape
      return (n.surge.comps[0].inlet === false && n.surge.comps[1].inlet === true && n.surge.comps[0].suction === true && n.surge.comps[1].suction === false &&
        n.surge.comps[1].frac === st.surge.comps[1].frac && n.gauge.tanks[1].inlet === true && n.surge.suction === 'A' &&
        old.surge.comps[0].frac === 0.4 && old.surge.comps[1].inlet === true && old.gauge.tanks[1].inlet === true && old.gauge.tanks[0].inlet === false) || 'mapping';
    }],
    ['32: rig-up: normalize reads rigup / surge.transfer / gauge.pump; rigSig follows; bypass spools join existing routes; P-201 downstream of T-301', () => {
      const bad = [], n0 = I.normalize(I.fakeSnapshot(100), I.makeNorm());
      // v1.3.0 (SIM-FOLLOWUP §3.6): heaterChoke appended to RIG_GROUPS, so the 3D rigSig has 9 characters
      if (n0.rigSig !== '111111000' || !I.RIG_GROUPS || I.RIG_GROUPS.join() !== 'heater,separator,surge,gauge,pump,flare,desander,surge2,heaterChoke') bad.push('default ' + n0.rigSig);
      if (S && F) {
        const s = S.create(F, { seed: 4, rigup: { surge: false, pump: false } }); s.advance(60);
        const st = s.getState(), n = I.normalize(st, I.makeNorm());
        if (n.rig.surge !== false || n.rig.pump !== false || n.rig.gauge !== true || n.rigSig !== '110101000') bad.push('rig ' + n.rigSig);
        if (n.gauge.pumpMode !== 'gravity' || n.surge.pump_q !== st.surge.transfer.q_bpd) bad.push('pump / transfer');
      }
      // every spool starts and ends on an existing pipe (within 0.2 m of a route segment), so the amber bypass meets the live pipework
      const segs = []; I.ROUTES.forEach((r) => { for (let i = 0; i < r.pts.length - 1; i++) segs.push([r.pts[i], r.pts[i + 1]]); });
      const dSeg = (p, a, b) => { const d = [0, 1, 2].map((i) => b[i] - a[i]), L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
        const t = L2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L2)) : 0;
        return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1], p[2] - a[2] - t * d[2]); };
      const near = (p) => segs.some((sg) => dSeg(p, sg[0], sg[1]) < 0.2);
      Object.keys(I.BYPASS_SPOOLS).forEach((k) => { const sp = I.BYPASS_SPOOLS[k]; if (!near(sp[0])) bad.push('spool ' + k + ' start'); if (k !== 'flare' && !near(sp[sp.length - 1])) bad.push('spool ' + k + ' end'); });
      const dra = I.ROUTES.filter((r) => r.id === 'DRA')[0], x2 = I.ROUTES.filter((r) => r.id === 'X2')[0];
      if (!(I.ANCHORS.pump[0] > dra.pts[dra.pts.length - 1][0] - 0.5 && I.ANCHORS.pump[2] > 5)) bad.push('P-201 not at the gauge drain');
      if (!(x2.pts[0][1] < 0.6 && I.STEP.gauge === '⑧' && I.STEP.pump === '⑨')) bad.push('LCV-201 / step order');
      return bad.length === 0 || bad.join('; ');
    }],
    ['32: oilColor() hex strings, darker for heavy crude', () => { const h = W.oilColor(20), l = W.oilColor(45); return /^#[0-9a-f]{6}$/.test(h.body) && /^#[0-9a-f]{6}$/.test(l.tracer) && I.luminance(h.body) < I.luminance(l.body) && h.alphaFront > l.alphaFront; }],
    ['32: layoutLabels keeps chips out of the info-card rect and hides chips it cannot place over it', () => {
      const rects = [], anchors = []; for (let i = 0; i < 6; i++) { rects.push({ w:120, h:44, prio:3, pref:'ne', seg:false }); anchors.push({ x:1150 + (i % 2) * 20, y:200 + i * 30, hide:false }); }
      const card = { x:1000, y:100, w:360, h:500 }, o = I.layoutLabels(rects, anchors, { w:1380, h:700 }, { top:98, bottom:76, card });
      return o.every((p, i) => !p.vis || !(p.x < card.x + card.w && p.x + 120 > card.x && p.y < card.y + card.h && p.y + 44 > card.y));
    }],
    // ── v1.2.0 (WP-3D): DS-101 desander + T-202 second surge tank — optional rig-up items (plan §8.0–8.1, §9.2) ──
    ...(() => {
      let EQ = null; try { EQ = require('./tests/_wts-equip-shapes.js'); } catch (e) { EQ = null; }
      // 375×812 phone (WP-I, measured with Playwright on the integrated Round-7 build, both items in and out — identical): the 3D
      // view is 345×471 on the page and 375×620 maximised; the HUD tiles (128 px) and the toolbar (48 px) sit outside the stage at
      // the sm breakpoint, so 38 pushes insets 8 / 8 (computeInsets). The WP-3D model 375×812 with insets 233 / 108 is retired.
      const PHONE_812 = [[345, 471, { top: 8, bottom: 8, left: 0, right: 0, card: null }], [375, 620, { top: 8, bottom: 8, left: 0, right: 0, card: null }]];
      const COMBOS = [{}, { desander: true }, { surge2: true }, { desander: true, surge2: true }];
      const OPTS = ['desander', 'surge2'];
      // v3.3 tables (frozen here, copied from the v3.3 scene) for the "both out = v3.3" checks
      const PROXIES_V33 = [['wellhead', [-15, 1.0, 0], [1.2, 2.4, 1.2]], ['esd', [-11.6, 1.8, 0], [0.9, 3.4, 0.9]], ['esd', [-12.6, 1.1, 1.5], [0.6, 0.9, 0.3]],
        ['choke', [-7.2, 0.9, 0], [3.8, 1.4, 2.0]], ['heater', [-1.4, 1.6, 0], [3.4, 1.7, 1.7]], ['heater', [0.55, 3.5, 0.28], [0.5, 3.6, 0.5]],
        ['separator', [5.6, 2.0, 0], [6.9, 1.8, 1.8]], ['surge', [10.2, 3.3, 4.0], [2.5, 4.9, 2.5]], ['pump', [20.35, 0.55, 5.95], [0.9, 1.1, 1.7]],
        ['gauge', [16.4, 1.55, 4.0], [5.0, 2.6, 2.6]], ['flare', [19.5, 3.9, -4.5], [0.8, 7.8, 0.8]], ['flare', [19.5, 0.2, -4.5], [1.6, 0.4, 1.6]]];
      // v1.4.0: the core tap targets = the six v3.3 valves + the two CK-101 legs (always in)
      const VALVES_V33 = ['valve:surge:0', 'valve:surge:1', 'suction:surge:0', 'suction:surge:1', 'valve:gauge:0', 'valve:gauge:1', 'ckleg:adj', 'ckleg:adj', 'ckleg:fixed', 'ckleg:fixed'];
      const VIEW_GROUPS_V33 = { wellhead: ['wellhead', 'esd', 'choke'], tanks: ['surge', 'pump', 'gauge'], process: ['separator', 'surge', 'gauge'], separator: ['heater', 'separator'] };
      const INS = { top: 98, bottom: 76, left: 0, right: 0, card: null };
      // default overview camera at w × h → {pos, target, fov} for project()
      const camOf = (fv) => { const d = I.camDir(fv.az, fv.el); return { target: fv.target, pos: fv.target.map((t, i) => t + d[i] * fv.radius), fov: 36 }; };
      const overview = (rig, w, h, ins) => { const OV = I.VIEWS.overview; return I.fitView(I.fitPts(rig), OV.az, OV.el, 36, w, h, ins || INS); };
      const rayTo = (cam, p) => { const d = p.map((v, i) => v - cam.pos[i]), L = Math.hypot(d[0], d[1], d[2]); return d.map(v => v / L); };
      const sizeOf = (box, cam, w, h) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        I.boxCorners(box).forEach(c => { const p = I.project(c, cam, w, h); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
        return { w: x1 - x0, h: y1 - y0 }; };
      const route = (id) => I.ROUTES.filter(r => r.id === id)[0];
      const dSeg = (p, a, b) => { const d = [0, 1, 2].map(i => b[i] - a[i]), L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
        const t = L2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L2)) : 0;
        return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1], p[2] - a[2] - t * d[2]); };
      return [
        ['32: every EQ_IDS id has TAGS / TITLES / PREF_SIDE / ANCHORS / HALO / EQ_BOX / FOCUS; optional items DS-101 / T-202 appended', () => {
          const miss = []; I.EQ_IDS.forEach(id => ['TAGS', 'TITLES', 'PREF_SIDE', 'ANCHORS', 'HALO', 'EQ_BOX', 'FOCUS'].forEach(t => { if (!I[t] || I[t][id] == null) miss.push(t + '.' + id); }));
          if (I.EQ_IDS.slice(-3).join() !== 'desander,surge2,heaterChoke' || I.TAGS.desander !== 'DS-101' || I.TAGS.surge2 !== 'T-202' || I.PREF_SIDE.desander !== 'se' ||
            I.TAGS.heaterChoke !== 'CK-102') miss.push('order / tags');
          if (JSON.stringify(I.STEP) !== JSON.stringify({ wellhead: '①', esd: '②', choke: '③', heater: '④', separator: '⑤', flare: '⑥', surge: '⑦', gauge: '⑧', pump: '⑨' })) miss.push('STEP fallback changed');
          return miss.length === 0 || miss.join(',');
        }],
        ['32: chip step numbers follow WTS_sim.stepFor for the four optional combinations (fallback = same rule)', () => {
          const bad = [];
          COMBOS.forEach(rig => {
            const want = EQ ? EQ.STEP_COMBOS.filter(c => JSON.stringify(c.rig) === JSON.stringify(rig))[0].step : null;
            const got = I.stepFor(rig); if (want && JSON.stringify(got) !== JSON.stringify(want)) bad.push('stepFor ' + JSON.stringify(rig));
            if (S && S.stepFor && JSON.stringify(S.stepFor(rig)) !== JSON.stringify(got)) bad.push('engine ' + JSON.stringify(rig));
          });
          // fallback without the engine (WTS_sim absent): the local rule gives the same numbers
          const keep = G.WTS_sim; try { G.WTS_sim = undefined; COMBOS.forEach(rig => { const want = EQ && EQ.stepForRef(rig); if (want && JSON.stringify(I.stepFor(rig)) !== JSON.stringify(want)) bad.push('fallback ' + JSON.stringify(rig)); }); }
          finally { G.WTS_sim = keep; }
          return bad.length === 0 || bad.join(';');
        }],
        ['32: 3D → 38 action payloads equal the fixture (XV-202 / XV-103 dump / HV-104 bypass); optional valve taps only while the item is in', () => {
          const bad = [];
          if (EQ) Object.keys(EQ.ACTIONS).forEach(k => { const a = EQ.ACTIONS[k]; if (JSON.stringify(I.valveOf(a.proxy)) !== JSON.stringify(a.action)) bad.push(k); });
          if (JSON.stringify(I.valveOf('valve:surge:1')) !== JSON.stringify({ type: 'valve', eq: 'surge', idx: 1 }) || I.valveOf('dump:surge') !== null || I.valveOf('bypass:surge2') !== null) bad.push('regex');
          // v1.4.0: CK-101 legs → {type:'ckleg', eq:'choke', leg}
          if (JSON.stringify(I.valveOf('ckleg:adj')) !== JSON.stringify({ type: 'ckleg', eq: 'choke', leg: 'adj' }) || JSON.stringify(I.valveOf('ckleg:fixed')) !== JSON.stringify({ type: 'ckleg', eq: 'choke', leg: 'fixed' }) ||
            I.valveOf('ckleg:other') !== null || I.proxyEq('ckleg:adj') !== 'choke') bad.push('ckleg');
          const ids = (rig) => I.rigValveProxies(rig).map(v => v[0]);
          if (ids({}).join() !== VALVES_V33.join()) bad.push('default ' + ids({}).join());
          if (ids({ desander: true }).indexOf('dump:desander') < 0 || ids({ desander: true }).indexOf('bypass:desander') < 0 || ids({ desander: true }).indexOf('valve:surge2:0') >= 0) bad.push('desander');
          if (ids({ surge2: true }).indexOf('valve:surge2:0') < 0 || ids({ surge2: true }).indexOf('dump:desander') >= 0) bad.push('surge2');
          return bad.length === 0 || bad.join(';');
        }],
        ['32: 3D clearance on rendered primitives (≥ 0.05 m between primitives not joined) for each optional combination', () => {
          const bad = [];
          COMBOS.forEach(rig => { const c = I.clearanceCheck(rig, 0.05); if (c.length) bad.push(JSON.stringify(rig) + ' ' + c.slice(0, 4).map(x => x.a + '~' + x.b + ' ' + x.gap).join(', ')); });
          // the model itself: T-202 shell is a primitive, its proxy is inscribed (x 11.55…13.45) and clear of T-201's proxy (x ≤ 11.45)
          const P = I.clearancePrims({ surge2: true }), t202 = P.filter(p => p.id === 'T-202')[0], px = I.PROXIES.filter(p => p[0] === 'surge2')[0];
          if (!t202 || t202.r !== 1.0 || !px || px[1][0] - px[2][0] / 2 < 11.45 + 0.09 || px[2][0] > 2.0 || px[2][1] > 4.9) bad.push('T-202 primitive / proxy');
          const optIds = [].concat(I.OPT_PRIMS.desander, I.OPT_PRIMS.surge2).map(p => p.id), tagged = I.ROUTES.filter(r => r.rig).map(r => r.id);
          if (I.clearancePrims({}).some(p => optIds.indexOf(p.id) >= 0 || tagged.indexOf(p.route) >= 0)) bad.push('both out: optional primitives present');
          // a deliberate clash is detected (the check is not vacuous): a box on top of the T-202 shell
          const sav = I.PROPS.length; I.PROPS.push(['probe', [12.4, 2.0, 1.25], [12.6, 2.2, 1.35]]); const hit = I.clearanceCheck({ surge2: true }, 0.05); I.PROPS.length = sav;
          if (!hit.some(x => x.b === 'probe' || x.a === 'probe')) bad.push('probe clash not detected');
          return bad.length === 0 || bad.join(' | ');
        }],
        ['32: every new route endpoint lies on a route, a tee or its item\'s nozzle; optional routes / tees exist only while the item is in', () => {
          const bad = [], allSegs = rig => { const s = []; I.ROUTES.forEach(r => { if (!I.routeBuilt(r, rig)) return; for (let i = 0; i < r.pts.length - 1; i++) s.push([r.id, r.pts[i], r.pts[i + 1]]); });
            for (let i = 0; i < I.PSV_ROUTE.length - 1; i++) s.push(['PSV', I.PSV_ROUTE[i], I.PSV_ROUTE[i + 1]]); return s; };
          const both = { desander: true, surge2: true }, segs = allSegs(both);
          I.NEW_ROUTES.forEach(id => { const r = route(id); if (!r) { bad.push('missing ' + id); return; }
            [r.pts[0], r.pts[r.pts.length - 1]].forEach((p, e) => {
              const onRoute = segs.some(s => s[0] !== id && dSeg(p, s[1], s[2]) < 0.02), onTee = I.TEES.some(t => Math.hypot(t[0] - p[0], t[1] - p[1], t[2] - p[2]) < 0.02);
              const onNoz = OPTS.some(g => (I.NOZZLES[g] || []).some(q => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) < 0.02));
              const sdvOut = id === 'D0a' && !e && JSON.stringify(p) === JSON.stringify([-11.2, 1.2, 0]);      // SDV-101 outlet = the v3.3 E2 start
              if (!onRoute && !onTee && !onNoz && !sdvOut) bad.push(id + (e ? ' end' : ' start'));
            }); });
          // both out: D0a + D0b + E2 + E2a = the inlet line to the adjustable choke (v1.5.0 GA plan: 45° into the inlet tee), LMa + LMb = the v3.3 LM polyline
          const cat = ids => ids.map(route).reduce((a, r, i) => a.concat(i ? r.pts.slice(1) : r.pts), []);
          if (JSON.stringify(cat(['D0a', 'D0b', 'E2', 'E2a'])) !== JSON.stringify([[-11.2, 1.2, 0], [-10.75, 1.2, 0], [-9.3, 1.2, 0], [-8.95, 1.2, 0], [-8.95, 1.2, 1.35], [-8.4, 1.2, 1.35], [-7.8, 1.2, 0.75], [-6.3, 1.2, 0.75]])) bad.push('E2 split');
          // v1.4.0 CK-101 legs: A = E2a → E3, B = E2b → E3f; both start at the inlet tee (E2 end), meet at the outlet tee (E3o start)
          const e2 = route('E2'), e3o = route('E3o'), J = x => JSON.stringify(x), first = id => route(id).pts[0], last = id => route(id).pts[route(id).pts.length - 1];
          if (!(J(first('E2a')) === J(last('E2')) && J(first('E2b')) === J(last('E2')) && J(last('E2a')) === J(first('E3')) && J(last('E2b')) === J(first('E3f')) &&
            J(last('E3')) === J(first('E3o')) && J(last('E3f')) === J(first('E3o')) && J(last('E3o')) === J([-4.3, 1.2, 0]) && e2 && e3o)) bad.push('CK-101 legs');
          if (JSON.stringify(cat(['LMa', 'LMb'])) !== JSON.stringify([[8.1, 0.55, 2.4], [8.1, 0.55, 4.0], [8.1, 2.9, 4.0], [8.1, 4.2, 4.0], [9.0, 4.2, 4.0]])) bad.push('LM split');
          ['D1', 'D2', 'DD'].forEach(id => { if (I.routeBuilt(route(id), {}) || !I.routeBuilt(route(id), { desander: true }) || route(id).rig !== 'desander') bad.push('rig tag ' + id); });
          ['LM2', 'X0', 'VENT2', 'BLK2', 'PSV2'].forEach(id => { if (I.routeBuilt(route(id), {}) || !I.routeBuilt(route(id), { surge2: true }) || route(id).rig !== 'surge2') bad.push('rig tag ' + id); });
          ['D0a', 'D0b', 'LMa', 'LMb', 'E2'].forEach(id => { if (!I.routeBuilt(route(id), {})) bad.push('core route ' + id); });
          if (I.TEES.filter(t => !t[4] || t[4] === '!lpLine').length !== 7) bad.push('v3.3 tees changed');      // (v1.5.0: the VENT tee on G1 only while the LP line is off)
          const D = I.ROUTES.filter(r => r.aSeg === 12 || r.aSeg === 1).map(r => r.id).sort().join(); if (D !== 'D0a,D0b,D1,D2,DD,E2') bad.push('aSeg ' + D);
          return bad.length === 0 || bad.join(',');
        }],
        ['32: nextS[X0] = X2\'s arc length to the elbow (13.4, 0.45, 4.0); VENT2 joins VENT at (13.0, 6.1, 2.3)', () => {
          const nps = I.DEF_NPS, bad = [];
          // X2's elbow is filleted: the join is the arc point nearest the corner (≤ the fillet's corner offset); VENT's z-run is straight there
          [['X2', [13.4, 0.45, 4.0], 0.6, 0.12], ['VENT', [13.0, 6.1, 2.3], null, 0.03]].forEach(([id, p, sPoly, tol]) => {
            const r = route(id), rt = I.buildRoute(r.pts, I.routeRVis(r, nps)), s = I.joinS(id, p, nps), q = I.routeSample(rt, s).p, d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
            if (!(s > 0.1 && s < rt.length && d < tol && (sPoly == null || (s <= sPoly + 1e-9 && s > sPoly - 0.3)))) bad.push(id + ' s ' + s.toFixed(3) + ' d ' + d.toFixed(3));
          });
          const x0 = route('X0'), x2 = route('X2');
          if (JSON.stringify(x0.pts[x0.pts.length - 1]) !== JSON.stringify([13.4, 0.45, 4.0]) || !x2.pts.some((p, i) => i && dSeg([13.4, 0.45, 4.0], x2.pts[i - 1], p) < 1e-9)) bad.push('X0 does not end on X2');
          return bad.length === 0 || bad.join(',');
        }],
        ['32: both items out — picking at the DS-101 / T-202 screen positions and label occlusion equal v3.3 (1380×700, default overview)', () => {
          const bad = [], cam = camOf(overview({}, 1380, 700)), core = I.rigProxies({});
          if (JSON.stringify(core) !== JSON.stringify(PROXIES_V33)) bad.push('filtered proxy table ≠ v3.3');
          const targets = [[-10.2, 1.6, -1.6], [-10.2, 2.8, -1.6], [-10.2, 0.45, -3.5], [-10.2, 0.62, -2.6], [-10.0, 1.4, 0], [12.5, 3.2, 2.3], [12.5, 5.0, 2.3], [9.6, 3.05, 2.0], [13.0, 0.45, 3.5]];
          targets.forEach(t => { const d = rayTo(cam, t), a = I.pickRay(cam.pos, d, I.rigProxies({}), I.rigValveProxies({})), b = I.pickRay(cam.pos, d, PROXIES_V33, I.VALVE_PROXIES.filter(v => VALVES_V33.indexOf(v[0]) >= 0));
            if (a !== b) bad.push('pick ' + t.join('/') + ' ' + a + '≠' + b); });
          // with the item in, the same rays reach it
          const bo = { desander: true, surge2: true }, pIn = I.pickRay(cam.pos, rayTo(cam, [12.5, 4.8, 2.3]), I.rigProxies(bo), I.rigValveProxies(bo));
          const dIn = I.pickRay(cam.pos, rayTo(cam, [-10.2, 0.45, -3.5]), I.rigProxies(bo), I.rigValveProxies(bo));
          if (pIn !== 'surge2' && pIn !== 'surge') bad.push('T-202 in: pick ' + pIn);
          if (dIn !== 'desander' && dIn !== 'dump:desander') bad.push('DS-101 in: pick ' + dIn);
          I.EQ_IDS.filter(id => !I.OPT[id]).forEach(id => { if (I.occludedFrom(cam.pos, I.ANCHORS[id], id, I.rigProxies({})) !== I.occludedFrom(cam.pos, I.ANCHORS[id], id, PROXIES_V33)) bad.push('occ ' + id); });
          return bad.length === 0 || bad.join('; ');
        }],
        ['32: both items out — overview / Wellhead / Tanks / Process cameras equal v3.3; with the item in its group joins the framing', () => {
          const bad = [], eq = (a, b) => Math.abs(a.r - b.r) < 1e-9 && a.tgt.every((v, i) => Math.abs(v - b.tgt[i]) < 1e-9) && a.th === b.th && a.ph === b.ph;
          if (I.fitPts({}) !== I.FIT_PTS) bad.push('fitPts({}) ≠ FIT_PTS');
          [[1380, 700, INS], [375, 471, {}]].forEach(([w, h, ins]) => {
            Object.keys(VIEW_GROUPS_V33).forEach(name => {
              const vw = I.VIEWS[name], box = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] };
              VIEW_GROUPS_V33[name].forEach(g => { const b = I.EQ_BOX[g]; for (let i = 0; i < 3; i++) { box.min[i] = Math.min(box.min[i], b[0][i]); box.max[i] = Math.max(box.max[i], b[1][i]); } });
              const f = I.fitView(box, vw.az, vw.el, 36, w, h, ins), v33 = { tgt: f.target, r: f.radius * (vw.margin || 1), th: vw.az * Math.PI / 180, ph: (90 - vw.el) * Math.PI / 180 };
              if (!eq(I.viewFor(name, {}, w, h, ins), v33)) bad.push(name + ' ' + w);
            });
            const ov = I.fitView(I.FIT_PTS, -18, 20, 36, w, h, ins);
            if (!eq(I.viewFor('overview', {}, w, h, ins), { tgt: ov.target, r: ov.radius, th: -18 * Math.PI / 180, ph: 70 * Math.PI / 180 })) bad.push('overview ' + w);
          });
          const wIn = I.viewBox('wellhead', { desander: true }), tIn = I.viewBox('tanks', { surge2: true });
          if (!(wIn.min[2] <= I.EQ_BOX.desander[0][2] && tIn.min[2] <= I.EQ_BOX.surge2[0][2] + 1e-9 && I.viewBox('wellhead', {}).min[2] > I.EQ_BOX.desander[0][2])) bad.push('item framing');
          return bad.length === 0 || bad.join(',');
        }],
        ['32: core item out (separator / surge / flare / …) — its ghost stays pickable and occludes; proxy, valve and occlusion tables equal v3.3', () => {
          const bad = [], cam = camOf(overview({}, 1380, 700)), V33V = I.VALVE_PROXIES.filter(v => VALVES_V33.indexOf(v[0]) >= 0);
          const rigs = [{ separator: false }, { surge: false }, { flare: false }, { heater: false, gauge: false, pump: false }, { separator: false, surge: false, flare: false, heater: false, gauge: false, pump: false }];
          const targets = [[5.6, 2.0, 0], [10.2, 3.2, 4.0], [19.5, 5, -4.5], [16.4, 1.6, 4.0], [20.4, 0.6, 6.0], [-1.4, 1.7, 0.3], [9.6, 3.05, 2.0], [13.0, 0.45, 3.5]];
          rigs.forEach(rig => {
            const tag = JSON.stringify(rig);
            if (JSON.stringify(I.rigProxies(rig)) !== JSON.stringify(PROXIES_V33)) bad.push(tag + ' proxies');
            if (JSON.stringify(I.rigValveProxies(rig)) !== JSON.stringify(V33V)) bad.push(tag + ' valves');
            targets.forEach(t => { const d = rayTo(cam, t), a = I.pickRay(cam.pos, d, I.rigProxies(rig), I.rigValveProxies(rig)), b = I.pickRay(cam.pos, d, PROXIES_V33, V33V);
              if (a !== b) bad.push(tag + ' pick ' + t.join('/') + ' ' + a + '≠' + b); });
            I.EQ_IDS.filter(id => !I.OPT[id]).forEach(id => { if (I.occludedFrom(cam.pos, I.ANCHORS[id], id, I.rigProxies(rig)) !== I.occludedFrom(cam.pos, I.ANCHORS[id], id, PROXIES_V33)) bad.push(tag + ' occ ' + id); });
            I.EQ_IDS.filter(id => !I.OPT[id]).forEach(id => { if (!I.optIn(rig, id)) bad.push(tag + ' optIn ' + id); });
          });
          if (I.optIn({}, 'desander') || I.optIn({}, 'surge2') || !I.optIn({ desander: true }, 'desander')) bad.push('optIn optional');
          return bad.length === 0 || bad.join('; ');
        }],
        ['32: every view with every core group out frames as the default rig (finite, radius < 200); the flare view no longer flies to the origin', () => {
          const bad = [], core = {};
          I.RIG_GROUPS.filter(g => !I.OPT[g]).forEach(g => { core[g] = false; });
          [[1380, 700, INS], [375, 471, {}]].concat(PHONE_812).forEach(([w, h, ins]) => {
            Object.keys(I.VIEWS).forEach(name => {
              const a = I.viewFor(name, core, w, h, ins), b = I.viewFor(name, {}, w, h, ins);
              const fin = isFinite(a.r) && a.tgt.every(isFinite) && a.r < 200;
              const eq = Math.abs(a.r - b.r) < 1e-9 && a.tgt.every((v, i) => Math.abs(v - b.tgt[i]) < 1e-9);
              if (!fin || !eq) bad.push(name + ' ' + w + 'x' + h + ' r ' + a.r);
            });
            [['flare', { flare: false }], ['tanks', { gauge: false }], ['tanks', { surge: false, pump: false, gauge: false }], ['separator', { heater: false, separator: false }]].forEach(([name, rig]) => {
              const a = I.viewFor(name, rig, w, h, ins), b = I.viewFor(name, {}, w, h, ins);
              if (!(Math.abs(a.r - b.r) < 1e-9 && a.tgt.every((v, i) => Math.abs(v - b.tgt[i]) < 1e-9))) bad.push(name + ' ' + JSON.stringify(rig));
            });
          });
          // an empty group list falls back to the overview fit set instead of {1e9, -1e9}
          const save = I.VIEWS.flare.groups; I.VIEWS.flare.groups = ['desander'];
          try { const b = I.viewBox('flare', {}); if (b.min[0] > b.max[0] || b !== I.fitPts({})) bad.push('empty box'); } finally { I.VIEWS.flare.groups = save; }
          return bad.length === 0 || bad.join(', ');
        }],
        ['32: tracer allocation per chain is unchanged with both items out (v3.3 rule; DR keeps the remainder); optional chains empty', () => {
          const L = I.routeLenFn(I.DEF_NPS), bad = [];
          // v1.4.0: the main chain runs E2 → E2a (leg A) → E3 → E3o (leg B edges are reached by successor only)
          const OLD = [['E1', 'E2', 'E3', 'E3c', 'E4a', 'E4'], ['G1'], ['VENT'], ['BLK'], ['LW', 'LM'], ['LO', 'LM'], ['X1', 'X2', 'XA'], ['DRA']];
          const len = id => id === 'E2' ? L('D0a') + L('D0b') + L('E2') + L('E2a') : id === 'E3' ? L('E3') + L('E3o') : id === 'LM' ? L('LMa') + L('LMb') : L(id);
          const w = OLD.map((e, c) => e.reduce((a, id) => a + len(id), 0) * (c === 0 ? 1.6 : 1)), tw = w.reduce((a, b) => a + b, 0);
          [700, 1200, 2400, 4000].forEach(nT => {
            let k = 0; const v33 = w.map((x, c) => { const n = c === w.length - 1 ? nT - k : Math.round(nT * x / tw); k += n; return n; });
            const now = I.tracerCounts(nT, I.chainWeights({}, L));
            if (now.slice(0, 8).join() !== v33.join() || now.slice(8).some(n => n !== 0)) bad.push(nT + ': ' + now.join() + ' vs ' + v33.join());
            const both = I.tracerCounts(nT, I.chainWeights({ desander: true, surge2: true }, L));
            if (both.reduce((a, b) => a + b, 0) !== nT || both.slice(8, 13).some(n => n <= 0) || both[13] !== 0) bad.push('both ' + nT + ': ' + both.join());
            // v1.5.0: with the LP flare line on, the VENT chain is empty and the LP chain (VENTL → LP) carries the tank gas
            const lp = I.tracerCounts(nT, I.chainWeights({ lpLine: true }, L));
            if (lp[2] !== 0 || !(lp[13] > 0) || lp.reduce((a, b) => a + b, 0) !== nT) bad.push('lp ' + nT + ': ' + lp.join());
          });
          if (I.chainEdges(0, {}).indexOf('D1') >= 0 || I.chainEdges(0, { desander: true }).indexOf('D1') < 0 || I.CHAIN_DEF[7].id !== 'DR' || I.CHAIN_DEF[8].id !== 'SAND') bad.push('chains');
          return bad.length === 0 || bad.join('; ');
        }],
        ['32: label layout — default overview at 1380×700 with DS-101 and T-202 in hides no equipment chip', () => {
          const bad = [];
          [{ desander: true, surge2: true }, {}, { lpLine: true }, { desander: true, surge2: true, lpLine: true }].forEach(rig => {
            const cam = camOf(overview(rig, 1380, 700)), ids = I.rigEqIds(rig), rects = [], anchors = [];
            ids.forEach((id, i) => { const p = I.project(I.ANCHORS[id], cam, 1380, 700); rects.push({ w: 168, h: 44, prio: 3 + I.EQ_IDS.indexOf(id) * 0.01, pref: I.PREF_SIDE[id], seg: false }); anchors.push({ x: p.x, y: p.y, hide: false }); });
            const obs = I.rigObst(rig).map(o => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
              I.boxCorners(o.box).forEach(c => { const p = I.project(c, cam, 1380, 700); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
              const sx = (x1 - x0) * 0.12, sy = (y1 - y0) * 0.12; return { x0: x0 + sx, x1: x1 - sx, y0: y0 + sy, y1: y1 - sy, on: true }; });
            const out = I.layoutLabels(rects, anchors, { w: 1380, h: 700 }, { top: 98, bottom: 76, left: 0, right: 0, card: null, obs });
            ids.forEach((id, i) => { if (!out[i].vis) bad.push(JSON.stringify(rig) + ' ' + id + ' hidden'); });
            if (I.rigObst(rig).length !== 3 + (rig.surge2 ? 1 : 0) + (rig.lpLine ? 1 : 0)) bad.push(JSON.stringify(rig) + ' obstacles ' + I.rigObst(rig).length);
          });
          return bad.length === 0 || bad.join(',');
        }],
        ['32: framing gate with each optional combination (V-101 ≥ 55 × 170 px at 1380×700; ≥ 22 px tall at 375×471 and on a 375×812 phone: 345×471 page, 375×620 maximised)', () => {
          const bad = [];
          COMBOS.forEach(rig => {
            const a = sizeOf(I.V101_BOX, camOf(overview(rig, 1380, 700)), 1380, 700);
            [[375, 471, {}]].concat(PHONE_812).forEach(([w, h, ins]) => {
              const v = I.viewFor('process', rig, w, h, ins), c = camOf({ az: -10, el: 30, radius: v.r, target: v.tgt });
              const hb = h - (ins.top || 0) - (ins.bottom || 0), b = sizeOf(I.V101_BOX, c, w, h); if (!(b.h >= 22 && hb > 0)) bad.push(JSON.stringify(rig) + ' ' + w + 'x' + h + ' ' + b.h.toFixed(0));
            });
            if (!(a.h >= 55 && a.w >= 170)) bad.push(JSON.stringify(rig) + ' ' + a.h.toFixed(0) + 'x' + a.w.toFixed(0));
            const box = I.fitPts(rig); OPTS.forEach(g => { if (rig[g]) { const b = I.FIT_OPT[g]; if (b[0].some((v, i) => v < box.min[i] - 1e-9) || b[1].some((v, i) => v > box.max[i] + 1e-9)) bad.push('fit box ' + g); } });
          });
          return bad.length === 0 || bad.join(',');
        }],
        ['32: sand colours pass the dark-surface contrast check (≥ 4.5 : 1 on the sky horizon and the pad); imperial units for the new quantities', () => {
          const P = I.PALETTE, cr = (a, b) => { const x = I.luminance(a), y = I.luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
          const bad = ['sandBody', 'sandTracer'].filter(k => !(typeof P[k] === 'string' && cr(P[k], P.skyHorizon) >= 4.5 && cr(P[k], P.pad) >= 4.5));
          const U = I.IMP_UNITS; if (!(U.mass === 'lb' && U.volumeSmall === 'gal' && U.erosionRate === 'mpy' && U.erosionDay === 'mil/d')) bad.push('IMP_UNITS');
          return bad.length === 0 || bad.join(',');
        }],
        ['32: a rig-up change refits the camera only while the user has not moved it', () => {
          const rig = { desander: true, surge2: true }, a = I.rigRefitView(true, rig, 1380, 700, INS, 'overview'), b = I.rigRefitView(false, rig, 1380, 700, INS, 'overview');
          const c = I.viewFor('overview', rig, 1380, 700, INS);
          return (a === null && b && b.r === c.r && b.tgt.join() === c.tgt.join()) || 'refit ' + JSON.stringify([a, b && b.r]);
        }],
        ['32: fakeSnapshot with the optional items matches the equipment contract (checkShape) and normalizes finite; older snapshots → out', () => {
          const bad = [], fin = (o, p) => { for (const k in o) { const v = o[k], q = p + '.' + k; if (typeof v === 'number' && !isFinite(v)) bad.push(q); else if (v && typeof v === 'object') fin(v, q); } };
          const fk = I.fakeSnapshot(9000, { desander: true, surge2: true, flushing: true }), fo = I.fakeSnapshot(9000);
          if (EQ) {
            [['desander', fk.desander], ['sand', fk.sand], ['surge2', fk.surge2], ['nodes.desander', fk.nodes.desander], ['nodes.surge2', fk.nodes.surge2], ['rigup', fk.rigup],
              ['desander', fo.desander], ['surge2', fo.surge2], ['rigup', fo.rigup], ['line', fk.lines.ds_dump], ['line', fk.lines.sep_surge2]]
              .forEach(([n, o]) => { const r = EQ.checkShape(n, o); if (!r.ok) bad.push(n + ': ' + r.errors.slice(0, 2).join('; ')); });
            // nodes: the v3.3.1 ten plus heaterChoke at index 10 (_wts-fu-shapes NODE_IDS)
            if (EQ.LINE_NAMES.join() !== I.LINE_NAMES.join() || EQ.NODE_IDS.concat(['heaterChoke']).join() !== I.NODE_NAMES.join()) bad.push('line / node names');
            // the view builders' helper over 32's own snapshot normalizes too (held dump)
            const fe = I.normalize(EQ.fakeEquipSnapshot(I.fakeSnapshot(500), { desander: true, surge2: true, held: true }), I.makeNorm());
            fin(fe, 'fe'); if (!(fe.rig.desander && fe.rig.surge2 && fe.ds.phase === 'held' && fe.rigSig === '111111110')) bad.push('fakeEquipSnapshot mapping');
          }
          const n = I.normalize(fk, I.makeNorm()); fin(n, 'n');
          if (!(n.rigSig === '111111110' && n.ds.phase === 'flush' && n.ds.open && n.surge2.inRig && n.nodes.desander.Pin > n.nodes.desander.P)) bad.push('mapping');
          const old = I.normalize(Object.assign({}, fo, { rigup: { surge: true, gauge: true } }), I.makeNorm());
          if (old.rig.desander !== false || old.rig.surge2 !== false || old.rigSig !== '111111000') bad.push('older snapshot');
          const str = I.normalize(Object.assign({}, fo, { rigup: { desander: 'yes', surge2: 1 } }), I.makeNorm());
          if (str.rig.desander !== false || str.rig.surge2 !== false) bad.push('non-boolean → in');
          return bad.length === 0 || bad.slice(0, 6).join(' | ');
        }],
        ['32: with both items out the real engine snapshot normalizes to the v3.3 scene state (rig, nodes, tracer edges unchanged)', () => {
          if (!S || !F) return true;
          const s = S.create(F, { seed: 12 }); for (let i = 0; i < 60; i++) s.advance(10);
          const n = I.normalize(s.getState(), I.makeNorm());
          if (!(n.rigSig === '111111000' && n.ds.inRig === false && n.surge2.inRig === false && n.ds.dP === 0)) return 'state ' + n.rigSig;
          if (typeof s.setRigup === 'function' && s.setRigup({ desander: true, surge2: true })) { s.advance(20); const m = I.normalize(s.getState(), I.makeNorm()); if (m.rigSig !== '111111110') return 'in ' + m.rigSig; }
          return true;
        }],
      ];
    })(),
    // ── v1.3.0 (WP-3D, docs/SIM-FOLLOWUP-PLAN.md §8.1, §9.2): CK-102 heater inlet choke, bypass destination, cushion ──
    ...(() => {
      let FU = null; try { FU = require('./tests/_wts-fu-shapes.js'); } catch (e) { FU = null; }
      const INS = { top: 98, bottom: 76, left: 0, right: 0, card: null };
      const PHONE = [[375, 471, {}], [345, 471, { top: 8, bottom: 8, left: 0, right: 0, card: null }], [375, 620, { top: 8, bottom: 8, left: 0, right: 0, card: null }]];
      const camOf = (fv) => { const d = I.camDir(fv.az, fv.el); return { target: fv.target, pos: fv.target.map((t, i) => t + d[i] * fv.radius), fov: 36 }; };
      const sizeOf = (box, cam, w, h) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
        I.boxCorners(box).forEach(c => { const p = I.project(c, cam, w, h); x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); });
        return { w: x1 - x0, h: y1 - y0 }; };
      const route = (id) => I.ROUTES.filter(r => r.id === id)[0];
      const dSeg = (p, a, b) => { const d = [0, 1, 2].map(i => b[i] - a[i]), L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
        const t = L2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L2)) : 0;
        return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1], p[2] - a[2] - t * d[2]); };
      const onPoly = (p, pts, tol) => pts.some((q, i) => i && dSeg(p, pts[i - 1], q) < (tol || 0.02));
      const J = (o) => JSON.stringify(o);
      const fin = (o, p, bad) => { for (const k in o) { const v = o[k], q = p + '.' + k; if (typeof v === 'number' && !isFinite(v)) bad.push(q); else if (v && typeof v === 'object') fin(v, q, bad); } return bad; };
      // the framing-gate combinations of §8.1 (CK-102 bypassed is the CK-102 rig-up: grey is a per-frame state, not a table change)
      const GATE = [['none', {}, 'flare'], ['CK-102', { heaterChoke: true }, 'flare'], ['CK-102 + DS-101', { heaterChoke: true, desander: true }, 'flare'],
        ['CK-102 bypassed', { heaterChoke: true }, 'flare'], ['V-101 out to the line', { separator: false }, 'line']];
      const CLEAR = [[{}, 'flare'], [{ heaterChoke: true }, 'flare'], [{ heaterChoke: true, desander: true }, 'flare'], [{ heaterChoke: true, desander: true, surge2: true }, 'flare'],
        [{ separator: false }, 'flare'], [{ separator: false }, 'line'], [{ separator: false, flare: false }, 'line'], [{ separator: false, flare: false, heaterChoke: true, desander: true, surge2: true }, 'line']];
      return [
        ['32 v1.3.0: CK-102 tables (tag, title, anchor, proxy clear of H-101, focus, halo, fit box); step chips follow WTS_sim.stepFor and the fixture with CK-102 (fallback too)', () => {
          const bad = [];
          if (!(I.OPT.heaterChoke === true && I.OPT_IDS.join() === 'desander,surge2,heaterChoke' && I.TAGS.heaterChoke === 'CK-102' && I.STEP_ORDER.indexOf('heaterChoke') === I.STEP_ORDER.indexOf('choke') + 1)) bad.push('tables');
          const px = I.PROXIES.filter(p => p[0] === 'heaterChoke'), hp = I.PROXIES.filter(p => p[0] === 'heater')[0];
          if (px.length !== 1 || px[0][1][0] + px[0][2][0] / 2 > hp[1][0] - hp[2][0] / 2 - 0.05) bad.push('proxy overlaps H-101');
          if (!(Math.abs(I.ANCHORS.heaterChoke[0] - I.CK2_AT[0]) < 1e-9 && I.ANCHORS.heaterChoke[1] > I.CK2_AT[1] + 0.6)) bad.push('anchor');
          const fb = I.FIT_OPT.heaterChoke, fp = I.FIT_PTS; if (fb[0].some((v, i) => v < fp.min[i]) || fb[1].some((v, i) => v > fp.max[i])) bad.push('CK-102 outside the v3.3 fit set');
          if (FU) FU.STEP_COMBOS.forEach(c => {
            const got = I.stepFor(c.rig); if (J(got) !== J(c.step)) bad.push('stepFor ' + c.name);
            if (S && S.stepFor && J(S.stepFor(c.rig)) !== J(got)) bad.push('engine ' + c.name);
            const keep = G.WTS_sim; try { G.WTS_sim = undefined; if (J(I.stepFor(c.rig)) !== J(c.step)) bad.push('fallback ' + c.name); } finally { G.WTS_sim = keep; }
          });
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.3.0: CK-102 out — proxies, taps, chips, fit set, views, chains, routes and clearance primitives are the v3.3.1 tables; in — CK-102 present and E3c replaced by E3c1 + E3c2', () => {
          const bad = [], L = I.routeLenFn(I.DEF_NPS);
          [{}, { heaterChoke: false }, { heaterChoke: 'yes' }, { heaterChoke: 1 }].forEach(rig => {
            const t = J(rig);
            if (I.rigProxies(rig).some(p => p[0] === 'heaterChoke') || I.rigEqIds(rig).indexOf('heaterChoke') >= 0 || I.fitPts(rig) !== I.FIT_PTS) bad.push(t + ' tables');
            if (J(I.viewBox('separator', rig)) !== J(I.viewBox('separator', {}))) bad.push(t + ' separator view');
            if (I.chainEdges(0, rig).join() !== 'E1,D0a,D0b,E2,E2a,E3,E3o,E3c,E4a,E4') bad.push(t + ' chain ' + I.chainEdges(0, rig).join());
            if (I.ROUTES.some(r => (r.id === 'E3c') !== I.routeBuilt(r, rig) && /^E3c/.test(r.id))) bad.push(t + ' routes');
            if (I.clearancePrims(rig).some(p => /CK-102|PAH-102/.test(p.id) || /^E3c[12]/.test(p.route || ''))) bad.push(t + ' prims');
            if (J(I.tracerCounts(1200, I.chainWeights(rig, L))) !== J(I.tracerCounts(1200, I.chainWeights({}, L)))) bad.push(t + ' tracers');
          });
          const ck = { heaterChoke: true };
          if (!I.rigProxies(ck).some(p => p[0] === 'heaterChoke') || I.rigEqIds(ck).indexOf('heaterChoke') < 0 || I.chainEdges(0, ck).join() !== 'E1,D0a,D0b,E2,E2a,E3,E3o,E3c1,E3c2,E4a,E4') bad.push('in');
          if (I.viewBox('separator', ck).min[0] > I.EQ_BOX.heaterChoke[0][0] || I.viewBox('separator', {}).min[0] <= I.EQ_BOX.heaterChoke[0][0]) bad.push('separator view frames CK-102 only while in');
          const nT = I.tracerCounts(1200, I.chainWeights(ck, L)); if (nT.reduce((a, b) => a + b, 0) !== 1200) bad.push('allocation');
          return bad.length === 0 || bad.join('; ');
        }],
        ['32 v1.3.0: 3D clearance ≥ 0.05 m for none / CK-102 / + DS-101 / all three / V-101 out to the flare and to the line / V-101 + FS-401 out; a planted clash is found', () => {
          const bad = [];
          CLEAR.forEach(([rig, dest]) => { const c = I.clearanceCheck(rig, 0.05, dest); if (c.length) bad.push(J(rig) + ' ' + dest + ' ' + c.slice(0, 3).map(x => x.a + '~' + x.b + ' ' + x.gap).join(', ')); });
          const P = I.clearancePrims({ heaterChoke: true });
          ['CK-102 body', 'CK-102 bonnet', 'CK-102 handwheel', 'PAH-102 switch', 'PAH-102 plate'].forEach(id => { if (!P.some(p => p.id === id && p.isNew)) bad.push('missing ' + id); });
          const ring = P.filter(p => p.id === 'H-101 end ring W')[0], body = P.filter(p => p.id === 'CK-102 body')[0];
          if (!ring || !body || I.primGap(body, ring) < 0.05) bad.push('body / end ring');
          const PL = I.clearancePrims({ separator: false }, 'line');
          ['PSHH-104', 'NRV-501', 'XV-501'].forEach(id => { if (!PL.some(p => p.id === id)) bad.push('missing ' + id); });
          if (I.clearancePrims({ separator: false }, 'flare').some(p => /NRV-501|XV-501/.test(p.id))) bad.push('tie-in valves with dest flare');
          const sav = I.PROPS.length;
          try {
            I.PROPS.push(['probe', [-3.3, 1.7, 0.2], [-3.2, 1.8, 0.3]]); if (!I.clearanceCheck({ heaterChoke: true }, 0.05).some(x => x.b === 'probe')) bad.push('CK-102 probe not found');
            I.PROPS.length = sav; I.PROPS.push(['probe', [17.1, 0.9, -3.0], [17.3, 1.1, -2.9]]); if (!I.clearanceCheck({ separator: false }, 0.05, 'line').some(x => x.b === 'probe')) bad.push('spool probe not found');
          } finally { I.PROPS.length = sav; }
          return bad.length === 0 || bad.join(' | ');
        }],
        ['32 v1.3.0: E3c1 / E3c2 end on the tee, the CK-102 body faces (nozzles) and the coil inlet; the line spool starts on E4 and runs into the export spool; tag points sit on their lines', () => {
          const bad = [], e3c = route('E3c'), a = route('E3c1'), b = route('E3c2'), N = I.NOZZLES.heaterChoke;
          if (!(a && b && a.rig === 'heaterChoke' && b.rig === 'heaterChoke' && e3c.unless === 'heaterChoke' && I.NEW_ROUTES.indexOf('E3c1') >= 0 && I.NEW_ROUTES.indexOf('E3c2') >= 0)) return 'routes';
          if (!I.TEES.some(t => Math.hypot(t[0] - a.pts[0][0], t[1] - a.pts[0][1], t[2] - a.pts[0][2]) < 1e-9)) bad.push('E3c1 start not on the tee');
          if (J(a.pts[a.pts.length - 1]) !== J(N[0]) || J(b.pts[0]) !== J(N[1])) bad.push('body faces');
          if (J(b.pts[b.pts.length - 1]) !== J(e3c.pts[e3c.pts.length - 1])) bad.push('coil inlet');
          [N[0], N[1], I.CK2_AT].forEach(p => { if (!onPoly(p, e3c.pts, 1e-9)) bad.push('off the v3.3.1 inlet leg ' + J(p)); });
          if (a.aSeg !== 2 || b.aSeg !== 2 || a.line !== 'choke_heater' || b.line !== 'choke_heater') bad.push('segment');
          if (Math.abs(N[1][0] - N[0][0] - I.CK2_BODY[0]) > 1e-9) bad.push('body length');
          const sp = I.LINE_SPOOL, e4 = route('E4'), ex = I.BYPASS_SPOOLS.flare;
          if (!onPoly(sp[0], e4.pts)) bad.push('line spool start');
          if (J(sp[0]) !== J(I.BYPASS_SPOOLS.separator[0]) || !onPoly(ex[ex.length - 1], sp) || !onPoly(ex[1], sp)) bad.push('line spool vs export spool');
          if (!onPoly(I.TAG_PTS.pah102, a.pts) || !onPoly(I.TAG_PTS.pshh104, sp) || !onPoly(I.TAG_PTS.pshh104, I.BYPASS_SPOOLS.separator) ||
            !onPoly(I.TAG_PTS.nrv501, sp) || !onPoly(I.TAG_PTS.xv501, sp) || !onPoly(I.TAG_PTS.nrv501, ex)) bad.push('tag points');
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.3.0: framing gate — none / CK-102 / CK-102 + DS-101 / CK-102 bypassed / V-101 out to the line: V-101 ≥ 55 × 170 px at 1380×700, ≥ 22 px at 375×471 and on the phone (345×471, 375×620); CK-102 in frame', () => {
          const bad = [], OV = I.VIEWS.overview;
          GATE.forEach(([name, rig]) => {
            const fv = I.fitView(I.fitPts(rig), OV.az, OV.el, 36, 1380, 700, INS), cam = camOf(fv), a = sizeOf(I.V101_BOX, cam, 1380, 700);
            if (!(a.h >= 55 && a.w >= 170)) bad.push(name + ' 1380 ' + a.h.toFixed(0) + 'x' + a.w.toFixed(0));
            const pr = I.project(I.ANCHORS.heaterChoke, cam, 1380, 700); if (rig.heaterChoke && !(pr.x > 0 && pr.x < 1380 && pr.y > INS.top && pr.y < 700 - INS.bottom)) bad.push(name + ' CK-102 off screen');
            PHONE.forEach(([w, h, ins]) => {
              const v = I.viewFor('process', rig, w, h, ins), b = sizeOf(I.V101_BOX, camOf({ az: -10, el: 30, radius: v.r, target: v.tgt }), w, h);
              if (!(b.h >= 22 && isFinite(v.r))) bad.push(name + ' ' + w + 'x' + h + ' ' + b.h.toFixed(0));
              const s = I.viewFor('separator', rig, w, h, ins); if (!(isFinite(s.r) && s.r < 60)) bad.push(name + ' separator view ' + w);
            });
          });
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.3.0: scene key — rigSig (9) + the destination only with V-101 out; a destination change with V-101 in, a heater bypass or a CK-102 pinch never rebuilds', () => {
          const bad = [], norm = (o, base) => I.normalize(FU ? FU.fakeFuSnapshot(base || I.fakeSnapshot(60), o) : I.fakeSnapshot(60, o), I.makeNorm());
          if (I.rigKeyOf({}, 'line') !== '111111000' || I.rigKeyOf({ separator: false }, 'line') !== '101111000|line' || I.rigKeyOf({ separator: false }, 'flare') !== '101111000|flare') bad.push('rigKeyOf');
          if (!FU) return bad.length === 0 || bad.join(', ');
          const k = (o) => norm(o).rigKey;
          if (k({}) !== '111111000' || k({ dest: 'line', P: 300 }) !== '111111000') bad.push('V-101 in: destination ignored ' + k({ dest: 'line' }));
          if (k({ sepOut: true }) !== '101111000|flare' || k({ sepOut: true, dest: 'line', P: 300 }) !== '101111000|line' || k({ sepOut: true, dest: 'line', P: 50 }) !== '101111000|line') bad.push('V-101 out');
          if (k({ sepOut: true, dest: 'line', flareOut: true }) !== '101110000|line') bad.push('FS-401 out ' + k({ sepOut: true, dest: 'line', flareOut: true }));
          if (k({ ck2: true }) !== '111111001' || k({ ck2: true, bypassed: true }) !== k({ ck2: true })) bad.push('CK-102 / bypassed');
          const nb = norm({ ck2: true, bypassed: true }), byp = I.normalize(I.fakeSnapshot(60, { heaterChoke: true, bypass: true }), I.makeNorm());
          if (!(nb.ck2.bypassed && !nb.ck2.active && byp.ck2.bypassed && byp.rigKey === '111111001')) bad.push('bypassed state');
          const ho = I.normalize(Object.assign(I.fakeSnapshot(60, { heaterChoke: true }), {}), I.makeNorm()); ho.rig.heater = false;
          if (I.rigKeyOf(ho.rig, 'flare') === ho.rigKey) bad.push('H-101 out moves the key');
          const src = fs.readFileSync(path.join(ROOT, '32-wts-3d.js'), 'utf8');
          if (!/N\.rigKey !== S\.rigKey\) rebuildTier\(tier\)/.test(src) || !/buildScene\(F, renderer, t, env, N\.rig, N\.sepBy\.dest\)/.test(src)) bad.push('frame loop does not compare the key');
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.3.0: CK-102 look — greyed while bypassed with H-101 (heater bypass or H-101 out), frost only in line with its outlet in the hydrate region, handwheel follows bean2; nothing while out', () => {
          if (!FU) return true;
          const bad = [], look = (o, mut) => { const s = FU.fakeFuSnapshot(I.fakeSnapshot(60), o); if (mut) mut(s); return I.ck2Look(I.normalize(s, I.makeNorm())); };
          if (look({}) !== null || I.ck2Look(I.makeNorm()) !== null) bad.push('out');
          const a = look({ ck2: true }), b = look({ ck2: true, bypassed: true }), c = look({ ck2: true }, s => { s.nodes.heaterChoke.hyd = true; });
          const d = look({ ck2: true, bypassed: true }, s => { s.nodes.heaterChoke.hyd = true; }), e = look({ ck2: true }, s => { s.rigup.heater = false; });
          const f = look({ ck2: true }, s => { s.inputs.bypass = true; s.nodes.heaterChoke.bypassed = false; });
          if (!(a && a.grey === 0 && a.frost === 0 && Math.abs(a.wheel - 48 / 64 * 6 * Math.PI) < 1e-9)) bad.push('in line ' + J(a));
          if (!(b && b.grey === 1 && d.frost === 0)) bad.push('bypassed ' + J(b) + J(d));
          if (!(c && c.frost === 1 && c.grey === 0)) bad.push('frost ' + J(c));
          if (!(e && e.grey === 1 && f && f.grey === 1)) bad.push('H-101 out / heater bypass ' + J(e) + J(f));
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.3.0: cushion — no geometry; the multiphase stream colour follows the unload (cushion water + gas, formation liquids at breakthrough), the inputs otherwise', () => {
          const bad = [], n0 = I.normalize(I.fakeSnapshot(60), I.makeNorm()), r0 = I.streamRates(n0);
          if (!(r0.g === n0.inp.Qg && r0.o === n0.inp.Qo && r0.w === n0.inp.Qw && n0.cush.on === false)) bad.push('off ' + J(r0));
          const nu = I.normalize(I.fakeSnapshot(60, { cushion: 'unloading' }), I.makeNorm()), ru = I.streamRates(nu);
          if (!(nu.cush.on && ru.o === 0 && ru.w === 1500 && ru.g === nu.inp.Qg * nu.f && ru.g > 0)) bad.push('unloading ' + J(ru));
          // V-101 out to the production line: the flare meter reads 0, the stream colour still carries the well gas (same basis)
          const nl = I.normalize(I.fakeSnapshot(600, { cushion: 'unloading', sepOut: true, dest: 'line' }), I.makeNorm()), rl = I.streamRates(nl);
          if (!(nl.rates.gas_mmscfd === 0 && nl.sepBy.dest === 'line' && rl.g === nl.inp.Qg * nl.f && rl.g > 0 && rl.w === 1500 && rl.o === 0)) bad.push('line ' + J(rl));
          const nf = I.normalize(I.fakeSnapshot(600, { cushion: 'unloading', sepOut: true, dest: 'flare' }), I.makeNorm()), rf = I.streamRates(nf);
          if (rf.g !== rl.g) bad.push('line vs flare gas ' + rl.g + ' / ' + rf.g);
          const nt = I.normalize(I.fakeSnapshot(60, { cushion: 'tail', flowFrac: 0.5 }), I.makeNorm()), rt = I.streamRates(nt);
          if (!(rt.o === nt.inp.Qo * 0.5 && rt.w === nt.inp.Qw * 0.5 + nt.cush.q && rt.g === nt.inp.Qg * 0.5)) bad.push('tail ' + J(rt));
          const ns = I.normalize(I.fakeSnapshot(60, { cushion: 'stalled' }), I.makeNorm()), rs = I.streamRates(ns);
          if (!(rs.g === ns.inp.Qg && rs.w === ns.inp.Qw)) bad.push('stalled (no flow: inputs) ' + J(rs));
          const up = I.phaseFractions(ru.g, ru.o, ru.w, 3000, 180); if (!(up.w > up.o && up.o === 0)) bad.push('fractions ' + J(up));
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.3.0: V-101 out to the production line — the flame stays off and the FS-401 chip reads PILOT, whatever the flare node says; the flare destination keeps the flame', () => {
          const bad = [], st = I.fakeSnapshot(600, { sepOut: true, dest: 'line' }); st.nodes.flare.qMMscfd = 9.85;
          const nl = I.normalize(st, I.makeNorm()); if (!(I.flareQ(nl) === 0 && I.flameLength(I.flareQ(nl)) === 0)) bad.push('line ' + I.flareQ(nl));
          const nf = I.normalize(I.fakeSnapshot(600, { sepOut: true, dest: 'flare' }), I.makeNorm()); if (!(I.flareQ(nf) > 5 && I.flameLength(I.flareQ(nf)) > 1.5)) bad.push('flare ' + I.flareQ(nf));
          const n0 = I.normalize(I.fakeSnapshot(600), I.makeNorm()); if (I.flareQ(n0) !== n0.nodes.flare.qMMscfd) bad.push('default');
          const SRC32 = fs.readFileSync(path.join(ROOT, '32-wts-3d.js'), 'utf8');
          if (!/q = flareQ\(N\)/.test(SRC32) || !/flareQ\(n\) < 0\.01 \? 'PILOT'/.test(SRC32)) bad.push('flame / chip not on flareQ');
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.3.0: fakeSnapshot carries the follow-up contract (nodes.heaterChoke / sepBy / cushion, strict) for every option; fakeFuSnapshot over it normalizes finite with the line-up it asks for', () => {
          if (!FU) return true;
          const bad = [];
          [{}, { heaterChoke: true }, { heaterChoke: true, bypass: true }, { heaterChoke: true, pos: 'midcoil' }, { sepOut: true }, { sepOut: true, dest: 'line', P: 300, flareOut: true },
            { cushion: 'unloading' }, { cushion: 'breakthrough', sepOut: true, dest: 'line' }].forEach(o => {
            const s = I.fakeSnapshot(3600, o), t = J(o);
            [['nodes.heaterChoke', s.nodes.heaterChoke], ['sepBy', s.sepBy], ['cushion', s.cushion]].forEach(([n, v]) => { const r = FU.checkShape(n, v, { strict: true }); if (!r.ok) bad.push(t + ' ' + n + ': ' + r.errors.slice(0, 2).join('; ')); });
            if (s.rigup.sig !== FU.RIG_KEYS.map(k => s.rigup[k] ? '1' : '0').join('') || J(s.rigup.extras) !== J(FU.RIG_OPTIONAL.filter(k => s.rigup[k] === true))) bad.push(t + ' sig / extras');
            FU.SNAP_CUM_NEW.forEach(k => { if (typeof s.cum[k] !== 'number') bad.push(t + ' cum.' + k); });
            if (fin(I.normalize(s, I.makeNorm()), 'n', []).length) bad.push(t + ' not finite');
          });
          const ck = I.fakeSnapshot(60, { heaterChoke: true });
          if (!(ck.nodes.heaterChoke.Pin > ck.nodes.heaterChoke.P && ck.nodes.choke.P > ck.nodes.heaterChoke.Pin && ck.segs[2].Pout === ck.nodes.heaterChoke.Pin)) bad.push('CK-102 pressures (CK-101 → Pm → H-101)');
          [{ ck2: true }, { ck2: true, bypassed: true }, { ck2: true, pos: 'midcoil' }, { sepOut: true, dest: 'line', P: 300, flareOut: true, cushion: 'tail' }].forEach(o => {
            const n = I.normalize(FU.fakeFuSnapshot(I.fakeSnapshot(500), o), I.makeNorm()), t = J(o);
            if (fin(n, 'n', []).length) bad.push(t + ' fu not finite');
            if (o.ck2 && !(n.ck2.inRig && n.ck2.bypassed === !!o.bypassed && n.ck2.pos === (o.pos || 'inlet'))) bad.push(t + ' ck2 ' + J(n.ck2));
            if (o.sepOut && !(n.sepBy.dest === 'line' && n.sepBy.P === 300 && n.sepBy.vent && n.rig.flare === false && n.cush.phase === 'tail')) bad.push(t + ' sepBy ' + J(n.sepBy));
          });
          return bad.length === 0 || bad.slice(0, 6).join(' | ');
        }],
        ['32 v1.3.0: the real engine (1.5.0) — CK-102 in the rig-up normalizes to the CK-102 scene, the heater bypass greys it, V-101 out with the production line keys the line spool', () => {
          if (!S || !F || typeof S.create !== 'function') return true;
          const s = S.create(F, { seed: 13 }); s.advance(60);
          const bad = [], nrm = () => I.normalize(s.getState(), I.makeNorm());
          // 4.1 (C12): the LP flare line is on by default (lp.on with T-201 in) → the scene key ends in '|lp'
          if (nrm().rigKey !== '111111000|lp' || nrm().ck2.inRig) bad.push('default ' + nrm().rigKey);
          if (!s.setRigup({ heaterChoke: true })) return 'setRigup heaterChoke refused';
          s.advance(20); let n = nrm();
          if (!(n.rigSig === '111111001' && n.ck2.inRig && !n.ck2.bypassed && I.ck2Look(n) && I.ck2Look(n).grey === 0)) bad.push('in ' + n.rigSig + ' ' + J(n.ck2));
          if (typeof s.setHostInput === 'function') { /* host inputs go through the page; the snapshot heater bypass is enough here */ }
          const st = s.getState(); st.inputs.bypass = true; const nb = I.normalize(st, I.makeNorm());
          if (!(nb.ck2.bypassed && I.ck2Look(nb).grey === 1 && nb.rigKey === n.rigKey)) bad.push('heater bypass');
          s.setRigup({ separator: false }); if (typeof s.setConfig === 'function') s.setConfig({ sep: { bypass: { dest: 'line', P_psig: 300 } } }); s.advance(20); n = nrm();
          if (!(n.rigKey === '101111001|line|lp' && n.sepBy.dest === 'line' && n.sepBy.P === 300)) bad.push('line ' + n.rigKey);
          if (!(I.flareQ(n) === 0 && I.flameLength(I.flareQ(n)) === 0)) bad.push('line: flame on ' + I.flareQ(n));
          s.setRigup({ flare: false }); s.advance(10); n = nrm();
          if (!(n.rigKey === '101110001|line|lp' && n.sepBy.vent)) bad.push('FS-401 out ' + n.rigKey);
          if (typeof s.setConfig === 'function') { s.setConfig({ sep: { bypass: { dest: 'flare' } } }); s.advance(10); n = nrm(); if (n.rigKey !== '101111001|flare|lp') bad.push('back to flare ' + n.rigKey); }
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.3.0 source: CK-102 built only while in (own materials, frost uniform, wheel), tracers E3 → E3c1 → E3c2 while in, the V-101 spool by destination with PSHH-104 / NRV-501 / XV-501 plates', () => {
          const src = stripComments(stripSelfTest(fs.readFileSync(path.join(ROOT, '32-wts-3d.js'), 'utf8')) || ''), bad = [];
          [[/if \(IN\.heaterChoke\) \{\s*beginGrp\('heaterChoke'\)/, 'group only while in'], [/frostMat\(frostU2\)/, 'own frost uniform'],
            [/S\.dyn\.heaterChoke = \{ wheel:hw/, 'dyn'], [/tr\.nextE\[I\.E3o\] = byp \? I\.E3b : \(ck2B \? I\.E3c1 : I\.E3c\)/, 'tracer successor'],
            [/tr\.nextE\[I\.E3c1\] = I\.E3c2; tr\.nextE\[I\.E3c2\] = I\.E4a/, 'E3c1 → E3c2 → E4a'], [/g === 'separator' && S\.sepDest === 'line' \? LINE_SPOOL/, 'line spool'],
            [/pswitch\('PSHH-104'/, 'PSHH-104'], [/tagPlate\('NRV-501'/, 'NRV-501'], [/tagPlate\('XV-501'/, 'XV-501'], [/pswitch\('PAH-102'/, 'PAH-102'],
            [/case 'heaterChoke':/, 'chip'], [/'bypassed with H-101'/, 'bypassed text'], [/HEATER CHOKE \(BETWEEN PASSES\)/, 'midcoil label (D10 fallback)']].forEach(([re, n]) => { if (!re.test(src)) bad.push(n); });
          if (/\b(let|const)\s/.test(src) || /=>/.test(src) || /\?\?|\?\./.test(src)) bad.push('ES5 style');
          return bad.length === 0 || bad.join(', ');
        }],
      ];
    })(),
    // ── v1.5.0 (4.1): CK-101 as the GA drawing plan (chokes in the corners, a gate per side, 45° unions) ──
    ...(() => {
      const J = x => JSON.stringify(x), route = id => I.ROUTES.filter(r => r.id === id)[0], M = I.CK_M;
      const INS = { top: 98, bottom: 76, left: 0, right: 0, card: null };
      const camOf = (fv) => { const d = I.camDir(fv.az, fv.el); return { target: fv.target, pos: fv.target.map((t, i) => t + d[i] * fv.radius), fov: 36 }; };
      const rayTo = (cam, p) => { const d = p.map((v, i) => v - cam.pos[i]), L = Math.hypot(d[0], d[1], d[2]); return d.map(v => v / L); };
      const inBox = (p, b, e) => [0, 1, 2].every(i => Math.abs(p[i] - b[1][i]) <= b[2][i] / 2 + (e || 0));
      const unit = (a, b) => { const d = [0, 1, 2].map(i => b[i] - a[i]), L = Math.hypot(d[0], d[1], d[2]); return d.map(v => v / L); };
      // frozen v1.4.0 buildRoute (90° fillets only) — reference for the byte identity of every orthogonal route
      const v3 = { sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sc: (a, k) => [a[0] * k, a[1] * k, a[2] * k],
        len: a => Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]), dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
        cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]] };
      v3.norm = a => { const l = v3.len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
      const anyPerp = d => { const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; return v3.norm(v3.sub(up, v3.sc(d, v3.dot(up, d)))); };
      const rotAxis = (v, k, a) => { const c = Math.cos(a), s = Math.sin(a), kv = v3.cross(k, v), kd = v3.dot(k, v);
        return [v[0] * c + kv[0] * s + k[0] * kd * (1 - c), v[1] * c + kv[1] * s + k[1] * kd * (1 - c), v[2] * c + kv[2] * s + k[2] * kd * (1 - c)]; };
      const buildRouteV140 = (pts, rVis, opts) => {
        const prims = [], n = pts.length; let len = 0;
        if (n < 2) return { prims, length: 0, rVis };
        const rbMax = (opts && opts.rb != null) ? opts.rb : 3 * rVis;
        let cur = pts[0].slice(), nrm = null;
        for (let k = 1; k < n; k++) {
          const p = pts[k], dIn = v3.norm(v3.sub(p, pts[k - 1])), legIn = v3.len(v3.sub(p, pts[k - 1]));
          let hasCorner = false, rb = 0, dOut = null;
          if (k < n - 1) { dOut = v3.norm(v3.sub(pts[k + 1], p)); const legOut = v3.len(v3.sub(pts[k + 1], p));
            if (Math.abs(v3.dot(dIn, dOut)) < 0.999 && legIn > 1e-6 && legOut > 1e-6) { hasCorner = true; rb = Math.min(rbMax, 0.45 * Math.min(legIn, legOut)); } }
          const s = hasCorner ? v3.sub(p, v3.sc(dIn, rb)) : p.slice(), L = v3.len(v3.sub(s, cur));
          if (!nrm) nrm = anyPerp(dIn);
          if (L > 1e-6) { prims.push({ type: 'L', a: cur.slice(), b: s.slice(), len: L, dir: dIn, n0: nrm.slice(), s0: len }); len += L; }
          if (hasCorner) { const c = v3.add(s, v3.sc(dOut, rb)), u = v3.norm(v3.sub(s, c)), axis = v3.norm(v3.cross(dIn, dOut)), al = rb * Math.PI / 2;
            prims.push({ type: 'A', c, u, v: dIn, R: rb, ang: Math.PI / 2, len: al, n0: nrm.slice(), axis, dIn, dOut, s0: len });
            len += al; nrm = rotAxis(nrm, axis, Math.PI / 2); cur = v3.add(p, v3.sc(dOut, rb)); } else cur = s;
        }
        return { prims, length: len, rVis };
      };
      const ckBoxes = id => I.VALVE_PROXIES.filter(v => v[0] === id);
      return [
        ['32 v1.5.0 (a): CK-101 GA plan — inlet tee front-left, outlet tee back-right, 45° unions on E2 / E3o, four straight legs, chokes in the other corners, a gate at each side midpoint', () => {
          const bad = [], first = id => route(id).pts[0], last = id => route(id).pts[route(id).pts.length - 1];
          if (!(M && M.xW < M.xE && M.zF > 0 && M.zB < 0)) return 'CK_M ' + J(M);
          const e2 = route('E2').pts, e3o = route('E3o').pts, dg = M.dg;
          const dl = unit(e2[e2.length - 2], e2[e2.length - 1]), ll = Math.hypot(...v3.sub(e2[e2.length - 1], e2[e2.length - 2]));
          if (!(dl.every((v, i) => Math.abs(v - dg[i]) < 1e-9) && ll >= 0.8)) bad.push('E2 last run ' + J(dl) + ' ' + ll);
          if (J(last('E2')) !== J([M.xW, M.y, M.zF])) bad.push('E2 end');
          const d0 = unit(e3o[0], e3o[1]); if (!d0.every((v, i) => Math.abs(v - dg[i]) < 1e-9) || J(first('E3o')) !== J([M.xE, M.y, M.zB]) || J(last('E3o')) !== J([-4.3, 1.2, 0])) bad.push('E3o');
          const runs = { E2a: [[1, 0, 0], 'z', M.zF], E3: [[0, 0, -1], 'x', M.xE], E2b: [[0, 0, -1], 'x', M.xW], E3f: [[1, 0, 0], 'z', M.zB] };
          Object.keys(runs).forEach(id => { const r = route(id), [d, ax, v] = runs[id], u = unit(r.pts[0], r.pts[1]), k = ax === 'x' ? 0 : 2;
            if (!(r.pts.length === 2 && u.every((q, i) => Math.abs(q - d[i]) < 1e-12) && r.pts.every(p => p[k] === v && p[1] === M.y))) bad.push('leg ' + id); });
          if (J(last('E2a')) !== J([M.legs.adj.c[0], M.y, M.legs.adj.c[1]]) || J(last('E2b')) !== J([M.legs.fixed.c[0], M.y, M.legs.fixed.c[1]])) bad.push('choke corners');
          if (J(I.CK_JOINTS) !== J([[M.xW, M.y, M.zF], [M.xE, M.y, M.zB], [M.xE, M.y, M.zF], [M.xW, M.y, M.zB]])) bad.push('CK_JOINTS');
          // the adjustable choke is the front-right corner (owner decision 4), the positive one the back-left
          if (!(M.legs.adj.c[0] === M.xE && M.legs.adj.c[1] === M.zF && M.legs.fixed.c[0] === M.xW && M.legs.fixed.c[1] === M.zB)) bad.push('leg corners');
          const gates = [].concat(M.legs.adj.gates, M.legs.fixed.gates), mid = (a, b) => (a + b) / 2;
          const want = [[mid(M.xW, M.xE), M.zF, 'x'], [M.xE, mid(M.zF, M.zB), 'z'], [M.xW, mid(M.zF, M.zB), 'z'], [mid(M.xW, M.xE), M.zB, 'x']];
          if (J(gates) !== J(want)) bad.push('gates ' + J(gates));
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.5.0 (b): CK-101 pick boxes — two per leg, disjoint, each leg\'s gates and choke inside its own boxes only, tees outside; rays from the Wellhead & Choke and overview cameras pick the right leg and the tee picks the card', () => {
          const bad = [], A = ckBoxes('ckleg:adj'), B = ckBoxes('ckleg:fixed'), all = A.concat(B);
          if (A.length !== 2 || B.length !== 2) return 'box count ' + A.length + '/' + B.length;
          const pt = (x, z) => [x, 1.2, z], gOf = L => L.gates.map(g => pt(g[0], g[1])).concat([pt(L.c[0], L.c[1])]);
          gOf(M.legs.adj).forEach(p => { if (!A.some(b => inBox(p, b)) || B.some(b => inBox(p, b))) bad.push('adj part ' + J(p)); });
          gOf(M.legs.fixed).forEach(p => { if (!B.some(b => inBox(p, b)) || A.some(b => inBox(p, b))) bad.push('fixed part ' + J(p)); });
          [pt(M.xW, M.zF), pt(M.xE, M.zB)].forEach(p => { if (all.some(b => inBox(p, b))) bad.push('tee inside a leg box ' + J(p)); });
          for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if ([0, 1, 2].every(k => Math.abs(all[i][1][k] - all[j][1][k]) < (all[i][2][k] + all[j][2][k]) / 2)) bad.push('overlap ' + i + '/' + j);
          const wv = I.viewFor('wellhead', {}, 1380, 700, INS), WH = I.VIEWS.wellhead, OV = I.VIEWS.overview;
          const cams = { wellhead: camOf({ az: WH.az, el: WH.el, radius: wv.r, target: wv.tgt }), overview: camOf(I.fitView(I.fitPts({}), OV.az, OV.el, 36, 1380, 700, INS)) };
          const P = I.rigProxies({}), V = I.rigValveProxies({});
          Object.keys(cams).forEach(cn => { const cam = cams[cn];
            [[[-7.05, 1.72, 0.75], 'ckleg:adj'], [[-6.3, 1.72, 0], 'ckleg:adj'], [[-6.3, 1.9, 0.75], 'ckleg:adj'],
              [[-7.8, 1.72, 0], 'ckleg:fixed'], [[-7.05, 1.72, -0.75], 'ckleg:fixed'], [[-7.8, 1.6, -0.75], 'ckleg:fixed'],
              [[M.xW, 1.2, M.zF], 'choke']].forEach(([p, want]) => { const got = I.pickRay(cam.pos, rayTo(cam, p), P, V); if (got !== want) bad.push(cn + ' ' + J(p) + ' → ' + got); }); });
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.5.0 (c): buildRoute general fillets — every orthogonal route is byte-identical to v1.4.0; E2 / E3o (45° unions) are continuous, arcs end on dOut, lengths add up', () => {
          const bad = [], nps = I.DEF_NPS;
          I.ROUTES.forEach(r => { if (r.id === 'E2' || r.id === 'E3o') return; const rv = I.routeRVis(r, nps), o = r.rb != null ? { rb: r.rb } : null;
            if (J(I.buildRoute(r.pts, rv, o)) !== J(buildRouteV140(r.pts, rv, o))) bad.push('identity ' + r.id); });
          [I.PSV_ROUTE, I.LINE_SPOOL].concat(Object.keys(I.BYPASS_SPOOLS).map(k => I.BYPASS_SPOOLS[k])).forEach((pts, i) => { if (J(I.buildRoute(pts, 0.1)) !== J(buildRouteV140(pts, 0.1))) bad.push('identity spool ' + i); });
          ['E2', 'E3o'].forEach(id => {
            const r = route(id), rt = I.buildRoute(r.pts, I.routeRVis(r, nps), { rb: r.rb });
            let prev = null, jump = 0, tdot = 1;
            for (let s = 0; s <= rt.length; s += 0.01) { const q = I.routeSample(rt, s, { p: [0, 0, 0], t: [1, 0, 0] }), c = { p: q.p.slice(), t: q.t.slice() };
              if (prev) { jump = Math.max(jump, Math.hypot(...v3.sub(c.p, prev.p))); tdot = Math.min(tdot, v3.dot(c.t, prev.t)); } prev = c; }
            if (jump > 0.015 || tdot < 0.99) bad.push(id + ' continuity ' + jump.toFixed(4) + ' / ' + tdot.toFixed(4));
            let sumLeg = 0, sumT = 0, sumArc = 0;
            for (let k = 1; k < r.pts.length; k++) sumLeg += v3.len(v3.sub(r.pts[k], r.pts[k - 1]));
            rt.prims.filter(p => p.type === 'A').forEach(a => {
              const end = [0, 1, 2].map(j => -a.u[j] * Math.sin(a.ang) + a.v[j] * Math.cos(a.ang));
              if (!end.every((v, j) => Math.abs(v - a.dOut[j]) < 1e-9)) bad.push(id + ' arc end tangent');
              sumT += 2 * a.R * Math.tan(a.ang / 2); sumArc += a.R * a.ang;
            });
            if (Math.abs(rt.length - (sumLeg - sumT + sumArc)) > 1e-9) bad.push(id + ' length ' + rt.length + ' vs ' + (sumLeg - sumT + sumArc));
            if (!rt.prims.some(p => p.type === 'A' && Math.abs(p.ang - Math.PI / 4) < 1e-9)) bad.push(id + ' no 45° arc');
            const e = I.routeSample(rt, rt.length).p, w = r.pts[r.pts.length - 1]; if (Math.hypot(...v3.sub(e, w)) > 1e-9) bad.push(id + ' end point');
          });
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.5.0 (d): CK-101 internal clearance — every manifold pipe keeps ≥ 0.05 m from the CK-101 tees / chokes it does not end in, E2 / E3o clear the skid; a planted probe on the E2 diagonal is found', () => {
          const bad = [], ids = ['E2', 'E2a', 'E2b', 'E3', 'E3f', 'E3o'];
          const boxes = I.PROPS.filter(p => /^CK-101|choke skid/.test(p[0])).map(p => ({ id: p[0], k: 'box', min: p[1], max: p[2] }));
          if (boxes.length !== 5) return 'PROPS rows ' + boxes.map(b => b.id).join();
          const inside = (p, b) => [0, 1, 2].every(i => p[i] >= b.min[i] - 0.01 && p[i] <= b.max[i] + 0.01);
          const check = (bx) => { const out = [];
            ids.forEach(id => { const r = route(id), rv = I.routeRVis(r, I.DEF_NPS), ends = [r.pts[0], r.pts[r.pts.length - 1]];
              bx.forEach(b => { if (ends.some(p => inside(p, b))) return;
                for (let i = 0; i < r.pts.length - 1; i++) { const g = I.primGap({ k: 'cap', a: r.pts[i], b: r.pts[i + 1], r: rv }, b); if (g < 0.05) { out.push(id + '~' + b.id + ' ' + g.toFixed(3)); break; } } }); });
            return out; };
          const c = check(boxes); if (c.length) bad.push(c.join(', '));
          const probe = { id: 'probe', k: 'box', min: [-8.15, 1.15, 1.05], max: [-8.05, 1.25, 1.15] };
          if (!check(boxes.concat([probe])).some(x => /probe/.test(x))) bad.push('probe on the E2 diagonal not found');
          return bad.length === 0 || bad.join(' | ');
        }],
        ['32 v1.5.0 (e): clearance stays clean around the new CK-101 for DS-101 / CK-102 combinations', () => {
          const bad = [];
          [{ desander: true }, { heaterChoke: true }, { desander: true, heaterChoke: true }].forEach(rig => { const c = I.clearanceCheck(rig, 0.05); if (c.length) bad.push(J(rig) + ' ' + c.slice(0, 3).map(x => x.a + '~' + x.b + ' ' + x.gap).join(', ')); });
          return bad.length === 0 || bad.join(' | ');
        }],
      ];
    })(),
    // ── v1.5.0 (4.1): T-202 twin of T-201 (baffle, A | B caps, XV-202A / XV-202B, SV-202A / SV-202B on the LCV-202 suction) ──
    ...(() => {
      const J = x => JSON.stringify(x), route = id => I.ROUTES.filter(r => r.id === id)[0];
      const INS = { top: 98, bottom: 76, left: 0, right: 0, card: null };
      const camOf = (fv) => { const d = I.camDir(fv.az, fv.el); return { target: fv.target, pos: fv.target.map((t, i) => t + d[i] * fv.radius), fov: 36 }; };
      const rayTo = (cam, p) => { const d = p.map((v, i) => v - cam.pos[i]), L = Math.hypot(d[0], d[1], d[2]); return d.map(v => v / L); };
      const near = (p, q, e) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < (e || 0.02);
      return [
        ['32 v1.5.0 T-202 twin: normalize maps comps A | B (frac, fracW, inlet, suction, pos, moving, hold, fill), suction, divert; an older single-tank snapshot shows both halves at the tank level', () => {
          const bad = [], fk = I.fakeSnapshot(9000, { surge2: true, comps: true }), n = I.normalize(fk, I.makeNorm());
          if (!(n.surge2.n === 2 && n.surge2.comps[0].frac === fk.surge2.comps[0].frac && n.surge2.comps[1].frac === fk.surge2.comps[1].frac && n.surge2.comps[0].inlet === true &&
            n.surge2.comps[1].inlet === false && n.surge2.comps[1].suction === true && n.surge2.comps[0].suction === false && n.surge2.suction === 'B' && n.surge2.divertOn === true &&
            n.surge2.comps[0].fill === fk.surge2.comps[0].fill_bpd)) bad.push('dual ' + J(n.surge2.comps));
          const mean = (fk.surge2.comps[0].frac + fk.surge2.comps[1].frac) / 2; if (Math.abs(mean - fk.surge2.frac) > 1e-9) bad.push('fake halves do not average to the tank');
          const old = JSON.parse(J(fk)); delete old.surge2.comps; delete old.surge2.compartments; delete old.surge2.suction; delete old.surge2.divert;
          const no = I.normalize(old, I.makeNorm());
          if (!(no.surge2.n === 1 && no.surge2.comps.every(c => c.frac === no.surge2.frac && c.inlet === no.surge2.inlet && c.pos === no.surge2.pos) && no.surge2.divertOn === false)) bad.push('old ' + J(no.surge2.comps));
          const single = JSON.parse(J(fk)); single.surge2.compartments = 1; const ns = I.normalize(single, I.makeNorm());
          if (!(ns.surge2.n === 1 && ns.surge2.comps[1].frac === ns.surge2.frac)) bad.push('legacy single mode');
          if (I.normalize(fk, I.makeNorm()).rigSig !== '111111010') bad.push('rigSig ' + I.normalize(fk, I.makeNorm()).rigSig);
          const out = I.normalize(I.fakeSnapshot(60, { comps: true }), I.makeNorm()); if (out.surge2.comps.some(c => !isFinite(c.frac) || c.inlet)) bad.push('out');
          if (S && S.features && S.features.surge2Comps && F) {             // the real engine (ENGINE lane): T-202 in → two compartments
            const s = S.create(F, { seed: 3, rigup: { surge2: true } }); s.advance(60); const nr = I.normalize(s.getState(), I.makeNorm());
            if (!(nr.surge2.n === 2 && nr.surge2.comps.length === 2)) bad.push('engine ' + nr.surge2.n);
          }
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.5.0 T-202 twin: picks XV-202B → valve idx 1, SV-202A / SV-202B → suction idx 0 / 1; only while T-202 is in; the B branch and the suction header end on a tee / nozzle', () => {
          const bad = [];
          if (J(I.valveOf('valve:surge2:1')) !== J({ type: 'valve', eq: 'surge2', idx: 1 }) || J(I.valveOf('suction:surge2:0')) !== J({ type: 'suction', eq: 'surge2', idx: 0 }) ||
            J(I.valveOf('suction:surge2:1')) !== J({ type: 'suction', eq: 'surge2', idx: 1 }) || I.proxyEq('suction:surge2:1') !== 'surge2') bad.push('payloads');
          const ids = rig => I.rigValveProxies(rig).map(v => v[0]);
          ['valve:surge2:0', 'valve:surge2:1', 'suction:surge2:0', 'suction:surge2:1'].forEach(id => { if (ids({}).indexOf(id) >= 0 || ids({ surge2: true }).indexOf(id) < 0) bad.push('rig filter ' + id); });
          // static geometry ends: B branch from the LM2 tee to B's nozzle, the suction stubs from A's / B's bottom nozzle to the X0 tee
          const tee = p => I.TEES.some(t => near(t, p) && t[4] === 'surge2'), noz = p => (I.NOZZLES.surge2 || []).some(q => near(q, p));
          const ep = n => I.EXTRA_PIPES.filter(e => e[0] === n)[0];
          const br = ep('T-202 B branch'), su = ep('T-202 suction'), sb = ep('T-202 suction B');
          if (!br || !su || !sb || br[3] !== 'surge2' || su[3] !== 'surge2' || sb[3] !== 'surge2') return 'EXTRA_PIPES rows';
          if (!tee(br[1][0]) || !noz(br[1][br[1].length - 1])) bad.push('B branch ends');
          if (!noz(su[1][0]) || !noz(sb[1][0]) || !near(sb[1][sb[1].length - 1], su[1][su[1].length - 1])) bad.push('suction ends');
          if (!tee(route('X0').pts[0]) || !(su[1][1][0] < route('X0').pts[0][0] && su[1][2][0] > route('X0').pts[0][0] && su[1][1][1] === route('X0').pts[0][1])) bad.push('X0 start on the header tee');
          if (I.clearancePrims({}).some(p => /^T-202 /.test(p.route || '') || /^(XV|SV)-202/.test(p.id))) bad.push('present while out');
          ['XV-202A', 'XV-202B', 'SV-202A', 'SV-202B'].forEach(id => { if (!I.clearancePrims({ surge2: true }).some(p => p.id === id && p.isNew)) bad.push('missing ' + id); });
          // taps from the Tanks view and the overview reach the new valves (no other tap target in front of them)
          const TV = I.VIEWS.tanks, tv = I.viewFor('tanks', { surge2: true }, 1380, 700, INS), OV = I.VIEWS.overview;
          const cams = { tanks: camOf({ az: TV.az, el: TV.el, radius: tv.r, target: tv.tgt }), overview: camOf(I.fitView(I.fitPts({ surge2: true }), OV.az, OV.el, 36, 1380, 700, INS)) };
          const P = I.rigProxies({ surge2: true }), V = I.rigValveProxies({ surge2: true });
          Object.keys(cams).forEach(cn => [[[9.25, 3.22, 1.55], 'valve:surge2:1'], [[9.6, 3.22, 2.0], 'valve:surge2:0'], [[12.3, 0.62, 2.41], 'suction:surge2:0'], [[12.7, 0.62, 2.41], 'suction:surge2:1']]
            .forEach(([p, want]) => { const got = I.pickRay(cams[cn].pos, rayTo(cams[cn], p), P, V); if (got !== want) bad.push(cn + ' ' + J(p) + ' → ' + got); }));
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.5.0 T-202 twin source: baffle + two half-disc caps (uSplitX 0), each half follows its compartment, LG-202 shows B; XV-202B / SV-202 lamps and handwheels; dual chip line-up', () => {
          const src = stripComments(stripSelfTest(fs.readFileSync(path.join(ROOT, '32-wts-3d.js'), 'utf8')) || ''), bad = [];
          [[/translate\(X - 0\.015, 0\.915, Z\)/, 'baffle'], [/v\.caps = capsU; v\.U\.uSplitX\.value = 0;/, 'two caps'], [/surgeCap\(v, 0, y2, t2A, t2AW\); surgeCap\(v, 1, y2B, t2B, t2BW\)/, 'per-compartment caps'],
            [/yT2 = clamp\(0\.915 \+ y2B,/, 'LG-202 on B'], [/D2\.xvMB\.color/, 'XV-202B lamp'], [/D2\.sucM\[1\]\.color/, 'SV-202B lamp'], [/D2\.xwB\.rotation\.y/, 'XV-202B handwheel'],
            [/tagPlate\('T-202A'/, 'T-202A plate'], [/tagPlate\('T-202B'/, 'T-202B plate'], [/'Line-up', 'A ▸ '/, 'chip line-up'], [/in2B = lm2 && two2/, 'B splash']].forEach(([re, n]) => { if (!re.test(src)) bad.push(n); });
          if (/\b(let|const)\s/.test(src) || /=>/.test(src)) bad.push('ES5 style');
          return bad.length === 0 || bad.join(', ');
        }],
      ];
    })(),
    // ── v1.5.0 (4.1): LP flare line (VENTL → LP → FT-201 → LP riser / tip on FS-401; pseudo rig item lpLine from snapshot lp.on) ──
    ...(() => {
      const J = x => JSON.stringify(x), route = id => I.ROUTES.filter(r => r.id === id)[0];
      const INS = { top: 98, bottom: 76, left: 0, right: 0, card: null };
      const camOf = (fv) => { const d = I.camDir(fv.az, fv.el); return { target: fv.target, pos: fv.target.map((t, i) => t + d[i] * fv.radius), fov: 36 }; };
      const rayTo = (cam, p) => { const d = p.map((v, i) => v - cam.pos[i]), L = Math.hypot(d[0], d[1], d[2]); return d.map(v => v / L); };
      const dSeg = (p, a, b) => { const d = [0, 1, 2].map(i => b[i] - a[i]), L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
        const t = L2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L2)) : 0;
        return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1], p[2] - a[2] - t * d[2]); };
      const onRoute = (p, id) => { const r = route(id); for (let i = 0; i < r.pts.length - 1; i++) if (dSeg(p, r.pts[i], r.pts[i + 1]) < 0.02) return true; return false; };
      const builtIds = rig => I.ROUTES.filter(r => I.routeBuilt(r, rig)).map(r => r.id).join();
      const tees = rig => I.TEES.filter(t => I.teeBuilt(t, rig)).map(t => J(t.slice(0, 3))).join();
      return [
        ['32 v1.5.0 LP: an older snapshot (no lp) and lp.on false give the v1.4.0 scene — same routes, tees, proxies, chains and scene key', () => {
          const bad = [], old = I.normalize(I.fakeSnapshot(600), I.makeNorm()), off = I.normalize(I.fakeSnapshot(600, { lp: true, lpTo: 'hp' }), I.makeNorm());
          [['old', old], ['lp off (hp)', off]].forEach(([nm, n]) => {
            if (n.lp.on || n.rig.lpLine) bad.push(nm + ' lp on');
            if (builtIds(n.rig) !== builtIds({}) || tees(n.rig) !== tees({}) || J(I.rigProxies(n.rig)) !== J(I.rigProxies({}))) bad.push(nm + ' tables');
            if (n.rigKey !== '111111000') bad.push(nm + ' key ' + n.rigKey);
          });
          if (builtIds({}).indexOf('VENTL') >= 0 || builtIds({}).split(',').indexOf('LP') >= 0 || builtIds({}).split(',').indexOf('VENT') < 0) bad.push('default routes');
          if (I.rigKeyOf({}, 'flare') !== '111111000' || I.rigKeyOf({ separator: false }, 'line') !== '101111000|line' || I.rigKeyOf({}, 'flare', true) !== '111111000|lp' ||
            I.rigKeyOf({ separator: false }, 'surge', true) !== '101111000|surge|lp') bad.push('rigKeyOf');
          if (I.clearancePrims({}).some(p => /^(LP|VENTL|PSV2L)$/.test(p.route || '') || /^(FT-201|LP )/.test(p.id))) bad.push('LP primitives while off');
          if (I.flareQ(off) !== off.nodes.flare.qMMscfd || I.lpFlareQ(old) !== 0) bad.push('flare q');
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.5.0 LP: with lp.on — VENT, its G1 tee, PSV2 and the PSV header tee absent; VENTL / LP / PSV2L present and joined (VENT2 and PSV2L on the LP z-run); riser / FT-201 / boot / tip clear (≥ 0.05 m) in every combination', () => {
          const bad = [], n = I.normalize(I.fakeSnapshot(600, { lp: true, surge2: true }), I.makeNorm()), rig = n.rig;
          if (!(n.lp.on && rig.lpLine && n.rigKey === '111111010|lp')) bad.push('normalize ' + n.rigKey);
          const b = builtIds(rig).split(',');
          if (b.indexOf('VENT') >= 0 || b.indexOf('PSV2') >= 0 || ['VENTL', 'LP', 'PSV2L', 'VENT2'].some(id => b.indexOf(id) < 0)) bad.push('routes ' + b.join());
          const tb = tees(rig); if (tb.indexOf(J([13.0, 3.6, 0])) >= 0 || tb.indexOf(J([11.35, 4.1, 0])) >= 0 || tb.indexOf(J([13.0, 6.1, 1.6])) < 0) bad.push('tees');
          if (!(J(route('VENTL').pts[route('VENTL').pts.length - 1]) === J(route('LP').pts[0]) && J(route('VENTL').pts.slice(0, 2)) === J(route('VENT').pts.slice(0, 2)))) bad.push('VENTL → LP');
          if (!onRoute(route('VENT2').pts[2], 'LP') || !onRoute(route('PSV2L').pts[route('PSV2L').pts.length - 1], 'LP') || J(route('PSV2L').pts[0]) !== J(route('PSV2').pts[0])) bad.push('joins');
          if (!onRoute(I.FT201_AT, 'LP') || J(I.LP_RISER[0]) !== J(route('LP').pts[route('LP').pts.length - 1])) bad.push('FT-201 / riser foot');
          if (Math.abs(I.joinS('LP', [13.0, 6.1, 2.3]) - I.joinS('LP', [13.0, 6.1, 1.6])) > 0.75 || !(I.joinS('LP', [13.0, 6.1, 2.3]) > 0.5)) bad.push('join s');
          [{ lpLine: true }, { lpLine: true, surge2: true }, { lpLine: true, surge2: true, desander: true, heaterChoke: true }].forEach(r => {
            const c = I.clearanceCheck(r, 0.05); if (c.length) bad.push(J(r) + ' ' + c.slice(0, 3).map(x => x.a + '~' + x.b + ' ' + x.gap).join(', ')); });
          [[{ lpLine: true, separator: false }, 'line'], [{ lpLine: true, separator: false, flare: false, surge2: true }, 'line'], [{ lpLine: true, separator: false }, 'flare']].forEach(([r, d]) => {
            const c = I.clearanceCheck(r, 0.05, d); if (c.length) bad.push(J(r) + d + ' ' + c.slice(0, 3).map(x => x.a + '~' + x.b + ' ' + x.gap).join(', ')); });
          const P = I.clearancePrims({ lpLine: true }); ['FT-201', 'LP drain boot', 'LP tip'].forEach(id => { if (!P.some(p => p.id === id && p.isNew)) bad.push('missing ' + id); });
          if (!P.some(p => p.route === 'LP riser' && p.isNew)) bad.push('riser');
          // the check is not vacuous: a probe on the riser is found
          const sav = I.PROPS.length; I.PROPS.push(['probe', [19.0, 3.0, -3.55], [19.1, 3.1, -3.45]]); const hit = I.clearanceCheck({ lpLine: true }, 0.05); I.PROPS.length = sav;
          if (!hit.some(x => x.a === 'probe' || x.b === 'probe')) bad.push('probe not found');
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 4.1 round 2: focusRadius (landscape unchanged, portrait backs off by 1.6 / aspect, capped at 0.4, zero size = landscape); FOCUS.lp keeps FT-201, its tag plate, the LP tip and the riser foot inside the 98 / 76 px insets on 1064×496 … 1380×700 and 360×480, FT-201 picks \'lp\'', () => {
          const bad = [], cl = (a, b) => Math.abs(a - b) < 1e-9;
          if (!(I.FOCUS_ASP === 1.6 && cl(I.focusRadius(5, 1380, 700), 5) && cl(I.focusRadius(5, 1600, 1000), 5) && cl(I.focusRadius(5, 360, 480), 5 * 1.6 / 0.75) &&
            cl(I.focusRadius(5, 0, 0), 5) && cl(I.focusRadius(5, 100, 1000), 20) && cl(I.focusRadius(5, 900, 640), 5 * 1.6 / (900 / 640)))) bad.push('focusRadius');
          const f = I.FOCUS.lp, on = { lpLine: true }, el = ph => 90 - ph * 180 / Math.PI;
          const pts = { 'FT-201 plate': [I.FT201_AT[0], I.FT201_AT[1] + 0.8, I.FT201_AT[2]], 'FT-201': I.FT201_AT, 'LP tip': I.LP_TIP, 'riser foot': I.LP_RISER[0], 'ground run': [17.5, 0.35, 0.6] };
          [[1064, 496], [1280, 640], [1380, 700], [360, 480]].forEach(([w, h]) => [0.95, 1.3].forEach(ph => {
            const c = camOf({ az: I.FOCUS_TH.lp, el: el(ph), target: f[0], radius: I.focusRadius(f[1], w, h) });
            Object.keys(pts).forEach(k => { const q = I.project(pts[k], c, w, h); if (q.behind || q.x < 0 || q.x > w || q.y < INS.top + 4 || q.y > h - INS.bottom) bad.push(w + 'x' + h + '/' + ph + ' ' + k + ' ' + Math.round(q.x) + ',' + Math.round(q.y)); });
            const g = I.pickRay(c.pos, rayTo(c, [I.FT201_AT[0], I.FT201_AT[1] + 0.3, I.FT201_AT[2]]), I.rigProxies(on), I.rigValveProxies(on)); if (g !== 'lp') bad.push(w + 'x' + h + '/' + ph + ' pick ' + g); }));
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 4.1 round 2: P-201 card rows follow the pump mode (booster: T-201 → P-201 → export, no \'no pump\'); the chip state reads BOOSTER · …', () => {
          const b = I.pumpRows({ pumpMode: 'booster' }), p = I.pumpRows({ pumpMode: 'pump' }), bad = [];
          if (J(b) !== J(['Service', 'T-201 → P-201 → export (booster)', 'Surge transfer', 'LCV-201 → P-201 booster']) || /no pump|T-301/.test(b.join(' '))) bad.push('booster ' + J(b));
          if (J(p) !== J(['Service', 'T-301 → export / burner', 'Surge transfer', 'LCV-201 (no pump)'])) bad.push('pump ' + J(p));
          const src = fs.readFileSync(path.join(ROOT, '32-wts-3d.js'), 'utf8');
          if (!/if \(t2\) rows\(ch, pumpRows\(ga\)\);/.test(src) || !/if \(ga\.pumpMode === 'booster'\) pst = 'BOOSTER · ' \+ pst;/.test(src)) bad.push('card wiring');
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.5.0 LP: tap on FT-201 / the ground run → \'lp\' (only while on); slot 18 = LP; chain VENTL → LP; the LP tip flame follows qLP (none to the vent), the HP flame burns qHP', () => {
          // (from the front the ground run sits behind T-301 / T-201, which take the tap: look from behind, above the gas rack)
          const bad = [], on = { lpLine: true }, cam = camOf({ az: 160, el: 55, target: [16.0, 0.5, 0.6], radius: 14 });
          const ft = [I.FT201_AT[0], I.FT201_AT[1] + 0.3, I.FT201_AT[2]], got = I.pickRay(cam.pos, rayTo(cam, ft), I.rigProxies(on), I.rigValveProxies(on)), got2 = I.pickRay(cam.pos, rayTo(cam, [17.5, 0.35, 0.6]), I.rigProxies(on), I.rigValveProxies(on));
          if (got !== 'lp' || got2 !== 'lp') bad.push('pick ' + got + ' / ' + got2);
          // 4.1 review: FT-201 sits on the high crossover, so the Tanks / Process presets (front) reach it with a tap too
          ['tanks', 'process'].forEach(v => { const w = I.viewFor(v, on, 1380, 700, { top: 98, bottom: 76, left: 0, right: 0, card: null }), c = camOf({ az: w.th * 180 / Math.PI, el: 90 - w.ph * 180 / Math.PI, target: w.tgt, radius: w.r });
            const g = I.pickRay(c.pos, rayTo(c, ft), I.rigProxies(on), I.rigValveProxies(on)); if (g !== 'lp') bad.push(v + ' FT-201 pick ' + g); });
          if (I.rigProxies({}).some(p => p[0] === 'lp')) bad.push('lp proxy while off');
          if (route('LP').aSeg !== 18 || route('VENTL').aSeg !== 10 || route('PSV2L').aSeg !== 10 || J(I.CHAIN_DEF[I.CHAIN_DEF.length - 1]) !== J({ id: 'LP', entry: 'VENTL', phase: 'gas', edges: ['VENTL', 'LP'] })) bad.push('slots / chain');
          const q = x => { const n = I.normalize(I.fakeSnapshot(600, { lp: true, qLP: x }), I.makeNorm()); return [I.lpFlareQ(n), I.flareQ(n), n]; };
          const a = q(50), b = q(400), v = I.normalize(I.fakeSnapshot(600, { lp: true, lpTo: 'vent', qLP: 400 }), I.makeNorm());
          if (!(a[0] > 0 && b[0] > a[0] && I.flameLength(b[0]) >= I.flameLength(a[0]) && Math.abs(b[1] - b[2].nodes.flare.qMMscfd + b[0]) < 1e-9)) bad.push('LP flame ' + J([a[0], b[0], b[1]]));
          if (I.lpFlareQ(v) !== 0 || !v.lp.on || v.lp.to !== 'vent') bad.push('vent');
          const src = stripComments(stripSelfTest(fs.readFileSync(path.join(ROOT, '32-wts-3d.js'), 'utf8')) || '');
          [[/if \(sl === LP_SLOT\) continue;/, 'CK leg loop skips slot 18'], [/su\.col\.value\[LP_SLOT\]\.copy\(su\.col\.value\[10\]\)/, 'slot 18 feed'],
            [/tr\.nextE\[I\.VENT2\] = lpB \? I\.LP : I\.VENT/, 'VENT2 successor'], [/tr\.nextE\[I\.VENTL\] = I\.LP; tr\.nextE\[I\.PSV2L\] = I\.LP/, 'VENTL / PSV2L successor'],
            [/if \(IN\.lpLine\) \{ lpCore = new THREE\.Mesh/, 'LP flame only while on'], [/tagPlate\('FT-201'/, 'FT-201 plate']].forEach(([re, nm]) => { if (!re.test(src)) bad.push(nm); });
          if (S && S.features && S.features.lpFlare && F) {                   // the real engine (ENGINE lane): lp on by default
            const s = S.create(F, { seed: 2 }); s.advance(120); const n = I.normalize(s.getState(), I.makeNorm());
            if (!(n.lp.on && n.rig.lpLine && /\|lp$/.test(n.rigKey))) bad.push('engine ' + n.rigKey);
          }
          return bad.length === 0 || bad.join(', ');
        }],
      ];
    })(),
    // ── v1.5.0 (4.1): rig chain — V-101 out to the surge tank (SURGE_SPOOL to a new LMa tee), chips from the chain ──
    ...(() => {
      const J = x => JSON.stringify(x), route = id => I.ROUTES.filter(r => r.id === id)[0];
      const dSeg = (p, a, b) => { const d = [0, 1, 2].map(i => b[i] - a[i]), L2 = d[0] * d[0] + d[1] * d[1] + d[2] * d[2];
        const t = L2 > 0 ? Math.max(0, Math.min(1, ((p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1] + (p[2] - a[2]) * d[2]) / L2)) : 0;
        return Math.hypot(p[0] - a[0] - t * d[0], p[1] - a[1] - t * d[1], p[2] - a[2] - t * d[2]); };
      const onRoute = (p, id) => { const r = route(id); for (let i = 0; i < r.pts.length - 1; i++) if (dSeg(p, r.pts[i], r.pts[i + 1]) < 0.02) return true; return false; };
      return [
        ['32 v1.5.0 chain: SURGE_SPOOL leaves the heater outlet (E4) and lands horizontally on the new LMa tee (8.1, 2.3, 4.0), drawn only with V-101 out to the surge tank; clear (≥ 0.05 m) in every combination; a planted probe is found', () => {
          const bad = [], sp = I.SURGE_SPOOL, end = sp[sp.length - 1], pre = sp[sp.length - 2];
          if (!onRoute(sp[0], 'E4') || !onRoute(end, 'LMa') || J(end) !== J([8.1, 2.3, 4.0]) || !(pre[0] < end[0] && pre[1] === end[1] && pre[2] === end[2])) bad.push('ends');
          if (J(sp[0]) !== J(I.BYPASS_SPOOLS.separator[0])) bad.push('start differs from the flare spool');
          const tee = I.TEES.filter(t => J(t.slice(0, 3)) === J(end))[0];
          if (!tee || tee[4] !== 'sepSurge' || I.teeBuilt(tee, {}) || I.teeBuilt(tee, { separator: false }) || !I.teeBuilt(tee, { separator: false, sepSurge: true })) bad.push('tee');
          if (onRoute(end, 'LMb') && !onRoute(end, 'LMa')) bad.push('tee on LMb');
          if (!onRoute(I.TAG_PTS.pshh104s, 'E4') && !sp.some((p, i) => i && dSeg(I.TAG_PTS.pshh104s, sp[i - 1], p) < 0.02)) bad.push('PSHH-104 not on the spool');
          [{}, { surge2: true }, { lpLine: true, surge2: true }, { lpLine: true, surge2: true, desander: true, heaterChoke: true }, { flare: false, lpLine: true }].forEach(r => {
            const rig = Object.assign({ separator: false, sepSurge: true }, r), c = I.clearanceCheck(rig, 0.05, 'surge');
            if (c.length) bad.push(J(r) + ' ' + c.slice(0, 3).map(x => x.a + '~' + x.b + ' ' + x.gap).join(', ')); });
          const P = I.clearancePrims({ separator: false, sepSurge: true }, 'surge');
          if (!P.some(p => p.route === 'V-101 bypass spool' && J(p.endB) === J(end)) || !P.some(p => p.id === 'PSHH-104' && p.min[2] > 1)) bad.push('primitives');
          const sav = I.PROPS.length; I.PROPS.push(['probe', [5.0, 2.25, 1.2], [5.1, 2.35, 1.3]]); const hit = I.clearanceCheck({ separator: false, sepSurge: true }, 0.05, 'surge'); I.PROPS.length = sav;
          if (!hit.some(x => x.a === 'probe' || x.b === 'probe')) bad.push('probe not found');
          return bad.length === 0 || bad.join(', ');
        }],
        ['32 v1.5.0 chain: normalize — sepBy.dest three-valued, receiver, rig.sepSurge, routing; scene key \'|surge\' (V-101 out only); older / v341 snapshots keep the v1.4.0 keys; chip texts per §2.6', () => {
          const bad = [], nz = o => I.normalize(I.fakeSnapshot(600, o), I.makeNorm());
          const s = nz({ sepOut: true, dest: 'surge' }), l = nz({ sepOut: true, dest: 'line', P: 300 }), f = nz({ sepOut: true }), d = nz({ dest: 'surge' });
          if (!(s.sepBy.dest === 'surge' && s.sepBy.recv === 'T-201' && s.rig.sepSurge && s.sepBy.qAct && s.ru.routing === 'chain' && s.rigKey === '101111000|surge')) bad.push('surge ' + J(s.sepBy) + ' ' + s.rigKey);
          if (!(l.rigKey === '101111000|line' && !l.rig.sepSurge && f.rigKey === '101111000|flare' && f.ru.routing === '')) bad.push('line / flare');
          if (!(d.rigKey === '111111000' && !d.rig.sepSurge && d.sepBy.dest === 'surge' && !d.sepBy.qAct)) bad.push('V-101 in: destination ignored ' + d.rigKey);
          const sv = nz({ sepOut: true, dest: 'surge', flareOut: true }); if (!(sv.sepBy.vent && sv.rigKey === '101110000|surge')) bad.push('FS-401 out ' + sv.rigKey);
          // chips
          if (I.rigChipTxt('separator', s) !== 'well stream → surge tank T-201' || I.rigChipTxt('separator', l) !== 'well stream → production line' || I.rigChipTxt('separator', f) !== 'well stream → flare / burner') bad.push('separator chip');
          const c2 = JSON.parse(J(s)); c2.sepBy.recv = 'T-202'; if (I.rigChipTxt('separator', c2) !== 'well stream → surge tank T-202') bad.push('T-202 receiver');
          if (I.rigChipTxt('flare', s) !== 'HP gas → export line · LP / relief → vent' || I.rigChipTxt('flare', f) !== 'gas → export line') bad.push('flare chip');
          const g = JSON.parse(J(s)); g.gauge.pumpMode = 'booster'; if (I.rigChipTxt('gauge', g) !== 'transfer → P-201 → export' || I.rigChipTxt('gauge', f) !== 'transfer → export / burner') bad.push('gauge chip');
          const t = JSON.parse(J(s)); t.rig.surge2 = true; if (I.rigChipTxt('surge', t) !== 'dumps → surge tank T-202' || I.rigChipTxt('surge', f) !== 'dumps → gauge tank / export') bad.push('surge chip');
          const src = stripComments(stripSelfTest(fs.readFileSync(path.join(ROOT, '32-wts-3d.js'), 'utf8')) || '');
          [[/'BYPASSED → V-101'/, 'heater out label'], [/'whole stream in \(V-101 out\)'/, 'surge chip row'], [/g === 'separator' && S\.sepDest === 'surge' \? SURGE_SPOOL/, 'spool by destination'],
            [/if \(n\.sepBy\.qAct\) \{ tr\.chainEntry\[4\] = I\.LMb; tr\.chainEntry\[5\] = I\.LMb; \}/, 'tracers enter at the LMa tee'], [/n\.sepBy\.qAct \? n\.sepBy\.qVel : 0/, 'LMb carries the whole stream']]
            .forEach(([re, nm]) => { if (!re.test(src)) bad.push(nm); });
          if (S && S.features && S.features.rigChain && F) {                 // the real engine (ENGINE lane): V-101 out to the surge tank
            try { const e = S.create(F, { seed: 4, rigup: { separator: false }, config: { sep: { bypass: { dest: 'surge' } } } }); e.advance(30);
              const n = I.normalize(e.getState(), I.makeNorm()); if (!(n.sepBy.dest === 'surge' && n.rig.sepSurge && /\|surge/.test(n.rigKey))) bad.push('engine ' + n.rigKey); } catch (err) { bad.push('engine threw ' + err.message); }
          }
          return bad.length === 0 || bad.join(', ');
        }],
      ];
    })(),
  ];
};

// ─── SECTION C — 38-wts-live (Engineer C) ──────────────────────────────────────
// Engineer C: append checks here (alarmReduce / pillPick / liveNodes / fmtParts …).
const SECTION_C = (G, src) => {
  const L = G.WTS_live, S = G.WTS_sim, F = G.WTS_TEST_FIXTURE, I = L._internals || {};
  const code = stripComments(stripSelfTest(src) || '');
  const simAt = (secs, mut, config) => { const s = S.create(F || S.SAMPLE_FLOW, config ? { seed: 11, config } : { seed: 11 }); if (mut) mut(s); for (let i = 0; i < secs / 10; i++) s.advance(10); return s; };
  const HOST = path.join(ROOT, '..', 'well-testing-app.html');
  let patched = null;
  const patchedHtml = () => {                     // host HTML with wts-host-patch applied in memory (never written)
    if (patched) return patched;
    const P = require('./wts-host-patch.js');
    const r = P.patch(fs.readFileSync(HOST, 'utf8'), {});
    const bad = r.report.filter(x => !/^(applied|already)$/.test(x.status));
    if (bad.length) throw new Error('patch: ' + bad.map(b => b.id + ':' + b.status).join(','));
    return (patched = r.out);
  };
  const runHostCalc = (over) => {                  // patched calcWTS with default inputs in a stub DOM → WTS_lastCalc
    const html = patchedHtml();
    const line = n => { const a = html.indexOf(n); return html.slice(a, html.indexOf('\n', a)); };
    const body = html.slice(html.indexOf('window.calcWTS=function(){'), html.indexOf('\nconst WTS_DIAG_LAYOUT'));
    const vals = { wts_Pwh: '3000', wts_Twh: '180', wts_Qg: '10', wts_Qo: '1000', wts_Qw: '200', wts_SGg: '0.65', wts_API: '35', wts_bean: '32', wts_Cd: '0.85',
      wts_Thtr: '150', wts_htrEff: '80', wts_bypass: '0', wts_Psep: '150', wts_Cfac: '100', wts_eps: '0.0018', wts_sepID: '36', wts_sepL: '10', wts_Psurge: '25',
      wts_surgeCap: '100', wts_gtCap: '100',
      // v3.3.1 Dynamic Simulation inputs (sand, DS-101, T-202): the form defaults (SITHP blank = estimated by the simulator)
      wts_sandPptb: '0', wts_sandGas: '0', wts_sandD50: '150', wts_dsRating: '10000', wts_dsAcc: '50', wts_SITHP: '', wts_surge2Cap: '100' };
    [['4', '50'], ['4', '100'], ['6', '200'], ['6', '100'], ['6', '300'], ['3', '80']].forEach((p, i) => { vals['wts_nps' + (i + 1)] = p[0]; vals['wts_sch' + (i + 1)] = '40'; vals['wts_len' + (i + 1)] = p[1]; });
    Object.assign(vals, over || {});
    const els = {}; for (const k in vals) els[k] = { value: vals[k], style: {} };
    const events = [];
    // 4.6.2: these checks pin the v3.3.1 anchors (SAMPLE_FLOW, Appendix A), so the extracted calcWTS runs the v3.3.1 steady laws
    // (window.WTS_wtsLaws 'v331'; the corrected laws are pinned by tests/_wts-calc-v462.js and tests/wts-steady-laws.test.js)
    const sb = { window: { WTS_wtsLaws: 'v331' }, document: { dispatchEvent: e => events.push(e) }, CustomEvent: function (t, o) { this.type = t; this.detail = o && o.detail; },
      $: id => els[id] || (/^wts_(res|warn|regime)$/.test(id) ? (els[id] = { style: {}, innerHTML: '', textContent: '' }) : null),
      fmt: (n, d) => Number(n).toFixed(d), saveInputs: () => {}, wtsDrawDiag: () => {}, console: { warn: () => {}, log: () => {} } };
    vm.createContext(sb);
    vm.runInContext(line('const WTS_PIPES=') + '\n' + line('const WTS_IDS=') + '\n' + body + '\nwindow.calcWTS();', sb);
    return { L: sb.window.WTS_lastCalc, state: sb.window.WTS_state, events, els };
  };
  const eqShape = (a, b, p, bad) => {             // same keys / types (numbers compared loosely), recursive
    if (typeof a !== typeof b) { bad.push(p + ' type'); return; }
    if (a && typeof a === 'object') {
      const ka = Object.keys(a).sort().join(','), kb = Object.keys(b).sort().join(',');
      if (ka !== kb) { bad.push(p + ' keys [' + ka + '] vs [' + kb + ']'); return; }
      for (const k of Object.keys(a)) eqShape(a[k], b[k], p + '.' + k, bad);
    }
  };
  return [
    ['38: contract surface (§3.5)', () => ['version', 'mount', 'getSim', 'fmtU', 'fmtParts', 'unitsConv', 'ftIn', 'liveNodes', 'liveSegs', 'alarmReduce', 'pillPick', 'statusOf']
      .filter(k => !(k in L)).join(',') || true],
    ['38: mount(null) → null; mount without WTS_sim → null', () => {
      if (L.mount(null) !== null) return false;
      const keep = G.WTS_sim; G.WTS_sim = undefined;
      try { return L.mount({ nodeType: 1 }) === null; } finally { G.WTS_sim = keep; }
    }],
    ['38: no literal import(, no fetch/eval, prefs key h2viz3d_prefs, never wts_viz_prefs', () =>
      !/\bimport\s*\(|\beval\s*\(|new Function/.test(code) && /'h2viz3d_prefs'/.test(code) && !/wts_viz_prefs/.test(code) || 'rule broken'],
    // v1.5.0 (WP-L, docs/SIM-FOLLOWUP-PLAN.md §8.3): the one named exception is the Scenarios → Cushion unload form, a modal
    // <dialog> with data-no-persist / data-rp-nosnap whose ids share the prefix wtsl_cush_ (device prefs, never host inputs)
    ['38: all HMI controls are buttons (no <input>/<select>/<textarea> markup outside the cushion form)', () => {
      const a = code.indexOf('function openCushion('), b = a < 0 ? -1 : code.indexOf('\n    function closeCushion(', a);
      const form = a >= 0 && b > a ? code.slice(a, b) : '', rest = a >= 0 && b > a ? code.slice(0, a) + code.slice(b) : code;
      if (/<(input|select|textarea)\b/i.test(rest)) return 'found form control markup';
      if (!form) return true;
      return (/'data-no-persist'/.test(form) && /'data-rp-nosnap'/.test(form) && /<input id="' \+ cushFieldId\(/.test(form) && /<select id="wtsl_cush_tbg"/.test(form) &&
        /function cushFieldId\(k\) \{ return 'wtsl_cush_' \+ k; \}/.test(code)) || 'cushion form: ids / data-no-persist / nosnap rule broken';
    }],
    ['38: liveNodes/liveSegs follow the live snapshot (host names, psig, MSCF/D)', () => {
      const s = simAt(600); const st = s.getState(); const n = L.liveNodes(st), g = L.liveSegs(st);
      return n.map(x => x.nm).join('|') === 'Wellhead|SSV|Choke|Heater|Separator|Flare|Surge Tank|Atm Tank|Desander|Surge Tank 2|Heater Choke' &&
        n[4].P === st.nodes.separator.P && n[0].P === st.nodes.wellhead.P && n[2].Pci === st.nodes.choke.Pin &&
        Math.abs(n[2].Qmax - st.nodes.choke.QmaxMMscfd * 1000) < 1e-9 && n[2].regime === 'Critical' && n[2].flowLimited === false &&
        n[3].duty === st.nodes.heater.dutyMMBtuHr && n[6].P === st.nodes.surge.P && n[7].P === 0 &&
        g.length === 6 && g.every((x, i) => x.vel === st.segs[i].vel && x.vSt === st.segs[i].vSt && typeof x.nps === 'string') || 'mismatch';
    }],
    ['38: liveNodes takes flare/surge/gauge th from the flow (no reads of undefined snapshot th)', () => {
      const s = simAt(600); const st = s.getState(); const missing = [];
      const wrap = (o, p) => new Proxy(o, { get(t, k) { if (typeof k === 'string' && !(k in t) && /nodes\.(flare|surge|gauge)$/.test(p)) missing.push(p + '.' + k); const v = t[k]; return v && typeof v === 'object' ? wrap(v, p + '.' + k) : v; } });
      const flow = JSON.parse(JSON.stringify(S.SAMPLE_FLOW)); flow.nodes[5].th = 11; flow.nodes[6].th = 12; flow.nodes[7].th = 13;
      const n = L.liveNodes(wrap(st, 's'), flow), n0 = L.liveNodes(st, null);
      return missing.length === 0 && n[5].th === 11 && n[6].th === 12 && n[7].th === 13 && n[0].th === st.nodes.wellhead.th &&
        n0[6].th === 32 || ('missing=' + missing.join(',') + ' th=' + n.map(x => x.th).join(','));
    }],
    ['host patch CLI: default is a dry run; typos/unknown flags rejected; writes only with --apply/--out', () => {
      const P = require('./wts-host-patch.js'), pa = P.parseArgs;
      const d = pa([]), t = pa(['--chek']), h = pa(['--help']), a = pa(['--apply']), o = pa(['--file', 'a.html', '--out', 'b.html']);
      return !d.error && !d.apply && !d.out && /unknown argument/.test(t.error || '') && h.help && a.apply && !a.error &&
        o.out === 'b.html' && !o.error && !!pa(['--out']).error && !!pa(['--check', '--apply']).error || 'parseArgs';
    }],
    ['38: statusOf uses WTS_3d.STATUS_MAP when present', () => {
      const keep = G.WTS_3d; G.WTS_3d = { STATUS_MAP: { trip: 'alarm', alarm: 'alarm', warn: 'warn', hyd: 'hyd', info: 'hyd' } };
      try { return L.statusOf('esd', [{ eq: 'esd', sev: 'info' }]) === 'hyd'; } finally { G.WTS_3d = keep; }
    }],
    ['38: alarm lifecycle over a real trip (pcvStuckClosed): UNACK trip → pill; ack → ACK; clear → removed', () => {
      const s = simAt(300, x => x.setFault('pcvStuckClosed', true));
      const st = s.getState(); const ids = st.alarms.map(a => a.id);
      if (ids.indexOf('PSHH_SEP') < 0 || ids.indexOf('ESD_TRIPPED') < 0) return 'no trip alarms: ' + ids;
      let m = L.alarmReduce({}, st.alarms, st.t, null);
      const p = L.pillPick(m); if (!p || p.state !== 'UNACK' || (p.sev !== 'trip')) return 'pill ' + JSON.stringify(p);
      m = L.alarmReduce(m, st.alarms, st.t, Object.keys(m));
      if (Object.keys(m).some(k => m[k].state !== 'ACK')) return 'ack';
      s.setFault('pcvStuckClosed', false); for (let i = 0; i < 12; i++) s.advance(10);
      const r = s.resetESD(); for (let i = 0; i < 30; i++) s.advance(10);
      m = L.alarmReduce(m, s.getState().alarms, s.getState().t, null);
      return r.ok && !m.PSHH_SEP && !m.ESD_TRIPPED || 'after reset ' + JSON.stringify(Object.keys(m)) + ' ' + JSON.stringify(r);
    }],
    ['38: manual ESD → ESD_MANUAL counted (amber) but never on the pill (D38)', () => {
      const s = simAt(60); s.tripESD('manual'); const st = s.getState();
      const c = I.alarmCount(st.alarms), m = L.alarmReduce({}, st.alarms, st.t, null);
      return c.n === 1 && c.level === 'warn' && m.ESD_MANUAL.state === 'ACK' && L.pillPick(m) === null;
    }],
    ['38: summaryOf → plain JSON detached from the live snapshot, last 10 batches', () => {
      const s = simAt(4 * 3600); const st = s.getState(); const o = I.summaryOf(st);
      const j = JSON.parse(JSON.stringify(o));
      const ok = JSON.stringify(j) === JSON.stringify(o) && o.batches.length <= 10 && o.batches.length >= 1 && o.clock === st.clock &&
        Math.abs(o.cum.oil_stb - st.cum.oilIn_stb) < 1e-9 && Array.isArray(o.alarms);
      o.batches[0].oil_stb = -1; o.cum.oil_stb = -1;
      return ok && st.gauge.batches.indexOf(o.batches[0]) < 0 && st.cum.oilIn_stb !== -1;
    }],
    ['38: inputsDiff → setpoint-change event texts (§6.5)', () => {
      const a = S.flowFromInputs({}), b = S.flowFromInputs({ bean: 40, Psep: 160, bypass: true, Qo: 1200 });
      const d = I.inputsDiff(a, b).map(x => x[0]);
      return d.join(' | ') === 'Choke bean 32→40/64″ | Separator SP 150→160 psig | Heater bypass ON | Well rates updated' || d.join(' | ');
    }],
    ['38: flowValid accepts SAMPLE_FLOW, rejects NaN / negative / Psep 0', () =>
      I.flowValid(S.SAMPLE_FLOW) && !I.flowValid(null) && !I.flowValid({ inputs: { Qg: NaN } }) &&
      !I.flowValid(S.flowFromInputs({ Qo: -1 })) && !I.flowValid(S.flowFromInputs({ Psep: 0 }))],
    ['38: fmtParts categories (imperial fallback)', () => {
      const f = (v, c, d) => { const p = L.fmtParts(v, c, d); return p.v + (p.u ? ' ' + p.u : ''); };
      const r = [f(3000, 'pressureG'), f(24.9, 'pressureTank'), f(0.2, 'pressureTank'), f(149.99, 'temperature'), f(10.004, 'gasRate'),
        f(9.9, 'gasRate'), f(995.4, 'oilRate'), f(12.34, 'volume'), f(10448, 'gor'), f(16.72, 'percent', 1), f(59.2, 'velocity'), f(null, 'volume')];
      return r.join('|') === '3000 psig|24.9 psig|ATM|150 °F|10.0 MMSCFD|9.90 MMSCFD|995 STB/d|12.3 bbl|10,448 scf/STB|16.7 %|59 ft/s|— bbl' || r.join('|');
    }],
    ['38: metric alarm text rebuilt from value/limit; imperial strips the leading tag', () => {
      const a = { id: 'PSHH_SEP', tag: 'PSHH-101', msg: 'PSHH-101 separator 188 psig ≥ 180 psig', value: 188, limit: 180 };
      const imp = I.alarmText(a);
      const keep = G.WTS_units;
      G.WTS_units = { getSystem: () => 'metric', format: (v, c) => c === 'pressureG' ? { value: v * 6.89476, unit: 'kPa', label: 'kPa(g)' } : { value: v, unit: '', label: '' } };
      try { const met = I.alarmText(a); return imp === 'separator 188 psig ≥ 180 psig' && met === 'separator 1296 kPa(g) ≥ 1241 kPa(g)' || imp + ' / ' + met; }
      finally { G.WTS_units = keep; }
    }],
    ['38: readPrefs defaults + validation (D34)', () => {
      const p = I.readPrefs();
      return p.mode === '3d' && p.speed === 10 && p.labels === 'all' && p.overlay === 'phase' && p.quality === 'auto' && p.legend === false;
    }],
    ['38: readPrefs keeps a saved divert lineup (ctl) and drops a malformed one', () => {
      const keep = G.localStorage;
      const put = v => { G.localStorage = { getItem: () => JSON.stringify(v), setItem() {}, removeItem() {} }; };
      try {
        const ctl = { surge: { inlet: [true, false], suction: 'A', auto: true, sp: 0.8, hyst: 0.1 }, gauge: { inlet: [false, true], auto: false, sp: 0.9, hyst: 0.1 }, v: 1 };
        put({ ctl }); const a = I.readPrefs(); put({ ctl: 'x' }); const b = I.readPrefs(); put({ ctl: { surge: 1 } }); const c = I.readPrefs();
        return JSON.stringify(a.ctl) === JSON.stringify(ctl) && b.ctl === null && c.ctl === null || 'prefs ' + JSON.stringify([a.ctl, b.ctl, c.ctl]);
      } finally { G.localStorage = keep; }
    }],
    ['38: bpOf breakpoints', () => I.bpOf(1380) === 'lg' && I.bpOf(1000) === 'lg' && I.bpOf(999) === 'md' && I.bpOf(768) === 'md' && I.bpOf(767) === 'sm'],
    ['38: rig-up persistence (wts_sim_rigup: shape-checked; full rig-up = no key) and transfer / pump texts', () => {
      const keep = G.localStorage, store = {};
      G.localStorage = { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } };
      try {
        const bad = [];
        // v1.5.0: 11 items; a request equal to RIG_DEFAULTS stores no key, any other request stores all 11 keys (display order)
        if (I.RIG_KEY !== 'wts_sim_rigup' || I.rigItems().length !== 11) bad.push('key / items');
        const ALL10 = '{"esd":true,"desander":false,"choke":true,"heaterChoke":false,"heater":false,"separator":true,"surge":true,"surge2":false,"gauge":true,"pump":true,"flare":true}';
        I.writeRig({ heater: false, surge: true }); if (store.wts_sim_rigup !== ALL10) bad.push('write ' + store.wts_sim_rigup);
        if (JSON.stringify(I.readRig()) !== ALL10) bad.push('read');
        store.wts_sim_rigup = '{"heater":"no","bogus":false}'; if (I.readRig() !== null) bad.push('shape');
        store.wts_sim_rigup = 'x'; if (I.readRig() !== null) bad.push('parse');
        I.writeRig({ heater: true }); if ('wts_sim_rigup' in store) bad.push('full keeps no key');
        I.writeRig(S.RIG_DEFAULTS); if ('wts_sim_rigup' in store) bad.push('RIG_DEFAULTS keeps no key');
        I.writeRig({ desander: true }); const o1 = JSON.parse(store.wts_sim_rigup || '{}');
        if (o1.desander !== true || o1.surge2 !== false || o1.heater !== true || o1.heaterChoke !== false || Object.keys(o1).length !== 11) bad.push('optional-only request stored ' + store.wts_sim_rigup);
        I.writeRig({ desander: 'yes', surge2: 1 }); if ('wts_sim_rigup' in store) bad.push('non-true optional = default');
        if (I.rigIn({ rigup: { desander: true } }, 'desander') !== true || I.rigIn({ rigup: { desander: 'x' } }, 'desander') || I.rigIn(null, 'surge2')) bad.push('rigIn');
        // 4.1: T-202 has two compartments (XV-202A / XV-202B, suction) like T-201
        if (I.EQV.surge2.valves.join() !== 'XV-202A,XV-202B' || I.EQV.surge2.kind !== 'comps' || I.EQV.surge.valves.join() !== 'XV-201A,XV-201B' || I.EQV.gauge.valves.join() !== 'XV-301A,XV-301B' || I.EQV.desander.dump !== 'XV-103') bad.push('EQV');
        if (JSON.stringify(I.stepFor({})) !== JSON.stringify(I.STEP) || I.stepFor({ desander: true }).choke !== '④') bad.push('stepFor fallback');
        const st = simAt(600), st0 = st.getState();
        if (I.xferShort(st0) !== 'OPEN' && I.xferShort(st0) !== 'SHUT') bad.push('xfer ' + I.xferShort(st0));
        if (!/RUNNING|STANDBY/.test(I.pumpShort(st0)) || I.rigOut(st0, 'heater')) bad.push('pump / rigOut');
        const s2 = simAt(60, (x) => x.setRigup({ gauge: false })).getState();
        // 4.1 rig-up chain: T-301 out keeps P-201 in as a booster (T-201 → P-201 → export); the legacy 'v341' routing takes it out
        if (!/^BOOSTER · (RUNNING|STANDBY)$/.test(I.pumpShort(s2)) || !I.rigOut(s2, 'gauge') || I.rigOut(s2, 'pump') || s2.gauge.pump.mode !== 'booster') bad.push('out texts ' + I.pumpShort(s2));
        const s3 = simAt(60, (x) => x.setRigup({ gauge: false }), { rig: { routing: 'v341' } }).getState();
        if (I.pumpShort(s3) !== 'OUT (no gauge tank)' || !I.rigOut(s3, 'gauge') || !I.rigOut(s3, 'pump')) bad.push('v341 out texts ' + I.pumpShort(s3));
        return bad.length === 0 || bad.join('; ');
      } finally { G.localStorage = keep; }
    }],
    ['38: CSS carries the iOS min-height neutraliser, z-stack and the blur budget', () =>
      /\.wtsl-viz button\{min-height:0/.test(I.CSS) && /\.wts-live--max\{position:fixed;inset:0;z-index:1000/.test(I.CSS) &&
      (I.CSS.match(/[^-]backdrop-filter:blur/g) || []).length === 0 && /@media \(pointer:coarse\)/.test(I.CSS) || 'css'],   // 6.4: nothing lies over the picture, so nothing blurs it
    // ── host patch + build scripts (Engineer C) ──
    ['host patch: every anchor applicable once against the current well-testing-app.html (--check)', () => {
      const r = require('./wts-host-patch.js').patch(fs.readFileSync(HOST, 'utf8'), { dryRun: true });
      const bad = r.report.filter(x => !/^(ok|already)$/.test(x.status));
      return bad.length === 0 || bad.map(b => b.id + ':' + b.status).join(',');
    }],
    ['host patch: idempotent (second pass changes nothing) and keeps CRLF', () => {
      const P = require('./wts-host-patch.js'); const once = patchedHtml(); const twice = P.patch(once, {});
      return twice.out === once && twice.report.every(x => x.status === 'already') && !/(^|[^\r])\n/.test(once) || 'not idempotent / LF';
    }],
    ['host patch: patched calcWTS publishes flow v1 = WTS_sim.SAMPLE_FLOW (shape + Appendix A numbers)', () => {
      const r = runHostCalc(); const f = r.L.flow; const bad = [];
      if (!f) return 'no flow';
      // named allowance "fu-blocks" (docs/SIM-FOLLOWUP-PLAN.md §9.1, permanent): SAMPLE_FLOW deliberately has no flow.ck2 /
      // flow.sepBy block (D3), so the host flow's blocks are stripped before the shape comparison
      // (CK-101 manifold, after v3.3.3: the host flow.ck1 block {v, leg, beanAdj, beanFix, bean} is stripped the same way)
      // (4.1: the host flow.lp block {v, gor1, gor2, gorTot, …} and flow.sim.lpNps / lpSch / lpLen_ft are host-only too, C17)
      // (4.6.2: and flow.laws / flow.flareLine)
      const strip = o => { const c = JSON.parse(JSON.stringify(o)); delete c.ts; delete c.seq; delete c.ck2; delete c.sepBy; delete c.ck1; delete c.lp; delete c.laws; delete c.flareLine;   // 4.6.2: laws / flareLine host-only
        if (c.sim) { delete c.sim.lpNps; delete c.sim.lpSch; delete c.sim.lpLen_ft; } return c; };
      // v3.3.1: SAMPLE_FLOW.sim carries the seven new keys (sand / desander / T-202), published by the host Dynamic Simulation
      // inputs; v1.5.0: and the two destination keys (sepByDest, sepByP_psig), published by the host since WP-C
      const ref = strip(S.SAMPLE_FLOW);
      eqShape(strip(f), ref, 'flow', bad);
      // 4.1 (DECISIONS 1): the PAGE default V-101-out destination is 'surge'; the engine SAMPLE_FLOW stays 'flare' (identity)
      if (!f.sim || f.sim.sepByDest !== 'surge' || S.SAMPLE_FLOW.sim.sepByDest !== 'flare' || f.sim.sepByP_psig !== S.SAMPLE_FLOW.sim.sepByP_psig) bad.push('sim destination defaults');
      if (!f.ck2 || !f.sepBy || f.ck2.skipped !== false || f.sepBy.dest !== 'surge') bad.push('flow.ck2 / flow.sepBy blocks');
      if (!f.lp || f.lp.v !== 1 || !(f.lp.gorTot > 0) || f.sim.lpNps !== 3 || f.sim.lpSch !== 40 || f.sim.lpLen_ft !== 150) bad.push('flow.lp ' + JSON.stringify(f.lp && [f.lp.v, f.lp.gorTot, f.sim.lpNps, f.sim.lpSch, f.sim.lpLen_ft]));
      ['sand_pptb', 'sand_lbmmscf', 'sand_d50_um', 'desRating_psi', 'desAcc_gal', 'sithp_psig', 'surge2Cap_bbl'].forEach(k => {
        if (!f.sim || f.sim[k] !== S.SAMPLE_FLOW.sim[k]) bad.push('sim.' + k + ' ' + (f.sim && f.sim[k]) + ' ≠ ' + S.SAMPLE_FLOW.sim[k]); });
      const near = (a, b, t) => Math.abs(a - b) <= t;
      if (!near(f.choke.Pout, S.SAMPLE_FLOW.choke.Pout, 0.01) || !near(f.heater.dutyMMBtuHr, 2.103, 0.001) || f.choke.regime !== 'Critical') bad.push('numbers');
      if (r.events.length !== 1 || r.events[0].type !== 'wts:calc' || r.events[0].detail !== r.L) bad.push('event');
      if (r.state.flow !== f || r.state.nodes[1].label !== 'ESD Valve (SSV)' || r.state.gasRate !== 10) bad.push('WTS_state');
      if (r.L.choke.Qmax !== f.choke.QmaxMMscfd * 1000 || !('dTjt' in r.L.choke) || r.L.segNames[5] !== 'Surge→Gauge Tank') bad.push('lastCalc');
      if (r.els.wts_regime.style.color !== 'var(--purple)') bad.push('regime colour');
      return bad.length === 0 || bad.slice(0, 6).join('; ');
    }],
    ['host patch: Psurge clamp 0–30 with warning; No-Flow error; hydrate note uses t:info', () => {
      const a = runHostCalc({ wts_Psurge: '40' }).L.flow, b = runHostCalc({ wts_Pwh: '100' }).L.flow, c = runHostCalc({ wts_bypass: '1', wts_Twh: '120' }).L.flow;
      return a.sim.surgeP_psig === 30 && a.nodes[6].P === 30 && a.warnings.some(w => w.t === 'warn' && /limited to 30 psig/.test(w.m)) &&
        b.choke.regime === 'No Flow' && b.warnings.some(w => w.t === 'error' && /no flow possible/.test(w.m)) &&
        c.warnings.filter(w => /Hydrate/.test(w.m)).every(w => w.t === 'info') && c.warnings.length >= 1 || 'scenario mismatch';
    }],
    ['host patch: v3.3.1 Dynamic Simulation inputs — blank / 0 → defaults, clamps of §6.3, SITHP blank = null, 1e400 never gets through', () => {
      const sim = o => runHostCalc(o).L.flow.sim, bad = [];
      const vec = x => JSON.stringify([x.sand_pptb, x.sand_lbmmscf, x.sand_d50_um, x.desRating_psi, x.desAcc_gal, x.sithp_psig, x.surge2Cap_bbl]);
      const blank = sim({ wts_sandPptb: '', wts_sandGas: '', wts_sandD50: '', wts_dsRating: '', wts_dsAcc: '', wts_SITHP: '', wts_surge2Cap: '' });
      if (vec(blank) !== '[0,0,150,10000,50,null,100]') bad.push('blank ' + vec(blank));
      const hi = sim({ wts_sandPptb: '9999', wts_sandGas: '1e400', wts_sandD50: '5000', wts_dsRating: '7000', wts_dsAcc: '1e400', wts_SITHP: '1e400', wts_surge2Cap: '9000' });
      if (vec(hi) !== '[500,100,1000,10000,200,20000,500]') bad.push('high ' + vec(hi));
      const lo = sim({ wts_sandPptb: '-5', wts_sandGas: '-1', wts_sandD50: '1', wts_dsRating: '5000', wts_dsAcc: '2', wts_SITHP: '10', wts_surge2Cap: '5' });
      if (vec(lo) !== '[0,0,20,5000,10,100,20]') bad.push('low ' + vec(lo));
      const mid = sim({ wts_sandPptb: '10', wts_sandGas: '5', wts_sandD50: '400', wts_dsRating: '15000', wts_dsAcc: '80', wts_SITHP: ' 5200 ', wts_surge2Cap: '150' });
      if (vec(mid) !== '[10,5,400,15000,80,5200,150]') bad.push('mid ' + vec(mid));
      // a flow carrying them is a valid flow for the engine (finite snapshot)
      const f = runHostCalc({ wts_sandPptb: '10', wts_SITHP: '5200' }).L.flow, s = S.create(f, { seed: 3 }); s.advance(30);
      if (!isFinite(s.getState().nodes.choke.Pin)) bad.push('engine');
      return bad.length === 0 || bad.join('; ');
    }],
    ['host patch: flows from the patched calc drive the sim (bean 24 → CHOKE_LIMIT)', () => {
      const f = runHostCalc({ wts_bean: '24' }).L.flow; const s = S.create(f, { seed: 2 }); s.advance(30);
      return f.choke.flowLimited === true && s.getState().alarms.some(a => a.id === 'CHOKE_LIMIT');
    }],
    ['concat-round7: FILES = 31, 32, 38 and the build keeps the 38 banner', () => {
      const C = require('./concat-round7.js');
      const out = C.build({ read: f => f === '38-wts-live.js' ? fs.readFileSync(path.join(ROOT, f), 'utf8') : '(function () {\n})();\n// === SELF-TEST ===\n', log: { log() {}, warn() {} } });
      return C.FILES.join(',') === '31-wts-sim.js,32-wts-3d.js,38-wts-live.js' && /BEGIN 38-wts-live/.test(out) && !/\[38-wts-live\] self-test/.test(out) || 'concat';
    }],
    ['inject-round7: insert after Round-6 END, then idempotent replace, CRLF throughout', () => {
      const I7 = require('./inject-round7.js'); const html = patchedHtml();
      const r1 = I7.inject(html, '\n// blob\n'), r2 = I7.inject(r1.out, '\n// blob v2\n'), r3 = I7.inject(r2.out, '\n// blob v2\n');
      const lf = s => /(^|[^\r])\n/.test(s);
      // First pass inserts on a pre-integration host and replaces once Round 7 is integrated.
      return (r1.mode === 'insert' || r1.mode === 'replace') && r2.mode === 'replace' && r2.out === r3.out && !lf(r1.out) && !lf(r3.out) &&
        r3.out.indexOf(I7.END) < r3.out.indexOf('// ── Well Test Simulator ──') && r3.out.indexOf(I7.ANCHOR_PATTERN) < r3.out.indexOf(I7.START) || 'inject';
    }],
  ];
};

const SECTIONS = { A: SECTION_A, B: SECTION_B, C: SECTION_C };

// ─── SECTION X — cross-file contracts (runner-owned; runs after every present file loaded) ──
// Feeds a REAL WTS_sim snapshot to the consumers, so a producer/consumer drift fails here.
const SECTION_X = (G) => {
  const S = G.WTS_sim, T = G.WTS_3d, L = G.WTS_live, out = [];
  if (!S) return out;
  const real = () => { const s = S.create(S.SAMPLE_FLOW, { seed: 1 }); for (let i = 0; i < 90; i++) s.advance(20); return s.getState(); };
  const nonFinite = (o, p, bad) => {
    if (typeof o === 'number') { if (!isFinite(o)) bad.push(p); return; }
    if (o && typeof o === 'object') for (const k in o) nonFinite(o[k], p ? p + '.' + k : k, bad);
  };
  if (T && T._internals) {
    const I = T._internals;
    if (typeof I.fakeSnapshot === 'function') out.push(['X: every path in 32 fakeSnapshot exists in the real snapshot (same type)', () => {
      const miss = [];
      const walk = (a, b, p) => {
        if (a === null || typeof a !== 'object') { if (b === undefined) miss.push(p); else if (a !== null && b !== null && typeof a !== typeof b) miss.push(p + ':' + typeof b); return; }
        if (b === undefined || b === null) { miss.push(p); return; }
        if (Array.isArray(a)) { if (a.length && b.length) walk(a[0], b[0], p + '[0]'); return; }
        for (const k in a) walk(a[k], b[k], p ? p + '.' + k : k);
      };
      walk(I.fakeSnapshot(), real(), '');
      return miss.length === 0 || miss.slice(0, 8).join(', ');
    }]);
    if (Array.isArray(I.NULLABLE)) out.push(['X: 32 NULLABLE list equals WTS_sim.NULLABLE', () => {
      return JSON.stringify(I.NULLABLE.slice().sort()) === JSON.stringify(S.NULLABLE.slice().sort()) || 'differs';
    }]);
    if (typeof I.fakeSnapshot === 'function') out.push(['X: every path in 32 fakeSnapshot with DS-101 / T-202 in (flushing) exists in the real snapshot (same type)', () => {
      const miss = [], st = real();
      const walk = (a, b, p) => {
        if (a === null || typeof a !== 'object') { if (b === undefined) miss.push(p); else if (a !== null && b !== null && typeof a !== typeof b) miss.push(p + ':' + typeof b); return; }
        if (b === undefined || b === null) { miss.push(p); return; }
        if (Array.isArray(a)) { if (a.length && b.length) walk(a[0], b[0], p + '[0]'); return; }
        for (const k in a) walk(a[k], b[k], p ? p + '.' + k : k);
      };
      walk(I.fakeSnapshot(9000, { desander: true, surge2: true, flushing: true }), st, '');
      return miss.length === 0 || miss.slice(0, 8).join(', ');
    }]);
    if (typeof I.normalize === 'function') out.push(['X: 32 normalize(real snapshot) yields only finite numbers', () => {
      const bad = []; nonFinite(I.normalize(real()), '', bad); return bad.length === 0 || bad.slice(0, 6).join(', ');
    }]);
    if (T.STATUS_MAP) out.push(['X: STATUS_MAP covers every sim alarm severity', () => ['trip', 'alarm', 'warn', 'hyd', 'info'].every(k => typeof T.STATUS_MAP[k] === 'string')]);
  }
  if (L) {
    if (typeof L.liveNodes === 'function') out.push(['X: 38 liveNodes(real) → 10 calc-shaped nodes with finite P/T', () => {
      const n = L.liveNodes(real()); return Array.isArray(n) && n.length === 11 && n.every(x => isFinite(x.P) && isFinite(x.T));
    }]);
    if (typeof L.liveSegs === 'function') out.push(['X: 38 liveSegs(real) → 6 calc-shaped segments with finite vel', () => {
      const s = L.liveSegs(real()); return Array.isArray(s) && s.length === 6 && s.every(x => isFinite(x.vel) && isFinite(x.vPct));
    }]);
    if (typeof L.statusOf === 'function') out.push(['X: 38 statusOf over a real tripped snapshot', () => {
      const s = S.create(S.SAMPLE_FLOW, { seed: 2 }); s.advance(60); s.setFault('pcvStuckClosed', true); s.advance(10);
      const r = L.statusOf('separator', s.getState().alarms); return r === 'alarm' || 'got ' + r;
    }]);
  }
  return out;
};

// ─── runner ───────────────────────────────────────────────────────────────────
let pass = 0, fail = 0, skipped = 0;
const report = (ok, name, msg) => {
  if (ok) pass++; else fail++;
  if (!ok || VERBOSE) console.log((ok ? '  ok   ' : '  FAIL ') + name + (msg && msg !== true ? ' — ' + msg : ''));
};
const runCheck = (name, fn, G) => {
  let r; try { r = fn(G); } catch (e) { r = (e && e.message) || String(e); }
  report(r === true || (r !== false && r !== undefined && typeof r !== 'string' && !!r), name, typeof r === 'string' ? r : '');
};

const spy = [];
const shared = newContext(makeHostStub(spy));
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
for (const suite of SUITES) {
  const prefix = suite.file.slice(0, 2);
  if (ONLY.length && ONLY.indexOf(prefix) < 0) continue;
  const p = path.join(ROOT, suite.file);
  if (!fs.existsSync(p)) { skipped++; console.log(`[skip] ${suite.file} not present yet`); continue; }
  const src = fs.readFileSync(p, 'utf8');
  console.log(`[${suite.label}]`);
  try { new vm.Script(src, { filename: suite.file }); } catch (e) {        // unparsable (e.g. mid-edit): one failure, no cascade
    report(false, `${suite.file} parses`, e.message);
    continue;
  }

  // 1. file as-is (module + self-test) in a fresh context
  {
    const { sb, cap } = newContext({ process: { env: {}, exitCode: 0 }, setTimeout, clearTimeout, setInterval, clearInterval });
    if (suite.ns !== 'WTS_sim' && shared.sb.WTS_sim) sb.WTS_sim = shared.sb.WTS_sim;   // 32/38 self-tests may use WTS_sim
    const t0 = Date.now();
    let threw = null;
    try { vm.runInContext(src, sb, { filename: suite.file, timeout: 120000 }); } catch (e) { threw = e; }
    let r = parseSelfTest(cap.lines, suite.label);
    for (let waited = 0; !r && !threw && waited < 20000; waited += 20) { await sleep(20); r = parseSelfTest(cap.lines, suite.label); }
    if (VERBOSE) cap.lines.forEach(l => console.log('    | ' + l));
    report(!threw, `${suite.file} runs without throwing`, threw ? threw.message : '');
    report(!!r && r.pass === r.total && r.total > 0, `${suite.label} self-tests`,
      r ? `${r.pass}/${r.total} passed in ${Date.now() - t0} ms` : 'no "[' + suite.label + '] self-test N/M passed" line');
    if (r && r.pass !== r.total) cap.lines.filter(l => /FAIL/.test(l)).forEach(l => console.log('    ' + l.trim()));
  }

  // 2. shared source rules
  sourceRules(src, suite).forEach(([n, fn]) => runCheck(`${suite.file}: ${n}`, fn, shared.sb));

  // 3. stripped module into the shared (injection-order) context + load-time rule
  const mod = stripSelfTest(src);
  if (mod === null) { report(false, `${suite.file}: stripped load`, 'no self-test marker'); continue; }
  spy.length = 0;
  let threw = null;
  try { vm.runInContext(mod, shared.sb, { filename: suite.file + ' (stripped)' }); } catch (e) { threw = e; }
  report(!threw, `${suite.file}: stripped module loads in the host-like stub`, threw ? threw.message : '');
  report(spy.length === 0, `${suite.file}: load touches no DOM / timers / storage / listeners`, spy.length ? [...new Set(spy)].join(',') : '');
  report(!!shared.sb[suite.ns] && typeof shared.sb[suite.ns] === 'object', `${suite.file}: window.${suite.ns} defined`);
  if (suite.ns === 'WTS_sim' && shared.sb.WTS_sim && shared.sb.WTS_sim.deepClone) {
    shared.sb.WTS_TEST_FIXTURE = shared.sb.WTS_sim.deepClone(shared.sb.WTS_sim.SAMPLE_FLOW);
  }
  if (threw || !shared.sb[suite.ns]) continue;

  // 4. owner section
  const sec = SECTIONS[suite.owner];
  if (sec) sec(shared.sb, src).forEach(([n, fn]) => runCheck(n, fn, shared.sb));
}

// 5. cross-file contracts (only meaningful once more than one file is loaded)
if (!ONLY.length || ONLY.length > 1) {
  const xs = SECTION_X(shared.sb);
  if (xs.length) { console.log('[cross-file]'); xs.forEach(([n, fn]) => runCheck(n, fn, shared.sb)); }
}

console.log(`[wts3d-test] ${pass}/${pass + fail} checks passed` + (skipped ? ` (${skipped} file${skipped > 1 ? 's' : ''} not present, skipped)` : ''));
if (fail) process.exitCode = 1;
})().catch(e => { console.error('[wts3d-test] runner error', e); process.exitCode = 1; });
