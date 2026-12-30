// Mini WellOS and the pictures behind the door (63-wellos.js; contract 1.4, 2.12): the choice of the simulator page, Form data = the state, Modbus
// data = the linked readings and nothing else, units asked at each use, a failed mount is no life sentence, today's pictures as before; the View menu.
'use strict';
const { stand, coded, classic3d } = require('./_simview-stand.js');
// the views of 6.7 as the menus name them, in the order of the plan (docs/VIEWS-PLAN.md 3)
const VIEWS3 = ['See inside', 'Valve line-up', 'Pressure ratings', 'Four cameras', 'Walk the line'], VIEWS2 = ['Process train'];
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
function open(app, ui, prefs) { app.storage.setItem('h2viz3d_prefs', JSON.stringify(Object.assign({ pic2d: 'fa', pic3d: 'ga' }, prefs || {}))); app.storage.setItem('wts_wellos_ui', JSON.stringify(ui)); app.hook.nav('wellos'); app.flush(10); return app.win.WTS_modbus.wellos.controller(); }
const NONE = { pic2d: undefined, pic3d: undefined }, CLASSIC = { pic2d: 'classic2d', pic3d: 'classic3d' }, prefs = (app) => JSON.parse(app.storage.getItem('h2viz3d_prefs'));       // nobody has chosen a picture
// the View menu: its rows as text (* = on, – = cannot be switched here), and one of them pressed
const btn = (app) => Array.from(app.el('wos_vt').querySelectorAll('.wts-m button')).find((b) => /^View/.test(b.textContent)), rows = (app) => { app.click(btn(app)); return Array.from(app.el('wos_vt').querySelector('.wts-m .wts-p').children); };
const text = (e) => (e.querySelector('span') || e).textContent.replace(/^✓ /, ''), words = (app) => { const l = rows(app).map((e) => (e.className === 'wts-h' ? '#' : '') + text(e) + (e.getAttribute('aria-checked') === 'true' ? '*' : '') + (e.getAttribute('aria-disabled') === 'true' ? ' – ' + e.querySelector('small').textContent : '')); app.click(btn(app)); return l; };
const press = (app, t) => { const e = rows(app).find((x) => text(x).indexOf(t) === 0); if (!e) throw new Error('no row ' + t); app.click(e); };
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
    name: 'SVW3 the classic views as before: the 3D one has no live data of its own and gets the state with the live readings. Nobody has chosen: the CAD model and the P&ID', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      let last; classic3d(app); app.win.WTS_3d.mount = () => app.win.Promise.resolve({ stats: {}, frame: (s) => { last = s; }, setPaused() {}, dispose() {}, refreshUnits() {} }); device(app, TAGS); const A = stand(app, 'fa', '2d'), B = stand(app, 'ga', '3d'), c = open(app, { source: 'modbus', view: '3d', plainSeen: true }, CLASSIC); await pump(app, 4);
      eq(assert, [A.opts.length, B.opts.length, last.live.whp.v, app.el('wos_sheet'), app.el('wos_stage').classList.contains('wos-new')], [0, 0, 849, null, false]); view(app, '2d'); await pump(app, 2); assert.ok(app.canvasTexts('wts_cv').some((t) => t === '849.0 psig')); assert.ok(c.handle3d()); app.hook.nav('home'); app.flush(3000);
      const V = app.win.WTS_simView; V.def('cad').mount = (el, o) => V.def('ga').mount(el, o); V.def('pid').mount = (el, o) => V.def('fa').mount(el, o); open(app, { source: 'form', view: '3d', plainSeen: true }, NONE); await pump(app, 2); view(app, '2d'); await pump(app, 2); eq(assert, [A.opts.length, B.opts.length, app.el('wos_stage').classList.contains('wos-new'), prefs(app)], [1, 1, true, {}], 'the standard of the release, and nothing stored by looking'); app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.consoleErrors().length, 0);
    }
  },
  {
    name: 'SVW4 a mount that fails: the 2D picture with the note, and 3D works again when it is chosen again; an incomplete picture = today\'s; graphics lost once come back, twice within a minute = 2D', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); let how = 'offline'; const A = stand(app, 'fa', '2d'), B = stand(app, 'ga', '3d', { mount: (el, o, h) => { if (how === 'offline' || how === 'late') return app.win.Promise.reject(coded(how === 'late' ? 'timeout' : how)); const x = h(el); if (how === 'short') delete x.fit; return app.win.Promise.resolve(x); } });
      let c = open(app, { source: 'form', view: '3d', plainSeen: true }); await pump(app, 2); eq(assert, [c.handle3d(), !!c.handle2d(), disp(app.el('wos_sheet'))], [null, true, 'shown']); assert.match(app.el('wos_note').textContent, /showing the 2D schematic/); assert.ok(A.last().frames.length > 1); const n = B.opts.length;
      await pump(app, 5); assert.strictEqual(B.opts.length, n, 'it does not try all the time'); how = 'ok'; view(app, '3d'); await pump(app, 2); eq(assert, [!!c.handle3d(), disp(app.el('wos_sheet')), app.el('wos_note').textContent], [true, 'none', '']);
      B.opts[B.opts.length - 1].onError(coded('context-lost'), true); await pump(app, 2); assert.ok(c.handle3d() && !c.handle3d().disposed && B.handles[0].disposed, 'came back by itself'); B.opts[B.opts.length - 1].onError(coded('context-lost'), true); await pump(app, 2); eq(assert, [c.handle3d(), disp(app.el('wos_sheet'))], [null, 'shown']);
      app.hook.nav('home'); app.flush(3000); how = 'short'; c = open(app, { source: 'form', view: '3d', plainSeen: true }); await pump(app, 2); assert.ok(c.handle3d() && c.handle3d().caps.live === false, 'today\'s 3D view'); assert.strictEqual(app.el('wos_note').textContent, 'The ga could not start. Classic 3D is used instead.'); eq(assert, words(app), ['#Picture', 'CAD model', ...VIEWS3, 'ga', 'Classic 3D*']); assert.strictEqual(prefs(app).pic3d, 'ga', 'the choice stays');
      how = 'ok'; press(app, 'ga'); await pump(app, 2); eq(assert, [c.handle3d() === B.last(), app.el('wos_note').textContent], [true, '']); how = 'late'; press(app, 'Classic'); await pump(app, 1); press(app, 'ga'); await pump(app, 2); assert.ok(c.handle3d().caps.live === false && /could not start/.test(app.el('wos_note').textContent), 'not built within 15 s'); app.hook.nav('home'); app.flush(5000); eq(assert, [app.pendingTimers(), app.findAll('.wsv').length], [0, 0]);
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
  },
  {
    name: 'SVW8 the View menu of the header: the pictures of the kind on show, zoom and switches of a new one; the choice is the one of the simulator page; it is one element through every redraw', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); const LEG = { caps: { options: [['legend', 'Legend in the picture', true]] } }, A = stand(app, 'fa', '2d', Object.assign({ label: 'Sheet' }, LEG)), B = stand(app, 'ga', '3d', Object.assign({ label: 'Model' }, LEG)), L = app.win.WTS_live, c = open(app, { source: 'form', view: '3d', plainSeen: true }, CLASSIC); await pump(app, 2);
      eq(assert, [words(app), prefs(app), L.picture('3d')], [['#Picture', 'CAD model', ...VIEWS3, 'Model', 'Classic 3D*'], CLASSIC, 'classic3d']); press(app, 'Classic'); eq(assert, prefs(app), CLASSIC, 'the row that is on is no choice');
      press(app, 'Model'); await pump(app, 2); eq(assert, [prefs(app), L.picture('3d'), L.picture('2d'), c.handle3d() === B.last(), B.opts[0].options], [Object.assign({}, prefs(app), { pic3d: 'ga', pic2d: 'classic2d' }), 'ga', 'classic2d', true, {}]);
      B.last().legend = () => ({ mode: 'phase', stops: [], services: [], signs: [], shown: true, fixed: false }); eq(assert, words(app), ['Zoom in', 'Zoom out', 'Fit the whole spread', 'Legend in the picture*', '#Picture', 'CAD model', ...VIEWS3, 'Model*', 'Classic 3D']); B.log();
      press(app, 'Zoom in'); press(app, 'Zoom out'); press(app, 'Fit'); press(app, 'Legend'); eq(assert, [B.log(), L.pictureOptions()], ['zoomBy(1.25) zoomBy(0.8) fit() setOption(legend,false)', { legend: false }]);
      const m = btn(app).parentNode; c.setSource('modbus'); await pump(app, 1); assert.ok(btn(app).parentNode === m, 'the header is drawn anew, the menu stays'); c.setSource('form'); await pump(app, 1);
      view(app, '2d'); await pump(app, 1); eq(assert, words(app), ['#Picture', 'P&ID', ...VIEWS2, 'Sheet', 'Classic 2D*']); press(app, 'Sheet'); await pump(app, 2); eq(assert, [prefs(app).pic2d, c.handle2d() === A.last(), A.opts[0].options, disp(app.el('wos_sheet'))], ['fa', true, { legend: false }, 'shown'], 'the switch set in one picture holds for the other');
      A.last().legend = () => ({ mode: 'phase', stops: [], services: [], signs: [], shown: true, fixed: true }); assert.strictEqual(words(app)[3], 'Legend in the picture* – at the foot of the sheet');
      app.hook.nav('wts'); await app.flushAsync(600); const D = L._internals.ctl()._debug; eq(assert, [D.pic('3d'), D.pic('2d')], ['ga', 'fa'], 'the simulator page shows the same'); D.prefs().picOpt.legend = true; app.hook.nav('home'); app.flush(5000); eq(assert, [app.pendingTimers(), app.consoleErrors().length, app.findAll('.wsv').length], [0, 0, 0]);
    }
  },
  {
    name: 'SVW9 3D or 2D that cannot start: the line says what is used instead, the menu offers the way back; with the surge tank template a chosen 2D picture stands behind Generic', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      classic3d(app); let bad = true; const A = stand(app, 'fa', '2d', { label: 'Sheet', mount: (el, o, h) => (bad ? app.win.Promise.reject(coded('build')) : app.win.Promise.resolve(h(el))) }), B = stand(app, 'ga', '3d', { label: 'Model', mount: (el, o, h) => (bad ? app.win.Promise.reject(coded('offline')) : app.win.Promise.resolve(h(el))) }), note = () => app.el('wos_note').textContent, own = () => app.el('wos_stage').classList.contains('wos-say');
      let c = open(app, { source: 'form', view: '2d', plainSeen: true }); await pump(app, 2); eq(assert, [note(), c.handle2d(), disp(app.el('wts_cv')), words(app)], ['The Sheet could not start. Classic 2D is used instead.', null, 'shown', ['#Picture', 'P&ID', ...VIEWS2, 'Sheet', 'Classic 2D*']]); assert.ok(app.canvasTexts('wts_cv').length > 0); assert.strictEqual(own(), true, 'the line stands above the drawing, not on its title');
      view(app, '3d'); await pump(app, 2); assert.ok(/3D/.test(note()), note()); eq(assert, words(app).filter((t) => /^#|\*/.test(t)), ['#Picture in 3D', 'Model*', '#Picture in 2D', 'Classic 2D*'], '3D has given up: both kinds stand there'); bad = false; press(app, 'Model'); await pump(app, 2); eq(assert, [c.handle3d() === B.last(), note(), own()], [true, '', false]);
      view(app, '2d'); await pump(app, 1); press(app, 'Sheet'); await pump(app, 2); eq(assert, [c.handle2d() === A.last(), note()], [true, '']); A.opts[A.opts.length - 1].onError(coded('build'), true); await pump(app, 1); eq(assert, [A.last().disposed, c.handle2d(), disp(app.el('wts_cv')), note(), own()], [true, null, 'shown', 'The Sheet stopped. Classic 2D is used instead.', true]); app.hook.nav('home'); app.flush(3000);
      device(app, [['WHP', 40001, 'whp', 'psig', 849], ['STP', 40003, 'surge_p', 'psig', 150], ['STD', 40005, 'surge_dp', 'inH2O', 44]]); c = open(app, { source: 'modbus', view: '2d', plainSeen: true }, NONE); await pump(app, 3); assert.strictEqual(disp(app.el('wos_psp')), 'shown'); press(app, 'Sheet'); await pump(app, 2); eq(assert, [disp(app.el('wos_psp')), disp(app.el('wos_sheet')), c.handle2d() === A.last()], ['none', 'shown', true], 'the picture he has picked, not the drawing of the template'); app.hook.nav('home'); app.flush(5000); eq(assert, [app.pendingTimers(), app.consoleErrors().length], [0, 0]);
    }
  },
  {
    name: 'SVW10 room for a new picture in step with the width of the column, at least 560 px from 769 px on, less in a narrow column so that the whole spread stays in sight; the heights of before for the classic views and on the phone', wp: WP, opts: { fromSources: true, console: 'capture' },
    async run(app, assert) {
      const css = require('fs').readFileSync(require('path').join(__dirname, '..', '63-wellos.js'), 'utf8'); ['.wos-3d{width:100%;height:420px;', '@media (max-width:700px){.wos-3d{height:300px}.wos-new .wos-3d{height:440px}}', '@media (min-width:769px){.wos-new{container-type:inline-size}.wos-new .wos-3d{height:auto;aspect-ratio:1.4;min-height:560px;max-height:clamp(560px,calc(100vh - 84px - var(--wts-it,0px) - var(--wts-ib,0px)),900px)}}', '@container (max-width:671px){.wos-new .wos-3d{min-height:440px}}'].forEach((r) => assert.ok(css.indexOf(r) > 0, r));
      classic3d(app); stand(app, 'ga', '3d'); open(app, { source: 'form', view: '3d', plainSeen: true }, CLASSIC); await pump(app, 2); assert.strictEqual(app.el('wos_stage').classList.contains('wos-new'), false); press(app, 'ga'); await pump(app, 2); assert.strictEqual(app.el('wos_stage').classList.contains('wos-new'), true); press(app, 'Classic'); await pump(app, 1); assert.strictEqual(app.el('wos_stage').classList.contains('wos-new'), false); app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.consoleErrors().length, 0);
    }
  }
];
