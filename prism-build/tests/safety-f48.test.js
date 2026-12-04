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
      assert.strictEqual(hyNodes(W, app.toWin(DEF_NODES), { method: 'legacy' }).engine, 'legacy');
      assert.strictEqual(hyNodes(W, app.toWin(DEF_NODES), { method: 'v462' }).engine, 'v462');
    },
  },
];
