// Release 5.2 lane 5.2/L1 — pipe ratings (docs/V5X-PLAN.md §5.2.4, §5.2.6, §5.2.7 I1; fixture tests/_v5x-52-shapes.js R52-*).
//
//   IR1 R52-BARLOW-C / -T, R52-AXIAL-C: Barlow 87.5 % wall 7,240.0 / 10,160.0 psi, A_s 7.54911 in², body yield 603,928.7 lbf; the sources;
//       verified:false with the provisional label; hand arithmetic next to every engine value.
//   IR2 R52-LAME-FIELD: D/t 19.33702 and lameYield_psi 7,846.39 are ENGINE FIELDS ONLY — never on the page, in the CSV or the report model.
//   IR3 R52-COLLAPSE-NULL: no collapse rating → the evacuation case answers sf null and verdict needsRating ("⚠ collapse rating needed"),
//       never ok / ✓; an entered rating closes it (L52-EVAC 1.03726).
//   IR4 entered / table sources (RATING_SOURCE): an entered burst wins over Barlow; tension entered or body yield; grade → minimum yield
//       from the 5.0 GRADES; bad pipes refused without throwing.
//   IR5 the 5.0 annulus limits take the I1 ratings only when the 5.2 ratings sub-key exists (V52-D3); entered annulus values win.
//   IR6 validateRec (5.0 file, extended for the 5.2 sub-keys, W0-C3): non-destructive cleaning; v52 / unknown keys / other lanes' shapes kept.
'use strict';

const F = require('./_v5x-52-shapes.js');
const WP = 'V52L1';
const PROV = 'provisional — not verified against a published example';
const J = (o) => JSON.parse(JSON.stringify(o));
const caseOf = (id) => F.CASES.find((c) => c.id === id);
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');
function built(app, assert) {
  const I = app.win.WTS_wp_integrity;
  ['ratings', 'loads', 'triaxial', 'sithp', 'bendingStress'].forEach((f) => assert.ok(typeof I[f] === 'function' && !I[f].NOT_BUILT, 'WTS_wp_integrity.' + f + ' built (not the Wave-0 stub)'));
  assert.ok(!(app.win.__V5_STUBS || []).includes('WTS_wp_integrity:loads'), 'not listed as a stub');
}
function seed(app, mut) {
  const rec = J(F.FIXTURE_RECORD);
  if (mut) mut(rec);
  app.storage.setItem('wts_wellperf_model', JSON.stringify(rec));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
  return app.win.WTS_wp_model.read();
}

module.exports = [
  {
    name: 'IR1 R52-BARLOW-C / -T and R52-AXIAL-C: Barlow 7,240.0 / 10,160.0 psi, A_s 7.54911 in², body yield 603,928.7 lbf (hand arithmetic)',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const I = app.win.WTS_wp_integrity;
      const c = I.ratings(F.PIPES.cas7_26_L80), t = I.ratings(F.PIPES.tub35_93_L80);
      assert.ok(c.ok && t.ok);
      near(assert, c.burst_psi, caseOf('R52-BARLOW-C').expected.burst_psi, caseOf('R52-BARLOW-C').tol, 'R52-BARLOW-C');
      near(assert, c.burst_psi, 0.875 * 2 * 80000 * 0.362 / 7, 1e-6, 'hand Barlow casing');
      near(assert, t.burst_psi, caseOf('R52-BARLOW-T').expected.burst_psi, caseOf('R52-BARLOW-T').tol, 'R52-BARLOW-T');
      near(assert, t.burst_psi, 0.875 * 2 * 80000 * 0.254 / 3.5, 1e-6, 'hand Barlow tubing');
      assert.strictEqual(c.burstSource, 'barlow');
      const ax = caseOf('R52-AXIAL-C');
      near(assert, c.As_in2, ax.expected.As_in2, ax.tol.As_in2, 'A_s');
      near(assert, c.tension_lbf, ax.expected.bodyYield_lbf, ax.tol.bodyYield_lbf, 'body yield');
      near(assert, c.tension_lbf, Math.PI / 4 * (49 - 6.276 * 6.276) * 80000, 1e-6, 'hand body yield');
      assert.strictEqual(c.tensionSource, 'bodyYield');
      assert.strictEqual(c.verified, false); assert.strictEqual(c.label, PROV);
      // wall from the ID (the model strings carry id + wall); id from the wall
      near(assert, I.ratings({ od_in: 7, wall_in: 0.362, Yp_psi: 80000 }).id_in, 6.276, 1e-9, 'ID from the wall');
    },
  },
  {
    name: 'IR2 R52-LAME-FIELD: D/t 19.33702, lameYield_psi 7,846.39 — an engine field only, never on the page, in the CSV or the report model',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const W = app.win, I = W.WTS_wp_integrity, k = caseOf('R52-LAME-FIELD');
      const c = I.ratings(F.PIPES.cas7_26_L80);
      near(assert, c.Dt, k.expected.Dt, k.tol.Dt, 'D/t');
      near(assert, c.lameYield_psi, k.expected.lameYield_psi, k.tol.lameYield_psi, 'lameYield_psi');
      near(assert, c.lameYield_psi, 2 * 80000 * (7 / 0.362 - 1) / Math.pow(7 / 0.362, 2), 1e-6, 'hand 2·Yp·(D/t − 1)/(D/t)²');
      assert.strictEqual(k.expected.displayed, false);
      seed(app);
      app.hook.nav('integrity'); app.flush(200);
      const html = app.el('pgBody').innerHTML, csv = W.WTS_integrity_page.csv(), rep = JSON.stringify(W.collectPageReport(app.el('pgBody'), { charts: false }));
      const forms = ['7846', '7,846', '7 846', 'lameYield', 'Lamé yield'];
      forms.forEach((f) => { assert.ok(html.indexOf(f) === -1, 'page has no ' + f); assert.ok(csv.indexOf(f) === -1, 'CSV has no ' + f); assert.ok(rep.indexOf(f) === -1, 'report has no ' + f); });
      assert.ok(csv.split('\n').length > 50, 'the CSV lists every point');
    },
  },
  {
    name: 'IR3 R52-COLLAPSE-NULL: no collapse rating → sf null and needsRating ("⚠ collapse rating needed"), never ✓; L52-EVAC 1.03726 with the entered 5,000',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const W = app.win, I = W.WTS_wp_integrity, k = caseOf('R52-COLLAPSE-NULL');
      const M = seed(app);
      assert.strictEqual(M.integrity.ratings[1].collapse_psi, k.input.collapse_psi, 'the fixture casing has no collapse rating');
      const L = I.loads(M, { solve: false });
      const ev = L.cases.find((c) => c.id === 'evac');
      assert.strictEqual(ev.verdict, k.expected.verdict); assert.strictEqual(ev.ok, false, 'never ok');
      assert.strictEqual(ev.governing.kind, 'collapse'); assert.strictEqual(ev.governing.sf, k.expected.evacSf);
      ev.pts.filter((p) => p.dp < 0).forEach((p) => { assert.strictEqual(p.sf.collapse, null, 'sf null at ' + p.md); assert.notStrictEqual(p.verdict, 'ok'); });
      assert.strictEqual(L.verdict, 'needsRating', 'the page verdict is open, not passed');
      assert.ok(I.ratings(F.PIPES.cas7_26_L80).warnings.some((w) => w.code === 'COLLAPSE_RATING_NEEDED'));
      app.hook.nav('integrity'); app.flush(200);
      const sum = app.findAll('#ig_res .rbox').find((b) => /Integrity summary/.test(b.textContent)).textContent;
      assert.ok(/⚠ collapse rating needed/.test(sum), 'summary says collapse rating needed');
      assert.ok(!/✓ every load case/.test(sum), 'never ✓ with an open collapse check');
      assert.strictEqual(W.WTS_state.integrity.verdict, 'needsRating');
      // an entered rating closes it: L52-EVAC
      const e = caseOf('L52-EVAC');
      const M2 = seed(app, (r) => { r.integrity.ratings[1].collapse_psi = e.input.collapse_psi_user; r.integrity.ratings[1].source = 'user'; });
      const ev2 = I.loads(M2, { solve: false }).cases.find((c) => c.id === 'evac');
      const shoe = ev2.pts[ev2.pts.length - 1];
      near(assert, -shoe.dp, e.expected.pc, e.tol, 'collapse load at the shoe');
      near(assert, -shoe.dp, 0.052 * 9 * 10300, 1e-9, 'hand 0.468·10,300');
      assert.strictEqual(ev2.governing.md, e.expected.govMd); assert.strictEqual(ev2.governing.kind, 'collapse');
      near(assert, ev2.governing.sf, e.expected.sf, e.tol, 'SF'); near(assert, ev2.governing.sf, 5000 / (0.468 * 10300), 1e-9, 'hand SF');
      assert.strictEqual(ev2.verdict, 'ok');
    },
  },
  {
    name: 'IR4 entered / table sources, grade → 5.0 GRADES minimum yield, tension entered or body yield; bad pipes refused without throwing',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const I = app.win.WTS_wp_integrity;
      const u = I.ratings({ od_in: 7, id_in: 6.276, grade: 'p110', burst_psi: 9000, collapse_psi: 6000, tension_lbf: 500000 });
      assert.strictEqual(u.Yp_psi, I.GRADES.P110, 'grade → the 5.0 GRADES (case-insensitive)');
      assert.deepStrictEqual([u.burst_psi, u.burstSource, u.collapse_psi, u.collapseSource, u.tension_lbf, u.tensionSource], [9000, 'user', 6000, 'user', 500000, 'user']);
      const t = I.ratings({ od_in: 7, id_in: 6.276, Yp_psi: 80000, burst_psi: 7000, burstSource: 'table', collapse_psi: 5410, collapseSource: 'table' });
      assert.deepStrictEqual([t.burstSource, t.collapseSource], ['table', 'table'], "'table' kept for a standard table (RATING_SOURCE)");
      assert.deepStrictEqual(J(F.RATING_SOURCE.values), ['barlow', 'user', 'table']);
      const n = I.ratings({ od_in: 7, id_in: 6.276 });
      assert.ok(n.ok && n.Yp_psi === null && n.burst_psi === null && n.tension_lbf === null, 'no grade: no Barlow, no body yield');
      assert.ok(n.warnings.some((w) => w.code === 'NO_GRADE'));
      [null, {}, { od_in: 7 }, { od_in: 7, id_in: 8 }, { od_in: 'x', id_in: 6 }].forEach((p) => { const r = I.ratings(p); assert.strictEqual(r.ok, false, JSON.stringify(p)); assert.strictEqual(r.code, 'BAD_PIPE'); });
      // pipeFor: the model string + its rating row + the nominal weight from the catalogue (same OD / ID) — 26 and 9.3 lb/ft
      const rec = J(F.FIXTURE_RECORD);
      app.storage.setItem('wts_wellperf_model', JSON.stringify(rec)); app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
      const M = app.win.WTS_wp_model.read();
      assert.deepStrictEqual([I.pipeFor(M, 1).lbft, I.pipeFor(M, 1).weightSource, I.pipeFor(M, 0).lbft], [26, 'catalogue', 9.3]);
      const Mc = J(M); Mc.well.strings[1].id = 6.2; const P = I.pipeFor(Mc, 1);   // read() is frozen: a copy
      assert.strictEqual(P.weightSource, 'area', 'no catalogue row → plain-end steel');
      near(assert, P.lbft, 490 / 144 * Math.PI / 4 * (49 - 6.2 * 6.2), 1e-9, 'hand 490/144 · A_s');
    },
  },
  {
    name: 'IR5 the 5.0 annulus limits take the I1 ratings only when the 5.2 ratings sub-key exists (V52-D3); an entered annulus value wins',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const I = app.win.WTS_wp_integrity;
      const ann = { name: 'A', G_ann_psi_ft: 0.4472, G_back_psi_ft: 0.465, bottom_tvd_ft: 10000, G_in_psi_ft: 0.1, wellhead_psi: 10000, DF_burst: 1.1, DF_collapse: 1 };
      const M = seed(app, (r) => { r.integrity.annuli = [ann]; });
      const C = I.compute(M), a = C.annuli[0], m = caseOf('M52-MAASP-A');
      // annulus A: outer = the 7" casing (Barlow from its L80 rating row), inner = the tubing (entered collapse 10,000)
      Object.keys(m.expected.limits).forEach((k) => near(assert, a.limits.find((l) => l.kind === k).psi, m.expected.limits[k], m.tol, 'limit ' + k + ' from the ratings'));
      assert.strictEqual(a.governing, m.expected.governing); near(assert, a.maasp_psi, m.expected.maasp, m.tol, 'MAASP 6,528.0');
      assert.ok(/Barlow/.test(a.limits.find((l) => l.kind === 'burst').basis), 'basis names Barlow');
      // the same limits through the shipped compute with the fixture's explicit spec (5.2 reuses, never recomputes)
      assert.deepStrictEqual(J(I.compute(null, { annuli: [J(m.computeSpec)] }).annuli[0].limits.map((l) => l.psi)), J(a.limits.map((l) => l.psi)));
      // entered values win
      const M2 = seed(app, (r) => { r.integrity.annuli = [Object.assign({}, ann, { outer_burst_psi: 7000, inner_collapse_psi: 9000 })]; });
      const a2 = I.compute(M2).annuli[0];
      near(assert, a2.limits.find((l) => l.kind === 'burst').psi, 7000 / 1.1, 0.01, 'entered burst wins');
      near(assert, a2.limits.find((l) => l.kind === 'collapse').psi, 9000 - 0.3472 * 10000, 0.01, 'entered collapse wins');
      // without the ratings sub-key: exactly the 5.0 result (no burst / collapse limit from the strings)
      const M3 = seed(app, (r) => { r.integrity = { v: 1, annuli: [ann] }; });
      const a3 = I.compute(M3).annuli[0];
      assert.deepStrictEqual(J(a3.limits.map((l) => l.kind)), ['wellhead'], '5.0: no rating entered → wellhead only');
    },
  },
  {
    name: 'IR6 validateRec cleans the 5.2 sub-keys without normalising: numbers coerced, bad enums dropped, wrong shapes removed; v52 / unknown keys / other lanes kept',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const I = app.win.WTS_wp_integrity;
      const fx = J(F.FIXTURE_MODEL.integrity);
      assert.deepStrictEqual(J(I.validateRec(fx).rec), fx, 'the fixture record passes unchanged');
      const r = I.validateRec({ v: 1, v52: { loads: [1, 2, 3] }, foo: 'bar', df: { burst: '1.2', tension: 'x' }, fluids: { packer_ppg: '8,6', backup: 'nonsense' },
        packer: { md: '10000', type: 'weird', slackoff_lbf: 0 }, loads: { use: 'tleak', pTest_psig: 3000 }, ratings: [{ str: '1', grade: 'L-80', Yp_psi: '80000', source: 'odd', extra: 7 }, 'junk'],
        steps: [{ id: 's1', kind: 'custom', note: 'kept as is' }], apb: { annuli: [{ name: 'A' }], chain: [] }, annT: { k_steel: 26 } });
      assert.ok(r.ok);
      const o = J(r.rec);
      assert.deepStrictEqual(o.v52, { loads: [1, 2, 3] }); assert.strictEqual(o.foo, 'bar');
      assert.deepStrictEqual(o.df, { burst: 1.2, tension: null }); assert.deepStrictEqual(o.fluids, { packer_ppg: 8.6 });
      assert.deepStrictEqual(o.packer, { md: 10000, slackoff_lbf: 0 }); assert.deepStrictEqual(o.loads, { pTest_psig: 3000 });
      assert.deepStrictEqual(o.ratings, [{ str: 1, grade: 'L80', Yp_psi: 80000, extra: 7 }]);
      assert.deepStrictEqual(o.steps, [{ id: 's1', kind: 'custom', note: 'kept as is' }]); assert.deepStrictEqual(o.apb, { annuli: [{ name: 'A' }], chain: [] }); assert.deepStrictEqual(o.annT, { k_steel: 26 });
      const w = I.validateRec({ v: 1, ratings: { str: 1 }, steps: { a: 1 }, df: [1] });
      assert.ok(w.ok && !('ratings' in w.rec) && !('steps' in w.rec) && !('df' in w.rec));
      assert.ok(w.warnings.some((x) => x.code === 'INTEGRITY_52_SHAPE'), 'wrong shapes are said');
      const big = I.validateRec({ v: 1, steps: [{ id: 's', note: 'x'.repeat(25000) }] });
      assert.strictEqual(big.ok, false); assert.ok(big.warnings.some((x) => x.code === 'INTEGRITY_TOO_BIG'), 'the 24 kB cap still holds');
    },
  },
];
