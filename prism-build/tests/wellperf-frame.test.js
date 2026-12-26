// 6.5 Nodal Analysis on one screen (docs/UI-PLAN.md 4.4): steps, small tabs, the line of values, the answers, the views, the one main button.
// Real engines. Known answers: the Oil example 914 STB/d at bean 32 and 1,139 STB/d at bean 40 (course exercise 1, WC2).
'use strict';

const S = require('./_wellperf-shapes');
const WP = 'V65-C1';
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const P = (A) => A.win.WTS_wellperf_page;
const fire = (A, e, t) => e.dispatchEvent(new A.win.Event(t, { bubbles: true }));
function set(A, id, v) { const e = A.el(id); fire(A, e, 'focusin'); if (e.type === 'checkbox') e.checked = v; else e.value = String(v); if (e.tagName === 'INPUT') fire(A, e, 'input'); fire(A, e, 'change'); A.flush(60); return e; }
function start(ctx, k) { const A = S.sharedApp(ctx); S.resetWellPerf(A); P(A).resetJobs(); P(A).budget(1e9); A.hook.nav('wellperf'); A.flush(60); if (k) example(A, k); return A; }
function example(A, k) { const b = A.find('[data-act="example"][data-ex="' + k + '"]'); A.click(b); A.flush(60); if (P(A).frame().strip && /again/.test(txt(b))) { A.click(b); } A.flush(4000); }
const PALE = 'ml wp_pr,inj wp_gor,inj wp_wc,inj wp_psep,esp wp_psep,gl wp_psep';
const run = async (A) => { for (let i = 0; i < 600 && (i < 3 || P(A).state().job); i++) { A.flush(100); await new Promise((r) => setImmediate(r)); } A.flush(100); };
const answers = (A) => A.findAll('#wp_kpis .wts-a').filter((e) => !/wts-pane-off/.test(e.className)).map((e) => [txt(e.querySelector('.kpi-l')), txt(e.querySelector('.kpi-v'))]);
const cells = (A) => A.findAll('#wp_strip .fg-item').filter((c) => !c.hidden && !/wp-off/.test(c.className));
const STEPS = { 1: 'fluid pvt labmatch emulsion', 2: 'inflow', 3: 'survey strings temp annuli plan', 4: 'natural screen', 5: 'surface corr numerics', 6: 'match tune', 7: 'notes tables pvttab',
  8: 'sens beans tub env fcst torn mat cases wcd wells' };

module.exports = [
  {
    name: 'WF1 eight steps with their small tabs; every id of the page once; each control in one place; the ids of 6.4 are all there',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const A = start(ctx, 'oil'), F = P(A).frame();
      Object.keys(STEPS).forEach((n) => { P(A).goStep(+n); A.flush(30); assert.strictEqual(F.subs[n].P.ids().join(' '), STEPS[n], 'step ' + n); });
      const seen = {}, twice = [];
      A.findAll('#wp_root [id]').forEach((e) => { if (seen[e.id]) twice.push(e.id); seen[e.id] = 1; });
      assert.strictEqual(twice.join(), '');
      const lost = A.findAll('#wp_in .fg-item').filter((e) => !e.closest('[data-wts-pane]')).map((e) => e.innerHTML.slice(0, 60));
      assert.strictEqual(lost.join(' | '), '', 'a field outside of every step');
      ['wp_ftype', 'wp_ipr', 'wp_mode', 'wp_node', 'wp_tq', 'wp_tkind', 'wp_corr_well', 'wp_lift', 'wpt_beans', 'wpv_svar', 'wpv_mtest', 'wp_m_solve', 'wp_notes', 'wplt_flov', 'wpl_T', 'wpt_rate_wh'].forEach((id) => assert.ok(A.el(id), '#' + id));
      ['corr', 'map', 'loading', 'choke', 'traverse'].forEach((k) => assert.ok(A.find('#wp_trtabs [data-tab="' + k + '"]'), 'Profile ' + k));
    },
  },
  {
    name: 'WF2 bean 32 → 40 in the line above the tabs: 914 → 1,139 STB/d, one Enter, from any step',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const A = start(ctx, 'oil');
      assert.strictEqual(answers(A)[0][1], '914 STB/d');
      P(A).goStep(3); A.flush(30);
      assert.ok(A.el('wp_bean').closest('#wp_strip'), 'the bean stands in the line');
      set(A, 'wp_bean', 40);
      assert.strictEqual(answers(A)[0][1], '1,139 STB/d'); assert.strictEqual(P(A).state().M.surface.choke.bean64, 40);
      assert.strictEqual(P(A).frame().step, 3, 'the step stays');
    },
  },
  {
    name: 'WF3 gate: in each of the seven examples every cell of the line that is not pale changes an answer other than Drawdown; a pale cell says why',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const A = start(ctx), dead = [], pale = [];
      ['oil', 'gas', 'hz', 'ml', 'inj', 'esp', 'gl'].forEach((ex) => {
        example(A, ex);
        const n = cells(A).length; assert.ok(n >= 4 && n <= 8, ex + ': ' + n + ' cells');
        cells(A).forEach((c) => {
          const e = c.querySelector('input'), was = e.value;
          if (/is-off/.test(c.className)) { pale.push(ex + ' ' + e.id); assert.ok(c.getAttribute('title'), ex + ' ' + e.id + ' says why it does not count'); return; }
          const a0 = answers(A), v = e.id === 'wp_wc' ? (+was > 50 ? +was - 15 : +was + 15) : (+was || 10) * 1.2;
          set(A, e.id, v); const a1 = answers(A);
          if (!a1.some((x) => { const o = a0.filter((y) => y[0] === x[0])[0]; return x[0] !== 'Drawdown' && (!o || o[1] !== x[1]); })) dead.push(ex + ' ' + e.id + ' ' + was + ' → ' + v);
          set(A, e.id, was);
        });
      });
      assert.strictEqual(dead.join('; '), '', 'cells that move no answer');
      assert.strictEqual(pale.join(), PALE);
    },
  },
  {
    name: 'WF4 the page report is the same from every step and part (headings, rows, tables)',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const A = start(ctx, 'oil'), R = A.win.WTS_reportModel, sig = () => { const m = R.page({ charts: false, series: false }); return JSON.stringify([m.inputs, Object.assign({}, m.data, { exported: '' }), (m.sections || m.results || []).map((s) => s.title)]); };
      A.click(A.find('[data-act="match"]')); A.flush(500);
      const s0 = sig(); assert.ok(s0.length > 3000, 'a report');
      Object.keys(STEPS).forEach((n) => STEPS[n].split(' ').forEach((k) => { P(A).open(+n, k); A.flush(30); const s1 = sig(); if (s1 !== s0) { let i = 0; while (s0[i] === s1[i]) i++; assert.fail(n + ':' + k + ' changes the report: ' + s0.slice(i - 60, i + 120) + ' <> ' + s1.slice(i - 60, i + 120)); } }));
      A.click(A.find('#wp_mview [data-mview="trav"]')); A.flush(30); assert.ok(sig() === s0, 'Traverses');
      A.click(A.find('#wp_mview [data-mview="rank"]'));
    },
  },
  {
    name: 'WF5 a changed input marks the results of a run, the value of before takes the mark off again; another fluid type marks too',
    wp: WP, opts: false,
    async run(_a, assert, ctx) {
      const A = start(ctx, 'oil'), old = (id) => /wts-old/.test(A.el(id).className);
      A.click(A.find('[data-act="match"]')); A.flush(500);
      A.click(A.find('[data-act="sens"]')); await run(A);
      assert.ok(P(A).state().sens, 'the sensitivity ran ');
      assert.ok(!old('wp_matchres'));
      set(A, 'wp_pr', 3200); assert.ok(old('wp_matchres') && /Inputs changed/.test(txt(A.el('wp_matchres'))), 'comparison marked');
      set(A, 'wp_pr', 3000); assert.ok(!old('wp_matchres'), 'the value of before: no mark');
      set(A, 'wp_ftype', 'water'); assert.ok(old('wp_matchres'), 'another fluid marks'); set(A, 'wp_ftype', 'oil');
    },
  },
  {
    name: 'WF6 an impossible value is refused: the value, the model and the answers stay',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const A = start(ctx, 'oil'), a0 = JSON.stringify(answers(A));
      [['wp_bean', 0], ['wp_bean', 300], ['wp_wc', 130], ['wp_wc', -5], ['wp_pr', -20], ['wp_pr', 99999]].forEach(([id, v]) => {
        const e = A.el(id), was = e.value; set(A, id, v);
        assert.strictEqual(JSON.stringify(answers(A)), a0, id + ' ' + v + ' reached the solve');
        assert.strictEqual(A.el(id).value, was, id + ' ' + v + ': the value of before stands');
      });
      const L = P(A).limits(); ['wp_bean', 'wp_wc', 'wp_pr', 'wp_thp', 'wp_psep', 'wp_gor'].forEach((id) => assert.ok(L[id], 'limits of ' + id));
    },
  },
  {
    name: 'WF7 the main button follows the open tab: text and work',
    wp: WP, opts: false,
    async run(_a, assert, ctx) {
      const A = start(ctx, 'oil'), T = {};
      [[5, 'surface', 'Solve'], [6, 'match', 'Compare and QC'], [6, 'tune', 'Tune to the tests'], [7, 'tables', 'Run lift table'], [8, 'sens', 'Run the sensitivity'], [8, 'beans', 'Run the bean schedule'], [8, 'tub', 'Compare the tubing sizes'],
        [8, 'env', 'Run the envelope'], [8, 'fcst', 'Run the forecast'], [8, 'torn', 'Run the tornado'], [8, 'mat', 'Run the matrix'], [8, 'cases', 'Compare the cases'], [8, 'wcd', 'Run the worst case'], [8, 'wells', 'Run all wells'], [4, 'screen', 'Compare the lift rates']].forEach(([n, k, t]) => {
        P(A).open(n, k); A.flush(30); if (txt(A.el('wp_solve')) !== t) T[n + ':' + k] = txt(A.el('wp_solve'));
      });
      assert.deepStrictEqual(T, {});
      P(A).open(8, 'beans'); A.flush(30); set(A, 'wpt_beans', '24 32 40'); A.click(A.el('wp_solve')); await run(A);
      const r = P(A).state().beans; assert.ok(r && r.rows.length === 3, 'three beans solved'); assert.match(txt(A.el('wp_beans')), /645/); assert.match(txt(A.el('wp_beans')), /1,139/);
      set(A, 'wp_mode', 'design'); set(A, 'wp_tq', 700); P(A).open(5, 'surface'); A.flush(30);
      assert.strictEqual(txt(A.el('wp_solve')), 'Solve for 700 STB/d'); assert.ok(/is-off/.test(A.el('wp_bean').closest('.fg-item').className), 'the bean is what is solved for');
      A.click(A.el('wp_solve')); await run(A);
      const use = A.findAll('#wp_designmsg [data-act="adopt"]')[0]; assert.ok(use, 'Use this bean'); A.click(use); A.flush(200);
      const b = P(A).state().M.surface.choke.bean64; assert.ok(b > 24 && b < 32, 'bean ' + b);
      assert.ok(Math.abs(+A.el('wp_bean').value - b) < 0.01, 'the line shows it');
      A.flush(3000); const pg = JSON.parse(A.storage.getItem('wts_page_wellperf') || '{}'), v = JSON.stringify(pg).match(/"wp_bean":\s*(?:\{[^}]*?"v":)?"?([\d.]+)/);
      assert.ok(v && Math.abs(+v[1] - b) < 0.01, 'saved: ' + (v && v[1]));
      set(A, 'wp_mode', 'rate');
    },
  },
  {
    name: 'WF8 an example asks before it takes a changed well, and Undo brings every value and table back',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const A = start(ctx, 'oil'); set(A, 'wp_pr', 3111); set(A, 'wp_bean', 28);
      const m0 = JSON.stringify([P(A).state().M.res, P(A).state().M.well, P(A).state().M.surface, P(A).state().M.tests]), b = A.find('[data-act="example"][data-ex="gas"]');
      A.click(b); A.flush(30); assert.match(txt(b), /Press again/); assert.strictEqual(P(A).state().M.res.pr, 3111, 'not yet');
      A.click(b); A.flush(2000); assert.strictEqual(P(A).state().M.res.pr, 5000, 'the gas example is in');
      const u = A.findAll('.wts-msg button').filter((x) => /Undo/.test(txt(x)))[0]; assert.ok(u, 'Undo stands in the message'); A.click(u); A.flush(2000);
      assert.strictEqual(JSON.stringify([P(A).state().M.res, P(A).state().M.well, P(A).state().M.surface, P(A).state().M.tests]), m0);
      assert.strictEqual(+A.el('wp_pr').value, 3111); assert.strictEqual(+A.el('wp_bean').value, 28);
    },
  },
  {
    name: 'WF9 both parts of a comparison are on the page, one is shown; the ESP and PVT results stand in two views',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const A = start(ctx, 'oil'); P(A).open(6, 'match'); A.click(A.el('wp_solve')); A.flush(500);
      const shown = () => A.findAll('#wp_matchres [data-mp]').filter((e) => !/wts-pane-off/.test(e.className)).map((e) => e.getAttribute('data-mp')).filter((x, i, l) => l.indexOf(x) === i).join();
      assert.strictEqual(shown(), 'rank'); A.click(A.find('[data-mview="trav"]')); assert.strictEqual(shown(), 'trav'); A.click(A.find('[data-mview="rank"]')); assert.strictEqual(shown(), 'rank');
      assert.match(txt(A.el('wp_matchres')), /Traverses against the gauge/); assert.match(txt(A.el('wp_matchres')), /Correlation ranking/);
      P(A).open(1, 'fluid'); A.flush(30); assert.strictEqual(P(A).frame().V.ids().slice(0, 2).join(), 'pvt,pvtt');
      example(A, 'esp'); P(A).open(4, 'esp'); A.flush(30); assert.strictEqual(P(A).frame().V.ids().slice(0, 2).join(), 'esp,espd');
      P(A).open(4, 'espfreq'); A.flush(30); assert.strictEqual(P(A).frame().V.ids()[0], 'espf');
    },
  },
  {
    name: 'WF10 kit: the line under the header waits for the end of a press (it would move the page under it); a press whose page moved still marks the number',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const A = start(ctx, 'oil'), U = A.win.WTS_ui, line = () => txt(A.el('pgNote')), e = A.el('wp_gor');
      U.note({ id: 'wf10', text: 'A line for the test' }); assert.match(line(), /A line for the test/, 'without a press: at once'); U.note('wf10'); assert.ok(!/for the test/.test(line()));
      fire(A, e, 'pointerdown'); U.note({ id: 'wf10', text: 'A line for the test' }); assert.ok(!/for the test/.test(line()), 'not in the middle of a press');
      e.focus(); let marked = 0; e.select = () => { marked++; }; fire(A, A.el('wp_strip'), 'click'); assert.ok(marked >= 1, 'the click ended on the line of values: the number is marked all the same');
      fire(A, e, 'pointerup'); A.flush(100); assert.match(line(), /A line for the test/, 'after the press'); U.note('wf10'); delete e.select;
    },
  },
];
