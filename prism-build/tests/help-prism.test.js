// The help of PRiSM for pressure tests and the tools (release 6.4, docs/UI-PLAN.md 6.1, 6.2, 6.5; 48-calc-help-t-prism.js).
//
//   HP1  every step, small tab, strip, results column and tool carries a key; each key has a topic or an alias, each topic is used (6.5 test 1)
//   HP2  every control with an id in a view stands in the topic of that view, under its label of the page (6.5 test 2)
//   HP3  what is bold in a quick start can be read in that view; every mark quotes words that the module prints (6.5 test 3)
//   HP4  the worked examples: the buttons are pressed as written and the numbers of the help are read from the page (6.5 test 4)
//   HP5  the panel shows the topic of the open view, step, strip cell, results column and tool (6.5 test 6), and leaves no trace in state or report (test 5)
//   HP7  three quick starts that need a fold opened or a field emptied first, done as written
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
const LANE_B2 = ['rta', 'dfit-data', 'dfit-closure', 'dfit-aca', 'dfit-report'];      // their views come with lane B2
// Table cells that repeat: the row that explains them.
const REPEAT = [[/^prism_mapcol_\d+$/, 'prism_mapcol_0'], [/^prism_unit_(rate_g|rate_phase|surface|annulus|temperature|\w+)$/, 'prism_unit_rate'], [/^prism_mrate_(t|q|del)_?\d+$/, 'prism_mrate_new_t'], [/^prism_ft_primary/, 'prism_ft_g_serial'], [/^prism_dl_(q|pwf|pws|k)\d+$/, 'prism_dl_q0'],
  [/^prism_fp_(sel|ovl)_\d+$/, 'prism_fp_all'], [/^prism_sl_d[qs]_\d+$/, 'prism_sl_dq_0'], [/^prism_reg_(freeze_)?\w+$/, 'prism_reg_k']];

// Controls that stay in the page behind the buttons of 6.4, never on the screen (older tests and saved pages use them).
const BEHIND = ['prism_map_apply', 'prism_plot_picker', 'prism_plot_overlay', 'prism_plot_autofit', 'prism_plot_period', 'prism_plot_timefn', 'prism_sl_plot'];
// Named by the heading of a column, or without the sign and the number in front.
const HEADING = { prism_dl_run: 'Compute IPR', prism_pvt_SG_g: 'Solution-gas SG', prism_mapcol_0: 'Holds', prism_rail_checks: 'checks' };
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
    // the steps of the DFIT mode
    app.win.PRiSM.mode = 'dfit'; const E = app.win.PRiSM_modeExt.dfit; [1, 2, 3, 4, 5].forEach((n) => { if (!topic(app, E.help[n])) bad.push('DFIT step ' + n + ' → ' + E.help[n]); }); app.win.PRiSM.mode = 'transient';
    none(bad);
    const unused = g.topics.filter((t) => !seen.has(t.id) && !(t.alias || []).some((a) => seen.has(a)) && !LANE_B2.includes(t.id)).map((t) => t.id);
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
    guide(app).topics.forEach((t) => t.inputs.forEach((i) => { if (!LANE_B2.includes(t.id) && i.id && !used.has(t.id + '/' + i.id) && !src.includes(i.id)) bad.push(t.id + ': #' + i.id + ' is in no view and in no source'); }));
    none(bad);
  } },
  { name: 'HP3 bold words of a quick start can be read in that view, and every mark quotes words of the module', wp: WP, integration: true, timeoutMs: 240000, async run(app, assert) {
    await demo(app); const bad = [], where = {};
    const bar = () => [app.el('prism_header'), app.el('prism_row2'), app.el('prism_strip'), app.el('pgPdfHost') || app.document.querySelector('.topbar') || app.document.querySelector('.main')].map(txt).join(' | ');
    VIEWS.forEach(([s, v]) => { openView(app, s, v); where[app.el('prism_main').getAttribute('data-help')] = bar() + ' | ' + shownText(app.el('prism_main')) + ' | ' + txt(app.el('prism_railwrap')); });
    where.strip = where.fit; where.rail = where.fit;
    ['tools'].concat(TOOLS).forEach((t) => { app.win.PRiSM_openTools(t === 'tools' ? undefined : t); app.flush(200); where[t] = shownText(app.el('prism_tools_drawer')) + ' | ' + where.models; app.click('prism_tools_close'); });
    const EX = { load: ['Enter rates'], gas: ['Compute AOF'], deconv: ['Converged', 'RMSE'], stored: ['Activate', 'Diff vs…'], design: ['Met in the last period'], interp: ['Analyst comments'], tools: ['‹ Tools'], rail: ['⚠ checks', 'old'], rates: ['Enter'], plt: ['Two-layer reservoir with crossflow'] };
    guide(app).topics.filter((t) => !LANE_B2.includes(t.id)).forEach((t) => t.quick.forEach((q) => (q.match(/\*\*([^*]+)\*\*/g) || []).forEach((b) => { const p = b.slice(2, -2); if (low(where[t.id]).indexOf(low(p)) === -1 && (EX[t.id] || []).indexOf(p) === -1) bad.push(t.id + ': "' + p + '"'); })));
    none(bad);
    const all = (app.html || '').replace(/<\/?(b|sub|i)>/g, '');
    guide(app).topics.filter((t) => !/^dfit/.test(t.id)).forEach((t) => t.verdicts.forEach((v) => { if (all.indexOf(v.match) === -1) bad.push(t.id + ' mark "' + v.match + '"'); }));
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
  { name: 'HP6 short sentences, no step number of another module, no program words', wp: WP, integration: true, run(app, assert) {
    const bad = [], long = []; let n = 0;
    guide(app).topics.filter((t) => !LANE_B2.includes(t.id)).forEach((t) => [].concat(t.quick, t.inputs.map((x) => x.text), t.outputs.map((x) => x.text), t.verdicts.map((x) => x.text), t.method, t.limits, t.problems.map((x) => x.q + ' ' + x.a), t.example ? t.example.result : []).forEach((x) => {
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
