#!/usr/bin/env node
// Smoke-test the merged PRiSM API — load the extracted main script in a stub
// browser environment and inspect the resulting window namespace.

const fs = require('fs');
const path = require('path');
const vm = require('vm');

// Stub a minimal browser environment.
const noop = () => {};
const win = {};
function stubEl(tag) {
  return {
    tag: tag || 'div', style: {}, dataset: {}, children: [],
    innerHTML: '', textContent: '', value: '', checked: false,
    offsetWidth: 0, offsetHeight: 0, clientWidth: 0, clientHeight: 0,
    scrollTop: 0, scrollLeft: 0,
    appendChild: noop, removeChild: noop, replaceChild: noop, insertBefore: noop,
    addEventListener: noop, removeEventListener: noop, dispatchEvent: noop,
    setAttribute: noop, getAttribute: () => null, removeAttribute: noop,
    hasAttribute: () => false,
    querySelector: () => null, querySelectorAll: () => [],
    getContext: () => ({
      fillRect: noop, clearRect: noop, beginPath: noop, closePath: noop,
      moveTo: noop, lineTo: noop, stroke: noop, fill: noop,
      arc: noop, ellipse: noop, rect: noop, save: noop, restore: noop,
      translate: noop, scale: noop, rotate: noop,
      fillText: noop, strokeText: noop, measureText: () => ({ width: 0 }),
      setTransform: noop, transform: noop,
      createLinearGradient: () => ({ addColorStop: noop }),
      createRadialGradient: () => ({ addColorStop: noop }),
      drawImage: noop, getImageData: () => ({ data: [] }), putImageData: noop,
      set fillStyle(v){}, set strokeStyle(v){}, set lineWidth(v){}, set font(v){}, set textAlign(v){}, set textBaseline(v){}
    }),
    classList: { add: noop, remove: noop, toggle: noop, contains: () => false },
    getBoundingClientRect: () => ({ left:0, top:0, right:0, bottom:0, width:0, height:0, x:0, y:0 }),
    focus: noop, blur: noop, click: noop, select: noop,
  };
}
const doc = {
  getElementById: () => stubEl('div'),
  createElement: stubEl,
  createElementNS: stubEl,
  createTextNode: (text) => ({ text, nodeType: 3 }),
  body: stubEl('body'),
  head: stubEl('head'),
  documentElement: stubEl('html'),
  addEventListener: noop, removeEventListener: noop, dispatchEvent: noop,
  querySelector: () => stubEl('div'), querySelectorAll: () => [],
  visibilityState: 'visible',
  hidden: false,
  readyState: 'complete',
};

const ctx = vm.createContext({
  window: win, document: doc, navigator: { userAgent: 'node' },
  location: { hash: '', pathname: '/', search: '' },
  localStorage: {
    _: {},
    getItem(k) { return this._[k] || null; },
    setItem(k, v) { this._[k] = String(v); },
    removeItem(k) { delete this._[k]; }
  },
  sessionStorage: { _: {}, getItem(k){return this._[k]||null;}, setItem(k,v){this._[k]=String(v);}, removeItem(k){delete this._[k];} },
  console, Math, Date, JSON, Array, Object, String, Number, Boolean, Error,
  Map, Set, WeakMap, WeakSet, Promise, RegExp, Symbol, Function,
  setTimeout: () => 0, clearTimeout: noop, setInterval: () => 0, clearInterval: noop,
  requestAnimationFrame: () => 0, cancelAnimationFrame: noop,
  fetch: () => Promise.reject(new Error('no fetch')),
  atob: (s) => Buffer.from(s, 'base64').toString('binary'),
  btoa: (s) => Buffer.from(s, 'binary').toString('base64'),
  Uint8Array, Int8Array, Uint16Array, Int16Array, Uint32Array, Int32Array,
  Float32Array, Float64Array, ArrayBuffer, DataView,
  FileReader: function () { return { addEventListener: noop, readAsText: noop, readAsArrayBuffer: noop }; },
  Blob: function () {},
  globalThis: win,
});
ctx.window.location = ctx.location;
ctx.window.document = ctx.document;
ctx.window.navigator = ctx.navigator;
ctx.window.localStorage = ctx.localStorage;

// 5.0 Wave 0 (health-15): extract the main script from the built HTML here (a fresh checkout has no .tmp extract and a
// stale one hid rebuilds); the extract is still written to .tmp/wts-main.js for `node --check`. `--main <file>` loads a given file.
function extractMain() {
  const mi = process.argv.indexOf('--main');
  if (mi !== -1 && process.argv[mi + 1]) return fs.readFileSync(process.argv[mi + 1], 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'well-testing-app.html'), 'utf8');
  const m = html.match(/<script>\s*\/\* ═+\s*WELL TESTING SUITE([\s\S]+?)<\/script>/);
  if (!m) { console.error('[FAIL] main script not found in well-testing-app.html'); process.exit(1); }
  const out = '/* ═══ WELL TESTING SUITE' + m[1];
  try { fs.mkdirSync(path.join(__dirname, '.tmp'), { recursive: true }); fs.writeFileSync(path.join(__dirname, '.tmp', 'wts-main.js'), out, 'utf8'); } catch (e) {}
  return out;
}
const src = extractMain();
try {
  vm.runInContext(src, ctx, { filename: 'wts-main.js' });
  console.log('[ok] main script loaded without throwing');
} catch (e) {
  console.error('[FAIL] script threw at load:', e.message);
  console.error(e.stack.split('\n').slice(0, 5).join('\n'));
  process.exit(1);
}

// Note: window.PRiSM (the per-session UI state container) is created lazily
// the first time renderPRiSM(body) runs in a real browser session.
// renderPRiSM is scoped to the host IIFE and not callable from outside, so
// we don't check for it here — the API surface checks below are sufficient.

const checks = [
  ['window.PRiSM_state',     typeof win.PRiSM_state === 'object'],
  ['window.PRiSM_MODELS',    typeof win.PRiSM_MODELS === 'object'],
  ['window.PRiSM_lm',        typeof win.PRiSM_lm === 'function'],
  ['window.PRiSM_bootstrap', typeof win.PRiSM_bootstrap === 'function'],
  ['window.PRiSM_superposition',          typeof win.PRiSM_superposition === 'function'],
  ['window.PRiSM_sandface_convolution',   typeof win.PRiSM_sandface_convolution === 'function'],
  ['window.PRiSM_runRegression',          typeof win.PRiSM_runRegression === 'function'],
  ['window.PRiSM_loadFile',               typeof win.PRiSM_loadFile === 'function'],
  ['window.PRiSM_renderDataTabEnhanced',  typeof win.PRiSM_renderDataTabEnhanced === 'function'],
  ['PRiSM_MODELS has Arps',               !!(win.PRiSM_MODELS && win.PRiSM_MODELS.arps)],
  ['PRiSM_MODELS has doublePorosity',     !!(win.PRiSM_MODELS && win.PRiSM_MODELS.doublePorosity)],
  ['PRiSM_MODELS has homogeneous',        !!(win.PRiSM_MODELS && win.PRiSM_MODELS.homogeneous)],
  ['PRiSM_MODELS has fetkovich',          !!(win.PRiSM_MODELS && win.PRiSM_MODELS.fetkovich)],
  ['PRiSM_MODELS has verticalPulse',      !!(win.PRiSM_MODELS && win.PRiSM_MODELS.verticalPulse)],
  // Plot-fn bridge — Agent A wiring exposes Phase 1+2 plot fns on window
  ['window.PRiSM_plot_bourdet',           typeof win.PRiSM_plot_bourdet === 'function'],
  ['window.PRiSM_plot_cartesian',         typeof win.PRiSM_plot_cartesian === 'function'],
  ['window.PRiSM_plot_horner',            typeof win.PRiSM_plot_horner === 'function'],
  ['window.PRiSM_plot_buildup_superposition', typeof win.PRiSM_plot_buildup_superposition === 'function'],
  // Round-2 — Phase 5 composite + multi-layer
  ['PRiSM_MODELS has twoLayerXF',         !!(win.PRiSM_MODELS && win.PRiSM_MODELS.twoLayerXF)],
  ['PRiSM_MODELS has radialComposite',    !!(win.PRiSM_MODELS && win.PRiSM_MODELS.radialComposite)],
  ['PRiSM_MODELS has multiLayerXF',       !!(win.PRiSM_MODELS && win.PRiSM_MODELS.multiLayerXF)],
  ['PRiSM_MODELS has multiLayerNoXF',     !!(win.PRiSM_MODELS && win.PRiSM_MODELS.multiLayerNoXF)],
  ['PRiSM_MODELS has linearComposite',    !!(win.PRiSM_MODELS && win.PRiSM_MODELS.linearComposite)],
  // Round-2 — Phase 6 interference / multi-lateral (sample 3 of 16)
  ['PRiSM_MODELS has interference',       !!(win.PRiSM_MODELS && win.PRiSM_MODELS.interference)],
  ['PRiSM_MODELS has mlHorizontalXF',     !!(win.PRiSM_MODELS && win.PRiSM_MODELS.mlHorizontalXF)],
  ['PRiSM_MODELS has multiLatMLXF',       !!(win.PRiSM_MODELS && win.PRiSM_MODELS.multiLatMLXF)],
  // Round-2 — Phase 7 specialised solvers
  ['PRiSM_MODELS has userDefined',        !!(win.PRiSM_MODELS && win.PRiSM_MODELS.userDefined)],
  ['PRiSM_MODELS has waterInjection',     !!(win.PRiSM_MODELS && win.PRiSM_MODELS.waterInjection)],
  // Round-2 — polish (SVG + analysis keys + PNG + GA4)
  ['window.PRiSM_getModelSchematic',      typeof win.PRiSM_getModelSchematic === 'function'],
  ['window.PRiSM_analysisKeys (≥20)',     !!(win.PRiSM_analysisKeys && Object.keys(win.PRiSM_analysisKeys).length >= 20)],
  ['window.PRiSM_armAnalysisKey',         typeof win.PRiSM_armAnalysisKey === 'function'],
  ['window.PRiSM_exportReportPDF',        typeof win.PRiSM_exportReportPDF === 'function'],
  ['window.PRiSM_exportPlotPNG',          typeof win.PRiSM_exportPlotPNG === 'function'],
  // Round-2 — Data crop
  ['window.PRiSM_renderCropTool',         typeof win.PRiSM_renderCropTool === 'function'],
  ['window.PRiSM_applyCrop',              typeof win.PRiSM_applyCrop === 'function'],
  ['window.PRiSM_resetCrop',              typeof win.PRiSM_resetCrop === 'function'],
  // Round-2 — Auto-match
  ['window.PRiSM_classifyRegimes',        typeof win.PRiSM_classifyRegimes === 'function'],
  ['window.PRiSM_autoMatch',              typeof win.PRiSM_autoMatch === 'function'],
  ['window.PRiSM_suggestInitialParams',   typeof win.PRiSM_suggestInitialParams === 'function'],
  // Round-2 — Interpretation
  ['window.PRiSM_interpretFit',           typeof win.PRiSM_interpretFit === 'function'],
  ['window.PRiSM_buildNarrative',         typeof win.PRiSM_buildNarrative === 'function'],
  ['window.PRiSM_renderInterpretationPanel', typeof win.PRiSM_renderInterpretationPanel === 'function'],
  // Round-2 — Annotations + auto-Bourdet-L
  ['window.PRiSM_autoBourdet_L',          typeof win.PRiSM_autoBourdet_L === 'function'],
  ['window.PRiSM_detectAnnotations',      typeof win.PRiSM_detectAnnotations === 'function'],
  ['window.PRiSM_drawPlotAnnotations',    typeof win.PRiSM_drawPlotAnnotations === 'function'],
  ['window.PRiSM_enableAutoAnnotations',  typeof win.PRiSM_enableAutoAnnotations === 'function'],
  // Round-3 — PVT
  ['window.PRiSM_pvt',                    typeof win.PRiSM_pvt === 'object'],
  ['window.PRiSM_pvt_correlations',       typeof win.PRiSM_pvt_correlations === 'object'],
  ['window.PRiSM_pvt_compute',            typeof win.PRiSM_pvt_compute === 'function'],
  ['window.PRiSM_dimensionalize',         typeof win.PRiSM_dimensionalize === 'function'],
  ['window.PRiSM_nondimensionalize',      typeof win.PRiSM_nondimensionalize === 'function'],
  ['window.PRiSM_renderPVTPanel',         typeof win.PRiSM_renderPVTPanel === 'function'],
  ['window.PRiSM_interpretFitWithPVT',    typeof win.PRiSM_interpretFitWithPVT === 'function'],
  // Round-3 — Deconvolution
  ['window.PRiSM_deconvolve',             typeof win.PRiSM_deconvolve === 'function'],
  ['window.PRiSM_deconvolve_lcurve',      typeof win.PRiSM_deconvolve_lcurve === 'function'],
  ['window.PRiSM_convolve_rate_response', typeof win.PRiSM_convolve_rate_response === 'function'],
  ['window.PRiSM_invert_to_unit_rate',    typeof win.PRiSM_invert_to_unit_rate === 'function'],
  ['window.PRiSM_renderDeconvolutionPanel', typeof win.PRiSM_renderDeconvolutionPanel === 'function'],
  // Round-3 — Tide analysis
  ['window.PRiSM_tideAnalysis',           typeof win.PRiSM_tideAnalysis === 'function'],
  ['window.PRiSM_applyTideCorrection',    typeof win.PRiSM_applyTideCorrection === 'function'],
  ['window.PRiSM_resetTideCorrection',    typeof win.PRiSM_resetTideCorrection === 'function'],
  ['window.PRiSM_renderTidePanel',        typeof win.PRiSM_renderTidePanel === 'function'],
  ['window.PRiSM_TIDE_CONSTITUENTS',      typeof win.PRiSM_TIDE_CONSTITUENTS === 'object'],
  // Round-3 — Data managers
  ['window.PRiSM_storage',                typeof win.PRiSM_storage === 'object'],
  ['window.PRiSM_gaugeData',              typeof win.PRiSM_gaugeData === 'object'],
  ['window.PRiSM_analysisData',           typeof win.PRiSM_analysisData === 'object'],
  ['window.PRiSM_project',                typeof win.PRiSM_project === 'object'],
  ['window.PRiSM_renderGaugeManager',     typeof win.PRiSM_renderGaugeManager === 'function'],
  ['window.PRiSM_renderAnalysisManager',  typeof win.PRiSM_renderAnalysisManager === 'function'],
  ['window.PRiSM_renderProjectToolbar',   typeof win.PRiSM_renderProjectToolbar === 'function'],
  // Round-3 — Synthetic PLT + inverse simulation
  ['window.PRiSM_syntheticPLT',           typeof win.PRiSM_syntheticPLT === 'function'],
  ['window.PRiSM_inverseSim',             typeof win.PRiSM_inverseSim === 'function'],
  ['window.PRiSM_unitRateResponse',       typeof win.PRiSM_unitRateResponse === 'function'],
  ['window.PRiSM_renderPLTPanel',         typeof win.PRiSM_renderPLTPanel === 'function'],
  ['window.PRiSM_renderInverseSimPanel',  typeof win.PRiSM_renderInverseSimPanel === 'function'],
  // Round-3 — Plot utilities
  ['window.PRiSM_overlays',               typeof win.PRiSM_overlays === 'object'],
  ['window.PRiSM_drawOverlays',           typeof win.PRiSM_drawOverlays === 'function'],
  ['window.PRiSM_renderOverlayManager',   typeof win.PRiSM_renderOverlayManager === 'function'],
  ['window.PRiSM_datasetDiff',            typeof win.PRiSM_datasetDiff === 'function'],
  ['window.PRiSM_exportXML',              typeof win.PRiSM_exportXML === 'function'],
  ['window.PRiSM_exportXMLDownload',      typeof win.PRiSM_exportXMLDownload === 'function'],
  ['window.PRiSM_copyPlotToClipboard',    typeof win.PRiSM_copyPlotToClipboard === 'function'],
  ['window.PRiSM_copyDataToClipboard',    typeof win.PRiSM_copyDataToClipboard === 'function'],
];

let modelCount = win.PRiSM_MODELS ? Object.keys(win.PRiSM_MODELS).length : 0;
checks.push(['PRiSM_MODELS count >= 45', modelCount >= 45]);

// Round-7 — live 3D Well Test Simulator (31 sim, 32 scene, 38 controller)
[
  ['window.WTS_sim',                 typeof win.WTS_sim === 'object'],
  ['WTS_sim.create',                 typeof (win.WTS_sim||{}).create === 'function'],
  ['WTS_sim.SAMPLE_FLOW.inputs',     !!(win.WTS_sim && win.WTS_sim.SAMPLE_FLOW && win.WTS_sim.SAMPLE_FLOW.inputs)],
  ['WTS_sim 1h steady finite+balanced', (() => { try { const S = win.WTS_sim, s = S.create(S.SAMPLE_FLOW, {seed:7});
      for (let i = 0; i < 360; i++) s.advance(10); const st = s.getState();
      return isFinite(st.sep.P) && Math.abs(st.sep.P - 150) < 15 && Math.abs(st.health.massErr.oil) < 1e-6; } catch (e) { return false; } })()],
  ['window.WTS_3d',                  typeof win.WTS_3d === 'object'],
  ['WTS_3d.mount',                   typeof (win.WTS_3d||{}).mount === 'function'],
  ['WTS_3d.isSupported() false in node', !!win.WTS_3d && win.WTS_3d.isSupported() === false],
  ['window.WTS_live',                typeof win.WTS_live === 'object'],
  ['WTS_live.mount',                 typeof (win.WTS_live||{}).mount === 'function'],
  // 6.3: the rig view and the door to the pictures of the simulator
  ['WTS_simRig view / diff / TABLE', !!win.WTS_simRig && typeof win.WTS_simRig.view === 'function' && typeof win.WTS_simRig.diff === 'function' && !!win.WTS_simRig.TABLE],
  ['WTS_simView door (20 methods, both classic pictures)', (() => { const V = win.WTS_simView; if (!V || V.METHODS.length !== 20) return false; const l = Array.from(V.list()).map((x) => x.id); return l.includes('classic3d') && l.includes('classic2d'); })()],
  ['window.wtsDrawDiag bridge',      typeof win.wtsDrawDiag === 'function'],
  ['window.WTS_DIAG_LAYOUT',         !!(win.WTS_DIAG_LAYOUT && win.WTS_DIAG_LAYOUT.tx && win.WTS_DIAG_LAYOUT.tx.length === 6 && win.WTS_DIAG_LAYOUT.W === 1200)],
].forEach((c) => checks.push(c));

// Round-6 — project file (.h2oilproj) + host universal autosave hooks
// 6.3 (docs/UI-PLAN.md 3.1): the page kit 29-ui-kit.js; every call of 3.16 is there and works without a page (this stub measures nothing)
checks.push(['6.3 WTS_ui with every call of the page kit',  ['strip', 'committed', 'settle', 'refuse', 'answers', 'stale', 'staleWhy', 'menu', 'rows', 'more', 'closeMenus', 'seg', 'bar', 'text', 'fold', 'room', 'refit', 'layout', 'note', 'clear', 'done', 'say', 'take', 'slide', 'num'].every((k) => win.WTS_ui && typeof win.WTS_ui[k] === 'function')]);
checks.push(['6.3 WTS_panes (register, changed, reveal)',  typeof win.WTS_panes === 'function' && ['register', 'changed', 'reveal', 'list', 'open'].every((k) => typeof win.WTS_panes[k] === 'function')]);
checks.push(['6.3 WTS_sidebar (hide, show, pop, hold, state)', !!win.WTS_sidebar && ['hide', 'show', 'pop', 'hold', 'state'].every((k) => typeof win.WTS_sidebar[k] === 'function') && win.WTS_sidebar.state().held === false]);
checks.push(['6.3 WTS_header (items, page, table, saveState)', !!win.WTS_header && ['items', 'page', 'table', 'saveState'].every((k) => typeof win.WTS_header[k] === 'function') && win.WTS_header.table().every((c) => c.id && c.label && Array.isArray(c.keywords) && typeof c.run === 'function')]);
checks.push(['6.3 WTS_takeFrom (register, menu)', !!win.WTS_takeFrom && typeof win.WTS_takeFrom.register === 'function' && Array.isArray(win.WTS_takeFrom.menu('home'))]);
checks.push(['window.WTS_project',                   typeof win.WTS_project === 'object']);
checks.push(['window.WTS_pageAutosave.flush',        !!(win.WTS_pageAutosave && typeof win.WTS_pageAutosave.flush === 'function')]);
checks.push(['window.WTS_rerender',                  typeof win.WTS_rerender === 'function']);
// Round-6 — multi-well projects + read-only snapshots (29-multiwell.js)
checks.push(['window.WTS_wells + wells module',       !!(win.WTS_wells && typeof win.WTS_wells.switchTo === 'function' && win.WTS_project && win.WTS_project.listModules().indexOf('wells') !== -1)]);
checks.push(['window.WTS_snapshot.sanitize strips scripts', !!(win.WTS_snapshot && !/<script|onerror/i.test(win.WTS_snapshot.sanitize('<img src=x onerror=a()><script>b()</script>')))]);
// v3.0 P10 accessibility layer (50-a11y.js) + P6 cached number formatter (host)
checks.push(['window.WTS_a11y.apply / name',         !!(win.WTS_a11y && typeof win.WTS_a11y.apply === 'function' && typeof win.WTS_a11y.name === 'function')]);
checks.push(['WTS_parseNumber default is plain parseFloat', typeof win.WTS_parseNumber === 'function' && win.WTS_parseNumber('12,5') === 12 && win.WTS_parseNumber('2.5') === 2.5]);
checks.push(['WTS_fmtNum ≡ toLocaleString',          typeof win.WTS_fmtNum === 'function' &&
  win.WTS_fmtNum(1234.5678, 0, 2) === (1234.5678).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })]);
// Round-9 — plug-in calculator registry (host); prism-build/4N-calc-*.js register into it
checks.push(['window.WTS_calcRegistry (object)',     !!win.WTS_calcRegistry && typeof win.WTS_calcRegistry === 'object']);
checks.push(['WTS_calcRegistry entries well-formed', Object.keys(win.WTS_calcRegistry || {}).every((k) => {
  const e = win.WTS_calcRegistry[k];
  const ok = !!e && /^[a-z][a-z0-9_]{1,31}$/.test(k) && (e.key == null || e.key === k) && typeof e.render === 'function' &&
             typeof e.title === 'string' && !!e.title && typeof e.group === 'string' && !!e.group;
  if (!ok) console.error('malformed WTS_calcRegistry entry:', k);
  return ok;
})]);
// Round-9 v1.7 calculators (41-44-calc-*.js): registered + pure compute functions
[['gasdeliv', 'WTS_gasdeliv_compute'], ['oilipr', 'WTS_oilipr_compute'],
 ['flareghg', 'WTS_flareghg_compute'], ['h2sroe', 'WTS_h2sroe_compute']].forEach(([k, fn]) => {
  checks.push(['WTS_calcRegistry.' + k + ' registered',  !!(win.WTS_calcRegistry && win.WTS_calcRegistry[k])]);
  checks.push(['window.' + fn + ' (function)',          typeof win[fn] === 'function']);
});
// v3.2 Chemical Injection foundation: data module WTS_chemlib (40-calc-chemlib.js, no page of its own)
// and the additive Gas PVT exports (46-calc-gaspvt.js) the planner codes against.
checks.push(['window.WTS_chemlib shape (records, matrix, lookups; no registry page)', (() => {
  try {
    const C = win.WTS_chemlib;
    if (!C || typeof C !== 'object') return false;
    const arrays = ['groups', 'families', 'chemicals', 'points', 'pumps', 'plungers', 'strokes', 'actuators', 'capillary', 'compat']
      .every((k) => Array.isArray(C[k]) && C[k].length > 0);
    const fns = ['find', 'list', 'family', 'point', 'pump', 'cap', 'suit', 'suitInfo', 'eff', 'pairRules', 'ctxRules', 'elastomerRow']
      .every((f) => typeof C[f] === 'function');
    const pts = C.points.map((p) => p.key).join(',') === 'dh,wh,dsch,sepin,sepgas,flare,sepoil,sepwat,tank';
    const fams = C.families.every((f) => C.pointKeys.every((p) => ['R', 'A', 'N', 'X'].indexOf(f.suit[p]) !== -1));
    const chems = C.chemicals.every((c) => c && C.find(c.key) === c && !!C.family(c.family) && !!C.bases[c.basis] &&
      typeof c.sg === 'number' && c.sg > 0 && c.water >= 0 && c.water < 1 && Array.isArray(c.points) &&
      c.points.every((p) => ['R', 'A', 'N'].indexOf(C.suit(c.key, p)) !== -1));
    const pumps = C.pumps.every((p) => ['plunger', 'meter', 'airliquid', 'transfer', 'hand'].indexOf(p.kind) !== -1 && C.pump(p.key) === p);
    const noPage = !(win.WTS_calcRegistry && win.WTS_calcRegistry.chemlib);
    return arrays && fns && pts && fams && chems && pumps && noPage && !!C.find('meoh') && !!C.pump('air_liquid') && C.defaults.fJT === 1.1;
  } catch (e) { console.error('WTS_chemlib shape check threw:', e.message); return false; }
})()]);
checks.push(['window.WTS_gaspvt_z / _enthalpy / _isenthalpic (+ stats)',
  ['WTS_gaspvt_z', 'WTS_gaspvt_enthalpy', 'WTS_gaspvt_isenthalpic'].every((f) => typeof win[f] === 'function') &&
  typeof (win.WTS_gaspvt_isenthalpic || {}).stats === 'function']);
checks.push(['WTS_gaspvt_isenthalpic γ 0.65 110 °F 3014.7 → 1014.7 psia ≈ 41.42 °F', (() => {
  try { const r = win.WTS_gaspvt_isenthalpic({ sg: 0.65, p1: 3014.7, t1: 110, p2: 1014.7 }); return r.ok === true && Math.abs(r.t2 - 41.42) < 0.3; }
  catch (e) { return false; }
})()]);
// 5.0 Wave 0 (docs/V5-PLAN.md §3.9 items 2–3): every new 5.0 namespace exists — built, or a stub whose functions return
// {ok:false, code:'NOT_BUILT'} and whose name is in window.__V5_STUBS (a warning here; the release gate needs the list empty).
const V5_NS = {
  WTS_testlog: ['compute', 'periods', 'validate', 'cleanup', 'reportModel', 'toPrism', 'toGasdeliv', 'toWpTests'],
  WTS_uncert: ['combine', 'budget', 'perturb', 'reconcile'], WTS_import: ['map', 'detect', 'datum', 'gaugeDiff'],
  WTS_methods: ['list', 'badge', 'render'], WTS_wp_integrity: ['compute', 'sustained', 'validateRec'],
  WTS_store: ['init', 'get', 'put', 'list', 'remove', 'usage', 'getSync', 'migrate'], WTS_docx: ['build'],
  WTS_audit: ['append', 'list', 'verify', 'chainHash'], PRiSM_rtaTC: ['stems', 'match', 'qc'], PRiSM_design: ['plan'],
  PRiSM_matbal: ['oil', 'gas', 'aquifer']
};
checks.push(['5.0 namespaces present (built or Wave-0 stub) + PRiSM_runAsync + PRiSM_reportSectionsExtra', (() => {
  const bad = Object.keys(V5_NS).filter((n) => !win[n] || !V5_NS[n].every((f) => typeof win[n][f] === 'function'));
  if (typeof win.PRiSM_runAsync !== 'function') bad.push('PRiSM_runAsync');
  if (!Array.isArray(win.PRiSM_reportSectionsExtra)) bad.push('PRiSM_reportSectionsExtra');
  if (!(win.WTS_methods && Array.isArray(win.WTS_methods.queue || []))) bad.push('WTS_methods.queue');
  if (bad.length) console.error('5.0 namespaces missing:', bad.join(', '));
  return !bad.length;
})()]);
checks.push(['5.0 stubs answer NOT_BUILT and are listed in __V5_STUBS', (() => {
  const stubs = Array.isArray(win.__V5_STUBS) ? win.__V5_STUBS : [];
  const bad = Object.keys(V5_NS).filter((n) => win[n] && win[n].NOT_BUILT && stubs.indexOf(n) === -1);
  const nb = win.WTS_testlog && win.WTS_testlog.NOT_BUILT ? win.WTS_testlog.compute() : { code: 'NOT_BUILT' };
  if (stubs.length) console.warn('[warn] 5.0 Wave-0 stubs still in the build (release gate needs none): ' + stubs.join(', '));
  return !bad.length && nb.code === 'NOT_BUILT';
})()]);
// 5.1 Wave 0 (docs/V5X-PLAN.md §5.1-5): the four 5.1 namespaces exist — built, or a Wave-0 stub whose functions answer NOT_BUILT (a Promise of it
// for the asynchronous ones) and whose name is in window.__V5_STUBS (the 5.0 check above warns while any stub is left). One check per namespace.
const V51_NS = {
  WTS_zip: { fns: ['crc32', 'utf8', 'write', 'read'], async: ['read'] },
  WTS_xlsx: { fns: ['build', 'fromReportModel', 'grid', 'read', 'exportPage', 'exportJob'], async: ['read'] },
  WTS_reportTpl: { fns: ['sanitizeExtra', 'sanitizePageDefault', 'applyBlocks', 'pageTemplate'], async: [] },
  WTS_runSnap: { fns: ['sha256', 'build', 'check', 'keep', 'list', 'clear', 'verifyWorkbook', 'verifyJson'], async: ['keep', 'verifyWorkbook'] }
};
Object.keys(V51_NS).forEach((n) => checks.push(['5.1 ' + n + ' present (built, or a Wave-0 stub answering NOT_BUILT and listed in __V5_STUBS)', (() => {
  try {
    const N = V51_NS[n], v = win[n], stubs = Array.isArray(win.__V5_STUBS) ? win.__V5_STUBS : [];
    if (!v || !N.fns.every((f) => typeof v[f] === 'function')) { console.error('5.1 namespace missing or incomplete: ' + n); return false; }
    if (!v.NOT_BUILT) return stubs.indexOf(n) === -1;
    if (stubs.indexOf(n) === -1) return false;
    return N.fns.every((f) => { if (N.async.indexOf(f) !== -1) { const p = v[f](); return !!p && typeof p.then === 'function'; } const r = v[f](); return !!r && r.ok === false && r.code === 'NOT_BUILT'; });
  } catch (e) { return false; }
})()]));
// 5.2 Wave 0 (docs/V5X-PLAN.md §5.2.9, §5.2.10): the 5.2 functions merge into the 5.0 WTS_wp_integrity namespace (which never carries
// NOT_BUILT), each built or a Wave-0 stub (fn.NOT_BUILT, answers NOT_BUILT, its file's name in __V5_STUBS); the extension host and the route.
const V52_FNS = {
  'WTS_wp_integrity:loads': ['ratings', 'sithp', 'bendingStress', 'loads', 'triaxial'],
  'WTS_wp_integrity:tsf': ['stringForces', 'annulusTemps', 'steps.fromTestlog'],
  'WTS_wp_integrity:apb': ['apb']
};
checks.push(['5.2 WTS_wp_integrity functions present (built, or Wave-0 stubs answering NOT_BUILT and listed in __V5_STUBS); namespace not NOT_BUILT', (() => {
  try {
    const I = win.WTS_wp_integrity, stubs = Array.isArray(win.__V5_STUBS) ? win.__V5_STUBS : [];
    if (!I || I.NOT_BUILT || typeof I.compute !== 'function') return false;
    return Object.keys(V52_FNS).every((name) => {
      let stub = false;
      const ok = V52_FNS[name].every((f) => {
        const fn = f.split('.').reduce((o, k) => (o == null ? o : o[k]), I);
        if (typeof fn !== 'function') { console.error('5.2 function missing: WTS_wp_integrity.' + f); return false; }
        if (!fn.NOT_BUILT) return true;
        stub = true; const r = fn(); return !!r && r.ok === false && r.code === 'NOT_BUILT';
      });
      return ok && (stubs.indexOf(name) !== -1) === stub;
    });
  } catch (e) { return false; }
})()]);
checks.push(['5.2 WTS_integrity_ext tsf / apb + WTS_integrity_page.write + WTS_calcRegistry.integrity in "Well Test & Flowlines"', (() => {
  try {
    const X = win.WTS_integrity_ext, E = win.WTS_calcRegistry && win.WTS_calcRegistry.integrity, stubs = Array.isArray(win.__V5_STUBS) ? win.__V5_STUBS : [];
    const ext = ['tsf', 'apb'].every((k) => X && X[k] && ['tabHtml', 'render', 'act', 'change', 'notes', 'csv', 'reset'].every((f) => typeof X[k][f] === 'function') &&
      (stubs.indexOf('WTS_integrity_ext.' + k) !== -1) === !!X[k].NOT_BUILT);
    return ext && !!win.WTS_integrity_page && typeof win.WTS_integrity_page.write === 'function' && !!E && E.group === 'Well Test & Flowlines' &&
      typeof E.render === 'function' && (stubs.indexOf('integrity page') !== -1) === !!E.NOT_BUILT;
  } catch (e) { return false; }
})()]);
// 5.3 Wave 0 (docs/V5X-PLAN.md §5.3.9 item 2, §5.3.10): WTS_hydraulics, WTS_wk_dynamic, WTS_wp_wcd — built, or a Wave-0 stub whose functions answer
// NOT_BUILT and whose name is in __V5_STUBS (the 5.0 check above warns while any stub is left). One check per namespace (smoke 357 → 360).
const V53_NS = {
  WTS_hydraulics: ['fitReadings', 'rheo', 'pipe', 'annulus', 'circulate', 'surgeSwab'],
  WTS_wk_dynamic: ['compute', 'fromWcd'],
  WTS_wp_wcd: ['model', 'base', 'job', 'sample', 'pct']
};
Object.keys(V53_NS).forEach((n) => checks.push(['5.3 ' + n + ' present (built, or a Wave-0 stub answering NOT_BUILT and listed in __V5_STUBS)', (() => {
  try {
    const v = win[n], stubs = Array.isArray(win.__V5_STUBS) ? win.__V5_STUBS : [];
    if (!v || !V53_NS[n].every((f) => typeof v[f] === 'function')) { console.error('5.3 namespace missing or incomplete: ' + n); return false; }
    if (!v.NOT_BUILT) return stubs.indexOf(n) === -1;
    return stubs.indexOf(n) !== -1 && V53_NS[n].every((f) => { const r = v[f](); return !!r && r.ok === false && r.code === 'NOT_BUILT'; });
  } catch (e) { return false; }
})()]));
// 5.5 Wave 0 (docs/V5X-PLAN.md §5.5-9, §5.5-7): WTS_testcost, WTS_calcApi, WTS_explain — built, or a Wave-0 stub whose functions answer NOT_BUILT
// and whose name is in __V5_STUBS (one check per namespace, smoke 360 → 363). The PRiSM_percentile function check (05, lane 5.5/L1) was added by the
// integrator when the lane merges (the plan's "+1 function check").
const V55_NS = {
  WTS_testcost: ['estimate', 'compare', 'fromPlan', 'actualsFrom', 'rules', 'tri', 'triCdf', 'pct'],
  WTS_calcApi: ['list', 'parse', 'runCase', 'job', 'toCsv', 'toJson', 'toWorkbook', 'formatDoc'],
  WTS_explain: ['register', 'has', 'syncHeader', 'build', 'open']
};
Object.keys(V55_NS).forEach((n) => checks.push(['5.5 ' + n + ' present (built, or a Wave-0 stub answering NOT_BUILT and listed in __V5_STUBS)', (() => {
  try {
    const v = win[n], stubs = Array.isArray(win.__V5_STUBS) ? win.__V5_STUBS : [];
    if (!v || !V55_NS[n].every((f) => typeof v[f] === 'function')) { console.error('5.5 namespace missing or incomplete: ' + n); return false; }
    if (!v.NOT_BUILT) return stubs.indexOf(n) === -1;
    return stubs.indexOf(n) !== -1 && V55_NS[n].filter((f) => f !== 'register').every((f) => { const r = v[f](); return !!r && r.ok === false && r.code === 'NOT_BUILT'; });
  } catch (e) { return false; }
})()]));
// 5.5 integration: the shared type-7 percentile of 05-regression (PRiSM_percentile, lane 5.5/L1; smoke 363 → 364).
checks.push(['PRiSM_percentile is the type-7 percentile (05-regression)', (() => { try { return typeof win.PRiSM_percentile === 'function' && win.PRiSM_percentile([1, 2, 3, 4], 0.5) === 2.5 && win.PRiSM_percentile([10, 20, 30], 0.1) === 12; } catch (e) { return false; } })()]);
// 5.4 Wave 0 (docs/V5X-PLAN.md section 5.4 §7 lead row, §15): WTS_wp_plan (+ METHODS), WTS_wellperf_ext.plan, WTS_wp_plan3d — built, or a Wave-0 stub
// answering NOT_BUILT (the page extension: inert) and listed in __V5_STUBS (one check per namespace, smoke 364 → 367). The no-pending-timer part of
// the plan's third check is the global idle check of this file (it covers the built 3D module too).
const V54_PLAN_FNS = ['design', 'solveTangent', 'solveTangent2', 'toolfaceStep', 'uncertainty', 'separation', 'offsets', 'job', 'adoptRows', 'doglegAt', 'bendingAt'];
checks.push(['5.4 WTS_wp_plan present with templates and METHODS (built: the three D17 rows; or a Wave-0 stub answering NOT_BUILT, listed in __V5_STUBS)', (() => {
  try {
    const v = win.WTS_wp_plan, stubs = Array.isArray(win.__V5_STUBS) ? win.__V5_STUBS : [];
    if (!v || !V54_PLAN_FNS.every((f) => typeof v[f] === 'function') || !v.templates || typeof v.templates.buildHold !== 'function' || typeof v.templates.sWell !== 'function' || !Array.isArray(v.METHODS)) { console.error('5.4 WTS_wp_plan missing or incomplete'); return false; }
    if (!v.NOT_BUILT) {
      const st = {}; v.METHODS.forEach((m) => { if (m && m.key) st[m.key] = m.status; });
      return stubs.indexOf('WTS_wp_plan') === -1 && st.planGeometry === 'pinned' && st.posUncertainty === 'pending' && st.separationFactor === 'pending';
    }
    return stubs.indexOf('WTS_wp_plan') !== -1 && v.METHODS.length === 0 && V54_PLAN_FNS.every((f) => { const r = v[f](); return !!r && r.ok === false && r.code === 'NOT_BUILT'; });
  } catch (e) { return false; }
})()]);
checks.push(['5.4 WTS_wellperf_ext.plan well-formed (built, or the inert Wave-0 stub listed in __V5_STUBS)', (() => {
  try {
    const x = win.WTS_wellperf_ext && win.WTS_wellperf_ext.plan, stubs = Array.isArray(win.__V5_STUBS) ? win.__V5_STUBS : [];
    const hooks = ['stepHtml', 'resHtml', 'render', 'act', 'change', 'input', 'marks', 'csv', 'notes', 'reset', 'resize'];
    if (!x || !hooks.every((f) => typeof x[f] === 'function')) { console.error('5.4 WTS_wellperf_ext.plan missing or incomplete'); return false; }
    if (!x.NOT_BUILT) return stubs.indexOf('WTS_wellperf_ext.plan') === -1;
    return stubs.indexOf('WTS_wellperf_ext.plan') !== -1 && x.stepHtml(3) == null && x.resHtml() == null && x.act('wpv_pl_design') === false && Array.isArray(x.marks()) && x.marks().length === 0;
  } catch (e) { return false; }
})()]);
checks.push(['5.4 WTS_wp_plan3d.mount present (built, or a Wave-0 stub answering NOT_BUILT, listed in __V5_STUBS)', (() => {
  try {
    const v = win.WTS_wp_plan3d, stubs = Array.isArray(win.__V5_STUBS) ? win.__V5_STUBS : [];
    if (!v || typeof v.mount !== 'function') { console.error('5.4 WTS_wp_plan3d missing'); return false; }
    if (!v.NOT_BUILT) return stubs.indexOf('WTS_wp_plan3d') === -1;
    const r = v.mount(); return stubs.indexOf('WTS_wp_plan3d') !== -1 && !!r && r.ok === false && r.code === 'NOT_BUILT';
  } catch (e) { return false; }
})()]);
// 6.0 Wave 0 (docs/WELL-SCHEMATIC-PLAN.md sections 3, 9, 12): the Well Schematic Builder — the five engine files and the page shell are built at
// Wave 0 (no stubs). One check per namespace of the frozen API table (tests/_schem-shapes.js, its wave-0 names and value types), the route, the
// extension host with the two wave-0 modules, one command read, nothing stored at load, and no timer after opening the page (smoke 369 → 382);
// the wave-1 merge adds the wave-1 half of the table, the lane functions of the checks file and the True view with the eight samples (382 → 385).
(function schematicW0() {
  let FXS = null;
  try { FXS = require('./tests/_schem-shapes.js'); } catch (e) { console.error('[schematic] fixture tests/_schem-shapes.js not readable: ' + e.message); }
  const nsOf = (n) => n.split('.').reduce((o, k) => (o == null ? o : o[k]), win);
  const isType = (v, t) => (t === 'array' ? Array.isArray(v) : t === 'object' ? (!!v && typeof v === 'object' && !Array.isArray(v)) : typeof v === t);
  ['WTS_schem', 'WTS_schem.op', 'WTS_schem.store', 'WTS_schem_fmt', 'WTS_schem_lib', 'WTS_schem_draw', 'WTS_schem_cmd', 'WTS_schem_page'].forEach((n) => checks.push(['6.0 ' + n + ' built with its wave-0 API (tests/_schem-shapes.js)', (() => {
    try {
      const row = FXS.API[n], v = nsOf(n);
      const miss = row.fn.w0.filter((f) => !v || typeof v[f] !== 'function').concat(Object.keys(row.val.w0).filter((k) => !v || !isType(v[k], row.val.w0[k])));
      if (!v || miss.length) console.error('6.0 ' + n + (v ? ' missing: ' + miss.join(', ') : ' missing'));
      return !!v && !v.NOT_BUILT && miss.length === 0;
    } catch (e) { console.error('6.0 ' + n + ' check threw: ' + e.message); return false; }
  })()]));
  checks.push(['6.0 WTS_calcRegistry.schematic in "Production & Reservoir" (hooks silent / after / store, status) + calcSchematic', (() => {
    const e = win.WTS_calcRegistry && win.WTS_calcRegistry.schematic;
    return !!e && e.key === 'schematic' && e.title === 'Well Schematic Builder' && e.navTitle === 'Well Schematic' && e.group === 'Production & Reservoir' &&
      !!e.hooks && e.hooks.silent === true && typeof e.hooks.after === 'function' && typeof e.hooks.store === 'function' && typeof e.status === 'function' &&
      typeof win.calcSchematic === 'function';
  })()]);
  checks.push(['6.0 WTS_schem_ext host with the wave-0 row panel (side) and Tally view (view:tally)', (() => {
    const X = win.WTS_schem_ext;
    return !!X && !!X.row && X.row.slot === 'side' && typeof X.row.html === 'function' && !!X.tally && X.tally.slot === 'view:tally' && typeof X.tally.html === 'function';
  })()]);
  checks.push(['6.0 the wave-1 API of the table (checks, revisions, hand-off, catalogue, drawing, commands) and the checks file (fixture key L1)', (() => {
    try {
      const miss = [];
      Object.keys(FXS.API).forEach((n) => { const row = FXS.API[n], v = nsOf(n); row.fn.w1.forEach((f) => { if (!v || typeof v[f] !== 'function') miss.push(n + '.' + f); }); Object.keys(row.val.w1).forEach((k) => { if (!v || !isType(v[k], row.val.w1[k])) miss.push(n + '.' + k); }); });
      const S = win.WTS_schem; [[S, FXS.L1.fn], [S.op, FXS.L1.ops], [S.rev, FXS.L1.revFn], [S.wp, FXS.L1.wpFn]].forEach(([o, l]) => l.forEach((f) => { if (!o || typeof o[f] !== 'function') miss.push(f); }));
      if (miss.length) console.error('6.0 wave 1 missing: ' + miss.join(', '));
      return miss.length === 0;
    } catch (e) { console.error('6.0 wave-1 API check threw: ' + e.message); return false; }
  })()]);
  checks.push(['6.0 the wave-2 engines (sheet, exports, assembly records, QR) and the page modules with their slots (fixture API_W2, EXT_W2)', (() => {
    const miss = [];
    Object.keys(FXS.API_W2).forEach((n) => FXS.API_W2[n].fn.forEach((f) => { if (!win[n] || typeof win[n][f] !== 'function') miss.push(n + '.' + f); }));
    Object.keys(FXS.EXT_W2).forEach((k) => { const m = win.WTS_schem_ext && win.WTS_schem_ext[k]; if (!m || m.slot !== FXS.EXT_W2[k] || typeof m.html !== 'function') miss.push('module ' + k); });
    if (miss.length) console.error('6.0 wave 2 missing: ' + miss.join(', '));
    return miss.length === 0;
  })()]);
  checks.push(['6.0 the nine samples build, with no error or warning open, and draw in the simple view and in the True view', (() => {
    try {
      const L = win.WTS_schem_lib, S = win.WTS_schem, D = win.WTS_schem_draw, ks = Object.keys(L.SAMPLES);
      return ks.length === 9 && ks.every((k) => { const M = L.SAMPLES[k].build(), c = S.ctxOf(M); return S.stats(M, c).checksOpen === 0 && [D.svg(M, c, {}), D.trueView(M, c, {})].every((r) => /^<svg/.test(r.svg) && /<\/svg>$/.test(r.svg) && !/NaN|undefined/.test(r.svg)); });
    } catch (e) { console.error('6.0 samples check threw: ' + e.message); return false; }
  })()]);
  checks.push(['6.0 the velocity string is offered and goes inside a tubing only (plan section 19)', (() => {
    try { return (() => { const S = win.WTS_schem, L = win.WTS_schem_lib, M = L.SAMPLES.a1.build(), t = M.strings.filter((s) => s.role === 'tubing')[0], r = S.op.applyTemplate(M, t.id, 'velocity', {}), a = S.op.addInner(M, { in: t.id, top_ft: 330, bot_ft: 7000 }); return S.FEATURES.velocityTemplate === true && L.templateKeys().indexOf('velocity') !== -1 && !r.ok && r.error.code === 'BAD_KIND' && a.ok && S.nest(a.M)[a.M.strings[a.M.strings.length - 1].id].host === t.id; })(); } catch (e) { return false; }
  })()]);
  checks.push(['6.0 WTS_schem_cmd reads "packer at 2500 m" as 2500 / 0.3048 ft', (() => {
    try { const p = win.WTS_schem_cmd.parse('packer at 2500 m', { metric: true }); return p.ok === true && p.cmds[0].op === 'place' && p.cmds[0].args.key === 'packer' && p.cmds[0].args.mds[0] === 2500 / 0.3048; } catch (e) { return false; }
  })()]);
  checks.push(['6.0 nothing stored for the schematic at load (wts_schematic, wts_page_schematic)', ctx.localStorage.getItem('wts_schematic') === null && ctx.localStorage.getItem('wts_page_schematic') === null]);
  // 6.2 (docs/V62-PLAN.md section 12 step 3): the path of a well for the bullhead, and the casing programme as a table
  checks.push(['6.2 WTS_wk_path takes the example well from the schematic: asked first, then tubing, tailpipe and casing with one bore each; WTS_wellkill_lists', (() => {
    try {
      const W = win.WTS_wk_path, M = win.WTS_schem_lib.SAMPLES.a1.build(), T = win.WTS_schem_take.path(M), one = W.fromTake(T, M, { packer: null, confirmed: [] });
      const r = W.fromTake(T, M, { packer: null, confirmed: one.asks.map((x) => x.key) }), L = win.WTS_wellkill_lists;
      return typeof W.ports === 'function' && one.code === 'ASK' && r.ok && r.path.sections.length === 4 && r.path.sections.every((s) => s.id_in > 0) && r.path.packer.md === 7510 && typeof L.read === 'function' && typeof L.write === 'function';
    } catch (e) { console.error('6.2 kill path check threw: ' + e.message); return false; }
  })()]);
  checks.push(['6.2 WTS_schem_prog reads a casing programme and refuses a liner without its top', (() => {
    try {
      const P = win.WTS_schem_prog, H = 'String\tOD (in)\tWeight (lb/ft)\tGrade\tHole (in)\tTop (ft)\tShoe (ft)\n', a = 'Surface\t13-3/8\t68\tK-55\t17-1/2\t0\t2500\n';
      const t = H + a + 'Liner\t7\t29\tL-80\t8-1/2\t2400\t5000', r = P.read(t, {}), bad = P.read(t.replace('2400', ''), {});
      return ['is', 'read', 'build', 'says'].every((k) => typeof P[k] === 'function') && P.is(t, {}) === true && r.ok && r.rows.length === 2 && r.rows[0].od_in === 13.375 && r.rows[1].shoe_ft === 5000 && !bad.ok;
    } catch (e) { console.error('6.2 casing programme check threw: ' + e.message); return false; }
  })()]);
  // 6.1 (docs/V61-PLAN.md section 14.3): the new functions of the lanes
  checks.push(['6.1 schematic: injection, flowRuns, the texts of L2, compare, the PDF text runs and the reader for calculations', (() => {
    const S = win.WTS_schem || {}, miss = [[S, 'WTS_schem', ['injection', 'flowRuns', 'sizeText', 'hungText', 'nogoText']], [win.WTS_schem_compare, 'WTS_schem_compare', ['diff', 'sheet', 'title', 'choices']], [win.WTS_schem_io, 'WTS_schem_io', ['textRuns', 'injected', 'smallestId']], [win.WTS_schem_take, 'WTS_schem_take', ['path', 'through', 'merge', 'volume']]]
      .reduce((o, r) => o.concat(r[2].filter((k) => !r[0] || typeof r[0][k] !== 'function').map((k) => r[1] + '.' + k)), []);
    if (S.INJECT !== 1) miss.push('WTS_schem.INJECT'); if (miss.length) console.error('6.1 missing: ' + miss.join(', ')); return miss.length === 0;
  })()]);
  checks.push(['6.1 an injection string and a sized strapped line are read; the flow path and the taken geometry leave the string out (66.09 bbl)', (() => {
    try {
      const S = win.WTS_schem, M = win.WTS_schem_lib.SAMPLES.a1.build(), t = M.strings.filter((s) => s.role === 'tubing')[0], r = S.op.addInner(M, { in: t.id, kind: 'work', inject: { set_psi: 1500 }, pipe: { kind: 'ct', od_in: 0.25, id_in: 0.152 }, top_ft: 0, bot_ft: 7000, name: 'DHCI' }), i = S.injection(r.M)[0], p = win.WTS_schem_take.path(r.M);
      return r.ok && i.how === 'inside' && i.md_ft === 7000 && i.id_in === 0.152 && i.set_psi === 1500 && i.tvd_ft === null && S.flowRuns(r.M).runs.length === 1 && p.ok && p.inner.length === 0 && Math.abs(win.WTS_schem_take.volume(p.tubing) - 66.09) < 0.01;
    } catch (e) { console.error('6.1 injection check threw: ' + e.message); return false; }
  })()]);
  checks.push(['6.1 coiled tubing sizes, the hanging check and its card; the schematic button of Circulation hydraulics', (() => {
    try {
      const p = win.WTS_ctpipe.props(1.5, 0.125), c = win.WTS_wp_integrity.ct({ use: 'job', topMd: 0, botMd: 10000, sec: [{ od_in: 1.5, wall_in: 0.125, len_ft: null }], Yp_psi: 80000, collapse_psi: null, hostId_in: 2.992, end: 'open', inPpg: 8.6, outPpg: 8.6, pIn_psig: 0, whp_psig: 0, bha_lbf: 0 }, {});
      return p.ok && Math.abs(p.wt_ppf - 1.8357) < 1e-3 && Math.abs(c.injector_lbf - 15941.8) < 16 && !!win.WTS_integrity_ext.wct && typeof win.WTS_circUi.takeSchem === 'function';
    } catch (e) { console.error('6.1 coiled tubing check threw: ' + e.message); return false; }
  })()]);
  // the page never starts a timer: open it, load the example, idle 5 s of virtual time
  let okTimers = false, detail = '';
  try {
    const harness = require('./tests/_harness');
    const app = harness.loadApp({ fromSources: false, timers: 'manual', console: 'capture' });
    app.hook.nav('schematic');
    const opened = !!app.el('wsb_root'), s = opened ? app.find('#wsb_empty [data-act="sample"]') : null;
    if (s) app.click(s);
    const drawn = !!app.find('#wsb_draw [data-wsb="row"]');
    app.flush(5000);
    okTimers = opened && drawn && app.pendingTimers() === 0;
    if (!opened) detail = 'the schematic page did not render (49-calc-schem.js not injected?)';
    else if (!okTimers) detail = JSON.stringify({ drawn, timers: app.timers() }).slice(0, 600);
  } catch (e) { detail = e.message; }
  if (detail) console.error('[schematic] after opening the page and loading the example:', detail);
  checks.push(['6.0 no timers 5 s after opening the Well Schematic Builder and loading the example', okTimers]);
})();
checks.push(['6.8 WTS_leak + WTS_leakrate_compute: a valve that leaks 6.39 scf/min, no pass without the unseen temperature change; WTS_calcRegistry.leakrate', (() => {
  const e = win.WTS_calcRegistry && win.WTS_calcRegistry.leakrate, f = win.WTS_leakrate_compute; if (!win.WTS_leak || typeof f !== 'function' || !e || e.group !== 'Well Test & Flowlines' || typeof e.render !== 'function' || typeof win.calcLeakRate !== 'function') return false;
  const go = (dT) => f({ what: 'sssv', mode: 'press', fill: 'gas', leak: 'gas', dir: 'in', psrc: 2500, sg: 0.65, co2: 0, h2s: 0, n2: 0, T: 80, dT, res: 1, uV: 2, H: 1480, rows: [500, 505, 511, 516, 521, 527, 532].map((p, k) => ({ n: k + 1, t: 5 * k, p, T: '' })), vol: { mode: 'typed', V: 75.2389 }, lim: { key: 'us_sssv' }, patm: 14.696 });
  const a = go(1), b = go(''); return a.ok && Math.abs(a.q - 6.39146) < 1e-3 && a.verdict.st === 'ok' && b.verdict.st === 'warn';
})()]);
checks.push(['6.8 WTS_welldepth: a survey to TVD and back to every depth with that TVD; WTS_calcRegistry.welldepth', (() => {
  const e = win.WTS_calcRegistry && win.WTS_calcRegistry.welldepth, W = win.WTS_welldepth; if (!W || !e || e.group !== 'Well Test & Flowlines' || typeof e.render !== 'function' || typeof win.calcWellDepth !== 'function') return false;
  const p = W.survey([[0, 0, 0], [6000, 0, 0], [9000, 90, 0], [9500, 94, 0], [10000, 88, 0]]), m = p.ok && W.mdAt(p, 7890); return !!m && m.ok && m.md.length === 2 && Math.abs(m.md[0] - 8724.34) < 0.01 && Math.abs(W.at(p, 10000).tvd - 7883.691) < 0.01;
})()]);
checks.push(['WTS_calcRegistry.testlog in "Well Test & Flowlines"', !!(win.WTS_calcRegistry && win.WTS_calcRegistry.testlog &&
  win.WTS_calcRegistry.testlog.group === 'Well Test & Flowlines' && typeof win.WTS_calcRegistry.testlog.render === 'function')]);
checks.push(['WTS_baseConditions.patm (no key → page default) + WTS_units.unitTable + WTS_wells.meta', (() => {
  try {
    const B = win.WTS_baseConditions, r = B && B.patm && B.patm.resolve(14.7);
    return !!r && r.psia === 14.7 && r.fromSetting === false && typeof win.WTS_units.unitTable === 'function' && typeof win.WTS_wells.meta === 'function';
  } catch (e) { return false; }
})()]);
// 6.8, group B: Flammable Gas Cloud and the oil burner of Flare Simulation (40-calc-cloud, 40-calc-burner, 49-calc-gascloud, 48-calc-pk-burner)
checks.push(['WTS_gascloud engines + WTS_calcRegistry.gascloud in "Flare & Relief" + renderGasCloud / calcGasCloud', (() => {
  const e = win.WTS_calcRegistry && win.WTS_calcRegistry.gascloud;
  return ['WTS_gascloud_lfl', 'WTS_gascloud_run', 'WTS_gascloud_compute', 'renderGasCloud', 'calcGasCloud'].every((f) => typeof win[f] === 'function') && !!win.WTS_gascloud && !!e && e.group === 'Flare & Relief';
})()]);
checks.push(['WTS_gascloud_lfl: 85 % methane gas burns from 3.91 vol % (lower set)', (() => {
  try { const r = win.WTS_gascloud_lfl({ x: { c1: 85, c2: 6, c3: 3, ic4: 0.6, nc4: 0.8, ic5: 0.3, nc5: 0.3, c6: 0.2, c7: 0.2, co2: 2, n2: 1.5, h2s: 0.1 }, set: 'low' }); return r.ok && Math.abs(r.lfl - 3.91) < 0.01; } catch (e) { console.error('WTS_gascloud_lfl threw:', e.message); return false; }
})()]);
checks.push(['WTS_burner_compute: 5,000 bbl/d of 35 °API = 334.1 MW, flame 38.7 m; WTS_burnerForm', (() => {
  try { const r = win.WTS_burner_compute({ q: 5000, api: 35, qg: 0, nhv: 1000, h: 20, deck: 20, boom: 26, F: 0.5, tau: 1, ang: 45, n: 1, ws: 0 }); return r.ok && Math.abs(r.Q_kW / 1000 - 334.09) < 0.3 && Math.abs(r.L_m - 38.69) < 0.05 && !!win.WTS_burnerForm; } catch (e) { console.error('WTS_burner_compute threw:', e.message); return false; }
})()]);
// v3.2 Chemical Injection engine (49-calc-cheminj.js): window.WTS_cheminj namespace + WTS_cheminj_compute
checks.push(['window.WTS_cheminj engines + WTS_cheminj_compute (function)',
  !!win.WTS_cheminj && typeof win.WTS_cheminj_compute === 'function' &&
  ['spread', 'hydrateDose', 'doseRate', 'pumpSetting', 'pumpOptions', 'injectionPressure', 'supplyGas', 'calibration', 'tank', 'stats']
    .every((f) => typeof win.WTS_cheminj[f] === 'function')]);
checks.push(['WTS_cheminj_compute page defaults (H1) ≈ 1061.5 lb/d methanol, air 45.6 psig', (() => {
  try {
    const r = win.WTS_cheminj_compute({});
    const L1 = r.ok && r.lines[0];
    return !!L1 && Math.abs(L1.hydrate.inh.solution_lb_d - 1061.5) < 32 && Math.abs(L1.pump.airDesign - 45.6) < 0.5;
  } catch (e) { console.error('WTS_cheminj_compute threw:', e.message); return false; }
})()]);
// v3.2 Chemical Injection page: registry entry (Test System Safety, silent restore) + page entry points
checks.push(['WTS_calcRegistry.cheminj in "Test System Safety" (hooks.silent) + renderChemInj / calcChemInj', (() => {
  const e = win.WTS_calcRegistry && win.WTS_calcRegistry.cheminj;
  return !!e && e.key === 'cheminj' && e.title === 'Chemical Injection' && e.group === 'Test System Safety' &&
    !!e.hooks && e.hooks.silent === true && typeof e.hooks.after === 'function' &&
    typeof win.renderChemInj === 'function' && typeof win.calcChemInj === 'function';
})()]);
// Round-10 — live data (6N-*.js): Modbus core + station, Modbus page, Mini WellOS
checks.push(['window.WTS_modbus (object)',            !!win.WTS_modbus && typeof win.WTS_modbus === 'object']);
checks.push(['WTS_modbus.createClient / createStation', !!win.WTS_modbus && typeof win.WTS_modbus.createClient === 'function' && typeof win.WTS_modbus.createStation === 'function']);
checks.push(['WTS_modbus.crc16("123456789") = 0x4B37', (() => { try { return win.WTS_modbus.crc16([49, 50, 51, 52, 53, 54, 55, 56, 57]) === 0x4B37; } catch (e) { return false; } })()]);
checks.push(['WTS_modbus.getTags (function)',        !!win.WTS_modbus && typeof win.WTS_modbus.getTags === 'function']);
checks.push(['WTS_calcRegistry.modbus + wellos registered', !!(win.WTS_calcRegistry && win.WTS_calcRegistry.modbus && win.WTS_calcRegistry.wellos)]);
checks.push(['WTS_modbus idle: no station at load',  !!win.WTS_modbus && win.WTS_modbus.station() === null]);
// 5.6.1 Surge tank template (61-modbus-surge.js) and the poll-loop deriver hook (61-modbus-station.js)
checks.push(['WTS_liveSpread.TEMPLATES.surgeGauge has 13 points', (() => { try { return win.WTS_liveSpread.TEMPLATES.surgeGauge.points.length === 13; } catch (e) { return false; } })()]);
checks.push(['WTS_modbus.registerDeriver (function)', !!win.WTS_modbus && typeof win.WTS_modbus.registerDeriver === 'function']);
// v3.0 historian (47-calc-historian.js): Mini WellOS page + record/query API, nothing opened at load
checks.push(['window.WTS_historian API (record/query/exportDb/importFile)', !!win.WTS_historian &&
  ['record', 'query', 'listTags', 'stats', 'exportCSV', 'exportXLSX', 'exportDb', 'importFile', 'purge', 'setRetention'].every((f) => typeof win.WTS_historian[f] === 'function')]);
checks.push(['WTS_calcRegistry.historian in "Live Data"', !!(win.WTS_calcRegistry && win.WTS_calcRegistry.historian && win.WTS_calcRegistry.historian.group === 'Live Data')]);
checks.push(['historian store not opened at load', !!win.WTS_historian && win.WTS_historian.status().ready === false]);
checks.push(['WTS_project has storage module',       !!(win.WTS_project && win.WTS_project.listModules().indexOf('storage') !== -1)]);
(function storageRoundTrip() {
  let ok = false;
  try {
    const ls = ctx.localStorage;
    ls.setItem('wts_page_smoke', '{"v":1,"f":{"x":"7"}}');
    ls.setItem('wts_unit_system', 'metric');
    const payload = win.WTS_project._buildPayload();
    const keys = payload.modules.storage && payload.modules.storage.keys;
    const captured = !!keys && keys.wts_page_smoke === '{"v":1,"f":{"x":"7"}}' && !('wts_unit_system' in keys);
    ls.removeItem('wts_page_smoke');
    const res = win.WTS_project.loadFromObject(JSON.parse(JSON.stringify(payload)));
    ok = captured && !res.error && ls.getItem('wts_page_smoke') === '{"v":1,"f":{"x":"7"}}' &&
         ls.getItem('wts_unit_system') === 'metric';
    ls.removeItem('wts_page_smoke'); ls.removeItem('wts_unit_system');
  } catch (e) { console.error('storage round-trip threw:', e.message); }
  checks.push(['WTS_project storage module round-trip', ok]);
})();

// ── Gap-closure contracts C1–C9 + work-package exports (WP0 task 0.5) ──
const CONTRACT_FNS = {
  C1: ['PRiSM_getWell', 'PRiSM_setWell', 'PRiSM_acceptWellDefaults', 'PRiSM_pvt_effective', 'PRiSM_mpTable', 'PRiSM_renderWellCard'],
  C2: ['PRiSM_getAnalysisData', 'PRiSM_rateHistory', 'PRiSM_timeFunction', 'PRiSM_datasetHash', 'PRiSM_compute_bourdet'],
  C3: ['PRiSM_physicalModel', 'PRiSM_evalWbsSkin', 'PRiSM_lap_horizontal', 'PRiSM_pd_lap_homogeneous'],
  C4: ['PRiSM_setLastFit', 'PRiSM_getLastFit', 'PRiSM_fitPhysical', 'PRiSM_fitRate', 'PRiSM_agarwalTime'],
  C5: ['PRiSM_applyTypeCurveMatch', 'PRiSM_matchToPhysical'],
  C6: ['PRiSM_plot_mdh', 'PRiSM_plot_message', 'PRiSM_plotResetView', 'PRiSM_plotSetView', 'PRiSM_buildPlotData',
       'PRiSM_drawActivePlot', 'PRiSM_evalModelCurve', 'PRiSM_detectPeriods'],
  C7: ['PRiSM_registerTabPanel', 'PRiSM_mountTabPanels', 'PRiSM_registerPostDrawHook', 'PRiSM_commitDataset', 'PRiSM_setModel'],
  C8: ['PRiSM_saveState', 'PRiSM_restoreState'],
  C9: ['PRiSM_gotoStep', 'PRiSM_currentStep', 'PRiSM_stepStatus', 'PRiSM_renderRail', 'PRiSM_analyse', 'PRiSM_openTools',
       'PRiSM_closeTools', 'PRiSM_listTools', 'PRiSM_undo', 'PRiSM_redo', 'PRiSM_canUndo', 'PRiSM_canRedo',
       'PRiSM_loadDemoData', 'PRiSM_seedDefaultSample', 'PRiSM_renderFlowPeriods'],
  WP3: ['PRiSM_autoMatchSync', 'PRiSM_applyAutoMatchRow', 'PRiSM_refreshInterpretation', 'PRiSM_renderAutoMatchPanel', 'PRiSM_interpretCurrentFit'],
  WP5: ['PRiSM_semilogAnalysis', 'PRiSM_skinSummary', 'PRiSM_skinDecomposition', 'PRiSM_rateDependentSkin', 'PRiSM_renderSemilogPanel', 'PRiSM_semilogPlotLine'],
  WP7: ['PRiSM_renderPlotsTab', 'PRiSM_renderModelTab', 'PRiSM_renderParamsTab', 'PRiSM_renderMatchTab', 'PRiSM_renderRegressTab', 'PRiSM_autoAlignOverlay', 'PRiSM_renderFitResults'],
  WP9: ['PRiSM_renderReportTab', 'PRiSM_buildReportHTML', 'PRiSM_buildReportCSV', 'PRiSM_exportCSV', 'PRiSM_reportData', 'PRiSM_reportResults', 'PRiSM_exportReport'],
  WP10: ['PRiSM_runAnalysisKey', 'PRiSM_disarmAnalysisKey', 'PRiSM_renderAnalysisKeyToolbar', 'PRiSM_renderPlotToolsPanel', 'PRiSM_detectAnnotationsForData'],
  WP11: ['PRiSM_deconvolveDataset', 'PRiSM_applyDeconvolvedPi', 'PRiSM_inverseSimDataset', 'PRiSM_renderDatasetsPanel', 'PRiSM_renderPLTInversePanel'],
  WP12: ['PRiSM_declineResults', 'PRiSM_fitDecline', 'PRiSM_rtaData', 'PRiSM_rtaFMB', 'PRiSM_rtaLinearFlow', 'PRiSM_rtaSummary',
         'PRiSM_renderDeclineResultsPanel', 'PRiSM_renderRTAPanel', 'PRiSM_fetkovich_typecurve'],
  WP14: ['PRiSM_listGauges', 'PRiSM_setGauge', 'PRiSM_removeGauge', 'PRiSM_setPrimaryGauge', 'PRiSM_primaryGauge',
         'PRiSM_gaugeResolutionCheck', 'PRiSM_gaugeSamplingLimit', 'PRiSM_addEvent', 'PRiSM_listEvents', 'PRiSM_removeEvent',
         'PRiSM_clearEvents', 'PRiSM_setEventClock', 'PRiSM_eventsToRateSchedule', 'PRiSM_seedPeriodsFromEvents',
         'PRiSM_rockCompressibility', 'PRiSM_ctBuild', 'PRiSM_ctApply', 'PRiSM_renderGaugeRegister', 'PRiSM_renderEventsLog',
         'PRiSM_renderCtBuilder', 'PRiSM_renderGaugeCheckPanel'],
  WP15: ['PRiSM_saveFit', 'PRiSM_listFits', 'PRiSM_getFit', 'PRiSM_removeFit', 'PRiSM_renameFit', 'PRiSM_adoptFit',
         'PRiSM_setFitCompare', 'PRiSM_getFitCompare', 'PRiSM_toggleFitCompare', 'PRiSM_setFitOverlay', 'PRiSM_fitCompareTable',
         'PRiSM_fitOverlayCurve', 'PRiSM_createBranch', 'PRiSM_switchBranch', 'PRiSM_renameBranch', 'PRiSM_deleteBranch',
         'PRiSM_listBranches', 'PRiSM_activeBranch', 'PRiSM_modelPlainInfo', 'PRiSM_searchModels', 'PRiSM_modelSearchTerms',
         'PRiSM_renderFitWorkspacePanel', 'PRiSM_renderModelBrowserPanel',
         'PRiSM_gasPseudoTime', 'PRiSM_gasSkinSummary', 'PRiSM_gasBasis', 'PRiSM_setGasOption', 'PRiSM_skinVsRate',
         'PRiSM_deliverabilityPoints', 'PRiSM_gasDeliverability', 'PRiSM_oilDeliverability', 'PRiSM_deliverability',
         'PRiSM_renderGasPanel', 'PRiSM_renderRateSkinPanel', 'PRiSM_renderDeliverabilityPanel',
         'PRiSM_declineDiagnostics', 'PRiSM_plot_decline_D', 'PRiSM_plot_decline_b'],
};
Object.keys(CONTRACT_FNS).forEach((c) => CONTRACT_FNS[c].forEach((fn) => checks.push([c + ' window.' + fn, typeof win[fn] === 'function'])));
checks.push(['C3 window.PRiSM_convert (object)', !!win.PRiSM_convert && typeof win.PRiSM_convert.kh === 'function']);
checks.push(['C3 window.PRiSM_pseudoSkin.bronsMarting', !!win.PRiSM_pseudoSkin && typeof win.PRiSM_pseudoSkin.bronsMarting === 'function']);
checks.push(['C1 window.PRiSM_DEFAULT_SAMPLE_META', !!win.PRiSM_DEFAULT_SAMPLE_META && win.PRiSM_DEFAULT_SAMPLE_META.pi === 4200]);
checks.push(['C6 window.PRiSM_PLOT_REGISTRY has mdh', !!(win.PRiSM_PLOT_REGISTRY && win.PRiSM_PLOT_REGISTRY.mdh)]);
checks.push(['C7 registries (tabPanels, tabHooks, postDrawHooks, stepViews)',
  !!win.PRiSM_tabPanels && !!win.PRiSM_tabHooks && !!win.PRiSM_postDrawHooks && !!win.PRiSM_stepViews && typeof win.PRiSM_stepViews[2] === 'function']);
(function panelIds() {
  const ids = (n) => { const p = win.PRiSM_tabPanels && win.PRiSM_tabPanels[n]; return (Array.isArray(p) ? p : []).map((x) => x && x.id); };
  const want = { 1: ['prism_well_test', 'crop', 'prism_ct_builder', 'prism_gauge_register', 'prism_events_log'],
                 2: ['semilog', 'linetools', 'regimes', 'prism_gauge_resolution', 'prism_gas_basis', 'prism_rate_skin', 'prism_deliverability', 'prism_fit_compare'],
                 3: ['prism_model_browser'], 6: ['prism_interp_panel', 'dcaResults', 'prism_fit_workspace'] };
  Object.keys(want).forEach((n) => want[n].forEach((id) => checks.push(['C7 Tab ' + n + ' panel "' + id + '"', ids(n).indexOf(id) !== -1])));
})();
checks.push(['WP14 field-tools post-draw hook registered once',
  Array.isArray(win.PRiSM_postDrawHooks) && win.PRiSM_postDrawHooks.filter((f) => f && f._prismId === 'fieldtools-markers').length === 1]);
['workspace-fit-overlays', 'gas-pseudotime-label'].forEach((id) => checks.push(['WP15 post-draw hook "' + id + '" registered once',
  Array.isArray(win.PRiSM_postDrawHooks) && win.PRiSM_postDrawHooks.filter((f) => f && f._prismId === id).length === 1]));
checks.push(['WP15 report sections registry (workspace + gas)', Array.isArray(win.PRiSM_reportSections) && win.PRiSM_reportSections.length >= 4]);
checks.push(['WP15 plot registry declineD / declineB', !!(win.PRiSM_PLOT_REGISTRY && win.PRiSM_PLOT_REGISTRY.declineD && win.PRiSM_PLOT_REGISTRY.declineB)]);
(function wp15Numbers() {
  // Hand values: linear m(p) = 2p → ΔpS = 0.8686·100·2/2 = 86.86 psi at pwf 1000; Arps b = 0.5, Di = 0.01: D(100 d) = 0.01/1.5.
  let ok = false;
  try {
    const g = win.PRiSM_gasSkinSummary({ S: 2, m: 100, pbar: 2000, pwf: 1000, table: { mOf: (p) => 2 * p, pOf: (m) => m / 2 } });
    ok = Math.abs(g.dpS - 86.86) < 1e-9 && win.PRiSM_searchModels('valley')[0].key === 'doublePorosity';
  } catch (e) { ok = false; }
  checks.push(['WP15 gas skin summary + model search', ok]);
})();
(function fieldToolsNumbers() {
  // Hand value: Hall (1953) φ = 0.2 → 1.782e-6 / 0.2^0.438 = 3.6063e-6 1/psi.
  let ok = false;
  try { ok = Math.abs(win.PRiSM_rockCompressibility(0.2, 'hall') - 3.6063e-6) < 1e-9; } catch (e) { ok = false; }
  checks.push(['WP14 Hall rock compressibility', ok]);
})();
(function registryMeta() {
  const M = win.PRiSM_MODELS || {};
  const bad = Object.keys(M).filter((k) => k !== 'userDefined' && !(M[k] && (M[k].kind === 'pressure' || M[k].kind === 'rate')));
  if (bad.length) console.error('models without kind:', bad.join(', '));
  checks.push(['C3 every registry model has kind pressure|rate', bad.length === 0]);
})();

// No perpetual timers (WP0 0.5): load the real page in the acceptance harness,
// open PRiSM on the demo data, let it idle 5 s of virtual time → nothing pending.
(function noPerpetualTimers() {
  let ok = false, detail = '';
  try {
    const harness = require('./tests/_harness');
    const app = harness.loadApp({ fromSources: false, timers: 'manual', console: 'capture' });
    app.openPRiSM();
    app.flush(5000);
    const n = app.pendingTimers();
    ok = n === 0;
    if (!ok && typeof app.timers === 'function') detail = JSON.stringify(app.timers()).slice(0, 600);
  } catch (e) { detail = e.message; }
  if (detail) console.error('pending timers after 5 s idle:', detail);
  checks.push(['no perpetual timers after 5 s idle (PRiSM open)', ok]);
})();
// Round-10: Mini WellOS polling Modbus (built-in simulator) stops when the page closes.
(function noModbusTimersAfterLeaving() {
  let ok = false, detail = '';
  try {
    const harness = require('./tests/_harness');
    const app = harness.loadApp({ fromSources: false, timers: 'manual', console: 'capture' });
    const M = app.win.WTS_modbus;
    M.saveConfig(M.demoConfig());
    app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: '2d' }));
    app.hook.nav('wellos');
    app.flush(2500);
    const polling = !!(M.station() && M.station().isRunning());
    app.hook.nav('home');
    app.flush(5000);
    ok = polling && app.pendingTimers() === 0 && M.station() === null;
    if (!ok) detail = 'polling=' + polling + ' pending=' + app.pendingTimers() + ' ' + (typeof app.timers === 'function' ? JSON.stringify(app.timers()).slice(0, 400) : '');
    // 5.6.1: the same with the Surge tank template on its demo device and the Spread view
    const L = app.win.WTS_liveSpread;
    if (ok && L) {
      const r = L.apply({ mode: 'new', transport: 'sim' });
      app.hook.nav('wellos');
      app.flush(2500);
      const c = M.wellos.controller(), spv = !!(r && r.ok && c && c.view() === 'spread' && M.station() && M.station().isRunning());
      app.hook.nav('home');
      app.flush(5000);
      ok = spv && app.pendingTimers() === 0 && M.station() === null;
      if (!ok) detail = 'surge spread: view=' + spv + ' pending=' + app.pendingTimers();
    }
  } catch (e) { detail = e.message; }
  if (detail) console.error('Mini WellOS timers:', detail);
  checks.push(['no timers after leaving Mini WellOS (Modbus polling stopped; also the Surge tank spread view)', ok]);
})();

// ── v3.3 Build-up Surveillance (docs/BUILDUP-SURVEILLANCE-PLAN.md §9 WP6: 9 checks, 317 → 326) ──
// Each check names the file (and work package) that provides it, so a missing engine fails with a clear message.
(function buildupChecks() {
  const miss = (what, file) => console.error('[buildup] ' + what + ' — expected from ' + file);
  const B = win.WTS_buildup || {};
  const reg = win.WTS_calcRegistry && win.WTS_calcRegistry.buildup;
  const okReg = !!reg && reg.key === 'buildup' && reg.group === 'Production & Reservoir' && !!reg.hooks && reg.hooks.silent === true &&
    typeof reg.hooks.after === 'function' && typeof reg.render === 'function' && typeof win.renderBuildup === 'function' && typeof win.calcBuildup === 'function';
  if (!okReg) miss('WTS_calcRegistry.buildup (group, hooks.silent, render)', 'prism-build/49-calc-buildup.js (WP6)');
  checks.push(['WTS_calcRegistry.buildup in "Production & Reservoir" (hooks.silent) + renderBuildup / calcBuildup', okReg]);
  let okCompute = false;
  try { okCompute = typeof win.WTS_buildup_compute === 'function' && win.WTS_buildup_compute({}).ok === false; } catch (e) { okCompute = false; }
  if (!okCompute) miss('window.WTS_buildup_compute({}) → {ok:false} without throwing', 'prism-build/49-calc-buildup-run.js (WP2)');
  checks.push(['window.WTS_buildup_compute (function) and WTS_buildup_compute({}).ok === false', okCompute]);
  const AI = win.PRiSM_autoInterp || {};
  const okInterp = typeof AI.interpret === 'function';
  if (!okInterp) miss('PRiSM_autoInterp.interpret', 'prism-build/53-prism-autointerp.js (WP1)');
  checks.push(['PRiSM_autoInterp.interpret (function)', okInterp]);
  let okCC = false;
  try {
    const cc = win.PRiSM_MODELS && win.PRiSM_MODELS.closedCircle;
    const v = cc && cc.pd(1e4, { Cd: 100, S: 0, reD: 5000 });
    const x = Array.isArray(v) ? v[0] : v;
    okCC = !!cc && cc.kind === 'pressure' && typeof x === 'number' && isFinite(x);
  } catch (e) { okCC = false; }
  if (!okCC) miss('PRiSM_MODELS.closedCircle (pd(1e4) finite, kind pressure)', 'prism-build/53-prism-autointerp.js (WP1)');
  checks.push(['PRiSM_MODELS.closedCircle.pd(1e4) finite, kind "pressure"', okCC]);
  const okSkin = !!win.PRiSM_skinCheck && typeof win.PRiSM_skinCheck.mechanicalSkin === 'function';
  if (!okSkin) miss('PRiSM_skinCheck.mechanicalSkin', 'prism-build/54-prism-skin.js (WP7)');
  checks.push(['PRiSM_skinCheck.mechanicalSkin (function)', okSkin]);
  const okCal = !!win.PRiSM_autoInterpCal && Array.isArray(win.PRiSM_autoInterpCal.table);
  if (!okCal) miss('PRiSM_autoInterpCal.table (array)', 'prism-build/55-prism-autointerp-cal.js (WP4 placeholder, WP8 calibrated)');
  checks.push(['PRiSM_autoInterpCal.table (array)', okCal]);
  let okSha = false;
  try { okSha = !!B.review && B.review.sha256('abc') === 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'; } catch (e) { okSha = false; }
  if (!okSha) miss('WTS_buildup.review.sha256("abc") = ba7816bf…', 'prism-build/49-calc-buildup-review.js (WP5)');
  checks.push(['WTS_buildup.review.sha256("abc") = ba7816bf…15ad', okSha]);
  let okHash = false;
  try { okHash = typeof AI.hash16 === 'function' && AI.hash16('abc') === '1a47e90bb9de7311'; } catch (e) { okHash = false; }
  if (!okHash) miss('PRiSM_autoInterp.hash16("abc") = 1a47e90bb9de7311', 'prism-build/53-prism-autointerp.js (WP0)');
  checks.push(['PRiSM_autoInterp.hash16("abc") = 1a47e90bb9de7311', okHash]);
  // No timers 5 s after opening the page (the page never starts an analysis on its own).
  let okTimers = false, detail = '';
  try {
    const harness = require('./tests/_harness');
    const app = harness.loadApp({ fromSources: false, timers: 'manual', console: 'capture' });
    app.hook.nav('buildup');
    const opened = !!app.el('bu_root');
    app.flush(5000);
    okTimers = opened && app.pendingTimers() === 0;
    if (!opened) detail = 'the buildup page did not render (49-calc-buildup.js not injected?)';
    else if (!okTimers) detail = JSON.stringify(app.timers()).slice(0, 600);
  } catch (e) { detail = e.message; }
  if (detail) console.error('[buildup] pending timers after opening the page:', detail);
  checks.push(['no timers 5 s after opening Build-up Surveillance', okTimers]);
})();

// ── v3.3.2 Help centre (docs/HELP-GUIDE-PLAN.md §7.6, WP-H) ──
// The API exists after the full concat (49-calc-help-print.js sorts before 49-calc-help.js, so every help
// file merges into WTS_help: renderBook is required once the print module is in the build). The content
// counts (≥ 66 guides, ≥ 10 tasks) are required once every content file is in; until then load() must
// run every factory present without an error.
(function helpChecks() {
  const H = win.WTS_help || {};
  const api = ['open', 'mount', 'load', 'renderGuide', 'search', 'syncHeader'];
  const okApi = api.every((f) => typeof H[f] === 'function');
  if (!okApi) console.error('[help] WTS_help is missing ' + api.filter((f) => typeof H[f] !== 'function').join(', ') + ' — expected from prism-build/49-calc-help.js (WP-H)');
  checks.push(['window.WTS_help.' + api.join(' / '), okApi]);
  const printIn = fs.existsSync(path.join(__dirname, '49-calc-help-print.js'));
  checks.push(['WTS_help.renderBook + renderGuide after the full concat' + (printIn ? '' : ' (print module not in yet: renderGuide only)'),
    typeof H.renderGuide === 'function' && (!printIn || typeof H.renderBook === 'function')]);
  const reg = win.WTS_calcRegistry && win.WTS_calcRegistry.help;
  checks.push(['WTS_calcRegistry.help in "Overview" (render, no calc)', !!reg && reg.key === 'help' && reg.group === 'Overview' && typeof reg.render === 'function']);
  let okLoad = false, detail = '';
  try {
    const C = H.load();
    const files = ['start', 'overview', 'metering', 'welltest', 'simcourse', 'wpcourse', 'production', 'safety', 'process', 'flare', 'utilities']
      .map((g) => '48-calc-help-' + g + '.js');
    const all = files.every((f) => fs.existsSync(path.join(__dirname, f)));
    const n = Object.keys(C.guides || {}).length, t = (C.tasks || []).length;
    okLoad = !(H.loadErrors || []).length && (!all || (n >= 66 && t >= 10));
    detail = n + ' guides, ' + t + ' tasks' + (all ? '' : ' (content files not all in yet)') + ((H.loadErrors || []).length ? '; ' + H.loadErrors.join('; ') : '');
  } catch (e) { detail = e.message; }
  if (!okLoad) console.error('[help] WTS_help.load():', detail);
  checks.push(['WTS_help.load() without errors (' + detail + ')', okLoad]);
})();

// ── v3.4 DFIT (docs/DFIT-PLAN.md §9 WP6: 9 checks) ──
// The engine checks fail with a clear message while 56 / 57 / 58 / 48-calc-wellbore / 49-calc-dfit-triage are still WP0
// stubs and pass after integration; the shell checks (plot registry entries) need the WPH generic hooks.
(function dfitChecks() {
  const isFn = (f) => typeof f === 'function';
  const real = (f) => isFn(f) && !f._dfitStub;
  const API = ['PRiSM_dfit_dsHash', 'PRiSM_dfit_prepare', 'PRiSM_dfit_resample', 'PRiSM_dfit_events', 'PRiSM_dfit_g', 'PRiSM_dfit_gPrime', 'PRiSM_dfit_G',
    'PRiSM_dfit_Ginv', 'PRiSM_dfit_gFromHistory', 'PRiSM_dfit_hFn', 'PRiSM_dfit_derivs', 'PRiSM_dfit_isip', 'PRiSM_dfit_closurePicks', 'PRiSM_dfit_varComplianceFit',
    'PRiSM_dfit_vcModel', 'PRiSM_dfit_consensus', 'PRiSM_dfit_consensusJob', 'PRiSM_dfit_consensusLite', 'PRiSM_dfit_bounds', 'PRiSM_dfit_classify', 'PRiSM_dfit_frac',
    'PRiSM_dfit_whatIf', 'PRiSM_dfit_leakoffRate', 'PRiSM_dfit_kBeforeClosure', 'PRiSM_dfit_farField', 'PRiSM_dfit_forecastClosure',
    'PRiSM_dfit_pipeline', 'PRiSM_dfit_pipelineJob', 'PRiSM_dfit_summarise', 'PRiSM_dfit_timeFns', 'PRiSM_dfit_centroid', 'PRiSM_dfit_acaDiag', 'PRiSM_dfit_nolte',
    'PRiSM_dfit_impulseLines', 'PRiSM_dfit_acaBounds', 'PRiSM_dfit_piConsensus', 'PRiSM_dfit_gasAdjust', 'PRiSM_dfit_crTransform', 'PRiSM_dfit_acaMatch',
    'PRiSM_dfit_aca', 'PRiSM_dfit_leakPlot', 'PRiSM_dfit_uncertainty', 'PRiSM_dfit_replay', 'PRiSM_dfit_evidence', 'PRiSM_dfit_reportModel', 'PRiSM_dfit_checkQuoted',
    'PRiSM_dfit_exportText', 'PRiSM_dfit_fracSheet', 'PRiSM_dfit_handoff', 'PRiSM_dfit_kConstraint',
    'PRiSM_dfit_lkDefaults', 'PRiSM_dfit_lkToEngine', 'PRiSM_dfit_lkSimulate', 'PRiSM_dfit_lkSample', 'PRiSM_dfit_lkQuick', 'PRiSM_dfit_lkSolveCL', 'PRiSM_dfit_lkGoalSeek',
    'PRiSM_dfit_lkFit', 'PRiSM_dfit_lkFitJob', 'PRiSM_dfit_lkFisher', 'PRiSM_dfit_lkGroups', 'PRiSM_dfit_identify', 'PRiSM_dfit_lkVerify', 'PRiSM_dfit_design',
    'PRiSM_dfit_designJob', 'PRiSM_dfit_leakBudget',
    'PRiSM_dfit_analyse', 'PRiSM_dfit_renderStep2', 'PRiSM_dfit_renderStep4', 'PRiSM_dfit_state', 'PRiSM_dfit_test', 'PRiSM_dfit_selectTest', 'PRiSM_dfit_addTest',
    'PRiSM_dfit_setPick', 'PRiSM_dfit_applyHandoff', 'PRiSM_dfit_results', 'PRiSM_plot_dfitDual', 'PRiSM_plot_dfitStrip', 'PRiSM_plot_dfitStack'];
  const missing = API.filter((n) => !isFn(win[n])), stubs = API.filter((n) => isFn(win[n]) && !real(win[n]));
  if (missing.length || stubs.length) console.error('[dfit] API: ' + (missing.length ? 'missing ' + missing.join(', ') + '; ' : '') +
    (stubs.length ? stubs.length + ' still WP0 NOT_IMPLEMENTED stubs (' + stubs.slice(0, 6).join(', ') + (stubs.length > 6 ? ', …' : '') + ') — passes once the engine work packages are merged' : ''));
  checks.push(['DFIT API (§3.3a, §3.5–3.8): ' + API.length + ' functions, none a WP0 stub', !missing.length && !stubs.length]);
  const X = win.PRiSM_modeExt && win.PRiSM_modeExt.dfit;
  checks.push(['PRiSM_modeExt.dfit has label, steps, analyse, rail, showsPanel',
    !!X && typeof X.label === 'string' && !!X.steps && isFn(X.analyse) && isFn(X.rail) && isFn(X.showsPanel)]);
  const R = win.PRiSM_PLOT_REGISTRY || {}, keys = ['dfitG', 'dfitSqrt', 'dfitLogLog', 'dfitStrip', 'dfitAcaLogLog'];
  const badPlots = keys.filter((k) => !(R[k] && R[k].mode === 'dfit' && R[k].kind === 'dfit' && (isFn(R[k].fn) || isFn(win[R[k].fn]))));
  if (badPlots.length) console.error('[dfit] plot registry: ' + badPlots.join(', ') + ' not registered — 59 registers them once the WPH generic hooks (PRiSM_drawPlot, PRiSM_undoBatch, PRiSM_modeExt) are in the build');
  checks.push(['DFIT plot keys ' + keys.join(' / ') + ' registered (mode / kind dfit, function fn)', !badPlots.length]);
  checks.push(['dfit-picks post-draw hook registered exactly once',
    Array.isArray(win.PRiSM_postDrawHooks) && win.PRiSM_postDrawHooks.filter((h) => h && h._prismId === 'dfit-picks').length === 1]);
  const secs = (Array.isArray(win.PRiSM_reportSections) ? win.PRiSM_reportSections : []).filter((f) => f && /^dfit-/.test(f._prismId || ''));
  checks.push(['every DFIT report section (' + secs.length + ') carries modes:[\'dfit\']',
    secs.length >= 11 && secs.every((f) => Array.isArray(f.modes) && f.modes.length === 1 && f.modes[0] === 'dfit')]);
  let okG = false;
  try { okG = real(win.PRiSM_dfit_G) && Math.abs(win.PRiSM_dfit_G(1, 0.5) - 1.27324) < 1e-5 && Math.abs(win.PRiSM_dfit_G(1, 1) - 1.40638) < 1e-5; } catch (e) { okG = false; }
  if (!okG) console.error('[dfit] G spot check: PRiSM_dfit_G(1, ½) = 1.27324 and (1, 1) = 1.40638 expected' + (real(win.PRiSM_dfit_G) ? '' : ' (56 is still the WP0 skeleton)'));
  checks.push(['DFIT G spot check G(1, ½) 1.27324, G(1, 1) 1.40638', okG]);
  const WB = win.WTS_wellbore || {}, wbFns = ['column', 'csys', 'hydrostatic', 'pipeFriction', 'convert', 'stepDown', 'stepRate', 'ramp', 'hammerQuick', 'align'];
  const tri = ['PRiSM_dfit_triage', 'PRiSM_dfit_blunders', 'PRiSM_dfit_repump', 'PRiSM_dfit_grade'];
  const wbBad = wbFns.filter((n) => !real(WB[n])).concat(tri.filter((n) => !real(win[n])));
  if (wbBad.length) console.error('[dfit] WTS_wellbore / triage still stubs or missing: ' + wbBad.join(', '));
  checks.push(['WTS_wellbore (' + wbFns.length + ' functions) and PRiSM_dfit_triage / blunders / repump / grade (real)', !wbBad.length]);
  const IR = win.PRiSM_dfit_inputRanges;
  let okR = false;
  try { okR = !!IR && !!IR.table && IR.table.datumTvd.min === 100 && IR.table['options.unc.n'].max === 2000 && isFn(IR.clamp) && IR.clampValue('fluid.muCp', '1e12').value === 5000; } catch (e) { okR = false; }
  checks.push(['DFIT range table loads (PRiSM_dfit_inputRanges: table, clamp, clampValue)', okR]);
  let okT = false, detail = '';
  try {
    const harness = require('./tests/_harness');
    const app = harness.loadApp({ fromSources: false, timers: 'manual', console: 'capture' });
    app.hook.nav('prism');
    const P = app.win.PRiSM;
    if (P && typeof P.setMode === 'function') P.setMode('dfit');
    if (app.win.PRiSM_dfit_ui) app.win.PRiSM_dfit_ui.refresh();
    app.flush(5000);
    okT = app.pendingTimers() === 0;
    // with the WPH hooks in the build (the mode registry has dfit and the shell hooks exist) the mode MUST switch, else the
    // check would pass without DFIT mode ever being opened; without them it is reported as skipped
    const wphIn = !!(app.win.PRiSM_modeExt && app.win.PRiSM_modeExt.dfit) && isFn(app.win.PRiSM_drawPlot) && isFn(app.win.PRiSM_undoBatch);
    if (!okT) detail = JSON.stringify(app.timers()).slice(0, 600);
    else if (!(P && P.mode === 'dfit')) {
      if (wphIn) { okT = false; detail = 'DFIT mode did not switch on (mode ' + (P && P.mode) + ') although PRiSM_modeExt.dfit and the WPH hooks exist'; }
      else detail = '(skipped: mode stayed ' + (P && P.mode) + ', the WPH hooks are not in the build yet)';
    }
  } catch (e) { detail = e.message; okT = false; }
  if (detail && !okT) console.error('[dfit] pending timers with DFIT mode open:', detail);
  checks.push(['no pending timers 5 s after opening DFIT mode' + (detail && okT ? ' ' + detail : ''), okT]);
})();

// ── v4.3 Well Performance (docs/WELL-PERFORMANCE-PLAN.md §17.1: 3 checks, WP0 / WP0b) ──
(function wellPerfChecks() {
  const reg = win.WTS_calcRegistry && win.WTS_calcRegistry.wellperf;
  checks.push(['WTS_calcRegistry.wellperf in "Production & Reservoir" (hooks.silent) + renderWellPerf / calcWellPerf',
    !!reg && reg.key === 'wellperf' && reg.group === 'Production & Reservoir' && !!reg.hooks && reg.hooks.silent === true &&
    typeof reg.render === 'function' && typeof win.renderWellPerf === 'function' && typeof win.calcWellPerf === 'function']);
  const ns = ['WTS_wp_model', 'WTS_wp_fluid', 'WTS_wp_ipr', 'WTS_wp_vlp', 'WTS_wp_well', 'WTS_wp_system', 'WTS_wp_sens', 'WTS_wp_match',
    'WTS_wp_cases', 'WTS_wp_forecast', 'WTS_wp_envelope', 'WTS_wp_screen', 'WTS_wellperf_ext',   // B (WP27): cases, forecast, envelope, screening, page extensions
    'WTS_wp_esp', 'WTS_wp_gl', 'WTS_wp_pvtmatch', 'WTS_wp_export', 'WTS_wp_tables', 'WTS_wp_inj', 'WTS_wp_batch', 'WTS_wp_wellsUi'];   // the other B engines (review fix v4.5)
  const fns = ['WTS_wp_loading', 'WTS_wp_check', 'WTS_wp_qc', 'WTS_flowline_emulsion', 'WTS_flowline_rvAt'];
  const miss = ns.filter((k) => !win[k] || typeof win[k] !== 'object').concat(fns.filter((k) => typeof win[k] !== 'function'));
  if (miss.length) console.error('[wellperf] missing namespaces: ' + miss.join(', '));
  checks.push(['WTS_wp_* namespaces present (model, fluid, ipr, vlp, well, system, sens, match, cases, forecast, envelope, screen, page extensions, esp, gl, pvtmatch, export, tables, inj, batch, wellsUi; loading / check / qc; flowline emulsion / rvAt)', miss.length === 0]);
  const C = win.WTS_flowline_corr, bb = C && C.bb;
  let okBb = false;
  try { okBb = !!bb && bb.key === 'bb' && typeof bb.grad === 'function' && bb.grad({ vsl: 1, vsg: 1, d: 2.441, rhoL: 50, rhoG: 5, muL: 1, muG: 0.015, sigma: 20, theta: 90, rough: 0.0006, p: 1000 }).grad > 0; } catch (e) { okBb = false; }
  checks.push(['WTS_flowline_corr.bb registered by 49-calc-flowline.js (key, grad)', okBb]);
})();

// ── v3.5 accounts (docs/ACCOUNTS-PLAN.md §12.3: 5 checks) ──
// 1 runs in this vm stub (an http location: the guard leaves the inert stub); 2–5 load the BUILT page in the test harness with
// manual timers, a production https location, a counting fetch and the in-memory fake API.
checks.push(['accounts: vm stub (http) → WTS_account.eligible === false, no WTS_cloudSync, no account page entry',
  !!win.WTS_account && win.WTS_account.eligible === false && Object.keys(win.WTS_account).length === 1 && !win.WTS_cloudSync &&
  !(win.WTS_calcRegistry && win.WTS_calcRegistry.account)]);
async function accountChecks() {
  const out = [];
  let H, F, T;
  try { H = require('./tests/_harness'); F = require('./tests/_acct-fake-server'); T = require('./tests/_acct-app'); }
  catch (e) { ['2', '3', '4', '5'].forEach((n) => out.push(['accounts ' + n + ': harness unavailable (' + e.message + ')', false])); return out; }
  const ctx = { loadApp: (o) => H.loadApp(Object.assign({ fromSources: false }, o)) };
  const counting = (o) => {
    const calls = [];
    const app = H.loadApp({ fromSources: false, timers: 'manual', console: 'capture',
      storage: H.createStorage(Object.assign({}, o.store || {})),   // accounts on by default on the production host
      globals: { location: o.loc || F.prodLocation(), fetch: (u) => { calls.push(String(u)); return Promise.reject(new TypeError('Failed to fetch')); } } });
    return { app, calls };
  };
  // 2. production https, fetch rejecting, signed out: loads, eligible, no fetch, no timer after 5 s
  try {
    const { app, calls } = counting({});
    app.flush(5000); await new Promise((r) => setImmediate(r)); app.flush(5000);
    const ok = app.win.WTS_account.eligible === true && calls.length === 0 && app.pendingTimers() === 0;
    if (!ok) console.error('[accounts] check 2:', JSON.stringify({ eligible: app.win.WTS_account.eligible, calls, timers: app.pendingTimers() }));
    out.push(['accounts: production https, signed out → eligible, no fetch, no timer after 5 s', ok]);
    // 4. the account page entry
    const e = app.win.WTS_calcRegistry && app.win.WTS_calcRegistry.account;
    out.push(['accounts: WTS_calcRegistry.account well-formed with navHidden:true',
      !!e && e.key === 'account' && e.navHidden === true && typeof e.render === 'function' && typeof e.title === 'string' && e.group === 'Overview']);
    app.dispose && app.dispose();
  } catch (err) { out.push(['accounts check 2/4 threw: ' + err.message, false]); }
  // 3. signed in and linked: one change → at most one timer, none after 25 s idle; a snapshot with no edit arms none
  let t = null;
  try {
    t = T.boot(ctx, { seed: true });
    await t.signIn('smoke@company.example', { handover: 'later' });
    await t.until(() => t.acct().state().status === 'signedIn', 'signed in');
    await t.sync().saveToCloud({});
    t.a.flush(25000); await t.settle(50);
    const idle0 = t.a.pendingTimers();
    t.storage.setItem('wts_page_pipelife', JSON.stringify({ v: 1, t: 2, f: { pl_x: '7' } }));
    t.a.fire('document', 'wts:autosaved', {});
    await t.settle(50);
    const afterChange = t.a.pendingTimers();
    t.a.flush(25000); await t.settle(50);
    const afterIdle = t.a.pendingTimers();
    await t.sync().snapshot(); await t.settle(50);
    const afterSnap = t.a.pendingTimers();
    const ok = idle0 === 0 && afterChange <= 1 && afterIdle === 0 && afterSnap === 0 && t.sync().status().projectId;
    if (!ok) console.error('[accounts] check 3:', JSON.stringify({ idle0, afterChange, afterIdle, afterSnap, timers: t.a.timers() }).slice(0, 600));
    out.push(['accounts: signed in and linked → a change arms ≤ 1 timer, none after 25 s idle; a snapshot arms none', !!ok]);
  } catch (err) { out.push(['accounts check 3 threw: ' + err.message, false]); }
  finally { if (t) t.dispose(); }
  // 5. no provider button off the production host; #acct-oauth without the hint makes no fetch
  try {
    const off = counting({ loc: Object.assign(F.prodLocation(), { hostname: 'preview.example', host: 'preview.example', origin: 'https://preview.example', href: 'https://preview.example/well-testing-app.html' }) });
    off.app.flush(5000);
    const noBtnOff = off.app.win.WTS_account.eligible === false && !off.app.find('.acct-prov-btn') && off.calls.length === 0;
    const loc = F.prodLocation(); loc.hash = '#acct-oauth'; loc.href += '#acct-oauth';
    const frag = counting({ loc });
    frag.app.flush(5000); await new Promise((r) => setImmediate(r)); frag.app.flush(5000);
    const ok = noBtnOff && !win.WTS_account.oauthUI && frag.calls.length === 0 && frag.app.pendingTimers() === 0;
    if (!ok) console.error('[accounts] check 5:', JSON.stringify({ noBtnOff, offCalls: off.calls, fragCalls: frag.calls }));
    out.push(['accounts: no provider button in the vm stub or off the production host; #acct-oauth without the hint → no fetch', ok]);
  } catch (err) { out.push(['accounts check 5 threw: ' + err.message, false]); }
  return out;
}

accountChecks().then((extra) => { extra.forEach((c) => checks.push(c)); finish(); }, (e) => { checks.push(['accounts checks threw: ' + e.message, false]); finish(); });

function finish() {
  console.log('\nNamespace checks:');
  let fails = 0;
  for (const [name, ok] of checks) {
    console.log('  ' + (ok ? '✓' : '✗') + ' ' + name);
    if (!ok) fails++;
  }
  console.log('\nPRiSM_MODELS total: ' + modelCount + ' entries');
  if (modelCount > 0) {
    console.log('  ' + Object.keys(win.PRiSM_MODELS).sort().join(', '));
  }
  
  if (fails) {
    console.error('\n[FAIL] ' + fails + ' check(s) failed');
    process.exit(1);
  }
  console.log('\n[ok] all ' + checks.length + ' smoke-test checks passed');
}
