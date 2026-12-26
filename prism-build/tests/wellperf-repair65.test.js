// 6.5 Nodal Analysis, after the pictures and the checkers: values taken from other pages, results that stay with the well, messages, the report of what was used.
// Real engines. Known answers: the Oil example 914 STB/d at bean 32; bean for 700 STB/d = 26/64 (716 STB/d).
'use strict';

const S = require('./_wellperf-shapes');
const WP = 'V65-C1';
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const P = (A) => A.win.WTS_wellperf_page;
const fire = (A, e, t) => e.dispatchEvent(new A.win.Event(t, { bubbles: true }));
function set(A, id, v) { const e = A.el(id); fire(A, e, 'focusin'); if (e.type === 'checkbox') e.checked = v; else e.value = String(v); if (e.tagName === 'INPUT') fire(A, e, 'input'); fire(A, e, 'change'); A.flush(60); return e; }
function start(ctx, k) { const A = S.sharedApp(ctx); S.resetWellPerf(A); P(A).resetJobs(); P(A).budget(1e9); A.hook.nav('wellperf'); A.flush(60); if (k) example(A, k); return A; }
function example(A, k) { const b = A.find('[data-act="example"][data-ex="' + k + '"]'); A.click(b); A.flush(60); if (P(A).frame().strip && /again/.test(txt(b))) A.click(b); A.flush(4000); }
const run = async (A) => { for (let i = 0; i < 600 && (i < 3 || P(A).state().job); i++) { A.flush(100); await new Promise((r) => setImmediate(r)); } A.flush(100); };
const main = async (A) => { A.click(A.el('wp_solve')); await run(A); };
const hot = (A) => /wts-b--main/.test(A.el('wp_solve').className);
const q = (A) => Math.round(P(A).state().R.op.q);
const titles = (A) => JSON.stringify(A.win.WTS_reportModel.page({ charts: true, series: false }));
const boxRows = (A) => A.findAll('.wts-take-r').map((l) => [txt(l.children[1]), txt(l.children[2]), txt(l.children[3]), !!l.children[0].checked]);

module.exports = [
  {
    name: 'WR1 Take from PRiSM: a box with now and new first, no page default among them, an oil model greyed for a gas well; Undo brings the fields and the rate back',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const A = start(ctx, 'gas'), W = A.win, keep = W.WTS_wp_ipr.fromWell, take = () => W.WTS_takeFrom.menu('wellperf').find((r) => r.id === 'wellperf_prism');
      const give = (spec, prov) => { W.WTS_wp_ipr.fromWell = () => A.toWin({ ok: true, spec, provenance: prov, warnings: [] }); };
      try {
        const q0 = q(A), ids = ['wp_ipr', 'wp_pr', 'wp_tres', 'wp_ip_h', 'wp_ip_rw'], vals = () => ids.map((i) => A.el(i).value).join();
        give({ model: 'darcyOil', pr: null, T_F: 180, params: { h: 50, rw: 0.354 } }, { h: 'PRiSM well (default)', rw: 'PRiSM well (default)', T_F: 'PRiSM well' });
        assert.ok(take().why, 'nothing but page defaults: the row is greyed and says why');
        give({ model: 'darcyOil', pr: 4800, T_F: 210, params: { k: 5, h: 50, a: 480 } }, { pr: 'PRiSM well (user)', k: 'PRiSM fit', h: 'PRiSM well (default)', a: 'PRiSM gas deliverability', T_F: 'PRiSM well' });
        const v0 = vals(); take().run(); A.flush(30);
        const r = boxRows(A); assert.strictEqual(vals(), v0, 'nothing is written before the button');
        assert.ok(r.some((x) => /Inflow model/.test(x[0]) && /oil, this is a gas well/.test(x[2]) && !x[3]), 'the oil model: ' + JSON.stringify(r));
        assert.ok(r.some((x) => /p̄r/.test(x[0]) && /5,000 psia/.test(x[1]) && /4,800 psia/.test(x[2]) && x[3])); assert.ok(!r.some((x) => /thickness|Permeability|temperature/.test(x[0])), 'only what counts for the model of this well, and no page default: ' + JSON.stringify(r));
        A.click(A.find('.wts-take-f .wts-b--main')); A.flush(100);
        assert.strictEqual(A.el('wp_pr').value, '4800'); assert.strictEqual(A.el('wp_ipr').value, 'litP2'); assert.notStrictEqual(q(A), q0);
        const m = A.find('.wts-msg'); assert.match(txt(m), /2 values taken from PRiSM/); A.click(Array.from(m.querySelectorAll('button')).find((b) => txt(b) === 'Undo')); A.flush(100);
        assert.strictEqual(vals(), v0); assert.strictEqual(q(A), q0);
      } finally { W.WTS_wp_ipr.fromWell = keep; }
    },
  },
  {
    name: 'WR2 the comparison and the answer of Solve for … stand there after another page; the report has them, the button asks for nothing',
    wp: WP, opts: false,
    async run(_a, assert, ctx) {
      const A = start(ctx, 'oil');
      P(A).open(6, 'match'); await main(A); const t0 = txt(A.el('wp_matchres')); assert.ok(t0.length > 500);
      set(A, 'wp_mode', 'design'); set(A, 'wp_tq', 700); P(A).open(5, 'surface'); await main(A); const d0 = txt(A.el('wp_design')); assert.match(d0, /gives the target rate/);
      A.hook.nav('aga3'); A.flush(60); A.hook.nav('wellperf'); A.flush(100);
      assert.strictEqual(txt(A.el('wp_matchres')), t0); assert.strictEqual(txt(A.el('wp_design')), d0); assert.match(titles(A), /Production tests.*Mukherjee & Brill \(1985\), inclined pipe/);
      P(A).open(6, 'match'); assert.ok(!hot(A)); P(A).open(5, 'surface'); assert.ok(!hot(A));
    },
  },
  {
    name: 'WR3 Solve for 700 STB/d: short first answer, the others say "at bean 32"; Use this bean does not make the design old',
    wp: WP, opts: false,
    async run(_a, assert, ctx) {
      const A = start(ctx, 'oil'); set(A, 'wp_mode', 'design'); set(A, 'wp_tq', 700); P(A).open(5, 'surface'); await main(A);
      const f = A.el('wp_kpis').children[0]; assert.strictEqual(txt(f.querySelector('span')), 'Bean for 700'); assert.ok(/is-wait/.test(A.el('wp_kpis').className)); assert.strictEqual(A.find('#wp_kpis [data-ans="rate"] .kpi-l').getAttribute('data-at'), 'at bean 32');
      assert.strictEqual(txt(A.find('#wp_kpis [data-ans="rate"] .kpi-l')), 'Liquid rate', 'the words of the report stay');
      A.click(A.find('#wp_designmsg [data-act="adopt"]')); A.flush(100);
      assert.strictEqual(A.el('wp_bean').value, '26'); assert.strictEqual(q(A), 716); assert.ok(!hot(A), 'nothing is asked for'); assert.ok(!A.find('#wp_designmsg .wts-oldchip')); assert.ok(!/is-wait/.test(A.el('wp_kpis').className));
      set(A, 'wp_gor', 450); assert.ok(hot(A)); assert.ok(A.find('#wp_design .wts-oldchip'), 'another input does');
    },
  },
  {
    name: 'WR4 a refused value leaves no ✗ on the tab; the pump takes 30 to 90 Hz only; the phone has the target rate among its three values',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const A = start(ctx, 'oil'), key = (id) => /is-key/.test(A.el(id).closest('.fg-item').className); P(A).goStep(1);
      set(A, 'wp_api', -20); assert.strictEqual(A.el('wp_api').value, '35'); assert.ok(!/✗/.test(txt(A.find('#wp_steps [data-step="1"]'))), txt(A.find('#wp_steps [data-step="1"]')));
      assert.ok(key('wp_bean')); set(A, 'wp_mode', 'design'); assert.ok(key('wp_tq') && !key('wp_bean')); set(A, 'wp_mode', 'rate'); assert.ok(key('wp_bean') && !key('wp_tq'));
      example(A, 'esp'); set(A, 'wp_esp_freq', 100); assert.strictEqual(A.el('wp_esp_freq').value, '60'); set(A, 'wp_esp_freq', 55); assert.strictEqual(A.el('wp_esp_freq').value, '55');
    },
  },
  {
    name: 'WR5 the lift-curve table, the worst case, all wells and the comparison of cases: orange while nothing is there or inputs changed, one mark "Inputs changed", Cancel during the run',
    wp: WP, opts: false,
    async run(_a, assert, ctx) {
      const A = start(ctx, 'oil'), T = A.win.WTS_wp_tables;
      P(A).open(7, 'tables'); assert.ok(hot(A)); A.click(A.el('wp_solve')); assert.strictEqual(txt(A.el('wp_solve')), 'Cancel');
      for (let i = 0; i < 900 && T.state().job; i++) { A.flush(100); await new Promise((r) => setImmediate(r)); }
      A.flush(60); assert.ok(T.state().T.ok); assert.ok(!hot(A) && A.el('wp_empty').hidden, 'the sentence about the missing table is gone');
      for (const [k, box] of [['wcd', 'wpv_wcd_rbox'], ['wells', 'wp_wells'], ['torn', 'wpb_card']]) {
        P(A).open(8, k); assert.ok(hot(A), k + ' before'); await main(A); assert.ok(!hot(A), k + ' after');
        const g = A.el('wp_gor').value; set(A, 'wp_gor', +g - 20); assert.ok(hot(A), k + ' old'); assert.ok(/wts-old/.test(A.el(box).className), k); assert.deepStrictEqual(Array.from(A.el(box).querySelectorAll('.wts-oldchip')).map(txt), ['Inputs changed']);
      }
    },
  },
  {
    name: 'WR6 an unused limits card and studies nobody ran are no part of the report; with one value, or one study, they are',
    wp: WP, opts: false,
    async run(_a, assert, ctx) {
      const A = start(ctx, 'oil');
      let t = titles(A); assert.ok(!/Annulus/.test(t)); assert.ok(!/Run the operating envelope|Studies — envelope/.test(t));
      const f = A.find('[data-int="A"][data-f="G_ann_psi_ft"]'); f.value = '0.45'; fire(A, f, 'change'); A.flush(60); t = titles(A); assert.match(t, /Annulus pressure limits/); assert.match(t, /Annulus limits at surface/);
      f.value = ''; fire(A, f, 'change'); A.flush(60); assert.ok(!/Annulus/.test(titles(A)));
      P(A).open(8, 'torn'); await main(A); assert.match(titles(A), /Studies — envelope/); set(A, 'wp_gor', 480); assert.ok(A.find('#wpb_card .wts-oldchip')); await main(A); assert.ok(!A.find('#wpb_card .wts-oldchip'), 'the run that follows takes the mark away');
    },
  },
  {
    name: 'WR7 Solve on a blank page names what is missing, each with its field; the system plot is only that sentence; the search box knows THP, Lift gas, Valve design, MAASP',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const A = start(ctx), W = A.win; P(A).goStep(1); A.click(A.el('wp_solve')); A.flush(100);
      assert.match(txt(A.el('pgNote')), /Still missing: p̄r, .*the tubing and the perforations/); assert.ok(Array.from(A.el('pgNote').querySelectorAll('button')).some((b) => txt(b) === 'Tubing'));
      P(A).open(5, 'surface', 'sys'); assert.ok(/wts-pane-off/.test(A.el('wp_sysw').className)); assert.ok(A.findAll('#wp_empty [data-act="goto"]').length >= 3);
      example(A, 'oil'); assert.ok(!/wts-pane-off/.test(A.el('wp_sysw').className)); assert.ok(A.el('wp_empty').hidden);
      const names = W.WTS_calcRegistry.wellperf.find().map((x) => x.names.join('|')).join(' ; '); ['THP', 'Lift gas', 'Valve design', 'MAASP', 'Pump curve'].forEach((n) => assert.ok(names.indexOf(n) >= 0, n));
      W.WTS_calcRegistry.wellperf.find().find((x) => x.names[0] === 'THP').run(); A.flush(30); assert.strictEqual(P(A).frame().step + P(A).frame().sub[5], '5surface');
    },
  },
  {
    name: 'WR8 typed study values are the user\'s own: an example asks first and Undo brings them back; the matrix of a gas well starts without water cut and offers only what applies',
    wp: WP, opts: false,
    async run(_a, assert, ctx) {
      const A = start(ctx, 'oil'); A.el('wpv_svals').value = '11 22 33'; const b = A.find('[data-ex="gas"]'); A.click(b); A.flush(60);
      assert.match(txt(b), /again/); assert.strictEqual(A.el('wpv_svals').value, '11 22 33'); A.click(b); A.flush(500); assert.notStrictEqual(A.el('wpv_svals').value, '11 22 33');
      const opts = Array.from(A.el('wpv_mx1').options).map((o) => o.value); assert.strictEqual(A.el('wpv_mx1').value, 'wgr'); assert.ok(opts.indexOf('wc') < 0 && opts.indexOf('gor') < 0, opts.join());
      P(A).open(8, 'mat'); await main(A); assert.strictEqual(txt(A.el('wpb_msg')), ''); assert.match(txt(A.el('wpb_kpi')), /Cases/);
      const u = Array.from(A.findAll('.wts-msg button')).find((x) => txt(x) === 'Undo'); assert.ok(u); A.click(u); A.flush(200); assert.strictEqual(A.el('wpv_svals').value, '11 22 33');
    },
  },
  {
    name: 'WR9 worst case: a row shows only the values its distribution uses, what was typed stays; one solve has no histogram',
    wp: WP, opts: false,
    async run(_a, assert, ctx) {
      const A = start(ctx, 'oil'), seen = () => A.findAll('#wpv_wcd_d_pr').map((s) => Array.from(s.closest('tr').querySelectorAll('.wpw-v')).filter((v) => !/wp-off/.test(v.className)).map((v) => v.getAttribute('data-f')).join())[0];
      P(A).open(8, 'wcd'); assert.strictEqual(seen(), ''); set(A, 'wpv_wcd_d_pr', 'tri'); assert.strictEqual(seen(), 'lo,mode,hi'); set(A, 'wpv_wcd_lo_pr', 2800); set(A, 'wpv_wcd_d_pr', 'logn'); assert.strictEqual(seen(), 'p90,p10'); set(A, 'wpv_wcd_d_pr', 'none');
      assert.strictEqual(A.el('wpv_wcd_lo_pr').value, '2800'); await main(A); assert.ok(!A.el('wp_cv_wcd')); assert.match(txt(A.el('wpv_wcd_rbox')), /No spread: one solve/);
    },
  },
  {
    name: 'WR10 no word of a plot lies on another one: p̄r, the unstable point, the names of the lines and bands (oil and gas, a low plot too)',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      const A = start(ctx), V = A.win.WTS_wp_view, bad = [], hit = (a, b) => a.x0 < b.x1 - 1 && a.x1 > b.x0 + 1 && a.y0 < b.y1 - 1 && a.y1 > b.y0 + 1;
      ['oil', 'gas'].forEach((ex) => { example(A, ex); const cv = A.el('wp_cv_sys'), st = cv._wp, sp = Object.assign({}, st.spec); [480, 300].forEach((h) => {
        V.chart(cv, Object.assign({}, sp, { h, legend: 'row' })); const l = [].concat(cv._wp.mlabels, cv._wp.vlabels, cv._wp.hlabels);
        l.forEach((a, i) => l.slice(i + 1).forEach((b) => { if (hit(a, b)) bad.push(ex + ' ' + h + ': ' + a.label + ' / ' + b.label); })); const ax = cv._wpAxes, pr = sp.handles.find((x) => x.key === 'pr'), y = ax.toY(pr.value), box = { x0: ax.toX(0) + 13, x1: ax.toX(0) + 90, y0: y - 22, y1: y - 6 };
        l.forEach((a) => { if (hit(a, box)) bad.push(ex + ' ' + h + ': p̄r / ' + a.label); }); }); });
      assert.strictEqual(bad.join('; '), '');
    },
  },
  {
    name: 'WR11 results go with their well: a new project, a file or another well opened from another page leaves no comparison and no tornado of the well before',
    wp: WP, opts: false,
    async run(_a, assert, ctx) {
      for (const ev of ['wts:project-new', 'wts:project-loaded']) {
        const A = start(ctx, 'oil'); P(A).open(6, 'match'); await main(A); P(A).open(8, 'torn'); await main(A); assert.ok(P(A).state().match); assert.match(titles(A), /Studies — envelope/);
        A.hook.nav('aga3'); A.flush(60); A.win.document.dispatchEvent(new A.win.CustomEvent(ev, { detail: { loaded: [] } })); A.hook.nav('wellperf'); A.flush(100);
        assert.ok(!P(A).state().match, ev); assert.strictEqual(txt(A.el('wp_matchres')), '', ev); assert.ok(!/Studies — envelope/.test(titles(A)), ev);
      }
    },
  },
  {
    name: 'WR12 a scenario chosen in Well Dynamics is no work of the user: another example loads at the first press; a saved case makes it ask',
    wp: WP, opts: false,
    run(_a, assert, ctx) {
      for (const [dyn, asks] of [[{ v: 1, cases: [], res: null, preset: 'glunload' }, false], [{ v: 1, cases: [{ id: 'c1', name: 'Case 1', events: [] }], res: null, preset: 'glunload' }, true]]) {
        const A = start(ctx, 'gl'), M = A.win.WTS_wp_model; assert.strictEqual(A.el('wp_lift').value, 'gaslift'); M.write({ dyn }); A.flush(100);
        const b = A.find('[data-act="example"][data-ex="oil"]'); A.click(b); A.flush(4000);
        assert.strictEqual(A.el('wp_lift').value, asks ? 'gaslift' : 'none', asks ? 'a saved case' : 'a scenario alone'); assert.strictEqual(!!(M.readRaw().rec || {}).dyn, asks);
      }
    },
  },
];
