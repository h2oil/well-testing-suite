// Release 6.5: the charts of the small pages (host drawLineChart). Until 6.4 the axes carried the numbers that came out of a division (-46, 123, 291 …) and the legend lay over the curves.
//   CA1  every number on an axis is a multiple of a step of 1, 2, 2.5 or 5 times a power of ten, written with the decimals it needs; the numbers do not touch each other, also on a narrow chart
//   CA2  the legend stands above the plot, in lines that fit the width; a series of points only has a dot
//   CA3  the curves are where they were for their numbers: a point drawn at x, y is read back from the axis
//   CA4  the plots of the well pages (WTS_wp_view): wide numbers (35,000 in kPa) stand beside the title of the axis; with short numbers the plot starts where it did
'use strict';
const WP = 'WPV65CA', PAGES = ['flowline', 'lineheat', 'gaspvt', 'dispersion', 'orifice', 'chokeperf', 'scale', 'cheminj'];
const num = (t) => { const s = String(t).replace(/,/g, '').replace(/\u2212/g, '-'); return /^-?\d+(\.\d+)?$/.test(s) ? +s : null; };
const open = (app, r) => { app.hook.nav(r); app.flush(400); app.findAll('#pgBody button').filter((b) => /^(calculate|estimate|select plate)/i.test(b.textContent.trim())).forEach((b) => app.click(b)); app.flush(300); return app.findAll('#pgBody canvas').filter((c) => c.__wtsSeries); };
const texts = (c) => { const out = []; let al = 'left', font = 11; c._log.forEach((e) => { if (e.op === 'set' && e.prop === 'textAlign') al = e.value; if (e.op === 'set' && e.prop === 'font') font = +(/(\d+)px/.exec(e.value) || [0, 11])[1]; if (e.op === 'fillText') out.push({ t: String(e.args[0]), x: e.args[1], y: e.args[2], al, w: String(e.args[0]).length * font * .55 }); }); return out; };
const last = (c) => { let i = -1; c._log.forEach((e, k) => { if (e.op === 'fillRect' && e.args[0] === 0 && e.args[1] === 0) i = k; }); return { _log: c._log.slice(i) }; };      // the last drawing
const axes = (c) => { const T = texts(last(c)), H = c.height; return { x: T.filter((q) => q.al === 'center' && q.y === H - 30 && num(q.t) !== null), y: T.filter((q) => q.al === 'right' && num(q.t) !== null), T }; };
const round = (l) => { const v = l.map((q) => num(q.t)), d = v.slice(1).map((x, i) => x - v[i]), s = d[0]; if (!(s > 0) || d.some((x) => Math.abs(x - s) > s * 1e-6)) return false; const m = s / Math.pow(10, Math.floor(Math.log10(s) + 1e-9)); return [1, 2, 2.5, 5, 10].some((k) => Math.abs(m - k) < 1e-6) && v.every((x) => Math.abs(x / s - Math.round(x / s)) < 1e-6); };

module.exports = [
  { name: 'CA1 round numbers on both axes of every chart, with their decimals, none touching the next', wp: WP, run(app, assert) {
    app.flush(5); let n = 0; PAGES.forEach((r) => open(app, r).forEach((c, i) => { const a = axes(c), who = r + ' ' + i + ': '; ['x', 'y'].forEach((k) => { assert.ok(a[k].length >= 2, who + k + ' has ' + a[k].length + ' numbers'); assert.ok(round(a[k]), who + k + ' ' + a[k].map((q) => q.t).join(' | ')); }); n++; for (let j = 1; j < a.x.length; j++) assert.ok(a.x[j].x - a.x[j].w / 2 > a.x[j - 1].x + a.x[j - 1].w / 2, who + 'numbers touch: ' + a.x[j].t); }));
    assert.ok(n >= 9, n + ' charts');
    // the function alone, with sizes and numbers no page has
    const html = require('fs').readFileSync(require('path').join(__dirname, '../../well-testing-app.html'), 'utf8'), at = html.indexOf('function __niceTicks('), src = html.slice(at, html.indexOf('// ═══', at)); assert.ok(at > 0 && /function drawLineChart/.test(src));
    const draw = new Function('fmt', '__DECIMATE_MIN', '__pathM4', '__chartSummary', src + '; return drawLineChart;')((v, d) => Number(v).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: d }), 2000, () => 0, () => 0);
    [[250, 170], [360, 200], [700, 300], [1500, 520]].forEach(([w, h]) => [[0, 1], [12345, 98765], [-0.004, 0.0137], [1e6, 1.2e6], [14.7, 14.9], [0, 0], [-3, 2]].forEach(([lo, hi]) => {
      const log = [], ctx = new Proxy({}, { get: (t, k) => (k === 'measureText' ? (x) => ({ width: String(x).length * 6 }) : (...a) => { log.push({ op: k, args: a }); }), set: (t, k, v) => { log.push({ op: 'set', prop: k, value: v }); return true; } }), c = { width: w, height: h, _log: log, getContext: () => ctx };
      draw(c, [{ label: 'A', data: [{ x: lo, y: lo }, { x: hi, y: hi }] }]); const a = axes(c), say = w + ' px, ' + lo + ' to ' + hi + ': ' + a.x.map((q) => q.t).join(' | ') + ' / ' + a.y.map((q) => q.t).join(' | ');
      assert.ok(a.x.length >= 1 && a.y.length >= 2 && round(a.y) && (a.x.length < 2 || round(a.x)), say); for (let k = 1; k < a.x.length; k++) assert.ok(a.x[k].x - a.x[k].w / 2 > a.x[k - 1].x + a.x[k - 1].w / 2, 'touch, ' + say);
    }));
  } },
  { name: 'CA2 the legend stands above the plot and inside the picture', wp: WP, run(app, assert) {
    app.flush(5); PAGES.forEach((r) => open(app, r).forEach((c, i) => { const S = c.__wtsSeries.datasets, L = last(c), T = texts(L); if (S.length < 2) return; const top = Math.min(...L._log.filter((e) => e.op === 'moveTo' && e.args[0] > 70).map((e) => e.args[1]).filter((y) => y > 12.5 && y !== Math.round((y - 12) / 15) * 15 + 12)); S.forEach((s) => { const k = T.filter((q) => q.t === s.label && q.al === 'left')[0]; assert.ok(k, r + ' ' + i + ': ' + s.label); assert.ok(k.y < top + 6, r + ': ' + s.label + ' at ' + k.y + ', plot from ' + top); assert.ok(k.x + k.w < c.width + 1, r + ': ' + s.label + ' ends at ' + (k.x + k.w)); }); }));
  } },
  { name: 'CA3 a point is where the axis says it is', wp: WP, run(app, assert) {
    app.flush(5); let n = 0; ['flowline', 'gaspvt', 'lineheat'].forEach((r) => open(app, r).forEach((c) => {
      const a = axes(c), at = (l, k, v) => { const p = l[0], q = l[l.length - 1]; return p[k] + (q[k] - p[k]) * (v - num(p.t)) / (num(q.t) - num(p.t)); }, L = last(c)._log.filter((e) => e.op === 'moveTo' || e.op === 'lineTo').map((e) => e.args);
      c.__wtsSeries.datasets.filter((s) => s.data.filter(Boolean).length > 1).forEach((s) => { const d = s.data.filter(Boolean), q = [d[0], d[d.length - 1]]; q.forEach((p) => { const X = at(a.x, 'x', p.x), Y = at(a.y, 'y', p.y) - 4; assert.ok(L.some((e) => Math.abs(e[0] - X) < .8 && Math.abs(e[1] - Y) < .8), r + ' ' + s.label + ' ' + JSON.stringify(p) + ' should be at ' + X.toFixed(1) + ', ' + Y.toFixed(1)); n++; }); });
    })); assert.ok(n >= 10, n + ' points');
  } },
  { name: 'CA4 plots of the well pages: wide numbers stand beside the title of the axis', wp: WP, run(app, assert) {
    app.flush(5); const V = app.win.WTS_wp_view, D = app.win.document, x0 = (hi, w, more) => { const c = D.createElement('canvas'); D.body.appendChild(c); Object.defineProperty(c, 'clientWidth', { value: w, configurable: true }); V.chart(c, app.toWin(Object.assign({ key: 'ca4', w, aspect: 0.5, x: { label: 'time (h)' }, y: { label: 'kPa(g) · kPa(a)' }, series: [{ key: 's', label: 'THP', color: '#f80', pts: [[0, hi / 2], [10, hi]] }] }, more || {})));
      const ctx = c.getContext('2d'), P = c._wpAxes.plot, l = c._log, set = {}, L = []; l.forEach((e) => { if (e.op === 'set') set[e.prop] = e.value; if (e.op === 'fillText' && set.textAlign === 'right' && /^-?[\d.,]+[kM]?$/.test(e.args[0])) L.push(e.args[1] - ctx.measureText(e.args[0]).width); });
      const T = l.filter((e) => e.op === 'translate')[0]; assert.ok(L.length > 1 && T, hi + ' at ' + w + ': ' + L.length + ' numbers'); assert.ok(Math.min(...L) >= T.args[0] + 7, hi + ' at ' + w + ': the numbers start at ' + Math.min(...L) + ', the title stands at ' + T.args[0]); assert.ok(P.x + P.w <= w, 'inside'); return P.x; };
    [640, 380].forEach((w) => { const was = x0(4000, w); assert.strictEqual(was, w < 460 ? 56 : 60); [35000, 400000, 4e6].forEach((hi) => { x0(hi, w); x0(hi, w, { legend: 'row' }); }); });
  } },
];
