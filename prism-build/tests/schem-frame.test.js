// Release 6.4 (docs/UI-PLAN.md 4.2, 7.4 items 1 to 3) — the frame of the Well Schematic Builder on the page kit.
//   FR1 six tabs, each with its main button; every id once; every id of the old page that was kept belongs to one place; the tab is remembered
//   FR2 the report, its fingerprint and the page state are the same from every tab, in both unit systems, once with a comma as the decimal mark
//   FR3 every entry of the old menus File, Well, Row, View and of the old tool row has its place and says why when it cannot be used
//   FR4 the bottom of the string: Enter, Tab, a typed unit, the unit list, Esc, a refused value, the question before rows go, Ctrl + Z
//   FR5 the panels: small ones stay between Drawing and Tally, large ones close with the tab; the start form has its button in the bar
//   FR6 the facts line: checks and packers open their lists; no line without a well; Depth reference and shoe in both unit systems
//   FR7 the status line: a cut message in full on a press, Undo in it; on the tab Report the message of the page kit
'use strict';
const UI = require('./_schem-ui.js');
const WP = 'WSB-64', FT = 0.3048, plain = (x) => JSON.parse(JSON.stringify(x));
const P = UI.page, stored = (app) => app.win.localStorage.getItem('wts_schematic');
const go = (app, r) => { app.hook.nav(r); app.flush(300); };
const open = (app, k) => { go(app, 'schematic'); if (k) { P(app).load(app.win.WTS_schem_lib.SAMPLES[k].build(), 't'); app.flush(20); } };
const tab = (app, v) => { app.click(app.el('wsb_vt_' + v)); app.flush(20); };
const quiet = (app, assert) => { app.flush(5000); assert.strictEqual(app.pendingTimers(), 0, 'no timer left'); assert.deepStrictEqual(app.consoleErrors(), []); };
const TABS = ['well', 'drawing', 'tally', 'sheet', 'assemblies', 'report'];
const shown = (e) => { for (let x = e; x && x.style; x = x.parentNode) if (x.style.display === 'none') return false; return true; };
const bot = (app) => { const s = P(app).model().strings.filter((x) => x.role === 'tubing')[0]; return app.win.WTS_schem.depths(P(app).model(), {}).byString[s.id].bot; };
const words = (rows) => rows.map((r) => (r.label || r.textContent || '').replace(/^\u2713\s*/, ''));
module.exports = [
  { name: 'FR1 six tabs with one main button each, every id once, the ids other files use are there, the open tab is remembered', wp: WP, run(app, assert) {
    open(app, 'a1'); assert.deepStrictEqual(plain(P(app).state().views), TABS);
    assert.deepStrictEqual(app.findAll('#wsb_tb_views [role="tab"]').map((t) => t.querySelector('.wts-tab-l').textContent), ['Well data', 'Drawing', 'Tally', 'Sheet', 'Assemblies', 'Report']);
    const main = { well: 'Add a string', drawing: 'Add equipment', tally: 'Paste a tally', sheet: 'Save the sheet as PDF', assemblies: 'New record', report: null };
    TABS.forEach((v) => { tab(app, v); assert.strictEqual(P(app).view(), v); const m = app.findAll('#wsb_tb .wts-b--main').filter(shown); assert.strictEqual(m.length, main[v] ? 1 : 0, v + ': one main button'); if (main[v]) assert.ok(m[0].textContent.startsWith(main[v]) || (m[0].getAttribute('aria-label') || m[0].title || '').length > 0, v + ': ' + m[0].textContent);
      assert.strictEqual(app.findAll('#wsb_tb_views [aria-selected="true"]').length, 1); });
    const ids = app.findAll('#pgBody [id]').map((e) => e.id); assert.deepStrictEqual(ids.filter((x, i) => ids.indexOf(x) !== i), []);
    ['wsb_root', 'wsb_tb', 'wsb_cmd', 'wsb_msg', 'wsb_side', 'wsb_rail', 'wsb_res', 'wsb_kpis', 'wsb_fit', 'wsb_draw', 'wsb_dlg', 'wsb_probe', 'wsb_zoom', 'wsb_canvas'].forEach((i) => assert.ok(ids.includes(i), i));
    tab(app, 'tally'); go(app, 'home'); go(app, 'schematic'); assert.strictEqual(P(app).view(), 'tally', 'the tab of last time'); quiet(app, assert);
  } },
  { name: 'FR2 the report, its fingerprint and the stored record do not depend on the tab, in Imperial, in Metric and with a comma as the decimal mark', wp: WP, run(app, assert) {
    const W = app.win, lean = () => { const m = plain(W.WTS_reportModel.page({})); ['date', 'at', 'ctx', 'generated', 'data'].forEach((k) => delete m[k]); return JSON.stringify(m); };
    ['imperial', 'metric', 'comma'].forEach((s) => { W.WTS_units.setSystem(s === 'imperial' ? s : 'metric'); W.WTS_a11y.decimalComma(s === 'comma'); app.flush(50);
      ['a1', 'i9'].forEach((k) => { open(app, k); tab(app, 'report'); const m0 = lean(), f0 = W.WTS_report.fingerprintSync().hex16, raw = stored(app); assert.ok(/String tally/.test(m0));
        TABS.forEach((v) => { tab(app, v); assert.strictEqual(lean(), m0, s + ' ' + k + ' from ' + v); assert.strictEqual(W.WTS_report.fingerprintSync().hex16, f0); assert.strictEqual(stored(app), raw, 'looking stores nothing'); }); }); });
    W.WTS_a11y.decimalComma(false); W.WTS_units.setSystem('imperial'); app.flush(50); quiet(app, assert);
  } },
  { name: 'FR3 every entry of the menus and tools of 6.2 has its place; what cannot be used says why', wp: WP, run(app, assert) {
    open(app); const has = (menu, list) => { const w = words(UI.rows(app, menu)); list.forEach((x) => assert.ok(w.some((y) => y.indexOf(x) === 0), menu + ': ' + x + ' in ' + w.join(' | '))); };
    has('file', ['New schematic', 'Start\u2026', 'Open a schematic file', 'Save as a schematic file']); assert.ok(UI.rows(app, 'first')[0].why, 'nothing to save yet, and it says so');
    open(app, 'd4'); tab(app, 'drawing');
    has('first', ['Sheet as PDF']); has('export', ['Print the sheet', 'Sheet as PNG', 'Drawing as PNG', 'Names on that picture', 'Copy the drawing', 'Tally as workbook', 'Tally as CSV', 'Page report as PDF']); assert.ok(!UI.rows(app, 'first')[0].why);
    // Start…: the six ways and the nine examples
    const api = P(app).api(); UI.press(app, 'file', /^Start/); ['casing', 'string', 'describe', 'examples'].forEach((x) => { api.open('start', { path: x }); app.flush(5); assert.ok(app.el('wsb_dlg').textContent.length > 60, x); });
    assert.strictEqual(app.findAll('#wsb_dlg [data-act="exload"]').length, Object.keys(app.win.WTS_schem_lib.SAMPLES).length); api.close(); app.flush(5);
    // the ten sections of the well data; api.open('well', {sec}) opens the tab at the section
    tab(app, 'well'); const secs = app.findAll('#wsb_views [data-wsb-view="well"] [role="tab"]').map((t) => t.getAttribute('data-v')); assert.deepStrictEqual(secs, ['ref', 'casing', 'perfs', 'plugs', 'forms', 'marks', 'lines', 'survey', 'surface', 'wp']);
    tab(app, 'drawing'); secs.forEach((s) => { api.open('well', { sec: s }); app.flush(5); assert.strictEqual(P(app).view(), 'well'); assert.ok(app.find('#wsb_views [data-wsb-view="well"] [data-v="' + s + '"][aria-selected="true"]'), s); });
    // the row menu: 13 entries, from the dots and from a right press on the drawing and the tally
    tab(app, 'drawing'); const pk = P(app).model().strings.filter((s) => s.role === 'tubing')[0].rows.filter((r) => r.kind === 'packer')[0].id; P(app).select([pk]); app.flush(5);
    app.click(app.find('#wsb_side [data-act="rowmenu"]')); app.flush(5); const m1 = app.findAll('#wsb_ctx button').map((b) => b.textContent); assert.ok(m1.length >= 13, m1.join()); app.key(app.find('#wsb_ctx button'), 'Escape'); app.flush(5);
    tab(app, 'tally'); app.find('tr.wsb-tr[data-id="' + pk + '"] td').dispatchEvent(new app.win.MouseEvent('contextmenu', { bubbles: true, cancelable: true })); app.flush(5); assert.deepStrictEqual(app.findAll('#wsb_ctx button').map((b) => b.textContent), m1); app.key(app.find('#wsb_ctx button'), 'Escape'); app.flush(5);
    // + of the strings, View, More, Take from, Send to
    has('#wsb_addb', ['Tubing string', 'String inside the tubing', 'Second tubing string', 'Work or test string', 'Casing string', 'Liner', 'Tie-back', 'Open hole', 'Change ', 'Remove ']); has('#wsb_moreb', ['Select several', 'Probe', 'What can be typed']); has('#wsb_takeb', ['Nodal Analysis']); has('#wsb_sendb', ['Nodal Analysis']);
    ['labels', 'second', 'scale', 'exag'].forEach((k) => assert.ok(app.el('wsb_vm').querySelectorAll('select, input').length >= 8, k)); assert.strictEqual(app.findAll('#wsb_tb [data-act="theme"]').length, 2);
    ['undo', 'redo', 'full'].forEach((a) => assert.ok(app.find('#wsb_tb [data-act="' + a + '"]'), a)); ['zoomout', 'zoom100', 'zoomin', 'fit'].forEach((a) => assert.ok(app.find('#wsb_view_drawing [data-act="' + a + '"]'), a)); assert.ok(app.find('#wsb_l2 [data-act="keep"]'));
    tab(app, 'sheet'); const probe = UI.rows(app, '#wsb_moreb').filter((b) => /^Probe/.test(b.textContent))[0]; assert.strictEqual(probe.getAttribute('aria-disabled'), 'true'); assert.ok(/on Drawing/.test(probe.textContent + probe.title)); quiet(app, assert);
  } },
  { name: 'FR4 the bottom of the string counts on Enter and on leaving, reads a typed unit, Esc and a refused value put back what stands, Ctrl + Z takes it back', wp: WP, run(app, assert) {
    open(app, 'a1'); const f = () => app.find('#wsb_fit [data-k="bottom"]'), u = () => P(app).state().undo, near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, m + ': ' + a + ' vs ' + b), raw = stored(app); const u0 = u();
    app.input(f(), '7610', { change: false }); assert.strictEqual(stored(app), raw, 'typing changes nothing'); app.key(f(), 'Enter'); app.flush(10); near(bot(app), 7610, 'Enter'); assert.strictEqual(u(), u0 + 1); app.change(f()); app.flush(10); assert.strictEqual(u(), u0 + 1, 'leaving the field afterwards is no second step');
    f().dispatchEvent(new app.win.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true, cancelable: true })); app.flush(10); assert.strictEqual(stored(app), raw, 'Ctrl + Z in the untouched field');
    app.input(f(), '2330 m'); app.flush(10); near(bot(app), 2330 / FT, 'leaving the field, with a unit'); P(app).undo(); app.flush(5);
    app.input(f(), '7,650', { change: false }); app.key(f(), 'Escape'); assert.strictEqual(f().value, '7600'); assert.strictEqual(stored(app), raw);
    UI.land(app, 'abc'); assert.strictEqual(stored(app), raw); assert.strictEqual(f().value, '7600', 'the value that stands comes back'); assert.strictEqual(f().getAttribute('aria-invalid'), 'true'); assert.ok(/Give the depth as a number/.test(app.el('wsb_fit').textContent)); UI.land(app); assert.ok(/ends at this depth already/.test(UI.msg(app)) && !f().getAttribute('aria-invalid'));
    UI.land(app, '3000'); assert.ok(P(app).state().cut && shown(app.el('wsb_ask')) && stored(app) === raw, 'asked before rows go'); app.key(f(), 'Escape'); app.flush(5); assert.strictEqual(P(app).state().cut, null);
    // the unit list writes the depth of now in the other unit, ready to be typed over; both unit systems
    UI.press(app, '#wsb_ub', /Metres/); assert.strictEqual(f().value, '2316.48 m'); app.key(f(), 'Escape');
    app.win.WTS_units.setSystem('metric'); app.flush(30); assert.strictEqual(f().value, '2316.48'); assert.strictEqual(app.el('wsb_ub').textContent, 'm'); UI.land(app, '2320'); near(bot(app), 2320 / FT, 'Metric'); P(app).undo(); app.flush(5); UI.land(app, '7650 ft'); near(bot(app), 7650, 'feet in Metric'); app.win.WTS_units.setSystem('imperial'); app.flush(30);
    app.win.WTS_a11y.decimalComma(true); app.flush(30); UI.land(app, '7655,5'); near(bot(app), 7655.5, 'a comma'); app.win.WTS_a11y.decimalComma(false); app.flush(30); quiet(app, assert);
  } },
  { name: 'FR5 a small panel stays with what was typed while the drawing and the tally are looked at, a large one closes with the tab; the start form has its button in the bar', wp: WP, run(app, assert) {
    open(app, 'a1'); const D = () => P(app).state().dialog, a = P(app).api(); a.open('addstring', 'casing'); app.flush(5); assert.strictEqual(D(), 'addstring'); assert.ok(app.find('.wsb-ed').classList.contains('wsb-dlg-s') && !app.find('.wsb-ed').classList.contains('wsb-dlg-on'), 'it lies over the left side only');
    app.input(app.find('#wsb_dlg [data-k="bot"]'), '1234', { change: false }); tab(app, 'tally'); assert.strictEqual(D(), 'addstring'); tab(app, 'drawing'); assert.strictEqual(app.find('#wsb_dlg [data-k="bot"]').value, '1234'); tab(app, 'sheet'); assert.strictEqual(D(), null);
    a.open('tallypaste', {}); app.flush(5); assert.ok(app.find('.wsb-ed').classList.contains('wsb-dlg-on')); tab(app, 'drawing'); assert.strictEqual(D(), null, 'the tab that was asked for is shown');
    UI.newWell(app); assert.strictEqual(stored(app), null); a.open('start', { path: 'casing' }); app.flush(10); const b = app.el('wsb_dlgb'); assert.ok(shown(b) && /Draw/.test(b.textContent)); assert.strictEqual(app.findAll('#wsb_tb .wts-b--main').filter(shown).length, 1, 'in the place of the main button');
    app.click(b); app.flush(20); assert.ok(P(app).model().strings.length >= 3 && D() === null && !shown(b), 'drawn'); quiet(app, assert);
  } },
  { name: 'FR6 the facts line: checks and packers open their lists, the depths follow the unit system, nothing without a well', wp: WP, run(app, assert) {
    open(app); assert.ok(!shown(app.el('wsb_facts'))); open(app, 'd4'); assert.ok(shown(app.el('wsb_facts'))); const kv = () => app.findAll('#wsb_kv .kpi').map((k) => k.querySelector('.kpi-l').textContent + ' ' + k.querySelector('.kpi-v').textContent);
    const S = app.win.WTS_schem.stats(P(app).model(), P(app).api().ctx()), F = app.win.WTS_schem_fmt; assert.deepStrictEqual(kv().slice(0, 2), ['Total depth ' + F.depth(S.td), 'Deepest shoe ' + F.depth(S.deepestShoe)]); assert.ok(/^Depth reference RKB/.test(kv()[2]));
    const im = kv()[0]; app.win.WTS_units.setSystem('metric'); app.flush(30); assert.notStrictEqual(kv()[0], im); assert.ok(/ m$/.test(kv()[0])); app.win.WTS_units.setSystem('imperial'); app.flush(30);
    app.click(app.el('wsb_pkb')); app.flush(5); assert.strictEqual(app.findAll('#wsb_pkl li').length, 2); app.click(app.find('#wsb_pkl [data-act="goto"]')); app.flush(10); assert.strictEqual(app.win.WTS_schem.find(P(app).model(), P(app).state().sel[0]).obj.kind, 'packer');
    app.click(app.el('wsb_ckb')); app.flush(10); const on = app.findAll('#wsb_side [role="tab"]').filter((t) => t.getAttribute('aria-selected') === 'true')[0]; assert.ok(/^Checks/.test(on.textContent)); P(app).select([P(app).state().sel[0]]); quiet(app, assert);
  } },
  { name: 'FR7 the status line: Undo in the message, a long one in full on a press; on the tab Report nothing of the work area shows', wp: WP, run(app, assert) {
    open(app, 'a1'); UI.land(app, '7610'); const b = () => app.find('#wsb_status .wsb-msg-b'); assert.ok(/now at/.test(UI.msg(app))); const raw = stored(app);
    app.click(b()); app.flush(5); assert.ok(/Less/.test(app.el('wsb_msg').textContent), 'in full'); app.click(b()); app.flush(5); assert.ok(/All/.test(app.el('wsb_msg').textContent));
    app.click(Array.from(app.el('wsb_msg').querySelectorAll('button')).filter((x) => x.textContent === 'Undo')[0]); app.flush(10); assert.notStrictEqual(stored(app), raw); assert.ok(Math.abs(bot(app) - 7600) < 1e-6);
    tab(app, 'report'); assert.ok(app.el('wsb_res').textContent.length > 200); assert.strictEqual(app.find('.wsb-ed').getAttribute('data-view'), 'report'); assert.ok(/data-view="report"\][^{]*\.wsb-work[^{]*\{display:none/.test(app.el('wsb_css').textContent), 'the working area is closed on Report'); quiet(app, assert);
  } },
];
