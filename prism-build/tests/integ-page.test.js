// Release 5.2 lane 5.2/L1 — the Well Integrity page (docs/V5X-PLAN.md §5.2.5; fixture tests/_v5x-52-shapes.js ROUTE / RBOX_TITLES / STORAGE /
// UNITS / TEMPLATE).
//
//   IP1 render: the built registry entry, hub tabs casing / integrity, tabs ①–⑥ (input panes only), the frozen result-box titles of lane L1 in
//       #ig_res; the report captures every result box whatever tab is open; Notes; the Quick Report snapshot ≤ 60 kB; the "Well Integrity
//       Check" template keeps exactly the page's result boxes (XR-1); tables scroll inside their box (phone width).
//   IP2 edits write the well model through WTS_integrity_page.write (never the page autosave); calcIntegrity never writes; another writer's
//       change recalculates the page (wts:wellperf-model-changed); extensions are called in name order and a throwing one never breaks the
//       page; no pending timer after 5 s idle.
//   IP3 Metric + decimal comma round trip: kPa / kN shown, psi / lbf stored; "1,2" read as 1.2; the k / U categories are registered by this
//       file add-if-absent with the wellperf factors (thermalConductivity 1.730735, heatTransferCoef 5.678263) and heatTransfer is never used.
//   IP4 actions: brine-blend density, the Casing & Tubing selection (option indices → catalogue keys → the model strings), Steps from the Test
//       Data Sheet, Edit strings on Well Performance; the Well Performance step-① card gains the link and one verdict row (V52-D11); an empty
//       model shows the notice.
'use strict';

const F = require('./_v5x-52-shapes.js');
const WP = 'V52L1';
const J = (o) => JSON.parse(JSON.stringify(o));
const L1_TITLES = ['Pipe ratings', 'Load cases — casing', 'Load cases — tubing', 'Triaxial check', 'Integrity summary'];
function seed(app, mut) {
  const rec = J(F.FIXTURE_RECORD);
  if (mut) mut(rec);
  app.storage.setItem('wts_wellperf_model', JSON.stringify(rec));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
}
function open(app) { app.hook.nav('integrity'); app.flush(300); }
function built(app, assert) {
  const E = app.win.WTS_calcRegistry.integrity;
  assert.ok(E && !E.NOT_BUILT, 'the page is built (not the Wave-0 stub)');
  assert.ok(!(app.win.__V5_STUBS || []).includes('integrity page'), 'not listed as a stub');
}
const titles = (app) => app.findAll('#ig_res .rbox-title').map((e) => e.textContent.replace(/Every depth$/, ''));      // 6.6: the two load-case titles carry the switch "Every depth" (not in the report)

module.exports = [
  {
    name: 'IP1 render: hub tabs, tabs ①–⑥ (inputs only), the frozen result boxes in #ig_res whatever tab is open, Notes, snapshot ≤ 60 kB, the wellintegrity template blocks',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const W = app.win;
      seed(app); open(app);
      assert.strictEqual(app.hook.page(), 'integrity');
      assert.deepStrictEqual(app.findAll('#hubTabs [role="tab"]').map((t) => t.getAttribute('data-hub-go')), ['casing', 'integrity', 'leakrate', 'welldepth'], 'hub tab strip (6.8: Leak Rate and Well Depths)');
      assert.deepStrictEqual(app.findAll('#ig_tabs [role="tab"]').map((t) => t.id), ['ig_tab_1', 'ig_tab_2', 'ig_tab_3', 'ig_tab_4', 'ig_tab_5', 'ig_tab_6']);
      // 5.2 integration: the extension boxes (④ / ⑤) sit in #ig_res too — the L1 boxes keep their order and every title is a frozen one, in the frozen order
      assert.deepStrictEqual(titles(app).filter((t) => L1_TITLES.indexOf(t) !== -1), L1_TITLES, 'lane-L1 result boxes in order');
      titles(app).forEach((t) => assert.ok(F.RBOX_TITLES.indexOf(t) !== -1, 'frozen title ' + t));
      const ord = titles(app).map((t) => F.RBOX_TITLES.indexOf(t)); assert.deepStrictEqual(ord, ord.slice().sort((a, b) => a - b), 'frozen order');
      assert.ok(app.el('ig_res_tsf') && app.el('ig_res_apb'), 'extension result slots ④ / ⑤ in #ig_res');
      assert.ok(app.el('ig_tri_cv') && app.el('ig_tri_cv').closest('.chart-wrap'), 'limit plot canvas in a .chart-wrap');
      assert.ok(/Notes/.test(app.find('#ig_res .ig-notes').textContent) && /screening — not a design certification/.test(app.find('#ig_res .ig-notes').textContent), 'Notes with the screening label');
      const S = W.WTS_state.integrity;
      assert.ok(S && S.ok === true && S.ts && Array.isArray(S.governing) && S.governing.length === 9 /* 6.6: the annulus test loads the tubing too */ && S.apb && 'worst' in S.apb, 'WTS_state.integrity published');
      [3, 6, 1].forEach((n) => {
        app.click('ig_tab_' + n);
        [1, 2, 3, 4, 5, 6].forEach((k) => assert.strictEqual(app.el('ig_pn_' + k).hasAttribute('hidden'), k !== n, 'pane ' + k + ' with tab ' + n));
        assert.strictEqual(app.el('ig_tab_' + n).getAttribute('aria-selected'), 'true');
        const m = W.collectPageReport(app.el('pgBody'), { charts: false });
        L1_TITLES.forEach((t) => assert.ok(m.results.some((s) => s.title === t), 'report has ' + t + ' with tab ' + n));
      });
      // tables scroll inside their box (phone width: no page-wide horizontal scroll)
      app.findAll('#ig_res table.dtable').forEach((t) => assert.ok(t.parentElement.classList.contains('ig-tw') || t.parentElement.classList.contains('wp-tw'), 'table wrapped'));
      assert.ok(/#ig_root \.ig-tw,#ig_root \.wp-tw\{overflow-x:auto/.test(app.find('#ig_root style').textContent), 'the extensions\' .wp-tw wrappers scroll on this page too');
      // the Quick Report snapshot of the page ≤ 60 kB
      W.WTS_snapshotNow();
      const snaps = JSON.parse(app.storage.getItem('wts_report_snapshots') || '{}');
      assert.ok(snaps.integrity, 'snapshot taken');
      const bytes = JSON.stringify(snaps.integrity).length;
      assert.ok(bytes <= 60 * 1024, 'snapshot ' + bytes + ' B ≤ 60 kB');
      // XR-1: the wellintegrity template's integrity section keeps exactly the page's result boxes
      const T = W.WTS_reportTpl, tpl = T.resolve('wellintegrity');
      const bl = T.blocksFor(tpl && tpl.template ? tpl.template : tpl, 'integrity');
      assert.ok(bl && bl.include, 'block list for the integrity route');
      const m = W.collectPageReport(app.el('pgBody'), { charts: false }), kept = T.applyBlocks(m.results, bl).map((s) => s.title);
      assert.deepStrictEqual(J(kept), J(titles(app)), 'template keeps exactly the page result boxes');
    },
  },
  {
    name: 'IP2 edits write the well model (never the page autosave); calc never writes; another writer recalculates; extensions in name order, errors isolated; no timer',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const W = app.win, Mm = W.WTS_wp_model;
      seed(app); open(app);
      const before = app.storage.getItem('wts_wellperf_model');
      W.calcIntegrity(); W.calcIntegrity();
      assert.strictEqual(app.storage.getItem('wts_wellperf_model'), before, 'calcIntegrity writes nothing');
      const ev = []; app.document.addEventListener('wts:integrity-changed', (e) => ev.push(J(e.detail)));
      app.change('ig_r_1_coll', '5000'); app.flush(50);
      assert.strictEqual(Mm.read().integrity.ratings.find((r) => r.str === 1).collapse_psi, 5000, 'casing collapse rating stored');
      assert.strictEqual(W.WTS_state.integrity.verdict, 'ok', 'the evacuation case is closed (SF 1.037)');
      app.change('ig_df_burst', '2'); app.flush(50);
      assert.strictEqual(Mm.read().integrity.df.burst, 2); assert.strictEqual(W.WTS_state.integrity.verdict, 'fail', 'DF 2.0 fails the tubing leak (1.81)');
      app.change('ig_df_burst', ''); app.flush(50);
      assert.ok(!('burst' in Mm.read().integrity.df), 'blank removes the design factor (default 1.10)');
      app.change('ig_pk_md', '9000'); app.change('ig_fl_pk', '9.0'); app.change('ig_pk_type', 'anchored'); app.flush(50);
      const I = Mm.read().integrity;
      assert.deepStrictEqual([I.packer.md, I.fluids.packer_ppg, I.packer.type], [9000, 9, 'anchored']);
      app.el('ig_use_shut').checked = false; app.change('ig_use_shut'); app.flush(50);
      assert.deepStrictEqual(J(Mm.read().integrity.loads.use), ['tleak', 'test', 'gts', 'inj', 'evac', 'tubEvac']);
      assert.ok(!W.WTS_state.integrity.governing.some((g) => g.case === 'shut'), 'case off');
      app.change('ig_r_0_grade', 'P110'); app.flush(50);
      const r0 = Mm.read().integrity.ratings.find((r) => r.str === 0);
      assert.deepStrictEqual([r0.grade, r0.Yp_psi], ['P110', 110000]);
      assert.ok(ev.length >= 6 && ev.every((d) => Array.isArray(d.keys) && d.keys.length === 1), 'wts:integrity-changed per write');
      W.WTS_snapshotNow && app.flush(3000);
      const pg = JSON.parse(app.storage.getItem('wts_page_integrity') || '{"f":{}}').f || {};
      Object.keys(pg).forEach((k) => assert.ok(!/^ig_(r_|pk_|fl_|ld_|df_|use_)/.test(k), 'model control ' + k + ' not in the page autosave'));
      // another writer (the 5.0 card / a project open) → the page follows
      const rec = JSON.parse(app.storage.getItem('wts_wellperf_model'));
      rec.integrity.ratings.find((r) => r.str === 1).collapse_psi = null;
      Mm.write({ integrity: rec.integrity }); app.flush(50);
      assert.strictEqual(W.WTS_state.integrity.verdict, 'needsRating', 'recalculated on wts:wellperf-model-changed');
      assert.strictEqual(app.el('ig_r_1_coll').value, '', 'inputs repainted from the model');
      // extensions: name order, ctx, errors isolated
      const calls = [];
      W.WTS_integrity_ext.zz1 = { tabHtml: (n) => (n === 4 ? '<div id="zz1_tab">x</div>' : null), render: (ctx) => { calls.push('zz1:' + (ctx.loads && ctx.loads.ok) + ':' + !!ctx.box('zz1')); const b = ctx.box('zz1'); if (b) b.innerHTML = '<div class="rbox"><div class="rbox-title">Packer forces</div></div>'; },
        act: () => false, change: () => false, notes: () => ['zz1 note.'], csv: () => ['zz1,csv'], reset() {} };
      W.WTS_integrity_ext.zz0 = { tabHtml: () => { throw new Error('boom'); }, render: () => { calls.push('zz0'); throw new Error('boom'); }, act: () => false, change: () => false, notes: () => [], csv: () => [], reset() {} };
      open(app);
      assert.ok(app.el('zz1_tab'), 'extension tab html mounted');
      assert.ok(calls.indexOf('zz0') < calls.indexOf('zz1:true:true') && calls.indexOf('zz0') !== -1, 'name order: ' + calls.join(','));
      assert.ok(titles(app).indexOf('Packer forces') !== -1, 'an extension rbox lands in #ig_res');
      assert.ok(app.findAll('#ig_res .ig-notes').some((e) => /zz1 note\./.test(e.textContent)), 'extension notes');
      app.findAll('#ig_res .ig-notes').forEach((e) => assert.ok(e.textContent.length <= 600, 'each Notes box ≤ 600 characters (report rule)'));
      assert.ok(/zz1,csv/.test(W.WTS_integrity_page.csv()), 'extension CSV lines');
      delete W.WTS_integrity_ext.zz0; delete W.WTS_integrity_ext.zz1;
      app.flush(6000);
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timer after 5 s idle');
    },
  },
  {
    name: 'IP3 Metric + decimal comma round trip (kPa / N shown, psi / lbf stored); k / U categories add-if-absent with the wellperf factors; never heatTransfer',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const W = app.win, Mm = W.WTS_wp_model, U = W.WTS_units;
      seed(app); open(app);
      try {
        U.setSystem('metric'); app.flush(100);
        // the tubing's entered collapse rating 10,000 psi shows in kPa; a kPa entry is stored in psi
        const shown = W.WTS_parseNumber(app.el('ig_r_0_coll').value);
        assert.ok(Math.abs(shown - 10000 * 6.89476) < 0.5, 'shown in kPa: ' + app.el('ig_r_0_coll').value);
        app.change('ig_r_1_coll', String(5000 * 6.89476)); app.flush(50);
        assert.ok(Math.abs(Mm.read().integrity.ratings.find((r) => r.str === 1).collapse_psi - 5000) < 1e-6, 'stored in psi');
        app.change('ig_r_1_ten', '2000000'); app.flush(50);
        assert.ok(Math.abs(Mm.read().integrity.ratings.find((r) => r.str === 1).tension_lbf - 2000000 / 4.44822) < 1e-3, 'N → lbf');
        app.change('ig_fl_bk', String(0.465 * 6.894757 / 0.3048)); app.flush(50);
        assert.ok(Math.abs(Mm.read().integrity.fluids.backup_psift - 0.465) < 1e-6, 'kPa/m → psi/ft');
        assert.ok(/kPa/.test(app.find('#ig_res').textContent) && !/\bpsig\b/.test(app.find('#ig_res table').textContent), 'results in metric labels');
        W.WTS_a11y.decimalComma(true); app.flush(50);
        app.change('ig_df_burst', '1,2'); app.flush(50);
        assert.strictEqual(Mm.read().integrity.df.burst, 1.2, '"1,2" read as 1.2');
        // a tagged field in Metric with a decimal comma: 34473,8 kPa → 5,000 psi (to the kPa factor)
        app.change('ig_r_1_coll', '34473,8'); app.flush(50);
        assert.ok(Math.abs(Mm.read().integrity.ratings.find((r) => r.str === 1).collapse_psi - 34473.8 / 6.89476) < 1e-6, 'comma + kPa → psi: ' + Mm.read().integrity.ratings.find((r) => r.str === 1).collapse_psi);
        app.change('ig_r_1_coll', String(5000 * 6.89476).replace('.', ',')); app.flush(50);
      } finally { W.WTS_a11y.decimalComma(false); U.setSystem('imperial'); app.flush(50); }
      assert.ok(Math.abs(W.WTS_parseNumber(app.el('ig_r_1_coll').value) - 5000) < 1e-6, 'back in psi: ' + app.el('ig_r_1_coll').value);
      const C = U.CATEGORIES;
      assert.strictEqual(C.thermalConductivity.imperial.factor, 1.730735); assert.strictEqual(C.heatTransferCoef.imperial.factor, 5.678263);
      assert.strictEqual(C.pressureGradient.metric.label, 'kPa/m');
      // the page file carries the same add-if-absent block (either file may register first, V52-D10)
      const src = require('fs').readFileSync(require('path').join(__dirname, '..', '49-calc-integrity.js'), 'utf8'), wp = require('fs').readFileSync(require('path').join(__dirname, '..', '49-calc-wellperf.js'), 'utf8');
      ['pressureGradient', 'heatTransferCoef', 'thermalConductivity', 'tempDiff'].forEach((k) => {
        const line = (s) => (s.match(new RegExp("add\\('" + k + "'[^\\n]*")) || [''])[0];
        assert.ok(line(src) && line(src) === line(wp), k + ' block identical to wellperf _cats()');
      });
      assert.ok(!/['"]heatTransfer['"]/.test(src), 'heatTransfer (a conductance) is never used for k or U');
      app.findAll('#ig_root [data-ig-cat]').forEach((e) => assert.notStrictEqual(e.getAttribute('data-ig-cat'), 'heatTransfer'));
    },
  },
  {
    name: 'IP4 actions (brine blend, Casing & Tubing selection, steps, Well Performance); the step-① card link + verdict row; empty-model notice',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const W = app.win, Mm = W.WTS_wp_model;
      // empty model → the notice, no throw
      app.storage.removeItem('wts_wellperf_model'); open(app);
      assert.ok(app.el('ig_empty'), 'empty-model notice'); assert.strictEqual(W.WTS_state.integrity.ok, false);
      assert.ok(/Describe the well in Nodal Analysis, Well/.test(app.el('ig_res').textContent));
      // Use the Casing & Tubing selection with no strings: the casing page's indices and lengths make two strings
      app.storage.setItem('wts_page_casing', JSON.stringify({ v: 1, f: { ct_cas: '5', ct_tub: '2', ct_cl: '9000', ct_tl: '8800' } }));
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
      app.click(app.find('#ig_root [data-act="casingsel"]')); app.flush(50);
      const T = W.WTS_tubulars, S = Mm.read().well.strings;
      assert.deepStrictEqual(J(S.map((s) => [s.kind, s.tubKey, s.botMd])), [['tubing', T.hostTubingKeys[2], 8800], ['casing', T.hostCasingKeys[5], 9000]]);
      assert.strictEqual(S[1].id, T.find(T.hostCasingKeys[5]).id);
      // on the fixture well: sizes replaced, depths kept
      seed(app); open(app);
      app.click(app.find('#ig_root [data-act="casingsel"]')); app.flush(50);
      const S2 = Mm.read().well.strings;
      assert.deepStrictEqual(J(S2.map((s) => [s.tubKey, s.topMd, s.botMd])), [[T.hostTubingKeys[2], 0, 10000], [T.hostCasingKeys[5], 0, 10300]]);
      // brine blend
      seed(app); open(app);
      W.WTS_state.complfluids = { blendPpg: null };
      app.click(app.find('#ig_root [data-act="blend"]')); app.flush(50);
      assert.ok(/No brine blend yet/.test(app.el('ig_msg').textContent)); assert.strictEqual(Mm.read().integrity.fluids.packer_ppg, 8.6);
      W.WTS_state.complfluids = { blendPpg: 9.25 };
      app.click(app.find('#ig_root [data-act="blend"]')); app.flush(50);
      assert.strictEqual(Mm.read().integrity.fluids.packer_ppg, 9.25, 'packer fluid from the blend');
      assert.strictEqual(W.WTS_parseNumber(app.el('ig_fl_pk').value), 9.25, 'input repainted');
      // steps from the Test Data Sheet: through WTS_wp_integrity.steps.fromTestlog (lane 5.2/L2)
      app.click(app.find('#ig_root [data-act="steps"]')); app.flush(50);
      const ft = W.WTS_wp_integrity.steps && W.WTS_wp_integrity.steps.fromTestlog;
      if (ft && ft.NOT_BUILT) assert.ok(/not available in this build/.test(app.el('ig_msg').textContent), 'stub answered: ' + app.el('ig_msg').textContent);
      else assert.ok(app.el('ig_msg').textContent.length > 0, 'a message after the copy');
      // the Well Performance card: link + one verdict row from WTS_state.integrity (no recompute)
      app.click(app.find('#ig_root [data-act="gowp"]')); app.flush(300);
      assert.strictEqual(app.hook.page(), 'wellperf');
      const lk = app.el('wpv_int_link');
      assert.ok(lk && lk.classList.contains('rp-skip'), 'link box (rp-skip: not in the Well Performance report)');
      assert.ok(/Well Integrity \(load cases\)/.test(lk.textContent) && /⚠ collapse rating needed/.test(lk.textContent), 'verdict row: ' + lk.textContent);
      app.click('wpv_int_go'); app.flush(300);
      assert.strictEqual(app.hook.page(), 'integrity', 'the link opens the page');
    },
  },
  {
    name: 'IP5 first use on an existing well (strings, no integrity sub-keys): no throw, no NaN / undefined, the missing grade named (not "collapse"); the schematic marks the governing depths',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const W = app.win;
      seed(app, (r) => { r.integrity = { v: 1, annuli: [{ name: 'A', G_ann_psi_ft: 0.45 }] }; });
      open(app);
      const txt = app.el('pgBody').textContent;
      ['NaN', 'undefined', 'Infinity', '[object Object]', 'null'].forEach((b) => assert.ok(txt.indexOf(b) === -1, 'no ' + b + ' on the page'));
      const S = W.WTS_state.integrity;
      assert.strictEqual(S.ok, true); assert.strictEqual(S.verdict, 'needsRating');
      assert.ok(/grade needed \(string 1, 2\)/.test(S.needText), 'the grade is named: ' + S.needText);
      const sum = app.findAll('#ig_res .rbox').find((b) => /Integrity summary/.test(b.textContent)).textContent;
      assert.ok(/⚠ grade needed \(string 1, 2\)/.test(sum), 'summary names the grade: ' + sum.slice(0, 300));
      assert.ok(/Triaxial check/.test(app.el('ig_res').textContent) && /needs a grade/.test(app.el('ig_res').textContent), 'the limit plot asks for a grade');
      // defaults shown in the inputs (packer fluid 8.6 ppg, gradients) without writing the model
      assert.strictEqual(W.WTS_parseNumber(app.el('ig_fl_pk').value), 8.6);
      assert.ok(!('fluids' in W.WTS_wp_model.read().integrity), 'nothing written by opening the page');
      // the card on Well Performance names the grade too
      app.hook.nav('wellperf'); app.flush(300);
      assert.ok(/⚠ grade needed/.test(app.el('wpv_int_link').textContent), app.el('wpv_int_link').textContent);
      // with grades: the schematic (pane ③, rp-skip) marks the packer and the governing depths
      seed(app); open(app);
      const sch = app.el('ig_sch');
      assert.ok(sch && sch.classList.contains('rp-skip') && /<svg/.test(sch.innerHTML), 'schematic in pane ③');
      assert.ok(/packer/.test(sch.innerHTML) && /Tubing leak burst SF 1/.test(sch.innerHTML), 'packer and governing marks');
      const m = W.collectPageReport(app.el('pgBody'), { charts: false });
      assert.ok(!JSON.stringify(m).includes('Tubing leak burst SF'), 'the schematic is not in the report (rp-skip)');
    },
  },
];
