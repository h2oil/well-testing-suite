// Fault fixes on release 6.2, lane W — W8: the plots of Gas Deliverability, Oil Well IPR and Gas lift: axes from zero, round marks, legend beside the curve.
// Since 6.5 the first two draw with WTS_perfkit.lines (48-calc-perfkit.js): the legend has rows of its own over the plot, the axes end at the next whole step over the data.
'use strict';
const WP = 'F62W';
const texts = (cv) => cv._log.filter((e) => e.op === 'fillText').map((e) => ({ t: String(e.args[0]), x: e.args[1], y: e.args[2] }));
const num = (t) => (/^[-−]?[\d,]+(\.\d+)?$/.test(t) ? parseFloat(t.replace(/,/g, '').replace('−', '-')) : null);
const round = (v) => { if (!v) return true; const m = v / Math.pow(10, Math.floor(Math.log10(v))); return Math.abs(m * 10 - Math.round(m * 10)) < 1e-6; };
const open = (app, k) => { app.hook.nav(k); app.flush(60); const b = app.find('#pgBody .btn-primary'); if (b) app.click(b); app.flush(60); };
function check(app, assert, id, tops) {
  const cv = app.el(id); assert.ok(cv && cv._log, id);
  const all = texts(cv), zero = all.filter((e) => num(e.t) === 0); assert.strictEqual(zero.length, 2, 'both axes from zero'); const yt = all.filter((e) => num(e.t) !== null && Math.abs(e.x - zero[0].x) < 1), xt = all.filter((e) => num(e.t) !== null && Math.abs(e.y - zero[1].y) < 1);
  [yt, xt].forEach((L, k) => { const v = L.map((e) => num(e.t)); assert.ok(v.length >= 3 && v.every(round) && v.every((q, i) => Math.abs(q - i * v[1]) < 1e-6), v.join()); if (tops) assert.strictEqual(v[v.length - 1], tops[k], 'the axis ends at the next whole step over the data'); });
  // the legend stands over the plot: every line and every test point lies below it
  const low = Math.max(...['IPR (present)', 'C and n', 'Test points'].map((t) => all.filter((e) => e.t === t)[0]).filter(Boolean).map((e) => e.y)), top = Math.min(...yt.map((e) => e.y));
  assert.ok(low + 4 < top, 'legend ' + low + ' over the plot ' + top); assert.ok(cv._log.filter((e) => e.op === 'arc' || e.op === 'lineTo').every((e) => e.args[1] < low || e.args[1] >= top - 5), 'nothing between');
}
module.exports = [
  { name: 'F62W-18 Gas Deliverability: both axes start at 0 with round marks, the legend is above the data', wp: WP, run(app, assert) { open(app, 'gasdeliv'); check(app, assert, 'gd_chart', [2000, 10000]); } },
  { name: 'F62W-19 Oil Well IPR: the same, also in Metric', wp: WP, run(app, assert) { open(app, 'oilipr'); check(app, assert, 'oi_chart', [2500, 250]); app.win.WTS_units.setSystem('metric'); app.flush(60); app.el('oi_chart')._log.length = 0; app.win.calcOilIPR(); app.flush(60); check(app, assert, 'oi_chart'); } },
  {
    name: 'F62W-20 the axis helper: from 0 to the next whole step over the data',
    wp: WP,
    run(app, assert) {
      [[1952, 2000, 500], [2400, 2500, 500], [9034, 10000, 2000], [250, 250, 50], [0.7, 0.8, 0.2], [17, 20, 5], [0, 1, 0.2]].forEach(([v, max, st]) => { const a = app.win.WTS_perfkit.axis(v, 6); assert.ok(Math.abs(a.max - max) < 1e-9 && Math.abs(a.step - st) < 1e-9, JSON.stringify([v, a])); });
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
