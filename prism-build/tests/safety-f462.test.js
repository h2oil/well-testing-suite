// 4.6.2 "Calculation and safety fixes" — Test System Safety lane (Round 5: 23 esdhi, 24 esdlo,
// 25 hydrate, 26 liquidline). Expected values are independent hand calculations:
//   • Towler & Mokhatab (2005): T = 13.47·ln P + 34.27·ln γ − 1.675·ln P·ln γ − 20.35 (°F, psia).
//   • Hammerschmidt W = ΔT·M·100/(K + ΔT·M); Nielsen–Bucklin ΔT = −129.6·ln(1 − x_inh),
//     x_inh the inhibitor mole fraction in the aqueous phase; design W = the larger of the two
//     (Hammerschmidt only for DEG / TEG) — the Chemical Injection rule.
//   • Methanol vapour loss, K-value express (Moshfeghian 2011): Ps = p/35, Ts = (t + 459.67)/615,
//     ω = 2.95 − 0.02607·Ps + 8.92828e-5·Ps² − 0.851257/Ts, K = exp(5.37·(1 + ω)·(1 − 1/Ts))/Ps,
//     loss = 1e6·32.04/379.48 · K · x  lb/MMscf, times the gas rate.
//   • Free water 350 lb/bbl; ρ MeOH 6.6, MEG 9.34 lb/gal; cc/min = lb/h / ρ · 3785.41 / 60.
//   • LCV critical flow Q[scfh] = 816·Cv·P1/√(G·T); ESD ideal-gas inventories.
'use strict';

const WP = 'F462S';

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
// Hand design of one node (methanol unless key = 'meg').
function hand(o) {
  const M = o.key === 'meg' ? 62.07 : 32.04, Mh = o.key === 'meg' ? 62 : 32, K = o.key === 'meg' ? 2700 : 2335;
  const rho = o.key === 'meg' ? 9.34 : 6.6;
  const Pa = o.pg + ATM, TH = towler(Pa, o.sg), dT = TH - (o.t - o.margin);
  const Wh = hamW(dT, Mh, K), Wn = nbW(dT, M), W = Math.max(Wh, Wn);
  const aq = o.qw * 350 / 24 * W / (100 - W);
  const vap = o.key === 'meg' ? 0 : kLoss(Pa, o.t, W) * o.qg / 24;
  const tot = o.key === 'meg' ? aq * 1.05 : aq + vap;
  return { TH, dT, Wh, Wn, W, aq, vap, tot, cc: tot / rho * 3785.41 / 60 };
}

function num(s) {
  const m = String(s).replace(/,/g, '').match(/-?\d+(\.\d+)?(e[-+]?\d+)?/i);
  if (!m) throw new Error('no number in: ' + s);
  return parseFloat(m[0]);
}
function trow(app, rootId, first) {
  const tr = app.findAll('#' + rootId + ' tr').find((r) => {
    const c = r.querySelector('td'); return c && String(c.textContent).trim().indexOf(first) === 0;
  });
  if (!tr) throw new Error('no table row "' + first + '" in #' + rootId);
  return Array.prototype.map.call(tr.querySelectorAll('td'), (c) => String(c.textContent).trim());
}
function set(app, vals) { for (const k of Object.keys(vals)) { app.input(k, String(vals[k])); app.flush(20); } }      // 6.6: a cell of a strip leaves the Field-units reading a moment later
function saveNow(app) { app.win.WTS_pageAutosave.flush(); app.flush(2000); }
function txt(app, id) { const e = app.el(id); return e ? String(e.textContent) : ''; }

module.exports = [
  {
    name: 'F462 S1 hydrate: methanol vapour loss uses the gas rate (K-value × qg), not a flat +30 %; lean gas 25 MMscfd / 10 bbl/d',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      // 4.8: the page runs on the Chemical Injection node engine (water SG 1.05, condensed water — safety-f48 S1–S3);
      // the 4.6.2 basis checked here (free water 350 lb/bbl, ρ 6.6 lb/gal) is method 'v462'.
      const node = (qg) => W.WTS_hydrate_compute(app.toWin({ method: 'v462', gasFlowRate_MMscfd: qg, waterRate_bpd: 10, gasSG: 0.65, inhibitor: 'methanol',
        nodes: [{ P_downstream_psig: 1000, T_downstream_F: 40 }] })).nodes[0];
      const n25 = node(25), n250 = node(250);
      const h = hand({ pg: 1000, t: 40, sg: 0.65, margin: 5, qw: 10, qg: 25 });
      // Hand: ΔT 28.7 °F → NB 30.1 wt % (Ham 27.8); aqueous 62.8 lb/h + vapour 36.0 lb/MMscf × 25 / 24 = 37.5 lb/h → ≈ 100 lb/h
      assert.near(n25.wt_pct_needed, h.W, 0.01, 'design wt % = larger of Ham / NB');
      assert.near(n25.vapour_lb_hr, h.vap, 0.01 * h.vap, 'vapour loss = K-value loss × qg');
      assert.near(n25.total_lb_hr, h.tot, 0.01 * h.tot, 'total methanol lb/h');
      assert.near(n25.injection_rate_cc_min, h.cc, 0.01 * h.cc, 'cc/min');
      assert.within(n25.total_lb_hr, 95, 105, 'about 100 lb/h (the page gave 73.1)');
      assert.ok(n250.injection_rate_cc_min > 3 * n25.injection_rate_cc_min, 'ten times the gas rate → much more methanol');
      // Same numbers as the Chemical Injection engine on the same free-water basis.
      const C = W.WTS_cheminj;
      const rq = C.requiredWt('meoh', n25.depression_required_F, 'auto');
      assert.near(n25.wt_pct_needed, rq.W, 1e-9, 'W = WTS_cheminj.requiredWt');
      assert.near(n25.vapour_lb_hr, C.methanolLoss(1000 + ATM, 40, rq.W).lbPerMMscf * 25 / 24, 1e-9, 'vapour = WTS_cheminj.methanolLoss × qg');
    },
  },
  {
    name: 'F462 S2 hydrate: above 30 wt % the design uses Nielsen–Bucklin (Separator BPV 52.9 wt % MeOH, not Hammerschmidt 46.5), with a method note',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const comp = (key) => W.WTS_hydrate_compute(app.toWin({ method: 'v462', gasFlowRate_MMscfd: 25, waterRate_bpd: 400, gasSG: 0.78, inhibitor: key,
        nodes: [{ label: 'Separator BPV', P_downstream_psig: 197, T_downstream_F: -13 }] }));
      const r = comp('methanol'), n = r.nodes[0];
      const h = hand({ pg: 197, t: -13, sg: 0.78, margin: 5, qw: 400, qg: 25 });
      assert.near(h.dT, 63.5, 0.1); assert.near(h.Wh, 46.53, 0.01); assert.near(h.Wn, 52.93, 0.01);
      assert.near(n.wt_pct_needed, h.Wn, 0.01, 'NB design wt % (52.93)');
      assert.near(n.wt_pct_ham, 46.53, 0.02, 'Hammerschmidt shown for comparison');
      assert.strictEqual(n.method_used, 'nb');
      assert.near(n.inhibitor_lb_hr, h.aq, 0.01 * h.aq, 'aqueous methanol');
      // The pre-4.6.2 rule stays reachable: Hammerschmidt + flat +30 % (46.53 wt %, 63,081.1 cc/min).
      const L = W.WTS_hydrate_compute(app.toWin({ gasFlowRate_MMscfd: 25, waterRate_bpd: 400, gasSG: 0.78, inhibitor: 'methanol', method: 'legacy',
        nodes: [{ P_downstream_psig: 197, T_downstream_F: -13 }] })).nodes[0];
      const legacyCc = 400 * 350 / 24 * h.Wh / (100 - h.Wh) / 6.6 * 3785.41 / 60 * 1.30;
      assert.near(L.wt_pct_needed, h.Wh, 1e-9, 'legacy wt %');
      assert.near(L.injection_rate_cc_min, legacyCc, 1e-6, 'legacy cc/min');
      assert.near(legacyCc, 63081.1, 0.1);
      assert.ok(n.warnings.some((w) => /Nielsen/.test(w)), 'method note: ' + n.warnings.join(' | '));
      assert.ok(n.warnings.some((w) => /vapour-loss correlation.*outside/i.test(w)), '−13 °F is outside the K-value range: ' + n.warnings.join(' | '));
      const g = comp('meg').nodes[0], hg = hand({ pg: 197, t: -13, sg: 0.78, margin: 5, qw: 400, qg: 25, key: 'meg' });
      assert.near(g.wt_pct_needed, hg.W, 0.02, 'MEG NB'); assert.within(g.wt_pct_needed, 68.3, 68.7, 'MEG ≈ 68.5 wt % (Ham 59.3)');
      assert.near(g.injection_rate_cc_min, hg.cc, 0.01 * hg.cc, 'MEG cc/min with the +5 % glycol allowance');
      // Page: the summary shows the NB wt % and the method.
      app.hook.nav('hydrate'); app.flush(10);
      const row = trow(app, 'wts_hydrate_summary', 'Separator BPV');
      assert.near(num(row[4]), h.Wn, 0.06, 'page wt % at the default BPV node');
      assert.match(txt(app, 'wts_hydrate_summary'), /Nielsen/);
    },
  },
  {
    name: 'F462 S3 hydrate: after a reload (imperial and metric) the summary is computed from the restored inhibitor and margin',
    wp: WP,
    run(app, assert) {
      for (const metric of [false, true]) {
        const a = app.reload();
        a.win.WTS_units.setSystem(metric ? 'metric' : 'imperial');
        a.hook.nav('hydrate'); a.flush(10);
        a.select('wts_hydrate_inhib', 'meg'); a.flush(20);
        set(a, { wts_hydrate_safety: metric ? 5 : 9 });          // 5 °C = 9 °F of margin
        a.click('wts_hydrate_run'); saveNow(a);
        const b = a.reload(); b.win.WTS_units.setSystem(metric ? 'metric' : 'imperial');
        b.hook.nav('hydrate'); b.flush(10);
        assert.strictEqual(b.el('wts_hydrate_inhib').value, 'meg');
        const h = hand({ pg: 197, t: -13, sg: 0.78, margin: 9, qw: 400, qg: 25, key: 'meg' });
        const row = trow(b, 'wts_hydrate_summary', 'Separator BPV');
        assert.near(num(row[4]), h.W, 0.06, (metric ? 'metric' : 'imperial') + ': MEG wt % with the 9 °F margin');
        assert.match(txt(b, 'wts_hydrate_summary'), /MEG/);
        assert.ok(!/Methanol/.test(txt(b, 'wts_hydrate_summary')), 'no methanol summary after the reload');
        // Project-open path: re-render from storage.
        b.win.WTS_rerender({ discardPending: true }); b.flush(10);
        assert.near(num(trow(b, 'wts_hydrate_summary', 'Separator BPV')[4]), h.W, 0.06, 'after WTS_rerender');
        assert.deepEqual(b.consoleErrors(), []);
      }
    },
  },
  {
    name: 'F462 S4 liquidline: results follow the restored separator pressure after a reload and recompute as inputs change',
    wp: WP,
    run(app, assert) {
      const lcv = (pg) => 816 * 230 * (pg + 14.7) / Math.sqrt(0.78 * 559.67) * 24 / 1e6;
      const a = app.reload();
      a.hook.nav('liquidline'); a.flush(10);
      set(a, { wts_ll_sep_p: 285 }); saveNow(a);
      const cell = (x) => num(trow(x, 'wts_ll_results', 'Max Gas Rate Through LCV')[1]);
      assert.near(cell(a), lcv(285), 0.01, 'typed value recomputes without a click (64.6 MMscfd)');
      const b = a.reload(); b.hook.nav('liquidline'); b.flush(10);
      assert.strictEqual(String(b.el('wts_ll_sep_p').value), '285');
      assert.near(cell(b), lcv(285), 0.01, 'after reload: 64.6 MMscfd, not the 313.6 of 1440 psig');
      b.win.WTS_rerender({ discardPending: true }); b.flush(10);
      assert.near(cell(b), lcv(285), 0.01, 'after WTS_rerender');
      assert.deepEqual(b.consoleErrors(), []);
    },
  },
  {
    name: 'F462 S5 esdhi / esdlo: results follow every edit and are shown after a reload / project open, computed from the restored inputs',
    wp: WP,
    run(app, assert) {
      const a = app.reload();
      a.hook.nav('esdhi'); a.flush(10);
      set(a, { wts_esdhi_q: 1 }); saveNow(a);
      assert.includes(txt(a, 'wts_esdhi_results'), 'PASS', 'live recompute: 1 MMscfd passes');
      const b = a.reload(); b.hook.nav('esdhi'); b.flush(10);
      assert.includes(txt(b, 'wts_esdhi_results'), 'PASS', 'esdhi after reload');
      // t_fill of the restored 1 MMscfd case: V_std·(RD − HP)/14.7 / q — 4.8: the page holds the inventory as
      // P/Z (real gas, hand DAK check in safety-f48 S7), so the page equals the real-gas engine on the restored inputs.
      const Vstd = 292 * 519.67 / (23 + 459.67), tFill = Vstd * (125 - 112) / 14.7 / (1e6 / 86400);
      const hiIn = { sectionVolume_ft3: 292, sectionGasTemp_F: 23, gasFlowRate_MMscfd: 1, gasSG: 0.78, esdResponseTime_s: 5, hiPilotSetting_psig: 112, rdSetting_psig: 125, mawp_psig: 125 };
      assert.near(b.win.WTS_esdHiPilot_compute(b.toWin(hiIn)).timeToReachRV_s, tFill, 1e-9, 'ideal engine (no gasModel key)');
      const tReal = b.win.WTS_esdHiPilot_compute(b.toWin(Object.assign({ gasModel: 'real' }, hiIn))).timeToReachRV_s;
      assert.ok(tReal > tFill, 'Z < 1: longer real-gas fill');
      assert.near(num(trow(b, 'wts_esdhi_results', 'Time to reach RV')[1]), tReal, 0.01);
      b.hook.nav('esdlo'); b.flush(10);
      set(b, { wts_esdlo_volume: 4.36, wts_esdlo_pflow: 1971, wts_esdlo_qleak: 0.05, wts_esdlo_tresp: 5, wts_esdlo_margin: 5 });
      saveNow(b);
      const c = b.reload(); c.hook.nav('esdlo'); c.flush(10);
      // 4.8: real-gas page (safety-f48 S6): the restored case equals the real-gas engine on the restored inputs.
      const loIn = { sectionVolume_ft3: 4.36, sectionFlowingPressure_psig: 1971, detectableLeakRate_MMscfd: 0.05, esdResponseTime_s: 5, safetyMargin_psig: 5, sectionTemp_F: 60, gasSG: 0.78, gasModel: 'real' };
      const dPr = c.win.WTS_esdLoPilot_compute(c.toWin(loIn)).pressureDrop_psi;
      assert.includes(txt(c, 'wts_esdlo_status'), 'PASS', 'esdlo after reload');
      assert.near(num(trow(c, 'wts_esdlo_results', 'Pressure drop')[1]), dPr, 0.01);
      c.win.WTS_rerender({ discardPending: true }); c.flush(10);
      assert.near(num(trow(c, 'wts_esdlo_results', 'Pressure drop')[1]), dPr, 0.01, 'after WTS_rerender');
      // The restored location's schematic (the silent restore fires no change event).
      c.select('wts_esdlo_location', 'downstreamSSV'); set(c, { wts_esdlo_volume: 4.36 }); saveNow(c);
      const svg = (x) => x.el('wts_esdlo_schematic').innerHTML.replace(/\s(role|aria-label|data-a11y-auto)="[^"]*"/g, '');
      const want = svg(c);
      const d = c.reload(); d.hook.nav('esdlo'); d.flush(10);
      assert.strictEqual(d.el('wts_esdlo_location').value, 'downstreamSSV');
      assert.strictEqual(svg(d), want, 'schematic highlights the restored location');
      // Calculate pressed with no edit, then a reload: the results come back too.
      const e = d.reload(); e.hook.nav('esdhi'); e.flush(10);
      e.click('wts_esdhi_reset'); e.click('wts_esdhi_calc'); saveNow(e);
      const f = e.reload(); f.hook.nav('esdhi'); f.flush(10);
      assert.includes(txt(f, 'wts_esdhi_results'), 'PASS', 'esdhi results after Calculate-only + reload');
      assert.deepEqual(c.consoleErrors(), []);
    },
  },
  {
    name: 'F462 S6 hydrate: segment status and badges use the user safety margin (9 °F): set below the recommendation is a shortfall, set = recommended is not',
    wp: WP,
    run(app, assert) {
      app.hook.nav('hydrate'); app.flush(10);
      // 4.8: methanol — MEG at a 9 °F margin needs 70.2 wt %, beyond the 70 wt % method range, so the shared
      // engine gives no rate there (safety-f48 S5).
      set(app, { wts_hydrate_safety: 9 });
      app.click('wts_hydrate_run');
      const rec = num(trow(app, 'wts_hydrate_summary', 'Separator BPV')[5]);
      set(app, { wts_hydrate_inj_3: (rec * 0.98).toFixed(1) });
      assert.ok(!/NO INHIBITOR SHORTFALL/.test(txt(app, 'hy_status_3')), '98 % of the recommendation: ' + txt(app, 'hy_status_3'));
      set(app, { wts_hydrate_inj_3: rec.toFixed(1) });
      assert.includes(txt(app, 'hy_status_3'), 'NO INHIBITOR SHORTFALL', 'set = recommended');
      assert.includes(txt(app, 'hy_riskBadge_0'), '9', 'badge quotes the 9 °F margin: ' + txt(app, 'hy_riskBadge_0'));
      // Status = what the summary row says.
      const row = trow(app, 'wts_hydrate_summary', 'Separator BPV');
      assert.near(num(row[6]), rec, 0.06);
    },
  },
  {
    name: 'F462 S7 hydrate: switching the inhibitor refills the rate fields the user did not type; typed rates are kept; "Set all to recommended"',
    wp: WP,
    run(app, assert) {
      app.hook.nav('hydrate'); app.flush(10);
      set(app, { wts_hydrate_inj_1: 12345 });                    // typed by the user
      app.select('wts_hydrate_inhib', 'meg');
      const rec3 = num(trow(app, 'wts_hydrate_summary', 'Separator BPV')[5]);
      const hg = hand({ pg: 197, t: -13, sg: 0.78, margin: 5, qw: 400, qg: 25, key: 'meg' });
      // 4.8 basis (Chemical Injection defaults): 80 wt % lean MEG, water SG 1.05 at 350.2 lb/bbl, water condensed
      // from the 2,000 psig / 105 °F inflow (Bukacek; 41.49 lb/h at this node — safety-f48 S2), 1 % glycol loss, ρ = 1/(0.8/(1.116·8.337) + 0.2/8.337).
      const water48 = 400 * 350.2 * 1.05 + 41.49 * 24, XR = hg.W / 100;
      const cc48 = XR * water48 / (0.8 - XR) * 1.01 * (0.8 / (1.116 * 8.337) + 0.2 / 8.337) * 3785.411784 / 1440;
      assert.near(rec3, cc48, 0.06 + 1e-3 * cc48, 'MEG recommendation');
      assert.near(parseFloat(app.el('wts_hydrate_inj_3').value), rec3, 0.06, 'auto field refilled with the MEG rate');
      assert.strictEqual(app.el('wts_hydrate_inj_1').value, '12345', 'typed field kept');
      app.click('wts_hydrate_setall');
      const rec1 = num(trow(app, 'wts_hydrate_summary', 'WH Choke → Heater Inlet')[5]);
      assert.near(parseFloat(app.el('wts_hydrate_inj_1').value), rec1, 0.06, 'Set all to recommended');
      assert.includes(txt(app, 'hy_status_1'), 'NO INHIBITOR SHORTFALL');
    },
  },
  {
    name: 'F462 S8 esdlo: a drawdown past atmospheric is clamped at 0 psig with a validity warning (was −21,217 psig)',
    wp: WP,
    run(app, assert) {
      const r = app.win.WTS_esdLoPilot_compute(app.toWin({ sectionVolume_ft3: 1, sectionFlowingPressure_psig: 50, detectableLeakRate_MMscfd: 25,
        esdResponseTime_s: 5, safetyMargin_psig: 5 }));
      assert.strictEqual(r.leakDrawdownPressure_psig, 0, 'P_after clamped at 0 psig');
      assert.ok(r.pressureDrop_psi <= 50 + 1e-9, 'ΔP ≤ P_flow');
      assert.ok(!/-\d/.test(r.rationale), 'no negative pressure in the text: ' + r.rationale);
      assert.ok(r.linearValid === false && /linear/i.test(r.warnings.join(' ')), 'warning: ' + r.warnings.join(' | '));
      // Inventory lost down to 0 psig: V·P_flow/14.7 = 3.40 scf (not 1,447 scf)
      assert.near(r.gasReleasedDuringResponse_scf, 50 / 14.7, 1e-6);
      assert.ok(r.pass, 'the PSL still trips in time');
      // Small drawdown: unchanged linear result, no warning.
      const s = app.win.WTS_esdLoPilot_compute(app.toWin({ sectionVolume_ft3: 4.36, sectionFlowingPressure_psig: 1971,
        detectableLeakRate_MMscfd: 0.05, esdResponseTime_s: 5, safetyMargin_psig: 5 }));
      assert.near(s.pressureDrop_psi, 0.05e6 / 86400 * 14.7 / 4.36 * 5, 1e-9);
      assert.strictEqual(s.linearValid, true); assert.strictEqual(s.warnings.length, 0);
      app.hook.nav('esdlo'); app.flush(10);
      set(app, { wts_esdlo_volume: 1, wts_esdlo_pflow: 50, wts_esdlo_qleak: 25, wts_esdlo_tresp: 5, wts_esdlo_margin: 5 });
      app.click('wts_esdlo_calc_btn');
      assert.ok(!/-2\d,?\d{3}/.test(txt(app, 'pgBody')), 'page shows no negative drawdown');
      assert.match(txt(app, 'wts_esdlo_status') + txt(app, 'wts_esdlo_results'), /linear/i);
    },
  },
  {
    name: 'F462 S9 esdhi: on PASS nothing vents (gas entering the section is reported instead); on FAIL vent = q·(t_resp − t_fill)',
    wp: WP,
    run(app, assert) {
      const C = app.win.WTS_esdHiPilot_compute;
      const base = { sectionVolume_ft3: 5000, sectionGasTemp_F: 60, gasSG: 0.7, esdResponseTime_s: 5, hiPilotSetting_psig: 112, rdSetting_psig: 125, mawp_psig: 125 };
      const q = 5e6 / 86400;
      const p = C(app.toWin(Object.assign({}, base, { gasFlowRate_MMscfd: 5 })));
      assert.ok(p.pass);
      assert.strictEqual(p.gasReleasedToAtmosphere_scf, 0);
      assert.near(p.gasEnteringDuringESD_scf, q * 5, 1e-9, '289 scf enters the section');
      assert.ok(!/vent to\s+atmosphere/.test(p.rationale), p.rationale);
      const f = C(app.toWin(Object.assign({}, base, { sectionVolume_ft3: 100, gasFlowRate_MMscfd: 5 })));
      assert.ok(!f.pass);
      assert.near(f.gasReleasedToAtmosphere_scf, q * (5 - f.timeToReachRV_warm_s), 1e-9);      // 6.6 (A10): from the time with the gas warming up, the shorter one
      assert.within(f.timeToReachRV_s / f.timeToReachRV_warm_s, 1.25, 1.28, 'ideal-gas Cp/Cv of a 0.7 gas (no gasModel key: the ideal estimate is the shorter one here)');
      assert.near(f.timeToReachRV_s, 100 * 13 / 14.7 / q, 1e-9);
    },
  },
  {
    name: 'F462 S10 hydrate: gas SG outside 0.55–1.0 and a hydrate temperature below 32 °F are flagged (correlation range)',
    wp: WP,
    run(app, assert) {
      const C = (sg, pg) => app.win.WTS_hydrate_compute(app.toWin({ gasFlowRate_MMscfd: 25, waterRate_bpd: 400, gasSG: sg, inhibitor: 'methanol',
        nodes: [{ P_downstream_psig: pg, T_downstream_F: 20 }] }));
      const lo = C(0.3, 1000);
      assert.ok(lo.warnings.some((w) => /0\.55.*1\.0/.test(w)), 'SG warning: ' + lo.warnings.join(' | '));
      assert.near(lo.nodes[0].T_hyd_no_inhibitor_F, towler(1000 + ATM, 0.55), 1e-9, 'evaluated at the 0.55 limit');
      const ok = C(0.7, 1000);
      assert.strictEqual(ok.warnings.length, 0, 'no SG warning at 0.7');
      const ice = C(0.6, 0);
      assert.ok(ice.nodes[0].warnings.some((w) => /32/.test(w)), 'T_hyd below 32 °F flagged: ' + ice.nodes[0].warnings.join(' | '));
      app.hook.nav('hydrate'); app.flush(10);
      set(app, { wts_hydrate_sg: 0.3 });
      assert.match(txt(app, 'pgBody'), /outside 0\.55/);
    },
  },
];
