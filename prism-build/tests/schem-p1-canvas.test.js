// Release 6.0 lane P1 — the canvas of the Well Schematic Builder (prism-build/49-calc-schem.js; docs/WELL-SCHEMATIC-PLAN.md section 15 P1,
// sections 17.2 (4) and 17.3).
//   PC1  Simple | True: one model, one selection; the View menu (plan view, diameter factor, layers); the report figure and Notes follow the
//        view; no survey → an offer to add one; the pasted survey is read (heading, blank azimuth) or refused with its line
//   PC2  the preview line of a typed command stands at the depth of the dry run in both views and goes with the preview
//   PC3  the grip drags a tool to a depth in both views (exact depth, one undo step); a point far from the path means no depth; Escape cancels
//   PC4  remove the bottom rows: the question names the rows, one undo step, the string ends at the depth; keep = nothing changed; the
//        question goes when the model changes; "tubing to …" asks too
//   PC5  select (toggle, range, select mode, Ctrl + A), Ctrl + D, Alt + arrows, Enter opens the row panel, Delete of a perforation
//   PC6  row menu: right click, held finger, module slot menu:row; the click that ends a held press presses nothing
//   PC7  command box: page commands act at the first Enter, Ctrl + Enter keeps the text, the arrows recall, suggestions while typing
//   PC8  full screen: feature on, class, Escape, reset by a new render; the safe-area rule of the iPhone app
//   PC9  probe text, zoom steps, Ctrl + wheel; no imperial word in Metric with every panel open
//   PC10 True view edits need no survey record: reading and switching tabs write nothing; the figure fits (≤ 1.3 high) in both views
//   PC11 to PC13 fixes of 2026-12-22: grip offset, probe away from the well, pinch; the bottom field and its question; examples ask first
'use strict';
const UI = require('./_schem-ui.js');      // where the tools stand since 6.4
const fs = require('fs');
const path = require('path');
const WP = 'WSB-P1';
// the modules of the other page lanes take the place of the shell's own small panels and dialogs: the tests of those load without them
const ALONE = { sourceOverrides: ['ui-lib', 'ui-row', 'ui-tally', 'ui-well', 'ui-sheet', 'ui-shop'].reduce((o, k) => { o['49-calc-schem-' + k + '.js'] = null; return o; }, {}) };
const UA10 = /(?:^|[^A-Za-z0-9_])(psig|psia|psi|°F|ft\/s|ft³|ft²|ft|bbls?|BPD|STB|MMSCFD|MSCFD|MMSCF|MMscf|Mscf|MSCF|scf|SCF|gpm|lbm|lb|inH2O|mph|in²|Btu|BTU)(?![A-Za-z0-9_])/g;
const P = (app) => app.win.WTS_schem_page;
const stored = (app) => app.win.localStorage.getItem('wts_schematic');
const M = (app) => P(app).model();
const tub = (app) => M(app).strings.find((s) => s.role === 'tubing');
const row = (app, kind) => tub(app).rows.find((r) => r.kind === kind);
const dep = (app) => app.win.WTS_schem.depths(M(app), {}).byString[tub(app).id];
const topOf = (app, id) => dep(app).rows.find((r) => r.id === id).top;
function open(app, k) {
  app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300);
  if (k) { P(app).load(app.win.WTS_schem_lib.SAMPLES[k].build(), 'sample'); app.flush(10); }
}
const act = (app, a, v) => { if (UI.tool(app, a, v)) return; const b = app.find('#wsb_root [data-act="' + a + '"]' + (v != null ? '[data-v="' + v + '"]' : '')); if (!b) throw new Error('no button ' + a + ' ' + v); app.click(b); app.flush(10); };
function type(app, t, mods) { const el = app.el('wsb_cmd'); app.input(el, t, { change: false }); key(app, el, 'Enter', mods); }
function key(app, el, k, mods) { const ev = new app.win.KeyboardEvent('keydown', Object.assign({ key: k, bubbles: true, cancelable: true }, mods || {})); el.dispatchEvent(ev); app.flush(10); return ev; }
function vw(app, k, v) { const el = app.find('#wsb_vm [data-vw="' + k + '"]'); if (typeof v === 'boolean') el.checked = v; else el.value = v; app.change(el); app.flush(10); }
// the harness has no layout: the canvas is given the box of the drawing at (0, 0)
function lay(app) {
  const c = app.el('wsb_canvas'), svg = app.find('#wsb_canvas svg'), w = +svg.getAttribute('width'), h = +svg.getAttribute('height');
  c.getBoundingClientRect = () => ({ left: 0, top: 0, right: w, bottom: h, width: w, height: h, x: 0, y: 0 });
  return { w, h };
}
let T = 1000;
function ptr(app, el, type, x, y, o) {
  const ev = new app.win.PointerEvent(type, Object.assign({ bubbles: true, cancelable: true, pointerId: 7, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }, o));
  if (o && o.t != null) Object.defineProperty(ev, 'timeStamp', { value: o.t });
  el.dispatchEvent(ev); return ev;
}
// the point of the painted True view nearest to a depth, found through the page's own pointer reading
function ptAt(app, md) {
  const b = lay(app), api = P(app).api(); let best = null;
  const scan = (x0, x1, y0, y1, st) => { for (let y = y0; y <= y1; y += st) for (let x = x0; x <= x1; x += st) { const q = api.mdAt(x, y), d = q ? Math.abs(q.md - md) : 1e9; if (!best || d < best.d) best = { x, y, d, md: q ? q.md : null }; } };
  scan(4, b.w, 4, b.h, 16); const c = best; scan(c.x - 16, c.x + 16, c.y - 16, c.y + 16, 2);
  return best;
}
// Simple view: the point at exactly a depth
function yAt(app, md) { const b = lay(app), api = P(app).api(); let a = 0, z = b.h; for (let i = 0; i < 40; i++) { const y = (a + z) / 2; if (api.mdAt(300, y).md < md) a = y; else z = y; } return { x: 300, y: z }; }
const quiet = (app, assert) => assert.deepStrictEqual(app.errors ? app.errors.filter((e) => /schematic/.test(String(e))) : [], []);

module.exports = [
  { name: 'PC1 Simple | True: one model and selection; the View menu; report figure and Notes follow the view; the offer and the reader of a survey', wp: WP, opts: ALONE,
    run(app, assert) {
      open(app, 'd4');
      const pk = row(app, 'packer').id;
      P(app).select([pk]);
      const u0 = P(app).state().undo;
      assert.ok(/It is not to scale across/.test(app.el('wsb_res').textContent) && !app.find('#wsb_vm [data-vw="exag"]:not([disabled])'), 'Simple: its note, no diameter factor');
      act(app, 'mode', 'true');
      let st = P(app).state();
      assert.ok(st.mode === 'true' && st.undo === u0 + 1 && M(app).view.mode === 'true', 'one undo step');
      assert.ok(app.find('#wsb_draw [data-wsb="row"][data-id="' + pk + '"][data-sel]') || app.find('#wsb_draw [data-sel]'), 'the selection is marked');
      assert.ok(app.el('wsb_handle') && P(app).state().sel.join() === pk, 'the same selection with its handle');
      assert.ok(/Diameters/.test(app.find('#wsb_res .wsb-fig svg').textContent) && /It follows the well path: lengths to scale/.test(app.el('wsb_res').textContent), 'the report figure and the Notes follow');
      assert.ok(/Plan view/.test(app.find('#wsb_draw svg').textContent), 'plan view on');
      vw(app, 'planInset', false);
      assert.ok(M(app).view.planInset === false && !/Plan view/.test(app.find('#wsb_draw svg').textContent), 'plan view off');
      vw(app, 'exag', '50');
      assert.ok(P(app).state().exag === 50 && /Diameters \u00d750\b/.test(app.find('#wsb_draw svg').textContent) && /Diameters \u00d750\b/.test(app.find('#wsb_res .wsb-fig svg').textContent), 'the factor, on screen and in the report');
      vw(app, 'exag', '');
      assert.strictEqual(P(app).state().exag, null, 'automatic again');
      vw(app, 'labels', 'off'); assert.strictEqual(M(app).view.labels, 'off'); vw(app, 'shoes', false); assert.strictEqual(M(app).view.shoes, false);
      act(app, 'mode', 'simple');
      assert.ok(/It is not to scale across/.test(app.el('wsb_res').textContent), 'back');
      // no survey: the offer
      open(app, 'a1');
      assert.strictEqual(app.el('wsb_nosv').style.display, 'none', 'no offer in the Simple view');
      act(app, 'mode', 'true');
      assert.ok(app.el('wsb_nosv').style.display === '' && /No survey yet/.test(app.el('wsb_nosv').textContent), 'the offer');
      act(app, 'survey');
      const ta = app.find('[data-wsb-ext="survey"] textarea');
      app.input(ta, 'MD Inc Azi\n0 0 0\nabc 3', { change: false }); act(app, 'svgo');
      assert.ok(M(app).survey === null && /Line 3 is not a station/.test(app.el('wsb_msg').textContent), 'a bad line is refused by its number');
      app.input(ta, 'MD\tInc\tAzi\n0\t0\t0\n3000\t0\t\n6000\t45\t120\n10400\t45\t120', { change: false }); act(app, 'svgo');
      assert.ok(M(app).survey.rows.length === 4 && M(app).survey.rows[1].azi_deg === null && M(app).survey.rows[2].md_ft === 6000, 'four stations, a blank azimuth stays blank');
      assert.ok(app.el('wsb_nosv').style.display === 'none' && P(app).state().dialog === null, 'offer and dialog are gone');
      quiet(app, assert);
    } },
  { name: 'PC2 the preview line of a typed command stands at the depth of the dry run in both views and goes with the preview', wp: WP,
    run(app, assert) {
      open(app, 'd4');
      ['simple', 'true'].forEach((m) => {
        if (P(app).state().mode !== m) act(app, 'mode', m);
        const raw = stored(app);
        type(app, 'landing nipple at 1500 m');
        const k = P(app).state().marks;
        assert.ok(k.length === 1 && Math.abs(k[0].md - 1500 / 0.3048) < 1e-6 && stored(app) === raw, m + ': one line at the depth, nothing stored');
        const el = app.find('#wsb_marks .wsb-mk');
        assert.ok(/4,921\.26 ft/.test(el.textContent), 'its tag');
        if (m === 'true') { lay(app); const q = P(app).api().mdAt(parseFloat(el.style.left), parseFloat(el.style.top)); assert.ok(q && Math.abs(q.md - k[0].md) < 5, 'on the path: ' + JSON.stringify(q)); }
        key(app, app.el('wsb_cmd'), 'Escape');
        assert.ok(P(app).state().marks.length === 0 && !app.find('#wsb_marks .wsb-mk'), 'gone with the preview');
      });
      type(app, 'perforate 9000 to 9100 ft; mark Example at 9200 ft');
      assert.strictEqual(P(app).state().marks.map((x) => x.md).join(), '9000,9100,9200');
      quiet(app, assert);
    } },
  { name: 'PC3 the grip drags a tool to a depth in both views; far from the path there is no depth; Escape cancels', wp: WP,
    run(app, assert) {
      open(app, 'd4');
      const pk = row(app, 'packer').id;
      ['simple', 'true'].forEach((m) => {
        if (P(app).state().mode !== m) act(app, 'mode', m);
        P(app).select([pk]); app.flush(5);
        const box = lay(app), W = app.win, t0 = topOf(app, pk), raw = stored(app);
        const q = ptAt(app, 5000), q0 = m === 'simple' ? yAt(app, t0) : { x: 300, y: 300 }, grip = app.find('#wsb_handle [data-grip]');      // Simple: the grip keeps its distance from the top of the tool, so the press starts there
        const go = () => { ptr(app, grip, 'pointerdown', q0.x, q0.y); ptr(app, app.el('wsb_draw'), 'pointermove', q0.x + 10, q0.y + 10); ptr(app, app.el('wsb_draw'), 'pointermove', q.x, q.y); };
        go();
        assert.ok(P(app).state().dragging && /^Production packer to /.test(app.el('wsb_ghost').textContent), m + ': the line says where: ' + app.el('wsb_ghost').textContent);
        key(app, app.el('wsb_draw'), 'Escape');
        assert.ok(!P(app).state().dragging && stored(app) === raw, 'Escape cancels');
        ptr(app, app.el('wsb_draw'), 'pointerup', q.x, q.y); app.click(app.el('wsb_draw'));
        assert.strictEqual(P(app).state().sel.join(), pk, 'the click of that release clears nothing'); lay(app);
        if (m === 'true') {
          go(); ptr(app, app.el('wsb_draw'), 'pointermove', box.w - 1, 1);
          assert.strictEqual(app.el('wsb_ghost').style.display, 'none', 'far from the path: no line');
          ptr(app, app.el('wsb_draw'), 'pointerup', box.w - 1, 1); app.flush(5);
          assert.strictEqual(stored(app), raw, 'and a release there changes nothing');
        }
        const u = P(app).state().undo;
        go(); ptr(app, app.el('wsb_draw'), 'pointerup', q.x, q.y); app.flush(10);
        const t1 = topOf(app, pk);
        assert.ok(P(app).state().undo === u + 1 && Math.abs(t1 - q.md) < 0.2 && Math.abs(t1 * 10 - Math.round(t1 * 10)) < 1e-6, m + ': placed at ' + t1 + ', the pointer at ' + q.md);
        assert.ok(app.el('wsb_msg').textContent.includes(W.WTS_schem_fmt.depth(t1)), 'the message names the depth');
        P(app).undo(); app.flush(5);
        assert.strictEqual(topOf(app, pk), t0, 'one undo step');
      });
      quiet(app, assert);
    } },
  { name: 'PC4 remove the bottom rows: named, asked once, one undo step; keep changes nothing; "tubing to …" asks too', wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const S = app.win.WTS_schem, sid = tub(app).id, raw = stored(app), n0 = tub(app).rows.length, u = P(app).state().undo;
      const land = (v) => { app.input(app.find('#wsb_fit [data-k="bottom"]'), v, { change: false }); act(app, 'land'); };
      const want = S.op.setBottom(M(app), sid, 3000, {}).error.rows;
      land('3000');
      assert.ok(stored(app) === raw && JSON.stringify(P(app).state().cut.ids) === JSON.stringify(want), 'asked, nothing changed');
      want.forEach((id) => { const r = tub(app).rows.find((x) => x.id === id), i = tub(app).rows.indexOf(r) + 1; assert.ok(app.el('wsb_ask').textContent.includes(r.name + ' (row ' + i + ')'), 'names ' + r.name); });
      act(app, 'cutno');
      assert.ok(P(app).state().cut === null && app.el('wsb_ask').style.display === 'none' && stored(app) === raw, 'kept');
      land('3000'); act(app, 'cutgo');
      assert.ok(Math.abs(dep(app).bot - 3000) < 1e-6 && tub(app).rows.length === n0 - want.length && P(app).state().undo === u + 1, 'rows gone, landed, one step');
      assert.ok(!want.some((id) => tub(app).rows.some((r) => r.id === id)), 'exactly those rows');
      P(app).undo(); app.flush(5);
      assert.strictEqual(stored(app), raw, 'Undo brings all of it back');
      type(app, 'tubing to 5000 ft');
      assert.ok(P(app).state().cut && P(app).state().cut.md === 5000, 'the typed bottom asks too');
      P(app).commit(S.op.setDoc(M(app), { title: 'x' }), 'Title'); app.flush(5);
      assert.ok(P(app).state().cut === null && app.el('wsb_ask').style.display === 'none', 'the question goes with the model it was about');
      land('7700'); assert.ok(Math.abs(dep(app).bot - 7700) < 1e-6, 'a bottom within reach is landed at once');
      land('abc'); assert.ok(app.find('#wsb_fit [data-k="bottom"]').getAttribute('aria-invalid') === 'true' && /Give the depth/.test(app.el('wsb_fit').textContent), 'a refused value is marked');
      land('2,400 m'); assert.ok(P(app).state().cut === null ? Math.abs(dep(app).bot - 2400 / 0.3048) < 1e-6 : Math.abs(P(app).state().cut.md - 2400 / 0.3048) < 1e-6, 'a typed unit is read');
      quiet(app, assert);
    } },
  { name: 'PC5 selection by range, toggle, select mode and Ctrl + A; Ctrl + D, Alt + arrows, Enter; Delete of a perforation', wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const R = tub(app).rows.map((r) => r.id), draw = () => app.el('wsb_draw'), click = (id, o) => { const g = app.find('#wsb_draw [data-wsb="row"][data-id="' + id + '"]'); g.dispatchEvent(new app.win.MouseEvent('click', Object.assign({ bubbles: true, cancelable: true }, o))); app.flush(5); };
      const sel = () => P(app).state().sel.join();
      click(R[1]); click(R[5], { shiftKey: true });
      assert.strictEqual(sel(), R.slice(1, 6).join(), 'range');
      click(R[3], { shiftKey: true }); assert.strictEqual(sel(), R.slice(1, 4).join(), 'the range starts where it began');
      click(R[2], { ctrlKey: true }); assert.strictEqual(sel(), [R[1], R[3]].join(), 'toggle');
      act(app, 'selmode'); click(R[5]); click(R[1]); assert.strictEqual(sel(), [R[3], R[5]].join(), 'select mode'); act(app, 'selmode');
      assert.ok(key(app, draw(), 'a', { ctrlKey: true }).defaultPrevented && P(app).state().sel.length === R.length, 'Ctrl + A');
      P(app).select([R[3]]); key(app, draw(), 'ArrowUp', { altKey: true });
      assert.strictEqual(tub(app).rows[2].id, R[3], 'Alt + up');
      const kd = tub(app).rows[2].kind, nk = () => tub(app).rows.filter((r) => r.kind === kd).length, n = nk(); key(app, draw(), 'd', { ctrlKey: true }); assert.ok(nk() === n + 1 && P(app).state().undo === 3, 'Ctrl + D');
      P(app).select([R[3]]); app.flush(5); key(app, draw(), 'Enter');
      assert.strictEqual(app.win.document.activeElement.getAttribute('data-k'), 'moveto', 'Enter opens the row panel, the depth first');
      P(app).select([M(app).perfs[0].id]); key(app, draw(), 'Delete');
      assert.ok(M(app).perfs.length === 0 && /Delete/.test(app.el('wsb_msg').textContent), 'a perforation is deleted by the key');
      quiet(app, assert);
    } },
  { name: 'PC6 the row menu: right click, a held finger, the slot menu:row; the click that ends a held press presses nothing', wp: WP, opts: ALONE,
    run(app, assert) {
      open(app, 'a1');
      const pk = row(app, 'packer').id, g = () => app.find('#wsb_draw [data-wsb="row"][data-id="' + pk + '"]'), menu = () => P(app).state().menu;
      const ev = new app.win.MouseEvent('contextmenu', { bubbles: true, cancelable: true }); g().dispatchEvent(ev); app.flush(5);
      assert.ok(ev.defaultPrevented && menu() === pk && P(app).state().sel.join() === pk && /Edit this row/.test(app.el('wsb_ctx').textContent), 'right click');
      key(app, app.find('#wsb_ctx button'), 'Escape'); assert.strictEqual(menu(), null, 'Escape closes it');
      lay(app);
      const raw = stored(app), hold = (ms) => { ptr(app, g(), 'pointerdown', 100, 100, { pointerType: 'touch', t: 1000 }); ptr(app, g(), 'pointerup', 100, 100, { pointerType: 'touch', t: 1000 + ms }); };
      hold(200); assert.strictEqual(menu(), null, 'a tap is no held press');
      hold(600); assert.strictEqual(menu(), pk, 'a held press');
      app.click(app.find('#wsb_ctx [data-act="cxdel"]')); app.flush(5);
      assert.ok(stored(app) === raw && menu() === pk, 'the click of the same press is not a press on the menu');
      app.find('#wsb_ctx').dispatchEvent(new app.win.PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
      app.click(app.find('#wsb_ctx [data-act="cxdel"]')); app.flush(5);
      assert.ok(!tub(app).rows.some((r) => r.id === pk) && menu() === null, 'the next one is');
      const seen = [];
      app.win.WTS_schem_ext.zrow = { key: 'zrow', slot: 'menu:row', title: 'Row', html: (api, arg) => '<button type="button" data-act="zz">Mine ' + (arg ? arg.ids.length : 0) + '</button>', act: (n, el, api) => { seen.push(n); return true; } };
      app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300);
      assert.ok(!app.find('#wsb_tb [data-wsb-menu="row"]'), 'no menu of its own in the tool row since 6.4: the dots of the row panel open it');
      const nip = row(app, 'nipple').id; P(app).select([nip]); app.flush(5); act(app, 'rowmenu');
      assert.ok(/^Mine 1$/.test(app.el('wsb_ctx').textContent), 'a module fills the menu'); act(app, 'zz'); assert.ok(seen.join() === 'zz' && menu() === null, 'and gets its press');
      delete app.win.WTS_schem_ext.zrow;
      quiet(app, assert);
    } },
  { name: 'PC7 command box: page commands at the first Enter, Ctrl + Enter keeps the text, the arrows recall, suggestions while typing', wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const box = app.el('wsb_cmd'), raw = stored(app);
      type(app, 'select the packer'); assert.ok(P(app).state().sel.join() === row(app, 'packer').id && box.value === '', 'select');
      type(app, 'zoom 50 %'); assert.strictEqual(P(app).state().zoom, 0.5); type(app, 'whole well'); assert.strictEqual(P(app).state().fit, true); type(app, 'tally'); assert.strictEqual(P(app).view(), 'tally');
      type(app, 'drawing'); assert.strictEqual(P(app).view(), 'drawing'); type(app, 'assemblies');
      assert.ok(/not available|assemblies/i.test(app.el('wsb_msg').textContent) || P(app).view() !== 'drawing', 'a view that is not there is said'); assert.strictEqual(stored(app), raw, 'nothing was changed');
      type(app, 'nipple at 5000 ft', { ctrlKey: true });
      assert.ok(stored(app) !== raw && box.value === 'nipple at 5000 ft' && !P(app).state().pending, 'applied at once, the text stays');
      box.value = ''; key(app, box, 'ArrowUp'); assert.strictEqual(box.value, 'nipple at 5000 ft'); key(app, box, 'ArrowUp'); assert.ok(box.value !== 'nipple at 5000 ft', 'the entry before');
      key(app, box, 'ArrowDown'); key(app, box, 'ArrowDown'); assert.strictEqual(box.value, '', 'past the last one the box is empty');
      app.input(box, 'pack', { change: false }); app.flush(5);
      const sug = app.findAll('#wsb_chips [data-act="fill"]'); assert.ok(sug.length > 0 && sug.length <= 8, 'suggestions'); app.click(sug[0]); app.flush(5); assert.ok(/^packer/.test(box.value) && !P(app).state().pending, 'a press fills the box, nothing is run');
      act(app, 'cmdhelp'); assert.ok(app.findAll('#wsb_help .wsb-hb').length === app.win.WTS_schem_cmd.HELP.length, 'what can be typed');
      quiet(app, assert);
    } },
  { name: 'PC8 full screen: the feature, its class, Escape, gone with a new render; the safe-area rule of the iPhone app', wp: WP,
    run(app, assert) {
      open(app, 'a1');
      assert.strictEqual(app.win.WTS_schem.FEATURES.fullscreen, true);
      const ed = () => app.find('#wsb_root .wsb-ed');
      act(app, 'full'); assert.ok(P(app).state().full && ed().classList.contains('wsb-full') && app.find('[data-act="full"]').getAttribute('aria-label') === 'Leave full screen');
      key(app, app.el('wsb_draw'), 'Escape'); assert.ok(!P(app).state().full && !ed().classList.contains('wsb-full'), 'Escape leaves it');
      act(app, 'full'); app.click(app.find('#sidebar .nav-btn[data-p="schematic"]')); app.flush(300); assert.strictEqual(P(app).state().full, false, 'a new render starts in the page');
      const ios = fs.readFileSync(path.join(__dirname, '..', '..', 'ios-app', 'ios-additions', 'ios-styles.css'), 'utf8'), m = /html\.ios-app #wsb_root \.wsb-ed\.wsb-full \{([^}]*)\}/.exec(ios);
      assert.ok(m, 'the iOS rule'); ['top', 'right', 'bottom', 'left'].forEach((s) => assert.ok(m[1].includes('env(safe-area-inset-' + s + ')'), s));
      quiet(app, assert);
    } },
  { name: 'PC9 probe, zoom steps and Ctrl + wheel; no imperial word in Metric with every panel open, in both views', wp: WP,
    run(app, assert) {
      open(app, 'd4'); app.win.WTS_units.setSystem('metric'); app.flush(50);
      act(app, 'zoom100'); act(app, 'zoomin'); assert.strictEqual(P(app).state().zoom, 1.25); act(app, 'zoomout'); act(app, 'zoomout'); assert.strictEqual(P(app).state().zoom, 0.75); act(app, 'zoom100'); assert.strictEqual(P(app).state().zoom, 1);
      const w = new app.win.Event('wheel', { bubbles: true, cancelable: true }); Object.assign(w, { deltaY: -100, ctrlKey: true, clientX: 10, clientY: 10 }); app.el('wsb_draw').dispatchEvent(w); app.flush(5);
      assert.ok(w.defaultPrevented && P(app).state().zoom > 1.1, 'Ctrl + wheel zooms'); act(app, 'zoom100');
      ['simple', 'true'].forEach((m) => {
        if (P(app).state().mode !== m) act(app, 'mode', m);
        P(app).select([row(app, 'packer').id]); app.flush(5); lay(app);
        const q = m === 'true' ? ptAt(app, 3000) : { x: 300, y: 300 };
        ptr(app, app.find('#wsb_draw svg'), 'pointermove', q.x, q.y, { buttons: 0 });
        assert.ok(/ m MD, .* m TVD, .*°.*Tubing/.test(app.el('wsb_probe').textContent), m + ': ' + app.el('wsb_probe').textContent);
        ['addstr:casing', 'addstr:work', 'survey', 'dlg:startcasing', 'dlg:describe'].forEach((a) => {
          const [k, v] = a.split(':');
          if (k === 'dlg') P(app).api().open(v); else act(app, k, v);
          const t = app.find('#wsb_root .wsb-ed').textContent; UA10.lastIndex = 0;
          assert.deepStrictEqual((t.match(UA10) || []).filter((x) => !/^\W*$/.test(x)), [], m + ' ' + a);
          assert.ok(!/NaN|undefined|Infinity|\[object/.test(t), 'no broken text');
        });
        P(app).api().close();
      });
      quiet(app, assert);
    } },
  { name: 'PC10 reading, tabs and pointer moves write nothing; the report figure is at most 1.3 times as high as wide in both views', wp: WP,
    run(app, assert) {
      open(app, 'd4'); act(app, 'mode', 'true');
      const raw = stored(app), c0 = P(app).test.counts().calcs; lay(app);
      act(app, 'view', 'tally'); act(app, 'view', 'drawing'); lay(app);
      for (let i = 0; i < 20; i++) ptr(app, app.find('#wsb_draw svg'), 'pointermove', 100 + i, 100 + i, { buttons: 0 });
      assert.ok(stored(app) === raw && P(app).test.counts().calcs === c0, 'nothing written, no recalculation');
      Object.keys(app.win.WTS_schem_lib.SAMPLES).forEach((k) => ['simple', 'true'].forEach((m) => {
        P(app).load(app.win.WTS_schem_lib.SAMPLES[k].build(), 'sample'); app.flush(5); if (m === 'true') act(app, 'mode', 'true');
        const s = app.find('#wsb_res .wsb-fig svg'), w = +s.getAttribute('width'), h = +s.getAttribute('height');
        assert.ok(h <= 1.3 * w + 1 && h <= 681, k + ' ' + m + ' ' + w + ' x ' + h);
      }));
      quiet(app, assert);
    } },
  { name: 'PC11 a small slip of the grip in the Simple view never moves the tool the other way; a tap away from the well says so; a pinch ends the press', wp: WP,
    run(app, assert) {
      open(app, 'a1');
      const pk = row(app, 'packer').id, t0 = topOf(app, pk), top = ptAt(app, t0), at = ptAt(app, t0 + 6);
      [-8, 8].forEach((dy) => {
        P(app).select([pk]); app.flush(5); lay(app);
        const y = at.y + 5; ptr(app, app.find('#wsb_handle [data-grip]'), 'pointerdown', top.x, y); ptr(app, app.el('wsb_draw'), 'pointermove', top.x, y + dy); ptr(app, app.el('wsb_draw'), 'pointerup', top.x, y + dy); app.flush(5);
        const t1 = topOf(app, pk); assert.ok(dy < 0 ? t1 < t0 : t1 >= t0 && t1 < t0 + 3, dy + ' px: ' + t0 + ' to ' + t1);
        if (t1 !== t0) { P(app).undo(); app.flush(5); }
      });
      open(app, 'd4'); act(app, 'mode', 'true'); act(app, 'probe'); const b = lay(app), q = ptAt(app, 3000);
      const tap = (x, y) => { app.find('#wsb_draw svg').dispatchEvent(new app.win.MouseEvent('click', { bubbles: true, clientX: x, clientY: y })); app.flush(5); };
      tap(q.x, q.y); assert.ok(/ ft MD, /.test(app.el('wsb_probe').textContent), app.el('wsb_probe').textContent);
      tap(b.w - 1, 1); assert.ok(/^No depth here/.test(app.el('wsb_probe').textContent) && app.el('wsb_hair').style.display === 'none', app.el('wsb_probe').textContent); act(app, 'probe'); act(app, 'mode', 'simple');
      const box = app.el('wsb_draw'), te = (t, pts) => { const e = new app.win.Event(t, { bubbles: true, cancelable: true }); e.touches = pts.map((x) => ({ clientX: x, clientY: 200 })); box.dispatchEvent(e); };
      act(app, 'zoom100'); lay(app); ptr(app, app.find('#wsb_draw svg'), 'pointerdown', 100, 200, { pointerType: 'touch' }); te('touchmove', [100, 160]); te('touchmove', [60, 200]); te('touchend', []); app.flush(5);
      assert.ok(P(app).state().zoom > 1, 'zoomed'); P(app).commit(app.win.WTS_schem.op.setView(M(app), { mode: 'true' }), 'True view'); app.flush(5);
      assert.ok(/Diameters/.test(app.find('#wsb_draw svg').textContent), 'a change after the pinch is drawn at once');
      quiet(app, assert);
    } },
  { name: 'PC12 the bottom field: an unedited text changes nothing; the question belongs to the value in the field; no question for a bottom that cannot be reached', wp: WP,
    run(app, assert) {
      open(app, 'd4');
      const raw = stored(app), u = P(app).state().undo, fld = () => app.find('#wsb_fit [data-k="bottom"]'), land = (v) => { app.input(fld(), v, { change: false }); act(app, 'land'); }, cut = () => P(app).state().cut;
      act(app, 'land'); assert.ok(stored(app) === raw && P(app).state().undo === u && /ends at this depth already/.test(app.el('wsb_msg').textContent), 'no change, no undo step');
      land('9000'); assert.strictEqual(cut().md, 9000);
      land('12 psi'); assert.ok(cut() === null && app.el('wsb_ask').style.display === 'none' && fld().getAttribute('aria-invalid') === 'true', 'the question went with its value');
      land('3000 m'); assert.ok(Math.abs(cut().md - 3000 / 0.3048) < 1e-6 && P(app).state().message === null && !fld().getAttribute('aria-invalid') && app.find('#wsb_fit .wsb-f-n').textContent === '', 'and the error with its own');
      land('0'); assert.ok(cut() === null && /cannot be above its top \(26\.25 ft\)/.test(app.el('wsb_msg').textContent) && stored(app) === raw, 'above the hanger: ' + app.el('wsb_msg').textContent);
      land('26.3'); assert.ok(cut() === null && /would cut through /.test(app.el('wsb_msg').textContent) && stored(app) === raw, 'refused straight away: ' + app.el('wsb_msg').textContent);
      quiet(app, assert);
    } },
  { name: 'PC13 an example (Start…) asks before it replaces own work, not when an untouched example is on the page', wp: WP,
    run(app, assert) {
      open(app); const it = (k) => UI.startCard(app, k), go = (c) => { app.click(c()); app.flush(10); }, shut = () => app.el('wsb_dlg').style.display === 'none';
      go(it('a1')); assert.ok(shut() && /A-1/.test(M(app).doc.title)); act(app, 'mode', 'true'); go(it('b2')); assert.ok(/B-2/.test(M(app).doc.title), 'examples follow one another');
      P(app).commit(app.win.WTS_schem.op.setDoc(M(app), { title: 'Mine' }), 'Title'); app.flush(5); const raw = stored(app);
      let c = it('d4'); const was = c().textContent; go(c); assert.ok(stored(app) === raw && /Press again to replace/.test(c().textContent), 'asked');
      const a = () => Array.from(app.el('wsb_dlg').querySelectorAll('[data-v="a1"]'))[0]; go(a); assert.ok(stored(app) === raw && c().textContent === was && /Press again/.test(a().textContent), 'the question moves on');
      P(app).api().close(); app.flush(5); const neu = () => UI.rows(app, 'file').filter((r) => /New schematic|Press again to clear/.test(r.label))[0];
      neu().run(); assert.ok(stored(app) === raw && /^Press again to clear/.test(neu().label)); assert.ok(/^New schematic/.test(neu().label), 'a question nobody answered is gone the next time');
      c = it('d4'); go(c); go(c); assert.ok(/D-4/.test(M(app).doc.title), 'the second press loads it'); P(app).undo(); assert.strictEqual(stored(app), raw, 'Undo');
      quiet(app, assert);
    } },
];
