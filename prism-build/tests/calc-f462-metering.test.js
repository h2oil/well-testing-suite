// Release 4.6.2 "Calculation and safety fixes", lane metering: AGA-3 differential / Z range guards
// (audit metering-03, -04), turbine meter API MPMS 5.3 back pressure (metering-02) and unit tagging /
// liquid density (metering-06), Dual Choke critical ratio and controlling choke (metering-05),
// Separator Rating Z from Gas PVT (process-02) and the Sampling & GOR QC gas meter type (metering-12).
// Every expected number is an independent hand calculation in this file.
'use strict';

const WP = 'F462';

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
function txt(app, id) { const e = app.el(id); return e ? String(e.textContent).replace(/\s+/g, ' ') : ''; }
function errText(app, resId) { return app.findAll('#' + resId + ' .val-error').map((e) => e.textContent).join(' | '); }
// Hand reference (4.8.1 review): two Gilbert (1954) chokes in series, P2 by bisection so both pass the same rate, each at its own
// upstream pressure (psig; ratios absolute); above 0.588 the rate × √((1 − r²)/(1 − 0.588²)) (the page's provisional extension).
function gilbertPair(P1, P3, s1, s2, glr, pa = 14.696) {
  const rc = 0.588, K = 435 * Math.pow(glr / 1000, 0.546);
  const q = (pu, pd, S) => { const r = pd / pu; const f = r <= rc ? 1 : r >= 1 ? 0 : Math.sqrt((1 - r * r) / (1 - rc * rc)); return (pu - pa) * Math.pow(S, 1.89) / K * f; };
  const P1a = P1 + pa, P3a = P3 + pa; let lo = P3a, hi = P1a;
  for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (q(P1a, m, s1) > q(m, P3a, s2)) lo = m; else hi = m; }
  const P2a = (lo + hi) / 2;
  return { P2: P2a - pa, Q: q(P1a, P2a, s1), r1: P2a / P1a, r2: P3a / P2a };
}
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

// Independent Dranchuk & Abou-Kassem (1975) Z with Sutton (1985) pseudo-criticals (sweet gas): Newton on ρr
// from the vapour side (ρr0 = 0.27·Ppr/Tpr).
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

module.exports = [
  // ── metering-03 ─────────────────────────────────────────────────────────
  {
    name: 'F462 AGA-3 (metering-03): x1 = hw/(27.707·Pf1) ≥ 1 is an error, not a rate; 0.2 < x1 < 1 shows a ⚠ line',
    wp: WP,
    run(app, assert) {
      const aga = app.win.WTS_aga3_compute;
      const B = { D: 4.026, d: 2, hw: 50, Ps: 500, TfF: 80, SG: 0.65, co2: 0.5, h2s: 0, n2: 1, TbF: 60, Pb: 14.696, tap: 'flange' };
      assert.near(aga(B).Qmscfd, 4122.54, 0.01, 'default rate unchanged');
      // 1000 inH2O on 0 psig: x1 = 1000/(27.707·14.696) = 2.456 → Pf2 = 14.696 − 36.09 psia < 0 (was 555.26 MSCFD)
      const r = aga(Object.assign({}, B, { hw: 1000, Ps: 0 }));
      assert.equal(r.ok, false);
      assert.includes(r.errors[0], '= 2.456 ≥ 1');
      assert.equal(aga(Object.assign({}, B, { Ps: -14 })).ok, false, '-14 psig, 50 inH2O: x1 2.59');
      // 300 inH2O on 0 psig: x1 = 300/(27.707·14.696) = 0.7368 → a rate with a ⚠ warning
      const w = aga(Object.assign({}, B, { hw: 300, Ps: 0 }));
      assert.equal(w.ok, true);
      assert.near(w.x1, 300 / (27.707 * 14.696), 1e-9);
      assert.includes(w.warnings[0], '⚠ x1 = 0.737');
      app.hook.nav('aga3');
      set(app, { a_dP: 300, a_Ps: 0 });
      app.win.calcAGA3();
      assert.includes(txt(app, 'a_res'), '⚠ x1 = 0.737');
      set(app, { a_dP: 1000 });
      app.win.calcAGA3();
      assert.includes(errText(app, 'a_res'), 'differential exceeds the static absolute pressure');
      assert.ok(!/Gas Rate/.test(txt(app, 'a_res')), 'no rate shown');
      clean(assert, app, 'aga3');
    },
  },
  {
    name: 'F462 Orifice Plate Selection: a high limit above the line pressure (x1 ≥ 1) reads "—", not an invented rate',
    wp: WP,
    run(app, assert) {
      // 0 psig, 0–1000 inH2O cell, window 20–80 %: hwHi 800 → x1 = 800/(27.707·14.696) = 1.96
      const r = app.win.WTS_orifice_compute({ q: 300, D: 4.026, Ps: 0, TfF: 80, SG: 0.65, co2: 0, n2: 0, h2s: 0, urv: 1000, lo: 20, hi: 80, des: 30 });
      assert.equal(r.ok, true, JSON.stringify(r.errors));
      assert.ok(r.table.length > 0 || r.candidates.length > 0, 'candidates listed');
      const list = r.candidates.length ? r.candidates : r.table;
      list.forEach((c) => assert.ok(!(isFinite(c.qHi)), 'qHi at x1 1.96 is not a number: ' + c.qHi));
      list.forEach((c) => assert.ok(isFinite(c.qLo) && c.qLo > 0, 'qLo at x1 0.49 is a rate'));
    },
  },
  {
    name: 'F462 Orifice and Oil & Gas pages: x1 ≥ 1 limits read "—" (no NaN); a high differential shows the ⚠ x1 line on Oil & Gas',
    wp: WP,
    run(app, assert) {
      app.hook.nav('orifice');
      set(app, { op_q: 300, op_P: 0, op_urv: 1000, op_lo: 20, op_hi: 80, op_des: 30 });
      app.win.calcOrificeSelect();
      assert.ok(String(app.el('op_res').textContent).length > 50, 'orifice result rendered');
      clean(assert, app, 'orifice x1 ≥ 1');
      // Oil & Gas: 300 inH2O at 0 psig → x1 = 300/(27.707·14.696) = 0.737 (was a bare rate); 1000 → error, no rate
      app.hook.nav('oilgas');
      set(app, { og_sp: 0, og_dp: 300 });
      app.win.calcOilGas();
      assert.includes(txt(app, 'og_res'), '⚠ x1 = 0.737');
      set(app, { og_dp: 1000 });
      app.win.calcOilGas();
      assert.includes(txt(app, 'og_res'), 'differential exceeds the static absolute pressure');
      assert.ok(!/Gas Rate/.test(txt(app, 'og_res')), 'no rate shown');
      clean(assert, app, 'oilgas x1');
    },
  },
  // ── metering-04 ─────────────────────────────────────────────────────────
  {
    name: 'F462 AGA-3 (metering-04): liquid-like DAK Z below Tpr 1 is refused unless a Z is typed; rich low-pressure gas meters with a note',
    wp: WP,
    run(app, assert) {
      const aga = app.win.WTS_aga3_compute;
      const B = { D: 4.026, d: 2, hw: 50, Ps: 500, TfF: 80, SG: 0.65, co2: 0.5, h2s: 0, TbF: 60, Pb: 14.696 };
      // −100 °F, 500 psig: Tpr 0.966, DAK Z 0.128 (ρr = 0.27·0.769/(0.128·0.966) = 1.68) — was 13,479 MSCFD with no note
      const c = aga(Object.assign({}, B, { TfF: -100 }));
      assert.equal(c.ok, false);
      assert.includes(c.errors[0], 'liquid-like');
      assert.equal(aga(Object.assign({}, B, { SG: 1.5, co2: 50, h2s: 30 })).ok, false, 'sour SG 1.5: Z 0.134');
      const ov = aga(Object.assign({}, B, { TfF: -100, Z: 0.5 }));
      assert.equal(ov.ok, true, 'a typed Z is used');
      assert.equal(ov.zSource, 'input');
      // SG 1.3 at 20 psig, 80 °F: Tpr 0.948 but ρr 0.016, Z 0.977 — a real gas, metered with a range note
      const g = aga(Object.assign({}, B, { SG: 1.3, co2: 0, Ps: 20 }));
      assert.equal(g.ok, true);
      assert.ok(g.Tpr < 1 && g.Z > 0.95, 'Tpr ' + g.Tpr + ' Z ' + g.Z);
      assert.ok(g.notes.some((n) => /below 1\.0, outside the DAK range/.test(n)), g.notes.join(' | '));
      // SG 0.8 (real), −25 °F, 600 psig: Standing Tpc = 168 + 325·0.8 − 12.5·0.64 ≈ 420 °R → Tpr ≈ 434.7/420 = 1.035 → "close to 1.0"
      const n2 = aga(Object.assign({}, B, { SG: 0.8, co2: 0, TfF: -25, Ps: 600 }));
      assert.equal(n2.ok, true);
      assert.ok(n2.Tpr >= 1 && n2.Tpr < 1.05, 'Tpr ' + n2.Tpr);
      assert.ok(n2.notes.some((n) => /close to 1\.0/.test(n)), n2.notes.join(' | '));
      app.hook.nav('aga3');
      set(app, { a_Tf: -100 });
      app.win.calcAGA3();
      assert.includes(errText(app, 'a_res'), 'liquid-like');
      clean(assert, app, 'aga3 Z');
    },
  },
  // ── metering-02 / metering-06 ──────────────────────────────────────────
  {
    name: 'F462 turbine meter (metering-02): API MPMS 5.3 minimum back pressure Pb = 2·ΔP + 1.25·Pe (psig) and its margin',
    wp: WP,
    run(app, assert) {
      app.hook.nav('turbmeter');
      // defaults: stabilised crude Pe 0.3 psia, ΔP blank = 5 psi → Pb = 10 + 0.375 = 10.375 psig; margin 500 − 10.375
      app.win.calcTurbMeter();
      assert.near(rv(app, 'tm_res', 'Minimum Back Pressure'), 10.4, 0.051);
      assert.near(rv(app, 'tm_res', 'Back Pressure Margin'), 489.6, 0.051);
      assert.includes(row(app, 'tm_res', 'Back Pressure Margin').v, 'OK');
      assert.includes(row(app, 'tm_res', 'Meter Pressure Drop').l, 'assumed');
      assert.includes(txt(app, 'tm_res'), 'Cavitation Margin514.4 psi OK', 'help example text');
      // audit case: live crude TVP 100 psia at a meter at 105 psig — 2·5 + 1.25·100 = 135 psig needed (old page: 19.7 psi OK)
      set(app, { tm_pv: 100, tm_p: 105 });
      app.win.calcTurbMeter();
      assert.near(rv(app, 'tm_res', 'Minimum Back Pressure'), 135, 0.051);
      assert.near(rv(app, 'tm_res', 'Back Pressure Margin'), -30, 0.051);
      assert.includes(row(app, 'tm_res', 'Back Pressure Margin').v, 'LOW');
      // a measured drop of 2 psi at 140 psig: Pb = 4 + 125 = 129 → +11.0 OK
      set(app, { tm_dp: 2, tm_p: 140 });
      app.win.calcTurbMeter();
      assert.near(rv(app, 'tm_res', 'Minimum Back Pressure'), 129, 0.051);
      assert.near(rv(app, 'tm_res', 'Back Pressure Margin'), 11, 0.051);
      assert.includes(row(app, 'tm_res', 'Meter Pressure Drop').l, 'entered');
      set(app, { tm_dp: -1 });
      app.win.calcTurbMeter();
      assert.includes(errText(app, 'tm_res'), 'Meter pressure drop');
      clean(assert, app, 'turbmeter MPMS');
    },
  },
  {
    name: 'F462 review: Metric messages — turbine meter limits and the assumed 5 psi drop in the active units; the AGA-3 x1 ≥ 1 hint names no imperial unit',
    wp: WP,
    run(app, assert) {
      app.win.WTS_units.setSystem('metric');
      app.hook.nav('turbmeter');
      set(app, { tm_liq: 'oil', tm_api: 35, tm_tf: 210, tm_mu: 5, tm_qmin: 500 * 0.158987, tm_qmax: 8000 * 0.158987, tm_p: 700, tm_pv: '', tm_dp: -1 });
      app.win.calcTurbMeter();
      const e = errText(app, 'tm_res');
      assert.includes(e, 'Temperature must be at most 200 °C');
      assert.includes(e, 'Meter pressure drop must be 0 kPa');
      assert.includes(e, 'assumed 34 kPa');
      assert.ok(!/392|psi/.test(e), 'no imperial limit in Metric: ' + e);
      set(app, { tm_tf: 40, tm_dp: '' });
      app.win.calcTurbMeter();
      assert.includes(txt(app, 'tm_res'), 'Meter pressure drop is the assumed 34 kPa');
      clean(assert, app, 'turbmeter metric messages');
      app.hook.nav('aga3');
      set(app, { a_Ps: 100, a_dP: 2500 });
      app.win.calcAGA3();
      const a = errText(app, 'a_res');
      assert.includes(a, 'differential exceeds the static absolute pressure');
      assert.ok(!/psig|inches of water/.test(a), 'unit-neutral hint: ' + a);
      app.win.WTS_units.setSystem('imperial');
      app.hook.nav('turbmeter');
      set(app, { tm_tf: 400, tm_dp: -1 });
      app.win.calcTurbMeter();
      assert.includes(errText(app, 'tm_res'), 'Temperature must be at most 392 °F');
      assert.includes(errText(app, 'tm_res'), 'Meter pressure drop must be 0 psi or more (or leave it blank for the assumed 5 psi)');
    },
  },
  {
    name: 'F462 turbine meter (metering-02): metric — Pb in kPa(g) from the same rule',
    wp: WP,
    run(app, assert) {
      app.win.WTS_units.setSystem('metric');
      app.hook.nav('turbmeter');
      set(app, { tm_liq: 'oil', tm_api: 35, tm_tf: 40, tm_mu: 5, tm_qmin: 500 * 0.158987, tm_qmax: 8000 * 0.158987,
        tm_p: 105 * 6.894757, tm_pv: 100 * 6.894757, tm_dp: 5 * 6.894757 });
      app.win.calcTurbMeter();
      assert.near(rv(app, 'tm_res', 'Minimum Back Pressure'), 135 * 6.894757, 0.6);
      assert.near(rv(app, 'tm_res', 'Back Pressure Margin'), -30 * 6.894757, 0.6);
      assert.includes(row(app, 'tm_res', 'Minimum Back Pressure').v, 'kPa');
      clean(assert, app, 'turbmeter metric');
    },
  },
  {
    name: 'F462 turbine meter (metering-06): °F tagged temperature, ft/s and lb/ft³ in Imperial, m/s and kg/m³ in Metric; Kell water, Table 6B diesel',
    wp: WP,
    run(app, assert) {
      app.hook.nav('turbmeter');
      assert.equal(app.el('tm_tf').getAttribute('data-wts-unit-cat'), 'temperature');
      // water at 176 °F = 80 °C: 971.8 kg/m³ (steam tables, 971.79) = 60.67 lb/ft³; old α form gave 955.5
      set(app, { tm_liq: 'water', tm_tf: 176, tm_mu: 1 });
      app.win.calcTurbMeter();
      assert.near(rv(app, 'tm_res', 'Density'), 971.79 / 16.0185, 0.006);
      assert.includes(row(app, 'tm_res', 'Velocity @ Q').v, 'ft/s');
      assert.includes(row(app, 'tm_res', 'Vapour Pressure').l, 'Antoine, water at 176 °F', 'basis temperature in the active units (was 80 °C in Imperial)');
      // diesel 830 kg/m³ at 60 °F, 104 °F: MPMS 11.1 (1980) 6B, α60 = 330.3010/830² = 4.7946e-4 /°F, Δt 44 °F
      const a = 330.3010 / (830 * 830), dt = 44, ctl = Math.exp(-a * dt * (1 + 0.8 * a * dt));
      set(app, { tm_liq: 'diesel', tm_tf: 104, tm_mu: 3 });
      app.win.calcTurbMeter();
      assert.near(830 * ctl, 812.38, 0.01, 'hand CTL');
      assert.near(rv(app, 'tm_res', 'Density'), 830 * ctl / 16.0185, 0.006);
      app.win.WTS_units.setSystem('metric');
      app.win.calcTurbMeter();
      assert.near(app.win.WTS_units.read ? Number(app.el('tm_tf').value) : 40, 40, 1e-6, '104 °F shows as 40 °C');
      assert.near(rv(app, 'tm_res', 'Density'), 830 * ctl, 0.06);
      assert.includes(row(app, 'tm_res', 'Density').v, 'kg/m³');
      assert.includes(row(app, 'tm_res', 'Velocity @ Q').v, 'm/s');
      assert.includes(row(app, 'tm_res', 'Cavitation Margin').v, 'kPa', 'the 3 psi floor converted too');
      clean(assert, app, 'turbmeter units');
    },
  },
  {
    name: 'F462 turbine meter (metering-06): a pre-4.6.2 record with tm_t in °C is carried over as °F once',
    wp: WP,
    run(app, assert) {
      app.storage.setItem('wts_page_turbmeter', JSON.stringify({ v: 1, t: 1, f: { tm_liq: 'oil', tm_t: '60', tm_api: '30' } }));
      app.hook.nav('turbmeter');
      app.flush(300);
      assert.near(parseFloat(app.el('tm_tf').value), 140, 1e-9, '60 °C → 140 °F');
      assert.equal(app.el('tm_api').value, '30');
      app.win.calcTurbMeter();
      assert.includes(row(app, 'tm_res', 'Density').l, '140 °F');
      clean(assert, app, 'turbmeter migration');
    },
  },
  {
    name: 'F462 turbine meter (metering-06): the pre-4.6.2 °C record also carries over in Metric (shows 60 °C, not 140)',
    wp: WP,
    run(app, assert) {
      app.win.WTS_units.setSystem('metric');
      app.storage.setItem('wts_page_turbmeter', JSON.stringify({ v: 1, t: 1, f: { tm_liq: 'oil', tm_t: '60', tm_api: '30' } }));
      app.hook.nav('turbmeter');
      app.flush(300);
      assert.near(parseFloat(app.el('tm_tf').value), 60, 1e-6, 'displayed in °C');
      app.win.calcTurbMeter();
      assert.includes(row(app, 'tm_res', 'Density').l, '60 °C');
      // API 30 at 60 °C: ρ = 141.5/161.5·999/(1 + 0.00069·(60 − 15.56)) = 849.2 kg/m³
      assert.near(rv(app, 'tm_res', 'Density'), 141.5 / 161.5 * 999 / (1 + 0.00069 * 44.44), 0.06);
      clean(assert, app, 'turbmeter migration metric');
    },
  },
  // ── metering-05 ─────────────────────────────────────────────────────────
  {
    name: 'F462 Dual Choke (metering-05): multiphase critical at P_down/P_up ≤ 0.588 (Gilbert), controlling choke named',
    wp: WP,
    run(app, assert) {
      app.hook.nav('choke');
      // equal 24/64 chokes: P2 so that both pass the same Gilbert rate (4.8.1 review; was the balance P2a² = (P1a² + P3a²)/2, r2 0.570).
      // P1 1500, P3 652.4 psig → P2 1,164.3 psig, r2 = P3a/P2a = 0.566
      set(app, { c_ft: 'multi', c_P1: 1500, c_P3: 652.4, c_s1: 24, c_s2: 24, c_cd1: 0.85, c_cd2: 0.85, c_GOR: 800, c_WC: 10 });
      app.win.calcChoke();
      const P1a = 1514.696, h1 = gilbertPair(1500, 652.4, 24, 24, 720), P2a = h1.P2 + 14.696, r2 = h1.r2;
      assert.near(r2, 0.566, 0.0005, 'hand ratio');
      assert.near(rv(app, 'c_res', 'Intermediate Pressure'), P2a - 14.696, 0.06);
      assert.includes(row(app, 'c_res', 'Choke 2 Critical?').v, 'YES', '0.566 ≤ 0.588 (was No against 0.546)');
      assert.includes(row(app, 'c_res', 'Choke 1 Critical?').v, 'No');
      assert.includes(row(app, 'c_res', 'Controlling Choke').v, 'Choke 2 (24/64") — critical');
      assert.includes(txt(app, 'c_res'), 'critical ratio 0.588');
      // both sub-critical: P3 900 psig → r1 0.826, r2 0.731 (hand pair)
      set(app, { c_P3: 900 });
      app.win.calcChoke();
      assert.includes(row(app, 'c_res', 'Controlling Choke').v, 'sub-critical');
      assert.includes(txt(app, 'c_res'), 'Neither choke is critical');
      // both critical: 17/64 then 24/64 to 0 psig. Hand pair: P2a = 796.4 psia (P2g = 1,500·(17/24)^1.89),
      // r1 = 0.526 and r2 = 0.0185 — choke 1 is critical, so it fixes the rate and controls (the lower-ratio rule said choke 2)
      set(app, { c_P3: 0, c_s1: 17, c_s2: 24 });
      app.win.calcChoke();
      const P2b = gilbertPair(1500, 0, 17, 24, 720).P2 + 14.696;
      assert.near(P2b - 14.696, 1500 * Math.pow(17 / 24, 1.89), 0.01, 'both critical: closed form');
      assert.near(rv(app, 'c_res', 'Intermediate Pressure'), P2b - 14.696, 0.06);
      assert.ok(P2b / P1a < 0.588 && 14.696 / P2b < P2b / P1a, 'both critical, r2 < r1');
      assert.includes(row(app, 'c_res', 'Choke 1 Critical?').v, 'YES');
      assert.includes(row(app, 'c_res', 'Choke 2 Critical?').v, 'YES');
      assert.includes(row(app, 'c_res', 'Controlling Choke').v, 'Choke 1 (17/64") — critical');
      // gas defaults (help example): P2 1,400.8 psig, 4,155.3 MSCF/D since 4.8.1 (DAK Z, audit health-11; Papay gave 1,400.7 /
      // 4,146.7 — the hand reference is in calc-f481-metering); choke 2 controls, critical
      set(app, { c_ft: 'gas', c_P3: 500, c_s1: 32, c_s2: 24 });
      app.win.calcChoke();
      assert.includes(txt(app, 'c_res'), 'Intermediate Pressure (P2)1,400.8 psig');
      assert.includes(txt(app, 'c_res'), 'Gas Rate4,155.3 MSCF/D');
      assert.includes(row(app, 'c_res', 'Controlling Choke').v, 'Choke 2 (24/64") — critical');
      clean(assert, app, 'choke');
    },
  },
  // ── process-02 ──────────────────────────────────────────────────────────
  {
    name: 'F462 Separator Rating (process-02): Z from Gas PVT (Sutton + DAK) at P and T, typed Z kept, Tpr < 1 asks for a Z',
    wp: WP,
    run(app, assert) {
      app.hook.nav('seprate');
      const rhoG = (P, sg, Z, TR) => P * sg * 28.97 / (Z * 10.7316 * TR);
      // defaults: SG 0.75, 514.7 psia, 100 °F → Z 0.911 (fixed 0.90 before: −1.2 %)
      app.win.calcSepRate();
      const z1 = dakSutton(0.75, 514.7, 100);
      assert.near(z1, 0.911, 0.0006, 'hand DAK');
      assert.near(num(row(app, 'sr_res', 'Gas Density').l), z1, 0.0006, 'Z shown in the label');
      // 4.8: the shared separator engine (WTS_separator; safety-f48 S9): knock-out K 0.30 (was 0.35), T + 459.67
      assert.near(rv(app, 'sr_res', 'Allowable Gas Velocity'), 0.30 * Math.sqrt((53.49 - rhoG(514.7, 0.75, z1, 559.67)) / rhoG(514.7, 0.75, z1, 559.67)), 0.006);
      // 1,440 psig, 60 °F → Z 0.693 (0.90 was +29.9 %): gas density 8.18 lb/ft³, not 6.29
      set(app, { sr_p: 1440, sr_t: 60 });
      app.win.calcSepRate();
      const z2 = dakSutton(0.75, 1454.7, 60);
      assert.near(z2, 0.693, 0.001, 'hand DAK');
      const r = rows(app, 'sr_res').find((x) => x.l.indexOf('Gas Density') !== -1);
      assert.near(num(r.v), rhoG(1454.7, 0.75, z2, 519.67), 0.002);
      assert.includes(r.l, 'Sutton + DAK');
      const vGas = 5e6 * (14.7 / 1454.7) * (519.67 / 519.67) * z2 / 86400 / (Math.PI * 9 / 4 * 0.5);   // NLL 50 %: half the bore
      assert.near(rv(app, 'sr_res', 'Actual Gas Velocity'), vGas, 0.006);
      // typed Z keeps the old basis
      set(app, { sr_z: 0.9 });
      app.win.calcSepRate();
      assert.near(rv(app, 'sr_res', 'Gas Density'), rhoG(1454.7, 0.75, 0.9, 519.67), 0.002);
      assert.includes(row(app, 'sr_res', 'Gas Density').l, 'entered');
      // SG 1.3 at 20 °F: below the pseudo-critical temperature — no silent fallback, ask for a Z
      set(app, { sr_z: '', sr_gsg: 1.3, sr_t: 20 });
      app.win.calcSepRate();
      assert.includes(errText(app, 'sr_res'), 'enter a Z-factor');
      set(app, { sr_z: 3 });
      app.win.calcSepRate();
      assert.includes(errText(app, 'sr_res'), 'Z-factor must be between');
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  // ── metering-12 ─────────────────────────────────────────────────────────
  {
    name: 'F462 Sampling & GOR QC (metering-12): gas meter type — differential (default), linear (Z ratio), mass (gravity ratio)',
    wp: WP,
    run(app, assert) {
      const F = app.win.WTS_sepqc_compute;
      const B = { psep: 500, tsep: 100, api: 40, sgField: 0.7, sgLab: 0.8, zField: 0.90, zLab: 0.85, qGas: 5000, qOil: 2000, oilBasis: 'sep', shrMethod: 'user', shrUser: 0.9 };
      assert.near(F(B).corr, Math.sqrt(0.7 / 0.8) * Math.sqrt(0.9 / 0.85), 1e-12, 'differential: √(SGf/SGl)·√(Zf/Zl)');
      // linear meter: standard volume = actual·(P/Pb)(Tb/T)/Z, so q_corr = q·Z_field/Z_lab (no gravity)
      assert.near(F(Object.assign({ meter: 'linear' }, B)).qGasCorr, 5000 * 0.90 / 0.85, 1e-9);
      // mass meter: standard volume = mass/ρ_std, ρ_std ∝ SG → q_corr = q·SG_field/SG_lab (no Z)
      assert.near(F(Object.assign({ meter: 'mass' }, B)).qGasCorr, 5000 * 0.7 / 0.8, 1e-9);
      app.hook.nav('sepqc');
      app.win.calcSepQC();
      assert.near(app.win.WTS_state.sepqc.qGasCorr, 4845.59, 0.01, 'default (differential) unchanged');
      const zF = app.win.WTS_state.sepqc.zField, zL = app.win.WTS_state.sepqc.zLab;
      set(app, { sq_mtype: 'linear' });
      app.win.calcSepQC();
      assert.near(app.win.WTS_state.sepqc.qGasCorr, 5000 * zF / zL, 1e-6);
      assert.includes(txt(app, 'sq_res'), 'Z ratio Z field / Z lab');
      set(app, { sq_mtype: 'mass', sq_sgl: 0.80 });
      app.win.calcSepQC();
      assert.near(app.win.WTS_state.sepqc.qGasCorr, 5000 * 0.70 / 0.80, 1e-6, 'mass: 4,375 Mscf/d');
      clean(assert, app, 'sepqc');
    },
  },
];
