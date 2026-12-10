// Release 5.3 lane 5.3/L2 — the steady dynamic kill engine WTS_wk_dynamic (prism-build/48-calc-wk-dynamic.js; docs/V5X-PLAN.md §5.3.5 R-DK1 … R-DK3,
// §5.3.7, §5.3.8 DK-1 … DK-4; fixture tests/_v5x-53-shapes.js DK — our own arithmetic, verified:false).
//
//   WKD1 DK-1 static kill density / ppgUp / dead0; DK-1b non-round TVD (ppgUp rounding, dead0 relative tolerance)
//   WKD2 DK-2 minimum kill rate up the annulus (Bourgoyne annulus, Colebrook on 0.816·(d2 − d1)) and the frac check at the perforations
//   WKD3 DK-3 pump pressure, HHP, pump curve at q_min and the largest pump rate; the curve reads "no data" outside its points
//   WKD4 DK-4 sensitivity grid margins; the shoe check (hand arithmetic)
//   WKD5 a vertical one-segment path equals the single conduit; a WTS_wp_well annulus segment (id + area) gives back d2 / d1
//   WKD8 (5.3 review) the injection point above the path bottom (hand-off geometry): p_pump is a balance at TVD_inj
//   WKD6 refusals: MISSING_ENGINE with the Wave-0 hydraulics stub, bad input, the label / verified:false, the methods register entry
//
// WTS_hydraulics: while 49-calc-hydraulics.js is the Wave-0 stub (lane 5.3/L1 builds it in parallel) the tests load the contract double
// tests/_v53-hyd-double.js (R-NEWT exactly); with the real engine merged they run on it unchanged (DK values are R-NEWT arithmetic).
'use strict';

const path = require('path');
const F = require(path.join(__dirname, '_v5x-53-shapes.js'));
const HD = require(path.join(__dirname, '_v53-hyd-double.js'));

const WP = 'V53L2';
const DK = F.DK;
const halfUnit = (v) => { const s = String(v), i = s.indexOf('.'); return 0.5 * Math.pow(10, -(i < 0 ? 0 : s.length - i - 1)) * (1 + 1e-7); };
const near = (assert, got, want, m, tol) => { const t = tol == null ? halfUnit(want) : tol; assert.ok(typeof got === 'number' && Math.abs(got - want) <= t, m + ': ' + got + ' vs ' + want + ' (tol ' + t + ')'); };
const J = (o) => JSON.parse(JSON.stringify(o));
function base(extra) {
  return Object.assign({ path: J(DK.path), p_res_psig: DK.p_res_psig, p_exit_psig: DK.p_exit_psig, kill_ppg: DK.DK2.kill_ppg, rheo: J(DK.rheo),
    inj: J(DK.inj), pump: { curve: J(DK.DK3.curve) }, frac: { fg_ppg: DK.frac.fg_ppg, tvd_ft: 10000 } }, extra || {});
}

module.exports = [
  {
    name: 'WKD1 DK-1 static kill 10.0 ppg (ppgUp 10.0, dead at q = 0); DK-1b TVD 9,850 ft → 10.15228 ppg, ppgUp 10.2, dead0 within 1e-9',
    wp: WP,
    opts: HD.opts(),
    run(app, assert) {
      const D = app.win.WTS_wk_dynamic;
      assert.ok(D && !D.NOT_BUILT, 'WTS_wk_dynamic built');
      const r = D.compute(app.toWin(base({ kill_ppg: 10.0 })));
      assert.ok(r.ok, JSON.stringify(r.errors));
      near(assert, r.staticKill.ppg, DK.DK1_static_ppg, 'static kill ppg', 1e-9);
      assert.strictEqual(r.staticKill.ppgUp, DK.DK1_ppgUp);
      assert.strictEqual(r.dead0, DK.DK1_dead0, 'dead at q = 0');
      assert.strictEqual(r.minRate, null, 'no kill rate needed');
      assert.strictEqual(r.verified, false); assert.strictEqual(r.label, F.LABEL);
      const p = J(DK.path); p.md_ft = DK.DK1b.tvd_ft; p.tvd_ft = DK.DK1b.tvd_ft;
      const b = D.compute(app.toWin(base({ path: p, kill_ppg: 10 })));
      near(assert, b.staticKill.ppg, DK.DK1b.static_ppg, 'DK-1b static ppg');
      assert.strictEqual(b.staticKill.ppgUp, DK.DK1b.ppgUp, 'ceil(x·10 − 1e-9)/10');
      const c = D.compute(app.toWin(base({ path: p, kill_ppg: b.staticKill.ppg })));
      assert.strictEqual(c.dead0, true, 'dead0 at exactly the static kill density (relative tolerance)');
      const c2 = D.compute(app.toWin(base({ path: p, kill_ppg: b.staticKill.ppg * (1 - 1e-6) })));
      assert.strictEqual(c2.dead0, false, 'a hair lighter is not dead at q = 0');
      assert.ok(c2.minRate && c2.minRate.gpm >= 1 && c2.minRate.gpm < 5, 'and needs a small rate: ' + (c2.minRate && c2.minRate.gpm));
    },
  },
  {
    name: 'WKD2 DK-2 9.0 ppg: q_min 527.71 gpm = 12.564 bbl/min up the annulus (V 7.9433 ft/s, NRe 100,154, f 0.0053637); BHP = p_res; frac at the perforations ✓',
    wp: WP,
    opts: HD.opts(),
    run(app, assert) {
      const r = app.win.WTS_wk_dynamic.compute(app.toWin(base()));
      assert.ok(r.ok && r.dead0 === false, JSON.stringify(r.errors));
      near(assert, r.hyd_psi, DK.DK2.hyd_psi, 'hydrostatic', 1e-9);
      near(assert, r.minRate.gpm, DK.DK2.qmin_gpm, 'q_min gpm');
      near(assert, r.minRate.bpm, DK.DK2.qmin_bpm, 'q_min bbl/min');
      near(assert, r.minRate.v, DK.DK2.annV, 'annulus V');
      near(assert, r.minRate.nre, DK.DK2.annNre, 'annulus NRe');
      near(assert, r.minRate.f, DK.DK2.annF, 'Fanning f');
      assert.strictEqual(r.minRate.regime, 'turbulent');
      near(assert, r.atMin.bhp, DK.p_res_psig, 'BHP at q_min = p_res', 1e-3);
      near(assert, r.frac.perfs.limit, DK.frac.limit_psi, 'fracture limit', 1e-9);
      assert.strictEqual(r.frac.perfs.ok, DK.frac.ok);
      const lo = app.win.WTS_wk_dynamic.compute(app.toWin(base({ frac: { fg_ppg: 9.5, tvd_ft: 10000 } })));
      assert.strictEqual(lo.frac.perfs.ok, false, 'fg 9.5 ppg: 4,940 psi < BHP 5,200 → ✗');
    },
  },
  {
    name: 'WKD3 DK-3 pump pressure 3,639.1 psi, HHP 1,120, p_max(q_min) 3,861.5 ✓, largest pump rate 539.71 gpm at 3,801.5 psi; outside the curve = no data',
    wp: WP,
    opts: HD.opts(),
    run(app, assert) {
      const D = app.win.WTS_wk_dynamic, r = D.compute(app.toWin(base()));
      near(assert, r.atMin.pPump, DK.DK3.pump_psi, 'p_pump');
      near(assert, r.atMin.hhp, DK.DK3.hhp, 'HHP');
      near(assert, r.atMin.pMaxPump, DK.DK3.pMaxAtQmin, 'p_max at q_min');
      assert.strictEqual(r.atMin.pumpOk, true);
      near(assert, r.qMaxPump.gpm, DK.DK3.qMaxPump_gpm, 'largest pump rate');
      near(assert, r.qMaxPump.p, DK.DK3.pAtQMaxPump, 'pressure at the largest pump rate');
      // tubing friction at q_min (hand R-NEWT): dp = 3,119.1 → p_pump = 5,200 − 4,680 + 3,119.1
      near(assert, r.atMin.pPump - (DK.p_res_psig - DK.DK2.hyd_psi), DK.DK3.tubDp, 'tubing friction');
      const g = D.compute(app.toWin(base({ grid: { ppg: [9.0], gpm: [100, 900] } })));
      assert.strictEqual(g.grid[0].rows[1].pMaxPump, null, '900 gpm is outside the curve (200 … 800): no data');
      assert.strictEqual(g.grid[0].rows[1].pumpOk, null, 'no pump verdict without data');
      assert.strictEqual(g.grid[0].rows[0].pMaxPump, null, '100 gpm below the first point: no data');
      const h = D.compute(app.toWin(base({ pump: { curve: J(DK.DK3.curve), hhpMax: 1000 } })));
      assert.strictEqual(h.atMin.pumpOk, false, 'HHP 1,120 above a 1,000 hp limit → ✗');
      const n = D.compute(app.toWin(base({ inj: { kind: 'none' } })));
      assert.ok(n.ok && n.atMin.pPump === null && n.qMaxPump === null, 'no injection path → no pump pressure');
    },
  },
  {
    name: 'WKD4 DK-4 grid margins (9.0 / 9.5 ppg × 300 / 600 / 900 gpm) and the shoe check p_shoe = BHP − 0.052·ρ·(TVD − TVD_shoe) − Δp below',
    wp: WP,
    opts: HD.opts(),
    run(app, assert) {
      const D = app.win.WTS_wk_dynamic;
      const r = D.compute(app.toWin(base({ grid: { ppg: [9.0, 9.5], gpm: [300, 600, 900] } })));
      assert.strictEqual(r.grid.length, 2);
      ['9.0', '9.5'].forEach((d, i) => {
        assert.strictEqual(r.grid[i].ppg, +d);
        [300, 600, 900].forEach((q, j) => {
          const row = r.grid[i].rows[j];
          near(assert, row.margin, DK.DK4_grid_margin_psi[d][q], d + ' ppg at ' + q + ' gpm');
          assert.strictEqual(row.dead, row.margin >= 0, 'dead ⇔ margin ≥ 0');
        });
      });
      // shoe at 6,000 ft TVD: at q_min, BHP 5,200, gradient 0.052 psi/ft (DK-2) → 5,200 − 0.052·9·4,000 − 0.052·4,000 = 3,120 psi
      const s = D.compute(app.toWin(base({ frac: { fg_ppg: 14, tvd_ft: 10000, shoe: { tvd_ft: 6000, sfg_ppg: 12 } } })));
      near(assert, s.frac.shoe.p, 3120, 'p_shoe', 0.05);
      near(assert, s.frac.shoe.limit, 0.052 * 12 * 6000, 'shoe limit', 1e-9);
      assert.strictEqual(s.frac.shoe.ok, true);
      const s2 = D.compute(app.toWin(base({ frac: { fg_ppg: 14, tvd_ft: 10000, shoe: { tvd_ft: 6000, sfg_ppg: 9.5 } } })));
      assert.strictEqual(s2.frac.shoe.ok, false, 'shoe limit 2,964 < 3,120 → ✗');
    },
  },
  {
    name: 'WKD5 segment march: one vertical segment = the single conduit; a split path sums; an annulus segment given as id + area gives back d2 / d1',
    wp: WP,
    opts: HD.opts(),
    run(app, assert) {
      const D = app.win.WTS_wk_dynamic, a = D.compute(app.toWin(base()));
      const seg = { md0: 10000, md1: 0, tvd0: 10000, tvd1: 0, kind: 'annulus', d2_in: 6.276, d1_in: 3.5, rough_in: 0.0018 };
      const b = D.compute(app.toWin(base({ path: { kind: 'annulus', rough_in: 0.0018, segments: [seg] } })));
      near(assert, b.minRate.gpm, a.minRate.gpm, 'one segment = single conduit', 1e-9);
      const two = [{ md0: 10000, md1: 4000, tvd0: 10000, tvd1: 4000, kind: 'annulus', d2_in: 6.276, d1_in: 3.5 }, { md0: 4000, md1: 0, tvd0: 4000, tvd1: 0, kind: 'annulus', d2_in: 6.276, d1_in: 3.5 }];
      const c = D.compute(app.toWin(base({ path: { kind: 'annulus', rough_in: 0.0018, segments: two } })));
      near(assert, c.minRate.gpm, a.minRate.gpm, 'two segments of the same bore', 1e-6);
      const area = Math.PI / 4 * (6.276 * 6.276 - 3.5 * 3.5);
      const d = D.compute(app.toWin(base({ path: { kind: 'annulus', rough_in: 0.0018, segments: [{ md0: 10000, md1: 0, tvd0: 10000, tvd1: 0, kind: 'annulus', id: 6.276 - 3.5, area }] } })));
      near(assert, d.minRate.gpm, a.minRate.gpm, 'id + area → d2 / d1', 1e-6);
      // a deviated segment: friction on MD (12,000 ft), gravity on TVD (10,000 ft) → a lower q_min than the vertical well
      const e = D.compute(app.toWin(base({ path: { kind: 'annulus', rough_in: 0.0018, segments: [{ md0: 12000, md1: 0, tvd0: 10000, tvd1: 0, kind: 'annulus', d2_in: 6.276, d1_in: 3.5 }] } })));
      assert.ok(e.minRate.gpm < a.minRate.gpm, 'longer MD, same TVD → less rate needed');
      near(assert, e.hyd_psi, DK.DK2.hyd_psi, 'gravity on TVD', 1e-9);
    },
  },
  {
    name: 'WKD8 tail above the perforations: p_pump = BHP − 0.052·ρ·TVD + Δp_inj − Δp_path(below TVD_inj) = 3,616.1 psi at q_min 540.07 gpm (5.3 review, R-DK2)',
    wp: WP,
    opts: HD.opts(),
    run(app, assert) {
      const D = app.win.WTS_wk_dynamic;
      const segs = [{ md0: 10000, md1: 9500, tvd0: 10000, tvd1: 9500, kind: 'pipe', d_in: 6.276 }, { md0: 9500, md1: 0, tvd0: 9500, tvd1: 0, kind: 'annulus', d2_in: 6.276, d1_in: 3.5 }];
      const inj = { kind: 'pipe', d_in: 2.992, rough_in: 0.0018, md_ft: 9500, tvd_ft: 9500 };
      const r = D.compute(app.toWin(base({ path: { kind: 'annulus', rough_in: 0.0018, segments: segs }, inj, grid: { ppg: [9.0], gpm: [540.0672703847958] } })));
      assert.ok(r.ok, JSON.stringify(r.errors));
      near(assert, r.minRate.gpm, 540.07, 'q_min');
      near(assert, r.atMin.pPump, 3616.1, 'p_pump balanced at the tail');
      // the old shorthand (BHP − 0.052·ρ·TVD_inj + Δp_inj) read 3,853.9 psi: the difference is the kill hydrostatic + friction of the 500 ft below the tail
      const dpInj = r.atMin.pPump - (r.atMin.bhp - 0.052 * 9 * 10000);
      assert.ok(dpInj > 3000 && r.atMin.pPump + 0.052 * 9 * 500 < 3853.9 && r.atMin.pPump + 0.052 * 9 * 500 > 3845, 'hydrostatic 234 psi + a few psi of casing friction below the tail');
      near(assert, r.grid[0].rows[0].pPump, r.atMin.pPump, 'grid uses the same balance', 1e-6);
    },
  },
  {
    name: 'WKD6 refusals and labels: MISSING_ENGINE with the Wave-0 hydraulics stub; bad input → errors (no throw); methods register entry provisional',
    wp: WP,
    run(app, assert) {
      const W = app.win, D = W.WTS_wk_dynamic;
      assert.ok(D && !D.NOT_BUILT && typeof D.compute === 'function' && typeof D.fromWcd === 'function', 'built');
      assert.ok((W.__V5_STUBS || []).indexOf('WTS_wk_dynamic') === -1, 'not listed as a stub');
      if (HD.isStub()) {
        const r = D.compute(app.toWin(base()));
        assert.strictEqual(r.ok, false); assert.strictEqual(r.code, 'MISSING_ENGINE', 'the hydraulics stub counts as missing');
      }
      W.WTS_hydraulics = undefined;
      const m = D.compute(app.toWin(base()));
      assert.strictEqual(m.code, 'MISSING_ENGINE');
      const L = W.WTS_methods.list().filter((e) => e.key === 'wk.dynamic.killfluidonly');
      assert.strictEqual(L.length, 1, 'registered once');
      assert.strictEqual(L[0].status, 'provisional'); assert.strictEqual(L[0].isDefault, false);
      assert.ok(!/title to confirm/.test(L[0].source), 'author + year only (O53-4)');
    },
  },
  {
    name: 'WKD7 bad input is refused with messages, never NaN; a fluid lighter than the path can carry returns no rate with NO_RATE',
    wp: WP,
    opts: HD.opts(),
    run(app, assert) {
      const D = app.win.WTS_wk_dynamic;
      [{}, base({ p_res_psig: '' }), base({ kill_ppg: 3 }), base({ path: { kind: 'annulus', d2_in: 3, d1_in: 3.5, md_ft: 1000, tvd_ft: 1000 } }), base({ path: { kind: 'pipe', d_in: 2.992, md_ft: 1000, tvd_ft: 2000 } })]
        .forEach((x, i) => { const r = D.compute(app.toWin(x)); assert.ok(r.ok === false && r.errors.length > 0, 'case ' + i + ' refused: ' + JSON.stringify(r.errors)); });
      const r = D.compute(app.toWin(base({ kill_ppg: 6, path: { kind: 'annulus', d2_in: 24, d1_in: 2, rough_in: 0.0018, md_ft: 10000, tvd_ft: 10000 } })));
      assert.ok(r.ok && r.minRate === null && r.warnings.some((w) => w.code === 'NO_RATE'), 'NO_RATE');
      assert.ok(!/NaN|Infinity/.test(JSON.stringify(r)), 'no NaN');
    },
  },
  {
    name: 'WKD8 fromWcd (R-DK3): p̄r psia → psig (− 14.696), p_exit 0, the path segments from WTS_wp_well.segmentsFor on the WCD model; annulus → tubing injection; compute runs on it',
    wp: WP,
    opts: HD.opts(),
    run(app, assert) {
      const W = app.win, D = W.WTS_wk_dynamic, S = require(path.join(__dirname, '_wellperf-shapes.js'));
      const M = J(S.FIX.oilWell), strs = M.well.strings;
      strs.push({ kind: 'casing', tubKey: null, rough: 0.0006, topMd: 0, botMd: strs[strs.length - 1].topMd, id: 6.276, od: 7, wall: 0.362 });
      const a = D.fromWcd(null, app.toWin(M), 'annulus');
      assert.ok(a.ok, JSON.stringify(a.errors));
      near(assert, a.input.p_res_psig, M.res.pr - 14.696, 'p̄r psia → psig', 1e-9);
      assert.strictEqual(a.input.p_exit_psig, 0, 'exit 0 psig');
      assert.ok(a.warnings.some((w) => w.code === 'NO_WCD_RUN'), 'no WCD run in memory: note');
      const sg = a.input.path.segments;
      assert.ok(sg.length >= 1 && sg.some((x) => x.kind === 'annulus'), 'annulus segments');
      near(assert, Math.max.apply(null, sg.map((x) => Math.max(x.tvd0, x.tvd1))), a.input.path.tvd_ft, 'deepest segment = mid-perforation TVD', 1e-6);
      assert.strictEqual(a.input.inj.kind, 'pipe', 'annulus blowout → kill down the tubing');
      const r = D.compute(app.toWin(Object.assign({}, a.input, { kill_ppg: 7, rheo: { model: 'newtonian', mu_cp: 1 } })));
      assert.ok(r.ok && r.minRate && r.minRate.gpm > 0, 'compute on the pulled path: ' + JSON.stringify(r.errors));
      const t = D.fromWcd({ paths: [{ key: 'tubing', label: 'tubing', base: { q: 1816 } }], rateUnit: 'STB/d', spec: {} }, app.toWin(M), 'tubing');
      assert.ok(t.ok && t.input.inj.kind === 'none' && t.wcdRate.q === 1816, 'tubing: separate injection line; the WCD rate travels');
      assert.strictEqual(D.fromWcd(null, null, 'tubing').code, 'NO_MODEL');
    },
  },
];
