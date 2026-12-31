// Release 6.8, WTS_welldepth (49-calc-welldepth.js). DP1 published stations (D1), horizontal well (D3) · DP2 depths → angles (D2), range of rounded depths · DP3 accuracy of the smooth fit against a known well at 0.01, 0.1 and 1 ft
//   DP4 closed forms, MD → TVD → MD, more than one answer, a level piece · DP5 refusals with their row · DP6 blank azimuth, first station deeper than 0, warnings, last digit
'use strict';
const X = require('./_v68-a-shapes.js'), WP = 'V68A';
const E = (app) => app.win.WTS_welldepth, T = (app, x) => app.toWin(x);
module.exports = [
  { name: 'DP1 the published stations and the horizontal well', wp: WP, run(app, assert) {
    let P = E(app).survey(T(app, X.D1.rows)); assert.ok(P.ok); const a = P.stations[1], b = P.stations[2]; assert.near(b.n - a.n, X.D1.n, 1e-5); assert.near(b.e - a.e, X.D1.e, 1e-5); assert.near(b.tvd - a.tvd, X.D1.tvd, 1e-5); assert.near(b.dogleg, X.D1.dl, 1e-5); assert.strictEqual((b.tvd - a.tvd).toFixed(2), '94.01', 'as printed');
    P = E(app).survey(T(app, X.D3.rows)); P.stations.forEach((s, i) => assert.near(s.tvd, X.D3.tvd[i], 1e-3)); const r = E(app).mdAt(P, 7890); assert.strictEqual(r.md.length, 2); r.md.forEach((m) => assert.near(E(app).at(P, m).tvd, 7890, 1e-5)); assert.ok(r.md[0] > 8000 && r.md[0] < 9000 && r.md[1] > 9500);
  } },
  { name: 'DP2 depths to angles: averages, their range, the smooth fit', wp: WP, run(app, assert) {
    const D = X.D2, P = E(app).pairs(T(app, D.md.map((m, i) => [m, D.tvd[i]]))); assert.ok(P.ok); assert.near(P.res, 0.1, 1e-12); D.avg.forEach((a, i) => assert.near(P.stations[i + 1].avg, a, 1e-4)); D.hi.forEach((a, i) => { assert.near(P.stations[i + 1].hi, a, 1e-5); assert.near(P.stations[i + 1].lo, D.lo[i], 1e-5); });
    D.smooth.forEach((a, i) => { assert.near(P.stations[i].inc, a, 0.02); assert.ok(Math.abs(P.stations[i].inc - D.truth[i]) <= 1.5, 'within 1.5° of the truth'); }); assert.near(P.fit.dmax, D.dmax, 1e-3); assert.near(P.fit.step, D.step, 1e-3); assert.ok(P.fit.ok); const v = E(app).interval(100, 99.9, 0.1); assert.near(v.max, 3.6, 0.05); assert.strictEqual(v.min, 0); assert.near(E(app).interval(100, 99, 0).inc, 8.11, 0.01);
  } },
  { name: 'DP3 the smooth fit against a well with 3°/100 ft: 0.53°, 1.24°, 2.7° at 0.01, 0.1, 1 ft; 2,001 rows are quick', wp: WP, run(app, assert) {
    const D = Math.PI / 180, R = 5729.57795 / 3, inc = (m) => (m < 2000 ? 0 : m < 4000 ? (m - 2000) * 0.03 : 60), tv = (m) => (m < 2000 ? m : m < 4000 ? 2000 + R * Math.sin((m - 2000) * 0.03 * D) : 2000 + R * Math.sin(60 * D) + (m - 4000) * 0.5), md = []; for (let m = 0; m <= 6000; m += 100) md.push(m);
    for (const [res, s, a] of [[0.01, 0.53, 0.31], [0.1, 1.24, 1.5], [1, 2.66, 4.5]]) { const P = E(app).pairs(T(app, md.map((m) => [m, Math.round(tv(m) / res) * res])), res); assert.near(Math.max(...md.map((m, i) => Math.abs(P.stations[i].inc - inc(m)))), s, 0.06, 'smooth at ' + res); assert.near(Math.max(...md.slice(1).map((m, i) => Math.abs(P.stations[i + 1].avg - inc(m - 50)))), a, 0.06, 'average at ' + res); }
    const l = []; for (let i = 0; i <= 2000; i++) l.push([i * 10, Math.round(tv(i * 10) * 10) / 10]); const t = Date.now(), P = E(app).pairs(T(app, l), 0.1); assert.ok(P.ok && Date.now() - t < 3000);
  } },
  { name: 'DP4 closed forms and the way back', wp: WP, run(app, assert) {
    const W = E(app); let P = W.survey(T(app, [[0, 0, 0], [5000, 0, 0]])); assert.strictEqual(W.at(P, 3210).tvd, 3210); P = W.survey(T(app, [[0, 60, 10], [4000, 60, 10]])); assert.near(W.at(P, 3000).tvd, 1500, 1e-9); P = W.survey(T(app, [[0, 0, 0], [3000, 90, 0]])); assert.near(P.stations[1].tvd, 3000 * 2 / Math.PI, 1e-9);
    P = W.survey(T(app, X.D3.rows)); for (const m of [100, 5999, 7000, 8800, 9100, 9400, 9700, 9999]) { const r = W.mdAt(P, W.at(P, m).tvd); assert.ok(r.md.some((x) => Math.abs(x - m) < 1e-3), m + ' in ' + r.md); } const none = W.mdAt(P, 7950); assert.match(none.why, /No point of the well has this TVD\. The deepest is 7,909\.9 ft/);
    P = W.survey(T(app, [[0, 0, 0], [3000, 90, 0], [4000, 90, 0], [5000, 90, 0]])); const z = P.stations[1].tvd, r = W.mdAt(P, z); assert.strictEqual(JSON.stringify(r.level), '[[3000,5000]]'); assert.strictEqual(r.md.length, 0); assert.ok(W.at(P, 5500).below); assert.match(W.at(P, 6100).why, /more than 1,000 ft below/);
    P = W.pairs(T(app, X.D2.md.map((m, i) => [m, X.D2.tvd[i]])), 0.1); X.D2.md.forEach((m, i) => assert.near(W.at(P, m).tvd, X.D2.tvd[i], 1e-9)); const a = W.at(P, 1750), t = P.stations; assert.near(a.pm, 500 * Math.abs(t[3].inc - t[2].inc) * Math.PI / 180 / 8 * Math.sin(t[3].avg * Math.PI / 180), 1e-9); assert.near(W.mdAt(P, a.tvd).md[0], 1750, 1e-6);
  } },
  { name: 'DP5 an impossible row is refused by its number; nothing is left out', wp: WP, run(app, assert) {
    const W = E(app), no = (r, code, row, re) => { assert.ok(!r.ok); const e = r.errors.find((x) => x.code === code); assert.ok(e, code + ' in ' + JSON.stringify(r.errors)); assert.strictEqual(e.row, row); assert.match(e.text, re); }, p = (l, d) => W.pairs(T(app, l), d || 1), s = (l) => W.survey(T(app, l));
    no(p([[0, 0], [1000, 1000], [1300, 1312]]), 'R-1', 3, /TVD goes 312 ft deeper than the row above, the measured depth only 300 ft.*faster than it is long/); no(p([[0, 0], [1000, 1000], [1100, 850]]), 'R-2', 3, /goes 150 ft up/); no(p([[0, 0], [1000, 1000], [1000, 990]]), 'R-3', 3, /not deeper than in row 2/); no(p([[1000, 1020], [2000, 1900]]), 'R-6', 1, /same reference/); no(p([[0, 0]]), 'R-5', 2, /two rows/);
    const c = p([[0, 0], [1000, 1001], [2000, 2001]]); assert.ok(c.ok, 'one last digit more'); assert.strictEqual(c.capped, 1); assert.match(c.warnings[0].text, /taken as vertical/); no(s([[0, 0, 0], [100, 181, 0]]), 'R-4', 2, /0 to 180/); no(s([[0, 0, 0], [100, 10, 400]]), 'R-4', 2, /azimuth/); no(s([[0, 0, 0], [100, '', 40]]), 'R-4', 2, /inclination is missing/); no(s([[0, 0, 0], [60000, 0, 0]]), 'R-7', 2, /50,000 ft/); no(s([]), 'R-5', 1, /one station/); no(s([[0, 0, 0], [-5, 0, 0]]), 'R-4', 2, /below 0/);
  } },
  { name: 'DP6 blank azimuths, a first station below the surface, a jump, the last digit', wp: WP, run(app, assert) {
    const W = E(app); let P = W.survey(T(app, [[0, 0, ''], [1000, 10, 50], [1100, 12, ''], [1200, 14, '']])); assert.strictEqual(P.noAzi, 2); assert.match(P.warnings.map((x) => x.text).join(), /Azimuth missing in 2 rows: taken as the station above/); assert.strictEqual(P.stations[3].azi, 50); P = W.survey(T(app, [[0, 0, ''], [1000, 10, '']])); assert.strictEqual(P.anyAzi, false); assert.strictEqual(P.warnings.filter((x) => x.code === 'AZI').length, 0);
    P = W.survey(T(app, [[3000, 24, 10], [3100, 24, 10]])); assert.ok(P.front); assert.match(P.warnings[0].text, /starts at 3,000 ft with 24°.*TVD is not known/); P = W.survey(T(app, [[0, 0, 0], [100, 0, 0], [200, 40, 0]])); assert.match(P.warnings[0].text, /Row 3: the angle jumps \(40°\/100 ft\)/);
    assert.strictEqual(W.digit(T(app, [100, 200])), 1); assert.strictEqual(W.digit(T(app, [100.5, 200])), 0.1); assert.strictEqual(W.digit(T(app, [100.25, 1.1])), 0.01); assert.strictEqual(W.pairs(T(app, [[0, 0], [100, 99.9]])).res, 0.1);
  } },
  { name: 'DP7 the deepest point lies between two stations when the hole passes the horizontal there', wp: WP, run(app, assert) {
    const W = E(app), P = W.survey(T(app, [[0, 0, 0], [4000, 80, 0], [5000, 100, 0]])), d = W.deepest(P); assert.near(d.md, 4500, 1e-4); assert.near(d.tvd - P.stations[1].tvd, 1000 / (20 * Math.PI / 180) * (1 - Math.sin(80 * Math.PI / 180)), 1e-6); assert.ok(d.tvd > P.stations[2].tvd); assert.near(W.mdAt(P, 1e5 / 2).deepest, d.tvd, 1e-6);
    const Q = W.survey(T(app, X.D3.rows)), e = W.deepest(Q); assert.strictEqual(e.md, 9000); assert.near(e.tvd, 7909.859, 1e-3);
  } },
];
