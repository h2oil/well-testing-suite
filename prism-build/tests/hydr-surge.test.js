// Release 5.3 lane 5.3/L1 — surge / swab while tripping (docs/V5X-PLAN.md §5.3.5 R-SURGE; fixture _v5x-53-shapes.js SURGE1).
//
//   HS1 HYD-SURGE-1 closed end, 90 ft/min, K_c 0.45, power-law fluid in the 6.276 × 3.5 in annulus over 10,000 ft: v_ae 1.35209 ft/s,
//       τw 13.5306, Δp 162.47 psi, surge EMW 10.3124, swab EMW 9.6876 ppg; Herschel-Bulkley Δp 135.14 psi / surge EMW 10.2599; provisional.
//   HS2 trip-speed limits: swab EMW ≥ 9.8 ppg up to 36.54 ft/min (at the limit swab EMW = pore EMW); the surge limit against a fracture EMW
//       (surge EMW = fracture EMW there); the table is monotone in speed; 12 speeds + 2 limits ≤ 60 ms.
//   HS3 open end: v_ae = (v_p/60)·((d1² − di²)/(d2² − d1²) + K_c) by hand (inner flow ignored, warned ASSUMED) and below the closed end; an
//       open end without an ID is refused; K_c left blank → 0.45 with the KC_ASSUMED warning.
//   HS4 back pressure counts only on the surge side; bad inputs → ok:false with messages and no NaN.
//   HS5 the additive sections form (the card's multi-section geometry): one section = the single form exactly; two sections = the sum of their
//       own Δp (each with its own annular velocity); a bad section is named.
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const WP = 'V53L1';
const F = require('./_v5x-53-shapes.js');
const SRC = path.join(__dirname, '..', '49-calc-hydraulics.js');
function engine() {
  const ctx = { console: { log() {}, warn() {}, error() {} }, Math, JSON };
  ctx.window = ctx; vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(SRC, 'utf8'), ctx, { filename: '49-calc-hydraulics.js' });
  return ctx.WTS_hydraulics;
}
const halfUnit = (v) => { const s = String(v), i = s.indexOf('.'); return 0.5 * Math.pow(10, -(i < 0 ? 0 : s.length - i - 1)) * (1 + 1e-7); };
const near = (assert, got, want, m, tol) => { const t = tol == null ? halfUnit(want) : tol; assert.ok(typeof got === 'number' && Math.abs(got - want) <= t, m + ': ' + got + ' vs ' + want + ' (tol ' + t + ')'); };
const noNaN = (o) => !/NaN|Infinity/.test(JSON.stringify(o, (k, v) => (typeof v === 'number' && !isFinite(v) ? 'NaN' : v)));
const S = F.SURGE1, A = F.ANN;
const spec = (H, model, extra) => Object.assign({ vp_ftmin: S.vp_ftmin, end: S.end, kc: S.kc, d2_in: A.d2_in, d1_in: A.d1_in, L_ft: 10000, tvd_ft: 10000,
  rho_ppg: 10, back_psi: S.back_psi, rheo: H.rheo({ model, readings: F.READINGS }) }, extra || {});

module.exports = [
  {
    name: 'HS1 HYD-SURGE-1 closed end at 90 ft/min: v_ae 1.35209 ft/s, Δp 162.47 psi, surge 10.3124 / swab 9.6876 ppg; HB 135.14 psi / 10.2599 ppg',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), r = H.surgeSwab(spec(H, 'powerLaw'));
      assert.ok(r.ok, JSON.stringify(r.errors));
      near(assert, r.vae, S.vae, 'v_ae'); near(assert, r.tw, S.tw, 'τw'); near(assert, r.dp, S.dp, 'Δp');
      near(assert, r.surgeEmw, S.surgeEmw, 'surge EMW'); near(assert, r.swabEmw, S.swabEmw, 'swab EMW');
      const area = A.d2_in * A.d2_in - A.d1_in * A.d1_in;
      near(assert, r.vae, S.vp_ftmin / 60 * (A.d1_in * A.d1_in / area + S.kc), 'R-SURGE closed end by hand', 1e-12);
      assert.strictEqual(r.verified, false); assert.strictEqual(r.label, F.LABEL);
      assert.strictEqual(r.regime, 'laminar');
      const h = H.surgeSwab(spec(H, 'hb'));
      near(assert, h.dp, S.hb_dp, 'HB Δp'); near(assert, h.surgeEmw, S.hb_surgeEmw, 'HB surge EMW');
    },
  },
  {
    name: 'HS2 maximum trip speeds: swab ≥ 9.8 ppg up to 36.54 ft/min; surge limit at the fracture EMW; monotone table; 12 speeds + 2 limits ≤ 60 ms',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), sp = spec(H, 'powerLaw', { pore_ppg: 9.8, frac_ppg: 10.5 });
      // best of 5 (pure call, fresh spec copy each time): noise only adds time, budgets unchanged; r = the first run
      let r, ms = Infinity;
      for (let k = 0; k < 5; k++) { const s = Object.assign({}, sp), t0 = process.hrtime.bigint(), rk = H.surgeSwab(s); ms = Math.min(ms, Number(process.hrtime.bigint() - t0) / 1e6); if (k === 0) r = rk; }
      assert.ok(r.ok, JSON.stringify(r.errors));
      near(assert, r.vMaxSwab, S.vMaxSwab_pore9_8, 'maximum trip speed for swab EMW ≥ 9.8 ppg');
      const at = (v) => H.surgeSwab(Object.assign({}, sp, { vp_ftmin: v }));
      near(assert, at(r.vMaxSwab).swabEmw, 9.8, 'at the swab limit swab EMW = pore EMW', 1e-6);
      assert.ok(r.vMaxSurge > r.vMaxSwab, 'surge limit (10.5 ppg) above the swab limit: ' + r.vMaxSurge);
      near(assert, at(r.vMaxSurge).surgeEmw, 10.5, 'at the surge limit surge EMW = fracture EMW', 1e-6);
      assert.strictEqual(r.swabOk, false, '90 ft/min swabs below 9.8 ppg'); assert.strictEqual(r.surgeOk, true, '10.3124 ≤ 10.5');
      assert.strictEqual(r.table.length, 12, '12 speeds');
      for (let i = 1; i < r.table.length; i++) assert.ok(r.table[i].surgeEmw > r.table[i - 1].surgeEmw && r.table[i].swabEmw < r.table[i - 1].swabEmw, 'monotone at ' + r.table[i].vp);
      const row90 = r.table.find((x) => x.vp === 90); near(assert, row90.surgeEmw, S.surgeEmw, 'table row 90 ft/min');
      assert.ok(ms <= 60, 'surge table + 2 limits ' + ms.toFixed(1) + ' ms ≤ 60 ms');
      const hb = H.surgeSwab(spec(H, 'hb', { pore_ppg: 9.8, frac_ppg: 10.5 }));
      assert.ok(hb.ok && hb.vMaxSwab > r.vMaxSwab, 'HB (lower Δp here) allows a faster trip: ' + hb.vMaxSwab);
      const heavy = H.surgeSwab(spec(H, 'powerLaw', { pore_ppg: 10.2 }));
      assert.ok(heavy.vMaxSwab === 0 && heavy.warnings.some((w) => w.code === 'SWAB_STATIC'), 'pore above the mud weight → 0 with a warning');
    },
  },
  {
    name: 'HS3 open end: v_ae by hand (inner flow ignored, ASSUMED) and below the closed end; open end without an ID refused; K_c blank → 0.45 warned',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), di = F.PIPE.d_in;
      const o = H.surgeSwab(spec(H, 'powerLaw', { end: 'open', di_in: di })), c = H.surgeSwab(spec(H, 'powerLaw'));
      assert.ok(o.ok && o.end === 'open', JSON.stringify(o.errors));
      const area = A.d2_in * A.d2_in - A.d1_in * A.d1_in;
      near(assert, o.vae, S.vp_ftmin / 60 * ((A.d1_in * A.d1_in - di * di) / area + S.kc), 'open-end v_ae by hand', 1e-12);
      assert.ok(o.vae < c.vae && o.dp < c.dp, 'open end below closed end');
      assert.ok(o.warnings.some((w) => w.code === 'OPEN_END'), 'the open-end assumption is stated');
      const bad = H.surgeSwab(spec(H, 'powerLaw', { end: 'open' }));
      assert.ok(bad.ok === false && /open-end/i.test(bad.errors.join(' ')), 'open end needs the ID');
      const k = H.surgeSwab(spec(H, 'powerLaw', { kc: '' }));
      assert.ok(k.ok && k.kc === 0.45 && k.warnings.some((w) => w.code === 'KC_ASSUMED'), 'K_c default 0.45, ASSUMED');
      near(assert, k.dp, S.dp, 'same Δp as the explicit 0.45');
    },
  },
  {
    name: 'HS4 back pressure counts only on the surge side; bad inputs → ok:false with messages and no NaN',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), r0 = H.surgeSwab(spec(H, 'powerLaw')), r1 = H.surgeSwab(spec(H, 'powerLaw', { back_psi: 200 }));
      near(assert, r1.surgeEmw - r0.surgeEmw, 200 / 520, 'surge EMW + p_back/(0.052 TVD)', 1e-12);
      assert.strictEqual(r1.swabEmw, r0.swabEmw, 'swab unchanged by back pressure');
      [{ vp_ftmin: 0 }, { vp_ftmin: '' }, { d2_in: 3 }, { rho_ppg: 0 }, { tvd_ft: -1 }, { kc: 2 }, { pore_ppg: -1 }, { rheo: { model: 'bingham' } }].forEach((x) => {
        const r = H.surgeSwab(spec(H, 'powerLaw', x));
        assert.ok(r.ok === false && r.errors.length && noNaN(r), JSON.stringify(x) + ' → ' + JSON.stringify(r.errors));
      });
      assert.ok(H.surgeSwab(null).ok === false && noNaN(H.surgeSwab({})), 'null / empty refused');
    },
  },
  {
    name: 'HS5 sections form: one section = the single form exactly; two sections = the sum of their own Δp; a bad section is named',
    wp: WP, opts: false,
    run(app, assert) {
      const H = engine(), base = spec(H, 'powerLaw');
      const one = H.surgeSwab(Object.assign({}, base, { d2_in: undefined, d1_in: undefined, L_ft: undefined, sections: [{ d2_in: A.d2_in, d1_in: A.d1_in, L_ft: 10000 }] }));
      const ref = H.surgeSwab(base);
      assert.ok(one.ok && one.dp === ref.dp && one.surgeEmw === ref.surgeEmw && one.vae === ref.vae, 'one section = the single form');
      const two = H.surgeSwab(Object.assign({}, base, { sections: [{ d2_in: 8.681, d1_in: 3.5, L_ft: 4000 }, { d2_in: A.d2_in, d1_in: A.d1_in, L_ft: 6000 }] }));
      const a = H.surgeSwab(Object.assign({}, base, { d2_in: 8.681, L_ft: 4000 })), b = H.surgeSwab(Object.assign({}, base, { L_ft: 6000 }));
      near(assert, two.dp, a.dp + b.dp, 'Δp = Σ sections', 1e-9);
      near(assert, two.surgeEmw, 10 + (a.dp + b.dp) / 520, 'surge EMW on the total', 1e-9);
      assert.ok(two.vae === b.vae && two.sections.length === 2 && two.sections[0].vae < two.sections[1].vae, 'v_ae reported for the bottom section; the wider top section is slower');
      const bad = H.surgeSwab(Object.assign({}, base, { sections: [{ d2_in: 8.681, d1_in: 3.5, L_ft: 4000 }, { d2_in: 3, d1_in: 3.5, L_ft: 6000 }] }));
      assert.ok(bad.ok === false && /Section 2/.test(bad.errors.join(' ')), 'section named: ' + JSON.stringify(bad.errors));
    },
  },
];
