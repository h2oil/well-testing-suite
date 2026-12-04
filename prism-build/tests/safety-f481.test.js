// 4.8.1 "Review fixes" — lane safety (audit welltest-48-06, welldyn48-02, dfit_buildup-11).
//
// SF1 Dispersion compute (welltest-48-06): the page default flare (SO2 400 / H2S 4 lb/hr, 200 MMBtu/hr, 55 % radiant, tip 30 ft, class D)
//     at 2 mph: 10 m wind 0.894 m/s → calm, release-height wind floored at 1 m/s, final rise 38.71·F^0.6 / 1 = 1,017 m → tip 9.144 m + rise
//     = 1,026.6 m > the ASSUMED mixing height 1,000 m → capped (H(x) = min(h_s + Δh(x), 1,000 m) in the plume equation, hand-checked); the
//     H2S / SO2 verdicts are "notAssessed", never "ok". At 3 mph (1.341 m/s): calm, not floored, not capped (h_eff 767.8 m) → notAssessed.
//     At 5 mph (2.235 m/s) and the page default 20 mph: not calm, not capped → "ok", and every number is the 4.8 law (H = h_s + Δh(x),
//     identity against the independent Briggs / Gaussian re-statement). A large flare at 20 mph is capped although not calm.
// SF2 Dispersion page: the calm case shows "⚠ … below the TWA: not assessed (calm wind, floored at 2.2 mph (1 m/s in metric); plume height capped …)", the
//     calm-wind, floor and mixing-height ⚠ lines, the uncapped height row, no green ✓ and no NaN; the report model carries them; the
//     default 20 mph page keeps "✓ H2S stays below the TWA"; metric mode shows the calm wind in m/s
// SF3 Well Dynamics (welldyn48-02): a step failure forced at 0:05:00 on the oil example (DP_LIMIT, as welldyn-f48 WF2): the Checks show
//     "✗ The run stopped at 0:05:00: the time step failed (pressure change above the limit); …" and "✗ Well state at the end: Stopped (step
//     failed) (last computed: …)", the run summary row "State at the end" reads "Stopped (step failed) at 0:05:00 …", both in the report model;
//     the recorder endState is unchanged; a replay of the run and Reset clear the ✗ lines; a forced engine error reads "Stopped (engine
//     error)"; the audit case (ESP start-up preset failing at 0:00:40 on f1b386d) is checked while it still fails
// SF4 DFIT ↔ Build-up cross-check (dfit_buildup-11) on a real WTS_buildup.run analysis (the reference case, gauge 9,900 ft, datum 10,000 ft,
//     0.35 psi/ft) saved through WTS_buildup.store.saveState: the stored analysis keeps depth at analysis.depth; p* at datum = 4,002.01 +
//     0.35 × 100 = 4,037.01 psia is compared with the DFIT p_i (direct call: Δ −12.99 psi vs 4,050 → consistent ±60.6 psi) and on the
//     DFIT step ④ card (reference demo, p_i 4,496 at 10,000 ft: "Build-up p* 4,037 psia vs DFIT p_i 4,496 psia"); a 9,500 ft datum
//     reads "the datums differ"; the legacy input.depth shape still works
'use strict';

const WP = 'F481S';
const FT = 0.3048, MPH = 0.44704, G_S = 453.59237 / 3600;
const BRIGGS_D = (x) => [0.08 * x / Math.sqrt(1 + 1e-4 * x), 0.06 * x / Math.sqrt(1 + 1.5e-3 * x)];
const ppmOf = (gm3, mw) => gm3 * 1000 * 24.45 / mw;
function plumeD(Qgs, u, x, H) { const [sy, sz] = BRIGGS_D(x); return Qgs / (Math.PI * u * sy * sz) * Math.exp(-H * H / (2 * sz * sz)); }
const BASE = { src: 'flare', so2: 400, h2s: 4, heat: 200, frad: 55, hs: 30, cls: 'D', ta: 68 };
function F_of(heat, frad) { return 9.80665 / (Math.PI * 1004 * 101325 / 287.05) * heat * 1.05505585262e9 / 3600 * (1 - frad / 100); }

let _shared = null;
function app0(ctx) {
  const key = String(ctx.mode);
  if (_shared && _shared.key === key) return _shared.app;
  _shared = { key, app: ctx.loadApp({}) };
  return _shared.app;
}
function open(app, key, root) {
  const b = app.find('.nav-btn[data-p="' + key + '"]');
  if (!b) throw new Error('no ' + key + ' nav button');
  app.click(b);
  if (!app.el(root)) throw new Error(key + ' page did not render');
}
function verdictLines(app, id) {
  return app.findAll('#' + id + ' div').map((d) => String(d.textContent || '').trim()).filter((t) => /^[✓⚠✗]/.test(t) && t.split(/[✓⚠✗]/).length === 2);
}

// ── Well Dynamics helpers (as tests/welldyn-f48.test.js) ──
const plain = (x) => JSON.parse(JSON.stringify(x));
function loadWell(app, k) {
  const g = app.win, ex = g.WTS_wellperf_page.examples()[k];
  const tb = plain(ex.tables); if (tb.pump === 'example') tb.pump = plain(g.WTS_wp_esp.example());
  app.storage.removeItem('wts_wellperf_model');
  g.WTS_wp_model.write(app.toWin(tb));
  app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: ex.scalars }));
  return g.WTS_wp_model.read();
}
const P = (app) => app.win.WTS_welldyn_page;
function openWd(app, k) {
  loadWell(app, k);
  ['wts_page_welldyn', 'wtspref_wd_speed', 'wtspref_wd_tab'].forEach((x) => app.storage.removeItem(x));
  app.hook.nav('home'); app.flush(30);
  app.hook.nav('welldyn'); app.flush(30);
  P(app).build();
}
let TS = 1000;
function playUntil(app, tStop, maxFrames) {
  P(app).speed(1000); P(app).play();
  let n = 0;
  while (P(app).state().playing && n < (maxFrames || 20000)) {
    TS += 100; P(app).frame(TS); n++;
    if (tStop && P(app).sim().state.t >= tStop) { P(app).pause(); break; }
  }
  return n;
}

module.exports = [
  {
    name: 'SF1 dispersion: calm wind (< 2 m/s), the 1 m/s floor and the assumed 1,000 m mixing-height cap make a below-limit gas "not assessed"; above 2 m/s and under the cap the 4.8 numbers (welltest-48-06)',
    wp: WP,
    run(_a, assert, ctx) {
      const C = app0(ctx).win.WTS_dispersion_compute;
      // 2 mph: calm, floored, capped
      let r = C(Object.assign({ u10: 2 }, BASE));
      assert.ok(r.ok, 'ok');
      assert.rel(r.u10_ms, 2 * MPH, 1e-12, '10 m wind');
      assert.rel(r.uRel_ms, 2 * MPH, 1e-12, 'tip below 10 m: release wind = 10 m wind');
      assert.strictEqual(r.u_ms, 1, 'floored at 1 m/s');
      assert.ok(r.calm === true && r.windFloored === true, 'calm and floored');
      const F = F_of(200, 55);
      assert.rel(r.F, F, 1e-9, 'F');
      assert.rel(r.rise_m, 38.71 * Math.pow(F, 0.6) / 1, 1e-9, 'final rise at the floored wind');
      assert.ok(Math.abs(r.rise_m - 1017.4) < 1, 'rise ≈ 1,017 m: ' + r.rise_m);
      assert.strictEqual(r.zi_m, 1000); assert.strictEqual(r.ziAssumed, true);
      assert.match(r.provisional, /^provisional — not verified against a published example$/);
      assert.ok(r.heightCapped === true, 'capped');
      assert.rel(r.hEffUncapped_m, 30 * FT + r.rise_m, 1e-12, 'uncapped height');
      assert.strictEqual(r.hEff_m, 1000, 'effective height capped at 1,000 m');
      assert.rel(r.hEff_ft, 1000 / FT, 1e-12, 'ft');
      // the cap is in the plume equation: at 5 km (final rise reached) H = 1,000 m; at 300 m the gradual rise is below the cap
      const dh300 = 1.6 * Math.pow(F, 1 / 3) * Math.pow(300, 2 / 3) / 1;
      assert.ok(30 * FT + dh300 < 1000, 'gradual rise below the cap at 300 m');
      assert.rel(r.chi('h2s', 5000), ppmOf(plumeD(4 * G_S, 1, 5000, 1000), 34.081), 1e-9, 'H2S at 5 km with H = 1,000 m');
      assert.rel(r.chi('h2s', 300), ppmOf(plumeD(4 * G_S, 1, 300, 30 * FT + dh300), 34.081), 1e-9, 'H2S at 300 m below the cap');
      const t10k = r.table.find((t) => t.x_ft === 10000);
      assert.strictEqual(t10k.H_m, Math.min(30 * FT + t10k.rise_m, 1000), 'table plume height capped');
      assert.ok(!r.exceed.h2s.twa.reached && !r.exceed.so2.twa.reached, 'no TWA exceedance computed');
      assert.strictEqual(r.verdict.h2s, 'notAssessed'); assert.strictEqual(r.verdict.so2, 'notAssessed');
      assert.strictEqual(r.assessed, false);
      // 3 mph: calm, not floored, not capped
      r = C(Object.assign({ u10: 3 }, BASE));
      assert.ok(r.calm && !r.windFloored && !r.heightCapped, '3 mph flags');
      assert.rel(r.u_ms, 3 * MPH, 1e-12, 'not floored');
      assert.rel(r.hEff_m, 30 * FT + 38.71 * Math.pow(F, 0.6) / (3 * MPH), 1e-12, 'h_eff 767.8 m, the 4.8 value');
      assert.strictEqual(r.verdict.h2s, 'notAssessed');
      // 5 mph and 20 mph: not calm, not capped → ok, the 4.8 law exactly
      [5, 20].forEach((u10) => {
        const q = C(Object.assign({ u10 }, BASE)), u = u10 * MPH;
        assert.ok(!q.calm && !q.windFloored && !q.heightCapped && q.assessed, u10 + ' mph flags');
        assert.strictEqual(q.verdict.h2s, 'ok'); assert.strictEqual(q.verdict.so2, 'ok');
        assert.strictEqual(q.hEff_m, 30 * FT + q.rise_m, 'h_eff = h_s + Δh (4.8)');
        q.table.forEach((t) => assert.strictEqual(t.H_m, 30 * FT + t.rise_m, 'table H = h_s + Δh(x) (4.8)'));
        [200, 1000, 5000].forEach((x) => {
          const dh = Math.min(q.rise_m, 1.6 * Math.pow(F, 1 / 3) * Math.pow(x, 2 / 3) / u);
          assert.rel(q.chi('so2', x), ppmOf(plumeD(400 * G_S, u, x, 30 * FT + dh), 64.064), 1e-12, u10 + ' mph SO2 at ' + x + ' m');
        });
      });
      // a TWA exceedance stays an exceedance in calm wind (only the ✓ is downgraded): ground vent, class D, 2 mph
      const v = C({ src: 'vent', h2s: 50, so2: 0, hs: 10, u10: 2, cls: 'D', ta: 68 });
      assert.ok(v.calm && v.exceed.h2s.twa.reached && v.verdict.h2s !== 'notAssessed' && v.verdict.so2 === 'none', 'vent: ' + v.verdict.h2s);
      // a large flare at 20 mph: capped although the wind is not calm
      const big = C(Object.assign({}, BASE, { heat: 20000, u10: 20 }));
      assert.ok(!big.calm && big.heightCapped && big.hEff_m === 1000 && big.verdict.h2s === 'notAssessed', 'large flare capped');
    },
  },
  {
    name: 'SF2 dispersion page: calm wind downgrades the green ✓ to ⚠ "not assessed" with the calm / floor / mixing-height lines, in the report too; 20 mph keeps the ✓ (welltest-48-06)',
    wp: WP,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      open(app, 'dispersion', 'ds_root');
      app.input('ds_u10', '20'); app.click('ds_calc');
      let v = verdictLines(app, 'ds_res');
      assert.ok(v.indexOf('✓ H2S stays below the TWA at ground level at every distance.') !== -1, 'default ✓: ' + JSON.stringify(v));
      assert.ok(!v.some((x) => /not assessed|Calm wind|ASSUMED mixing/.test(x)), 'no calm lines at 20 mph');
      app.input('ds_u10', '2'); app.click('ds_calc');
      v = verdictLines(app, 'ds_res');
      assert.ok(!v.some((x) => /^✓ (H2S|SO2)/.test(x)), 'no green ✓ for H2S / SO2: ' + JSON.stringify(v));
      const why = 'calm wind, floored at 2.2 mph; plume height capped at the assumed mixing height';
      assert.ok(!v.some((x) => /not assessed/.test(x) && /m\/s/.test(x)), 'imperial verdict lines carry no m/s (4.8.1 review)');
      assert.ok(v.indexOf('⚠ H2S below the TWA: not assessed (' + why + '); the plume model cannot show a safe ground-level concentration here.') !== -1, JSON.stringify(v));
      assert.ok(v.indexOf('⚠ SO2 below the TWA: not assessed (' + why + '); the plume model cannot show a safe ground-level concentration here.') !== -1);
      assert.ok(v.some((x) => /^⚠ Calm wind: 10 m wind 2 mph, at release height 2 mph, below about 4\.5 mph\. The Gaussian plume and the Briggs rise do not hold in calm air/.test(x)), 'calm line');
      assert.ok(v.indexOf('⚠ The wind at release height is below the model floor and is taken as 2.2 mph.') !== -1, 'floor line');
      assert.ok(v.indexOf('⚠ Effective height capped at an ASSUMED mixing height of 3,281 ft (provisional — not verified against a published example). No lid reflection or plume penetration is modelled.') !== -1, 'cap line');
      v.forEach((x) => assert.ok(x.length < 300, 'verdict under 300 characters: ' + x.length));
      const rows = app.findAll('#ds_res .rrow').map((r) => String(r.textContent));
      assert.ok(rows.some((x) => /Effective height after final rise\s*3,281 ft \(capped at the assumed mixing height\)/.test(x)), JSON.stringify(rows));
      assert.ok(rows.some((x) => /Effective height without the cap\s*3,368 ft/.test(x)), 'uncapped row');
      assert.ok(!/NaN|Infinity|undefined/.test(String(app.el('pgBody').textContent)), 'no NaN');
      const model = JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false }));
      assert.ok(/H2S below the TWA: not assessed/.test(model) && /ASSUMED mixing height/.test(model) && !/H2S stays below the TWA/.test(model), 'report model');
      // metric: the calm line in m/s
      const U = app.win.WTS_units;
      U.setSystem('metric');
      try {
        open(app, 'dispersion', 'ds_root');
        app.click('ds_calc');
        v = verdictLines(app, 'ds_res');
        assert.ok(v.some((x) => /^⚠ Calm wind: 10 m wind 0\.89 m\/s, at release height 0\.89 m\/s, below about 2 m\/s\./.test(x)), JSON.stringify(v));
        assert.ok(v.some((x) => /ASSUMED mixing height of 1,000 m/.test(x)), 'cap in m');
        assert.ok(v.some((x) => /^⚠ H2S below the TWA: not assessed \(calm wind, floored at 1 m\/s; /.test(x)), 'metric floor in m/s: ' + JSON.stringify(v));
        // the 2 m/s boundary typed in metric (round trip through mph) is not calm; 1.99 m/s is
        app.input('ds_u10', '2'); app.click('ds_calc');
        assert.strictEqual(app.win.WTS_state.dispersion.result.calm, false, '2 m/s typed in metric is not calm');
        app.input('ds_u10', '1.99'); app.click('ds_calc');
        assert.strictEqual(app.win.WTS_state.dispersion.result.calm, true, '1.99 m/s is calm');
      } finally { U.setSystem('imperial'); }
      open(app, 'dispersion', 'ds_root');
      app.input('ds_u10', '20'); app.click('ds_calc');
    },
  },
  {
    name: 'SF3 Well Dynamics: a failed run shows ✗ "The run stopped …" and "Stopped (step failed)" in the Checks, the run summary and the report; Reset clears them (welldyn48-02)',
    wp: WP, integration: true,
    run(_a, assert, ctx) {
      const app = app0(ctx);
      // a forced step failure with a known cause (as welldyn-f48 WF2): the oil example at 0:05:00, DP_LIMIT, no event before it
      openWd(app, 'oil');
      playUntil(app, 300);
      let sim = P(app).sim();
      const t0 = sim.state.t;
      sim.run = function () { sim.ended = true; return { ok: false, t: t0, steps: 0, stopped: 'error', code: 'STEP_FAIL', cause: 'DP_LIMIT' }; };
      P(app).play(); TS += 100; P(app).frame(TS); TS += 100; P(app).frame(TS);
      let st = P(app).state();
      assert.ok(st.fail && st.fail.code === 'STEP_FAIL' && st.fail.t === t0, 'the run stopped on the forced failure');
      const H = Math.floor(t0 / 3600), M = Math.floor((t0 % 3600) / 60), Sx = Math.floor(t0 % 60);
      const hms = H + ':' + String(M).padStart(2, '0') + ':' + String(Sx).padStart(2, '0');
      const vs = P(app).verdicts().map((x) => x.st + ' ' + x.t);
      assert.ok(vs.indexOf('fail ✗ The run stopped at ' + hms + ': the time step failed (pressure change above the limit); the results end there.') !== -1, hms + ' ' + JSON.stringify(vs));
      assert.ok(vs.some((x) => /^fail ✗ Well state at the end: Stopped \(step failed\) \(last computed: [^)]+\)$/.test(x)), JSON.stringify(vs));
      assert.ok(!vs.some((x) => /^ok ✓ Well state at the end/.test(x)), 'no ✓ end state');
      const sum = P(app).summary();
      assert.ok(sum && sum.endState && !/stop/i.test(sum.endState), 'the recorder endState is unchanged: ' + (sum && sum.endState));
      P(app).tab('report'); app.flush(5);
      const rverd = String(app.el('wd_rverd').textContent), rsum = String(app.el('wd_rsum').textContent);
      assert.ok(rverd.indexOf('✗ The run stopped at ' + hms + ': the time step failed (pressure change above the limit)') !== -1, rverd);
      assert.match(rverd, /✗ Well state at the end: Stopped \(step failed\)/);
      assert.ok(rsum.indexOf('State at the endStopped (step failed) at ' + hms + ' (last computed: ') !== -1, rsum.slice(0, 200));
      const model = JSON.stringify(app.win.collectPageReport(app.el('pgBody'), { charts: false }));
      assert.ok(/Stopped \(step failed\)/.test(model) && model.indexOf('The run stopped at ' + hms) !== -1, 'report model carries the failure');
      // a replay file of the failed run opens without the live failure lines (the replay keeps the recorded end state)
      const file = P(app).runFile();
      assert.ok(file && P(app).load(JSON.parse(JSON.stringify(file))).ok, 'replay loaded');
      assert.strictEqual(P(app).state().fail, null, 'loading a replay clears the live failure');
      assert.ok(!P(app).verdicts().some((x) => /Stopped|run stopped/.test(x.t)), 'no failure lines on the replay');
      // Reset clears the lines
      openWd(app, 'oil'); playUntil(app, 300); sim = P(app).sim();
      sim.run = function () { sim.ended = true; return { ok: false, t: sim.state.t, steps: 0, stopped: 'error', code: 'STEP_FAIL', cause: 'NEWTON' }; };
      P(app).play(); TS += 100; P(app).frame(TS); TS += 100; P(app).frame(TS);
      assert.ok(P(app).verdicts().some((x) => /the pressure iteration did not converge/.test(x.t)), 'NEWTON cause named');
      P(app).build(); app.flush(5);
      assert.ok(!P(app).verdicts().some((x) => /Stopped|run stopped/.test(x.t)), 'Reset clears the failure lines');
      // a forced engine error reads "Stopped (engine error)"
      openWd(app, 'oil');
      playUntil(app, 300);
      sim = P(app).sim();
      sim.run = function () { throw new Error('forced'); };
      P(app).play(); TS += 100; P(app).frame(TS); TS += 100; P(app).frame(TS);
      assert.strictEqual(P(app).state().fail && P(app).state().fail.code, 'ENGINE_ERROR');
      const ve = P(app).verdicts().map((x) => x.t);
      assert.ok(ve.some((x) => /^✗ The run stopped at \d+:\d\d:\d\d: the engine stopped with an error; the results end there\.$/.test(x)), JSON.stringify(ve));
      assert.ok(ve.some((x) => /^✗ Well state at the end: Stopped \(engine error\)/.test(x)), JSON.stringify(ve));
      P(app).build();
      assert.strictEqual(P(app).state().fail, null);
      // the audit case (oil example, ESP start-up preset, a real STEP_FAIL at 0:00:40 on f1b386d) — checked only while it still fails, since
      // another lane may fix that engine failure (welldyn48-01)
      openWd(app, 'oil');
      P(app).scenario('espstart');
      playUntil(app, 0, 20000);
      st = P(app).state();
      if (st.fail && st.fail.code === 'STEP_FAIL') {
        const v2 = P(app).verdicts().map((x) => x.t);
        assert.ok(v2.some((x) => /^✗ The run stopped at \d+:\d\d:\d\d: the time step failed/.test(x)) && v2.some((x) => /^✗ Well state at the end: Stopped \(step failed\)/.test(x)), JSON.stringify(v2));
      }
      P(app).build();
    },
  },
  {
    name: 'SF4 DFIT ↔ Build-up cross-check compares p_i with p* on a real WTS_buildup.run analysis saved by the store (depth at analysis.depth) (dfit_buildup-11)',
    wp: WP,
    run(_a, assert, ctx) {
      const app = app0(ctx), w = app.win, B = w.WTS_buildup, f = w.PRiSM_dfit_buildupCheck;
      const inp = B.synth.toInput(B.synth.reference({ days: 30 }));
      inp.depth = { grad: 0.35, gaugeTVD: 9900, datumTVD: 10000 };
      const an = B.run.analyse(inp);
      assert.ok(an && an.ok, 'analysis ran');
      assert.ok(!an.input && an.depth && an.depth.datumTVD === 10000, 'the analysis keeps depth at analysis.depth, no input key');
      app.storage.removeItem('wts_buildup_state');
      const sv = B.store.saveState({ v: 1, input: { depth: inp.depth, well: inp.well }, analysis: an }, {});
      assert.ok(sv.ok, 'saved: ' + JSON.stringify(sv));
      const stored = B.store.loadState().analysis;
      const t = stored.tests.filter((x) => x.status === 'interpreted' && x.result && x.result.final && !x.result.kHeld).slice(-1)[0];
      assert.rel(t.pStarDatum, t.result.final.pStar + 0.35 * 100, 1e-9, 'p* at datum = gauge p* + 0.35 × 100');
      const pStar = t.pStarDatum;
      assert.ok(Math.abs(pStar - 4037.01) < 0.05, 'p* at datum ≈ 4,037.01 psia: ' + pStar);
      // direct call
      const D = { pi: { value: 4050, lo: null, hi: null, label: 'medium' }, k: 40, datumTvd: 10000, h: 50 };
      let r = f(D, stored);
      assert.ok(r.ok && r.available && r.p.compared === true, 'compared: ' + r.p.text);
      assert.strictEqual(r.p.buDatum, 10000);
      assert.strictEqual(r.p.bu, pStar);
      assert.rel(r.p.diff, pStar - 4050, 1e-12, 'Δ');
      assert.rel(r.p.tol, Math.max(50, 0.015 * pStar), 1e-12, 'tolerance 60.6 psi');
      assert.strictEqual(r.p.consistent, true);
      assert.match(r.p.text, /^Build-up p\* 4,037 psia vs DFIT p_i 4,050 psia: Δ -13 psi — consistent \(tolerance ±61 psi\)\.$/);
      // a different build-up datum: not compared, says the datums differ
      const an2 = JSON.parse(JSON.stringify(stored)); an2.depth.datumTVD = 9500;
      r = f(D, an2);
      assert.strictEqual(r.p.compared, false);
      assert.strictEqual(r.p.text, 'p_i / p* not compared: the datums differ (DFIT 10,000 ft, build-up 9,500 ft TVD).');
      // the legacy hand-built shape (input.depth) still reads its depth
      const an3 = JSON.parse(JSON.stringify(stored)); an3.input = { depth: an3.depth }; delete an3.depth;
      assert.strictEqual(f(D, an3).p.compared, true, 'input.depth shape');
      // the DFIT step ④ card on the reference demo (p_i 4,495.6 psia at 10,000 ft)
      const U = w.PRiSM_dfit_ui;
      U.loadDemo('reference');
      assert.ok(U.runFast('test'), 'the fast DFIT pipeline ran');
      assert.strictEqual(w.PRiSM_dfit_test().inputs.datumTvd, 10000);
      const h = app.document.createElement('div'); app.document.body.appendChild(h);
      try {
        w.PRiSM_dfit_renderStep4(h, 'aca');
        const txt = String(h.textContent);
        assert.match(txt, /Cross-check with Build-up Surveillance/);
        assert.ok(!/enter the datum TVD on both pages/.test(txt), 'the datum entered on both pages is found');
        assert.match(txt, /Build-up p\* 4,037 psia vs DFIT p_i 4,496 psia: Δ -45\d psi — differ \(tolerance ±61 psi\)\. A lower p\* is expected after depletion between the tests\./);
      } finally { h.parentNode.removeChild(h); app.storage.removeItem('wts_buildup_state'); }
    },
  },
];
