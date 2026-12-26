// 6.4 lane B2: the DFIT and rate data in the frame of 6.4. Known answers: the reference demo (7,599 / 7,003 / 4,496 psia, as in dfit-review RV21),
// the contact demo (a closure range), an exponential decline (qi 1,000 STB/d, D 0.002 1/d) with and without a pressure column, and the
// two-row material balance of prism-matbal MB1.
'use strict';
const WP = 'V64-PRISM';
const el = (app, id) => app.document.getElementById(id);
const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
async function until(app, f) { for (let i = 0; i < 1500 && !f(); i++) { app.flush(20); await new Promise((r) => setImmediate(r)); } app.flush(200); return f(); }
async function settle(app, p) { let done = false, v, err; p.then((x) => { v = x; done = true; }, (e) => { err = e; done = true; }); await until(app, () => done); if (err) throw err; return v; }
async function dfit(app, demo, o) {
  app.openPRiSM(); app.flush(100); app.win.PRiSM.setMode('dfit'); app.flush(100);
  if (demo) { app.win.PRiSM_dfit_ui.loadDemo(demo); app.flush(300); }
  return demo ? settle(app, app.win.PRiSM_analyse(app.toWin(o || { stay: true }))) : null;
}
const view = (app) => { const v = app.win.PRiSM_currentView(); return v.step + ':' + v.id; };
const tab = (app, step, id) => el(app, 'wts_t_prism_' + step + '_' + id);
const enter = (app, k, v) => { const e = el(app, 'prism_strip_' + k); e.focus(); app.input(e, v); app.change(e, v); app.flush(300); return el(app, 'prism_strip_' + k); };
function rates(o) {
  const r = ['time (d),oil rate (STB/d)' + (o && o.p ? ',pressure (psia)' : '')];
  for (let i = 0; i < 40; i++) { const t = 1 + i * 20, q = 1000 * Math.exp(-0.002 * t); r.push(t + ',' + q.toFixed(4) + (o && o.p ? ',' + (1500 + 1500 * Math.exp(-t / 500)).toFixed(2) : '')); }
  return r.join('\n');
}
async function decline(app, o) {
  app.openPRiSM(); app.gotoTab(1); app.flush(100); app.input('prism_data_paste', rates(o)); app.click('prism_data_parse'); app.flush(800);
  app.win.PRiSM.setMode('decline'); app.flush(200); return settle(app, app.win.PRiSM_analyse());
}

// a record of one's own as text: the leak-off model with a closure of 6,500 psia, 5 bbl/min for 15 minutes, then 40 h of shut-in
function own(app) {
  const W = app.win, tp = 0.25, c = Object.assign(JSON.parse(JSON.stringify(W.PRiSM_dfit_lkDefaults())), { Ep: 4e6, hf: 60, hp: 45, k: 0.003, Cw: 0, sigmaC: 6500, pr: 4200, p0: 4200, schedule: [{ t: 0, q: 5 }, { t: tp, q: 0 }], tEnd: tp + 40 });
  const sim = W.PRiSM_dfit_lkSimulate(app.toWin(c), app.toWin({ grid: 'display' })), at = []; if (!sim.ok) throw new Error('the model did not run'); for (let i = 1; i <= 450; i++) at.push(tp * i / 450); for (let d = 1 / 1800; d < 40; d = Math.max(d + 1 / 1800, d * 1.03)) at.push(tp + d);
  const p = Array.from(W.PRiSM_dfit_lkSample(sim, app.toWin(at))), r = ['time (h),pressure (psia),rate (bbl/min)']; for (let i = 0; i < 60; i++) r.push((i / 1800).toFixed(6) + ',4200,0'); at.forEach((t, i) => r.push((60 / 1800 + t).toFixed(6) + ',' + p[i].toFixed(2) + ',' + (t <= tp + 1e-9 ? 5 : 0))); return r.join('\n');
}
const paste = (app, t) => { app.win.PRiSM_showView(1, app.win.PRiSM.mode === 'dfit' ? 'dfit-data' : 'load'); app.flush(100); app.input('prism_data_paste', t); app.click('prism_data_parse'); app.flush(900); };

module.exports = [
  { name: 'PF1 DFIT small tabs: the views of every step, each mounted card in a view, every id once, short names in the bar, greyed tabs say why', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    await dfit(app); const W = app.win;
    assert.strictEqual([1, 2, 3, 4, 5].map((n) => txt(el(app, 'prism_step_btn_' + n)).replace(/[^A-Za-z-]/g, '')).join(' '), 'Data ISIP Pre-closure After-closure Report');
    const rows = (n) => Array.from(W.PRiSM_viewRows(n)).map((v) => v.id).join(' ');
    assert.strictEqual(rows(1), 'dfit-data dfit-tests dfit-well dfit-trim dfit-triage');
    assert.strictEqual(rows(2), 'dfit-isip dfit-hammer dfit-steps dfit-net');
    assert.strictEqual(rows(3), 'dfit-closure dfit-type dfit-size dfit-whatif dfit-pick');
    assert.strictEqual(rows(4), 'dfit-aca dfit-leakoff dfit-unc dfit-tell');
    W.PRiSM_gotoStep(2); app.flush(200);
    ['hammer', 'steps', 'net'].forEach((id) => { const b = tab(app, 2, 'dfit-' + id); assert.strictEqual(b.getAttribute('aria-disabled'), 'true', id); assert.ok(b.title.length > 10, id + ' says why'); });
    await dfit(app, 'reference');
    [1, 3].forEach((n) => { W.PRiSM_gotoStep(n); app.flush(200); const t = n === 1 ? 1 : 2;
      Array.from(el(app, 'prism_tab_' + t + '_panels').children).forEach((c) => { const v = c.getAttribute('data-wts-view') || ''; assert.ok(v && v !== '-', 'step ' + n + ' card ' + c.id + ' stands in ' + v); }); });
    const seen = {};
    [1, 2, 3, 4, 5].forEach((n) => { W.PRiSM_gotoStep(n); app.flush(200); const ids = {}; Array.from(app.document.querySelectorAll('[id]')).forEach((e) => { ids[e.id] = (ids[e.id] || 0) + 1; });
      Object.keys(ids).forEach((i) => { if (ids[i] > 1) seen[i] = n; }); });
    assert.deepStrictEqual(Object.keys(seen), []);
    W.PRiSM_gotoStep(2); app.flush(100); assert.strictEqual(tab(app, 2, 'dfit-steps').getAttribute('aria-disabled'), 'false', 'the demo has a step-down');
  } },
  { name: 'PF2 Analyse in the bar ends on Closure, a run from code stays; Send to needs a run; one row for a single closure, two for a range', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win; await dfit(app); const X = W.PRiSM_modeExt.dfit;
    assert.strictEqual(Array.from(X.sendTo()).map((r) => r.why).join(), 'Press ▶ Analyse first');
    W.PRiSM_dfit_ui.loadDemo('reference'); app.flush(300); W.PRiSM_gotoStep(1); app.flush(100);
    assert.ok(el(app, 'prism_analyse_btn').classList.contains('wts-b--main') || !X.runState().done === false, 'orange while there is no result, or the quick run gave one');
    await settle(app, W.PRiSM_dfit_analyse()); assert.strictEqual(view(app).slice(0, 1), '1', 'a run from code moves nothing');
    app.click('prism_analyse_btn'); await until(app, () => view(app) === '3:dfit-closure'); assert.strictEqual(view(app), '3:dfit-closure');
    assert.strictEqual(txt(el(app, 'prism_analyse_btn')), '▶ Analyse'); assert.includes(el(app, 'prism_status').title, 'complete');
    assert.strictEqual(Array.from(X.sendTo()).map((r) => r.label + '|' + (r.why || '')).join(), 'Pressure transient|');
    await dfit(app, 'contact');
    const two = Array.from(X.sendTo()); assert.strictEqual(two.map((r) => r.head || r.label).join(), 'Pressure transient,F1 chain,F2 chain'); assert.deepStrictEqual([two[1].hint, two[2].hint], ['closure 7,003 psia', 'closure 6,250 psia'], 'each family with its own closure, as in the results column');
  } },
  { name: 'PF3 strip: known values, ISIP and closure by hand and back, a changed input marks the results old with its words, Analyse clears it', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win; await dfit(app, 'reference'); const v = (k) => +el(app, 'prism_strip_' + k).value;
    assert.deepStrictEqual(['datum', 'vol', 'rate', 'isip', 'closure', 'hf', 'ep', 'nu'].map(v), [10000, 26.9, 5, 7599, 7003, 50, 5, 0.25]);
    assert.ok(el(app, 'prism_strip_vol').readOnly && el(app, 'prism_strip_rate').readOnly && !el(app, 'prism_strip_isip').readOnly);
    enter(app, 'closure', '6950'); const T = W.PRiSM_dfit_test();
    assert.strictEqual(T.picks.closure.p, 6950); assert.strictEqual(T.picks.closure.source, 'user'); assert.strictEqual(T.log[T.log.length - 1].reason, 'Typed in the strip');
    assert.strictEqual(el(app, 'prism_strip_closure').closest('.fg-item').getAttribute('data-mark'), 'by hand'); assert.includes(txt(el(app, 'prism_rail')), 'by hand');
    enter(app, 'closure', ''); assert.ok(!W.PRiSM_dfit_test().picks.closure); assert.strictEqual(v('closure'), 7003, 'the automatic value again');
    enter(app, 'isip', '7650'); assert.strictEqual(W.PRiSM_dfit_test().picks.isip.value, 7650); enter(app, 'isip', ''); assert.ok(!W.PRiSM_dfit_test().picks.isip); assert.strictEqual(v('isip'), 7599);
    await settle(app, W.PRiSM_analyse(app.toWin({ stay: true }))); assert.ok(!el(app, 'prism_analyse_btn').classList.contains('wts-b--main'));
    enter(app, 'hf', '60'); assert.strictEqual(W.PRiSM_dfit_test().inputs.rock.hf, 60);
    assert.strictEqual(W.PRiSM_modeExt.dfit.runState().why, 'Fracture height h_f 50 to 60'); assert.ok(el(app, 'prism_analyse_btn').classList.contains('wts-b--main')); assert.ok(app.document.querySelector('#prism_dfit_rail .wts-old'), 'the results are grey');
    await settle(app, W.PRiSM_analyse(app.toWin({ stay: true }))); assert.strictEqual(W.PRiSM_modeExt.dfit.runState().why, '');
    enter(app, 'ep', '4'); assert.strictEqual(W.PRiSM_dfit_test().inputs.rock.Ep, 4e6, 'typed in million psi, kept in psi');
  } },
  { name: 'PF4 closure table: every pick once under its family with the pressure of the engine, a tick only for a voting pick; the words of the report stay', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win; await dfit(app, 'reference'); W.PRiSM_showView(3, 'dfit-closure'); app.flush(200); const run = W.PRiSM_state._dfitRun;
    const rows = Array.from(el(app, 'prism_dfit_picks_tbl').querySelectorAll('tbody tr')); let fam = null; const got = [];
    rows.forEach((r) => { if (r.className === 'is-fam') fam = txt(r).slice(0, 2); else got.push([fam, r.querySelector('button').getAttribute('data-dfit-arg'), +r.cells[1].textContent.replace(',', ''), r.cells[3].textContent === '✓'].join()); });
    assert.deepStrictEqual(got.sort(), Array.from(run.picks).map((p) => [p.family, p.method, Math.round(p.p), !!p.vote].join()).sort());
    assert.includes(txt(el(app, 'prism_dfit_panel_board')), 'Closure 7,003 psia'); assert.includes(txt(el(app, 'prism_dfit_panel_board')), '0.700 psi/ft · 13.47 ppg');
    const R = {}; Array.from(W.PRiSM_dfit_ui.railRows()).forEach((r) => { R[r[0]] = r[1]; });
    assert.strictEqual(R.ISIP, '7,599 ± 2 psia'); assert.strictEqual(R.Closure, '7,003 psia (high)'); assert.strictEqual(R['Closure gradient'], '0.700 psi/ft (13.47 ppg)'); assert.strictEqual(R['Triage / grade'], 'amber / B (provisional)');
    // Picks off: the marks of the methods go, the closure stays
    const P = W.PRiSM_modeExt.dfit.plotsTab.ticks[0]; assert.strictEqual(P.get(), true); app.click('prism_plot_picks'); assert.strictEqual(P.get(), false); assert.strictEqual(el(app, 'prism_plot_picks').getAttribute('aria-pressed'), 'false'); app.click('prism_plot_picks');
  } },
  { name: 'PF5 triage: what needs a look stands open, the rest in folds, together all checks', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win; await dfit(app, 'reference'); W.PRiSM_showView(1, 'dfit-triage'); app.flush(200); const all = Array.from(W.PRiSM_state._dfitRun.triage.checks);
    const n = (id) => (el(app, id) ? el(app, id).querySelectorAll('tbody tr').length : 0), k = (l) => all.filter((c) => l.includes(c.level)).length;
    assert.strictEqual(n('prism_dfit_triage_tbl'), k(['warn', 'fail'])); assert.strictEqual(n('prism_dfit_triage_ok'), k(['pass'])); assert.strictEqual(n('prism_dfit_triage_na'), k(['na'])); assert.strictEqual(all.length, 21);
    assert.strictEqual(app.document.querySelector('[data-dfit-fold=passed] .wts-fold-b').getAttribute('aria-expanded'), 'false'); assert.strictEqual(app.document.querySelector('[data-dfit-fold=passed] .wts-fold-t').textContent, k(['pass']) + ' passed');
  } },
  { name: 'PF6 leak-off model: after Fit "What this test can tell" opens and says which parameters are determined (it never did before 6.4)', wp: WP, integration: true, timeoutMs: 240000, async run(app, assert) {
    const W = app.win; await dfit(app, 'reference'); W.PRiSM_showView(4, 'dfit-leakoff'); app.flush(200);
    assert.strictEqual(tab(app, 4, 'dfit-tell').getAttribute('aria-disabled'), 'true'); app.click('prism_dfit_lk_fit'); assert.ok(await until(app, () => el(app, 'prism_dfit_lk_fit_tbl')), 'fitted');
    assert.strictEqual(tab(app, 4, 'dfit-tell').getAttribute('aria-disabled'), 'false'); app.click(tab(app, 4, 'dfit-tell')); app.flush(200); assert.strictEqual(view(app), '4:dfit-tell');
    assert.ok(el(app, 'prism_dfit_tell_tbl').querySelectorAll('tbody tr').length >= 2);
    // Falloff only holds the toughness and p_r: nothing of it is determined (the known records of PN13); Full record says what is
    assert.ok(/not tested/.test(txt(el(app, 'prism_dfit_tell_tbl'))) && !/determined/.test(txt(el(app, 'prism_dfit_tell_tbl')))); W.PRiSM_showView(4, 'dfit-leakoff'); app.flush(200); const was = W.PRiSM_dfit_test().lk; app.select('prism_dfit_lk_preset', 'full'); app.click('prism_dfit_lk_fit'); assert.ok(await until(app, () => W.PRiSM_dfit_test().lk !== was)); W.PRiSM_showView(4, 'dfit-tell'); app.flush(200); assert.ok(/determined/.test(txt(el(app, 'prism_dfit_tell_tbl'))));
    const st = JSON.parse(JSON.stringify(W.PRiSM_dfit_test().lk.fit)); assert.ok(!('sloppy' in st) && !('design' in st), 'the test keeps the short form only');
  } },
  { name: 'PF7 examples of a DFIT in the menu of Load & check; the string table writes back in place; the typed rate table is not on the page of a DFIT', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win; await dfit(app); const X = W.PRiSM_modeExt.dfit, R = Array.from(X.examples()); assert.strictEqual(R.length, W.PRiSM_dfit_ui.demos.length);
    R[0].run(); assert.ok(await until(app, () => W.PRiSM_dfit_results() && W.PRiSM_modeExt.dfit.runState().done && /complete/.test(W.PRiSM_dfit_ui.statusText()))); assert.strictEqual(view(app), '1:dfit-data', 'an example stays on the data');
    assert.strictEqual(el(app, 'prism_mrate_card').getAttribute('data-wts-view'), '-');
    W.PRiSM_showView(1, 'dfit-well'); app.flush(200); const e = el(app, 'prism_dfit_str_0_bot'); app.input(e, '9500'); app.change(e, '9500'); app.flush(100);
    assert.strictEqual(W.PRiSM_dfit_test().inputs.strings[0].botMd, 9500); assert.strictEqual(el(app, 'prism_dfit_str_0_bot'), e, 'the same field, so the focus stays');
    app.input(e, '-5'); app.change(e, '-5'); app.flush(100); assert.strictEqual(e.value, '9500', 'refused: the old value is back');
  } },
  { name: 'PF8 rate only: the summary names q_i, D_i, b and EUR, no kh and no skin, also when the file has pressures; the rates are fitted (qi 1,000, D 0.002)', wp: WP, integration: true, timeoutMs: 240000, async run(app, assert) {
    for (const p of [false, true]) {
      await decline(app, { p }); const W = app.win, f = W.PRiSM_getLastFit(), t = txt(el(app, 'prism_rail_results'));
      assert.strictEqual(f.kind, 'rate', 'pressures ' + p); assert.near(f.params.qi, 1000, 1, 'qi ' + p); assert.near(f.params.Di, 0.002, 2e-5, 'Di ' + p);
      ['qi', 'Di', 'EUR'].forEach((k) => assert.includes(t, k)); assert.ok(!/kh|Skin/.test(t), t);
      W.PRiSM_showView(4, 'forecast'); app.flush(200); assert.includes(txt(el(app, 'prism_dca_out')), 'EUR'); assert.ok(el(app, 'prism_dca_canvas'), 'the forecast is drawn');
      app.input('prism_dca_qab', '50'); app.change('prism_dca_qab', '50'); app.flush(100); assert.strictEqual(+el(app, 'prism_strip_qab').value, 50, 'the strip follows'); app.input('prism_dca_qab', ''); app.change('prism_dca_qab', ''); app.flush(100);
    }
  } },
  { name: 'PF9 material balance: Example table, then Run works (it did nothing before 6.4); each fluid shows its own fields and keeps the others', wp: WP, async run(app, assert) {
    app.openPRiSM(); const h = app.document.createElement('div'); app.document.body.appendChild(h); app.win.PRiSM_renderMatbalTool(h); const q = (k) => h.querySelector('[data-mb="' + k + '"]'), act = (a) => app.click(h.querySelector('[data-mb-act="' + a + '"]'));
    act('sample'); act('run'); assert.ok(/N = [\d.,]+ MMSTB/.test(txt(q('res'))), txt(q('res')).slice(0, 80));
    const shown = (k) => q(k).closest('.prism-mb-l').style.display !== 'none'; assert.ok(shown('Boi') && !shown('zi') && !shown('aq_k_md'));
    app.input(q('Boi'), '1.4'); q('fluid').value = 'gas'; app.change(q('fluid'), 'gas'); assert.ok(!shown('Boi') && shown('zi')); assert.strictEqual(q('Boi').value, '1.4');
    q('aqModel').value = 'fetkovich'; app.change(q('aqModel'), 'fetkovich'); assert.ok(shown('aq_k_md'));
  } },
  { name: 'PF10 a changed field marks the answer beside it old until its button is pressed: deliverability, material balance, sandbox; the known inflow curve', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, old = (e) => e.classList.contains('wts-old') + '|' + txt(e.querySelector('.prism-oldline'));
    // the example: J 0.7656 STB/d/psi, pb 2,383.3 psia, qmax 2,404.6 STB/d (as in the help and in wp15-gas); the curve starts at p̄r and the test point lies on it
    app.openPRiSM(); app.gotoTab(1); app.click('prism_data_demo'); app.flush(800); W.PRiSM_showView(3, 'gas'); app.flush(200); app.click('prism_dl_run'); app.flush(200);
    const out = el(app, 'prism_dl_out'); assert.includes(txt(out), '0.7656 STB/d/psi'); assert.includes(txt(out), '2404.6 STB/d'); assert.strictEqual(old(out), 'false|');
    const ax = el(app, 'prism_dl_canvas')._prismAxes; assert.strictEqual(ax.plotKey, 'deliverability'); assert.ok(ax.scaleX.max > 2404.6 && ax.scaleY.max >= 4200 && ax.scaleY.min === 0);
    assert.strictEqual(el(app, 'prism_dl_table').querySelectorAll('tbody tr').length, 11); assert.ok(el(app, 'prism_dl_pr').getAttribute('data-wts-entry'));
    app.input('prism_dl_fe', '0.8'); assert.strictEqual(old(out), 'true|An input changed. Press Compute IPR again.'); app.click('prism_dl_run'); app.flush(200); assert.strictEqual(old(el(app, 'prism_dl_out')), 'false|'); assert.ok(txt(el(app, 'prism_dl_out')).indexOf('0.8 (entered') !== -1 || /0\.8 \(/.test(txt(el(app, 'prism_dl_out'))));
    await decline(app); W.PRiSM_showView(3, 'mb'); app.flush(200); const press = (t) => { app.findAll('#prism_main [data-mb-act]').filter((b) => txt(b) === t)[0].click(); app.flush(200); };
    press('Example table'); press('Run'); const res = () => app.document.querySelector('#prism_main [data-mb=res]'); assert.includes(txt(res()), '299.32 MMSTB'); app.input('prism_mb_Boi', '1.32'); assert.strictEqual(old(res()), 'true|An input changed. Press Run again.'); press('Run'); assert.strictEqual(old(res()), 'false|');
    await dfit(app, 'reference'); W.PRiSM_showView(4, 'dfit-leakoff'); app.flush(200); app.click('prism_dfit_lk_sim'); app.flush(300); const lk = () => el(app, 'prism_dfit_lk_out'); assert.strictEqual(old(lk()), 'false|');
    app.input('prism_dfit_sb_V', '30'); assert.strictEqual(old(lk()), 'true|An input changed. Press Simulate again.'); app.click('prism_dfit_lk_sim'); app.flush(300); assert.strictEqual(old(lk()), 'false|'); assert.includes(txt(lk()), 'Leaked volume (bbl)29.79');      // 30.00 until the sandbox took the rock, the closure and the storage of the test
  } },
  { name: 'PF11 the drawer of a DFIT: five tools, the search finds the others and the small tabs under their DFIT names', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    await dfit(app); app.win.PRiSM_openTools(); app.flush(100); const vis = () => app.findAll('#prism_tools_list [data-tool]').filter((b) => b.style.display !== 'none');
    assert.strictEqual(vis().map((b) => b.getAttribute('data-tool')).sort().join(' '), 'dfit-designer dfit-notes dfit-replay dfit-sandbox pvt');
    const find = (q) => { const s = el(app, 'prism_tools_search'); s.value = q; s.oninput(); return vis().map((b) => txt(b)); };
    assert.ok(find('tide').length >= 1, 'a tool that has no place in a DFIT is still found'); assert.ok(find('crop').some((t) => /① Data & events ▸ Trim/.test(t)), find('crop').join(' / ')); assert.strictEqual(find('zzz').length, 0);
    find('design'); app.findAll('#prism_tools_list [data-tool=dfit-designer]')[0].click(); app.flush(100); assert.strictEqual(el(app, 'prism_tools_drawer').getAttribute('data-help'), 'dfit-designer');
  } },
  { name: 'PF12 the title line of a DFIT speaks of the DFIT: a fit of rate data before it does not make its result old; labels of the designer keep small Greek letters', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    await decline(app); const chip = () => txt(app.document.getElementById('pgStaleChip')), st = () => app.win.WTS_ui && app.win.PRiSM_getLastFit().stale;
    await dfit(app, 'reference'); app.hook.nav && app.flush(200); assert.strictEqual(st(), true, 'the decline fit belongs to other data'); app.win.dispatchEvent(new app.win.Event('prism:model-changed')); app.flush(200); assert.strictEqual(chip(), '');
    enter(app, 'closure', '6900'); app.win.PRiSM_showView(3, 'dfit-closure'); app.flush(200); assert.match(txt(el(app, 'prism_dfit_rail_t')), /Closure psia6,900 ?by hand/);
    app.win.PRiSM_openTools('dfit-designer'); app.flush(100); assert.ok(app.find('.prism-dfit-dr label[for=prism_dfit_dr_mu10]'), 'the class that keeps μ small'); app.click('prism_tools_close');
  } },
  { name: 'PF13 ISIP plot: the legend covers no word of the ISIP lines; a plot without such words keeps it at the top right', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, cover = (cv) => { const b = cv._prismLegendBox, w = (cv._log || []).filter((e) => e.op === 'fillText' && /^(lp|sd|wh|g|bleed|tangent) [\d,]+$/.test(String(e.args[0]))).map((e) => [String(e.args[0]), e.args[1], e.args[2]]);
      return { b: b, n: w.length, under: w.filter((x) => x[2] > b.y && x[2] - 12 < b.y + b.h && x[1] > b.x && x[1] - 6.5 * x[0].length < b.x + b.w).map((x) => x[0]) }; };
    await dfit(app, 'reference'); W.PRiSM_showView(2, 'dfit-isip'); app.flush(300);
    const d = W.PRiSM_buildPlotData('dfitIsip'); assert.ok(d && d.data && d.data.hlines.length >= 4, 'four ways to the ISIP');
    [[760, 620], [420, 340], [340, 260]].forEach((z) => { const cv = app.document.createElement('canvas'); cv.width = z[0]; cv.height = z[1]; cv.style.width = z[0] + 'px'; cv.style.height = z[1] + 'px'; app.document.body.appendChild(cv);
      assert.ok(W.PRiSM_plot_dfitDual(cv, d.data, d.opts)); const c = cover(cv); assert.ok(c.n >= 4, z + ': ' + c.n + ' words'); assert.deepStrictEqual(c.under, [], z + ' ' + JSON.stringify(c.b));
      const e = app.document.createElement('canvas'); e.width = z[0]; e.height = z[1]; app.document.body.appendChild(e); W.PRiSM_plot_dfitDual(e, Object.assign({}, d.data, { hlines: [] }), d.opts); const a = e._prismAxes.plot, b = e._prismLegendBox;
      assert.ok(b.x > a.x + a.w / 2 && b.y < a.y + a.h / 2, 'without words at the top right as always ' + JSON.stringify(b)); });
  } },
  { name: 'PF14 the menu Example over work of one\'s own: a DFIT with a closure set by hand asks in the button, a press elsewhere takes the question back, the second press loads the row picked, Undo brings record and closure back; an untouched example asks nothing', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, ex = () => el(app, 'prism_data_demo'), T = () => W.PRiSM_dfit_test(), pc = () => (T().picks.closure || {}).source || '';
    const row = (re) => { app.click(ex()); app.flush(50); const b = app.findAll('.wts-p button').filter((x) => x.getClientRects().length && re.test(txt(x))).pop(); assert.ok(b, 'row ' + re); app.click(b); app.flush(50); };
    await dfit(app, 'reference'); W.PRiSM_showView(1, 'dfit-data'); app.flush(100); const was = txt(ex()), h0 = W.PRiSM_datasetHash(W.PRiSM_dataset);
    const names = (() => { app.click(ex()); app.flush(50); const l = app.findAll('.wts-p button').filter((x) => x.getClientRects().length).map(txt); app.click(ex()); app.flush(50); return l; })(); assert.ok(names.length >= 4, names.join(' | '));
    const other = new RegExp('^' + names.filter((n) => !/reference/i.test(n))[1].replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
    // an example nobody touched goes without a question
    row(other); await until(app, () => W.PRiSM_datasetHash(W.PRiSM_dataset) !== h0); const h1 = W.PRiSM_datasetHash(W.PRiSM_dataset); assert.notStrictEqual(h1, h0); assert.strictEqual(txt(ex()), was); app.flush(3000);
    // a closure set by hand is work
    await dfit(app, 'reference'); W.PRiSM_showView(1, 'dfit-data'); app.flush(100); enter(app, 'closure', '6900'); app.flush(500); assert.strictEqual(pc(), 'user'); assert.strictEqual(W.PRiSM_datasetHash(W.PRiSM_dataset), h0);
    row(other); assert.match(txt(ex()), /^Press again to replace this record/); assert.strictEqual(W.PRiSM_datasetHash(W.PRiSM_dataset), h0, 'nothing is done yet');
    app.document.body.dispatchEvent(new W.Event('pointerdown', { bubbles: true })); app.flush(20); assert.strictEqual(txt(ex()), was, 'taken back');
    row(other); app.click(ex()); app.flush(300); assert.strictEqual(W.PRiSM_datasetHash(W.PRiSM_dataset), h1, 'the row picked'); assert.strictEqual(txt(ex()), was); assert.notStrictEqual(pc(), 'user');
    const u = app.find('.wts-msg button'); assert.ok(u, 'a message with Undo: ' + txt(app.find('.wts-msg'))); app.click(u); app.flush(1500);
    assert.strictEqual(W.PRiSM_datasetHash(W.PRiSM_dataset), h0, 'the record is back'); assert.strictEqual(pc(), 'user', 'with the closure set by hand'); assert.strictEqual(T().picks.closure.p, 6900);
    const D = W.PRiSM_dfit_test(); assert.strictEqual(D.dsRef.id, 'reference', 'the test belongs to that record again'); assert.match(D.log[D.log.length - 1].reason, /^Undo: this record/);
    // the run of the example that was still going on ends without a word and leaves its results nowhere
    for (let i = 0; i < 300; i++) { app.flush(20); await new Promise((r) => setImmediate(r)); }
    assert.strictEqual(W.PRiSM_dfit_test().picks.closure.p, 6900); assert.doesNotMatch(txt(el(app, 'prism_dfit_status')), /complete|Cancelled/); assert.doesNotMatch(txt(app.find('.wts-msg')), /Cancelled/);
    const run = W.PRiSM_state._dfitRun; assert.ok(!run || Math.round(run.closure && (run.closure.p || run.closure.value || 6900)) !== 0); assert.strictEqual(W.PRiSM_canRedo(), true);
    W.PRiSM_redo(); app.flush(500); assert.strictEqual(W.PRiSM_datasetHash(W.PRiSM_dataset), h1); assert.ok(!T().picks.closure); W.PRiSM_undo(); app.flush(500); assert.strictEqual(W.PRiSM_datasetHash(W.PRiSM_dataset), h0); assert.strictEqual(T().picks.closure.p, 6900);
  } },
  { name: 'PF15 the menu Example with rate data: a table of one\'s own is asked for and comes back with Undo, also after the choice that leaves this kind of data; the example of a decline asks nothing', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, ex = () => el(app, 'prism_data_demo'), n = () => W.PRiSM_dataset.t.length;
    const row = (re) => { app.click(ex()); app.flush(50); const b = app.findAll('.wts-p button').filter((x) => x.getClientRects().length && re.test(txt(x))).pop(); assert.ok(b, 'row ' + re); app.click(b); app.flush(50); };
    await decline(app, { p: true }); W.PRiSM_showView(1, 'load'); app.flush(100); const was = txt(ex()), own = n(); assert.strictEqual(own, 40);
    row(/^Drawdown/); assert.match(txt(ex()), /^Press again to replace this record/); assert.strictEqual(n(), own); assert.strictEqual(W.PRiSM.mode, 'decline');
    app.click(ex()); app.flush(500); assert.strictEqual(W.PRiSM.mode, 'transient', 'the drawdown opens as a pressure test'); assert.strictEqual(W.PRiSM_dataset.source, 'sample');
    app.click(app.find('.wts-msg button')); app.flush(1500); assert.strictEqual(n(), own); assert.strictEqual(W.PRiSM.mode, 'decline', 'back with its kind of data');
    W.PRiSM_showView(1, 'load'); app.flush(100); row(/^Decline of one year/); app.click(ex()); app.flush(500); assert.strictEqual(n(), 13); assert.strictEqual(txt(ex()), was);
    row(/^Drawdown/); app.flush(500); assert.strictEqual(W.PRiSM.mode, 'transient', 'an example goes without a question');
  } },
  { name: 'PF16 Structural spread: the job of the page works out what the engine works out in one go, the ranges stand under the match, the bar says where it is; Cancel leaves the match before', wp: WP, integration: true, timeoutMs: 180000, async run(app, assert) {
    const W = app.win; await dfit(app, 'reference'); W.PRiSM_showView(4, 'dfit-leakoff'); app.flush(200); app.click('prism_dfit_lk_fit'); await until(app, () => el(app, 'prism_dfit_lk_fit_tbl')); const at = JSON.stringify(W.PRiSM_dfit_test().lk.fit.params);
    const said = {}; app.click('prism_dfit_lk_struct'); await until(app, () => { const m = /^Structural spread… (\d+) %/.exec(txt(el(app, 'prism_status'))); if (m) said[m[1]] = 1; return el(app, 'prism_dfit_lk_struct_tbl'); }); assert.ok(Object.keys(said).length >= 1, 'the bar speaks'); assert.doesNotMatch(txt(el(app, 'prism_status')), /Structural/);
    const T = W.PRiSM_dfit_test(), S = T.lk.fit.groups.structural, P = W.PRiSM_state._dfitRun.prep, t0 = T.lk.cfg.schedule[0].t; assert.strictEqual(JSON.stringify(T.lk.fit.params), at, 'the match is the same'); assert.ok(S && S.n >= 1 && S.n <= 6);
    // the engine in one go, on the same record and the same set-up (the record begins at the clock of the schedule)
    const tt = [], pp = [], end = T.lk.cfg.tEnd, last = P.t.filter((x, k) => isFinite(P.pw[k]) && P.pw[k] !== null).pop(); for (let i = 0; i < P.t.length; i++) if (typeof P.t[i] === 'number' && typeof P.pw[i] === 'number' && isFinite(P.pw[i])) { tt.push(P.t[i] - (last - end)); pp.push(P.pw[i]); }
    const one = W.PRiSM_dfit_lkFit(app.toWin({ t: tt, p: pp }), T.lk.cfg, 'falloff', app.toWin({ seed: 1, structural: true })); assert.ok(one.ok && typeof t0 === 'number'); ['sigmaC', 'pr', 'k', 'CLeq'].forEach((k) => [0, 1].forEach((j) => assert.rel(S[k][j], one.structural[k][j], 1e-6, k + ' ' + j))); assert.strictEqual(S.n, one.structural.n);
    const tb = txt(el(app, 'prism_dfit_lk_struct_tbl')); assert.match(tb, /[1-6] of 6 laws/); assert.doesNotMatch(tb, /—/, tb); assert.ok(S.sigmaC[0] <= T.lk.fit.params.sigmaC + 1 && S.sigmaC[1] >= T.lk.fit.params.sigmaC - 1);
    app.click('prism_dfit_lk_struct'); app.flush(1); app.click('prism_dfit_lk_cancel'); for (let i = 0; i < 40; i++) { app.flush(20); await new Promise((r) => setImmediate(r)); } assert.strictEqual(JSON.stringify(W.PRiSM_dfit_test().lk.fit.params), at);
  } },
  { name: 'PF17 report of a DFIT: Leak-off type in words with whole sentences, and Leak-off model with its values, ranges, preset and the warning of its card, each only while its box is ticked; no model before a match', wp: WP, integration: true, timeoutMs: 180000, async run(app, assert) {
    const W = app.win; await dfit(app, 'pdl'); const sec = (id) => Array.from(W.PRiSM_dfit_ui.sections).filter((f) => f._prismId === id)[0](), flat = (s) => JSON.stringify(s.blocks);
    const c = sec('dfit-classify'); assert.ok(c, 'the part that never came until 6.4'); assert.match(flat(c), /"Type","pressure-dependent leak-off \(pdl\) \(provisional/); const n = Array.from(c.blocks).filter((b) => b.kind === 'notes')[0].items; assert.ok(n.length >= 3); Array.from(n).forEach((x) => assert.match(x, /[.)]$/, 'whole: ' + x));
    W.PRiSM_showView(3, 'dfit-type'); app.flush(200); assert.match(txt(el(app, 'prism_panel_2_dfit-classify')), /Type ?pressure-dependent leak-off \(pdl\) \(provisional\)/);
    assert.strictEqual(sec('dfit-lk'), null, 'no match yet'); W.PRiSM_showView(4, 'dfit-leakoff'); app.flush(200); app.click('prism_dfit_lk_fit'); await until(app, () => el(app, 'prism_dfit_lk_fit_tbl')); const m = sec('dfit-lk'), f = W.PRiSM_dfit_test().lk.fit;
    assert.match(flat(m), /"Preset","Falloff only"/); assert.match(flat(m), /"Permeability k \(md\)"/); assert.match(flat(m), /"Closure stress \(psia\)"/); assert.includes(flat(m), Number(f.params.sigmaC.toPrecision(4)).toLocaleString('en-US')); assert.match(flat(m), / to /);
    const warn = Array.from(m.blocks).filter((b) => b.kind === 'verdict').map((b) => b.text); assert.strictEqual(warn.length, 1); assert.match(warn[0], /^This match does not test the closure/); const card = txt(el(app, 'prism_tab_6') && el(app, 'prism_stepview')); assert.includes(card, warn[0], 'the words of the card'); assert.match(card, /Permeability k \(md\)/);
    const rep = () => String(W.PRiSM_buildReportHTML(app.toWin({}))).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), full = rep(); assert.match(full, /Leak-off type Type pressure-dependent leak-off \(pdl\)/); assert.match(full, /Leak-off model Preset Falloff only/);
    const d = W.PRiSM_state.dfit; d.report = d.report || app.toWin({}); d.report.groups = app.toWin(Object.assign({}, d.report.groups, { 'dfit-lk': false, 'dfit-classify': false })); const less = rep(); assert.doesNotMatch(less, /Leak-off model Preset/); assert.doesNotMatch(less, /Leak-off type Type/);
  } },
  { name: 'PF18 rate data without pressures: the picture of the record has no pressure axis, and with pressures it has one; a value that rounds up to a thousand is written 1,000', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, words = () => { const c = app.document.createElement('canvas'); c.width = 480; c.height = 240; app.document.body.appendChild(c); assert.ok(el(app, 'prism_record_canvas'), 'the chart of What was read'); W.PRiSM_recordChart(c, 480, 240); return (c._log || []).filter((e) => e.op === 'fillText').map((e) => String(e.args[0])); };
    const f = await decline(app); W.PRiSM_showView(1, 'load'); app.flush(200); const a = words(); assert.ok(a.some((t) => /^q \(STB\/d\)/.test(t)), a.join(' ')); assert.ok(!a.some((t) => /psia/.test(t)), 'no pressure axis: ' + a.join(' ')); assert.ok(!a.includes('2') || !a.includes('0.5'), a.join(' '));
    assert.ok(Math.round(W.PRiSM_state.lastFit.params.qi) === 1000 && W.PRiSM_state.lastFit.params.qi !== 1000 && f, String(W.PRiSM_state.lastFit.params.qi)); const r = txt(el(app, 'prism_rail')); assert.match(r, /1,000/); assert.doesNotMatch(r, /\de[+-]?3/, r);
    await decline(app, { p: true }); W.PRiSM_showView(1, 'load'); app.flush(200); assert.ok(words().some((t) => /^p \(psia\)/.test(t)));
  } },
  { name: 'PF19 a record of one\'s own on a fresh page is analysed at once (it was refused: "belong to another dataset", without a way out); after an example its set-up goes where nobody changed it, typed values stay; a test that holds work keeps its record and shows the way out', wp: WP, integration: true, timeoutMs: 180000, async run(app, assert) {
    const W = app.win, T = () => W.PRiSM_dfit_test(), say = () => txt(el(app, 'prism_status')) + ' ' + txt(app.find('.wts-msg')), h = () => W.PRiSM_datasetHash(W.PRiSM_dataset);
    app.openPRiSM(); app.flush(300); assert.strictEqual(W.PRiSM_dataset.source, 'sample'); const text = own(app);
    app.select('prism_testtype', 'dfit'); app.flush(400); enter(app, 'datum', '9500'); paste(app, text); assert.strictEqual(T().inputs.datumTvd, 9500);
    app.click('prism_analyse_btn'); await until(app, () => /Done|complete/.test(say()) || /belong/.test(say())); assert.doesNotMatch(say(), /belong/); assert.strictEqual(view(app), '3:dfit-closure'); assert.near(+el(app, 'prism_strip_closure').value, 6500, 60, 'closure of the record'); assert.strictEqual(W.PRiSM_state.dfit.tests.length, 1);
    // an example, one value of its set-up changed, then the own record: the test takes it, the changed value stays, the rest of the example goes
    const A = T().id; W.PRiSM_showView(1, 'dfit-tests'); app.flush(200); app.click('prism_dfit_test_add'); app.flush(300); assert.notStrictEqual(T().id, A, 'a second test');
    W.PRiSM_dfit_ui.loadDemo('reference'); app.flush(300); await settle(app, W.PRiSM_analyse(app.toWin({ stay: true }))); assert.strictEqual(T().inputs.rock.hf, 50); assert.strictEqual(T().inputs.datumTvd, 10000); enter(app, 'hf', '61'); await settle(app, W.PRiSM_analyse(app.toWin({ stay: true })));
    paste(app, text); assert.strictEqual(T().dsRef.kind, 'data-tab'); assert.strictEqual(txt(el(app, 'prism_status')), '', '"Done" was said of the example'); assert.strictEqual(T().inputs.rock.hf, 61, 'typed: stays'); assert.strictEqual(T().inputs.datumTvd, null, 'of the example: gone'); assert.strictEqual(Array.from(T().inputs.strings).length, 0); assert.match(say(), /set-up of the example/); const L = T().log.map((l) => l.reason).join(' | '); assert.match(L, /A record of the user in place of the example reference/);
    await settle(app, W.PRiSM_analyse(app.toWin({ stay: true }))); assert.doesNotMatch(say(), /belong/); assert.near(+el(app, 'prism_strip_closure').value, 6500, 60);
    // work: a closure set by hand. Another record does not take it away, Analyse says why and shows the button
    enter(app, 'closure', '6450'); assert.strictEqual(T().picks.closure.p, 6450); const was = T().dsRef.hash, rows = text.split('\n'); paste(app, rows.slice(0, rows.length - 25).join('\n')); assert.strictEqual(T().dsRef.hash, was); assert.strictEqual(T().picks.closure.p, 6450);
    app.click('prism_analyse_btn'); app.flush(300); assert.match(say(), /belong to another dataset/); assert.strictEqual(view(app), '1:dfit-tests'); app.click('prism_dfit_rebind'); app.flush(500); assert.notStrictEqual(T().dsRef.hash, was); await settle(app, W.PRiSM_analyse(app.toWin({ stay: true }))); assert.doesNotMatch(say(), /belong/); assert.strictEqual(+el(app, 'prism_strip_closure').value, 6450);
  } },
  { name: 'PF20 a closure set by hand is the closure of the report, its key line, the exports and the pages that take the gradient; the one of the rules stands beside it, and whose ranges the uncertainty gives is said', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, U = W.PRiSM_dfit_ui, T = () => W.PRiSM_dfit_test(), run = () => W.PRiSM_state._dfitRun, again = () => settle(app, W.PRiSM_analyse(app.toWin({ stay: true })));
    app.openPRiSM(); W.PRiSM.setMode('dfit'); app.flush(100); U.loadDemo('reference'); app.flush(300); await again(); const D = 10000, isip = run().isip.value, plain = W.PRiSM_reportText();
    assert.match(plain, /^Closure: 7,003 psia \(high\)$/m); assert.match(plain, /^✓ Closure 7,003 psia \(single, high\)\.$/m); assert.doesNotMatch(plain, /by hand/); assert.rel(W.WTS_state.dfit.closureGrad, 0.7003, 1e-3); assert.ok(!('hand' in W.WTS_state.dfit.closure) && !('closureHand' in W.WTS_state.dfit.tests[0]), 'the stored record is the one of before');
    enter(app, 'closure', '6900'); await again(); const t = W.PRiSM_reportText(), pn = Math.round(isip - 6900).toLocaleString('en-US'), S = '6,900 psia, set by hand (rules: 7,003 psia, high)';
    ['Closure: ' + S, 'Closure gradient: 0.690 psi/ft (13.27 ppg)', 'Net pressure: ' + pn + ' psi', 'Closure, set by hand: 6,900 psia', 'Closure by the rules: 7,003 psia'].forEach((x) => assert.ok(t.split('\n').indexOf(x) >= 0, x));
    assert.includes(t, 'DFIT · closure ' + S + ' · p_i'); assert.includes(t, '⚠ The closure is ' + S); assert.doesNotMatch(t, /✓ Closure|0\.700 psi\/ft/); assert.includes(t, 'These ranges belong to the closure of the rules, not to the one set by hand');
    const h = txt({ textContent: W.PRiSM_buildReportHTML(app.toWin({ plots: false })).replace(/<[^>]*>/g, ' ') }); assert.includes(h, S); assert.ok(run().report.quoted.ok, 'every number of the report is that of the run'); assert.includes(W.PRiSM_reportKeyLine(), S);
    W.PRiSM_showView(4, 'dfit-unc'); app.flush(200); assert.includes(txt(el(app, 'prism_main')), 'These ranges belong to the closure of the rules, not to the one set by hand');
    // the pictures of the PDF have the mark too (the G-function plot had none), and two words never stand on each other
    const at = (k) => Array.from(app.canvasLog(W.PRiSM_renderPlotToCanvas(k, 900, 480), 'fillText')).filter((x) => /^closure |by hand|^7,003$/.test(String(x[0]))).map((x) => [String(x[0]), Math.round(x[2])]);
    ['dfitG', 'dfitStrip'].forEach((k) => { const w = at(k); assert.ok(w.some((x) => x[0] === 'by hand 6,900') && w.some((x) => /7,003/.test(x[0])), k + ' ' + JSON.stringify(w)); const h1 = w.filter((x) => /by hand/.test(x[0])).pop()[1], h2 = w.filter((x) => /7,003/.test(x[0])).pop()[1]; assert.ok(Math.abs(h1 - h2) >= 12, k + ': one line each ' + JSON.stringify(w)); });
    // the pages that take it: Well Performance (injector), Well Integrity, Compare wells
    const G = W.WTS_state.dfit; assert.rel(G.closureGrad, 6900 / D, 1e-9); assert.strictEqual(G.closure.hand, 6900); assert.strictEqual(G.labelsCalibrated, false); assert.match(G.labelNote, /^the closure is set by hand; /); assert.rel(W.WTS_wp_inj.fracFromDfit(9000).p, 0.69 * 9000, 1e-9); assert.rel(G.tests[0].closureGrad, 0.69, 1e-9); assert.strictEqual(G.tests[0].closureLabel, null);
    // the exports: no range of the rules beside a value set by hand
    const x = W.PRiSM_dfit_exportText(run(), app.toWin({})).text; assert.match(x, /# CLOSURE\n# set by hand: 6,900\.0 psia, used for the results below; by the rules:\n# single 7,002\.\d psia \(high\)/); const f = W.PRiSM_dfit_fracSheet(run()), row = (n, g) => Array.from(f.rows).map((r) => Array.from(r)).filter((r) => r[0] === n && (g === undefined || r[1] === g))[0];
    assert.deepEqual(row('Closure stress').slice(1, 5), [null, null, 6900, null]); assert.near(row('Net pressure')[3], isip - 6900, 0.6); assert.strictEqual(row('Net pressure')[2], null); assert.ok(row('p_i')[2] !== null, 'the range of p_i does not hang on it');
    // as F2 it votes: the ranges of that family are its own
    W.PRiSM_dfit_setPick('closure', app.toWin({ mode: 'user', family: 'F2', method: 'user', p: 6900 }), app.toWin({ source: 'user', reason: 'test' })); app.flush(200); await again(); const v = W.PRiSM_reportText(); assert.match(v, /^Closure: 6,900 psia, set by hand as F2 \(rules with this value: 6,\d{3}–7,\d{3} psia, \w+, provisional\)$/m); assert.includes(v, 'Family F2 is the closure set by hand.'); assert.doesNotMatch(v, /These ranges belong/);
    // and back
    enter(app, 'closure', ''); await again(); assert.strictEqual(run().closureHand, undefined); assert.match(W.PRiSM_reportText(), /^Closure: 7,003 psia \(high\)$/m); assert.rel(W.WTS_state.dfit.closureGrad, 0.7003, 1e-3);
  } },
  { name: 'PF21 Clear takes ticks, "Done", plots and results of a DFIT off the page with its record; what is kept with the test reads as old and says so, in the report too; Undo shows all of it again. A cleared decline leaves no result either', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, ticks = () => [1, 2, 3, 4].map((n) => txt(el(app, 'prism_step_tick_' + n))).join('|'), rail = () => txt(el(app, 'prism_rail')), said = () => txt(el(app, 'prism_status')), clear = () => { app.click('prism_data_clear'); app.click('prism_data_clear'); app.flush(500); };      // the first press asks
    await dfit(app, 'reference'); const was = [ticks(), rail(), el(app, 'prism_strip_closure').value]; assert.match(was[0], /\|✓\|✓\|✓$/); assert.match(said(), /Done/); assert.strictEqual(was[2], '7003'); assert.doesNotMatch(was[1], /No record/);
    W.PRiSM_showView(1, 'dfit-data'); app.flush(200); clear(); assert.ok(!W.PRiSM_dataset);
    assert.strictEqual(ticks(), '|||'); assert.strictEqual(said(), ''); assert.strictEqual(el(app, 'prism_strip_closure').value, ''); assert.strictEqual(el(app, 'prism_strip_isip').value, ''); assert.match(rail(), /^No record loaded\. These results are kept with test t1\. ?DFIT t1, old/);
    W.PRiSM_showView(3, 'dfit-closure'); app.flush(200); assert.match(txt(el(app, 'prism_dfit_panel_board')), /Load a DFIT first\.$/); assert.ok(W.PRiSM_buildPlotData('dfitG').error || !W.PRiSM_buildPlotData('dfitG').data, 'no plot'); assert.includes(W.PRiSM_reportText(), 'not loaded; these values are kept with test t1');
    W.PRiSM_undo(); app.flush(1200); assert.ok(W.PRiSM_dataset && W.PRiSM_dataset.t.length > 100); assert.strictEqual(ticks(), was[0]); assert.strictEqual(rail(), was[1]); assert.strictEqual(el(app, 'prism_strip_closure').value, '7003');
    // rate data: no q_i, no EUR, no "converged" on step 4 or beside it
    await decline(app); assert.match(rail(), /EUR.*converged/); W.PRiSM_showView(1, 'load'); app.flush(200); clear(); assert.match(rail(), /^No data loaded/); W.PRiSM_showView(4, 'fit'); app.flush(300);
    assert.strictEqual(txt(el(app, 'prism_regress_status')), ''); assert.match(txt(el(app, 'prism_regress_results')), /^Run the regression/); assert.doesNotMatch(txt(el(app, 'prism_dca_out')), /\d{3}/); assert.strictEqual(txt(el(app, 'prism_step_tick_4')), '');
  } },
];
