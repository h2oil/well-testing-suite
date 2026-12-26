// Fault fixes on release 6.2, lane W — W8: the plots of Gas Deliverability, Oil Well IPR and Gas lift: axes from zero, round marks, legend beside the curve.
'use strict';
const WP = 'F62W';
const texts = (cv) => cv._log.filter((e) => e.op === 'fillText').map((e) => ({ t: String(e.args[0]), x: e.args[1], y: e.args[2] }));
const num = (t) => (/^[-−]?[\d,]+(\.\d+)?$/.test(t) ? parseFloat(t.replace(/,/g, '').replace('−', '-')) : null);
const round = (v) => { if (!v) return true; const m = v / Math.pow(10, Math.floor(Math.log10(v))); return Math.abs(m * 10 - Math.round(m * 10)) < 1e-6; };
const open = (app, k) => { app.hook.nav(k); app.flush(60); const b = app.find('#pgBody .btn-primary'); if (b) app.click(b); app.flush(60); };
function check(app, assert, id) {
  const cv = app.el(id); assert.ok(cv && cv._log, id);
  const all = texts(cv), xt = all.filter((e) => num(e.t) !== null && Math.abs(e.y - (cv.height - 30)) < 1), yt = all.filter((e) => num(e.t) !== null && Math.abs(e.x - 62) < 1);
  [xt, yt].forEach((L) => { assert.ok(L.length >= 2, L.length + ' numbers'); const v = L.map((e) => num(e.t)); assert.strictEqual(v[0], 0, 'from zero'); assert.ok(v.every(round) && v.every((x, i) => Math.abs(x - i * v[1]) < 1e-6), v.join()); /* 6.5: as many round numbers as have room (chart-axis65) */ });
  // the legend stands above the highest point of every curve
  const lg = all.filter((e) => e.y < 40 && num(e.t) === null && e.x >= 90).map((e) => e.y); /* 6.5: a line of its own above the plot */ assert.ok(lg.length >= 2, 'legend');
  const plot = cv._log.filter((e) => (e.op === 'arc' || e.op === 'lineTo') && e.args[0] >= 70 && e.args[0] < 200 && e.args[1] > 31 && e.args[1] < 289), leg = Math.max(...lg);
  const pts = []; let on = false; cv._log.forEach((e) => { if (e.op === 'beginPath') on = true; if (on && e.op === 'arc' && e.args[1] > 20) pts.push(e.args); }); /* the dot of the legend itself stands higher */
  assert.ok(plot && pts.every((p) => p[1] > leg - 4 || p[0] > 200), 'test points clear of the legend');
}
module.exports = [
  { name: 'F62W-18 Gas Deliverability: both axes start at 0 with round marks, the legend is above the data', wp: WP, run(app, assert) { open(app, 'gasdeliv'); check(app, assert, 'gd_chart'); } },
  { name: 'F62W-19 Oil Well IPR: the same, also in Metric', wp: WP, run(app, assert) { open(app, 'oilipr'); check(app, assert, 'oi_chart'); app.win.WTS_units.setSystem('metric'); app.flush(60); app.el('oi_chart')._log.length = 0; app.win.calcOilIPR(); app.flush(60); check(app, assert, 'oi_chart'); } },
  {
    name: 'F62W-20 the axis helper: 0 and the marks are exact after the margins of the host chart',
    wp: WP,
    run(app, assert) {
      [[1234, 0.05, 0], [3000, 0.08, 0.25], [0.7, 0.05, 0], [17, 0.08, 0.2], [600, 0.05, 0]].forEach(([v, p, r]) => {
        const a = app.win.WTS_axisFromZero(v, p, r), d = (a.max - a.min) * p, lo = a.min - d, hi = a.max + d;
        assert.ok(Math.abs(lo) < 1e-9 * hi && hi * (1 - r) >= v * (1 - 1e-8) && round(+(hi / 6).toPrecision(8)), JSON.stringify([v, lo, hi]));
      });
      const b = app.win.WTS_axisFromZero(600, 0.05, 0); assert.ok(Math.abs(b.max + (b.max - b.min) * 0.05 - 600) < 1e-9);
    },
  },
  {
    name: 'F62W-21 Gas lift quick design: pressure and depth marks are round (was 504 / 1,008 / 1,512)',
    wp: WP,
    run(app, assert) {
      open(app, 'gaslift'); const all = texts(app.el('gl_chart')), a = all.filter((e) => num(e.t) === 0), p = all.filter((e) => Math.abs(e.y - a[1].y) < 1).map((e) => num(e.t)), d = all.filter((e) => Math.abs(e.x - a[0].x) < 1).map((e) => num(e.t));      // 6.5: the legend has rows of its own over the axis, so the marks are found by their two zeros
      assert.deepStrictEqual(p.slice(0, 4), [0, 500, 1000, 1500]); assert.deepStrictEqual(d, [0, 2000, 4000, 6000, 8000]);
    },
  },
];
