// Release 5.0 lane L8 — close-out minors (docs/V5-PLAN.md §4.8, §11.2): one test per minor, each failing on v5/w0.
// Expected values are independent hand calculations written out here (DAK Z re-implemented below, not the app engine).
'use strict';

const WP = 'V5L8M';

// Dranchuk & Abou-Kassem Z with Sutton pseudo-criticals (independent re-implementation).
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

module.exports = [
  {
    name: 'V5 M1 ESD Hi-Pilot: no gasModel key = the governing (shorter) fill time — real gas above ≈ 2,500 psia (4,500 / 5,000 psig: 4.745 s, not the ideal 8.405 s); ideal stays explicit',
    wp: WP,
    run(app, assert) {
      const H = app.win.WTS_esdHiPilot_compute;
      const fill = (hp, rd, real) => {      // hand: V_std·(P_RD/Z_RD − P_HP/Z_HP)/P_b / q
        const V = 77, T = 100, Vstd = V * 519.67 / (T + 459.67), q = 25e6 / 86400;
        const zr = real ? dakZ(0.65, rd + 14.7, T) : 1, zh = real ? dakZ(0.65, hp + 14.7, T) : 1;
        return Vstd * ((rd + 14.7) / zr - (hp + 14.7) / zh) / 14.7 / q;
      };
      const base = (hp, rd) => ({ sectionVolume_ft3: 77, sectionGasTemp_F: 100, gasFlowRate_MMscfd: 25, gasSG: 0.65, esdResponseTime_s: 2,
        hiPilotSetting_psig: hp, rdSetting_psig: rd, mawp_psig: rd });
      // High pressure: Z > 1, the real-gas fill is the shorter one and now governs without the key.
      const d = H(app.toWin(base(4500, 5000)));
      assert.near(d.timeToReachRV_s, fill(4500, 5000, true), 2e-3 * fill(4500, 5000, true), 'default = real (hand ' + fill(4500, 5000, true).toFixed(3) + ' s)');
      assert.near(d.timeToReachRV_s, 4.745, 0.01, 'audit e1 value');
      assert.strictEqual(d.gasModel, 'real'); assert.strictEqual(d.gasModelBasis, 'governing');
      const d9 = H(app.toWin(base(9000, 10000)));
      assert.near(d9.timeToReachRV_s, 3.54, 0.01, '9,000 / 10,000 psig: 3.54 s (ideal 16.81 s)');
      // Explicit ideal keeps the old answer (identity).
      const i = H(app.toWin(Object.assign({ gasModel: 'ideal' }, base(4500, 5000))));
      assert.near(i.timeToReachRV_s, fill(4500, 5000, false), 1e-9, 'explicit ideal = the v3.x formula (8.405 s)');
      assert.near(i.timeToReachRV_s, 8.405, 0.001);
      // Low pressure: the ideal fill is the shorter one, so the default answer is unchanged.
      const lo = H(app.toWin(base(1296, 1440)));
      assert.near(lo.timeToReachRV_s, fill(1296, 1440, false), 1e-9, 'low pressure: ideal (shorter) still governs');
      assert.strictEqual(lo.gasModel, 'ideal');
      // Comments no longer call the ideal time "the conservative bound".
      const src = app.sources ? app.sources['23-esd-hipilot.js'] : null;
      if (src) assert.ok(!/ideal fill time\s*\/\/\s*\(shorter, the conservative bound\)/.test(src), 'comment corrected');
    },
  },
  {
    name: 'V5 M2 ESD Lo-Pilot: without the key the ideal answer stays (pinned 4.6.2), but realGasTimeToTrip_s / realGasNote say when real gas drains more slowly (662 psig: 1.12 s, not 0.78 s)',
    wp: WP,
    run(app, assert) {
      const L = app.win.WTS_esdLoPilot_compute;
      const b = { sectionVolume_ft3: 662, sectionFlowingPressure_psig: 662, detectableLeakRate_MMscfd: 25, esdResponseTime_s: 5, gasSG: 0.78 };
      const r = L(app.toWin(b)), re = L(app.toWin(Object.assign({ gasModel: 'real' }, b)));
      assert.strictEqual(r.gasModel, 'ideal');
      assert.near(r.realGasTimeToTrip_s, re.timeToTrip_s, 1e-9, 'the real-gas trip time is reported');
      assert.ok(r.realGasTimeToTrip_s > r.timeToTrip_s + 0.2, 'real gas trips later at 662 psig');
      assert.ok(/optimistic/.test(r.realGasNote || ''), 'note: ' + r.realGasNote);
      const h = L(app.toWin(Object.assign({}, b, { sectionFlowingPressure_psig: 9000 })));
      assert.strictEqual(h.realGasNote, null, 'at 9,000 psig ideal is the slower drawdown: no note');
    },
  },
];
