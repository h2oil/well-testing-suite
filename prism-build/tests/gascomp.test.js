// Gas composition engine (40-calc-gascomp.js, release 6.8): worked examples A, B, C, E, F, the comparison with the AGA 8 detail method, limits and
// symmetry, the reader of laboratory tables and the store. Expected numbers come from the specification (worked out by two engineers outside the app),
// AGA 8 values from the public reference implementation of the detail method.
'use strict';
const WP = 'v68-gascomp';
const A = { n2: 0.30, co2: 0.60, c1: 96.50, c2: 1.80, c3: 0.45, ic4: 0.10, nc4: 0.10, ic5: 0.05, nc5: 0.03, c6: 0.07 };
const B = { n2: 1, co2: 2, c1: 78, c2: 9, c3: 5, ic4: 1, nc4: 1.8, ic5: 0.6, nc5: 0.6, c6: 0.6, c7: 0.4 };
const C = { c1: 75, h2s: 10, co2: 8, c2: 5, c3: 2 };
const near = (assert, a, b, tol, what) => assert.ok(Number.isFinite(a) && Math.abs(a - b) <= tol, `${what}: ${a}, expected ${b} ± ${tol}`);
const lib = (app) => app.win.WTS_gascomp;

const t = (name, run, opts) => ({ name, wp: WP, opts, run });
module.exports = [
  t('GC1 worked examples A, B, C: molar mass, pseudo-criticals, Z, density, viscosity, k, burning', (app, assert) => {
    const W = [
      [A, { M: 16.8036, G: 0.58014, T0: 350.664, P0: 668.849, eps: 1.1675, Tpc: 349.496, Ppc: 666.622, Tpr: 1.6014, Ppr: 1.5001, z: 0.8903, zGrav: 0.8974, zb: 0.99776, rho: 3.1425, mu: 0.01324, cp0: 37.049, k0: 1.2894, hhv: 1030.87, lhv: 929.16, hhvReal: 1033.19, lhvReal: 931.24, Greal: 0.58120, wobbe: 1355.2, wobbeNet: 1221.5, lhvMass: 20984, lfl: 4.305, o2: 2.0416, air: 9.747, airMass: 16.80 }],
      [B, { M: 21.9962, G: 0.75941, T0: 404.044, P0: 666.294, eps: 3.3195, Tpc: 400.724, Ppc: 660.820, Tpr: 1.3966, Ppr: 1.5133, z: 0.8136, zGrav: 0.8382, rho: 4.501, mu: 0.01334, k0: 1.2332, hhv: 1262.72, lhv: 1146.20, hhvReal: 1267.14, lhvReal: 1150.21, wobbe: 1451.8, wobbeNet: 1317.9, lfl: 3.503, air: 11.955 }],
      [C, { M: 21.3467, G: 0.73699, T0: 409.001, P0: 764.054, eps: 22.6624, Tpc: 386.339, Ppc: 718.138, Tpr: 1.4487, Ppr: 1.3925, z: 0.8499, zb: 0.99714, rho: 4.182, mu: 0.01379, k0: 1.2809, hhv: 960.02, lhv: 867.95, wobbe: 1120.1, wobbeNet: 1012.7, lfl: 4.385, air: 9.190 }]
    ];
    W.forEach(([x, e], n) => { const r = lib(app).compute({ x, p: 1000, t: 100 }); assert.ok(r.ok, r.errors.join()); Object.keys(e).forEach((k) => { const d = (String(e[k]).split('.')[1] || '').length; near(assert, r[k], e[k], 0.51 * Math.pow(10, -d) + 1e-9, 'gas ' + 'ABC'[n] + ' ' + k); }); });
  }),
  t('GC2 Z of eight gases at five states against the AGA 8 detail method: the errors of the specification', (app, assert) => {
    const S = [[500, 80], [1000, 100], [2000, 150], [3000, 200], [5000, 250]], T = {
      lean: [A, [0.9379, 0.8981, 0.8915, 0.9369, 1.0461], [-0.4, -0.9, -1.3, -1.2, -0.4]],
      c2rich: [{ c1: 85.9, n2: 1, co2: 1.5, c2: 8.5, c3: 2.3, ic4: 0.35, nc4: 0.35, ic5: 0.05, nc5: 0.05 }, [0.9208, 0.8677, 0.8539, 0.9054, 1.0274], [-0.2, -0.5, -1.0, -0.9, -0.2]],
      n2: [{ c1: 82.6, n2: 11.7, co2: 1.1, c2: 3.5, c3: 0.75, ic4: 0.12, nc4: 0.12, ic5: 0.04, nc5: 0.04, c6: 0.02 }, [0.9430, 0.9081, 0.9071, 0.9539, 1.0641], [-0.6, -1.1, -1.7, -1.6, -0.8]],
      wet: [B, [0.8843, 0.8028, 0.7836, 0.8539, 1.0054], [0.9, 1.3, 0.5, 0.0, 0.0]],
      rich: [{ c1: 65, n2: 1, co2: 2, c2: 13, c3: 10, ic4: 2, nc4: 3.5, ic5: 1, nc5: 1, c6: 0.8, c7: 0.7 }, [0.8208, 0.6796, 0.6712, 0.7800, 0.9775], [2.8, 5.6, 2.7, 0.9, 0.3]],
      co2: [{ c1: 70, co2: 20, c2: 6, c3: 3, n2: 1 }, [0.9104, 0.8475, 0.8237, 0.8736, 0.9935], [0.2, 0.2, -0.2, -0.3, 0.0]],
      sour: [C, [0.9105, 0.8469, 0.8207, 0.8689, 0.9864], [0.3, 0.4, 0.1, 0.0, 0.4]],
      h2s30: [{ c1: 57, h2s: 30, co2: 10, c2: 3 }, [0.8834, 0.7924, 0.7413, 0.7899, 0.9086], [0.2, 0.1, -1.1, -1.2, -0.6]]
    };
    Object.keys(T).forEach((g) => S.forEach(([p, tF], i) => { const r = lib(app).compute({ x: T[g][0], p, t: tF }), e = 100 * (r.z / T[g][1][i] - 1); near(assert, e, T[g][2][i], 0.07, g + ' ' + p + ' psia, error %'); }));
  }),
  t('GC3 limits and symmetry: methane, the scale of the numbers, low pressure, sweet gas, order', (app, assert) => {
    const G = lib(app), r = G.compute({ x: { c1: 100 }, p: 1000, t: 100 }); near(assert, r.M, 16.043, 1e-9, 'M'); near(assert, r.hhv, 1010, 1e-9, 'gross'); near(assert, r.lhv, 909.38, 0.005, 'net'); near(assert, r.lfl, 4.4, 1e-9, 'LFL'); near(assert, r.air, 9.548, 0.0005, 'air'); assert.equal(r.eps, 0, 'no sour gas');
    const s = {}; Object.keys(B).forEach((k) => { s[k] = B[k] * 0.98; }); const a = G.compute({ x: B, p: 1000, t: 100 }), b = G.compute({ x: s, p: 1000, t: 100 }); ['M', 'z', 'rho', 'mu', 'hhv', 'lfl', 'k0'].forEach((k) => near(assert, b[k], a[k], 1e-9 * Math.abs(a[k]), 'scaled ' + k)); assert.equal(b.sumState.st, 'far');
    const o = {}; Object.keys(B).reverse().forEach((k) => { o[k] = B[k]; }); near(assert, G.compute({ x: o, p: 1000, t: 100 }).z, a.z, 1e-12, 'order');
    near(assert, G.compute({ x: B, p: 0.01, t: 100 }).z, 1, 1e-5, 'Z at p to 0'); const q = G.compute({ x: { c1: 95, c2: 5 }, p: 1000, t: 100 }); assert.equal(q.eps, 0); near(assert, q.mu, app.win.PRiSM_pvt_correlations.mu_g_leeGonzalezEakin(q.G, 100, q.z, 1000), 1e-12, 'plain viscosity');
  }),
  t('GC4 real gas: heat capacity ratio and speed of sound of A, B, C; at low pressure those of the ideal gas', (app, assert) => {
    [[A, 1.476, 1404], [B, 1.514], [C, 1.528]].forEach(([x, k, c], i) => { const r = lib(app).compute({ x, p: 1000, t: 100 }); near(assert, r.kReal, k, 0.00051, 'k ' + i); if (c) near(assert, r.c, c, 0.6, 'speed of sound'); near(assert, app.win.WTS_gaspvt_statePc({ Tpc: r.Tpc, Ppc: r.Ppc, M: r.M, cp0: r.cp0, p: 1000, t: 100 }).rho, r.rho, 1e-9, 'density'); });
    const r = lib(app).compute({ x: A, p: 0.5, t: 100 }); near(assert, r.kReal, r.k0, 2e-4, 'k at p to 0'); near(assert, r.c, Math.sqrt(r.k0 * 32.174 * 1545.35 * 559.67 / r.M), 0.5, 'speed of sound at p to 0'); assert.equal(app.win.WTS_gaspvt_statePc({ Tpc: 400, Ppc: 660, M: 20, cp0: 40, p: 100, t: -100 }), null);
    const g = app.win.WTS_gaspvt_compute({ sg: 0.7, p: 3000, t: 200 }), s = app.win.WTS_gaspvt_statePc({ Tpc: g.Tpc, Ppc: g.Ppc, M: g.M, cp0: g.cp, p: 3000, t: 200 }); near(assert, s.k, g.kReal, 1e-12, 'the same as the page of the gravity'); near(assert, s.c, g.c, 1e-9, 'speed');
  }),
  t('GC5 C7+ with its molar mass, flammable limit, what is refused and what is asked for', (app, assert) => {
    const G = lib(app), h = G.heavy(150, 0.78); near(assert, h.Tc * 1.8, 1139.8, 0.05, 'Tc °R'); near(assert, h.Pc * 14.503774, 320.3, 0.05, 'Pc psia');
    assert.match(G.compute({ x: B, m7: 150, p: 1000, t: 100 }).errors[0], /C7\+ needs its liquid gravity as well/); assert.match(G.compute({ x: B, sg7: 0.78 }).errors[0], /needs its molar mass/); assert.equal(G.compute({ x: C, m7: 150 }).ok, true, 'no C7+: its mass does not count'); assert.equal(G.compute({ x: B, m7: 100.2 }).ok, true); assert.ok(G.compute({ x: B, m7: 150, sg7: 0.78, p: 1000, t: 100 }).M > 21.9962);
    near(assert, G.compute({ x: { c1: 80, co2: 20 } }).lfl, 5.5, 1e-9, 'CO2 thins'); assert.equal(G.compute({ x: { co2: 60, n2: 40 } }).lfl, null); assert.ok(G.compute({ x: { c1: 40, co2: 60 } }).warnings.some((w) => w.key === 'lfl'));
    const err = (o, k, re) => { const r = G.compute(o); assert.equal(r.ok, false); assert.ok(r.keys.includes(k), r.keys.join()); if (re) assert.match(r.errors.join(), re); };
    err({ x: {} }, 'empty'); err({ x: { c1: 91.2 } }, 'sum', /adds up to 91\.20 mol %\. Something is missing/); err({ x: { c1: 100, c2: 5.01 } }, 'sum', /too much/); err({ x: { c1: 101 } }, 'x.c1', /Methane goes from 0 to 100/); err({ x: { c1: 100, c2: 'a' } }, 'x.c2'); err({ x: B, p: 0, t: 100 }, 'p'); err({ x: B, p: '', t: '' }, 'p'); err({ x: B, p: 15101, t: 100 }, 'p'); err({ x: B, p: 100, t: 401 }, 't');
  }),
  t('GC5b below the pseudo-critical temperature Z is refused, the rest stays', (app, assert) => {
    const r = lib(app).compute({ x: { c3: 100 }, p: 100, t: 100 }); assert.equal(r.ok, false); assert.ok(r.keys.includes('tpc')); assert.match(r.errors[0], /part of this gas is liquid/); assert.ok(r.M > 44 && r.lfl === 100 / (100 / 1.7) && r.z === undefined);
  }),
  t('GC6 example E: 5 MMscf/d in mass, moles and other volumes; every unit to every unit and back', (app, assert) => {
    const G = lib(app), W = [[A, 9225.0, 4184.4, 100.43, 1.00224], [B, 12075.7, 5477.4, 131.46, 1.00350], [C, 11719.2, 5315.7, 127.58, 1.00287]], val = (c, u) => c.rows.find((x) => x.unit === u).value;
    W.forEach(([x, lb, kg, td, real], n) => {
      const r = G.compute({ x }), c = G.convert({ q: 5, unit: 'MMscf/d', M: r.M }), s = 'gas ' + 'ABC'[n]; near(assert, val(c, 'lb/h'), lb, 0.06, s + ' lb/h'); near(assert, val(c, 'kg/h'), kg, 0.06, s + ' kg/h'); near(assert, val(c, 't/d'), td, 0.006, s + ' t/d'); near(assert, val(c, 'lbmol/h'), 548.99, 0.006, 'lbmol/h'); near(assert, val(c, 'kmol/h'), 249.018, 0.002, 'kmol/h'); near(assert, val(c, 'Sm³/d'), 141584, 0.6, 'Sm³/d'); near(assert, c.Vm, 379.483, 0.0006, 'Vm');
      near(assert, G.convert({ q: 5, unit: 'MMscf/d', M: r.M, basis: 'real', zb: r.zb }).lbh / c.lbh, real, 6e-6, s + ' real');
    });
    app.win.localStorage.setItem(app.win.WTS_units.gasBasis.STORAGE_KEY, '15C'); near(assert, val(G.convert({ q: 5, unit: 'MMscf/d', M: 16 }), 'Sm³/d'), 141312, 0.6, 'at 15 °C'); const z = G.zBases(G.compute({ x: C })); assert.ok(z.zn < z.zs && z.zs < z.zb && z.zb < 1, 'colder: further from 1');
    ['ideal', 'real'].forEach((basis) => G.UNITS.forEach((u) => { const a = G.convert({ q: 7.7, unit: u, M: 20, basis, ...z }); a.rows.forEach((r) => near(assert, G.convert({ q: r.value, unit: r.unit, M: 20, basis, ...z }).rows.find((x) => x.unit === u).value, 7.7, 7.7e-9, u + ' → ' + r.unit)); }));
    assert.equal(G.convert({ q: '', unit: 'kg/h', M: 20 }).ok, false); assert.equal(G.convert({ q: -1, unit: 'kg/h', M: 20 }).ok, false); assert.equal(G.convert({ q: 0, unit: 'kg/h', M: 20 }).lbh, 0); assert.equal(G.convert({ q: 1, unit: 'kg/h', M: 20, basis: 'real' }).ok, false);
  }),
  t('GC7 example F: the table holds the heating values and carbon numbers of Flare Emissions', (app, assert) => {
    const x = { c1: 85, c2: 6, c3: 3, ic4: 0.6, nc4: 0.8, ic5: 0.3, nc5: 0.3, c6: 0.2, c7: 0.2, co2: 2, n2: 1.5, h2s: 0.1 }, G = lib(app), r = G.compute({ x }), e = app.win.WTS_flareghg_compute({ qg: 5, hrs: 24, ce: 98, gwp: 'ar5', tb: 60, pbase: 14.696, y: x, c7n: 7, qo: '', api: 40, wc: 85 });
    near(assert, r.hhv, 1130.9581, 5e-5, 'gross'); near(assert, r.hhv, e.HHV, 1e-9, 'both'); near(assert, r.M, 19.7175, 5e-4, 'M');
    ['c1', 'c2', 'c3', 'ic4', 'nc4', 'ic5', 'nc5', 'c6', 'c7', 'h2s'].forEach((k) => { const y = { [k]: 100 }, q = app.win.WTS_flareghg_compute({ qg: 1, hrs: 24, ce: 98, gwp: 'ar5', tb: 60, pbase: 14.696, y, c7n: 7, qo: '', api: 40, wc: 85 }); near(assert, q.HHV, G.TABLE[k].hhv, 1e-9, k); });
  }),
  t('GC8 names of a laboratory report', (app, assert) => {
    const K = { n2: 'Nitrogen|N2|nitrogen (N2)|N₂|Argon', co2: 'Carbon Dioxide|CO2|Carbon dioxide CO2', h2s: 'Hydrogen Sulfide|Hydrogen sulphide (H2S)|H2S', h2o: 'Water|Water vapour', he: 'Helium', h2: 'Hydrogen|H2', o2: 'Oxygen|O2|Oxygen/Argon', c1: 'Methane|C1|CH4|C-1', c2: 'Ethane|C2H6', c3: 'Propane|C3', ic4: 'i-Butane|Isobutane|iso-Butane|2-Methylpropane|iC4|i-C4', nc4: 'n-Butane|Butane|nC4|N-C4|n-Butane nC4', ic5: 'i-Pentane|iso-pentane|2-Methylbutane|iC5|neo-Pentane|2,2-Dimethylpropane', nc5: 'n-Pentane|Pentane|nC5', c6: "Hexanes|n-Hexane|C6|C6's|C6s|Methylcyclopentane|Cyclohexane|Benzene|C6+|Hexanes Plus", c7: 'C7+|Heptanes plus|Heptanes|n-Heptane|C7|C8|C9|C10+|C20+|Octanes|Nonanes|Decanes|Toluene|Xylenes|Heptanes+|C7 +' };
    Object.keys(K).forEach((k) => K[k].split('|').forEach((n) => assert.equal(lib(app).keyOf(n), k, n))); ['Carbon monoxide', 'CO', 'COS', 'Methyl mercaptan', 'Unknown', 'Total', '', '12'].forEach((n) => assert.equal(lib(app).keyOf(n), null, n));
  }),
  t('GC9 twelve and more layouts of a report', (app, assert) => {
    const G = lib(app), rd = (s, o) => G.read(s, o), eq = (r, x, n) => { assert.ok(r.ok, n + ': ' + r.error); const u = {}; Object.keys(r.x).forEach((k) => { u[k] = Number(r.x[k].toFixed(4)); }); assert.deepEqual(u, x, n); }, S = { n2: 1, co2: 2, c1: 90, c2: 5, c3: 2 };
    eq(rd('Component\tMol%\nNitrogen\t1.00\nCarbon Dioxide\t2.00\nMethane\t90.00\nEthane\t5.00\nPropane\t2.00\nTotal\t100.00'), S, 'vertical');
    eq(rd('Nitrogen 1.00\nCarbon Dioxide 2.00\nMethane 90.00\nEthane 5.00\nPropane 2.00'), S, 'words and one number, no heading');
    eq(rd('N2\tCO2\tC1\tC2\tC3\n1\t2\t90\t5\t2'), S, 'across'); eq(rd('Sample;N2;CO2;C1;C2;C3\nA;1,0;2,0;90,0;5,0;2,0'), S, 'across with a decimal comma');
    let r = rd('Component,Mole fraction\nNitrogen,0.01\nCO2,0.02\nMethane,0.90\nEthane,0.05\nPropane,0.02'); eq(r, S, 'fraction'); assert.match(r.notes.join(), /multiplied by 100/); eq(rd('N2\t0.01\nCO2\t0.02\nC1\t0.9\nC2\t0.05\nC3\t0.02'), S, 'fraction by its sum');
    r = rd('Component\tWt %\nMethane\t84.2150\nEthane\t15.7850'); assert.ok(r.ok); near(assert, r.x.c1, 100 * (84.215 / 16.043) / (84.215 / 16.043 + 15.785 / 30.07), 1e-5, 'wt'); assert.match(r.warnings.join(), /only wt %/);
    eq(rd('Component\tWt %\tMol %\nMethane\t84.2\t90.9\nEthane\t15.8\t9.1'), { c1: 90.9, c2: 9.1 }, 'two columns');
    r = rd('Methane\t99.98\nH2S\t120 ppm\nCO2\t0.008'); eq(r, { c1: 99.98, h2s: 0.012, co2: 0.008 }, 'ppm behind the number'); eq(rd('Component\tUnit\tResult\nMethane\tmol%\t99.988\nHydrogen sulphide\tppm\t120'), { c1: 99.988, h2s: 0.012 }, 'column of units'); eq(rd('Methane 99.88\nH2S 1,200 ppm'), { c1: 99.88, h2s: 0.12 }, 'thousands of ppm');
    r = rd('C1\t99\nC6\t0.4\nC7\t0.3\nC8\t0.2\nC9\t0.06\nC10\t0.02\nC11\t0.01\nC12+\t0.01'); eq(r, { c1: 99, c6: 0.4, c7: 0.6 }, 'heavy end'); assert.match(r.notes.join(), /C7, C8, C9, C10, C11 and C12\+ were added up to C7\+: 0\.600 mol %/);
    r = rd('C1\t99\nC6\t0.4\nC7\t0.4\nC8\t0.2\nC7+\t0.6'); eq(r, { c1: 99, c6: 0.4, c7: 0.6 }, 'a total beside its parts'); assert.match(r.notes.join(), /not counted twice/);
    r = rd('Methane\t99.5\nC6+\t0.5'); eq(r, { c1: 99.5, c6: 0.5 }, 'C6+'); assert.equal(r.ask[0].id, 'c6plus'); assert.equal(r.ask[0].value, null); eq(rd('Methane\t99.5\nC6+\t0.5', { c6plus: 'c7' }), { c1: 99.5, c7: 0.5 }, 'C6+ as C7+');
    eq(rd('Methane 85,20\nEthane 10,80\nPropane 4,00'), { c1: 85.2, c2: 10.8, c3: 4 }, 'decimal comma'); eq(rd('Methane,85,20\nEthane,10,80\nPropane,4,00'), { c1: 85.2, c2: 10.8, c3: 4 }, 'decimal comma between commas');
    r = rd('Methane\t98\nHelium\tnil\nOxygen\t<0.01\nHydrogen\tND\nEthane\t2\nH2S\tBDL\nNitrogen\t-'); eq(r, { c1: 98, c2: 2 }, 'nil'); assert.match(r.notes.join(), /5 components below the limit/);
    r = rd('Methane\t98\nCarbon monoxide\t0.5\nEthane\t1.5\nTotal\t100.0'); eq(r, { c1: 98, c2: 1.5 }, 'not read'); assert.match(r.warnings.join(' '), /Not read: Carbon monoxide \(0\.500 mol %\)/); assert.match(r.warnings.join(' '), /adds up to 100\.00, the components that were read to 99\.50/);
    const two = 'Component\tSample 1\tSample 2\nMethane\t98\t90\nEthane\t2\t10'; r = rd(two); assert.equal(r.ok, false); assert.equal(r.ask[0].options.length, 2); eq(rd(two, { pick: r.ask[0].options[1].value }), { c1: 90, c2: 10 }, 'second sample');
    r = rd('Sample\tC1\tC2\tC3\nMorning\t97\t2\t1\nEvening\t90\t8\t2'); assert.equal(r.ok, false); assert.match(r.ask[0].text, /2 samples/); r = rd('Sample\tC1\tC2\tC3\nMorning\t97\t2\t1\nEvening\t90\t8\t2', { pick: '2' }); eq(r, { c1: 90, c2: 8, c3: 2 }, 'samples across'); assert.equal(r.name, 'Evening');
  }),
  t('GC9c nothing is lost or made smaller in silence: 1,200 ppm, other units, lines without an amount, C7+ SG, H2S below a high limit', (app, assert) => {
    const G = lib(app), rd = (s, o) => G.read(s, o); let r;
    ['Component\tUnit\tResult\nMethane\tmol%\t99.88\nH2S\tppm\t1,200', 'Methane\t99.88\nH2S (ppm)\t1,200', 'Component\tmol%\tppm\nMethane\t99.88\t\nH2S\t\t1,200'].forEach((s) => { r = rd(s); assert.ok(r.ok, r.error); near(assert, r.x.h2s, 0.12, 1e-9, s); assert.equal(r.ask.length, 0); assert.match(r.notes.join(), /10,000 ppm = 1 mol %/); });
    // 6.8 join: the point as sign of thousands in a table with decimal commas
    ['Methane\t85,2\nEthane\t14,68\nH2S\t1.200 ppm', 'Methane;85,2\nEthane;14,68\nH2S ppm;1.200', 'Component\tUnit\tResult\nMethane\tmol%\t99,88\nH2S\tppm\t1.200'].forEach((s) => { r = rd(s); near(assert, r.x.h2s, 0.12, 1e-9, s); assert.equal(r.ask.length, 0); });
    ['Methane\t85.200\nEthane\t14.680\nH2S\t1.200 ppm', 'Methane\t90\nEthane\t10\nCO2\t35.5 ppm\nH2S\t1.200 ppm'].forEach((s) => { r = rd(s); near(assert, r.x.h2s, 0.00012, 1e-12, s); assert.equal(r.ask.length, 0); });
    r = rd('Methane 90\nEthane 10\nH2S 1.200 ppm'); assert.equal(r.ask[0].id, 'ppmc'); near(assert, r.x.h2s, 0.12, 1e-9, 'until the answer the larger one'); near(assert, rd('Methane 90\nEthane 10\nH2S 1.200 ppm', { ppmc: 'point' }).x.h2s, 0.00012, 1e-12, 'point');
    ['Methane;90\nEthane;9,9\nH2S;1,200 ppm', 'Methane 90\nEthane 10\nH2S 1,200 ppm'].forEach((s) => { r = rd(s); assert.equal(r.ask[0].id, 'ppmc'); assert.equal(r.ask[0].value, null, 'the user says it'); assert.deepEqual(r.ask[0].options.map((x) => x.label), ['1,200 ppm', '1.2 ppm']); near(assert, r.x.h2s, 0.12, 1e-9, 'until then the larger one'); near(assert, rd(s, { ppmc: 'point' }).x.h2s, 0.00012, 1e-12, 'point'); });
    ['Methane 90\nEthane 10\nH2S 2 mg/m3', 'Methane 90\nEthane 10\nH2S 2 ppmw', 'Name\tUnit\tResult\nMethane\tmol%\t90\nEthane\tmol%\t10\nH2S\tmg/m3\t2'].forEach((s) => { r = rd(s); assert.ok(r.ok, r.error); assert.equal(r.x.h2s, undefined, s); assert.match(r.warnings.join(), /Not read: H2S \(2 (mg\/m3|ppmw)\)\. This unit cannot be turned into mol %/); });
    [['H2S\tn/a', 'H2S'], ['H2S\tnot measured', 'H2S'], ['Propane\tsee note', 'Propane']].forEach(([l, n]) => assert.match(rd('Methane\t96\nEthane\t4\n' + l).warnings.join(), new RegExp('Not read: ' + n), l)); ['H2S not measured', 'Propane 1-2', 'Methane number 78', 'Butane plus 3'].forEach((l) => { r = rd('Methane 96\nEthane 4\n' + l); assert.deepEqual(r.x, { c1: 96, c2: 4 }, l); if (!/number/.test(l)) assert.match(r.warnings.join(), /Not read: /, l); });
    r = rd('Methane 96\nC7+ 4\nC7+ MW 142\nC7+ SG 0.77'); assert.deepEqual([r.x.c7, r.m7, r.sg7], [4, 142, 0.77]); assert.equal(rd('Methane 96\nC7+ 4\nC7+ API 55').x.c7, 4); assert.match(rd('Methane 96\nEthane 4\nH2S <1000 ppm').warnings.join(), /H2S is only given as below 1000 ppm: 0 was taken/); assert.ok(!/only given/.test(rd('Methane 96\nEthane 4\nH2S <1 ppm').warnings.join())); assert.deepEqual(rd('CH4 = 90, C2H6 = 10').x, { c1: 90, c2: 10 });
  }),
  t('GC9b printed gravity, a sample name, amounts that cannot be, doubles', (app, assert) => {
    const G = lib(app); let r = G.read('Sample: Separator gas\nDate: 12 Dec 2026\nComponent\tMol %\nMethane\t90\nEthane\t10\nSpecific gravity\t0.712\nMolecular weight\t17.45\nC7+ molecular weight\t134'); assert.ok(r.ok, r.error); assert.equal(r.name, 'Separator gas'); assert.equal(r.date, '12 Dec 2026'); assert.match(r.warnings.join(), /The report gives a gravity of 0\.712, the components give 0\.602/); assert.ok(!/molar mass of/.test(r.warnings.join())); assert.equal(r.m7, 134);
    assert.match(G.read('Methane\t90\nMethane\t89').error, /stands twice/); assert.match(G.read('hello world').error, /No component name/); assert.match(G.read('').error, /nothing to read/); assert.match(G.read('Methane\t90\nEthane\t1.2.3').error, /no amount/); assert.equal(G.read('Methane\t-3\nEthane\t10').ok, false);
    r = G.read('Methane\t20\nH2S\t80'); assert.equal(r.ask[0].id, 'h2s'); assert.equal(G.read('Methane\t99.9\nH2S\t80', { h2s: 'ppm' }).x.h2s, 0.008);
  }),
  t('GC10 store: kept as entered, checked when read, one event, well-scoped key', (app, assert) => {
    const G = lib(app), S = app.win.localStorage; let n = 0; app.document.addEventListener('wts:gascomp-changed', () => { n++; }); assert.equal(G.get(), null); const s = {}; Object.keys(B).forEach((k) => { s[k] = B[k] * 0.98; }); assert.ok(G.set({ x: s, name: ' Sample <b>1</b> ' + 'x'.repeat(80) }, { source: 'paste' }).ok); const g = G.get(); assert.deepEqual(g.x, s, 'never set to 100 % by itself'); assert.equal(g.name.length, 60); assert.equal(g.src, 'paste'); assert.equal(n, 1);
    assert.equal(G.set({ x: { c1: 120 } }).ok, false); assert.deepEqual(G.get().x, s, 'a wrong one changes nothing'); assert.equal(n, 1); S.setItem('wts_gascomp', JSON.stringify({ x: { c1: 90, zz: 3, c2: 'a', c3: null, n2: 1e9 }, m7: 1, sg7: 'x', name: 5 })); assert.deepEqual(G.get().x, { c1: 90 }); assert.equal(G.get().m7, null); S.setItem('wts_gascomp', '{bad'); assert.equal(G.get(), null);
    G.set({ x: C, name: 'Sour' }); const k = G.take(); near(assert, k.sg, 0.73699, 5e-6, 'gravity'); near(assert, k.h2s, 10, 1e-9, 'H2S'); assert.match(k.name, /^Sour, gravity 0\.737$/); near(assert, k.at(1000, 100).z, 0.8499, 5e-5, 'Z at the page'); G.clear(); assert.equal(G.get(), null); assert.equal(S.getItem('wts_gascomp'), null); assert.equal(G.take(), null);
    const h = G.compute({ x: { c1: 90, he: 3, h2: 2, o2: 1, h2o: 1, n2: 3 } }).viaGravity; assert.match(h.note, /helium, hydrogen, oxygen and water/); near(assert, h.n2, 7, 1e-9, 'N2 + O2 + He');
  }),
  t('GC10b the composition goes with its well', (app, assert) => {
    const G = lib(app), W = app.win.WTS_wells; G.set({ x: A, name: 'one' }); const a = W.list().find((w) => w.active).id; W.create('Second'); app.flush(1000); assert.equal(G.get(), null, 'the new well has none'); G.set({ x: C, name: 'two' }); W.switchTo(a); app.flush(1000); assert.equal(G.get().name, 'one');
  })
];
