// Release 5.0 lane L8 — close-out minors (docs/V5-PLAN.md §4.8, §11.2): one test per minor, each failing on v5/w0.
// Expected values are independent hand calculations written out here (DAK Z re-implemented below, not the app engine).
'use strict';

const WP = 'V5L8M';
const BUS = require('./_buildup-shapes');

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

// DFIT synthetic fall-off (independent of the app's generator): generalised Nolte g(δ, α) = 2·∫₀¹ √(1 + δ − u^{1/α}) du
// (numeric), G = 4/π·(g − g0); before closure p = ISIP − m_G·G, after closure the radial impulse p = p_i + m/(t − t0).
function gA(d, a) { const N = 4000; let s = 0; for (let i = 0; i < N; i++) { const u = (i + 0.5) / N; s += Math.sqrt(1 + d - Math.pow(u, 1 / a)); } return 2 * s / N; }
function dfitDs(aT, Gc, mG) {
  const qbpm = 5, tp = 10 / 60, V = qbpm * tp * 60, pi = 4500, khmu = 10, m = 1694.4 * V / khmu; mG = mG || 150;
  const g0 = gA(0, aT), G1 = (d) => 4 / Math.PI * (gA(d, aT) - g0);
  let lo = 0, hi = 1e4; for (let i = 0; i < 80; i++) { const md = (lo + hi) / 2; if (G1(md) < Gc) lo = md; else hi = md; }
  const dtDc = lo, tc = tp * (1 + dtDc), t0 = tp / 2, pc = pi + m / (tc - t0), isip = pc + mG * Gc;
  const tStart = 0.05, ts = tStart + tp, tEnd = 150, T = [], P = [], Q = [];
  for (let t = 0; t < tStart; t += 1 / 360) { T.push(t); P.push(pi); Q.push(0); }
  for (let t = tStart; t < ts; t += 1 / 3600) { const f = (t - tStart) / tp; T.push(t); P.push(f < 0.3 ? pi + (isip + 300 - pi) * f / 0.3 : isip + 300 - 50 * (f - 0.3)); Q.push(qbpm * 1440); }
  let t = ts + 1 / 3600;
  while (t < tEnd) { const d = (t - ts) / tp; T.push(t); P.push(d <= dtDc ? isip - mG * G1(d) : pi + m / (t - tStart - t0)); Q.push(0); t += Math.max(1 / 3600, (t - ts) * 0.01); }
  return { ds: { t: T, p: P, q: Q, name: 'hand', source: 'synthetic', timeUnit: 'h', rateUnit: 'bbl/d', ratePhase: 'water', meta: {} }, pc };
}
function dfitRun(app, aT, Gc, extra) {
  const w = app.win, h = dfitDs(aT, Gc);
  const inputs = w.PRiSM_dfit_inputRanges.defaults(); inputs.datumTvd = 10000; inputs.options.alpha = 'auto';
  if (extra) extra(inputs);
  return { r: w.PRiSM_dfit_pipeline(app.toWin(h.ds), inputs, w.PRiSM_getWell(), null, { seed: 1 }), pc: h.pc };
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
  {
    name: 'V5 M3 DFIT contact demo: a one-sided k bound stays one-sided (k ≥ 0.0015 md, true 0.00255 md) — no "k between 7.19 and 7.19 md", no reversed-trend k_lo',
    wp: WP,
    run(app, assert) {
      const U = app.win.PRiSM_dfit_ui; U.loadDemo('contact'); const run = (U.runFast('test').run) || U.runFast('test');
      const b = run.aca.bounds, truth = app.win.PRiSM_dfit_synth.demoTruth('contact');
      assert.ok(b, 'bounds present');
      assert.strictEqual(b.kHi, null, 'no upper edge (one-sided), was filled with k_lo');
      assert.ok(b.kLo > 0 && b.kLo <= truth.k, 'k_lo ' + b.kLo + ' ≤ true k ' + truth.k);
      assert.ok(!b.binding.some((x) => /^trend/.test(x.rule)), 'the reversed trend gives no bound: ' + JSON.stringify(b.binding));
      assert.ok((run.aca.warnings || []).some((x) => x.code === 'TREND_REVERSED'), 'TREND_REVERSED warning');
      const html = app.win.PRiSM_dfit_ui.railRows ? app.win.PRiSM_dfit_ui.railRows().map((r) => r.join(': ')).join(' | ') : '';
      assert.ok(/k ≥ /.test(html) && !/between/.test(html), 'rail: ' + html);
      // the DFIT ↔ build-up cross-check compares the one-sided bound one-sided (dfit_buildup-14 / -23)
      const bu = app.toWin({ tests: [{ id: 'B1', status: 'interpreted', result: { final: { k: 0.003, pStar: 4500 }, chosen: { key: 'homogeneous' } } }], well: { h: 40, mu: 0.5 } });
      const xc = app.win.PRiSM_dfit_buildupCheck(app.toWin({ pi: { value: null }, k: null, kLo: b.kLo, kHi: null }), bu);
      assert.ok(xc.k && xc.k.compared && xc.k.oneSided === 'lo', JSON.stringify(xc.k || xc.reason));
      assert.strictEqual(xc.k.consistent, true, 'build-up k 0.003 ≥ k_lo / 10');
      assert.ok(/k ≥ .* \(one-sided bound\)/.test(xc.k.text), xc.k.text);
      assert.strictEqual(app.win.PRiSM_dfit_buildupCheck(app.toWin({ pi: { value: null }, kLo: 1, kHi: null }), bu).k.consistent, false, 'k 0.003 below 1/10 differs');
    },
  },
  {
    name: 'V5 M4 DFIT reference demo rail: point k with its bounds ("k 0.00303 md [0.00143 – 0.0334]") as step ④ shows it',
    wp: WP,
    run(app, assert) {
      const U = app.win.PRiSM_dfit_ui; U.loadDemo('reference'); U.runFast('test');
      const row = U.railRows().filter((r) => r[0] === 'k')[0];
      assert.ok(row, 'k row'); assert.ok(/^0\.00303 md \[0\.00143 – 0\.0334\]$/.test(row[1]), 'rail k: ' + row[1]);
    },
  },
  {
    name: 'V5 M5 DFIT p_i at the datum: a gauge at 9,000 ft with a 10,000 ft datum is not shifted twice (pi.datum = p_i, was +433 psi)',
    wp: WP,
    run(app, assert) {
      const a = dfitRun(app, 0.5, 5, (i) => { i.gauge.bhTvd = 9000; }).r.aca, b = dfitRun(app, 0.5, 5).r.aca;
      // prepare moved the record by 0.052·8.43·1000 = 438.4 psi; p_i is already at the datum
      assert.near(a.pi.value - b.pi.value, 0.052 * 8.43 * 1000, 0.5, 'prepare referred the gauge to the datum');
      assert.near(a.pi.datum.value, a.pi.value, 1e-9, 'no second shift');
      assert.ok(/already at the datum/.test(a.pi.datum.note), a.pi.datum.note);
    },
  },
  {
    name: 'V5 M6 DFIT α guard: α = 1 data with G_c 25 and no α = 1 closure — the 8,682 psia reading (true 4,962) is capped at low, not "high, calibrated 97 %"',
    wp: WP,
    run(app, assert) {
      const { r, pc } = dfitRun(app, 1, 25), c = r.consensus;
      assert.ok(Math.abs(c.value - pc) > 1000, 'the reading is far from the truth ' + pc.toFixed(1) + ': ' + c.value);
      assert.strictEqual(c.confidence, 'low'); assert.strictEqual(c.calibrated, false); assert.strictEqual(c.hitRate, null);
      assert.strictEqual(c.alpha.unchecked, true);
      assert.ok((r.warnings || []).some((x) => x.code === 'ALPHA_UNCHECKED'), 'ALPHA_UNCHECKED warning');
      // the α = ½ truth case keeps its calibrated label (identity of the right answers)
      const ok = dfitRun(app, 0.5, 5).r.consensus;
      assert.strictEqual(ok.confidence, 'high'); assert.strictEqual(ok.calibrated, true);
    },
  },
  {
    name: 'V5 M7 DFIT α rows: α = 0.75 data — the straighter α = 0.75 row (≈ 5,204 psia, true 5,192) raises ALPHA_SENSITIVE with suggested α = 0.75',
    wp: WP,
    run(app, assert) {
      const { r, pc } = dfitRun(app, 0.75, 20), c = r.consensus;
      assert.strictEqual(c.alpha.sensitive, true); assert.strictEqual(c.alpha.suggested, 0.75);
      const row = c.alpha.rows.filter((x) => x.alpha === 0.75)[0];
      assert.near(row.closure, pc, 25, 'the α = 0.75 reading is right');
      const w = (r.warnings || []).filter((x) => x.code === 'ALPHA_SENSITIVE')[0];
      assert.ok(w && /suggested α = 0\.75/.test(w.text), w && w.text);
    },
  },
  {
    name: 'V5 M8 Choke Performance: local atmospheric pressure (metering-r06) — 12.2 psia site at 100 psig gives the 14.696 result at 2.496 psi lower gauge pressures (was +2.2 % high); blank field follows the site setting',
    wp: WP,
    run(app, assert) {
      const C = app.win.WTS_chokeperf_compute;
      const IN = { fluid: 'gas', s64: 24, p1: 100, p2: 20, t: 120, sg: 0.7, cd: 0.85, k: 1.3, z: 0.98 };
      const a = C(app.toWin(Object.assign({ patm: 12.2 }, IN)));
      const b = C(app.toWin(Object.assign({}, IN, { p1: 100 - 2.496, p2: 20 - 2.496 })));     // the same absolute pressures on the 14.696 rule
      assert.ok(a.ok && b.ok, (a.errors || []).concat(b.errors || []).join(' | '));
      assert.near(a.q, b.q, 1e-9 * b.q, 'same absolute pressures, same rate');
      const old = C(app.toWin(IN));
      assert.ok(old.q / a.q - 1 > 0.015, 'the 14.696 rule reads ' + (100 * (old.q / a.q - 1)).toFixed(2) + ' % high at a 12.2 psia site');
      assert.near(C(app.toWin(Object.assign({ patm: null }, IN))).q, old.q, 0, 'absent / blank = 14.696 (identity)');
      assert.strictEqual(C(app.toWin(Object.assign({ patm: 30 }, IN))).ok, false, 'out of range refused');
      // Page: the blank field follows the site setting.
      app.hook.nav('chokeperf'); app.flush(5);
      const s0 = app.win.calcChokePerf();
      app.win.WTS_baseConditions.patm.set(12.2); app.flush(5);
      const s1 = app.win.calcChokePerf();
      assert.near(s1.patm, 12.2, 1e-12, 'blank field → site setting'); assert.near(s0.patm, 14.696, 1e-12, 'no setting → 14.696');
      app.win.WTS_baseConditions.patm.set(null);
    },
  },
  {
    name: 'V5 M9 Orifice Plate Selection: atmospheric field blank by default = the site setting, else 14.696 (units-48-07 one rule); 3 decimals in kPa(a)',
    wp: WP,
    run(app, assert) {
      app.hook.nav('orifice'); app.flush(5);
      assert.strictEqual(String(app.el('op_patm').value), '', 'blank by default');
      const r0 = app.win.calcOrificeSelect();
      assert.near(r0.Patm, 14.696, 1e-12, 'no setting: 14.696 as before');
      app.win.WTS_baseConditions.patm.set(13.1); app.flush(5);
      assert.near(app.win.calcOrificeSelect().Patm, 13.1, 1e-12, 'site setting adopted');
      app.el('op_patm').value = '12.5';
      assert.near(app.win.calcOrificeSelect().Patm, 12.5, 1e-12, 'a typed value wins');
      app.win.WTS_baseConditions.patm.set(null);
      const e = app.el('op_patm'), cat = (e.dataset && e.dataset.wtsUnitCat) || (e.getAttribute && e.getAttribute('data-wts-unit-cat'));
      assert.strictEqual(cat, 'pressureBase', 'tagged pressureBase (3 decimals in kPa(a))');
    },
  },
  {
    name: 'V5 M10 Pipe Service Life: clean-gas 321 ft/s flare segment gets the API RP 14E advisory (V_e = 100/√ρ_m) — "HIGH VELOCITY", not "OK"; a derating warning above 400 °F',
    wp: WP,
    run(app, assert) {
      const S = app.win.WTS_pipelife_segment;
      const IN = { material: 'A106B', nps_in: 4, schedule_in: '80', sand_rate_lbMMscf: 0, mixture_velocity_fps: 321.2, rho_m_lbft3: 0.204,
        design_pressure_psig: 285, design_temp_F: 100, gas_rate_MMscfd: 25 };
      const r = S(app.toWin(IN));
      const ve = 100 / Math.sqrt(0.204);                // hand: 221.4 ft/s
      assert.near(r.erosional_velocity_fps, ve, 1e-9); assert.near(r.erosional_ratio, 321.2 / ve, 1e-9);
      assert.strictEqual(r.velocity_advisory, true);
      assert.strictEqual(r.ok_to_operate, true, 'advisory only — no erosion life rests on it');
      assert.ok(r.warnings.some((w) => /API RP 14E/.test(w)), r.warnings.join(' | '));
      const slow = S(app.toWin(Object.assign({}, IN, { mixture_velocity_fps: 100 })));
      assert.strictEqual(slow.velocity_advisory, false);
      const hot = S(app.toWin(Object.assign({}, IN, { design_temp_F: 500 })));
      assert.ok(hot.warnings.some((w) => /no temperature derating/.test(w)), 'derating note');
      app.hook.nav('pipelife'); app.flush(10);
      const st = app.el('wts_pl_seg5_stat'), v = app.el('wts_pl_seg5_vel');
      assert.ok(Number(v.textContent) > 300 && st.textContent === 'HIGH VELOCITY', 'Separator → Flare Tip: ' + v.textContent + ' ft/s ' + st.textContent);
    },
  },
  {
    name: 'V5 M11 Liquid Line schematic: the RO label says P₂ ≤ 0.55·P₁ (choked), matching r_c·P1 = 0.551 (was "P₂ ≈ 0.5·P₁")',
    wp: WP,
    run(app, assert) {
      app.hook.nav('liquidline'); app.flush(10);
      const html = app.el('pgBody').innerHTML;
      assert.ok(/P₂ ≤ 0\.55·P₁ \(choked\)/.test(html), 'new label'); assert.ok(!/P₂ ≈ 0\.5·P₁/.test(html), 'old label gone');
    },
  },
  {
    name: 'V5 M12 Separator engine: L/D advisory outside 3–5 (horizontal) / 2–4 (vertical) — a 36 in × 2 ft horizontal vessel (L/D 0.67) warns; 36 in × 10 ft (3.33) does not',
    wp: WP,
    run(app, assert) {
      const C = app.win.WTS_separator.capacity;
      const IN = { orient: 'H', ID_in: 36, Len_ft: 10, NLL: 0.5, P_psig: 500, T_F: 100, gasSG: 0.75, Qg_MMscfd: 5, Qo_BPD: 3000, Qw_BPD: 157.9, API: 35, foam: 'low', zManual: 0.9 };
      const a = C(app.toWin(IN)), b = C(app.toWin(Object.assign({}, IN, { Len_ft: 2 })));
      assert.near(a.slenderness, 120 / 36, 1e-12); assert.ok(!a.warnings.some((w) => /L\/D/.test(w)), 'in range: no warning');
      assert.near(b.slenderness, 24 / 36, 1e-12); assert.ok(b.warnings.some((w) => /L\/D 0\.7 .*3–5/.test(w)), b.warnings.join(' | '));
      const v = C(app.toWin(Object.assign({}, IN, { orient: 'V', Len_ft: 15 })));      // 180/36 = 5 > 4
      assert.ok(v.warnings.some((w) => /L\/D 5\.0 .*2–4/.test(w)), 'vertical range');
      assert.strictEqual(b.V_allow, C(app.toWin(Object.assign({}, IN, { Len_ft: 2 }))).V_allow, 'capacity numbers unchanged by the advisory');
    },
  },
  {
    name: 'V5 M13 Completion Fluids in Metric: brine options show kg/L (3 decimals), not "ppg"; slurry message names 8.83 as water + 0.5',
    wp: WP,
    run(app, assert) {
      app.win.WTS_units.setSystem('metric'); app.flush(2);
      app.hook.nav('complfluids'); app.flush(10);
      const sel = app.el('cmf_a'), txt = Array.from(sel.options || []).map((o) => o.textContent).join(' | ');
      assert.ok(!/ppg/.test(txt), 'no ppg in Metric: ' + txt.slice(0, 160));
      assert.ok(/max \d\.\d{3} kg\/L/.test(txt), 'kg/L shown: ' + txt.slice(0, 120));
      app.win.WTS_units.setSystem('imperial'); app.flush(2);
      const txt2 = Array.from(app.el('cmf_a').options || []).map((o) => o.textContent).join(' | ');
      assert.ok(/ppg/.test(txt2), 'labels follow the switch back: ' + txt2.slice(0, 80));
      const c = app.win.WTS_cement_slurry(app.toWin({ dh: 8.5, od: 7, cid: 6.276, shoe: 10000, toc: 8000, track: 80, excess: 20, rho: 8.6, sgc: 3.14, sack: 94 }));
      assert.strictEqual(c.ok, false);
      assert.ok(c.errors.some((e) => /above 8\.83 ppg \(water \+ 0\.5 ppg\)/.test(e)), c.errors.join(' | '));
    },
  },
  {
    name: 'V5 M14 Indirect Heater (host patch C1): with liquid flowing the mixture J-T target (21.0 °C, gas + liquid energy balance, provisional) is shown beside the gas-only verdict (32.4 °C); no J-T rows at zero gas; SG > 1 warning',
    wp: WP, opts: { hostPatches: ['v5-calc'] },
    run(app, assert) {
      app.hook.nav('heater'); app.flush(5);
      const set = (id, v) => { app.el(id).value = String(v); };
      set('ih_qg', 10); set('ih_p', 1000); set('ih_pdn', 500);
      app.win.calcHeater();
      const jt = app.win.WTS_state.heater.jt, H = app.win.WTS_gaspvt_enthalpy, sg = 0.65, P1 = 1014.696, P2 = 514.696;
      // independent energy balance (hand loop, not the patch's function): n·h(P1,t1) + C·t1 = n·h(P2,t2) + C·t2
      const molS = 10e6 / (10.7316 * 519.67 / 14.696) * 453.59237 / 86400, C = 8.39535 * 2.716;
      const hm = (p, t) => H({ sg, p, t }).h_Jmol;
      const t2 = (t1) => { const h1 = hm(P1, t1); let lo = t1 - 100, hi = t1; for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2; if (molS * (hm(P2, m) - h1) + C * 1000 * (m - t1) / 1.8 > 0) hi = m; else lo = m; } return (lo + hi) / 2; };
      let lo = jt.targetF, hi = 200; for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (t2(m) < jt.targetF) lo = m; else hi = m; }
      assert.near((jt.tOutMinF - 32) / 1.8, 32.4, 0.05, 'gas-only target unchanged');
      assert.near((jt.mix.tOutMinF - 32) / 1.8, (hi - 32) / 1.8, 0.05, 'mixture target = hand energy balance ' + ((hi - 32) / 1.8).toFixed(2));
      assert.near((jt.mix.tOutMinF - 32) / 1.8, 21.0, 0.1, 'audit value 21.0 °C');
      assert.strictEqual(jt.mix.verified, false);
      assert.ok(/provisional, not verified against a published example/.test(app.el('ih_res').textContent));
      set('ih_qg', 0); app.win.calcHeater();
      assert.strictEqual(app.win.WTS_state.heater.jt, null, 'no J-T target without gas');
      assert.ok(/No gas through the coil/.test(app.el('ih_res').textContent) && !/✓ The outlet temperature keeps/.test(app.el('ih_res').textContent));
      set('ih_qg', 10); set('ih_gsg', 1.4); app.win.calcHeater();
      assert.ok(/caps it at 1\.0/.test(app.el('ih_res').textContent), 'SG note');
    },
  },
  {
    name: 'V5 M15 Separator Handling (host patch C2 / C3): downstream ≥ operating pressure is refused (was a silent 1 psi PCV ΔP); a failing retention never reads as the target (2.99 min, not "3 min < target 3 min")',
    wp: WP, opts: { hostPatches: ['v5-calc'] },
    run(app, assert) {
      app.hook.nav('sephand'); app.flush(5);
      app.el('sh_pd').value = '600'; app.win.calcSepHandling();
      assert.ok(/Downstream pressure must be below the operating pressure/.test(app.el('sh_res').textContent), app.el('sh_res').textContent.slice(0, 120));
      app.el('sh_pd').value = '100'; app.el('sh_len').value = '16.81'; app.win.calcSepHandling();
      const e = app.win.WTS_state.sephand, t = app.el('sh_res').textContent;
      assert.ok(e.retOil_min < 3 && e.retOil_min > 2.99, 'retention ' + e.retOil_min);
      assert.ok(!/3 min < target 3 min/.test(t) && /2\.99 min < target 3 min/.test(t), t.slice(0, 400));
    },
  },
  {
    name: 'V5 M16 AGA-3 (host patch C4): a low-flow case reports the true pipe Reynolds number (4·ṁ/(π·D·μ)) with a below-4,000 warning, the rate unchanged; μ > 1 cP refused, 5 cP warned',
    wp: WP, opts: { hostPatches: ['v5-calc'] },
    run(app, assert) {
      const A = app.win.WTS_aga3_compute;
      const IN = { D: 2.067, d: 0.5, hw: 0.5, Ps: 5, TfF: 60, SG: 0.65, co2: 0, h2s: 0, TbF: 60, Pb: 14.73, tap: 'flange' };
      const r = A(app.toWin(IN));
      assert.ok(r.ok, (r.errors || []).join(' | '));
      // hand: Re_D = 4·ṁ/(π·D·μ), ṁ = Qv/3600·ρb, ρb = Pb·28.9625·Gi/(Zb·10.7316·Tb), μ 0.012 cP = 0.012·6.7197e-4 lb/(ft·s)
      const rhoB = 14.73 * 28.9625 * r.Gi / (r.Zb * 10.7316 * 519.67), re = 4 * (r.Qv / 3600 * rhoB) / (Math.PI * 2.067 / 12 * 0.012 * 6.7197e-4);
      assert.near(r.ReD_raw, re, 2e-3 * re, 'true Re_D ' + re.toFixed(0));
      assert.ok(r.ReD_raw < 4000 && r.Re_D === 4000, 'Cd still at the 4,000 floor (numbers unchanged)');
      assert.ok(r.warnings.some((w) => /below 4,000/.test(w)), r.warnings.join(' | '));
      assert.strictEqual(A(app.toWin(Object.assign({}, IN, { mu: 1e12 }))).ok, false, 'μ 1e12 refused');
      const w5 = A(app.toWin(Object.assign({}, IN, { hw: 50, Ps: 500, mu: 0.5 })));
      assert.ok(w5.ok && w5.warnings.some((w) => /outside the usual 0\.005–0\.1 cP/.test(w)), 'μ range warning');
      const big = A(app.toWin(Object.assign({}, IN, { D: 4.026, d: 2, hw: 50, Ps: 500 })));
      assert.ok(!big.warnings.some((w) => /below 4,000|outside the usual/.test(w)), 'a normal case gets no new warning');
    },
  },
  {
    name: 'V5 M17 PRiSM rail: straight-line warnings reach the checks and an indicative line hides Δp_skin / FE / J (prism-15); a build-up from its pwf0 reference does not report a defaulted p_i (prism-19)',
    wp: WP,
    run(app, assert) {
      const w = app.win; app.hook.nav('prism'); app.flush(10); app.seedSample();
      w.PRiSM_setWell(app.toWin({ testType: 'buildup', pwf0: 3000 }), app.toWin({ source: 'user' }));
      w.PRiSM_pvt.provenance.p_res = 'default';
      assert.ok(w.PRiSM_getWell().defaulted.indexOf('pi') >= 0, 'p_i is defaulted in the well inputs');
      const i = w.PRiSM_railInfo(), txt = i.warnings.map((x) => x.text);
      assert.ok(!txt.some((t) => /Defaulted inputs: .*p_i|Defaulted inputs: .*Initial/.test(t)), 'no defaulted p_i on a build-up: ' + txt.join(' | '));
      assert.ok(txt.some((t) => /^Straight line: .*indicative only/.test(t)), 'semilog warning in the checks');
      assert.strictEqual(i.semilog.indicative, true);
      w.PRiSM_renderRail(); const hs = (app.el('prism_rail').innerHTML.split('prism_rail_semilog')[1] || '').split('prism-rail-sec')[0];
      assert.ok(/indicative/.test(hs) && !/rail-k">Δp_skin</.test(hs) && !/rail-k">FE</.test(hs) && !/rail-k">J</.test(hs), 'rail semilog block: ' + hs.slice(0, 300));
      // a drawdown still reports the defaulted p_i (it needs it)
      w.PRiSM_setWell(app.toWin({ testType: 'drawdown' }), app.toWin({ source: 'user' }));
      w.PRiSM_pvt.provenance.p_res = 'default';
      assert.ok(w.PRiSM_railInfo().warnings.some((x) => /Defaulted inputs/.test(x.text)), 'drawdown keeps the check');
    },
  },
  {
    name: 'V5 M18 PRiSM rail results: a held parameter by its label and unit, a distance not repeated (prism-16); radial composite "k inner" with k outer = k/M (prism-18)',
    wp: WP,
    run(app, assert) {
      const w = app.win; app.hook.nav('prism'); app.flush(10); app.seedSample();
      const fitOf = (o) => app.toWin(Object.assign({ source: 'regression', kind: 'pressure', converged: true, r2: 0.99, ci95: {} }, o));
      w.PRiSM_setLastFit(fitOf({ modelKey: 'radialComposite', params: { Cd: 100, S: 0, M: 0.913, F: 1, R: 50 }, phys: { k: 0.913, kh: 31.9, S: 0.2, C: 0.01 } }));
      w.PRiSM_renderRail(); let h = app.el('prism_rail').innerHTML;
      assert.ok(/k inner/.test(h), 'k inner label');
      assert.ok(/k outer/.test(h) && /k\/M, M = 0\.913/.test(h), 'k outer row');
      w.PRiSM_setLastFit(fitOf({ modelKey: 'linearBoundary', params: { Cd: 100, S: 0, dF: 1000 }, heldFixed: ['dF'], phys: { k: 10, kh: 350, S: 1, C: 0.01, dF: 1000, distances_ft: { dF: 354 } } }));
      w.PRiSM_renderRail(); h = app.el('prism_rail').innerHTML;
      assert.ok(!/>dF</.test(h), 'no raw key row: ' + (h.match(/dF[^<]{0,40}/g) || []).join(' | '));
      assert.strictEqual((h.match(/354/g) || []).length, 1, 'the distance shows once (in ft)');
    },
  },
  {
    name: 'V5 M19 Build-up: absolute results (p*, p_ext, pwf0, Pb, sandface pwf) carry pressureA (psia / kPa(a), not psi / kPa) while differences stay pressure (dfit_buildup-18)',
    wp: WP,
    run(app, assert) {
      const R = app.win.WTS_buildup.review, an = app.toWin(JSON.parse(JSON.stringify(BUS.FIX.analysis)));
      const ev = R.evidence(an), vals = ev && (ev.values || ev);
      const all = []; (function walk(o) { if (!o || typeof o !== 'object') return; if (typeof o.path === 'string' && 'cat' in o) all.push(o); Object.keys(o).forEach((k) => walk(o[k])); })(ev);
      const abs = all.filter((x) => /(\.pwf0|\.pStar|\.pExt|well\.Pb|pwfSand_(lo|hi))$/.test(x.path));
      const dif = all.filter((x) => /(pwf0SE|Ts_psi|rise_psi|dpSkin_psi|extraDrawdown_psi)$/.test(x.path));
      assert.ok(abs.length >= 3, 'absolute values found: ' + abs.length);
      abs.forEach((x) => assert.strictEqual(x.cat, 'pressureA', x.path));
      dif.forEach((x) => assert.strictEqual(x.cat, 'pressure', x.path + ' (a difference)'));
      const pw = abs.filter((x) => /\.pwf0$/.test(x.path))[0];
      assert.ok(/ psia$/.test(app.win.WTS_buildup.page.fmt(pw.v, pw.cat, 1)), 'page text says psia: ' + app.win.WTS_buildup.page.fmt(pw.v, pw.cat, 1));
    },
  },
  {
    name: 'V5 M20 Build-up settings: an out-of-range setting is still limited but no longer silent — the notice names it with its limits (rise threshold 0.145 psi → 0.5 psi used) (dfit_buildup-6)',
    wp: WP,
    run(app, assert) {
      app.hook.nav('buildup'); app.flush(10);
      const g0 = app.win.WTS_buildup.page.gather();
      assert.deepStrictEqual(Array.from(g0.notices || []), [], 'defaults: no notice');
      app.el('bu_d_rise').value = '0.145';
      const g = app.win.WTS_buildup.page.gather();
      assert.near(g.input.settings.detect.riseMin, 0.5, 1e-12, 'limited to 0.5 psi (as before)');
      assert.strictEqual(g.notices.length, 1, JSON.stringify(g.notices));
      assert.ok(/0\.145 psi is outside 0\.5–500 psi: 0\.5 psi is used/.test(g.notices[0]), g.notices[0]);
    },
  },
  {
    name: 'V5 M21 Build-up sign-off: a confirmed skin alert (delta at B6 on the fixture) needs the alert acknowledgement before sign-off (dfit_buildup-22)',
    wp: WP,
    run(app, assert) {
      app.hook.nav('buildup'); app.flush(10);
      const PG = app.win.WTS_buildup.page, R = app.win.WTS_buildup.review, st = PG.state();
      const an = app.toWin(JSON.parse(JSON.stringify(BUS.FIX.analysis)));
      assert.strictEqual(an.trend.alerts.delta.status, 'confirmed', 'fixture alert confirmed');
      st.analysis = an; st.review = R.run(an, null, { at: '2026-06-25T08:00:00Z' });
      assert.ok(R.canSign(st.review).ok, 'no open review finding: canSign alone would allow it');
      app.el('bu_so_name').value = 'Reviewer A'; app.el('bu_so_ok').checked = true; app.el('bu_so_sign').disabled = false;
      app.click('bu_so_sign'); app.flush(3);
      assert.ok(/Skin alert confirmed \(delta at B6\)/.test(app.el('bu_so_status').textContent), app.el('bu_so_status').textContent);
      assert.ok(!st.signoff, 'not signed');
    },
  },
  {
    name: 'V5 M22 accounts sign-up (B8, accounts-6): the optional profile is collapsed by default so consent and Create stay on the first screen; it still reaches the server when filled',
    wp: WP, opts: false,
    async run(app, assert, ctx) {
      const T = require('./_acct-app');
      const t = T.boot(ctx, {});
      try {
        const r = await t.signIn('new.person@company.example', { consent: false });
        assert(r.consentShown, 'the new-account step');
        const det = t.el('acct_su_det');
        assert.ok(det, 'the profile sits in a details element');
        assert.ok(!det.hasAttribute('open'), 'collapsed by default');
        assert.ok(t.el('acct_su_pf_fullName') && t.el('acct_consent_ok') && t.el('acct_create'), 'fields, consent and Create present');
      } finally { t.dispose(); }
    },
  },
  {
    name: 'V5 M23 host pages follow the site atmospheric pressure (host patch C5): AGA-3 at its 14.696 default adopts 12.2 psia and re-runs (Pf1 = Ps + 12.2), a typed 13.0 is kept, clearing the setting restores the default; Metric shows kPa(a)',
    wp: WP, opts: { hostPatches: ['v5-calc'] },
    run(app, assert) {
      const w = app.win, B = w.WTS_baseConditions.patm;
      app.hook.nav('aga3'); app.flush(5); w.calcAGA3();
      B.set(12.2); app.flush(2);
      assert.strictEqual(String(app.el('a_Patm').value), '12.2', 'field adopted the site value');
      const r = w.WTS_aga3_compute(app.toWin({ D: 4.026, d: 2, hw: 50, Ps: 500, TfF: 60, SG: 0.65, Patm: parseFloat(app.el('a_Patm').value) }));
      assert.near(r.Pf1, 512.2, 1e-9, 'Pf1 = Ps + site atmosphere');
      app.el('a_Patm').value = '13.0'; B.set(12.5); app.flush(2);
      assert.strictEqual(String(app.el('a_Patm').value), '13.0', 'a typed value wins');
      app.el('a_Patm').value = '12.5'; B.set(null); app.flush(2);
      assert.strictEqual(String(app.el('a_Patm').value), '14.696', 'cleared → the page default');
      // off-page change: adopt 12.2 on the page, leave, change the setting, come back → the field follows (it held an adopted value)
      B.set(12.2); app.flush(2); assert.strictEqual(String(app.el('a_Patm').value), '12.2');
      app.hook.nav('home'); app.flush(3); B.set(13.1); app.flush(2); app.hook.nav('aga3'); app.flush(5);
      assert.strictEqual(String(app.el('a_Patm').value), '13.1', 'follows a change made while away');
      app.hook.nav('home'); app.flush(3); B.set(null); app.flush(2); app.hook.nav('aga3'); app.flush(5);
      assert.strictEqual(String(app.el('a_Patm').value), '14.696', 'cleared while away → default');
      B.set(12.2); app.hook.nav('home'); app.flush(2); w.WTS_units.setSystem('metric'); app.hook.nav('aga3'); app.flush(5);
      assert.near(parseFloat(app.el('a_Patm').value), 12.2 * 6.89476, 0.06, 'Metric kPa(a): ' + app.el('a_Patm').value);
      w.WTS_units.setSystem('imperial'); B.set(null);
    },
  },
];
