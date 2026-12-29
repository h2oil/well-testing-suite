// Release 6.6, corrections of the engineering check, lane E8: ESD Hi-Pilot, Hydrate, Chemical Injection, H2S Exposure and the three choke pages.
// Every number here is worked out in the test on its own way, not with the function under test.
//   A7 / A10  esdhi: RV or pilot above the MAWP is no pass; the time with the gas warming up judges (own energy balance, Peng-Robinson)
//   A9        cheminj: the relief-valve band ends at the flowhead class while no lowest MAWP is entered
//   B9        chokeperf, choke, chokeflow: no more than the bean passes as liquid alone
//   B12       chokeflow: oil and water together, critical flow only
//   E8.m1     hydrate: the gas at the wellhead is judged · E8.m2 h2sroe: no circle of 100 ppm for a gas with less · E8.m3 beans 2 to 192
'use strict';
const F = require('./_ui63-frame');
const WP = 'V66G';
const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const user = (app, e) => { e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(500); };
const enter = (app, id, v) => { const e = app.$(id); F.type(app, e, v); user(app, e); };
const pick = (app, id, v) => { const e = app.$(id); e.value = v; e.dispatchEvent(new app.win.CustomEvent('input', { bubbles: true, detail: { user: true } })); user(app, e); };
const report = (app) => JSON.stringify(app.win.WTS_reportModel.page({}));
const lines = (app) => Array.from(app.$('pgBody').querySelectorAll('.pgk-l,.hy-l')).map(txt);
const has = (app, re) => lines(app).filter((l) => re.test(l));
const tiles = (app) => Array.from(app.$('pgBody').querySelectorAll('.wts-a')).map((a) => ({ t: txt(a), c: a.className }));
const tile = (app, name) => tiles(app).filter((a) => a.t.indexOf(name) === 0)[0];
const row = (app, box, name) => { const r = Array.from(app.$(box).querySelectorAll('.rrow')).filter((x) => txt(x.querySelector('.rl')).indexOf(name) === 0)[0]; return r ? txt(r.querySelector('.rv')) : null; };
const cell = (app, box, name) => { const r = Array.from(app.$(box).querySelectorAll('tr')).filter((x) => x.cells.length > 1 && txt(x.cells[0]) === name)[0]; return r ? txt(r.cells[1]) : null; };
const num = (s) => parseFloat(String(s).replace(/at most /, '').replace(/,/g, ''));
const metric = (app, on) => { app.win.WTS_units.setSystem(on ? 'metric' : 'imperial'); app.flush(500); const K = app.win.WTS_pageKit.get(); if (K && K.after) K.after(); };      // a browser dresses new results by itself, the test page has no observer
const short = (app, assert, l) => assert.ok(l.length < 300, l.length + ' characters: ' + l);

// ── a closed section that is filled with gas at its own temperature, no heat to the steel: Peng-Robinson and an energy balance (SI) ──
function fill(o) {      // {V ft3, tF, q MMscfd, sg, p1, p2 psig} → {iso, warm} seconds
  const R = 8.31446, Tc = (169.2 + 349.5 * o.sg - 74 * o.sg * o.sg) / 1.8, Pc = (756.8 - 131 * o.sg - 3.6 * o.sg * o.sg) * 6894.757, w = 0.02, m = 0.37464 + 1.54226 * w - 0.26992 * w * w;
  const b = 0.0778 * R * Tc / Pc, al = (T) => Math.pow(1 + m * (1 - Math.sqrt(T / Tc)), 2), a = (T) => 0.45724 * R * R * Tc * Tc / Pc * al(T), da = (T) => -0.45724 * R * R * Tc * Tc / Pc * m * Math.sqrt(al(T) / (T * Tc));
  const P = (T, v) => R * T / (v - b) - a(T) / (v * v + 2 * b * v - b * b);
  const vol = (T, p) => { let lo = b * 1.02, hi = 50 * R * T / p; for (let i = 0; i < 200; i++) { const x = (lo + hi) / 2; if (P(T, x) > p) lo = x; else hi = x; } return (lo + hi) / 2; };
  const cv = (o.sg > 0.7 ? 8.36 : 7.54) * 4.1868, U = (T, v) => cv * T + (T * da(T) - a(T)) / (2 * Math.SQRT2 * b) * Math.log((v + (1 + Math.SQRT2) * b) / (v + (1 - Math.SQRT2) * b));
  const V = o.V * 0.0283168, T0 = (o.tF + 459.67) / 1.8, pa = (g) => (g + 14.7) * 6894.757, ndot = o.q * 1e6 / 86400 * 0.0283168 * 101353 / (R * 288.706);
  const n1 = V / vol(T0, pa(o.p1)), n2 = V / vol(T0, pa(o.p2)), v2 = vol(T0, pa(o.p2)), hIn = U(T0, v2) + pa(o.p2) * v2;
  let n = n1, E = n1 * U(T0, V / n1), t = 0; const dt = 0.002, u0 = (T, nn) => U(T, V / nn);
  for (let k = 0; k < 1e5; k++) {
    n += ndot * dt; E += ndot * dt * hIn; t += dt; let lo = T0 - 5, hi = T0 + 300; for (let i = 0; i < 50; i++) { const x = (lo + hi) / 2; if (u0(x, n) < E / n) lo = x; else hi = x; }
    if (P((lo + hi) / 2, V / n) >= pa(o.p2)) break;
  }
  return { iso: (n2 - n1) / ndot, warm: t };
}
// liquid alone through a bean: Cd·A·√(2Δp/ρ) from lbm, ft and s
const alone = (s64s, sg, dp, cd) => { const A = 1 / Math.sqrt(s64s.reduce((x, s) => x + 1 / Math.pow(Math.PI / 4 * Math.pow(s / 64 / 12, 2), 2), 0)); return (cd || 0.85) * A * Math.sqrt(2 * 32.174 * 144 * dp / (62.37 * sg)) * 86400 / 5.614583; };
const gilbert = (p, s, glr) => p * Math.pow(s, 1.89) / (435 * Math.pow(glr / 1000, 0.546));
const NEW = /NOT SURE|NOT PROTECTED|Wellhead: |flowhead class|upper limit|even as liquid alone|cannot give/;

module.exports = [
  {
    name: 'A7 esdhi: a relief valve above 105 % of the MAWP or a hi-pilot above it is NOT PROTECTED, whatever the time; between 90 and 100 % the caution stays', wp: WP,
    run(app, assert) {
      F.go(app, 'esdhi'); enter(app, 'wts_esdhi_rd', 1440);
      const box = () => txt(app.$('wts_esdhi_results')), first = () => txt(app.$('wts_esdhi_results').firstElementChild);
      assert.strictEqual(first(), '✗ NOT PROTECTED — the RV opens at 1440 psig, above the section MAWP 125 psig. The section passes its MAWP before the RV opens.'); short(app, assert, first());
      assert.ok(!/PASS/.test(box()) && !/PASS/.test(tiles(app).map((x) => x.t).join()), 'no PASS anywhere'); assert.ok(/NOT PROTECTED/.test(tile(app, 'Hi-pilot').t)); assert.ok(/none passes/.test(tile(app, 'Highest setting').t));
      assert.ok(!tiles(app).some((x) => /\bis-ok\b|--ok\b/.test(x.c)), 'no green tile: ' + tiles(app).map((x) => x.c).join('|')); assert.strictEqual(app.win.WTS_state.esdHiPilot.pass, false);
      assert.match(report(app), /NOT PROTECTED — the RV opens at 1440 psig/);
      enter(app, 'wts_esdhi_hp', 1000); assert.match(first(), /Also the Hi-Pilot trips at 1000 psig, above the section MAWP 125 psig\.$/);
      enter(app, 'wts_esdhi_hp', 128); enter(app, 'wts_esdhi_rd', 130); enter(app, 'wts_esdhi_q', 0.5);      // RV 104 %: allowed for a second valve, the pilot is not
      assert.strictEqual(first(), '✗ NOT PROTECTED — the Hi-Pilot trips at 128 psig, above the section MAWP 125 psig.'); assert.ok(/112 psig/.test(tile(app, 'Highest setting').t));
      enter(app, 'wts_esdhi_hp', 112); assert.match(first(), /^✓ PASS/); assert.match(box(), /Caution — RV set pressure \(130 psig\) is above MAWP/);
      enter(app, 'wts_esdhi_rd', 125); enter(app, 'wts_esdhi_q', 2); enter(app, 'wts_esdhi_hp', 118); assert.match(first(), /^✓ PASS/); assert.match(box(), /Caution — Hi-Pilot \(118 psig\) is less than 10 % below MAWP/);
      metric(app, true); enter(app, 'wts_esdhi_rd', 9900); assert.match(first(), /the RV opens at 9900 kPa\(g\), above the section MAWP 862 kPa\(g\)/); assert.match(report(app), /NOT PROTECTED — the RV opens at 9900 kPa/);
      // the MAWP of 125 psig stands as 862 kPa(g) on the screen: a pilot typed as 862 is at the MAWP, not above it
      enter(app, 'wts_esdhi_rd', 900); enter(app, 'wts_esdhi_q', 0.03); enter(app, 'wts_esdhi_hp', 862); assert.match(first(), /^✓ PASS/); assert.match(box(), /Caution — Hi-Pilot \(862 kPa\(g\)\) is less than 10 % below MAWP/); assert.ok(!/ABOVE MAWP/.test(box()));
      enter(app, 'wts_esdhi_hp', 866); assert.strictEqual(first(), '✗ NOT PROTECTED — the Hi-Pilot trips at 866 kPa(g), above the section MAWP 862 kPa(g).');
    },
  },
  {
    name: 'A7 esdhi: values stored by an older release open as they are, with the ✗', wp: WP,
    run(app, assert) {
      F.go(app, 'esdhi'); enter(app, 'wts_esdhi_rd', 1440); app.win.WTS_pageAutosave.flush(); const b = app.reload(); F.go(b, 'esdhi');
      assert.strictEqual(b.$('wts_esdhi_rd').value, '1440'); assert.match(txt(b.$('wts_esdhi_results').firstElementChild), /^✗ NOT PROTECTED/);
      // the module summary: the present result, and one of a project file saved before 6.6 (pass without a verdict) is no green PASS
      const S = b.win.WTS_state, Q = b.win.WTS_quickReport; Q.setModules(b.toWin(['esdhi'])); const sum = () => Q.preview(); assert.match(sum(), /NOT PROTECTED/); assert.match(sum(), /gas warming up/);
      S.esdHiPilot = b.toWin({ pass: true, marginSeconds: 46.59, hiPilotSetting_psig: 1000, rdSetting_psig: 1440, mawp_psig: 125, timeToReachRV_s: 51.59, esdResponseTime_s: 5, gasReleasedToAtmosphere_scf: 0 });
      assert.match(sum(), /PASS OF AN OLDER RELEASE: CALCULATE AGAIN/); assert.ok(!/>PASS</.test(sum()));
    },
  },
  {
    name: 'A10 esdhi: the time with the gas warming up (own energy balance) judges; the advised setting passes when it is typed, in both unit systems', wp: WP,
    run(app, assert) {
      const box = () => txt(app.$('wts_esdhi_results')), first = () => txt(app.$('wts_esdhi_results').firstElementChild), sec = (n) => num(cell(app, 'wts_esdhi_results', n));
      const near = (own, tag) => { const iso = sec('Time to reach RV'), warm = sec('Time to reach RV, gas warming up'); assert.within(iso, own.iso * 0.955, own.iso * 1.045, tag + ' constant ' + own.iso); assert.within(warm, own.warm * 0.90, own.warm * 1.03, tag + ' warming ' + own.warm.toFixed(2) + ' page ' + warm); };
      F.go(app, 'esdhi'); enter(app, 'wts_esdhi_hp', 10); near(fill({ V: 292, tF: 23, q: 39.28, sg: 0.78, p1: 10, p2: 125 }), '10 psig'); assert.match(first(), /^⚠ NOT SURE/); assert.match(first(), /No Hi-Pilot is low enough: make the ESD faster\.$/);
      enter(app, 'wts_esdhi_hp', 112); enter(app, 'wts_esdhi_q', 2); near(fill({ V: 292, tF: 23, q: 2, sg: 0.78, p1: 112, p2: 125 }), 'q 2'); assert.match(first(), /^✓ PASS/); assert.strictEqual(tile(app, 'Time to reach RV').t, 'Time to reach RV, warm' + sec('Time to reach RV, gas warming up').toFixed(2) + ' s');
      pick(app, 'wts_esdhi_loc', 'separator_inlet'); enter(app, 'wts_esdhi_sg', 0.65); enter(app, 'wts_esdhi_hp', 1000); enter(app, 'wts_esdhi_q', 34);
      near(fill({ V: 77, tF: 100, q: 34, sg: 0.65, p1: 1000, p2: 1440 }), 'separator'); assert.near(sec('Time to reach RV'), 7.34, 0.02); assert.near(sec('Time to reach RV, gas warming up'), 4.62, 0.03);
      assert.strictEqual(first(), '⚠ NOT SURE — the gas warms up while it is pressed together. Then the RV is reached in about 4.6 s, inside the 5.0 s response. Lower the Hi-Pilot or make the ESD faster.'); short(app, assert, first());
      assert.ok(!/PASS —/.test(box())); assert.ok(/NOT SURE/.test(tile(app, 'Hi-pilot').t)); assert.match(report(app), /NOT SURE — the gas warms up/); assert.match(report(app), /assumption/);
      let n = 0; [false, true].forEach((m) => { metric(app, m); [['separator_inlet', 20], ['separator_inlet', 34], ['heater_shell', 4.2], ['heater_shell', 9], ['heater_tubes', 0.2]].forEach(([loc, q]) => {
        const set = () => { pick(app, 'wts_esdhi_loc', loc); const e = app.$('wts_esdhi_q'); app.win.WTS_units.applyCanonical(e, q); if (!m) e.value = String(q); user(app, e); }; set(); if (/^✓/.test(first())) return;
        const a = /drop the Hi-Pilot to ≤ (\d+) /.exec(box()), c = /response time below ([\d.]+) s/.exec(box()); if (a) { n++; enter(app, 'wts_esdhi_hp', a[1]); assert.match(first(), /^✓ PASS/, loc + ' ' + q + ' at ' + a[1]); set(); }
        enter(app, 'wts_esdhi_tresp', c[1]); assert.match(first(), /^✓ PASS/, loc + ' ' + q + ', response ' + c[1]); enter(app, 'wts_esdhi_tresp', 5);
      }); }); assert.ok(n >= 6, 'settings tried: ' + n);
    },
  },
  {
    name: 'A9 cheminj: the relief band ends at the flowhead class while no MAWP is entered; ⚠ when the class leaves no room; behind the choke as before', wp: WP,
    run(app, assert) {
      F.go(app, 'cheminj'); const band = () => { const r = Array.from(app.$('pgBody').querySelectorAll('.rrow')).filter((x) => /^Relief-valve set band/.test(txt(x)))[0]; return txt(r.querySelector('.rv')); }, say = () => Array.from(app.$('pgBody').querySelectorAll('div')).map(txt).filter((t) => /^⚠ The (flowhead class|discharge pressure)/.test(t) && t.length < 300)[0] || '';
      const sf = 3500 + 50, lo = Math.round(1.1 * sf); assert.strictEqual(lo, 3905);
      assert.strictEqual(band(), '3,905 psig to 5,000 psig (flowhead class)'); assert.strictEqual(say(), ''); assert.match(txt(app.$('cj_rb_line_1')), /MAWP = pump rating \(tie-in: flowhead class\)/);
      pick(app, 'cj_whclass', '10000'); assert.strictEqual(band(), '3,905 psig to 10,000 psig'); pick(app, 'cj_whclass', '5000');
      pick(app, 'cj_pt_1', 'sepgas'); assert.strictEqual(band(), '1,440 psig to 10,000 psig'); pick(app, 'cj_pt_1', 'wh');
      enter(app, 'cj_sithp', 4600); assert.strictEqual(say(), '⚠ The flowhead class 5,000 psig is less than 10 % above the discharge pressure 4,650 psig. Set the relief valve at 5,000 psig at most, or take a higher class.');
      assert.match(band(), /^⚠ 5,000 psig at most \(flowhead class\)/); assert.match(report(app), /The flowhead class 5,000 psig is less than 10 % above the discharge pressure 4,650 psig/); assert.ok(!/✗/.test(band()));
      enter(app, 'cj_sithp', 4960); assert.strictEqual(say(), '⚠ The discharge pressure 5,010 psig is above the flowhead class 5,000 psig. Take a higher class.'); assert.strictEqual(band(), '⚠ none: the discharge pressure is above the flowhead class 5,000 psig');
      pick(app, 'cj_whclass', '10000'); assert.strictEqual(say(), ''); assert.match(band(), /to 10,000 psig$/); pick(app, 'cj_whclass', '5000'); enter(app, 'cj_sithp', 4600);
      const C = app.win.WTS_cheminj, b = { point: 'wh', chem: 'meoh', sithp: 4600, fwhp: 3000, whclass: 5000, pumpRating: 10000 }; assert.ok(C.injectionPressure(app.toWin(Object.assign({ mawp: 6000 }, b))).psvBand.hi === 6000, 'an entered MAWP is the limit, as before');
      metric(app, true); assert.match(say(), /^⚠ The flowhead class 34,474 kPa\(g\) is less than 10 % above the discharge pressure 32,06\d kPa\(g\)\. Set the relief valve at 34,473 kPa\(g\) at most/);
    },
  },
  {
    name: 'B9 chokeperf: above the rate of the bean as liquid alone the page shows that rate as the upper limit with ⚠, also for the next beans; other callers keep their numbers', wp: WP,
    run(app, assert) {
      F.go(app, 'chokeperf'); pick(app, 'ck_fluid', 'liquid'); enter(app, 'ck_wc', 95); enter(app, 'ck_glr', 50);
      const lim = alone([24], 0.9925, 1100), g = gilbert(1500, 24, 50); assert.within(lim, 4060, 4080); assert.near(g, 7187, 1);
      assert.match(row(app, 'ck_res', 'Liquid rate (selected)'), /^at most /); assert.near(num(row(app, 'ck_res', 'Liquid rate (selected)')), lim, 4);
      const l = has(app, /even as liquid alone/); assert.strictEqual(l.length, 1, lines(app).join(' | ')); assert.match(l[0], /^⚠ Gilbert gives 7,187 BPD, but this bean passes no more than 4,07\d BPD even as liquid alone\. The gas-liquid ratio of 50 scf\/STB is below the range of the correlation: take 4,07\d BPD as the upper limit\.$/); short(app, assert, l[0]);
      assert.ok(!has(app, /bean correlations apply/).length, 'in place of the ✓ line'); assert.match(tile(app, 'Liquid rate').t, /at most 4,07/); assert.match(report(app), /even as liquid alone/);
      const t = Array.from(app.$('ck_btbl').rows).slice(2).map((r) => Array.from(r.cells, txt));      // wellhead line q = q0·(pws − p)/(pws − p1) against the bean as liquid alone
      t.forEach((r) => { const s = parseFloat(r[0]); let a = 401, b = 2500; for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (Math.min(gilbert(m, s, 50), alone([s], 0.9925, m - 400)) > lim * (2500 - m) / 1000) b = m; else a = m; } assert.near(num(r[1]), lim * (2500 - a) / 1000, 12, r.join(' ')); assert.strictEqual(r[5], 'upper limit'); });
      enter(app, 'ck_qml', 4600); assert.match(has(app, /even as liquid alone/)[0], /The measured rate is above it too: check the bean/); short(app, assert, has(app, /even as liquid alone/)[0]); enter(app, 'ck_qml', 2600); assert.ok(!/above it too/.test(has(app, /even as liquid alone/)[0])); enter(app, 'ck_qml', '');
      metric(app, true); assert.match(has(app, /even as liquid alone/)[0], new RegExp('Gilbert gives ' + (g * 0.158987295).toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }).replace('.', '\\.') + ' m³/d')); metric(app, false);
      enter(app, 'ck_glr', 800); assert.strictEqual(row(app, 'ck_res', 'Liquid rate (selected)'), '1,582 BPD'); assert.ok(has(app, /✓ Critical flow: p2\/p1 = 0\.274/).length || /bean correlations apply/.test(txt(app.$('ck_res')))); assert.ok(!NEW.test(lines(app).join()));
      const r = app.win.WTS_chokeperf_compute(app.toWin({ fluid: 'liquid', s64: 24, p1: 1500, p2: 400, glr: 50, wc: 95, corr: 'gilbert' })); assert.near(r.q, g, 1e-6, 'without the option the correlation stands (Nodal Analysis, Test Data Sheet)');
    },
  },
  {
    name: 'B9 choke, chokeflow: the same limit on Dual Choke (two chokes in series) and on the oil card, in the result, the answer, the report and the CSV', wp: WP,
    run(app, assert) {
      F.go(app, 'choke'); pick(app, 'c_ft', 'multi'); enter(app, 'c_WC', 95); enter(app, 'c_GOR', 500);
      const lim = alone([32, 24], 0.9925, 1000); assert.within(lim, 3370, 3390); assert.match(row(app, 'c_res', 'Liquid Rate'), /^at most /); assert.near(num(row(app, 'c_res', 'Liquid Rate')), lim, 4); assert.near(num(row(app, 'c_res', 'Oil Rate')), lim * 0.05, 0.3);
      const l = has(app, /even as liquid alone/)[0]; assert.match(l, /^⚠ Gilbert gives 9,490 BPD, but the two chokes pass no more than 3,38\d BPD even as liquid alone\. The gas-liquid ratio of 25 scf\/STB/); short(app, assert, l);
      assert.match(tile(app, 'Liquid rate').t, /at most 3,38/); assert.match(report(app), /the two chokes pass no more than/);
      enter(app, 'c_GOR', 800); enter(app, 'c_WC', 10); assert.strictEqual(num(row(app, 'c_res', 'Liquid Rate')), 1515.2); assert.ok(!has(app, /liquid alone/).length);
      F.go(app, 'chokeflow'); enter(app, 'cf_gor', 25); const l2 = alone([32], 0.85, 1500); assert.within(l2, 9110, 9150); ['Gilbert', 'Ros'].forEach((n) => { assert.match(row(app, 'cf_ores', n), /^at most /); assert.near(num(row(app, 'cf_ores', n)), l2, 9); });
      assert.match(has(app, /even as liquid alone/)[0], /^⚠ Gilbert gives 18,074 BPD, but this bean passes no more than 9,1[23]\d BPD/); assert.match(report(app), /even as liquid alone/);
      metric(app, true); assert.match(has(app, /even as liquid alone/)[0], /^⚠ Gilbert gives 2,873\.6 m³\/d, but this bean passes no more than 1,45\d\.\d m³\/d/);
    },
  },
  {
    name: 'B12 chokeflow: the card gives oil and water together and says that it holds for critical flow only; no "oil rate" in title or answer', wp: WP,
    run(app, assert) {
      F.go(app, 'chokeflow'); const b = app.$('cf_ores'); assert.strictEqual(txt(b.querySelector('.rbox-title')), 'Liquid Rate Results (oil and water)');
      assert.near(num(row(app, 'cf_ores', 'Gilbert')), gilbert(1500, 32, 500), 0.06); assert.strictEqual(row(app, 'cf_ores', 'Gilbert'), '3,521.3 BPD'); assert.strictEqual(row(app, 'cf_ores', 'Ros'), '3,947.8 BPD');
      assert.match(txt(b), /Critical flow only: the pressure behind the choke at most 0\.6 of the pressure before it, both absolute\. The page does not check it\./); assert.match(report(app), /Critical flow only: the pressure behind the choke/);
      app.$('cf_op').focus(); app.flush(300); enter(app, 'cf_op', 1600); const all = txt(app.$('pgBody')) + txt(app.$('pgSub')); assert.ok(!/oil rate/i.test(all), (/.{40}oil rate.{40}/i.exec(all) || [''])[0]); assert.match(all, /Liquid rate, Gilbert/); assert.match(txt(app.$('cf_gor').closest('.fg-item').querySelector('label')), /GOR × \(1 − water cut\)/);
      metric(app, true); assert.match(txt(app.$('cf_gor').closest('.fg-item').querySelector('label')), /^GOR \(Sm³\/Sm³\), with water: GOR × \(1 − water cut\)$/);
    },
  },
  {
    name: 'E8.m1 hydrate: the gas at the wellhead is judged; rate, state and report follow; a warm inflow changes nothing', wp: WP,
    run(app, assert) {
      const thyd = (p, g) => 13.47 * Math.log(p) + 34.27 * Math.log(g) - 1.675 * Math.log(p) * Math.log(g) - 20.35;      // Towler and Mokhatab, psia, °F
      F.go(app, 'hydrate'); const st = () => app.win.WTS_state.hydrate.nodes[0]; assert.strictEqual(st().hydrate_risk, 'green'); assert.strictEqual(has(app, /Wellhead: /).length, 0);
      enter(app, 'hy_up_T_0', 60); enter(app, 'hy_up_P_0', 4000); const th = thyd(4014.696, 0.78); assert.near(th, 86.4, 0.05);
      const l = has(app, /Wellhead: /); assert.deepStrictEqual(l, ['⚠ Wellhead: 60 °F is 26 °F below the hydrate temperature 86 °F at 4000 psig.']); assert.match(report(app), /Wellhead: 60 °F is 26 °F below the hydrate temperature 86 °F at 4000 psig\./);
      assert.strictEqual(st().hydrate_risk, 'red'); assert.near(st().T_hyd_no_inhibitor_F, th, 1e-6); assert.near(st().depression_required_F, th - 55, 1e-6); assert.strictEqual(txt(app.$('hy_riskBadge_0')), 'HYDRATE RISK at the wellhead, 60.0 °F');
      const W = st().wt_pct_needed / 100, x = (W / 32.04) / (W / 32.04 + (1 - W) / 18.015); assert.near(-129.6 * Math.log(1 - x), th - 55, 0.3, 'strength by Nielsen and Bucklin'); assert.ok(st().injection_rate_cc_min > 20000);
      enter(app, 'wts_hydrate_inj_0', 100); assert.ok(/Inhibitor missing/.test(tile(app, 'State').t)); assert.match(txt(app.$('hy_status_0')), /^MORE INHIBITOR/);
      enter(app, 'hy_up_T_0', 88); assert.strictEqual(has(app, /Wellhead: /)[0], '⚠ Wellhead: 88 °F is only 2 °F above the hydrate temperature 86 °F at 4000 psig.'); assert.strictEqual(st().hydrate_risk, 'yellow');
      enter(app, 'hy_up_T_0', 86.5); assert.strictEqual(has(app, /Wellhead: /)[0], '⚠ Wellhead: 86.5 °F is only 0.1 °F above the hydrate temperature 86.4 °F at 4000 psig.');
      enter(app, 'hy_up_T_0', 105); assert.strictEqual(has(app, /Wellhead: /).length, 0); assert.strictEqual(st().hydrate_risk, 'green'); assert.strictEqual(st().at_inlet, false);
      metric(app, true); enter(app, 'hy_up_T_0', 15); assert.match(has(app, /Wellhead: /)[0], /^⚠ Wellhead: 15\.0 °C is 15\.2 °C below the hydrate temperature 30\.2 °C at 27579 kPa\(g\)\.$/);
    },
  },
  {
    name: 'E8.m2 h2sroe: a gas with less than 100 (500) ppm gives no circle of 100 (500) ppm', wp: WP,
    run(app, assert) {
      F.go(app, 'h2sroe'); enter(app, 'hs_ppm', 50); const t = () => txt(app.$('hs_roe_res')), R = (k, c) => Math.pow(k * c * 1e-6 * 10e6, 0.6258);
      assert.strictEqual(row(app, 'hs_roe_res', '100 ppm'), 'none: less than 100 ppm in the gas'); assert.match(t() + lines(app).join(), /✓ The gas holds 50 ppm H2S: it cannot give 100 ppm in the air\./); assert.ok(!/⚠/.test(t())); assert.match(report(app), /cannot give 100 ppm in the air/); assert.strictEqual(app.win.WTS_state.h2sroe.x100_ft, 0);
      enter(app, 'hs_ppm', 300); assert.near(num(row(app, 'hs_roe_res', '100 ppm')), R(1.589, 300), 0.1); assert.strictEqual(row(app, 'hs_roe_res', '500 ppm'), 'none: less than 500 ppm in the gas'); assert.match(t() + lines(app).join(), /300 ppm H2S: it cannot give 500 ppm/);
      enter(app, 'hs_ppm', 500); assert.near(num(row(app, 'hs_roe_res', '500 ppm')), R(0.4546, 500), 0.1); assert.ok(!/cannot give/.test(t()));
    },
  },
  {
    name: 'E8.m3 choke, chokeflow: beans from 2/64 to 192/64 in; others are refused, a stored one gives a message and no rate', wp: WP,
    run(app, assert) {
      const msg = () => app.findAll('.wts-ue,.wts-msg').map(txt).join(' / ');
      [['choke', 'c_s1'], ['choke', 'c_s2'], ['chokeflow', 'cf_ocs']].forEach(([r, id]) => { F.go(app, r); const was = app.$(id).value; enter(app, id, 240); assert.strictEqual(app.$(id).value, was, id); assert.match(msg(), /goes from 2 to 192/); enter(app, id, 192); assert.strictEqual(app.$(id).value, '192'); enter(app, id, 2); assert.strictEqual(app.$(id).value, '2'); });
      F.go(app, 'chokeflow'); app.$('cf_ocs').value = '320'; app.win.calcChokeOil(); assert.match(txt(app.$('cf_ores')), /Choke Size must be at most 192/); assert.ok(!app.$('cf_ores').querySelector('.rrow'));
      F.go(app, 'choke'); app.$('c_s2').value = '240'; app.win.calcChoke(); assert.match(txt(app.$('c_res')), /Choke 2 Size must be at most 192/); assert.ok(!app.$('c_res').querySelector('.rrow'));
    },
  },
  {
    name: 'E8 ordinary cases stay quiet: fourteen field cases of the seven pages without one of the new lines', wp: WP,
    run(app, assert) {
      const cases = [
        ['esdhi', { wts_esdhi_q: 1.5 }], ['esdhi', { wts_esdhi_volume: 900, wts_esdhi_temp: 90, wts_esdhi_q: 6, wts_esdhi_sg: 0.65, wts_esdhi_mawp: 1440, wts_esdhi_rd: 1440, wts_esdhi_hp: 1290 }],
        ['hydrate', {}], ['hydrate', { hy_up_T_0: 160, hy_up_P_0: 4500, wts_hydrate_sg: 0.65 }], ['hydrate', { hy_up_T_0: 75, hy_up_P_0: 300 }],
        ['h2sroe', {}], ['h2sroe', { hs_ppm: 150000, hs_q: 40 }],
        ['chokeperf', {}], ['chokeperf', { ck_fluid: 'liquid', ck_glr: 300, ck_wc: 60, ck_p1: 450, ck_p2: 90, ck_size: 40, ck_pws: 900 }], ['chokeperf', { ck_fluid: 'liquid', ck_glr: 5000, ck_p1: 4200, ck_p2: '', ck_pws: '' }],
        ['choke', { c_ft: 'multi' }], ['choke', { c_ft: 'multi', c_GOR: 400, c_WC: 40, c_P1: 600, c_P3: 120, c_s1: 48, c_s2: 64 }],
        ['chokeflow', { cf_op: 220, cf_ocs: 64, cf_gor: 250 }], ['chokeflow', { cf_op: 6000, cf_ocs: 20, cf_gor: 2200 }],
      ];
      cases.forEach(([r, v]) => { F.go(app, 'home'); app.storage.removeItem('wts_page_' + r); app.storage.removeItem('wts_' + r); F.go(app, r); Object.keys(v).forEach((id) => (app.$(id).tagName === 'SELECT' ? pick : enter)(app, id, v[id])); const all = lines(app).join(' | ') + ' ' + tiles(app).map((x) => x.t).join(' | ') + ' ' + txt(app.$('pgBody')).replace(/PASS needs both to be long enough/, ''); const m = NEW.exec(all); assert.ok(!m, r + ' ' + JSON.stringify(v) + ': ' + (m ? all.substr(Math.max(0, m.index - 60), 200) : '')); if (r === 'esdhi') assert.match(all, /✓ PASS/, JSON.stringify(v)); });
      F.go(app, 'cheminj'); assert.ok(!/⚠ The (flowhead class|discharge pressure)/.test(txt(app.$('pgBody'))), 'cheminj as it opens');
    },
  },
];
