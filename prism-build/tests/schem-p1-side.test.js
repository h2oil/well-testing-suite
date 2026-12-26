// Release 6.0 lane P1 — the side panels, the start panel and the small dialogs of the Well Schematic Builder shell
// (prism-build/49-calc-schem.js; docs/WELL-SCHEMATIC-PLAN.md section 15 P1).
//   PS1  checks: grouped by severity as the engine lists them, select, a fix with its distance in the display unit, dismiss / bring back;
//        the open-checks figure of the KPI strip, the list and the report agree
//   PS2  build checklist: every step follows the model; its next step leads somewhere
//   PS3  start panel: cards, a card of a dialog module (start), casing layouts, a described well, examples
//   PS4  add a string: every kind, with a template, a second tubing string, open hole; refused values; Metric depths exact; remove the string
//   PS5  Well Performance: strings on the start panel, the survey as stations, a list of MD / TVD refused, the model of that page untouched
//   PS6  the names added to the module api: mode, checks, reveal, openRow, fill, drag
//   PS7  the defaults give way to a module that took the key; every string from the model is escaped in the new panels
//   PS8  text typed in a dialog: kept through every repaint, and rewritten with its meaning on a unit or number-format change
'use strict';
const UI = require('./_schem-ui.js');      // where the tools stand since 6.4
const WP = 'WSB-P1';
// the modules of the other page lanes take the place of the shell's own small panels and dialogs: the tests of those load without them
const ALONE = { sourceOverrides: ['ui-lib', 'ui-row', 'ui-tally', 'ui-well', 'ui-sheet', 'ui-shop'].reduce((o, k) => { o['49-calc-schem-' + k + '.js'] = null; return o; }, {}) };
const P = (app) => app.win.WTS_schem_page;
const stored = (app) => app.win.localStorage.getItem('wts_schematic');
const M = (app) => P(app).model();
const tub = (app) => M(app).strings.find((s) => s.role === 'tubing');
function open(app, k) { app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); if (k) { P(app).load(app.win.WTS_schem_lib.SAMPLES[k].build(), 'sample'); app.flush(10); } }
const act = (app, a, v, root) => { if (!root && UI.tool(app, a, v)) return; const b = app.find((root || '#wsb_root') + ' [data-act="' + a + '"]' + (v != null ? '[data-v="' + v + '"]' : '')); if (!b) throw new Error('no button ' + a + ' ' + v); app.click(b); app.flush(10); };
const D = '#wsb_dlg ';
const same = (assert, a, b, m) => assert.strictEqual(JSON.stringify(a), JSON.stringify(b), m);
const setf = (app, k, v) => { const e = app.find(D + '[data-k="' + k + '"]'); if (!e) throw new Error('no field ' + k); e.value = v; };
const bots = (app) => { const d = app.win.WTS_schem.depths(M(app), {}).byString; return M(app).strings.map((s) => [s.role, s.kind, +(d[s.id].bot).toFixed(6)]); };

module.exports = [
  { name: 'PS1 checks: by severity, select, fix with a distance, dismiss and bring back; KPI, list and report agree', wp: WP, opts: ALONE,
    run(app, assert) {
      open(app, 'a1');
      const S = app.win.WTS_schem, F = app.win.WTS_schem_fmt, sid = tub(app).id, side = () => app.find('[data-wsb-ext="checks"]');
      assert.ok(/No open checks/.test(side().textContent) && /\d+ notes/.test(side().textContent), 'the example is clean, its notes are folded');
      P(app).commit(S.op.setBottom(M(app), sid, 10300, { fmt: F }), 'Too deep'); app.flush(10);
      const open1 = S.checks(M(app), S.ctxOf(M(app)), { fmt: F }).filter((c) => c.sev !== 'note');
      assert.ok(open1.length === 2);
      const kpi = () => app.find('#wsb_kpis [data-act="gochecks"] .kpi-v').textContent;
      assert.strictEqual(kpi(), '2'); open1.forEach((c) => assert.ok(side().textContent.includes(c.text) && app.el('wsb_res').textContent.includes(c.text), 'listed and reported: ' + c.text));
      const shoe = open1.find((c) => c.code === 'STRING_BELOW_SHOE');
      app.click(app.find('[data-act="chkgo"][data-id="' + shoe.key + '"]')); app.flush(5);
      assert.strictEqual(P(app).state().sel.join(), shoe.rows.join(), 'a press on a check selects its rows');
      // the fix takes the distance typed, with its unit
      app.win.WTS_units.setSystem('metric'); app.flush(50);
      const li = app.find('[data-act="chkfix"][data-id="' + shoe.key + '"]').closest('li'), dist = li.querySelector('[data-k="dist"]');
      assert.ok(/\(m\)/.test(li.textContent) && !/100 ft|30 m above/.test(li.textContent), 'the button does not claim a distance'); assert.ok(Math.abs(app.win.WTS_schem_fmt.num(dist.value) - 30.48) < 0.6, 'the default in metres: ' + dist.value);
      dist.value = 'x'; app.click(app.find('[data-act="chkfix"][data-id="' + shoe.key + '"]')); assert.strictEqual(dist.getAttribute('aria-invalid'), 'true');
      dist.value = '50'; app.click(app.find('[data-act="chkfix"][data-id="' + shoe.key + '"]')); app.flush(10);
      assert.ok(Math.abs(bots(app).find((b) => b[0] === 'tubing')[2] - (10180 - 50 / 0.3048)) < 1e-5, 'landed 50 m above the shoe');
      assert.ok(/ m\b/.test(app.el('wsb_msg').textContent) && !/\d ft\b/.test(app.el('wsb_msg').textContent), 'its notes are in metres: ' + app.el('wsb_msg').textContent);
      // every other fix of the engine says its depths in the display unit too
      const m0 = M(app);
      const t2 = S.clone(m0), ts = t2.strings.find((x) => x.id === sid), end = ts.rows.pop(); ts.rows.splice(1, 0, end); P(app).load(t2, 'test'); app.flush(10);
      const fx = app.findAll('[data-act="chkfix"]').filter((b) => /to the bottom/.test(b.textContent))[0]; assert.ok(fx, 'an end item in the middle can be moved'); app.click(fx); app.flush(10);
      assert.ok(!/\d ft\b/.test(app.el('wsb_msg').textContent) && /Undo/.test(app.el('wsb_msg').textContent), 'metres: ' + app.el('wsb_msg').textContent); P(app).undo(); P(app).undo(); app.flush(5);
      app.win.WTS_units.setSystem('imperial'); app.flush(50);
      P(app).undo(); app.flush(5);
      const pb = open1.find((c) => c.code === 'BELOW_PBTD');
      app.click(app.find('[data-act="chkoff"][data-id="' + pb.key + '"]')); app.flush(5);
      assert.ok(M(app).ignore.some((k) => k.replace(/~[0-9a-f]{8}$/, '') === pb.key) && kpi() === '1' && !app.el('wsb_res').textContent.includes(pb.text), 'dismissed everywhere');
      act(app, 'chkshow'); assert.ok(app.find('[data-act="chkback"][data-id="' + pb.key + '"]'), 'shown among the dismissed');
      app.click(app.find('[data-act="chkback"][data-id="' + pb.key + '"]')); app.flush(5); assert.ok(kpi() === '2' && !M(app).ignore.length, 'brought back');
      // the fix that lands higher than rows allow asks before anything goes
      const raw = stored(app), li2 = app.find('[data-act="chkfix"][data-id="' + shoe.key + '"]').closest('li'); li2.querySelector('[data-k="dist"]').value = '6000';
      app.click(app.find('[data-act="chkfix"][data-id="' + shoe.key + '"]')); app.flush(5);
      assert.ok(stored(app) === raw && P(app).state().cut && Math.abs(P(app).state().cut.md - 4180) < 1e-6, 'the question of the bottom rows');
    } },
  { name: 'PS2 build checklist: every step follows the model; the next step leads somewhere', wp: WP, opts: ALONE,
    run(app, assert) {
      open(app);
      const S = app.win.WTS_schem, box = () => app.find('[data-wsb-ext="steps"]'), done = () => box().querySelectorAll('li.wsb-ok').length, next = () => box().querySelector('li.wsb-next');
      P(app).commit(S.op.addForm(S.blank(), { name: 'Sand', top_ft: 100 }), 'x'); app.flush(5);
      assert.ok(done() === 0 && /Casing strings/.test(next().textContent), 'a formation only: ' + box().textContent);
      act(app, 'start', 'casing', '[data-wsb-ext="steps"]'); assert.strictEqual(P(app).state().dialog, 'startcasing');
      act(app, 'layuse', 'land3'); assert.ok(P(app).state().dialog === null && /tubing or test string/.test(next().textContent));
      act(app, 'addstr', 'tubing', '[data-wsb-ext="steps"]'); setf(app, 'bot', '7000'); act(app, 'addgo');
      assert.ok(/Equipment in the string/.test(next().textContent), next().textContent);
      act(app, 'fill', null, '[data-wsb-ext="steps"]'); assert.strictEqual(app.el('wsb_cmd').value, 'packer at 6300 ft');
      const go = () => { const k = (e) => { const ev = new app.win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }); e.dispatchEvent(ev); app.flush(10); }; k(app.el('wsb_cmd')); k(app.el('wsb_cmd')); };
      go(); assert.ok(/An end on every inner string/.test(next().textContent), next().textContent);
      act(app, 'fill', null, '[data-wsb-ext="steps"]'); go(); assert.ok(/Perforations or open hole/.test(next().textContent), 'the typed phrase works: ' + next().textContent);
      open(app, 'a1'); assert.ok(done() >= 6 && /Real lengths/.test(next().textContent));
      act(app, 'goto', null, '[data-wsb-ext="steps"]'); assert.ok(S.find(M(app), P(app).state().sel[0]).obj.lenNom, 'the first placeholder is selected');
    } },
  { name: 'PS3 start panel: cards, the card of a module, casing layouts, a described well, examples', wp: WP, opts: ALONE,
    run(app, assert) {
      const X = app.win.WTS_schem_ext;
      X.zwiz = { key: 'zwiz', slot: 'dialog', title: 'Wizard', start: { title: 'From the casing', text: 'Mine <b>x</b>', order: 1, arg: 'q' }, html: (api, arg) => '<p>Wizard ' + arg + '</p>' };
      open(app);
      const cards = app.findAll('#wsb_empty .wsb-card').map((c) => c.querySelector('b').textContent);
      assert.ok(cards[0] === 'From the casing' && cards.filter((c) => c === 'From the casing').length === 1 && !app.find('#wsb_empty .wsb-card span b'), 'the module card takes the place, escaped: ' + cards);
      act(app, 'dlg', 'zwiz'); assert.ok(/Wizard q/.test(app.el('wsb_dlg').textContent)); P(app).api().close(); delete X.zwiz;
      app.win.WTS_nav('schematic'); app.flush(300);
      act(app, 'start', 'describe'); const ta = app.find(D + 'textarea'); act(app, 'descgo'); assert.ok(/at least one line/.test(app.el('wsb_msg').textContent));
      ta.value = '9-5/8" 47# production casing to 9800 ft\ntubing 3-1/2" to 9000 ft\npacker at 8900 ft'; act(app, 'descgo');
      assert.ok(P(app).state().pending && stored(app) === null && P(app).state().dialog === null, 'previewed, nothing stored'); act(app, 'cmdgo');
      assert.ok(M(app).strings.length === 2 && tub(app).rows.some((r) => /packer/.test(r.kind)), 'built, one step'); assert.strictEqual(P(app).state().undo, 1);
      Object.keys(app.win.WTS_schem_lib.LAYOUTS).forEach((k) => { P(app).load(null); app.flush(5); act(app, 'start', 'casing', '#wsb_empty'); act(app, 'layuse', k); assert.ok(M(app) && M(app).strings.length >= 2 && M(app).strings.every((s) => s.role === 'casing'), k); });
      P(app).load(null); app.flush(5); act(app, 'sample', 'd4', '#wsb_empty'); assert.ok(M(app).survey, 'another example');
    } },
  { name: 'PS4 add a string of every kind, with a template, beside another, open hole; refused values; Metric exact; remove', wp: WP, opts: ALONE,
    run(app, assert) {
      open(app); app.win.WTS_units.setSystem('metric'); app.flush(50);
      const add = (what, f) => { act(app, 'addstr', what); Object.keys(f).forEach((k) => setf(app, k, f[k])); act(app, 'addgo'); };
      add('casing', { kind: 'surface', pipe: 'casing|13.375|68', bot: '600' }); add('casing', { bot: '2500' }); add('liner', { top: '2400', bot: '3200' });
      add('openhole', { dia: '152.4', bot: '3300' }); assert.ok(Math.abs(M(app).openHole.dia_in - 6) < 1e-9 && M(app).openHole.td_ft === 3300 / 0.3048);
      add('tubing', { bot: '2380', tpl: 'natflow' }); assert.ok(tub(app).rows.length > 3 && P(app).state().dialog === null, 'with its equipment');
      same(assert, bots(app).map((b) => [b[0], b[1], +(b[2] * 0.3048).toFixed(5)]), [['casing', 'surface', 600], ['casing', 'production', 2500], ['casing', 'liner', 3200], ['tubing', 'tubing', 2380]]);
      const u = P(app).state().undo; act(app, 'rmstr'); assert.ok(!tub(app) && P(app).state().undo === u + 1, 'the active string is removed'); P(app).undo(); app.flush(5);
      add('long', { bot: '2000' }); same(assert, M(app).strings.filter((s) => s.role === 'tubing').map((s) => s.kind).sort(), ['long', 'short'], 'a pair side by side');
      const raw = stored(app); add('tubing', { bot: '' }); assert.ok(stored(app) === raw && app.find(D + '[data-k="bot"]').getAttribute('aria-invalid') === 'true' && /Give the depth of the bottom/.test(app.el('wsb_dlg').textContent));
      setf(app, 'top', '500'); setf(app, 'bot', '400'); act(app, 'addgo'); assert.ok(stored(app) === raw && /deeper than the top/.test(app.el('wsb_dlg').textContent)); act(app, 'dlgclose');
      P(app).load(null); app.flush(5);
      add('work', { bot: '3000', tpl: 'tcp' }); assert.ok(tub(app).kind === 'work' && tub(app).rows.length > 5, 'a test string');
    } },
  { name: 'PS5 Well Performance: strings, the survey as stations, MD / TVD refused; that model is only read', wp: WP,
    run(app, assert) {
      const W = app.win; open(app);
      const w = W.WTS_wp_model.write({ strings: [{ kind: 'casing', tubKey: 'casing-9.625-47', id: 8.681, od: 9.625, topMd: 0, botMd: 9000 }, { kind: 'tubing', tubKey: 'tubing-3.5-9.3', id: 2.992, od: 3.5, topMd: 0, botMd: 8000 }], survey: [[0, 0, 0], [3000, 0, 0], [9000, 40, 90]] });
      assert.ok(w && w.ok !== false, JSON.stringify(w)); const wp = W.localStorage.getItem('wts_wellperf_model');
      W.WTS_nav('schematic'); app.flush(300);
      act(app, 'wpimport'); assert.ok(M(app) && tub(app), 'strings read: ' + app.el('wsb_msg').textContent);
      act(app, 'mode', 'true'); act(app, 'svimport', null, '#wsb_nosv');
      assert.ok(M(app).survey.source === 'wellperf' && M(app).survey.rows.length === 3 && M(app).survey.rows[2].inc_deg === 40, 'the stations');
      assert.strictEqual(W.localStorage.getItem('wts_wellperf_model'), wp, 'untouched');
      P(app).undo(); app.flush(5); W.WTS_wp_model.write({ survey: [[0, 0], [3000, 3000], [9000, 8200]] }); P(app).select([]); app.flush(5);
      const raw = stored(app); act(app, 'svimport', null, '#wsb_nosv'); assert.ok(stored(app) === raw && /without inclinations/.test(app.el('wsb_msg').textContent), 'refused with the reason');
    } },
  { name: 'PS6 module api: mode, checks, reveal, openRow, fill, drag', wp: WP,
    run(app, assert) {
      open(app, 'a1'); const a = P(app).api(), pk = tub(app).rows.find((r) => r.kind === 'packer').id;
      assert.strictEqual(a.mode(), 'fit'); assert.ok(a.checks().length > 0 && a.checks() !== a.checks(), 'a copy');
      assert.ok(a.openRow(pk) && P(app).state().sel.join() === pk && app.win.document.activeElement.getAttribute('data-k') === 'moveto');
      a.fill('packer at '); assert.ok(app.el('wsb_cmd').value === 'packer at ' && !P(app).state().pending);
      const svg = app.find('#wsb_canvas svg'), w = +svg.getAttribute('width'), h = +svg.getAttribute('height');
      app.el('wsb_canvas').getBoundingClientRect = () => ({ left: 0, top: 0, right: w, bottom: h, width: w, height: h });
      const raw = stored(app), q = a.drag.over(200, 200, 'Nipple');
      assert.ok(q && q.sid === tub(app).id && /^Nipple [\d.,]+ ft$/.test(app.el('wsb_ghost').textContent) && app.el('wsb_ghost').style.display === '' && stored(app) === raw);
      assert.strictEqual(a.drag.over(-5, -5, 'Nipple'), null, 'outside the drawing'); assert.strictEqual(app.el('wsb_ghost').style.display, 'none');
      a.drag.over(200, 200, 'Nipple'); a.drag.end(); assert.strictEqual(app.el('wsb_ghost').style.display, 'none');
    } },
  { name: 'PS7 the defaults give way to a module that took the key; model text is escaped in the new panels', wp: WP, opts: ALONE,
    run(app, assert) {
      const X = app.win.WTS_schem_ext; X.checks = { key: 'checks', order: 20, slot: 'side', title: 'Other', html: () => '<p>Other checks</p>' };
      open(app, 'a1'); assert.ok(/Other checks/.test(app.find('[data-wsb-ext="checks"]').textContent)); delete X.checks;
      const S = app.win.WTS_schem, H = '<img src=x onerror=alert(1)>', m = S.clone(M(app)), t = m.strings.find((s) => s.role === 'tubing'); t.name = H; t.rows.forEach((r) => { if (r.kind !== 'tubing') r.name = H; });
      P(app).load(m, 'test'); app.flush(10); const pk = t.rows.find((r) => r.kind === 'packer').id;
      P(app).select([pk]); app.flush(5); act(app, 'rowmenu'); app.find('#wsb_fit [data-k="bottom"]').value = '3000'; act(app, 'land');
      assert.ok(P(app).state().cut && app.el('wsb_ask').textContent.includes(H)); app.input(app.el('wsb_cmd'), 'nipple at 100 ft', { change: false }); app.el('wsb_cmd').dispatchEvent(new app.win.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })); app.flush(5);
      act(app, 'addstr', 'tubing'); assert.strictEqual(app.findAll('#wsb_root img').length, 0, 'no element out of a name');
    } },
  { name: 'PS8 a typed survey and a half-filled form keep their meaning through repaints, a unit switch and the decimal comma; an untouched survey is no change', wp: WP, opts: ALONE,
    run(app, assert) {
      open(app, 'a1'); const W = app.win, F = W.WTS_schem_fmt, ta = () => app.find(D + 'textarea'), sys = (s) => { W.WTS_units.setSystem(s); app.flush(50); }, put = (k, v) => app.input(app.find(D + '[data-k="' + k + '"]'), v, { change: false }), val = (k) => app.find(D + '[data-k="' + k + '"]').value;
      try {
        act(app, 'mode', 'true'); act(app, 'survey'); app.input(ta(), 'MD Inc Azi\n0 0 0\n5000.5 0 0\n7500 45.5 90\noops 1', { change: false });
        act(app, 'zoomin'); assert.ok(/^5000\.5 0 0$/m.test(ta().value), 'a repaint leaves it');
        sys('metric'); assert.strictEqual(ta().value, '0\t0\t0\n1524.1524\t0\t0\n2286\t45.5\t90\noops 1', 'written again in metres without the heading, what cannot be read stays');
        W.WTS_a11y.decimalComma(true); app.flush(50); assert.ok(/^1524,1524\t0\t0$/m.test(ta().value) && /^2286\t45,5\t90$/m.test(ta().value), ta().value);
        act(app, 'svgo'); assert.ok(M(app).survey === null && /Line 4 is not a station/.test(app.el('wsb_msg').textContent));
        app.input(ta(), ta().value.replace('oops 1', '2400\t50\t90'), { change: false }); act(app, 'svgo');
        same(assert, M(app).survey.rows.map((r) => [r.md_ft, r.inc_deg, r.azi_deg]), [[0, 0, 0], [5000.5, 0, 0], [7500, 45.5, 90], [F.fromDisp(2400, 'length'), 50, 90]], 'exact stations');
        const raw = stored(app), u = P(app).state().undo; P(app).api().open('survey'); W.WTS_a11y.decimalComma(false); app.flush(50); sys('imperial'); assert.ok(/^7500\t45\.5\t90$/m.test(ta().value), 'an untouched box follows the units'); act(app, 'svgo');
        assert.ok(stored(app) === raw && P(app).state().undo === u && P(app).state().dialog === null && /unchanged/.test(app.el('wsb_msg').textContent), 'no change, no undo step');
        act(app, 'mode', 'simple'); act(app, 'addstr', 'casing'); put('bot', '1234'); put('jt', '40'); put('top', 'x');
        act(app, 'zoomout'); P(app).select([tub(app).rows[0].id]); act(app, 'mode', 'true'); act(app, 'view', 'tally'); act(app, 'view', 'drawing');
        same(assert, [val('top'), val('bot'), val('jt')], ['x', '1234', '40'], 'kept through every repaint');
        sys('metric'); same(assert, [val('top'), val('bot'), val('jt')], ['x', '376.12', '12.19']); sys('imperial'); sys('metric'); assert.strictEqual(val('bot'), '376.12');
        put('top', '0'); act(app, 'addgo'); assert.ok(bots(app).some((b) => b[0] === 'casing' && b[2] === 1234), JSON.stringify(bots(app)));
        act(app, 'addstr', 'openhole'); assert.ok(val('bot') !== ''); put('dia', '8-1/2'); sys('imperial'); assert.ok(val('dia') === '8.5', val('dia'));
      } finally { W.WTS_a11y.decimalComma(false); sys('imperial'); }
    } },
];
