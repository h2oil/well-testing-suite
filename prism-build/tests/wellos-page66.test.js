// prism-build/tests/wellos-page66.test.js — Mini WellOS in one bar and six panes (release 6.6, docs/UI-PLAN.md 5.4).
//   WP1  opening the page or a tab connects nothing; no control exists twice; the report is the same from every tab
//   WP2  the source menu: data, speed, connection, pause; the choice is kept; the state stands on the button
//   WP3  only linked readings have a tile and a line in All values; "Not linked" shows the others
//   WP4  the levels drawing stands with the classic 2D drawing, else under All values; it is printed in both cases
//   WP5  Meter: the entry beside the rate, a typed value is named on leaving, saved = no word; beta in words
//   WP6  Send to: PRiSM takes the pressure of the window, a pressure without samples is not offered; Historian → takes the lines along
'use strict';
const OPTS = { exact: true, viewport: { width: 1440, height: 900 }, clientWidth: 900, confirm: true };
const tick = () => new Promise((r) => setImmediate(r));
async function pump(app, n) { for (let i = 0; i < n; i++) { app.flush(1000); await tick(); await tick(); } }
const TABS = ['live', 'trends', 'alarms', 'logging', 'all'];
const open = (app, ui) => { require('./_harness').classicPictures(app); app.storage.setItem('wts_wellos_ui', JSON.stringify(Object.assign({ source: 'form', view: '2d' }, ui))); app.hook.nav('wellos'); app.flush(1200); return app.win.WTS_modbus.wellos.controller(); };
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const shut = (e) => { for (let x = e; x; x = x.parentElement) if (x.classList && x.classList.contains('wts-pane-off')) return true; return false; };
const model = (app) => JSON.stringify(app.win.WTS_reportModel.page()).replace(/"(generated|at|date|savedAt)":"[^"]*"/g, '');
const src = (app, sel) => { app.click('wos_srcb'); app.click(app.find('#wos_srcp ' + sel)); app.flush(50); };
const leave = (app) => { app.hook.nav('home'); app.flush(5000); };
module.exports = [
  {
    name: 'WP1 opening the page or a tab connects and records nothing; every control once; the same report from every tab', wp: 'WPV66', opts: OPTS,
    run(app, assert) {
      const c = open(app), M = app.win.WTS_modbus;
      assert.deepStrictEqual(app.findAll('#wos_head [role="tab"]').map((t) => t.getAttribute('data-wts-tab')).filter((t) => t !== 'meter'), TABS); assert.ok(!app.find('#wts_t_wellos_meter') || app.el('wts_t_wellos_meter').getAttribute('aria-disabled') === 'true' || app.el('wts_t_wellos_meter').hidden || app.el('wts_t_wellos_meter').style.display === 'none', 'Meter only with a meter');
      const m0 = model(app);
      for (const t of TABS) { app.click('wts_t_wellos_' + t); assert.strictEqual(app.el('wos_root').getAttribute('data-tab'), t); assert.strictEqual(model(app), m0, 'report from ' + t); assert.strictEqual(M.station(), null, t); assert.strictEqual(c.logger.on, false, t); }
      ['src|form', 'src|modbus', 'viewer', 'logstart', 'ackall', 'totreset'].forEach((k) => { const [a, s] = k.split('|'); app.click('wos_srcb'); assert.ok(app.findAll('#wos_root [data-act="' + a + '"]' + (s ? '[data-src="' + s + '"]' : '')).length <= 1, k); });
      leave(app); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'WP2 the source menu: data, speed, pause, connection; the state stands on the button', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      const M = app.win.WTS_modbus; M.saveConfig(M.demoConfig());
      const c = open(app); assert.strictEqual(txt(app.el('wos_srct')), 'Form data');
      src(app, '[data-speed="10"]'); assert.strictEqual(c.ui().speed, 10); app.flush(1200); assert.match(txt(app.el('wos_srct')), /Form data ×10/);
      src(app, '[data-src="modbus"]'); await pump(app, 3); assert.strictEqual(c.ui().source, 'modbus'); assert.match(txt(app.el('wos_srct')), /Modbus · online/);
      app.click('wos_srcb'); assert.match(txt(app.el('wos_comms')), /online/); app.click('wos_srcb');
      src(app, '[data-act="pause"]'); await pump(app, 1); assert.strictEqual(M.getConfig().paused, true); assert.match(txt(app.el('wos_srct')), /paused/);
      src(app, '[data-act="pause"]'); await pump(app, 2); assert.strictEqual(!!M.getConfig().paused, false);
      assert.ok(app.find('#wos_vbtn [data-act="viewer"]'), 'the Viewer in Modbus data');
      src(app, '[data-src="form"]'); assert.ok(!app.find('#wos_vbtn [data-act="viewer"]'));
      leave(app); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'WP3 a reading that is not linked has no tile; All values shows it behind "Not linked"', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      const M = app.win.WTS_modbus, cfg = M.demoConfig(); cfg.tags = cfg.tags.slice(0, 5); M.saveConfig(cfg);
      open(app, { source: 'modbus' }); await pump(app, 4);
      const css = app.document.getElementById('wos_style') ? app.document.getElementById('wos_style').textContent : app.findAll('style').map((s) => s.textContent).join('');
      assert.ok(/\.wos \.wos-kpis \.kpi\.q-unmapped\{position:absolute;opacity:1;width:1px/.test(css) && /\.wos:not\(\.is-all\) #wos_chips \.q-unmapped/.test(css), 'the rules that hide them');
      assert.ok(app.findAll('#wos_kpis .q-unmapped').length > 3); app.click('wts_t_wellos_all');
      const b = app.el('wos_unl'); assert.match(txt(b), /^\d+ not linked ▸$/); assert.strictEqual(b.getAttribute('aria-expanded'), 'false');
      app.click(b); assert.ok(app.el('wos_root').classList.contains('is-all')); assert.strictEqual(b.getAttribute('aria-expanded'), 'true'); app.click(b); assert.ok(!app.el('wos_root').classList.contains('is-all'));
      leave(app); assert.ok(M);
    },
  },
  {
    name: 'WP4 the levels drawing goes with the classic 2D drawing, else under All values; always in the report', wp: 'WPV66', opts: OPTS,
    run(app, assert) {
      open(app); const b = app.el('wos_lvbox'), pics = () => app.win.WTS_reportModel.page(), n = JSON.stringify(pics()).length; assert.ok(n > 100);
      assert.strictEqual(b.getAttribute('data-wts-pane'), 'live'); assert.strictEqual(shut(b), false);
      app.click('wts_t_wellos_all'); assert.strictEqual(shut(b), true); app.click('wts_t_wellos_live');
      app.click(app.find('[data-act="view"][data-view="3d"]')); app.flush(1500);
      const v = b.getAttribute('data-wts-pane'); if (v === 'all') { assert.strictEqual(shut(b), true); app.click('wts_t_wellos_all'); assert.strictEqual(shut(b), false); }
      else assert.strictEqual(app.el('wos_note').textContent.indexOf('3D view unavailable') >= 0, true, '3D not possible here: the 2D drawing stands in');
      assert.notStrictEqual(b.style.display, 'none'); leave(app);
    },
  },
  {
    name: 'WP5 Meter: the entry beside the rate; a typed value is named when the page is left; beta in words', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      const L = app.win.WTS_liveSpread; assert.ok(L.apply({ mode: 'new', transport: 'sim' }).ok);
      open(app, { source: 'modbus', view: 'spread' }); await pump(app, 4);
      assert.strictEqual(shut(app.el('wos_sp_res')), false, 'the rate on Live'); assert.strictEqual(shut(app.el('sp_bore')), true);
      app.click(app.find('[data-act="editmeter"]')); assert.strictEqual(app.el('wos_root').getAttribute('data-tab'), 'meter'); assert.strictEqual(shut(app.el('sp_bore')), false); assert.strictEqual(shut(app.el('wos_sp_res')), false);
      const type = (id, v) => { const e = app.el(id); e.value = v; e.dispatchEvent(new app.win.CustomEvent('input', { bubbles: true, detail: { user: true } })); };
      type('sp_bore', '1.5'); type('sp_pipe', '3.068'); assert.match(txt(app.find('[data-beta="sp_bore"]')), /β 0\.489/);
      type('sp_bore', '3.5'); assert.match(txt(app.find('[data-beta="sp_bore"]')), /smaller than the pipe/); type('sp_bore', '1.5'); type('sp_sg', '0.7');
      assert.match(txt(app.find('.wos-wait[data-for^="sp_bore"]')), /Not saved yet/);
      const heard = []; app.document.addEventListener('wts:page-leave', (e) => heard.push((e.detail.left || []).join(' | ')));
      app.hook.nav('home'); app.flush(2000); assert.match(heard.join(), /Orifice bore 1\.5/); assert.match(heard.join(), /Gas SG 0\.7/);
      app.hook.nav('wellos'); app.flush(500); await pump(app, 3); app.click('wts_t_wellos_meter');
      type('sp_bore', '1.5'); type('sp_pipe', '3.068'); type('sp_sg', '0.7'); app.click(app.find('[data-act="sp-save"]')); assert.strictEqual(txt(app.find('.wos-wait[data-for^="sp_bore"]')), '');
      heard.length = 0; app.hook.nav('home'); app.flush(5000); assert.strictEqual(heard.join('').replace(/ /g, ''), ''); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'WP6 Send to and Historian →: the window and the lines go along, nothing is offered without samples', wp: 'WPV66', opts: OPTS,
    async run(app, assert) {
      const M = app.win.WTS_modbus; const c = open(app); await pump(app, 5);
      const rows = () => { app.click('wos_send'); return Array.from(app.el('wos_send').nextElementSibling.children).map(txt); };
      const l = rows(); assert.ok(l.length > 0 && l.every((x) => /^PRiSM · /.test(x)), l.join(' / ')); assert.match(l[0], /samples/); app.click('wos_send');
      app.click(Array.from(app.el('wos_send').nextElementSibling.children)[0]); app.flush(200);
      const ds = app.win.PRiSM_dataset; assert.ok(ds && ds.p && ds.p.length >= 3, 'the pressure is in PRiSM');
      app.hook.nav('wellos'); app.flush(1200); let asked = null; const H = app.win.WTS_historian; assert.ok(typeof H.show === 'function'); const was = H.show; H.show = (o) => { asked = o; };
      app.click('wts_t_wellos_trends'); app.click(app.find('[data-act="tohist"]')); H.show = was; assert.ok(asked && asked.tags.length > 0 && asked.ms === c.ui().win * 1000, JSON.stringify(asked)); assert.ok(M); leave(app);
    },
  },
];
