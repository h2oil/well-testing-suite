// 4.8 "Engineering depth and polish" — Test System Safety / process lane (audit batch 3).
// Expected values are independent hand calculations written out here (no app engine is called for them):
//   • Towler & Mokhatab (2005) hydrate temperature; Hammerschmidt / Nielsen–Bucklin (larger W);
//     K-value methanol loss (Moshfeghian 2011); Bukacek water content with the Wagner–Pruss vapour pressure;
//     lean / rich balance L = (X_R·water + vap·(1 − X_R)) / (X_L − X_R) (alcohols), X_R·water/(X_L − X_R)·1.01 (glycols).
'use strict';

const WP = 'F48S';
const ATM = 14.696;

function towler(P, g) { const a = Math.log(P), b = Math.log(g); return 13.47 * a + 34.27 * b - 1.675 * a * b - 20.35; }
function hamW(dT, M, K) { return dT * M * 100 / (K + dT * M); }
function nbW(dT, M) { const x = 1 - Math.exp(-dT / 129.6); return 100 * x * M / (18.015 + x * (M - 18.015)); }
function xMol(W, M) { return (W / M) / (W / M + (100 - W) / 18.015); }
function kLoss(pPsia, tF, W) {
  const Ps = pPsia / 35, Ts = (tF + 459.67) / 615;
  const om = 2.95 - 0.02607 * Ps + 8.92828e-5 * Ps * Ps - 0.851257 / Ts;
  const K = Math.exp(5.37 * (1 + om) * (1 - 1 / Ts)) / Ps;
  return 1e6 * 32.04 / 379.48 * K * xMol(W, 32.04);
}
function pv(tF) {
  const A = [-7.85951783, 1.84408259, -11.7866497, 22.6807411, -15.9618719, 1.80122502];
  const T = (tF + 459.67) / 1.8, tau = 1 - T / 647.096;
  const s = A[0] * tau + A[1] * Math.pow(tau, 1.5) + A[2] * Math.pow(tau, 3) + A[3] * Math.pow(tau, 3.5) + A[4] * Math.pow(tau, 4) + A[5] * Math.pow(tau, 7.5);
  return 22.064e6 * Math.exp(647.096 / T * s) / 6894.757293168;
}
function bukacek(p, tF) { return 47484 * pv(tF) / p + Math.pow(10, -3083.87 / (tF + 459.6) + 6.69449); }
// Hand dose at one node on the Chemical Injection basis (water SG 1.05, 350.2 lb/bbl, lean MeOH 100 / MEG 80 wt %).
function handNode(o) {
  const meg = o.key === 'meg';
  const M = meg ? 62.07 : 32.04, Mh = meg ? 62 : 32, K = meg ? 2700 : 2335, XL = meg ? 0.80 : 1.0, sgc = meg ? 1.116 : 0.796;
  const TH = towler(o.pa, o.sg), dT = TH - (o.t - o.margin);
  const W = Math.max(hamW(dT, Mh, K), nbW(dT, M)), XR = W / 100;
  const free = o.qw * 350.2 * 1.05;
  const cond = o.pIn ? o.qg * Math.max(0, bukacek(o.pIn, o.tIn) - bukacek(o.pa, o.t)) : 0;
  const water = free + cond;
  const vap = meg ? 0 : o.qg * kLoss(o.pa, o.t, W);
  const L = meg ? XR * water / (XL - XR) * 1.01 : (XR * water + vap * (1 - XR)) / (XL - XR);
  const rho = 1 / (XL / (sgc * 8.337) + (1 - XL) / 8.337);
  return { TH, dT, W, free, cond, vap, L, mLmin: L / rho * 3.785411784 * 1000 / 1440 };
}
// Independent Sutton (1985) pseudo-criticals + Dranchuk–Abou-Kassem (1975) Z (Newton on the reduced density).
function dakZ(sg, pPsia, tF) {
  const Tpc = 169.2 + 349.5 * sg - 74.0 * sg * sg, Ppc = 756.8 - 131.0 * sg - 3.6 * sg * sg;
  const Tr = (tF + 459.67) / Tpc, Pr = pPsia / Ppc;
  const A = [0.3265, -1.0700, -0.5339, 0.01569, -0.05165, 0.5475, -0.7361, 0.1844, 0.1056, 0.6134, 0.7210];
  const c1 = A[0] + A[1] / Tr + A[2] / Tr ** 3 + A[3] / Tr ** 4 + A[4] / Tr ** 5, c2 = A[5] + A[6] / Tr + A[7] / Tr ** 2, c3 = A[8] * (A[6] / Tr + A[7] / Tr ** 2);
  const zOf = (r) => 1 + c1 * r + c2 * r * r - c3 * r ** 5 + A[9] * (1 + A[10] * r * r) * (r * r / Tr ** 3) * Math.exp(-A[10] * r * r);
  let r = 0.27 * Pr / Tr;
  for (let k = 0; k < 200; k++) {
    const f = zOf(r) - 0.27 * Pr / (r * Tr), h = 1e-7 * Math.max(r, 1e-3);
    const d = (zOf(r + h) - 0.27 * Pr / ((r + h) * Tr) - f) / h, rn = r - f / d;
    if (Math.abs(rn - r) < 1e-13) { r = rn; break; } r = rn;
  }
  return 0.27 * Pr / (r * Tr);
}
function hyNodes(W, nodes, extra) {
  return W.WTS_hydrate_compute(Object.assign({ gasFlowRate_MMscfd: 25, waterRate_bpd: 400, gasSG: 0.78, inhibitor: 'methanol', nodes }, extra || {}));
}
const DEF_NODES = [
  { P_upstream_psig: 2000, T_upstream_F: 105, P_downstream_psig: 2000, T_downstream_F: 105 },
  { P_upstream_psig: 2000, T_upstream_F: 105, P_downstream_psig: 885, T_downstream_F: 41 },
  { P_upstream_psig: 885, T_upstream_F: 180, P_downstream_psig: 426, T_downstream_F: 100 },
  { P_upstream_psig: 426, T_upstream_F: 100, P_downstream_psig: 197, T_downstream_F: -13 },
];

module.exports = [
  {
    name: 'F48 S1 hydrate = a view over the Chemical Injection engine: same node, same wt %, water and cc/min (MeOH and MEG)',
    wp: WP,
    run(app, assert) {
      const W = app.win, C = W.WTS_cheminj;
      assert.ok(typeof C.nodeDose === 'function', 'WTS_cheminj.nodeDose exists');
      for (const chem of ['meoh', 'meg']) {
        for (const qw of [2, 40]) {
          const hd = C.hydrateDose(app.toWin({ chem, qg: 10, qw, point: 'wh' }));
          const c = hd.control;
          const r = W.WTS_hydrate_compute(app.toWin({ gasFlowRate_MMscfd: 10, waterRate_bpd: qw, gasSG: 0.65, inhibitor: chem === 'meoh' ? 'methanol' : 'meg',
            safetyMargin_F: hd.marginUsed, nodes: [{ P_upstream_psig: 3000 + 14.7 - ATM, T_upstream_F: 110, P_downstream_psig: c.p_psia - ATM, T_downstream_F: c.t_F }] }));
          const n = r.nodes[0];
          assert.strictEqual(r.engine, 'cheminj', 'Hydrate runs on the shared engine');
          assert.near(n.depression_required_F, hd.dT, 1e-9, chem + ' qw ' + qw + ': same depression');
          assert.near(n.wt_pct_needed, hd.XR, 1e-9, chem + ' qw ' + qw + ': same wt %');
          assert.near(n.water_cond_lb_hr * 24, hd.water.cond, 1e-6, chem + ' qw ' + qw + ': same condensed water');
          assert.near(n.injection_rate_cc_min, hd.inh.mL_min, 1e-9 * hd.inh.mL_min, chem + ' qw ' + qw + ': same mL/min');
        }
      }
    },
  },
  {
    name: 'F48 S2 hydrate default page nodes: hand calculation on the shared basis (water SG 1.05, condensed water, MeOH; WH choke 27,125 cc/min, BPV 66,222)',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const r = hyNodes(W, app.toWin(DEF_NODES));
      const old = hyNodes(W, app.toWin(DEF_NODES), { method: 'v462' });
      const pIn = 2000 + ATM;
      for (const k of [1, 3]) {
        const nd = DEF_NODES[k];
        const h = handNode({ pa: nd.P_downstream_psig + ATM, t: nd.T_downstream_F, sg: 0.78, margin: 5, qw: 400, qg: 25, pIn, tIn: 105 });
        const n = r.nodes[k];
        assert.near(n.wt_pct_needed, h.W, 1e-6, 'node ' + k + ' wt %');
        assert.near(n.water_cond_lb_hr * 24, h.cond, 1e-6 * h.cond, 'node ' + k + ' condensed water lb/d');
        assert.near(n.vapour_lb_hr * 24, h.vap, 1e-6 * h.vap, 'node ' + k + ' methanol to the gas lb/d');
        assert.near(n.injection_rate_cc_min, h.mLmin, 1e-6 * h.mLmin, 'node ' + k + ' cc/min');
      }
      // 4.6.2 basis (free water 350 lb/bbl at SG 1.0, ρ 6.6 lb/gal, no condensed water) stays reachable.
      assert.near(old.nodes[1].injection_rate_cc_min, 25837.2, 0.1, '4.6.2 WH choke node');
      assert.near(r.nodes[1].injection_rate_cc_min, 27125.1, 0.1, '4.8 WH choke node');
      assert.near(r.nodes[3].injection_rate_cc_min, 66222.1, 0.1, '4.8 Separator BPV node');
      assert.strictEqual(r.basis.leanPct, 100, 'methanol lean strength 100 wt %');
    },
  },
  {
    name: 'F48 S3 hydrate MEG: 80 wt % lean MEG and the 1 % glycol loss of Chemical Injection (was neat MEG + 5 %)',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const r = hyNodes(W, app.toWin(DEF_NODES), { inhibitor: 'meg' });
      const nd = DEF_NODES[1];
      const h = handNode({ key: 'meg', pa: nd.P_downstream_psig + ATM, t: nd.T_downstream_F, sg: 0.78, margin: 5, qw: 400, qg: 25, pIn: 2000 + ATM, tIn: 105 });
      assert.near(r.nodes[1].wt_pct_needed, h.W, 1e-6, 'MEG wt %');
      assert.near(r.nodes[1].injection_rate_cc_min, h.mLmin, 1e-6 * h.mLmin, 'MEG cc/min of the 80 wt % solution');
      assert.strictEqual(r.basis.leanPct, 80, 'MEG lean 80 wt %');
    },
  },
  {
    name: 'F48 S4 hydrate page: rates set to recommended read NO INHIBITOR SHORTFALL on the shared engine, 5 % less reads a shortfall',
    wp: WP,
    run(app, assert) {
      app.win.WTS_nav('hydrate');
      app.flush(50);
      const rec = parseFloat(app.el('wts_hydrate_inj_3').value);
      assert.within(rec, 66222.0, 66222.2, 'Separator BPV recommendation on the page');
      assert.ok(/NO INHIBITOR SHORTFALL/.test(app.el('hy_status_3').textContent), 'status at the recommended rate');
      app.input('wts_hydrate_inj_3', String(Math.round(rec * 0.95)));
      app.flush(10);
      assert.ok(!/NO INHIBITOR SHORTFALL/.test(app.el('hy_status_3').textContent), 'status below the recommended rate');
      assert.ok(/Chemical Injection engine/.test(app.el('wts_hydrate_summary').textContent), 'summary names the shared basis');
    },
  },
  {
    name: 'F48 S5 hydrate: beyond the 70 wt % method range the shared engine gives no rate (✗ note), as Chemical Injection; legacy / v462 bases stay reachable',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const r = hyNodes(W, app.toWin(DEF_NODES), { inhibitor: 'meg', safetyMargin_F: 9 });
      const n = r.nodes[3];
      // Hand: ΔT = T_hyd(211.7 psia, 0.78) + 13 + 9 = 67.5 °F → NB MEG 70.2 wt % > 70
      const dT = towler(197 + ATM, 0.78) + 13 + 9;
      assert.near(n.wt_pct_needed, nbW(dT, 62.07), 1e-6, 'NB wt %');
      assert.ok(n.wt_pct_needed > 70, 'beyond 70 wt %');
      assert.strictEqual(n.injection_rate_cc_min, 0, 'no rate');
      assert.ok(n.warnings.some((w) => /^✗ Required .* beyond the method range/.test(w)), n.warnings.join(' | '));
      assert.strictEqual(n.no_rate, true, 'flagged no_rate');
      app.hook.nav('hydrate'); app.flush(10);
      app.select('wts_hydrate_inhib', 'meg'); app.input('wts_hydrate_safety', '9'); app.flush(10);
      const row = app.findAll('#wts_hydrate_summary tr').find((r) => /Separator BPV/.test(r.textContent));
      assert.ok(row && /no rate/.test(row.textContent), 'summary reads "no rate", not 0.0: ' + (row && row.textContent));
      assert.strictEqual(hyNodes(W, app.toWin(DEF_NODES), { method: 'legacy' }).engine, 'legacy');
      assert.strictEqual(hyNodes(W, app.toWin(DEF_NODES), { method: 'v462' }).engine, 'v462');
    },
  },
  {
    name: 'F48 S6 ESD Lo-Pilot real gas: P/Z balance (Z by DAK) — 1,971 psig / 60 °F / SG 0.78 trips after 4.05 s, not the ideal 2.56 s',
    wp: WP,
    run(app, assert) {
      const L = app.win.WTS_esdLoPilot_compute;
      const inp = { sectionVolume_ft3: 4.36, sectionFlowingPressure_psig: 1971, detectableLeakRate_MMscfd: 0.05, esdResponseTime_s: 5, safetyMargin_psig: 5, gasSG: 0.78, sectionTemp_F: 60 };
      const ideal = L(app.toWin(inp)), real = L(app.toWin(Object.assign({ gasModel: 'real' }, inp)));
      // Hand: rate of P/Z = q·14.7/V (60 °F basis, T = Tb); M(p) = (p + 14.7)/Z(p + 14.7) − 14.7/Z(14.7)
      const rate = 0.05e6 / 86400 * 14.7 / 4.36;
      const M = (pg) => (pg + 14.7) / dakZ(0.78, pg + 14.7, 60) - 14.7 / dakZ(0.78, 14.7, 60);
      const tTrip = (M(1971) - M(1966)) / rate;
      assert.near(ideal.timeToTrip_s, 5 / rate, 1e-9, 'ideal-gas time unchanged without the key (2.56 s)');
      assert.near(real.timeToTrip_s, tTrip, 2e-3 * tTrip, 'real-gas time to the PSL');
      assert.within(real.timeToTrip_s, 4.0, 4.1, '≈ 4.05 s');
      assert.near(real.zAtFlowing, dakZ(0.78, 1985.7, 60), 2e-3, 'Z at P_flow');
      // Pressure at the end of the window: M(P_after) = M(P_flow) − rate·t
      const target = M(1971) - rate * 5;
      let lo = 0, hi = 1971; for (let k = 0; k < 80; k++) { const m = (lo + hi) / 2; if (M(m) < target) lo = m; else hi = m; }
      assert.near(real.leakDrawdownPressure_psig, lo, 0.02, 'P_after');
      assert.strictEqual(real.timeToTrip_ideal_s.toFixed(6), ideal.timeToTrip_s.toFixed(6), 'ideal time reported alongside');
      // The page runs the real-gas model with its gas SG input.
      app.hook.nav('esdlo'); app.flush(10);
      for (const [k, v] of Object.entries({ wts_esdlo_volume: 4.36, wts_esdlo_pflow: 1971, wts_esdlo_qleak: 0.05, wts_esdlo_tresp: 5, wts_esdlo_margin: 5, wts_esdlo_sg: 0.78 })) app.input(k, String(v));
      app.click('wts_esdlo_calc_btn');
      assert.ok(/Time to reach PSL\s*4\.0\d s/.test(app.el('wts_esdlo_results').textContent), app.el('wts_esdlo_results').textContent.slice(0, 400));
      assert.ok(/ideal gas/.test(app.el('wts_esdlo_results').textContent), 'ideal row shown');
    },
  },
  {
    name: 'F48 S7 ESD Hi-Pilot real gas: inventory as P/Z (DAK); separator inlet 1,296 → 1,440 psig fills in 2.47 s (ideal 1.54 s); suggestions inverted on P/Z',
    wp: WP,
    run(app, assert) {
      const H = app.win.WTS_esdHiPilot_compute;
      const inp = { sectionVolume_ft3: 77, sectionGasTemp_F: 100, gasFlowRate_MMscfd: 39.28, gasSG: 0.78, esdResponseTime_s: 5, hiPilotSetting_psig: 1296, rdSetting_psig: 1440, mawp_psig: 1440 };
      const ideal = H(app.toWin(inp)), real = H(app.toWin(Object.assign({ gasModel: 'real' }, inp)));
      const Vstd = 77 * 519.67 / 559.67, q = 39.28e6 / 86400;
      const m = (pg) => (pg + 14.7) / dakZ(0.78, pg + 14.7, 100);
      assert.near(ideal.timeToReachRV_s, Vstd * 144 / 14.7 / q, 1e-9, 'ideal unchanged without the key');
      const tR = Vstd * (m(1440) - m(1296)) / 14.7 / q;
      assert.near(real.timeToReachRV_s, tR, 2e-3 * tR, 'real-gas fill time');
      assert.within(real.timeToReachRV_s, 2.4, 2.55, '≈ 2.47 s');
      assert.near(real.timeToReachRV_ideal_s, ideal.timeToReachRV_s, 1e-9, 'ideal time reported alongside');
      // Suggested Hi-Pilot: m(HP*) = m(RV) − q·t_resp·14.7/V_std; at that HP the real fill time equals the response time.
      const hp = parseFloat(real.rationale.match(/drop the Hi-Pilot to ≤ ([\d.]+)/)[1]);
      const chk = H(app.toWin(Object.assign({}, inp, { gasModel: 'real', hiPilotSetting_psig: hp })));      // 6.6: the number itself passes (rounded down)
      assert.ok(chk.pass, 'the suggested Hi-Pilot passes its own check: ' + chk.timeToReachRV_s);
      // 2.47 s at constant temperature > 2.0 s response: a pass until 6.6. With the gas warming up it is 1.48 s, so the page is not sure (A10).
      const mid = H(app.toWin(Object.assign({}, inp, { gasModel: 'real', esdResponseTime_s: 2.0 })));
      assert.ok(!mid.pass && mid.verdict === 'unsure', mid.verdict); assert.within(mid.timeToReachRV_warm_s, tR / 1.72, tR / 1.6);
      // A pass that rests on Z: SG 0.9 at 60 °F, 700 → 1,000 psig: 3.66 s with the gas warming up > 3.55 s response > 3.46 s of the ideal gas → caution note.
      const thin = H(app.toWin(Object.assign({}, inp, { gasModel: 'real', gasSG: 0.9, sectionGasTemp_F: 60, hiPilotSetting_psig: 700, rdSetting_psig: 1000, esdResponseTime_s: 3.55 })));
      assert.ok(thin.pass && thin.notes.some((x) => /rests on real-gas Z/.test(x)), thin.notes.join(' | '));
      assert.ok(!real.notes.some((x) => /rests on real-gas Z/.test(x)), 'no caution when both fail');
      app.hook.nav('esdhi'); app.flush(10);
      app.click('wts_esdhi_calc');
      assert.ok(/Z at Hi-Pilot/.test(app.el('wts_esdhi_results').textContent), 'Z row on the page');
    },
  },
  {
    name: 'F48 S8 Liquid Line: RO Cd input (default 1 unchanged; Cd 0.61 → bore × 1/√0.61), critical pressure r_c·P1 = 787 psig (k 1.27), sub-critical note, flammability labelled illustrative',
    wp: WP,
    run(app, assert) {
      const C = app.win.WTS_liquidline_compute;
      const base = { sepDesignPressure_psig: 1440, gasSG: 0.78, gasFlowRate_MMscfd: 25, gasTemp_F: 100, lcv_size_in: 4, ro_size_64ths: 58,
        vent_NPS: 6, vent_sch: 40, vent_length_ft: 100, tank_design_pressure_psig: 50, wind_mph: 20 };
      const r1 = C(app.toWin(base)), r6 = C(app.toWin(Object.assign({ ro_cd: 0.61 }, base)));
      // Hand: RO_K = 24·379.49·C·(π/4/64²)/√28.9647·1e-6, C = 520·√(k·(2/(k+1))^((k+1)/(k−1))), k 1.27
      const k = 1.27, Cc = 520 * Math.sqrt(k * Math.pow(2 / (k + 1), (k + 1) / (k - 1)));
      const RO_K = 24 * 379.49 * Cc * Math.PI / 4 / 4096 / Math.sqrt(28.9647) * 1e-6;
      const P1 = 1454.7, sq = Math.sqrt(0.78 * 559.67 * r1.ro_z);      // real gas in front of the bore since 6.6 (review p12); Z about 0.75 here
      assert.within(r1.ro_z, 0.73, 0.78, 'Z ' + r1.ro_z);
      const dReq = (cd) => Math.sqrt(r1.vent_max_capacity_MMscfd * sq / (cd * RO_K * P1));
      assert.near(r1.ro_required_size_64ths, dReq(1), 1e-6, 'Cd 1: required bore unchanged');
      assert.near(r6.ro_required_size_64ths, dReq(0.61), 1e-6, 'Cd 0.61: larger bore');
      assert.near(r6.ro_required_size_64ths / r1.ro_required_size_64ths, 1 / Math.sqrt(0.61), 1e-9);
      assert.near(r6.ro_max_throughput_MMscfd, 0.61 * RO_K * 58 * 58 * P1 / sq, 1e-9, 'installed 58/64 throughput at Cd 0.61');
      const rc = Math.pow(2 / (k + 1), k / (k - 1));
      assert.near(r1.p_downstream_ro_psig, rc * P1 - 14.7, 1e-9, 'critical pressure behind the RO (was 0.5·P1 = 712.7 psig)');
      assert.within(r1.p_downstream_ro_psig, 787.0, 787.3, '≈ 787.1 psig');
      assert.strictEqual(r1.ro_choked_at_tank_rating, true, '64.7 psia ≤ 0.551 × 1,454.7');
      const lo = C(app.toWin(Object.assign({}, base, { sepDesignPressure_psig: 100 })));
      assert.strictEqual(lo.ro_choked_at_tank_rating, false, '64.7 / 114.7 = 0.564 > 0.551: sub-critical at the tank rating');
      app.hook.nav('liquidline'); app.flush(10);
      const t = app.el('wts_ll_results').textContent;
      assert.ok(/Illustrative only/.test(t) && /Dispersion page/.test(t), 'flammability footprint labelled illustrative');
      assert.ok(/Critical pressure behind the RO/.test(t) && /choked/.test(t), 'critical-pressure row');
      app.input('wts_ll_ro_cd', '0.61'); app.flush(10);
      assert.ok(new RegExp((Math.floor(r6.ro_required_size_64ths * 10) / 10).toFixed(1) + '/64').test(app.el('wts_ll_results').textContent), 'page uses the Cd input');
    },
  },
  {
    name: 'F48 S9 separators: Separator Rating and Separator Handling run one engine — same K, Z, velocities and retention for the same 2-phase vessel; hand calculation',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      app.hook.nav('seprate'); app.flush(10);
      for (const [k, v] of Object.entries({ sr_orient: 'H', sr_id: 36, sr_len: 10, sr_nll: 50, sr_mist: 'no', sr_p: 500, sr_t: 100, sr_qo: 3000, sr_qg: 5, sr_api: 35, sr_gsg: 0.75, sr_z: '', sr_bsw: 5, sr_foam: 'low' })) app.el(k).value = String(v);
      W.calcSepRate(); app.flush(10);
      const a = W.WTS_state.seprate;
      app.hook.nav('sephand'); app.flush(10);
      for (const [k, v] of Object.entries({ sh_service: '2', sh_orient: 'H', sh_mist: 'no', sh_id: 36, sh_len: 10, sh_nll: 50, sh_hhll: 80, sh_p: 500, sh_t: (100 - 32) / 1.8,
        sh_zmode: 'auto', sh_qbasis: 'bopd', sh_qo: 3000, sh_qg: 5, sh_gsg: 0.75, sh_api: 35, sh_bsw: 5, sh_foam: 'low', sh_emul: 'low' })) if (k === 'sh_t') W.WTS_units.applyCanonical(app.el(k), v); else app.el(k).value = String(v);      // 6.6: stored in °C, shown in °F
      W.calcSepHandling(); app.flush(10);
      const b = W.WTS_state.sephand;
      for (const f of ['Z', 'K', 'V_allow', 'V_gas', 'rho_gas', 'rho_liq', 'V_liq_ft3', 'retOil_min']) assert.near(b[f], a[f], 1e-6 * Math.abs(a[f]), 'same ' + f + ' on both pages');
      // Hand: Z (Sutton + DAK) at 514.7 psia / 100 °F; ρ_G = P·28.97·γ/(Z·10.7316·T); ρ_L = 62.4·(141.5/166.5·0.95 + 0.05)
      const Z = dakZ(0.75, 514.7, 100), rG = 514.7 * 0.75 * 28.97 / (Z * 10.7316 * 559.67), rL = 62.4 * (141.5 / 166.5 * 0.95 + 0.05);
      const Va = 0.30 * Math.sqrt((rL - rG) / rG);
      const A = Math.PI * 9 / 4, qa = 5e6 * (14.7 / 514.7) * (559.67 / 519.67) * Z / 86400;
      assert.near(a.Z, Z, 2e-3, 'Z'); assert.near(a.V_allow, Va, 2e-3 * Va, 'allowable velocity, K 0.30 (knock-out, horizontal, low foam)');
      assert.near(a.V_gas, qa / (A / 2), 2e-3 * a.V_gas, 'actual gas velocity through the half bore');
      const ret = A / 2 * 10 * 0.85 * 0.85 / (3000 / 0.95 * 5.614583 / 1440);
      assert.near(a.retOil_min, ret, 1e-9, 'retention: segment × L × 0.85 internals × 0.85 low foam');
      assert.near(ret, 2.07, 0.01, '2.07 min (Separator Handling read 2.87 min for this vessel before 4.8)');
    },
  },
  {
    name: 'F48 S10 separators: provisional length correction and droplet settling (hand iteration) are shown but stay out of the PASS / FAIL verdict (D17)',
    wp: WP,
    run(app, assert) {
      const S = app.win.WTS_separator;
      const base = { orient: 'H', ID_in: 36, Len_ft: 5, NLL: 0.5, P_psig: 500, T_F: 100, gasSG: 0.75, Qo_BPD: 300, Qw_BPD: 0, API: 35, foam: 'low', mist: 'no', zManual: 0.9, mu_cp: 0.013 };
      // Gas between the length-corrected allowable (K·(5/10)^0.56) and the plain allowable
      const r0 = S.capacity(app.toWin(Object.assign({ Qg_MMscfd: 1 }, base)));
      const q = 1 * 0.5 * (r0.V_allow + r0.lengthCorr.V_allow) / r0.V_gas;
      const r = S.capacity(app.toWin(Object.assign({}, base, { Qg_MMscfd: q })));
      assert.near(r.lengthCorr.factor, Math.pow(0.5, 0.56), 1e-12, '(L/10)^0.56');
      assert.ok(r.gasOK && !r.lengthCorr.ok, 'plain K passes, the provisional length-corrected K would not');
      assert.strictEqual(r.lengthCorr.verified, false); assert.strictEqual(r.settling.verified, false);
      // Independent settling velocity: V_t = √(4·g·D·Δρ/(3·ρ_G·C')), C' = 24/Re + 3/√Re + 0.34, Re = 1488·D·V_t·ρ_G/μ
      const D = 150e-6 / 0.3048, rL = r.rho_liq, rG = r.rho_gas;
      let C = 0.34, vt = 0; for (let k = 0; k < 200; k++) { vt = Math.sqrt(4 * 32.174 * D * (rL - rG) / (3 * rG * C)); const re = 1488 * D * vt * rG / 0.013; C = 24 / re + 3 / Math.sqrt(re) + 0.34; }
      vt = Math.sqrt(4 * 32.174 * D * (rL - rG) / (3 * rG * C));
      assert.near(r.settling.Vt, vt, 1e-9 * vt, 'terminal velocity of a 150 µm droplet');
      assert.near(r.settling.t_settle, 1.5 / vt, 1e-9, 'settling time over the 1.5 ft gas space');
      assert.near(r.settling.t_res, 5 / r.V_gas, 1e-9, 'gas residence over 5 ft');
      // Page verdict follows gas + retention only.
      app.hook.nav('seprate'); app.flush(10);
      for (const [k, v] of Object.entries({ sr_orient: 'H', sr_id: 36, sr_len: 5, sr_nll: 50, sr_mist: 'no', sr_p: 500, sr_t: 100, sr_qo: 300, sr_qg: q.toFixed(4), sr_api: 35, sr_gsg: 0.75, sr_z: 0.9, sr_bsw: 0, sr_foam: 'low' })) app.el(k).value = String(v);
      app.win.calcSepRate(); app.flush(10);
      const t = app.el('sr_res').textContent;
      assert.ok(/Separator Rating — PASS/.test(t), 'verdict PASS: ' + t.slice(0, 200));
      assert.ok(/provisional — not verified against a published example/.test(t), 'provisional rows labelled');
    },
  },
  {
    name: 'F48 S11 heater: gas through the coil adds its real-gas enthalpy rise (10 MMscfd, SG 0.65, 1,000 psig, 20 → 65 °C: +307 kW) and a J-T outlet target to hydrate + 10 °F after the downstream choke; liquid-only defaults unchanged',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      app.hook.nav('heater'); app.flush(10);
      W.calcHeater();
      assert.ok(/4\.376 MMBtu\/hr/.test(app.el('ih_res').textContent), 'liquid-only default unchanged (fired 4.376 MMBtu/hr)');
      for (const [k, v] of Object.entries({ ih_qg: 10, ih_gsg: 0.65, ih_p: 1000, ih_pdn: 500 })) app.el(k).value = String(v);
      W.calcHeater();
      const st = W.WTS_state.heater;
      // Hand: molar rate = 10e6 scf/d ÷ (10.7316·519.67/14.696 scf/lbmol) × 453.59237 mol/lbmol ÷ 86400 s
      const n = 10e6 / (10.7316 * 519.67 / 14.696) * 453.59237 / 86400;
      assert.near(st.gas.molS, n, 1e-9 * n, 'molar rate 138.3 mol/s');
      const H = (tC) => W.WTS_gaspvt_enthalpy(app.toWin({ sg: 0.65, p: 1014.696, t: tC * 1.8 + 32 })).h_Jmol;
      assert.near(st.Q_gas_W, n * (H(65) - H(20)), 1e-6 * st.Q_gas_W, 'gas duty = n·Δh at the coil pressure');
      assert.within(st.gas.cpMean, 44, 54, 'mean real-gas cp at 1,015 psia (ideal ≈ 37–40 J/mol·K + residual)');
      assert.within(st.Q_gas_W / 1000, 300, 315, '≈ 307 kW');
      assert.near(st.Q_W, st.Q_liq_W + st.Q_gas_W, 1e-6);
      // J-T target: hydrate temperature at 514.7 psia (Towler & Mokhatab) + 10 °F; the minimum outlet temperature
      // expands isenthalpically from 1,014.7 to 514.7 psia onto that target.
      const tHyd = towler(514.696, 0.65);
      assert.near(st.jt.tHydF, tHyd, 1e-9, 'hydrate temperature after the choke');
      const fwd = W.WTS_gaspvt_isenthalpic(app.toWin({ sg: 0.65, p1: 1014.696, t1: st.jt.tOutMinF, p2: 514.696 }));
      assert.near(fwd.t2, tHyd + 10, 0.01, 'outlet at the target arrives at T_hyd + 10 °F');
      const jtPerPsi = (st.jt.tOutMinF - (tHyd + 10)) / 500;
      assert.within(jtPerPsi, 0.03, 0.08, 'J-T cooling per psi in the natural-gas band: ' + jtPerPsi);
      assert.ok(/Minimum outlet temperature for the J-T target/.test(app.el('ih_res').textContent));
      // An outlet colder than the target is a ✗ with the duty at the target.
      W.WTS_units.applyCanonical(app.el('ih_to'), 25); W.calcHeater();      // 6.6: stored in °C, on the screen in °F
      const t = app.el('ih_res').textContent;
      assert.ok(/✗ Outlet below the J-T target/.test(t) && /Process duty at the J-T target/.test(t), t.slice(-300));
    },
  },
  {
    name: 'F48 S12 Pipe Service Life: a wall of at least D/6 (default Choke → Heater 3" XXS, 0.600 / 3.5 = 0.171) is flagged outside B31.3 Eq. 3a; thinner walls are not',
    wp: WP,
    run(app, assert) {
      const r = app.win.WTS_pipelife_compute(app.toWin({ sand_production_lbMMscf: 50, c_constant: 300, gas_rate_MMscfd: 10, oil_rate_bpd: 2500, water_rate_bpd: 400, gasSG: 0.78 }));
      const ck = r.segments.find((x) => /Choke/.test(x.label) && /Heater/.test(x.label));
      assert.ok(ck, 'Choke → Heater segment');
      assert.strictEqual(ck.thick_wall, true, '0.600 in ≥ 3.5 / 6 = 0.583 in');
      assert.ok(ck.warnings.some((w) => /D\/6/.test(w) && /304\.1\.2/.test(w)), ck.warnings.join(' | '));
      const thin = r.segments.filter((x) => x.applicable && x.thick_wall === false);
      assert.ok(thin.length >= 1, 'thinner walls are not flagged');
    },
  },
];
