// Release 6.6, corrections of the engineering check, lane E6: Flowline Pressure Drop, Line Heat Loss, Pipe Sizing (the sizing part).
// Values are entered as a person does. Every number is worked out here on its own way (other film correlation, other Z, Colebrook, B31.3 by hand),
// not with the function under test. The new lines are looked for in Field, in Metric and in the report of the page.
'use strict';
const F = require('./_ui63-frame');
const WP = 'V66G';
const txt = (e) => (e ? e.textContent.replace(/\s+/g, ' ').trim() : '');
const enter = (app, o) => Object.keys(o).forEach((id) => {
  const e = app.$(id); if (!e) throw new Error('no field ' + id);
  if (e.tagName === 'SELECT') e.value = String(o[id]); else F.type(app, e, String(o[id]));
  e.dispatchEvent(new app.win.CustomEvent('change', { bubbles: true, detail: { user: true } })); app.flush(400);
});
const go = (app, r, o) => { app.hook.nav(r); app.flush(300); if (o) enter(app, o); };
const report = (app) => JSON.stringify(app.win.WTS_reportModel.page({}));
const lines = (app) => Array.from(new Set(Array.from(app.$('pgBody').querySelectorAll('.pgk-l,.rbox>div')).map(txt).filter((t) => /^[✓⚠✗]/.test(t))));
const has = (app, re) => lines(app).filter((l) => re.test(l));
const row = (app, l) => { const r = Array.from(app.$('pgBody').querySelectorAll('.rrow')).find((x) => txt(x.querySelector('.rl')).indexOf(l) === 0); return r ? txt(r.querySelector('.rv')) : null; };
const n1 = (s) => parseFloat(String(s).replace(/,/g, ''));
const metric = (app, on) => { app.win.WTS_units.setSystem(on ? 'metric' : 'imperial'); app.flush(500); app.win.WTS_pageKit.get().after(); app.flush(50); };      // the frame follows a new result in a microtask: a test without a pause asks it
const res = (app, k) => app.win.WTS_state[k].result;
// the line in Field, in Metric (reM) and in the report
function said(app, assert, re, reM) {
  assert.strictEqual(has(app, re).length, 1, String(re) + '\n' + lines(app).join('\n'));
  assert.ok(has(app, re)[0].length < 300, 'under 300 characters: ' + has(app, re)[0].length);
  assert.match(report(app).replace(/\\"/g, '"'), re.source[0] === '^' ? new RegExp(re.source.slice(1)) : re, 'the report has it');
  metric(app, true); assert.strictEqual(has(app, reM).length, 1, 'Metric ' + reM + '\n' + lines(app).join('\n')); metric(app, false);
}
// Z after Papay, sweet gas of SG 0.7 (Sutton)
const papay = (pA, tF, sg) => { const Tc = 169.2 + 349.5 * sg - 74 * sg * sg, Pc = 756.8 - 131 * sg - 3.6 * sg * sg, Pr = pA / Pc, Tr = (tF + 459.67) / Tc; return 1 - 3.52 * Pr / Math.pow(10, 0.9813 * Tr) + 0.274 * Pr * Pr / Math.pow(10, 0.8157 * Tr); };
const hyd = (pA, sg) => 13.47 * Math.log(pA) + 34.27 * Math.log(sg) - 1.675 * Math.log(pA) * Math.log(sg) - 20.35;
const COLD = { fl_tmode: 'heat', fl_qg: 1, fl_qo: 500, fl_qw: 200, fl_t0: 100, fl_tair: -10, fl_wind: 15, fl_w1_len: 450 };
const NEW = /or more, because|hydrates can form in the valve|falls below the hydrate temperature in|can freeze|viscosity correlation|liquid without gas|°[FC]\/(psi|bar)|line pressure|too weak|SCH 160 holds/;

module.exports = [
  {
    name: 'C1 flowline: a cold oil line is said to arrive cold, also where the oil viscosity correlation ends', wp: WP,
    run(app, assert) {
      go(app, 'flowline', Object.assign({}, COLD, { fl_w2_len: 250 }));
      const T720 = n1(row(app, 'Arrival temperature'));
      assert.near(T720, 49.1, 0.15, '720 ft as before');
      enter(app, { fl_w2_len: 750 });
      // own heat balance: Hilpert film (Re above 40,000), radiation, bare 3.5 in pipe, 15 mph, fluid 100 → 28 °F
      const D = 0.0889, V = 15 * 0.44704, Re = V * D / 13.2e-6, h = (0.027 * Math.pow(Re, 0.805) * Math.pow(0.715, 1 / 3) * 0.0238 / D + 0.9 * 4 * 5.67e-8 * Math.pow(269, 3)) / 5.678263;
      const UA = h * Math.PI * 3.5 / 12, go35 = 141.5 / 166.5, mcp = (500 * 350.16 * go35 * 0.5 + 200 * 350.16 * 1.05 + 1e6 / 379.49 * 0.7 * 28.9647 * 0.55) / 24;
      const own = -10 + 110 * Math.exp(-UA * 1220 / mcp) - 0.07 * 10;
      const T = n1(row(app, 'Arrival temperature'));
      assert.near(own, 28, 1.2, 'own ' + own); assert.near(T, own, 1.6, 'page ' + T + ', own ' + own); assert.ok(T > 27 && T < 30);
      assert.strictEqual(row(app, 'PCV inlet').split(' / ')[1], T + ' °F', 'the gas PCV starts from it');
      assert.match(txt(app.$('fl_res')), new RegExp('→ ' + String(T).replace('.', '\\.') + ' °F'), 'the segment table too');
      said(app, assert, /^⚠ The coldest point of the well line is at 2\d\.\d °F\. The oil viscosity correlation ends at 70 °F, so the pressure drop is worked out at the inlet temperature and reads too low\./, /at -\d(\.\d)? °C\. The oil viscosity correlation ends at 21\.1 °C/);
      let last = 200;      // a longer line never arrives warmer
      for (const L of [100, 400, 700, 740, 742, 744, 746, 748, 750, 752, 800, 1200, 3000]) { enter(app, { fl_w2_len: L }); const t = n1(row(app, 'Arrival temperature')); assert.ok(t <= last, L + ' ft: ' + t + ' after ' + last); assert.ok(t >= -11); last = t; }
      enter(app, { fl_tmode: 'linear', fl_w2_len: 250, fl_t1: 49 });
      said(app, assert, /^⚠ The coldest point of the well line is at 49 °F\. The oil viscosity correlation holds from 70 °F, so the pressure drop is not reliable\./, /at 9\.4 °C\. The oil viscosity correlation holds from 21\.1 °C/);
      enter(app, { fl_t1: 70 }); assert.strictEqual(has(app, /viscosity/).length, 0, 'at 70 °F it holds');
      enter(app, { fl_t1: 49, fl_qo: 0 }); assert.strictEqual(has(app, /viscosity/).length, 0, 'no oil, no line');
    },
  },
  {
    name: 'C1 flowline: rates as the page opens, a riser 40 ft longer does not bring the inlet temperature back; the grid of winter cases', wp: WP,
    run(app, assert) {
      go(app, 'flowline', { fl_tmode: 'heat', fl_t0: 70, fl_wind: 15, fl_tair: -20, fl_w1_len: 450, fl_w2_len: 750 });
      const a = n1(row(app, 'Arrival temperature')); enter(app, { fl_w3_len: 60 }); const b = n1(row(app, 'Arrival temperature'));
      assert.near(a, 35.8, 0.8); assert.ok(b < a && b > a - 3, b + ' after ' + a);
      const W = app.win, base = res(app, 'flowline'), H = base.heat; let n = 0;
      [1000, 2500].forEach((L) => [-20, 10].forEach((ta) => [100, 1000].forEach((qo) => [0, 1].forEach((qg) => {
        const r = W.WTS_flowline_compute(app.toWin(Object.assign({}, { qo, qw: 100, qg, api: 35, sgg: 0.7, sgw: 1.05, pwh: 900, t0: 90, psep: 100, rough: 0.0018, payne: true, accel: true, v66: true, tmode: 'heat',
          well: [{ name: 'a', len: L, id: 2.9, dz: 0 }], flare: [] }, H, { tair: ta })));
        assert.ok(r.ok && r.tArr < 90 - 5 && r.tArr > ta - 20, JSON.stringify([L, ta, qo, qg, r.tArr])); n++;
      }))));
      assert.strictEqual(n, 16);
    },
  },
  {
    name: 'C3 pipesz: every row has the bore of the schedule that is named, and a pipe that does not hold the pressure is said', wp: WP,
    run(app, assert) {
      const cell = (nps) => Array.from(app.$('pp_res').querySelectorAll('tr')).map((r) => Array.from(r.children).map(txt)).find((c) => c[0] === nps), title = () => txt(app.$('pp_res').querySelector('.rbox-title'));
      go(app, 'pipesz', { pp_fluid: 'gas', pp_sg: 0.7, pp_qg: 20, pp_t: 100, pp_p: 1500 });
      const Q = 20e6 * 14.7 / 1514.7 * 560 / 520 * papay(1514.7, 100, 0.7) / 86400, v = (id) => Q / (Math.PI / 4 * id * id / 144);
      assert.near(n1(cell('3"')[1]), v(3.5 - 2 * 0.438), 1.5, 'own ' + v(2.624)); assert.near(n1(cell('3"')[1]), 51.2, 0.1); assert.match(cell('3"')[2], /HIGH/);
      assert.strictEqual(title(), 'Recommended: 4" (SCH 160)'); assert.near(n1(cell('4"')[1]), 29.8, 0.1); assert.near(app.win._ppSize.id_in, 4.5 - 2 * 0.531, 1e-3, 'the bore that is sent on');
      assert.strictEqual(has(app, /SCH 160 holds/).length, 0);
      enter(app, { pp_p: 10000 });
      assert.ok(title().indexOf('Recommended: 3"') === 0 && !/SCH/.test(title()), title()); assert.doesNotMatch(cell('3"')[2], /OK/);
      const t = 0.875 * 0.438, hold = Math.floor(2 * 20000 * t / (3.5 - 0.8 * t)); assert.strictEqual(hold, 4800);
      said(app, assert, /^✗ SCH 160 holds 4,800 psig in this size \(ASME B31\.3, grade B, no corrosion allowance\): use rated flowline iron, or work out the wall\./, /^✗ SCH 160 holds 33,098 kPa\(g\) in this size/);
      enter(app, { pp_p: 4800 }); assert.strictEqual(has(app, /SCH 160 holds/).length, 0, 'the pressure it names is held'); enter(app, { pp_p: 4801 }); assert.strictEqual(has(app, /SCH 160 holds/).length, 1);
      // schedule 80 between 300 and 1,000 psig, 40 below, 12 in SCH 40 = 11.938 in
      const liq = (id) => 5000 * 5.614583 / 86400 / (Math.PI / 4 * id * id / 144);
      enter(app, { pp_p: 500, pp_fluid: 'liquid', pp_sg: 35 }); assert.strictEqual(title(), 'Recommended: 3" (SCH 80)'); assert.near(n1(cell('3"')[1]), liq(2.9), 0.01);
      enter(app, { pp_p: 300 }); assert.strictEqual(title(), 'Recommended: 3" (SCH 40)'); assert.near(n1(cell('3"')[1]), liq(3.068), 0.01); assert.near(n1(cell('12"')[1]), liq(11.938), 0.006);
    },
  },
  {
    name: 'C5 flowline: hydrates inside the gas PCV and along the well line are said', wp: WP,
    run(app, assert) {
      go(app, 'flowline', { fl_psep: 600, fl_pwh: 3000, fl_t0: 80, fl_t1: 60 });
      const re = /^⚠ Inside the gas PCV the gas falls to (2\d(?:\.\d)?) °F at (1\d\d(?:\.\d)?) psig, below the hydrate temperature of (4\d(?:\.\d)?) °F there: hydrates can form in the valve\. Heat the gas or inject inhibitor upstream of the PCV\./;
      said(app, assert, re, /Inside the gas PCV the gas falls to -\d\.\d °C at 1,\d{3} kPa\(g\), below the hydrate temperature of \d\.\d °C/);
      const m = re.exec(has(app, re)[0]); assert.near(+m[1], 29, 1.2); assert.near(+m[2], 166, 15); assert.near(+m[3], hyd(+m[2] + 14.7, 0.7), 0.2, 'hydrate temperature by hand');
      enter(app, { fl_t0: 100, fl_t1: 80 }); assert.strictEqual(has(app, /hydrate/i).length, 0, '80 °F at the separator is warm enough');
      enter(app, { fl_f1_len: '', fl_f1_id: '', fl_f2_len: '', fl_f2_id: '', fl_psep: 1000, fl_t0: 50, fl_t1: 45 });
      assert.ok(hyd(1014.7, 0.7) > 60, 'by hand 64.8 °F');
      said(app, assert, /^✗ Temperature falls below the hydrate temperature in Choke manifold to heater, Heater to separator, Separator inlet riser\. Heat the stream or inject inhibitor\./, /^✗ Temperature falls below the hydrate temperature in Choke manifold to heater, /);
      const tile = Array.from(app.$('pgBody').querySelectorAll('.wts-a')).map(txt).find((t) => /^Checks/.test(t)); assert.match(tile, /1 not right/);
      enter(app, { fl_qg: 0 }); assert.strictEqual(has(app, /hydrate/i).length, 0, 'no gas, no hydrates');
    },
  },
  {
    name: 'C6 lineheat and flowline: water below 32 °F gets a line, the hydrate line stays', wp: WP,
    run(app, assert) {
      go(app, 'lineheat', { lh_p0: 20, lh_t0: 60, lh_tair: 0, lh_s2_dpc: '', lh_qg: 0.2, lh_qo: 0, lh_qw: 200, lh_sgw: 1, lh_s3_type: 'bare' });
      assert.strictEqual(row(app, 'Arrival temperature'), '24.3 °F');
      said(app, assert, /^⚠ Water can freeze in Heater to separator: the line falls to 24\.3 °F \(fresh water freezes at 32 °F, salt water somewhat lower\)\. Heat or insulate the line, and drain it when the flow stops\./, /falls to -4\.3 °C \(fresh water freezes at 0 °C/);
      assert.strictEqual(has(app, /^✓ Temperature stays at least/).length, 1, 'the hydrate line is true and stays');
      go(app, 'flowline', { fl_psep: 50, fl_pwh: 600, fl_qo: 0, fl_qw: 200, fl_sgw: 1, fl_t0: 60, fl_t1: 30 });
      said(app, assert, /^⚠ Water can freeze in .*: the line falls to 30 °F \(fresh water freezes at 32 °F/, /falls to -1\.1 °C \(fresh water freezes at 0 °C/);
      said(app, assert, /^⚠ The flare line falls to 2\d(\.\d)? °F: water from the gas can freeze in the PCV and the line below 32 °F\./, /The flare line falls to -\d(\.\d)? °C: water .* below 0 °C\./);
      enter(app, { fl_t1: 33 }); assert.strictEqual(has(app, /Water can freeze in/).length, 0, 'above 32 °F none for the well line');
    },
  },
  {
    name: 'C8 pipesz: a liquid cannot lose more pressure than the line has; the 5 cP are said', wp: WP,
    run(app, assert) {
      const cell = (nps) => Array.from(app.$('pp_res').querySelectorAll('tr')).map((r) => Array.from(r.children).map(txt)).find((c) => c[0] === nps), title = () => txt(app.$('pp_res').querySelector('.rbox-title'));
      const dp = (id, L, api) => { const rho = 141.5 / (131.5 + api) * 999, d = id * 0.0254, v = 5000 * 0.158987 / 86400 / (Math.PI / 4 * d * d), Re = rho * v * d / 0.005; let f = 0.03; for (let i = 0; i < 50; i++) f = Math.pow(-2 * Math.log10(0.000045 / d / 3.7 + 2.51 / Re / Math.sqrt(f)), -2); return f * L * 0.3048 / d * v * v / 2 * rho / 6894.76; };
      go(app, 'pipesz', { pp_p: 50, pp_l: 5000 });
      assert.match(cell('3"')[2], /ΔP > line pressure/); assert.near(n1(cell('3"')[3]), dp(3.068, 5000, 35), 1.5); assert.ok(dp(3.068, 5000, 35) > 50);
      assert.strictEqual(title(), 'Recommended: 4" (SCH 40)'); assert.strictEqual(cell('4"')[3], '31.14'); assert.near(31.14, dp(4.026, 5000, 35), 0.5);
      const five = /Liquid viscosity is taken as 5 cP\. A heavy or cold oil needs far more pressure: use Flowline Pressure Drop\./;
      assert.match(txt(app.$('pp_res')), five); assert.match(report(app), five);
      enter(app, { pp_p: 0 }); assert.match(title(), /3"/, 'at 0 psig the size is not refused');
      enter(app, { pp_p: 300, pp_l: 500 }); assert.strictEqual(title(), 'Recommended: 3" (SCH 40)'); assert.strictEqual(cell('3"')[3], '11.58');
      metric(app, true); assert.match(txt(app.$('pp_res')), five); metric(app, false);
      enter(app, { pp_fluid: 'gas', pp_sg: 0.7 }); assert.doesNotMatch(txt(app.$('pp_res')), five);
    },
  },
  {
    name: 'C13 lineheat: no gas = no J-T cooling and no hydrates; a large drop is compared with real gas; no temperature that cannot be', wp: WP,
    run(app, assert) {
      go(app, 'lineheat');
      assert.strictEqual(row(app, 'Temperature downstream'), '42.3 °F'); assert.strictEqual(row(app, 'Arrival temperature'), '42.1 °F'); assert.strictEqual(has(app, NEW).filter((l) => !/below the hydrate/.test(l)).length, 0, 'opening values: no new line');
      enter(app, { lh_qg: 0 });
      assert.strictEqual(row(app, 'Temperature downstream'), '145.5 °F'); assert.strictEqual(row(app, 'Arrival temperature'), '134.4 °F'); assert.strictEqual(has(app, /^✗/).length, 0);
      said(app, assert, /^✓ No gas in the line: no Joule–Thomson cooling and no hydrates\./, /^✓ No gas in the line/);
      enter(app, { lh_qg: 5, lh_p0: 10000, lh_s2_dpc: 9000 });
      const all = txt(app.$('lh_res')); assert.doesNotMatch(all, /-[2-9]\d\d(\.\d)? °F/, 'no temperature below -150 °F'); assert.strictEqual(row(app, 'Temperature downstream'), '—'); assert.strictEqual(row(app, 'Arrival temperature'), '—');
      said(app, assert, /^✗ 0\.07 °F\/psi over a drop of 9,000 psi would give less than -150 °F in Choke manifold to heater, so no temperature is shown\. A gas of SG 0\.7 cools about 84 °F here\. Enter 0\.0094 °F\/psi\./, /^✗ 0\.564 °C\/bar over a drop of 62,053 kPa would give less than -101 °C .* cools about 47 °C here\. Enter 0\.07\d\d °C\/bar\./);
      assert.strictEqual(app.win.WTS_state.lineheat.ok, false, 'nothing for the other pages to take');
      enter(app, { lh_jt: 0.0094 }); assert.strictEqual(has(app, /°F\/psi/).length, 0, 'the advised value cures it'); assert.near(n1(row(app, 'Temperature downstream')), 147.3 - 84, 1.5);
      enter(app, { lh_p0: 3000, lh_s2_dpc: 2000 });
      said(app, assert, /^⚠ 0\.0094 °F\/psi is too low for a drop of 2,000 psi \(Choke manifold to heater\)\. A gas of SG 0\.7 cools about \d\d °F here\. Enter 0\.0\d+ °F\/psi\./, /is too low for a drop of 13,790 kPa/);
      enter(app, { lh_jt: 0.07, lh_p0: 4000, lh_s2_dpc: 2500 }); assert.strictEqual(has(app, /^⚠ 0\.07 °F\/psi does not hold over a drop of 2,500 psi/).length, 1);
    },
  },
  {
    name: 'C1 flowline: a pressure drop without the cold oil never says that all is well, and a line of 3 psi is not refused with 10,000 psig', wp: WP,
    run(app, assert) {
      const tile = (l) => Array.from(app.$('pgBody').querySelectorAll('.wts-a')).find((t) => txt(t).indexOf(l) === 0);
      go(app, 'flowline', Object.assign({}, COLD, { fl_w2_len: 750 }));
      said(app, assert, /^⚠ Choke: 600 psig → 269\.\d psig or more, because the cold oil is not in the pressure drop\. Do not take the flow as critical\./, /^⚠ Choke: 4,137 kPa\(g\) → 1,8\d\d kPa\(g\) or more/);
      assert.strictEqual(has(app, /^✓ (Choke|Line):/).length, 0, lines(app).join('\n')); assert.match(row(app, 'Choke flow'), /^Not known/);
      assert.match(txt(tile('Choke')), /Not known/); assert.match(tile('Choke').className, /is-warn/); assert.match(tile('Line').className, /is-warn/);
      // lost at the cold temperatures only (the viscosity runs away at the second pass): the march at the inlet temperature stands
      go(app, 'flowline', { fl_tmode: 'heat', fl_qo: 50, fl_qw: 0, fl_qg: 1, fl_t0: 60, fl_psep: 1000, fl_pwh: 3000, fl_tair: -20, fl_wind: 15, fl_w1_len: 300, fl_w2_len: 3000 });
      assert.strictEqual(has(app, /10,000 psig/).length, 0, lines(app).join('\n')); const w = res(app, 'flowline').well; assert.ok(!w.lost && w.dp > 0 && w.dp < 20, 'dp ' + w.dp);
      assert.ok(w.tOut < 0 && w.tOut > -25, 'arrival ' + w.tOut); assert.strictEqual(has(app, /reads too low/).length, 1);
      enter(app, { fl_t0: 140, fl_ins: 1, fl_w2_len: 250, fl_qo: 2000, fl_qg: 3 }); assert.match(txt(tile('Choke')), /Critical/); assert.match(tile('Choke').className, /is-ok/); assert.strictEqual(has(app, /^✓ Line:/).length, 1);
    },
  },
  {
    name: 'C13 lineheat: the advice for a second choke starts from the real temperature behind the first, a gas that warms up gets 0', wp: WP,
    run(app, assert) {
      go(app, 'lineheat', { lh_p0: 8000, lh_s1_dpc: 3000, lh_s2_dpc: 4000 });
      const k = () => { const m = /over a drop of 4,000 psi .* cools about (\d+) °F here\. Give this choke a run of its own with (0\.\d+) °F\/psi/.exec(has(app, /over a drop of 4,000 psi/).join(' ')); assert.ok(m, lines(app).join('\n')); return [+m[1], +m[2]]; };
      const a = k(); assert.near(a[0], 87, 6); assert.near(a[1], a[0] / 4000, 2e-4);      // before: 4 °F and 0.0011, taken behind the false cooling of the first choke
      // the run of its own: 5,000 psig, the temperature the first choke really leaves
      enter(app, { lh_s1_dpc: '', lh_p0: 5000, lh_t0: 147, lh_jt: a[1] }); assert.strictEqual(has(app, /°F\/psi/).length, 0, lines(app).join('\n'));
      enter(app, { lh_jt: 0.07 }); const own = /Enter (0\.\d+) °F\/psi/.exec(has(app, /°F\/psi/)[0]); assert.near(+own[1], a[1], 6e-4);
      go(app, 'lineheat', { lh_s1_dpc: '', lh_p0: 12000, lh_s2_dpc: 3000, lh_t0: 200, lh_qo: 0, lh_qw: 0, lh_jt: 0.02 });
      assert.match(has(app, /does not hold/)[0], /does not cool here\. Enter 0 °F\/psi\./); enter(app, { lh_jt: 0 }); assert.strictEqual(has(app, /°F\/psi/).length, 0, 'the advised 0 cures it');
      // Metric: the advised value typed in with Metric on; the page as it opens with these stored values
      go(app, 'lineheat', { lh_qo: 1000, lh_qw: 200, lh_t0: 150, lh_p0: 10000, lh_s2_dpc: 9000, lh_jt: 0.07 });
      metric(app, true); const m = /Enter (0\.\d+) °C\/bar/.exec(has(app, /°C\/bar/)[0]); app.hook.nav('home'); app.flush(300); app.hook.nav('lineheat'); app.flush(500);
      assert.strictEqual(has(app, /^✗ 0\.564 °C\/bar over a drop/).length, 1, 'the page opens with stored values and says it'); assert.strictEqual(has(app, /^✓/).length, 0);
      enter(app, { lh_jt: m[1] }); assert.strictEqual(has(app, /°C\/bar/).length, 0, lines(app).join('\n')); metric(app, false);
    },
  },
  {
    name: 'C13 flowline: the heat model without gas has no J-T cooling', wp: WP,
    run(app, assert) {
      go(app, 'flowline', { fl_tmode: 'heat', fl_qg: 0, fl_qw: 2000 });
      const a = row(app, 'Arrival temperature'); enter(app, { fl_jt: 0.2 }); assert.strictEqual(row(app, 'Arrival temperature'), a, 'the coefficient does not count');
      said(app, assert, /^✓ No gas in the line: no Joule–Thomson cooling\./, /^✓ No gas in the line/);
    },
  },
  {
    name: 'E6.m1 flowline: the well line carries the gas that leaves the separator and the gas still in the oil', wp: WP,
    run(app, assert) {
      go(app, 'flowline'); const r0 = res(app, 'flowline');
      assert.near(r0.well.dp, 59.4, 0.15); assert.near(Math.max.apply(null, r0.well.segments.map((s) => s.eroMax)), 1.06, 0.006); assert.strictEqual(row(app, 'Separator gas to the flare'), '3 MMSCFD', 'the flare gets the separator gas');
      enter(app, { fl_psep: 800, fl_pwh: 2500, fl_qg: 1, fl_qw: 0, fl_qo: 5000 });
      const r = res(app, 'flowline'), s = r.well.segments[2], v = 1e6 * 14.696 / 814.696 * (559.67 / 519.67) * papay(814.696, 100, 0.7) / 86400 / (Math.PI / 4 * 2.9 * 2.9 / 144);
      assert.near(s.out.vsg, v, 0.03 * v, 'gas velocity at the separator, by hand ' + v); assert.near(v, 4.4, 0.15);
      assert.near(r.well.dp, 32.4, 0.3); assert.near(Math.max.apply(null, r.well.segments.map((q) => q.eroMax)), 0.70, 0.01);
      const rs = 0.7 * Math.pow((814.696 / 18.2 + 1.4) * Math.pow(10, 0.0125 * 35 - 0.00091 * 100), 1.2048);      // Standing
      assert.near(n1(row(app, 'Producing GOR')), 200 + rs, 2, 'GOR of the line'); assert.match(row(app, 'Producing GOR'), /with the gas still in the oil at the separator/);
    },
  },
  {
    name: 'E6.m2 flowline: a liquid without gas is never in critical flow', wp: WP,
    run(app, assert) {
      go(app, 'flowline', { fl_qg: 0, fl_qo: 0, fl_psep: 300, fl_qw: 2000 });
      said(app, assert, /^⚠ Choke: 600 psig → 311 psig \(ΔP 289 psi\), liquid without gas: the rate changes with the separator pressure\./, /^⚠ Choke: 4,137 kPa.* liquid without gas: the rate changes with the separator pressure\./);
      assert.strictEqual(has(app, /critical flow/).length, 0); assert.strictEqual(app.win.WTS_state.flowline.chokeCritical, false);
      const tile = Array.from(app.$('pgBody').querySelectorAll('.wts-a')).find((t) => /^Choke/.test(txt(t))); assert.match(txt(tile), /Liquid only/); assert.match(row(app, 'Choke flow'), /^Liquid without gas/);
    },
  },
  {
    name: 'ordinary cases stay quiet: no new line on flowline, lineheat and pipesz', wp: WP,
    run(app, assert) {
      const quiet = (r, l) => l.forEach((o) => { enter(app, o); const n = has(app, NEW); assert.strictEqual(n.length, 0, r + ' ' + JSON.stringify(o) + ': ' + n.join(' | ')); });
      go(app, 'flowline');
      quiet('flowline', [{ fl_pwh: 600 }, { fl_qg: 0.3, fl_qo: 150, fl_qw: 20 }, { fl_qg: 12, fl_qo: 0, fl_qw: 0, fl_pwh: 2000 }, { fl_psep: 900, fl_pwh: 4000, fl_t0: 130, fl_t1: 120, fl_qg: 20, fl_qo: 800 },
        { fl_psep: 60, fl_qg: 0.5, fl_qo: 3000, fl_t0: 140, fl_t1: 120 }, { fl_psvset: '', fl_f2_len: '', fl_f2_id: '', fl_f2_dz: '' }, { fl_tmode: 'heat', fl_tair: 60 }]);
      go(app, 'lineheat', { lh_jt: 0.03 });
      quiet('lineheat', [{ lh_t0: 170 }, { lh_qo: 0, lh_qw: 0, lh_t0: 200 }, { lh_s2_dpc: '', lh_p0: 400, lh_qg: 0.5, lh_qo: 300 }, { lh_s3_type: 'buried', lh_s3_depth: 3 }]);
      go(app, 'pipesz');
      quiet('pipesz', [{ pp_p: 500 }, { pp_p: 50 }, { pp_ql: 300 }, { pp_p: 1440, pp_ql: 12000 }, { pp_fluid: 'gas', pp_sg: 0.7, pp_qg: 5, pp_p: 100 }, { pp_qg: 30, pp_p: 1200, pp_t: '', pp_z: '' }, { pp_p: 3500 }]);
    },
  },
];
