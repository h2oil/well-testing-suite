// Release 6.3, W0a (docs/UI-PLAN.md 3.2, 3.4): the menus of the header on the real page.
//   UM1  Save ▾: state line, the module's rows on top, the file commands; a row closes the menu first; a menu inside the cloud row stays open
//   UM2  Units ▾: Field units / Metric, standard conditions, Sm³ basis only in Metric, number format; a change does not close it, a page drawn again neither
//   UM3  PDF ▾: five rows in a fixed order, rows of the module before and behind them or in their place; the PDF button names what it gives
//   UM4  one menu in the whole app: well, Save, Units, PDF, ⋯; Esc, a press outside and a page change close it
//   UM5  the list of the well: full name in the tooltip and on the phone, two names that differ only at the end can be told apart
//   UM6  the messages of the cloud part of the web page stand where every message stands, not over the tools of the header
'use strict';

const F = require('./_ui63-frame');
const WP = 'V63W0A';
const vis = (l) => Array.from(l).filter((e) => !e.closest('[hidden]'));
const words = (p) => vis(p.querySelectorAll('.wts-row,.wts-h')).map((e) => (e.classList.contains('wts-h') ? '# ' : '') + e.textContent.trim());
const down = (app, el) => el.dispatchEvent(new app.win.PointerEvent('pointerdown', { bubbles: true }));

module.exports = [
  {
    name: 'UM1 Save ▾: the state of the project, the rows of the module, New, Open, Save as; a pressed row closes it; the list of the cloud lies open in the panel, in the narrow panel after a press',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, hit = [], tb = app.find('[data-wts-project-toolbar]'), ar = tb.querySelector('[data-role=filebtn]'), p = tb.querySelector('.wts-file-p'); F.go(app, 'aga3');
      assert.ok(p.hidden); assert.ok(/new, open, save as/i.test(ar.getAttribute('aria-label'))); app.click(ar); assert.ok(!p.hidden); assert.deepStrictEqual(words(p), ['New project', 'Open…', 'Save as…']);
      assert.match(p.firstElementChild.textContent, /^Well 1 · No project file yet\. Kept in this browser/); app.click(ar); assert.ok(p.hidden);
      W.WTS_header.items('aga3', { file: () => [{ label: 'Open plate list…', run: () => hit.push('list') }] }); app.click(ar); assert.deepStrictEqual(words(p), ['# AGA-3 Gas Metering', 'Open plate list…', 'New project', 'Open…', 'Save as…']); app.click(p.querySelector('[data-role=file] .wts-row')); assert.deepStrictEqual(hit, ['list']); assert.ok(p.hidden, 'closed by its row');
      F.go(app, 'choke'); app.click(ar); assert.deepStrictEqual(words(p), ['New project', 'Open…', 'Save as…'], 'the rows of another page are gone'); W.confirm = () => false; app.click(p.querySelector('[data-act=new]')); assert.ok(p.hidden, 'closed before the question');
      // a registered row whose label is only a symbol shows its title; a label that ends with ▾ is a list of its own: the row has the name of the list, the list lies open when the menu opens (two presses, as before 6.3), and the panel stays until something is picked
      W.WTS_project.registerToolbarItems([{ id: 'tst_cloud', label: '☁ ▾', title: 'Cloud projects: save, open', run: (e, b) => { const m = F.mk(app, 'div', '', '<button type="button">Save to cloud</button>'); m.setAttribute('role', 'menu'); m.firstChild.addEventListener('click', () => hit.push('cloud')); b.parentNode.appendChild(m); } }]);
      const c = p.querySelector('[data-item=tst_cloud]'), lists = () => p.querySelectorAll('[data-role=items] [role=menu]'); assert.strictEqual(c.textContent.replace('▾', ''), 'Cloud projects'); assert.strictEqual(c.title, 'Cloud projects: save, open'); assert.strictEqual(lists().length, 0);
      app.click(ar); assert.ok(!p.hidden, 'the panel is open'); assert.strictEqual(lists().length, 1, 'and the list in it'); app.click(ar); assert.ok(p.hidden); app.click(ar); assert.strictEqual(lists().length, 1, 'once, also the second time'); app.click(lists()[0].querySelector('button')); assert.deepStrictEqual(hit, ['list', 'cloud']); assert.ok(p.hidden);
      const more = () => app.find('.page-header').classList.contains('ph-more'); lists()[0].remove(); app.click(app.$('pgMoreBtn')); assert.strictEqual(lists().length, 0, 'the narrow panel holds everything: here the list waits for a press'); app.click(c); assert.ok(more(), 'the narrow panel stays open too'); app.click(p.querySelector('[data-role=items] [role=menu] button')); assert.ok(!more()); W.WTS_project.unregisterToolbarItem('tst_cloud');
    },
  },
  {
    name: 'UM2 Units ▾: system, standard conditions, Sm³ basis in Metric only, number format; it stays open while the page behind it is drawn again',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, b = app.$('pgUnitsBtn'), p = app.$('pgUnitsPanel'), t = () => b.textContent.replace(/\s+/g, ' ').trim(); F.go(app, 'chokeflow'); assert.strictEqual(t(), 'Field units ▾'); app.click(b); assert.ok(!p.hidden);
      assert.deepStrictEqual(Array.from(p.querySelectorAll('.wts-h'), (e) => e.textContent), ['Units', 'Standard conditions of gas', 'Numbers']); assert.deepStrictEqual(['wts_units_imperial', 'wts_units_metric'].map((i) => app.$(i).textContent), ['Field units', 'Metric']); assert.ok(/Imperial/.test(app.$('wts_units_imperial').title), 'the old word for one release');
      const gas = () => app.$('wts_gasbasis_select').style.display !== 'none'; assert.ok(!gas()); app.click(app.$('wts_units_metric')); app.flush(50); assert.strictEqual(W.WTS_units.getSystem(), 'metric'); assert.strictEqual(t(), 'Metric units ▾'); assert.ok(gas()); assert.ok(!p.hidden, 'a change does not close it'); assert.strictEqual(app.$('wts_units_metric').getAttribute('aria-pressed'), 'true');
      const body = app.$('pgBody').firstElementChild; app.click(app.$('wts_dec_comma')); app.flush(50); assert.ok(W.WTS_a11y.decimalComma()); assert.notStrictEqual(app.$('pgBody').firstElementChild, body, 'the page was drawn again'); assert.ok(!p.hidden, 'and the panel is still open'); assert.strictEqual(app.$('wts_dec_comma').textContent, '1,234.51234,5');
      app.click(app.$('wts_dec_comma')); app.click(app.$('wts_units_imperial')); app.flush(50); ['wts_units_imperial', 'wts_units_metric', 'wts_dec_comma', 'wts_base_select'].forEach((i) => assert.ok(!app.$(i).getAttribute('style'), i + ' has no inline style')); assert.ok(p.getAttribute('role') === 'group' && !p.querySelector('[role=menuitem]'), 'a panel with fields is no menu');
    },
  },
  {
    name: 'UM3 PDF ▾: Workbook, Charts, CSV, JSON, Copy results; rows of the module first, behind or alone; the button names its file',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, b = app.$('pgExportBtn'), p = app.$('pgExportPanel'), pdf = app.find('#exportBtns [data-pdf]'), five = ['Workbook.xlsx', 'Charts.png', 'CSV table.csv', 'JSON data.json', 'Copy results'], hit = []; F.go(app, 'aga3');
      ['exportPagePDF', 'exportPagePNG', 'exportPageCSV', 'exportPageJSON', 'exportPageXLSX', 'copyPageResults'].forEach((n) => { W[n] = () => hit.push(n); }); app.click(b); assert.deepStrictEqual(words(p), five); assert.strictEqual(pdf.title, 'Report as PDF');
      Array.from(p.querySelectorAll('[data-role=common] .wts-row')).forEach((r) => { app.click(r); assert.ok(p.hidden); app.click(b); }); app.click(pdf); assert.deepStrictEqual(hit, ['exportPageXLSX', 'exportPagePNG', 'exportPageCSV', 'exportPageJSON', 'copyPageResults', 'exportPagePDF']);
      const only = { first: () => [{ label: 'Sheet as PDF' }], export: () => [{ head: 'Lists' }, { label: 'Tally', hint: '.csv', run: () => hit.push('tally') }], only: false }; W.WTS_header.items('aga3', only); F.go(app, 'aga3'); assert.strictEqual(pdf.title, 'Sheet as PDF');
      if (p.hidden) app.click(b); assert.deepStrictEqual(words(p), ['Sheet as PDF'].concat(five, ['# Lists', 'Tally.csv'])); app.click(p.querySelector('[data-role=export] .wts-row')); assert.strictEqual(hit.pop(), 'tally'); assert.ok(p.hidden);
      only.only = true; app.click(b); assert.deepStrictEqual(words(p), ['Sheet as PDF', '# Lists', 'Tally.csv'], 'in the place of the common rows'); F.go(app, 'choke'); assert.ok(p.hidden, 'a page change closes it'); app.click(b); assert.deepStrictEqual(words(p), five); assert.strictEqual(pdf.title, 'Report as PDF');
      F.go(app, 'home'); assert.strictEqual(app.$('exportBtns').style.display, 'none', 'nothing to export here');
    },
  },
  {
    name: 'UM4 one menu in the whole app; Esc gives the focus back, a press outside and a page change close it',
    wp: WP,
    run(app, assert) {
      app.flush(5); const D = app.win.document, B = { well: app.$('wts_well_menu_btn'), file: app.find('[data-role=filebtn]'), units: app.$('pgUnitsBtn'), pdf: app.$('pgExportBtn'), more: app.$('pgMoreBtn') }, open = () => Object.keys(B).filter((k) => B[k].getAttribute('aria-expanded') === 'true').join(); F.go(app, 'aga3');
      ['well', 'file', 'units', 'pdf', 'more', 'well'].forEach((k) => { app.click(B[k]); assert.strictEqual(open(), k); }); assert.ok(!app.$('wts_well_menu').hasAttribute('hidden')); F.key(app, D.activeElement || B.well, 'Escape'); assert.strictEqual(open(), ''); assert.ok(app.$('wts_well_menu').hasAttribute('hidden')); assert.strictEqual(D.activeElement, B.well);
      app.click(B.pdf); down(app, app.$('pgBody')); assert.strictEqual(open(), ''); app.click(B.units); F.go(app, 'choke'); assert.strictEqual(open(), ''); app.click(B.more); assert.ok(app.find('.page-header').classList.contains('ph-more')); app.click(app.$('pgWellBtn')); assert.strictEqual(open(), 'well', 'from the narrow panel to the well menu');
      // "Why?" has no room beside the title of a phone: it stands in the narrow panel when there is a result to explain
      F.key(app, B.well, 'Escape'); app.click(B.more); const why = app.$('pgWhyBtn'), ex = app.$('pgExplainBtn'); assert.strictEqual(why.hidden, ex.hidden); app.click(B.more); F.go(app, 'flowline'); app.win.WTS_explain.syncHeader('flowline'); assert.ok(!ex.hidden); app.click(B.more); assert.ok(!why.hidden); app.click(why); assert.strictEqual(open(), ''); assert.ok(app.win.WTS_explain.isOpen()); app.win.WTS_explain.close();
      F.key(app, B.pdf, 'ArrowDown'); assert.strictEqual(open(), 'pdf'); assert.match(D.activeElement.textContent, /^Workbook/); F.key(app, D.activeElement, 'End'); assert.match(D.activeElement.textContent, /^Copy results/); F.key(app, D.activeElement, 'Escape'); assert.strictEqual(D.activeElement, B.pdf);
    },
  },
  {
    name: 'UM5 two wells whose names differ only at the end can be told apart: tooltip of the list, logo bar of the phone, first line of Save ▾',
    wp: WP,
    run(app, assert) {
      app.flush(5); const W = app.win, long = 'Jebel Hafeet appraisal, sidetrack number '; F.go(app, 'aga3'); W.WTS_wells.create(long + '7'); app.flush(50); const read = () => { app.click(app.find('[data-role=filebtn]')); const s = app.find('.wts-status-l').textContent; app.click(app.find('[data-role=filebtn]')); return [app.$('wts_well_select').title, app.find('.mob-well').textContent, s].join('|'); };
      const a = read(); W.WTS_wells.create(long + '8'); app.flush(50); const b = read(); a.split('|').forEach((t) => assert.ok(t.indexOf(long + '7') >= 0, t)); b.split('|').forEach((t) => assert.ok(t.indexOf(long + '8') >= 0, t)); assert.strictEqual(app.$('wts_well_select').getAttribute('aria-label'), 'Well');
    },
  },
  {
    name: 'UM6 "Saved to the cloud" is told like any finished action and goes with the next message or page, a failure stands in the reminder line; the box of its own over the header is not shown',
    wp: WP, opts: false,
    run(app0, assert, ctx) {
      const made = []; function MO(cb) { this.cb = cb; made.push(this); } MO.prototype = { observe(t) { this.t = t; }, disconnect() { this.t = null; }, takeRecords() { return []; } };
      const app = ctx.loadApp({ globals: { MutationObserver: MO } }), D = app.win.document, seen = (t, nodes) => made.filter((m) => m.t === t).forEach((m) => m.cb([{ type: 'childList', target: t, addedNodes: nodes, removedNodes: [] }], m));
      try {
        app.flush(5); F.go(app, 'aga3'); const box = D.createElement('div'), msg = () => (D.querySelector('.wts-msg span') || {}).textContent || '', note = () => (D.querySelector('#pgNote .pg-note-t') || {}).textContent || '';
        box.className = 'acct-toast rp-skip'; box.setAttribute('role', 'status'); D.body.appendChild(box); const say = (t, kind) => { box.textContent = t; box.setAttribute('data-kind', kind || ''); };      // as 66-account.js toast() does it
        say('Saved to the cloud (version 1).'); seen(D.body, [box]); assert.strictEqual(box.style.display, 'none'); assert.strictEqual(msg(), 'Saved to the cloud (version 1).');
        say('Saved to the cloud (version 2).'); seen(box, []); assert.strictEqual(msg(), 'Saved to the cloud (version 2).'); assert.strictEqual(D.querySelectorAll('.wts-msg').length, 1);
        say('You are offline: save this project to a file first.', 'err'); seen(box, []); assert.strictEqual(note(), 'You are offline: save this project to a file first.'); assert.strictEqual(D.querySelector('#pgNote').getAttribute('role'), 'alert');
        say('Saved to the cloud (version 3).'); seen(box, []); assert.strictEqual(note(), '', 'the failure is over'); assert.strictEqual(msg(), 'Saved to the cloud (version 3).'); F.go(app, 'choke'); assert.strictEqual(msg(), '', 'gone with the page'); assert.ok(box.isConnected !== false, 'the box itself stays, its owner writes into it');
        // another box with a role of its own is left alone
        const other = D.createElement('div'); other.setAttribute('role', 'status'); other.textContent = 'x'; D.body.appendChild(other); seen(D.body, [other]); assert.notStrictEqual(other.style.display, 'none');
      } finally { app.dispose(); }
    },
  },
];
