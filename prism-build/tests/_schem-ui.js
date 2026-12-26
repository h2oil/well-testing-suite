// Where the tools of the Well Schematic stand since release 6.4 (docs/UI-PLAN.md 4.2): the tests reach them here, one place to change.
//   example wells        header, Save, "Start…", Example wells           New schematic, files      header, menu of Save or PDF
//   Select several, Probe  More                                         bottom of the string      facts line, counts on Enter
//   the well data        a tab of its own                               tools of a module         in the tool row (data-wsb-to)
'use strict';
const page = (app) => app.win.WTS_schem_page;
// the words of the status line without its buttons (All, Undo, x)
function msg(app) { const m = app.el('wsb_msg'); if (!m) return ''; let t = m.textContent; Array.from(m.querySelectorAll('button')).reverse().forEach((b) => { const x = b.textContent; if (x && t.slice(-x.length) === x) t = t.slice(0, -x.length); }); return t.trim(); }
// the menu of the row panel (the dots, or a right press on a row): one entry pressed
function rowMenu(app, act) { app.click(app.find('#wsb_side [data-act="rowmenu"]')); app.flush(5); const b = app.find('#wsb_ctx [data-act="' + act + '"]'); if (!b) throw new Error('no entry ' + act); app.click(b); app.flush(10); }
// a row of a menu: {menu: 'file' | 'first' | 'export' | '#id of the button'}; pressed as a user does, by its words
function rows(app, menu) {
  if (/^#/.test(menu)) { const b = app.find(menu); if (b.getAttribute('aria-expanded') !== 'true') { app.click(b); app.flush(10); } return Array.from(b.parentNode.querySelector('.wts-p').querySelectorAll('button')); }
  return Array.from(app.win.WTS_header.rows('schematic', menu));
}
function press(app, menu, re) {
  const hit = rows(app, menu).filter((r) => re.test(r.textContent || r.label || ''))[0];
  if (!hit) throw new Error('no row ' + re + ' in ' + menu + ': ' + rows(app, menu).map((r) => r.textContent || r.label).join(' | '));
  if (typeof hit.click === 'function') app.click(hit); else hit.run();
  app.flush(10); return hit;
}
// an example well through Start…; over own work the card asks once
function startCard(app, k) {
  const api = page(app).api(); api.open('start', { path: 'examples' }); app.flush(10);
  const c = () => Array.from(app.el('wsb_dlg').querySelectorAll('[data-v="' + k + '"]')).filter((b) => /^(?:ex|st)/.test(b.getAttribute('data-act') || ''))[0];
  if (!c()) throw new Error('no example ' + k); return c;
}
function sample(app, k) {
  const e = app.find('#wsb_empty [data-act="sample"][data-v="' + k + '"]'); if (e) { app.click(e); app.flush(30); return; }      // an empty well offers them on the page
  if (!page(app).api().open('start', { path: 'examples' })) { page(app).load(app.win.WTS_schem_lib.SAMPLES[k].build(), 'sample'); app.flush(30); return; }      // the shell on its own has no start form
  const c = startCard(app, k); app.click(c()); app.flush(30); if (page(app).state().dialog === 'start' && /Press again/.test(c().textContent)) { app.click(c()); app.flush(30); } }
function newWell(app) { press(app, 'file', /^New schematic/); const r = rows(app, 'file').filter((x) => /^Press again to clear/.test(x.label))[0]; if (r) { r.run(); app.flush(10); } }
// the bottom of the string: typed and entered (text undefined: Enter on what stands there)
function land(app, text) { const e = app.find('#wsb_fit [data-k="bottom"]'); if (text !== undefined) app.input(e, text, { change: false }); app.key(e, 'Enter'); app.flush(10); return app.find('#wsb_fit [data-k="bottom"]'); }
const well = (app) => app.find('#wsb_views [data-wsb-view="well"]');
// what a test calls the dialog: the open panel, or the tab Well data, where the well sections stand since 6.4
const dlg = (app) => { const d = app.el('wsb_dlg'); return page(app).state().dialog == null && page(app).view() === 'well' ? well(app) : d; };
const more = (app, re) => press(app, '#wsb_moreb', re);
// for the `act` of a test file: the acts that lost their button and now have another way; true = done
function tool(app, name, v) {
  if (name === 'land') { land(app); return true; }
  if (name === 'selmode') { more(app, /Select several/); return true; }
  if (name === 'probe') { more(app, /Probe/); return true; }
  if (name === 'new') { newWell(app); return true; }
  if (name === 'sample' && !app.find('#wsb_empty [data-act="sample"][data-v="' + v + '"]')) { sample(app, v); return true; }
  return false;
}
module.exports = { tool, dlg, page, rows, press, startCard, sample, newWell, land, well, more, msg, rowMenu };
