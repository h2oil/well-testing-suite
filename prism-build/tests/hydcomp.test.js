// Hydrate temperature from the gas composition (40-calc-hydcomp.js, release 6.8): 38 measured points, worked examples B, C, D, Henry constants, limits and
// symmetry, refusals. The points and the column of the model come from outside the app (tests/_hydcomp-points.js).
'use strict';
const PTS = require('./_hydcomp-points.js'), WP = 'v68-hydcomp';
const near = (assert, a, b, tol, what) => assert.ok(Number.isFinite(a) && Math.abs(a - b) <= tol, `${what}: ${a}, expected ${b} ± ${tol}`);
const t = (name, run) => ({ name, wp: WP, run }), H = (app) => app.win.WTS_hydcomp, fr = (x) => { const o = {}; Object.keys(x).forEach((k) => { o[k] = x[k] / 100; }); return o; };
const C = { c1: 0.75, h2s: 0.10, co2: 0.08, c2: 0.05, c3: 0.02 }, B = fr({ n2: 1, co2: 2, c1: 78, c2: 9, c3: 5, ic4: 1, nc4: 1.8, ic5: 0.6, nc5: 0.6, c6: 0.6, c7: 0.4 });

module.exports = [
  t('HC1 38 measured points: the column of the model within 0.1 °F, 1.3 °F off on average, never 5 °F too cold; the gravity curve beside it', (app, assert) => {
    let s = 0; PTS.forEach(([src, x, p, T, model, str, grav], i) => { const r = H(app).thyd({ y: fr(x), p_psia: p }), n = `${i + 1} ${src}`; assert.ok(r.ok, n + r.errors); near(assert, r.t_F, model, 0.02, n); assert.equal(r.str, str, n); assert.ok(r.t_F - T > -5, n + ' too cold'); s += Math.abs(r.t_F - T); const g = app.win.WTS_gascomp.compute({ x }).G; near(assert, app.win.WTS_hydrate_temp(p, g), grav, 0.06, n + ' gravity curve'); });
    near(assert, s / PTS.length, 1.3, 0.06, 'average');
  }),
  t('HC2 example C, sour gas at 1,000 psia: every step of the balance', (app, assert) => {
    const r = H(app).thyd({ y: C, p_psia: 1000 }); near(assert, r.T_K, 294.072, 0.0006, 'T'); near(assert, r.t_F, 69.66, 0.005, '°F'); assert.equal(r.str, 'II'); const b = H(app).side('II', C, r.T_K, 1000 * 6894.757293168), g = H(app).gas(C); near(assert, b.Z, 0.79991, 6e-6, 'Z');
    const f = {}; g.k.forEach((k, i) => { f[k] = b.f[i] / 1e6; }); Object.entries({ c1: 4.65287, h2s: 0.41203, co2: 0.38138, c2: 0.20999, c3: 0.06117 }).forEach(([k, v]) => near(assert, f[k], v, 1.1e-5, 'f ' + k));
    near(assert, b.aw, 0.989178, 6e-7, 'activity'); near(assert, b.small, 11.1608, 1e-3, 'small'); near(assert, b.large, 150.467, 1e-2, 'large'); near(assert, 100 * b.small / (1 + b.small), 91.8, 0.05, 'small cages'); near(assert, 100 * b.large / (1 + b.large), 99.3, 0.05, 'large cages'); near(assert, b.hydrate, 0.589224, 3e-6, 'hydrate side'); near(assert, b.water, 0.589224, 3e-6, 'water side');
    near(assert, app.win.WTS_hydrate_temp(1000, app.win.WTS_gascomp.compute({ x: { c1: 75, h2s: 10, co2: 8, c2: 5, c3: 2 } }).G), 65.8, 0.05, 'gravity curve');
  }),
  t('HC3 examples D and B: methane 49.02 °F structure I, wet gas 65.5 °F structure II; Henry constants at 300 K', (app, assert) => {
    const r = H(app).thyd({ y: { c1: 1 }, p_psia: 1000 }); near(assert, r.T_K, 282.604, 0.0006, 'T'); near(assert, r.t_F, 49.02, 0.005, '°F'); assert.equal(r.str, 'I'); const b = H(app).side('I', { c1: 1 }, r.T_K, 1000 * 6894.757293168); near(assert, b.Z, 0.87009, 6e-6, 'Z'); near(assert, b.f[0] / 1e6, 6.00435, 1.1e-5, 'f'); near(assert, b.small, 11.9743, 1e-3, 'small'); near(assert, b.large, 58.4640, 5e-3, 'large'); near(assert, b.water, 0.644308, 3e-6, 'balance');
    const w = H(app).thyd({ y: B, p_psia: 1000 }); near(assert, w.t_F, 65.54, 0.006, 'wet'); assert.equal(w.str, 'II'); near(assert, Math.log(H(app).henry('co2', 300) / 1e9), -1.7508, 6e-5, 'CO2'); near(assert, Math.log(H(app).henry('h2s', 300) / 1e9), -2.8784, 6e-5, 'H2S');
  }),
  t('HC4 limits and symmetry: warmer with pressure, and back; propane, helium, order, heavy ends', (app, assert) => {
    const h = H(app); let last = -1; for (let i = 0; i < 100; i++) { const p = 420 + i * 96, r = h.thyd({ y: { c1: 1 }, p_psia: p }); assert.ok(r.t_F > last, 'rises at ' + p); last = r.t_F; if (i % 20 === 0) near(assert, h.pressure({ y: { c1: 1 }, t_F: r.t_F }) / p, 1, 1e-3, 'back'); }
    const a = h.thyd({ y: { c1: 1 }, p_psia: 1000 }), b = h.thyd({ y: { c1: 0.99, c3: 0.01 }, p_psia: 1000 }); assert.ok(b.t_F > a.t_F + 5 && b.str === 'II'); assert.ok(h.thyd({ y: { c1: 0.9, he: 0.1 }, p_psia: 1000 }).t_F < a.t_F);
    const rev = {}; Object.keys(B).reverse().forEach((k) => { rev[k] = B[k]; }); near(assert, h.thyd({ y: rev, p_psia: 777 }).t_F, h.thyd({ y: B, p_psia: 777 }).t_F, 1e-9, 'order'); near(assert, h.thyd({ y: { c1: 0.95, c3: 0.03, c7: 0.02 }, p_psia: 1000 }).t_F, h.thyd({ y: { c1: 0.95, c3: 0.03, c6: 0.02 }, p_psia: 1000 }).t_F, 0.3, 'C7+ or C6'); near(assert, h.thyd({ y: { c1: 0.9, h2o: 0.1 }, p_psia: 1000 }).t_F, a.t_F, 1e-9, 'water left out');
    const c = h.curve({ y: C, pMax: 3000, n: 20 }); assert.equal(c.length, 21); assert.equal(c[0].t_F, 32); c.slice(1).forEach((q, i) => assert.ok(q.t_F > c[i].t_F && q.p > c[i].p)); near(assert, c[20].p, 3000, 1e-6, 'end');
  }),
  t('HC5 what is refused, what is only said, and the allowance', (app, assert) => {
    const h = H(app), bad = (o, re) => { const r = h.thyd(o); assert.equal(r.ok, false); assert.equal(r.t_F, null); assert.match(r.errors.join(), re); };
    bad({ y: { c1: 1 }, p_psia: 10001 }, /Measured hydrate points end at 10,000 psia/); bad({ y: { c1: 1 }, p_psia: 0 }, /above 0/); bad({ y: { c1: 1 }, p_psia: '' }, /above 0/); bad({ y: { c1: 1 }, p_psia: NaN }, /above 0/); bad({ p_psia: 100 }, /No gas composition/); bad({ y: { c1: 0.2, co2: 0.5, n2: 0.3 }, p_psia: 1000 }, /more than 75/); bad({ y: { c1: 0.4, h2: 0.6 }, p_psia: 1000 }, /Less than half/);
    const r = h.thyd({ y: { c1: 1 }, p_psia: 100 }); assert.ok(r.ok && r.below32 && r.t_F === null && /ice/.test(r.text)); assert.match(h.thyd({ y: { c1: 0.6, h2s: 0.4 }, p_psia: 500 }).warnings.join(), /H2S is above 32/);
    assert.equal(h.allowance({ c1: 0.991, h2s: 0.009 }), 5); assert.equal(h.allowance({ c1: 0.99, h2s: 0.01 }), 7); assert.equal(h.allowance({ c1: 1 }), 5);
  })
];
