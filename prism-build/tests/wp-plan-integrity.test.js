// Release 5.4 lane 5.4/L1 — the planner and the 5.2 integrity check (docs/V5X-PLAN.md section 5.4 §2 item 9, XR-2: no 5.2 edit; the adopted plan
// carries its doglegs into the 5.2 bending term; WTS_wp_plan.bendingAt delegates to WTS_wp_integrity.bendingStress; fixture PL-B1 = T52-BEND).
//
//   PI1 the 5.2 loads of the fixture well are deep-equal with and without a (not adopted) plan in the record; after adopting a build-hold plan
//       (3 °/100 ft) as the survey, loads shows σ_b = 4,581.49 psi on the 7" casing in the build only; bendingAt = bendingStress = the loads value
//   PI2 doglegAt / bendingAt from the plan when the well has no survey (source 'plan'); PL-B1 2-7/8" at 10 °/100 ft = 6,272.28 psi; the OD defaults
//       to the deepest tubing string, then wp_pl_od; interval convention (md_{k−1}, md_k] as 5.2's _dlsAt
//   PI3 bendingAt only delegates: a spy on bendingStress sees (od, dls) and its answer is returned; without the 5.2 engine → MISSING_ENGINE
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-54-shapes.js'));
const F52 = require(path.join(__dirname, '_v5x-52-shapes.js'));

const WP = 'V54L1';
const J = (o) => JSON.parse(JSON.stringify(o));
const near = (assert, got, want, tol, m) => assert.ok(typeof got === 'number' && Math.abs(got - want) <= tol, m + ': ' + got + ' vs ' + want + ' (tol ' + tol + ')');
const T1 = F.PL_F1_buildHold.input.target;
const PLAN = { legs: [{ type: 'hold', toMd: 2000 }, { type: 'toTarget', target: 'T1', dls: 3 }], targets: [T1], datumAt: { datum: 'RKB', datumOffset_ft: 0 } };
function seed(app) {
  app.storage.setItem('wts_wellperf_model', JSON.stringify(F52.FIXTURE_RECORD));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F52.FIXTURE_SCALARS }));
}
const built = (W, assert) => assert.ok(W.WTS_wp_plan && !W.WTS_wp_plan.NOT_BUILT, 'WTS_wp_plan is built (not the Wave-0 stub)');

module.exports = [
  {
    name: 'PI1 5.2 loads unchanged by a plan in the record; adopting a 3 °/100 ft build-hold puts σ_b = 4,581.49 psi on the 7" casing in the build only; bendingAt = loads',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_wp_integrity, Mm = W.WTS_wp_model, P = W.WTS_wp_plan; built(W, assert);
      seed(app);
      const L0 = J(I.loads(Mm.read(), { solve: false }));
      assert.ok(L0.ok);
      assert.ok(Mm.write(app.toWin({ plan: PLAN })).ok, 'plan stored, not adopted');
      const M1 = Mm.read(); assert.ok(M1.plan && M1.planOpts, 'plan present');
      assert.deepStrictEqual(J(I.loads(M1, { solve: false })), L0, '5.2 loads deep-equal with a plan that is not adopted');
      // adopt: design → adoptRows → the survey (what "Use the plan as the survey" writes)
      const D = P.design(M1.plan, { survey: M1.well.survey }), A = P.adoptRows(D);
      assert.ok(D.ok && A.ok, 'designed and adopted'); assert.ok(Mm.write(app.toWin({ survey: A.rows })).ok);
      const M = Mm.read(), L = I.loads(M, { solve: false }), eob = D.legs.find((l) => l.type === 'curve').md1;
      assert.ok(L.ok && L.warnings.some((x) => x.code === 'BENDING_ON'), 'bending on (O52-7)');
      const tl = L.cases.find((c) => c.id === 'tleak' && /^casing/.test(c.string));
      const inB = tl.pts.filter((x) => x.md > 2000 + 1e-6 && x.md <= eob - 1e-3), out = tl.pts.filter((x) => x.md <= 2000 || x.md > eob + 1e-3);
      assert.ok(inB.length >= 2, 'points in the build');
      inB.forEach((x) => { near(assert, x.sb, F.PL_B1_bending.casing7in_dls3, 0.05, 'σ_b at ' + x.md); });
      out.forEach((x) => assert.ok(x.sb < 1e-6, 'no bending at ' + x.md + ' (' + x.sb + ')'));
      inB.forEach((x) => {
        const b = P.bendingAt(M, x.md, 7);
        assert.ok(b.ok && b.source === 'survey' && b.provisional === true, 'bendingAt ok');
        near(assert, b.sigma_psi, x.sb, 1e-9, 'bendingAt = the 5.2 loads value at ' + x.md);
        near(assert, b.sigma_psi, I.bendingStress(7, b.dls), 1e-12, '= bendingStress');
      });
      // no OD given: the deepest tubing string (3.5" in the fixture)
      const bt = P.bendingAt(M, 2500); assert.strictEqual(bt.od_in, 3.5); near(assert, bt.sigma_psi, I.bendingStress(3.5, bt.dls), 1e-12, 'tubing OD default');
    },
  },
  {
    name: 'PI2 doglegAt / bendingAt from the plan when the well has no survey; PL-B1 2-7/8" at 10 °/100 ft = 6,272.28 psi; OD order (argument, wp_pl_od, deepest tubing); interval convention',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model, P = W.WTS_wp_plan, I = W.WTS_wp_integrity; built(W, assert);
      assert.ok(Mm.write(app.toWin({ strings: [{ kind: 'tubing', id: 2.441, od: 2.875, topMd: 0, botMd: 5000 }], plan: { legs: [{ type: 'hold', toMd: 1000 }, { type: 'curve', dls: 10, toInc: 60, toAzi: 0 }, { type: 'hold', len: 1000 }] } })).ok);
      const M = Mm.read();
      const d0 = P.doglegAt(M, 900), d1 = P.doglegAt(M, 1300), d2 = P.doglegAt(M, 1700);
      assert.strictEqual(d1.source, 'plan'); near(assert, d0.dls, 0, 1e-12, 'vertical part'); near(assert, d1.dls, 10, 1e-9, 'in the build'); near(assert, d2.dls, 0, 1e-9, 'hold after EOB (1,600)');
      near(assert, d1.inc, 30, 1e-6, 'inclination at 1,300 ft');
      const b = P.bendingAt(M, 1300);
      assert.ok(b.ok); assert.strictEqual(b.od_in, 2.875, 'deepest tubing'); near(assert, b.sigma_psi, F.PL_B1_bending.tubing2875_dls10, 0.005, 'PL-B1 2-7/8" at 10');
      near(assert, P.bendingAt(M, 1300, 7).sigma_psi, 218.166 * 7 * 10, 0.05, 'argument OD');
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: { wp_pl_od: '4.5' } }));
      assert.strictEqual(P.bendingAt(Mm.read(), 1300).od_in, 4.5, 'wp_pl_od before the tubing');
      // interval convention: the station at MD k belongs to the interval ending there (5.2 _dlsAt)
      near(assert, P.doglegAt(M, 1000).dls, 0, 1e-12, 'KOP station: the interval above'); near(assert, P.doglegAt(M, 1600).dls, 10, 1e-9, 'EOB station: the build');
      near(assert, I.bendingStress.K, F.PL_B1_bending.k, 1e-3, 'K = 218.166');
    },
  },
  {
    name: 'PI3 bendingAt delegates to WTS_wp_integrity.bendingStress (a spy sees od and dls; its answer is returned); without the 5.2 engine → MISSING_ENGINE',
    wp: WP,
    run(app, assert) {
      const W = app.win, Mm = W.WTS_wp_model, P = W.WTS_wp_plan; built(W, assert);
      assert.ok(Mm.write(app.toWin({ survey: [[0, 0, 0], [1000, 0, 0], [1300, 9, 90]] })).ok);
      const I = W.WTS_wp_integrity, orig = I.bendingStress, calls = [];
      I.bendingStress = function (od, dls) { calls.push([od, dls]); return 12345; };
      try {
        const b = P.bendingAt(Mm.read(), 1200, 5.5);
        assert.strictEqual(b.sigma_psi, 12345, 'the 5.2 answer'); assert.strictEqual(calls.length, 1);
        assert.strictEqual(calls[0][0], 5.5); near(assert, calls[0][1], 3, 1e-9, 'DLS handed over');
      } finally { I.bendingStress = orig; }
      const save = W.WTS_wp_integrity; W.WTS_wp_integrity = undefined;
      try { assert.strictEqual(P.bendingAt(Mm.read(), 1200, 5.5).code, 'MISSING_ENGINE'); } finally { W.WTS_wp_integrity = save; }
      assert.ok(!/218\.166/.test(require('fs').readFileSync(path.join(__dirname, '..', '49-calc-wp-plan.js'), 'utf8').split('// === SELF-TEST ===')[0].replace(/\/\/[^\n]*/g, '')), 'no second copy of the bending constant in the engine code (XR-2)');
    },
  },
];
