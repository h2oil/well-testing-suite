// Release 5.2 lane 5.2/L2 — test-string movement, packer forces and space-out (docs/V5X-PLAN.md §5.2.4, §5.2.7 I2, §5.2.8;
// fixture tests/_v5x-52-shapes.js T52-*). Every value is checked against the fixture's own expected numbers and tolerances, through the
// shipped well model (FIXTURE_RECORD + FIXTURE_SCALARS → WTS_wp_model.read()) and WTS_wp_integrity.stringForces.
//
//   TSF1  T52-AREAS / T52-STEP1, free packer: areas, I, r_c, w, ΔL1..ΔL4, F_f, n, free total, restraint forces F1 / F3 / F4
//   TSF2  T52-STEP1 anchored + T52-STEP1-BOTTOM: F_pk, ΔL2 = 0, F_b free / anchored, Lamé, VME, SF, packer-to-casing load
//   TSF3  T52-HEAT-FREE / T52-HEAT-LANDED: +60 °F, free (no buckling) and landed (set-down, buckling, neutral point, F4 restraint)
//   TSF4  T52-SPACEOUT: free envelope over all steps (governing pair), landed + 20,000 lbf slack-off (locator, no downward travel),
//         SLACKOFF_NEEDS_LOCATOR on free and anchored packers
//   TSF5  T52-BUCKLE-CRIT (onset loads at 30°) and the buckling state on a 30° well
//   TSF6  sign rule and set-relative chaining (order / extra steps do not change a step; a step equal to the set state moves nothing)
//   TSF7  combination string: two identical rows = one string (bit for bit within 1e-9); a 2-7/8" × 3-1/2" string = hand arithmetic
//         (cross-over piston force, ballooning per section, buckling in the bottom section)
//   TSF8  deviated well: TVD for the hydrostatics and the weight, MD for every length (temperature, Hooke)
//   TSF9  resolver: pressures from the step fields and the fluid defaults, NO_TRAVERSE / a traverse shape, relaxation temperature
//         of a flow step (ΔT̄ from WTS_wp_well.relax), the shutIn source of the fluid column, packer depth fallback, Yp from ratings
//   TSF10 steps.fromTestlog (last computed row of each period, source testlog:<id>, kinds), errors that never throw, budget ≤ 15 ms/step,
//         the stub is gone (__V5_STUBS) and the methods are queued provisional
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-52-shapes.js'));

const WP = 'V52L2';
const J = (o) => JSON.parse(JSON.stringify(o));
const caseOf = (id) => F.CASES.find((c) => c.id === id);
const tolOf = (c, k) => (typeof c.tol === 'number' ? c.tol : (c.tol && c.tol[k] != null ? c.tol[k] : 0.05));
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');
const ck = (assert, id, k, got) => { const c = caseOf(id); near(assert, got, c.expected[k], tolOf(c, k), id + ' ' + k); };

function seed(app) {
  app.storage.setItem('wts_wellperf_model', JSON.stringify(F.FIXTURE_RECORD));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: F.FIXTURE_SCALARS }));
  return J(app.win.WTS_wp_model.read());
}
// the fixture steps: set = balanced 8.6 ppg both sides; step 1 = +5,000 psi tubing at surface, ΔT̄ −30 °F; heat = +60 °F, no pressure change
const STEPS = [{ id: 'set', kind: 'set', thp_psig: 0, csg_psig: 0 }, { id: 'step1', kind: 'test', thp_psig: 5000, csg_psig: 0 }, { id: 'heat+60', kind: 'test', thp_psig: 0, csg_psig: 0 }];
const DT = { dTbar: { step1: -30, 'heat+60': 60 } };
function withPacker(M, p) { const m = J(M); m.integrity.packer = Object.assign({}, m.integrity.packer, p); return m; }
function stepOf(r, id) { return r.steps.find((s) => s.id === id); }

module.exports = [
  {
    name: 'TSF1 T52-AREAS / T52-STEP1 free packer: geometry, the four effects, fictitious force, neutral point, free total, restraint forces',
    wp: WP,
    run(app, assert) {
      const M = seed(app), I = app.win.WTS_wp_integrity;
      const r = I.stringForces(M, J(STEPS), DT);
      assert.ok(r && r.ok, 'stringForces ok: ' + JSON.stringify(r && (r.errors || r.code)));
      assert.strictEqual(r.verified, false); assert.strictEqual(r.label, 'provisional — not verified against a published example');
      const g = r.geom;
      ck(assert, 'T52-AREAS', 'Ao', g.Ao); ck(assert, 'T52-AREAS', 'Ai', g.Ai); ck(assert, 'T52-AREAS', 'Ap', g.Ap); ck(assert, 'T52-AREAS', 'As', g.As);
      ck(assert, 'T52-AREAS', 'I_in4', g.I); ck(assert, 'T52-AREAS', 'rc_in', g.rc); ck(assert, 'T52-AREAS', 'w_lbin', g.w);
      assert.strictEqual(g.sections[0].wAir_lbft, 9.3, 'nominal weight from the catalogue (tubKey null → matched by OD / ID)');
      const s = stepOf(r, 'step1');
      assert.strictEqual(s.mode, 'free');
      ck(assert, 'T52-STEP1', 'dL1', s.dL.piston); ck(assert, 'T52-STEP1', 'dL3', s.dL.balloon); ck(assert, 'T52-STEP1', 'dL4', s.dL.temp);
      ck(assert, 'T52-STEP1', 'Ff', s.Ff); ck(assert, 'T52-STEP1', 'nFt', s.nFt); ck(assert, 'T52-STEP1', 'dL2', s.dL.buckle);
      ck(assert, 'T52-STEP1', 'dLfree', s.dL.total); ck(assert, 'T52-STEP1', 'dLfree', s.dLfree);
      ck(assert, 'T52-STEP1', 'F1', s.F.piston); ck(assert, 'T52-STEP1', 'F3', s.F.balloon); ck(assert, 'T52-STEP1', 'F4', s.F.temp);
      near(assert, s.dTbar, -30, 1e-9, 'ΔT̄ of step 1');
      assert.strictEqual(s.Fpk, 0, 'free packer carries no force');
      near(assert, s.pk.pi, 9472, 1e-6, 'p_i at the packer'); near(assert, s.pk.po, 4472, 1e-6, 'p_o at the packer');
      ck(assert, 'T52-STEP1-BOTTOM', 'FbFree', s.bottom.Fb);
      const set = stepOf(r, 'set');
      assert.deepStrictEqual([set.dL.total, set.dL.piston, set.dL.buckle], [0, 0, 0], 'the set step moves nothing');
    },
  },
  {
    name: 'TSF2 T52-STEP1 anchored + T52-STEP1-BOTTOM: packer force, no buckling, tubing-bottom stresses, SF, packer-to-casing load',
    wp: WP,
    run(app, assert) {
      const M = withPacker(seed(app), { type: 'anchored' }), I = app.win.WTS_wp_integrity;
      const r = I.stringForces(M, J(STEPS), DT);
      assert.ok(r.ok, JSON.stringify(r.errors));
      const s = stepOf(r, 'step1');
      assert.strictEqual(s.mode, 'anchored');
      ck(assert, 'T52-STEP1', 'FpkAnchored', s.Fpk);
      near(assert, s.dL.buckle, 0, 0, 'T52-STEP1 dL2Anchored (F_f − F_pk < 0: no buckling)');
      assert.strictEqual(s.dL.total, 0, 'an anchored seal does not move');
      assert.strictEqual(s.buckling.state, 'none');
      const B = caseOf('T52-STEP1-BOTTOM').expected;
      ck(assert, 'T52-STEP1-BOTTOM', 'FbAnchored', s.bottom.Fb); ck(assert, 'T52-STEP1-BOTTOM', 'sigmaA', s.bottom.sa);
      ck(assert, 'T52-STEP1-BOTTOM', 'st', s.bottom.st); ck(assert, 'T52-STEP1-BOTTOM', 'sr', s.bottom.sr);
      ck(assert, 'T52-STEP1-BOTTOM', 'pi', s.bottom.pi); ck(assert, 'T52-STEP1-BOTTOM', 'po', s.bottom.po);
      ck(assert, 'T52-STEP1-BOTTOM', 'vme', s.bottom.vme); ck(assert, 'T52-STEP1-BOTTOM', 'sf', s.bottom.sf);
      ck(assert, 'T52-STEP1-BOTTOM', 'FpackerToCasing', s.packerToCasing);
      near(assert, s.bottom.sigmaB, 0, 0, 'no buckling bending stress without buckling');
      assert.ok(B.FbAnchored > 0 && s.Fpk > 0, 'tension: the packer pulls the tubing down (F_pk > 0)');
      // the free run's packer-to-casing load is the pressure term alone
      const rf = I.stringForces(seed(app), J(STEPS), DT);
      near(assert, stepOf(rf, 'step1').packerToCasing, B.FpackerToCasing - caseOf('T52-STEP1').expected.FpkAnchored, 0.5, 'free: (p_i − p_o)(A_c − A_p) only');
    },
  },
  {
    name: 'TSF3 T52-HEAT-FREE / T52-HEAT-LANDED: +60 °F free (no buckling) and landed (set-down, buckling, neutral point)',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity, M = seed(app);
      const rf = I.stringForces(M, J(STEPS), DT), h = stepOf(rf, 'heat+60');
      ck(assert, 'T52-HEAT-FREE', 'dL4', h.dL.temp); ck(assert, 'T52-HEAT-FREE', 'Ff', h.Ff); ck(assert, 'T52-HEAT-FREE', 'dL2', h.dL.buckle); ck(assert, 'T52-HEAT-FREE', 'dLfree', h.dL.total);
      const rl = I.stringForces(withPacker(M, { type: 'landed' }), J(STEPS), DT), l = stepOf(rl, 'heat+60');
      assert.strictEqual(l.mode, 'landed', 'elongation stopped by the locator');
      ck(assert, 'T52-HEAT-LANDED', 'dL4', l.dL.temp); ck(assert, 'T52-HEAT-LANDED', 'FpkLanded', l.Fpk);
      ck(assert, 'T52-HEAT-LANDED', 'dL2', l.dL.buckle); ck(assert, 'T52-HEAT-LANDED', 'nFt', l.nFt); ck(assert, 'T52-HEAT-LANDED', 'F4restraint', l.F.temp);
      assert.strictEqual(l.dL.total, 0, 'landed: no movement while set down');
      assert.ok(l.Fpk < 0 && l.buckling.state === 'helical', 'set-down force (< 0) buckles the vertical string');
      assert.ok(l.bottom.sigmaB > 0, 'buckling bending stress D·r_c·F/(4I) enters the bottom VME');
      near(assert, l.bottom.sigmaB, 3.5 * 1.388 * -l.Fpk / (4 * rl.geom.I), 1e-6, 'σ_b = D·r_c·F/(4I)');
      // step 1 on the landed packer: shortening → the locator lifts off, the seal moves up freely
      const s1 = stepOf(rl, 'step1');
      assert.strictEqual(s1.mode, 'landed-free'); ck(assert, 'T52-STEP1', 'dLfree', s1.dL.total);
    },
  },
  {
    name: 'TSF4 T52-SPACEOUT: free envelope over all steps, landed + slack-off 20,000 lbf, SLACKOFF_NEEDS_LOCATOR',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity, M = seed(app), E = caseOf('T52-SPACEOUT').expected, T = caseOf('T52-SPACEOUT').tol;
      const r = I.stringForces(M, J(STEPS), DT), se = r.seal;
      near(assert, se.upMax_in, E.free.upMax_in, T.in, 'free up'); near(assert, se.downMax_in, E.free.downMax_in, T.in, 'free down');
      near(assert, se.travel_in, E.free.travel_in, T.in, 'free travel'); near(assert, se.need_ft, E.free.need_ft, T.ft, 'free seal length');
      assert.deepStrictEqual(J(se.governingSteps), J(E.free.governingSteps), 'the governing pair is named');
      assert.strictEqual(se.margin_ft, 2, 'margin 2 ft ASSUMED');
      assert.ok(se.need_ft > (E.free.upMax_in / 12 + 2) + 4, 'the envelope is longer than the single-step value (the first draft\'s 11.48 ft)');
      // landed + slack-off
      const rl = I.stringForces(withPacker(M, { type: 'landed', slackoff_lbf: 20000 }), J(STEPS), DT);
      assert.ok(rl.ok, JSON.stringify(rl.errors));
      near(assert, rl.packer.FpkSet, -20000, 0, 'slack-off = set-down force at the set state');
      // the slack-off itself (relative to the free set state): Hooke and buckling (the set step of a 20,000 lbf set-down)
      const C = rl.geom.C_in_per_lb;
      near(assert, -20000 * C, E.landedSo20k.dLsoHooke, T.in, 'slack-off Hooke');
      const kern = I.stringForces.kernel;
      assert.strictEqual(typeof kern, 'function', 'kernel exposed');
      near(assert, rl.seal.upMax_in, E.landedSo20k.upMax_in, T.in, 'landed step 1 relative to the slacked state');
      near(assert, rl.seal.downMax_in, E.landedSo20k.downMax_in, 0, 'no downward travel with a locator');
      near(assert, rl.seal.need_ft, E.landedSo20k.need_ft, T.ft, 'landed seal length');
      near(assert, stepOf(rl, 'heat+60').Fpk, E.landedSo20k.FpkHeat, T.lbf, 'heating with the slack-off');
      // the buckling of the slack-off = free step-1 movement − landed step-1 movement − the slack-off Hooke term
      near(assert, stepOf(r, 'step1').dL.total - stepOf(rl, 'step1').dL.total - E.landedSo20k.dLsoHooke, E.landedSo20k.dLsoBuck, T.in, 'slack-off buckling ΔL2(20,000)');
      assert.strictEqual(stepOf(rl, 'set').Fpk, -20000, 'the set step carries the slack-off');
      // errors
      ['free', 'anchored'].forEach((t) => {
        const e = I.stringForces(withPacker(M, { type: t, slackoff_lbf: 20000 }), J(STEPS), DT);
        assert.strictEqual(e.ok, false); assert.strictEqual(e.code, E.freeWithSlackoff.error, t + ' + slack-off → ' + E.freeWithSlackoff.error);
      });
    },
  },
  {
    name: 'TSF5 T52-BUCKLE-CRIT: onset loads at 30° (Dawson-Paslay / Chen-Lin-Cheatham) and the state on a 30° well',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity, M = seed(app);
      const g = I.stringForces(M, J(STEPS), DT).geom;
      const o = I.stringForces.buckleOnset({ I: g.I, w: g.w, rc: g.rc, incDeg: caseOf('T52-BUCKLE-CRIT').input.incDeg });
      ck(assert, 'T52-BUCKLE-CRIT', 'Fsin', o.Fsin); ck(assert, 'T52-BUCKLE-CRIT', 'Fhel', o.Fhel);
      const v = I.stringForces.buckleOnset({ I: g.I, w: g.w, rc: g.rc, incDeg: 0 });
      assert.strictEqual(v.Fsin, 0, 'vertical: any compression buckles (Lubinski)');
      // a slant well at 30° (survey MD/TVD rows): the state is read against the onset loads at the packer inclination
      const m = J(M); m.well.survey = [[0, 0, 0], [500, 0, 0], [1500, 30, 0], [12000, 30, 0]];
      const st = [STEPS[0], { id: 'p500', kind: 'test', thp_psig: 500, csg_psig: 0 }, { id: 'p1000', kind: 'test', thp_psig: 1000, csg_psig: 0 }];
      const r = I.stringForces(m, st, {});
      assert.ok(r.ok, JSON.stringify(r.errors));
      const a = stepOf(r, 'p500'), b = stepOf(r, 'p1000');
      near(assert, a.buckling.incDeg, 30, 1e-6, 'packer inclination');
      assert.ok(a.buckling.F > 0 && a.buckling.Fsin > 0 && a.buckling.Fhel > a.buckling.Fsin, 'onset loads > 0 in the slant section');
      const exp = (s) => (s.buckling.F > s.buckling.Fhel ? 'helical' : (s.buckling.F > s.buckling.Fsin ? 'sinusoidal' : 'none'));
      assert.strictEqual(a.buckling.state, exp(a)); assert.strictEqual(b.buckling.state, exp(b));
      assert.ok(b.buckling.F > a.buckling.F, 'more tubing pressure → more fictitious force');
    },
  },
  {
    name: 'TSF6 sign rule and set-relative chaining',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity, M = seed(app);
      const r = I.stringForces(M, J(STEPS), DT), s1 = stepOf(r, 'step1');
      assert.ok(s1.dL.piston < 0 && s1.dL.balloon < 0 && s1.dL.temp < 0 && s1.dL.buckle < 0, 'tubing pressure and cooling shorten (ΔL < 0)');
      assert.ok(s1.F.piston > 0 && s1.F.balloon > 0 && s1.F.temp > 0, 'restraint of a shortening = tension (F_i = −ΔL_i / C > 0)');
      // annulus pressure balloons the tubing inward → elongation
      const ra = I.stringForces(M, [STEPS[0], { id: 'ann', kind: 'test', thp_psig: 0, csg_psig: 2000 }], {});
      const an = stepOf(ra, 'ann');
      assert.ok(an.dL.balloon > 0 && an.dL.piston > 0 && an.Ff < 0 && an.dL.buckle === 0, 'annulus pressure: elongation, negative fictitious force, no buckling');
      // order and extra steps do not change a step; the set step may be anywhere in the list (it is moved first)
      const r2 = I.stringForces(M, [STEPS[2], { id: 'x', kind: 'test', thp_psig: 1234, csg_psig: 50 }, STEPS[1], STEPS[0]], DT);
      ['step1', 'heat+60'].forEach((id) => {
        const a = stepOf(r, id), b = stepOf(r2, id);
        ['piston', 'balloon', 'buckle', 'temp', 'total'].forEach((k) => near(assert, b.dL[k], a.dL[k], 1e-9, id + ' ' + k + ' independent of order / other steps'));
      });
      assert.strictEqual(r2.steps[0].id, 'set', 'the set step first');
      // a step equal to the set state moves nothing; a set state at 1,000 psi shifts every step by the same reference
      const r3 = I.stringForces(M, [STEPS[0], { id: 'same', kind: 'test', thp_psig: 0, csg_psig: 0 }], {});
      near(assert, stepOf(r3, 'same').dL.total, 0, 1e-12, 'no change → no movement');
      const r4 = I.stringForces(M, [{ id: 'set', kind: 'set', thp_psig: 1000, csg_psig: 1000 }, { id: 'b', kind: 'test', thp_psig: 6000, csg_psig: 1000 }], { dTbar: { b: -30 } });
      const b4 = stepOf(r4, 'b');
      ['piston', 'balloon', 'temp'].forEach((k) => near(assert, b4.dL[k], s1.dL[k], 1e-9, 'Δp-driven ' + k + ' only depends on the change from the set state'));
      // no set step in the list → a balanced default set step is added
      const r5 = I.stringForces(M, [STEPS[1]], DT);
      assert.ok(r5.ok && r5.steps[0].kind === 'set' && r5.steps.length === 2, 'default set step added');
    },
  },
  {
    name: 'TSF7 combination string: identical rows = one string; 2-7/8" over 3-1/2" = hand arithmetic (cross-over piston, ballooning per section)',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity, M = seed(app);
      const one = I.stringForces(M, J(STEPS), DT);
      const m2 = J(M), t = m2.well.strings[0];
      m2.well.strings = [Object.assign({}, t, { botMd: 4000 }), Object.assign({}, t, { topMd: 4000 }), m2.well.strings[1]];
      m2.integrity.ratings = [{ str: 0, grade: 'L80', Yp_psi: 80000 }, { str: 1, grade: 'L80', Yp_psi: 80000 }, { str: 2, grade: 'L80', Yp_psi: 80000 }];
      const two = I.stringForces(m2, J(STEPS), DT);
      assert.ok(two.ok && two.geom.sections.length === 2, 'two sections');
      one.steps.forEach((s, i) => {
        const b = two.steps[i];
        ['piston', 'balloon', 'buckle', 'temp', 'total'].forEach((k) => near(assert, b.dL[k], s.dL[k], 1e-9, s.id + ' ' + k + ': sum of sections'));
        near(assert, b.bottom.vme, s.bottom.vme, 1e-6, s.id + ' bottom VME'); near(assert, b.top.Fa, s.top.Fa, 1e-6, s.id + ' top force');
      });
      // a real combination: 2-7/8" 6.5 (ID 2.441) 0–4,000 ft over 3-1/2" 9.3 4,000–10,000 ft; +3,000 psi tubing, free, no temperature
      const m3 = J(M);
      m3.well.strings = [{ kind: 'tubing', tubKey: null, id: 2.441, od: 2.875, wall: 0.217, rough: 0.0006, topMd: 0, botMd: 4000 },
        Object.assign({}, t, { topMd: 4000 }), m3.well.strings[1]];
      m3.integrity.ratings = [];
      const r = I.stringForces(m3, [STEPS[0], { id: 'p', kind: 'test', thp_psig: 3000, csg_psig: 0 }], {});
      assert.ok(r.ok, JSON.stringify(r.errors));
      assert.strictEqual(r.geom.sections[0].wAir_lbft, 6.5, '2-7/8" nominal weight from the catalogue');
      const P = Math.PI, E = 30e6, nu = 0.3, a = (d) => P / 4 * d * d;
      const up = { Ao: a(2.875), Ai: a(2.441) }, lo = { Ao: a(3.5), Ai: a(2.992) }, Ap = a(4);
      up.As = up.Ao - up.Ai; lo.As = lo.Ao - lo.Ai;
      const Lu = 4000 * 12, Ll = 6000 * 12, Cu = Lu / (E * up.As), Cl = Ll / (E * lo.As), dp = 3000;
      // packer: −Δp_i (A_p − A_i,lower) stretches both sections; cross-over at 4,000 ft: −Δp_i (A_i,lower − A_i,upper) stretches the upper one
      const dL1 = -dp * (Ap - lo.Ai) * (Cu + Cl) - dp * (lo.Ai - up.Ai) * Cu;
      const dL3 = -2 * nu / E * (dp * up.Ai / up.As * Lu + dp * lo.Ai / lo.As * Ll);
      const s = stepOf(r, 'p');
      near(assert, s.dL.piston, dL1, 1e-6, 'cross-over piston (Hammerlindl)'); near(assert, s.dL.balloon, dL3, 1e-6, 'ballooning per section');
      // buckling: F = A_p·Δp, neutral point inside the 3-1/2" section (n < 6,000 ft) → −r_c² F² / (8 E I w) of the bottom section
      const Ff = Ap * dp, w = 9.3 / 12 + 0.4472 / 12 * lo.Ai - 0.4472 / 12 * lo.Ao, I3 = P / 64 * (3.5 ** 4 - 2.992 ** 4), rc = (6.276 - 3.5) / 2;
      assert.ok(Ff / w < Ll, 'neutral point in the bottom section');
      near(assert, s.dL.buckle, -rc * rc * Ff * Ff / (8 * E * I3 * w), 1e-6, 'buckling of the bottom section');
      // the true axial force at the top includes the cross-over area term: F_top = F_b + weights + p_o·ΔA_o − p_i·ΔA_i at 4,000 ft
      const pi4 = 3000 + 0.4472 * 4000, po4 = 0.4472 * 4000, piP = 3000 + 4472, poP = 4472;
      const Fb = -piP * (Ap - lo.Ai) + poP * (Ap - lo.Ao), Ftop = Fb + 9.3 * 6000 + 6.5 * 4000 + po4 * (lo.Ao - up.Ao) - pi4 * (lo.Ai - up.Ai);
      near(assert, s.top.Fa, Ftop, 1e-6, 'pressure-area top force with the cross-over');
    },
  },
  {
    name: 'TSF8 deviated well: TVD for the hydrostatics and the weight, MD for every length',
    wp: WP,
    run(app, assert) {
      const I = app.win.WTS_wp_integrity, M = seed(app);
      const m = J(M); m.well.survey = [[0, 0, 0], [2000, 0, 0], [4000, 40, 90], [12000, 40, 90]];
      m.well.strings = [Object.assign({}, m.well.strings[0], { botMd: 11000 }), Object.assign({}, m.well.strings[1], { botMd: 11500 })];
      m.integrity.packer = Object.assign({}, m.integrity.packer, { md: 11000 }); m.well.perfTopMd = 11200; m.well.perfBotMd = 11300;
      const r = I.stringForces(m, [STEPS[0], { id: 'h', kind: 'test', thp_psig: 0, csg_psig: 0 }, { id: 'p', kind: 'test', thp_psig: 2000, csg_psig: 0 }], { dTbar: { h: 50 } });
      assert.ok(r.ok, JSON.stringify(r.errors));
      const Wl = app.win.WTS_wp_well.build(m.well, { res: m.res }), tvdPk = Wl.tvdAt(11000);
      assert.ok(tvdPk < 11000 - 500, 'TVD at the packer is well below MD: ' + tvdPk);
      near(assert, r.packer.tvd, tvdPk, 1e-6, 'packer TVD from the well path');
      near(assert, stepOf(r, 'h').dL.temp, 6.9e-6 * 11000 * 12 * 50, 1e-6, 'temperature on the MD length');
      near(assert, r.geom.L_in, 11000 * 12, 1e-6, 'string length on MD');
      const p = stepOf(r, 'p');
      near(assert, p.pk.pi, 2000 + 0.4472 * tvdPk, 1e-6, 'p_i at the packer on TVD'); near(assert, p.pk.po, 0.4472 * tvdPk, 1e-6, 'p_o on TVD');
      near(assert, p.dL.piston, -11000 * 12 / (30e6 * r.geom.As) * (r.geom.Ap - r.geom.Ai) * 2000, 1e-6, 'Hooke on the MD length');
      // top force: the air weight acts on the TVD only (cos θ), pressure-area at the packer
      const Fb = -p.pk.pi * (r.geom.Ap - r.geom.Ai) + p.pk.po * (r.geom.Ap - r.geom.Ao);
      near(assert, p.top.Fa, Fb + 9.3 * tvdPk, 1e-6, 'air weight on TVD');
      near(assert, p.buckling.incDeg, 40, 1e-6, 'packer in the 40° section');
    },
  },
  {
    name: 'TSF9 resolver: fluid defaults, NO_TRAVERSE / traverse shape, relaxation temperature of a flow step, shut-in column, packer depth, ratings',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_wp_integrity, M = seed(app);
      // flow step without a traverse → NO_TRAVERSE and the oil column (fixture oil_psift 0.35)
      const r = I.stringForces(M, [STEPS[0], { id: 'f', kind: 'flow', thp_psig: 300, csg_psig: 0, q: 1000 }], {});
      assert.ok(r.ok);
      assert.ok(r.warnings.some((w) => w.code === 'NO_TRAVERSE'), 'NO_TRAVERSE');
      const f = stepOf(r, 'f');
      near(assert, f.pk.pi, 300 + 0.35 * 10000, 1e-6, 'oil column');
      assert.strictEqual(f.tempSource, 'relax', 'flow temperature from WTS_wp_well.relax');
      // ΔT̄ = the length-weighted mean of (relax − geotherm) over 0 … packer
      const Wl = W.WTS_wp_well.build(M.well, { res: M.res }), Fl = W.WTS_wp_fluid.build(M.fluid, { T_F: M.res.T_F }), rx = W.WTS_wp_well.relax(Wl, Fl, 1000);
      let S = 0; const n = 2000; for (let k = 0; k < n; k++) { const md = (k + 0.5) * 10000 / n; S += rx.tAt(md) - Wl.temp.geoAt(md); }
      near(assert, f.dTbar, S / n, 0.05, 'ΔT̄ (100 ft trapezoid vs a fine midpoint sum)');
      near(assert, f.dL.temp, 6.9e-6 * 120000 * f.dTbar, 1e-9, 'ΔL4 = β L ΔT̄');
      assert.ok(f.dTbar > 0, 'a producing well heats the string');
      // a traverse shape: p(md) − p(0) is added to the step THP
      const tr = [{ md: 0, p: 214.696 }, { md: 5000, p: 1814.696 }, { md: 10150, p: 3964.696 }];
      const rt = I.stringForces(M, [STEPS[0], { id: 'f', kind: 'flow', thp_psig: 300, csg_psig: 0, q: 1000 }], { traverse: tr });
      assert.ok(!rt.warnings.some((w) => w.code === 'NO_TRAVERSE'));
      near(assert, stepOf(rt, 'f').pk.pi, 300 + 1600 + (3964.696 - 1814.696) * 5000 / 5150, 1e-6, 'traverse shape anchored at the step THP');
      // a solve on Well Performance is used when it exists (WTS_state.wellperf.traverse)
      W.WTS_state = W.WTS_state || {}; W.WTS_state.wellperf = { ok: true, traverse: tr };
      const rw = I.stringForces(M, [STEPS[0], { id: 'f', kind: 'flow', thp_psig: 300, csg_psig: 0, q: 1000 }], {});
      assert.strictEqual(rw.traverseSource, 'wellperf'); assert.ok(rw.warnings.some((w) => w.code === 'TRAVERSE_SHAPE'), 'TRAVERSE_SHAPE names the solve\'s own rate');
      assert.ok(!rt.warnings.some((w) => w.code === 'TRAVERSE_SHAPE'), 'no note for a traverse passed in opts');
      near(assert, stepOf(rw, 'f').pk.pi, stepOf(rt, 'f').pk.pi, 1e-9, 'same as the opts traverse');
      delete W.WTS_state.wellperf;
      // heat mode enthalpy → the relaxation profile per step rate, with a warning
      const me = J(M); me.well.heat.mode = 'enthalpy';
      const re = I.stringForces(me, [STEPS[0], { id: 'f', kind: 'flow', thp_psig: 300, csg_psig: 0, q: 1000 }], {});
      assert.ok(re.warnings.some((w) => w.code === 'ENTHALPY_AS_RELAX') && stepOf(re, 'f').tempSource === 'relax', 'ENTHALPY_AS_RELAX');
      near(assert, stepOf(re, 'f').dTbar, f.dTbar, 1e-9, 'same relaxation profile');
      // shut-in: the reservoir fluid column (oil) under the SITHP; explicit gradients win
      const rs = I.stringForces(M, [STEPS[0], { id: 's', kind: 'shutin', thp_psig: 1500, csg_psig: 0 }, { id: 'g', kind: 'shutin', thp_psig: 1500, csg_psig: 0, tubGrad: 0.1, annGrad: 0.465 }], {});
      near(assert, stepOf(rs, 's').pk.pi, 1500 + 0.35 * 10000, 1e-6, 'shut-in oil column'); near(assert, stepOf(rs, 'g').pk.pi, 1500 + 1000, 1e-6, 'explicit tubGrad');
      near(assert, stepOf(rs, 'g').pk.po, 4650, 1e-6, 'explicit annGrad');
      // packer depth: integrity.packer.md, else lift.gl.packerMd, else the tubing shoe (warning)
      const m2 = J(M); m2.integrity.packer.md = null; m2.lift = Object.assign({}, m2.lift, { gl: Object.assign({}, m2.lift && m2.lift.gl, { packerMd: 9000 }) });
      near(assert, I.stringForces(m2, J(STEPS), DT).packer.md, 9000, 0, 'lift.gl.packerMd');
      m2.lift.gl.packerMd = null;
      const r3 = I.stringForces(m2, J(STEPS), DT);
      assert.strictEqual(r3.packer.md, 10000); assert.ok(r3.warnings.some((w) => w.code === 'PACKER_AT_TUBING_SHOE'));
      // Yp from integrity.ratings (str index of the tubing) or the grade; none → NO_RATING, sf null
      const m3 = J(M); m3.integrity.ratings = [{ str: 0, grade: 'P110' }];
      const s3 = stepOf(I.stringForces(withPacker(m3, { type: 'anchored' }), J(STEPS), DT), 'step1');
      near(assert, s3.bottom.sf, 110000 / caseOf('T52-STEP1-BOTTOM').expected.vme, 1e-4, 'Yp from the grade (GRADES)');
      m3.integrity.ratings = [];
      const r4 = I.stringForces(m3, J(STEPS), DT);
      assert.strictEqual(stepOf(r4, 'step1').bottom.sf, null); assert.ok(r4.warnings.some((w) => w.code === 'NO_RATING'));
      // stored steps are used when none are passed
      const m5 = J(M); m5.integrity.steps = J(STEPS);
      assert.strictEqual(I.stringForces(m5, null, DT).steps.length, 3, 'integrity.steps');
    },
  },
  {
    name: 'TSF10 steps.fromTestlog, errors never throw, budget ≤ 15 ms per step, stub gone, methods queued provisional',
    wp: WP,
    run(app, assert) {
      const W = app.win, I = W.WTS_wp_integrity, M = seed(app);
      const rows = [{ t: 0, whp_psig: 900, csg_psig: 40, wht_F: 110, period: 'F1', oil: { rate_stbd: 800 } }, { t: 1, whp_psig: 950, csg_psig: 42, wht_F: 112, period: 'F1', oil: { rate_stbd: 820 } },
        { t: 2, whp_psig: 1400, csg_psig: 40, wht_F: 95, period: 'S1' }, { t: 3, whp_psig: 1600, csg_psig: 41, wht_F: 90, period: 'S1' }];
      const setup = { periodKinds: { S1: 'shutin' } };
      const f = I.steps.fromTestlog(null, { rows, setup });
      assert.ok(f.ok, JSON.stringify(f.errors));
      assert.strictEqual(f.steps.length, 2);
      assert.deepStrictEqual(J(f.steps.map((s) => [s.kind, s.thp_psig, s.csg_psig, s.tht_F, s.source])), [['flow', 950, 42, 112, 'testlog:F1'], ['shutin', 1600, 41, 90, 'testlog:S1']], 'last row of each period');
      assert.deepStrictEqual(J(f.steps[0].q), { qo: 820, qw: 0, qg_Mscfd: 0 }, 'the period\'s mean rates (the opening row is not in the mean)');
      assert.strictEqual(f.steps[1].q, null, 'no rate on a shut-in');
      assert.strictEqual(f.verified, false); assert.strictEqual(f.label, 'provisional — not verified against a published example');
      const f2 = I.steps.fromTestlog(['S1', 'NOPE'], { rows, setup });
      assert.strictEqual(f2.steps.length, 1); assert.ok(f2.warnings.some((w) => w.code === 'NO_PERIOD'));
      const g = I.stringForces(M, [STEPS[0]].concat(f.steps), {});
      assert.ok(g.ok && g.steps[2].source === 'testlog:S1', 'imported steps run');
      // errors: nothing throws
      [null, {}, { well: {} }, { well: { strings: [] } }, { well: { strings: [{ kind: 'casing', od: 7, id: 6.276, topMd: 0, botMd: 100 }] } }].forEach((m) => {
        let r; try { r = I.stringForces(m, J(STEPS), DT); } catch (e) { r = { threw: e.message }; }
        assert.ok(r && r.ok === false && !r.threw && r.errors.length, 'error object for ' + JSON.stringify(m));
      });
      let r2; try { r2 = I.stringForces(M, [{ id: 'set', kind: 'set', thp_psig: 'abc' }, { kind: 42 }, null, 'x'], { dTbar: 5 }); } catch (e) { r2 = { threw: e.message }; }
      assert.ok(r2 && r2.ok === true && !r2.threw, 'garbage steps are cleaned, not thrown');
      const m2 = J(M); m2.integrity.packer.md = 10500;
      assert.strictEqual(I.stringForces(m2, J(STEPS), DT).code, 'TUBING_SHORT');
      // budget: a flow step with its relaxation profile
      const st = [STEPS[0], { id: 'f', kind: 'flow', thp_psig: 300, csg_psig: 0, q: 1000 }, { id: 's', kind: 'shutin', thp_psig: 1500 }];
      I.stringForces(M, st, {});
      // best of 5 batches (noise only adds time; budget unchanged)
      const N = 20; let per = Infinity;
      for (let rep = 0; rep < 5; rep++) { const t0 = process.hrtime.bigint(); for (let k = 0; k < N; k++) I.stringForces(M, st, {}); per = Math.min(per, Number(process.hrtime.bigint() - t0) / 1e6 / N / 2); }
      assert.ok(per <= 15, 'string forces per step incl. the relaxation profile ' + per.toFixed(2) + ' ms (budget 15)');
      // built: not a stub any more
      assert.ok(!I.stringForces.NOT_BUILT && !I.annulusTemps.NOT_BUILT && !I.steps.NOT_BUILT && !I.steps.fromTestlog.NOT_BUILT, 'no NOT_BUILT');
      assert.ok((W.__V5_STUBS || []).indexOf('WTS_wp_integrity:tsf') === -1, 'not in __V5_STUBS');
      assert.ok(!I.NOT_BUILT, 'the namespace never carries NOT_BUILT');
      const MR = W.WTS_methods, all = MR && typeof MR.list === 'function' ? MR.list() : (MR.queue || []);
      ['integrity.tsf.lubinski', 'integrity.tsf.hammerlindl', 'integrity.tsf.seal', 'integrity.buckle.sin', 'integrity.buckle.hel'].forEach((k) => {
        const e = all.find((x) => x.key === k);
        assert.ok(e, k + ' registered');
        assert.ok(e.status === 'provisional' || e.status === 'assumption', k + ' provisional / assumption');
        if (e.status === 'provisional') assert.strictEqual(e.isDefault, false, k + ' never a default');
      });
    },
  },
];
