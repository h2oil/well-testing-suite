// Release 6.6, corrections of the engineering check: Separator Handling, Separator Rating, Separator Retention, Water Bath Heater.
// The numbers are worked out here on their own way (circle by integration, own Dranchuk-Abou-Kassem Z on Sutton, own hydrate formula), not with the function under test.
//   D3 gas at the high-high level · D4 height above the liquid of a vertical vessel · D7 Z behind the PCV · D9 outlet of a water bath and hydrates in the coil
//   D14 a vessel full of liquid · E5.m1 drop of the liquid valves · E5.m2 high-high level of a vertical vessel · E5.m3 advised outlet rounded up · E5.m4 no standard named
'use strict';
const F = require('./_ui63-frame');
const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const enter = (app, id, v) => { const e = app.$(id); F.type(app, e, String(v)); e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(400); };
const set = (app, o) => Object.keys(o).forEach((k) => enter(app, k, o[k]));
const report = (app) => JSON.stringify(app.win.WTS_reportModel.page({}));
const lines = (app) => Array.from(app.$('pgBody').querySelectorAll('.pgk-l')).filter((e) => !e.hidden && !(e.closest('.pgk-say') || {}).hidden).map(txt);
const marked = (app) => lines(app).filter((l) => /^[⚠✗]/.test(l));
const metric = (app) => { app.win.WTS_units.setSystem('metric'); app.flush(500); };
const has = (assert, l, re, m) => assert.ok(l.some((x) => re.test(x)), (m || '') + ' ' + re + ' in: ' + l.join(' | '));
const none = (assert, l, re, m) => assert.ok(!l.some((x) => re.test(x)), (m || '') + ' ' + re + ' not in: ' + l.join(' | '));
const near = (assert, a, b, tol, m) => assert.ok(Math.abs(a - b) <= tol, m + ': ' + a + ' against ' + b);
const tile = (app, name) => { const b = Array.from(app.$('pgBody').querySelectorAll('.wts-ans .wts-a')).filter((x) => txt(x).indexOf(name) === 0)[0]; return b ? { t: txt(b), c: b.className + ' ' + Array.from(b.querySelectorAll('*')).map((x) => x.className).join(' ') } : null; };

// liquid share of a circle filled to the fraction h of its diameter, by integration of the chord
function share(h) { const N = 200000; let s = 0; for (let i = 0; i < N; i++) { const y = -1 + 2 * h * (i + 0.5) / N; s += 2 * Math.sqrt(1 - y * y); } return s * 2 * h / N / Math.PI; }
// Z after Dranchuk and Abou-Kassem with the pseudo-critical point of Sutton, solved by bisection on the reduced density
function dak(sg, psia, tF) {
  const pr = psia / (756.8 - 131 * sg - 3.6 * sg * sg), tr = (tF + 459.67) / (169.2 + 349.5 * sg - 74 * sg * sg), A = [0, 0.3265, -1.07, -0.5339, 0.01569, -0.05165, 0.5475, -0.7361, 0.1844, 0.1056, 0.6134, 0.721];
  const z = (r) => 1 + (A[1] + A[2] / tr + A[3] / tr ** 3 + A[4] / tr ** 4 + A[5] / tr ** 5) * r + (A[6] + A[7] / tr + A[8] / tr ** 2) * r * r - A[9] * (A[7] / tr + A[8] / tr ** 2) * r ** 5 + A[10] * (1 + A[11] * r * r) * (r * r / tr ** 3) * Math.exp(-A[11] * r * r);
  let lo = 1e-9, hi = 2.2; for (let i = 0; i < 200; i++) { const m = (lo + hi) / 2; if (z(m) * m * tr / 0.27 < pr) lo = m; else hi = m; } return 0.27 * pr / (lo * tr);
}
// vessel of Separator Handling: 42 in, SG 0.75, 40 °C, 500 psig, 35 API, 20 % water, mesh pad, low foam
function vessel(q) {
  const P = 514.7, T = 563.67, z = dak(0.75, P, 104), A = Math.PI * 3.5 * 3.5 / 4, acf = q * 1e6 * 14.7 / P * T / 519.67 * z / 86400, rg = P * 0.75 * 28.97 / (z * 10.7316 * T), rl = 0.8 * 62.4 * 141.5 / 166.5 + 0.2 * 62.4;
  const allow = 0.45 * Math.sqrt((rl - rg) / rg), at = (h) => acf / (A * (1 - share(h))); return { allow, at, cut: (h) => q * allow / at(h) };
}
const hyd = (psia, sg) => 13.47 * Math.log(psia) + 34.27 * Math.log(sg) - 1.675 * Math.log(psia) * Math.log(sg) - 20.35;      // Towler and Mokhatab, °F
const BIG = { sh_gpcv: 10, sh_gline: 10, sh_gdan: 6, sh_len: 17 };

module.exports = [
  {
    name: 'D3 Separator Handling: gas too fast at the high-high level is a warning, and each advised value cures it', wp: 'V66G',
    run(app, assert) {
      F.go(app, 'sephand'); set(app, BIG);
      assert.match(txt(app.$('sh_res')), /Overall verdictPASS(?! WITH)/, 'the opening rate passes'); none(assert, marked(app), /high-high/);
      enter(app, 'sh_qg', 16); const v = vessel(16), ft = 1 / 0.3048;
      near(assert, v.at(0.5) / ft, 0.332, 0.002, 'normal level'); near(assert, v.at(0.8) / ft, 1.166, 0.004, 'high-high level'); near(assert, v.allow / ft, 0.701, 0.002, 'allowed');
      let hm = 0.5; while (v.at(hm + 0.01) <= v.allow) hm += 0.01; assert.strictEqual(Math.round(hm * 100), 71);
      near(assert, v.cut(0.8), 9.6, 0.06, 'gas rate');
      const rep = '⚠ At the high-high level (80 %) the gas runs at 1.17 m/s, allowed is 0.7 m/s: liquid goes out with the gas before the slug room is used up. Set the high-high level at 71 % or lower, or cut the gas to 9.6 MMSCFD.';
      assert.ok(report(app).indexOf(rep) > 0, 'in the report'); assert.match(report(app), /PASS WITH WARNINGS/);
      has(assert, marked(app), /^⚠ At the high-high level \(80 %\) the gas runs at 3\.82 ft\/s, allowed is 2\.3 ft\/s: .* 71 % or lower, or cut the gas to 9\.6 MMSCFD\.$/, 'in the unit of the header');
      assert.match(tile(app, 'Verdict').t, /PASS, 1 ⚠/); ['Gas velocity', 'Slug volume'].forEach((n) => assert.match(tile(app, n).c, /warn/, n + ' is not green'));
      assert.match(txt(app.$('sh_sens_s')), /PASS ⚠/, '± 20 % says it too');
      enter(app, 'sh_hhll', 71); none(assert, marked(app), /high-high/, '71 %'); enter(app, 'sh_hhll', 72); has(assert, marked(app), /high-high level \(72 %\)/);
      enter(app, 'sh_hhll', 80); enter(app, 'sh_qg', 9.6); none(assert, marked(app), /high-high/, '9.6 MMSCFD'); enter(app, 'sh_qg', 9.7); has(assert, marked(app), /high-high level \(80 %\)/);
      enter(app, 'sh_hhll', 100); has(assert, marked(app), /\(100 %\) no room is left for the gas/); assert.ok(!/Infinity|NaN/.test(report(app)));
      enter(app, 'sh_hhll', 80); enter(app, 'sh_qg', 16); metric(app); const l = marked(app).filter((x) => /high-high/.test(x))[0];
      assert.match(l, /1\.17 m\/s, allowed is 0\.7 m\/s/); const q = parseFloat(/cut the gas to ([\d.]+) 10³ Sm³\/d/.exec(l)[1]); near(assert, q / 28.3168, v.cut(0.8), 0.06, 'metric rate');
      enter(app, 'sh_qg', q); none(assert, marked(app), /high-high/, 'the metric rate cures it too');
    },
  },
  {
    name: 'D4 Separator Rating: a vertical vessel needs room above its liquid (FAIL without any, ⚠ with little, nothing for a horizontal one)', wp: 'V66G',
    run(app, assert) {
      F.go(app, 'seprate'); set(app, { sr_orient: 'V', sr_nll: 90 }); const H = 120, need = 36 + 40;
      assert.strictEqual(Math.floor((H - need) / H * 100), 36); assert.ok(Math.abs(H * 0.1 - 12) < 1e-9);
      const bad = '✗ Level 90 %: only 12 in are left above the liquid, no room for inlet and mist extractor. Highest level for this vessel 36 %.';
      assert.ok(marked(app).indexOf(bad) >= 0, marked(app).join(' | ')); assert.ok(report(app).indexOf(bad) > 0, 'report'); assert.match(txt(app.$('sr_res')), /Separator Rating — FAIL/); assert.match(txt(app.$('pgBody').querySelector('.pgk-now')), /FAIL: no room above the liquid/);
      enter(app, 'sr_nll', 60); has(assert, marked(app), /^⚠ The liquid stands 72 in high and leaves 48 in above it\. Inlet, gas space and mist extractor usually take about 76 in: highest level for this vessel 36 %\.$/); none(assert, marked(app), /a higher level/, 'no advice to raise it');
      metric(app); has(assert, marked(app), /stands 1,829 mm high and leaves 1,219 mm above it\. .* about 1,931 mm: highest level/); app.win.WTS_units.setSystem('imperial'); app.flush(400);
      enter(app, 'sr_nll', 36); none(assert, marked(app), /above it|above the liquid/, 'the advised level is free'); enter(app, 'sr_nll', 35); none(assert, marked(app), /above it|above the liquid/);
      set(app, { sr_nll: 95, sr_qo: 8000 }); none(assert, marked(app), /a higher level/);
      set(app, { sr_orient: 'H', sr_nll: 60, sr_qo: 3000 }); none(assert, marked(app), /above it|above the liquid/); has(assert, marked(app), /a higher level/, 'horizontal as before');
      // a short shell: the height needed is never there, so no level is named; and it is no FAIL
      set(app, { sr_orient: 'V', sr_id: 16, sr_len: 5, sr_nll: 40, sr_qo: 50, sr_qg: 0.5 }); const w = marked(app).filter((l) => /above it/.test(l));
      assert.strictEqual(w.length, 1); assert.match(w[0], /leaves 36 in above it.*about 76 in\.$/); assert.match(txt(app.$('sr_res')), /Separator Rating — PASS/);
    },
  },
  {
    name: 'D4 and E5.m2 Separator Handling: normal and high-high level of a vertical vessel', wp: 'V66G',
    run(app, assert) {
      F.go(app, 'sephand'); set(app, { sh_gpcv: 6, sh_gline: 6, sh_orient: 'V', sh_nll: 70 }); const H = 150, need = 42 + 40; assert.strictEqual(Math.floor((H - need) / H * 100), 45);
      const w = '⚠ The liquid stands 105 in high and leaves 45 in above it. Inlet, gas space and mist extractor usually take about 82 in: highest level for this vessel 45 %, for the high-high level too.';
      assert.deepStrictEqual(marked(app), [w]); assert.ok(report(app).indexOf(w) > 0); assert.match(txt(app.$('sh_res')), /PASS WITH WARNINGS/); assert.match(tile(app, 'Slug volume').c, /warn/);
      set(app, { sh_nll: 90, sh_hhll: 95 }); has(assert, marked(app), /^✗ Level 90 %: only 15 in are left above the liquid.*45 %, for the high-high level too\.Lower the normal level to 45 % or less, or use a longer vessel\.$/); assert.match(txt(app.$('sh_res')), /Overall verdictFAIL — 1 failure/); assert.match(tile(app, 'Verdict').t, /FAIL, 1 ✗/); assert.ok(!/PASS/.test(txt(app.$('sh_sens_s'))), '± 20 % does not pass it');
      set(app, { sh_len: 17, sh_nll: 50, sh_hhll: 95 }); assert.strictEqual(Math.floor((204 - need) / 204 * 100), 59);
      assert.deepStrictEqual(marked(app), ['⚠ At the high-high level (95 %) the liquid stands 194 in high and leaves 10 in above it. Inlet, gas space and mist extractor usually take about 82 in: highest level for this vessel 59 %.']);
      enter(app, 'sh_hhll', 59); assert.deepStrictEqual(marked(app), []);
      set(app, { sh_len: 12.5, sh_nll: 40, sh_hhll: 45 }); has(assert, marked(app), /retention/i); assert.ok(!/raise NLL|toward/i.test(marked(app).join()) || /toward 4[1-5]%/.test(marked(app).join()), 'no level above 45 % is advised: ' + marked(app).join(' | '));
    },
  },
  {
    name: 'D7 Separator Handling: behind the PCV the page works out its own Z, also when the Z of the vessel is typed', wp: 'V66G',
    run(app, assert) {
      F.go(app, 'sephand'); set(app, { sh_p: 1440, sh_qg: 4, sh_gpcv: 4, sh_gline: 4 }); const auto = report(app); assert.ok(!/Z behind the PCV/.test(auto), 'no new row without a typed Z');
      set(app, { sh_zmode: 'manual', sh_zman: 0.77 });
      const z = dak(0.75, 114.7, 104), v = 4e6 * 14.7 / 114.7 * 563.67 / 519.67 * z / 86400 / (Math.PI / 4 * (4 / 12) ** 2) * 0.3048, e = 100 / Math.sqrt(114.7 * 0.75 * 28.97 / (z * 10.7316 * 563.67)) * 0.3048;
      near(assert, z, 0.981, 0.001, 'Z'); near(assert, v, 22.04, 0.02, 'velocity'); near(assert, e, 47.02, 0.03, 'RP 14E');
      const t = txt(app.$('sh_res')); ['Gas PCV', 'Gas line'].forEach((n) => assert.ok(new RegExp(n + ' \\(downstream\\)4"×1' + v.toFixed(2) + ' m/s ✗' + e.toFixed(2)).test(t), n + ': ' + t.slice(0, 900)));
      assert.match(report(app), /Z behind the PCV/); assert.match(t, /Z behind the PCV0\.981/); assert.match(t, /Z-factor \(manual\)0\.77/); assert.match(tile(app, 'Outlets').t, /2 of 9 too fast/);
      assert.match(txt(app.$('sh_out_s')), /Behind the PCV the page works with its own Z, 0\.981\./); metric(app); assert.match(txt(app.$('sh_out_s')), /22\.04 ✗/); assert.match(txt(app.$('sh_zman').closest('.fg-item')), /For the vessel only: behind the PCV the page works out its own Z/);
    },
  },
  {
    name: 'D9 heater: an outlet no water bath gives, and one at which the gas forms hydrates in the coil; the duty stays', wp: 'V66G',
    run(app, assert) {
      F.go(app, 'heater'); enter(app, 'ih_to', 248);      // 120 °C, the form shows °F
      const rep = '✗ A water bath boils at 100 °C and runs at about 90 °C at most: it cannot bring the stream to 120 °C. That needs a steam, hot-oil or salt-bath heater.';
      has(assert, marked(app), /^✗ A water bath boils at 212 °F and runs at about 194 °F at most: it cannot bring the stream to 248 °F\. That needs/); assert.ok(report(app).indexOf(rep) > 0); assert.match(txt(app.$('ih_res')), /Process Heat Duty7\.78 MMBtu\/hr/);
      assert.match(app.$('pgBody').querySelector('.pgk-now').className, /is-bad/, 'the duty on top is marked');
      enter(app, 'ih_to', 194); none(assert, marked(app), /water bath/, '90 °C itself'); enter(app, 'ih_to', 185); assert.deepStrictEqual(marked(app), []);
      set(app, { ih_qg: 10, ih_p: 3000, ih_ti: 41, ih_to: 59 }); const th = hyd(3014.696, 0.65); near(assert, th, 78.6, 0.05, 'hydrate temperature °F');
      has(assert, marked(app), new RegExp('^⚠ At 3,000 psig wet gas of this gravity forms hydrates below ' + Math.ceil(th) + ' °F\\. With 59 °F at the outlet the coil can plug: raise the outlet or inject inhibitor\\.$')); assert.match(report(app), /⚠ At 3,000 psig wet gas of this gravity forms hydrates below 25\.9 °C\. With 15 °C at the outlet/); assert.match(txt(app.$('ih_res')), /Process Heat Duty1\.101 MMBtu\/hr/);
      enter(app, 'ih_to', 78); has(assert, marked(app), /forms hydrates/); enter(app, 'ih_to', 79); none(assert, marked(app), /forms hydrates/, 'the advised value cures it'); enter(app, 'ih_to', 149); assert.deepStrictEqual(marked(app), []);
      set(app, { ih_qg: 0, ih_to: 59 }); assert.deepStrictEqual(marked(app), [], 'no gas in the coil');
      metric(app); set(app, { ih_qg: 283.168, ih_ti: 5, ih_to: 25.8 }); has(assert, marked(app), /^⚠ At 20,68\d kPa\(g\) .* below 25\.9 °C\. With 25\.8 °C/); enter(app, 'ih_to', 25.9); assert.deepStrictEqual(marked(app), []); enter(app, 'ih_to', 120); has(assert, marked(app), /90 °C at most: it cannot bring the stream to 120 °C/);
    },
  },
  {
    name: 'E5.m3 heater: the advised outlet for the choke behind it is rounded up and passes when it is typed', wp: 'V66G',
    run(app, assert) {
      F.go(app, 'heater'); set(app, { ih_qg: 10, ih_pdn: 100, ih_p: 3000, ih_to: 100 }); const f = (l) => l.filter((x) => /J-T target/.test(x))[0] || '';
      const m = /raise it to ([\d.]+) °F/.exec(f(marked(app))); assert.strictEqual(m && m[1], '155'); assert.match(txt(app.$('ih_res')), /Minimum outlet temperature for the J-T target155 °F/);
      enter(app, 'ih_to', 154); has(assert, marked(app), /raise it to 155 °F/); enter(app, 'ih_to', m[1]); none(assert, marked(app), /J-T target/);
      metric(app); enter(app, 'ih_to', 40); const c = /raise it to ([\d.]+) °C/.exec(f(marked(app)))[1]; enter(app, 'ih_to', c); none(assert, marked(app), /J-T target/, c); enter(app, 'ih_to', (c - 0.1).toFixed(1)); has(assert, marked(app), /J-T target/);
      assert.ok(report(app).indexOf('raise it to ' + c + ' °C') > 0);
    },
  },
  {
    name: 'D14 Separator Retention: a vessel full of liquid is not adequate; the time stays', wp: 'V66G',
    run(app, assert) {
      F.go(app, 'sep'); enter(app, 'sp_lvl', 100); const s = Math.round(17.4 / 6600 * 86400), t = () => txt(app.$('sp_res')); assert.strictEqual(s, 228);
      assert.match(t(), /3:48 \(mm:ss\)/); assert.match(t(), /StatusNO ROOM FOR GAS/); assert.ok(!/ADEQUATE/.test(report(app)));
      const l = '✗ At 100 % the vessel is full of liquid: gas and liquid cannot part. Lower the level.'; assert.deepStrictEqual(marked(app), [l]); assert.ok(report(app).indexOf(l) > 0); assert.match(app.$('pgBody').querySelector('.pgk-now').className, /is-bad/);
      enter(app, 'sp_lvl', 95); has(assert, marked(app), /At 95 % the vessel is nearly full/); metric(app); has(assert, marked(app), /At 95 % the vessel is nearly full/); app.win.WTS_units.setSystem('imperial'); app.flush(400);
      enter(app, 'sp_lvl', 90); assert.deepStrictEqual(marked(app), []); assert.match(t(), /StatusADEQUATE/); set(app, { sp_lvl: 100, sp_q: 20000 }); assert.match(t(), /NO ROOM FOR GAS, time LOW/);
    },
  },
  {
    name: 'E5.m1 Separator Handling: the liquid valves cannot drop more than the vessel holds', wp: 'V66G',
    run(app, assert) {
      F.go(app, 'sephand'); set(app, { sh_pd: 5, sh_p: 10 }); const gpm = 3000 * 42 / 1440, cv = (q, sg, dp) => q * Math.sqrt(sg / dp) / 0.5, oil = cv(gpm, 141.5 / 166.5, 10), wat = cv(gpm / 4, 1, 10); near(assert, oil, 51, 0.1, 'oil'); near(assert, wat, 13.8, 0.1, 'water');
      const l = marked(app).filter((x) => /holds only/.test(x)); assert.strictEqual(l.length, 1); const m = /^⚠ The separator holds only 10 psig: the oil and water valves cannot have a drop of 25 psi\. With 10 psi they need Cv ([\d.]+) and ([\d.]+)\.$/.exec(l[0]); assert.ok(m, l[0]);
      [[m[1], oil], [m[2], wat]].forEach((x) => assert.ok(+x[0] >= x[1] - 0.01 && +x[0] - x[1] < 0.12, x.join(' for '))); assert.ok(report(app).indexOf(l[0]) > 0);
      enter(app, 'sh_dplcv', 10); none(assert, marked(app), /holds only/); set(app, { sh_p: 60, sh_pd: 20, sh_dplcv: 200, sh_service: '2' }); has(assert, marked(app), /holds only 60 psig: the liquid valve cannot have a drop of 200 psi\. With 60 psi it needs Cv/);
      // a stored case without pressure (the form itself refuses to go below 0 behind the PCV)
      app.$('sh_pd').value = '-5'; app.$('sh_p').value = '0'; app.win.calcSepHandling(); app.flush(400); assert.match(report(app), /⚠ The separator holds 0 psig: nothing pushes the liquid through the liquid valve\. It needs a pump or height\./); set(app, { sh_dplcv: 60, sh_p: 60, sh_pd: 20 });
      // alone it stands on the tab with the valves, and the tile is not green
      set(app, { sh_dplcv: 80, sh_service: '3', sh_qg: 0.5, sh_len: 17, sh_gpcv: 6, sh_gline: 6, sh_gdan: 6 }); assert.match(tile(app, 'Verdict').t, /PASS, 1 ⚠/); assert.match(tile(app, 'Outlets').t, /valve drop too high/); assert.match(tile(app, 'Outlets').c, /warn/);
      metric(app); has(assert, marked(app), /holds only 41[34] kPa\(g\): .* drop of 552 kPa\. With 41[34] kPa/);
    },
  },
  {
    name: 'E5.m4 Separator Handling: no standard is named for the usual gas velocity limit', wp: 'V66G',
    run(app, assert) { F.go(app, 'sephand'); const t = txt(app.$('sh_vlimg').closest('.fg-item')); assert.ok(!/BS 6364|Norsok/i.test(t), t); assert.match(t, /Usual company limit against noise & vibration\. API RP 14E/); },
  },
  {
    name: 'Second check: values just over a limit read apart, short shells get a level that cures, valves that are not fitted say nothing', wp: 'V66G',
    run(app, assert) {
      F.go(app, 'sephand'); set(app, Object.assign({}, BIG, { sh_oturb: 2, sh_qg: 9.65 })); assert.ok(report(app).indexOf('runs at 0.703 m/s, allowed is 0.701 m/s') > 0); has(assert, marked(app), /runs at 2\.31 ft\/s, allowed is 2\.3 ft\/s/);
      enter(app, 'sh_qg', 33.9); has(assert, marked(app), /Gas velocity 2\.31 ft\/s exceeds Souders-Brown allow 2\.3 ft\/s/); assert.ok(report(app).indexOf('Gas velocity 0.703 m/s exceeds Souders-Brown allow 0.701 m/s') > 0);
      set(app, { sh_qg: 5, sh_pd: 5, sh_p: 10, sh_olcv: 0 }); has(assert, marked(app), /holds only 10 psig: the water valve cannot/); enter(app, 'sh_wlcv', 0); none(assert, marked(app), /holds only/, 'no valve fitted');
      set(app, { sh_olcv: 2, sh_oqty: '2' }); has(assert, marked(app), /the oil valve cannot .* it needs Cv 25\.6 per line\.$/);
      metric(app); enter(app, 'sh_p', 172); none(assert, marked(app), /holds only/, '25 psi shows as 172 kPa'); enter(app, 'sh_p', 170); has(assert, marked(app), /holds only 170 kPa/); app.win.WTS_units.setSystem('imperial'); app.flush(400);
      F.go(app, 'seprate'); set(app, { sr_orient: 'V', sr_len: 5, sr_nll: 50 }); const m = /only 30 in are left .* Set the level at (\d+) % or lower, or use a longer vessel\.$/.exec(marked(app).filter((x) => /above the liquid/.test(x))[0]); assert.strictEqual(m && m[1], '40');
      enter(app, 'sr_nll', m[1]); none(assert, marked(app), /above the liquid/, 'the level it names'); enter(app, 'sr_nll', 41); has(assert, marked(app), /above the liquid/); enter(app, 'sr_len', 2.9); has(assert, marked(app), /mist extractor\. Use a longer vessel\.$/);
    },
  },
  {
    name: 'Second check: a gas without a Z behind the PCV is said, and a J-T target no water bath can give is not advised', wp: 'V66G',
    run(app, assert) {
      F.go(app, 'sephand'); set(app, Object.assign({}, BIG, { sh_oturb: 2, sh_zmode: 'manual', sh_zman: 0.77, sh_gsg: 0.5 })); const l = '⚠ The page has no Z for this gas behind the PCV and takes your 0.77 there too. The gas can run up to 30 % faster in PCV and gas line than shown.';
      assert.deepStrictEqual(marked(app), [l]); assert.ok(report(app).indexOf(l) > 0); assert.match(tile(app, 'Outlets').t, /speeds may be higher/); assert.match(tile(app, 'Outlets').c, /warn/); assert.match(txt(app.$('sh_out_s')), /has no Z of its own for this gas/); assert.match(txt(app.$('sh_res')), /Z behind the PCV0\.77 \(your Z/);
      enter(app, 'sh_gsg', 0.75); assert.deepStrictEqual(marked(app), []); assert.match(txt(app.$('sh_out_s')), /with its own Z, 0\.98/);
      F.go(app, 'heater'); set(app, { ih_qg: 10, ih_p: 8000, ih_pdn: 50, ih_gsg: 0.95, ih_ti: 60, ih_to: 185 }); const j = marked(app); assert.strictEqual(j.length, 1, j.join(' | '));
      const x = /^✗ Outlet below the J-T target of (\d+) °F\. That is more than a water bath gives \(about 194 °F\): take the pressure drop in two steps/.exec(j[0]); assert.ok(x && +x[1] > 194, j[0]); assert.ok(!/raise it to/.test(report(app))); assert.match(report(app), /J-T target of 9\d(\.\d)? °C\. That is more than a water bath gives \(about 90 °C\)/);
    },
  },
  {
    name: 'E5 ordinary cases stay quiet: high and low rate, oil and gas, HP and LP, blank optional fields', wp: 'V66G',
    run(app, assert) {
      const NEW = /high-high level|above it|above the liquid|holds only|nothing pushes|water bath|forms hydrates|nearly full|full of liquid/, lined = { sh_gpcv: 6, sh_gline: 8, sh_gdan: 6, sh_len: 20, sh_olcv: 3, sh_oturb: 2 };
      const go = (route, name, o, m) => { F.go(app, route); if (m) metric(app); set(app, o); assert.ok(!app.$('pgBody').querySelector('.val-error') && app.$('pgBody').querySelector('.rrow'), name + ' is worked out'); none(assert, marked(app), NEW, name); if (m) { app.win.WTS_units.setSystem('imperial'); app.flush(300); } };
      go('sephand', 'the page as it opens', {});
      go('sephand', 'medium oil well', Object.assign({}, lined, { sh_qg: 3, sh_qo: 2500 }));
      go('sephand', 'gas well, HP, 25 MMSCFD', Object.assign({}, lined, { sh_p: 1200, sh_pd: 600, sh_qg: 18, sh_qo: 300, sh_hhll: 75, sh_gdan: 0 }));
      go('sephand', 'LP well with a small valve drop', Object.assign({}, lined, { sh_p: 50, sh_pd: 10, sh_qg: 0.8, sh_qo: 1500, sh_dplcv: 15 }));
      go('sephand', 'vertical 48 in x 20 ft', Object.assign({}, lined, { sh_p: 500, sh_pd: 100, sh_dplcv: 25, sh_orient: 'V', sh_id: 48, sh_len: 20, sh_nll: 40, sh_hhll: 60, sh_qg: 5, sh_qo: 1500, sh_oturb: '', sh_wturb: '' }));
      go('seprate', 'horizontal, high level', { sr_nll: 70, sr_len: 15 }); go('seprate', 'vertical 36 in x 15 ft at 45 %', { sr_orient: 'V', sr_len: 15, sr_nll: 45, sr_qo: 1000 });
      go('heater', 'oil only', { ih_to: 158 }); go('heater', 'gas well at 3,000 psig', { ih_qg: 20, ih_p: 3000, ih_ti: 60, ih_to: 150 }); go('heater', 'LP gas, metric', { ih_qg: 60, ih_p: 1400, ih_ti: 12, ih_to: 40 }, true);
      go('sep', 'half full', {}); go('sep', 'height basis, 85 %', { sp_basis: 'hh', sp_lvl: 85, sp_q: 3000 });
    },
  },
];
