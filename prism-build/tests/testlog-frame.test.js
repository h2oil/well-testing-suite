// Release 6.6, lane T1 — the Test Data Sheet in its new form (49-calc-testlog.js, 49-calc-testcost-ui.js; docs/UI-PLAN.md 5.3). Known answers without a browser;
// the size of things is looked at by ui-check.js, the equality of the reports by ui-check.js --compare.
'use strict';
const WP = 'V66T1';
const plain = (x) => JSON.parse(JSON.stringify(x));
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const open = (app) => { app.hook.nav('testlog'); app.flush(60); };
const cell = (app, r, k) => app.find('#tl_grid [data-r="' + r + '"][data-k="' + k + '"]');
const at = (app) => { const e = app.document.activeElement; return e && e.getAttribute ? e.getAttribute('data-k') || e.id : ''; };
const stored = (app) => JSON.parse(app.storage.getItem('wts_testlog_rows') || '{"rows":[]}');
const page = (app) => app.win.WTS_testlog_page;
const row = (t, c, q, more) => Object.assign({ t, choke_64: c, whp_psig: 1000 + t, oil: { rate_stbd: q }, gas: { rate_mscfd: q } }, more || {});
const seed = (app, rows, view) => { app.storage.setItem('wts_testlog_rows', JSON.stringify(Object.assign({ v: 1, rows }, view ? { view } : {}))); app.storage.setItem('wts_page_testlog', JSON.stringify({ f: { tl_oilmode: 'rate', tl_gasmode: 'rate', tl_watmode: 'rate' } })); };
const type = (app, r, k, v) => { app.input(cell(app, r, k), v); app.flush(10); };
const msg = (app) => txt(app.el('tl_msg'));
const undo = (app) => { const b = app.findAll('.wts-msg button').filter((x) => txt(x) === 'Undo')[0]; if (!b) throw new Error('no Undo'); app.click(b); app.flush(20); };
const menu = (app, id, re) => { app.click('tl_bar_' + id); const b = app.findAll('#tl_bar_' + id + ' + .wts-p .wts-row').filter((x) => re.test(txt(x)))[0]; if (!b) throw new Error('no row ' + re); return b; };

module.exports = [
  {
    name: 'TLF1 + Reading: the step of the sheet goes on, the choke stays, the focus stands in the first empty reading; a row with the offered time and choke alone is not stored and not counted, one with a typed choke is',
    wp: WP,
    run(app, assert) {
      open(app); app.click('tl_add'); app.flush(10);
      assert.strictEqual(cell(app, 0, 't').value, '0'); assert.strictEqual(at(app), 'whp_psig'); assert.strictEqual(stored(app).rows.length, 0); assert.ok(app.find('#tl_grid tr[data-r="0"]').classList.contains('tl-draft'));
      assert.strictEqual(app.win.WTS_testlog.rows().length, 0); assert.strictEqual(app.win.WTS_calcRegistry.testlog.status().state, 'empty'); type(app, 0, 't', '0'); assert.strictEqual(stored(app).rows.length, 0, 'the offered time again: still nothing');
      type(app, 0, 'choke_64', '24'); assert.deepStrictEqual(stored(app).rows, [{ t: 0, choke_64: 24 }], 'what somebody typed is kept'); assert.ok(!app.find('#tl_grid tr[data-r="0"]').classList.contains('tl-draft'));
      type(app, 0, 'whp_psig', '900'); assert.deepStrictEqual(stored(app).rows, [{ t: 0, choke_64: 24, whp_psig: 900 }]); assert.ok(!app.find('#tl_grid tr[data-r="0"]').classList.contains('tl-draft'));
      app.click('tl_add'); app.flush(10); assert.strictEqual(cell(app, 1, 't').value, '1', 'one hour for the second row'); assert.strictEqual(cell(app, 1, 'choke_64').value, '24');
      app.click('tl_add'); app.flush(10); assert.strictEqual(app.findAll('#tl_grid tbody tr').length, 2, 'the grey row is taken, no second one');
      type(app, 1, 't', '0.5'); type(app, 1, 'whp_psig', '905'); app.click('tl_add'); app.flush(10); assert.strictEqual(cell(app, 2, 't').value, '1', 'the last step was 30 min');
      type(app, 2, 'whp_psig', '910'); app.click('tl_add'); app.flush(10); assert.strictEqual(cell(app, 3, 't').value, '1.5'); assert.strictEqual(txt(app.el('tl_count')), '3 readings');
      app.hook.nav('aga3'); app.flush(20); assert.strictEqual(plain(app.win.WTS_testlog.rows()).length, 3); open(app); assert.strictEqual(app.findAll('#tl_grid tbody tr').length, 3, 'the grey row went with the page');
      assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'TLF2 keys: Enter goes to the next measured reading of the row and at last to + Reading; ↑ ↓ stay in the column, Esc gives the old value back',
    wp: WP,
    run(app, assert) {
      seed(app, [row(0, 16, 100), row(1, 16, 100), row(2, 16, 100)]); open(app);
      const go = ['whp_psig', 'wht_F', 'sep_psig', 'sep_F', 'oil.rate_stbd', 'bsw_pct', 'gas.rate_mscfd', 'water.rate_bwpd'], c0 = cell(app, 1, 't'); c0.focus(); app.fire(c0, 'focusin');
      const seen = []; for (let i = 0; i < 9; i++) { app.key(app.document.activeElement, 'Enter'); seen.push(at(app)); }
      assert.deepStrictEqual(seen, go.concat(['tl_add']), 'choke, event and the worked-out columns are passed over');
      const c = cell(app, 1, 'whp_psig'); c.focus(); app.fire(c, 'focusin'); app.key(c, 'ArrowDown'); assert.strictEqual(app.document.activeElement, cell(app, 2, 'whp_psig')); app.key(cell(app, 2, 'whp_psig'), 'ArrowDown'); assert.strictEqual(app.document.activeElement, cell(app, 2, 'whp_psig'), 'the last row'); app.key(cell(app, 2, 'whp_psig'), 'ArrowUp'); assert.strictEqual(app.document.activeElement, cell(app, 1, 'whp_psig'));
      const d = cell(app, 1, 'whp_psig'); app.fire(d, 'focusin'); d.value = '77'; app.key(d, 'Escape'); assert.strictEqual(d.value, '1001'); assert.strictEqual(stored(app).rows[1].whp_psig, 1001);
      d.value = '1234'; app.key(d, 'Enter'); assert.strictEqual(stored(app).rows[1].whp_psig, 1234); assert.strictEqual(at(app), 'wht_F');
    },
  },
  {
    name: 'TLF3 what a cell reads: units, fractions, minutes and dates; what cannot be is refused with name, limits and unit',
    wp: WP,
    run(app, assert) {
      open(app); const R = (k, t) => plain(page(app).read(k, t)), v = (k, t) => R(k, t).v;
      assert.near(v('whp_psig', '150 bar'), 150 * 14.503773773, 1e-3); assert.match(R('whp_psig', '150 bar').say, /^150 bar = 2,175\.6 psig$/); assert.near(v('whp_psig', '1000 psia'), 1000 - 14.696, 1e-9); assert.near(v('wht_F', '40 °C'), 104, 1e-9);
      assert.strictEqual(v('choke_64', '1/2"'), 32); assert.strictEqual(v('choke_64', '32/64'), 32); assert.near(v('choke_64', '12.7 mm'), 32, 1e-9); assert.strictEqual(v('t', '2:30'), 2.5); assert.strictEqual(v('t', '90 min'), 1.5);
      assert.strictEqual(v('clock', '14:30'), '14:30'); assert.strictEqual(v('clock', '20.04.2026 14:30'), '2026-04-20T14:30'); assert.match(R('clock', '5/12/2026 14:30').say, /5 Dec 2026 14:30 \(day first\)/); assert.match(R('clock', 'noon').why, /^Clock needs a time or a day with its time/); assert.ok(R('clock', '25:10').why);
      assert.strictEqual(R('bsw_pct', '120').why, 'BS&W goes from 0 to 100 %'); assert.match(R('whp_psig', '40000').why, /^Wellhead pressure goes from -14\.7 to 30,000 psig$/); assert.strictEqual(R('oil.m1_bbl', '-5').why, 'Oil meter reading cannot be below zero');
      assert.match(R('whp_psig', 'abc').why, /needs a number/); assert.match(R('whp_psig', '150 foo').why, /unit “foo” is not known for Wellhead pressure/); assert.strictEqual(R('whp_psig', '').v, null);
    },
  },
  {
    name: 'TLF4 a refused entry leaves the sheet as it was and the cell shows the value that counts',
    wp: WP,
    run(app, assert) {
      seed(app, [row(0, 16, 100), row(1, 16, 100)]); open(app); const was = app.storage.getItem('wts_testlog_rows');
      type(app, 1, 'whp_psig', '99999'); assert.strictEqual(cell(app, 1, 'whp_psig').value, '1001'); type(app, 1, 'whp_psig', '12x'); assert.strictEqual(cell(app, 1, 'whp_psig').value, '1001'); assert.strictEqual(app.storage.getItem('wts_testlog_rows'), was);
      // looking at a cell in Metric and leaving it changes nothing
      app.win.WTS_units.setSystem('metric'); app.flush(20); const c = cell(app, 1, 'whp_psig'); assert.strictEqual(c.value, '6901.7'); app.fire(c, 'focusin'); assert.strictEqual(c.value, '6901.65476'); app.fire(c, 'focusout'); assert.strictEqual(app.storage.getItem('wts_testlog_rows'), was); app.win.WTS_units.setSystem('imperial');
    },
  },
  {
    name: 'TLF5 Undo brings back rows and keeps what was typed since: clear, delete, paste into cells, paste of a table',
    wp: WP,
    run(app, assert) {
      const T = [row(0, 16, 100), row(1, 16, 110), row(2, 16, 120)]; seed(app, T); open(app); const S = () => stored(app).rows;
      app.click(menu(app, 'more', /^Clear the sheet/)); app.flush(20); assert.strictEqual(S().length, 0); app.click('tl_add'); app.flush(10); type(app, 0, 'whp_psig', '5');
      undo(app); assert.deepStrictEqual(S().map((r) => r.whp_psig), [1000, 1001, 1002, 5], 'the old rows and the new one');
      app.findAll('#tl_grid .tl-sel')[1].checked = true; app.findAll('#tl_grid .tl-sel')[2].checked = true; app.click(menu(app, 'more', /^Delete 2 ticked rows/)); app.flush(20); assert.deepStrictEqual(S().map((r) => r.whp_psig), [1000, 5]); undo(app); assert.deepStrictEqual(S().slice(0, 3), T);
      page(app).paste('9\t\t\t\t40\t800\n10', 2, 0); app.flush(20); assert.strictEqual(S()[2].whp_psig, 800); assert.strictEqual(S()[3].t, 10); undo(app); assert.deepStrictEqual(S().slice(0, 3), T); assert.strictEqual(S()[3].t, 0);
      app.input('tl_paste', 't (h)\tWHP (psig)\n7\t700\n8\t710'); app.click('tl_paste_go'); app.click('tl_pv_ok'); app.flush(20); assert.strictEqual(S().length, 6); undo(app); assert.strictEqual(S().length, 4); assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'TLF6 columns: those in use stand there, a set adds its own, the choice is stored beside the rows only when one was made; hidden values are said',
    wp: WP,
    run(app, assert) {
      seed(app, [row(0, 16, 100, { csg_psig: 300 }), row(1, 16, 100)]); open(app); const V = () => plain(page(app).visible());
      assert.deepStrictEqual(V(), ['t', 'event.type', 'choke_64', 'whp_psig', 'wht_F', 'csg_psig', 'sep_psig', 'sep_F', 'oil.rate_stbd', 'bsw_pct', 'gas.rate_mscfd', 'water.rate_bwpd']);
      type(app, 0, 'whp_psig', '1000.5'); assert.deepStrictEqual(Object.keys(stored(app)), ['v', 'rows'], 'as until 6.5'); type(app, 0, 'csg_psig', ''); assert.ok(V().includes('csg_psig'), 'it does not go away under the fingers'); type(app, 0, 'csg_psig', '300');
      app.click(menu(app, 'col', /^Clean-up/)); app.flush(20); assert.ok(V().includes('sand_pptb') && V().includes('cl_ppm')); assert.deepStrictEqual(stored(app).view, { set: 'clean', on: [], off: [] });
      app.click(app.findAll('#tl_bar_col + .wts-p .wts-row').filter((b) => /Casing pressure/.test(txt(b)))[0]); app.flush(20); assert.ok(!V().includes('csg_psig')); assert.match(txt(app.el('tl_count')), /1 column with values hidden/); assert.strictEqual(stored(app).rows[0].csg_psig, 300);
      const a2 = app.reload(); try { open(a2); assert.ok(!plain(page(a2).visible()).includes('csg_psig') && plain(page(a2).visible()).includes('cl_ppm'), 'kept'); assert.ok(/Casing \(psig\)/.test(page(a2).csv()), 'the file has every column'); } finally { a2.dispose(); }
    },
  },
  {
    name: 'TLF7 the answers show one period, a press on a row of the periods another one; an empty sheet judges and prints nothing',
    wp: WP,
    run(app, assert) {
      open(app); assert.strictEqual(app.findAll('#tl_ans .wts-a').length, 0); assert.ok(!/✓/.test(txt(app.el('tl_res')))); assert.match(txt(app.el('tl_res')), /Nothing to check yet: the sheet has no readings/); assert.strictEqual(app.win.collectPageReport(app.el('pgBody'), { charts: false }).results.length, 0); assert.strictEqual(app.win.WTS_panes.list()[0].id, 'setup');
      seed(app, [row(0, 16, 100), row(1, 16, 100), row(2, 24, 200, { event: { type: 'choke' }, kind: 'event' }), row(3, 24, 200)]); app.hook.nav('aga3'); app.flush(20); open(app); assert.strictEqual(app.win.WTS_panes.list()[0].id, 'readings');
      const A = () => app.findAll('#tl_ans .wts-a').map((b) => txt(b.children[0]) + '|' + txt(b.children[1]));
      assert.deepStrictEqual(A().slice(0, 5), ['Period P2|24 /64 in', 'Oil|200.0 STB/d', 'Gas|200.0 Mscf/d', 'Water|—', 'GOR|1,000 scf/STB']); assert.strictEqual(A()[6], 'Stable|too few rows');
      app.click(app.find('#tl_ptable tr[data-p="P1"]')); app.flush(10); assert.deepStrictEqual(A().slice(0, 2), ['Period P1|16 /64 in', 'Oil|100.0 STB/d']); assert.strictEqual(app.find('#tl_ptable tr[data-p="P1"]').getAttribute('aria-current'), 'true'); assert.ok(app.find('#tl_grid tr[data-r="1"]').classList.contains('is-p') && !app.find('#tl_grid tr[data-r="2"]').classList.contains('is-p'));
    },
  },
  {
    name: 'TLF8 checks: named in words, the report keeps the code; a row number leads into the sheet',
    wp: WP,
    run(app, assert) {
      seed(app, [row(0, 16, 100), row(1, 16, 100), row(5, 24, 200)]); open(app); app.win.WTS_panes.open('testlog', 'checks'); const s = app.find('#tl_ftable [data-word="Time gap"]'); assert.strictEqual(txt(s), 'TIME_GAP');
      const m = JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false })); assert.ok(/TIME_GAP/.test(m) && /⑤ Data checks/.test(m) && /③ Flow periods and stabilised rates/.test(m), 'headings and codes of the report');
      app.click(app.find('#tl_ftable [data-go="3"]')); app.flush(10); assert.strictEqual(app.win.WTS_panes.list()[0].id, 'readings'); assert.strictEqual(app.document.activeElement, cell(app, 2, 't'));
      assert.match(txt(app.find('#wts_t_testlog_checks')), /Checks ?\d/);
    },
  },
  {
    name: 'TLF9 Send to ▾: what cannot go says why; PRiSM opens at Gauges & events, Nodal Analysis with an Undo',
    wp: WP,
    run(app, assert) {
      open(app); assert.match(txt(menu(app, 'send', /^PRiSM/)), /No readings yet/); app.key(app.document, 'Escape');
      seed(app, [row(0, 16, 100), row(1, 16, 100), row(2, 16, 100)]); app.hook.nav('aga3'); app.flush(20); open(app); const W = app.win, before = plain(W.WTS_wp_model.read().tests || []);
      app.click(menu(app, 'send', /^Nodal Analysis/)); app.flush(200); assert.strictEqual(plain(W.WTS_wp_model.read().tests).length, before.length + 1); assert.ok(app.el('wp_root')); undo(app); app.flush(200); assert.deepStrictEqual(plain(W.WTS_wp_model.read().tests || []), before);
      open(app); app.click(menu(app, 'send', /^PRiSM/)); app.flush(400); assert.ok(app.el('prism_workspace') || app.find('#prism_steps'), 'PRiSM is open'); assert.match(txt(app.find('.wts-msg')), /1 event from the Test Data Sheet \(oil rates\)/);
    },
  },
  {
    name: 'TLF10 the phone: one reading as a form with ‹ ›, the same keys; the set-up gives an emptied field its typical value back',
    wp: WP,
    run(app, assert) {
      seed(app, [row(0, 16, 100), row(1, 16, 110)]); app.find('.main').style.width = '390px'; app.find('.main').setAttribute('data-w', 's'); open(app); app.find('.main').setAttribute('data-w', 's'); app.win.calcTestLog(); app.win.WTS_testlog_store.save(app.win.WTS_testlog.rows()); app.flush(20);
      assert.ok(app.find('#tl_grid.tl-fm'), 'a form'); assert.strictEqual(cell(app, 1, 'oil.rate_stbd').value, '110'); assert.ok(!cell(app, 0, 't')); app.click(app.find('[data-tl="prev"]')); app.flush(10); assert.strictEqual(cell(app, 0, 'oil.rate_stbd').value, '100');
      app.click('tl_add'); app.flush(10); assert.strictEqual(cell(app, 2, 't').value, '2'); assert.strictEqual(at(app), 'whp_psig');
      const e = app.el('tl_tol'); e.value = ''; app.fire(e, 'input', { user: true }); app.fire(e, 'change', { user: true }); assert.strictEqual(e.value, '5'); e.value = '-3'; app.fire(e, 'change', { user: true }); assert.notStrictEqual(app.win.WTS_testlog_store.load().setup.tol.tol_pct, -3);
    },
  },
  {
    name: 'TLF11 the help follows the cell: one cell at a time has an id made of its column, it is in no record; a name pressed in the panel finds its cell; the boxes and menus name their topic',
    wp: WP,
    run(app, assert) {
      seed(app, [row(0, 16, 100), row(1, 16, 100)]); open(app); const H = app.win.WTS_help, use = (r, k) => { const c = cell(app, r, k); c.focus(); app.fire(c, 'focusin'); app.click(c); app.flush(20); return c; }, named = () => app.findAll('#tl_grid .tl-cell').filter((e) => e.id).map((e) => e.id + '/' + e.getAttribute('data-r'));
      use(0, 'whp_psig'); assert.deepStrictEqual(named(), ['tl_r_whp_psig/0']); use(1, 'oil.rate_stbd'); assert.deepStrictEqual(named(), ['tl_r_oil_rate_stbd/1']); assert.strictEqual(H.resolve().key + ' ' + H.resolve().field, 'testlog:readings tl_r_oil_rate_stbd');
      H.dock.open(null); app.flush(20); app.click(app.find('#help_dock [data-help-field="tl_r_sep_F"]')); app.flush(20); assert.deepStrictEqual(named(), ['tl_r_sep_F/1'], 'the row used last'); H.dock.close();
      app.win.WTS_pageAutosave.flush(); assert.ok(!/tl_r_/.test(app.storage.getItem('wts_page_testlog') + app.storage.getItem('wts_testlog_rows')), 'stored nowhere');
      app.click('tl_bar_send'); app.flush(10); assert.strictEqual(H.resolve().key, 'testlog:handoff'); app.win.WTS_ui.closeMenus(); app.click(menu(app, 'imp', /^Paste/)); app.flush(10); assert.strictEqual(H.resolve().key, 'testlog:import'); assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'TLF12 Clear the sheet: the readings can be brought back after another page, a later message and a second Clear, each with its Undo; New ends it, another well never sees them',
    wp: WP,
    run(app, assert) {
      const T = [row(0, 16, 100), row(1, 16, 110), row(2, 16, 120)], S = () => stored(app).rows.map((r) => r.whp_psig); seed(app, T); open(app);
      app.click(menu(app, 'more', /^Clear the sheet/)); app.flush(20); assert.match(msg(app), /3 readings can be brought back in More/); assert.deepStrictEqual(S(), []);
      app.hook.nav('aga3'); app.flush(20); open(app); app.win.WTS_panes.open('testlog', 'readings'); assert.ok(app.find('[data-tl="back"]'), 'on the empty sheet'); assert.match(txt(app.find('[data-tl="back"]')), /^Bring back the cleared sheet \(3 readings\)$/);
      app.click('tl_add'); app.flush(10); type(app, 0, 'whp_psig', '5'); app.click('tl_add'); app.flush(10); type(app, 1, 'choke_64', '24'); type(app, 1, 'choke_64', '32'); app.click(menu(app, 'more', /^Clear the sheet/)); app.flush(20); assert.deepStrictEqual(S(), []);
      app.click('tl_bar_more'); const rows = app.findAll('#tl_bar_more + .wts-p .wts-row').filter((b) => /Bring back/.test(txt(b))); assert.strictEqual(rows.length, 2); assert.match(txt(rows[0]), /2 readings/); assert.match(txt(rows[1]), /3 readings/, 'the first one is not lost'); app.click(rows[1]); app.flush(20); assert.deepStrictEqual(S(), [1000, 1001, 1002]); assert.deepStrictEqual(stored(app).rows, T);
      undo(app); assert.deepStrictEqual(S(), []); app.click(menu(app, 'more', /^Bring back.*3 readings/)); app.flush(20); assert.deepStrictEqual(S(), [1000, 1001, 1002]);
      const W = app.win.WTS_wells; W.create('Beta'); app.flush(200); open(app); assert.strictEqual(plain(page(app).cleared()).length, 0, 'not in another well'); W.switchTo('w1'); app.flush(200); assert.strictEqual(plain(page(app).cleared()).length, 1);
      app.document.dispatchEvent(new app.win.CustomEvent('wts:project-new', {})); assert.strictEqual(plain(page(app).cleared()).length, 0); assert.strictEqual(app.errors.length, 0);
    },
  },
  {
    name: 'TLF13 what is refused by leaving the page is said there, once; an open cell counts when the browser goes; a typed time stays',
    wp: WP,
    run(app, assert) {
      seed(app, [row(0, 16, 100), row(1, 16, 100)]); open(app); const c = cell(app, 1, 'bsw_pct'), leave = () => { const e = new app.win.CustomEvent('wts:page-leave', { detail: { left: [] } }); app.document.dispatchEvent(e); return plain(e.detail.left); };
      c.focus(); app.fire(c, 'focusin'); c.value = '150'; app.fire(app.document.body, 'pointerdown'); app.fire(c, 'focusout'); assert.deepStrictEqual(leave(), ['150 (BS&W goes from 0 to 100 %)']); assert.deepStrictEqual(leave(), []);
      app.fire(c, 'focusin'); c.value = '150'; app.key(c, 'Enter'); app.fire(app.document.body, 'pointerdown'); app.fire(c, 'focusout'); assert.deepStrictEqual(leave(), [], 'seen already');
      const d = cell(app, 1, 'whp_psig'); d.focus(); app.fire(d, 'focusin'); d.value = '1444'; app.fire(app.win, 'pagehide'); assert.strictEqual(stored(app).rows[1].whp_psig, 1444); d.value = '99999'; app.fire(app.win, 'pagehide'); assert.strictEqual(d.value, '99999', 'a wrong one stays under the fingers'); assert.strictEqual(stored(app).rows[1].whp_psig, 1444); app.fire(d, 'focusout');
      app.click('tl_add'); app.flush(10); type(app, 2, 't', '7.5'); app.hook.nav('aga3'); app.flush(20); assert.strictEqual(stored(app).rows[2].t, 7.5);
    },
  },
  {
    name: 'TLF14 the search box finds the fields of the two boxes; rows of a file that cannot be read stand in the box under its own title; findings name the reading, the report keeps the key',
    wp: WP,
    run(app, assert) {
      seed(app, [row(0, 16, 100)]); open(app); const Sh = app.win.WTS_shell, f = (q) => { Sh.openPalette(q); const l = Array.from(Sh.search(q)).filter((x) => x.kind === 'field'); Sh.closePalette(true); return l; };
      const hit = f('WHP tag')[0]; assert.strictEqual(hit.label, 'WHP tag · Rows from the historian'); hit.run(); app.flush(10); assert.ok(!app.el('tl_dlg_hist').hidden); assert.strictEqual(app.document.activeElement.id, 'tl_h_whp'); app.click(app.find('#tl_dlg_hist [data-x]')); assert.ok(f('paste a table').some((x) => x.id === 'field:tl_paste'));
      page(app).importText('Time (h),WHP (barg),Oil rate (STB/d)\n0,100,1000\n1,99,abc\n2,98,1190\n'); assert.strictEqual(txt(app.el('tl_dlg_paste_h')), 'Rows from a file'); assert.ok(app.el('tl_dlg_paste').classList.contains('is-file')); app.click('tl_pv_ok'); app.flush(10);
      assert.ok(!app.el('tl_dlg_paste').hidden); assert.ok(/abc/.test(app.el('tl_paste').value) && /^Time \(h\)/.test(app.el('tl_paste').value), app.el('tl_paste').value); assert.ok(!app.el('tl_dlg_paste').classList.contains('is-file')); assert.match(txt(app.find('#tl_dlg_paste .tl-dsay')), /not a number\)\. Correct it here and press Read the table\.$/); assert.ok(!/Correct/.test(msg(app)));
      app.click(app.find('#tl_dlg_paste [data-x]')); app.click(menu(app, 'imp', /^Paste/)); assert.strictEqual(txt(app.el('tl_dlg_paste_h')), 'Paste a table'); assert.strictEqual(app.el('tl_paste').value, ''); app.click(app.find('#tl_dlg_paste [data-x]'));
      app.win.WTS_testlog_store.save([row(0, 16, 100, { bsw_pct: 150 }), row(1, 16, 100)]); app.win.calcTestLog(); app.flush(10); assert.ok(app.findAll('#tl_ftable [data-word]').some((e) => e.getAttribute('data-word') === 'BS&W out of range on row 1.' && txt(e) === 'Value of bsw_pct out of range on row 1.'));
    },
  },
  {
    name: 'TLF15 the phone: the list over the form says what was typed',
    wp: WP,
    run(app, assert) {
      seed(app, [row(0, 16, 100)]); const M = app.find('.main'); M.style.width = '390px'; M.setAttribute('data-w', 's'); open(app); M.setAttribute('data-w', 's'); app.win.WTS_testlog_store.save(app.win.WTS_testlog.rows()); app.flush(20); app.click('tl_add'); app.flush(10);
      const L = () => { const e = app.find('[data-tl-pick]'); return txt(e.options[1]); }; assert.strictEqual(L(), 'New reading: 1 h · 16/64'); type(app, 1, 'whp_psig', '1700'); assert.strictEqual(L(), '2 of 2: 1 h · 16/64 · 1700 psig');
    },
  },
];
