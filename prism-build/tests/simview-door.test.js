// The door to the pictures of the simulator (49-calc-simview.js; contract 1.2 to 1.8): the queue, the standard of the release and the choice of a picture, the check of the handle, the codes of
// every way to fail, the shared style sheet, today's 3D view behind the same handle, building in steps, the report canvas.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');
const WP = 'SIMVIEW', FILE = path.join(__dirname, '..', '49-calc-simview.js'), BODY = fs.readFileSync(FILE, 'utf8').split('// === SELF-TEST ===')[0];
// the list of contract 1.5, typed here by hand
const METHODS = 'frame setPaused resize setInsets setInteraction select focus view fit zoomBy setOverlay setLabels setQuality setAutoOrbit setOption setReducedMotion refreshUnits legend snapshot dispose'.split(' ');
const caps = () => ({ live: true, views: [], overlays: [], labels: [], quality: [], orbit: false, zoom: true, options: [], shows: [] });
function handle(more) { const h = { disposed: false, compilePending: 0, stats: {}, caps: caps(), log: [] }; METHODS.forEach((m) => { h[m] = function () { h.log.push(m); return true; }; }); h.dispose = () => { h.log.push('dispose'); h.disposed = true; }; return Object.assign(h, more || {}); }
const pic = (id, kind, more) => Object.assign({ id, kind, label: id.toUpperCase(), ready: false, needs: kind === '3d' ? ['webgl2'] : [], mount: () => Promise.resolve(handle()) }, more || {});
const codeOf = (p) => p.then(() => 'mounted', (e) => e.code);
const styles = (app) => app.findAll('style').filter((e) => e.id === 'wsv-css').length;
const box = (app) => { const d = app.document.createElement('div'); app.document.body.appendChild(d); return d; };
module.exports = [
  {
    name: 'SVD1 loading alone: no page needed, no timer, storage, listener or address; the files before it wait in a queue on the same object', wp: WP, opts: false,
    run(app, assert) {
      assert.ok(!/localStorage|sessionStorage|setInterval|addEventListener|new Date|https?:|\.innerHTML/.test(BODY)); assert.ok(/WTS_calcRegistry/.test(BODY));
      const run = (before) => { const out = [], c = vm.createContext({ console: { warn: (t) => out.push(t), error: (t) => out.push(t), log() {} } }); if (before) vm.runInContext(before, c); vm.runInContext(BODY, c); return { G: c, V: vm.runInContext('WTS_simView', c), out }; };
      const Q = "var WTS_simView = globalThis.WTS_simView || { _q: [], register: function (d) { this._q.push(d); } }; globalThis.first = WTS_simView;" +
        "first.register({ id: 'pid', kind: '2d', label: 'P&ID', ready: false, needs: [], mount: function () {} }); first.register({ id: 'pid', kind: '2d', label: 'second', ready: true, needs: [], mount: function () {} }); first.register({ id: 'cad', kind: '3d', ready: false, needs: [], mount: function () {} });";
      const a = run(Q); assert.ok(a.V === a.G.first, 'the object the pictures hold is the door'); assert.strictEqual(a.V.def('pid').label, 'P&ID', 'the first wins'); assert.strictEqual(a.V.def('cad'), null); assert.ok(/"cad".*"label"/.test(a.out.join()), a.out.join());
      assert.strictEqual(a.V._q, undefined); a.V.register({ id: 'iso', kind: '3d', label: 'Iso', ready: false, needs: [], mount() {} }); assert.strictEqual(Array.from(a.V.list()).map((x) => x.id + (x.ready ? '+' : '-')).join(), 'classic3d+,classic2d+,pid-,iso-', 'the pictures that open come first');
      const v = a.V.version; vm.runInContext(BODY, a.G); assert.ok(a.G.WTS_simView === a.V && a.V.version === v && a.V.def('iso'), 'loaded twice');
      const b = run(); assert.strictEqual(b.V.pick('3d', 'cad'), 'classic3d'); assert.strictEqual(b.V.isSupported('classic3d'), false, 'no 3D module'); assert.strictEqual(b.V.isSupported('classic2d'), true); assert.strictEqual(Array.from(b.V.METHODS).join(' '), METHODS.join(' '));
    }
  },
  {
    name: 'SVD2 pick: the wanted one when it is ready and works here, else the standard of this release (today\'s views in 6.3); the names of the menu say which is a preview, and follow the standard', wp: WP, opts: false,
    run(app, assert) {
      const load = (body) => { const c = vm.createContext({ console: { warn() {}, error() {} } }); vm.runInContext(body, c); return c; }, c = load(BODY), V = c.WTS_simView; let gl = true; c.WTS_3d = { isSupported: () => gl };
      const cad = pic('cad', '3d'), pid = pic('pid', '2d'), iso = pic('iso', '3d', { ready: true }); [cad, pid, iso].forEach((d) => V.register(d));
      assert.strictEqual([V.pick('3d', 'cad'), V.pick('2d', 'pid'), V.pick('3d'), V.pick('3d', 'iso'), V.pick('3d', 'cad', true)].join(), 'classic3d,classic2d,classic3d,iso,classic3d', 'one that is not ready never shows');
      cad.ready = pid.ready = true; assert.strictEqual([V.pick('3d'), V.pick('2d'), V.pick('3d', ''), V.pick('3d', 'cad'), V.pick('2d', 'pid'), V.pick('3d', 'pid'), V.pick('2d', 'cad'), V.pick('3d', 'gone'), V.pick('3d', 'classic3d')].join(), 'classic3d,classic2d,classic3d,cad,pid,classic3d,classic2d,classic3d,classic3d', 'no choice = today\'s views; never a picture of the other kind');
      const names = (V1, k) => Array.from(V1.list(k)).map((p) => p.label + (p.standard ? '*' : '')).join(); assert.strictEqual(names(V, '3d') + ' | ' + names(V, '2d'), 'Today\'s 3D view*,CAD (preview),ISO (preview) | Today\'s drawing*,PID (preview)'); assert.strictEqual(JSON.stringify(V.DEFAULTS), '{"3d":"classic3d","2d":"classic2d"}');
      // the next release changes one line of the door: the new pictures open for everybody who has not chosen, and the names follow
      const next = load(BODY.replace(/var DEFAULTS = \{[^}]*\}/, "var DEFAULTS = { '3d': 'cad', '2d': 'pid' }")), N = next.WTS_simView; next.WTS_3d = c.WTS_3d; [cad, pid, iso].forEach((d) => N.register(d)); assert.strictEqual([N.pick('3d', ''), N.pick('2d'), N.pick('3d', 'classic3d')].join(), 'cad,pid,classic3d'); assert.strictEqual(names(N, '3d') + ' | ' + names(N, '2d'), 'CAD*,ISO (preview),Classic 3D view | PID*,Classic drawing');
      gl = false; assert.strictEqual([V.pick('3d', 'cad'), V.pick('2d', 'pid')].join(), 'classic3d,pid', 'without graphics'); assert.strictEqual([V.isSupported('cad'), V.isSupported('pid'), V.isSupported('gone')].join(), 'false,true,false');
      cad.isSupported = () => { throw new Error('x'); }; assert.strictEqual(V.isSupported('cad'), false);
    }
  },
  {
    name: 'SVD3 local copy: 2D always, 3D asks the library, a stand-in without the question means try', wp: WP, opts: false,
    async run(app, assert) {
      const c = vm.createContext({ console: { warn() {}, error() {} } }); vm.runInContext(BODY, c); const V = c.WTS_simView; V.register(pic('cad', '3d')); V.register(pic('pid', '2d')); V.register(pic('iso', '3d', { hasLocalCopy: () => Promise.reject(new Error('x')) }));
      const all = async () => (await Promise.all(['cad', 'pid', 'classic3d', 'classic2d', 'iso', 'gone'].map((i) => V.hasLocalCopy(i)))).join();
      c.WTS_3d = { hasLocalCopy: () => Promise.resolve(false) }; assert.strictEqual(await all(), 'false,true,false,true,false,false'); c.WTS_3d = { hasLocalCopy: () => Promise.resolve(true) }; assert.strictEqual(await all(), 'true,true,true,true,false,false'); c.WTS_3d = {}; assert.strictEqual(await all(), 'true,true,true,true,false,false');
    }
  },
  {
    name: 'SVD4 every way to fail has its code; an incomplete handle is ended, named and refused', wp: WP, opts: { fromSources: true },
    async run(app, assert) {
      const V = app.win.WTS_simView, el = box(app), P = app.win.Promise, coded = (c) => Object.assign(new Error(c), { code: c }), M = (id, m, k) => V.register(pic(id, k || '2d', { mount: m }));
      M('t1', () => { throw new Error('broken'); }); M('t2', () => P.reject(coded('context-lost'))); M('t3', () => P.reject(new Error('x'))); M('t4', () => P.resolve(null)); M('t5', () => P.resolve({})); M('t6', () => { throw coded('timeout'); }); M('t7', () => handle(), '3d'); M('t8', () => P.reject(coded('strange')));
      const short = handle(); delete short.zoomBy; delete short.caps.quality; short.caps.live = 'yes'; M('t9', () => short); app.win.WTS_3d = { isSupported: () => false };
      const got = []; for (const id of ['t1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 'gone', 'classic2d', 'classic3d']) got.push(id + '=' + await codeOf(V.mount(id, el, {}))); got.push('noel=' + await codeOf(V.mount('t1', null)));
      assert.strictEqual(got.join(' '), 't1=build t2=context-lost t3=build t4=contract t5=contract t6=timeout t7=no-webgl t8=build t9=contract gone=contract classic2d=contract classic3d=no-webgl noel=build');
      assert.strictEqual(short.disposed, true); const err = app.consoleErrors().map((l) => l.text || l.msg || JSON.stringify(l)).join('\n'); assert.ok(/"t9" is not complete: zoomBy, caps\.live, caps\.quality/.test(err), err); assert.strictEqual(styles(app), 0, 'no style sheet left behind'); assert.strictEqual(el.children.length, 0);
      assert.strictEqual(Array.from(V.check({ caps: null })).join(' '), METHODS.join(' ') + ' disposed compilePending stats caps'); assert.strictEqual(Array.from(V.check(null)).join(), 'handle'); assert.strictEqual(V.check(handle()).length, 0);
    }
  },
  {
    name: 'SVD5 mount: missing options get start values, callbacks stay missing, the units answer is live; one style sheet for all, gone with the last', wp: WP, opts: { fromSources: true },
    async run(app, assert) {
      const V = app.win.WTS_simView, L = app.win.WTS_live, seen = []; const def = (id, css) => pic(id, '2d', { css, mount: (e, o) => { seen.push(o); assert.strictEqual(styles(app), 1, 'rules are there before the first text is measured'); return handle(); } });
      V.register(def('one', '.wsv .one-x{color:red}')); V.register(def('two')); const a = await V.mount('one', box(app)), fmt = () => 'x', b = await V.mount('two', box(app), { host: 'wellos', fmt, insets: { top: 98 }, quality: 'low', onPick: fmt });
      const o = seen[0]; assert.strictEqual([o.host, o.quality, o.labels, o.overlay, o.orbit, o.reducedMotion, JSON.stringify(o.insets), o.getState(), o.getLive(), o.onPick, o.onAction].join('|'), 'sim|auto|all|phase|false|false|{"top":0,"bottom":0,"left":0,"right":0,"card":null}||||'); assert.ok(o.onPick === undefined);
      assert.strictEqual(o.fmt(150, 'pressureG'), L.fmtU(150, 'pressureG')); assert.strictEqual(o.units.system, 'imperial'); app.win.WTS_units.setSystem('metric'); assert.strictEqual(o.units.system, 'metric'); assert.strictEqual(o.fmtParts(150, 'pressureG').u, L.fmtParts(150, 'pressureG').u); assert.ok(o.units.conv(150, 'pressureG').value > 1000); app.win.WTS_units.setSystem('imperial');
      assert.ok(seen[1].fmt === fmt && seen[1].onPick === fmt && seen[1].host === 'wellos' && seen[1].quality === 'low' && seen[1].insets.top === 98 && seen[1].insets.bottom === 0);
      const css = app.findAll('style').find((e) => e.id === 'wsv-css').textContent, C = app.win.WTS_simRig.COLOURS; assert.ok(css.indexOf('.one-x') > 0 && css.indexOf('--wsv-alarm:' + C.states.alarm.light.line) > 0 && css.indexOf('--wsv-s-well:' + C.services.well.light) > 0);
      assert.strictEqual(css.replace(/\/\*.*?\*\//g, '').split('\n').filter((l) => l.trim() && !/^\s*\.wsv([ {:]|-carrier\{)/.test(l)).join('\n'), '', 'everything under .wsv, but the report canvas, which hangs beside it');
      a.dispose(); assert.strictEqual(styles(app), 1); a.dispose(); assert.strictEqual(a.log.join(), 'dispose', 'the second end does nothing'); b.dispose(); assert.strictEqual(styles(app), 0); const c = await V.mount('one', box(app)); assert.strictEqual(styles(app), 1); c.dispose(); assert.strictEqual(styles(app), 0);
    }
  },
  {
    name: 'SVD6 today\'s 3D view round a stand-in that lacks methods: the whole handle, options untouched, no sample values without a state', wp: WP, opts: { fromSources: true },
    async run(app, assert) {
      const V = app.win.WTS_simView, el = box(app), calls = [], inner = { stats: { fps: 30 }, legend: () => ({ mode: 'phase', stops: [] }) }; ['frame', 'view', 'focus', 'setPaused', 'dispose', 'select'].forEach((m) => { inner[m] = function () { calls.push(m + '(' + Array.from(arguments).map((x) => (x && typeof x === 'object' ? 'obj' : String(x))).join() + ')'); }; });
      let got; app.win.WTS_3d = { isSupported: () => true, mount: (e, o) => { got = o; return Promise.resolve(inner); } }; const o = { intro: true, onProgress() {} }, h = await V.mount('classic3d', el, o);
      assert.ok(got === o && Object.keys(got).length === 2, 'as given'); assert.strictEqual(V.check(h).length, 0); assert.strictEqual(styles(app), 0, 'it has rules of its own');
      assert.strictEqual([h.frame(null, 1, null), h.zoomBy(2), h.setOption('section', true), h.setLabels('off'), h.resize(), h.snapshot(), h.caps.live].join(), 'false,false,false,false,false,,false'); h.frame({ rigup: { surge2: true } }, 0.1);
      assert.strictEqual([h.focus('surge2'), h.focus('desander'), h.focus('seg:3'), h.focus('separator'), h.focus('nothing'), h.fit()].join(), 'true,false,false,true,false,true'); assert.strictEqual(calls.join(' '), 'frame(obj,0.1) focus(surge2) focus(separator) view(overview)');
      const cv = app.document.createElement('canvas'); cv.className = 'wts3d-canvas'; cv.__h2oilSnapshot = () => 'data:image/png;base64,AA'; el.appendChild(cv); assert.strictEqual(h.snapshot(), 'data:image/png;base64,AA'); assert.strictEqual(h.legend().services.length + h.legend().signs.length, 0); assert.strictEqual(h.stats.fps, 30); assert.strictEqual(h.compilePending, 0);
      h.dispose(); h.dispose(); assert.strictEqual(h.disposed, true); assert.strictEqual(calls.filter((c) => /^dispose/.test(c)).length, 1); assert.strictEqual([h.frame({}, 1), h.focus('separator'), h.snapshot()].join(), 'false,false,'); inner.disposed = true;
      // what today's menus of the page offer
      const src = fs.readFileSync(path.join(__dirname, '..', '38-wts-live.js'), 'utf8'), list = (n) => vm.runInNewContext('(' + new RegExp('var ' + n + ' = (\\[\\[[\\s\\S]*?\\]\\]);').exec(src)[1] + ')');
      assert.strictEqual(JSON.stringify(h.caps.views), JSON.stringify(list('VIEWS'))); assert.strictEqual(h.caps.overlays.join(), list('OVERLAYS').map((x) => x[0]).join()); assert.strictEqual(h.caps.labels.join(), list('LABEL_MODES').map((x) => x[0]).join()); assert.strictEqual(h.caps.quality.join(), list('QUALS').map((x) => x[0]).join());
    }
  },
  {
    name: 'SVD7 building in steps: in order, each gets the last answer, gives up when the picture is gone, 15 s of visible time at most', wp: WP, opts: false,
    async run(app, assert) {
      let t = 0; const q = [], c = vm.createContext({ console: { warn() {}, error() {} }, performance: { now: () => t }, setTimeout: (f) => { q.push(f); }, requestAnimationFrame: (f) => { q.push(f); } }); vm.runInContext(BODY, c); const V = c.WTS_simView;
      const go = async (p, wait) => { let out = null; p.then((r) => { out = 'ok ' + r; }, (e) => { out = e.code; }); for (let i = 0; i < 400 && !out; i++) { t += wait; q.splice(0).forEach((f) => f()); await new Promise((r) => setImmediate(r)); } return out; };
      const seen = []; assert.strictEqual(await go(V.steps([() => { seen.push(1); return 'a'; }, (x) => { seen.push(x); return Promise.resolve('b'); }, (x) => x + 'c']), 16), 'ok bc'); assert.strictEqual(seen.join(), '1,a');
      let gone = false; assert.strictEqual(await go(V.steps([() => { gone = true; }, () => { seen.push('never'); }], { gone: () => gone }), 16), 'build'); assert.ok(seen.indexOf('never') < 0); assert.strictEqual(await go(V.steps([() => { throw Object.assign(new Error('x'), { code: 'offline' }); }]), 16), 'offline');
      assert.strictEqual(await go(V.steps(Array(100).fill(() => { t += 200; })), 16), 'timeout'); assert.strictEqual(await go(V.steps(Array(20).fill(() => {})), 60000), 'ok undefined', 'a tab in the background does not use up the time');
    }
  },
  {
    name: 'SVD8 the report canvas: size on the paper, nothing on the screen, the answer of the moment, gone at the end; the page collector takes it once', wp: WP, opts: { fromSources: true },
    run(app, assert) {
      const own = require('fs').readFileSync(require('path').join(__dirname, '../49-calc-simview.js'), 'utf8'); assert.ok(/'\.wsv-carrier\{position:absolute[^}]*width:1px;height:1px/.test(own), 'the canvas hangs beside .wsv in the box of the page: its rule needs no .wsv around it');
      const V = app.win.WTS_simView, root = box(app); let n = 0; const c = V.carrier(root, () => 'data:image/png;base64,' + (++n)), cv = root.querySelector('canvas');
      assert.strictEqual([cv.getAttribute('width'), cv.getAttribute('height'), cv.getAttribute('aria-hidden'), cv.className].join(), '2400,1500,true,wsv-carrier'); assert.strictEqual(cv.__h2oilSnapshot(), 'data:image/png;base64,1'); assert.strictEqual(c.snapshot(), 'data:image/png;base64,2');
      const page = app.document.createElement('div'), card = app.document.createElement('div'); card.className = 'card'; page.appendChild(card); card.appendChild(root); app.document.body.appendChild(page); const m = app.win.collectPageReport(page, { charts: true }), got = [];
      m.inputs.concat(m.results).forEach((q) => q.items.forEach((i) => { if (i.type === 'chart') got.push(i.w + 'x' + i.h + ' ' + i.src); })); assert.strictEqual(got.join(), '2400x1500 data:image/png;base64,3', 'one picture, of the moment of the export');
      const bad = V.carrier(root, () => { throw new Error('x'); }, 1200, 750); assert.strictEqual(bad.snapshot(), null); assert.strictEqual(bad.el.getAttribute('width'), '1200'); bad.end(); bad.end(); c.end(); assert.strictEqual(root.querySelectorAll('canvas').length, 0); assert.strictEqual(cv.__h2oilSnapshot, undefined); assert.strictEqual(c.snapshot(), null);
    }
  },
  {
    name: 'SVD9 the bench: cases, ranges, boxes and wrong options', wp: WP, opts: false,
    run(app, assert) {
      const B = require('../simview-bench.js'), ids = (t) => B.caseList(t).map((c) => c.id).join();
      assert.strictEqual(ids('R01,S20,R01'), 'R01,S20'); assert.strictEqual(ids('F01-F03'), 'F01,F02,F03'); assert.strictEqual(ids('W'), 'W01,W02,W03,W04,W05,W06,W07'); assert.strictEqual(B.caseList('all').length, 78, '70 cases, 7 with Modbus data, the long numbers');
      const o = B.options(['--pic', 'cad,pid', '--box', 'P06,300x200', '--sheet', '--live', '--opt=section', '--inp', 'wts_Psep=400', '--life', '3']); assert.strictEqual(o.pics.join() + ' ' + o.boxes.map((b) => b.w + 'x' + b.h + '/' + b.insets).join(' ') + ' ' + o.sheet + ' ' + o.life + ' ' + o.cases.length + ' ' + o.inputs.wts_Psep, 'cad,pid 1124x558/98,76,0,0 300x200/0,0,0,0 3 3 7 400');
      ['--nothing', '--case=Q1', '--box=big', '--insets=1,2', '--zoom=x'].forEach((x) => assert.throws(() => B.options([x]), undefined, x));
    }
  }
];
