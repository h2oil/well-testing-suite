// Release 4.8 "Engineering depth and polish", lane metering: local atmospheric pressure for gauge → absolute
// (audit metering-08: AGA-3, Orifice Plate Selection, Dual Choke, Turbine Meter), AGA-3 gas viscosity /
// isentropic exponent inputs and the factor table (metering-09), AGA-3 pseudo-critical option on the shared
// Gas PVT engine (health-05) and the MCF & Shrinkage Table 6A temperature correction (metering-11).
// Every expected number is an independent hand calculation in this file; the defaults must reproduce 4.7.
'use strict';

const WP = 'F48';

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
const B = { D: 4.026, d: 2, hw: 50, Ps: 500, TfF: 80, SG: 0.65, co2: 0.5, h2s: 0, n2: 1, TbF: 60, Pb: 14.696, tap: 'flange' };

// Independent Dranchuk & Abou-Kassem (1975) Z with Sutton (1985) pseudo-criticals (sweet gas, no impurities).
function dakSutton(sg, pPsia, tF) {
  const Tpc = 169.2 + 349.5 * sg - 74 * sg * sg, Ppc = 756.8 - 131 * sg - 3.6 * sg * sg;
  const T = (tF + 459.67) / Tpc, P = pPsia / Ppc;
  const A = [0, 0.3265, -1.0700, -0.5339, 0.01569, -0.05165, 0.5475, -0.7361, 0.1844, 0.1056, 0.6134, 0.7210];
  const c1 = A[1] + A[2] / T + A[3] / T ** 3 + A[4] / T ** 4 + A[5] / T ** 5, c2 = A[6] + A[7] / T + A[8] / T ** 2, c3 = A[9] * (A[7] / T + A[8] / T ** 2);
  const f = (r) => 1 + c1 * r + c2 * r * r - c3 * r ** 5 + A[10] * (1 + A[11] * r * r) * (r * r / T ** 3) * Math.exp(-A[11] * r * r) - 0.27 * P / (r * T);
  let r = 0.27 * P / T;
  for (let i = 0; i < 60; i++) { const h = 1e-7 * Math.max(r, 1e-6), d = (f(r + h) - f(r - h)) / (2 * h), s = f(r) / d; r -= s; if (Math.abs(s) < 1e-14) break; }
  return 0.27 * P / (r * T);
}
// API MPMS 11.1 (1980) Table 6A crude CTL: ρ60 = 141.5·999.012/(API + 131.5), α = 341.0957/ρ60², ΔT = T − 60 °F.
function ctl6A(api, tF) { const rho = 141.5 * 999.012 / (api + 131.5), a = 341.0957 / (rho * rho), dt = tF - 60; return Math.exp(-a * dt * (1 + 0.8 * a * dt)); }

module.exports = [
  {
    name: 'F48 AGA-3 engine (metering-08 / -09 / health-05): defaults unchanged; Patm, k, μ and the factor form',
    wp: WP,
    run(app, assert) {
      const aga = app.win.WTS_aga3_compute;
      const r0 = aga(B);
      assert.near(r0.Qmscfd, 4122.54, 0.01, 'default rate = 4.7 (help example)');
      assert.equal(r0.Patm, 14.696); assert.equal(r0.k, 1.3); assert.equal(r0.pc, 'standing');
      // explicit defaults are bit-identical to omitted ones
      const r0e = aga(Object.assign({}, B, { Patm: 14.696, k: 1.3, mu: 0.012, pc: 'standing' }));
      assert.equal(r0e.Qv, r0.Qv, 'explicit defaults identical');
      // factor form, hand: β = 2/4.026 = 0.496771, Ev = 1/√(1 − β⁴) = 1.031916, Fn = 338.178·Ev·4 = 1395.885
      const beta = 2 / 4.026, Ev = 1 / Math.sqrt(1 - beta ** 4);
      assert.near(r0.Fn, 338.178 * Ev * 4, 1e-9, 'Fn = 338.178·Ev·d²');
      assert.near(r0.Fn, 1395.885, 0.001);
      assert.equal(r0.FcFsl, r0.Cd);
      assert.near(r0.sqrtHwPf1, Math.sqrt(50 * 514.696), 1e-9, '√(hw·Pf1)');
      const prod = r0.Fn * r0.FcFsl * r0.Y1 * r0.Fpb * r0.Ftb * r0.Ftf * r0.Fgr * r0.Fpv * r0.sqrtHwPf1;
      assert.near(prod / r0.Qv, 1, 1e-12, 'product of the factor column = Qv');
      // Patm: 50 psig at 5,000 ft (12.2 psia) → Pf1 = 62.2 psia (was always 64.696)
      const lo = Object.assign({}, B, { Ps: 50, hw: 10 });
      const ra = aga(lo), rb = aga(Object.assign({}, lo, { Patm: 12.2 }));
      assert.near(ra.Pf1, 64.696, 1e-12); assert.near(rb.Pf1, 62.2, 1e-12, 'Pf1 = Ps + Patm');
      // the same absolute pressure entered either way gives the same rate
      const rc = aga(Object.assign({}, lo, { Ps: 50 - (14.696 - 12.2) }));
      assert.near(rb.Qv / rc.Qv, 1, 1e-12, 'Patm 12.2 at 50 psig = Patm 14.696 at 47.504 psig');
      // hand: rate ∝ √Pf1 · Fpv · Y1 (Cd moves < 0.01 % with Re): √(62.2/64.696) = 0.98052
      const hand = Math.sqrt(62.2 / 64.696) * (rb.Fpv / ra.Fpv) * (rb.Y1 / ra.Y1);
      assert.near(rb.Qv / ra.Qv, hand, 2e-4, 'rate ratio vs √Pf1·Fpv·Y1');
      assert.ok(rb.Qv / ra.Qv < 0.981 && rb.Qv / ra.Qv > 0.979, 'about −2 % at 5,000 ft (audit: +2 % high before)');
      assert.ok(!aga(Object.assign({}, B, { Patm: 30 })).ok, 'Patm 30 psia refused');
      // k: Y1 = 1 − (0.41 + 0.35·β⁴)·x1/k, x1 = 50/(27.707·514.696)
      const x1 = 50 / (27.707 * 514.696), rk = aga(Object.assign({}, B, { k: 1.25 }));
      assert.near(rk.Y1, 1 - (0.41 + 0.35 * beta ** 4) * x1 / 1.25, 1e-12, 'Y1 with k = 1.25');
      assert.ok(!aga(Object.assign({}, B, { k: 1 })).ok, 'k = 1 refused');
      // μ: doubling μ halves the Reynolds number (to the Cd iteration) and moves Cd up slightly
      const rm = aga(Object.assign({}, B, { mu: 0.024 }));
      assert.near(rm.Re_D / r0.Re_D, 0.5 * rm.Qv / r0.Qv, 1e-9, 'Re ∝ Q/μ');
      assert.ok(rm.Cd > r0.Cd && rm.Cd - r0.Cd < 1e-3, 'Cd rises a little at lower Re (0.60310 → 0.60362, rate +0.09 %)');
      assert.ok(!aga(Object.assign({}, B, { mu: -1 })).ok, 'negative μ refused');
    }
  },
  {
    name: 'F48 AGA-3 pseudo-criticals (health-05): Sutton option on WTS_gaspvt_z for Zf and Zb; Standing stays the default',
    wp: WP,
    run(app, assert) {
      const aga = app.win.WTS_aga3_compute;
      // rich sweet gas, ideal gravity 0.8, 1,500 psig, 80 °F (audit: Standing 0.6371, Sutton 0.6931)
      const g = { D: 4.026, d: 2, hw: 50, Ps: 1500, TfF: 80, SG: 0.8, sgBasis: 'ideal', co2: 0, h2s: 0, n2: 0, TbF: 60, Pb: 14.696, tap: 'flange' };
      const st = aga(g), su = aga(Object.assign({}, g, { pc: 'sutton' }));
      assert.ok(st.ok && su.ok);
      assert.near(st.Z, 0.6371, 0.0005, 'Standing (default) Z unchanged');
      const zf = dakSutton(0.8, 1514.696, 80), zb = dakSutton(0.8, 14.696, 60);
      assert.near(su.Z, zf, 2e-6, 'Sutton Zf = independent DAK on Sutton');
      assert.near(su.Z, 0.6931, 0.0005);
      assert.near(su.Zb, zb, 2e-6, 'Sutton Zb at the base');
      assert.equal(su.pc, 'sutton');
      // hand: Fpv ratio √((Zb_su/Zf_su)/(Zb_st/Zf_st)); Cd moves < 0.02 % (Re)
      const hand = Math.sqrt((zb / zf) / (st.Zb / st.Z));
      assert.near(su.Qv / st.Qv, hand, 3e-4, 'rate ratio = Fpv ratio');
      assert.ok(su.Qv / st.Qv < 0.965, 'rich gas: Sutton reads about 4 % lower');
      // real gravity: Gi from the Sutton base Z (Gi = Gr·Zb/0.99959)
      const sr = aga(Object.assign({}, g, { sgBasis: 'real', pc: 'sutton' }));
      assert.near(sr.Gi, 0.8 * sr.Zb / 0.99959, 1e-12, 'Gi = Gr·Zb/Zb_air on the Sutton Zb');
      // Gas PVT refuses Tpr < 1: passed through as an error
      const cold = aga(Object.assign({}, g, { pc: 'sutton', TfF: -100, SG: 1.2 }));
      assert.ok(!cold.ok && /Sutton/.test(cold.errors.join(' ')), 'Tpr < 1 refused with the Gas PVT reason');
      // the page: selector, Z source text and the rich-gas note on Standing
      app.hook.nav('aga3');
      set(app, { a_SG: '0.8', a_sgb: 'ideal', a_Ps: '1500', a_CO2: '0', a_N2: '0' });
      app.win.calcAGA3();
      assert.ok(/Rich gas \(ideal gravity 0\.8 > 0\.75\).*rate -4\.08 %/.test(app.el('a_notes').textContent), 'rich-gas note on Standing');
      set(app, { a_pc: 'sutton' });
      app.win.calcAGA3();
      assert.ok(/Sutton/.test(row(app, 'a_res', 'Z Source').v));
      assert.near(rv(app, 'a_res', 'Z-Factor'), zf, 0.00006);
      assert.ok(!/Rich gas/.test(app.el('a_notes').textContent), 'no note once Sutton is chosen');
      clean(assert, app, 'aga3 sutton');
    }
  },
  {
    name: 'F48 AGA-3 page (metering-08 / -09): atmosphere, μ, k inputs, Pf1 row and a factor table whose product is the rate',
    wp: WP,
    run(app, assert) {
      app.hook.nav('aga3');
      ['a_Patm', 'a_mu', 'a_k', 'a_pc'].forEach((id) => assert.ok(app.el(id), '#' + id + ' on the page'));
      app.win.calcAGA3();
      assert.near(rv(app, 'a_res', 'Gas Rate (MSCF/D)'), 4122.54, 0.006, 'defaults unchanged');
      assert.near(rv(app, 'a_res', 'Static Pressure, absolute Pf1'), 514.696, 0.0006);
      const cells = app.findAll('#a_fac tbody tr').map((tr) => Array.from(tr.querySelectorAll('td')).map((td) => String(td.textContent).trim()));
      assert.equal(cells.length, 10, 'ten factor rows');
      const v = cells.map((c) => num(c[1]));
      const prod = v.slice(0, 9).reduce((a, b) => a * b, 1);
      assert.near(prod / v[9], 1, 2e-5, 'product of the shown factors = the shown Qv (display rounding)');
      assert.near(v[9], 4122.54 * 1000 / 24, 0.25, 'Qv SCF/hr (MSCF/D 2 dp)');
      // 5,000 ft site, 50 psig, 10 inH2O: rate ratio vs √Pf1 hand
      set(app, { a_Ps: '50', a_dP: '10' });
      app.win.calcAGA3();
      const q0 = rv(app, 'a_res', 'Gas Rate (MSCF/D)');
      set(app, { a_Patm: '12.2' });
      app.win.calcAGA3();
      assert.near(rv(app, 'a_res', 'Static Pressure, absolute Pf1'), 62.2, 0.0006);
      const q1 = rv(app, 'a_res', 'Gas Rate (MSCF/D)');
      assert.ok(q1 / q0 > 0.979 && q1 / q0 < 0.981, 'about −2 %: ' + q1 + ' / ' + q0);
      set(app, { a_Patm: '25' });
      app.win.calcAGA3();
      assert.ok(/Local Atmospheric Pressure must be at most/.test(app.el('a_res').textContent), 'range check');
      set(app, { a_Patm: '14.696', a_k: '1.25', a_mu: '0.02' });
      app.win.calcAGA3();
      assert.ok(/k = 1\.25\)/.test(app.el('a_fac').textContent), 'k shown with Y1');
      clean(assert, app, 'aga3 page');
      // metric: the atmosphere is tagged absolute and round-trips exactly
      app.win.WTS_units.setSystem('metric');
      app.hook.nav('home'); app.hook.nav('aga3');
      assert.equal(app.el('a_Patm').getAttribute('data-wts-unit-cat'), 'pressureA');
      assert.equal(app.el('a_mu').getAttribute('data-wts-unit-cat'), 'viscosity');
      app.win.WTS_units.setSystem('imperial');
    }
  },
  {
    name: 'F48 local atmosphere on Orifice Plate Selection, Dual Choke and Turbine Meter (metering-08); blank / default = 4.7',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      // Orifice Plate Selection: Patm reaches the AGA-3 engine; DP → q round trip at that atmosphere
      const o0 = W.WTS_orifice_compute({ q: 5000, D: 4.026, Ps: 50, TfF: 80, SG: 0.65, co2: 0.5, n2: 1, h2s: 0, urv: 200 });
      const o1 = W.WTS_orifice_compute({ q: 5000, D: 4.026, Ps: 50, TfF: 80, SG: 0.65, co2: 0.5, n2: 1, h2s: 0, urv: 200, Patm: 12.2 });
      assert.near(o0.Pf1, 64.696, 1e-12); assert.near(o1.Pf1, 62.2, 1e-12, 'orifice Pf1 = Ps + Patm');
      const back = W.WTS_aga3_compute({ D: 4.026, d: o1.chosen.d, hw: o1.chosen.hw, Ps: 50, Patm: 12.2, TfF: 80, SG: 0.65, co2: 0.5, n2: 1 });
      assert.near(back.Qmscfd, 5000, 1e-6, 'DP → q at 12.2 psia');
      assert.ok(o1.chosen.hw > o0.chosen.hw, 'lower density needs a larger differential for the same bore: ' + o1.chosen.hw + ' > ' + o0.chosen.hw);
      app.hook.nav('orifice');
      assert.ok(app.el('op_patm'), '#op_patm on the page');
      // Dual Choke: gas, P1 1,500 / P3 500 psig; Patm 12.2 → P1a 1,512.2. The same absolute pair entered with
      // the default atmosphere gives the same rate and the same absolute P2.
      app.hook.nav('choke');
      W.calcChoke();
      const q0 = rv(app, 'c_res', 'Gas Rate');
      set(app, { c_patm: '12.2' });
      W.calcChoke();
      const q1 = rv(app, 'c_res', 'Gas Rate'), p2a = rv(app, 'c_res', 'Intermediate Pressure');
      set(app, { c_patm: '14.696', c_P1: String(1500 - 2.496), c_P3: String(500 - 2.496) });
      W.calcChoke();
      assert.near(rv(app, 'c_res', 'Gas Rate'), q1, 0.051, 'rate depends on absolute pressures only');
      assert.near(rv(app, 'c_res', 'Intermediate Pressure') + 2.496, p2a, 0.11, 'P2 gauge shifts by the atmosphere difference');
      assert.ok(q1 < q0, 'lower absolute upstream pressure → lower critical gas rate (4,155.3 → 4,148.1 MSCF/D with the DAK Z of 4.8.1)');
      // hand: total ratio (abs) = (500 + Patm)/(1500 + Patm): 514.696/1514.696 = 0.3398 → 512.2/1512.2 = 0.3387
      set(app, { c_patm: '12.2', c_P1: '1500', c_P3: '500' });
      W.calcChoke();
      assert.near(rv(app, 'c_res', 'Total Pressure Ratio (abs)'), 512.2 / 1512.2, 0.0006);
      // Turbine: cavitation margin = P + Patm − Pv = 500 + 12.2 − 0.3 = 511.9 psi (was 514.4 at the fixed 14.7)
      app.hook.nav('turbmeter');
      W.calcTurbMeter();
      assert.near(rv(app, 'tm_res', 'Cavitation Margin'), 500 + 14.7 - 0.3, 0.051, 'default 14.7 as before');
      set(app, { tm_patm: '12.2' });
      W.calcTurbMeter();
      assert.near(rv(app, 'tm_res', 'Cavitation Margin'), 511.9, 0.051);
      clean(assert, app, 'turbine');
    }
  },
  {
    name: 'F48 MCF & Shrinkage (metering-11): volume labels; optional Table 6A CTL puts MCF on a 60 °F basis; blank = 4.7',
    wp: WP,
    run(app, assert) {
      app.hook.nav('mcfshr');
      ['ms_si', 'ms_sf', 'ms_ss'].forEach((id) => {
        const l = app.el(id).closest('.fg-item').querySelector('label').textContent;
        assert.ok(/Volume/.test(l) && !/Level/.test(l), '#' + id + ' label says volume: ' + l);
      });
      set(app, { ms_tf: '1009.5' });
      app.win.calcMCFShr();
      assert.near(rv(app, 'ms_res', 'MCF'), 10 / 9.5, 5e-7, 'help example MCF 1.052632 unchanged');
      assert.near(rv(app, 'ms_res', 'Shrinkage %'), 15, 1e-9);
      // meter 1,000 → 1,010 bbl at 100 °F, tank 50 → 60 bbl at 80 °F, 35 API
      set(app, { ms_tf: '1010', ms_api: '35', ms_tm: '100', ms_tt: '80' });
      app.win.calcMCFShr();
      const cm = ctl6A(35, 100), ct = ctl6A(35, 80);
      assert.near(cm, 0.9810, 5e-5, 'Table 6A 35 API / 100 °F (printed 0.9810)');
      assert.near(rv(app, 'ms_res', 'CTL at the Meter'), cm, 6e-6);
      assert.near(rv(app, 'ms_res', 'CTL at the Tank'), ct, 6e-6);
      const mcf = (10 * ct) / (10 * cm);
      assert.near(rv(app, 'ms_res', 'MCF'), mcf, 6e-7, 'MCF = (ΔV_tank·CTL_tank)/(ΔV_meter·CTL_meter)');
      assert.ok(mcf > 1.0095 && mcf < 1.0100, '20 °F on 35 API ≈ +0.97 %: ' + mcf);
      assert.near(rv(app, 'ms_res', 'Shrinkage %'), 15, 1e-9, 'shrinkage at one tank temperature (CTL cancels)');
      // metric: the 60 °F basis is shown in °C
      app.win.WTS_units.setSystem('metric');
      app.hook.nav('home'); app.hook.nav('mcfshr');
      app.win.calcMCFShr();
      assert.ok(/at 15\.56 °C/.test(app.el('ms_res').textContent) && !/°F/.test(app.el('ms_res').textContent), 'metric basis text');
      assert.near(rv(app, 'ms_res', 'MCF'), mcf, 2e-6, 'same MCF in metric');
      app.win.WTS_units.setSystem('imperial');
      app.hook.nav('home'); app.hook.nav('mcfshr');
      set(app, { ms_tt: '' });
      app.win.calcMCFShr();
      assert.ok(/leave all three blank/.test(app.el('ms_res').textContent), 'partial entry refused');
      clean(assert, app, 'mcfshr');
    }
  },
];
