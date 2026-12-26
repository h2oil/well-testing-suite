// 6.4 lane B2, repair after the two checks of rate data and DFIT. Known answers: a decline in two straight parts (1,000 STB/d falling with
// 0.005 1/d for 400 days, then with 0.001 1/d), the decline example of the page (N 10,576,538 STB), the material balance example (299.32 MMSTB) and
// the reference and contact examples of a DFIT (closure 7,003 psia; 6,207 to 7,008 psia).
'use strict';
const WP = 'V64-PRISM';
const el = (app, id) => app.document.getElementById(id);
const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
async function until(app, f) { for (let i = 0; i < 1500 && !f(); i++) { app.flush(20); await new Promise((r) => setImmediate(r)); } app.flush(200); return f(); }
async function settle(app, p) { let done = false, v, err; p.then((x) => { v = x; done = true; }, (e) => { err = e; done = true; }); await until(app, () => done); if (err) throw err; return v; }
const analyse = (app, o) => settle(app, app.win.PRiSM_analyse(o ? app.toWin(o) : undefined));
const enter = (app, k, v) => { const e = el(app, 'prism_strip_' + k); e.focus(); app.input(e, v); app.change(e, v); app.flush(300); return el(app, 'prism_strip_' + k); };
const put = (app, id, v) => { app.input(id, v); app.change(id, v); app.flush(200); };
async function dfit(app, demo) { app.openPRiSM(); app.flush(100); app.win.PRiSM.setMode('dfit'); app.flush(100); app.win.PRiSM_dfit_ui.loadDemo(demo); app.flush(300); return analyse(app, { stay: true }); }
async function rates(app, rows) {
  app.openPRiSM(); app.gotoTab(1); app.flush(100); app.input('prism_data_paste', 'time (d),oil rate (STB/d)\n' + rows.map((r) => r.join(',')).join('\n')); app.click('prism_data_parse'); app.flush(800);
  app.win.PRiSM.setMode('decline'); app.flush(200); return analyse(app);
}
const TWO = []; for (let i = 0; i <= 40; i++) { const t = 1 + 20 * i; TWO.push([t, (t <= 401 ? 1000 * Math.exp(-0.005 * t) : 1000 * Math.exp(-0.005 * 401 - 0.001 * (t - 401))).toFixed(5)]); }
const HYP = []; for (let i = 0; i < 48; i++) { const t = 1 + 30.4 * i; HYP.push([t.toFixed(1), (1843 * Math.pow(1 + 0.70276 * 0.0031131 * t, -1 / 0.70276)).toFixed(3)]); }
const rail = (app) => txt(el(app, 'prism_rail'));
const eur = (s) => (/EUR[^\d]*([\d,.e+]+)/.exec(s) || [])[1];

module.exports = [
  { name: 'RB1 fit window of a decline: hours in the strip, days in the fit, for Analyse and Run fit; a changed window marks the fit old; impossible windows are refused', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win; await rates(app, TWO);
    const all = W.PRiSM_getLastFit(); assert.strictEqual(all.stale, false); assert.strictEqual(W.PRiSM_rateFitWindow(), null, 'no window: the whole record');
    enter(app, 'tmin', String(401 * 24)); assert.strictEqual(el(app, 'prism_strip_tmin').value, '9624');
    const old = W.PRiSM_getLastFit(); assert.strictEqual(old.stale, true); assert.strictEqual(old.staleVals, 'Fit window 9624 h to end'); assert.ok(el(app, 'prism_analyse_btn').classList.contains('wts-b--main'), 'Analyse is orange'); assert.includes(rail(app), 'Model, old');
    await analyse(app); let f = W.PRiSM_getLastFit(); assert.strictEqual(f.stale, false); assert.deepStrictEqual([f.window.tmin, f.window.tmax], [401, 801]);
    const D = (x) => x.modelKey === 'arps' ? x.params.Di : null; W.PRiSM_setModel('arps'); W.PRiSM_showView(4, 'fit'); app.flush(200); app.click('prism_regress_run'); app.flush(500);
    f = W.PRiSM_getLastFit(); assert.strictEqual(f.modelKey, 'arps'); assert.ok(Math.abs(D(f) - 0.001) < 2e-5, 'Run fit reads the second part: ' + D(f)); assert.strictEqual(f.window.tmin, 401);
    enter(app, 'tmax', '100'); assert.strictEqual(W.PRiSM_state.fitOpts.tmax, null, 'an end before the start is refused'); assert.strictEqual(el(app, 'prism_strip_tmax').value, '');
    enter(app, 'tmin', '-5'); assert.strictEqual(W.PRiSM_state.fitOpts.tmin, 9624, 'a time below 0 is refused');
    put(app, 'prism_reg_tmax', '50'); assert.strictEqual(W.PRiSM_state.fitOpts.tmax, null, 'the field of the card has the same rule');
    enter(app, 'tmin', ''); enter(app, 'tmax', String(401 * 24)); await analyse(app); f = W.PRiSM_getLastFit(); assert.strictEqual(f.window.tmax, 401); if (D(f) != null) assert.ok(Math.abs(D(f) - 0.005) < 1e-4, 'first part ' + D(f));
    enter(app, 'tmax', ''); assert.strictEqual(W.PRiSM_getLastFit().stale, true);
  } },
  { name: 'RB2 the limits of a forecast have one store: the strip shows them after a reload and changes only the economic rate; one EUR in panel, results column and report; the drawn forecast ends at the time limit', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win; await rates(app, HYP); W.PRiSM_showView(4, 'forecast'); app.flush(300);
    const same = (why) => { const a = eur(txt(el(app, 'prism_dca_out'))), b = eur(rail(app)); assert.ok(a && a === b, why + ': panel ' + a + ', column ' + b); return a; }, e0 = same('start');
    put(app, 'prism_dca_qab', '25'); put(app, 'prism_dca_tend', '12'); app.check('prism_dca_dmin_on', true); app.flush(200); put(app, 'prism_dca_dmin', '8');
    const e1 = same('limits'); assert.ok(e1 !== e0); assert.strictEqual(W.PRiSM_declineResults(W.PRiSM_getLastFit(), W.PRiSM_dataset, app.toWin({})).limitedBy, 'time');
    const ax = el(app, 'prism_dca_canvas')._prismAxes; if (ax && ax.scaleX) assert.ok(ax.scaleX.max < 14, 'the chart ends at 12 years, not at the 22.8 of the economic rate: ' + ax.scaleX.max);
    put(app, 'prism_dca_tend', '-3'); assert.strictEqual(W.PRiSM_dcaOpts().tEndYears, 12, 'refused');
    // a reload brings the stored limits back only in the store of the panel
    delete W.PRiSM_state.dcaOpts; W.PRiSM_gotoStep(1); app.flush(200); W.PRiSM_renderStrip(true); assert.strictEqual(el(app, 'prism_strip_qab').value, '25');
    const p = el(app, 'prism_dca_canvas'); if (p) { const root = p.closest('.prism-dca'); if (root) root.remove(); }
    enter(app, 'qab', '30'); assert.deepStrictEqual(JSON.parse(app.storage.getItem('wts_prism_dca')), { qab: 30, tEndYears: 12, dminOn: true, dminPct: 8 });
    enter(app, 'qab', '-5'); assert.strictEqual(W.PRiSM_dcaOpts().qab, 30, 'refused');
    W.PRiSM_showView(4, 'forecast'); app.flush(300); enter(app, 'qab', '500'); same('economic rate from the strip');
  } },
  { name: 'RB3 a decline in the line of the phone: first rate, b and EUR, no kh and no skin; no remark of a pressure test beside the decline example', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win; app.openPRiSM(); app.gotoTab(1); W.PRiSM.setMode('decline'); app.flush(200);
    const r = ['time (d),oil rate (STB/d),pressure (psia)']; for (let i = 0; i < 13; i++) { const t = i ? 30 * i : 1; r.push(t + ',' + Math.round(800 * Math.exp(-0.002 * t)) + ',1500'); }
    app.input('prism_data_paste', r.join('\n')); app.click('prism_data_parse'); app.flush(800); W.PRiSM_setWell(app.toWin({ pi: 4200, h: 42, phi: 0.19, B: 1.28, mu: 0.9, ct: 1.4e-5, rw: 0.354 }), app.toWin({ source: 'sample' })); await analyse(app);
    const h = app.document.createElement('div'); h.className = 'prism-rail--sheet'; el(app, 'pgBody').appendChild(h); const info = W.PRiSM_renderRail(h); assert.strictEqual(info.summary, 'q_i 800 · b 0 · EUR 395,708');
    assert.deepStrictEqual(Array.from(info.warnings).map((x) => x.text), []);
  } },
  { name: 'RB4 material balance: another aquifer, another fluid or a new table marks the result old and takes Keep for the report away until Run', wp: WP, async run(app, assert) {
    const W = app.win; app.openPRiSM(); app.flush(100); const h = app.document.createElement('div'); el(app, 'pgBody').appendChild(h); W.PRiSM_renderMatbalTool(h);
    const q = (s) => h.querySelector(s), keep = () => q('[data-mb-act="keep"]'), res = () => q('[data-mb="res"]'), run = () => { q('[data-mb-act="run"]').click(); };
    const pick = (k, v) => { const e = q('[data-mb="' + k + '"]'); e.value = v; e.dispatchEvent(new W.Event('change', { bubbles: true })); };
    run(); assert.includes(txt(res()), 'N = 299.32'); assert.strictEqual(keep().disabled, false);
    [['aqModel', 'fetkovich'], ['fluid', 'gas']].forEach(([k, v]) => { pick(k, v); assert.ok(res().classList.contains('wts-old'), k); assert.includes(txt(res()), 'Press Run again'); assert.strictEqual(keep().disabled, true, k); keep().click(); assert.ok(!W.PRiSM_state.matbal, 'nothing kept'); pick('fluid', 'oil'); pick('aqModel', ''); run(); assert.ok(!res().classList.contains('wts-old')); assert.strictEqual(keep().disabled, false); });
    q('[data-mb-act="sample"]').click(); assert.strictEqual(keep().disabled, true, 'a new table');
  } },
  { name: 'RB5 strip of a DFIT: impossible closures and ISIPs are refused, a closure above the ISIP is said, E′ in GPa, messages in the words of the field, the dialog starts with the value in use', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, U = W.PRiSM_dfit_ui, T = () => W.PRiSM_state.dfit.tests[0]; await dfit(app, 'reference');
    ['-5', '0', '999999'].forEach((v) => { enter(app, 'closure', v); assert.strictEqual(T().picks.closure, null, v); assert.strictEqual(el(app, 'prism_strip_closure').value, '7003', v); });
    ['-1', '1e7'].forEach((v) => { enter(app, 'isip', v); assert.strictEqual(T().picks.isip, null, v); assert.strictEqual(el(app, 'prism_strip_isip').value, '7599', v); });
    const c = (p, v) => U.clampField(p, v).warning.text; if (U.clampField) { assert.strictEqual(c('rock.nu', 0.6), "Poisson's ratio ν 0.6 is above 0.45. 0.45 is used."); assert.strictEqual(c('rock.Ep', 50), 'Plane-strain modulus E′ 50 Mpsi is above 20 Mpsi. 20 Mpsi is used.'); assert.strictEqual(c('rock.hf', 0), 'Fracture height h_f 0 ft is below 1 ft. 1 ft is used.'); }
    const g = W.WTS_units.parseEntry('modulus', '35 GPa'); assert.ok(Math.abs((g.value != null ? g.value : g) - 35 / 6.89476) < 1e-4, JSON.stringify(g)); assert.strictEqual(el(app, 'prism_strip_ep').getAttribute('data-wts-entry'), 'modulus|Mpsi');
    enter(app, 'closure', '9000'); assert.includes(rail(app), '9,000'); app.click('prism_dfit_rail_checks'); app.flush(50); assert.includes(rail(app), 'Closure 9,000 psia is not below the ISIP 7,599 psia');
    enter(app, 'closure', '6990.8'); W.PRiSM_showView(3, 'dfit-closure'); app.flush(200); app.click('prism_dfit_override_btn'); app.flush(50); assert.strictEqual(el(app, 'prism_dfit_ov_value').value, '6991', 'the value in use, not the 7,003 of the rules'); app.click('prism_dfit_ov_close');
    W.PRiSM_showView(1, 'dfit-tests'); app.flush(200); assert.includes(txt(el(app, 'prism_dfit_tests_tbl')), '0.699 by hand');
  } },
  { name: 'RB6 an entry in the strip leaves text that waits in the cards and the unit buttons alone', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win; await dfit(app, 'reference'); W.PRiSM_showView(1, 'dfit-well'); app.flush(200); const n = () => app.findAll('#prism_dfit_panel_well button.wts-u').length, n0 = n(); assert.ok(n0 > 8, String(n0));
    const S = '0 0\n5000 5000\n10300 10000'; app.input('prism_dfit_survey', S); enter(app, 'hf', '58'); assert.strictEqual(el(app, 'prism_dfit_survey').value, S); assert.strictEqual(el(app, 'prism_dfit_rock_hf').value, '58', 'the field of the card follows the strip');
    enter(app, 'closure', '6900'); assert.strictEqual(n(), n0, 'unit buttons after a pick from the strip'); app.click('prism_dfit_survey_apply'); app.flush(200); assert.strictEqual(W.PRiSM_state.dfit.tests[0].inputs.survey.length, 3); app.input('prism_dfit_survey', ''); app.click('prism_dfit_survey_apply'); app.flush(200); assert.strictEqual(el(app, 'prism_dfit_survey').value, '', 'taken over: not written back');
    W.PRiSM_showView(3, 'dfit-whatif'); app.flush(200); app.input('prism_dfit_whatif_p', '6400'); enter(app, 'hf', '50'); assert.strictEqual(el(app, 'prism_dfit_whatif_p').value, '6400');
    W.PRiSM_showView(4, 'dfit-leakoff'); app.flush(200); app.input('prism_dfit_sb_V', '40'); enter(app, 'hf', '51'); assert.strictEqual(el(app, 'prism_dfit_sb_V').value, '40'); assert.ok(el(app, 'prism_dfit_lk_out').classList.contains('wts-old'), 'the quick answers are of the volume before');
    W.PRiSM_dfit_ui.loadDemo('contact'); app.flush(300); assert.strictEqual(el(app, 'prism_dfit_sb_V').value, '25', 'another record: nothing is carried over');
  } },
  { name: 'RB7 a quick update shows no label and no grade but "press Analyse", Analyse is orange, Done goes; Analyse brings the label back', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, X = W.PRiSM_modeExt.dfit, st = () => { const r = X.runState(); return [r.done, r.why]; }; await dfit(app, 'reference'); W.PRiSM_showView(3, 'dfit-closure'); app.flush(200);
    assert.match(rail(app), /Closure psia7,003 high/); assert.match(rail(app), /Grade\s*B/); assert.deepStrictEqual(st(), [true, '']); assert.strictEqual(txt(el(app, 'prism_status')), '✓ Done');
    enter(app, 'isip', '7542'); assert.match(rail(app), /Closure psia7,003 press Analyse/); assert.ok(!/\b(low|medium)\b|Grade ?B/.test(txt(el(app, 'prism_dfit_rail_t'))), rail(app)); assert.ok(!/stale|low/.test(txt(el(app, 'prism_dfit_panel_board')).slice(0, 80)));
    assert.deepStrictEqual(st(), [false, 'ISIP changed by hand after ▶ Analyse']); assert.ok(el(app, 'prism_analyse_btn').classList.contains('wts-b--main')); assert.strictEqual(txt(el(app, 'prism_status')), '');
    await analyse(app, { stay: true }); assert.match(rail(app), /Closure psia7,003 high/); assert.deepStrictEqual(st(), [true, '']);
    enter(app, 'isip', ''); assert.match(rail(app), /press Analyse/);
  } },
  { name: 'RB8 another record gets nothing of the DFIT: test type, tp, shut-in time, rates; the decline example gives its 10,576,538 STB; the record of the DFIT itself keeps them in another kind of test', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, P = () => W.PRiSM_pvt; await dfit(app, 'reference'); assert.strictEqual(P().testType, 'falloff'); assert.ok(P().tShut > 0.1 && W.PRiSM.multiRate.length === 2);
    W.PRiSM.setMode('decline'); app.flush(200); assert.ok(P().tShut > 0.1, 'still the record of the DFIT'); W.PRiSM_showView(1, 'load'); app.flush(200);
    const r = ['time (d),oil rate (STB/d),pressure (psia)']; for (let i = 0; i < 13; i++) { const t = i ? 30 * i : 1; r.push(t + ',' + Math.round(800 * Math.exp(-0.002 * t)) + ',1500'); }
    app.input('prism_data_paste', r.join('\n')); app.click('prism_data_parse'); app.flush(800);
    assert.deepStrictEqual([P().testType, P().tp, P().tShut, P().pwf0, W.PRiSM.multiRate.length], ['auto', null, null, null, 0]);
    W.PRiSM_setWell(app.toWin({ pi: 4200, h: 42, phi: 0.19, B: 1.28, mu: 0.9, ct: 1.4e-5, rw: 0.354 }), app.toWin({ source: 'sample' })); await analyse(app); W.PRiSM_showView(3, 'rta'); app.flush(400); assert.includes(txt(el(app, 'prism_rta_fmb')), '10,576,538');
    // values the user typed stay
    W.PRiSM_setWell(app.toWin({ tp: 24, testType: 'drawdown' }), app.toWin({ source: 'user' })); app.input('prism_data_paste', r.slice(0, 9).join('\n')); app.click('prism_data_parse'); app.flush(800); assert.deepStrictEqual([P().tp, P().testType], [24, 'drawdown']);
  } },
  { name: 'RB9 an example of a DFIT takes the picks of the record before away and says so; after a reload it has its reservoir values again; radial flow gives k, linear flow its bounds; both ends of a range in Uncertainty', wp: WP, integration: true, timeoutMs: 180000, async run(app, assert) {
    const W = app.win, T = () => W.PRiSM_state.dfit.tests[0]; await dfit(app, 'reference'); assert.match(rail(app), /k md0\.00143 – 0\.0334k 0\.00303 md from the linear-flow \(F_L\) line/);
    const k0 = T().summary.k, w0 = ['h', 'phi', 'mu', 'ct'].map((k) => W.PRiSM_getWell()[k]);
    W.PRiSM_commitDataset(app.toWin(Object.assign({}, JSON.parse(JSON.stringify(W.PRiSM_dataset)), { source: 'restored' })), app.toWin({ source: 'restored' })); app.flush(300);
    assert.deepStrictEqual(['h', 'phi', 'mu', 'ct'].map((k) => W.PRiSM_getWell()[k]), w0, 'the values of the example'); await analyse(app, { stay: true }); assert.strictEqual(T().summary.k, k0);
    enter(app, 'closure', '6900'); assert.ok(T().picks.closure); W.PRiSM_dfit_ui.loadDemo('conventional-radial'); app.flush(300); assert.strictEqual(T().picks.closure, null); assert.match(T().log[T().log.length - 2].reason + T().log[T().log.length - 1].reason, /Taken back/);
    await analyse(app, { stay: true }); assert.match(rail(app), /Closure psia5,103/); assert.match(rail(app), /kh\/μ md·ft\/cp53\.2k md1\.06/);
    W.PRiSM_dfit_ui.loadDemo('contact'); app.flush(300); await analyse(app, { stay: true }); W.PRiSM_showView(4, 'dfit-unc'); app.flush(300);
    const row = (n) => Array.from(el(app, 'prism_dfit_unc_tbl').querySelectorAll('tbody tr')).map((r) => Array.from(r.children).map((c) => txt(c))).filter((r) => r[0] === n)[0];
    assert.deepStrictEqual(row('Closure, F1').slice(1, 4), ['6,997', '7,002', '7,007']); assert.deepStrictEqual(row('Closure, F2').slice(1, 3), ['6,207', '6,250']);
  } },
];
