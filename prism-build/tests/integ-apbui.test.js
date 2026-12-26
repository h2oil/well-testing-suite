// Release 5.2 lane 5.2/L3 — tab ⑤ "Annulus pressure" of the Well Integrity page: the extension WTS_integrity_ext.apb (docs/V5X-PLAN.md §5.2.4
// WTS_integrity_ext, §5.2.5; frozen fixture tests/_v5x-52-shapes.js FIXTURE_RECORD / P52-* / RBOX_TITLES). The page host of 5.2/L1 is not in this
// lane, so the extension is driven directly: its markup is mounted in #ig_root of the integrity route and its hooks are called as the host will.
//
//   AU1 built (not the Wave-0 stub), the hook contract, tab 5 only, the frozen rbox title, render() without a context.
//   AU2 the stored fixture APB (annulus A 200 bbl, α 2.5e-4, c 3.125e-6, +100 °F) renders 5,993.6 psig against the allowable 6,528 (MAASP of the
//       5.0 limits), ✓ with margin 534 and the NEAR_LIMIT ⚠; the provisional label, "screening — not a design certification" and the Notes box.
//   AU3 edits write through WTS_integrity_page.write({apb}) only (wts:integrity-changed {keys:['apb']}); the 5.0 annuli and the other 5.2 sub-keys
//       are kept; the chain Add / Remove / kind change; ≤ 20 steps.
//   AU4 verdict lines: no inner collapse rating → ⚠ "collapse rating needed" (never ✓); a rigid annulus → ✗; initial pressure / temperature scalars.
//   AU5 Metric and decimal comma: labels (kPa, m³, °C, 1/°C) and an edit in Metric stores the canonical field value (m³ → bbl, °C ΔT → °F ΔT).
//   AU6 csv(), notes(), worst(), reset() (drops the cache, never writes — 5.2 integration); no pending timer after the edits.
'use strict';

const F = require('./_v5x-52-shapes.js');

const WP = 'V52L3';
const PROV = 'provisional — not verified against a published example';
const J = (o) => JSON.parse(JSON.stringify(o));
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');
const APB = { annuli: [{ name: 'A', V_bbl: 200, fluid: 'custom', alpha: 2.5e-4, c: 3.125e-6, gasV_bbl: 0, ballooning: 'thin', open: false }],
  chain: [{ kind: 'heat', dT: 100, to_psig: null, stepId: null }] };

function setup(app, apb, edit) {
  const rec = J(F.FIXTURE_RECORD);
  rec.integrity.annuli = [J(F.CASES.find((c) => c.id === 'M52-MAASP-A').computeSpec)];
  rec.integrity.apb = J(apb || APB);
  if (edit) edit(rec);
  app.storage.setItem('wts_wellperf_model', JSON.stringify(rec));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
  app.hook.nav('integrity'); app.flush(20);
  return mount(app);
}
function mount(app) {
  const X = app.win.WTS_integrity_ext.apb;
  app.el('ig_root').innerHTML = X.tabHtml(5);
  X.render(); app.flush(5);
  return X;
}
function built(app, assert) {
  const X = app.win.WTS_integrity_ext && app.win.WTS_integrity_ext.apb;
  assert.ok(X && !X.NOT_BUILT, 'WTS_integrity_ext.apb built (not the Wave-0 stub)');
  assert.ok(!(app.win.__V5_STUBS || []).includes('WTS_integrity_ext.apb'), 'not listed in __V5_STUBS');
  return X;
}

module.exports = [
  {
    name: 'AU1 extension contract: built, hooks, tab 5 only, the frozen rbox title "Annulus pressure build-up", render() without a context',
    wp: WP,
    run(app, assert) {
      const X = built(app, assert);
      ['tabHtml', 'render', 'act', 'change', 'notes', 'csv', 'reset'].forEach((k) => assert.strictEqual(typeof X[k], 'function', k));
      [1, 2, 3, 4, 6].forEach((n) => assert.strictEqual(X.tabHtml(n), null, 'tab ' + n));
      setup(app);
      ['ig_apb_setup', 'ig_apb_card', 'ig_apb_res', 'ig_apb_p0', 'ig_apb_t0', 'ig_apb_V_A', 'ig_apb_fl_A', 'ig_apb_bal_A', 'ig_apb_k_0', 'ig_apb_v_0'].forEach((id) => assert.ok(app.el(id), '#' + id));
      const titles = app.findAll('#ig_apb_res .rbox-title').map(txt);
      assert.deepStrictEqual(titles, ['Annulus pressure build-up']);
      assert.ok(F.RBOX_TITLES.includes(titles[0]), 'a frozen §5.2.5 title');
      assert.ok(app.el('ig_apb_card').hasAttribute('data-no-persist'), 'model-backed card is not autosaved');
      assert.ok(/^ig_apb_/.test(app.el('ig_apb_p0').id) && app.el('ig_apb_p0').getAttribute('data-wts-unit-cat') === 'pressureG', 'scalar tagged pressureG');
      assert.strictEqual(X.act('other', null), false, 'unknown action not handled'); assert.strictEqual(X.change({ id: 'ig_x' }), false, 'foreign control not handled');
      X.render(undefined); X.render({});
    },
  },
  {
    name: 'AU2 the fixture APB renders 5,993.6 psig vs the allowable 6,528 (MAASP), ✓ margin 534, NEAR_LIMIT ⚠, provisional + screening labels, Notes',
    wp: WP,
    run(app, assert) {
      built(app, assert); setup(app);
      const t = txt(app.el('ig_apb_res'));
      assert.match(t, /5,993\.6/, 'chain pressure'); assert.match(t, /6,528/, 'allowable'); assert.match(t, /MAASP \(Nodal Analysis, Annuli\)\s*6,528/);
      assert.match(t, /✓ Annulus A: the build-up 5,994 psig is within the allowable 6,528 psi, margin 534 psi/);
      assert.match(t, /⚠ Annulus A: the highest pressure .* within 10 %/, 'NEAR_LIMIT shown');
      assert.ok(t.indexOf(PROV) !== -1 && t.indexOf('screening — not a design certification') !== -1, 'labels');
      assert.match(t, /Notes .*floored at 0 psig .*assumption/); assert.match(t, /T ≤ 260 °F, p ≤ 5,000 psia/); assert.match(t, /uncoupled/);
      assert.match(t, /200 bbl \(entered\)/); assert.match(t, /7,240 \/ 10,000 psi/, 'outer burst / inner collapse');
      assert.ok(app.findAll('#ig_apb_res table.dtable').length >= 1, 'chain table');
    },
  },
  {
    name: 'AU3 edits write only through WTS_integrity_page.write({apb}) (event keys [apb]); 5.0 annuli + other sub-keys kept; chain Add / Remove / kind; ≤ 20',
    wp: WP,
    run(app, assert) {
      const X = built(app, assert), W = app.win;
      setup(app, null, (rec) => { rec.integrity.fluids.packer_ppg = 8.6; });
      const ev = []; app.document.addEventListener('wts:integrity-changed', (e) => ev.push(e.detail && e.detail.keys));
      const P = W.WTS_integrity_page, ow = P.write; const writes = [];
      P.write = function (patch) { writes.push(Object.keys(patch)); return ow.apply(this, arguments); };
      try {
        const v = app.el('ig_apb_v_0'); v.value = '50'; assert.strictEqual(X.change(v), true);
        let I = W.WTS_wp_model.read().integrity;
        assert.strictEqual(I.apb.chain[0].dT, 50, 'ΔT stored'); assert.deepStrictEqual(J(I.annuli), [J(F.CASES.find((c) => c.id === 'M52-MAASP-A').computeSpec)].map((a) => Object.assign({ name: 'A' }, a)), '5.0 annuli kept');
        assert.strictEqual(I.fluids.packer_ppg, 8.6, 'other 5.2 sub-key kept'); assert.strictEqual(I.v52, 1);
        assert.match(txt(app.el('ig_apb_res')), /2,996\.8/, 'result follows (half the ΔT)');
        const vol = app.el('ig_apb_V_A'); vol.value = '100'; X.change(vol);
        assert.strictEqual(W.WTS_wp_model.read().integrity.apb.annuli[0].V_bbl, 100);
        vol.value = ''; X.change(vol); assert.strictEqual(W.WTS_wp_model.read().integrity.apb.annuli[0].V_bbl, null, 'blank = from the strings');
        assert.match(txt(app.el('ig_apb_res')), /263\.63 bbl \(from the strings\)/);
        const fl = app.el('ig_apb_fl_A'); fl.value = 'oil'; X.change(fl); assert.strictEqual(W.WTS_wp_model.read().integrity.apb.annuli[0].fluid, 'oil');
        const onB = app.el('ig_apb_on_B'); onB.checked = true; X.change(onB);
        assert.deepStrictEqual(J(W.WTS_wp_model.read().integrity.apb.annuli.map((a) => a.name)), ['A', 'B'], 'annulus B added');
        assert.match(txt(app.el('ig_apb_res')), /annulus B needs 2 casing strings/, 'B refused on the fixture well (one casing)');
        assert.strictEqual(X.act('apb-add', app.findAll('[data-act="apb-add"]')[0]), true);
        assert.strictEqual(W.WTS_wp_model.read().integrity.apb.chain.length, 2); assert.ok(app.el('ig_apb_k_1'), 'row mounted');
        let k1 = app.el('ig_apb_k_1'); k1.focus(); assert.strictEqual(app.document.activeElement, k1, 'the select has the focus (as in a browser)');
        k1.value = 'bleed'; X.change(k1);
        assert.deepStrictEqual(J(W.WTS_wp_model.read().integrity.apb.chain[1]), { kind: 'bleed', dT: null, to_psig: 0, stepId: null });
        assert.match(txt(app.el('ig_apb_chain')), /psig/, 'the row re-rendered with the pressure unit although the select had the focus');
        k1 = app.el('ig_apb_k_1'); k1.focus(); k1.value = 'step'; X.change(k1);
        assert.ok(app.el('ig_apb_sv_1') && !app.el('ig_apb_v_1'), 'a step row shows the operating-step select');
        k1 = app.el('ig_apb_k_1'); k1.value = 'bleed'; X.change(k1);
        const addB = app.findAll('[data-act="apb-add"]')[0]; addB.focus(); X.act('apb-add', addB); assert.ok(app.el('ig_apb_k_2'), 'Add re-renders with the focus on the button');
        X.act('apb-del', app.findAll('[data-act="apb-del"][data-i="2"]')[0]);
        X.act('apb-del', app.findAll('[data-act="apb-del"][data-i="0"]')[0]);
        assert.strictEqual(W.WTS_wp_model.read().integrity.apb.chain.length, 1); assert.strictEqual(W.WTS_wp_model.read().integrity.apb.chain[0].kind, 'bleed');
        for (let i = 0; i < 25; i++) X.act('apb-add', null);
        assert.strictEqual(W.WTS_wp_model.read().integrity.apb.chain.length, 20, 'capped at 20');
        assert.ok(app.findAll('[data-act="apb-add"]')[0].hasAttribute('disabled'), 'Add disabled at 20');
        assert.ok(writes.length >= 8 && writes.every((k) => k.length === 1 && k[0] === 'apb'), 'only the apb sub-key is written: ' + JSON.stringify(writes));
        assert.ok(ev.length >= 8 && ev.every((k) => Array.isArray(k) && k.join() === 'apb'), 'wts:integrity-changed {keys:[apb]}');
      } finally { P.write = ow; }
    },
  },
  {
    name: 'AU3b nothing stored = annulus A implied: ticking B keeps A, A can be unticked',
    wp: WP,
    run(app, assert) {
      const X = built(app, assert), W = app.win;
      setup(app, { annuli: [], chain: [{ kind: 'heat', dT: 50, to_psig: null, stepId: null }] });
      assert.ok(app.el('ig_apb_on_A').checked && !app.el('ig_apb_on_B').checked, 'A shown as included');
      assert.match(txt(app.el('ig_apb_res')), /Annulus A volume\s*263\.63 bbl/, 'the engine runs A by default');
      const onB = app.el('ig_apb_on_B'); onB.checked = true; X.change(onB);
      assert.deepStrictEqual(J(W.WTS_wp_model.read().integrity.apb.annuli.map((a) => a.name)), ['A', 'B'], 'B joins A');
      const onA = app.el('ig_apb_on_A'); onA.checked = false; X.change(onA);
      assert.deepStrictEqual(J(W.WTS_wp_model.read().integrity.apb.annuli.map((a) => a.name)), ['B'], 'A unticked');
    },
  },
  {
    name: 'AU4 verdict lines: no inner collapse rating → ⚠ collapse rating needed (never ✓); rigid → ✗; the initial pressure / temperature scalars',
    wp: WP,
    run(app, assert) {
      const X = built(app, assert);
      setup(app, { annuli: [Object.assign({}, APB.annuli[0], { ballooning: 'off' })], chain: APB.chain });
      let t = txt(app.el('ig_apb_res'));
      assert.match(t, /✗ Annulus A: the build-up 8,000 psig is above the allowable 6,528 psi/); assert.ok(!/✓ Annulus A/.test(t));
      setup(app, null, (rec) => { rec.integrity.ratings[0].collapse_psi = null; rec.integrity.annuli[0].inner_collapse_psi = null; });
      t = txt(app.el('ig_apb_res'));
      assert.ok(/⚠ Annulus A: within the limits entered, but collapse rating needed/.test(t) && !/✓ Annulus A/.test(t), 'needsRating shown as ⚠: ' + t.slice(0, 300));
      assert.match(t, /collapse rating needed/);
      // scalars: initial pressure +200 psig, read canonical through the units layer
      setup(app);
      const p0 = app.el('ig_apb_p0'); p0.value = '200'; assert.strictEqual(X.change(p0), true);
      assert.match(txt(app.el('ig_apb_res')), /6,193\.6/, 'p0 + build-up');
      const t0 = app.el('ig_apb_t0'); t0.value = '150'; X.change(t0);
      assert.match(txt(app.el('ig_apb_res')), /250/, 'T after +100 from the entered 150 °F');
      assert.ok(!app.win.WTS_wp_model.read().integrity.apb.p0_psig, 'scalars are page values, not stored in the apb rows');
    },
  },
  {
    name: 'AU5 Metric + decimal comma: labels kPa / m³ / °C / 1/°C; an edit in Metric stores the canonical field value',
    wp: WP,
    run(app, assert) {
      const X = built(app, assert), W = app.win;
      setup(app);
      W.WTS_units.setSystem('metric'); W.WTS_a11y.decimalComma(true); app.flush(30);
      if (!app.el('ig_root')) { app.hook.nav('integrity'); app.flush(20); }
      mount(app);
      const card = txt(app.el('ig_apb_card')), res = txt(app.el('ig_apb_res'));
      assert.match(card, /\(m³\)/); assert.match(card, /1\/°C/); assert.match(card, /1\/kPa/);
      assert.match(res, /kPa/); assert.match(res, /m³/); assert.ok(!/psi/.test(res) && !/°F/.test(res) && !/bbl/.test(res), 'no field unit in Metric: ' + res);
      // hand: 5,993.63 psi × 6.89476 = 41,324.6 kPa; 200 bbl × 0.158987 = 31.797 m³ → "31,8" (decimal comma, no groups)
      assert.match(res, /41324,6 kPa\(g\)/, 'pressure in kPa with the decimal comma'); assert.match(res, /31,8 m³/);
      const v = app.el('ig_apb_v_0'); assert.match(v.value, /^55,5+6?$/, 'ΔT shown in °C: ' + v.value);
      v.value = '50'; X.change(v);
      near(assert, W.WTS_wp_model.read().integrity.apb.chain[0].dT, 90, 1e-9, '50 °C ΔT stored as 90 °F');
      const vol = app.el('ig_apb_V_A'); vol.value = '31,797'; X.change(vol);
      near(assert, W.WTS_wp_model.read().integrity.apb.annuli[0].V_bbl, 31.797 / 0.158987, 1e-6, 'm³ → bbl');
      const al = app.el('ig_apb_al_A'); al.value = '4,5e-4'; X.change(al);
      near(assert, W.WTS_wp_model.read().integrity.apb.annuli[0].alpha, 2.5e-4, 1e-12, '1/°C → 1/°F');
      // the set-up scalars in Metric: 1 378,952 kPa(g) = 200 psig (hand 200 × 6.89476); T0 65,556 °C = 150 °F
      const al2 = app.el('ig_apb_al_A'); al2.value = '4,5e-4'; X.change(al2);
      const vv = app.el('ig_apb_v_0'); vv.value = '55,5556'; X.change(vv);
      const p0 = app.el('ig_apb_p0'); p0.value = '1378,952'; X.change(p0);
      const w = X.worst(); near(assert, w.pMax_psig, 200 + 0.025 * (100.00008 / 100) / (3.125e-6 + 1.0460942e-6), 0.05, 'p0 read canonical (psig) from kPa');
      const t0 = app.el('ig_apb_t0'); t0.value = '65,5556'; X.change(t0);
      near(assert, X.last().annuli[0].T0_F, 150, 1e-3, 'T0 read canonical (°F) from °C');
      W.WTS_units.setSystem('imperial'); W.WTS_a11y.decimalComma(false); app.flush(20);
    },
  },
  {
    name: 'AU6 csv(), notes(), worst(), reset(); no pending timer after the edits',
    wp: WP,
    run(app, assert) {
      const X = built(app, assert), W = app.win;
      setup(app);
      const L = X.csv();
      assert.ok(Array.isArray(L) && L.length >= 4, 'csv lines'); assert.ok(L[0].indexOf(PROV) !== -1);
      assert.ok(L.some((l) => /^A,1,heat,100,/.test(l)), 'chain row'); assert.ok(L.some((l) => /^A,6528,/.test(l) && /,ok$/.test(l)), 'limit row');
      const n = X.notes().join(' ');
      ['B_w correlation', 'floored at 0 psig', 'assumption', 'uncoupled', 'steady', 'collapse rating needed'].forEach((s) => assert.ok(n.indexOf(s) !== -1, 'notes: ' + s));
      const w = X.worst(); assert.strictEqual(w.name, 'A'); assert.strictEqual(w.verdict, 'ok'); near(assert, w.pMax_psig, 5993.63, 0.01, 'worst');
      const before = J(W.WTS_wp_model.read().integrity.apb);
      X.reset();
      // 5.2 integration: reset() is the page's "another writer changed the model" hook (project open, well switch) — it drops the cached run and
      // never writes, so the stored rows of a just-opened project survive
      const I = W.WTS_wp_model.read().integrity;
      assert.deepStrictEqual(J(I.apb), before, 'reset keeps the stored APB rows'); assert.ok(Array.isArray(I.annuli) && I.annuli.length === 1, '5.0 annuli kept');
      app.flush(6000);
      assert.strictEqual(app.pendingTimers(), 0, 'no pending timer');
    },
  },
];
