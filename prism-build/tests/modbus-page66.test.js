// prism-build/tests/modbus-page66.test.js — the Modbus page in one bar and seven panes (release 6.6, docs/UI-PLAN.md 5.4).
//   MP1  first visit: three ways to start; nothing connects by opening the page or a tab; the state menu only while something runs
//   MP2  one table, sets of columns: a cell out of sight is inert, no field exists twice, the report reads all of them from every tab
//   MP3  a value a field does not take is refused with its limits; an emptied field gets its default back; the row under the cursor stays
//   MP4  a deleted tag, a cleared configuration and a demo in its place come back with Undo
//   MP5  Mini WellOS → shows the Modbus data only when live values run here
'use strict';
const OPTS = { exact: true, viewport: { width: 1440, height: 900 }, clientWidth: 900, confirm: true };
const open = (app) => { app.hook.nav('modbus'); app.flush(10); return app.win.WTS_modbus.page.controller(); };
const demo = (app) => { const C = open(app); app.click(app.find('#mbc_first [data-act="demo"]')); return C; };
const tab = (app) => app.find('#mbc_bar [aria-selected="true"]').getAttribute('data-wts-tab');
const txt = (app, s) => String((app.find(s) || {}).textContent || '').replace(/\s+/g, ' ').trim();
const model = (app) => JSON.stringify(app.win.WTS_reportModel.page()).replace(/"(generated|at|date|savedAt)":"[^"]*"/g, '');
const field = (app, k, f, n) => app.findAll('#mbc_root [data-k="' + k + '"][data-f="' + f + '"]')[n || 0];
const undo = (app) => { const b = Array.from(app.document.querySelectorAll('.wts-msg button')).find((x) => x.textContent === 'Undo'); if (!b) throw new Error('no Undo'); app.click(b); };
module.exports = [
  {
    name: 'MP1 first visit: three ways to start; opening the page or a tab connects nothing', wp: 'WPV66', opts: OPTS,
    run(app, assert) {
      const C = open(app), M = app.win.WTS_modbus;
      assert.deepStrictEqual(app.findAll('#mbc_first button b').map((b) => b.textContent), ['Template', 'Another device', 'Demo device']);
      assert.strictEqual(app.find('#mbc_first').hidden, false);
      app.click(app.find('#mbc_first [data-act="demo"]'));
      assert.strictEqual(app.find('#mbc_first').hidden, true);
      for (const t of ['devices', 'tags', 'alarms', 'logging', 'write', 'sim', 'bridge']) { app.click('wts_t_modbus_' + t); app.flush(3000); assert.strictEqual(tab(app), t); assert.strictEqual(M.station(), null, t + ': nothing polls'); }
      assert.strictEqual(C.monitoring(), false); assert.strictEqual(app.find('#mbc_state_m').style.display, 'none');
      app.click(app.find('[data-act="monitor"]')); app.flush(1500);
      assert.strictEqual(C.monitoring(), true); assert.strictEqual(app.find('#mbc_state_m').style.display, ''); assert.match(txt(app, '#mbc_go'), /Stop/);
      app.click('mbc_state'); assert.ok(app.findAll('#mbc_state_m .wts-row').some((r) => /Pause polling/.test(r.textContent)));
      app.click(app.find('[data-act="monitor"]')); app.hook.nav('home'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'MP2 one table, sets of columns: no field twice, cells out of sight are inert, the report is the same from every tab', wp: 'WPV66', opts: OPTS,
    run(app, assert) {
      demo(app);
      const heads = () => app.findAll('#mbc_tagtable th').filter((h) => !h.classList.contains('mb-off')).map((h) => h.textContent);
      app.click('wts_t_modbus_tags'); assert.deepStrictEqual(heads(), ['Tag', 'Register table', 'Address', 'Data type', 'Units', 'Link to app variable', 'Live value', '']);
      app.click(app.find('#mbc_taghalf [data-v="fmt"]')); assert.deepStrictEqual(heads(), ['Tag', 'Word order', 'Scaling', 'Raw min / max · gain', 'Eng min / max · offset', 'Live value', '']);
      app.click('wts_t_modbus_alarms'); assert.deepStrictEqual(heads(), ['Tag', 'LOLO', 'LO', 'HI', 'HIHI', 'Deadband', 'Flat-line (s) · band', 'Live value']);
      app.click('wts_t_modbus_logging'); assert.deepStrictEqual(heads(), ['Tag', 'Log', 'Log deadband', 'Log min (ms)', 'Gas base', 'Description', 'Live value']);
      app.findAll('#mbc_tagtable .mb-off').forEach((c) => assert.ok(c.hasAttribute('inert') && c.getAttribute('aria-hidden') === 'true'));
      const keys = app.findAll('#mbc_root [data-k="tag"], #mbc_root [data-k="dev"]').map((e) => e.getAttribute('data-id') + e.getAttribute('data-f')); assert.strictEqual(new Set(keys).size, keys.length);
      const m0 = model(app); assert.ok(/Poll \(ms\)/.test(m0) && /HIHI/.test(m0) && /Gas base/.test(m0));
      for (const t of ['devices', 'tags', 'write', 'bridge']) { app.click('wts_t_modbus_' + t); assert.strictEqual(model(app), m0, t); }
    },
  },
  {
    name: 'MP3 a value out of the limits is refused in words; an emptied field shows its default; the row under the cursor stays', wp: 'WPV66', opts: OPTS,
    run(app, assert) {
      const C = demo(app), e = field(app, 'dev', 'pollMs'), was = e.value;
      app.change(e, '5'); assert.strictEqual(field(app, 'dev', 'pollMs').value, was); assert.strictEqual(C.config().devices[0].pollMs, +was);
      app.change(e, '2500'); assert.strictEqual(field(app, 'dev', 'pollMs'), e, 'the row is not written again'); assert.strictEqual(C.config().devices[0].pollMs, 2500);
      app.change(e, ''); assert.strictEqual(e.value, '1000', 'the default stands in the field');
      app.click('wts_t_modbus_alarms'); const d = field(app, 'tag', 'deadband', 2), d0 = C.config().tags[2].deadband; app.change(d, '-3'); assert.strictEqual(d.value, String(d0)); assert.strictEqual(C.config().tags[2].deadband, d0);
      const t = C.config().tags.findIndex((x) => x.type !== 'bool'), id = C.config().tags[t].id, f = (n) => app.findAll('[data-f="alarm.' + n + '"]').find((x) => x.getAttribute('data-id') === id);
      app.change(f('hi'), '10'); app.change(f('hihi'), '5'); assert.match(txt(app, '#mbc_tagerr'), /LOLO ≤ LO < HI ≤ HIHI/); assert.match(app.find('#wts_t_modbus_alarms').textContent, /⚠/); assert.ok(!/⚠/.test(app.find('#wts_t_modbus_tags').textContent), 'the mark stands on the tab with the limits');
      app.change(f('hihi'), ''); assert.strictEqual(txt(app, '#mbc_tagerr'), ''); assert.strictEqual(C.config().tags[t].alarm.hihi, null);
    },
  },
  {
    name: 'MP4 a deleted tag, a cleared configuration and a demo in its place come back with Undo', wp: 'WPV66', opts: OPTS,
    run(app, assert) {
      const C = demo(app), key = () => app.storage.getItem('wts_modbus_config'), full = key();
      app.click('wts_t_modbus_tags'); const n = C.config().tags.length, first = C.config().tags[0].name;
      app.click(app.find('[data-act="tag-del"]')); assert.strictEqual(C.config().tags.length, n - 1); assert.ok(txt(app, '.wts-msg').indexOf(first + ' deleted') === 0);
      undo(app); assert.strictEqual(key(), full);
      app.click('mbc_more'); app.click(app.find('#mbc_bar [data-act="clear"]')); assert.strictEqual(C.config().devices.length, 0); assert.strictEqual(app.find('#mbc_first').hidden, false);
      undo(app); assert.strictEqual(key(), full);
      app.change(field(app, 'dev', 'name'), 'My PLC'); const mine = key();
      app.click('mbc_add'); app.click(app.find('#mbc_bar .wts-row[data-act="demo"]')); assert.notStrictEqual(key(), mine); undo(app); assert.strictEqual(key(), mine);
    },
  },
  {
    name: 'MP5 Mini WellOS → shows the Modbus data only when live values run here', wp: 'WPV66', opts: OPTS,
    run(app, assert) {
      const src = () => (JSON.parse(app.storage.getItem('wts_wellos_ui') || '{}') || {}).source;
      demo(app); app.click('mbc_wellos'); app.flush(10); assert.notStrictEqual(src(), 'modbus'); assert.strictEqual(app.win.WTS_modbus.station(), null, 'nothing reads by going there');
      open(app); app.click(app.find('[data-act="monitor"]')); app.flush(600); app.click('mbc_wellos'); app.flush(10); assert.strictEqual(src(), 'modbus');
      app.hook.nav('home'); app.flush(5000);
    },
  },
];
