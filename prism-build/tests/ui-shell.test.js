// Release 6.3, W0a (docs/UI-PLAN.md 3.1 to 3.3, 3.11, 3.15, 3.18): the shell around every page.
//   SL1  header: order of its parts, every id once, no inline styles; the icon that hides the menu, and ☰
//   SL2  Save says "Saved", then "Save"; "Not saved" with the reason in the reminder line until the next action; storage full
//   SL3  the chip "Inputs changed" has one writer: a module's reason, a result that waits for Calculate, the list of the shell
//   SL4  reminder line: backup, 15 °C and new version stand in it one at a time, also while they wait
//   SL5  leaving a page finishes the open entry; waiting cells are taken back and the sentence stands on the new page; a note written while a page draws stays
//   SL6  width and height of the page column decide the form; the short title; the hub ▾
//   SL7  titles are headings, a symbol button is named by its title
//   SL8  ten rounds over four pages leave the kit as large as after two; opening pages shows no message and leaves no timer
//   SL9  the shared chart: h, legend row, whole ticks; without them the size is as before. The help loader takes a guide by topics
//   SL10 phone upright: the well list stands in the logo bar, so the title line has the room for the page name
'use strict';

const F = require('./_ui63-frame');
const WP = 'V63W0A';
const note = (app) => (app.$('pgNote') ? app.$('pgNote').textContent : '');
const chip = (app) => app.$('pgStaleChip');

module.exports = [
  {
    name: 'SL1 header: ☰, title, well, ⋯, Save, units, PDF, Quick Report, search, settings in this order; ids once; no inline styles',
    wp: WP,
    run(app, assert) {
      app.flush(5); F.go(app, 'aga3'); const D = app.win.document, h = app.find('.page-header'), order = ['navOpenBtn', 'pgTitle', 'pgHelpBtn', 'pgExplainBtn', 'wts_well_select', 'wts_well_menu_btn', 'pgMoreBtn', 'pgRest', 'pgWellBtn', 'pgWhyBtn', 'wts_project_toolbar_host', 'pgUnitsBtn', 'exportBtns', 'wts_quick_report_host', 'wtsPalBtn', 'wtsSetBtn'];
      const all = Array.from(h.querySelectorAll('[id]'), (e) => e.id), at = order.map((i) => all.indexOf(i)); assert.ok(at.every((k) => k >= 0), order.filter((i, k) => at[k] < 0).join()); assert.deepStrictEqual(at, at.slice().sort((a, b) => a - b), all.join(' ')); assert.strictEqual(new Set(all).size, all.length, 'every id once');
      const styled = Array.from(h.querySelectorAll('[style]')).filter((e) => !/^(exportBtns|wts_gasbasis_select|wts_well_menu)$/.test(e.id) && e.getAttribute('style') && !e.matches('[data-role=msg]')).map((e) => e.outerHTML.slice(0, 80)); assert.deepStrictEqual(styled, []);
      const brand = app.find('.sidebar-brand'), hide = app.$('navHideBtn'); assert.strictEqual(brand.lastElementChild, hide); assert.strictEqual(hide.getAttribute('aria-label'), 'Hide the menu'); app.click(hide); assert.ok(D.body.classList.contains('nav-off')); assert.strictEqual(hide.getAttribute('aria-label'), 'Keep the menu open'); F.go(app, 'choke'); assert.ok(D.body.classList.contains('nav-off'), 'stays hidden on the next page'); app.click(app.$('navOpenBtn')); F.go(app, 'aga3'); assert.ok(!D.body.classList.contains('nav-pop'), 'a page picked: the menu over the page goes'); app.win.WTS_sidebar.show();
      Array.from(h.querySelectorAll('button,select')).filter((b) => !b.closest('.wts-p,.wts-mw-menu')).forEach((b) => assert.ok(/[a-z]/i.test(app.win.WTS_a11y.name(b)), 'named: ' + b.outerHTML.slice(0, 90)));
    },
  },
  {
    name: 'SL2 the word in Save: Saved for 4 s, Not saved with the reason in the reminder line until the next save; a full storage says so there too',
    wp: WP,
    async run(app, assert) {
      app.flush(5); const W = app.win, P = W.WTS_project, b = app.find('[data-act=save]'), word = () => b.querySelector('[data-role=savetxt]').textContent, wait = async () => { app.flush(5); await app.flushAsync(20); }; F.go(app, 'aga3');
      W.__projectSaveOverride = () => true;
      app.click(b); await wait(); assert.strictEqual(word(), 'Saved'); assert.match(b.getAttribute('aria-label'), /^Save, equal to the project file/); assert.ok(b.querySelector('.wts-dot').classList.contains('is-file')); app.flush(4100); assert.strictEqual(word(), 'Save'); assert.ok(P.info);
      W.WTS_header.failed('Save failed: disk is full'); assert.strictEqual(word(), 'Not saved'); assert.ok(b.classList.contains('is-err')); assert.match(b.getAttribute('aria-label'), /^Not saved/); assert.match(note(app), /^Save failed: disk is full/); assert.strictEqual(app.$('pgNote').getAttribute('role'), 'alert'); F.go(app, 'choke'); app.flush(5000); assert.strictEqual(word(), 'Not saved', 'until the next action'); assert.match(note(app), /disk is full/);
      app.click(b); await wait(); assert.strictEqual(word(), 'Saved'); assert.strictEqual(note(app), ''); app.flush(4100);
      const m = new Map(), full = { getItem: (k) => (m.has(String(k)) ? m.get(String(k)) : null), setItem(k, v) { if (k === 'wts_try_full') { const e = new Error('full'); e.name = 'QuotaExceededError'; throw e; } m.set(String(k), String(v)); }, removeItem: (k) => { m.delete(String(k)); }, clear: () => m.clear(), key: (i) => Array.from(m.keys())[i] ?? null, get length() { return m.size; } };
      const B = require('./_harness').loadApp({ storage: full }); B.flush(5); B.win.WTS_lsSet('wts_try_full', 'x'); assert.strictEqual(B.find('[data-role=savetxt]').textContent, 'Not saved'); assert.match(note(B), /Device storage is full.*Press Save/); assert.ok(!B.find('body > .save-flash.show'), 'no flash over the page');
    },
  },
  {
    name: 'SL3 the chip: the reason of a module, a result that waits for Calculate, the list of the shell; one text, the reason as tooltip',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; F.go(app, 'flowline'); assert.ok(!chip(app)); W.WTS_ui.stale(true, { why: 'WHP 3000 to 2000 psig' }); assert.strictEqual(chip(app).textContent, '⚠ Inputs changed'); assert.strictEqual(chip(app).title, 'Inputs changed: WHP 3000 to 2000 psig'); W.WTS_snapshotNow(); assert.ok(chip(app), 'a new snapshot does not take the reason of a module away'); W.WTS_ui.stale(false); assert.ok(!chip(app));
      W.WTS_ui.stale(true, { why: 'x' }); F.bare(app, 'aga3'); assert.ok(!chip(app), 'the reason goes with the page'); const calc = app.find('#pgBody button[onclick^="calcAGA3"]'); app.click(calc); app.flush(5); app.input('a_dP', '77'); assert.ok(app.find('#pgBody .wts-stale')); assert.match(chip(app).title, /press Calculate/); app.click(calc); assert.ok(!app.find('#pgBody .wts-stale')); assert.ok(!chip(app), 'gone with the new result');
      app.flush(1000); W.WTS_shell.markStale(['aga3'], 'standard conditions'); assert.strictEqual(chip(app).title, 'Inputs changed: standard conditions'); assert.strictEqual(app.findAll('.v5-stale-chip').length, 1);
    },
  },
  {
    name: 'SL4 backup, 15 °C and new version stand in the reminder line, one at a time; each works also when it had to wait',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, S = W.WTS_shell, O = W.WTS_offline; F.go(app, 'aga3'); W.calcAGA3(); W.WTS_snapshotNow(); O.prompt(); assert.match(note(app), /^A new version/); W.WTS_units.setSystem('metric'); assert.ok(W.WTS_ui.note.has('wtsB9')); assert.match(note(app), /^A new version/, 'waits behind it'); assert.ok(!app.$('wtsB9'));
      assert.strictEqual(S.nudge(Date.now()), true); assert.match(note(app), /^Your work lives/, 'the backup stands first'); assert.strictEqual(S.nudge(Date.now()), false, 'once'); assert.ok(!app.find('body > #wtsNudge, body > #wtsB9, body > #wts_sw_bar')); app.click(app.$('wtsNudgeLater')); assert.match(note(app), /^A new version/); app.click(app.$('wts_sw_later')); assert.match(note(app), /^Metric: refer standard volumes/); F.go(app, 'choke'); assert.match(note(app), /^Metric/, 'stays on the next page');
      app.click(app.$('wtsB9Yes')); assert.strictEqual(W.WTS_baseConditions.isSet(), true); assert.strictEqual(note(app), ''); W.WTS_units.setSystem('imperial');
    },
  },
  {
    name: 'SL5 leaving a page: the open entry is set, waiting cells go back and the new page says which; the message goes with the next page, a note written while a page draws stays',
    wp: WP,
    run(app, assert) {
      app.flush(5); const U = app.win.WTS_ui, C = [['fl_pwh', 'WHP', 25], ['fl_qg', 'Gas', 0.5]], msg = () => (app.find('.wts-msg span') || { textContent: '' }).textContent; let X = F.frame(app, { strip: C }); U.strip(X.strip, {}); F.type(app, app.$('fl_pwh'), '2150'); F.go(app, 'aga3'); assert.strictEqual(parseFloat(JSON.parse(app.storage.getItem('wts_page_flowline')).f.fl_pwh), 2150, 'set and saved'); assert.strictEqual(msg(), '');
      X = F.frame(app, { strip: C }); U.strip(X.strip, { together: true, onSet() {} }); F.type(app, app.$('fl_pwh'), '2400'); F.go(app, 'choke'); assert.strictEqual(msg(), 'Not set: WHP 2400'); assert.strictEqual(parseFloat(JSON.parse(app.storage.getItem('wts_page_flowline')).f.fl_pwh), 2150); F.go(app, 'aga3'); assert.strictEqual(msg(), '');
      X = F.frame(app, { strip: C }); U.strip(X.strip, { together: true, onSet() {} }); F.type(app, app.$('fl_pwh'), '2400'); app.win.WTS_units.setSystem('metric'); assert.strictEqual(msg(), 'Not set: WHP 2400', 'a change of units too'); app.win.WTS_units.setSystem('imperial');
      U.note({ id: 'old', text: 'Survey missing' }); const R = app.win.WTS_calcRegistry.flowline, r0 = R.render; R.render = function (b) { r0.call(this, b); U.note({ id: 'new', text: 'Written while the page draws' }); }; F.go(app, 'choke'); assert.strictEqual(note(app), ''); F.go(app, 'flowline'); assert.match(note(app), /^Written while/); R.render = r0; F.go(app, 'aga3'); assert.strictEqual(note(app), '');
    },
  },
  {
    name: 'SL6 the width of the page column gives xl, l, m, s, the height of the window ok, low, min; a new width closes the menus; the short title and the hub ▾',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, m = app.find('.main'), form = (w, h) => { m.style.width = w + 'px'; app.resize(1440, h || 900); W.WTS_ui.layout(); return m.getAttribute('data-w') + ' ' + m.getAttribute('data-h'); }; F.go(app, 'choke'); assert.ok(m.getAttribute('data-w') === 'xl' && m.getAttribute('data-h') === 'ok', 'without sizes: wide');
      assert.deepStrictEqual([form(1160), form(1159), form(1000), form(999), form(600), form(599), form(1190, 699), form(1190, 521), form(1190, 520)], ['xl ok', 'l ok', 'l ok', 'm ok', 'm ok', 's ok', 'xl low', 'xl low', 'xl min']); app.click(app.$('pgUnitsBtn')); form(700); assert.ok(app.$('pgUnitsPanel').hidden, 'a new form closes the menus');
      const t = app.$('pgTitle'); form(500); assert.ok(t.classList.contains('is-short')); assert.strictEqual(t.getAttribute('data-short'), 'Dual Choke'); assert.strictEqual(t.textContent, 'Dual Choke Calculation', 'the text itself stays: reports read it'); assert.match(t.title, /^Dual Choke Calculation — /); form(1190); assert.ok(!t.classList.contains('is-short'));
      const hub = app.find('.pg-hub'); assert.ok(m.classList.contains('has-hub')); app.click(hub); const rows = app.findAll('.pg-hub-m .wts-row'); assert.deepStrictEqual(rows.map((r) => r.textContent), ['✓ Dual Choke', 'Choke Flow Rates', 'Choke Conversions', 'Choke Performance']); app.click(rows[1]); assert.strictEqual(app.hook.page(), 'chokeflow'); F.go(app, 'aga3'); assert.ok(!m.classList.contains('has-hub')); m.style.width = '';
    },
  },
  {
    name: 'SL7 titles of cards and result boxes are headings; a button with a symbol is named by its title',
    wp: WP,
    run(app, assert) {
      app.flush(5); F.go(app, 'aga3'); app.click(app.find('#pgBody button[onclick^="calcAGA3"]')); app.flush(50); app.win.WTS_a11y.apply(app.$('pgBody')); const T = app.findAll('#pgBody .card-title, #pgBody .rbox-title'); assert.ok(T.length > 3); T.forEach((t) => assert.ok(t.getAttribute('role') === 'heading' && t.getAttribute('aria-level') === '3', t.textContent));
      const b = F.mk(app, 'button', 'wts-b', '⏸'); b.title = 'Pause'; const s = F.mk(app, 'button', 'wts-b', '×10'); s.title = 'Speed'; const own = F.mk(app, 'button', 'wts-b', '⤢'); own.title = 'Fit'; own.setAttribute('aria-label', 'Fit the plot'); [b, s, own].forEach((x) => app.$('pgBody').appendChild(x)); app.win.WTS_a11y.apply(app.$('pgBody'));
      assert.deepStrictEqual([b, s, own].map((x) => x.getAttribute('aria-label')), ['Pause', 'Speed, ×10', 'Fit the plot']); b.title = 'Play'; app.win.WTS_a11y.apply(app.$('pgBody')); assert.strictEqual(b.getAttribute('aria-label'), 'Play', 'follows its title');
    },
  },
  {
    name: 'SL8 ten rounds over four pages leave the lists of the kit as long as after two; opening a page shows no message and leaves no timer behind',
    wp: WP,
    run(app, assert) {
      app.flush(5); const U = app.win.WTS_ui, n = []; for (let i = 0; i < 10; i++) { ['aga3', 'choke', 'flowline', 'wellperf'].forEach((r) => F.go(app, r)); n.push(JSON.stringify(U.count())); } assert.strictEqual(n[9], n[1]); assert.strictEqual(note(app), ''); assert.ok(!app.find('.wts-msg')); F.go(app, 'aga3'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'SL9 shared chart: height in px, legend above the plot, whole ticks; without them the size is as before. A guide by topics takes the place of the old one',
    wp: WP,
    run(app, assert) {
      app.flush(5); const V = app.win.WTS_wp_view, cv = app.win.document.createElement('canvas'), pts = [[3, 0.4], [40, 7.2], [97, 11.3]], S = [{ key: 'a', label: 'IPR', pts }, { key: 'b', label: 'VLP of the tubing', pts }]; V.chart(cv, { key: 'x', w: 600, x: {}, y: {}, series: S }); const A = cv._wpAxes; assert.strictEqual(A.h, 372, '0.62 x the width');
      V.chart(cv, { key: 'y', w: 600, h: 300, legend: 'row', ticks: 'round', x: {}, y: {}, series: S }); const B = cv._wpAxes, leg = cv._wp.legendHits; assert.strictEqual(B.h, 300); assert.deepStrictEqual(app.fromWin ? app.fromWin([B.xr[0], B.xr[1]]) : [B.xr[0], B.xr[1]], [0, 100]); assert.ok(Number.isInteger(B.yr[0]) && Number.isInteger(B.yr[1]) && B.yr[1] >= 11.3); assert.strictEqual(B.plot.y, A.plot.y + 18); assert.strictEqual(leg.length, 2); assert.ok(leg.every((l) => l.y1 <= B.plot.y) && leg[0].x1 <= leg[1].x0 + 4, 'the entries stand above the plot, side by side');
      V.chart(cv, { key: 'z', w: 600, ticks: 'round', x: { min: 4, max: 96 }, y: {}, series: S }); assert.deepStrictEqual([cv._wpAxes.xr[0], cv._wpAxes.xr[1]], [4, 96], 'an end the page has fixed stays');
      const H = app.win.WTS_help, C = app.win.WTS_helpContent, G = (g, o) => ({ group: g, routes: ['orifice'], build: () => ({ guides: { orifice: o } }) }); const T = C.factories.findIndex((x) => /^t-/.test(x.group) && x.routes.includes('orifice')); if (T >= 0) C.factories.splice(T, 1);      /* its own topics (6.6) */ C.factories.push(G('t-new', { purpose: 'new', topics: [{ id: 'quick', title: 'Quick start' }] }), G('t-two', { purpose: 'second', topics: [] })); H.load(); assert.strictEqual(C.guides.orifice.purpose, 'new'); assert.ok(H.loadErrors.some((e) => /duplicate guide "orifice" \(t-new, t-two\)/.test(e))); assert.strictEqual(H.loadErrors.length, 1);
    },
  },
  {
    name: 'SL10 phone upright: the well list stands in the logo bar in place of the name there; sideways and on a wide page it is back in the header, before the three dots; choice and menu work in both places',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, w = app.$('wts_well_host'), bar = app.$('mobHeader'), more = app.$('pgMoreBtn'), at = () => (w.parentNode === bar ? 'bar' : w.nextElementSibling === more ? 'header' : '?') + (bar.classList.contains('has-well') ? '+' : '');
      F.go(app, 'aga3'); assert.strictEqual(at(), 'header'); const act = () => W.WTS_wells.active(), a = act(), b = W.WTS_wells.create('Example-2').id; app.flush(50);
      app.resize(390, 844); app.flush(50); assert.strictEqual(at(), 'bar+'); app.select('wts_well_select', a); app.flush(50); assert.strictEqual(act(), a); assert.strictEqual(at(), 'bar+', 'a change of the well leaves it there');
      app.click(app.$('pgMoreBtn')); app.click(app.$('pgWellBtn')); app.flush(50); assert.ok(!app.$('wts_well_menu').hasAttribute('hidden'), 'the row Well of the three dots opens its menu there'); key(app);
      app.resize(844, 390); app.flush(50); assert.strictEqual(at(), 'header', 'the logo bar is gone when the phone lies on its side'); app.resize(700, 900); app.flush(50); assert.strictEqual(at(), 'bar+'); app.resize(1440, 900); app.flush(50); assert.strictEqual(at(), 'header');
      app.select('wts_well_select', b); app.flush(50); assert.strictEqual(act(), b); assert.strictEqual(bar.querySelectorAll('#wts_well_host').length, 0);
      function key(x) { F.key(x, x.win.document.body, 'Escape'); }
    },
  },
];
