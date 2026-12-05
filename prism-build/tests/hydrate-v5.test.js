// Release 5.0 lane L5 — Hydrate page items of the 4.8 re-audit (docs/V5-PLAN.md §11.2 L5 row; 25-hydrate.js, the Chemical Injection
// engine untouched).
//
//   HV1 safety-hydrate-nowater-contradiction: no free water and no gas rate on a node that needs inhibitor → the node says "NO WATER
//       ENTERED" (compute message, no_water flag, page status) instead of "MORE INHIBITOR HAS TO BE ADDED" next to 0 cc/min.
//   HV2 safety-hydrate-negative-inputs-silent: a negative water rate and a node below 0 psig are refused with messages (compute errors,
//       ✗ lines in the page summary); the default page has no error.
//   HV3 safety-improve-hydrate-pressure-range (O12): a node at 10,000 psig carries the pressure-range note (provisional); the default
//       nodes (≤ 2,015 psia) do not; WTS_hydrate_temp is unchanged.
//   HV4 safety-improve-hydrate-single-point-summary: the summary shows the largest single recommendation and its segment next to the sum.
'use strict';

const WP = 'V5L5';
const ATM = 14.696;
const txt = (e) => String(e && e.textContent || '').replace(/\s+/g, ' ').trim();
const NODES = [
  { label: 'A', P_upstream_psig: 2000, T_upstream_F: 105, P_downstream_psig: 2000, T_downstream_F: 105 },
  { label: 'B', P_upstream_psig: 2000, T_upstream_F: 105, P_downstream_psig: 885, T_downstream_F: 41 }];

module.exports = [
  {
    name: 'HV1 no water entered: "NO WATER ENTERED" on the node and its status, not "MORE INHIBITOR" beside 0 cc/min',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const r = W.WTS_hydrate_compute(app.toWin({ gasFlowRate_MMscfd: 0, waterRate_bpd: 0, gasSG: 0.65, inhibitor: 'methanol', nodes: NODES }));
      const n = r.nodes[1];
      assert.strictEqual(n.hydrate_risk, 'red', 'node B needs inhibitor (41 °F)');
      assert.strictEqual(n.no_water, true);
      assert.match(n.message, /^NO WATER ENTERED/);
      assert.ok(n.warnings.some((w) => /No free water entered/.test(w)));
      assert.strictEqual(n.injection_rate_cc_min, 0);
      // with water the node is sized as before (no flag)
      const r2 = W.WTS_hydrate_compute(app.toWin({ gasFlowRate_MMscfd: 10, waterRate_bpd: 100, gasSG: 0.65, inhibitor: 'methanol', nodes: NODES }));
      assert.ok(!r2.nodes[1].no_water && r2.nodes[1].injection_rate_cc_min > 0);
      // the page
      W.WTS_nav('hydrate'); app.flush(50);
      app.input('wts_hydrate_qw', '0'); app.input('wts_hydrate_q', '0'); app.change('wts_hydrate_q', '0'); app.flush(30);
      const st = txt(app.el('hy_status_1'));
      assert.match(st, /NO WATER ENTERED/, 'status: ' + st);
      assert.ok(!/MORE INHIBITOR/.test(st));
    },
  },
  {
    name: 'HV2 negative water rate and sub-atmospheric node pressure are refused with messages; the default page has none',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      let r = W.WTS_hydrate_compute(app.toWin({ gasFlowRate_MMscfd: 10, waterRate_bpd: -50, gasSG: 0.65, inhibitor: 'methanol', nodes: NODES }));
      assert.ok(r.errors.some((e) => /free-water rate cannot be negative/.test(e)));
      const nn = JSON.parse(JSON.stringify(NODES)); nn[1].P_downstream_psig = -20;
      r = W.WTS_hydrate_compute(app.toWin({ gasFlowRate_MMscfd: 10, waterRate_bpd: 100, gasSG: 0.65, inhibitor: 'methanol', nodes: nn }));
      assert.ok(r.errors.some((e) => /^B: a pressure below 0 psig/.test(e)));
      W.WTS_nav('hydrate'); app.flush(50);
      app.input('wts_hydrate_qw', '400'); app.input('wts_hydrate_q', '25'); app.change('wts_hydrate_q', '25'); app.flush(30);
      assert.ok(!/✗/.test(txt(app.el('wts_hydrate_summary'))), 'no error at sensible inputs');
      app.input('wts_hydrate_qw', '-50'); app.change('wts_hydrate_qw', '-50'); app.flush(30);
      assert.match(txt(app.el('wts_hydrate_summary')), /✗ The free-water rate cannot be negative/);
      app.input('wts_hydrate_qw', '400'); app.change('wts_hydrate_qw', '400'); app.flush(30);
    },
  },
  {
    name: 'HV3 pressure-range note at 10,000 psig (provisional), none at the default nodes; the kernel is unchanged',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      const hi = JSON.parse(JSON.stringify(NODES)); hi[0].P_downstream_psig = 10000; hi[0].P_upstream_psig = 10000;
      let r = W.WTS_hydrate_compute(app.toWin({ gasFlowRate_MMscfd: 10, waterRate_bpd: 100, gasSG: 0.65, inhibitor: 'methanol', nodes: hi }));
      assert.ok(r.nodes[0].warnings.some((w) => /beyond the screening range assumed for the gas-gravity hydrate correlation \(provisional/.test(w)), JSON.stringify(r.nodes[0].warnings));
      r = W.WTS_hydrate_compute(app.toWin({ gasFlowRate_MMscfd: 10, waterRate_bpd: 100, gasSG: 0.65, inhibitor: 'methanol', nodes: NODES }));
      assert.ok(!r.nodes.some((n) => n.warnings.some((w) => /screening range assumed/.test(w))), 'no note at 2,015 psia');
      const T = 13.47 * Math.log(10000 + ATM) + 34.27 * Math.log(0.65) - 1.675 * Math.log(10000 + ATM) * Math.log(0.65) - 20.35;
      assert.ok(Math.abs(W.WTS_hydrate_temp(10000 + ATM, 0.65) - T) < 1e-12, 'kernel unchanged (Chemical Injection uses it)');
    },
  },
  {
    name: 'HV4 summary: the largest single recommendation and its segment next to the total',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      W.WTS_nav('hydrate'); app.flush(50);
      app.input('wts_hydrate_qw', '400'); app.input('wts_hydrate_q', '25'); app.change('wts_hydrate_q', '25'); app.flush(30);
      const res = W.WTS_state.hydrate.nodes, mx = res.filter((n) => !n.no_rate).reduce((a, n) => (n.injection_rate_cc_min > a.v ? { v: n.injection_rate_cc_min, l: n.label } : a), { v: 0, l: '' });
      const s = txt(app.el('wts_hydrate_summary'));
      const m = /Largest single recommendation: ([0-9.,]+) cc\/min at (.+?) \(one upstream injection point/.exec(s);
      assert.ok(m, 'line present: ' + s.slice(0, 400));
      assert.ok(Math.abs(parseFloat(m[1].replace(/,/g, '')) - mx.v) < 0.06, m[1] + ' vs ' + mx.v);
      assert.strictEqual(m[2], mx.l);
      assert.match(s, /Total currently set:/, 'the sum stays');
    },
  },
];
