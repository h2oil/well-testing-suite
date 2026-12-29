// Release 5.2 lane 5.2/L1 — the seven load cases on the fixture well (docs/V5X-PLAN.md §5.2.4, §5.2.7 I1, V52-D9 / D12 / D13;
// fixture tests/_v5x-52-shapes.js L52-* / T52-BEND / M52-MAASP-A). Every engine value is checked against the fixture AND a hand line.
//
//   IL1 L52-TLEAK / TEST / GTS / INJ (+ casing below the packer) / EVAC: p_i, p_o, ΔP at the surface and the packer / shoe, the burst / collapse
//       SF; the injection burst governs at 10,000 ft (SF 1.50145).
//   IL2 L52-AXIAL and L52-VME-TOP / -PACKER: pressure-area axial 231,410.28 / −28,589.72 lbf, σ_a, SF 2.60977, buoyancy information; Lamé σ_θ and
//       VME 38,090.20 / 36,849.87 = VME(862.83, 3,822, 0) (shift identity).
//   IL3 L52-SHUT and the SITHP source order (V52-D12): user override → Test Data Sheet → shut-in solve → p̄r column (1,500 with the datum at the
//       packer, 1,447.5 at the mid-perforation), every result tagged with its source.
//   IL4 every case lists every point (surface, string tops / shoes, packer, every 500 ft TVD; ≤ 200); design-factor edits move the verdicts;
//       an empty model answers NO_MODEL / NO_WELL without throwing; 3 strings × 7 cases ≤ 20 ms (§5.2.10).
//   IL5 T52-BEND and a deviated well: σ_b = 218.166·OD·DLS added on the tension side of the VME check in the build section only; the weight term
//       on TVD (hand minimum-curvature arithmetic).
'use strict';

const F = require('./_v5x-52-shapes.js');
const WP = 'V52L1';
const J = (o) => JSON.parse(JSON.stringify(o));
const caseOf = (id) => F.CASES.find((c) => c.id === id);
const near = (assert, a, b, tol, m) => assert.ok(typeof a === 'number' && Math.abs(a - b) <= tol, m + ': ' + a + ' vs ' + b + ' (tol ' + tol + ')');
const ptAt = (c, md) => c.pts.find((p) => Math.abs(p.md - md) < 1e-6);
const As = Math.PI / 4 * (49 - 6.276 * 6.276);
const lame = (sa, pi, po, od, id) => {   // independent Lamé + von Mises at the inner wall
  const ro = od / 2, ri = id / 2, A = ro * ro - ri * ri, sr = -pi, st = (pi * ri * ri - po * ro * ro) / A + (pi - po) * ro * ro / A;
  return { st, vme: Math.sqrt(0.5 * ((sa - st) ** 2 + (st - sr) ** 2 + (sr - sa) ** 2)) };
};
function built(app, assert) {
  const I = app.win.WTS_wp_integrity;
  ['loads', 'sithp', 'bendingStress'].forEach((f) => assert.ok(typeof I[f] === 'function' && !I[f].NOT_BUILT, f + ' built (not the Wave-0 stub)'));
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
    name: 'IL1 L52-TLEAK / TEST / GTS / INJ / EVAC on the fixture well: pressures, ΔP and SF at the surface, the packer and the shoe (hand arithmetic)',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const I = app.win.WTS_wp_integrity, M = seed(app);
      const L = I.loads(M, { solve: false });
      assert.ok(L.ok, JSON.stringify(L.errors)); assert.strictEqual(L.verified, false);
      assert.strictEqual(L.sithpSource, caseOf('L52-TLEAK').expected.sithpSource); assert.strictEqual(L.sithp, 4000);
      const gpk = 0.052 * 8.6, gbk = 0.465;
      const by = (id, s) => L.cases.find((c) => c.id === id && (!s || s.test(c.string)));
      // tubing leak on the production casing (string index 1), 0 … packer
      const tl = by('tleak'), etl = caseOf('L52-TLEAK').expected;
      assert.strictEqual(tl.string, 'casing:1');
      [0, 10000].forEach((md, j) => {
        const p = ptAt(tl, md);
        near(assert, p.pi, etl.pi[j], 0.01, 'TLEAK p_i ' + md); near(assert, p.pi, 4000 + gpk * md, 1e-6, 'hand p_i ' + md);
        near(assert, p.po, etl.po[j], 0.01, 'TLEAK p_o ' + md); near(assert, p.po, gbk * md, 1e-6, 'hand p_o ' + md);
        near(assert, p.dp, etl.dp[j], 0.01, 'TLEAK ΔP ' + md);
      });
      near(assert, tl.byKind.burst.sf, etl.sf, 0.01, 'TLEAK SF'); assert.strictEqual(tl.byKind.burst.md, 0, 'max ΔP at the surface');
      assert.deepStrictEqual(J(tl.governing).kind, 'burst', 'burst governs the tubing leak'); near(assert, tl.governing.sf, 7240 / 4000, 1e-9, 'hand 7,240/4,000');
      // annulus test
      const te = by('test'), ete = caseOf('L52-TEST').expected;
      near(assert, ptAt(te, 0).dp, ete.dp[0], 0.01, 'TEST surface'); near(assert, ptAt(te, 10000).dp, ete.dp[1], 0.01, 'TEST packer');
      near(assert, te.byKind.burst.sf, ete.sf, 0.01, 'TEST SF'); near(assert, ptAt(te, 10000).dp, 3000 + gpk * 10000 - gbk * 10000, 1e-6, 'hand');
      // gas to surface, tubing
      const gt = by('gts'), egt = caseOf('L52-GTS').expected;
      assert.strictEqual(gt.string, 'tubing');
      [0, 10000].forEach((md, j) => { const p = ptAt(gt, md); near(assert, p.pi, egt.pi[j], 0.01, 'GTS p_i'); near(assert, p.po, egt.po[j], 0.01, 'GTS p_o'); near(assert, p.dp, egt.dp[j], 0.01, 'GTS ΔP'); });
      near(assert, gt.byKind.burst.sf, egt.sf, 0.01, 'GTS SF'); near(assert, gt.byKind.burst.sf, 10160 / 4000, 1e-9, 'hand 10,160/4,000');
      // injection: tubing and the casing below the packer
      const ei = caseOf('L52-INJ').expected, it = by('inj', /^tubing/), ic = by('inj', /casingBelowPacker/);
      near(assert, ptAt(it, 0).dp, ei.tubDp, 0.01, 'INJ tubing ΔP'); near(assert, ptAt(it, 10000).dp, ei.tubDp, 0.01, 'INJ tubing ΔP at the packer');
      near(assert, it.byKind.burst.sf, ei.tubSf, 0.01, 'INJ tubing SF');
      near(assert, ptAt(ic, 10000).dp, ei.casBelowDp[0], 0.01, 'below packer 10,000'); near(assert, ptAt(ic, 10300).dp, ei.casBelowDp[1], 0.01, 'below packer shoe');
      near(assert, ptAt(ic, 10300).dp, 9472 + gpk * 300 - gbk * 10300, 1e-6, 'hand shoe');
      assert.strictEqual(ic.byKind.burst.md, ei.casBelowGovMd, 'burst governs at 10,000 ft'); near(assert, ic.byKind.burst.sf, ei.casBelowSf, 0.01, 'SF 1.50145');
      near(assert, ic.byKind.burst.sf, 7240 / 4822, 1e-9, 'hand 7,240/4,822');
      // finding recorded in the plan records: the von Mises check at the shoe (Yp/VME 1.70575, ratio 1.36460) is a hair below the burst
      // ratio at 10,000 ft (1.50145 / 1.10 = 1.36495), so the overall governing check of this case is triaxial at the shoe
      const vs = ptAt(ic, 10300), hv = lame(-0.468 * 10300, vs.pi, vs.po, 7, 6.276);
      near(assert, vs.vme, hv.vme, 1e-6, 'hand VME at the shoe'); assert.strictEqual(ic.governing.kind, 'tri'); assert.strictEqual(ic.governing.md, 10300);
      // evacuation without a rating: open; with the fixture's user example 5,000 → IR3
      const ev = by('evac'); near(assert, -ptAt(ev, 10300).dp, caseOf('L52-EVAC').expected.pc, 1e-4, 'EVAC load at the shoe');
      // tubing evacuated against the packer fluid (the entered 10,000 collapse rating of the tubing)
      const tv = by('tubEvac'); near(assert, tv.byKind.collapse.sf, 10000 / (gpk * 10000), 1e-9, 'tubing evacuated 10,000/4,472');
      L.cases.forEach((c) => assert.strictEqual(c.pts.length, c.pts.filter((p) => isFinite(p.vme)).length, c.id + ' all points finite'));
    },
  },
  {
    name: 'IL2 L52-AXIAL (pressure-area 231,410.28 / −28,589.72 lbf) and L52-VME-TOP / -PACKER (38,090.20 / 36,849.87 psi; shift identity)',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const I = app.win.WTS_wp_integrity, L = I.loads(seed(app), { solve: false }), ax = caseOf('L52-AXIAL'), e = ax.expected;
      const cas = L.strings.find((s) => s.idx === 1);
      assert.strictEqual(cas.lbft, 26, 'nominal 26 lb/ft from the catalogue row with the same OD / ID');
      near(assert, cas.Ftop_lbf, e.Ftop_lbf, ax.tol.Ftop_lbf, 'F top'); near(assert, cas.Ftop_lbf, 26 * 10300 - 0.468 * 10300 * As, 1e-6, 'hand F top');
      near(assert, cas.sigmaAtop_psi, e.sigmaAtop_psi, ax.tol.sigmaAtop_psi, 'σ_a top'); near(assert, cas.sfAxialTop, e.sfAxial, ax.tol.sfAxial, 'SF axial');
      near(assert, cas.BF, e.BF, ax.tol.BF, 'buoyancy factor (information)'); near(assert, cas.FeffTop_lbf, e.FeffTop_lbf, ax.tol.FeffTop_lbf, 'effective tension (information)');
      const tl = L.cases.find((c) => c.id === 'tleak'), pk = ptAt(tl, 10000), top = ptAt(tl, 0);
      near(assert, pk.Fa, e.Fpk_lbf, ax.tol.Fpk_lbf, 'F at the packer'); near(assert, pk.sa, e.sigmaApk_psi, ax.tol.sigmaApk_psi, 'σ_a at the packer');
      near(assert, pk.Fa, 26 * 300 - 0.468 * 10300 * As, 1e-6, 'hand F packer');
      assert.ok(L.warnings.some((w) => w.code === 'AXIAL_AS_LANDED'), 'AXIAL_AS_LANDED stated');
      const vt = caseOf('L52-VME-TOP');
      near(assert, top.sr, vt.expected.sr, vt.tol, 'σ_r top'); near(assert, top.st, vt.expected.st, vt.tol, 'σ_θ top');
      near(assert, top.vme, vt.expected.vme, vt.tol, 'VME top'); near(assert, top.sf.tri, vt.expected.sf, 1e-4, 'SF top');
      near(assert, top.vme, lame(vt.input.sigmaA, 4000, 0, 7, 6.276).vme, 0.01, 'hand VME top');
      const vp = caseOf('L52-VME-PACKER');
      near(assert, pk.st, vp.expected.st, vp.tol, 'σ_θ packer'); near(assert, pk.vme, vp.expected.vme, vp.tol, 'VME packer'); near(assert, pk.sf.tri, vp.expected.sf, 1e-4, 'SF packer');
      near(assert, I.vme(pk.sa + pk.po, pk.pi - pk.po, 0, 7, 6.276).vme, vp.expected.vmeShifted, vp.tol, 'VME(σa + p_o, p_i − p_o, 0)');
      near(assert, pk.vme, lame(vp.input.sigmaA, 8472, 4650, 7, 6.276).vme, 0.01, 'hand VME packer');
    },
  },
  {
    name: 'IL3 L52-SHUT and the SITHP sources (V52-D12): user → Test Data Sheet → shut-in solve → p̄r column (1,500 at the packer datum, 1,447.5 at mid-perf)',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const W = app.win, I = W.WTS_wp_integrity, M = seed(app), k = caseOf('L52-SHUT');
      let s = I.sithp(M); assert.deepStrictEqual([s.psig, s.source], [4000, 'user'], 'the stored override');
      s = I.sithp(M, { sithp_psig: 3500 }); assert.deepStrictEqual([s.psig, s.source], [3500, 'user'], 'an explicit override');
      const M0 = seed(app, (r) => { r.integrity.loads.sithp_psig = null; });
      s = I.sithp(M0, { testlog: { id: 'S1', psig: 1600 } }); assert.deepStrictEqual([s.psig, s.source], [1600, 'testlog:S1'], 'a Test Data Sheet shut-in');
      const si = W.WTS_wp_system.shutIn(M0);
      s = I.sithp(M0); assert.strictEqual(s.source, 'shutIn'); near(assert, s.psig, si.sithp, 1e-9, 'the shipped shut-in solve (gas-filled worst case)');
      s = I.sithp(M0, { solve: false }); assert.strictEqual(s.source, 'prColumn');
      near(assert, s.psig, 5014.696 - 14.696 - 0.10 * 10150, 1e-9, 'gas column from the mid-perforation (gas 0.10 psi/ft)');
      s = I.sithp(M0, { solve: false, fluidGrad: k.input.fluidGrad, prDatumTvd: k.input.prDatumTvd });
      near(assert, s.psig, k.expected.pi[0], k.tol, 'L52-SHUT SITHP 1,500 (datum at the packer)'); assert.strictEqual(s.source, k.expected.sithpSource);
      s = I.sithp(M0, { solve: false, fluidGrad: k.input.fluidGrad });
      near(assert, s.psig, k.expected.sithpAtMidPerfDatum, k.tol, 'datum at the mid-perforation 10,150 ft → 1,447.5');
      // the shut-in case itself
      const L = I.loads(M0, { solve: false, prDatumTvd: k.input.prDatumTvd }), sh = L.cases.find((c) => c.id === 'shut');
      assert.strictEqual(L.sithpShutSource, 'prColumn');
      near(assert, ptAt(sh, 0).pi, k.expected.pi[0], k.tol, 'p_i surface'); near(assert, ptAt(sh, 10000).pi, k.expected.pi[1], k.tol, 'p_i packer');
      near(assert, ptAt(sh, 0).dp, k.expected.dp[0], k.tol, 'ΔP surface'); near(assert, ptAt(sh, 10000).dp, k.expected.dp[1], k.tol, 'ΔP packer');
      // without p̄r and without a solve: NEEDS_PR, never a throw
      const Mx = J(M0); Mx.res = {}; s = I.sithp(Mx, { solve: false }); assert.strictEqual(s.ok, false); assert.strictEqual(s.code, 'NEEDS_PR');
    },
  },
  {
    name: 'IL4 every case lists every point; design-factor edits move the verdicts; an empty model is refused without throwing; 3 strings × 7 cases ≤ 20 ms',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const I = app.win.WTS_wp_integrity, M = seed(app), L = I.loads(M, { solve: false });
      const want = (a, b) => { const o = []; for (let z = a; z <= b; z += 500) o.push(z); [10000, 10300].forEach((x) => { if (x >= a && x <= b && o.indexOf(x) === -1) o.push(x); }); return o.sort((x, y) => x - y); };
      L.cases.forEach((c) => {
        const mds = c.pts.map((p) => p.md), a = mds[0], b = mds[mds.length - 1];
        assert.deepStrictEqual(J(mds), want(a, b), c.id + ' ' + c.string + ': surface, packer, shoe and every 500 ft TVD');
        assert.ok(c.pts.length <= 200);
      });
      assert.deepStrictEqual(J(L.cases.map((c) => c.id + ':' + c.string)), ['tleak:casing:1', 'test:casing:1', 'test:tubing', 'gts:tubing', 'inj:tubing', 'inj:casingBelowPacker', 'shut:tubing', 'evac:casing:1', 'tubEvac:tubing']);
      assert.deepStrictEqual(J(L.df), { burst: 1.1, collapse: 1, tension: 1.3, triaxial: 1.25 }, 'design factors (assumed, O52-3)');
      // a burst design factor of 2.0 fails the tubing leak (SF 1.81) — and only the burst-governed cases
      const L2 = I.loads(M, { solve: false, df: { burst: 2.0 } });
      assert.strictEqual(L2.cases.find((c) => c.id === 'tleak').verdict, 'fail'); assert.strictEqual(L2.verdict, 'fail');
      assert.strictEqual(L2.cases.find((c) => c.id === 'tleak').pts[0].verdict, 'fail');
      // stored df edits work the same (the page writes integrity.df)
      const M3 = seed(app, (r) => { r.integrity.df.tension = 3.0; });
      assert.strictEqual(I.loads(M3, { solve: false }).cases.find((c) => c.id === 'tleak').verdict, 'fail', 'tension DF 3.0 > SF 2.61');
      // an out-of-range stored fluid input falls back to its default and says so
      const Mf = seed(app, (r) => { r.integrity.fluids.packer_ppg = 45; });
      const Lf = I.loads(Mf, { solve: false });
      assert.ok(Lf.warnings.some((w) => w.code === 'FLUID_DEFAULTED'), 'FLUID_DEFAULTED'); assert.strictEqual(Lf.fluids.packer_ppg, 8.6);
      assert.ok(!L.warnings.some((w) => w.code === 'FLUID_DEFAULTED'), 'not on the fixture');
      // load-case selection
      assert.deepStrictEqual(J(I.loads(M, { solve: false, use: ['evac'] }).cases.map((c) => c.id)), ['evac']);
      // empty / incomplete models
      const a = I.loads(null), b = I.loads({}), c = I.loads({ well: { survey: [], strings: [] } });
      assert.strictEqual(a.code, 'NO_MODEL'); assert.strictEqual(b.code, 'NO_MODEL'); assert.strictEqual(c.ok, false); assert.strictEqual(c.code, 'NO_WELL');
      // budget (§5.2.10): 3 strings × 7 cases ≤ 20 ms (best of 5 runs in this process)
      const M4 = seed(app, (r) => { r.strings.push({ kind: 'casing', tubKey: null, id: 8.681, od: 9.625, wall: 0.472, rough: 0.0006, topMd: 0, botMd: 6000 }); r.integrity.ratings.push({ str: 2, grade: 'N80', Yp_psi: 80000, source: 'barlow' }); });
      let best = Infinity, n = 0;
      for (let k = 0; k < 5; k++) { const t0 = process.hrtime.bigint(); const r = I.loads(M4, { solve: false }); best = Math.min(best, Number(process.hrtime.bigint() - t0) / 1e6); n = r.strings.length; }
      assert.strictEqual(n, 3, 'three strings rated');
      assert.ok(best <= 20, 'loads 3 strings × 7 cases: ' + best.toFixed(2) + ' ms (budget 20)');
    },
  },
  {
    name: 'IL5 T52-BEND 4,581.49 psi; a deviated well: bending added on the tension side in the build only, weight on TVD (hand minimum curvature)',
    wp: WP,
    run(app, assert) {
      built(app, assert);
      const I = app.win.WTS_wp_integrity, b = caseOf('T52-BEND');
      near(assert, I.bendingStress(b.input.od_in, b.input.dls), b.expected.sigmaB, b.tol.sigmaB, 'σ_b');
      near(assert, I.bendingStress.K, b.expected.k, b.tol.k, '218.166'); near(assert, I.bendingStress(7, 3), 30e6 * 3.5 * 3 * Math.PI / 180 / 1200, 1e-9, 'hand E·r·κ');
      // kick-off at 2,000 ft, build 3°/100 ft to 30° at 3,000 ft, then tangent to 10,300 ft MD
      const M = seed(app, (r) => { r.survey = [[0, 0, 0], [2000, 0, 0], [3000, 30, 0], [10300, 30, 0]]; });
      const R = 1000 / (Math.PI / 6), tvd = (md) => md <= 2000 ? md : (md <= 3000 ? 2000 + R * Math.sin((md - 2000) / R) : 2000 + R * 0.5 + (md - 3000) * Math.cos(Math.PI / 6));
      const L = I.loads(M, { solve: false }), cas = L.strings.find((s) => s.idx === 1);
      near(assert, cas.Ftop_lbf, 26 * tvd(10300) - 0.468 * tvd(10300) * As, 0.01, 'weight term on TVD (hand)');
      const tl = L.cases.find((c) => c.id === 'tleak');
      assert.ok(L.warnings.some((w) => w.code === 'BENDING_ON'), 'bending stated');
      const inBuild = tl.pts.filter((p) => p.md > 2000 + 1e-6 && p.md <= 3000 + 1e-6), outside = tl.pts.filter((p) => p.md <= 2000 || p.md > 3000 + 1e-6);
      assert.ok(inBuild.length >= 2, 'points in the build section');
      inBuild.forEach((p) => {
        near(assert, p.tvd, tvd(p.md), 0.01, 'TVD at ' + p.md);
        near(assert, p.sb, 218.166 * 7 * 3, 0.05, 'σ_b at ' + p.md);
        const v = Math.max(lame(p.sa + p.sb, p.pi, p.po, 7, 6.276).vme, lame(p.sa - p.sb, p.pi, p.po, 7, 6.276).vme);
        near(assert, p.vme, v, 1e-6, 'VME with bending (worse side) at ' + p.md);
        assert.ok(p.vme > lame(p.sa, p.pi, p.po, 7, 6.276).vme, 'bending raises the VME at ' + p.md);
      });
      outside.forEach((p) => assert.strictEqual(p.sb, 0, 'no bending at ' + p.md));
      // bending can be switched off for a check (the default is on, O52-7)
      assert.ok(I.loads(M, { solve: false, bending: false }).cases[0].pts.every((p) => p.sb === 0));
    },
  },
];
