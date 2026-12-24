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
// SA3 Hydrate target: empty = the outlet temperature and follows it. Outlet of segment 2 from 41 to 75 °F: 6.1.1 kept 27,620.5 cc/min on
//     a GREEN row, now 0 (hydrate at 65.6 °F by Towler-Mokhatab, worked out here). A typed colder target sets rate AND colour; a typed warmer
//     one is named as not used, with the rate of the outlet temperature (38,731.9 cc/min at 30 °F, the 6.1.1 figure: the engine already took
//     the colder of the two). The default page keeps its 6.1.1 figures (27,125.1 and 66,222.1 cc/min).
// SA4 Hydrate records saved by 6.1.1: targets equal to their outlet temperature open empty, other targets stay; imperial and metric; reload.
// SA5 Hydrate upstream P / T: input on segment 1 only, the others show the outlet of the segment before, the heater outlet shows a dash;
//     typed values of old records stay in the record; one message for one wrong pressure; no "slider" in the text.
// SA6 Pipe Service Life: the two INSPECT NOW lines of the page as it opens come from design pressures nobody entered (5,000 psig on
//     Hose → SSV against a Barlow-type MAWP of 3,186 psig, 10,000 psig on SSV → Choke against 7,567 psig — both figures from the 6.1.1
//     page). They are now ⚠ CHECK DESIGN P and the message names the pressure and where it comes from; a typed one is ✗ INSPECT NOW as
//     before. Life and wall checks are untouched (Choke → Heater keeps 9.7 days INSPECT NOW, the page Status ATTENTION).
// SA7 Pipe Service Life table: all twelve input columns fit the page at 1440 and 1280 px (measured in Chromium: 1,084 of 1,084 and 924 of
//     924 px). Here: the sum of the declared minimum widths plus the cell padding of both segment tables is inside 924 px, and Design P / T
//     are the last two columns.
// SA8 Units in labels: .fg-item label is shown in capitals, which turned (µm) into MM and (mL) into ML. The unit now stands in its own
//     span with text-transform:none, and the label text (textContent, reports, help drift checks) is unchanged.
// SA9 Chemical Injection, the audit case (25 MMscf/d, SG 0.68, 20 BPD water, SITHP 5,200, FWHP 4,200, FWHT 125 °F, 900 psig after the
//     choke, separator 850): the air-driven liquid pump cannot deliver 1,137.38 gal/d at 5,250 psig. The verdict cell printed the 999 %
//     placeholder and the advice named an air-driven liquid pump again. Now: "not reachable at this rate", and the advice says that no
//     pump of the list reaches it, not even two in parallel. Where two in parallel DO reach it (2,000 gal/d at 1,200 psig: two electric
//     plunger pumps, 1-1/4 × 1 in, 2 heads, 1,000 gal/d each), the engine checks that before naming them.
// SA10 ESD Hi-Pilot: the page says where the gas rate, temperature and gravity come from (typical worksheet values 39.28 MMscf/d, 23 °F,
//      SG 0.78, or the Well Test Simulator's 10 MMscf/d, 180 °F, SG 0.65) while they are untouched, and the line goes on the first edit of
//      one of them. The heading no longer claims ideal gas, and the name of a third party's workbook is gone from the page and the sources.
// SA11 Drawings: the Liquid Line vent stack (x 615-645) no longer stands over "ATM TANK", and the ESD Lo-Pilot PSL tags are above their
//      taps, not in the band of the equipment names (boxes y 110-150, names at y 134).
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

// ── Hydrate page ──
const HY = '#wts_hydrate_summary';
const SEG2 = 'WH Choke → Heater Inlet';
const thyd = (psig, sg) => { const p = Math.log(psig + 14.696), g = Math.log(sg); return 13.47 * p + 34.27 * g - 1.675 * p * g - 20.35; };
const hyRow = (app, label) => cells(app, HY).find((c) => c[0] === label);
const hyWarn = (app, i) => app.findAll('#hy_warn_' + i + ' div').map((d) => norm(d.textContent));
function hyOpen(app) { app.hook.nav('home'); app.flush(20); app.hook.nav('hydrate'); app.flush(30); if (!app.el('hy_tgt_1')) throw new Error('hydrate did not render'); }
// the record 6.1.1 wrote for the page as it opened: every control, targets filled with the outlet temperatures
const REC611 = () => ({ hy_up_P_0: '2000', hy_up_T_0: '105', hy_dn_P_0: '2000', hy_dn_T_0: '105', hy_tgt_0: '105', wts_hydrate_inj_0: '0.0',
  hy_up_P_1: '2000', hy_up_T_1: '105', hy_dn_P_1: '885', hy_dn_T_1: '41', hy_tgt_1: '41', wts_hydrate_inj_1: '27125.1',
  hy_up_P_2: '885', hy_up_T_2: '180', hy_dn_P_2: '426', hy_dn_T_2: '100', hy_tgt_2: '100', wts_hydrate_inj_2: '0.0',
  hy_up_P_3: '426', hy_up_T_3: '100', hy_dn_P_3: '197', hy_dn_T_3: '-13', hy_tgt_3: '-13', wts_hydrate_inj_3: '66222.1',
  wts_hydrate_inhib: 'methanol', wts_hydrate_q: '25', wts_hydrate_qw: '400', wts_hydrate_sg: '0.78', wts_hydrate_safety: '5' });
const putRec = (app, f) => app.storage.setItem('wts_page_hydrate', JSON.stringify({ v: 1, t: 1, f, tabs: [] }));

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
  {
    name: 'SA3 hydrate target: empty follows the outlet temperature (75 °F: no rate, was 27,620 cc/min on a GREEN row); a typed colder target sets rate and colour; a typed warmer one is named as not used',
    wp: WP,
    run(_a, assert, ctx) {
      const app = app0(ctx), W = app.win;
      app.storage.removeItem('wts_page_hydrate'); hyOpen(app);
      // the page as it opens: the 6.1.1 figures
      assert.deepStrictEqual(cells(app, HY).slice(1), [
        ['Wellhead → WH Choke', '76.8', '105.0', '0.0', '0.0', '0.0', '0.0', 'GREEN'], [SEG2, '65.6', '41.0', '29.6', '31.3', '27125.1', '27125.1', 'RED'],
        ['Heater Outlet → Separator', '55.7', '100.0', '0.0', '0.0', '0.0', '0.0', 'GREEN'], ['Separator BPV', '45.5', '-13.0', '63.5', '52.9', '66222.1', '66222.1', 'RED']]);
      for (let i = 0; i < 4; i++) { assert.strictEqual(app.el('hy_tgt_' + i).value, ''); assert.strictEqual(app.el('hy_tgt_' + i).getAttribute('placeholder'), '= outlet temperature'); }
      // outlet 75 °F, 9.4 °F above the hydrate temperature: nothing to inject
      const T = thyd(885, 0.78); assert.near(T, 65.59, 0.01, 'Towler-Mokhatab by hand');
      set(app, { hy_dn_T_1: 75 }); app.flush(400);
      assert.deepStrictEqual(hyRow(app, SEG2), [SEG2, '65.6', '75.0', '0.0', '0.0', '0.0', '0.0', 'GREEN'], 'was 27,620.5 cc/min on GREEN');
      assert.match(norm(app.el('hy_riskBadge_1').textContent), /^NO HYDRATE RISK/); assert.strictEqual(parseFloat(app.el('wts_hydrate_inj_1').value), 0);
      // a colder target typed: the rate and the colour are those of the target
      set(app, { hy_tgt_1: 41 }); app.flush(400);
      let n = W.WTS_state.hydrate.nodes[1];
      assert.rel(n.depression_required_F, T - (41 - 5), 1e-9, 'depression to 5 °F below the target'); assert.strictEqual(n.T_protect_F, 41);
      assert.strictEqual(n.hydrate_risk, 'red'); assert.ok(n.by_target && n.target_typed && !n.target_unused);
      assert.deepStrictEqual(hyRow(app, SEG2), [SEG2, '65.6', '75.0, target 41.0', '29.6', '31.3', '27620.5', '27620.5', 'RED']);
      assert.strictEqual(norm(app.el('hy_riskBadge_1').textContent), 'HYDRATE RISK at the target 41.0 °F (outlet 75.0 °F)');
      assert.strictEqual(hyWarn(app, 1)[0], 'The rate is worked out for the target 41.0 °F; the outlet temperature is 75.0 °F. Clear the target to use the outlet temperature.');
      // inside the margin
      set(app, { hy_tgt_1: 68 }); app.flush(400); n = W.WTS_state.hydrate.nodes[1];
      assert.strictEqual(n.hydrate_risk, 'yellow', '68 °F is within 5 °F of 65.6 °F'); assert.ok(n.injection_rate_cc_min > 0);
      assert.strictEqual(norm(app.el('hy_riskBadge_1').textContent), 'MARGINAL at the target 68.0 °F (outlet 75.0 °F)');
      // rate and colour never contradict each other: a rate is given exactly when the row is not GREEN
      [40, 60, 65, 66, 70, 70.6, 71, 90, 120].forEach((tg) => [30, 66, 75, 100].forEach((to) => {
        const r = W.WTS_hydrate_compute(app.toWin({ gasFlowRate_MMscfd: 25, waterRate_bpd: 400, gasSG: 0.78, inhibitor: 'methanol',
          nodes: [{ label: 'x', P_upstream_psig: 2000, T_upstream_F: 105, P_downstream_psig: 885, T_downstream_F: to, T_target_F: tg }] })).nodes[0];
        assert.strictEqual(r.hydrate_risk === 'green', Math.min(to, tg) > T + 5, 'colour at outlet ' + to + ', target ' + tg);
        assert.strictEqual(r.injection_rate_cc_min > 0, Math.min(to, tg) < T + 5, 'rate at outlet ' + to + ', target ' + tg);
      }));
      // a warmer target: not used, and said so; the same rate as with an empty target
      set(app, { hy_dn_T_1: 30, hy_tgt_1: 41 }); app.flush(400); n = W.WTS_state.hydrate.nodes[1];
      assert.near(n.injection_rate_cc_min, 38731.9, 0.05, 'the rate for 30 °F'); assert.strictEqual(n.T_protect_F, 30); assert.strictEqual(n.hydrate_risk, 'red');
      assert.strictEqual(hyWarn(app, 1)[0], 'The target 41.0 °F is warmer than the outlet temperature 30.0 °F and is not used: the rate is worked out for 30.0 °F.');
      assert.strictEqual(hyRow(app, SEG2)[2], '30.0 ⚠ target 41.0 not used');
      const rate = n.injection_rate_cc_min; set(app, { hy_tgt_1: '' }); app.flush(400); n = W.WTS_state.hydrate.nodes[1];
      assert.strictEqual(n.injection_rate_cc_min, rate, 'cleared: follows the outlet'); assert.ok(!n.target_typed && !hyWarn(app, 1).some((x) => /target/.test(x)));
      // the pre-4.6.2 method doses for the target alone: a warmer one is too little, and the node says it
      n = W.WTS_hydrate_compute(app.toWin({ method: 'legacy', gasFlowRate_MMscfd: 25, waterRate_bpd: 400, gasSG: 0.78, inhibitor: 'methanol',
        nodes: [{ label: 'x', P_upstream_psig: 2000, T_upstream_F: 105, P_downstream_psig: 885, T_downstream_F: 30, T_target_F: 41 }] })).nodes[0];
      assert.strictEqual(n.warnings[0], '⚠ The dose is worked out for 41.0 °F, this segment runs at 30.0 °F: too little inhibitor.'); assert.strictEqual(n.hydrate_risk, 'red');
      noBad(assert, app, 'hydrate');
    },
  },
  {
    name: 'SA4 hydrate records saved by 6.1.1: a target equal to its outlet temperature opens empty and follows, another one stays as typed with its rate; imperial, metric and after a reload',
    wp: WP,
    run(_a, assert, ctx) {
      [false, true].forEach((metric) => {
        const app = ctx.loadApp({}), U = app.win.WTS_units, w = metric ? 'metric: ' : 'imperial: ';
        try {
          if (metric) U.setSystem('metric');
          putRec(app, REC611()); hyOpen(app);
          for (let i = 0; i < 4; i++) assert.strictEqual(app.el('hy_tgt_' + i).value, '', w + 'target ' + (i + 1) + ' opened empty');
          assert.strictEqual(hyRow(app, SEG2)[5], '27125.1', w + 'same rate as stored'); assert.strictEqual(hyRow(app, 'Separator BPV')[5], '66222.1');
          assert.strictEqual(JSON.parse(app.storage.getItem('wts_page_hydrate')).f.hy_tgt_1, '41', w + 'opening writes nothing');
          set(app, { hy_dn_T_1: metric ? 24 : 75 }); app.flush(400);
          assert.strictEqual(hyRow(app, SEG2)[5], '0.0', w + 'follows the outlet'); assert.strictEqual(hyRow(app, SEG2)[7], 'GREEN');
          assert.strictEqual(JSON.parse(app.storage.getItem('wts_page_hydrate')).f.hy_tgt_1, '', w + 'stored empty after the edit');
          // the page of the fault: outlet changed to 75 °F, target left at 41 °F → the target stays, the stored rate stays, the colour is right
          putRec(app, Object.assign(REC611(), { hy_dn_T_1: '75', wts_hydrate_inj_1: '27620.5' })); app.win.WTS_rerender({ discardPending: true }); app.flush(30);
          assert.near(parseFloat(app.el('hy_tgt_1').value), metric ? 5 : 41, 1e-9, w + 'typed target kept');
          assert.strictEqual(hyRow(app, SEG2)[5], '27620.5'); assert.strictEqual(hyRow(app, SEG2)[6], '27620.5'); assert.strictEqual(hyRow(app, SEG2)[7], 'RED', w + 'was GREEN');
          assert.ok(hyWarn(app, 1).some((x) => /^The rate is worked out for the target/.test(x)));
          // reload: an empty target stays empty, a typed one stays typed
          set(app, { hy_tgt_3: metric ? -20 : -4 }); app.flush(400); app.win.WTS_pageAutosave.flush();
          const b = app.reload();
          try {
            b.hook.nav('hydrate'); b.flush(30);
            assert.strictEqual(b.el('hy_tgt_0').value, '', w + 'empty after the reload'); assert.near(parseFloat(b.el('hy_tgt_3').value), metric ? -20 : -4, 1e-9);
          } finally { b.dispose(); }
        } finally { if (metric) U.setSystem('imperial'); app.dispose(); }
      });
    },
  },
  {
    name: 'SA5 hydrate upstream P and T: input on segment 1 only; the others show the outlet of the segment before, the heater outlet a dash; old records keep their values; one message for one wrong pressure; no slider in the text',
    wp: WP,
    run(_a, assert, ctx) {
      const app = app0(ctx), W = app.win;
      putRec(app, Object.assign(REC611(), { hy_up_P_1: '9000', hy_up_T_1: '40', hy_up_T_2: '150' })); hyOpen(app);
      const ro = (id) => app.el(id).readOnly || app.el(id).hasAttribute('readonly');
      assert.ok(!ro('hy_up_P_0') && !ro('hy_up_T_0'), 'segment 1 is typed');
      [1, 2, 3].forEach((i) => ['P', 'T'].forEach((k) => assert.ok(ro('hy_up_' + k + '_' + i), 'read-only ' + k + (i + 1))));
      const v = (id) => app.el(id).value;
      assert.deepStrictEqual([v('hy_up_P_1'), v('hy_up_T_1'), v('hy_up_P_2'), v('hy_up_T_2'), v('hy_up_P_3'), v('hy_up_T_3')], ['2000', '105', '885', '', '426', '100']);
      assert.strictEqual(app.el('hy_up_T_2').getAttribute('placeholder'), '—', 'heater outlet: not known here');
      assert.match(app.el('hy_up_P_1').getAttribute('title'), /^Taken from the segment before \(its Downstream P\)$/);
      assert.match(app.el('hy_up_T_3').getAttribute('title'), /^Taken from the segment before \(its Downstream T\)$/);
      assert.match(app.el('hy_up_T_2').getAttribute('title'), /^Heater outlet temperature: not needed/);
      set(app, { hy_dn_P_1: 700, hy_dn_T_2: 90 }); app.flush(400);
      assert.deepStrictEqual([v('hy_up_P_2'), v('hy_up_T_3')], ['700', '90'], 'they follow');
      const f = JSON.parse(app.storage.getItem('wts_page_hydrate')).f;
      assert.deepStrictEqual([f.hy_up_P_1, f.hy_up_T_1, f.hy_up_T_2], ['9000', '40', '150'], 'the old values stay in the record');
      // segment 1 still counts (water carried by the gas)
      const r0 = hyRow(app, SEG2)[5]; set(app, { hy_up_P_0: 3000 }); app.flush(400); assert.notStrictEqual(hyRow(app, SEG2)[5], r0, 'inflow pressure counts');
      // one wrong entry, one message
      set(app, { hy_dn_P_0: -5 }); app.flush(400);
      assert.strictEqual(W.WTS_state.hydrate.errors.length, 1, JSON.stringify(W.WTS_state.hydrate.errors)); assert.match(W.WTS_state.hydrate.errors[0], /^Wellhead → WH Choke: a pressure below 0 psig/);
      const info = norm(app.findAll('#wts_hydrate_root .info-bar').map((e) => e.textContent).join(' '));
      assert.ok(!/slider/.test(info) && /raise the local injection rate until/.test(info), info);
      app.storage.removeItem('wts_page_hydrate'); W.WTS_rerender({ discardPending: true }); app.flush(30);
    },
  },
  {
    name: 'SA6 pipe service life: a design pressure nobody entered is ⚠ CHECK DESIGN P naming the pressure and its source; a typed one stays ✗ INSPECT NOW; life and wall checks unchanged',
    wp: WP,
    run(_a, assert, ctx) {
      const app = app0(ctx), W = app.win;
      app.storage.removeItem('wts_pipelife'); app.hook.nav('home'); app.flush(20); app.hook.nav('pipelife'); app.flush(400);
      const stat = (i) => norm(app.el('wts_pl_seg' + i + '_stat').textContent);
      const warns = () => app.findAll('#wts_pl_warns > div').map((d) => norm(d.textContent));
      // the page as it opens: two rows whose MAWP is below an untouched default design pressure
      assert.strictEqual(stat(1), 'CHECK DESIGN P', 'Hose → SSV (was INSPECT NOW)');
      assert.strictEqual(stat(2), 'CHECK DESIGN P', 'SSV → Choke (was INSPECT NOW)');
      assert.strictEqual(stat(3), 'INSPECT NOW', 'Choke → Heater: 9.7 days, a real ✗');
      assert.strictEqual(stat(4), 'MITIGATE'); assert.strictEqual(stat(5), 'HIGH VELOCITY'); assert.strictEqual(stat(0), 'HOSE');
      assert.strictEqual(norm(app.el('wts_pl_minlife').textContent), '9.7 days'); assert.strictEqual(norm(app.el('wts_pl_status').textContent), 'ATTENTION');
      let w = warns();
      assert.ok(w.indexOf('Hose → SSV: ⚠ Max allowable pressure (3186 psig) is below design pressure 5000 psig, the default of this row: column Design P. Enter the design pressure of this segment.') !== -1, JSON.stringify(w));
      assert.ok(w.indexOf('SSV → Choke: ⚠ Max allowable pressure (7567 psig) is below design pressure 10000 psig, the default of this row: column Design P. Enter the design pressure of this segment.') !== -1, JSON.stringify(w));
      assert.ok(!w.some((x) => /is below design \d/.test(x)), 'the old wording is gone');
      let seg = W.WTS_pipelife_lastReport.segments;
      assert.ok(seg[1].check_design_pressure === true && seg[1].ok_to_operate === true && seg[1].design_p_default === true, 'not a ✗');
      assert.ok(seg[3].ok_to_operate === false && seg[3].check_design_pressure === false, 'the life ✗ stays');
      // a typed design pressure, still above the MAWP: ✗ as before, with the "entered" wording
      set(app, { wts_pl_seg1_dp: 4000 }); app.flush(400);
      assert.strictEqual(stat(1), 'INSPECT NOW');
      assert.ok(warns().indexOf('Hose → SSV: Max allowable pressure (3186 psig) is below the design pressure 4000 psig entered in the column Design P.') !== -1, JSON.stringify(warns()));
      seg = W.WTS_pipelife_lastReport.segments;
      assert.ok(seg[1].ok_to_operate === false && seg[1].design_p_entered === true, 'typed = ✗');
      // typed below the MAWP: no message at all
      set(app, { wts_pl_seg1_dp: 3000 }); app.flush(400);
      assert.strictEqual(stat(1), 'OK'); assert.ok(!warns().some((x) => /Hose → SSV: .*design pressure/.test(x)), JSON.stringify(warns()));
      // the engine on its own counts a design pressure as entered (callers outside the page)
      const r = W.WTS_pipelife_segment(app.toWin({ material: '5L-X52', nps_in: 4, schedule_in: '80', measured_WT_in: 0.337, design_pressure_psig: 9000 }));
      assert.ok(r.design_p_entered === true && r.ok_to_operate === false && r.pressure_below_design === true, 'engine default: entered');
      assert.strictEqual(W.WTS_pipelife_segment(app.toWin({ material: '5L-X52', nps_in: 4, schedule_in: '80', measured_WT_in: 0.337, design_pressure_psig: 9000, design_p_entered: false })).ok_to_operate, true);
      noBad(assert, app, 'pipelife');
      app.storage.removeItem('wts_pipelife');
    },
  },
  {
    name: 'SA7 pipe service life table: the twelve input columns fit 1280 px (measured 924 of 924 in Chromium); Design P and Design T are the last two columns',
    wp: WP,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      app.hook.nav('home'); app.flush(20); app.hook.nav('pipelife'); app.flush(400);
      const tbls = app.findAll('#pgBody table.pl-tbl');
      assert.strictEqual(tbls.length, 2, 'both segment tables carry the class');
      const px = (s, k) => { const m = new RegExp(k + ':\\s*(\\d+(?:\\.\\d+)?)px').exec(String(s || '')); return m ? parseFloat(m[1]) : 0; };
      // the input table: declared minimum width of every control + 2 x 4 px cell padding (10 px on the first column, as the page's style block sets it)
      let sum = 0;
      const inRow = tbls[0].querySelectorAll('tbody tr')[0];
      Array.from(inRow.cells).forEach((cell, i) => {
        const ctl = cell.querySelector('input,select');
        const minW = i === 0 ? 88 : px(ctl && ctl.getAttribute('style'), 'min-width');
        assert.ok(minW > 0, 'column ' + (i + 1) + ' has a declared minimum width');
        sum += minW + (i === 0 ? 14 : 8);
      });
      assert.ok(sum <= 924, 'declared minimum ' + sum + ' px fits the 924 px of a 1280 px window');
      tbls.forEach((t, n) => assert.ok(px(t.getAttribute('style'), 'min-width') <= 924, 'table ' + (n + 1) + ' min-width inside 924 px'));
      // the style block that makes the cells narrow
      const css = Array.from(app.findAll('#pgBody style')).map((s) => norm(s.textContent)).join(' ');
      assert.match(css, /\.pl-tbl td,#pgBody \.pl-tbl th\{padding-left:4px;padding-right:4px\}/);
      const heads = Array.from(tbls[0].querySelectorAll('tr')[0].querySelectorAll('th')).map((th) => norm(th.textContent));
      assert.strictEqual(heads.length, 12);
      assert.strictEqual(heads[10], 'Design Ppsig'); assert.strictEqual(heads[11], 'Design T°F');
      assert.deepStrictEqual(heads.slice(7, 10), ['Measuredin', 'Min-specin', 'Failurein'], 'the three wall columns (caption + unit line)');
      assert.match(norm(app.el('pgBody').textContent), /Measured, Min-spec and Failure are wall thicknesses/);
    },
  },
  {
    name: 'SA8 units in labels: (µm) on Pipe Service Life and (mL) on the Chemical Injection calibration keep their own letters; the label text is unchanged',
    wp: WP,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      const lab = (id) => app.el(id).closest('.fg-item').querySelector('label');
      app.hook.nav('home'); app.flush(20); app.hook.nav('pipelife'); app.flush(400);
      let l = lab('wts_pl_dp');
      assert.strictEqual(norm(l.textContent), 'Sand Particle Size (µm)', 'label text unchanged');
      assert.ok(/<span class="u"[^>]*>\(µm\)<\/span>/.test(l.innerHTML), l.innerHTML);
      assert.match(l.querySelector('span.u').getAttribute('style'), /text-transform:\s*none/);
      app.hook.nav('cheminj'); app.flush(900);
      l = lab('cj_cal_ml');
      assert.strictEqual(norm(l.textContent), 'Measured volume drawn down (mL)');
      assert.strictEqual(norm(l.querySelector('span.u').textContent), '(mL)');
      assert.match(l.querySelector('span.u').getAttribute('style'), /text-transform:\s*none/);
      // every Chemical Injection label with a unit in brackets gets the span, and no label text changed
      const labs = app.findAll('#cj_root .fg-item label').filter((x) => /\([^()]*\)\s*$/.test(norm(x.textContent)));
      assert.ok(labs.length > 10, labs.length + ' labels with a unit');
      // a unit-tagged input is relabelled by 22-units (textContent, so the span is dropped there — a host matter, outside this fix)
      const tagged = (x) => { const c = x.closest('.fg-item').querySelector('input,select'); return !!(c && c.getAttribute('data-wts-unit-cat')); };
      const plain = labs.filter((x) => !tagged(x));
      assert.ok(plain.length > 5, plain.length + ' untagged labels with a unit');
      plain.forEach((x) => assert.ok(x.querySelector('span.u'), 'unit span on "' + norm(x.textContent) + '"'));
      // the two labels this page rewrites itself (dose basis, calibration setting) keep the span
      app.select('cj_basis_1', 'ppm_v'); app.flush(300);
      const dose = lab('cj_dose_1');
      assert.strictEqual(norm(dose.textContent), 'Dose (ppm v)');
      assert.strictEqual(norm(dose.querySelector('span.u').textContent), '(ppm v)');
      // the report still carries the whole label
      const rep = JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false }));
      assert.ok(/Gas rate \(MMSCFD\)/.test(rep), 'label with its unit in the report');
    },
  },
  {
    name: 'SA9 Chemical Injection: an unreachable pump prints "not reachable at this rate", and the advice names only what the engine found (two in parallel checked, else none of the listed pumps)',
    wp: WP,
    run(_a, assert, ctx) {
      const app = ctx.loadApp({}), W = app.win, C = W.WTS_cheminj;
      try {
      app.hook.nav('cheminj'); app.flush(900);
      [['cj_qg', 25], ['cj_sg', 0.68], ['cj_qw', 20], ['cj_sithp', 5200], ['cj_fwhp', 4200], ['cj_fwht', 125], ['cj_pck', 900], ['cj_psep', 850]]
        .forEach((p) => app.input(p[0], String(p[1])));
      app.flush(900);
      const ln = W.WTS_state.cheminj.lines[0];
      assert.near(ln.gal_d, 1137.38, 0.02, 'the audit rate');
      const tbl = app.findAll('#cj_res table').map((t) => norm(t.textContent)).find((t) => /Pump options|Share of maximum/.test(t));
      assert.ok(tbl, 'options table');
      assert.ok(/✗ not reachable at this rate/.test(tbl), tbl.slice(-200));
      assert.ok(!/999/.test(norm(app.el('cj_res').textContent)), 'the 999 placeholder is gone from the page');
      const advice = app.findAll('#cj_res div').map((d) => norm(d.textContent)).filter((t) => /^⚠ No feasible pump option/.test(t)).pop();
      assert.strictEqual(advice, '⚠ No feasible pump option (rate-limited: no pump in this list reaches this rate at this pressure, not even two in parallel: lower the dose, the peak factor or the pressure, or use a pump outside this list).');
      assert.ok(!/air-driven/i.test(advice), 'the pump that cannot do it is not named as the remedy');
      // the engine: where two in parallel work, they are named only after the engine has checked them
      const base = { chem: 'meoh', haz: 'no', psup: 100, pReq: 1200, pReqPeak: 1200, pRating: 1500, peakF: 1.2, minF: 0.5, pump: 'plunger_mech' };
      const r = C.pumpOptions(app.toWin(Object.assign({}, base, { rate_gal_d: 2000 })));
      assert.strictEqual(r.ranked.length, 0, 'nothing feasible at the full rate');
      assert.match(r.reason, /^No feasible pump option \(rate-limited: two of the Electric plunger metering pump \(1-1\/4 × 1 in, 2 heads\) in parallel, each at 1,000\.0 gal\/d, would do it/);
      const half = C.pumpOptions(app.toWin(Object.assign({}, base, { rate_gal_d: 1000 })));
      assert.ok(half.ranked.length > 0 && half.ranked.some((o) => o.name === 'Electric plunger metering pump' && o.heads === 2), 'the named option really is feasible at half: ' + JSON.stringify(half.ranked.map((o) => o.name + '/' + o.heads)));
      // a pressure-limited case names no pump of the list
      const pr = C.pumpOptions(app.toWin(Object.assign({}, base, { pReq: 30000, pReqPeak: 30000, pRating: 30000, rate_gal_d: 20 })));
      assert.strictEqual(pr.reason, 'No feasible pump option (pressure-limited: no pump in this list holds 30,000 psig: stage the injection pressure or use a pump outside this list).');
      // below turndown keeps its 6.1.1 wording (cheminj-review R15 pins it)
      const lo = C.pumpOptions(app.toWin(Object.assign({}, base, { pReq: 500, pReqPeak: 500, pRating: 500, rate_gal_d: 0.0005 })));
      assert.ok(/below turndown: dilute in a compatible carrier/.test(lo.reason) && !/parallel/.test(lo.reason), lo.reason);
      noBad(assert, app, 'cheminj');
      } finally { app.dispose(); }
    },
  },
  {
    name: 'SA10 ESD Hi-Pilot: the line under the inputs names where the gas rate, temperature and gravity come from and goes on the first edit; no ideal-gas claim, no third-party workbook name',
    wp: WP,
    run(_a, assert, ctx) {
      // (a) no simulator values in the shared state
      let app = ctx.loadApp({});
      try {
        app.hook.nav('esdhi'); app.flush(300);
        assert.strictEqual(norm(app.el('wts_esdhi_src').textContent),
          'Gas rate, temperature and gravity are the values of a typical worksheet: 39.28 MMscfd, 23 °F, SG 0.78. Open the Well Test Simulator to take its flowing values instead.');
        assert.deepStrictEqual([app.el('wts_esdhi_q').value, app.el('wts_esdhi_temp').value, app.el('wts_esdhi_sg').value], ['39.28', '23', '0.78'], 'the values it names');
        const intro = norm(app.find('#wts_esdhi_root .info-bar').textContent);
        assert.ok(!/assumes ideal gas/.test(intro), intro);
        assert.match(intro, /the time shown is the shorter of the real-gas \(DAK Z\) and the ideal-gas fill/);
        app.click('wts_esdhi_calc'); app.flush(50);
        const rows = app.findAll('#wts_esdhi_results tr').map((r) => norm(r.textContent));
        assert.ok(rows.some((r) => /^Time to reach RV, ideal gas \(Z = 1\)/.test(r)), 'the ideal-gas time stands beside it: ' + JSON.stringify(rows.slice(0, 14)));
        assert.ok(!/CATS/.test(String(app.el('pgBody').textContent)), 'no workbook name on the page');
        assert.match(norm(app.el('wts_esdhi_loc').closest('.fg-item').textContent), /Picks typical worksheet values/);
        // the line goes with the first edit of one of the three
        app.input('wts_esdhi_q', '12'); app.flush(300);
        assert.strictEqual(norm(app.el('wts_esdhi_src').textContent), '', 'gone after the edit');
      } finally { app.dispose(); }
      // (b) with the simulator's values
      app = ctx.loadApp({});
      try {
        app.win.WTS_state = app.win.WTS_state || {};
        Object.assign(app.win.WTS_state, app.toWin({ gasSG: 0.65, gasRate: 10, gasTemp_F: 180 }));
        app.hook.nav('esdhi'); app.flush(300);
        assert.strictEqual(norm(app.el('wts_esdhi_src').textContent),
          'Gas rate, temperature and gravity taken from the Well Test Simulator: 10.00 MMscfd, 180 °F, SG 0.65. Type in one of those fields to use your own value.');
        assert.deepStrictEqual([app.el('wts_esdhi_q').value, app.el('wts_esdhi_temp').value, app.el('wts_esdhi_sg').value], ['10', '180', '0.65']);
        // in Metric the line is in metric units
        const U = app.win.WTS_units; U.setSystem('metric');
        try {
          app.hook.nav('home'); app.flush(20); app.hook.nav('esdhi'); app.flush(300);
          assert.match(norm(app.el('wts_esdhi_src').textContent), /^Gas rate, temperature and gravity taken from the Well Test Simulator: 283\.17 10³ Sm³\/d, 82 °C, SG 0\.65\./);
        } finally { U.setSystem('imperial'); }
      } finally { app.dispose(); }
    },
  },
  {
    name: 'SA11 drawings: the Liquid Line vent stack no longer covers "ATM TANK", and the ESD Lo-Pilot PSL tags stand above their taps, clear of the equipment names',
    wp: WP,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      const texts = (root) => app.findAll(root + ' text').map((t) => ({ t: norm(t.textContent), x: parseFloat(t.getAttribute('x')), y: parseFloat(t.getAttribute('y')) }));
      const rects = (root) => app.findAll(root + ' rect').map((r) => ({ x: parseFloat(r.getAttribute('x')), y: parseFloat(r.getAttribute('y')), w: parseFloat(r.getAttribute('width')), h: parseFloat(r.getAttribute('height')) }));
      app.hook.nav('home'); app.flush(20); app.hook.nav('liquidline'); app.flush(300);
      const tank = texts('#pgBody').find((t) => t.t === 'ATM TANK');
      assert.ok(tank, 'the tank label is there');
      // the vent stack: the 30 x 40 rect above the tank
      const stack = rects('#pgBody').find((r) => r.w === 30 && r.h === 40);
      assert.ok(stack, 'the vent stack');
      // the label is 11 px monospace, about 0.6 em per character, centred on its x
      const half = 'ATM TANK'.length * 11 * 0.6 / 2;
      assert.ok(tank.x + half <= stack.x || tank.x - half >= stack.x + stack.w,
        'the label (x ' + (tank.x - half).toFixed(0) + '…' + (tank.x + half).toFixed(0) + ') is clear of the stack (x ' + stack.x + '…' + (stack.x + stack.w) + ')');
      assert.ok(tank.y < stack.y + stack.h + 1 ? (tank.x + half <= stack.x || tank.x - half >= stack.x + stack.w) : true, 'or below it');
      app.hook.nav('esdlo'); app.flush(300);
      const tt = texts('#wts_esdlo_schematic').length ? texts('#wts_esdlo_schematic') : texts('#pgBody');
      const psl = tt.filter((t) => /^PSL/.test(t.t));
      assert.strictEqual(psl.length, 3, 'three taps: ' + JSON.stringify(tt.map((x) => x.t)));
      const names = tt.filter((t) => ['Wellhead', 'ESD/SSV', 'Sand Filter', 'Choke', 'Heater', 'Separator', 'Flare KO', 'Flare'].indexOf(t.t) !== -1);
      assert.strictEqual(names.length, 8, 'the equipment names');
      const band = names[0].y;
      psl.forEach((p) => assert.ok(p.y <= band - 20, p.t + ' at y ' + p.y + ' is well above the names at y ' + band));
      names.forEach((n) => assert.strictEqual(n.y, band, 'one band of names'));
    },
  },
];
