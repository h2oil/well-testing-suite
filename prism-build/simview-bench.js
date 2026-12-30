#!/usr/bin/env node
// simview-bench.js — looks at and measures the pictures of the well test simulator (contract of the new pictures, 6.3). Prints and exits; not part of the page.
// It builds the page from the sources in memory, opens it in Chromium, runs the engine to the state of a case of tests/_simview-cases.js and mounts a
// picture through the door (WTS_simView) in a bare box. Nothing in the tree is written. `node prism-build/simview-bench.js` prints the use.
'use strict';
const fs = require('fs'), path = require('path'), os = require('os');
const P = require('./pw-session.js'), LIM = require('./tests/_simview-limits.js'), CASES = require('./tests/_simview-cases.js').CASES;
const USE = `
simview-bench — pictures and measurements of the simulator views. On the shared machine always through slot.sh.

  node prism-build/simview-bench.js --pic cad --case R01 --box 1156x637 --out DIR

What to show
  --pic ID[,ID]      cad, pid, inside, train, lineup, ratings, cams, walk, classic3d, any registered picture (ready or not), standin (a plain test picture
                     of this tool), or demolook, demoworld, demoflat (tests/_simview-demo.js: the pieces of the common base)
  --case LIST        R01 … R32, S01 … S22, F01 … F16 (contract chapter 4); W01 … W07 = Modbus data; P10 = long numbers;
                     a letter (R, S, F, W), a range (R01-R08), all; comma between them. Default R01
  --live             the same as --case W
  --box WxH[,WxH]    (or --size) size of the box in px, or P01 … P06 of contract 4.5 (P01b, P02b, P05b = the second size). Default P01
  --inp K=V[,K=V]    page inputs on top of the case, for example wts_Psep=400
  --metric           Metric units               --run S          let the engine run on for S seconds of real time before the picture
How to show it (through the methods of the picture)
  --zoom F           zoomBy(F)                  --view NAME      view(NAME)
  --focus ID         focus(ID)                  --select ID      select(ID)
  --overlay MODE     setOverlay                 --labels MODE    setLabels
  --opt K[=V]        setOption, e.g. section    --quality Q      setQuality; for --time too
  --insets T,B,L,R   covered px                 --card X,Y,W,H   an open card
  --scale N          device pixels per px (1)   --crop X,Y,W,H   only this part of the box (px of the box)
  --eval CODE        code run before the picture; knows handle, sim, state, box, live
What to write (into --out, default a new folder in the temporary directory)
  (always)           <pic>-<case>-<box>.png
  --sheet [N]        contact sheets of all cases, N in a row (3), 12 to a sheet; --only-sheet leaves the single pictures out
  --reuse            one handle for all cases, so that changes of the spread while running are seen
  --report           the report picture (snapshot()), its size, ground, time, and what the page's report collector takes
  --text             smallest letters, texts that touch, stick out, lie under toolbar or card or have a
                     line of the sheet running through them, broken words, field units in Metric; only texts of the page, not those in a 3D scene
  --time             script time per picture, draw calls, triangles, lines, writes; running x10 and x600, while the view is moved, paused;
                     processor brake 1 and 4. --secs N per run (6), --runs N (1; the contract asks for 3, best counts)
  --life [N]         N (25) times mount and dispose: memory, page nodes, listeners
  --strict           exit code 1 when a limit of tests/_simview-limits.js is broken
All results also go to bench.json. A picture that fails to mount, or an error in the page, always gives exit code 1.
Graphics are software here: --time counts the graphics calls and leaves the drawing out; it measures script time only. "lines" are outline pieces: plain graphics lines, and pieces drawn many at once as one small rectangle each.
`;
const BOX = { P01: [1156, 637], P01b: [1406, 637], P02: [996, 457], P02b: [1246, 457], P03: [1408, 700], P04: [364, 480], P05: [864, 476], P05b: [554, 480], P06: [1124, 558] };

// ═══ options ════════════════════════════════════════════════════════════
const FLAGS = { metric: 1, live: 1, 'only-sheet': 1, reuse: 1, report: 1, text: 1, time: 1, strict: 1, help: 1 }, WITH = 'pic case box inp run zoom view focus select overlay labels opt quality insets card scale crop eval out secs runs'.split(' '), MAYBE = { sheet: 3, life: 25 };
function options(argv) {
  const o = { pic: null, case: 'R01', box: 'P01', scale: 1, secs: 6, runs: 1 };
  for (let i = 0; i < argv.length; i++) {
    const m = /^--([\w-]+)(?:=([\s\S]*))?$/.exec(argv[i]); if (!m) throw new Error('what is "' + argv[i] + '"?'); const k = m[1];
    if (k === 'size') { const v = m[2] !== undefined ? m[2] : argv[++i]; if (v === undefined) throw new Error('--size needs a value'); o.box = v; } else if (FLAGS[k]) o[k.replace('only-sheet', 'onlySheet')] = true;
    else if (k in MAYBE) o[k] = m[2] !== undefined ? +m[2] : /^\d+$/.test(argv[i + 1] || '') ? +argv[++i] : MAYBE[k];
    else if (WITH.indexOf(k) >= 0) { const v = m[2] !== undefined ? m[2] : argv[++i]; if (v === undefined) throw new Error('--' + k + ' needs a value'); o[k] = v; } else throw new Error('unknown option --' + k);
  }
  const ns = (v, n, t) => { const a = String(v).split(',').map(Number); if (a.length !== n || a.some((x) => !isFinite(x))) throw new Error(t + ' needs ' + n + ' numbers'); return a; };
  o.live && (o.case = 'W'); o.pics = o.pic ? o.pic.split(',') : [];
  o.boxes = o.box.split(',').map((b) => { const m = /^(\d+)x(\d+)$/.exec(b); const s = BOX[b] || (m && [+m[1], +m[2]]); if (!s) throw new Error('box ' + b); return { name: b, w: s[0], h: s[1], insets: b === 'P06' ? [98, 76, 0, 0] : [0, 0, 0, 0] }; });
  if (o.insets) { const v = ns(o.insets, 4, '--insets'); o.boxes.forEach((b) => { b.insets = v; }); } if (o.card) o.cardBox = ns(o.card, 4, '--card'); if (o.crop) o.cropBox = ns(o.crop, 4, '--crop');
  ['scale', 'secs', 'runs', 'zoom', 'run'].forEach((k) => { if (o[k] !== undefined) { o[k] = +o[k]; if (!isFinite(o[k])) throw new Error('--' + k + ' needs a number'); } });
  o.inputs = {}; if (o.inp) o.inp.split(',').forEach((p) => { const i = p.indexOf('='); o.inputs[p.slice(0, i)] = p.slice(i + 1); });
  o.cases = caseList(o.case); return o;
}
const EXTRA = [['W01', 'Form data in Mini WellOS'], ['W02', 'No variable linked'], ['W03', 'Six tags of the plain surge tank template'], ['W04', 'All 37 variables good'], ['W05', 'Stale, bad and waiting'], ['W06', 'SDV-101 shut while the meter reads'], ['W07', 'HIHI alarm on the separator pressure'], ['P10', 'Long numbers']];
function caseList(t) {
  const all = CASES.map((c) => [c.id, c.name]).concat(EXTRA), out = [];
  t.split(',').forEach((p) => { const r = /^([A-Z]\d+)-([A-Z]\d+)$/.exec(p); const hit = all.filter(([id]) => p === 'all' || id === p || (/^[RSFW]$/.test(p) && id[0] === p) || (r && id[0] === r[1][0] && id >= r[1] && id <= r[2])); if (!hit.length) throw new Error('no case ' + p); hit.forEach((h) => { if (!out.some((x) => x.id === h[0])) out.push({ id: h[0], name: h[1] }); }); });
  return out;
}

// ═══ in the page ════════════════════════════════════════════════════════
// before anything else: counts what is sent to the graphics card, and leaves it out while __gl.off is set
function glCounter() {
  const g = window.__gl = { off: false, calls: 0, tris: 0, lines: 0 }, G = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype; if (!G) return;
  const add = (m, n, k) => { g.calls++; k = k || 1; if (m === 4) g.tris += n / 3 * k; else if (m === 5 || m === 6) g.tris += Math.max(0, n - 2) * k; else if (m === 1) g.lines += n / 2 * k; else if (m === 2 || m === 3) g.lines += Math.max(0, n - (m === 3 ? 1 : 0)) * k; };
  const wrap = (name, f) => { const o = G[name]; G[name] = function () { if (f) f.apply(null, arguments); if (!g.off) return o.apply(this, arguments); }; };
  wrap('drawElements', (m, n) => add(m, n)); wrap('drawArrays', (m, a, n) => add(m, n)); wrap('drawElementsInstanced', (m, n, t, o, k) => { if (m === 4 && n === 6 && k > 100) { g.calls++; g.lines += k; } else add(m, n, k); }); wrap('drawArraysInstanced', (m, a, n, k) => add(m, n, k)); wrap('drawRangeElements', (m, a, b, n) => add(m, n)); wrap('clear'); wrap('readPixels');
}
// a plain picture that keeps every rule of the contract: the twelve items as boxes with their main readings. For trying out this tool; shows how little a handle needs
function standin() {
  const V = window.WTS_simView, NS = 'http:' + '//www' + '.w3.org/2000/svg'; if (V.def('standin')) return;
  V.register({ id: 'standin', kind: '2d', label: 'Stand-in', ready: false, needs: [], css: '.wsv .si-box{fill:#fff;stroke:var(--wsv-ink);stroke-width:1.5}.wsv .si-out{fill:#f1f3f4;stroke-dasharray:4 3}.wsv .si-alarm{stroke:var(--wsv-alarm);stroke-width:4}.wsv .si-warn{stroke:var(--wsv-warn);stroke-width:4}.wsv .si-sel{stroke:var(--wsv-sel);stroke-width:4}',
    mount: function (el, o) {
      const R = window.WTS_simRig, IDS = Object.keys(R.TABLE.items).slice(0, 12), n = (t, a, p) => { const e = document.createElementNS(NS, t); for (const k in a) e.setAttribute(k, a[k]); p.appendChild(e); return e; };
      let root = document.createElement('div'), cell = {}, last = null, tView = -1, z = 1, sel = null, over = false, paused = false, W = 1, H = 1, ins = o.insets, head, svg, car; root.className = 'wsv rp-skip'; el.appendChild(root);
      const put = (t, s) => { if (t.firstChild.nodeValue !== s) t.firstChild.nodeValue = s; }, set = (e, k, v) => { if (e.getAttribute(k) !== v) e.setAttribute(k, v); };
      const text = (p, x, y, size, bold) => { const t = n('text', { x, y, 'font-size': size, 'font-weight': bold ? 700 : 400, fill: 'currentColor' }, p); t.appendChild(document.createTextNode('')); return t; };
      const box = () => { const s = 1 / z; set(svg, 'viewBox', [600 - 600 * s, 375 - 375 * s, 1200 * s, 750 * s].join(' ')); };
      const words = (v, id) => { const it = v.items[id]; if (it.draw !== 'in') return [it.draw === 'out' ? 'taken out' : '', it.to ? 'to ' + it.to : '', '']; const r = R.TABLE.items[id].main.map((q) => (q.slice(0, 2) === 'v:' ? R.valveText(v.valves[q.slice(2)], o.fmt) : R.readText(v.reads[q], o.fmt))); return [r[0] || '', r[1] || '', it.words[0] || (it.alarms.length ? '⚠ ' + (v.tags[it.tag] || 'alarm') : '')]; };
      const paint = (v) => { IDS.forEach((id) => { const c = cell[id], it = v.items[id], w = words(v, id); set(c.g, 'display', it.draw === 'absent' ? 'none' : 'inline'); set(c.r, 'class', 'si-box' + (it.draw === 'out' ? ' si-out' : '') + (sel === id ? ' si-sel' : it.status === 'alarm' ? ' si-alarm' : it.status === 'warn' ? ' si-warn' : '')); w.forEach((s, i) => put(c.t[i], s || ' ')); }); put(head, v.src === 'none' ? 'No data yet' : v.src === 'live' ? 'Modbus data' : 'Simulator, ' + v.page.clock + (v.page.running ? '' : ', paused')); };
      const h = { stats: { quality: 'high', drawCalls: 0, triangles: 0, dpr: 1, lowPerf: false }, caps: { live: true, views: [['overview', 'Overview', '0']], overlays: ['phase'], labels: ['all'], quality: ['auto'], orbit: false, zoom: true, options: [], shows: [] },
        frame: (s, dt, live) => { if (over || paused) return; const t = performance.now(); if (t - tView < 100) return; tView = t; const v = R.view(s, live ? { live } : undefined); if (last && !R.diff(last, v).any) return; last = v; paint(v); },
        setPaused: (b) => { paused = !!b; if (!b) tView = -1; }, resize: () => { if (over || !el.clientWidth) return; W = el.clientWidth; H = el.clientHeight; svg.style.cssText = 'position:absolute;left:' + ins.left + 'px;top:' + ins.top + 'px;width:' + (W - ins.left - ins.right) + 'px;height:' + (H - ins.top - ins.bottom) + 'px'; }, setInsets: (i) => { if (!over) { ins = i; h.resize(); } }, setInteraction: () => {}, select: (id) => { sel = id; if (last) paint(last); }, focus: (id) => !!(cell[id] && last && last.items[id].draw !== 'absent'), view: () => { z = 1; box(); }, fit: () => { z = 1; box(); }, zoomBy: (f) => { z = Math.max(1, Math.min(8, z * f)); box(); return true; },
        setOverlay: () => false, setLabels: () => false, setQuality: () => false, setAutoOrbit: () => false, setOption: () => false, setReducedMotion: () => {}, refreshUnits: () => { if (last) paint(last); }, legend: () => ({ mode: 'phase', min: 0, max: 0, unit: '', stops: [], services: [], signs: [] }), snapshot: () => (over ? null : car.snapshot()),
        dispose: () => { over = true; car.end(); root.remove(); } }; Object.defineProperty(h, 'disposed', { get: () => over }); Object.defineProperty(h, 'compilePending', { get: () => 0 });
      const report = () => { const v = R.view(o.getState(), o.getLive() ? { live: o.getLive() } : undefined), c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 2400; c.height = 1500; x.fillStyle = '#fff'; x.fillRect(0, 0, 2400, 1500); x.fillStyle = '#20262b'; x.font = '700 40px Arial'; x.fillText('Stand-in, ' + (v.src === 'live' ? 'Modbus data' : 'Simulator, test time ' + v.page.clock), 60, 80); IDS.forEach((id, i) => { if (v.items[id].draw === 'absent') return; const X = 60 + (i % 4) * 580, Y = 140 + Math.floor(i / 4) * 440; x.strokeStyle = '#20262b'; x.lineWidth = 3; x.strokeRect(X, Y, 540, 380); x.fillText([v.items[id].tag].concat(words(v, id)).join('  ').slice(0, 24), X + 20, Y + 60); }); return c.toDataURL('image/png'); };
      return V.steps([() => { svg = n('svg', { viewBox: '0 0 1200 750', role: 'group', 'aria-label': 'Stand-in' }, root); head = text(svg, 20, 30, 20, true); put(head, 'No data yet');
        IDS.forEach((id, i) => { const g = n('g', { transform: 'translate(' + (20 + (i % 4) * 295) + ' ' + (50 + Math.floor(i / 4) * 230) + ')' }, svg), r = n('rect', { width: 275, height: 210, class: 'si-box' }, g), b = text(g, 14, 34, 22, true); put(b, R.TABLE.items[id].tag); if (o.onPick) g.addEventListener('click', () => o.onPick(id)); cell[id] = { g, r, t: [text(g, 14, 84, 22), text(g, 14, 124, 22), text(g, 14, 164, 20)] }; }); car = V.carrier(el, report); h.resize(); }], { gone: () => over }).then(() => h);
    } });
}
// the workings: cases, mounting, frames, checks
function workings() {
  const S = window.__sb = { env: null, h: null, sim: null, live: null, host: 'sim', errors: [], log: [] }, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), raf = () => new Promise((r) => requestAnimationFrame(r)), $ = (q) => document.querySelector(q);
  addEventListener('error', (e) => S.errors.push(e.message)); addEventListener('unhandledrejection', (e) => S.errors.push(String((e.reason && e.reason.message) || e.reason)));
  const app = { win: window, toWin: (o) => o, find: $, findAll: (q) => Array.from(document.querySelectorAll(q)), el: (id) => document.getElementById(id), click: (e) => e.click(), flush() {} };
  const good = (o) => { const r = {}; Object.keys(o).forEach((k) => { r[k] = { v: o[k], q: 'good', tag: k.toUpperCase(), ts: Date.now() }; }); return r; };
  const SIX = { whp: 2403, wht: 171, surge_p: 21, surge_t: 118, surge_dp: 14.2, ann_p: 310 };
  const ALL = { whp: 3000, wht: 180, ann_p: 100, bhp: 5200, bht: 240, esd_open: 1, esd_tripped: 0, choke_bean: 32, choke_dn_p: 158, heater_t: 150, heater_bypass: 0, sep_p: 151, sep_t: 149, sep_liq_lvl: 56, sep_int_lvl: 27, sep_oil_lvl: 34, lcv_oil: 100, lcv_water: 0, pcv_sep: 49, gas_rate: 9.9, oil_rate: 1010, water_rate: 0,
    flare_rate: 9.8, flare_p: 5, surge_p: 24, surge_t: 140, surge_dp: 12, surge_lvl_a: 38, surge_lvl_b: 50, xv201a: 1, xv201b: 0, pump_running: 1, gauge_lvl_a: 35, gauge_lvl_b: 0, xv301a: 1, xv301b: 0, p201_running: 0 };
  const LIVE = { W02: () => ({ vars: {}, alarms: [] }), W03: () => ({ vars: good(SIX), alarms: [] }), W04: () => ({ vars: good(ALL), alarms: [] }), W06: () => ({ vars: good({ esd_open: 0, gas_rate: 5 }), alarms: [] }),
    W05: () => ({ vars: Object.assign(good({ pcv_sep: 50, sep_t: 149 }), { sep_p: { v: 148, q: 'stale', tag: 'SEP_P', ts: Date.now() - 60000 }, whp: { v: 9999, q: 'bad', tag: 'WHP', ts: Date.now() }, gas_rate: { v: null, q: 'init', tag: 'QG', ts: null } }), alarms: [] }),
    W07: () => ({ vars: good({ sep_p: 171, whp: 2990, gas_rate: 9.4 }), alarms: [{ key: 'sep_p', level: 'HIHI', tag: 'SEP_P', msg: 'SEP_P 171 psig above 165', active: true, acked: false }] }) };
  const caseOf = (id) => window.__cases.CASES.find((c) => c.id === id) || { id, rig: {}, inp: id === 'P10' ? { wts_Pwh: '14950', wts_Qg: '118', wts_Psep: '1439', wts_bean: '64' } : undefined };
  S.flows = async (ids, inp) => { S.inp = inp; WTS_nav('wts'); await sleep(700); S.env = window.__cases.open(app); ids.forEach((id) => { if (!LIVE[id]) window.__cases.flowFor(S.env, Object.assign({}, caseOf(id).inp, inp)); }); };
  S.stage = (w, h, metric) => { WTS_units.setSystem(metric ? 'metric' : 'imperial'); WTS_nav('privacy'); Array.from(document.body.children).forEach((e) => { if (e.id !== 'sb_out') e.style.visibility = 'hidden'; }); document.documentElement.style.overflow = document.body.style.overflow = 'hidden';
    let c = document.getElementById('sb_out'); if (!c) { c = document.createElement('div'); c.id = 'sb_out'; c.className = 'card'; document.body.appendChild(c); } c.style.cssText = 'position:fixed;left:0;top:0;margin:0;padding:0;border:0;border-radius:0;background:#fff;overflow:hidden;z-index:2147483000;width:' + w + 'px;height:' + h + 'px'; c.innerHTML = '<div id="sb_box" style="position:absolute;inset:0;overflow:hidden"></div>'; };
  S.load = (id) => { S.host = id[0] === 'W' ? 'wellos' : 'sim'; if (LIVE[id]) { S.sim = null; S.live = Object.assign({ at: Date.now() }, LIVE[id]()); return { key: 'live' }; } const c = caseOf(id), t = performance.now(); S.live = null; S.sim = window.__cases.play(S.env, Object.assign({}, c, { inp: Object.assign({}, c.inp, S.inp) })); const V = WTS_simRig.view(S.state()); return { key: V.key, clock: V.page.clock, alarms: V.alarms.length, ms: Math.round(performance.now() - t) }; };
  // the past of the engine's own points, as the simulator page gives it (its record of the other readings is not there)
  S.past = (ref, sec) => { const q = { 'wh.p': ['Pwh', 1], 'wh.t': ['Twh', 1], 'ck.pout': ['Pchoke', 1], 'sep.p': ['Psep', 1], 'lvl.v101': ['c1Frac', 100], 'lvl.iface': ['ifaceFrac', 100], 'lvl.bucket': ['bucketFrac', 100], 't201.p': ['surgeP', 1], 'lvl.t201a': ['surgeFracA', 100], 'lvl.t201b': ['surgeFracB', 100], 'lvl.t301a': ['gaugeFracA', 100], 'lvl.t301b': ['gaugeFracB', 100], 'lp.now': ['qgLP', 1] }[ref]; if (!S.sim || !q) return null; const h = S.sim.getHistory(q[0]), t = S.sim.getState().t; return h.t.map((x, i) => ({ t: x - t, v: h.y[i] * q[1] })).filter((p) => p.t >= -(sec || 3600)); };
  S.state = () => (S.sim ? S.sim.getState() : null);
  S.mount = async (id, m) => { const L = WTS_live, sim = S.host === 'sim', slow = [], po = window.PerformanceObserver ? new PerformanceObserver((l) => l.getEntries().forEach((e) => slow.push(Math.round(e.duration)))) : null; try { po && po.observe({ entryTypes: ['longtask'] }); } catch (e) {} S.log = [];
    const o = { host: S.host, fmt: L.fmtU, fmtParts: L.fmtParts, units: { get system() { return WTS_units.getSystem(); }, conv: L.unitsConv }, getState: S.state, onError: (e, f) => S.errors.push((f ? 'fatal: ' : '') + ((e && (e.code || e.message)) || e)), quality: m.quality || 'auto', labels: m.labels || 'all', overlay: m.overlay || 'phase', orbit: false, reducedMotion: false, intro: false, insets: m.insets, options: m.options, history: S.past, store: (n, v) => S.log.push(['store', n, v]) };
    if (sim) { o.onPick = (i, d) => S.log.push(['pick', i, d || null]); o.onAction = (a) => S.log.push(['action', a]); o.onStats = () => {}; } o.getLive = () => S.live;
    const t = performance.now(); try { S.h = await WTS_simView.mount(id, document.getElementById('sb_box'), o); } catch (e) { return { error: (e.code || '') + ' ' + e.message }; } const ms = Math.round(performance.now() - t); S.h.setInteraction({ max: false }); S.h.setPaused(false); S.h.setInsets(m.insets); await raf(); await sleep(0); po && po.disconnect();
    return { ms, longest: slow.length ? Math.max.apply(null, slow) : 0, caps: S.h.caps }; };
  // the drive of the page: one frame() per animation frame. The engine moves only when asked (secs of real time)
  S.frames = async (ms, least, go) => { const t0 = performance.now(); let n = 0, last = t0; while (performance.now() - t0 < ms || n < least) { await raf(); const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000); last = t; if (go && S.sim) S.sim.step(dt); S.h.frame(S.live ? null : S.state(), dt, S.live); n++; if (n > 5000) break; } return n; };
  S.settle = async () => { await S.frames(700, 8); for (let i = 0; i < 40 && S.h.compilePending; i++) await S.frames(200, 2); await S.frames(150, 3); };
  S.apply = async (m) => { const h = S.h, no = []; if (!m.overlay && !m.labels && !m.view && !m.select && !m.focus && !m.zoom && !m.eval && !Object.keys(m.options || {}).length) return no; const does = (n, r) => { if (r === false) no.push(n); }; if (m.overlay) does('overlay ' + m.overlay, h.setOverlay(m.overlay)); if (m.labels) does('labels ' + m.labels, h.setLabels(m.labels)); Object.keys(m.options || {}).forEach((k) => does('option ' + k, h.setOption(k, m.options[k]))); if (m.view) does('view ' + m.view, h.view(m.view)); if (m.select) does('select ' + m.select, h.select(m.select)); if (m.focus) does('focus ' + m.focus, h.focus(m.focus)); if (m.zoom) does('zoom', h.zoomBy(m.zoom)); if (m.eval) await new Function('handle', 'sim', 'state', 'box', 'live', 'return (async()=>{' + m.eval + '})()')(h, S.sim, S.state(), document.getElementById('sb_box'), S.live); await S.frames(1100, 6); await S.settle(); return no; };
  S.end = () => { if (S.h) { S.h.dispose(); S.h = null; } const b = document.getElementById('sb_box'), left = b ? b.children.length : 0, css = document.querySelectorAll('#wsv-css').length; return { left, css }; };

  // ── texts ──
  S.texts = (m) => {
    const box = document.getElementById('sb_box'), B = box.getBoundingClientRect(), cx = document.createElement('canvas').getContext('2d'), out = [], cut = [], w = document.createTreeWalker(box, NodeFilter.SHOW_TEXT), r = document.createRange();
    for (let nd = w.nextNode(); nd; nd = w.nextNode()) {
      const s = nd.nodeValue.replace(/\s+/g, ' ').trim(), e = nd.parentElement; if (!s || !e || e.closest('style,title,desc,defs')) continue; r.selectNodeContents(nd); const q = r.getBoundingClientRect(); if (q.width < 0.5 || q.height < 0.5) continue; const cs = getComputedStyle(e); if (cs.visibility !== 'visible') continue;
      let C = { l: B.left, t: B.top, r: B.right, b: B.bottom }, hid = false; for (let p = e; p && p !== box; p = p.parentElement) { const c = p === e ? cs : getComputedStyle(p); if (+c.opacity < 0.05 || c.display === 'none' || /inset\(50%/.test(c.clipPath)) { hid = true; break; } if (c.overflow !== 'visible' && c.display !== 'inline' && !/^(g|text|tspan)$/i.test(p.tagName)) { const x = p.getBoundingClientRect(); C = { l: Math.max(C.l, x.left), t: Math.max(C.t, x.top), r: Math.min(C.r, x.right), b: Math.min(C.b, x.bottom) }; } }
      if (hid || q.right <= C.l + 0.5 || q.left >= C.r - 0.5 || q.bottom <= C.t + 0.5 || q.top >= C.b - 0.5) continue;
      let k = 1, turn = false, skew = false; if (e.getScreenCTM && e.ownerSVGElement) { const M = e.getScreenCTM(); if (M) { k = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)); turn = Math.abs(M.b) + Math.abs(M.c) > 0.01 * k; skew = Math.abs(M.a * M.c + M.b * M.d) > 0.02 * k * k; } } else { let p = e; while (p && !p.offsetWidth) p = p.parentElement; if (p) k = p.getBoundingClientRect().width / p.offsetWidth || 1; }
      const px = parseFloat(cs.fontSize) * k; let t = q.top, b = q.bottom; cx.font = cs.fontStyle + ' ' + cs.fontWeight + ' 100px ' + cs.fontFamily; const M = cx.measureText(s); if (!turn && q.height < px * 1.9) { const u = q.height / (M.fontBoundingBoxAscent + M.fontBoundingBoxDescent); t = q.top + (M.fontBoundingBoxAscent - M.actualBoundingBoxAscent) * u; b = q.top + (M.fontBoundingBoxAscent + M.actualBoundingBoxDescent) * u; }
      const o = { e, skew, halo: /^stroke/.test(cs.paintOrder) && cs.stroke !== 'none', s, px: Math.round(px * 10) / 10, l: q.left - B.left, r: q.right - B.left, t: t - B.top, b: b - B.top }; out.push(o); if (q.left < C.l - 1 || q.right > C.r + 1 || t < C.t - 1 || b > C.b + 1) cut.push(s);
    }
    const clash = []; for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) { const a = out[i], b = out[j], x = Math.min(a.r, b.r) - Math.max(a.l, b.l), y = Math.min(a.b, b.b) - Math.max(a.t, b.t); if (x > m.over && y > m.over && !(a.s === b.s && Math.abs(a.l - b.l) < 0.6 && Math.abs(a.t - b.t) < 0.6)) clash.push({ a: a.s, b: b.s, px: [Math.round(x), Math.round(y)], at: [Math.round(Math.max(a.l, b.l)), Math.round(Math.max(a.t, b.t))] }); }
    // strokes of the sheet that run through a text; one that is covered there by a later filled shape, or a text with a halo, does not count
    const seen = [], shapes = Array.from(box.querySelectorAll('svg line,svg path,svg polyline,svg polygon,svg rect,svg circle,svg ellipse')).filter((e) => !e.closest('defs')).map((e) => ({ e, cs: getComputedStyle(e), q: e.getBoundingClientRect() })).filter((x) => x.q.width + x.q.height > 0 && x.cs.visibility === 'visible' && +x.cs.opacity > 0.05);
    shapes.forEach((x) => { x.filled = x.cs.fill !== 'none' && !/, 0\)$/.test(x.cs.fill) && +x.cs.fillOpacity > 0.95; }); 
    // b is painted after a: the order in the page, unless the layers they stand in have a z-index (the scales of Process train lie over its curves)
    const zOf = (e) => { const c = getComputedStyle(e); return c.position === 'static' ? 0 : parseInt(c.zIndex, 10) || 0; }, after = (a, b) => { let p = a, q = b; while (!p.parentNode.contains(b)) p = p.parentNode; while (q.parentNode !== p.parentNode) q = q.parentNode; const d = zOf(q) - zOf(p); return d ? d > 0 : !!(a.compareDocumentPosition(b) & 4); };
    shapes.forEach((x) => { if (x.cs.stroke === 'none' || !x.e.getTotalLength || !(parseFloat(x.cs.strokeWidth) > 0)) return; const near = out.filter((t) => !t.halo && !t.skew /* letters on a slanted face, as on the view cube, have a box larger than themselves */ && t.l + B.left < x.q.right + 1 && t.r + B.left > x.q.left - 1 && t.t + B.top < x.q.bottom + 1 && t.b + B.top > x.q.top - 1); if (!near.length) return; const M = x.e.getScreenCTM(), L = x.e.getTotalLength(), k = Math.sqrt(Math.abs(M.a * M.d - M.b * M.c)) || 1, n = Math.min(4000, Math.ceil(L * k / 1.5));
      for (let i = 0; i <= n && near.length; i++) { const p = x.e.getPointAtLength(L * i / (n || 1)), X = p.x * M.a + p.y * M.c + M.e, Y = p.x * M.b + p.y * M.d + M.f; for (let j = near.length - 1; j >= 0; j--) { const t = near[j]; if (X - B.left < t.l + 1.5 || X - B.left > t.r - 1.5 || Y - B.top < t.t + 1.5 || Y - B.top > t.b - 1.5) continue; if (shapes.some((f) => f !== x && f.filled && X > f.q.left && X < f.q.right && Y > f.q.top && Y < f.q.bottom && after(x.e, f.e) && after(f.e, t.e))) continue; near.splice(j, 1); seen.push(t.s); } } });
    const I = m.insets, c = I.card, under = out.filter((a) => a.t < I.top - 1 || a.b > B.height - I.bottom + 1 || a.l < I.left - 1 || a.r > B.width - I.right + 1 || (c && a.l < c.x + c.w && a.r > c.x && a.t < c.y + c.h && a.b > c.y)).map((a) => a.s);
    const all = out.map((a) => a.s), min = out.reduce((p, a) => (p === null || a.px < p.px ? a : p), null);
    return { count: out.length, smallest: min && { px: min.px, s: min.s }, small: out.filter((a) => a.px < m.least - 0.05).map((a) => a.px + ' ' + a.s), clash, cut, under, struck: seen, broken: all.filter((s) => /NaN|undefined|Infinity|\bnull\b|\[object/.test(s)), field: WTS_units.getSystem() === 'metric' ? all.filter((s) => /psi|°F|\bBPD\b|bbl|STB|scf|SCF|\bft\b|ft\/s/.test(s)) : [], list: all };
  };
  // ── the report picture ──
  S.report = async () => {
    const t = performance.now(), u = S.h.snapshot(), ms = Math.round(performance.now() - t); if (!u) return { error: 'snapshot() gave nothing' }; const i = new Image(); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let glass = 0; for (let k = 3; k < d.length; k += 4) if (d[k] < 255) glass++;
    const at = (X, Y) => { const k = (Y * c.width + X) * 4; return [d[k], d[k + 1], d[k + 2]].join(); }; let taken = null; if (typeof collectPageReport === 'function') { const m = collectPageReport(document.getElementById('sb_out').parentNode, { charts: true }), a = []; m.inputs.concat(m.results).forEach((q) => q.items.forEach((y) => { if (y.type === 'chart') a.push((y.svg ? 'svg ' : 'png ') + y.w + 'x' + y.h); })); taken = a; }
    return { url: u, ms, size: [i.width, i.height], glass, corners: [at(2, 2), at(c.width - 3, 2), at(2, c.height - 3), at(c.width - 3, c.height - 3)], kB: Math.round(u.length * 0.75 / 1024), taken };
  };
  // ── timing ──
  S.measure = async (m) => {
    const h = S.h, box = document.getElementById('sb_box'), a = [], gl = window.__gl, two = m.kind === '2d'; let wr = 0, waste = 0, added = 0, most = 0, pics = 0, tr = [], li = [], ca = []; if (S.sim) { S.sim.setSpeed(m.speed || 10); if (m.paused) S.sim.pause(); else S.sim.play(); } gl.off = true;
    for (let i = 0; i < 20; i++) { await raf(); h.frame(S.live ? null : S.state(), 0.016, S.live); } if (m.paused) await S.frames(1500, 10);
    const mo = new MutationObserver(() => {}); mo.observe(box, { attributes: true, attributeOldValue: true, characterData: true, characterDataOldValue: true, childList: true, subtree: true });
    const t0 = performance.now(); let last = t0, n = 0;
    while (performance.now() - t0 < m.ms) { await raf(); const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000); last = t; if (S.sim && !m.paused) S.sim.step(dt); mo.takeRecords(); const c0 = gl.calls, r0 = gl.tris, l0 = gl.lines, st = S.state(), x = performance.now(); h.frame(S.live ? null : st, dt, S.live); if (two) box.getBoundingClientRect(); const ms = performance.now() - x, R = mo.takeRecords(); n++; const drew = gl.calls - c0;
      R.forEach((q) => { if (q.type === 'childList') added += q.addedNodes.length; else if (q.oldValue === (q.type === 'attributes' ? q.target.getAttribute(q.attributeName) : q.target.nodeValue)) waste++; }); wr += R.length; most = Math.max(most, R.length); if (drew || R.length) { pics++; a.push(ms); if (drew) { ca.push(drew); tr.push(gl.tris - r0); li.push(gl.lines - l0); } } }
    const secs = (performance.now() - t0) / 1000; mo.disconnect(); gl.off = false; if (S.sim) { S.sim.setSpeed(10); S.sim.play(); } const at = (l, p) => { const s = l.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; }, r1 = (x) => Math.round(x * 10) / 10;
    return { frames: n, pictures: pics, perSecond: r1(pics / secs), ms: [r1(at(a, 0.5)), r1(at(a, 0.95)), r1(at(a, 1))], calls: at(ca, 0.5), triangles: Math.round(at(tr, 0.5)), lines: Math.round(at(li, 0.5)), writes: r1(pics ? wr / pics : 0), most, same: waste, added };
  };
  S.shapes = () => document.querySelectorAll('#sb_box svg *').length;
}

// ═══ the run ════════════════════════════════════════════════════════════
async function main(argv) {
  let o; try { o = options(argv); } catch (e) { console.error('simview-bench: ' + e.message + '\n' + USE); return 2; }
  if (o.help || !o.pics.length) { console.log(USE); return o.help ? 0 : 2; }
  const pw = P.loadPlaywright(); if (!pw) { console.log('[skip] Playwright is not installed'); return 0; }
  for (const f of fs.readdirSync(__dirname).filter((x) => /^4\d-calc-(simrig|simview[\w-]*)\.js$/.test(x))) { try { new (require('vm').Script)(fs.readFileSync(path.join(__dirname, f), 'utf8'), { filename: f }); } catch (e) { console.error('does not load: ' + String(e.stack).split('\n').slice(0, 5).join('\n')); return 2; } }
  const out = path.resolve(o.out || fs.mkdtempSync(path.join(os.tmpdir(), 'simview-'))); fs.mkdirSync(out, { recursive: true });
  const t0 = Date.now(), html = require('./tests/_harness.js').buildFromSources({ silent: true }).html, say = (t) => console.log(t);
  const srv = await P.startServer({ pageHtml: html }), br = await P.launch(pw), res = { options: o, runs: [] }; let bad = 0, over = 0;
  const limit = (ok, t) => { if (!ok) { over++; say('      over the limit: ' + t); } };
  try {
    for (const box of o.boxes) {
      const s = await P.freshSession(br, { base: srv.base, viewport: { width: Math.max(box.w, 320), height: Math.max(box.h, 320) }, scale: o.scale, seed: { h2viz3d_prefs: { mode: '2d', speed: 10, pic2d: 'classic2d', pic3d: 'classic3d' } }, initScripts: [glCounter] }), ev = (f, a) => s.page.evaluate(f, a);
      await ev('window.__cases=(function(){var module={exports:{}},require=function(){return {classicPictures:function(){}};};\n' + fs.readFileSync(path.join(__dirname, 'tests/_simview-cases.js'), 'utf8') + '\nreturn module.exports;})();0'); await ev(standin); await ev(workings); await ev('(function(){var module={exports:{}};\n' + fs.readFileSync(path.join(__dirname, 'tests/_simview-demo.js'), 'utf8') + '\nmodule.exports.register(window);})();0');
      await ev(([ids, inp]) => __sb.flows(ids, inp), [o.cases.map((c) => c.id), o.inputs]); await ev(([w, h, m]) => __sb.stage(w, h, m), [box.w, box.h, !!o.metric]); if (!res.runs.length) say('page ready after ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s; pictures go to ' + out);
      const c4 = o.cardBox, insets = { top: box.insets[0], bottom: box.insets[1], left: box.insets[2], right: box.insets[3], card: c4 ? { x: c4[0], y: c4[1], w: c4[2], h: c4[3] } : null }, opts = {}; if (o.opt) o.opt.split(',').forEach((k) => { const p = k.split('='); opts[p[0]] = p.length < 2 || p[1] === 'true' ? true : p[1] === 'false' ? false : isFinite(+p[1]) ? +p[1] : p[1]; });
      const how = { insets, options: opts, quality: o.quality, overlay: o.overlay, labels: o.labels, view: o.view, focus: o.focus, select: o.select, zoom: o.zoom, eval: o.eval }, cdp = await s.page.context().newCDPSession(s.page);
      for (const pic of o.pics) {
        const D = await ev((id) => { const d = WTS_simView.def(id); return d && { kind: d.kind, ready: d.ready, list: null }; }, pic); if (!D) { bad++; say('no picture "' + pic + '"; there are: ' + (await ev(() => WTS_simView.list().map((x) => x.id).join(', ')))); continue; }
        const tiles = []; let open = false;
        for (const c of o.cases) {
          const run = { pic, box: box.name, case: c.id, name: c.name }; res.runs.push(run); run.state = await ev((id) => __sb.load(id), c.id);
          if (!open) { run.mount = await ev(([p, h]) => __sb.mount(p, h), [pic, how]); if (run.mount.error) { bad++; say(`${pic} ${c.id} ${box.name}: does not mount: ${run.mount.error}`); await ev(() => __sb.end()); continue; } open = true; }
          if (run.state.key === 'live' && !(await ev(() => __sb.h.caps.live))) { say(`${pic} ${c.id}: takes no Modbus data, left out`); if (!o.reuse) { await ev(() => __sb.end()); open = false; } continue; }
          await ev(() => __sb.settle()); if (o.run) await ev((ms) => __sb.frames(ms, 1, true), o.run * 1000); const no = await ev((h) => __sb.apply(h), how); if (no.length) say('      the picture says it cannot: ' + no.join(', '));
          const name = `${pic}-${c.id}-${box.name}${o.metric ? '-metric' : ''}`, clip = o.cropBox ? { x: o.cropBox[0], y: o.cropBox[1], width: o.cropBox[2], height: o.cropBox[3] } : { x: 0, y: 0, width: box.w, height: box.h }, png = await s.page.screenshot({ clip }); if (!o.onlySheet) fs.writeFileSync(path.join(out, name + '.png'), png);
          say(`${name}: ${c.name}${run.mount ? '; mounted in ' + run.mount.ms + ' ms, longest step ' + run.mount.longest + ' ms' : ''}; spread ${run.state.key}${run.state.clock ? ', ' + run.state.clock : ''}`); if (run.mount && D.kind === '2d') { limit(run.mount.ms <= LIM.mountMs['2d'], 'first picture ' + run.mount.ms + ' ms'); limit(run.mount.longest <= LIM.stepMs, 'a step of building ' + run.mount.longest + ' ms'); } let mark = '';
          if (o.text) { const t = run.text = await ev((m) => __sb.texts(m), { least: LIM.textPx, over: LIM.overlapPx, insets }); say(`      texts ${t.count}, smallest ${t.smallest ? t.smallest.px + ' px "' + t.smallest.s + '"' : 'none'}, too small ${t.small.length}, touching ${t.clash.length}, cut ${t.cut.length}, covered ${t.under.length}, struck through ${t.struck.length}, broken ${t.broken.length}, field units in Metric ${t.field.length}`);
            t.clash.slice(0, 8).forEach((x) => say(`        "${x.a}" and "${x.b}" by ${x.px.join(' x ')} px at ${x.at.join()}`)); ['small', 'cut', 'under', 'struck', 'broken', 'field'].forEach((k) => { if (t[k].length) say('        ' + k + ': ' + t[k].slice(0, 8).join(' | ')); }); const sum = t.small.length + t.clash.length + t.under.length + t.struck.length + t.broken.length + t.field.length + (o.zoom ? 0 : t.cut.length); if (sum) { over++; mark = `  [${t.small.length} small, ${t.clash.length} touching, ${t.cut.length} cut]`; } }
          if (o.report) { const r = run.report = await ev(() => __sb.report()); if (r.error) { bad++; say('      report: ' + r.error); } else { fs.writeFileSync(path.join(out, `report-${pic}-${c.id}${o.metric ? '-metric' : ''}.png`), Buffer.from(r.url.split(',')[1], 'base64')); delete r.url; say(`      report picture ${r.size.join(' x ')}, ${r.kB} kB, ${r.ms} ms, see-through pixels ${r.glass}, corners ${r.corners.join(' / ')}; the page's report takes: ${(r.taken || []).join(', ') || 'nothing'}`); if (pic.slice(0, 7) !== 'classic') { limit(r.size.join() === '2400,1500', 'size'); limit(!r.glass, 'must be opaque'); limit(!r.taken || (r.taken.length === 1 && r.taken[0] === 'png 2400x1500'), 'the page must take exactly one picture, png 2400x1500'); } limit(r.ms <= LIM.reportMs, r.ms + ' ms'); } }
          if (o.time) run.time = await times(o, D.kind, s, ev, cdp, box, say, limit, pic);
          const left = o.reuse ? null : await ev(() => __sb.end()); if (left) { open = false; if (left.left || left.css) { bad++; say('      after dispose() ' + left.left + ' elements and ' + left.css + ' style sheets are left'); } }
          tiles.push({ png: png.toString('base64'), t: c.id + '  ' + c.name, u: run.state.key + (run.state.clock ? '   ' + run.state.clock : '') + mark });
        }
        if (open) await ev(() => __sb.end());
        if (o.sheet) for (let i = 0; i < tiles.length; i += 12) { const f = path.join(out, `sheet-${pic}-${box.name}${o.metric ? '-metric' : ''}-${i / 12 + 1}.png`); fs.writeFileSync(f, await sheet(br, tiles.slice(i, i + 12), o.sheet, `${pic}, box ${box.w} x ${box.h}${o.metric ? ', Metric' : ''}`)); say('contact sheet ' + f); }
        if (o.life) { const l = await life(o.life, pic, how, ev, cdp); res.runs.push({ pic, box: box.name, life: l }); say(`${pic}: ${o.life} times mount and dispose: memory ${l.first.mb} → ${l.last.mb} MB, page nodes ${l.first.nodes} → ${l.last.nodes}, listeners ${l.first.listeners} → ${l.last.listeners}`); limit(l.last.mb - l.first.mb <= LIM.memoryGrowthMB, 'memory grows by ' + (l.last.mb - l.first.mb).toFixed(1) + ' MB'); }
      }
      const e = (await ev(() => __sb.errors)).concat(s.errors.map((x) => x.message)).filter((x, i, a) => a.indexOf(x) === i); if (e.length) { bad++; say('errors in the page (' + box.name + '): ' + e.slice(0, 6).join(' | ')); } res.errors = (res.errors || []).concat(e); await s.close();
    }
  } finally { try { await br.close(); } catch (e) { /* gone */ } await srv.close(); }
  fs.writeFileSync(path.join(out, 'bench.json'), JSON.stringify(res, null, 1)); say(`done in ${((Date.now() - t0) / 1000).toFixed(0)} s; ${bad ? bad + ' failed' : 'nothing failed'}, ${over} over a limit`); return bad || (o.strict && over) ? 1 : 0;
}
async function times(o, kind, s, ev, cdp, box, say, limit, pic) {
  const all = {}, L = kind === '3d' && !/^(cad|classic3d|standin)$/.test(pic) ? LIM.view : LIM[kind], ms = o.secs * 1000, shapes = await ev(() => __sb.shapes()); say('      shapes on the sheet (SVG) ' + shapes); if (kind === '2d') limit(shapes <= L.shapes, shapes + ' shapes'); all.shapes = shapes;
  const once = async (m, move) => { let best = null; for (let i = 0; i < o.runs; i++) { let go = !!move; const p = ev((x) => __sb.measure(x), Object.assign({ kind, ms }, m)); let r;
    if (move) { const y = box.h / 2, x0 = box.w * 0.55; await s.page.mouse.move(x0, y); await s.page.mouse.down(); p.then(() => { go = false; }, () => { go = false; }); for (let k = 0; go; k++) { await s.page.mouse.move(x0 + 120 * Math.sin(k / 25), y + 10 * Math.sin(k / 40)); await new Promise((q) => setTimeout(q, 12)); } r = await p; await s.page.mouse.up(); } else r = await p; if (!best || r.ms[0] < best.ms[0]) best = r; } return best; };
  const show = (n, r) => { all[n] = r; say(`      ${n}: ${r.pictures} pictures (${r.perSecond}/s), ms ${r.ms.join(' / ')} (middle, 95 %, most)` + (kind === '3d' ? `, calls ${r.calls}, triangles ${r.triangles}, lines ${r.lines}` : '') + `, writes per picture ${r.writes} (most ${r.most}), of the same value ${r.same}, nodes added ${r.added}`); };
  for (const rate of [1, 4]) { await cdp.send('Emulation.setCPUThrottlingRate', { rate }); const t = 'brake ' + rate + ', ';
    for (const [n, m, mv] of rate === 1 ? [['x10', { speed: 10 }], ['x600', { speed: 600 }], ['view moved', { speed: 10 }, true]] : [['x10', { speed: 10 }], ['view moved', { speed: 10 }, true]]) { const r = await once(m, mv); show(t + n, r); if (r.pictures) { limit(r.ms[0] <= L.ms[rate][0], r.ms[0] + ' ms in the middle'); limit(r.ms[1] <= L.ms[rate][1], r.ms[1] + ' ms at 95 %'); } if (!mv) limit(r.perSecond <= LIM.idlePerSecond + 0.5, r.perSecond + ' pictures a second while nobody moves the view'); limit(!r.added || !!mv, r.added + ' page nodes added'); if (kind === '3d' && r.calls) { limit(r.calls <= L.calls, r.calls + ' calls'); limit(r.triangles <= L.triangles, r.triangles + ' triangles'); limit(r.lines <= L.lines, r.lines + ' lines'); } } }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 }); const q = await once({ paused: true }); show('paused', q); limit(q.pictures <= LIM.pausedPictures, q.pictures + ' pictures while paused'); return all;
}
async function life(n, pic, how, ev, cdp) {
  const look = async () => { await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage'); const m = {}; (await cdp.send('Performance.getMetrics')).metrics.forEach((x) => { m[x.name] = x.value; }); return { mb: Math.round(m.JSHeapUsedSize / 104857.6) / 10, nodes: m.Nodes, listeners: m.JSEventListeners }; };
  await cdp.send('Performance.enable'); let first = null; const before = await look(); await ev(() => { __gl.off = true; });
  for (let i = 0; i < n; i++) { const r = await ev(async ([p, h]) => { const m = await __sb.mount(p, h); if (!m.error) await __sb.frames(60, 3); __sb.end(); return m; }, [pic, how]); if (r.error) throw new Error('mount ' + (i + 1) + ': ' + r.error); if (!i) first = await look(); }
  const last = await look(); await ev(() => { __gl.off = false; }); return { before, first, last };
}
async function sheet(br, tiles, cols, head) {
  const g = await br.newPage(); try { const u = await g.evaluate(async ([T, cols, head]) => { const im = await Promise.all(T.map(async (t) => { const i = new Image(); i.src = 'data:image/png;base64,' + t.png; await i.decode(); return i; })); cols = Math.min(cols, T.length); const w = Math.min(im[0].width, Math.floor(2400 / cols) - 16), H = Math.max.apply(null, im.map((i) => i.height / i.width * w)), rows = Math.ceil(T.length / cols), c = document.createElement('canvas'); c.width = cols * (w + 16) + 16; c.height = 40 + rows * (H + 58); const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#5d666e'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#fff'; x.font = '600 18px Arial'; x.fillText(head, 16, 26);
    T.forEach((t, i) => { const X = 16 + (i % cols) * (w + 16), Y = 40 + Math.floor(i / cols) * (H + 58); x.fillStyle = '#fff'; x.font = '600 16px Arial'; x.fillText(t.t, X, Y + 16, w); x.fillStyle = '#dfe5e9'; x.font = '13px Arial'; x.fillText(t.u, X, Y + 34, w); x.drawImage(im[i], X, Y + 42, w, im[i].height / im[i].width * w); }); return c.toDataURL('image/png'); }, [tiles, cols, head]); return Buffer.from(u.split(',')[1], 'base64'); } finally { await g.close(); }
}
module.exports = { options, caseList, BOX, glCounter, workings };
if (require.main === module) main(process.argv.slice(2)).then((c) => process.exit(c), (e) => { console.error(e); process.exit(2); });
