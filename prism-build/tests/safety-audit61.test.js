// Fault-fix release after 6.1.1 — lane S (safety and process calculators). Every expected number is worked out in this file from the
// published formulas or written down from the page before the fix (6.1.1, commit a040e6b); each test says which.
//
// SA1 Dispersion engine: "below the limit at every distance" only when the ground-level maximum lies inside the calculated range.
//     Independent re-statement: C = Q/(π·u·σy·σz)·exp(−H²/2σz²), Briggs rural σ of class D, rise 38.71·F^0.6/u with the 2/3 law, tip 65 ft.
//     (a) UI-audit case SO2 2,549 lb/hr, 1,054 MMBtu/hr, 65 ft, 20 mph, D: 6.1.1 gave 0.00643 ppm at the end of the range (32,808 ft) as
//         the maximum with ✓; the curve goes on rising to 0.00774 ppm at 54,385 ft (16.58 km) → found by the search to 50 km, ✓ with
//         "extrapolated".
//     (b) the same at 10 mph: the maximum lies at 65.9 km, beyond the 50 km end → every limit of both gases "not assessed".
//     (c) SO2 400,000 lb/hr, 200 MMBtu/hr, 0 ft, 5 mph, D: 6.1.1 gave 0.323 ppm at 32,808 ft and ✓; the TWA (2 ppm) is exceeded around
//         132,000 ft (2.08 ppm) → verdict twa.
//     (d) a limit reached while the maximum is not found: the higher limits are "not assessed", never "not reached".
//     (e) the page default (maximum at 10,068 ft) and three more cases with the maximum inside 10 km: the 6.1.1 numbers, 401 curve points.
// SA2 Dispersion page: texts, table cells, state and report of the cases above; "Use Flare Emissions" shows 6 significant figures and
//     calculates with the exact number; "calculate first" stands under the buttons and leaves the results on the page.
'use strict';

const WP = 'SAUD';
const FT = 0.3048, MPH = 0.44704, G_S = 453.59237 / 3600;
const BRIGGS = {
  D: (x) => [0.08 * x / Math.sqrt(1 + 1e-4 * x), 0.06 * x / Math.sqrt(1 + 1.5e-3 * x)],
};
// Ground-level ppm of a flare, class D, tip below or above 10 m (wind power law 0.15), 55 % radiated — written again from the published formulas
function flarePpm(o) {
  const F = 9.80665 / (Math.PI * 1004 * 101325 / 287.05) * o.heat * 1.05505585262e9 / 3600 * 0.45;
  const hs = o.hs * FT, u = o.u10 * MPH * Math.pow(Math.max(hs, 10) / 10, 0.15), rise = 38.71 * Math.pow(F, 0.6) / u;
  return (x) => {
    const [sy, sz] = BRIGGS.D(x), H = hs + Math.min(rise, 1.6 * Math.pow(F, 1 / 3) * Math.pow(x, 2 / 3) / u);
    return o.lbhr * G_S / (Math.PI * u * sy * sz) * Math.exp(-H * H / (2 * sz * sz)) * 1000 * 24.45 / o.mw;
  };
}
function maxOf(f, lo, hi) { let bx = lo, b = -1; for (let k = 0; k <= 200000; k++) { const x = lo * Math.pow(hi / lo, k / 200000), v = f(x); if (v > b) { b = v; bx = x; } } return { x: bx, ppm: b }; }

let _shared = null;
function app0(ctx) {
  const key = String(ctx.mode);
  if (!_shared || _shared.key !== key) _shared = { key, app: ctx.loadApp({}) };
  return _shared.app;
}
function open(app, key, root) {
  const b = app.find('.nav-btn[data-p="' + key + '"]');
  if (b) app.click(b); else app.hook.nav(key);
  if (!app.el(root)) throw new Error(key + ' page did not render');
}
function set(app, vals) {
  Object.keys(vals).forEach((k) => { const e = app.el(k); if (!e) throw new Error('no input #' + k); if (e.tagName === 'SELECT') app.select(k, String(vals[k])); else app.input(k, String(vals[k])); });
}
const norm = (s) => String(s || '').replace(/\s+/g, ' ').trim();
function lines(app, sel) { return app.findAll(sel + ' div').map((d) => norm(d.textContent)).filter((t) => /^[✓⚠✗]/.test(t) && t.split(/[✓⚠✗]/).length === 2); }
function row(app, sel, label) { const r = app.findAll(sel + ' .rrow').find((x) => norm(x.querySelector('.rl').textContent) === label); return r ? norm(r.querySelector('.rv').textContent) : null; }
function cells(app, sel) { return app.findAll(sel + ' tr').map((tr) => Array.from(tr.querySelectorAll('td,th')).map((c) => norm(c.textContent))); }
const noBad = (assert, app, w) => assert.ok(!/NaN|Infinity|undefined/.test(String(app.el('pgBody').textContent)), w + ': NaN / Infinity / undefined on the page');

const AUDIT = { src: 'flare', so2: 2549, h2s: 4, heat: 1054, frad: 55, hs: 65, u10: 20, cls: 'D', ta: 68 };

module.exports = [
  {
    name: 'SA1 dispersion engine: the maximum has to lie inside the range before a gas is "below the limit at every distance"; search to 50 km, else every limit "not assessed"',
    wp: WP,
    run(_a, assert, ctx) {
      const app = app0(ctx), C = (o) => app.win.WTS_dispersion_compute(app.toWin(o));
      // (a) the audit case: the maximum lies beyond 10 km and inside 50 km
      let r = C(AUDIT), f = flarePpm({ lbhr: 2549, mw: 64.064, heat: 1054, hs: 65, u10: 20 }), m = maxOf(f, 1000, 1e6);
      assert.near(m.x, 16577, 5, 'by hand: 16.58 km'); assert.near(m.ppm, 0.0077415, 1e-7, 'by hand: 0.00774 ppm');
      assert.rel(f(10000), 0.006433848609755022, 1e-9, 'the 6.1.1 "maximum" is the value at the end of the 10 km curve');
      assert.rel(r.peak.so2.ppm, m.ppm, 1e-6, 'maximum'); assert.rel(r.peak.so2.x, m.x, 1e-3, 'its distance');
      assert.ok(r.maxFound === true && r.extrapolated === true && r.xEnd_m === 50000 && r.assessed === true, 'found by the search to 50 km');
      assert.strictEqual(r.verdict.so2, 'ok'); assert.strictEqual(r.verdict.h2s, 'ok');
      // (b) 10 mph: the maximum lies at 65.9 km → nothing below a limit is said to be safe, for both gases and every limit
      r = C(Object.assign({}, AUDIT, { u10: 10 })); f = flarePpm({ lbhr: 2549, mw: 64.064, heat: 1054, hs: 65, u10: 10 }); m = maxOf(f, 1000, 1e6);
      assert.near(m.x / 1000, 65.9, 0.1, 'by hand: 65.9 km');
      assert.ok(!r.calm && !r.heightCapped, 'neither calm nor capped');
      assert.ok(r.maxFound === false && r.assessed === false, 'not found');
      ['so2', 'h2s'].forEach((g) => {
        assert.strictEqual(r.verdict[g], 'notAssessed', g);
        ['idlh', 'stel', 'twa'].forEach((k) => assert.ok(r.exceed[g][k].reached === false && r.exceed[g][k].notAssessed === true, g + ' ' + k));
      });
      // (c) 6.1.1 said ✓ while the TWA is exceeded beyond the old range
      r = C(Object.assign({}, AUDIT, { so2: 400000, h2s: 0, heat: 200, hs: 0, u10: 5 })); f = flarePpm({ lbhr: 400000, mw: 64.064, heat: 200, hs: 0, u10: 5 }); m = maxOf(f, 1000, 1e6);
      assert.ok(f(10000) < 0.33 && m.ppm > 2.07 && m.x > 40000 && m.x < 41000, 'by hand: 0.32 ppm at 10 km, 2.08 ppm at 40.3 km: ' + m.ppm + ' at ' + m.x);
      assert.strictEqual(r.verdict.so2, 'twa'); assert.strictEqual(r.verdict.h2s, 'none');
      assert.rel(f(r.exceed.so2.twa.from_m), 2, 1e-6, 'near edge = 2 ppm'); assert.near(f(50000), 2.0325, 1e-3, 'by hand: still 2.03 ppm at 50 km');
      assert.ok(r.exceed.so2.twa.from_m > 30000 && r.exceed.so2.twa.toEdge === true, 'from 31 km to beyond the end: ' + r.exceed.so2.twa.from_m);
      assert.ok(!r.exceed.so2.stel.reached && !r.exceed.so2.stel.notAssessed, 'the maximum is known: STEL not reached');
      // (d) a limit reached, the maximum not found: the higher limits are not assessed (500 MMBtu/hr, 5 mph: maximum at 108 km)
      r = C(Object.assign({}, AUDIT, { so2: 400000, heat: 500, u10: 5, limits: { so2Twa: 0.3 } }));
      assert.ok(!r.calm && !r.heightCapped && !r.maxFound, 'not calm, not capped, not found');
      assert.strictEqual(r.verdict.so2, 'twa'); assert.ok(r.exceed.so2.twa.toEdge, 'to beyond the end');
      assert.ok(r.exceed.so2.stel.notAssessed && r.exceed.so2.idlh.notAssessed && !r.exceed.so2.twa.notAssessed, 'STEL and IDLH not assessed');
      assert.strictEqual(r.verdict.h2s, 'notAssessed');
      // calm wind keeps its 4.8.1 verdict, and its limits are marked the same way
      r = C({ src: 'vent', h2s: 50, so2: 0, hs: 10, u10: 2, cls: 'D', ta: 68 });
      assert.ok(r.calm && r.maxFound && r.verdict.h2s === 'stel' && r.exceed.h2s.idlh.notAssessed === true, 'calm vent: IDLH not assessed, STEL exceeded: ' + r.verdict.h2s);
      // (e) maximum inside 10 km: the 6.1.1 numbers (written down from a040e6b)
      r = C({ src: 'flare', so2: 400, h2s: 4, heat: 200, frad: 55, hs: 30, u10: 20, cls: 'D', ta: 68 });
      assert.strictEqual(r.peak.so2.ppm, 0.011758534203951362, 'default SO2 maximum');
      assert.strictEqual(r.peak.h2s.ppm, 0.000221031875602811, 'default H2S maximum');
      assert.rel(r.peak.so2.x / FT, 10067.663824961053, 1e-12, 'its distance');
      assert.ok(r.maxFound && !r.extrapolated && r.xEnd_m === 10000 && r.curve.length === 401, 'the 10 km curve');
      assert.ok(!r.exceed.so2.twa.notAssessed && r.verdict.so2 === 'ok', '✓ stays');
    },
  },
  {
    name: 'SA2 dispersion page: no ✓ for a gas whose maximum was not found (page, state, report); extrapolated range named; Use Flare Emissions shows 6 figures and calculates with the exact number; "calculate first" keeps the results',
    wp: WP,
    run(_a, assert, ctx) {
      const app = app0(ctx), S = () => app.win.WTS_state.dispersion, B = '#ds_res';
      open(app, 'dispersion', 'ds_root');
      set(app, { ds_src: 'flare', ds_so2: 2549, ds_h2s: 4, ds_heat: 1054, ds_frad: 55, ds_hs: 65, ds_u10: 10, ds_cls: 'D', ds_ta: 68 }); app.click('ds_calc');
      let v = lines(app, B);
      assert.ok(!v.some((x) => /^✓/.test(x)), 'no ✓ at all: ' + JSON.stringify(v));
      const why = 'the ground-level maximum lies beyond 164,042 ft, the end of the calculated range';
      ['H2S', 'SO2'].forEach((g) => assert.ok(v.indexOf('⚠ ' + g + ' below the TWA: not assessed (' + why + '); the plume model cannot show a safe ground-level concentration here.') !== -1, g + ': ' + JSON.stringify(v)));
      assert.ok(v.some((x) => /^⚠ The ground-level maximum lies beyond 164,042 ft, outside the calculated range \(Briggs curves extrapolated beyond 32,808 ft\)\.$/.test(x)), JSON.stringify(v));
      assert.match(row(app, B, 'SO2 maximum'), /^not found \(highest value in the range 0\.00344 ppm at 164,042 ft\)$/);
      let t = cells(app, B).filter((c) => /^(H2S|SO2)$/.test(c[0]) && c.length === 4);
      assert.strictEqual(t.length, 6, 'six limit rows'); t.forEach((c) => assert.strictEqual(c[3], 'not assessed', c.join(' | ')));
      v.forEach((x) => assert.ok(x.length < 300, 'under 300 characters'));
      let st = S();
      assert.ok(st.maxSO2_ppm === null && st.maxH2S_ppm === null && st.xMaxSO2_ft === null && st.xMaxH2S_ft === null, 'state: no maximum');
      assert.ok(st.assessed === false && st.verdict.so2 === 'notAssessed' && st.verdict.h2s === 'notAssessed' && st.notAssessedWhy === why, 'state verdict: ' + st.notAssessedWhy);
      let rep = JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false }));
      assert.ok(/SO2 below the TWA: not assessed/.test(rep) && /H2S below the TWA: not assessed/.test(rep) && !/stays below the TWA/.test(rep) && !/not reached/.test(rep), 'report');
      // the audit case at 20 mph: the maximum is found beyond the fitted range
      set(app, { ds_u10: 20 }); app.click('ds_calc'); v = lines(app, B);
      assert.ok(v.indexOf('⚠ The ground-level maximum lies at 54,385 ft, outside the range of the Briggs curves (32,808 ft): the curves are extrapolated there.') !== -1, JSON.stringify(v));
      assert.ok(v.indexOf('✓ SO2 stays below the TWA at ground level at every distance (curves extrapolated beyond 32,808 ft).') !== -1, JSON.stringify(v));
      assert.strictEqual(row(app, B, 'SO2 maximum'), '0.00774 ppm at 54,385 ft');
      assert.rel(S().maxSO2_ppm, 0.0077415, 1e-4, 'state maximum'); assert.strictEqual(S().assessed, true);
      // exceeded beyond the old range; exceeded with the maximum not found
      set(app, { ds_so2: 400000, ds_h2s: 0, ds_heat: 200, ds_hs: 0, ds_u10: 5 }); app.click('ds_calc'); v = lines(app, B);
      assert.ok(v.some((x) => x === '⚠ SO2 exceeds the TWA from 101,921 ft to beyond 164,042 ft downwind.'), JSON.stringify(v));
      set(app, { ds_heat: 500, ds_hs: 65, ds_lst: 0.3 }); app.click('ds_calc'); v = lines(app, B);
      assert.ok(v.some((x) => /^⚠ SO2 exceeds the TWA from [\d,]+ ft to beyond 164,042 ft downwind; STEL and IDLH not assessed \(the ground-level maximum lies beyond 164,042 ft/.test(x)), JSON.stringify(v));
      set(app, { ds_lst: 2 });
      noBad(assert, app, 'cases');
      // metric
      const U = app.win.WTS_units; U.setSystem('metric');
      try {
        open(app, 'dispersion', 'ds_root'); app.click('ds_calc'); v = lines(app, B);
        assert.ok(v.some((x) => /lies beyond 50,000 m, outside the calculated range \(Briggs curves extrapolated beyond 10,000 m\)/.test(x)), JSON.stringify(v));
      } finally { U.setSystem('imperial'); }
      // the default page is the 6.1.1 page
      open(app, 'dispersion', 'ds_root');
      set(app, { ds_so2: 400, ds_h2s: 4, ds_heat: 200, ds_hs: 30, ds_u10: 20 }); app.click('ds_calc'); v = lines(app, B);
      assert.strictEqual(row(app, B, 'SO2 maximum'), '0.0118 ppm at 10,068 ft');
      assert.deepStrictEqual(v, ['⚠ Screening only, not a substitute for a site dispersion study. Flat open terrain, steady wind, no buildings, no inversion lid, no dense-gas slumping.',
        '✓ H2S stays below the TWA at ground level at every distance.', '✓ SO2 stays below the TWA at ground level at every distance.']);
      // "calculate first": a line under the buttons, the results stay, and it goes with the next calculation
      const keep = app.win.WTS_state.flareghg; delete app.win.WTS_state.flareghg;
      const before = app.el('ds_res').innerHTML;
      app.click('ds_useflare');
      assert.strictEqual(app.el('ds_res').innerHTML, before, 'the results stay');
      assert.strictEqual(norm(app.el('ds_msg').textContent), '⚠ Open Flare Emissions and calculate first.');
      assert.ok(!/calculate first/.test(JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false }))), 'not in the report');
      app.click('ds_calc'); assert.strictEqual(norm(app.el('ds_msg').textContent), '', 'cleared');
      if (keep) app.win.WTS_state.flareghg = keep;
      // hand-off: the audit numbers 2549.34856 lb/hr and 1053.880825 MMBtu/hr
      app.win.WTS_state.flareghg = app.toWin({ hrs: 1, so2_t: 2549.34856 * 0.45359237 / 1000, h2sUnburned_kg: 0, E_MMBtu: 1053.880825 / 0.9 });
      app.click('ds_useflare');
      assert.strictEqual(app.el('ds_so2').value, '2549.35'); assert.strictEqual(app.el('ds_heat').value, '1053.88');
      assert.rel(S().result.q_gs.so2, 2549.34856 * G_S, 1e-9, 'exact number in the calculation');
      assert.rel(S().result.qh_MMBtuhr, 1053.880825 * 0.45, 1e-9, 'exact heat');
      // typed over: the typed number counts
      app.input('ds_so2', '2549.4'); app.click('ds_calc');
      assert.rel(S().result.q_gs.so2, 2549.4 * G_S, 1e-12, 'typed');
      if (keep) app.win.WTS_state.flareghg = keep; else delete app.win.WTS_state.flareghg;
    },
  },
];
