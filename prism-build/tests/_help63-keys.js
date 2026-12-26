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
  topics: ['live', 'trends', 'meter', 'alarms', 'logging', 'all', 'viewer'],
  states: [['live', (app) => { wosUp(app); }], ['live', (app) => { wosUp(app, { ui: MOD }); }], ['live', (app) => { wosUp(app); app.click('wos_srcb'); }], ['trends', (app) => { wosUp(app); wosTab(app, 'trends'); app.click('wos_ser'); }],
    ['meter', spr()], ['meter', spr({ sp_bore: 3.5, sp_pipe: 3.068, sp_sg: 0.7 }, 'sp-save')], ['meter', spr({ sp_bore: 0.2, sp_pipe: 3.068, sp_sg: 20, sp_patm: 30 }, 'sp-save')], ['meter', spr({ sp_bore: 40, sp_pipe: 99, sp_sg: 0.7 }, 'sp-save')], ['meter', spr({ sp_bore: 1.5, sp_pipe: 3.068, sp_sg: 0.7 }, 'sp-save')], ['meter', spr({ sp_fa: 0, sp_h: 0 }, 'sp-gauge')], ['meter', spr({}, 'sp-gauge')], ['meter', spr({}, 'sp-reset')],
    ['meter', orf()], ['meter', orf({}, 'orf-save')], ['meter', orf({ wos_orf_d: 0.15, wos_orf_D: 2.067 }, 'orf-save')], ['meter', orf({ wos_orf_d: 1, wos_orf_D: 2.067, wos_orf_sg: 5, wos_orf_pa: 1 }, 'orf-save')], ['meter', orf({ wos_orf_d: 1, wos_orf_D: 2.067 }, 'orf-save')], ['meter', (app) => { orf({ wos_orf_d: 1, wos_orf_D: 2.067 }, 'orf-save')(app); act(app, 'orf-reset'); }],
    ['alarms', (app) => { wosUp(app); wosTab(app, 'alarms'); }], ['logging', (app) => { wosUp(app); wosTab(app, 'logging'); act(app, 'logstart'); act(app, 'logstop'); }], ['logging', (app) => { const c = wosUp(app); wosTab(app, 'logging'); app.flush(5000); c.sendToPrism(); }], ['logging', (app) => { const c = wosUp(app, { ui: MOD }); wosTab(app, 'logging'); c.sendToPrism(); }], ['all', (app) => { wosUp(app); wosTab(app, 'all'); app.find('#wos_method .wts-fold-b').click(); flush(app); }],
    ['viewer', (app) => { wosUp(app, { cfg: MB(app).demoConfig(), ui: MOD }); act(app, 'viewer'); }]],
  fields: { live: /^$/, trends: /^$/, meter: /^(sp_|wos_orf_)/, alarms: /^$/, logging: /^wos_prism_var$/, all: /^$/, viewer: /^$/ },
  menus: ['Lines \u25be', 'Send to \u25be', 'More \u25be', 'Pause polling', 'Demo device', 'Modbus set-up \u2192', '\u26f6 Viewer', '\u2193'], old: [], moves: true, reset: (app) => { wosUp(app); },
  flows: {
    live(app, say) { wosUp(app); app.flush(4000); say(/Wellhead pressure\s*3000 psig/); say(/Separator pressure\s*1(49|50)\.\d psig/); say(/Water cut\s*16\.7 %/); say(/GOR \(sep\)\s*(9,9|10,)\d\d\d? scf\/STB/); },
    trends(app, say) { wosUp(app); wosTab(app, 'trends'); app.flush(1200); say('Lines 4 ▾'); if (app.find('#wos_root [data-act="win"].on').textContent !== '30 min') throw new Error('window'); if (['whp', 'sep_p', 'gas_rate', 'oil_rate'].join() !== Array.from(WOS(app).ui().trend).join()) throw new Error('lines'); },
    logging(app, say) { wosUp(app); wosTab(app, 'logging'); act(app, 'logstart'); app.flush(5000); act(app, 'logstop'); say(/[4-7] row\(s\) recorded/); const n = app.downloads.length; act(app, 'logcsv'); if (app.downloads.length !== n + 1 || !/^wellos-log-\d{4}-\d\d-\d\d-\d\d-\d\d-\d\d\.csv$/.test(app.downloads[n].filename)) throw new Error('file'); }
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
  // ── buildup (lane E2) ──
  buildup,
  // ── modbus, wellos, historian (lane V) ──
  modbus, wellos, historian,
};
