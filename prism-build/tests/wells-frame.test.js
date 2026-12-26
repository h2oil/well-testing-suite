// Release 6.6, lane T1 — Well Comparison in its new form (29-multiwell.js renderPage, 49-calc-batch-ui.js; docs/UI-PLAN.md 5.3).
// The size of things is looked at by ui-check.js, the equality of the reports by ui-check.js --compare.
'use strict';
const WP = 'V66T1';
const plain = (x) => JSON.parse(JSON.stringify(x));
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const put = (app, r) => app.storage.setItem('wts_mw_results', JSON.stringify({ v: 1, r }));
function three(app) {
  const W = app.win.WTS_wells;
  put(app, { oilgas: { oil: 1820, gas: 2410, gor: 1324 } }); W.rename(W.active(), 'Alpha-7H'); W.create('Beta-2'); app.flush(60);
  put(app, { gasdeliv: { aof: 45210 } }); W.create('Gamma <b>'); app.flush(60); app.hook.nav('wells'); app.flush(80); return W;
}
const rowOf = (app, k) => app.find('#mw_table tr[data-row="' + k + '"]');

module.exports = [
  {
    name: 'WEF1 three tabs; results without a value stand behind one line and stay in the table of the report',
    wp: WP,
    run(app, assert) {
      three(app); const p = app.win.WTS_panes.list().filter((x) => x.key === 'wells')[0]; assert.deepStrictEqual(plain(p.ids), ['compare', 'tree', 'batch']);
      assert.ok(!rowOf(app, 'oil').classList.contains('is-none')); assert.ok(!rowOf(app, 'aof').classList.contains('is-none')); assert.ok(rowOf(app, 'dfK').classList.contains('is-none')); assert.ok(!rowOf(app, 'src').classList.contains('is-none'));
      const n = app.findAll('#mw_table tr.is-none').length, b = app.el('mw_none'); assert.strictEqual(txt(b), n + ' results without a value'); assert.match(b.getAttribute('title'), /Skin alert/);
      assert.ok(app.el('mw_table').classList.contains('is-short')); app.click(b); assert.ok(!app.el('mw_table').classList.contains('is-short')); assert.strictEqual(b.getAttribute('aria-expanded'), 'true'); app.click(b); assert.ok(app.el('mw_table').classList.contains('is-short'));
      const m = JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false })); ['Permeability k (DFIT after-closure)', 'Skin alert', 'Rate source'].forEach((x) => assert.ok(m.includes(x), x)); assert.match(m, /"head":\["Result","Alpha-7H","Beta-2","Gamma b ✓"\]/);
      assert.ok(!/results without a value|opens that well|Add field/.test(m)); assert.match(m, /marks the active well/); assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'WEF2 a well is opened by its name in the head, by click and by Enter; "+ Well" and "Share snapshot" stand in the tool row',
    wp: WP, opts: { prompt: 'Delta-4' },
    run(app, assert) {
      const W = three(app); app.click(app.find('[data-mw-open="w1"]')); app.flush(80); assert.strictEqual(W.active(), 'w1');
      const l = app.find('[data-mw-open="w2"]'); assert.strictEqual(l.getAttribute('role'), 'link'); assert.strictEqual(l.getAttribute('tabindex'), '0'); app.key(l, 'Enter'); app.flush(80); assert.strictEqual(W.active(), 'w2'); assert.strictEqual(app.find('[data-mw-open="w2"]'), null, 'the open well is no link');
      const bar = app.find('#mw_root .wts-bar'); assert.ok(bar.querySelector('[data-mw-act="snap"]')); app.click(bar.querySelector('[data-mw-act="new"]')); app.flush(80); assert.strictEqual(W.list().length, 4); assert.strictEqual(W.list()[3].name, 'Delta-4');
    },
  },
  {
    name: 'WEF3 no result in any well: a sentence says what to do; the fields and pads keep their tab after a change',
    wp: WP, opts: { prompt: 'North' },
    run(app, assert) {
      app.hook.nav('wells'); app.flush(80); assert.match(txt(app.find('.mw-empty')), /^No result yet in any well\. Open a calculator page/); assert.ok(!/No result yet/.test(JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false }))));
      app.win.WTS_panes.open('wells', 'tree'); app.click(app.find('[data-mw-tree="addf"]')); app.flush(40); assert.strictEqual(txt(app.el('mw_tree_msg')), 'Field added.'); const p = app.win.WTS_panes.list().filter((x) => x.key === 'wells')[0]; assert.strictEqual(p.id, 'tree');
      assert.ok(!/\bf1\b/.test(txt(app.el('mw_tree'))), 'no program key on the screen'); three(app); assert.strictEqual(app.find('.mw-empty'), null);
    },
  },
  {
    name: 'WEF4 Batch run: a line until there are results, the same file can be chosen again',
    wp: WP,
    async run(app, assert) {
      app.hook.nav('wells'); app.flush(80); assert.ok(!app.el('bt_none').hidden); const f = app.el('bt_file'), T = JSON.stringify(app.win.WTS_calcApi.example()); let n = 0;
      const file = { name: 'cases.json', size: T.length, text: () => { n++; return Promise.resolve(T); } }; const pick = () => { Object.defineProperty(f, 'files', { value: [file], configurable: true }); f.value = 'cases.json'; app.fire(f, 'change'); };
      pick(); assert.strictEqual(f.value, ''); pick(); assert.strictEqual(n, 2); assert.strictEqual(txt(app.el('bt_name')), 'cases.json');
      for (let i = 0; i < 5; i++) await null; assert.strictEqual(app.el('bt_text').value, T); app.click('bt_run'); for (let i = 0; i < 400 && !app.el('bt_table'); i++) { app.flush(50); await null; } assert.ok(app.el('bt_table'), 'results'); assert.ok(app.el('bt_none').hidden); assert.strictEqual(txt(app.el('bt_name')), 'cases.json', 'still there after the run'); assert.strictEqual(txt(app.el('bt_of')), 'From cases.json'); assert.ok(!/cases\.json/.test(JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false }))), 'the report as before');
      const run = app.el('bt_run'); assert.ok(!run.classList.contains('wts-b--main')); app.input('bt_text', T + ' '); assert.ok(run.classList.contains('wts-b--main')); assert.match(txt(app.el('bt_prog')), /^The case file has changed\. The results are those of the last run\.$/);
    },
  },
  {
    name: 'WEF5 Fields and pads: the focus goes to the new field and stays with the control that was used',
    wp: WP,
    run(app, assert) {
      const W = app.win.WTS_wells; app.win.prompt = () => 'Alpha'; app.hook.nav('wells'); app.flush(80); const b = app.find('[data-mw-tree="addf"]'); b.focus(); app.click(b); app.flush(20); const f = W.tree().fields[0].id, a = app.document.activeElement;
      assert.strictEqual(a.getAttribute('data-mw-tree') + ' ' + a.getAttribute('data-node'), 'ren ' + f); const s = app.find('[data-mw-move]'); s.focus(); s.value = f; app.fire(s, 'change'); app.flush(20); assert.strictEqual(app.document.activeElement, app.find('[data-mw-move]')); assert.match(txt(app.el('mw_tree_msg')), /^Moved/);
    },
  },
  {
    name: 'CIF1 Client & Well Info: a file that is no picture leaves the logo of before; an opened session file is said after the page was drawn again',
    wp: WP,
    run(app, assert) {
      app.hook.nav('clientinfo'); app.flush(80); const W = app.win, ci = () => JSON.parse(app.storage.getItem('h2oil_client_info') || '{}'), up = (type, text) => { W.uploadClientLogo({ files: [new W.File([text], 'x.png', { type })], value: 'x' }); app.flush(50); };
      up('image/png', 'good'); const was = ci().clientLogo; assert.match(was, /^data:image\/png/); assert.strictEqual(txt(app.el('ci_logo_say')), '');
      const Img = W.Image; W.Image = function () { const o = {}; Object.defineProperty(o, 'src', { set() { o.onerror(); } }); return o; }; up('image/png', 'broken'); W.Image = Img; assert.strictEqual(ci().clientLogo, was); assert.ok(app.find('#ci_logo_preview img'), 'still in sight'); assert.match(txt(app.el('ci_logo_say')), /no picture.*The logo of before stays/);
      up('text/plain', 'words'); assert.strictEqual(ci().clientLogo, was);
      const f = new W.File([JSON.stringify({ _format: 'H2Oil_WTS_Session_v1', h2oil_client_info: { client: 'Client Energy Ltd' } })], 'old.txt', { type: 'text/plain' }); W.importSession({ files: [f], value: 'x' }); app.flush(100); assert.strictEqual(app.el('ci_client').value, 'Client Energy Ltd'); assert.match(txt(app.find('.wts-msg')), /^Session restored, 1 module from old\.txt/); assert.match(txt(app.el('ci_kept')), /Session file opened/);
    },
  },
];
