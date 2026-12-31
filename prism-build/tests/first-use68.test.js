// first-use68.test.js — release 6.8, the four groups together as somebody sees them for the first time: words of the field in the three search boxes, a box whose
// lines moved to the top, the paste button on its own tab, an example on paper, units of the leak limit.
'use strict';
const WP = 'WPV68S';
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const go = (app, r) => { app.win.WTS_nav(r); app.flush(500); };
const type = (app, id, q) => { app.el(id).value = q; app.fire(id, 'input'); app.flush(20); };
module.exports = [
  { name: 'FU1 the words of the field find their page in the search box, the menu and the dashboard; three letters count at the beginning of a word only', wp: WP,
    run(app, assert) {
      app.flush(5); const S = app.win.WTS_shell, f = (q) => { S.openPalette(q); const l = Array.from(S.search(q)).filter((x) => x.kind === 'page').map((x) => x.route); S.closePalette(true); return l; };
      const want = { LEL: 'gascloud', LFL: 'gascloud', explosive: 'gascloud', noise: 'noise', dBA: 'noise', AIV: 'noise', span: 'noise', TVD: 'welldepth', dogleg: 'welldepth', SCSSV: 'leakrate', 'inflow test': 'leakrate', 'kg/h': 'gaspvt', composition: 'gaspvt', 'molecular weight': 'gaspvt', hydrate: 'hydrate', 'oil burner': 'flare', fittings: 'flowline', convert: 'units' };
      Object.keys(want).forEach((q) => assert.ok(f(q).includes(want[q]), q + ' → ' + f(q).join()));
      assert.strictEqual(f('LFL')[0], 'gascloud'); assert.ok(!f('LFL').includes('complfluids'), 'not inside a page key'); assert.strictEqual(f('zzzz').length, 0); assert.strictEqual(f('aga')[0], 'aga3');
      const side = (q) => { type(app, 'sb_search', q); return app.findAll('#sidebar .nav-btn[data-p]').filter((b) => !b.classList.contains('sb-hide')).map((b) => b.getAttribute('data-p')); };
      assert.deepStrictEqual(Array.from(side('SCSSV')), ['leakrate']); assert.deepStrictEqual(Array.from(side('LFL')), ['gascloud']); assert.strictEqual(side('zzzz').length, 0); type(app, 'sb_search', '');
      go(app, 'home'); const dash = (q) => { type(app, 'dash_search', q); return app.findAll('.dash-card').filter((c) => !c.classList.contains('hidden')).map((c) => c.getAttribute('data-route')); };
      assert.deepStrictEqual(Array.from(dash('LEL')), ['gascloud'], 'not "parallel"'); assert.deepStrictEqual(Array.from(dash('kg/h')), ['gaspvt']); assert.ok(dash('choke').includes('choke'));
    } },
  { name: 'FU2 Gas PVT: Paste stands on its tab only; no empty box "Checks" on the page, its line is in the report', wp: WP,
    run(app, assert) {
      go(app, 'gaspvt'); const b = () => app.el('gk_paste').hidden, tab = (t) => { app.click('wts_t_gaspvt_' + t); app.flush(100); };
      assert.strictEqual(b(), true); tab('comp'); assert.strictEqual(b(), false); tab('mass'); assert.strictEqual(b(), true); tab('gravity'); assert.strictEqual(b(), true);
      const box = app.findAll('#gp_res .rbox').filter((x) => /^Checks/.test(T(x)))[0]; assert.ok(box.classList.contains('pgk-void'));
      assert.ok(!app.findAll('#gp_res .rbox').some((x) => x !== box && x.classList.contains('pgk-void')), 'only that one');
      assert.match(JSON.stringify(app.win.WTS_reportModel.page({}).results), /Inputs are inside the fitted range/);
    } },
  { name: 'FU3 Leak Rate: in Metric the limit has the unit of the leak; t (°C) is a temperature', wp: WP,
    run(app, assert) {
      go(app, 'leakrate'); app.win.WTS_units.setSystem('metric'); app.flush(100);
      Object.entries({ lr_what: 'sssv', lr_leak: 'gas', lr_fill: 'gas', lr_lim: 'us_sssv' }).forEach(([k, v]) => { app.select(app.el(k), v); }); app.flush(400);
      const lim = app.findAll('.wts-a').map(T).filter((x) => /^Limit/.test(x))[0]; const n = app.win.WTS_leakrate_page.names; assert.deepStrictEqual(Array.from(n(['Clock', 'WHP (bar)', 'T (C)'])), ['Clock', 'WHP (bar)', 'Temperature (C)']); assert.strictEqual(n(['T [°F]', 'p'])[0], 'Temperature [°F]'); assert.strictEqual(n(['t (min)', 'p'])[0], 't (min)');
      app.select(app.el('lr_lim'), 'own'); Object.entries({ lr_lim_v: '20', lr_lim_src: 'x' }).forEach(([k, v]) => { app.el(k).value = v; app.fire(k, 'input'); app.fire(k, 'change'); }); app.select(app.el('lr_lim_u'), 'scf/min'); app.flush(400);
      assert.match(app.findAll('.wts-a').map(T).filter((x) => /^Limit/.test(x))[0], /20 scf\/min/, 'an own limit as it was typed');
      assert.match(lim, /0\.424\d? Sm³\/min/, lim);
    } },
  { name: 'FU4 an example stays out of the report; the help example of Mass and volume puts the mark "used" back last', wp: WP,
    run(app, assert) {
      go(app, 'leakrate'); app.findAll('#pgBody .card').forEach((c) => c.setAttribute('data-rp-example', '')); const h = app.win.WTS_reportModel.page({}); assert.strictEqual(h.inputs.length, 0);
      go(app, 'gaspvt'); app.win.WTS_help.dock.open && app.click('wts_t_gaspvt_mass'); app.flush(100); assert.strictEqual(app.el('gm_on').value, '');
      const ex = app.win.WTS_help.load().guides.gaspvt.topics.filter((x) => x.id === 'mass')[0].example.set; assert.strictEqual(Object.keys(ex).pop(), 'gm_on', 'the mark goes back last');
    } },
];
