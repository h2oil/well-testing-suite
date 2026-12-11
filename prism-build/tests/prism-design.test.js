// Release 5.0 lane L3 — PRiSM test programme designer (docs/V5-PLAN.md §3.3, §4.3; frozen fixture tests/_v5-l3-shapes.js).
//
//   PD1  L3-RINV-1 / L3-RINV-2 (hand values) through PRiSM_design.rinv / tRinv = PRiSM_convert.rinv; the plan's rinv objective time
//   PD2  L3-DPRES-1 (hand values); the plan's dpResolve limit on a single drawdown = m / (ln 10 · threshold) (closed form)
//   PD3  PLAN shape (PLAN_FIELDS), verified:false everywhere, the r_inv label; forward runs against the model's own analytic
//        derivative (pdPrime) at the reported radial / storage times; a period meets an objective only when its time ≤ the duration
//   PD4  L3-SWEEP-1: a seed gives bit-identical plans, P10 ≤ P50 ≤ P90, another seed differs, n capped at 64
//   PD5  the Job: every slice ≤ the budget, result = plan(spec) exactly; through PRiSM_autoInterp.drive with no timer left; cancel
//   PD6  L3-FLARE-1: 12 h at 5,000 Mscf/d = 2,500 Mscf; CO2e = WTS_flareghg_compute on the same input (identity), also in the plan
//   PD7  gauge advice (39-prism-fieldtools): RANGE / TEMP / MEMORY / BATTERY / RESOLUTION by hand; RESOLUTION = PRiSM_gaugeSamplingLimit;
//        a 4.8 gauge record keeps its exact shape (no new keys when the new fields are not given)
//   PD8  refusals (rate model, no k, a first shut-in, bad sweep) and the well is never written (no prism:well-changed, PRiSM_pvt unchanged)
//   PD9  Tools drawer entry (fixture REGISTRATION string), render writes no storage and starts no timer; Run → #prism_dz_res, footer
//        #prism_dz_foot (5.5 R55-C4), Keep → PRiSM_state.design → the report section 'design'
//   PD10 shortcuts off by default, verified:false when on; methods-register entries queued; PRiSM_MODELS count unchanged (46)
'use strict';

const path = require('path');
const F = require('./_v5-l3-shapes.js');

const WP = 'V5-L3';
const plain = (x) => JSON.parse(JSON.stringify(x));
const near = (a, b, tol) => Math.abs(a - b) <= tol;
const CASE = (id) => F.DESIGN_CASES.filter((c) => c.id === id)[0];
const WELL = { fluid: 'oil', q: 1000, B: 1.2, mu: 1, ct: 1e-5, h: 50, phi: 0.2, rw: 0.354, pi: 4000, T_F: 200 };
const SPEC = (extra) => Object.assign({
  model: 'homogeneous', well: WELL, params: { k: 10, S: 2, C: 0.01 },
  schedule: [{ kind: 'flow', dur_h: 24, q: 1000 }, { kind: 'shutin', dur_h: 48 }],
  objectives: [{ kind: 'wbsEnd' }, { kind: 'radial' }, { kind: 'rinv', target_ft: 500 }, { kind: 'dpResolve', resolution_psi: 0.01 }],
}, extra || {});
function storageSnapshot(app) {
  const o = app.storage.__snapshot();
  return JSON.stringify(Object.keys(o).sort().map((k) => [k, o[k]]));
}

module.exports = [
  {
    name: 'PD1 L3-RINV-1 / -2: r_inv = √(k·t/(948·φ·μ·ct)) = 229.658 ft and t(500 ft) = 47.4 h; = PRiSM_convert.rinv; the plan objective time',
    wp: WP,
    run(app, assert) {
      const Z = app.win.PRiSM_design;
      const c1 = CASE('L3-RINV-1'), c2 = CASE('L3-RINV-2');
      const r = Z.rinv(app.toWin(c1.input));
      assert.ok(r.ok, 'rinv ok');
      assert.ok(near(r.rinv_ft, c1.expected.rinv_ft, c1.tol), 'L3-RINV-1 ' + r.rinv_ft);
      assert.strictEqual(r.rinv_ft, app.win.PRiSM_convert.rinv({ k: 10, t: 10, phi: 0.2, mu: 1, ct: 1e-5 }), 'the existing PRiSM form');
      assert.strictEqual(r.label, F.PLAN_FIELDS.label, 'label');
      const t = Z.tRinv(app.toWin(c2.input));
      assert.ok(t.ok && near(t.t_h, c2.expected.t_h, c2.tol), 'L3-RINV-2 ' + t.t_h);
      assert.ok(!Z.rinv({ k: 10 }).ok && !Z.tRinv({ k: 0, target_ft: 1, phi: 0.2, mu: 1, ct: 1e-5 }).ok, 'refusals');
      const p = Z.plan(app.toWin(SPEC({ sweep: null })));
      const o = p.objectives.filter((x) => x.kind === 'rinv')[0];
      assert.ok(o && near(o.t_h, 47.4, 1e-9) && o.met === true && o.target_ft === 500, 'plan rinv objective: ' + JSON.stringify(plain(o)));
      assert.ok(near(p.periods[1].rinv_ft, Math.sqrt(10 * 48 / (948 * 0.2 * 1 * 1e-5)), 1e-9), 'r_inv at the end of the shut-in');
      assert.ok(near(p.periods[0].t_rinv_h, 47.4, 1e-9), 'time to the target');
    },
  },
  {
    name: 'PD2 L3-DPRES-1: m = 390.24 psi/cycle, dp/dt = 3.5755 psi/h at 47.4 h, resolvable at 0.01 psi; the plan limit = m/(ln10·threshold)',
    wp: WP,
    run(app, assert) {
      const Z = app.win.PRiSM_design, c = CASE('L3-DPRES-1');
      const r = Z.dpResolve(app.toWin(c.input));
      assert.ok(r.ok, 'ok');
      assert.ok(near(r.m_psi_cycle, c.expected.m_psi_cycle, c.tol), 'm ' + r.m_psi_cycle);
      assert.ok(near(r.dpdt_psi_h, c.expected.dpdt_psi_h, c.tol), 'dp/dt ' + r.dpdt_psi_h);
      assert.strictEqual(r.resolvable, c.expected.resolvable, 'resolvable');
      assert.strictEqual(r.verified, false);
      // ASSUMED threshold 10 × (0.01 psi per 1 h) = 0.1 psi/h → resolvable until 390.24 / (ln10 · 0.1) h on a single drawdown
      assert.ok(near(r.threshold_psi_h, 0.1, 1e-15), 'threshold');
      const tl = 390.24 / (Math.log(10) * 0.1);
      const p = Z.plan(app.toWin(SPEC({ schedule: [{ kind: 'flow', dur_h: 300, q: 1000 }], params: { k: 10, S: 0, C: 0.01 }, objectives: [{ kind: 'dpResolve', resolution_psi: 0.01 }] })));
      const o = p.objectives[0];
      assert.ok(near(o.t_h / tl, 1, 1e-9), 'plan limit ' + o.t_h + ' vs ' + tl);
      assert.ok(o.met === true && near(o.m_psi_cycle, 390.24, 1e-9), 'met (300 h < limit)');
      // with drift 1 psi/day the threshold is 10·(0.01 + 1/24) psi/h
      const r2 = Z.dpResolve(app.toWin(Object.assign({}, c.input, { drift_psi_per_day: 1 })));
      assert.ok(near(r2.threshold_psi_h, 10 * (0.01 + 1 / 24), 1e-12) && r2.resolvable === true, 'drift threshold');
    },
  },
  {
    name: 'PD3 PLAN shape, verified:false everywhere, label; forward-run times against the model\'s analytic derivative; objectivesMet ≤ duration',
    wp: WP,
    run(app, assert) {
      const W = app.win, Z = W.PRiSM_design;
      const spec = SPEC({ schedule: [{ kind: 'flow', dur_h: 200, q: 1000 }], objectives: [{ kind: 'wbsEnd' }, { kind: 'radial' }] });
      const p = Z.plan(app.toWin(spec));
      assert.ok(p.ok, JSON.stringify(plain(p.errors)));
      Object.keys(F.PLAN_FIELDS).forEach((k) => assert.ok(k in p, 'PLAN field ' + k));
      assert.strictEqual(p.label, 'r_inv is an estimate, not a hard limit');
      assert.strictEqual(p.verified, false);
      ['kind', 'dur_h', 'objectivesMet', 't_rinv_h', 'rinv_ft'].forEach((k) => assert.ok(k in p.periods[0], 'period field ' + k));
      p.objectives.forEach((o) => {
        ['kind', 't_h', 'met', 'P10_h', 'P50_h', 'P90_h', 'method', 'verified'].forEach((k) => assert.ok(k in o, 'objective field ' + k));
        assert.strictEqual(o.verified, false, o.kind + ' verified:false');
      });
      assert.ok(/provisional — not verified against a published example/.test(p.provisional), 'provisional label');
      // independent check with the model's analytic derivative (homogeneous pdPrime through C3)
      const adata = { ok: true, rateHistory: [{ t: 0, q: 1000 }], qFlow: 1000, qRef: 1000, sign: -1, tStart: 0, testType: 'drawdown', dRef: 'pi',
        timeFnSpec: { kind: 'dt' }, dp: [0], t: [], pRef: 0, pRefPressure: 0, pseudo: false, dpUnit: 'psi' };
      const pm = W.PRiSM_physicalModel('homogeneous', app.toWin(Object.assign({ complete: true }, WELL)), app.toWin(adata), app.toWin({ isolated: true, mode: 'physical' }));
      const phys = app.toWin({ k: 10, S: 2, C: 0.01 });
      const plateau = 70.6 * 1000 * 1.2 * 1 / (10 * 50);
      const rad = p.objectives.filter((o) => o.kind === 'radial')[0];
      const tStart = rad.t_h / Math.pow(10, 0.5);
      const dev = (t) => Math.abs(pm.deriv([t], phys)[0] / plateau - 1);
      assert.ok(dev(tStart * 1.02) <= 0.10 + 0.01, 'derivative within 10 % at the radial start: ' + dev(tStart * 1.02));
      assert.ok(dev(tStart / 1.15) > 0.10, 'and outside before it: ' + dev(tStart / 1.15));
      assert.ok(dev(rad.t_h) <= 0.10, 'still within at the end of the 0.5-cycle window');
      const wbs = p.objectives.filter((o) => o.kind === 'wbsEnd')[0];
      assert.ok(wbs.t_h > 0 && wbs.t_h < rad.t_h, 'storage ends before radial flow is confirmed: ' + wbs.t_h + ' < ' + rad.t_h);
      // a shorter period does not meet radial flow
      const p2 = Z.plan(app.toWin(SPEC({ schedule: [{ kind: 'flow', dur_h: rad.t_h * 0.5, q: 1000 }, { kind: 'shutin', dur_h: 10 }], objectives: [{ kind: 'radial' }] })));
      assert.ok(p2.periods[0].objectivesMet.indexOf('radial') === -1, 'radial not met in a period shorter than its time');
      const p3 = Z.plan(app.toWin(SPEC({ schedule: [{ kind: 'flow', dur_h: rad.t_h * 1.5, q: 1000 }, { kind: 'shutin', dur_h: 10 }], objectives: [{ kind: 'radial' }] })));
      assert.ok(p3.periods[0].objectivesMet.indexOf('radial') !== -1, 'radial met in a period longer than its time');
      // boundary through the shipped linearBoundary model (sealing fault at the target) is reported after radial flow
      const pb = Z.plan(app.toWin(SPEC({ params: { k: 50, S: 0, C: 0.001 }, schedule: [{ kind: 'flow', dur_h: 500, q: 1000 }], objectives: [{ kind: 'radial' }, { kind: 'boundary', target_ft: 600 }] })));
      const ob = pb.objectives.filter((o) => o.kind === 'boundary')[0], orad = pb.objectives.filter((o) => o.kind === 'radial')[0];
      assert.ok(ob && isFinite(ob.t_h) && ob.t_h > orad.t_h * 0.99 && /linearBoundary/.test(ob.method), 'boundary after radial: ' + JSON.stringify(plain(ob)));
    },
  },
  {
    name: 'PD4 L3-SWEEP-1: seed 7, n 16 → two runs bit-identical, P10 ≤ P50 ≤ P90; another seed differs; n capped at 64 (warning)',
    wp: WP,
    run(app, assert) {
      const Z = app.win.PRiSM_design, c = CASE('L3-SWEEP-1');
      const spec = SPEC({ sweep: { h_pct: 20, phi_pct: 20, ct_pct: 20, mu_pct: 20, n: c.input.n, seed: c.input.seed } });
      const a = Z.plan(app.toWin(spec)), b = Z.plan(app.toWin(spec));
      assert.strictEqual(JSON.stringify(a), JSON.stringify(b), 'bit-identical for a seed');
      assert.strictEqual(a.samples, 16);
      a.objectives.forEach((o) => assert.ok(o.P10_h <= o.P50_h && o.P50_h <= o.P90_h, o.kind + ' ordered: ' + [o.P10_h, o.P50_h, o.P90_h]));
      const r = a.objectives.filter((o) => o.kind === 'rinv')[0];
      assert.ok(r.P10_h < 47.4 && r.P90_h > 47.4, 'r_inv spread around the base');
      const d = Z.plan(app.toWin(Object.assign({}, spec, { sweep: Object.assign({}, spec.sweep, { seed: 8 }) })));
      assert.notStrictEqual(JSON.stringify(d.objectives), JSON.stringify(a.objectives), 'another seed gives another sample');
      const big = Z.normalise(app.toWin(Object.assign({}, spec, { sweep: Object.assign({}, spec.sweep, { n: 500 }) })));
      assert.strictEqual(big.sweep.n, 64, 'cap');
      assert.ok(big.warnings.some((x) => x.code === 'SWEEP_CAP'), 'cap warning');
      // without a sweep the percentiles are the base time
      const z = Z.plan(app.toWin(SPEC({ sweep: null })));
      z.objectives.forEach((o) => assert.ok(o.P10_h === o.t_h && o.P90_h === o.t_h, o.kind + ' base only'));
    },
  },
  {
    name: 'PD5 the Job: each slice within the budget, result = plan(spec); PRiSM_autoInterp.drive leaves no timer; cancel rejects CANCELLED',
    wp: WP,
    async run(app, assert) {
      const W = app.win, Z = W.PRiSM_design;
      const spec = app.toWin(SPEC({ sweep: { h_pct: 20, phi_pct: 20, ct_pct: 20, mu_pct: 20, n: 64, seed: 3 } }));
      const ref = JSON.stringify(Z.plan(spec));
      // best of 5 fresh jobs: scheduler / GC noise on a shared runner only adds time, so the minimum median slice and the
      // minimum total are the engine's cost (budgets unchanged); the result check is on the first job
      let med = Infinity, total = Infinity;
      for (let k = 0; k < 5; k++) {
        const job = Z.planJob(spec), times = [];
        let s, n = 0;
        const t0 = process.hrtime.bigint();
        do { const a = process.hrtime.bigint(); s = job.step(); times.push(Number(process.hrtime.bigint() - a) / 1e6); n++; } while (!s.done && n < 500);
        total = Math.min(total, Number(process.hrtime.bigint() - t0) / 1e6);
        if (k === 0) assert.strictEqual(JSON.stringify(job.result()), ref, 'Job result = plan(spec)');
        times.sort((x, y) => x - y);
        med = Math.min(med, times[Math.floor(times.length / 2)]);
      }
      assert.ok(med <= 50, 'median slice ' + med.toFixed(1) + ' ms ≤ 50 ms');
      assert.ok(total <= 3000 * 2, 'homogeneous n = 64 sweep ' + total.toFixed(0) + ' ms (budget 3 s, ×2 margin for the test machine)');
      // through drive with the harness clock
      let out = null, err = null;
      W.PRiSM_design.run(spec).then((r) => { out = r; }, (e) => { err = e; });
      for (let i = 0; i < 200 && !out && !err; i++) await app.flushAsync(1);
      assert.ok(out && !err, 'drive resolved');
      assert.strictEqual(JSON.stringify(out), ref, 'drive result = plan(spec)');
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left');
      let cancelled = null;
      W.PRiSM_autoInterp.drive(Z.planJob(spec), { shouldCancel: () => true }).then(() => { cancelled = 'resolved'; }, (e) => { cancelled = e && e.code; });
      for (let i = 0; i < 20 && cancelled == null; i++) await app.flushAsync(1);
      assert.strictEqual(cancelled, 'CANCELLED');
      assert.strictEqual(app.pendingTimers(), 0, 'no timer after cancel');
    },
  },
  {
    name: 'PD6 L3-FLARE-1: 12 h at 5,000 Mscf/d = 2,500 Mscf; CO2e identity with WTS_flareghg_compute (helper and plan)',
    wp: WP,
    run(app, assert) {
      const W = app.win, Z = W.PRiSM_design, c = CASE('L3-FLARE-1');
      const y = { c1: 90, c2: 5, c3: 2, co2: 2, n2: 1 };
      const r = Z.flaring(app.toWin(Object.assign({ y }, c.input)));
      assert.ok(near(r.gas_mscf, c.expected.gas_mscf, c.tol), 'gas ' + r.gas_mscf);
      const e = W.WTS_flareghg_compute(r.input);
      assert.ok(e.ok && r.co2e_t === e.co2e_t && r.co2e_t > 0, 'identity ' + r.co2e_t + ' = ' + e.co2e_t);
      assert.strictEqual(r.input.qg, 5, 'MMSCFD to the engine');
      assert.strictEqual(r.input.hrs, 12);
      // the plan: a gas well, flow 12 h at 5,000 Mscf/d then a shut-in
      const gw = Object.assign({}, WELL, { fluid: 'gas', B: 0.8, mu: 0.02, ct: 1e-4 });
      const p = Z.plan(app.toWin({ model: 'homogeneous', well: gw, params: { k: 10, S: 0, C: 0.01 }, schedule: [{ kind: 'flow', dur_h: 12, q: 5000 }, { kind: 'shutin', dur_h: 24 }],
        objectives: [{ kind: 'radial' }], flare: { y } }));
      assert.ok(p.ok && near(p.flaring.gas_mscf, 2500, 1e-9) && p.flaring.oil_stb === 0, 'plan flaring volume');
      assert.strictEqual(p.flaring.co2e_t, e.co2e_t, 'plan CO2e = the engine');
      assert.ok(p.warnings.some((x) => x.code === 'GAS_LIQUID_EQUIVALENT'), 'gas well note');
      // oil well without a GOR: no gas counted, a warning; with GOR 800: 1,000 STB/d × 24 h → 800 Mscf
      const po = Z.plan(app.toWin(SPEC({ objectives: [{ kind: 'radial' }], flare: { gor_scf_stb: 800, y } })));
      assert.ok(near(po.flaring.gas_mscf, 800, 1e-9) && near(po.flaring.oil_stb, 1000, 1e-9), 'oil well volumes');
      const pn = Z.plan(app.toWin(SPEC({ objectives: [{ kind: 'radial' }] })));
      assert.ok(pn.flaring.gas_mscf === 0 && pn.flaring.co2e_t === null && pn.warnings.some((x) => x.code === 'NO_GOR'), 'no GOR');
      // a shut-in only plan has no flaring (null)
      assert.strictEqual(Z.flaring({ gas_mscfd: 0, dur_h: 5 }).co2e_t, null);
    },
  },
  {
    name: 'PD7 gauge advice: RANGE / TEMP / MEMORY / BATTERY / RESOLUTION by hand; RESOLUTION = PRiSM_gaugeSamplingLimit; a 4.8 gauge record is unchanged',
    wp: WP,
    run(app, assert) {
      const W = app.win;
      // a 4.8 record keeps its shape exactly
      const old = W.PRiSM_setGauge(app.toWin({ serial: 'QZ-101', type: 'quartz', range: 10000, resolution: 0.01, accuracy: 2, calDate: '2026-03-15', depth: 9850 }));
      assert.deepStrictEqual(Object.keys(plain(old.gauge)).sort(), ['accuracy', 'calDate', 'depth', 'id', 'note', 'range', 'resolution', 'serial', 'type'], '4.8 record shape');
      const g = W.PRiSM_setGauge(app.toWin({ serial: 'MG-2', range: 5000, resolution: 0.01, tempRating: 300, memory: 200000, battery: 100, sample: 1 }));
      assert.ok(g.ok && g.gauge.tempRating === 300 && g.gauge.memory === 200000 && g.gauge.battery === 100 && g.gauge.sample === 1, 'new fields stored');
      assert.ok(!W.PRiSM_setGauge(app.toWin({ serial: 'x', battery: -1 })).ok, 'battery > 0');
      const a = W.PRiSM_gaugeAdvice(app.toWin({ gaugeIds: [g.gauge.id], duration_h: 72, pmax_psia: 5200, T_F: 250, m_psi_cycle: 390.24, tEnd_h: 48 }));
      const by = (code) => a.advice.filter((x) => x.code === code)[0];
      assert.strictEqual(by('RANGE').ok, false, '5,200 psia > 5,000 psi range');
      assert.strictEqual(by('TEMP').ok, true, '250 °F ≤ 300 °F');
      assert.strictEqual(by('MEMORY').ok, false, '72 h · 3600 / 1 s = 259,200 readings > 200,000');
      assert.ok(/259200|259,200|2\.592e\+5/.test(by('MEMORY').text.replace(/\s/g, '')) || /259/.test(by('MEMORY').text), 'reading count in the text');
      assert.strictEqual(by('BATTERY').ok, true, '72 h ≤ 100 h');
      const tl = W.PRiSM_gaugeSamplingLimit(390.24, 1 / 3600, 0.01);
      assert.ok(near(tl, 390.24 * (1 / 3600) / (Math.log(10) * 0.01), 1e-12), 'sampling limit = m·Δs/(ln10·r)');
      assert.strictEqual(by('RESOLUTION').ok, tl >= 48, 'resolution check uses the sampling limit (' + tl + ' h)');
      // a gauge without the new fields: only RANGE / RESOLUTION-capable checks, the missing fields named once
      const b = W.PRiSM_gaugeAdvice(app.toWin({ gaugeIds: [old.gauge.id], duration_h: 72, pmax_psia: 4000, T_F: 250, m_psi_cycle: 390.24, tEnd_h: 48 }));
      assert.strictEqual(JSON.stringify(b.advice.map((x) => x.code)), JSON.stringify(['RANGE']), 'only what the record allows');
      assert.ok(b.warnings.some((x) => x.code === 'GAUGE_FIELDS'), 'missing fields named');
      // the plan carries the advice
      const p = W.PRiSM_design.plan(app.toWin(SPEC({ gauges: [g.gauge.id] })));
      assert.ok(p.gaugeAdvice.length === 5 && p.gaugeAdvice.every((x) => 'gauge' in x && 'code' in x && 'ok' in x && 'text' in x), 'plan gauge advice');
      assert.strictEqual(p.gaugeAdvice.filter((x) => x.code === 'RANGE')[0].ok, true, 'p_i 4,000 psia ≤ 5,000');
    },
  },
  {
    name: 'PD8 refusals (rate model, no k, first period a shut-in, sweep ≥ 100 %) and the well is never written',
    wp: WP,
    run(app, assert) {
      const W = app.win, Z = W.PRiSM_design;
      let fired = 0;
      W.addEventListener('prism:well-changed', () => { fired++; });
      const pvtNoCache = () => { const o = plain(W.PRiSM_pvt); delete o._computed; return JSON.stringify(o); };   // _computed = the C1 read cache
      W.PRiSM_getWell();
      const pvt0 = pvtNoCache();
      const st0 = storageSnapshot(app);
      const e1 = Z.plan(app.toWin(SPEC({ model: 'arps' })));
      assert.ok(!e1.ok && /rate/.test(e1.errors.join(' ')), 'rate model refused');
      const e2 = Z.plan(app.toWin(SPEC({ params: { S: 0 } })));
      assert.ok(!e2.ok && /Permeability/.test(e2.errors.join(' ')), 'k needed');
      const e3 = Z.plan(app.toWin(SPEC({ schedule: [{ kind: 'shutin', dur_h: 5 }, { kind: 'flow', dur_h: 5, q: 100 }] })));
      assert.ok(!e3.ok && /first period/.test(e3.errors.join(' ')), 'first period flows');
      const e4 = Z.plan(app.toWin(SPEC({ sweep: { h_pct: 100, n: 4 } })));
      assert.ok(!e4.ok, 'sweep ≥ 100 %');
      const e5 = Z.plan(app.toWin(SPEC({ model: 'nope' })));
      assert.ok(!e5.ok, 'unknown model');
      const ok = Z.plan(app.toWin(SPEC({ well: undefined, sweep: { h_pct: 10, n: 2, seed: 1 } })));   // the well read from PRiSM_getWell
      assert.ok(ok.ok, 'C1 well used: ' + JSON.stringify(plain(ok.errors)));
      assert.strictEqual(fired, 0, 'no prism:well-changed');
      assert.strictEqual(pvtNoCache(), pvt0, 'PRiSM_pvt unchanged (inputs and provenance)');
      assert.strictEqual(storageSnapshot(app), st0, 'plan() writes no storage');
      assert.ok(e1.verified === false && e1.label, 'refusals keep the labels');
    },
  },
  {
    name: 'PD9 Tools drawer "Test programme" (fixture REGISTRATION); render writes nothing and starts no timer; Run → #prism_dz_res; Keep → report section',
    wp: WP,
    async run(app, assert) {
      const W = app.win;
      const e = W.PRiSM_toolCatalogueExtra.filter((t) => t.id === 'design')[0];
      assert.deepStrictEqual(plain(e), { id: 'design', fn: 'PRiSM_renderDesignTool', group: 'Plan', title: 'Test programme', sub: 'Durations from objectives', modes: '*' }, 'fixture REGISTRATION.tools');
      assert.ok(F.REGISTRATION.tools.indexOf("id:'design', fn:'PRiSM_renderDesignTool', group:'Plan', title:'Test programme'") !== -1, 'fixture text');
      app.openPRiSM();
      app.flushUntilIdle(10000);
      const listed = W.PRiSM_listTools().filter((t) => t.id === 'design');
      assert.ok(listed.length === 1 && listed[0].available && listed[0].group === 'Plan', 'listed once, available');
      const host = app.document.createElement('div');
      app.document.body.appendChild(host);
      const st0 = storageSnapshot(app), t0 = app.pendingTimers();
      W.PRiSM_renderDesignTool(host);
      assert.strictEqual(storageSnapshot(app), st0, 'render writes no storage');
      assert.strictEqual(app.pendingTimers(), t0, 'render starts no timer');
      assert.ok(app.el('prism_dz_res') && app.el('prism_dz_foot') && app.el('prism_dz_keep'), 'result container and footer row (5.5 hand-off ids)');
      assert.ok(app.el('prism_dz_keep').disabled, 'Keep disabled before a run');
      app.click('prism_dz_run');
      for (let i = 0; i < 400 && !/Done|Failed|Not run/.test(host.textContent); i++) await app.flushAsync(1);
      assert.ok(/Done/.test(host.textContent), 'run finished: ' + host.textContent.slice(-200));
      assert.ok(/Radial flow/.test(app.el('prism_dz_res').textContent) && /P50/.test(app.el('prism_dz_res').textContent), 'objective table');
      assert.strictEqual(app.pendingTimers(), 0, 'no timer left');
      assert.strictEqual(storageSnapshot(app), st0, 'a run writes nothing until Keep');
      app.click('prism_dz_keep');
      assert.ok(W.PRiSM_state.design && W.PRiSM_state.design.plan && W.PRiSM_state.design.plan.ok, 'kept in PRiSM_state.design');
      const snap = W.PRiSM_saveState();
      assert.ok(snap && snap.design && snap.design.v === 1, 'saved through STATE_FIELDS');
      app.seedSample();
      const m = W.PRiSM_reportData();
      const s = (m.extra || []).filter((x) => x.id === 'design')[0];
      assert.ok(s && s.title === 'Test programme' && s.blocks.some((b) => b.kind === 'table' && /Objectives/.test(b.title)), 'report section');
      assert.ok(s.blocks.some((b) => b.kind === 'notes' && /estimate, not a hard limit/.test(b.items.join(' '))), 'label in the report');
      app.click('prism_dz_clear');
      assert.ok(!W.PRiSM_state.design, 'Clear removes the kept plan');
      // reachable through the Tools drawer (new group "Plan")
      host.parentNode.removeChild(host);
      W.PRiSM_openTools('design');
      const dr = app.el('prism_tools_drawer');
      assert.ok(dr && dr.querySelector('#prism_dz_root') && dr.querySelector('#prism_dz_run'), 'drawer mounts the tool');
      if (typeof W.PRiSM_closeTools === 'function') W.PRiSM_closeTools();
    },
  },
  {
    name: 'PD10 shortcuts off by default, verified:false when on; methods-register entries queued; PRiSM_MODELS count unchanged (46)',
    wp: WP,
    run(app, assert) {
      const W = app.win, Z = W.PRiSM_design;
      assert.deepStrictEqual(plain(Z.plan(app.toWin(SPEC())).shortcuts), [], 'off by default');
      const s = Z.plan(app.toWin(SPEC({ shortcuts: true }))).shortcuts;
      assert.strictEqual(s.length, 2);
      s.forEach((x) => { assert.strictEqual(x.verified, false); assert.strictEqual(x.label, 'provisional — not verified against a published example'); });
      // hand: (200000 + 12000·2)·0.01·1/(10·50) = 4.48 h
      assert.ok(near(s[0].value, 4.48, 1e-12), 'drawdown shortcut ' + s[0].value);
      const q = (W.WTS_methods && (Array.isArray(W.WTS_methods.queue) ? W.WTS_methods.queue : [])) || [];
      const keys = q.map((e) => e.key);
      let listed = keys;
      if (typeof W.WTS_methods.list === 'function' && !W.WTS_methods.NOT_BUILT) { const L = W.WTS_methods.list({ module: 'prism' }); if (Array.isArray(L)) listed = keys.concat(L.map((e) => e.key)); }
      ['prism.design.forward', 'prism.design.rinv', 'prism.design.objectives', 'prism.design.sweep', 'prism.design.shortcuts'].forEach((k) => assert.ok(listed.indexOf(k) !== -1, 'method entry ' + k));
      assert.ok(q.filter((e) => /^prism\.design\./.test(e.key)).every((e) => e.status !== 'verified'), 'nothing verified');
      assert.strictEqual(Object.keys(W.PRiSM_MODELS).length, 46, 'PRiSM_MODELS unchanged');
      assert.ok((W.__V5_STUBS || []).indexOf('PRiSM_design') === -1, 'no longer a stub');
    },
  },
];
void path;
