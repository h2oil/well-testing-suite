// Mini WellOS and the pictures behind the door (63-wellos.js; contract 1.4, 2.12): the choice of the simulator page, Form data = the state, Modbus
// data = the linked readings and nothing else, units asked at each use, a failed mount is no life sentence, today's pictures as before.
'use strict';
const { stand, coded, classic3d } = require('./_simview-stand.js');
const WP = 'SIMVIEW', eq = (a, x, y, m) => a.strictEqual(JSON.stringify(x), JSON.stringify(y), m), tick = () => new Promise((r) => setImmediate(r));
async function pump(app, n, ms) { for (let i = 0; i < n; i++) { app.flush(ms || 1000); await tick(); await tick(); } }
// tags on an in-memory device; TAGS = [name, address, link, unit, value]
function device(app, tags) {
  const M = app.win.WTS_modbus, S = M.createSlave({ unit: 1, sizes: { holding: 64, coil: 16 } }), orig = M.transports.sim, set = (n, v) => { const t = tags.find((x) => x[0] === n); S.setValue('holding', M.protocolAddress(t[1], 'holding', 1), 'float32', 'CDAB', v); };
  tags.forEach((t) => set(t[0], t[4])); M.transports.sim = (o) => orig(Object.assign({}, o, { slave: S }));
  M.saveConfig({ base: 1, devices: [{ id: 'd1', name: 'Skid', transport: 'sim', unit: 1, pollMs: 1000, order: 'CDAB' }], tags: tags.map((t, i) => Object.assign({ id: 't' + (i + 1), name: t[0], device: 'd1', table: 'holding', address: t[1], type: 'float32', order: 'CDAB', unit: t[3], link: t[2] }, t[5] || {})) });
  return { M, set };
}
const TAGS = [['WHP', 40001, 'whp', 'psig', 849], ['SEP_P', 40003, 'sep_p', 'psig', 151, { alarm: { hi: 500, hihi: 600 } }], ['BAD_U', 40005, 'wht', 'psig', 95]];
function open(app, ui, prefs) { app.storage.setItem('h2viz3d_prefs', JSON.stringify(Object.assign({ picTest: true, pic2d: 'fa', pic3d: 'ga' }, prefs || {}))); app.storage.setItem('wts_wellos_ui', JSON.stringify(ui)); app.hook.nav('wellos'); app.flush(10); return app.win.WTS_modbus.wellos.controller(); }
const view = (app, v) => app.click(app.find('#wos_root [data-act="view"][data-view="' + v + '"]')), disp = (e) => (e ? e.style.display || 'shown' : 'none there');
module.exports = [
  {
    name: 'SVW1 Form data: the picture chosen on the simulator page in its own box, without onPick and onAction, fed with the state; today\'s drawing hidden and not painted', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const A = stand(app, 'fa', '2d'), B = stand(app, 'ga', '3d'), c = open(app, { source: 'form', view: '2d', plainSeen: true }); await pump(app, 2); const o = A.opts[0];
      eq(assert, [A.els, o.host, o.onPick, o.onAction, o.getLive(), !!o.getState().sep, app.el('wts_cv').classList.contains('wos-off'), app.el('wos_stage').classList.contains('wos-new'), disp(app.el('wos_sheet'))], [['wos_sheet'], 'wellos', undefined, undefined, null, true, true, true, 'shown']);
      const n = app.canvasTexts('wts_cv').length; await pump(app, 2); assert.strictEqual(app.canvasTexts('wts_cv').length, n); const f = A.frame(); assert.ok(f[0] && f[0].sep && f[2] === null);
      assert.strictEqual(o.units.system, 'imperial'); A.log(); app.win.WTS_units.setSystem('metric'); app.flush(20); assert.strictEqual(o.units.system, 'metric', 'asked at each use'); assert.ok(/refreshUnits/.test(A.log())); app.win.WTS_units.setSystem('imperial'); A.log();
      view(app, '3d'); await pump(app, 1); assert.ok(/setPaused\(true\)/.test(A.log())); eq(assert, [B.els, disp(app.el('wos_sheet')), c.handle3d() === B.last(), c.handle2d() === A.last()], [['wos_3d'], 'none', true, true]);
      app.hook.nav('home'); app.flush(5000); eq(assert, [A.last().disposed, B.last().disposed, app.pendingTimers(), app.consoleErrors().length], [true, true, 0, 0]);
    }
  },
  {
    name: 'SVW2 Modbus data: no state at all, only the linked readings with quality, tag and time, and the alarms with their variable; stale says so; back in Form data nothing of them is left', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const d = device(app, TAGS), A = stand(app, 'fa', '2d'), c = open(app, { source: 'form', view: '2d', plainSeen: true }); await pump(app, 1); c.setSource('modbus'); await pump(app, 4); let f = A.frame(), L = f[2];
      assert.strictEqual(f[0], null, 'no simulated state'); eq(assert, Object.keys(L.vars).sort(), ['sep_p', 'whp', 'wht']); eq(assert, [L.vars.whp.v, L.vars.whp.q, L.vars.whp.tag, L.vars.whp.ts > 0, L.vars.wht.q, L.alarms.length, L.at > 0], [849, 'good', 'WHP', true, 'bad', 0, true]);
      const now = A.opts[0].getLive(); eq(assert, [A.opts[0].getState(), Object.keys(now.vars), now.vars.whp.v, now.vars.whp.ts >= L.vars.whp.ts], [null, Object.keys(L.vars), 849, true], 'the report asks at its own moment'); const same = A.last().frames.slice(-3).map((x) => x[2]); assert.ok(same[0] === same[1] || same[1] === same[2], 'not built anew for every frame');
      d.set('SEP_P', 650); await pump(app, 3); L = A.frame()[2]; eq(assert, L.alarms.filter((a) => a.active).map((a) => [a.key, a.level, a.tag, a.acked]), [['sep_p', 'HIHI', 'SEP_P', false]]); assert.strictEqual(L.vars.sep_p.v, 650);
      d.M.setPaused(true); await pump(app, 40); assert.strictEqual(A.frame()[2].vars.whp.q, 'stale'); d.M.setPaused(false); await pump(app, 3);
      c.setSource('form'); await pump(app, 1); f = A.frame(); assert.ok(f[0] && f[2] === null); assert.strictEqual(A.opts[0].getLive(), null); app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVW3 a picture without live data (today\'s 3D view) gets the state with the live readings, as before; one that is not ready is not shown', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      let last; classic3d(app); ['cad', 'pid'].forEach((id) => { app.win.WTS_simView.def(id).ready = false; /* both are ready since 6.4 */ }); app.win.WTS_3d.mount = () => app.win.Promise.resolve({ stats: {}, frame: (s) => { last = s; }, setPaused() {}, dispose() {}, refreshUnits() {} }); device(app, TAGS); const A = stand(app, 'fa', '2d'), B = stand(app, 'ga', '3d'), c = open(app, { source: 'modbus', view: '3d', plainSeen: true }, { picTest: false }); await pump(app, 4);
      eq(assert, [A.opts.length, B.opts.length, last.live.whp.v, app.el('wos_sheet'), app.el('wos_stage').classList.contains('wos-new')], [0, 0, 849, null, false]); view(app, '2d'); await pump(app, 2); assert.ok(app.canvasTexts('wts_cv').some((t) => t === '849.0 psig')); assert.ok(c.handle3d()); app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVW4 a mount that fails: the 2D picture with the note, and 3D works again when it is chosen again; an incomplete picture = today\'s; graphics lost once come back, twice within a minute = 2D', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); let how = 'offline'; const A = stand(app, 'fa', '2d'), B = stand(app, 'ga', '3d', { mount: (el, o, h) => { if (how === 'offline') return app.win.Promise.reject(coded('offline')); const x = h(el); if (how === 'short') delete x.fit; return app.win.Promise.resolve(x); } });
      let c = open(app, { source: 'form', view: '3d', plainSeen: true }); await pump(app, 2); eq(assert, [c.handle3d(), !!c.handle2d(), disp(app.el('wos_sheet'))], [null, true, 'shown']); assert.match(app.el('wos_note').textContent, /showing the 2D schematic/); assert.ok(A.last().frames.length > 1); const n = B.opts.length;
      await pump(app, 5); assert.strictEqual(B.opts.length, n, 'it does not try all the time'); how = 'ok'; view(app, '3d'); await pump(app, 2); eq(assert, [!!c.handle3d(), disp(app.el('wos_sheet')), app.el('wos_note').textContent], [true, 'none', '']);
      B.opts[B.opts.length - 1].onError(coded('context-lost'), true); await pump(app, 2); assert.ok(c.handle3d() && !c.handle3d().disposed && B.handles[0].disposed, 'came back by itself'); B.opts[B.opts.length - 1].onError(coded('context-lost'), true); await pump(app, 2); eq(assert, [c.handle3d(), disp(app.el('wos_sheet'))], [null, 'shown']);
      app.hook.nav('home'); app.flush(3000); how = 'short'; c = open(app, { source: 'form', view: '3d', plainSeen: true }); await pump(app, 2); assert.ok(c.handle3d() && c.handle3d().caps.live === false, 'today\'s 3D view'); app.hook.nav('home'); app.flush(5000); eq(assert, [app.pendingTimers(), app.findAll('.wsv').length], [0, 0]);
    }
  },
  {
    name: 'SVW5 both surge tank templates: their own drawings win in 2D; the new pictures stand behind 3D and behind Generic', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const A = stand(app, 'fa', '2d'), B = stand(app, 'ga', '3d'); device(app, [['WHP', 40001, 'whp', 'psig', 849], ['STP', 40003, 'surge_p', 'psig', 150], ['STD', 40005, 'surge_dp', 'inH2O', 44]]); open(app, { source: 'modbus', view: '2d', plainSeen: true }); await pump(app, 3);
      assert.ok(app.el('wos_psp') && disp(app.el('wos_psp')) === 'shown'); assert.strictEqual(A.opts.length, 0, 'the spread drawing of the plain template'); view(app, '3d'); await pump(app, 2); assert.strictEqual(B.frame()[0], null); eq(assert, Object.keys(B.frame()[2].vars).sort(), ['surge_dp', 'surge_p', 'whp']);
      view(app, '2d'); await pump(app, 1); app.click(app.find('#wos_root [data-act="p2d"][data-mode="generic"]')); await pump(app, 2); eq(assert, [A.els, disp(app.el('wos_psp')), disp(app.el('wos_sheet'))], [['wos_sheet'], 'none', 'shown']); app.hook.nav('home'); app.flush(3000);
      const W = app.win, LS = W.WTS_liveSpread, M = W.WTS_modbus, b = LS.build(M.getConfig(), { template: 'surgeGauge', mode: 'new', transport: 'sim' }); M.saveConfig(b.config); LS.bind({ device: b.device, roles: b.roles, names: b.names, prefix: b.prefix }); const c = open(app, { source: 'modbus', view: '2d', plainSeen: true }); await pump(app, 3);
      eq(assert, [c.view(), !!app.el('wos_sp')], ['spread', true]); const k = A.opts.length; view(app, '2d'); await pump(app, 2); eq(assert, [c.view(), A.opts.length > k || !!c.handle2d(), A.frame()[0]], ['2d', true, null]); assert.ok(A.frame()[2].vars.whp && A.frame()[2].vars.esd_open); app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVW6 no WebGL: 3D pressed leaves the 2D picture on show and running, with the note; the source changed then: linked readings only. The same when 3D is tried again after 60 s', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); app.win.WTS_3d.isSupported = () => false; const A = stand(app, 'fa', '2d'), B = stand(app, 'ga', '3d'), c = open(app, { source: 'form', view: '2d', plainSeen: true }); await pump(app, 2); A.log();
      const last = () => (A.log().match(/setPaused\(\w+\)/g) || ['none']).pop(), runs = async (m) => { const n = A.last().frames.length; await pump(app, 2); assert.ok(A.last().frames.length > n, m + ': frames go on'); };
      view(app, '3d'); await pump(app, 1); assert.strictEqual(last(), 'setPaused(false)'); await runs('3D pressed'); eq(assert, [B.opts.length, c.handle3d(), disp(app.el('wos_sheet')), disp(app.el('wos_3d'))], [0, null, 'shown', 'none']); assert.match(app.el('wos_note').textContent, /3D view unavailable on this device/);
      c.setSource('modbus'); await pump(app, 1); assert.ok(last() !== 'setPaused(true)'); await runs('Modbus data'); eq(assert, [A.frame()[0], Object.keys(A.frame()[2].vars)], [null, []]);
      const D = app.win.Date, now = D.now; try { D.now = () => now.call(D) + 61000; c.setSource('form'); await pump(app, 1); assert.ok(last() !== 'setPaused(true)', '3D tried again by itself'); await runs('after 60 s'); } finally { D.now = now; }
      assert.match(app.el('wos_note').textContent, /3D view unavailable/); app.hook.nav('home'); app.flush(5000); eq(assert, [app.pendingTimers(), app.consoleErrors().length], [0, 0]);
    }
  },
  {
    name: 'SVW7 a wide canvas inside a new picture widens nothing: the column may shrink below its content at every width, the box cuts off', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      const css = require('fs').readFileSync(require('path').join(__dirname, '..', '63-wellos.js'), 'utf8'), cols = css.match(/\.wos-grid\{[^}]*grid-template-columns:[^}]*\}/g); assert.ok(cols.length >= 3 && cols.every((r) => /columns:minmax\(0,/.test(r)), cols.join()); assert.ok(css.indexOf('.wos-new .wos-3d{overflow:hidden}') > 0);
    }
  }
];
