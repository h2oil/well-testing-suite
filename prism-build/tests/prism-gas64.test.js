// 6.4: a gas test on the pages of PRiSM and in its report. Synthetic tests written in m(p) with the radial-flow solution (m′ = 1637·q·T/(k·h),
// build-up m_ws = m_i − m′·log10((tp+Δt)/Δt)), the m(p) table worked out here by the trapezoidal rule. So the known answers are:
//   Δm_S = 0.8686·m′·S,  FE = (Δm_dd − Δm_S)/Δm_dd  with p* = p_i.
//   GS1  one flow efficiency in the report: the interpretation says what the key results say, and both the known answer (it said 100 % beside a skin of 7)
//   GS2  the reference pressure on step 2 is a pressure; the error of the fit has the unit psi²/cp on the page and in the report; an oil test keeps psi
'use strict';
const WP = 'V64-GAS';
const GAS = { T: 200, sg: 0.7, pi: 5000, h: 30, phi: 0.15, rw: 0.3, Sw: 0.25, q: 5000, k: 10, S: 7 };
const txt = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
function logspace(a, b, n) { const o = []; for (let i = 0; i < n; i++) o.push(Math.pow(10, Math.log10(a) + (Math.log10(b) - Math.log10(a)) * i / (n - 1))); return o; }
function mTable(W, pmax) {
  const C = W.PRiSM_pvt_correlations, sg = GAS.sg, Tpc = 169.2 + 349.5 * sg - 74.0 * sg * sg, Ppc = 756.8 - 131.0 * sg - 3.6 * sg * sg, Tpr = (GAS.T + 459.67) / Tpc;
  const dp = 0.5, n = Math.ceil(pmax / dp), M = new Float64Array(n + 1); let f0 = 0;
  for (let i = 1; i <= n; i++) { const p = i * dp, Z = C.Z_dranchukAbouKassem(Tpr, p / Ppc), f = 2 * p / (C.mu_g_leeGonzalezEakin(sg, GAS.T, Z, p) * Z); M[i] = M[i - 1] + 0.5 * (f0 + f) * dp; f0 = f; }
  return { mOf: (p) => { const j = Math.min(n - 1, Math.floor(p / dp)); return M[j] + (p / dp - j) * (M[j + 1] - M[j]); },
           pOf: (m) => { let lo = 0, hi = n; while (hi - lo > 1) { const k = (lo + hi) >> 1; if (M[k] <= m) lo = k; else hi = k; } return (lo + (m - M[lo]) / (M[lo + 1] - M[lo])) * dp; } };
}
// 50 h of flow, then a build-up of 100 h, as a file: time, pressure, rate
function gas(app, S) {
  app.openPRiSM(); app.gotoTab(1); app.flush(100); const W = app.win;
  const well = { fluid: 'gas', p_res: GAS.pi, T_res: GAS.T, SG_g: GAS.sg, h: GAS.h, phi: GAS.phi, rw: GAS.rw, Sw: GAS.Sw, testType: 'buildup' };
  app.input('prism_data_paste', 'Time (h),Pressure (psia),Rate (Mscf/d)\n0,5000,5000\n1,4000,5000\n2,3990,5000\n3,3980,0'); app.click('prism_data_parse'); app.flush(500); W.PRiSM_setWell(app.toWin(well), app.toWin({ source: 'user' })); app.flush(200);
  const w = W.PRiSM_getWell(), T = mTable(W, 7000), TR = GAS.T + 459.67, m1 = 1637 * GAS.q * TR / (GAS.k * GAS.h), grp = GAS.phi * w.mu * w.ct * GAS.rw * GAS.rw, mi = T.mOf(GAS.pi), tp = 50;
  const mf = (t) => mi - m1 * (Math.log10(GAS.k * t / grp) - 3.2275 + 0.8686 * S), r = ['Time (h),Pressure (psia),Rate (Mscf/d)', '0,5000,' + GAS.q];
  logspace(0.01, tp, 40).forEach((t) => r.push([t.toPrecision(10), T.pOf(mf(t)).toFixed(5), GAS.q].join())); logspace(0.005, 100, 70).forEach((d) => r.push([(tp + d).toPrecision(10), T.pOf(mi - m1 * Math.log10((tp + d) / d)).toFixed(5), 0].join()));
  app.input('prism_data_paste', r.join('\n')); app.click('prism_data_parse'); app.flush(800); W.PRiSM_setWell(app.toWin(well), app.toWin({ source: 'user' })); app.flush(300);
  const dS = 0.8686 * m1 * S, dd = mi - mf(tp); return { FE: (dd - dS) / dd, dpS: T.pOf(mf(tp) + dS) - T.pOf(mf(tp)), pwf: T.pOf(mf(tp)) };
}
function fit(app) {
  const W = app.win, ad = W.PRiSM_getAnalysisData(); W.PRiSM_state.model = 'homogeneous'; const sl = W.PRiSM_semilogAnalysis(ad, W.PRiSM_getWell(), app.toWin({})); W.PRiSM_state.semilog = sl;
  const f = W.PRiSM_fitPhysical('homogeneous', ad, W.PRiSM_getWell(), app.toWin({})); return { f, sl, ad };
}
module.exports = [
  { name: 'GS1 gas build-up with skin 7: interpretation, results beside the page and key results give one flow efficiency, the known one; without the table for m(p) none is given', wp: WP, integration: true, timeoutMs: 120000, run(app, assert) {
    const W = app.win, K = gas(app, 7), r = fit(app); assert.ok(r.ad.pseudo && r.ad.testType === 'buildup', r.ad.reason); assert.ok(r.f.ok, r.f.reason); assert.near(r.f.phys.S, 7, 0.35); assert.rel(r.f.phys.k, GAS.k, 0.04);
    W.PRiSM_setLastFit(r.f); app.flush(500); const I = W.PRiSM_state.interp, m = W.PRiSM_reportData(), s = m.skin; assert.ok(s && s.gas, 'key results go through m(p)');
    assert.near(s.FE, K.FE, 0.02, 'key results ' + s.FE + ' known ' + K.FE); assert.ok(K.FE > 0.2 && K.FE < 0.6, String(K.FE));
    assert.near(I.skin.FE, s.FE, 1e-9, 'interpretation ' + I.skin.FE); assert.near(I.skin.dpS, s.dpS, 1e-6); assert.near(I.skin.dpS, K.dpS, 0.05 * K.dpS); assert.near(I.skin.DR, 1 / s.FE, 1e-6);
    const pct = Math.round(100 * s.FE) + '%'; assert.includes(I.narrative, 'FE ' + pct); assert.doesNotMatch(I.narrative, /FE 100%/); assert.includes(I.headline || I.narrative, pct); assert.ok(!isFinite(I.skin.J), 'no productivity index in STB/d per psi for gas');
    W.PRiSM_state.lastFit = null; const g = W.PRiSM_mpTable; W.PRiSM_mpTable = undefined; try { assert.strictEqual(W.PRiSM_gasSkinRefs(), null); } finally { W.PRiSM_mpTable = g; }
  } },
  { name: 'GS2 the reference pressure on step 2 is a pressure in psia; the error of a gas fit is in psi²/cp in the fit line, its details and the report; an oil test keeps psi; a stored fit without the unit is read right', wp: WP, integration: true, timeoutMs: 120000, run(app, assert) {
    const W = app.win, K = gas(app, 7), r = fit(app); W.PRiSM_setLastFit(r.f); app.flush(500); assert.strictEqual(r.f.dpUnit, 'psi²/cp');
    W.PRiSM_gotoStep(2); app.flush(300); const line = txt(app.find('#prism_fp_root')).match(/p_ref ([0-9.e+,]+) psia/); assert.ok(line, 'the line on step 2'); assert.near(+line[1].replace(/,/g, ''), K.pwf, 1, line[0]);
    const rep = () => { const m = W.PRiSM_reportData(), h = W.PRiSM_buildReportHTML ? W.PRiSM_buildReportHTML(app.toWin({})) : ''; return [m.stats.unit, (String(h).match(/RMSE<\/t[dh]>\s*<td[^>]*>([^<]*)</) || [])[1] || '']; };
    assert.strictEqual(rep()[0], 'psi²/cp'); W.PRiSM_showView(4, 'fit'); app.flush(500); const t = txt(app.find('#pgBody')); assert.match(t, /RMSE [0-9.,e+]+ ?psi²\/cp/); assert.doesNotMatch(t, /RMSE [0-9.,e+]+ psi(?!²)/);
    delete W.PRiSM_state.lastFit.dpUnit; assert.strictEqual(rep()[0], 'psi²/cp', 'a fit stored before'); W.PRiSM_showView(4, 'models'); W.PRiSM_showView(4, 'fit'); app.flush(300); assert.match(txt(app.find('#pgBody')), /RMSE [0-9.,e+]+ ?psi²\/cp/);
    // the example is an oil test
    const b = app; b.gotoTab(1); W.PRiSM_showView(1, 'load'); app.flush(100); app.click('prism_data_demo'); app.flush(200); app.click('prism_data_demo'); app.flush(500); assert.strictEqual(W.PRiSM_getWell().fluid, 'oil'); const o = fit(app); assert.ok(o.f.ok); assert.strictEqual(o.f.dpUnit, undefined);
    W.PRiSM_setLastFit(o.f); app.flush(300); assert.strictEqual(rep()[0], 'psi'); W.PRiSM_showView(4, 'fit'); app.flush(300); assert.match(txt(app.find('#pgBody')), /RMSE [0-9.,e+-]+ ?psi(?!²)/);
  } },
];
