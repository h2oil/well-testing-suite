// Release 6.8, flammable gas cloud (40-calc-cloud.js). Published cases and own cases of the specification; the numbers were worked out by a second engine.
//   P1 free jet, P2 sonic jet, P3 path in a cross wind, P4 heavy vapour in still air, P5 old rule 120 diameters, P6 curve of API 521
//   A cold vent, B unlit flare, C choked vent, D leak, E blocked leak, F heavy gas low down
//   L1 … L9 limits and symmetry     IN inputs that are refused     PR relief valve at a quarter of its rate     MT register of methods
'use strict';
const WP = 'V68B', R = 8314.462618, FT = 0.3048, A = (d) => Math.PI * d * d / 4;
const X = { c1: 85, c2: 6, c3: 3, ic4: 0.6, nc4: 0.8, ic5: 0.3, nc5: 0.3, c6: 0.2, c7: 0.2, co2: 2, n2: 1.5, h2s: 0.1 }, M0 = 19.7175, L0 = 0.0390933;
const W8 = [[1.5, 'F'], [3, 'F'], [5, 'E'], [3, 'D'], [5, 'D'], [10, 'D'], [15, 'D'], [20, 'D']], rate = (q) => q * 1e6 / 379.48 * M0 * 0.45359237 / 86400;
const base = (o) => Object.assign({ T0: 288.7056, M: M0, k: 1.27, Ta: 293.15, elev: 90, u10: 5, cls: 'D', lfl: L0 }, o);
const near = (assert, v, want, tol, what) => assert.ok(Math.abs(v - want) <= tol * Math.abs(want) + 0.006, what + ': ' + v + ', expected ' + want);
const reaches = (assert, r, want, what) => [1, 0.5, 0.2, 0.1].forEach((f, i) => near(assert, r.level(L0 * f).reach, want[i], 0.01, what + ' ' + f));
const eight = (assert, run, o, want, what) => W8.forEach((w, i) => near(assert, run(Object.assign({}, o, { u10: w[0], cls: w[1] })).level(L0 / 2).reach, want[i], 0.01, what + ' ' + w));
const leak = () => { const Ae = A(0.375 * 0.0254) * 0.85, k = 1.27, T0 = 310.928, m = Ae * 1014.696 * 6894.757 * Math.sqrt(k * M0 / 0.87 / R / T0) * Math.pow(2 / (k + 1), (k + 1) / 2 / (k - 1)); return base({ m, A: Ae, T0, h: 1, elev: 0 }); };
const page = (o) => Object.assign({ gas: 'comp', x: X, set: 'low', u: 5 / 0.44704, cls: 'D', ta: 68, t: 60, dir: 'up' }, o);

module.exports = [
  { name: 'P1 free jet: concentration on the centre line within 1.5 % of Chen and Rodi; straight and symmetric (L5, L7)', wp: WP, run(app, assert) {
    const run = app.win.WTS_gascloud_run, d = 0.1, rho = 101325 * 16.04 / R / 288.15, m = rho * 60 * A(d), o = { m, A: A(d), T0: 288.15, M: 16.04, k: 1.31, h: 1000, elev: 0, still: true, u10: 0, cls: 'D', Ta: 288.15, lfl: 0.05, stop: 0.1 }, r = run(o), up = run(Object.assign({}, o, { elev: 90 }));
    [[50.1, 0.1267], [100.7, 0.0641]].forEach(([n, model]) => { const p = r.pts.find((q) => q.s >= n * d - 0.03), Y = 5 * Math.sqrt(16.04 / 28.9647) * d / p.s, C = Y / 16.04 / (Y / 16.04 + (1 - Y) / 28.9647); assert.ok(Math.abs(p.Cc / C - 1) < 0.015, n + ' d: ' + p.Cc + ' formula ' + C); near(assert, p.Cc, model, 0.02, 'as in the specification'); });
    up.pts.forEach((p) => { assert.ok(Math.abs(p.x) < 1e-9 && Math.abs(p.y) < 1e-9); }); const q = up.pts.find((z) => z.s >= 5), e = r.pts.find((z) => z.s >= 5); assert.ok(q.Cc <= e.Cc && q.Cc > 0.96 * e.Cc, 'straight up the lift of the gas adds a little mixing'); let last = 0; r.pts.forEach((p) => { assert.ok(p.m > last); last = p.m; });
  } },
  { name: 'P2 sonic jet of natural gas, 3.5 to 70 bar: decay constant 4.73 against 4.45 measured, the cloud a little too long, never too short', wp: WP, run(app, assert) {
    const run = app.win.WTS_gascloud_run; [3.5, 16, 70].forEach((P) => {
      const d = 0.0027, Ae = A(d) * 0.85, M = 17.32, k = 1.35, T = 295, m = Ae * P * 1e5 * Math.sqrt(k * M / R / T) * Math.pow(2 / (k + 1), (k + 1) / 2 / (k - 1)), r = run({ m, A: Ae, T0: T, M, k, h: 1000, elev: 90, still: true, u10: 0, cls: 'D', Ta: T, lfl: 0.05, stop: 0.2 });
      const a = r.pts.find((p) => p.Cc < 0.12), b = r.pts.find((p) => p.Cc < 0.06), K = (b.s - a.s) / d * Math.sqrt(1.01325 / P) / (1 / b.Cc - 1 / a.Cc); near(assert, K, 4.73, 0.01, P + ' bar'); assert.ok(K > 4.45 && K < 4.45 * 1.1); assert.strictEqual(r.ex.choked, true);
    });
  } },
  { name: 'P3 path of a jet in a cross wind: within 12 % of Fan 1967', wp: WP, run(app, assert) {
    const D = 4.278 / 9.80665, m = 852 * 8 * A(D), r = app.win.WTS_gascloud_run({ m, A: A(D), T0: 288, M: 28.9647, k: 1.4, rhoA: 1000, rhoOf: (Y) => 1 / (Y / 852 + (1 - Y) / 1000), J: m * 8, h: 0, elev: 90, uconst: 1, u10: 1, noAir: true, cls: 'D', Ta: 288, lfl: 0.05, stop: 0.01, maxS: 300 * D });
    [[16.628, 19.953, 21.63], [43.054, 29.86, 32.82], [46.366, 32.233, 33.89], [61.684, 36.698, 38.93], [84.591, 42.558, 45.6], [109.085, 48.977, 52]].forEach(([x, z, model]) => { const p = r.pts.find((q) => q.x / D >= x), v = p.z / D; assert.ok(Math.abs(v / z - 1) < 0.12, x + ': ' + v + ' measured ' + z); near(assert, v, model, 0.01, 'x/D ' + x); });
  } },
  { name: 'P4 heavy vapour straight down in still air: 11.6 ft against 11.4 ft of the plume formula of Long 1963', wp: WP, run(app, assert) {
    const m = 10 * 0.028316846592 / 60 * 1.6 * 1.2041, r = app.win.WTS_gascloud_run({ m, A: A(0.0254), T0: 293.15, M: 1.6 * 28.9647, k: 1.3, h: 100, elev: -90, still: true, u10: 0, cls: 'D', Ta: 293.15, lfl: 1 / 30, stop: 0.1 }), ft = r.level(1 / 45).path / FT;
    near(assert, 17.8, 9 * 30 / 12 * Math.sqrt(1 / 1.6), 0.01, 'jet formula'); near(assert, 11.4, Math.pow(17 * 30 * Math.pow(10 / 60, 2 / 3) * Math.pow(1 / (0.6 * 32.2), 1 / 3), 0.6), 0.01, 'plume formula'); near(assert, ft, 11.6, 0.01, 'this engine'); assert.ok(ft > 11.3 && ft < 17.8);
  } },
  { name: 'P5, P6 vents of propane, ethane and methane at 500 ft/s: 120 diameters, and the curve of API 521', wp: WP, run(app, assert) {
    const W = app.win, d = 4.026 * 0.0254, u = 152.4, T = 288.15; [['C3', 44.1, 0.021, 1.13, 121, 80, 5.49, 3.85, 8.76], ['C2', 30.07, 0.03, 1.19, null, null, 4.53, 3.21, 7.29], ['C1', 16.04, 0.05, 1.31, 78, 51, 3.31, 2.55, 5.91]].forEach(([n, M, L, k, d2, d5, api, l100, l50]) => {
      const m = 101325 * M / R / T * u * A(d), o = { m, A: A(d), T0: T, M, k, h: 15, elev: 90, cls: 'D', Ta: T, lfl: L };
      if (d2) { near(assert, W.WTS_gascloud_run(Object.assign({}, o, { u10: 2 })).level(L).path / d, d2, 0.015, n + ' 2 m/s'); near(assert, W.WTS_gascloud_run(Object.assign({}, o, { u10: 5 })).level(L).path / d, d5, 0.015, n + ' 5 m/s'); }
      const s = W.WTS_gascloud_run(Object.assign({}, o, { T0: T + u * u / 4000, h: 30, uconst: 0.0363 * u, u10: 0.0363 * u })); near(assert, W.WTS_gascloud.api521(d, M, 28.9647, 0.0363), api, 0.003, n + ' curve'); near(assert, s.level(L).reach, l100, 0.01, n + ' 100 %'); near(assert, s.level(L / 2).reach, l50, 0.01, n + ' 50 %');
    }); near(assert, 19301 * 0.0363 ** 3 - 5660 * 0.0363 ** 2 + 334 * 0.0363 + 37.9, 43.5, 0.001, 'largest value of the curve');
  } },
  { name: 'A cold vent 1 MMscf/d, 4.026 in, 30 ft: outlet, path, distances and the eight weathers', wp: WP, run(app, assert) {
    const run = app.win.WTS_gascloud_run, o = base({ m: rate(1), A: A(4.026 * 0.0254), h: 30 * FT }), r = run(o); near(assert, o.m, 0.2728, 0.001, 'rate'); near(assert, r.ex.u, 39.85, 0.001, 'speed'); near(assert, r.J0, 10.87, 0.001, 'momentum'); near(assert, r.ex.Mach, 0.101, 0.01, 'Mach');
    const at = (s, k) => { const i = r.pts.findIndex((p) => p.s >= s), a = r.pts[i - 1], b = r.pts[i], f = (s - a.s) / (b.s - a.s); return a[k] + f * (b[k] - a[k]); };
    [[1, 0.30, 10.07, 2.263, 29.206], [2, 1.16, 10.57, 6.501, 9.967], [4, 3.10, 11.04, 13.286, 4.850], [8.01, 7.08, 11.55, 26.971, 2.383], [16.01, 15.06, 12.04, 68.199, 0.941]].forEach(([s, x, z, m, C]) => { near(assert, at(s, 'x'), x, 0.012, 'x at ' + s); near(assert, at(s, 'z'), z, 0.01, 'z at ' + s); near(assert, at(s, 'm'), m, 0.01, 'm at ' + s); near(assert, 100 * at(s, 'Cc'), C, 0.012, 'C at ' + s); });
    assert.strictEqual(r.pts.find((p) => p.s > 3).plume, false); assert.strictEqual(r.pts.find((p) => p.s > 7.9).plume, true);
    reaches(assert, r, [4.13, 8.43, 17.09, 27.01], 'A'); const q = r.level(L0 / 2); assert.strictEqual(Math.round(q.top / FT), 39); assert.strictEqual(q.grade, null); near(assert, q.mass / 0.45359237, 0.5, 0.1, 'lb'); eight(assert, run, o, [6.31, 8.14, 10.05, 8.21, 8.43, 7.23, 6.29, 5.64], 'A');
  } },
  { name: 'B unlit flare 10 MMscf/d, 0.5 m, 30 m; half the step changes the 50 % reach by less than 1 %; the strip covers other winds (L9)', wp: WP, run(app, assert) {
    const W = app.win, run = W.WTS_gascloud_run, o = base({ m: rate(10), A: A(0.5), h: 30 }), r = run(o); near(assert, r.ex.u, 16.69, 0.001, 'speed'); near(assert, r.J0, 45.5, 0.002, 'J0'); reaches(assert, r, [18.13, 30.92, 56.92, 86.55], 'B'); const q = r.level(L0 / 2); assert.strictEqual(Math.round(q.top / FT), 120); assert.strictEqual(q.grade, null); near(assert, q.mass / 0.45359237, 18.5, 0.01, 'lb');
    eight(assert, run, o, [29.19, 40.07, 40.12, 32.77, 30.92, 23.96, 20.13, 17.69], 'B'); near(assert, run(Object.assign({}, o, { hf: 0.125 })).level(L0 / 2).reach, q.reach, 0.01, 'step');
    [10, 2.5].forEach((Q) => { const g = W.WTS_gascloud_compute(page({ src: 'flare', q: Q, d: 0.5 / 0.0254, h: 30 / FT })); [[2, 'F'], [2.5, 'F'], [3, 'E'], [2, 'D'], [4, 'D']].forEach((w) => { const v = run(Object.assign({}, o, { m: g.m, k: g.k, u10: w[0], cls: w[1] })).level(L0 / 2).reach; assert.ok(v <= g.worst50 * 1.07, Q + ' ' + w + ': ' + v + ' of ' + g.worst50); }); });
    const g = W.WTS_gascloud_compute(page({ src: 'flare', q: 10, d: 0.5 / 0.0254, h: 30 / FT })); assert.strictEqual(Math.round(g.worst50 / FT), 132); assert.strictEqual(g.worst.u + g.worst.cls, '5E'); assert.strictEqual(g.slow, true); assert.strictEqual(g.judged, true); assert.strictEqual(g.grade50, null); assert.strictEqual(Math.round(g.u0_fts), 55); assert.strictEqual(Math.round(g.m_lbhr / 10), 2165);
  } },
  { name: 'C choked vent 10 MMscf/d through 3.068 in', wp: WP, run(app, assert) {
    const run = app.win.WTS_gascloud_run, o = base({ m: rate(10), A: A(3.068 * 0.0254), h: 30 * FT }), r = run(o); assert.strictEqual(r.ex.choked, true); near(assert, r.ex.u, 369.1, 0.001, 'speed'); near(assert, r.ex.T, 254.4, 0.001, 'T'); near(assert, r.ex.p / 6894.757, 24.1, 0.003, 'outlet psia'); near(assert, r.ex.P0 / 6894.757, 43.7, 0.003, 'pipe psia'); near(assert, r.J0, 1006.8, 0.001, 'J0');
    reaches(assert, r, [2.92, 6.18, 18.57, 46.17], 'C'); assert.strictEqual(Math.round(r.level(L0 / 2).top / FT), 70); eight(assert, run, o, [5.26, 5.66, 6.08, 5.96, 6.18, 6.92, 7.85, 8.75], 'C');
  } },
  { name: 'D leak 3/8 in at 1,000 psig: with, across and against the wind; left and right the same (L6)', wp: WP, run(app, assert) {
    const run = app.win.WTS_gascloud_run, o = leak(); near(assert, o.m, 0.8303, 0.001, 'rate'); reaches(assert, run(o), [8.88, 20.67, 49.09, 77.52], 'with'); reaches(assert, run(Object.assign({}, o, { azi: 90 })), [6.08, 10.24, 22.89, 48.04], 'across'); reaches(assert, run(Object.assign({}, o, { azi: 180 })), [13.88, 18.33, 21.77, 23.79], 'against');
    near(assert, run(o).level(L0 / 2).grade, 20.67, 0.01, 'at grade'); eight(assert, run, o, [23.33, 22.75, 21.44, 21.84, 20.67, 17.39, 14.82, 13.23], 'D'); const a = run(Object.assign({}, o, { azi: 90 })), b = run(Object.assign({}, o, { azi: 270 })); [1, 0.5, 0.2, 0.1].forEach((f) => assert.ok(Math.abs(a.level(L0 * f).reach - b.level(L0 * f).reach) < 1e-6));
  } },
  { name: 'E the same leak against an obstacle; never shown shorter than the free one (L8)', wp: WP, run(app, assert) {
    const W = app.win, run = W.WTS_gascloud_run, o = Object.assign(leak(), { block: true }); reaches(assert, run(o), [18.88, 32.73, 59.88, 89.62], 'E'); eight(assert, run, o, [270.7, 182.2, 65.3, 45.4, 32.7, 20.0, 15.2, 12.7], 'E');
    const L = { src: 'leak', p: 1000, hole: 0.375, cd: 0.85, t: 100, h: 1 / FT, dir: 'level' }, a = W.WTS_gascloud_compute(page(L)), b = W.WTS_gascloud_compute(page(Object.assign({ block: true }, L))); assert.ok(a.ok && b.ok); b.weathers.forEach((w, i) => assert.ok(w.levels[1].reach >= a.weathers[i].levels[1].reach - 1e-9)); assert.strictEqual(b.weathers[8].levels[1].run.kind, 'free', 'in a gale the free jet reaches farther'); assert.strictEqual(b.runs, 36); assert.strictEqual(a.runs, 27);
    assert.ok(a.Z > 0.8 && a.Z < 0.9); assert.ok(!a.notes.some((n) => n.code === 'LEAK_Z'));
    // Z above 1 would make the leak smaller: the rate is that of Z = 1, and the page warns
    const H = W.WTS_gascloud_compute(page(Object.assign({}, L, { p: 10000 }))), k = H.k, want = A(0.375 * 0.0254) * 0.85 * (10000 + H.patm) * 6894.757 * Math.sqrt(k * H.M / R / ((100 + 459.67) / 1.8)) * Math.pow(2 / (k + 1), (k + 1) / 2 / (k - 1)); assert.ok(H.Z > 1.05, 'Z ' + H.Z); near(assert, H.m, want, 1e-4, 'rate at Z 1'); if (H.Z > 1.1) assert.ok(H.notes.some((n) => n.code === 'LEAK_Z'));
  } },
  { name: 'F heavy gas low down is not judged; a calm wind is not judged where the plume sets the reach', wp: WP, run(app, assert) {
    const W = app.win, run = W.WTS_gascloud_run, o = { m: 0.25, A: 0.0082, T0: 293, M: 45, k: 1.12, h: 1, elev: 0, Ta: 293, lfl: 0.02, block: true }; [[1.5, 'F', 88, 132], [5, 'D', 12.3, 19.1]].forEach(([u10, cls, a, b]) => { const r = run(Object.assign({}, o, { u10, cls })); near(assert, r.level(0.02).reach, a, 0.01, '100 % ' + cls); near(assert, r.level(0.01).reach, b, 0.01, '50 % ' + cls); assert.strictEqual(r.level(0.01).heavy, true); });
    const g = W.WTS_gascloud_compute(page({ src: 'vent', gas: 'typed', sg: 45 / 28.9647, lfl: 2, q: 0.4, d: 4, h: 3.3, dir: 'level' })); assert.strictEqual(g.judged, false); assert.strictEqual(g.why, 'heavy');
    const c = W.WTS_gascloud_compute(page({ src: 'flare', q: 10, d: 19.7, h: 100, u: 3, cls: 'A' })); assert.strictEqual(c.own.levels[1].judged, false); assert.strictEqual(c.why, 'calm'); assert.strictEqual(c.weathers[1].levels[1].judged, true, 'the standard weathers are still judged'); assert.strictEqual(W.WTS_gascloud_compute(page({ src: 'flare', q: 10, d: 19.7, h: 100, u: 3.4, cls: 'F' })).judged, true);
  } },
  { name: 'L1 to L4: LFL, continuous at Mach 1, ground plume, the order of the levels', wp: WP, run(app, assert) {
    const W = app.win, lfl = (x, set) => W.WTS_gascloud_lfl({ x, set }).lfl; assert.ok(Math.abs(lfl(X) - W.WTS_gascomp.compute({ x: X }).lfl) < 1e-12); near(assert, lfl(X), 3.909, 0.0002, 'default gas'); near(assert, lfl(X, 'usbm'), 4.542, 0.0002, 'second set'); near(assert, lfl({ c1: 80, co2: 20 }), 5.5, 1e-6, 'CO2'); near(assert, lfl({ c1: 70, n2: 30 }, 'usbm'), 7.143, 1e-4, 'N2'); near(assert, lfl({ c1: 100 }), 4.4, 1e-9, 'methane');
    near(assert, W.WTS_gascloud_lfl({ x: { c7: 100 }, m7: 142.28 }).lfl, 0.85 * 100.205 / 142.28, 1e-9, 'C7+ with its own molar mass'); near(assert, W.WTS_gascloud_lfl({ x: X }).M, 19.7175, 1e-4, 'M');
    const out = W.WTS_gascloud.outlet, Ax = A(0.1); let lo = 0.1, hi = 20; for (let i = 0; i < 80; i++) { const c = (lo + hi) / 2; if (out(c, Ax, 300, 20, 1.27, 101325).choked) hi = c; else lo = c; } const a = out(lo * 0.9999, Ax, 300, 20, 1.27, 101325), b = out(hi * 1.0001, Ax, 300, 20, 1.27, 101325); assert.ok(!a.choked && b.choked); assert.ok(Math.abs(a.J / b.J - 1) < 0.001, a.J + ' ' + b.J);
    const p = W.WTS_gascloud_run({ m: 0.1, A: 1e-3, T0: 288.15, M: 28.9647, k: 1.4, h: 0, elev: 0, u10: 5, cls: 'D', Ta: 288.15, lfl: 0.05, block: true, stop: 0.001, maxS: 600 }); [60, 100].forEach((x) => { const q = p.pts.find((z) => z.x >= x), s = W.WTS_dispersion_sigma('D', q.x), g = 0.1 / p.rhoA / (Math.PI * 5 * Math.pow(0.2, 0.15) * 0.5 * s.sy * s.sz); assert.ok(Math.abs(2 * q.Cc / g - 1) < 0.05, x + ' m: ' + 2 * q.Cc / g); });
    [['up', 5, 'D'], ['level', 1.5, 'F'], ['down', 10, 'D']].forEach(([dir, u, cls]) => W.WTS_gascloud_compute(page({ src: 'vent', q: 3, d: 6, h: 25, dir, u: u / 0.44704, cls })).weathers.forEach((w) => { for (let i = 1; i < 4; i++) assert.ok(w.levels[i].reach >= w.levels[i - 1].reach); }));
  } },
  { name: 'PR relief valve: a quarter of the rate is tried too; typed gravity; point; H2S at the edge', wp: WP, run(app, assert) {
    const W = app.win, r = W.WTS_gascloud_compute(page({ src: 'prv', w: 20000, d: 6, h: 30, px: 20, pxh: 60 })); near(assert, r.m, 2.52, 0.001, 'rate'); assert.strictEqual(r.own.levels[1].run.kind, 'quarter'); assert.strictEqual(r.runs, 18); near(assert, r.h2sPpm, 1e6 * 0.001 * 0.5 * L0, 0.001, 'ppm'); near(assert, r.h2s_lbhr, 20000 * 0.001 * 34.082 / M0, 0.001, 'H2S lb/hr'); assert.ok(r.point.worst >= r.point.own && r.point.own > 0);
    const c = r.own.runs[0], q = c.pts[Math.floor(c.pts.length / 2)]; near(assert, W.WTS_gascloud.concAt(c, q.hd, q.z), Math.min(1, q.Cc * (1 + Math.exp(-2 * q.z * q.z / q.sig / q.sig))), 0.02, 'on the centre line');
    const t = W.WTS_gascloud_compute(page({ src: 'vent', gas: 'typed', sg: 0.68, lfl: 3.9, q: 1, d: 4.026, h: 30 })); assert.ok(t.ok); near(assert, t.own.levels[1].reach, 8.43, 0.02, 'typed gas'); assert.strictEqual(t.h2sPpm, null);
  } },
  { name: 'IN what cannot be is refused with a word and its field, nothing is worked out', wp: WP, run(app, assert) {
    const C = app.win.WTS_gascloud_compute, ok = { src: 'flare', q: 10, d: 19.7, h: 100 }, no = (o, key, re) => { const r = C(page(Object.assign({}, ok, o))); assert.strictEqual(r.ok, false, JSON.stringify(o)); assert.ok(r.bad.indexOf(key) >= 0, r.bad.join()); assert.match(r.errors.join(' | '), re); };
    no({ q: 0 }, 'q', /above 0/); no({ q: '' }, 'q', /needs a number/); no({ q: NaN }, 'q', /needs a number/); no({ d: 0.01 }, 'd', /0\.05 to 120/); no({ h: -1 }, 'h', /goes from 0/); no({ t: 900 }, 't', /-100 to 600/); no({ u: 0.5 }, 'u', /1 to 100/); no({ ta: 200 }, 'ta', /-60 to 140/); no({ cls: 'G' }, 'cls', /class/); no({ x: { c1: 60 } }, 'x', /add up to 60 %/); no({ x: { n2: 100 } }, 'x', /nothing that burns/); no({ x: { c1: 1, n2: 99 } }, 'x', /cannot burn/); no({ x: { c1: 120 } }, 'c1', /0 to 100/); no({ px: 100, pxh: '' }, 'pxh', /needs a number/);
    no({ src: 'leak', p: 0, hole: 0.375, cd: 0.85 }, 'p', /above 0/); no({ src: 'leak', p: 1000, hole: 20, cd: 0.85 }, 'hole', /12/); no({ src: 'prv', w: 0, d: 6 }, 'w', /above 0/); no({ gas: 'typed', sg: 0.68, lfl: 90 }, 'lfl', /0\.5 to 30/);
    const n = C(page(Object.assign({}, ok, { x: Object.assign({}, X, { c1: 86.5 }) }))); assert.ok(n.ok); assert.strictEqual(n.notes[0].code, 'SUM'); assert.ok(C(page(Object.assign({}, ok, { x: { c1: 35, co2: 65 } }))).notes.some((z) => z.code === 'INERT'));
  } },
  { name: 'MT register of methods: the free jet is verified by P1 and P2, everything else provisional or assumed', wp: WP, run(app, assert) {
    const l = app.win.WTS_methods.list().filter((m) => /^gascloud\./.test(m.key)); assert.strictEqual(l.length, 7); assert.deepEqual(l.filter((m) => m.status === 'verified').map((m) => m.key), ['gascloud.jet']); assert.deepEqual(l.filter((m) => m.status === 'assumption').map((m) => m.key).sort(), ['gascloud.block', 'gascloud.heavy']); l.forEach((m) => assert.ok(!/https?:|www\./.test(m.source)));
  } },
  { name: 'AP where the curve of API 521 is longer than 50 % LFL of this page, the longer distance is the answer', wp: WP, run(app, assert) {
    const r = app.win.WTS_gascloud_compute(page({ src: 'flare', q: 20, d: 19.7, h: 100, u: 11, x: { c1: 28, co2: 70, h2s: 2 } })); assert.ok(r.ok && r.judged && r.byApi, JSON.stringify(r.errors)); assert.strictEqual(r.worst50, r.api.max); near(assert, r.worst50 / FT, 69, 0.02, 'curve of API 521'); assert.ok(r.worst50 > r.worst.levels[1].reach);
  } },
];
