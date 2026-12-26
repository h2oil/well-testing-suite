// Release 6.3, the seams between the shared parts (29-ui-kit.js, 22-units.js, the search box, Save, Quick Report) and the help panel (49-calc-help-dock.js); docs/UI-PLAN.md 7.5.
//   IA1  the panel asks for the room of the left menu and gives it back; the stored choice is never touched; Keep open ends that; the menu over the page with help open
//   IA2  the unit button with help open: the field is lit, the entry box and the panel stand side by side, a unit picked in it counts; F1 while the box is open keeps the value
//   IA3  search box: "Help for this page" opens the help, and never closes it; a field picked in the box is ringed on the page and lit in the panel; Esc closes only the box
//   IA4  F1 over something opened by a key: its help first, the next F1 closes
//   IA5  Save, project file, report, Quick Report and the captured page are the same with help open, both unit systems, also after the panel was worked in
//   IA6  a page left with an entry half typed: by the box, by a link of the panel, by the menu; the new page has its help, nothing is lost
//   IA7  well, unit system and number format changed with help open: the panel stays, writes its values again, no message, no timer
'use strict';
const F = require('./_ui63-frame');
const WP = 'V63INT';
const J = (x) => JSON.parse(JSON.stringify(x));
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const lit = (app) => app.findAll('#help_dock .is-lit[data-help-f]').map((e) => e.getAttribute('data-help-f')).join();
const box = (app) => app.find('.wts-ue input');
const down = (app, e) => { ['pointerdown', 'mousedown'].forEach((t) => e.dispatchEvent(new app.win[t === 'mousedown' ? 'MouseEvent' : 'PointerEvent'](t, { bubbles: true, cancelable: true }))); app.click(e); app.flush(50); };
const put = (app, v) => { const b = box(app); b.value = v; b.dispatchEvent(new app.win.InputEvent('input', { bubbles: true })); };
const unit = (app, id) => app.$(id).nextElementSibling;
const near = (assert, a, b, m) => assert.ok(Math.abs(parseFloat(a) / b - 1) < 1e-6, m + ': ' + a + ' for ' + b);
const run = (app, id) => app.win.WTS_header.table().filter((x) => x.id === id)[0].run();

module.exports = [
  {
    name: 'IA1 help takes the room of the left menu and gives it back, menu shown or hidden before; the stored choice stays; Keep open ends it',
    wp: WP, opts: { viewport: { width: 1280, height: 720 } },
    run(app, assert) {
      app.flush(5); const W = app.win, S = W.WTS_sidebar, H = W.WTS_help, st = () => J(S.state()), kept = () => app.storage.getItem('wts_ui_nav_hidden'); F.go(app, 'aga3');
      S.show(); assert.strictEqual(kept(), '0'); H.openCurrent(); assert.deepStrictEqual(st(), { off: true, pop: false, held: true }); assert.strictEqual(kept(), '0');
      app.click(app.$('navOpenBtn')); assert.strictEqual(st().pop, true); F.go(app, 'orifice'); assert.strictEqual(st().pop, false, 'a page was picked'); assert.strictEqual(H.dock.topic(), 'orifice', 'and its help stands beside it'); assert.strictEqual(st().held, true);
      H.dock.close(); assert.deepStrictEqual(st(), { off: false, pop: false, held: false }, 'the menu stands again'); assert.strictEqual(kept(), '0');
      S.hide(); H.openCurrent(); assert.strictEqual(st().off, true); H.dock.close(); assert.strictEqual(st().off, true, 'hidden before, hidden after'); assert.strictEqual(kept(), '1');
      H.openCurrent(); app.click(app.$('navOpenBtn')); app.click(app.$('navHideBtn')); assert.deepStrictEqual(st(), { off: false, pop: false, held: false }, 'Keep open'); assert.ok(H.dock.isOpen()); assert.strictEqual(kept(), '0'); F.go(app, 'aga3'); assert.strictEqual(st().off, false, 'also on the next page'); H.dock.close(); assert.strictEqual(st().off, false);
      const at = Array.from(app.find('.main').parentNode.children); assert.strictEqual(at.indexOf(app.$('help_dock')), at.indexOf(app.find('.main')) + 1, 'the panel stands beside the page column');
    },
  },
  {
    name: 'IA2 1280x720, both unit systems: the unit button lights the field in the help; a unit picked beside the panel counts; F1 with the box open keeps what was typed',
    wp: WP, opts: { viewport: { width: 1280, height: 720 } },
    run(app, assert) {
      app.flush(5); const W = app.win, U = W.WTS_units, H = W.WTS_help, D = W.document;
      ['imperial', 'metric'].forEach((sys) => {
        app.storage.removeItem('wtspref_entry_unit'); U.setSystem(sys); F.go(app, 'home'); F.go(app, 'aga3'); H.openCurrent(); app.click(app.$('a_dP')); app.flush(20); assert.strictEqual(lit(app), 'a_dP');
        app.click(unit(app, 'a_Ps')); app.flush(20); assert.ok(box(app)); assert.strictEqual(lit(app), 'a_Ps', sys + ': the field of the box'); assert.ok(H.dock.isOpen()); assert.ok(!app.$('help_dock').contains(box(app)) && !app.$('pgBody').contains(box(app)));
        app.click(app.findAll('.wts-ue-u button').filter((b) => b.textContent === 'bar(g)')[0]); put(app, '35'); F.key(app, box(app), 'Enter'); near(assert, F.stored(app, app.$('a_Ps')), 507.6320683, sys); assert.strictEqual(D.activeElement, app.$('a_Ps')); assert.strictEqual(lit(app), 'a_Ps');
        // a press in the panel leaves the box as a press anywhere else does: the value is set first
        app.click(unit(app, 'a_Ps')); put(app, '600 psig'); down(app, app.find('#help_dock [data-help-field=a_SG]')); assert.ok(!box(app)); near(assert, F.stored(app, app.$('a_Ps')), 600, sys + ' set by the press'); assert.strictEqual(lit(app), 'a_SG'); assert.ok(app.$('a_SG').classList.contains('wts-ring'));
        // F1 closes an open panel, and opens it with the box open: the value is set
        H.dock.close(); app.click(unit(app, 'a_Ps')); put(app, '700 psig'); app.key(box(app), 'F1'); app.flush(20); assert.ok(H.dock.isOpen()); if (box(app)) F.key(app, box(app), 'Enter'); near(assert, F.stored(app, app.$('a_Ps')), 700, sys + ' F1'); H.dock.close();
      });
      U.setSystem('imperial'); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0);
    },
  },
  {
    name: 'IA3 search box and help: "Help for this page" opens and never closes; a field picked is ringed and lit; Esc closes the box only; a page picked brings its help',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, S = W.WTS_shell, H = W.WTS_help, D = H.dock, enter = (q, name) => { S.openPalette(''); app.input('wtsPalIn', q); app.flush(20); if (name) assert.match(txt(app.$('wtsPalOpt0')), name); app.key('wtsPalIn', 'Enter'); app.flush(50); };
      F.go(app, 'aga3'); enter('help for this page', /Help for this page/); assert.ok(D.isOpen()); assert.strictEqual(D.topic(), 'aga3'); enter('help for this page'); assert.ok(D.isOpen(), 'asked for again: it stays'); assert.strictEqual(D.topic(), 'aga3');
      D.open('start:units'); enter('help for this page'); assert.strictEqual(D.topic(), 'aga3', 'back from another topic');
      enter('orifice diameter', /Orifice Diameter/i); assert.strictEqual(W.document.activeElement.id, 'a_oD'); assert.ok(app.$('a_oD').classList.contains('wts-ring')); assert.strictEqual(lit(app), 'a_oD'); assert.ok(D.isOpen());
      S.openPalette(''); app.key('wtsPalIn', 'Escape'); app.flush(50); assert.strictEqual(app.$('wtsPal').hidden, true); assert.ok(D.isOpen(), 'Esc closes one thing'); assert.strictEqual(D.topic(), 'aga3');
      enter('dual choke', /Dual Choke/); assert.strictEqual(app.hook.page(), 'choke'); assert.strictEqual(D.topic(), 'choke'); D.close();
    },
  },
  {
    name: 'IA4 F1 over a box that a key or a command opened shows the help of that box first; then F1 closes',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, H = W.WTS_help, D = H.dock; F.go(app, 'choke'); H.openCurrent(); assert.strictEqual(D.topic(), 'choke');
      run(app, 'templates'); assert.ok(app.find('.wts-rt-ov')); if (D.topic() !== 'start:reports') H.openCurrent(); assert.strictEqual(D.topic(), 'start:reports'); assert.ok(D.isOpen()); assert.ok(app.$('help_dock').classList.contains('is-over')); H.openCurrent(); assert.ok(!D.isOpen()); assert.ok(app.find('.wts-rt-ov'), 'the box itself stays');
      app.find('.wts-rt-ov').remove(); W.WTS_shell.openSettings(); H.openCurrent(); assert.strictEqual(D.topic(), 'start:settings'); W.WTS_shell.closeSettings(); H.openCurrent(); assert.strictEqual(D.topic(), 'choke', 'the box is gone: F1 leads to the page'); H.openCurrent(); assert.ok(!D.isOpen());
    },
  },
  {
    name: 'IA5 Save, project file, report, CSV, Quick Report and the captured page are the same with help closed, open and worked in, Field units and Metric',
    wp: WP, timeoutMs: 60000,
    async run(app, assert) {
      app.flush(5); const W = app.win, D = W.WTS_help.dock, save = async () => { let f = null; W.__projectSaveOverride = (n, j) => { f = JSON.parse(j); return true; }; app.click(app.find('[data-act=save]')); app.flush(5); await app.flushAsync(20); app.flush(5000); return f; };
      const lean = (x) => JSON.parse(JSON.stringify(x, (k, v) => (/^(savedAt|at|t|ts|updated|savedMs|modified|meta)$/.test(k) ? undefined : typeof v === 'string' && v[0] === '{' ? (() => { try { return JSON.parse(v); } catch (e) { return v; } })() : v)));
      const strip = (x) => lean(lean(x)), noTime = (h) => String(h).replace(/\d{1,2}:\d\d(:\d\d)?(\.\d+Z?)?/g, 'T');
      for (const sys of ['imperial', 'metric']) {
        W.WTS_units.setSystem(sys); F.go(app, 'aga3'); app.click(app.find('#pgBody button[onclick^="calcAGA3"]')); app.flush(1500);
        const all = async () => ({ model: J(W.collectPageReport(app.$('pgBody'), { charts: false })), print: W.WTS_report.fingerprintSync().hex16, csv: String(W.WTS_resultsToCSV(W.WTS_pageResults())).replace(/Exported,[^,]*/, ''), quick: noTime(W.WTS_quickReport.preview()), snap: strip(JSON.parse(app.storage.getItem('wts_report_snapshots'))), file: strip(await save()) });
        await all(); const a = await all(); D.open(null); const b = await all();
        app.click(app.find('#help_dock [data-dock=search]')); app.input(app.find('#help_dock [data-r=q]'), 'beta'); app.click(app.find('#help_dock [data-help-field=a_SG]') || app.$('a_SG')); D.open('start:saving'); app.flush(1500); const c = await all();
        const first = (x, y) => { x = String(x); y = String(y); let i = 0; while (i < x.length && x[i] === y[i]) i++; return x.slice(Math.max(0, i - 80), i + 80) + ' | ' + y.slice(Math.max(0, i - 80), i + 80); }; if (b.quick !== a.quick) assert.fail(first(a.quick, b.quick));
        Object.keys(a).forEach((k) => { assert.deepStrictEqual(b[k], a[k], sys + ', ' + k + ': help open'); assert.deepStrictEqual(c[k], a[k], sys + ', ' + k + ': worked in'); });
        assert.ok(a.model && JSON.stringify(a.file).indexOf('a_Ps') > 0 && a.quick.length > 500); assert.ok(!/help_dock|Quick start/.test(a.quick)); D.close();
      }
      W.WTS_units.setSystem('imperial');
    },
  },
  {
    name: 'IA6 a page left with an entry half typed: the value is set, saved in the right unit, and the new page stands with its help and no message',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, D = W.WTS_help.dock, saved = (r, id) => JSON.parse(app.storage.getItem('wts_page_' + r)).f[id], msg = () => txt(app.find('.wts-msg span'));
      ['imperial', 'metric'].forEach((sys) => {
        W.WTS_units.setSystem(sys); F.go(app, 'home'); F.go(app, 'aga3'); if (!D.isOpen()) D.open(null); const el = app.$('a_Ps');
        // by the panel: "Open this page" of another topic
        F.type(app, el, sys === 'metric' ? '4000' : '580.25'); D.open('orifice'); if (W.document.activeElement !== el) app.fire(el, 'change');      // the focus is in the panel now: a browser sends the 'change' of the field, the harness does not
        app.click(app.find('#help_dock [data-help-open=orifice]')); app.flush(50); assert.strictEqual(app.hook.page(), 'orifice'); assert.strictEqual(D.topic(), 'orifice'); near(assert, saved('aga3', 'a_Ps'), sys === 'metric' ? 580.1509509 : 580.25, sys + ' by the panel'); assert.strictEqual(msg(), '');
        // by the left menu, with the box open over the field
        F.go(app, 'aga3'); near(assert, F.stored(app, app.$('a_Ps')), sys === 'metric' ? 580.1509509 : 580.25, 'there again'); app.click(unit(app, 'a_Ps')); put(app, '41 bar'); down(app, app.find('#sidebar .nav-btn[data-p=choke]')); assert.strictEqual(app.hook.page(), 'choke'); assert.ok(!box(app)); assert.strictEqual(D.topic(), 'choke'); near(assert, saved('aga3', 'a_Ps'), 594.6547086, sys + ' by the menu');
        // an example loaded, then an entry half typed: that is his work, it stays
        F.go(app, 'sep'); D.open(null); app.click(app.find('#help_dock [data-help-ex]')); app.flush(50); F.type(app, app.$('sp_lvl'), '45'); F.go(app, 'aga3'); assert.strictEqual(parseFloat(saved('sep', 'sp_lvl')), 45, sys); F.go(app, 'sep'); assert.strictEqual(txt(app.find('#help_dock [data-help-ex]')), 'Put my values back'); app.click(app.find('#help_dock [data-help-ex]')); app.flush(50); D.close();
      });
      W.WTS_units.setSystem('imperial');
    },
  },
  {
    name: 'IA7 another well, unit system or number format with help open: the panel stays at its topic, shows the new units, leaves no message and no timer',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, D = W.WTS_help.dock, line = (id) => txt(app.find('#help_dock [data-help-f=' + id + ']')); F.go(app, 'aga3'); app.input('a_Ps', '500'); app.change('a_Ps'); D.open(null); const f = line('a_Ps'); assert.match(f, /psig/);
      W.WTS_units.setSystem('metric'); app.flush(50); assert.ok(D.isOpen()); assert.strictEqual(D.topic(), 'aga3'); assert.match(line('a_Ps'), /kPa/); W.WTS_units.setSystem('imperial'); app.flush(50); assert.strictEqual(line('a_Ps'), f);
      const a = W.WTS_wells.active(), n = W.WTS_wells.create('Well B'); assert.ok(n.ok); app.flush(50); assert.ok(D.isOpen()); assert.strictEqual(D.topic(), 'aga3'); W.WTS_wells.switchTo(a); app.flush(50); assert.strictEqual(F.stored(app, app.$('a_Ps')), '500'); assert.strictEqual(txt(app.find('.wts-msg span')), '');
      app.click(app.$('wts_dec_comma')); app.flush(50); assert.ok(D.isOpen()); app.click(app.$('wts_dec_comma')); app.flush(50); D.close(); app.flush(5000); assert.strictEqual(app.pendingTimers(), 0, JSON.stringify(app.timers()).slice(0, 200));
    },
  },
];
