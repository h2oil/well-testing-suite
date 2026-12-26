// Help topics against the page (docs/UI-PLAN.md 6.5), lane T1 of release 6.6: Test Data Sheet, Client & Well Info, Well Comparison. Form of a block: _help63-keys.js.
'use strict';
const T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const fl = (app) => app.flush(40);
const quietPage = (app) => { app.win.WTS_ui.closeMenus(); app.findAll('.tl-dlg').filter((d) => !d.hidden).forEach((d) => app.click(d.querySelector('[data-x]'))); fl(app); };
const press = (app, sel) => { const b = app.find(sel); if (!b) throw new Error('not on the page: ' + sel); app.click(b); fl(app); };
// a cell without an id of its own gets one from its column when the focus comes in
const use = (app, sel) => { const e = app.find(sel); if (!e) throw new Error('not on the page: ' + sel); e.focus(); app.fire(e, 'focusin'); app.click(e); fl(app); };
const type = (app, sel, v) => { const e = app.find(sel); if (!e) throw new Error('not on the page: ' + sel); app.click(e); app.input(e, String(v)); fl(app); };
const row = (app, menu, re) => { const b = app.el(menu); if (b.getAttribute('aria-expanded') !== 'true') app.click(b); fl(app); const x = Array.from(b.parentNode.querySelectorAll('.wts-p .wts-row')).filter((q) => re.test(T(q)))[0]; if (!x) throw new Error('no row ' + re); return x; };

// ── Test Data Sheet ──
const tab = (app, id) => press(app, '#wts_t_testlog_' + id);
const seed = (app, rows, f, view) => { app.hook.nav('home'); app.flush(300); app.storage.setItem('wts_testlog_rows', JSON.stringify(Object.assign({ v: 1, rows }, view ? { view } : {}))); if (f) app.storage.setItem('wts_page_testlog', JSON.stringify({ f })); else app.storage.removeItem('wts_page_testlog'); app.hook.nav('testlog'); app.flush(300); };
const four = () => [0, 1, 2, 3].map((t) => ({ t, choke_64: 32, whp_psig: 1480 - t * 8, wht_F: 110 + t, sep_psig: 250 + t % 2, sep_F: 90 + t % 2, oil: { m1_bbl: 1000 + t * 51 }, bsw_pct: 8, gas: { hw_inH2O: 40, ps_psig: 248, tf_F: 88 } }));
const RATES = { tl_oilmode: 'rate', tl_gasmode: 'rate', tl_watmode: 'rate' }, HID = ['clock', 'period', 'whp2_psig', 'csg_psig', 'dsc_psig', 'sand_pptb', 'h2s_ppm', 'co2_pct', 'cl_ppm', 'sample.id', 'sample.kind', 'remark'], ALL = { set: 'sep', on: HID, off: [] };
const COLS = ['t', 'clock', 'event.type', 'period', 'choke_64', 'whp_psig', 'whp2_psig', 'wht_F', 'csg_psig', 'dsc_psig', 'sep_psig', 'sep_F', 'oil.m1_bbl', 'bsw_pct', 'gas.hw_inH2O', 'gas.ps_psig', 'gas.tf_F', 'sand_pptb', 'h2s_ppm', 'co2_pct', 'cl_ppm', 'sample.id', 'sample.kind', 'remark'];
const cell = (k) => (app) => use(app, '#tl_grid [data-r="0"][data-k="' + k + '"]');
const sheet = (rows, f, view) => (app) => { seed(app, rows(), f, view); tab(app, 'readings'); };
const at = (rows, f) => (app) => { seed(app, rows(), f); tab(app, 'checks'); };
const mod = (fn) => () => { const r = four(); fn(r); return r; };
const folds = (app) => app.findAll('#tl_root .tl-set .wts-fold-b').forEach((b) => { if (b.getAttribute('aria-expanded') !== 'true') app.click(b); });
const dlg = (re) => (app) => { quietPage(app); app.click(row(app, 'tl_bar_imp', re)); fl(app); };
const TAB = 'Time (h)\tWHP (barg)\tOil meter (bbl)\tDP\n0\t100\t1000\t5\n1\t99\tabc\t5\n2\t98\t1190\t5';
const paste = (t) => (app) => { dlg(/^Paste/)(app); type(app, '#tl_paste', t); press(app, '#tl_paste_go'); };
const S = (i, k) => '#tc_steps [data-tc-s="' + i + '"][data-k="' + k + '"]', Q = (i, k) => '#tc_rtab [data-tc-r="' + i + '"][data-k="' + k + '"]';
const fresh = (app, rows) => { app.storage.removeItem('wts_testcost'); seed(app, rows || []); tab(app, 'cost'); press(app, '#tc_open'); };
const step = (app, i, kind, a, b, c) => { press(app, '#tc_addstep'); app.select(app.find(S(i, 'kind')), kind); type(app, S(i, 'lo'), a); type(app, S(i, 'ml'), b); type(app, S(i, 'hi'), c); };
const plan = (app, rows) => { fresh(app, rows); step(app, 0, 'flow', 20, 24, 36); step(app, 1, 'shutin', 48, 48, 60); press(app, '#tc_fromrules'); type(app, '#tc_cur', 'USD'); type(app, Q(0, 'rate_day'), 15000); type(app, Q(0, 'mob'), 20000); type(app, Q(1, 'rate_day'), 6000); };
const est = (app) => press(app, '#tc_est'), prog = (app) => { const b = app.findAll('#tc_tabs [role="tab"]')[0]; app.click(b); fl(app); };
const key = (app, v) => { const e = app.document.activeElement; if (v !== undefined) app.input(e, v, { change: false }); app.key(e, 'Enter'); };
// the example of the topic Readings, by the keys alone, as the quick start says
const hours = (app) => {
  seed(app, []); tab(app, 'readings'); press(app, '#tl_add'); type(app, '#tl_grid [data-r="0"][data-k="choke_64"]', '32'); app.key(app.find('#tl_grid [data-r="0"][data-k="choke_64"]'), 'Enter');
  [['1480', '1000', '42'], ['1465', '1052', '41'], ['1460', '1103', '40'], ['1458', '1154', '40']].forEach((x, i) => { if (i) app.click(app.document.activeElement); [x[0], String(110 + i), '250', '90', x[1], '8', x[2], '248', '88'].forEach((v) => key(app, v)); }); fl(app);
};
const testlog = {
  topics: ['setup', 'readings', 'import', 'checks', 'cost', 'handoff'],
  states: [['setup', (app) => { seed(app, []); tab(app, 'setup'); folds(app); fl(app); }], ['setup', (app) => { seed(app, four(), RATES); tab(app, 'setup'); folds(app); }], ['setup', (app) => press(app, '#tl_c_bsw')],
    ['readings', sheet(() => [])], ['readings', sheet(four)], ...COLS.map((k, i) => ['readings', (app) => { if (!i) sheet(four, null, ALL)(app); cell(k)(app); }]), ...['oil.rate_stbd', 'gas.rate_mscfd', 'water.rate_bwpd'].map((k, i) => ['readings', (app) => { if (!i) sheet(four, RATES, ALL)(app); cell(k)(app); }]), ['readings', (app) => { sheet(four, { tl_watmode: 'meter' })(app); cell('water.m1_bbl')(app); }],
    ['readings', sheet(mod((r) => { r[3].oil.m1_bbl = 1170; }))], ['readings', sheet(mod((r) => { r[2].choke_64 = 40; }))], ['readings', sheet(mod((r) => r.forEach((x) => { x.sand_pptb = 5; })), { tl_sand_id: 2 })], ['readings', sheet(mod((r) => r.forEach((x) => { x.sand_pptb = 5; x.gas = { rate_mscfd: 2500 }; })), { tl_sand_id: 2, tl_patm: 3, tl_gasmode: 'rate' })],
    ['readings', (app) => { sheet(four)(app); app.click('tl_bar_col'); fl(app); }],
    ['import', (app) => { sheet(four)(app); app.click('tl_bar_imp'); fl(app); }], ['import', dlg(/^Paste/)], ['import', paste(TAB)], ['import', paste('WHP (psig)\n100\n200')], ['import', paste('Time (h)\tWHP (psig)\n1\t100')], ['import', (app) => { seed(app, four().concat([{ t: 4, choke_64: 32 }])); tab(app, 'readings'); dlg(/^Paste/)(app); app.win.WTS_testlog_page.paste('Time (h)\tWHP (psig)\n4\t100', 4, 0); fl(app); }],
    ['import', dlg(/^Historian/)], ['import', (app) => { sheet(four, { tl_oilmode: 'rate', tl_gasmode: 'rate', tl_watmode: 'rate' })(app); dlg(/^Historian/)(app); }], ['import', (app) => { sheet(four, { tl_watmode: 'meter' })(app); dlg(/^Historian/)(app); }],
    ['checks', (app) => { quietPage(app); at(() => [])(app); }], ['checks', at(four)], ['checks', at(mod((r) => { r[2].t = 6; r[3].t = 7; r[1].choke_64 = 40; r[1].clock = '10:00'; r[2].clock = '12:00'; r[2].whp2_psig = 1400; r[3].oil.m1_bbl = 900; r.push({ whp_psig: 5 }, { t: 6.5, bsw_pct: 120, whp_psig: 40000 }); }))],
    ['checks', at(mod((r) => r.forEach((x, i) => { x.water = { m1_bbl: 500 + i * 2 }; x.sep_F = 90; })), { tl_gross: true, tl_watmode: 'meter', tl_patm: 3 })], ['checks', at(mod((r) => r.forEach((x, i) => { x.sand_pptb = 2 - i / 2; x.cl_ppm = 30000 - i * 2000; })), { tl_c_bsw: 5, tl_c_sand: 2, tl_c_cl: 'falling', tl_c_load: 50, tl_c_loadbbl: 20, tl_c_whp: 3 })], ['checks', at(four, { tl_c_bsw: 9 })],
    ['cost', (app) => { app.storage.removeItem('wts_testcost'); seed(app, []); tab(app, 'cost'); }], ['cost', (app) => { fresh(app); press(app, '#tc_fromplan'); }], ['cost', (app) => plan(app, four())], ...['kind', 'label', 'lo', 'ml', 'hi', 'periodId', 'actual_h', 'perHour', 'fixed'].map((k) => ['cost', (app) => use(app, S(0, k))]), ...['name', 'rate_day', 'from', 'to', 'mob', 'demob'].map((k) => ['cost', (app) => use(app, Q(0, k))]),
    ['cost', est], ['cost', (app) => { prog(app); type(app, S(0, 'lo'), 50); est(app); }], ['cost', (app) => { prog(app); type(app, S(0, 'lo'), 5); type(app, '#tc_n', 50); app.select(app.find(S(1, 'periodId')), 'P1'); type(app, S(0, 'actual_h'), 12); press(app, '#tc_addc'); press(app, '#tc_fromrules'); est(app); }], ['cost', (app) => { const r = four(); r.push({ t: 40, choke_64: 32, whp_psig: 1400 }); plan(app, r); app.select(app.find(S(1, 'periodId')), 'P1'); est(app); }],
    ['handoff', (app) => { sheet(four)(app); app.click('tl_bar_send'); fl(app); }]],
  after: (app) => fl(app),
  fields: { setup: /^tl_(oilmode|gasmode|watmode|mf|shrink|api|thyd|tline|gross|D|d|sg|co2|h2s|n2|patm|sand_id|mu|k|pc|win|tol|cleanup|c_\w+|gap|frozen|dual|clockmin|mass)$/, readings: /^tl_r_/, import: /^tl_(paste|h_\w+)$/, cost: /^tc_/ },
  said: '#tl_ptable td,#tl_ftable td',
  menus: ['Import \u25be', 'Columns \u25be', 'Send to \u25be', 'More \u25be', 'Undo', 'Field units \u25be', 'Clear the sheet', 'Bring back the cleared sheet', 'Insert a row above', 'Readings as .csv', 'Esc', 'Paste a table\u2026', 'Historian tags\u2026', 'From a file\u2026', 'Store', 'Open the programme'],
  old: ['criteria', 'periods', 'estimate', 'paste', 'historian'],
  // what the tests went to on another page
  more: (app) => JSON.stringify((app.win.WTS_wp_model.read().tests || []).map((x) => [x.id, x.q_o && x.q_o.toFixed(1), x.q_g && x.q_g.toFixed(1), x.thp_psig, x.bean64])) + ' ' + T(app.find('.wts-msg')),
  reset: (app) => quietPage(app),
  flows: {
    setup(app, say) { seed(app, []); tab(app, 'setup'); type(app, '#tl_shrink', 0.95); type(app, '#tl_api', 35); press(app, '#tl_add'); const c = (r, k) => '#tl_grid [data-r="' + r + '"][data-k="' + k + '"]'; type(app, c(0, 'oil.m1_bbl'), 1000); type(app, c(0, 'bsw_pct'), 2); press(app, '#tl_add'); type(app, c(1, 'oil.m1_bbl'), 1050); type(app, c(1, 'bsw_pct'), 2); say('1,117.2 STB/d'); say('24.0 bbl/d'); },
    readings(app, say) { hours(app); say('Oil1,133.4 STB/d'); say('Gas2,559.8 Mscf/d'); say('Water98.6 bbl/d'); say('GOR2,258 scf/STB'); say('yes, ±1.3 %'); say('141.7 · 0.320'); },
    import(app, say) { seed(app, []); paste(TAB)(app); say('"DP" has no unit'); say('row 2 (Oil meter "abc" is not a number)'); say('1,450.38 psig'); press(app, '#tl_pv_ok'); say('Stored 2 rows'); quietPage(app); },
    checks(app, say) { at(mod((r) => { r[3].t = 5; }), { tl_c_bsw: 5, tl_c_whp: 3 })(app); say('Gap of 3.00 h before row 4 (more than 2.00 h)'); say('⚠ 8.00 (criterion 5.00)'); say(/✓ 0\.\d\d \(criterion 3\.00\)/); say('Clean-up not yet complete'); },
    cost(app, say) { plan(app); est(app); say('Most likely105.0 hr · 111,875 USD'); say('P50115.1 hr · 120,697 USD'); say('P90 (high)122.1 hr · 126,863 USD'); prog(app); app.select('tc_corr', 'full'); est(app); say('135,220 USD'); },
    handoff(app, say) { hours(app); app.click(row(app, 'tl_bar_send', /^Nodal/)); app.flush(300); say('1 production test from the Test Data Sheet'); say('["P1","1133.4","2559.8",1461,32]'); app.hook.nav('testlog'); app.flush(300); }
  }
};

// ── Client & Well Info ──
const clientinfo = {
  topics: ['page'],
  states: [['page', (app) => { app.win.WTS_pageAutosave.flush(); fl(app); }], ['page', (app) => { type(app, '#ci_client', 'Client Energy Ltd'); app.flush(1500); }], ['page', (app) => press(app, '#ci_notes')], ['page', (app) => { press(app, '#ci_showlogo'); app.flush(1500); }]],
  fields: { page: /^ci_/ }, menus: ['PDF', 'Save', 'Undo', 'Enter', 'More \u25be', 'Open a session file\u2026', 'Clear this page'], old: ['clientinfo'],
  more: (app) => { const o = app.opened[app.opened.length - 1]; return o ? String(o.html()).replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, '|').replace(/[|\s]*\|[|\s]*/g, '|') : ''; },
  flows: { page(app, say) { [['client', 'Client Energy Ltd'], ['well', 'Well-7H'], ['field', 'Alpha'], ['engineer', 'A. Tester']].forEach((x) => type(app, '#ci_' + x[0], x[1])); app.flush(1500); app.hook.nav('oilipr'); app.flush(300); app.win.exportPagePDF(); app.flush(300); say('|Client|Client Energy Ltd|Well|Well-7H|Field / Block|Alpha|Prepared by|A. Tester|Company|H2Oil Engineering|'); app.hook.nav('clientinfo'); app.flush(300); } }
};

// ── Well Comparison: the last block, because it adds wells ──
const W = (app) => app.win.WTS_wells, wt = (app, id) => press(app, '#wts_t_wells_' + id);
const oil = (app, q) => { app.hook.nav('oilipr'); app.flush(100); Object.entries({ oi_pr: 2400, oi_pb: 2400, oi_q1: q, oi_pwf1: 1800 }).forEach(([k, v]) => { const e = app.el(k); e.value = String(v); app.fire(e, 'input'); app.fire(e, 'change'); }); app.win.calcOilIPR(); app.flush(800); };
const two = (app) => { const w = W(app); if (w.list().length < 2) { oil(app, 100); w.rename(w.active(), 'Alpha-7H'); w.create('Beta-2'); app.flush(100); oil(app, 200); } app.hook.nav('wells'); app.flush(300); };
const cases = (fn) => (app) => { const x = JSON.parse(JSON.stringify(app.win.WTS_calcApi.example())); if (fn) fn(x.cases, x); wt(app, 'batch'); type(app, '#bt_text', JSON.stringify(x)); press(app, '#bt_validate'); app.win.WTS_batchUi.run(null, { sync: true }); fl(app); };
const wells = {
  topics: ['compare', 'tree', 'batch'],
  states: [['compare', () => {}], ['compare', (app) => { two(app); wt(app, 'compare'); press(app, '#mw_none'); }], ['tree', (app) => wt(app, 'tree')], ['tree', (app) => { W(app).addNode('field', 'Alpha'); app.hook.nav('home'); app.hook.nav('wells'); app.flush(300); wt(app, 'tree'); }],
    ['batch', (app) => { wt(app, 'batch'); press(app, '#bt_text'); }], ['batch', cases()], ['batch', cases((c, x) => { x.units = 'metric'; c[0].expect = { pBot: 4900 }; c[1].expect = { 'kill.kwf': 10.769230769230768 }; c[1].tol = 1e-6; c[2].input.x = 1; })]],
  fields: { batch: /^bt_/ }, menus: ['Undo', 'Expected', 'Ran'], old: [],
  flows: {
    compare(app, say) { two(app); wt(app, 'compare'); say('Oil qmax (AOF)250 STB/d500 STB/d'); },
    tree(app, say) { two(app); (W(app).tree().fields || []).slice().forEach((f) => W(app).removeNode(f.id)); W(app).list().forEach((w) => { W(app).switchTo(w.id); app.flush(200); app.hook.nav('clientinfo'); app.flush(200); type(app, '#ci_field', 'Alpha'); app.flush(1500); }); app.hook.nav('wells'); app.flush(300); wt(app, 'tree'); press(app, '[data-mw-tree="group"]'); say('2 wells grouped into 1 new field.'); wt(app, 'compare'); say('Field / padAlphaAlpha'); },
    batch(app, say) { app.hook.nav('wells'); app.flush(300); cases()(app); say('Cases5'); say('Ran5'); say('kill.kwf = 10.76923 lb/gal; kill.used = 10.8 lb/gal'); say('Every case ran'); }
  }
};
module.exports = { testlog, clientinfo, wells };
