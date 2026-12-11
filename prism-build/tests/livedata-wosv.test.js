// 5.6.3 Mini WellOS: the live-only app variables STT / STD / ANNP (61-modbus-station.js surge_t / surge_dp / ann_p, linked by the
// plain "Surge tank" template of 61-modbus-surge.js) and the full-screen Viewer (63-wellos-viewer.js, WTS_wellosExt.viewer,
// header button "⛶ Viewer" of 63-wellos.js).
//
//   WV1  the three variables: liveOnly (no simulator path, no demo tag), categories (surge_dp canonical inH2O, explicit only —
//        an unlinked inH2O tag stays pressureD), the template links them, the linked values in field units / Metric
//   WV2  Mini WellOS with the plain template: chips and KPI tiles for ANNP / STT / STD (linked), none for the demo configuration;
//        form-data CSV columns without the live-only variables
//   WV3  the Viewer button: hidden in Form data and with no tag, shown in Modbus data with the template applied
//   WV4  the Viewer: one tile per configured tag (STT / STD / ANNP included), rp-skip / data-rp-nosnap / dialog / aria-modal, values
//        update on a poll (event-driven, no timer of its own), alarm colour from the tag limits, Pause / Resume
//   WV5  close with ✕ and with Escape (also with the focus outside), closed when the page or the data source changes; no timer left
//   WV6  a 5.6.2 plain-template configuration (STT / STD / ANNP unlinked): the one-click link offer in Mini WellOS (never silent)
'use strict';

const WP = 'WOSV';
const tick = () => new Promise((r) => setImmediate(r));
const deq = (assert, a, b, msg) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), msg);
const near = (assert, a, b, tol, msg) => assert.ok(Math.abs(a - b) <= tol, msg + ': ' + a + ' vs ' + b);
async function pump(app, n, ms) { for (let i = 0; i < n; i++) { app.flush(ms || 1000); await tick(); await tick(); } }
const VALS = { WHP: 1234.5, WHT: 60, STP: 25.25, STT: 30, STD: 55.414, ANNP: 150 };

// the plain template on an in-memory slave: the device switched to the sim transport, M.transports.sim wrapped to serve our slave
function setup(app) {
  const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
  const b = L.build(M.defaultConfig(), { template: 'surgeTank' });
  const S = M.createSlave({ unit: 1, sizes: { holding: 32 } });
  b.config.tags.forEach((t) => S.setValue('holding', M.protocolAddress(t.address, 'holding', 1), 'float32', 'CDAB', VALS[t.name]));
  b.config.devices[0].transport = 'sim';
  const orig = M.transports.sim;
  M.transports.sim = (o) => orig(Object.assign({}, o, { slave: S }));
  M.saveConfig(b.config);
  const set = (name, v) => { const t = M.getConfig().tags.find((x) => x.name === name); S.setValue('holding', M.protocolAddress(t.address, 'holding', 1), 'float32', 'CDAB', v); };
  return { b, S: S, set, restore: () => { M.transports.sim = orig; } };
}
async function openWellos(app, source) {
  app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: source || 'modbus', view: '2d' }));
  app.hook.nav('wellos'); app.flush(10);
  await pump(app, 3);
  return app.win.WTS_modbus.wellos.controller();
}

module.exports = [
  {
    name: 'WV1 live-only variables surge_t / surge_dp / ann_p: no simulator path, categories, template links, field-unit values',
    wp: WP,
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const lo = M.VARS.filter((V) => V.liveOnly).map((V) => [V.key, V.group, V.cat, V.unit]);
      deq(assert, lo, [['ann_p', 'Wellhead', 'pressureG', 'psig'], ['surge_t', 'Surge tank', 'temperature', '°F'], ['surge_dp', 'Surge tank', 'pressureSmall60', 'inH2O']], 'the three');
      M.VARS.filter((V) => V.liveOnly).forEach((V) => { assert.strictEqual(V.get({}), null, V.key + ' never from the simulator'); assert.ok(!V.alarm, 'no alarm limits'); });
      const demo = M.demoConfig();
      assert.ok(!demo.tags.some((t) => /^(ann_p|surge_t|surge_dp)$/.test(t.link)), 'not in the demo map');
      const fv = M.varsFromState(M.makeFormModel({ seed: 5 }).state());
      deq(assert, [fv.ann_p, fv.surge_t, fv.surge_dp], [null, null, null], 'not in the form model');
      // explicit-only category: unit inference unchanged
      deq(assert, M.unitCategories('inH2O'), ['pressureD']);
      assert.strictEqual(M.tagCat({ unit: 'inH2O', link: '' }), 'pressureD', 'an unlinked inH2O tag stays a psid differential');
      assert.strictEqual(M.tagCat({ unit: 'inH2O', link: 'surge_dp' }), 'pressureSmall60');
      near(assert, M.toCanonical(1, 'psid', 'pressureSmall60'), 27.707, 1e-12, 'psid → inH2O');
      assert.ok(M.unitFits('inH2O', 'pressureSmall60') && !M.unitFits('psia', 'pressureSmall60'), 'unit fit');
      // template links
      const b = L.build(M.defaultConfig(), { template: 'surgeTank' });
      deq(assert, b.config.tags.map((t) => [t.name, t.link]), [['WHP', 'whp'], ['WHT', 'wht'], ['STP', 'surge_p'], ['STT', 'surge_t'], ['STD', 'surge_dp'], ['ANNP', 'ann_p']]);
      deq(assert, M.normalizeConfig(b.config).errors, [], 'valid');
      // the full template is unchanged (no new links)
      assert.ok(!L.build(M.defaultConfig(), { transport: 'sim' }).config.tags.some((t) => /^(ann_p|surge_t|surge_dp)$/.test(t.link)), 'full template untouched');
      // linked values through a station
      const S = M.createSlave({ unit: 1, sizes: { holding: 32 } });
      b.config.tags.forEach((t) => S.setValue('holding', M.protocolAddress(t.address, 'holding', 1), 'float32', 'CDAB', VALS[t.name]));
      const st = M.createStation(b.config, { transportFor: () => M.transports.sim({ slave: S }) });
      await st.pollNow(); await tick();
      near(assert, st.getVar('surge_t').value, 86, 1e-4, 'STT 30 °C → 86 °F');
      near(assert, st.getVar('surge_dp').value, 55.414, 1e-4, 'STD stays inH2O');
      near(assert, st.getVar('ann_p').value, 150, 1e-4, 'ANNP psig');
      // Mini WellOS display: imperial inH2O, metric mbar (inH2O at 60 °F)
      const disp = M.wellos.disp;
      deq(assert, disp(55.414, M.VAR_BY_KEY.surge_dp), { v: '55.4', u: 'inH2O' }, 'imperial');
      W.WTS_units.setSystem('metric');
      const dm = disp(55.414, M.VAR_BY_KEY.surge_dp); assert.strictEqual(dm.u, 'mbar'); near(assert, +dm.v, 137.9, 0.1, 'metric mbar');
      const dd = M.displayValue(55.414, 'inH2O', { mode: 'app', cat: 'pressureSmall60' }); assert.strictEqual(dd.u, 'mbar'); near(assert, dd.v, 55.414 * 2.48845, 0.01, 'Modbus page in app units');
      W.WTS_units.setSystem('imperial');
      st.dispose(); app.flush(5000);
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
    },
  },
  {
    name: 'WV2 Mini WellOS: chips and KPI tiles for ANNP / STT / STD only while linked; form CSV without the live-only variables',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus;
      // demo configuration: no extra KPI tile
      M.saveConfig(M.demoConfig());
      let c = await openWellos(app, 'modbus');
      let k = app.el('wos_kpis').textContent;
      ['Annulus pressure', 'Surge tank temperature', 'Surge tank differential'].forEach((s) => assert.ok(k.indexOf(s) < 0, 'no KPI ' + s + ' without a link'));
      c.setSource('form'); await pump(app, 2);
      app.click(app.find('[data-act="logstart"]')); await pump(app, 2);
      const head = c.csvText().split('\r\n')[0];
      assert.ok(!/ann_p|surge_t|surge_dp/.test(head), 'form CSV columns: ' + head.slice(0, 120));
      app.click(app.find('[data-act="logstop"]')); app.click(app.find('[data-act="logclear"]'));
      app.hook.nav('home'); app.flush(5000);
      // the plain template
      const S = setup(app);
      c = await openWellos(app, 'modbus');
      k = app.el('wos_kpis').textContent;
      assert.match(k, /Annulus pressure150\.0 psig/, 'ANNP KPI: ' + k);
      assert.match(k, /Surge tank temperature86\.0 °F/, 'STT KPI');
      assert.match(k, /Surge tank differential55\.4 inH2O/, 'STD KPI');
      const chips = app.el('wos_chips');
      ['ann_p', 'surge_t', 'surge_dp'].forEach((key) => {
        const ch = chips.querySelector('[data-var="' + key + '"]');
        assert.ok(ch && /q-good/.test(ch.className), key + ' chip good');
      });
      assert.ok(app.find('[data-trend="surge_dp"]'), 'trend checkbox');
      app.hook.nav('home'); app.flush(5000);
      S.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'WV3 the Viewer button: hidden in Form data and without tags, shown in Modbus data with the template applied',
    wp: WP, timeoutMs: 60000,
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus;
      assert.ok(W.WTS_wellosExt && W.WTS_wellosExt.viewer, 'extension registered');
      assert.ok(!app.el('wos_viewer'), 'nothing at load');
      let c = await openWellos(app, 'form');
      assert.ok(!app.find('[data-act="viewer"]'), 'hidden in Form data');
      c.setSource('modbus'); await pump(app, 1);
      assert.ok(!app.find('[data-act="viewer"]'), 'hidden with no configured tag');
      app.hook.nav('home'); app.flush(5000);
      const S = setup(app);
      c = await openWellos(app, 'modbus');
      const btn = app.find('[data-act="viewer"]');
      assert.ok(btn && /Viewer/.test(btn.textContent), 'shown with the template');
      c.setSource('form'); await pump(app, 1);
      assert.ok(!app.find('[data-act="viewer"]'), 'hidden again in Form data');
      app.hook.nav('home'); app.flush(5000);
      S.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
    },
  },
  {
    name: 'WV4 Viewer: one tile per tag, report / snapshot skip, dialog, live update on polls, alarm colour, pause',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, X = () => W.WTS_wellosExt.viewer;
      const S = setup(app);
      // a tag limit on ANNP for the alarm colour (tag units)
      const cfg = M.getConfig(); cfg.tags.find((t) => t.name === 'ANNP').alarm.hi = 200; M.saveConfig(cfg);
      await openWellos(app, 'modbus');
      app.click(app.find('[data-act="viewer"]'));
      const ov = app.el('wos_viewer');
      assert.ok(ov && X().isOpen(), 'open');
      assert.ok(/\brp-skip\b/.test(ov.className) && ov.hasAttribute('data-rp-nosnap'), 'rp-skip + data-rp-nosnap');
      deq(assert, [ov.getAttribute('role'), ov.getAttribute('aria-modal')], ['dialog', 'true'], 'dialog');
      assert.strictEqual(ov.parentNode, app.win.document.body, 'on body (above the page)');
      const tiles = ov.querySelectorAll('.wosv-tile');
      deq(assert, Array.from(tiles).map((t) => t.querySelector('b').textContent), ['WHP', 'WHT', 'STP', 'STT', 'STD', 'ANNP'], 'one tile per tag');
      const tile = (n) => Array.from(ov.querySelectorAll('.wosv-tile')).find((t) => t.querySelector('b').textContent === n);
      const num = (n) => tile(n).querySelector('.wosv-num').textContent;
      await pump(app, 2);
      deq(assert, [num('WHP'), num('STT'), num('STD'), num('ANNP')], ['1234.5', '30.00', '55.41', '150.0'], 'values as recorded (tag units)');
      assert.strictEqual(tile('STD').querySelector('.wosv-u').textContent, 'inH2O');
      assert.ok(/q-good/.test(tile('STT').className), 'good quality');
      assert.ok(!/al-/.test(tile('ANNP').className), 'below the limit');
      assert.match(tile('STD').querySelector('.wosv-desc, .wosv-td').textContent, /inches of water/);
      assert.ok(tile('WHP').querySelector('canvas'), 'sparkline canvas');
      assert.ok(app.canvasLog(tile('WHP').querySelector('canvas'), 'lineTo').length >= 1, 'sparkline drawn from the poll history');
      assert.match(ov.querySelector('[data-wosv="last"]').textContent, /Last sample \d\d:\d\d:\d\d/);
      // a poll with new values updates the tiles (event-driven)
      S.set('ANNP', 250); S.set('STD', 12.5);
      await pump(app, 2);
      deq(assert, [num('ANNP'), num('STD')], ['250.0', '12.50'], 'updated on the poll');
      assert.ok(/al-hi\b/.test(tile('ANNP').className), 'HI alarm colour');
      assert.strictEqual(tile('ANNP').querySelector('.wosv-al').textContent, 'HI');
      // a bad tag (exception reply) never shows its last value in big digits
      const hp = S.S.handlePdu; S.S.handlePdu = (p) => new Uint8Array([p[0] | 0x80, 4]);
      await pump(app, 3);
      assert.ok(/q-bad/.test(tile('ANNP').className), 'bad quality: ' + tile('ANNP').className);
      assert.strictEqual(num('ANNP'), '—', 'no stale digits on a bad tag');
      S.S.handlePdu = hp; await pump(app, 3);
      assert.strictEqual(num('ANNP'), '250.0', 'back to good');
      // app units
      M.setDisplayMode('app'); W.WTS_units.setSystem('metric'); await pump(app, 2);
      assert.strictEqual(tile('STT').querySelector('.wosv-u').textContent, '°C');
      W.WTS_units.setSystem('imperial'); M.setDisplayMode('tag'); await pump(app, 1);
      // pause / resume
      app.click(ov.querySelector('[data-wosv="pause"]'));
      assert.strictEqual(M.getConfig().paused, true, 'paused');
      assert.match(ov.querySelector('[data-wosv="pause"]').textContent, /Resume/);
      await pump(app, 1);
      assert.ok(X().isOpen(), 'still open after the configuration save');
      assert.ok(app.win.document.activeElement && app.el('wos_viewer').contains(app.win.document.activeElement), 'focus kept inside after the header rebuild');
      await pump(app, 5);
      assert.ok(/q-stale/.test(tile('WHP').className), 'stale while paused: ' + tile('WHP').className);
      app.click(app.el('wos_viewer').querySelector('[data-wosv="pause"]'));
      assert.strictEqual(M.getConfig().paused, false, 'resumed');
      X().close(); app.hook.nav('home'); app.flush(5000);
      S.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'WV5 Viewer closes with ✕, Escape, a data-source change and leaving the page; no timer left, html class removed',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, X = () => W.WTS_wellosExt.viewer, root = W.document.documentElement;
      const S = setup(app);
      const c = await openWellos(app, 'modbus');
      app.click(app.find('[data-act="viewer"]'));
      assert.ok(root.classList.contains('wosv-open'), 'page scroll locked');
      app.click(app.el('wos_viewer').querySelector('[data-wosv="close"]'));
      assert.ok(!app.el('wos_viewer') && !X().isOpen() && !root.classList.contains('wosv-open'), 'closed with ✕');
      app.click(app.find('[data-act="viewer"]'));
      app.key(app.el('wos_viewer'), 'Escape');
      assert.ok(!app.el('wos_viewer'), 'closed with Escape');
      // Escape also after a rebuild dropped the focus to the page (listener on the document while open)
      app.click(app.find('[data-act="viewer"]'));
      app.win.document.activeElement && app.win.document.activeElement.blur && app.win.document.activeElement.blur();
      app.key('wos_root', 'Escape');
      assert.ok(!app.el('wos_viewer'), 'closed with Escape from outside the dialog');
      app.click(app.find('[data-act="viewer"]'));
      c.setSource('form');
      assert.ok(!app.el('wos_viewer'), 'closed on Form data');
      c.setSource('modbus'); await pump(app, 1);
      app.click(app.find('[data-act="viewer"]'));
      await pump(app, 2);
      app.hook.nav('home'); app.flush(10);
      assert.ok(!app.el('wos_viewer'), 'closed when the page closes');
      app.flush(5000);
      S.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'WV6 a configuration of the 5.6.2 plain template (STT / STD / ANNP unlinked): Mini WellOS offers the links, one click links them',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, L = W.WTS_liveSpread;
      const S = setup(app);
      const c0 = M.getConfig(); c0.tags.forEach((t) => { if (/^(STT|STD|ANNP)$/.test(t.name)) t.link = ''; }); M.saveConfig(c0);
      deq(assert, L.liveLinks().map((x) => [x.name, x.link]), [['STT', 'surge_t'], ['STD', 'surge_dp'], ['ANNP', 'ann_p']], 'candidates');
      deq(assert, L.liveLinks(M.demoConfig()), [], 'none in the demo configuration');
      const c1 = JSON.parse(JSON.stringify(c0)); c1.tags.find((t) => t.name === 'STD').unit = 'psia';
      assert.ok(!L.liveLinks(c1).some((x) => x.name === 'STD'), 'a unit that does not convert is not offered');
      await openWellos(app, 'modbus');
      assert.match(app.el('wos_banner').textContent, /STT, STD, ANNP are not linked/);
      assert.ok(!/Annulus pressure/.test(app.el('wos_kpis').textContent), 'no KPI before linking');
      app.click(app.find('[data-act="linklive"]'));
      await pump(app, 3);
      deq(assert, M.getConfig().tags.map((t) => t.link), ['whp', 'wht', 'surge_p', 'surge_t', 'surge_dp', 'ann_p'], 'linked');
      assert.strictEqual(app.el('wos_banner').textContent, '', 'offer gone');
      assert.match(app.el('wos_kpis').textContent, /Annulus pressure150\.0 psig/);
      app.hook.nav('home'); app.flush(5000);
      S.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
];
