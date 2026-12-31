// Release 6.8, oil burner (40-calc-burner.js). Q1 to Q7: published figures and worked examples of the specification; K the hand check; LS limits and symmetry; IN refusals.
'use strict';
const WP = 'V68B', D = { q: 5000, api: 35, qg: 0, nhv: 1000, h: 20, deck: 20, boom: 26, F: 0.5, tau: 1, ang: 45, n: 1, ws: 0, levels: [9.46, 6.31, 4.73, 1.58] };
const calc = (app, o) => { const r = app.win.WTS_burner_compute(Object.assign({}, D, o)); if (!r.ok) throw new Error(r.errors.join()); return r; };
const table = (assert, r, want, what) => want.forEach((w, i) => ['toward', 'along', 'away'].forEach((k, j) => assert.ok(Math.abs(r.rows[i][k].x - w[j]) <= 0.1, what + ' ' + r.rows[i].lev + ' ' + k + ': ' + r.rows[i][k].x + ', expected ' + w[j])));
module.exports = [
  { name: 'Q1 heating value of oil: Bureau of Standards 97', wp: WP, run(app, assert) {
    const O = app.win.WTS_burner.nhvOil, gal = (a) => { const o = O(a); return o.btu_lb * 8.33722 * o.sg; }; [[25, 136400], [30, 133300], [15, 142900]].forEach(([a, v]) => assert.rel(gal(a), v, 1e-3)); assert.rel(O(45).btu_lb, 18620, 1e-3); assert.near(O(25).sg, 0.9042, 1e-4); assert.near(O(25).btu_lb, 18101, 1);
  } },
  { name: 'Q2 flame length against published well fires: 1.0 to 1.4 times the measured height', wp: WP, run(app, assert) {
    const L = (GW) => 0.00326 * Math.pow(GW * 1e9, 0.478); [[45, 0.7, 54.0], [40, 0.5, 46.9], [35, 0.4, 40.0 + 2.1], [50, 0.9, 61.3], [20, 0.09, 20.5]].forEach(([h, Q]) => { const x = L(Q) / h; assert.ok(x > 0.98 && x < 1.45, h + ' m: ' + x); }); assert.rel(L(1.7), 84, 0.01);
    const P = 4 * Math.PI * 183 * 183 * 1.8 / 1e6; assert.rel(P / 0.35, 2.16, 0.01); assert.rel(P / 0.55, 1.38, 0.01);
    const r = calc(app, {}); assert.rel(r.L_m, 0.00326 * Math.pow(r.Q_kW * 1000, 0.478), 1e-9);
  } },
  { name: 'Q3 large crude oil jets of 5 kg/s: on the far side of the published distances', wp: WP, run(app, assert) {
    const q = 5 / 0.45359237 * 86400 / 297.58, r = calc(app, { q, levels: [9.8, 35] }); assert.rel(q, 3200, 0.002); assert.rel(r.Q_kW / 1000, 213.8, 0.002); assert.near(r.L_m, 31.3, 0.05); assert.near(r.rows[0].toward.x, 49.0, 0.1); assert.near(r.rows[1].toward.x, 37.7, 0.1); assert.ok(r.rows[0].toward.x > 42 && r.rows[1].toward.x > 33);
    const s = calc(app, { q, F: 0.4, levels: [9.8, 35] }); assert.near(s.rows[0].toward.x, 46.3, 0.1); assert.near(s.rows[1].toward.x, 36.5, 0.1);
  } },
  { name: 'Q4 default case: heat, flame, three winds, water screen, the rail', wp: WP, run(app, assert) {
    const r = calc(app, { ws: 50 }); assert.near(r.sg, 0.8498, 1e-4); assert.near(r.lb_bbl, 297.58, 0.01); assert.near(r.nhvOil, 18387, 1); assert.rel(r.Q_BTU_hr / 1e6, 1139.96, 0.002); assert.rel(r.Q_kW / 1000, 334.09, 0.002); assert.near(r.L_m, 38.69, 0.05); assert.rel(r.P_kW, 167044, 0.002);
    table(assert, r, [[61.5, 34.6, 27.6], [69.1, 43.5, 35.8], [75.8, 51.0, 42.9], [113.1, 90.6, 81.4]], 'Q4'); [52.1, 57.1, 61.5, 87.0].forEach((v, i) => assert.near(r.rows[i].towardWet.x, v, 0.1));
    assert.strictEqual(r.rail.toward.flame, true); assert.strictEqual(r.rail.toward.dry, null); assert.near(r.rail.along.dry, 14.99, 0.02); assert.near(r.rail.away.dry, 10.35, 0.02); assert.near(r.rail.along.wet, 14.99 / 2, 0.02);
    const own = (k, m) => 167044 / 4 / Math.PI / 58 / (58 - 38.69); assert.near(own(), 11.87, 0.01); assert.near(r.K(58, 'toward'), 11.856, 0.02); [[0.26, 290], [0.4, 340], [0.67, 418]].forEach(([F, ft]) => assert.near(calc(app, { F }).rows[3].toward.x / 0.3048, ft, 0.6));
  } },
  { name: 'Q5 flames apart, Q6 land burner with gas, Q7 people above the head', wp: WP, run(app, assert) {
    const a = calc(app, { n: 2, apart: true }); assert.near(a.L_m, 27.78, 0.02); table(assert, a, [[53.9, 36.0, 30.2], [61.8, 44.7, 38.6], [68.7, 52.0, 45.6], [106.7, 91.1, 84.3]], 'Q5'); assert.near(calc(app, { n: 2 }).L_m, 38.69, 0.05, 'flames that join: one long flame');
    const b = calc(app, { q: 1500, api: 30, qg: 1, nhv: 1100, h: 4, deck: 0, boom: 60 }); assert.rel(b.Qoil / 1e6, 349.97, 0.002); assert.rel(b.Qgas / 1e6, 45.83, 0.002); assert.near(b.L_m, 23.34, 0.02); assert.rel(b.P_kW, 57999, 0.002); table(assert, b, [[36.2, 19.9, 15.0], [40.8, 25.3, 20.0], [44.7, 29.7, 24.3], [66.8, 53.2, 47.3]], 'Q6'); assert.near(b.rail.toward.dry, 2.08, 0.01); assert.near(b.rail.along.dry, 1.25, 0.01); assert.near(b.rail.away.dry, 1.04, 0.01);
    const c = calc(app, { h: 5 }), d = calc(app, {}); c.rows.forEach((x, i) => { assert.near(x.toward.x, d.rows[i].toward.x, 1e-6); assert.near(x.along.x, d.rows[i].along.x, 1e-6); }); [27.3, 35.8, 42.9, 81.6].forEach((v, i) => assert.near(c.rows[i].away.x, v, 0.1));
  } },
  { name: 'LS limits: gas alone, far field, order of the winds, half the water, not reached, never shorter than the flame', wp: WP, run(app, assert) {
    const g = calc(app, { q: 1e-6, qg: 10 }); assert.rel(g.Q_BTU_hr, 10 * 1e6 * 1000 / 24, 1e-6); const r = calc(app, { ws: 50 }), X = 30 * r.L_m; ['toward', 'along', 'away'].forEach((w) => { assert.rel(r.K(X, w), r.P_kW / (4 * Math.PI * X * X), 0.04); [30, 60, 200].forEach((x) => assert.rel(r.K(x, w, true), r.K(x, w) / 2, 1e-12)); });
    r.rows.forEach((x) => assert.ok(x.toward.x >= x.along.x && x.along.x >= x.away.x)); const hi = calc(app, { q: 300, h: 100, deck: 0, levels: [9.46] }); assert.strictEqual(hi.rows[0].toward.x, null); assert.strictEqual(hi.rows[0].away.x, null);
    const low = calc(app, { F: 0.03, h: 28, levels: [1.58] }), t = low.rows[0].toward; assert.ok(t.x === null || t.x >= low.L_m); const s = calc(app, { F: 0.05, h: 30, levels: [2.5] }).rows[0].toward; if (s.flame && s.x) assert.near(s.x, calc(app, {}).L_m, 0.01);
  } },
  { name: 'IN what cannot be is refused; the methods stand in the register', wp: WP, run(app, assert) {
    const no = (o, k, re) => { const r = app.win.WTS_burner_compute(Object.assign({}, D, o)); assert.strictEqual(r.ok, false); assert.ok(r.bad.indexOf(k) >= 0); assert.match(r.errors.join(), re); };
    no({ q: 0 }, 'q', /above 0/); no({ q: '' }, 'q', /needs a number/); no({ api: 2 }, 'api', /5 to 90/); no({ F: 0 }, 'F', /above 0/); no({ F: 1.2 }, 'F', /not more than 1/); no({ n: 2.5 }, 'n', /whole/); no({ n: 0 }, 'n', /1 to 12/); no({ ws: 95 }, 'ws', /0 to 90/); no({ boom: 0 }, 'boom', /0\.5/); no({ q: 1e5, qg: 500, nhv: 5000 }, 'q', /Check the rates/);
    const l = app.win.WTS_methods.list().filter((m) => /^burner\./.test(m.key)); assert.strictEqual(l.length, 5); assert.deepEqual(l.filter((m) => m.status === 'verified').map((m) => m.key), ['burner.nhv']);
  } },
];
