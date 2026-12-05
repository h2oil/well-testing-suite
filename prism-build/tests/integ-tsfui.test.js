// Release 5.2 lane 5.2/L2 — tab ④ "Test string" of the Well Integrity page as the extension WTS_integrity_ext.tsf (docs/V5X-PLAN.md
// §5.2.4, §5.2.5; fixture tests/_v5x-52-shapes.js STORAGE / UNITS / RBOX_TITLES).
//
//   TUI1 built (no NOT_BUILT, not in __V5_STUBS); tabHtml(4) = the inputs + #ig_tsf_res, other tabs null; render fills the four frozen
//        result boxes (Test-string movement, Packer forces, Space-out, Annulus temperatures) with the provisional label and the screening
//        text, and the numbers of the engine
//   TUI2 Default steps / Add / edit / remove write ONLY the 5.2 sub-key `steps` through WTS_integrity_page.write (wts:integrity-changed
//        {keys:['steps']}; the 5.0 annuli stay); the k inputs write `annT`; render never writes
//   TUI3 Metric: inputs shown in kPa(g) / °C / kPa/m / W/m·K, edits stored canonical (psig, °F, psi/ft, Btu/hr·ft·°F); U in W/m²·K
//        (heatTransferCoef, never heatTransfer); a unit switch re-fills the inputs from the stored record
//   TUI4 "Use these U values on Well Performance" writes geo.layers of the well model on click only (other geo keys kept; the single U
//        unchanged); a step copied from the Test Data Sheet (source testlog:<id>) keeps its rates and becomes the user's once edited
//   TUI6 the page host contract: render(ctx) reads ctx.model and fills ctx.box('tsf') (#ig_res_tsf inside #ig_res), the fallback box stays empty
//   TUI5 notes / csv / reset / act / change contracts; no pending timer
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-52-shapes.js'));

const WP = 'V52L2';
const J = (o) => JSON.parse(JSON.stringify(o));
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');
function seed(app) {
  app.storage.setItem('wts_wellperf_model', JSON.stringify(F.FIXTURE_RECORD));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
}
function mount(app) {
  seed(app);
  app.hook.nav('integrity');
  const body = app.el('pgBody');
  body.innerHTML = app.win.WTS_integrity_ext.tsf.tabHtml(4);
  return app.win.WTS_integrity_ext.tsf;
}
const nost = (h) => String(h).replace(/ style="[^"]*"/g, '');   // 5.2 integration: verdict colours are inline styles, serialised differently by the DOM
const rec = (app) => J(app.win.WTS_wp_model.read().integrity);
const text = (h) => String(h).replace(/<[^>]+>/g, ' ').replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

module.exports = [
  {
    name: 'TUI1 built; tabHtml(4) + #ig_tsf_res; render fills the four frozen result boxes with the engine numbers and the provisional label',
    wp: WP,
    run(app, assert) {
      const W = app.win, X = mount(app);
      assert.ok(X && !X.NOT_BUILT, 'WTS_integrity_ext.tsf built');
      assert.ok((W.__V5_STUBS || []).indexOf('WTS_integrity_ext.tsf') === -1, 'not in __V5_STUBS');
      [1, 2, 3, 5, 6].forEach((n) => assert.strictEqual(X.tabHtml(n), null, 'tab ' + n + ' is not this extension\'s'));
      const h4 = X.tabHtml(4);
      ['ig_tsf_res', 'ig_tsf_steps', 'ig_tsf_k_steel', 'ig_tsf_k_ann_A', 'ig_tsf_k_cem', 'ig_tsf_conv', 'ig_tsf_annstep'].forEach((id) => assert.ok(h4.indexOf('id="' + id + '"') >= 0, id));
      assert.ok(/data-no-persist/.test(h4), 'model-backed cards are not autosaved as page scalars');
      ['tsf-add', 'tsf-defaults', 'tsf-layers'].forEach((a) => assert.ok(h4.indexOf('data-act="' + a + '"') >= 0, a));
      assert.ok(h4.indexOf('data-act="tsf-testlog"') < 0, 'Steps from the Test Data Sheet is the page\'s button (tab ①, data-act steps), not a second one here');
      assert.strictEqual(X.act('tsf-defaults', null), true);
      // fixture steps on the default set + test pair: make the test step the T52 step 1 (+5,000 psi)
      const e = app.el('ig_tsf_s1_thp_psig'); assert.ok(e, 'step row input'); e.value = '5000'; assert.strictEqual(X.change(e), true);
      const out = X.render(null), html = out.html, t = text(html);
      F.RBOX_TITLES.slice(4, 8).forEach((title) => assert.ok(html.indexOf('<div class="rbox-title">' + title + '</div>') >= 0, 'rbox ' + title));
      assert.strictEqual(nost(app.el('ig_tsf_res').innerHTML), nost(html), 'rendered into #ig_tsf_res');
      assert.ok(t.indexOf('provisional — not verified against a published example') >= 0 && t.indexOf('screening — not a design certification') >= 0, 'labels');
      const r = W.WTS_wp_integrity.stringForces(W.WTS_wp_model.read(), rec(app).steps);
      const s1 = r.steps[1];
      near(assert, s1.dL.total, -88.9232, 1e-3, 'engine: +5,000 psi at 0 °F change (−42.7415 − 32.5733 − 13.6083)');
      assert.ok(t.indexOf(W.WTS_numFormat.format(s1.dL.total, 0, 2)) >= 0, 'seal movement shown: ' + W.WTS_numFormat.format(s1.dL.total, 0, 2));
      assert.ok(t.indexOf(W.WTS_numFormat.format(r.seal.need_ft, 0, 2)) >= 0, 'seal length shown');
      assert.ok(/✓|✗|⚠/.test(t), 'a verdict line');
      assert.ok(t.indexOf('helical') >= 0, 'buckling state shown');
    },
  },
  {
    name: 'TUI2 steps and annT written only through WTS_integrity_page.write (event, 5.0 keys kept); render never writes',
    wp: WP,
    run(app, assert) {
      const W = app.win, X = mount(app), Mm = W.WTS_wp_model;
      const I0 = rec(app); I0.annuli = [{ name: 'A', G_ann_psi_ft: 0.4472 }];
      assert.ok(Mm.write({ integrity: I0 }).ok);
      const ev = []; app.document.addEventListener('wts:integrity-changed', (e) => ev.push(J(e.detail)));
      let writes = 0; app.document.addEventListener('wts:wellperf-model-changed', () => { writes++; });
      X.render(null); X.render(null);
      assert.strictEqual(writes, 0, 'render never writes');
      X.act('tsf-defaults', null);
      assert.deepStrictEqual(ev[ev.length - 1], { keys: ['steps'] }, 'wts:integrity-changed {keys:[steps]}');
      let R = rec(app);
      assert.deepStrictEqual(R.steps.map((s) => s.kind), ['set', 'test']);
      assert.strictEqual(R.steps[1].thp_psig, F.FIXTURE_MODEL.integrity.loads.pTest_psig, 'default test step at the annulus-test pressure');
      assert.deepStrictEqual(R.annuli, I0.annuli, '5.0 annuli kept'); assert.strictEqual(R.v52, 1);
      assert.deepStrictEqual(R.loads, J(F.FIXTURE_MODEL.integrity.loads), 'other 5.2 sub-keys kept');
      X.act('tsf-add', null);
      R = rec(app); assert.strictEqual(R.steps.length, 3); assert.strictEqual(R.steps[2].kind, 'custom');
      const k = app.el('ig_tsf_s2_kind'); k.value = 'flow'; X.change(k);
      const q = app.el('ig_tsf_s2_q'); q.value = '1500'; X.change(q);
      const tg = app.el('ig_tsf_s2_tubGrad'); tg.value = '0.3'; X.change(tg);
      R = rec(app); assert.deepStrictEqual([R.steps[2].kind, R.steps[2].q, R.steps[2].tubGrad], ['flow', 1500, 0.3]);
      tg.value = ''; X.change(tg); assert.ok(!('tubGrad' in rec(app).steps[2]), 'a blank field removes the value (default gradient)');
      const del = { getAttribute: (a) => (a === 'data-tsf-i' ? '1' : null) };
      X.act('tsf-del', del);
      assert.deepStrictEqual(rec(app).steps.map((s) => s.kind), ['set', 'flow'], 'step removed');
      const ka = app.el('ig_tsf_k_ann_A'); ka.value = '0.2'; X.change(ka);
      assert.deepStrictEqual(rec(app).annT, { k_ann: { A: 0.2 } }, 'annT written');
      assert.deepStrictEqual(ev[ev.length - 1], { keys: ['annT'] });
      const cv = app.el('ig_tsf_conv'); cv.value = '1'; X.change(cv);
      assert.strictEqual(rec(app).annT.convection, true);
      assert.ok(text(X.render(null).html).indexOf('convection') >= 0, 'CONVECTION_NOT_MODELLED shown');
      assert.strictEqual(X.change({ id: 'other_input', value: '1' }), false, 'foreign controls are not handled');
      assert.strictEqual(X.act('apb-add', null), false, 'foreign actions are not handled');
    },
  },
  {
    name: 'TUI3 Metric: inputs in kPa(g) / kPa/m / W/m·K, edits stored canonical, U in W/m²·K (heatTransferCoef), refill on a unit switch',
    wp: WP,
    run(app, assert) {
      const W = app.win, X = mount(app), U = W.WTS_units;
      X.act('tsf-defaults', null);
      U.setSystem('metric');
      app.el('pgBody').innerHTML = X.tabHtml(4);
      const h = X.tabHtml(4);
      assert.ok(h.indexOf('kPa(g)') >= 0 && h.indexOf('kPa/m') >= 0 && h.indexOf('W/m·K') >= 0 && h.indexOf('°C') >= 0, 'metric labels');
      const p = app.el('ig_tsf_s1_thp_psig');
      near(assert, parseFloat(p.value), U.convertCategory(3000, 'pressureG', 'imperial', 'metric'), 1e-3, 'THP shown in kPa(g)');
      const k = app.el('ig_tsf_k_steel');
      near(assert, parseFloat(k.value), 26 * 1.730735, 1e-4, 'k_steel shown in W/m·K');
      p.value = String(U.convertCategory(5000, 'pressureG', 'imperial', 'metric')); X.change(p);
      near(assert, rec(app).steps[1].thp_psig, 5000, 1e-6, 'stored psig');
      const g = app.el('ig_tsf_s1_annGrad'); g.value = String(0.465 * 6.894757 / 0.3048); X.change(g);
      near(assert, rec(app).steps[1].annGrad, 0.465, 1e-6, 'stored psi/ft');
      const tt = app.el('ig_tsf_s1_tht_F'); tt.value = '50'; X.change(tt);
      near(assert, rec(app).steps[1].tht_F, 122, 1e-6, '50 °C stored as 122 °F');
      k.value = '45'; X.change(k);
      near(assert, rec(app).annT.k_steel, 45 / 1.730735, 1e-9, 'k stored in Btu/hr·ft·°F');
      // the rate in the units of its basis (oil well → liquidRate: m³/d); stored canonical bbl/d
      const k1 = app.el('ig_tsf_s1_kind'); k1.value = 'flow'; X.change(k1);
      app.el('pgBody').innerHTML = X.tabHtml(4);
      assert.strictEqual(app.el('ig_tsf_s1_q_u').textContent || app.el('ig_tsf_s1_q_u').innerHTML, 'm³/d', 'rate unit m³/d');
      const q1 = app.el('ig_tsf_s1_q'); q1.value = '159'; X.change(q1);
      near(assert, rec(app).steps[1].q, 159 / 0.158987, 1e-6, '159 m³/d stored as bbl/d');
      const t = text(X.render(null).html);
      assert.ok(t.indexOf('W/m²·K') >= 0, 'U in W/m²·K');
      assert.ok(/Heat loss at that depth [-0-9.,]+ W\/m/.test(t), 'heat loss in W/m'); assert.ok(t.indexOf('Btu/hr/°F') < 0 && t.indexOf('Btu/hr·°F') < 0, 'never the conductance unit of heatTransfer');
      assert.ok(t.indexOf('mm') >= 0 && t.indexOf(' N') >= 0, 'movement in mm, forces in N');
      // a unit switch re-fills the inputs from the stored record
      U.setSystem('imperial'); X.render(null);
      assert.strictEqual(app.el('ig_tsf_s1_thp_psig').value, '5000', 'imperial refill');
      near(assert, parseFloat(app.el('ig_tsf_k_steel').value), 45 / 1.730735, 1e-5, 'k refill');
    },
  },
  {
    name: 'TUI4 layers to Well Performance only on click; a copied Test Data Sheet step becomes the user\'s when edited',
    wp: WP,
    run(app, assert) {
      const W = app.win, X = mount(app), Mm = W.WTS_wp_model;
      X.act('tsf-defaults', null); X.render(null);
      const geo0 = J(Mm.readRaw().rec.geo || {});
      assert.ok(!geo0.layers, 'no layers before the click');
      assert.ok(!Mm.read().well.heat.layers, 'no heat layers read before the click');
      assert.strictEqual(X.act('tsf-layers', null), true);
      const geo1 = J(Mm.readRaw().rec.geo);
      assert.strictEqual(geo1.layers.length, 1);
      assert.deepStrictEqual(geo1.layers[0].slice(0, 2), [0, 10000]);
      near(assert, geo1.layers[0][2], F.CASES.find((c) => c.id === 'A52-NET').expected.Uto, 1e-3, 'U of the fixture completion');
      Object.keys(geo0).forEach((k) => assert.deepStrictEqual(geo1[k], geo0[k], 'geo.' + k + ' kept'));
      const M = Mm.read();
      assert.ok(Array.isArray(M.well.heat.layers) && M.well.heat.layers.length === 1, 'Well Performance reads the layer');
      assert.strictEqual(M.well.heat.U_to, 2, 'the single U is unchanged');
      assert.ok(text(app.el('ig_tsf_res').innerHTML).indexOf('heat-transfer layer') >= 0, 'confirmation shown');
      // a step copied from the Test Data Sheet (the page's button writes them through the same writer) becomes the user's once edited
      const f = W.WTS_wp_integrity.steps.fromTestlog(null, { rows: [{ t: 0, whp_psig: 900, csg_psig: 40, wht_F: 110, period: 'F1', oil: { rate_stbd: 800 } }, { t: 1, whp_psig: 950, csg_psig: 42, wht_F: 112, period: 'F1', oil: { rate_stbd: 820 } }], setup: {} });
      assert.ok(f.ok && f.steps[0].source === 'testlog:F1');
      assert.ok(W.WTS_integrity_page.write({ steps: rec(app).steps.concat(f.steps) }).ok);
      app.el('pgBody').innerHTML = X.tabHtml(4);
      assert.ok(text(X.tabHtml(4)).indexOf('testlog:F1') >= 0, 'source shown');
      const q = app.el('ig_tsf_s2_q'); assert.strictEqual(q.value, 'oil 820 BPD', 'copied rates shown as text with their unit');
      const e2 = app.el('ig_tsf_s2_csg_psig'); assert.ok(e2, 'row 3 input'); e2.value = '100'; X.change(e2);
      assert.strictEqual(rec(app).steps[2].source, 'user');
      assert.deepStrictEqual(rec(app).steps[2].q, J(f.steps[0].q), 'the copied rates stay when another field is edited');
    },
  },
  {
    name: 'TUI5 notes / csv / reset / contract; no pending timer',
    wp: WP,
    run(app, assert) {
      const X = mount(app);
      assert.deepStrictEqual(J(X.csv()), [], 'no steps → no CSV block');
      X.act('tsf-defaults', null);
      const c = X.csv();
      assert.ok(Array.isArray(c) && c.length === 1 && /^Test-string movement/.test(c[0]) && c[0].split('\n').length === 5, 'header + 2 steps + seal line');
      const n = X.notes();
      assert.ok(Array.isArray(n) && n.length >= 2 && n.every((x) => typeof x === 'string' && x.length < 300), 'notes');
      assert.ok(n.join(' ').indexOf('provisional — not verified against a published example') >= 0);
      ['tabHtml', 'render', 'act', 'change', 'notes', 'csv', 'reset'].forEach((f) => assert.strictEqual(typeof X[f], 'function', f));
      X.reset();
      assert.strictEqual(app.el('ig_tsf_res').innerHTML !== undefined, true);
      app.flush(6000);
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timer');
    },
  },
  {
    name: 'TUI6 page host contract: render(ctx) reads ctx.model, fills ctx.box(\'tsf\') and leaves the fallback box empty',
    wp: WP,
    run(app, assert) {
      const W = app.win, X = mount(app);
      X.act('tsf-defaults', null);
      const body = app.el('pgBody');
      body.innerHTML = X.tabHtml(4) + '<div id="ig_res"><div id="ig_res_tsf"></div></div>';
      const M = W.WTS_wp_model.read(), m2 = J(M); m2.integrity.steps[1].thp_psig = 5000;
      const out = X.render({ model: m2, box: (n) => app.el('ig_res_' + n) });
      assert.strictEqual(nost(app.el('ig_res_tsf').innerHTML), nost(out.html), 'host box filled');
      assert.strictEqual(app.el('ig_tsf_res').innerHTML, '', 'fallback box empty');
      assert.ok(text(out.html).indexOf(W.WTS_numFormat.format(-88.9232, 0, 2)) >= 0, 'ctx.model used (the +5,000 psi step: −88.92 in)');
      X.render(null);
      assert.ok(app.el('ig_res_tsf').innerHTML.length > 0 && app.el('ig_tsf_res').innerHTML === '', 'render(null) after an action finds the host box too');
    },
  },
];
