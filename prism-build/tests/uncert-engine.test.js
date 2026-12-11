// 5.0 lane L2 — WTS_uncert engine (prism-build/49-calc-uncert.js; contract tests/_v5-l2-shapes.js, docs/V5-PLAN.md §3.2 / §4.2).
//
// Expected values are the fixture's hand values (AGA Report No. 3 / API MPMS 14.3 Part 1 (1990) §1.12.5 Tables 1-6 / 1-7 rows,
// L2-PERT-1, L2-GOR-1, L2-REC-1) or hand forms written out below:
//   • orifice gas over the AGA-3 engine: chain rule S_engine = S_closed + S(Cd) + ½·S(Zb) − ½·S(Z) with
//       S_closed(d) = 2/(1 − β⁴) − 1.4β⁴x1/(kY1), S_closed(D) = −2β⁴/(1 − β⁴) + 1.4β⁴x1/(kY1),
//       S_closed(ΔP) = ½ − (0.41 + 0.35β⁴)x1/(kY1), S_closed(P) = ½ + (0.41 + 0.35β⁴)x1/(kY1), S_closed(T, G, Z) = −½;
//   • liquid meter (net-oil chain rate = IV·MF·CTL·(1 − BS&W)·shrinkage·1440/interval): S(IV) = S(MF) = S(shr) = 1,
//     S(BS&W) = −b/(1 − b), S(T_line, absolute °R) = T_R·dlnCTL/dT = −T_R·α(1 + 1.6αΔt), α = 341.0957/ρ60² (Table 6A crude);
//   • base check: (P_meter/P_lab)·(T_lab/T_meter) — 14.65 vs 14.696 psia at 60 °F → 0.996870 (−0.313 %).
// Every test fails on the Wave-0 stub (NOT_BUILT).
'use strict';

const WP = 'V5L2';
const FX = require('./_v5-l2-shapes.js');
const near = (assert, a, b, tol, what) => assert.ok(Number.isFinite(a) && Math.abs(a - b) <= tol, what + ': got ' + a + ', want ' + b + ' ± ' + tol);
const C = (id) => FX.CASES.find((c) => c.id === id);
const T17 = { D: 4.026, d: 2.013, hw: 50, Ps: 250 - 14.696, TfF: 60, SG: 0.6, mu: 0.0108 };   // Table 1-7 conditions: 4 in, β 0.5, 250 psia, 50 inH2O
const S = (b, k) => (b.rows.find((r) => r.key === k) || {}).S;

module.exports = [
  {
    name: 'UE1 L2-AGA-LIQ: combine reproduces AGA-3 Table 1-6 (contributions, sum, U95, shares); orifice-liquid budget from β gives the same',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_uncert, cs = C('L2-AGA-LIQ');
      assert.ok(U && !U.NOT_BUILT, 'WTS_uncert built');
      const b = U.combine(cs.input.rows);
      assert.ok(b.ok, 'ok');
      b.rows.forEach((r, i) => { near(assert, r.contrib, cs.expected.contrib[i], cs.tol, 'contrib ' + r.name); near(assert, r.share, cs.expected.share[i], cs.tol, 'share ' + r.name); });
      near(assert, b.sum, cs.expected.sum, cs.tol, 'sum'); near(assert, b.U95_pct, cs.expected.U95_pct, cs.tol, 'U95');
      near(assert, Math.round(b.U95_pct * 100) / 100, cs.published.U95_pct, 1e-12, 'printed 0.57 %');
      assert.strictEqual(b.k, 2); assert.strictEqual(b.verified, false); assert.strictEqual(b.label, FX.BUDGET_FIELDS.label.replace(/^always '|'$/g, ''));
      const ol = U.budget({ basis: 'orifice-liquid', inputs: { beta: 0.5 } });
      assert.ok(ol.ok && ol.basis === 'orifice-liquid');
      near(assert, ol.U95_pct, cs.expected.U95_pct, cs.tol, 'orifice-liquid from β 0.5 (S formulas of the table)');
      assert.strictEqual(ol.verified, false);
    }
  },
  {
    name: 'UE2 L2-AGA-GAS: Table 1-7 formula rows give 0.6634 %; the printed rows (D row misprint) would give 0.6708',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_uncert, cs = C('L2-AGA-GAS');
      const b = U.combine(cs.input.rows);
      b.rows.forEach((r, i) => near(assert, r.contrib, cs.expected.contrib[i], cs.tol, 'contrib ' + r.name));
      near(assert, b.sum, cs.expected.sum, cs.tol, 'sum'); near(assert, b.U95_pct, cs.expected.U95_pct, cs.tol, 'U95');
      near(assert, b.rows[3].contrib, 0.0011, 1.2e-5, 'D row (S·u)² = 0.0011, printed 0.0110');
      near(assert, Math.sqrt(cs.published.sum_printed), 0.6708, 1e-4, 'printed rows → 0.6708');
      const m = U.METHODS.find((x) => x.key === 'uncert.orificegas');
      assert.ok(m && m.status === 'provisional' && /0\.6634/.test(m.source) && /misprint/.test(m.source), 'method note states the discrepancy, provisional');
    }
  },
  {
    name: 'UE3 L2-PERT-1: perturb on f = 7·√a/√b gives S = ½, −½ and U95 = 1.118034 %; inputs untouched; h = 1e-4 relative',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_uncert, cs = C('L2-PERT-1');
      const x0 = Object.assign({}, cs.input.x0), fn = new app.win.Function('return ' + cs.input.fn)();
      const b = U.perturb(fn, x0, cs.input.u_pct);
      assert.ok(b.ok);
      near(assert, b.S.a, cs.expected.S.a, cs.tol, 'S a'); near(assert, b.S.b, cs.expected.S.b, cs.tol, 'S b');
      near(assert, b.U95_pct, cs.expected.U95_pct, cs.tol, 'U95');
      assert.strictEqual(JSON.stringify(x0), JSON.stringify(cs.input.x0), 'x0 not edited');
      const seen = [];
      U.perturb((x) => { seen.push(x.a); return x.a; }, { a: 50 }, { a: 1 });
      near(assert, seen[1], 50 * (1 + 1e-4), 1e-12, 'step +h'); near(assert, seen[2], 50 * (1 - 1e-4), 1e-12, 'step −h');
      const off = U.perturb((x) => x.T + 459.67, { T: 60 }, { T: 1 }, { offsets: { T: 459.67 } });
      near(assert, off.S.T, 1, 1e-9, 'offset: S relative to the absolute value');
    }
  },
  {
    name: 'UE4 L2-GOR-1 and L2-REC-1: GOR = RSS of the phase budgets (correlation stated); MPFM En 0.8900 consistent, inconsistent above 1, drift',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_uncert, g = C('L2-GOR-1'), rc = C('L2-REC-1');
      const b = U.budget({ basis: 'gor', inputs: g.input });
      near(assert, b.U95_pct, g.expected.U95_pct, g.tol, 'GOR U95');
      assert.ok(b.warnings.some((w) => w.code === 'CORRELATION_IGNORED'), 'shared separator P / T not modelled: said');
      const b2 = U.budget({ basis: 'gor', inputs: { gas: { U95_pct: 0.6634 }, oil: { U95_pct: 1 } } });
      near(assert, b2.U95_pct, g.expected.U95_pct, g.tol, 'GOR from budget objects');
      const r = U.reconcile(rc.input);
      assert.ok(r.ok);
      const o = r.phases.find((p) => p.phase === 'oil');
      near(assert, o.En, rc.expected.En, rc.tol, 'En'); assert.strictEqual(o.verdict, rc.expected.verdict);
      near(assert, o.En, 50 / Math.sqrt(52.5 * 52.5 + 20 * 20), 1e-12, 'hand');
      const r2 = U.reconcile({ mpfm: { gas_mscfd: 1200, U95_pct: 3 }, sep: { gas_mscfd: 1000, U95_pct: 2 } });
      assert.strictEqual(r2.phases[0].verdict, 'inconsistent');
      near(assert, r2.phases[0].En, 200 / Math.sqrt(36 * 36 + 20 * 20), 1e-12, 'gas En');
      const r3 = U.reconcile({ mpfm: { oil_stbd: 1050, U95_pct: 5 }, sep: { oil_stbd: 1000, U95_pct: 2 }, previous: { phase: 'oil', bias_pct: 2, days: 30 } });
      near(assert, r3.drift.per_day_pct, (5 - 2) / 30, 1e-12, 'drift %/day');
      assert.ok(!U.reconcile({ mpfm: {}, sep: {} }).ok, 'nothing to compare → ok:false, no throw');
    }
  },
  {
    name: 'UE5 orifice-gas budget over WTS_aga3_compute: Table 1-7 row order, Cd / Y rows S = 1, chain-rule cross-check against the analytic AGA-3 factor form within 1e-3',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_uncert, A = app.win.WTS_aga3_compute;
      const b = U.budget({ basis: 'orifice-gas', inputs: T17 });
      assert.ok(b.ok, JSON.stringify(b.errors));
      assert.strictEqual(JSON.stringify(b.rows.map((r) => r.key)), JSON.stringify(['Cd', 'Y', 'd', 'D', 'dP', 'P', 'Z', 'T', 'G']));
      assert.strictEqual(S(b, 'Cd'), 1); assert.strictEqual(S(b, 'Y'), 1);
      assert.strictEqual(b.basis, 'orifice-gas'); assert.strictEqual(b.verified, false);
      assert.strictEqual(JSON.stringify(b.rows.map((r) => r.u_pct)), JSON.stringify(FX.ROWS_GAS.map((r) => r.u_pct)), 'default u = Table 1-7 values');
      const a0 = A(T17), b4 = a0.beta4, yx = (0.41 + 0.35 * b4) * a0.x1 / (a0.k * a0.Y1), yb = 1.4 * b4 * a0.x1 / (a0.k * a0.Y1);
      const closed = { d: 2 / (1 - b4) - yb, D: -2 * b4 / (1 - b4) + yb, dP: 0.5 - yx, P: 0.5 + yx, T: -0.5, G: -0.5, Z: -0.5 };
      assert.strictEqual(b.check.length, 7);
      b.check.forEach((c) => {
        near(assert, c.S_closed, closed[c.name], 1e-12, 'closed form ' + c.name);
        assert.ok(Math.abs(c.resid) < 1e-3, 'chain rule ' + c.name + ' resid ' + c.resid);
      });
      // with Z typed (held), S(T) and S(G) are −½ within 1e-3 (only the Cd Re-term and Zb move)
      const z = U.budget({ basis: 'orifice-gas', inputs: Object.assign({}, T17, { Z: a0.Z }) });
      near(assert, S(z, 'T'), -0.5, 1e-3, 'S(T) with Z held'); near(assert, S(z, 'G'), -0.5, 3e-3, 'S(G) with Z held (Zb term −0.002)');
      near(assert, S(z, 'Z'), -0.5, 1e-3, 'S(Z)');
      near(assert, b.U95_pct, Math.sqrt(b.rows.reduce((s, r) => s + r.contrib, 0)), 1e-12, 'U95 = RSS');
    }
  },
  {
    name: 'UE6 rule P1: at the Re_D 4,000 floor the d, D, ΔP, P, T, G, Z rows have S = null and PERTURB_CLAMP; only Cd / Y remain in U95',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_uncert;
      const inp = { D: 2.067, d: 0.25, hw: 0.001, Ps: 5, TfF: 60, SG: 0.6, mu: 0.02 };
      assert.strictEqual(app.win.WTS_aga3_compute(inp).Re_D, 4000, 'case sits on the floor');
      const b = U.budget({ basis: 'orifice-gas', inputs: inp });
      assert.ok(b.ok);
      ['d', 'D', 'dP', 'P', 'T', 'G', 'Z'].forEach((k) => assert.strictEqual(S(b, k), null, k + ' S null'));
      assert.ok(b.warnings.some((w) => w.code === 'PERTURB_CLAMP'));
      near(assert, b.U95_pct, Math.sqrt(0.44 * 0.44 + 0.03 * 0.03), 1e-12, 'Cd and Y only');
    }
  },
  {
    name: 'UE7 rule P2: a probe Z (zProbe) is dropped for the P / T steps (Z re-solved, as with no Z); a typed Z is held',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_uncert, z0 = app.win.WTS_aga3_compute(T17).Z;
      const none = U.budget({ basis: 'orifice-gas', inputs: T17 });
      const probe = U.budget({ basis: 'orifice-gas', inputs: Object.assign({}, T17, { Z: z0, zProbe: true }) });
      const typed = U.budget({ basis: 'orifice-gas', inputs: Object.assign({}, T17, { Z: z0 }) });
      near(assert, S(probe, 'P'), S(none, 'P'), 1e-9, 'S(P) probe = re-solved'); near(assert, S(probe, 'T'), S(none, 'T'), 1e-9, 'S(T) probe = re-solved');
      assert.ok(Math.abs(S(typed, 'P') - S(none, 'P')) > 0.01, 'a typed Z misses the Z(P) term (' + S(typed, 'P') + ' vs ' + S(none, 'P') + ')');
    }
  },
  {
    name: 'UE8 liquid-meter budget over WTS_proving_compute (unrounded): S(IV) = S(MF) = S(shr) = 1, S(BS&W) = −b/(1 − b), S(T_line) by the Table 6A derivative; zero input',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_uncert, W = app.win;
      const a = { interval: 60, apiObs: 35, tHyd: 80, m0: 1000, m1: 1004.5, tLine: 120, bsw: 2, mf: 1.0, shr: 0.95 };
      const b = U.budget({ basis: 'liquid-meter', inputs: a });
      assert.ok(b.ok, JSON.stringify(b.errors));
      ['iv', 'mf', 'shr'].forEach((k) => near(assert, S(b, k), 1, 1e-8, 'S ' + k));
      near(assert, S(b, 'bsw'), -0.02 / 0.98, 1e-8, 'S BS&W');
      const rho = W.WTS_proving_api60(35, 80, 'crude').rho60, al = 341.0957 / (rho * rho), dt = 60;
      near(assert, S(b, 'tLine'), -(120 + 459.67) * al * (1 + 1.6 * al * dt), 1e-6, 'S T_line (absolute)');
      assert.strictEqual(b.basis, 'liquid-meter'); assert.strictEqual(b.verified, false);
      const z = U.budget({ basis: 'liquid-meter', inputs: Object.assign({}, a, { bsw: 0 }) });
      assert.strictEqual(S(z, 'bsw'), 0); assert.ok(z.warnings.some((w) => w.code === 'ZERO_INPUT'));
      const r = U.budget({ basis: 'liquid-meter', inputs: Object.assign({}, a, { mf: '' }) });
      assert.ok(!r.ok && /meter factor/i.test(r.errors[0]), 'no meter factor → ok:false');
    }
  },
  {
    name: 'UE9 contract: BUDGET fields, label, k = 2, verified:false; bad input never throws; standard-conditions check; gas budget time',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_uncert;
      const b = U.budget({ basis: 'orifice-gas', inputs: T17 });
      ['ok', 'errors', 'warnings', 'U95_pct', 'k', 'rows', 'verified', 'basis', 'label'].forEach((k) => assert.ok(k in b, 'field ' + k));
      b.rows.forEach((r) => ['name', 'u_pct', 'S', 'contrib', 'share'].forEach((k) => assert.ok(k in r, 'row field ' + k)));
      assert.strictEqual(U.LABEL, 'screening estimate — input uncertainties are your judgement');
      assert.ok(!U.budget({ basis: 'orifice-gas', inputs: {} }).ok);
      assert.ok(!U.budget({ basis: 'nope' }).ok);
      assert.ok(!U.combine([{ name: 'x', u_pct: -1, S: 1 }]).ok);
      assert.ok(!U.perturb(null, null, {}).ok);
      assert.ok(!U.perturb(() => 0, { a: 1 }, { a: 1 }).ok, 'zero base result');
      const bc = U.baseCheck({ meter: { TbF: 60, Pb: 14.65 }, lab: { TbF: 60, Pb: 14.696 } });
      near(assert, bc.factor, 14.65 / 14.696, 1e-12, 'base factor'); assert.strictEqual(bc.level, 'warn');
      // best of 5 batches: budget() is pure, scheduler / GC noise only adds time, so the minimum is the cost (budget unchanged)
      let ms = Infinity;
      for (let b = 0; b < 5; b++) {
        const t0 = process.hrtime.bigint();
        for (let i = 0; i < 5; i++) U.budget({ basis: 'orifice-gas', inputs: Object.assign({}, T17, { SG: 0.6 + i * 0.01 }) });
        ms = Math.min(ms, Number(process.hrtime.bigint() - t0) / 1e6 / 5);
      }
      assert.ok(ms <= 50, 'gas budget ' + ms.toFixed(1) + ' ms (P3 ≤ 50 ms)');
      const q = (app.win.WTS_methods && app.win.WTS_methods.queue) || [];
      const listed = q.map((e) => e.key);
      ['uncert.combine', 'uncert.orificegas', 'uncert.liquidmeter', 'uncert.gor', 'uncert.mpfm'].forEach((k) => assert.ok(listed.indexOf(k) !== -1 || (app.win.WTS_methods.list && !app.win.WTS_methods.NOT_BUILT), 'register entry ' + k));
      U.METHODS.forEach((m) => assert.strictEqual(m.status, 'provisional', m.key + ' provisional (O10)'));
    }
  }
];
