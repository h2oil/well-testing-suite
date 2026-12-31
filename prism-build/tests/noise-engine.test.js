// Noise and pipe vibration (6.8): the engine WTS_noise (48-calc-noise-engine.js). Every expected number stands in the specification (published examples and
// numbers worked out by a second program), none is read from the code under test.
//   N1 the six examples of IEC 60534-8-3 · N2, N3 our gas valve and choke · N4 the example of API Std 521 · N5, N6 people and dose · A1–A4 sound power in the
//   pipe · F1, F2 published line-shaking examples · F3, F4 our lines · C1 cavitation examples of IEC 60534-8-4 · L limits and symmetry
'use strict';
const WP = 'NOISE', FT = 0.3048;
const VAL = { kind: 'valve', q: 10, liq: 0, sg: 0.7, p1: 500, p2: 90, t1: 95, vd: 3, id: 3.826, wt: 0.337 };
const near = (assert, a, b, tol, w) => assert.ok(Math.abs(a - b) <= tol, w + ': ' + a + ', expected ' + b);
const with_ = (o, x) => Object.assign({}, o, x);
const T = (name, run) => ({ name, wp: WP, run: (app, assert) => run(app.win.WTS_noise, assert, app) });

module.exports = [
T('A5 the liquid in the stream counts for the pipe wall, not for the level', (N, assert) => {
  const g = (liq) => N.compute({ sources: [Object.assign({ n: 1 }, VAL, { liq })] }), a = g(0), b = g(4000); near(assert, a.wall.rows[0].pwl, 145.684, 1e-2, 'dry'); near(assert, b.wall.rows[0].pwl, 156.863, 1e-2, '4,000 STB/d of liquid: 10.16 kg/s in place of 2.80'); assert.strictEqual(a.wall.rows[0].st + b.wall.rows[0].st, 'okwarn'); assert.strictEqual(a.src.list[0].L1, b.src.list[0].L1);
}),
T('F5 a line softer than the method knows fails when it would shake on closer supports already; heavy contents get no relief for gas', (N, assert) => {
  const a = N.fiv({ od: 3.5, wt: 0.3, rv2: 22657, rho: 5.011, span: 20 }), b = N.fiv({ od: 3.5, wt: 0.3, rv2: 9000, rho: 5.011, span: 20 }); assert.strictEqual(a.code + a.st, 'NOT_COVEREDbad'); near(assert, a.lofMed, 1.256, 1e-3, 'score of the class above'); assert.strictEqual(b.code + b.st, 'NOT_COVEREDwarn');
  const g = N.fiv({ od: 3.5, wt: 0.3, rv2: 9000, rho: 20, mu: 0.011, span: 9 }), o = N.fiv({ od: 3.5, wt: 0.3, rv2: 9000, rho: 40, mu: 0.011, span: 9 }); near(assert, g.visc, Math.sqrt(0.011), 1e-12, 'gas'); assert.ok(o.visc === 1 && o.heavy && !g.heavy);
}),
T('N1 six examples of the valve standard, all five regimes', (N, assert) => {
    const b = { P1: 1e6, rho1: 5.3, c2: Math.sqrt(1.22 * 8314.462618 * 450 / 19.8), k: 1.22, FL: 0.792 / 0.98, Fd: 0.2959450058448346, t: 0.008, rp: 8000, cp: 5000 };
    [[2.22, 7.2e5, 90, 0.1, 0.2031, 1, 91.6763, 21.91, 7722], [2.29, 6.9e5, 90, 0.1, 0.2031, 2, 92.8003, 30.10, 8076], [2.59, 4.8e5, 90, 0.1, 0.2031, 3, 97.6599, 141.56, 10367], [1.18, 4.2e5, 40, 0.2031, 0.2031, 4, 94.1619, 86.84, 16388], [1.19, 5e4, 40, 0.2031, 0.2031, 5, 97.4832, 295.45, 6850], [0.89, 5e4, 30, 0.1, 0.15, 5, 93.3884, 220.97, 7910]].forEach((q, n) => {
        const r = N._iec(with_(b, { m: q[0], P2: q[1], rho2: 5.3 * q[1] / 1e6, Cv: q[2], d: q[3], Di: q[4] }));
        assert.strictEqual(r.reg, q[5], 'regime of example ' + (n + 1)); near(assert, r.L1, q[6], 1e-3, 'level of example ' + (n + 1)); near(assert, r.Wa, q[7], 0.01, 'sound power ' + (n + 1)); near(assert, r.fp, q[8], 0.6, 'peak ' + (n + 1));
        if (n === 0) { near(assert, r.xc, 0.2870, 6e-5, 'x_c'); near(assert, r.xv, 0.4394, 6e-5, 'x_v'); near(assert, r.alpha, 0.7862, 6e-5, 'alpha'); near(assert, r.xB, 0.5778, 6e-5, 'x_B'); near(assert, r.xE, 0.9422, 6e-5, 'x_E'); }
        if (n === 5) { near(assert, r.M2, 0.3958, 6e-5, 'Mach in the pipe'); near(assert, r.Lpi, 158.50, 6e-3, 'level in the pipe'); near(assert, r.LpiR, 143.29, 6e-3, 'second source'); }
    });
}),
T('N2 the gas valve of the separator, step by step', (N, assert) => {
    const v = N.valve(VAL), r = v.iec; assert.ok(v.ok && !v.warnings.length, 'no warning');
    [[v.m, 2.80496, 1e-5], [v.z1, 0.918656, 1e-6], [v.rho1, 30.569, 1e-3], [v.k, 1.25053, 1e-5], [v.t2, 70.81, 5e-3], [v.rho2, 6.0902, 1e-4], [v.c2, 385.57, 5e-3], [v.cvNeed, 19.127, 1e-3], [r.x, 0.79659, 1e-5], [r.xc, 0.36059, 1e-5], [r.xv, 0.44517, 1e-5], [r.alpha, 0.86772, 1e-5], [r.xB, 0.62245, 1e-5], [r.xE, 0.94762, 1e-5], [r.Dj, 0.0087793, 1e-7], [r.M, 1.82121, 1e-5],
        [r.c, 359.18, 5e-3], [r.Wm, 180933, 5], [r.eta, 0.00167627, 1e-8], [r.Wa, 303.29, 5e-3], [r.fp, 7526, 0.5], [r.M2, 0.16105, 1e-5], [r.Lg, 1.220, 1e-3], [r.Lpi, 175.05, 5e-3], [r.fo, 4602, 0.5], [r.fr, 16377, 0.5], [r.fg, 1516, 0.5], [r.dTL, 3.465, 1e-3], [v.L1, 99.0639, 1e-3]].forEach((x, i) => near(assert, x[0], x[1], x[2] * 1.01, 'step ' + i));
    assert.strictEqual(r.reg, 4); near(assert, N.fromPipe(v.L1, 10, v.Do_m, 0), 89.24, 5e-3, 'endless pipe at 10 m'); near(assert, N.fromPipe(v.L1, 10, v.Do_m, 30), 87.39, 5e-3, '30 m of pipe at 10 m');
    assert.strictEqual(N.valve(with_(VAL, { lag: 7 })).L1, v.L1 - 7, 'lagging comes off');
}),
T('N3 choke with dry gas, the same valve with little drop, a thin pipe', (N, assert) => {
    const c = N.valve({ kind: 'choke', q: 20, sg: 0.65, p1: 3000, p2: 600, t1: 150, bean: 40, vd: 3, id: 2.9, wt: 0.3 });
    [[c.m, 5.2092, 1e-4], [c.rho1, 161.318, 1e-3], [c.t2, 67.67, 5e-3], [c.rho2, 36.469, 1e-3], [c.c2, 384.86, 5e-3], [c.Cv, 11.009, 1e-3], [c.cvNeed, 6.598, 1e-3], [c.iec.Dj, 0.014479, 1e-6], [c.iec.M, 1.82008, 1e-5], [c.iec.Wa, 623.80, 5e-3], [c.iec.fp, 4810, 0.5], [c.iec.Lpi, 187.76, 5e-3], [c.L1, 104.35, 5e-3]].forEach((x, i) => near(assert, x[0], x[1], x[2] * 1.01, 'choke ' + i));
    assert.strictEqual(c.iec.reg, 4); assert.ok(!c.warnings.some((w) => w.code === 'CV'), 'within a factor of 2');
    const l = N.valve(with_(VAL, { p2: 430 })); assert.strictEqual(l.iec.reg, 1); near(assert, l.iec.x, 0.13600, 1e-5, 'x'); near(assert, l.iec.M, 0.54722, 1e-5, 'M'); near(assert, l.iec.Wa, 1.236, 1e-3, 'W_a'); near(assert, l.L1, 77.22, 5e-3, 'level');
    const t = N.valve(with_(VAL, { p1: 1000, p2: 30, vd: 4, id: 6.357, wt: 0.134 })); assert.strictEqual(t.iec.reg, 5); near(assert, t.L1, 112.80, 5e-3, 'thin pipe');
}),
T('N4 a relief valve that blows to the air', (N, assert) => {
    const r = N.ventSI(14.6, 330e3 / 101325, 353); near(assert, r.L, 54.0954, 1e-4, 'chart'); near(assert, r.L30, 113.684, 1e-3, 'the published example at 30 m');
    const v = N.vent({ q: 10, sg: 0.7, p1: 1584, t1: 95 }); near(assert, v.rp, 108.8, 0.05, 'pressure ratio'); near(assert, v.c, 376.6, 0.05, 'speed of sound'); near(assert, v.L, 61.446, 1e-3, 'chart'); near(assert, v.L30, 114.43, 5e-3, '30 m'); near(assert, v.at(100 * FT), 114.29, 5e-3, '100 ft'); assert.ok(v.warnings[0].code === 'VENT_HIGH');
    assert.strictEqual(N.vent({ q: 1, sg: 0.7, p1: 3, t1: 95 }).warnings[0].code, 'VENT_LOW');
}),
T('N5 a person at the valve and near a flare', (N, assert) => {
    const inp = { sources: [with_(VAL, { n: 1, name: 'Gas PCV' }), { n: 2, kind: 'flare', name: 'Flare', pwl: 158.739 }], places: [{ n: 1, name: 'Separator', d: { 1: 33, 2: 330 }, h: 2 }], bg: 60, rule: '85/3', margin: 5 };
    let r = N.compute(inp).ppl.rows[0]; near(assert, r.parts[0].L, 89.21, 5e-3, 'valve'); near(assert, r.parts[1].L, 110.21, 5e-3, 'flare'); near(assert, r.L, 110.24, 5e-3, 'sum'); near(assert, r.stayBare * 60, 1.41, 5e-3, 'minutes by 85/3'); near(assert, N.stay('90/5', r.L), 0.484, 5e-4, 'hours by 90/5'); assert.strictEqual(r.st, 'bad');
    r = N.compute(with_(inp, { sources: inp.sources.slice(0, 1) })).ppl.rows[0]; near(assert, r.L, 89.215, 1e-3, 'valve alone'); near(assert, r.stayBare, 3.02, 5e-3, 'without the margin'); near(assert, r.stay * 60, 57.1, 0.1, 'with it: 57 minutes (no margin on the background)'); near(assert, r.j.d, 0.662, 5e-4, 'dose'); near(assert, r.j.dp, 2.10, 5e-3, 'dose with the margin'); assert.strictEqual(r.st, 'warn');
    near(assert, N.fromPipe(N.valve(VAL).L1, 100 * FT, 4.5 * 0.0254, 0), 84.31, 5e-3, 'valve at 100 ft'); near(assert, N.point(158.7387, 100 * FT), 120.93, 5e-3, 'flare at 100 ft');
}),
T('N6 stays and dose of a day', (N, assert) => {
    const l = [{ L: 97, h: 0.5 }, { L: 88, h: 2 }, { L: 70, h: 5.5 }]; near(assert, N.dose('85/3', l), 1.5, 1e-9, '85/3'); near(assert, N.dose('90/5', l), 0.3544, 5e-5, '90/5'); near(assert, N.lex(l), 86.79, 5e-3, 'daily exposure');
    [[85, 8], [88, 4], [100, 0.25]].forEach((x) => near(assert, N.stay('85/3', x[0]), x[1], 1e-12, 'NIOSH ' + x[0])); [[90, 8], [95, 4], [100, 2], [115, 0.25]].forEach((x) => near(assert, N.stay('90/5', x[0]), x[1], 1e-12, 'Table G-16 ' + x[0]));
}),
T('N7 verdict of a place: margin, 115 dBA, what is missing, liquid, the EU rule', (N, assert) => {
    const j = (rule, L, h, m) => N.judge(rule, [{ L, Lp: L + (m == null ? 5 : m), h }]).st;
    assert.deepStrictEqual([j('85/3', 80, 8), j('85/3', 82, 8), j('85/3', 86, 8), j('85/3', 109.9, 0.001), j('85/3', 111, 0.001), j('85/3', 115, 0.001)], ['ok', 'warn', 'bad', 'ok', 'warn', 'bad']);
    assert.deepStrictEqual([j('eu', 74.9, 8), j('eu', 75.1, 8), j('eu', 84.9, 8), j('eu', 85, 8)], ['ok', 'warn', 'warn', 'bad']);
    const base = { sources: [with_(VAL, { n: 1 })], places: [{ n: 1, d: { 1: 2000 }, h: 2 }], bg: 0 }, st = (x) => N.compute(with_(base, x)).ppl.rows[0].st; assert.strictEqual(st({}), 'ok');
    assert.strictEqual(st({ sources: [with_(VAL, { n: 1, liq: 500 })] }), 'warn', 'liquid in the stream'); assert.strictEqual(st({ sources: [with_(VAL, { n: 1 }), { n: 2, kind: 'level', lv: 60, lr: 3 }] }), 'warn', 'a source without a distance'); assert.strictEqual(st({ places: [{ n: 1, d: { 1: 2000 } }] }), null, 'no hours, no verdict');
    const lv = N.compute({ sources: [{ n: 1, kind: 'level', lv: 84.9, lr: 10 }], places: [{ n: 1, d: { 1: 10 }, h: 8 }], bg: 0 }).ppl.rows[0]; assert.strictEqual(lv.Lp, lv.L, 'no margin on a measured level'); assert.strictEqual(lv.st, 'ok');
    const rel = N.compute({ sources: [with_(VAL, { n: 1 }), { n: 2, kind: 'vent', q: 10, sg: 0.7, p1: 1584, t1: 95 }], places: [{ n: 1, d: { 1: 33, 2: 100 }, h: 0.5 }], bg: 60 }).ppl.rows[0]; near(assert, rel.L, 89.215, 1e-3, 'a relief valve is no daily noise'); near(assert, rel.Lr, 114.30, 0.01, 'while it blows');
}),
T('A1 to A4 sound power in the pipe against the limit', (N, assert) => {
    const a = (x) => { const i = with_(VAL, x); return N.aiv(N.valve(i), i); }, a1 = a({}), a2 = a({ kind: 'psvline', q: 50, p1: 1584 - 14.696 + 14.696, p2: 50, t1: 120, vd: 6, id: 10.02, wt: 0.365 }), a3 = a({ p1: 1000, p2: 30, vd: 4, id: 6.357, wt: 0.134 });
    near(assert, a1.pwl, 145.68, 6e-3, 'A1'); near(assert, a1.pwlc, 151.68, 6e-3, 'A1 choked'); near(assert, a1.dt, 11.35, 6e-3, 'A1 D/t'); near(assert, a1.lim, 172.18, 6e-3, 'A1 limit'); assert.strictEqual(a1.st, 'ok');
    near(assert, a2.W, 14.0248, 1e-4, 'A2 W'); near(assert, a2.pwl, 162.80, 6e-3, 'A2'); near(assert, a2.pwlc, 168.80, 6e-3, 'A2 choked'); near(assert, a2.lim, 170.17, 6e-3, 'A2 limit'); assert.strictEqual(a2.st, 'warn', 'above 155 dB no ✓');
    near(assert, a3.pwl, 148.54, 6e-3, 'A3'); near(assert, a3.pwlc, 154.54, 6e-3, 'A3 choked'); near(assert, a3.lim, 167.67, 6e-3, 'A3 limit');
    const h = N.compute({ sources: [with_(VAL, { n: 1, hl: 200 }), with_(VAL, { n: 2, kind: 'psvline', q: 50, p1: 1584, p2: 50, t1: 120, vd: 6, id: 10.02, wt: 0.365 })], header: { on: true, id: 10.02, wt: 0.365 } }).wall; near(assert, h.rows[0].loss, 37.6, 0.04, 'A4 loss over 200 ft'); near(assert, h.header.pwl, 162.80, 6e-3, 'A4 header');
    near(assert, N.aivLimit(72), 164.6, 1e-9, 'the published failure: limit'); assert.ok(174.6 > N.aivLimit(72) && 148.5 < 155);
    near(assert, 10 * Math.log10(N.valve(VAL).iec.Wa / 1e-12), 144.8, 0.05, 'the valve method gives one dB less than A1');
}),
T('F1, F2 published examples of line shaking', (N, assert) => {
    const rv = 0.84 * 262 * 262, fac = Math.sqrt(1.29e-5 / 1e-3); near(assert, rv, 57661, 0.5, 'ρv²'); near(assert, fac, 0.11358, 1e-5, 'viscosity factor');
    [['stiff', 717138.5, -0.7865, 41602, 0.157], ['medstiff', 415493, -0.8514, 19061, 0.344], ['medium', 224732.4, -0.8482, 10429, 0.628], ['flexible', 64051.3, -0.9055, 2416, 2.711]].forEach((x) => { const f = N.factor(x[0], 355.6, 9.525); near(assert, f.a, x[1], 0.5, x[0] + ' α'); near(assert, f.b, x[2], 6e-5, x[0] + ' β'); near(assert, f.Fv, x[3], 0.6, x[0] + ' F_v'); near(assert, rv / f.Fv * fac, x[4], 6e-4, x[0] + ' LOF'); });
    const g = N.factor('medstiff', 508, 5.54); near(assert, g.Fv, 12038.7, 0.06, 'F2 F_v'); near(assert, 5424.6 / g.Fv, 0.4506, 5e-5, 'F2 LOF'); assert.strictEqual(N.factor('medium', 88.9, 7), null, 'never beyond its sizes');
    const w = N.fiv({ od: 14, wt: 0.375, rv2: rv / 1.488164, rho: 0.84 / 16.018463, mu: 0.0129, f: 20 }); near(assert, w.lof, 0.157, 6e-4, 'the same through the door in field units'); assert.strictEqual(w.st, 'ok');
}),
T('F3, F4 our own lines and the beam', (N, assert) => {
    const L = { od: 3.5, wt: 0.3, rv2: 33718 / 1.488164, rho: 5.011 }, a = N.fiv(with_(L, { span: 15 })); near(assert, a.m, 15.62, 6e-3, 'mass'); near(assert, a.I, 1.6209e-6, 1e-10, 'I'); near(assert, a.f1, 10.91, 6e-3, 'frequency'); assert.strictEqual(a.cls, 'medstiff'); near(assert, a.Fv, 26845, 0.6, 'F_v'); near(assert, a.lof, 1.256, 6e-4, 'LOF'); assert.strictEqual(a.st, 'bad'); near(assert, a.spanStiff_ft, 13.2, 0.06, 'span for stiff'); near(assert, a.spanMed_ft, 18.7, 0.06, 'span for medium stiff');
    const b = N.fiv(with_(L, { span: 13.2 })); near(assert, b.Fv, 51948, 0.6, 'stiff'); near(assert, b.lof, 0.649, 6e-4, 'LOF stiff'); assert.strictEqual(b.st, 'warn');
    const c = N.fiv(with_(L, { span: 20 })); near(assert, c.f1, 6.14, 6e-3, '20 ft'); assert.strictEqual(c.code, 'NOT_COVERED'); assert.strictEqual(c.lof, null);
    const d = N.fiv({ od: 4.5, wt: 0.337, rv2: 123837 / 1.488164, rho: 0.374, mu: 0.0107, span: 20 }); near(assert, d.f1, 8.05, 6e-3, 'flare line'); near(assert, d.Fv, 25938, 0.6, 'flare F_v'); near(assert, d.visc, 0.1034, 6e-5, 'viscosity factor'); near(assert, d.lof, 0.494, 6e-4, 'flare LOF');
    const w = N.beam(3.5, 0.216, 1000 / 16.018463); near(assert, w.span(14), 3.76, 6e-3, 'water-filled, 14 Hz'); near(assert, w.span(7), 5.32, 6e-3, '7 Hz'); near(assert, w.f1(2) / w.f1(4), 4, 1e-12, 'half the span, four times the frequency');
    assert.strictEqual(N.fiv(L).st, null, 'no span, no verdict'); assert.strictEqual(N.fiv(with_(L, { span: 100 })).code, 'TOO_LONG');
    [[2.9, 3.5, 0.3], [3.826, 4.5, 0.337], [5.761, 6.625, 0.432], [4.813, 5.563, 0.375], [13.124, 14, 0.438], [1.939, 2.375, 0.218]].forEach((x) => { const r = N.wall(x[0]); assert.strictEqual(r.od, x[1]); near(assert, r.wt, x[2], 1e-9, 'wall of ' + x[0]); }); assert.strictEqual(N.wall(2.323), null, 'a wall that thick is not believed');
}),
T('C1 start of cavitation: the two published cases and a water valve', (N, assert) => {
    const c = (P2) => N.cavSI({ P1: 1e6, P2, Pv: 2320, Pc: 221.2e5, Cv: 90, FL: 0.92, Fd: 0.42 }), a = c(8e5), b = c(6.5e5); near(assert, a.xFz, 0.254341, 1e-6, 'x_Fz'); near(assert, a.xFz1, 0.238608, 1e-6, 'x_Fz1'); near(assert, a.xF, 0.20047, 1e-5, 'case 1'); near(assert, b.xF, 0.35081, 1e-5, 'case 2'); assert.ok(a.xF < a.xFz1 && b.xF > b.xFz1);
    near(assert, N.psat(140), 2.893, 5e-3, 'water at 140 °F'); near(assert, N.psat(212), 14.71, 6e-3, 'at 212 °F');
    const w = N.cav({ p1: 500, p2: 50, t: 140, liquid: 'water', cv: 5 }); near(assert, w.xF, 0.8792, 1e-4, 'x_F'); near(assert, w.xFz1, 0.3600, 1e-4, 'x_Fz1'); near(assert, w.dpChoke, 414.7, 0.06, 'choked from'); assert.strictEqual(w.st, 'bad'); assert.strictEqual(w.code, 'FULL');
    const s = (l, p2, x) => N.cav(Object.assign({ p1: 100, p2, t: 70, liquid: l, cv: 5 }, x)); assert.strictEqual(s('water', 90).st, 'ok'); assert.strictEqual(s('sepwater', 90).st, 'warn', 'water from a separator holds gas'); assert.strictEqual(s('oil', 90).code, 'GAS_OUT'); assert.strictEqual(s('other', 90).ok, false, 'asks for the vapour pressure'); assert.strictEqual(s('other', 5, { pv: 50, pc: 500 }).code, 'FLASH');
}),
T('L limits and symmetry', (N, assert) => {
    near(assert, N.sumdB([90, 90]) - 90, 3.0103, 1e-4, 'two equal sources'); near(assert, N.fromPipe(100, 50, 0.1, 1e6), N.fromPipe(100, 50, 0.1, 0), 1e-3, 'a very long pipe is endless');
    const air = (r) => 0.005 * (r - 1); near(assert, N.fromPipe(0, 200, 0.1, 10) + air(200) - N.fromPipe(0, 100, 0.1, 10) - air(100), -6.016, 1e-3, 'far from a short pipe'); near(assert, N.fromPipe(0, 2, 0.1, 0) + air(2) - N.fromPipe(0, 1, 0.1, 0), -2.906, 1e-3, 'near an endless one');
    const a = N.valve(VAL).iec.bands, b = N.valve(with_(VAL, { wt: 0.674 })).iec.bands; assert.ok(a.every((x, i) => b[i] < x), 'a wall twice as thick is quieter in every band');
    let last = -1e9; [450, 400, 350, 300, 250, 200, 150, 90, 40].forEach((p2) => { const l = N.valve(with_(VAL, { p2 })).L1; assert.ok(l > last, 'more drop is louder, down to ' + p2); last = l; });
    const s = [with_(VAL, { n: 1 }), { n: 2, kind: 'flare', pwl: 150 }], pl = [{ n: 1, d: { 1: 40, 2: 300 }, h: 1 }]; near(assert, N.compute({ sources: s, places: pl }).ppl.rows[0].L, N.compute({ sources: s.slice().reverse(), places: pl }).ppl.rows[0].L, 1e-9, 'order');
}),
T('L2 what cannot be is refused, with its field', (N, assert, app) => {
    const e = (s) => Array.from(N.compute({ sources: [with_(VAL, Object.assign({ n: 1 }, s))], places: [{ n: 1, d: { 1: 50 } }] }).src.errors, (x) => x.id); assert.deepStrictEqual(e({ p2: 500 }), ['s1_p2']); assert.deepStrictEqual(e({ q: NaN }), ['s1_q']); assert.deepStrictEqual(e({ sg: 2 }), ['s1_sg']); assert.deepStrictEqual(e({ id: 1 }), ['s1_id']); assert.ok(N.valve(with_(VAL, { t1: -45, p1: 5000 })).warnings.some((x) => x.code === 'COLD'), 'colder than the gas properties go'); { const w = app.win, S = w.WTS_gaspvt_state; w.WTS_gaspvt_state = () => null; assert.deepStrictEqual(e({}), ['s1_t1']); w.WTS_gaspvt_state = S; }
    assert.strictEqual(N.compute({ sources: [] }).src.errors[0].msg, 'Add at least one source.'); const p = (q) => N.compute({ sources: [with_(VAL, { n: 1 })], places: q }).ppl.errors.map((x) => x.msg);
    assert.ok(/at least one source/.test(p([{ n: 1, d: {} }])[0])); assert.ok(/Nearer than 1 m/.test(p([{ n: 1, d: { 1: 2 } }])[0])); assert.ok(/more than 24/.test(p([{ n: 1, d: { 1: 50 }, h: 20 }, { n: 2, d: { 1: 50 }, h: 5 }])[0]));
    const m = N.valve(with_(VAL, { cv: 60 })); assert.strictEqual(m.warnings[0].code, 'CV'); assert.ok(/needs about 19\.1/.test(m.warnings[0].text)); assert.strictEqual(N.valve(with_(VAL, { q: 40, id: 2.9 })).sonic, true, 'near the speed of sound');
    const t0 = Date.now(); for (let k = 0; k < 40; k++) N.valve(VAL); assert.ok((Date.now() - t0) / 40 < 5, 'one source is quick');
}),
{ name: 'L3 the flare has the formula of the Flare Simulation page', wp: WP, run: (app, assert) => { const w = app.win; app.click(app.find('.nav-btn[data-p="flare"]')); if (typeof w.calcFlare === 'function') w.WTS_units.runCanonical(() => w.calcFlare()); const K = w._flKeep; assert.ok(K && K.PWL > 100, 'the flare page has a sound power'); [1, 3, 10, 30, 30.48, 75, 100, 250, 500, 1000].forEach((r) => assert.ok(Math.abs(w.WTS_noise.point(K.PWL, r) - K.splAtDist(r)) < 1e-9, 'level at ' + r + ' m')); } }
];
