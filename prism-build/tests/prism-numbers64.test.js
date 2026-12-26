// 6.4 lane N: statements and inputs of PRiSM that were wrong. Every test has an answer that is known without the page:
// the leak-off model used the other way round (a fall-off made for another rock, then matched), the perforation friction law worked by hand,
// the straight-line regression of ln q on time, the clock of the record, and the vote rule of docs/DFIT-PLAN.md 3.0.
'use strict';
const WP = 'V64-PRISM';
const el = (app, id) => app.document.getElementById(id);
const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const J = (x) => JSON.parse(JSON.stringify(x));
// the text a user sees: closed panes and hidden parts left out
const off = (x) => (x.classList && x.classList.contains('wts-pane-off')) || (x.style && x.style.display === 'none') || x.hidden;
function seen(e) { const f = (x) => (!x || off(x) ? '' : !x.childNodes || !x.childNodes.length ? x.textContent || '' : Array.from(x.childNodes).map((c) => (c.nodeType === 3 ? c.textContent : c.nodeType === 1 ? ' ' + f(c) : '')).join('')); return f(e).replace(/\s+/g, ' ').trim(); }
async function until(app, f) { for (let i = 0; i < 3000 && !f(); i++) { app.flush(20); await new Promise((r) => setImmediate(r)); } app.flush(200); return f(); }
async function settle(app, p) { let done = false, v, err; p.then((x) => { v = x; done = true; }, (e) => { err = e; done = true; }); await until(app, () => done); if (err) throw err; return v; }
const analyse = (app) => settle(app, app.win.PRiSM_analyse(app.toWin({ stay: true })));
const put = (app, id, v) => { app.input(id, v); app.change(id, v); app.flush(200); };
const show = (app, step, id) => { app.win.PRiSM_showView(step, id); app.flush(300); };
const main = (app) => seen(el(app, 'prism_main'));
const run = (app) => app.win.PRiSM_state._dfitRun;
const test = (app) => app.win.PRiSM_dfit_test();
function random(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (seed) => { const r = random(seed); return () => { const u = r() || 1e-12, v = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }; };

// ── DFIT ──
async function example(app, demo) { app.openPRiSM(); app.flush(100); app.win.PRiSM.setMode('dfit'); app.flush(100); app.win.PRiSM_dfit_ui.loadDemo(demo); app.flush(300); return analyse(app); }
function record(app, ds, inputs, well) {
  const W = app.win; app.openPRiSM(); app.flush(100); W.PRiSM.setMode('dfit'); app.flush(100);
  W.PRiSM_commitDataset(app.toWin(ds), app.toWin({ source: 'paste', name: ds.name })); app.flush(300); W.PRiSM_dfit_ui.rebind(); app.flush(100);
  Object.keys(inputs).forEach((k) => W.PRiSM_dfit_ui.setInput(k, inputs[k]));
  if (well) W.PRiSM_setWell(app.toWin(well), app.toWin({ source: 'user' })); app.flush(300);
  return analyse(app);
}
async function match(app, preset) {
  show(app, 4, 'dfit-leakoff'); app.select('prism_dfit_lk_preset', preset); const before = test(app).lk; app.click('prism_dfit_lk_fit');
  await until(app, () => test(app).lk && test(app).lk !== before); return test(app).lk;
}
const lkCard = (app) => seen(el(app, 'prism_dfit_part_leakoff'));
const sb = (app, k) => el(app, 'prism_dfit_sb_' + k).value;
// a rock, a well and a pumping schedule that are not the example of the engine (5 Mpsi, 50 ft, 40 ft, 25 bbl at 5 bbl/min, p_r 4,500 psia)
const ROCK = { Ep: 3e6, nu: 0.22, hf: 100, hp: 80, muCp: 2, k: 0.004, sigmaC: 6200, pr: 4000, VwCw: 0.0015, phi: 0.09, ct: 1.4e-5, muRes: 0.4, pBd: 7600, KIc: 14000 }, V = 130, Q = 10;
const ROCK_INPUTS = { datumTvd: 9000, 'rock.Ep': 3, 'rock.nu': 0.22, 'rock.hf': 100, 'rock.hp': 80, 'fluid.muCp': 2 }, ROCK_WELL = { phi: 0.09, ct: 1.4e-5, mu: 0.4, h: 80 };
function falloff(app) {
  const W = app.win, tp = V / Q / 60, c = Object.assign(J(W.PRiSM_dfit_lkDefaults()), ROCK, { Cw: 0, p0: ROCK.pr, schedule: [{ t: 0, q: Q }, { t: tp, q: 0 }], tEnd: tp + 60 });
  const sim = W.PRiSM_dfit_lkSimulate(app.toWin(c), app.toWin({ grid: 'display' })), t0 = 0.05, t = [], q = [], at = [], n = Math.round(tp * 3600), g = gauss(7);
  for (let s = 0; s <= 180; s += 2) { t.push(s / 3600); q.push(0); at.push(s < 180 ? null : 0); }
  for (let s = 1; s <= n; s++) { t.push(t0 + tp * s / n); q.push(Q); at.push(tp * s / n); }
  for (let dt = 1 / 3600; dt < 60; dt = Math.max(dt + 1 / 3600, dt * 1.03)) { t.push(t0 + tp + dt); q.push(0); at.push(tp + dt); }
  const p = J(W.PRiSM_dfit_lkSample(sim, app.toWin(at.map((x) => (x === null ? 0 : x))))).map((v, i) => (at[i] === null ? ROCK.pr : v) + 0.3 * g());
  return { sim, ds: { t, p, q: q.map((x) => x * 1440), name: 'Known fall-off' } };
}

// ── decline ──
async function rates(app, rows, o) {
  o = o || {}; app.openPRiSM(); app.gotoTab(1); app.flush(100); app.input('prism_data_paste', [o.head || 'time (d),oil rate (STB/d)'].concat(rows.map((r) => r.join(','))).join('\n')); app.click('prism_data_parse'); app.flush(800);
  if (o.well) { app.win.PRiSM_setWell(app.toWin(o.well), app.toWin({ source: 'user' })); app.flush(300); }
  app.win.PRiSM.setMode(o.mode || 'decline'); app.flush(300); return analyse(app);
}
// rates every `step` days, 1,000 STB/d falling with 0.002 1/d unless another law is given, with a relative scatter of `noise`
function series(n, step, noise, seed, f) { const g = gauss(seed || 1), r = []; for (let i = 0; i < n; i++) { const t = 1 + i * step; r.push([t, (f || ((x) => 1000 * Math.exp(-0.002 * x)))(t) * Math.exp((noise || 0) * g())]); } return r; }
const ds = (rows) => ({ t: rows.map((r) => r[0] * 24), q: rows.map((r) => r[1]) });
// ln q = ln qi − Di·t by least squares, with the standard errors of a straight line (n − 2 degrees of freedom)
function line(rows) {
  const n = rows.length, x = rows.map((r) => r[0]), y = rows.map((r) => Math.log(r[1])), mx = x.reduce((a, b) => a + b) / n, my = y.reduce((a, b) => a + b) / n;
  let sxx = 0, sxy = 0, ss = 0; x.forEach((v, i) => { sxx += (v - mx) ** 2; sxy += (v - mx) * (y[i] - my); }); const b = sxy / sxx, a = my - b * mx;
  x.forEach((v, i) => { ss += (y[i] - a - b * v) ** 2; }); const s2 = ss / (n - 2);
  return { qi: Math.exp(a), Di: -b, seDi: Math.sqrt(s2 / sxx), seLnQi: Math.sqrt(s2 * (1 / n + mx * mx / sxx)) };
}
const T51 = 2.0076;      // Student's t, 97.5 %, 51 degrees of freedom
const html = (W) => W.PRiSM_buildReportHTML({ plots: false }).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const texts = (app, key) => { const c = app.document.createElement('canvas'); c.width = 900; c.height = 480; app.win.PRiSM_drawPlot(c, key, app.toWin({ width: 900, height: 480, hover: false })); return Array.from(app.canvasLog(c, 'fillText')).map((x) => String(x[0])); };

module.exports = [
  { name: 'PN1 leak-off model: a fall-off made by the model itself for another rock gives back its k and closure within the stated range; with the values of before it does not', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, K = falloff(app); await record(app, K.ds, ROCK_INPUTS, ROCK_WELL);
    show(app, 4, 'dfit-leakoff'); const from = el(app, 'prism_dfit_lk_from');
    assert.strictEqual(txt(from), 'From the test: closure, p_i, E′, h_f, h_p, μ, φ, c_t, reservoir μ, storage, leak-off, toughness (from the ISIP). Assumed: nothing.');
    ['E′ 3.00 Mpsi', 'h_f 100 ft', 'h_p 80.0 ft', 'reservoir μ 0.400 cp', 'c_t 1.40e-5 1/psi', 'storage 0.00150 bbl/psi'].forEach((x) => assert.includes(from.title, x));
    const lk = await match(app, 'full'), P = lk.fit.params, R = lk.fit.ci95Inflated, inside = (k, v) => assert.within(v, R[k][0], R[k][1], k);
    inside('k', ROCK.k); inside('sigmaC', ROCK.sigmaC); assert.near(P.k, 0.004, 0.00004); assert.near(P.sigmaC, 6200, 1); assert.near(P.pr, 4000, 2); assert.near(P.KIc, 14000, 140); assert.ok(lk.fit.rmse < 0.6, 'the 0.3 psi of noise: ' + lk.fit.rmse);
    // the pumping of the record is in it, not a volume and a rate of three fields
    assert.near(lk.cfg.schedule[0].q, 10, 0.05); assert.near(lk.cfg.schedule[lk.cfg.schedule.length - 1].t * 60, 13, 0.1);
    assert.ok(!/do not determine|does not test/.test(lkCard(app)), lkCard(app).slice(-500));
    // "Falloff only" holds the toughness: near, but the card says that it is no test of the closure
    const F = (await match(app, 'falloff')).fit.params; assert.near(F.sigmaC, 6200, 15); assert.near(F.k, 0.004, 0.0004); assert.match(lkCard(app), /This match does not test the closure: the toughness was held at the value that belongs to 6,201 psia, p_r at 3,998 psia\. The ranges hold for these values only\./);
    // before 6.4: the example of the engine with the volume, the rate and the end of the three fields
    const old = J(W.PRiSM_dfit_lkDefaults()), pr = run(app).prep; old.schedule = [{ t: 0, q: 5 }, { t: 25 / 5 / 60, q: 0 }]; old.tEnd = 300;
    ['full', 'falloff'].forEach((p) => {
      const f = W.PRiSM_dfit_lkFit(app.toWin({ t: J(pr.t), p: J(pr.pw) }), app.toWin(old), p, app.toWin({ seed: 1 }));
      assert.ok(!f.ok || (!('k' in f.params) && Math.abs(f.params.sigmaC - 6200) > 150), p + ': ' + JSON.stringify(f.params));
    });
  } },
  { name: 'PN2 sandbox: its three fields start with the volume and the rate of the test, the quick answers are those of its rock; a typed value stays, an emptied one goes back', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, K = falloff(app); await record(app, K.ds, ROCK_INPUTS, ROCK_WELL); show(app, 4, 'dfit-leakoff');
    assert.strictEqual(['V', 'q', 'tEnd'].map((k) => sb(app, k)).join(' '), '130 10 300');
    // the size and the closing time of the fracture the record was made with
    const box = () => { const o = {}; Array.from(el(app, 'prism_dfit_lk_out').querySelectorAll('.rrow')).forEach((r) => { o[txt(r.children[0])] = parseFloat(txt(r.children[1]).replace(/,/g, '')); }); return o; };
    const E = K.sim.events, b = box(), tc = E.tcMech - E.ts; assert.rel(b['Closure time (h)'], tc, 0.07); assert.rel(b['xf (ft)'], K.sim.xf.ts, 0.03); assert.rel(b['Leaked volume (bbl)'], V, 0.02);
    const old = J(W.PRiSM_dfit_lkDefaults()); old.schedule = [{ t: 0, q: Q }, { t: V / Q / 60, q: 0 }]; old.tEnd = 300; const was = W.PRiSM_dfit_lkQuick(app.toWin(old)); assert.ok(was.xf > 3 * K.sim.xf.ts, 'the same volume in the rock of the engine: ' + was.xf + ' ft');
    app.input('prism_dfit_sb_V', '60'); app.click('prism_dfit_lk_sim'); app.flush(300); assert.strictEqual(sb(app, 'V'), '60'); assert.ok(box()['xf (ft)'] < b['xf (ft)'] * 0.8, 'less volume, a shorter fracture');
    await analyse(app); show(app, 4, 'dfit-leakoff'); assert.strictEqual(sb(app, 'V') + ' ' + sb(app, 'q'), '60 10', 'typed: stays');
    app.input('prism_dfit_sb_V', ''); app.click('prism_dfit_lk_sim'); app.flush(300); assert.strictEqual(sb(app, 'V'), '130', 'emptied: the test again'); assert.near(box()['xf (ft)'], b['xf (ft)'], 1e-9);
  } },
  { name: 'PN3 the line of the card names what is assumed: nothing typed, no closure, no test', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, K = falloff(app), from = () => txt(el(app, 'prism_dfit_lk_from'));
    app.openPRiSM(); app.flush(100); W.PRiSM.setMode('dfit'); app.flush(100); show(app, 4, 'dfit-leakoff');
    if (el(app, 'prism_dfit_lk_from')) assert.match(from(), /^No test analysed: typical values\. E′ 5\.00 Mpsi, h_f 50\.0 ft/);
    await record(app, K.ds, { datumTvd: 9000 }); show(app, 4, 'dfit-leakoff');
    const a = from().split('. Assumed: '); assert.match(a[0], /^From the test: closure, p_i/); assert.ok(!/E′|h_f|h_p|φ|c_t/.test(a[0]), a[0]); ['E′ 5 Mpsi', 'h_f 50 ft', 'h_p 40 ft', 'φ ', 'c_t ', 'reservoir μ '].forEach((x) => assert.includes(a[1], x));
  } },
  { name: 'PN4 an old project keeps its match of the leak-off model as it was and says that it is from before the correction; a new match does not say it, also after a reload; changed inputs mark it', wp: WP, integration: true, timeoutMs: 180000, async run(app, assert, ctx) {
    const W = app.win; await example(app, 'reference'); show(app, 4, 'dfit-leakoff');
    assert.strictEqual(['V', 'q', 'tEnd'].map((k) => sb(app, k)).join(' '), '26.9 5 300');
    // as release 6.3 stored it: start values of the engine, no word of the test, and the sandbox with its typical values
    const T = test(app); T.lk = app.toWin({ cfg: J(W.PRiSM_dfit_lkDefaults()), preset: 'falloff', fit: { params: { Cw: 0.0004321, sigmaC: 6877 }, ci95: { Cw: [0.0003, 0.0006], sigmaC: [6300, 7400] }, ci95Inflated: { Cw: [0.0002, 0.0008], sigmaC: [5764, 7991] }, groups: { Gamma: 9.1, text: 'Old text.' }, chi2: 12, at: '2026-11-20T08:00:00Z' }, gridN: null });
    W.PRiSM_state.dfit.sandbox = app.toWin({ V: 25, q: 5, tEnd: 300 }); W.PRiSM_saveState(); app.flush(3000);
    const again = ctx.loadApp({ storage: app.storage }), X = again.win; again.openPRiSM(); again.flush(500); show(again, 4, 'dfit-leakoff');
    const row = (a) => Array.from(el(a, 'prism_dfit_lk_fit_tbl').querySelectorAll('tbody tr')).map((r) => Array.from(r.children).map(txt).join(' | '));
    assert.includes(row(again).join('\n'), 'Closure stress (psia) | 6,877 | 6,300 – 7,400 | 5,764 – 7,991'); assert.includes(lkCard(again), 'This match is from before a correction (2026-11-20). It took typical values of rock, fluid and pumping, not those of this test. Press Fit again.');
    assert.strictEqual(J(test(again).lk).fit.params.sigmaC, 6877, 'nothing was worked out again'); assert.ok(!('basis' in test(again).lk));
    await analyse(again); show(again, 4, 'dfit-leakoff'); assert.strictEqual(sb(again, 'V'), '26.9', 'a typical value of before was not typed'); assert.includes(lkCard(again), 'from before a correction');
    const lk = await match(again, 'full'); assert.strictEqual(lk.basis, 'test'); assert.ok(!/before a correction|changed after this match/.test(lkCard(again)), lkCard(again).slice(0, 900)); assert.near(lk.fit.params.sigmaC, 7000, 75);
    X.PRiSM_saveState(); again.flush(3000); const third = ctx.loadApp({ storage: again.storage }); third.openPRiSM(); third.flush(500); await analyse(third); show(third, 4, 'dfit-leakoff');
    assert.ok(!/before a correction|changed after this match/.test(lkCard(third)), 'the same inputs give the same start values'); assert.includes(row(third).join('\n'), 'Closure stress (psia)');
    third.win.PRiSM_dfit_ui.setInput('rock.Ep', 4); third.flush(200); await analyse(third); show(third, 4, 'dfit-leakoff'); assert.includes(lkCard(third), 'An input or the closure of the test changed after this match. Press Fit again.');
  } },
  { name: 'PN5 step test by hand: 12 holes of 0.30 in, Cd 0.9 and 9.0 ppg give a = 2.257 psi/(bbl/min)² and 12 open perforations; the page shows the result of the run', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const a = 0.2369 * 9.0 / (12 * 12 * Math.pow(0.30, 4) * 0.9 * 0.9), b = 100, t = [], p = [], q = [], g = gauss(3); assert.near(a, 2.2567, 1e-4); let T = 0;
    for (; T < 0.02; T += 2 / 3600) { t.push(T); p.push(4000); q.push(0); }
    [[0.1, 10], [0.025, 7.5], [0.025, 5], [0.025, 2.5]].forEach(([d, r], i) => { const t0 = T, n = Math.round(d * 1800); for (let k = 0; k < n; k++) { t.push(t0 + k / 1800); q.push(r); p.push(4000 + (i ? 1 : Math.min(1, k / 20)) * (3000 + a * r * r + b * Math.sqrt(r)) + 0.3 * g()); } T = t0 + d; });
    for (let dt = 0; dt < 30; dt = Math.max(dt + 1 / 1800, dt * 1.03)) { t.push(T + dt); q.push(0); p.push(4000 + 2990 * Math.exp(-Math.sqrt(dt) / 2) + 0.3 * g()); }
    await record(app, { t, p, q: q.map((x) => x * 1440), name: 'Step-down by hand' }, { datumTvd: 9000, 'perfs.n': 12, 'perfs.dIn': 0.3, 'perfs.cd': 0.9, 'fluid.rhoPpg': 9 });
    const r = run(app).stepDown; assert.rel(r.a, a, 0.01); assert.rel(r.b, b, 0.02); assert.near(r.nOpen, 12, 0.1); assert.near(r.nOpenBand.p50, 12, 0.15);
    show(app, 2, 'dfit-steps'); assert.includes(main(app), 'Open perforations P10/P50/P90 ' + ['p10', 'p50', 'p90'].map((k) => r.nOpenBand[k].toFixed(1)).join(' / '));
    // without the typed hole and discharge coefficient (0.40 in, 0.62, 8.43 ppg) the same pressures read 9.5 holes
    const bare = app.win.WTS_wellbore.stepDown(app.toWin(J(run(app).events.steps).filter((s) => s.dir === 'down').map((s) => ({ q: s.q, p: s.pSettled, n: s.n, t: s.t1 }))), app.toWin({})); assert.near(bare.nOpen, 9.49, 0.05);
  } },
  { name: 'PN6 an exponential decline: b is at its limit, the ranges of qi and Di are those of the straight line through ln q; table, report and results column say so', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const rows = series(53, 7, 0.003, 2), L = line(rows); await rates(app, rows.map((r) => [r[0], r[1].toFixed(6)])); const f = app.win.PRiSM_getLastFit();
    assert.strictEqual(f.modelKey + ' ' + f.params.b.toFixed(6), 'arps 0.000000'); assert.strictEqual(JSON.stringify(f.atLimit), '{"b":"0 = exponential"}'); assert.rel(f.params.qi, L.qi, 1e-5); assert.rel(f.params.Di, L.Di, 1e-4);
    assert.strictEqual(f.identifiable.qi && f.identifiable.Di, true); assert.rel((f.ci95.Di[1] - f.ci95.Di[0]) / 2, T51 * L.seDi, 0.01); assert.rel(Math.log(f.ci95.qi[1] / f.ci95.qi[0]) / 2, T51 * L.seLnQi, 0.01);
    show(app, 4, 'fit'); const card = main(app); assert.includes(card, 'at its limit (0 = exponential)'); assert.ok(!/not determined/.test(card), card.slice(0, 1200));
    const t = app.win.PRiSM_reportText(); assert.ok(!/Not resolved by the data/.test(html(app.win))); assert.includes(t, '0, at its limit (0 = exponential)'); assert.match(t, /Initial rate qi\t1001 ± 1\.9\t/); assert.match(t, /Initial decline Di\t0\.001999 ± 0\.000009\t/);
    // the values themselves, EUR and AIC are those of the fit with nothing held
    assert.strictEqual(f.atBoundKeys ? Array.from(f.atBoundKeys).join() : 'b', 'b'); assert.ok(f.r2 > 0.9997);
  } },
  { name: 'PN7 what the data do not determine is still said: a short noisy decline, b at its upper limit, and the other decline models', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const W = app.win, fit = (m, r) => W.PRiSM_fitRate(m, app.toWin(ds(r)), app.toWin({})), says = (f) => Object.keys(f.identifiable).filter((k) => !f.identifiable[k]).join(' '), lim = (f) => JSON.stringify(f.atLimit || {});
    // 60 days with 10 % scatter: Di from almost nothing to 0.09 1/d and any b
    const S = fit('arps', series(20, 3, 0.10, 1)); assert.strictEqual(says(S), 'Di b'); assert.strictEqual(lim(S), '{}');
    // steeper than b = 2 allows, with 1 % scatter and a clean one: held only where the data press against the limit
    const U = fit('arps', series(60, 30.4, 0.01, 1, (x) => 1000 / Math.pow(1 + 3 * 0.02 * x, 1 / 3))); if (lim(U) !== '{}') { assert.strictEqual(lim(U), '{"b":"2 = linear flow"}'); assert.near(U.params.b, 2, 1e-6); } else assert.includes(says(U), 'b');
    // stretched exponential: n 1 is the plain exponential, tau = 1/Di; Fetkovich: b and the size are not in an exponential tail
    const E = fit('sepd', series(53, 7, 0)); assert.strictEqual(lim(E), '{"n":"1 = exponential"}'); assert.rel(E.params.tau, 500, 1e-3); assert.ok(E.identifiable.qi && E.identifiable.tau);
    const N = fit('fetkovich', series(53, 7, 0.003, 2)); assert.ok(/\bb\b/.test(says(N)), says(N)); assert.ok(N.ci95.qi && N.ci95.Di, 'qi and Di have a range');
    // a decline that is no limit case is as it was: nothing held, all three determined
    const H = fit('arps', series(60, 30.4, 0, 1, (x) => 1000 / Math.pow(1 + 0.8 * 0.003 * x, 1 / 0.8))); assert.strictEqual(says(H) + lim(H), '{}'); assert.near(H.params.b, 0.8, 1e-4);
    // the report of the short one says it
    await rates(app, series(20, 3, 0.05, 8, (x) => 1000 * Math.exp(-0.02 * x)).map((r) => [r[0], r[1].toFixed(4)])); const f = W.PRiSM_getLastFit(), t = W.PRiSM_reportText(); assert.strictEqual(f.modelKey + ' ' + f.params.b.toFixed(3) + ' ' + says(f) + lim(f), 'arps 0.000 b{}'); assert.ok(f.ci95.b[1] > 0.4, 'any b up to ' + f.ci95.b[1]);
    assert.includes(t, 'b ends at its limit (0 = exponential), but these data leave it open.'); assert.includes(t, 'Decline exponent b\t0 (0 to 0.538)'); assert.includes(html(W), 'Not resolved by the data: b '); show(app, 4, 'fit'); assert.includes(main(app), 'not determined');
    // b held at 2: q_i and D_i lean on each other (r = 0.986) with ranges of 0.2 and 0.5 %. They are results; only a wide range with such a correlation is not
    const T2 = []; for (let d = 1; d <= 987; d += 17) T2.push([d, Math.round(1000 / Math.sqrt(1 + 0.04 * d))]); assert.strictEqual(T2.length, 59);
    await rates(app, T2); const g = W.PRiSM_getLastFit(), u = W.PRiSM_reportText(); assert.strictEqual(says(g) + lim(g), 'b{"b":"2 = linear flow"}'); assert.rel(g.params.qi, 1000, 5e-3); assert.rel(g.params.Di, 0.02, 1e-2);
    assert.ok(!/Not resolved by the data: [^b]/.test(html(W)), 'the line of the PDF'); assert.includes(u, '2 = linear flow'); show(app, 4, 'fit'); assert.ok(!/not determined/.test(main(app)), main(app).slice(0, 900));
    // measured from day 31 on, long after D_i was to be seen: held at 2 as well, D_i 0.09 to 1.3 1/d
    const far = fit('arps', series(60, 17, 0.02, 3, (x) => 1000 / Math.sqrt(1 + 0.4 * (x + 30))).map((r) => [r[0] + 30, r[1]])); assert.strictEqual(says(far) + lim(far), 'qi Di b{"b":"2 = linear flow"}');
  } },
  { name: 'PN8 Rate only: no word of a pressure analysis; the preview says in one line what it needs; Rank models ranks declines', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    const PRESS = /[Ff]ewer than 3 (samples|points)|Δp is measured from|derivative uses elapsed time/;
    // with the flowing pressure in the file, as in the example "Decline of one year": one pressure per rate step
    const W = app.win; await rates(app, series(53, 7, 0.003, 2).map((r) => [r[0], r[1].toFixed(4), 1500]), { head: 'time (d),oil rate (STB/d),pressure (psia)' });
    [[1, 'load'], [1, 'well'], [1, 'rates']].forEach(([s, v]) => { show(app, s, v); assert.ok(!PRESS.test(main(app)), v); });
    W.PRiSM_gotoStep(2); app.flush(300); assert.ok(!PRESS.test(main(app))); assert.includes(main(app), 'Needs at least 3 pressures in one flow period. The decline is fitted to the rates and does not use this preview.');
    show(app, 4, 'fit'); app.click('prism_regress_auto'); await until(app, () => /Ranking done|unavailable|fail/i.test(txt(el(app, 'prism_regress_status')))); assert.match(txt(el(app, 'prism_regress_status')), /Ranking done/);
    assert.ok(Array.from(W.PRiSM_state.autoMatch.ranked).every((r) => W.PRiSM_MODELS[r.modelKey].kind === 'rate'), 'decline models only');
    // the report and the files of a decline do not say it either
    [W.PRiSM_reportText(), html(W), JSON.stringify(W.PRiSM_reportModel()), W.PRiSM_exportXML().xmlString].forEach((x, i) => assert.ok(x.length > 500 && !PRESS.test(x), 'output ' + i));
    // a pressure test keeps the warning
    W.PRiSM.setMode('transient'); app.flush(300); show(app, 1, 'well'); assert.match(main(app), PRESS);
  } },
  { name: 'PN9 units of a decline in the report and its exports: the fit window in hours, the axes of what is drawn, Mscf/d for gas, no pressure rows', wp: WP, integration: true, timeoutMs: 120000, async run(app, assert) {
    // 1 to 365 days, weekly: 24 to 8,760 h
    const W = app.win; await rates(app, series(53, 7, 0.003, 2).map((r) => [r[0], r[1].toFixed(4)])); const row = (t, k) => (t.match(new RegExp('^' + k + ': (.*)$', 'm')) || [])[1];
    const t = W.PRiSM_reportText(); assert.strictEqual(row(t, 'Fit window'), '24.0–8760 h'); assert.ok(!/dimensionless/.test(t), 'no dimensionless parameters in a decline');
    [W.PRiSM_buildReportHTML(app.toWin({ plots: false })), JSON.stringify(W.PRiSM_reportModel())].forEach((x) => { assert.includes(x, '24.0–8760 h'); assert.ok(!/1\.00–365/.test(x)); });
    assert.match(W.PRiSM_buildReportCSV().text, /^t_day,q_stb_d,model_q_stb_d,residual_q_stb_d\r?\n1,996\.9/);      // days here, and the head says so
    const P = {}; Array.from(W.PRiSM_reportModel().plots).forEach((p) => { P[p.key] = [p.xLabel, p.yLabel]; }); assert.strictEqual(P.rateCum[0], 'Cumulative production (STB)'); assert.includes(texts(app, 'rateCum'), 'Cumulative, Np (STB)'); assert.ok(texts(app, 'typeCurve').some((x) => /tD/.test(x)) && !texts(app, 'typeCurve').some((x) => /Time \(days\)/.test(x)));
    put(app, 'prism_strip_tmin', '2000'); put(app, 'prism_strip_tmax', '8000'); await analyse(app); assert.match(row(W.PRiSM_reportText(), 'Fit window'), /^2\d{3}–7\d{3} h$/);
    // a gas well
    const gas = [], g = series(40, 20, 0, 1, (x) => 5000 / Math.pow(1 + 0.6 * 0.003 * x, 1 / 0.6)); g.forEach((r) => gas.push([r[0], r[1].toFixed(4), (1500 + 1500 * Math.exp(-r[0] / 500)).toFixed(2)]));
    await rates(app, gas, { head: 'time (d),gas rate (Mscf/d),pressure (psia)', well: { fluidType: 'gas', pi: 4000, h: 50, phi: 0.12, rw: 0.35, mu: 0.02, ct: 3e-4, B: 0.8 } });
    ['rateSemi', 'rateCum'].forEach((k) => { const x = texts(app, k).join(' | '); assert.includes(x, 'Mscf/d', k); assert.ok(!/STB\/d/.test(x), k + ': ' + x); }); const u = W.PRiSM_reportText(); assert.ok(!/p1hr|p\*|Skin Δm/.test(u), 'no pressure rows'); assert.includes(u, 'Mscf/d');
    // water: STB/d and STB on the page, in the plots, the report and the files (the plots and the report said bbl/d)
    await rates(app, series(53, 7, 0.003, 2).map((r) => [r[0], r[1].toFixed(4)]), { head: 'time (d),water rate (STB/d)', well: { fluidType: 'water' } }); assert.strictEqual(W.PRiSM_getWell().fluid, 'water');
    ['rateSemi', 'rateCum'].forEach((k) => assert.includes(texts(app, k).join(' | '), 'STB', k)); show(app, 4, 'fit'); const w = [main(app), W.PRiSM_reportText(), html(W), JSON.stringify(W.PRiSM_reportModel()), W.PRiSM_buildReportCSV().text, texts(app, 'rateSemi').join(' '), texts(app, 'rateCum').join(' ')];
    w.forEach((x, i) => assert.ok(!/bbl/.test(x), 'output ' + i + ': ' + (/.{60}bbl.{20}/.exec(x) || [''])[0])); assert.includes(w[1], 'STB/d');
  } },
  { name: 'PN10 a closure set by hand as F1, F2 or F4 votes as that family (plan 3.0), as User it does not; the table, the words and the label say it; outside the bounds it does not count', wp: WP, integration: true, timeoutMs: 180000, async run(app, assert) {
    const W = app.win; await example(app, 'reference'); assert.near(run(app).consensus.value, 7003, 1); const set = async (fam, p) => { W.PRiSM_dfit_setPick('closure', app.toWin({ mode: 'user', family: fam, method: 'user', p, dt: null }), app.toWin({ source: 'user', reason: 'known from the offset well' })); app.flush(200); await analyse(app); show(app, 3, 'dfit-closure'); return run(app).consensus; };
    const counts = () => { const o = {}; Array.from(el(app, 'prism_dfit_picks_tbl').querySelectorAll('tbody tr')).filter((r) => r.children.length === 4).forEach((r) => { o[txt(r.children[0])] = txt(r.children[3]); }); return o; };
    let c = await set(null, 6950); assert.strictEqual(c.mode + ' ' + Math.round(c.value) + ' ' + c.calibrated, 'single 7003 true'); assert.includes(main(app), 'Found by the rules: 7,003 psia.'); assert.strictEqual(counts().Compliance, '✓'); assert.near(run(app).frac.chosen.pClosure, 6950, 1e-9);
    c = await set('F1', 6950); assert.near(c.families.F1.p50, 6950, 1e-9); assert.near(c.families.F2.p50, 7003, 1); assert.strictEqual(c.mode + ' ' + c.calibrated + ' ' + c.userVote, 'range false F1'); assert.within(6950, c.range.lo, c.range.hi); assert.within(7003, c.range.lo, c.range.hi);
    assert.match(main(app), /By the rules with your value as F1: 6,946–7,007 psia\./); let n = counts(); assert.strictEqual([n.Compliance, n['By hand'], n.Tangent].join(' '), '– ✓ ✓', JSON.stringify(n)); assert.near(run(app).frac.chosen.pClosure, 6950, 1e-9);
    c = await set('F2', 6950); assert.near(c.families.F2.p50, 6950, 1e-9); assert.near(c.families.F1.p50, 7003, 1); assert.strictEqual(counts().Tangent, '–');
    c = await set('F4', 6950); assert.near(c.families.F4.p50, 6950, 1e-9); assert.near(c.families.F1.p50, 7003, 1); assert.near(c.families.F2.p50, 7003, 1);
    // the report never calls a closure calibrated that a value set by hand went into
    assert.match(W.PRiSM_reportText(), /^Closure: 6,950–7,007 psia \(medium, provisional;/m); assert.ok(!/No user picks or overrides/.test(W.PRiSM_reportText())); app.click('prism_dfit_override_btn'); app.flush(100); assert.strictEqual(el(app, 'prism_dfit_ov_family').value, 'F4', 'the dialog starts with the family in use'); assert.includes(txt(el(app, 'prism_dfit_override')), 'F1, F2 or F4: it also counts as that family when the rules find the closure.'); app.click('prism_dfit_ov_close');
    // one that agrees: the rules would call it high and calibrated, with a value set by hand in it it is not
    c = await set('F1', 7004); assert.strictEqual(c.mode + ' ' + c.confidence + ' ' + c.calibrated, 'single high false'); assert.match(W.PRiSM_reportText(), /^Closure: 7,003 psia \(high, provisional\)/m); assert.strictEqual(W.WTS_state.dfit.labelsCalibrated, false);
    // below the reservoir pressure: used, because the user says so, but no vote
    c = await set('F1', 4300); n = counts(); assert.strictEqual(n['By hand'] + ' ' + n.Compliance, '– ✓', JSON.stringify(n)); assert.near(c.families.F1.p50, 7003, 1); assert.ok(!c.userVote);
  } },
  { name: 'PN11 the match finds the closure of the reference example (7,000 psia) from any start; a record that ends above the closure does not determine it and the card says so by the width of the range', wp: WP, integration: true, timeoutMs: 240000, async run(app, assert) {
    const W = app.win, hand = async (p) => { W.PRiSM_dfit_setPick('closure', p ? app.toWin({ mode: 'user', family: null, method: 'user', p, dt: null }) : null, app.toWin({ source: 'user', reason: 'start value' })); app.flush(200); await analyse(app); };
    await example(app, 'reference'); const A = (await match(app, 'full')).fit; assert.near(A.params.sigmaC, 7000, 75); assert.ok(A.ci95Inflated.sigmaC[1] - A.ci95Inflated.sigmaC[0] <= 150); assert.ok(!/do not determine|does not test/.test(lkCard(app))); assert.match(lkCard(app), /Misfit 24\.9 psi \(rmse\)\. The closure it started from, 7,003 psia, is 2 psi outside the inflated range\./);
    const F = (await match(app, 'falloff')).fit; assert.near(F.params.sigmaC, 7000, 75); assert.within(7003, F.ci95Inflated.sigmaC[0], F.ci95Inflated.sigmaC[1]); assert.includes(lkCard(app), 'This match does not test the closure: the toughness was held at the value that belongs to 7,003 psia, p_r at 4,496 psia. The ranges hold for these values only. Full record fits them too.');
    const tell = () => { show(app, 4, 'dfit-tell'); return txt(el(app, 'prism_dfit_tell_tbl')); }; let t = tell(); assert.includes(t, 'not tested'); assert.ok(!/Closure stress is determined/.test(t), t); await match(app, 'full'); t = tell(); assert.match(t, /Closure stress is determined to ±3\d psi\./);
    await hand(6600); const B = (await match(app, 'full')).fit; assert.near(B.params.sigmaC, A.params.sigmaC, 5, 'the full record does not lean on the start value'); assert.includes(lkCard(app), 'outside the inflated range.');
    // the first 2.5 h only: the fracture is still open
    const D = W.PRiSM_dataset, n = Array.from(D.t).findIndex((x) => x > 2.5), cut = { t: J(D.t).slice(0, n), p: J(D.p).slice(0, n), q: J(D.q).slice(0, n), timeUnit: 'h', rateUnit: D.rateUnit, name: 'Cut' };
    W.PRiSM_commitDataset(app.toWin(cut), app.toWin({ source: 'paste' })); app.flush(300); W.PRiSM_dfit_ui.rebind(); app.flush(100); W.PRiSM_setWell(app.toWin({ phi: 0.06, ct: 1e-5, mu: 0.5 }), app.toWin({ source: 'user' })); await hand(6600);
    await match(app, 'full'); assert.match(lkCard(app), /These data do not determine the closure with this model: (its range is [\d,]+ psi wide|it has no range)\./);
  } },
];
