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
const GL0 = { gl_pr: 3000, gl_pi: 2, gl_dmax: 7700, gl_dpdrop: 25, gl_glr: 800, gl_qo: 800, gl_qw: 400, gl_pwh: 120, gl_pso: 1000, gl_pko: 1100, gl_gor: 300, gl_tub: 'tubing-2.875-6.5' };
const gl = (o, right, left, id) => (app) => { vals(app, Object.assign({}, GL0, o), 'calcGasLift'); tabs(app, 'gaslift_in_' + (left || 'well'), 'gaslift_' + (right || 'chart')); if (id) field(app, id); };
const GD0 = { gd_type: 'faf', gd_pr: 1952, gd_pb: 14.65, gd_nass: 0.85, gd_pwfd: 1000, gd_qt: 5000, gd_k1: 'stab', gd_q1: 2624.6, gd_pwf1: 1700, gd_pws1: '', gd_k2: 'stab', gd_q2: 4154.7, gd_pwf2: 1500, gd_pws2: '', gd_k3: 'stab', gd_q3: 5425.1, gd_pwf3: 1300, gd_pws3: '' };
const gd = (o, view) => (app) => { vals(app, Object.assign({}, GD0, o), 'calcGasDeliv'); tabs(app, 'gasdeliv_' + (view || 'plot')); };
const OI0 = { oi_method: 'vogel', oi_pr: 2400, oi_pb: 2400, oi_fe: 1, oi_pwfd: 1200, oi_qt: 150, oi_prf: '', oi_q1: 100, oi_pwf1: 1800, oi_q2: '', oi_pwf2: '' };
const oi = (o, view) => (app) => { vals(app, Object.assign({}, OI0, o), 'calcOilIPR'); tabs(app, 'oilipr_' + (view || 'plot')); };
const gaslift = {
  topics: ['design', 'strip', 'lift', 'valves'],
  states: [['design', gl({}, 'chart', 'well', 'gl_pr')], ['design', gl({ gl_glr: 150 }, 'numbers', 'well', 'gl_pr')], ['design', gl({ gl_dmax: 3000 }, 'numbers', 'well', 'gl_pr')], ['design', gl({ gl_qo: 3000, gl_qw: 1000, gl_pi: 10, gl_tub: 'tubing-1.9-2.9' }, 'numbers', 'well', 'gl_pr')], ['design', gl({ gl_glr: 180 }, 'numbers', 'well', 'gl_pr')],
    ['strip', gl({}, 'chart', 'well', 'gl_pwh')], ['lift', gl({}, 'chart', 'lift', 'gl_pko')], ['valves', gl({}, 'valves')], ['valves', gl({ gl_dpdrop: 90 }, 'valves')]],
  fields: { design: /^gl_(pr|pi|dperf|dmax|tub|rough|twh|bht|api|sgg|sgw)$/, strip: /^gl_(pwh|qo|qw|gor|pso|glr)$/, lift: /^gl_(sginj|pko|dpv|dpdrop|gs|ftub|minsp|R)$/ },
  menus: ['Take from \u25be', 'Send to \u25be', 'More \u25be', 'Nodal Analysis: valves'], old: []
};
const gasdeliv = {
  topics: ['page'], states: [['page', gd({})], ['page', gd({}, 'table')], ['page', gd({ gd_type: 'single' })], ['page', gd({ gd_q2: 3000 })], ['page', gd({ gd_pwf1: 1940, gd_pwf2: 1935, gd_pwf3: 1930 })], ['page', gd({ gd_type: 'miso', gd_k1: 'trans', gd_pws1: 1952, gd_k2: 'trans', gd_pws2: 1948 })]],
  fields: { page: /^gd_/ }, menus: ['Import \u25be', 'Take from \u25be', 'Send to \u25be', 'More \u25be'], old: []
};
const oilipr = {
  topics: ['page'], states: [['page', oi({})], ['page', oi({}, 'table')], ['page', oi({ oi_method: 'pi', oi_prf: 2000 })], ['page', oi({ oi_fe: 1.3 })], ['page', oi({ oi_pb: 1500, oi_fe: 0.8 })], ['page', oi({ oi_method: 'fetk', oi_q2: 110, oi_pwf2: 1000 })], ['page', oi({ oi_method: 'fetk' })], ['page', oi({ oi_qt: 300 })]],
  fields: { page: /^oi_/ }, menus: ['Import \u25be', 'Send to \u25be', 'More \u25be'], old: []
};
// ── end gaslift, gasdeliv, oilipr ──
// ── buildup (lane E2): the analysis runs in one go here, in place of the button (the page runs it in slices) ──
const BU = (app) => app.win.WTS_buildup.page, flushB = (app) => app.flush(60);
const buAnalyse = (app) => { const W = app.win, st = BU(app).state(), i = BU(app).gather().input, key = BU(app).pageHash(i); W.__buMemo = W.__buMemo || {}; const a = W.__buMemo[key] || (W.__buMemo[key] = JSON.stringify(W.WTS_buildup.run.analyse(i)));
  st.analysis = app.toWin(JSON.parse(a)); st.review = null; st.pageHash = key; st.input = app.toWin(JSON.parse(JSON.stringify(Object.assign({}, i, { record: { hash: i.record.hash } })))); W.calcBuildup(); flushB(app); };
const buOil = (app) => { const m = BU(app).menus.example()[0]; m.run(); flushB(app); };
const buDone = (app) => { BU(app).settings(false); const st = BU(app).state(); if (!st.analysis || BU(app).stale() || app.el('bu_h').value !== '50') { buOil(app); buAnalyse(app); } };
const buTab = (id) => (app) => { buDone(app); BU(app).open(id); flushB(app); };
const buSet = (app, id, v) => { app.input(id, v); flushB(app); };
const buildup = {
  topics: ['data', 'well', 'tests', 'trend', 'review', 'report', 'alerts'],
  states: [['data', (app) => { app.select('bu_src', 'demo'); flushB(app); BU(app).open('data'); }], ['data', (app) => { buOil(app); app.select('bu_src', 'file'); flushB(app); }], ...['paste', 'historian', 'prism'].map((k) => ['data', (app) => { app.select('bu_src', k); app.el('bu_g_fold').__buF.open(true, true); app.el('bu_a_fold').__buF.open(true, true); app.select('bu_g_tz', 'fixed'); app.select('bu_pd_tz', 'fixed'); app.select('bu_hist_mode', k === 'paste' ? 'date' : 'cum'); BU(app).menus.rates()[1].run(); flushB(app); }]),
    ['data', (app) => { app.select('bu_src', 'paste'); buSet(app, 'bu_g_paste', 'time,pressure\n2026-01-01T00:00,3000\n2026-01-01T01:00,2990\n2026-01-01T02:00,2980'); app.click('bu_g_load'); flushB(app); app.select('bu_fluid', 'gas'); buSet(app, 'bu_a_paste', 'date,oil,gas,water,hours\n2026-01-01,0,900,3,24\nxx,1,1,1,1'); app.click('bu_a_load'); flushB(app); app.el('bu_a_fold').__buF.open(true, true); app.el('bu_g_fold').__buF.open(true, true); }],
    ...['gas', 'water_inj', 'oil'].map((k) => ['well', (app) => { app.select('bu_fluid', k); if (!app.el('bu_dep_on').checked) app.click('bu_dep_on'); if (!app.el('bu_cmp_on').checked) app.click('bu_cmp_on'); BU(app).open('well'); flushB(app); }]),
    ['tests', (app) => { buOil(app); buAnalyse(app); BU(app).open('tests'); app.findAll('#bu_s_S4 .wts-fold, #bu_s_S3 .wts-fold').forEach((f) => f.__buF.open(true, true)); flushB(app); }], ['trend', buTab('trend')], ['review', buTab('review')], ['report', buTab('report')],
    ['alerts', (app) => { buDone(app); BU(app).open('data'); BU(app).settings(true); flushB(app); }], ['alerts', (app) => { BU(app).settings(false); BU(app).state().analysis = null; app.win.calcBuildup(); BU(app).settings(true); flushB(app); }]],
  fields: { data: /^bu_(src|demo_kind|patm|rate_mode|[gha]_|pd_|hist_)/, well: /^bu_(fluid|h|phi|mu|B|ct|rw|re|pb|rs|sg|tres|co2|h2s|n2|ptime|pdew|api|mo|bw|muw|alloc_acc|drift|wo|dep_\w+|cmp_\w+)$/, tests: /^bu_(test_sel|dlg_)/, review: /^bu_(eng|so_|qa_q)/, report: /^bu_(rep_detail|ai_)/, alerts: /^bu_(adv|t_|d_|i_|sr_)/ },
  menus: ['More \u25be', 'Example: oil well', 'Take from \u25be', 'PRiSM well inputs', 'Analysis settings\u2026', 'PDF', 'Add a missed shut-in\u2026', 'Import \u25be', 'Columns \u25be', 'From a file\u2026', 'Allocation file\u2026', 'Undo', 'Include this test', 'On', 'OK', 'Selected test'],
  reset: (app) => { BU(app).settings(false); },
  flows: {
    data(app, say) { buOil(app); BU(app).open('data'); flushB(app); say('Loaded 80,137 samples'); say('135 days'); say('production start 2026-01-05'); },
    well(app, say) { buOil(app); buAnalyse(app); say('44.1 md'); buSet(app, 'bu_h', '84'); say('Inputs changed'); buAnalyse(app); say('26.3 md'); say('7.81'); },
    tests(app, say) { buOil(app); buAnalyse(app); BU(app).open('tests'); app.click(app.find('#bu_tbl_tests tr[data-test="B5"]')); flushB(app); say('B5: interpreted, shut-in 30 h'); say('k 45.5 md, S 1.59'); },
    trend(app, say) { buOil(app); buAnalyse(app); BU(app).open('trend'); flushB(app); say('Baseline skin0.91'); say('7.55'); say('Delta skin alert confirmed at B9'); say('confirmed at B10'); say('2026-02-20'); say('44.4 md'); },
    review(app, say) { buOil(app); buAnalyse(app); BU(app).open('review'); flushB(app); say('0 critical, 0 major, 4 minor, 1 suggestion'); say('stimulation candidate'); },
    report(app, say) { buOil(app); buAnalyse(app); BU(app).open('report'); app.select('bu_rep_detail', 'all'); flushB(app); if (app.findAll('#bu_s_S4 canvas').length !== 18) throw new Error('two plots of 9 tests: ' + app.findAll('#bu_s_S4 canvas').length); say('B1: interpreted'); app.select('bu_rep_detail', 'selected'); flushB(app); },
    alerts(app, say) { buOil(app); buAnalyse(app); say('Absolute skin alert on mechanical skin confirmed at B10'); buSet(app, 'bu_t_abs', '9'); buAnalyse(app); say('threshold 9'); say('Delta skin alert confirmed at B9'); }
  }
};

// ── lane F1 (6.6): flowline, lineheat, pipesz, hydrate, pipelife, cheminj. A page starts from the values of its first example, then the few that the state changes ──
const put = (app, o) => { Object.keys(o).forEach((id) => { const e = app.el(id); if (e.type === 'checkbox') { if (e.checked !== !!o[id]) app.click(e); return; } if (e.value === String(o[id])) return; e.value = String(o[id]); app.fire(e, 'input'); app.fire(e, 'change'); }); app.flush(60); };
const first = (app, r) => { const t = app.win.WTS_help.load().guides[r].topics; return (t.filter((x) => x.id === 'lines')[0] || t[0]).example.set; };
const at = (r) => (tab, id, o, then) => (app) => { put(app, first(app, r)); if (o) [].concat(o).forEach((x) => put(app, x)); if (tab) tabs(app, r + '_' + tab); if (then) then(app); if (id) field(app, id); };
const fl = at('flowline'), lh = at('lineheat'), pz = at('pipesz');
const flowline = {
  topics: ['well', 'flare', 'fluid', 'strip'],
  states: [['well', fl('well', 'fl_w1_len')], ['well', fl('well', 'fl_w1_len', { fl_pwh: 360 })], ['well', fl('well', 'fl_w1_len', { fl_pwh: 280 })], ['well', fl('well', 'fl_w1_len', { fl_psep: 15 })], ['well', fl('well', 'fl_w1_len', { fl_w1_dz: -150, fl_w2_dz: -250, fl_qg: 0.05, fl_psep: 0 })],
    ['flare', fl('flare', 'fl_dptip')], ['flare', fl('flare', 'fl_dptip', { fl_psep: 15 })], ['flare', fl('flare', 'fl_dptip', { fl_qg: 5 })], ['flare', fl('flare', 'fl_dptip', { fl_qg: 8, fl_psvset: 300 })], ['flare', fl('flare', 'fl_dptip', { fl_psvset: 150 })], ['flare', fl('flare', 'fl_dptip', { fl_psvset: 265 })],
    ['flare', fl('flare', 'fl_dptip', { fl_t0: 40, fl_t1: 35, fl_mdmt: 60 })], ['flare', fl('flare', 'fl_dptip', { fl_qg: 0 })], ['flare', fl('flare', 'fl_dptip', { fl_psep: 24 })], ['flare', fl('flare', 'fl_dptip', { fl_qg: 60 })],
    ['fluid', fl('fluid', 'fl_api')], ['fluid', fl('fluid', 'fl_api', { fl_tmode: 'heat' })], ['strip', fl('well', 'fl_pwh')]],
  fields: { well: /^fl_w\d_/, flare: /^fl_(f\d_|dptip$|mdmt$|psvset$|xt$)/, fluid: /^fl_(api|sgg|sgw|rough|payne|accel|tmode|tair|wind|eps|wall|ins|kp|kins|cpo|cpw|cpg|jt)$/, strip: /^fl_(pwh|qg|qo|qw|t0|psep|t1)$/ },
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
const hydrate = {
  topics: ['points', 'strip'],
  states: [['points', hy('', 'hy_dn_P_1')], ['points', hy('', 'hy_dn_P_1', { wts_hydrate_inj_1: 500 })], ['points', hy('', 'hy_dn_P_1', { wts_hydrate_inhib: 'meg', wts_hydrate_safety: 10 })], ['points', hy('', 'hy_dn_P_1', { wts_hydrate_inhib: 'methanol', hy_dn_T_3: -80 })], ['points', hy('', 'hy_dn_P_1', { hy_tgt_1: 60 })], ['points', hy('', 'hy_dn_P_1', { hy_dn_P_0: 5000 })],
    ['points', hy('', 'hy_dn_P_1', { wts_hydrate_sg: 1.2 })], ['points', hy('', 'hy_dn_P_1', { wts_hydrate_qw: 0, wts_hydrate_q: 0 })], ['strip', hy('', 'wts_hydrate_q')]],
  fields: { points: /^(hy_(up|dn)_[PT]|hy_tgt|wts_hydrate_inj)_\d$/, strip: /^wts_hydrate_(q|qw|sg|safety|inhib)$/ },
  menus: ['Take from \u25be', 'Send to \u25be'], old: ['strip', 'hydrate']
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
    ['lines', cx('lines', 'cj_pt_1')], ['lines', cx('lines', 'cj_pt_1', { cj_adv_1: true })], ['lines', cx('lines', 'cj_pt_1', [{ cj_adv_1: true }, { cj_pump_1: 'pneu_plunger' }])], ['lines', cx('lines', 'cj_pt_1', [{ cj_adv_1: true, cj_mawp_1: 3000 }, { cj_pump_1: 'elec_plunger' }])], ['lines', cx('lines', 'cj_pt_1', { cj_pump_1: 'elec_hyd_diaph' })], ['lines', cx('lines', 'cj_pt_1', { cj_pump_1: 'air_diaph' })],
    ['lines', cx('lines', 'cj_pt_1', [{ cj_h2s: 50, cj_adv_1: true }, { cj_chem_1: 'h2s_mea_triazine' }])], ['lines', cx('lines', 'cj_pt_1', [{ cj_adv_1: true }, { cj_chem_1: 'o2_scavenger' }])], ['lines', cx('lines', 'cj_pt_1', [{ cj_supgas: 'well', cj_h2s: 100 }, { cj_dose_1: 30 }])], ['lines', cx('lines', 'cj_pt_1', { cj_qw: 20 })], ['lines', cx('lines', 'cj_pt_1', { cj_pt_1: 'tank' })], ['lines', cx('lines', 'cj_pt_1', { cj_pt_1: 'dsch' })],
    ['lines', cx('lines', 'cj_pt_1', { cj_pt_1: 'dh' })], ['lines', cx('lines', 'cj_pt_1', [{ cj_pt_1: 'dh' }, { cj_dhcol_1: 8000, cj_dhlen_1: 8200, cj_dhid_1: 0.152, cj_dhcv_1: 1500, cj_dhpf_1: 3800, cj_dhpm_1: 3000, cj_dhsi_1: 'grad', cj_dhtc_1: 200 }])], ['lines', cx('lines', 'cj_pt_1', [{ cj_pt_1: 'dh' }, { cj_dhpm_1: 500, cj_dhcv_1: 100, cj_dhsi_1: 'pres' }])],
    ['pump', cx('pump', 'cj_cal_line')], ['pump', cx('pump', 'cj_cal_line', [{ cj_cal_ml: 300 }, { cj_cal_s: 60, cj_cal_air: 39.2 }])], ['pump', cx('pump', 'cj_cal_line', { cj_cal_ml: 300 })], ['pump', cx('pump', 'cj_cal_line', [{ cj_pump_1: 'elec_mech_diaph' }, { cj_cal_line: 3 }])],
    ['summary', cx('summary', 'cj_nlines')], ['summary', cx('summary', 'cj_nlines', [{ cj_qo: 2000 }, { cj_nlines: 2 }, { cj_chem_2: 'demulsifier' }])], ['strip', cx('lines', 'cj_sithp')]],
  fields: { stream: /^cj_(sg|h2s|co2|n2|qo|api|sgw|wbasis|h2so|h2sw|jt|tck|htr|thtr|tsep|psvsep|whclass|haz|supgas|pbpv|margin|fjt|thsrc|thuser|thuserp|method|cond|h2scus|pmpct|pmabs|ratebasis|days|psup|adv_basis|fc|glyloss|sour|band_g|band_a|minf)$/,
    lines: /^cj_[a-z0-9]+_[1-6]$/, pump: /^cj_(cal_\w+|chart_line)$/, summary: /^cj_nlines$/, strip: /^cj_(sithp|fwhp|fwht|qg|qw|pck|psep|tamb)$/ },
  menus: ['Take from \u25be', 'More \u25be'], old: ['strip', 'cheminj', 'downhole']
};
// ── end lane F1 ──

module.exports = {
  // ── wts (lane A) ──
  wts: require('./_help63-wts.js'),
  schematic,
  // ── gaslift, gasdeliv, oilipr (lane C2) ──
  gaslift, gasdeliv, oilipr,
  // ── buildup (lane E2) ──
  buildup,
  // ── lane F1 (6.6) ──
  flowline, lineheat, pipesz, hydrate, pipelife, cheminj,
};
