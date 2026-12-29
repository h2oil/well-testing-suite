// Release 6.3, review of W0b (docs/UI-PLAN.md 3.2, 3.9, 3.14): what the check of the new header, the unit button and the dashboard found.
//   WR1  a unit picked before the number counts: in an empty field, and typed over a converted value; another typed unit takes over
//   WR2  the box opens in the word that was pressed (mPa·s), and shows in which unit a bare number is read
//   WR3  a press in the entry box is a press at its field: the Units menu and the ⋯ panel stay open; site pressure rounded on the screen, exact in the store
//   WR4  every command of the header does something, on the wide page and on the phone
//   WR5  the search box: fields in a closed fold and in a tab the page draws itself are opened; a field that is off or hidden by the page is not listed
//   WR6  dashboard: a result that says FAIL is marked, a page whose inputs were changed stands under "Inputs changed" until Calculate, also after a reload
//   WR7  number fields in tables have no small arrows; ui-check takes 15 px off where a field has them and opens the tabs a page draws itself
//   WR8  a text that is cut shows itself as tooltip or on a press; a menu made as a fold is moved back into the page
'use strict';

const fs = require('fs'), path = require('path'), F = require('./_ui63-frame');
const WP = 'V63W0B';
const btn = (app, id) => app.$(id).nextElementSibling;
const box = (app) => app.find('.wts-ue input'), said = (app) => app.find('.wts-ue-r').textContent, on = (app) => app.findAll('.wts-ue-u .on').map((b) => b.textContent).join();
const pick = (app, u) => app.click(app.findAll('.wts-ue-u button').filter((b) => b.textContent === u)[0]);
const put = (app, v) => { const b = box(app); b.value = v; b.dispatchEvent(new app.win.InputEvent('input', { bubbles: true })); };
const enter = (app) => F.key(app, box(app), 'Enter');
const near = (assert, a, b, m) => assert.ok(Math.abs(parseFloat(a) / b - 1) < 1e-6, m + ': ' + a + ' for ' + b);
const calc = (app) => app.click(Array.from(app.$('pgBody').querySelectorAll('button[onclick]')).filter((b) => /^calc/.test(b.getAttribute('onclick')))[0]);

module.exports = [
  {
    name: 'WR1 a unit pressed before the number: 283 in 10³ Sm³/d is 9994.07 MSCFD, 150 typed over a converted value is 150 bar; a typed unit takes over',
    wp: WP,
    run(app, assert) {
      app.flush(5); const U = app.win.WTS_units;
      ['imperial', 'metric'].forEach((sys) => {
        app.storage.removeItem('wtspref_entry_unit'); U.setSystem(sys); F.go(app, 'chokeperf'); app.input('ck_qmg', ''); const q = app.$('ck_qmg'), gas = sys === 'metric' ? 'MMSCFD' : '10³ Sm³/d';
        app.click(btn(app, 'ck_qmg')); assert.ok(on(app), 'the unit of the field is marked'); pick(app, gas); assert.strictEqual(on(app), gas, sys); assert.strictEqual(box(app).value, ''); assert.strictEqual(said(app), 'Type a number in ' + gas + '.');
        put(app, '283'); assert.strictEqual(on(app), gas); assert.match(said(app), /read as /); enter(app); near(assert, F.stored(app, q), sys === 'metric' ? 283000 : 9994.06712623, sys + ' empty field');
        F.go(app, 'aga3'); const el = app.$('a_Ps'); U.openEntry(el, '500 psig'); enter(app); app.storage.removeItem('wtspref_entry_unit'); app.click(btn(app, 'a_Ps')); pick(app, 'bar(g)'); assert.strictEqual(box(app).value, '34.4738 bar(g)'); assert.strictEqual(said(app).replace(/ .*(psig|kPa\(g\)).*/, ' $1'), sys === 'metric' ? '= kPa(g)' : '= psig');
        put(app, '150'); assert.strictEqual(on(app), 'bar(g)'); enter(app); near(assert, F.stored(app, el), 2175.56600642, sys + ' typed over');
        // the box opens in the last unit used, and a number typed over it is in that unit
        app.click(btn(app, 'a_Ps')); assert.strictEqual(box(app).value, '150 bar(g)'); put(app, '10'); assert.strictEqual(on(app), 'bar(g)'); near(assert, said(app).replace(/[^\d.].*?(?=\d)/, '').replace(/,/g, ''), sys === 'metric' ? 1000 : 145.038, 'read in bar');
        put(app, '10 psig'); assert.strictEqual(on(app), 'psig'); put(app, '10'); assert.strictEqual(on(app), sys === 'metric' ? 'kPa(g)' : 'psig', 'a typed unit that was taken away again: the unit of the field'); F.key(app, box(app), 'Escape'); near(assert, F.stored(app, el), 2175.56600642, 'Esc');
        // a number first, then the unit: as before
        app.click(btn(app, 'a_Ps')); put(app, '200'); pick(app, 'kPa(g)'); assert.strictEqual(box(app).value, '200 kPa(g)'); F.key(app, box(app), 'Escape');
      });
      U.setSystem('imperial');
    },
  },
  {
    name: 'WR2 Metric: the viscosity box opens in mPa·s, the word on the button, and each of the two names marks itself',
    wp: WP,
    run(app, assert) {
      app.flush(5); const U = app.win.WTS_units; U.setSystem('metric'); F.go(app, 'aga3'); const was = F.stored(app, app.$('a_mu')); assert.strictEqual(btn(app, 'a_mu').textContent, 'mPa·s');
      app.click(btn(app, 'a_mu')); assert.strictEqual(box(app).value, '0.012 mPa·s'); assert.strictEqual(on(app), 'mPa·s'); pick(app, 'cp'); assert.strictEqual(box(app).value, '0.012 cp'); assert.strictEqual(on(app), 'cp'); pick(app, 'mPa·s'); assert.strictEqual(on(app), 'mPa·s'); enter(app); assert.strictEqual(F.stored(app, app.$('a_mu')), was);
      assert.strictEqual(U.parseEntry('viscosity', '2 centipoise').value, 2); assert.strictEqual(U.parseEntry('viscosity', '2 mPa.s').value, 2); U.setSystem('imperial');
    },
  },
  {
    name: 'WR3 a press in the entry box leaves the menu of its field open; 0.95 bar reads 13.779 psia or 95 kPa(a), 13.778579675 is kept',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, P = W.WTS_baseConditions.patm, down = (e) => e.dispatchEvent(new W.PointerEvent('pointerdown', { bubbles: true })), D = W.document; F.go(app, 'aga3'); const el = app.$('wtsSetPatm');
      const set = () => { W.WTS_shell.openSettings(); const t = app.$('wtsSet').textContent; W.WTS_shell.closeSettings(); return t; };
      [['pgUnitsBtn', () => !app.$('pgUnitsPanel').hidden], ['pgMoreBtn', () => app.find('.page-header').classList.contains('ph-more')]].forEach(([b, open]) => {
        P.set(null); app.storage.removeItem('wtspref_entry_unit'); app.click(app.$(b)); assert.ok(open(), b); app.click(btn(app, 'wtsSetPatm')); const u = app.findAll('.wts-ue-u button').filter((x) => x.textContent === 'bar(a)')[0]; down(u); app.click(u); assert.ok(open(), b + ' stays open');
        put(app, '0.95'); const ok = app.findAll('.wts-ue-f button').filter((x) => x.textContent === 'Set')[0]; down(ok); app.click(ok); app.flush(50); assert.ok(open(), b + ' after Set'); assert.strictEqual(D.activeElement, el); near(assert, P.get(), 13.778579675, 'site pressure');
        el.blur(); D.dispatchEvent(new W.CustomEvent('wts:site-patm-changed')); assert.strictEqual(W.WTS_units.displayValue(el), '13.779'); assert.strictEqual(F.stored(app, el), String(P.get()), 'exact behind it'); down(app.$('pgTitle')); assert.ok(!open(), 'a press on the page closes it');
      });
      assert.match(set(), /Site pressure: 13\.779 psia/); W.WTS_units.setSystem('metric'); app.flush(50); assert.match(set(), /Site pressure: 95 kPa\(a\)/); assert.strictEqual(W.WTS_units.displayValue(el), '95'); assert.strictEqual(F.stored(app, el), String(P.get())); W.WTS_units.setSystem('imperial'); P.set(null);
    },
  },
  {
    name: 'WR4 every command of the header does something; on the phone "Hide or show the menu" opens the drawer and leaves the stored choice alone',
    wp: WP,
    async run(app, assert) {
      app.flush(5); const W = app.win, D = W.document, H = W.WTS_header, cls = (c) => D.body.classList.contains(c), sys = () => W.WTS_units.getSystem(), page = (r) => () => app.hook.page() === r;
      const hit = {}; ['exportPagePDF', 'exportPageXLSX', 'exportPagePNG', 'exportPageCSV', 'exportPageJSON', 'copyPageResults', 'PRiSM_analyse'].forEach((n) => { assert.strictEqual(typeof W[n], 'function', n); W[n] = () => { hit[n] = 1; }; }); app.find('#wts_quick_report_host button').addEventListener('click', () => { hit.qr = 1; });
      ['save', 'saveas', 'open', 'new'].forEach((a) => app.find('[data-wts-project-toolbar] [data-act="' + a + '"]').addEventListener('click', (e) => { hit[a] = 1; e.stopImmediatePropagation(); e.preventDefault(); }, true)); app.find('#wts_well_host').addEventListener('click', (e) => { const x = e.target.closest('[data-mw]'); if (x) { hit['well ' + x.getAttribute('data-mw')] = 1; e.stopPropagation(); } }, true);
      const h = (k) => () => hit[k], units = (id) => () => D.activeElement && D.activeElement.id === id && !app.$('pgUnitsPanel').hidden;
      const want = { save: h('save'), saveAs: h('saveas'), open: h('open'), new: h('new'), pdf: h('exportPagePDF'), workbook: h('exportPageXLSX'), charts: h('exportPagePNG'), csv: h('exportPageCSV'), json: h('exportPageJSON'), copy: h('copyPageResults'), quickReport: h('qr'), templates: () => !!app.find('.wts-rt-ov'), switchWell: page('wells'), newWell: h('well new'), renameWell: h('well rename'), compareWells: page('wells'),
        fieldUnits: () => sys() === 'imperial', metric: () => sys() === 'metric', units: () => sys() === 'metric', standard: units('wts_base_select'), patm: units('wtsSetPatm'), decimalComma: () => W.WTS_a11y.decimalComma(), menu: () => cls('nav-off'), analyse: () => hit.PRiSM_analyse && page('prism')(), settings: () => !!app.$('wtsSet'), helpPage: () => page('help')() || !!(W.WTS_help.dock && W.WTS_help.dock.isOpen()), help: page('help') };
      assert.deepStrictEqual(Object.keys(want).sort(), Array.from(H.table(), (c) => c.id).sort(), 'every command has its proof here');
      Array.from(H.table()).forEach((c) => { W.WTS_units.setSystem(c.id === 'fieldUnits' ? 'metric' : 'imperial'); W.WTS_a11y.decimalComma(false); W.WTS_ui.closeMenus(); F.go(app, 'aga3'); W.WTS_sidebar.show(); assert.ok(!want[c.id](), c.id + ': not so before'); c.run(); app.flush(60); assert.ok(want[c.id](), c.id + ': done'); if (app.$('wtsSet')) W.WTS_shell.closeSettings(); app.findAll('.wts-rt-ov').forEach((o) => o.remove()); });
      W.WTS_units.setSystem('imperial'); F.go(app, 'aga3'); app.resize(390, 844); W.localStorage.removeItem('wts_ui_nav_hidden'); H.table().filter((c) => c.id === 'menu')[0].run(); assert.ok(app.$('sidebarOverlay').classList.contains('show'), 'the drawer is open'); assert.strictEqual(app.storage.getItem('wts_ui_nav_hidden'), null); W.closeMobileSidebar();
    },
  },
  {
    name: 'WR5 the search box opens the fold or the tab a field stands in, and leaves out what is off or hidden by the page',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, S = W.WTS_shell, D = W.document, f = (q) => { S.openPalette(q); const l = Array.from(S.search(q)).filter((x) => x.kind === 'field'); S.closePalette(true); return l; };
      F.go(app, 'aga3'); const fold = F.mk(app, 'div', 'card', '<details><summary>More</summary><div class="fg-item"><label>Zy folded one</label><input type="number" id="zy_a"></div></details>'); app.$('pgBody').appendChild(fold);
      const hit = f('zy folded')[0]; assert.ok(hit, 'listed'); const d = app.$(hit.id.slice(6)).closest('details'); assert.ok(d && !d.hasAttribute('open')); hit.run(); assert.ok(d.hasAttribute('open'), 'the fold is open'); assert.strictEqual(D.activeElement.id, hit.id.slice(6)); assert.ok(D.activeElement.classList.contains('wts-ring'));
      F.go(app, 'testlog'); const tag = f('WHP tag')[0]; assert.ok(tag, 'listed'); tag.run(); assert.ok(!app.$('tl_dlg_hist').hidden, 'its box is open (6.6)'); assert.strictEqual(D.activeElement.id, tag.id.slice(6)); assert.ok(D.activeElement.classList.contains('wts-ring')); app.click(app.$('tl_dlg_hist').querySelector('[data-x]'));
      W.WTS_panes.open('testlog', 'readings'); const st = f('gap')[0]; assert.ok(st, 'a field of a tab that is not open (6.6)'); st.run(); assert.strictEqual(W.WTS_panes.list().filter((x) => x.key === 'testlog')[0].id, 'setup'); assert.strictEqual(D.activeElement.id, st.id.slice(6));
      F.go(app, 'prv'); app.click(app.$('prvt2')); const mw = f('molecular weight')[0]; assert.match(mw.label, / · Gas \/ Vapor$/); mw.run(); assert.ok(app.$('prvt1').classList.contains('active'), 'its tab is open'); assert.strictEqual(D.activeElement.id, 'pg_mw');
      F.go(app, 'aga3'); const el = app.$('a_Ps'); el.disabled = true; assert.ok(!f('static pressure').some((x) => x.id === 'field:a_Ps'), 'a field that is off'); el.disabled = false; assert.ok(f('static pressure').some((x) => x.id === 'field:a_Ps'));
      const g = F.mk(app, 'div', 'card', '<details><summary>More</summary><div style="display:none"><div class="fg-item"><label>Zz hidden one</label><input type="number" id="zz_a"></div></div><div class="fg-item"><label>Zz folded one</label><input type="number" id="zz_b"></div></details>'); app.$('pgBody').appendChild(g); assert.deepStrictEqual(f('zz').map((x) => x.id), ['field:zz_b']);
    },
  },
  {
    name: 'WR6 dashboard: FAIL is ⚠ and stands first, changed inputs have their own row with the press that is missing; Calculate clears it; a reload keeps both',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, S = W.WTS_shell, row = (k) => (app.findAll('#wtsJobDash .v5-dash-row').map((r) => r.textContent.trim()).filter((t) => t.indexOf(k) === 0)[0] || '').slice(k.length);
      F.go(app, 'sephand'); calc(app); app.flush(2000); assert.match(app.$('pgBody').textContent, /FAIL/); F.bare(app, 'aga3'); calc(app); app.flush(2000); F.go(app, 'home'); assert.strictEqual(S.status('sephand').state, 'warn'); assert.match(S.status('sephand').text, /FAIL — \d failures|^✗ .* < target/); assert.ok(S.status('sephand').text.length <= 80); assert.strictEqual(S.status('aga3').state, 'result'); assert.strictEqual(row('Pages'), '⚠ Separator Handling✓ AGA-3 Gas Metering');
      F.bare(app, 'aga3'); calc(app); app.flush(2000); app.input('a_Ps', '700'); app.flush(2000); assert.ok(app.$('pgStaleChip')); F.go(app, 'home'); assert.strictEqual(row('Inputs changed'), '⚠ AGA-3 Gas Metering'); assert.strictEqual(row('Pages'), '⚠ Separator Handling'); assert.match(app.find('[data-v5nav=aga3]').title, /press Calculate/);
      const b = require('./_harness').loadApp({ fromSources: !!app.fromSources, storage: app.storage }); b.flush(5); F.go(b, 'home'); assert.strictEqual(b.win.WTS_shell.status('aga3').state, 'stale', 'after a reload'); assert.strictEqual(b.win.WTS_shell.status('sephand').state, 'warn');
      F.bare(app, 'aga3'); calc(app); assert.ok(!app.$('pgStaleChip'), 'the chip goes with the press'); app.flush(2000); assert.ok(!app.$('pgStaleChip')); F.go(app, 'home'); assert.strictEqual(row('Inputs changed'), ''); assert.match(row('Pages'), /✓ AGA-3 Gas Metering/);
    },
  },
  {
    name: 'WR7 number fields in tables have no small arrows; ui-check knows the 15 px of the arrows and the tabs of the pages, and fails when they do not open',
    wp: WP,
    run(app, assert) {
      const css = Array.from(app.win.document.querySelectorAll('style'), (s) => s.textContent).join('\n') || fs.readFileSync(path.join(__dirname, '..', '..', 'well-testing-app.html'), 'utf8'); assert.match(css, /\.page-body table input\[type=number\]\{-moz-appearance:textfield;appearance:textfield\}/);
      const src = fs.readFileSync(path.join(__dirname, '..', 'ui-check-forms.js'), 'utf8'); assert.match(src, /appearance !== 'textfield' \? 15 : 0/);
      const C = require('./_ui63-cases.js'); Object.entries({ fluid: 2, units: 9, integrity: 5, bottomsup: 1 }).forEach(([r, n]) => assert.ok(C[r].kit || C[r].tabs >= n, r));
      // the walk itself, on the real page, without a browser: page.evaluate runs in the window of the harness
      const T = require('../ui-check-tabs.js'), D = app.win.document; app.flush(5); app.win.WTS_processForms = undefined; C.prv.tabs = 3; F.go(app, 'prv');      // the page as it draws itself: in its form of 6.6 it has the tabs of the kit
      const pg = { evaluate: async (f, a) => app.win.eval('(' + f.toString() + ')')(app.toWin ? app.toWin(a) : a) }, seen = [];
      return T.walk([pg], 'prv', async () => { app.flush(20); }, async (n) => { seen.push(n + ':' + D.querySelector('#prv_tabs .active').textContent); }).then((o) => {
        assert.deepStrictEqual(seen, ['Steam:Steam', 'Liquid:Liquid', 'Inlet Line Check:Inlet Line Check']); assert.strictEqual(o.n, 3); assert.strictEqual(o.bad.length, 0); assert.ok(app.$('prvt1').classList.contains('active'), 'back on the first tab');
        app.$('prv_tabs').remove(); return T.walk([pg], 'prv', async () => {}, async () => {});
      }).then((o) => assert.match(o.bad.join(), /only 0 tabs of the page were opened, it has 3/)).finally(() => { delete C.prv.tabs; });
    },
  },
  {
    name: 'WR8 a cut text gets its full wording as tooltip and loses it when it fits; a press shows it on touch; a fold menu that opens outside the page is moved back',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win; F.go(app, 'aga3'); const g = app.$('pgBody'), size = (e, o) => Object.keys(o).forEach((k) => Object.defineProperty(e, k, { value: o[k], configurable: true })), over = (e) => e.dispatchEvent(new W.PointerEvent('pointerover', { bubbles: true }));
      const c = F.mk(app, 'div', 'card', '<div id="cu_a" style="overflow:hidden">downstream of the  choke</div><div id="cu_b" style="overflow:hidden" title="own words">short words</div>'); g.appendChild(c); const a = app.$('cu_a'), b = app.$('cu_b'); a.style.overflowX = b.style.overflowX = 'hidden';
      size(a, { scrollWidth: 200, clientWidth: 90 }); size(b, { scrollWidth: 200, clientWidth: 90 }); over(a); assert.strictEqual(a.title, 'downstream of the choke'); over(b); assert.strictEqual(b.title, 'own words'); a.textContent = 'after the choke'; over(a); assert.strictEqual(a.title, 'after the choke'); size(a, { scrollWidth: 90 }); over(a); assert.ok(!a.title, 'it fits again');
      const m = F.mk(app, 'details', '', '<summary>View</summary><div style="position:absolute">rows</div>'); g.appendChild(m); const p = m.lastChild, r = (l, w) => () => ({ left: l, right: l + w, top: 0, bottom: 10, width: w, height: 10, x: l, y: 0 });
      g.getBoundingClientRect = r(0, 820); p.getBoundingClientRect = r(-198, 264); m.getBoundingClientRect = r(24, 42); m.setAttribute('open', ''); m.dispatchEvent(new W.Event('toggle')); assert.strictEqual(p.style.left, '-16px', '8 px from the left edge of the page'); assert.strictEqual(p.style.right, 'auto');
      p.getBoundingClientRect = r(300, 264); m.dispatchEvent(new W.Event('toggle')); assert.strictEqual(p.style.left, '', 'one that fits stays where the page puts it');
      // on touch a press shows a cut text in the reminder line; a box with a drawing or a table that is wider than its box is no cut text (the P&ID on a phone)
      app.resize(390, 844); app.flush(20); const note = () => { const n = app.find('.pg-note'); return n ? n.textContent.trim() : ''; }; size(a, { scrollWidth: 200 }); app.click(a); app.flush(20); assert.match(note(), /after the choke/); app.win.WTS_ui.clear('wtsFull'); app.flush(20);
      const d = F.mk(app, 'div', '', '<div><svg><text>WH-101 3000 psig</text></svg></div>'); g.appendChild(d); d.style.overflowX = 'hidden'; size(d, { scrollWidth: 900, clientWidth: 360 }); app.click(d.firstChild); app.click(d.querySelector('text')); app.flush(20); assert.ok(!/WH-101/.test(note()), 'nothing of the drawing stands in the line');
    },
  },
];
