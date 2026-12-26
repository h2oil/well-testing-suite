// prism-build/tests/help-livedata.test.js — the help of Modbus, Mini WellOS and Historian where the page needs an answer first (docs/UI-PLAN.md 6.5, tests 3 and 4).
// help-topics.test.js opens the tabs in one go; here the demo device and the store have time to answer. The buttons of the quick starts and examples are pressed as the
// help says it, the printed numbers are read from the page, and every ✓ ⚠ ✗ line that comes up must stand in the topic with what to do.
//   LDH1  Modbus: Test, live values, word order, writing, sliders
//   LDH5  a field name pressed in the help: its tab and its set of columns come first
//   LDH2  Mini WellOS: tiles, two alarms, all values, the Viewer with its help
//   LDH3  the log deadband: one stored sample every 30 minutes
//   LDH4  Historian: a day of demo data, hourly means, export and restore, retention
'use strict';
const WP = 'WPHELP', OPTS = { exact: true, viewport: { width: 1440, height: 900 }, clientWidth: 900, confirm: true };
const tick = () => new Promise((r) => setImmediate(r)), txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const pump = async (app, n, ms) => { for (let i = 0; i < n; i++) { app.flush(ms || 500); await tick(); await tick(); } };
const shown = (e) => { for (let x = e; x && x.nodeType === 1; x = x.parentNode) if ((x.style && x.style.display === 'none') || x.hidden || (x.classList && x.classList.contains('wts-pane-off'))) return false; return true; };
// every mark on the page has its line in one of the topics of the route
function marks(app, assert, route) {
  const g = app.win.WTS_help.load().guides[route], vs = [].concat(...Array.from(g.topics, (t) => Array.from(t.verdicts))), bad = [];
  app.findAll('#pgBody *').forEach((e) => { if (!shown(e) || /^(script|style|option|select|button)$/i.test(e.tagName) || e.closest('button,svg,[role="tab"]')) return; const t = txt(e); if (!/^[✓⚠✗]/.test(t) || t.length > 600 || t.length < 3 || Array.from(e.children).some((c) => txt(c) === t)) return;
    if (!vs.some((v) => v.mark === t[0] && t.toLowerCase().indexOf(String(v.match).toLowerCase()) >= 0)) bad.push(t.slice(0, 140)); });
  assert.deepStrictEqual(Array.from(new Set(bad)), [], route + ': lines without a word in the help');
}
const says = (app, assert, route, topic, words) => { const t = Array.from(app.win.WTS_help.load().guides[route].topics).filter((x) => x.id === topic)[0], s = JSON.stringify(t); words.forEach((w) => assert.ok(s.indexOf(w) >= 0, route + ':' + topic + ' does not say ' + w)); };
const press = (app, sel) => { const b = app.find(sel); if (!b) throw new Error('not on the page: ' + sel); app.click(b); app.flush(20); };
const live = (app, n) => { const r = app.findAll('#mbc_tagtable tbody tr').filter((x, i) => app.el('mbc_t_name_' + (i + 1)).value === n)[0]; return { cell: () => txt(app.find('[data-live="' + r.getAttribute('data-id') + '"]')), row: r, id: (f) => r.querySelector('[data-f="' + f + '"]').id }; };

module.exports = [
  { name: 'LDH1 Modbus: Test, live values, a wrong word order, writing and the sliders as the help says it', wp: WP, opts: OPTS, timeoutMs: 120000, async run(app, assert) {
    app.hook.nav('modbus'); app.flush(20); press(app, '#mbc_first [data-act="demo"]'); press(app, '[data-act="dev-test"]'); await pump(app, 4);
    assert.strictEqual(txt(app.find('[data-devstat]')), 'OK — 37 tags in 7 block read(s)'); says(app, assert, 'modbus', 'devices', ['OK — 37 tags in 7 block read(s)', 'about 3000 psig']); marks(app, assert, 'modbus');
    app.click('wts_t_modbus_tags'); const S = live(app, 'SEP_P'), read = async () => { app.click(S.row.isConnected ? S.row.querySelector('[data-act="tag-read"]') : live(app, 'SEP_P').row.querySelector('[data-act="tag-read"]')); await pump(app, 3); return live(app, 'SEP_P').cell(); };
    assert.match(await read(), /→ 1(49|50)\.\d psig/); app.select(app.el(S.id('order')), 'ABCD'); app.flush(20); const wrong = await read(); const n = Math.abs(+/→ (\S+)/.exec(wrong)[1]); assert.ok(n < 0.001 || n > 1e6, 'makes no sense: ' + wrong); says(app, assert, 'modbus', 'tags', ['about 150 psig', 'makes no sense']);
    app.select(app.el(S.id('order')), 'CDAB'); app.flush(20);
    press(app, '[data-act="monitor"]'); await pump(app, 4); assert.match(live(app, 'WHP').cell(), /^(3000|2999)\.\d psig$/); assert.match(txt(app.el('mbc_state')), /online/);
    app.click('wts_t_modbus_write'); press(app, '[data-act="write"]'); assert.match(txt(app.el('mbc_wmsg')), /^✗ Writes are disabled/); marks(app, assert, 'modbus');
    app.click('mbc_writes'); app.flush(20); const w = app.el('mbc_wtag_sel'); app.select(w, Array.from(w.options).filter((o) => /^SEP_P_SP/.test(o.textContent))[0].value); app.change('mbc_wval', '155'); press(app, '[data-act="write"]'); await pump(app, 3); assert.strictEqual(txt(app.el('mbc_wmsg')), '✓ Wrote 155 to SEP_P_SP.'); marks(app, assert, 'modbus');
    app.click('wts_t_modbus_sim'); app.select('mbc_s_source', 'manual'); app.flush(20); app.input('mbc_s_whp', '3520'); app.change('mbc_s_whp', '3520'); await pump(app, 4); assert.match(live(app, 'WHP').cell(), /^3520\.0 psig/); says(app, assert, 'modbus', 'sim', ['3520.0 psig', '3500']);
    const M = app.win.WTS_modbus, a = Array.from(M.station().alarms.list()).filter((x) => x.tag === 'WHP')[0]; assert.strictEqual(a.level, 'HIHI');
    app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
  } },
  { name: 'LDH2 Mini WellOS on the demo device: tiles, two alarms, all values, the Viewer and its help', wp: WP, opts: OPTS, timeoutMs: 120000, async run(app, assert) {
    const M = app.win.WTS_modbus; require('./_harness').classicPictures(app); app.storage.setItem('wts_wellos_ui', JSON.stringify({ source: 'modbus', view: '2d' })); app.hook.nav('wellos'); app.flush(600); press(app, '#wos_banner [data-act="demo"]'); await pump(app, 6);
    const k = txt(app.el('wos_kpis')); assert.match(k, /3000 psig/); assert.match(k, /5400 psig/); assert.match(k, /Water cut\s*16\.7 %/); assert.match(k, /GOR \(sep\)\s*(9,\d{3}|10,0\d\d) scf\/STB/); marks(app, assert, 'wellos');
    app.click('wts_t_wellos_all'); app.flush(300); assert.match(txt(app.el('wos_unl')), /^0 not linked/); says(app, assert, 'wellos', 'all', ['0 not linked', 'BHP_GAUGE']); assert.match(txt(app.el('wos_chips')), /BHP_GAUGE/);
    const c = M.getConfig(); c.sim.source = 'manual'; c.sim.manual = app.toWin({ whp: 3400, sep_p: 190 }); M.saveConfig(c); await pump(app, 6); app.click('wts_t_wellos_alarms'); app.flush(300);
    const card = () => txt(app.el('wos_alcard')); assert.match(card(), /2 active \/ 2 unack/); assert.match(card(), /HIHI\s*SEP_P/); assert.match(card(), /HI\s*WHP/); assert.match(txt(app.el('wts_t_wellos_alarms')), /2/); press(app, '#wos_alarms [data-act="ack"]'); app.flush(300); assert.match(card(), /2 active \/ 1 unack/); assert.strictEqual(app.el('wos_alcount').getAttribute('data-t'), '2 active, 1 not acknowledged', 'the words on the page'); says(app, assert, 'wellos', 'alarms', ['2 active, 2 not acknowledged', '2 active, 1 not acknowledged']); marks(app, assert, 'wellos');
    press(app, '#wos_root [data-act="viewer"]'); app.flush(300); const v = app.el('wos_viewer'); assert.strictEqual(v.querySelectorAll('.wosv-tile').length, 37); assert.strictEqual(v.querySelectorAll('[data-tag]')[0].getAttribute('aria-label'), 'WHP'); assert.strictEqual(app.win.WTS_help.resolve().key, 'wellos:viewer');
    ['Edit layout', 'Pause'].forEach((w) => assert.ok(txt(v).indexOf(w) >= 0, w)); press(app, '#wos_viewer [data-wosv="edit"]'); ['Add tile', 'Reset to default', 'Done', 'Size S', '◀', '▶', '⚙'].forEach((w) => assert.ok(txt(v).indexOf(w) >= 0, w)); press(app, '#wos_viewer [data-wosv="add"]'); says(app, assert, 'wellos', 'viewer', ['37 tiles', 'P201_RUNNING']);
    ['Value', 'Trend', 'Gauge / bar', 'Pair', 'Alarm list', 'Orifice gas', 'Label / text', 'Clock / status'].forEach((w) => assert.ok(txt(app.find('.wosv-pal')).indexOf(w) >= 0, w)); press(app, '#wos_viewer [data-wosv="addt"][data-type="gauge"]'); press(app, '#wos_viewer [data-wosv="set"]'); const pop = txt(app.find('.wosv-pop')); ['Title', 'Tag or value', 'Min', 'Max', 'Decimals', 'Apply'].forEach((w) => assert.ok(pop.indexOf(w) >= 0, w));
    app.win.WTS_wellosExt.viewer.close(); app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
  } },
  { name: 'LDH3 a steady tag with a log deadband is stored once in 30 minutes: 4 samples in two hours, 48 in a day', wp: WP, opts: OPTS, timeoutMs: 120000, async run(app, assert) {
    const M = app.win.WTS_modbus, H = app.win.WTS_historian, was = H.record, got = { A: 0, B: 0 }; let t = 5e6; H.record = (b) => { [].concat(b).forEach((x) => { if (x.tag in got) got[x.tag]++; }); };
    const S = M.createSlave({ unit: 1, sizes: { holding: 10 } }), tag = (o) => Object.assign({ table: 'holding', type: 'float32', order: 'ABCD', unit: 'psig', device: 'd1', address: 0 }, o);
    const st = M.createStation(app.toWin({ devices: [{ id: 'd1', name: 'PLC', transport: 'sim', pollMs: 1000, timeoutMs: 50, retries: 0 }], tags: [tag({ id: 'a', name: 'A', logDeadband: 1 }), tag({ id: 'b', name: 'B' })] }), { now: () => t, transportFor: () => M.transports.sim({ slave: S }) });
    for (let i = 0; i < 720; i++) { S.setValue('holding', 0, 'float32', 'ABCD', 850 + (i % 2 ? 0.2 : -0.2)); await st.pollNow(); t += 10000; }
    H.record = was; st.dispose(); assert.deepStrictEqual(got, { A: 4, B: 720 }); says(app, assert, 'modbus', 'logging', ['86,400', '48, one every 30 minutes']); assert.strictEqual(4 * 12, 48);
  } },
  { name: 'LDH4 Historian: a day of demo data, hourly means, out and in again, two months of retention', wp: WP, opts: OPTS, timeoutMs: 180000, async run(app, assert) {
    const H = app.win.WTS_historian, V = H._internal.V; const settle = async (n) => pump(app, n || 40, 60);
    app.hook.nav('historian'); await settle(); app.click('wts_t_historian_storage'); app.click('hist_demohist_btn'); await settle(120);
    assert.match(txt(app.el('hist_set_msg')), /^✓ Added 34,564 demo samples/); assert.match(txt(app.el('hist_say')), /34,564 samples · 4 tags/); marks(app, assert, 'historian');
    app.click('wts_t_historian_trend'); app.click(app.find('#hist_bar .wts-seg [data-v="24h"]')); await settle(60); assert.match(txt(app.el('hist_trend_info')), /twa per 2 min$/); const lg = txt(app.el('hist_legend')); ['DEMO.WHP', 'DEMO.PSEP', 'dashed = stale', 'red ticks', 'band = min'].forEach((w) => assert.ok(lg.indexOf(w) >= 0, w)); says(app, assert, 'historian', 'trend', ['34,564 samples', 'twa per 2 min']); marks(app, assert, 'historian');
    app.click('wts_t_historian_table'); app.select('hist_f_tmode', 'twa'); app.select('hist_f_tbucket', '3600000'); await settle(60); const rows = app.findAll('#hist_table_wrap tbody tr'); assert.ok(rows.length === 24 || rows.length === 25, rows.length + ' rows');
    const heads = app.findAll('#hist_table_wrap th').map(txt), c = heads.findIndex((h) => /DEMO\.WHP/.test(h)); rows.slice(1, -1).forEach((r) => assert.near(parseFloat(txt(r.children[c]).replace(/,/g, '')), 2850, 1, 'whole hour')); marks(app, assert, 'historian');
    const d = V.data && Array.from(V.data.series).filter((s) => s.tag === 'DEMO.WHP')[0], lo = Math.min(...Array.from(d.min).filter((x) => x != null)), hi = Math.max(...Array.from(d.max).filter((x) => x != null)); assert.ok(lo > 2780 && lo < 2795 && hi > 2905 && hi < 2917, lo + ' … ' + hi);
    app.click('wts_t_historian_restore'); const n = app.downloads.length; app.click('hist_import_btn'); assert.match(txt(app.el('hist_io_res')), /^✗ Choose a file/); marks(app, assert, 'historian'); app.click('hist_export_btn'); await settle(80); assert.match(txt(app.el('hist_io_res')), /^✓ Exported [\d,]+ rows to historian-/); marks(app, assert, 'historian');
    const dl = app.downloads[n]; assert.match(dl.filename, /^historian-\d{8}-\d{4}\.csv$/); const text = dl.content; assert.ok(/^\uFEFF?time_utc,epoch_ms,tag,value,quality,unit/.test(text), String(text).slice(0, 60)); const r = await (async () => { const p = H.importFile({ name: 'back.csv', text: () => Promise.resolve(text), arrayBuffer: () => Promise.resolve(Buffer.from(text)) }, { mode: 'merge', dup: 'skip' }); for (let i = 0; i < 400; i++) { app.flush(20); await tick(); } return p; })(); assert.strictEqual(r.inserted, 0); assert.ok(r.skipped > 34000); says(app, assert, 'historian', 'restore', ['0 new samples']);
    app.click('wts_t_historian_storage'); const e = app.el('hist_f_days'); e.value = '60'; e.dispatchEvent(new app.win.Event('input', { bubbles: true })); assert.match(txt(app.el('hist_wait')), /Not applied yet/); app.click('hist_ret_btn'); await settle(60); assert.match(txt(app.el('hist_set_msg')), /^✓ Retention saved/); assert.match(txt(app.el('hist_summary')), /60 days; raw kept 7 days, then 1-min rollups/); says(app, assert, 'historian', 'storage', ['60 days; raw kept 7 days, then 1-min rollups', '7.5 hours']); marks(app, assert, 'historian');
    app.click('hist_purge_btn'); marks(app, assert, 'historian'); e.value = '1.5'; e.dispatchEvent(new app.win.Event('input', { bubbles: true })); app.click('hist_ret_btn'); await settle(20); assert.match(txt(app.el('hist_set_msg')), /^✗/); marks(app, assert, 'historian');
    assert.near(1e6 / 37 / 3600, 7.5, 0.02); app.hook.nav('home'); app.flush(8000);
  } },
  { name: 'LDH5 a field name pressed in the help brings the tab and the columns of the field', wp: WP, opts: OPTS, run(app, assert) {
    app.hook.nav('modbus'); app.flush(20); press(app, '#mbc_first [data-act="demo"]'); const D = app.win.WTS_help.dock, off = (id) => !!app.el(id).closest('.mb-off'), tab = () => app.find('#mbc_bar [aria-selected="true"]').getAttribute('data-wts-tab');
    [['tags', 'mbc_t_scale_mode_1', 'tags'], ['alarms', 'mbc_t_alarm_hi_1', 'alarms'], ['devices', 'mbc_d_pollMs_1', 'devices'], ['logging', 'mbc_t_log_1', 'logging'], ['tags', 'mbc_t_address_1', 'tags'], ['devices', 'mbc_d_unit_1', 'devices']].forEach(([topic, id, want]) => {
      assert.ok(D.open('modbus:' + topic)); app.flush(20); app.click(app.find('#help_dock [data-help-field="' + id + '"]')); app.flush(20); assert.strictEqual(tab(), want, id); assert.strictEqual(off(id), false, id + ' is in sight'); });
    assert.strictEqual(app.find('#mbc_devset [aria-checked="true"], #mbc_devset [aria-pressed="true"], #mbc_devset .on').textContent, 'Connection'); D.close(); app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
  } }
];
