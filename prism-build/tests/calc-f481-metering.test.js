// Release 4.8.1 "Review fixes", lane metering (audit of 4.8, f1b386d):
//   metering-r01  Dual Choke multiphase: the Gilbert rate comes from the controlling CRITICAL choke at its own upstream
//                 pressure (choke 1 at P1, choke 2 at P2); the equivalent-bean rate at P1 stays only as an indicative row.
//   health-11     Dual Choke gas: Z from the shared Gas PVT engine (WTS_gaspvt_z, Sutton + DAK) with its range warnings,
//                 not the Papay fit clamped to 0.3–1.2 (+7.4 % at 10,000 psig, −3.0 % at 5,000 psig).
//   metering-r02  Choke Flow Rates gas: the shared nozzle engine (WTS_chokeperf_compute: downstream pressure, Cd, Z, k,
//                 critical / sub-critical, page atmosphere); the coefficient table is a labelled legacy cross-check with a
//                 warning above 40/64.
// Every expected number is an independent hand calculation in this file (DAK by bisection, the nozzle equation in SI mass-flow
// form, Gilbert 1954); none is read back from the app's own code.
'use strict';

const WP = 'F481';

function rows(app, resId) {
  return app.findAll('#' + resId + ' .rrow').map((r) => {
    const l = r.querySelector('.rl'), v = r.querySelector('.rv');
    return { l: String(l ? l.textContent : '').replace(/\s+/g, ' ').trim(), v: String(v ? v.textContent : '').replace(/\s+/g, ' ').trim() };
  });
}
function row(app, resId, label) {
  const r = rows(app, resId).find((x) => x.l.indexOf(label) !== -1);
  if (!r) throw new Error('no result row "' + label + '" in #' + resId + ': ' + JSON.stringify(rows(app, resId)));
  return r;
}
function num(s) { const m = String(s).replace(/,/g, '').match(/-?\d+(\.\d+)?/); if (!m) throw new Error('no number in ' + s); return parseFloat(m[0]); }
function rv(app, resId, label) { return num(row(app, resId, label).v); }
function txt(app, id) { return String(app.el(id).textContent).replace(/\s+/g, ' '); }
function set(app, vals) {
  for (const k of Object.keys(vals)) {
    const e = app.el(k);
    if (!e) throw new Error('no input #' + k);
    if (String(e.tagName).toUpperCase() === 'SELECT') app.select(k, String(vals[k])); else app.input(k, String(vals[k]));
  }
}
function clean(assert, app, where) {
  assert.ok(!/NaN|Infinity|undefined/.test(String(app.el('pgBody').textContent)), where + ': NaN / Infinity / undefined on the page');
  assert.deepEqual(app.consoleErrors(), []);
}

// ── Independent references ───────────────────────────────────────────────
// Dranchuk & Abou-Kassem (1975) Z by bisection on the reduced density, Sutton (1985) pseudo-criticals (sweet gas).
function dakZ(sg, pPsia, tF) {
  const Tpc = 169.2 + 349.5 * sg - 74 * sg * sg, Ppc = 756.8 - 131 * sg - 3.6 * sg * sg;
  const T = (tF + 459.67) / Tpc, P = pPsia / Ppc;
  const A = [0, 0.3265, -1.0700, -0.5339, 0.01569, -0.05165, 0.5475, -0.7361, 0.1844, 0.1056, 0.6134, 0.7210];
  const f = (r) => 1 + (A[1] + A[2] / T + A[3] / T ** 3 + A[4] / T ** 4 + A[5] / T ** 5) * r + (A[6] + A[7] / T + A[8] / T ** 2) * r * r
    - A[9] * (A[7] / T + A[8] / T ** 2) * r ** 5 + A[10] * (1 + A[11] * r * r) * (r * r / T ** 3) * Math.exp(-A[11] * r * r) - 0.27 * P / (r * T);
  let lo = 1e-6, hi = 3;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (f(lo) * f(m) <= 0) hi = m; else lo = m; }
  return 0.27 * P / (((lo + hi) / 2) * T);
}
// Isentropic nozzle, SI mass-flow form: ṁ = Cd·A·√(2·ρ1·p1·k/(k−1)·(r^(2/k) − r^((k+1)/k))), r = max(p2/p1, rc),
// ρ1 = p1·M/(Z1·R·T1); q = ṁ/ρsc at 60 °F / 14.696 psia; returns Mscf/d. CA in in², p in psia, TR in °R.
function nozzle(CA, pu, pd, sg, TR, k, z) {
  const rc = (2 / (k + 1)) ** (k / (k - 1)), r = Math.max(pd / pu, rc);
  const p = pu * 6894.757, A = CA * 6.4516e-4, M = 0.0289625 * sg, R = 8.314462, T = TR * 5 / 9;
  const rho = p * M / (z * R * T);
  const md = A * Math.sqrt(2 * rho * p * (k / (k - 1)) * (r ** (2 / k) - r ** ((k + 1) / k)));
  const rhosc = 14.696 * 6894.757 * M / (R * 519.67 * 5 / 9);
  return md / rhosc / 0.0283168466 * 86400 / 1000;
}
// Two chokes in series (k = 1.28, DAK Z at each upstream pressure): P2 by bisection so both pass the same rate.
function dualGasDak(P1, P3, s1, s2, cd, sg, tF) {
  const A1 = Math.PI / 4 * (s1 / 64) ** 2, A2 = Math.PI / 4 * (s2 / 64) ** 2, P1a = P1 + 14.696, P3a = P3 + 14.696, TR = tF + 459.67;
  const q = (CA, pu, pd) => nozzle(CA, pu, pd, sg, TR, 1.28, dakZ(sg, pu, tF));
  let lo = P3a, hi = P1a;
  for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (q(cd * A1, P1a, m) > q(cd * A2, m, P3a)) lo = m; else hi = m; }
  const P2a = (lo + hi) / 2;
  return { P2: P2a - 14.696, Q: q(cd * A1, P1a, P2a), Z1: dakZ(sg, P1a, tF), Z2: dakZ(sg, P2a, tF) };
}
// Gilbert (1954): q_liq = p1[psig]·S^1.89/(435·R^0.546), R = GLR in Mscf/bbl.
const gilbert = (p, S, glrScf) => p * Math.pow(S, 1.89) / (435 * Math.pow(glrScf / 1000, 0.546));
const GAS = { c_ft: 'gas', c_P3: 500, c_T: 150, c_s1: 32, c_cd1: 0.85, c_s2: 24, c_cd2: 0.85, c_SG: 0.65, c_patm: 14.696 };

module.exports = [
  // ── metering-r01 ────────────────────────────────────────────────────────
  {
    name: 'F481 Dual Choke multiphase (metering-r01): 24/64 + 32/64, 1,500 → 100 psig, GOR 800, WC 10 % — rate from critical choke 1 at P1 (1,675.3 BPD, was 1,471 equivalent bean)',
    wp: WP,
    run(app, assert) {
      app.hook.nav('choke');
      set(app, { c_ft: 'multi', c_P1: 1500, c_P3: 100, c_s1: 24, c_s2: 32, c_cd1: 0.85, c_cd2: 0.85, c_GOR: 800, c_WC: 10, c_patm: 14.696 });
      app.win.calcChoke();
      // P2a² = (24⁴·1514.696² + 32⁴·114.696²)/(24⁴ + 32⁴) → P2a 749.3 psia; r1 = 0.495 ≤ 0.588 → choke 1 critical, controls
      const w1 = 24 ** 4, w2 = 32 ** 4, P2a = Math.sqrt((w1 * 1514.696 ** 2 + w2 * 114.696 ** 2) / (w1 + w2));
      assert.near(rv(app, 'c_res', 'Intermediate Pressure'), P2a - 14.696, 0.06, 'P2 (unchanged sub-critical balance)');
      assert.ok(P2a / 1514.696 < 0.588, 'hand: choke 1 critical');
      assert.includes(row(app, 'c_res', 'Controlling Choke').v, 'Choke 1 (24/64") — critical');
      const q1 = gilbert(1500, 24, 720);                                         // 1,675.3 BPD
      assert.near(q1, 1675.3, 0.05, 'hand Gilbert, choke 1 alone at P1');
      assert.rel(rv(app, 'c_res', 'Liquid Rate'), q1, 1e-4, 'liquid rate from the controlling critical choke (base: 1,471.2 = −12.2 %)');
      assert.includes(row(app, 'c_res', 'Liquid Rate').l, 'Choke 1 at P1');
      assert.rel(rv(app, 'c_res', 'Oil Rate'), q1 * 0.9, 1e-4, 'oil = liquid·(1 − WC)');
      const Seq = 64 * Math.pow(1 / (1 / Math.pow(24 / 64, 4) + 1 / Math.pow(32 / 64, 4)), 0.25);   // 22.41/64
      assert.rel(rv(app, 'c_res', 'Equivalent-Bean Liquid Rate (indicative)'), gilbert(1500, Seq, 720), 1e-4, 'indicative row = the old rate');
      assert.includes(txt(app, 'c_res'), 'controlling critical choke at its own upstream pressure');
      assert.equal(app.win._chokeLast.qBasis, 'choke 1');
      clean(assert, app, 'r01 choke 1');
    },
  },
  {
    name: 'F481 Dual Choke multiphase (metering-r01): choke 2 controls at P2; neither critical → equivalent bean, indicative; CSV carries the basis',
    wp: WP,
    run(app, assert) {
      app.hook.nav('choke');
      // 32/64 then 24/64, 1,500 → 500 psig: P2a = √((32⁴·1514.696² + 24⁴·514.696²)/(32⁴ + 24⁴)) = 1,344.1 psia, r2 = 0.383 critical
      set(app, { c_ft: 'multi', c_P1: 1500, c_P3: 500, c_s1: 32, c_s2: 24, c_cd1: 0.85, c_cd2: 0.85, c_GOR: 800, c_WC: 10, c_patm: 14.696 });
      app.win.calcChoke();
      const w1 = 32 ** 4, w2 = 24 ** 4, P2a = Math.sqrt((w1 * 1514.696 ** 2 + w2 * 514.696 ** 2) / (w1 + w2)), P2 = P2a - 14.696;
      assert.ok(514.696 / P2a < 0.588 && P2a / 1514.696 > 0.588, 'hand: only choke 2 critical');
      assert.includes(row(app, 'c_res', 'Controlling Choke').v, 'Choke 2 (24/64") — critical');
      assert.rel(rv(app, 'c_res', 'Liquid Rate'), gilbert(P2, 24, 720), 1e-4, 'Gilbert through choke 2 at P2 = 1,484.8 BPD');
      assert.includes(row(app, 'c_res', 'Liquid Rate').l, 'Choke 2 at P2');
      // both sub-critical (P3 900 psig): Gilbert is outside its basis — the equivalent bean at P1, labelled indicative, no extra row
      set(app, { c_P3: 900 });
      app.win.calcChoke();
      const Seq = 64 * Math.pow(1 / (1 / Math.pow(32 / 64, 4) + 1 / Math.pow(24 / 64, 4)), 0.25);
      assert.rel(rv(app, 'c_res', 'Liquid Rate'), gilbert(1500, Seq, 720), 1e-4);
      assert.includes(row(app, 'c_res', 'Liquid Rate').l, 'equivalent bean, indicative');
      assert.ok(!rows(app, 'c_res').some((r) => /Equivalent-Bean Liquid Rate/.test(r.l)), 'no second indicative row');
      assert.includes(txt(app, 'c_res'), 'Neither choke is critical');
      // CSV export: rate, basis and the indicative rate
      set(app, { c_P3: 500 });
      app.win.calcChoke();
      const n0 = app.downloads.length;
      app.win.chokeExportCSV(); app.flush(50);
      const d = app.downloads[n0];
      assert.ok(d && /choke_results\.csv/.test(d.filename), 'CSV downloaded');
      const csv = String(d.content);
      assert.ok(/Liquid Rate Basis[",;]+Choke 2 \(critical\)/.test(csv), 'basis in the CSV: ' + csv.slice(0, 400));
      assert.ok(/Equivalent-Bean Liquid Rate \(indicative\)/.test(csv), 'indicative rate in the CSV');
      clean(assert, app, 'r01 choke 2');
    },
  },
  // ── health-11 ───────────────────────────────────────────────────────────
  {
    name: 'F481 Dual Choke gas (health-11): DAK Z — 5,000 and 10,000 psig match a DAK two-choke balance (Papay read −3.0 % / +7.4 %)',
    wp: WP,
    run(app, assert) {
      app.hook.nav('choke');
      for (const P1 of [1500, 5000, 10000]) {
        set(app, Object.assign({}, GAS, { c_P1: P1 }));
        app.win.calcChoke();
        const ref = dualGasDak(P1, 500, 32, 24, 0.85, 0.65, 150);
        assert.rel(rv(app, 'c_res', 'Gas Rate'), ref.Q, 5e-4, P1 + ' psig: gas rate vs the DAK balance');
        assert.near(rv(app, 'c_res', 'Intermediate Pressure'), ref.P2, 0.5, P1 + ' psig: P2');
        assert.near(rv(app, 'c_res', 'Z Upstream of Choke 1'), ref.Z1, 2e-4, P1 + ' psig: Z1');
        assert.near(rv(app, 'c_res', 'Z Upstream of Choke 2'), ref.Z2, 2e-4, P1 + ' psig: Z2');
      }
      // hand: Z at 10,014.7 psia, 150 °F, SG 0.65 — Tpr 1.670, Ppr 14.94 → DAK 1.4392 (Papay 1.2000 after its clamp)
      assert.near(dakZ(0.65, 10014.696, 150), 1.4392, 1e-4, 'hand DAK at 10,000 psig');
      assert.near(app.win._chokeLast.zUp[0], 1.4392, 1e-4);
      assert.ok(!/Papay/.test(txt(app, 'c_res')), 'Papay no longer named');
      assert.includes(txt(app, 'c_res'), 'Gas PVT engine');
      clean(assert, app, 'health-11');
    },
  },
  {
    name: 'F481 Dual Choke gas (health-11): Z range warnings from the Gas PVT engine (Ppr above 15) shown, none at the defaults',
    wp: WP,
    run(app, assert) {
      app.hook.nav('choke');
      set(app, Object.assign({}, GAS, { c_P1: 1500 }));
      app.win.calcChoke();
      assert.ok(!/⚠/.test(txt(app, 'c_res')), 'defaults: no warning');
      // 20,000 psig: Ppr = 20,014.7 / 670.13 = 29.87 (Sutton Ppc for SG 0.65) — above the Standing–Katz chart
      set(app, { c_P1: 20000 });
      app.win.calcChoke();
      const ppc = 756.8 - 131 * 0.65 - 3.6 * 0.65 * 0.65;
      assert.near(20014.696 / ppc, 29.87, 0.005, 'hand Ppr');
      const t = txt(app, 'c_res');
      assert.includes(t, '⚠ Z upstream of choke 1: Ppr = 29.87 is above 15');
      assert.includes(t, 'Z upstream of choke 2: Ppr =');
      const ref = dualGasDak(20000, 500, 32, 24, 0.85, 0.65, 150);
      assert.rel(rv(app, 'c_res', 'Gas Rate'), ref.Q, 5e-4, 'rate still computed (extrapolated Z, warned)');
      // to atmosphere at a local 12.2 psia (P3 0 psig): DAK at 12.2 psia is fine, the rate is the hand balance at those pressures
      set(app, { c_P1: 1500, c_P3: 0, c_patm: 12.2 });
      app.win.calcChoke();
      const A1 = Math.PI / 4 * 0.25, A2 = Math.PI / 4 * (24 / 64) ** 2, q = (CA, pu, pd) => nozzle(CA, pu, pd, 0.65, 609.67, 1.28, dakZ(0.65, pu, 150));
      let lo = 12.2, hi = 1512.2;
      for (let i = 0; i < 100; i++) { const m = (lo + hi) / 2; if (q(0.85 * A1, 1512.2, m) > q(0.85 * A2, m, 12.2)) lo = m; else hi = m; }
      assert.rel(rv(app, 'c_res', 'Gas Rate'), q(0.85 * A1, 1512.2, (lo + hi) / 2), 5e-4, 'to atmosphere at 12.2 psia');
      // the Gas PVT engine refuses a gravity it has no basis for: an error line, not NaN
      set(app, { c_patm: 14.696, c_P3: 500, c_SG: 0.3 });
      app.win.calcChoke();
      assert.includes(txt(app, 'c_res'), 'Gas Z factor:');
      assert.ok(!rows(app, 'c_res').length, 'no result rows on a refused input');
      clean(assert, app, 'health-11 warnings');
    },
  },
  // ── metering-r02 ────────────────────────────────────────────────────────
  {
    name: 'F481 Choke Flow gas (metering-r02): nozzle engine with Cd, DAK Z and k — default 32/64, 3,000 → 100 psig, 120 °F, SG 0.7 = 16,044 MSCF/D (table 16,865 = +5.1 %)',
    wp: WP,
    run(app, assert) {
      app.hook.nav('chokeflow');
      set(app, { cf_cs: 32, cf_whp: 3000, cf_p2: 100, cf_wht: 120, cf_sg: 0.7, cf_cd: 0.85, cf_patm: 14.696 });
      app.win.calcChokeGas();
      const pv = app.win.WTS_gaspvt_compute({ sg: 0.7, p: 3014.696, t: 120 });
      const k = pv.k, z = dakZ(0.7, 3014.696, 120);
      assert.ok(k > 1.2 && k < 1.3, 'k from the Gas PVT engine ' + k);
      assert.near(z, 0.8074, 1e-4, 'hand DAK Z at 3,014.7 psia, 120 °F');
      const q = nozzle(0.85 * Math.PI / 4 * 0.25, 3014.696, 114.696, 0.7, 579.67, k, z);
      assert.near(q, 16044.5, 2, 'hand nozzle rate');
      assert.rel(rv(app, 'cf_gres', 'Gas Rate'), q, 5e-4, 'page gas rate (base: 16,864.8 table rate)');
      assert.includes(row(app, 'cf_gres', 'Flow Regime').v, 'Critical');
      assert.near(rv(app, 'cf_gres', 'Z at Wellhead'), z, 2e-4); assert.near(rv(app, 'cf_gres', 'k (Cp/Cv)'), k, 1e-3);
      assert.near(rv(app, 'cf_gres', 'Pressure Ratio P2/P1'), 114.696 / 3014.696, 6e-4);
      assert.near(rv(app, 'cf_gres', 'Critical Pressure Ratio'), Math.pow(2 / (k + 1), k / (k - 1)), 6e-4);
      // the legacy table stays as a labelled cross-check: C(32) = 112.72 → 112.72·3014.7/√(0.7·580) = 16,864.8
      const qt = 112.72 * 3014.7 / Math.sqrt(0.7 * 580);
      assert.near(rv(app, 'cf_gres', 'Choke Coefficient'), 112.72, 1e-9);
      assert.rel(rv(app, 'cf_gres', 'Table Rate'), qt, 1e-4);
      assert.near(rv(app, 'cf_gres', 'Table / Nozzle-Equation Rate'), qt / q, 0.0006);
      assert.includes(txt(app, 'cf_gres'), 'Coefficient Table Cross-Check (legacy)');
      assert.ok(!/⚠/.test(txt(app, 'cf_gres')), 'defaults: no warning');
      clean(assert, app, 'r02 default');
    },
  },
  {
    name: 'F481 Choke Flow gas (metering-r02): sub-critical from the downstream pressure, warning above 40/64, page atmosphere, engine errors',
    wp: WP,
    run(app, assert) {
      app.hook.nav('chokeflow');
      set(app, { cf_cs: 32, cf_whp: 3000, cf_p2: 2000, cf_wht: 120, cf_sg: 0.7, cf_cd: 0.85, cf_patm: 14.696 });
      app.win.calcChokeGas();
      const k = app.win.WTS_gaspvt_compute({ sg: 0.7, p: 3014.696, t: 120 }).k, z = dakZ(0.7, 3014.696, 120);
      // 2,014.7 / 3,014.7 = 0.668 above rc 0.556 → sub-critical
      assert.rel(rv(app, 'cf_gres', 'Gas Rate'), nozzle(0.85 * Math.PI / 4 * 0.25, 3014.696, 2014.696, 0.7, 579.67, k, z), 5e-4, 'sub-critical rate');
      assert.includes(row(app, 'cf_gres', 'Flow Regime').v, 'Sub-critical');
      assert.includes(txt(app, 'cf_gres'), '⚠ Sub-critical flow');
      // 64/64 critical: table/engine ratio > 1.1 and the 40/64 warning
      set(app, { cf_cs: 64, cf_p2: 100 });
      app.win.calcChokeGas();
      const q64 = nozzle(0.85 * Math.PI / 4 * 1, 3014.696, 114.696, 0.7, 579.67, k, z);
      assert.rel(rv(app, 'cf_gres', 'Gas Rate'), q64, 5e-4, '64/64 rate');
      assert.ok(rv(app, 'cf_gres', 'Table / Nozzle-Equation Rate') > 1.1, 'the table reads > 10 % high at 64/64');
      assert.includes(txt(app, 'cf_gres'), '⚠ Above 40/64 the coefficient table implies a nozzle Cd above 1');
      set(app, { cf_cs: 40 });
      app.win.calcChokeGas();
      assert.ok(!/Above 40\/64/.test(txt(app, 'cf_gres')), 'no warning at 40/64');
      // page atmosphere: 12.2 psia with 3,000 / 100 psig = the same absolute pair at 14.696 with 2,997.504 / 97.504 psig
      set(app, { cf_cs: 32, cf_patm: 12.2 });
      app.win.calcChokeGas();
      const qa = rv(app, 'cf_gres', 'Gas Rate');
      assert.rel(qa, nozzle(0.85 * Math.PI / 4 * 0.25, 3012.2, 112.2, 0.7, 579.67, app.win.WTS_gaspvt_compute({ sg: 0.7, p: 3012.2, t: 120 }).k, dakZ(0.7, 3012.2, 120)), 5e-4, 'rate at 3,012.2 psia');
      set(app, { cf_patm: 14.696, cf_whp: 2997.504, cf_p2: 97.504 });
      app.win.calcChokeGas();
      assert.near(rv(app, 'cf_gres', 'Gas Rate'), qa, 0.051, 'rate depends on absolute pressures only');
      // engine range checks reach the page as errors, not NaN
      set(app, { cf_whp: 3000, cf_p2: 3500 });
      app.win.calcChokeGas();
      assert.includes(txt(app, 'cf_gres'), 'Downstream pressure must be below the upstream pressure');
      set(app, { cf_p2: 100, cf_sg: 0.5 });
      app.win.calcChokeGas();
      assert.includes(txt(app, 'cf_gres'), 'Gas gravity must be between 0.55 and 3.0');
      clean(assert, app, 'r02 cases');
    },
  },
  {
    name: 'F481 Choke Flow gas (metering-r02): Metric entry (kPa(g), °C, kPa abs) gives the same physical rate in m³/d',
    wp: WP,
    run(app, assert) {
      const U = app.win.WTS_units;
      U.setSystem('metric');
      try {
        app.hook.nav('chokeflow');
        set(app, { cf_cs: 32, cf_whp: 3000 * 6.89476, cf_p2: 100 * 6.89476, cf_wht: (120 - 32) * 5 / 9, cf_sg: 0.7, cf_cd: 0.85, cf_patm: 14.696 * 6.89476 });
        app.win.calcChokeGas();
        const k = app.win.WTS_gaspvt_compute({ sg: 0.7, p: 3014.696, t: 120 }).k;
        const q = nozzle(0.85 * Math.PI / 4 * 0.25, 3014.696, 114.696, 0.7, 579.67, k, dakZ(0.7, 3014.696, 120));
        assert.rel(rv(app, 'cf_gres', 'Gas Rate'), q * 28.3168, 1e-3, 'm³/d');
        const r2 = rows(app, 'cf_gres').filter((x) => x.l === 'Gas Rate')[1];
        assert.ok(r2 && /10³/.test(r2.v), 'second rate row in 10³ m³/d: ' + (r2 && r2.v));
        assert.rel(num(r2.v), q / 1000 * 28.3168, 1e-3, '10³ m³/d');
        assert.ok(!/MSCF|psi/.test(txt(app, 'cf_gres')), 'no field units in metric results');
      } finally { U.setSystem('imperial'); }
      clean(assert, app, 'r02 metric');
    },
  },
];
