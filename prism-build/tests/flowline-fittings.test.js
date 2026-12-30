// Fittings in the flowline (6.8, specification part 3): the 3-K method in 49-calc-flowline.js, its page and the counts of the drawing.
//   FT1 the published elbow and all ten kinds by hand · FT2 water by hand · FT3, FT4 the numbers of the specification for well line and flare line
//   FT5 without fittings everything is the 6.7 engine · FT6 limits and symmetry · FT7 what is refused · FT8 the page: panel, columns, report, storage, undo · FT9 the drawing counted again
'use strict';
const crypto = require('crypto');
const WP = 'FLOWFIT', J = (o) => JSON.parse(JSON.stringify(o)), T = (e) => String((e && e.textContent) || '').replace(/\s+/g, ' ').trim();
const BASE = { qo: 2000, qw: 200, qg: 10, api: 35, sgg: 0.7, sgw: 1.05, pwh: 2500, t0: 110, t1: 95, psep: 500, rough: 0.0018, payne: true, accel: false, v66: true,
  well: [{ name: 'Choke manifold to heater', len: 150, id: 2.9, dz: 0 }, { name: 'Heater to separator', len: 250, id: 2.9, dz: 5 }, { name: 'Separator inlet riser', len: 20, id: 2.9, dz: 15 }],
  flare: [{ name: 'Gas PCV to knock-out drum', len: 300, id: 3.826, dz: 0 }, { name: 'Flare line and boom', len: 200, id: 3.826, dz: 25 }] };
const HEAT = { tmode: 'heat', tair: 60, wind: 10, eps: 0.9, wall: 0.3, ins: 0, kp: 26, kins: 0.03, cpo: 0.5, cpw: 1, cpg: 0.6, jt: 0.05 };
const FIT = (o) => { const f = Object.assign(J(BASE), o); f.well[0].fit = { el90l: 2, el45: 1, teeBr: 1, gate: 1 }; f.well[1].fit = { el90l: 1, gate: 1, teeBr: 1 }; f.well[2].fit = { el90l: 1 }; f.flare[0].fit = { el90l: 2 }; f.flare[1].fit = { el90l: 1, teeRun: 1 }; f.flare[1].start = 'vessel'; return f; };
const WATER = { qo: 0, qw: 10000, qg: 0, api: 35, sgg: 0.7, sgw: 1, pwh: 500, t0: 70, t1: 70, psep: 100, rough: 0.0018, payne: true, accel: false, v66: true, well: [{ name: 'L', len: 100, id: 2.9, dz: 0, fit: { el90l: 4, globe: 1 } }], flare: [] };
const near = (assert, a, b, tol, w) => assert.ok(Math.abs(a - b) <= tol, w + ': ' + a + ', expected ' + b), sum = (r, k) => r.segments.reduce((n, s) => n + (s[k] || 0), 0);
const t = (name, run) => ({ name, wp: WP, run: (app, assert) => run(app.win.WTS_flowline_compute, assert, app) });
const open = (app) => { app.click(app.find('.nav-btn[data-p="flowline"]')); app.flush(50); };
const set = (app, o) => { Object.keys(o).forEach((k) => app.input(k, String(o[k]))); app.flush(50); };
const press = (app, p, k) => { app.click(app.find('#fl_fitp_' + p + ' [data-k="' + k + '"]')); app.flush(50); };

module.exports = [
t('FT1 K of the published elbow, of all ten kinds by hand, and of their sum', (C, assert, app) => {
  const W = app.win, k3 = (a, d, re) => a[0] / re + a[1] * (1 + a[2] / Math.pow(d, 0.3)); near(assert, k3([800, 0.056, 3.9], 4, 306900), 0.2027, 5e-5, 'published 0.203');
  const K = { el90l: [800, 0.071, 4.2, 0.2889], el90s: [800, 0.091, 4], el45: [500, 0.071, 4.2, 0.2884], teeRun: [150, 0.05, 4], teeBr: [800, 0.28, 4, 1.0950], gate: [300, 0.037, 3.9, 0.1423], ball: [300, 0.017, 3.5], plug: [300, 0.084, 3.9], globe: [1500, 1.7, 3.6], check: [1500, 0.46, 4] };
  assert.strictEqual(Object.keys(W.WTS_flowline_FIT).join(), Object.keys(K).join()); Object.keys(K).forEach((x) => { const v = W.WTS_flowline_fitK({ [x]: 1 }, 2.9, 669800); near(assert, v, k3(K[x], 2.9, 669800), 1e-12, x); if (K[x][3]) near(assert, v, K[x][3], 6e-5, x + ' in the specification'); });
  near(assert, W.WTS_flowline_fitK({ gate: 1, teeBr: 1, el45: 1, el90l: 2 }, 2.9, 669800), 2.1034, 6e-5, 'first line'); near(assert, W.WTS_flowline_fitK({ el90l: 2, kx: 1.5 }, 2.9, 1e6) - W.WTS_flowline_fitK({ el90l: 2 }, 2.9, 1e6), 1.5, 1e-12, 'other K');
}),
t('FT2 water by hand', (C, assert) => {
  const r = C(WATER), s = r.well.segments[0]; assert.strictEqual(r.ok, true); near(assert, s.KF, 7.3111, 5e-5, 'K'); near(assert, s.out.vm, 14.195, 5e-4, 'speed'); near(assert, s.ReF, 340340, 1, 'Re'); near(assert, s.dpFit, 9.896, 5e-4, 'fittings'); near(assert, s.dpF, 10.485, 5e-4, 'bare pipe'); near(assert, r.well.dp, 20.381, 5e-4, 'total');
  near(assert, 7.3111 * 62.244 * 14.195 * 14.195 / (2 * 32.174 * 144), s.dpFit, 1e-3, 'K times the velocity head'); near(assert, s.fitBy.reduce((n, x) => n + x.dp, 0), s.dpFit, 1e-9, 'the kinds add up'); assert.strictEqual(s.dpAcc, 0, 'no −0.000');
}),
t('FT3 the well line of the specification', (C, assert) => {
  const a = C(BASE), b = C(FIT()); near(assert, a.well.pIn, 614.8157, 5e-5, 'bare'); near(assert, b.well.pIn, 622.6281, 5e-5, 'with fittings'); near(assert, b.well.dp, 122.628, 5e-4, 'drop'); [4.369, 3.460, 0.702].forEach((x, i) => near(assert, b.well.segments[i].dpFit, x, 5e-4, 'line ' + (i + 1))); near(assert, sum(b.well, 'dpFit'), 8.531, 2e-3, 'fittings'); near(assert, sum(b.well, 'dpF') - sum(a.well, 'dpF'), -0.72, 0.01, 'the bare pipe loses less at the higher pressure');
}),
t('FT4 the flare line of the specification, a line that leaves a vessel and one that steps down', (C, assert) => {
  const a = C(BASE), b = C(FIT()), s = b.flare.segments; near(assert, a.flare.pIn, 89.7310, 5e-5, 'bare'); near(assert, b.flare.pIn, 93.8747, 5e-5, 'with fittings'); near(assert, s[0].dpFit, 1.046, 5e-4, 'line 1'); near(assert, s[1].dpFit, 1.638, 5e-4, 'line 2'); near(assert, s[1].dpStart, 3.618, 5e-4, 'start'); near(assert, b.flare.pOut, 4.238, 5e-4, 'the tip stays choked');
  const c = J(BASE); c.well[1].id = 3.826; c.well[2].start = 'reducer'; const r = C(c).well.segments[2]; near(assert, r.KS, 0.882665, 5e-7, 'K of the step down'); assert.ok(r.dpStart > 0);
}),
t('FT5 without fittings the result is that of release 6.7, linear and coupled, choked and lost, gas alone and liquid alone', (C, assert) => {
  const canon = (o) => crypto.createHash('sha256').update(JSON.stringify(o, (k, v) => (typeof v === 'number' ? +v.toPrecision(11) : v))).digest('hex').slice(0, 16);      // taken from the engine of 6.7 with the same five cases
  assert.deepStrictEqual([BASE, Object.assign({}, BASE, HEAT), Object.assign({}, BASE, { qg: 25, pwh: 900 }), Object.assign({}, BASE, { qo: 0, qw: 0, qg: 3, accel: true }), Object.assign({}, BASE, { qg: 0, qo: 8000 })].map((x) => canon(C(x))), ['8c316b4f0aff75b9', '476c2a43fc958875', '2460ee468011e0f8', '716c270805407d18', 'ccd215466d842605']);
  const z = J(BASE); z.well[0].fit = {}; z.well[1].fit = { el90l: 0, nothing: 3 }; z.fitTp = 1; assert.strictEqual(JSON.stringify(C(z)), JSON.stringify(C(BASE)), 'empty counts are no fittings');
}),
t('FT6 limits and symmetry', (C, assert, app) => {
  const d = J(WATER); d.well[0].fit = { el90l: 8, globe: 2 }; near(assert, C(d).well.segments[0].dpFit / C(WATER).well.segments[0].dpFit, 2, 1e-4, 'twice the counts, twice the drop');
  const o = J(BASE); o.well[0].fit = { gate: 1, el90l: 2 }; const q = J(BASE); q.well[0].fit = { el90l: 2, gate: 1 }; assert.strictEqual(C(o).well.pIn, C(q).well.pIn, 'order of the kinds');
  const h = J(BASE); h.well = [{ name: 'a', len: 400, id: 2.9, dz: 0, fit: { el90l: 4, gate: 2 } }]; const g = J(h); g.well = [{ name: 'a', len: 200, id: 2.9, dz: 0, fit: { el90l: 2, gate: 1 } }, { name: 'b', len: 200, id: 2.9, dz: 0, fit: { el90l: 2, gate: 1 } }]; near(assert, C(h).well.pIn, C(g).well.pIn, 0.01, 'one line or two halves');
  const f2 = C(FIT({ fitTp: 2 })), f1 = C(FIT()); near(assert, sum(f2.well, 'dpFit') / sum(f1.well, 'dpFit'), 2, 0.05, 'factor on gas with liquid'); assert.strictEqual(f2.flare.pIn, f1.flare.pIn, 'not on gas alone'); assert.strictEqual(C(Object.assign(J(WATER), { fitTp: 3 })).well.dp, C(WATER).well.dp, 'nor on liquid alone');
  const co = C(FIT(HEAT)); assert.ok(co.ok && !co.well.lost && co.well.pIn > C(Object.assign({}, BASE, HEAT)).well.pIn, 'coupled temperatures too');
  const up = J(WATER); up.qw = 0; up.qo = 0.001; up.well[0].dz = 100; const bare = J(up); delete bare.well[0].fit; near(assert, C(up).well.dp, C(bare).well.dp, 1e-6, 'a standing column');
  // forward from the answer of the backward march
  const b = C(FIT()), F = app.win.WTS_flowline_props, step = (() => { let P = b.well.pIn, x = 0; const segs = FIT().well, A = Math.PI * Math.pow(2.9 / 12, 2) / 4, L = 420; segs.forEach((s) => { const n = 400, dx = s.len / n; for (let i = 0; i < n; i++) { const g = (p) => { const G0 = app.win.WTS_flowline_gradAt(b.fluid.qg === b.lineGas ? b.fluid : Object.assign({}, b.fluid, { qg: b.lineGas }), p + 14.696, 110 - 15 * (x + dx / 2) / L, { id: 2.9, theta: Math.asin(s.dz / s.len) * 180 / Math.PI }, { rough: 0.0018, payne: true, accel: false }), re = 1488 * G0.rhoN * G0.vm * (2.9 / 12) / G0.muN; return G0.grad + app.win.WTS_flowline_fitK(s.fit, 2.9, re) * G0.rhoN * G0.vm * G0.vm / (2 * 32.174 * 144) / s.len; }; const p1 = P - g(P) * dx; P -= g((P + p1) / 2) * dx; x += dx; } }); void A; void F; return P; })(); near(assert, step, 500, 0.01, 'forward and backward agree');
}),
t('FT7 what cannot be is refused; a hard start is named, a harder one is lost', (C, assert) => {
  const a = J(BASE); a.well[0].start = 'reducer'; let r = C(a); assert.strictEqual(r.ok, false); assert.strictEqual(r.bad[0], 'w1_fit'); assert.ok(/no line before it/.test(r.errors[0])); a.well[0].start = null; a.well[1].start = 'reducer'; r = C(a); assert.ok(/not smaller than the one before/.test(r.errors[0]));
  assert.strictEqual(C(Object.assign({}, BASE, { fitTp: 4 })).bad[0], 'fitf'); const g = J(BASE); g.qg = 25; g.flare[1].start = 'vessel'; const s = C(g).flare; assert.ok(s.segments.every((x) => x.startPart == null || x.startPart <= 0.4));
  const z = J(WATER); z.qw = 60000; z.psep = 0; z.well = [{ name: 'b', len: 1, id: 2, dz: 0, start: 'vessel' }]; const q = C(z).well; assert.ok(q.lost && q.lost.reason === 'critical', 'a start that takes more than 40 % is no number');
}),
{ name: 'FT8 the page: count, start, other K, drawing with undo; columns and the box only with fittings; report, storage and reload', wp: WP, run(app, assert) {
  const W = app.win; open(app); set(app, { fl_qw: 200, fl_qg: 10, fl_pwh: 2500, fl_t0: 110, fl_t1: 95, fl_psep: 500 }); app.select('fl_accel', 'no'); app.flush(50); const rep = (a) => JSON.stringify((a || app).win.collectPageReport((a || app).el('pgBody'), { charts: false })), was = rep(), S = () => W.WTS_state.flowline.result; assert.ok(!/itting/.test(was), 'nothing of fittings in the report');
  assert.strictEqual(T(app.el('fl_w1_fitb')), 'none'); assert.strictEqual(app.el('fl_fitp_w').hidden, true); app.click('fl_w1_fitb'); app.flush(50); assert.strictEqual(app.el('fl_fitp_w').hidden, false); press(app, 'w', 'draw'); assert.strictEqual(app.el('fl_w1_fit').value, 'el90l:2;el45:1;teeBr:1;gate:1'); assert.strictEqual(app.el('fl_w2_fit').value, 'el90l:1;teeBr:1;gate:1'); assert.strictEqual(app.el('fl_w3_fit').value, '', 'the riser stays'); assert.strictEqual(T(app.el('fl_w1_fitb')), '5 · K 2.1');
  app.click('fl_w3_fitb'); app.flush(50); press(app, 'w', 'el90l+'); W.WTS_pageKit.get('flowline').after(); near(assert, S().well.pIn, 622.6281, 5e-4, 'the page has the number of the specification'); assert.ok(/622\.6 psig/.test(T(app.find('.wts-ans')))); const L = T(app.el('fl_res')); assert.ok(/of which fittings8\.5 psi \(7 %\)/.test(L), 'part in the summary'); assert.ok(/Elbow 90°, long radius/.test(L) && /one fluid/.test(L));
  app.click('wts_t_flowline_flare'); app.click('fl_f1_fitb'); app.flush(50); press(app, 'f', 'el90l+'); press(app, 'f', 'el90l+'); app.click('fl_f2_fitb'); app.flush(50); press(app, 'f', 'el90l+'); press(app, 'f', 'teeRun+'); app.select(app.find('#fl_fitp_f [data-k=start]'), 'vessel'); app.flush(50); near(assert, S().flare.pIn, 93.8747, 5e-4, 'flare header'); assert.ok(/of which starts of lines3\.6 psi/.test(T(app.el('fl_res'))));
  const now = rep(); ['of which fittings', 'Fittings', 'Leaves a vessel', 'Factor on fittings with gas and liquid'].forEach((x) => assert.ok(now.indexOf(x) > 0, x + ' in the report')); W.WTS_pageAutosave.flush(); const b = app.reload(); try { b.click(b.find('.nav-btn[data-p="flowline"]')); b.flush(300); assert.strictEqual(T(b.el('fl_w1_fitb')), '5 · K 2.1', 'after a reload'); near(assert, b.win.WTS_state.flowline.result.flare.pIn, 93.8747, 5e-4, 'and the numbers'); } finally { if (b.close) b.close(); }
  const kx = app.find('#fl_fitp_f [data-k=kx]'); app.input(kx, '60'); app.flush(50); assert.strictEqual(app.el('fl_f2_fit').value, 'el90l:1;teeRun:1;start:vessel', 'other K over 50 is not taken'); app.input(kx, '1.5'); app.flush(50); assert.strictEqual(app.el('fl_f2_fit').value, 'el90l:1;teeRun:1;kx:1.5;start:vessel'); press(app, 'f', 'none'); assert.strictEqual(app.el('fl_f2_fit').value, '');
  app.click('fl_f1_fitb'); app.flush(50); press(app, 'f', 'copy'); assert.strictEqual(app.el('fl_f2_fit').value, 'el90l:2', 'copied to the next line'); ['fl_w1_fit', 'fl_w2_fit', 'fl_w3_fit', 'fl_f1_fit', 'fl_f2_fit'].forEach((i) => app.input(i, '')); app.flush(100); assert.strictEqual(rep(), was, 'without fittings the report is what it was'); app.input('fl_w1_fit', 'el90l:2;rocket:9;gate:-3;start:moon'); app.flush(50); assert.strictEqual(T(app.el('fl_w1_fitb')).slice(0, 5), '2 · K', 'a strange record is read as far as it is known');
  app.input('fl_w1_fit', 'start:reducer'); app.flush(50); assert.ok(/no line before it/.test(T(app.el('fl_res')))); assert.ok(app.el('fl_w1_fitb').classList.contains('input-err'));
} },
t('FT9 the counts of the drawing of the simulator, counted again', (C, assert, app) => {
  const V = app.win.WTS_simView, d = V.def ? V.def('cad') : V._q.filter((q) => q.id === 'cad')[0], L = d.lib, R = app.win.WTS_flowline_ROUTE, pcv = L.VALVES.filter((v) => v[0] === 'pcv101')[0][3];
  const bends = (names, from) => { const o = { el45: 0, el90l: 0 }; L.PIPES.filter((p) => names.includes(p[0])).forEach((p) => { const q = p[1]; for (let i = 1; i < q.length - 1; i++) { if (from && q[i][0] <= from[0]) continue; const a = q[i].map((x, j) => x - q[i - 1][j]), b = q[i + 1].map((x, j) => x - q[i][j]), w = Math.acos(a.reduce((s, x, j) => s + x * b[j], 0) / Math.hypot(...a) / Math.hypot(...b)) * 180 / Math.PI; if (w > 60) o.el90l++; else if (w > 30) o.el45++; } }); return o; };
  const gates = (n) => L.VALVES.filter((v) => n.includes(v[2]) && v[1] === 'gate').length, tees = (n) => L.TEES.filter((x) => n.includes(x[1])).length, line = (o) => JSON.stringify(['el90l', 'el45', 'teeRun', 'teeBr', 'gate'].map((k) => o[k] || 0));
  const a = bends(['choke_heater', 'heater_in']), b = bends(['heater_out', 'heater_sep']), f = bends(['sep_flare'], pcv);
  assert.strictEqual(line(R.chokeHeater), line(Object.assign(a, { teeBr: tees(['choke_heater']), gate: gates(['choke_heater', 'heater_in']) }))); assert.strictEqual(line(R.heaterSep), line(Object.assign(b, { teeBr: tees(['heater_sep']), gate: gates(['heater_out', 'heater_sep']) }))); assert.strictEqual(line(R.flare), line(Object.assign(f, { teeRun: tees(['sep_flare']), gate: gates(['sep_flare']) })));
})
];
