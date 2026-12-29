// Release 6.6, corrections of the engineering check, lane E2: Well Kill with Dynamic Kill, Bottoms Up with Circulate and Trip, Cement & Brines, Chemical & Dosage.
// The right numbers are worked out here on their own way (friction after Churchill, Barlow, a table of NaCl brine), never with the function under test.
'use strict';
const F = require('./_ui63-frame');
const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const enter = (app, id, v) => {
  const e = app.$(id); if (!e) throw new Error('no field ' + id);
  if (e.type === 'checkbox') { e.checked = !!v; e.dispatchEvent(new app.win.Event('input', { bubbles: true })); e.dispatchEvent(new app.win.Event('change', { bubbles: true })); } else {
    if (e.tagName === 'SELECT') e.value = String(v); else F.type(app, e, v);
    e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } }));
  }
  app.flush(500);
};
const all = (app, o) => Object.keys(o).forEach((k) => enter(app, k, o[k]));
const sys = (app, s) => { app.win.WTS_units.setSystem(s); app.flush(600); };
const report = (app) => JSON.stringify(app.win.WTS_reportModel.page({}));
// the lines over the results of the frame; Circulate and Trip keep theirs inside their own result
const lines = (app) => Array.from(app.$('pgBody').querySelectorAll('.pgk-l,#circ_res>div,#circ_sres>div')).map(txt).filter((x) => /^[✓⚠✗]/.test(x));
const has = (assert, app, re, why) => { const l = lines(app); assert.ok(l.some((x) => re.test(x)), (why || re) + ' | ' + l.join(' | ')); assert.match(report(app), re, 'in the report too: ' + re); };
const not = (assert, app, re, why) => assert.ok(!lines(app).some((x) => re.test(x)) && !re.test(report(app)), (why || re) + ' | ' + lines(app).join(' | '));
const row = (app, label) => { const r = Array.from(app.$('pgBody').querySelectorAll('.rrow')).filter((x) => txt(x.querySelector('.rl')).indexOf(label) === 0)[0]; return r ? txt(r.querySelector('.rv')) : null; };
const n = (s) => (String(s).match(/-?[\d,]+(?:\.\d+)?/g) || []).map((x) => parseFloat(x.replace(/,/g, '')));
const near = (assert, a, b, rel, why) => assert.ok(Math.abs(a - b) <= Math.abs(b) * rel, why + ': ' + a + ' against ' + b);
const tile = (app, name) => Array.from(app.$('pgBody').querySelectorAll('.wts-a')).filter((x) => txt(x).indexOf(name) === 0)[0];
const green = (e) => e.classList.contains('is-ok');
const tab = (app, id) => { app.click(app.$(id)); app.flush(600); };
const wk = (app, o) => { F.go(app, 'wellkill'); app.flush(1200); all(app, o || {}); };
const circ = (app, t, o) => { F.go(app, 'bottomsup'); app.flush(600); tab(app, 'wts_t_bottomsup_' + t); enter(app, 'circ_on', true); all(app, o || {}); };

// friction psi of a Newtonian fluid, Churchill (1977) over all regimes; annulus on 0.816 (D - d) as equivalent diameter
const churchill = (re, rr) => { const A = Math.pow(2.457 * Math.log(1 / (Math.pow(7 / re, 0.9) + 0.27 * rr)), 16), B = Math.pow(37530 / re, 16); return 8 * Math.pow(Math.pow(8 / re, 12) + 1 / Math.pow(A + B, 1.5), 1 / 12) / 4; };
const fric = (v, de, rho, mu, L) => churchill(928 * rho * v * de / mu, 0.0018 / de) * rho * v * v / (25.8 * de) * L;
const own = (q, rho) => {      // the well the page opens with: up the 6.184 x 2.875 annulus, down 2.441 in, 10,000 ft
  const va = q / (2.448 * (6.184 * 6.184 - 2.875 * 2.875)), vp = q / (2.448 * 2.441 * 2.441);
  // field form of the annulus: f rho v2 / (21.1 (D - d)) and Re = 757 rho v (D - d) / mu
  const gap = 6.184 - 2.875, fa = churchill(757 * rho * va * gap / 2, 0.0018 / (0.816 * gap)), ann = fa * rho * va * va / (21.1 * gap) * 10000;
  return { bhp: 0.052 * rho * 10000 + ann, pump: ann + fric(vp, 2.441, rho, 2, 10000) };
};
const CURVE = '200 5000\n400 20000\n700 20000\n800 2500';

module.exports = [
  {
    name: 'B1 dynamic kill: the power limit counts for the verdict, the largest rate and the table, with and without a pump curve', wp: 'V66G',
    run(app, assert) {
      let lo = 100, hi = 2000; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (own(m, 9.5).bhp >= 5400) hi = m; else lo = m; }
      const q = lo, hp = own(q, 9.5).pump * q / 1714; assert.ok(q > 570 && q < 605 && hp > 4000 && hp < 4350, 'own solution ' + q + ' gpm ' + hp + ' hp');
      lo = 50; hi = 2000; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (own(m, 9.5).pump * m / 1714 >= 1000) hi = m; else lo = m; }
      const qMax = lo;
      wk(app, { wk_dk_on: true, wk_dk_ppg: 9.5, wk_dk_hhp: 1000 });
      has(assert, app, /✗ The kill rate needs 4,162 hp at the pump; the limit entered is 1,000 hp\. The pump gives at most 362\.1 gpm at 4,734 psi\./);
      let r = n(row(app, 'Largest rate the pump delivers')); near(assert, r[0], qMax, 0.02, 'largest rate'); near(assert, r[0] * r[1] / 1714, 1000, 1e-3, 'at the limit');
      near(assert, 4162, hp, 0.03, 'power');
      enter(app, 'wk_dk_curve', CURVE); enter(app, 'wk_dk_gppg', '9.5'); enter(app, 'wk_dk_ggpm', '400 600');
      has(assert, app, /✗ The kill rate needs 4,162 hp/); not(assert, app, /cannot deliver the kill rate|✓ The pump delivers/);
      r = n(row(app, 'Largest rate the pump delivers')); near(assert, r[0], qMax, 0.02, 'largest rate on the curve'); near(assert, r[0] * r[1] / 1714, 1000, 1e-3, 'at the limit');
      const pump = () => Array.from(app.$('wk_dkres').querySelectorAll('tbody tr')).map((t) => txt(t.cells[6]));
      near(assert, own(400, 9.5).pump * 400 / 1714, 1340, 0.03, '400 gpm takes'); assert.deepStrictEqual(pump(), ['✗', '✗']);
      // the need that is printed, typed in as the limit, cures it
      enter(app, 'wk_dk_hhp', 4162); not(assert, app, /The kill rate needs/); has(assert, app, /✓ The pump delivers the kill rate/);
      enter(app, 'wk_dk_hhp', 5000); has(assert, app, /✓ The pump delivers the kill rate: 12,143 psi needed, 14,\d{3} psi available\./); assert.deepStrictEqual(pump(), ['✓', '✓']);
      r = n(row(app, 'Largest rate the pump delivers')); near(assert, r[0], 625, 0.002, 'largest rate at 5,000 hp'); near(assert, r[1], 13710, 0.002, 'its pressure');
      enter(app, 'wk_dk_curve', ''); has(assert, app, /⚠ The power is within the limit entered\. The pressure is not checked: enter the pump curve\./); not(assert, app, /✓ The pump delivers/);
      enter(app, 'wk_dk_hhp', 1000); sys(app, 'metric');
      const m = lines(app).filter((l) => /The kill rate needs/.test(l))[0] || ''; near(assert, n(m)[0], 4162 * 0.745699872, 1e-3, 'kW: ' + m); near(assert, n(m)[1], 745.7, 1e-3, 'limit kW'); assert.match(m, /needs [\d,]+ kW .* [\d,]+ L\/min at [\d,]+ kPa/); assert.match(report(app), /The kill rate needs 3,104 kW/);
      sys(app, 'imperial'); enter(app, 'wk_dk_curve', CURVE); enter(app, 'wk_dk_hhp', 0); has(assert, app, /✗ The pump power limit must be above 0, or blank\./); assert.deepStrictEqual(pump(), ['no data', 'no data']); not(assert, app, /The pump delivers the kill rate/);
      enter(app, 'wk_dk_hhp', ''); has(assert, app, /✓ The pump delivers the kill rate: 12,143 psi needed, 20,000 psi available\./); near(assert, n(row(app, 'Largest rate the pump delivers'))[0], 712.9, 1e-3, 'without a limit as before');
      enter(app, 'wk_dk_curve', '200 5000\n400 4500\n600 3500\n800 2500'); has(assert, app, /✗ The pump cannot deliver the kill rate: 12,143 psi needed, 3,563 psi available\./);
      enter(app, 'wk_dk_inj', 'none'); enter(app, 'wk_dk_hhp', 1000); has(assert, app, /⚠ The pump power limit is not checked: no pump pressure is worked out/);
    },
  },
  {
    name: 'B7 kill sheet: burst of the tubing beside the surface limits, and a line when the limits are above it', wp: 'V66G',
    run(app, assert) {
      const burst = (od, id, y) => 0.875 * 2 * y * ((od - id) / 2) / od, is = (od, id) => { const r = n(row(app, 'Burst of this tubing, new pipe, J55 / L80')); near(assert, r[0], burst(od, id, 55000), 2e-4, 'J55'); near(assert, r[1], burst(od, id, 80000), 2e-4, 'L80'); return r; };
      wk(app); assert.deepStrictEqual(is(2.875, 2.441), [7265, 10567]); not(assert, app, /more than this tubing holds/, 'the opening values are quiet');
      enter(app, 'wk_tub', 'tubing-4-9.5'); assert.deepStrictEqual(is(4, 3.548), [5438, 7910]);
      has(assert, app, /⚠ The highest pressure here, 6,812 psi, is more than this tubing holds in J55 \(5,438 psi\); J55 is assumed, pick the grade under Completion\. These limits come from the fracture pressure only: the lowest of tubing burst, wellhead and lines is your limit\./);
      assert.ok(!green(tile(app, 'Max surface P')), 'the answer is not green');
      sys(app, 'metric'); has(assert, app, /⚠ The highest pressure here, 46,967 kPa, is more than this tubing holds in J55 \(37,49\d kPa\)/); sys(app, 'imperial');
      all(app, { wk_tub: 'tubing-2.875-6.5', wk_spm: 100 }); tab(app, 'wts_t_wellkill_pump'); has(assert, app, /⚠ The highest pressure here, 9,038 psi, is more than this tubing holds in J55 \(7,265 psi\); J55 is assumed, pick the grade under Completion\./);
      near(assert, 0.052 * (15 - 1.9) * 10000, 6812, 1e-4, 'the static limit is under it');
      enter(app, 'wk_spm', 40); not(assert, app, /more than this tubing holds/);
      all(app, { wk_tub: 'tubing-4-9.5', wk_tvd: 14000, wk_ptvd: 9620, wk_tmd: 14150, wk_bmd: 14250, wk_pbtd: 14400, wk_pres: 7600, wk_fg: 15 }); has(assert, app, /in J55 \(5,438 psi\) and in L80 \(7,910 psi\)/, 'above both grades');
    },
  },
  {
    name: 'B8 chlorides: weight of a NaCl brine within 0.3 % of the table, mg/L in the labels, no weight above saturation', wp: 'V66G',
    run(app, assert) {
      // NaCl in water at 20 degC: per cent by weight, g/cm3 (handbook table)
      const T = [[0, 0.99823], [1, 1.00534], [4, 1.02680], [8, 1.05589], [12, 1.08566], [16, 1.11621], [20, 1.14779], [24, 1.18040], [26, 1.19717]].map(([w, d]) => [w * d * 10, d]);
      const dens = (gl) => { let i = 1; while (T[i][0] < gl && i < T.length - 1) i++; return T[i - 1][1] + (gl - T[i - 1][0]) / (T[i][0] - T[i - 1][0]) * (T[i][1] - T[i - 1][1]); };
      F.go(app, 'chem'); app.flush(1200);
      [[3, 0.003], [10, 0.003], [29.3, 0.003], [48, 0.003], [54, 0.005]].forEach(([a, tol]) => {
        enter(app, 'cl_a', a); const gl = a * 0.1 * 35450 * 1.65 / 1000;
        near(assert, n(row(app, 'Chlorides (mg/L)'))[0], a * 3545, 1e-6, 'chlorides'); near(assert, n(row(app, 'NaCl equivalent (mg/L)'))[0], gl * 1000, 1e-5, 'NaCl');
        near(assert, n(row(app, 'Est. Pressure Gradient'))[0], dens(gl) * 62.428 / 144, tol + 0.0012, a + ' ml gradient'); near(assert, n(row(app, 'Est. Equivalent Mud Wt'))[0], dens(gl) * 8.3454, tol + 0.0012, a + ' ml weight');
        not(assert, app, /More salt than/);
      });
      enter(app, 'cl_a', 29.3); assert.deepStrictEqual([row(app, 'Est. Pressure Gradient'), row(app, 'Est. Equivalent Mud Wt')], ['0.481 psi/ft', '9.25 ppg']);
      enter(app, 'cl_a', 54); assert.deepStrictEqual([row(app, 'Est. Pressure Gradient'), row(app, 'Est. Equivalent Mud Wt')], ['0.521 psi/ft', '10.03 ppg']);
      enter(app, 'cl_a', 90); has(assert, app, /⚠ More salt than a saturated NaCl brine holds \(317 g\/L, 10 ppg\): this is another salt, or check the titration\. No weight is given\./);
      assert.deepStrictEqual([row(app, 'Est. Pressure Gradient'), row(app, 'Est. Equivalent Mud Wt')], ['—', '—']); near(assert, n(row(app, 'Chlorides (mg/L)'))[0], 319050, 1e-6, 'the salt itself still stands');
      sys(app, 'metric'); has(assert, app, /holds \(317 g\/L, 1,198 kg\/m³\)/); enter(app, 'cl_a', 29.3); near(assert, n(row(app, 'Est. Equivalent Mud Wt'))[0], 1111.6, 0.004, 'kg/m3');
      assert.ok(!/ppm/i.test(txt(app.$('cl_res'))) && /mg\/L Cl =/.test(txt(app.$('pgBody'))), 'mg/L everywhere');
    },
  },
  {
    name: 'B10 kill sheet: no green line for a fluid without margin, too light, or close to the fracture pressure at the end', wp: 'V66G',
    run(app, assert) {
      wk(app); const L0 = lines(app); assert.ok(L0.some((l) => /✓ Kill fluid gives 216 psi overbalance/.test(l))); assert.ok(green(tile(app, 'Kill fluid')) && green(tile(app, 'Max surface P')), 'the well the page opens with is green');
      not(assert, app, /only balances|short of the reservoir pressure|to the fracture pressure when/);
      all(app, { wk_pres: 5200, wk_ob: 0 }); near(assert, 0.052 * 10 * 10000, 5200, 1e-12, 'balanced'); has(assert, app, /⚠ The kill fluid only balances the reservoir: there is no overbalance\./); not(assert, app, /gives 0 psi overbalance/); assert.ok(!green(tile(app, 'Kill fluid')));
      all(app, { wk_pres: 5400, wk_ob: 200, wk_kwo: 9 }); assert.strictEqual(Math.round(5400 - 0.052 * 9 * 10000), 720);
      has(assert, app, /✗ The column is 720 psi short of the reservoir pressure: the well flows unless that pressure is held at surface\./); not(assert, app, /stays full/); assert.ok(!green(tile(app, 'U-tube')));
      sys(app, 'metric'); has(assert, app, /✗ The column is 4,965 kPa short/); assert.ok(4965 >= 720 * 6.894757, 'rounded up'); sys(app, 'imperial');
      all(app, { wk_spm: '', wk_kwo: 14.9 }); assert.strictEqual(Math.round(0.052 * 10000 * (15 - 14.9)), 52); has(assert, app, /⚠ Only 52 psi to the fracture pressure when the kill fluid is at the perforations\./); assert.ok(!green(tile(app, 'Max surface P')));
      sys(app, 'metric'); has(assert, app, /⚠ Only 358 kPa to the fracture pressure/); sys(app, 'imperial');
      all(app, { wk_kwo: '', wk_stvd: 8000, wk_sfg: 11.3 }); assert.ok(Math.abs(0.052 * 8000 * (11.3 - 10.8) - 208) < 1e-9); has(assert, app, /⚠ Only 208 psi to the fracture pressure at the casing shoe when/);
    },
  },
  {
    name: 'B11 trip and circulate: too light at rest, too much at rest, and a TVD deeper than the MD are said as they are', wp: 'V66G',
    run(app, assert) {
      circ(app, 'trip', { circ_pore: 10.2 });
      has(assert, app, /✗ The fluid is too light: at rest it gives 10 ppg without back pressure, the pore pressure needs 10\.2 ppg\. Tripping slower does not help: raise the density\./); not(assert, app, /trip slower/);
      enter(app, 'circ_pore', 9.97); has(assert, app, /✗ Swab EMW [\d.]+ ppg is below the pore-pressure EMW 9\.97 ppg: trip slower\./); not(assert, app, /too light/);
      const v = n(row(app, 'Maximum trip speed, swab'))[0]; near(assert, v, 74.8, 0.002, 'largest speed'); enter(app, 'circ_vp', v); has(assert, app, /✓ Swab EMW/, 'the speed that is advised passes');
      all(app, { circ_vp: 90, circ_tfrac: 10.05, circ_back: 200 }); const rest = 10 + 200 / (0.052 * 10000); assert.strictEqual(rest.toFixed(4), '10.3846');
      has(assert, app, /✗ Already at rest the pressure at the bottom equals 10\.3846 ppg, above the fracture EMW of 10\.05 ppg\. Tripping slower does not help: take off back pressure or use a lighter fluid\./);
      sys(app, 'metric'); has(assert, app, /equals 1\.2443 kg\/L, above the fracture EMW of 1\.2043 kg\/L/); sys(app, 'imperial');
      enter(app, 'circ_back', 0); all(app, { circ_pore: 9, circ_tfrac: 12, circ_tvd: 12000 }); has(assert, app, /✗ The string bottom TVD, 12,000 ft, is deeper than its MD, 10,000 ft: check the depths\./); assert.ok(!lines(app).some((l) => /^✓/.test(l)), 'nothing passes on these depths'); assert.ok(!green(tile(app, 'Trip EMW')));
      tab(app, 'wts_t_bottomsup_circ'); enter(app, 'circ_frac', 12); has(assert, app, /✗ The string bottom TVD, 12,000 ft/); assert.ok(!green(tile(app, 'ECD'))); sys(app, 'metric'); has(assert, app, /TVD, 3,657\.6 m, is deeper than its MD, 3,048 m/); sys(app, 'imperial');
      enter(app, 'circ_tvd', 10000); not(assert, app, /deeper than its MD/); has(assert, app, /✓ EMW at bottom/);
      // a mud with a yield stress: heavy enough at rest, yet the slowest trip already takes more than the margin. Neither "too light" nor "trip slower" is true
      tab(app, 'wts_t_bottomsup_trip'); all(app, { circ_fluid: 'pvyp', circ_pore: 9.95 }); has(assert, app, /✗ Swab EMW is below the pore-pressure EMW 9\.95 ppg even at the slowest trip, because the fluid is so stiff/); not(assert, app, /too light|trip slower/);
      all(app, { circ_rho: 9.2, circ_pore: 8.9 }); assert.ok(n(row(app, 'Maximum trip speed, swab'))[0] < 1); has(assert, app, /even at the slowest trip, because the fluid is so stiff/, 'a trip of 0.1 ft/min is no advice'); enter(app, 'circ_rho', 10);
      all(app, { circ_pore: '', circ_tfrac: 10.05 }); has(assert, app, /✗ Surge EMW is above the fracture EMW 10\.05 ppg even at the slowest trip/);
      // water: exactly at the limit there is no yield stress to blame, and the density that the message names must not come back as "too light"
      all(app, { circ_fluid: 'newtonian', circ_tfrac: '', circ_pore: 10.2 }); has(assert, app, /too light/); enter(app, 'circ_rho', 10.2); has(assert, app, /✗ At rest the fluid only balances the pore pressure: 10\.2 ppg without back pressure against 10\.2 ppg\./); not(assert, app, /too light|so stiff|trip slower/);
      enter(app, 'circ_rho', 10.3); has(assert, app, /✓ Swab EMW/); all(app, { circ_pore: '', circ_rho: 10, circ_tfrac: 10 }); has(assert, app, /✗ Already at rest the pressure at the bottom equals 10 ppg, the same as the fracture EMW of 10 ppg\./); not(assert, app, /so stiff/);
      // back pressure on a fluid that is too heavy by itself: taking it off is not enough
      all(app, { circ_rho: 10.1, circ_tfrac: 10.05, circ_back: 200 }); has(assert, app, /use a lighter fluid; less back pressure alone is not enough\./); enter(app, 'circ_back', 0); has(assert, app, /✗ Already at rest the pressure at the bottom equals 10\.1 ppg.*use a lighter fluid\./);
    },
  },
  {
    name: 'B1, B7 dynamic kill: the pressure of the kill rate against the burst of the tubing it is pumped down', wp: 'V66G',
    run(app, assert) {
      const j55 = 0.875 * 55000 * (2.875 - 2.441) / 2.875, l80 = j55 * 80 / 55; assert.deepStrictEqual([Math.round(j55), Math.round(l80)], [7265, 10567]);
      wk(app, { wk_dk_on: true, wk_dk_ppg: 9.5, wk_dk_curve: '200 14000\n800 14000' }); has(assert, app, /✓ The pump delivers the kill rate: 12,143 psi needed/); has(assert, app, /⚠ The pump pressure at the kill rate, 12,143 psi, is more than this tubing holds as new pipe in J55 \(7,265 psi\) and in L80 \(10,567 psi\)\. Check its grade, or take a heavier fluid\./);
      enter(app, 'wk_dk_ppg', 9.8); has(assert, app, /in J55 \(7,265 psi\)\. Check its grade/); sys(app, 'metric'); has(assert, app, /in J55 \(50,089 kPa\)\. Check/); sys(app, 'imperial');
      enter(app, 'wk_dk_ppg', 10.2); not(assert, app, /holds as new pipe/, 'the heavier fluid that is advised cures it');
      all(app, { wk_dk_ppg: 9.5, wk_dk_inj: 'none' }); not(assert, app, /holds as new pipe/); all(app, { wk_dk_inj: 'pipe', wk_dk_injd: 4.276 }); not(assert, app, /holds as new pipe/, 'a pipe with another bore: its OD is not known');
      // a path taken from Nodal Analysis, 4-1/2 over 3-1/2 in: the weaker of the two
      app.win.WTS_wp_model.write(app.toWin({ survey: [[0, 0], [8000, 8000]], strings: [{ kind: 'tubing', id: 3.958, od: 4.5, topMd: 0, botMd: 5000, rough: 0.0006 }, { kind: 'tubing', id: 2.992, od: 3.5, topMd: 5000, botMd: 7900, rough: 0.0006 }, { kind: 'casing', id: 8.681, od: 9.625, topMd: 0, botMd: 8100, rough: 0.0006 }] }));
      app.storage.setItem('wts_page_wellperf', JSON.stringify({ f: { wp_midPerf: '8000', wp_pr: '5214.696' } }));
      all(app, { wk_dk_ppg: 9, wk_dk_injd: '', wk_dk_wpath: 'annulus' }); app.click('wk_dk_pull'); app.flush(500); assert.strictEqual(Math.round(0.875 * 55000 * (4.5 - 3.958) / 4.5), 5796); has(assert, app, /⚠ The pump pressure at the kill rate, [\d,]+ psi, is more than this tubing holds as new pipe in J55 \(5,796 psi\)/);
    },
  },
  {
    name: 'B13 dynamic kill: a fluid that is heavy enough still has to fill the path against the flow', wp: 'V66G',
    run(app, assert) {
      wk(app, { wk_dk_on: true }); const bbl = Math.PI / 4 * (6.184 * 6.184 - 2.875 * 2.875) / 144 * 10000 / 5.614583; assert.strictEqual(Math.round(bbl), 291);
      has(assert, app, /⚠ Once the path is full of 10\.80 ppg fluid \(291 bbl\) it holds the reservoir\. The rate needed to fill it against the flow is not worked out here\./); not(assert, app, /no kill rate is needed/);
      sys(app, 'metric'); has(assert, app, /⚠ Once the path is full of 1,294 kg\/m³ \(10\.80 ppg\) fluid \(46\.3 m³\)/); sys(app, 'imperial');
      enter(app, 'wk_dk_path', 'pipe'); has(assert, app, /fluid \(58 bbl\) it holds/); near(assert, Math.PI / 4 * 2.441 * 2.441 / 144 * 10000 / 5.614583, 58, 0.01, 'the bore of the tubing');
      all(app, { wk_dk_path: 'annulus', wk_dk_ppg: 9.5 }); has(assert, app, /✓ Minimum kill rate 587\.4 gpm/); not(assert, app, /Once the path is full/);
      // a path of several sections: the sum of them
      const r = app.win.WTS_wk_dynamic.compute(app.toWin({ p_res_psig: 5000, kill_ppg: 11, path: { segments: [{ kind: 'annulus', d2_in: 6, d1_in: 3, md0: 0, md1: 4000, tvd0: 0, tvd1: 4000 }, { kind: 'pipe', id: 5, md0: 4000, md1: 10000, tvd0: 4000, tvd1: 9500 }] } }));
      assert.ok(r.ok && r.dead0); near(assert, r.path_bbl, (27 * 4000 + 25 * 6000) / 1029.4, 1e-3, 'sections');
    },
  },
  {
    name: 'B14, E2.m3 brines: lighter than water is refused as a pass, a brine outside the list is not checked and says so', wp: 'V66G',
    run(app, assert) {
      F.go(app, 'complfluids'); app.flush(1000); tab(app, 'wts_t_complfluids_brine'); all(app, { cmf_tgt: '', cmf_a: '2', cmf_ra: 9.4, cmf_b: '2', cmf_rb: 7 });
      has(assert, app, /✗ Brine B is lighter than fresh water \(8\.33 ppg\): check the density\./); not(assert, app, /No crystallisation/); assert.match(row(app, 'Blend density'), /^8\.20 ppg/);
      sys(app, 'metric'); has(assert, app, /lighter than fresh water \(998 kg\/m³\)/); sys(app, 'imperial');
      all(app, { cmf_b: '0', cmf_rb: 8.3 }); not(assert, app, /lighter than/);
      // fresh water is typed as 8.33, 8.34 or 1 kg/L, and it is no salt
      ['8.33', '8.34', '8.35'].forEach((x) => { enter(app, 'cmf_rb', x); has(assert, app, /✓ No crystallisation or compatibility flags/, x); }); enter(app, 'cmf_rb', 8.5); has(assert, app, /✗ Brine B is above the usual maximum density of Fresh water/);
      sys(app, 'metric'); enter(app, 'cmf_rb', 1); has(assert, app, /✓ No crystallisation or compatibility flags/); sys(app, 'imperial');
      all(app, { cmf_a: '-1', cmf_ra: 19 }); has(assert, app, /⚠ Brine A is not in the list: its density limit, crystallisation and compatibility are not checked\./); not(assert, app, /No crystallisation/);
      all(app, { cmf_b: '-1', cmf_rb: 7 }); has(assert, app, /⚠ Brines A and B are not in the list/); not(assert, app, /No crystallisation/);
      all(app, { cmf_a: '2', cmf_ra: 9, cmf_b: '2', cmf_rb: 8.6 }); has(assert, app, /✓ No crystallisation or compatibility flags/);
    },
  },
  {
    name: 'E2.m1 a fracture gradient at the shoe without the shoe depth is said, on the page and in the report', wp: 'V66G',
    run(app, assert) {
      wk(app); not(assert, app, /shoe is not checked/); enter(app, 'wk_sfg', 9); has(assert, app, /⚠ The casing shoe is not checked: enter its TVD too\./); assert.strictEqual(lines(app).filter((l) => /shoe is not checked/.test(l)).length, 1, 'once'); assert.ok(!green(tile(app, 'Max surface P')), 'the answer is not green while the shoe is not checked');
      sys(app, 'metric'); has(assert, app, /shoe is not checked/); sys(app, 'imperial'); enter(app, 'wk_stvd', 8000); not(assert, app, /shoe is not checked/); assert.strictEqual(row(app, 'Shoe: max surface pressure start'), Math.round(0.052 * (9 - 1.9) * 8000).toLocaleString('en-US') + ' psi / ' + Math.round(0.052 * (9 - 10.8) * 8000) + ' psi');
    },
  },
  {
    name: 'E2.m2 circulate and trip: densities from 6 to 25 ppg, blank stays blank, a stored one outside gives no result', wp: 'V66G',
    run(app, assert) {
      const err = () => Array.from(app.$('circ_root').querySelectorAll('.val-error')).map(txt).join(' ');
      circ(app, 'circ', { circ_frac: 1005 }); assert.match(err(), /Fracture EMW must be between 6 ppg and 25 ppg, or blank\./); not(assert, app, /at or below the fracture EMW/); assert.match(txt(tile(app, 'ECD')), /—/);
      sys(app, 'metric'); assert.match(err(), /between 0\.719 kg\/L and 2\.995 kg\/L/); enter(app, 'circ_frac', 2.995); assert.strictEqual(err(), '', 'the limit itself is taken'); enter(app, 'circ_frac', 0.719); assert.strictEqual(err(), ''); sys(app, 'imperial');
      enter(app, 'circ_frac', ''); assert.strictEqual(err(), ''); not(assert, app, /fracture EMW \d/);
      enter(app, 'circ_rho', 100); assert.match(err(), /Fluid density must be between 6 ppg and 25 ppg\./); assert.ok(!/Pump pressure|ECD at the string/.test(report(app)), 'and no old result in the report');
      F.go(app, 'home'); app.flush(400); F.go(app, 'bottomsup'); app.flush(800); tab(app, 'wts_t_bottomsup_circ'); assert.strictEqual(app.$('circ_rho').value, '100', 'the stored value is shown'); assert.match(err(), /Fluid density must be between/);
      enter(app, 'circ_rho', 10); tab(app, 'wts_t_bottomsup_trip'); enter(app, 'circ_pore', 99); assert.match(err(), /Pore-pressure EMW must be between 6 ppg and 25 ppg, or blank\./); enter(app, 'circ_pore', ''); enter(app, 'circ_tfrac', 100.5); assert.match(err(), /Fracture EMW must be between/); enter(app, 'circ_tfrac', ''); assert.strictEqual(err(), '');
    },
  },
  {
    name: 'E2 ordinary cases stay quiet', wp: 'V66G',
    run(app, assert) {
      const NEW = /only balances|short of the reservoir|to the fracture pressure (at the casing shoe )?when|more than this tubing holds|shoe is not checked|The kill rate needs|power limit|power is within|too light|Already at rest|slowest trip|deeper than|lighter than fresh|not in the list|More salt than|must be between|usual maximum density|holds as new pipe/;
      const quiet = (what) => { const t = lines(app).join(' | ') + ' ' + Array.from(app.$('pgBody').querySelectorAll('.val-error')).map(txt).join(' | '); assert.ok(!NEW.test(t), what + ': ' + t); };
      wk(app); quiet('opening values');
      const depth = (tvd, pk) => ({ wk_tvd: tvd, wk_tmd: tvd + 50, wk_bmd: tvd + 120, wk_pbtd: tvd + 250, wk_pmd: pk, wk_ptvd: pk });
      all(app, Object.assign(depth(6000, 5800), { wk_pres: 2500, wk_fg: 13, wk_spm: 30 })); quiet('low pressure gas well, 6,000 ft');
      all(app, Object.assign(depth(9500, 9300), { wk_pres: 4300, wk_wf: 7, wk_fg: 14.5, wk_tub: 'tubing-3.5-9.3', wk_spm: 60, wk_od: 0 })); quiet('oil well with 3-1/2 tubing');
      all(app, Object.assign(depth(11500, 11300), { wk_pres: 8000, wk_wf: 2.2, wk_fg: 17, wk_tub: 'tubing-2.875-8.7', wk_spm: 20, wk_stvd: 9000, wk_sfg: 16.5 })); quiet('high pressure gas well with a shoe');
      all(app, Object.assign(depth(10000, 9800), { wk_pres: 5400, wk_wf: 1.9, wk_fg: 15, wk_tub: 'tubing-2.875-6.5', wk_spm: '', wk_stvd: '', wk_sfg: '' })); quiet('no pump speed, no shoe');
      all(app, { wk_dk_on: true, wk_dk_ppg: 9.6, wk_dk_injd: 4.276, wk_dk_curve: '200 5000\n400 4500\n600 3500\n800 2500' }); quiet('dynamic kill with a pump curve and no power limit'); enter(app, 'wk_dk_hhp', 1500); quiet('and with enough power');
      circ(app, 'circ'); quiet('circulate, blank fields'); all(app, { circ_frac: 13, circ_back: 150, circ_q: 200 }); quiet('high rate, back pressure'); all(app, { circ_mode: 'reverse', circ_q: 40, circ_tvd: 7600 }); quiet('reverse in a deviated well');
      tab(app, 'wts_t_bottomsup_trip'); all(app, { circ_pore: 8.8, circ_tfrac: 13, circ_vp: 60 }); quiet('trip inside the window');
      F.go(app, 'complfluids'); app.flush(1000); tab(app, 'wts_t_complfluids_brine'); quiet('two heavy brines'); all(app, { cmf_tgt: 9.5, cmf_a: '3', cmf_ra: 9.8, cmf_b: '0', cmf_rb: 8.33 }); quiet('salt brine and fresh water');
      F.go(app, 'chem'); app.flush(1000); quiet('strong brine'); enter(app, 'cl_a', 5.5); quiet('seawater'); all(app, { cl_a: 1.8, cl_n: 0.0282, cl_d: 100 }); quiet('fresh water');
    },
  },
];
