// Release 5.2 lane 5.2/L3 — annulus pressure build-up engine WTS_wp_integrity.apb (docs/V5X-PLAN.md §5.2.4, §5.2.7 I3, §5.2.8; frozen fixture
// tests/_v5x-52-shapes.js P52-*). Every expected value is the fixture's or an independent hand calculation written out in the test.
//
//   AP1  built (not the Wave-0 stub), merged into the 5.0 namespace, the result contract, the four register entries (provisional / assumption).
//   AP2  P52-RIGID 8,000 psi and P52-BALLOON c_ann 1.0460942e-6 → 5,993.63 psi (constant props, the exact linear form) + hand formulas.
//   AP3  P52-CHAIN heat → bleed to 1,000 (4.16578 bbl) → cool −100: vacuum floored at 0 psig (assumption), unfloored −4,993.63, top-up 4.16578.
//   AP4  chain order and state carried between steps: re-heat after the vacuum without a top-up = 1,000 psig; top-up then re-heat = 5,993.63;
//        a top-up to a pressure (hand volume); bleed / top-up that are not needed.
//   AP5  P52-GASCAP: ideal 33.003 psia, with c_f and ballooning 32.911 psia; the real-gas path against an independent bisection on WTS_gaspvt_z.
//   AP6  P52-WPROPS α 2.9868e-4 / c 2.8177e-6 at 5,000 psia / 150 °F (6.6: IAPWS-IF97), P52-EXTRAP at 14,501 psia or 601 °F; the correlation
//        march against an independent fine-step integration; brine = water (no salinity term); oil / custom need α and c (NEEDS_PROPS).
//   AP7  P52-MAASP-CHECK rigid fail / ballooned ok, margin 534.37; the MAASP is the 5.0 compute() result (reused, never recomputed: spy);
//        NEAR_LIMIT within 10 %; needsRating without the inner collapse rating; warn without a MAASP; the 5.2/L1 ratings() when built.
//   AP8  annulus volumes from the strings (A 263.631 bbl by hand; B between two casings to the shallower shoe, VOLUME_TO_SHOE); tapered
//        compliance volume-weighted; the Lamé option tends to the thin form as the walls thin (and its own hand value).
//   AP9  'step' chain items: MISSING_ENGINE while 5.2/L2 annulusTemps is absent; with a fake annulusTemps the step ΔT = the mean over the
//        annulus depth range − the current mean; open annulus: no build-up; nothing throws on bad input.
//   AP10 budget: 3 annuli × 20 chain steps (correlation props) ≤ 20 ms (container Node, median of 7).
'use strict';

const F = require('./_v5x-52-shapes.js');

const WP = 'V52L3';
const PROV = 'provisional — not verified against a published example';
const caseOf = (id) => F.CASES.find((c) => c.id === id);
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');
const J = (o) => JSON.parse(JSON.stringify(o));
const MAASP_SPEC = caseOf('M52-MAASP-A').computeSpec;
// FIXTURE_MODEL with the 5.0 annulus A limits entered (computeSpec of M52-MAASP-A), so compute(M) gives the MAASP
const model = (extra) => { const M = J(F.FIXTURE_MODEL); M.integrity.annuli = [J(MAASP_SPEC)]; return Object.assign(M, extra || {}); };
const A0 = { name: 'A', V_bbl: 200, fluid: 'custom', alpha: 2.5e-4, c: 3.125e-6 };   // §5.2.7 I3: 200 bbl, α 2.5e-4, c_f 3.125e-6
const built = (app, assert) => {
  const I = app.win.WTS_wp_integrity;
  assert.ok(I && typeof I.apb === 'function' && !I.apb.NOT_BUILT, 'WTS_wp_integrity.apb built (not the Wave-0 stub)');
  assert.ok(!(app.win.__V5_STUBS || []).includes('WTS_wp_integrity:apb'), 'not listed in __V5_STUBS');
  return I;
};
// hand: c_ann (thin wall) of 7" 26 (ID 6.276, wall 0.362) around 3-1/2" 9.3 (OD 3.5, wall 0.254), E 30e6
const C_ANN = (Math.pow(6.276, 3) / 0.362 + Math.pow(3.5, 3) / 0.254) / (30e6 * (6.276 * 6.276 - 3.5 * 3.5));

module.exports = [
  {
    name: 'AP1 apb() built and merged into the 5.0 namespace; result contract; provisional label; register entries (provisional / assumption)',
    wp: WP,
    run(app, assert) {
      const I = built(app, assert), W = app.win;
      assert.ok(typeof I.compute === 'function' && typeof I.rating === 'function' && !I.NOT_BUILT, 'the 5.0 namespace is kept (merge)');
      const r = I.apb(model(), [{ kind: 'heat', dT: 100 }], { annuli: [A0] });
      assert.ok(r.ok, JSON.stringify(r.errors));
      assert.strictEqual(r.verified, false); assert.strictEqual(r.label, PROV); assert.strictEqual(r.screening, 'screening — not a design certification');
      const a = r.annuli[0];
      ['name', 'V_bbl', 'c_ann', 'props', 'steps', 'limit', 'verdict'].forEach((k) => assert.ok(k in a, 'annulus field ' + k));
      ['alpha', 'c', 'source', 'extrapolated'].forEach((k) => assert.ok(k in a.props, 'props.' + k));
      ['maasp', 'governing', 'burstOuter', 'collapseInner'].forEach((k) => assert.ok(k in a.limit, 'limit.' + k));
      ['kind', 'p_psig', 'dp', 'bleed_bbl', 'topUp_bbl', 'vacuum'].forEach((k) => assert.ok(k in a.steps[0], 'step.' + k));
      assert.ok(['ok', 'warn', 'fail', 'needsRating'].includes(a.verdict));
      assert.ok(r.worst && r.worst.name === 'A', 'worst annulus named');
      const L = W.WTS_methods.list({ module: 'integrity' }), by = (k) => L.find((e) => e.key === k);
      [['integrity.apb', 'provisional'], ['integrity.apb.vacuum', 'assumption'], ['integrity.apb.water', 'verified'], ['integrity.apb.gascap', 'provisional']]
        .forEach(([k, s]) => { assert.ok(by(k), 'registered ' + k); assert.strictEqual(by(k).status, s, k + ' status'); assert.ok(!/https?:|www\./.test(by(k).source), 'no web address'); });
      assert.deepStrictEqual(J(L.filter((e) => /^integrity\.apb/.test(e.key) && e.status === 'verified').map((e) => e.key)), ['integrity.apb.water'], 'only the water properties are verified (6.6: three published check values, calc-eng66-e1 E1-B2); the method is not (D17)');
    },
  },
  {
    name: 'AP2 P52-RIGID 8,000 psi and P52-BALLOON c_ann 1.0460942e-6 → 5,993.63 psi (exact linear form) — fixture + hand formulas',
    wp: WP,
    run(app, assert) {
      const I = built(app, assert);
      const rig = caseOf('P52-RIGID'), bal = caseOf('P52-BALLOON');
      const r1 = I.apb(model(), [{ kind: 'heat', dT: 100 }], { annuli: [Object.assign({}, A0, { ballooning: 'off' })] }).annuli[0];
      near(assert, r1.c_ann, 0, 0, 'rigid c_ann');
      near(assert, r1.steps[0].p_psig, rig.expected.dp, rig.tol, 'P52-RIGID');
      near(assert, 2.5e-4 * 100 / 3.125e-6, 8000, 1e-9, 'hand α·ΔT/c_f');
      const r2 = I.apb(model(), [{ kind: 'heat', dT: 100 }], { annuli: [A0] }).annuli[0];
      near(assert, r2.c_ann, bal.expected.cAnn, bal.tol.cAnn, 'P52-BALLOON c_ann');
      near(assert, C_ANN, bal.expected.cAnn, 1e-12, 'hand c_ann (682.8735 + 168.7992)/(30e6·27.138176)');
      near(assert, r2.steps[0].p_psig, bal.expected.dp, bal.tol.dp, 'P52-BALLOON dp');
      near(assert, r2.steps[0].dp, 0.025 / (3.125e-6 + C_ANN), 1e-6, 'hand α·ΔT/(c_f + c_ann)');
      assert.strictEqual(r2.props.source, 'user'); assert.strictEqual(r2.Vsource, 'user'); assert.strictEqual(r2.V_bbl, 200);
      assert.strictEqual(I.apb.compliance({ id: 6.276, wall: 0.362 }, { od: 3.5, wall: 0.254 }, 'off'), 0);
      // linearity of the constant form: two heats of 50 = one heat of 100
      const r3 = I.apb(model(), [{ kind: 'heat', dT: 50 }, { kind: 'heat', dT: 50 }], { annuli: [A0] }).annuli[0];
      near(assert, r3.steps[1].p_psig, r2.steps[0].p_psig, 1e-9, 'two half steps');
    },
  },
  {
    name: 'AP3 P52-CHAIN: heat +100 → bleed to 1,000 (4.16578 bbl) → cool −100 → vacuum floored at 0 psig (assumption), void = top-up 4.16578 bbl',
    wp: WP,
    run(app, assert) {
      const I = built(app, assert), c = caseOf('P52-CHAIN');
      const r = I.apb(model(), c.steps, { annuli: [A0] }), a = r.annuli[0];
      assert.strictEqual(a.steps.length, 3);
      c.expected.p.forEach((p, i) => near(assert, a.steps[i].p_psig, p, i === 0 ? 0.01 : c.tol, 'p step ' + (i + 1)));
      near(assert, a.steps[1].bleed_bbl, c.expected.bleed_bbl, c.tol, 'bleed bbl');
      near(assert, a.steps[2].unfloored_psig, c.expected.unfloored3, 0.01, 'unfloored');
      assert.strictEqual(a.steps[2].vacuum, c.expected.vacuum);
      near(assert, a.steps[2].topUp_bbl, c.expected.topUp_bbl, c.tol, 'top-up = void');
      near(assert, a.steps[2].void_bbl, c.expected.topUp_bbl, c.tol, 'void');
      // hand: V·(c_f + c_ann)·Δp
      const ct = 3.125e-6 + C_ANN, dpb = 0.025 / ct;
      near(assert, 200 * ct * (dpb - 1000), 4.16578, 1e-4, 'hand bleed');
      near(assert, 200 * ct * (dpb - 1000), a.steps[2].topUp_bbl, 1e-9, 'void = the bleed when the cool-down mirrors the heat-up');
      const vac = app.win.WTS_methods.list({ module: 'integrity' }).find((e) => e.key === 'integrity.apb.vacuum');
      assert.strictEqual(vac.status, c.expected.vacuumLabel, 'the floor is labelled an assumption');
      assert.strictEqual(a.steps[0].vacuum, false); assert.strictEqual(a.steps[1].vacuum, false);
    },
  },
  {
    name: 'AP4 chain order and carried state: re-heat after the vacuum = 1,000 psig; top-up then re-heat = 5,993.63; top-up to a pressure (hand)',
    wp: WP,
    run(app, assert) {
      const I = built(app, assert), ct = 3.125e-6 + C_ANN, dpb = 0.025 / ct;
      const base = caseOf('P52-CHAIN').steps;
      const a1 = I.apb(model(), base.concat([{ kind: 'heat', dT: 100 }]), { annuli: [A0] }).annuli[0];
      near(assert, a1.steps[3].p_psig, 1000, 1e-6, 'the void is filled before the pressure rises (−4,993.63 + 5,993.63)');
      assert.strictEqual(a1.steps[3].vacuum, false);
      const a2 = I.apb(model(), base.concat([{ kind: 'topup' }, { kind: 'heat', dT: 100 }]), { annuli: [A0] }).annuli[0];
      near(assert, a2.steps[3].topUp_bbl, 200 * ct * (dpb - 1000), 1e-9, 'top-up = the void');
      near(assert, a2.steps[3].p_psig, 0, 0, 'top-up to 0 psig'); assert.strictEqual(a2.steps[3].vacuum, false);
      near(assert, a2.steps[4].p_psig, dpb, 1e-6, 'after the top-up the heat-up starts from 0 again');
      // top-up to 500 psig from the vacuum: void + V·c_tot·500
      const a3 = I.apb(model(), base.concat([{ kind: 'topup', to_psig: 500 }]), { annuli: [A0] }).annuli[0];
      near(assert, a3.steps[3].topUp_bbl, 200 * ct * (dpb - 1000) + 200 * ct * 500, 1e-9, 'top-up to 500 psig');
      near(assert, a3.steps[3].p_psig, 500, 1e-9, 'p after the top-up');
      // order matters: bleed before the heat bleeds nothing
      const a4 = I.apb(model(), [{ kind: 'bleed', to_psig: 1000 }, { kind: 'heat', dT: 100 }], { annuli: [A0] }).annuli[0];
      near(assert, a4.steps[0].bleed_bbl, 0, 0, 'nothing to bleed at 0 psig'); near(assert, a4.steps[1].p_psig, dpb, 1e-6, 'then the full build-up');
      assert.ok(a4.warnings.some((w) => w.code === 'BLEED_NOT_NEEDED'));
      // initial pressure p0
      const a5 = I.apb(model(), [{ kind: 'heat', dT: 100 }], { annuli: [A0], p0_psig: 200 }).annuli[0];
      near(assert, a5.steps[0].p_psig, 200 + dpb, 1e-6, 'p0 + build-up'); near(assert, a5.steps[0].dp, dpb, 1e-6, 'dp');
    },
  },
  {
    name: 'AP5 P52-GASCAP: ideal 33.003 psia, with c_f + ballooning 32.911 psia; the real-gas path against an independent bisection on WTS_gaspvt_z',
    wp: WP,
    run(app, assert) {
      const I = built(app, assert), c = caseOf('P52-GASCAP'), W = app.win;
      const o = { p0_psig: 0, patm_psia: c.input.p0_psia, T0_F: c.input.T0_F, gas: { z: 'ideal' } };
      const spec = { name: 'A', V_bbl: c.input.Vl + c.input.Vg, gasV_bbl: c.input.Vg, fluid: 'custom', alpha: 2.5e-4 };
      const rI = I.apb(model(), [{ kind: 'heat', dT: c.input.T1_F - c.input.T0_F }], Object.assign({ annuli: [Object.assign({}, spec, { c: 0, ballooning: 'off' })] }, o)).annuli[0];
      near(assert, rI.steps[0].p_psia, c.expected.pIdeal_psia, c.tol, 'ideal gas cap, no c_f, rigid');
      near(assert, 14.7 * (10 / (10 - 190 * 2.5e-4 * 100)) * (659.67 / 559.67), c.expected.pIdeal_psia, c.tol, 'hand ideal (dV_l 4.75)');
      const rF = I.apb(model(), [{ kind: 'heat', dT: 100 }], Object.assign({ annuli: [Object.assign({}, spec, { c: 3.125e-6 })] }, o)).annuli[0];
      near(assert, rF.steps[0].p_psia, c.expected.pFull_psia, c.tol, 'with c_f and ballooning');
      assert.ok(rF.gas && rF.gas.V0_bbl === 10, 'gas cap reported');
      // real gas: an independent bisection of V_ann(p) − V_l(p) − n·z(p)·T/p = 0 with z from WTS_gaspvt_z (sg 0.65)
      const z = (p, t) => W.WTS_gaspvt_z({ sg: 0.65, p, t }).z;
      const z0 = z(14.7, 100), n = 14.7 * 10 / (z0 * 559.67), cA = C_ANN;
      const f = (p) => { const d = p - 14.7; return 200 * (1 + cA * d) - 190 * (1 + 0.025 - 3.125e-6 * d) - n * z(p, 200) * 659.67 / p; };
      let lo = 15, hi = 100; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; }
      const rR = I.apb(model(), [{ kind: 'heat', dT: 100 }], { annuli: [Object.assign({}, spec, { c: 3.125e-6 })], p0_psig: 0, patm_psia: 14.7, T0_F: 100, gas: { sg: 0.65 } }).annuli[0];
      near(assert, rR.steps[0].p_psia, (lo + hi) / 2, 1e-6, 'real gas = independent bisection');
      assert.ok(Math.abs(rR.steps[0].p_psia - c.expected.pFull_psia) > 1e-3, 'the real-gas path differs from z = 1');
      assert.ok(!rR.warnings.some((w) => w.code === 'Z_IDEAL'), 'z evaluated');
      // bleed of a gas cap removes gas: back to 0 psig, then a cool-down goes sub-atmospheric without a floor
      const rB = I.apb(model(), [{ kind: 'heat', dT: 100 }, { kind: 'bleed', to_psig: 0 }, { kind: 'heat', dT: -100 }], Object.assign({ annuli: [Object.assign({}, spec, { c: 0, ballooning: 'off' })] }, o)).annuli[0];
      near(assert, rB.steps[1].p_psig, 0, 1e-9, 'bled to 0 psig'); assert.ok(rB.steps[1].bleed_bbl > 0, 'gas bled');
      assert.ok(rB.steps[2].p_psig < 0 && rB.steps[2].vacuum, 'sealed gas cap cools below atmospheric (no floor)');
      // hand: after the bleed the gas occupies 5.25 bbl at 14.7 psia / 659.67 °R; the liquid (194.75 bbl) cools by the same linear increment
      // (×(1 − 0.025)), so the gas takes 200 − 194.75·0.975 bbl at 559.67 °R
      near(assert, rB.steps[2].p_psia, 14.7 * (5.25 / (200 - 194.75 * 0.975)) * (559.67 / 659.67), 1e-6, 'hand sub-atmospheric');
    },
  },
  {
    name: 'AP6 P52-WPROPS / P52-EXTRAP water properties; correlation march vs a fine-step integration; brine = water; oil / custom need α and c',
    wp: WP,
    run(app, assert) {
      const I = built(app, assert), W = app.win, wp = caseOf('P52-WPROPS'), ex = caseOf('P52-EXTRAP');
      const q = I.apb.props(wp.input.p_psia, wp.input.T_F);
      near(assert, q.alpha, wp.expected.alphaW, wp.tol.alphaW, 'α'); near(assert, q.c, wp.expected.cW, wp.tol.cW, 'c');
      assert.strictEqual(q.extrapolated, wp.expected.extrapolated); assert.strictEqual(q.warnings.length, 0, 'edge of the range: no warning');
      assert.strictEqual(q.verified, false);
      ex.input.forEach((x) => { const e = I.apb.props(x.p_psia, x.T_F); assert.ok(e.extrapolated && e.warnings.some((w) => w.code === ex.expected.warning), 'extrapolated at ' + JSON.stringify(x)); });
      assert.strictEqual(I.apb.props(3000, 600).extrapolated, false, '600 °F is inside');
      // independent: differences of the specific volume (tests/_if97.js)
      const W97 = require('./_if97.js'); near(assert, q.alpha, W97.alpha(5000, 150), 1e-8, 'α from the volume'); near(assert, q.c, W97.comp(5000, 150), 1e-10, 'c from the volume');
      // the correlation march (≤ 2 °F, ≤ 100 psi, midpoint) against a 0.05 °F midpoint (RK2) integration at the annulus mean pressure
      // (converged value ≈ 4,265.01 psi: Euler 0.01 °F 4,265.18, 0.002 °F 4,265.05; the march gives ≈ 4,264.89)
      const M = model(), T0 = 120, dT = 60, G = 0.052 * 8.6, tvd = 10000;
      const r = I.apb(M, [{ kind: 'heat', dT }], { annuli: [{ name: 'A', V_bbl: 200, fluid: 'water' }], T0_F: T0 }).annuli[0];
      assert.strictEqual(r.props.source, 'correlation');
      const pm = (p) => p + 14.696 + 0.5 * G * tvd;
      let p = 0, T = T0; const h = 0.05;
      for (let i = 0; i < Math.round(dT / h); i++) { const k0 = I.apb.props(pm(p), T), d0 = k0.alpha * h / (k0.c + C_ANN), k = I.apb.props(pm(p + d0 / 2), T + h / 2); p += k.alpha * h / (k.c + C_ANN); T += h; }
      near(assert, r.steps[0].p_psig, p, 0.5, 'march vs fine integration (psi)');
      assert.ok(r.steps[0].p_psig > 4000 && r.steps[0].p_psig < 8000, 'water build-up in the expected range: ' + r.steps[0].p_psig);
      const rb = I.apb(M, [{ kind: 'heat', dT }], { annuli: [{ name: 'A', V_bbl: 200, fluid: 'brine' }], T0_F: T0 }).annuli[0];
      near(assert, rb.steps[0].p_psig, r.steps[0].p_psig, 1e-6, 'brine = water (no salinity term in the correlation)');
      const rp = I.apb(M, [{ kind: 'heat', dT: 10 }], { annuli: [{ name: 'A', V_bbl: 200, fluid: 'water', alpha: 2.5e-4 }], T0_F: T0 }).annuli[0];
      assert.ok(rp.props.source === 'correlation' && rp.warnings.some((w) => w.code === 'PROPS_PARTIAL'), 'α without c is said, the correlation is used');
      // entered α / c on water = constant mode
      const rc = I.apb(M, [{ kind: 'heat', dT: 100 }], { annuli: [{ name: 'A', V_bbl: 200, fluid: 'water', alpha: 2.5e-4, c: 3.125e-6 }] }).annuli[0];
      assert.strictEqual(rc.props.source, 'user'); near(assert, rc.steps[0].p_psig, caseOf('P52-BALLOON').expected.dp, 0.01, 'constant mode');
      // oil / custom without α, c
      ['oil', 'custom'].forEach((fl) => {
        const ro = I.apb(M, [{ kind: 'heat', dT: 50 }], { annuli: [{ name: 'A', V_bbl: 200, fluid: fl }] });
        assert.strictEqual(ro.annuli[0].code, 'NEEDS_PROPS', fl); assert.ok(ro.errors.some((e) => /α|NEEDS_PROPS/.test(e)), fl + ' error'); assert.strictEqual(ro.annuli[0].verdict, null);
      });
      // a hot step crosses the range during the march → PROPS_EXTRAPOLATED on the annulus and a 'warn' verdict at best
      const rh = I.apb(M, [{ kind: 'heat', dT: 150 }], { annuli: [{ name: 'A', V_bbl: 200, fluid: 'water' }], T0_F: 480 }).annuli[0];
      assert.ok(rh.props.extrapolated && rh.warnings.some((w) => w.code === 'PROPS_EXTRAPOLATED'), 'extrapolated during the march');
      assert.notStrictEqual(rh.verdict, 'ok');
    },
  },
  {
    name: 'AP7 P52-MAASP-CHECK rigid fail / ballooned ok, margin 534.37; MAASP reused from the 5.0 compute() (spy); NEAR_LIMIT; needsRating; no MAASP; L1 ratings',
    wp: WP,
    run(app, assert) {
      const I = built(app, assert), c = caseOf('P52-MAASP-CHECK'), mA = caseOf('M52-MAASP-A');
      const rig = I.apb(model(), [{ kind: 'heat', dT: 100 }], { annuli: [Object.assign({}, A0, { ballooning: 'off' })] }).annuli[0];
      const bal = I.apb(model(), [{ kind: 'heat', dT: 100 }], { annuli: [A0] }).annuli[0];
      assert.strictEqual(rig.verdict, c.expected.rigid); assert.strictEqual(bal.verdict, c.expected.ballooned);
      near(assert, bal.limit.maasp, mA.expected.maasp, mA.tol, 'MAASP of annulus A'); assert.strictEqual(bal.limit.governing, mA.expected.governing);
      near(assert, bal.limit.margin_psi, c.expected.margin_psi, c.tol, 'margin'); near(assert, bal.limit.allowable, 6528, 0.01, 'allowable');
      near(assert, bal.limit.burstOuter, 7240, 0.05, 'outer burst (Barlow, 7" L-80)'); near(assert, bal.limit.collapseInner, 10000, 0, 'tubing collapse (user example)');
      // ✓ although 91.8 % of the allowable: the frozen fixture pins 'ok'; the closeness is a NEAR_LIMIT warning (record §5.2.14 L3)
      assert.ok(bal.warnings.some((w) => w.code === 'NEAR_LIMIT'), 'NEAR_LIMIT'); near(assert, 5993.63 / 6528, 0.9182, 1e-4, 'hand ratio');
      assert.ok(!rig.warnings.some((w) => w.code === 'NEAR_LIMIT'), 'no NEAR_LIMIT on a fail');
      // reused, not recomputed: a spy on compute() changes the limit
      const orig = I.compute; let calls = 0;
      I.compute = function (M, o) { calls++; const r = orig.call(this, M, o); r.annuli.forEach((a) => { if (a.name === 'A') a.maasp_psi = 6000; }); return r; };
      try { const s = I.apb(model(), [{ kind: 'heat', dT: 100 }], { annuli: [A0] }).annuli[0]; assert.ok(calls >= 1, 'compute() called'); near(assert, s.limit.maasp, 6000, 0, 'spy MAASP'); assert.strictEqual(s.verdict, 'ok'); assert.strictEqual(s.limit.allowable, 6000); }
      finally { I.compute = orig; }
      // no inner collapse rating → needsRating, never ok
      const M2 = model(); M2.integrity.ratings = M2.integrity.ratings.map((r) => Object.assign({}, r, { collapse_psi: null })); M2.integrity.annuli[0] = Object.assign({}, MAASP_SPEC, { inner_collapse_psi: null });
      const n = I.apb(M2, [{ kind: 'heat', dT: 50 }], { annuli: [A0] }).annuli[0];
      assert.strictEqual(n.verdict, 'needsRating'); assert.strictEqual(n.limit.collapseInner, null); assert.ok(n.warnings.some((w) => w.code === 'COLLAPSE_RATING_NEEDED'));
      // still a fail when a limit that exists is exceeded
      const n2 = I.apb(M2, [{ kind: 'heat', dT: 100 }], { annuli: [Object.assign({}, A0, { ballooning: 'off' })] }).annuli[0];
      assert.strictEqual(n2.verdict, 'fail', '8,000 above the burst / MAASP limit');
      // no 5.0 annulus entered → no MAASP → warn (ratings only)
      const M3 = J(F.FIXTURE_MODEL);
      const w = I.apb(M3, [{ kind: 'heat', dT: 50 }], { annuli: [A0] }).annuli[0];
      assert.strictEqual(w.limit.maasp, null); assert.strictEqual(w.verdict, 'warn'); assert.ok(w.warnings.some((x) => x.code === 'NO_MAASP'));
      near(assert, w.limit.allowable, 10000 - 0.052 * 8.6 * 10000, 0.05, 'tubing collapse less the weight of the packer fluid on an empty tubing (6.6, E1.m1); below the outer burst / DF 1.10');
      // the 5.0 limits as the Well Performance ① card computes them: a catalogue key / grade row (no typed burst) gives the outer burst with the
      // hydrostatic term — hand: 7,240 / 1.1 − (0.50 − 0.465)·10,000 = 6,231.82 (burst governs; collapse 12,000 − 0.40·10,000 = 8,000)
      const M4 = model(); M4.integrity.annuli = [{ name: 'A', G_ann_psi_ft: 0.5, G_back_psi_ft: 0.465, bottom_tvd_ft: 10000, outer_key: 'casing-7-26', outer_grade: 'L80',
        inner_collapse_psi: 12000, G_in_psi_ft: 0.1, DF_burst: 1.1, DF_collapse: 1, wellhead_psi: 10000 }];
      const k4 = I.apb(M4, [{ kind: 'heat', dT: 50 }], { annuli: [A0] }).annuli[0];
      near(assert, k4.limit.maasp, 7240 / 1.1 - 0.035 * 10000, 0.05, 'catalogue-key MAASP (burst with the hydrostatic term)'); assert.strictEqual(k4.limit.governing, 'burst');
      near(assert, k4.limit.allowable, 10000 - (0.5 - 0.1) * 10000, 0.01, 'the rating of tab ① (10,000 psi, not the 12,000 of the row) less the weight of the annulus fluid is lower (6.6)');
      // the DFIT shoe gradient source of the record reaches compute(): no closure gradient → its NO_DFIT_FG path (the card's behaviour)
      const M5 = model(); M5.integrity.fgSource = 'dfit'; M5.integrity.annuli = [Object.assign({}, MAASP_SPEC, { shoe_tvd_ft: 10300, FG_psi_ft: 0.8 })];
      app.win.WTS_state = app.win.WTS_state || {}; app.win.WTS_state.dfit = { closureGrad: 0.5 };
      const k5 = I.apb(M5, [{ kind: 'heat', dT: 50 }], { annuli: [A0] }).annuli[0];
      near(assert, k5.limit.maasp, (0.5 - 0.4472) * 10300, 0.05, 'DFIT closure gradient as the shoe FG (as on the card)'); assert.strictEqual(k5.limit.governing, 'shoe');
      delete app.win.WTS_state.dfit;
      // the 5.2/L1 ratings() is used when it is built (looked up at call time)
      const o2 = I.ratings; const fake = function (p) { return { ok: true, burst_psi: 1234, collapse_psi: p.collapse_psi == null ? null : 999, verified: false }; };
      I.ratings = fake;
      try { const L = I.apb(M3, [{ kind: 'heat', dT: 50 }], { annuli: [A0] }).annuli[0].limit; assert.strictEqual(L.burstOuter, 1234); assert.strictEqual(L.collapseInner, 999); }
      finally { I.ratings = o2; }
    },
  },
  {
    name: 'AP8 annulus volumes from the strings (A 263.631 bbl hand; B to the shallower shoe), tapered compliance, the Lamé option → thin as the walls thin',
    wp: WP,
    run(app, assert) {
      const I = built(app, assert), K = 1 / 1029.4;
      const g = I.apb.geometry(model(), 'A', {});
      assert.ok(g.ok); near(assert, g.V_bbl, (6.276 * 6.276 - 3.5 * 3.5) * K * 10000, 1e-9, 'A to the packer 10,000 ft'); near(assert, g.V_bbl, 263.631, 1e-3, 'A bbl');
      near(assert, g.c_ann, C_ANN, 1e-15, 'one segment');
      const r = I.apb(model(), [{ kind: 'heat', dT: 100 }], { annuli: [{ name: 'A', fluid: 'custom', alpha: 2.5e-4, c: 3.125e-6 }] }).annuli[0];
      assert.strictEqual(r.Vsource, 'strings'); near(assert, r.V_bbl, 263.631, 1e-3, 'V used'); near(assert, r.steps[0].p_psig, 5993.63, 0.01, 'dp independent of V');
      near(assert, r.steps[0].p_psig, 5993.63, 0.01, 'same pressure');
      // annulus B: 7" 26 inside 9-5/8" 47 (ID 8.681, wall 0.472) to 6,000 ft
      const M = model(); M.well.strings = M.well.strings.concat([{ kind: 'casing', tubKey: null, id: 8.681, od: 9.625, wall: 0.472, rough: 0.0006, topMd: 0, botMd: 6000 }]);
      const gB = I.apb.geometry(M, 'B', {});
      assert.ok(gB.ok); near(assert, gB.V_bbl, (8.681 * 8.681 - 49) * K * 6000, 1e-9, 'B volume'); assert.strictEqual(gB.botMd, 6000);
      assert.ok(gB.warnings.some((w) => w.code === 'VOLUME_TO_SHOE'));
      near(assert, gB.c_ann, (Math.pow(8.681, 3) / 0.472 + Math.pow(7, 3) / 0.362) / (30e6 * (8.681 * 8.681 - 49)), 1e-15, 'B thin compliance');
      assert.strictEqual(I.apb.geometry(model(), 'B', {}).ok, false, 'no second casing → no annulus B');
      // tapered tubing: 3-1/2" to 5,000 ft, 2-7/8" (OD 2.875, wall 0.217) below: volume and compliance volume-weighted
      const MT = model(); MT.well.strings = [{ kind: 'tubing', id: 2.992, od: 3.5, wall: 0.254, topMd: 0, botMd: 5000 }, { kind: 'tubing', id: 2.441, od: 2.875, wall: 0.217, topMd: 5000, botMd: 10000 }, MT.well.strings[1]];
      const gT = I.apb.geometry(MT, 'A', {}), v1 = (6.276 * 6.276 - 12.25) * K * 5000, v2 = (6.276 * 6.276 - 2.875 * 2.875) * K * 5000;
      const c2 = (Math.pow(6.276, 3) / 0.362 + Math.pow(2.875, 3) / 0.217) / (30e6 * (6.276 * 6.276 - 2.875 * 2.875));
      near(assert, gT.V_bbl, v1 + v2, 1e-9, 'tapered volume'); near(assert, gT.c_ann, (v1 * C_ANN + v2 * c2) / (v1 + v2), 1e-15, 'volume-weighted compliance');
      // Lamé: hand value on the fixture pipes (plane stress, ν 0.30) and the thin limit
      const E = 30e6, nu = 0.3, a = 3.138, b = 3.5, ai = 1.496, bi = 1.75;
      const hand = 2 * (a * a / E * ((a * a + b * b) / (b * b - a * a) + nu) + bi * bi / E * ((bi * bi + ai * ai) / (bi * bi - ai * ai) - nu)) / (a * a - bi * bi);
      near(assert, I.apb.compliance({ id: 6.276, wall: 0.362 }, { od: 3.5, wall: 0.254 }, 'lame'), hand, 1e-15, 'Lamé hand');
      const ratio = (t) => I.apb.compliance({ id: 6.276, wall: t }, { od: 3.5, wall: t }, 'lame') / I.apb.compliance({ id: 6.276, wall: t }, { od: 3.5, wall: t }, 'thin');
      assert.ok(Math.abs(ratio(0.001) - 1) < 2e-3 && Math.abs(ratio(0.001) - 1) < Math.abs(ratio(0.1) - 1), 'Lamé → thin as the walls thin: ' + ratio(0.1) + ' → ' + ratio(0.001));
      const rl = I.apb(model(), [{ kind: 'heat', dT: 100 }], { annuli: [Object.assign({}, A0, { ballooning: 'lame' })] }).annuli[0];
      near(assert, rl.steps[0].p_psig, 0.025 / (3.125e-6 + hand), 1e-6, 'Lamé build-up');
    },
  },
  {
    name: 'AP9 step chain items (MISSING_ENGINE without 5.2/L2; fake annulusTemps → ΔT of the annulus means); open annulus; nothing throws on bad input',
    wp: WP,
    run(app, assert) {
      const I = built(app, assert);
      const M = model(); M.integrity.steps = [{ id: 's1', kind: 'flow', thp_psig: 1000 }];
      const orig = I.annulusTemps, real = typeof orig === 'function' && !orig.NOT_BUILT;
      if (!real) {
        const r = I.apb(M, [{ kind: 'step', stepId: 's1' }], { annuli: [A0], T0_F: 150 }).annuli[0];
        assert.ok(r.warnings.some((w) => w.code === 'MISSING_ENGINE'), 'MISSING_ENGINE while annulusTemps is a stub');
        near(assert, r.steps[0].p_psig, 0, 0, 'no temperature change applied');
      }
      // a fake annulusTemps with the §5.2.4 shape: set state 150 °F flat; step s1 linear 250 at the surface → 150 at 10,000 ft (mean 200)
      I.annulusTemps = function (Mx, step) {
        const flow = step && step.kind === 'flow';
        return { ok: true, verified: false, annuli: [{ name: 'A', tAt: (md) => (flow ? 250 - 0.01 * md : 150), tMean: flow ? 200 : 150 }] };
      };
      try {
        const r = I.apb(M, [{ kind: 'step', stepId: 's1' }], { annuli: [A0] }).annuli[0];
        assert.strictEqual(r.T0source, 'annulusTemps', 'T0 from the set state');
        near(assert, r.T0_F, 150, 1e-9, 'T0'); near(assert, r.steps[0].dT, 50, 1e-9, 'ΔT = 200 − 150');
        near(assert, r.steps[0].p_psig, 2.5e-4 * 50 / (3.125e-6 + C_ANN), 1e-6, 'build-up from the step');
        const r2 = I.apb(M, [{ kind: 'step', stepId: 'nope' }], { annuli: [A0] }).annuli[0];
        assert.ok(r2.warnings.some((w) => w.code === 'NO_STEP'));
      } finally { I.annulusTemps = orig; }
      // open annulus
      const o = I.apb(model(), [{ kind: 'heat', dT: 100 }], { annuli: [Object.assign({}, A0, { open: true })] }).annuli[0];
      near(assert, o.steps[0].p_psig, 0, 0, 'no build-up'); assert.strictEqual(o.verdict, 'ok'); assert.ok(o.warnings.some((w) => w.code === 'OPEN_ANNULUS'));
      // bad input
      [null, undefined, 5, 'x', {}].forEach((m) => { const r = I.apb(m, [{ kind: 'heat', dT: 10 }], {}); assert.ok(r && Array.isArray(r.errors), 'model ' + String(m)); });
      [null, 5, 'x', [null, 3, { kind: 'zz' }, { kind: 'heat', dT: 'q' }]].forEach((ch) => { const r = I.apb(model(), ch, { annuli: [A0] }); assert.ok(r && Array.isArray(r.annuli)); });
      const big = I.apb(model(), [{ kind: 'heat', dT: 10 }], { annuli: [Object.assign({}, A0, { V_bbl: 10, gasV_bbl: 20 })] });
      assert.ok(big.errors.some((e) => /gas cap/.test(e)), 'gas cap ≥ volume refused');
      const none = I.apb(J(F.FIXTURE_MODEL), [], {});
      assert.ok(none.annuli[0].warnings.some((w) => w.code === 'NO_CHAIN'), 'empty chain said');
    },
  },
  {
    name: 'AP10 budget: APB for 3 annuli × 20 chain steps (water correlation) ≤ 20 ms in container Node (median of 7)',
    wp: WP,
    run(app, assert) {
      const I = built(app, assert);
      const M = model(); M.well.strings = M.well.strings.concat([{ kind: 'casing', id: 8.681, od: 9.625, wall: 0.472, topMd: 0, botMd: 6000 }, { kind: 'casing', id: 12.415, od: 13.375, wall: 0.48, topMd: 0, botMd: 3000 }]);
      const chain = Array.from({ length: 20 }, (_, k) => (k % 4 === 1 ? { kind: 'bleed', to_psig: 500 } : k % 4 === 3 ? { kind: 'topup' } : { kind: 'heat', dT: k % 2 ? -40 : 60 }));
      const anns = [{ name: 'A' }, { name: 'B' }, { name: 'C' }];
      const r0 = I.apb(M, chain, { annuli: anns, T0_F: 140 });
      assert.strictEqual(r0.annuli.length, 3); assert.ok(r0.annuli.every((a) => a.steps.length === 20 && a.props.source === 'correlation'), 'three annuli, 20 steps, correlation');
      const ts = [];
      for (let i = 0; i < 7; i++) { const t = process.hrtime.bigint(); I.apb(M, chain, { annuli: anns, T0_F: 140 }); ts.push(Number(process.hrtime.bigint() - t) / 1e6); }
      ts.sort((a, b) => a - b);
      assert.ok(ts[3] <= 20, 'median ' + ts[3].toFixed(2) + ' ms ≤ 20 ms');
    },
  },
];
