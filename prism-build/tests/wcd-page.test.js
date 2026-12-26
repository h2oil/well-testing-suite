// Release 5.3 lane 5.3/L2 — the worst-case discharge part of Well Performance (prism-build/49-calc-wp-wcdui.js, WTS_wellperf_ext.wcd;
// docs/V5X-PLAN.md §5.3.7 page part, Wave-0 W0-C1 ids wpv_wcd_* + data-no-persist) and the additive model key wcd (49-calc-wp-model.js).
//
//   WCP1 before a run: the wellperf report model equals the page without the WCD part (an inert part), no wpv_wcd id or input label in it;
//        the inputs card is in step ⑦ Studies, .rp-skip and data-no-persist
//   WCP2 a run (n = 8) through the page Job: the result rbox inside #wp_res carries the run spec, the per-path table, the label lines; studies()
//        rows, csv() lines, notes(); WTS_state.wcd; the stale chip on wts:wellperf-model-changed
//   WCP3 storage: change() writes M.wcd (wts_wellperf_model), nothing in wts_page_wellperf; the render re-fill from M.wcd wins after a revisit;
//        Metric inputs convert (p̄r in the display unit → psia stored)
//   WCP4 a well switch clears the result and takes wcd from the new well's model; the project file carries wcd
//   WCP5 WCD-ID-1: TABLE_KEYS appends wcd after integrity; a record without wcd validates and reads byte-identically; _wcdClean (≤ 6 rows, n 20–1000)
'use strict';

const path = require('path');
const S = require(path.join(__dirname, '_wellperf-shapes.js'));

const WP = 'V53L2';
const J = (o) => JSON.parse(JSON.stringify(o));
const INERT = '(function(){})();';
const open = (app) => { app.hook.nav('home'); app.flush(10); app.hook.nav('wellperf'); app.flush(80); if (!app.el('wp_root')) throw new Error('wellperf did not render'); };
const rep = (app) => { const m = app.win.collectPageReport(app.el('pgBody'), { charts: false }); return JSON.stringify({ title: m.title, inputs: m.inputs, results: m.results, notes: m.notes }); };
const chg = (app, id, v) => { const e = app.el(id); if (!e) throw new Error('no #' + id); if (e.type === 'checkbox') e.checked = !!v; else e.value = String(v); app.fire(e, 'change'); app.flush(20); };
async function runWcd(app) {
  app.click(app.find('[data-act="wcdrun"]'));
  for (let i = 0; i < 400 && !(app.win.WTS_state.wcd && app.win.WTS_state.wcd.result); i++) await app.flushAsync(1);
  return app.win.WTS_state.wcd && app.win.WTS_state.wcd.result;
}

module.exports = [
  {
    name: 'WCP1 before a run the wellperf report equals the page without the WCD part; no wpv_wcd id / label in it; the inputs card is in step ⑦ Studies, .rp-skip and data-no-persist',
    wp: WP,
    opts: false,
    run(app, assert, ctx) {
      const H = ctx.harness;
      const one = (over) => {
        const a = ctx.loadApp({ html: H.buildFromSources({ silent: true, overrides: over || {} }).html });
        try { open(a); a.flush(200); return { m: rep(a), card: a.el('wpv_wcd_card'), ids: a.findAll('#wp_res [id^="wpv_wcd"]').length }; } finally { if (a.dispose) a.dispose(); }
      };
      const base = one({ '49-calc-wp-wcdui.js': INERT }), cur = one();
      assert.strictEqual(cur.m, base.m, 'same report model before a run');
      assert.ok(!/wpv_wcd|Worst-case discharge/.test(cur.m), 'no WCD id or label in the report');
      assert.ok(cur.card && !base.card, 'the inputs card is there on the 5.3 page');
      assert.ok(cur.card.classList.contains('rp-skip') && cur.card.hasAttribute('data-no-persist'), '.rp-skip + data-no-persist (W0-C1)');
      assert.ok(cur.card.closest('#wp_step_8 [data-wts-sub="wcd"]'), 'in step ⑦ Studies, Worst case (6.5)');
      assert.strictEqual(cur.ids, 0, 'nothing in #wp_res before a run');
    },
  },
  {
    name: 'WCP2 a run (n = 8) on the oil example: rbox in #wp_res with the run spec, per-path table and label lines; studies rows, CSV, notes; WTS_state.wcd; stale chip',
    wp: WP,
    async run(app, assert) {
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      const W = app.win;
      chg(app, 'wpv_wcd_n', 20);                         // the stored minimum; the test then runs n = 8 through the stored record below
      const pr = W.WTS_wellperf_page.ui().ST.M.res.pr;      // the page's live model (the example's p̄r)
      assert.ok(pr > 0, 'p̄r ' + pr);
      const R = J(W.WTS_wp_model.read().wcd); R.n = 8; R.unc = [{ key: 'pr', dist: 'tri', lo: 0.95 * pr, mode: pr, hi: 1.05 * pr }];
      // n = 8 below the stored minimum (20): written straight to the record the way an older file could hold it — _wcdClean lifts it to 20
      W.WTS_wp_model.write(app.toWin({ wcd: R })); app.flush(40);
      assert.strictEqual(W.WTS_wp_model.read().wcd.n, 20, 'the store keeps n in 20 … 1000');
      // run through the page Job with n = 8: the test hands the part a model whose wcd asks for 8 (the engine takes n ≥ 1)
      const sp = W.WTS_wp_wcd.spec; W.WTS_wp_wcd.spec = function (s) { const o = sp(s); o.n = 8; return o; };
      const r = await runWcd(app);
      W.WTS_wp_wcd.spec = sp;
      assert.ok(r && r.ok, 'run: ' + JSON.stringify(r && r.errors));
      assert.strictEqual(r.n, 8);
      const box = app.el('wpv_wcd_rbox');
      assert.ok(box && box.closest('#wp_res'), 'the rbox is inside #wp_res');
      const t = box.textContent;
      ['Paths (weight)', 'Uncertain inputs', 'Samples n / seed', 'Options', 'Probability-weighted rate', 'Highest credible rate', 'Sandface AOF',
        'provisional — not verified against a published example', 'engineering screening — not a regulatory submission', 'triangular'].forEach((s) => assert.ok(t.indexOf(s) !== -1, 'rbox has "' + s + '"'));
      assert.ok(app.findAll('#wpv_wcd_rbox table.dtable tbody tr').length === 1, 'one row: the tubing path');
      assert.ok(app.canvasLog('wp_cv_wcd', 'fillRect').length > 0, 'histogram drawn');
      const m = rep(app);
      assert.ok(m.indexOf('Worst-case discharge') !== -1 && m.indexOf('Samples n / seed') !== -1, 'the report carries the box and the run spec');
      assert.ok(/Worst-case discharge, weighted/.test(app.el('wp_studies').textContent), 'studies() row');
      const csv = W.WTS_wellperf_ext.wcd.csv();
      assert.ok(csv.length === 1 && /^Worst-case discharge/.test(csv[0]) && /tubing,1,/.test(csv[0]), 'csv lines');
      assert.ok(W.WTS_wellperf_ext.wcd.notes().length === 1, 'notes');
      assert.ok(!app.el('wpv_wcd_stale'), 'fresh');
      // a scalar edit (p̄r on step ②) changes the page model without a table write: stale (the Studies rule, ui().mkey)
      const prEl = app.el('wp_pr'); prEl.value = String(+prEl.value + 50); app.fire(prEl, 'change'); app.flush(80);
      assert.ok(app.el('wpv_wcd_stale') && W.WTS_state.wcd.stale === true, 'stale after a p̄r edit');
      chg(app, 'wpv_wcd_seed', 7);
      assert.ok(app.el('wpv_wcd_stale'), 'stale chip after a model change');
      assert.strictEqual(W.WTS_state.wcd.stale, true);
    },
  },
  {
    name: 'WCP3 storage: change() writes M.wcd, nothing in wts_page_wellperf; the render re-fill from M.wcd wins after a revisit; Metric input → psia stored; Metric labels / open-hole row (5.3 review)',
    wp: WP,
    run(app, assert) {
      open(app);
      const W = app.win;
      chg(app, 'wpv_wcd_on_annulus', true); chg(app, 'wpv_wcd_w_tubing', 0.6); chg(app, 'wpv_wcd_w_annulus', 0.4);
      chg(app, 'wpv_wcd_hole', 6.125); chg(app, 'wpv_wcd_shoe', 7500);
      chg(app, 'wpv_wcd_d_pr', 'tri'); chg(app, 'wpv_wcd_lo_pr', 2800); chg(app, 'wpv_wcd_mode_pr', 3000); chg(app, 'wpv_wcd_hi_pr', 3300);
      chg(app, 'wpv_wcd_keep', true);
      const w = J(W.WTS_wp_model.read().wcd);
      assert.ok(w.paths.annulus.on && w.paths.tubing.w === 0.6 && w.paths.annulus.w === 0.4 && w.paths.openhole.holeId_in === 6.125 && w.paths.openhole.shoeMd === 7500, JSON.stringify(w.paths));
      assert.deepStrictEqual(w.unc.map((u) => [u.key, u.dist, u.lo, u.mode, u.hi]), [['pr', 'tri', 2800, 3000, 3300]]);
      assert.strictEqual(w.keepRestrictions, true);
      W.WTS_pageAutosave.flush(); app.flush(1200);
      assert.ok((app.storage.getItem('wts_page_wellperf') || '').indexOf('wpv_wcd') === -1, 'data-no-persist: no wpv_wcd_ control in the page autosave');
      // the model changes under the page (another tab, a script): the next visit shows the model
      const R2 = J(w); R2.paths.tubing.w = 0.25; W.WTS_wp_model.write(app.toWin({ wcd: R2 }));
      open(app);
      assert.strictEqual(app.el('wpv_wcd_w_tubing').value, '0.25', 're-fill from M.wcd');
      assert.strictEqual(app.el('wpv_wcd_on_annulus').checked, true);
      // Metric: p̄r shown in kPa, typed in kPa → psia stored
      W.WTS_units.setSystem('metric'); app.flush(30); open(app);
      const kpa = parseFloat(app.el('wpv_wcd_lo_pr').value);
      assert.ok(Math.abs(kpa - 2800 * 6.894757) < 0.5, 'shown in kPa: ' + kpa);
      chg(app, 'wpv_wcd_hi_pr', 3400 * 6.894757293168361);
      assert.ok(Math.abs(W.WTS_wp_model.read().wcd.unc[0].hi - 3400) < 0.01, 'stored psia ' + W.WTS_wp_model.read().wcd.unc[0].hi);
      // 5.3 review: Metric labels — the roughness default in the display unit, no empty "()" after Skin; open-hole inputs on their own row
      const ohr = app.find('label[for="wpv_wcd_ohr"]').textContent;
      assert.ok(/\(mm, blank = 1\.524 mm\)/.test(ohr) && !/\bin\)/.test(ohr), 'roughness default in mm: ' + ohr);
      assert.ok(!/\(\s*\)/.test(app.el('wpv_wcd_card').textContent), 'no empty unit brackets');
      assert.strictEqual(app.el('wpv_wcd_hole').closest('td').getAttribute('colspan'), '2', 'open-hole inputs on their own full-width row');
      W.WTS_units.setSystem('imperial'); app.flush(30);
      // kmult / skin rows are off for the non-Darcy default IPR, with the VARS message
      open(app);
      assert.ok(app.el('wpv_wcd_d_kmult').disabled && /Darcy/.test(app.el('wpv_wcd_d_kmult').getAttribute('title') || ''), 'kmult off on a non-Darcy IPR');
    },
  },
  {
    name: 'WCP4 a well switch clears the result and takes wcd from the new well; the project file carries wcd (payload → clear → open)',
    wp: WP,
    async run(app, assert) {
      open(app);
      app.click(app.find('[data-act="example"][data-ex="oil"]')); app.flush(60);
      const W = app.win;
      chg(app, 'wpv_wcd_w_tubing', 1); chg(app, 'wpv_wcd_seed', 11);
      const sp = W.WTS_wp_wcd.spec; W.WTS_wp_wcd.spec = function (s) { const o = sp(s); o.n = 2; return o; };
      const r = await runWcd(app); W.WTS_wp_wcd.spec = sp;
      assert.ok(r && r.ok, 'ran');
      const a = W.WTS_wells.active();
      assert.ok(W.WTS_wells.create('Second').ok); app.flush(200);
      assert.ok(!W.WTS_state.wcd, 'result cleared on the switch');
      assert.ok(!app.el('wpv_wcd_rbox'), 'no result box');
      assert.ok(!W.WTS_wp_model.read().wcd, 'the new well has no wcd');
      assert.strictEqual(app.el('wpv_wcd_seed') ? app.el('wpv_wcd_seed').value : '1', '1', 'defaults on the new well');
      assert.ok(W.WTS_wells.switchTo(a).ok); app.flush(200);
      assert.strictEqual(W.WTS_wp_model.read().wcd.seed, 11, 'back on the first well: its wcd');
      const pay = JSON.parse(JSON.stringify(W.WTS_project._buildPayload()));
      app.storage.removeItem('wts_wellperf_model');
      assert.ok(!W.WTS_wp_model.read().wcd, 'cleared');
      W.WTS_project.loadFromObject(app.toWin(pay)); app.flush(100);
      assert.strictEqual(W.WTS_wp_model.read().wcd.seed, 11, 'project round trip');
    },
  },
  {
    name: 'WCP5 WCD-ID-1: wcd appended after integrity; a record without wcd validates and reads byte-identically; _wcdClean bounds (≤ 6 rows, n 20–1000, unknown keys dropped)',
    wp: WP,
    run(app, assert) {
      const Mm = app.win.WTS_wp_model, TK = Mm.TABLE_KEYS;
      assert.strictEqual(TK.indexOf('wcd'), TK.indexOf('integrity') + 1, 'after integrity: ' + TK.join(','));
      const rec = { v: 1, survey: [[0, 0], [8000, 8000]], strings: [{ kind: 'tubing', id: 2.441, od: 2.875, topMd: 0, botMd: 7900 }], flowline: [], tests: [] };
      const v = Mm.validate(app.toWin(rec));
      assert.ok(!('wcd' in v.rec), 'validate adds no wcd key');
      app.storage.setItem('wts_wellperf_model', JSON.stringify(rec));
      const M0 = JSON.stringify(Mm.read());
      assert.ok(!/"wcd"/.test(M0), 'read() has no wcd key');
      const w = Mm.write(app.toWin({ wcd: { paths: { tubing: { on: true, w: 1 } }, unc: [1, 2, 3, 4, 5, 6, 7].map(() => ({ key: 'pr', dist: 'uniform', lo: 1, hi: 2 })).concat(KEYS6()), n: 5, seed: -3.4, extra: 'x' } }));
      assert.ok(w.ok, JSON.stringify(w.errors));
      const M1 = Mm.read();
      const noW = (m) => JSON.stringify(Object.assign({}, JSON.parse(JSON.stringify(m)), { meta: undefined, wcd: undefined }));
      assert.strictEqual(noW(M1), noW(JSON.parse(M0)), 'the rest of the model is unchanged');
      const c = J(M1.wcd);
      assert.strictEqual(c.v, 1); assert.strictEqual(c.n, 20, 'n lifted to 20'); assert.strictEqual(c.seed, 3, 'seed |round|');
      assert.strictEqual(c.unc.length, 6, '≤ 6 rows, one per key'); assert.deepStrictEqual(c.unc.map((u) => u.key), ['pr', 'kmult', 'skin', 'gor', 'cgr', 'wc']);
      assert.ok(!('extra' in c), 'unknown key dropped'); assert.strictEqual(c.paths.annulus.on, false);
      assert.ok(JSON.stringify(c).length <= 4096);
      function KEYS6() { return ['kmult', 'skin', 'gor', 'cgr', 'wc', 'bogus'].map((k) => ({ key: k, dist: 'tri', lo: 0, mode: 1, hi: 2 })); }
    },
  },
];
