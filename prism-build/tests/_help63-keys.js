// Help topics of the rebuilt modules (docs/UI-PLAN.md 6.2, 6.5): what tests/help-topics.test.js opens on each page, and which fields belong to which topic.
// One marked block per route; a lane changes only the blocks of its own routes. A route that is not here stands in _help63-open.js.
//   topics   the topics in their order (6.2), checked against the guide
//   states   [topic, fn(app), 'read'] …: brings a pane, a dialog or a menu on the page. Together they show every tab and every field of the module. 'read': another tab
//            whose button the topic names, only its words count
//   fields   topic → pattern of the ids that belong to it; an id without a topic row has its reason in notDocumented of the guide
//   after    done after every state; said: selector of marks that need no line of their own; menus: words of menus and buttons that stand in no state
//   old      parts of the guide of before, whose links must still lead somewhere; more(app): text beside the page that an example may look at
//   moves    true: the readings of the page run on by themselves, HT5 compares its report without digits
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
    report(app, say) { sec('wp', 'a1')(app); press(app, '#wsb_views [data-act="wpout"]'); press(app, '#wsb_views [data-act="wpout"]'); say('5 pipe intervals, grades and the packer depth were sent to the Nodal Analysis model'); }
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

// ── welldyn (lane E1): the wells are the examples of Nodal Analysis; the run goes through the engine of the page in one go (the page plays it in frames) ──
const WD = (app) => app.win.WTS_welldyn_page, wdT = (app) => WD(app).sim().state.t;
const wdWell = (app, k, more) => { const W = app.win, ex = W.WTS_wellperf_page.examples()[k], tb = JSON.parse(JSON.stringify(ex.tables)); if (tb.pump === 'example') tb.pump = JSON.parse(JSON.stringify(W.WTS_wp_esp.example()));
  app.storage.removeItem('wts_wellperf_model'); W.WTS_wp_model.write(app.toWin(Object.assign(tb, more || {}))); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: ex.scalars })); if (more && more.glDesign) { const M = W.WTS_wp_model.read(), j = W.WTS_wp_gl.design(M, W.WTS_wp_system.solve(M)); for (let n = 0; n < 1000 && !j.step().done; n++); W.WTS_wp_model.write({ glValves: W.WTS_wp_gl.valvesFromDesign(j.result()) }); }
  app.storage.removeItem('wts_page_welldyn'); if (!app.document.getElementById('wd_root')) app.hook.nav('welldyn'); WD(app).build(); app.flush(30); };
const wdSet = (app, id, v) => { const e = app.el(id); e.focus(); if (e.tagName === 'SELECT') { e.value = v; app.fire(e, 'change'); app.key(id, 'Enter'); } else { app.input(id, String(v), { change: false }); app.key(id, 'Enter'); } app.flush(30); };
const wdRun = (app, h) => { const d = h * 3600 - wdT(app); if (d > 0) WD(app).sim().run(d, {}); app.win.calcWellDyn(); app.flush(30); };
const wdFor = (app, min) => wdRun(app, wdT(app) / 3600 + min / 60);
const wdPick = (app, k) => { (app.el('wd_preset').value === k ? ['cycle', k] : [k]).forEach((x) => { wdSet(app, 'wd_preset', x); const b = app.find('[data-act="askyes"]'); if (b) app.click(b); app.flush(30); }); };      // the scenario that stands already is not loaded again: another one first
const wdOpt = (app, id, v) => { const e = app.el(id); if (e.type === 'checkbox') { if (e.checked !== v) app.click(e); } else app.input(id, String(v)); app.fire(e, 'change'); app.flush(30); };
const wdTab = (app, id) => { app.click('wts_t_welldyn_' + id); app.flush(30); };
const wdAdd = (app, h, ty, v) => { app.input('wd_ev_t', String(h)); app.el('wd_ev_type').value = ty; app.input('wd_ev_v', String(v)); app.click(app.find('[data-act="evadd"]')); app.flush(30); };
const wdFold = (app, id) => { const f = app.el(id); if (f.__wtsFold && f.__wtsFold.open) f.__wtsFold.open(true, true); else if (app.find('#' + id + ' .wts-fold-b').getAttribute('aria-expanded') !== 'true') app.click(app.find('#' + id + ' .wts-fold-b')); app.flush(30); };
const wdState = (k, pre, sel, fn) => (app) => { wdWell(app, k); wdPick(app, pre); if (fn) fn(app); if (sel) app.click(sel); app.flush(30); };
const TRANS = { wd_resmode: 'transient', wd_k: 50, wd_h: 40, wd_phi: 0.18, wd_ct: 0.000012, wd_mu: 0.8, wd_B: 1.2, wd_rw: 0.354, wd_re: 1500, wd_S: 0 };
const wdTrans = (app) => { wdTab(app, 'setup'); Object.keys(TRANS).forEach((id) => wdOpt(app, id, TRANS[id])); };
const wdStatic = (app, md) => { wdTab(app, 'setup'); wdOpt(app, 'wd_start', 'static'); wdOpt(app, 'wd_static', 'level'); if (md) wdOpt(app, 'wd_level', md); };
const welldyn = {
  topics: ['live', 'strip', 'states', 'charts', 'setup', 'events', 'lift', 'reservoir', 'cases', 'results'],
  states: [['live', (app) => { wdWell(app, 'gas'); wdPick(app, 'gasload'); wdRun(app, 1.5); wdTab(app, 'live'); app.click(app.find('#wd_strip')); app.click('wts_t_welldyn_live'); }], ['live', (app) => { wdRun(app, 2); WD(app).scrub(3600); app.click('wts_t_welldyn_live'); }], ['live', (app) => { app.click('wd_back'); WD(app).mark(); wdFor(app, 5); WD(app).mark(); app.click('wts_t_welldyn_live'); }],
    ['live', (app) => { app.storage.removeItem('wts_wellperf_model'); app.storage.removeItem('wts_page_wellperf'); WD(app).build(); app.click('wts_t_welldyn_live'); }],
    ['strip', wdState('gas', 'steady', 'wd_bean', (app) => wdTab(app, 'live'))], ...['shutin', 'foamer', 'glunload', 'espstart'].map((p) => ['strip', wdState('gas', p, 'wd_psep')]), ['strip', wdState('gl', 'glunload', 'wd_glq')], ['strip', wdState('oil', 'gasload', 'wd_bean')], ['strip', wdState('esp', 'steady', 'wd_hz', (app) => wdRun(app, 0.1))],
    ['states', wdState('gas', 'steady', 'wd_layer', (app) => { wdTab(app, 'live'); wdRun(app, 0.3); })], ...['rates', 'press', 'nodal', 'whp', 'depth', 'close'].map((t) => ['charts', (app) => { wdTab(app, 'live'); app.click('wd_tab_' + t); app.flush(30); }]),
    ['setup', wdState('oil', 'steady', 'wd_start', (app) => { wdStatic(app); wdFold(app, 'wd_f_opt'); })], ['setup', wdState('esp', 'espstart', 'wd_start', (app) => { wdTab(app, 'setup'); wdFold(app, 'wd_f_opt'); })], ['events', wdState('gas', 'gasload', 'wd_ev_t', (app) => wdTab(app, 'setup'))],
    ['lift', (app) => { wdTab(app, 'live'); wdFor(app, 30); app.click('wd_tab_lift'); app.flush(30); }], ...['timer', 'pressure'].map((m) => ['lift', (app) => { wdTab(app, 'setup'); wdFold(app, 'wd_f_cyc'); wdOpt(app, 'wd_cyc_mode', m); app.click('wd_cyc_mode'); }]), ['lift', (app) => { wdWell(app, 'gl'); wdPick(app, 'steady'); wdRun(app, 0.5); wdTab(app, 'results'); app.click('wd_liftcard'); }],
    ['reservoir', wdState('oil', 'shutin', 'wd_k', (app) => { wdTab(app, 'setup'); wdOpt(app, 'wd_resmode', 'transient'); })], ['reservoir', (app) => { wdTrans(app); wdOpt(app, 'wd_S', 5); app.click('wd_reset'); wdRun(app, 2.5); app.click('wd_S'); }], ['cases', (app) => { app.input('wd_case_name', 'A'); app.click(app.find('[data-act="casesave"]')); app.flush(30); app.click('wd_case_name'); }],
    ['results', (app) => { wdTab(app, 'setup'); app.click('wd_notes'); }], ['results', wdState('gas', 'gasload', null, (app) => { wdRun(app, 2); WD(app).rows('export')[0].run(); })], ['results', wdState('oil', 'steady', null, (app) => { wdRun(app, 0.5); wdTab(app, 'results'); })],
    ['results', wdState('oil', 'steady', null, (app) => { wdStatic(app, 4000); wdOpt(app, 'wd_static', 'liquid'); app.click('wd_shut'); wdFor(app, 12); wdTab(app, 'results'); })], ['results', wdState('oil', 'steady', null, (app) => { wdStatic(app, 5000); app.click('wd_shut'); wdRun(app, 0.7); wdTab(app, 'results'); })], ['results', wdState('gas', 'glunload', null, (app) => wdTab(app, 'results'))]],
  fields: { live: /^wd_scrub$/, strip: /^wd_(preset|bean|foam|glq|hz|psep|dur)$/, states: /^wd_layer$/, setup: /^wd_(start|static|liquid|level|cells|closure|temp|fallback|belfroid|backflow|ramp)$/, events: /^wd_ev_/, lift: /^wd_cyc_/, reservoir: /^wd_(resmode|prior|prior_h|k|h|phi|ct|mu|B|rw|re|S)$/, cases: /^wd_case_name$/, results: /^wd_(notes|csv_\w+)$/, charts: /^$/ },
  menus: ['Take from \u25be', 'Send to \u25be', 'More \u25be', 'Marks \u25be', 'Save \u25be', 'PDF \u25be', 'Save as case\u2026', 'PRiSM', 'Save the run as a replay file', 'Open a replay file\u2026', 'CSV of the run\u2026', 'Load', 'Open', 'Static well', 'Steady flow', 'Bean-up steps', 'Shut-in build-up', 'Gas-well loading', 'Gas-lift unloading', 'Transient, radial', 'Steady (IPR)', 'PDF', 'Undo'],
  old: ['run', 'scenario', 'loading', 'shutin', 'oil', 'lift', 'cycles', 'record'],
  more: (app) => ' ' + (WD(app).state().note || '') + ' ' + ((app.document.getElementById('wd_banner') || {}).textContent || ''),
  flows: {
    live(app, say) { wdWell(app, 'gas'); wdPick(app, 'gasload'); wdRun(app, 0.95); say('7,491 Mscf/d'); say('Stable'); wdRun(app, 2); say('2,256 Mscf/d'); say('3,454 psig'); say('1:02:14'); say('Loading up'); },
    strip(app, say) { wdWell(app, 'gas'); wdPick(app, 'steady'); wdRun(app, 2); say('7,491 Mscf/d'); wdSet(app, 'wd_psep', 1200); wdFor(app, 30); say('7,491 Mscf/d'); wdSet(app, 'wd_psep', 2500); wdFor(app, 30); say('6,009 Mscf/d'); say('4,516 psia'); },
    states(app, say) { wdWell(app, 'gas'); wdPick(app, 'steady'); [[20, '5,573 Mscf/d', '1.46', 'Stable'], [16, '3,712 Mscf/d', '0.96', 'Marginal'], [14, '2,862 Mscf/d', '0.73', 'Loading up']].forEach((x) => { wdSet(app, 'wd_bean', x[0]); wdFor(app, 30); say(x[1]); say('Rate / critical' + x[2]); say('State' + x[3]); }); },
    charts(app, say) { wdWell(app, 'oil'); wdPick(app, 'beanup'); wdRun(app, 0.9); say('492 STB/d'); say('419 psig'); wdRun(app, 1.9); say('645 STB/d'); say('390 psig'); wdRun(app, 4); say('916 STB/d'); say('321 psig'); },
    setup(app, say) { wdWell(app, 'oil'); wdPick(app, 'steady'); wdStatic(app, 6000); app.click('wd_reset'); app.click('wd_shut'); wdRun(app, 3); say('916 STB/d'); say('0:21:110:33:06Dead'); wdStatic(app, 5000); app.click('wd_reset'); app.click('wd_shut'); wdRun(app, 0.6); say(/0:18:54[\d:]+Dead/);
      wdPick(app, 'steady'); wdTab(app, 'setup'); wdOpt(app, 'wd_closure', 'driftflux'); wdRun(app, 2); say('603 STB/d'); wdOpt(app, 'wd_closure', 'corr'); wdWell(app, 'gas'); wdPick(app, 'steady'); wdOpt(app, 'wd_closure', 'driftflux'); wdRun(app, 2); say('8,427 Mscf/d'); wdOpt(app, 'wd_closure', 'corr'); },
    events(app, say) { wdWell(app, 'oil'); wdPick(app, 'steady'); wdSet(app, 'wd_dur', 3); wdTab(app, 'setup'); wdAdd(app, 1, 'bean', 24); wdAdd(app, 2, 'shutin', ''); say('1:00:00Bean 24/64user'); say('(events edited)'); wdRun(app, 0.97); say('916 STB/d'); wdRun(app, 1.97); say('650 STB/d'); say('2,680 psia'); wdRun(app, 3); say('689 psig'); say('StateShut in'); },
    lift(app, say) { wdWell(app, 'gas'); wdPick(app, 'gasload'); wdSet(app, 'wd_foam', 1000); wdRun(app, 8); say('Rate / critical0.53'); say('Loading up');
      wdWell(app, 'gl', { glDesign: 1 }); wdPick(app, 'glunload'); wdRun(app, 3); say('Operating valvevalve 4'); say('Liquid rate0 STB/d'); wdRun(app, 4); say('Operating valvevalve 5'); say('1,105 psig'); say('1,010 STB/d');
      wdWell(app, 'esp'); wdPick(app, 'espstart'); wdRun(app, 2); say('ESP ramping0:03:06'); say('1,852 STB/d'); say('1,609 psia'); say('73 %'); wdPick(app, 'steady'); wdSet(app, 'wd_hz', 35); wdRun(app, 1); say('tripped: underload'); },
    reservoir(app, say) { wdWell(app, 'oil'); wdPick(app, 'steady'); wdTrans(app); wdPick(app, 'shutin'); wdRun(app, 10); ['p_ws 2,961 psia', 'k implied (IPR-sized) 50.2 md', '1 h 34 min \u2013 7 h 57 min after shut-in', 'S -0.2'].forEach((x) => say(x)); if (WD(app).rows('send')[0].why) throw new Error('the build-up can go to PRiSM: ' + WD(app).rows('send')[0].why);
      wdTab(app, 'setup'); wdOpt(app, 'wd_k', ''); wdPick(app, 'shutin'); wdRun(app, 4); say('3,000 psia'); },
    cases(app, say) { wdWell(app, 'gas'); wdPick(app, 'gasload'); wdRun(app, 2); say('Liquid in well18.4 bbl'); wdRun(app, 8); say('Liquid in well28 bbl'); say('Rate / critical0.53'); wdTab(app, 'setup'); app.input('wd_case_name', 'Loading A'); app.click(app.find('[data-act="casesave"]')); app.flush(30); say(/Loading A\d{4}-\d\d-\d\d \d\d:\d\d8 h 0 minLoading upLoad/); wdPick(app, 'steady'); app.click(app.find('[data-act="caseload"]')); app.flush(30); say('1:00:00Bean 12/64'); if (app.el('wd_dur').value !== '8') throw new Error('run time ' + app.el('wd_dur').value); },
    results(app, say) { wdWell(app, 'oil'); wdPick(app, 'steady'); wdRun(app, 2); say('914 STB/d at 2,543 psia'); say('916 STB/d'); say('2,542 psia'); say('\u2713 Distance from the nodal operating point: rate 0.19 %, BHP 0.03 %'); }
  }
};
// ── end welldyn ──
// ── lane F1 (6.6): flowline, lineheat, pipesz, hydrate, pipelife, cheminj. A page starts from the values of its first example, then the few that the state changes ──
const put = (app, o) => { Object.keys(o).forEach((id) => { const e = app.el(id); if (e.type === 'checkbox') { if (e.checked !== !!o[id]) app.click(e); return; } if (e.value === String(o[id])) return; e.value = String(o[id]); app.fire(e, 'input'); app.fire(e, 'change'); }); app.flush(60); };
const first = (app, r) => { const t = app.win.WTS_help.load().guides[r].topics; return (t.filter((x) => x.id === 'lines')[0] || t[0]).example.set; };
const at = (r) => (tab, id, o, then) => (app) => { put(app, first(app, r)); if (o) [].concat(o).forEach((x) => put(app, x)); if (tab) tabs(app, r + '_' + tab); if (then) then(app); if (id) field(app, id); };
const fl = at('flowline'), lh = at('lineheat'), pz = at('pipesz');
const flowline = {
  topics: ['well', 'flare', 'fittings', 'fluid', 'strip'],
  states: [['fittings', fl('well', null, { fl_w1_fit: 'el90l:2;gate:1' }, (app) => { if (app.el('fl_fitp_w').hidden) app.click('fl_w1_fitb'); app.click(app.find('#fl_fitp_w [data-k="el45+"]')); app.click(app.find('#fl_fitp_w [data-k="el45-"]')); }), 'read'], ['well', fl('well', 'fl_w1_len')], ['well', fl('well', 'fl_w1_len', { fl_pwh: 360 })], ['well', fl('well', 'fl_w1_len', { fl_pwh: 280 })], ['well', fl('well', 'fl_w1_len', { fl_psep: 15 })], ['well', fl('well', 'fl_w1_len', { fl_w1_dz: -150, fl_w2_dz: -250, fl_qg: 0.05, fl_psep: 0 })],
    ['flare', fl('flare', 'fl_dptip')], ['flare', fl('flare', 'fl_dptip', { fl_psep: 15 })], ['flare', fl('flare', 'fl_dptip', { fl_qg: 5 })], ['flare', fl('flare', 'fl_dptip', { fl_qg: 8, fl_psvset: 300 })], ['flare', fl('flare', 'fl_dptip', { fl_psvset: 150 })], ['flare', fl('flare', 'fl_dptip', { fl_psvset: 265 })],
    ['flare', fl('flare', 'fl_dptip', { fl_t0: 40, fl_t1: 35, fl_mdmt: 60 })], ['flare', fl('flare', 'fl_dptip', { fl_qg: 0 })], ['flare', fl('flare', 'fl_dptip', { fl_psep: 24 })], ['flare', fl('flare', 'fl_dptip', { fl_qg: 60 })],
    ['fluid', fl('fluid', 'fl_api')], ['fluid', fl('fluid', 'fl_api', { fl_tmode: 'heat' })], ['strip', fl('well', 'fl_pwh')]],
  fields: { well: /^fl_w\d_/, flare: /^fl_(f\d_|dptip$|mdmt$|psvset$|xt$)/, fluid: /^fl_(api|sgg|sgw|rough|payne|accel|tmode|fitf|tair|wind|eps|wall|ins|kp|kins|cpo|cpw|cpg|jt)$/, strip: /^fl_(pwh|qg|qo|qw|t0|psep|t1)$/, fittings: /^$/ },
  flows: { fittings(app, say) { fl('well', 'fl_w1_len', { fl_w1_fit: '', fl_w2_fit: '' })(app); say('309.4 psig'); put(app, { fl_w1_fit: 'el90l:2;el45:1;teeBr:1;gate:1', fl_w2_fit: 'el90l:1;teeBr:1;gate:1' }); say('313.1 psig'); say('63.1 psi'); say('3.9 psi'); put(app, { fl_w1_fit: '', fl_w2_fit: '' }); } },
  menus: ['Take from \u25be', 'Send to \u25be', 'More \u25be'], old: ['strip', 'heat']
};
const lineheat = {
  topics: ['line', 'fluid', 'strip'],
  states: [['line', lh('line', 'lh_s1_len')], ['line', lh('line', 'lh_s1_len', { lh_t0: 180 })], ['line', lh('line', 'lh_s1_len', { lh_t0: 200 })], ['line', lh('line', 'lh_s1_len', { lh_s3_type: 'buried', lh_s3_depth: 3 })], ['fluid', lh('fluid', 'lh_api')], ['fluid', lh('fluid', 'lh_api', { lh_s3_type: 'buried', lh_s3_depth: 3 })], ['strip', lh('line', 'lh_p0')]],
  fields: { line: /^lh_s\d_/, fluid: /^lh_(api|cpo|sgg|cpg|sgw|cpw|jt|kp|kins|eps|hi|tsoil|ksoil)$/, strip: /^lh_(p0|t0|qg|qo|qw|tair|wind)$/ },
  menus: ['Take from \u25be', 'Send to \u25be', 'More \u25be'], old: ['strip']
};
const pipesz = {
  topics: ['page'], states: [['page', pz('', 'pp_p')], ['page', pz('', 'pp_p', { pp_fluid: 'gas', pp_sg: 0.7 })], ['page', pz('', 'pp_p', { pp_fluid: 'gas', pp_sg: 0.7, pp_t: 120 })], ['page', pz('', 'pp_p', { pp_fluid: 'gas', pp_sg: 1.4, pp_t: 40, pp_p: 9000 })], ['page', pz('', 'ev_p', { ev_sol: 'sand', ev_sand: 5 })], ['page', pz('', 'ev_p', { ev_sol: 'sand', ev_sand: 200 })]],
  fields: { page: /^(pp|ev)_/ }, menus: ['Send to \u25be', 'Erosional velocity check'], old: ['erosion']
};
const hy = at('hydrate'), pl = at('pipelife');
const sour = (app) => { app.win.WTS_gascomp.set({ x: { c1: 75, h2s: 10, co2: 8, c2: 5, c3: 2 }, name: 'Sour gas' }); app.flush(60); };
const hydrate = {
  topics: ['points', 'strip', 'curves'],
  states: [['points', hy('', 'hy_dn_P_1')], ['points', hy('', 'hy_dn_P_1', { wts_hydrate_inj_1: 500 })], ['points', hy('', 'hy_dn_P_1', { wts_hydrate_inhib: 'meg', wts_hydrate_safety: 10 })], ['points', hy('', 'hy_dn_P_1', { wts_hydrate_inhib: 'methanol', hy_dn_T_3: -80 })], ['points', hy('', 'hy_dn_P_1', { hy_tgt_1: 60 })], ['points', hy('', 'hy_dn_P_1', { hy_dn_P_0: 5000 })], ['points', hy('', 'hy_dn_P_1', { hy_up_T_0: 60 })],
    ['points', hy('', 'hy_dn_P_1', { wts_hydrate_sg: 1.2 })], ['points', hy('', 'hy_dn_P_1', { wts_hydrate_qw: 0, wts_hydrate_q: 0 })], ['strip', hy('', 'wts_hydrate_q')],
    ['points', (app) => { sour(app); hy('', 'hy_dn_P_1')(app); }], ['points', (app) => { sour(app); hy('', 'hy_dn_P_1', { hy_src: 'comp' })(app); app.win.WTS_gascomp.clear(); app.flush(60); }], ['curves', (app) => { sour(app); hy('', 'hy_dn_P_1', { hy_src: 'comp' })(app); }, true]],
  fields: { points: /^(hy_(up|dn)_[PT]|hy_tgt|wts_hydrate_inj)_\d$/, strip: /^(wts_hydrate_(q|qw|sg|safety|inhib)|hy_src)$/, curves: /^$/ },
  menus: ['Take from \u25be', 'Send to \u25be'], old: ['strip', 'hydrate'],
  // 6.8: the sour gas of the specification, 1,000 psia behind the choke
  flows: { curves: (app) => { sour(app); const s = { wts_hydrate_sg: 0.737, wts_hydrate_safety: 5, wts_hydrate_inhib: 'methanol', hy_dn_P_1: 985.304, hy_dn_T_1: 60, hy_src: 'grav' }, n = () => app.win.WTS_state.hydrate.nodes[1], is = (o, t, w) => { hy('', 'hy_dn_P_1', Object.assign({}, s, o))(app); app.flush(200); if (Math.abs(n().T_hyd_no_inhibitor_F - t) > 0.05 || Math.abs(n().wt_pct_needed - w) > 0.05) throw new Error(JSON.stringify([o, n().T_hyd_no_inhibitor_F, n().wt_pct_needed])); }; is({}, 65.77, 13.35); is({ hy_src: 'comp' }, 76.66, 24.4); } }
};
const pipelife = {
  topics: ['life', 'pipe', 'strip'],
  states: [['life', pl('life', 'wts_pl_seg1_pseg')], ['life', pl('life', 'wts_pl_seg1_pseg', { wts_pl_qg: 5 })], ['life', pl('life', 'wts_pl_seg0_pseg', { wts_pl_seg3_meas: 0.05 })], ['pipe', pl('pipe', 'wts_pl_seg0_nps')], ['pipe', pl('pipe', 'wts_pl_seg0_nps', { wts_pl_model: 'legacy' })], ['strip', pl('life', 'wts_pl_qg')]],
  fields: { life: /^wts_pl_seg\d_(pseg|tseg|meas)$/, pipe: /^wts_pl_(seg\d_(mat|nps|sch|len|minspec|fail|dp|dt)|model|dp|rd|gf|c|bypass)$/, strip: /^wts_pl_(qg|qo|qw|sand|sg|osg)$/ },
  menus: ['Take from \u25be'], old: ['strip', 'res']
};
const cj = at('cheminj'), CJ_NEW = { cj_adv_basis: false, cj_adv_1: false, cj_dhsi_1: '', cj_mawp_1: '', cj_cal_ml: '', cj_cal_s: '', cj_cal_air: '', cj_cal_line: 1 }, cx = (tab, id, o, then) => cj(tab, id, [CJ_NEW].concat(o || []), then);
const cheminj = {
  topics: ['stream', 'hydrate', 'lines', 'pump', 'summary', 'strip'],
  states: [['stream', cx('stream', 'cj_sg')], ['stream', cx('stream', 'cj_sg', { cj_adv_basis: true, cj_thsrc: 'user', cj_jt: 'user' })],
    ['hydrate', cx('hydrate')], ['hydrate', cx('hydrate', '', { cj_fwht: 150 })], ['hydrate', cx('hydrate', '', { cj_fwhp: 2000 })], ['hydrate', cx('hydrate', '', { cj_dose_1: 30, cj_margin: 5, cj_fjt: 1 })], ['hydrate', cx('hydrate', '', { cj_h2s: 5000, cj_qo: 2000, cj_dose_1: 60 })], ['hydrate', cx('hydrate', '', { cj_h2s: 50000 })], ['hydrate', cx('hydrate', '', { cj_pt_1: 'sepgas', cj_jt: 'rule' })], ['hydrate', cx('hydrate', '', { cj_sithp: 6000, cj_lean_1: 50 })], ['hydrate', cx('hydrate', '', { cj_fwhp: 4000 })],
    ['lines', cx('lines', 'cj_pt_1')], ['lines', cx('lines', 'cj_pt_1', { cj_adv_1: true })], ['lines', cx('lines', 'cj_pt_1', { cj_sithp: 4600 })], ['lines', cx('lines', 'cj_pt_1', [{ cj_adv_1: true }, { cj_pump_1: 'pneu_plunger' }])], ['lines', cx('lines', 'cj_pt_1', [{ cj_adv_1: true, cj_mawp_1: 3000 }, { cj_pump_1: 'elec_plunger' }])], ['lines', cx('lines', 'cj_pt_1', { cj_pump_1: 'elec_hyd_diaph' })], ['lines', cx('lines', 'cj_pt_1', { cj_pump_1: 'air_diaph' })],
    ['lines', cx('lines', 'cj_pt_1', [{ cj_h2s: 50, cj_adv_1: true }, { cj_chem_1: 'h2s_mea_triazine' }])], ['lines', cx('lines', 'cj_pt_1', [{ cj_adv_1: true }, { cj_chem_1: 'o2_scavenger' }])], ['lines', cx('lines', 'cj_pt_1', [{ cj_supgas: 'well', cj_h2s: 100 }, { cj_dose_1: 30 }])], ['lines', cx('lines', 'cj_pt_1', { cj_qw: 20 })], ['lines', cx('lines', 'cj_pt_1', { cj_pt_1: 'tank' })], ['lines', cx('lines', 'cj_pt_1', { cj_pt_1: 'dsch' })],
    ['lines', cx('lines', 'cj_pt_1', { cj_pt_1: 'dh' })], ['lines', cx('lines', 'cj_pt_1', [{ cj_pt_1: 'dh' }, { cj_dhcol_1: 8000, cj_dhlen_1: 8200, cj_dhid_1: 0.152, cj_dhcv_1: 1500, cj_dhpf_1: 3800, cj_dhpm_1: 3000, cj_dhsi_1: 'grad', cj_dhtc_1: 200 }])], ['lines', cx('lines', 'cj_pt_1', [{ cj_pt_1: 'dh' }, { cj_dhpm_1: 500, cj_dhcv_1: 100, cj_dhsi_1: 'pres' }])],
    ['pump', cx('pump', 'cj_cal_line')], ['pump', cx('pump', 'cj_cal_line', [{ cj_cal_ml: 300 }, { cj_cal_s: 60, cj_cal_air: 39.2 }])], ['pump', cx('pump', 'cj_cal_line', { cj_cal_ml: 300 })], ['pump', cx('pump', 'cj_cal_line', [{ cj_pump_1: 'elec_mech_diaph' }, { cj_cal_line: 3 }])],
    ['summary', cx('summary', 'cj_nlines')], ['summary', cx('summary', 'cj_nlines', [{ cj_qo: 2000 }, { cj_nlines: 2 }, { cj_chem_2: 'demulsifier' }])], ['strip', cx('lines', 'cj_sithp')]],
  fields: { stream: /^cj_(sg|h2s|co2|n2|qo|api|sgw|wbasis|h2so|h2sw|jt|tck|htr|thtr|tsep|psvsep|whclass|haz|supgas|pbpv|margin|fjt|thsrc|thuser|thuserp|method|cond|h2scus|pmpct|pmabs|ratebasis|days|psup|adv_basis|fc|glyloss|sour|band_g|band_a|minf)$/,
    lines: /^cj_[a-z0-9]+_[1-6]$/, pump: /^cj_(cal_\w+|chart_line)$/, summary: /^cj_nlines$/, strip: /^cj_(sithp|fwhp|fwht|qg|qw|pck|psep|tamb)$/ },
  menus: ['Take from \u25be', 'More \u25be'], old: ['strip', 'cheminj', 'downhole']
};
// ── end lane F1 ──
// ── modbus, wellos, historian (lane V, 6.6): the devices answer a moment later, so what needs an answer stands in help-livedata.test.js ──
const MB = (app) => app.win.WTS_modbus, mbCtl = (app) => MB(app).page.controller(), mbTab = (app, t) => { app.click('wts_t_modbus_' + t); flush(app); };
const mbSet = (app, id, v) => { const e = app.el(id); if (!e) throw new Error('not on the page: ' + id); if (e.tagName === 'SELECT') app.select(e, v); else if (e.type === 'checkbox') { if (e.checked !== !!v) app.click(e); } else app.change(e, v); flush(app); };
const mbCfg = (app, o) => { const M = MB(app), c = o === 'demo' ? M.demoConfig() : M.normalizeConfig(o || {}).config; M.saveConfig(c); app.hook.nav('home'); app.hook.nav('modbus'); app.flush(10); };
const mbDev = (o) => Object.assign(JSON.parse('{"id":"d1","name":"Skid PLC","transport":"ws","host":"192.168.1.10","port":502,"unit":1}'), o);
const mbTag = (o) => Object.assign({ id: 't1', name: 'PT1', device: 'd1', table: 'holding', address: 0, type: 'float32', unit: 'psig' }, o);
const mbOpen = (app) => app.findAll('#mbc_guide details, #mbc_tpl details').forEach((d) => d.setAttribute('open', ''));
const mbTpl = (o) => (app) => { mbCfg(app, o && o.cfg); mbCtl(app).openTemplate(); if (o && o.key) mbSet(app, 'mbc_p_key', o.key); if (o && o.sim) mbSet(app, 'mbc_p_transport', 'sim'); mbOpen(app); if (o && o.press) app.click(app.find('#mbc_tpl [data-act="tpl-apply"]')); mbOpen(app); flush(app); };
const modbus = {
  topics: ['devices', 'tags', 'alarms', 'logging', 'write', 'sim', 'bridge', 'template'],
  states: [['devices', (app) => mbCfg(app)], ['devices', (app) => { mbCfg(app); app.click(app.find('#mbc_first [data-act="demo"]')); app.click(app.find('#mbc_devset [data-v="time"]')); flush(app); }], ['devices', (app) => { mbCfg(app, { devices: [mbDev({ host: '' }), mbDev({ id: 'd2', name: 'Serial', transport: 'serial', unit: 0 }), mbDev({ id: 'd3', name: 'Far', url: 'http://x' })] }); }],
    ['devices', (app) => { mbCfg(app); mbCtl(app).importText('{', 'imp-json'); }], ['devices', (app) => { mbCfg(app); mbCtl(app).importText('a,b\n1,2', 'imp-csv'); }], ['tags', (app) => { mbCfg(app, { devices: [mbDev()] }); mbCtl(app).importText('name,address\nA,1', 'imp-csv'); mbTab(app, 'tags'); }],
    ['tags', (app) => { mbCfg(app, { devices: [mbDev(), mbDev({ id: 'd2', name: 'Second' })], tags: [mbTag({ scale: { mode: 'linear', rawMin: 0, rawMax: 0 } }), mbTag({ id: 't2', name: 'PT2', scale: { mode: 'gain', gain: 0 } }), mbTag({ id: 't3', name: 'TT1', unit: 'degC', link: 'whp' })] }); mbTab(app, 'tags'); app.click(app.find('#mbc_taghalf [data-v="fmt"]')); app.click(app.find('#mbc_taghalf [data-v="reg"]')); }],
    ['tags', (app) => { mbCfg(app, { devices: [mbDev()], tags: [mbTag({ scale: { mode: 'linear' } })] }); mbTab(app, 'tags'); app.click(app.find('#mbc_taghalf [data-v="fmt"]')); }], ['tags', (app) => { mbCfg(app, { devices: [mbDev()], tags: [mbTag({ scale: { mode: 'gain' } }), mbTag({ id: 't2' }), mbTag({ id: 't3', address: 70000 }), mbTag({ id: 't4', name: 'B4', scale: { mode: 'gain', gain: 0 } }), mbTag({ id: 't5', name: 'B5', address: 70000 })] }); mbTab(app, 'tags'); app.click(app.find('#mbc_taghalf [data-v="fmt"]')); }],
    ['alarms', (app) => { mbCfg(app, 'demo'); mbTab(app, 'alarms'); }], ['alarms', (app) => { mbCfg(app, 'demo'); mbTab(app, 'alarms'); mbSet(app, 'mbc_t_alarm_hihi_1', '3200'); }], ['logging', (app) => { mbCfg(app, 'demo'); mbTab(app, 'logging'); mbSet(app, 'mbc_t_gasBase_1', '60F_14.73'); }],
    ['write', (app) => { mbCfg(app, 'demo'); mbTab(app, 'write'); }], ['write', (app) => { mbCfg(app, { devices: [mbDev({ host: '' })] }); mbTab(app, 'write'); app.click(app.find('[data-act="write"]')); }], ['sim', (app) => { mbCfg(app, 'demo'); mbTab(app, 'sim'); }], ['sim', (app) => { app.win.WTS_liveSpread.apply({ mode: 'new', transport: 'sim' }); app.hook.nav('home'); app.hook.nav('modbus'); mbTab(app, 'sim'); }],
    ['bridge', (app) => { mbCfg(app, { devices: [mbDev()] }); mbTab(app, 'bridge'); mbOpen(app); }], ['bridge', (app) => { mbCfg(app, { devices: [mbDev()] }); mbTab(app, 'bridge'); mbSet(app, 'mbc_g_anyIp', false); mbSet(app, 'mbc_g_extra', 'nonsense target'); mbOpen(app); }],
    ['template', mbTpl()], ['template', mbTpl({ press: 1 })], ['template', mbTpl({ key: 'surgeTank' })], ['template', mbTpl({ cfg: { devices: [mbDev()], tags: [mbTag({ name: 'WHP', link: 'whp' })] }, sim: 1 })], ['tags', mbTpl({ sim: 1, press: 1 })]],
  fields: { devices: /^mbc_d_/, tags: /^mbc_(base$|t_(name|device|table|address|type|unit|link|order|scale_\w+)_)/, alarms: /^mbc_t_(alarm_\w+|deadband|flatS|flatBand)_/, logging: /^mbc_t_(log|logDeadband|logMinMs|gasBase|desc)_/, write: /^mbc_(writes|wtag_sel|wval)$/, sim: /^mbc_s_/, bridge: /^mbc_g_/, template: /^mbc_p_/ },
  menus: ['+ Add \u25be', 'Import \u25be', 'More \u25be', 'Undo', 'Export tags (.csv)', 'Demo device', 'From a template\u2026', 'Undo template'],
  old: ['devices', 'tags', 'writes', 'io', 'setup', 'template'], reset: (app) => { mbCfg(app); },
  flows: {
    limits(app, say) { mbCfg(app, 'demo'); mbTab(app, 'alarms'); mbSet(app, 'mbc_t_alarm_hihi_1', '3200'); say('⚠ WHP: alarm limits must satisfy LOLO ≤ LO < HI ≤ HIHI'); if (!/⚠/.test(app.el('wts_t_modbus_alarms').textContent)) throw new Error('no mark on the tab'); mbSet(app, 'mbc_t_alarm_hihi_1', '3500'); if (/⚠/.test(app.el('wts_t_modbus_alarms').textContent)) throw new Error('the mark stays'); },
    bridge(app, say) { mbCfg(app, { devices: [mbDev()] }); mbTab(app, 'bridge'); mbSet(app, 'mbc_g_anyIp', false); say('✓ Skid PLC — 192.168.1.10:502'); if (app.find('[data-act="guide-installer"]').disabled) throw new Error('no installer'); },
    template(app, say) { mbCfg(app); app.click(app.find('#mbc_first [data-act="tpl-open"]')); mbSet(app, 'mbc_p_transport', 'sim'); app.click(app.find('#mbc_tpl [data-act="tpl-apply"]')); flush(app); say('✓ Surge tank: 1 device, 13 tags added (7 linked to app variables)'); if (mbCtl(app).config().devices[0].name !== 'Surge tank spread') throw new Error('name'); }
  }
};
const WOS = (app) => MB(app).wellos.controller(), wosTab = (app, t) => { app.click('wts_t_wellos_' + t); flush(app); };
const wosUp = (app, o) => { o = o || {}; const V = app.win.WTS_wellosExt.viewer; if (V.isOpen()) V.close(); app.hook.nav('home'); app.storage.setItem('wts_wellos_ui', JSON.stringify(Object.assign({ source: 'form', view: '2d' }, o.ui))); app.win.WTS_liveSpread.unbind(); app.win.WTS_liveSpread.orifice.clear(); if (o.spread) app.win.WTS_liveSpread.apply({ mode: 'new', transport: 'sim' }); else MB(app).saveConfig(o.cfg || MB(app).normalizeConfig({}).config); app.hook.nav('wellos'); app.flush(1200); return WOS(app); };
const MOD = { source: 'modbus' }, STD = () => ({ devices: [mbDev({ transport: 'sim' })], tags: [mbTag({ name: 'STD', unit: 'inH2O', link: 'surge_dp' }), mbTag({ id: 't2', name: 'STP', address: 2, link: 'surge_p' }), mbTag({ id: 't3', name: 'STT', address: 4, unit: 'degF', link: 'surge_t' })] });
const wosSet = (app, o) => Object.keys(o).forEach((id) => { const e = app.el(id); e.value = String(o[id]); e.dispatchEvent(new app.win.CustomEvent('input', { bubbles: true, detail: { user: true } })); });
const act = (app, a) => { app.click(app.find('#wos_root [data-act="' + a + '"]')); flush(app); };
const spr = (v, a) => (app) => { wosUp(app, { spread: 1, ui: { source: 'modbus', view: 'spread' } }); wosTab(app, 'meter'); wosSet(app, v || {}); if (a) act(app, a); }, orf = (v, a) => (app) => { wosUp(app, { cfg: MB(app).normalizeConfig(STD()).config, ui: MOD }); wosTab(app, 'meter'); wosSet(app, v || {}); if (a) act(app, a); };
const wellos = {
  topics: ['live', 'views', 'trends', 'meter', 'alarms', 'logging', 'all', 'viewer'],
  states: [['live', (app) => { wosUp(app); }], ['views', (app) => { wosUp(app); app.click(app.findAll('#wos_root button').find((b) => /^View: /.test(b.getAttribute('aria-label') || ''))); app.flush(50); }], ['live', (app) => { wosUp(app, { ui: MOD }); }], ['live', (app) => { wosUp(app); app.click('wos_srcb'); }], ['trends', (app) => { wosUp(app); wosTab(app, 'trends'); app.click('wos_ser'); }],
    ['meter', spr()], ['meter', spr({ sp_bore: 3.5, sp_pipe: 3.068, sp_sg: 0.7 }, 'sp-save')], ['meter', spr({ sp_bore: 0.2, sp_pipe: 3.068, sp_sg: 20, sp_patm: 30 }, 'sp-save')], ['meter', spr({ sp_bore: 40, sp_pipe: 99, sp_sg: 0.7 }, 'sp-save')], ['meter', spr({ sp_bore: 1.5, sp_pipe: 3.068, sp_sg: 0.7 }, 'sp-save')], ['meter', spr({ sp_fa: 0, sp_h: 0 }, 'sp-gauge')], ['meter', spr({}, 'sp-gauge')], ['meter', spr({}, 'sp-reset')],
    ['meter', orf()], ['meter', orf({}, 'orf-save')], ['meter', orf({ wos_orf_d: 0.15, wos_orf_D: 2.067 }, 'orf-save')], ['meter', orf({ wos_orf_d: 1, wos_orf_D: 2.067, wos_orf_sg: 5, wos_orf_pa: 1 }, 'orf-save')], ['meter', orf({ wos_orf_d: 1, wos_orf_D: 2.067 }, 'orf-save')], ['meter', (app) => { orf({ wos_orf_d: 1, wos_orf_D: 2.067 }, 'orf-save')(app); act(app, 'orf-reset'); }],
    ['alarms', (app) => { wosUp(app); wosTab(app, 'alarms'); }], ['logging', (app) => { wosUp(app); wosTab(app, 'logging'); act(app, 'logstart'); act(app, 'logstop'); }], ['logging', (app) => { const c = wosUp(app); wosTab(app, 'logging'); app.flush(5000); c.sendToPrism(); }], ['logging', (app) => { const c = wosUp(app, { ui: MOD }); wosTab(app, 'logging'); c.sendToPrism(); }], ['all', (app) => { wosUp(app); wosTab(app, 'all'); app.find('#wos_method .wts-fold-b').click(); flush(app); }],
    ['viewer', (app) => { wosUp(app, { cfg: MB(app).demoConfig(), ui: MOD }); act(app, 'viewer'); }]],
  fields: { live: /^$/, views: /^$/, trends: /^$/, meter: /^(sp_|wos_orf_)/, alarms: /^$/, logging: /^wos_prism_var$/, all: /^$/, viewer: /^$/ },
  menus: ['Lines \u25be', 'Send to \u25be', 'More \u25be', 'Pause polling', 'Demo device', 'Modbus set-up \u2192', '\u26f6 Viewer', '\u2193'], old: [], moves: true, reset: (app) => { wosUp(app); },
  flows: {
    live(app, say) { wosUp(app); app.flush(4000); say(/Wellhead pressure\s*3000 psig/); say(/Separator pressure\s*1(49|50)\.\d psig/); say(/Water cut\s*16\.7 %/); say(/GOR \(sep\)\s*(9,9|10,)\d\d\d? scf\/STB/); },
    trends(app, say) { wosUp(app); wosTab(app, 'trends'); app.flush(1200); say('Lines 4 ▾'); if (app.find('#wos_root [data-act="win"].on').textContent !== '30 min') throw new Error('window'); if (['whp', 'sep_p', 'gas_rate', 'oil_rate'].join() !== Array.from(WOS(app).ui().trend).join()) throw new Error('lines'); },
    logging(app, say) { wosUp(app); wosTab(app, 'logging'); act(app, 'logstart'); app.flush(5000); act(app, 'logstop'); say(/[4-7] row\(s\) recorded/); const n = app.downloads.length; act(app, 'logcsv'); if (app.downloads.length !== n + 1 || !/^wellos-log-(?:[\w-]+-)?\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d\.csv$/.test(app.downloads[n].filename)) throw new Error('file'); }
  }
};
const hsTab = (t, then) => (app) => { app.hook.nav('home'); app.hook.nav('historian'); app.flush(50); app.click('wts_t_historian_' + t); flush(app); if (then) then(app); };
const historian = {
  topics: ['trend', 'table', 'restore', 'storage'],
  states: [['trend', hsTab('trend')], ['trend', hsTab('trend', (app) => { app.click(app.find('#hist_bar .wts-seg [data-v="custom"]')); app.change('hist_f_to', '2020-01-01T00:00:00'); app.click('hist_custom_apply'); flush(app); })], ['trend', hsTab('trend', (app) => { app.click('hist_tags_btn'); })],
    ['table', hsTab('table')], ['restore', hsTab('restore')], ['restore', hsTab('restore', (app) => { app.click('hist_export_btn'); app.click('hist_import_btn'); flush(app); })], ['storage', hsTab('storage')], ['storage', hsTab('storage', (app) => { app.click('hist_purge_btn'); flush(app); })]],
  fields: { trend: /^hist_f_(find|from|to|agg|layout|units)$/, table: /^hist_f_t(mode|bucket|q|ps)$/, restore: /^hist_f_(x\w+|file|imode|idup)$/, storage: /^hist_f_(logform|days|dsdays|maxrows|engine|pbefore|ptags)$/ },
  menus: ['More \u25be', 'Tags', 'Add 24 h of demo history', 'PDF \u25be', 'Log', 'Database backup'], old: []
};
// ── end modbus, wellos, historian ──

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
  // ── welldyn (lane E1) ──
  welldyn,
  // ── testlog, clientinfo, wells (lane T1 of 6.6): last, because the examples of wells add wells ──
  ...require('./_help63-t1.js'),
  // ── lane F1 (6.6) ──
  flowline, lineheat, pipesz, hydrate, pipelife, cheminj,
  // ── aga3, orifice, oilgas, mcfshr, turbmeter, solgor, proving, sepqc (lane M1 of 6.6) ──
  ...require('./_help66-m1.js'),
  // ── modbus, wellos, historian (lane V) ──
  modbus, wellos, historian,
  // ── choke, chokeflow, chokeperf, chokecnv, esdhi, esdlo, liquidline, h2sroe (lane M2 of 6.6) ──
  ...require('./_help66-m2.js'),
  // ── sephand, seprate, sep, heater, flare, prv, flamearr, dispersion, flareghg (lane P1 of 6.6) ──
  ...require('./_help66-p1.js'),
  // ── wellkill, integrity, bottomsup, complfluids, casing, chem (lane T2 of 6.6) ──
  ...require('./_help66-t2.js'),
  // ── noise (group C of 6.8) ──
  ...require('./_help68-noise.js'),
  // ── gascalc, fluid, gaspvt, scale, vessel, tank, pumpsz, arc, aircomp, gensz, cablesz, vdrop, elec, units, analogsig (lane P2 of 6.6) ──
  ...require('./_help66-p2.js'),
  // ── leakrate, welldepth (release 6.8, group A) ──
  ...require('./_help68-a.js'),
  // ── gascloud (group B of 6.8) ──
  ...require('./_help68-b.js'),
};
