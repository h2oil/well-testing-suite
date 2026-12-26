// The help of PRiSM for pressure tests and the tools (release 6.4, docs/UI-PLAN.md 6.1, 6.2, 6.5; 48-calc-help-t-prism.js).
//
//   HP1  every step, small tab, strip, results column and tool carries a key; each key has a topic or an alias, each topic is used (6.5 test 1)
//   HP2  every control with an id in a view stands in the topic of that view, under its label of the page (6.5 test 2)
//   HP3  what is bold in a quick start can be read in that view; every mark quotes words that the module prints (6.5 test 3)
//   HP4  the worked examples: the buttons are pressed as written and the numbers of the help are read from the page (6.5 test 4)
//   HP5  the panel shows the topic of the open view, step, strip cell, results column and tool (6.5 test 6), and leaves no trace in state or report (test 5)
//   HP7  three quick starts that need a fold opened or a field emptied first, done as written
//   HP8  the same as HP2 and HP3 for rate data and DFIT (lane B2)   HP9  the worked examples of rate data and DFIT
//   HP6  no sentence over 20 words, no step number of another module (6.5 test 7)
'use strict';
const fs = require('fs'), path = require('path');
const { stripUnit } = require('./help-content.test.js').lib;
const WP = 'HELP';
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const low = (s) => String(s).toLowerCase().replace(/ᵢ/g, 'i').replace(/\s+/g, '');
const VIEWS = [[1, 'load'], [1, 'well'], [1, 'rates'], [1, 'clean'], [1, 'gauges'], [1, 'stored'], [2, null], [3, 'plot'], [3, 'line'], [3, 'pick'], [3, 'gas'], [3, 'deconv'], [3, 'compare'],
  [4, 'fit'], [4, 'hand'], [4, 'models'], [4, 'skin'], [4, 'saved'], [4, 'interp'], [5, null]];
const TOOLS = ['design', 'inverse', 'plt', 'usercurves'];
// rate data and DFIT (lane B2): their own steps and small tabs; the reference DFIT and 60 rates on a known decline with a flowing pressure
const RATE = [[3, 'rta'], [3, 'tc'], [3, 'mb'], [4, 'forecast']];
const DFIT = [[1, 'dfit-data'], [1, 'dfit-tests'], [1, 'dfit-well'], [1, 'dfit-triage'], [2, 'dfit-isip'], [2, 'dfit-hammer'], [2, 'dfit-steps'], [2, 'dfit-net'], [3, 'dfit-closure'], [3, 'dfit-type'], [3, 'dfit-size'], [3, 'dfit-whatif'],
  [4, 'dfit-aca'], [4, 'dfit-leakoff'], [4, 'dfit-unc'], [5, null]];
const DTOOLS = ['dfit-sandbox', 'dfit-designer', 'dfit-replay', 'dfit-notes'];
const isB2 = (id) => /^dfit-/.test(id) || ['rta', 'tc', 'mb', 'forecast'].includes(id);
async function rate(app, p) {
  const r = ['time (d),oil rate (STB/d)' + (p ? ',pressure (psia)' : '')];
  for (let i = 0; i < 60; i++) { const t = 1 + i * 30.4, q = 1200 / Math.pow(1 + 0.8 * 0.003 * t, 1.25); r.push(t + ',' + q.toFixed(3) + (p ? ',' + (1500 + 1500 * Math.exp(-t / 500)).toFixed(2) : '')); }
  app.openPRiSM(); app.gotoTab(1); app.flush(100); app.input('prism_data_paste', r.join('\n')); app.click('prism_data_parse'); app.flush(800); app.win.PRiSM.setMode('decline'); app.flush(200); await analyse(app);
}
async function dfit(app) { app.openPRiSM(); app.flush(100); app.win.PRiSM.setMode('dfit'); app.flush(100); app.win.PRiSM_dfit_ui.loadDemo('reference'); app.flush(400); await analyse(app); }
// Table cells that repeat: the row that explains them.
const REPEAT = [[/^prism_mapcol_\d+$/, 'prism_mapcol_0'], [/^prism_unit_(rate_g|rate_phase|surface|annulus|temperature|\w+)$/, 'prism_unit_rate'], [/^prism_mrate_(t|q|del)_?\d+$/, 'prism_mrate_new_t'], [/^prism_ft_primary/, 'prism_ft_g_serial'], [/^prism_dl_(q|pwf|pws|k)\d+$/, 'prism_dl_q0'],
  [/^prism_fp_(sel|ovl)_\d+$/, 'prism_fp_all'], [/^prism_sl_d[qs]_\d+$/, 'prism_sl_dq_0'], [/^prism_reg_(freeze_)?\w+$/, 'prism_reg_k']];

// Controls that stay in the page behind the buttons of 6.4, never on the screen (older tests and saved pages use them).
const BEHIND = ['prism_dfit_analyse', 'prism_dfit_cancel', 'prism_dfit_demo', 'prism_dfit_demo_btn', 'prism_dfit_axislock', 'prism_dfit_ppd', 'prism_map_apply', 'prism_plot_picker', 'prism_plot_overlay', 'prism_plot_autofit', 'prism_plot_period', 'prism_plot_timefn', 'prism_sl_plot'];
// Named by the heading of a column, or without the sign and the number in front.
const HEADING = { prism_dl_run: 'Compute IPR', prism_pvt_SG_g: 'Solution-gas SG', prism_mapcol_0: 'Holds', prism_rail_checks: 'checks', prism_dfit_rail_checks: 'checks' };
function none(bad) { if (bad.length) throw new Error(bad.length + ' findings: ' + bad.join(' ;; ')); }
function C(app) { return app.win.WTS_help.load(); }
function guide(app) { return C(app).guides.prism; }
function topic(app, id) { return app.win.WTS_help.topicOfKey(guide(app), id); }
async function demo(app) { app.openPRiSM(); app.flush(200); app.win.PRiSM_showView(1, 'load'); app.flush(100); app.click('prism_data_demo'); app.flush(1000); await analyse(app); }
async function analyse(app) { let done = false; const p = app.win.PRiSM_analyse(); p.then(() => { done = true; }, () => { done = true; }); for (let i = 0; i < 500 && !done; i++) { app.flush(20); await new Promise((r) => setImmediate(r)); } await p; app.flush(6000); }
function openView(app, step, id) {
  if (id) app.win.PRiSM_showView(step, id); else app.win.PRiSM_gotoStep(step);
  app.flush(300);
  // every card and fold of the view open
  const main = app.el('prism_main');
  for (let k = 0; k < 3; k++) {
    shownIn(main, '[id^=prism_panel_][id$=_head]').forEach((h) => { if (/▸/.test(h.textContent)) { h.click(); app.flush(60); } });
    shownIn(main, 'details').forEach((d) => { if (!d.open) d.open = true; });
    shownIn(main, 'button[aria-expanded=false]').forEach((b) => { if (!/_head$/.test(b.id)) { b.click(); app.flush(60); } });
  }
  app.flush(100);
}
// a view in which one card is open at a time: fn() once per open card
function eachCard(app, step, v, fn) {
  openView(app, step, v); fn(); const main = app.el('prism_main'), heads = shownIn(main, '[id^=prism_panel_][id$=_head]').map((h) => h.id); if (heads.length < 2) return;
  heads.forEach((id) => { const h = app.el(id); if (!h) return; if (/▸/.test(h.textContent)) { h.click(); app.flush(100); } shownIn(app.el('prism_main'), 'button[aria-expanded=false]').forEach((b) => { if (!/_head$/.test(b.id)) { b.click(); app.flush(60); } }); fn(); });
}
function shown(e, top) { for (let x = e; x && x !== top; x = x.parentElement) { if (x.classList && x.classList.contains('wts-pane-off')) return false; if (x.style && x.style.display === 'none') return false; if (x.hidden) return false; } return true; }
function shownIn(root, sel) { return Array.from(root.querySelectorAll(sel)).filter((e) => shown(e, root)); }
function labelOf(app, el) {
  let l = app.document.querySelector('label[for="' + el.id + '"]'); if (!l && el.closest) l = el.closest('label');
  if (!l && el.localName === 'button') return txt(el);
  if (!l) return null;
  const c = l.cloneNode(true); Array.from(c.querySelectorAll('.wts-help-icon,button,select,small,input,.wts-u0,.wts-lu,.prism-prov,.prism-chip,[class*=prov]')).forEach((x) => x.remove()); return txt(c);
}

module.exports = [
  { name: 'HP1 every step, small tab, the strip, the results column and every tool carries a key with a topic, and every topic is used', wp: WP, integration: true, timeoutMs: 240000, async run(app, assert) {
    await demo(app); const seen = new Set(), bad = [], g = guide(app);
    const look = (where) => app.findAll('#pgBody [role=tab]').forEach((t) => { if (t.closest('#prism_tabs')) return; const k = t.getAttribute('data-help'); if (!k) bad.push(where + ': tab ' + txt(t) + ' without a key'); else if (!topic(app, k)) bad.push(where + ': no topic for ' + k); else seen.add(k); });
    VIEWS.forEach(([s, v]) => { openView(app, s, v); look(s + ' ' + v); const k = app.el('prism_main').getAttribute('data-help'); if (!topic(app, k)) bad.push('view ' + v + ' → ' + k); seen.add(k); if (v) assert.strictEqual(k, v); });
    app.findAll('#pgBody [data-help]').forEach((e) => { const k = e.getAttribute('data-help'); if (!topic(app, k)) bad.push('no topic for data-help ' + k); seen.add(k); });
    app.win.PRiSM_openTools(); app.flush(100); assert.strictEqual(app.el('prism_tools_drawer').getAttribute('data-help'), 'tools'); seen.add('tools');
    const ids = app.findAll('#prism_tools_list [data-tool]').filter((b) => !b.hasAttribute('data-view')).map((b) => b.getAttribute('data-tool')); app.win.PRiSM_closeTools && app.win.PRiSM_closeTools();
    assert.ok(TOOLS.every((t) => ids.includes(t)), ids.join(' '));
    ids.forEach((t) => { app.win.PRiSM_openTools(t); app.flush(200); const k = app.el('prism_tools_drawer').getAttribute('data-help'); if (!topic(app, k)) bad.push('tool ' + t + ' → ' + k); seen.add(k); app.click('prism_tools_close'); });
    // rate data and DFIT: the same, small tab by small tab
    const walk = (V, name) => V.forEach(([st, v]) => { openView(app, st, v); if (v) assert.strictEqual(app.win.PRiSM_currentView().id, v, name + ' ' + v); look(name + ' ' + st + ' ' + v); const k = app.el('prism_main').getAttribute('data-help'); if (!topic(app, k)) bad.push(name + ' ' + v + ' → ' + k); seen.add(k); app.findAll('#pgBody [data-help]').forEach((e) => seen.add(e.getAttribute('data-help'))); });
    await rate(app, true); walk(RATE, 'rate'); assert.strictEqual(app.el('prism_railwrap').getAttribute('data-help'), 'forecast'); await dfit(app); walk(DFIT, 'dfit');
    assert.strictEqual(app.el('prism_railwrap').getAttribute('data-help'), 'dfit-rail');
    const E = app.win.PRiSM_modeExt.dfit; [1, 2, 3, 4, 5].forEach((n) => { if (!topic(app, E.help[n])) bad.push('DFIT step ' + n + ' → ' + E.help[n]); });
    app.win.PRiSM_openTools(); app.flush(100); const dt = app.findAll('#prism_tools_list [data-tool]').filter((b) => !b.hasAttribute('data-view')).map((b) => b.getAttribute('data-tool')); app.click('prism_tools_close');
    assert.strictEqual(dt.slice().sort().join(' '), ['pvt'].concat(DTOOLS).sort().join(' '), 'the drawer of a DFIT'); DTOOLS.forEach((t) => { app.win.PRiSM_openTools(t); app.flush(200); const k = app.el('prism_tools_drawer').getAttribute('data-help'); assert.strictEqual(k, t); if (!topic(app, k)) bad.push('tool ' + t); seen.add(k); app.click('prism_tools_close'); });
    none(bad);
    const unused = g.topics.filter((t) => !seen.has(t.id) && !(t.alias || []).some((a) => seen.has(a))).map((t) => t.id);
    assert.strictEqual(unused.join(' '), '');
  } },
  { name: 'HP2 every control with an id in a view stands in the topic of that view, under the label of the page', wp: WP, integration: true, timeoutMs: 300000, async run(app, assert) {
    await demo(app); const bad = [], used = new Set();
    const check = (id, root) => {
      const t = topic(app, id), rows = {}; t.inputs.forEach((i) => { if (i.id) rows[i.id] = i; });
      root.forEach((r) => shownIn(r, 'input[id],select[id],textarea[id],button[id]').forEach((e) => {
        if (/_head$|^wts_t_|^prism_tools_(close|back)$|^wts_fold|_btn$/.test(e.id) && !rows[e.id] || e.type === 'hidden' || BEHIND.includes(e.id) || e.classList.contains('wts-u')) return;
        const rep = rows[e.id] ? null : REPEAT.find((x) => x[0].test(e.id) && rows[x[1]]);
        if (!rows[e.id] && !rep) { bad.push(id + ': #' + e.id + ' (' + (labelOf(app, e) || '').slice(0, 40) + ') is not in the topic'); return; }
        if (rep) return; used.add(id + '/' + e.id);
        const l = HEADING[e.id] || labelOf(app, e), have = low(rows[e.id].label), page = low(stripUnit(l || ''));
        if (l && page && page !== have && !page.startsWith(have) && !have.startsWith(page)) bad.push(id + ': #' + e.id + ' reads "' + stripUnit(l) + '", the help says "' + rows[e.id].label + '"');
      }));
    };
    VIEWS.forEach(([s, v]) => { eachCard(app, s, v, () => check(app.el('prism_main').getAttribute('data-help'), [app.el('prism_main')])); if (app.el('prism_viewtools')) check(v === 'fit' ? 'fit' : 'plot', [app.el('prism_viewtools')]); });      // the tools of the plot are explained once, under Plot
    check('strip', [app.el('prism_strip')]); check('rail', [app.el('prism_railwrap')]);
    ['tools'].concat(TOOLS).forEach((t) => { app.win.PRiSM_openTools(t === 'tools' ? undefined : t); app.flush(200); check(t, [app.el(t === 'tools' ? 'prism_tools_listwrap' : 'prism_tools_host')]); app.click('prism_tools_close'); });
    // the same with gas and two rates: other cards on Gas / deliverability, other cells in the strip
    app.win.PRiSM.multiRate = app.toWin([{ t: 0, q: 850 }, { t: 60, q: 700 }]); app.win.PRiSM_setWell(app.toWin({ fluidType: 'gas' }), app.toWin({ source: 'user' })); app.flush(300);
    [[1, 'well'], [3, 'gas'], [3, 'line']].forEach(([s, v]) => eachCard(app, s, v, () => check(v, [app.el('prism_main')]))); check('strip', [app.el('prism_strip')]);
    none(bad);
    assert.ok(used.size > 150, used.size + ' controls compared');
    // and the other way round: an id in the help exists in the sources
    const src = ['01-foundation', '04-ui-wiring', '07-data-enhancements', '11-polish', '12-data-crop', '15-diagnostic-annotations', '16-pvt', '17-deconvolution', '18-tide-analysis', '19-data-managers', '20-plt-inverse', '34-semilog-skin', '36-report', '37-prism-workflow', '39-prism-fieldtools', '39-prism-design', '51-prism-workspace', '52-prism-gas', '54-prism-skin', '09-interference-multilateral', '10-specialised-solvers'].map((f) => fs.readFileSync(path.join(__dirname, '..', f + '.js'), 'utf8')).join('\n');
    guide(app).topics.forEach((t) => t.inputs.forEach((i) => { if (!isB2(t.id) && !/^(DFIT|Rate data):/.test(i.text || '') && i.id && !used.has(t.id + '/' + i.id) && !src.includes(i.id)) bad.push(t.id + ': #' + i.id + ' is in no view and in no source'); }));
    none(bad);
  } },
  { name: 'HP3 bold words of a quick start can be read in that view, and every mark quotes words of the module', wp: WP, integration: true, timeoutMs: 240000, async run(app, assert) {
    await demo(app); const bad = [], where = {};
    const bar = () => [app.el('prism_header'), app.el('prism_row2'), app.el('prism_strip'), app.el('pgPdfHost') || app.document.querySelector('.topbar') || app.document.querySelector('.main')].map(txt).join(' | ');
    VIEWS.forEach(([s, v]) => { openView(app, s, v); where[app.el('prism_main').getAttribute('data-help')] = bar() + ' | ' + shownText(app.el('prism_main')) + ' | ' + txt(app.el('prism_railwrap')); });
    where.strip = where.fit; where.rail = where.fit;
    ['tools'].concat(TOOLS).forEach((t) => { app.win.PRiSM_openTools(t === 'tools' ? undefined : t); app.flush(200); where[t] = shownText(app.el('prism_tools_drawer')) + ' | ' + where.models; app.click('prism_tools_close'); });
    const EX = { load: ['Enter rates'], gas: ['Compute AOF'], deconv: ['Converged', 'RMSE'], stored: ['Activate', 'Diff vs…'], design: ['Met in the last period'], interp: ['Analyst comments'], tools: ['‹ Tools'], rail: ['⚠ checks', 'old'], rates: ['Enter'], plt: ['Two-layer reservoir with crossflow'] };
    guide(app).topics.filter((t) => !isB2(t.id)).forEach((t) => t.quick.forEach((q) => (q.match(/\*\*([^*]+)\*\*/g) || []).forEach((b) => { const p = b.slice(2, -2); if (low(where[t.id]).indexOf(low(p)) === -1 && (EX[t.id] || []).indexOf(p) === -1) bad.push(t.id + ': "' + p + '"'); })));
    none(bad);
    const all = (app.html || '').replace(/<\/?(b|sub|i)>/g, '');
    guide(app).topics.forEach((t) => t.verdicts.forEach((v) => { if (all.indexOf(v.match) === -1) bad.push(t.id + ' mark "' + v.match + '"'); }));
    none(bad);
  } },
  { name: 'HP4 the worked examples: the buttons pressed as written give the numbers of the help', wp: WP, integration: true, timeoutMs: 400000, async run(app, assert) {
    const W = app.win, bad = [], t = (id) => { const c = app.el(id).cloneNode(true); Array.from(c.querySelectorAll('.wts-help-icon,script,style')).forEach((x) => x.remove()); return shownText(c, true); }, help = (id) => { const e = topic(app, id).example; return e.setup.concat(e.result).join(' '); };
    // [words of the help, words of the page]: both must be there
    const same = (id, page, pairs) => pairs.forEach((p) => { const [h, g] = Array.isArray(p) ? p : [p, p]; if (help(id).indexOf(h) === -1) bad.push(id + ': the help does not say "' + h + '"'); if (page.indexOf(g) === -1) bad.push(id + ': the page does not say "' + g + '": ' + page.slice(0, 300)); });
    const strip = async (k, v) => { const e = app.el('prism_strip_' + k); app.input(e, v); app.change(e, v); app.flush(300); await analyse(app); };
    const until = async (f) => { for (let i = 0; i < 600 && !f(); i++) { app.flush(20); await new Promise((r) => setImmediate(r)); } app.flush(200); };
    await demo(app); W.PRiSM_showView(1, 'load'); app.flush(200);
    same('load', t('prism_stats_card'), [['55 points', 'N points 55'], ['0.01 to 120 h', '0.01 to 120'], ['3,089.8 to 3,861.4', '3,089.8 to 3,861.4'], ['one rate period', 'Rate periods (auto) 1']]);
    same('rail', t('prism_rail'), [['45.0 md, S +2.49', '45.0 45.0 ±0.21'], ['S +2.50 ±0.04', '+2.49 +2.50 ±0.04']]);
    same('strip', t('prism_rail'), [['k 45.0 md, S +2.50', '45.0 ±0.21'], ['1,576 md·ft', '1,576']]);
    await strip('h', '42'); same('strip', t('prism_rail'), [['37.5 md', '37.5 ±0.17'], ['kh stays 1,576', '1,576']]);
    await strip('h', '35'); await strip('pi', '4250'); same('strip', t('prism_rail'), [['S +2.89', '+2.89 ±']]); await strip('pi', '4200');
    openView(app, 1, 'well'); same('well', t('prism_main'), [['1.18e-5', 'ct = 1.177e-5'], ['7.31e-6', '7.309e-6'], ['6.8e-7', '6.849e-7'], ['3.78e-6', '3.777e-6']]);
    openView(app, 3, 'line'); same('line', t('prism_panel_2_semilog'), [['7.42 to 120 h', '7.42 – 120'], ['120.8 psi/cycle', '120.8'], ['1,574', '1573.6'], ['k 45.0', '44.96'], ['S 2.49', '2.49 '], ['261 psi', '261'], ['FE 0.765', '0.765'], ['0.766 STB/d/psi', '0.766'], ['1,548 ft', '1547.6']]);
    openView(app, 3, 'gas'); app.click('prism_dl_run'); app.flush(500); same('gas', t('prism_main'), [['0.766', '0.7656 STB/d/psi'], ['2,383 psia', '2383.3 psia'], ['2,405 STB/d', '2404.6 STB/d']]);
    openView(app, 3, 'deconv'); app.click('prism_dec_run'); await until(() => /RMSE/.test(t('prism_main'))); same('deconv', t('prism_main'), [['RMSE 0.03 psi', 'RMSE 0.03 psi'], ['Converged', 'Converged'], ['one flow period', 'Only one flow period'], ['4,200 psia', '4200.0 psia']]);
    openView(app, 4, 'fit'); same('fit', t('prism_main'), [['45.0 ±0.21', '45.0 ±0.21'], ['8.47e-4', '8.47e-4'], ['2.50 ±0.04', '2.50 ±0.043'], ['R² 1.00000', 'R² 1.00000'], ['misfit 0.25 psi', 'RMSE 0.25'], ['ΔAIC 2.0', 'ΔAIC 2.0']]);
    same('models', t('prism_main'), [['fault 2.0', 'Single fault or linear boundary ΔAIC 2.0'], ['fracture 2.0', 'Infinite-conductivity fracture ΔAIC 2.0']]);
    openView(app, 4, 'skin'); same('skin', t('prism_main'), [['Medium', 'Confidence: medium'], ['0.459 to 84.7 h', '0.459 to 84.7 h'], ['Δk −1.1 %, ΔS −0.10', 'agree: Δk -1.1 %, ΔS -0.10'], ['S_err ±0.20', '± 0.20'], ['262 psi', '262.4 psi'], ['0.76', '0.764'], ['2.4 h', 'fair 2.41 h'], ['7.6 h', 'good 7.62 h']]);
    openView(app, 4, 'interp'); same('interp', t('prism_main'), [['Mildly damaged well, FE 76 %', 'Mildly damaged well (S 2.5) · FE 76%'], ['31 % more', '≈31% rate']]);
    openView(app, 5); same('report', t('prism_main'), [['45.0 md', '45.0 ± 0.2'], ['1,576', '1576'], ['S 2.50', '2.50 ± 0.04'], ['262 psi', '262'], ['FE 0.76', '0.76'], ['4,200', '4200.0']]);
    openView(app, 4, 'hand'); app.click('prism_match_up'); app.click('prism_match_up'); app.flush(300); same('hand', t('prism_main'), [['35.8 md', '35.76 md']]); app.click('prism_match_auto'); app.flush(500); same('hand', t('prism_main'), [['45.0 md', '45.02 md']]); app.click('prism_match_reset'); app.flush(200);
    openView(app, 4, 'saved'); app.input('prism_ws_name', 'Homogeneous'); app.findAll('#prism_main button').filter((b) => txt(b) === 'Save fit')[0].click(); app.flush(400); same('saved', t('prism_main'), [['45.02 (44.8–45.2)', '45.02 (44.8–45.2)'], ['S 2.5', '2.5 (2.46–2.55)'], ['ΔAIC 0.0', '-982.82 0.0']]);
    openView(app, 1, 'gauges'); app.input('prism_ft_g_serial', 'Q-1'); app.input('prism_ft_g_res', '0.01'); app.click('prism_ft_g_add'); app.flush(400); same('gauges', t('prism_main'), [['15.7 psi', 'spans 15.7 psi'], ['1,570 times', '= 1570 ×']]);
    openView(app, 1, 'stored'); app.click('prism_dsets_add_working'); app.flush(400); same('stored', t('prism_main'), [['55 samples', 'Samples: 55']]);
    W.PRiSM_openTools('design'); app.flush(200); app.click('prism_dz_run'); await until(() => /Met in the last period/.test(t('prism_tools_host'))); same('design', t('prism_tools_host'), [['20.3 h', '20.25'], ['64 h', 'Radial flow 64 '], ['56 h', '56.31'], ['88.7 h', '88.65']]); app.click('prism_tools_close');
    W.PRiSM_openTools('inverse'); app.flush(200); app.click('prism_inv_run'); await until(() => /Recovered/.test(t('prism_tools_host'))); same('inverse', t('prism_tools_host'), [['55 samples', '55 samples'], ['850 STB/d', '850 STB/d']]); app.click('prism_tools_close');
    W.PRiSM_openTools('usercurves'); app.flush(200); app.input('prism_uc_name', 'five'); app.input('prism_uc_paste', 'td,pd\n0.01,0.123\n0.1,0.567\n1,2.30\n10,4.61\n100,6.91'); app.click('prism_uc_load'); app.flush(400); same('usercurves', t('prism_tools_host'), [['5 points', 'five 5'], ['1.00e-2 to 1.00e+2', '1.00e-2 .. 1.00e+2']]); app.click('prism_tools_close');
    openView(app, 1, 'clean'); app.select('prism_clean_decim', 'log'); app.input('prism_clean_decimN', '20'); app.click('prism_clean_preview'); app.flush(300); same('clean', t('prism_main'), [['Before: 55 points → After: 20 points', 'Before: 55 points → After: 20 points']]);
    // the split of the skin and the layers
    W.PRiSM_showView(1, 'clean'); app.select('prism_clean_decim', 'none'); app.flush(100);
    openView(app, 4, 'models'); app.findAll('#prism_main [role=button]').filter((b) => /Two layers with crossflow/.test(txt(b)))[0].click(); app.flush(300); app.findAll('#prism_main button').filter((b) => txt(b) === 'Fit this model')[0].click(); app.flush(500); app.click('prism_regress_run'); await until(() => /Fit converged/.test(app.el('prism_main').textContent)); same('plt', t('prism_main'), [['not determined', 'not determined']]);
    W.PRiSM_openTools('plt'); app.flush(200); app.click('prism_plt_compute'); app.flush(800); { const m = /Layer 1 \(top\) [\d.,]+ ([\d.]+)/.exec(t('prism_tools_host')); assert.ok(m && +m[1] > 0.7 && +m[1] < 1, 'the top layer takes most: ' + (m && m[1])); } app.click('prism_tools_close');
    openView(app, 1, 'clean'); app.select('prism_clean_decim', 'log'); app.input('prism_clean_decimN', '20');
    // what the help warns of: the filter stays set for the next record
    app.click('prism_clean_apply'); app.flush(400); W.PRiSM_showView(1, 'load'); app.click('prism_data_demo'); app.click('prism_data_demo'); app.flush(800); assert.ok(W.PRiSM_dataset.source === 'sample' && W.PRiSM_dataset.t.length === 20, 'Filter, thinning and trim stay set');      // a cleaned record holds work: the first press asks (6.4 J4)
    // S fixed at 0
    app.openPRiSM(); openView(app, 1, 'clean'); app.select('prism_clean_decim', 'none'); app.click('prism_clean_apply'); app.flush(400); await analyse(app); openView(app, 4, 'fit');
    app.check('prism_reg_freeze_S', true); app.input('prism_reg_S', '0'); app.change('prism_reg_S', '0'); app.click('prism_regress_run'); await until(() => /Fit failed/.test(t('prism_main'))); same('fit', t('prism_main'), [['R² 0.71', 'Fit failed (R² 0.71']]);
    none(bad);
  } },
  { name: 'HP5 the panel shows the topic of what is open: view, step, strip, results column, tool; report and state are the same with it', wp: WP, integration: true, timeoutMs: 240000, async run(app, assert) {
    await demo(app); const W = app.win, D = W.WTS_help.dock; W.PRiSM_showView(4, 'fit'); app.flush(300);
    const rep = () => JSON.stringify(W.PRiSM_reportModel()), a = rep(), keys = () => Object.keys(app.storage).length + '|' + (app.storage.getItem('wts_page_prism') || '').includes('help_');
    W.WTS_help.openCurrent(); app.flush(100); assert.strictEqual(D.topic(), 'prism:fit'); assert.strictEqual(D.secs('prism:fit')[0].id, 'quick'); assert.deepStrictEqual(D.secs('prism:fit').map((s) => s.id).join(' '), 'quick fields marks method limits example problems');
    assert.strictEqual(rep(), a, 'the report model with the panel open'); assert.ok(!/true/.test(keys()));
    [[3, 'line'], [1, 'clean'], [2, null], [5, null], [4, 'skin']].forEach(([s, v]) => { if (v) W.PRiSM_showView(s, v); else W.PRiSM_gotoStep(s); app.flush(300); assert.strictEqual(W.WTS_help.resolve().key, 'prism:' + (v || { 2: 'periods', 5: 'report' }[s])); assert.strictEqual(D.topic(), 'prism:' + (v || { 2: 'periods', 5: 'report' }[s]), 'the panel follows to ' + (v || s)); });
    const foc = (id) => { app.el(id).focus(); app.el(id).dispatchEvent(new W.Event('focusin', { bubbles: true })); app.flush(60); };
    foc('prism_strip_h'); assert.strictEqual(D.topic(), 'prism:strip'); assert.strictEqual(W.WTS_help.resolve().field, 'prism_strip_h');
    app.click('prism_rail_checks'); app.flush(60); assert.strictEqual(W.WTS_help.resolve().key, 'prism:rail');
    W.PRiSM_openTools(); app.flush(60); assert.strictEqual(W.WTS_help.resolve().key, 'prism:tools');
    app.findAll('#prism_tools_list [data-tool=design]')[0].click(); app.flush(200); assert.strictEqual(W.WTS_help.resolve().key, 'prism:design'); assert.strictEqual(D.topic(), 'prism:design');
    app.hook.nav('home'); app.flush(100); assert.ok(!app.el('prism_tools_drawer'), 'the drawer goes with the page'); D.close();
    ['step-1', 'step-2', 'step-3', 'step-4', 'step-5', 'dfit', 'tools', 'dfit-closure', 'dfit-aca', 'dfit-report'].forEach((k) => assert.ok(topic(app, k), 'old link prism#' + k));
  } },
  { name: 'HP8 rate data and DFIT: every control stands in its topic under the label of the page, bold words can be read there', wp: WP, integration: true, timeoutMs: 300000, async run(app, assert) {
    const bad = [], used = new Set(), where = {}, bar = () => [app.el('prism_header'), app.el('prism_row2'), app.el('prism_strip'), app.document.querySelector('.topbar') || app.document.querySelector('.main')].map(txt).join(' | ');
    const REP = [[/^prism_dfit_str_\d+_\w+$/, 'prism_dfit_str_0_key'], [/^prism_mapcol_\d+$/, 'prism_mapcol_0'], [/^prism_unit_/, 'prism_unit_rate'], [/^prism_mb_aq_(k_md|phi|mu_cp|ct|h_ft)$/, 'prism_mb_aq_k_md'], [/^prism_mb_aq_r[oe]_ft$/, 'prism_mb_aq_ro_ft'], [/^prism_mb_aq_(Wei_mrb|J)$/, 'prism_mb_aq_Wei_mrb'], [/^prism_dfit_mm_/, 'prism_dfit_mm_infiniteFrac']];
    const check = (id, root) => {
      const t = topic(app, id), rows = {}; t.inputs.forEach((i) => { if (i.id) rows[i.id] = i; });
      shownIn(root, 'input[id],select[id],textarea[id],button[id]').forEach((e) => {
        if (/_head$|^wts_t_|^prism_tools_(close|back)$|^wts_fold/.test(e.id) && !rows[e.id] || e.type === 'hidden' || BEHIND.includes(e.id) || e.classList.contains('wts-u')) return;
        if (!rows[e.id]) { if (!REP.some((x) => x[0].test(e.id) && rows[x[1]])) bad.push(id + ': #' + e.id + ' (' + (labelOf(app, e) || '').slice(0, 40) + ') is not in the topic'); return; }
        used.add(id + '/' + e.id); if (REP.some((x) => x[1] === e.id)) return;
        const n = (x) => low(stripUnit(String(x || ''))).replace(/[’']/g, '′').replace(/▾|▸/g, ''), have = n(rows[e.id].label), page = n(HEADING[e.id] || labelOf(app, e));
        if (page && page !== have && !page.startsWith(have) && !have.startsWith(page)) bad.push(id + ': #' + e.id + ' reads "' + page + '", the help says "' + have + '"');
      });
    };
    const go = (V) => V.forEach(([st, v]) => { openView(app, st, v); const k = app.el('prism_main').getAttribute('data-help'); check(k, app.el('prism_main')); if (/^dfit-(closure|type)$/.test(k)) check(k, app.el('prism_viewtools')); where[k] = (where[k] || '') + bar() + ' | ' + shownText(app.el('prism_main'), true) + ' | ' + txt(app.el('prism_railwrap')); });
    await rate(app, true); app.win.PRiSM_setWell(app.toWin({ pi: 4200, h: 42, phi: 0.19, B: 1.28, mu: 0.9, ct: 1.4e-5, rw: 0.354 }), app.toWin({ source: 'user' })); app.flush(300); openView(app, 3, 'tc'); app.click('prism_rtatc_match'); app.flush(1500); go(RATE); check('strip', app.el('prism_strip'));
    openView(app, 3, 'mb'); app.select('prism_mb_aqModel', 'fetkovich'); app.flush(100); check('mb', app.el('prism_main')); app.select('prism_mb_fluid', 'gas'); app.flush(100); check('mb', app.el('prism_main')); assert.strictEqual(app.document.activeElement.id, 'prism_mb_fluid');
    await dfit(app); go(DFIT); check('strip', app.el('prism_strip'));
    if (!app.el('prism_dfit_rail_triage') || !shown(app.el('prism_dfit_rail_triage'), app.el('prism_railwrap'))) app.click('prism_dfit_rail_checks'); app.flush(60); check('dfit-rail', app.el('prism_railwrap')); where['dfit-rail'] = bar() + ' | ' + shownText(app.el('prism_railwrap'), true);
    DTOOLS.forEach((t) => { app.win.PRiSM_openTools(t); app.flush(200); check(t, app.el('prism_tools_host')); where[t] = shownText(app.el('prism_tools_drawer')) + ' ' + where['dfit-closure']; app.click('prism_tools_close'); });
    // words of another tab of the same topic, of a menu, or of a result that this example does not have
    const EX = { rta: ['Rate-transient'], 'dfit-data': ['Tests & channels', 'Triage'], 'dfit-triage': ['Apply fix', 'It is real'], 'dfit-rail': ['⚠ checks'], 'dfit-closure': ['Use the F1 end', 'Use the F2 end'], 'dfit-report': ['What this test can tell'], forecast: ['Rate only (decline)', 'Use a terminal decline'], 'dfit-notes': ['Method notes'], 'dfit-sandbox': ['Leak-off sandbox', 'Simulate'], 'dfit-replay': ['Replay a recorded DFIT'] };
    guide(app).topics.filter((t) => isB2(t.id)).forEach((t) => { t.quick.forEach((q) => (q.match(/\*\*([^*]+)\*\*/g) || []).forEach((b) => { const p = b.slice(2, -2); if (low(where[t.id]).indexOf(low(p)) === -1 && (EX[t.id] || []).indexOf(p) === -1) bad.push(t.id + ': "' + p + '" cannot be read in the view'); }));
      t.inputs.forEach((i) => { if (i.id && !/^prism_(dca_boot|dfit_rail_bar)$/.test(i.id) && !used.has(t.id + '/' + i.id)) bad.push(t.id + ': #' + i.id + ' is in no view'); }); });
    none(bad); assert.ok(used.size > 150, used.size + ' controls compared');
  } },
  { name: 'HP9 rate data and DFIT: the worked examples, the numbers of the help are on the page', wp: WP, integration: true, timeoutMs: 400000, async run(app, assert, ctx) {
    const W = app.win, bad = [], page = () => shownText(app.el('prism_main'), true), rail = () => shownText(app.el('prism_railwrap'), true), help = (id) => JSON.stringify(topic(app, id));
    const same = (id, pg, pairs) => pairs.forEach((p) => { const [h, g] = Array.isArray(p) ? p : [p, p]; if (help(id).indexOf(h) === -1) bad.push(id + ': the help does not say "' + h + '"'); if (pg.indexOf(g) === -1) bad.push(id + ': the page does not say "' + g + '": ' + pg.slice(0, 160)); });
    const until = async (f) => { for (let i = 0; i < 1500 && !f(); i++) { app.flush(20); await new Promise((r) => setImmediate(r)); } app.flush(200); return f(); };
    const set = (id, v) => { const e = app.el(id); if (e.localName === 'select') app.select(id, v); else { app.input(id, v); app.change(id, v); } app.flush(300); }, press = (t) => { app.findAll('#prism_main button').filter((b) => txt(b) === t && shown(b, app.el('prism_main')))[0].click(); app.flush(200); };
    // rate data: the kind of data in the bar, Example ▾, Decline of one year, ▶ Analyse. Closed form: N = 800 / (0.002 · 1.4e-5 · 2,700) = 10.58 MMSTB, EUR to 50 STB/d (800 − 50) / 0.002 = 375,000
    app.openPRiSM(); app.flush(200); const rows = async (re) => { app.click('prism_data_demo'); app.flush(100); const b = app.findAll('.wts-p button').filter((x) => re.test(txt(x)) && x.offsetParent !== undefined); assert.ok(b.length, 'the menu Example has ' + re); b[b.length - 1].click(); app.flush(600); };
    app.select('prism_testtype', 'rate'); app.flush(300); W.PRiSM_showView(1, 'load'); app.flush(200); await rows(/^Decline of one year/); assert.strictEqual(W.PRiSM.mode, 'decline'); assert.strictEqual(W.PRiSM_dataset.t.length, 13);
    app.click('prism_analyse_btn'); await until(() => /395,708/.test(rail()));
    openView(app, 4, 'forecast'); same('forecast', page(), [['395,708', 'EUR 395,708'], ['q_i 800 STB/d', 'Initial rate qi 800 STB/d'], '51.8 %']); set('prism_dca_qab', '50'); same('forecast', page(), [['374,725', 'EUR 374,725']]); set('prism_dca_tend', '2'); same('forecast', page(), [['306,987', 'EUR 306,987'], 'limited by time']);
    openView(app, 3, 'rta'); same('rta', page(), ['10,576,538', '218.7 acres', '373.6 md·ft']); assert.ok(Math.abs(10576538 - 800 / (0.002 * 1.4e-5 * 2700)) < 0.001 * 10576538); set('prism_rta_sw', '0.25'); same('rta', page(), ['7,932,404']); set('prism_rta_skin', '5'); same('rta', page(), ['614.7 md·ft']);
    openView(app, 3, 'tc'); app.click('prism_rtatc_match'); app.flush(1500); same('tc', page(), ['11180 Mstb', '1790 ft', '11.95 md', ['S 2.98', '2.98'], '99950', ['0.012 log', '0.012 log'], 'is outside the drawn set']);
    openView(app, 3, 'mb'); press('Example table'); press('Run'); same('mb', page(), [['299.32 MMSTB', '299.32 MMSTB'], ['oil 0.599', 'depletion 0.599'], ['0.401', 'expansion 0.401']]);
    [['Boi', '1.311', '322', '321.91'], ['cf', '1e-5', '220 instead', '220.36'], ['Swi', '0.3', '277 instead', '276.66']].forEach(([k, v, h, g]) => { const was = app.el('prism_mb_' + k).value; set('prism_mb_' + k, v); press('Run'); same('mb', page(), [[h, 'N = ' + g]]); set('prism_mb_' + k, was); });
    set('prism_mb_fluid', 'gas'); press('Example table'); press('Run'); same('mb', page(), [['G 10 Bscf', 'G = 10 Bscf'], '3529.41', '2647.06']);
    // DFIT: Example ▾ in the menu, ▶ Analyse
    const load = async (d) => { W.PRiSM_showView(1, 'dfit-data'); app.flush(200); W.PRiSM_dfit_ui.loadDemo(d); app.flush(400); await analyse(app); };
    app.select('prism_testtype', 'dfit'); app.flush(300); W.PRiSM_showView(1, 'dfit-data'); app.flush(200); await rows(/^Reference/); app.flush(400); await analyse(app); assert.strictEqual(W.PRiSM_currentView().id, 'dfit-closure', 'Analyse ends on Closure');
    same('dfit-data', rail(), ['7,599', '7,003', '0.700', ['596 psi', '596'], '0.898', '4,496', ['grade B', 'Grade B']]);
    openView(app, 1, 'dfit-triage'); same('dfit-triage', page(), [['Grade B', 'grade B'], 'caution', ['3.30 times', '3.30 times'], ['11 passed', '11 passed'], ['9 without data', '9 without data'], ['1.6 minutes', '1.6 min']]);
    openView(app, 2, 'dfit-isip'); same('dfit-isip', page(), ['7,599.1', '7,599.0', '7,601.3']); openView(app, 2, 'dfit-hammer'); same('dfit-isip', page(), ['9.084', '10,308', '10,000', ['207 psi where 58', '58 / 207']]);
    openView(app, 2, 'dfit-steps'); same('dfit-steps', page(), ['7,601.3', '1.47', '140', '9.8 / 12.2 / 15.4']);      // 9.5 / 11.8 / 14.9 until 6.4: 0.40 in holes with C_d 0.62 whatever was typed, the example has 0.60
    openView(app, 3, 'dfit-closure'); same('dfit-closure', page(), [['7,003 psia', '7,003 psia'], '0.700 psi/ft', '97 % right on 101', '6,855', '7,046']);
    openView(app, 3, 'dfit-whatif'); set('prism_dfit_whatif_p', '6900'); app.click('prism_dfit_whatif_go'); app.flush(300); same('dfit-closure', page(), [['699 instead', '699'], '112.1', '1.16']); app.click('prism_dfit_whatif_clear'); app.flush(300); openView(app, 4, 'dfit-unc'); assert.match(page(), /The uncertainty runs with the full ▶ Analyse/); await analyse(app);      // a quick change runs no draws, as the help says
    openView(app, 3, 'dfit-type'); same('dfit-type', page(), ['0.84', '0.66', '0.979', '1.002']); openView(app, 3, 'dfit-size'); same('dfit-size', page(), [['596 psi', '596'], '0.896', '17.91', '5.696', '131.4', '0.112', '1.79e-4', '115.7 ft']);
    openView(app, 4, 'dfit-aca'); same('dfit-aca', page(), ['4,496', ['4,491 to 4,721', '4,491 – 4,721'], ['0.00143 and 0.0334', '0.00143 – 0.0334']]);
    openView(app, 4, 'dfit-unc'); same('dfit-unc', page(), [['6,998 / 7,002 / 7,007', '6,998 7,002 7,007'], ['4,493 / 4,496 / 4,643', '4,493 4,496 4,643'], ['72.8 / 110 / 163', '72.75 110.4 162.7']]);
    // the model takes the values of the test (until 6.4 it was the example of the engine, whatever was loaded: 0.586, 0.0701, 5.12 h, 133.8 ft, fit 6,877)
    openView(app, 4, 'dfit-leakoff'); same('dfit-leakoff', page(), ['0.639', '0.0620', '6.32', '132.9']); assert.strictEqual(app.el('prism_dfit_sb_V').value, '26.9'); app.select('prism_dfit_lk_preset', 'full'); app.click('prism_dfit_lk_fit'); await until(() => app.el('prism_dfit_lk_fit_tbl')); same('dfit-leakoff', page(), ['7,038', ['7,004 to 7,072', '7,004 – 7,072']]);
    // the sandbox without a record keeps typical values
    { const two = ctx.loadApp(), say = () => shownText(two.el('prism_main'), true), sim = (v) => { two.input('prism_dfit_sb_V', v); two.change('prism_dfit_sb_V', v); two.click('prism_dfit_lk_sim'); two.flush(300); }; two.openPRiSM(); two.flush(200); two.select('prism_testtype', 'dfit'); two.flush(300); openView(two, 4, 'dfit-leakoff'); sim('25'); same('dfit-sandbox', say(), ['5.12', '133.8']); sim('50'); same('dfit-sandbox', say(), ['5.74', '251.8']); }
    // the results column and Send to
    app.click('prism_dfit_rail_copy'); app.flush(60); let ask = ''; W.confirm = (m) => { ask = m; return false; }; W.PRiSM_modeExt.dfit.sendTo()[0].run(); same('dfit-report', ask, [['tp 0.0915', 'tp = 0.0915'], ['7,599.09', 'pwf0 = 7,599.09'], ['4,495.63', 'pi = 4,495.62'], ['B 1,', 'B = 1.0'], 'infiniteFrac']);
    const sheet = W.PRiSM_dfit_fracSheet(W.PRiSM_state._dfitRun); if (sheet && sheet.csv) same('dfit-report', sheet.csv, ['6997.7', '7002.63', ['7006.95', '7006.95'], ['0.0001445', '0.0001445'], ['0.0001792', '0.0001791'], ['0.0003229', '0.0003228']]); else bad.push('dfit-report: no sheet');
    // a closure by hand: the strip, the results and the answer show it, with what the rules found
    set('prism_strip_closure', '6900'); await analyse(app); openView(app, 3, 'dfit-closure'); assert.match(rail(), /Closure psia 6,900 ?by hand/); assert.match(rail(), /Found by the rules: 7,003 psia/); assert.match(rail(), /0\.690/); assert.match(page(), /Closure 6,900 psia ?by hand/); set('prism_strip_closure', ''); await analyse(app); assert.match(rail(), /Closure psia 7,003 ?high/);
    // one input changed: height, barrier, tide
    openView(app, 1, 'dfit-well'); set('prism_dfit_rock_hf', '25'); await analyse(app); same('dfit-well', rail(), ['525.4', '7.17e-5', '7,003', '596']); openView(app, 1, 'dfit-well'); set('prism_dfit_rock_hf', '50'); set('prism_dfit_rock_barrier_spacing', '60'); await analyse(app); openView(app, 4, 'dfit-unc'); same('dfit-unc', page(), [['98.9 / 132 / 176', '98.86 131.5 176.2']]);
    openView(app, 1, 'dfit-well'); set('prism_dfit_rock_barrier_spacing', ''); openView(app, 4, 'dfit-aca'); app.select('prism_dfit_aca_tide', 'on'); await analyse(app); same('dfit-aca', rail(), ['2,543']); openView(app, 4, 'dfit-aca'); app.select('prism_dfit_aca_tide', 'auto');
    // the other examples
    await load('tight-linear'); same('dfit-data', rail(), ['7,530']); await load('conventional-radial'); same('dfit-data', rail(), ['5,103']); openView(app, 4, 'dfit-aca'); same('dfit-data', page(), [['k 1.06 md', '1.06']]); same('dfit-aca', page(), ['4,500', ['4,498 to 4,500', '4,498 – 4,500'], '53.2', ['k 1.06 md', '1.06'], ['Possible leak', 'possible leak']]);
    await load('pdl'); same('dfit-data', rail(), ['6,998']); openView(app, 3, 'dfit-type'); same('dfit-type', page(), ['pdl', '0.93', '2.203', 'fissure opening about 7,252 psia']); await load('surface-gauge'); same('dfit-data', rail(), ['7,000']); await load('two-cycle'); same('dfit-data', rail(), ['6,999']);
    await load('contact'); same('dfit-data', rail(), [['6,207 to 7,008', '6,207–7,008']]); openView(app, 3, 'dfit-closure'); same('dfit-closure', page(), [['6,207 to 7,008', '6,207–7,008'], ['F1 7,003', '7,003'], ['F2 6,250', '6,250'], 'Use the F1 end']); openView(app, 3, 'dfit-size'); same('dfit-size', page(), ['Choose the F1 end or the F2 end on Closure']);
    openView(app, 3, 'dfit-closure'); app.click('prism_dfit_fam_F1'); await until(() => /by hand/.test(rail())); same('dfit-closure', rail(), [['p_n is 597', '597']]); assert.match(rail(), /Closure psia 7,003 ?by hand/); openView(app, 3, 'dfit-size'); assert.match(page(), /Closure used \(psia\) 7,003 \(F1\)/);
    const tool = () => shownText(app.el('prism_tools_host'), true); await load('reference'); W.PRiSM_openTools('dfit-designer'); app.flush(200); app.click('prism_dfit_design_go'); await until(() => /Checklist/.test(tool())); same('dfit-designer', tool(), [['P50 3.6 h', '3.6'], ['P50 1.5 d', '1.5 d'], '39.5', ['40 bbl at 5 bbl/min', '40 bbl at 5 bbl/min'], '140 days']);
    [['k10', '0.0001'], ['k90', '0.01'], ['shut', '2']].forEach(([k, v]) => set('prism_dfit_dr_' + k, v)); app.click('prism_dfit_design_go'); await until(() => /closure-only/.test(tool())); same('dfit-designer', tool(), ['closure-only', ['shut-in P50 13 d', '13 d'], 'is longer than the allowed']); app.click('prism_tools_close');
    W.PRiSM_openTools('dfit-replay'); app.flush(200); app.click('prism_dfit_replay_go'); await until(() => /Confirmed closure/.test(tool())); same('dfit-replay', tool(), ['6.22', '7.09', 'not reached']);
    none(bad);
  } },
  { name: 'HP6 short sentences, no step number of another module, no program words', wp: WP, integration: true, run(app, assert) {
    const bad = [], long = []; let n = 0;
    guide(app).topics.forEach((t) => [].concat(t.quick, t.inputs.map((x) => x.text), t.outputs.map((x) => x.text), t.verdicts.map((x) => x.text), t.method, t.limits, t.problems.map((x) => x.q + ' ' + x.a), t.example ? t.example.result : []).forEach((x) => {
      if (/\b(localStorage|dataset hash|regress_|undefined|null)\b/.test(x)) bad.push(t.id + ': ' + x);
      if (/(Nodal|Well Performance|Build-up Surveillance)[^.]*[①-⑦]/.test(x)) bad.push(t.id + ': step number of another module: ' + x);
      String(x).split(/(?<=[.!?:])\s+/).forEach((q) => { n++; const w = q.replace(/\[\[[^\]|]*\|([^\]]+)\]\]/g, '$1').split(/\s+/).length; if (w > 20) long.push(t.id + ' (' + w + '): ' + q); });
    }));
    none(bad); none(long);
  } },
  { name: 'HP7 three quick starts done as written: PVT estimate into emptied fields, the split of the skin, the parts of the report', wp: WP, integration: true, timeoutMs: 240000, async run(app, assert) {
    await demo(app); const W = app.win, val = (id) => W.PRiSM_getWell()[id], put = (id, v) => { app.input(id, v); app.change(id, v); app.flush(200); };
    // Well & fluid: a value that stands in a field is kept, an emptied one takes the estimate
    W.PRiSM_showView(1, 'well'); app.flush(300); app.click('prism_well_pvt_btn'); app.flush(100); put('prism_pvt_API', '30'); put('prism_pvt_SG_g', '0.7'); put('prism_pvt_Rs', '600');
    app.click('prism_well_pvt_use'); app.flush(200); assert.deepStrictEqual([val('B'), val('mu'), val('ct')], [1.25, 1.1, 0.000012], 'kept');
    ['B', 'mu', 'ct'].forEach((k) => put('prism_well_' + k, '')); assert.match(app.el('prism_well_B').placeholder, /1\.311 \(PVT\)/, 'an empty field shows the estimate');
    assert.ok(Math.abs(val('B') - 1.311) < 0.001 && Math.abs(val('mu') - 0.828) < 0.001 && Math.abs(val('ct') - 1.263e-5) < 1e-8, [val('B'), val('mu'), val('ct')].join(' '));
    assert.strictEqual(W.PRiSM_pvt.provenance.ct, 'default'); app.click('prism_well_pvt_use'); app.flush(300); assert.strictEqual(W.PRiSM_pvt.provenance.ct, 'correlation', 'accepted');
    // Skin check: Mechanical skin is a closed fold, the box to tick stands in it
    await demo(app); W.PRiSM_showView(4, 'skin'); app.flush(400);
    const fold = shownIn(app.el('prism_main'), 'button.wts-fold-b').filter((b) => /^Mechanical skin/.test(txt(b)))[0]; assert.strictEqual(fold.getAttribute('aria-expanded'), 'false'); fold.click(); app.flush(100); assert.ok(shown(app.el('prism_skc_cmp_on'), app.el('prism_main')));
    app.check('prism_skc_cmp_on', true); app.flush(200); put('prism_skc_hp', '12'); app.flush(400); assert.match(txt(app.el('prism_main')), /partial penetration ?7\.07/);
    // Report: a line under In the report shows a part, it takes none away
    W.PRiSM_gotoStep(5); app.flush(300); const parts = () => app.findAll('#prism_main .prism-rpt-card').length, n = parts(), b = Array.from(app.el('prism_report_toc').querySelectorAll('button')); assert.ok(b.length >= 10); b.forEach((x) => x.click()); app.flush(100); assert.strictEqual(parts(), n);
  } },
];
// the text a reader sees; all = with closed cards and folds
function shownText(root, all) { const out = []; (function w(e) { Array.from(e.childNodes).forEach((c) => { if (c.nodeType === 3) out.push(c.textContent); else if (c.nodeType === 1 && c.placeholder) out.push(c.placeholder); else if (c.nodeType === 1 && c.localName !== 'script' && c.localName !== 'style' && (all || shown(c, e))) w(c); }); })(root); return out.join(' ').replace(/\s+/g, ' '); }
