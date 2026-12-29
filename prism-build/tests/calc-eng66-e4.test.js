// Release 6.6, engineering check of all calculators, lane E4: Flare Simulation, Relief Valve Sizing, Flame Arrestor, SO2 / H2S Dispersion.
// Every number here is worked out in the test on its own way (geometry step by step, mass flow, bisection), not with the function under test.
//   A2    radiation at grade: the last column is the farthest any lean of the flame can give; "not reached" there only where the level ends below the tip
//   A5    a choked tip: Mach 1, sonic exit velocity, the pressure it needs          E4.m1 noise without a step at Mach 1
//   A6    viscosity correction worked out to its end, ⚠ below the curve            A8 what the chosen orifice passes; words of the inlet check
//   A11   steam above 3,200 psia is refused      A12, A13 texts      E4.m2 below 15 psig      E4.m3 pressure at an open end      E4.m4 maximum at the leak
//   R     a refusal replaces the old result in the reports; a level above those for people says so (A12 for labels stored by 6.5)
//   Q     ordinary cases stay quiet
'use strict';
const F = require('./_ui63-frame');
const WP = 'V66G', M = 0.3048;
const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const enter = (app, id, v) => { const e = app.$(id); if (e.tagName === 'SELECT') e.value = String(v); else F.type(app, e, v); e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(400); after(app); };
const after = (app) => { const K = app.win.WTS_pageKit.get(); if (K && K.after) K.after(); };      // the browser sees new results by itself, the harness has no observer
const all = (app, o) => Object.keys(o).forEach((k) => enter(app, k, o[k]));
const report = (app) => JSON.stringify(app.win.WTS_reportModel.page({}));
const says = (app) => Array.from(app.$('pgBody').querySelectorAll('.pgk-l,.val-error li')).filter((x) => !x.closest('.wts-pane-off')).map(txt);
const bad = (app) => says(app).filter((l) => /^(⚠|✗)/.test(l));
const tile = (app, name) => txt(Array.from(app.$('pgBody').querySelectorAll('.wts-a')).find((x) => txt(x).indexOf(name) === 0));
const tab = (app, k) => { app.click(app.$('wts_t_prv_' + k)); app.flush(500); };
const sys = (app, s) => { app.win.WTS_units.setSystem(s); app.flush(500); after(app); };
const row = (app, res, l) => { const r = Array.from(app.$(res).querySelectorAll('.rrow:not(.rp-skip)')).find((x) => txt(x.querySelector('.rl')).indexOf(l) === 0); return r ? txt(r.querySelector('.rv')) : null; };
const num = (t) => parseFloat(String(t).replace(/,/g, ''));

// ── by hand: flame of API 521 (point source), lengths in m ──
const heat = (q, h, eff) => q * 1e6 / 24 * h * eff / 100 * 0.29307107;                    // W
const flame = (W) => 0.00326 * Math.pow(W, 0.478);
const radius = (W, f, tau, lev) => Math.sqrt(f * tau * W / 1000 * (0.000293071 / 0.00029307107) / (4 * Math.PI * lev));
const at = (D, L, H, deg) => { const t = deg * Math.PI / 180, h = H + L / 2 * Math.cos(t); return D > h ? L / 2 * Math.sin(t) + Math.sqrt(D * D - h * h) : -Infinity; };      // reach at grade with the flame leaning by deg
const LEV = [9.46, 6.31, 4.73, 1.58];
const shown = (app) => Array.from(app.$('fl_rad_s').querySelectorAll('tr')).slice(1).map((r) => txt(r.cells[3]));
function columnIs(app, assert, q, h, eff, f, Hft, want) {
  const W = heat(q, h, eff), L = flame(W), H = Hft * M;
  LEV.forEach((lev, i) => {
    const D = radius(W, f, 1, lev); let most = -Infinity; for (let d = 0; d <= 90; d += 0.5) most = Math.max(most, at(D, L, H, d));
    assert.strictEqual(most > 0, D > H, 'some lean brings it down only when it reaches below the tip');
    if (D > H) assert.ok(Math.abs(most - at(D, L, H, 90)) < 1e-9, 'the flame laid flat is the farthest of all leans');
    assert.strictEqual(shown(app)[i], want[i] === null ? 'not reached' : want[i] + ' ft', 'level ' + lev);
    if (want[i] !== null) assert.ok(Math.abs(most / M - want[i]) <= 0.51, 'by hand ' + most / M + ', shown ' + want[i]); else assert.ok(D <= H);
  });
}

module.exports = [
  {
    name: 'A2 flare: the last column is the farthest any lean of the flame can give, in the table, the tile and all reports', wp: WP,
    run(app, assert) {
      F.go(app, 'flare'); app.flush(400);
      columnIs(app, assert, 10, 1000, 98, 0.2, 30 / M, [null, null, null, 96]); assert.strictEqual(tile(app, '500 Btu at grade'), '500 Btu at gradeup to 96 ft');
      enter(app, 'fl_H', '40'); columnIs(app, assert, 10, 1000, 98, 0.2, 40, [63, 79, 91, 146]);
      const note = txt(app.$('fl_rad_s')); assert.match(note, /holds for every lean: go by it for people/); assert.match(note, /drawn here \(16°\): about 65°/); assert.ok(!/never comes down/.test(note));
      let csv = '', pdf = ''; app.win.__reportOverride = (t, c) => { pdf = c; }; app.win.flareExportPDF(); assert.match(pdf, /At grade, at most/); assert.match(pdf, /go by it for people/);
      assert.match(report(app), /At grade, at most: flame laid over by the wind \(m\)/); assert.match(report(app), /go by it for people/); assert.ok(report(app).indexOf('"146"') > 0 || />146</.test(report(app)) || /146/.test(report(app)));
      // the example of API 521: 100,000 lb/h of M 46.1, 1.5 ft tip, 110 ft stack, wind 20 mph; the standard has 2,000 Btu/h/ft² at 150 ft
      all(app, { fl_flow: '19.757', fl_nhv: '2611.7', fl_mw: '46.1', fl_eff: '100', fl_F: '0.3', fl_D: '18', fl_Ta: '300', fl_W: '20', fl_H: '110' });
      columnIs(app, assert, 19.757, 2611.7, 100, 0.3, 110, [157, 202, 235, 387]); assert.ok(num(shown(app)[1]) >= 150, 'not nearer than the standard');
      sys(app, 'metric'); assert.strictEqual(shown(app)[1], '61.7 m'); assert.match(tile(app, '1.58 kW/m² at grade'), /up to 117\.8 m/); sys(app, 'imperial');
      enter(app, 'fl_W', '200'); assert.ok(!/much further than drawn/.test(txt(app.$('fl_rad_s'))) || app.win._flKeep.tiltDeg < 60, 'no word about a lean that is drawn as large');
      enter(app, 'fl_W', '0'); assert.ok(!/much further than drawn/.test(txt(app.$('fl_rad_s'))), 'calm air: a real flame stands upright too'); assert.match(txt(app.$('fl_rad_s')), /go by it for people/); assert.strictEqual(shown(app)[1], '202 ft', 'the last column does not follow the wind');
      app.click(app.find('.wts-seg [data-v="plan"]')); app.flush(100); enter(app, 'fl_H', '900'); app.$('fl_canvas')._log.length = 0; app.win.resetFlare2DView(); assert.match(app.canvasTexts('fl_canvas').join('|'), /As drawn, no level reaches the ground/); assert.deepStrictEqual(shown(app), ['not reached', 'not reached', 'not reached', 'not reached']); assert.strictEqual(tile(app, '500 Btu at grade'), '500 Btu at gradenot reached');
      F.go(app, 'help'); assert.ok(!/From the heat at grade yes/.test(JSON.stringify(app.win.WTS_help.load ? app.win.WTS_help.load() : '')), 'help');
      assert.deepEqual(app.consoleErrors(), []); void csv;
    },
  },
  {
    name: 'A5 E4.m1 flare: a choked tip leaves at Mach 1 and says the pressure it needs; the noise has no step on the way there', wp: WP,
    run(app, assert) {
      const W = app.win; F.go(app, 'flare'); app.flush(400);
      assert.match(W.WTS_units.displayValue(app.$('fl_V')), /^56\.7/); assert.strictEqual(tile(app, 'Exit Mach'), 'Exit Mach0.043'); assert.deepStrictEqual(bad(app), []);
      const P0 = 10 * Math.log10(heat(10, 1000, 98)); assert.near(W._flKeep.PWL, P0 + 20 * Math.log10(W._flKeep.Ma) + 80, 1e-4, 'a slow tip as before');
      enter(app, 'fl_D', '2');
      // mass flow through the choked tip: m = A·P0·√(k·M/(R·T0))·(2/(k+1))^((k+1)/(2(k−1)))
      const k = 1.28, T0 = 298.15, R = 8314 / 20, A = Math.PI / 4 * 0.0508 * 0.0508, m = 10e6 * 0.02832 / 86400 * 101325 / (R * 288.15), p0 = m / A / Math.sqrt(k / (R * T0)) / Math.pow(2 / (k + 1), (k + 1) / (2 * (k - 1))) / 6894.757, v = Math.sqrt(2 * k / (k + 1) * R * T0) / M;
      assert.strictEqual(Math.round(p0), 105); assert.strictEqual(Math.round(v), 1224);
      assert.strictEqual(Math.round(num(W.WTS_units.displayValue(app.$('fl_V')))), 1224); assert.strictEqual(tile(app, 'Exit Mach'), 'Exit Mach1');
      const line = '⚠ The tip is choked: 10 MMSCFD through 2 in needs about 105 psia in the tip. The gas leaves at Mach 1. A larger tip lowers the pressure and the noise.';
      assert.ok(says(app).indexOf(line) >= 0, says(app).join(' | ')); assert.ok(report(app).indexOf(line) > 0); assert.match(report(app), /Worked out at Mach 1 and on the high side: ask the flare supplier/);
      app.click(app.$('wts_t_flare_noise')); app.flush(300); assert.ok(says(app).indexOf(line) >= 0, 'on both tabs'); assert.match(txt(app.$('fl_noi_s')), /on the high side: ask the flare supplier/);
      sys(app, 'metric'); assert.ok(says(app).some((l) => /283\.2 10³ Sm³\/d through 50\.8 mm needs about 726 kPa\(a\)/.test(l)), says(app).join('|')); assert.ok(!/ in needs|psia/.test(says(app).join('|'))); sys(app, 'imperial');
      // the noise: rises all the way as the tip gets narrower, never by a step, and stays at its value of Mach 1 for every choked tip
      let last = null; for (let d = 20; d >= 1; d -= d > 5 ? 0.5 : 0.05) { W.WTS_units.applyCanonical(app.$('fl_D'), d * 0.0254); W.calcFlare(); const K = W._flKeep, Ma = K.Ma; if (last) { assert.ok(K.PWL >= last.p - 1e-9, 'never quieter: ' + d); assert.ok(K.PWL - last.p <= 40 * Math.log10(Ma / last.m) + 1e-6, 'no step at ' + d); assert.ok(K.Uj >= last.u - 1e-9 && K.Uj <= v * M + 1e-9, 'velocity'); } if (Ma > 0.3163) assert.near(K.PWL, P0 + 40 * Math.log10(Ma) + 90, 1e-3); last = { p: K.PWL, m: Ma, u: K.Uj }; }
      assert.near(last.p, P0 + 90, 1e-3); enter(app, 'fl_D', '4.11'); const a = num(tile(app, '85 dBA out to').replace('85 dBA out to', '')); enter(app, 'fl_D', '4.09'); const b = num(tile(app, '85 dBA out to').replace('85 dBA out to', '')); assert.ok(Math.abs(a - b) < 40, a + ' ' + b);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'A12 A13 texts: the ready level is one without people; superheat makes the valve larger', wp: WP,
    run(app, assert) {
      F.go(app, 'flare'); app.flush(400); app.win.addFlareThreshold(); app.flush(300); after(app); assert.match(txt(app.$('fl_rad_s')), /5,00015\.77 kW\/m² · Equipment, no people/); assert.match(report(app), /Equipment, no people/); assert.ok(!/Emergency short/.test(report(app)));
      F.go(app, 'prv'); app.flush(300); tab(app, 'steam'); const t = txt(app.$('prv_body')); assert.match(t, /the valve has to be larger/); assert.ok(!/reduces the required area/.test(t));
      const sat = 10000 / (51.5 * (500 * 1.1 + 14.7) * 0.975); assert.strictEqual(num(row(app, 'ps_res', 'Required Area')), +sat.toFixed(4)); all(app, { ps_type: 'sup', ps_t: '700' }); assert.strictEqual(num(row(app, 'ps_res', 'Required Area')), +(sat / 0.86).toFixed(4)); assert.strictEqual(+(sat / 0.86).toFixed(4), 0.4101);
    },
  },
  {
    name: 'A6 relief valve, liquid: the area is a solution of its own equation, also for a thick oil; below the viscosity curve it says so', wp: WP,
    run(app, assert) {
      F.go(app, 'prv'); app.flush(300); tab(app, 'liquid'); all(app, { pl_q: '60', pl_sg: '0.98' });
      const A0 = 60 / (38 * 0.65) * Math.sqrt(0.98 / 300), kv = (A, mu) => { const Re = 2800 * 60 * 0.98 / (mu * Math.sqrt(A)); return 1 / (0.9935 + 2.878 / Math.sqrt(Re) + 342.75 / Math.pow(Re, 1.5)); };
      const root = (mu) => { let a = A0 / 2, b = 1e4; for (let i = 0; i < 200; i++) { const c = (a + b) / 2; if (c * kv(c, mu) < A0) a = c; else b = c; } return a; };      // A·Kv(A) = A0 by bisection
      [['1', 'E', false], ['1000', 'E', false], ['10000', 'J', true], ['15000', 'N', true]].forEach(([mu, o, w]) => {
        enter(app, 'pl_mu', mu); const A = root(+mu); assert.strictEqual(num(row(app, 'pl_res', 'Required Area')), +A.toFixed(4), mu + ' cP'); assert.strictEqual(num(row(app, 'pl_res', 'Kv')), +kv(A, +mu).toFixed(4)); assert.strictEqual(row(app, 'pl_res', 'Selected')[0], o, mu + ' cP');
        assert.strictEqual(bad(app).some((l) => /viscosity curve of API 520, which ends at about 0\.3/.test(l)), w, mu + ' cP: ' + bad(app).join());
      });
      assert.strictEqual(+root(1000).toFixed(4), 0.1635); assert.strictEqual(+root(15000).toFixed(3), 4.033); assert.ok(bad(app).some((l) => l.indexOf('⚠ Kv 0.034 is below') === 0)); assert.match(report(app), /⚠ Kv 0\.034 is below the viscosity curve/);
      let pdf = ''; app.win.__reportOverride = (t, c) => { pdf = c; }; app.win.prvExportPDF('liquid'); assert.match(pdf, /Kv 0\.034 is below/);
      sys(app, 'metric'); assert.strictEqual(num(row(app, 'pl_res', 'Required Area')), Math.round(root(15000) * 645.16)); assert.ok(bad(app).some((l) => /Kv 0\.034/.test(l)));
    },
  },
  {
    name: 'A8 relief valve: the gas tab says what the chosen orifice passes; the inlet check asks for that flow and promises no more than it does', wp: WP,
    run(app, assert) {
      F.go(app, 'prv'); app.flush(400); const P1 = 250 * 1.1 + 14.7, C = 520 * Math.sqrt(1.4 * Math.pow(2 / 2.4, 6)), A = 50000 / (C * 0.975 * P1) * Math.sqrt(760 / 28.97), W = 50000 * 2.853 / A;
      assert.strictEqual(Number(W.toPrecision(4)), 56020); assert.strictEqual(row(app, 'pg_res', 'Orifice L passes'), '56,020 lb/h'); assert.match(report(app), /Orifice L passes/); let pdf = ''; app.win.__reportOverride = (t, c) => { pdf = c; }; app.win.prvExportPDF('gas'); assert.match(pdf, /Orifice L passes<\/span><span class="val">56,020 lb\/h/);
      sys(app, 'metric'); assert.strictEqual(num(row(app, 'pg_res', 'Orifice L passes')), Number((W * 0.45359237).toPrecision(4))); assert.match(row(app, 'pg_res', 'Orifice L passes'), /kg\/h/); sys(app, 'imperial');
      enter(app, 'pg_w', '900000'); assert.strictEqual(row(app, 'pg_res', 'Orifice'), null, 'none passes this load');
      tab(app, 'inlet'); const f = app.$('pi_w').closest('.fg-item'); assert.match(txt(f), /[Vv]alve [Ww]ide [Oo]pen/); assert.match(txt(f), /Rated capacity from the valve certificate, not your relief load/);
      const loss = (w) => { const v = w / 3600 / 1.2 / (Math.PI / 4 * Math.pow(4.026 / 12, 2)), K = 0.018 * 25 * 12 / 4.026 + 0.5 + 2 * 30 * 0.018 + 8 * 0.018; return K * 1.2 * v * v / (2 * 32.174 * 144) / 250 * 100; };
      all(app, { pi_id: '4.026', pi_len: '25', pi_w: '56020' }); assert.strictEqual(+loss(56020).toFixed(2), 3.42); assert.match(row(app, 'pi_res', 'Inlet'), /3\.42%/); assert.match(row(app, 'pi_res', 'Status'), /^✗/);
      enter(app, 'pi_w', '50000'); assert.strictEqual(row(app, 'pi_res', 'Status'), '✓ Within 3 % of the set pressure'); assert.match(report(app), /Within 3 % of the set pressure/); assert.ok(!/chatter risk/.test(report(app))); assert.match(report(app), /Flow with the Valve Wide Open/);
    },
  },
  {
    name: 'A11 relief valve, steam: above 3,200 psia there is no size and no letter, also for a stored case; below it is as before', wp: WP,
    run(app, assert) {
      F.go(app, 'prv'); app.flush(300); tab(app, 'steam'); all(app, { ps_w: '100000', ps_ps: '2800' }); const P = 2800 * 1.1 + 14.7, KN = (0.1906 * P - 1000) / (0.2292 * P - 1061); assert.strictEqual(num(row(app, 'ps_res', 'Required Area')), +(100000 / (51.5 * P * 0.975 * KN)).toFixed(4)); assert.match(row(app, 'ps_res', 'Selected'), /^H/);
      const no = (re) => { const L = bad(app); assert.ok(L.some((l) => re.test(l)), L.join('|')); assert.strictEqual(app.$('ps_res').querySelector('.rbox,.rrow'), null, 'no result box'); assert.match(report(app), /where this steam equation ends/); assert.ok(!/Steam PRV Sizing Results/.test(report(app))); assert.strictEqual(app.win._prvBy.steam, null); };
      enter(app, 'ps_ps', '4250'); no(/^✗ Relieving pressure 4,689\.7 psia is above 3,200 psia, where this steam equation ends\. This page cannot size it: ask the valve maker\.$/); ['4000', '5000'].forEach((p) => { enter(app, 'ps_ps', p); no(/is above 3,200 psia/); });
      all(app, { ps_pb: '4000' }); no(/is above 3,200 psia/); assert.ok(!/Gas \/ vapour with molecular/.test(txt(app.$('ps_res'))), 'not sent to the gas tab');
      sys(app, 'metric'); no(/is above 22,063 kPa\(a\)/); sys(app, 'imperial'); app.win.WTS_pageAutosave.flush(); app.hook.nav('home'); app.flush(200); F.go(app, 'prv'); app.flush(400); if (!app.$('ps_ps')) tab(app, 'steam'); assert.strictEqual(app.win.WTS_units.displayValue(app.$('ps_ps')), '5000', 'the stored value stands'); no(/is above 3,200 psia/);
    },
  },
  {
    name: 'E4.m2 relief valve: below 15 psig the page names the standard for tank vents, on gas, steam and liquid', wp: WP,
    run(app, assert) {
      F.go(app, 'prv'); app.flush(300); const re = /^⚠ API 520 starts at a set pressure of 15 psig\. Size the vent of a tank below that after API 2000\.$/;
      [['gas', 'pg'], ['steam', 'ps'], ['liquid', 'pl']].forEach(([k, p]) => { tab(app, k); all(app, { [p + '_pb']: '0', [p + '_ps']: '15' }); assert.ok(!bad(app).some((l) => /API 2000/.test(l)), k + ' at 15'); enter(app, p + '_ps', '14'); assert.ok(bad(app).some((l) => re.test(l)), k + ': ' + bad(app).join('|')); assert.ok(row(app, p + '_res', 'Selected'), 'no refusal'); assert.match(report(app), /Size the vent of a tank below that after API 2000/); });
      sys(app, 'metric'); enter(app, 'pl_ps', '100'); assert.ok(bad(app).some((l) => /starts at a set pressure of 103 kPa\(g\)/.test(l)), bad(app).join('|')); enter(app, 'pl_ps', '103'); assert.ok(!bad(app).some((l) => /API 2000/.test(l)), 'the limit as it is shown cures it');
    },
  },
  {
    name: 'E4.m3 flame arrestor: a pressure at an open end is refused, typed or stored; 0 gives the size, in line it counts', wp: WP,
    run(app, assert) {
      F.go(app, 'flamearr'); app.flush(300); const rec = () => txt(app.$('fa_res').querySelector('.rbox-title')), line = /^✗ An end-of-line arrestor opens to the air: type 0 psig as operating pressure here, or choose In-Line\.$/;
      const dP = (id, P, K) => { const T = 86 + 460, q = 500e3 / 86400 * T / 520 * 14.7 / P, v = q / (Math.PI / 4 * id * id / 144); return K * (P * 18 / 10.7316 / T) * v * v / 2 / 32.174 / 144; };
      assert.match(rec(), /^Recommended: 3"/); assert.ok(dP(2.067, 14.7, 11) > 1 && dP(3.068, 14.7, 11) < 1); enter(app, 'fa_p', '50'); assert.ok(bad(app).some((l) => line.test(l)), bad(app).join('|')); assert.strictEqual(rec(), ''); assert.match(report(app), /opens to the air: type 0 psig/); assert.ok(!/Recommended/.test(report(app)));
      app.win.WTS_pageAutosave.flush(); app.hook.nav('home'); app.flush(200); F.go(app, 'flamearr'); app.flush(400); assert.strictEqual(app.win.WTS_units.displayValue(app.$('fa_p')), '50'); assert.ok(bad(app).some((l) => line.test(l))); assert.strictEqual(rec(), '');
      sys(app, 'metric'); assert.ok(bad(app).some((l) => /type 0 kPa as operating pressure/.test(l))); enter(app, 'fa_p', '0'); assert.match(rec(), /3"/); sys(app, 'imperial');
      enter(app, 'fa_p', '0.5'); assert.match(rec(), /Recommended/, 'within the drop allowed'); all(app, { fa_type: 'il', fa_p: '50' }); assert.match(rec(), /2" \(In-Line\)/); assert.ok(dP(2.067, 64.7, 10) < 1); assert.deepStrictEqual(bad(app), []);
    },
  },
  {
    name: 'E4.m4 dispersion: a leak at the ground has its maximum at the leak, not where the calculation starts', wp: WP,
    run(app, assert) {
      F.go(app, 'dispersion'); app.flush(300); const u10 = num(app.win.WTS_units.displayValue(app.$('ds_u10'))), cls = app.$('ds_cls').value; assert.strictEqual(cls, 'D');
      const c = (ft, lb) => { const x = ft * M, sy = 0.08 * x / Math.sqrt(1 + 1e-4 * x), sz = 0.06 * x / Math.sqrt(1 + 1.5e-3 * x); return lb * 453.59237 / 3600 / (Math.PI * u10 * 0.44704 * sy * sz) * 1000 * 24.45 / 34.081; };
      all(app, { ds_src: 'vent', ds_so2: '0', ds_hs: '0', ds_h2s: '100' }); assert.ok(c(10, 100) > c(20, 100) && c(20, 100) > c(10 / M, 100), 'it rises towards the leak'); assert.strictEqual(Math.round(c(10 / M, 100)), 676);
      const t = () => row(app, 'ds_res', 'H2S maximum'); assert.strictEqual(t(), 'Highest at the leak itself; 676 ppm at 33 ft, where the calculation starts.'); assert.match(report(app), /Highest at the leak itself; 676 ppm at 33 ft/); assert.match(tile(app, 'H2S at 33 ft, higher nearer'), /675\.8 ppm/); assert.ok(!tile(app, 'H2S max at'));
      sys(app, 'metric'); assert.match(t(), /Highest at the leak itself; 676 ppm at 10 m/); sys(app, 'imperial');
      enter(app, 'ds_h2s', '0.05'); assert.ok(c(10 / M, 0.05) < 1 && c(3, 0.05) > 1); const g = txt(app.$('ds_res')); assert.match(g, /✓ H2S stays below the TWA at ground level from 33 ft on\. Nearer to the source it is higher: not calculated\./); assert.ok(!/at every distance/.test(g)); assert.match(g, /not reached beyond 33 ft/); assert.match(tile(app, 'H2S limits'), /below the TWA from 33 ft on/);
      all(app, { ds_hs: '30', ds_h2s: '100' }); assert.match(t(), /^[\d.]+ ppm at \d+ ft$/, 'a maximum inside the range as before'); enter(app, 'ds_h2s', '0.05'); assert.match(txt(app.$('ds_res')), /at every distance/);
    },
  },
  {
    name: 'R a refusal is the result: Quick Report gives up the old size, also of a tab that is closed; a level above those for people says so, also under its old name', wp: WP,
    run(app, assert) {
      const job = () => { app.hook.nav('home'); app.flush(1200); return JSON.stringify(app.win.WTS_reportModel.job({})); }, model = () => app.win.WTS_reportModel.page({});
      F.go(app, 'flamearr'); app.flush(300); enter(app, 'fa_q', '400'); assert.match(job(), /Recommended: 3/);
      F.go(app, 'flamearr'); app.flush(300); enter(app, 'fa_p', '50'); const m = model(); assert.ok(/opens to the air/.test(JSON.stringify(m.results)) && !/opens to the air/.test(JSON.stringify(m.inputs)), 'it stands with the results'); assert.match(JSON.stringify(m.inputs), /Operating Pressure/);
      const j = job(); assert.match(j, /opens to the air/); assert.ok(!/Recommended/.test(j), 'the size of the entry before is gone');
      F.go(app, 'prv'); app.flush(300); tab(app, 'steam'); enter(app, 'ps_ps', '4250'); tab(app, 'gas'); enter(app, 'pg_w', '40000'); const r = JSON.stringify(model().results); assert.match(r, /where this steam equation ends/); assert.match(r, /Selected API 526 Orifice/); assert.ok(!/KN \(Napier/.test(r));
      const over = /A level above 9\.46 kW\/m² \(3,000 Btu\/hr\/ft²\) is for steel and places without people\./, note = () => txt(app.$('fl_rad_s').querySelector('.sh-note'));
      F.go(app, 'flare'); app.flush(400); assert.ok(!over.test(note()), 'not without such a level'); enter(app, 'fl_cl', '3000'); app.win.addFlareThreshold(); app.flush(300); after(app); assert.ok(!over.test(note()), '3,000 is a level for people');
      enter(app, 'fl_cl', '5000'); enter(app, 'fl_clbl', 'Emergency short'); app.win.addFlareThreshold(); app.flush(300); after(app); assert.match(note(), over); assert.match(report(app), over); let pdf = ''; app.win.__reportOverride = (t, c) => { pdf = c; }; app.win.flareExportPDF(); assert.match(pdf, over);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
  {
    name: 'Q ordinary cases stay quiet: no new ⚠ or ✗ on flare, relief valve, flame arrestor and dispersion', wp: WP,
    run(app, assert) {
      const quiet = (what) => assert.deepStrictEqual(bad(app), [], what);
      F.go(app, 'flare'); app.flush(400); quiet('flare as it opens'); [{ fl_flow: '0.5', fl_D: '4', fl_H: '30' }, { fl_flow: '25', fl_D: '12', fl_H: '60', fl_W: '25' }, { fl_flow: '40', fl_nhv: '1250', fl_mw: '24', fl_D: '16', fl_H: '0', fl_W: '0' }, { fl_flow: '5', fl_D: '6', fl_Wd: '', fl_eta: '' }].forEach((o) => { all(app, o); quiet('flare ' + JSON.stringify(o)); });
      F.go(app, 'prv'); app.flush(400); assert.strictEqual(bad(app).length, 1, 'the case it opens with has the ⚠ about its back pressure, as before'); enter(app, 'pg_pb', '20'); quiet('gas'); [{ pg_ps: '1440', pg_pb: '50', pg_mw: '19', pg_k: '1.27', pg_z: '0.85', pg_t: '120', pg_w: '90000' }, { pg_ps: '50', pg_pb: '4', pg_w: '3000' }, { pg_ps: '125', pg_op: '21', pg_pb: '10', pg_w: '20000', pg_t: '600' }].forEach((o) => { all(app, o); quiet('gas ' + JSON.stringify(o)); });
      tab(app, 'steam'); quiet('steam'); all(app, { ps_ps: '150', ps_pb: '5', ps_w: '6000' }); quiet('steam 150 psig'); tab(app, 'liquid'); quiet('liquid'); [{ pl_q: '150', pl_sg: '0.88', pl_mu: '35' }, { pl_ps: '100', pl_pb: '5', pl_q: '400', pl_sg: '1.05', pl_mu: '0.7' }, { pl_ps: '300', pl_q: '100', pl_sg: '0.95', pl_mu: '800' }].forEach((o) => { all(app, o); quiet('liquid ' + JSON.stringify(o)); });
      tab(app, 'inlet'); all(app, { pi_id: '6.065', pi_w: '56020' }); quiet('inlet'); F.go(app, 'flamearr'); app.flush(300); quiet('arrestor'); all(app, { fa_q: '80', fa_mw: '32', fa_dp: '0.1' }); quiet('small tank vent'); all(app, { fa_type: 'il', fa_p: '30', fa_q: '2000', fa_dp: '1' }); quiet('in line');
      F.go(app, 'dispersion'); app.flush(300); const n = bad(app).filter((l) => !/Screening only/.test(l)); assert.deepStrictEqual(n, [], 'dispersion as it opens'); all(app, { ds_so2: '30', ds_h2s: '0.3', ds_heat: '150', ds_hs: '60', ds_u10: '12' }); assert.deepStrictEqual(bad(app).filter((l) => !/Screening only/.test(l)), []);
      assert.deepEqual(app.consoleErrors(), []);
    },
  },
];
