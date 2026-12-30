/* ═══════════════════════════════════════
 * 49-calc-simview.js — the door to the pictures of the well test simulator: window.WTS_simView (no page; WTS_calcRegistry gets no entry)
 * ───────────────────────────────────────
 * The simulator page and Mini WellOS never call a picture directly. They ask here which picture to show, and mount it here. The door
 * checks what a picture hands back, because the page swallows errors of single calls and a missing method would be a dead button.
 *
 *   register(def)                 a picture: {id, kind '3d'|'2d', label, ready, needs, mount(element, options)}, and when it wants its own answer
 *                                 isSupported(), hasLocalCopy(); css = its own rules, all under .wsv (they join the shared style sheet).
 *                                 desc = one line for the choice, icon = a small drawing for it (the inside of an SVG of 72 × 45, from our own files only).
 *                                 The first of an id wins; a part that is missing refuses it, with a warning that names the part
 *   list(kind)                    [{id, kind, label, ready, standard, desc, icon}], the standard of this release first, the classic view last. label = the name for a menu
 *   def(id)                       the definition or null
 *   pick(kind, wanted)            the id to show: wanted when it is ready and works here, else the standard of this release, else the classic view.
 *                                 wanted '' = the user has not chosen
 *   isSupported(id)               3D asks WTS_3d.isSupported(), 2D always works
 *   hasLocalCopy(id)              Promise: can it start without network
 *   mount(id, element, options)   Promise of a handle (METHODS and caps complete), or an Error with a code of CODES
 *   check(handle)                 names of what is missing in a handle ([] = complete)
 *   kit                           what the views have in common (49-calc-simview-kit.js)
 *   METHODS, CAPS, CODES, DEFAULTS (the standard of this release per kind), version
 * For the pictures themselves:
 *   steps(list, options)          builds in steps with a pause between them; Promise; gives up after 15 s of visible time ('timeout')
 *   carrier(root, draw, w, h)     the canvas through which a report gets its picture; draw() gives the PNG address at the moment of the call
 *
 * A picture file is loaded before this one. It registers in a queue that is emptied here:
 *   var V = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };  V.register({ id: 'pid', … });
 *
 * Three options every picture gets, whatever the host leaves out:
 *   history(ref, seconds)         what the host has kept of a reading of WTS_simRig: [{t: seconds before now (0 or less), v: field units, null = no reading}], the oldest first, or null
 *   store(name, value)            keeps a switch of the picture on the device (options of the next mount). Only after a press of the user
 *   gone()                        true = the host has given this mount up (another picture was chosen while it was still being built). A picture asks it between its
 *                                 steps, stops, takes away what stands already and rejects. Only while it is built: what stands ends with dispose()
 *
 * Rules: contract of the new pictures, 1.2 to 1.8. Loading touches nothing: no element, listener, timer or storage.
 * ═══════════════════════════════════════ */
(function () {
'use strict';
var G = (typeof window !== 'undefined') ? window : globalThis;
var V = G.WTS_simView = G.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } };
if (V.version) return;                                                  // the page loads each file once; a second copy changes nothing

var METHODS = ['frame', 'setPaused', 'resize', 'setInsets', 'setInteraction', 'select', 'focus', 'view', 'fit', 'zoomBy', 'setOverlay', 'setLabels',
  'setQuality', 'setAutoOrbit', 'setOption', 'setReducedMotion', 'refreshUnits', 'legend', 'snapshot', 'dispose'];
var CAPS = { live: 'yes or no', views: 'list', overlays: 'list', labels: 'list', quality: 'list', orbit: 'yes or no', zoom: 'yes or no', options: 'list', shows: 'list' };
var CODES = ['no-webgl', 'offline', 'integrity', 'csp', 'timeout', 'build', 'contract', 'context-lost'];
// The standard of this release: what stands behind 3D and 2D as long as the user has not chosen (in 6.3 it was the two classic views)
var DEFAULTS = { '3d': 'cad', '2d': 'pid' }, CLASSIC = { '3d': 'classic3d', '2d': 'classic2d' };
var defs = {}, order = [];

function warn(t) { try { console.warn('[WTS_simView] ' + t); } catch (e) {} }
function fail(code, msg, cause) { var e = new Error(msg || code); e.code = code; if (cause) e.cause = cause; return e; }
function coded(e) {                                                      // every way a picture fails gets one of the codes the hosts have a text for
  if (e && CODES.indexOf(e.code) >= 0) return e;
  return fail('build', (e && e.message) || String(e || 'build'), e);
}

// ═══ 1 The list of pictures ═════════════════════════════════════════════
function missingPart(d) {
  if (!d || typeof d !== 'object') return 'definition';
  if (typeof d.id !== 'string' || !/^[a-z][a-z0-9]*$/.test(d.id)) return 'id';
  if (d.kind !== '3d' && d.kind !== '2d') return 'kind';
  if (typeof d.label !== 'string' || !d.label) return 'label';
  if (typeof d.ready !== 'boolean') return 'ready';
  if (!Array.isArray(d.needs) && !(d.needs && typeof d.needs.length === 'number')) return 'needs';
  if (typeof d.mount !== 'function') return 'mount';
  return '';
}
function register(d) {
  var m = missingPart(d);
  if (m) { warn('picture ' + (d && d.id ? '"' + d.id + '" ' : '') + 'refused: "' + m + '" is missing or wrong'); return false; }
  if (defs[d.id]) return false;
  defs[d.id] = d; order.push(d.id);
  return true;
}
function def(id) { return Object.prototype.hasOwnProperty.call(defs, id) ? defs[id] : null; }
function standard(d) { return DEFAULTS[d.kind] === d.id; }
var VIEWS = ['inside', 'train', 'lineup', 'ratings', 'cams', 'walk'];      // the views in the order of the plan, not of their file names; others after them as they came
function list(kind) {
  var at = function (id) { var i = VIEWS.indexOf(id); return i < 0 ? VIEWS.length : i; }, a = order.filter(function (id) { return !kind || defs[id].kind === kind; }).sort(function (p, q) { return at(p) - at(q) || order.indexOf(p) - order.indexOf(q); }), rank = function (id) { var d = defs[id]; return standard(d) ? 0 : d.classic ? 2 : 1; }, out = [];
  [0, 1, 2].forEach(function (r) { out = out.concat(a.filter(function (id) { return rank(id) === r; })); });
  return out.map(function (id) { var d = defs[id]; return { id: id, kind: d.kind, label: d.label, ready: d.ready, standard: standard(d), desc: typeof d.desc === 'string' ? d.desc : '', icon: typeof d.icon === 'string' ? d.icon : '' }; });
}
function isSupported(id) {
  var d = def(id); if (!d) return false;
  if (d.kind === '2d') return true;
  try {
    if (typeof d.isSupported === 'function') return !!d.isSupported();
    var W = G.WTS_3d; return !!(W && typeof W.isSupported === 'function' && W.isSupported());
  } catch (e) { return false; }
}
function hasLocalCopy(id) {
  var d = def(id); if (!d) return Promise.resolve(false);
  if (d.kind === '2d') return Promise.resolve(true);
  return Promise.resolve().then(function () { return typeof d.hasLocalCopy === 'function' ? d.hasLocalCopy() : libraryStored(); }).then(function (x) { return !!x; }, function () { return false; });
}
// a stand-in or an old copy of the 3D module without this question: say yes, so that the host tries, as it does today
function libraryStored() { var W = G.WTS_3d; return W && typeof W.hasLocalCopy === 'function' ? W.hasLocalCopy() : true; }
function pick(kind, wanted) {
  function usable(id) { var d = def(id); return !!d && d.kind === kind && d.ready && isSupported(id); }
  return usable(wanted) ? wanted : usable(DEFAULTS[kind]) ? DEFAULTS[kind] : CLASSIC[kind] || null;
}

// ═══ 2 Mounting ═════════════════════════════════════════════════════════
function check(h) {
  if (!h || typeof h !== 'object') return ['handle'];
  var out = METHODS.filter(function (m) { return typeof h[m] !== 'function'; }), c = h.caps;
  if (typeof h.disposed !== 'boolean') out.push('disposed');
  if (!('compilePending' in h)) out.push('compilePending');
  if (!h.stats || typeof h.stats !== 'object') out.push('stats');
  if (!c || typeof c !== 'object') return out.concat('caps');
  Object.keys(CAPS).forEach(function (k) { if (CAPS[k] === 'list' ? !(c[k] && typeof c[k] === 'object' && typeof c[k].length === 'number') : typeof c[k] !== 'boolean') out.push('caps.' + k); });
  return out;
}
// what a host leaves out gets a plain start value. Callbacks stay missing: "no onPick" means that the picture marks items itself
function complete(o) {
  var p = {}, k, L = function () { return G.WTS_live || {}; };
  for (k in (o || {})) p[k] = o[k];
  if (p.host !== 'wellos') p.host = 'sim';
  if (typeof p.fmt !== 'function') p.fmt = function (v, cat, dp) { var f = L().fmtU; return typeof f === 'function' ? f(v, cat, dp) : '—'; };
  if (typeof p.fmtParts !== 'function') p.fmtParts = function (v, cat, dp) { var f = L().fmtParts; return typeof f === 'function' ? f(v, cat, dp) : { v: '—', u: '' }; };
  if (!p.units) {
    p.units = { conv: function (v, cat) { var f = L().unitsConv; return typeof f === 'function' ? f(v, cat) : { value: v, unit: '' }; } };
    Object.defineProperty(p.units, 'system', { enumerable: true, get: function () { var U = G.WTS_units; return (U && typeof U.getSystem === 'function' && U.getSystem()) || 'imperial'; } });
  }
  if (typeof p.getState !== 'function') p.getState = function () { return null; };
  if (typeof p.getLive !== 'function') p.getLive = function () { return null; };
  if (typeof p.history !== 'function') p.history = function () { return null; };
  if (typeof p.store !== 'function') p.store = function () {};
  if (typeof p.gone !== 'function') p.gone = function () { return false; };
  p.quality = p.quality || 'auto'; p.labels = p.labels || 'all'; p.overlay = p.overlay || 'phase';
  p.orbit = p.orbit === true; p.reducedMotion = p.reducedMotion === true; p.options = p.options || {};
  var i = p.insets || {}; p.insets = { top: +i.top || 0, bottom: +i.bottom || 0, left: +i.left || 0, right: +i.right || 0, card: i.card || null }; if (+i.band > 0) p.insets.band = +i.band; if (i.keep && i.keep.length) p.insets.keep = i.keep;      // keep: boxes [{x, y, w, h}] the page lays over the picture, no label under them. band: px above the picture that are free but for messages; the P&ID puts its signs there
  return p;
}
function mount(id, el, options) {
  var d = def(id);
  if (!d) return Promise.reject(fail('contract', 'no picture "' + id + '"'));
  if (!el) return Promise.reject(fail('build', 'no element for "' + id + '"'));
  if (d.byHost) return Promise.reject(fail('contract', '"' + id + '" is drawn by the page itself'));
  if (!isSupported(id)) return Promise.reject(fail('no-webgl', '3D is not available here'));
  var own = !d.classic, held = false;
  function letGo() { if (held) { held = false; releaseCss(); } }
  return new Promise(function (done, reject) {
    if (own) { takeCss(el.ownerDocument || G.document); held = true; }
    Promise.resolve(d.mount(el, own ? complete(options) : options || {})).then(done, reject);      // a throw inside rejects as well
  }).then(function (h) {
    var bad = check(h);
    if (bad.length) {
      try { if (h && typeof h.dispose === 'function') h.dispose(); } catch (e) {}
      var t = 'picture "' + id + '" is not complete: ' + bad.join(', ');
      try { console.error('[WTS_simView] ' + t); } catch (e) {}
      throw fail('contract', t);
    }
    if (own) { var end = h.dispose; h.dispose = function () { if (!held) return; try { return end.apply(h, arguments); } finally { letGo(); } }; }
    return h;
  }).catch(function (e) { letGo(); throw coded(e); });
}

// ═══ 3 The shared style sheet ═══════════════════════════════════════════
// One <style id="wsv-css">, there while at least one new picture stands. Colours come from the one table of the rig view.
var cssEl = null, cssUsers = 0;
function cssText() {
  var C = (G.WTS_simRig || {}).COLOURS, v = [];
  if (C) {
    v.push('--wsv-ink:' + C.ink.light, '--wsv-live:' + C.live.light, '--wsv-sel:' + C.selected.light, '--wsv-unknown:' + C.unknown.light, '--wsv-esd:' + C.esdButton.light,
      '--wsv-open:' + C.valve.open.light, '--wsv-shut:' + C.valve.shut.light, '--wsv-nosim:' + C.valve.notSimulated.light);
    Object.keys(C.services).forEach(function (k) { v.push('--wsv-s-' + k + ':' + C.services[k].light); });
    Object.keys(C.states).forEach(function (k) { var s = C.states[k].light; v.push('--wsv-' + k + ':' + s.line, '--wsv-' + k + '-fill:' + s.fill, '--wsv-' + k + '-ink:' + s.ink); });
  }
  return '.wsv{' + v.join(';') + (v.length ? ';' : '') + 'position:absolute;inset:0;overflow:hidden;background:#fff;color:var(--wsv-ink,#20262b);' +
    'font:400 12px/1.25 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;font-variant-numeric:tabular-nums;text-align:left;letter-spacing:normal;text-transform:none;' +
    '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;-webkit-text-size-adjust:none;text-size-adjust:none}\n' +
    '.wsv *,.wsv *::before,.wsv *::after{box-sizing:border-box}\n' +
    '.wsv canvas,.wsv svg{display:block;max-width:none}\n' +
    '.wsv [data-wsv-off]{display:none!important}\n' +
    '.wsv :focus{outline:none}\n.wsv :focus-visible{outline:3px solid var(--wsv-sel,#1b5fa6);outline-offset:2px}\n' +
    '.wsv-carrier{position:absolute;left:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none}\n' +
    '.wsv .wsv-say{position:absolute;width:1px;height:1px;margin:-1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}\n' +       // for screen readers only
    (V.kit && V.kit.css ? '/* kit */\n' + V.kit.css + '\n' : '') + order.map(function (id) { return defs[id].css ? '/* ' + id + ' */\n' + defs[id].css + '\n' : ''; }).join('');
}
function takeCss(doc) {
  cssUsers++;
  if (cssUsers > 1 || !doc || typeof doc.createElement !== 'function') return;
  cssEl = doc.createElement('style'); cssEl.id = 'wsv-css'; cssEl.textContent = cssText();
  (doc.head || doc.documentElement).appendChild(cssEl);
}
function releaseCss() {
  cssUsers = Math.max(0, cssUsers - 1);
  if (cssUsers || !cssEl) return;
  if (cssEl.parentNode) cssEl.parentNode.removeChild(cssEl);
  cssEl = null;
}

// ═══ 4 Help for the pictures ════════════════════════════════════════════
function nowMs() { return G.performance && typeof G.performance.now === 'function' ? G.performance.now() : Date.now(); }
// the next picture of the browser, or 50 ms when it holds them back (hidden tab)
function pause() {
  return new Promise(function (go) {
    var once = function () { if (go) { var f = go; go = null; f(); } };
    if (typeof G.requestAnimationFrame === 'function') G.requestAnimationFrame(once);
    G.setTimeout(once, 50);
  });
}
// list: functions, run one after the other with a pause before each; what one returns (also a Promise) goes to the next.
// o.gone() true ends it ('build'); a pause counts at most 100 ms, so a hidden tab does not use up the 15 s
function steps(list, o) {
  o = o || {}; var i = 0, used = 0, limit = o.limit || 15000, last = null;
  function next() {
    var a = nowMs();
    return pause().then(function () {
      used += Math.min(100, nowMs() - a);
      if (typeof o.gone === 'function' && o.gone()) throw fail('build', 'given up');
      if (used > limit) throw fail('timeout', 'building took over ' + Math.round(limit / 1000) + ' s');
      if (i >= list.length) return last;
      var b = nowMs();
      return Promise.resolve(list[i++](last)).then(function (r) { last = r; used += nowMs() - b; return next(); });
    });
  }
  return next();
}
// The report collector asks every shown canvas outside .rp-skip for __h2oilSnapshot(). Nothing is ever drawn on this one; its size gives the
// ratio in the workbook. → {el, snapshot(), end()}
function carrier(root, draw, w, h) {
  var c = root.ownerDocument.createElement('canvas');
  c.className = 'wsv-carrier'; c.setAttribute('width', String(w || 2400)); c.setAttribute('height', String(h || 1500)); c.setAttribute('aria-hidden', 'true');
  function ask() { if (!c) return null; try { return draw() || null; } catch (e) { warn('report picture: ' + (e && e.message)); return null; } }
  c.__h2oilSnapshot = ask;
  root.appendChild(c);
  return { el: c, snapshot: ask, end: function () { if (!c) return; try { delete c.__h2oilSnapshot; } catch (e) {} if (c.parentNode) c.parentNode.removeChild(c); c = null; } };
}

// ═══ 5 Today's pictures ═════════════════════════════════════════════════
// classic3d: today's 3D view with the full set of methods. WTS_3d is looked up at the moment of the call, because tests put a stand-in there.
var OPT = { desander: 1, surge2: 1, heaterChoke: 1 };                    // items the view leaves out completely while they are out of the spread
var C3_FOCUS = ['wellhead', 'esd', 'desander', 'choke', 'heaterChoke', 'heater', 'separator', 'surge', 'surge2', 'gauge', 'pump', 'flare', 'lp'];
function wrap3d(h, el) {
  var over = false, rig = {}, w = {};
  function call(name, args) { return !over && typeof h[name] === 'function' ? h[name].apply(h, args || []) : false; }
  METHODS.forEach(function (m) { w[m] = function () { return call(m, arguments); }; });
  // no state: the view would show its own sample values, so it keeps the picture it has
  w.frame = function (state, seconds) { if (!state) return false; if (state.rigup) rig = { desander: state.rigup.desander === true, surge2: state.rigup.surge2 === true, heaterChoke: state.rigup.heaterChoke === true }; return call('frame', [state, seconds]); };
  w.focus = function (id) { if (over || C3_FOCUS.indexOf(id) < 0 || (OPT[id] && !rig[id]) || typeof h.focus !== 'function') return false; h.focus(id); return true; };
  w.fit = function () { return call('view', ['overview']) !== false; };
  w.zoomBy = function () { return false; };
  w.setOption = function () { return false; };
  w.legend = function () { var l = call('legend'); if (!l) return null; if (!l.services) l.services = []; if (!l.signs) l.signs = []; return l; };
  w.snapshot = function () { if (over) return null; var c = el.querySelector ? el.querySelector('canvas.wts3d-canvas') : null; return c && typeof c.__h2oilSnapshot === 'function' ? c.__h2oilSnapshot() : null; };
  w.dispose = function () { if (over) return; over = true; if (typeof h.dispose === 'function') h.dispose(); };
  w.caps = { live: false,
    views: [['overview', 'Overview', '0'], ['wellhead', 'Wellhead & Choke', '1'], ['separator', 'Separator', '2'], ['tanks', 'Tanks', '3'], ['flare', 'Flare', '4'], ['process', 'Process', '5']],
    overlays: ['phase', 'pressure', 'temperature', 'erosion'], labels: ['all', 'equip', 'off'], quality: ['auto', 'high', 'medium', 'low'], orbit: true, zoom: false, options: [], shows: [] };
  w.inner = h;                                                            // for tools and tests
  Object.defineProperty(w, 'disposed', { enumerable: true, get: function () { return over || h.disposed === true; } });
  Object.defineProperty(w, 'compilePending', { enumerable: true, get: function () { return h.compilePending || 0; } });
  Object.defineProperty(w, 'stats', { enumerable: true, get: function () { return h.stats || {}; } });
  return w;
}
register({ id: 'classic3d', kind: '3d', label: 'Classic 3D', ready: true, needs: ['webgl2'], classic: true, desc: 'The 3D view of the earlier releases, with perspective',
  icon: '<path d="M0 0h72v45H0z" fill="#1c2733"/><path d="M0 34l30-12 42 16v7H0z" fill="#2b3947"/><rect x="26" y="17" width="24" height="10" rx="5" fill="#9fb0bf"/><rect x="54" y="10" width="8" height="18" rx="3" fill="#8497a8"/><path d="M8 30l18-7M50 22l5-1" stroke="#e08a3c" stroke-width="2.5"/>',
  mount: function (el, o) {
    var W = G.WTS_3d;
    if (!W || typeof W.mount !== 'function') throw fail('no-webgl', '3D view unavailable');
    return Promise.resolve(W.mount(el, o)).then(function (h) { return h ? wrap3d(h, el) : h; });
  } });
// classic2d: the page and Mini WellOS go on drawing it themselves; it stands here so that it can be chosen
register({ id: 'classic2d', kind: '2d', label: 'Classic 2D', ready: true, needs: [], classic: true, byHost: true, desc: 'The drawing of the earlier releases, with its trends',
  icon: '<path d="M0 0h72v45H0z" fill="#141b24"/><path d="M4 28h16M44 20h10M54 20v-8h12M44 28h8" fill="none" stroke="#e08a3c" stroke-width="2"/><rect x="20" y="17" width="24" height="14" rx="7" fill="#22303d" stroke="#9fb0bf"/><path d="M22 26h20" stroke="#6fb892" stroke-width="3"/><rect x="52" y="24" width="11" height="14" fill="#22303d" stroke="#9fb0bf"/>',
  mount: function () { return Promise.reject(fail('contract', 'drawn by the page itself')); } });

// ═══ 6 The door itself ══════════════════════════════════════════════════
var api = { version: '1.0.0', METHODS: METHODS.slice(), CAPS: Object.keys(CAPS), CODES: CODES.slice(), DEFAULTS: { '3d': DEFAULTS['3d'], '2d': DEFAULTS['2d'] }, register: register, list: list, def: def, pick: pick,
  isSupported: isSupported, hasLocalCopy: hasLocalCopy, mount: mount, check: check, steps: steps, carrier: carrier };
var waiting = V._q || []; delete V._q;
Object.keys(api).forEach(function (k) { V[k] = api[k]; });                // the same object: the files before this one hold it
Array.prototype.forEach.call(waiting, register);
})();

// === SELF-TEST ===
(function () {
  var V = ((typeof window !== 'undefined') ? window : globalThis).WTS_simView, bad = [];
  function ok(c, t) { if (!c) bad.push(t); }
  ok(V && V.METHODS.length === 20, 'twenty methods'); ok(V.def('classic3d') && V.def('classic2d'), 'today\'s pictures');
  ok(V.pick('2d', 'nothing') !== null && V.pick('3d') !== null, 'pick'); ok(V.check({}).length > 20 && !V._q, 'check');
  if (bad.length) console.error('[49-calc-simview] self-test FAILED: ' + bad.join('; ')); else console.log('[49-calc-simview] self-test passed');
})();
