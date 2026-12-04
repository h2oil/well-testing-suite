// 4.7 — DFIT interpretation confidence (audit dfit_buildup-2, -10, -3).
//   A1 a falloff linear in the α = 1 G-function (independent hand synthetic, closure at G_c 20): the automatic (data-driven
//      α = ½) reading picks just after the ISIP; the α check sees the α = 1 reading is straighter and differs, so the label is
//      capped at low, not calibrated, and the α table carries the α = 1 closure (truth 5,200.1 psia)
//   A2 the same construction on the α = ½ G-function: the α = ½ reading stands (no cap), the table is still there
//   A3 the board on step ③ shows the α table (reference demo)
//   A4 the pipeline ensemble: p_i P50 = the point p_i and the point inside P10–P90; k from the point result's own estimator
//      (conventional-radial demo: band brackets the point and the truth 1 md; before 4.7 P10–P90 0.128–0.582); every
//      P-value display / export says provisional
'use strict';

const WP = 'DF47';
const real = (f) => typeof f === 'function' && !f._dfitStub;
async function settle(app, p) {
  let done = false, val;
  Promise.resolve(p).then((v) => { done = true; val = v; }, (e) => { done = true; val = e; });
  for (let i = 0; i < 4000 && !done; i++) await app.flushAsync(5);
  if (!done) throw new Error('promise did not settle');
  return val;
}

// water, q 5 bbl/min, tp 10 min, falloff p = ISIP − m_G·G(Δt_D) with m_G 150 psi/G to G_c, then a radial impulse after
// closure (p_i 4,500 psia, kh/μ 10); datum TVD 10,000 ft
function handRun(w, alphaTruth, Gc, alphaOpt) {
  const qbpm = 5, tp = 10 / 60, V = qbpm * tp * 60, pi = 4500, khmu = 10, mG = 150, m = 1694.4 * V / khmu;
  const g1 = (d) => 4 / 3 * (Math.pow(1 + d, 1.5) - Math.pow(d, 1.5));
  const g05 = (d) => (1 + d) * Math.asin(1 / Math.sqrt(1 + d)) + Math.sqrt(d);
  const G1 = (d) => alphaTruth === 1 ? 4 / Math.PI * (g1(d) - 4 / 3) : 4 / Math.PI * (g05(d) - Math.PI / 2);
  let lo = 0, hi = 1e4; for (let i = 0; i < 200; i++) { const md = (lo + hi) / 2; if (G1(md) < Gc) lo = md; else hi = md; }
  const dtDc = lo, tc = tp * (1 + dtDc), t0 = tp / 2, pc = pi + m / (tc - t0), isip = pc + mG * Gc;
  const tStart = 0.05, ts = tStart + tp, tEnd = 150, T = [], P = [], Q = [];
  for (let t = 0; t < tStart; t += 1 / 360) { T.push(t); P.push(pi); Q.push(0); }
  for (let t = tStart; t < ts; t += 1 / 3600) { const f = (t - tStart) / tp; T.push(t); P.push(f < 0.3 ? pi + (isip + 300 - pi) * f / 0.3 : isip + 300 - 50 * (f - 0.3)); Q.push(qbpm * 1440); }
  let t = ts + 1 / 3600;
  while (t < tEnd) { const d = (t - ts) / tp; T.push(t); P.push(d <= dtDc ? isip - mG * G1(d) : pi + m / (t - tStart - t0)); Q.push(0); t += Math.max(1 / 3600, (t - ts) * 0.01); }
  const ds = { t: T, p: P, q: Q, name: 'hand', source: 'synthetic', timeUnit: 'h', rateUnit: 'bbl/d', ratePhase: 'water', meta: {} };
  const inputs = w.PRiSM_dfit_inputRanges.defaults(); inputs.datumTvd = 10000; inputs.options.alpha = alphaOpt || 'auto';
  return { run: w.PRiSM_dfit_pipeline(ds, inputs, w.PRiSM_getWell(), null, { seed: 1 }), pc };
}

module.exports = [
  {
    name: 'A1 dfit_buildup-2: α = 1 falloff — automatic reading capped at low (not calibrated) with the α = 1 closure in the α table',
    wp: WP,
    run(app, assert) {
      const w = app.win; if (!real(w.PRiSM_dfit_pipeline)) return;
      const { run, pc } = handRun(w, 1, 20);
      assert.near(pc, 5200.1, 0.2, 'hand truth');
      const c = run.consensus;
      assert.ok(c && c.alpha && Array.isArray(c.alpha.rows), 'α table on the consensus');
      // Before 4.7: closure 8,170 psia labelled high (calibrated, hit rate 0.97) — the pick sits right after the ISIP.
      assert.notEqual(c.confidence, 'high');
      assert.equal(c.calibrated, false, 'no calibrated label');
      assert.equal(c.hitRate, null, 'no hit rate shown');
      assert.equal(c.alpha.sensitive, true);
      const r1 = c.alpha.rows.find((r) => r.alpha === 1);
      assert.near(r1.closure, 5200.1, 50, 'α = 1 closure vs the hand truth');
      assert.near(r1.eta, 20 / (20 + 16 / (3 * Math.PI)), 0.01, 'α = 1 η = G_c/(G_c + 16/(3π)) at G_c 20');
      assert.ok(/provisional — the closure depends on the G-function α/.test(c.label), c.label);
      assert.ok((run.warnings || []).some((x) => x.code === 'ALPHA_SENSITIVE'), 'warning');
      const k11 = c.rules.find((r) => r.id === 'K11');
      assert.ok(k11 && k11.fired === true, 'rule K11 fired');
      // a user-chosen α = 1 is respected and not checked
      const u = handRun(w, 1, 20, 1).run.consensus;
      assert.near(u.value, 5200.1, 50, 'α = 1 run closure'); assert.ok(!u.alpha, 'no α check on a user α');
    },
  },
  {
    name: 'A2 the same construction on the α = ½ G-function: the α = ½ reading stands, no cap',
    wp: WP,
    run(app, assert) {
      const w = app.win; if (!real(w.PRiSM_dfit_pipeline)) return;
      const { run, pc } = handRun(w, 0.5, 20);
      const c = run.consensus;
      assert.near(c.value, pc, 50, 'α = ½ closure vs the hand truth ' + pc);
      assert.equal(c.alpha.sensitive, false);
      assert.ok(!(run.warnings || []).some((x) => x.code === 'ALPHA_SENSITIVE'), 'no α warning');
      assert.ok(c.alpha.rows.find((r) => r.alpha === 0.5).preDecades > c.alpha.rows.find((r) => r.alpha === 1).preDecades, 'α = ½ G-plot straighter for longer');
    },
  },
  {
    name: 'A3 dfit_buildup-10: step ③ closure board shows the α table (closure, G_c, η per α)',
    wp: WP,
    async run(app, assert) {
      const w = app.win; if (!real(w.PRiSM_dfit_pipeline) || !w.PRiSM_dfit_ui) return;
      app.openPRiSM(); w.PRiSM.setMode('dfit'); app.flush(50);
      w.PRiSM_dfit_ui.loadDemo('reference');
      const run = await settle(app, w.PRiSM_dfit_analyse());
      assert.ok(run && run.ok === true, 'reference demo analysed');
      const h = app.document.createElement('div');
      w.PRiSM_dfit_ui.panels['dfit-board'].render(h);
      assert.ok(/id="prism_dfit_alpha_tbl"/.test(h.innerHTML), 'α table rendered');
      assert.ok(/G-function exponent α/.test(h.innerHTML));
      assert.ok(run.consensus.alpha && run.consensus.alpha.sensitive === false, 'reference demo (α = ½ truth) is not α-sensitive');
    },
  },
  {
    name: 'A4 dfit_buildup-3: ensemble re-centred on the point (p_i, k), point inside its band, P-values marked provisional',
    wp: WP,
    run(app, assert) {
      const w = app.win, S = w.PRiSM_dfit_synth; if (!real(w.PRiSM_dfit_pipeline) || !S) return;
      const go = (id) => { const cs = S.cases('quick').find((c) => c.id === id); const mk = S.make(cs, cs.seed || 1); const inp = S.inputsFor(cs, mk); if (inp.datumTvd == null) inp.datumTvd = 10000; return { run: w.PRiSM_dfit_pipeline(mk.ds, inp, S.wellFor(cs, mk), null, { seed: 1 }), truth: mk.truth }; };
      const ref = go('q-reference'), u = ref.run.unc.outputs.pi, piPt = ref.run.aca.pi.value;
      // Before 4.7: P10 4,505 above the point 4,504 (P50 ≈ 4,532).
      assert.ok(u.p10 <= piPt && piPt <= u.p90, 'point p_i inside P10–P90: ' + [u.p10, piPt, u.p90].join(' / '));
      assert.near(u.p50, piPt, 0.02 * (u.p90 - u.p10) + 0.5, 'p_i P50 at the point');
      assert.ok(u.p10 <= ref.truth.pi && ref.truth.pi <= u.p90, 'truth 4,500 inside');
      const ra = go('q-example-a'), k = ra.run.unc.outputs.k, kPt = ra.run.aca.kh.k;
      // Before 4.7: 0.128 / 0.258 / 0.582 md against the point 1.06 and the truth 1.00 (Carter k from CL).
      assert.ok(k.p10 <= kPt && kPt <= k.p90, 'point k inside: ' + [k.p10, kPt, k.p90].join(' / '));
      assert.ok(k.p10 <= ra.truth.k && ra.truth.k <= k.p90, 'truth k inside');
      assert.equal(ref.run.unc.calibrated, false);
      assert.ok(/provisional — not calibrated/.test(ref.run.unc.provisionalNote));
      const sheet = w.PRiSM_dfit_fracSheet(ref.run);
      assert.ok(/provisional — not calibrated/.test(sheet.csv), 'frac sheet says provisional');
      const ex = w.PRiSM_dfit_exportText(ref.run, 'default', {});
      assert.ok(ex && /# P10 \/ P50 \/ P90 are provisional — not calibrated/.test(ex.text), 'export says provisional');
      const rm = w.PRiSM_dfit_reportModel(ref.run, {});
      assert.ok(rm && /P10 \/ P50 \/ P90 are provisional — not calibrated/.test(JSON.stringify(rm)), 'report model says provisional');
    },
  },
  {
    name: 'A4b (4.7 review) Nolte-linear k: the ensemble k is anchored on the reported k — point inside P10–P90 on every lin-mode quick case, P50 at the point with the geometry priors fixed',
    wp: WP, timeoutMs: 300000,
    run(app, assert) {
      const w = app.win, S = w.PRiSM_dfit_synth; if (!real(w.PRiSM_dfit_pipeline) || !S) return;
      let nLin = 0;
      for (const cs of S.cases('quick')) {
        const mk = S.make(cs, cs.seed || 1), inp = S.inputsFor(cs, mk); if (inp.datumTvd == null) inp.datumTvd = 10000;
        const well = S.wellFor(cs, mk), run = w.PRiSM_dfit_pipeline(mk.ds, inp, well, null, { seed: 1 });
        const a = run.aca || {};
        const lin = !(a.kh && a.kh.k > 0) && !(a.match && a.match.best && a.match.best.k > 0) && a.nolte && a.nolte.lin && a.nolte.lin.k > 0;
        const u = run.unc && run.unc.outputs && run.unc.outputs.k;
        if (!lin || !u) continue;
        nLin++;
        const kPt = a.nolte.lin.k;
        // before the review fix q-gas-linear read 0.00227 / 0.00456 / 0.0100 md against the point 7.5e-5 md
        // a range-mode run (two closure families) gives the envelope [P10 low family, P90 high family]
        const lo = Number.isFinite(u.p10) ? u.p10 : (u.envelope ? u.envelope[0] : NaN), hi = Number.isFinite(u.p90) ? u.p90 : (u.envelope ? u.envelope[1] : NaN);
        assert.ok(lo <= kPt && kPt <= hi, cs.id + ': point k inside P10–P90' + (u.envelope && !Number.isFinite(u.p10) ? ' (envelope)' : '') + ': ' + [lo, kPt, hi].join(' / '));
        if (['q-reference', 'q-example-b', 'q-gas-linear'].indexOf(cs.id) >= 0) {
          // the full band is skewed by the geometry priors (h_f triangular towards the barrier: CL ∝ h_f), so P50 sits
          // ≈ 1.4–1.8× the point; with E′ / h_f / h_p fixed the band is centred on the point
          const uf = w.PRiSM_dfit_uncertainty(run, { n: 400, seed: 1, kEstimator: 'point', piSplit: true, inputs: inp, well: well, fixed: ['Ep', 'hf', 'hp'] });
          const kf = uf && uf.outputs && uf.outputs.k;
          assert.ok(kf && Math.abs(kf.p50 / kPt - 1) <= 0.10, cs.id + ': geometry fixed, k P50 within 10 % of the point: ' + (kf && kf.p50) + ' vs ' + kPt);
        }
      }
      assert.ok(nLin >= 6, 'lin-mode quick cases checked: ' + nLin);
    },
  },
];
