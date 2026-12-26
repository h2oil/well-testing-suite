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
//   (review fixes)
//   WV7  live-only chips / trend ticks only while linked in Modbus data (Form data and the demo configuration = the 5.6.2 lists)
//   WV8  Viewer values of linked tags in the app unit system = the Mini WellOS KPI / chip (Imperial and Metric), whatever the
//        Live Data "values in" preference; unlinked tags follow that preference
//   WV9  full screen: a webkitRequestFullscreen without a promise — st.fs set from the entering fullscreenchange, leaving closes
//   WV10 layout: Pause / ✕ in a non-wrapping controls group, pills in their own group, no repeated label in the footer, fit()
//        columns / row height / digit size from the free area, sparkline x span = the history there is (≤ 15 min) at the pixel
//        ratio, a resize listener only while open; the iOS landscape block in ios-styles.css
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
      // the full template has no annulus and no surge tank DP tag; its SURGE_T is linked since the fault fixes after 6.1.1
      deq(assert, L.build(M.defaultConfig(), { transport: 'sim' }).config.tags.filter((t) => /^(ann_p|surge_t|surge_dp)$/.test(t.link)).map((t) => [t.name, t.link]), [['SURGE_T', 'surge_t']], 'full template');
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
      deq(assert, [num('WHP'), num('STT'), num('STD'), num('ANNP')], ['1234.5', '86.00', '55.41', '150.0'], 'linked tags in app units (field units, as the KPIs)');
      deq(assert, ['STT', 'STD'].map((n) => tile(n).querySelector('.wosv-u').textContent), ['°F', 'inH2O']);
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
      assert.strictEqual(tile('STT').querySelector('.wosv-u').textContent, '°F', 'linked: app units also with values in tag units');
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
  {
    name: 'WV7 live-only chips and trend ticks only while linked in Modbus data; Form data and the demo configuration keep the 5.6.2 lists',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, LIVE = ['ann_p', 'surge_t', 'surge_dp'];
      const chip = (k) => app.el('wos_chips').querySelector('[data-var="' + k + '"]');
      const tick = (k) => app.find('[data-live-only="' + k + '"]');
      const legacy = M.VARS.filter((V) => !V.liveOnly).map((V) => V.key);
      let c = await openWellos(app, 'form');
      LIVE.forEach((k) => { assert.ok(!chip(k), 'no ' + k + ' chip in Form data'); assert.ok(tick(k) && tick(k).hidden, k + ' trend tick hidden in Form data'); });
      assert.ok(/\.wos-tsel label\[hidden\]\{display:none\}/.test(W.document.getElementById('wts-wellos-css').textContent), 'hidden wins over the label display:inline-flex');
      deq(assert, Array.from(app.el('wos_chips').querySelectorAll('[data-var]')).map((e) => e.getAttribute('data-var')).sort(), legacy.slice().sort(), 'Form data chips = the 5.6.2 list (6.6: groups with one name stand together)');
      assert.ok(!/not in the form model[^]*Annulus/.test(app.el('wos_chips').textContent), 'no "not in the form model" ANNP chip');
      // Modbus data with the demo configuration (none of them linked)
      M.saveConfig(M.demoConfig()); c.setSource('modbus'); await pump(app, 2);
      LIVE.forEach((k) => { assert.ok(!chip(k), 'no ' + k + ' chip while unlinked'); assert.ok(tick(k).hidden, k + ' tick hidden while unlinked'); });
      app.hook.nav('home'); app.flush(5000);
      // the plain template: shown
      const S = setup(app);
      c = await openWellos(app, 'modbus');
      LIVE.forEach((k) => { assert.ok(chip(k), k + ' chip while linked'); assert.ok(!tick(k).hidden, k + ' tick shown while linked'); });
      // back to Form data: hidden again (the same page, no re-render)
      c.setSource('form'); await pump(app, 2);
      LIVE.forEach((k) => { assert.ok(!chip(k), k + ' chip gone'); assert.ok(tick(k).hidden, k + ' tick hidden again'); });
      app.hook.nav('home'); app.flush(5000);
      S.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'WV8 Viewer tiles of linked tags read as the Mini WellOS chips in Imperial and Metric, whatever the "values in" preference',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, M = W.WTS_modbus, X = () => W.WTS_wellosExt.viewer;
      const S = setup(app);
      // an extra UNLINKED inH2O tag: follows the "values in" preference (never read as psid)
      const cfg = M.getConfig(); const t0 = cfg.tags.find((t) => t.name === 'STD');
      cfg.tags.push(Object.assign({}, t0, { id: 'xdp', name: 'XDP', link: '', address: 40019 }));
      M.saveConfig(cfg);
      S.S.setValue('holding', M.protocolAddress(40019, 'holding', 1), 'float32', 'CDAB', 55.414);
      await openWellos(app, 'modbus');
      app.click(app.find('[data-act="viewer"]'));
      await pump(app, 2);
      const ov = app.el('wos_viewer');
      const tile = (n) => Array.from(ov.querySelectorAll('.wosv-tile')).find((t) => t.querySelector('b').textContent === n);
      const tv = (n) => [tile(n).querySelector('.wosv-num').textContent, tile(n).querySelector('.wosv-u').textContent];
      const chipU = (k) => app.el('wos_chips').querySelector('[data-var="' + k + '"] .kpi-u').textContent;
      const chipV = (k) => parseFloat(app.el('wos_chips').querySelector('[data-var="' + k + '"] .v').textContent.replace(',', ''));
      const pairs = [['WHP', 'whp'], ['WHT', 'wht'], ['STT', 'surge_t'], ['STD', 'surge_dp'], ['ANNP', 'ann_p']];
      for (const sys of ['imperial', 'metric']) {
        for (const mode of ['tag', 'app']) {
          M.setDisplayMode(mode); W.WTS_units.setSystem(sys); await pump(app, 2);
          pairs.forEach(([n, k]) => {
            const [v, u] = tv(n);
            assert.strictEqual(u, chipU(k), sys + '/' + mode + ' ' + n + ' unit = the chip');
            const cv = chipV(k), x = parseFloat(v.replace(',', '.'));
            assert.ok(Math.abs(x - cv) <= Math.max(0.6, Math.abs(cv) * 0.001), sys + '/' + mode + ' ' + n + ' ' + x + ' vs chip ' + cv);
          });
          assert.strictEqual(tv('XDP')[1], mode === 'app' ? (sys === 'metric' ? 'kPa' : 'psi') : 'inH2O', 'unlinked: the preference (' + sys + '/' + mode + ') ' + tv('XDP')[1]);
        }
      }
      // reviewer figures: metric STD 55.41 inH2O = 137.9 mbar, ANNP 150 psig = 1034 kPa(g)
      M.setDisplayMode('tag'); W.WTS_units.setSystem('metric'); await pump(app, 2);
      near(assert, parseFloat(tv('STD')[0]), 137.9, 0.1, 'STD mbar'); assert.strictEqual(tv('STD')[1], 'mbar');
      W.WTS_units.setSystem('imperial'); await pump(app, 1);
      X().close(); app.hook.nav('home'); app.flush(5000);
      S.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'WV9 full screen without a promise (older WebKit): the entering fullscreenchange sets the state, leaving full screen closes',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, X = () => W.WTS_wellosExt.viewer, d = W.document;
      const S = setup(app);
      await openWellos(app, 'modbus');
      // a fake webkit API: the request returns undefined and the element enters full screen later (an event)
      const proto = Object.getPrototypeOf(app.find('[data-act="viewer"]'));
      const had = Object.prototype.hasOwnProperty.call(proto, 'webkitRequestFullscreen');
      let own = proto; while (own && !Object.prototype.hasOwnProperty.call(own, 'requestFullscreen')) own = Object.getPrototypeOf(own);
      const std = own ? Object.getOwnPropertyDescriptor(own, 'requestFullscreen') : null;
      if (own) own.requestFullscreen = undefined;      // no standard API: the webkit path
      let asked = 0;
      proto.webkitRequestFullscreen = function () { asked++; return undefined; };
      d.webkitFullscreenEnabled = true; d.webkitFullscreenElement = null;
      const fire = (t) => { const e = new W.Event(t); d.dispatchEvent(e); };
      try {
        app.click(app.find('[data-act="viewer"]'));
        assert.strictEqual(asked, 1, 'full screen requested');
        assert.strictEqual(X().fullScreen(), false, 'not yet in full screen');
        d.webkitFullscreenElement = app.el('wos_viewer'); fire('webkitfullscreenchange');
        assert.strictEqual(X().fullScreen(), true, 'entered: state set from the event');
        d.webkitFullscreenElement = null; fire('webkitfullscreenchange');
        assert.ok(!X().isOpen() && !app.el('wos_viewer'), 'leaving full screen (system gesture / Esc) closes the viewer');
        // a change event that is not ours before entering never closes it
        app.click(app.find('[data-act="viewer"]'));
        fire('webkitfullscreenchange');
        assert.ok(X().isOpen(), 'still open on an unrelated change');
        X().close();
      } finally {
        if (!had) delete proto.webkitRequestFullscreen;
        if (own && std) Object.defineProperty(own, 'requestFullscreen', std);
        delete d.webkitFullscreenEnabled; delete d.webkitFullscreenElement;
      }
      app.hook.nav('home'); app.flush(5000);
      S.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
  {
    name: 'WV10 layout: controls group pinned right, pills group, no repeated label, fit() fills the area, sparkline span, resize listener, iOS landscape CSS',
    wp: WP, timeoutMs: 60000, opts: { console: 'capture' },
    async run(app, assert) {
      const W = app.win, X = () => W.WTS_wellosExt.viewer;
      const S = setup(app);
      await openWellos(app, 'modbus');
      const addE = W.addEventListener, remE = W.removeEventListener, live = new Set();
      W.addEventListener = function (t, fn, o) { if (t === 'resize') live.add(fn); return addE.call(this, t, fn, o); };
      W.removeEventListener = function (t, fn, o) { if (t === 'resize') live.delete(fn); return remE.call(this, t, fn, o); };
      try {
        app.click(app.find('[data-act="viewer"]'));
        await pump(app, 2);
        const ov = app.el('wos_viewer');
        assert.strictEqual(live.size, 1, 'one resize listener while open');
        const ctl = ov.querySelector('.wosv-ctl'), pills = ov.querySelector('.wosv-pills');
        assert.ok(ctl && ctl.querySelector('[data-wosv="pause"]') && ctl.querySelector('[data-wosv="close"]'), 'Pause and ✕ in one controls group');
        assert.ok(pills && pills.querySelector('[data-wosv="comms"]') && pills.querySelector('[data-wosv="last"]'), 'pills group');
        const css = W.document.getElementById('wts-wosv-css').textContent;
        assert.match(css, /\.wosv-ctl\{[^}]*flex-wrap:nowrap[^}]*margin-left:auto/, 'controls: no wrap, pinned right');
        assert.match(css, /@media \(max-width:1000px\)\{\.wosv-pills\{order:4;flex:1 0 100%\}\}/, 'narrow: pills on their own row below');
        assert.match(css, /@media \(max-height:500px\) and \(orientation:landscape\)\{[^\n]*\.wosv-td,\.wosv-ft\{display:none\}/, 'short landscape: no description / footer');
        const whp = Array.from(ov.querySelectorAll('.wosv-tile')).find((t) => t.querySelector('b').textContent === 'WHP');
        assert.ok(!/Wellhead pressure/.test(whp.querySelector('.wosv-ft').textContent) && !/→/.test(whp.querySelector('.wosv-ft').textContent), 'footer without the repeated label: ' + whp.querySelector('.wosv-ft').textContent);
        assert.match(whp.querySelector('.wosv-td').textContent, /Wellhead pressure/, 'the description line names it');
        const body = ov.querySelector('.wosv-body'), grid = ov.querySelector('.wosv-grid');
        const dim = (w, h) => { Object.defineProperty(body, 'clientWidth', { value: w, configurable: true }); Object.defineProperty(body, 'clientHeight', { value: h, configurable: true }); };
        // fit(): no measured area → the CSS columns stay (inline styles cleared)
        dim(0, 0); assert.strictEqual(X().fit(), null, 'no layout → null'); assert.strictEqual(grid.style.gridTemplateColumns, '', 'CSS columns kept');
        // a measured area (desktop 1408 × 800): 6 tiles → 3 × 2, rows share the height, big digits
        dim(1408, 800); let r = X().fit();
        deq(assert, [r.cols, r.rows], [3, 2], 'desktop 3 × 2'); assert.ok(r.rowH >= 390, 'rows fill the height: ' + r.rowH); assert.ok(r.fontPx >= 70, 'large digits ' + r.fontPx);
        assert.strictEqual(grid.style.gridTemplateColumns, 'repeat(3,minmax(0,1fr))'); assert.strictEqual(grid.style.gridAutoRows, 'minmax(' + r.rowH + 'px,auto)', 'rows never below the content');
        dim(373, 700); r = X().fit(); deq(assert, [r.cols, r.rows], [2, 3], 'phone portrait 2 × 3'); assert.ok(r.rowH * 3 + 2 * 12 <= 700, 'fits without scrolling');
        dim(718, 304); r = X().fit(); deq(assert, [r.cols, r.rows], [3, 2], 'phone landscape 3 × 2'); assert.ok(r.rowH * 2 + 12 <= 304, 'six tiles fit: ' + r.rowH);
        dim(802, 1040); r = X().fit(); deq(assert, [r.cols, r.rows], [2, 3], 'tablet portrait 2 × 3'); assert.ok(r.rowH >= 300, 'tall rows');
        // sparkline: x span = the history there is (not 15 min); a single sample = a flat line across
        const cv = whp.querySelector('canvas'), now = W.Date.now();
        assert.strictEqual(X().spark(cv, { t: [now - 10000, now - 5000, now], v: [1, 2, 3] }, '#fff'), 10000, '10 s of history spans the tile');
        assert.strictEqual(X().spark(cv, { t: [now - 3600e3, now - 60e3, now], v: [1, 2, 3] }, '#fff'), 900e3, 'capped at 15 min');
        assert.strictEqual(X().spark(cv, { t: [now], v: [5] }, '#fff'), 0, 'one sample');
        const lt = app.canvasLog(cv, 'lineTo'); assert.ok(lt.length >= 1, 'flat line drawn');
        // pixel ratio: the bitmap follows the CSS size × devicePixelRatio
        Object.defineProperty(cv, 'clientWidth', { value: 300, configurable: true }); Object.defineProperty(cv, 'clientHeight', { value: 60, configurable: true });
        const dpr = W.devicePixelRatio; W.devicePixelRatio = 2;
        X().spark(cv, { t: [now - 10000, now], v: [1, 2] }, '#fff');
        deq(assert, [cv.width, cv.height], [600, 120], 'retina bitmap');
        W.devicePixelRatio = dpr;
        X().close();
        assert.strictEqual(live.size, 0, 'resize listener removed on close');
      } finally { W.addEventListener = addE; W.removeEventListener = remE; }
      // the iOS landscape block (compact gaps + insets) in ios-styles.css
      const ios = require('fs').readFileSync(require('path').join(__dirname, '..', '..', 'ios-app', 'ios-additions', 'ios-styles.css'), 'utf8');
      const sec = ios.slice(ios.indexOf('/* 14.'), ios.indexOf('/* end of section 14 */'));
      assert.match(sec, /@media \(max-height: 500px\) and \(orientation: landscape\) \{[\s\S]*html\.ios-app #wos_viewer \.wosv-head \{[\s\S]*max\(6px, calc\(4px \+ env\(safe-area-inset-top\)\)\)[\s\S]*html\.ios-app #wos_viewer \.wosv-body \{[\s\S]*max\(8px, calc\(4px \+ env\(safe-area-inset-bottom\)\)\)/, 'iOS landscape compact padding with the insets');
      app.hook.nav('home'); app.flush(5000);
      S.restore();
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timers');
      assert.strictEqual(app.consoleErrors().length, 0, 'no console errors: ' + JSON.stringify(app.consoleErrors()).slice(0, 300));
    },
  },
];
