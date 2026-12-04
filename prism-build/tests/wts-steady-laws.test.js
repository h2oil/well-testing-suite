// Well Test Simulator — release 4.6.2 "Calculation and safety fixes": the corrected steady laws of the host walk calcWTS and the
// engine 31, pinned against independent hand calculations (audit findings welltest-1 … welltest-8, units-05, simulator-*).
//   SL1  choke capacity: the API 14B nozzle constant 1243.5 with the general bracket = an SI isentropic critical-flow nozzle by hand
//        (15.14 MMscf/d at the defaults, 32/64, Cd 0.85); the v3.3.1 law (window.WTS_wtsLaws 'v331', 879.77) is √2 low (10.71)
//   SL2  J-T: the gas cools by the app's real-gas isenthalpic expansion (WTS_gaspvt_isenthalpic, DAK), the mixture by the gas share of
//        the heat capacity: dry gas ≈ 96 °F (bracket 90–115 °F; the old linear rule gave the 150 °F cap), defaults ≈ 54 °F = wJT × gas;
//        the CK-102 drop and the V-101-out block use the same law; the engine's dynamic J-T follows the host (flow.choke.jtG)
//   SL2c the live CK-102 drop uses its own coefficient (flow.ck2.jtG2): a settled live outlet = flow.ck2.Tout within 1 °F (4.6.2 review)
//   SL3  hydrate temperature = Towler & Mokhatab (2005) by hand = WTS_hydrate_temp = the engine's hydrateTM (78.58 °F at 3,014.7 psia,
//        SG 0.65; the published 64.8 °F at 1,014.7 psia, SG 0.70); the engine raises HYD_wellhead on it (cfg.laws 'v341' = the old fit)
//   SL4  inputs: an entered 0 °F / 0 psig is kept, a negative rate or pressure is set to 0 with a warning and the field marked
//   SL5  segment 5 is the gas line up to PCV-101 ('Sep→PCV-101'); the flare line d/s PCV-101 = an isothermal compressible line by hand
//        (back pressure, tip velocity, Mach; WARNING from Mach 0.5)
//   SL6  the 4.6.2 golden (tests/_wts-calc-v462.js) holds the re-measured help figures and matches the working host strictly
//   SL7  units: the Dynamic Simulation inputs are in the units MANIFEST (Surge Tank Pressure stays in field units), #wts_res follows a
//        unit switch (__UNIT_RECALC), the 2D pipe labels and the gas-lift test-rack header follow the unit system
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const GOLD = require('../wts-calc-golden.js');

const WP = 'WTSLAWS';
const mix = (...a) => Object.assign({}, ...a);
const BASE = GOLD.SETS[0].vals;
const PSC = 14.696;
let CNEW = null, COLD = null;
const cNew = () => CNEW || (CNEW = GOLD.makeCalc(GOLD.hostRegion()));
const cOld = () => COLD || (COLD = GOLD.makeCalc(GOLD.hostRegion(), { laws: GOLD.LEGACY_LAWS }));
const run = (C, v) => { const r = C.run(mix(BASE, v || {})); if (!r.flow) throw new Error('calcWTS published no flow'); return r; };
const rel = (a, b) => Math.abs(a - b) / Math.max(1e-12, Math.abs(b));
const txt = (h) => String(h || '').replace(/<[^>]+>/g, ' ').replace(/&deg;/g, '°').replace(/&rarr;/g, '→').replace(/\s+/g, ' ');

// the gas engines the corrected laws call, in a sandbox of their own (independent of the calcWTS sandbox)
let ENG = null;
function engines() {
  if (ENG) return ENG;
  const w = {}, quiet = { log() {}, warn() {}, error() {} };
  const ctx = vm.createContext({ window: w, console: quiet, Math, Date });
  ['16-pvt.js', '46-calc-gaspvt.js', '25-hydrate.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f }));
  ENG = w;
  return w;
}
const r3 = (x) => Math.round(x * 1000) / 1000;

// SL1 hand method: SI isentropic critical (choked) nozzle flow, Q at 60 °F / 14.696 psia
function chokeHand(o) {
  const R = 8314.462618, k = o.k, M = o.M;                       // J/(kmol·K), kg/kmol
  const A = Math.PI / 4 * Math.pow(o.d_in * 0.0254, 2);          // m²
  const P1 = o.P1_psia * 6894.757293, T1 = (o.T1_F + 459.67) / 1.8;
  const mdot = o.Cd * A * P1 * Math.sqrt(k * M / (o.Z * R * T1) * Math.pow(2 / (k + 1), (k + 1) / (k - 1)));   // kg/s
  const rhoStd = 14.696 * 6894.757293 * M / (R * 519.67 / 1.8);  // kg/m³ at 60 °F, 14.696 psia
  return mdot / rhoStd / 0.028316846592 * 86400 / 1e6;           // MMscf/d
}
// the host's Papay Z on the flow's pseudo-criticals (the nozzle law is the independent part)
function zPapay(Pa, TR, fl) { const pr = Pa / fl.Ppc, tr = TR / fl.Tpc; return Math.max(0.3, Math.min(1.2, 1 - 3.52 * pr / Math.pow(10, 0.9813 * tr) + 0.274 * pr * pr / Math.pow(10, 0.8157 * tr))); }
// SL3 hand formula: Towler & Mokhatab (2005), °F at P psia
const towler = (P, sg) => 13.47 * Math.log(P) + 34.27 * Math.log(sg) - 1.675 * Math.log(P) * Math.log(sg) - 20.35;
// SL5 hand method: isothermal compressible gas line with the kinetic-energy term, P2 atmospheric at the tip, Swamee-Jain friction
function flareHand(o) {
  const M = o.M, Rg = 1545.35, gc = 32.174, T = o.T_F + 459.67, D = o.ID_in / 12, A = Math.PI / 4 * D * D;
  const rhoStd = 14.696 * 144 * M / (Rg * 519.67), G = o.Qg * 1e6 / 86400 * rhoStd / A;          // lb/(ft²·s)
  const mu = 0.012 * 6.7197e-4, Re = G * D / mu, er = o.eps_in / o.ID_in;
  const f = 0.25 / Math.pow(Math.log10(er / 3.7 + 5.74 / Math.pow(Re, 0.9)), 2);
  const P2 = 14.696 * 144;
  let P1 = 1.5 * P2;
  for (let i = 0; i < 60; i++) { const Z = zPapay(P1 / 144, T, o.fluid); P1 = Math.sqrt(P2 * P2 + G * G * Z * Rg * T / (M * gc) * (f * o.L / D + 2 * Math.log(P1 / P2))); }
  const Z2 = zPapay(14.696, T, o.fluid), rho2 = P2 * M / (Z2 * Rg * T), v2 = G / rho2, c = Math.sqrt(1.28 * Z2 * Rg * T * gc / M);
  return { Pin_psig: P1 / 144 - 14.696, velOut: v2, machOut: v2 / c };
}

module.exports = [
  {
    name: 'SL1 choke capacity: 1243.5 with the general bracket = an SI isentropic critical nozzle by hand (15.14 MMscf/d); v3.3.1 879.77 is √2 low',
    wp: WP,
    opts: false,
    timeoutMs: 120000,
    run(app, assert) {
      const r = run(cNew()), f = r.flow, o = run(cOld()).flow;
      const T1 = f.segs[1].Tout, P1 = f.choke.Pin + PSC;
      const hand = chokeHand({ Cd: 0.85, d_in: 32 / 64, P1_psia: P1, T1_F: T1, k: 1.28, M: f.fluid.Mg, Z: zPapay(P1, T1 + 459.67, f.fluid) });
      assert.ok(rel(f.choke.QmaxMMscfd, hand) < 0.003, 'capacity ' + f.choke.QmaxMMscfd + ' vs hand ' + hand);
      assert.ok(Math.abs(f.choke.QmaxMMscfd - 15.14) < 0.01 && f.choke.regime === 'Critical' && f.choke.flowLimited === false, 'defaults: 15.14 MMscf/d, critical, not limited');
      assert.ok(Math.abs(o.choke.QmaxMMscfd - 10.7104) < 1e-3, 'v3.3.1 law: 10.71 (golden) ' + o.choke.QmaxMMscfd);
      assert.ok(rel(f.choke.QmaxMMscfd / o.choke.QmaxMMscfd, 1243.5 / 879.77) < 2e-4, 'new / old = 1243.5 / 879.77 ≈ √2');
      assert.ok(Math.abs(1243.5 / 879.77 - Math.SQRT2) < 0.002, 'the constant ratio is √2');
      // bean scaling (area): 28/64 at 12 MMscf/d is flow-limited now at 11.59 (the old law already limited 30 % early)
      const b28 = run(cNew(), { wts_bean: '28', wts_Qg: '12' }).flow;
      assert.ok(b28.choke.flowLimited && Math.abs(b28.choke.QmaxMMscfd - 11.59) < 0.01, '28/64: ' + b28.choke.QmaxMMscfd);
      const b30 = run(cNew(), { wts_bean: '30', wts_Qg: '12' }).flow, b30o = run(cOld(), { wts_bean: '30', wts_Qg: '12' }).flow;
      assert.ok(!b30.choke.flowLimited && b30o.choke.flowLimited, '30/64 passes 12 MMscf/d now (13.30), the old law said limited (9.41)');
      // CK-102 in series (pre2 path): the pair capacity on 26/64 = the CK-102 nozzle by hand at its inlet state (critical there)
      const c2 = run(cNew(), { wts_bean2: '26' }).flow.ck2;
      assert.ok(c2.limiter === 'CK-102' && c2.flowLimited && c2.ck1.regime === 'Subcritical', 'CK-102 26/64 limits the pair');
      const P1b = c2.Pin + PSC, hand2 = chokeHand({ Cd: 0.85, d_in: 26 / 64, P1_psia: P1b, T1_F: c2.Tin, k: 1.28, M: f.fluid.Mg, Z: zPapay(P1b, c2.Tin + 459.67, f.fluid) });
      assert.ok(rel(c2.QmaxMMscfd, hand2) < 0.005, 'CK-102 pair capacity ' + c2.QmaxMMscfd + ' vs hand ' + hand2);
      const c2o = run(cOld(), { wts_bean2: '26' }).flow.ck2;
      assert.ok(c2o.QmaxMMscfd < 0.75 * c2.QmaxMMscfd, 'v3.3.1 CK-102 capacity √2 low too: ' + c2o.QmaxMMscfd);
      assert.deepStrictEqual(JSON.parse(JSON.stringify(f.laws)), { v: 1, choke: '1243.5', jt: 'realgas', hyd: 'towler-mokhatab', seg5: 'sep-pcv+flareLine' }, 'flow.laws');
      assert.deepStrictEqual(JSON.parse(JSON.stringify(o.laws)), { v: 1, choke: 'v331', jt: 'v331', hyd: 'v331', seg5: 'v331' }, 'flow.laws (v3.3.1 pin)');
    },
  },
  {
    name: 'SL2 J-T: real-gas isenthalpic gas cooling × the gas heat-capacity share (dry gas ≈ 96 °F, defaults ≈ 54 °F); CK-102 and V-101-out blocks; the engine follows',
    wp: WP,
    opts: false,
    timeoutMs: 120000,
    run(app, assert) {
      const E = engines();
      // dry gas: the mixture is the gas, so the cooling is the expansion itself
      const dry = run(cNew(), { wts_Qo: '0', wts_Qw: '0' }).flow, dryO = run(cOld(), { wts_Qo: '0', wts_Qw: '0' }).flow;
      const P1d = dry.choke.Pin + PSC, ise = E.WTS_gaspvt_isenthalpic({ sg: 0.65, p1: P1d, t1: dry.segs[1].Tout, p2: P1d - dry.choke.dP });
      assert.ok(ise && ise.ok && Math.abs(dry.choke.wJT - 1) < 1e-12, 'dry gas: wJT 1');
      assert.ok(rel(dry.choke.dTjt, ise.cooling) < 0.003, 'dry gas J-T ' + dry.choke.dTjt + ' vs isenthalpic ' + ise.cooling);
      assert.ok(dry.choke.dTjt > 90 && dry.choke.dTjt < 115, 'dry gas J-T in the real-gas bracket 90–115 °F: ' + dry.choke.dTjt);
      assert.ok(!(dryO.choke.dTjt > 90 && dryO.choke.dTjt < 115) && dryO.choke.dTjt === 150, 'the v3.3.1 linear rule gave the 150 °F cap: ' + dryO.choke.dTjt);
      // the published app check (Chemical Injection plan, isenthalpic DAK): γ 0.65, 110 °F, 3,014.7 → 1,014.7 psia → 41.42 °F
      const ref = E.WTS_gaspvt_isenthalpic({ sg: 0.65, p1: 3014.7, t1: 110, p2: 1014.7 });
      assert.ok(Math.abs(ref.t2 - 41.42) < 0.05, 'engine reference point ' + ref.t2);
      // defaults: the liquids take part of the heat (wJT 0.559): 54 °F = wJT × the gas expansion
      const d = run(cNew()).flow, P1 = d.choke.Pin + PSC;
      const g = E.WTS_gaspvt_isenthalpic({ sg: 0.65, p1: P1, t1: d.segs[1].Tout, p2: P1 - d.choke.dP }).cooling;
      assert.ok(rel(d.choke.dTjt, d.choke.wJT * g) < 0.003 && Math.abs(d.choke.dTjt - 53.69) < 0.05, 'defaults J-T ' + d.choke.dTjt + ' = ' + d.choke.wJT + ' × ' + g);
      assert.ok(Math.abs(d.nodes[2].T - 126.31) < 0.05 && d.choke.jtModel === 'realgas' && d.choke.jtClamped === false, 'choke outlet 126.3 °F');
      assert.ok(rel(d.choke.jtG, Math.min(150, g) / d.choke.dP) < 0.003, 'flow.choke.jtG = the gas-alone secant coefficient');
      assert.ok(d.heater.dutyMMBtuHr < 0.7 && run(cOld()).flow.heater.dutyMMBtuHr > 2, 'heater fired duty falls from 2.10 to about 0.61 MMBtu/hr');
      // CK-102 drop: one isenthalpic solve from the CK-102 inlet state (rounded inputs, as the host)
      const c2 = run(cNew(), { wts_bean2: '48' }).flow.ck2;
      const g2 = E.WTS_gaspvt_isenthalpic({ sg: 0.65, p1: r3(c2.Pin + PSC), t1: r3(c2.Tin), p2: r3(c2.Pout + PSC) }).cooling;
      assert.ok(rel(c2.dTjt, c2.ck1.wJT * g2) < 1e-4 && c2.jtModel === 'realgas', 'CK-102 J-T ' + c2.dTjt + ' = wJT × ' + g2);
      // V-101 out: the whole-stream choke drop uses the same law
      const sb = run(cNew(), { wts_sepByDest: 'flare' }).flow.sepBy.choke;
      const g3 = E.WTS_gaspvt_isenthalpic({ sg: 0.65, p1: sb.Pin + PSC, t1: d.segs[1].Tout, p2: sb.Pin + PSC - sb.dP }).cooling;
      assert.ok(rel(sb.dTjt, sb.wJT * g3) < 0.005 && sb.jtModel === 'realgas', 'V-101-out J-T ' + sb.dTjt + ' = wJT × ' + g3);
      // a cold well: the gas alone would leave the choke below the −80 °F bound of the correlation → info line, cooling is a lower bound
      const cold = run(cNew(), { wts_Twh: '60' });
      assert.ok(cold.flow.choke.jtClamped === true && /lower bound/.test(txt(cold.page.warn)), 'cold well: lower-bound note');
    },
  },
  {
    name: 'SL2b engine 31: the dynamic choke J-T follows the host coefficient (53.7 °F at the defaults); cfg.laws v341 = 0.07 °F/psi (111.3 °F)',
    wp: WP,
    timeoutMs: 120000,
    run(app, assert) {
      const S = app.win.WTS_sim;
      const flow = run(cNew()).flow;
      const mk = (cfg) => S.create(app.toWin(JSON.parse(JSON.stringify(GOLD.encode(flow)))), app.toWin({ seed: 7, config: Object.assign({ noise: { on: false } }, cfg || {}) }));
      const a = mk(), b = mk({ laws: 'v341' });
      a.advance(120); b.advance(120);
      const ja = a.getState().nodes.choke.dTjt, jb = b.getState().nodes.choke.dTjt;
      assert.ok(Math.abs(ja - flow.choke.dTjt) < 0.05, 'engine J-T ' + ja + ' = host ' + flow.choke.dTjt);
      assert.ok(Math.abs(ja - 53.69) < 0.1, 'engine J-T at the defaults ≈ 53.7 °F (v3.3.1: 111.3): ' + ja);
      assert.ok(Math.abs(jb - 0.07 * flow.choke.wJT * flow.choke.dP) < 0.5, 'v341 pin: 0.07 °F/psi rule ' + jb);
      // SAMPLE_FLOW (a v3.3.1 host flow, no jtG) keeps the 0.07 °F/psi rule
      const s = S.create(app.toWin(JSON.parse(JSON.stringify(S.SAMPLE_FLOW))), app.toWin({ seed: 7, config: { noise: { on: false } } }));
      s.advance(120);
      assert.ok(Math.abs(s.getState().nodes.choke.dTjt - 111.26) < 0.5, 'SAMPLE_FLOW keeps its own J-T ' + s.getState().nodes.choke.dTjt);
    },
  },
  {
    name: 'SL2c engine 31: the live CK-102 J-T uses the CK-102 drop\'s own coefficient (flow.ck2.jtG2); a settled outlet = flow.ck2.Tout within 1 °F',
    wp: WP,
    timeoutMs: 180000,
    run(app, assert) {
      const S = app.win.WTS_sim;
      [24, 32, 48].forEach((b2) => {
        const flow = run(cNew(), { wts_bean2: String(b2) }).flow, c2 = flow.ck2;
        assert.ok(c2 && c2.jtModel === 'realgas' && Number.isFinite(c2.jtG2) && c2.jtG2 > 0, 'bean2 ' + b2 + ': flow.ck2.jtG2 published ' + (c2 && c2.jtG2));
        assert.ok(rel(c2.jtG2 * c2.ck1.wJT * c2.dP, c2.dTjt) < 1e-9, 'bean2 ' + b2 + ': jtG2 × wJT × dP = dTjt');
        const sim = S.create(app.toWin(JSON.parse(JSON.stringify(GOLD.encode(flow)))), app.toWin({ seed: 7, config: { noise: { on: false } }, rigup: { heaterChoke: true } }));
        sim.advance(1800);
        const nk = sim.getState().nodes.heaterChoke;
        assert.ok(nk.active === true, 'bean2 ' + b2 + ': CK-102 in line');
        assert.ok(Math.abs(nk.dTjt - c2.dTjt) < 1, 'bean2 ' + b2 + ': live CK-102 J-T ' + nk.dTjt + ' vs steady ' + c2.dTjt);
        assert.ok(Math.abs(nk.T - c2.Tout) < 1, 'bean2 ' + b2 + ': live CK-102 outlet ' + nk.T + ' vs steady ' + c2.Tout);
      });
    },
  },
  {
    name: 'SL3 hydrate: Towler-Mokhatab by hand = WTS_hydrate_temp = engine hydrateTM = host nodes; HYD_wellhead at 77 °F (v3.3.1 fit: none)',
    wp: WP,
    timeoutMs: 120000,
    run(app, assert) {
      const E = engines(), S = app.win.WTS_sim;
      [[3014.7, 0.65, 78.58], [172.7, 0.65, 38.0], [1014.7, 0.7, 64.8], [3014.7, 0.8, 82.9]].forEach(([P, sg, want]) => {
        const h = towler(P, sg);
        assert.ok(Math.abs(h - want) < 0.1, 'hand ' + h + ' vs published / audit ' + want);
        assert.ok(Math.abs(E.WTS_hydrate_temp(P, sg) - h) < 1e-9, 'WTS_hydrate_temp = hand at ' + P);
        assert.ok(Math.abs(S.pvt.hydrateTM(P, sg) - Math.max(32, h)) < 1e-9, 'engine hydrateTM = hand at ' + P);
      });
      const f = run(cNew()).flow;
      assert.ok(Math.abs(f.nodes[0].th - towler(3014.696, 0.65)) < 1e-6, 'host WH hydrate T = Towler-Mokhatab ' + f.nodes[0].th);
      assert.ok(Math.abs(run(cOld()).flow.nodes[0].th - 75.14) < 0.05, 'the v3.3.1 fit read 3.4 °F low: ' + run(cOld()).flow.nodes[0].th);
      // a 77 °F wellhead: inside the hydrate region on Towler-Mokhatab (78.6 °F), outside on the old fit (75.1 °F)
      const r77 = run(cNew(), { wts_Twh: '77' }), o77 = run(cOld(), { wts_Twh: '77' });
      assert.ok(/WH→ESD: Hydrate risk/.test(txt(r77.page.warn)) && !/WH→ESD: Hydrate risk/.test(txt(o77.page.warn)), 'page hydrate warning at 77 °F');
      const mk = (cfg) => { const s = S.create(app.toWin(JSON.parse(JSON.stringify(GOLD.encode(r77.flow)))), app.toWin({ seed: 7, config: Object.assign({ noise: { on: false } }, cfg || {}) })); s.advance(60); return s.getState().alarms.filter((x) => x && x.active !== false).map((x) => x.id); };
      assert.ok(mk().indexOf('HYD_wellhead') >= 0, 'engine: HYD_wellhead on Towler-Mokhatab');
      assert.ok(mk({ laws: 'v341' }).indexOf('HYD_wellhead') < 0, 'engine v341 pin: the old fit raises none');
    },
  },
  {
    name: 'SL4 inputs: 0 °F / 0 psig are values (not defaults); a negative rate or pressure is set to 0, warned and marked',
    wp: WP,
    opts: false,
    timeoutMs: 120000,
    run(app, assert) {
      const C = cNew();
      const t0 = run(C, { wts_Twh: '0' });
      assert.strictEqual(t0.flow.inputs.Twh, 0, 'Twh 0 kept'); assert.strictEqual(t0.flow.nodes[0].T, 0, 'WH node at 0 °F');
      const p0 = run(C, { wts_Psep: '0' });
      assert.strictEqual(p0.flow.inputs.Psep, 0, 'Psep 0 kept');
      const h0 = run(C, { wts_Thtr: '0' });
      assert.strictEqual(h0.flow.inputs.Thtr, 0, 'heater set point 0 °F kept');
      const blank = run(C, { wts_Twh: '' });
      assert.ok(blank.flow.inputs.Twh === 180 && !/Wellhead Temp/.test(txt(blank.page.warn)), 'blank = default, no note');
      const neg = run(C, { wts_Qg: '-1' });
      assert.strictEqual(neg.flow.inputs.Qg, 0, 'negative gas rate → 0');
      assert.ok(/Gas Rate is negative: set to 0/.test(txt(neg.page.warn)), 'warned: ' + txt(neg.page.warn).slice(0, 200));
      assert.ok(neg.flow.segs.every((s) => s.vel >= 0), 'no negative velocity');
      const negP = run(C, { wts_Pwh: '-50' });
      assert.ok(negP.flow.inputs.Pwh === 0 && /Wellhead Pressure is negative/.test(txt(negP.page.warn)), 'negative WHP → 0, warned');
    },
  },
  {
    name: 'SL4b the negative-rate field is marked (input-err) on the page and cleared again',
    wp: WP,
    timeoutMs: 120000,
    run(app, assert) {
      app.hook.nav('wts'); app.flush(300);
      const q = app.el('wts_Qg');
      app.input(q, '-1'); app.change(q, '-1'); app.win.calcWTS(); app.flush(300);
      assert.ok(q.classList.contains('input-err'), 'Gas Rate marked');
      assert.ok(/Gas Rate is negative/.test(String(app.el('wts_warn').textContent)), 'warning on the page');
      app.input(q, '10'); app.change(q, '10'); app.win.calcWTS(); app.flush(300);
      assert.ok(!q.classList.contains('input-err'), 'cleared');
    },
  },
  {
    name: 'SL5 segment 5 = Sep→PCV-101; the flare line d/s PCV-101 = an isothermal compressible line by hand (back pressure, tip velocity, Mach)',
    wp: WP,
    opts: false,
    timeoutMs: 120000,
    run(app, assert) {
      [['10', 'OK'], ['14', 'WARNING']].forEach(([q, st]) => {
        const r = run(cNew(), { wts_Qg: q }), f = r.flow, fl = f.flareLine;
        assert.ok(fl && fl.v === 1 && fl.vSt === st, 'flare line at ' + q + ' MMscf/d: ' + (fl && fl.vSt));
        const h = flareHand({ Qg: +q, M: f.fluid.Mg, T_F: fl.T, ID_in: fl.ID, L: fl.L, eps_in: 0.0018, fluid: f.fluid });
        assert.ok(Math.abs(fl.Pin_psig - h.Pin_psig) < 0.05 + 0.005 * h.Pin_psig, 'back pressure ' + fl.Pin_psig + ' vs hand ' + h.Pin_psig);
        assert.ok(rel(fl.velOut, h.velOut) < 0.01 && rel(fl.machOut, h.machOut) < 0.01, 'tip velocity / Mach ' + fl.velOut + ' / ' + fl.machOut + ' vs hand ' + h.velOut + ' / ' + h.machOut);
        assert.ok(/Sep→PCV-101/.test(txt(r.page.res)) && !/Sep→Flare/.test(txt(r.page.res)), 'segment 5 named Sep→PCV-101');
        assert.ok(/Flare line \(PCV-101 outlet → tip\)/.test(txt(r.page.res)), 'flare line box');
        assert.strictEqual(/Flare line \(PCV-101 → tip, screening\): Mach/.test(txt(r.page.warn)), st !== 'OK', 'Mach warning only above 0.5');
      });
      // 4.6.2 review: a back pressure above the simulator's header set point (Node table) is flagged; a low rate fits under it
      [['10', true], ['3', false]].forEach(([q, over]) => {
        const r = run(cNew(), { wts_Qg: q }), fl = r.flow.flareLine;
        assert.strictEqual(fl.hdrOver, fl.Pin_psig > fl.hdrSet_psig + 0.05, 'hdrOver = Pin > set point at ' + q);
        assert.strictEqual(fl.hdrOver, over, 'hdrOver at ' + q + ' MMscf/d: Pin ' + fl.Pin_psig + ' vs set ' + fl.hdrSet_psig);
        assert.strictEqual(/Flare line \(PCV-101 → tip, screening\): back pressure .* above the .* header set point/.test(txt(r.page.warn)), over, 'set-point warning at ' + q);
        assert.ok(/Header set point \(Node table, live model\)/.test(txt(r.page.res)), 'set-point row in the flare box');
      });
      const o = run(cOld());
      assert.ok(o.flow.flareLine === null && /Sep→Flare/.test(txt(o.page.res)), 'v3.3.1 pin: no flare-line block, old name');
    },
  },
  {
    name: 'SL6 the 4.6.2 golden matches the working host strictly and holds the re-measured help figures',
    wp: WP,
    opts: false,
    timeoutMs: 240000,
    run(app, assert) {
      const r = GOLD.check462();
      assert.ok(r.pass, '4.6.2 golden: ' + r.failures.slice(0, 8).join(' | '));
      const G = GOLD.loadGolden462(), by = {};
      G.sets.forEach((s) => { by[s.name] = GOLD.decode(s.flow); });
      const near = (a, b, t) => Math.abs(a - b) <= t;
      assert.ok(near(by.defaults.choke.QmaxMMscfd, 15.14, 0.005) && near(by.defaults.choke.dTjt, 53.69, 0.01) && near(by.defaults.nodes[2].T, 126.31, 0.01), 'exercise 1');
      assert.ok(near(by.defaults.choke.Pout, 157.9, 0.05) && near(by.defaults.choke.ratio, 0.0573, 0.0001) && by.defaults.choke.regime === 'Critical', 'FS-2 / FS-1 (e)');
      assert.ok(near(by.fs1a.choke.Pout, 20.5, 0.05) && near(by.fs1a.choke.QmaxMMscfd, 2.515, 0.005), 'FS-1 (a)');
      assert.ok(near(by.fs1d.choke.Pout, 24.2, 0.05) && near(by.fs1d.choke.QmaxMMscfd, 10.2, 0.01) && by.fs1d.warnings.length === 0, 'FS-1 (d)');
    },
  },
  {
    name: 'SL7 units: Dynamic Simulation inputs in the MANIFEST (Surge Tank Pressure stays field units); #wts_res re-renders on a unit switch',
    wp: WP,
    timeoutMs: 120000,
    run(app, assert) {
      const U = app.win.WTS_units, M = U.MANIFEST.wts.inputs;
      const want = { wts_sepID: 'lengthSmall', wts_sepL: 'length', wts_surgeCap: 'volume', wts_gtCap: 'volume', wts_surge2Cap: 'volume', wts_dsAcc: 'volumeSmall',
        wts_sandGas: 'sandLoading', wts_SITHP: 'pressureG', wts_sepByP: 'pressureG', wts_lpLen: 'length' };
      Object.keys(want).forEach((id) => assert.strictEqual(M[id], want[id], id));
      assert.ok(!M.wts_Psurge, 'Surge Tank Pressure stays in field units (D28)');
      const src = fs.readFileSync(path.join(__dirname, '..', '..', 'well-testing-app.html'), 'utf8');
      assert.ok(/\n\s+wts:\s+\[\['calcWTS','wts_res'\]\]/.test(src), '__UNIT_RECALC lists the wts page');
      app.hook.nav('wts'); app.flush(400);
      app.input(app.el('wts_SITHP'), '4000'); app.change(app.el('wts_SITHP'), '4000'); app.flush(400);
      assert.ok(/P \(PSIG\)|psig/i.test(String(app.el('wts_res').textContent)), 'imperial results');
      U.setSystem('metric'); app.flush(400);
      assert.ok(/kPa/.test(String(app.el('wts_res').textContent)) && !/\bpsig\b/.test(String(app.el('wts_res').textContent)), '#wts_res in kPa after the switch');
      const sit = app.el('wts_SITHP');
      assert.ok(Math.abs(parseFloat(sit.value) - 4000 * 6.894757) < 1, 'SITHP shown in kPa(g): ' + sit.value);
      assert.ok(Math.abs(parseFloat(app.el('wts_Psurge').value) - 25) < 1e-9, 'Surge Tank Pressure stays psig');
      // a blank SITHP stays blank through a flip
      app.input(sit, ''); app.change(sit, ''); U.setSystem('imperial'); app.flush(200); U.setSystem('metric'); app.flush(200);
      assert.strictEqual(String(app.el('wts_SITHP').value), '', 'blank SITHP stays blank');
      U.setSystem('imperial'); app.flush(200);
    },
  },
  {
    name: 'SL7b the 2D pipe labels (velocity, length, ΔP) and the gas-lift test-rack header follow the unit system',
    wp: WP,
    timeoutMs: 120000,
    run(app, assert) {
      const U = app.win.WTS_units;
      app.hook.nav('wts'); app.flush(400);
      const texts = () => app.canvasTexts('wts_cv');
      U.setSystem('metric'); app.flush(400);
      app.canvasLog('wts_cv').length = 0;
      app.win.calcWTS(); app.flush(400);
      const t = texts();
      assert.ok(t.length > 0, '2D diagram drawn');
      assert.ok(t.some((s) => /m\/s$/.test(s)) && !t.some((s) => /ft\/s$/.test(s)), 'velocity in m/s: ' + t.filter((s) => /\/s$/.test(s)).slice(0, 3).join(' | '));
      assert.ok(t.some((s) => /^ΔP:.*kPa$/.test(s)) && !t.some((s) => /^ΔP:.*psi$/.test(s)), 'ΔP in kPa');
      assert.ok(t.some((s) => /SCH\d+ \(\d+m\)$/.test(s)), 'pipe length in m');
      // the 4.6.2 warnings follow the unit system too (flare-line tip velocity, the −80 °F bound of the J-T note)
      app.input(app.el('wts_Qg'), '396.4'); app.change(app.el('wts_Qg'), '396.4'); app.input(app.el('wts_Twh'), '15.6'); app.change(app.el('wts_Twh'), '15.6'); app.flush(500);
      const w = String(app.el('wts_warn').textContent);
      assert.ok(/Mach 0\.6\d at the tip \([\d.,]+ m\/s\)/.test(w) && /below -62 °C, the bound/.test(w) && !/ft\/s|−80 °F/.test(w), 'metric warnings: ' + w.slice(0, 300));
      U.setSystem('imperial'); app.flush(400);
      app.win.calcWTS(); app.flush(400);
      assert.ok(texts().some((s) => /ft\/s$/.test(s)), 'imperial labels unchanged');
      app.hook.nav('gaslift'); app.flush(400);
      U.setSystem('metric'); app.flush(400);
      if (typeof app.win.calcGasLift === 'function') app.win.calcGasLift();
      app.flush(400);
      const body = String(app.el('pgBody').textContent);
      assert.ok(/Test-rack opening, 15\.6 °C/.test(body) && !/Test-rack opening, 60 °F/.test(body), 'gas-lift header in °C');
      U.setSystem('imperial'); app.flush(200);
    },
  },
];
