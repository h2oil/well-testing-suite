// prism-build/tests/live-repair66.test.js — repairs of the live data pages after the check of release 6.6 (docs/UI-PLAN.md 5.4 and 5.6 faults a to j).
//   LR1  Modbus: Undo of a deleted row leaves later entries alone; Undo of a whole configuration ends with the next entry
//   LR2  Modbus: a second Demo device or Clear does not take the Undo of the first one away
//   LR3  Modbus: green lines go with the next change and when live values start; a file without devices and tags is refused
//   LR4  Modbus: the unit stands beside the limits and can be typed; marks on the tab with the wrong field; the search box knows the columns
//   LR5  Mini WellOS: clearing the log or starting a new one asks; the log belongs to its well
//   LR6  Mini WellOS: lines of the linked readings, a choice stays; the number beside a line is the one of the tile
//   LR7  Mini WellOS: tile of the wellhead temperature, unlinked tags and calculated values, one heading per group, Send to PRiSM in its card, Check bridge
//   LR9  Mini WellOS: no drawing of levels where none is linked
//   LR8  Historian: the state stands behind the name; nothing recorded = no line; the first press marks the number
'use strict';
const OPTS = { exact: true, viewport: { width: 1440, height: 900 }, clientWidth: 900, confirm: true };
const tick = () => new Promise((r) => setImmediate(r));
const pump = async (app, n) => { for (let i = 0; i < n; i++) { app.flush(1000); await tick(); await tick(); } };
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const open = (app) => { app.hook.nav('modbus'); app.flush(10); return app.win.WTS_modbus.page.controller(); };
const add = (app, act) => { app.click('mbc_add'); app.click(app.find('#mbc_bar .wts-row[data-act="' + act + '"]')); };
const offer = (app) => Array.from(app.document.querySelectorAll('.wts-msg button')).find((x) => x.textContent === 'Undo');
const field = (app, f, id) => app.findAll('#mbc_root [data-k="tag"][data-f="' + f + '"]').find((e) => e.getAttribute('data-id') === id);
const own = (app) => { const L = app.win.WTS_liveSpread, r = L.apply({ mode: 'new', template: 'surgeTank', host: '192.168.1.210' }); if (!r.ok) throw new Error(r.errors.join()); return open(app); };
const names = (C) => C.config().tags.map((t) => t.name).join();
module.exports = [
  {
    name: 'LR1 Modbus: Undo of a deleted row keeps what was entered after it; a second deleted row joins it', wp: 'WPV66', opts: OPTS,
    run(app, assert) {
      const C = own(app), all = names(C), id = (n) => C.config().tags.find((t) => t.name === n).id; app.click('wts_t_modbus_tags');
      const first = C.config().tags[0].id; app.click(app.find('[data-act="tag-del"][data-id="' + id('ANNP') + '"]')); app.click(app.find('[data-act="tag-del"][data-id="' + id('STP') + '"]'));
      app.click('wts_t_modbus_alarms'); app.change(field(app, 'alarm.hi', first), '4321'); app.click('wts_t_modbus_devices'); app.click(app.find('#mbc_devhead [data-act="dev-add"]'));
      assert.ok(offer(app), 'still offered'); app.click(offer(app));
      assert.strictEqual(names(C), all, 'both rows at their places'); assert.strictEqual(C.config().tags.find((t) => t.id === first).alarm.hi, 4321); assert.strictEqual(C.config().devices.length, 2, 'the new device stays');
      app.click('mbc_more'); app.click(app.find('#mbc_bar [data-act="clear"]')); assert.ok(offer(app)); app.click(app.find('#mbc_first [data-act="dev-add"]')); assert.ok(!offer(app), 'the offer of a whole configuration ends with the next entry');
    },
  },
  {
    name: 'LR2 Modbus: a second Demo device or a Clear after it keeps the way back to the own set-up', wp: 'WPV66', opts: OPTS,
    run(app, assert) {
      const C = own(app), all = names(C); add(app, 'demo'); assert.strictEqual(C.config().tags.length, 37); assert.strictEqual(txt(app.el('mbc_imsg')), '', 'one message, the one with Undo');
      add(app, 'demo'); assert.strictEqual(C.config().tags.length, 37); app.click(offer(app)); assert.strictEqual(names(C), all);
      add(app, 'demo'); app.click('mbc_more'); app.click(app.find('#mbc_bar [data-act="clear"]')); app.click(offer(app)); assert.strictEqual(names(C), all, 'demo, then clear, then Undo');
    },
  },
  {
    name: 'LR3 Modbus: the green lines go when they are no longer true; a file without devices and tags is refused', wp: 'WPV66', opts: OPTS,
    run(app, assert) {
      const C = open(app); app.click(app.find('#mbc_first [data-act="demo"]')); const o0 = app.findAll('[data-k="dev"][data-f="transport"]')[0].options[0]; assert.strictEqual(o0.getAttribute('label'), 'Demo device (built-in simulator)'); assert.strictEqual(o0.textContent, 'Built-in simulator (virtual slave)', 'the word of the report'); assert.match(txt(app.el('mbc_imsg')), /Press ▶ Start live values/);
      app.click(app.find('[data-act="monitor"]')); app.flush(1500); assert.strictEqual(txt(app.el('mbc_imsg')), ''); app.click(app.find('[data-act="monitor"]'));
      assert.ok(C.openTemplate()); app.select(app.find('#mbc_tpl [data-f="transport"]'), 'sim'); app.win.confirm = () => true; app.click(app.find('#mbc_tpl [data-act="tpl-apply"]')); assert.match(txt(app.el('mbc_tplline')), /tags added/);
      app.change(app.findAll('[data-k="dev"][data-f="name"]')[0], 'Skid'); assert.strictEqual(txt(app.el('mbc_tplline')), ''); app.click('mbc_more'); assert.ok(app.find('#mbc_bar [data-act="tpl-undo"]'), 'Undo the template under More');
      const was = app.storage.getItem('wts_modbus_config'); ['{"format":"wts-project","keys":{"a":1}}', '[]', '5', '{"devices":[],"tags":[]}'].forEach((s) => { const r = C.importText(s, 'imp-json'); assert.strictEqual(r.ok, false, s); assert.match(txt(app.el('mbc_imsg')), /holds no Modbus devices or tags/); });
      assert.strictEqual(app.storage.getItem('wts_modbus_config'), was, 'the set-up stays');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'LR4 Modbus: the unit beside the limits, typed units, marks on the right tab, columns in the search box', wp: 'WPV66', opts: OPTS,
    run(app, assert) {
      const C = own(app), T = C.config().tags, whp = T.find((t) => t.name === 'WHP'), wht = T.find((t) => t.name === 'WHT'); app.click('wts_t_modbus_alarms');
      const u = (id) => txt(app.find('[data-u="' + id + '"]')); assert.strictEqual(u(whp.id), 'psig'); assert.strictEqual(u(wht.id), wht.unit); assert.ok(app.find('[data-u="' + whp.id + '"]').classList.contains('rp-skip'));
      const hi = field(app, 'alarm.hi', whp.id); assert.strictEqual(hi.getAttribute('data-wts-entry'), 'pressureG|psig');
      app.click('wts_t_modbus_tags'); app.change(field(app, 'unit', whp.id), 'barg'); assert.strictEqual(u(whp.id), 'barg');
      const g = field(app, 'gasBase', whp.id); app.select(g, g.options[1].value); const mark = (t) => /⚠/.test(app.el('wts_t_modbus_' + t).textContent); assert.deepStrictEqual(['tags', 'alarms', 'logging'].map(mark), [false, false, true]);
      app.click(app.find('#mbc_tagerr [data-act="goto-tag"]')); assert.strictEqual(app.find('#mbc_bar [aria-selected="true"]').getAttribute('data-wts-tab'), 'logging');
      const F = app.win.WTS_calcRegistry.modbus.find(), n = F.map((x) => x.names[0]); ['Deadband', 'Unit id', 'HI', 'Gas base', 'Word order', 'Poll (ms)'].forEach((w) => assert.strictEqual(n.filter((x) => x === w).length, 1, w));
      app.click('wts_t_modbus_devices'); F.find((x) => x.names[0] === 'Deadband').run(); assert.strictEqual(app.find('#mbc_bar [aria-selected="true"]').getAttribute('data-wts-tab'), 'alarms');
      F.find((x) => x.names[0] === 'Word order').run(); assert.strictEqual(app.el('mbc_tags').getAttribute('data-half'), 'fmt');
    },
  },
  {
    name: 'LR5 Mini WellOS: Clear and a new Start ask before rows go; every well has its own log', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      const W = app.win.WTS_wells, c0 = () => app.win.WTS_modbus.wellos.controller(), act = (a) => app.click(app.find('#wos_log [data-act="' + a + '"]')); app.hook.nav('wellos'); app.flush(1200); app.click('wts_t_wellos_logging');
      act('logstart'); await pump(app, 3); act('logclear'); assert.ok(c0().logger.rows.length > 2, 'the first press asks'); assert.match(txt(app.find('[data-act="logclear"]')), /Press again to clear \d+ rows/); await pump(app, 1); act('logclear'); assert.strictEqual(c0().logger.rows.length <= 1, true, 'the second one clears, also while rows come in');
      await pump(app, 2); act('logstop'); const n = c0().logger.rows.length; assert.ok(n > 1); act('logstart'); assert.strictEqual(c0().logger.rows.length, n); assert.match(txt(app.find('[data-act="logstart"]')), new RegExp('start new: ' + n + ' rows go'));
      const w1 = W.active(), b = W.create('Well B'), idB = (b && b.id) || b; app.flush(500); if (W.active() !== idB) W.switchTo(idB); app.flush(1500); if (!app.find('#wos_log')) { app.hook.nav('wellos'); app.flush(1200); }
      assert.strictEqual(c0().logger.rows.length, 0, 'an empty log for the other well'); app.click('wts_t_wellos_logging'); act('logstart'); await pump(app, 2); act('logstop'); act('logcsv'); assert.match(app.downloads[app.downloads.length - 1].filename, /^wellos-log-Well-B-\d/);
      W.switchTo(w1.id || w1); app.flush(1500); assert.strictEqual(c0().logger.rows.length, n, 'the log of the first well is still there');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'LR6 Mini WellOS: the lines are the linked readings until somebody chooses; the number beside a line is that of the tile', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      require('./_harness').classicPictures(app); const M = app.win.WTS_modbus, L = app.win.WTS_liveSpread, b = L.build(M.defaultConfig(), { template: 'surgeTank' }), S = M.createSlave({ unit: 1, sizes: { holding: 32 } }), V = { WHP: 848.6, WHT: 61, STP: 149.6, STT: 30, STD: 45, ANNP: 150 }; let mute = false;
      const set = (n, v) => { const c = M.getConfig(), t = c.tags.find((x) => x.name === n); S.setValue('holding', M.protocolAddress(t.address, 'holding', c.base), 'float32', 'CDAB', v); }; b.config.devices.forEach((d) => { d.transport = 'sim'; }); const o0 = M.transports.sim; M.transports.sim = (o) => o0(Object.assign({}, o, { slave: S })); M.saveConfig(b.config); Object.keys(V).forEach((n) => set(n, V[n]));
      app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: '2d', trend: ['whp', 'sep_p', 'gas_rate', 'oil_rate'] })); app.hook.nav('wellos'); app.flush(600); await pump(app, 4); const c = app.win.WTS_modbus.wellos.controller();
      assert.ok(app.el('wos_alcard').classList.contains('is-one'), 'Acknowledge all from two alarms on');
      assert.deepStrictEqual(Array.from(c.lines()), ['whp', 'surge_p', 'surge_t', 'surge_dp', 'ann_p', 'wht'], 'the first lines of 6.5 were stored, but nobody chose them');
      L.orifice.save({ bore_in: 1, pipeId_in: 2.067, sg: 0.65 }); await pump(app, 3); assert.strictEqual(c.lines()[1], 'tank_gas', 'the rate of the orifice in the order of the tiles'); assert.ok(c.series('tank_gas', 0).v.length > 0);
      const seen = () => { app.canvasLog('wos_trend').length = 0; app.flush(1100); return app.canvasTexts('wos_trend').join('|'); }; app.click('wts_t_wellos_trends'); assert.match(seen(), /Tank gas\|[\d,]+ scf\/d/); assert.match(seen(), /Wellhead pressure\|848\.6 psig/);
      set('WHP', NaN); await pump(app, 3); assert.match(seen(), /Wellhead pressure\|—/, 'no valid reading: a dash as in the tile'); assert.ok(!mute);
      const box = app.find('[data-trend="ann_p"]'); assert.strictEqual(box.checked, true, 'the ticks show what is drawn'); box.checked = false; box.dispatchEvent(new app.win.Event('change', { bubbles: true })); assert.strictEqual(c.ui().picked, true); assert.ok(c.lines().indexOf('ann_p') < 0 && c.lines().length > 3);
      app.hook.nav('home'); app.flush(500); app.hook.nav('wellos'); app.flush(600); assert.ok(app.win.WTS_modbus.wellos.controller().lines().indexOf('ann_p') < 0, 'a choice stays'); M.transports.sim = o0; app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'LR7 Mini WellOS: WHT tile, readings without a place, one heading per group, Send to PRiSM, Check bridge', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      const M = app.win.WTS_modbus, cfg = M.demoConfig(); cfg.tags[0].link = ''; M.saveConfig(cfg); require('./_harness').classicPictures(app); app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: '2d' })); app.hook.nav('wellos'); app.flush(600); await pump(app, 5);
      const tiles = app.findAll('#wos_kpis .kpi-l').map(txt); assert.strictEqual(tiles[1], 'Wellhead temperature'); assert.ok(app.findAll('#wos_kpis .kpi')[1].classList.contains('rp-skip'), 'the report has it among the live variables, as before');
      const heads = app.findAll('#wos_chips .wos-grp').map(txt); assert.strictEqual(new Set(heads).size, heads.length, heads.join()); assert.ok(heads.includes('Tags without a link')); assert.ok(app.findAll('#wos_chips .rp-skip .l').map(txt).includes(cfg.tags[0].name));
      assert.match(app.el('wos_alcount').getAttribute('data-t'), /^\d+ active, \d+ not acknowledged$/); assert.match(txt(app.el('wos_alcount')), /^\d+ active \/ \d+ unack$/, 'the line of the report');
      app.click('wts_t_wellos_logging'); app.select('wos_prism_var', 'sep_p'); app.click(app.find('[data-act="sendpr"]')); app.flush(300); assert.ok(app.win.PRiSM_dataset && /Separator pressure/.test(app.win.PRiSM_dataset.name), 'the pressure of the list');
      const c2 = M.getConfig(); c2.devices[0].transport = 'ws'; c2.devices[0].host = '192.168.1.10'; app.win.WebSocket = function () { const s = this; app.win.setTimeout(() => { if (s.onerror) s.onerror({}); }, 5); s.close = () => {}; s.send = () => {}; }; M.saveConfig(c2); app.hook.nav('wellos'); app.flush(600); await pump(app, 8);
      const b = app.find('#wos_alarms [data-act="bridge"]'); assert.ok(b, txt(app.el('wos_alarms'))); app.click(b); app.flush(300); assert.strictEqual(app.find('#mbc_bar [aria-selected="true"]').getAttribute('data-wts-tab'), 'devices');
      app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'LR9 Mini WellOS: the drawing of the levels under All values stands only where a level is linked', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      const M = app.win.WTS_modbus, none = M.demoConfig(), pane = async (cfg) => { cfg.devices.forEach((d) => { d.transport = 'sim'; }); M.saveConfig(cfg); app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: '2d' })); app.hook.nav('wellos'); app.flush(600); await pump(app, 3); const p = app.el('wos_lvbox').getAttribute('data-wts-pane'); app.hook.nav('home'); app.flush(500); return p; };
      none.tags.forEach((t) => { if (/_lvl/.test(t.link || '')) t.link = ''; }); assert.strictEqual(await pane(none), 'none'); assert.strictEqual(await pane(M.demoConfig()), 'all'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'LR8 Historian: state behind the name, no lines without samples, the first press marks the number', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      const H = app.win.WTS_historian, T0 = Date.UTC(2026, 10, 2, 9, 0, 0), settle = async () => { for (let i = 0; i < 40; i++) { app.flush(50); await Promise.resolve(); await tick(); } }; app.win.Date.now = () => T0;
      const row = (tag, v, k) => ({ tag, v, unit: 'psig', device: 'modbus-1', t: T0 - 60000 * k, q: 'good' }); H.record([row('WHP', 848, 1), row('STP', 145, 2)]); await H.flush(); app.hook.nav('historian'); await settle();
      assert.deepStrictEqual(app.findAll('#hist_tags_seen th').map(txt), ['Tag', 'Status', 'Quality', 'Last value', 'Last sample', 'Samples']); assert.ok(app.el('hist_tags_seen').classList.contains('rp-skip')); assert.deepStrictEqual(app.findAll('#hist_tags_table th').map(txt), ['Tag', 'Device', 'Unit', 'Samples', 'Last sample', 'Last value', 'Quality', 'Status'], 'the report as before');
      assert.ok(app.el('hist_root').__wtsMark, 'the first press marks a number'); const V = H._internal.V; assert.deepStrictEqual(Array.from(V.tags), ['WHP', 'STP']);
      app.click('wts_t_historian_storage'); const d = app.el('hist_f_days'); d.value = '99999'; app.click('hist_ret_btn'); await settle(); assert.match(txt(app.el('hist_set_msg')), /Keep data for/);
      app.click('hist_clear_btn'); await settle(); await app.win.calcHistorian(); await settle(); assert.match(txt(app.el('hist_tags_btn')), /^Tags 0 of 0/); assert.strictEqual(txt(app.el('hist_legend')), '');
      H.record([row('WHP', 850, 1), row('STP', 146, 1)]); await H.flush(); await app.win.calcHistorian(); await settle(); assert.deepStrictEqual(Array.from(V.tags), ['WHP', 'STP'], 'the first choice comes back with the first samples');
    },
  },
];
