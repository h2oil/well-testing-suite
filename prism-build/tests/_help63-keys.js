// Help topics of the rebuilt modules (docs/UI-PLAN.md 6.2, 6.5): what tests/help-topics.test.js opens on each page, and which fields belong to which topic.
// One marked block per route; a lane changes only the blocks of its own routes. A route that is not here stands in _help63-open.js.
//   topics   the topics in their order (6.2), checked against the guide
//   states   [topic, fn(app), 'read'] …: brings a pane, a dialog or a menu on the page. Together they show every tab and every field of the module. 'read': another tab
//            whose button the topic names, only its words count
//   fields   topic → pattern of the ids that belong to it; an id without a topic row has its reason in notDocumented of the guide
//   after    done after every state; said: selector of marks that need no line of their own; menus: words of menus and buttons that stand in no state
//   old      parts of the guide of before, whose links must still lead somewhere; more(app): text beside the page that an example may look at
//   flows    the worked examples: {name: fn(app, say)}; say(text or pattern) asserts that the page shows it. example.check = {kind: 'flow', name}
'use strict';
const UI = require('./_schem-ui.js');

// ── schematic (lane D) ──
const P = (app) => app.win.WTS_schem_page, flush = (app) => app.flush(30);
const load = (app, k) => { P(app).api().close(); app.win.WTS_ui.closeMenus(); P(app).load(k ? app.win.WTS_schem_lib.SAMPLES[k].build() : null, 't'); P(app).view('drawing'); flush(app); };
const inner = (app) => P(app).model().strings.filter((s) => s.role === 'tubing' || s.role === 'work')[0];
const pick = (app, kind) => { P(app).select([inner(app).rows.filter((r) => r.kind === kind)[0].id]); flush(app); };
const press = (app, sel) => { const b = app.find(sel); if (!b) throw new Error('not on the page: ' + sel); app.click(b); flush(app); };
const type = (app, sel, v, key) => { const e = app.find(sel); if (!e) throw new Error('not on the page: ' + sel); app.click(e); app.input(e, v, { change: false }); if (key) app.key(e, key); else app.change(e); flush(app); };
const cmd = (app, t) => { type(app, '#wsb_cmd', t, 'Enter'); app.key('wsb_cmd', 'Enter'); flush(app); };
const start = (path, then) => (app) => { load(app, null); P(app).api().open('start', { path }); flush(app); if (then) press(app, then); };
const sec = (s, k) => (app) => { load(app, k || 'd4'); app.click('wsb_vt_well'); flush(app); press(app, '#wsb_views [data-wsb-view="well"] [role="tab"][data-v="' + s + '"]'); };
const lib = (pane, k) => (app) => { load(app, 'a1'); if (k) P(app).select(inner(app).rows.slice(3, 6).map((r) => r.id)); flush(app); app.click(app.find('#wsb_rail [data-k="libmd"]')); if (pane) press(app, '#wsb_rail [data-act="libpane"][data-v="' + pane + '"]'); };
const add = (k) => (app) => { load(app, k === 'openhole' ? 'd4' : 'a1'); press(app, '#wsb_addb'); press(app, '#wsb_addp [data-v="' + k + '"]'); app.click(app.find('#wsb_dlg input, #wsb_dlg select')); flush(app); };
const form = (what) => (app) => { load(app, 'a1'); press(app, '#wsb_addb'); press(app, '#wsb_addp [data-v="inner"]'); app.click(app.find('#wsb_dlg [data-k="what"]')); if (what) app.select(app.find('#wsb_dlg [data-k="what"]'), what); flush(app); };
const row = (kind) => (app) => { load(app, 'a1'); pick(app, kind); app.findAll('#wsb_side details').forEach((d) => d.setAttribute('open', '')); app.click(app.find('#wsb_side [data-k="len_ft"]')); flush(app); };
const record = (app) => { load(app, 'a1'); P(app).select(inner(app).rows.slice(5, 9).map((r) => r.id)); flush(app); app.click('wsb_vt_assemblies'); flush(app); press(app, '#wsb_views [data-act="sh-fromrows"]'); };
const part = (p) => (app) => { record(app); app.click('wsb_sh_' + p); flush(app); };
const TALLY = 'Item\tOD (in)\tID (in)\tLength (ft)\nTubing 3-1/2" 9.3#\t3.5\t2.992\t6200\nLanding nipple\t4.5\t2.81\t1.4';
const schematic = {
  topics: ['quick', 'well', 'drawing', 'add', 'typing', 'keep', 'views', 'row', 'checks', 'tally', 'sheet', 'assemblies', 'inside', 'injection', 'report'],
  states: [['quick', (app) => load(app, null)], ['quick', start('casing')], ['quick', start('casing', '#wsb_dlg [data-act="ststep"]')], ['quick', start('describe')], ['quick', start('test')], ['quick', (app) => { load(app, 'a1'); app.click('wsb_vt_sheet'); flush(app); }, 'read'],
    ...['ref', 'casing', 'perfs', 'plugs', 'forms', 'marks', 'lines', 'survey', 'surface', 'wp'].map((s) => ['well', sec(s)]), ['well', sec('casing', 'a1')], ...['casing', 'liner', 'slotted', 'section', 'smaller', 'hole'].map((k) => ['well', (app) => { sec('casing', k === 'hole' ? 'd4' : 'a1')(app); press(app, '#wsb_views [data-act="addkind"][data-v="' + k + '"]'); }]),
    ...['long', 'work', 'casing', 'liner', 'tieback', 'openhole'].map((k) => ['well', add(k)]), ['well', (app) => { sec('forms')(app); press(app, '#wsb_views [data-act="ftoggle"]'); }], ['well', sec('perfs', 'a1')], ['well', (app) => { sec('survey')(app); press(app, '#wsb_views [data-act="svpaste"]'); type(app, '#wsb_views [data-k="svp.text"]', 'MD (ft)\tInc\tAzi\n0\t0\t0\n3000\t0\t0\n5000\t20\t45'); }],
    ['drawing', (app) => { load(app, 'a1'); cmd(app, 'nipple at 5000 ft'); press(app, '#wsb_tb_strs [aria-selected="true"]'); }], ['add', lib('')], ['add', (app) => { lib('')(app); if (app.find('#wsb_rail [data-act="liball"]')) press(app, '#wsb_rail [data-act="liball"]'); }], ['add', lib('pipe')], ['add', lib('line')], ['add', lib('asm', 1)], ['add', lib('tpl')], ['typing', (app) => { load(app, 'a1'); app.click('wsb_cmd'); flush(app); }], ['keep', (app) => { load(app, 'a1'); app.click(app.find('#wsb_l2 [data-act="keep"]')); app.click(app.find('#wsb_l2 [data-act="keep"]')); flush(app); }],
    ['views', (app) => { load(app, 'a1'); app.win.WTS_schem_page.commit(app.win.WTS_schem.op.setView(P(app).model(), { mode: 'true' }), 'True view'); flush(app); press(app, '#wsb_vb'); }], ['row', row('packer')], ['row', row('tubing')], ['row', (app) => { load(app, 'a1'); P(app).select(inner(app).rows.slice(3, 6).map((r) => r.id)); flush(app); app.click(app.find('#wsb_side [data-k="grpname"]')); }], ['row', row('nipple')],
    ['checks', (app) => { load(app, 'a1'); press(app, '#wsb_ckb'); }], ['checks', (app) => { load(app, 'a1'); pick(app, 'packer'); type(app, '#wsb_side [data-k="od_in"]', '8.6', 'Enter'); press(app, '#wsb_ckb'); }],
    ['tally', (app) => { load(app, 'a1'); app.click('wsb_vt_tally'); flush(app); pick(app, 'packer'); app.click(app.find('#wsb_views [data-k="fluid"]')); }], ['tally', (app) => { load(app, 'a1'); app.click('wsb_vt_tally'); flush(app); press(app, '#wsb_tb [data-act="paste"]'); type(app, '#wsb_dlg [data-k="p.text"]', TALLY); app.select(app.find('#wsb_dlg [data-k="p.mode"]'), app.findAll('#wsb_dlg [data-k="p.mode"] option').filter((o) => /^New tubing/.test(o.textContent))[0].value); flush(app); }],
    ['tally', (app) => { load(app, 'a1'); app.click('wsb_vt_tally'); flush(app); UI.press(app, '#wsb_cb', /Maker/); app.click(app.find('#wsb_views tr:nth-child(3) td[data-c="len"]')); flush(app); }],
    ['sheet', (app) => { load(app, 'd4'); app.click('wsb_vt_sheet'); flush(app); type(app, '#wsb_views [data-k="rev-by"]', 'AB'); press(app, '#wsb_views [data-act="sh-issue"]'); }],
    ['assemblies', (app) => { load(app, 'a1'); app.click('wsb_vt_assemblies'); flush(app); }], ['assemblies', record], ...['made', 'drifted', 'tested', 'more', 'well', 'released'].map((p) => ['assemblies', part(p)]), ['assemblies', (app) => { part('tested')(app); press(app, '#wsb_views [data-act="sh-tadd"]'); press(app, '#wsb_views [data-act="sh-fadd"]'); }], ['assemblies', (app) => { record(app); press(app, '#wsb_views [data-act="sh-row"]'); }],
    ['assemblies', (app) => { part('released')(app); type(app, '#wsb_views [data-at^="form||by"]', 'AB'); type(app, '#wsb_views [data-at^="form||role"]', 'supervisor'); press(app, '#wsb_views [data-act="sh-rel"]'); }],
    ['inside', form('')], ['injection', form('inj')], ['injection', sec('lines', 'a1'), 'read'], ['report', (app) => { load(app, 'a1'); app.click('wsb_vt_report'); flush(app); }]],
  fields: { quick: /^wsb_d_s_/, well: /^wsb_(w_|d_(kind|pipe|top|bot|jt|tpl|dia|td))/, drawing: /^wsb_b_/, add: /^wsb_l_/, typing: /^wsb_cmd$/, views: /^wsb_v_/, row: /^wsb_r_/, tally: /^wsb_(t|d_p)_/, sheet: /^wsb_s_/, assemblies: /^wsb_(a_|sh_cmd$)/, inside: /^wsb_d_(?![ps]_)/, injection: /^wsb_d_(?![ps]_)/ },
  menus: ['Edit row', 'Save \u25be', 'PDF \u25be', 'Send to \u25be', 'Start\u2026', 'Print the sheet\u2026'],
  after: (app) => { app.find('#wsb_root').dispatchEvent(new app.win.Event('focusin', { bubbles: false })); },      // a field gets its id when the page is used
  said: '.wsb-steps, .wsb-ckh',      // marks that need no line of their own: the build checklist and the headings of the list of checks, explained as results of the topic      // of the header or the bar, named in the texts
  flows: {
    well(app, say) { sec('casing')(app); say('Passes Production casing: 1.525 in'); const s = P(app).model().strings.filter((x) => x.name === 'Production casing')[0], e = app.find('#wsb_views [data-k="c.' + s.id + '.wt"]'); app.select(e, Array.from(e.options).filter((o) => o.textContent === '53.5')[0].value); flush(app); say('1.379'); },
    drawing(app, say) { load(app, 'a1'); UI.land(app, '7590 ft'); say('Wireline entry guide (row 10) now at 7,588.00 ft'); say('The string bottom is now at 7,590.00 ft'); load(app, 'a1'); UI.land(app, '7550 ft'); say('these 2 rows have to go:'); say('Landing nipple (row 8)'); },
    add(app, say) { load(app, 'a1'); type(app, '#wsb_rail [data-k="libmd"]', '5000'); press(app, '#wsb_rail .wsb-l-t[data-v="nipple"]'); say('Add Landing nipple at 5,000.00 ft on Tubing'); say('length of Landing nipple (2.00 ft) is a placeholder'); say('it is now 2,438.00 ft long'); },
    typing(app, say) { load(app, 'a1'); cmd(app, 'nipple 50 ft above the packer'); say('its top at 7,458.00 ft'); app.click('wsb_vt_tally'); flush(app); say('7,510.00'); },
    keep(app, say) { load(app, 'a1'); cmd(app, 'sliding sleeve at 5000 ft'); say('it is now 2,436.00 ft long'); load(app, 'a1'); press(app, '#wsb_l2 [data-act="keep"]'); cmd(app, 'sliding sleeve at 5000 ft'); say('8 rows moved down by 4.00 ft', 1); say('Production packer (row 8) now at 7,514.00 ft', 1); say('The string bottom is now at 7,604.00 ft', 1); press(app, '#wsb_l2 [data-act="keep"]'); },
    views(app, say) { load(app, 'd4'); app.click(app.find('#wsb_tb [data-act="mode"][data-v="true"]') || app.findAll('#wsb_tb [data-act="mode"]')[1]); flush(app); say('11,811.02 ft MD'); say('9,164.25 ft TVD'); say('Closure 6,281 ft at 049.5'); say('Hold 48.0'); },
    row(app, say) { load(app, 'a1'); pick(app, 'packer'); const od = (v) => type(app, '#wsb_side [data-k="od_in"]', v, 'Enter'); od('8.2'); say('OD 8.2 in, drift 8.525 in'); say('\u2713 passes'); od('8.45'); say('\u26a0 close fit'); od('8.6'); say('\u2717 too wide'); say('Checks1'); },
    checks(app, say) { load(app, 'a1'); pick(app, 'packer'); type(app, '#wsb_side [data-k="od_in"]', '8.6', 'Enter'); say('is too wide for Production casing: OD 8.6 in against the drift 8.525 in'); say('Checks1'); type(app, '#wsb_side [data-k="od_in"]', '8.2', 'Enter'); say('No open checks'); },
    tally(app, say) { load(app, 'a1'); app.click('wsb_vt_tally'); flush(app); type(app, '#wsb_views [data-k="fluid"]', '8.6', 'Enter'); say('70,494'); say('61,238'); say('5 rows left out'); },
    sheet(app, say) { load(app, 'a1'); app.click('wsb_vt_sheet'); flush(app); press(app, '#wsb_views [data-act="sh-issue"]'); cmd(app, 'nipple at 5000 ft'); say('1 change since revision A'); say('Added row Landing nipple at 5,000.00 ft'); },
    assemblies(app, say) { record(app); say('88.00 ft'); ['6.10', '54.02', '2.05', '25.97'].forEach((v, i) => type(app, '#wsb_a_row_meas_ft_' + (i + 1), v)); press(app, '#wsb_views [data-act="sh-meas"]'); say('88.14 ft'); },
    inside(app, say) { form('')(app); const z = app.find('#wsb_dlg [data-k="size"]'); app.select(z, Array.from(z.options).filter((o) => /^1\.9"/.test(o.textContent))[0].value); type(app, '#wsb_dlg [data-k="bot"]', '7400'); press(app, '#wsb_dlg [data-act="addgo"]'); app.click('wsb_vt_report'); flush(app); ['Hangsat 316.00 ft, sealed hang-off', '59.09 bbl', '66.09 bbl', '2.036 in', '7.031 in'].forEach((t) => say(t)); },
    injection(app, say) { load(app, 'a1'); cmd(app, 'capillary string 1/4 x 0.049 in inside the tubing to 7400 ft, valve 1500 psi'); say('Injection string 1/4", ID 0.152 in'); say('cannot close with Injection string through it'); say('Checks1'); },
    report(app, say) { sec('wp', 'a1')(app); press(app, '#wsb_views [data-act="wpout"]'); press(app, '#wsb_views [data-act="wpout"]'); say('5 pipe intervals were sent to the Nodal Analysis model'); }
  }
};

// ── gaslift, gasdeliv, oilipr (lane C2) ──
const tabs = (app, ...ids) => { ids.forEach((id) => app.click('wts_t_' + id)); app.flush(50); };
const field = (app, id) => { app.click(id); app.flush(50); };
const vals = (app, o, calc) => { Object.keys(o).forEach((id) => { const e = app.el(id); e.value = String(o[id]); app.fire(e, 'input'); app.fire(e, 'change'); }); app.win[calc](); app.flush(50); };
const GL0 = { gl_pr: 3000, gl_pi: 2, gl_dmax: 7700, gl_dpdrop: 25, gl_glr: 800, gl_qo: 800, gl_qw: 400, gl_pwh: 120, gl_pso: 1000, gl_pko: 1100, gl_gor: 300, gl_tub: 'tubing-2.875-6.5', gl_ftub: 20, gl_minsp: 250 };
const gl = (o, right, left, id) => (app) => { vals(app, Object.assign({}, GL0, o), 'calcGasLift'); tabs(app, 'gaslift_in_' + (left || 'well'), 'gaslift_' + (right || 'chart')); if (id) field(app, id); };
const GD0 = { gd_type: 'faf', gd_pr: 1952, gd_pb: 14.65, gd_nass: 0.85, gd_pwfd: 1000, gd_qt: 5000, gd_k1: 'stab', gd_q1: 2624.6, gd_pwf1: 1700, gd_pws1: '', gd_k2: 'stab', gd_q2: 4154.7, gd_pwf2: 1500, gd_pws2: '', gd_k3: 'stab', gd_q3: 5425.1, gd_pwf3: 1300, gd_pws3: '' };
const gd = (o, view) => (app) => { vals(app, Object.assign({}, GD0, o), 'calcGasDeliv'); tabs(app, 'gasdeliv_' + (view || 'plot')); };
const OI0 = { oi_method: 'vogel', oi_pr: 2400, oi_pb: 2400, oi_fe: 1, oi_pwfd: 1200, oi_qt: 150, oi_prf: '', oi_q1: 100, oi_pwf1: 1800, oi_q2: '', oi_pwf2: '' };
const oi = (o, view) => (app) => { vals(app, Object.assign({}, OI0, o), 'calcOilIPR'); tabs(app, 'oilipr_' + (view || 'plot')); };
const gaslift = {
  topics: ['design', 'strip', 'lift', 'valves'],
  states: [['design', gl({}, 'chart', 'well', 'gl_pr')], ['design', gl({ gl_glr: 150 }, 'numbers', 'well', 'gl_pr')], ['design', gl({ gl_dmax: 3000 }, 'numbers', 'well', 'gl_pr')], ['design', gl({ gl_qo: 3000, gl_qw: 1000, gl_pi: 10, gl_tub: 'tubing-1.9-2.9' }, 'numbers', 'well', 'gl_pr')], ['design', gl({ gl_glr: 180 }, 'numbers', 'well', 'gl_pr')],
    ['strip', gl({}, 'chart', 'well', 'gl_pwh')], ['lift', gl({}, 'chart', 'lift', 'gl_pko')], ['valves', gl({}, 'valves')], ['valves', gl({ gl_dpdrop: 90 }, 'valves')], ['valves', gl({ gl_pr: 2600, gl_pi: 3, gl_pso: 450, gl_pko: 450, gl_ftub: 60, gl_minsp: 0, gl_dpdrop: 0 }, 'valves')]],
  fields: { design: /^gl_(pr|pi|dperf|dmax|tub|rough|twh|bht|api|sgg|sgw)$/, strip: /^gl_(pwh|qo|qw|gor|pso|glr)$/, lift: /^gl_(sginj|pko|dpv|dpdrop|gs|ftub|minsp|R)$/ },
  menus: ['Take from \u25be', 'Send to \u25be', 'More \u25be', 'Example', 'Nodal Analysis: valves'], old: []
};
const gasdeliv = {
  topics: ['page'], states: [['page', gd({})], ['page', gd({}, 'table')], ['page', gd({ gd_type: 'single' })], ['page', gd({ gd_q2: 3000 })], ['page', gd({ gd_pwf1: 1940, gd_pwf2: 1935, gd_pwf3: 1930 })], ['page', gd({ gd_type: 'miso', gd_k1: 'trans', gd_pws1: 1952, gd_k2: 'trans', gd_pws2: 1948 })]],
  fields: { page: /^gd_/ }, menus: ['Import \u25be', 'Take from \u25be', 'Send to \u25be', 'More \u25be', 'Example', 'Clear the test points', 'From a file\u2026', 'Paste a table\u2026', 'Import rows', 'Test Data Sheet', 'Nodal Analysis: C and n', 'Nodal Analysis: a and b'], old: []
};
const oilipr = {
  topics: ['page'], states: [['page', oi({})], ['page', oi({}, 'table')], ['page', oi({ oi_method: 'pi', oi_prf: 2000 })], ['page', oi({ oi_fe: 1.3 })], ['page', oi({ oi_pb: 1500, oi_fe: 0.8 })], ['page', oi({ oi_method: 'fetk', oi_q2: 110, oi_pwf2: 1000 })], ['page', oi({ oi_method: 'fetk' })], ['page', oi({ oi_qt: 300 })]],
  fields: { page: /^oi_/ }, menus: ['Import \u25be', 'Send to \u25be', 'More \u25be', 'Example', 'Clear the test points', 'From a file\u2026', 'Paste a table\u2026', 'Import rows'], old: []
};
// ── end gaslift, gasdeliv, oilipr ──
// ── buildup (lane E2): the analysis runs in one go here, in place of the button (the page runs it in slices) ──
const BU = (app) => app.win.WTS_buildup.page, flushB = (app) => app.flush(60);
const buAnalyse = (app) => { const W = app.win, st = BU(app).state(), i = BU(app).gather().input, key = BU(app).pageHash(i); W.__buMemo = W.__buMemo || {}; const a = W.__buMemo[key] || (W.__buMemo[key] = JSON.stringify(W.WTS_buildup.run.analyse(i)));
  st.analysis = app.toWin(JSON.parse(a)); st.review = null; st.pageHash = key; st.input = app.toWin(JSON.parse(JSON.stringify(Object.assign({}, i, { record: { hash: i.record.hash } })))); W.calcBuildup(); flushB(app); };
const buOil = (app) => { const m = BU(app).menus.example()[0]; m.run(); flushB(app); };
const buDone = (app) => { buShut(app); const st = BU(app).state(); if (!st.analysis || BU(app).stale() || app.el('bu_h').value !== '50') { buOil(app); buAnalyse(app); } };
const buTab = (id) => (app) => { buDone(app); BU(app).open(id); flushB(app); };
const buDlg = (tab, sel, act) => (app) => { buDone(app); BU(app).open(tab); flushB(app); const b = app.find(sel) || app.el(sel); if (!b) throw new Error('not on the page: ' + sel); app.click(b); if (act) app.select('bu_dlg_act', act); flushB(app); };      // the form of an action
const buOk = (app, reason) => { app.input('bu_dlg_reason', reason); app.input('bu_dlg_who', 'A. Tester'); app.click('bu_dlg_ok'); flushB(app); };
const buShut = (app) => { if (app.el('bu_dlg').hasAttribute('open')) app.click('bu_dlg_cancel'); BU(app).settings(false); flushB(app); };
const buSet = (app, id, v) => { app.input(id, v); flushB(app); };
const buildup = {
  topics: ['data', 'well', 'tests', 'trend', 'review', 'report', 'alerts'],
  states: [['data', (app) => { app.select('bu_src', 'demo'); flushB(app); BU(app).open('data'); }], ['data', (app) => { buOil(app); app.select('bu_src', 'file'); flushB(app); }], ...['paste', 'historian', 'prism'].map((k) => ['data', (app) => { app.select('bu_src', k); app.el('bu_g_fold').__buF.open(true, true); app.el('bu_a_fold').__buF.open(true, true); app.select('bu_g_tz', 'fixed'); app.select('bu_pd_tz', 'fixed'); app.select('bu_hist_mode', k === 'paste' ? 'date' : 'cum'); BU(app).menus.rates()[1].run(); flushB(app); }]),
    ['data', (app) => { app.select('bu_src', 'paste'); buSet(app, 'bu_g_paste', 'time,pressure\n2026-01-01T00:00,3000\n2026-01-01T01:00,2990\n2026-01-01T02:00,2980'); app.click('bu_g_load'); flushB(app); app.select('bu_fluid', 'gas'); buSet(app, 'bu_a_paste', 'date,oil,gas,water,hours\n2026-01-01,0,900,3,24\nxx,1,1,1,1'); app.click('bu_a_load'); flushB(app); app.el('bu_a_fold').__buF.open(true, true); app.el('bu_g_fold').__buF.open(true, true); }],
    ...['gas', 'water_inj', 'oil'].map((k) => ['well', (app) => { app.select('bu_fluid', k); if (!app.el('bu_dep_on').checked) app.click('bu_dep_on'); if (!app.el('bu_cmp_on').checked) app.click('bu_cmp_on'); BU(app).open('well'); flushB(app); }]),
    ['tests', (app) => { buOil(app); buAnalyse(app); BU(app).open('tests'); app.findAll('#bu_s_S4 .wts-fold, #bu_s_S3 .wts-fold').forEach((f) => f.__buF.open(true, true)); flushB(app); }], ...['window', 'model', 'tc'].map((k) => ['tests', buDlg('tests', '#bu_tbl_tests [data-act="menu"][data-test="B11"]', k), 'read']), ['tests', buDlg('trend', 'bu_ev_add'), 'read'],
    ['trend', buTab('trend')], ['review', buTab('review')], ['review', buDlg('review', '#bu_s_S9 [data-act="menu"]'), 'read'], ['report', buTab('report')],
    ['alerts', (app) => { buDone(app); BU(app).open('data'); BU(app).settings(true); flushB(app); }], ['alerts', (app) => { BU(app).settings(false); BU(app).state().analysis = null; app.win.calcBuildup(); BU(app).settings(true); flushB(app); }]],
  fields: { data: /^bu_(src|demo_kind|patm|rate_mode|[gha]_|pd_|hist_)/, well: /^bu_(fluid|h|phi|mu|B|ct|rw|re|pb|rs|sg|tres|co2|h2s|n2|ptime|pdew|api|mo|bw|muw|alloc_acc|drift|wo|dep_\w+|cmp_\w+)$/, tests: /^bu_(test_sel|dlg_)/, review: /^bu_(eng|so_|qa_q)/, report: /^bu_(rep_detail|ai_)/, alerts: /^bu_(adv|t_|d_|i_|sr_)/ },
  menus: ['More \u25be', 'Example: oil well', 'Take from \u25be', 'PRiSM well inputs', 'Analysis settings\u2026', 'PDF', 'Add a missed shut-in\u2026', 'Import \u25be', 'Columns \u25be', 'From a file\u2026', 'Allocation file\u2026', 'Undo', 'Include this test', 'Status'], old: [],
  reset: (app) => { buShut(app); app.input('bu_wo', ''); app.input('bu_t_abs', '5'); },
  flows: {
    data(app, say) { buOil(app); BU(app).open('data'); flushB(app); say('Loaded 80,137 samples'); say('135 days'); say('production start 2026-01-05'); if (!app.findAll('.wts-msg button').some((b) => b.textContent === 'Undo')) throw new Error('no Undo in the message'); },
    well(app, say) { buOil(app); buAnalyse(app); say('44.1 md'); buSet(app, 'bu_h', '84'); say('Inputs changed'); buAnalyse(app); say('26.3 md'); say('7.81'); say('Skin change+6.64'); say('Absolute skin alert on mechanical skin: none'); say('geometric pseudo-skin 3.35'); },
    tests(app, say) { buOil(app); buAnalyse(app); BU(app).open('tests'); app.click(app.find('#bu_tbl_tests tr[data-test="B5"]')); flushB(app); say('B5: interpreted, shut-in 30 h'); say('2026-02-26'); say('k 45.5 md, S 1.59');
      app.click(app.find('#bu_tbl_tests [data-act="menu"][data-test="B11"]')); app.select('bu_dlg_act', 'exclude'); buOk(app, 'valve moved early'); say('Override recorded: press Analyse'); buAnalyse(app); say('Skin6.66 \u00b1 0.4'); say('Delta skin alert confirmed at B9'); say('confirmed at B10'); app.select('bu_test_sel', ''); flushB(app); },
    trend(app, say) { buOil(app); buAnalyse(app); BU(app).open('trend'); flushB(app); say('Baseline skin0.91'); say('7.55'); say('Delta skin alert confirmed at B9'); say('confirmed at B10'); say('2026-02-20'); say('44.4 md'); say('rate at stake 529.7'); buSet(app, 'bu_wo', '2026-04-20'); buAnalyse(app); say('Baseline skin7.11'); say('from B10, B11'); say('Delta skin alert: none'); buSet(app, 'bu_wo', ''); },
    review(app, say) { buOil(app); buAnalyse(app); BU(app).open('review'); flushB(app); say('0 critical, 0 major, 4 minor, 1 suggestion'); say('stimulation candidate'); app.input('bu_qa_q', 'what if h is 20 % higher?'); app.click('bu_qa_go'); flushB(app); say('k changes by -16.7 % and S by 0.091'); say('The delta alert is unchanged');
      app.input('bu_so_name', 'A. Tester'); app.check('bu_so_ok', true); app.check('bu_so_ack', true); app.click('bu_so_sign'); flushB(app); say('Signed off by A. Tester'); say('StatusSigned off'); },
    report(app, say) { buOil(app); buAnalyse(app); BU(app).open('report'); flushB(app); say('B11: interpreted'); if (app.findAll('#bu_s_S4 canvas').length !== 2) throw new Error('two plots of the picked test'); app.select('bu_rep_detail', 'all'); flushB(app); if (app.findAll('#bu_s_S4 canvas').length !== 18) throw new Error('two plots of 9 tests: ' + app.findAll('#bu_s_S4 canvas').length); say('B1: interpreted'); app.select('bu_rep_detail', 'selected'); flushB(app); },
    alerts(app, say) { buOil(app); buAnalyse(app); say('Absolute skin alert on mechanical skin confirmed at B10'); buSet(app, 'bu_t_abs', '9'); buAnalyse(app); say('threshold 9'); say('Delta skin alert confirmed at B9'); say('Absolute skin alert on mechanical skin: none'); say('crossing about 2026-05-23'); buSet(app, 'bu_t_abs', '5'); }
  }
};

module.exports = {
  // ── wts (lane A) ──
  wts: require('./_help63-wts.js'),
  schematic,
  // ── gaslift, gasdeliv, oilipr (lane C2) ──
  gaslift, gasdeliv, oilipr,
  // ── wellperf (lane C1) ──
  wellperf: require('./_help63-wellperf.js'),
  // ── buildup (lane E2) ──
  buildup,
};
